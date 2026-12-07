import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';
import * as OTPAuth from 'otpauth';
import {
  AdminGuardResponseSchema,
  ApiErrorResponseSchema,
  AuthSessionResponseSchema,
  MfaSetupResponseSchema,
} from '../../../packages/contracts/src/index';
import { buildApiServer } from './app';
import { createMemoryMailAdapter } from './auth/mailer';
import { parseApiConfig } from './config';
import { createEmbeddedPostgresClient } from './db/client';
import { runMigrations, runSeeds } from './db/migrator';

const ROOT_DIR = process.cwd();
const MIGRATIONS_DIR = path.join(ROOT_DIR, 'db', 'migrations');
const SEEDS_DIR = path.join(ROOT_DIR, 'db', 'seeds');

function extractCookieHeader(setCookieHeader: string | string[] | undefined): string {
  const raw = Array.isArray(setCookieHeader) ? setCookieHeader[0] : setCookieHeader;
  assert.ok(raw, 'Expected Set-Cookie header');
  return raw.split(';')[0]!;
}

async function createAuthTestHarness(rateLimitMax = 50) {
  const db = await createEmbeddedPostgresClient('test');
  await runMigrations(db, MIGRATIONS_DIR);
  await runSeeds(db, SEEDS_DIR);
  const mailer = createMemoryMailAdapter();
  const config = parseApiConfig({
    NODE_ENV: 'test',
    CORS_ORIGIN: 'http://localhost:3000',
    APP_VERSION: '0.10.0-e10',
    AUTH_RATE_LIMIT_MAX: String(rateLimitMax),
  });
  const app = buildApiServer({ db, config, mailer, logger: false });
  return { db, mailer, config, app };
}

describe('E10 Real Account, Sessions, Negative Security & Admin TOTP MFA', () => {
  it('registers with Argon2id long passphrase, blocks mass-assignment of role, and rejects weak passwords', async () => {
    const { db, app } = await createAuthTestHarness();
    try {
      // Weak (<12 chars) password must fail
      const shortPw = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: { username: 'mito_short', password: 'short123' },
      });
      assert.equal(shortPw.statusCode, 400);

      // Attempted role elevation during registration must fail (.strict() schema)
      const roleInjection = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: {
          username: 'mito_hacker',
          password: 'mi frase larga sin simbolos raros',
          role: 'admin',
        },
      });
      assert.equal(roleInjection.statusCode, 400);

      // Valid long passphrase (no arbitrary composition constraints) succeeds
      const okRes = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: {
          username: 'Mito_Brisa',
          password: 'aldea brisa siete dominios libre',
          recoveryEmail: 'mito@example.test',
          locale: 'es',
        },
      });
      assert.equal(okRes.statusCode, 201);
      const setCookie = String(okRes.headers['set-cookie']);
      assert.ok(setCookie.includes('HttpOnly'), 'Cookie must be HttpOnly');
      assert.ok(setCookie.includes('SameSite=Lax'), 'Cookie must be SameSite=Lax');

      const body = AuthSessionResponseSchema.parse(okRes.json());
      assert.equal(body.user.username, 'mito_brisa');
      assert.equal(body.user.role, 'player');

      // Verify password stored as Argon2id hash (never plaintext)
      const credRow = await db.query<{ password_hash: string }>(
        'SELECT password_hash FROM auth_credentials WHERE user_id = $1',
        [body.user.id]
      );
      assert.ok(credRow.rows[0]?.password_hash.startsWith('$argon2id$'));

      // Duplicate username conflict
      const dupRes = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: {
          username: 'mito_brisa',
          password: 'otra frase suficientemente larga',
        },
      });
      assert.equal(dupRes.statusCode, 409);
    } finally {
      await app.close();
      await db.close();
    }
  });

  it('prevents account enumeration on login and isolates cross-account sessions and profiles', async () => {
    const { db, app } = await createAuthTestHarness();
    try {
      const regA = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: {
          username: 'player_alpha',
          password: 'alpha passphrase secure long',
        },
      });
      const regB = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: {
          username: 'player_beta',
          password: 'beta passphrase secure long',
        },
      });
      const cookieA = extractCookieHeader(regA.headers['set-cookie']);
      const cookieB = extractCookieHeader(regB.headers['set-cookie']);
      const sessionA = AuthSessionResponseSchema.parse(regA.json());
      const sessionB = AuthSessionResponseSchema.parse(regB.json());
      assert.notEqual(sessionA.user.id, sessionB.user.id);

      // Login anti-enumeration: wrong password vs nonexistent user return identical 401 code/message
      const wrongPw = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { username: 'player_alpha', password: 'wrong password value' },
      });
      const unknownUser = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { username: 'nonexistent_user', password: 'wrong password value' },
      });
      assert.equal(wrongPw.statusCode, 401);
      assert.equal(unknownUser.statusCode, 401);
      const err1 = ApiErrorResponseSchema.parse(wrongPw.json());
      const err2 = ApiErrorResponseSchema.parse(unknownUser.json());
      assert.equal(err1.code, 'INVALID_CREDENTIALS');
      assert.equal(err2.code, 'INVALID_CREDENTIALS');
      assert.equal(err1.message, err2.message);

      // User A updates own profile; User B remains unaffected
      const patchA = await app.inject({
        method: 'PATCH',
        url: '/api/v1/me/profile',
        headers: {
          cookie: cookieA,
          'x-csrf-token': sessionA.csrfToken,
          origin: 'http://localhost:3000',
        },
        payload: { protagonistName: 'Nadia', locale: 'en' },
      });
      assert.equal(patchA.statusCode, 200);
      const updatedA = AuthSessionResponseSchema.parse(patchA.json());
      assert.equal(updatedA.user.profile.protagonistName, 'Nadia');
      assert.equal(updatedA.user.profile.locale, 'en');

      // Cross-account check: User B's /api/v1/me strictly returns User B's profile
      const meB = await app.inject({
        method: 'GET',
        url: '/api/v1/me',
        headers: { cookie: cookieB },
      });
      assert.equal(meB.statusCode, 200);
      const parsedB = AuthSessionResponseSchema.parse(meB.json());
      assert.equal(parsedB.user.id, sessionB.user.id);
      assert.equal(parsedB.user.profile.protagonistName, 'Mito');

      // Attempted cross-account CSRF token reuse (User A using User B's CSRF token) must fail
      const crossCsrf = await app.inject({
        method: 'PATCH',
        url: '/api/v1/me/profile',
        headers: {
          cookie: cookieA,
          'x-csrf-token': sessionB.csrfToken,
          origin: 'http://localhost:3000',
        },
        payload: { protagonistName: 'Hijacked' },
      });
      assert.equal(crossCsrf.statusCode, 403);
      assert.equal(ApiErrorResponseSchema.parse(crossCsrf.json()).code, 'CSRF_INVALID');

      // Untrusted Origin header on mutating request must fail
      const badOrigin = await app.inject({
        method: 'PATCH',
        url: '/api/v1/me/profile',
        headers: {
          cookie: cookieA,
          'x-csrf-token': sessionA.csrfToken,
          origin: 'https://evil.example',
        },
        payload: { protagonistName: 'EvilOrigin' },
      });
      assert.equal(badOrigin.statusCode, 403);
      assert.equal(
        ApiErrorResponseSchema.parse(badOrigin.json()).code,
        'ORIGIN_MISMATCH'
      );
    } finally {
      await app.close();
      await db.close();
    }
  });

  it('enforces RBAC role separation, mandatory Admin TOTP MFA, replay protection, and single-use recovery codes', async () => {
    const { db, app } = await createAuthTestHarness();
    try {
      // Regular player is denied admin access (403 FORBIDDEN)
      const playerReg = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: {
          username: 'regular_player',
          password: 'regular player long passphrase',
        },
      });
      const playerCookie = extractCookieHeader(playerReg.headers['set-cookie']);
      const playerAdminCheck = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/guard-check',
        headers: { cookie: playerCookie },
      });
      assert.equal(playerAdminCheck.statusCode, 403);
      assert.equal(
        ApiErrorResponseSchema.parse(playerAdminCheck.json()).code,
        'FORBIDDEN'
      );

      // Register admin candidate and promote via DB (never self-assigned via HTTP)
      const adminReg = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: {
          username: 'ops_admin',
          password: 'admin secure passphrase twelve plus',
        },
      });
      const adminCookie = extractCookieHeader(adminReg.headers['set-cookie']);
      const adminSession = AuthSessionResponseSchema.parse(adminReg.json());
      await db.query(`UPDATE users SET role = 'admin' WHERE id = $1`, [
        adminSession.user.id,
      ]);

      // Admin without verified MFA session must get 403 MFA_REQUIRED
      const preMfaCheck = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/guard-check',
        headers: { cookie: adminCookie },
      });
      assert.equal(preMfaCheck.statusCode, 403);
      assert.equal(ApiErrorResponseSchema.parse(preMfaCheck.json()).code, 'MFA_REQUIRED');

      // Setup TOTP MFA
      const setupRes = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/mfa/setup',
        headers: {
          cookie: adminCookie,
          'x-csrf-token': adminSession.csrfToken,
        },
      });
      assert.equal(setupRes.statusCode, 200);
      const setupData = MfaSetupResponseSchema.parse(setupRes.json());

      // Invalid TOTP code fails
      const badTotp = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/mfa/verify',
        headers: {
          cookie: adminCookie,
          'x-csrf-token': adminSession.csrfToken,
        },
        payload: { code: '000000' },
      });
      assert.equal(badTotp.statusCode, 401);

      // Generate real RFC 6238 TOTP code using otpauth
      const totp = OTPAuth.URI.parse(setupData.otpauthUri) as OTPAuth.TOTP;
      const validCode = totp.generate();

      const verifyRes = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/mfa/verify',
        headers: {
          cookie: adminCookie,
          'x-csrf-token': adminSession.csrfToken,
        },
        payload: { code: validCode },
      });
      assert.equal(verifyRes.statusCode, 200);
      const elevated = AuthSessionResponseSchema.parse(verifyRes.json());
      assert.equal(elevated.user.mfaEnabled, true);
      assert.equal(elevated.user.mfaVerified, true);

      // Admin guard now succeeds and audit log is recorded
      const postMfaCheck = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/guard-check',
        headers: { cookie: adminCookie },
      });
      assert.equal(postMfaCheck.statusCode, 200);
      const guardData = AdminGuardResponseSchema.parse(postMfaCheck.json());
      assert.equal(guardData.role, 'admin');
      assert.equal(guardData.mfaVerified, true);

      const auditRows = await db.query<{ action: string }>(
        'SELECT action FROM admin_audit_logs WHERE actor_user_id = $1',
        [adminSession.user.id]
      );
      assert.equal(auditRows.rows[0]?.action, 'mfa_session_verified');

      // Replaying the exact same TOTP code in the same 30s window must fail
      const replayRes = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/mfa/verify',
        headers: {
          cookie: adminCookie,
          'x-csrf-token': adminSession.csrfToken,
        },
        payload: { code: validCode },
      });
      assert.equal(replayRes.statusCode, 401);

      // Single-use recovery code works once on a fresh login session, then fails on reuse
      const freshLogin = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: {
          username: 'ops_admin',
          password: 'admin secure passphrase twelve plus',
        },
      });
      const freshCookie = extractCookieHeader(freshLogin.headers['set-cookie']);
      const freshSession = AuthSessionResponseSchema.parse(freshLogin.json());
      assert.equal(freshSession.user.mfaVerified, false);

      const recoveryCode = setupData.recoveryCodes[0]!;
      const rcVerify1 = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/mfa/verify',
        headers: {
          cookie: freshCookie,
          'x-csrf-token': freshSession.csrfToken,
        },
        payload: { code: recoveryCode },
      });
      assert.equal(rcVerify1.statusCode, 200);

      const rcVerify2 = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/mfa/verify',
        headers: {
          cookie: freshCookie,
          'x-csrf-token': freshSession.csrfToken,
        },
        payload: { code: recoveryCode },
      });
      assert.equal(rcVerify2.statusCode, 401);
    } finally {
      await app.close();
      await db.close();
    }
  });

  it('handles logout revocation, session expiration, email verification, and password reset revoking all sessions', async () => {
    const { db, app, mailer } = await createAuthTestHarness();
    try {
      const reg = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: {
          username: 'mito_recover',
          password: 'initial password twelve plus',
          recoveryEmail: 'recover@example.test',
        },
      });
      const cookie1 = extractCookieHeader(reg.headers['set-cookie']);
      const session1 = AuthSessionResponseSchema.parse(reg.json());

      // Optional recovery email verification flow
      const reqVerify = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/email/request-verification',
        headers: {
          cookie: cookie1,
          'x-csrf-token': session1.csrfToken,
        },
      });
      assert.equal(reqVerify.statusCode, 200);
      assert.equal(mailer.messages.length, 1);
      const verifyToken = mailer.messages[0]!.token;

      const confirmVerify = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/email/verify',
        payload: { token: verifyToken },
      });
      assert.equal(confirmVerify.statusCode, 200);

      const meVerified = await app.inject({
        method: 'GET',
        url: '/api/v1/me',
        headers: { cookie: cookie1 },
      });
      assert.equal(
        AuthSessionResponseSchema.parse(meVerified.json()).user.recoveryEmailVerified,
        true
      );

      // Logout revokes cookie1 immediately
      const logoutRes = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/logout',
        headers: {
          cookie: cookie1,
          'x-csrf-token': session1.csrfToken,
        },
      });
      assert.equal(logoutRes.statusCode, 200);
      const afterLogout = await app.inject({
        method: 'GET',
        url: '/api/v1/me',
        headers: { cookie: cookie1 },
      });
      assert.equal(afterLogout.statusCode, 401);

      // New login session + simulate expiration in DB
      const login2 = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: {
          username: 'mito_recover',
          password: 'initial password twelve plus',
        },
      });
      const cookie2 = extractCookieHeader(login2.headers['set-cookie']);
      await db.query(
        `UPDATE auth_sessions SET expires_at = NOW() - INTERVAL '5 minutes' WHERE user_id = $1`,
        [session1.user.id]
      );
      const expiredCheck = await app.inject({
        method: 'GET',
        url: '/api/v1/me',
        headers: { cookie: cookie2 },
      });
      assert.equal(expiredCheck.statusCode, 401);

      // Login again so an active session exists prior to password reset
      const login3 = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: {
          username: 'mito_recover',
          password: 'initial password twelve plus',
        },
      });
      const cookie3 = extractCookieHeader(login3.headers['set-cookie']);

      // Password recovery request returns identical generic 200 for nonexistent & existing
      mailer.clear();
      const missingRec = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/recovery/request',
        payload: { identifier: 'nobody@example.test' },
      });
      const realRec = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/recovery/request',
        payload: { identifier: 'recover@example.test' },
      });
      assert.equal(missingRec.statusCode, 200);
      assert.equal(realRec.statusCode, 200);
      assert.equal(missingRec.body, realRec.body);
      assert.equal(mailer.messages.length, 1);

      const resetToken = mailer.messages[0]!.token;
      const confirmReset = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/recovery/confirm',
        payload: {
          token: resetToken,
          newPassword: 'brand new secure passphrase 2026',
        },
      });
      assert.equal(confirmReset.statusCode, 200);

      // Active session cookie3 must be revoked after password reset
      const postResetSession = await app.inject({
        method: 'GET',
        url: '/api/v1/me',
        headers: { cookie: cookie3 },
      });
      assert.equal(postResetSession.statusCode, 401);

      // Reusing consumed reset token fails
      const reuseToken = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/recovery/confirm',
        payload: {
          token: resetToken,
          newPassword: 'another passphrase attempt 2026',
        },
      });
      assert.equal(reuseToken.statusCode, 400);

      // Old password fails, new password succeeds
      const oldPwLogin = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: {
          username: 'mito_recover',
          password: 'initial password twelve plus',
        },
      });
      assert.equal(oldPwLogin.statusCode, 401);

      const newPwLogin = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: {
          username: 'mito_recover',
          password: 'brand new secure passphrase 2026',
        },
      });
      assert.equal(newPwLogin.statusCode, 200);
    } finally {
      await app.close();
      await db.close();
    }
  });

  it('enforces rate limiting (429 RATE_LIMITED) on repeated auth attempts', async () => {
    const { db, app } = await createAuthTestHarness(3);
    try {
      for (let i = 0; i < 3; i += 1) {
        const res = await app.inject({
          method: 'POST',
          url: '/api/v1/auth/login',
          payload: { username: 'rate_test', password: 'wrong password value' },
        });
        assert.equal(res.statusCode, 401);
      }

      const throttled = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { username: 'rate_test', password: 'wrong password value' },
      });
      assert.equal(throttled.statusCode, 429);
      assert.equal(ApiErrorResponseSchema.parse(throttled.json()).code, 'RATE_LIMITED');
    } finally {
      await app.close();
      await db.close();
    }
  });
});
