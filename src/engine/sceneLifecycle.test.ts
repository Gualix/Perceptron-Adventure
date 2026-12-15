import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  ACCESSORY_COLOR_OPTIONS,
  ACCESSORY_OPTIONS,
  BACK_GEAR_OPTIONS,
  CANONICAL_MITO_APPEARANCE,
  FOOTWEAR_OPTIONS,
  HAIRSTYLE_OPTIONS,
  MATERIAL_FINISH_OPTIONS,
  OUTFIT_COLOR_OPTIONS,
  OUTFIT_OPTIONS,
  OUTFIT_PATTERN_OPTIONS,
  SKIN_TONE_OPTIONS,
} from '../content/avatarCatalog';
import {
  ALDEA_BRISA_NARRATIVE_CATALOG,
  getNpcsForZone,
} from '../content/narrativeCatalog';
import {
  ALDEA_PATH_CURVES,
  classifyAldeaFootstepSurface,
  computeAldeaMeadowMicroRelief,
  computeAldeaMeadowReliefMask,
  getAldeaPathDistanceInfo,
  isOnAldeaPath,
  isValidAldeaGrassPatchSpot,
  sampleAldeaBrisaBedHeight,
} from '../core/aldeaTerrainMath';
import {
  COZY_CLASICA_PALETTE,
  computeCozyPathEdgeBlend,
  sampleCozyRegionalField,
} from '../core/cozyTerrainPalette';
import {
  createInitialSolarCycleState,
  evaluateSolarLighting,
  setSolarCycleManualPhase,
  setSolarCycleMode,
  stepSolarCycleState,
} from '../core/solarCycle';
import { ALPHA_ZONE_IDS, type WorldZoneId } from '../core/worldManifest';
import { buildAnimatedLowPolyCowHerd } from './aldeaCowHerd';
import { buildAldeaTreeVariety } from './aldeaTreeVariety';
import { ProceduralAssetManager } from './assetManager';
import {
  buildCattailReedClusterGeometry,
  buildLilyPadWithLotusGeometry,
  buildRemansoPierAccentsAndBoatParts,
  buildRiverStoneClusterGeometry,
  buildSubmergedRiverPebbleCluster,
  type CozyAquaticEcosystemSummary,
} from './cozyAquaticCatalog';
import {
  buildCozyBroadleafCanopyGeometry,
  buildCozyBroadleafTrunkGeometry,
  buildCozyPineCanopyGeometry,
  buildCozyPineTrunkGeometry,
  buildCozyRockArchetype,
  buildCozyRockComposition,
  buildCozyWoodArchetype,
  COZY_ROCK_ARCHETYPES,
  COZY_ROCK_COMPOSITIONS,
  COZY_WOOD_ARCHETYPES,
} from './cozyNatureCatalog';
import { getSharedCozyPainterlyTexture } from './cozySurfaceMaterials';
import {
  COZY_WATER_PALETTE,
  createCozyWaterfallSplashMesh,
  createCozyWaterMaterial,
  resolveCozyWaterPalette,
} from './cozyWaterSystem';
import { buildHighAltitudeClouds, DIORAMA_PALETTE_THEMES } from './dioramaProps';
import {
  createFacetedGrassPatchArchetype,
  generateAldeaFacetedGrassPatches,
} from './facetedGrassPatchGenerator';
import {
  createFlagstoneSegmentArchetype,
  createIndividualFlagstoneArchetype,
  generateProceduralFlagstonePaths,
} from './flagstonePathGenerator';
import { createFootstepParticleSystem } from './footstepParticleSystem';
import { createWeatherParticleSystem } from './weatherParticleSystem';
import {
  buildFacetedHandGeometry,
  buildFacetedHeadGeometry,
  computeAnatomicalProportions,
  createContouredHeadbandRingGeometry,
  createFacetedWedgeGeometry,
  createMitoRig,
} from './mitoRigBuilder';
import { buildSingleOverlookStoneBenchGeometry } from './overlookStoneBenches';
import { createProceduralFabricTexture } from './proceduralFabricTextures';
import { buildRusticLanternBodyGeometry } from './rusticPathLanterns';
import { ALL_PRIMARY_AGENT_IDS } from '../core/companionCatalog';
import { buildPrimaryRig } from './primaryRigFactory';
import { buildEcoRig } from './ecoRigBuilder';
import { buildNimboRig } from './nimboRigBuilder';
import { buildPixelRig } from './pixelRigBuilder';
import { buildBosqueDatosZone } from './zones/bosqueDatosZone';
import { buildTerritoryIslandZone } from './zones/territoryIslandBuilder';
import { buildGeneratedWorldZone } from './zones/generatedWorldZone';
import {
  getDefaultTerritoryBlueprint,
  type WorldTopologyKind,
} from '../core/worldGenerator';
import { createProceduralNpcRig } from './npcRigBuilder';
import {
  buildSharedFloatingIslandPedestal,
  configureStudioShadows,
} from './studioPedestal';
import { buildZoneTriggerSignage } from './triggerSignageBuilder';
import { getZoneNavigationLayout } from '../core/worldCollision';
import { disposeObject3DTree } from './webglRuntime';
import { buildAldeaBrisaCasaZone } from './zones/aldeaBrisaCasaZone';
import { buildAldeaBrisaPlazaZone } from './zones/aldeaBrisaPlazaZone';
import { buildSenderoCristalesZone } from './zones/senderoCristalesZone';
import type { WorldZoneInstance } from './zones/types';

function buildZone(
  zoneId: WorldZoneId,
  assetManager: ProceduralAssetManager,
  scopeId: string
): WorldZoneInstance {
  const ctx = {
    assetManager,
    scopeId,
    theme: DIORAMA_PALETTE_THEMES.adventure,
    quality: 'medium' as const,
    isSoftwareWebGL: true,
  };
  if (zoneId === 'aldea_brisa_casa') {
    return buildAldeaBrisaCasaZone(ctx);
  }
  if (zoneId === 'sendero_cristales') {
    return buildSenderoCristalesZone(ctx);
  }
  if (zoneId === 'bosque_datos') {
    return buildBosqueDatosZone(ctx);
  }
  return buildAldeaBrisaPlazaZone(ctx);
}

test('E15 all three procedural Alpha zones build, animate, re-theme, and dispose with zero leaked scopes', () => {
  const assetManager = new ProceduralAssetManager();
  const cycle: readonly WorldZoneId[] = [
    ...ALPHA_ZONE_IDS,
    'aldea_brisa_plaza',
    'aldea_brisa_casa',
    'sendero_cristales',
  ];

  for (let i = 0; i < cycle.length; i += 1) {
    const zoneId = cycle[i];
    const scopeId = `test:zone:${zoneId}:${i}`;
    const zone = buildZone(zoneId, assetManager, scopeId);

    assert.equal(zone.zoneId, zoneId);
    assert.ok(zone.root instanceof THREE.Group);
    assert.ok(zone.root.children.length > 0, `Zone ${zoneId} should contain 3D objects`);
    assert.ok(
      Number.isFinite(zone.groundHeightAt(0, 0)),
      `Zone ${zoneId} groundHeightAt(0,0) must be finite`
    );
    assert.ok(
      zone.getInstanceCount() >= 0,
      `Zone ${zoneId} instance count must be non-negative`
    );

    // Exercise update, quality scaling, and palette switching
    zone.update(0.016, 1.25, false);
    zone.update(0.016, 1.5, true);
    zone.applyQuality('low');
    zone.applyQuality('high');
    zone.applyPalette(DIORAMA_PALETTE_THEMES.dusk);
    zone.applyPalette(DIORAMA_PALETTE_THEMES.frost);

    // Count geometries and track dispose calls on non-shared zone meshes
    let nonSharedGeoDisposed = 0;
    let totalMeshes = 0;
    const seenGeos = new Set<THREE.BufferGeometry>();

    zone.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        totalMeshes += 1;
        const geo = (obj as THREE.Mesh).geometry;
        if (geo && !seenGeos.has(geo)) {
          seenGeos.add(geo);
          const originalDispose = geo.dispose.bind(geo);
          geo.dispose = () => {
            nonSharedGeoDisposed += 1;
            originalDispose();
          };
        }
      }
    });

    assert.ok(totalMeshes > 0, `Zone ${zoneId} should contain rendered meshes`);

    // Deterministic unload order matching WorldSceneManager
    zone.dispose();
    disposeObject3DTree(zone.root);
    assetManager.disposeScope(scopeId);

    assert.ok(
      nonSharedGeoDisposed > 0,
      `Zone ${zoneId} unload must dispose non-shared BufferGeometries`
    );
    assert.equal(
      assetManager.getScopeStats().activeScopeCount,
      0,
      `Scope ${scopeId} must be removed from ProceduralAssetManager`
    );
    assert.equal(
      assetManager.getScopeStats().trackedObjectCount,
      0,
      `No tracked scoped objects may remain after unloading ${zoneId}`
    );
  }

  assetManager.disposeAll();
  const finalStats = assetManager.getScopeStats();
  assert.equal(finalStats.activeScopeCount, 0);
  assert.equal(finalStats.cachedTemplateCount, 0);
  assert.equal(finalStats.sharedMaterialCount, 0);
});

test('E15 ProceduralAssetManager preserves sharedResource materials across scope disposal until disposeAll()', () => {
  const assetManager = new ProceduralAssetManager();
  const sharedMat = assetManager.getOrCreateSharedMaterial('test:shared:wood', () => {
    return new THREE.MeshStandardMaterial({ color: 0x8b6040 });
  });

  let sharedDisposedCount = 0;
  const origSharedDispose = sharedMat.dispose.bind(sharedMat);
  sharedMat.dispose = () => {
    sharedDisposedCount += 1;
    origSharedDispose();
  };

  const localGeo = new THREE.BoxGeometry(1, 1, 1);
  let localGeoDisposed = 0;
  const origGeoDispose = localGeo.dispose.bind(localGeo);
  localGeo.dispose = () => {
    localGeoDisposed += 1;
    origGeoDispose();
  };

  const mesh = new THREE.Mesh(localGeo, sharedMat);
  assetManager.trackInScope('scope_a', mesh);
  assert.equal(assetManager.getScopeStats().activeScopeCount, 1);

  assetManager.disposeScope('scope_a');
  assert.equal(localGeoDisposed, 1, 'Local geometry must be disposed with scope');
  assert.equal(
    sharedDisposedCount,
    0,
    'Shared material marked sharedResource=true must survive scope unload'
  );
  assert.equal(assetManager.getScopeStats().activeScopeCount, 0);
  assert.equal(assetManager.getScopeStats().sharedMaterialCount, 1);

  assetManager.disposeAll();
  assert.equal(
    sharedDisposedCount,
    1,
    'Shared material must be disposed on final disposeAll()'
  );
  assert.equal(assetManager.getScopeStats().sharedMaterialCount, 0);
});

function assertStrictMatteTree(root: THREE.Object3D, label: string): void {
  root.traverse((obj) => {
    assert.equal(
      obj instanceof THREE.PointLight,
      false,
      `${label}: decorative PointLight glow forbidden (${obj.name})`
    );
    if (!(obj as THREE.Mesh).isMesh) {
      return;
    }
    const rawMat = (obj as THREE.Mesh).material;
    const materials = Array.isArray(rawMat) ? rawMat : [rawMat];
    for (const mat of materials) {
      assert.equal(
        mat instanceof THREE.MeshPhysicalMaterial,
        false,
        `${label}: MeshPhysicalMaterial clearcoat gloss forbidden (${obj.name})`
      );
      if (mat instanceof THREE.MeshStandardMaterial) {
        const hasEmissiveColor = mat.emissive.getHex() !== 0x000000;
        assert.equal(
          hasEmissiveColor && mat.emissiveIntensity > 0,
          false,
          `${label}: emissive glow forbidden on ${obj.name} (emissive=#${mat.emissive.getHexString()}, intensity=${mat.emissiveIntensity})`
        );
        assert.ok(
          mat.roughness >= 0.65,
          `${label}: material on ${obj.name} must stay matte (roughness=${mat.roughness})`
        );
        assert.ok(
          mat.metalness <= 0.15,
          `${label}: material on ${obj.name} must avoid reflective sheen (metalness=${mat.metalness})`
        );
      }
    }
  });
}

test('E16 strict Minimal Soft Neumorphism audit: zero glow, zero clearcoat, matte PBR, and articulated leg/knee animation across all Mito customizations', () => {
  const assetManager = new ProceduralAssetManager();
  for (const zoneId of ALPHA_ZONE_IDS) {
    const scopeId = `matte-audit:${zoneId}`;
    const zone = buildZone(zoneId, assetManager, scopeId);
    for (const palette of ['adventure', 'dusk', 'frost'] as const) {
      zone.applyPalette(DIORAMA_PALETTE_THEMES[palette]);
      assertStrictMatteTree(zone.root, `${zoneId}/${palette}`);
    }
    zone.dispose();
    disposeObject3DTree(zone.root);
    assetManager.disposeScope(scopeId);
  }
  assetManager.disposeAll();

  const mito = createMitoRig(CANONICAL_MITO_APPEARANCE);

  // Verify articulated leg & knee rotation during walk & sprint (regression guard against static legs)
  let maxLegSwing = 0;
  let maxKneeBend = 0;
  for (let step = 0; step < 30; step += 1) {
    mito.animate(step * 0.03, false, 1.0, 0.03, true, 0);
    maxLegSwing = Math.max(
      maxLegSwing,
      Math.abs(mito.leftLeg.rotation.x),
      Math.abs(mito.rightLeg.rotation.x)
    );
    maxKneeBend = Math.max(
      maxKneeBend,
      mito.leftShin.rotation.x,
      mito.rightShin.rotation.x
    );
    // Knees must bend anatomically backward (>= 0)
    assert.ok(mito.leftShin.rotation.x >= 0, 'Left knee must not hyperextend forward');
    assert.ok(mito.rightShin.rotation.x >= 0, 'Right knee must not hyperextend forward');
  }
  assert.ok(
    maxLegSwing > 0.45,
    `Sprint animation must visibly swing legs (got maxLegSwing=${maxLegSwing.toFixed(3)})`
  );
  assert.ok(
    maxKneeBend > 0.35,
    `Sprint animation must visibly bend knees (got maxKneeBend=${maxKneeBend.toFixed(3)})`
  );

  // Verify strict matte compliance across new hairstyles, outfits, back gear, and accessories
  const samples = [
    CANONICAL_MITO_APPEARANCE,
    {
      ...CANONICAL_MITO_APPEARANCE,
      hairstyle: 'high-ponytail' as const,
      eyebrowStyle: 'determined' as const,
      facialFeature: 'freckles' as const,
      outfit: 'guardian-coat' as const,
      pantsColor: 'indigo-weave' as const,
      backGear: 'travel-cape' as const,
      footwear: 'workshop-greaves' as const,
      accessory: 'explorer-hat' as const,
      materialFinish: 'polished-trim' as const,
    },
    {
      ...CANONICAL_MITO_APPEARANCE,
      hairstyle: 'twin-buns' as const,
      eyebrowStyle: 'arched' as const,
      facialFeature: 'wind-mark' as const,
      outfit: 'sky-vest' as const,
      pantsColor: 'earth-khaki' as const,
      backGear: 'wind-glider-pack' as const,
      footwear: 'ranger-moccasins' as const,
      accessory: 'scholar-glasses' as const,
      materialFinish: 'craft-leather' as const,
    },
    {
      ...CANONICAL_MITO_APPEARANCE,
      hairstyle: 'side-part-bob' as const,
      eyebrowStyle: 'thick' as const,
      facialFeature: 'short-beard' as const,
      outfit: 'hills-poncho' as const,
      backGear: 'crystal-satchel' as const,
      accessory: 'headband' as const,
    },
  ];
  for (const sample of samples) {
    mito.updateAppearance(sample);
    mito.triggerInteract();
    mito.animate(1.2, false, 0.8, 0.016, false, 0.4);
    assertStrictMatteTree(mito.root, `mitoRig/${sample.hairstyle}/${sample.outfit}`);
  }
  mito.dispose();
});

test('Character creator 3D overhaul: all 14 hairstyles, 12 outfits, 9 dyes, 7 back gear, 6 footwear, and 10 accessories maintain matte PBR and zero arm clipping', () => {
  const mito = createMitoRig(CANONICAL_MITO_APPEARANCE);

  // 1. All 14 hairstyles build cleanly and obey strict matte PBR
  for (const hair of HAIRSTYLE_OPTIONS) {
    mito.updateAppearance({
      ...CANONICAL_MITO_APPEARANCE,
      hairstyle: hair.id,
    });
    mito.animate(0.6, true, 0.7, 0.016, false, 0.25);
    assertStrictMatteTree(mito.root, `mitoHair/${hair.id}`);
  }

  // 2. All 12 outfits obey strict matte PBR AND arm-clearance anti-clipping bounds in torso local space
  const invTorsoMatrix = new THREE.Matrix4();
  const relMatrix = new THREE.Matrix4();
  const vertex = new THREE.Vector3();
  const torsoNode = mito.root.getObjectByName('MitoTorso');
  const outfitSlot = mito.root.getObjectByName('Slot_MitoOutfit');
  assert.ok(torsoNode, 'MitoTorso must exist on Mito rig');
  assert.ok(outfitSlot, 'Slot_MitoOutfit must exist on Mito rig');

  for (let i = 0; i < OUTFIT_OPTIONS.length; i += 1) {
    const outfit = OUTFIT_OPTIONS[i]!;
    const dye = OUTFIT_COLOR_OPTIONS[i % OUTFIT_COLOR_OPTIONS.length]!;
    mito.updateAppearance({
      ...CANONICAL_MITO_APPEARANCE,
      outfit: outfit.id,
      outfitColor: dye.id,
    });
    mito.animate(0, false, 0, 0, true, 0);
    mito.root.updateMatrixWorld(true);
    invTorsoMatrix.copy(torsoNode.matrixWorld).invert();

    let outfitMeshCount = 0;
    let maxLowerHalfWidth = 0;
    outfitSlot.traverse((node) => {
      if (!(node as THREE.Mesh).isMesh) return;
      const mesh = node as THREE.Mesh;
      const pos = mesh.geometry.getAttribute('position');
      if (!pos) return;
      outfitMeshCount += 1;
      relMatrix.multiplyMatrices(invTorsoMatrix, mesh.matrixWorld);
      for (let v = 0; v < pos.count; v += 1) {
        vertex.fromBufferAttribute(pos, v).applyMatrix4(relMatrix);
        // Below shoulder line (y < 0.43 in torsoGroup space), garment must stay clear of arms/hands
        if (vertex.y < 0.43) {
          const absX = Math.abs(vertex.x);
          if (absX > maxLowerHalfWidth) {
            maxLowerHalfWidth = absX;
          }
        }
      }
    });

    assert.ok(outfitMeshCount > 0, `Outfit "${outfit.id}" must generate 3D geometry`);
    assert.ok(
      maxLowerHalfWidth <= 0.305,
      `Outfit "${outfit.id}" lower torso half-width (${maxLowerHalfWidth.toFixed(3)}) must stay <= 0.305 to avoid arm/hand clipping`
    );
    assertStrictMatteTree(mito.root, `mitoOutfit/${outfit.id}/${dye.id}`);
  }

  // 3. All 9 outfit dyes, 7 back gear (including on hills-poncho), 6 footwear, and 10 accessories
  for (const dye of OUTFIT_COLOR_OPTIONS) {
    mito.updateAppearance({
      ...CANONICAL_MITO_APPEARANCE,
      outfit: 'aero-pilot-jacket',
      outfitColor: dye.id,
    });
    assertStrictMatteTree(mito.root, `mitoDye/${dye.id}`);
  }

  for (const gear of BACK_GEAR_OPTIONS) {
    mito.updateAppearance({
      ...CANONICAL_MITO_APPEARANCE,
      outfit: 'hills-poncho',
      backGear: gear.id,
    });
    mito.animate(0.8, true, 0.9, 0.016, false, 0.35);
    assertStrictMatteTree(mito.root, `mitoBackGear/${gear.id}`);
  }

  for (const footwear of FOOTWEAR_OPTIONS) {
    mito.updateAppearance({
      ...CANONICAL_MITO_APPEARANCE,
      footwear: footwear.id,
    });
    assertStrictMatteTree(mito.root, `mitoFootwear/${footwear.id}`);
  }

  for (const accessory of ACCESSORY_OPTIONS) {
    mito.updateAppearance({
      ...CANONICAL_MITO_APPEARANCE,
      accessory: accessory.id,
    });
    assertStrictMatteTree(mito.root, `mitoAccessory/${accessory.id}`);
  }

  // 4. Procedural matte fabric textures: canonical solid+matte-cloth returns null; all other patterns & finishes generate valid 64x64 sRGB DataTextures
  const canonicalTex = createProceduralFabricTexture({
    pattern: 'solid',
    finish: 'matte-cloth',
    primaryHex: '#2c3138',
    shadeHex: '#1c2026',
    accentHex: '#469943',
  });
  assert.equal(
    canonicalTex,
    null,
    'Canonical solid + matte-cloth must stay pure flat-shaded (no DataTexture)'
  );

  for (const pattern of OUTFIT_PATTERN_OPTIONS) {
    const tex = createProceduralFabricTexture({
      pattern: pattern.id,
      finish: 'matte-cloth',
      primaryHex: '#346194',
      shadeHex: '#214166',
      accentHex: '#e2b859',
    });
    if (pattern.id === 'solid') {
      assert.equal(tex, null);
    } else {
      assert.ok(
        tex instanceof THREE.DataTexture,
        `Pattern "${pattern.id}" must generate a DataTexture`
      );
      assert.equal(tex.colorSpace, THREE.SRGBColorSpace);
      assert.equal(tex.image.width, 128);
      assert.equal(tex.image.height, 128);
      tex.dispose();
    }

    mito.updateAppearance({
      ...CANONICAL_MITO_APPEARANCE,
      outfit: 'cartographer-tunic',
      outfitColor: 'cobalt-sky',
      outfitPattern: pattern.id,
    });
    assertStrictMatteTree(mito.root, `mitoPattern/${pattern.id}`);
  }

  for (const finish of MATERIAL_FINISH_OPTIONS) {
    const tex = createProceduralFabricTexture({
      pattern: 'solid',
      finish: finish.id,
      primaryHex: '#32754f',
      shadeHex: '#205035',
      accentHex: '#dfb45c',
    });
    if (finish.id === 'matte-cloth') {
      assert.equal(tex, null);
    } else {
      assert.ok(
        tex instanceof THREE.DataTexture,
        `Finish "${finish.id}" must generate a tactile weave DataTexture`
      );
      assert.equal(tex.colorSpace, THREE.SRGBColorSpace);
      tex.dispose();
    }

    mito.updateAppearance({
      ...CANONICAL_MITO_APPEARANCE,
      outfit: 'ranger-parka',
      outfitPattern: 'hills-diamond',
      materialFinish: finish.id,
    });
    assertStrictMatteTree(mito.root, `mitoFinish/${finish.id}`);
  }

  for (const accColor of ACCESSORY_COLOR_OPTIONS) {
    mito.updateAppearance({
      ...CANONICAL_MITO_APPEARANCE,
      backGear: 'travel-cape',
      accessory: 'explorer-hat',
      accessoryColor: accColor.id,
      materialFinish: 'mountain-wool',
    });
    assertStrictMatteTree(mito.root, `mitoAccessoryColor/${accColor.id}`);
  }

  mito.dispose();
});

test('Avatar 3D polish regression: organic beveled hair locks, contoured headband/goggles, continuous short-beard clearance, and grounded anatomical ridge-sandals', () => {
  // 1. Contoured headband ring hugs elliptical skull with zero rectangular corner overhang
  const ringGeo = createContouredHeadbandRingGeometry(
    0.228,
    0.232,
    0.222,
    0.056,
    0.024,
    0.007
  );
  const ringPos = ringGeo.getAttribute('position');
  assert.ok(
    ringPos && ringPos.count > 100,
    'Contoured headband ring must produce faceted vertices'
  );
  let maxRingRadius = 0;
  for (let i = 0; i < ringPos.count; i += 1) {
    const r = Math.hypot(ringPos.getX(i), ringPos.getZ(i));
    if (r > maxRingRadius) maxRingRadius = r;
  }
  assert.ok(
    maxRingRadius <= 0.236,
    `Contoured headband ring radial extent (${maxRingRadius.toFixed(4)}) must hug skull contour without box corners`
  );
  ringGeo.dispose();

  // 2. Organic hair lock wedge terminates in a blunted beveled crest (not a needle apex)
  const wedgeGeo = createFacetedWedgeGeometry(0.11, 0.09, 0.16, 0.02, -0.02);
  const wedgePos = wedgeGeo.getAttribute('position');
  assert.ok(
    wedgePos && wedgePos.count > 60,
    'Beveled hair lock must contain multi-tier geometry'
  );
  let tipMinX = Infinity;
  let tipMaxX = -Infinity;
  for (let i = 0; i < wedgePos.count; i += 1) {
    if (wedgePos.getY(i) >= 0.16 * 0.91) {
      const x = wedgePos.getX(i);
      if (x < tipMinX) tipMinX = x;
      if (x > tipMaxX) tipMaxX = x;
    }
  }
  assert.ok(
    tipMaxX - tipMinX >= 0.025,
    `Beveled hair lock tip width (${(tipMaxX - tipMinX).toFixed(4)}) must be blunted instead of a razor spike`
  );
  wedgeGeo.dispose();

  // 3. Full rig spatial audit in head & foot local spaces
  const mito = createMitoRig(CANONICAL_MITO_APPEARANCE);
  const headNode = mito.root.getObjectByName('MitoHead')!;
  const hairSlot = mito.root.getObjectByName('Slot_MitoHair')!;
  const headAccSlot = mito.root.getObjectByName('Slot_MitoHeadAccessory')!;
  const facialSlot = mito.root.getObjectByName('Slot_MitoFacialFeature')!;
  const leftFootSlot = mito.root.getObjectByName('Slot_MitoLeftFoot')!;
  const rightFootSlot = mito.root.getObjectByName('Slot_MitoRightFoot')!;
  assert.ok(
    headNode && hairSlot && headAccSlot && facialSlot && leftFootSlot && rightFootSlot
  );

  const invRef = new THREE.Matrix4();
  const relMat = new THREE.Matrix4();
  const v = new THREE.Vector3();

  const measureSlotInRef = (slot: THREE.Object3D, ref: THREE.Object3D) => {
    mito.root.updateMatrixWorld(true);
    invRef.copy(ref.matrixWorld).invert();
    let minY = Infinity;
    let maxY = -Infinity;
    let maxAbsX = 0;
    let maxRad = 0;
    let meshCount = 0;
    slot.traverse((node) => {
      if (!(node as THREE.Mesh).isMesh) return;
      const mesh = node as THREE.Mesh;
      const pos = mesh.geometry.getAttribute('position');
      if (!pos) return;
      meshCount += 1;
      relMat.multiplyMatrices(invRef, mesh.matrixWorld);
      for (let i = 0; i < pos.count; i += 1) {
        v.fromBufferAttribute(pos, i).applyMatrix4(relMat);
        if (v.y < minY) minY = v.y;
        if (v.y > maxY) maxY = v.y;
        const absX = Math.abs(v.x);
        if (absX > maxAbsX) maxAbsX = absX;
        const r = Math.hypot(v.x, v.z);
        if (r > maxRad) maxRad = r;
      }
    });
    return { minY, maxY, maxAbsX, maxRad, meshCount };
  };

  // Organic mito-spiky & braided-crown stay compact without protruding needle spikes
  for (const hairstyle of ['mito-spiky', 'braided-crown'] as const) {
    mito.updateAppearance({
      ...CANONICAL_MITO_APPEARANCE,
      hairstyle,
    });
    mito.animate(0, true, 0, 0, false, 0);
    const hairBounds = measureSlotInRef(hairSlot, headNode);
    assert.ok(hairBounds.meshCount > 0);
    assert.ok(
      hairBounds.maxY <= 0.415,
      `Hairstyle "${hairstyle}" top height (${hairBounds.maxY.toFixed(3)}) must avoid excessive spike height`
    );
    assert.ok(
      hairBounds.maxRad <= 0.33,
      `Hairstyle "${hairstyle}" radial reach (${hairBounds.maxRad.toFixed(3)}) must hug head organically`
    );
  }

  // Contoured headband & wind-goggles stay flush to skull without protruding flat shelf corners
  for (const accessory of ['headband', 'wind-goggles'] as const) {
    mito.updateAppearance({
      ...CANONICAL_MITO_APPEARANCE,
      hairstyle: 'mito-spiky',
      accessory,
    });
    mito.animate(0, true, 0, 0, false, 0);
    const accBounds = measureSlotInRef(headAccSlot, headNode);
    assert.ok(accBounds.meshCount > 0);
    assert.ok(
      accBounds.maxAbsX <= 0.255,
      `Accessory "${accessory}" half-width (${accBounds.maxAbsX.toFixed(3)}) must hug head sides`
    );
    assert.ok(
      accBounds.maxRad <= 0.295,
      `Accessory "${accessory}" radial reach (${accBounds.maxRad.toFixed(3)}) must avoid boxy overhang`
    );
  }

  // Short beard stays continuous up to sideburns and clears chest collars/scarves
  mito.updateAppearance({
    ...CANONICAL_MITO_APPEARANCE,
    facialFeature: 'short-beard',
    accessory: 'green-scarf',
  });
  mito.animate(0, true, 0, 0, false, 0);
  const beardBounds = measureSlotInRef(facialSlot, headNode);
  assert.ok(beardBounds.meshCount > 0);
  assert.ok(
    beardBounds.minY >= -0.215,
    `short-beard bottom (${beardBounds.minY.toFixed(3)}) must stay above neck collar/scarf`
  );
  assert.ok(
    beardBounds.maxAbsX >= 0.19,
    `short-beard jaw width (${beardBounds.maxAbsX.toFixed(3)}) must bridge seamlessly to sideburns`
  );

  // Ridge sandals stand flush on Y=0, include anatomical foot/ankle bridge overlapping trouser cuff, and remain matte
  mito.updateAppearance({
    ...CANONICAL_MITO_APPEARANCE,
    footwear: 'ridge-sandals',
  });
  mito.animate(0, true, 0, 0, false, 0);
  mito.root.updateMatrixWorld(true);
  const sandalRigBox = new THREE.Box3().setFromObject(mito.root);
  assert.ok(
    Math.abs(sandalRigBox.min.y) < 0.006,
    `ridge-sandals must rest flush at Y=0.00 (got min.y=${sandalRigBox.min.y.toFixed(4)})`
  );
  const leftFootBounds = measureSlotInRef(leftFootSlot, leftFootSlot);
  const rightFootBounds = measureSlotInRef(rightFootSlot, rightFootSlot);
  assert.ok(
    leftFootBounds.maxY >= 0.16 && rightFootBounds.maxY >= 0.16,
    `ridge-sandals ankle core must tuck into trouser calf without floating gap (L=${leftFootBounds.maxY.toFixed(3)}, R=${rightFootBounds.maxY.toFixed(3)})`
  );
  assertStrictMatteTree(mito.root, 'mitoPolishAudit');
  assert.ok(
    countActiveMeshDrawCalls(mito.root) < 60,
    'Mito rig draw call count must stay lean after avatar polish'
  );

  mito.dispose();
});

function countActiveMeshDrawCalls(root: THREE.Object3D): number {
  let count = 0;
  const walk = (node: THREE.Object3D) => {
    if (!node.visible) return;
    if (node instanceof THREE.LOD) {
      // Only LOD 0 (highest detail level) + non-level children (like rotorHub) render simultaneously
      const levelObjects = new Set(node.levels.map((lvl) => lvl.object));
      const activeLevel = node.levels[0]?.object;
      for (const child of node.children) {
        if (!levelObjects.has(child) || child === activeLevel) {
          walk(child);
        }
      }
      return;
    }
    if ((node as THREE.Mesh).isMesh) {
      count += 1;
    }
    for (const child of node.children) {
      walk(child);
    }
  };
  walk(root);
  return count;
}

test('E16 draw-call budget (<150), single-InstancedMesh high-altitude clouds, and clear Sendero bridge approach', () => {
  // 1. High-altitude sky clouds must render as 1 InstancedMesh strictly above y>=20 & radius>=45
  const clouds = buildHighAltitudeClouds(DIORAMA_PALETTE_THEMES.adventure, 4041);
  assert.ok(clouds.cloudMesh instanceof THREE.InstancedMesh);
  assert.equal(countActiveMeshDrawCalls(clouds.group), 1);
  for (const alt of clouds.cloudAltitudes) {
    assert.ok(alt >= 20, `Cloud altitude ${alt} must stay well above terrain`);
  }
  for (const rad of clouds.cloudRadii) {
    assert.ok(rad >= 45, `Cloud orbit radius ${rad} must stay outside terrain`);
  }
  clouds.update(0.1, 2.0, false);
  disposeObject3DTree(clouds.group);

  // 2. Every Alpha zone + canonical Mito rig must stay cleanly below the 150 draw-call budget
  const assetManager = new ProceduralAssetManager();
  const mito = createMitoRig(CANONICAL_MITO_APPEARANCE);
  const mitoDraws = countActiveMeshDrawCalls(mito.root);

  for (const zoneId of ALPHA_ZONE_IDS) {
    const scopeId = `budget-audit:${zoneId}`;
    const zone = buildZone(zoneId, assetManager, scopeId);
    const zoneNpcs = getNpcsForZone(zoneId);
    let npcDraws = 0;
    for (const npcDef of zoneNpcs) {
      const rig = createProceduralNpcRig(npcDef);
      rig.setIndicatorState('quest_objective');
      rig.animate(1.2, false, npcDef.position[0] + 1.0, npcDef.position[1] + 1.0, 0.016);
      assertStrictMatteTree(rig.root, `npcRig/${npcDef.id}`);
      npcDraws += countActiveMeshDrawCalls(rig.root);
      zone.root.add(rig.root);
      assetManager.trackInScope(scopeId, rig.root);
    }

    const zoneDraws = countActiveMeshDrawCalls(zone.root);
    const totalDraws = zoneDraws + mitoDraws;
    assert.ok(
      totalDraws < 150,
      `Zone ${zoneId} (${zoneDraws} incl. ${npcDraws} NPC) + Mito (${mitoDraws}) = ${totalDraws} draw calls must stay under 150`
    );

    // 3. Verify Sendero bridge approach corridor has zero pine/boulder instances blocking the path
    if (zoneId === 'sendero_cristales') {
      const mat = new THREE.Matrix4();
      const pos = new THREE.Vector3();
      zone.root.traverse((obj) => {
        if (
          obj instanceof THREE.InstancedMesh &&
          obj.name !== 'HighAltitudeCloudInstances'
        ) {
          for (let i = 0; i < obj.count; i += 1) {
            obj.getMatrixAt(i, mat);
            pos.setFromMatrixPosition(mat);
            const blocksBridgeCorridor =
              pos.x > 3.4 && pos.x < 8.8 && pos.z > 4.6 && pos.z < 7.4;
            assert.equal(
              blocksBridgeCorridor,
              false,
              `Sendero prop instance #${i} at (${pos.x.toFixed(2)}, ${pos.z.toFixed(2)}) must not block bridge approach`
            );
          }
        }
      });
    }

    zone.dispose();
    disposeObject3DTree(zone.root);
    assetManager.disposeScope(scopeId);
  }

  // Verify NPC indicator states toggle cleanly for every catalog NPC
  assert.equal(ALDEA_BRISA_NARRATIVE_CATALOG.npcs.length, 2);
  for (const npcDef of ALDEA_BRISA_NARRATIVE_CATALOG.npcs) {
    const rig = createProceduralNpcRig(npcDef);
    const indicator = rig.root.getObjectByName(`${npcDef.id}:Indicator`);
    assert.ok(indicator, `NPC ${npcDef.id} must expose a diegetic indicator group`);
    rig.setIndicatorState('none');
    assert.equal(indicator.visible, false);
    rig.setIndicatorState('quest_objective');
    assert.equal(indicator.visible, true);
    rig.animate(2.4, true, 0, 0, 0.016);
    disposeObject3DTree(rig.root);
  }

  mito.dispose();
  assetManager.disposeAll();
});

test('E18 Aldea Brisa zones include batched park/workshop/signpost props and instanced pavers/cairns within strict <150 DC budget', () => {
  const assetManager = new ProceduralAssetManager();
  const mito = createMitoRig(CANONICAL_MITO_APPEARANCE);
  const mitoDraws = countActiveMeshDrawCalls(mito.root);

  // Plaza Aldea Brisa E18 props & instanced park pavers
  const plazaScope = 'e18:plaza';
  const plaza = buildZone('aldea_brisa_plaza', assetManager, plazaScope);
  const plazaProps = plaza.root.getObjectByName('AldeaBrisaE18VillageProps');
  assert.ok(plazaProps, 'Plaza must mount AldeaBrisaE18VillageProps');
  const parkPavers = plaza.root.getObjectByName('E18ParkSteppingPavers');
  assert.ok(
    parkPavers instanceof THREE.InstancedMesh && parkPavers.count >= 18,
    'Plaza must include at least 18 instanced park/trail stepping pavers'
  );
  for (const npcDef of getNpcsForZone('aldea_brisa_plaza')) {
    const rig = createProceduralNpcRig(npcDef);
    plaza.root.add(rig.root);
    assetManager.trackInScope(plazaScope, rig.root);
  }
  const plazaTotalDc = countActiveMeshDrawCalls(plaza.root) + mitoDraws;
  assert.ok(
    plazaTotalDc < 150,
    `E18 Plaza + Elara + Mito draw calls (${plazaTotalDc}) must remain strictly under 150`
  );
  let plazaMainDc = 0;
  let plazaShadowDc = 0;
  plaza.root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh && obj.visible) {
      plazaMainDc += 1;
      if (obj.castShadow) {
        plazaShadowDc += 1;
      }
    }
  });
  assert.ok(
    plazaMainDc + plazaShadowDc < 150,
    `Plaza Aldea Brisa combined main+shadow DC (${plazaMainDc} + ${plazaShadowDc} = ${plazaMainDc + plazaShadowDc}) must stay < 150`
  );
  plaza.dispose();
  disposeObject3DTree(plaza.root);
  assetManager.disposeScope(plazaScope);

  // Sendero de los Cristales E18 wayfinding signposts & instanced trail cairns
  const senderoScope = 'e18:sendero';
  const sendero = buildZone('sendero_cristales', assetManager, senderoScope);
  const senderoProps = sendero.root.getObjectByName('SenderoE18WayfindingProps');
  assert.ok(senderoProps, 'Sendero must mount SenderoE18WayfindingProps');
  const trailCairns = sendero.root.getObjectByName('SenderoTrailCairnInstances');
  assert.ok(
    trailCairns instanceof THREE.InstancedMesh && trailCairns.count === 6,
    'Sendero must include 6 instanced stone trail cairns'
  );
  const senderoTotalDc = countActiveMeshDrawCalls(sendero.root) + mitoDraws;
  assert.ok(
    senderoTotalDc < 150,
    `E18 Sendero + Mito draw calls (${senderoTotalDc}) must remain strictly under 150`
  );
  sendero.dispose();
  disposeObject3DTree(sendero.root);
  assetManager.disposeScope(senderoScope);

  mito.dispose();
  assetManager.disposeAll();
});

test('Mito faceted Low Poly redesign: chamfered head, prismatic nose, geometric eyes, beveled hands, serene idle breathing/blinking/sway, and reduced-motion reset', () => {
  const mito = createMitoRig(CANONICAL_MITO_APPEARANCE);

  // 1. Verify faceted planar head, prismatic nose, geometric eyes, eyelids, and robust 1-DC beveled hands exist
  const requiredNames = [
    'MitoSculptedHead',
    'MitoInnerEars',
    'MitoPrismaticNose',
    'MitoNeck',
    'MitoEyeSclerae',
    'MitoEyeIrises',
    'MitoEyePupils',
    'MitoEyeCatchlights',
    'MitoLeftEyelidPivot',
    'MitoRightEyelidPivot',
    'MitoUpperLip',
    'MitoLowerLip',
    'MitoLeftHandMesh',
    'MitoRightHandMesh',
  ];
  for (const name of requiredNames) {
    assert.ok(
      mito.root.getObjectByName(name),
      `Mito rig must expose faceted mesh/pivot "${name}"`
    );
  }

  const headMesh = mito.root.getObjectByName('MitoSculptedHead') as THREE.Mesh;
  const noseMesh = mito.root.getObjectByName('MitoPrismaticNose') as THREE.Mesh;
  const leftHandMesh = mito.leftHand.getObjectByName('MitoLeftHandMesh') as THREE.Mesh;
  const rightHandMesh = mito.rightHand.getObjectByName('MitoRightHandMesh') as THREE.Mesh;
  assert.ok(
    headMesh.isMesh && noseMesh.isMesh && leftHandMesh.isMesh && rightHandMesh.isMesh
  );
  assert.equal(
    (headMesh.material as THREE.MeshStandardMaterial).flatShading,
    true,
    'Mito faceted Low Poly head must use crisp flat shading (flatShading === true)'
  );
  assert.equal(
    (noseMesh.material as THREE.MeshStandardMaterial).flatShading,
    true,
    'Mito prismatic nose must use crisp flat shading (flatShading === true)'
  );
  assert.equal(
    (leftHandMesh.material as THREE.MeshStandardMaterial).flatShading,
    true,
    'Mito faceted hands must use crisp flat shading (flatShading === true)'
  );
  // Faceted hand geometry must carry beveled BoxGeometry palm, thumb, and 4 united fingers in 1 draw call
  assert.ok(
    leftHandMesh.geometry.attributes.position.count > 400,
    'Faceted hand mesh should contain beveled BoxGeometry palm, thumb, and 4 fingers merged into 1 draw call'
  );
  assert.equal(countActiveMeshDrawCalls(mito.leftHand), 1);
  assert.equal(countActiveMeshDrawCalls(mito.rightHand), 1);

  // Verify grounded feet at Y = 0.00 and positive wrist-to-hand embed inside the leather bracer
  mito.root.updateMatrixWorld(true);
  const rigBox = new THREE.Box3().setFromObject(mito.root);
  assert.ok(
    Math.abs(rigBox.min.y) < 0.006,
    `Mito boots must stand flush at Y=0.00 (got min.y=${rigBox.min.y.toFixed(4)})`
  );
  const leftHandBox = new THREE.Box3().setFromObject(leftHandMesh);
  const leftForearmBox = new THREE.Box3().setFromObject(mito.leftForearm);
  assert.ok(
    leftHandBox.max.y > leftForearmBox.min.y + 0.015,
    'Beveled hand wrist plug must overlap solidly inside the forearm leather bracer'
  );

  // 2. Verify serene idle kinematics: subtle breathing, grounded sway, shoulder lift, relaxed wrists, organic blink
  let minChestZ = Infinity;
  let maxChestZ = -Infinity;
  let minHipX = Infinity;
  let maxHipX = -Infinity;
  let minShoulderY = Infinity;
  let maxShoulderY = -Infinity;

  for (let i = 0; i <= 80; i += 1) {
    const t = i * 0.1;
    mito.animate(t, false, 0, 0.1, false, 0);
    minChestZ = Math.min(minChestZ, mito.torsoGroup.scale.z);
    maxChestZ = Math.max(maxChestZ, mito.torsoGroup.scale.z);
    minHipX = Math.min(minHipX, mito.hipsGroup.position.x);
    maxHipX = Math.max(maxHipX, mito.hipsGroup.position.x);
    minShoulderY = Math.min(minShoulderY, mito.leftArm.position.y);
    maxShoulderY = Math.max(maxShoulderY, mito.leftArm.position.y);
  }
  assert.ok(
    maxChestZ - minChestZ > 0.02 && maxChestZ - minChestZ < 0.06,
    `Serene idle chest breathing should be subtle and organic (range=${(maxChestZ - minChestZ).toFixed(4)})`
  );
  assert.ok(
    maxHipX - minHipX > 0.01 && maxHipX - minHipX < 0.03,
    `Serene idle grounded hip sway should stay subtle (range=${(maxHipX - minHipX).toFixed(4)})`
  );
  assert.ok(
    maxShoulderY - minShoulderY > 0.008 && maxShoulderY - minShoulderY < 0.025,
    `Serene idle shoulder lift should track breathing subtly (range=${(maxShoulderY - minShoulderY).toFixed(4)})`
  );

  // Faceted upper eyelid blink sweep: open at t=1.0s, closed near single-blink peak t=3.21s & double-blink peak t=6.905s
  const leftLid = mito.root.getObjectByName('MitoLeftEyelidPivot')!;
  const rightLid = mito.root.getObjectByName('MitoRightEyelidPivot')!;
  mito.animate(1.0, false, 0, 0.016, false, 0);
  const openRot = leftLid.rotation.x;
  mito.animate(3.21, false, 0, 0.016, false, 0);
  const closedRot = leftLid.rotation.x;
  mito.animate(6.905, false, 0, 0.016, false, 0);
  const doubleBlinkRot = rightLid.rotation.x;
  assert.ok(
    Math.abs(closedRot - openRot) > 1.0,
    `Faceted upper eyelids must sweep closed during serene blink (open=${openRot.toFixed(2)}, closed=${closedRot.toFixed(2)})`
  );
  assert.ok(
    Math.abs(doubleBlinkRot - openRot) > 0.9,
    `Faceted upper eyelids must also sweep closed during occasional double-blink (rot=${doubleBlinkRot.toFixed(2)})`
  );

  // 3. Verify reducedMotion cleanly resets torso scale, grounded hips, and open eyelids
  mito.animate(3.21, true, 0, 0.016, false, 0);
  assert.equal(mito.torsoGroup.scale.x, 1);
  assert.equal(mito.torsoGroup.scale.y, 1);
  assert.equal(mito.torsoGroup.scale.z, 1);
  assert.equal(mito.hipsGroup.position.x, 0);
  assert.equal(leftLid.rotation.x, openRot);

  // 4. Verify strict matte compliance across all skin tones and facial features
  for (let i = 0; i < SKIN_TONE_OPTIONS.length; i += 1) {
    const skinTone = SKIN_TONE_OPTIONS[i].id;
    mito.updateAppearance({
      ...CANONICAL_MITO_APPEARANCE,
      skinTone,
      facialFeature: i === 0 ? 'bandaid' : i === 1 ? 'short-beard' : 'rosy-cheeks',
    });
    assertStrictMatteTree(mito.root, `mitoFaceted/${skinTone}`);
  }

  mito.dispose();
});

test('Mito natural hip/torso sprint kinematics, jump arc and expressive emotes work cleanly', () => {
  const mito = createMitoRig(CANONICAL_MITO_APPEARANCE);

  // Warm up sprint locomotion and sample lateral hip shift + torso counter-tilt
  let maxAbsHipX = 0;
  let counterTiltObserved = false;
  let maxPelvicPitch = 0;
  for (let step = 0; step < 40; step += 1) {
    mito.animate(step * 0.025, false, 1.0, 0.025, true, 0);
    maxAbsHipX = Math.max(maxAbsHipX, Math.abs(mito.hipsGroup.position.x));
    maxPelvicPitch = Math.max(maxPelvicPitch, mito.hipsGroup.rotation.x);
    if (
      Math.abs(mito.hipsGroup.rotation.z) > 0.015 &&
      Math.sign(mito.torsoGroup.rotation.z) === -Math.sign(mito.hipsGroup.rotation.z)
    ) {
      counterTiltObserved = true;
    }
  }
  assert.ok(
    maxAbsHipX > 0.012,
    `Sprint gait should produce natural lateral hip weight shift (max=${maxAbsHipX.toFixed(4)})`
  );
  assert.ok(
    maxPelvicPitch > 0.08,
    `Sprint gait should apply pelvic anterior tilt (max=${maxPelvicPitch.toFixed(4)})`
  );
  assert.ok(
    counterTiltObserved,
    'Torso must counter-tilt laterally opposite to hip drop during sprint'
  );

  // Verify waist belt/pouch slot is mounted directly on hipsGroup (not torsoGroup)
  const waistSlot = mito.hipsGroup.getObjectByName('Slot_MitoWaist');
  assert.ok(waistSlot, 'Slot_MitoWaist must exist under hipsGroup');
  assert.equal(
    mito.torsoGroup.getObjectByName('Slot_MitoWaist'),
    undefined,
    'Slot_MitoWaist must not be parented under torsoGroup'
  );
  // Waist belt must smoothly bridge hips -> torso rotation so it never juts out behind the back
  assert.ok(
    Math.abs(waistSlot.rotation.x - mito.torsoGroup.rotation.x * 0.58) < 1e-4 &&
      Math.abs(waistSlot.rotation.y - mito.torsoGroup.rotation.y * 0.52) < 1e-4,
    'Slot_MitoWaist must smoothly interpolate between hipsGroup and torsoGroup during locomotion'
  );

  // Trigger jump and verify airborne height peak & pelvic articulation
  mito.animate(2.0, false, 0, 0.016, false, 0);
  const baseHipY = mito.hipsGroup.position.y;
  mito.triggerJump();
  let peakHipY = baseHipY;
  let maxJumpHipRotY = 0;
  for (let step = 1; step <= 30; step += 1) {
    mito.animate(2.0 + step * 0.02, false, 0, 0.02, false, 0);
    peakHipY = Math.max(peakHipY, mito.hipsGroup.position.y);
    maxJumpHipRotY = Math.max(maxJumpHipRotY, Math.abs(mito.hipsGroup.rotation.y));
  }
  assert.ok(
    peakHipY - baseHipY > 0.2,
    `Jump animation should lift hips cleanly (deltaY=${(peakHipY - baseHipY).toFixed(3)})`
  );
  assert.ok(
    maxJumpHipRotY > 0.06,
    `Jump animation should articulate pelvis (maxJumpHipRotY=${maxJumpHipRotY.toFixed(3)})`
  );

  // Trigger wave emote and verify raised right arm + hip weight shift
  mito.triggerEmote('wave');
  mito.animate(3.2, false, 0, 0.25, false, 0);
  assert.ok(
    mito.rightArm.rotation.x < -1.0,
    `Wave emote should raise right arm (rotX=${mito.rightArm.rotation.x.toFixed(2)})`
  );
  assert.ok(
    Math.abs(mito.hipsGroup.rotation.z) > 0.04,
    `Wave emote should tilt hips naturally (rotZ=${mito.hipsGroup.rotation.z.toFixed(3)})`
  );

  // Trigger celebrate emote and verify both arms raised + hip groove
  mito.triggerEmote('celebrate');
  mito.animate(3.6, false, 0, 0.25, false, 0);
  assert.ok(
    mito.leftArm.rotation.x < -1.0 && mito.rightArm.rotation.x < -1.0,
    `Celebrate emote should raise both arms (L=${mito.leftArm.rotation.x.toFixed(2)}, R=${mito.rightArm.rotation.x.toFixed(2)})`
  );
  assert.ok(
    Math.abs(mito.hipsGroup.rotation.y) > 0.05,
    `Celebrate emote should groove hips (rotY=${mito.hipsGroup.rotation.y.toFixed(3)})`
  );

  // Trigger inspect emote and verify pelvic lean/turn
  mito.triggerEmote('inspect');
  mito.animate(4.0, false, 0, 0.25, false, 0);
  assert.ok(
    Math.abs(mito.hipsGroup.rotation.y) > 0.05 && mito.hipsGroup.rotation.x > 0.04,
    `Inspect emote should engage pelvis (rotX=${mito.hipsGroup.rotation.x.toFixed(3)}, rotY=${mito.hipsGroup.rotation.y.toFixed(3)})`
  );

  // Verify two-segment neck hierarchy (torsoGroup -> neckGroup -> headGroup)
  assert.equal(
    mito.neckGroup.parent,
    mito.torsoGroup,
    'neckGroup must be child of torsoGroup'
  );
  assert.equal(
    mito.headGroup.parent,
    mito.neckGroup,
    'headGroup must be child of neckGroup'
  );

  // Verify turn anticipation engages neck, head and eye gaze
  const eyeGaze = mito.headGroup.getObjectByName('MitoEyeGaze');
  const eyebrows = mito.headGroup.getObjectByName('Slot_MitoEyebrows');
  const lowerLip = mito.headGroup.getObjectByName('MitoLowerLip');
  assert.ok(eyeGaze && eyebrows && lowerLip, 'Facial expression nodes must exist');
  for (let step = 0; step < 12; step += 1) {
    mito.animate(4.1 + step * 0.02, false, 0.6, 0.02, false, 2.2);
  }
  assert.ok(
    mito.neckGroup.rotation.y > 0.03 && eyeGaze.position.x > 0.002,
    `Turn anticipation should steer neck and eye gaze (neckY=${mito.neckGroup.rotation.y.toFixed(3)}, gazeX=${eyeGaze.position.x.toFixed(4)})`
  );

  // Trigger celebrate emote and verify expressive brows & open mouth
  mito.triggerEmote('celebrate');
  for (let step = 0; step < 12; step += 1) {
    mito.animate(4.5 + step * 0.02, false, 0, 0.02, false, 0);
  }
  assert.ok(
    eyebrows.position.y > 0.004 && lowerLip.position.y < -0.103,
    `Celebrate emote should lift eyebrows and open mouth (browY=${eyebrows.position.y.toFixed(4)}, lipY=${lowerLip.position.y.toFixed(4)})`
  );

  // Trigger think emote & continuous looping: verify chin-rest arm pose, contemplative head tilt, asymmetric brow, upward gaze, and sustained loop beyond one-shot duration
  mito.setLoopingEmote('think');
  for (let step = 0; step < 30; step += 1) {
    mito.animate(5.0 + step * 0.1, false, 0, 0.1, false, 0);
  }
  assert.ok(
    mito.rightArm.rotation.x < -1.0 && mito.rightForearm.rotation.x < -1.0,
    `Looping think emote must sustain raised hand-to-chin pose after 3s (armX=${mito.rightArm.rotation.x.toFixed(2)}, forearmX=${mito.rightForearm.rotation.x.toFixed(2)})`
  );
  assert.ok(
    Math.abs(mito.headGroup.rotation.z) > 0.06,
    `Think emote should tilt head contemplatively (headZ=${mito.headGroup.rotation.z.toFixed(3)})`
  );
  assert.ok(
    Math.abs(eyebrows.rotation.z) > 0.02 && eyeGaze.position.y > 0.003,
    `Think emote should apply asymmetric brow tilt and upward gaze (browZ=${eyebrows.rotation.z.toFixed(4)}, gazeY=${eyeGaze.position.y.toFixed(4)})`
  );

  // Switching loop to wave & clearing loop returns cleanly to idle
  mito.setLoopingEmote('wave');
  for (let step = 0; step < 12; step += 1) {
    mito.animate(8.2 + step * 0.05, false, 0, 0.05, false, 0);
  }
  assert.ok(
    mito.rightArm.rotation.x < -1.5,
    `Looping wave emote must sustain greeting wave (armX=${mito.rightArm.rotation.x.toFixed(2)})`
  );

  mito.setLoopingEmote(null);
  for (let step = 0; step < 24; step += 1) {
    mito.animate(9.0 + step * 0.05, false, 0, 0.05, false, 0);
  }
  assert.ok(
    Math.abs(mito.rightArm.rotation.x) < 0.25,
    `Clearing loop must blend arms back to calm idle (armX=${mito.rightArm.rotation.x.toFixed(2)})`
  );

  // reducedMotion resets active animations & facial expressions immediately
  mito.setLoopingEmote('think');
  mito.animate(10.5, true, 0, 0.016, false, 0);
  assert.equal(mito.hipsGroup.rotation.x, 0);
  assert.equal(mito.torsoGroup.rotation.z, 0);
  assert.equal(mito.neckGroup.rotation.y, 0);
  assert.equal(eyeGaze.position.x, 0);
  assert.equal(eyeGaze.position.y, 0);
  assert.equal(eyebrows.position.y, 0);
  assert.equal(eyebrows.rotation.z, 0);

  mito.dispose();
});

test('NPC procedural rigs share articulated hips/torso/neck/head hierarchy and live facial expressions', () => {
  const npcDef = ALDEA_BRISA_NARRATIVE_CATALOG.npcs[0];
  const npc = createProceduralNpcRig(npcDef);
  npc.root.position.set(0, 0, 0);

  const hips = npc.root.getObjectByName(`${npcDef.id}:Hips`);
  const torso = npc.root.getObjectByName(`${npcDef.id}:Torso`);
  const neck = npc.root.getObjectByName(`${npcDef.id}:Neck`);
  const head = npc.root.getObjectByName(`${npcDef.id}:Head`);
  const eyeGaze = npc.root.getObjectByName(`${npcDef.id}:EyeGaze`);
  const eyebrows = npc.root.getObjectByName(`${npcDef.id}:Eyebrows`);
  const mouth = npc.root.getObjectByName(`${npcDef.id}:Mouth`);

  assert.ok(
    hips && torso && neck && head,
    'NPC must have articulated Hips/Torso/Neck/Head'
  );
  assert.equal(torso.parent, hips, 'NPC Torso must be child of Hips');
  assert.equal(neck.parent, torso, 'NPC Neck must be child of Torso');
  assert.equal(head.parent, neck, 'NPC Head must be child of Neck');
  assert.ok(eyeGaze && eyebrows && mouth, 'NPC facial expression nodes must exist');

  // Approach NPC from the side to trigger progressive gaze, neck articulation & warm expression
  for (let step = 0; step < 20; step += 1) {
    npc.animate(1.0 + step * 0.03, false, 1.8, 1.4, 0.03);
  }
  assert.ok(
    Math.abs(hips.rotation.y) > 0.01 || Math.abs(hips.position.x) > 0.005,
    'NPC hips must articulate naturally'
  );
  assert.ok(
    eyebrows.position.y > 0.004 && mouth.scale.x > 1.08,
    `NPC should express warm greeting when Mito is near (browY=${eyebrows.position.y.toFixed(4)}, mouthScaleX=${mouth.scale.x.toFixed(3)})`
  );

  // reducedMotion resets NPC rig and facial expressions cleanly
  npc.animate(2.0, true, 1.8, 1.4, 0.016);
  assert.equal(hips.rotation.y, 0);
  assert.equal(neck.rotation.y, 0);
  assert.equal(eyeGaze.position.x, 0);
  assert.equal(eyebrows.position.y, 0);
  assert.equal(mouth.scale.x, 1);

  disposeObject3DTree(npc.root);

  // Verify Dra. Elara Lumen has distinct reference traits & silhouette vs. Alma
  const elaraDef = ALDEA_BRISA_NARRATIVE_CATALOG.npcs.find((n) => n.id === 'npc_elara');
  assert.ok(elaraDef, 'npc_elara must exist in narrative catalog');
  assert.equal(elaraDef.palette.hairStyle, 'short_silver_crop');
  assert.equal(elaraDef.palette.outfitStyle, 'cardigan_blouse');
  assert.equal(elaraDef.palette.eyewear, 'half_rim_glasses');
  assert.equal(elaraDef.palette.earrings, 'gold_hoops');
  assert.equal(elaraDef.palette.personality, 'wise_scholar');

  const elaraRig = createProceduralNpcRig(elaraDef);
  const elaraScale = elaraRig.root.getObjectByName('npc_elara:BodyScale');
  assert.ok(elaraScale, 'Elara rig must include BodyScale group');
  assert.notEqual(
    elaraScale.scale.y,
    npcDef.palette.bodyScale?.height ?? 1,
    'Elara and Alma must have distinct body proportions'
  );
  assertStrictMatteTree(elaraRig.root, 'npc_elara_reference');
  disposeObject3DTree(elaraRig.root);
});

test('Aldea Brisa organic paths, stepping flagstones, translucent Río Brisa shader, shoreline boulders, and reeds build and animate cleanly', () => {
  const assetManager = new ProceduralAssetManager();
  const scopeId = 'test:aldea-river-paths';
  const zone = buildAldeaBrisaPlazaZone({
    assetManager,
    scopeId,
    theme: DIORAMA_PALETTE_THEMES.adventure,
    quality: 'high',
    isSoftwareWebGL: true,
  });

  const pathsMesh = zone.root.getObjectByName('AldeaBrisaOrganicPaths') as
    THREE.Mesh | undefined;
  assert.ok(pathsMesh?.isMesh, 'Contoured organic dirt paths mesh must exist');

  const paversGroup = zone.root.getObjectByName('AldeaBrisaFlagstonePathSegments');
  assert.ok(paversGroup, 'Modular AldeaBrisaFlagstonePathSegments group must exist');
  const paversMesh = zone.root.getObjectByName('E18ParkSteppingPavers') as
    THREE.InstancedMesh | undefined;
  assert.ok(
    paversMesh instanceof THREE.InstancedMesh && paversMesh.count >= 16,
    `Expected primary flagstone variant E18ParkSteppingPavers with >= 16 segments (got ${paversMesh?.count ?? 0})`
  );
  let totalFlagstoneSegments = 0;
  paversGroup.traverse((obj) => {
    if (obj instanceof THREE.InstancedMesh) {
      totalFlagstoneSegments += obj.count;
    }
  });
  assert.ok(
    totalFlagstoneSegments >= 50,
    `Expected >= 50 total instanced artisanal flagstone segments across Plaza & trails (got ${totalFlagstoneSegments})`
  );

  const bouldersMesh = zone.root.getObjectByName('AldeaBrisaShoreBoulders') as
    THREE.InstancedMesh | undefined;
  assert.ok(
    bouldersMesh instanceof THREE.InstancedMesh && bouldersMesh.count >= 25,
    `Expected >= 25 instanced shoreline/submerged boulders (got ${bouldersMesh?.count ?? 0})`
  );

  const aquaticMesh = zone.root.getObjectByName('AldeaBrisaAquaticEcosystem') as
    THREE.Mesh | undefined;
  const aquaticSummary = aquaticMesh?.userData.cozyAquaticSummary as
    CozyAquaticEcosystemSummary | undefined;
  assert.ok(
    aquaticMesh?.isMesh && (aquaticSummary?.cattailClusterCount ?? 0) >= 25,
    `Expected >= 25 riverside cattail reed clusters in AldeaBrisaAquaticEcosystem (got ${aquaticSummary?.cattailClusterCount ?? 0})`
  );

  const waterMesh = zone.root.getObjectByName('RioBrisaWaterRibbon') as
    THREE.Mesh | undefined;
  assert.ok(waterMesh?.isMesh, 'RioBrisaWaterRibbon mesh must exist');
  assert.ok(
    waterMesh.material instanceof THREE.ShaderMaterial,
    'Río Brisa must use custom translucent GLSL ShaderMaterial'
  );
  const waterMat = waterMesh.material as THREE.ShaderMaterial;
  assert.equal(waterMat.transparent, true, 'Water material must be translucent');
  const depthAttr = waterMesh.geometry.getAttribute('aWaterDepth');
  assert.ok(
    depthAttr && depthAttr.count > 200,
    'Water geometry must store local water depth'
  );
  let maxDepth = 0;
  for (let i = 0; i < depthAttr.count; i += 1) {
    maxDepth = Math.max(maxDepth, depthAttr.getX(i));
  }
  assert.ok(
    maxDepth > 0.65,
    `Remanso lagoon water depth attribute must reflect carved basin (got maxDepth=${maxDepth.toFixed(3)})`
  );

  // Water time uniform advances when animated and pauses when reducedMotion=true
  assert.equal(waterMat.uniforms.uTime.value, 0);
  zone.update(0.016, 2.5, false);
  assert.equal(waterMat.uniforms.uTime.value, 2.5);
  zone.update(0.016, 5.0, true);
  assert.equal(waterMat.uniforms.uTime.value, 2.5);

  // Palette switching updates shallow/deep water uniforms cleanly
  const adventureShallowHex = (
    waterMat.uniforms.uShallowColor.value as THREE.Color
  ).getHex();
  zone.applyPalette(DIORAMA_PALETTE_THEMES.dusk);
  const duskShallowHex = (waterMat.uniforms.uShallowColor.value as THREE.Color).getHex();
  assert.notEqual(
    duskShallowHex,
    adventureShallowHex,
    'Water shader palette must update when switching DioramaPaletteTheme'
  );

  zone.dispose();
  disposeObject3DTree(zone.root);
  assetManager.disposeScope(scopeId);
  assetManager.disposeAll();
});

test('Procedural flagstone path segment generator & faceted Low Poly grass meet geometry, slope, palette, and matte invariants', () => {
  // 1. Standalone archetype checks for both village_artisanal and reusable mountain_trail presets
  for (const preset of ['village_artisanal', 'mountain_trail'] as const) {
    for (let v = 0; v < 3; v += 1) {
      const arch = createFlagstoneSegmentArchetype(v, preset);
      assert.ok(
        arch.stoneCount >= 7,
        `${preset} variant ${v} must bundle >= 7 beveled slabs & pebbles (got ${arch.stoneCount})`
      );
      assert.ok(
        arch.geometry.getAttribute('position') && arch.geometry.getAttribute('color'),
        `${preset} variant ${v} must expose position and per-stone vertex color attributes`
      );
      arch.geometry.dispose();
    }
  }

  // 2. Curve instantiation on an inclined mountain trail (reusability for Sendero de los Cristales)
  const slopedHandle = generateProceduralFlagstonePaths({
    curves: [
      {
        id: 'sendero_probe',
        halfWidth: 1.1,
        controlPoints: [
          [0, 6],
          [0, 10],
          [2, 14],
          [5, 18],
        ],
        steppingStones: true,
        stoneSpacing: 1.45,
      },
    ],
    heightAt: (x, z) => 0.34 + (z - 6) * 0.22 + x * 0.08,
    shouldSkip: (_x, z) => z > 11.2 && z < 12.6,
    stylePreset: 'mountain_trail',
    seed: 9091,
    quality: 'high',
    theme: DIORAMA_PALETTE_THEMES.adventure,
    plazaExcludeRadius: 0,
  });
  assert.ok(
    slopedHandle.variantMeshes.length >= 2 && slopedHandle.variantMeshes.length <= 3,
    'Generator must batch variants into at most 3 InstancedMeshes'
  );
  assert.ok(
    slopedHandle.totalSegmentsPlaced >= 6,
    `Sloped curve should place >= 6 segments (got ${slopedHandle.totalSegmentsPlaced})`
  );
  assertStrictMatteTree(slopedHandle.group, 'flagstone_mountain_trail');

  // Verify slope alignment tilts the segment's local up vector away from vertical (0, 1, 0)
  const firstMesh = slopedHandle.variantMeshes[0];
  const mat4 = new THREE.Matrix4();
  firstMesh.getMatrixAt(0, mat4);
  const segUp = new THREE.Vector3(0, 1, 0).applyMatrix4(
    new THREE.Matrix4().extractRotation(mat4)
  );
  assert.ok(
    segUp.y < 0.995 && segUp.y > 0.8,
    `Flagstone segment must tilt smoothly with terrain slope (got up.y=${segUp.y.toFixed(4)})`
  );

  // Quality scaling trims active instances cleanly
  const highCount = slopedHandle.variantMeshes.reduce((s, m) => s + m.count, 0);
  slopedHandle.applyQuality('low');
  const lowCount = slopedHandle.variantMeshes.reduce((s, m) => s + m.count, 0);
  assert.ok(
    lowCount <= highCount && lowCount >= 1,
    'Low quality must reduce or preserve valid counts'
  );

  // Verify exclusion gap was respected (no segment placed in z in [11.25, 12.55])
  const posVec = new THREE.Vector3();
  for (const mesh of slopedHandle.variantMeshes) {
    for (let i = 0; i < mesh.count; i += 1) {
      mesh.getMatrixAt(i, mat4);
      posVec.setFromMatrixPosition(mat4);
      assert.ok(
        !(posVec.z > 11.25 && posVec.z < 12.55),
        `Excluded gap must not contain flagstone segments (found z=${posVec.z.toFixed(2)})`
      );
    }
  }
  disposeObject3DTree(slopedHandle.group);

  // 3. Faceted Low Poly grass + micro-relief invariants in Aldea Brisa
  // Protected footprints (houses, plaza, organic paths) stay strictly flat (relief === 0)
  assert.equal(computeAldeaMeadowReliefMask(0, 0), 0, 'Central Plaza must stay flat');
  assert.equal(
    computeAldeaMeadowReliefMask(-12.2, -2.0),
    0,
    'Casa de Mito footprint must stay flat'
  );
  assert.equal(
    computeAldeaMeadowReliefMask(-1.0, 6.9),
    0,
    'Organic bridge path must stay flat'
  );
  assert.equal(
    computeAldeaMeadowMicroRelief(2.8, 9.6),
    0,
    'SE Cottage must have 0 micro-relief'
  );

  // Open meadow areas across the island exhibit gentle non-zero Low Poly micro-relief
  let openSamplesWithRelief = 0;
  let maxAbsRelief = 0;
  for (let mx = -18; mx <= 18; mx += 2) {
    for (let mz = -18; mz <= 18; mz += 2) {
      if (Math.hypot(mx, mz) > 21.5) continue;
      const mask = computeAldeaMeadowReliefMask(mx, mz);
      const relief = Math.abs(computeAldeaMeadowMicroRelief(mx, mz));
      maxAbsRelief = Math.max(maxAbsRelief, relief);
      if (mask > 0.5 && relief > 0.012) {
        openSamplesWithRelief += 1;
      }
    }
  }
  assert.ok(
    openSamplesWithRelief >= 45,
    `Open meadow grid must exhibit broad Low Poly micro-relief (got ${openSamplesWithRelief} cells)`
  );
  assert.ok(
    maxAbsRelief > 0.04 && maxAbsRelief < 0.16,
    `Micro-relief amplitude must stay subtle yet perceptible (got max=${maxAbsRelief.toFixed(4)}m)`
  );

  // Inspect actual AldeaBrisaTriangulatedGround mesh for non-indexed per-face flat colors + palette updates
  const assetManager = new ProceduralAssetManager();
  const scopeId = 'test:faceted-grass';
  const plaza = buildAldeaBrisaPlazaZone({
    assetManager,
    scopeId,
    theme: DIORAMA_PALETTE_THEMES.adventure,
    quality: 'high',
    isSoftwareWebGL: true,
  });
  const groundMesh = plaza.root.getObjectByName('AldeaBrisaTriangulatedGround') as
    THREE.Mesh | undefined;
  assert.ok(groundMesh?.isMesh, 'AldeaBrisaTriangulatedGround must exist');
  assert.ok(
    groundMesh.geometry.index !== null,
    'Cozy Low Poly meadow ground must stay indexed for smooth vertex normals and soft organic gradients'
  );
  assert.equal(
    (groundMesh.material as THREE.MeshStandardMaterial).flatShading,
    false,
    'Cozy Low Poly meadow ground must disable flatShading to reduce harsh triangle seams'
  );
  const colAttr = groundMesh.geometry.getAttribute('color') as THREE.BufferAttribute;
  assert.ok(
    colAttr && colAttr.count >= 3000,
    'Terrain must contain per-vertex regional and path-edge colors'
  );

  // Verify smooth organic tonal diversity across the full island (plaza, meadow, olive, sunlit green, ochre path halos, riverbed)
  const uniqueGreens = new Set<string>();
  const stride = Math.max(1, Math.floor(colAttr.count / 600));
  for (let v = 0; v < colAttr.count; v += stride) {
    uniqueGreens.add(
      `${Math.round(colAttr.getX(v) * 100)}_${Math.round(colAttr.getY(v) * 100)}`
    );
  }
  assert.ok(
    uniqueGreens.size >= 15,
    `Cozy meadow must exhibit rich organic regional color diversity (got ${uniqueGreens.size} tones)`
  );

  // Palette switching updates terrain vertex colors dynamically (adventure -> frost)
  const advG = colAttr.getY(300);
  const advB = colAttr.getZ(300);
  plaza.applyPalette(DIORAMA_PALETTE_THEMES.frost);
  const frostG = colAttr.getY(300);
  const frostB = colAttr.getZ(300);
  assert.ok(
    Math.abs(frostG - advG) > 0.01 || Math.abs(frostB - advB) > 0.01,
    'Switching palette to frost must recolor Cozy meadow vertices'
  );

  // Confirm ALDEA_PATH_CURVES remain intact & strictly matte
  assert.ok(
    ALDEA_PATH_CURVES.length >= 10,
    'Aldea Brisa must keep all organic path curves'
  );
  assertStrictMatteTree(plaza.root, 'aldea_brisa_faceted_grass_and_flagstones');

  plaza.dispose();
  disposeObject3DTree(plaza.root);
  assetManager.disposeScope(scopeId);
  assetManager.disposeAll();
});

test('E30 watertight 76-segment cliff, volumetric SW waterfall & soft foam, mitered rim rocks, and lower valley cloud-sea horizon blending uphold matte PBR and < 150 DC', () => {
  const assetManager = new ProceduralAssetManager();
  const scopeId = 'e30-watertight-rim-waterfall-cloudsea';
  const plaza = buildZone('aldea_brisa_plaza', assetManager, scopeId);

  // 1. Watertight 76-segment cliff stitched 1:1 to grass skirt
  const cliffMesh = plaza.root.getObjectByName('AldeaBrisaWatertightCliff') as
    THREE.Mesh | undefined;
  assert.ok(cliffMesh?.isMesh, 'Aldea Brisa must mount AldeaBrisaWatertightCliff');
  assert.equal(cliffMesh.userData.stitchedSegments, 76);
  assert.equal(cliffMesh.userData.watertightRim, true);
  const cliffPos = cliffMesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  const cliffCol = cliffMesh.geometry.getAttribute('color') as THREE.BufferAttribute;
  assert.ok(
    cliffPos && cliffPos.count > 1500,
    'Stitched cliff must carry multi-strata geometry'
  );
  assert.ok(
    cliffCol && cliffCol.count === cliffPos.count,
    'Stitched cliff must supply per-triangle vertex colors'
  );

  // 2. Soft translucent waterfall foam veil (no floating opaque icosahedron rocks) & deep waterfall plunge
  const mistObj = plaza.root.getObjectByName('RioBrisaWaterfallMist') as
    THREE.Mesh | undefined;
  assert.ok(mistObj?.isMesh, 'Aldea Brisa must mount RioBrisaWaterfallMist');
  assert.equal(
    mistObj instanceof THREE.InstancedMesh,
    false,
    'Waterfall mist must use soft translucent spray veil rather than rigid opaque InstancedMesh rocks'
  );
  assert.ok(
    mistObj.material instanceof THREE.ShaderMaterial && mistObj.material.transparent,
    'Waterfall mist must use a transparent ShaderMaterial foam veil'
  );

  const riverMesh = plaza.root.getObjectByName('RioBrisaWaterRibbon') as
    THREE.Mesh | undefined;
  assert.ok(riverMesh?.isMesh);
  riverMesh.geometry.computeBoundingBox();
  assert.ok(
    (riverMesh.geometry.boundingBox?.min.y ?? 0) <= -9.5,
    'SW waterfall curtain must plunge deeply into the lower valley cloud sea'
  );

  // 3. Lower valley cloud sea + atmospheric mist veil + extended distant mountain bases
  const mistSea = plaza.root.getObjectByName('ScenicValleyMistSea') as
    THREE.Mesh | undefined;
  assert.ok(
    mistSea?.isMesh && mistSea.material instanceof THREE.ShaderMaterial,
    'Horizon must mount ScenicValleyMistSea translucent atmospheric cloud-sea veil'
  );
  const lowerClouds = plaza.root.getObjectByName('ScenicLowerCloudSea') as
    THREE.InstancedMesh | undefined;
  assert.ok(
    lowerClouds instanceof THREE.InstancedMesh && lowerClouds.count >= 40,
    'Horizon must mount >= 40 lower Low Poly cloud-sea banks'
  );
  const foothills = plaza.root.getObjectByName('ScenicArenalFoothills') as
    THREE.Mesh | undefined;
  assert.ok(foothills?.isMesh);
  foothills.geometry.computeBoundingBox();
  assert.ok(
    (foothills.geometry.boundingBox?.min.y ?? 0) <= -14.0,
    'Foothills must extend deeply into the lower valley cloud sea so no flat cutoff is visible'
  );

  // Exercise solar sunset update & animation step on cloud sea + waterfall mist
  plaza.update(0.032, 2.4, false);
  plaza.updateSolarLighting?.(
    new THREE.Vector3(-0.78, 0.22, 0.58).normalize(),
    new THREE.Color(0xffb45a),
    new THREE.Color(0xf4b986),
    new THREE.Color(0xd29976),
    0.92
  );
  assert.ok(
    Math.abs(
      ((mistSea.material as THREE.ShaderMaterial).uniforms.uGoldenFactor
        .value as number) - 0.92
    ) < 1e-6,
    'Valley cloud-sea veil must react cleanly to golden sunset solar lighting'
  );

  // 4. Outer-rim basalt rocks & SW waterfall gorge framing recorded in perimeterWallSummary
  const villageGroup = plaza.root.getObjectByName('AldeaBrisaE18VillageProps');
  const wallSummary = villageGroup?.userData.perimeterWallSummary as
    | {
        wallSegmentCount: number;
        pillarCount: number;
        openingCount: number;
        rimRockCount: number;
      }
    | undefined;
  assert.ok(
    (wallSummary?.rimRockCount ?? 0) >= 30,
    `Outer rim + waterfall gorge must include >= 30 sculpted basalt rocks (got ${wallSummary?.rimRockCount ?? 0})`
  );

  // 5. Strict matte PBR & draw-call budget (< 150 DC)
  assertStrictMatteTree(plaza.root, 'aldea_brisa_e30_sealed_rim_cloud_sea');

  let totalDrawCalls = 2; // persistent footstep particle pools
  plaza.root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) totalDrawCalls += 1;
  });
  const mito = createMitoRig(CANONICAL_MITO_APPEARANCE);
  mito.root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) totalDrawCalls += 1;
  });
  const npcs = getNpcsForZone('aldea_brisa_plaza').map((npc) =>
    createProceduralNpcRig(npc)
  );
  for (const npc of npcs) {
    npc.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) totalDrawCalls += 1;
    });
  }
  assert.ok(
    totalDrawCalls < 150,
    `Aldea Brisa with sealed cliff, cloud sea & mist veil must stay < 150 DC (got ${totalDrawCalls} DC)`
  );

  disposeObject3DTree(mito.root);
  for (const npc of npcs) {
    disposeObject3DTree(npc.root);
  }
  plaza.dispose();
  disposeObject3DTree(plaza.root);
  assetManager.disposeScope(scopeId);
  assetManager.disposeAll();
});

test('3D faceted grass patches and scenic Arenal horizon hills enforce per-triangle color diversity, exclusion safety, slope alignment, and palette reactivity', () => {
  // 1. Validate all 3 sculpted 3D grass patch archetypes
  for (let v = 0; v < 3; v += 1) {
    const arch = createFacetedGrassPatchArchetype(v, DIORAMA_PALETTE_THEMES.adventure);
    assert.ok(
      arch.geometry.index !== null,
      `Grass patch archetype ${v} must be indexed for smooth Cozy Low Poly turf blending`
    );
    const pos = arch.geometry.getAttribute('position') as THREE.BufferAttribute;
    const col = arch.geometry.getAttribute('color') as THREE.BufferAttribute;
    assert.ok(
      pos && col && arch.triCount >= 24,
      `Archetype ${v} must expose >=24 triangles`
    );

    // Verify grounded skirt sinks below y = 0 and crown rises gently above y = 0
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < pos.count; i += 1) {
      minY = Math.min(minY, pos.getY(i));
      maxY = Math.max(maxY, pos.getY(i));
    }
    assert.ok(
      minY <= -0.1,
      `Archetype ${v} must have a grounded skirt (minY=${minY.toFixed(3)})`
    );
    assert.ok(
      maxY >= 0.06 && maxY <= 0.18,
      `Archetype ${v} height must remain subtle & walkable (maxY=${maxY.toFixed(3)})`
    );

    // Verify smooth organic tonal variation across vertices
    const tones = new Set<string>();
    for (let i = 0; i < col.count; i += 1) {
      tones.add(`${Math.round(col.getX(i) * 100)}_${Math.round(col.getY(i) * 100)}`);
    }
    assert.ok(
      tones.size >= 4,
      `Archetype ${v} must exhibit organic vertex color variation (got ${tones.size})`
    );

    // Palette reactivity on archetype vertex colors
    const advG = col.getY(0);
    arch.applyPalette(DIORAMA_PALETTE_THEMES.frost);
    const frostG = col.getY(0);
    const frostB = col.getZ(0);
    arch.applyPalette(DIORAMA_PALETTE_THEMES.dusk);
    const duskB = col.getZ(0);
    assert.ok(
      Math.abs(frostG - advG) > 0.01 || Math.abs(duskB - frostB) > 0.01,
      `Archetype ${v} must recolor triangles dynamically across palettes`
    );
    arch.geometry.dispose();
  }

  // 2. Placement safety validator rejects plaza, buildings, paths, crop plot, bridge, pier, and river
  assert.equal(isValidAldeaGrassPatchSpot(0, 0, 1.2), false, 'Must reject Central Plaza');
  assert.equal(
    isValidAldeaGrassPatchSpot(-12.2, -2.0, 1.0),
    false,
    'Must reject Casa de Mito'
  );
  assert.equal(
    isValidAldeaGrassPatchSpot(-1.0, 6.9, 1.0),
    false,
    'Must reject bridge dirt path'
  );
  assert.equal(
    isValidAldeaGrassPatchSpot(5.4, 13.0, 1.0),
    false,
    'Must reject wooden pier'
  );
  assert.equal(
    isValidAldeaGrassPatchSpot(11.2, 7.8, 1.0),
    false,
    'Must reject crop plot'
  );
  assert.equal(
    isValidAldeaGrassPatchSpot(5.0, 15.2, 1.0),
    false,
    'Must reject Río Brisa'
  );

  // 3. Standalone generator checks: 3 InstancedMeshes, exclusion compliance, quality scaling
  const generated = generateAldeaFacetedGrassPatches({
    heightAt: (x, z) =>
      sampleAldeaBrisaBedHeight(x, z) + computeAldeaMeadowMicroRelief(x, z),
    seed: 77321,
    quality: 'high',
    theme: DIORAMA_PALETTE_THEMES.adventure,
  });
  assert.equal(
    generated.variantMeshes.length,
    3,
    '3D grass patches must batch into exactly 3 InstancedMeshes'
  );
  assert.ok(
    generated.totalPatchesPlaced >= 45,
    `Expected >= 45 sculpted 3D grass patches across Aldea Brisa (got ${generated.totalPatchesPlaced})`
  );
  for (const p of generated.placements) {
    assert.equal(
      isValidAldeaGrassPatchSpot(p.x, p.z, p.effectiveRadius),
      true,
      `Placed grass patch at (${p.x.toFixed(2)}, ${p.z.toFixed(2)}) must satisfy exclusion mask`
    );
    assert.equal(
      isOnAldeaPath(p.x, p.z, 0.35),
      false,
      `Placed grass patch at (${p.x.toFixed(2)}, ${p.z.toFixed(2)}) must never overlap paths`
    );
  }
  const highCount = generated.variantMeshes.reduce((s, m) => s + m.count, 0);
  generated.applyQuality('low');
  const lowCount = generated.variantMeshes.reduce((s, m) => s + m.count, 0);
  assert.ok(
    lowCount < highCount && lowCount >= 12,
    'Low quality must thin patches evenly'
  );
  assertStrictMatteTree(generated.group, 'faceted_grass_patches');
  disposeObject3DTree(generated.group);

  // 4. Mounted Aldea Brisa zone check: grass patches + faceted horizon hills/mountains/volcano
  const assetManager = new ProceduralAssetManager();
  const scopeId = 'test:meadow-and-horizon-facets';
  const plaza = buildAldeaBrisaPlazaZone({
    assetManager,
    scopeId,
    theme: DIORAMA_PALETTE_THEMES.adventure,
    quality: 'high',
    isSoftwareWebGL: true,
  });

  const patchGroup = plaza.root.getObjectByName('AldeaBrisaFacetedGrassPatches');
  assert.ok(patchGroup, 'Aldea Brisa must mount AldeaBrisaFacetedGrassPatches');

  for (const horizonName of [
    'ScenicArenalFoothills',
    'ScenicArenalMountains',
    'ScenicArenalVolcano',
  ] as const) {
    const mesh = plaza.root.getObjectByName(horizonName) as THREE.Mesh | undefined;
    assert.ok(mesh?.isMesh, `Horizon must expose faceted mesh ${horizonName}`);
    assert.equal(
      mesh.geometry.index,
      null,
      `${horizonName} must be non-indexed for crisp per-triangle flat colors`
    );
    const col = mesh.geometry.getAttribute('color') as THREE.BufferAttribute;
    assert.ok(
      col && col.count >= 300,
      `${horizonName} must have subdivided per-triangle colors`
    );

    const paletteSet = new Set<string>();
    const tris = Math.min(200, Math.floor(col.count / 3));
    for (let t = 0; t < tris; t += 1) {
      const i0 = t * 3;
      assert.equal(col.getX(i0), col.getX(i0 + 1));
      assert.equal(col.getZ(i0), col.getZ(i0 + 2));
      paletteSet.add(
        `${Math.round(col.getX(i0) * 100)}_${Math.round(col.getY(i0) * 100)}_${Math.round(col.getZ(i0) * 100)}`
      );
    }
    assert.ok(
      paletteSet.size >= 12,
      `${horizonName} must not be flat monochrome (got ${paletteSet.size} facet tones)`
    );
  }

  // Palette switching recolors horizon foothills & 3D patches dynamically
  const foothillsMesh = plaza.root.getObjectByName('ScenicArenalFoothills') as THREE.Mesh;
  const fhCol = foothillsMesh.geometry.getAttribute('color') as THREE.BufferAttribute;
  const fhAdvR = fhCol.getX(30);
  const fhAdvB = fhCol.getZ(30);
  plaza.applyPalette(DIORAMA_PALETTE_THEMES.dusk);
  const fhDuskR = fhCol.getX(30);
  const fhDuskB = fhCol.getZ(30);
  assert.ok(
    Math.abs(fhDuskR - fhAdvR) > 0.01 || Math.abs(fhDuskB - fhAdvB) > 0.01,
    'Switching palette to dusk must recolor faceted horizon foothills'
  );
  plaza.applyPalette(DIORAMA_PALETTE_THEMES.frost);
  assertStrictMatteTree(plaza.root, 'aldea_brisa_meadow_and_horizon_frost');

  plaza.dispose();
  disposeObject3DTree(plaza.root);
  assetManager.disposeScope(scopeId);
  assetManager.disposeAll();
});

test('E26 footstep particle system & dynamic noon-to-golden-sunset solar cycle preserve <150 DC and surface fidelity', () => {
  // 1. Pure Aldea Brisa ground surface classifier
  assert.equal(
    classifyAldeaFootstepSurface(0, 0),
    'plaza',
    'Plaza center must classify as plaza'
  );
  assert.equal(
    classifyAldeaFootstepSurface(-2.0, 14.2),
    'wood',
    'Río Brisa timber bridge must classify as wood'
  );
  assert.equal(
    classifyAldeaFootstepSurface(-7.2, -5.8),
    'grass',
    'Open NW meadow lawn must classify as grass'
  );
  const firstPathMid = ALDEA_PATH_CURVES[0].controlPoints[2];
  assert.equal(
    classifyAldeaFootstepSurface(firstPathMid[0], firstPathMid[1]),
    'path',
    'Organic flagstone path centerline must classify as path'
  );

  // 2. Pure solar cycle state machine & noon <-> golden sunset lighting curve
  const initSolar = createInitialSolarCycleState('auto', 0.14);
  assert.equal(initSolar.mode, 'auto');
  assert.ok(Math.abs(initSolar.phase - 0.14) < 1e-6);

  const pausedReduced = stepSolarCycleState(initSolar, 0.1, true);
  assert.equal(
    pausedReduced.phase,
    initSolar.phase,
    'reducedMotion must pause automatic solar progression'
  );

  let stepped = initSolar;
  for (let i = 0; i < 40; i += 1) {
    stepped = stepSolarCycleState(stepped, 0.1, false);
  }
  assert.ok(
    stepped.phase > initSolar.phase + 0.05,
    `Auto solar cycle must advance smoothly (from ${initSolar.phase} to ${stepped.phase})`
  );

  const manualSunset = setSolarCycleManualPhase(stepped, 1.0);
  assert.equal(manualSunset.mode, 'manual');
  assert.equal(manualSunset.phase, 1.0);
  assert.equal(
    stepSolarCycleState(manualSunset, 0.2, false).phase,
    1.0,
    'Manual mode must hold selected phase'
  );

  const resumedAuto = setSolarCycleMode(manualSunset, 'auto');
  assert.equal(resumedAuto.mode, 'auto');
  assert.equal(
    resumedAuto.phase,
    1.0,
    'Switching back to auto must preserve current phase without snapping'
  );

  const noon = evaluateSolarLighting(0);
  const sunset = evaluateSolarLighting(1);
  assert.ok(
    noon.sunElevationDeg >= 60 && sunset.sunElevationDeg <= 20,
    `Sun elevation must sweep from noon (${noon.sunElevationDeg}°) to raking sunset (${sunset.sunElevationDeg}°)`
  );
  assert.ok(
    sunset.sunWarmth > 0.9 && noon.sunWarmth < 0.05,
    'Golden sunset warmth must exceed sunny noon'
  );
  assert.ok(
    sunset.rimIntensity > noon.rimIntensity + 0.15,
    'Golden sunset must boost counter-rim light to sculpt Low Poly silhouettes'
  );
  const noonLen = Math.hypot(...noon.sunDirection);
  const sunsetLen = Math.hypot(...sunset.sunDirection);
  assert.ok(Math.abs(noonLen - 1) < 1e-5 && Math.abs(sunsetLen - 1) < 1e-5);

  // 3. Footstep particle pool: strict matte PBR, 2 InstancedMeshes, walk vs sprint & grass vs path
  const particles = createFootstepParticleSystem(
    DIORAMA_PALETTE_THEMES.adventure,
    'high'
  );
  assertStrictMatteTree(particles.group, 'footstep_particles_adventure');

  let particleMeshes = 0;
  particles.group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      particleMeshes += 1;
    }
  });
  assert.equal(
    particleMeshes,
    2,
    'Footstep particles must use exactly 2 pooled InstancedMeshes'
  );

  // Subtle emission while walking on grass
  let px = -7.2;
  for (let i = 0; i < 40; i += 1) {
    px += 0.08;
    particles.update({
      dt: 0.03,
      x: px,
      y: 0.2,
      z: -5.8,
      yaw: 0,
      speed: 2.6,
      isSprinting: false,
      surface: 'grass',
      enabled: true,
      reducedMotion: false,
    });
  }
  const walkGrassStats = particles.getStats();
  assert.ok(
    walkGrassStats.totalEmittedDust >= 2 && walkGrassStats.totalEmittedBlades >= 2,
    `Walking on grass must emit subtle dust & blades (got dust=${walkGrassStats.totalEmittedDust}, blades=${walkGrassStats.totalEmittedBlades})`
  );

  // Expressive emission while sprinting on grass
  particles.reset();
  px = -7.2;
  for (let i = 0; i < 40; i += 1) {
    px += 0.14;
    particles.update({
      dt: 0.03,
      x: px,
      y: 0.2,
      z: -5.8,
      yaw: 0,
      speed: 4.9,
      isSprinting: true,
      surface: 'grass',
      enabled: true,
      reducedMotion: false,
    });
  }
  const sprintGrassStats = particles.getStats();
  assert.ok(
    sprintGrassStats.totalEmittedBlades > walkGrassStats.totalEmittedBlades &&
      sprintGrassStats.totalEmittedDust > walkGrassStats.totalEmittedDust,
    `Sprinting on grass must be more expressive than walking (sprint blades=${sprintGrassStats.totalEmittedBlades} vs walk=${walkGrassStats.totalEmittedBlades})`
  );

  // Path & plaza: warm dusty puffs, strictly 0 grass blades
  particles.reset();
  px = 0;
  for (let i = 0; i < 40; i += 1) {
    px += 0.14;
    particles.update({
      dt: 0.03,
      x: px,
      y: 0.2,
      z: 0,
      yaw: 0,
      speed: 4.9,
      isSprinting: true,
      surface: 'path',
      enabled: true,
      reducedMotion: false,
    });
  }
  const sprintPathStats = particles.getStats();
  assert.ok(
    sprintPathStats.totalEmittedDust >= 4,
    `Sprinting on flagstone path must emit warm dust puffs (got ${sprintPathStats.totalEmittedDust})`
  );
  assert.equal(
    sprintPathStats.totalEmittedBlades,
    0,
    'Sprinting on flagstone paths must NOT emit grass blades'
  );

  // Landing burst differentiates grass vs path
  particles.reset();
  particles.emitLandingBurst(-7.0, 0.2, -5.5, 'grass');
  const grassLand = particles.getStats();
  assert.ok(grassLand.activeDust > 0 && grassLand.activeBlades > 0);
  particles.reset();
  particles.emitLandingBurst(0, 0.2, 0, 'plaza');
  const plazaLand = particles.getStats();
  assert.ok(plazaLand.activeDust > 0 && plazaLand.activeBlades === 0);

  // Reduced motion suppresses emissions
  particles.reset();
  particles.update({
    dt: 0.05,
    x: -7,
    y: 0.2,
    z: -5.5,
    yaw: 0,
    speed: 5.0,
    isSprinting: true,
    surface: 'grass',
    enabled: true,
    reducedMotion: true,
  });
  assert.equal(particles.getStats().totalEmittedDust, 0);
  assert.equal(particles.getStats().totalEmittedBlades, 0);

  particles.applyPalette(DIORAMA_PALETTE_THEMES.dusk);
  particles.applyPalette(DIORAMA_PALETTE_THEMES.frost);
  particles.applyQuality('low');
  particles.applyQuality('high');
  assertStrictMatteTree(particles.group, 'footstep_particles_frost');

  // 4. Aldea Brisa dynamic water solar hook & <150 DC total budget with particles
  const assetManager = new ProceduralAssetManager();
  const scopeId = 'test:solar-and-particles-budget';
  const plaza = buildAldeaBrisaPlazaZone({
    assetManager,
    scopeId,
    theme: DIORAMA_PALETTE_THEMES.adventure,
    quality: 'high',
    isSoftwareWebGL: true,
  });

  assert.equal(
    typeof plaza.updateSolarLighting,
    'function',
    'Aldea Brisa zone must expose updateSolarLighting hook for Río Brisa water reflections'
  );
  const sunsetDir = new THREE.Vector3(...sunset.sunDirection);
  plaza.updateSolarLighting?.(
    sunsetDir,
    new THREE.Color(0xffb86a),
    new THREE.Color(0xffcfa0),
    new THREE.Color(0xf6c391),
    sunset.goldenFactor
  );
  const waterMesh = plaza.root.getObjectByName('RioBrisaWaterRibbon') as
    THREE.Mesh | undefined;
  assert.ok(waterMesh?.isMesh, 'Aldea Brisa must mount RioBrisaWaterRibbon');
  const waterMat = waterMesh.material as THREE.ShaderMaterial;
  const uSunDir = waterMat.uniforms?.uSunDir?.value as THREE.Vector3 | undefined;
  assert.ok(
    uSunDir && uSunDir.distanceTo(sunsetDir) < 1e-4,
    'Water shader uSunDir must track dynamic sun'
  );

  // Total scene mesh count check (< 150 DC with Plaza + NPCs + Mito + Footstep Particles)
  let totalMeshes = particleMeshes;
  plaza.root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) totalMeshes += 1;
  });
  const mito = createMitoRig(CANONICAL_MITO_APPEARANCE);
  mito.root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) totalMeshes += 1;
  });
  const npcs = getNpcsForZone('aldea_brisa_plaza').map((npc) =>
    createProceduralNpcRig(npc)
  );
  for (const npc of npcs) {
    npc.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) totalMeshes += 1;
    });
  }
  assert.ok(
    totalMeshes < 150,
    `Aldea Brisa total draw calls with footstep particles must stay < 150 DC (got ${totalMeshes})`
  );

  particles.dispose();
  disposeObject3DTree(mito.root);
  for (const npc of npcs) {
    disposeObject3DTree(npc.root);
  }
  plaza.dispose();
  disposeObject3DTree(plaza.root);
  assetManager.disposeScope(scopeId);
  assetManager.disposeAll();
});

test('E27 detailed Costa Rican village architecture, stained-glass rosette, four-species mountain trees, and animated sculpted cows uphold matte & <150 DC invariants', () => {
  // 1. Standalone tree variety: 3 instanced species (oaks, cypresses, blossoms) with distinct silhouettes, palette & quality scaling
  const trees = buildAldeaTreeVariety(() => 0, DIORAMA_PALETTE_THEMES.adventure, 'high');
  assertStrictMatteTree(trees.group, 'aldea_tree_variety_adventure');
  assert.ok(
    trees.oakCanopies.geometry.getAttribute('position').count !==
      trees.cypressCanopies.geometry.getAttribute('position').count &&
      trees.cypressCanopies.geometry.getAttribute('position').count !==
        trees.blossomCanopies.geometry.getAttribute('position').count,
    'Oak, cypress, and flowering tabebuia species must have distinct Low Poly canopy silhouettes'
  );
  const highTreeInstances = trees.getTotalInstanceCount();
  trees.applyQuality('low');
  const lowTreeInstances = trees.getTotalInstanceCount();
  assert.ok(
    lowTreeInstances < highTreeInstances && lowTreeInstances >= 24,
    `Low quality must scale tree variety cleanly (${lowTreeInstances} < ${highTreeInstances})`
  );
  const cypressMatBefore = new THREE.Color();
  trees.cypressCanopies.getColorAt(0, cypressMatBefore);
  trees.applyPalette(DIORAMA_PALETTE_THEMES.frost);
  const cypressMatFrost = new THREE.Color();
  trees.cypressCanopies.getColorAt(0, cypressMatFrost);
  assert.ok(
    cypressMatFrost.b > cypressMatBefore.b + 0.05,
    'Frost palette must shift cypress tints cooler'
  );
  disposeObject3DTree(trees.group);

  // 2. Standalone sculpted animated cow herd: 5 DC total, grazing/tail motion, and reducedMotion freeze
  const herd = buildAnimatedLowPolyCowHerd([
    { x: -11, y: 0, z: 9, rotY: 1.0, variant: 'holstein', pose: 'standing', scale: 1.0 },
    { x: -9, y: 0, z: 10, rotY: 2.1, variant: 'holstein', pose: 'resting', scale: 0.9 },
    {
      x: 15,
      y: 0,
      z: 0,
      rotY: -1.4,
      variant: 'brown_white',
      pose: 'standing',
      scale: 1.0,
    },
  ]);
  assertStrictMatteTree(herd.group, 'aldea_cow_herd');
  assert.equal(
    herd.headMeshes.length,
    2,
    'Herd must separate Holstein and Brown-White animated heads'
  );
  assert.equal(
    herd.tailMeshes.length,
    2,
    'Herd must separate Holstein and Brown-White animated tails'
  );

  const matA = new THREE.Matrix4();
  const matB = new THREE.Matrix4();
  const tailA = new THREE.Matrix4();
  const tailB = new THREE.Matrix4();
  herd.update(0.016, 0.4, false);
  herd.headMeshes[0].getMatrixAt(0, matA);
  herd.tailMeshes[0].getMatrixAt(0, tailA);
  herd.update(0.016, 4.1, false);
  herd.headMeshes[0].getMatrixAt(0, matB);
  herd.tailMeshes[0].getMatrixAt(0, tailB);

  const headDelta = matA.elements.reduce(
    (acc, v, i) => acc + Math.abs(v - matB.elements[i]),
    0
  );
  const tailDelta = tailA.elements.reduce(
    (acc, v, i) => acc + Math.abs(v - tailB.elements[i]),
    0
  );
  assert.ok(
    headDelta > 0.05,
    `Cow head must animate grazing/looking over time (delta=${headDelta})`
  );
  assert.ok(
    tailDelta > 0.02,
    `Cow tail must swish organically over time (delta=${tailDelta})`
  );

  // reducedMotion settles cleanly and freezes subsequent frames
  herd.update(0.016, 6.0, true);
  herd.headMeshes[0].getMatrixAt(0, matA);
  herd.update(0.016, 12.0, true);
  herd.headMeshes[0].getMatrixAt(0, matB);
  const reducedDelta = matA.elements.reduce(
    (acc, v, i) => acc + Math.abs(v - matB.elements[i]),
    0
  );
  assert.ok(
    reducedDelta < 1e-6,
    'reducedMotion must freeze cow head animation in serene neutral pose'
  );
  disposeObject3DTree(herd.group);

  // 3. Mounted Aldea Brisa Plaza integration: stained-glass rosette, tree variety, animated herd & <150 DC
  const assetManager = new ProceduralAssetManager();
  const scopeId = 'test:aldea-e27-village-details';
  const plaza = buildAldeaBrisaPlazaZone({
    assetManager,
    scopeId,
    theme: DIORAMA_PALETTE_THEMES.adventure,
    quality: 'high',
    isSoftwareWebGL: true,
  });

  const rosette = plaza.root.getObjectByName('CapillaStainedGlassRosette') as
    THREE.Mesh | undefined;
  assert.ok(
    rosette?.isMesh,
    'Aldea Brisa must mount CapillaStainedGlassRosette on the chapel facade'
  );
  const rosetteColors = rosette.geometry.getAttribute('color') as THREE.BufferAttribute;
  assert.ok(
    rosetteColors && rosetteColors.count >= 60,
    'Rosette must carry multi-petal vertex colors'
  );
  const jewelSet = new Set<string>();
  for (let i = 0; i < rosetteColors.count; i += 3) {
    jewelSet.add(
      `${Math.round(rosetteColors.getX(i) * 10)}_${Math.round(rosetteColors.getY(i) * 10)}_${Math.round(rosetteColors.getZ(i) * 10)}`
    );
  }
  assert.ok(
    jewelSet.size >= 4,
    `Chapel stained-glass rosette must show >= 4 distinct jewel tones (got ${jewelSet.size})`
  );

  for (const expectedName of [
    'AldeaBrisaTreeVariety',
    'AldeaOakCanopies',
    'AldeaCypressCanopies',
    'AldeaBlossomCanopies',
    'AldeaBrisaCowBodies',
    'AldeaBrisaCowHeadsHolstein',
    'AldeaBrisaCowHeadsBrown',
  ]) {
    assert.ok(
      plaza.root.getObjectByName(expectedName),
      `Aldea Brisa must mount ${expectedName}`
    );
  }

  plaza.update(0.016, 2.5, false);
  plaza.applyPalette(DIORAMA_PALETTE_THEMES.dusk);
  plaza.applyPalette(DIORAMA_PALETTE_THEMES.frost);
  assertStrictMatteTree(plaza.root, 'aldea_brisa_e27_frost');

  // Verify strict < 150 DC total with Plaza + Mito + NPCs + Footstep Particles
  let totalDrawCalls = 2; // +2 DC for persistent footstep particle pools
  plaza.root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) totalDrawCalls += 1;
  });
  const mito = createMitoRig(CANONICAL_MITO_APPEARANCE);
  mito.root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) totalDrawCalls += 1;
  });
  const npcs = getNpcsForZone('aldea_brisa_plaza').map((npc) =>
    createProceduralNpcRig(npc)
  );
  for (const npc of npcs) {
    npc.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) totalDrawCalls += 1;
    });
  }
  assert.ok(
    totalDrawCalls < 150,
    `Upgraded Aldea Brisa must remain strictly < 150 DC (got ${totalDrawCalls} DC)`
  );

  disposeObject3DTree(mito.root);
  for (const npc of npcs) {
    disposeObject3DTree(npc.root);
  }
  plaza.dispose();
  disposeObject3DTree(plaza.root);
  assetManager.disposeScope(scopeId);
  assetManager.disposeAll();
});

test('E28 Río Brisa golden sunset glints/refractions and five completely distinct Aldea Brisa houses uphold matte PBR and <150 DC budget', () => {
  const assetManager = new ProceduralAssetManager();
  const scopeId = 'test:aldea-e28-water-and-houses';
  const plaza = buildAldeaBrisaPlazaZone({
    assetManager,
    scopeId,
    theme: DIORAMA_PALETTE_THEMES.adventure,
    quality: 'high',
    isSoftwareWebGL: true,
  });

  // 1. Río Brisa water shader golden sunset glint & crisp caustic refraction uniforms
  const waterMesh = plaza.root.getObjectByName('RioBrisaWaterRibbon') as
    THREE.Mesh | undefined;
  assert.ok(waterMesh?.isMesh, 'Aldea Brisa must mount RioBrisaWaterRibbon');
  const waterMat = waterMesh.material as THREE.ShaderMaterial;
  assert.ok(
    waterMat.uniforms?.uGoldenFactor !== undefined,
    'Water shader must declare uGoldenFactor uniform for golden sunset glints'
  );
  assert.ok(
    waterMat.fragmentShader.includes('causticPattern') &&
      waterMat.fragmentShader.includes('softWaveSparkle') &&
      waterMat.fragmentShader.includes('uGoldenFactor'),
    'Water fragment shader must implement crisp caustics and soft golden solar glints'
  );

  // Noon -> Sunset transition updates uGoldenFactor cleanly
  const noonDir = new THREE.Vector3(0.32, 0.89, 0.32).normalize();
  plaza.updateSolarLighting?.(
    noonDir,
    new THREE.Color(0xfff6e5),
    new THREE.Color(0xd7f0f8),
    new THREE.Color(0xd7eef6),
    0.0
  );
  assert.equal(
    waterMat.uniforms.uGoldenFactor.value,
    0,
    'Solar noon must set water uGoldenFactor to 0'
  );

  const sunsetDir = new THREE.Vector3(-0.78, 0.24, 0.58).normalize();
  plaza.updateSolarLighting?.(
    sunsetDir,
    new THREE.Color(0xffb45a),
    new THREE.Color(0xffcfa0),
    new THREE.Color(0xf6c391),
    0.95
  );
  assert.ok(
    Math.abs((waterMat.uniforms.uGoldenFactor.value as number) - 0.95) < 1e-6,
    'Golden sunset must propagate goldenFactor to water uGoldenFactor'
  );

  // 2. Five completely distinct village house archetypes & palettes
  const villageGroup = plaza.root.getObjectByName('AldeaBrisaE18VillageProps');
  assert.ok(villageGroup, 'Aldea Brisa must mount AldeaBrisaE18VillageProps');
  const archetypes = villageGroup.userData.houseArchetypes as string[] | undefined;
  const wallPalettes = villageGroup.userData.houseWallPalettes as string[] | undefined;
  const roofPalettes = villageGroup.userData.houseRoofPalettes as string[] | undefined;
  assert.ok(
    Array.isArray(archetypes) && archetypes.length === 5,
    'Aldea Brisa must place exactly 5 village houses'
  );
  assert.equal(
    new Set(archetypes).size,
    5,
    `All 5 houses must use distinct architectural archetypes (got ${archetypes.join(', ')})`
  );
  assert.ok(
    archetypes.includes('mito_cottage') &&
      archetypes.includes('two_story_mirador') &&
      archetypes.includes('artisan_workshop') &&
      archetypes.includes('garden_pergola') &&
      archetypes.includes('l_shaped_courtyard'),
    'Village must preserve Casa de Mito and include all 4 unique neighbor house styles'
  );
  assert.equal(
    new Set(wallPalettes).size,
    5,
    'All 5 houses must have distinct wall color palettes'
  );
  assert.equal(
    new Set(roofPalettes).size,
    5,
    'All 5 houses must have distinct roof color palettes'
  );

  // Vertex-colored distinct house facades mesh carries multi-house colors with matte PBR
  const distinctFacades = plaza.root.getObjectByName('AldeaBrisaDistinctHouseFacades') as
    THREE.Mesh | undefined;
  assert.ok(
    distinctFacades?.isMesh,
    'Aldea Brisa must batch custom neighbor house facades into AldeaBrisaDistinctHouseFacades'
  );
  const posAttr = distinctFacades.geometry.getAttribute(
    'position'
  ) as THREE.BufferAttribute;
  const colAttr = distinctFacades.geometry.getAttribute('color') as THREE.BufferAttribute;
  assert.ok(
    posAttr && posAttr.count > 1200,
    'Distinct house facades must contain rich geometry'
  );
  assert.ok(
    colAttr && colAttr.count === posAttr.count,
    'Distinct house facades must supply per-vertex colors for every vertex'
  );
  const distinctColorBuckets = new Set<string>();
  for (let i = 0; i < posAttr.count; i += 3) {
    assert.ok(
      Number.isFinite(posAttr.getX(i)) &&
        Number.isFinite(posAttr.getY(i)) &&
        Number.isFinite(posAttr.getZ(i)),
      'Distinct house facade vertices must be finite (zero NaNs)'
    );
    distinctColorBuckets.add(
      `${Math.round(colAttr.getX(i) * 8)}_${Math.round(colAttr.getY(i) * 8)}_${Math.round(colAttr.getZ(i) * 8)}`
    );
  }
  assert.ok(
    distinctColorBuckets.size >= 10,
    `Distinct house facades must render >= 10 distinct vertex color tones across walls/roofs/shutters/awning (got ${distinctColorBuckets.size})`
  );
  assertStrictMatteTree(plaza.root, 'aldea_brisa_e28_distinct_houses');

  // 3. Draw-call budget strictly < 150 DC with Plaza + Mito + NPCs + Footstep Particles
  let totalDrawCalls = 2; // persistent footstep particle pools
  plaza.root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) totalDrawCalls += 1;
  });
  const mito = createMitoRig(CANONICAL_MITO_APPEARANCE);
  mito.root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) totalDrawCalls += 1;
  });
  const npcs = getNpcsForZone('aldea_brisa_plaza').map((npc) =>
    createProceduralNpcRig(npc)
  );
  for (const npc of npcs) {
    npc.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) totalDrawCalls += 1;
    });
  }
  assert.ok(
    totalDrawCalls < 150,
    `Aldea Brisa with distinct houses & upgraded water shader must stay < 150 DC (got ${totalDrawCalls} DC)`
  );

  disposeObject3DTree(mito.root);
  for (const npc of npcs) {
    disposeObject3DTree(npc.root);
  }
  plaza.dispose();
  disposeObject3DTree(plaza.root);
  assetManager.disposeScope(scopeId);
  assetManager.disposeAll();
});

test('E29 Aldea Brisa walkable kiosk, colonial farolas, arched bridge, and island perimeter stone wall preserve matte PBR and < 150 DC budget', () => {
  const assetManager = new ProceduralAssetManager();
  const scopeId = 'e29-perimeter-kiosk-bridge';
  const plaza = buildZone('aldea_brisa_plaza', assetManager, scopeId);

  const villageGroup = plaza.root.getObjectByName('AldeaBrisaE18VillageProps');
  assert.ok(villageGroup, 'Aldea Brisa must mount AldeaBrisaE18VillageProps');

  const wallSummary = villageGroup.userData.perimeterWallSummary as
    { wallSegmentCount: number; pillarCount: number; openingCount: number } | undefined;
  assert.ok(wallSummary, 'Aldea Brisa must record perimeterWallSummary metadata');
  assert.ok(
    wallSummary.wallSegmentCount >= 45,
    `Island perimeter stone wall must build >= 45 masonry bays (got ${wallSummary.wallSegmentCount})`
  );
  assert.ok(
    wallSummary.pillarCount >= 24,
    `Island perimeter stone wall must include >= 24 rhythmic/gateway stone pillars (got ${wallSummary.pillarCount})`
  );
  assert.equal(
    wallSummary.openingCount,
    2,
    `Island perimeter stone wall must leave exactly 2 natural openings (SW waterfall & NW Sendero), got ${wallSummary.openingCount}`
  );

  // Kiosk deck elevates cleanly above plaza floor and beacon seats atop the elevated deck
  const basePlazaY = sampleAldeaBrisaBedHeight(0, 4.0);
  const kioskCenterY = plaza.groundHeightAt(0, 0);
  assert.ok(
    kioskCenterY > basePlazaY + 0.3,
    `Kiosk deck groundHeightAt(0,0) must sit cleanly above plaza (${kioskCenterY.toFixed(2)} vs ${basePlazaY.toFixed(2)})`
  );

  assertStrictMatteTree(plaza.root, 'aldea_brisa_e29_architectural_craft');

  let totalDrawCalls = 2; // persistent footstep particle pools
  plaza.root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) totalDrawCalls += 1;
  });
  const mito = createMitoRig(CANONICAL_MITO_APPEARANCE);
  mito.root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) totalDrawCalls += 1;
  });
  const npcs = getNpcsForZone('aldea_brisa_plaza').map((npc) =>
    createProceduralNpcRig(npc)
  );
  for (const npc of npcs) {
    npc.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) totalDrawCalls += 1;
    });
  }
  assert.ok(
    totalDrawCalls < 150,
    `Aldea Brisa with perimeter stone wall, colonial farolas, upgraded bridge & walkable kiosk must stay < 150 DC (got ${totalDrawCalls} DC)`
  );

  disposeObject3DTree(mito.root);
  for (const npc of npcs) {
    disposeObject3DTree(npc.root);
  }
  plaza.dispose();
  disposeObject3DTree(plaza.root);
  assetManager.disposeScope(scopeId);
  assetManager.disposeAll();
});

test('E30 watertight 76-segment cliff, volumetric SW waterfall & soft foam, mitered rim rocks, and lower valley cloud-sea horizon blending uphold matte PBR and < 150 DC', () => {
  const assetManager = new ProceduralAssetManager();
  const scopeId = 'e30-watertight-rim-waterfall-cloudsea';
  const plaza = buildZone('aldea_brisa_plaza', assetManager, scopeId);

  // 1. Watertight 76-segment cliff stitched 1:1 to grass skirt
  const cliffMesh = plaza.root.getObjectByName('AldeaBrisaWatertightCliff') as
    THREE.Mesh | undefined;
  assert.ok(cliffMesh?.isMesh, 'Aldea Brisa must mount AldeaBrisaWatertightCliff');
  assert.equal(cliffMesh.userData.stitchedSegments, 76);
  assert.equal(cliffMesh.userData.watertightRim, true);
  const cliffPos = cliffMesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  const cliffCol = cliffMesh.geometry.getAttribute('color') as THREE.BufferAttribute;
  assert.ok(
    cliffPos && cliffPos.count > 1500,
    'Stitched cliff must carry multi-strata geometry'
  );
  assert.ok(
    cliffCol && cliffCol.count === cliffPos.count,
    'Stitched cliff must supply per-triangle vertex colors'
  );

  // 2. Soft translucent waterfall foam veil (no floating opaque icosahedron rocks) & deep waterfall plunge
  const mistObj = plaza.root.getObjectByName('RioBrisaWaterfallMist') as
    THREE.Mesh | undefined;
  assert.ok(mistObj?.isMesh, 'Aldea Brisa must mount RioBrisaWaterfallMist');
  assert.equal(
    mistObj instanceof THREE.InstancedMesh,
    false,
    'Waterfall mist must use soft translucent spray veil rather than rigid opaque InstancedMesh rocks'
  );
  assert.ok(
    mistObj.material instanceof THREE.ShaderMaterial && mistObj.material.transparent,
    'Waterfall mist must use a transparent ShaderMaterial foam veil'
  );

  const riverMesh = plaza.root.getObjectByName('RioBrisaWaterRibbon') as
    THREE.Mesh | undefined;
  assert.ok(riverMesh?.isMesh);
  riverMesh.geometry.computeBoundingBox();
  assert.ok(
    (riverMesh.geometry.boundingBox?.min.y ?? 0) <= -9.5,
    'SW waterfall curtain must plunge deeply into the lower valley cloud sea'
  );

  // 3. Lower valley cloud sea + atmospheric mist veil + extended distant mountain bases
  const mistSea = plaza.root.getObjectByName('ScenicValleyMistSea') as
    THREE.Mesh | undefined;
  assert.ok(
    mistSea?.isMesh && mistSea.material instanceof THREE.ShaderMaterial,
    'Horizon must mount ScenicValleyMistSea translucent atmospheric cloud-sea veil'
  );
  const lowerClouds = plaza.root.getObjectByName('ScenicLowerCloudSea') as
    THREE.InstancedMesh | undefined;
  assert.ok(
    lowerClouds instanceof THREE.InstancedMesh && lowerClouds.count >= 40,
    'Horizon must mount >= 40 lower Low Poly cloud-sea banks'
  );
  const foothills = plaza.root.getObjectByName('ScenicArenalFoothills') as
    THREE.Mesh | undefined;
  assert.ok(foothills?.isMesh);
  foothills.geometry.computeBoundingBox();
  assert.ok(
    (foothills.geometry.boundingBox?.min.y ?? 0) <= -14.0,
    'Foothills must extend deeply into the lower valley cloud sea so no flat cutoff is visible'
  );

  // Exercise solar sunset update & animation step on cloud sea + waterfall mist
  plaza.update(0.032, 2.4, false);
  plaza.updateSolarLighting?.(
    new THREE.Vector3(-0.78, 0.22, 0.58).normalize(),
    new THREE.Color(0xffb45a),
    new THREE.Color(0xf4b986),
    new THREE.Color(0xd29976),
    0.92
  );
  assert.ok(
    Math.abs(
      ((mistSea.material as THREE.ShaderMaterial).uniforms.uGoldenFactor
        .value as number) - 0.92
    ) < 1e-6,
    'Valley cloud-sea veil must react cleanly to golden sunset solar lighting'
  );

  // 4. Outer-rim basalt rocks & SW waterfall gorge framing recorded in perimeterWallSummary
  const villageGroup = plaza.root.getObjectByName('AldeaBrisaE18VillageProps');
  const wallSummary = villageGroup?.userData.perimeterWallSummary as
    | {
        wallSegmentCount: number;
        pillarCount: number;
        openingCount: number;
        rimRockCount: number;
      }
    | undefined;
  assert.ok(
    (wallSummary?.rimRockCount ?? 0) >= 30,
    `Outer rim + waterfall gorge must include >= 30 sculpted basalt rocks (got ${wallSummary?.rimRockCount ?? 0})`
  );

  // 5. Strict matte PBR & draw-call budget (< 150 DC)
  assertStrictMatteTree(plaza.root, 'aldea_brisa_e30_sealed_rim_cloud_sea');

  let totalDrawCalls = 2; // persistent footstep particle pools
  plaza.root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) totalDrawCalls += 1;
  });
  const mito = createMitoRig(CANONICAL_MITO_APPEARANCE);
  mito.root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) totalDrawCalls += 1;
  });
  const npcs = getNpcsForZone('aldea_brisa_plaza').map((npc) =>
    createProceduralNpcRig(npc)
  );
  for (const npc of npcs) {
    npc.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) totalDrawCalls += 1;
    });
  }
  assert.ok(
    totalDrawCalls < 150,
    `Aldea Brisa with sealed cliff, cloud sea & mist veil must stay < 150 DC (got ${totalDrawCalls} DC)`
  );

  disposeObject3DTree(mito.root);
  for (const npc of npcs) {
    disposeObject3DTree(npc.root);
  }
  plaza.dispose();
  disposeObject3DTree(plaza.root);
  assetManager.disposeScope(scopeId);
  assetManager.disposeAll();
});

test('E19 procedural Nimbo Form 1 and Eco de Ruido rigs uphold strict matte PBR, low draw calls, reduced-motion, and clean disposal', () => {
  const nimbo = buildNimboRig();
  const eco = buildEcoRig();

  assertStrictMatteTree(nimbo.root, 'nimbo_form1_rig');
  assertStrictMatteTree(eco.root, 'eco_ruido_rig');

  let nimboMeshes = 0;
  nimbo.root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) nimboMeshes += 1;
  });
  let ecoMeshes = 0;
  eco.root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) ecoMeshes += 1;
  });

  assert.ok(
    nimboMeshes >= 4 && nimboMeshes <= 10,
    `Expected 4..10 meshes for Nimbo (3 forms), got ${nimboMeshes}`
  );
  assert.ok(
    ecoMeshes >= 3 && ecoMeshes <= 6,
    `Expected 3..6 meshes for Eco, got ${ecoMeshes}`
  );

  nimbo.setForm(1);
  nimbo.update(1.25, false);
  nimbo.setForm(2);
  nimbo.update(1.75, false);
  nimbo.setForm(3);
  nimbo.update(2.25, false);
  eco.update(1.25, false);
  nimbo.update(2.5, true);
  eco.update(2.5, true);

  nimbo.dispose();
  eco.dispose();
});

test('E22 procedural Bosque de Datos island and Pixel 3-form rig uphold ESTANDAR_ISLAS_Y_ZONAS matte PBR, <150 DC, and zero leaks', () => {
  const assetManager = new ProceduralAssetManager();
  const scopeId = 'zone:bosque_datos:test';
  const zone = buildBosqueDatosZone({
    assetManager,
    scopeId,
    theme: DIORAMA_PALETTE_THEMES.adventure,
    quality: 'medium',
    isSoftwareWebGL: false,
  });

  assertStrictMatteTree(zone.root, 'bosque_datos_e22');

  let dc = 0;
  zone.root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) dc += 1;
  });
  assert.ok(dc > 0 && dc < 150, `Expected <150 DC for bosque_datos, got ${dc}`);
  assert.ok(Number.isFinite(zone.groundHeightAt(8.6, -5.8)));

  zone.update(0.016, 1.0, false);
  zone.applyPalette(DIORAMA_PALETTE_THEMES.dusk);
  zone.applyQuality('high');

  const pixel = buildPixelRig();
  assertStrictMatteTree(pixel.root, 'pixel_3form_rig');
  pixel.setForm(1);
  pixel.update(0.5, false);
  pixel.setForm(2);
  pixel.update(1.0, false);
  pixel.setForm(3);
  pixel.update(1.5, true);
  pixel.dispose();

  zone.dispose();
  disposeObject3DTree(zone.root);
  assetManager.disposeScope(scopeId);
  assert.equal(assetManager.getScopeStats().activeScopeCount, 0);
  assetManager.disposeAll();
});

test('E23 all 7 Primary 3D rigs x 3 forms (21 canonical forms) uphold strict matte PBR, reduced-motion, and clean disposal', () => {
  let formsVerified = 0;
  for (const agentId of ALL_PRIMARY_AGENT_IDS) {
    const rig = buildPrimaryRig(agentId);
    assertStrictMatteTree(rig.root, `e23_primary_${agentId}`);
    for (const form of [1, 2, 3] as const) {
      rig.setForm(form);
      rig.update(0.8 * form, false);
      rig.update(1.2 * form, true);
      formsVerified += 1;
    }
    rig.dispose();
  }
  assert.equal(formsVerified, 21);
});

test('E24 all 7 procedural Territory biome archetypes uphold ESTANDAR_ISLAS_Y_ZONAS matte PBR, <150 DC, and zero leaks', () => {
  const sampleZones: readonly WorldZoneId[] = [
    'plaza_ciencia',
    'montanas_vectoriales',
    'valle_glacial',
    'isla_termodinamica',
    'isla_sinaptica',
    'jardin_fractal',
    'ciudadela_nexo',
  ];
  const assetManager = new ProceduralAssetManager();
  for (const zoneId of sampleZones) {
    const scopeId = `zone:e24:${zoneId}`;
    const zone = buildTerritoryIslandZone(zoneId, {
      assetManager,
      scopeId,
      theme: DIORAMA_PALETTE_THEMES.adventure,
      quality: 'medium',
      isSoftwareWebGL: false,
    });
    assertStrictMatteTree(zone.root, `e24_biome_${zoneId}`);
    let dc = 0;
    zone.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) dc += 1;
    });
    assert.ok(dc > 0 && dc < 150, `Expected <150 DC for ${zoneId}, got ${dc}`);
    assert.ok(Number.isFinite(zone.groundHeightAt(0, 0)));
    zone.update(0.016, 1.0, false);
    zone.applyPalette(DIORAMA_PALETTE_THEMES.dusk);
    zone.applyQuality('high');
    zone.dispose();
    disposeObject3DTree(zone.root);
    assetManager.disposeScope(scopeId);
    assert.equal(assetManager.getScopeStats().activeScopeCount, 0);
  }
  assetManager.disposeAll();
});

test('E26 10-zone repeated transition stress test holds <150 DC and 0 leaked scopes/resources', () => {
  const assetManager = new ProceduralAssetManager();
  const route: readonly WorldZoneId[] = [
    'aldea_brisa_plaza',
    'sendero_cristales',
    'bosque_datos',
    'plaza_ciencia',
    'montanas_vectoriales',
    'valle_glacial',
    'isla_termodinamica',
    'isla_sinaptica',
    'jardin_fractal',
    'nucleo_origen',
  ];

  for (let i = 0; i < route.length; i += 1) {
    const zoneId = route[i];
    const scopeId = `zone:e26:stress:${i}:${zoneId}`;
    const ctx = {
      assetManager,
      scopeId,
      theme: DIORAMA_PALETTE_THEMES.adventure,
      quality: 'medium' as const,
      isSoftwareWebGL: false,
    };
    const zone =
      zoneId === 'aldea_brisa_plaza'
        ? buildAldeaBrisaPlazaZone(ctx)
        : zoneId === 'sendero_cristales'
          ? buildSenderoCristalesZone(ctx)
          : zoneId === 'bosque_datos'
            ? buildBosqueDatosZone(ctx)
            : buildTerritoryIslandZone(zoneId, ctx);

    let dc = 0;
    zone.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) dc += 1;
    });
    assert.ok(dc > 0 && dc < 150, `Stress hop ${i} (${zoneId}) exceeded 150 DC: ${dc}`);
    zone.update(0.016, 1.0 + i * 0.2, false);
    zone.dispose();
    disposeObject3DTree(zone.root);
    assetManager.disposeScope(scopeId);
    assert.equal(
      assetManager.getScopeStats().activeScopeCount,
      0,
      `Scope leak detected after hop ${i} (${zoneId})`
    );
  }

  assetManager.disposeAll();
  assert.equal(assetManager.getScopeStats().activeScopeCount, 0);
});

test('E28 procedural world generator builds all 6 non-circular topologies at expansive scale with houses, workshop, fences, animals, rivers, and trees under < 150 DC and strict matte PBR', () => {
  const assetManager = new ProceduralAssetManager();
  const topologies: readonly WorldTopologyKind[] = [
    'organic_archipelago',
    'elongated_valley',
    'crescent_bay',
    'twin_peninsula',
    'terraced_highlands',
    'canyon_corridor',
  ];

  const base = getDefaultTerritoryBlueprint('plaza_ciencia');

  for (let i = 0; i < topologies.length; i += 1) {
    const topology = topologies[i];
    const scopeId = `zone:e28:gen:${topology}`;

    const maxedBlueprint = {
      ...base,
      seed: 4200 + i * 137,
      topology,
      sizeTier: 'expansive' as const,
      elevation: {
        profile: 'stepped_plateaus' as const,
        amplitude: 4.4,
        terraceLevels: 4,
      },
      river: {
        mode: 'twin_forks' as const,
        width: 3.2,
        bridges: 2,
        waterfall: true,
      },
      paths: {
        style: 'curbed' as const,
        width: 1.65,
      },
      reliefStamps: [
        { x: 4.5, z: -3.2, radius: 5.5, mode: 'raise' as const, delta: 1.4 },
        { x: -6.0, z: 4.0, radius: 4.8, mode: 'lower' as const, delta: -1.0 },
      ],
      customPalette:
        i % 2 === 0
          ? {
              presetId: 'oaxaca_terracota',
              wallHex: '#edd9b4',
              zocaloHex: '#9e3f32',
              roofHex: '#a5442b',
              timberHex: '#5a3722',
              stoneHex: '#877768',
              foliagePrimaryHex: '#4e8349',
              foliageSecondaryHex: '#649654',
              waterHex: '#3c9496',
            }
          : {
              presetId: 'cartagena_caribe',
              wallHex: '#f4e5b8',
              zocaloHex: '#2e5c7f',
              roofHex: '#c25c38',
              timberHex: '#5e3624',
              stoneHex: '#968d7d',
              foliagePrimaryHex: '#389457',
              foliageSecondaryHex: '#54ad66',
              waterHex: '#33a8ba',
            },
      assets: {
        housesCount: 10,
        houseVariety: 'mixed' as const,
        includeWorkshop: true,
        treeDensity: 'lush' as const,
        fenceStyle: 'mixed' as const,
        fenceEnclosures: 4,
        villageProps: 'bustling' as const,
        rockDensity: 'abundant' as const,
        animals: {
          cows: 6,
          sheep: 8,
          chickens: 10,
        },
      },
    };

    const zone = buildGeneratedWorldZone({
      zoneId: 'plaza_ciencia',
      blueprint: maxedBlueprint,
      connectedZones: ['aldea_brisa_plaza', 'puerto_nube', 'montanas_vectoriales'],
      ctx: {
        assetManager,
        scopeId,
        theme: DIORAMA_PALETTE_THEMES.adventure,
        quality: 'high',
        isSoftwareWebGL: false,
      },
    });

    // Verify all 4 World Studio semantic layers toggle independently
    assert.ok(
      typeof zone.setLayerVisibility === 'function',
      'Generated zone must expose setLayerVisibility for World Studio layers'
    );
    const layerTerrain = zone.root.getObjectByName('layer_terrain');
    const layerVegetation = zone.root.getObjectByName('layer_vegetation');
    const layerStructures = zone.root.getObjectByName('layer_structures');
    const layerGameplay = zone.root.getObjectByName('layer_gameplay');
    assert.ok(
      layerTerrain && layerVegetation && layerStructures && layerGameplay,
      'Generated zone must expose layer_terrain, layer_vegetation, layer_structures, layer_gameplay'
    );
    zone.setLayerVisibility?.({
      terrain: true,
      vegetation: false,
      structures: false,
      gameplay: true,
      atmosphere: true,
    });
    assert.equal(layerTerrain.visible, true);
    assert.equal(layerVegetation.visible, false);
    assert.equal(layerStructures.visible, false);
    assert.equal(layerGameplay.visible, true);
    zone.setLayerVisibility?.({
      terrain: true,
      vegetation: true,
      structures: true,
      gameplay: true,
      atmosphere: true,
    });

    let meshDrawCalls = 0;
    zone.root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      meshDrawCalls += 1;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (m instanceof THREE.MeshStandardMaterial) {
          assert.ok(
            m.roughness >= 0.74,
            `Non-matte roughness ${m.roughness} in ${topology} (${mesh.name})`
          );
          assert.ok(
            m.metalness <= 0.12,
            `Excessive metalness ${m.metalness} in ${topology} (${mesh.name})`
          );
          assert.equal(
            m.emissive.getHex(),
            0x000000,
            `Forbidden emissive material in ${topology}`
          );
        }
      }
    });

    assert.ok(
      meshDrawCalls > 15 && meshDrawCalls < 150,
      `Generated ${topology} draw calls (${meshDrawCalls}) must stay strictly < 150`
    );
    assert.ok(zone.getInstanceCount() > 40);

    zone.update(0.016, 2.4, false);
    zone.applyPalette(DIORAMA_PALETTE_THEMES.dusk);
    zone.applyQuality('low');
    zone.dispose();
    disposeObject3DTree(zone.root);
    assetManager.disposeScope(scopeId);
    assert.equal(assetManager.getScopeStats().activeScopeCount, 0);
  }
});

test('Procedural weather & ambient particle system (rain, forest fireflies, plaza dust) obeys matte/no-PointLight rules, <= 4 draw calls, and deterministic dispose', () => {
  const particles = createWeatherParticleSystem('high', false);

  // Strict matte & zero PointLight audit on particle group
  assertStrictMatteTree(particles.group, 'weather_particles');

  // Clear dry zero-particle state hides all instanced meshes (0 draw calls)
  particles.update({
    dt: 0.016,
    elapsedSec: 1.0,
    anchorX: 0,
    anchorZ: 0,
    areaRadius: 24,
    rainFactor: 0,
    windStrength: 0.2,
    fireflyIntensity: 0,
    plazaDustIntensity: 0,
    visible: true,
    reducedMotion: false,
    groundHeightAt: () => 0.4,
  });
  const idleStats = particles.getStats();
  assert.equal(idleStats.activeRainDrops, 0);
  assert.equal(idleStats.activeFireflies, 0);
  assert.equal(idleStats.activePlazaDust, 0);
  assert.equal(idleStats.visibleMeshes, 0);

  // Active rain + dusk fireflies + plaza dust populates pooled InstancedMeshes with <= 4 draw calls
  particles.update({
    dt: 0.016,
    elapsedSec: 4.2,
    anchorX: 2.5,
    anchorZ: -1.5,
    areaRadius: 24,
    rainFactor: 0.9,
    windStrength: 0.65,
    fireflyIntensity: 0.85,
    plazaDustIntensity: 0.75,
    visible: true,
    reducedMotion: false,
    groundHeightAt: () => 0.4,
  });
  const activeStats = particles.getStats();
  assert.ok(activeStats.activeRainDrops > 30, 'Light rain should spawn pooled streaks');
  assert.ok(
    activeStats.activeFireflies > 10,
    'Forest fireflies should spawn at dusk/night'
  );
  assert.ok(
    activeStats.activePlazaDust > 10,
    'Plaza dust motes should spawn in sunlit plazas'
  );
  assert.ok(
    activeStats.visibleMeshes >= 3 && activeStats.visibleMeshes <= 4,
    `Weather particle system must use at most 4 instanced draw calls (got ${activeStats.visibleMeshes})`
  );

  // Quality scaling reduces density cleanly
  particles.applyQuality('low', true);
  particles.update({
    dt: 0.016,
    elapsedSec: 5.0,
    anchorX: 0,
    anchorZ: 0,
    areaRadius: 24,
    rainFactor: 0.9,
    windStrength: 0.65,
    fireflyIntensity: 0.85,
    plazaDustIntensity: 0.75,
    visible: true,
    reducedMotion: false,
    groundHeightAt: () => 0.4,
  });
  const lowStats = particles.getStats();
  assert.ok(lowStats.activeRainDrops < activeStats.activeRainDrops);

  // Adaptive FPS densityScale reduces active counts cleanly without reallocating buffers,
  // and staggered groundHeightAt caching slashes steady-state terrain queries by >60%
  particles.applyQuality('high', false);
  let groundCallsWarm = 0;
  particles.update({
    dt: 0.016,
    elapsedSec: 5.5,
    anchorX: 4.0,
    anchorZ: 2.0,
    areaRadius: 24,
    rainFactor: 0.85,
    windStrength: 0.7,
    fireflyIntensity: 0.9,
    plazaDustIntensity: 0.9,
    densityScale: 1.0,
    visible: true,
    reducedMotion: false,
    groundHeightAt: () => {
      groundCallsWarm += 1;
      return 0.4;
    },
  });
  const fullDensityStats = particles.getStats();

  let groundCallsSteady = 0;
  particles.update({
    dt: 0.016,
    elapsedSec: 5.516,
    anchorX: 4.1,
    anchorZ: 2.05,
    areaRadius: 24,
    rainFactor: 0.85,
    windStrength: 0.7,
    fireflyIntensity: 0.9,
    plazaDustIntensity: 0.9,
    densityScale: 1.0,
    visible: true,
    reducedMotion: false,
    groundHeightAt: () => {
      groundCallsSteady += 1;
      return 0.4;
    },
  });
  assert.ok(
    groundCallsSteady <= Math.ceil(groundCallsWarm * 0.42),
    `Expected staggered terrain caching to cut steady-state queries (warm=${groundCallsWarm}, steady=${groundCallsSteady})`
  );

  particles.update({
    dt: 0.016,
    elapsedSec: 5.6,
    anchorX: 4.1,
    anchorZ: 2.05,
    areaRadius: 24,
    rainFactor: 0.85,
    windStrength: 0.7,
    fireflyIntensity: 0.9,
    plazaDustIntensity: 0.9,
    densityScale: 0.45,
    visible: true,
    reducedMotion: false,
    groundHeightAt: () => 0.4,
  });
  const scaledStats = particles.getStats();
  assert.ok(scaledStats.activeRainDrops < fullDensityStats.activeRainDrops);
  assert.ok(scaledStats.activeFireflies < fullDensityStats.activeFireflies);
  assert.ok(scaledStats.activePlazaDust < fullDensityStats.activePlazaDust);

  // reducedMotion reduces/pauses rain jitter cleanly and visible=false culls all meshes to 0 DC
  particles.update({
    dt: 0.016,
    elapsedSec: 6.0,
    anchorX: 0,
    anchorZ: 0,
    areaRadius: 24,
    rainFactor: 0.9,
    windStrength: 0.65,
    fireflyIntensity: 0.85,
    plazaDustIntensity: 0.75,
    visible: false,
    reducedMotion: true,
    groundHeightAt: () => 0.4,
  });
  assert.equal(particles.getStats().visibleMeshes, 0);

  particles.dispose();
  assert.equal(particles.group.children.length, 0);
});

test('Shared floating island pedestal is watertight (zero rock protrusion through grass rim) and configures calibrated 2048 studio shadows', () => {
  const pedestal = buildSharedFloatingIslandPedestal();
  assertStrictMatteTree(pedestal, 'SharedStudioPedestal');
  pedestal.updateMatrixWorld(true);

  const stoneTop = pedestal.getObjectByName('PedestalStoneCenter') as
    THREE.Mesh | undefined;
  assert.ok(stoneTop && stoneTop.isMesh, 'Pedestal must expose PedestalStoneCenter');
  const stoneBox = new THREE.Box3().setFromObject(stoneTop);
  assert.ok(
    Math.abs(stoneBox.max.y) < 0.005,
    `Pedestal stone surface must rest flush at Y=0.000 (got max.y=${stoneBox.max.y.toFixed(4)})`
  );

  // Verify zero brown earth/cliff/spur vertices protrude radially outside the green grass under-rim (r <= 1.15) above y = -0.21
  const v = new THREE.Vector3();
  const cliffNodeNames = [
    'PedestalEarthCollar',
    'PedestalCliffCore',
    'PedestalRockSpurs',
  ];
  for (const nodeName of cliffNodeNames) {
    const node = pedestal.getObjectByName(nodeName);
    assert.ok(node, `Pedestal must contain ${nodeName}`);
    node.traverse((child) => {
      if (!(child as THREE.Mesh).isMesh) return;
      const mesh = child as THREE.Mesh;
      const pos = mesh.geometry.getAttribute('position');
      if (!pos) return;
      for (let i = 0; i < pos.count; i += 1) {
        v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
        if (v.y > -0.21) {
          const radius = Math.hypot(v.x, v.z);
          assert.ok(
            radius <= 1.15,
            `${nodeName} vertex at y=${v.y.toFixed(3)} has radius=${radius.toFixed(3)} > 1.15 and would pierce the green grass rim`
          );
        }
      }
    });
  }

  // Calibrated 2048 studio shadows supporting tall characters up to 1.24x
  const keyLight = new THREE.DirectionalLight('#ffffff', 1.5);
  configureStudioShadows(keyLight, { isSoftwareWebGL: false });
  assert.equal(keyLight.castShadow, true);
  assert.equal(keyLight.shadow.mapSize.x, 2048);
  assert.equal(keyLight.shadow.mapSize.y, 2048);
  assert.ok(keyLight.shadow.normalBias > 0.01);
  assert.ok(keyLight.shadow.camera.top >= 2.5);

  const portraitLight = new THREE.DirectionalLight('#ffffff', 1.5);
  configureStudioShadows(portraitLight, { isSoftwareWebGL: false, isPortrait: true });
  assert.equal(portraitLight.shadow.mapSize.x, 1024);

  disposeObject3DTree(pedestal);
});

test('Anatomical height (0.80..1.24) and build (0.78..1.28) maintain grounded feet, balanced head ratio, shoulder clearance, and unified modular NPC rig parity', () => {
  const shortProps = computeAnatomicalProportions(0.8, 1.0);
  const tallProps = computeAnatomicalProportions(1.24, 1.0);
  const wideProps = computeAnatomicalProportions(1.0, 1.28);
  assert.ok(tallProps.hipsBaseY > shortProps.hipsBaseY);
  assert.ok(wideProps.shoulderX > shortProps.shoulderX);

  const mito = createMitoRig(CANONICAL_MITO_APPEARANCE);

  const measureAt = (bodyHeight: number, bodyBuild: number) => {
    mito.updateAppearance({
      ...CANONICAL_MITO_APPEARANCE,
      bodyHeight,
      bodyBuild,
    });
    mito.animate(0, true, 0, 0, false, 0);
    mito.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(mito.root);
    return {
      minY: box.min.y,
      maxY: box.max.y,
      effectiveHeight: mito.getEffectiveHeight(),
      rightArmX: mito.rightArm.position.x,
      headRatio: mito.headGroup.scale.y / mito.headGroup.scale.x,
    };
  };

  const base = measureAt(1.0, 1.0);
  const short = measureAt(0.8, 0.78);
  const tall = measureAt(1.24, 1.0);
  const broad = measureAt(1.0, 1.28);
  const tallBroad = measureAt(1.24, 1.28);

  for (const [label, sample] of [
    ['base', base],
    ['short', short],
    ['tall', tall],
    ['broad', broad],
    ['tallBroad', tallBroad],
  ] as const) {
    assert.ok(
      Math.abs(sample.minY) < 0.015,
      `Mito (${label}) footwear must remain flush at Y=0.000 (got minY=${sample.minY.toFixed(4)})`
    );
    assert.ok(
      sample.headRatio >= 0.92 && sample.headRatio <= 1.08,
      `Mito (${label}) head must stay optically balanced (ratio=${sample.headRatio.toFixed(3)})`
    );
  }

  assert.ok(
    tall.maxY > base.maxY + 0.25 && base.maxY > short.maxY + 0.18,
    `Height progression must be visibly distinct (short=${short.maxY.toFixed(3)}, base=${base.maxY.toFixed(3)}, tall=${tall.maxY.toFixed(3)})`
  );
  assert.ok(
    broad.rightArmX > base.rightArmX + 0.04,
    `Broad build must widen shoulders to prevent arm/torso clipping (base=${base.rightArmX.toFixed(3)}, broad=${broad.rightArmX.toFixed(3)})`
  );

  // Balanced stylized ~4.55-head proportions, 3 silhouettes & 5 sculpted face shapes
  const stdProps = computeAnatomicalProportions(1.0, 1.0, 'standard');
  const slenderProps = computeAnatomicalProportions(1.0, 1.0, 'slender');
  const athleticProps = computeAnatomicalProportions(1.0, 1.0, 'athletic');
  const legRatio = stdProps.hipsBaseY / stdProps.effectiveTopY;
  assert.ok(
    legRatio >= 0.39 && legRatio <= 0.45,
    `Balanced stylized rig must keep legs in 39%..45% of height (got ${legRatio.toFixed(3)})`
  );
  assert.ok(
    slenderProps.shoulderX < stdProps.shoulderX &&
      athleticProps.shoulderX > stdProps.shoulderX,
    'Silhouettes must differentiate shoulder span (slender < standard < athletic)'
  );
  assert.ok(
    slenderProps.pelvisScaleX > slenderProps.torsoScaleX,
    'Slender silhouette must define waist-to-hip contour'
  );
  for (const silhouette of ['standard', 'slender', 'athletic'] as const) {
    mito.updateAppearance({
      ...CANONICAL_MITO_APPEARANCE,
      bodySilhouette: silhouette,
    });
    mito.animate(0, true, 0);
    mito.root.updateMatrixWorld(true);
    const silBox = new THREE.Box3().setFromObject(mito.root);
    assert.ok(
      Math.abs(silBox.min.y) < 0.025,
      `Silhouette "${silhouette}" must stay grounded at Y=0.000 (got minY=${silBox.min.y.toFixed(4)})`
    );
  }
  // Verify the 5 face shapes produce measurably distinct jaw/chin/height silhouettes
  const measureLowerJawSpan = (
    shape: 'oval' | 'heart' | 'square' | 'round' | 'angular'
  ) => {
    const geo = buildFacetedHeadGeometry(shape);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    let maxJawX = 0;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < pos.count; i += 1) {
      const y = pos.getY(i);
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (y < -0.12 && y > -0.18) {
        maxJawX = Math.max(maxJawX, Math.abs(pos.getX(i)));
      }
    }
    geo.dispose();
    return { maxJawX, height: maxY - minY };
  };
  const heartJaw = measureLowerJawSpan('heart');
  const squareJaw = measureLowerJawSpan('square');
  const roundJaw = measureLowerJawSpan('round');
  const angularJaw = measureLowerJawSpan('angular');
  assert.ok(
    squareJaw.maxJawX > heartJaw.maxJawX * 1.3,
    `Square jaw (${squareJaw.maxJawX.toFixed(3)}) must be markedly wider than heart jaw (${heartJaw.maxJawX.toFixed(3)})`
  );
  assert.ok(
    angularJaw.height > roundJaw.height * 1.05,
    `Angular head (${angularJaw.height.toFixed(3)}) must be taller than round head (${roundJaw.height.toFixed(3)})`
  );

  // Verify sculpted hand is watertight & compact (no detached floating thumb/finger parts)
  const handGeo = buildFacetedHandGeometry(1);
  handGeo.computeBoundingBox();
  const handBox = handGeo.boundingBox!;
  assert.ok(
    handBox.max.z - handBox.min.z < 0.14 && handBox.max.x - handBox.min.x < 0.11,
    `Sculpted hand must stay compact & watertight (dx=${(handBox.max.x - handBox.min.x).toFixed(3)}, dz=${(handBox.max.z - handBox.min.z).toFixed(3)})`
  );
  handGeo.dispose();

  // Verify back gear & chest accessories sit flush against the sculpted torso (zero air gaps in profile)
  mito.updateAppearance({
    ...CANONICAL_MITO_APPEARANCE,
    outfit: 'cartographer-tunic',
    backGear: 'lantern-camp-pack',
    accessory: 'dario-compass',
  });
  mito.animate(0, true, 0);
  mito.root.updateMatrixWorld(true);
  const outfitBox = new THREE.Box3().setFromObject(mito.outfitSlot);
  const packBox = new THREE.Box3().setFromObject(mito.backGearSlot);
  const accBox = new THREE.Box3().setFromObject(mito.accessorySlot);
  assert.ok(
    packBox.max.z >= outfitBox.min.z - 0.01,
    `Back pack front (maxZ=${packBox.max.z.toFixed(3)}) must seat flush against torso back (minZ=${outfitBox.min.z.toFixed(3)})`
  );
  assert.ok(
    accBox.min.z <= outfitBox.max.z + 0.015,
    `Chest accessory (minZ=${accBox.min.z.toFixed(3)}) must sit flush against torso chest (maxZ=${outfitBox.max.z.toFixed(3)})`
  );

  // Verify procedural outfits with active fabric patterns carry non-zero triplanar UVs
  mito.updateAppearance({
    ...CANONICAL_MITO_APPEARANCE,
    outfit: 'cartographer-tunic',
    outfitPattern: 'breeze-stripes',
  });
  let outfitMeshWithValidUv = 0;
  mito.outfitSlot.traverse((node) => {
    if (node instanceof THREE.Mesh) {
      const uv = node.geometry.attributes.uv as THREE.BufferAttribute | undefined;
      if (uv && uv.count > 0) {
        let minU = Infinity;
        let maxU = -Infinity;
        for (let i = 0; i < uv.count; i += 1) {
          const u = uv.getX(i);
          if (u < minU) minU = u;
          if (u > maxU) maxU = u;
        }
        if (maxU - minU > 0.05) {
          outfitMeshWithValidUv += 1;
        }
      }
    }
  });
  assert.ok(
    outfitMeshWithValidUv >= 1,
    'Outfit meshes must carry non-degenerate UVs for procedural fabric patterns'
  );

  // Verify the 4 new sculpted footwear options rest flush at Y = 0.000 and obey matte PBR
  for (const fw of [
    'oxford-shoes',
    'canvas-high-tops',
    'buckle-loafers',
    'armored-striders',
  ] as const) {
    mito.updateAppearance({
      ...CANONICAL_MITO_APPEARANCE,
      footwear: fw,
      outfitPattern: 'breeze-stripes',
    });
    mito.animate(0, true, 0);
    mito.root.updateMatrixWorld(true);
    const fwBox = new THREE.Box3().setFromObject(mito.root);
    assert.ok(
      Math.abs(fwBox.min.y) < 0.025,
      `Footwear "${fw}" must rest flush at Y=0.000 (got minY=${fwBox.min.y.toFixed(4)})`
    );
    assertStrictMatteTree(mito.root, `mitoFootwear:${fw}`);
  }

  for (const faceShape of ['oval', 'heart', 'square', 'round', 'angular'] as const) {
    mito.updateAppearance({
      ...CANONICAL_MITO_APPEARANCE,
      faceShape,
      hairstyle:
        faceShape === 'heart'
          ? 'messy-curly-bun'
          : faceShape === 'square'
            ? 'sculpted-pompadour'
            : faceShape === 'angular'
              ? 'wavy-low-bun'
              : 'mito-spiky',
      facialFeature: faceShape === 'square' ? 'full-beard' : 'none',
    });
    mito.animate(0.4, false, 0);
    assertStrictMatteTree(mito.root, `mitoFaceShape:${faceShape}`);
  }
  assertStrictMatteTree(mito.root, 'mitoProportionsAudit');

  // Unified modular NPC rig builds cleanly with full Character Creator appearance & proportions
  const modularNpcDef = {
    ...ALDEA_BRISA_NARRATIVE_CATALOG.npcs[0],
    id: 'npc_modular_test',
    palette: {
      ...ALDEA_BRISA_NARRATIVE_CATALOG.npcs[0].palette,
      bodyScale: { height: 1.2, width: 1.24 },
      modularAppearance: {
        ...CANONICAL_MITO_APPEARANCE,
        hairstyle: 'braided-crown' as const,
        outfit: 'guardian-coat' as const,
        outfitColor: 'cobalt-sky' as const,
        outfitPattern: 'chevron-trail' as const,
        backGear: 'travel-cape' as const,
        footwear: 'ridge-sandals' as const,
        accessory: 'headband' as const,
        accessoryColor: 'brass-gold' as const,
        bodyHeight: 1.2,
        bodyBuild: 1.24,
      },
    },
  };
  const modularNpcRig = createProceduralNpcRig(modularNpcDef);
  assert.ok(
    modularNpcRig.effectiveHeight > 1.7,
    `Tall modular NPC must report elevated effectiveHeight (got ${modularNpcRig.effectiveHeight.toFixed(3)})`
  );
  modularNpcRig.setIndicatorState('quest_objective');
  modularNpcRig.animate(1.5, false, 1.2, 2.0, 0.016);
  assertStrictMatteTree(modularNpcRig.root, 'modularNpcRig');
  assert.ok(
    countActiveMeshDrawCalls(modularNpcRig.root) < 65,
    'Modular NPC rig draw calls must stay compact'
  );

  disposeObject3DTree(modularNpcRig.root);
  mito.dispose();
});

test('Subtle architectural doorway thresholds & pooled proximity cue replace legacy trigger rings and permanent diamonds cleanly within <150 DC', () => {
  const assetManager = new ProceduralAssetManager();

  for (const zoneId of [
    'aldea_brisa_casa',
    'aldea_brisa_plaza',
    'sendero_cristales',
    'bosque_datos',
  ] as const) {
    const scopeId = `signage-audit:${zoneId}`;
    const zone = buildZone(zoneId, assetManager, scopeId);
    const signage = buildZoneTriggerSignage(zoneId, (x, z) => zone.groundHeightAt(x, z));

    assertStrictMatteTree(signage.group, `TriggerSignage/${zoneId}`);

    // Must never create legacy chunky TorusGeometry trigger rings, posts, or permanent floating diamonds
    assert.equal(signage.group.getObjectByName(`PortalRings:${zoneId}`), undefined);
    assert.equal(signage.group.getObjectByName(`PortalPosts:${zoneId}`), undefined);
    assert.equal(signage.group.getObjectByName(`InspectRings:${zoneId}`), undefined);
    signage.group.traverse((node) => {
      assert.equal(
        node.name.startsWith('TriggerDiamond:'),
        false,
        `Permanent floating TriggerDiamond must be removed (${node.name})`
      );
    });

    // In idle state (no active trigger), pooled proximity cue stays hidden (0 active cue draw calls)
    const focusCue = signage.group.getObjectByName(`ActiveTriggerFocusCue:${zoneId}`);
    const portalArrow = signage.group.getObjectByName(`PortalApproachArrow:${zoneId}`);
    const inspectCue = signage.group.getObjectByName(`InspectFocusCue:${zoneId}`);
    assert.ok(focusCue && portalArrow && inspectCue);
    assert.equal(focusCue.visible, false);

    // Threshold geometry stays ultra-lean (<= 2 draw calls)
    const idleSignageDraws = countActiveMeshDrawCalls(signage.group);
    assert.ok(
      idleSignageDraws <= 2,
      `Subtle portal thresholds in ${zoneId} must stay <= 2 DC (got ${idleSignageDraws})`
    );

    const layout = getZoneNavigationLayout(zoneId);
    const samplePortal = layout.triggers.find((t) => t.kind === 'portal') ?? null;
    const sampleInspect = layout.triggers.find((t) => t.kind === 'inspect') ?? null;

    if (samplePortal) {
      signage.update(samplePortal, 1.0, 0.1, false, false);
      assert.equal(focusCue.visible, true);
      assert.equal(portalArrow.visible, true);
      assert.equal(inspectCue.visible, false);
    }

    if (sampleInspect) {
      signage.update(sampleInspect, 1.5, 0.1, true, false);
      assert.equal(focusCue.visible, true);
      assert.equal(portalArrow.visible, false);
      assert.equal(inspectCue.visible, true);
      assert.equal(focusCue.scale.x, 1);
    }

    // Modal suppression hides focus cue cleanly
    signage.update(sampleInspect, 2.0, 0.1, true, true);
    assert.equal(focusCue.visible, false);

    // Combined zone + signage draw calls stay strictly under 150
    zone.root.add(signage.group);
    assert.ok(
      countActiveMeshDrawCalls(zone.root) < 150,
      `Zone ${zoneId} + subtle signage must stay < 150 DC`
    );

    signage.dispose();
    zone.dispose();
    disposeObject3DTree(zone.root);
    assetManager.disposeScope(scopeId);
  }

  assetManager.disposeAll();
});

test('Cozy Low Poly terrain, path hierarchy, curbstones, rural flora, ambient details, and reusable base across zones uphold matte PBR, < 150 DC, and 0 leaks', () => {
  // 1. Pure Cozy palette & organic edge-blending math invariants
  assert.equal(COZY_CLASICA_PALETTE.meadowGreen, '#759d43');
  assert.equal(COZY_CLASICA_PALETTE.ochreEarth, '#ca9859');
  const regSample = sampleCozyRegionalField(4.2, -6.5);
  assert.ok(regSample.sunlit >= 0 && regSample.sunlit <= 1);
  assert.ok(regSample.olive >= 0 && regSample.olive <= 1);
  assert.ok(regSample.dryOchre >= 0 && regSample.dryOchre <= 1);

  const onPath = computeCozyPathEdgeBlend(-0.4, 0, 'primary');
  const onRim = computeCozyPathEdgeBlend(0.35, 0, 'primary');
  const farMeadow = computeCozyPathEdgeBlend(3.5, 0, 'primary');
  assert.ok(onPath.soilBlend > 0.7, 'Center of path must favor compacted earth');
  assert.ok(
    onRim.dryRimBlend > 0.1,
    'Path edge must produce a soft dry-grass transition'
  );
  assert.equal(farMeadow.soilBlend, 0, 'Open meadow must have zero path earth bleed');

  // 2. Primary vs Secondary path hierarchy in Aldea Brisa
  const primaryCurves = ALDEA_PATH_CURVES.filter(
    (c) => (c.hierarchy ?? 'primary') === 'primary'
  );
  const secondaryCurves = ALDEA_PATH_CURVES.filter((c) => c.hierarchy === 'secondary');
  assert.ok(primaryCurves.length >= 4, 'Aldea Brisa must define primary avenues');
  assert.ok(secondaryCurves.length >= 4, 'Aldea Brisa must define secondary trails');
  const avgPrimaryW =
    primaryCurves.reduce((s, c) => s + c.halfWidth, 0) / primaryCurves.length;
  const avgSecondaryW =
    secondaryCurves.reduce((s, c) => s + c.halfWidth, 0) / secondaryCurves.length;
  assert.ok(
    avgPrimaryW > avgSecondaryW + 0.18,
    `Primary paths (${avgPrimaryW.toFixed(2)}) must be wider than secondary paths (${avgSecondaryW.toFixed(2)})`
  );
  const bridgePathInfo = getAldeaPathDistanceInfo(-1.0, 6.9);
  assert.equal(bridgePathInfo.hierarchy, 'primary');
  assert.ok(bridgePathInfo.signedDist < 0);

  // 2b. Headless-safe procedural painterly DataTexture singleton
  const painterlyTexA = getSharedCozyPainterlyTexture();
  const painterlyTexB = getSharedCozyPainterlyTexture();
  assert.strictEqual(
    painterlyTexA,
    painterlyTexB,
    'Cozy painterly DataTexture must be a shared singleton'
  );
  assert.equal(painterlyTexA.image.width, 128);
  assert.equal(painterlyTexA.image.height, 128);
  assert.equal(painterlyTexA.userData.sharedResource, true);

  // 3. Aldea Brisa full Cozy dressing: painterly shaders, dense curbstones, fanned grass tufts,
  // wildflowers, bushes, fallen mossy logs, cut tree stumps, fallen leaves, pebbles & damp mud patches
  const assetManager = new ProceduralAssetManager();
  const aldeaScope = 'cozy-aldea-check';
  const aldea = buildZone('aldea_brisa_plaza', assetManager, aldeaScope);
  const curbstones = aldea.root.getObjectByName('CozyPathCurbstones') as
    THREE.InstancedMesh | undefined;
  assert.ok(
    curbstones && curbstones.isInstancedMesh,
    'Aldea Brisa must mount CozyPathCurbstones'
  );
  assert.ok(
    curbstones.count >= 120,
    `CozyPathCurbstones must place dense continuous curbstones (got ${curbstones.count})`
  );
  assert.equal(
    (curbstones.material as THREE.MeshStandardMaterial).userData.cozySurfaceVariant,
    'cozy_stone',
    'Curbstones must use painterly cozy_stone surface'
  );

  const grassTufts = aldea.root.getObjectByName('AldeaBrisaGrassTufts') as
    THREE.InstancedMesh | undefined;
  assert.ok(
    grassTufts && grassTufts.isInstancedMesh && grassTufts.count >= 240,
    `Aldea Brisa must mount dense fanned grass tufts concentrated along edges (got ${grassTufts?.count ?? 0})`
  );
  assert.equal(
    (grassTufts.material as THREE.MeshStandardMaterial).vertexColors,
    true,
    'Fanned grass tufts must use root-to-tip vertex colors'
  );
  assert.equal(
    (grassTufts.material as THREE.MeshStandardMaterial).userData.cozySurfaceVariant,
    'cozy_foliage'
  );

  const surfaceVariantsFound = new Set<string>();
  aldea.root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mat = (obj as THREE.Mesh).material;
      const mats = Array.isArray(mat) ? mat : [mat];
      for (const m of mats) {
        const v = m?.userData?.cozySurfaceVariant;
        if (typeof v === 'string') surfaceVariantsFound.add(v);
      }
    }
  });
  for (const requiredVariant of [
    'cozy_meadow',
    'cozy_dirt_path',
    'cozy_stone',
    'cozy_foliage',
  ]) {
    assert.ok(
      surfaceVariantsFound.has(requiredVariant),
      `Aldea Brisa must apply painterly surface variant "${requiredVariant}"`
    );
  }

  const cozyGroup = aldea.root.getObjectByName('CozyRuralFloraAndDetails');
  assert.ok(cozyGroup, 'Aldea Brisa must mount CozyRuralFloraAndDetails');
  const floraBatch = aldea.root.getObjectByName('CozyRuralFloraBatch') as
    THREE.Mesh | undefined;
  const detailsBatch = aldea.root.getObjectByName('CozyGroundDetailsBatch') as
    THREE.Mesh | undefined;
  assert.ok(floraBatch?.isMesh, 'Aldea Brisa must mount batched CozyRuralFloraBatch');
  assert.ok(
    detailsBatch?.isMesh,
    'Aldea Brisa must mount batched CozyGroundDetailsBatch'
  );
  const counts = cozyGroup.userData.cozySpeciesCounts as Record<string, number>;
  for (const key of [
    'daisies',
    'yellowFlowers',
    'lavenderSpikes',
    'floweringBushes',
    'fallenLogs',
    'treeStumps',
    'pebbles',
    'fallenLeaves',
    'dampMudPatches',
  ]) {
    assert.ok(counts[key] > 0, `Aldea Brisa Cozy dressing must include ${key} (> 0)`);
  }

  const aldeaDC = countActiveMeshDrawCalls(aldea.root);
  assert.ok(
    aldeaDC < 150,
    `Aldea Brisa Cozy draw calls must remain < 150 (got ${aldeaDC})`
  );
  assertStrictMatteTree(aldea.root, 'cozy_aldea_brisa');

  aldea.applyQuality('low');
  aldea.applyPalette(DIORAMA_PALETTE_THEMES.dusk);
  aldea.applyQuality('high');
  aldea.applyPalette(DIORAMA_PALETTE_THEMES.adventure);
  aldea.dispose();
  disposeObject3DTree(aldea.root);
  assetManager.disposeScope(aldeaScope);

  // 4. Reusable Cozy base in Sendero de los Cristales, Bosque de Datos, and Generated World (breeze_plaza)
  const senderoScope = 'cozy-sendero-check';
  const sendero = buildZone('sendero_cristales', assetManager, senderoScope);
  const senderoGround = sendero.root.getObjectByName('BosqueTriangulatedGround') as
    THREE.Mesh | undefined;
  assert.ok(senderoGround?.isMesh, 'Sendero ground mesh must exist');
  assert.ok(
    senderoGround.geometry.index !== null,
    'Sendero ground must be indexed smooth Cozy'
  );
  assert.equal((senderoGround.material as THREE.MeshStandardMaterial).flatShading, false);
  assert.equal(
    (senderoGround.material as THREE.MeshStandardMaterial).userData.cozySurfaceVariant,
    'cozy_meadow'
  );
  assert.ok(
    sendero.root.getObjectByName('CozyRuralFloraBatch'),
    'Sendero must mount reusable Cozy flora'
  );
  assert.ok(countActiveMeshDrawCalls(sendero.root) < 150);
  assertStrictMatteTree(sendero.root, 'cozy_sendero');
  sendero.dispose();
  disposeObject3DTree(sendero.root);
  assetManager.disposeScope(senderoScope);

  const bosqueScope = 'cozy-bosque-check';
  const bosque = buildBosqueDatosZone({
    assetManager,
    scopeId: bosqueScope,
    theme: DIORAMA_PALETTE_THEMES.adventure,
    quality: 'high',
    isSoftwareWebGL: true,
  });
  const bosqueGround = bosque.root.getObjectByName('BosqueDatosCozyGround') as
    THREE.Mesh | undefined;
  assert.ok(bosqueGround?.isMesh, 'Bosque de Datos ground mesh must exist');
  assert.ok(
    bosqueGround.geometry.index !== null,
    'Bosque de Datos ground must be indexed smooth Cozy'
  );
  assert.equal((bosqueGround.material as THREE.MeshStandardMaterial).flatShading, false);
  assert.equal(
    (bosqueGround.material as THREE.MeshStandardMaterial).userData.cozySurfaceVariant,
    'cozy_meadow'
  );
  assert.ok(countActiveMeshDrawCalls(bosque.root) < 150);
  assertStrictMatteTree(bosque.root, 'cozy_bosque_datos');
  bosque.dispose();
  disposeObject3DTree(bosque.root);
  assetManager.disposeScope(bosqueScope);

  const genScope = 'cozy-generated-check';
  const bp = {
    ...getDefaultTerritoryBlueprint('aldea_brisa_plaza'),
    biome: 'breeze_plaza' as const,
  };
  const genZone = buildGeneratedWorldZone({
    zoneId: 'aldea_brisa_plaza',
    blueprint: bp,
    ctx: {
      assetManager,
      scopeId: genScope,
      theme: DIORAMA_PALETTE_THEMES.adventure,
      quality: 'high',
      isSoftwareWebGL: true,
    },
  });
  const genGround = genZone.root.getObjectByName('generated_terrain_surface') as
    THREE.Mesh | undefined;
  assert.ok(genGround?.isMesh, 'Generated world terrain mesh must exist');
  assert.ok(
    genGround.geometry.index !== null,
    'Generated world terrain must be indexed smooth Cozy'
  );
  assert.equal((genGround.material as THREE.MeshStandardMaterial).flatShading, false);
  assert.equal(
    (genGround.material as THREE.MeshStandardMaterial).userData.cozySurfaceVariant,
    'cozy_meadow'
  );
  assert.ok(
    genZone.root.getObjectByName('CozyRuralFloraBatch'),
    'Generated breeze_plaza must mount Cozy flora'
  );
  assert.ok(countActiveMeshDrawCalls(genZone.root) < 150);
  assertStrictMatteTree(genZone.root, 'cozy_generated_breeze');
  genZone.dispose();
  disposeObject3DTree(genZone.root);
  assetManager.disposeScope(genScope);

  // Confirm 0 leaks across all scopes
  const stats = assetManager.getScopeStats();
  assert.equal(stats.activeScopeCount, 0, 'Zero active scopes after Cozy zone disposal');
  assert.equal(
    stats.trackedObjectCount,
    0,
    'Zero tracked objects remaining after Cozy zone disposal'
  );
  assetManager.disposeAll();
});

test('Artisanal flagstone mosaic & alpine terrain shader splat regression in Aldea Brisa', () => {
  // 1. Artisanal village flagstones: 12+ rounded multi-ring beveled interlocking stones per band
  for (const variant of [0, 1, 2] as const) {
    const seg = createFlagstoneSegmentArchetype(variant, 'village_artisanal');
    assert.ok(
      seg.stoneCount >= 12,
      `village_artisanal variant ${variant} must pack >= 12 interlocking stones (got ${seg.stoneCount})`
    );
    const posAttr = seg.geometry.getAttribute('position') as THREE.BufferAttribute;
    assert.ok(
      posAttr && posAttr.count >= seg.stoneCount * 84,
      `village_artisanal variant ${variant} must sculpt multi-ring rounded bevel + pillowed dome geometry (got ${posAttr?.count ?? 0} verts)`
    );
    seg.geometry.dispose();
  }

  // 2. Build Aldea Brisa and inspect dense flagstones + alpine terrain splat weights & live uniforms
  const assetManager = new ProceduralAssetManager();
  const scopeId = 'alpine-artisanal-aldea';
  const aldea = buildZone('aldea_brisa_plaza', assetManager, scopeId);

  const terrainMesh = aldea.root.getObjectByName('AldeaBrisaTriangulatedGround') as
    THREE.Mesh | undefined;
  assert.ok(terrainMesh?.isMesh, 'AldeaBrisaTriangulatedGround must exist');
  const posAttr = terrainMesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  const weightAttr = terrainMesh.geometry.getAttribute('aTerrainWeights') as
    THREE.BufferAttribute | undefined;
  assert.ok(weightAttr, 'Aldea Brisa terrain must expose aTerrainWeights attribute');
  assert.equal(weightAttr.itemSize, 4, 'aTerrainWeights must be a vec4 attribute');
  assert.equal(
    weightAttr.count,
    posAttr.count,
    'aTerrainWeights count must match terrain vertex count'
  );

  let earthVerts = 0;
  let rockVerts = 0;
  let moistureVerts = 0;
  let crestVerts = 0;
  for (let i = 0; i < weightAttr.count; i += 1) {
    const earth = weightAttr.getX(i);
    const rock = weightAttr.getY(i);
    const moisture = weightAttr.getZ(i);
    const crest = weightAttr.getW(i);
    assert.ok(
      earth >= 0 && earth <= 1.001 && rock >= 0 && rock <= 1.001,
      'Terrain splat weights must remain normalized in [0, 1]'
    );
    if (earth > 0.35) earthVerts += 1;
    if (rock > 0.25) rockVerts += 1;
    if (moisture > 0.25) moistureVerts += 1;
    if (crest > 0.35) crestVerts += 1;
  }
  assert.ok(
    earthVerts > 100,
    `Expected significant path earth weights (got ${earthVerts})`
  );
  assert.ok(
    rockVerts > 60,
    `Expected soft alpine rock emergence on slopes/banks/rim (got ${rockVerts})`
  );
  assert.ok(
    moistureVerts > 80,
    `Expected valley/riverbank moisture weights (got ${moistureVerts})`
  );
  assert.ok(
    crestVerts > 80,
    `Expected sunlit alpine crest warmth weights (got ${crestVerts})`
  );

  const terrainMat = terrainMesh.material as THREE.MeshStandardMaterial;
  assert.equal(
    terrainMat.userData.cozyTerrainSplat,
    true,
    'Aldea Brisa terrain material must enable alpine multi-layer splatting'
  );
  const uniforms = terrainMat.userData.cozyUniforms as {
    uCozyRockColor: { value: THREE.Color };
    uCozyEarthColor: { value: THREE.Color };
    uCozyMossColor: { value: THREE.Color };
  };
  assert.ok(
    uniforms?.uCozyRockColor && uniforms?.uCozyEarthColor && uniforms?.uCozyMossColor,
    'Alpine terrain material must expose live theme uniforms'
  );
  const adventureRockHex = uniforms.uCozyRockColor.value.getHexString();
  aldea.applyPalette(DIORAMA_PALETTE_THEMES.dusk);
  const duskRockHex = uniforms.uCozyRockColor.value.getHexString();
  aldea.applyPalette(DIORAMA_PALETTE_THEMES.frost);
  const frostRockHex = uniforms.uCozyRockColor.value.getHexString();
  assert.notEqual(
    adventureRockHex,
    duskRockHex,
    'Dusk palette must warm alpine rock shader color'
  );
  assert.notEqual(
    duskRockHex,
    frostRockHex,
    'Frost palette must cool alpine rock shader color'
  );
  aldea.applyPalette(DIORAMA_PALETTE_THEMES.adventure);

  // 3. Dense artisanal flagstone mosaic stays strictly within 3 InstancedMeshes and scales up segment density
  let flagstoneInstancedMeshes = 0;
  let totalFlagstoneSegments = 0;
  aldea.root.traverse((obj) => {
    if (
      (obj as THREE.InstancedMesh).isInstancedMesh &&
      obj.name.startsWith('E18ParkSteppingPavers')
    ) {
      flagstoneInstancedMeshes += 1;
      totalFlagstoneSegments += (obj as THREE.InstancedMesh).count;
    }
  });
  assert.equal(
    flagstoneInstancedMeshes,
    3,
    `Flagstone path mosaic must use 3 InstancedMeshes (got ${flagstoneInstancedMeshes})`
  );
  assert.ok(
    totalFlagstoneSegments >= 75,
    `Dense artisanal main paths + plaza promenade must place >= 75 stone bands (got ${totalFlagstoneSegments})`
  );

  assert.ok(countActiveMeshDrawCalls(aldea.root) < 150);
  assertStrictMatteTree(aldea.root, 'alpine_artisanal_aldea');

  aldea.dispose();
  disposeObject3DTree(aldea.root);
  assetManager.disposeScope(scopeId);
  const stats = assetManager.getScopeStats();
  assert.equal(stats.activeScopeCount, 0);
  assert.equal(stats.trackedObjectCount, 0);
  assetManager.disposeAll();
});

test('Aldea Brisa rustic low-height warm lanterns (0 PointLight, solar-reactive) & Sendero de los Cristales mossy stone overlook benches', () => {
  // 1. Standalone composite geometry invariants for rustic lantern & overlook bench
  const lanternBodyGeo = buildRusticLanternBodyGeometry();
  lanternBodyGeo.computeBoundingBox();
  assert.ok(lanternBodyGeo.boundingBox, 'Lantern body must compute bounding box');
  assert.ok(
    lanternBodyGeo.boundingBox.min.y < -0.05 &&
      lanternBodyGeo.boundingBox.max.y >= 0.85 &&
      lanternBodyGeo.boundingBox.max.y <= 1.08,
    `Rustic low-height lantern must stay ~0.85..1.05 m tall with buried footing (minY=${lanternBodyGeo.boundingBox.min.y.toFixed(3)}, maxY=${lanternBodyGeo.boundingBox.max.y.toFixed(3)})`
  );
  assert.ok(
    lanternBodyGeo.getAttribute('color'),
    'Lantern body must carry stone/timber/iron vertex colors'
  );
  lanternBodyGeo.dispose();

  const benchGeo = buildSingleOverlookStoneBenchGeometry(1, 1);
  benchGeo.computeBoundingBox();
  assert.ok(benchGeo.boundingBox, 'Overlook bench must compute bounding box');
  assert.ok(
    benchGeo.boundingBox.min.y < -0.1,
    `Overlook stone bench must tuck footing below y=0 for hillside grounding (got ${benchGeo.boundingBox.min.y.toFixed(3)})`
  );
  const benchColors = benchGeo.getAttribute('color') as THREE.BufferAttribute;
  assert.ok(benchColors && benchColors.count > 200, 'Bench must be multi-part faceted');
  let hasMossGreen = false;
  let hasWarmTimber = false;
  let hasNeutralStone = false;
  for (let i = 0; i < benchColors.count; i += 1) {
    const r = benchColors.getX(i);
    const g = benchColors.getY(i);
    const b = benchColors.getZ(i);
    if (g > r * 1.15 && g > b * 1.35) hasMossGreen = true;
    if (r > g * 1.18 && g > b * 1.15) hasWarmTimber = true;
    if (Math.abs(r - g) < 0.08 && Math.abs(g - b) < 0.08 && r > 0.25) {
      hasNeutralStone = true;
    }
  }
  assert.ok(hasMossGreen, 'Overlook bench must include faceted moss cushion vertices');
  assert.ok(hasWarmTimber, 'Overlook bench must include warm timber slat vertices');
  assert.ok(hasNeutralStone, 'Overlook bench must include faceted stone leg vertices');
  benchGeo.dispose();

  // 2. Aldea Brisa mounts rustic low-height lanterns along primary paths with solar-reactive shaders & 0 PointLight
  const assetManager = new ProceduralAssetManager();
  const aldeaScope = 'rustic-lanterns-aldea';
  const aldea = buildZone('aldea_brisa_plaza', assetManager, aldeaScope);

  const bodies = aldea.root.getObjectByName('RusticPathLanternBodies') as
    THREE.InstancedMesh | undefined;
  const glass = aldea.root.getObjectByName('RusticPathLanternGlass') as
    THREE.InstancedMesh | undefined;
  const pools = aldea.root.getObjectByName('RusticPathLanternWarmPools') as
    THREE.InstancedMesh | undefined;
  assert.ok(bodies?.isInstancedMesh, 'Aldea Brisa must mount RusticPathLanternBodies');
  assert.ok(glass?.isInstancedMesh, 'Aldea Brisa must mount RusticPathLanternGlass');
  assert.ok(pools?.isInstancedMesh, 'Aldea Brisa must mount RusticPathLanternWarmPools');
  assert.ok(
    bodies.count >= 8,
    `Expected >= 8 rustic lanterns along Aldea Brisa primary avenues (got ${bodies.count})`
  );
  assert.equal(glass.count, bodies.count);
  assert.equal(pools.count, bodies.count);

  const glassShader = glass.material as THREE.ShaderMaterial;
  const poolShader = pools.material as THREE.ShaderMaterial;
  aldea.updateSolarLighting?.(
    new THREE.Vector3(0.4, 0.85, 0.3),
    new THREE.Color('#ffefc8'),
    new THREE.Color('#e2eef8'),
    new THREE.Color('#d7e4ef'),
    0.05
  );
  const noonGolden = poolShader.uniforms.uGoldenFactor.value as number;
  aldea.updateSolarLighting?.(
    new THREE.Vector3(0.75, 0.22, 0.45),
    new THREE.Color('#f5b468'),
    new THREE.Color('#e6a87a'),
    new THREE.Color('#c48f78'),
    0.92
  );
  const sunsetGolden = poolShader.uniforms.uGoldenFactor.value as number;
  assert.ok(
    sunsetGolden > noonGolden + 0.7,
    `Warm pool shader must intensify from midday (${noonGolden}) to golden sunset (${sunsetGolden})`
  );
  assert.equal(glassShader.uniforms.uGoldenFactor.value, sunsetGolden);

  aldea.applyPalette(DIORAMA_PALETTE_THEMES.dusk);
  assert.ok(
    (poolShader.uniforms.uPaletteWarmth.value as number) > 0.5,
    'Dusk palette must boost rustic lantern warmth'
  );
  aldea.update(0.016, 4.2, true);
  assert.equal(
    poolShader.uniforms.uReducedMotion.value,
    1.0,
    'Reduced motion must freeze candle flicker'
  );
  const highCount = bodies.count;
  aldea.applyQuality('low');
  assert.ok(
    bodies.count <= highCount && bodies.count >= 4,
    `Low quality must keep key lanterns while trimming count (high=${highCount}, low=${bodies.count})`
  );
  aldea.applyQuality('high');
  assert.ok(countActiveMeshDrawCalls(aldea.root) < 150);
  assertStrictMatteTree(aldea.root, 'aldea_rustic_lanterns');

  aldea.dispose();
  disposeObject3DTree(aldea.root);
  assetManager.disposeScope(aldeaScope);

  // 3. Sendero de los Cristales mounts 4 faceted stone overlook benches in 1 batched draw call + matching colliders
  const senderoScope = 'overlook-benches-sendero';
  const sendero = buildZone('sendero_cristales', assetManager, senderoScope);
  const benchesMesh = sendero.root.getObjectByName('SenderoOverlookStoneBenches') as
    THREE.Mesh | undefined;
  assert.ok(
    benchesMesh?.isMesh,
    'Sendero de los Cristales must mount SenderoOverlookStoneBenches'
  );
  assert.equal(
    benchesMesh.userData.benchCount,
    4,
    'Sendero de los Cristales must place 4 benches at the 4 panoramic overlooks'
  );
  const overlookIds = benchesMesh.userData.overlookIds as string[];
  for (const id of [
    'mirador_estacion_nw',
    'mirador_ceiba_n',
    'mirador_cueva_ne',
    'mirador_puente_se',
  ]) {
    assert.ok(overlookIds.includes(id), `Overlook bench "${id}" must be mounted`);
  }

  const senderoNav = getZoneNavigationLayout('sendero_cristales');
  const benchColliders = senderoNav.obstacles.filter((o) =>
    o.id.startsWith('sendero_bench_')
  );
  assert.equal(
    benchColliders.length,
    4,
    'Sendero de los Cristales navigation layout must include 4 overlook bench colliders'
  );

  sendero.applyPalette(DIORAMA_PALETTE_THEMES.dusk);
  sendero.applyPalette(DIORAMA_PALETTE_THEMES.frost);
  sendero.applyPalette(DIORAMA_PALETTE_THEMES.adventure);
  assert.ok(countActiveMeshDrawCalls(sendero.root) < 150);
  assertStrictMatteTree(sendero.root, 'sendero_overlook_benches');

  sendero.dispose();
  disposeObject3DTree(sendero.root);
  assetManager.disposeScope(senderoScope);

  const finalStats = assetManager.getScopeStats();
  assert.equal(finalStats.activeScopeCount, 0);
  assert.equal(finalStats.trackedObjectCount, 0);
  assetManager.disposeAll();
});

test('Aldea Brisa individual non-overlapping flagstones (zero stretching, ~55% balanced joints, mud puddle clearance)', () => {
  // 1. Unit-radius single-stone sculpted archetypes (3 distinct organic low-poly variants)
  for (const variant of [0, 1, 2] as const) {
    const geo = createIndividualFlagstoneArchetype(variant, 'village_artisanal');
    geo.computeBoundingBox();
    assert.ok(
      geo.boundingBox,
      `Individual flagstone variant ${variant} must compute boundingBox`
    );
    const maxXZ = Math.max(
      Math.abs(geo.boundingBox.min.x),
      Math.abs(geo.boundingBox.max.x),
      Math.abs(geo.boundingBox.min.z),
      Math.abs(geo.boundingBox.max.z)
    );
    assert.ok(
      maxXZ >= 0.8 && maxXZ <= 1.2,
      `Individual flagstone variant ${variant} must be ~unit radius (got maxXZ=${maxXZ.toFixed(3)})`
    );
    assert.ok(
      geo.boundingBox.min.y < -0.02 && geo.boundingBox.max.y > 0.04,
      `Individual flagstone variant ${variant} must embed below y=0 and rise with beveled dome`
    );
    assert.ok(geo.getAttribute('position'), 'Individual stone must have positions');
    assert.ok(geo.getAttribute('normal'), 'Individual stone must have normals');
    assert.ok(
      geo.getAttribute('color'),
      'Individual stone must have bevel vertex colors'
    );
    geo.dispose();
  }

  // 2. Inspect every placed stone instance in Aldea Brisa
  const assetManager = new ProceduralAssetManager();
  const scopeId = 'individual-flagstones-aldea';
  const aldea = buildZone('aldea_brisa_plaza', assetManager, scopeId);

  const flagstoneMeshes: THREE.InstancedMesh[] = [];
  aldea.root.traverse((obj) => {
    if (
      (obj as THREE.InstancedMesh).isInstancedMesh &&
      obj.name.startsWith('E18ParkSteppingPavers')
    ) {
      flagstoneMeshes.push(obj as THREE.InstancedMesh);
    }
  });
  assert.equal(
    flagstoneMeshes.length,
    3,
    `Individual flagstones must stay within 3 InstancedMeshes (got ${flagstoneMeshes.length})`
  );

  interface PlacedStoneCheck {
    x: number;
    z: number;
    r: number;
  }
  const placedStones: PlacedStoneCheck[] = [];
  const mat = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scale = new THREE.Vector3();

  for (const mesh of flagstoneMeshes) {
    for (let i = 0; i < mesh.count; i += 1) {
      mesh.getMatrixAt(i, mat);
      mat.decompose(pos, quat, scale);
      const sx = Math.abs(scale.x);
      const sz = Math.abs(scale.z);
      const aspect = Math.max(sx / Math.max(1e-4, sz), sz / Math.max(1e-4, sx));
      assert.ok(
        aspect <= 1.38,
        `Stone instance (${pos.x.toFixed(2)}, ${pos.z.toFixed(2)}) must not be stretched (aspect=${aspect.toFixed(2)}, sx=${sx.toFixed(3)}, sz=${sz.toFixed(3)})`
      );
      assert.ok(
        sx <= 0.52 && sz <= 0.52,
        `Individual stone radius must remain realistic <= 0.52m (got sx=${sx.toFixed(3)}, sz=${sz.toFixed(3)})`
      );
      placedStones.push({
        x: pos.x,
        z: pos.z,
        r: Math.max(sx, sz) * 0.9,
      });
    }
  }

  assert.ok(
    placedStones.length >= 180,
    `Expected >= 180 individual non-overlapping flagstones across Aldea Brisa (got ${placedStones.length})`
  );

  // 3. Verify zero stone-on-stone overlap across all primary paths, promenade, junctions & secondary trails
  let overlapPairs = 0;
  for (let i = 0; i < placedStones.length; i += 1) {
    const a = placedStones[i];
    for (let j = i + 1; j < placedStones.length; j += 1) {
      const b = placedStones[j];
      const dx = a.x - b.x;
      const dz = a.z - b.z;
      const minAllowed = (a.r + b.r) * 0.92;
      if (dx * dx + dz * dz < minAllowed * minAllowed) {
        overlapPairs += 1;
      }
    }
  }
  assert.equal(
    overlapPairs,
    0,
    `Individual flagstones must never overlap each other (found ${overlapPairs} overlapping stone pairs)`
  );

  // 4. Verify flagstones cleanly clear the 5 mud puddles
  const mudPatchCenters: readonly [number, number][] = [
    [-1.72, 7.65],
    [-0.92, 11.25],
    [-6.85, -1.62],
    [3.15, -5.65],
    [-5.85, -6.95],
  ];
  for (const [mx, mz] of mudPatchCenters) {
    const intruding = placedStones.filter((s) => Math.hypot(s.x - mx, s.z - mz) < 0.55);
    assert.equal(
      intruding.length,
      0,
      `Mud puddle at (${mx}, ${mz}) must be clear of flagstones (found ${intruding.length} intruding stones)`
    );
  }

  aldea.applyQuality('low');
  aldea.applyQuality('high');
  assert.ok(countActiveMeshDrawCalls(aldea.root) < 150);
  assertStrictMatteTree(aldea.root, 'aldea_individual_flagstones');

  aldea.dispose();
  disposeObject3DTree(aldea.root);
  assetManager.disposeScope(scopeId);
  const stats = assetManager.getScopeStats();
  assert.equal(stats.activeScopeCount, 0);
  assert.equal(stats.trackedObjectCount, 0);
  assetManager.disposeAll();
});

test('Cozy Nature Catalog builds all 10 rock archetypes, 5 rock compositions, 6 wood pieces, and 5 sculpted tree species with grounded footings and vertex-colored accents', () => {
  const assertGroundedVertexColored = (geo: THREE.BufferGeometry, label: string) => {
    const pos = geo.getAttribute('position') as THREE.BufferAttribute | undefined;
    const norm = geo.getAttribute('normal') as THREE.BufferAttribute | undefined;
    const col = geo.getAttribute('color') as THREE.BufferAttribute | undefined;
    assert.ok(pos && pos.count >= 18, `${label} must have position vertices`);
    assert.ok(norm && norm.count === pos.count, `${label} must have normals`);
    assert.ok(col && col.count === pos.count, `${label} must have vertex colors`);
    geo.computeBoundingBox();
    assert.ok(geo.boundingBox, `${label} must compute a valid boundingBox`);
    assert.ok(
      geo.boundingBox.min.y < 0.0,
      `${label} must seat cleanly below y=0 (got min.y=${geo.boundingBox.min.y.toFixed(3)})`
    );
    assert.ok(
      geo.boundingBox.max.y > 0.08,
      `${label} must rise above ground (got max.y=${geo.boundingBox.max.y.toFixed(3)})`
    );
    for (let i = 0; i < pos.count; i += 1) {
      assert.ok(Number.isFinite(pos.getX(i)), `${label} X must be finite`);
      assert.ok(Number.isFinite(pos.getY(i)), `${label} Y must be finite`);
      assert.ok(Number.isFinite(pos.getZ(i)), `${label} Z must be finite`);
    }
  };

  const countColorMatch = (
    geo: THREE.BufferGeometry,
    predicate: (r: number, g: number, b: number) => boolean
  ): number => {
    const col = geo.getAttribute('color') as THREE.BufferAttribute;
    let matches = 0;
    for (let i = 0; i < col.count; i += 1) {
      if (predicate(col.getX(i), col.getY(i), col.getZ(i))) matches += 1;
    }
    return matches;
  };

  // 1. All 10 rock archetypes
  assert.equal(COZY_ROCK_ARCHETYPES.length, 10);
  for (const kind of COZY_ROCK_ARCHETYPES) {
    const geo = buildCozyRockArchetype(kind, 501);
    assertGroundedVertexColored(geo, `rock:${kind}`);
    geo.dispose();
  }

  // 2. All 5 special rock compositions (including matte cyan runic monolith)
  assert.equal(COZY_ROCK_COMPOSITIONS.length, 5);
  for (const kind of COZY_ROCK_COMPOSITIONS) {
    const geo = buildCozyRockComposition(kind, 601);
    assertGroundedVertexColored(geo, `rock_comp:${kind}`);
    if (kind === 'runic_monolith') {
      const cyanVerts = countColorMatch(
        geo,
        (r, g, b) => b > 0.65 && g > 0.55 && r < 0.35
      );
      assert.ok(
        cyanVerts >= 12,
        `runic_monolith must contain carved matte cyan spiral rune vertices (got ${cyanVerts})`
      );
    }
    geo.dispose();
  }

  // 3. All 6 wood archetypes (including red white-spotted Amanita mushrooms)
  assert.equal(COZY_WOOD_ARCHETYPES.length, 6);
  for (const kind of COZY_WOOD_ARCHETYPES) {
    const geo = buildCozyWoodArchetype(kind, 701);
    assertGroundedVertexColored(geo, `wood:${kind}`);
    if (kind === 'hollow_log' || kind === 'mossy_log' || kind === 'detailed_stump') {
      const redCapVerts = countColorMatch(
        geo,
        (r, g, b) => r > 0.55 && g < 0.25 && b < 0.2
      );
      assert.ok(
        redCapVerts >= 12,
        `${kind} must include sculpted red Amanita mushroom vertices (got ${redCapVerts})`
      );
    }
    geo.dispose();
  }

  // 4. All 5 sculpted tree archetypes (flared trunks + 4 broadleaf canopies incl. Frutal apples + 5-tier Pino)
  const broadleafTrunk = buildCozyBroadleafTrunkGeometry(801);
  assertGroundedVertexColored(broadleafTrunk, 'tree:broadleaf_trunk');
  broadleafTrunk.dispose();

  const pineTrunk = buildCozyPineTrunkGeometry();
  assertGroundedVertexColored(pineTrunk, 'tree:pine_trunk');
  pineTrunk.dispose();

  const pineCanopy = buildCozyPineCanopyGeometry();
  const pinePos = pineCanopy.getAttribute('position') as THREE.BufferAttribute;
  const pineCol = pineCanopy.getAttribute('color') as THREE.BufferAttribute;
  assert.ok(pinePos && pinePos.count >= 90);
  assert.ok(pineCol && pineCol.count === pinePos.count);
  pineCanopy.dispose();

  for (const variant of ['frondoso', 'otonal', 'florido', 'frutal'] as const) {
    const canopy = buildCozyBroadleafCanopyGeometry(variant, 811);
    const pos = canopy.getAttribute('position') as THREE.BufferAttribute;
    const col = canopy.getAttribute('color') as THREE.BufferAttribute;
    assert.ok(pos && pos.count >= 60, `canopy:${variant} must have sculpted lobes`);
    assert.ok(
      col && col.count === pos.count,
      `canopy:${variant} must have vertex colors`
    );
    if (variant === 'frutal') {
      const appleVerts = countColorMatch(
        canopy,
        (r, g, b) => r > 0.52 && g < 0.22 && b < 0.2
      );
      assert.ok(
        appleVerts >= 30,
        `frutal tree canopy must include crimson red apple vertices (got ${appleVerts})`
      );
    }
    canopy.dispose();
  }
});

test('Cozy Nature Catalog deploys across Aldea Brisa, Sendero, Bosque de Datos, and Generated Worlds within < 150 DC, strict matte PBR, and zero leaks', () => {
  // 1. Aldea Brisa: 5th fruit tree species + full rock/wood special catalog in CozyRuralFloraBatch
  {
    const assetManager = new ProceduralAssetManager();
    const scopeId = 'cozy-catalog-aldea';
    const aldea = buildZone('aldea_brisa_plaza', assetManager, scopeId);
    const sharedTrunks = aldea.root.getObjectByName('AldeaTreeTrunks') as
      THREE.InstancedMesh | undefined;
    const fruitCanopies = aldea.root.getObjectByName('AldeaFruitCanopies') as
      THREE.InstancedMesh | undefined;
    const goldCanopies = aldea.root.getObjectByName('AldeaGoldBlossomCanopies') as
      THREE.InstancedMesh | undefined;
    assert.ok(
      sharedTrunks instanceof THREE.InstancedMesh && sharedTrunks.count >= 24,
      'Aldea Brisa must mount shared AldeaTreeTrunks for all 5 sculpted tree species'
    );
    assert.ok(
      fruitCanopies instanceof THREE.InstancedMesh && fruitCanopies.count >= 3,
      'Aldea Brisa must mount AldeaFruitCanopies (5th species: Árbol frutal)'
    );
    assert.ok(
      goldCanopies instanceof THREE.InstancedMesh && goldCanopies.count >= 2,
      'Aldea Brisa must mount AldeaGoldBlossomCanopies (Árbol otoñal)'
    );

    const floraGroup = aldea.root.getObjectByName('CozyRuralFloraAndDetails');
    const counts = floraGroup?.userData.cozySpeciesCounts as
      Record<string, number> | undefined;
    assert.ok(counts, 'Aldea Brisa must publish cozySpeciesCounts');
    assert.ok((counts.hollowLogs ?? 0) >= 1, 'Aldea Brisa must include hollow logs');
    assert.ok((counts.logPiles ?? 0) >= 1, 'Aldea Brisa must include stacked log piles');
    assert.ok(
      (counts.stackedCairns ?? 0) >= 1,
      'Aldea Brisa must include stacked rock cairns'
    );
    assert.ok(
      (counts.rockMounds ?? 0) >= 1,
      'Aldea Brisa must include mossy rock mounds'
    );
    assert.ok(
      (counts.runicMonoliths ?? 0) >= 1,
      'Aldea Brisa must include a carved matte cyan runic monolith'
    );

    assert.ok(countActiveMeshDrawCalls(aldea.root) < 150);
    assertStrictMatteTree(aldea.root, 'cozy_catalog_aldea');
    aldea.dispose();
    disposeObject3DTree(aldea.root);
    assetManager.disposeScope(scopeId);
    assert.equal(assetManager.getScopeStats().activeScopeCount, 0);
    assetManager.disposeAll();
  }

  // 2. Sendero de los Cristales & Bosque de Datos
  for (const zoneId of ['sendero_cristales', 'bosque_datos'] as const) {
    const assetManager = new ProceduralAssetManager();
    const scopeId = `cozy-catalog-${zoneId}`;
    const zone = buildZone(zoneId, assetManager, scopeId);
    const dc = countActiveMeshDrawCalls(zone.root);
    assert.ok(dc > 0 && dc < 150, `${zoneId} must remain < 150 DC (got ${dc})`);
    assertStrictMatteTree(zone.root, `cozy_catalog_${zoneId}`);
    zone.applyQuality('low');
    zone.applyQuality('high');
    zone.applyPalette(DIORAMA_PALETTE_THEMES.dusk);
    zone.dispose();
    disposeObject3DTree(zone.root);
    assetManager.disposeScope(scopeId);
    assert.equal(assetManager.getScopeStats().activeScopeCount, 0);
    assetManager.disposeAll();
  }

  // 3. Generated Worlds across contrasting biomes (breeze_plaza, vector_peaks, thermo_forge)
  for (const biome of ['breeze_plaza', 'vector_peaks', 'thermo_forge'] as const) {
    const assetManager = new ProceduralAssetManager();
    const scopeId = `cozy-catalog-gen-${biome}`;
    const blueprint = {
      ...getDefaultTerritoryBlueprint('aldea_brisa_plaza'),
      biome,
      seed: biome === 'breeze_plaza' ? 401 : biome === 'vector_peaks' ? 402 : 403,
    };
    const zone = buildGeneratedWorldZone({
      zoneId: 'aldea_brisa_plaza',
      blueprint,
      ctx: {
        assetManager,
        scopeId,
        theme: DIORAMA_PALETTE_THEMES.adventure,
        quality: 'high',
        isSoftwareWebGL: false,
      },
    });
    const dc = countActiveMeshDrawCalls(zone.root);
    assert.ok(
      dc > 0 && dc < 150,
      `Generated world (${biome}) must stay < 150 DC (got ${dc})`
    );
    assertStrictMatteTree(zone.root, `cozy_catalog_gen_${biome}`);
    assert.ok(
      zone.root.getObjectByName('GeneratedCozyBroadleafTrunks'),
      `Generated world (${biome}) must mount GeneratedCozyBroadleafTrunks`
    );
    assert.ok(
      zone.root.getObjectByName('GeneratedCozySpecialRocks'),
      `Generated world (${biome}) must mount GeneratedCozySpecialRocks`
    );
    zone.applyQuality('low');
    zone.applyQuality('high');
    zone.dispose();
    disposeObject3DTree(zone.root);
    assetManager.disposeScope(scopeId);
    assert.equal(assetManager.getScopeStats().activeScopeCount, 0);
    assetManager.disposeAll();
  }
});

test('Cozy Water System & Aquatic Ecosystem catalog: 5-swatch palette, Voronoi caustic shader, translucent waterfall splash, pebbles, river stones, cattails, lotus lily pads & Remanso pier boat', () => {
  // 1. Official 5-swatch Cozy Water Palette & theme resolution
  assert.equal(COZY_WATER_PALETTE.turquesaClara, '#12dae6');
  assert.equal(COZY_WATER_PALETTE.azulNatural, '#1696e4');
  assert.equal(COZY_WATER_PALETTE.azulProfundo, '#0d4fa6');
  assert.equal(COZY_WATER_PALETTE.verdeAcuatico, '#169e8e');
  assert.equal(COZY_WATER_PALETTE.espumaBlanca, '#f2f8fa');

  const advPal = resolveCozyWaterPalette(DIORAMA_PALETTE_THEMES.adventure);
  const frostPal = resolveCozyWaterPalette(DIORAMA_PALETTE_THEMES.frost);
  const duskPal = resolveCozyWaterPalette(DIORAMA_PALETTE_THEMES.dusk);
  const customPal = resolveCozyWaterPalette(DIORAMA_PALETTE_THEMES.adventure, '#d86634');
  assert.ok(
    !advPal.shallow.equals(frostPal.shallow) && !advPal.deep.equals(duskPal.deep),
    'Water palette must adapt across Adventure, Dusk, and Frost themes'
  );
  assert.ok(
    customPal.mid.r > advPal.mid.r,
    'Custom biome water tint must influence mid/deep water tones'
  );

  // 2. Unified Cozy Water ShaderMaterial
  const water = createCozyWaterMaterial({
    theme: DIORAMA_PALETTE_THEMES.adventure,
    flowSpeed: 1.1,
    reflectionStrength: 0.95,
    plungeFadeEnabled: true,
  });
  assert.ok(water.material instanceof THREE.ShaderMaterial);
  assert.equal(water.material.transparent, true);
  assert.equal(water.material.depthWrite, false);
  assert.ok(
    water.material.fragmentShader.includes('voronoiCaustic') &&
      water.material.fragmentShader.includes('causticPattern') &&
      water.material.fragmentShader.includes('softWaveSparkle') &&
      water.material.fragmentShader.includes('sunPatch') &&
      water.material.fragmentShader.includes('uAquaticGreen'),
    'Cozy water shader must include organic Voronoi caustics, aquatic green shallows, and wave sparkles'
  );
  assert.equal(
    water.material.fragmentShader.includes('chromaDelta'),
    false,
    'Cozy water shader must NOT split caustics across RGB channels (no rainbow outlines)'
  );
  water.update(2.5, false);
  assert.equal(water.uniforms.uTime.value, 2.5);
  water.update(5.0, true);
  assert.equal(
    water.uniforms.uTime.value,
    2.5,
    'Reduced motion must freeze water shader uTime'
  );
  water.updateSolarLighting(
    new THREE.Vector3(-0.7, 0.25, 0.6).normalize(),
    new THREE.Color('#ffb868'),
    new THREE.Color('#f4c490'),
    new THREE.Color('#d9a480'),
    0.85
  );
  assert.ok(Math.abs(water.uniforms.uGoldenFactor.value - 0.85) < 1e-6);
  water.applyPalette(DIORAMA_PALETTE_THEMES.frost);
  water.material.dispose();

  // 3. Translucent frothy waterfall splash mesh (1 DC, non-InstancedMesh)
  const splash = createCozyWaterfallSplashMesh(
    [
      {
        x: 0,
        y: -1.2,
        z: 0,
        width: 3.0,
        height: 4.0,
        rotY: 0,
        pitchX: 0.05,
        seed: 1.3,
      },
    ],
    DIORAMA_PALETTE_THEMES.adventure,
    'TestWaterfallSplash'
  );
  assert.equal(splash.mesh instanceof THREE.InstancedMesh, false);
  assert.ok(
    splash.material instanceof THREE.ShaderMaterial && splash.material.transparent
  );
  splash.update(1.8, false);
  splash.update(3.6, true);
  splash.updateSolarLighting(new THREE.Color('#ffc478'), 0.72);
  splash.applyPalette(DIORAMA_PALETTE_THEMES.dusk);
  splash.mesh.geometry.dispose();
  splash.material.dispose();

  // 4. Cozy Aquatic Catalog geometry builders & vertex-color fidelity
  const countColorMatch = (
    geo: THREE.BufferGeometry,
    pred: (r: number, g: number, b: number) => boolean
  ): number => {
    const col = geo.getAttribute('color') as THREE.BufferAttribute;
    let hits = 0;
    for (let i = 0; i < col.count; i += 1) {
      if (pred(col.getX(i), col.getY(i), col.getZ(i))) hits += 1;
    }
    return hits;
  };

  const pebbles = buildSubmergedRiverPebbleCluster(101);
  assert.ok(pebbles.getAttribute('position').count >= 60);
  assert.ok(pebbles.getAttribute('color'));
  pebbles.dispose();

  const stones = buildRiverStoneClusterGeometry(202);
  assert.ok(stones.getAttribute('position').count >= 90);
  assert.ok(stones.getAttribute('color'));
  stones.dispose();

  const cattails = buildCattailReedClusterGeometry(303);
  const brownSpikeVerts = countColorMatch(
    cattails,
    (r, g, b) => r > 0.12 && r > g * 1.4 && g > b * 1.1 && r < 0.45
  );
  assert.ok(
    brownSpikeVerts >= 24,
    `Cattail reed cluster must include dark-brown cattail spikes (got ${brownSpikeVerts})`
  );
  cattails.dispose();

  const lotusPad = buildLilyPadWithLotusGeometry(true, 404);
  const pinkPetalVerts = countColorMatch(
    lotusPad,
    (r, g, b) => r > 0.65 && b > 0.45 && r > g * 1.15
  );
  assert.ok(
    pinkPetalVerts >= 30,
    `Lotus lily pad must include pink lotus blossom vertices (got ${pinkPetalVerts})`
  );
  lotusPad.dispose();

  const pierBoat = buildRemansoPierAccentsAndBoatParts({
    pierMinX: 7.4,
    pierMaxX: 9.8,
    pierMinZ: 10.6,
    pierMaxZ: 13.8,
    pierDeckY: 0.48,
    waterY: 0.08,
  });
  const warmLanternVerts = countColorMatch(
    pierBoat.staticPierProps,
    (r, g, b) => r > 0.8 && g > 0.48 && b < 0.35
  );
  assert.ok(
    warmLanternVerts >= 12,
    `Remanso pier crane must include warm matte amber lantern pane vertices (got ${warmLanternVerts})`
  );
  const coastalBlueHullVerts = countColorMatch(
    pierBoat.floatingBoat,
    (r, _g, b) => b > 0.35 && b > r * 1.6
  );
  assert.ok(
    coastalBlueHullVerts >= 12,
    `Remanso moored rowboat must include coastal-blue trim hull vertices (got ${coastalBlueHullVerts})`
  );
  // Verify outer coastal-blue hull normals strictly face outward (never backface-culled/inside-out!)
  pierBoat.floatingBoat.computeBoundingBox();
  const boatCenter = new THREE.Vector3();
  pierBoat.floatingBoat.boundingBox?.getCenter(boatCenter);
  const bPos = pierBoat.floatingBoat.getAttribute('position') as THREE.BufferAttribute;
  const bNorm = pierBoat.floatingBoat.getAttribute('normal') as THREE.BufferAttribute;
  const bCol = pierBoat.floatingBoat.getAttribute('color') as THREE.BufferAttribute;
  let outwardBlueVerts = 0;
  let totalBlueChecked = 0;
  for (let i = 0; i < bPos.count; i += 1) {
    if (bCol.getZ(i) > 0.35 && bCol.getZ(i) > bCol.getX(i) * 1.6) {
      totalBlueChecked += 1;
      const radialX = bPos.getX(i) - boatCenter.x;
      const radialZ = bPos.getZ(i) - boatCenter.z;
      const dotXZ = radialX * bNorm.getX(i) + radialZ * bNorm.getZ(i);
      if (dotXZ > 0) outwardBlueVerts += 1;
    }
  }
  assert.ok(
    totalBlueChecked >= 24 && outwardBlueVerts === totalBlueChecked,
    `All outer coastal-blue rowboat hull vertices must face outward (got ${outwardBlueVerts}/${totalBlueChecked})`
  );
  pierBoat.staticPierProps.dispose();
  pierBoat.floatingBoat.dispose();
});

test('Cozy Water System deploys across Aldea Brisa, Sendero Cristales, and Generated Worlds within < 150 DC, strict matte PBR, zero PointLights, and zero leaks', () => {
  const countPointLights = (root: THREE.Object3D): number => {
    let lights = 0;
    root.traverse((obj) => {
      if (obj instanceof THREE.PointLight) lights += 1;
    });
    return lights;
  };

  // 1. Aldea Brisa: Cozy water + translucent waterfall mist + aquatic ecosystem + Remanso pier lantern & boat
  {
    const assetManager = new ProceduralAssetManager();
    const scopeId = 'cozy-water-aldea';
    const aldea = buildZone('aldea_brisa_plaza', assetManager, scopeId);
    const river = aldea.root.getObjectByName('RioBrisaWaterRibbon') as
      THREE.Mesh | undefined;
    const mist = aldea.root.getObjectByName('RioBrisaWaterfallMist') as
      THREE.Mesh | undefined;
    const eco = aldea.root.getObjectByName('AldeaBrisaAquaticEcosystem') as
      THREE.Mesh | undefined;

    assert.ok(
      river?.isMesh &&
        river.material instanceof THREE.ShaderMaterial &&
        river.material.fragmentShader.includes('voronoiCaustic'),
      'Aldea Brisa must use unified Cozy Voronoi water shader on RioBrisaWaterRibbon'
    );
    assert.ok(
      mist?.isMesh &&
        !(mist instanceof THREE.InstancedMesh) &&
        mist.material instanceof THREE.ShaderMaterial &&
        mist.material.transparent,
      'Aldea Brisa must mount translucent RioBrisaWaterfallMist'
    );
    assert.ok(eco?.isMesh, 'Aldea Brisa must mount AldeaBrisaAquaticEcosystem');
    const summary = eco.userData.cozyAquaticSummary as CozyAquaticEcosystemSummary;
    assert.ok(summary.pebbleClusterCount >= 18);
    assert.ok(summary.cattailClusterCount >= 30);
    assert.ok(summary.lilyPadCount >= 10);
    assert.ok(summary.lotusFlowerCount >= 4);
    assert.equal(summary.hasPierAccentsAndBoat, true);

    assert.equal(countPointLights(aldea.root), 0, 'Aldea Brisa must use 0 PointLights');
    assert.ok(countActiveMeshDrawCalls(aldea.root) < 150);
    assertStrictMatteTree(aldea.root, 'cozy_water_aldea');

    aldea.update(0.016, 1.5, false);
    const tBeforeReduced = (river.material.uniforms.uTime as { value: number }).value;
    aldea.update(0.016, 4.0, true);
    assert.equal(
      (river.material.uniforms.uTime as { value: number }).value,
      tBeforeReduced,
      'Reduced motion must freeze Aldea Brisa water shader'
    );
    aldea.applyPalette(DIORAMA_PALETTE_THEMES.dusk);
    aldea.dispose();
    disposeObject3DTree(aldea.root);
    assetManager.disposeScope(scopeId);
    assert.equal(assetManager.getScopeStats().activeScopeCount, 0);
    assetManager.disposeAll();
  }

  // 2. Sendero de los Cristales: Cozy crystal stream + translucent SE waterfall splash + aquatic ecosystem
  {
    const assetManager = new ProceduralAssetManager();
    const scopeId = 'cozy-water-sendero';
    const sendero = buildZone('sendero_cristales', assetManager, scopeId);
    const stream = sendero.root.getObjectByName('BosqueStreamRibbon') as
      THREE.Mesh | undefined;
    const splash = sendero.root.getObjectByName('BosqueWaterfallMist') as
      THREE.Mesh | undefined;
    const eco = sendero.root.getObjectByName('SenderoAquaticEcosystem') as
      THREE.Mesh | undefined;

    assert.ok(
      stream?.isMesh &&
        stream.material instanceof THREE.ShaderMaterial &&
        stream.geometry.getAttribute('aWaterDepth') &&
        stream.material.fragmentShader.includes('voronoiCaustic'),
      'Sendero de los Cristales must use unified Cozy water shader with aWaterDepth'
    );
    assert.ok(
      splash?.isMesh &&
        !(splash instanceof THREE.InstancedMesh) &&
        splash.material instanceof THREE.ShaderMaterial &&
        splash.material.transparent,
      'Sendero SE waterfall must use translucent Cozy waterfall splash instead of InstancedMesh'
    );
    assert.ok(eco?.isMesh, 'Sendero must mount SenderoAquaticEcosystem');
    const summary = eco.userData.cozyAquaticSummary as CozyAquaticEcosystemSummary;
    assert.ok(summary.pebbleClusterCount >= 12);
    assert.ok(summary.riverStoneCount >= 8);
    assert.ok(summary.cattailClusterCount >= 12);
    assert.ok(summary.lilyPadCount >= 6);
    assert.ok(summary.lotusFlowerCount >= 2);

    assert.equal(countPointLights(sendero.root), 0);
    assert.ok(countActiveMeshDrawCalls(sendero.root) < 150);
    assertStrictMatteTree(sendero.root, 'cozy_water_sendero');

    sendero.update(0.016, 2.0, false);
    sendero.updateSolarLighting?.(
      new THREE.Vector3(-0.6, 0.35, 0.6).normalize(),
      new THREE.Color('#ffbe74'),
      new THREE.Color('#f0c28e'),
      new THREE.Color('#d2a27c'),
      0.8
    );
    sendero.applyPalette(DIORAMA_PALETTE_THEMES.frost);
    sendero.dispose();
    disposeObject3DTree(sendero.root);
    assetManager.disposeScope(scopeId);
    assert.equal(assetManager.getScopeStats().activeScopeCount, 0);
    assetManager.disposeAll();
  }

  // 3. Generated Worlds: Cozy river ribbons + translucent waterfall splash + aquatic ecosystem
  for (const biome of ['breeze_plaza', 'vector_peaks'] as const) {
    const assetManager = new ProceduralAssetManager();
    const scopeId = `cozy-water-gen-${biome}`;
    const baseBlueprint = getDefaultTerritoryBlueprint('aldea_brisa_plaza');
    const blueprint = {
      ...baseBlueprint,
      biome,
      seed: biome === 'breeze_plaza' ? 771 : 772,
      river: {
        mode: 'twin_forks' as const,
        width: 2.8,
        bridges: 2,
        waterfall: true,
      },
    };
    const zone = buildGeneratedWorldZone({
      zoneId: 'aldea_brisa_plaza',
      blueprint,
      ctx: {
        assetManager,
        scopeId,
        theme: DIORAMA_PALETTE_THEMES.adventure,
        quality: 'high',
        isSoftwareWebGL: false,
      },
    });
    const river = zone.root.getObjectByName('GeneratedCozyWaterRibbon') as
      THREE.Mesh | undefined;
    const splash = zone.root.getObjectByName('GeneratedWaterfallSplash') as
      THREE.Mesh | undefined;
    const eco = zone.root.getObjectByName('GeneratedAquaticEcosystem') as
      THREE.Mesh | undefined;

    assert.ok(
      river?.isMesh &&
        river.material instanceof THREE.ShaderMaterial &&
        river.geometry.getAttribute('aWaterDepth') &&
        river.material.fragmentShader.includes('voronoiCaustic'),
      `Generated world (${biome}) must render GeneratedCozyWaterRibbon with Voronoi shader & depth`
    );
    assert.ok(
      splash?.isMesh &&
        !(splash instanceof THREE.InstancedMesh) &&
        splash.material instanceof THREE.ShaderMaterial &&
        splash.material.transparent,
      `Generated world (${biome}) must render translucent GeneratedWaterfallSplash`
    );
    assert.ok(
      eco?.isMesh,
      `Generated world (${biome}) must mount GeneratedAquaticEcosystem`
    );
    const summary = eco.userData.cozyAquaticSummary as CozyAquaticEcosystemSummary;
    assert.ok(summary.pebbleClusterCount >= 4);
    assert.ok(summary.riverStoneCount >= 4);
    assert.ok(summary.cattailClusterCount >= 4);

    assert.equal(countPointLights(zone.root), 0);
    const dc = countActiveMeshDrawCalls(zone.root);
    assert.ok(
      dc > 0 && dc < 150,
      `Generated world (${biome}) with Cozy water must stay < 150 DC (got ${dc})`
    );
    assertStrictMatteTree(zone.root, `cozy_water_gen_${biome}`);

    zone.update(0.016, 1.4, false);
    zone.updateSolarLighting?.(
      new THREE.Vector3(-0.75, 0.25, 0.55).normalize(),
      new THREE.Color('#ffba66'),
      new THREE.Color('#f2bc86'),
      new THREE.Color('#cf9874'),
      0.88
    );
    zone.applyPalette(DIORAMA_PALETTE_THEMES.dusk);
    zone.dispose();
    disposeObject3DTree(zone.root);
    assetManager.disposeScope(scopeId);
    assert.equal(assetManager.getScopeStats().activeScopeCount, 0);
    assetManager.disposeAll();
  }
});

test('Mito rig articulates ankle pitch dynamically during walking, resets cleanly on reducedMotion, and renders solid pattern cleanly', () => {
  const solidRig = createMitoRig({
    ...CANONICAL_MITO_APPEARANCE,
    outfitPattern: 'solid',
    materialFinish: 'matte-cloth',
    footwear: 'workshop-greaves',
  });

  // Solid + matte-cloth should not bind a fabric pattern map onto outfit meshes
  let outfitHasPatternMap = false;
  solidRig.outfitSlot.traverse((node) => {
    if (node instanceof THREE.Mesh) {
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      for (const mat of mats) {
        if (mat instanceof THREE.MeshStandardMaterial && mat.map !== null) {
          outfitHasPatternMap = true;
        }
      }
    }
  });
  assert.equal(
    outfitHasPatternMap,
    false,
    'outfitPattern "solid" with matte-cloth must not apply a fabric pattern map'
  );

  // Sample several phases of a walk cycle and confirm dynamic ankle articulation
  let minAnkleX = Number.POSITIVE_INFINITY;
  let maxAnkleX = Number.NEGATIVE_INFINITY;
  for (let step = 0; step < 36; step += 1) {
    solidRig.animate(step * 0.04, false, 1, 0.04, false, 0);
    minAnkleX = Math.min(minAnkleX, solidRig.footwearSlot.rotation.x);
    maxAnkleX = Math.max(maxAnkleX, solidRig.footwearSlot.rotation.x);
  }
  assert.ok(
    maxAnkleX - minAnkleX > 0.2,
    `Expected dynamic ankle articulation during walking (got range ${minAnkleX.toFixed(3)}..${maxAnkleX.toFixed(3)})`
  );

  // reducedMotion must reset footSlot rotation cleanly to 0
  solidRig.animate(2.0, true, 1, 0.016, false, 0);
  assert.equal(solidRig.footwearSlot.rotation.x, 0);
  assert.equal(solidRig.footwearSlot.rotation.y, 0);
  assert.equal(solidRig.footwearSlot.rotation.z, 0);

  assertStrictMatteTree(solidRig.root, 'mito_solid_ankle_gait');
  solidRig.dispose();
});
