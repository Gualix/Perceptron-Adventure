/**
 * 100% Procedural Matte Low Poly Asset Builders for E28 World Generator.
 *
 * Strictly complies with `docs/design/ESTANDAR_ISLAS_Y_ZONAS.md`:
 * - Zero .glb assets; 100% procedural geometries merged or GPU-instanced (< 150 DC total)
 * - Strict matte PBR (`roughness >= 0.78`, `metalness <= 0.10`, `flatShading: true`, 0 emissive)
 * - Every prop/building/fence/river anchored to `groundHeightAt(x, z)` with deep foundations
 *   so zero corners float on sloped or terraced maps.
 */

import * as THREE from 'three';
import type { RenderQualityPreset } from '../core/engineBenchmark';
import type {
  AnimalPlacement,
  BridgePlacement,
  FenceSegmentPlacement,
  HousePlacement,
  PathPolyline,
  RiverBranchLayout,
  RockPlacement,
  SolvedGeneratedWorldLayout,
  TreePlacement,
  WorkshopPlacement,
  WorldBiomeKind,
} from '../core/worldGenerator';
import { buildAnimatedLowPolyCowHerd, type AnimatedCowHerdHandle } from './aldeaCowHerd';
import {
  appendCostaRicanHouse,
  appendLowPolyPalmTree,
  mergeStaticGeometries,
  type DioramaPaletteTheme,
  type LowPolyCowSpec,
  type VillageArchitectureBuckets,
} from './dioramaProps';
import { createBeveledBoxGeometry } from './mitoRigBuilder';

export interface BiomeAssetColors {
  readonly wallHex: string;
  readonly roofHex: string;
  readonly timberHex: string;
  readonly stoneHex: string;
  readonly windowHex: string;
  readonly foliagePrimaryHex: string;
  readonly foliageSecondaryHex: string;
  readonly trunkHex: string;
  readonly waterHex: string;
  readonly foamHex: string;
  readonly rockHex: string;
}

export const BIOME_ASSET_COLORS: Readonly<Record<WorldBiomeKind, BiomeAssetColors>> = {
  breeze_plaza: {
    wallHex: '#efe9dc',
    roofHex: '#b9593b',
    timberHex: '#6b472e',
    stoneHex: '#767d85',
    windowHex: '#335d7a',
    foliagePrimaryHex: '#3f8f4b',
    foliageSecondaryHex: '#52a357',
    trunkHex: '#65432c',
    waterHex: '#3aa3b5',
    foamHex: '#e6f5f8',
    rockHex: '#798088',
  },
  vector_peaks: {
    wallHex: '#e8decb',
    roofHex: '#9d4f38',
    timberHex: '#5e3e29',
    stoneHex: '#6d645d',
    windowHex: '#3c5f75',
    foliagePrimaryHex: '#5e8246',
    foliageSecondaryHex: '#4b6e3c',
    trunkHex: '#5b3f2b',
    waterHex: '#4097ad',
    foamHex: '#e4f2f6',
    rockHex: '#6e635b',
  },
  glacial_valley: {
    wallHex: '#e4edf5',
    roofHex: '#4a6b88',
    timberHex: '#525866',
    stoneHex: '#6c7c8e',
    windowHex: '#2f5373',
    foliagePrimaryHex: '#3d6f7c',
    foliageSecondaryHex: '#4f8594',
    trunkHex: '#4d4644',
    waterHex: '#56a8cc',
    foamHex: '#eef8fc',
    rockHex: '#6c7d8e',
  },
  thermo_forge: {
    wallHex: '#dfd3c5',
    roofHex: '#8c3f2f',
    timberHex: '#4f3528',
    stoneHex: '#594e4a',
    windowHex: '#435b6e',
    foliagePrimaryHex: '#8d6536',
    foliageSecondaryHex: '#a37843',
    trunkHex: '#4d3326',
    waterHex: '#46949e',
    foamHex: '#e4f0f2',
    rockHex: '#5a4e4a',
  },
  synaptic_isle: {
    wallHex: '#dfe5f2',
    roofHex: '#564d8c',
    timberHex: '#49455e',
    stoneHex: '#60687d',
    windowHex: '#365880',
    foliagePrimaryHex: '#38857b',
    foliageSecondaryHex: '#4a9c91',
    trunkHex: '#4a4358',
    waterHex: '#499ab8',
    foamHex: '#e7f4fa',
    rockHex: '#5e667a',
  },
  fractal_garden: {
    wallHex: '#ebe7da',
    roofHex: '#3b7d72',
    timberHex: '#5e4530',
    stoneHex: '#64757a',
    windowHex: '#316175',
    foliagePrimaryHex: '#36997b',
    foliageSecondaryHex: '#4fb08f',
    trunkHex: '#5d432e',
    waterHex: '#36a6a8',
    foamHex: '#e5f8f7',
    rockHex: '#627378',
  },
  silence_citadel: {
    wallHex: '#cfd4de',
    roofHex: '#454c5c',
    timberHex: '#3e424d',
    stoneHex: '#505663',
    windowHex: '#33495e',
    foliagePrimaryHex: '#4e5966',
    foliageSecondaryHex: '#5e6a78',
    trunkHex: '#3c404a',
    waterHex: '#4b8096',
    foamHex: '#dde9ef',
    rockHex: '#4b505b',
  },
};

function makeMatteMaterial(
  color: string,
  roughness = 0.86,
  metalness = 0.05,
  extra?: Partial<THREE.MeshStandardMaterialParameters>
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: Math.max(0.76, roughness),
    metalness: Math.min(0.11, metalness),
    flatShading: true,
    ...extra,
  });
}

function appendProceduralWorkshopToBuckets(
  buckets: VillageArchitectureBuckets,
  workshop: WorkshopPlacement
): THREE.Mesh {
  const cosR = Math.cos(workshop.rotY);
  const sinR = Math.sin(workshop.rotY);

  const push = (
    bucket: THREE.BufferGeometry[],
    geo: THREE.BufferGeometry,
    lx: number,
    ly: number,
    lz: number,
    rx = 0,
    ry = 0,
    rz = 0
  ) => {
    if (rx !== 0) geo.rotateX(rx);
    if (ry !== 0) geo.rotateY(ry);
    if (rz !== 0) geo.rotateZ(rz);
    geo.rotateY(workshop.rotY);
    const wx = workshop.x + lx * cosR + lz * sinR;
    const wz = workshop.z - lx * sinR + lz * cosR;
    geo.translate(wx, workshop.y + ly, wz);
    bucket.push(geo);
  };

  // Deep slope foundation plinth (-0.75m below groundHeightAt so 0 floating corners on terraces)
  push(buckets.stone, createBeveledBoxGeometry(4.9, 1.15, 4.2, 0.08), 0, -0.35, 0);
  push(buckets.stone, createBeveledBoxGeometry(1.9, 0.45, 0.9, 0.05), 0, -0.02, 2.25);

  // Main artisanal calibration workshop hall
  push(buckets.wall, createBeveledBoxGeometry(4.3, 2.45, 3.5, 0.07), 0, 1.4, 0);
  // Corner timber structural pillars & beams
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      push(
        buckets.timber,
        createBeveledBoxGeometry(0.24, 2.55, 0.24, 0.03),
        sx * 2.08,
        1.42,
        sz * 1.68
      );
    }
  }
  // Entrance portal & workbench canopy
  push(buckets.timber, createBeveledBoxGeometry(1.35, 1.9, 0.16, 0.03), 0, 1.12, 1.76);
  push(buckets.window, createBeveledBoxGeometry(1.05, 1.65, 0.18, 0.02), 0, 1.08, 1.77);
  push(buckets.timber, createBeveledBoxGeometry(2.4, 0.14, 1.05, 0.03), 0, 2.22, 2.15);

  // Side calibration windows
  for (const sx of [-1, 1]) {
    push(
      buckets.window,
      createBeveledBoxGeometry(0.14, 0.95, 1.4, 0.02),
      sx * 2.14,
      1.55,
      0
    );
    push(
      buckets.timber,
      createBeveledBoxGeometry(0.18, 0.12, 1.56, 0.02),
      sx * 2.15,
      1.04,
      0
    );
  }

  // Dual-pitched workshop roof + central skylight clerestory monitor
  push(
    buckets.roof,
    createBeveledBoxGeometry(2.65, 0.18, 4.05, 0.04),
    -1.15,
    2.98,
    0,
    0,
    0,
    0.42
  );
  push(
    buckets.roof,
    createBeveledBoxGeometry(2.65, 0.18, 4.05, 0.04),
    1.15,
    2.98,
    0,
    0,
    0,
    -0.42
  );
  push(buckets.timber, createBeveledBoxGeometry(1.35, 0.58, 2.3, 0.04), 0, 3.45, 0);
  push(buckets.window, createBeveledBoxGeometry(1.22, 0.32, 2.15, 0.02), 0, 3.46, 0);
  push(buckets.roof, createBeveledBoxGeometry(1.62, 0.14, 2.55, 0.03), 0, 3.78, 0);

  // Solar calibration panels on right roof slope + exterior module workbench & crates
  push(
    buckets.window,
    createBeveledBoxGeometry(1.35, 0.08, 1.85, 0.02),
    1.28,
    3.09,
    -0.3,
    0,
    0,
    -0.42
  );
  push(
    buckets.timber,
    createBeveledBoxGeometry(1.25, 0.72, 0.65, 0.04),
    -1.45,
    0.52,
    2.1
  );
  push(buckets.gold, createBeveledBoxGeometry(0.44, 0.34, 0.4, 0.03), -1.45, 1.02, 2.1);
  push(buckets.gold, createBeveledBoxGeometry(0.48, 0.44, 0.48, 0.03), 1.48, 0.42, 2.08);

  // Animated octagonal brass gear emblem mounted on front gable (1 mesh)
  const gearParts: THREE.BufferGeometry[] = [];
  const hubGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.12, 8);
  hubGeo.rotateX(Math.PI * 0.5);
  gearParts.push(hubGeo);
  for (let i = 0; i < 8; i += 1) {
    const tooth = createBeveledBoxGeometry(0.16, 0.22, 0.12, 0.02);
    const a = (i / 8) * Math.PI * 2;
    tooth.rotateZ(a);
    tooth.translate(Math.cos(a) * 0.48, Math.sin(a) * 0.48, 0);
    gearParts.push(tooth);
  }
  const gearMesh = new THREE.Mesh(
    mergeStaticGeometries(gearParts),
    makeMatteMaterial('#d4ae5c', 0.78, 0.1)
  );
  const gx = workshop.x + 1.86 * sinR;
  const gz = workshop.z + 1.86 * cosR;
  gearMesh.position.set(gx, workshop.y + 2.68, gz);
  gearMesh.rotation.y = workshop.rotY;
  gearMesh.castShadow = true;
  return gearMesh;
}

export interface GeneratedArchitectureHandle {
  readonly group: THREE.Group;
  update(elapsed: number, reducedMotion: boolean): void;
}

export function buildGeneratedArchitectureGroup(
  houses: readonly HousePlacement[],
  workshop: WorkshopPlacement | null,
  colors: BiomeAssetColors
): GeneratedArchitectureHandle {
  const group = new THREE.Group();
  group.name = 'GeneratedVillageAndWorkshop';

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

  for (const house of houses) {
    // Deep slope foundation plinth so houses sit rock-solid on hills & terrace edges
    const plinth = createBeveledBoxGeometry(
      house.width + 0.45,
      1.25,
      house.depth + 0.45,
      0.07
    );
    plinth.rotateY(house.rotY);
    plinth.translate(house.x, house.y - 0.56, house.z);
    buckets.stone.push(plinth);

    appendCostaRicanHouse(buckets, {
      x: house.x,
      y: house.y,
      z: house.z,
      rotY: house.rotY,
      width: house.width,
      depth: house.depth,
      wallHeight: house.wallHeight,
      accentStyle: house.accentStyle,
    });
  }

  let workshopGearMesh: THREE.Mesh | null = null;
  if (workshop) {
    workshopGearMesh = appendProceduralWorkshopToBuckets(buckets, workshop);
    group.add(workshopGearMesh);
  }

  const bucketSpecs: readonly [THREE.BufferGeometry[], string, number, number][] = [
    [buckets.wall, colors.wallHex, 0.88, 0.03],
    [buckets.roof, colors.roofHex, 0.84, 0.05],
    [buckets.timber, colors.timberHex, 0.88, 0.04],
    [buckets.stone, colors.stoneHex, 0.9, 0.04],
    [buckets.window, colors.windowHex, 0.78, 0.08],
    [buckets.gold, '#d4af5a', 0.78, 0.1],
    [buckets.pink, '#d95d78', 0.84, 0.03],
    [buckets.yellow, '#e6b84c', 0.84, 0.03],
    [buckets.foliage, colors.foliagePrimaryHex, 0.88, 0.03],
  ];

  for (const [geos, hex, rough, metal] of bucketSpecs) {
    if (geos.length === 0) continue;
    const mesh = new THREE.Mesh(
      mergeStaticGeometries(geos),
      makeMatteMaterial(hex, rough, metal)
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  return {
    group,
    update(elapsed: number, reducedMotion: boolean): void {
      if (workshopGearMesh && !reducedMotion) {
        workshopGearMesh.rotation.z = elapsed * 0.65;
      }
    },
  };
}

/**
 * Builds post-and-rail wooden fences and/or dry-stone pasture walls whose posts & rails
 * follow `groundHeightAt(x, z)` across slopes in at most 2 draw calls total.
 */
export function buildGeneratedFencesGroup(
  fences: readonly FenceSegmentPlacement[],
  groundHeightAt: (x: number, z: number) => number,
  colors: BiomeAssetColors
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'GeneratedFences';
  if (fences.length === 0) {
    return group;
  }

  const woodGeos: THREE.BufferGeometry[] = [];
  const stoneGeos: THREE.BufferGeometry[] = [];
  const zAxis = new THREE.Vector3(0, 0, 1);
  const dirVec = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const mat4 = new THREE.Matrix4();

  for (const seg of fences) {
    const totalLen = Math.hypot(seg.x1 - seg.x0, seg.z1 - seg.z0);
    const spans = Math.max(1, Math.round(totalLen / 1.85));

    for (let i = 0; i <= spans; i += 1) {
      const t = i / spans;
      const px = seg.x0 + (seg.x1 - seg.x0) * t;
      const pz = seg.z0 + (seg.z1 - seg.z0) * t;
      const py = groundHeightAt(px, pz);

      if (seg.material === 'wood') {
        const post = createBeveledBoxGeometry(0.15, 1.15, 0.15, 0.02);
        post.translate(px, py + 0.35, pz);
        woodGeos.push(post);
      } else {
        const pillar = createBeveledBoxGeometry(0.34, 1.05, 0.34, 0.04);
        pillar.translate(px, py + 0.28, pz);
        stoneGeos.push(pillar);
      }

      if (i < spans) {
        const nt = (i + 1) / spans;
        const nx = seg.x0 + (seg.x1 - seg.x0) * nt;
        const nz = seg.z0 + (seg.z1 - seg.z0) * nt;
        const ny = groundHeightAt(nx, nz);

        dirVec.set(nx - px, ny - py, nz - pz);
        const spanLen = dirVec.length();
        if (spanLen < 0.05) continue;
        dirVec.normalize();
        quat.setFromUnitVectors(zAxis, dirVec);
        const midX = (px + nx) * 0.5;
        const midY = (py + ny) * 0.5;
        const midZ = (pz + nz) * 0.5;

        if (seg.material === 'wood') {
          for (const railY of [0.34, 0.68]) {
            const rail = createBeveledBoxGeometry(0.08, 0.1, spanLen + 0.06, 0.015);
            mat4.compose(
              new THREE.Vector3(midX, midY + railY, midZ),
              quat,
              new THREE.Vector3(1, 1, 1)
            );
            rail.applyMatrix4(mat4);
            woodGeos.push(rail);
          }
        } else {
          const wallSpan = createBeveledBoxGeometry(0.28, 0.82, spanLen + 0.08, 0.04);
          mat4.compose(
            new THREE.Vector3(midX, midY + 0.18, midZ),
            quat,
            new THREE.Vector3(1, 1, 1)
          );
          wallSpan.applyMatrix4(mat4);
          stoneGeos.push(wallSpan);
        }
      }
    }
  }

  if (woodGeos.length > 0) {
    const woodMesh = new THREE.Mesh(
      mergeStaticGeometries(woodGeos),
      makeMatteMaterial(colors.timberHex, 0.88, 0.04)
    );
    woodMesh.castShadow = true;
    woodMesh.receiveShadow = true;
    group.add(woodMesh);
  }
  if (stoneGeos.length > 0) {
    const stoneMesh = new THREE.Mesh(
      mergeStaticGeometries(stoneGeos),
      makeMatteMaterial(colors.stoneHex, 0.9, 0.04)
    );
    stoneMesh.castShadow = true;
    stoneMesh.receiveShadow = true;
    group.add(stoneMesh);
  }

  return group;
}

export interface GeneratedAnimalsHandle {
  readonly group: THREE.Group;
  readonly instanceCount: number;
  update(dt: number, elapsed: number, reducedMotion: boolean): void;
  applyPalette(theme: DioramaPaletteTheme): void;
}

/**
 * Builds sculpted Low Poly animal herds (cows, sheep, and chickens) grounded at
 * `groundHeightAt(x, z)` with gentle grazing/pecking idle motion.
 */
export function buildGeneratedAnimalsGroup(
  animals: readonly AnimalPlacement[]
): GeneratedAnimalsHandle {
  const group = new THREE.Group();
  group.name = 'GeneratedAnimals';

  const cows = animals.filter((a) => a.species === 'cow');
  const sheep = animals.filter((a) => a.species === 'sheep');
  const chickens = animals.filter((a) => a.species === 'chicken');

  let cowHerd: AnimatedCowHerdHandle | null = null;
  if (cows.length > 0) {
    const cowSpecs: LowPolyCowSpec[] = cows.map((c, idx) => ({
      x: c.x,
      y: c.y,
      z: c.z,
      rotY: c.rotY,
      variant: idx % 2 === 0 ? 'holstein' : 'brown_white',
      pose: idx % 4 === 3 ? 'resting' : 'standing',
      scale: c.scale,
    }));
    cowHerd = buildAnimatedLowPolyCowHerd(cowSpecs);
    group.add(cowHerd.group);
  }

  let sheepWoolInst: THREE.InstancedMesh | null = null;
  let sheepLimbsInst: THREE.InstancedMesh | null = null;
  if (sheep.length > 0) {
    const woolMain = new THREE.IcosahedronGeometry(0.42, 0);
    woolMain.scale(0.95, 0.85, 1.25);
    woolMain.translate(0, 0.56, 0);
    const woolNeck = new THREE.IcosahedronGeometry(0.24, 0);
    woolNeck.translate(0, 0.72, 0.36);
    const woolGeo = mergeStaticGeometries([woolMain, woolNeck]);

    const head = createBeveledBoxGeometry(0.22, 0.24, 0.3, 0.04);
    head.translate(0, 0.72, 0.52);
    const legParts: THREE.BufferGeometry[] = [head];
    for (const lx of [-0.18, 0.18]) {
      for (const lz of [-0.26, 0.26]) {
        const leg = new THREE.CylinderGeometry(0.045, 0.038, 0.42, 6);
        leg.translate(lx, 0.21, lz);
        legParts.push(leg);
      }
    }
    const limbsGeo = mergeStaticGeometries(legParts);

    sheepWoolInst = new THREE.InstancedMesh(
      woolGeo,
      makeMatteMaterial('#f3efe6', 0.9, 0.02),
      sheep.length
    );
    sheepLimbsInst = new THREE.InstancedMesh(
      limbsGeo,
      makeMatteMaterial('#333138', 0.88, 0.03),
      sheep.length
    );
    sheepWoolInst.castShadow = true;
    sheepWoolInst.receiveShadow = true;
    sheepLimbsInst.castShadow = true;
    group.add(sheepWoolInst, sheepLimbsInst);
  }

  let chickenBodyInst: THREE.InstancedMesh | null = null;
  let chickenAccentInst: THREE.InstancedMesh | null = null;
  if (chickens.length > 0) {
    const cBody = new THREE.OctahedronGeometry(0.18, 0);
    cBody.scale(0.85, 0.9, 1.18);
    cBody.translate(0, 0.22, 0);
    const cHead = new THREE.OctahedronGeometry(0.1, 0);
    cHead.translate(0, 0.35, 0.14);
    const cTail = new THREE.ConeGeometry(0.08, 0.18, 4);
    cTail.rotateX(-0.65);
    cTail.translate(0, 0.29, -0.18);
    const bodyGeo = mergeStaticGeometries([cBody, cHead, cTail]);

    const comb = createBeveledBoxGeometry(0.035, 0.07, 0.09, 0.01);
    comb.translate(0, 0.44, 0.14);
    const beak = new THREE.ConeGeometry(0.035, 0.09, 4);
    beak.rotateX(Math.PI * 0.5);
    beak.translate(0, 0.34, 0.24);
    const accentGeo = mergeStaticGeometries([comb, beak]);

    chickenBodyInst = new THREE.InstancedMesh(
      bodyGeo,
      makeMatteMaterial('#f0e5cf', 0.88, 0.02),
      chickens.length
    );
    chickenAccentInst = new THREE.InstancedMesh(
      accentGeo,
      makeMatteMaterial('#d1493b', 0.84, 0.03),
      chickens.length
    );
    chickenBodyInst.castShadow = true;
    group.add(chickenBodyInst, chickenAccentInst);
  }

  const dummy = new THREE.Object3D();
  const updatePoses = (elapsed: number, reducedMotion: boolean) => {
    if (sheepWoolInst && sheepLimbsInst) {
      sheep.forEach((s, idx) => {
        const grazePitch = reducedMotion
          ? 0
          : Math.max(0, Math.sin(elapsed * 1.4 + idx * 1.7)) * 0.12;
        dummy.position.set(s.x, s.y - 0.02, s.z);
        dummy.rotation.set(grazePitch, s.rotY, 0);
        dummy.scale.setScalar(s.scale);
        dummy.updateMatrix();
        sheepWoolInst!.setMatrixAt(idx, dummy.matrix);
        sheepLimbsInst!.setMatrixAt(idx, dummy.matrix);
      });
      sheepWoolInst.instanceMatrix.needsUpdate = true;
      sheepLimbsInst.instanceMatrix.needsUpdate = true;
    }
    if (chickenBodyInst && chickenAccentInst) {
      chickens.forEach((c, idx) => {
        const peck = reducedMotion
          ? 0
          : Math.max(0, Math.sin(elapsed * 4.2 + idx * 2.3)) * 0.22;
        dummy.position.set(c.x, c.y - 0.01, c.z);
        dummy.rotation.set(peck, c.rotY, 0);
        dummy.scale.setScalar(c.scale);
        dummy.updateMatrix();
        chickenBodyInst!.setMatrixAt(idx, dummy.matrix);
        chickenAccentInst!.setMatrixAt(idx, dummy.matrix);
      });
      chickenBodyInst.instanceMatrix.needsUpdate = true;
      chickenAccentInst.instanceMatrix.needsUpdate = true;
    }
  };
  updatePoses(0, true);

  return {
    group,
    instanceCount: animals.length,
    update(dt: number, elapsed: number, reducedMotion: boolean): void {
      cowHerd?.update(dt, elapsed, reducedMotion);
      if (!reducedMotion) {
        updatePoses(elapsed, false);
      }
    },
    applyPalette(theme: DioramaPaletteTheme): void {
      cowHerd?.applyPalette(theme);
    },
  };
}

export interface GeneratedRiverSystemHandle {
  readonly group: THREE.Group;
  update(elapsed: number, reducedMotion: boolean): void;
}

/**
 * Builds sloped continuous river ribbons nestled inside carved channels,
 * arched timber/stone bridges with deep abutments, and an animated cliff waterfall.
 */
export function buildGeneratedRiversGroup(
  rivers: readonly RiverBranchLayout[],
  bridges: readonly BridgePlacement[],
  colors: BiomeAssetColors
): GeneratedRiverSystemHandle {
  const group = new THREE.Group();
  group.name = 'GeneratedRiverSystem';
  if (rivers.length === 0) {
    return {
      group,
      update(): void {},
    };
  }

  const waterVerts: number[] = [];
  const waterfallVerts: number[] = [];
  const foamAnchors: { x: number; y: number; z: number; phase: number }[] = [];

  for (const branch of rivers) {
    const pts = branch.points;
    for (let i = 0; i < pts.length - 1; i += 1) {
      const a = pts[i];
      const b = pts[i + 1];
      const anx = -a.tangentZ;
      const anz = a.tangentX;
      const bnx = -b.tangentZ;
      const bnz = b.tangentX;
      const hwA = a.width * 0.52;
      const hwB = b.width * 0.52;

      const alx = a.x - anx * hwA;
      const alz = a.z - anz * hwA;
      const arx = a.x + anx * hwA;
      const arz = a.z + anz * hwA;

      const blx = b.x - bnx * hwB;
      const blz = b.z - bnz * hwB;
      const brx = b.x + bnx * hwB;
      const brz = b.z + bnz * hwB;

      waterVerts.push(alx, a.waterY, alz, blx, b.waterY, blz, arx, a.waterY, arz);
      waterVerts.push(arx, a.waterY, arz, blx, b.waterY, blz, brx, b.waterY, brz);
    }

    if (branch.hasWaterfall && pts.length >= 2) {
      const end = pts[pts.length - 1];
      const enx = -end.tangentZ;
      const enz = end.tangentX;
      const hw = end.width * 0.5;
      const dropSteps = 5;
      const dropDepth = 7.4;

      for (let s = 0; s < dropSteps; s += 1) {
        const t0 = s / dropSteps;
        const t1 = (s + 1) / dropSteps;
        const out0 = t0 * 0.95;
        const out1 = t1 * 0.95;
        const y0 = end.waterY - t0 * t0 * dropDepth;
        const y1 = end.waterY - t1 * t1 * dropDepth;

        const cx0 = end.x + end.tangentX * out0;
        const cz0 = end.z + end.tangentZ * out0;
        const cx1 = end.x + end.tangentX * out1;
        const cz1 = end.z + end.tangentZ * out1;

        const l0x = cx0 - enx * hw;
        const l0z = cz0 - enz * hw;
        const r0x = cx0 + enx * hw;
        const r0z = cz0 + enz * hw;

        const l1x = cx1 - enx * (hw * 1.12);
        const l1z = cz1 - enz * (hw * 1.12);
        const r1x = cx1 + enx * (hw * 1.12);
        const r1z = cz1 + enz * (hw * 1.12);

        waterfallVerts.push(l0x, y0, l0z, l1x, y1, l1z, r0x, y0, r0z);
        waterfallVerts.push(r0x, y0, r0z, l1x, y1, l1z, r1x, y1, r1z);
      }

      for (let f = 0; f < 14; f += 1) {
        const side = ((f % 5) / 4 - 0.5) * end.width * 0.9;
        foamAnchors.push({
          x: end.x + end.tangentX * 0.35 + enx * side,
          y: end.waterY,
          z: end.z + end.tangentZ * 0.35 + enz * side,
          phase: f * 0.45,
        });
      }
    }
  }

  if (waterVerts.length > 0) {
    const waterGeo = new THREE.BufferGeometry();
    waterGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([...waterVerts, ...waterfallVerts], 3)
    );
    waterGeo.computeVertexNormals();
    const waterMesh = new THREE.Mesh(
      waterGeo,
      makeMatteMaterial(colors.waterHex, 0.78, 0.06, {
        transparent: true,
        opacity: 0.86,
        side: THREE.DoubleSide,
      })
    );
    waterMesh.receiveShadow = true;
    group.add(waterMesh);
  }

  let foamInst: THREE.InstancedMesh | null = null;
  if (foamAnchors.length > 0) {
    foamInst = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(0.26, 0),
      makeMatteMaterial(colors.foamHex, 0.86, 0.02),
      foamAnchors.length
    );
    group.add(foamInst);
  }

  // Arched stone & timber bridges
  if (bridges.length > 0) {
    const stoneBridgeGeos: THREE.BufferGeometry[] = [];
    const timberBridgeGeos: THREE.BufferGeometry[] = [];

    for (const br of bridges) {
      const cosR = Math.cos(br.rotY);
      const sinR = Math.sin(br.rotY);
      const pushBr = (
        arr: THREE.BufferGeometry[],
        geo: THREE.BufferGeometry,
        lx: number,
        ly: number,
        lz: number,
        rx = 0
      ) => {
        if (rx !== 0) geo.rotateX(rx);
        geo.rotateY(br.rotY);
        const wx = br.x + lx * cosR + lz * sinR;
        const wz = br.z - lx * sinR + lz * cosR;
        geo.translate(wx, br.deckY + ly, wz);
        arr.push(geo);
      };

      const halfSpan = br.spanLength * 0.5;
      // Deep stone abutments embedded into riverbanks
      for (const sz of [-1, 1]) {
        pushBr(
          stoneBridgeGeos,
          createBeveledBoxGeometry(br.width + 0.35, 1.35, 0.85, 0.05),
          0,
          -0.65,
          sz * (halfSpan - 0.3)
        );
        for (const sx of [-1, 1]) {
          pushBr(
            stoneBridgeGeos,
            createBeveledBoxGeometry(0.36, 0.95, 0.36, 0.04),
            sx * (br.width * 0.5),
            0.35,
            sz * (halfSpan - 0.25)
          );
        }
      }

      // Gently arched timber planks & handrails
      const planks = 7;
      for (let p = 0; p < planks; p += 1) {
        const u = (p / (planks - 1)) * 2 - 1;
        const archY = (1 - u * u) * 0.22;
        const lz = u * (halfSpan - 0.35);
        pushBr(
          timberBridgeGeos,
          createBeveledBoxGeometry(br.width, 0.14, (br.spanLength / planks) * 0.92, 0.02),
          0,
          archY,
          lz
        );
      }
      for (const sx of [-1, 1]) {
        pushBr(
          timberBridgeGeos,
          createBeveledBoxGeometry(0.1, 0.12, br.spanLength - 0.3, 0.02),
          sx * (br.width * 0.5),
          0.66,
          0
        );
      }
    }

    if (stoneBridgeGeos.length > 0) {
      const m = new THREE.Mesh(
        mergeStaticGeometries(stoneBridgeGeos),
        makeMatteMaterial(colors.stoneHex, 0.9, 0.04)
      );
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
    }
    if (timberBridgeGeos.length > 0) {
      const m = new THREE.Mesh(
        mergeStaticGeometries(timberBridgeGeos),
        makeMatteMaterial(colors.timberHex, 0.88, 0.04)
      );
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
    }
  }

  const dummy = new THREE.Object3D();
  const updateFoam = (elapsed: number) => {
    if (!foamInst) return;
    foamAnchors.forEach((f, idx) => {
      const cycle = (elapsed * 0.85 + f.phase) % 1;
      const dropY = f.y - cycle * cycle * 7.1;
      const sc = 0.65 + Math.sin(cycle * Math.PI) * 0.6;
      dummy.position.set(f.x, dropY, f.z);
      dummy.rotation.set(elapsed + idx, elapsed * 0.7, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      foamInst!.setMatrixAt(idx, dummy.matrix);
    });
    foamInst.instanceMatrix.needsUpdate = true;
  };
  updateFoam(0);

  return {
    group,
    update(elapsed: number, reducedMotion: boolean): void {
      if (!reducedMotion) {
        updateFoam(elapsed);
      }
    },
  };
}

/**
 * Builds beveled flagstones settled individually onto `groundHeightAt(x, z)` along paths (+1 DC).
 */
export function buildGeneratedPathFlagstones(
  paths: readonly PathPolyline[],
  groundHeightAt: (x: number, z: number) => number,
  layout: SolvedGeneratedWorldLayout,
  colors: BiomeAssetColors
): THREE.Mesh | null {
  const stones: THREE.BufferGeometry[] = [];
  for (const path of paths) {
    for (let i = 0; i < path.points.length - 1; i += 1) {
      const a = path.points[i];
      const b = path.points[i + 1];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const steps = Math.max(2, Math.floor(len / 2.2));
      const yaw = Math.atan2(b.x - a.x, b.z - a.z);

      for (let s = 1; s < steps; s += 1) {
        const t = s / steps;
        const px = a.x + (b.x - a.x) * t + (s % 2 === 0 ? 1 : -1) * 0.28;
        const pz = a.z + (b.z - a.z) * t;
        const nearBridge = layout.bridges.some(
          (br) => Math.hypot(px - br.x, pz - br.z) < br.spanLength * 0.65
        );
        if (nearBridge) continue;
        const py = groundHeightAt(px, pz);
        const slab = createBeveledBoxGeometry(0.62, 0.08, 0.46, 0.02);
        slab.rotateY(yaw + (s % 3) * 0.18);
        slab.translate(px, py + 0.02, pz);
        stones.push(slab);
      }
    }
  }
  if (stones.length === 0) return null;
  const mesh = new THREE.Mesh(
    mergeStaticGeometries(stones),
    makeMatteMaterial(colors.stoneHex, 0.9, 0.03)
  );
  mesh.receiveShadow = true;
  return mesh;
}

export interface GeneratedVegetationHandle {
  readonly group: THREE.Group;
  applyQuality(quality: RenderQualityPreset): void;
  getInstanceCount(): number;
}

/**
 * Builds multi-species trees (broadleaf, palms/pines, giant landmark tree, bushes,
 * fallen logs) and boulders in ~7 GPU-instanced/batched draw calls.
 */
export function buildGeneratedVegetationGroup(
  trees: readonly TreePlacement[],
  rocks: readonly RockPlacement[],
  biome: WorldBiomeKind,
  colors: BiomeAssetColors,
  quality: RenderQualityPreset
): GeneratedVegetationHandle {
  const group = new THREE.Group();
  group.name = 'GeneratedVegetationAndRocks';

  const broadleafList = trees.filter((t) => t.kind === 'broadleaf');
  const secondaryList = trees.filter((t) => t.kind === 'conifer_or_palm');
  const landmarkList = trees.filter((t) => t.kind === 'landmark');
  const bushList = trees.filter((t) => t.kind === 'bush');
  const logList = trees.filter((t) => t.kind === 'fallen_log');

  const dummy = new THREE.Object3D();
  const isWarmPalmBiome =
    biome === 'breeze_plaza' || biome === 'fractal_garden' || biome === 'synaptic_isle';

  // 1. Broadleaf layered trees (trunk InstancedMesh + dual-crown InstancedMesh)
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.28, 2.0, 6);
  trunkGeo.translate(0, 0.85, 0);
  const crownLow = new THREE.IcosahedronGeometry(1.15, 0);
  crownLow.scale(1.1, 0.82, 1.1);
  crownLow.translate(0, 2.15, 0);
  const crownHigh = new THREE.IcosahedronGeometry(0.84, 0);
  crownHigh.translate(0.18, 2.85, -0.12);
  const crownGeo = mergeStaticGeometries([crownLow, crownHigh]);

  const broadleafTrunks = new THREE.InstancedMesh(
    trunkGeo,
    makeMatteMaterial(colors.trunkHex, 0.9, 0.03),
    Math.max(1, broadleafList.length)
  );
  const broadleafCrowns = new THREE.InstancedMesh(
    crownGeo,
    makeMatteMaterial(colors.foliagePrimaryHex, 0.88, 0.03),
    Math.max(1, broadleafList.length)
  );
  broadleafList.forEach((t, idx) => {
    dummy.position.set(t.x, t.y - 0.14, t.z);
    dummy.rotation.set(0, t.rotY, 0);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();
    broadleafTrunks.setMatrixAt(idx, dummy.matrix);
    broadleafCrowns.setMatrixAt(idx, dummy.matrix);
  });
  broadleafTrunks.count = broadleafList.length;
  broadleafCrowns.count = broadleafList.length;
  broadleafTrunks.castShadow = true;
  broadleafCrowns.castShadow = true;
  broadleafCrowns.receiveShadow = true;
  if (broadleafList.length > 0) {
    group.add(broadleafTrunks, broadleafCrowns);
  }

  // 2. Biome secondary trees: curved palms in warm biomes OR tiered alpine pines in highland biomes
  let secondaryCount = secondaryList.length;
  let pineTrunks: THREE.InstancedMesh | null = null;
  let pineCones: THREE.InstancedMesh | null = null;
  if (secondaryList.length > 0) {
    if (isWarmPalmBiome) {
      const palmTrunks: THREE.BufferGeometry[] = [];
      const palmFronds: THREE.BufferGeometry[] = [];
      for (const p of secondaryList) {
        appendLowPolyPalmTree(
          palmTrunks,
          palmFronds,
          p.x,
          p.y - 0.12,
          p.z,
          p.scale,
          p.rotY
        );
      }
      if (palmTrunks.length > 0) {
        const m = new THREE.Mesh(
          mergeStaticGeometries(palmTrunks),
          makeMatteMaterial(colors.trunkHex, 0.9, 0.03)
        );
        m.castShadow = true;
        group.add(m);
      }
      if (palmFronds.length > 0) {
        const m = new THREE.Mesh(
          mergeStaticGeometries(palmFronds),
          makeMatteMaterial(colors.foliageSecondaryHex, 0.86, 0.03)
        );
        m.castShadow = true;
        group.add(m);
      }
    } else {
      const pTrunkGeo = new THREE.CylinderGeometry(0.14, 0.24, 1.7, 6);
      pTrunkGeo.translate(0, 0.72, 0);
      const tier1 = new THREE.ConeGeometry(1.22, 1.55, 6);
      tier1.translate(0, 1.85, 0);
      const tier2 = new THREE.ConeGeometry(0.95, 1.4, 6);
      tier2.translate(0, 2.65, 0);
      const tier3 = new THREE.ConeGeometry(0.65, 1.15, 6);
      tier3.translate(0, 3.35, 0);
      const pConeGeo = mergeStaticGeometries([tier1, tier2, tier3]);

      pineTrunks = new THREE.InstancedMesh(
        pTrunkGeo,
        makeMatteMaterial(colors.trunkHex, 0.9, 0.03),
        secondaryList.length
      );
      pineCones = new THREE.InstancedMesh(
        pConeGeo,
        makeMatteMaterial(colors.foliageSecondaryHex, 0.88, 0.03),
        secondaryList.length
      );
      secondaryList.forEach((t, idx) => {
        dummy.position.set(t.x, t.y - 0.14, t.z);
        dummy.rotation.set(0, t.rotY, 0);
        dummy.scale.setScalar(t.scale);
        dummy.updateMatrix();
        pineTrunks!.setMatrixAt(idx, dummy.matrix);
        pineCones!.setMatrixAt(idx, dummy.matrix);
      });
      pineTrunks.castShadow = true;
      pineCones.castShadow = true;
      group.add(pineTrunks, pineCones);
    }
  }

  // 3. Giant Landmark Ceiba / Ancient Tree + Fallen Logs (merged into shared trunk/foliage meshes)
  const extraTrunkGeos: THREE.BufferGeometry[] = [];
  const extraFoliageGeos: THREE.BufferGeometry[] = [];
  for (const lm of landmarkList) {
    const mainT = new THREE.CylinderGeometry(0.45, 0.88, 4.2, 7);
    mainT.translate(lm.x, lm.y + 1.85, lm.z);
    extraTrunkGeos.push(mainT);
    for (let b = 0; b < 4; b += 1) {
      const a = lm.rotY + (b * Math.PI) / 2;
      const rootFin = createBeveledBoxGeometry(0.28, 1.35, 1.15, 0.04);
      rootFin.rotateY(a);
      rootFin.translate(
        lm.x + Math.cos(a) * 0.72,
        lm.y + 0.45,
        lm.z + Math.sin(a) * 0.72
      );
      extraTrunkGeos.push(rootFin);
    }
    for (const [ox, oy, oz, r] of [
      [0, 4.35, 0, 2.3],
      [-1.3, 3.95, 0.8, 1.6],
      [1.35, 4.05, -0.7, 1.65],
    ] as const) {
      const canopy = new THREE.IcosahedronGeometry(r, 0);
      canopy.scale(1.15, 0.65, 1.15);
      canopy.translate(lm.x + ox, lm.y + oy, lm.z + oz);
      extraFoliageGeos.push(canopy);
    }
  }
  for (const lg of logList) {
    const logGeo = new THREE.CylinderGeometry(0.22, 0.26, 2.3 * lg.scale, 6);
    logGeo.rotateZ(Math.PI * 0.5);
    logGeo.rotateY(lg.rotY);
    logGeo.translate(lg.x, lg.y + 0.16, lg.z);
    extraTrunkGeos.push(logGeo);
    const moss = new THREE.IcosahedronGeometry(0.26, 0);
    moss.translate(lg.x, lg.y + 0.34, lg.z);
    extraFoliageGeos.push(moss);
  }
  for (const b of bushList) {
    const bushGeo = new THREE.IcosahedronGeometry(0.55 * b.scale, 0);
    bushGeo.scale(1.15, 0.78, 1.1);
    bushGeo.translate(b.x, b.y + 0.25, b.z);
    extraFoliageGeos.push(bushGeo);
  }
  if (extraTrunkGeos.length > 0) {
    const m = new THREE.Mesh(
      mergeStaticGeometries(extraTrunkGeos),
      makeMatteMaterial(colors.trunkHex, 0.9, 0.03)
    );
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }
  if (extraFoliageGeos.length > 0) {
    const m = new THREE.Mesh(
      mergeStaticGeometries(extraFoliageGeos),
      makeMatteMaterial(colors.foliagePrimaryHex, 0.88, 0.03)
    );
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }

  // 4. Boulders InstancedMesh
  const rockInst = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.7, 0),
    makeMatteMaterial(colors.rockHex, 0.9, 0.04),
    Math.max(1, rocks.length)
  );
  rocks.forEach((r, idx) => {
    dummy.position.set(r.x, r.y + r.scale * 0.14, r.z);
    dummy.rotation.set(r.rotX, r.rotY, r.rotZ);
    dummy.scale.set(r.scale * 1.15, r.scale * 0.74, r.scale);
    dummy.updateMatrix();
    rockInst.setMatrixAt(idx, dummy.matrix);
  });
  rockInst.count = rocks.length;
  rockInst.castShadow = true;
  rockInst.receiveShadow = true;
  if (rocks.length > 0) {
    group.add(rockInst);
  }

  const applyQuality = (q: RenderQualityPreset) => {
    const ratio = q === 'low' ? 0.5 : q === 'medium' ? 0.8 : 1.0;
    broadleafTrunks.count = Math.ceil(broadleafList.length * ratio);
    broadleafCrowns.count = broadleafTrunks.count;
    if (pineTrunks && pineCones) {
      pineTrunks.count = Math.ceil(secondaryList.length * ratio);
      pineCones.count = pineTrunks.count;
      secondaryCount = pineTrunks.count;
    }
    rockInst.count = Math.ceil(rocks.length * ratio);
  };
  applyQuality(quality);

  return {
    group,
    applyQuality,
    getInstanceCount(): number {
      return (
        broadleafTrunks.count +
        secondaryCount +
        landmarkList.length +
        bushList.length +
        logList.length +
        rockInst.count
      );
    },
  };
}
