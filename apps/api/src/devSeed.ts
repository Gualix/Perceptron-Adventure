import crypto from 'node:crypto';
import type { UserRole } from '../../../packages/contracts/src/index';
import { hashPassword } from './auth/crypto';
import { normalizeEmail, normalizeUsername, setupTotpMfa } from './auth/service';
import type { DatabaseClient } from './db/client';

export interface DevSeedAccountSpec {
  readonly displayUsername: string;
  readonly email: string;
  readonly role: Extract<UserRole, 'player' | 'admin'>;
  readonly protagonistName: string;
}

export const DEV_TEST_ACCOUNT_SPECS: readonly DevSeedAccountSpec[] = [
  {
    displayUsername: 'PlayerTest',
    email: 'player@test.example',
    role: 'player',
    protagonistName: 'Mito',
  },
  {
    displayUsername: 'AdminTest',
    email: 'admin@test.example',
    role: 'admin',
    protagonistName: 'Admin Mito',
  },
] as const;

export interface SeedDevAccountsOptions {
  readonly nodeEnv: 'development' | 'test' | 'production';
  readonly encryptionKey: string;
  readonly playerPassword?: string;
  readonly adminPassword?: string;
  readonly resetPasswords?: boolean;
}

export interface SeededDevAccountSummary {
  readonly userId: string;
  readonly displayUsername: string;
  readonly usernameNormalized: string;
  readonly email: string;
  readonly role: Extract<UserRole, 'player' | 'admin'>;
  readonly status: 'created' | 'existing' | 'updated';
  /** Present only when newly created or explicitly reset; never persisted in logs or code. */
  readonly temporaryPassword?: string;
  readonly mfaSecretBase32?: string;
  readonly mfaRecoveryCodes?: readonly string[];
}

export interface SeedDevAccountsResult {
  readonly accounts: readonly SeededDevAccountSummary[];
}

function generateSecureTemporaryPassword(): string {
  // 18 random bytes -> 24 URL-safe base64 chars, always >= 12 chars NIST policy
  return `Dev-${crypto.randomBytes(15).toString('base64url')}`;
}

function resolvePasswordForSeed(configured: string | undefined): string {
  const trimmed = configured?.trim();
  if (trimmed && trimmed.length > 0) {
    if (trimmed.length < 12 || trimmed.length > 128) {
      throw new Error(
        'Configured dev seed password must be between 12 and 128 characters.'
      );
    }
    return trimmed;
  }
  return generateSecureTemporaryPassword();
}

/**
 * Idempotent development-only seeder for PlayerTest and AdminTest accounts.
 * Strictly blocked when NODE_ENV === 'production'. Never embeds static passwords.
 */
export async function seedDevTestAccounts(
  db: DatabaseClient,
  options: SeedDevAccountsOptions
): Promise<SeedDevAccountsResult> {
  if (options.nodeEnv === 'production') {
    throw new Error('Refusing to seed development test accounts in NODE_ENV=production.');
  }

  const summaries: SeededDevAccountSummary[] = [];

  for (const spec of DEV_TEST_ACCOUNT_SPECS) {
    const usernameNormalized = normalizeUsername(spec.displayUsername);
    const emailNormalized = normalizeEmail(spec.email);
    const configuredPassword =
      spec.role === 'admin' ? options.adminPassword : options.playerPassword;

    const existingRes = await db.query<{ id: string; role: UserRole }>(
      `SELECT id, role
       FROM users
       WHERE username_normalized = $1 OR recovery_email_normalized = $2
       LIMIT 1`,
      [usernameNormalized, emailNormalized]
    );
    const existing = existingRes.rows[0];

    if (!existing) {
      const temporaryPassword = resolvePasswordForSeed(configuredPassword);
      const passwordHash = await hashPassword(temporaryPassword);
      const userId = crypto.randomUUID();

      await db.transaction(async (tx) => {
        await tx.query(
          `INSERT INTO users (
             id,
             username_normalized,
             recovery_email_normalized,
             recovery_email_verified,
             role,
             is_active
           )
           VALUES ($1, $2, $3, TRUE, $4, TRUE)`,
          [userId, usernameNormalized, emailNormalized, spec.role]
        );
        await tx.query(
          `INSERT INTO profiles (user_id, protagonist_name, locale)
           VALUES ($1, $2, 'es')`,
          [userId, spec.protagonistName]
        );
        await tx.query(`INSERT INTO player_settings (user_id) VALUES ($1)`, [userId]);
        await tx.query(
          `INSERT INTO auth_credentials (user_id, password_hash)
           VALUES ($1, $2)`,
          [userId, passwordHash]
        );
      });

      let mfaSecretBase32: string | undefined;
      let mfaRecoveryCodes: readonly string[] | undefined;

      if (spec.role === 'admin') {
        const mfa = await setupTotpMfa(db, {
          userId,
          username: usernameNormalized,
          encryptionKey: options.encryptionKey,
        });
        await db.transaction(async (tx) => {
          await tx.query(
            `UPDATE auth_mfa_totp
             SET is_verified = TRUE, verified_at = NOW()
             WHERE user_id = $1`,
            [userId]
          );
          await tx.query(
            `UPDATE users
             SET mfa_enabled = TRUE, updated_at = NOW()
             WHERE id = $1`,
            [userId]
          );
        });
        mfaSecretBase32 = mfa.manualSecret;
        mfaRecoveryCodes = mfa.recoveryCodes;
      }

      summaries.push({
        userId,
        displayUsername: spec.displayUsername,
        usernameNormalized,
        email: emailNormalized,
        role: spec.role,
        status: 'created',
        temporaryPassword,
        mfaSecretBase32,
        mfaRecoveryCodes,
      });
      continue;
    }

    // Account already exists: keep existing progress/data intact; optionally reset password if requested
    let temporaryPassword: string | undefined;
    let status: 'existing' | 'updated' = 'existing';

    if (
      options.resetPasswords ||
      (configuredPassword && configuredPassword.trim().length >= 12)
    ) {
      temporaryPassword = resolvePasswordForSeed(configuredPassword);
      const passwordHash = await hashPassword(temporaryPassword);
      await db.query(
        `INSERT INTO auth_credentials (user_id, password_hash, password_updated_at, failed_attempts, locked_until)
         VALUES ($1, $2, NOW(), 0, NULL)
         ON CONFLICT (user_id) DO UPDATE SET
           password_hash = EXCLUDED.password_hash,
           password_updated_at = NOW(),
           failed_attempts = 0,
           locked_until = NULL`,
        [existing.id, passwordHash]
      );
      status = 'updated';
    }

    if (existing.role !== spec.role) {
      await db.query(
        `UPDATE users
         SET role = $1, recovery_email_verified = TRUE, is_active = TRUE, updated_at = NOW()
         WHERE id = $2`,
        [spec.role, existing.id]
      );
      status = 'updated';
    }

    summaries.push({
      userId: existing.id,
      displayUsername: spec.displayUsername,
      usernameNormalized,
      email: emailNormalized,
      role: spec.role,
      status,
      temporaryPassword,
    });
  }

  return { accounts: summaries };
}
