import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  ApiErrorResponseSchema,
  ApiMetaResponseSchema,
  GameEventContractSchema,
  HealthResponseSchema,
  SaveGameContractSchema,
} from '../../../packages/contracts/src/index';
import { buildApiServer } from './app';
import { parseApiConfig, requireDatabaseUrl } from './config';
import {
  createEmbeddedPostgresClient,
  createPgDatabaseClient,
  type DatabaseClient,
} from './db/client';
import { runMigrations, runSeeds } from './db/migrator';

const ROOT_DIR = process.cwd();
const MIGRATIONS_DIR = path.join(ROOT_DIR, 'db', 'migrations');
const SEEDS_DIR = path.join(ROOT_DIR, 'db', 'seeds');

async function createTestDatabase(): Promise<DatabaseClient> {
  if (process.env.DATABASE_URL) {
    return createPgDatabaseClient(process.env.DATABASE_URL);
  }
  return createEmbeddedPostgresClient();
}

describe('E09 Production guards (Linode PostgreSQL readiness & dev/prod separation)', () => {
  it('forbids embedded PGlite when NODE_ENV is production', async () => {
    await assert.rejects(
      createEmbeddedPostgresClient('production'),
      /strictly forbidden when NODE_ENV=production/
    );
  });

  it('rejects dev placeholder credentials and HTTP CORS in production, accepts Linode TLS config', () => {
    const validProdKey = 'a9f4c2e1b8d7063591f2a4c6e8b0d2f4a6c8e0b2d4f6a8c0';
    const devLeakConfig = parseApiConfig({
      NODE_ENV: 'production',
      CORS_ORIGIN: 'https://perceptron.example',
      AUTH_ENCRYPTION_KEY: validProdKey,
      DATABASE_URL:
        'postgres://perceptron_app:CHANGE_ME_LOCAL_DEV_ONLY@127.0.0.1:5432/perceptron_dev',
    });
    assert.throws(
      () => requireDatabaseUrl(devLeakConfig),
      /must not reuse development credentials/
    );

    const httpCorsConfig = parseApiConfig({
      NODE_ENV: 'production',
      CORS_ORIGIN: 'http://perceptron.example',
      AUTH_ENCRYPTION_KEY: validProdKey,
      DATABASE_URL: 'postgres://prod_user:strong_secret@10.0.0.12:5432/perceptron_prod',
    });
    assert.throws(() => requireDatabaseUrl(httpCorsConfig), /must use https:\/\//);

    const validLinodeConfig = parseApiConfig({
      NODE_ENV: 'production',
      CORS_ORIGIN: 'https://perceptron.example',
      DATABASE_URL: 'postgres://prod_user:strong_secret@10.0.0.12:5432/perceptron_prod',
      DATABASE_SSL: 'verify-full',
      DATABASE_POOL_MAX: '20',
      AUTH_ENCRYPTION_KEY: validProdKey,
    });
    assert.equal(validLinodeConfig.databaseSsl, 'verify-full');
    assert.equal(validLinodeConfig.databasePoolMax, 20);
    assert.equal(validLinodeConfig.cookieSecure, true);
    assert.equal(
      requireDatabaseUrl(validLinodeConfig),
      'postgres://prod_user:strong_secret@10.0.0.12:5432/perceptron_prod'
    );

    const missingKeyProdConfig = parseApiConfig({
      NODE_ENV: 'production',
      CORS_ORIGIN: 'https://perceptron.example',
      DATABASE_URL: 'postgres://prod_user:strong_secret@10.0.0.12:5432/perceptron_prod',
    });
    assert.throws(() => requireDatabaseUrl(missingKeyProdConfig), /AUTH_ENCRYPTION_KEY/);
  });
});

describe('E09 Shared Zod contracts (@perceptron/contracts)', () => {
  it('validates save game payloads and rejects >3 active agents', () => {
    const validSave = SaveGameContractSchema.safeParse({
      id: '11111111-1111-4111-8111-111111111111',
      ownerId: '22222222-2222-4222-8222-222222222222',
      slotNumber: 1,
      schemaVersion: 1,
      contentVersion: '0.9.0-e09',
      revision: 3,
      updatedAt: '2026-12-05T12:00:00.000Z',
      payload: {
        protagonistName: 'Mito',
        regionId: 'aldea_brisa',
        safePointId: 'faro_red_raiz',
        introCompleted: true,
        activeAgentIds: ['nimbo', 'pixel', 'vector'],
        storyFlags: { metNimbo: true },
      },
    });
    assert.equal(validSave.success, true);

    const tooManyAgents = SaveGameContractSchema.safeParse({
      id: '11111111-1111-4111-8111-111111111111',
      ownerId: '22222222-2222-4222-8222-222222222222',
      slotNumber: 1,
      schemaVersion: 1,
      contentVersion: '0.9.0-e09',
      revision: 3,
      updatedAt: '2026-12-05T12:00:00.000Z',
      payload: {
        protagonistName: 'Mito',
        regionId: 'aldea_brisa',
        safePointId: 'faro_red_raiz',
        introCompleted: true,
        activeAgentIds: ['nimbo', 'pixel', 'vector', 'crono'],
        storyFlags: {},
      },
    });
    assert.equal(tooManyAgents.success, false);
  });

  it('validates game event UUID and rejects unknown event types', () => {
    const okEvent = GameEventContractSchema.safeParse({
      uuid: '33333333-3333-4333-8333-333333333333',
      eventType: 'intro_completed',
      source: 'client-reported',
      schemaVersion: 1,
      gameVersion: '0.9.0-e09',
      locale: 'es',
      payload: { skipped: false, durationSec: 42 },
    });
    assert.equal(okEvent.success, true);

    const badEvent = GameEventContractSchema.safeParse({
      uuid: 'not-a-uuid',
      eventType: 'unknown_event',
      source: 'client-reported',
      schemaVersion: 1,
      gameVersion: '0.9.0-e09',
      locale: 'es',
      payload: {},
    });
    assert.equal(badEvent.success, false);
  });
});

describe('E09 PostgreSQL migrations, seeds, and relational constraints', () => {
  it('runs migrations and seeds idempotently and enforces PostgreSQL constraints', async () => {
    const db = await createTestDatabase();
    try {
      const firstRun = await runMigrations(db, MIGRATIONS_DIR);
      assert.equal(firstRun.applied.includes('001_initial_platform.sql'), true);
      assert.equal(firstRun.totalApplied >= 1, true);

      const secondRun = await runMigrations(db, MIGRATIONS_DIR);
      assert.equal(secondRun.applied.length, 0);
      assert.equal(secondRun.skipped.includes('001_initial_platform.sql'), true);

      const seedRun1 = await runSeeds(db, SEEDS_DIR);
      assert.equal(seedRun1.executed.includes('001_canonical_reference.sql'), true);
      const seedRun2 = await runSeeds(db, SEEDS_DIR);
      assert.equal(seedRun2.executed.length, 1);

      const agents = await db.query<{ id: string; slot_order: number }>(
        'SELECT id, slot_order FROM canonical_agents ORDER BY slot_order ASC'
      );
      assert.equal(agents.rows.length, 7);
      assert.deepEqual(
        agents.rows.map((r) => r.id),
        ['nimbo', 'pixel', 'vector', 'crono', 'lumo', 'nodo', 'prisma']
      );

      // Relational CHECK: reject invalid user role
      await assert.rejects(
        db.query(
          'INSERT INTO users (id, username_normalized, role) VALUES ($1, $2, $3)',
          ['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'mito_invalid', 'superadmin']
        )
      );

      // Insert valid user, then test save_games CHECK & UNIQUE constraints
      const userId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
      await db.query(
        'INSERT INTO users (id, username_normalized, role) VALUES ($1, $2, $3)',
        [userId, 'mito_test', 'player']
      );

      await assert.rejects(
        db.query(
          `INSERT INTO save_games (id, owner_id, slot_number, content_version, payload)
           VALUES ($1, $2, $3, $4, $5::jsonb)`,
          [
            'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
            userId,
            4,
            '0.9.0-e09',
            JSON.stringify({ protagonistName: 'Mito' }),
          ]
        )
      );

      await db.query(
        `INSERT INTO save_games (id, owner_id, slot_number, content_version, payload)
         VALUES ($1, $2, $3, $4, $5::jsonb)`,
        [
          'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
          userId,
          1,
          '0.9.0-e09',
          JSON.stringify({ protagonistName: 'Mito' }),
        ]
      );

      // Duplicate (owner_id, slot_number) must be rejected by UNIQUE constraint
      await assert.rejects(
        db.query(
          `INSERT INTO save_games (id, owner_id, slot_number, content_version, payload)
           VALUES ($1, $2, $3, $4, $5::jsonb)`,
          [
            'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
            userId,
            1,
            '0.9.0-e09',
            JSON.stringify({ protagonistName: 'Mito 2' }),
          ]
        )
      );

      // Event deduplication by UUID primary key
      const eventUuid = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
      await db.query(
        `INSERT INTO game_events (uuid, event_type, source, pseudo_player_id, schema_version, game_version, locale, payload)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)`,
        [
          eventUuid,
          'session_started',
          'server-verified',
          'pseudo-001',
          1,
          '0.9.0-e09',
          'es',
          JSON.stringify({}),
        ]
      );
      await assert.rejects(
        db.query(
          `INSERT INTO game_events (uuid, event_type, source, pseudo_player_id, schema_version, game_version, locale, payload)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)`,
          [
            eventUuid,
            'session_started',
            'server-verified',
            'pseudo-001',
            1,
            '0.9.0-e09',
            'es',
            JSON.stringify({}),
          ]
        )
      );
    } finally {
      await db.close();
    }
  });

  it('rejects tampered migration SQL via SHA-256 checksum validation', async () => {
    const db = await createEmbeddedPostgresClient();
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'perceptron-mig-'));
    try {
      const migFile = path.join(tmpDir, '001_sample.sql');
      fs.writeFileSync(
        migFile,
        'CREATE TABLE IF NOT EXISTS sample_t (id INT PRIMARY KEY);'
      );
      await runMigrations(db, tmpDir);

      fs.writeFileSync(
        migFile,
        'CREATE TABLE IF NOT EXISTS sample_t (id INT PRIMARY KEY, extra TEXT);'
      );
      await assert.rejects(runMigrations(db, tmpDir), /Migration checksum mismatch/);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
      await db.close();
    }
  });
});

describe('E09 Fastify HTTP API (/api/health, /api/v1/meta, security headers)', () => {
  it('serves /api/health, /api/v1/meta, strict CORS allowlist, and 404 contract', async () => {
    const db = await createEmbeddedPostgresClient();
    await runMigrations(db, MIGRATIONS_DIR);
    await runSeeds(db, SEEDS_DIR);

    const config = parseApiConfig({
      NODE_ENV: 'test',
      CORS_ORIGIN: 'http://localhost:3000',
      APP_VERSION: '0.9.0-e09',
    });
    const app = buildApiServer({ db, config, logger: false });

    try {
      const healthRes = await app.inject({
        method: 'GET',
        url: '/api/health',
        headers: { origin: 'http://localhost:3000' },
      });
      assert.equal(healthRes.statusCode, 200);
      assert.equal(healthRes.headers['x-content-type-options'], 'nosniff');
      assert.equal(healthRes.headers['x-frame-options'], 'DENY');
      assert.equal(healthRes.headers['referrer-policy'], 'no-referrer');
      assert.equal(
        healthRes.headers['access-control-allow-origin'],
        'http://localhost:3000'
      );

      const healthJson = HealthResponseSchema.parse(healthRes.json());
      assert.equal(healthJson.status, 'ok');
      assert.equal(healthJson.database.connected, true);
      assert.equal(healthJson.database.appliedMigrations, 8);

      // Untrusted origin must NOT receive Access-Control-Allow-Origin
      const evilCorsRes = await app.inject({
        method: 'GET',
        url: '/api/health',
        headers: { origin: 'https://untrusted.example' },
      });
      assert.equal(evilCorsRes.statusCode, 200);
      assert.equal(evilCorsRes.headers['access-control-allow-origin'], undefined);

      // Metadata endpoint returns 7 canonical Primaries
      const metaRes = await app.inject({
        method: 'GET',
        url: '/api/v1/meta',
      });
      assert.equal(metaRes.statusCode, 200);
      const metaJson = ApiMetaResponseSchema.parse(metaRes.json());
      assert.equal(metaJson.stage, 'E13');
      assert.equal(metaJson.territoriesCount, 5);
      assert.equal(metaJson.canonicalAgents.length, 7);
      assert.equal(metaJson.canonicalAgents[0]?.id, 'nimbo');
      assert.equal(metaJson.canonicalAgents[6]?.id, 'prisma');

      // Unknown route matches ApiErrorResponseSchema
      const notFoundRes = await app.inject({
        method: 'GET',
        url: '/api/v1/nonexistent',
      });
      assert.equal(notFoundRes.statusCode, 404);
      const errJson = ApiErrorResponseSchema.parse(notFoundRes.json());
      assert.equal(errJson.code, 'NOT_FOUND');
    } finally {
      await app.close();
      await db.close();
    }
  });

  it('returns 503 degraded health without leaking database connection secrets', async () => {
    const failingDb: DatabaseClient = {
      engine: 'pg',
      async query() {
        throw new Error(
          'connect ECONNREFUSED postgres://secret_user:top_secret_pw@127.0.0.1:5432/perceptron'
        );
      },
      async exec() {
        throw new Error('unavailable');
      },
      async transaction() {
        throw new Error('unavailable');
      },
      async close() {
        // noop
      },
    };

    const config = parseApiConfig({ NODE_ENV: 'test', APP_VERSION: '0.9.0-e09' });
    const app = buildApiServer({ db: failingDb, config, logger: false });

    try {
      const res = await app.inject({ method: 'GET', url: '/api/health' });
      assert.equal(res.statusCode, 503);
      assert.equal(res.body.includes('top_secret_pw'), false);
      assert.equal(res.body.includes('secret_user'), false);
      const body = HealthResponseSchema.parse(res.json());
      assert.equal(body.status, 'degraded');
      assert.equal(body.database.connected, false);
    } finally {
      await app.close();
    }
  });
});
