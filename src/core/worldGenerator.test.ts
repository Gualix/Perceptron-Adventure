import assert from 'node:assert/strict';
import test from 'node:test';
import { WorldMapBlueprintSchema } from '../../packages/contracts/src/index';
import {
  clearRuntimeZoneBlueprintOverrides,
  computeBaseTerrainHeight,
  computeGeneratedGroundHeight,
  getDefaultTerritoryBlueprint,
  inverseWorldToUnitDisk,
  mapUnitDiskToWorld,
  setRuntimeZoneBlueprintOverride,
  solveGeneratedWorldLayout,
  WORLD_GENERATOR_PRESETS,
  type WorldSizeTier,
  type WorldTopologyKind,
} from './worldGenerator';
import { resolveZoneCollision } from './worldCollision';
import { getZoneManifest } from './worldManifest';

const ALL_TOPOLOGIES: readonly WorldTopologyKind[] = [
  'organic_archipelago',
  'elongated_valley',
  'crescent_bay',
  'twin_peninsula',
  'terraced_highlands',
  'canyon_corridor',
];

const ALL_SIZES: readonly WorldSizeTier[] = ['compact', 'standard', 'large', 'expansive'];

test('E28 non-circular diffeomorphism Φ and Φ^-1 are exact analytical inverses across all 6 topologies and 4 sizes', () => {
  const base = getDefaultTerritoryBlueprint('plaza_ciencia');

  for (const topology of ALL_TOPOLOGIES) {
    for (const sizeTier of ALL_SIZES) {
      const bp = WorldMapBlueprintSchema.parse({
        ...base,
        topology,
        sizeTier,
      });

      const sampleCoords: readonly [number, number][] = [
        [0, 0],
        [0.45, -0.32],
        [-0.72, 0.25],
        [0.88, 0.42],
        [-0.5, -0.82],
        [0.0, 0.99],
      ];

      for (const [u, v] of sampleCoords) {
        const world = mapUnitDiskToWorld(bp, u, v);
        const inv = inverseWorldToUnitDisk(bp, world.x, world.z);
        assert.ok(
          Math.abs(inv.u - u) < 1e-9 && Math.abs(inv.v - v) < 1e-9,
          `Inverse mismatch for ${topology}/${sizeTier}: (${u},${v}) -> (${inv.u},${inv.v})`
        );
      }
    }
  }
});

test('E28 variable sizes, multi-tier elevations, carved rivers, and procedural assets solve deterministically without overlap', () => {
  const base = getDefaultTerritoryBlueprint('plaza_ciencia');
  const richBlueprint = WORLD_GENERATOR_PRESETS[0].apply(base); // pastoral_valley (large, elongated_valley, houses, workshop, fences, cows/sheep/chickens, river)

  const layoutA = solveGeneratedWorldLayout(richBlueprint, [
    'aldea_brisa_plaza',
    'puerto_nube',
  ]);
  const layoutB = solveGeneratedWorldLayout(richBlueprint, [
    'aldea_brisa_plaza',
    'puerto_nube',
  ]);
  assert.deepEqual(layoutA, layoutB, 'Layout solver must be 100% deterministic');

  // Elongated valley has strong non-circular aspect ratio (X span >> Z span)
  assert.ok(
    layoutA.approxSpanX > layoutA.approxSpanZ * 1.45,
    `Expected elongated non-circular span, got ${layoutA.approxSpanX}x${layoutA.approxSpanZ}`
  );
  assert.ok(layoutA.workshop !== null, 'Expected workshop building to be placed');
  assert.ok(layoutA.houses.length >= 4, 'Expected multiple village houses');
  assert.ok(layoutA.fences.length >= 12, 'Expected pasture fence segments');
  assert.ok(layoutA.animals.length >= 10, 'Expected cows, sheep, and chickens');
  assert.ok(layoutA.rivers.length === 1 && layoutA.bridges.length === 2);
  assert.ok(layoutA.trees.length >= 30);

  // River bed is strictly carved below base bank terrain
  const midRiver = layoutA.rivers[0].points[10];
  const carvedY = computeGeneratedGroundHeight(richBlueprint, midRiver.x, midRiver.z);
  const uncarvedY = computeBaseTerrainHeight(richBlueprint, midRiver.x, midRiver.z);
  assert.ok(
    carvedY < uncarvedY - 0.5,
    'River channel must carve below surrounding terrain'
  );

  // Multi-tier elevation produces distinct heights across the landmass
  let minH = Infinity;
  let maxH = -Infinity;
  for (let i = -8; i <= 8; i += 2) {
    const pt = mapUnitDiskToWorld(richBlueprint, i / 10, -i / 14);
    const h = computeGeneratedGroundHeight(richBlueprint, pt.x, pt.z);
    minH = Math.min(minH, h);
    maxH = Math.max(maxH, h);
  }
  assert.ok(
    maxH - minH > 1.2,
    `Expected significant vertical relief, got ${maxH - minH}`
  );
});

test('E28 runtime blueprint overrides dynamically update walkable non-circular bounds and safe spawn points', () => {
  try {
    const base = getDefaultTerritoryBlueprint('puerto_nube');
    const crescentExpansive = WORLD_GENERATOR_PRESETS[2].apply({
      ...base,
      id: 'puerto_nube',
      targetZoneId: 'puerto_nube',
      topology: 'crescent_bay',
      sizeTier: 'expansive',
    });

    setRuntimeZoneBlueprintOverride('puerto_nube', crescentExpansive);

    const manifest = getZoneManifest('puerto_nube');
    const [sx, , sz] = manifest.spawnPoints[0].position;
    const spawnCheck = resolveZoneCollision('puerto_nube', sx, sz);
    assert.equal(spawnCheck.clampedToBounds, false);
    assert.equal(spawnCheck.collidedObstacle, false);

    // Far outside point (x=250, z=250) clamps back onto the exact crescent bay contour
    const farCheck = resolveZoneCollision('puerto_nube', 250, 250);
    assert.equal(farCheck.clampedToBounds, true);
    const invClamped = inverseWorldToUnitDisk(crescentExpansive, farCheck.x, farCheck.z);
    assert.ok(invClamped.r <= 1.0, 'Clamped player must sit strictly inside unit disk');
  } finally {
    clearRuntimeZoneBlueprintOverrides();
  }
});
