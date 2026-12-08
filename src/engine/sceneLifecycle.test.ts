import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CANONICAL_MITO_APPEARANCE, SKIN_TONE_OPTIONS } from '../content/avatarCatalog';
import {
  ALDEA_BRISA_NARRATIVE_CATALOG,
  getNpcsForZone,
} from '../content/narrativeCatalog';
import { ALPHA_ZONE_IDS, type WorldZoneId } from '../core/worldManifest';
import { ProceduralAssetManager } from './assetManager';
import { buildHighAltitudeClouds, DIORAMA_PALETTE_THEMES } from './dioramaProps';
import { createMitoRig } from './mitoRigBuilder';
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
              Math.abs(pos.x) < 3.0 && pos.z > -6.0 && pos.z < 11.2;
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
    parkPavers instanceof THREE.InstancedMesh && parkPavers.count === 18,
    'Plaza must include 18 instanced park stepping pavers'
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

  // reducedMotion resets active animations & facial expressions immediately
  mito.animate(4.8, true, 0, 0.016, false, 0);
  assert.equal(mito.hipsGroup.rotation.x, 0);
  assert.equal(mito.torsoGroup.rotation.z, 0);
  assert.equal(mito.neckGroup.rotation.y, 0);
  assert.equal(eyeGaze.position.x, 0);
  assert.equal(eyebrows.position.y, 0);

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
