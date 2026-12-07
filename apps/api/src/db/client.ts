import { Pool, type PoolClient, type PoolConfig } from 'pg';
import type { DatabaseSslMode } from '../config';

export interface DatabaseQueryResult<
  T extends Record<string, unknown> = Record<string, unknown>,
> {
  readonly rows: T[];
  readonly rowCount: number;
}

export interface DatabaseClient {
  readonly engine: 'pg' | 'pglite';
  query<T extends Record<string, unknown> = Record<string, unknown>>(
    sql: string,
    params?: readonly unknown[]
  ): Promise<DatabaseQueryResult<T>>;
  exec(sql: string): Promise<void>;
  transaction<T>(fn: (tx: DatabaseClient) => Promise<T>): Promise<T>;
  close(): Promise<void>;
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
 * Creates an in-memory real PostgreSQL WASM instance via @electric-sql/pglite.
 * Strictly restricted to local development and automated tests; forbidden in production.
 * Dynamically imported so production images without devDependencies never require PGlite.
 */
export async function createEmbeddedPostgresClient(
  nodeEnv: string | undefined = process.env.NODE_ENV
): Promise<DatabaseClient> {
  if (nodeEnv === 'production') {
    throw new Error(
      'Embedded PostgreSQL (PGlite) is strictly forbidden when NODE_ENV=production. Configure DATABASE_URL for real PostgreSQL.'
    );
  }

  const { PGlite } = await import('@electric-sql/pglite');
  const db = new PGlite();
  await db.waitReady;

  const client: DatabaseClient = {
    engine: 'pglite',
    async query<T extends Record<string, unknown> = Record<string, unknown>>(
      sql: string,
      params?: readonly unknown[]
    ): Promise<DatabaseQueryResult<T>> {
      const result = await db.query<T>(sql, params ? [...params] : undefined);
      return {
        rows: result.rows,
        rowCount: result.affectedRows ?? result.rows.length,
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
