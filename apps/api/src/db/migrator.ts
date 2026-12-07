import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseClient } from './client';

export interface MigrationRunResult {
  readonly applied: string[];
  readonly skipped: string[];
  readonly totalApplied: number;
}

export interface SeedRunResult {
  readonly executed: string[];
}

export function computeSqlChecksum(sql: string): string {
  const normalized = sql.replace(/\r\n/g, '\n');
  return crypto.createHash('sha256').update(normalized).digest('hex');
}

function listSortedSqlFiles(directory: string): string[] {
  if (!fs.existsSync(directory)) {
    throw new Error(`SQL directory not found: ${directory}`);
  }
  return fs
    .readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.sql'))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, 'en'));
}

export async function runMigrations(
  db: DatabaseClient,
  migrationsDir: string
): Promise<MigrationRunResult> {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      checksum TEXT NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const existingResult = await db.query<{ version: string; checksum: string }>(
    'SELECT version, checksum FROM schema_migrations ORDER BY version ASC'
  );
  const existingMap = new Map(
    existingResult.rows.map((row) => [row.version, row.checksum])
  );

  const files = listSortedSqlFiles(migrationsDir);
  const applied: string[] = [];
  const skipped: string[] = [];

  for (const file of files) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    const checksum = computeSqlChecksum(sql);
    const recordedChecksum = existingMap.get(file);

    if (recordedChecksum !== undefined) {
      if (recordedChecksum !== checksum) {
        throw new Error(
          `Migration checksum mismatch for ${file}. Do not mutate already applied migrations.`
        );
      }
      skipped.push(file);
      continue;
    }

    await db.transaction(async (tx) => {
      await tx.exec(sql);
      await tx.query(
        'INSERT INTO schema_migrations (version, checksum) VALUES ($1, $2) ON CONFLICT (version) DO NOTHING',
        [file, checksum]
      );
    });
    applied.push(file);
  }

  const totalResult = await db.query<{ count: number }>(
    'SELECT COUNT(*)::int AS count FROM schema_migrations'
  );
  const totalApplied = Number(totalResult.rows[0]?.count ?? 0);

  return { applied, skipped, totalApplied };
}

export async function runSeeds(
  db: DatabaseClient,
  seedsDir: string
): Promise<SeedRunResult> {
  const files = listSortedSqlFiles(seedsDir);
  const executed: string[] = [];

  for (const file of files) {
    const sql = fs.readFileSync(path.join(seedsDir, file), 'utf8');
    await db.transaction(async (tx) => {
      await tx.exec(sql);
    });
    executed.push(file);
  }

  return { executed };
}
