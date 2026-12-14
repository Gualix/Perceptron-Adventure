import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { WorldMapBlueprintSchema } from '../../packages/contracts/src/index';
import {
  buildDefaultBlueprintForTerritoryZone,
  solveGeneratedWorldLayout,
  type WorldBiomeKind,
  type WorldMapBlueprint,
} from '../core/worldGenerator';
import { ProceduralAssetManager } from './assetManager';
import { COZY_CIVIC_BUILDING_IDS, type CozyCivicBuildingId } from './cozyCivicBuildings';
import {
  COZY_HOUSE_ARCHETYPE_IDS,
  type CozyHouseArchetypeId,
} from './cozyHouseArchetypes';
import { DIORAMA_PALETTE_THEMES } from './dioramaProps';
import {
  resolveGeneratedHouseArchetype,
  resolveGeneratedSecondaryCivicArchetype,
  resolveGeneratedWorkshopCivicArchetype,
  type GeneratedCozyArchitectureMetadata,
} from './worldGeneratorAssets';
import { buildGeneratedWorldZone } from './zones/generatedWorldZone';

function countDrawCalls(root: THREE.Object3D): number {
  let dc = 0;
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.visible) {
      dc += 1;
    }
  });
  return dc;
}

test('Etapa 4: deterministic selectors cover all 6 Cozy houses and all 6 Cozy civic buildings across biomes and seeds', () => {
  const seenHouses = new Set<CozyHouseArchetypeId>();
  for (const style of ['cottage', 'two_story', 'l_wing'] as const) {
    for (let idx = 0; idx < 6; idx += 1) {
      const a = resolveGeneratedHouseArchetype(style, idx, 42);
      const b = resolveGeneratedHouseArchetype(style, idx, 42);
      assert.equal(a, b, 'House archetype selection must be deterministic');
      seenHouses.add(a);
    }
  }
  for (const archetype of COZY_HOUSE_ARCHETYPE_IDS) {
    assert.ok(
      seenHouses.has(archetype),
      `Generated selector must reach Cozy house archetype ${archetype}`
    );
  }

  const biomes: readonly WorldBiomeKind[] = [
    'breeze_plaza',
    'vector_peaks',
    'glacial_valley',
    'thermo_forge',
    'synaptic_isle',
    'fractal_garden',
    'silence_citadel',
  ];
  const seenCivics = new Set<CozyCivicBuildingId>();
  for (const biome of biomes) {
    for (const seed of [10, 11, 12]) {
      const workshopCivic = resolveGeneratedWorkshopCivicArchetype(biome, seed);
      const secondaryCivic = resolveGeneratedSecondaryCivicArchetype(
        biome,
        seed,
        workshopCivic
      );
      assert.notEqual(
        secondaryCivic,
        workshopCivic,
        `Secondary civic landmark must not duplicate workshop civic (${workshopCivic}) in ${biome}`
      );
      seenCivics.add(workshopCivic);
      seenCivics.add(secondaryCivic);
    }
  }
  for (const civic of COZY_CIVIC_BUILDING_IDS) {
    assert.ok(
      seenCivics.has(civic),
      `Generated selectors must reach Cozy civic building ${civic}`
    );
  }
});

test('Etapa 4: generated sloped worlds build Cozy houses & civic buildings in <= 2 architecture DC, strict matte PBR, and 0 leaks', () => {
  const baseBp = buildDefaultBlueprintForTerritoryZone('aldea_brisa_plaza');
  const slopedBp: WorldMapBlueprint = WorldMapBlueprintSchema.parse({
    ...baseBp,
    id: 'etapa4_sloped_highlands_test',
    seed: 1337,
    biome: 'vector_peaks',
    topology: 'terraced_highlands',
    elevation: {
      ...baseBp.elevation,
      profile: 'stepped_plateaus',
    },
    assets: {
      ...baseBp.assets,
      includeWorkshop: true,
      housesCount: 6,
      houseVariety: 'mixed',
    },
  });

  const layout = solveGeneratedWorldLayout(slopedBp);
  assert.ok(layout.houses.length >= 4, 'Test blueprint should place at least 4 houses');
  assert.ok(layout.workshop !== null, 'Test blueprint should place a workshop');

  const assetManager = new ProceduralAssetManager();
  const zone = buildGeneratedWorldZone({
    zoneId: 'aldea_brisa_plaza',
    blueprint: slopedBp,
    connectedZones: ['sendero_cristales'],
    ctx: {
      assetManager,
      scopeId: 'etapa4_sloped_test',
      theme: DIORAMA_PALETTE_THEMES.adventure,
      quality: 'high',
      isSoftwareWebGL: false,
    },
  });

  const archGroup = zone.root.getObjectByName('GeneratedVillageAndWorkshop');
  assert.ok(archGroup instanceof THREE.Group, 'GeneratedVillageAndWorkshop must exist');

  const archDc = countDrawCalls(archGroup);
  assert.ok(
    archDc <= 2,
    `Cozy unified architecture group must stay <= 2 DC (1 merged mesh + optional gear), got ${archDc}`
  );

  const cozyMesh = archGroup.getObjectByName('GeneratedCozyArchitecturalDetails');
  assert.ok(
    cozyMesh instanceof THREE.Mesh,
    'GeneratedCozyArchitecturalDetails must exist'
  );
  const posAttr = cozyMesh.geometry.getAttribute('position');
  const colAttr = cozyMesh.geometry.getAttribute('color');
  assert.ok(
    posAttr && posAttr.count > 1000,
    'Merged Cozy architecture must have rich vertices'
  );
  assert.ok(
    colAttr && colAttr.count === posAttr.count,
    'Merged Cozy architecture must have vertex colors'
  );
  for (let i = 0; i < posAttr.count; i += 23) {
    assert.ok(
      Number.isFinite(posAttr.getX(i)) &&
        Number.isFinite(posAttr.getY(i)) &&
        Number.isFinite(posAttr.getZ(i)),
      'Cozy generated architecture must contain zero NaN/Infinity vertices'
    );
  }

  const meta = archGroup.userData.cozyArchitecture as
    GeneratedCozyArchitectureMetadata | undefined;
  assert.ok(meta !== undefined, 'cozyArchitecture metadata must be recorded');
  assert.equal(
    meta.totalBuildings,
    layout.houses.length + (layout.workshop ? 1 : 0),
    'All placed houses and workshop must be built as Cozy buildings'
  );
  assert.ok(
    meta.civicArchetypes.length >= 2,
    'Towns with >= 4 houses + workshop must include both primary workshop and secondary civic landmark'
  );
  assert.ok(
    new Set(meta.houseArchetypes).size >= 2,
    'Mixed generated town must showcase multiple Cozy house archetypes'
  );

  // Strict matte PBR & 0 PointLights audit on architecture group + total zone DC budget
  let pointLightCount = 0;
  zone.root.traverse((obj) => {
    if (obj instanceof THREE.PointLight) {
      pointLightCount += 1;
    }
    if (obj instanceof THREE.Mesh && obj.parent === archGroup) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (mat instanceof THREE.MeshStandardMaterial) {
          assert.ok(
            mat.roughness >= 0.74,
            `Expected matte roughness >= 0.74, got ${mat.roughness}`
          );
          assert.ok(
            mat.metalness <= 0.12,
            `Expected matte metalness <= 0.12, got ${mat.metalness}`
          );
          assert.ok(
            mat.emissive.getHex() === 0 || mat.emissiveIntensity === 0,
            'Emissive color must stay black (0) or intensity 0'
          );
        }
      }
    }
  });
  assert.equal(pointLightCount, 0, 'Generated world must have 0 PointLights');

  const totalDc = countDrawCalls(zone.root);
  assert.ok(totalDc < 150, `Total generated world DC must be < 150, got ${totalDc}`);

  zone.dispose();
  assetManager.disposeScope('etapa4_sloped_test');
  assert.equal(
    assetManager.getScopeStats().trackedObjectCount,
    0,
    '0 leaks after dispose'
  );
});
