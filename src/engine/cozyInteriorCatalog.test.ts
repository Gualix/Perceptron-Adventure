import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  WorldMapBlueprintSchema,
  type WorldBiomeKind,
} from '../../packages/contracts/src/index';
import { LOCALE_CATALOGS } from '../content/locales';
import {
  BIOME_INTERIOR_PROFILES,
  computeInteriorVariantStructuralKey,
  COZY_INTERIOR_THEMES,
  createDefaultWorldInteriorKit,
  DEFAULT_INTERIOR_MODULE_OVERRIDES,
  DEFAULT_INTERIOR_VARIANT_SEED,
  getBiomeInteriorSwatches,
  getCozyInteriorTheme,
  hasCustomInteriorModuleOverrides,
  INTERIOR_ARCHETYPE_IDS,
  INTERIOR_BOOKCASE_CURIO_SETS,
  INTERIOR_HEADBOARD_STYLES,
  INTERIOR_HEARTH_STORAGE_STYLES,
  INTERIOR_RUG_MOTIF_VARIANTS,
  INTERIOR_TABLE_CENTERPIECES,
  isValidInteriorArchetype,
  normalizeWorldInteriorKit,
  resolveCozyInteriorTheme,
  resolveCozyInteriorVariant,
  resolveInteriorLightingProfile,
} from '../core/cozyInteriorThemes';
import { SUPPORTED_LOCALES } from '../core/i18n';
import { getDefaultTerritoryBlueprint } from '../core/worldGenerator';
import { ProceduralAssetManager } from './assetManager';
import {
  addCozyWindowToBatch,
  addCraftedBulletinBoardToBatch,
  addCraftedHollowBookcaseToBatch,
  CozyVertexColorBatch,
  createBeveledSlabGeometry,
  createCozyInteriorMaterialKit,
  createTurnedDiscGeometry,
  createTurnedWoodLegGeometry,
} from './cozyInteriorCatalog';
import { DIORAMA_PALETTE_THEMES } from './dioramaProps';
import { disposeObject3DTree } from './webglRuntime';
import { buildAldeaBrisaCasaZone } from './zones/aldeaBrisaCasaZone';

function countScenePointLights(root: THREE.Object3D): {
  count: number;
  shadowCasting: number;
} {
  let count = 0;
  let shadowCasting = 0;
  root.traverse((obj) => {
    if (obj instanceof THREE.PointLight) {
      count += 1;
      if (obj.castShadow) {
        shadowCasting += 1;
      }
    }
  });
  return { count, shadowCasting };
}

test('Cozy Low Poly Interior themes define 5 distinct building archetypes and deterministic seed variants', () => {
  assert.deepEqual(INTERIOR_ARCHETYPE_IDS, [
    'home',
    'laboratory',
    'workshop',
    'shop',
    'library',
  ]);

  const bannerMotifs = new Set<string>();
  const paintingMotifs = new Set<string>();

  for (const id of INTERIOR_ARCHETYPE_IDS) {
    assert.equal(isValidInteriorArchetype(id), true);
    const theme = getCozyInteriorTheme(id);
    assert.equal(theme, COZY_INTERIOR_THEMES[id]);
    assert.equal(theme.woodFloorPlankTints.length, 4);
    assert.equal(theme.bookPalette.length, 6);
    bannerMotifs.add(theme.bannerMotif);
    paintingMotifs.add(theme.paintingMotif);
  }

  assert.equal(bannerMotifs.size, 5);
  assert.equal(paintingMotifs.size, 5);
  assert.equal(isValidInteriorArchetype('unknown_room'), false);

  // Canonical Casa de Mito seed matches the reference Cozy Low Poly styling
  const canonicalHome = resolveCozyInteriorVariant('home', DEFAULT_INTERIOR_VARIANT_SEED);
  assert.equal(canonicalHome.headboardStyle, 'arched_crest');
  assert.equal(canonicalHome.hearthStorageStyle, 'woven_basket');
  assert.equal(canonicalHome.bookcaseCurioSet, 'armillary_hourglass');
  assert.equal(canonicalHome.tableCenterpiece, 'daisy_vase');
  assert.equal(canonicalHome.rugMotifVariant, 'nested_diamond');
  assert.equal(canonicalHome.hasMacrameHangingPlant, true);
  assert.equal(canonicalHome.hasMantelRunner, true);
  assert.equal(canonicalHome.hasBookcaseBanner, true);
  assert.equal(canonicalHome.hasCushionedChairs, true);

  // Different seeds generate diverse, deterministic variants
  const headboards = new Set<string>();
  const rugMotifs = new Set<string>();
  const curios = new Set<string>();
  for (const seed of [101, 202, 307, 419, 523, 641, 777, 889]) {
    const vA = resolveCozyInteriorVariant('home', seed);
    const vB = resolveCozyInteriorVariant('home', seed);
    assert.deepEqual(vA, vB);
    headboards.add(vA.headboardStyle);
    rugMotifs.add(vA.rugMotifVariant);
    curios.add(vA.bookcaseCurioSet);
  }
  assert.ok(headboards.size >= 2);
  assert.ok(rugMotifs.size >= 2);
  assert.ok(curios.size >= 2);
});

test('Interior lighting profile scales PointLights cleanly across Low/Medium/High and Software WebGL', () => {
  const high = resolveInteriorLightingProfile('high', false);
  const medium = resolveInteriorLightingProfile('medium', false);
  const low = resolveInteriorLightingProfile('low', false);
  const softwareHigh = resolveInteriorLightingProfile('high', true);

  assert.equal(high.localPointLightCount, 3);
  assert.equal(medium.localPointLightCount, 2);
  assert.equal(low.localPointLightCount, 0);
  assert.equal(softwareHigh.localPointLightCount, 0);
  assert.ok(low.shaderHaloBoost > high.shaderHaloBoost);
  assert.ok(softwareHigh.shaderHaloBoost > medium.shaderHaloBoost);
});

test('Casa de Mito Cozy Low Poly interior upholds matte PBR, contact shadows, scalable local lights, cutaway, low DC, and clean disposal', () => {
  const assetManager = new ProceduralAssetManager();
  const scopeId = 'test:cozy_casa';
  const zone = buildAldeaBrisaCasaZone({
    assetManager,
    scopeId,
    theme: DIORAMA_PALETTE_THEMES.adventure,
    quality: 'high',
    isSoftwareWebGL: false,
    interiorArchetype: 'home',
    interiorVariantSeed: DEFAULT_INTERIOR_VARIANT_SEED,
  });

  // Preserved ground heights (floor y = 0.14 indoors, -0.23 exterior)
  assert.ok(Math.abs(zone.groundHeightAt(0, 0) - 0.14) < 0.001);
  assert.ok(Math.abs(zone.groundHeightAt(-4.4, -3.5) - 0.14) < 0.001);
  assert.ok(Math.abs(zone.groundHeightAt(0, 4.8) - 0.14) < 0.001);
  assert.ok(Math.abs(zone.groundHeightAt(9.5, 0) - -0.23) < 0.001);

  let meshCount = 0;
  let shaderMaterialCount = 0;
  let hasContactShadows = false;
  const wallGroups: Record<string, THREE.Object3D> = {};

  zone.root.traverse((obj) => {
    if (obj.name === 'cozy_contact_shadows') {
      hasContactShadows = true;
    }
    if (obj.name.startsWith('casa_wall_')) {
      wallGroups[obj.name] = obj;
    }
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) {
      return;
    }
    meshCount += 1;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (mat instanceof THREE.MeshStandardMaterial) {
        assert.ok(
          mat.roughness >= 0.74,
          `Expected matte roughness >= 0.74, got ${mat.roughness}`
        );
        assert.ok(
          mat.metalness <= 0.12,
          `Expected low metalness <= 0.12, got ${mat.metalness}`
        );
        assert.equal(mat.emissive.getHex(), 0x000000);
      } else if (mat instanceof THREE.ShaderMaterial) {
        shaderMaterialCount += 1;
      }
    }
  });

  assert.equal(hasContactShadows, true);
  assert.ok(
    shaderMaterialCount >= 7,
    `Expected >= 7 warm + contact shadow shader meshes, got ${shaderMaterialCount}`
  );
  assert.ok(meshCount < 55, `Expected < 55 meshes (draw calls), got ${meshCount}`);
  assert.ok(zone.getInstanceCount() >= 75);

  // Scalable real localized warm lights (0 shadow-casting PointLights!)
  assert.equal(zone.getLocalPointLightCount?.(), 3);
  assert.deepEqual(countScenePointLights(zone.root), { count: 3, shadowCasting: 0 });

  zone.applyQuality('medium');
  assert.equal(zone.getLocalPointLightCount?.(), 2);
  assert.deepEqual(countScenePointLights(zone.root), { count: 2, shadowCasting: 0 });

  zone.applyQuality('low');
  assert.equal(zone.getLocalPointLightCount?.(), 0);
  assert.deepEqual(countScenePointLights(zone.root), { count: 0, shadowCasting: 0 });

  zone.applyQuality('high');
  assert.equal(zone.getLocalPointLightCount?.(), 3);

  // Verify all 4 upper cutaway walls exist and hide automatically with 360° camera
  assert.deepEqual(Object.keys(wallGroups).sort(), [
    'casa_wall_east_upper',
    'casa_wall_north_upper',
    'casa_wall_south_upper',
    'casa_wall_west_upper',
  ]);

  const target = new THREE.Vector3(0, 1.15, 0);
  zone.updateCameraView?.(new THREE.Vector3(0, 3.2, 5.2), target);
  assert.equal(wallGroups.casa_wall_south_upper.visible, false);
  assert.equal(wallGroups.casa_wall_north_upper.visible, true);
  assert.equal(wallGroups.casa_wall_west_upper.visible, true);
  assert.equal(wallGroups.casa_wall_east_upper.visible, true);

  zone.updateCameraView?.(new THREE.Vector3(0, 3.2, -5.2), target);
  assert.equal(wallGroups.casa_wall_north_upper.visible, false);
  assert.equal(wallGroups.casa_wall_south_upper.visible, true);

  // Solar, weather & animation updates execute smoothly (both animated and reducedMotion)
  zone.updateSolarLighting?.(
    new THREE.Vector3(0.4, 0.7, 0.5),
    new THREE.Color('#ffdfb0'),
    new THREE.Color('#f7e4bc'),
    new THREE.Color('#efe3ce'),
    0.6,
    0.35
  );
  zone.update(0.016, 1.5, false);
  zone.update(0.016, 2.0, true);

  // Live 5-archetype switching updates archetype & warm lighting bias cleanly
  for (const archetypeId of INTERIOR_ARCHETYPE_IDS) {
    zone.setInteriorArchetype?.(archetypeId);
    assert.equal(zone.getInteriorArchetype?.(), archetypeId);
    const bias = zone.getInteriorLightingBias?.();
    assert.equal(bias?.sunTint, COZY_INTERIOR_THEMES[archetypeId].interiorSunTint);
    assert.equal(
      bias?.bounceGround,
      COZY_INTERIOR_THEMES[archetypeId].interiorBounceGround
    );
  }

  // Deterministic cleanup leaves 0 active asset scopes
  zone.dispose();
  disposeObject3DTree(zone.root);
  assetManager.disposeScope(scopeId);
  assert.equal(assetManager.getScopeStats().activeScopeCount, 0);
});

test('Software WebGL interior build automatically falls back to 0 PointLights and seeded variants dispose cleanly', () => {
  const assetManager = new ProceduralAssetManager();
  for (const [idx, seed] of [101, 307, 889].entries()) {
    const scopeId = `test:cozy_sw_${idx}`;
    const zone = buildAldeaBrisaCasaZone({
      assetManager,
      scopeId,
      theme: DIORAMA_PALETTE_THEMES.dusk,
      quality: 'high',
      isSoftwareWebGL: true,
      interiorArchetype: INTERIOR_ARCHETYPE_IDS[idx % INTERIOR_ARCHETYPE_IDS.length],
      interiorVariantSeed: seed,
    });
    assert.equal(zone.getInteriorVariantSeed?.(), seed);
    assert.equal(zone.getLocalPointLightCount?.(), 0);
    assert.deepEqual(countScenePointLights(zone.root), { count: 0, shadowCasting: 0 });
    zone.dispose();
    disposeObject3DTree(zone.root);
    assetManager.disposeScope(scopeId);
  }
  assert.equal(assetManager.getScopeStats().activeScopeCount, 0);
});

test('Cozy interior material kit swaps procedural textures and updates window vistas cleanly without leaks', () => {
  const kit = createCozyInteriorMaterialKit('home', 101);
  const initialRugTex = kit.mainRugMat.map;
  const initialBannerTex = kit.bannerMat.map;
  const initialVistaTex = kit.windowVistaMat.map;

  kit.applyArchetype('library', 307);
  assert.equal(kit.archetype, 'library');
  assert.notEqual(kit.mainRugMat.map, initialRugTex);
  assert.notEqual(kit.bannerMat.map, initialBannerTex);

  kit.updateSolarAtmosphere(-0.15, 0.1, 1.38, '#2c3d55', 0.2);
  assert.notEqual(kit.windowVistaMat.map, initialVistaTex);
  assert.ok((kit.lanternGlowMat.uniforms.uWarmth.value as number) > 1.0);
  assert.ok((kit.hearthHaloMat.uniforms.uIntensity.value as number) > 0.3);

  kit.updateAnimation(3.2, true);
  assert.equal(kit.flameMat.uniforms.uMotionScale.value, 0);

  kit.disposeTextures();
});

test('All 5 canonical locales define Developer Mode and World Studio modular interior kit keys', () => {
  const expectedStudioKeys = [
    'sectionTitle',
    'exteriorMode',
    'interiorMode',
    'archetypeLabel',
    'seedLabel',
    'randomizeSeed',
    'syncMapSeed',
    'followBiomeLabel',
    'fixedPaletteLabel',
    'swatchWood',
    'swatchPlaster',
    'swatchStone',
    'swatchTextile',
    'modulesTitle',
    'accentsTitle',
    'resetModules',
    'autoLabel',
    'toggleOn',
    'toggleOff',
    'lightsHint',
  ] as const;

  const expectedModuleKeys = [
    'headboardStyle',
    'hearthStorageStyle',
    'bookcaseCurioSet',
    'tableCenterpiece',
    'rugMotifVariant',
    'hasMacrameHangingPlant',
    'hasMantelRunner',
    'hasBookcaseBanner',
    'hasCushionedChairs',
  ] as const;

  const expectedOptionKeys = [
    ...INTERIOR_HEADBOARD_STYLES,
    ...INTERIOR_HEARTH_STORAGE_STYLES,
    ...INTERIOR_BOOKCASE_CURIO_SETS,
    ...INTERIOR_TABLE_CENTERPIECES,
    ...INTERIOR_RUG_MOTIF_VARIANTS,
  ] as const;

  for (const locale of SUPPORTED_LOCALES) {
    const dev = LOCALE_CATALOGS[locale.code].developerMode as Record<string, unknown>;
    assert.equal(typeof dev.interiorThemeLabel, 'string');
    assert.ok((dev.interiorThemeLabel as string).length > 0);
    const themes = dev.interiorThemes as Record<string, string>;
    for (const id of INTERIOR_ARCHETYPE_IDS) {
      assert.equal(typeof themes[id], 'string');
      assert.ok(themes[id].length > 0);
    }

    const studioInt = LOCALE_CATALOGS[locale.code].worldStudioInterior as Record<
      string,
      unknown
    >;
    assert.ok(studioInt, `Missing worldStudioInterior in locale ${locale.code}`);
    for (const key of expectedStudioKeys) {
      assert.equal(typeof studioInt[key], 'string', `Missing ${key} in ${locale.code}`);
      assert.ok((studioInt[key] as string).length > 0);
    }

    const modMap = studioInt.modules as Record<string, string>;
    assert.ok(modMap, `Missing worldStudioInterior.modules in ${locale.code}`);
    for (const modKey of expectedModuleKeys) {
      assert.equal(
        typeof modMap[modKey],
        'string',
        `Missing module ${modKey} in ${locale.code}`
      );
      assert.ok(modMap[modKey].length > 0);
    }

    const optMap = studioInt.options as Record<string, string>;
    assert.ok(optMap, `Missing worldStudioInterior.options in ${locale.code}`);
    for (const optKey of expectedOptionKeys) {
      assert.equal(
        typeof optMap[optKey],
        'string',
        `Missing option ${optKey} in ${locale.code}`
      );
      assert.ok(optMap[optKey].length > 0);
    }
  }
});

test('Artisanal beveled slabs, turned wood legs, and turned discs produce finite geometries with exact bounds', () => {
  const slab = createBeveledSlabGeometry(1.76, 0.106, 1.2, 0.024);
  slab.computeBoundingBox();
  const slabBox = slab.boundingBox!;
  const slabSize = new THREE.Vector3();
  slabBox.getSize(slabSize);
  assert.ok(Math.abs(slabSize.x - 1.76) < 0.005);
  assert.ok(Math.abs(slabSize.y - 0.106) < 0.005);
  assert.ok(Math.abs(slabSize.z - 1.2) < 0.005);
  const slabPos = slab.getAttribute('position');
  for (let i = 0; i < slabPos.count; i += 1) {
    assert.ok(Number.isFinite(slabPos.getX(i)));
    assert.ok(Number.isFinite(slabPos.getY(i)));
    assert.ok(Number.isFinite(slabPos.getZ(i)));
  }
  slab.dispose();

  const leg = createTurnedWoodLegGeometry(0.66, 0.06, 8);
  leg.computeBoundingBox();
  const legBox = leg.boundingBox!;
  assert.ok(Math.abs(legBox.min.y - 0) < 0.002);
  assert.ok(Math.abs(legBox.max.y - 0.66) < 0.002);
  assert.ok(legBox.max.x > 0.05 && legBox.max.x < 0.08);
  leg.dispose();

  const disc = createTurnedDiscGeometry(0.3, 0.078, 0.02, 12);
  disc.computeBoundingBox();
  const discSize = new THREE.Vector3();
  disc.boundingBox!.getSize(discSize);
  assert.ok(Math.abs(discSize.x - 0.6) < 0.005);
  assert.ok(Math.abs(discSize.y - 0.078) < 0.005);
  assert.ok(Math.abs(discSize.z - 0.6) < 0.005);
  disc.dispose();
});

test('Window vistas sit strictly in front of interior plaster walls and bulletin board rails avoid coplanar z-fighting', () => {
  // North wall plaster interior face is at z = -4.98; north window at z = -4.96, rotY = 0
  const batch = new CozyVertexColorBatch();
  const glass: THREE.BufferGeometry[] = [];
  const vistas: THREE.BufferGeometry[] = [];
  addCozyWindowToBatch(batch, glass, vistas, {
    width: 1.86,
    height: 1.32,
    worldPos: new THREE.Vector3(-3.85, 2.28, -4.96),
    worldRotY: 0,
    withCurtains: true,
    withHangingVine: true,
  });

  assert.equal(vistas.length, 1);
  vistas[0].computeBoundingBox();
  // Vista plane must sit cleanly in front of interior plaster face (-4.98)
  assert.ok(
    vistas[0].boundingBox!.min.z > -4.95,
    `Expected north window vista in front of plaster (-4.98), got z=${vistas[0].boundingBox!.min.z}`
  );
  glass[0].computeBoundingBox();
  assert.ok(
    glass[0].boundingBox!.min.z > vistas[0].boundingBox!.max.z + 0.04,
    'Expected window glass strictly in front of vista plane'
  );

  for (const g of glass) g.dispose();
  for (const v of vistas) v.dispose();

  const kit = createCozyInteriorMaterialKit('home', DEFAULT_INTERIOR_VARIANT_SEED);
  const builtWin = batch.build(kit.matteVertexMat, kit.getTheme(), false, false);
  assert.ok(builtWin);
  builtWin.mesh.geometry.dispose();

  // Verify bulletin board builds cleanly with cork, rails & notes strictly proud of wall X = 5.98
  const boardBatch = new CozyVertexColorBatch();
  addCraftedBulletinBoardToBatch(boardBatch, 5.98, 2.26, -1.65, -1);
  const builtBoard = boardBatch.build(kit.matteVertexMat, kit.getTheme(), false, false);
  assert.ok(builtBoard);
  builtBoard.mesh.geometry.computeBoundingBox();
  assert.ok(builtBoard.mesh.geometry.boundingBox!.max.x <= 5.981);
  assert.ok(builtBoard.mesh.geometry.boundingBox!.min.x < 5.9);
  builtBoard.mesh.geometry.dispose();
  kit.disposeTextures();
});

test('Hollow bookcase leaves open shelf bays unoccluded and Casa de Mito preserves strict zero-overlap floor hierarchy', () => {
  const kit = createCozyInteriorMaterialKit('home', DEFAULT_INTERIOR_VARIANT_SEED);
  const bcBatch = new CozyVertexColorBatch();
  addCraftedHollowBookcaseToBatch(bcBatch, -0.15, 0.152, -4.56);
  const builtBc = bcBatch.build(kit.matteVertexMat, kit.getTheme(), false, false);
  assert.ok(builtBc);

  // Confirm ZERO vertices of the bookcase structure block the open front-center of shelf bays 1, 2, 3
  const pos = builtBc.mesh.geometry.getAttribute('position');
  for (let i = 0; i < pos.count; i += 1) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const inOpenBayY =
      (vy > 0.8 && vy < 1.2) || (vy > 1.35 && vy < 1.75) || (vy > 1.92 && vy < 2.3);
    const inOpenBayX = vx > -1.15 && vx < 0.85;
    const inFrontOfBackPanel = vz > -4.78;
    assert.equal(
      inOpenBayY && inOpenBayX && inFrontOfBackPanel,
      false,
      `Found solid bookcase vertex occluding open shelf bay at (${vx.toFixed(2)}, ${vy.toFixed(2)}, ${vz.toFixed(2)})`
    );
  }
  builtBc.mesh.geometry.dispose();
  kit.disposeTextures();

  // Verify Casa de Mito floor layers (planks < contact AO < rugs < sun patches) never overlap
  const assetManager = new ProceduralAssetManager();
  const scopeId = 'test:floor_hierarchy';
  const zone = buildAldeaBrisaCasaZone({
    assetManager,
    scopeId,
    theme: DIORAMA_PALETTE_THEMES.adventure,
    quality: 'high',
    isSoftwareWebGL: false,
    interiorArchetype: 'home',
    interiorVariantSeed: DEFAULT_INTERIOR_VARIANT_SEED,
  });

  let contactShadowY = 0;
  let mainRugMinY = 0;
  let mainRugMaxY = 0;
  let plankMaxY = 0;

  zone.root.traverse((obj) => {
    if (obj.name === 'cozy_contact_shadows' && obj instanceof THREE.Mesh) {
      obj.geometry.computeBoundingBox();
      contactShadowY = obj.geometry.boundingBox!.max.y;
    } else if (obj instanceof THREE.InstancedMesh && obj.count === 36) {
      // 36 staggered floorboard planks
      const m = new THREE.Matrix4();
      obj.getMatrixAt(0, m);
      const p = new THREE.Vector3().setFromMatrixPosition(m);
      obj.geometry.computeBoundingBox();
      plankMaxY = p.y + obj.geometry.boundingBox!.max.y;
    } else if (obj instanceof THREE.Mesh && obj.geometry instanceof THREE.BoxGeometry) {
      const params = obj.geometry.parameters;
      if (Math.abs(params.width - 3.75) < 0.01) {
        mainRugMinY = obj.position.y - params.height * 0.5;
        mainRugMaxY = obj.position.y + params.height * 0.5;
      }
    }
  });

  assert.ok(plankMaxY > 0.145 && plankMaxY < 0.155, `Unexpected plankMaxY=${plankMaxY}`);
  assert.ok(
    contactShadowY > plankMaxY + 0.004,
    `Contact shadow (${contactShadowY}) must sit strictly above planks (${plankMaxY})`
  );
  assert.ok(
    mainRugMinY > contactShadowY + 0.001,
    `Main rug bottom (${mainRugMinY}) must sit strictly above contact AO (${contactShadowY})`
  );
  assert.ok(
    mainRugMaxY < 0.189,
    `Main rug top (${mainRugMaxY}) must sit below hearth halo (0.190)`
  );

  zone.dispose();
  disposeObject3DTree(zone.root);
  assetManager.disposeScope(scopeId);
});

test('Modular interior kit adapts palettes across all 7 biomes, applies module overrides, and persists in WorldMapBlueprint', () => {
  const biomes = Object.keys(BIOME_INTERIOR_PROFILES) as WorldBiomeKind[];
  assert.equal(biomes.length, 7);

  // Canonical breeze_plaza matches base theme 100%
  for (const arch of INTERIOR_ARCHETYPE_IDS) {
    assert.deepEqual(
      resolveCozyInteriorTheme(arch, 'breeze_plaza'),
      COZY_INTERIOR_THEMES[arch]
    );
    assert.deepEqual(resolveCozyInteriorTheme(arch, null), COZY_INTERIOR_THEMES[arch]);
  }

  // Non-canonical biomes produce distinct wood, plaster, stone, and textile swatches
  const hexRegex = /^#[0-9a-f]{6}$/i;
  const woodSet = new Set<string>();
  const stoneSet = new Set<string>();
  const textileSet = new Set<string>();
  for (const biome of biomes) {
    const swatches = getBiomeInteriorSwatches('home', biome);
    assert.match(swatches.wood, hexRegex);
    assert.match(swatches.plaster, hexRegex);
    assert.match(swatches.stone, hexRegex);
    assert.match(swatches.textile, hexRegex);
    woodSet.add(swatches.wood.toLowerCase());
    stoneSet.add(swatches.stone.toLowerCase());
    textileSet.add(swatches.textile.toLowerCase());
  }
  assert.ok(woodSet.size >= 6);
  assert.ok(stoneSet.size >= 6);
  assert.ok(textileSet.size >= 6);

  // Per-module overrides take deterministic precedence over seed values
  const overridden = resolveCozyInteriorVariant(
    'workshop',
    307,
    {
      headboardStyle: 'spindle_frame',
      hearthStorageStyle: 'woven_basket',
      bookcaseCurioSet: 'crystals_scrolls',
      tableCenterpiece: 'ceramic_tea',
      rugMotifVariant: 'compass_medallion',
      hasMacrameHangingPlant: 'off',
      hasMantelRunner: 'on',
      hasBookcaseBanner: 'off',
      hasCushionedChairs: 'on',
    },
    'thermo_forge'
  );
  assert.equal(overridden.headboardStyle, 'spindle_frame');
  assert.equal(overridden.hearthStorageStyle, 'woven_basket');
  assert.equal(overridden.bookcaseCurioSet, 'crystals_scrolls');
  assert.equal(overridden.tableCenterpiece, 'ceramic_tea');
  assert.equal(overridden.rugMotifVariant, 'compass_medallion');
  assert.equal(overridden.hasMacrameHangingPlant, false);
  assert.equal(overridden.hasMantelRunner, true);
  assert.equal(overridden.hasBookcaseBanner, false);
  assert.equal(overridden.hasCushionedChairs, true);
  assert.equal(
    hasCustomInteriorModuleOverrides(DEFAULT_INTERIOR_MODULE_OVERRIDES),
    false
  );
  assert.equal(
    hasCustomInteriorModuleOverrides({
      ...DEFAULT_INTERIOR_MODULE_OVERRIDES,
      rugMotifVariant: 'stepped_border',
    }),
    true
  );

  // WorldMapBlueprintSchema backward compatibility + round-trip
  const baseBlueprint = getDefaultTerritoryBlueprint('plaza_ciencia');
  const legacyRaw = { ...baseBlueprint } as Record<string, unknown>;
  delete legacyRaw.interiorKit;
  const parsedLegacy = WorldMapBlueprintSchema.parse(legacyRaw);
  assert.equal(parsedLegacy.interiorKit, null);

  const normalizedDefault = normalizeWorldInteriorKit(null, baseBlueprint.seed);
  assert.equal(normalizedDefault.archetype, 'home');
  assert.equal(normalizedDefault.followBiome, true);

  const customKit = {
    ...createDefaultWorldInteriorKit(777, 'library'),
    followBiome: true,
    modules: {
      ...DEFAULT_INTERIOR_MODULE_OVERRIDES,
      headboardStyle: 'paneled_crown' as const,
      hasBookcaseBanner: 'off' as const,
    },
  };
  const parsedWithKit = WorldMapBlueprintSchema.parse({
    ...baseBlueprint,
    interiorKit: customKit,
  });
  assert.deepEqual(parsedWithKit.interiorKit, customKit);

  const invalidSeedRes = WorldMapBlueprintSchema.safeParse({
    ...baseBlueprint,
    interiorKit: { ...customKit, seed: 0 },
  });
  assert.equal(invalidSeedRes.success, false);

  // Live 3D build with biome + module overrides maintains matte PBR, low DC, and 0 leaks
  const assetManager = new ProceduralAssetManager();
  const scopeId = 'test:biome_modular_interior';
  const zone = buildAldeaBrisaCasaZone({
    assetManager,
    scopeId,
    theme: DIORAMA_PALETTE_THEMES.adventure,
    quality: 'medium',
    isSoftwareWebGL: false,
    interiorArchetype: 'laboratory',
    interiorVariantSeed: 777,
    interiorBiome: 'glacial_valley',
    interiorModuleOverrides: customKit.modules,
  });

  assert.equal(zone.getInteriorBiome?.(), 'glacial_valley');
  const expectedKey = computeInteriorVariantStructuralKey(
    resolveCozyInteriorVariant('laboratory', 777, customKit.modules, 'glacial_valley')
  );
  assert.equal(zone.getInteriorStructuralKey?.(), expectedKey);

  const glacialBias = zone.getInteriorLightingBias?.();
  zone.setInteriorBiome?.('thermo_forge');
  assert.equal(zone.getInteriorBiome?.(), 'thermo_forge');
  const forgeBias = zone.getInteriorLightingBias?.();
  assert.notEqual(glacialBias?.sunTint, forgeBias?.sunTint);

  let meshCount = 0;
  zone.root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    meshCount += 1;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (mat instanceof THREE.MeshStandardMaterial) {
        assert.ok(mat.roughness >= 0.74);
        assert.ok(mat.metalness <= 0.12);
        assert.equal(mat.emissive.getHex(), 0x000000);
      }
    }
  });
  assert.ok(meshCount < 55, `Expected < 55 meshes, got ${meshCount}`);

  zone.dispose();
  disposeObject3DTree(zone.root);
  assetManager.disposeScope(scopeId);
  assert.equal(assetManager.getScopeStats().activeScopeCount, 0);
});
