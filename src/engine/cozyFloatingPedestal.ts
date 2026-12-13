/**
 * Reusable Cozy Low Poly Floating Island Pedestal & Rim Decoration Builder.
 *
 * Works with ANY closed 3D rim polygon (circular or arbitrarily deformed topologies)
 * and produces strictly <= 3 vertex-colored matte PBR draw calls:
 * 1. Overhanging multi-tier scalloped 3D grass turf mantle + upper-ledge moss pockets + trailing floral vines (1 Mesh)
 * 2. Stepped faceted geological cone with horizontal rock terraces, vertical stone buttresses,
 *    baked terrace-crease ambient occlusion, and twisted woody roots emerging under the topsoil (1 Mesh)
 * 3. Detached floating under-island rock/mini-islet shards (with turf caps, root tips & optional matte crystals)
 *    that bob gently in the volumetric cloud sea (1 Mesh, 0 per-frame GC).
 */

import * as THREE from 'three';
import {
  COZY_BALANCED_SPRING_PALETTE,
  COZY_FLORAL_ACCENT_TOKENS,
} from '../core/cozyTerrainPalette';

export interface CozyFloatingPedestalPalette {
  readonly turfTopHex: string;
  readonly turfMidHex: string;
  readonly turfShadeHex: string;
  readonly vineLeafHex?: string;
  readonly floralBudHex?: string;
  readonly buttressStoneHex?: string;
  readonly rootWoodHex?: string;
  readonly strataHexes: readonly [string, string, string, string];
  readonly crystalAccentHex?: string;
}

export interface BuildCozyFloatingPedestalOptions {
  /** Closed counter-clockwise or clockwise loop of outer rim 3D vertices. */
  readonly rimPoints: readonly THREE.Vector3[];
  /**
   * Optional explicit seam ring (same vertex count as `rimPoints`) for 1:1 watertight stitching
   * underneath an existing terrain skirt (e.g., Aldea Brisa 76-segment skirt).
   */
  readonly seamPoints?: readonly THREE.Vector3[];
  /** Deterministic integer seed for organic festoons, vine garlands, buttresses, roots & under-shards. */
  readonly seed?: number;
  /** Initial Cozy palette tokens for turf, vines, buttresses, roots, strata, and optional crystals. */
  readonly palette: CozyFloatingPedestalPalette;
  /** Whether to build the full watertight stepped multi-strata cliff cone underneath `rimPoints`. */
  readonly includeCliffSpire?: boolean;
  /** Whether to include tiny spring blossom buds on a subset of hanging rim vines. */
  readonly floralVines?: boolean;
  /** Number of detached floating rock/mini-islet fragments underneath the island (default 12). */
  readonly underShardCount?: number;
  /** Vertical depth scale multiplier for larger/smaller island tiers (default 1.0). */
  readonly depthScale?: number;
  /** Optional predicate to skip overhanging turf, roots & vines inside carved river/waterfall notches. */
  readonly shouldSkipRimPoint?: (x: number, z: number, angleRad: number) => boolean;
  /** Optional custom mesh names for scene inspection & tests. */
  readonly overhangMeshName?: string;
  readonly cliffMeshName?: string;
  readonly shardsMeshName?: string;
}

export interface CozyFloatingPedestalHandle {
  readonly group: THREE.Group;
  readonly overhangMesh: THREE.Mesh;
  readonly cliffMesh: THREE.Mesh | null;
  readonly shardsMesh: THREE.Mesh;
  update(elapsedSec: number, reducedMotion: boolean): void;
  applyPalette(nextPalette: CozyFloatingPedestalPalette): void;
}

type ColorRole =
  | 'turf_top'
  | 'turf_mid'
  | 'turf_shade'
  | 'vine_leaf'
  | 'vine_bud'
  | 'strata_0'
  | 'strata_1'
  | 'strata_2'
  | 'strata_3'
  | 'crystal'
  | 'buttress_stone'
  | 'root_wood';

const ROLE_TO_ID: Readonly<Record<ColorRole, number>> = {
  turf_top: 0,
  turf_mid: 1,
  turf_shade: 2,
  vine_leaf: 3,
  vine_bud: 4,
  strata_0: 5,
  strata_1: 6,
  strata_2: 7,
  strata_3: 8,
  crystal: 9,
  buttress_stone: 10,
  root_wood: 11,
};

interface TaggedTriangleAccumulator {
  readonly positions: number[];
  readonly roleIds: number[];
  readonly shades: number[];
  readonly aos: number[];
}

function createAccumulator(): TaggedTriangleAccumulator {
  return { positions: [], roleIds: [], shades: [], aos: [] };
}

function pushTaggedTri(
  acc: TaggedTriangleAccumulator,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cx: number,
  cy: number,
  cz: number,
  role: ColorRole,
  shade = 1.0,
  aoA = 1.0,
  aoB = aoA,
  aoC = aoA
): void {
  acc.positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
  const id = ROLE_TO_ID[role];
  acc.roleIds.push(id, id, id);
  acc.shades.push(shade, shade, shade);
  acc.aos.push(aoA, aoB, aoC);
}

function appendGeometryAsTaggedTriangles(
  acc: TaggedTriangleAccumulator,
  rawGeo: THREE.BufferGeometry,
  role: ColorRole,
  baseShade = 1.0,
  shadeJitter = 0.08,
  rand?: () => number,
  ao = 1.0
): void {
  const geo = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo;
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const triCount = Math.floor(pos.count / 3);
  for (let t = 0; t < triCount; t += 1) {
    const i0 = t * 3;
    const i1 = i0 + 1;
    const i2 = i0 + 2;
    const jit = rand ? (rand() - 0.5) * shadeJitter : ((t % 5) - 2) * 0.018;
    pushTaggedTri(
      acc,
      pos.getX(i0),
      pos.getY(i0),
      pos.getZ(i0),
      pos.getX(i1),
      pos.getY(i1),
      pos.getZ(i1),
      pos.getX(i2),
      pos.getY(i2),
      pos.getZ(i2),
      role,
      Math.max(0.74, Math.min(1.16, baseShade + jit)),
      ao
    );
  }
  if (geo !== rawGeo) {
    geo.dispose();
  }
  rawGeo.dispose();
}

/**
 * Appends a multi-segment tapered 3D root tendril or angular rock buttress rib along a polyline.
 */
function appendTaperedTubePolyline(
  acc: TaggedTriangleAccumulator,
  pts: readonly THREE.Vector3[],
  radii: readonly number[],
  sides: number,
  role: ColorRole,
  baseShade: number,
  rand: () => number,
  topAo = 0.84
): void {
  if (pts.length < 2) return;
  const upRef = new THREE.Vector3(0, 1, 0);
  const altRef = new THREE.Vector3(1, 0, 0);
  const tangent = new THREE.Vector3();
  const sideVec = new THREE.Vector3();
  const binorm = new THREE.Vector3();

  const rings: THREE.Vector3[][] = [];
  for (let i = 0; i < pts.length; i += 1) {
    if (i === 0) {
      tangent.subVectors(pts[1], pts[0]);
    } else if (i === pts.length - 1) {
      tangent.subVectors(pts[i], pts[i - 1]);
    } else {
      tangent.subVectors(pts[i + 1], pts[i - 1]);
    }
    if (tangent.lengthSq() < 1e-6) {
      tangent.set(0, -1, 0);
    } else {
      tangent.normalize();
    }
    const ref = Math.abs(tangent.dot(upRef)) > 0.9 ? altRef : upRef;
    sideVec.crossVectors(tangent, ref).normalize();
    binorm.crossVectors(sideVec, tangent).normalize();

    const r = radii[i] ?? 0.08;
    const ring: THREE.Vector3[] = [];
    for (let s = 0; s < sides; s += 1) {
      const a = (s / sides) * Math.PI * 2;
      const ca = Math.cos(a) * r;
      const sa = Math.sin(a) * r;
      ring.push(
        new THREE.Vector3(
          pts[i].x + sideVec.x * ca + binorm.x * sa,
          pts[i].y + sideVec.y * ca + binorm.y * sa,
          pts[i].z + sideVec.z * ca + binorm.z * sa
        )
      );
    }
    rings.push(ring);
  }

  for (let i = 0; i < rings.length - 1; i += 1) {
    const r0 = rings[i];
    const r1 = rings[i + 1];
    const ao0 = i === 0 ? topAo : 1.0;
    const ao1 = 1.0;
    for (let s = 0; s < sides; s += 1) {
      const next = (s + 1) % sides;
      const a = r0[s];
      const b = r0[next];
      const c = r1[s];
      const d = r1[next];
      const sh = baseShade + (rand() - 0.5) * 0.09;
      pushTaggedTri(
        acc,
        a.x,
        a.y,
        a.z,
        b.x,
        b.y,
        b.z,
        d.x,
        d.y,
        d.z,
        role,
        sh,
        ao0,
        ao0,
        ao1
      );
      pushTaggedTri(
        acc,
        a.x,
        a.y,
        a.z,
        d.x,
        d.y,
        d.z,
        c.x,
        c.y,
        c.z,
        role,
        sh * 0.97,
        ao0,
        ao1,
        ao1
      );
    }
  }

  // Tapered bottom tip cap
  const lastRing = rings[rings.length - 1];
  const lastPt = pts[pts.length - 1];
  const tip = new THREE.Vector3(
    lastPt.x + tangent.x * (radii[radii.length - 1] ?? 0.06) * 1.35,
    lastPt.y + tangent.y * (radii[radii.length - 1] ?? 0.06) * 1.35,
    lastPt.z + tangent.z * (radii[radii.length - 1] ?? 0.06) * 1.35
  );
  for (let s = 0; s < sides; s += 1) {
    const next = (s + 1) % sides;
    const a = lastRing[s];
    const b = lastRing[next];
    pushTaggedTri(
      acc,
      a.x,
      a.y,
      a.z,
      b.x,
      b.y,
      b.z,
      tip.x,
      tip.y,
      tip.z,
      role,
      baseShade * 0.92,
      1.0
    );
  }
}

interface RecolorableTaggedMesh {
  readonly mesh: THREE.Mesh;
  recolor(palette: CozyFloatingPedestalPalette): void;
}

function finalizeTaggedMesh(
  acc: TaggedTriangleAccumulator,
  name: string,
  material: THREE.MeshStandardMaterial,
  initialPalette: CozyFloatingPedestalPalette
): RecolorableTaggedMesh {
  const vertCount = acc.positions.length / 3;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(acc.positions, 3));
  const colorArray = new Float32Array(vertCount * 3);
  const colorAttr = new THREE.BufferAttribute(colorArray, 3);
  geo.setAttribute('color', colorAttr);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  const normAttr = geo.getAttribute('normal') as THREE.BufferAttribute;
  const sunBiases = new Float32Array(vertCount);
  const underBounceBiases = new Float32Array(vertCount);
  for (let v = 0; v < vertCount; v += 1) {
    const nx = normAttr.getX(v);
    const ny = normAttr.getY(v);
    const nz = normAttr.getZ(v);
    sunBiases[v] = THREE.MathUtils.clamp(nx * 0.42 + ny * 0.46 + nz * 0.3, -0.26, 0.26);
    underBounceBiases[v] = THREE.MathUtils.clamp(-ny * 0.55 - nx * 0.15, 0, 0.45);
  }

  const roleIds = Uint8Array.from(acc.roleIds);
  const shades = Float32Array.from(acc.shades);
  const aos = Float32Array.from(acc.aos);
  const roleColors: THREE.Color[] = Array.from({ length: 12 }, () => new THREE.Color());
  const warmAmberBounce = new THREE.Color('#f4bc86');
  const lavenderCreaseTint = new THREE.Color('#6f5e73');
  const tmp = new THREE.Color();

  const recolor = (pal: CozyFloatingPedestalPalette) => {
    roleColors[0].set(pal.turfTopHex);
    roleColors[1].set(pal.turfMidHex);
    roleColors[2].set(pal.turfShadeHex);
    roleColors[3].set(pal.vineLeafHex ?? pal.turfMidHex).offsetHSL(0.01, 0.05, -0.03);
    roleColors[4].set(pal.floralBudHex ?? COZY_FLORAL_ACCENT_TOKENS.sakuraPink);
    roleColors[5].set(pal.strataHexes[0]);
    roleColors[6].set(pal.strataHexes[1]);
    roleColors[7].set(pal.strataHexes[2]);
    roleColors[8].set(pal.strataHexes[3]);
    roleColors[9].set(pal.crystalAccentHex ?? '#52c4cc');
    roleColors[10].set(pal.buttressStoneHex ?? '#a59789').lerp(roleColors[6], 0.32);
    roleColors[11].set(pal.rootWoodHex ?? '#6e472b');

    for (let v = 0; v < vertCount; v += 1) {
      tmp.copy(roleColors[roleIds[v]]);
      const ao = aos[v];
      if (ao < 0.995) {
        tmp.lerp(lavenderCreaseTint, (1 - ao) * 0.42);
      }
      const underWarm = underBounceBiases[v];
      if (underWarm > 0.04 && roleIds[v] >= 5 && roleIds[v] !== 9) {
        tmp.lerp(warmAmberBounce, underWarm * 0.16);
      }
      const factor = Math.max(
        0.64,
        Math.min(1.18, (shades[v] + sunBiases[v] * 0.22) * ao)
      );
      tmp.multiplyScalar(factor);
      colorArray[v * 3] = tmp.r;
      colorArray[v * 3 + 1] = tmp.g;
      colorArray[v * 3 + 2] = tmp.b;
    }
    colorAttr.needsUpdate = true;
  };

  recolor(initialPalette);
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name;
  return { mesh, recolor };
}

function seededRng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

/**
 * Default Cozy Low Poly pedestal palette aligned with "Equilibrio Clásica Acogedora + Primavera Viva".
 */
export function createDefaultCozyPedestalPalette(
  overrides: Partial<CozyFloatingPedestalPalette> = {}
): CozyFloatingPedestalPalette {
  return {
    turfTopHex: COZY_BALANCED_SPRING_PALETTE.warmGreen,
    turfMidHex: COZY_BALANCED_SPRING_PALETTE.meadowGreen,
    turfShadeHex: COZY_BALANCED_SPRING_PALETTE.oliveGreen,
    vineLeafHex: '#5b8f39',
    floralBudHex: COZY_FLORAL_ACCENT_TOKENS.sakuraPink,
    buttressStoneHex: '#a59789',
    rootWoodHex: '#6e472b',
    strataHexes: ['#b87c54', '#9c6445', '#7d503c', '#5c3c33'],
    ...overrides,
  };
}

/**
 * Builds the Cozy Low Poly floating island pedestal decoration suite:
 * - Multi-tier scalloped overhanging 3D grass turf mantle + moss pockets + trailing hanging vines
 * - Optional watertight stepped faceted cliff cone with stone buttresses & emerging woody roots
 * - Detached floating under-island rock & mini-islet shards (with turf caps, root tips & crystals)
 */
export function buildCozyFloatingPedestal(
  options: BuildCozyFloatingPedestalOptions
): CozyFloatingPedestalHandle {
  const {
    rimPoints,
    seamPoints,
    seed = 202604,
    palette,
    includeCliffSpire = false,
    floralVines = true,
    underShardCount = 12,
    depthScale = 1.0,
    shouldSkipRimPoint,
    overhangMeshName = 'CozyFloatingRimOverhang',
    cliffMeshName = 'CozyFloatingCliffSpire',
    shardsMeshName = 'CozyFloatingUnderShards',
  } = options;

  const rand = seededRng(seed);
  const group = new THREE.Group();
  group.name = 'CozyFloatingPedestalGroup';

  const n = rimPoints.length;
  let centroidX = 0;
  let centroidZ = 0;
  let minRimY = Infinity;
  let avgRadius = 0;
  for (const p of rimPoints) {
    centroidX += p.x;
    centroidZ += p.z;
    if (p.y < minRimY) minRimY = p.y;
  }
  centroidX /= Math.max(1, n);
  centroidZ /= Math.max(1, n);
  if (!Number.isFinite(minRimY)) minRimY = 0;

  for (const p of rimPoints) {
    avgRadius += Math.hypot(p.x - centroidX, p.z - centroidZ);
  }
  avgRadius /= Math.max(1, n);

  // Detect polygon winding in XZ so outward faces ALWAYS point away from the island center
  let signedArea2 = 0;
  for (let i = 0; i < n; i += 1) {
    const a = rimPoints[i];
    const b = rimPoints[(i + 1) % n];
    signedArea2 +=
      (a.x - centroidX) * (b.z - centroidZ) - (b.x - centroidX) * (a.z - centroidZ);
  }
  const flipWinding = signedArea2 < 0;
  const emitTri = (
    acc: TaggedTriangleAccumulator,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number,
    role: ColorRole,
    shade = 1.0,
    aoA = 1.0,
    aoB = aoA,
    aoC = aoA
  ) => {
    if (flipWinding) {
      pushTaggedTri(acc, ax, ay, az, cx, cy, cz, bx, by, bz, role, shade, aoA, aoC, aoB);
    } else {
      pushTaggedTri(acc, ax, ay, az, bx, by, bz, cx, cy, cz, role, shade, aoA, aoB, aoC);
    }
  };

  // Shared strict-matte vertex-colored material (roughness 0.9, metalness 0.03, 0 emissive)
  const sharedMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.03,
    flatShading: true,
  });

  // ============================================================================
  // 1. MULTI-TIER OVERHANGING 3D GRASS TURF MANTLE + MOSS + FLORAL VINES (1 DC)
  // ============================================================================
  const overhangAcc = createAccumulator();

  interface RimFrame {
    readonly px: number;
    readonly py: number;
    readonly pz: number;
    readonly dirX: number;
    readonly dirZ: number;
    readonly angle: number;
    readonly skipped: boolean;
    readonly crownX: number;
    readonly crownY: number;
    readonly crownZ: number;
    readonly outShoulderX: number;
    readonly outShoulderY: number;
    readonly outShoulderZ: number;
    readonly outLipX: number;
    readonly outLipY: number;
    readonly outLipZ: number;
    readonly tuckX: number;
    readonly tuckY: number;
    readonly tuckZ: number;
  }

  const rimFrames: RimFrame[] = [];
  for (let i = 0; i < n; i += 1) {
    const p = rimPoints[i];
    const dx = p.x - centroidX;
    const dz = p.z - centroidZ;
    const len = Math.max(0.001, Math.hypot(dx, dz));
    const dirX = dx / len;
    const dirZ = dz / len;
    const angle = Math.atan2(dz, dx);
    const skipped = shouldSkipRimPoint ? shouldSkipRimPoint(p.x, p.z, angle) : false;

    const swell = 0.31 + Math.sin(angle * 7 + seed * 0.13) * 0.07 + rand() * 0.07;
    const drop = 0.48 + Math.cos(angle * 9 - seed * 0.07) * 0.11 + (i % 2) * 0.13;
    const activeOut = skipped ? 0.03 : swell;
    const crownLift = skipped ? -0.015 : 0.06 + (i % 3 === 0 ? 0.03 : 0.01);
    const shoulderLift = skipped ? -0.03 : 0.01 - (i % 2) * 0.025;

    rimFrames.push({
      px: p.x,
      py: p.y,
      pz: p.z,
      dirX,
      dirZ,
      angle,
      skipped,
      crownX: p.x + dirX * (activeOut * 0.52),
      crownY: p.y + crownLift,
      crownZ: p.z + dirZ * (activeOut * 0.52),
      outShoulderX: p.x + dirX * activeOut,
      outShoulderY: p.y + shoulderLift,
      outShoulderZ: p.z + dirZ * activeOut,
      outLipX: p.x + dirX * (activeOut * 0.94),
      outLipY: p.y - drop,
      outLipZ: p.z + dirZ * (activeOut * 0.94),
      tuckX: p.x - dirX * 0.22,
      tuckY: p.y - drop - 0.38,
      tuckZ: p.z - dirZ * 0.22,
    });
  }

  for (let i = 0; i < n; i += 1) {
    const f0 = rimFrames[i];
    const f1 = rimFrames[(i + 1) % n];
    const shadeJit = 0.95 + ((i * 7) % 5) * 0.022;

    // Inner-to-crown rounded sod cushion (plump pillowed meadow rim)
    emitTri(
      overhangAcc,
      f0.px,
      f0.py - 0.018,
      f0.pz,
      f1.px,
      f1.py - 0.018,
      f1.pz,
      f1.crownX,
      f1.crownY,
      f1.crownZ,
      'turf_top',
      shadeJit
    );
    emitTri(
      overhangAcc,
      f0.px,
      f0.py - 0.018,
      f0.pz,
      f1.crownX,
      f1.crownY,
      f1.crownZ,
      f0.crownX,
      f0.crownY,
      f0.crownZ,
      'turf_top',
      shadeJit * 1.02
    );

    // Crown-to-outer overhanging turf roll
    emitTri(
      overhangAcc,
      f0.crownX,
      f0.crownY,
      f0.crownZ,
      f1.crownX,
      f1.crownY,
      f1.crownZ,
      f1.outShoulderX,
      f1.outShoulderY,
      f1.outShoulderZ,
      'turf_top',
      shadeJit * 0.99
    );
    emitTri(
      overhangAcc,
      f0.crownX,
      f0.crownY,
      f0.crownZ,
      f1.outShoulderX,
      f1.outShoulderY,
      f1.outShoulderZ,
      f0.outShoulderX,
      f0.outShoulderY,
      f0.outShoulderZ,
      'turf_top',
      shadeJit * 1.01
    );

    // Outer lush vertical turf mantle (outer shoulder -> outer lip)
    emitTri(
      overhangAcc,
      f0.outShoulderX,
      f0.outShoulderY,
      f0.outShoulderZ,
      f1.outShoulderX,
      f1.outShoulderY,
      f1.outShoulderZ,
      f1.outLipX,
      f1.outLipY,
      f1.outLipZ,
      'turf_mid',
      shadeJit
    );
    emitTri(
      overhangAcc,
      f0.outShoulderX,
      f0.outShoulderY,
      f0.outShoulderZ,
      f1.outLipX,
      f1.outLipY,
      f1.outLipZ,
      f0.outLipX,
      f0.outLipY,
      f0.outLipZ,
      'turf_mid',
      shadeJit * 0.97
    );

    if (!f0.skipped && !f1.skipped) {
      // Chunky 3D scalloped grass festoon tip + staggered secondary tuft!
      const midDirX = (f0.dirX + f1.dirX) * 0.5;
      const midDirZ = (f0.dirZ + f1.dirZ) * 0.5;
      const festoonDepth = 0.44 + ((i * 13) % 4) * 0.18 + rand() * 0.18;
      const asym = i % 3 === 0 ? 0.38 : i % 3 === 1 ? 0.62 : 0.5;
      const tipX = THREE.MathUtils.lerp(f0.outLipX, f1.outLipX, asym) + midDirX * 0.07;
      const tipY = Math.min(f0.outLipY, f1.outLipY) - festoonDepth;
      const tipZ = THREE.MathUtils.lerp(f0.outLipZ, f1.outLipZ, asym) + midDirZ * 0.07;
      const backMidX = (f0.tuckX + f1.tuckX) * 0.5;
      const backMidY = (f0.tuckY + f1.tuckY) * 0.5;
      const backMidZ = (f0.tuckZ + f1.tuckZ) * 0.5;

      // Primary front festoon triangle
      emitTri(
        overhangAcc,
        f0.outLipX,
        f0.outLipY,
        f0.outLipZ,
        f1.outLipX,
        f1.outLipY,
        f1.outLipZ,
        tipX,
        tipY,
        tipZ,
        'turf_mid',
        shadeJit * 0.95,
        1.0,
        1.0,
        0.92
      );
      // Sealed underside return facets with soft tucked ambient occlusion
      emitTri(
        overhangAcc,
        f0.outLipX,
        f0.outLipY,
        f0.outLipZ,
        tipX,
        tipY,
        tipZ,
        f0.tuckX,
        f0.tuckY,
        f0.tuckZ,
        'turf_shade',
        0.9,
        0.96,
        0.9,
        0.78
      );
      emitTri(
        overhangAcc,
        tipX,
        tipY,
        tipZ,
        f1.outLipX,
        f1.outLipY,
        f1.outLipZ,
        f1.tuckX,
        f1.tuckY,
        f1.tuckZ,
        'turf_shade',
        0.9,
        0.9,
        0.96,
        0.78
      );
      emitTri(
        overhangAcc,
        f0.tuckX,
        f0.tuckY,
        f0.tuckZ,
        tipX,
        tipY,
        tipZ,
        backMidX,
        backMidY,
        backMidZ,
        'turf_shade',
        0.85,
        0.78,
        0.9,
        0.76
      );
      emitTri(
        overhangAcc,
        tipX,
        tipY,
        tipZ,
        f1.tuckX,
        f1.tuckY,
        f1.tuckZ,
        backMidX,
        backMidY,
        backMidZ,
        'turf_shade',
        0.85,
        0.9,
        0.78,
        0.76
      );

      // Secondary layered overlapping grass tuft cushion every other rim span
      if (i % 2 === 0) {
        const tuftGeo = new THREE.ConeGeometry(
          0.22 + rand() * 0.08,
          0.42 + rand() * 0.16,
          5
        );
        tuftGeo.rotateX(Math.PI); // hanging downward cone tuft
        tuftGeo.rotateY(f0.angle + rand() * 0.5);
        tuftGeo.translate(
          f0.outLipX + midDirX * 0.04,
          f0.outLipY - 0.12,
          f0.outLipZ + midDirZ * 0.04
        );
        appendGeometryAsTaggedTriangles(
          overhangAcc,
          tuftGeo,
          'turf_mid',
          0.96,
          0.07,
          rand,
          0.94
        );
      }

      // Clinging moss cushions resting on upper stepped cliff shelves every ~5 segments
      if (includeCliffSpire && i % 5 === 2) {
        const shelfDrop = (1.65 + rand() * 0.35) * Math.max(0.75, depthScale);
        const mossGeo = new THREE.DodecahedronGeometry(0.32 + rand() * 0.14, 0);
        mossGeo.scale(1.28, 0.52, 0.92);
        mossGeo.rotateY(Math.atan2(midDirX, midDirZ));
        mossGeo.translate(
          (f0.px + f1.px) * 0.5 - midDirX * 0.24,
          Math.min(f0.py, f1.py) - shelfDrop,
          (f0.pz + f1.pz) * 0.5 - midDirZ * 0.24
        );
        appendGeometryAsTaggedTriangles(
          overhangAcc,
          mossGeo,
          'turf_shade',
          0.98,
          0.08,
          rand,
          0.9
        );
      }
    } else {
      // Clean sealed underside collar inside river/waterfall notch
      emitTri(
        overhangAcc,
        f0.outLipX,
        f0.outLipY,
        f0.outLipZ,
        f1.outLipX,
        f1.outLipY,
        f1.outLipZ,
        f1.tuckX,
        f1.tuckY,
        f1.tuckZ,
        'turf_shade',
        0.9,
        0.86
      );
      emitTri(
        overhangAcc,
        f0.outLipX,
        f0.outLipY,
        f0.outLipZ,
        f1.tuckX,
        f1.tuckY,
        f1.tuckZ,
        f0.tuckX,
        f0.tuckY,
        f0.tuckZ,
        'turf_shade',
        0.9,
        0.86
      );
    }

    // Trailing cliff-edge hanging vines & ivy garlands
    if (!f0.skipped && !f1.skipped && (i % 3 === 1 || (i % 4 === 0 && rand() > 0.3))) {
      const vineStrandCount = rand() > 0.5 ? 2 : 1;
      for (let st = 0; st < vineStrandCount; st += 1) {
        const lerpT = vineStrandCount === 1 ? 0.5 : 0.26 + st * 0.48;
        const baseVx = THREE.MathUtils.lerp(f0.outLipX, f1.outLipX, lerpT);
        const baseVy = THREE.MathUtils.lerp(f0.outLipY, f1.outLipY, lerpT) - 0.08;
        const baseVz = THREE.MathUtils.lerp(f0.outLipZ, f1.outLipZ, lerpT);
        const dirX = THREE.MathUtils.lerp(f0.dirX, f1.dirX, lerpT);
        const dirZ = THREE.MathUtils.lerp(f0.dirZ, f1.dirZ, lerpT);
        const leafNodes = 3 + Math.floor(rand() * 4); // 3..6 hanging leaf clusters
        const stepY = (0.35 + rand() * 0.14) * Math.max(0.75, depthScale);

        for (let ln = 0; ln < leafNodes; ln += 1) {
          const frac = ln / leafNodes;
          const inward = frac * 0.25;
          const sway = Math.sin(ln * 1.8 + i) * 0.1;
          const lx = baseVx - dirX * inward - dirZ * sway;
          const ly = baseVy - ln * stepY;
          const lz = baseVz - dirZ * inward + dirX * sway;
          const leafRadius = (0.23 - frac * 0.08) * (0.9 + rand() * 0.26);

          const leafGeo = new THREE.OctahedronGeometry(leafRadius, 0);
          leafGeo.scale(1.18, 1.44, 0.74);
          leafGeo.rotateY(Math.atan2(dirX, dirZ) + (rand() - 0.5) * 0.5);
          leafGeo.translate(lx, ly, lz);
          appendGeometryAsTaggedTriangles(
            overhangAcc,
            leafGeo,
            ln === 0 ? 'turf_mid' : 'vine_leaf',
            0.97 - frac * 0.07,
            0.08,
            rand,
            0.95
          );

          // Subtle spring blossom bud on select hanging garlands
          if (
            floralVines &&
            (ln === 1 || ln === Math.floor(leafNodes * 0.6)) &&
            (i + st) % 3 === 0
          ) {
            const budGeo = new THREE.DodecahedronGeometry(leafRadius * 0.52, 0);
            budGeo.translate(
              lx + dirX * (leafRadius * 0.58),
              ly + 0.03,
              lz + dirZ * (leafRadius * 0.58)
            );
            appendGeometryAsTaggedTriangles(
              overhangAcc,
              budGeo,
              'vine_bud',
              1.03,
              0.05,
              rand,
              1.0
            );
          }
        }
      }
    }
  }

  const overhangBuilt = finalizeTaggedMesh(
    overhangAcc,
    overhangMeshName,
    sharedMat,
    palette
  );
  // Rim mantle wraps the outer edge below the playable plateau: receiving shadows keeps full visual grounding.
  overhangBuilt.mesh.castShadow = false;
  overhangBuilt.mesh.receiveShadow = true;
  group.add(overhangBuilt.mesh);

  // ============================================================================
  // 2. STEPPED FACETED ROCK CONE + STONE BUTTRESSES + WOODY ROOTS (1 DC)
  // ============================================================================
  let cliffBuilt: RecolorableTaggedMesh | null = null;
  if (includeCliffSpire && n >= 3) {
    const cliffAcc = createAccumulator();
    const dScale = Math.max(0.72, depthScale);
    const activeSeam = seamPoints && seamPoints.length === n ? seamPoints : rimPoints;

    // 8 geological rings forming 3 distinct stepped horizontal terraces + steep faceted walls
    const strataSpecs: readonly {
      readonly radScale: number;
      readonly yDrop: number;
      readonly cragAmp: number;
      readonly yJitter: number;
      readonly role: ColorRole;
      readonly ao: number;
    }[] = [
      // Ring 0: watertight seam collar tucked cleanly inside turf skirt/rim
      {
        radScale: 0.996,
        yDrop: seamPoints ? -0.06 : 0.24,
        cragAmp: 0.0,
        yJitter: 0.0,
        role: 'strata_0',
        ao: 0.78,
      },
      // Ring 1: steep upper topsoil & root-bearing wall
      {
        radScale: 0.955,
        yDrop: 1.75 * dScale,
        cragAmp: 0.026,
        yJitter: 0.16 * dScale,
        role: 'strata_0',
        ao: 0.86,
      },
      // Ring 2: stepped horizontal terrace shelf 1 (outer -> inner bench)
      {
        radScale: 0.865,
        yDrop: 2.08 * dScale,
        cragAmp: 0.038,
        yJitter: 0.18 * dScale,
        role: 'strata_1',
        ao: 0.8,
      },
      // Ring 3: steep mid-upper terracotta & warm limestone cliff wall
      {
        radScale: 0.815,
        yDrop: 5.15 * dScale,
        cragAmp: 0.052,
        yJitter: 0.34 * dScale,
        role: 'strata_1',
        ao: 0.98,
      },
      // Ring 4: stepped horizontal terrace shelf 2
      {
        radScale: 0.705,
        yDrop: 5.55 * dScale,
        cragAmp: 0.062,
        yJitter: 0.36 * dScale,
        role: 'strata_2',
        ao: 0.81,
      },
      // Ring 5: steep lower faceted craggy cliff wall
      {
        radScale: 0.565,
        yDrop: 9.45 * dScale,
        cragAmp: 0.075,
        yJitter: 0.48 * dScale,
        role: 'strata_2',
        ao: 1.0,
      },
      // Ring 6: stepped lower ledge 3
      {
        radScale: 0.445,
        yDrop: 9.95 * dScale,
        cragAmp: 0.082,
        yJitter: 0.46 * dScale,
        role: 'strata_3',
        ao: 0.84,
      },
      // Ring 7: tapered deep floating spire collar
      {
        radScale: 0.235,
        yDrop: 13.9 * dScale,
        cragAmp: 0.095,
        yJitter: 0.5 * dScale,
        role: 'strata_3',
        ao: 0.96,
      },
    ];

    const rings: THREE.Vector3[][] = [];
    for (let rIdx = 0; rIdx < strataSpecs.length; rIdx += 1) {
      const spec = strataSpecs[rIdx];
      const ringPts: THREE.Vector3[] = [];
      for (let i = 0; i < n; i += 1) {
        const p = activeSeam[i];
        const topP = rimPoints[i];
        const dx = p.x - centroidX;
        const dz = p.z - centroidZ;
        const angle = Math.atan2(dz, dx);
        if (rIdx === 0) {
          ringPts.push(
            new THREE.Vector3(
              centroidX + dx * spec.radScale,
              p.y - spec.yDrop,
              centroidZ + dz * spec.radScale
            )
          );
        } else {
          // Pronounced faceted angular rock steps & periodic buttress ridges
          const buttressSector = i % 6 === 0 || i % 6 === 1 ? 0.048 : -0.015;
          const crag =
            1 +
            buttressSector +
            Math.sin(angle * 9 + Math.floor(rIdx * 0.5) * 2.1 + seed * 0.05) *
              spec.cragAmp +
            Math.cos(angle * 5 - rIdx * 1.1) * (spec.cragAmp * 0.72);
          const yJit =
            Math.sin(angle * 7 + Math.floor(rIdx * 0.5) * 1.8) * spec.yJitter +
            Math.cos(angle * 4 - rIdx * 1.2) * (spec.yJitter * 0.52);

          // Keep upper strata strictly tucked beneath carved riverbeds & waterfall mouths
          const minSafeTop = Math.min(p.y, topP.y) - (rIdx <= 2 ? 0.85 : 1.35);
          const baseRefY = rIdx <= 2 ? Math.min(p.y, minRimY + 0.55) : minRimY;
          ringPts.push(
            new THREE.Vector3(
              centroidX + dx * spec.radScale * crag,
              Math.min(minSafeTop, baseRefY - spec.yDrop + yJit),
              centroidZ + dz * spec.radScale * crag
            )
          );
        }
      }
      rings.push(ringPts);
    }

    for (let rIdx = 0; rIdx < rings.length - 1; rIdx += 1) {
      const upper = rings[rIdx];
      const lower = rings[rIdx + 1];
      const upperAo = strataSpecs[rIdx].ao;
      const lowerAo = strataSpecs[rIdx + 1].ao;
      const isTerraceStep = rIdx === 1 || rIdx === 3 || rIdx === 5;
      const role = strataSpecs[rIdx + 1].role;
      for (let i = 0; i < n; i += 1) {
        const next = (i + 1) % n;
        const a = upper[i];
        const b = upper[next];
        const c = lower[i];
        const d = lower[next];
        const baseStepBoost = isTerraceStep ? 1.05 : 0.91;
        const shadeA = baseStepBoost + ((i * 11 + rIdx * 5) % 7) * 0.026;
        const shadeB = baseStepBoost - 0.02 + ((i * 7 + rIdx * 3) % 7) * 0.026;
        if ((rIdx + i) % 2 === 0) {
          emitTri(
            cliffAcc,
            a.x,
            a.y,
            a.z,
            b.x,
            b.y,
            b.z,
            d.x,
            d.y,
            d.z,
            role,
            shadeA,
            upperAo,
            upperAo,
            lowerAo
          );
          emitTri(
            cliffAcc,
            a.x,
            a.y,
            a.z,
            d.x,
            d.y,
            d.z,
            c.x,
            c.y,
            c.z,
            role,
            shadeB,
            upperAo,
            lowerAo,
            lowerAo
          );
        } else {
          emitTri(
            cliffAcc,
            a.x,
            a.y,
            a.z,
            b.x,
            b.y,
            b.z,
            c.x,
            c.y,
            c.z,
            role,
            shadeA,
            upperAo,
            upperAo,
            lowerAo
          );
          emitTri(
            cliffAcc,
            b.x,
            b.y,
            b.z,
            d.x,
            d.y,
            d.z,
            c.x,
            c.y,
            c.z,
            role,
            shadeB,
            upperAo,
            lowerAo,
            lowerAo
          );
        }
      }
    }

    const apexY = minRimY - 17.6 * dScale;
    const bottomRing = rings[rings.length - 1];
    for (let i = 0; i < n; i += 1) {
      const next = (i + 1) % n;
      const a = bottomRing[i];
      const b = bottomRing[next];
      emitTri(
        cliffAcc,
        a.x,
        a.y,
        a.z,
        b.x,
        b.y,
        b.z,
        centroidX,
        apexY,
        centroidZ,
        'strata_3',
        0.88 + (i % 4) * 0.03,
        0.96,
        0.96,
        0.9
      );
    }

    // 2A. Sculpted Vertical Stone Buttresses (contrafuertes prismáticos spanning upper terrace -> lower spire)
    const radScaleFactor = Math.max(0.78, Math.min(1.45, avgRadius / 24));
    const buttressCount = Math.min(14, Math.max(8, Math.floor(n / 6)));
    for (let bIdx = 0; bIdx < buttressCount; bIdx += 1) {
      const rimIdx = Math.floor(((bIdx + 0.25) / buttressCount) * n) % n;
      const refTop = rimPoints[rimIdx];
      const topAngle = Math.atan2(refTop.z - centroidZ, refTop.x - centroidX);
      if (shouldSkipRimPoint && shouldSkipRimPoint(refTop.x, refTop.z, topAngle)) {
        continue;
      }

      const pUpper = rings[1][rimIdx];
      const pMid1 = rings[3][rimIdx];
      const pMid2 = rings[5][rimIdx];
      const pLow = rings[7][rimIdx];
      const dirX = Math.cos(topAngle);
      const dirZ = Math.sin(topAngle);

      const buttressPts = [
        new THREE.Vector3(
          pUpper.x - dirX * 0.22,
          pUpper.y - 0.15 * dScale,
          pUpper.z - dirZ * 0.22
        ),
        new THREE.Vector3(
          pMid1.x + dirX * (0.48 * radScaleFactor),
          pMid1.y + 0.35 * dScale,
          pMid1.z + dirZ * (0.48 * radScaleFactor)
        ),
        new THREE.Vector3(
          pMid2.x + dirX * (0.58 * radScaleFactor),
          pMid2.y + 0.2 * dScale,
          pMid2.z + dirZ * (0.58 * radScaleFactor)
        ),
        new THREE.Vector3(
          pLow.x + dirX * (0.18 * radScaleFactor),
          pLow.y - 0.65 * dScale,
          pLow.z + dirZ * (0.18 * radScaleFactor)
        ),
      ];
      const buttressRadii = [
        0.52 * radScaleFactor,
        0.92 * radScaleFactor,
        0.74 * radScaleFactor,
        0.28 * radScaleFactor,
      ];
      appendTaperedTubePolyline(
        cliffAcc,
        buttressPts,
        buttressRadii,
        5,
        bIdx % 3 === 0 ? 'strata_1' : 'buttress_stone',
        0.97,
        rand,
        0.82
      );
    }

    // 2B. Twisted Faceted Woody Roots emerging beneath topsoil stratum & clinging to upper cliff face
    const rootClusterCount = Math.min(18, Math.max(10, Math.floor(n / 4.5)));
    for (let r = 0; r < rootClusterCount; r += 1) {
      const rimIdx = Math.floor(((r + 0.61) / rootClusterCount) * n) % n;
      const refTop = rimPoints[rimIdx];
      const angle = Math.atan2(refTop.z - centroidZ, refTop.x - centroidX);
      if (shouldSkipRimPoint && shouldSkipRimPoint(refTop.x, refTop.z, angle)) {
        continue;
      }

      const dirX = Math.cos(angle);
      const dirZ = Math.sin(angle);
      const tanX = -dirZ;
      const tanZ = dirX;
      const pTopSoil = rings[1][rimIdx];
      const pMidWall = rings[3][rimIdx];
      const curlSign = r % 2 === 0 ? 1 : -1;
      const rootLen = 0.55 + rand() * 0.45;

      const rootPts = [
        new THREE.Vector3(
          pTopSoil.x - dirX * 0.18,
          pTopSoil.y + 0.42 * dScale,
          pTopSoil.z - dirZ * 0.18
        ),
        new THREE.Vector3(
          pTopSoil.x + dirX * (0.26 * radScaleFactor) + tanX * (0.18 * curlSign),
          pTopSoil.y - (0.55 + rand() * 0.35) * dScale,
          pTopSoil.z + dirZ * (0.26 * radScaleFactor) + tanZ * (0.18 * curlSign)
        ),
        new THREE.Vector3(
          THREE.MathUtils.lerp(pTopSoil.x, pMidWall.x, rootLen) +
            dirX * (0.28 * radScaleFactor) +
            tanX * (0.42 * curlSign),
          THREE.MathUtils.lerp(pTopSoil.y, pMidWall.y, rootLen) - 0.35 * dScale,
          THREE.MathUtils.lerp(pTopSoil.z, pMidWall.z, rootLen) +
            dirZ * (0.28 * radScaleFactor) +
            tanZ * (0.42 * curlSign)
        ),
        new THREE.Vector3(
          THREE.MathUtils.lerp(pTopSoil.x, pMidWall.x, Math.min(0.98, rootLen + 0.25)) +
            dirX * (0.08 * radScaleFactor) +
            tanX * (0.28 * curlSign),
          THREE.MathUtils.lerp(pTopSoil.y, pMidWall.y, Math.min(0.98, rootLen + 0.25)) -
            0.95 * dScale,
          THREE.MathUtils.lerp(pTopSoil.z, pMidWall.z, Math.min(0.98, rootLen + 0.25)) +
            dirZ * (0.08 * radScaleFactor) +
            tanZ * (0.28 * curlSign)
        ),
      ];
      appendTaperedTubePolyline(
        cliffAcc,
        rootPts,
        [
          0.22 * radScaleFactor,
          0.17 * radScaleFactor,
          0.11 * radScaleFactor,
          0.045 * radScaleFactor,
        ],
        5,
        'root_wood',
        0.95,
        rand,
        0.78
      );
    }

    // 2C. Angular protruding Low Poly rock outcrops & optional crystal veins along mid-cliff shelves
    const outcropCount = Math.min(14, Math.max(6, Math.floor(n / 6)));
    for (let k = 0; k < outcropCount; k += 1) {
      const rimIdx = Math.floor((k / outcropCount) * n) % n;
      const refTop = rimPoints[rimIdx];
      const topAngle = Math.atan2(refTop.z - centroidZ, refTop.x - centroidX);
      if (shouldSkipRimPoint && shouldSkipRimPoint(refTop.x, refTop.z, topAngle)) {
        continue;
      }
      const midPt = rings[4][rimIdx];
      const dx = midPt.x - centroidX;
      const dz = midPt.z - centroidZ;
      const dLen = Math.max(0.001, Math.hypot(dx, dz));
      const ux = dx / dLen;
      const uz = dz / dLen;
      const rockSize = (0.88 + rand() * 0.78) * radScaleFactor;
      const rock = new THREE.DodecahedronGeometry(rockSize, 0);
      rock.scale(1.28, 0.82 + rand() * 0.36, 0.96);
      rock.rotateY(Math.atan2(ux, uz) + rand() * 0.4);
      rock.rotateZ((rand() - 0.5) * 0.35);
      rock.translate(
        midPt.x + ux * (rockSize * 0.34),
        midPt.y + (rand() - 0.5) * 0.75,
        midPt.z + uz * (rockSize * 0.34)
      );
      appendGeometryAsTaggedTriangles(
        cliffAcc,
        rock,
        k % 3 === 0 ? 'buttress_stone' : k % 2 === 0 ? 'strata_1' : 'strata_2',
        0.96,
        0.1,
        rand,
        0.94
      );

      if (palette.crystalAccentHex && k % 2 === 0) {
        const crystal = new THREE.OctahedronGeometry(rockSize * 0.46, 0);
        crystal.scale(0.65, 1.75, 0.65);
        crystal.rotateZ(-0.45 * Math.sign(ux || 1));
        crystal.rotateX(0.35 * Math.sign(uz || 1));
        crystal.translate(
          midPt.x + ux * (rockSize * 0.85),
          midPt.y + 0.15,
          midPt.z + uz * (rockSize * 0.85)
        );
        appendGeometryAsTaggedTriangles(
          cliffAcc,
          crystal,
          'crystal',
          1.04,
          0.06,
          rand,
          1.0
        );
      }
    }

    cliffBuilt = finalizeTaggedMesh(cliffAcc, cliffMeshName, sharedMat, palette);
    // Under-island cliff spire hangs beneath the plateau into open sky and never casts plateau shadows.
    cliffBuilt.mesh.castShadow = false;
    cliffBuilt.mesh.receiveShadow = true;
    cliffBuilt.mesh.userData.watertightRim = true;
    cliffBuilt.mesh.userData.stitchedSegments = n;
    cliffBuilt.mesh.userData.terraceCount = 3;
    cliffBuilt.mesh.userData.buttressCount = buttressCount;
    cliffBuilt.mesh.userData.rootClusterCount = rootClusterCount;
    group.add(cliffBuilt.mesh);
  }

  // ============================================================================
  // 3. FLOATING UNDER-ISLAND ROCK SHARDS & MINIATURE TURF/ROOT ISLETS (1 DC)
  // ============================================================================
  const shardsAcc = createAccumulator();
  const safeShardCount = Math.max(4, underShardCount);
  const dScale = Math.max(0.75, depthScale);

  for (let s = 0; s < safeShardCount; s += 1) {
    const rimIdx = Math.floor(((s + 0.37) / safeShardCount) * n) % Math.max(1, n);
    const refRim = rimPoints[rimIdx] ?? new THREE.Vector3(avgRadius, 0, 0);
    const rx = refRim.x - centroidX;
    const rz = refRim.z - centroidZ;
    const angle = Math.atan2(rz, rx) + (rand() - 0.5) * 0.22;

    if (shouldSkipRimPoint && shouldSkipRimPoint(refRim.x, refRim.z, angle)) {
      continue;
    }

    const isMiniIslet = s % 3 === 0;
    const radialFrac = isMiniIslet ? 0.86 + rand() * 0.22 : 0.36 + rand() * 0.42;
    const baseDist = Math.max(6.5, Math.hypot(rx, rz) * radialFrac);
    const sx = centroidX + Math.cos(angle) * baseDist;
    const sz = centroidZ + Math.sin(angle) * baseDist;
    const sy = isMiniIslet
      ? minRimY - (3.5 + rand() * 2.8) * dScale
      : minRimY - (7.0 + rand() * 6.5) * dScale;
    const shardRadius =
      (isMiniIslet ? 0.98 + rand() * 0.66 : 0.56 + rand() * 0.58) *
      Math.max(0.8, Math.min(1.35, avgRadius / 24));

    if (isMiniIslet) {
      // Stepped floating mini-islet cone + lush Cozy green turf cap + dangling root tip!
      const spireRock = new THREE.ConeGeometry(shardRadius, shardRadius * 2.05, 6);
      spireRock.rotateX(Math.PI);
      spireRock.rotateY(rand() * Math.PI);
      spireRock.translate(sx, sy - shardRadius * 0.82, sz);
      appendGeometryAsTaggedTriangles(shardsAcc, spireRock, 'strata_1', 0.96, 0.1, rand);

      const turfCap = new THREE.CylinderGeometry(
        shardRadius * 0.9,
        shardRadius * 1.08,
        shardRadius * 0.38,
        6
      );
      turfCap.rotateY(rand() * Math.PI);
      turfCap.translate(sx, sy + shardRadius * 0.16, sz);
      appendGeometryAsTaggedTriangles(shardsAcc, turfCap, 'turf_top', 1.0, 0.07, rand);

      const rootTip = new THREE.ConeGeometry(shardRadius * 0.14, shardRadius * 0.95, 5);
      rootTip.rotateX(Math.PI + (rand() - 0.5) * 0.22);
      rootTip.translate(sx, sy - shardRadius * 1.95, sz);
      appendGeometryAsTaggedTriangles(shardsAcc, rootTip, 'root_wood', 0.92, 0.08, rand);
    } else {
      const shardGeo = new THREE.DodecahedronGeometry(shardRadius, 0);
      shardGeo.scale(0.92 + rand() * 0.3, 1.28 + rand() * 0.45, 0.88 + rand() * 0.28);
      shardGeo.rotateX((rand() - 0.5) * 0.5);
      shardGeo.rotateY(rand() * Math.PI * 2);
      shardGeo.translate(sx, sy, sz);
      appendGeometryAsTaggedTriangles(
        shardsAcc,
        shardGeo,
        s % 3 === 1 ? 'buttress_stone' : s % 2 === 0 ? 'strata_2' : 'strata_3',
        0.94,
        0.1,
        rand
      );
    }

    if (palette.crystalAccentHex && s % 2 === 1) {
      const crystalPrism = new THREE.OctahedronGeometry(shardRadius * 0.52, 0);
      crystalPrism.scale(0.62, 1.65, 0.62);
      crystalPrism.rotateZ((rand() - 0.5) * 0.7);
      crystalPrism.rotateX((rand() - 0.5) * 0.7);
      crystalPrism.translate(sx, sy + shardRadius * 0.55, sz);
      appendGeometryAsTaggedTriangles(
        shardsAcc,
        crystalPrism,
        'crystal',
        1.05,
        0.06,
        rand
      );
    }
  }

  if (shardsAcc.positions.length === 0) {
    const fallback = new THREE.DodecahedronGeometry(0.65, 0);
    fallback.translate(centroidX, minRimY - 8.5, centroidZ);
    appendGeometryAsTaggedTriangles(shardsAcc, fallback, 'strata_2', 0.92, 0.06, rand);
  }

  const shardsBuilt = finalizeTaggedMesh(shardsAcc, shardsMeshName, sharedMat, palette);
  shardsBuilt.mesh.castShadow = false;
  shardsBuilt.mesh.receiveShadow = true;
  group.add(shardsBuilt.mesh);

  return {
    group,
    overhangMesh: overhangBuilt.mesh,
    cliffMesh: cliffBuilt ? cliffBuilt.mesh : null,
    shardsMesh: shardsBuilt.mesh,
    update(elapsedSec: number, reducedMotion: boolean) {
      if (reducedMotion) return;
      shardsBuilt.mesh.position.y = Math.sin(elapsedSec * 0.72) * 0.24;
      shardsBuilt.mesh.rotation.y = Math.sin(elapsedSec * 0.22) * 0.018;
    },
    applyPalette(nextPalette: CozyFloatingPedestalPalette) {
      overhangBuilt.recolor(nextPalette);
      cliffBuilt?.recolor(nextPalette);
      shardsBuilt.recolor(nextPalette);
    },
  };
}
