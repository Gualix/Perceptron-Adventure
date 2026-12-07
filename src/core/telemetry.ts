import type { LocaleCode } from './i18n';

/**
 * Pure domain telemetry rules for PERCEPTRON (Stage E12, PLAN_MAESTRO §8 & §10).
 * Zero React, DOM, Three.js, or backend imports.
 * Enforces opt-in consent, client-reportable catalog limits, UUID deduplication,
 * batch sizing, and strict client-side PII rejection before anything leaves the browser.
 */

export const TELEMETRY_CLIENT_EVENTS = [
  'session_ended',
  'intro_completed',
  'character_created',
  'quest_completed',
  'region_entered',
  'agent_recruited',
  'agent_evolved',
  'encounter_completed',
  'minigame_completed',
  'training_completed',
  'client_error',
] as const;

export type ClientTelemetryEventType = (typeof TELEMETRY_CLIENT_EVENTS)[number];
export type TelemetryPrimitiveValue = string | number | boolean;

export const CLIENT_TELEMETRY_MAX_BATCH_SIZE = 50;
export const CLIENT_TELEMETRY_MAX_QUEUE_SIZE = 200;
export const CLIENT_TELEMETRY_MAX_PAYLOAD_KEYS = 12;
export const CLIENT_TELEMETRY_MAX_STRING_LEN = 120;

const CLIENT_EVENT_SET: ReadonlySet<string> = new Set(TELEMETRY_CLIENT_EVENTS);
const UUID_V4_LIKE_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SAFE_KEY_PATTERN = /^[a-zA-Z0-9_.-]{1,48}$/;
const FORBIDDEN_KEY_PATTERN =
  /(^|[._-])(email|mail|password|passwd|pwd|secret|token|cookie|csrf|username|user_id|userid|protagonist|avatar_name|avatarname|player_name|playername|display_name|displayname|chat|message|keystroke|keypress|ip|ip_address|lat|lng|latitude|longitude|coords|geolocation|address|phone|mfa|totp|recovery)([._-]|$)/i;
const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const URL_PATTERN = /\bhttps?:\/\//i;
const CONTROL_CHAR_PATTERN = /\p{Cc}/u;

export interface QueuedClientTelemetryEvent {
  readonly uuid: string;
  readonly eventType: ClientTelemetryEventType;
  readonly schemaVersion: 1;
  readonly gameVersion: string;
  readonly locale: LocaleCode;
  readonly sessionId?: string;
  readonly activeSeconds?: number;
  readonly payload: Readonly<Record<string, TelemetryPrimitiveValue>>;
}

export interface ClientTelemetryBatch {
  readonly consentGranted: true;
  readonly events: readonly QueuedClientTelemetryEvent[];
}

export function isClientReportableEventType(
  value: string
): value is ClientTelemetryEventType {
  return CLIENT_EVENT_SET.has(value);
}

export function isValidTelemetryUuid(value: string): boolean {
  return UUID_V4_LIKE_PATTERN.test(value);
}

function normalizeKeyForPrivacyCheck(key: string): string {
  return key.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
}

export function isTelemetryPayloadSafe(
  payload: Readonly<Record<string, TelemetryPrimitiveValue>>
): boolean {
  const entries = Object.entries(payload);
  if (entries.length > CLIENT_TELEMETRY_MAX_PAYLOAD_KEYS) {
    return false;
  }
  for (const [key, value] of entries) {
    if (
      !SAFE_KEY_PATTERN.test(key) ||
      FORBIDDEN_KEY_PATTERN.test(normalizeKeyForPrivacyCheck(key))
    ) {
      return false;
    }
    if (typeof value === 'string') {
      if (
        value.length > CLIENT_TELEMETRY_MAX_STRING_LEN ||
        CONTROL_CHAR_PATTERN.test(value) ||
        EMAIL_PATTERN.test(value) ||
        URL_PATTERN.test(value)
      ) {
        return false;
      }
    } else if (typeof value === 'number') {
      if (!Number.isFinite(value)) {
        return false;
      }
    } else if (typeof value !== 'boolean') {
      return false;
    }
  }
  return true;
}

export function buildSafeClientTelemetryEvent(input: {
  readonly uuid: string;
  readonly eventType: string;
  readonly gameVersion: string;
  readonly locale: LocaleCode;
  readonly sessionId?: string;
  readonly activeSeconds?: number;
  readonly payload?: Readonly<Record<string, TelemetryPrimitiveValue>>;
}): QueuedClientTelemetryEvent | null {
  if (!isValidTelemetryUuid(input.uuid)) {
    return null;
  }
  if (!isClientReportableEventType(input.eventType)) {
    return null;
  }
  const trimmedVersion = input.gameVersion.trim();
  if (trimmedVersion.length === 0 || trimmedVersion.length > 32) {
    return null;
  }
  if (input.sessionId !== undefined && !isValidTelemetryUuid(input.sessionId)) {
    return null;
  }

  const payload = input.payload ?? {};
  if (!isTelemetryPayloadSafe(payload)) {
    return null;
  }

  const activeSeconds =
    typeof input.activeSeconds === 'number' &&
    Number.isInteger(input.activeSeconds) &&
    input.activeSeconds >= 0 &&
    input.activeSeconds <= 86400
      ? input.activeSeconds
      : undefined;

  return {
    uuid: input.uuid,
    eventType: input.eventType,
    schemaVersion: 1,
    gameVersion: trimmedVersion,
    locale: input.locale,
    ...(input.sessionId ? { sessionId: input.sessionId } : {}),
    ...(activeSeconds !== undefined ? { activeSeconds } : {}),
    payload: { ...payload },
  };
}

export interface TelemetryQueueState {
  readonly consentGranted: boolean;
  readonly items: readonly QueuedClientTelemetryEvent[];
  readonly seenUuids: readonly string[];
}

export function createTelemetryQueueState(consentGranted = false): TelemetryQueueState {
  return {
    consentGranted,
    items: [],
    seenUuids: [],
  };
}

export function setTelemetryQueueConsent(
  state: TelemetryQueueState,
  consentGranted: boolean
): TelemetryQueueState {
  if (!consentGranted) {
    // Immediately purge any pending queued events when consent is revoked
    return {
      consentGranted: false,
      items: [],
      seenUuids: state.seenUuids.slice(-256),
    };
  }
  return {
    ...state,
    consentGranted: true,
  };
}

export function enqueueTelemetryEvent(
  state: TelemetryQueueState,
  event: QueuedClientTelemetryEvent | null
): TelemetryQueueState {
  if (!state.consentGranted || !event) {
    return state;
  }
  if (state.seenUuids.includes(event.uuid)) {
    return state;
  }
  const nextItems = [...state.items, event].slice(-CLIENT_TELEMETRY_MAX_QUEUE_SIZE);
  const nextSeen = [...state.seenUuids, event.uuid].slice(-512);
  return {
    consentGranted: true,
    items: nextItems,
    seenUuids: nextSeen,
  };
}

export function takeTelemetryBatch(
  state: TelemetryQueueState,
  maxBatchSize = CLIENT_TELEMETRY_MAX_BATCH_SIZE
): {
  readonly batch: ClientTelemetryBatch | null;
  readonly remaining: TelemetryQueueState;
} {
  if (!state.consentGranted || state.items.length === 0) {
    return { batch: null, remaining: state };
  }
  const boundedSize = Math.min(
    CLIENT_TELEMETRY_MAX_BATCH_SIZE,
    Math.max(1, Math.floor(maxBatchSize))
  );
  const events = state.items.slice(0, boundedSize);
  return {
    batch: {
      consentGranted: true,
      events,
    },
    remaining: {
      ...state,
      items: state.items.slice(events.length),
    },
  };
}
