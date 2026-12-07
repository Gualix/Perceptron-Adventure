import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';
import type { FastifyInstance } from 'fastify';
import {
  ApiErrorResponseSchema,
  AuthSessionResponseSchema,
  EventBatchResponseSchema,
  MfaSetupResponseSchema,
  SaveGameContractSchema,
  TelemetryDailyResponseSchema,
} from '../../../packages/contracts/src/index';
import { buildApiServer } from './app';
import { createTotp } from './auth/crypto';
import { parseApiConfig } from './config';
import { createEmbeddedPostgresClient, type DatabaseClient } from './db/client';
import { runMigrations, runSeeds } from './db/migrator';

const ROOT_DIR = process.cwd();
const MIGRATIONS_DIR = path.join(ROOT_DIR, 'db', 'migrations');
const SEEDS_DIR = path.join(ROOT_DIR, 'db', 'seeds');
const TEST_ENCRYPTION_KEY = 'e12_test_encryption_key_32_bytes_minimum_value_0001';

interface TestSession {
  readonly userId: string;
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
    cookieHeader,
    csrfToken: body.csrfToken,
  };
}

async function createE12TestServer(telemetryRateLimitMax = '50') {
  const db = await createEmbeddedPostgresClient();
  await runMigrations(db, MIGRATIONS_DIR);
  await runSeeds(db, SEEDS_DIR);

  const config = parseApiConfig({
    NODE_ENV: 'test',
    CORS_ORIGIN: 'http://localhost:3000',
    APP_VERSION: '0.12.0-e12',
    AUTH_ENCRYPTION_KEY: TEST_ENCRYPTION_KEY,
    AUTH_RATE_LIMIT_MAX: '50',
    TELEMETRY_RATE_LIMIT_MAX: telemetryRateLimitMax,
  });
  const app = buildApiServer({ db, config, logger: false });
  return { db, app };
}

async function elevateAnalystWithMfa(
  app: FastifyInstance,
  db: DatabaseClient,
  username: string
): Promise<TestSession> {
  const session = await registerPlayer(app, username, 'en');
  await db.query("UPDATE users SET role = 'analyst' WHERE id = $1", [session.userId]);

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
  const elevated = AuthSessionResponseSchema.parse(verifyRes.json());
  assert.equal(elevated.user.mfaVerified, true);

  return {
    userId: elevated.user.id,
    cookieHeader: session.cookieHeader,
    csrfToken: elevated.csrfToken,
  };
}

describe('E12 Initial Telemetry API (Batch Ingestion, Deduplication, Privacy, Daily Aggregates & RBAC/MFA)', () => {
  it('enforces auth, CSRF, Origin, explicit consent, batch size caps, and rejects server-only event spoofing', async () => {
    const { db, app } = await createE12TestServer();
    try {
      const validEvent = {
        uuid: '11111111-1111-4111-8111-111111111111',
        eventType: 'intro_completed',
        schemaVersion: 1,
        gameVersion: '0.12.0-e12',
        locale: 'es',
        payload: { completed: true },
      };

      // 1) Unauthenticated -> 401
      const unauth = await app.inject({
        method: 'POST',
        url: '/api/v1/events/batch',
        payload: { consentGranted: true, events: [validEvent] },
      });
      assert.equal(unauth.statusCode, 401);

      const player = await registerPlayer(app, 'mito_tel_guard');

      // 2) Missing CSRF -> 403
      const noCsrf = await app.inject({
        method: 'POST',
        url: '/api/v1/events/batch',
        headers: {
          cookie: player.cookieHeader,
          origin: 'http://localhost:3000',
        },
        payload: { consentGranted: true, events: [validEvent] },
      });
      assert.equal(noCsrf.statusCode, 403);
      assert.equal(ApiErrorResponseSchema.parse(noCsrf.json()).code, 'CSRF_INVALID');

      // 3) Bad Origin -> 403
      const badOrigin = await app.inject({
        method: 'POST',
        url: '/api/v1/events/batch',
        headers: {
          cookie: player.cookieHeader,
          origin: 'https://untrusted.example',
          'x-csrf-token': player.csrfToken,
        },
        payload: { consentGranted: true, events: [validEvent] },
      });
      assert.equal(badOrigin.statusCode, 403);
      assert.equal(
        ApiErrorResponseSchema.parse(badOrigin.json()).code,
        'ORIGIN_MISMATCH'
      );

      // 4) Missing / false consent -> 400
      const noConsent = await app.inject({
        method: 'POST',
        url: '/api/v1/events/batch',
        headers: {
          cookie: player.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': player.csrfToken,
        },
        payload: { consentGranted: false, events: [validEvent] },
      });
      assert.equal(noConsent.statusCode, 400);

      // 5) Spoofed source: 'server-verified' -> 400 (.strict())
      const spoofSource = await app.inject({
        method: 'POST',
        url: '/api/v1/events/batch',
        headers: {
          cookie: player.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': player.csrfToken,
        },
        payload: {
          consentGranted: true,
          events: [{ ...validEvent, source: 'server-verified' }],
        },
      });
      assert.equal(spoofSource.statusCode, 400);

      // 6) Spoofed server-only eventType ('save_synced' / 'session_started') -> 400
      const spoofSaveSynced = await app.inject({
        method: 'POST',
        url: '/api/v1/events/batch',
        headers: {
          cookie: player.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': player.csrfToken,
        },
        payload: {
          consentGranted: true,
          events: [{ ...validEvent, eventType: 'save_synced' }],
        },
      });
      assert.equal(spoofSaveSynced.statusCode, 400);

      // 7) Oversized batch (51 events > max 50) -> 400
      const oversizedEvents = Array.from({ length: 51 }, (_, idx) => ({
        ...validEvent,
        uuid: `22222222-2222-4222-8222-${String(idx + 1).padStart(12, '0')}`,
      }));
      const oversized = await app.inject({
        method: 'POST',
        url: '/api/v1/events/batch',
        headers: {
          cookie: player.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': player.csrfToken,
        },
        payload: { consentGranted: true, events: oversizedEvents },
      });
      assert.equal(oversized.statusCode, 400);
    } finally {
      await app.close();
      await db.close();
    }
  });

  it('deduplicates UUIDs, rejects PII payloads, isolates sessions, separates server-verified vs client-reported, and produces reproducible daily_metrics', async () => {
    const { db, app } = await createE12TestServer();
    try {
      // 1) Register Player A (emits server-verified session_started + registration)
      const playerA = await registerPlayer(app, 'explorador_telemetria', 'es');
      const playerB = await registerPlayer(app, 'explorador_aislado', 'es');

      // 2) Create save slot 1 + idempotent replay (should count save_synced ONCE)
      const createSave = await app.inject({
        method: 'POST',
        url: '/api/v1/saves',
        headers: {
          cookie: playerA.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': playerA.csrfToken,
          'x-idempotency-key': 'e12-save-create-0001',
        },
        payload: {
          slotNumber: 1,
          schemaVersion: 2,
          contentVersion: '0.12.0-e12',
          payload: {
            protagonistName: 'MitoSecreto',
            regionId: 'aldea_brisa',
            safePointId: 'faro_red_raiz',
            introCompleted: true,
            activeAgentIds: ['nimbo'],
            storyFlags: { metNimbo: true },
          },
        },
      });
      assert.equal(createSave.statusCode, 201);
      const saveRev1 = SaveGameContractSchema.parse(createSave.json());

      const replaySave = await app.inject({
        method: 'POST',
        url: '/api/v1/saves',
        headers: {
          cookie: playerA.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': playerA.csrfToken,
          'x-idempotency-key': 'e12-save-create-0001',
        },
        payload: {
          slotNumber: 1,
          schemaVersion: 2,
          contentVersion: '0.12.0-e12',
          payload: {
            protagonistName: 'MitoSecreto',
            regionId: 'aldea_brisa',
            safePointId: 'faro_red_raiz',
            introCompleted: true,
            activeAgentIds: ['nimbo'],
            storyFlags: { metNimbo: true },
          },
        },
      });
      assert.equal(replaySave.statusCode, 200);
      assert.equal(SaveGameContractSchema.parse(replaySave.json()).id, saveRev1.id);

      // Look up Player A's session ID to test session ownership isolation
      const sessionLookup = await db.query<{ id: string; pseudo_player_id: string }>(
        `SELECT gs.id, gs.pseudo_player_id
         FROM game_sessions gs
         INNER JOIN telemetry_subjects ts ON ts.pseudo_player_id = gs.pseudo_player_id
         WHERE ts.user_id = $1`,
        [playerA.userId]
      );
      assert.equal(sessionLookup.rows.length, 1);
      const playerASessionId = sessionLookup.rows[0]!.id;
      const playerAPseudoId = sessionLookup.rows[0]!.pseudo_player_id;
      assert.ok(playerAPseudoId.startsWith('ps_'));
      assert.notEqual(playerAPseudoId, playerA.userId);

      // 3) Submit mixed client batch: 3 valid events + 4 PII-violating events
      const cleanBatchEvents = [
        {
          uuid: 'aaaaaaaa-1111-4111-8111-111111111111',
          eventType: 'intro_completed' as const,
          schemaVersion: 1,
          gameVersion: '0.12.0-e12',
          locale: 'es' as const,
          sessionId: playerASessionId,
          payload: { completed: true, scenesViewed: 5 },
        },
        {
          uuid: 'aaaaaaaa-2222-4222-8222-222222222222',
          eventType: 'client_error' as const,
          schemaVersion: 1,
          gameVersion: '0.12.0-e12',
          locale: 'es' as const,
          payload: { errorCode: 'WEBGL_CONTEXT_LOST', recoverable: true },
        },
        {
          uuid: 'aaaaaaaa-3333-4333-8333-333333333333',
          eventType: 'session_ended' as const,
          schemaVersion: 1,
          gameVersion: '0.12.0-e12',
          locale: 'es' as const,
          sessionId: playerASessionId,
          activeSeconds: 420,
          payload: { reason: 'page_hide' },
        },
      ];

      const piiEvents = [
        {
          uuid: 'bbbbbbbb-1111-4111-8111-111111111111',
          eventType: 'character_created' as const,
          schemaVersion: 1,
          gameVersion: '0.12.0-e12',
          locale: 'es' as const,
          payload: { protagonistName: 'MitoSecreto' },
        },
        {
          uuid: 'bbbbbbbb-2222-4222-8222-222222222222',
          eventType: 'client_error' as const,
          schemaVersion: 1,
          gameVersion: '0.12.0-e12',
          locale: 'es' as const,
          payload: { detail: 'failed for explorador@example.test' },
        },
        {
          uuid: 'bbbbbbbb-3333-4333-8333-333333333333',
          eventType: 'region_entered' as const,
          schemaVersion: 1,
          gameVersion: '0.12.0-e12',
          locale: 'es' as const,
          payload: { latitude: 19.4326, longitude: -99.1332 },
        },
        {
          uuid: 'bbbbbbbb-4444-4444-8444-444444444444',
          eventType: 'client_error' as const,
          schemaVersion: 1,
          gameVersion: '0.12.0-e12',
          locale: 'es' as const,
          payload: { urlRef: 'https://internal.example/path' },
        },
      ];

      const batch1Res = await app.inject({
        method: 'POST',
        url: '/api/v1/events/batch',
        headers: {
          cookie: playerA.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': playerA.csrfToken,
        },
        payload: {
          consentGranted: true,
          events: [...cleanBatchEvents, ...piiEvents],
        },
      });
      assert.equal(batch1Res.statusCode, 202);
      const batch1 = EventBatchResponseSchema.parse(batch1Res.json());
      assert.equal(batch1.accepted, 3);
      assert.equal(batch1.deduplicated, 0);
      assert.equal(batch1.rejected, 4);

      // 4) Replay exact same 3 clean UUIDs -> accepted: 0, deduplicated: 3
      const replayBatchRes = await app.inject({
        method: 'POST',
        url: '/api/v1/events/batch',
        headers: {
          cookie: playerA.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': playerA.csrfToken,
        },
        payload: {
          consentGranted: true,
          events: cleanBatchEvents,
        },
      });
      assert.equal(replayBatchRes.statusCode, 202);
      const replayBatch = EventBatchResponseSchema.parse(replayBatchRes.json());
      assert.equal(replayBatch.accepted, 0);
      assert.equal(replayBatch.deduplicated, 3);
      assert.equal(replayBatch.rejected, 0);

      // 5) Cross-account session mutation attempt: Player B references Player A's sessionId -> Player A's active_seconds stays 420
      const crossSessionRes = await app.inject({
        method: 'POST',
        url: '/api/v1/events/batch',
        headers: {
          cookie: playerB.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': playerB.csrfToken,
        },
        payload: {
          consentGranted: true,
          events: [
            {
              uuid: 'cccccccc-1111-4111-8111-111111111111',
              eventType: 'session_ended',
              schemaVersion: 1,
              gameVersion: '0.12.0-e12',
              locale: 'es',
              sessionId: playerASessionId,
              activeSeconds: 9999,
              payload: { reason: 'cross_attempt' },
            },
          ],
        },
      });
      assert.equal(crossSessionRes.statusCode, 202);
      const sessionAfterCross = await db.query<{ active_seconds: number }>(
        'SELECT active_seconds FROM game_sessions WHERE id = $1',
        [playerASessionId]
      );
      assert.equal(Number(sessionAfterCross.rows[0]?.active_seconds), 420);

      // 6) Verify ZERO PII leaked into game_events table
      const allStoredEvents = await db.query<{
        pseudo_player_id: string;
        payload: unknown;
      }>('SELECT pseudo_player_id, payload FROM game_events');
      const serializedEvents = JSON.stringify(allStoredEvents.rows);
      assert.equal(serializedEvents.includes('MitoSecreto'), false);
      assert.equal(serializedEvents.includes('explorador_telemetria'), false);
      assert.equal(serializedEvents.includes('@example.test'), false);
      assert.equal(serializedEvents.includes(playerA.userId), false);

      // 7) RBAC + MFA checks on GET /api/v1/telemetry/daily
      const unauthMetrics = await app.inject({
        method: 'GET',
        url: '/api/v1/telemetry/daily',
      });
      assert.equal(unauthMetrics.statusCode, 401);

      const playerMetrics = await app.inject({
        method: 'GET',
        url: '/api/v1/telemetry/daily',
        headers: { cookie: playerA.cookieHeader },
      });
      assert.equal(playerMetrics.statusCode, 403);
      assert.equal(ApiErrorResponseSchema.parse(playerMetrics.json()).code, 'FORBIDDEN');

      // Analyst without MFA -> 403 MFA_REQUIRED
      const nonMfaAnalyst = await registerPlayer(app, 'analyst_no_mfa', 'en');
      await db.query("UPDATE users SET role = 'analyst' WHERE id = $1", [
        nonMfaAnalyst.userId,
      ]);
      const noMfaMetrics = await app.inject({
        method: 'GET',
        url: '/api/v1/telemetry/daily',
        headers: { cookie: nonMfaAnalyst.cookieHeader },
      });
      assert.equal(noMfaMetrics.statusCode, 403);
      assert.equal(
        ApiErrorResponseSchema.parse(noMfaMetrics.json()).code,
        'MFA_REQUIRED'
      );

      // 8) MFA-verified analyst reads reproducible aggregates filtered by locale=es
      const analyst = await elevateAnalystWithMfa(app, db, 'analyst_verified_e12');
      const dailyEsRes = await app.inject({
        method: 'GET',
        url: '/api/v1/telemetry/daily?locale=es&gameVersion=0.12.0-e12',
        headers: { cookie: analyst.cookieHeader },
      });
      assert.equal(dailyEsRes.statusCode, 200);
      const dailyEs = TelemetryDailyResponseSchema.parse(dailyEsRes.json());
      assert.equal(
        dailyEs.activePlayerDefinition,
        'distinct_pseudo_players_with_server_verified_activity'
      );
      assert.equal(dailyEs.retentionPolicy.rawEventsDays, 90);
      assert.equal(dailyEs.totals.registeredPlayers, 2); // playerA + playerB
      assert.equal(dailyEs.totals.activePlayers, 2); // distinct server-verified subjects
      assert.equal(dailyEs.totals.savedGames, 1); // deduplicated idempotent save replay!
      assert.equal(dailyEs.totals.serverVerifiedEvents, 3); // 2 session_started + 1 save_synced
      assert.equal(dailyEs.totals.clientReportedEvents, 4); // 3 playerA + 1 playerB
      assert.equal(dailyEs.totals.clientErrors, 1);

      // Source filter strictly separates server-verified vs client-reported breakdown
      const serverOnlyRes = await app.inject({
        method: 'GET',
        url: '/api/v1/telemetry/daily?locale=es&source=server-verified',
        headers: { cookie: analyst.cookieHeader },
      });
      assert.equal(serverOnlyRes.statusCode, 200);
      const serverOnly = TelemetryDailyResponseSchema.parse(serverOnlyRes.json());
      assert.ok(serverOnly.eventBreakdown.length > 0);
      assert.equal(
        serverOnly.eventBreakdown.every((row) => row.source === 'server-verified'),
        true
      );
      assert.equal(serverOnly.totals.clientReportedEvents, 0);

      // Verify audit log entry written for daily metrics read
      const auditRows = await db.query<{ action: string; actor_user_id: string }>(
        "SELECT action, actor_user_id FROM admin_audit_logs WHERE action = 'telemetry_daily_read'"
      );
      assert.equal(auditRows.rows.length >= 2, true);
      assert.equal(auditRows.rows[0]?.actor_user_id, analyst.userId);
    } finally {
      await app.close();
      await db.close();
    }
  });

  it('enforces dedicated rate limiting on POST /api/v1/events/batch (429 RATE_LIMITED)', async () => {
    const { db, app } = await createE12TestServer('3');
    try {
      const player = await registerPlayer(app, 'mito_rate_limit', 'es');

      for (let i = 1; i <= 3; i += 1) {
        const res = await app.inject({
          method: 'POST',
          url: '/api/v1/events/batch',
          headers: {
            cookie: player.cookieHeader,
            origin: 'http://localhost:3000',
            'x-csrf-token': player.csrfToken,
          },
          payload: {
            consentGranted: true,
            events: [
              {
                uuid: `dddddddd-1111-4111-8111-${String(i).padStart(12, '0')}`,
                eventType: 'region_entered',
                schemaVersion: 1,
                gameVersion: '0.12.0-e12',
                locale: 'es',
                payload: { step: i },
              },
            ],
          },
        });
        assert.equal(res.statusCode, 202);
      }

      const limited = await app.inject({
        method: 'POST',
        url: '/api/v1/events/batch',
        headers: {
          cookie: player.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': player.csrfToken,
        },
        payload: {
          consentGranted: true,
          events: [
            {
              uuid: 'dddddddd-1111-4111-8111-000000000004',
              eventType: 'region_entered',
              schemaVersion: 1,
              gameVersion: '0.12.0-e12',
              locale: 'es',
              payload: { step: 4 },
            },
          ],
        },
      });
      assert.equal(limited.statusCode, 429);
      assert.equal(ApiErrorResponseSchema.parse(limited.json()).code, 'RATE_LIMITED');
    } finally {
      await app.close();
      await db.close();
    }
  });
});
