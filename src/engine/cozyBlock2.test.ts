import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { WorldMapBlueprintSchema } from '../../packages/contracts/src/index';
import {
  buildDefaultBlueprintForTerritoryZone,
  type WorldMapBlueprint,
} from '../core/worldGenerator';
import { ProceduralAssetManager } from './assetManager';
import {
  buildCozyBuntingGarlandGeometry,
  buildCozyFlowerPlanterGeometry,
  buildCozyGableHalfTimberGeometry,
  buildCozyMilkCanPairGeometry,
  buildCozyPastureShelterGeometry,
  buildCozyRaisedCropBedGeometry,
  buildCozyStripedAwningGeometry,
  buildCozySwallowtailBannerGeometry,
  buildCozyWallTimberFrameGeometry,
  buildCozyWaterTroughGeometry,
} from './cozyBlock2Kit';
import {
  buildCozyBroadleafCanopyGeometry,
  buildCozyPineCanopyGeometry,
} from './cozyNatureCatalog';
import {
  buildCozyWaterfallMouthGeometry,
  buildCozyWaterfallSpraySpecs,
  createCozyWaterfallSplashMesh,
  createCozyWaterMaterial,
} from './cozyWaterSystem';
import { DIORAMA_PALETTE_THEMES } from './dioramaProps';
import { buildAldeaBrisaPlazaZone } from './zones/aldeaBrisaPlazaZone';
import { buildGeneratedWorldZone } from './zones/generatedWorldZone';
import { buildSenderoCristalesZone } from './zones/senderoCristalesZone';

function countSceneDrawCalls(root: THREE.Object3D): number {
  let drawCalls = 0;
  root.traverse((obj) => {
    if (
      (obj instanceof THREE.Mesh ||
        obj instanceof THREE.InstancedMesh ||
        obj instanceof THREE.Points ||
        obj instanceof THREE.LineSegments) &&
      obj.visible
    ) {
      drawCalls += 1;
    }
  });
  return drawCalls;
}

function assertStrictMatteAndNoPointLights(
  root: THREE.Object3D,
  label: string,
  strictNewMeshes: readonly (THREE.Mesh | THREE.InstancedMesh)[] = []
): void {
  root.traverse((obj) => {
    assert.ok(
      !(obj instanceof THREE.PointLight),
      `${label}: unexpected PointLight ${obj.name}`
    );
    if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m instanceof THREE.MeshStandardMaterial) {
          assert.ok(
            m.roughness >= 0.65,
            `${label} (${obj.name}): expected matte roughness >= 0.65, got ${m.roughness}`
          );
          assert.ok(
            m.metalness <= 0.16,
            `${label} (${obj.name}): expected matte metalness <= 0.16, got ${m.metalness}`
          );
        }
      }
    }
  });
  for (const mesh of strictNewMeshes) {
    const mat = mesh.material as THREE.MeshStandardMaterial;
    assert.ok(
      mat.roughness >= 0.78 &&
        mat.metalness <= 0.12 &&
        mat.emissive.getHex() === 0x000000,
      `${label} (${mesh.name}): expected strict Bloque 2 matte PBR (roughness >= 0.78, metalness <= 0.12, 0 emissive)`
    );
  }
}

test('Etapa 3: Cozy waterfall mouths (stone_sluice_arch & mossy_rock_lip), multi-tier spray/mist & reducedMotion freeze', () => {
  const sluiceGeo = buildCozyWaterfallMouthGeometry({
    style: 'stone_sluice_arch',
    x: -17.0,
    waterY: -0.25,
    z: 6.4,
    flowAngleY: -Math.PI * 0.65,
    spanWidth: 2.8,
    seed: 101,
  });
  const lipGeo = buildCozyWaterfallMouthGeometry({
    style: 'mossy_rock_lip',
    x: 20.5,
    waterY: -0.4,
    z: 10.2,
    flowAngleY: Math.PI * 0.35,
    spanWidth: 2.6,
    seed: 202,
  });

  for (const [name, geo] of [
    ['stone_sluice_arch', sluiceGeo],
    ['mossy_rock_lip', lipGeo],
  ] as const) {
    const pos = geo.getAttribute('position');
    const col = geo.getAttribute('color');
    const norm = geo.getAttribute('normal');
    assert.ok(pos && pos.count >= 120, `${name}: expected rich faceted geometry`);
    assert.ok(col && col.count === pos.count, `${name}: expected vertex colors`);
    assert.ok(norm && norm.count === pos.count, `${name}: expected vertex normals`);
    geo.dispose();
  }

  const spraySpecs = buildCozyWaterfallSpraySpecs({
    x: 0,
    waterY: 0,
    z: 0,
    flowAngleY: 0,
    spanWidth: 2.6,
    plungeDepth: 6.4,
    seed: 3.1,
  });
  // 3 crest froth curls + 3 mid-curtain spray wisps + 4 lower cloud-sea plunge mist pillows = 10 ribbons
  assert.equal(spraySpecs.length, 10);
  const minY = Math.min(...spraySpecs.map((s) => s.y));
  const maxY = Math.max(...spraySpecs.map((s) => s.y));
  assert.ok(
    maxY > -0.35 && minY < -4.0,
    'Spray specs must span crest down to plunge mist'
  );

  const waterHandle = createCozyWaterMaterial({
    theme: DIORAMA_PALETTE_THEMES.adventure,
    plungeFadeEnabled: true,
  });
  const splashHandle = createCozyWaterfallSplashMesh(
    spraySpecs,
    DIORAMA_PALETTE_THEMES.adventure
  );

  // Active animation advances time; reducedMotion=true freezes uTime
  waterHandle.update(2.4, false);
  splashHandle.update(2.4, false);
  assert.equal(waterHandle.material.uniforms.uTime.value, 2.4);
  assert.equal(splashHandle.material.uniforms.uTime.value, 2.4);

  waterHandle.update(5.8, true);
  splashHandle.update(5.8, true);
  assert.equal(waterHandle.material.uniforms.uTime.value, 2.4);
  assert.equal(splashHandle.material.uniforms.uTime.value, 2.4);

  waterHandle.material.dispose();
  splashHandle.mesh.geometry.dispose();
  splashHandle.material.dispose();
});

test('Etapa 4 & 5 Kit: creamy blossom canopies, raised crop beds, planters, pasture kit & Cozy exterior architectural parts produce grounded vertex-colored geometry', () => {
  const creamCanopy = buildCozyBroadleafCanopyGeometry('florido_crema', 701);
  const sakuraCanopy = buildCozyBroadleafCanopyGeometry('florido', 702);
  const pineCanopy = buildCozyPineCanopyGeometry();

  for (const geo of [creamCanopy, sakuraCanopy, pineCanopy]) {
    const pos = geo.getAttribute('position');
    const col = geo.getAttribute('color');
    assert.ok(pos.count > 100 && col.count === pos.count);
    geo.dispose();
  }

  // Verify grounded below-grade skirts (minY <= -0.1) on raised crop beds, flower planters & pasture kit
  const groundedGeos: readonly [string, THREE.BufferGeometry][] = [
    ['cabbage_bed', buildCozyRaisedCropBedGeometry('cabbage', 11)],
    ['berry_trellis_bed', buildCozyRaisedCropBedGeometry('berry_trellis', 22)],
    ['root_veg_bed', buildCozyRaisedCropBedGeometry('root_veg', 33)],
    ['flower_planter', buildCozyFlowerPlanterGeometry(44)],
    ['pasture_shelter', buildCozyPastureShelterGeometry(55)],
    ['water_trough', buildCozyWaterTroughGeometry()],
    ['milk_cans', buildCozyMilkCanPairGeometry()],
  ];

  for (const [label, geo] of groundedGeos) {
    geo.computeBoundingBox();
    assert.ok(geo.boundingBox !== null);
    assert.ok(
      geo.boundingBox.min.y <= -0.1,
      `${label}: expected grounded below-grade skirt min.y <= -0.1, got ${geo.boundingBox.min.y}`
    );
    assert.ok(
      geo.boundingBox.max.y >= 0.45,
      `${label}: expected proud 3D silhouette max.y >= 0.45, got ${geo.boundingBox.max.y}`
    );
    assert.ok(
      geo.getAttribute('color') !== undefined,
      `${label}: expected vertex colors`
    );
    geo.dispose();
  }

  // Verify Etapa 5 exterior architectural parts (striped awning, half-timber frames, bunting garland, swallowtail Δ banner)
  const archGeos: readonly [string, THREE.BufferGeometry][] = [
    ['striped_awning', buildCozyStripedAwningGeometry({ stripeCount: 5 })],
    ['gable_half_timber', buildCozyGableHalfTimberGeometry(3.2, 1.15)],
    ['wall_half_timber', buildCozyWallTimberFrameGeometry(3.4, 1.9)],
    ['bunting_garland', buildCozyBuntingGarlandGeometry(-2, 3, 0, 2, 3, 0)],
    ['swallowtail_banner', buildCozySwallowtailBannerGeometry()],
  ];

  for (const [label, geo] of archGeos) {
    const pos = geo.getAttribute('position');
    const col = geo.getAttribute('color');
    assert.ok(pos && pos.count >= 36, `${label}: expected multi-part 3D geometry`);
    assert.ok(col && col.count === pos.count, `${label}: expected vertex colors`);
    geo.dispose();
  }
});

test('Aldea Brisa, Sendero de los Cristales & Generated Worlds mount Bloque 2 Cozy features with 0 village palms, < 150 draw calls, strict matte PBR & 0 resource leaks', () => {
  const assetManager = new ProceduralAssetManager();

  // 1. Aldea Brisa Plaza
  const aldea = buildAldeaBrisaPlazaZone({
    assetManager,
    scopeId: 'bloque2_aldea_test',
    theme: DIORAMA_PALETTE_THEMES.adventure,
    quality: 'high',
    isSoftwareWebGL: false,
  });

  const creamCanopies = aldea.root.getObjectByName('AldeaCreamBlossomCanopies') as
    THREE.InstancedMesh | undefined;
  assert.ok(
    creamCanopies instanceof THREE.InstancedMesh && creamCanopies.count >= 4,
    'Aldea Brisa must render instanced creamy-white blossom trees'
  );

  let aldeaBlock2Summary: Record<string, unknown> | undefined;
  aldea.root.traverse((obj) => {
    if (obj.userData?.cozyBlock2Summary) {
      aldeaBlock2Summary = obj.userData.cozyBlock2Summary as Record<string, unknown>;
    }
    assert.ok(
      !obj.name.toLowerCase().includes('palm'),
      `Aldea Brisa must have 0 coconut palm meshes, found ${obj.name}`
    );
  });
  assert.ok(
    aldeaBlock2Summary !== undefined,
    'Expected cozyBlock2Summary on Aldea Brisa'
  );
  assert.equal(aldeaBlock2Summary.waterfallMouthStyle, 'stone_sluice_arch');
  assert.equal(aldeaBlock2Summary.coconutPalmCount, 0);
  assert.deepEqual(aldeaBlock2Summary.raisedCropBeds, [
    'cabbage',
    'berry_trellis',
    'root_veg',
    'cabbage',
  ]);
  assert.equal(aldeaBlock2Summary.hasPastureShelter, true);
  assert.equal(aldeaBlock2Summary.hasWaterTrough, true);
  assert.equal(aldeaBlock2Summary.hasMilkCans, true);
  assert.equal(aldeaBlock2Summary.kioskBuntingGarlands, 6);
  assert.equal(aldeaBlock2Summary.swallowtailBanners, 8);

  const aldeaDc = countSceneDrawCalls(aldea.root);
  assert.ok(aldeaDc < 150, `Expected Aldea Brisa draw calls < 150, got ${aldeaDc}`);
  assertStrictMatteAndNoPointLights(aldea.root, 'Aldea Brisa', [creamCanopies]);

  aldea.applyQuality('low');
  assert.ok(creamCanopies.count >= 2);
  aldea.applyQuality('high');
  assert.ok(creamCanopies.count >= 4);

  aldea.dispose();
  assetManager.disposeScope('bloque2_aldea_test');
  assert.equal(assetManager.getScopeStats().trackedObjectCount, 0);

  // 2. Sendero de los Cristales
  const sendero = buildSenderoCristalesZone({
    assetManager,
    scopeId: 'bloque2_sendero_test',
    theme: DIORAMA_PALETTE_THEMES.adventure,
    quality: 'high',
    isSoftwareWebGL: false,
  });

  const senderoMouth = sendero.root.getObjectByName('BosqueWaterfallMouth');
  const senderoCream = sendero.root.getObjectByName('SenderoCreamBlossomCanopies') as
    THREE.InstancedMesh | undefined;
  assert.ok(
    senderoMouth instanceof THREE.Mesh,
    'Sendero de los Cristales must mount BosqueWaterfallMouth mossy rock lip'
  );
  assert.ok(
    senderoCream instanceof THREE.InstancedMesh && senderoCream.count >= 3,
    'Sendero de los Cristales must mount SenderoCreamBlossomCanopies'
  );
  sendero.root.traverse((obj) => {
    assert.ok(
      !obj.name.toLowerCase().includes('palm'),
      `Sendero must have 0 coconut palm meshes, found ${obj.name}`
    );
  });

  const senderoDc = countSceneDrawCalls(sendero.root);
  assert.ok(senderoDc < 150, `Expected Sendero draw calls < 150, got ${senderoDc}`);
  assertStrictMatteAndNoPointLights(sendero.root, 'Sendero de los Cristales', [
    senderoMouth,
    senderoCream,
  ]);

  sendero.dispose();
  assetManager.disposeScope('bloque2_sendero_test');
  assert.equal(assetManager.getScopeStats().trackedObjectCount, 0);

  // 3. Procedural Generated World (breeze_plaza with waterfall, houses & cattle) — shared by runtime & World Studio 3D preview
  const baseBp = buildDefaultBlueprintForTerritoryZone('aldea_brisa_plaza');
  const villageBp: WorldMapBlueprint = WorldMapBlueprintSchema.parse({
    ...baseBp,
    id: 'cozy_bloque2_generated_village',
    biome: 'breeze_plaza',
    river: {
      ...baseBp.river,
      mode: 'meandering_stream',
      waterfall: true,
    },
  });

  const genZone = buildGeneratedWorldZone({
    zoneId: 'aldea_brisa_plaza',
    blueprint: villageBp,
    connectedZones: ['sendero_cristales'],
    ctx: {
      assetManager,
      scopeId: 'bloque2_generated_test',
      theme: DIORAMA_PALETTE_THEMES.adventure,
      quality: 'high',
      isSoftwareWebGL: false,
    },
  });

  const genMouths = genZone.root.getObjectByName('GeneratedWaterfallMouths');
  const genCozyArch = genZone.root.getObjectByName('GeneratedCozyArchitecturalDetails');
  const genFloridoCrema = genZone.root.getObjectByName(
    'GeneratedCozyFloridoCremaCrowns'
  ) as THREE.InstancedMesh | undefined;
  assert.ok(
    genMouths instanceof THREE.Mesh,
    'Generated world with waterfall must mount GeneratedWaterfallMouths'
  );
  assert.ok(
    genCozyArch instanceof THREE.Mesh,
    'Generated world village must mount GeneratedCozyArchitecturalDetails'
  );
  assert.ok(
    genFloridoCrema instanceof THREE.InstancedMesh && genFloridoCrema.count >= 1,
    'Generated world must include GeneratedCozyFloridoCremaCrowns'
  );
  assert.equal(
    genZone.root.getObjectByName('GeneratedPalmTrunks'),
    undefined,
    'breeze_plaza generated world must have 0 coconut palms'
  );
  assert.equal(
    genZone.root.getObjectByName('GeneratedPalmFronds'),
    undefined,
    'breeze_plaza generated world must have 0 coconut palm fronds'
  );

  const genArchGroup = genZone.root.getObjectByName('GeneratedVillageAndWorkshop');
  assert.ok(genArchGroup instanceof THREE.Group);
  const archMeta = genArchGroup.userData.cozyBlock2Arch as
    { cropBedCount: number; hasPastureKit: boolean } | undefined;
  assert.ok(archMeta !== undefined);
  assert.ok(
    archMeta.cropBedCount >= 1 || archMeta.hasPastureKit,
    'Generated village must ground Cozy rural crop beds and/or pasture kit'
  );

  const genDc = countSceneDrawCalls(genZone.root);
  assert.ok(genDc < 150, `Expected Generated World draw calls < 150, got ${genDc}`);
  assertStrictMatteAndNoPointLights(genZone.root, 'Generated World', [
    genMouths,
    genCozyArch,
    genFloridoCrema,
  ]);

  genZone.dispose();
  assetManager.disposeScope('bloque2_generated_test');
  assert.equal(assetManager.getScopeStats().trackedObjectCount, 0);
});
