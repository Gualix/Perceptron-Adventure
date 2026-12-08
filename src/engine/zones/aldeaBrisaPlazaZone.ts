import * as THREE from 'three';
import { QUALITY_PRESETS, type RenderQualityPreset } from '../../core/engineBenchmark';
import {
  appendAldeaBrisaChapel,
  appendCostaRicanHouse,
  appendLowPolyPalmTree,
  buildAldeaBrisaTerrain,
  buildHighAltitudeClouds,
  buildLowPolyCowHerd,
  buildProceduralRootBeacon,
  buildScenicArenalHorizon,
  buildWindTurbine,
  computeAldeaBrisaGroundHeight,
  getRioBrisaCenterZ,
  isOnAldeaPath,
  mergeStaticGeometries,
  type DioramaPaletteTheme,
  type VillageArchitectureBuckets,
} from '../dioramaProps';
import type { WorldZoneInstance, ZoneBuildContext } from './types';

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

/**
 * Builds a rich 3-lobe faceted Low Poly tree canopy geometry (1 draw call when instanced).
 */
function buildMultiLobeCanopyGeometry(): THREE.BufferGeometry {
  const main = new THREE.IcosahedronGeometry(1.18, 0);
  main.scale(1.05, 0.88, 1.05);
  main.translate(0, 0.12, 0);

  const lobeA = new THREE.IcosahedronGeometry(0.86, 0);
  lobeA.scale(1.0, 0.85, 1.0);
  lobeA.translate(0.58, -0.18, 0.36);

  const lobeB = new THREE.IcosahedronGeometry(0.82, 0);
  lobeB.scale(1.0, 0.86, 1.0);
  lobeB.translate(-0.54, -0.14, -0.32);

  const top = new THREE.IcosahedronGeometry(0.74, 0);
  top.scale(0.96, 0.82, 0.96);
  top.translate(0.08, 0.68, -0.06);

  return mergeStaticGeometries([main, lobeA, lobeB, top]);
}

/**
 * Zone 2: Aldea Brisa (High-Craft Costa Rican Low Poly Village).
 * - Continuous triangulated vertex-colored terrain (zero Z-fighting, carved Río Brisa)
 * - 5 detailed Costa Rican gable-roof houses (including Casa de Mito with curved hammock & bougainvillea)
 * - White Capilla with real gable pediment, open 4-pillar belfry, golden bell & cross
 * - Sculpted Low Poly cows (Holstein + brown/white), multi-lobe trees & tropical palm trees
 * - 3 spinning Wind Turbines (Eólicas) + Lake/Mountains/Volcán Arenal horizon
 */
export function buildAldeaBrisaPlazaZone(ctx: ZoneBuildContext): WorldZoneInstance {
  const root = new THREE.Group();
  root.name = 'zone:aldea_brisa_plaza';

  const { assetManager, scopeId, theme, quality } = ctx;
  const computeGroundHeight = computeAldeaBrisaGroundHeight;

  // 1. Continuous triangulated terrain + carved Río Brisa + waterfall
  const terrain = buildAldeaBrisaTerrain(theme);
  const resolvedIsland = assetManager.resolveSlot('diorama.island', () => terrain.group, {
    scopeId,
  });
  root.add(resolvedIsland.object);

  // 2. Distant Scenic Horizon: Lake + Mountains + Volcán Arenal (North / -Z)
  const arenalHorizon = buildScenicArenalHorizon(theme);
  assetManager.trackInScope(scopeId, arenalHorizon.group);
  root.add(arenalHorizon.group);

  // 3. Red Raíz Beacon crystal subtly integrated inside the Plaza Kiosk
  const beaconResolved = assetManager.resolveSlot(
    'diorama.beacon',
    () => buildProceduralRootBeacon(),
    { scopeId }
  );
  const beaconObj = beaconResolved.object;
  beaconObj.scale.setScalar(0.55);
  beaconObj.position.set(0, computeGroundHeight(0, 0) + 0.14, 0);
  root.add(beaconObj);

  // 4. Three Modern Wind Turbines (Eólicas) on the NE hill — replacing the old windmill
  const turbineSpecs: readonly [number, number, number, number][] = [
    [12.0, -13.6, 0.36, 0.92],
    [15.4, -15.6, 0.22, 1.06],
    [18.2, -12.8, 0.45, 0.84],
  ];
  const turbines = turbineSpecs.map(([tx, tz, rotY, scale]) => {
    const built = buildWindTurbine(scale);
    built.group.position.set(tx, computeGroundHeight(tx, tz) - 0.08, tz);
    built.group.rotation.y = rotY;
    assetManager.trackInScope(scopeId, built.group);
    root.add(built.group);
    return built;
  });

  // 5. Batched High-Craft Village Architecture & Props (9 shared matte materials total)
  const villageGroup = new THREE.Group();
  villageGroup.name = 'AldeaBrisaE18VillageProps';

  const wallMat = new THREE.MeshStandardMaterial({
    color: '#f5eddc',
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: '#d95343',
    roughness: 0.85,
    metalness: 0.03,
    flatShading: true,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    color: '#7a4f30',
    roughness: 0.87,
    metalness: 0.03,
    flatShading: true,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: '#8e969e',
    roughness: 0.9,
    metalness: 0.04,
    flatShading: true,
  });
  const windowMat = new THREE.MeshStandardMaterial({
    color: '#2e495e',
    roughness: 0.78,
    metalness: 0.08,
    flatShading: true,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#e0b84c',
    roughness: 0.78,
    metalness: 0.12,
    flatShading: true,
  });
  const pinkFlowerMat = new THREE.MeshStandardMaterial({
    color: '#e8689e',
    roughness: 0.85,
    metalness: 0.02,
    flatShading: true,
  });
  const yellowFlowerMat = new THREE.MeshStandardMaterial({
    color: '#f0c438',
    roughness: 0.85,
    metalness: 0.02,
    flatShading: true,
  });
  const foliageMat = new THREE.MeshStandardMaterial({
    color: '#4e9442',
    roughness: 0.87,
    metalness: 0.02,
    flatShading: true,
  });

  const buckets: VillageArchitectureBuckets = {
    wall: [],
    roof: [],
    timber: [],
    stone: [],
    window: [],
    gold: [],
    pink: [],
    yellow: [],
    foliage: [],
  };

  const pushGeo = (
    bucket: THREE.BufferGeometry[],
    geo: THREE.BufferGeometry,
    x: number,
    y: number,
    z: number,
    rotY = 0,
    rotZ = 0
  ) => {
    if (rotZ !== 0) geo.rotateZ(rotZ);
    if (rotY !== 0) geo.rotateY(rotY);
    geo.translate(x, y, z);
    bucket.push(geo);
  };

  // --- 5a. Five Detailed Costa Rican Village Houses (Casa de Mito + 4 Cottages) ---
  appendCostaRicanHouse(buckets, {
    x: -12.2,
    y: computeGroundHeight(-12.2, -2.0) - 0.08,
    z: -2.0,
    rotY: 1.38,
    width: 3.9,
    depth: 3.1,
    wallHeight: 2.35,
    isMitoHouse: true,
  });
  appendCostaRicanHouse(buckets, {
    x: -5.8,
    y: computeGroundHeight(-5.8, -8.8) - 0.08,
    z: -8.8,
    rotY: 0.42,
    width: 3.3,
    depth: 2.7,
    wallHeight: 2.1,
  });
  appendCostaRicanHouse(buckets, {
    x: 8.4,
    y: computeGroundHeight(8.4, -1.6) - 0.08,
    z: -1.6,
    rotY: -1.25,
    width: 3.4,
    depth: 2.8,
    wallHeight: 2.15,
  });
  appendCostaRicanHouse(buckets, {
    x: 13.8,
    y: computeGroundHeight(13.8, -7.4) - 0.08,
    z: -7.4,
    rotY: -0.68,
    width: 3.2,
    depth: 2.6,
    wallHeight: 2.05,
  });
  appendCostaRicanHouse(buckets, {
    x: 2.8,
    y: computeGroundHeight(2.8, 9.6) - 0.08,
    z: 9.6,
    rotY: -0.32,
    width: 3.4,
    depth: 2.7,
    wallHeight: 2.15,
  });

  // --- 5b. White Village Chapel (Capilla) at (+4.6, -10.4) ---
  appendAldeaBrisaChapel(buckets, 4.6, computeGroundHeight(4.6, -10.4) - 0.08, -10.4);

  // --- 5c. Tropical Palm Trees (Casa de Mito, Chapel & East Pasture) ---
  appendLowPolyPalmTree(
    buckets.timber,
    buckets.foliage,
    -15.6,
    computeGroundHeight(-15.6, -1.4) - 0.05,
    -1.4,
    1.05,
    -0.4
  );
  appendLowPolyPalmTree(
    buckets.timber,
    buckets.foliage,
    9.2,
    computeGroundHeight(9.2, -9.2) - 0.05,
    -9.2,
    0.85,
    0.7
  );
  appendLowPolyPalmTree(
    buckets.timber,
    buckets.foliage,
    17.8,
    computeGroundHeight(17.8, -1.6) - 0.05,
    -1.6,
    1.1,
    -2.2
  );

  // --- 5d. Plaza Central Hexagonal Kiosk (0, 0) + 2 Lamp Posts + 2 Benches ---
  const plazaY = computeGroundHeight(0, 0);
  // 2-step octagonal stone base plinth
  pushGeo(
    buckets.stone,
    new THREE.CylinderGeometry(2.55, 2.75, 0.16, 6),
    0,
    plazaY + 0.08,
    0
  );
  pushGeo(
    buckets.stone,
    new THREE.CylinderGeometry(2.2, 2.32, 0.16, 6),
    0,
    plazaY + 0.24,
    0
  );
  for (let i = 0; i < 6; i += 1) {
    const a = (i * Math.PI * 2) / 6;
    const px = Math.cos(a) * 1.92;
    const pz = Math.sin(a) * 1.92;
    pushGeo(
      buckets.timber,
      new THREE.BoxGeometry(0.16, 2.35, 0.16),
      px,
      plazaY + 1.48,
      pz
    );
    if (i !== 1 && i !== 2) {
      const na = ((i + 1) * Math.PI * 2) / 6;
      const nx = Math.cos(na) * 1.92;
      const nz = Math.sin(na) * 1.92;
      const dx = nx - px;
      const dz = nz - pz;
      const railLen = Math.hypot(dx, dz);
      const railYaw = Math.atan2(dx, dz);
      const mx = (px + nx) * 0.5;
      const mz = (pz + nz) * 0.5;
      pushGeo(
        buckets.timber,
        new THREE.BoxGeometry(0.1, 0.1, railLen),
        mx,
        plazaY + 1.05,
        mz,
        railYaw
      );
      pushGeo(
        buckets.timber,
        new THREE.BoxGeometry(0.08, 0.08, railLen),
        mx,
        plazaY + 0.65,
        mz,
        railYaw
      );
    }
  }
  pushGeo(buckets.roof, new THREE.ConeGeometry(2.85, 1.38, 6), 0, plazaY + 3.25, 0);
  pushGeo(buckets.gold, new THREE.OctahedronGeometry(0.2, 0), 0, plazaY + 4.02, 0);

  // Two classic Plaza lamp posts flanking the kiosk
  for (const lx of [-3.35, 3.35]) {
    const ly = computeGroundHeight(lx, 0.4);
    pushGeo(
      buckets.window,
      new THREE.CylinderGeometry(0.08, 0.14, 2.55, 6),
      lx,
      ly + 1.28,
      0.4
    );
    pushGeo(buckets.gold, new THREE.BoxGeometry(0.32, 0.42, 0.32), lx, ly + 2.68, 0.4);
    pushGeo(buckets.window, new THREE.ConeGeometry(0.28, 0.24, 4), lx, ly + 3.0, 0.4);
  }

  // Plaza wooden benches
  const addBench = (bx: number, bz: number, rotY: number) => {
    const gy = computeGroundHeight(bx, bz);
    pushGeo(
      buckets.timber,
      new THREE.BoxGeometry(1.38, 0.1, 0.46),
      bx,
      gy + 0.44,
      bz,
      rotY
    );
    pushGeo(
      buckets.timber,
      new THREE.BoxGeometry(1.38, 0.24, 0.08),
      bx - Math.sin(rotY) * 0.2,
      gy + 0.72,
      bz - Math.cos(rotY) * 0.2,
      rotY
    );
    pushGeo(
      buckets.timber,
      new THREE.BoxGeometry(0.12, 0.44, 0.42),
      bx - Math.cos(rotY) * 0.48,
      gy + 0.22,
      bz + Math.sin(rotY) * 0.48,
      rotY
    );
    pushGeo(
      buckets.timber,
      new THREE.BoxGeometry(0.12, 0.44, 0.42),
      bx + Math.cos(rotY) * 0.48,
      gy + 0.22,
      bz - Math.sin(rotY) * 0.48,
      rotY
    );
  };
  addBench(-1.75, 3.45, 0.28);
  addBench(1.75, 3.45, -0.28);

  // --- 5e. Wooden Fences + Campo Ganadero Hay Shelter + Campos Furrowed Crops ---
  const addFenceSegment = (x1: number, z1: number, x2: number, z2: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.round(len / 1.8));
    const rotY = Math.atan2(dx, dz);
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const px = x1 + dx * t;
      const pz = z1 + dz * t;
      const gy = computeGroundHeight(px, pz);
      pushGeo(buckets.timber, new THREE.BoxGeometry(0.12, 0.84, 0.12), px, gy + 0.42, pz);
    }
    const mx = (x1 + x2) * 0.5;
    const mz = (z1 + z2) * 0.5;
    const my = computeGroundHeight(mx, mz);
    pushGeo(
      buckets.timber,
      new THREE.BoxGeometry(0.08, 0.1, len),
      mx,
      my + 0.62,
      mz,
      rotY
    );
    pushGeo(
      buckets.timber,
      new THREE.BoxGeometry(0.08, 0.1, len),
      mx,
      my + 0.34,
      mz,
      rotY
    );
  };

  // Campo Ganadero corral fence
  addFenceSegment(-15.5, 5.8, -9.6, 5.8);
  addFenceSegment(-15.5, 5.8, -15.5, 12.2);
  addFenceSegment(-15.5, 12.2, -6.8, 12.2);
  addFenceSegment(-6.8, 7.6, -6.8, 12.2);

  // Hay shelter + 2 golden hay bales
  const hayY = computeGroundHeight(-14.2, 7.6);
  for (const [hx, hz] of [
    [-15.0, 6.8],
    [-13.4, 6.8],
    [-15.0, 8.4],
    [-13.4, 8.4],
  ]) {
    pushGeo(buckets.timber, new THREE.BoxGeometry(0.14, 1.5, 0.14), hx, hayY + 0.75, hz);
  }
  pushGeo(
    buckets.roof,
    new THREE.BoxGeometry(2.2, 0.16, 2.1),
    -14.2,
    hayY + 1.56,
    7.6,
    0,
    0.12
  );
  pushGeo(
    buckets.yellow,
    new THREE.BoxGeometry(0.7, 0.54, 0.64),
    -14.55,
    hayY + 0.27,
    7.55
  );
  pushGeo(
    buckets.yellow,
    new THREE.BoxGeometry(0.7, 0.54, 0.64),
    -13.78,
    hayY + 0.27,
    7.65
  );

  // Eólicas & East pasture fences
  addFenceSegment(9.6, -11.4, 18.8, -10.8);
  addFenceSegment(12.2, -3.4, 18.8, -1.8);

  // Campos de cultivo (+8.2..+14.2, +5.2..+10.4) with raised soil furrows & rosette crops
  addFenceSegment(8.2, 5.2, 14.2, 5.2);
  addFenceSegment(14.2, 5.2, 14.2, 10.4);
  addFenceSegment(8.2, 10.4, 14.2, 10.4);
  addFenceSegment(8.2, 7.4, 8.2, 10.4);

  const cropBaseY = computeGroundHeight(11.2, 7.8);
  for (let row = 0; row < 4; row += 1) {
    const cz = 6.2 + row * 1.05;
    pushGeo(
      buckets.timber,
      new THREE.BoxGeometry(4.8, 0.16, 0.62),
      11.2,
      cropBaseY + 0.08,
      cz
    );
    for (let col = 0; col < 5; col += 1) {
      const cx = 9.2 + col * 1.0;
      pushGeo(
        buckets.foliage,
        new THREE.DodecahedronGeometry(0.28, 0),
        cx,
        cropBaseY + 0.28,
        cz
      );
      if ((row + col) % 2 === 0) {
        pushGeo(
          buckets.yellow,
          new THREE.OctahedronGeometry(0.14, 0),
          cx,
          cropBaseY + 0.48,
          cz
        );
      }
    }
  }

  // --- 5f. Arched Timber Bridge over Río Brisa (-2.0, +15.4) with Continuous Stringers & Angled Rails ---
  const bridgeX = -2.0;
  const bridgeZStart = 13.3;
  const bridgeZMid = 15.4;
  const bridgeZEnd = 17.5;
  const yStart = computeGroundHeight(bridgeX, bridgeZStart);
  const yMid = computeGroundHeight(bridgeX, bridgeZMid);
  const yEnd = computeGroundHeight(bridgeX, bridgeZEnd);

  pushGeo(
    buckets.stone,
    new THREE.BoxGeometry(3.65, 0.75, 0.72),
    bridgeX,
    yStart - 0.32,
    bridgeZStart - 0.25
  );
  pushGeo(
    buckets.stone,
    new THREE.BoxGeometry(3.65, 0.75, 0.72),
    bridgeX,
    yEnd - 0.32,
    bridgeZEnd + 0.25
  );

  for (let i = 0; i < 12; i += 1) {
    const bz = bridgeZStart + (i / 11) * (bridgeZEnd - bridgeZStart);
    const by = computeGroundHeight(bridgeX, bz);
    pushGeo(
      buckets.timber,
      new THREE.BoxGeometry(3.26, 0.14, 0.34),
      bridgeX,
      by - 0.04,
      bz
    );
  }

  const addBridgeSpan = (
    bx: number,
    y1: number,
    z1: number,
    y2: number,
    z2: number,
    w: number,
    h: number
  ) => {
    const dz = z2 - z1;
    const dy = y2 - y1;
    const len = Math.hypot(dz, dy) + 0.06;
    const g = new THREE.BoxGeometry(w, h, len);
    g.rotateX(-Math.atan2(dy, dz));
    g.translate(bx, (y1 + y2) * 0.5, (z1 + z2) * 0.5);
    buckets.timber.push(g);
  };

  for (const sx of [-1.54, 1.54]) {
    const px = bridgeX + sx;
    addBridgeSpan(px, yStart - 0.12, bridgeZStart, yMid - 0.12, bridgeZMid, 0.18, 0.22);
    addBridgeSpan(px, yMid - 0.12, bridgeZMid, yEnd - 0.12, bridgeZEnd, 0.18, 0.22);

    for (const [pz, py] of [
      [bridgeZStart, yStart],
      [bridgeZMid, yMid],
      [bridgeZEnd, yEnd],
    ]) {
      pushGeo(buckets.timber, new THREE.BoxGeometry(0.16, 1.02, 0.16), px, py + 0.44, pz);
    }

    addBridgeSpan(px, yStart + 0.88, bridgeZStart, yMid + 0.88, bridgeZMid, 0.12, 0.1);
    addBridgeSpan(px, yMid + 0.88, bridgeZMid, yEnd + 0.88, bridgeZEnd, 0.12, 0.1);
    addBridgeSpan(px, yStart + 0.48, bridgeZStart, yMid + 0.48, bridgeZMid, 0.09, 0.08);
    addBridgeSpan(px, yMid + 0.48, bridgeZMid, yEnd + 0.48, bridgeZEnd, 0.09, 0.08);
  }

  // Carved signpost at the south bridge landing (future Portal a la Plaza de la Ciencia)
  const signY = computeGroundHeight(-0.2, 19.6);
  pushGeo(
    buckets.timber,
    new THREE.BoxGeometry(0.14, 1.55, 0.14),
    -0.2,
    signY + 0.78,
    19.6
  );
  pushGeo(
    buckets.wall,
    new THREE.BoxGeometry(0.98, 0.44, 0.08),
    -0.2,
    signY + 1.32,
    19.6,
    0.25
  );

  // --- 5g. Decorative Pink & Yellow Flower Bushes ---
  const flowerSpots: readonly [number, number, boolean][] = [
    [-3.6, 2.8, true],
    [3.8, 2.4, true],
    [2.6, -7.8, true],
    [6.6, -7.9, true],
    [-9.2, -3.8, true],
    [-11.8, 14.2, true],
    [6.8, 11.4, true],
    [-6.2, 13.2, false],
    [7.4, -4.4, false],
    [-8.6, 1.4, false],
  ];
  for (const [fx, fz, isPink] of flowerSpots) {
    const fy = computeGroundHeight(fx, fz);
    pushGeo(buckets.foliage, new THREE.DodecahedronGeometry(0.42, 0), fx, fy + 0.26, fz);
    pushGeo(
      isPink ? buckets.pink : buckets.yellow,
      new THREE.IcosahedronGeometry(0.24, 0),
      fx + 0.15,
      fy + 0.54,
      fz + 0.1
    );
    pushGeo(
      isPink ? buckets.pink : buckets.yellow,
      new THREE.IcosahedronGeometry(0.2, 0),
      fx - 0.18,
      fy + 0.46,
      fz - 0.12
    );
  }

  const addBatchedMesh = (
    geos: THREE.BufferGeometry[],
    mat: THREE.Material,
    name: string,
    castShadow = true
  ) => {
    if (geos.length === 0) return;
    const mesh = new THREE.Mesh(mergeStaticGeometries(geos), mat);
    mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    villageGroup.add(mesh);
  };

  addBatchedMesh(buckets.wall, wallMat, 'AldeaBrisaWallProps');
  addBatchedMesh(buckets.roof, roofMat, 'AldeaBrisaRoofProps');
  addBatchedMesh(buckets.timber, timberMat, 'AldeaBrisaTimberProps');
  addBatchedMesh(buckets.stone, stoneMat, 'AldeaBrisaStoneProps');
  addBatchedMesh(buckets.window, windowMat, 'AldeaBrisaWindowProps', false);
  addBatchedMesh(buckets.gold, goldMat, 'AldeaBrisaGoldAccents', false);
  addBatchedMesh(buckets.pink, pinkFlowerMat, 'AldeaBrisaPinkFlowers', false);
  addBatchedMesh(buckets.yellow, yellowFlowerMat, 'AldeaBrisaYellowFlowers', false);
  addBatchedMesh(buckets.foliage, foliageMat, 'AldeaBrisaFoliageProps', false);

  // 18 instanced stepping pavers around the Plaza paths (1 draw call)
  const paverCount = 18;
  const parkPaverInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.38, 0.42, 0.07, 6),
    stoneMat,
    paverCount
  );
  parkPaverInst.name = 'E18ParkSteppingPavers';
  parkPaverInst.receiveShadow = true;
  const paverDummy = new THREE.Object3D();
  for (let i = 0; i < paverCount; i += 1) {
    const a = (i / paverCount) * Math.PI * 2;
    const px = Math.cos(a) * 4.55;
    const pz = Math.sin(a) * 4.55;
    paverDummy.position.set(px, computeGroundHeight(px, pz) + 0.04, pz);
    paverDummy.rotation.set(0, a, 0);
    paverDummy.updateMatrix();
    parkPaverInst.setMatrixAt(i, paverDummy.matrix);
  }
  parkPaverInst.instanceMatrix.needsUpdate = true;
  villageGroup.add(parkPaverInst);

  assetManager.trackInScope(scopeId, villageGroup);
  root.add(villageGroup);

  // 6. Sculpted Low Poly Cows (Campo Ganadero Holstein herd + East Pasture brown/white cows)
  const cowHerd = buildLowPolyCowHerd([
    {
      x: -11.4,
      y: computeGroundHeight(-11.4, 9.4),
      z: 9.4,
      rotY: 1.15,
      variant: 'holstein',
      pose: 'standing',
      scale: 1.05,
    },
    {
      x: -9.2,
      y: computeGroundHeight(-9.2, 8.0),
      z: 8.0,
      rotY: -0.65,
      variant: 'holstein',
      pose: 'standing',
      scale: 0.96,
    },
    {
      x: -8.6,
      y: computeGroundHeight(-8.6, 10.6),
      z: 10.6,
      rotY: 2.2,
      variant: 'holstein',
      pose: 'resting',
      scale: 0.88,
    },
    {
      x: 14.8,
      y: computeGroundHeight(14.8, -0.4),
      z: -0.4,
      rotY: -1.45,
      variant: 'brown_white',
      pose: 'standing',
      scale: 1.0,
    },
    {
      x: 17.0,
      y: computeGroundHeight(17.0, 1.2),
      z: 1.2,
      rotY: 2.35,
      variant: 'brown_white',
      pose: 'standing',
      scale: 0.94,
    },
  ]);
  assetManager.trackInScope(scopeId, cowHerd);
  root.add(cowHerd);

  // 7. Bosque (NW) & Perimeter Instanced Multi-Lobe Low Poly Trees + River Rocks
  const rand = seededRandom(202607);
  const treeCoords: [number, number, number, string][] = [
    [-18.2, -13.8, 1.35, theme.foliageTints[0]],
    [-16.4, -16.8, 1.45, theme.foliageTints[1]],
    [-13.0, -17.6, 1.32, theme.foliageTints[2]],
    [-19.6, -9.8, 1.28, theme.foliageTints[1]],
    [-16.8, -10.6, 1.4, theme.foliageTints[0]],
    [-13.6, -13.2, 1.25, theme.foliageTints[2]],
    [-10.6, -15.4, 1.3, theme.foliageTints[0]],
    [-18.8, -5.4, 1.18, theme.foliageTints[1]],
    // Flowering Corteza Amarilla (yellow) & Roble Sabana (pink) trees
    [-7.6, -14.6, 1.22, '#f0c438'],
    [-2.4, -12.6, 1.15, '#f0c438'],
    [18.4, -7.8, 1.18, '#f0c438'],
    [9.4, -14.8, 1.12, '#e8689e'],
    [-5.8, 7.6, 0.96, '#e8689e'],
    // Perimeter & village accent trees
    [-17.2, 1.6, 1.08, theme.foliageTints[0]],
    [-18.4, 8.2, 1.12, theme.foliageTints[1]],
    [18.8, 5.4, 1.1, theme.foliageTints[2]],
    [16.2, 9.6, 1.04, theme.foliageTints[0]],
    [11.8, 15.6, 0.98, theme.foliageTints[1]],
  ];

  const trunkMat = new THREE.MeshStandardMaterial({
    color: '#6b472b',
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.87,
    metalness: 0.02,
    flatShading: true,
  });

  const maxTrees = treeCoords.length;
  const treeTrunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.18, 0.36, 1.95, 6),
    trunkMat,
    maxTrees
  );
  const treeCanopies = new THREE.InstancedMesh(
    buildMultiLobeCanopyGeometry(),
    canopyMat,
    maxTrees
  );
  treeTrunks.castShadow = true;
  treeCanopies.castShadow = true;
  treeCanopies.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  for (let i = 0; i < maxTrees; i += 1) {
    const [tx, tz, s, hex] = treeCoords[i];
    const gy = computeGroundHeight(tx, tz);
    const ry = rand() * Math.PI * 2;
    dummy.position.set(tx, gy + 0.78 * s, tz);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    treeTrunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, gy + 2.24 * s, tz);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    treeCanopies.setMatrixAt(i, dummy.matrix);
    tint.set(hex);
    treeCanopies.setColorAt(i, tint);
  }
  treeTrunks.instanceMatrix.needsUpdate = true;
  treeCanopies.instanceMatrix.needsUpdate = true;
  if (treeCanopies.instanceColor) {
    treeCanopies.instanceColor.needsUpdate = true;
  }

  // Instanced low-poly boulders (Bosque + Río Brisa riverbanks)
  const rockCoords: [number, number, number][] = [
    [-15.4, -10.8, 0.95],
    [-11.8, -11.4, 0.82],
    [-14.0, -8.4, 0.72],
    [-9.4, getRioBrisaCenterZ(-9.4) - 1.5, 0.78],
    [-5.8, getRioBrisaCenterZ(-5.8) + 1.55, 0.85],
    [2.6, getRioBrisaCenterZ(2.6) - 1.5, 0.88],
    [6.4, getRioBrisaCenterZ(6.4) + 1.5, 0.76],
    [11.2, getRioBrisaCenterZ(11.2) - 1.45, 0.82],
  ];
  const maxRocks = rockCoords.length;
  const rocks = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.75, 0),
    stoneMat,
    maxRocks
  );
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  for (let i = 0; i < maxRocks; i += 1) {
    const [rx, rz, s] = rockCoords[i];
    const gy = computeGroundHeight(rx, rz);
    dummy.position.set(rx, gy + 0.14 * s, rz);
    dummy.rotation.set(rand() * 0.5, rand() * Math.PI * 2, rand() * 0.4);
    dummy.scale.set(s * 1.25, s * 0.75, s);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
  rocks.instanceMatrix.needsUpdate = true;

  // Instanced Low Poly grass tufts scattered across meadows & hills (+1 draw call)
  const tuftBladeA = new THREE.ConeGeometry(0.09, 0.42, 4);
  tuftBladeA.rotateZ(0.24);
  tuftBladeA.translate(-0.08, 0.2, 0.04);
  const tuftBladeB = new THREE.ConeGeometry(0.08, 0.36, 4);
  tuftBladeB.rotateZ(-0.26);
  tuftBladeB.translate(0.09, 0.17, -0.04);
  const tuftBladeC = new THREE.ConeGeometry(0.08, 0.46, 4);
  tuftBladeC.rotateX(0.2);
  tuftBladeC.translate(0.0, 0.22, 0.08);
  const tuftGeo = mergeStaticGeometries([tuftBladeA, tuftBladeB, tuftBladeC]);

  const maxTufts = 130;
  const grassTufts = new THREE.InstancedMesh(tuftGeo, foliageMat, maxTufts);
  grassTufts.name = 'AldeaBrisaGrassTufts';
  grassTufts.receiveShadow = true;
  let placedTufts = 0;
  for (let attempt = 0; attempt < 420 && placedTufts < maxTufts; attempt += 1) {
    const a = rand() * Math.PI * 2;
    const r = 5.6 + Math.sqrt(rand()) * 17.0;
    const gx = Math.cos(a) * r;
    const gz = Math.sin(a) * r;
    if (isOnAldeaPath(gx, gz) || Math.abs(gz - getRioBrisaCenterZ(gx)) < 2.65) continue;
    const gy = computeGroundHeight(gx, gz);
    const s = 0.72 + rand() * 0.68;
    dummy.position.set(gx, gy - 0.04, gz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    grassTufts.setMatrixAt(placedTufts, dummy.matrix);
    placedTufts += 1;
  }
  grassTufts.count = placedTufts;
  grassTufts.instanceMatrix.needsUpdate = true;
  assetManager.trackInScope(scopeId, grassTufts);
  root.add(grassTufts);

  // Instanced Low Poly wildflowers (pink, yellow, white blossoms) across meadows (+1 draw call)
  const petalA = new THREE.OctahedronGeometry(0.11, 0);
  petalA.translate(-0.08, 0.16, 0.05);
  const petalB = new THREE.OctahedronGeometry(0.09, 0);
  petalB.translate(0.09, 0.14, -0.05);
  const petalC = new THREE.OctahedronGeometry(0.1, 0);
  petalC.translate(0.0, 0.18, -0.08);
  const wildflowerGeo = mergeStaticGeometries([petalA, petalB, petalC]);
  const wildflowerMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.86,
    metalness: 0.02,
    flatShading: true,
  });
  const maxFlowers = 65;
  const wildflowers = new THREE.InstancedMesh(wildflowerGeo, wildflowerMat, maxFlowers);
  wildflowers.name = 'AldeaBrisaWildflowers';
  const flowerPalette = ['#f27eb0', '#f5cf47', '#f7f3e8'] as const;
  let placedFlowers = 0;
  for (let attempt = 0; attempt < 260 && placedFlowers < maxFlowers; attempt += 1) {
    const a = rand() * Math.PI * 2;
    const r = 5.8 + Math.sqrt(rand()) * 16.6;
    const fx = Math.cos(a) * r;
    const fz = Math.sin(a) * r;
    if (isOnAldeaPath(fx, fz) || Math.abs(fz - getRioBrisaCenterZ(fx)) < 2.6) continue;
    const fy = computeGroundHeight(fx, fz);
    const s = 0.75 + rand() * 0.55;
    dummy.position.set(fx, fy - 0.02, fz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    wildflowers.setMatrixAt(placedFlowers, dummy.matrix);
    tint.set(flowerPalette[placedFlowers % flowerPalette.length]);
    wildflowers.setColorAt(placedFlowers, tint);
    placedFlowers += 1;
  }
  wildflowers.count = placedFlowers;
  wildflowers.instanceMatrix.needsUpdate = true;
  if (wildflowers.instanceColor) {
    wildflowers.instanceColor.needsUpdate = true;
  }
  assetManager.trackInScope(scopeId, wildflowers);
  root.add(wildflowers);

  // 8. High-altitude 3D matte sky clouds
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
      for (let i = 0; i < turbines.length; i += 1) {
        turbines[i].rotorHub.rotation.z -= dt * (0.95 + i * 0.14);
      }
      beaconObj.rotation.y = elapsed * 0.25;
      terrain.updateWaterfallMist(elapsed);
      skyClouds.update(dt, elapsed, reducedMotion);
    },
    applyPalette(nextTheme: DioramaPaletteTheme): void {
      terrain.grassSecondaryMat.color.set(nextTheme.grassSecondary);
      terrain.sandPathMat.color.set(nextTheme.sandPath);
      terrain.waterMat.color.set(nextTheme.waterColor);
      terrain.strataMaterials.forEach((mat, idx) => {
        mat.color.set(nextTheme.strataColors[idx % nextTheme.strataColors.length]);
      });
      arenalHorizon.applyPalette(nextTheme);
      skyClouds.applyPalette(nextTheme);
    },
    applyQuality(nextQuality: RenderQualityPreset): void {
      applyInstanceCounts(nextQuality);
    },
    getInstanceCount(): number {
      return treeTrunks.count + treeCanopies.count + rocks.count + parkPaverInst.count;
    },
    dispose(): void {
      // Scoped resources disposed cleanly by WorldSceneManager
    },
  };
}
