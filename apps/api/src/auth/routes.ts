import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  AdminGuardResponseSchema,
  AuthCapabilitiesResponseSchema,
  AuthSessionResponseSchema,
  EmailVerifyConfirmSchema,
  GenericActionResponseSchema,
  GoogleAuthUrlResponseSchema,
  LoginRequestSchema,
  MfaSetupResponseSchema,
  MfaVerifyRequestSchema,
  PlayerSettingsResponseSchema,
  RecoveryConfirmSchema,
  RecoveryRequestSchema,
  RegisterRequestSchema,
  UpdatePlayerSettingsRequestSchema,
  UpdateProfileRequestSchema,
} from '../../../../packages/contracts/src/index';
import { getGlobalWorldSettings } from '../admin/settings';
import type { ApiConfig } from '../config';
import type { DatabaseClient } from '../db/client';
import {
  deterministicServerEventUuid,
  recordServerVerifiedEvent,
} from '../telemetry/service';
import {
  consumeGoogleOAuthState,
  createGoogleOAuthRequest,
  exchangeGoogleAuthorizationCode,
  isGoogleOAuthConfigured,
  OAUTH_NONCE_COOKIE_NAME,
  renderOAuthCallbackHtml,
  type GoogleCodeExchangeFn,
} from './googleOAuth';
import { requireAuthenticatedSession, sendError, validateOriginHeader } from './guard';
import type { MailDeliveryAdapter } from './mailer';
import {
  ADMIN_ROLES,
  AuthDomainError,
  authenticateOrRegisterWithGoogle,
  authenticateWithPassword,
  confirmEmailVerification,
  confirmPasswordRecovery,
  createUserSession,
  getPlayerSettings,
  registerPlayerAccount,
  requestEmailVerification,
  requestPasswordRecovery,
  resolveActiveSession,
  revokeSessionById,
  setupTotpMfa,
  updateOwnProfile,
  updatePlayerSettings,
  verifyTotpMfaAndElevateSession,
} from './service';

export interface RegisterAuthRoutesOptions {
  readonly db: DatabaseClient;
  readonly config: ApiConfig;
  readonly mailer: MailDeliveryAdapter;
  readonly googleCodeExchange?: GoogleCodeExchangeFn;
}

function setSessionCookie(
  reply: FastifyReply,
  config: ApiConfig,
  sessionToken: string,
  expiresAt: Date
): void {
  reply.setCookie(config.sessionCookieName, sessionToken, {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: config.cookieSameSite,
    path: '/',
    expires: expiresAt,
  });
}

function clearSessionCookie(reply: FastifyReply, config: ApiConfig): void {
  reply.clearCookie(config.sessionCookieName, {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: config.cookieSameSite,
    path: '/',
  });
}

export function registerAuthRoutes(
  app: FastifyInstance,
  options: RegisterAuthRoutesOptions
): void {
  const {
    db,
    config,
    mailer,
    googleCodeExchange = (params) => exchangeGoogleAuthorizationCode(params),
  } = options;

  const authRateLimit = {
    rateLimit: {
      max: config.authRateLimitMax,
      timeWindow: '1 minute',
    },
  };

  app.post('/api/v1/auth/register', { config: authRateLimit }, async (request, reply) => {
    if (!validateOriginHeader(request, config)) {
      return sendError(reply, request, 403, 'ORIGIN_MISMATCH', 'Origin not allowed.');
    }

    const worldSettings = await getGlobalWorldSettings(db);
    if (!worldSettings.value.allowNewRegistrations) {
      return sendError(
        reply,
        request,
        403,
        'REGISTRATIONS_PAUSED',
        'New account registrations are temporarily paused by the administrator.'
      );
    }

    const parsed = RegisterRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return sendError(
        reply,
        request,
        400,
        'VALIDATION_ERROR',
        'Invalid registration payload.'
      );
    }

    try {
      const { userId } = await registerPlayerAccount(db, parsed.data);
      const createdSession = await createUserSession(db, {
        userId,
        ttlHours: config.sessionTtlHours,
        userAgent: request.headers['user-agent'],
      });
      const resolved = await resolveActiveSession(db, createdSession.sessionToken);
      if (!resolved) {
        return sendError(
          reply,
          request,
          500,
          'SESSION_ERROR',
          'Failed to initialize session.'
        );
      }

      await recordServerVerifiedEvent(db, {
        uuid: deterministicServerEventUuid(`session_started:${resolved.sessionId}`),
        userId: resolved.user.id,
        eventType: 'session_started',
        locale: resolved.user.profile.locale,
        gameVersion: config.appVersion,
        sessionId: resolved.sessionId,
        isNewRegistration: true,
        payload: { authFlow: 'register' },
      });

      setSessionCookie(
        reply,
        config,
        createdSession.sessionToken,
        createdSession.expiresAt
      );
      const responseBody = AuthSessionResponseSchema.parse({
        user: resolved.user,
        csrfToken: resolved.csrfToken,
      });
      return reply.code(201).send(responseBody);
    } catch (error: unknown) {
      if (error instanceof AuthDomainError) {
        return sendError(reply, request, error.statusCode, error.code, error.message);
      }
      throw error;
    }
  });

  app.post('/api/v1/auth/login', { config: authRateLimit }, async (request, reply) => {
    if (!validateOriginHeader(request, config)) {
      return sendError(reply, request, 403, 'ORIGIN_MISMATCH', 'Origin not allowed.');
    }

    const parsed = LoginRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return sendError(reply, request, 400, 'VALIDATION_ERROR', 'Invalid login payload.');
    }

    try {
      const { userId } = await authenticateWithPassword(db, parsed.data);
      const createdSession = await createUserSession(db, {
        userId,
        ttlHours: config.sessionTtlHours,
        userAgent: request.headers['user-agent'],
      });
      const resolved = await resolveActiveSession(db, createdSession.sessionToken);
      if (!resolved) {
        return sendError(
          reply,
          request,
          500,
          'SESSION_ERROR',
          'Failed to initialize session.'
        );
      }

      await recordServerVerifiedEvent(db, {
        uuid: deterministicServerEventUuid(`session_started:${resolved.sessionId}`),
        userId: resolved.user.id,
        eventType: 'session_started',
        locale: resolved.user.profile.locale,
        gameVersion: config.appVersion,
        sessionId: resolved.sessionId,
        isNewRegistration: false,
        payload: { authFlow: 'login' },
      });

      setSessionCookie(
        reply,
        config,
        createdSession.sessionToken,
        createdSession.expiresAt
      );
      const responseBody = AuthSessionResponseSchema.parse({
        user: resolved.user,
        csrfToken: resolved.csrfToken,
      });
      return reply.code(200).send(responseBody);
    } catch (error: unknown) {
      if (error instanceof AuthDomainError) {
        return sendError(reply, request, error.statusCode, error.code, error.message);
      }
      throw error;
    }
  });

  // --- Public Auth Capabilities (zero secrets; informs UI about Google OAuth & Mail state) ---
  app.get(
    '/api/v1/auth/capabilities',
    { config: authRateLimit },
    async (_request, reply) => {
      const worldSettings = await getGlobalWorldSettings(db);
      const mailConfigured = mailer.mode === 'resend' || mailer.mode === 'brevo';
      const mailMode = mailConfigured
        ? 'configured'
        : mailer.mode === 'dev-preview' || mailer.mode === 'memory-test'
          ? 'dev-preview'
          : 'unconfigured';

      return reply.code(200).send(
        AuthCapabilitiesResponseSchema.parse({
          googleOAuthConfigured: isGoogleOAuthConfigured(config),
          mailConfigured,
          mailMode,
          registrationsAllowed: worldSettings.value.allowNewRegistrations,
        })
      );
    }
  );

  // --- Google OAuth 2.0 Popup Flow (PKCE + Browser-Bound Nonce State) ---
  app.get(
    '/api/v1/auth/google/url',
    { config: authRateLimit },
    async (_request, reply) => {
      if (!isGoogleOAuthConfigured(config)) {
        return reply.code(200).send(
          GoogleAuthUrlResponseSchema.parse({
            configured: false,
            url: null,
          })
        );
      }

      const oauthRequest = createGoogleOAuthRequest(config);
      reply.setCookie(OAUTH_NONCE_COOKIE_NAME, oauthRequest.nonceCookieValue, {
        httpOnly: true,
        secure: config.cookieSecure,
        sameSite: config.cookieSameSite,
        path: '/auth/callback',
        maxAge: 600,
      });

      return reply.code(200).send(
        GoogleAuthUrlResponseSchema.parse({
          configured: true,
          url: oauthRequest.url,
        })
      );
    }
  );

  const handleGoogleCallback = async (request: FastifyRequest, reply: FastifyReply) => {
    reply.header('Content-Type', 'text/html; charset=utf-8');
    const clearNonce = () =>
      reply.clearCookie(OAUTH_NONCE_COOKIE_NAME, {
        httpOnly: true,
        secure: config.cookieSecure,
        sameSite: config.cookieSameSite,
        path: '/auth/callback',
      });

    const query = (request.query ?? {}) as Record<string, unknown>;
    const oauthError = typeof query.error === 'string' ? query.error : undefined;
    const code = typeof query.code === 'string' ? query.code : undefined;
    const state = typeof query.state === 'string' ? query.state : undefined;

    if (oauthError) {
      clearNonce();
      return reply
        .code(200)
        .send(renderOAuthCallbackHtml({ ok: false, errorCode: 'GOOGLE_AUTH_CANCELLED' }));
    }

    if (!isGoogleOAuthConfigured(config)) {
      clearNonce();
      return reply
        .code(400)
        .send(renderOAuthCallbackHtml({ ok: false, errorCode: 'GOOGLE_NOT_CONFIGURED' }));
    }

    const nonceCookie = request.cookies[OAUTH_NONCE_COOKIE_NAME];
    clearNonce();

    const stateCheck = consumeGoogleOAuthState(state, nonceCookie);
    if (!code || !stateCheck.ok) {
      return reply
        .code(400)
        .send(renderOAuthCallbackHtml({ ok: false, errorCode: 'OAUTH_STATE_INVALID' }));
    }

    try {
      const googleProfile = await googleCodeExchange({
        config,
        code,
        codeVerifier: stateCheck.codeVerifier,
      });

      const { userId, isNewRegistration } = await authenticateOrRegisterWithGoogle(
        db,
        googleProfile,
        { adminEmail: config.adminEmail }
      );

      const createdSession = await createUserSession(db, {
        userId,
        ttlHours: config.sessionTtlHours,
        userAgent: request.headers['user-agent'],
      });
      const resolved = await resolveActiveSession(db, createdSession.sessionToken);
      if (!resolved) {
        return reply
          .code(400)
          .send(renderOAuthCallbackHtml({ ok: false, errorCode: 'SESSION_ERROR' }));
      }

      await recordServerVerifiedEvent(db, {
        uuid: deterministicServerEventUuid(`session_started:${resolved.sessionId}`),
        userId: resolved.user.id,
        eventType: 'session_started',
        locale: resolved.user.profile.locale,
        gameVersion: config.appVersion,
        sessionId: resolved.sessionId,
        isNewRegistration,
        payload: { authFlow: 'google_oauth' },
      });

      setSessionCookie(
        reply,
        config,
        createdSession.sessionToken,
        createdSession.expiresAt
      );
      return reply.code(200).send(renderOAuthCallbackHtml({ ok: true }));
    } catch (error: unknown) {
      const errorCode =
        error instanceof AuthDomainError ? error.code : 'GOOGLE_AUTH_FAILED';
      return reply.code(400).send(renderOAuthCallbackHtml({ ok: false, errorCode }));
    }
  };

  app.get('/auth/callback', { config: authRateLimit }, handleGoogleCallback);
  app.get('/auth/callback/', { config: authRateLimit }, handleGoogleCallback);

  app.post('/api/v1/auth/logout', async (request, reply) => {
    const session = await requireAuthenticatedSession(request, reply, db, config, true);
    if (!session) {
      return;
    }
    await revokeSessionById(db, session.sessionId);
    await recordServerVerifiedEvent(db, {
      uuid: deterministicServerEventUuid(`session_ended:${session.sessionId}`),
      userId: session.user.id,
      eventType: 'session_ended',
      locale: session.user.profile.locale,
      gameVersion: config.appVersion,
      sessionId: session.sessionId,
      payload: { reason: 'logout' },
    });
    clearSessionCookie(reply, config);
    const body = GenericActionResponseSchema.parse({
      ok: true,
      message: 'Session revoked.',
    });
    return reply.code(200).send(body);
  });

  app.post(
    '/api/v1/auth/recovery/request',
    { config: authRateLimit },
    async (request, reply) => {
      if (!validateOriginHeader(request, config)) {
        return sendError(reply, request, 403, 'ORIGIN_MISMATCH', 'Origin not allowed.');
      }

      const parsed = RecoveryRequestSchema.safeParse(request.body);
      if (!parsed.success) {
        return sendError(
          reply,
          request,
          400,
          'VALIDATION_ERROR',
          'Invalid recovery request.'
        );
      }

      const delivery = await requestPasswordRecovery(db, mailer, parsed.data.identifier);
      const includeDevPreview =
        config.nodeEnv === 'development' && mailer.mode === 'dev-preview' && delivery;

      // Always generic 200 to prevent account enumeration
      const body = GenericActionResponseSchema.parse({
        ok: true,
        message:
          'If an eligible recovery email exists for that account, reset instructions have been issued.',
        ...(includeDevPreview && delivery.devPreviewToken
          ? {
              devPreviewToken: delivery.devPreviewToken,
              devPreviewUrl: delivery.devPreviewUrl,
            }
          : {}),
      });
      return reply.code(200).send(body);
    }
  );

  app.post(
    '/api/v1/auth/recovery/confirm',
    { config: authRateLimit },
    async (request, reply) => {
      if (!validateOriginHeader(request, config)) {
        return sendError(reply, request, 403, 'ORIGIN_MISMATCH', 'Origin not allowed.');
      }

      const parsed = RecoveryConfirmSchema.safeParse(request.body);
      if (!parsed.success) {
        return sendError(
          reply,
          request,
          400,
          'VALIDATION_ERROR',
          'Invalid recovery confirmation payload.'
        );
      }

      try {
        await confirmPasswordRecovery(db, parsed.data.token, parsed.data.newPassword);
        clearSessionCookie(reply, config);
        const body = GenericActionResponseSchema.parse({
          ok: true,
          message: 'Password updated and existing sessions revoked.',
        });
        return reply.code(200).send(body);
      } catch (error: unknown) {
        if (error instanceof AuthDomainError) {
          return sendError(reply, request, error.statusCode, error.code, error.message);
        }
        throw error;
      }
    }
  );

  app.post(
    '/api/v1/auth/email/request-verification',
    { config: authRateLimit },
    async (request, reply) => {
      const session = await requireAuthenticatedSession(request, reply, db, config, true);
      if (!session) {
        return;
      }
      const delivery = await requestEmailVerification(db, mailer, session.user.id);
      const includeDevPreview =
        config.nodeEnv === 'development' && mailer.mode === 'dev-preview' && delivery;
      const body = GenericActionResponseSchema.parse({
        ok: true,
        message: 'Verification email requested if a recovery email is configured.',
        ...(includeDevPreview && delivery.devPreviewToken
          ? {
              devPreviewToken: delivery.devPreviewToken,
              devPreviewUrl: delivery.devPreviewUrl,
            }
          : {}),
      });
      return reply.code(200).send(body);
    }
  );

  app.post(
    '/api/v1/auth/email/verify',
    { config: authRateLimit },
    async (request, reply) => {
      const parsed = EmailVerifyConfirmSchema.safeParse(request.body);
      if (!parsed.success) {
        return sendError(
          reply,
          request,
          400,
          'VALIDATION_ERROR',
          'Invalid verification token payload.'
        );
      }
      try {
        await confirmEmailVerification(db, parsed.data.token, config.adminEmail);
        const body = GenericActionResponseSchema.parse({
          ok: true,
          message: 'Recovery email verified.',
        });
        return reply.code(200).send(body);
      } catch (error: unknown) {
        if (error instanceof AuthDomainError) {
          return sendError(reply, request, error.statusCode, error.code, error.message);
        }
        throw error;
      }
    }
  );

  app.post(
    '/api/v1/auth/mfa/setup',
    { config: authRateLimit },
    async (request, reply) => {
      const session = await requireAuthenticatedSession(request, reply, db, config, true);
      if (!session) {
        return;
      }

      const setup = await setupTotpMfa(db, {
        userId: session.user.id,
        username: session.user.username,
        encryptionKey: config.authEncryptionKey,
      });

      const body = MfaSetupResponseSchema.parse(setup);
      return reply.code(200).send(body);
    }
  );

  app.post(
    '/api/v1/auth/mfa/verify',
    { config: authRateLimit },
    async (request, reply) => {
      const session = await requireAuthenticatedSession(request, reply, db, config, true);
      if (!session) {
        return;
      }

      const parsed = MfaVerifyRequestSchema.safeParse(request.body);
      if (!parsed.success) {
        return sendError(
          reply,
          request,
          400,
          'VALIDATION_ERROR',
          'Invalid MFA verification code payload.'
        );
      }

      try {
        await verifyTotpMfaAndElevateSession(db, {
          userId: session.user.id,
          sessionId: session.sessionId,
          username: session.user.username,
          role: session.user.role,
          code: parsed.data.code,
          encryptionKey: config.authEncryptionKey,
        });

        const refreshed = await resolveActiveSession(
          db,
          request.cookies[config.sessionCookieName]
        );
        if (!refreshed) {
          return sendError(
            reply,
            request,
            401,
            'UNAUTHENTICATED',
            'Session no longer active.'
          );
        }
        const body = AuthSessionResponseSchema.parse({
          user: refreshed.user,
          csrfToken: refreshed.csrfToken,
        });
        return reply.code(200).send(body);
      } catch (error: unknown) {
        if (error instanceof AuthDomainError) {
          return sendError(reply, request, error.statusCode, error.code, error.message);
        }
        throw error;
      }
    }
  );

  app.get('/api/v1/me', async (request, reply) => {
    const session = await requireAuthenticatedSession(request, reply, db, config, false);
    if (!session) {
      return;
    }
    const body = AuthSessionResponseSchema.parse({
      user: session.user,
      csrfToken: session.csrfToken,
    });
    return reply.code(200).send(body);
  });

  app.patch('/api/v1/me/profile', async (request, reply) => {
    const session = await requireAuthenticatedSession(request, reply, db, config, true);
    if (!session) {
      return;
    }

    const parsed = UpdateProfileRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return sendError(
        reply,
        request,
        400,
        'VALIDATION_ERROR',
        'Invalid profile update payload.'
      );
    }

    await updateOwnProfile(db, session.user.id, parsed.data);
    const refreshed = await resolveActiveSession(
      db,
      request.cookies[config.sessionCookieName]
    );
    if (!refreshed) {
      return sendError(
        reply,
        request,
        401,
        'UNAUTHENTICATED',
        'Session no longer active.'
      );
    }
    const body = AuthSessionResponseSchema.parse({
      user: refreshed.user,
      csrfToken: refreshed.csrfToken,
    });
    return reply.code(200).send(body);
  });

  app.get('/api/v1/me/settings', async (request, reply) => {
    const session = await requireAuthenticatedSession(request, reply, db, config, false);
    if (!session) {
      return;
    }
    const settings = await getPlayerSettings(db, session.user.id);
    return reply.code(200).send(PlayerSettingsResponseSchema.parse({ settings }));
  });

  app.patch('/api/v1/me/settings', async (request, reply) => {
    const session = await requireAuthenticatedSession(request, reply, db, config, true);
    if (!session) {
      return;
    }
    const parsed = UpdatePlayerSettingsRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return sendError(
        reply,
        request,
        400,
        'VALIDATION_ERROR',
        'Invalid settings update payload.'
      );
    }
    const settings = await updatePlayerSettings(db, session.user.id, parsed.data);
    return reply.code(200).send(PlayerSettingsResponseSchema.parse({ settings }));
  });

  // RBAC + mandatory Admin MFA verification gate (PLAN_MAESTRO §8 & §10)
  app.get('/api/v1/admin/guard-check', async (request, reply) => {
    const session = await requireAuthenticatedSession(request, reply, db, config, false);
    if (!session) {
      return;
    }

    if (!ADMIN_ROLES.has(session.user.role)) {
      return sendError(
        reply,
        request,
        403,
        'FORBIDDEN',
        'Administrative role is required.'
      );
    }

    if (!session.user.mfaEnabled || !session.user.mfaVerified) {
      return sendError(
        reply,
        request,
        403,
        'MFA_REQUIRED',
        'Verified TOTP MFA session is mandatory for administrative access.'
      );
    }

    const body = AdminGuardResponseSchema.parse({
      ok: true,
      actorId: session.user.id,
      role: session.user.role,
      mfaVerified: true,
      checkedAtUtc: new Date().toISOString(),
    });
    return reply.code(200).send(body);
  });
}
