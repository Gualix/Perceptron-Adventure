import type { FastifyReply, FastifyRequest } from 'fastify';
import { ApiErrorResponseSchema } from '../../../../packages/contracts/src/index';
import type { ApiConfig } from '../config';
import type { DatabaseClient } from '../db/client';
import { constantTimeEqual } from './crypto';
import { resolveActiveSession, type SessionContext } from './service';

export function sendError(
  reply: FastifyReply,
  request: FastifyRequest,
  statusCode: number,
  code: string,
  message: string
) {
  const body = ApiErrorResponseSchema.parse({
    code,
    message,
    requestId: request.id,
  });
  return reply.code(statusCode).send(body);
}

export function validateOriginHeader(
  request: FastifyRequest,
  config: ApiConfig
): boolean {
  const origin = request.headers.origin;
  if (typeof origin === 'string') {
    return config.allowedOrigins.includes(origin);
  }
  const referer = request.headers.referer;
  if (typeof referer === 'string') {
    try {
      const parsed = new URL(referer);
      return config.allowedOrigins.includes(parsed.origin);
    } catch {
      return false;
    }
  }
  // Non-browser test clients without Origin/Referer still pass CSRF token check
  return true;
}

export async function requireAuthenticatedSession(
  request: FastifyRequest,
  reply: FastifyReply,
  db: DatabaseClient,
  config: ApiConfig,
  requireCsrf: boolean
): Promise<SessionContext | null> {
  const rawCookie = request.cookies[config.sessionCookieName];
  const session = await resolveActiveSession(db, rawCookie);
  if (!session) {
    sendError(reply, request, 401, 'UNAUTHENTICATED', 'Authentication is required.');
    return null;
  }

  if (requireCsrf) {
    if (!validateOriginHeader(request, config)) {
      sendError(reply, request, 403, 'ORIGIN_MISMATCH', 'Request origin is not allowed.');
      return null;
    }
    const csrfHeader = request.headers['x-csrf-token'];
    if (
      typeof csrfHeader !== 'string' ||
      !constantTimeEqual(csrfHeader, session.csrfToken)
    ) {
      sendError(
        reply,
        request,
        403,
        'CSRF_INVALID',
        'Missing or invalid CSRF protection token.'
      );
      return null;
    }
  }

  return session;
}
