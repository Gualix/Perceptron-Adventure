import * as THREE from 'three';
import { QUALITY_PRESETS, type RenderQualityPreset } from '../../core/engineBenchmark';
import {
  batchGroupMeshesByMaterial,
  buildHighAltitudeClouds,
  type DioramaPaletteTheme,
} from '../dioramaProps';
import { buildThemedPortal } from '../themedPortalBuilder';
import type { WorldZoneInstance, ZoneBuildContext } from './types';

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

/**
 * Zone 3 (Alpha P3): Sendero de los Cristales (trail leading toward Nimbo's clearing).
 * Features twin terraced basalt ridges connected by a wooden suspension bridge,
 * composite hexagonal resonance crystal spires, ancient relay archway, and instanced pines.
 */
export function buildSenderoCristalesZone(ctx: ZoneBuildContext): WorldZoneInstance {
  const root = new THREE.Group();
  root.name = 'zone:sendero_cristales';

  const { assetManager, scopeId, theme, quality } = ctx;

  const ridgeGrassMat = new THREE.MeshStandardMaterial({
    color: theme.grassSecondary,
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
  });
  const basaltMat = new THREE.MeshStandardMaterial({
    color: '#4e5b6b',
    roughness: 0.9,
    metalness: 0.06,
    flatShading: true,
  });
  const pathStoneMat = new THREE.MeshStandardMaterial({
    color: theme.sandPath,
    roughness: 0.92,
    metalness: 0.02,
    flatShading: true,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    color: '#714d31',
    roughness: 0.82,
    metalness: 0.04,
    flatShading: true,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: '#c4a676',
    roughness: 0.94,
    metalness: 0.0,
  });
  const relayStoneMat = new THREE.MeshStandardMaterial({
    color: '#8899ab',
    roughness: 0.88,
    metalness: 0.05,
    flatShading: true,
  });
  const cyanCrystalMat = new THREE.MeshStandardMaterial({
    color: '#4ab5aa',
    roughness: 0.8,
    metalness: 0.06,
    flatShading: true,
  });
  const amberCrystalMat = new THREE.MeshStandardMaterial({
    color: '#d4b262',
    roughness: 0.82,
    metalness: 0.08,
    flatShading: true,
  });

  // 1. Twin terraced basalt ridges + lower misty chasm floor
  const terrainGroup = new THREE.Group();
  terrainGroup.name = 'sendero_terrain';

  const southPlateau = new THREE.Mesh(
    new THREE.CylinderGeometry(7.1, 5.8, 2.2, 12),
    basaltMat
  );
  southPlateau.position.set(0, -0.7, 10.0);
  southPlateau.receiveShadow = true;
  terrainGroup.add(southPlateau);

  const southCap = new THREE.Mesh(
    new THREE.CylinderGeometry(7.2, 6.85, 0.36, 12),
    ridgeGrassMat
  );
  southCap.position.set(0, 0.46, 10.0);
  southCap.receiveShadow = true;
  terrainGroup.add(southCap);

  const northPlateau = new THREE.Mesh(
    new THREE.CylinderGeometry(8.4, 6.9, 3.4, 14),
    basaltMat
  );
  northPlateau.position.set(0, -0.1, -10.8);
  northPlateau.receiveShadow = true;
  terrainGroup.add(northPlateau);

  const northCap = new THREE.Mesh(
    new THREE.CylinderGeometry(8.5, 8.05, 0.4, 14),
    ridgeGrassMat
  );
  northCap.position.set(0, 1.64, -10.8);
  northCap.receiveShadow = true;
  terrainGroup.add(northCap);

  // Stepping stone trail pads
  const stonePadGeo = new THREE.CylinderGeometry(1.1, 1.2, 0.12, 7);
  for (const [sx, sy, sz] of [
    [0, 0.66, 12.6],
    [0.35, 0.66, 9.8],
    [-0.25, 0.66, 6.8],
    [0.15, 1.86, -4.6],
    [0, 1.86, -7.4],
    [0, 1.86, -9.8],
  ]) {
    const pad = new THREE.Mesh(stonePadGeo, pathStoneMat);
    pad.position.set(sx, sy, sz);
    pad.receiveShadow = true;
    terrainGroup.add(pad);
  }

  // 2. Wooden Suspension Bridge spanning clear chasm z=+3.1 (y=0.72) to z=-2.6 (y=1.92)
  const bridgeGroup = new THREE.Group();
  const plankCount = 13;
  const plankGeo = new THREE.BoxGeometry(2.75, 0.12, 0.36);
  for (let i = 0; i < plankCount; i += 1) {
    const t = i / (plankCount - 1);
    const z = THREE.MathUtils.lerp(3.1, -2.6, t);
    const sag = Math.sin(t * Math.PI) * -0.16;
    const y = THREE.MathUtils.lerp(0.72, 1.92, t) + sag;
    const plank = new THREE.Mesh(plankGeo, timberMat);
    plank.position.set(0, y, z);
    plank.rotation.x = 0.2;
    plank.castShadow = true;
    plank.receiveShadow = true;
    bridgeGroup.add(plank);
  }

  const bridgePostGeo = new THREE.BoxGeometry(0.24, 1.55, 0.24);
  for (const sideX of [-1.45, 1.45]) {
    const southPost = new THREE.Mesh(bridgePostGeo, timberMat);
    southPost.position.set(sideX, 1.4, 3.15);
    southPost.castShadow = true;
    bridgeGroup.add(southPost);

    const northPost = new THREE.Mesh(bridgePostGeo, timberMat);
    northPost.position.set(sideX, 2.58, -2.65);
    northPost.castShadow = true;
    bridgeGroup.add(northPost);

    const ropeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sideX, 2.06, 3.15),
      new THREE.Vector3(sideX, 1.96, 0.25),
      new THREE.Vector3(sideX, 3.22, -2.65),
    ]);
    const rope = new THREE.Mesh(
      new THREE.TubeGeometry(ropeCurve, 14, 0.045, 5, false),
      ropeMat
    );
    bridgeGroup.add(rope);
  }
  batchGroupMeshesByMaterial(bridgeGroup);
  terrainGroup.add(bridgeGroup);
  batchGroupMeshesByMaterial(terrainGroup);

  const resolvedTerrain = assetManager.resolveSlot('diorama.island', () => terrainGroup, {
    scopeId,
  });
  root.add(resolvedTerrain.object);

  // 3. Ancient Relay Archway & Composite Crystal Spires at Nimbo's Clearing
  const landmarkGroup = new THREE.Group();
  landmarkGroup.name = 'sendero_relay_arch_and_crystals';

  const pillarGeo = new THREE.BoxGeometry(0.82, 4.4, 0.82);
  const leftPillar = new THREE.Mesh(pillarGeo, relayStoneMat);
  leftPillar.position.set(-2.5, 4.0, -11.4);
  leftPillar.castShadow = true;
  landmarkGroup.add(leftPillar);

  const rightPillar = new THREE.Mesh(pillarGeo, relayStoneMat);
  rightPillar.position.set(2.5, 4.0, -11.4);
  rightPillar.castShadow = true;
  landmarkGroup.add(rightPillar);

  const archLintel = new THREE.Mesh(
    new THREE.BoxGeometry(6.3, 0.72, 1.05),
    relayStoneMat
  );
  archLintel.position.set(0, 6.25, -11.4);
  archLintel.castShadow = true;
  landmarkGroup.add(archLintel);

  const relayRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.15, 0.09, 6, 18),
    cyanCrystalMat
  );
  relayRing.position.set(0, 4.35, -11.4);
  landmarkGroup.add(relayRing);

  const floatingShards: THREE.Mesh[] = [];
  const clusterLocations: readonly [number, number, number, boolean][] = [
    [-4.8, 1.84, -8.2, true],
    [4.9, 1.84, -7.6, false],
    [-4.2, 0.64, 7.6, true],
    [4.5, 0.64, 8.8, false],
  ];

  for (const [cx, cy, cz, isCyan] of clusterLocations) {
    const cluster = new THREE.Group();
    cluster.position.set(cx, cy, cz);

    const plinth = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), basaltMat);
    plinth.scale.set(1.2, 0.52, 1.1);
    plinth.position.y = 0.25;
    cluster.add(plinth);

    const mat = isCyan ? cyanCrystalMat : amberCrystalMat;
    const spireSpecs: readonly [number, number, number, number, number][] = [
      [0, 1.25, 0, 0.42, 2.3],
      [-0.45, 0.82, 0.25, 0.28, 1.45],
      [0.42, 0.72, -0.22, 0.25, 1.25],
    ];
    spireSpecs.forEach(([sx, sy, sz, rad, h], sIdx) => {
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, rad, h, 6), mat);
      spire.position.set(sx, sy, sz);
      spire.rotation.z = sIdx === 1 ? 0.24 : sIdx === 2 ? -0.28 : 0.04;
      spire.castShadow = true;
      cluster.add(spire);
    });

    const floater = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), mat);
    floater.position.set(0, 2.85, 0);
    cluster.add(floater);
    floatingShards.push(floater);

    batchGroupMeshesByMaterial(cluster, new Set([floater]));
    landmarkGroup.add(cluster);
  }
  batchGroupMeshesByMaterial(landmarkGroup, new Set<THREE.Object3D>([relayRing]));

  const resolvedLandmarks = assetManager.resolveSlot(
    'diorama.beacon',
    () => landmarkGroup,
    { scopeId }
  );
  root.add(resolvedLandmarks.object);

  // 4. Instanced Alpine Pines & Basalt Outcrops (natural ridge perimeter)
  const rand = seededRandom(77319);
  const maxTrees = 36;
  const maxRocks = 28;
  const pineGeo = new THREE.ConeGeometry(0.85, 2.55, 6);
  const pineMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.82,
    metalness: 0.02,
    flatShading: true,
  });
  const boulderGeo = new THREE.DodecahedronGeometry(0.62, 0);

  const pines = new THREE.InstancedMesh(pineGeo, pineMat, maxTrees);
  const boulders = new THREE.InstancedMesh(boulderGeo, basaltMat, maxRocks);
  pines.castShadow = true;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  const isClearOnSendero = (x: number, z: number): boolean => {
    // Keep suspension bridge corridor, south landing, and north approach completely open
    if (Math.abs(x) < 3.4 && z > -6.4 && z < 11.6) {
      return false;
    }
    // Keep return portal, relay archway, and crystal clusters clear
    const keepOut: readonly [number, number, number][] = [
      [0, 13.4, 2.8],
      [0, -10.8, 4.0],
      [-4.8, -8.2, 2.0],
      [4.9, -7.6, 2.0],
      [-4.2, 7.6, 2.0],
      [4.5, 8.8, 2.0],
    ];
    for (const [cx, cz, r] of keepOut) {
      if (Math.hypot(x - cx, z - cz) < r) {
        return false;
      }
    }
    return true;
  };

  // Safe outer-rim angle helper guaranteed to stay off the central bridge axis (|x| >= 3.6)
  const pickSafeRimPoint = (
    onNorth: boolean,
    idx: number,
    baseR: number
  ): [number, number] => {
    const centerZ = onNorth ? -10.8 : 10.0;
    const side = idx % 2 === 0 ? -1 : 1;
    const spread = ((idx % 5) - 2) * 0.24;
    const x = side * Math.max(4.4, baseR * Math.cos(spread));
    const z = centerZ + baseR * Math.sin(spread) * 0.65;
    return [x, z];
  };

  for (let i = 0; i < maxTrees; i += 1) {
    const onNorth = i % 2 === 0;
    const centerZ = onNorth ? -10.8 : 10.0;
    let [x, z] = pickSafeRimPoint(onNorth, i, onNorth ? 7.2 : 5.8);
    for (let attempt = 0; attempt < 28; attempt += 1) {
      const angle = (i / maxTrees) * Math.PI * 2 + rand() * 1.1;
      const r = onNorth ? 6.6 + rand() * 1.4 : 5.5 + rand() * 1.3;
      const cx = Math.cos(angle) * r;
      const cz = centerZ + Math.sin(angle) * r;
      if (isClearOnSendero(cx, cz)) {
        x = cx;
        z = cz;
        break;
      }
    }
    const y = onNorth ? 1.84 : 0.64;
    const s = 0.85 + rand() * 0.3;

    dummy.position.set(x, y + 1.2 * s, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    pines.setMatrixAt(i, dummy.matrix);
    tint.set(theme.foliageTints[i % theme.foliageTints.length]);
    pines.setColorAt(i, tint);
  }
  pines.instanceMatrix.needsUpdate = true;
  pines.computeBoundingSphere();
  if (pines.instanceColor) {
    pines.instanceColor.needsUpdate = true;
  }

  for (let i = 0; i < maxRocks; i += 1) {
    const onNorth = i % 2 === 0;
    const centerZ = onNorth ? -10.8 : 10.0;
    let [x, z] = pickSafeRimPoint(onNorth, i + 1, onNorth ? 7.0 : 5.6);
    for (let attempt = 0; attempt < 28; attempt += 1) {
      const angle = rand() * Math.PI * 2;
      const r = onNorth ? 6.4 + rand() * 1.6 : 5.3 + rand() * 1.5;
      const cx = Math.cos(angle) * r;
      const cz = centerZ + Math.sin(angle) * r;
      if (isClearOnSendero(cx, cz)) {
        x = cx;
        z = cz;
        break;
      }
    }
    const y = onNorth ? 1.84 : 0.64;
    const s = 0.58 + rand() * 0.48;
    dummy.position.set(x, y + 0.18 * s, z);
    dummy.rotation.set(rand(), rand(), rand());
    dummy.scale.set(s * 1.15, s * 0.68, s);
    dummy.updateMatrix();
    boulders.setMatrixAt(i, dummy.matrix);
  }
  boulders.instanceMatrix.needsUpdate = true;
  boulders.computeBoundingSphere();

  const skyClouds = buildHighAltitudeClouds(theme, 8821);
  assetManager.trackInScope(scopeId, skyClouds.group);
  root.add(skyClouds.group);

  // 5. E18 Trailhead & Clearing Directional Signposts, Cliffside Lantern Posts & Instanced Cairns
  const trailPropsGroup = new THREE.Group();
  trailPropsGroup.name = 'SenderoE18WayfindingProps';
  const signPlaqueMat = new THREE.MeshStandardMaterial({
    color: '#e5dcc5',
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });

  const addTrailSign = (
    sx: number,
    sy: number,
    sz: number,
    arrows: readonly { readonly yaw: number; readonly h: number }[]
  ) => {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.11, 2.1, 6),
      timberMat
    );
    post.position.set(sx, sy + 1.05, sz);
    post.castShadow = true;
    trailPropsGroup.add(post);

    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), amberCrystalMat);
    finial.position.set(sx, sy + 2.2, sz);
    trailPropsGroup.add(finial);

    for (const arrow of arrows) {
      const dx = Math.sin(arrow.yaw);
      const dz = Math.cos(arrow.yaw);
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.22, 0.72),
        signPlaqueMat
      );
      board.position.set(sx + dx * 0.34, sy + arrow.h, sz + dz * 0.34);
      board.rotation.y = arrow.yaw;
      board.castShadow = true;
      trailPropsGroup.add(board);

      const tipGeo = new THREE.ConeGeometry(0.13, 0.24, 4);
      tipGeo.rotateX(Math.PI / 2);
      const tip = new THREE.Mesh(tipGeo, signPlaqueMat);
      tip.position.set(sx + dx * 0.76, sy + arrow.h, sz + dz * 0.76);
      tip.rotation.y = arrow.yaw;
      trailPropsGroup.add(tip);
    }
  };

  // Trailhead signpost (2.4, 0.64, 12.1) & North Clearing signpost (-3.4, 1.84, -6.4)
  addTrailSign(2.4, 0.64, 12.1, [
    { yaw: Math.PI, h: 1.82 }, // North -> Suspension Bridge & Relay Arch
    { yaw: 0, h: 1.46 }, // South -> Return to Aldea Brisa
  ]);
  addTrailSign(-3.4, 1.84, -6.4, [
    { yaw: Math.PI + 0.35, h: 1.82 }, // North -> Resonance Relay Arch
    { yaw: 0.25, h: 1.46 }, // South -> Suspension Bridge
  ]);

  // 4 Cliffside timber lantern posts flanking the plateaus (strictly |x| >= 3.4)
  const cliffLanterns: readonly [number, number, number][] = [
    [-3.4, 0.64, 11.4],
    [3.4, 0.64, 11.4],
    [-3.5, 1.84, -6.2],
    [3.5, 1.84, -6.2],
  ];
  for (const [lx, ly, lz] of cliffLanterns) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.2, 6), timberMat);
    post.position.set(lx, ly + 1.1, lz);
    post.castShadow = true;
    trailPropsGroup.add(post);

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.1, 0.26, 6),
      amberCrystalMat
    );
    cap.position.set(lx, ly + 2.28, lz);
    trailPropsGroup.add(cap);
  }
  batchGroupMeshesByMaterial(trailPropsGroup);

  // 6 Instanced stacked stone trail cairns strictly outside |x| < 3.0 corridor
  const cairnCoords: readonly [number, number, number][] = [
    [-3.6, 0.64, 10.6],
    [3.6, 0.64, 10.2],
    [-3.8, 0.64, 5.6],
    [3.8, 0.64, 5.4],
    [-4.2, 1.84, -5.6],
    [4.2, 1.84, -5.6],
  ];
  const cairnInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.24, 0.42, 0.72, 6),
    relayStoneMat,
    cairnCoords.length
  );
  cairnInst.name = 'SenderoTrailCairnInstances';
  cairnInst.castShadow = true;
  cairnInst.receiveShadow = true;
  cairnCoords.forEach(([cx, cy, cz], idx) => {
    dummy.position.set(cx, cy + 0.36, cz);
    dummy.rotation.set(0, idx * 0.9, 0);
    dummy.scale.set(1, 0.9 + (idx % 2) * 0.2, 1);
    dummy.updateMatrix();
    cairnInst.setMatrixAt(idx, dummy.matrix);
  });
  cairnInst.instanceMatrix.needsUpdate = true;
  cairnInst.computeBoundingSphere();
  trailPropsGroup.add(cairnInst);

  assetManager.trackInScope(scopeId, trailPropsGroup);
  root.add(trailPropsGroup);

  const applyCounts = (q: RenderQualityPreset) => {
    const ratio = q === 'low' ? 0.55 : q === 'medium' ? 0.8 : 1.0;
    pines.count = Math.max(8, Math.round(maxTrees * ratio));
    boulders.count = Math.max(8, Math.round(maxRocks * ratio));
    pines.computeBoundingSphere();
    boulders.computeBoundingSphere();
  };
  applyCounts(quality);

  assetManager.trackInScope(scopeId, pines);
  assetManager.trackInScope(scopeId, boulders);
  root.add(pines, boulders);

  // Themed Return Portal back to Aldea Brisa at the south trailhead
  const villageReturnPortal = buildThemedPortal({
    id: 'sendero_to_aldea',
    theme: 'village_breeze',
    x: 0.0,
    y: 0.64,
    z: 14.0,
    rotY: Math.PI,
    scale: 0.96,
    groundHeightAt: () => 0.64,
  });
  assetManager.trackInScope(scopeId, villageReturnPortal.group);
  root.add(villageReturnPortal.group);

  return {
    zoneId: 'sendero_cristales',
    root,
    groundHeightAt(_x: number, z: number): number {
      if (z >= 3.2) {
        return 0.64;
      }
      if (z <= -2.7) {
        return 1.84;
      }
      const t = (3.2 - z) / 5.9;
      return Number((0.76 + t * 1.18 - Math.sin(t * Math.PI) * 0.16).toFixed(3));
    },
    update(dt: number, elapsed: number, reducedMotion: boolean): void {
      if (reducedMotion) {
        return;
      }
      relayRing.rotation.y = elapsed * 0.65;
      relayRing.rotation.x = Math.sin(elapsed * 0.8) * 0.18;
      villageReturnPortal.update(elapsed, reducedMotion);
      floatingShards.forEach((shard, idx) => {
        shard.rotation.y = elapsed * (0.9 + idx * 0.15);
        shard.position.y = 2.85 + Math.sin(elapsed * 1.9 + idx * 1.4) * 0.18;
      });
      skyClouds.update(dt, elapsed, reducedMotion);
    },
    applyPalette(nextTheme: DioramaPaletteTheme): void {
      ridgeGrassMat.color.set(nextTheme.grassSecondary);
      pathStoneMat.color.set(nextTheme.sandPath);
      for (let i = 0; i < maxTrees; i += 1) {
        tint.set(nextTheme.foliageTints[i % nextTheme.foliageTints.length]);
        pines.setColorAt(i, tint);
      }
      if (pines.instanceColor) {
        pines.instanceColor.needsUpdate = true;
      }
      skyClouds.applyPalette(nextTheme);
    },
    applyQuality(nextQuality: RenderQualityPreset): void {
      applyCounts(nextQuality);
      void QUALITY_PRESETS[nextQuality];
    },
    getInstanceCount(): number {
      return pines.count + boulders.count + cairnInst.count;
    },
    dispose(): void {
      // Scoped resources disposed cleanly by WorldSceneManager
    },
  };
}
