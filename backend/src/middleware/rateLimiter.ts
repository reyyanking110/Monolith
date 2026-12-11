import rateLimit from 'express-rate-limit';

function createJsonRateLimiter(options: {
  windowMs: number;
  limit: number;
  code: string;
  message: string;
}) {
  return rateLimit({
    windowMs: options.windowMs,
    limit: options.limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        error: {
          code: options.code,
          message: options.message,
        },
      });
    },
  });
}

export function createRateLimiters(enabled = true) {
  if (!enabled) {
    const noop = (_req: unknown, _res: unknown, next: () => void) => next();
    return {
      generalAuthLimiter: noop,
      strictCredentialLimiter: noop,
      emailDispatchLimiter: noop,
    };
  }

  return {
    generalAuthLimiter: createJsonRateLimiter({
      windowMs: 15 * 60 * 1000,
      limit: 120,
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many authentication requests. Please wait a moment and try again.',
    }),
    strictCredentialLimiter: createJsonRateLimiter({
      windowMs: 15 * 60 * 1000,
      limit: 20,
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many sign-in or registration attempts. Please try again shortly.',
    }),
    emailDispatchLimiter: createJsonRateLimiter({
      windowMs: 15 * 60 * 1000,
      limit: 10,
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many email requests. Please wait before requesting another link.',
    }),
  };
}
