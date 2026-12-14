import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import * as OTPAuth from 'otpauth';
import {
  AuthCapabilitiesResponseSchema,
  AuthSessionResponseSchema,
} from '../../../packages/contracts/src/index';
import { buildApiServer } from './app';
import { createDevPreviewMailAdapter } from './auth/mailer';
import { parseApiConfig } from './config';
import { createEmbeddedPostgresClient } from './db/client';
import { runMigrations, runSeeds } from './db/migrator';
import { seedDevTestAccounts } from './devSeed';

const ROOT_DIR = process.cwd();
const MIGRATIONS_DIR = path.join(ROOT_DIR, 'db', 'migrations');
const SEEDS_DIR = path.join(ROOT_DIR, 'db', 'seeds');

function extractSessionCookie(setCookie: string | string[] | undefined): string {
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  const found = list.find((entry) => entry.startsWith('perceptron_session='));
  assert.ok(found, 'Expected perceptron_session Set-Cookie header');
  return found.split(';')[0]!;
}

async function createPersistentTestServer(dataDir: string) {
  const config = parseApiConfig({
    NODE_ENV: 'development',
    PGLITE_DATA_DIR: dataDir,
    CORS_ORIGIN: 'http://localhost:3000',
    APP_URL: 'http://localhost:3000',
    AUTH_ENCRYPTION_KEY: 'DEV_TEST_ENCRYPTION_KEY_32_BYTES_EXACT_VALUE_1234',
  });
  const db = await createEmbeddedPostgresClient('development', dataDir);
  await runMigrations(db, MIGRATIONS_DIR);
  await runSeeds(db, SEEDS_DIR);
  const app = buildApiServer({
    db,
    config,
    mailer: createDevPreviewMailAdapter(config.appUrl),
  });
  return { app, db, config };
}

describe('Auth, RBAC, Dev Seed & Restart Persistence Validation Suite', () => {
  it('blocks dev test account seeding strictly when NODE_ENV=production', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'perceptron-prod-guard-'));
    const db = await createEmbeddedPostgresClient('test', tmpDir);
    try {
      await runMigrations(db, MIGRATIONS_DIR);
      await assert.rejects(
        () =>
          seedDevTestAccounts(db, {
            nodeEnv: 'production',
            encryptionKey: 'DEV_TEST_ENCRYPTION_KEY_32_BYTES_EXACT_VALUE_1234',
          }),
        /NODE_ENV=production/
      );
    } finally {
      await db.close();
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('validates all 10 end-to-end flows: capabilities, registration, duplicate checks, login/logout, bad passwords, RBAC, character & save isolation, and full server restart persistence', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'perceptron-auth-e2e-'));
    const generatedPlayerPass = `P-${crypto.randomBytes(12).toString('base64url')}`;
    const generatedAdminPass = `A-${crypto.randomBytes(12).toString('base64url')}`;
    const customUserPass = `U-${crypto.randomBytes(12).toString('base64url')}`;

    let persistentPlayerCookie: string;
    let persistentCustomCookie: string;

    // --- BOOT #1: Capabilities, Dev Seed, Auth, RBAC, Character & Saves ---
    {
      const { app, db, config } = await createPersistentTestServer(tmpDir);
      try {
        // 0. Capabilities endpoint reports unconfigured Google OAuth & dev-preview mail without blocking local auth
        const capRes = await app.inject({
          method: 'GET',
          url: '/api/v1/auth/capabilities',
        });
        assert.equal(capRes.statusCode, 200);
        const caps = AuthCapabilitiesResponseSchema.parse(capRes.json());
        assert.equal(caps.googleOAuthConfigured, false);
        assert.equal(caps.mailConfigured, false);
        assert.equal(caps.mailMode, 'dev-preview');
        assert.equal(caps.registrationsAllowed, true);

        // 1. Idempotent dev seed creates PlayerTest and AdminTest
        const seed1 = await seedDevTestAccounts(db, {
          nodeEnv: 'development',
          encryptionKey: config.authEncryptionKey,
          playerPassword: generatedPlayerPass,
          adminPassword: generatedAdminPass,
        });
        assert.equal(seed1.accounts.length, 2);
        const seededPlayer = seed1.accounts.find((a) => a.role === 'player');
        const seededAdmin = seed1.accounts.find((a) => a.role === 'admin');
        assert.ok(seededPlayer && seededAdmin);
        assert.equal(seededPlayer.status, 'created');
        assert.equal(seededPlayer.email, 'player@test.example');
        assert.equal(seededAdmin.status, 'created');
        assert.equal(seededAdmin.email, 'admin@test.example');
        assert.ok(seededAdmin.mfaSecretBase32, 'AdminTest must have TOTP MFA configured');
        const adminMfaSecret = seededAdmin.mfaSecretBase32;

        // Re-running seed without password override is idempotent and preserves accounts
        const seed2 = await seedDevTestAccounts(db, {
          nodeEnv: 'development',
          encryptionKey: config.authEncryptionKey,
        });
        assert.equal(
          seed2.accounts.every((a) => a.status === 'existing'),
          true
        );

        // 2. Public registration rejects role escalation (strict Zod schema forbids extra fields like role)
        const roleEscalationRes = await app.inject({
          method: 'POST',
          url: '/api/v1/auth/register',
          headers: { origin: config.corsOrigin },
          payload: {
            username: 'Escalator',
            password: customUserPass,
            recoveryEmail: 'escalator@test.example',
            role: 'admin',
          },
        });
        assert.equal(roleEscalationRes.statusCode, 400);

        // 3. Valid public account creation always assigns role='player'
        const registerRes = await app.inject({
          method: 'POST',
          url: '/api/v1/auth/register',
          headers: { origin: config.corsOrigin },
          payload: {
            username: 'ExploradorBrisa',
            password: customUserPass,
            recoveryEmail: 'explorador@test.example',
            locale: 'es',
          },
        });
        assert.equal(registerRes.statusCode, 201);
        const customSession = AuthSessionResponseSchema.parse(registerRes.json());
        assert.equal(customSession.user.role, 'player');
        assert.equal(customSession.user.email, 'explorador@test.example');
        persistentCustomCookie = extractSessionCookie(registerRes.headers['set-cookie']);

        // 4. Duplicate email & duplicate username return 409 ACCOUNT_CONFLICT
        const dupEmailRes = await app.inject({
          method: 'POST',
          url: '/api/v1/auth/register',
          headers: { origin: config.corsOrigin },
          payload: {
            username: 'OtroUsuario',
            password: customUserPass,
            recoveryEmail: 'EXPLORADOR@test.example',
          },
        });
        assert.equal(dupEmailRes.statusCode, 409);

        const dupUserRes = await app.inject({
          method: 'POST',
          url: '/api/v1/auth/register',
          headers: { origin: config.corsOrigin },
          payload: {
            username: 'exploradorbrisa',
            password: customUserPass,
            recoveryEmail: 'otro@test.example',
          },
        });
        assert.equal(dupUserRes.statusCode, 409);

        // 5. Incorrect password returns 401
        const badPassRes = await app.inject({
          method: 'POST',
          url: '/api/v1/auth/login',
          headers: { origin: config.corsOrigin },
          payload: {
            username: 'player@test.example',
            password: 'WrongPasswordValue123456',
          },
        });
        assert.equal(badPassRes.statusCode, 401);

        // 6. Login with PlayerTest (by email) + Logout revokes session
        const tempLoginRes = await app.inject({
          method: 'POST',
          url: '/api/v1/auth/login',
          headers: { origin: config.corsOrigin },
          payload: {
            username: 'player@test.example',
            password: generatedPlayerPass,
          },
        });
        assert.equal(tempLoginRes.statusCode, 200);
        const tempPlayerSession = AuthSessionResponseSchema.parse(tempLoginRes.json());
        const tempCookie = extractSessionCookie(tempLoginRes.headers['set-cookie']);

        const logoutRes = await app.inject({
          method: 'POST',
          url: '/api/v1/auth/logout',
          headers: {
            origin: config.corsOrigin,
            cookie: tempCookie,
            'x-csrf-token': tempPlayerSession.csrfToken,
          },
        });
        assert.equal(logoutRes.statusCode, 200);

        const meAfterLogout = await app.inject({
          method: 'GET',
          url: '/api/v1/me',
          headers: { cookie: tempCookie },
        });
        assert.equal(meAfterLogout.statusCode, 401);

        // Fresh login for PlayerTest to test persistence, character creation, saves & admin block
        const playerLoginRes = await app.inject({
          method: 'POST',
          url: '/api/v1/auth/login',
          headers: { origin: config.corsOrigin },
          payload: {
            username: 'PlayerTest',
            password: generatedPlayerPass,
          },
        });
        assert.equal(playerLoginRes.statusCode, 200);
        const playerSession = AuthSessionResponseSchema.parse(playerLoginRes.json());
        persistentPlayerCookie = extractSessionCookie(
          playerLoginRes.headers['set-cookie']
        );

        // 7. PlayerTest is strictly blocked (403 FORBIDDEN) from ALL administrative endpoints
        for (const adminUrl of [
          '/api/v1/admin/metrics',
          '/api/v1/admin/accounts',
          '/api/v1/admin/settings',
          '/api/v1/admin/world-maps',
          '/api/v1/admin/npcs',
        ]) {
          const blockedRes = await app.inject({
            method: 'GET',
            url: adminUrl,
            headers: { cookie: persistentPlayerCookie },
          });
          assert.equal(
            blockedRes.statusCode,
            403,
            `PlayerTest must receive 403 on ${adminUrl}`
          );
        }

        // 8. AdminTest logs in, verifies TOTP MFA, and accesses all administrative modules
        const adminLoginRes = await app.inject({
          method: 'POST',
          url: '/api/v1/auth/login',
          headers: { origin: config.corsOrigin },
          payload: {
            username: 'AdminTest',
            password: generatedAdminPass,
          },
        });
        assert.equal(adminLoginRes.statusCode, 200);
        const adminSession = AuthSessionResponseSchema.parse(adminLoginRes.json());
        assert.equal(adminSession.user.role, 'admin');
        const adminCookie = extractSessionCookie(adminLoginRes.headers['set-cookie']);

        // Before MFA verification, admin endpoints require MFA (403 MFA_REQUIRED)
        const preMfaRes = await app.inject({
          method: 'GET',
          url: '/api/v1/admin/accounts',
          headers: { cookie: adminCookie },
        });
        assert.equal(preMfaRes.statusCode, 403);

        const totp = new OTPAuth.TOTP({
          issuer: 'PERCEPTRON',
          label: 'admintest',
          algorithm: 'SHA1',
          digits: 6,
          period: 30,
          secret: OTPAuth.Secret.fromBase32(adminMfaSecret),
        });
        const mfaVerifyRes = await app.inject({
          method: 'POST',
          url: '/api/v1/auth/mfa/verify',
          headers: {
            origin: config.corsOrigin,
            cookie: adminCookie,
            'x-csrf-token': adminSession.csrfToken,
          },
          payload: { code: totp.generate() },
        });
        assert.equal(mfaVerifyRes.statusCode, 200);

        for (const adminUrl of [
          '/api/v1/admin/metrics',
          '/api/v1/admin/accounts',
          '/api/v1/admin/settings',
          '/api/v1/admin/world-maps',
          '/api/v1/admin/npcs',
        ]) {
          const okRes = await app.inject({
            method: 'GET',
            url: adminUrl,
            headers: { cookie: adminCookie },
          });
          assert.equal(okRes.statusCode, 200, `AdminTest must access ${adminUrl}`);
        }

        // 9. Character creation & game save isolated per authenticated user
        const profileRes = await app.inject({
          method: 'PATCH',
          url: '/api/v1/me/profile',
          headers: {
            origin: config.corsOrigin,
            cookie: persistentPlayerCookie,
            'x-csrf-token': playerSession.csrfToken,
          },
          payload: {
            protagonistName: 'BrisaHero',
            introCompleted: true,
          },
        });
        assert.equal(profileRes.statusCode, 200);

        const saveCreateRes = await app.inject({
          method: 'POST',
          url: '/api/v1/saves',
          headers: {
            origin: config.corsOrigin,
            cookie: persistentPlayerCookie,
            'x-csrf-token': playerSession.csrfToken,
          },
          payload: {
            slotNumber: 1,
            schemaVersion: 2,
            contentVersion: '0.14.0',
            idempotencyKey: crypto.randomUUID(),
            payload: {
              protagonistName: 'BrisaHero',
              regionId: 'aldea_brisa_plaza',
              safePointId: 'plaza_faro',
              introCompleted: true,
              activeAgentIds: ['nimbo'],
              storyFlags: { flag_inspected_dario_desk: true },
              appearance: { hairstyle: 'spiky', outfit: 'explorer' },
            },
          },
        });
        assert.equal(saveCreateRes.statusCode, 201);

        // Other user (ExploradorBrisa) sees 0 saves (strict per-user isolation)
        const otherUserSavesRes = await app.inject({
          method: 'GET',
          url: '/api/v1/saves',
          headers: { cookie: persistentCustomCookie },
        });
        assert.equal(otherUserSavesRes.statusCode, 200);
        assert.equal((otherUserSavesRes.json() as { saves: unknown[] }).saves.length, 0);
      } finally {
        await app.close();
        await db.close();
      }
    }

    // --- BOOT #2: Real Server & PGlite Disk Restart Persistence Verification ---
    {
      const { app, db } = await createPersistentTestServer(tmpDir);
      try {
        // Session cookie survives server restart
        const meRes = await app.inject({
          method: 'GET',
          url: '/api/v1/me',
          headers: { cookie: persistentPlayerCookie },
        });
        assert.equal(meRes.statusCode, 200);
        const restoredSession = AuthSessionResponseSchema.parse(meRes.json());
        assert.equal(restoredSession.user.username, 'playertest');
        assert.equal(restoredSession.user.profile.protagonistName, 'BrisaHero');
        assert.equal(restoredSession.user.profile.introCompleted, true);

        // Saved game & customization survive server restart
        const savesAfterRestart = await app.inject({
          method: 'GET',
          url: '/api/v1/saves',
          headers: { cookie: persistentPlayerCookie },
        });
        assert.equal(savesAfterRestart.statusCode, 200);
        const restoredSaves = (
          savesAfterRestart.json() as {
            saves: Array<{
              slotNumber: number;
              payload: { protagonistName: string; appearance?: Record<string, string> };
            }>;
          }
        ).saves;
        assert.equal(restoredSaves.length, 1);
        assert.equal(restoredSaves[0]?.payload.protagonistName, 'BrisaHero');
        assert.equal(restoredSaves[0]?.payload.appearance?.hairstyle, 'spiky');

        // Registered user also persists across restart
        const customMeRes = await app.inject({
          method: 'GET',
          url: '/api/v1/me',
          headers: { cookie: persistentCustomCookie },
        });
        assert.equal(customMeRes.statusCode, 200);
        assert.equal(
          AuthSessionResponseSchema.parse(customMeRes.json()).user.username,
          'exploradorbrisa'
        );
      } finally {
        await app.close();
        await db.close();
        await fs.rm(tmpDir, { recursive: true, force: true });
      }
    }
  });
});
