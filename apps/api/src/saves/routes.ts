import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  CreateSaveRequestSchema,
  GenericActionResponseSchema,
  SaveConflictResponseSchema,
  SaveGameContractSchema,
  SaveListResponseSchema,
  SaveRevisionsResponseSchema,
  UpdateSaveRequestSchema,
} from '../../../../packages/contracts/src/index';
import { requireAuthenticatedSession, sendError } from '../auth/guard';
import type { ApiConfig } from '../config';
import type { DatabaseClient } from '../db/client';
import {
  SaveConflictError,
  SaveNotFoundError,
  createUserSave,
  deleteUserSave,
  getUserSaveById,
  listSaveRevisions,
  listUserSaves,
  updateUserSave,
} from './service';
import {
  deterministicServerEventUuid,
  recordServerVerifiedEvent,
} from '../telemetry/service';

export interface RegisterSaveRoutesOptions {
  readonly db: DatabaseClient;
  readonly config: ApiConfig;
}

const SaveIdParamsSchema = z.object({
  id: z.string().uuid(),
});

function mergeHeaderIdempotencyKey(
  rawBody: unknown,
  headerValue: string | string[] | undefined
): unknown {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return rawBody;
  }
  const bodyObj = rawBody as Record<string, unknown>;
  if (
    bodyObj.idempotencyKey === undefined &&
    typeof headerValue === 'string' &&
    headerValue.trim().length > 0
  ) {
    return {
      ...bodyObj,
      idempotencyKey: headerValue.trim(),
    };
  }
  return rawBody;
}

export function registerSaveRoutes(
  app: FastifyInstance,
  options: RegisterSaveRoutesOptions
): void {
  const { db, config } = options;

  app.get('/api/v1/saves', async (request, reply) => {
    const session = await requireAuthenticatedSession(request, reply, db, config, false);
    if (!session) {
      return;
    }

    const saves = await listUserSaves(db, session.user.id);
    const body = SaveListResponseSchema.parse({ saves });
    return reply.code(200).send(body);
  });

  app.post('/api/v1/saves', async (request, reply) => {
    const session = await requireAuthenticatedSession(request, reply, db, config, true);
    if (!session) {
      return;
    }

    const candidateBody = mergeHeaderIdempotencyKey(
      request.body,
      request.headers['x-idempotency-key']
    );
    const parsed = CreateSaveRequestSchema.safeParse(candidateBody);
    if (!parsed.success) {
      return sendError(
        reply,
        request,
        400,
        'VALIDATION_ERROR',
        'Invalid save creation payload.'
      );
    }

    try {
      const { save, created } = await createUserSave(db, session.user.id, parsed.data);
      await recordServerVerifiedEvent(db, {
        uuid: deterministicServerEventUuid(`save_synced:${save.id}:${save.revision}`),
        userId: session.user.id,
        eventType: 'save_synced',
        locale: session.user.profile.locale,
        gameVersion: save.contentVersion,
        sessionId: session.sessionId,
        payload: {
          slotNumber: save.slotNumber,
          revision: save.revision,
          schemaVersion: save.schemaVersion,
        },
      });
      const body = SaveGameContractSchema.parse(save);
      return reply.code(created ? 201 : 200).send(body);
    } catch (error: unknown) {
      if (error instanceof SaveConflictError) {
        const conflictBody = SaveConflictResponseSchema.parse({
          code: 'SAVE_CONFLICT',
          message: error.message,
          requestId: request.id,
          serverSave: error.serverSave,
        });
        return reply.code(409).send(conflictBody);
      }
      throw error;
    }
  });

  app.get('/api/v1/saves/:id', async (request, reply) => {
    const session = await requireAuthenticatedSession(request, reply, db, config, false);
    if (!session) {
      return;
    }

    const params = SaveIdParamsSchema.safeParse(request.params);
    if (!params.success) {
      return sendError(
        reply,
        request,
        400,
        'VALIDATION_ERROR',
        'Invalid save identifier.'
      );
    }

    const save = await getUserSaveById(db, session.user.id, params.data.id);
    if (!save) {
      // Never leak whether a save ID belongs to another account
      return sendError(reply, request, 404, 'SAVE_NOT_FOUND', 'Save game not found.');
    }

    return reply.code(200).send(SaveGameContractSchema.parse(save));
  });

  app.put('/api/v1/saves/:id', async (request, reply) => {
    const session = await requireAuthenticatedSession(request, reply, db, config, true);
    if (!session) {
      return;
    }

    const params = SaveIdParamsSchema.safeParse(request.params);
    if (!params.success) {
      return sendError(
        reply,
        request,
        400,
        'VALIDATION_ERROR',
        'Invalid save identifier.'
      );
    }

    const candidateBody = mergeHeaderIdempotencyKey(
      request.body,
      request.headers['x-idempotency-key']
    );
    const parsed = UpdateSaveRequestSchema.safeParse(candidateBody);
    if (!parsed.success) {
      return sendError(
        reply,
        request,
        400,
        'VALIDATION_ERROR',
        'Invalid save update payload.'
      );
    }

    try {
      const { save } = await updateUserSave(
        db,
        session.user.id,
        params.data.id,
        parsed.data
      );
      await recordServerVerifiedEvent(db, {
        uuid: deterministicServerEventUuid(`save_synced:${save.id}:${save.revision}`),
        userId: session.user.id,
        eventType: 'save_synced',
        locale: session.user.profile.locale,
        gameVersion: save.contentVersion,
        sessionId: session.sessionId,
        payload: {
          slotNumber: save.slotNumber,
          revision: save.revision,
          schemaVersion: save.schemaVersion,
        },
      });
      return reply.code(200).send(SaveGameContractSchema.parse(save));
    } catch (error: unknown) {
      if (error instanceof SaveNotFoundError) {
        return sendError(reply, request, 404, 'SAVE_NOT_FOUND', 'Save game not found.');
      }
      if (error instanceof SaveConflictError) {
        const conflictBody = SaveConflictResponseSchema.parse({
          code: 'SAVE_CONFLICT',
          message: error.message,
          requestId: request.id,
          serverSave: error.serverSave,
        });
        return reply.code(409).send(conflictBody);
      }
      throw error;
    }
  });

  app.delete('/api/v1/saves/:id', async (request, reply) => {
    const session = await requireAuthenticatedSession(request, reply, db, config, true);
    if (!session) {
      return;
    }

    const confirmHeader = request.headers['x-confirm-delete'];
    if (confirmHeader !== 'true') {
      return sendError(
        reply,
        request,
        400,
        'CONFIRMATION_REQUIRED',
        'Explicit deletion confirmation header (X-Confirm-Delete: true) is required.'
      );
    }

    const params = SaveIdParamsSchema.safeParse(request.params);
    if (!params.success) {
      return sendError(
        reply,
        request,
        400,
        'VALIDATION_ERROR',
        'Invalid save identifier.'
      );
    }

    const deleted = await deleteUserSave(db, session.user.id, params.data.id);
    if (!deleted) {
      return sendError(reply, request, 404, 'SAVE_NOT_FOUND', 'Save game not found.');
    }

    const body = GenericActionResponseSchema.parse({
      ok: true,
      message: 'Save game deleted.',
    });
    return reply.code(200).send(body);
  });

  app.get('/api/v1/saves/:id/revisions', async (request, reply) => {
    const session = await requireAuthenticatedSession(request, reply, db, config, false);
    if (!session) {
      return;
    }

    const params = SaveIdParamsSchema.safeParse(request.params);
    if (!params.success) {
      return sendError(
        reply,
        request,
        400,
        'VALIDATION_ERROR',
        'Invalid save identifier.'
      );
    }

    const revisions = await listSaveRevisions(db, session.user.id, params.data.id);
    if (!revisions) {
      return sendError(reply, request, 404, 'SAVE_NOT_FOUND', 'Save game not found.');
    }

    const body = SaveRevisionsResponseSchema.parse({
      saveId: params.data.id,
      revisions,
    });
    return reply.code(200).send(body);
  });
}
