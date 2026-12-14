import path from 'node:path';
import { normalizeEmail, normalizeUsername } from './auth/service';
import { parseApiConfig, requireDatabaseUrl } from './config';
import {
  createEmbeddedPostgresClient,
  createPgDatabaseClient,
  resolveServerDatabaseClient,
  type DatabaseClient,
} from './db/client';
import { runMigrations, runSeeds } from './db/migrator';
import { seedDevTestAccounts } from './devSeed';

export interface PromoteAdminResult {
  readonly userId: string;
  readonly username: string;
  readonly email: string | null;
  readonly previousRole: string;
  readonly role: 'admin';
}

export async function promoteAccountToAdmin(
  db: DatabaseClient,
  rawIdentifier: string
): Promise<PromoteAdminResult> {
  const trimmed = rawIdentifier.trim();
  if (!trimmed) {
    throw new Error('Provide a username or email to promote to admin.');
  }
  const normalizedUsername = normalizeUsername(trimmed);
  const normalizedEmail = trimmed.includes('@') ? normalizeEmail(trimmed) : null;

  const found = await db.query<{
    id: string;
    username_normalized: string;
    recovery_email_normalized: string | null;
    role: string;
  }>(
    `SELECT id, username_normalized, recovery_email_normalized, role
     FROM users
     WHERE username_normalized = $1
        OR ($2::text IS NOT NULL AND recovery_email_normalized = $2)
     LIMIT 1`,
    [normalizedUsername, normalizedEmail]
  );

  const user = found.rows[0];
  if (!user) {
    throw new Error(`No account found matching "${trimmed}".`);
  }

  await db.query(
    `UPDATE users
     SET role = 'admin',
         is_active = TRUE,
         updated_at = NOW()
     WHERE id = $1`,
    [user.id]
  );

  return {
    userId: user.id,
    username: user.username_normalized,
    email: user.recovery_email_normalized,
    previousRole: user.role,
    role: 'admin',
  };
}

async function main(): Promise<void> {
  const [, , command, ...flags] = process.argv;
  const useEmbedded = flags.includes('--embedded');
  const resetPasswords = flags.includes('--reset-passwords');

  if (
    command !== 'migrate' &&
    command !== 'seed' &&
    command !== 'seed-dev-accounts' &&
    command !== 'promote-admin'
  ) {
    console.error(
      'Usage: tsx apps/api/src/cli.ts <migrate|seed|seed-dev-accounts|promote-admin <username_or_email>> [--embedded] [--reset-passwords]'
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

    if (command === 'promote-admin') {
      const identifier = flags.find((arg) => !arg.startsWith('--'));
      if (!identifier) {
        throw new Error(
          'Usage: tsx apps/api/src/cli.ts promote-admin <username_or_email>'
        );
      }
      const promoted = await promoteAccountToAdmin(db, identifier);
      console.log(
        `[db:promote-admin] userId=${promoted.userId} username=${promoted.username} email=${promoted.email ?? 'none'} previousRole=${promoted.previousRole} role=ADMIN`
      );
      console.log(
        '[db:promote-admin] Next sign-in to the Admin Panel will prompt for TOTP MFA setup/verification.'
      );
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

const isDirectRun =
  typeof process.argv[1] === 'string' &&
  (process.argv[1].endsWith('/cli.ts') || process.argv[1].endsWith('\\cli.ts'));

if (isDirectRun) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : 'Database command failed';
    console.error(`[db:cli] Error: ${message}`);
    process.exitCode = 1;
  });
}
