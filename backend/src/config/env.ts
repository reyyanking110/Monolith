import crypto from 'node:crypto';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const rawEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  HOST: z.string().default('0.0.0.0'),
  APP_URL: z.string().url().default('http://localhost:5173'),
  CORS_ORIGINS: z.string().default('http://localhost:5173,http://127.0.0.1:5173'),

  DB_DRIVER: z.enum(['postgres', 'pglite']).default('pglite'),
  DATABASE_URL: z.string().optional().default(''),
  DB_SSL: z
    .enum(['true', 'false'])
    .optional()
    .default('true')
    .transform((v) => v === 'true'),
  PGLITE_DATA_DIR: z.string().default('.pglite-data'),

  CSRF_HMAC_SECRET: z.string().optional().default(''),
  SESSION_COOKIE_NAME: z.string().default('monolith_sid'),
  CSRF_COOKIE_NAME: z.string().default('monolith_csrf'),
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .optional()
    .default('false')
    .transform((v) => v === 'true'),
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(720).default(24),
  REMEMBER_ME_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  MAX_FAILED_LOGIN_ATTEMPTS: z.coerce.number().int().min(3).max(20).default(5),
  ACCOUNT_LOCK_MINUTES: z.coerce.number().int().min(1).max(120).default(15),

  EMAIL_VERIFICATION_TTL_MINUTES: z.coerce.number().int().min(5).max(10080).default(1440),
  PASSWORD_RESET_TTL_MINUTES: z.coerce.number().int().min(5).max(1440).default(30),

  MAILER_MODE: z.enum(['smtp', 'sandbox']).default('sandbox'),
  MAILER_FROM: z.string().default('Monolith Auth <no-reply@monolith.local>'),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().default(587),
  SMTP_SECURE: z
    .enum(['true', 'false'])
    .optional()
    .default('false')
    .transform((v) => v === 'true'),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),

  ENABLE_DEV_OUTBOX: z
    .enum(['true', 'false'])
    .optional()
    .default('false')
    .transform((v) => v === 'true'),
});

const parsed = rawEnvSchema.parse(process.env);

if (parsed.NODE_ENV === 'production') {
  if (!parsed.CSRF_HMAC_SECRET || parsed.CSRF_HMAC_SECRET.length < 32) {
    throw new Error('CSRF_HMAC_SECRET must be at least 32 characters in production.');
  }
  if (parsed.DB_DRIVER === 'postgres' && !parsed.DATABASE_URL) {
    throw new Error('DATABASE_URL is required when DB_DRIVER=postgres in production.');
  }
}

const csrfSecret =
  parsed.CSRF_HMAC_SECRET && parsed.CSRF_HMAC_SECRET.length >= 32
    ? parsed.CSRF_HMAC_SECRET
    : crypto.randomBytes(32).toString('hex');

export const env = {
  ...parsed,
  CSRF_HMAC_SECRET: csrfSecret,
  CORS_ORIGIN_LIST: parsed.CORS_ORIGINS.split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean),
  IS_PROD: parsed.NODE_ENV === 'production',
};
