import * as THREE from 'three';
import { QUALITY_PRESETS, type RenderQualityPreset } from '../../core/engineBenchmark';
import {
  buildAldeaBrisaTerrain,
  buildCompositeCottageLod,
  buildHighAltitudeClouds,
  buildLowPolyCowHerd,
  buildProceduralRootBeacon,
  buildScenicArenalHorizon,
  buildWindTurbine,
  getRioBrisaCenterZ,
  mergeStaticGeometries,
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
 * Zone 2: Aldea Brisa (Expanded Costa Rican-inspired Low Poly Village).
 * Sectors matching the village reference:
 *  - Plaza Central (0, 0) with hexagonal kiosk, lamp posts, benches & Red Raíz crystal
 *  - Casa de Mito (-12.2, -2.0) with porch, hammock, bougainvillea & palm tree
 *  - Bosque (-14.5, -12.5) with lush green trees, boulders & corteza amarilla / roble sabana
 *  - Capilla (+4.6, -10.4) with bell tower, golden bell & cross
 *  - Campo Ganadero (-11.2, +8.8) with hay shelter & Holstein cows + East pasture with brown/white cows
 *  - Campos de cultivo (+10.8, +7.6) with fenced crop rows
 *  - Río Brisa & walkable Wooden Bridge (-2.0, +15.3) -> South landing (future Portal a la Plaza de la Ciencia)
 *  - 3 spinning Wind Turbines (Eólicas) on the NE hill (+14.2, -14.2) — no old windmill
 *  - Distant Scenic Horizon: Lake Arenal, layered mountains & Volcán Arenal
 */
export function buildAldeaBrisaPlazaZone(ctx: ZoneBuildContext): WorldZoneInstance {
  const root = new THREE.Group();
  root.name = 'zone:aldea_brisa_plaza';

  const { assetManager, scopeId, theme, quality } = ctx;
  const preset = QUALITY_PRESETS[quality];

  // 1. Expanded floating island terrain + Río Brisa + waterfall
  const terrain = buildAldeaBrisaTerrain(theme);
  const resolvedIsland = assetManager.resolveSlot('diorama.island', () => terrain.group, {
    scopeId,
  });
  root.add(resolvedIsland.object);

  // Soft hill elevation lookup matching buildAldeaBrisaTerrain
  const hillCushions: readonly [number, number, number, number, number][] = [
    [-14.5, -12.5, 9.6, 8.6, 1.45],
    [14.2, -14.2, 8.4, 7.6, 1.95],
    [4.6, -11.2, 6.8, 5.8, 0.92],
    [-12.5, -2.0, 5.8, 5.4, 0.56],
  ];

  const computeGroundHeight = (x: number, z: number): number => {
    // Walkable timber bridge spanning Río Brisa at x in [-3.7, -0.3], z in [13.2, 17.6]
    if (x >= -3.8 && x <= -0.2 && z >= 13.0 && z <= 17.8) {
      const t = Math.max(-0.5, Math.min(0.5, (z - 15.4) / 4.4));
      return Number((terrain.mainTopY + 0.16 + Math.cos(t * Math.PI) * 0.42).toFixed(3));
    }

    let y = terrain.mainTopY;
    for (const [cx, cz, rx, rz, topY] of hillCushions) {
      const dist = Math.hypot((x - cx) / rx, (z - cz) / rz);
      if (dist < 1.04) {
        const blend = smoothstep01((1.04 - dist) / 0.28);
        const cushionY = terrain.mainTopY + (topY - terrain.mainTopY) * blend;
        y = Math.max(y, cushionY);
      }
    }
    return Number(y.toFixed(3));
  };

  // 2. Distant Scenic Horizon: Lake + Mountains + Volcán Arenal (North / -Z)
  const arenalHorizon = buildScenicArenalHorizon(theme);
  assetManager.trackInScope(scopeId, arenalHorizon.group);
  root.add(arenalHorizon.group);

  // 3. Red Raíz Beacon crystal subtly integrated at the Plaza north-center
  const beaconResolved = assetManager.resolveSlot(
    'diorama.beacon',
    () => buildProceduralRootBeacon(),
    { scopeId }
  );
  const beaconObj = beaconResolved.object;
  beaconObj.scale.setScalar(0.58);
  beaconObj.position.set(0, computeGroundHeight(0, 0), 0);
  root.add(beaconObj);

  // 4. Three Modern Wind Turbines (Eólicas) on the NE hill — replacing the old windmill
  const turbineSpecs: readonly [number, number, number, number][] = [
    [12.0, -13.6, 0.36, 0.92],
    [15.4, -15.6, 0.22, 1.06],
    [18.2, -12.8, 0.45, 0.84],
  ];
  const turbines = turbineSpecs.map(([tx, tz, rotY, scale]) => {
    const built = buildWindTurbine(scale);
    built.group.position.set(tx, computeGroundHeight(tx, tz) - 0.06, tz);
    built.group.rotation.y = rotY;
    assetManager.trackInScope(scopeId, built.group);
    root.add(built.group);
    return built;
  });

  // 5. Primary Composite LOD Cottages (Casa de Mito + East Plaza + South-East River)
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
      // Casa de Mito (West, facing Plaza)
      x: -12.2,
      z: -2.0,
      rotY: 1.38,
      roofHex: '#d95343',
      wallHex: '#f5ecda',
      shutterHex: '#356f63',
      scale: 1.06,
    },
    {
      // East Plaza cottage
      x: 8.4,
      z: -1.6,
      rotY: -1.25,
      roofHex: '#d95343',
      wallHex: '#f4ead6',
      shutterHex: '#356f63',
      scale: 0.9,
    },
    {
      // South-East cottage near Río Brisa & Campos
      x: 2.8,
      z: 9.6,
      rotY: -0.32,
      roofHex: '#d95343',
      wallHex: '#f3e9d6',
      shutterHex: '#356f63',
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

  // 6. Batched Village Architecture & Details (Kiosk, Chapel, 2 Secondary Cottages, Bridge, Fences, Crops, Hammock, Flowers)
  const villageGroup = new THREE.Group();
  villageGroup.name = 'AldeaBrisaE18VillageProps';

  const timberMat = new THREE.MeshStandardMaterial({
    color: '#7c5132',
    roughness: 0.86,
    metalness: 0.03,
    flatShading: true,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: '#f4ecdb',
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
  const stoneMat = new THREE.MeshStandardMaterial({
    color: '#8f98a0',
    roughness: 0.9,
    metalness: 0.04,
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
  const cropGreenMat = new THREE.MeshStandardMaterial({
    color: '#4e9442',
    roughness: 0.87,
    metalness: 0.02,
    flatShading: true,
  });

  const timberGeos: THREE.BufferGeometry[] = [];
  const wallGeos: THREE.BufferGeometry[] = [];
  const roofGeos: THREE.BufferGeometry[] = [];
  const stoneGeos: THREE.BufferGeometry[] = [];
  const goldGeos: THREE.BufferGeometry[] = [];
  const pinkGeos: THREE.BufferGeometry[] = [];
  const yellowGeos: THREE.BufferGeometry[] = [];
  const cropGeos: THREE.BufferGeometry[] = [];
  const soilGeos: THREE.BufferGeometry[] = [];
  const lampGeos: THREE.BufferGeometry[] = [];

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

  // --- 6a. Plaza Central Hexagonal Kiosk (0, 0) + 2 Lamp Posts + 2 Benches ---
  const plazaY = computeGroundHeight(0, 0);
  // Stone base plinth
  pushGeo(
    stoneGeos,
    new THREE.CylinderGeometry(2.35, 2.55, 0.22, 6),
    0,
    plazaY + 0.11,
    0
  );
  // 6 wooden posts + perimeter balustrade rails
  for (let i = 0; i < 6; i += 1) {
    const a = (i * Math.PI * 2) / 6;
    const px = Math.cos(a) * 1.95;
    const pz = Math.sin(a) * 1.95;
    pushGeo(timberGeos, new THREE.BoxGeometry(0.14, 2.35, 0.14), px, plazaY + 1.38, pz);
    if (i !== 1 && i !== 2) {
      // Leave front opening clear
      const na = ((i + 1) * Math.PI * 2) / 6;
      const mx = (px + Math.cos(na) * 1.95) * 0.5;
      const mz = (pz + Math.sin(na) * 1.95) * 0.5;
      pushGeo(
        timberGeos,
        new THREE.BoxGeometry(1.85, 0.1, 0.1),
        mx,
        plazaY + 0.95,
        mz,
        -a - Math.PI / 6
      );
    }
  }
  // Hexagonal terracotta kiosk roof + finial
  pushGeo(roofGeos, new THREE.ConeGeometry(2.75, 1.35, 6), 0, plazaY + 3.15, 0);
  pushGeo(goldGeos, new THREE.OctahedronGeometry(0.18, 0), 0, plazaY + 3.9, 0);

  // Two classic Plaza lamp posts flanking the kiosk
  for (const lx of [-3.35, 3.35]) {
    const ly = computeGroundHeight(lx, 0.4);
    pushGeo(
      lampGeos,
      new THREE.CylinderGeometry(0.08, 0.14, 2.55, 6),
      lx,
      ly + 1.28,
      0.4
    );
    pushGeo(goldGeos, new THREE.BoxGeometry(0.32, 0.42, 0.32), lx, ly + 2.68, 0.4);
    pushGeo(lampGeos, new THREE.ConeGeometry(0.28, 0.24, 4), lx, ly + 3.0, 0.4);
  }

  // Plaza wooden benches
  const addBench = (bx: number, bz: number, rotY: number) => {
    const gy = computeGroundHeight(bx, bz);
    pushGeo(timberGeos, new THREE.BoxGeometry(1.38, 0.1, 0.46), bx, gy + 0.44, bz, rotY);
    pushGeo(
      timberGeos,
      new THREE.BoxGeometry(1.38, 0.24, 0.08),
      bx - Math.sin(rotY) * 0.2,
      gy + 0.72,
      bz - Math.cos(rotY) * 0.2,
      rotY
    );
    pushGeo(
      timberGeos,
      new THREE.BoxGeometry(0.12, 0.44, 0.42),
      bx - Math.cos(rotY) * 0.48,
      gy + 0.22,
      bz + Math.sin(rotY) * 0.48,
      rotY
    );
    pushGeo(
      timberGeos,
      new THREE.BoxGeometry(0.12, 0.44, 0.42),
      bx + Math.cos(rotY) * 0.48,
      gy + 0.22,
      bz - Math.sin(rotY) * 0.48,
      rotY
    );
  };
  addBench(-1.75, 3.45, 0.28);
  addBench(1.75, 3.45, -0.28);

  // --- 6b. Capilla (White Village Chapel with Bell Tower & Cross) at (+4.6, -10.4) ---
  const capX = 4.6;
  const capZ = -10.4;
  const capY = computeGroundHeight(capX, capZ);
  // Main nave walls
  pushGeo(wallGeos, new THREE.BoxGeometry(3.8, 2.7, 4.6), capX, capY + 1.35, capZ);
  // Gable terracotta roof (two pitched slopes)
  pushGeo(
    roofGeos,
    new THREE.ConeGeometry(3.6, 1.85, 4),
    capX,
    capY + 3.55,
    capZ,
    Math.PI * 0.25
  );
  // Front bell tower belfry
  pushGeo(
    wallGeos,
    new THREE.BoxGeometry(1.45, 1.8, 1.35),
    capX,
    capY + 3.45,
    capZ + 1.55
  );
  pushGeo(
    roofGeos,
    new THREE.ConeGeometry(1.25, 0.95, 4),
    capX,
    capY + 4.82,
    capZ + 1.55,
    Math.PI * 0.25
  );
  // Golden bell + wooden cross
  pushGeo(
    goldGeos,
    new THREE.ConeGeometry(0.24, 0.36, 6),
    capX,
    capY + 3.55,
    capZ + 2.05
  );
  pushGeo(
    timberGeos,
    new THREE.BoxGeometry(0.12, 0.92, 0.12),
    capX,
    capY + 5.65,
    capZ + 1.55
  );
  pushGeo(
    timberGeos,
    new THREE.BoxGeometry(0.56, 0.12, 0.12),
    capX,
    capY + 5.82,
    capZ + 1.55
  );
  // Arched wooden door + stone steps
  pushGeo(
    timberGeos,
    new THREE.BoxGeometry(1.05, 1.65, 0.14),
    capX,
    capY + 0.85,
    capZ + 2.32
  );
  pushGeo(
    stoneGeos,
    new THREE.BoxGeometry(1.7, 0.22, 0.75),
    capX,
    capY + 0.11,
    capZ + 2.65
  );

  // Two secondary batched village cottages (NW near Bosque & NE below Eólicas — 0 extra draw calls)
  for (const [cx, cz, rotY] of [
    [-5.8, -8.8, 0.42],
    [13.8, -7.4, -0.68],
  ] as const) {
    const cy = computeGroundHeight(cx, cz);
    pushGeo(wallGeos, new THREE.BoxGeometry(3.2, 2.2, 2.8), cx, cy + 1.1, cz, rotY);
    pushGeo(
      roofGeos,
      new THREE.ConeGeometry(2.85, 1.45, 4),
      cx,
      cy + 2.88,
      cz,
      rotY + Math.PI * 0.25
    );
    pushGeo(
      timberGeos,
      new THREE.BoxGeometry(0.85, 1.4, 0.12),
      cx + Math.sin(rotY) * 1.42,
      cy + 0.72,
      cz + Math.cos(rotY) * 1.42,
      rotY
    );
  }

  // --- 6c. Casa de Mito Signature Details (Hammock + Pink Bougainvillea) ---
  const mitoHouseY = computeGroundHeight(-10.1, -1.6);
  // Colorful hammock slung across the front porch
  pushGeo(
    yellowFlowerMat ? yellowGeos : goldGeos,
    new THREE.BoxGeometry(0.32, 0.16, 1.35),
    -10.15,
    mitoHouseY + 0.82,
    -1.55,
    0.18,
    0.15
  );
  // Pink bougainvillea climbing cluster on Casa de Mito's front eave
  pushGeo(
    pinkGeos,
    new THREE.IcosahedronGeometry(0.46, 0),
    -10.25,
    mitoHouseY + 2.15,
    -2.55
  );
  pushGeo(
    pinkGeos,
    new THREE.IcosahedronGeometry(0.36, 0),
    -10.05,
    mitoHouseY + 1.75,
    -2.85
  );

  // --- 6d. Wooden Fence Helper ---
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
      pushGeo(timberGeos, new THREE.BoxGeometry(0.12, 0.82, 0.12), px, gy + 0.41, pz);
    }
    const mx = (x1 + x2) * 0.5;
    const mz = (z1 + z2) * 0.5;
    const my = computeGroundHeight(mx, mz);
    pushGeo(timberGeos, new THREE.BoxGeometry(0.08, 0.1, len), mx, my + 0.62, mz, rotY);
    pushGeo(timberGeos, new THREE.BoxGeometry(0.08, 0.1, len), mx, my + 0.34, mz, rotY);
  };

  // Campo Ganadero corral fence (-15.5..-6.8, +5.8..+12.2) with gate gap on NE
  addFenceSegment(-15.5, 5.8, -9.6, 5.8);
  addFenceSegment(-15.5, 5.8, -15.5, 12.2);
  addFenceSegment(-15.5, 12.2, -6.8, 12.2);
  addFenceSegment(-6.8, 7.6, -6.8, 12.2);

  // Hay shelter inside Campo Ganadero (-14.2, +7.6) + 2 golden hay bales
  const hayY = computeGroundHeight(-14.2, 7.6);
  for (const [hx, hz] of [
    [-15.0, 6.8],
    [-13.4, 6.8],
    [-15.0, 8.4],
    [-13.4, 8.4],
  ]) {
    pushGeo(timberGeos, new THREE.BoxGeometry(0.12, 1.45, 0.12), hx, hayY + 0.72, hz);
  }
  pushGeo(
    roofGeos,
    new THREE.BoxGeometry(2.1, 0.16, 2.0),
    -14.2,
    hayY + 1.52,
    7.6,
    0,
    0.12
  );
  pushGeo(yellowGeos, new THREE.BoxGeometry(0.68, 0.52, 0.62), -14.55, hayY + 0.26, 7.55);
  pushGeo(yellowGeos, new THREE.BoxGeometry(0.68, 0.52, 0.62), -13.78, hayY + 0.26, 7.65);

  // Eólicas hillside wooden safety fence
  addFenceSegment(9.6, -11.4, 18.8, -10.8);
  // East pasture background fence
  addFenceSegment(12.2, -3.4, 18.8, -1.8);

  // --- 6e. Campos de Cultivo (+8.2..+14.2, +5.2..+10.4) ---
  addFenceSegment(8.2, 5.2, 14.2, 5.2);
  addFenceSegment(14.2, 5.2, 14.2, 10.4);
  addFenceSegment(8.2, 10.4, 14.2, 10.4);
  addFenceSegment(8.2, 7.4, 8.2, 10.4);

  const cropBaseY = computeGroundHeight(11.2, 7.8);
  pushGeo(soilGeos, new THREE.BoxGeometry(5.2, 0.12, 4.4), 11.2, cropBaseY + 0.06, 7.8);
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 5; col += 1) {
      const cx = 9.2 + col * 1.0;
      const cz = 6.2 + row * 1.05;
      const bucket = (row + col) % 3 === 0 ? yellowGeos : cropGeos;
      pushGeo(bucket, new THREE.IcosahedronGeometry(0.28, 0), cx, cropBaseY + 0.28, cz);
    }
  }

  // --- 6f. Walkable Wooden Bridge over Río Brisa (-2.0, +15.4) ---
  const bridgeX = -2.0;
  for (let i = 0; i < 9; i += 1) {
    const bz = 13.4 + i * 0.5;
    const by = computeGroundHeight(bridgeX, bz);
    pushGeo(timberGeos, new THREE.BoxGeometry(3.2, 0.14, 0.42), bridgeX, by - 0.04, bz);
  }
  for (const sx of [-1.52, 1.52]) {
    for (const pz of [13.5, 15.4, 17.3]) {
      const py = computeGroundHeight(bridgeX + sx, pz);
      pushGeo(
        timberGeos,
        new THREE.BoxGeometry(0.16, 1.05, 0.16),
        bridgeX + sx,
        py + 0.48,
        pz
      );
    }
    const midY = computeGroundHeight(bridgeX + sx, 15.4);
    pushGeo(
      timberGeos,
      new THREE.BoxGeometry(0.12, 0.12, 4.1),
      bridgeX + sx,
      midY + 0.84,
      15.4
    );
  }

  // Carved signpost at the south bridge landing (future Portal a la Plaza de la Ciencia)
  const signY = computeGroundHeight(-0.2, 19.6);
  pushGeo(timberGeos, new THREE.BoxGeometry(0.14, 1.55, 0.14), -0.2, signY + 0.78, 19.6);
  pushGeo(
    wallGeos,
    new THREE.BoxGeometry(0.95, 0.42, 0.08),
    -0.2,
    signY + 1.32,
    19.6,
    0.25
  );

  // --- 6g. Decorative Pink & Yellow Flower Bushes (Veraneras & Flores de Aldea) ---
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
    pushGeo(cropGeos, new THREE.IcosahedronGeometry(0.45, 0), fx, fy + 0.28, fz);
    pushGeo(
      isPink ? pinkGeos : yellowGeos,
      new THREE.IcosahedronGeometry(0.26, 0),
      fx + 0.15,
      fy + 0.56,
      fz + 0.1
    );
    pushGeo(
      isPink ? pinkGeos : yellowGeos,
      new THREE.IcosahedronGeometry(0.22, 0),
      fx - 0.18,
      fy + 0.48,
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

  addBatchedMesh(timberGeos, timberMat, 'AldeaBrisaTimberProps');
  addBatchedMesh(wallGeos, wallMat, 'AldeaBrisaWallProps');
  addBatchedMesh(roofGeos, roofMat, 'AldeaBrisaRoofProps');
  addBatchedMesh(stoneGeos, stoneMat, 'AldeaBrisaStoneProps');
  addBatchedMesh(goldGeos, goldMat, 'AldeaBrisaGoldAccents', false);
  addBatchedMesh(pinkGeos, pinkFlowerMat, 'AldeaBrisaPinkFlowers', false);
  addBatchedMesh(yellowGeos, yellowFlowerMat, 'AldeaBrisaYellowFlowers', false);
  addBatchedMesh(cropGeos, cropGreenMat, 'AldeaBrisaCrops', false);
  addBatchedMesh(soilGeos, timberMat, 'AldeaBrisaCropSoil', false);
  addBatchedMesh(lampGeos, stoneMat, 'AldeaBrisaLampPosts');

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

  // 7. Low Poly Cows (Campo Ganadero Holstein herd + East Pasture brown/white cows)
  const cowHerd = buildLowPolyCowHerd([
    // Campo Ganadero (SW) — 3 Holstein black & white cows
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
    // East Pasture — 2 Brown & white cows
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

  // 8. Bosque (NW) & Perimeter Instanced Low Poly Trees + Flowering Trees + River Rocks
  const rand = seededRandom(202607);
  const treeCoords: [number, number, number, string][] = [
    // Dense NW Bosque canopy
    [-18.2, -13.8, 1.35, theme.foliageTints[0]],
    [-16.4, -16.8, 1.45, theme.foliageTints[1]],
    [-13.0, -17.6, 1.32, theme.foliageTints[2]],
    [-19.6, -9.8, 1.28, theme.foliageTints[1]],
    [-16.8, -10.6, 1.4, theme.foliageTints[0]],
    [-13.6, -13.2, 1.25, theme.foliageTints[2]],
    [-10.6, -15.4, 1.3, theme.foliageTints[0]],
    [-18.8, -5.4, 1.18, theme.foliageTints[1]],
    // Flowering Corteza Amarilla (yellow) & Roble Sabana (pink) trees from the reference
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
    [9.8, 12.8, 0.98, theme.foliageTints[1]],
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
    new THREE.CylinderGeometry(0.22, 0.34, 1.85, 6),
    trunkMat,
    maxTrees
  );
  const treeCanopies = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1.38, 0),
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
    dummy.position.set(tx, gy + 0.92 * s, tz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    treeTrunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, gy + 2.38 * s, tz);
    dummy.scale.set(s * 1.08, s * 0.92, s * 1.08);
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
    dummy.position.set(rx, gy + 0.25 * s, rz);
    dummy.rotation.set(rand() * 0.5, rand() * Math.PI * 2, rand() * 0.4);
    dummy.scale.set(s * 1.25, s * 0.75, s);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
  rocks.instanceMatrix.needsUpdate = true;

  // 9. High-altitude 3D matte sky clouds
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
      // Spin the 3 NE Wind Turbines at slightly staggered speeds
      for (let i = 0; i < turbines.length; i += 1) {
        turbines[i].rotorHub.rotation.z -= dt * (0.95 + i * 0.14);
      }
      beaconObj.rotation.y = elapsed * 0.25;

      for (let i = 0; i < cottageResults.length; i += 1) {
        cottageResults[i].updateSmoke(elapsed, i);
      }
      terrain.updateWaterfallMist(elapsed);
      skyClouds.update(dt, elapsed, reducedMotion);
    },
    applyPalette(nextTheme: DioramaPaletteTheme): void {
      terrain.grassPrimaryMat.color.set(nextTheme.grassPrimary);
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
      return treeTrunks.count + treeCanopies.count + rocks.count;
    },
    dispose(): void {
      // Scoped resources disposed cleanly by WorldSceneManager
    },
  };
}
