import { env } from '../config/env.js';
import type { DatabaseAdapter } from '../db/client.js';
import {
  dummyVerifyPassword,
  generateOpaqueToken,
  hashPassword,
  sha256Hex,
  verifyPassword,
} from '../utils/crypto.js';
import { AppError } from '../utils/errors.js';
import type { MailerService } from './mailerService.js';

export interface UserRow {
  id: string;
  email: string;
  full_name: string;
  password_hash: string;
  email_verified: boolean;
  email_verified_at: Date | string | null;
  failed_login_attempts: number;
  locked_until: Date | string | null;
  last_login_at: Date | string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

export interface PublicUser {
  id: string;
  email: string;
  fullName: string;
  emailVerified: boolean;
  emailVerifiedAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface SessionInfo {
  id: string;
  rememberMe: boolean;
  expiresAt: string;
  createdAt: string;
  lastSeenAt: string;
}

function toIsoString(value: Date | string | null): string | null {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function toPublicUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    emailVerified: row.email_verified,
    emailVerifiedAt: toIsoString(row.email_verified_at),
    lastLoginAt: toIsoString(row.last_login_at),
    createdAt: toIsoString(row.created_at) ?? new Date().toISOString(),
  };
}

export class AuthService {
  constructor(
    private readonly db: DatabaseAdapter,
    private readonly mailer: MailerService,
  ) {}

  async register(input: {
    fullName: string;
    email: string;
    password: string;
    appOrigin?: string;
  }): Promise<{ user: PublicUser; requiresEmailVerification: boolean }> {
    const normalizedEmail = input.email.trim().toLowerCase();

    const existing = await this.db.query<{ id: string }>(
      'SELECT id FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1',
      [normalizedEmail],
    );
    if (existing.rows.length > 0) {
      throw new AppError(
        409,
        'EMAIL_ALREADY_EXISTS',
        'An account with this email address already exists.',
      );
    }

    const passwordHash = await hashPassword(input.password);
    const rawVerifyToken = generateOpaqueToken(32);
    const tokenHash = sha256Hex(rawVerifyToken);
    const expiresAt = new Date(
      Date.now() + env.EMAIL_VERIFICATION_TTL_MINUTES * 60_000,
    );

    const createdUser = await this.db.transaction(async (tx) => {
      const userRes = await tx.query<UserRow>(
        `INSERT INTO users (email, full_name, password_hash)
         VALUES ($1, $2, $3)
         RETURNING *`,
        [normalizedEmail, input.fullName.trim(), passwordHash],
      );
      const user = userRes.rows[0];
      if (!user) {
        throw new AppError(500, 'USER_CREATE_FAILED', 'Unable to create account.');
      }

      await tx.query(
        `INSERT INTO email_verification_tokens (user_id, token_hash, expires_at)
         VALUES ($1, $2, $3)`,
        [user.id, tokenHash, expiresAt],
      );

      return user;
    });

    const baseUrl = input.appOrigin || env.APP_URL;
    const verifyUrl = `${baseUrl.replace(/\/$/, '')}/verify-email?token=${encodeURIComponent(rawVerifyToken)}`;

    await this.mailer.sendVerificationEmail({
      to: createdUser.email,
      fullName: createdUser.full_name,
      verifyUrl,
      expiresMinutes: env.EMAIL_VERIFICATION_TTL_MINUTES,
    });

    return {
      user: toPublicUser(createdUser),
      requiresEmailVerification: true,
    };
  }

  async login(input: {
    email: string;
    password: string;
    rememberMe: boolean;
    ipAddress: string;
    userAgent: string;
  }): Promise<{
    user: PublicUser;
    session: SessionInfo;
    rawSessionToken: string;
    sessionMaxAgeMs: number;
  }> {
    const normalizedEmail = input.email.trim().toLowerCase();

    const userRes = await this.db.query<UserRow>(
      'SELECT * FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1',
      [normalizedEmail],
    );
    const user = userRes.rows[0];

    if (!user) {
      await dummyVerifyPassword(input.password);
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    if (user.locked_until) {
      const lockedUntilMs = new Date(user.locked_until).getTime();
      if (lockedUntilMs > Date.now()) {
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((lockedUntilMs - Date.now()) / 1000),
        );
        throw new AppError(
          429,
          'ACCOUNT_TEMPORARILY_LOCKED',
          `Too many failed login attempts. Try again in ${Math.ceil(retryAfterSeconds / 60)} minute(s).`,
          { retryAfterSeconds },
        );
      }
    }

    const passwordValid = await verifyPassword(input.password, user.password_hash);
    if (!passwordValid) {
      const nextAttempts = user.failed_login_attempts + 1;
      const shouldLock = nextAttempts >= env.MAX_FAILED_LOGIN_ATTEMPTS;
      const lockUntil = shouldLock
        ? new Date(Date.now() + env.ACCOUNT_LOCK_MINUTES * 60_000)
        : null;

      await this.db.query(
        `UPDATE users
         SET failed_login_attempts = $1,
             locked_until = $2
         WHERE id = $3`,
        [nextAttempts, lockUntil, user.id],
      );

      if (shouldLock) {
        throw new AppError(
          429,
          'ACCOUNT_TEMPORARILY_LOCKED',
          `Too many failed login attempts. Account locked for ${env.ACCOUNT_LOCK_MINUTES} minutes.`,
          { retryAfterSeconds: env.ACCOUNT_LOCK_MINUTES * 60 },
        );
      }

      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    if (!user.email_verified) {
      // Reset failed attempts since credentials were valid, but require verification
      if (user.failed_login_attempts > 0 || user.locked_until) {
        await this.db.query(
          'UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = $1',
          [user.id],
        );
      }
      throw new AppError(
        403,
        'EMAIL_NOT_VERIFIED',
        'Please verify your email address before signing in.',
        { email: user.email },
      );
    }

    const rawSessionToken = generateOpaqueToken(32);
    const sessionTokenHash = sha256Hex(rawSessionToken);
    const sessionMaxAgeMs = input.rememberMe
      ? env.REMEMBER_ME_TTL_DAYS * 24 * 60 * 60 * 1000
      : env.SESSION_TTL_HOURS * 60 * 60 * 1000;
    const expiresAt = new Date(Date.now() + sessionMaxAgeMs);

    const result = await this.db.transaction(async (tx) => {
      const updatedUserRes = await tx.query<UserRow>(
        `UPDATE users
         SET failed_login_attempts = 0,
             locked_until = NULL,
             last_login_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [user.id],
      );

      const sessionRes = await tx.query<{
        id: string;
        remember_me: boolean;
        expires_at: Date | string;
        created_at: Date | string;
        last_seen_at: Date | string;
      }>(
        `INSERT INTO user_sessions (user_id, session_token_hash, remember_me, ip_address, user_agent, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, remember_me, expires_at, created_at, last_seen_at`,
        [
          user.id,
          sessionTokenHash,
          input.rememberMe,
          input.ipAddress.slice(0, 64),
          input.userAgent.slice(0, 500),
          expiresAt,
        ],
      );

      return {
        updatedUser: updatedUserRes.rows[0] ?? user,
        sessionRow: sessionRes.rows[0]!,
      };
    });

    return {
      user: toPublicUser(result.updatedUser),
      session: {
        id: result.sessionRow.id,
        rememberMe: result.sessionRow.remember_me,
        expiresAt:
          toIsoString(result.sessionRow.expires_at) ?? expiresAt.toISOString(),
        createdAt:
          toIsoString(result.sessionRow.created_at) ?? new Date().toISOString(),
        lastSeenAt:
          toIsoString(result.sessionRow.last_seen_at) ?? new Date().toISOString(),
      },
      rawSessionToken,
      sessionMaxAgeMs,
    };
  }

  async resolveSession(rawSessionToken: string): Promise<{
    user: PublicUser;
    session: SessionInfo;
    activeSessionCount: number;
  } | null> {
    const tokenHash = sha256Hex(rawSessionToken);

    const res = await this.db.query<
      UserRow & {
        session_id: string;
        remember_me: boolean;
        session_expires_at: Date | string;
        session_created_at: Date | string;
        session_last_seen_at: Date | string;
      }
    >(
      `SELECT
         u.*,
         s.id AS session_id,
         s.remember_me,
         s.expires_at AS session_expires_at,
         s.created_at AS session_created_at,
         s.last_seen_at AS session_last_seen_at
       FROM user_sessions s
       INNER JOIN users u ON u.id = s.user_id
       WHERE s.session_token_hash = $1
         AND s.revoked_at IS NULL
         AND s.expires_at > NOW()
       LIMIT 1`,
      [tokenHash],
    );

    const row = res.rows[0];
    if (!row) {
      return null;
    }

    await this.db.query(
      'UPDATE user_sessions SET last_seen_at = NOW() WHERE id = $1',
      [row.session_id],
    );

    const countRes = await this.db.query<{ count: string | number }>(
      `SELECT COUNT(*)::int AS count
       FROM user_sessions
       WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > NOW()`,
      [row.id],
    );

    return {
      user: toPublicUser(row),
      session: {
        id: row.session_id,
        rememberMe: row.remember_me,
        expiresAt: toIsoString(row.session_expires_at) ?? new Date().toISOString(),
        createdAt: toIsoString(row.session_created_at) ?? new Date().toISOString(),
        lastSeenAt: new Date().toISOString(),
      },
      activeSessionCount: Number(countRes.rows[0]?.count ?? 1),
    };
  }

  async logout(rawSessionToken: string | undefined): Promise<void> {
    if (!rawSessionToken) {
      return;
    }
    const tokenHash = sha256Hex(rawSessionToken);
    await this.db.query(
      `UPDATE user_sessions
       SET revoked_at = NOW()
       WHERE session_token_hash = $1 AND revoked_at IS NULL`,
      [tokenHash],
    );
  }

  async verifyEmail(rawToken: string): Promise<{ email: string }> {
    const tokenHash = sha256Hex(rawToken);

    const verifiedEmail = await this.db.transaction(async (tx) => {
      const tokenRes = await tx.query<{
        id: string;
        user_id: string;
        expires_at: Date | string;
        used_at: Date | string | null;
      }>(
        `SELECT id, user_id, expires_at, used_at
         FROM email_verification_tokens
         WHERE token_hash = $1
         LIMIT 1`,
        [tokenHash],
      );

      const tokenRow = tokenRes.rows[0];
      if (!tokenRow) {
        throw new AppError(
          400,
          'INVALID_VERIFICATION_TOKEN',
          'This verification link is invalid or has already expired.',
        );
      }
      if (tokenRow.used_at) {
        throw new AppError(
          400,
          'VERIFICATION_TOKEN_USED',
          'This verification link has already been used.',
        );
      }
      if (new Date(tokenRow.expires_at).getTime() <= Date.now()) {
        throw new AppError(
          400,
          'VERIFICATION_TOKEN_EXPIRED',
          'This verification link has expired. Please request a new one.',
        );
      }

      const consumeRes = await tx.query(
        `UPDATE email_verification_tokens
         SET used_at = NOW()
         WHERE id = $1 AND used_at IS NULL`,
        [tokenRow.id],
      );
      if ((consumeRes.rowCount ?? 0) === 0) {
        throw new AppError(
          400,
          'VERIFICATION_TOKEN_USED',
          'This verification link has already been used.',
        );
      }

      const userRes = await tx.query<{ email: string }>(
        `UPDATE users
         SET email_verified = TRUE,
             email_verified_at = COALESCE(email_verified_at, NOW())
         WHERE id = $1
         RETURNING email`,
        [tokenRow.user_id],
      );

      return userRes.rows[0]?.email ?? '';
    });

    return { email: verifiedEmail };
  }

  async resendVerification(input: {
    email: string;
    appOrigin?: string;
  }): Promise<void> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const userRes = await this.db.query<UserRow>(
      'SELECT * FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1',
      [normalizedEmail],
    );
    const user = userRes.rows[0];

    if (!user || user.email_verified) {
      // Constant-behavior generic return prevents email enumeration
      return;
    }

    const rawVerifyToken = generateOpaqueToken(32);
    const tokenHash = sha256Hex(rawVerifyToken);
    const expiresAt = new Date(
      Date.now() + env.EMAIL_VERIFICATION_TTL_MINUTES * 60_000,
    );

    await this.db.transaction(async (tx) => {
      await tx.query(
        `UPDATE email_verification_tokens
         SET used_at = NOW()
         WHERE user_id = $1 AND used_at IS NULL`,
        [user.id],
      );

      await tx.query(
        `INSERT INTO email_verification_tokens (user_id, token_hash, expires_at)
         VALUES ($1, $2, $3)`,
        [user.id, tokenHash, expiresAt],
      );
    });

    const baseUrl = input.appOrigin || env.APP_URL;
    const verifyUrl = `${baseUrl.replace(/\/$/, '')}/verify-email?token=${encodeURIComponent(rawVerifyToken)}`;

    await this.mailer.sendVerificationEmail({
      to: user.email,
      fullName: user.full_name,
      verifyUrl,
      expiresMinutes: env.EMAIL_VERIFICATION_TTL_MINUTES,
    });
  }

  async forgotPassword(input: {
    email: string;
    appOrigin?: string;
  }): Promise<void> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const userRes = await this.db.query<UserRow>(
      'SELECT * FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1',
      [normalizedEmail],
    );
    const user = userRes.rows[0];

    if (!user) {
      return;
    }

    const rawResetToken = generateOpaqueToken(32);
    const tokenHash = sha256Hex(rawResetToken);
    const expiresAt = new Date(
      Date.now() + env.PASSWORD_RESET_TTL_MINUTES * 60_000,
    );

    await this.db.transaction(async (tx) => {
      await tx.query(
        `UPDATE password_reset_tokens
         SET used_at = NOW()
         WHERE user_id = $1 AND used_at IS NULL`,
        [user.id],
      );

      await tx.query(
        `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
         VALUES ($1, $2, $3)`,
        [user.id, tokenHash, expiresAt],
      );
    });

    const baseUrl = input.appOrigin || env.APP_URL;
    const resetUrl = `${baseUrl.replace(/\/$/, '')}/reset-password?token=${encodeURIComponent(rawResetToken)}`;

    await this.mailer.sendPasswordResetEmail({
      to: user.email,
      fullName: user.full_name,
      resetUrl,
      expiresMinutes: env.PASSWORD_RESET_TTL_MINUTES,
    });
  }

  async resetPassword(input: {
    token: string;
    newPassword: string;
  }): Promise<void> {
    const tokenHash = sha256Hex(input.token);
    const newPasswordHash = await hashPassword(input.newPassword);

    await this.db.transaction(async (tx) => {
      const tokenRes = await tx.query<{
        id: string;
        user_id: string;
        expires_at: Date | string;
        used_at: Date | string | null;
      }>(
        `SELECT id, user_id, expires_at, used_at
         FROM password_reset_tokens
         WHERE token_hash = $1
         LIMIT 1`,
        [tokenHash],
      );

      const tokenRow = tokenRes.rows[0];
      if (!tokenRow) {
        throw new AppError(
          400,
          'INVALID_RESET_TOKEN',
          'This password reset link is invalid or has expired.',
        );
      }
      if (tokenRow.used_at) {
        throw new AppError(
          400,
          'RESET_TOKEN_USED',
          'This password reset link has already been used.',
        );
      }
      if (new Date(tokenRow.expires_at).getTime() <= Date.now()) {
        throw new AppError(
          400,
          'RESET_TOKEN_EXPIRED',
          'This password reset link has expired. Please request a new one.',
        );
      }

      const consumeRes = await tx.query(
        `UPDATE password_reset_tokens
         SET used_at = NOW()
         WHERE id = $1 AND used_at IS NULL`,
        [tokenRow.id],
      );
      if ((consumeRes.rowCount ?? 0) === 0) {
        throw new AppError(
          400,
          'RESET_TOKEN_USED',
          'This password reset link has already been used.',
        );
      }

      await tx.query(
        `UPDATE users
         SET password_hash = $1,
             failed_login_attempts = 0,
             locked_until = NULL
         WHERE id = $2`,
        [newPasswordHash, tokenRow.user_id],
      );

      // Revoke all active sessions so compromised sessions cannot persist
      await tx.query(
        `UPDATE user_sessions
         SET revoked_at = NOW()
         WHERE user_id = $1 AND revoked_at IS NULL`,
        [tokenRow.user_id],
      );
    });
  }
}
