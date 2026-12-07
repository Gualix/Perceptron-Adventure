import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';
import type { FastifyInstance } from 'fastify';
import {
  ApiErrorResponseSchema,
  AuthSessionResponseSchema,
  SaveConflictResponseSchema,
  SaveGameContractSchema,
  SaveListResponseSchema,
  SaveRevisionsResponseSchema,
} from '../../../packages/contracts/src/index';
import { buildApiServer } from './app';
import { parseApiConfig } from './config';
import { createEmbeddedPostgresClient } from './db/client';
import { runMigrations, runSeeds } from './db/migrator';

const ROOT_DIR = process.cwd();
const MIGRATIONS_DIR = path.join(ROOT_DIR, 'db', 'migrations');
const SEEDS_DIR = path.join(ROOT_DIR, 'db', 'seeds');

const TEST_ENCRYPTION_KEY = 'e11_test_encryption_key_32_bytes_minimum_value_0001';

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
  username: string
): Promise<TestSession> {
  const res = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/register',
    headers: { origin: 'http://localhost:3000' },
    payload: {
      username,
      password: `${username}-long-secure-passphrase-2026`,
      locale: 'es',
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

function samplePayload(protagonistName = 'Mito', regionId = 'aldea_brisa') {
  return {
    protagonistName,
    regionId,
    safePointId: `${regionId}_faro`,
    introCompleted: true,
    activeAgentIds: ['nimbo'] as const,
    storyFlags: { metNimbo: true },
    chapterKey: 'continueScreen.demoChapter',
    playMinutes: 25,
    appearance: {
      hairstyle: 'mito-spiky',
      outfit: 'breeze-jacket',
    },
  };
}

async function createE11TestServer() {
  const db = await createEmbeddedPostgresClient();
  await runMigrations(db, MIGRATIONS_DIR);
  await runSeeds(db, SEEDS_DIR);

  const config = parseApiConfig({
    NODE_ENV: 'test',
    CORS_ORIGIN: 'http://localhost:3000',
    APP_VERSION: '0.11.0-e11',
    AUTH_ENCRYPTION_KEY: TEST_ENCRYPTION_KEY,
    AUTH_RATE_LIMIT_MAX: '50',
  });
  const app = buildApiServer({ db, config, logger: false });
  return { db, app };
}

describe('E11 Synchronized Saves API (Ownership Isolation, Concurrency, Idempotency & Revisions)', () => {
  it('blocks unauthenticated access, rejects client-injected ownerId or engine fields, and enforces CSRF/Origin', async () => {
    const { db, app } = await createE11TestServer();
    try {
      const unauthList = await app.inject({ method: 'GET', url: '/api/v1/saves' });
      assert.equal(unauthList.statusCode, 401);

      const unauthCreate = await app.inject({
        method: 'POST',
        url: '/api/v1/saves',
        payload: {
          slotNumber: 1,
          schemaVersion: 2,
          contentVersion: '0.11.0-e11',
          payload: samplePayload(),
        },
      });
      assert.equal(unauthCreate.statusCode, 401);

      const playerA = await registerPlayer(app, 'mito_owner_a');

      // Missing CSRF token rejected
      const missingCsrf = await app.inject({
        method: 'POST',
        url: '/api/v1/saves',
        headers: {
          cookie: playerA.cookieHeader,
          origin: 'http://localhost:3000',
        },
        payload: {
          slotNumber: 1,
          schemaVersion: 2,
          contentVersion: '0.11.0-e11',
          payload: samplePayload(),
        },
      });
      assert.equal(missingCsrf.statusCode, 403);
      assert.equal(ApiErrorResponseSchema.parse(missingCsrf.json()).code, 'CSRF_INVALID');

      // Untrusted Origin rejected
      const badOrigin = await app.inject({
        method: 'POST',
        url: '/api/v1/saves',
        headers: {
          cookie: playerA.cookieHeader,
          origin: 'https://evil.example',
          'x-csrf-token': playerA.csrfToken,
        },
        payload: {
          slotNumber: 1,
          schemaVersion: 2,
          contentVersion: '0.11.0-e11',
          payload: samplePayload(),
        },
      });
      assert.equal(badOrigin.statusCode, 403);
      assert.equal(
        ApiErrorResponseSchema.parse(badOrigin.json()).code,
        'ORIGIN_MISMATCH'
      );

      // Client-injected ownerId rejected by .strict()
      const injectedOwner = await app.inject({
        method: 'POST',
        url: '/api/v1/saves',
        headers: {
          cookie: playerA.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': playerA.csrfToken,
        },
        payload: {
          ownerId: '99999999-9999-4999-8999-999999999999',
          slotNumber: 1,
          schemaVersion: 2,
          contentVersion: '0.11.0-e11',
          payload: samplePayload(),
        },
      });
      assert.equal(injectedOwner.statusCode, 400);

      // Disallowed 3D mesh/engine property inside payload rejected by .strict()
      const enginePollution = await app.inject({
        method: 'POST',
        url: '/api/v1/saves',
        headers: {
          cookie: playerA.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': playerA.csrfToken,
        },
        payload: {
          slotNumber: 1,
          schemaVersion: 2,
          contentVersion: '0.11.0-e11',
          payload: {
            ...samplePayload(),
            babylonMeshBuffer: 'binary-engine-state',
          },
        },
      });
      assert.equal(enginePollution.statusCode, 400);
    } finally {
      await app.close();
      await db.close();
    }
  });

  it('enforces server-assigned ownerId, strict cross-account 404 isolation, idempotent writes, optimistic conflict resolution, and revision history', async () => {
    const { db, app } = await createE11TestServer();
    try {
      const playerA = await registerPlayer(app, 'explorador_alfa');
      const playerB = await registerPlayer(app, 'explorador_beta');

      // 1) Create save in slot 1 with idempotency key
      const createRes = await app.inject({
        method: 'POST',
        url: '/api/v1/saves',
        headers: {
          cookie: playerA.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': playerA.csrfToken,
          'x-idempotency-key': 'create-slot1-key-0001',
        },
        payload: {
          slotNumber: 1,
          schemaVersion: 2,
          contentVersion: '0.11.0-e11',
          payload: samplePayload('Mito', 'aldea_brisa'),
        },
      });
      assert.equal(createRes.statusCode, 201);
      const saveRev1 = SaveGameContractSchema.parse(createRes.json());
      assert.equal(saveRev1.ownerId, playerA.userId);
      assert.equal(saveRev1.revision, 1);
      assert.equal(saveRev1.slotNumber, 1);

      // 2) Idempotent replay of exact same create key returns 200 and same ID/revision
      const replayCreate = await app.inject({
        method: 'POST',
        url: '/api/v1/saves',
        headers: {
          cookie: playerA.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': playerA.csrfToken,
          'x-idempotency-key': 'create-slot1-key-0001',
        },
        payload: {
          slotNumber: 1,
          schemaVersion: 2,
          contentVersion: '0.11.0-e11',
          payload: samplePayload('Mito', 'aldea_brisa'),
        },
      });
      assert.equal(replayCreate.statusCode, 200);
      const replayedSave = SaveGameContractSchema.parse(replayCreate.json());
      assert.equal(replayedSave.id, saveRev1.id);
      assert.equal(replayedSave.revision, 1);

      // 3) Strict cross-account isolation: Player B sees empty list and 404 on every endpoint for Player A's save
      const listB = await app.inject({
        method: 'GET',
        url: '/api/v1/saves',
        headers: { cookie: playerB.cookieHeader },
      });
      assert.equal(listB.statusCode, 200);
      assert.equal(SaveListResponseSchema.parse(listB.json()).saves.length, 0);

      const getCross = await app.inject({
        method: 'GET',
        url: `/api/v1/saves/${saveRev1.id}`,
        headers: { cookie: playerB.cookieHeader },
      });
      assert.equal(getCross.statusCode, 404);

      const putCross = await app.inject({
        method: 'PUT',
        url: `/api/v1/saves/${saveRev1.id}`,
        headers: {
          cookie: playerB.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': playerB.csrfToken,
        },
        payload: {
          expectedRevision: 1,
          schemaVersion: 2,
          contentVersion: '0.11.0-e11',
          payload: samplePayload('Intruso', 'aldea_brisa'),
        },
      });
      assert.equal(putCross.statusCode, 404);

      const revsCross = await app.inject({
        method: 'GET',
        url: `/api/v1/saves/${saveRev1.id}/revisions`,
        headers: { cookie: playerB.cookieHeader },
      });
      assert.equal(revsCross.statusCode, 404);

      const delCross = await app.inject({
        method: 'DELETE',
        url: `/api/v1/saves/${saveRev1.id}`,
        headers: {
          cookie: playerB.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': playerB.csrfToken,
          'x-confirm-delete': 'true',
        },
      });
      assert.equal(delCross.statusCode, 404);

      // 4) Device 1 updates save from rev 1 -> rev 2
      const updateRev2 = await app.inject({
        method: 'PUT',
        url: `/api/v1/saves/${saveRev1.id}`,
        headers: {
          cookie: playerA.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': playerA.csrfToken,
        },
        payload: {
          expectedRevision: 1,
          schemaVersion: 2,
          contentVersion: '0.11.0-e11',
          payload: samplePayload('Mito', 'sendero_cristales'),
          idempotencyKey: 'update-rev2-key-0001',
        },
      });
      assert.equal(updateRev2.statusCode, 200);
      const saveRev2 = SaveGameContractSchema.parse(updateRev2.json());
      assert.equal(saveRev2.revision, 2);
      assert.equal(saveRev2.payload.regionId, 'sendero_cristales');

      // Idempotent PUT replay returns rev 2 without incrementing to rev 3
      const replayPut = await app.inject({
        method: 'PUT',
        url: `/api/v1/saves/${saveRev1.id}`,
        headers: {
          cookie: playerA.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': playerA.csrfToken,
        },
        payload: {
          expectedRevision: 1,
          schemaVersion: 2,
          contentVersion: '0.11.0-e11',
          payload: samplePayload('Mito', 'sendero_cristales'),
          idempotencyKey: 'update-rev2-key-0001',
        },
      });
      assert.equal(replayPut.statusCode, 200);
      assert.equal(SaveGameContractSchema.parse(replayPut.json()).revision, 2);

      // 5) Device 2 submits stale expectedRevision=1 -> 409 SAVE_CONFLICT with authoritative serverSave
      const conflictRes = await app.inject({
        method: 'PUT',
        url: `/api/v1/saves/${saveRev1.id}`,
        headers: {
          cookie: playerA.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': playerA.csrfToken,
        },
        payload: {
          expectedRevision: 1,
          schemaVersion: 2,
          contentVersion: '0.11.0-e11',
          payload: samplePayload('Mito', 'colinas_viento'),
          idempotencyKey: 'device2-stale-write-0002',
        },
      });
      assert.equal(conflictRes.statusCode, 409);
      const conflictBody = SaveConflictResponseSchema.parse(conflictRes.json());
      assert.equal(conflictBody.code, 'SAVE_CONFLICT');
      assert.equal(conflictBody.serverSave.revision, 2);
      assert.equal(conflictBody.serverSave.payload.regionId, 'sendero_cristales');

      // 6) Player resolves conflict explicitly by uploading against expectedRevision=2 -> rev 3
      const resolvedRes = await app.inject({
        method: 'PUT',
        url: `/api/v1/saves/${saveRev1.id}`,
        headers: {
          cookie: playerA.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': playerA.csrfToken,
        },
        payload: {
          expectedRevision: 2,
          schemaVersion: 2,
          contentVersion: '0.11.0-e11',
          payload: samplePayload('Mito', 'colinas_viento'),
          idempotencyKey: 'device2-resolved-write-0003',
        },
      });
      assert.equal(resolvedRes.statusCode, 200);
      const saveRev3 = SaveGameContractSchema.parse(resolvedRes.json());
      assert.equal(saveRev3.revision, 3);
      assert.equal(saveRev3.payload.regionId, 'colinas_viento');

      // 7) Revision history preserves all 3 snapshots without silent data loss
      const revisionsRes = await app.inject({
        method: 'GET',
        url: `/api/v1/saves/${saveRev1.id}/revisions`,
        headers: { cookie: playerA.cookieHeader },
      });
      assert.equal(revisionsRes.statusCode, 200);
      const revList = SaveRevisionsResponseSchema.parse(revisionsRes.json());
      assert.deepEqual(
        revList.revisions.map((r) => r.revision),
        [3, 2, 1]
      );
      assert.equal(revList.revisions[0]?.payload.regionId, 'colinas_viento');
      assert.equal(revList.revisions[1]?.payload.regionId, 'sendero_cristales');
      assert.equal(revList.revisions[2]?.payload.regionId, 'aldea_brisa');

      // 8) Deletion requires explicit X-Confirm-Delete: true header
      const unconfirmedDelete = await app.inject({
        method: 'DELETE',
        url: `/api/v1/saves/${saveRev1.id}`,
        headers: {
          cookie: playerA.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': playerA.csrfToken,
        },
      });
      assert.equal(unconfirmedDelete.statusCode, 400);
      assert.equal(
        ApiErrorResponseSchema.parse(unconfirmedDelete.json()).code,
        'CONFIRMATION_REQUIRED'
      );

      const confirmedDelete = await app.inject({
        method: 'DELETE',
        url: `/api/v1/saves/${saveRev1.id}`,
        headers: {
          cookie: playerA.cookieHeader,
          origin: 'http://localhost:3000',
          'x-csrf-token': playerA.csrfToken,
          'x-confirm-delete': 'true',
        },
      });
      assert.equal(confirmedDelete.statusCode, 200);

      const getAfterDelete = await app.inject({
        method: 'GET',
        url: `/api/v1/saves/${saveRev1.id}`,
        headers: { cookie: playerA.cookieHeader },
      });
      assert.equal(getAfterDelete.statusCode, 404);
    } finally {
      await app.close();
      await db.close();
    }
  });
});
