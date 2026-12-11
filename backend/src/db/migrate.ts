import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { DatabaseAdapter } from './client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_MIGRATIONS_DIR = path.resolve(__dirname, '../../db/migration');

function resolveMigrationsDir(preferredDir: string): string | null {
  const candidates = [
    preferredDir,
    path.resolve(process.cwd(), 'db/migration'),
    path.resolve(process.cwd(), 'backend/db/migration'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(dir)) {
      return dir;
    }
  }
  return null;
}

export async function runMigrations(
  db: DatabaseAdapter,
  migrationsDir = DEFAULT_MIGRATIONS_DIR,
): Promise<string[]> {
  const resolvedDir = resolveMigrationsDir(migrationsDir);

  if (!resolvedDir) {
    // In serverless bundles where SQL files may not be traced, verify schema already exists
    const check = await db.query<{ exists: boolean }>(
      `SELECT EXISTS (
         SELECT 1 FROM information_schema.tables
         WHERE table_schema = 'public' AND table_name = 'users'
       ) AS exists`,
    );
    if (check.rows[0]?.exists) {
      return [];
    }
    throw new Error(`Migrations directory not found: ${migrationsDir}`);
  }

  await db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const files = fs
    .readdirSync(resolvedDir)
    .filter((file) => file.endsWith('.sql'))
    .sort((a, b) => a.localeCompare(b));

  const appliedRes = await db.query<{ version: string }>(
    'SELECT version FROM schema_migrations',
  );
  const applied = new Set(appliedRes.rows.map((r) => r.version));

  const newlyApplied: string[] = [];

  for (const file of files) {
    if (applied.has(file)) {
      continue;
    }

    const fullPath = path.join(resolvedDir, file);
    const sql = fs.readFileSync(fullPath, 'utf8');

    await db.transaction(async (tx) => {
      await tx.exec(sql);
      await tx.query('INSERT INTO schema_migrations (version) VALUES ($1)', [file]);
    });

    newlyApplied.push(file);
  }

  return newlyApplied;
}
