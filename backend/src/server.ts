import { env } from './config/env.js';
import { createApp } from './app.js';
import { createDatabaseAdapter } from './db/client.js';
import { runMigrations } from './db/migrate.js';

async function bootstrap() {
  const db = createDatabaseAdapter();
  const applied = await runMigrations(db);
  if (applied.length > 0) {
    console.log(`[DB] Applied migrations (${db.driver}): ${applied.join(', ')}`);
  } else {
    console.log(`[DB] Connected (${db.driver}); schema up to date.`);
  }

  const { app } = createApp({ db });

  const server = app.listen(env.PORT, env.HOST, () => {
    console.log(
      `[SERVER] Monolith Auth API listening on http://${env.HOST}:${env.PORT} (${env.NODE_ENV})`,
    );
  });

  const shutdown = async (signal: string) => {
    console.log(`[SERVER] Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await db.close();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('[BOOTSTRAP_ERROR]', err);
  process.exit(1);
});
