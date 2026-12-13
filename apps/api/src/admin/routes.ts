import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import {
  AdminAccountMutationResponseSchema,
  AdminAccountsQuerySchema,
  AdminAccountsResponseSchema,
  AdminAuditLogsQuerySchema,
  AdminAuditLogsResponseSchema,
  AdminContentOverviewResponseSchema,
  AdminMetricsExportQuerySchema,
  AdminMetricsOverviewResponseSchema,
  AdminMetricsQuerySchema,
  AdminStaffRoleSchema,
  AdminUpdateAccountRoleRequestSchema,
  AdminUpdateAccountStatusRequestSchema,
  AdminUpsertNpcRequestSchema,
  AdminUpsertNpcResponseSchema,
  AdminUpsertSettingsRequestSchema,
  AdminUpsertSettingsResponseSchema,
  AdminUpsertWorldMapRequestSchema,
  AdminUpsertWorldMapResponseSchema,
  CustomNpcIdSchema,
  PublicNpcsResponseSchema,
  PublicWorldMapsResponseSchema,
  PublicWorldSettingsResponseSchema,
  WorldMapIdSchema,
  type AdminStaffRole,
} from '../../../../packages/contracts/src/index';
import { requireAuthenticatedSession, sendError } from '../auth/guard';
import type { SessionContext } from '../auth/service';
import type { ApiConfig } from '../config';
import type { DatabaseClient } from '../db/client';
import {
  AdminDomainError,
  getAdminContentOverview,
  getAdminMetricsOverview,
  queryAdminAccounts,
  queryAdminAuditLogs,
  serializeAdminMetricsExportCsv,
  updateAdminAccountRole,
  updateAdminAccountStatus,
  writeAdminAuditLog,
} from './service';
import {
  deleteWorldMapBlueprint,
  listWorldMapBlueprints,
  upsertWorldMapBlueprint,
} from './worldMaps';
import { deleteNpcDefinition, listNpcDefinitions, upsertNpcDefinition } from './npcs';
import { getGlobalWorldSettings, upsertGlobalWorldSettings } from './settings';

export interface RegisterAdminRoutesOptions {
  readonly db: DatabaseClient;
  readonly config: ApiConfig;
}

const UserIdParamSchema = z
  .object({
    userId: z.string().uuid(),
  })
  .strict();

interface VerifiedAdminSession {
  readonly session: SessionContext;
  readonly actorRole: AdminStaffRole;
}

async function requireAdminSession(
  request: FastifyRequest,
  reply: FastifyReply,
  db: DatabaseClient,
  config: ApiConfig,
  options: {
    readonly allowedRoles: readonly AdminStaffRole[];
    readonly requireCsrf: boolean;
  }
): Promise<VerifiedAdminSession | null> {
  const session = await requireAuthenticatedSession(
    request,
    reply,
    db,
    config,
    options.requireCsrf
  );
  if (!session) {
    return null;
  }

  const parsedRole = AdminStaffRoleSchema.safeParse(session.user.role);
  if (!parsedRole.success || !options.allowedRoles.includes(parsedRole.data)) {
    sendError(
      reply,
      request,
      403,
      'FORBIDDEN',
      'Your account role does not have permission to access this administrative resource.'
    );
    return null;
  }

  if (!session.user.mfaEnabled || !session.user.mfaVerified) {
    sendError(
      reply,
      request,
      403,
      'MFA_REQUIRED',
      'Verified TOTP MFA session is mandatory for all administrative endpoints.'
    );
    return null;
  }

  return {
    session,
    actorRole: parsedRole.data,
  };
}

export function registerAdminRoutes(
  app: FastifyInstance,
  options: RegisterAdminRoutesOptions
): void {
  const { db, config } = options;

  const adminRateLimit = {
    rateLimit: {
      max: config.adminRateLimitMax,
      timeWindow: '1 minute',
    },
  };

  app.get('/api/v1/admin/metrics', { config: adminRateLimit }, async (request, reply) => {
    const verified = await requireAdminSession(request, reply, db, config, {
      allowedRoles: ['analyst', 'support', 'editor', 'admin'],
      requireCsrf: false,
    });
    if (!verified) {
      return;
    }

    const parsed = AdminMetricsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return sendError(
        reply,
        request,
        400,
        'VALIDATION_ERROR',
        'Invalid administrative metrics query parameters.'
      );
    }

    const overview = await getAdminMetricsOverview(db, verified.actorRole, parsed.data);

    await writeAdminAuditLog(db, {
      actorUserId: verified.session.user.id,
      actorRole: verified.actorRole,
      action: 'admin_metrics_read',
      targetResource: 'daily_metrics',
      metadata: {
        from: parsed.data.from ?? null,
        to: parsed.data.to ?? null,
        locale: parsed.data.locale ?? null,
        gameVersion: parsed.data.gameVersion ?? null,
        source: parsed.data.source ?? null,
      },
    });

    return reply.code(200).send(AdminMetricsOverviewResponseSchema.parse(overview));
  });

  app.get(
    '/api/v1/admin/metrics/export',
    { config: adminRateLimit },
    async (request, reply) => {
      const verified = await requireAdminSession(request, reply, db, config, {
        allowedRoles: ['analyst', 'admin'],
        requireCsrf: false,
      });
      if (!verified) {
        return;
      }

      const parsed = AdminMetricsExportQuerySchema.safeParse(request.query ?? {});
      if (!parsed.success) {
        return sendError(
          reply,
          request,
          400,
          'VALIDATION_ERROR',
          'Invalid metrics export query parameters.'
        );
      }

      const { format, ...metricsFilters } = parsed.data;
      const overview = await getAdminMetricsOverview(
        db,
        verified.actorRole,
        metricsFilters
      );

      await writeAdminAuditLog(db, {
        actorUserId: verified.session.user.id,
        actorRole: verified.actorRole,
        action: 'admin_metrics_exported',
        targetResource: 'daily_metrics',
        metadata: {
          format,
          from: metricsFilters.from ?? null,
          to: metricsFilters.to ?? null,
          locale: metricsFilters.locale ?? null,
          gameVersion: metricsFilters.gameVersion ?? null,
          source: metricsFilters.source ?? null,
          rowCount: overview.dailyMetrics.length,
        },
      });

      if (format === 'json') {
        const jsonBody = JSON.stringify(overview, null, 2);
        return reply
          .code(200)
          .header('Content-Type', 'application/json; charset=utf-8')
          .header(
            'Content-Disposition',
            'attachment; filename="perceptron-admin-metrics.json"'
          )
          .send(jsonBody);
      }

      const csvBody = serializeAdminMetricsExportCsv(overview);
      return reply
        .code(200)
        .header('Content-Type', 'text/csv; charset=utf-8')
        .header(
          'Content-Disposition',
          'attachment; filename="perceptron-admin-metrics.csv"'
        )
        .send(csvBody);
    }
  );

  app.get(
    '/api/v1/admin/audit-logs',
    { config: adminRateLimit },
    async (request, reply) => {
      const verified = await requireAdminSession(request, reply, db, config, {
        allowedRoles: ['support', 'admin'],
        requireCsrf: false,
      });
      if (!verified) {
        return;
      }

      const parsed = AdminAuditLogsQuerySchema.safeParse(request.query ?? {});
      if (!parsed.success) {
        return sendError(
          reply,
          request,
          400,
          'VALIDATION_ERROR',
          'Invalid audit log query parameters.'
        );
      }

      const response = await queryAdminAuditLogs(db, parsed.data);

      await writeAdminAuditLog(db, {
        actorUserId: verified.session.user.id,
        actorRole: verified.actorRole,
        action: 'admin_audit_logs_read',
        targetResource: 'admin_audit_logs',
        metadata: {
          actionFilter: parsed.data.action ?? null,
          actorRoleFilter: parsed.data.actorRole ?? null,
          limit: parsed.data.limit,
          offset: parsed.data.offset,
        },
      });

      return reply.code(200).send(AdminAuditLogsResponseSchema.parse(response));
    }
  );

  app.get(
    '/api/v1/admin/accounts',
    { config: adminRateLimit },
    async (request, reply) => {
      const verified = await requireAdminSession(request, reply, db, config, {
        allowedRoles: ['support', 'admin'],
        requireCsrf: false,
      });
      if (!verified) {
        return;
      }

      const parsed = AdminAccountsQuerySchema.safeParse(request.query ?? {});
      if (!parsed.success) {
        return sendError(
          reply,
          request,
          400,
          'VALIDATION_ERROR',
          'Invalid account lookup query parameters.'
        );
      }

      const response = await queryAdminAccounts(db, parsed.data);

      await writeAdminAuditLog(db, {
        actorUserId: verified.session.user.id,
        actorRole: verified.actorRole,
        action: 'admin_accounts_listed',
        targetResource: 'users',
        metadata: {
          hasSearch: Boolean(parsed.data.search && parsed.data.search.length > 0),
          roleFilter: parsed.data.role ?? null,
          limit: parsed.data.limit,
          offset: parsed.data.offset,
          returnedCount: response.accounts.length,
        },
      });

      return reply.code(200).send(AdminAccountsResponseSchema.parse(response));
    }
  );

  app.patch(
    '/api/v1/admin/accounts/:userId/role',
    { config: adminRateLimit },
    async (request, reply) => {
      const verified = await requireAdminSession(request, reply, db, config, {
        allowedRoles: ['admin'],
        requireCsrf: true,
      });
      if (!verified) {
        return;
      }

      const parsedParams = UserIdParamSchema.safeParse(request.params);
      if (!parsedParams.success) {
        return sendError(
          reply,
          request,
          400,
          'VALIDATION_ERROR',
          'Invalid target user identifier.'
        );
      }

      const parsedBody = AdminUpdateAccountRoleRequestSchema.safeParse(request.body);
      if (!parsedBody.success) {
        return sendError(
          reply,
          request,
          400,
          'VALIDATION_ERROR',
          'Role update requires a valid role and an audit reason (8-200 characters).'
        );
      }

      try {
        const result = await updateAdminAccountRole(db, {
          actorUserId: verified.session.user.id,
          actorRole: verified.actorRole,
          targetUserId: parsedParams.data.userId,
          nextRole: parsedBody.data.role,
          reason: parsedBody.data.reason,
        });
        return reply.code(200).send(AdminAccountMutationResponseSchema.parse(result));
      } catch (error) {
        if (error instanceof AdminDomainError) {
          return sendError(reply, request, error.statusCode, error.code, error.message);
        }
        throw error;
      }
    }
  );

  app.patch(
    '/api/v1/admin/accounts/:userId/status',
    { config: adminRateLimit },
    async (request, reply) => {
      const verified = await requireAdminSession(request, reply, db, config, {
        allowedRoles: ['support', 'admin'],
        requireCsrf: true,
      });
      if (!verified) {
        return;
      }

      const parsedParams = UserIdParamSchema.safeParse(request.params);
      if (!parsedParams.success) {
        return sendError(
          reply,
          request,
          400,
          'VALIDATION_ERROR',
          'Invalid target user identifier.'
        );
      }

      const parsedBody = AdminUpdateAccountStatusRequestSchema.safeParse(request.body);
      if (!parsedBody.success) {
        return sendError(
          reply,
          request,
          400,
          'VALIDATION_ERROR',
          'Account status update requires a boolean isActive value and an audit reason (8-200 characters).'
        );
      }

      try {
        const result = await updateAdminAccountStatus(db, {
          actorUserId: verified.session.user.id,
          actorRole: verified.actorRole,
          targetUserId: parsedParams.data.userId,
          isActive: parsedBody.data.isActive,
          reason: parsedBody.data.reason,
        });
        return reply.code(200).send(AdminAccountMutationResponseSchema.parse(result));
      } catch (error) {
        if (error instanceof AdminDomainError) {
          return sendError(reply, request, error.statusCode, error.code, error.message);
        }
        throw error;
      }
    }
  );

  app.get(
    '/api/v1/admin/content/overview',
    { config: adminRateLimit },
    async (request, reply) => {
      const verified = await requireAdminSession(request, reply, db, config, {
        allowedRoles: ['editor', 'admin'],
        requireCsrf: false,
      });
      if (!verified) {
        return;
      }

      const overview = await getAdminContentOverview(db);

      await writeAdminAuditLog(db, {
        actorUserId: verified.session.user.id,
        actorRole: verified.actorRole,
        action: 'admin_content_overview_read',
        targetResource: 'canonical_agents',
        metadata: {
          canonicalAgentCount: overview.canonicalAgents.length,
          contentVersionCount: overview.contentVersions.length,
        },
      });

      return reply.code(200).send(AdminContentOverviewResponseSchema.parse(overview));
    }
  );

  // Public read-only endpoint so all players load Admin-published map blueprints
  app.get('/api/v1/world-maps', { config: adminRateLimit }, async (_request, reply) => {
    const maps = await listWorldMapBlueprints(db);
    return reply.code(200).send(
      PublicWorldMapsResponseSchema.parse({
        generatedAtUtc: new Date().toISOString(),
        maps,
      })
    );
  });

  app.get(
    '/api/v1/admin/world-maps',
    { config: adminRateLimit },
    async (request, reply) => {
      const verified = await requireAdminSession(request, reply, db, config, {
        allowedRoles: ['editor', 'admin'],
        requireCsrf: false,
      });
      if (!verified) {
        return;
      }
      const maps = await listWorldMapBlueprints(db);
      return reply.code(200).send(
        PublicWorldMapsResponseSchema.parse({
          generatedAtUtc: new Date().toISOString(),
          maps,
        })
      );
    }
  );

  const MapIdParamSchema = z.object({ mapId: WorldMapIdSchema }).strict();

  app.put(
    '/api/v1/admin/world-maps/:mapId',
    { config: adminRateLimit },
    async (request, reply) => {
      const verified = await requireAdminSession(request, reply, db, config, {
        allowedRoles: ['editor', 'admin'],
        requireCsrf: true,
      });
      if (!verified) {
        return;
      }

      const parsedParams = MapIdParamSchema.safeParse(request.params);
      if (!parsedParams.success) {
        return sendError(
          reply,
          request,
          400,
          'VALIDATION_ERROR',
          'Invalid world map identifier.'
        );
      }

      const parsedBody = AdminUpsertWorldMapRequestSchema.safeParse(request.body);
      if (!parsedBody.success) {
        return sendError(
          reply,
          request,
          400,
          'VALIDATION_ERROR',
          'Invalid world map blueprint payload.'
        );
      }

      const record = await upsertWorldMapBlueprint(db, {
        mapId: parsedParams.data.mapId,
        blueprint: parsedBody.data.blueprint,
        actorUserId: verified.session.user.id,
        actorRole: verified.actorRole,
        reason: parsedBody.data.reason,
      });

      return reply.code(200).send(
        AdminUpsertWorldMapResponseSchema.parse({
          ok: true,
          record,
        })
      );
    }
  );

  app.delete(
    '/api/v1/admin/world-maps/:mapId',
    { config: adminRateLimit },
    async (request, reply) => {
      const verified = await requireAdminSession(request, reply, db, config, {
        allowedRoles: ['editor', 'admin'],
        requireCsrf: true,
      });
      if (!verified) {
        return;
      }

      const parsedParams = MapIdParamSchema.safeParse(request.params);
      if (!parsedParams.success) {
        return sendError(
          reply,
          request,
          400,
          'VALIDATION_ERROR',
          'Invalid world map identifier.'
        );
      }

      const deleted = await deleteWorldMapBlueprint(db, {
        mapId: parsedParams.data.mapId,
        actorUserId: verified.session.user.id,
        actorRole: verified.actorRole,
      });

      return reply.code(200).send({ ok: true, deleted });
    }
  );

  // Public read-only endpoint so all players hydrate Admin-created & modified NPCs
  app.get('/api/v1/npcs', { config: adminRateLimit }, async (_request, reply) => {
    const npcs = await listNpcDefinitions(db);
    return reply.code(200).send(
      PublicNpcsResponseSchema.parse({
        generatedAtUtc: new Date().toISOString(),
        npcs,
      })
    );
  });

  app.get('/api/v1/admin/npcs', { config: adminRateLimit }, async (request, reply) => {
    const verified = await requireAdminSession(request, reply, db, config, {
      allowedRoles: ['editor', 'admin'],
      requireCsrf: false,
    });
    if (!verified) {
      return;
    }
    const npcs = await listNpcDefinitions(db);
    return reply.code(200).send(
      PublicNpcsResponseSchema.parse({
        generatedAtUtc: new Date().toISOString(),
        npcs,
      })
    );
  });

  const NpcIdParamSchema = z.object({ npcId: CustomNpcIdSchema }).strict();

  app.put(
    '/api/v1/admin/npcs/:npcId',
    { config: adminRateLimit },
    async (request, reply) => {
      const verified = await requireAdminSession(request, reply, db, config, {
        allowedRoles: ['editor', 'admin'],
        requireCsrf: true,
      });
      if (!verified) {
        return;
      }

      const parsedParams = NpcIdParamSchema.safeParse(request.params);
      if (!parsedParams.success) {
        return sendError(
          reply,
          request,
          400,
          'VALIDATION_ERROR',
          'Invalid NPC identifier.'
        );
      }

      const parsedBody = AdminUpsertNpcRequestSchema.safeParse(request.body);
      if (!parsedBody.success) {
        return sendError(
          reply,
          request,
          400,
          'VALIDATION_ERROR',
          'Invalid NPC definition payload.'
        );
      }

      const record = await upsertNpcDefinition(db, {
        npcId: parsedParams.data.npcId,
        definition: parsedBody.data.definition,
        actorUserId: verified.session.user.id,
        actorRole: verified.actorRole,
        reason: parsedBody.data.reason,
      });

      return reply.code(200).send(
        AdminUpsertNpcResponseSchema.parse({
          ok: true,
          record,
        })
      );
    }
  );

  app.delete(
    '/api/v1/admin/npcs/:npcId',
    { config: adminRateLimit },
    async (request, reply) => {
      const verified = await requireAdminSession(request, reply, db, config, {
        allowedRoles: ['editor', 'admin'],
        requireCsrf: true,
      });
      if (!verified) {
        return;
      }

      const parsedParams = NpcIdParamSchema.safeParse(request.params);
      if (!parsedParams.success) {
        return sendError(
          reply,
          request,
          400,
          'VALIDATION_ERROR',
          'Invalid NPC identifier.'
        );
      }

      const deleted = await deleteNpcDefinition(db, {
        npcId: parsedParams.data.npcId,
        actorUserId: verified.session.user.id,
        actorRole: verified.actorRole,
      });

      return reply.code(200).send({ ok: true, deleted });
    }
  );

  // Public read-only endpoint for global world settings
  app.get(
    '/api/v1/world-settings',
    { config: adminRateLimit },
    async (_request, reply) => {
      const settings = await getGlobalWorldSettings(db);
      return reply.code(200).send(
        PublicWorldSettingsResponseSchema.parse({
          generatedAtUtc: new Date().toISOString(),
          settings,
        })
      );
    }
  );

  app.get(
    '/api/v1/admin/settings',
    { config: adminRateLimit },
    async (request, reply) => {
      const verified = await requireAdminSession(request, reply, db, config, {
        allowedRoles: ['editor', 'admin'],
        requireCsrf: false,
      });
      if (!verified) {
        return;
      }
      const settings = await getGlobalWorldSettings(db);
      return reply.code(200).send(
        PublicWorldSettingsResponseSchema.parse({
          generatedAtUtc: new Date().toISOString(),
          settings,
        })
      );
    }
  );

  app.put(
    '/api/v1/admin/settings',
    { config: adminRateLimit },
    async (request, reply) => {
      const verified = await requireAdminSession(request, reply, db, config, {
        allowedRoles: ['editor', 'admin'],
        requireCsrf: true,
      });
      if (!verified) {
        return;
      }

      const parsedBody = AdminUpsertSettingsRequestSchema.safeParse(request.body);
      if (!parsedBody.success) {
        return sendError(
          reply,
          request,
          400,
          'VALIDATION_ERROR',
          'Invalid administrative settings payload.'
        );
      }

      const record = await upsertGlobalWorldSettings(db, {
        settings: parsedBody.data.settings,
        actorUserId: verified.session.user.id,
        actorRole: verified.actorRole,
        reason: parsedBody.data.reason,
      });

      return reply.code(200).send(
        AdminUpsertSettingsResponseSchema.parse({
          ok: true,
          record,
        })
      );
    }
  );
}
