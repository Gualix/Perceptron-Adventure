import crypto from 'node:crypto';
import type {
  AuthenticatedUser,
  ContractLocaleCode,
  MfaSetupResponse,
  UserRole,
} from '../../../../packages/contracts/src/index';
import type { DatabaseClient } from '../db/client';
import {
  createTotp,
  decryptSecret,
  encryptSecret,
  generateOpaqueToken,
  generateRecoveryCodes,
  generateTotpSecretBase32,
  hashOpaqueToken,
  hashPassword,
  normalizeRecoveryCode,
  verifyDummyPassword,
  verifyPassword,
  verifyTotpCode,
} from './crypto';
import type { MailDeliveryAdapter } from './mailer';

export const ADMIN_ROLES: ReadonlySet<UserRole> = new Set<UserRole>([
  'analyst',
  'support',
  'editor',
  'admin',
]);

const MAX_FAILED_ATTEMPTS = 10;
const LOCKOUT_MINUTES = 15;
const ACTION_TOKEN_TTL_MINUTES = 30;

export interface SessionContext {
  readonly sessionId: string;
  readonly csrfToken: string;
  readonly expiresAt: string;
  readonly user: AuthenticatedUser;
}

interface SessionQueryRow extends Record<string, unknown> {
  session_id: string;
  csrf_token: string;
  expires_at: Date | string;
  mfa_verified_at: Date | string | null;
  user_id: string;
  username_normalized: string;
  role: UserRole;
  mfa_enabled: boolean;
  recovery_email_verified: boolean;
  protagonist_name: string;
  locale: ContractLocaleCode;
  intro_completed: boolean;
}

interface AuthLookupRow extends Record<string, unknown> {
  id: string;
  username_normalized: string;
  is_active: boolean;
  password_hash: string;
  failed_attempts: number;
  locked_until: Date | string | null;
}

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export class AuthDomainError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export async function registerPlayerAccount(
  db: DatabaseClient,
  input: {
    readonly username: string;
    readonly password: string;
    readonly recoveryEmail?: string;
    readonly locale?: ContractLocaleCode;
  }
): Promise<{ readonly userId: string }> {
  const normalizedUsername = normalizeUsername(input.username);
  const normalizedEmail = input.recoveryEmail
    ? normalizeEmail(input.recoveryEmail)
    : null;
  const locale: ContractLocaleCode = input.locale ?? 'es';
  const passwordHash = await hashPassword(input.password);
  const userId = crypto.randomUUID();

  try {
    await db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO users (id, username_normalized, recovery_email_normalized, role)
         VALUES ($1, $2, $3, 'player')`,
        [userId, normalizedUsername, normalizedEmail]
      );
      await tx.query(
        `INSERT INTO profiles (user_id, protagonist_name, locale)
         VALUES ($1, $2, $3)`,
        [userId, 'Mito', locale]
      );
      await tx.query(
        `INSERT INTO player_settings (user_id)
         VALUES ($1)`,
        [userId]
      );
      await tx.query(
        `INSERT INTO auth_credentials (user_id, password_hash)
         VALUES ($1, $2)`,
        [userId, passwordHash]
      );
    });
  } catch (error: unknown) {
    const pgCode =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';
    if (pgCode === '23505') {
      throw new AuthDomainError(
        409,
        'ACCOUNT_CONFLICT',
        'Unable to create account with the provided identifier.'
      );
    }
    throw error;
  }

  return { userId };
}

export async function authenticateWithPassword(
  db: DatabaseClient,
  input: {
    readonly username: string;
    readonly password: string;
  }
): Promise<{ readonly userId: string }> {
  const normalizedUsername = normalizeUsername(input.username);
  const result = await db.query<AuthLookupRow>(
    `SELECT u.id, u.username_normalized, u.is_active,
            c.password_hash, c.failed_attempts, c.locked_until
     FROM users u
     JOIN auth_credentials c ON c.user_id = u.id
     WHERE u.username_normalized = $1`,
    [normalizedUsername]
  );

  const row = result.rows[0];
  if (!row || !row.is_active) {
    await verifyDummyPassword(input.password);
    throw new AuthDomainError(
      401,
      'INVALID_CREDENTIALS',
      'Invalid username or password.'
    );
  }

  if (row.locked_until && new Date(row.locked_until).getTime() > Date.now()) {
    await verifyDummyPassword(input.password);
    throw new AuthDomainError(
      401,
      'INVALID_CREDENTIALS',
      'Invalid username or password.'
    );
  }

  const valid = await verifyPassword(row.password_hash, input.password);
  if (!valid) {
    const nextAttempts = Number(row.failed_attempts) + 1;
    const lockUntil =
      nextAttempts >= MAX_FAILED_ATTEMPTS
        ? new Date(Date.now() + LOCKOUT_MINUTES * 60_000).toISOString()
        : null;
    await db.query(
      `UPDATE auth_credentials
       SET failed_attempts = $2, locked_until = $3
       WHERE user_id = $1`,
      [row.id, nextAttempts, lockUntil]
    );
    throw new AuthDomainError(
      401,
      'INVALID_CREDENTIALS',
      'Invalid username or password.'
    );
  }

  if (Number(row.failed_attempts) > 0 || row.locked_until !== null) {
    await db.query(
      `UPDATE auth_credentials
       SET failed_attempts = 0, locked_until = NULL
       WHERE user_id = $1`,
      [row.id]
    );
  }

  return { userId: row.id };
}

export async function createUserSession(
  db: DatabaseClient,
  input: {
    readonly userId: string;
    readonly ttlHours: number;
    readonly userAgent?: string;
  }
): Promise<{
  readonly sessionId: string;
  readonly sessionToken: string;
  readonly csrfToken: string;
  readonly expiresAt: Date;
}> {
  const sessionId = crypto.randomUUID();
  const sessionToken = generateOpaqueToken(32);
  const tokenHash = hashOpaqueToken(sessionToken);
  const csrfToken = generateOpaqueToken(32);
  const expiresAt = new Date(Date.now() + input.ttlHours * 3_600_000);
  const safeUa = input.userAgent ? input.userAgent.slice(0, 200) : null;

  await db.query(
    `INSERT INTO auth_sessions (id, user_id, token_hash, csrf_token, expires_at, user_agent)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [sessionId, input.userId, tokenHash, csrfToken, expiresAt.toISOString(), safeUa]
  );

  return { sessionId, sessionToken, csrfToken, expiresAt };
}

export async function resolveActiveSession(
  db: DatabaseClient,
  sessionToken: string | undefined
): Promise<SessionContext | null> {
  if (!sessionToken || sessionToken.length < 32) {
    return null;
  }

  const tokenHash = hashOpaqueToken(sessionToken);
  const result = await db.query<SessionQueryRow>(
    `SELECT s.id AS session_id,
            s.csrf_token,
            s.expires_at,
            s.mfa_verified_at,
            u.id AS user_id,
            u.username_normalized,
            u.role,
            u.mfa_enabled,
            u.recovery_email_verified,
            p.protagonist_name,
            p.locale,
            p.intro_completed
     FROM auth_sessions s
     JOIN users u ON u.id = s.user_id
     JOIN profiles p ON p.user_id = u.id
     WHERE s.token_hash = $1
       AND s.revoked_at IS NULL
       AND s.expires_at > NOW()
       AND u.is_active = TRUE`,
    [tokenHash]
  );

  const row = result.rows[0];
  if (!row) {
    return null;
  }

  return {
    sessionId: row.session_id,
    csrfToken: row.csrf_token,
    expiresAt: new Date(row.expires_at).toISOString(),
    user: {
      id: row.user_id,
      username: row.username_normalized,
      role: row.role,
      mfaEnabled: Boolean(row.mfa_enabled),
      mfaVerified: row.mfa_verified_at !== null,
      recoveryEmailVerified: Boolean(row.recovery_email_verified),
      profile: {
        protagonistName: row.protagonist_name,
        locale: row.locale,
        introCompleted: Boolean(row.intro_completed),
      },
    },
  };
}

export async function revokeSessionById(
  db: DatabaseClient,
  sessionId: string
): Promise<void> {
  await db.query(
    `UPDATE auth_sessions
     SET revoked_at = NOW()
     WHERE id = $1 AND revoked_at IS NULL`,
    [sessionId]
  );
}

export async function revokeAllUserSessions(
  db: DatabaseClient,
  userId: string
): Promise<void> {
  await db.query(
    `UPDATE auth_sessions
     SET revoked_at = NOW()
     WHERE user_id = $1 AND revoked_at IS NULL`,
    [userId]
  );
}

export async function updateOwnProfile(
  db: DatabaseClient,
  userId: string,
  patch: {
    readonly protagonistName?: string;
    readonly locale?: ContractLocaleCode;
  }
): Promise<void> {
  if (patch.protagonistName === undefined && patch.locale === undefined) {
    return;
  }
  await db.query(
    `UPDATE profiles
     SET protagonist_name = COALESCE($2, protagonist_name),
         locale = COALESCE($3, locale),
         updated_at = NOW()
     WHERE user_id = $1`,
    [userId, patch.protagonistName ?? null, patch.locale ?? null]
  );
}

export async function requestPasswordRecovery(
  db: DatabaseClient,
  mailer: MailDeliveryAdapter,
  identifier: string
): Promise<void> {
  const normalized = identifier.trim().toLowerCase();
  const result = await db.query<{
    id: string;
    username_normalized: string;
    recovery_email_normalized: string | null;
  }>(
    `SELECT id, username_normalized, recovery_email_normalized
     FROM users
     WHERE (username_normalized = $1 OR recovery_email_normalized = $1)
       AND is_active = TRUE
     LIMIT 1`,
    [normalized]
  );

  const user = result.rows[0];
  if (!user || !user.recovery_email_normalized) {
    // Anti-enumeration: return silently without indicating whether account/email exists
    return;
  }

  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashOpaqueToken(rawToken);
  const expiresAt = new Date(Date.now() + ACTION_TOKEN_TTL_MINUTES * 60_000);

  await db.query(
    `INSERT INTO auth_action_tokens (id, user_id, purpose, token_hash, expires_at)
     VALUES ($1, $2, 'password_reset', $3, $4)`,
    [crypto.randomUUID(), user.id, tokenHash, expiresAt.toISOString()]
  );

  await mailer.send({
    kind: 'password_reset',
    toEmail: user.recovery_email_normalized,
    username: user.username_normalized,
    token: rawToken,
    expiresAtIso: expiresAt.toISOString(),
  });
}

export async function confirmPasswordRecovery(
  db: DatabaseClient,
  token: string,
  newPassword: string
): Promise<void> {
  const tokenHash = hashOpaqueToken(token);
  const newPasswordHash = await hashPassword(newPassword);

  await db.transaction(async (tx) => {
    const tokenRes = await tx.query<{ id: string; user_id: string }>(
      `SELECT id, user_id
       FROM auth_action_tokens
       WHERE token_hash = $1
         AND purpose = 'password_reset'
         AND consumed_at IS NULL
         AND expires_at > NOW()`,
      [tokenHash]
    );

    const record = tokenRes.rows[0];
    if (!record) {
      throw new AuthDomainError(
        400,
        'INVALID_OR_EXPIRED_TOKEN',
        'Recovery token is invalid or has expired.'
      );
    }

    await tx.query(
      `UPDATE auth_action_tokens
       SET consumed_at = NOW()
       WHERE id = $1`,
      [record.id]
    );
    await tx.query(
      `UPDATE auth_credentials
       SET password_hash = $2,
           password_updated_at = NOW(),
           failed_attempts = 0,
           locked_until = NULL
       WHERE user_id = $1`,
      [record.user_id, newPasswordHash]
    );
    // Revoke every existing session on password reset
    await tx.query(
      `UPDATE auth_sessions
       SET revoked_at = NOW()
       WHERE user_id = $1 AND revoked_at IS NULL`,
      [record.user_id]
    );
  });
}

export async function requestEmailVerification(
  db: DatabaseClient,
  mailer: MailDeliveryAdapter,
  userId: string
): Promise<void> {
  const result = await db.query<{
    username_normalized: string;
    recovery_email_normalized: string | null;
    recovery_email_verified: boolean;
  }>(
    `SELECT username_normalized, recovery_email_normalized, recovery_email_verified
     FROM users
     WHERE id = $1 AND is_active = TRUE`,
    [userId]
  );

  const user = result.rows[0];
  if (!user || !user.recovery_email_normalized || user.recovery_email_verified) {
    return;
  }

  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashOpaqueToken(rawToken);
  const expiresAt = new Date(Date.now() + ACTION_TOKEN_TTL_MINUTES * 60_000);

  await db.query(
    `INSERT INTO auth_action_tokens (id, user_id, purpose, token_hash, expires_at)
     VALUES ($1, $2, 'email_verify', $3, $4)`,
    [crypto.randomUUID(), userId, tokenHash, expiresAt.toISOString()]
  );

  await mailer.send({
    kind: 'email_verify',
    toEmail: user.recovery_email_normalized,
    username: user.username_normalized,
    token: rawToken,
    expiresAtIso: expiresAt.toISOString(),
  });
}

export async function confirmEmailVerification(
  db: DatabaseClient,
  token: string
): Promise<void> {
  const tokenHash = hashOpaqueToken(token);
  await db.transaction(async (tx) => {
    const tokenRes = await tx.query<{ id: string; user_id: string }>(
      `SELECT id, user_id
       FROM auth_action_tokens
       WHERE token_hash = $1
         AND purpose = 'email_verify'
         AND consumed_at IS NULL
         AND expires_at > NOW()`,
      [tokenHash]
    );
    const record = tokenRes.rows[0];
    if (!record) {
      throw new AuthDomainError(
        400,
        'INVALID_OR_EXPIRED_TOKEN',
        'Verification token is invalid or has expired.'
      );
    }

    await tx.query(`UPDATE auth_action_tokens SET consumed_at = NOW() WHERE id = $1`, [
      record.id,
    ]);
    await tx.query(
      `UPDATE users SET recovery_email_verified = TRUE, updated_at = NOW() WHERE id = $1`,
      [record.user_id]
    );
  });
}

export async function setupTotpMfa(
  db: DatabaseClient,
  input: {
    readonly userId: string;
    readonly username: string;
    readonly encryptionKey: string;
  }
): Promise<MfaSetupResponse> {
  const base32Secret = generateTotpSecretBase32();
  const ciphertext = encryptSecret(base32Secret, input.encryptionKey);
  const totp = createTotp(input.username, base32Secret);
  const recoveryCodes = generateRecoveryCodes(8);

  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO auth_mfa_totp (user_id, secret_ciphertext, is_verified, last_used_step, verified_at)
       VALUES ($1, $2, FALSE, NULL, NULL)
       ON CONFLICT (user_id) DO UPDATE SET
         secret_ciphertext = EXCLUDED.secret_ciphertext,
         is_verified = FALSE,
         last_used_step = NULL,
         verified_at = NULL,
         created_at = NOW()`,
      [input.userId, ciphertext]
    );

    await tx.query(`DELETE FROM auth_mfa_recovery_codes WHERE user_id = $1`, [
      input.userId,
    ]);

    for (const code of recoveryCodes) {
      const codeHash = hashOpaqueToken(normalizeRecoveryCode(code));
      await tx.query(
        `INSERT INTO auth_mfa_recovery_codes (id, user_id, code_hash)
         VALUES ($1, $2, $3)`,
        [crypto.randomUUID(), input.userId, codeHash]
      );
    }
  });

  return {
    otpauthUri: totp.toString(),
    manualSecret: base32Secret,
    recoveryCodes,
  };
}

export async function verifyTotpMfaAndElevateSession(
  db: DatabaseClient,
  input: {
    readonly userId: string;
    readonly sessionId: string;
    readonly username: string;
    readonly role: UserRole;
    readonly code: string;
    readonly encryptionKey: string;
  }
): Promise<void> {
  const mfaRes = await db.query<{
    secret_ciphertext: string;
    is_verified: boolean;
    last_used_step: string | number | null;
  }>(
    `SELECT secret_ciphertext, is_verified, last_used_step
     FROM auth_mfa_totp
     WHERE user_id = $1`,
    [input.userId]
  );

  const mfaRow = mfaRes.rows[0];
  if (!mfaRow) {
    throw new AuthDomainError(
      400,
      'MFA_NOT_CONFIGURED',
      'TOTP MFA must be initialized before verification.'
    );
  }

  const base32Secret = decryptSecret(mfaRow.secret_ciphertext, input.encryptionKey);
  const lastStep = mfaRow.last_used_step !== null ? Number(mfaRow.last_used_step) : null;

  const totpCheck = verifyTotpCode({
    username: input.username,
    base32Secret,
    code: input.code,
    lastUsedStep: lastStep,
  });

  let usedRecoveryCodeId: string | null = null;
  if (!totpCheck.valid && mfaRow.is_verified) {
    const normalizedRecovery = normalizeRecoveryCode(input.code);
    if (normalizedRecovery.length >= 8) {
      const recoveryHash = hashOpaqueToken(normalizedRecovery);
      const rcRes = await db.query<{ id: string }>(
        `SELECT id FROM auth_mfa_recovery_codes
         WHERE user_id = $1 AND code_hash = $2 AND used_at IS NULL`,
        [input.userId, recoveryHash]
      );
      usedRecoveryCodeId = rcRes.rows[0]?.id ?? null;
    }
  }

  if (!totpCheck.valid && !usedRecoveryCodeId) {
    throw new AuthDomainError(
      401,
      'INVALID_MFA_CODE',
      'Invalid or already used MFA code.'
    );
  }

  await db.transaction(async (tx) => {
    if (totpCheck.valid) {
      await tx.query(
        `UPDATE auth_mfa_totp
         SET is_verified = TRUE,
             last_used_step = $2,
             verified_at = COALESCE(verified_at, NOW())
         WHERE user_id = $1`,
        [input.userId, totpCheck.step]
      );
    } else if (usedRecoveryCodeId) {
      await tx.query(`UPDATE auth_mfa_recovery_codes SET used_at = NOW() WHERE id = $1`, [
        usedRecoveryCodeId,
      ]);
    }

    await tx.query(
      `UPDATE users SET mfa_enabled = TRUE, updated_at = NOW() WHERE id = $1`,
      [input.userId]
    );
    await tx.query(`UPDATE auth_sessions SET mfa_verified_at = NOW() WHERE id = $1`, [
      input.sessionId,
    ]);

    if (ADMIN_ROLES.has(input.role)) {
      await tx.query(
        `INSERT INTO admin_audit_logs (id, actor_user_id, actor_role, action, target_resource, metadata)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
        [
          crypto.randomUUID(),
          input.userId,
          input.role,
          'mfa_session_verified',
          'auth_sessions',
          JSON.stringify({ method: totpCheck.valid ? 'totp' : 'recovery_code' }),
        ]
      );
    }
  });
}
