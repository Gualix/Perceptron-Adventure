import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALPHA_ZONE_IDS,
  WORLD_ZONE_MANIFEST,
  evaluateZoneTransitionLeak,
  getZoneManifest,
  isWorldZoneId,
  resolveZoneSpawnPoint,
  validateWorldManifest,
  type ResourceLedgerSnapshot,
} from './worldManifest';

test('E15 world manifest validates all three Alpha zones with symmetric connections and valid asset slots', () => {
  const result = validateWorldManifest();
  assert.equal(
    result.ok,
    true,
    `Unexpected manifest errors: ${result.errors.join('; ')}`
  );
  assert.deepEqual(ALPHA_ZONE_IDS, [
    'aldea_brisa_casa',
    'aldea_brisa_plaza',
    'sendero_cristales',
    'bosque_datos',
  ]);

  for (const zoneId of ALPHA_ZONE_IDS) {
    const zone = WORLD_ZONE_MANIFEST[zoneId];
    assert.equal(zone.territoryId, 'territorios_brisa');
    assert.ok(zone.connectedZones.length >= 1);
    assert.ok(zone.requiredSlots.length >= 1);
    assert.ok(zone.spawnPoints.length >= 2);
    assert.ok(zone.resourceBudget.maxDrawCalls > 0);
    assert.ok(zone.resourceBudget.maxTriangles > 0);
  }
});

test('E15 isWorldZoneId and resolveZoneSpawnPoint resolve defaults, IDs, safePointIds, and fallbacks', () => {
  assert.equal(isWorldZoneId('aldea_brisa_casa'), true);
  assert.equal(isWorldZoneId('aldea_brisa_plaza'), true);
  assert.equal(isWorldZoneId('sendero_cristales'), true);
  assert.equal(isWorldZoneId('unknown_zone'), false);
  assert.equal(isWorldZoneId(null), false);

  const defaultCasa = resolveZoneSpawnPoint('aldea_brisa_casa');
  assert.equal(defaultCasa.id, 'mito_desk');
  assert.equal(defaultCasa.safePointId, 'casa_mito_escritorio');

  const bySpawnId = resolveZoneSpawnPoint('aldea_brisa_plaza', 'from_sendero');
  assert.equal(bySpawnId.safePointId, 'arco_norte_brisa');

  const bySafePoint = resolveZoneSpawnPoint('sendero_cristales', 'claro_nimbo');
  assert.equal(bySafePoint.id, 'resonance_clearing');

  const fallback = resolveZoneSpawnPoint('sendero_cristales', 'non_existent_spawn');
  assert.equal(fallback.id, 'trailhead');
  assert.equal(getZoneManifest('sendero_cristales').kind, 'trail');
});

test('E15 evaluateZoneTransitionLeak passes on zero geometry/texture delta and single active scope', () => {
  const baseline: ResourceLedgerSnapshot = {
    zoneId: 'aldea_brisa_plaza',
    geometries: 28,
    textures: 4,
    activeScopes: 1,
    trackedObjects: 6,
    transitionCount: 1,
  };
  const finalSnapshot: ResourceLedgerSnapshot = {
    zoneId: 'aldea_brisa_plaza',
    geometries: 28,
    textures: 4,
    activeScopes: 1,
    trackedObjects: 6,
    transitionCount: 6,
  };

  const evalResult = evaluateZoneTransitionLeak(baseline, finalSnapshot);
  assert.equal(evalResult.passed, true);
  assert.equal(evalResult.deltaGeometries, 0);
  assert.equal(evalResult.deltaTextures, 0);
  assert.equal(evalResult.activeScopesAfter, 1);
  assert.deepEqual(evalResult.reasons, []);
});

test('E15 evaluateZoneTransitionLeak flags geometry, texture, scope, and zone-mismatch leaks', () => {
  const baseline: ResourceLedgerSnapshot = {
    zoneId: 'aldea_brisa_plaza',
    geometries: 28,
    textures: 4,
    activeScopes: 1,
    trackedObjects: 6,
    transitionCount: 1,
  };
  const leakedSnapshot: ResourceLedgerSnapshot = {
    zoneId: 'sendero_cristales',
    geometries: 31,
    textures: 6,
    activeScopes: 3,
    trackedObjects: 18,
    transitionCount: 6,
  };

  const evalResult = evaluateZoneTransitionLeak(baseline, leakedSnapshot);
  assert.equal(evalResult.passed, false);
  assert.equal(evalResult.deltaGeometries, 3);
  assert.equal(evalResult.deltaTextures, 2);
  assert.equal(evalResult.activeScopesAfter, 3);
  assert.equal(evalResult.reasons.length, 4);
});
