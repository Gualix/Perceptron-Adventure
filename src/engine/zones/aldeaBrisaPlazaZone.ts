import * as THREE from 'three';
import { QUALITY_PRESETS, type RenderQualityPreset } from '../../core/engineBenchmark';
import {
  buildCompositeCottageLod,
  buildCompositeWindmillLod,
  buildHighAltitudeClouds,
  buildProceduralRootBeacon,
  buildTerracedIsland,
  type DioramaPaletteTheme,
} from '../dioramaProps';
import type { WorldZoneInstance, ZoneBuildContext } from './types';

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function smoothstep01(value: number): number {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

/**
 * Zone 2 (Alpha P3): Plaza y Molino — Aldea Brisa.
 * Features the terraced floating island, Red Raíz beacon, elevated Windmill terrace,
 * 3 well-spaced LOD cottages (clear of the pond), walkable arched timber footbridge
 * to the East Satellite Islet lookout cairn, clean perimeter trees/rocks, and
 * high-altitude sky clouds.
 */
export function buildAldeaBrisaPlazaZone(ctx: ZoneBuildContext): WorldZoneInstance {
  const root = new THREE.Group();
  root.name = 'zone:aldea_brisa_plaza';

  const { assetManager, scopeId, theme, quality } = ctx;
  const preset = QUALITY_PRESETS[quality];

  // 1. Terraced floating island + pond + waterfall + East Satellite Islet + arched footbridge
  const islandHandle = buildTerracedIsland(theme);
  const resolvedIsland = assetManager.resolveSlot(
    'diorama.island',
    () => islandHandle.group,
    { scopeId }
  );
  root.add(resolvedIsland.object);

  const grassCushions: readonly [number, number, number, number, number][] = [
    [-6.2, -4.2, 6.4, 5.5, 0.72],
    [6.8, -3.5, 5.6, 4.9, 0.68],
    [-5.4, 5.4, 6.1, 5.2, 0.74],
    [5.6, 5.2, 5.2, 4.5, 0.66],
    // Elevated upper terrace hill for the Windmill
    [-7.5, -5.4, 4.4, 3.9, 1.43],
  ];

  const computeGroundHeight = (x: number, z: number): number => {
    // Arched wooden bridge linking main island (x=14.1) to East Satellite Islet (x=20.3)
    if (x >= 13.8 && x <= 20.6 && Math.abs(z - -1.6) <= 1.25) {
      const t = Math.max(-0.5, Math.min(0.5, (x - 17.2) / 6.0));
      return Number((0.28 + 0.07 + Math.cos(t * Math.PI) * 0.85).toFixed(3));
    }
    // East Satellite Islet grass top
    if (Math.hypot(x - 22.2, z - -1.6) <= 4.7) {
      return 0.28;
    }

    let y = islandHandle.mainTopY;
    for (const [cx, cz, rx, rz, topY] of grassCushions) {
      const dist = Math.hypot((x - cx) / rx, (z - cz) / rz);
      if (dist < 1.06) {
        const blend = smoothstep01((1.06 - dist) / 0.24);
        const cushionY = islandHandle.mainTopY + (topY - islandHandle.mainTopY) * blend;
        y = Math.max(y, cushionY);
      }
    }
    return Number(y.toFixed(3));
  };

  // 2. Red Raíz Beacon at plaza center
  const beaconResolved = assetManager.resolveSlot(
    'diorama.beacon',
    () => buildProceduralRootBeacon(),
    { scopeId }
  );
  const beaconObj = beaconResolved.object;
  beaconObj.position.set(0, computeGroundHeight(0, 0.4), 0.4);
  root.add(beaconObj);

  // 3. Windmill seated squarely atop its NW elevated terrace hill (-7.5, -5.4)
  const windmillBuild = buildCompositeWindmillLod(
    preset.lodMediumDistance,
    preset.lodLowDistance
  );
  const windmillResolved = assetManager.resolveSlot(
    'diorama.windmill',
    () => windmillBuild.lod,
    { scopeId }
  );
  windmillResolved.object.position.set(
    -7.5,
    computeGroundHeight(-7.5, -5.4) - 0.04,
    -5.4
  );
  windmillResolved.object.rotation.y = 0.62;
  root.add(windmillResolved.object);

  // 4. Composite Aldea Brisa cottages — every cottage grounded flush & clear of the pond
  const cottageSpecs: readonly {
    readonly x: number;
    readonly z: number;
    readonly rotY: number;
    readonly roofHex: string;
    readonly wallHex: string;
    readonly shutterHex: string;
    readonly scale: number;
  }[] = [
    {
      // Mito's House ("Casa de las Ventanas Verdes")
      x: -6.2,
      z: 4.5,
      rotY: 0.72,
      roofHex: theme.roofPrimary,
      wallHex: '#f1e7d2',
      shutterHex: theme.roofSecondary,
      scale: 0.96,
    },
    {
      // North-east workshop cottage
      x: 6.4,
      z: -4.2,
      rotY: -0.95,
      roofHex: theme.roofSecondary,
      wallHex: '#ebe0c9',
      shutterHex: theme.roofPrimary,
      scale: 0.9,
    },
    {
      // South terrace cottage (moved cleanly out of the koi pond!)
      x: -1.0,
      z: 9.6,
      rotY: Math.PI,
      roofHex: theme.roofPrimary,
      wallHex: '#efe5d0',
      shutterHex: '#2f6d5a',
      scale: 0.88,
    },
  ];

  const cottageResults = cottageSpecs.map((spec) => {
    const built = buildCompositeCottageLod({
      roofHex: spec.roofHex,
      wallHex: spec.wallHex,
      shutterHex: spec.shutterHex,
      scale: spec.scale,
      lodMediumDist: preset.lodMediumDistance,
      lodLowDist: preset.lodLowDistance,
    });
    const resolved = assetManager.resolveSlot('diorama.cottage', () => built.lod, {
      scopeId,
    });
    resolved.object.position.set(
      spec.x,
      computeGroundHeight(spec.x, spec.z) - 0.02,
      spec.z
    );
    resolved.object.rotation.y = spec.rotY;
    root.add(resolved.object);
    return built;
  });

  // 5. East Satellite Islet Wind Cairn Lookout Landmark (23.4, -1.6)
  const cairnGroup = new THREE.Group();
  cairnGroup.name = 'EastIsletWindCairn';
  cairnGroup.position.set(23.4, computeGroundHeight(23.4, -1.6), -1.6);

  const cairnStoneMat = new THREE.MeshStandardMaterial({
    color: '#737f8c',
    roughness: 0.9,
    metalness: 0.04,
    flatShading: true,
  });
  const cairnBrassMat = new THREE.MeshStandardMaterial({
    color: '#d4b262',
    roughness: 0.78,
    metalness: 0.12,
    flatShading: true,
  });
  const cairnCrystalMat = new THREE.MeshStandardMaterial({
    color: '#4ab5aa',
    roughness: 0.8,
    metalness: 0.06,
    flatShading: true,
  });

  const cairnBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.78, 0.34, 7),
    cairnStoneMat
  );
  cairnBase.position.y = 0.17;
  cairnBase.castShadow = true;
  cairnBase.receiveShadow = true;
  const cairnMid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.56, 0.42, 7),
    cairnStoneMat
  );
  cairnMid.position.y = 0.55;
  cairnMid.castShadow = true;
  const cairnTop = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.28, 0),
    cairnStoneMat
  );
  cairnTop.position.y = 0.94;
  const cairnPost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.06, 0.95, 6),
    cairnBrassMat
  );
  cairnPost.position.y = 1.48;
  const cairnCrystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.22, 0),
    cairnCrystalMat
  );
  cairnCrystal.scale.set(0.75, 1.45, 0.75);
  cairnCrystal.position.y = 2.08;
  cairnGroup.add(cairnBase, cairnMid, cairnTop, cairnPost, cairnCrystal);
  assetManager.trackInScope(scopeId, cairnGroup);
  root.add(cairnGroup);

  // 6. Instanced pine trees & rocks with strict obstacle/pathway/bridge exclusion zones
  const isClearForProp = (x: number, z: number, extraPad: number): boolean => {
    const keepOutCircles: readonly [number, number, number][] = [
      [0, 0.4, 3.8], // central beacon & stone apron
      [-7.5, -5.4, 3.7], // windmill
      [-4.3, -3.2, 2.2], // windmill stepping stairs
      [-6.2, 4.5, 3.4], // Mito's cottage
      [6.4, -4.2, 3.3], // NE workshop cottage
      [-1.0, 9.6, 3.3], // south terrace cottage
      [5.4, 4.9, 4.2], // koi pond
      [-3.6, 6.1, 2.8], // Casa portal
      [6.4, -8.4, 3.0], // Sendero portal
      [0, 2.5, 2.2], // beacon inspect pad
      [22.0, -1.6, 2.2], // islet lookout inspect pad
      [23.4, -1.6, 1.8], // islet wind cairn
    ];
    for (const [cx, cz, r] of keepOutCircles) {
      if (Math.hypot(x - cx, z - cz) < r + extraPad) {
        return false;
      }
    }
    // Keep arched bridge corridor & landing clear
    if (x > 10.5 && x < 21.5 && z > -4.3 && z < 1.2) {
      return false;
    }
    // Keep central village sandy walkways clear
    if (Math.abs(x) < 2.2 && z > -4.0 && z < 7.0) {
      return false;
    }
    return true;
  };

  const rand = seededRandom(20261206);
  const maxTrees = QUALITY_PRESETS.high.treeInstances;
  const maxRocks = QUALITY_PRESETS.high.rockInstances;

  const trunkGeo = new THREE.CylinderGeometry(0.14, 0.22, 1.15, 6);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: '#6e492c',
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
  });
  const canopyGeo = new THREE.ConeGeometry(0.95, 2.35, 6);
  const canopyMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.84,
    metalness: 0.02,
    flatShading: true,
  });
  const rockGeo = new THREE.DodecahedronGeometry(0.55, 0);
  const rockMat = new THREE.MeshStandardMaterial({
    color: '#889099',
    roughness: 0.92,
    metalness: 0.04,
    flatShading: true,
  });

  const treeTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, maxTrees);
  const treeCanopies = new THREE.InstancedMesh(canopyGeo, canopyMat, maxTrees);
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, maxRocks);
  treeTrunks.castShadow = true;
  treeCanopies.castShadow = true;
  treeCanopies.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  // Reserve 3 scenic trees along the outer rim of the East Satellite Islet
  const isletTreeAnchors: readonly [number, number, number][] = [
    [22.4, -5.0, 0.92],
    [25.2, -3.5, 0.86],
    [23.8, 1.8, 0.94],
  ];

  for (let i = 0; i < maxTrees; i += 1) {
    let x = 0;
    let z = 0;
    let s = 0.85 + rand() * 0.3;

    if (i < isletTreeAnchors.length) {
      [x, z, s] = isletTreeAnchors[i];
    } else {
      let placed = false;
      for (let attempt = 0; attempt < 24; attempt += 1) {
        const angle = (i / maxTrees) * Math.PI * 2 + rand() * 0.85;
        const radius = 10.6 + rand() * 3.8;
        const cx = Math.cos(angle) * radius;
        const cz = Math.sin(angle) * radius;
        if (isClearForProp(cx, cz, 0.8)) {
          x = cx;
          z = cz;
          placed = true;
          break;
        }
      }
      if (!placed) {
        const fallbackAngle = (i / maxTrees) * Math.PI * 2;
        x = Math.cos(fallbackAngle) * 14.1;
        z = Math.sin(fallbackAngle) * 13.0;
      }
    }

    const y = computeGroundHeight(x, z);
    dummy.position.set(x, y + 0.55 * s, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    treeTrunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, y + 1.85 * s, z);
    dummy.updateMatrix();
    treeCanopies.setMatrixAt(i, dummy.matrix);
    tint.set(theme.foliageTints[i % theme.foliageTints.length]);
    treeCanopies.setColorAt(i, tint);
  }
  treeTrunks.instanceMatrix.needsUpdate = true;
  treeCanopies.instanceMatrix.needsUpdate = true;
  if (treeCanopies.instanceColor) {
    treeCanopies.instanceColor.needsUpdate = true;
  }

  for (let i = 0; i < maxRocks; i += 1) {
    let x = 0;
    let z = 0;
    let placed = false;
    for (let attempt = 0; attempt < 24; attempt += 1) {
      const angle = rand() * Math.PI * 2;
      const radius = 10.4 + rand() * 4.2;
      const cx = Math.cos(angle) * radius;
      const cz = Math.sin(angle) * radius;
      if (isClearForProp(cx, cz, 0.5)) {
        x = cx;
        z = cz;
        placed = true;
        break;
      }
    }
    if (!placed) {
      const a = (i / maxRocks) * Math.PI * 2;
      x = Math.cos(a) * 14.3;
      z = Math.sin(a) * 13.2;
    }
    const y = computeGroundHeight(x, z);
    const s = 0.6 + rand() * 0.5;
    dummy.position.set(x, y + 0.16 * s, z);
    dummy.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4);
    dummy.scale.set(s * 1.2, s * 0.72, s);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
  rocks.instanceMatrix.needsUpdate = true;

  // 7. High-altitude 3D matte sky clouds (y in [21, 29], far outside terrain)
  const skyClouds = buildHighAltitudeClouds(theme, 4041);
  assetManager.trackInScope(scopeId, skyClouds.group);
  root.add(skyClouds.group);

  const applyInstanceCounts = (q: RenderQualityPreset) => {
    const cfg = QUALITY_PRESETS[q];
    treeTrunks.count = Math.min(maxTrees, cfg.treeInstances);
    treeCanopies.count = Math.min(maxTrees, cfg.treeInstances);
    rocks.count = Math.min(maxRocks, cfg.rockInstances);
    treeTrunks.computeBoundingSphere();
    treeCanopies.computeBoundingSphere();
    rocks.computeBoundingSphere();
  };
  applyInstanceCounts(quality);

  assetManager.trackInScope(scopeId, treeTrunks);
  assetManager.trackInScope(scopeId, treeCanopies);
  assetManager.trackInScope(scopeId, rocks);
  root.add(treeTrunks, treeCanopies, rocks);

  return {
    zoneId: 'aldea_brisa_plaza',
    root,
    groundHeightAt: computeGroundHeight,
    update(dt: number, elapsed: number, reducedMotion: boolean): void {
      if (reducedMotion) {
        return;
      }
      windmillBuild.rotorHub.rotation.z -= dt * 0.68;
      beaconObj.rotation.y = elapsed * 0.25;
      cairnCrystal.rotation.y = elapsed * 0.9;
      cairnCrystal.position.y = 2.08 + Math.sin(elapsed * 2.1) * 0.08;

      // Chimney smoke puffs rise strictly ABOVE the chimney rim (3.78 -> 5.28) with scale fade
      const allSmoke = cottageResults.flatMap((c) => c.smokePuffs);
      for (let i = 0; i < allSmoke.length; i += 1) {
        const puff = allSmoke[i];
        const phase = ((elapsed * 0.42 + (puff.userData.phase as number)) % 1 + 1) % 1;
        puff.position.y = 3.78 + phase * 1.5;
        puff.position.x = 0.85 + Math.sin(elapsed * 1.1 + i) * 0.08 + phase * 0.22;
        const puffScale = Math.sin(phase * Math.PI) * 1.05 + 0.18;
        puff.scale.setScalar(puffScale);
      }

      // Waterfall mist puffs glide smoothly down the cascade face
      for (let i = 0; i < islandHandle.waterfallPuffs.length; i += 1) {
        const puff = islandHandle.waterfallPuffs[i];
        const phase = ((elapsed * 0.48 + (puff.userData.phase as number)) % 1 + 1) % 1;
        puff.position.y = -0.6 - phase * 6.2;
        puff.position.x =
          (puff.userData.baseX as number) + Math.sin(elapsed * 2.2 + i) * 0.1;
        const mistScale = 0.35 + Math.sin(phase * Math.PI) * 0.85;
        puff.scale.setScalar(mistScale);
      }

      // Subtle pond ripple pulse
      const ripplePhase = (elapsed * 0.35) % 1;
      islandHandle.rippleRing.scale.setScalar(0.85 + ripplePhase * 1.35);

      skyClouds.update(dt, elapsed, reducedMotion);
    },
    applyPalette(nextTheme: DioramaPaletteTheme): void {
      islandHandle.grassPrimaryMat.color.set(nextTheme.grassPrimary);
      islandHandle.grassSecondaryMat.color.set(nextTheme.grassSecondary);
      islandHandle.sandPathMat.color.set(nextTheme.sandPath);
      islandHandle.waterMat.color.set(nextTheme.waterColor);
      islandHandle.pondGlowMat.color.set(nextTheme.waterGlow);
      islandHandle.strataMaterials.forEach((mat, idx) => {
        mat.color.set(nextTheme.strataColors[idx % nextTheme.strataColors.length]);
      });
      cottageResults.forEach((c, idx) => {
        c.roofMat.color.set(
          idx % 2 === 0 ? nextTheme.roofPrimary : nextTheme.roofSecondary
        );
      });
      for (let i = 0; i < maxTrees; i += 1) {
        tint.set(nextTheme.foliageTints[i % nextTheme.foliageTints.length]);
        treeCanopies.setColorAt(i, tint);
      }
      if (treeCanopies.instanceColor) {
        treeCanopies.instanceColor.needsUpdate = true;
      }
      skyClouds.applyPalette(nextTheme);
    },
    applyQuality(nextQuality: RenderQualityPreset): void {
      applyInstanceCounts(nextQuality);
    },
    getInstanceCount(): number {
      return treeTrunks.count + treeCanopies.count + rocks.count;
    },
    dispose(): void {
      // Scoped resources disposed cleanly by WorldSceneManager
    },
  };
}
