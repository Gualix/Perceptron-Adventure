import path from 'node:path';
import { parseApiConfig, requireDatabaseUrl } from './config';
import { createEmbeddedPostgresClient, createPgDatabaseClient } from './db/client';
import { runMigrations, runSeeds } from './db/migrator';

async function main(): Promise<void> {
  const [, , command, ...flags] = process.argv;
  const useEmbedded = flags.includes('--embedded');

  if (command !== 'migrate' && command !== 'seed') {
    console.error('Usage: tsx apps/api/src/cli.ts <migrate|seed> [--embedded]');
    process.exitCode = 1;
    return;
  }

  const rootDir = process.cwd();
  const migrationsDir = path.join(rootDir, 'db', 'migrations');
  const seedsDir = path.join(rootDir, 'db', 'seeds');

  const config = parseApiConfig(process.env);
  const db = useEmbedded
    ? await createEmbeddedPostgresClient(config.nodeEnv)
    : createPgDatabaseClient(requireDatabaseUrl(config), {
        sslMode: config.databaseSsl,
        maxConnections: config.databasePoolMax,
      });

  try {
    if (command === 'migrate') {
      const result = await runMigrations(db, migrationsDir);
      console.log(
        `[db:migrate] engine=${db.engine} applied=${result.applied.length} skipped=${result.skipped.length} total=${result.totalApplied}`
      );
      if (result.applied.length > 0) {
        console.log(`[db:migrate] Applied files: ${result.applied.join(', ')}`);
      }
      return;
    }

    if (useEmbedded) {
      await runMigrations(db, migrationsDir);
    }
    const seedResult = await runSeeds(db, seedsDir);
    console.log(
      `[db:seed] engine=${db.engine} executed=${seedResult.executed.join(', ')}`
    );
  } finally {
    await db.close();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Database command failed';
  console.error(`[db:cli] Error: ${message}`);
  process.exitCode = 1;
});
