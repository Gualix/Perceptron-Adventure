import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import * as OTPAuth from 'otpauth';
import {
  AuthSessionResponseSchema,
  HealthResponseSchema,
  PublicNpcsResponseSchema,
  PublicWorldMapsResponseSchema,
  PublicWorldSettingsResponseSchema,
} from '../../../packages/contracts/src/index';
import { buildApiServer } from './app';
import { OAUTH_NONCE_COOKIE_NAME, type GoogleUserProfile } from './auth/googleOAuth';
import {
  createBrevoMailAdapter,
  createDevPreviewMailAdapter,
  createResendMailAdapter,
  type OutgoingMailMessage,
} from './auth/mailer';
import { parseApiConfig } from './config';
import {
  createEmbeddedPostgresClient,
  resolveServerDatabaseClient,
  type DatabaseClient,
} from './db/client';
import { runMigrations, runSeeds } from './db/migrator';

const ROOT_DIR = process.cwd();
const MIGRATIONS_DIR = path.join(ROOT_DIR, 'db', 'migrations');
const SEEDS_DIR = path.join(ROOT_DIR, 'db', 'seeds');

function extractCookieValue(
  setCookieHeader: string | string[] | undefined,
  cookieName?: string
): string {
  const list = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : setCookieHeader
      ? [setCookieHeader]
      : [];
  const match = cookieName
    ? list.find((item) => item.startsWith(`${cookieName}=`))
    : list[0];
  assert.ok(match, `Expected Set-Cookie header${cookieName ? ` for ${cookieName}` : ''}`);
  return match.split(';')[0]!;
}

describe('Server Persistence, Google OAuth, Strict Production DB, RBAC & Admin Settings', () => {
  it('enforces PostgreSQL strictly in production and forbids silent PGlite fallback in development when DATABASE_URL fails', async () => {
    const missingUrlConfig = parseApiConfig({
      NODE_ENV: 'production',
      CORS_ORIGIN: 'https://perceptron.example.com',
      APP_URL: 'https://perceptron.example.com',
    });

    await assert.rejects(
      async () => resolveServerDatabaseClient(missingUrlConfig),
      /DATABASE_URL is mandatory in production/
    );

    const unreachablePgConfig = parseApiConfig({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgres://invalid:invalid@127.0.0.1:1/nonexistent_db',
      CORS_ORIGIN: 'https://perceptron.example.com',
      APP_URL: 'https://perceptron.example.com',
    });

    await assert.rejects(
      async () => resolveServerDatabaseClient(unreachablePgConfig),
      /Failed to connect to production PostgreSQL database/
    );

    // Development with an unreachable real DATABASE_URL MUST fail immediately (zero silent switch to PGlite)
    const unreachableDevPgConfig = parseApiConfig({
      NODE_ENV: 'development',
      DATABASE_URL: 'postgres://invalid:invalid@127.0.0.1:1/nonexistent_dev_db',
      APP_URL: 'http://localhost:3000',
    });

    await assert.rejects(
      async () => resolveServerDatabaseClient(unreachableDevPgConfig),
      /Refusing silent fallback to PGlite/
    );

    // Local / Docker Compose dev (NO preview sandbox marker) MUST NEVER ignore postgres:5432/perceptron_dev
    const localDockerComposeConfig = parseApiConfig({
      NODE_ENV: 'development',
      DATABASE_URL:
        'postgres://perceptron_app:CHANGE_ME_LOCAL_DEV_ONLY@postgres:5432/perceptron_dev',
      APP_URL: 'http://localhost:3000',
    });
    assert.equal(localDockerComposeConfig.ignoredPreviewDockerDatabaseUrl, false);
    assert.ok(
      localDockerComposeConfig.databaseUrl?.includes('postgres:5432/perceptron_dev'),
      'Local Docker Compose DATABASE_URL must remain intact outside preview sandbox'
    );
    await assert.rejects(
      async () => resolveServerDatabaseClient(localDockerComposeConfig),
      /Refusing silent fallback to PGlite/
    );

    // Preview sandbox (APPLET_ID or ais-dev-*.run.app) ignores ONLY the provisional Docker template
    const previewTemplateConfig = parseApiConfig({
      NODE_ENV: 'development',
      APPLET_ID: 'preview-applet-test-id',
      DATABASE_URL:
        'postgres://perceptron_app:CHANGE_ME_LOCAL_DEV_ONLY@postgres:5432/perceptron_dev',
      APP_URL: 'https://ais-dev-example-123.us-east1.run.app',
    });
    assert.equal(previewTemplateConfig.ignoredPreviewDockerDatabaseUrl, true);
    assert.equal(previewTemplateConfig.databaseUrl, undefined);

    // Preview sandbox with a REAL non-template PostgreSQL URL MUST NOT ignore it and MUST fail closed if unreachable
    const previewRealPgConfig = parseApiConfig({
      NODE_ENV: 'development',
      APPLET_ID: 'preview-applet-test-id',
      DATABASE_URL: 'postgres://linode_app:real_secret_pw@127.0.0.1:1/perceptron_staging',
      APP_URL: 'https://ais-dev-example-123.us-east1.run.app',
    });
    assert.equal(previewRealPgConfig.ignoredPreviewDockerDatabaseUrl, false);
    await assert.rejects(
      async () => resolveServerDatabaseClient(previewRealPgConfig),
      /Refusing silent fallback to PGlite/
    );

    // Production MUST NEVER ignore DATABASE_URL even if preview markers are present
    const prodWithPreviewMarkerConfig = parseApiConfig({
      NODE_ENV: 'production',
      APPLET_ID: 'preview-applet-test-id',
      DATABASE_URL:
        'postgres://perceptron_app:CHANGE_ME_LOCAL_DEV_ONLY@postgres:5432/perceptron_dev',
      CORS_ORIGIN: 'https://perceptron.example.com',
      APP_URL: 'https://perceptron.example.com',
      AUTH_ENCRYPTION_KEY: 'a9f4c2e1b8d7063591f2a4c6e8b0d2f4a6c8e0b2d4f6a8c0',
    });
    assert.equal(prodWithPreviewMarkerConfig.ignoredPreviewDockerDatabaseUrl, false);
    assert.ok(prodWithPreviewMarkerConfig.databaseUrl);
  });

  it('reports explicit database engine and storageMode in /api/health without leaking secrets', async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'perceptron-health-'));
    try {
      const devConfig = parseApiConfig({
        NODE_ENV: 'development',
        APP_URL: 'http://localhost:3000',
        PGLITE_DATA_DIR: tempDir,
      });
      const diskDb = await resolveServerDatabaseClient(devConfig);
      await runMigrations(diskDb, MIGRATIONS_DIR);
      const devApp = buildApiServer({ db: diskDb, config: devConfig, logger: false });

      const diskHealthRes = await devApp.inject({ method: 'GET', url: '/api/health' });
      assert.equal(diskHealthRes.statusCode, 200);
      const diskHealth = HealthResponseSchema.parse(diskHealthRes.json());
      assert.equal(diskHealth.database.engine, 'pglite');
      assert.equal(diskHealth.database.storageMode, 'persistent-disk');
      assert.equal(diskHealth.database.environment, 'development');
      assert.equal(diskHealth.database.appliedMigrations, 8);
      assert.ok(!diskHealthRes.body.includes(tempDir));
      await devApp.close();
      await diskDb.close();

      // Verify PostgreSQL engine reporting with a stubbed pg-engine client (no secrets leaked)
      const pgStub: DatabaseClient = {
        engine: 'pg',
        storageMode: 'remote-postgres',
        async query<T extends Record<string, unknown>>(sql: string) {
          if (sql.includes('schema_migrations')) {
            return { rows: [{ count: 8 } as unknown as T], rowCount: 1 };
          }
          return { rows: [{ ok: 1 } as unknown as T], rowCount: 1 };
        },
        async exec() {},
        async transaction(fn) {
          return fn(pgStub);
        },
        async close() {},
      };
      const prodConfig = parseApiConfig({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgres://prod_user:top_secret_pw@10.0.0.12:5432/perceptron_prod',
        CORS_ORIGIN: 'https://perceptron.example.com',
        APP_URL: 'https://perceptron.example.com',
        AUTH_ENCRYPTION_KEY: 'a9f4c2e1b8d7063591f2a4c6e8b0d2f4a6c8e0b2d4f6a8c0',
      });
      const prodApp = buildApiServer({ db: pgStub, config: prodConfig, logger: false });
      const prodHealthRes = await prodApp.inject({ method: 'GET', url: '/api/health' });
      assert.equal(prodHealthRes.statusCode, 200);
      const prodHealth = HealthResponseSchema.parse(prodHealthRes.json());
      assert.equal(prodHealth.database.engine, 'postgresql');
      assert.equal(prodHealth.database.storageMode, 'remote-postgres');
      assert.equal(prodHealth.database.environment, 'production');
      assert.equal(prodHealth.database.appliedMigrations, 8);
      assert.ok(!prodHealthRes.body.includes('top_secret_pw'));
      assert.ok(!prodHealthRes.body.includes('10.0.0.12'));
      await prodApp.close();
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });

  it('persists full player progress, logout revocation, recovery, and admin World Studio/NPC/Settings across a full server restart with zero duplicate DBs', async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'perceptron-pglite-'));
    const config = parseApiConfig({
      NODE_ENV: 'development',
      APP_URL: 'http://localhost:3000',
      PGLITE_DATA_DIR: tempDir,
      ADMIN_EMAIL: 'audit.admin@perceptron.test',
    });

    try {
      // === BOOT 1 ===
      const db1 = await resolveServerDatabaseClient(config);
      await runMigrations(db1, MIGRATIONS_DIR);
      await runSeeds(db1, SEEDS_DIR);
      const app1 = buildApiServer({
        db: db1,
        config,
        mailer: createDevPreviewMailAdapter('http://localhost:3000'),
        logger: false,
      });

      // 1. Register normal player, save settings + game progress slot 1
      const regRes = await app1.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: {
          username: 'persist_player',
          password: 'mi clave persistente muy larga',
          recoveryEmail: 'persist@example.test',
          locale: 'es',
        },
      });
      assert.equal(regRes.statusCode, 201);
      const playerCookie1 = extractCookieValue(
        regRes.headers['set-cookie'],
        'perceptron_session'
      );
      const playerCsrf1 = (regRes.json() as { csrfToken: string }).csrfToken;

      const settingsPut = await app1.inject({
        method: 'PATCH',
        url: '/api/v1/me/settings',
        headers: { cookie: playerCookie1, 'x-csrf-token': playerCsrf1 },
        payload: { dioramaPalette: 'dusk', highContrast: true, masterVolume: 64 },
      });
      assert.equal(settingsPut.statusCode, 200);

      const saveCreate = await app1.inject({
        method: 'POST',
        url: '/api/v1/saves',
        headers: { cookie: playerCookie1, 'x-csrf-token': playerCsrf1 },
        payload: {
          slotNumber: 1,
          schemaVersion: 2,
          contentVersion: '0.9.0-audit',
          payload: {
            protagonistName: 'Lyra',
            regionId: 'aldea_brisa',
            safePointId: 'faro_red_raiz',
            introCompleted: true,
            activeAgentIds: ['nimbo'],
            storyFlags: { metNimbo: true },
            chapterKey: 'chapter_1',
            playMinutes: 15,
          },
        },
      });
      assert.equal(saveCreate.statusCode, 201);
      const createdSave = saveCreate.json() as { id: string; revision: number };
      assert.equal(createdSave.revision, 1);

      const savePut = await app1.inject({
        method: 'PUT',
        url: `/api/v1/saves/${createdSave.id}`,
        headers: { cookie: playerCookie1, 'x-csrf-token': playerCsrf1 },
        payload: {
          expectedRevision: 1,
          schemaVersion: 2,
          contentVersion: '0.9.0-audit',
          payload: {
            protagonistName: 'Lyra',
            regionId: 'aldea_brisa',
            safePointId: 'faro_red_raiz',
            introCompleted: true,
            activeAgentIds: ['nimbo', 'pixel'],
            storyFlags: { metNimbo: true, clearedBreezeTrial: true },
            chapterKey: 'chapter_2',
            playMinutes: 42,
          },
        },
      });
      assert.equal(savePut.statusCode, 200);
      assert.equal((savePut.json() as { revision: number }).revision, 2);

      // 2. Normal player MUST be rejected (403) on EVERY admin endpoint
      for (const req of [
        { method: 'GET' as const, url: '/api/v1/admin/guard-check' },
        { method: 'GET' as const, url: '/api/v1/admin/metrics' },
        { method: 'GET' as const, url: '/api/v1/admin/accounts' },
        { method: 'GET' as const, url: '/api/v1/admin/audit-logs' },
        { method: 'GET' as const, url: '/api/v1/admin/settings' },
        { method: 'GET' as const, url: '/api/v1/admin/world-maps' },
        { method: 'GET' as const, url: '/api/v1/admin/npcs' },
        {
          method: 'PUT' as const,
          url: '/api/v1/admin/world-maps/aldea_brisa_plaza',
          payload: { blueprint: {}, reason: 'unauthorized test' },
        },
        {
          method: 'PUT' as const,
          url: '/api/v1/admin/npcs/npc_bad',
          payload: { definition: {}, reason: 'unauthorized test' },
        },
      ]) {
        const res = await app1.inject({
          method: req.method,
          url: req.url,
          headers: { cookie: playerCookie1, 'x-csrf-token': playerCsrf1 },
          payload: req.payload,
        });
        assert.equal(
          res.statusCode,
          403,
          `Player should get 403 on ${req.method} ${req.url}`
        );
      }

      // 3. Logout MUST revoke the session immediately in the database
      const logoutRes = await app1.inject({
        method: 'POST',
        url: '/api/v1/auth/logout',
        headers: { cookie: playerCookie1, 'x-csrf-token': playerCsrf1 },
      });
      assert.equal(logoutRes.statusCode, 200);
      const afterLogoutMe = await app1.inject({
        method: 'GET',
        url: '/api/v1/me',
        headers: { cookie: playerCookie1 },
      });
      assert.equal(afterLogoutMe.statusCode, 401);

      // 4. Password recovery changes password before restart
      const recReq = await app1.inject({
        method: 'POST',
        url: '/api/v1/auth/recovery/request',
        payload: { identifier: 'persist@example.test' },
      });
      assert.equal(recReq.statusCode, 200);
      const recToken = (recReq.json() as { devPreviewToken: string }).devPreviewToken;
      assert.ok(recToken);
      const recConfirm = await app1.inject({
        method: 'POST',
        url: '/api/v1/auth/recovery/confirm',
        payload: { token: recToken, newPassword: 'clave recuperada post reinicio 2026' },
      });
      assert.equal(recConfirm.statusCode, 200);

      // 5. Verified admin sets up MFA and saves World Studio map + NPC + Global Settings
      const adminReg = await app1.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: {
          username: 'restart_admin',
          password: 'clave admin reinicio seguro 2026',
          recoveryEmail: 'audit.admin@perceptron.test',
          locale: 'es',
        },
      });
      assert.equal(adminReg.statusCode, 201);
      const adminCookie = extractCookieValue(
        adminReg.headers['set-cookie'],
        'perceptron_session'
      );
      let adminCsrf = (adminReg.json() as { csrfToken: string }).csrfToken;

      const reqVerify = await app1.inject({
        method: 'POST',
        url: '/api/v1/auth/email/request-verification',
        headers: { cookie: adminCookie, 'x-csrf-token': adminCsrf },
      });
      const verifyToken = (reqVerify.json() as { devPreviewToken: string })
        .devPreviewToken;
      await app1.inject({
        method: 'POST',
        url: '/api/v1/auth/email/verify',
        payload: { token: verifyToken },
      });
      const mfaSetup = await app1.inject({
        method: 'POST',
        url: '/api/v1/auth/mfa/setup',
        headers: { cookie: adminCookie, 'x-csrf-token': adminCsrf },
      });
      const { manualSecret } = mfaSetup.json() as { manualSecret: string };
      const totpCode = new OTPAuth.TOTP({
        secret: OTPAuth.Secret.fromBase32(manualSecret),
        digits: 6,
        period: 30,
      }).generate();
      const mfaVerify = await app1.inject({
        method: 'POST',
        url: '/api/v1/auth/mfa/verify',
        headers: { cookie: adminCookie, 'x-csrf-token': adminCsrf },
        payload: { code: totpCode },
      });
      assert.equal(mfaVerify.statusCode, 200);
      adminCsrf = (mfaVerify.json() as { csrfToken: string }).csrfToken;

      const saveMap = await app1.inject({
        method: 'PUT',
        url: '/api/v1/admin/world-maps/aldea_brisa_plaza',
        headers: { cookie: adminCookie, 'x-csrf-token': adminCsrf },
        payload: {
          blueprint: {
            id: 'aldea_brisa_plaza',
            targetZoneId: 'aldea_brisa_plaza',
            name: 'Aldea Brisa Persistente',
            seed: 55119,
            biome: 'breeze_plaza',
            topology: 'organic_archipelago',
            sizeTier: 'standard',
            elevation: { profile: 'gentle_rolling', amplitude: 1.5, terraceLevels: 2 },
            river: {
              mode: 'meandering_stream',
              width: 2.4,
              bridges: 1,
              waterfall: false,
            },
            paths: { style: 'cobble', width: 1.5 },
            assets: {
              housesCount: 4,
              houseVariety: 'mixed',
              includeWorkshop: true,
              villageProps: 'cozy',
              treeDensity: 'balanced',
              rockDensity: 'balanced',
              fenceStyle: 'wood_pasture',
              fenceEnclosures: 1,
              animals: { cows: 1, sheep: 2, chickens: 3 },
            },
            reliefStamps: [],
            customPalette: null,
            interiorKit: {
              archetype: 'home',
              seed: 1234,
              followBiome: true,
              modules: {
                headboardStyle: 'arched_crest',
                hearthStorageStyle: 'timber_rack',
                bookcaseCurioSet: 'crystals_scrolls',
                tableCenterpiece: 'lantern_books',
                rugMotifVariant: 'compass_medallion',
                hasMacrameHangingPlant: 'on',
                hasMantelRunner: 'on',
                hasBookcaseBanner: 'auto',
                hasCushionedChairs: 'on',
              },
            },
          },
          reason: 'Restart persistence test map',
        },
      });
      assert.equal(saveMap.statusCode, 200);

      const saveNpc = await app1.inject({
        method: 'PUT',
        url: '/api/v1/admin/npcs/npc_restart_keeper',
        headers: { cookie: adminCookie, 'x-csrf-token': adminCsrf },
        payload: {
          definition: {
            schemaVersion: 1,
            id: 'npc_restart_keeper',
            name: 'Vigilante Brisa',
            role: 'Guardiana de Persistencia',
            bio: 'Sobrevive reinicios completos del servidor.',
            personality: 'wise_scholar',
            traits: ['Serena'],
            storyChapter: 'prologo',
            zoneId: 'aldea_brisa_plaza',
            position: [2, 3],
            yawDegrees: 15,
            palette: {
              skinHex: '#F1C6A5',
              hairHex: '#3E2B22',
              tunicHex: '#3D7A68',
              accentHex: '#E7B95A',
              trimHex: '#77C9D4',
              bootHex: '#4A3528',
              hairStyle: 'bun',
              outfitStyle: 'artisan_tunic',
              eyewear: 'round_glasses',
              earrings: 'gold_hoops',
              propKind: 'archivist_tablet',
              bodyScale: { height: 1, width: 1 },
            },
            dialogue: {
              greeting: 'Los registros siguen aquí tras el reinicio.',
              choices: [
                {
                  id: 'ok',
                  label: 'Excelente',
                  reply: 'Confirmado en disco.',
                },
              ],
            },
            isCanonicalOverride: false,
          },
          reason: 'Restart persistence test NPC',
        },
      });
      assert.equal(saveNpc.statusCode, 200);

      const saveGlobalSettings = await app1.inject({
        method: 'PUT',
        url: '/api/v1/admin/settings',
        headers: { cookie: adminCookie, 'x-csrf-token': adminCsrf },
        payload: {
          settings: {
            defaultDioramaPalette: 'dusk',
            defaultWorldWeather: 'rainy',
            allowNewRegistrations: true,
            worldAnnouncement: 'Persistencia verificada tras reinicio',
          },
          reason: 'Restart persistence test global settings',
        },
      });
      assert.equal(saveGlobalSettings.statusCode, 200);

      // Verify GET /api/v1/admin/settings matches PublicWorldSettingsResponseSchema
      const adminSettingsRead = await app1.inject({
        method: 'GET',
        url: '/api/v1/admin/settings',
        headers: { cookie: adminCookie },
      });
      assert.equal(adminSettingsRead.statusCode, 200);
      const adminSettingsParsed = PublicWorldSettingsResponseSchema.parse(
        adminSettingsRead.json()
      );
      assert.equal(
        adminSettingsParsed.settings.value.worldAnnouncement,
        'Persistencia verificada tras reinicio'
      );

      // === FULL SHUTDOWN ===
      await app1.close();
      await db1.close();

      // === BOOT 2 (same PGlite disk directory) ===
      const db2 = await resolveServerDatabaseClient(config);
      await runMigrations(db2, MIGRATIONS_DIR);
      const app2 = buildApiServer({ db: db2, config, logger: false });

      // Health confirms PGlite disk engine & 8 migrations
      const health2 = HealthResponseSchema.parse(
        (await app2.inject({ method: 'GET', url: '/api/health' })).json()
      );
      assert.equal(health2.database.engine, 'pglite');
      assert.equal(health2.database.storageMode, 'persistent-disk');
      assert.equal(health2.database.appliedMigrations, 8);

      // Old password fails; recovered password succeeds
      const oldPwLogin = await app2.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: {
          username: 'persist@example.test',
          password: 'mi clave persistente muy larga',
        },
      });
      assert.equal(oldPwLogin.statusCode, 401);

      const loginRes = await app2.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: {
          username: 'persist@example.test',
          password: 'clave recuperada post reinicio 2026',
        },
      });
      assert.equal(loginRes.statusCode, 200);
      const parsed = AuthSessionResponseSchema.parse(loginRes.json());
      assert.equal(parsed.user.username, 'persist_player');
      assert.equal(parsed.user.email, 'persist@example.test');
      const playerCookie2 = extractCookieValue(
        loginRes.headers['set-cookie'],
        'perceptron_session'
      );

      // Verify player settings & save slot 1 survived restart
      const persistedSettings = (
        await app2.inject({
          method: 'GET',
          url: '/api/v1/me/settings',
          headers: { cookie: playerCookie2 },
        })
      ).json() as { settings: { dioramaPalette: string; masterVolume: number } };
      assert.equal(persistedSettings.settings.dioramaPalette, 'dusk');
      assert.equal(persistedSettings.settings.masterVolume, 64);

      const persistedSaves = (
        await app2.inject({
          method: 'GET',
          url: '/api/v1/saves',
          headers: { cookie: playerCookie2 },
        })
      ).json() as {
        saves: {
          slotNumber: number;
          revision: number;
          payload: { protagonistName: string; playMinutes: number };
        }[];
      };
      assert.equal(persistedSaves.saves.length, 1);
      assert.equal(persistedSaves.saves[0]?.revision, 2);
      assert.equal(persistedSaves.saves[0]?.payload.protagonistName, 'Lyra');
      assert.equal(persistedSaves.saves[0]?.payload.playMinutes, 42);

      // Verify World Studio map + interiorKit, NPC & Global Settings survived restart
      const persistedMaps = PublicWorldMapsResponseSchema.parse(
        (await app2.inject({ method: 'GET', url: '/api/v1/world-maps' })).json()
      );
      assert.equal(persistedMaps.maps.length, 1);
      assert.equal(persistedMaps.maps[0]?.blueprint.name, 'Aldea Brisa Persistente');
      assert.equal(persistedMaps.maps[0]?.blueprint.interiorKit?.archetype, 'home');

      const persistedNpcs = PublicNpcsResponseSchema.parse(
        (await app2.inject({ method: 'GET', url: '/api/v1/npcs' })).json()
      );
      assert.equal(persistedNpcs.npcs.length, 1);
      assert.equal(persistedNpcs.npcs[0]?.definition.name, 'Vigilante Brisa');

      const persistedWorldSettings = PublicWorldSettingsResponseSchema.parse(
        (await app2.inject({ method: 'GET', url: '/api/v1/world-settings' })).json()
      );
      assert.equal(persistedWorldSettings.settings.value.defaultDioramaPalette, 'dusk');
      assert.equal(persistedWorldSettings.settings.value.defaultWorldWeather, 'rainy');

      // Verify exactly one PostgreSQL cluster exists under tempDir (excluding internal base/<oid> template dirs)
      const clusterRoots: string[] = [];
      async function walk(dir: string): Promise<void> {
        const entries = await fs.readdir(dir, { withFileTypes: true });
        for (const entry of entries) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            if (entry.name !== 'base') {
              await walk(full);
            }
          } else if (entry.name === 'PG_VERSION') {
            clusterRoots.push(full);
          }
        }
      }
      await walk(tempDir);
      assert.deepEqual(clusterRoots, [path.join(tempDir, 'PG_VERSION')]);

      await app2.close();
      await db2.close();
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });

  it('validates Google OAuth 2.0 CSRF nonce, PKCE, unverified email rejection, and verified ADMIN_EMAIL promotion', async () => {
    const db = await createEmbeddedPostgresClient('test');
    await runMigrations(db, MIGRATIONS_DIR);
    await runSeeds(db, SEEDS_DIR);

    const config = parseApiConfig({
      NODE_ENV: 'development',
      APP_URL: 'https://perceptron.preview.test',
      GOOGLE_CLIENT_ID: 'google-client-id-test',
      GOOGLE_CLIENT_SECRET: 'google-client-secret-test',
      ADMIN_EMAIL: 'boss@perceptron.test',
    });

    let nextMockIdentity: GoogleUserProfile = {
      subject: 'google-sub-admin-01',
      email: 'boss@perceptron.test',
      emailVerified: true,
      displayName: 'Boss Explorer',
    };

    const app = buildApiServer({
      db,
      config,
      logger: false,
      googleCodeExchange: async ({ code, codeVerifier }) => {
        assert.ok(code.length > 0);
        assert.ok(codeVerifier.length >= 32);
        return nextMockIdentity;
      },
    });

    try {
      // 1. Request Google OAuth URL
      const urlRes = await app.inject({
        method: 'GET',
        url: '/api/v1/auth/google/url',
      });
      assert.equal(urlRes.statusCode, 200);
      const urlBody = urlRes.json() as { configured: boolean; url: string };
      assert.equal(urlBody.configured, true);
      const authUrl = new URL(urlBody.url);
      const state = authUrl.searchParams.get('state');
      assert.ok(state && state.length >= 20);
      assert.equal(authUrl.searchParams.get('code_challenge_method'), 'S256');
      assert.equal(
        authUrl.searchParams.get('redirect_uri'),
        'https://perceptron.preview.test/auth/callback'
      );
      const nonceCookie = extractCookieValue(
        urlRes.headers['set-cookie'],
        OAUTH_NONCE_COOKIE_NAME
      );

      // 2. Reject callback WITHOUT browser-bound nonce cookie (CSRF attempt)
      const csrfFailRes = await app.inject({
        method: 'GET',
        url: `/auth/callback?code=valid-code&state=${encodeURIComponent(state)}`,
      });
      assert.equal(csrfFailRes.statusCode, 400);
      assert.equal(
        csrfFailRes.headers['cross-origin-opener-policy'],
        'same-origin-allow-popups'
      );
      assert.ok(csrfFailRes.body.includes('OAUTH_AUTH_ERROR'));

      // 3. Re-issue valid URL and complete callback for verified ADMIN_EMAIL -> promoted to admin!
      const urlRes2 = await app.inject({
        method: 'GET',
        url: '/api/v1/auth/google/url',
      });
      const state2 = new URL((urlRes2.json() as { url: string }).url).searchParams.get(
        'state'
      )!;
      const nonceCookie2 = extractCookieValue(
        urlRes2.headers['set-cookie'],
        OAUTH_NONCE_COOKIE_NAME
      );

      const cbOkRes = await app.inject({
        method: 'GET',
        url: `/auth/callback?code=admin-auth-code&state=${encodeURIComponent(state2)}`,
        headers: { cookie: nonceCookie2 },
      });
      assert.equal(cbOkRes.statusCode, 200);
      assert.ok(cbOkRes.body.includes('OAUTH_AUTH_SUCCESS'));
      const sessionCookie = extractCookieValue(
        cbOkRes.headers['set-cookie'],
        'perceptron_session'
      );

      // Verify /api/v1/me returns admin role & google provider
      const meRes = await app.inject({
        method: 'GET',
        url: '/api/v1/me',
        headers: { cookie: sessionCookie },
      });
      assert.equal(meRes.statusCode, 200);
      const meParsed = AuthSessionResponseSchema.parse(meRes.json());
      assert.equal(meParsed.user.role, 'admin');
      assert.equal(meParsed.user.email, 'boss@perceptron.test');
      assert.equal(meParsed.user.recoveryEmailVerified, true);
      assert.deepEqual(meParsed.user.authProviders, ['google']);

      // Verify audit log recorded server-verified admin bootstrap
      const auditRows = await db.query<{ action: string }>(
        `SELECT action FROM admin_audit_logs WHERE action = 'admin_role_verified_bootstrap'`
      );
      assert.equal(auditRows.rowCount, 1);

      // 4. Reusing consumed state must fail
      const replayRes = await app.inject({
        method: 'GET',
        url: `/auth/callback?code=replay&state=${encodeURIComponent(state2)}`,
        headers: { cookie: nonceCookie2 },
      });
      assert.equal(replayRes.statusCode, 400);

      // 5. Unverified Google email must be rejected
      nextMockIdentity = {
        subject: 'google-sub-unverified',
        email: 'unverified@example.test',
        emailVerified: false,
        displayName: 'Unverified User',
      };
      const urlRes3 = await app.inject({
        method: 'GET',
        url: '/api/v1/auth/google/url',
      });
      const state3 = new URL((urlRes3.json() as { url: string }).url).searchParams.get(
        'state'
      )!;
      const nonceCookie3 = extractCookieValue(
        urlRes3.headers['set-cookie'],
        OAUTH_NONCE_COOKIE_NAME
      );
      const unverifiedRes = await app.inject({
        method: 'GET',
        url: `/auth/callback?code=unverified-code&state=${encodeURIComponent(state3)}`,
        headers: { cookie: nonceCookie3 },
      });
      assert.equal(unverifiedRes.statusCode, 400);
      assert.ok(unverifiedRes.body.includes('OAUTH_AUTH_ERROR'));

      assert.ok(nonceCookie.includes(`${OAUTH_NONCE_COOKIE_NAME}=`));
    } finally {
      await app.close();
      await db.close();
    }
  });

  it('sends password recovery emails via Resend/Brevo adapters and supports dev-preview password reset', async () => {
    const sampleMsg: OutgoingMailMessage = {
      kind: 'password_reset',
      toEmail: 'player@example.test',
      username: 'hero_brisa',
      token: 'tok-12345678901234567890123456789012',
      expiresAtIso: '2026-12-14T00:00:00.000Z',
    };

    const resendCalls: { url: string; headers: Record<string, string>; body: string }[] =
      [];
    const resendAdapter = createResendMailAdapter({
      apiKey: 're_test_key',
      from: 'PERCEPTRON <no-reply@perceptron.test>',
      appUrl: 'https://perceptron.test',
      fetchImpl: (async (url: string | URL | Request, init?: RequestInit) => {
        resendCalls.push({
          url: String(url),
          headers: (init?.headers ?? {}) as Record<string, string>,
          body: String(init?.body ?? ''),
        });
        return new Response(JSON.stringify({ id: 'msg_1' }), { status: 200 });
      }) as typeof fetch,
    });
    await resendAdapter.send(sampleMsg);
    assert.equal(resendCalls.length, 1);
    assert.equal(resendCalls[0]?.url, 'https://api.resend.com/emails');
    assert.equal(resendCalls[0]?.headers.Authorization, 'Bearer re_test_key');

    const brevoCalls: { url: string; headers: Record<string, string>; body: string }[] =
      [];
    const brevoAdapter = createBrevoMailAdapter({
      apiKey: 'xkeysib_test',
      from: 'PERCEPTRON <no-reply@perceptron.test>',
      appUrl: 'https://perceptron.test',
      fetchImpl: (async (url: string | URL | Request, init?: RequestInit) => {
        brevoCalls.push({
          url: String(url),
          headers: (init?.headers ?? {}) as Record<string, string>,
          body: String(init?.body ?? ''),
        });
        return new Response(JSON.stringify({ messageId: 'b_1' }), { status: 201 });
      }) as typeof fetch,
    });
    await brevoAdapter.send(sampleMsg);
    assert.equal(brevoCalls.length, 1);
    assert.equal(brevoCalls[0]?.url, 'https://api.brevo.com/v3/smtp/email');
    assert.equal(brevoCalls[0]?.headers['api-key'], 'xkeysib_test');

    // End-to-end recovery flow in dev-preview mode
    const db = await createEmbeddedPostgresClient('test');
    await runMigrations(db, MIGRATIONS_DIR);
    await runSeeds(db, SEEDS_DIR);
    const config = parseApiConfig({
      NODE_ENV: 'development',
      APP_URL: 'http://localhost:3000',
    });
    const mailer = createDevPreviewMailAdapter('http://localhost:3000');
    const app = buildApiServer({ db, config, mailer, logger: false });
    try {
      const reg = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: {
          username: 'recovery_hero',
          password: 'primera clave muy segura 2026',
          recoveryEmail: 'recovery.hero@example.test',
          locale: 'es',
        },
      });
      assert.equal(reg.statusCode, 201);
      const oldSessionCookie = extractCookieValue(
        reg.headers['set-cookie'],
        'perceptron_session'
      );

      const reqRes = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/recovery/request',
        payload: { identifier: 'recovery.hero@example.test' },
      });
      assert.equal(reqRes.statusCode, 200);
      const reqJson = reqRes.json() as { devPreviewToken?: string };
      assert.ok(
        reqJson.devPreviewToken && reqJson.devPreviewToken.length >= 24,
        'Dev preview token should be returned in development dev-preview mode'
      );

      const confirmRes = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/recovery/confirm',
        payload: {
          token: reqJson.devPreviewToken,
          newPassword: 'nueva clave ultra segura 2026',
        },
      });
      assert.equal(confirmRes.statusCode, 200);

      // Old session must be revoked
      const oldMe = await app.inject({
        method: 'GET',
        url: '/api/v1/me',
        headers: { cookie: oldSessionCookie },
      });
      assert.equal(oldMe.statusCode, 401);

      // New password works via email login
      const newLogin = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: {
          username: 'recovery.hero@example.test',
          password: 'nueva clave ultra segura 2026',
        },
      });
      assert.equal(newLogin.statusCode, 200);
    } finally {
      await app.close();
      await db.close();
    }
  });

  it('persists player settings/saves, blocks player RBAC escalation, and persists Admin World Studio + InteriorKit + NPCs + Global Settings', async () => {
    const db = await createEmbeddedPostgresClient('test');
    await runMigrations(db, MIGRATIONS_DIR);
    await runSeeds(db, SEEDS_DIR);

    const config = parseApiConfig({
      NODE_ENV: 'development',
      APP_URL: 'http://localhost:3000',
      ADMIN_EMAIL: 'admin.verified@perceptron.test',
    });
    const mailer = createDevPreviewMailAdapter('http://localhost:3000');
    const app = buildApiServer({ db, config, mailer, logger: false });

    try {
      // 1. Register normal player
      const playerReg = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: {
          username: 'normal_player',
          password: 'jugador normal clave larga',
          recoveryEmail: 'player@example.test',
          locale: 'es',
        },
      });
      assert.equal(playerReg.statusCode, 201);
      const playerCookie = extractCookieValue(
        playerReg.headers['set-cookie'],
        'perceptron_session'
      );
      const playerCsrf = (playerReg.json() as { csrfToken: string }).csrfToken;

      // Player persists profile & settings
      const settingsSave = await app.inject({
        method: 'PATCH',
        url: '/api/v1/me/settings',
        headers: { cookie: playerCookie, 'x-csrf-token': playerCsrf },
        payload: {
          dioramaPalette: 'dusk',
          highContrast: true,
          masterVolume: 72,
        },
      });
      assert.equal(settingsSave.statusCode, 200);
      const settingsRead = await app.inject({
        method: 'GET',
        url: '/api/v1/me/settings',
        headers: { cookie: playerCookie },
      });
      assert.equal(settingsRead.statusCode, 200);
      const settingsJson = settingsRead.json() as {
        settings: { dioramaPalette: string; highContrast: boolean; masterVolume: number };
      };
      assert.equal(settingsJson.settings.dioramaPalette, 'dusk');
      assert.equal(settingsJson.settings.highContrast, true);
      assert.equal(settingsJson.settings.masterVolume, 72);

      // Player CANNOT escalate role via profile PATCH or access admin settings/maps/npcs
      const roleHack = await app.inject({
        method: 'PATCH',
        url: '/api/v1/me/profile',
        headers: { cookie: playerCookie, 'x-csrf-token': playerCsrf },
        payload: { protagonistName: 'Mito', role: 'admin' },
      });
      assert.equal(roleHack.statusCode, 400);

      const forbiddenSettings = await app.inject({
        method: 'PUT',
        url: '/api/v1/admin/settings',
        headers: { cookie: playerCookie, 'x-csrf-token': playerCsrf },
        payload: {
          settings: {
            defaultDioramaPalette: 'frost',
            defaultWorldWeather: 'misty',
            allowNewRegistrations: false,
            worldAnnouncement: 'Hacked',
          },
          reason: 'Attempting unauthorized admin settings update',
        },
      });
      assert.equal(forbiddenSettings.statusCode, 403);

      // 2. Register ADMIN_EMAIL account -> starts as 'player' until email is verified!
      const adminReg = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: {
          username: 'chief_admin',
          password: 'clave maestra verificada 2026',
          recoveryEmail: 'admin.verified@perceptron.test',
          locale: 'es',
        },
      });
      assert.equal(adminReg.statusCode, 201);
      const adminRegParsed = AuthSessionResponseSchema.parse(adminReg.json());
      assert.equal(
        adminRegParsed.user.role,
        'player',
        'Admin role must NEVER be granted before email verification'
      );
      const adminCookie = extractCookieValue(
        adminReg.headers['set-cookie'],
        'perceptron_session'
      );
      let adminCsrf = adminRegParsed.csrfToken;

      // Request + confirm email verification -> triggers verified admin promotion!
      const reqVerify = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/email/request-verification',
        headers: { cookie: adminCookie, 'x-csrf-token': adminCsrf },
      });
      assert.equal(reqVerify.statusCode, 200);
      const verifyToken = (reqVerify.json() as { devPreviewToken: string })
        .devPreviewToken;
      assert.ok(verifyToken);

      const confirmVerify = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/email/verify',
        payload: { token: verifyToken },
      });
      assert.equal(confirmVerify.statusCode, 200);

      // Confirm role upgraded to admin in PostgreSQL, but still blocked until MFA verified
      const guardBeforeMfa = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/guard-check',
        headers: { cookie: adminCookie },
      });
      assert.equal(guardBeforeMfa.statusCode, 403);
      assert.equal((guardBeforeMfa.json() as { code: string }).code, 'MFA_REQUIRED');

      // Setup + verify TOTP MFA
      const mfaSetupRes = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/mfa/setup',
        headers: { cookie: adminCookie, 'x-csrf-token': adminCsrf },
      });
      assert.equal(mfaSetupRes.statusCode, 200);
      const { manualSecret } = mfaSetupRes.json() as { manualSecret: string };
      const totpCode = new OTPAuth.TOTP({
        secret: OTPAuth.Secret.fromBase32(manualSecret),
        digits: 6,
        period: 30,
      }).generate();

      const mfaVerifyRes = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/mfa/verify',
        headers: { cookie: adminCookie, 'x-csrf-token': adminCsrf },
        payload: { code: totpCode },
      });
      assert.equal(mfaVerifyRes.statusCode, 200);
      adminCsrf = (mfaVerifyRes.json() as { csrfToken: string }).csrfToken;

      // Guard check passes now!
      const guardAfterMfa = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/guard-check',
        headers: { cookie: adminCookie },
      });
      assert.equal(guardAfterMfa.statusCode, 200);

      // 3. Persist World Map Blueprint WITH modular interiorKit!
      const saveMapRes = await app.inject({
        method: 'PUT',
        url: '/api/v1/admin/world-maps/aldea_brisa_plaza',
        headers: { cookie: adminCookie, 'x-csrf-token': adminCsrf },
        payload: {
          blueprint: {
            id: 'aldea_brisa_plaza',
            targetZoneId: 'aldea_brisa_plaza',
            name: 'Aldea Brisa Server Build',
            seed: 77742,
            biome: 'breeze_plaza',
            topology: 'organic_archipelago',
            sizeTier: 'standard',
            elevation: {
              profile: 'gentle_rolling',
              amplitude: 1.8,
              terraceLevels: 2,
            },
            river: {
              mode: 'meandering_stream',
              width: 2.6,
              bridges: 1,
              waterfall: false,
            },
            paths: {
              style: 'cobble',
              width: 1.5,
            },
            assets: {
              housesCount: 5,
              houseVariety: 'mixed',
              includeWorkshop: true,
              villageProps: 'cozy',
              treeDensity: 'balanced',
              rockDensity: 'balanced',
              fenceStyle: 'wood_pasture',
              fenceEnclosures: 2,
              animals: {
                cows: 2,
                sheep: 3,
                chickens: 4,
              },
            },
            reliefStamps: [],
            customPalette: null,
            interiorKit: {
              archetype: 'workshop',
              seed: 9042,
              followBiome: true,
              modules: {
                headboardStyle: 'arched_crest',
                hearthStorageStyle: 'timber_rack',
                bookcaseCurioSet: 'crystals_scrolls',
                tableCenterpiece: 'lantern_books',
                rugMotifVariant: 'compass_medallion',
                hasMacrameHangingPlant: 'on',
                hasMantelRunner: 'on',
                hasBookcaseBanner: 'auto',
                hasCushionedChairs: 'on',
              },
            },
          },
          reason: 'Server persistence verification with modular interior kit',
        },
      });
      assert.equal(saveMapRes.statusCode, 200);

      const publicMapsRes = await app.inject({
        method: 'GET',
        url: '/api/v1/world-maps',
      });
      assert.equal(publicMapsRes.statusCode, 200);
      const publicMaps = PublicWorldMapsResponseSchema.parse(publicMapsRes.json());
      assert.equal(publicMaps.maps.length, 1);
      assert.equal(publicMaps.maps[0]?.blueprint.interiorKit?.archetype, 'workshop');
      assert.equal(publicMaps.maps[0]?.blueprint.interiorKit?.seed, 9042);

      // 4. Persist Custom NPC
      const saveNpcRes = await app.inject({
        method: 'PUT',
        url: '/api/v1/admin/npcs/npc_server_guide',
        headers: { cookie: adminCookie, 'x-csrf-token': adminCsrf },
        payload: {
          definition: {
            schemaVersion: 1,
            id: 'npc_server_guide',
            name: 'Maestra Brisa',
            role: 'Mentora de Aldea Brisa',
            bio: 'Custodia de los archivos persistentes del servidor.',
            personality: 'wise_scholar',
            traits: ['Serena', 'Sabia'],
            storyChapter: 'prologo',
            zoneId: 'aldea_brisa_plaza',
            position: [4, -2],
            yawDegrees: 24,
            palette: {
              skinHex: '#F1C6A5',
              hairHex: '#3E2B22',
              tunicHex: '#3D7A68',
              accentHex: '#E7B95A',
              trimHex: '#77C9D4',
              bootHex: '#4A3528',
              hairStyle: 'bun',
              outfitStyle: 'artisan_tunic',
              eyewear: 'round_glasses',
              earrings: 'gold_hoops',
              propKind: 'archivist_tablet',
              bodyScale: {
                height: 1.0,
                width: 1.0,
              },
            },
            dialogue: {
              greeting: 'Bienvenida al servidor persistente.',
              choices: [
                {
                  id: 'ask_saves',
                  label: '¿Dónde se guarda mi aventura?',
                  reply: 'Todo tu progreso queda guardado en PostgreSQL.',
                },
              ],
            },
            isCanonicalOverride: false,
          },
          reason: 'Create server-persisted mentor NPC',
        },
      });
      assert.equal(saveNpcRes.statusCode, 200);

      const publicNpcsRes = await app.inject({
        method: 'GET',
        url: '/api/v1/npcs',
      });
      assert.equal(publicNpcsRes.statusCode, 200);
      const publicNpcs = PublicNpcsResponseSchema.parse(publicNpcsRes.json());
      assert.equal(publicNpcs.npcs.length, 1);
      assert.equal(publicNpcs.npcs[0]?.definition.name, 'Maestra Brisa');

      // 5. Persist Global Admin Settings & enforce allowNewRegistrations = false
      const saveAdminSettings = await app.inject({
        method: 'PUT',
        url: '/api/v1/admin/settings',
        headers: { cookie: adminCookie, 'x-csrf-token': adminCsrf },
        payload: {
          settings: {
            defaultDioramaPalette: 'frost',
            defaultWorldWeather: 'misty',
            allowNewRegistrations: false,
            worldAnnouncement: 'Festival Nocturno de Aldea Brisa',
          },
          reason: 'Close registrations during seasonal launch event',
        },
      });
      assert.equal(saveAdminSettings.statusCode, 200);

      const publicSettingsRes = await app.inject({
        method: 'GET',
        url: '/api/v1/world-settings',
      });
      assert.equal(publicSettingsRes.statusCode, 200);
      const publicSettings = PublicWorldSettingsResponseSchema.parse(
        publicSettingsRes.json()
      );
      assert.equal(publicSettings.settings.value.defaultDioramaPalette, 'frost');
      assert.equal(publicSettings.settings.value.allowNewRegistrations, false);
      assert.equal(
        publicSettings.settings.value.worldAnnouncement,
        'Festival Nocturno de Aldea Brisa'
      );

      // Verify new registration is now blocked by server setting
      const blockedReg = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: {
          username: 'late_player',
          password: 'clave suficientemente larga 2026',
          locale: 'es',
        },
      });
      assert.equal(blockedReg.statusCode, 403);
      assert.equal((blockedReg.json() as { code: string }).code, 'REGISTRATIONS_PAUSED');
    } finally {
      await app.close();
      await db.close();
    }
  });
});
