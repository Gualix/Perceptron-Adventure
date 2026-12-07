import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CANONICAL_MITO_APPEARANCE } from '../content/avatarCatalog';
import { ALPHA_ZONE_IDS, type WorldZoneId } from '../core/worldManifest';
import { ProceduralAssetManager } from './assetManager';
import { DIORAMA_PALETTE_THEMES } from './dioramaProps';
import { createMitoRig } from './mitoRigBuilder';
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
