import Fastify, { type FastifyInstance } from 'fastify';
import fastifyCookie from '@fastify/cookie';
import fastifyRateLimit from '@fastify/rate-limit';
import {
  ApiErrorResponseSchema,
  ApiMetaResponseSchema,
  HealthResponseSchema,
  type CanonicalAgentContract,
} from '../../../packages/contracts/src/index';
import { registerAdminRoutes } from './admin/routes';
import type { GoogleCodeExchangeFn } from './auth/googleOAuth';
import { createUnconfiguredMailAdapter, type MailDeliveryAdapter } from './auth/mailer';
import { registerAuthRoutes } from './auth/routes';
import type { ApiConfig } from './config';
import type { DatabaseClient } from './db/client';
import { registerSaveRoutes } from './saves/routes';
import { registerTelemetryRoutes } from './telemetry/routes';

export interface BuildApiServerOptions {
  readonly db: DatabaseClient;
  readonly config: ApiConfig;
  readonly mailer?: MailDeliveryAdapter;
  readonly googleCodeExchange?: GoogleCodeExchangeFn;
  readonly logger?: boolean;
}

interface CanonicalAgentRow extends Record<string, unknown> {
  id: CanonicalAgentContract['id'];
  display_name: string;
  domain_key: string;
  initial_encounter_key: string;
  minigame_key: string;
  slot_order: number;
}

export function buildApiServer(options: BuildApiServerOptions): FastifyInstance {
  const {
    db,
    config,
    mailer = createUnconfiguredMailAdapter(),
    googleCodeExchange,
    logger = false,
  } = options;

  const app = Fastify({
    logger,
    trustProxy: config.nodeEnv === 'production' || config.appUrl.startsWith('https://'),
    bodyLimit: 64 * 1024,
  });

  app.register(fastifyCookie);
  app.register(fastifyRateLimit, {
    global: false,
    errorResponseBuilder(request, context) {
      return {
        statusCode: 429,
        code: 'RATE_LIMITED',
        message: `Too many requests. Retry after ${context.after}.`,
        requestId: request.id,
      };
    },
  });

  // Strict security headers and explicit CORS allowlist (never wildcard with credentials)
  app.addHook('onRequest', async (request, reply) => {
    const isOAuthCallback = request.url.startsWith('/auth/callback');
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('X-Frame-Options', 'DENY');
    reply.header('Referrer-Policy', 'no-referrer');
    reply.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    reply.header(
      'Cross-Origin-Opener-Policy',
      isOAuthCallback ? 'same-origin-allow-popups' : 'same-origin'
    );
    reply.header('Cross-Origin-Resource-Policy', 'same-origin');
    reply.header('Cache-Control', 'no-store');
    reply.header('Vary', 'Origin');

    const origin = request.headers.origin;
    if (typeof origin === 'string' && config.allowedOrigins.includes(origin)) {
      reply.header('Access-Control-Allow-Origin', origin);
      reply.header('Access-Control-Allow-Credentials', 'true');
      reply.header(
        'Access-Control-Allow-Methods',
        'GET, POST, PUT, PATCH, DELETE, OPTIONS'
      );
      reply.header(
        'Access-Control-Allow-Headers',
        'Content-Type, X-CSRF-Token, X-Confirm-Delete, X-Idempotency-Key'
      );
    }

    if (request.method === 'OPTIONS') {
      return reply.code(204).send();
    }
  });

  app.get('/api/health', async (_request, reply) => {
    const startedAt = performance.now();
    const engineLabel = db.engine === 'pg' ? 'postgresql' : 'pglite';
    const storageMode =
      db.storageMode ?? (db.engine === 'pg' ? 'remote-postgres' : 'in-memory');
    try {
      await db.query('SELECT 1 AS ok');
      const migrationResult = await db.query<{ count: number }>(
        'SELECT COUNT(*)::int AS count FROM schema_migrations'
      );
      const latencyMs = Number((performance.now() - startedAt).toFixed(2));
      const appliedMigrations = Number(migrationResult.rows[0]?.count ?? 0);

      const payload = HealthResponseSchema.parse({
        status: 'ok',
        service: 'perceptron-api',
        version: config.appVersion,
        timestampUtc: new Date().toISOString(),
        database: {
          connected: true,
          engine: engineLabel,
          storageMode,
          environment: config.nodeEnv,
          latencyMs,
          appliedMigrations,
        },
      });

      return reply.code(200).send(payload);
    } catch {
      // Never leak connection strings, credentials, or raw database errors in health output
      const degraded = HealthResponseSchema.parse({
        status: 'degraded',
        service: 'perceptron-api',
        version: config.appVersion,
        timestampUtc: new Date().toISOString(),
        database: {
          connected: false,
          engine: engineLabel,
          storageMode,
          environment: config.nodeEnv,
          latencyMs: null,
          appliedMigrations: 0,
        },
      });

      return reply.code(503).send(degraded);
    }
  });

  app.get('/api/v1/meta', async (request, reply) => {
    try {
      const result = await db.query<CanonicalAgentRow>(
        `SELECT id, display_name, domain_key, initial_encounter_key, minigame_key, slot_order
         FROM canonical_agents
         ORDER BY slot_order ASC`
      );

      const canonicalAgents: CanonicalAgentContract[] = result.rows.map((row) => ({
        id: row.id,
        displayName: row.display_name,
        domainKey: row.domain_key,
        initialEncounterKey: row.initial_encounter_key,
        minigameKey: row.minigame_key,
        slotOrder: Number(row.slot_order),
      }));

      if (canonicalAgents.length !== 7) {
        const errorBody = ApiErrorResponseSchema.parse({
          code: 'META_NOT_SEEDED',
          message:
            'Canonical reference metadata is not initialized. Run database migrations and seeds.',
          requestId: request.id,
        });
        return reply.code(503).send(errorBody);
      }

      const payload = ApiMetaResponseSchema.parse({
        service: 'perceptron-api',
        version: config.appVersion,
        stage: 'E13',
        supportedLocales: ['es', 'en', 'pt-BR', 'ja', 'hi'],
        territoriesCount: 5,
        maxActiveAgents: 3,
        maxAgentLevel: 30,
        canonicalAgents,
      });

      return reply.code(200).send(payload);
    } catch {
      const errorBody = ApiErrorResponseSchema.parse({
        code: 'META_UNAVAILABLE',
        message: 'Service metadata is temporarily unavailable.',
        requestId: request.id,
      });
      return reply.code(503).send(errorBody);
    }
  });

  app.register(async (scoped) => {
    registerAuthRoutes(scoped, { db, config, mailer, googleCodeExchange });
    registerSaveRoutes(scoped, { db, config });
    registerTelemetryRoutes(scoped, { db, config });
    registerAdminRoutes(scoped, { db, config });
  });

  app.setNotFoundHandler((request, reply) => {
    const errorBody = ApiErrorResponseSchema.parse({
      code: 'NOT_FOUND',
      message: 'Resource not found.',
      requestId: request.id,
    });
    return reply.code(404).send(errorBody);
  });

  app.setErrorHandler((error, request, reply) => {
    const statusCode =
      typeof error === 'object' &&
      error !== null &&
      'statusCode' in error &&
      typeof (error as { statusCode?: unknown }).statusCode === 'number'
        ? (error as { statusCode: number }).statusCode
        : 500;
    const code = statusCode === 429 ? 'RATE_LIMITED' : 'INTERNAL_ERROR';
    const message =
      statusCode === 429
        ? 'Too many requests. Please wait before trying again.'
        : 'An unexpected error occurred.';
    const errorBody = ApiErrorResponseSchema.parse({
      code,
      message,
      requestId: request.id,
    });
    return reply.code(statusCode).send(errorBody);
  });

  return app;
}
