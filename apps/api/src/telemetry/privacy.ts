import {
  TELEMETRY_MAX_PAYLOAD_KEYS,
  TELEMETRY_MAX_STRING_VALUE_LEN,
  type TelemetryPayloadValue,
} from '../../../../packages/contracts/src/index';

/**
 * Privacy-by-design payload guard for PERCEPTRON E12 telemetry (PLAN_MAESTRO §8).
 * Blocks personal identifiers, credentials, emails, URLs, avatar names, chats,
 * keystrokes, and real-world coordinates from ever entering game_events.
 */

const VALID_KEY_PATTERN = /^[a-zA-Z0-9_.-]{1,48}$/;

const FORBIDDEN_KEY_PATTERN =
  /(^|[._-])(email|mail|password|passwd|pwd|secret|token|cookie|csrf|username|user_id|userid|protagonist|avatar_name|avatarname|player_name|playername|display_name|displayname|chat|message|keystroke|keypress|ip|ip_address|lat|lng|latitude|longitude|coords|geolocation|address|phone|mfa|totp|recovery)([._-]|$)/i;

const EMAIL_VALUE_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const URL_VALUE_PATTERN = /\bhttps?:\/\//i;
const CONTROL_CHAR_PATTERN = /\p{Cc}/u;

export interface PayloadValidationResult {
  readonly ok: boolean;
  readonly reason?: string;
}

function normalizeKeyForPrivacyCheck(key: string): string {
  return key.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
}

export function validateTelemetryPayload(
  payload: Readonly<Record<string, TelemetryPayloadValue>>
): PayloadValidationResult {
  const entries = Object.entries(payload);
  if (entries.length > TELEMETRY_MAX_PAYLOAD_KEYS) {
    return { ok: false, reason: 'TOO_MANY_KEYS' };
  }

  for (const [key, value] of entries) {
    if (
      !VALID_KEY_PATTERN.test(key) ||
      FORBIDDEN_KEY_PATTERN.test(normalizeKeyForPrivacyCheck(key))
    ) {
      return { ok: false, reason: 'FORBIDDEN_KEY' };
    }

    if (typeof value === 'string') {
      if (
        value.length > TELEMETRY_MAX_STRING_VALUE_LEN ||
        CONTROL_CHAR_PATTERN.test(value) ||
        EMAIL_VALUE_PATTERN.test(value) ||
        URL_VALUE_PATTERN.test(value)
      ) {
        return { ok: false, reason: 'FORBIDDEN_STRING_VALUE' };
      }
    } else if (typeof value === 'number') {
      if (!Number.isFinite(value)) {
        return { ok: false, reason: 'NON_FINITE_NUMBER' };
      }
    } else if (typeof value !== 'boolean') {
      return { ok: false, reason: 'UNSUPPORTED_VALUE_TYPE' };
    }
  }

  return { ok: true };
}
