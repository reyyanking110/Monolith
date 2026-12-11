import { Router, type Request } from 'express';
import { env } from '../config/env.js';
import { createRequireAuth } from '../middleware/auth.js';
import { issueCsrfToken, requireCsrfProtection } from '../middleware/csrf.js';
import { createRateLimiters } from '../middleware/rateLimiter.js';
import { validateBody } from '../middleware/validate.js';
import type { AuthService } from '../services/authService.js';
import type { MailerService } from '../services/mailerService.js';
import {
  buildClearSessionCookieOptions,
  buildSessionCookieOptions,
} from '../utils/cookies.js';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from '../utils/validation.js';

function resolveClientAppOrigin(req: Request): string {
  const originHeader = req.get('origin');
  if (originHeader) {
    try {
      const parsed = new URL(originHeader);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        if (!env.IS_PROD || env.CORS_ORIGIN_LIST.includes(parsed.origin)) {
          return parsed.origin;
        }
      }
    } catch {
      // ignore invalid header
    }
  }

  if (!env.IS_PROD) {
    const forwardedHost = req.get('x-forwarded-host');
    if (forwardedHost) {
      const proto = req.get('x-forwarded-proto') === 'https' ? 'https' : 'http';
      const host = forwardedHost.split(',')[0]?.trim();
      if (host && /^[a-zA-Z0-9.-]+(:\d+)?$/.test(host)) {
        return `${proto}://${host}`;
      }
    }
  }

  return env.APP_URL;
}

export function createAuthRouter(options: {
  authService: AuthService;
  mailerService: MailerService;
  enableRateLimit?: boolean;
}): Router {
  const { authService, mailerService, enableRateLimit = true } = options;
  const router = Router();
  const requireAuth = createRequireAuth(authService);
  const limiters = createRateLimiters(enableRateLimit);

  router.use(limiters.generalAuthLimiter);

  router.get('/csrf', (req, res) => {
    const csrfToken = issueCsrfToken(req, res);
    res.status(200).json({
      success: true,
      data: { csrfToken },
    });
  });

  if (env.ENABLE_DEV_OUTBOX && !env.IS_PROD) {
    router.get('/dev/outbox', (req, res) => {
      const email =
        typeof req.query.email === 'string' ? req.query.email : undefined;
      res.status(200).json({
        success: true,
        data: {
          mode: env.MAILER_MODE,
          messages: mailerService.getSandboxOutbox(email),
        },
      });
    });
  }

  router.use(requireCsrfProtection);

  router.post(
    '/register',
    limiters.strictCredentialLimiter,
    validateBody(registerSchema),
    async (req, res, next) => {
      try {
        const result = await authService.register({
          fullName: req.body.fullName,
          email: req.body.email,
          password: req.body.password,
          appOrigin: resolveClientAppOrigin(req),
        });

        res.status(201).json({
          success: true,
          message:
            'Account created. Please check your email to verify your address before signing in.',
          data: result,
        });
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    '/login',
    limiters.strictCredentialLimiter,
    validateBody(loginSchema),
    async (req, res, next) => {
      try {
        const result = await authService.login({
          email: req.body.email,
          password: req.body.password,
          rememberMe: req.body.rememberMe,
          ipAddress: req.ip ?? 'unknown',
          userAgent: req.get('user-agent') ?? 'unknown',
        });

        res.cookie(
          env.SESSION_COOKIE_NAME,
          result.rawSessionToken,
          buildSessionCookieOptions(result.sessionMaxAgeMs),
        );

        res.status(200).json({
          success: true,
          message: 'Signed in successfully.',
          data: {
            user: result.user,
            session: result.session,
          },
        });
      } catch (error) {
        next(error);
      }
    },
  );

  router.post('/logout', async (req, res, next) => {
    try {
      const rawSessionToken =
        typeof req.cookies?.[env.SESSION_COOKIE_NAME] === 'string'
          ? req.cookies[env.SESSION_COOKIE_NAME]
          : undefined;

      await authService.logout(rawSessionToken);
      res.clearCookie(env.SESSION_COOKIE_NAME, buildClearSessionCookieOptions());

      res.status(200).json({
        success: true,
        message: 'Signed out successfully.',
      });
    } catch (error) {
      next(error);
    }
  });

  router.get('/me', requireAuth, (req, res) => {
    res.status(200).json({
      success: true,
      data: req.auth,
    });
  });

  router.post(
    '/forgot-password',
    limiters.emailDispatchLimiter,
    validateBody(forgotPasswordSchema),
    async (req, res, next) => {
      try {
        await authService.forgotPassword({
          email: req.body.email,
          appOrigin: resolveClientAppOrigin(req),
        });

        res.status(200).json({
          success: true,
          message:
            'If an account exists for that email address, a password reset link has been sent.',
        });
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    '/reset-password',
    limiters.strictCredentialLimiter,
    validateBody(resetPasswordSchema),
    async (req, res, next) => {
      try {
        await authService.resetPassword({
          token: req.body.token,
          newPassword: req.body.newPassword,
        });

        res.clearCookie(env.SESSION_COOKIE_NAME, buildClearSessionCookieOptions());

        res.status(200).json({
          success: true,
          message:
            'Your password has been updated. Please sign in with your new password.',
        });
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    '/verify-email',
    limiters.strictCredentialLimiter,
    validateBody(verifyEmailSchema),
    async (req, res, next) => {
      try {
        const result = await authService.verifyEmail(req.body.token);

        res.status(200).json({
          success: true,
          message: 'Email verified successfully. You can now sign in.',
          data: {
            email: result.email,
            emailVerified: true,
          },
        });
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    '/resend-verification',
    limiters.emailDispatchLimiter,
    validateBody(resendVerificationSchema),
    async (req, res, next) => {
      try {
        await authService.resendVerification({
          email: req.body.email,
          appOrigin: resolveClientAppOrigin(req),
        });

        res.status(200).json({
          success: true,
          message:
            'If an unverified account exists for that email address, a new verification link has been sent.',
        });
      } catch (error) {
        next(error);
      }
    },
  );

  return router;
}
