import assert from 'node:assert/strict';
import test from 'node:test';
import { ALDEA_BRISA_NARRATIVE_CATALOG } from '../content/narrativeCatalog';
import { LOCALE_CATALOGS } from '../content/locales';
import { SUPPORTED_LOCALES, translateKey } from './i18n';
import {
  createInitialNarrativeState,
  reduceNarrativeState,
  selectNarrativeSnapshot,
} from './narrativeEngine';
import { ALPHA_ZONE_IDS } from './worldManifest';
import {
  bearingDegreesToCardinal,
  buildWorldMinimapSnapshot,
  computeCompassHeading,
  computeWorldBearingDegrees,
  resolveNextZoneHop,
} from './worldMinimap';

test('E18 compass heading maps Three.js character yaw accurately to 8 cardinal directions', () => {
  // North (-Z) => yaw = ±PI => 0° N
  assert.deepEqual(computeCompassHeading(Math.PI), { degrees: 0, cardinal: 'N' });
  assert.deepEqual(computeCompassHeading(-Math.PI), { degrees: 0, cardinal: 'N' });
  // East (+X) => yaw = +PI/2 => 90° E
  assert.deepEqual(computeCompassHeading(Math.PI / 2), { degrees: 90, cardinal: 'E' });
  // South (+Z) => yaw = 0 => 180° S
  assert.deepEqual(computeCompassHeading(0), { degrees: 180, cardinal: 'S' });
  // West (-X) => yaw = -PI/2 => 270° W
  assert.deepEqual(computeCompassHeading(-Math.PI / 2), { degrees: 270, cardinal: 'W' });
  // Diagonals
  assert.equal(bearingDegreesToCardinal(45), 'NE');
  assert.equal(bearingDegreesToCardinal(135), 'SE');
  assert.equal(bearingDegreesToCardinal(225), 'SW');
  assert.equal(bearingDegreesToCardinal(315), 'NW');

  assert.equal(computeWorldBearingDegrees(0, 0, 0, -10), 0);
  assert.equal(computeWorldBearingDegrees(0, 0, 10, 0), 90);
  assert.equal(computeWorldBearingDegrees(0, 0, 0, 10), 180);
  assert.equal(computeWorldBearingDegrees(0, 0, -10, 0), 270);
});

test('E18 resolveNextZoneHop computes shortest multi-hop zone routes across Aldea Brisa', () => {
  assert.equal(resolveNextZoneHop('aldea_brisa_casa', 'aldea_brisa_casa'), null);
  assert.equal(
    resolveNextZoneHop('aldea_brisa_casa', 'aldea_brisa_plaza'),
    'aldea_brisa_plaza'
  );
  // Multi-hop: Casa -> Sendero routes through Plaza
  assert.equal(
    resolveNextZoneHop('aldea_brisa_casa', 'sendero_cristales'),
    'aldea_brisa_plaza'
  );
  assert.equal(
    resolveNextZoneHop('aldea_brisa_plaza', 'sendero_cristales'),
    'sendero_cristales'
  );
  // Reverse multi-hop: Sendero -> Casa routes through Plaza
  assert.equal(
    resolveNextZoneHop('sendero_cristales', 'aldea_brisa_casa'),
    'aldea_brisa_plaza'
  );
});

test('E18 minimap projects same-zone and cross-zone tracked quest objectives deterministically across all 3 zones', () => {
  const initialState = createInitialNarrativeState(ALDEA_BRISA_NARRATIVE_CATALOG);
  const initialSnap = selectNarrativeSnapshot(
    ALDEA_BRISA_NARRATIVE_CATALOG,
    initialState
  );

  // 1. In Casa de Mito, initial objective is inspect_dario_desk (same zone)
  const casaMap = buildWorldMinimapSnapshot({
    zoneId: 'aldea_brisa_casa',
    playerX: 0.2,
    playerZ: 0.8,
    playerYaw: Math.PI,
    trackedQuest: initialSnap.trackedQuest,
  });
  assert.ok(casaMap.walkableShapes.length >= 1);
  assert.ok(casaMap.landmarks.length >= 4);
  assert.ok(casaMap.objectiveGuide);
  assert.equal(casaMap.objectiveGuide.isCrossZone, false);
  assert.equal(casaMap.objectiveGuide.objectiveId, 'obj_inspect_desk');
  assert.equal(
    casaMap.markers.some((m) => m.id === 'inspect_dario_desk' && m.isObjectiveTarget),
    true
  );

  // 2. Complete desk + Alma talk -> next objective is Elara in Plaza
  let state = reduceNarrativeState(ALDEA_BRISA_NARRATIVE_CATALOG, initialState, {
    type: 'DISPATCH_EVENT',
    event: { kind: 'inspect', triggerId: 'inspect_dario_desk' },
  });
  state = reduceNarrativeState(ALDEA_BRISA_NARRATIVE_CATALOG, state, {
    type: 'START_DIALOGUE',
    npcId: 'npc_alma',
  });
  state = reduceNarrativeState(ALDEA_BRISA_NARRATIVE_CATALOG, state, {
    type: 'ADVANCE_DIALOGUE',
    choiceId: 'ready_plaza',
  });
  const afterAlmaSnap = selectNarrativeSnapshot(ALDEA_BRISA_NARRATIVE_CATALOG, state);

  // Still inside Casa -> minimap must guide via portal_casa_to_plaza (cross-zone!)
  const casaCrossMap = buildWorldMinimapSnapshot({
    zoneId: 'aldea_brisa_casa',
    playerX: 0.2,
    playerZ: 0.8,
    playerYaw: 0,
    trackedQuest: afterAlmaSnap.trackedQuest,
  });
  assert.ok(casaCrossMap.objectiveGuide);
  assert.equal(casaCrossMap.objectiveGuide.isCrossZone, true);
  assert.equal(
    casaCrossMap.objectiveGuide.viaPortalLabelKey,
    'interaction.triggers.exitToPlaza.label'
  );
  assert.equal(
    casaCrossMap.markers.some(
      (m) => m.id === 'portal_casa_to_plaza' && m.isObjectiveTarget
    ),
    true
  );

  // Now inside Plaza -> minimap guides directly to Elara (same zone)
  const plazaMap = buildWorldMinimapSnapshot({
    zoneId: 'aldea_brisa_plaza',
    playerX: -3.2,
    playerZ: 6.4,
    playerYaw: 0.7,
    trackedQuest: afterAlmaSnap.trackedQuest,
  });
  assert.ok(plazaMap.objectiveGuide);
  assert.equal(plazaMap.objectiveGuide.isCrossZone, false);
  assert.equal(
    plazaMap.markers.some((m) => m.id === 'npc_talk_npc_elara' && m.isObjectiveTarget),
    true
  );
  // Plaza map includes Windmill, Beacon, Pond, and Cottages as landmarks
  assert.equal(
    plazaMap.landmarks.some((lm) => lm.kind === 'windmill'),
    true
  );
  assert.equal(
    plazaMap.landmarks.some((lm) => lm.kind === 'water'),
    true
  );

  // 3. Every projected point across all 3 zones stays strictly within SVG [0..100] bounds
  for (const zoneId of ALPHA_ZONE_IDS) {
    const map = buildWorldMinimapSnapshot({
      zoneId,
      playerX: 0,
      playerZ: 0,
      playerYaw: 0,
      trackedQuest: afterAlmaSnap.trackedQuest,
    });
    assert.ok(map.player.x >= 0 && map.player.x <= 100);
    assert.ok(map.player.y >= 0 && map.player.y <= 100);
    for (const marker of map.markers) {
      assert.ok(marker.x >= 0 && marker.x <= 100, `Marker ${marker.id} X out of bounds`);
      assert.ok(marker.y >= 0 && marker.y <= 100, `Marker ${marker.id} Y out of bounds`);
    }
  }

  // 4. All 8 compass cardinal keys translate cleanly in all 5 locales
  for (const locale of SUPPORTED_LOCALES) {
    for (const dir of ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const) {
      const key = `minimap.cardinals.${dir}`;
      assert.notEqual(translateKey(LOCALE_CATALOGS, locale.code, key), key);
    }
  }
});
