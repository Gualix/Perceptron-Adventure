/**
 * AuthService boundary (E06 -> E10, PLAN_MAESTRO_PERCEPTRON.md §8 & §13).
 * - Prototype mode (default when VITE_API_BASE_URL is unset): `demoAuthService` never
 *   accepts passwords, never creates sessions, and requires no PostgreSQL/API server.
 * - Real platform mode (when VITE_API_BASE_URL is configured): `createApiAuthService`
 *   communicates with Fastify `/api/v1/auth/*` using HttpOnly session cookies and an
 *   in-memory `X-CSRF-Token` (never persisted in localStorage).
 */

import type { LocaleCode } from '../core/i18n';

export type AuthFlowKind = 'login' | 'register' | 'recovery';

export interface DemoAuthPreviewRequest {
  readonly flow: AuthFlowKind;
  readonly handle: string;
  readonly email?: string;
}

export interface DemoAuthPreviewResult {
  readonly ok: boolean;
  readonly isDemo: true;
  readonly flow: AuthFlowKind;
  readonly normalizedHandle: string;
  readonly errorCode?: 'INVALID_HANDLE';
}

export interface AuthService {
  readonly mode: 'demo-mock';
  previewFlow(request: DemoAuthPreviewRequest): DemoAuthPreviewResult;
}

export interface RealAuthUser {
  readonly id: string;
  readonly username: string;
  readonly role: 'player' | 'analyst' | 'support' | 'editor' | 'admin';
  readonly mfaEnabled: boolean;
  readonly mfaVerified: boolean;
  readonly recoveryEmailVerified: boolean;
  readonly profile: {
    readonly protagonistName: string;
    readonly locale: LocaleCode;
    readonly introCompleted: boolean;
  };
}

export interface ApiAuthResult<T> {
  readonly ok: boolean;
  readonly status: number;
  readonly data?: T;
  readonly errorCode?: string;
  readonly errorMessage?: string;
}

export interface MfaSetupPayload {
  readonly otpauthUri: string;
  readonly manualSecret: string;
  readonly recoveryCodes: readonly string[];
}

export interface ApiAuthService {
  readonly mode: 'api-real';
  readonly baseUrl: string;
  getSession(): Promise<ApiAuthResult<RealAuthUser>>;
  register(input: {
    readonly username: string;
    readonly password: string;
    readonly recoveryEmail?: string;
    readonly locale: LocaleCode;
  }): Promise<ApiAuthResult<RealAuthUser>>;
  login(input: {
    readonly username: string;
    readonly password: string;
  }): Promise<ApiAuthResult<RealAuthUser>>;
  logout(): Promise<ApiAuthResult<{ readonly ok: true }>>;
  requestRecovery(
    identifier: string
  ): Promise<ApiAuthResult<{ readonly message: string }>>;
  confirmRecovery(
    token: string,
    newPassword: string
  ): Promise<ApiAuthResult<{ readonly message: string }>>;
  setupMfa(): Promise<ApiAuthResult<MfaSetupPayload>>;
  verifyMfa(code: string): Promise<ApiAuthResult<RealAuthUser>>;
}

export const demoAuthService: AuthService = {
  mode: 'demo-mock',

  previewFlow(request: DemoAuthPreviewRequest): DemoAuthPreviewResult {
    const cleaned = request.handle.trim();
    if (request.flow !== 'recovery' && (cleaned.length < 3 || /\s/.test(cleaned))) {
      return {
        ok: false,
        isDemo: true,
        flow: request.flow,
        normalizedHandle: cleaned,
        errorCode: 'INVALID_HANDLE',
      };
    }

    return {
      ok: true,
      isDemo: true,
      flow: request.flow,
      normalizedHandle: cleaned,
    };
  },
};

export function resolveConfiguredApiBaseUrl(
  rawValue: unknown = import.meta.env.VITE_API_BASE_URL
): string | null {
  if (typeof rawValue !== 'string') {
    return null;
  }
  const trimmed = rawValue.trim().replace(/\/+$/, '');
  if (!trimmed || (!trimmed.startsWith('http://') && !trimmed.startsWith('https://'))) {
    return null;
  }
  return trimmed;
}

export function createApiAuthService(baseUrl: string): ApiAuthService {
  // Strictly in-memory CSRF token; never persisted in localStorage or sessionStorage.
  let inMemoryCsrfToken: string | null = null;

  async function requestJson<T>(
    path: string,
    init: {
      readonly method: 'GET' | 'POST' | 'PATCH';
      readonly body?: Record<string, unknown>;
      readonly includeCsrf?: boolean;
    }
  ): Promise<ApiAuthResult<T>> {
    const headers: Record<string, string> = {};
    if (init.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (init.includeCsrf && inMemoryCsrfToken) {
      headers['X-CSRF-Token'] = inMemoryCsrfToken;
    }

    try {
      const response = await fetch(`${baseUrl}${path}`, {
        method: init.method,
        credentials: 'include',
        headers,
        body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      });

      const parsed = (await response.json().catch(() => null)) as Record<
        string,
        unknown
      > | null;

      if (!response.ok) {
        return {
          ok: false,
          status: response.status,
          errorCode:
            typeof parsed?.code === 'string' ? parsed.code : `HTTP_${response.status}`,
          errorMessage:
            typeof parsed?.message === 'string' ? parsed.message : 'Request failed.',
        };
      }

      return {
        ok: true,
        status: response.status,
        data: parsed as T,
      };
    } catch {
      return {
        ok: false,
        status: 0,
        errorCode: 'NETWORK_UNAVAILABLE',
        errorMessage: 'API server is unreachable.',
      };
    }
  }

  function captureSessionResponse(
    res: ApiAuthResult<{ readonly user: RealAuthUser; readonly csrfToken: string }>
  ): ApiAuthResult<RealAuthUser> {
    if (res.ok && res.data) {
      inMemoryCsrfToken = res.data.csrfToken;
      return { ok: true, status: res.status, data: res.data.user };
    }
    return {
      ok: false,
      status: res.status,
      errorCode: res.errorCode,
      errorMessage: res.errorMessage,
    };
  }

  return {
    mode: 'api-real',
    baseUrl,

    async getSession() {
      const res = await requestJson<{
        readonly user: RealAuthUser;
        readonly csrfToken: string;
      }>('/api/v1/me', { method: 'GET' });
      return captureSessionResponse(res);
    },

    async register(input) {
      const body: Record<string, unknown> = {
        username: input.username,
        password: input.password,
        locale: input.locale,
      };
      if (input.recoveryEmail && input.recoveryEmail.trim().length > 0) {
        body.recoveryEmail = input.recoveryEmail.trim();
      }
      const res = await requestJson<{
        readonly user: RealAuthUser;
        readonly csrfToken: string;
      }>('/api/v1/auth/register', { method: 'POST', body });
      return captureSessionResponse(res);
    },

    async login(input) {
      const res = await requestJson<{
        readonly user: RealAuthUser;
        readonly csrfToken: string;
      }>('/api/v1/auth/login', {
        method: 'POST',
        body: { username: input.username, password: input.password },
      });
      return captureSessionResponse(res);
    },

    async logout() {
      const res = await requestJson<{ readonly ok: true }>('/api/v1/auth/logout', {
        method: 'POST',
        includeCsrf: true,
      });
      if (res.ok) {
        inMemoryCsrfToken = null;
      }
      return res;
    },

    async requestRecovery(identifier) {
      return requestJson<{ readonly message: string }>('/api/v1/auth/recovery/request', {
        method: 'POST',
        body: { identifier },
      });
    },

    async confirmRecovery(token, newPassword) {
      return requestJson<{ readonly message: string }>('/api/v1/auth/recovery/confirm', {
        method: 'POST',
        body: { token, newPassword },
      });
    },

    async setupMfa() {
      return requestJson<MfaSetupPayload>('/api/v1/auth/mfa/setup', {
        method: 'POST',
        includeCsrf: true,
      });
    },

    async verifyMfa(code) {
      const res = await requestJson<{
        readonly user: RealAuthUser;
        readonly csrfToken: string;
      }>('/api/v1/auth/mfa/verify', {
        method: 'POST',
        body: { code },
        includeCsrf: true,
      });
      return captureSessionResponse(res);
    },
  };
}
