import fs from 'node:fs';
import path from 'node:path';
import { Pool, type PoolClient, type PoolConfig } from 'pg';
import type { ApiConfig, DatabaseSslMode } from '../config';

export interface DatabaseQueryResult<
  T extends Record<string, unknown> = Record<string, unknown>,
> {
  readonly rows: T[];
  readonly rowCount: number;
}

export type DatabaseStorageMode = 'remote-postgres' | 'persistent-disk' | 'in-memory';

export interface DatabaseClient {
  readonly engine: 'pg' | 'pglite';
  readonly storageMode?: DatabaseStorageMode;
  query<T extends Record<string, unknown> = Record<string, unknown>>(
    sql: string,
    params?: readonly unknown[]
  ): Promise<DatabaseQueryResult<T>>;
  exec(sql: string): Promise<void>;
  transaction<T>(fn: (tx: DatabaseClient) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

export const DEFAULT_DEV_PGLITE_DIR = '.data/pglite';

export function resolveCanonicalPgliteDir(
  configuredDir: string | undefined,
  baseDir: string = process.cwd()
): string {
  const trimmed = configuredDir?.trim();
  const target = trimmed && trimmed.length > 0 ? trimmed : DEFAULT_DEV_PGLITE_DIR;
  return path.resolve(baseDir, target);
}

export interface PgClientOptions {
  readonly sslMode?: DatabaseSslMode;
  readonly maxConnections?: number;
}

function resolvePgSslOption(sslMode: DatabaseSslMode): PoolConfig['ssl'] {
  if (sslMode === 'disable') {
    return undefined;
  }
  if (sslMode === 'verify-full') {
    return { rejectUnauthorized: true };
  }
  return { rejectUnauthorized: false };
}

function wrapPoolClient(client: PoolClient): DatabaseClient {
  const scoped: DatabaseClient = {
    engine: 'pg',
    storageMode: 'remote-postgres',
    async query<T extends Record<string, unknown> = Record<string, unknown>>(
      sql: string,
      params?: readonly unknown[]
    ): Promise<DatabaseQueryResult<T>> {
      const result = await client.query<T>(sql, params ? [...params] : undefined);
      return {
        rows: result.rows,
        rowCount: result.rowCount ?? result.rows.length,
      };
    },
    async exec(sql: string): Promise<void> {
      await client.query(sql);
    },
    async transaction<T>(fn: (tx: DatabaseClient) => Promise<T>): Promise<T> {
      return fn(scoped);
    },
    async close(): Promise<void> {
      // Scoped transaction client is released by the parent transaction boundary.
    },
  };
  return scoped;
}

export function createPgDatabaseClient(
  connectionString: string,
  options: PgClientOptions = {}
): DatabaseClient {
  const sslMode = options.sslMode ?? 'disable';
  const pool = new Pool({
    connectionString,
    ssl: resolvePgSslOption(sslMode),
    max: options.maxConnections ?? 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });

  return {
    engine: 'pg',
    storageMode: 'remote-postgres',
    async query<T extends Record<string, unknown> = Record<string, unknown>>(
      sql: string,
      params?: readonly unknown[]
    ): Promise<DatabaseQueryResult<T>> {
      const result = await pool.query<T>(sql, params ? [...params] : undefined);
      return {
        rows: result.rows,
        rowCount: result.rowCount ?? result.rows.length,
      };
    },
    async exec(sql: string): Promise<void> {
      await pool.query(sql);
    },
    async transaction<T>(fn: (tx: DatabaseClient) => Promise<T>): Promise<T> {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const value = await fn(wrapPoolClient(client));
        await client.query('COMMIT');
        return value;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },
    async close(): Promise<void> {
      await pool.end();
    },
  };
}

/**
 * Creates a real PostgreSQL WASM instance via @electric-sql/pglite.
 * Strictly restricted to local development (when DATABASE_URL is unset) and automated tests;
 * strictly forbidden in production. Never silently downgrades persistent disk storage to memory.
 */
export async function createEmbeddedPostgresClient(
  nodeEnv: string | undefined = process.env.NODE_ENV,
  dataDir?: string
): Promise<DatabaseClient> {
  if (nodeEnv === 'production') {
    throw new Error(
      'Embedded PostgreSQL (PGlite) is strictly forbidden when NODE_ENV=production. Configure DATABASE_URL for real PostgreSQL.'
    );
  }

  const { PGlite } = await import('@electric-sql/pglite');
  let db: InstanceType<typeof PGlite>;
  let storageMode: DatabaseStorageMode;

  if (dataDir && dataDir.trim().length > 0) {
    const resolvedDir = path.resolve(dataDir);
    fs.mkdirSync(resolvedDir, { recursive: true });
    const stalePidPath = path.join(resolvedDir, 'postmaster.pid');
    if (fs.existsSync(stalePidPath)) {
      fs.rmSync(stalePidPath, { force: true });
    }
    db = new PGlite(resolvedDir);
    await db.waitReady;
    storageMode = 'persistent-disk';
  } else {
    db = new PGlite();
    await db.waitReady;
    storageMode = 'in-memory';
  }

  const client: DatabaseClient = {
    engine: 'pglite',
    storageMode,
    async query<T extends Record<string, unknown> = Record<string, unknown>>(
      sql: string,
      params?: readonly unknown[]
    ): Promise<DatabaseQueryResult<T>> {
      const result = await db.query<T>(sql, params ? [...params] : undefined);
      return {
        rows: result.rows,
        rowCount:
          result.rows.length > 0 ? result.rows.length : (result.affectedRows ?? 0),
      };
    },
    async exec(sql: string): Promise<void> {
      await db.exec(sql);
    },
    async transaction<T>(fn: (tx: DatabaseClient) => Promise<T>): Promise<T> {
      await db.exec('BEGIN');
      try {
        const value = await fn(client);
        await db.exec('COMMIT');
        return value;
      } catch (error) {
        await db.exec('ROLLBACK');
        throw error;
      }
    },
    async close(): Promise<void> {
      await db.close();
    },
  };

  return client;
}

/**
 * Resolves the database client with zero silent fallbacks:
 * - NODE_ENV=production: PostgreSQL via DATABASE_URL is MANDATORY and verified on startup.
 *   Never falls back to PGlite on missing URL or connection errors.
 * - development/test: If DATABASE_URL is configured, PostgreSQL connection is MANDATORY and
 *   fails immediately if unreachable (zero silent switch to PGlite).
 *   PGlite is ONLY used when DATABASE_URL is empty/unset.
 */
export async function resolveServerDatabaseClient(
  config: ApiConfig
): Promise<DatabaseClient> {
  if (config.nodeEnv === 'production') {
    if (!config.databaseUrl) {
      throw new Error(
        'DATABASE_URL is mandatory in production. Refusing to start without real PostgreSQL.'
      );
    }
    const pgClient = createPgDatabaseClient(config.databaseUrl, {
      sslMode: config.databaseSsl,
      maxConnections: config.databasePoolMax,
    });
    try {
      await pgClient.query('SELECT 1 AS ok');
    } catch (error: unknown) {
      await pgClient.close().catch(() => undefined);
      const reason = error instanceof Error ? error.message : 'connection failed';
      throw new Error(
        `Failed to connect to production PostgreSQL database (${reason}). Refusing to fall back to embedded storage.`,
        { cause: error }
      );
    }
    return pgClient;
  }

  if (config.databaseUrl) {
    const pgClient = createPgDatabaseClient(config.databaseUrl, {
      sslMode: config.databaseSsl,
      maxConnections: config.databasePoolMax,
    });
    try {
      await pgClient.query('SELECT 1 AS ok');
      return pgClient;
    } catch (error: unknown) {
      await pgClient.close().catch(() => undefined);
      const reason = error instanceof Error ? error.message : 'connection failed';
      throw new Error(
        `DATABASE_URL is configured but PostgreSQL connection failed (${reason}). Refusing silent fallback to PGlite; clear DATABASE_URL to use PGlite in development.`,
        { cause: error }
      );
    }
  }

  const pgliteDir =
    config.nodeEnv === 'development'
      ? resolveCanonicalPgliteDir(config.pgliteDataDir)
      : config.pgliteDataDir;

  return createEmbeddedPostgresClient(config.nodeEnv, pgliteDir);
}
