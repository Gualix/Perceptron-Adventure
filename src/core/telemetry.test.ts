import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSafeClientTelemetryEvent,
  CLIENT_TELEMETRY_MAX_BATCH_SIZE,
  createTelemetryQueueState,
  enqueueTelemetryEvent,
  isClientReportableEventType,
  isTelemetryPayloadSafe,
  setTelemetryQueueConsent,
  takeTelemetryBatch,
} from './telemetry';
import { createDefaultSettings, sanitizeSettings } from './settings';

test('E12 settings default telemetryConsent to false (strict opt-in) and sanitize invalid values', () => {
  const defaults = createDefaultSettings(false);
  assert.equal(defaults.telemetryConsent, false);

  const sanitizedInvalid = sanitizeSettings({ telemetryConsent: 'yes' });
  assert.equal(sanitizedInvalid.telemetryConsent, false);

  const sanitizedEnabled = sanitizeSettings({ telemetryConsent: true });
  assert.equal(sanitizedEnabled.telemetryConsent, true);
});

test('E12 telemetry pure guard blocks server-only events and all PII/secret/coordinate payloads', () => {
  // Server-only events cannot be created as client-reportable events
  assert.equal(isClientReportableEventType('session_started'), false);
  assert.equal(isClientReportableEventType('save_synced'), false);
  assert.equal(isClientReportableEventType('intro_completed'), true);
  assert.equal(isClientReportableEventType('client_error'), true);

  assert.equal(
    buildSafeClientTelemetryEvent({
      uuid: '11111111-1111-4111-8111-111111111111',
      eventType: 'save_synced',
      gameVersion: '0.12.0-e12',
      locale: 'es',
    }),
    null
  );

  // Reject PII keys and values
  assert.equal(isTelemetryPayloadSafe({ regionId: 'aldea_brisa', step: 2 }), true);
  assert.equal(isTelemetryPayloadSafe({ email: 'mito@example.com' }), false);
  assert.equal(isTelemetryPayloadSafe({ protagonistName: 'Mito' }), false);
  assert.equal(isTelemetryPayloadSafe({ password: 'secret-value' }), false);
  assert.equal(isTelemetryPayloadSafe({ latitude: 19.4326 }), false);
  assert.equal(isTelemetryPayloadSafe({ note: 'contact user@example.com' }), false);
  assert.equal(isTelemetryPayloadSafe({ ref: 'https://evil.example/track' }), false);
  assert.equal(isTelemetryPayloadSafe({ score: Number.NaN }), false);

  // Reject oversized key count (>12)
  const thirteenKeys: Record<string, number> = {};
  for (let i = 0; i < 13; i += 1) {
    thirteenKeys[`metric_${i}`] = i;
  }
  assert.equal(isTelemetryPayloadSafe(thirteenKeys), false);
});

test('E12 telemetry queue enforces consent gate, UUID deduplication, purge on opt-out, and batch size caps', () => {
  const evt1 = buildSafeClientTelemetryEvent({
    uuid: '22222222-2222-4222-8222-222222222222',
    eventType: 'intro_completed',
    gameVersion: '0.12.0-e12',
    locale: 'es',
    payload: { completed: true },
  });
  assert.ok(evt1);

  // Consent OFF blocks queuing and batching
  let state = createTelemetryQueueState(false);
  state = enqueueTelemetryEvent(state, evt1);
  assert.equal(state.items.length, 0);
  assert.equal(takeTelemetryBatch(state).batch, null);

  // Consent ON accepts valid event and deduplicates exact UUID
  state = setTelemetryQueueConsent(state, true);
  state = enqueueTelemetryEvent(state, evt1);
  state = enqueueTelemetryEvent(state, evt1);
  assert.equal(state.items.length, 1);

  // Enqueue 54 additional distinct events -> batch slices strictly to max 50
  for (let i = 0; i < 54; i += 1) {
    const suffix = String(i + 10).padStart(12, '0');
    const evt = buildSafeClientTelemetryEvent({
      uuid: `33333333-3333-4333-8333-${suffix}`,
      eventType: 'region_entered',
      gameVersion: '0.12.0-e12',
      locale: 'en',
      payload: { regionIndex: i },
    });
    state = enqueueTelemetryEvent(state, evt);
  }
  assert.equal(state.items.length, 55);

  const firstSlice = takeTelemetryBatch(state);
  assert.ok(firstSlice.batch);
  assert.equal(firstSlice.batch.consentGranted, true);
  assert.equal(firstSlice.batch.events.length, CLIENT_TELEMETRY_MAX_BATCH_SIZE);
  assert.equal(firstSlice.remaining.items.length, 5);

  // Revoking consent immediately purges remaining queued events
  const revoked = setTelemetryQueueConsent(firstSlice.remaining, false);
  assert.equal(revoked.consentGranted, false);
  assert.equal(revoked.items.length, 0);
});
