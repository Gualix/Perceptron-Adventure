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
  isOnAldeaPath,
  isValidAldeaGrassPatchSpot,
  sampleAldeaBrisaBedHeight,
} from '../core/aldeaTerrainMath';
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
import { buildHighAltitudeClouds, DIORAMA_PALETTE_THEMES } from './dioramaProps';
import {
  createFacetedGrassPatchArchetype,
  generateAldeaFacetedGrassPatches,
} from './facetedGrassPatchGenerator';
import {
  createFlagstoneSegmentArchetype,
  generateProceduralFlagstonePaths,
} from './flagstonePathGenerator';
import { createFootstepParticleSystem } from './footstepParticleSystem';
import { createWeatherParticleSystem } from './weatherParticleSystem';
import {
  createContouredHeadbandRingGeometry,
  createFacetedWedgeGeometry,
  createMitoRig,
} from './mitoRigBuilder';
import { createProceduralFabricTexture } from './proceduralFabricTextures';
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
      assert.equal(tex.image.width, 64);
      assert.equal(tex.image.height, 64);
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

  const reedsMesh = zone.root.getObjectByName('AldeaBrisaRiverReeds') as
    THREE.InstancedMesh | undefined;
  assert.ok(
    reedsMesh instanceof THREE.InstancedMesh && reedsMesh.count >= 25,
    `Expected >= 25 instanced riverside reed clusters (got ${reedsMesh?.count ?? 0})`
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
  assert.equal(
    groundMesh.geometry.index,
    null,
    'Faceted Low Poly grass must be non-indexed so every triangle holds a crisp flat face color'
  );
  const colAttr = groundMesh.geometry.getAttribute('color') as THREE.BufferAttribute;
  assert.ok(
    colAttr && colAttr.count >= 6000,
    'Terrain must contain triangulated per-face colors'
  );

  // Verify uniform flat color across the 3 vertices of each sampled triangle, AND tonal diversity across triangles
  const uniqueGreens = new Set<string>();
  const sampleTriCount = Math.min(300, Math.floor(colAttr.count / 3));
  for (let t = 0; t < sampleTriCount; t += 1) {
    const v0 = t * 3;
    const v1 = v0 + 1;
    const v2 = v0 + 2;
    assert.equal(
      colAttr.getX(v0),
      colAttr.getX(v1),
      'Triangle vertices must share flat R color'
    );
    assert.equal(
      colAttr.getY(v0),
      colAttr.getY(v2),
      'Triangle vertices must share flat G color'
    );
    uniqueGreens.add(
      `${Math.round(colAttr.getX(v0) * 100)}_${Math.round(colAttr.getY(v0) * 100)}`
    );
  }
  assert.ok(
    uniqueGreens.size >= 15,
    `Faceted grass must exhibit rich per-triangle tonal diversity (got ${uniqueGreens.size} tones)`
  );

  // Palette switching updates terrain triangle colors dynamically (adventure -> frost)
  const advG = colAttr.getY(300);
  const advB = colAttr.getZ(300);
  plaza.applyPalette(DIORAMA_PALETTE_THEMES.frost);
  const frostG = colAttr.getY(300);
  const frostB = colAttr.getZ(300);
  assert.ok(
    Math.abs(frostG - advG) > 0.01 || Math.abs(frostB - advB) > 0.01,
    'Switching palette to frost must recolor faceted meadow triangles'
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
    assert.equal(
      arch.geometry.index,
      null,
      `Grass patch archetype ${v} must be non-indexed for crisp per-triangle flat colors`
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
      maxY >= 0.08 && maxY <= 0.2,
      `Archetype ${v} height must remain subtle & walkable (maxY=${maxY.toFixed(3)})`
    );

    // Verify each triangle shares one flat color across its 3 vertices & multiple tones exist
    const tones = new Set<string>();
    for (let t = 0; t < arch.triCount; t += 1) {
      const i0 = t * 3;
      assert.equal(col.getX(i0), col.getX(i0 + 1));
      assert.equal(col.getY(i0), col.getY(i0 + 2));
      tones.add(`${Math.round(col.getX(i0) * 100)}_${Math.round(col.getY(i0) * 100)}`);
    }
    assert.ok(
      tones.size >= 8,
      `Archetype ${v} must exhibit medium-contrast per-triangle diversity (got ${tones.size})`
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
