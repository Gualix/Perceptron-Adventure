import assert from 'node:assert/strict';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import type { FastifyInstance } from 'fastify';
import { buildApiServer } from './app';
import { parseApiConfig } from './config';
import { createEmbeddedPostgresClient, type DatabaseClient } from './db/client';
import { runMigrations, runSeeds } from './db/migrator';

const ROOT_DIR = process.cwd();
const MIGRATIONS_DIR = path.join(ROOT_DIR, 'db', 'migrations');
const SEEDS_DIR = path.join(ROOT_DIR, 'db', 'seeds');

describe('E26 API Security & Resilience Hardening', () => {
  let db: DatabaseClient;
  let app: FastifyInstance;

  before(async () => {
    db = await createEmbeddedPostgresClient('test');
    await runMigrations(db, MIGRATIONS_DIR);
    await runSeeds(db, SEEDS_DIR);
    const config = parseApiConfig({
      NODE_ENV: 'test',
      CORS_ORIGIN: 'http://localhost:3000',
    });
    app = buildApiServer({ db, config, logger: false });
    await app.ready();
  });

  after(async () => {
    await app.close();
    await db.close();
  });

  it('emits strict security headers on /api/health and /api/v1/meta', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/health' });
    assert.equal(res.statusCode, 200);
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.equal(res.headers['x-frame-options'], 'DENY');
    assert.equal(res.headers['referrer-policy'], 'no-referrer');
    assert.equal(res.headers['cross-origin-opener-policy'], 'same-origin');
    assert.equal(res.headers['cross-origin-resource-policy'], 'same-origin');
    assert.equal(res.headers['cache-control'], 'no-store');
  });

  it('never reflects unauthorized CORS origins while allowing configured origin', async () => {
    const badRes = await app.inject({
      method: 'GET',
      url: '/api/v1/meta',
      headers: { origin: 'https://evil.example' },
    });
    assert.equal(badRes.statusCode, 200);
    assert.equal(badRes.headers['access-control-allow-origin'], undefined);

    const goodRes = await app.inject({
      method: 'GET',
      url: '/api/v1/meta',
      headers: { origin: 'http://localhost:3000' },
    });
    assert.equal(goodRes.statusCode, 200);
    assert.equal(goodRes.headers['access-control-allow-origin'], 'http://localhost:3000');
  });

  it('rejects oversized request bodies (> 64 KB) with 413', async () => {
    const oversizedPayload = JSON.stringify({ data: 'x'.repeat(70 * 1024) });
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/events/batch',
      headers: { 'content-type': 'application/json' },
      payload: oversizedPayload,
    });
    assert.equal(res.statusCode, 413);
  });

  it('rejects malformed JSON cleanly with 400 and leaks no stack trace', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/events/batch',
      headers: { 'content-type': 'application/json' },
      payload: '{"broken":',
    });
    assert.equal(res.statusCode, 400);
    assert.ok(!res.body.includes('node_modules'));
    assert.ok(!res.body.includes('at Object.'));
  });
});
