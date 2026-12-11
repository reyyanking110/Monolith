import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import type { AuthService, PublicUser, SessionInfo } from '../services/authService.js';
import { buildClearSessionCookieOptions } from '../utils/cookies.js';
import { AppError } from '../utils/errors.js';

declare global {
  namespace Express {
    interface Request {
      auth?: {
        user: PublicUser;
        session: SessionInfo;
        activeSessionCount: number;
      };
    }
  }
}

export function createRequireAuth(authService: AuthService) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const rawSessionToken = req.cookies?.[env.SESSION_COOKIE_NAME];
      if (typeof rawSessionToken !== 'string' || !rawSessionToken) {
        throw new AppError(401, 'UNAUTHENTICATED', 'Authentication is required.');
      }

      const resolved = await authService.resolveSession(rawSessionToken);
      if (!resolved) {
        res.clearCookie(env.SESSION_COOKIE_NAME, buildClearSessionCookieOptions());
        throw new AppError(
          401,
          'SESSION_EXPIRED',
          'Your session has expired or been revoked. Please sign in again.',
        );
      }

      req.auth = resolved;
      next();
    } catch (error) {
      next(error);
    }
  };
}
