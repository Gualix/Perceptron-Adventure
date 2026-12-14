import path from 'node:path';
import { parseApiConfig, requireDatabaseUrl } from './config';
import {
  createEmbeddedPostgresClient,
  createPgDatabaseClient,
  resolveServerDatabaseClient,
} from './db/client';
import { runMigrations, runSeeds } from './db/migrator';
import { seedDevTestAccounts } from './devSeed';

async function main(): Promise<void> {
  const [, , command, ...flags] = process.argv;
  const useEmbedded = flags.includes('--embedded');
  const resetPasswords = flags.includes('--reset-passwords');

  if (command !== 'migrate' && command !== 'seed' && command !== 'seed-dev-accounts') {
    console.error(
      'Usage: tsx apps/api/src/cli.ts <migrate|seed|seed-dev-accounts> [--embedded] [--reset-passwords]'
    );
    process.exitCode = 1;
    return;
  }

  const rootDir = process.cwd();
  const migrationsDir = path.join(rootDir, 'db', 'migrations');
  const seedsDir = path.join(rootDir, 'db', 'seeds');

  const config = parseApiConfig(process.env);

  if (command === 'seed-dev-accounts') {
    if (config.nodeEnv === 'production') {
      throw new Error('seed-dev-accounts is strictly disabled when NODE_ENV=production.');
    }
    const db = await resolveServerDatabaseClient(config);
    try {
      await runMigrations(db, migrationsDir);
      await runSeeds(db, seedsDir);
      const result = await seedDevTestAccounts(db, {
        nodeEnv: config.nodeEnv,
        encryptionKey: config.authEncryptionKey,
        playerPassword: process.env.DEV_SEED_PLAYER_PASSWORD,
        adminPassword: process.env.DEV_SEED_ADMIN_PASSWORD,
        resetPasswords,
      });

      console.log(
        `[db:seed:dev-accounts] engine=${db.engine} storage=${db.storageMode ?? 'default'}`
      );
      for (const account of result.accounts) {
        console.log(
          `  - ${account.displayUsername} (${account.email}) role=${account.role.toUpperCase()} status=${account.status}`
        );
        if (account.temporaryPassword) {
          console.log(`    temporaryPassword=${account.temporaryPassword}`);
        } else {
          console.log(
            '    temporaryPassword=(unchanged; pass --reset-passwords or DEV_SEED_*_PASSWORD to rotate)'
          );
        }
        if (account.mfaSecretBase32) {
          console.log(`    mfaSecretBase32=${account.mfaSecretBase32}`);
          if (account.mfaRecoveryCodes && account.mfaRecoveryCodes.length > 0) {
            console.log(`    mfaBackupCodeSample=${account.mfaRecoveryCodes[0]}`);
          }
        }
      }
      return;
    } finally {
      await db.close();
    }
  }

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
