/**
 * AuthService boundary (E06 -> E10 -> Server Persistence).
 * - Real platform mode (active automatically against same-origin unified server on port 3000,
 *   or explicit VITE_API_BASE_URL): `createApiAuthService` communicates with Fastify `/api/v1/*`
 *   using HttpOnly session cookies and an in-memory `X-CSRF-Token` (never persisted in storage).
 * - Prototype demo mode (when VITE_FORCE_DEMO_MODE=true or in non-browser unit tests without URL):
 *   `demoAuthService` never accepts passwords and never creates sessions.
 */

import type {
  AuthCapabilitiesResponse,
  AuthProvider,
  GenericActionResponse,
  GoogleAuthUrlResponse,
  PlayerSettingsContract,
  PlayerSettingsResponse,
} from '../../packages/contracts/src/index';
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
  readonly email?: string | null;
  readonly role: 'player' | 'analyst' | 'support' | 'editor' | 'admin';
  readonly mfaEnabled: boolean;
  readonly mfaVerified: boolean;
  readonly recoveryEmailVerified: boolean;
  readonly authProviders?: readonly AuthProvider[];
  readonly hasPassword?: boolean;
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
  getCapabilities(): Promise<ApiAuthResult<AuthCapabilitiesResponse>>;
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
  getGoogleAuthUrl(): Promise<ApiAuthResult<GoogleAuthUrlResponse>>;
  logout(): Promise<ApiAuthResult<{ readonly ok: true }>>;
  requestRecovery(identifier: string): Promise<ApiAuthResult<GenericActionResponse>>;
  confirmRecovery(
    token: string,
    newPassword: string
  ): Promise<ApiAuthResult<GenericActionResponse>>;
  requestEmailVerification(): Promise<ApiAuthResult<GenericActionResponse>>;
  verifyEmail(token: string): Promise<ApiAuthResult<GenericActionResponse>>;
  updateProfile(patch: {
    readonly protagonistName?: string;
    readonly locale?: LocaleCode;
    readonly introCompleted?: boolean;
  }): Promise<ApiAuthResult<RealAuthUser>>;
  getSettings(): Promise<ApiAuthResult<PlayerSettingsResponse>>;
  updateSettings(
    settings: PlayerSettingsContract
  ): Promise<ApiAuthResult<PlayerSettingsResponse>>;
  setupMfa(): Promise<ApiAuthResult<MfaSetupPayload>>;
  verifyMfa(code: string): Promise<ApiAuthResult<RealAuthUser>>;
}

// Strictly in-memory shared CSRF token across all API adapters; never stored in localStorage/sessionStorage.
let sharedInMemoryCsrfToken: string | null = null;

export function getSharedCsrfToken(): string | null {
  return sharedInMemoryCsrfToken;
}

export function setSharedCsrfToken(token: string | null): void {
  sharedInMemoryCsrfToken =
    typeof token === 'string' && token.length >= 32 ? token : null;
}

export async function ensureSharedCsrfToken(baseUrl: string): Promise<string | null> {
  if (sharedInMemoryCsrfToken) {
    return sharedInMemoryCsrfToken;
  }
  const normalizedBaseUrl = baseUrl.replace(/\/+$/, '');
  try {
    const res = await fetch(`${normalizedBaseUrl}/api/v1/me`, {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      sharedInMemoryCsrfToken = null;
      return null;
    }
    const data = (await res.json()) as { csrfToken?: unknown };
    if (typeof data.csrfToken === 'string' && data.csrfToken.length >= 32) {
      sharedInMemoryCsrfToken = data.csrfToken;
      return sharedInMemoryCsrfToken;
    }
    return null;
  } catch {
    return null;
  }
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
  if (import.meta.env.VITE_FORCE_DEMO_MODE === 'true') {
    return null;
  }
  if (typeof rawValue === 'string') {
    const trimmed = rawValue.trim().replace(/\/+$/, '');
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed;
    }
  }
  if (
    typeof window !== 'undefined' &&
    typeof window.location?.origin === 'string' &&
    (window.location.origin.startsWith('http://') ||
      window.location.origin.startsWith('https://'))
  ) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return null;
}

export function createApiAuthService(baseUrl: string): ApiAuthService {
  const normalizedBaseUrl = baseUrl.replace(/\/+$/, '');

  async function requestJson<T>(
    path: string,
    init: {
      readonly method: 'GET' | 'POST' | 'PATCH';
      readonly body?: Record<string, unknown>;
      readonly includeCsrf?: boolean;
    }
  ): Promise<ApiAuthResult<T>> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (init.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (init.includeCsrf) {
      const token =
        getSharedCsrfToken() ?? (await ensureSharedCsrfToken(normalizedBaseUrl));
      if (token) {
        headers['X-CSRF-Token'] = token;
      }
    }

    try {
      const response = await fetch(`${normalizedBaseUrl}${path}`, {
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
        if (response.status === 401) {
          setSharedCsrfToken(null);
        }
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
      setSharedCsrfToken(res.data.csrfToken);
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
    baseUrl: normalizedBaseUrl,

    async getSession() {
      const res = await requestJson<{
        readonly user: RealAuthUser;
        readonly csrfToken: string;
      }>('/api/v1/me', { method: 'GET' });
      return captureSessionResponse(res);
    },

    async getCapabilities() {
      return requestJson<AuthCapabilitiesResponse>('/api/v1/auth/capabilities', {
        method: 'GET',
      });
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

    async getGoogleAuthUrl() {
      return requestJson<GoogleAuthUrlResponse>('/api/v1/auth/google/url', {
        method: 'GET',
      });
    },

    async logout() {
      const res = await requestJson<{ readonly ok: true }>('/api/v1/auth/logout', {
        method: 'POST',
        includeCsrf: true,
      });
      if (res.ok) {
        setSharedCsrfToken(null);
      }
      return res;
    },

    async requestRecovery(identifier) {
      return requestJson<GenericActionResponse>('/api/v1/auth/recovery/request', {
        method: 'POST',
        body: { identifier },
      });
    },

    async confirmRecovery(token, newPassword) {
      return requestJson<GenericActionResponse>('/api/v1/auth/recovery/confirm', {
        method: 'POST',
        body: { token, newPassword },
      });
    },

    async requestEmailVerification() {
      return requestJson<GenericActionResponse>(
        '/api/v1/auth/email/request-verification',
        {
          method: 'POST',
          includeCsrf: true,
        }
      );
    },

    async verifyEmail(token) {
      return requestJson<GenericActionResponse>('/api/v1/auth/email/verify', {
        method: 'POST',
        body: { token },
      });
    },

    async updateProfile(patch) {
      const res = await requestJson<{ readonly user: RealAuthUser }>(
        '/api/v1/me/profile',
        {
          method: 'PATCH',
          body: patch as Record<string, unknown>,
          includeCsrf: true,
        }
      );
      if (res.ok && res.data) {
        return { ok: true, status: res.status, data: res.data.user };
      }
      return {
        ok: false,
        status: res.status,
        errorCode: res.errorCode,
        errorMessage: res.errorMessage,
      };
    },

    async getSettings() {
      return requestJson<PlayerSettingsResponse>('/api/v1/me/settings', {
        method: 'GET',
      });
    },

    async updateSettings(settings) {
      return requestJson<PlayerSettingsResponse>('/api/v1/me/settings', {
        method: 'PATCH',
        body: settings as unknown as Record<string, unknown>,
        includeCsrf: true,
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
