import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_WORLD_ZONE_IDS,
  TERRITORIES_CATALOG,
  TERRITORY_LOCATION_DOSSIERS,
  validateTerritoryAtlas,
} from './territoryAtlas';
import { getZoneManifest, validateWorldManifest } from './worldManifest';
import { getZoneNavigationLayout, resolveZoneCollision } from './worldCollision';
import { buildWorldMinimapSnapshot } from './worldMinimap';

test('E24 Gate: 5 territories and 26 canonical locations (5+6+5+6+4) form a symmetric, connected archipelago', () => {
  const atlasValidation = validateTerritoryAtlas();
  assert.equal(
    atlasValidation.ok,
    true,
    `Atlas errors: ${atlasValidation.errors.join('; ')}`
  );
  assert.equal(atlasValidation.totalLocations, 26);
  assert.equal(TERRITORIES_CATALOG.length, 5);
  assert.equal(ALL_WORLD_ZONE_IDS.length, 26);

  const manifestValidation = validateWorldManifest();
  assert.equal(
    manifestValidation.ok,
    true,
    `Manifest errors: ${manifestValidation.errors.join('; ')}`
  );

  // All 7 canonical Primaries are mapped to their canonical encounter islands
  const encounteredPrimaries = new Set(
    TERRITORY_LOCATION_DOSSIERS.map((d) => d.primaryEncounterId).filter(Boolean)
  );
  assert.equal(encounteredPrimaries.size, 7);
});

test('E24 all 26 zones have valid walkable spawns, collision layouts, and minimap projections', () => {
  for (const zoneId of ALL_WORLD_ZONE_IDS) {
    const manifest = getZoneManifest(zoneId);
    const layout = getZoneNavigationLayout(zoneId);
    assert.ok(layout.triggers.length >= 1, `${zoneId} must have at least 1 trigger`);

    for (const spawn of manifest.spawnPoints) {
      const res = resolveZoneCollision(zoneId, spawn.position[0], spawn.position[2]);
      const drift = Math.hypot(res.x - spawn.position[0], res.z - spawn.position[2]);
      assert.ok(
        drift < 0.05,
        `Spawn ${spawn.id} in ${zoneId} must be walkable & obstacle-free (drift=${drift.toFixed(3)})`
      );
    }

    const minimap = buildWorldMinimapSnapshot({
      zoneId,
      playerX: manifest.spawnPoints[0].position[0],
      playerZ: manifest.spawnPoints[0].position[2],
      playerYaw: manifest.spawnPoints[0].yawRadians,
      trackedQuest: null,
    });
    assert.equal(minimap.zoneId, zoneId);
    assert.ok(minimap.markers.length >= 1);
  }
});
