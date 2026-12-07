import {
  computeFilteredAdminMetrics,
  serializeAdminMetricsCsv,
  type AdminMetricsFilters,
  type FilteredAdminMetrics,
} from '../core/adminMetrics';
import type { LocaleCode } from '../core/i18n';
import {
  buildSafeClientTelemetryEvent,
  createTelemetryQueueState,
  enqueueTelemetryEvent,
  setTelemetryQueueConsent,
  takeTelemetryBatch,
  type ClientTelemetryEventType,
  type TelemetryPrimitiveValue,
  type TelemetryQueueState,
} from '../core/telemetry';

/**
 * AnalyticsService boundary introduced in E06 and extended in E12
 * (PLAN_MAESTRO_PERCEPTRON.md §8, §10, §13).
 * - `demoAnalyticsService` preserves E05/E06 synthetic admin preview metrics.
 * - `createApiTelemetryClient` sends strictly opt-in, pseudonymous, client-reported
 *   event batches to `POST /api/v1/events/batch` ONLY when `VITE_API_BASE_URL` is
 *   configured, `telemetryConsent === true`, and an authenticated session exists.
 */
export interface AnalyticsService {
  readonly mode: 'demo-synthetic';
  getDashboardSnapshot(filters: AdminMetricsFilters): FilteredAdminMetrics;
  exportCsvReport(filters: AdminMetricsFilters, snapshot: FilteredAdminMetrics): string;
}

export const demoAnalyticsService: AnalyticsService = {
  mode: 'demo-synthetic',

  getDashboardSnapshot(filters: AdminMetricsFilters): FilteredAdminMetrics {
    return computeFilteredAdminMetrics(filters);
  },

  exportCsvReport(filters: AdminMetricsFilters, snapshot: FilteredAdminMetrics): string {
    return serializeAdminMetricsCsv(filters, snapshot);
  },
};

export interface TelemetryFlushResult {
  readonly ok: boolean;
  readonly skipped?: boolean;
  readonly accepted: number;
  readonly deduplicated: number;
  readonly rejected: number;
}

export interface ApiTelemetryClient {
  readonly mode: 'api-telemetry';
  setConsent(consentGranted: boolean): void;
  track(input: {
    readonly eventType: ClientTelemetryEventType;
    readonly locale: LocaleCode;
    readonly payload?: Readonly<Record<string, TelemetryPrimitiveValue>>;
    readonly activeSeconds?: number;
  }): boolean;
  flush(): Promise<TelemetryFlushResult>;
  clear(): void;
}

function generateClientEventUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Fallback RFC-4122 v4 UUID using Web Crypto getRandomValues when available
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  }
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

export function createApiTelemetryClient(
  baseUrl: string,
  gameVersion = '0.12.0-e12'
): ApiTelemetryClient {
  let queue: TelemetryQueueState = createTelemetryQueueState(false);
  let csrfToken: string | null = null;

  async function ensureCsrfToken(): Promise<string | null> {
    if (csrfToken) {
      return csrfToken;
    }
    try {
      const res = await fetch(`${baseUrl}/api/v1/me`, {
        method: 'GET',
        credentials: 'include',
      });
      if (!res.ok) {
        return null;
      }
      const data = (await res.json().catch(() => null)) as {
        csrfToken?: unknown;
      } | null;
      if (typeof data?.csrfToken === 'string' && data.csrfToken.length >= 32) {
        csrfToken = data.csrfToken;
        return csrfToken;
      }
      return null;
    } catch {
      return null;
    }
  }

  return {
    mode: 'api-telemetry',

    setConsent(consentGranted: boolean) {
      queue = setTelemetryQueueConsent(queue, consentGranted);
      if (!consentGranted) {
        csrfToken = null;
      }
    },

    track(input) {
      if (!queue.consentGranted) {
        return false;
      }
      const safeEvent = buildSafeClientTelemetryEvent({
        uuid: generateClientEventUuid(),
        eventType: input.eventType,
        gameVersion,
        locale: input.locale,
        activeSeconds: input.activeSeconds,
        payload: input.payload,
      });
      if (!safeEvent) {
        return false;
      }
      const beforeCount = queue.items.length;
      queue = enqueueTelemetryEvent(queue, safeEvent);
      return queue.items.length > beforeCount;
    },

    async flush(): Promise<TelemetryFlushResult> {
      if (!queue.consentGranted || queue.items.length === 0) {
        return { ok: true, skipped: true, accepted: 0, deduplicated: 0, rejected: 0 };
      }

      const token = await ensureCsrfToken();
      if (!token) {
        return { ok: false, skipped: true, accepted: 0, deduplicated: 0, rejected: 0 };
      }

      const { batch, remaining } = takeTelemetryBatch(queue);
      if (!batch) {
        return { ok: true, skipped: true, accepted: 0, deduplicated: 0, rejected: 0 };
      }

      try {
        const response = await fetch(`${baseUrl}/api/v1/events/batch`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': token,
          },
          body: JSON.stringify(batch),
        });

        if (response.status === 401 || response.status === 403) {
          csrfToken = null;
          return { ok: false, accepted: 0, deduplicated: 0, rejected: 0 };
        }

        if (!response.ok) {
          return { ok: false, accepted: 0, deduplicated: 0, rejected: 0 };
        }

        queue = remaining;
        const parsed = (await response.json().catch(() => null)) as {
          accepted?: unknown;
          deduplicated?: unknown;
          rejected?: unknown;
        } | null;

        return {
          ok: true,
          accepted: typeof parsed?.accepted === 'number' ? parsed.accepted : 0,
          deduplicated:
            typeof parsed?.deduplicated === 'number' ? parsed.deduplicated : 0,
          rejected: typeof parsed?.rejected === 'number' ? parsed.rejected : 0,
        };
      } catch {
        return { ok: false, accepted: 0, deduplicated: 0, rejected: 0 };
      }
    },

    clear() {
      queue = createTelemetryQueueState(queue.consentGranted);
      csrfToken = null;
    },
  };
}
