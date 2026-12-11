import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { createDatabaseAdapter, type DatabaseAdapter } from './db/client.js';
import { runMigrations } from './db/migrate.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createHealthRouter } from './routes/healthRoutes.js';
import { AuthService } from './services/authService.js';
import { MailerService } from './services/mailerService.js';

export interface AppDependencies {
  db: DatabaseAdapter;
  mailerService?: MailerService;
  enableRateLimit?: boolean;
}

export function createApp(deps: AppDependencies): {
  app: Express;
  mailerService: MailerService;
  authService: AuthService;
} {
  const app = express();
  const mailerService = deps.mailerService ?? new MailerService();
  const authService = new AuthService(deps.db, mailerService);

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        const normalizedOrigin = origin.replace(/\/$/, '');
        if (env.CORS_ORIGIN_LIST.includes(normalizedOrigin)) {
          callback(null, true);
          return;
        }
        // Allow preview subdomains in non-production if explicitly proxied or matching e2b preview
        if (!env.IS_PROD && /^https:\/\/[a-z0-9-]+\.e2b\.app$/i.test(normalizedOrigin)) {
          callback(null, true);
          return;
        }
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
    }),
  );

  app.use(express.json({ limit: '32kb' }));
  app.use(cookieParser());

  app.use('/api', createHealthRouter(deps.db));
  app.use(
    '/api/auth',
    createAuthRouter({
      authService,
      mailerService,
      enableRateLimit: deps.enableRateLimit,
    }),
  );

  app.use(notFoundHandler);
  app.use(errorHandler);

  return { app, mailerService, authService };
}

// Vercel Serverless / Express framework default export with lazy singleton initialization
let serverlessAppPromise: Promise<Express> | null = null;

async function getServerlessApp(): Promise<Express> {
  if (!serverlessAppPromise) {
    serverlessAppPromise = (async () => {
      const db = createDatabaseAdapter();
      await runMigrations(db);
      const { app } = createApp({ db });
      return app;
    })().catch((err) => {
      serverlessAppPromise = null;
      throw err;
    });
  }
  return serverlessAppPromise;
}

const serverlessApp: Express = express();
serverlessApp.use((req, res, next) => {
  getServerlessApp()
    .then((app) => app(req, res, next))
    .catch((err) => errorHandler(err, req, res, next));
});

export default serverlessApp;
