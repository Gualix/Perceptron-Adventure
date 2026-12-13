import crypto from 'node:crypto';
import type {
  AuthenticatedUser,
  AuthProvider,
  ContractLocaleCode,
  MfaSetupResponse,
  PlayerSettingsContract,
  UpdatePlayerSettingsRequest,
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
import type { GoogleUserProfile } from './googleOAuth';
import type { MailDeliveryAdapter, MailDeliveryResult } from './mailer';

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
  recovery_email_normalized: string | null;
  role: UserRole;
  mfa_enabled: boolean;
  recovery_email_verified: boolean;
  has_password: boolean;
  has_google: boolean;
  protagonist_name: string;
  locale: ContractLocaleCode;
  intro_completed: boolean;
}

interface AuthLookupRow extends Record<string, unknown> {
  id: string;
  username_normalized: string;
  is_active: boolean;
  password_hash: string | null;
  failed_attempts: number | null;
  locked_until: Date | string | null;
}

interface PlayerSettingsRow extends Record<string, unknown> {
  reduced_motion: boolean;
  high_contrast: boolean;
  text_scale: 'normal' | 'large';
  diorama_palette: 'adventure' | 'dusk' | 'frost';
  master_volume: number;
  music_volume: number;
  sfx_volume: number;
  updated_at: Date | string;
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

/**
 * Grants the persistent PostgreSQL `admin` role strictly on the server when
 * an identity has been cryptographically or token-verified and matches ADMIN_EMAIL.
 * Never callable directly from client input.
 */
async function syncVerifiedAdminRole(
  tx: DatabaseClient,
  userId: string,
  verifiedEmail: string | null | undefined,
  configuredAdminEmail: string | undefined,
  verificationMethod: 'google_oauth' | 'email_token'
): Promise<boolean> {
  if (!configuredAdminEmail || !verifiedEmail) {
    return false;
  }
  if (normalizeEmail(verifiedEmail) !== normalizeEmail(configuredAdminEmail)) {
    return false;
  }

  const currentRes = await tx.query<{ role: UserRole }>(
    'SELECT role FROM users WHERE id = $1',
    [userId]
  );
  const currentRole = currentRes.rows[0]?.role;
  if (!currentRole || currentRole === 'admin') {
    return false;
  }

  await tx.query(`UPDATE users SET role = 'admin', updated_at = NOW() WHERE id = $1`, [
    userId,
  ]);
  await tx.query(
    `INSERT INTO admin_audit_logs (id, actor_user_id, actor_role, action, target_resource, metadata)
     VALUES ($1, $2, 'admin', 'admin_role_verified_bootstrap', $3, $4::jsonb)`,
    [
      crypto.randomUUID(),
      userId,
      `users:${userId}`,
      JSON.stringify({ verificationMethod, previousRole: currentRole }),
    ]
  );
  return true;
}

function sanitizeOAuthBaseUsername(email: string, displayName: string): string {
  const emailLocal = email.split('@')[0] ?? displayName;
  const cleaned = emailLocal
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '_')
    .replace(/^[._-]+|[._-]+$/g, '')
    .slice(0, 24);
  if (cleaned.length >= 3) {
    return cleaned;
  }
  return `explorador_${crypto.randomBytes(2).toString('hex')}`;
}

async function allocateUniqueUsername(tx: DatabaseClient, base: string): Promise<string> {
  const candidate = base.slice(0, 32);
  const exists = await tx.query<{ id: string }>(
    'SELECT id FROM users WHERE username_normalized = $1',
    [candidate]
  );
  if (exists.rows.length === 0) {
    return candidate;
  }
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const suffix = crypto.randomBytes(3).toString('hex');
    const nextCandidate = `${base.slice(0, 24)}_${suffix}`;
    const check = await tx.query<{ id: string }>(
      'SELECT id FROM users WHERE username_normalized = $1',
      [nextCandidate]
    );
    if (check.rows.length === 0) {
      return nextCandidate;
    }
  }
  return `user_${crypto.randomBytes(8).toString('hex')}`;
}

export async function authenticateOrRegisterWithGoogle(
  db: DatabaseClient,
  googleProfile: GoogleUserProfile,
  options: {
    readonly adminEmail?: string;
    readonly defaultLocale?: ContractLocaleCode;
  } = {}
): Promise<{ readonly userId: string; readonly isNewRegistration: boolean }> {
  if (!googleProfile.emailVerified) {
    throw new AuthDomainError(
      403,
      'EMAIL_NOT_VERIFIED',
      'Google account email must be verified to sign in.'
    );
  }

  const normalizedEmail = normalizeEmail(googleProfile.email);
  const safeDisplayName =
    googleProfile.displayName.trim().length >= 2
      ? googleProfile.displayName.trim().slice(0, 60)
      : 'Mito';

  return db.transaction(async (tx) => {
    // 1. Existing linked Google identity
    const linkedRes = await tx.query<{ user_id: string; is_active: boolean }>(
      `SELECT o.user_id, u.is_active
       FROM auth_oauth_identities o
       JOIN users u ON u.id = o.user_id
       WHERE o.provider = 'google' AND o.provider_subject = $1`,
      [googleProfile.subject]
    );

    const linked = linkedRes.rows[0];
    if (linked) {
      if (!linked.is_active) {
        throw new AuthDomainError(403, 'ACCOUNT_SUSPENDED', 'Account is suspended.');
      }
      await tx.query(
        `UPDATE auth_oauth_identities
         SET email_normalized = $2,
             email_verified = TRUE,
             display_name = $3,
             updated_at = NOW()
         WHERE provider = 'google' AND provider_subject = $1`,
        [googleProfile.subject, normalizedEmail, safeDisplayName]
      );
      await tx.query(
        `UPDATE users
         SET recovery_email_verified = TRUE,
             updated_at = NOW()
         WHERE id = $1 AND recovery_email_normalized = $2`,
        [linked.user_id, normalizedEmail]
      );
      await syncVerifiedAdminRole(
        tx,
        linked.user_id,
        normalizedEmail,
        options.adminEmail,
        'google_oauth'
      );
      return { userId: linked.user_id, isNewRegistration: false };
    }

    // 2. Match existing account by recovery email (verified by Google)
    const emailMatchRes = await tx.query<{ id: string; is_active: boolean }>(
      `SELECT id, is_active
       FROM users
       WHERE recovery_email_normalized = $1`,
      [normalizedEmail]
    );
    const matchedUser = emailMatchRes.rows[0];
    if (matchedUser) {
      if (!matchedUser.is_active) {
        throw new AuthDomainError(403, 'ACCOUNT_SUSPENDED', 'Account is suspended.');
      }
      await tx.query(
        `INSERT INTO auth_oauth_identities (
           id, user_id, provider, provider_subject, email_normalized, email_verified, display_name
         )
         VALUES ($1, $2, 'google', $3, $4, TRUE, $5)`,
        [
          crypto.randomUUID(),
          matchedUser.id,
          googleProfile.subject,
          normalizedEmail,
          safeDisplayName,
        ]
      );
      await tx.query(
        `UPDATE users
         SET recovery_email_verified = TRUE,
             updated_at = NOW()
         WHERE id = $1`,
        [matchedUser.id]
      );
      await syncVerifiedAdminRole(
        tx,
        matchedUser.id,
        normalizedEmail,
        options.adminEmail,
        'google_oauth'
      );
      return { userId: matchedUser.id, isNewRegistration: false };
    }

    // 3. Create brand-new player account backed by verified Google identity
    const userId = crypto.randomUUID();
    const baseUsername = sanitizeOAuthBaseUsername(
      normalizedEmail,
      googleProfile.displayName
    );
    const username = await allocateUniqueUsername(tx, baseUsername);
    const locale: ContractLocaleCode = options.defaultLocale ?? 'es';

    await tx.query(
      `INSERT INTO users (id, username_normalized, recovery_email_normalized, recovery_email_verified, role)
       VALUES ($1, $2, $3, TRUE, 'player')`,
      [userId, username, normalizedEmail]
    );
    await tx.query(
      `INSERT INTO profiles (user_id, protagonist_name, locale)
       VALUES ($1, $2, $3)`,
      [userId, safeDisplayName, locale]
    );
    await tx.query(
      `INSERT INTO player_settings (user_id)
       VALUES ($1)`,
      [userId]
    );
    await tx.query(
      `INSERT INTO auth_oauth_identities (
         id, user_id, provider, provider_subject, email_normalized, email_verified, display_name
       )
       VALUES ($1, $2, 'google', $3, $4, TRUE, $5)`,
      [
        crypto.randomUUID(),
        userId,
        googleProfile.subject,
        normalizedEmail,
        safeDisplayName,
      ]
    );

    await syncVerifiedAdminRole(
      tx,
      userId,
      normalizedEmail,
      options.adminEmail,
      'google_oauth'
    );

    return { userId, isNewRegistration: true };
  });
}

export async function authenticateWithPassword(
  db: DatabaseClient,
  input: {
    readonly username: string;
    readonly password: string;
  }
): Promise<{ readonly userId: string }> {
  const normalizedIdentifier = normalizeUsername(input.username);
  const result = await db.query<AuthLookupRow>(
    `SELECT u.id, u.username_normalized, u.is_active,
            c.password_hash, c.failed_attempts, c.locked_until
     FROM users u
     LEFT JOIN auth_credentials c ON c.user_id = u.id
     WHERE u.username_normalized = $1 OR u.recovery_email_normalized = $1
     LIMIT 1`,
    [normalizedIdentifier]
  );

  const row = result.rows[0];
  if (!row || !row.is_active || !row.password_hash) {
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
    const nextAttempts = Number(row.failed_attempts ?? 0) + 1;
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

  if (Number(row.failed_attempts ?? 0) > 0 || row.locked_until !== null) {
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
            u.recovery_email_normalized,
            u.role,
            u.mfa_enabled,
            u.recovery_email_verified,
            EXISTS(SELECT 1 FROM auth_credentials c WHERE c.user_id = u.id) AS has_password,
            EXISTS(
              SELECT 1 FROM auth_oauth_identities o
              WHERE o.user_id = u.id AND o.provider = 'google'
            ) AS has_google,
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

  const authProviders: AuthProvider[] = [];
  if (row.has_password) {
    authProviders.push('password');
  }
  if (row.has_google) {
    authProviders.push('google');
  }

  return {
    sessionId: row.session_id,
    csrfToken: row.csrf_token,
    expiresAt: new Date(row.expires_at).toISOString(),
    user: {
      id: row.user_id,
      username: row.username_normalized,
      email: row.recovery_email_normalized ?? null,
      role: row.role,
      mfaEnabled: Boolean(row.mfa_enabled),
      mfaVerified: row.mfa_verified_at !== null,
      recoveryEmailVerified: Boolean(row.recovery_email_verified),
      authProviders,
      hasPassword: Boolean(row.has_password),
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
    readonly introCompleted?: boolean;
  }
): Promise<void> {
  if (
    patch.protagonistName === undefined &&
    patch.locale === undefined &&
    patch.introCompleted === undefined
  ) {
    return;
  }
  await db.query(
    `UPDATE profiles
     SET protagonist_name = COALESCE($2, protagonist_name),
         locale = COALESCE($3, locale),
         intro_completed = COALESCE($4, intro_completed),
         updated_at = NOW()
     WHERE user_id = $1`,
    [
      userId,
      patch.protagonistName ?? null,
      patch.locale ?? null,
      patch.introCompleted ?? null,
    ]
  );
}

function mapPlayerSettingsRow(row: PlayerSettingsRow): PlayerSettingsContract {
  return {
    reducedMotion: Boolean(row.reduced_motion),
    highContrast: Boolean(row.high_contrast),
    textScale: row.text_scale,
    dioramaPalette: row.diorama_palette,
    masterVolume: Number(row.master_volume),
    musicVolume: Number(row.music_volume),
    sfxVolume: Number(row.sfx_volume),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

export async function getPlayerSettings(
  db: DatabaseClient,
  userId: string
): Promise<PlayerSettingsContract> {
  await db.query(
    `INSERT INTO player_settings (user_id)
     VALUES ($1)
     ON CONFLICT (user_id) DO NOTHING`,
    [userId]
  );
  const res = await db.query<PlayerSettingsRow>(
    `SELECT reduced_motion, high_contrast, text_scale, diorama_palette,
            master_volume, music_volume, sfx_volume, updated_at
     FROM player_settings
     WHERE user_id = $1`,
    [userId]
  );
  return mapPlayerSettingsRow(res.rows[0]!);
}

export async function updatePlayerSettings(
  db: DatabaseClient,
  userId: string,
  patch: UpdatePlayerSettingsRequest
): Promise<PlayerSettingsContract> {
  await db.query(
    `INSERT INTO player_settings (user_id)
     VALUES ($1)
     ON CONFLICT (user_id) DO NOTHING`,
    [userId]
  );
  const res = await db.query<PlayerSettingsRow>(
    `UPDATE player_settings
     SET reduced_motion = COALESCE($2, reduced_motion),
         high_contrast = COALESCE($3, high_contrast),
         text_scale = COALESCE($4, text_scale),
         diorama_palette = COALESCE($5, diorama_palette),
         master_volume = COALESCE($6, master_volume),
         music_volume = COALESCE($7, music_volume),
         sfx_volume = COALESCE($8, sfx_volume),
         updated_at = NOW()
     WHERE user_id = $1
     RETURNING reduced_motion, high_contrast, text_scale, diorama_palette,
               master_volume, music_volume, sfx_volume, updated_at`,
    [
      userId,
      patch.reducedMotion ?? null,
      patch.highContrast ?? null,
      patch.textScale ?? null,
      patch.dioramaPalette ?? null,
      patch.masterVolume ?? null,
      patch.musicVolume ?? null,
      patch.sfxVolume ?? null,
    ]
  );
  return mapPlayerSettingsRow(res.rows[0]!);
}

export async function requestPasswordRecovery(
  db: DatabaseClient,
  mailer: MailDeliveryAdapter,
  identifier: string
): Promise<MailDeliveryResult | undefined> {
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
    return undefined;
  }

  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashOpaqueToken(rawToken);
  const expiresAt = new Date(Date.now() + ACTION_TOKEN_TTL_MINUTES * 60_000);

  await db.query(
    `INSERT INTO auth_action_tokens (id, user_id, purpose, token_hash, expires_at)
     VALUES ($1, $2, 'password_reset', $3, $4)`,
    [crypto.randomUUID(), user.id, tokenHash, expiresAt.toISOString()]
  );

  const delivery = await mailer.send({
    kind: 'password_reset',
    toEmail: user.recovery_email_normalized,
    username: user.username_normalized,
    token: rawToken,
    expiresAtIso: expiresAt.toISOString(),
  });
  return delivery ?? undefined;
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
      `INSERT INTO auth_credentials (user_id, password_hash, password_updated_at, failed_attempts, locked_until)
       VALUES ($1, $2, NOW(), 0, NULL)
       ON CONFLICT (user_id) DO UPDATE SET
         password_hash = EXCLUDED.password_hash,
         password_updated_at = NOW(),
         failed_attempts = 0,
         locked_until = NULL`,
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
): Promise<MailDeliveryResult | undefined> {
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
    return undefined;
  }

  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashOpaqueToken(rawToken);
  const expiresAt = new Date(Date.now() + ACTION_TOKEN_TTL_MINUTES * 60_000);

  await db.query(
    `INSERT INTO auth_action_tokens (id, user_id, purpose, token_hash, expires_at)
     VALUES ($1, $2, 'email_verify', $3, $4)`,
    [crypto.randomUUID(), userId, tokenHash, expiresAt.toISOString()]
  );

  const delivery = await mailer.send({
    kind: 'email_verify',
    toEmail: user.recovery_email_normalized,
    username: user.username_normalized,
    token: rawToken,
    expiresAtIso: expiresAt.toISOString(),
  });
  return delivery ?? undefined;
}

export async function confirmEmailVerification(
  db: DatabaseClient,
  token: string,
  configuredAdminEmail?: string
): Promise<{ readonly promotedToAdmin: boolean }> {
  const tokenHash = hashOpaqueToken(token);
  return db.transaction(async (tx) => {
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
    const userRes = await tx.query<{ recovery_email_normalized: string | null }>(
      `UPDATE users
       SET recovery_email_verified = TRUE, updated_at = NOW()
       WHERE id = $1
       RETURNING recovery_email_normalized`,
      [record.user_id]
    );

    const promotedToAdmin = await syncVerifiedAdminRole(
      tx,
      record.user_id,
      userRes.rows[0]?.recovery_email_normalized,
      configuredAdminEmail,
      'email_token'
    );

    return { promotedToAdmin };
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
