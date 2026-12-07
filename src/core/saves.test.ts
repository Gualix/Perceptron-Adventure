import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CURRENT_SAVE_SCHEMA_VERSION,
  evaluateSyncDecision,
  migrateSaveSnapshot,
} from './saveMigrations';
import { CANONICAL_MITO_APPEARANCE } from '../content/avatarCatalog';
import {
  applyServerSaveToSlot,
  createSeedDemoSaveSlots,
  resolveWorldResumePoint,
  sanitizeDemoSaveSlots,
  saveProfileToDemoSlot,
  toServerSavePayload,
} from './saves';

test('E11 migrateSaveSnapshot upgrades legacy v1 E05 snapshots to v2 and strips 3D engine fields', () => {
  const legacyV1 = {
    protagonistName: '  Sofía  ',
    locationKey: 'aldea_brisa',
    companionIds: ['nimbo', 'invalid_agent', 'pixel', 'nimbo', 'vector', 'crono'],
    playMinutes: 42.6,
    introCompleted: true,
    chapterKey: 'continueScreen.demoChapter',
    appearance: {
      hairstyle: 'braided-crown',
      hairColor: 'copper-rust',
      eyeColor: 'warm-amber',
      skinTone: 'rich-umber',
      outfit: 'hills-poncho',
      footwear: 'wind-sneakers',
      accessory: 'wind-goggles',
    },
    // Disallowed runtime/3D engine properties must never survive migration
    babylonScene: { meshes: ['should_strip'] },
    transformMatrix: [1, 0, 0, 1],
  };

  const result = migrateSaveSnapshot(legacyV1, 1);
  assert.equal(result.ok, true);
  assert.equal(result.migratedFromVersion, 1);
  assert.ok(result.snapshot);
  assert.equal(result.snapshot.schemaVersion, CURRENT_SAVE_SCHEMA_VERSION);
  assert.equal(result.snapshot.protagonistName, 'Sofía');
  assert.equal(result.snapshot.regionId, 'aldea_brisa');
  assert.equal(result.snapshot.safePointId, 'aldea_brisa_faro');
  assert.deepEqual(result.snapshot.activeAgentIds, ['nimbo', 'pixel', 'vector']);
  assert.equal(result.snapshot.playMinutes, 43);
  assert.equal(result.snapshot.appearance.hairstyle, 'braided-crown');
  assert.equal('babylonScene' in result.snapshot, false);
  assert.equal('transformMatrix' in result.snapshot, false);
});

test('E11 migrateSaveSnapshot rejects future schema versions and corrupt non-object payloads', () => {
  const future = migrateSaveSnapshot({ protagonistName: 'Mito' }, 99);
  assert.equal(future.ok, false);
  assert.equal(future.errorCode, 'UNSUPPORTED_FUTURE_SCHEMA');
  assert.equal(future.snapshot, null);

  const corruptNull = migrateSaveSnapshot(null, 1);
  assert.equal(corruptNull.ok, false);
  assert.equal(corruptNull.errorCode, 'CORRUPT_SNAPSHOT');

  const corruptArray = migrateSaveSnapshot(['not-a-snapshot'], 2);
  assert.equal(corruptArray.ok, false);
  assert.equal(corruptArray.errorCode, 'CORRUPT_SNAPSHOT');

  const invalidVersion = migrateSaveSnapshot({ protagonistName: 'Mito' }, 0);
  assert.equal(invalidVersion.ok, false);
  assert.equal(invalidVersion.errorCode, 'CORRUPT_SNAPSHOT');
});

test('E11 evaluateSyncDecision detects in-sync, push-local, pull-remote, and multi-device conflicts deterministically', () => {
  assert.equal(
    evaluateSyncDecision({
      hasLocalChanges: false,
      localBaseRevision: 2,
      remoteRevision: 2,
    }),
    'in-sync'
  );

  assert.equal(
    evaluateSyncDecision({
      hasLocalChanges: true,
      localBaseRevision: 2,
      remoteRevision: 2,
    }),
    'push-local'
  );

  assert.equal(
    evaluateSyncDecision({
      hasLocalChanges: true,
      localBaseRevision: 0,
      remoteRevision: null,
    }),
    'push-local'
  );

  assert.equal(
    evaluateSyncDecision({
      hasLocalChanges: false,
      localBaseRevision: 2,
      remoteRevision: 4,
    }),
    'pull-remote'
  );

  // Concurrent edits on another device: NEVER silently overwrite
  assert.equal(
    evaluateSyncDecision({
      hasLocalChanges: true,
      localBaseRevision: 2,
      remoteRevision: 3,
    }),
    'conflict'
  );

  // Remote rolled back below local base: require explicit player decision
  assert.equal(
    evaluateSyncDecision({
      hasLocalChanges: false,
      localBaseRevision: 5,
      remoteRevision: 3,
    }),
    'conflict'
  );
});

test('E11 local-to-server payload mapping and server-to-slot application preserve canonical fields', () => {
  const seeded = createSeedDemoSaveSlots();
  const payload = toServerSavePayload(seeded[0]);
  assert.ok(payload);
  assert.equal(payload.protagonistName, 'Mito');
  assert.deepEqual(payload.activeAgentIds, ['nimbo']);
  assert.equal(payload.introCompleted, true);

  const mapped = applyServerSaveToSlot({
    id: '11111111-1111-4111-8111-111111111111',
    ownerId: '22222222-2222-4222-8222-222222222222',
    slotNumber: 2,
    schemaVersion: 2,
    contentVersion: '0.11.0-e11',
    revision: 4,
    updatedAt: '2026-12-05T20:00:00.000Z',
    payload,
  });

  assert.equal(mapped.slotNumber, 2);
  assert.equal(mapped.remoteId, '11111111-1111-4111-8111-111111111111');
  assert.equal(mapped.revision, 4);
  assert.equal(mapped.syncedRevision, 4);
  assert.equal(mapped.syncState, 'synced');
  assert.equal(mapped.payload?.protagonistName, 'Mito');

  const sanitized = sanitizeDemoSaveSlots([mapped]);
  assert.equal(sanitized[1].syncState, 'synced');
  assert.equal(sanitized[1].remoteId, '11111111-1111-4111-8111-111111111111');
  assert.equal(sanitized[1].syncedRevision, 4);
});

test('E16 safe-point checkpoint persists zoneId and safePointId across local, server, and resume helpers', () => {
  const initialSlots = createSeedDemoSaveSlots();
  const updatedSlots = saveProfileToDemoSlot(
    initialSlots,
    2,
    {
      schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
      name: 'Mito',
      appearance: { ...CANONICAL_MITO_APPEARANCE },
      isConfirmed: true,
      updatedAt: '2026-12-06T12:00:00.000Z',
    },
    true,
    '2026-12-06T12:05:00.000Z',
    false,
    {
      zoneId: 'aldea_brisa_casa',
      safePointId: 'casa_mito_puerta',
    }
  );

  const slot2 = updatedSlots[1];
  assert.equal(slot2.isOccupied, true);
  assert.equal(slot2.revision, 1);
  assert.equal(slot2.payload?.zoneId, 'aldea_brisa_casa');
  assert.equal(slot2.payload?.safePointId, 'casa_mito_puerta');
  assert.equal(slot2.payload?.locationKey, 'sceneManager.zones.aldea_brisa_casa.name');

  const resume = resolveWorldResumePoint(slot2);
  assert.deepEqual(resume, {
    zoneId: 'aldea_brisa_casa',
    safePointId: 'casa_mito_puerta',
    spawnPointId: 'from_plaza',
  });

  const serverPayload = toServerSavePayload(slot2);
  assert.ok(serverPayload);
  assert.equal(serverPayload.regionId, 'aldea_brisa_casa');
  assert.equal(serverPayload.safePointId, 'casa_mito_puerta');

  const restoredFromServer = applyServerSaveToSlot({
    id: '33333333-3333-4333-8333-333333333333',
    ownerId: '22222222-2222-4222-8222-222222222222',
    slotNumber: 2,
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    contentVersion: '0.16.0-e16',
    revision: 2,
    updatedAt: '2026-12-06T12:06:00.000Z',
    payload: serverPayload,
  });

  const sanitized = sanitizeDemoSaveSlots([restoredFromServer]);
  assert.deepEqual(resolveWorldResumePoint(sanitized[1]), {
    zoneId: 'aldea_brisa_casa',
    safePointId: 'casa_mito_puerta',
    spawnPointId: 'from_plaza',
  });
});

test('E16 resolveWorldResumePoint falls back cleanly for null or legacy slots without zoneId', () => {
  assert.deepEqual(resolveWorldResumePoint(null), {
    zoneId: 'aldea_brisa_plaza',
    safePointId: 'faro_red_raiz',
    spawnPointId: 'plaza_beacon',
  });

  const legacySlot = {
    ...createSeedDemoSaveSlots()[0],
    payload: {
      ...createSeedDemoSaveSlots()[0].payload!,
      zoneId: undefined,
      safePointId: undefined,
      locationKey: 'prototype.originVillage',
    },
  };

  assert.deepEqual(resolveWorldResumePoint(legacySlot), {
    zoneId: 'aldea_brisa_plaza',
    safePointId: 'faro_red_raiz',
    spawnPointId: 'plaza_beacon',
  });
});

test('E17 storyFlags and trackedQuestId persist across local slots, sanitization, and v2 server payloads', () => {
  const initialSlots = createSeedDemoSaveSlots();
  const narrativeFlags = {
    flag_inspected_dario_desk: true,
    flag_talked_alma_casa: true,
    flag_accepted_wind_survey: true,
  } as const;

  const updated = saveProfileToDemoSlot(
    initialSlots,
    3,
    {
      schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
      name: 'Mito',
      appearance: { ...CANONICAL_MITO_APPEARANCE },
      isConfirmed: true,
      updatedAt: '2026-12-07T09:00:00.000Z',
    },
    true,
    '2026-12-07T09:05:00.000Z',
    false,
    {
      zoneId: 'aldea_brisa_plaza',
      safePointId: 'faro_red_raiz',
      storyFlags: narrativeFlags,
      trackedQuestId: 'quest_wind_survey',
    }
  );

  const slot3 = updated[2];
  assert.deepEqual(slot3.payload?.storyFlags, narrativeFlags);
  assert.equal(slot3.payload?.trackedQuestId, 'quest_wind_survey');

  const sanitized = sanitizeDemoSaveSlots([slot3]);
  assert.deepEqual(sanitized[2].payload?.storyFlags, narrativeFlags);
  assert.equal(sanitized[2].payload?.trackedQuestId, 'quest_wind_survey');

  const serverPayload = toServerSavePayload(slot3);
  assert.ok(serverPayload);
  assert.deepEqual(serverPayload.storyFlags, narrativeFlags);

  const restored = applyServerSaveToSlot({
    id: '44444444-4444-4444-8444-444444444444',
    ownerId: '22222222-2222-4222-8222-222222222222',
    slotNumber: 3,
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    contentVersion: '0.17.0-e17',
    revision: 2,
    updatedAt: '2026-12-07T09:06:00.000Z',
    payload: serverPayload,
  });
  assert.deepEqual(restored.payload?.storyFlags, narrativeFlags);
});
