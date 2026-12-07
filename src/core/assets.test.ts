import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialSlotState,
  getAssetSlotDescriptor,
  isWithinSlotTriangleBudget,
  PROCEDURAL_ASSET_CATALOG,
  resolveLodTier,
} from './assetRegistry';
import { createRandomizedAppearance, sanitizeAppearance } from './avatar';
import {
  CANONICAL_MITO_APPEARANCE,
  MATERIAL_FINISH_OPTIONS,
} from '../content/avatarCatalog';
import { migrateSaveSnapshot } from './saveMigrations';
import { QUALITY_PRESETS } from './engineBenchmark';
import { prototypeAssetLoader } from '../adapters/assetLoader';

test('E11.2 procedural asset registry covers island, water, landmarks, structures, foliage, and Mito slots with zero GLB dependency', () => {
  const beacon = getAssetSlotDescriptor('diorama.beacon');
  assert.equal(beacon.source, 'procedural');
  assert.equal(beacon.category, 'landmark');
  assert.ok(beacon.lodDistances !== null);

  const island = getAssetSlotDescriptor('diorama.island');
  assert.equal(island.category, 'terrain');
  assert.equal(island.source, 'procedural');

  const water = getAssetSlotDescriptor('diorama.water');
  assert.equal(water.category, 'water');
  assert.equal(water.source, 'procedural');

  const initialBeacon = createInitialSlotState('diorama.beacon');
  assert.equal(initialBeacon.source, 'procedural');
  assert.equal(initialBeacon.assetLabel, 'diorama.beacon:procedural');
  assert.equal(initialBeacon.withinTriangleBudget, true);

  const initialHair = createInitialSlotState('mito.hair');
  assert.equal(initialHair.source, 'procedural');
  assert.equal(initialHair.assetLabel, 'mito.hair:procedural');

  const slots = Object.values(PROCEDURAL_ASSET_CATALOG);
  assert.equal(slots.length, 10);
  assert.ok(slots.every((slot) => slot.source === 'procedural'));
  assert.equal(prototypeAssetLoader.engine, 'three-procedural-lazy-webgl2');
  assert.equal(prototypeAssetLoader.getProceduralCatalog().length, 10);
});

test('E11.2 triangle budget validation enforces per-slot procedural geometry limits', () => {
  assert.equal(isWithinSlotTriangleBudget('diorama.beacon', 312), true);
  assert.equal(isWithinSlotTriangleBudget('diorama.beacon', 4_000), true);
  assert.equal(isWithinSlotTriangleBudget('diorama.beacon', 4_001), false);
  assert.equal(isWithinSlotTriangleBudget('diorama.windmill', -10), false);
  assert.equal(isWithinSlotTriangleBudget('mito.full', Number.NaN), false);
});

test('E11.2 LOD tier resolution maps camera distances cleanly across quality presets', () => {
  assert.equal(resolveLodTier(10, 26, 48), 'high');
  assert.equal(resolveLodTier(26, 26, 48), 'medium');
  assert.equal(resolveLodTier(47.9, 26, 48), 'medium');
  assert.equal(resolveLodTier(48, 26, 48), 'low');
  assert.equal(resolveLodTier(-5, 26, 48), 'high');
  assert.equal(resolveLodTier(Number.NaN, 26, 48), 'high');

  for (const preset of Object.values(QUALITY_PRESETS)) {
    assert.ok(preset.lodMediumDistance < preset.lodLowDistance);
  }
  assert.ok(QUALITY_PRESETS.low.treeInstances < QUALITY_PRESETS.medium.treeInstances);
  assert.ok(QUALITY_PRESETS.medium.treeInstances < QUALITY_PRESETS.high.treeInstances);
});

test('E11.2 avatar materialFinish sanitization remains 100% backward-compatible with legacy saves', () => {
  const legacySanitized = sanitizeAppearance({
    hairstyle: 'braided-crown',
    hairColor: 'copper-rust',
    eyeColor: 'sky-blue',
    skinTone: 'golden-olive',
    outfit: 'hills-poncho',
    footwear: 'wind-sneakers',
    accessory: 'green-scarf',
  });
  assert.equal(legacySanitized.materialFinish, CANONICAL_MITO_APPEARANCE.materialFinish);
  assert.equal(legacySanitized.hairstyle, 'braided-crown');
  assert.equal(legacySanitized.outfit, 'hills-poncho');

  const invalidFinish = sanitizeAppearance({
    materialFinish: 'non-existent-shader' as never,
  });
  assert.equal(invalidFinish.materialFinish, 'matte-cloth');

  for (const opt of MATERIAL_FINISH_OPTIONS) {
    const valid = sanitizeAppearance({ materialFinish: opt.id });
    assert.equal(valid.materialFinish, opt.id);
  }

  const randApp = createRandomizedAppearance(42);
  assert.ok(MATERIAL_FINISH_OPTIONS.some((m) => m.id === randApp.materialFinish));
});

test('E11.2 save migrations preserve materialFinish and upgrade legacy v1 saves without data loss', () => {
  const legacyV1Payload = {
    protagonistName: 'Mito',
    locationKey: 'aldea_brisa',
    companionIds: ['nimbo', 'pixel'],
    playMinutes: 25,
    appearance: {
      hairstyle: 'mito-spiky',
      outfit: 'breeze-jacket',
      accessory: 'dario-compass',
    },
  };

  const migrated = migrateSaveSnapshot(legacyV1Payload, 1);
  assert.equal(migrated.ok, true);
  assert.equal(migrated.migratedFromVersion, 1);
  assert.ok(migrated.snapshot !== null);
  assert.equal(migrated.snapshot.schemaVersion, 2);
  assert.equal(migrated.snapshot.protagonistName, 'Mito');
  assert.equal(migrated.snapshot.appearance.materialFinish, 'matte-cloth');
  assert.equal(migrated.snapshot.appearance.outfit, 'breeze-jacket');
  assert.equal(migrated.snapshot.playMinutes, 25);

  const v2Result = migrateSaveSnapshot(
    {
      ...legacyV1Payload,
      appearance: {
        ...legacyV1Payload.appearance,
        materialFinish: 'craft-leather',
      },
    },
    2
  );
  assert.equal(v2Result.ok, true);
  assert.equal(v2Result.snapshot?.appearance.materialFinish, 'craft-leather');
});
