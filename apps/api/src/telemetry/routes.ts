import crypto from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import {
  EventBatchRequestSchema,
  EventBatchResponseSchema,
  TelemetryDailyQuerySchema,
  TelemetryDailyResponseSchema,
  type UserRole,
} from '../../../../packages/contracts/src/index';
import { requireAuthenticatedSession, sendError } from '../auth/guard';
import type { ApiConfig } from '../config';
import type { DatabaseClient } from '../db/client';
import { ingestClientEventBatch, queryDailyMetrics } from './service';

export interface RegisterTelemetryRoutesOptions {
  readonly db: DatabaseClient;
  readonly config: ApiConfig;
}

const TELEMETRY_READ_ROLES: ReadonlySet<UserRole> = new Set<UserRole>([
  'analyst',
  'admin',
]);

export function registerTelemetryRoutes(
  app: FastifyInstance,
  options: RegisterTelemetryRoutesOptions
): void {
  const { db, config } = options;

  const telemetryRateLimit = {
    rateLimit: {
      max: config.telemetryRateLimitMax,
      timeWindow: '1 minute',
    },
  };

  app.post(
    '/api/v1/events/batch',
    { config: telemetryRateLimit },
    async (request, reply) => {
      const session = await requireAuthenticatedSession(request, reply, db, config, true);
      if (!session) {
        return;
      }

      const parsed = EventBatchRequestSchema.safeParse(request.body);
      if (!parsed.success) {
        return sendError(
          reply,
          request,
          400,
          'VALIDATION_ERROR',
          'Invalid telemetry batch payload, missing explicit consent, or disallowed event fields.'
        );
      }

      const result = await ingestClientEventBatch(
        db,
        session.user.id,
        parsed.data.events
      );
      const body = EventBatchResponseSchema.parse(result);
      return reply.code(202).send(body);
    }
  );

  app.get('/api/v1/telemetry/daily', async (request, reply) => {
    const session = await requireAuthenticatedSession(request, reply, db, config, false);
    if (!session) {
      return;
    }

    if (!TELEMETRY_READ_ROLES.has(session.user.role)) {
      return sendError(
        reply,
        request,
        403,
        'FORBIDDEN',
        'Analyst or administrator role is required to read aggregated telemetry.'
      );
    }

    if (!session.user.mfaEnabled || !session.user.mfaVerified) {
      return sendError(
        reply,
        request,
        403,
        'MFA_REQUIRED',
        'Verified TOTP MFA session is mandatory to read aggregated telemetry.'
      );
    }

    const parsed = TelemetryDailyQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return sendError(
        reply,
        request,
        400,
        'VALIDATION_ERROR',
        'Invalid daily telemetry query parameters.'
      );
    }

    const response = await queryDailyMetrics(db, parsed.data);

    await db.query(
      `INSERT INTO admin_audit_logs (id, actor_user_id, actor_role, action, target_resource, metadata)
       VALUES ($1, $2, $3, 'telemetry_daily_read', 'daily_metrics', $4::jsonb)`,
      [
        crypto.randomUUID(),
        session.user.id,
        session.user.role,
        JSON.stringify({
          from: parsed.data.from ?? null,
          to: parsed.data.to ?? null,
          locale: parsed.data.locale ?? null,
          gameVersion: parsed.data.gameVersion ?? null,
          source: parsed.data.source ?? null,
        }),
      ]
    );

    return reply.code(200).send(TelemetryDailyResponseSchema.parse(response));
  });
}
