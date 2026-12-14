import assert from 'node:assert/strict';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import type { FastifyInstance } from 'fastify';
import { buildApiServer } from './app';
import { promoteAccountToAdmin } from './cli';
import { assertSafeProductionConfig, parseApiConfig } from './config';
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

  it('keeps HTTPS + Secure cookies mandatory in production by default, and allows explicit HTTP staging opt-in', () => {
    const strongKey = 'a'.repeat(40);
    const defaultProdHttp = parseApiConfig({
      NODE_ENV: 'production',
      CORS_ORIGIN: 'http://203.0.113.10:8080',
      COOKIE_SECURE: 'false',
      AUTH_ENCRYPTION_KEY: strongKey,
    });
    assert.throws(
      () => assertSafeProductionConfig(defaultProdHttp),
      /Production CORS_ORIGIN must use https:\/\//
    );

    const stagingHttp = parseApiConfig({
      NODE_ENV: 'production',
      CORS_ORIGIN: 'http://203.0.113.10:8080',
      COOKIE_SECURE: 'false',
      ALLOW_INSECURE_HTTP_STAGING: 'true',
      AUTH_ENCRYPTION_KEY: strongKey,
    });
    assert.equal(stagingHttp.allowInsecureHttpStaging, true);
    assert.equal(stagingHttp.cookieSecure, false);
    assert.doesNotThrow(() => assertSafeProductionConfig(stagingHttp));

    const stagingWeakKey = parseApiConfig({
      NODE_ENV: 'production',
      CORS_ORIGIN: 'http://203.0.113.10:8080',
      COOKIE_SECURE: 'false',
      ALLOW_INSECURE_HTTP_STAGING: 'true',
      AUTH_ENCRYPTION_KEY: 'CHANGE_ME_TOO_WEAK_SECRET_KEY_1234567890',
    });
    assert.throws(
      () => assertSafeProductionConfig(stagingWeakKey),
      /Production AUTH_ENCRYPTION_KEY must be a unique secret/
    );
  });

  it('promotes a registered player account to admin cleanly via promoteAccountToAdmin CLI helper', async () => {
    const registerRes = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      headers: {
        'content-type': 'application/json',
        origin: 'http://localhost:3000',
      },
      payload: JSON.stringify({
        username: 'LinodeOwner',
        password: 'StrongOwnerPassword!2026',
        recoveryEmail: 'owner@linode.example',
        locale: 'es',
      }),
    });
    assert.equal(registerRes.statusCode, 201);

    const promoted = await promoteAccountToAdmin(db, 'owner@linode.example');
    assert.equal(promoted.username, 'linodeowner');
    assert.equal(promoted.previousRole, 'player');
    assert.equal(promoted.role, 'admin');

    const promotedAgain = await promoteAccountToAdmin(db, 'LinodeOwner');
    assert.equal(promotedAgain.previousRole, 'admin');
    assert.equal(promotedAgain.role, 'admin');

    await assert.rejects(
      () => promoteAccountToAdmin(db, 'nonexistent_user_xyz'),
      /No account found matching/
    );
  });
});
