import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  WorldMapBlueprintSchema,
  WorldPathStyleSchema,
} from '../../packages/contracts/src/index';
import {
  COZY_BALANCED_SPRING_PALETTE,
  COZY_CLASICA_PALETTE,
  COZY_FLORAL_ACCENT_TOKENS,
  COZY_PRIMAVERA_VIVA_PALETTE,
  computeCozyStructureWearFactor,
} from '../core/cozyTerrainPalette';
import {
  createInitialWeatherState,
  evaluateWorldAtmosphere,
} from '../core/weatherSystem';
import {
  buildDefaultBlueprintForTerritoryZone,
  computeGeneratedGroundHeight,
  solveGeneratedWorldLayout,
  type WorldMapBlueprint,
  type WorldPathStyle,
} from '../core/worldGenerator';
import { ProceduralAssetManager } from './assetManager';
import {
  buildCozyFloatingPedestal,
  createDefaultCozyPedestalPalette,
} from './cozyFloatingPedestal';
import { buildScenicArenalHorizon, DIORAMA_PALETTE_THEMES } from './dioramaProps';
import {
  buildGeneratedPathFlagstones,
  resolveBiomeAssetColors,
} from './worldGeneratorAssets';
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

test('Etapa 1: Cozy atmosphere keeps clear & mist fog gentle enough for 95-125 m 3D mountain readability and exposes warm golden-amber-lavender lighting', () => {
  const clearNoon = {
    ...createInitialWeatherState({
      timeCycleMode: 'fixed',
      fixedTimeHour: 13.0,
      weatherMode: 'clear',
      ambientParticlesEnabled: true,
    }),
    fogFactor: 0,
    rainFactor: 0,
  };
  const evalClear = evaluateWorldAtmosphere(clearNoon, {
    zoneId: 'aldea_brisa_plaza',
    ambientParticlesEnabled: true,
  });
  assert.ok(
    evalClear.fogDensity <= 0.0032,
    `Expected clear Cozy daytime fogDensity <= 0.0032, got ${evalClear.fogDensity}`
  );
  // At 105 m distance, Exp2 transmittance exp(-(d * density)^2) stays > 90% so mountain facets remain sharp
  const transmittance105m = Math.exp(-Math.pow(105 * evalClear.fogDensity, 2));
  assert.ok(
    transmittance105m > 0.9,
    `Expected 105 m mountain transmittance > 0.90, got ${transmittance105m}`
  );

  // Warm Cozy Low Poly lighting signature: golden sun (r > b), lavender shadow fill (r & b >= g), upward amber cloud bounce
  assert.ok(
    evalClear.sunColor.r > evalClear.sunColor.b + 0.14,
    'Daytime Cozy sun must be soft golden-cream'
  );
  assert.ok(
    evalClear.hemiGround.r > evalClear.hemiGround.g &&
      evalClear.hemiGround.b > evalClear.hemiGround.g,
    'Daytime hemisphere ground fill must carry soft lavender warmth rather than cold grey or muddy green'
  );
  assert.ok(
    evalClear.bounceIntensity >= 0.25 &&
      evalClear.bounceColor.r > evalClear.bounceColor.b + 0.2 &&
      evalClear.diurnal.bouncePosition[1] < -8,
    'Upward cloud-sea bounce light must be warm amber and positioned below the island pedestal'
  );

  const mistyMorning = {
    ...clearNoon,
    timeOfDayHours: 9.0,
    activeCondition: 'mist' as const,
    fogFactor: 1.0,
  };
  const evalMist = evaluateWorldAtmosphere(mistyMorning, {
    zoneId: 'aldea_brisa_plaza',
    ambientParticlesEnabled: true,
  });
  assert.ok(
    evalMist.fogDensity <= 0.0085,
    `Expected misty Cozy morning fogDensity <= 0.0085, got ${evalMist.fogDensity}`
  );
});

test('Etapa 2: COZY_BALANCED_SPRING_PALETTE & floral tokens expose valid hex tokens and structure wear', () => {
  const hexRegex = /^#[0-9a-fA-F]{6}$/;
  for (const palette of [
    COZY_CLASICA_PALETTE,
    COZY_PRIMAVERA_VIVA_PALETTE,
    COZY_BALANCED_SPRING_PALETTE,
  ]) {
    for (const [key, val] of Object.entries(palette)) {
      assert.match(val, hexRegex, `Invalid hex in palette.${key}: ${val}`);
    }
  }
  for (const [key, val] of Object.entries(COZY_FLORAL_ACCENT_TOKENS)) {
    assert.match(val, hexRegex, `Invalid hex in floralTokens.${key}: ${val}`);
  }
  assert.equal(computeCozyStructureWearFactor(10, 2.5, 0), 0);
  assert.equal(computeCozyStructureWearFactor(1.5, 2.5, 0), 1);
  assert.ok(computeCozyStructureWearFactor(2.6, 2.5, 0) > 0.3);
});

test('Etapa 2+: buildCozyFloatingPedestal sculpts stepped rock cone with buttresses, roots & hanging turf in <= 3 matte PBR draw calls with 0 leaks', () => {
  const assetManager = new ProceduralAssetManager();
  const scopeId = 'test_cozy_pedestal';

  // Non-circular deformed 24-vertex rim polygon + stitched seam points
  const rimPoints: THREE.Vector3[] = [];
  const seamPoints: THREE.Vector3[] = [];
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2;
    const r = 18 + Math.sin(a * 3) * 2.8 + Math.cos(a * 2) * 1.9;
    const y = Math.sin(a * 4) * 0.4;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    rimPoints.push(new THREE.Vector3(x, y, z));
    seamPoints.push(new THREE.Vector3(x * 0.992, y - 0.45, z * 0.992));
  }

  const pedestal = buildCozyFloatingPedestal({
    rimPoints,
    seamPoints,
    seed: 202699,
    includeCliffSpire: true,
    floralVines: true,
    underShardCount: 9,
    palette: createDefaultCozyPedestalPalette({
      crystalAccentHex: '#4fd2db',
    }),
    shouldSkipRimPoint: (_x, z) => z > 16.5,
  });

  assetManager.trackInScope(scopeId, pedestal.group);
  assert.equal(assetManager.getScopeStats().trackedObjectCount, 1);

  let meshCount = 0;
  pedestal.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      meshCount += 1;
      const mat = obj.material as THREE.MeshStandardMaterial;
      assert.ok(
        mat.roughness >= 0.74,
        `Expected matte roughness >= 0.74, got ${mat.roughness}`
      );
      assert.ok(
        mat.metalness <= 0.12,
        `Expected matte metalness <= 0.12, got ${mat.metalness}`
      );
      assert.equal(
        mat.emissive.getHex(),
        0x000000,
        'Expected 0 emissive on matte pedestal'
      );
      assert.ok(
        obj.geometry.getAttribute('color') !== undefined,
        `Expected vertex colors on ${obj.name}`
      );
    }
  });
  assert.equal(
    meshCount,
    3,
    'Expected overhang + stepped cliff spire + under-shards (3 meshes total)'
  );
  assert.ok(pedestal.cliffMesh !== null);
  assert.equal(pedestal.cliffMesh.userData.watertightRim, true);
  assert.equal(pedestal.cliffMesh.userData.stitchedSegments, 24);
  assert.equal(pedestal.cliffMesh.userData.terraceCount, 3);
  assert.ok(
    (pedestal.cliffMesh.userData.buttressCount as number) >= 5,
    `Expected vertical stone buttresses >= 5, got ${pedestal.cliffMesh.userData.buttressCount}`
  );
  assert.ok(
    (pedestal.cliffMesh.userData.rootClusterCount as number) >= 7,
    `Expected exposed woody root clusters >= 7, got ${pedestal.cliffMesh.userData.rootClusterCount}`
  );

  // Verify reducedMotion guard vs bobbing animation
  pedestal.update(1.3, true);
  assert.equal(pedestal.shardsMesh.position.y, 0);
  pedestal.update(1.3, false);
  assert.notEqual(pedestal.shardsMesh.position.y, 0);

  // Verify live palette recoloring updates vertex color buffer cleanly
  const colAttr = pedestal.overhangMesh.geometry.getAttribute(
    'color'
  ) as THREE.BufferAttribute;
  const rBefore = colAttr.getX(0);
  pedestal.applyPalette(
    createDefaultCozyPedestalPalette({
      turfTopHex: '#3c8578',
      turfMidHex: '#2f6e62',
      turfShadeHex: '#214f46',
    })
  );
  assert.notEqual(colAttr.getX(0), rBefore);

  assetManager.disposeScope(scopeId);
  const stats = assetManager.getScopeStats();
  assert.equal(stats.activeScopeCount, 0);
  assert.equal(stats.trackedObjectCount, 0);
});

test('Double-layer volumetric cloud sea (ScenicLowerCloudSea) renders 2 layers of 7-lobe pillows in 1 InstancedMesh and scales cleanly by quality', () => {
  const assetManager = new ProceduralAssetManager();
  const horizon = buildScenicArenalHorizon(DIORAMA_PALETTE_THEMES.adventure);
  assetManager.trackInScope('horizon_cloud_sea_test', horizon.group);

  const cloudSea = horizon.group.getObjectByName('ScenicLowerCloudSea') as
    THREE.InstancedMesh | undefined;
  assert.ok(
    cloudSea instanceof THREE.InstancedMesh,
    'ScenicLowerCloudSea must be a single GPU InstancedMesh'
  );
  assert.equal(cloudSea.userData.cloudLayers, 2);
  assert.equal(cloudSea.userData.lobesPerBank, 7);
  assert.ok(
    (cloudSea.userData.cradleBankCount as number) >= 18 &&
      (cloudSea.userData.valleyBankCount as number) >= 36,
    'Must populate both inner pedestal-cradling and outer valley cloud banks'
  );
  assert.equal(cloudSea.count, 420);

  const mat = cloudSea.material as THREE.MeshStandardMaterial;
  assert.ok(mat.roughness >= 0.74 && mat.metalness <= 0.12);

  // Verify crown lobe (index 0) is warmer/brighter than lavender belly lobe (index 5)
  const crownCol = new THREE.Color();
  const bellyCol = new THREE.Color();
  cloudSea.getColorAt(0, crownCol);
  cloudSea.getColorAt(5, bellyCol);
  assert.ok(
    crownCol.r > bellyCol.r && crownCol.g > bellyCol.g,
    'Upper cumulus crown must be sunlit warmer/brighter than mauve-lavender belly'
  );

  // Quality scaling keeps >= 40 instances even on low quality
  horizon.applyQuality?.('medium');
  assert.equal(cloudSea.count, 315);
  horizon.applyQuality?.('low');
  assert.ok(cloudSea.count >= 40 && cloudSea.count === 210);
  horizon.applyQuality?.('high');
  assert.equal(cloudSea.count, 420);

  horizon.updateSolarLighting(
    new THREE.Vector3(0.4, 0.3, 0.5).normalize(),
    new THREE.Color('#ffb466'),
    new THREE.Color('#f5b176'),
    new THREE.Color('#dca682'),
    0.85
  );
  horizon.update(0.016, 2.4, false);

  assetManager.disposeScope('horizon_cloud_sea_test');
  assert.equal(assetManager.getScopeStats().trackedObjectCount, 0);
});

test('Aldea Brisa and Sendero de los Cristales both mount the unified stepped Cozy pedestal within < 150 draw calls and 0 leaks', () => {
  const assetManager = new ProceduralAssetManager();

  const aldea = buildAldeaBrisaPlazaZone({
    assetManager,
    scopeId: 'aldea_stepped_pedestal_test',
    theme: DIORAMA_PALETTE_THEMES.adventure,
    quality: 'high',
    isSoftwareWebGL: false,
  });
  const aldeaCliff = aldea.root.getObjectByName('AldeaBrisaWatertightCliff') as
    THREE.Mesh | undefined;
  assert.ok(aldeaCliff instanceof THREE.Mesh);
  assert.equal(aldeaCliff.userData.watertightRim, true);
  assert.equal(aldeaCliff.userData.stitchedSegments, 76);
  assert.equal(aldeaCliff.userData.terraceCount, 3);
  const aldeaDc = countSceneDrawCalls(aldea.root);
  assert.ok(aldeaDc < 150, `Expected Aldea Brisa draw calls < 150, got ${aldeaDc}`);
  aldea.dispose();
  assetManager.disposeScope('aldea_stepped_pedestal_test');

  const sendero = buildSenderoCristalesZone({
    assetManager,
    scopeId: 'sendero_stepped_pedestal_test',
    theme: DIORAMA_PALETTE_THEMES.adventure,
    quality: 'high',
    isSoftwareWebGL: false,
  });
  const senderoCliff = sendero.root.getObjectByName('BosqueCliffCollar') as
    THREE.Mesh | undefined;
  assert.ok(senderoCliff instanceof THREE.Mesh);
  assert.equal(senderoCliff.userData.watertightRim, true);
  assert.equal(senderoCliff.userData.terraceCount, 3);
  const senderoDc = countSceneDrawCalls(sendero.root);
  assert.ok(
    senderoDc < 150,
    `Expected Sendero de los Cristales draw calls < 150, got ${senderoDc}`
  );
  sendero.dispose();
  assetManager.disposeScope('sendero_stepped_pedestal_test');

  assert.equal(assetManager.getScopeStats().trackedObjectCount, 0);
});

test('Etapa 2: All 4 Cozy WorldPathStyle variants validate in contract and build 1 merged matte mesh', () => {
  const styles: readonly WorldPathStyle[] = ['curbed', 'cobble', 'dirt', 'mossy_cobble'];
  assert.deepEqual(WorldPathStyleSchema.options, [
    'dirt',
    'cobble',
    'curbed',
    'mossy_cobble',
  ]);

  const defaultBlueprint = buildDefaultBlueprintForTerritoryZone('aldea_brisa_plaza');
  const baseBlueprint: WorldMapBlueprint = WorldMapBlueprintSchema.parse({
    ...defaultBlueprint,
    id: 'cozy_paths_stage2_test',
    sizeTier: 'compact',
    paths: {
      style: 'mossy_cobble',
      width: 1.5,
    },
  });

  const layout = solveGeneratedWorldLayout(baseBlueprint, ['aldea_brisa_plaza']);
  const colors = resolveBiomeAssetColors('breeze_plaza');
  const groundHeightAt = (x: number, z: number) =>
    computeGeneratedGroundHeight(baseBlueprint, x, z);

  for (const style of styles) {
    const mesh = buildGeneratedPathFlagstones(
      layout.paths,
      groundHeightAt,
      layout,
      colors,
      style
    );
    assert.ok(mesh !== null, `Expected non-null path mesh for style ${style}`);
    assert.equal(mesh.name, `GeneratedCozyPathFlagstones_${style}`);
    assert.ok(mesh.geometry.getAttribute('position').count >= 60);
    assert.ok(mesh.geometry.getAttribute('color') !== undefined);
    const mat = mesh.material as THREE.MeshStandardMaterial;
    assert.ok(mat.roughness >= 0.76);
    assert.ok(mat.metalness <= 0.11);
    mesh.geometry.dispose();
    mat.dispose();
  }

  // Also verify full generatedWorldZone builds & disposes cleanly with mossy_cobble + Cozy pedestal
  const assetManager = new ProceduralAssetManager();
  const zone = buildGeneratedWorldZone({
    zoneId: 'aldea_brisa_plaza',
    blueprint: baseBlueprint,
    connectedZones: ['sendero_cristales'],
    ctx: {
      assetManager,
      scopeId: 'zone_cozy_stage2',
      theme: DIORAMA_PALETTE_THEMES.adventure,
      quality: 'medium',
      isSoftwareWebGL: false,
    },
  });
  assert.ok(zone.root.getObjectByName('generated_cozy_rim_overhang') !== undefined);
  assert.ok(zone.root.getObjectByName('generated_cozy_cliff_spire') !== undefined);
  assert.ok(zone.root.getObjectByName('generated_cozy_under_shards') !== undefined);
  zone.update(0.016, 1.5, false);
  zone.applyPalette(DIORAMA_PALETTE_THEMES.dusk);
  zone.dispose();
  assetManager.disposeScope('zone_cozy_stage2');
  assert.equal(assetManager.getScopeStats().trackedObjectCount, 0);
});

test('Refined Cozy honey-gold raking sun, grazing ochre-amber bounce & cozy_facade spatial radiosity preserve strict matte PBR and 0 extra draw calls', () => {
  // 1. Verify midday (13.0) & late-afternoon (16.5) honey-gold raking sun + grazing oblique-upward amber bounce
  const evalMidday = evaluateWorldAtmosphere(
    {
      ...createInitialWeatherState({
        timeCycleMode: 'fixed',
        fixedTimeHour: 13.0,
        weatherMode: 'clear',
        ambientParticlesEnabled: true,
      }),
      fogFactor: 0,
      rainFactor: 0,
    },
    { zoneId: 'aldea_brisa_plaza', ambientParticlesEnabled: true }
  );
  const evalAfternoon = evaluateWorldAtmosphere(
    {
      ...createInitialWeatherState({
        timeCycleMode: 'fixed',
        fixedTimeHour: 16.5,
        weatherMode: 'clear',
        ambientParticlesEnabled: true,
      }),
      fogFactor: 0,
      rainFactor: 0,
    },
    { zoneId: 'aldea_brisa_plaza', ambientParticlesEnabled: true }
  );

  // Diagonal raking afternoon-style sun peak (~42.5 deg -> horizontal raking component > 0.72 even at noon)
  const noonHorizRake = Math.hypot(
    evalMidday.diurnal.lightDirection[0],
    evalMidday.diurnal.lightDirection[2]
  );
  assert.ok(
    noonHorizRake > 0.72 && evalMidday.diurnal.lightDirection[1] < 0.7,
    `Expected diagonal raking sun arc at noon, got dir=${evalMidday.diurnal.lightDirection.join(',')}`
  );

  // Honey-gold sun warmth intensifies from midday into cozy afternoon while keeping lavender ground fill
  assert.ok(
    evalMidday.sunColor.r - evalMidday.sunColor.b > 0.34 &&
      evalAfternoon.sunColor.r - evalAfternoon.sunColor.b >
        evalMidday.sunColor.r - evalMidday.sunColor.b,
    'Afternoon honey-gold sun must be even warmer than midday honey sun'
  );
  assert.ok(
    evalMidday.bounceIntensity >= 0.45 &&
      evalAfternoon.bounceIntensity >= 0.48 &&
      evalMidday.diurnal.bouncePosition[1] === -8.6 &&
      Math.hypot(
        evalMidday.diurnal.bouncePosition[0],
        evalMidday.diurnal.bouncePosition[2]
      ) >
        Math.abs(evalMidday.diurnal.bouncePosition[1]) * 1.8,
    'Bounce light must be grazing oblique-upward onto shaded vertical village facades & eaves'
  );

  // 2. Verify Aldea Brisa architectural facades mount cozy_facade with valid GLSL hooks & strict matte PBR
  const assetManager = new ProceduralAssetManager();
  const aldea = buildAldeaBrisaPlazaZone({
    assetManager,
    scopeId: 'aldea_cozy_facade_test',
    theme: DIORAMA_PALETTE_THEMES.adventure,
    quality: 'high',
    isSoftwareWebGL: false,
  });

  const staticArch = aldea.root.getObjectByName('AldeaBrisaStaticArchProps') as
    THREE.Mesh | undefined;
  const houseFacades = aldea.root.getObjectByName('AldeaBrisaDistinctHouseFacades') as
    THREE.Mesh | undefined;
  assert.ok(staticArch instanceof THREE.Mesh && houseFacades instanceof THREE.Mesh);

  for (const mesh of [staticArch, houseFacades]) {
    const mat = mesh.material as THREE.MeshStandardMaterial;
    assert.equal(mat.userData.cozySurfaceVariant, 'cozy_facade');
    assert.ok(mat.roughness >= 0.74 && mat.metalness <= 0.12);
    assert.equal(mat.emissive.getHex(), 0x000000);

    // Dry-run Three.js standard shader compilation hook to verify clean GLSL injection
    const mockShader = {
      uniforms: THREE.UniformsUtils.clone(THREE.ShaderLib.standard.uniforms),
      vertexShader: THREE.ShaderLib.standard.vertexShader,
      fragmentShader: THREE.ShaderLib.standard.fragmentShader,
    };
    mat.onBeforeCompile(
      mockShader as THREE.WebGLProgramParametersWithUniforms,
      {} as THREE.WebGLRenderer
    );
    assert.ok(mockShader.vertexShader.includes('vCozyWorldNormal'));
    assert.ok(mockShader.fragmentShader.includes('cozyFacadeRadiosityMask'));
    assert.ok(mockShader.fragmentShader.includes('reflectedLight.indirectDiffuse +='));
    assert.ok(mockShader.uniforms.uCozyAmberBounce !== undefined);
    assert.ok(mockShader.uniforms.uCozyLavenderShadow !== undefined);
  }

  const houseUniforms = (houseFacades.material as THREE.MeshStandardMaterial).userData
    .cozyUniforms as {
    uCozyFacadeParams: { value: THREE.Vector3 };
    uCozyAmberBounce: { value: THREE.Color };
  };

  // Golden afternoon boosts spatial amber facade bounce vs deep night scales it down cleanly
  aldea.updateSolarLighting?.(
    new THREE.Vector3(0.76, 0.42, 0.49).normalize(),
    new THREE.Color('#ffd17d'),
    new THREE.Color('#f7c07e'),
    new THREE.Color('#e8d5be'),
    0.85
  );
  const goldenStrength = houseUniforms.uCozyFacadeParams.value.z;
  assert.ok(
    goldenStrength > 1.05,
    `Expected golden-hour facade bounce > 1.05, got ${goldenStrength}`
  );

  aldea.updateSolarLighting?.(
    new THREE.Vector3(-0.3, -0.45, -0.4).normalize(),
    new THREE.Color('#7ca3d4'),
    new THREE.Color('#23324d'),
    new THREE.Color('#1a2538'),
    0.0
  );
  const nightStrength = houseUniforms.uCozyFacadeParams.value.z;
  assert.ok(
    nightStrength < 0.3,
    `Expected night facade bounce < 0.30, got ${nightStrength}`
  );

  // Frost palette softens warm amber bounce automatically
  aldea.applyPalette(DIORAMA_PALETTE_THEMES.frost);
  assert.ok(houseUniforms.uCozyFacadeParams.value.z < 0.75);
  aldea.applyPalette(DIORAMA_PALETTE_THEMES.adventure);
  assert.ok(houseUniforms.uCozyFacadeParams.value.z > 0.95);

  assert.ok(countSceneDrawCalls(aldea.root) < 150);
  aldea.dispose();
  assetManager.disposeScope('aldea_cozy_facade_test');

  // 3. Verify Generated World Village Architecture also mounts cozy_facade and responds to solar lighting
  const genBlueprint = buildDefaultBlueprintForTerritoryZone('aldea_brisa_plaza');
  const genZone = buildGeneratedWorldZone({
    zoneId: 'aldea_brisa_plaza',
    blueprint: genBlueprint,
    connectedZones: ['sendero_cristales'],
    ctx: {
      assetManager,
      scopeId: 'gen_cozy_facade_test',
      theme: DIORAMA_PALETTE_THEMES.adventure,
      quality: 'medium',
      isSoftwareWebGL: false,
    },
  });
  const genArchGroup = genZone.root.getObjectByName('GeneratedVillageAndWorkshop');
  assert.ok(genArchGroup instanceof THREE.Group);
  let cozyFacadeMeshCount = 0;
  genArchGroup.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const mat = obj.material as THREE.MeshStandardMaterial;
      if (mat.userData.cozySurfaceVariant === 'cozy_facade') {
        cozyFacadeMeshCount += 1;
        assert.ok(mat.roughness >= 0.74 && mat.metalness <= 0.12);
        assert.equal(mat.emissive.getHex(), 0x000000);
      }
    }
  });
  assert.ok(
    cozyFacadeMeshCount >= 1 && cozyFacadeMeshCount <= 2,
    `Expected 1..2 unified cozy_facade architectural mesh(es), got ${cozyFacadeMeshCount}`
  );
  genZone.updateSolarLighting?.(
    new THREE.Vector3(0.72, 0.45, 0.52).normalize(),
    new THREE.Color('#ffd17d'),
    new THREE.Color('#f7c07e'),
    new THREE.Color('#e8d5be'),
    0.75
  );
  assert.ok(countSceneDrawCalls(genZone.root) < 150);
  genZone.dispose();
  assetManager.disposeScope('gen_cozy_facade_test');
  assert.equal(assetManager.getScopeStats().trackedObjectCount, 0);
});
