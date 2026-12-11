import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { createDatabaseAdapter, type DatabaseAdapter } from '../src/db/client.js';
import { runMigrations } from '../src/db/migrate.js';
import { MailerService } from '../src/services/mailerService.js';

describe('Monolith Auth REST API Integration Tests', () => {
  let db: DatabaseAdapter;
  let mailer: MailerService;
  let app: ReturnType<typeof createApp>['app'];

  beforeAll(async () => {
    db = createDatabaseAdapter({ driver: 'pglite', pgliteDataDir: 'memory://' });
    await runMigrations(db);
    mailer = new MailerService();
    const created = createApp({ db, mailerService: mailer, enableRateLimit: false });
    app = created.app;
  });

  afterAll(async () => {
    await db.close();
  });

  async function initAgent() {
    const agent = request.agent(app);
    const csrfRes = await agent.get('/api/auth/csrf');
    expect(csrfRes.status).toBe(200);
    const csrfToken = csrfRes.body.data.csrfToken as string;
    return { agent, csrfToken };
  }

  function extractTokenFromUrl(urlStr: string): string {
    const url = new URL(urlStr);
    const token = url.searchParams.get('token');
    if (!token) throw new Error(`Missing token in URL: ${urlStr}`);
    return token;
  }

  it('rejects state-changing requests without CSRF token', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'Password1!' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_TOKEN_MISSING');
  });

  it('validates registration input and prevents duplicate accounts', async () => {
    const { agent, csrfToken } = await initAgent();

    const weakRes = await agent
      .post('/api/auth/register')
      .set('X-CSRF-Token', csrfToken)
      .send({
        fullName: 'A',
        email: 'bad-email',
        password: 'weak',
      });
    expect(weakRes.status).toBe(422);
    expect(weakRes.body.error.code).toBe('VALIDATION_ERROR');

    const regRes = await agent
      .post('/api/auth/register')
      .set('X-CSRF-Token', csrfToken)
      .send({
        fullName: 'Elena Vance',
        email: 'Elena.Vance@example.com',
        password: 'StrongPassword#2026',
      });
    expect(regRes.status).toBe(201);
    expect(regRes.body.data.user.email).toBe('elena.vance@example.com');
    expect(regRes.body.data.user.emailVerified).toBe(false);

    // Case-insensitive duplicate email check
    const dupRes = await agent
      .post('/api/auth/register')
      .set('X-CSRF-Token', csrfToken)
      .send({
        fullName: 'Elena Duplicate',
        email: 'ELENA.VANCE@example.com',
        password: 'StrongPassword#2026',
      });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
  });

  it('blocks login until email is verified, verifies with single-use token, and authenticates session', async () => {
    const { agent, csrfToken } = await initAgent();

    const blockedLogin = await agent
      .post('/api/auth/login')
      .set('X-CSRF-Token', csrfToken)
      .send({
        email: 'elena.vance@example.com',
        password: 'StrongPassword#2026',
        rememberMe: true,
      });
    expect(blockedLogin.status).toBe(403);
    expect(blockedLogin.body.error.code).toBe('EMAIL_NOT_VERIFIED');

    // Resend verification
    const resendRes = await agent
      .post('/api/auth/resend-verification')
      .set('X-CSRF-Token', csrfToken)
      .send({ email: 'elena.vance@example.com' });
    expect(resendRes.status).toBe(200);

    const outbox = mailer.getSandboxOutbox('elena.vance@example.com');
    expect(outbox.length).toBeGreaterThan(0);
    const verifyToken = extractTokenFromUrl(outbox[0]!.actionUrl);

    const verifyRes = await agent
      .post('/api/auth/verify-email')
      .set('X-CSRF-Token', csrfToken)
      .send({ token: verifyToken });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.emailVerified).toBe(true);

    // Single-use token cannot be reused
    const reuseRes = await agent
      .post('/api/auth/verify-email')
      .set('X-CSRF-Token', csrfToken)
      .send({ token: verifyToken });
    expect(reuseRes.status).toBe(400);

    // Login succeeds now
    const loginRes = await agent
      .post('/api/auth/login')
      .set('X-CSRF-Token', csrfToken)
      .send({
        email: 'elena.vance@example.com',
        password: 'StrongPassword#2026',
        rememberMe: true,
      });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.user.emailVerified).toBe(true);
    expect(loginRes.body.data.session.rememberMe).toBe(true);

    const setCookies = loginRes.headers['set-cookie'] as string[] | undefined;
    expect(setCookies?.some((c) => c.includes('HttpOnly'))).toBe(true);

    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('elena.vance@example.com');
  });

  it('locks account after repeated failed logins and supports password reset with session revocation', async () => {
    const { agent: sessionAgent, csrfToken: sessionCsrf } = await initAgent();
    const { agent: resetAgent, csrfToken: resetCsrf } = await initAgent();

    // Sign in on sessionAgent first to verify password reset revokes active sessions
    const activeLogin = await sessionAgent
      .post('/api/auth/login')
      .set('X-CSRF-Token', sessionCsrf)
      .send({
        email: 'elena.vance@example.com',
        password: 'StrongPassword#2026',
        rememberMe: false,
      });
    expect(activeLogin.status).toBe(200);

    // Trigger 5 failed attempts
    for (let i = 0; i < 4; i++) {
      const bad = await resetAgent
        .post('/api/auth/login')
        .set('X-CSRF-Token', resetCsrf)
        .send({
          email: 'elena.vance@example.com',
          password: 'WrongPassword!1',
        });
      expect(bad.status).toBe(401);
    }

    const locked = await resetAgent
      .post('/api/auth/login')
      .set('X-CSRF-Token', resetCsrf)
      .send({
        email: 'elena.vance@example.com',
        password: 'WrongPassword!1',
      });
    expect(locked.status).toBe(429);
    expect(locked.body.error.code).toBe('ACCOUNT_TEMPORARILY_LOCKED');

    // Request password reset
    const forgotRes = await resetAgent
      .post('/api/auth/forgot-password')
      .set('X-CSRF-Token', resetCsrf)
      .send({ email: 'elena.vance@example.com' });
    expect(forgotRes.status).toBe(200);

    const resetMsg = mailer
      .getSandboxOutbox('elena.vance@example.com')
      .find((m) => m.kind === 'password_reset');
    expect(resetMsg).toBeDefined();
    const resetToken = extractTokenFromUrl(resetMsg!.actionUrl);

    const resetRes = await resetAgent
      .post('/api/auth/reset-password')
      .set('X-CSRF-Token', resetCsrf)
      .send({
        token: resetToken,
        newPassword: 'UpdatedPassword#2026',
      });
    expect(resetRes.status).toBe(200);

    // Old active session must now be revoked
    const oldMe = await sessionAgent.get('/api/auth/me');
    expect(oldMe.status).toBe(401);

    // Login with new password succeeds
    const newLogin = await resetAgent
      .post('/api/auth/login')
      .set('X-CSRF-Token', resetCsrf)
      .send({
        email: 'elena.vance@example.com',
        password: 'UpdatedPassword#2026',
        rememberMe: false,
      });
    expect(newLogin.status).toBe(200);

    // Logout revokes session
    const logoutRes = await resetAgent
      .post('/api/auth/logout')
      .set('X-CSRF-Token', resetCsrf);
    expect(logoutRes.status).toBe(200);

    const afterLogoutMe = await resetAgent.get('/api/auth/me');
    expect(afterLogoutMe.status).toBe(401);
  });
});
