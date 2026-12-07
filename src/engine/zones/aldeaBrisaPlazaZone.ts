import * as THREE from 'three';
import { QUALITY_PRESETS, type RenderQualityPreset } from '../../core/engineBenchmark';
import {
  buildCompositeCottageLod,
  buildCompositeWindmillLod,
  buildHighAltitudeClouds,
  buildProceduralRootBeacon,
  buildTerracedIsland,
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
  // Static stone base & brass post are batched into E18VillageStoneProps / E18VillageBrassProps (-2 DC);
  // only the rotating resonance crystal remains an animated mesh.
  const cairnBaseY = computeGroundHeight(23.4, -1.6);
  const cairnGroup = new THREE.Group();
  cairnGroup.name = 'EastIsletWindCairn';
  cairnGroup.position.set(23.4, cairnBaseY, -1.6);

  const cairnCrystalMat = new THREE.MeshStandardMaterial({
    color: '#4ab5aa',
    roughness: 0.8,
    metalness: 0.06,
    flatShading: true,
  });
  const cairnCrystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.22, 0),
    cairnCrystalMat
  );
  cairnCrystal.scale.set(0.75, 1.45, 0.75);
  cairnCrystal.position.y = 2.08;
  cairnGroup.add(cairnCrystal);
  assetManager.trackInScope(scopeId, cairnGroup);
  root.add(cairnGroup);

  // 5b. E18 Aldea Brisa Park, Windmill Terrace, Workshop & 3D Directional Signposts
  // Batched into 6 matte shared-material meshes + 1 InstancedMesh for stepping pavers (+7 DC total)
  const e18PropGroup = new THREE.Group();
  e18PropGroup.name = 'AldeaBrisaE18VillageProps';

  const propTimberMat = new THREE.MeshStandardMaterial({
    color: '#744d2f',
    roughness: 0.85,
    metalness: 0.04,
    flatShading: true,
  });
  const propStoneMat = new THREE.MeshStandardMaterial({
    color: '#8a929a',
    roughness: 0.9,
    metalness: 0.04,
    flatShading: true,
  });
  const propFoliageMat = new THREE.MeshStandardMaterial({
    color: theme.foliageTints[1],
    roughness: 0.86,
    metalness: 0.02,
    flatShading: true,
  });
  const propAccentMat = new THREE.MeshStandardMaterial({
    color: '#c97b5d',
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
  });
  const propBrassMat = new THREE.MeshStandardMaterial({
    color: '#d4b262',
    roughness: 0.8,
    metalness: 0.12,
    flatShading: true,
  });
  const propPlaqueMat = new THREE.MeshStandardMaterial({
    color: '#e5dcc5',
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });

  const propTimberGeos: THREE.BufferGeometry[] = [];
  const propStoneGeos: THREE.BufferGeometry[] = [];
  const propFoliageGeos: THREE.BufferGeometry[] = [];
  const propAccentGeos: THREE.BufferGeometry[] = [];
  const propBrassGeos: THREE.BufferGeometry[] = [];
  const propPlaqueGeos: THREE.BufferGeometry[] = [];

  const pushTransformed = (
    bucket: THREE.BufferGeometry[],
    geo: THREE.BufferGeometry,
    wx: number,
    wy: number,
    wz: number,
    rotY = 0,
    rotZ = 0
  ) => {
    if (rotZ !== 0) geo.rotateZ(rotZ);
    if (rotY !== 0) geo.rotateY(rotY);
    geo.translate(wx, wy, wz);
    bucket.push(geo);
  };

  // Helper: Park Wooden Bench (grounded at y = groundHeightAt(x, z))
  const addParkBench = (bx: number, bz: number, rotY: number) => {
    const gy = computeGroundHeight(bx, bz);
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const toWorld = (lx: number, ly: number, lz: number): [number, number, number] => [
      bx + lx * cosR + lz * sinR,
      gy + ly,
      bz - lx * sinR + lz * cosR,
    ];
    // Seat plank
    pushTransformed(
      propTimberGeos,
      new THREE.BoxGeometry(1.36, 0.09, 0.44),
      ...toWorld(0, 0.44, 0),
      rotY
    );
    // Backrest slat
    pushTransformed(
      propTimberGeos,
      new THREE.BoxGeometry(1.36, 0.28, 0.07),
      ...toWorld(0, 0.76, -0.2),
      rotY
    );
    // Legs + backrest posts
    for (const sx of [-0.52, 0.52]) {
      pushTransformed(
        propTimberGeos,
        new THREE.BoxGeometry(0.1, 0.44, 0.38),
        ...toWorld(sx, 0.22, 0),
        rotY
      );
      pushTransformed(
        propTimberGeos,
        new THREE.BoxGeometry(0.08, 0.48, 0.08),
        ...toWorld(sx, 0.64, -0.2),
        rotY
      );
    }
    // Stone foot pads
    for (const sx of [-0.52, 0.52]) {
      pushTransformed(
        propStoneGeos,
        new THREE.BoxGeometry(0.18, 0.06, 0.46),
        ...toWorld(sx, 0.03, 0),
        rotY
      );
    }
  };

  const benchSpecs: readonly [number, number, number][] = [
    [-2.9, 1.1, Math.PI / 2],
    [-1.6, -2.5, 0.35],
    [1.75, 5.45, Math.PI / 2 - 0.14],
    [6.8, 1.1, 0.15],
    [21.2, 0.65, 2.55],
  ];
  for (const [bx, bz, rotY] of benchSpecs) {
    addParkBench(bx, bz, rotY);
  }

  // Helper: Carved 3D Directional Signpost with pointed wooden arrow plaques
  const addDirectionalSignpost = (
    sx: number,
    sz: number,
    arrows: readonly { readonly yaw: number; readonly height: number }[]
  ) => {
    const gy = computeGroundHeight(sx, sz);
    // Stone base plinth
    pushTransformed(
      propStoneGeos,
      new THREE.CylinderGeometry(0.24, 0.3, 0.22, 7),
      sx,
      gy + 0.11,
      sz
    );
    // Vertical timber post
    pushTransformed(
      propTimberGeos,
      new THREE.CylinderGeometry(0.085, 0.105, 2.15, 6),
      sx,
      gy + 1.18,
      sz
    );
    // Matte brass finial cap
    pushTransformed(
      propBrassGeos,
      new THREE.OctahedronGeometry(0.13, 0),
      sx,
      gy + 2.34,
      sz
    );

    for (const arrow of arrows) {
      const dirX = Math.sin(arrow.yaw);
      const dirZ = Math.cos(arrow.yaw);
      // Timber backing arm
      pushTransformed(
        propTimberGeos,
        new THREE.BoxGeometry(0.12, 0.24, 0.78),
        sx + dirX * 0.36,
        gy + arrow.height,
        sz + dirZ * 0.36,
        arrow.yaw
      );
      // Painted parchment plaque face + pointed arrowhead tip
      pushTransformed(
        propPlaqueGeos,
        new THREE.BoxGeometry(0.14, 0.18, 0.62),
        sx + dirX * 0.34,
        gy + arrow.height,
        sz + dirZ * 0.34,
        arrow.yaw
      );
      const tipGeo = new THREE.ConeGeometry(0.14, 0.26, 4);
      tipGeo.rotateX(Math.PI / 2);
      pushTransformed(
        propPlaqueGeos,
        tipGeo,
        sx + dirX * 0.76,
        gy + arrow.height,
        sz + dirZ * 0.76,
        arrow.yaw
      );
    }
  };

  // 4 Directional Signposts pointing accurately to real Plaza/Village landmarks
  addDirectionalSignpost(1.8, -1.9, [
    { yaw: Math.atan2(-7.5 - 1.8, -5.4 - -1.9), height: 1.98 }, // -> Windmill
    { yaw: Math.atan2(6.4 - 1.8, -8.4 - -1.9), height: 1.66 }, // -> Sendero
    { yaw: Math.atan2(17.2 - 1.8, -1.6 - -1.9), height: 1.34 }, // -> East Islet Bridge
  ]);
  addDirectionalSignpost(-2.4, 4.4, [
    { yaw: Math.atan2(-6.2 - -2.4, 4.5 - 4.4), height: 1.92 }, // -> Casa de Mito
    { yaw: Math.atan2(0 - -2.4, 0.4 - 4.4), height: 1.58 }, // -> Plaza Beacon
  ]);
  addDirectionalSignpost(3.8, -6.9, [
    { yaw: Math.atan2(6.4 - 3.8, -8.4 - -6.9), height: 1.92 }, // -> Sendero Portal
    { yaw: Math.atan2(0 - 3.8, 0.4 - -6.9), height: 1.58 }, // -> Plaza Center
  ]);
  addDirectionalSignpost(11.4, -0.35, [
    { yaw: Math.atan2(22.2 - 11.4, -1.6 - -0.35), height: 1.92 }, // -> East Satellite Islet
    { yaw: Math.atan2(0 - 11.4, 0.4 - -0.35), height: 1.58 }, // -> Plaza Center
  ]);

  // Batched East Satellite Islet Wind Cairn static masonry + brass spire
  pushTransformed(
    propStoneGeos,
    new THREE.CylinderGeometry(0.62, 0.78, 0.34, 7),
    23.4,
    cairnBaseY + 0.17,
    -1.6
  );
  pushTransformed(
    propStoneGeos,
    new THREE.CylinderGeometry(0.42, 0.56, 0.42, 7),
    23.4,
    cairnBaseY + 0.55,
    -1.6
  );
  pushTransformed(
    propStoneGeos,
    new THREE.DodecahedronGeometry(0.28, 0),
    23.4,
    cairnBaseY + 0.94,
    -1.6
  );
  pushTransformed(
    propBrassGeos,
    new THREE.CylinderGeometry(0.05, 0.06, 0.95, 6),
    23.4,
    cairnBaseY + 1.48,
    -1.6
  );

  // 6 Matte Village Timber Lamp Posts (strictly matte brass lantern housings, zero emissive/PointLight)
  const lampSpecs: readonly [number, number, number][] = [
    [-4.6, 7.6, 0.9],
    [5.9, -1.1, -1.2],
    [3.5, 7.2, 2.3],
    [-4.8, -1.8, -2.5],
    [8.8, -2.5, 0.2],
    [20.6, -3.25, 1.4],
  ];
  for (const [lx, lz, rotY] of lampSpecs) {
    const gy = computeGroundHeight(lx, lz);
    const armX = Math.sin(rotY) * 0.34;
    const armZ = Math.cos(rotY) * 0.34;
    pushTransformed(
      propStoneGeos,
      new THREE.CylinderGeometry(0.18, 0.24, 0.26, 6),
      lx,
      gy + 0.13,
      lz
    );
    pushTransformed(
      propTimberGeos,
      new THREE.CylinderGeometry(0.075, 0.1, 2.45, 6),
      lx,
      gy + 1.38,
      lz
    );
    pushTransformed(
      propTimberGeos,
      new THREE.BoxGeometry(0.1, 0.1, 0.56),
      lx + armX * 0.72,
      gy + 2.52,
      lz + armZ * 0.72,
      rotY
    );
    // Hanging matte brass lantern hood & core
    pushTransformed(
      propTimberGeos,
      new THREE.ConeGeometry(0.18, 0.16, 6),
      lx + armX * 1.15,
      gy + 2.36,
      lz + armZ * 1.15
    );
    pushTransformed(
      propBrassGeos,
      new THREE.CylinderGeometry(0.11, 0.09, 0.24, 6),
      lx + armX * 1.15,
      gy + 2.18,
      lz + armZ * 1.15
    );
  }

  // 6 Raised Octagonal Stone Flowerbed Planters with palette-reactive foliage & blossoms
  const planterSpecs: readonly [number, number][] = [
    [-2.5, -0.6],
    [2.5, -0.2],
    [-2.4, 7.6],
    [2.2, 7.6],
    [8.2, -0.3],
    [-8.8, -3.2],
  ];
  for (const [px, pz] of planterSpecs) {
    const gy = computeGroundHeight(px, pz);
    pushTransformed(
      propStoneGeos,
      new THREE.CylinderGeometry(0.56, 0.64, 0.42, 8),
      px,
      gy + 0.21,
      pz
    );
    const shrubGeo = new THREE.DodecahedronGeometry(0.42, 0);
    shrubGeo.scale(1.18, 0.76, 1.18);
    pushTransformed(propFoliageGeos, shrubGeo, px, gy + 0.58, pz);
    for (const [fx, fz] of [
      [-0.2, 0.12],
      [0.18, -0.14],
      [0.04, 0.22],
    ]) {
      pushTransformed(
        propAccentGeos,
        new THREE.OctahedronGeometry(0.11, 0),
        px + fx,
        gy + 0.84,
        pz + fz
      );
    }
  }

  // Windmill Terrace Split-Rail Wooden Fence & Grain Crates/Sacks
  const fenceArcAngles = [-2.55, -2.15, -1.75, -1.35, -0.95] as const;
  for (let i = 0; i < fenceArcAngles.length; i += 1) {
    const a = fenceArcAngles[i];
    const fx = -7.5 + Math.cos(a) * 3.55;
    const fz = -5.4 + Math.sin(a) * 3.15;
    const gy = computeGroundHeight(fx, fz);
    pushTransformed(
      propTimberGeos,
      new THREE.BoxGeometry(0.12, 0.78, 0.12),
      fx,
      gy + 0.39,
      fz
    );
    if (i < fenceArcAngles.length - 1) {
      const nextA = fenceArcAngles[i + 1];
      const nx = -7.5 + Math.cos(nextA) * 3.55;
      const nz = -5.4 + Math.sin(nextA) * 3.15;
      const mx = (fx + nx) * 0.5;
      const mz = (fz + nz) * 0.5;
      const mgy = computeGroundHeight(mx, mz);
      const span = Math.hypot(nx - fx, nz - fz);
      const railYaw = Math.atan2(nx - fx, nz - fz);
      pushTransformed(
        propTimberGeos,
        new THREE.BoxGeometry(0.08, 0.09, span),
        mx,
        mgy + 0.62,
        mz,
        railYaw
      );
      pushTransformed(
        propTimberGeos,
        new THREE.BoxGeometry(0.08, 0.09, span),
        mx,
        mgy + 0.34,
        mz,
        railYaw
      );
    }
  }
  // Grain crates & woven sacks beside Windmill plinth
  const crateGy = computeGroundHeight(-6.1, -6.7);
  pushTransformed(
    propTimberGeos,
    new THREE.BoxGeometry(0.58, 0.52, 0.58),
    -6.1,
    crateGy + 0.26,
    -6.7,
    0.3
  );
  pushTransformed(
    propPlaqueGeos,
    new THREE.DodecahedronGeometry(0.28, 0),
    -5.55,
    crateGy + 0.26,
    -6.35
  );
  pushTransformed(
    propPlaqueGeos,
    new THREE.DodecahedronGeometry(0.24, 0),
    -6.05,
    crateGy + 0.68,
    -6.68
  );

  // NE Artisan Workshop Yard (workbench, blueprint scroll, supply barrels beside NE cottage)
  const wbGy = computeGroundHeight(4.55, -4.35);
  pushTransformed(
    propTimberGeos,
    new THREE.BoxGeometry(1.38, 0.12, 0.68),
    4.55,
    wbGy + 0.82,
    -4.35,
    -0.95
  );
  for (const [lx, lz] of [
    [-0.56, -0.24],
    [0.56, -0.24],
    [-0.56, 0.24],
    [0.56, 0.24],
  ]) {
    const cosW = Math.cos(-0.95);
    const sinW = Math.sin(-0.95);
    pushTransformed(
      propTimberGeos,
      new THREE.BoxGeometry(0.1, 0.82, 0.1),
      4.55 + lx * cosW + lz * sinW,
      wbGy + 0.41,
      -4.35 - lx * sinW + lz * cosW,
      -0.95
    );
  }
  pushTransformed(
    propPlaqueGeos,
    new THREE.BoxGeometry(0.62, 0.03, 0.42),
    4.55,
    wbGy + 0.9,
    -4.35,
    -0.85
  );
  pushTransformed(
    propBrassGeos,
    new THREE.CylinderGeometry(0.11, 0.13, 0.16, 8),
    4.32,
    wbGy + 0.96,
    -4.08
  );
  // Two timber supply barrels beside workshop wall
  const barrelGy = computeGroundHeight(4.95, -3.1);
  pushTransformed(
    propTimberGeos,
    new THREE.CylinderGeometry(0.26, 0.28, 0.68, 8),
    4.95,
    barrelGy + 0.34,
    -3.1
  );
  const barrelHoopGeo = new THREE.TorusGeometry(0.27, 0.025, 5, 10);
  barrelHoopGeo.rotateX(Math.PI / 2);
  pushTransformed(propBrassGeos, barrelHoopGeo, 4.95, barrelGy + 0.5, -3.1);
  pushTransformed(
    propTimberGeos,
    new THREE.CylinderGeometry(0.24, 0.26, 0.62, 8),
    5.45,
    barrelGy + 0.31,
    -2.78
  );

  const commitPropBucket = (
    geos: THREE.BufferGeometry[],
    mat: THREE.MeshStandardMaterial,
    name: string,
    castShadow: boolean
  ) => {
    if (geos.length === 0) return;
    const mesh = new THREE.Mesh(mergeStaticGeometries(geos), mat);
    mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    e18PropGroup.add(mesh);
  };

  commitPropBucket(propTimberGeos, propTimberMat, 'E18VillageTimberProps', true);
  commitPropBucket(propStoneGeos, propStoneMat, 'E18VillageStoneProps', true);
  commitPropBucket(propFoliageGeos, propFoliageMat, 'E18VillagePlanterFoliage', true);
  commitPropBucket(propAccentGeos, propAccentMat, 'E18VillagePlanterBlossoms', false);
  commitPropBucket(propBrassGeos, propBrassMat, 'E18VillageBrassProps', false);
  commitPropBucket(propPlaqueGeos, propPlaqueMat, 'E18VillageSignPlaques', true);

  // 18 Instanced Park Stepping Stones / Walkway Pavers (1 InstancedMesh draw call)
  const parkPaverCoords: readonly [number, number, number][] = [
    [-2.5, 5.4, 0.62],
    [-1.6, 4.4, 0.58],
    [-0.9, 3.3, 0.55],
    [1.8, 3.2, 0.54],
    [3.5, 0.6, 0.56],
    [5.2, -0.4, 0.58],
    [7.2, -1.0, 0.56],
    [9.2, -1.4, 0.6],
    [11.2, -1.6, 0.62],
    [2.1, -3.2, 0.56],
    [3.1, -4.8, 0.56],
    [4.4, -6.1, 0.58],
    [5.4, -7.2, 0.6],
    [-2.0, -1.4, 0.56],
    [-2.9, -2.1, 0.58],
    [0.6, 6.2, 0.55],
    [1.5, 7.0, 0.54],
    [20.9, -1.6, 0.6],
  ];
  const parkPaverInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(1, 1.06, 0.08, 7),
    propStoneMat,
    parkPaverCoords.length
  );
  parkPaverInst.name = 'E18ParkSteppingPavers';
  parkPaverInst.receiveShadow = true;
  const paverDummy = new THREE.Object3D();
  parkPaverCoords.forEach(([px, pz, rad], idx) => {
    const py = computeGroundHeight(px, pz);
    paverDummy.position.set(px, py + 0.025, pz);
    paverDummy.rotation.set(0, idx * 0.7, 0);
    paverDummy.scale.set(rad, 1, rad * 0.88);
    paverDummy.updateMatrix();
    parkPaverInst.setMatrixAt(idx, paverDummy.matrix);
  });
  parkPaverInst.instanceMatrix.needsUpdate = true;
  parkPaverInst.computeBoundingSphere();
  e18PropGroup.add(parkPaverInst);

  assetManager.trackInScope(scopeId, e18PropGroup);
  root.add(e18PropGroup);

  // 6. Instanced pine trees & rocks with strict obstacle/pathway/bridge exclusion zones
  const isClearForProp = (x: number, z: number, extraPad: number): boolean => {
    const keepOutCircles: readonly [number, number, number][] = [
      [0, 0.4, 3.8], // central beacon & stone apron
      [-7.5, -5.4, 3.9], // windmill & terrace fence
      [-4.3, -3.2, 2.5], // windmill stepping stairs & inspect overlook
      [-6.2, 4.5, 3.4], // Mito's cottage
      [6.4, -4.2, 3.5], // NE workshop cottage & yard
      [-1.0, 9.6, 3.3], // south terrace cottage
      [5.4, 4.9, 4.2], // koi pond
      [-3.6, 6.1, 2.8], // Casa portal
      [6.4, -8.4, 3.0], // Sendero portal
      [0, 2.5, 2.2], // beacon inspect pad
      [22.0, -1.6, 2.4], // islet lookout inspect pad
      [23.4, -1.6, 1.8], // islet wind cairn
      [21.2, 0.65, 1.5], // islet bench
      [20.6, -3.25, 1.2], // islet lamp post
      [8.2, -0.3, 1.5], // east park planter
      [3.5, 7.2, 1.4], // south pond lamp post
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

      // Chimney smoke puffs rise strictly ABOVE the chimney rim (3.78 -> 5.28) via instanced meshes
      for (let i = 0; i < cottageResults.length; i += 1) {
        cottageResults[i].updateSmoke(elapsed, i);
      }

      // Waterfall mist puffs glide smoothly down the cascade face (1 InstancedMesh)
      islandHandle.updateWaterfallMist(elapsed);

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
      propFoliageMat.color.set(nextTheme.foliageTints[1]);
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
      return treeTrunks.count + treeCanopies.count + rocks.count + parkPaverInst.count;
    },
    dispose(): void {
      // Scoped resources disposed cleanly by WorldSceneManager
    },
  };
}
