import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { buildCsrfCookieOptions } from '../utils/cookies.js';
import {
  createSignedCsrfToken,
  safeEqualString,
  verifySignedCsrfToken,
} from '../utils/crypto.js';
import { AppError } from '../utils/errors.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function issueCsrfToken(req: Request, res: Response): string {
  const existingCookie = req.cookies?.[env.CSRF_COOKIE_NAME];
  if (
    typeof existingCookie === 'string' &&
    verifySignedCsrfToken(env.CSRF_HMAC_SECRET, existingCookie)
  ) {
    return existingCookie;
  }

  const token = createSignedCsrfToken(env.CSRF_HMAC_SECRET);
  res.cookie(env.CSRF_COOKIE_NAME, token, buildCsrfCookieOptions());
  return token;
}

export function requireCsrfProtection(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (SAFE_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  const cookieToken = req.cookies?.[env.CSRF_COOKIE_NAME];
  const headerToken = req.header('x-csrf-token');

  if (
    typeof cookieToken !== 'string' ||
    typeof headerToken !== 'string' ||
    !cookieToken ||
    !headerToken
  ) {
    next(
      new AppError(
        403,
        'CSRF_TOKEN_MISSING',
        'Missing CSRF security token. Refresh the page and try again.',
      ),
    );
    return;
  }

  if (
    !verifySignedCsrfToken(env.CSRF_HMAC_SECRET, cookieToken) ||
    !safeEqualString(cookieToken, headerToken)
  ) {
    next(
      new AppError(
        403,
        'CSRF_TOKEN_INVALID',
        'Invalid or expired CSRF security token. Refresh the page and try again.',
      ),
    );
    return;
  }

  next();
}
