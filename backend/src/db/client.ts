import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { Pool, type QueryResultRow } from 'pg';
import { env } from '../config/env.js';

export interface DbQueryResult<T extends QueryResultRow = Record<string, unknown>> {
  rows: T[];
  rowCount: number | null;
}

export interface DbClient {
  query<T extends QueryResultRow = Record<string, unknown>>(
    text: string,
    params?: unknown[],
  ): Promise<DbQueryResult<T>>;
  exec(sql: string): Promise<void>;
}

export interface DatabaseAdapter extends DbClient {
  driver: 'postgres' | 'pglite';
  transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

class PgDatabaseAdapter implements DatabaseAdapter {
  public readonly driver = 'postgres' as const;
  private readonly pool: Pool;

  constructor(connectionString: string, ssl: boolean) {
    this.pool = new Pool({
      connectionString,
      ssl: ssl ? { rejectUnauthorized: false } : false,
      max: 15,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });
  }

  async query<T extends QueryResultRow = Record<string, unknown>>(
    text: string,
    params: unknown[] = [],
  ): Promise<DbQueryResult<T>> {
    const res = await this.pool.query<T>(text, params);
    return { rows: res.rows, rowCount: res.rowCount };
  }

  async exec(sql: string): Promise<void> {
    await this.pool.query(sql);
  }

  async transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const txClient: DbClient = {
        query: async <R extends QueryResultRow = Record<string, unknown>>(
          text: string,
          params: unknown[] = [],
        ) => {
          const res = await client.query<R>(text, params);
          return { rows: res.rows, rowCount: res.rowCount };
        },
        exec: async (sql: string) => {
          await client.query(sql);
        },
      };
      const result = await fn(txClient);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

class PgliteDatabaseAdapter implements DatabaseAdapter {
  public readonly driver = 'pglite' as const;
  private readonly db: PGlite;
  private txLock: Promise<void> = Promise.resolve();

  constructor(dataDir?: string) {
    if (dataDir && dataDir !== 'memory://') {
      const resolved = path.resolve(process.cwd(), dataDir);
      fs.mkdirSync(resolved, { recursive: true });
      this.db = new PGlite(resolved);
    } else {
      this.db = new PGlite();
    }
  }

  async query<T extends QueryResultRow = Record<string, unknown>>(
    text: string,
    params: unknown[] = [],
  ): Promise<DbQueryResult<T>> {
    const res = await this.db.query<T>(text, params);
    return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
  }

  async exec(sql: string): Promise<void> {
    await this.db.exec(sql);
  }

  async transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
    // Serialize PGlite transactions cleanly in-process
    const run = this.txLock.then(() =>
      this.db.transaction(async (tx) => {
        const txClient: DbClient = {
          query: async <R extends QueryResultRow = Record<string, unknown>>(
            text: string,
            params: unknown[] = [],
          ) => {
            const res = await tx.query<R>(text, params);
            return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
          },
          exec: async (sql: string) => {
            await tx.exec(sql);
          },
        };
        return fn(txClient);
      }),
    );
    this.txLock = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  async close(): Promise<void> {
    await this.db.close();
  }
}

export function createDatabaseAdapter(options?: {
  driver?: 'postgres' | 'pglite';
  databaseUrl?: string;
  ssl?: boolean;
  pgliteDataDir?: string;
}): DatabaseAdapter {
  const driver = options?.driver ?? env.DB_DRIVER;
  const databaseUrl = options?.databaseUrl ?? env.DATABASE_URL;
  const ssl = options?.ssl ?? env.DB_SSL;
  const pgliteDataDir = options?.pgliteDataDir ?? env.PGLITE_DATA_DIR;

  if (driver === 'postgres') {
    if (!databaseUrl) {
      throw new Error('DATABASE_URL must be configured when DB_DRIVER=postgres');
    }
    return new PgDatabaseAdapter(databaseUrl, ssl);
  }

  return new PgliteDatabaseAdapter(pgliteDataDir);
}
