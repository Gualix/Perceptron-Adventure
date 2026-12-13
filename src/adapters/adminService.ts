/**
 * Real Admin API adapter (Stage E13 -> Server Persistence).
 * - Communicates with Fastify `/api/v1/admin/*` using HttpOnly session cookies
 *   (`credentials: 'include'`) and shared in-memory `X-CSRF-Token` (never persisted
 *   in localStorage or sessionStorage).
 * - Zero 3D engine or diorama dependencies.
 */

import type {
  AdminAccountMutationResponse,
  AdminAccountsQuery,
  AdminAccountsResponse,
  AdminAuditLogsQuery,
  AdminAuditLogsResponse,
  AdminContentOverviewResponse,
  AdminGuardResponse,
  AdminMetricsExportQuery,
  AdminMetricsOverviewResponse,
  AdminMetricsQuery,
  AdminUpdateAccountRoleRequest,
  AdminUpdateAccountStatusRequest,
  AdminUpsertSettingsRequest,
  AdminUpsertSettingsResponse,
  HealthResponse,
  PublicWorldSettingsResponse,
} from '../../packages/contracts/src/index';
import {
  ensureSharedCsrfToken,
  getSharedCsrfToken,
  setSharedCsrfToken,
  type ApiAuthResult,
  type RealAuthUser,
} from './authService';

export interface AdminExportPayload {
  readonly content: string;
  readonly filename: string;
  readonly contentType: string;
}

export interface ApiAdminService {
  readonly baseUrl: string;
  getSession(): Promise<ApiAuthResult<RealAuthUser>>;
  checkAdminGuard(): Promise<ApiAuthResult<AdminGuardResponse>>;
  getMetrics(
    query: Partial<AdminMetricsQuery>
  ): Promise<ApiAuthResult<AdminMetricsOverviewResponse>>;
  exportMetrics(
    query: Partial<AdminMetricsExportQuery>
  ): Promise<ApiAuthResult<AdminExportPayload>>;
  getAccounts(
    query: Partial<AdminAccountsQuery>
  ): Promise<ApiAuthResult<AdminAccountsResponse>>;
  updateAccountRole(
    userId: string,
    payload: AdminUpdateAccountRoleRequest
  ): Promise<ApiAuthResult<AdminAccountMutationResponse>>;
  updateAccountStatus(
    userId: string,
    payload: AdminUpdateAccountStatusRequest
  ): Promise<ApiAuthResult<AdminAccountMutationResponse>>;
  getAuditLogs(
    query: Partial<AdminAuditLogsQuery>
  ): Promise<ApiAuthResult<AdminAuditLogsResponse>>;
  getHealth(): Promise<ApiAuthResult<HealthResponse>>;
  getContentOverview(): Promise<ApiAuthResult<AdminContentOverviewResponse>>;
  getGlobalSettings(): Promise<ApiAuthResult<PublicWorldSettingsResponse>>;
  updateGlobalSettings(
    payload: AdminUpsertSettingsRequest
  ): Promise<ApiAuthResult<AdminUpsertSettingsResponse>>;
}

interface RawErrorPayload {
  code?: string;
  message?: string;
}

interface RawSessionPayload {
  user: RealAuthUser;
  csrfToken: string;
}

function buildQueryString(
  entries: Readonly<Record<string, string | number | undefined>>
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(entries)) {
    if (value !== undefined && value !== '') {
      params.set(key, String(value));
    }
  }
  const encoded = params.toString();
  return encoded ? `?${encoded}` : '';
}

export async function fetchPublicWorldSettings(
  baseUrl: string
): Promise<PublicWorldSettingsResponse | null> {
  const normalizedBaseUrl = baseUrl.replace(/\/+$/, '');
  try {
    const response = await fetch(`${normalizedBaseUrl}/api/v1/world-settings`, {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      return null;
    }
    return (await response.json()) as PublicWorldSettingsResponse;
  } catch {
    return null;
  }
}

export function createApiAdminService(baseUrl: string): ApiAdminService {
  const normalizedBaseUrl = baseUrl.replace(/\/+$/, '');

  async function requestJson<T>(
    path: string,
    options: {
      readonly method: 'GET' | 'PATCH' | 'PUT';
      readonly body?: unknown;
      readonly requireCsrf?: boolean;
    }
  ): Promise<ApiAuthResult<T>> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (options.requireCsrf) {
      const token =
        getSharedCsrfToken() ?? (await ensureSharedCsrfToken(normalizedBaseUrl));
      if (token) {
        headers['X-CSRF-Token'] = token;
      }
    }

    try {
      const response = await fetch(`${normalizedBaseUrl}${path}`, {
        method: options.method,
        credentials: 'include',
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      });

      const contentType = response.headers.get('content-type') ?? '';
      const parsed = contentType.includes('application/json')
        ? ((await response.json()) as T & RawErrorPayload)
        : undefined;

      if (!response.ok) {
        if (response.status === 401) {
          setSharedCsrfToken(null);
        }
        return {
          ok: false,
          status: response.status,
          errorCode: parsed?.code ?? 'REQUEST_FAILED',
          errorMessage: parsed?.message ?? 'Administrative request failed.',
        };
      }

      return {
        ok: true,
        status: response.status,
        data: parsed,
      };
    } catch {
      return {
        ok: false,
        status: 0,
        errorCode: 'NETWORK_UNAVAILABLE',
        errorMessage: 'Unable to reach PERCEPTRON administrative API.',
      };
    }
  }

  return {
    baseUrl: normalizedBaseUrl,

    async getSession() {
      const res = await requestJson<RawSessionPayload>('/api/v1/me', {
        method: 'GET',
      });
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
    },

    async checkAdminGuard() {
      return requestJson<AdminGuardResponse>('/api/v1/admin/guard-check', {
        method: 'GET',
      });
    },

    async getMetrics(query) {
      const qs = buildQueryString({
        from: query.from,
        to: query.to,
        locale: query.locale,
        gameVersion: query.gameVersion,
        source: query.source,
      });
      return requestJson<AdminMetricsOverviewResponse>(`/api/v1/admin/metrics${qs}`, {
        method: 'GET',
      });
    },

    async exportMetrics(query) {
      const format = query.format ?? 'csv';
      const qs = buildQueryString({
        from: query.from,
        to: query.to,
        locale: query.locale,
        gameVersion: query.gameVersion,
        source: query.source,
        format,
      });
      try {
        const response = await fetch(
          `${normalizedBaseUrl}/api/v1/admin/metrics/export${qs}`,
          {
            method: 'GET',
            credentials: 'include',
            headers: {
              Accept: format === 'json' ? 'application/json' : 'text/csv',
            },
          }
        );

        if (!response.ok) {
          let errPayload: RawErrorPayload | undefined;
          try {
            errPayload = (await response.json()) as RawErrorPayload;
          } catch {
            errPayload = undefined;
          }
          return {
            ok: false,
            status: response.status,
            errorCode: errPayload?.code ?? 'EXPORT_FAILED',
            errorMessage:
              errPayload?.message ?? 'Unable to export administrative metrics.',
          };
        }

        const content = await response.text();
        const contentType =
          response.headers.get('content-type') ??
          (format === 'json'
            ? 'application/json; charset=utf-8'
            : 'text/csv; charset=utf-8');
        const filename =
          format === 'json'
            ? 'perceptron-admin-metrics.json'
            : 'perceptron-admin-metrics.csv';

        return {
          ok: true,
          status: response.status,
          data: { content, filename, contentType },
        };
      } catch {
        return {
          ok: false,
          status: 0,
          errorCode: 'NETWORK_UNAVAILABLE',
          errorMessage: 'Unable to reach PERCEPTRON administrative API.',
        };
      }
    },

    async getAccounts(query) {
      const qs = buildQueryString({
        search: query.search,
        role: query.role,
        limit: query.limit,
        offset: query.offset,
      });
      return requestJson<AdminAccountsResponse>(`/api/v1/admin/accounts${qs}`, {
        method: 'GET',
      });
    },

    async updateAccountRole(userId, payload) {
      return requestJson<AdminAccountMutationResponse>(
        `/api/v1/admin/accounts/${encodeURIComponent(userId)}/role`,
        {
          method: 'PATCH',
          body: payload,
          requireCsrf: true,
        }
      );
    },

    async updateAccountStatus(userId, payload) {
      return requestJson<AdminAccountMutationResponse>(
        `/api/v1/admin/accounts/${encodeURIComponent(userId)}/status`,
        {
          method: 'PATCH',
          body: payload,
          requireCsrf: true,
        }
      );
    },

    async getAuditLogs(query) {
      const qs = buildQueryString({
        action: query.action,
        actorRole: query.actorRole,
        limit: query.limit,
        offset: query.offset,
      });
      return requestJson<AdminAuditLogsResponse>(`/api/v1/admin/audit-logs${qs}`, {
        method: 'GET',
      });
    },

    async getHealth() {
      return requestJson<HealthResponse>('/api/health', {
        method: 'GET',
      });
    },

    async getContentOverview() {
      return requestJson<AdminContentOverviewResponse>('/api/v1/admin/content/overview', {
        method: 'GET',
      });
    },

    async getGlobalSettings() {
      return requestJson<PublicWorldSettingsResponse>('/api/v1/admin/settings', {
        method: 'GET',
      });
    },

    async updateGlobalSettings(payload) {
      return requestJson<AdminUpsertSettingsResponse>('/api/v1/admin/settings', {
        method: 'PUT',
        body: payload,
        requireCsrf: true,
      });
    },
  };
}
