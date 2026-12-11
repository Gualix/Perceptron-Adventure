import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import { describe, it } from 'node:test';
import type { FastifyInstance } from 'fastify';
import {
  AdminAccountMutationResponseSchema,
  AdminAccountsResponseSchema,
  AdminAuditLogsResponseSchema,
  AdminContentOverviewResponseSchema,
  AdminMetricsOverviewResponseSchema,
  AdminUpsertNpcResponseSchema,
  AdminUpsertWorldMapResponseSchema,
  ApiErrorResponseSchema,
  AuthSessionResponseSchema,
  MfaSetupResponseSchema,
  PublicNpcsResponseSchema,
  PublicWorldMapsResponseSchema,
  type AdminStaffRole,
} from '../../../packages/contracts/src/index';
import { buildApiServer } from './app';
import { createTotp } from './auth/crypto';
import { parseApiConfig } from './config';
import { createEmbeddedPostgresClient, type DatabaseClient } from './db/client';
import { runMigrations, runSeeds } from './db/migrator';

const ROOT_DIR = process.cwd();
const MIGRATIONS_DIR = path.join(ROOT_DIR, 'db', 'migrations');
const SEEDS_DIR = path.join(ROOT_DIR, 'db', 'seeds');
const TEST_ENCRYPTION_KEY = 'e13_test_encryption_key_32_bytes_minimum_value_0001';

interface TestSession {
  readonly userId: string;
  readonly username: string;
  readonly cookieHeader: string;
  readonly csrfToken: string;
}

function extractSessionCookie(
  setCookieHeader: string | string[] | undefined,
  cookieName = 'perceptron_session'
): string {
  const entries = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : typeof setCookieHeader === 'string'
      ? [setCookieHeader]
      : [];
  for (const entry of entries) {
    if (entry.startsWith(`${cookieName}=`)) {
      return entry.split(';')[0] ?? '';
    }
  }
  return '';
}

async function createE13TestServer(adminRateLimitMax = '60') {
  const db = await createEmbeddedPostgresClient();
  await runMigrations(db, MIGRATIONS_DIR);
  await runSeeds(db, SEEDS_DIR);

  const config = parseApiConfig({
    NODE_ENV: 'test',
    CORS_ORIGIN: 'http://localhost:3000',
    APP_VERSION: '0.13.0-e13',
    AUTH_ENCRYPTION_KEY: TEST_ENCRYPTION_KEY,
    AUTH_RATE_LIMIT_MAX: '60',
    TELEMETRY_RATE_LIMIT_MAX: '60',
    ADMIN_RATE_LIMIT_MAX: adminRateLimitMax,
  });
  const app = buildApiServer({ db, config, logger: false });
  return { db, app };
}

async function registerPlayer(
  app: FastifyInstance,
  username: string,
  locale: 'es' | 'en' | 'pt-BR' | 'ja' | 'hi' = 'es'
): Promise<TestSession> {
  const res = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/register',
    headers: { origin: 'http://localhost:3000' },
    payload: {
      username,
      password: `${username}-long-secure-passphrase-2026`,
      recoveryEmail: `${username}@example.test`,
      locale,
    },
  });
  assert.equal(res.statusCode, 201);
  const body = AuthSessionResponseSchema.parse(res.json());
  const cookieHeader = extractSessionCookie(res.headers['set-cookie']);
  assert.ok(cookieHeader.startsWith('perceptron_session='));
  return {
    userId: body.user.id,
    username: body.user.username,
    cookieHeader,
    csrfToken: body.csrfToken,
  };
}

async function createStaffWithMfa(
  app: FastifyInstance,
  db: DatabaseClient,
  username: string,
  role: AdminStaffRole
): Promise<TestSession> {
  const session = await registerPlayer(app, username, 'en');
  await db.query('UPDATE users SET role = $1 WHERE id = $2', [role, session.userId]);

  const setupRes = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/mfa/setup',
    headers: {
      cookie: session.cookieHeader,
      origin: 'http://localhost:3000',
      'x-csrf-token': session.csrfToken,
    },
  });
  assert.equal(setupRes.statusCode, 200);
  const setup = MfaSetupResponseSchema.parse(setupRes.json());
  const totpCode = createTotp(username, setup.manualSecret).generate();

  const verifyRes = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/mfa/verify',
    headers: {
      cookie: session.cookieHeader,
      origin: 'http://localhost:3000',
      'x-csrf-token': session.csrfToken,
    },
    payload: { code: totpCode },
  });
  assert.equal(verifyRes.statusCode, 200);
  return session;
}

describe('E13 Real Admin API — RBAC, MFA, Metrics Accuracy, Accounts & Audit', () => {
  it('denies unauthenticated, player, non-MFA staff, cross-role privilege escalation, and missing CSRF', async () => {
    const { db, app } = await createE13TestServer();
    try {
      const player = await registerPlayer(app, 'regular_player', 'es');
      const unverifiedAdmin = await registerPlayer(app, 'no_mfa_admin', 'en');
      await db.query("UPDATE users SET role = 'admin' WHERE id = $1", [
        unverifiedAdmin.userId,
      ]);

      const analyst = await createStaffWithMfa(app, db, 'staff_analyst', 'analyst');
      const support = await createStaffWithMfa(app, db, 'staff_support', 'support');
      const editor = await createStaffWithMfa(app, db, 'staff_editor', 'editor');
      const admin = await createStaffWithMfa(app, db, 'staff_admin', 'admin');

      // 1. Unauthenticated -> 401 across all admin endpoints
      for (const url of [
        '/api/v1/admin/metrics',
        '/api/v1/admin/metrics/export?format=csv',
        '/api/v1/admin/accounts',
        '/api/v1/admin/audit-logs',
        '/api/v1/admin/content/overview',
      ]) {
        const res = await app.inject({ method: 'GET', url });
        assert.equal(res.statusCode, 401, `Expected 401 on ${url}`);
        assert.equal(ApiErrorResponseSchema.parse(res.json()).code, 'UNAUTHENTICATED');
      }

      // 2. Player role -> 403 FORBIDDEN
      const playerRes = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/metrics',
        headers: { cookie: player.cookieHeader },
      });
      assert.equal(playerRes.statusCode, 403);
      assert.equal(ApiErrorResponseSchema.parse(playerRes.json()).code, 'FORBIDDEN');

      // 3. Admin role WITHOUT verified TOTP MFA -> 403 MFA_REQUIRED
      const noMfaRes = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/metrics',
        headers: { cookie: unverifiedAdmin.cookieHeader },
      });
      assert.equal(noMfaRes.statusCode, 403);
      assert.equal(ApiErrorResponseSchema.parse(noMfaRes.json()).code, 'MFA_REQUIRED');

      // 4. Role least-privilege matrix
      // Analyst cannot read accounts, audit-logs, or content/overview
      for (const forbiddenUrl of [
        '/api/v1/admin/accounts',
        '/api/v1/admin/audit-logs',
        '/api/v1/admin/content/overview',
      ]) {
        const res = await app.inject({
          method: 'GET',
          url: forbiddenUrl,
          headers: { cookie: analyst.cookieHeader },
        });
        assert.equal(res.statusCode, 403, `Analyst must be denied ${forbiddenUrl}`);
      }

      // Support cannot export metrics, view content overview, change roles, or suspend staff
      const supportExportRes = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/metrics/export?format=csv',
        headers: { cookie: support.cookieHeader },
      });
      assert.equal(supportExportRes.statusCode, 403);

      const supportRoleRes = await app.inject({
        method: 'PATCH',
        url: `/api/v1/admin/accounts/${player.userId}/role`,
        headers: {
          cookie: support.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': support.csrfToken,
        },
        payload: { role: 'analyst', reason: 'Unauthorized role escalation attempt' },
      });
      assert.equal(supportRoleRes.statusCode, 403);

      const supportSuspendAdminRes = await app.inject({
        method: 'PATCH',
        url: `/api/v1/admin/accounts/${admin.userId}/status`,
        headers: {
          cookie: support.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': support.csrfToken,
        },
        payload: { isActive: false, reason: 'Support trying to disable admin account' },
      });
      assert.equal(supportSuspendAdminRes.statusCode, 403);

      // Editor cannot export metrics, view accounts, or view audit-logs
      for (const forbiddenUrl of [
        '/api/v1/admin/metrics/export?format=csv',
        '/api/v1/admin/accounts',
        '/api/v1/admin/audit-logs',
      ]) {
        const res = await app.inject({
          method: 'GET',
          url: forbiddenUrl,
          headers: { cookie: editor.cookieHeader },
        });
        assert.equal(res.statusCode, 403, `Editor must be denied ${forbiddenUrl}`);
      }
      const editorContentRes = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/content/overview',
        headers: { cookie: editor.cookieHeader },
      });
      assert.equal(editorContentRes.statusCode, 200);
      const contentBody = AdminContentOverviewResponseSchema.parse(
        editorContentRes.json()
      );
      assert.equal(contentBody.canonicalAgents.length, 7);
      assert.equal(contentBody.supportedLocales.length, 5);

      // 5. Missing CSRF token or untrusted Origin on PATCH -> 403
      const noCsrfRes = await app.inject({
        method: 'PATCH',
        url: `/api/v1/admin/accounts/${player.userId}/role`,
        headers: {
          cookie: admin.cookieHeader,
          origin: 'http://localhost:3000',
        },
        payload: { role: 'editor', reason: 'Missing CSRF header test' },
      });
      assert.equal(noCsrfRes.statusCode, 403);
      assert.equal(ApiErrorResponseSchema.parse(noCsrfRes.json()).code, 'CSRF_INVALID');

      const evilOriginRes = await app.inject({
        method: 'PATCH',
        url: `/api/v1/admin/accounts/${player.userId}/role`,
        headers: {
          cookie: admin.cookieHeader,
          origin: 'https://evil.example',
          'x-csrf-token': admin.csrfToken,
        },
        payload: { role: 'editor', reason: 'Untrusted origin test' },
      });
      assert.equal(evilOriginRes.statusCode, 403);
      assert.equal(
        ApiErrorResponseSchema.parse(evilOriginRes.json()).code,
        'ORIGIN_MISMATCH'
      );

      // 6. Self-role modification and self-deactivation blocked -> 400 SELF_ACTION_FORBIDDEN
      const selfRoleRes = await app.inject({
        method: 'PATCH',
        url: `/api/v1/admin/accounts/${admin.userId}/role`,
        headers: {
          cookie: admin.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': admin.csrfToken,
        },
        payload: { role: 'player', reason: 'Attempting self demotion' },
      });
      assert.equal(selfRoleRes.statusCode, 400);
      assert.equal(
        ApiErrorResponseSchema.parse(selfRoleRes.json()).code,
        'SELF_ACTION_FORBIDDEN'
      );

      const selfDisableRes = await app.inject({
        method: 'PATCH',
        url: `/api/v1/admin/accounts/${admin.userId}/status`,
        headers: {
          cookie: admin.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': admin.csrfToken,
        },
        payload: { isActive: false, reason: 'Attempting self deactivation' },
      });
      assert.equal(selfDisableRes.statusCode, 400);
      assert.equal(
        ApiErrorResponseSchema.parse(selfDisableRes.json()).code,
        'SELF_ACTION_FORBIDDEN'
      );
    } finally {
      await app.close();
      await db.close();
    }
  });

  it('verifies metrics projections, territory progress, 7 Primaries usage, and CSV/JSON export against real DB rows', async () => {
    const { db, app } = await createE13TestServer();
    try {
      const playerEs = await registerPlayer(app, 'explorador_es', 'es');
      const playerJa = await registerPlayer(app, 'explorador_ja', 'ja');
      const analyst = await createStaffWithMfa(app, db, 'metrics_analyst', 'analyst');

      // Create real cloud saves across two territories and active Primaries
      const saveEs = await app.inject({
        method: 'POST',
        url: '/api/v1/saves',
        headers: {
          cookie: playerEs.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': playerEs.csrfToken,
        },
        payload: {
          slotNumber: 1,
          schemaVersion: 2,
          contentVersion: '0.13.0-e13',
          payload: {
            protagonistName: 'Mito',
            regionId: 'aldea_brisa',
            safePointId: 'faro_red_raiz',
            introCompleted: true,
            activeAgentIds: ['nimbo', 'pixel'],
            storyFlags: { metNimbo: true },
          },
        },
      });
      assert.equal(saveEs.statusCode, 201);

      const saveJa = await app.inject({
        method: 'POST',
        url: '/api/v1/saves',
        headers: {
          cookie: playerJa.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': playerJa.csrfToken,
        },
        payload: {
          slotNumber: 1,
          schemaVersion: 2,
          contentVersion: '0.13.0-e13',
          payload: {
            protagonistName: 'Kaito',
            regionId: 'bosque_lumo',
            safePointId: 'claro_lumo',
            introCompleted: false,
            activeAgentIds: ['nimbo', 'lumo', 'vector'],
            storyFlags: { enteredForest: true },
          },
        },
      });
      assert.equal(saveJa.statusCode, 201);

      // Ingest client-reported events for Primaries and client errors
      const batchRes = await app.inject({
        method: 'POST',
        url: '/api/v1/events/batch',
        headers: {
          cookie: playerEs.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': playerEs.csrfToken,
        },
        payload: {
          consentGranted: true,
          events: [
            {
              uuid: crypto.randomUUID(),
              eventType: 'agent_recruited',
              schemaVersion: 1,
              gameVersion: '0.13.0-e13',
              locale: 'es',
              payload: { agentId: 'nimbo', territoryId: 'aldea_brisa' },
            },
            {
              uuid: crypto.randomUUID(),
              eventType: 'training_completed',
              schemaVersion: 1,
              gameVersion: '0.13.0-e13',
              locale: 'es',
              payload: { agentId: 'pixel', stage: 2 },
            },
            {
              uuid: crypto.randomUUID(),
              eventType: 'client_error',
              schemaVersion: 1,
              gameVersion: '0.13.0-e13',
              locale: 'es',
              payload: { errorCode: 'WEBGL_CONTEXT_LOST' },
            },
          ],
        },
      });
      assert.equal(batchRes.statusCode, 202);

      // Query unfiltered real admin metrics
      const metricsRes = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/metrics',
        headers: { cookie: analyst.cookieHeader },
      });
      assert.equal(metricsRes.statusCode, 200);
      const overview = AdminMetricsOverviewResponseSchema.parse(metricsRes.json());

      // Exact platform totals check (3 accounts: 2 players + 1 analyst with MFA; 2 saves)
      assert.equal(overview.actorRole, 'analyst');
      assert.equal(overview.platformTotals.totalRegisteredAccounts, 3);
      assert.equal(overview.platformTotals.activeAccounts, 3);
      assert.equal(overview.platformTotals.totalSavedGames, 2);
      assert.equal(overview.platformTotals.mfaEnabledStaff, 1);

      // Exact telemetry separation check
      assert.equal(overview.telemetryTotals.registeredPlayers, 3);
      assert.equal(overview.telemetryTotals.activePlayers, 3);
      assert.equal(overview.telemetryTotals.savedGames, 2);
      assert.equal(overview.telemetryTotals.clientErrors, 1);
      assert.equal(overview.telemetryTotals.serverVerifiedEvents, 5); // 3 register + 2 saves
      assert.equal(overview.telemetryTotals.clientReportedEvents, 3);

      // Territory progress matches seeded save_games
      assert.equal(overview.territoryProgress.length, 2);
      const aldea = overview.territoryProgress.find((r) => r.regionId === 'aldea_brisa');
      const bosque = overview.territoryProgress.find((r) => r.regionId === 'bosque_lumo');
      assert.deepEqual(aldea, {
        regionId: 'aldea_brisa',
        saveCount: 1,
        distinctAccounts: 1,
        introCompletedSaves: 1,
      });
      assert.deepEqual(bosque, {
        regionId: 'bosque_lumo',
        saveCount: 1,
        distinctAccounts: 1,
        introCompletedSaves: 0,
      });

      // 7 Primaries usage matches activeAgentIds + game_events
      assert.equal(overview.agentUsage.length, 7);
      const nimbo = overview.agentUsage.find((a) => a.agentId === 'nimbo');
      const pixel = overview.agentUsage.find((a) => a.agentId === 'pixel');
      const lumo = overview.agentUsage.find((a) => a.agentId === 'lumo');
      assert.equal(nimbo?.activeSaveCount, 2);
      assert.equal(nimbo?.recruitedEvents, 1);
      assert.equal(pixel?.activeSaveCount, 1);
      assert.equal(pixel?.workshopEvents, 1);
      assert.equal(lumo?.activeSaveCount, 1);

      // Locale filter narrows both daily telemetry and territory progress cleanly
      const esOnlyRes = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/metrics?locale=es&source=server-verified',
        headers: { cookie: analyst.cookieHeader },
      });
      assert.equal(esOnlyRes.statusCode, 200);
      const esOverview = AdminMetricsOverviewResponseSchema.parse(esOnlyRes.json());
      assert.equal(esOverview.telemetryTotals.serverVerifiedEvents, 2); // es register + es save
      assert.equal(esOverview.telemetryTotals.clientReportedEvents, 0);
      assert.equal(esOverview.territoryProgress.length, 1);
      assert.equal(esOverview.territoryProgress[0]?.regionId, 'aldea_brisa');

      // CSV & JSON export check + audit log generation
      const csvExportRes = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/metrics/export?format=csv&locale=es',
        headers: { cookie: analyst.cookieHeader },
      });
      assert.equal(csvExportRes.statusCode, 200);
      assert.match(String(csvExportRes.headers['content-type']), /^text\/csv/);
      assert.match(
        String(csvExportRes.headers['content-disposition']),
        /perceptron-admin-metrics\.csv/
      );
      const csvLines = csvExportRes.body.trim().split('\n');
      assert.equal(csvLines.length, 2);
      assert.ok(csvLines[1]?.includes(',es,0.13.0-e13,'));

      const jsonExportRes = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/metrics/export?format=json&locale=es',
        headers: { cookie: analyst.cookieHeader },
      });
      assert.equal(jsonExportRes.statusCode, 200);
      assert.match(String(jsonExportRes.headers['content-type']), /^application\/json/);
      const parsedExport = AdminMetricsOverviewResponseSchema.parse(jsonExportRes.json());
      assert.equal(parsedExport.dailyMetrics.length, 1);
    } finally {
      await app.close();
      await db.close();
    }
  });

  it('sanitizes account listings, supports audited status/role updates with session revocation, and enforces admin rate limit', async () => {
    const { db, app } = await createE13TestServer('12');
    try {
      const targetPlayer = await registerPlayer(app, 'target_player', 'pt-BR');
      const support = await createStaffWithMfa(app, db, 'ops_support', 'support');
      const admin = await createStaffWithMfa(app, db, 'ops_admin', 'admin');

      // 1. Account lookup must NEVER expose passwords, recovery emails, or TOTP secrets
      const listRes = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/accounts?search=target_player',
        headers: { cookie: support.cookieHeader },
      });
      assert.equal(listRes.statusCode, 200);
      const rawText = listRes.body;
      assert.equal(rawText.includes('password'), false);
      assert.equal(rawText.includes('target_player@example.test'), false);
      assert.equal(rawText.includes('totp'), false);

      const listBody = AdminAccountsResponseSchema.parse(listRes.json());
      assert.equal(listBody.totalCount, 1);
      assert.equal(listBody.accounts[0]?.username, 'target_player');
      assert.equal(listBody.accounts[0]?.locale, 'pt-BR');

      // 2. Support suspends target player -> revokes active session immediately
      const suspendRes = await app.inject({
        method: 'PATCH',
        url: `/api/v1/admin/accounts/${targetPlayer.userId}/status`,
        headers: {
          cookie: support.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': support.csrfToken,
        },
        payload: {
          isActive: false,
          reason: 'Verified support ticket requesting temporary suspension',
        },
      });
      assert.equal(suspendRes.statusCode, 200);
      const suspendBody = AdminAccountMutationResponseSchema.parse(suspendRes.json());
      assert.equal(suspendBody.account.isActive, false);
      assert.equal(suspendBody.sessionsRevoked, 1);

      // Suspended player's existing cookie is immediately rejected by /api/v1/me
      const revokedSessionRes = await app.inject({
        method: 'GET',
        url: '/api/v1/me',
        headers: { cookie: targetPlayer.cookieHeader },
      });
      assert.equal(revokedSessionRes.statusCode, 401);

      // 3. Admin promotes target player to editor and reactivates
      const roleRes = await app.inject({
        method: 'PATCH',
        url: `/api/v1/admin/accounts/${targetPlayer.userId}/role`,
        headers: {
          cookie: admin.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': admin.csrfToken,
        },
        payload: {
          role: 'editor',
          reason: 'Approved onboarding to canonical content editorial team',
        },
      });
      assert.equal(roleRes.statusCode, 200);
      const roleBody = AdminAccountMutationResponseSchema.parse(roleRes.json());
      assert.equal(roleBody.account.role, 'editor');

      // 4. Audit logs record both reads and mutations with actor metadata
      const auditRes = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/audit-logs?limit=25',
        headers: { cookie: admin.cookieHeader },
      });
      assert.equal(auditRes.statusCode, 200);
      const auditBody = AdminAuditLogsResponseSchema.parse(auditRes.json());
      const actions = auditBody.entries.map((entry) => entry.action);
      assert.ok(actions.includes('admin_accounts_listed'));
      assert.ok(actions.includes('account_status_updated'));
      assert.ok(actions.includes('account_role_updated'));

      const roleAudit = auditBody.entries.find(
        (e) => e.action === 'account_role_updated'
      );
      assert.equal(roleAudit?.actorUsername, 'ops_admin');
      assert.equal(roleAudit?.targetResource, `users:${targetPlayer.userId}`);
      assert.equal(roleAudit?.metadata.nextRole, 'editor');

      // 5. Rate limiting on /api/v1/admin/metrics triggers 429 RATE_LIMITED
      let saw429 = false;
      for (let i = 0; i < 16; i += 1) {
        const res = await app.inject({
          method: 'GET',
          url: '/api/v1/admin/metrics',
          headers: { cookie: admin.cookieHeader },
        });
        if (res.statusCode === 429) {
          assert.equal(ApiErrorResponseSchema.parse(res.json()).code, 'RATE_LIMITED');
          saw429 = true;
          break;
        }
      }
      assert.equal(saw429, true, 'Expected 429 RATE_LIMITED on admin endpoint');
    } finally {
      await app.close();
      await db.close();
    }
  });

  it('persists, versions, audits, and publicly serves Admin World Generator blueprints with RBAC + MFA', async () => {
    const { app, db } = await createE13TestServer();
    try {
      const support = await createStaffWithMfa(app, db, 'world_support', 'support');
      const editor = await createStaffWithMfa(app, db, 'world_editor', 'editor');
      const admin = await createStaffWithMfa(app, db, 'world_admin', 'admin');

      const sampleBlueprint = {
        id: 'plaza_ciencia',
        targetZoneId: 'plaza_ciencia',
        name: 'Plaza de la Ciencia — Valle Alargado',
        seed: 77421,
        biome: 'breeze_plaza',
        topology: 'elongated_valley',
        sizeTier: 'large',
        elevation: {
          profile: 'stepped_plateaus',
          amplitude: 3.4,
          terraceLevels: 3,
        },
        river: {
          mode: 'meandering_stream',
          width: 2.8,
          bridges: 2,
          waterfall: true,
        },
        assets: {
          housesCount: 6,
          includeWorkshop: true,
          treeDensity: 'lush',
          fenceStyle: 'mixed',
          fenceEnclosures: 2,
          animals: {
            cows: 4,
            sheep: 5,
            chickens: 6,
          },
        },
      };

      const forbiddenRes = await app.inject({
        method: 'PUT',
        url: '/api/v1/admin/world-maps/plaza_ciencia',
        headers: {
          cookie: support.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': support.csrfToken,
        },
        payload: {
          blueprint: sampleBlueprint,
          reason: 'Unauthorized attempt by support role',
        },
      });
      assert.equal(forbiddenRes.statusCode, 403);

      const putRes1 = await app.inject({
        method: 'PUT',
        url: '/api/v1/admin/world-maps/plaza_ciencia',
        headers: {
          cookie: editor.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': editor.csrfToken,
        },
        payload: {
          blueprint: sampleBlueprint,
          reason: 'Initial elongated valley layout with workshop and herds',
        },
      });
      assert.equal(putRes1.statusCode, 200);
      const putBody1 = AdminUpsertWorldMapResponseSchema.parse(putRes1.json());
      assert.equal(putBody1.record.revision, 1);
      assert.equal(putBody1.record.blueprint.topology, 'elongated_valley');

      const putRes2 = await app.inject({
        method: 'PUT',
        url: '/api/v1/admin/world-maps/plaza_ciencia',
        headers: {
          cookie: admin.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': admin.csrfToken,
        },
        payload: {
          blueprint: {
            ...sampleBlueprint,
            topology: 'crescent_bay',
            sizeTier: 'expansive',
          },
          reason: 'Expanded to crescent bay topology',
        },
      });
      assert.equal(putRes2.statusCode, 200);
      assert.equal(
        AdminUpsertWorldMapResponseSchema.parse(putRes2.json()).record.revision,
        2
      );

      const publicRes = await app.inject({
        method: 'GET',
        url: '/api/v1/world-maps',
      });
      assert.equal(publicRes.statusCode, 200);
      const publicBody = PublicWorldMapsResponseSchema.parse(publicRes.json());
      assert.equal(publicBody.maps.length, 1);
      assert.equal(publicBody.maps[0]?.blueprint.topology, 'crescent_bay');

      const delRes = await app.inject({
        method: 'DELETE',
        url: '/api/v1/admin/world-maps/plaza_ciencia',
        headers: {
          cookie: admin.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': admin.csrfToken,
        },
      });
      assert.equal(delRes.statusCode, 200);

      const auditRes = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/audit-logs?limit=15',
        headers: { cookie: admin.cookieHeader },
      });
      assert.equal(auditRes.statusCode, 200);
      const auditActions = AdminAuditLogsResponseSchema.parse(
        auditRes.json()
      ).entries.map((e) => e.action);
      assert.ok(auditActions.includes('admin_world_map_upsert'));
      assert.ok(auditActions.includes('admin_world_map_delete'));
    } finally {
      await app.close();
      await db.close();
    }
  });

  it('persists Admin NPC Studio definitions with RBAC, revisions, public hydration, and audit trail', async () => {
    const { app, db } = await createE13TestServer();
    try {
      const admin = await createStaffWithMfa(app, db, 'npc_admin', 'admin');
      const support = await createStaffWithMfa(app, db, 'npc_support', 'support');

      const sampleNpc = {
        schemaVersion: 1 as const,
        id: 'npc_tarek_test',
        name: 'Tarek',
        role: 'Vigía del Puente',
        bio: 'Protector de los caminos de Aldea Brisa.',
        personality: 'calm_guardian' as const,
        traits: ['protector', 'sereno'],
        storyChapter: 'prologo' as const,
        zoneId: 'aldea_brisa_plaza',
        position: [-2.5, 1.8] as [number, number],
        yawDegrees: 30,
        palette: {
          skinHex: '#d9a57c',
          hairHex: '#3f2e28',
          tunicHex: '#326c68',
          accentHex: '#b86246',
          trimHex: '#d4b262',
          bootHex: '#4a3525',
          hairStyle: 'spiky' as const,
          outfitStyle: 'coat' as const,
          eyewear: 'round_glasses' as const,
          earrings: 'none' as const,
          propKind: 'lantern_charm' as const,
          bodyScale: { height: 1.05, width: 1.02 },
        },
        dialogue: {
          greeting: '¡Bienvenido, {{playerName}}!',
          choices: [
            {
              id: 'choice_1',
              label: '¿Qué vigilas aquí?',
              reply: 'El puente hacia el Bosque de Datos.',
            },
          ],
        },
        isCanonicalOverride: false,
      };

      const forbiddenRes = await app.inject({
        method: 'PUT',
        url: '/api/v1/admin/npcs/npc_tarek_test',
        headers: {
          cookie: support.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': support.csrfToken,
        },
        payload: { definition: sampleNpc, reason: 'Unauthorized attempt' },
      });
      assert.equal(forbiddenRes.statusCode, 403);

      const putRes1 = await app.inject({
        method: 'PUT',
        url: '/api/v1/admin/npcs/npc_tarek_test',
        headers: {
          cookie: admin.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': admin.csrfToken,
        },
        payload: { definition: sampleNpc, reason: 'Create Tarek NPC' },
      });
      assert.equal(putRes1.statusCode, 200);
      assert.equal(AdminUpsertNpcResponseSchema.parse(putRes1.json()).record.revision, 1);

      const putRes2 = await app.inject({
        method: 'PUT',
        url: '/api/v1/admin/npcs/npc_tarek_test',
        headers: {
          cookie: admin.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': admin.csrfToken,
        },
        payload: {
          definition: { ...sampleNpc, role: 'Guardián Mayor del Puente' },
          reason: 'Promote Tarek role',
        },
      });
      assert.equal(putRes2.statusCode, 200);
      assert.equal(AdminUpsertNpcResponseSchema.parse(putRes2.json()).record.revision, 2);

      const publicRes = await app.inject({
        method: 'GET',
        url: '/api/v1/npcs',
      });
      assert.equal(publicRes.statusCode, 200);
      const publicBody = PublicNpcsResponseSchema.parse(publicRes.json());
      assert.equal(publicBody.npcs.length, 1);
      assert.equal(publicBody.npcs[0]?.definition.role, 'Guardián Mayor del Puente');

      const delRes = await app.inject({
        method: 'DELETE',
        url: '/api/v1/admin/npcs/npc_tarek_test',
        headers: {
          cookie: admin.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': admin.csrfToken,
        },
      });
      assert.equal(delRes.statusCode, 200);

      const auditRes = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/audit-logs?limit=15',
        headers: { cookie: admin.cookieHeader },
      });
      assert.equal(auditRes.statusCode, 200);
      const auditActions = AdminAuditLogsResponseSchema.parse(
        auditRes.json()
      ).entries.map((e) => e.action);
      assert.ok(auditActions.includes('admin_npc_upsert'));
      assert.ok(auditActions.includes('admin_npc_delete'));
    } finally {
      await app.close();
      await db.close();
    }
  });
});
