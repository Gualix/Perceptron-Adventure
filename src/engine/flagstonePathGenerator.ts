import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  sampleOrganicPathCurve,
  type OrganicPathCurveSpec,
} from '../core/aldeaTerrainMath';
import type { RenderQualityPreset } from '../core/engineBenchmark';
import type { DioramaPaletteTheme } from './dioramaProps';

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

export type FlagstonePathStylePreset = 'village_artisanal' | 'mountain_trail';

export interface FlagstoneRingSpec {
  readonly centerX: number;
  readonly centerZ: number;
  readonly radius: number;
  readonly count: number;
  readonly widthScale?: number;
}

export interface FlagstonePathGeneratorOptions {
  readonly curves: readonly OrganicPathCurveSpec[];
  readonly rings?: readonly FlagstoneRingSpec[];
  readonly heightAt: (x: number, z: number) => number;
  readonly shouldSkip?: (x: number, z: number) => boolean;
  readonly stylePreset?: FlagstonePathStylePreset;
  readonly seed?: number;
  readonly quality?: RenderQualityPreset;
  readonly theme?: DioramaPaletteTheme;
  readonly primaryMeshName?: string;
  readonly plazaExcludeRadius?: number;
}

export interface FlagstoneSegmentArchetype {
  readonly geometry: THREE.BufferGeometry;
  readonly stoneCount: number;
}

export interface FlagstonePathHandle {
  readonly group: THREE.Group;
  readonly variantMeshes: readonly THREE.InstancedMesh[];
  readonly totalSegmentsPlaced: number;
  readonly stonesPerSegment: readonly number[];
  readonly applyQuality: (quality: RenderQualityPreset) => void;
  readonly applyPalette: (theme: DioramaPaletteTheme) => void;
}

interface LocalStoneSpec {
  readonly x: number;
  readonly z: number;
  readonly rx: number;
  readonly rz: number;
  readonly sides: number;
  readonly yaw: number;
  readonly height: number;
  readonly tiltX: number;
  readonly tiltZ: number;
  readonly toneIdx: number;
  readonly shapeSeed: number;
}

interface PresetConfig {
  readonly tones: readonly string[];
  readonly segmentSpacing: number;
  readonly heightMultiplier: number;
  readonly bevelRatio: number;
  readonly baseLift: number;
}

const PRESET_CONFIGS: Record<FlagstonePathStylePreset, PresetConfig> = {
  village_artisanal: {
    tones: ['#b6bcc2', '#9fa7ae', '#b9b2a4', '#8e979f', '#c3c7cb', '#a5a399'],
    segmentSpacing: 1.3,
    heightMultiplier: 1.0,
    bevelRatio: 0.78,
    baseLift: 0.016,
  },
  mountain_trail: {
    tones: ['#8c959e', '#747f89', '#9ba3ab', '#7c8b7f', '#6b757f', '#89867d'],
    segmentSpacing: 1.4,
    heightMultiplier: 1.24,
    bevelRatio: 0.73,
    baseLift: 0.02,
  },
};

/**
 * Three handcrafted artisanal Low Poly flagstone segment layouts (local X = across path,
 * local Z = along path). Each module combines 2-3 asymmetric beveled main flagstones with
 * 4-5 smaller interstitial cobbles & border pebbles so paths feel hand-laid, never repetitive.
 */
const SEGMENT_LAYOUTS: readonly (readonly LocalStoneSpec[])[] = [
  // Variant 0: Alternating twin asymmetric flagstones + bridge stone + 4 border pebbles
  [
    {
      x: -0.24,
      z: -0.34,
      rx: 0.37,
      rz: 0.27,
      sides: 6,
      yaw: 0.14,
      height: 0.044,
      tiltX: 0.02,
      tiltZ: -0.018,
      toneIdx: 0,
      shapeSeed: 101,
    },
    {
      x: 0.22,
      z: 0.26,
      rx: 0.39,
      rz: 0.28,
      sides: 5,
      yaw: -0.24,
      height: 0.046,
      tiltX: -0.016,
      tiltZ: 0.022,
      toneIdx: 1,
      shapeSeed: 102,
    },
    {
      x: 0.26,
      z: -0.22,
      rx: 0.22,
      rz: 0.19,
      sides: 6,
      yaw: 0.48,
      height: 0.038,
      tiltX: 0.015,
      tiltZ: 0.014,
      toneIdx: 2,
      shapeSeed: 103,
    },
    {
      x: -0.3,
      z: 0.24,
      rx: 0.21,
      rz: 0.17,
      sides: 5,
      yaw: -0.52,
      height: 0.036,
      tiltX: -0.014,
      tiltZ: -0.015,
      toneIdx: 4,
      shapeSeed: 104,
    },
    {
      x: -0.62,
      z: -0.04,
      rx: 0.12,
      rz: 0.1,
      sides: 5,
      yaw: 0.35,
      height: 0.031,
      tiltX: 0.02,
      tiltZ: 0.02,
      toneIdx: 3,
      shapeSeed: 105,
    },
    {
      x: 0.59,
      z: -0.46,
      rx: 0.11,
      rz: 0.09,
      sides: 5,
      yaw: -0.4,
      height: 0.029,
      tiltX: -0.02,
      tiltZ: 0.01,
      toneIdx: 5,
      shapeSeed: 106,
    },
    {
      x: -0.06,
      z: 0.56,
      rx: 0.13,
      rz: 0.1,
      sides: 6,
      yaw: 0.22,
      height: 0.032,
      tiltX: 0.01,
      tiltZ: -0.02,
      toneIdx: 2,
      shapeSeed: 107,
    },
  ],
  // Variant 1: Broad central 7-sided hero flagstone + 2 diagonal shoulder stones + 4 chippings
  [
    {
      x: 0.02,
      z: -0.04,
      rx: 0.43,
      rz: 0.31,
      sides: 7,
      yaw: -0.1,
      height: 0.048,
      tiltX: 0.014,
      tiltZ: 0.012,
      toneIdx: 4,
      shapeSeed: 201,
    },
    {
      x: -0.28,
      z: 0.42,
      rx: 0.29,
      rz: 0.21,
      sides: 5,
      yaw: 0.31,
      height: 0.04,
      tiltX: -0.018,
      tiltZ: -0.014,
      toneIdx: 2,
      shapeSeed: 202,
    },
    {
      x: 0.28,
      z: -0.46,
      rx: 0.27,
      rz: 0.2,
      sides: 6,
      yaw: -0.34,
      height: 0.041,
      tiltX: 0.016,
      tiltZ: -0.016,
      toneIdx: 1,
      shapeSeed: 203,
    },
    {
      x: -0.48,
      z: -0.34,
      rx: 0.15,
      rz: 0.12,
      sides: 5,
      yaw: 0.55,
      height: 0.034,
      tiltX: 0.02,
      tiltZ: 0.015,
      toneIdx: 3,
      shapeSeed: 204,
    },
    {
      x: 0.54,
      z: 0.18,
      rx: 0.14,
      rz: 0.11,
      sides: 6,
      yaw: -0.28,
      height: 0.032,
      tiltX: -0.015,
      tiltZ: 0.02,
      toneIdx: 0,
      shapeSeed: 205,
    },
    {
      x: 0.18,
      z: 0.48,
      rx: 0.12,
      rz: 0.1,
      sides: 5,
      yaw: 0.42,
      height: 0.03,
      tiltX: 0.01,
      tiltZ: -0.02,
      toneIdx: 5,
      shapeSeed: 206,
    },
    {
      x: -0.56,
      z: 0.12,
      rx: 0.1,
      rz: 0.09,
      sides: 5,
      yaw: -0.6,
      height: 0.028,
      tiltX: -0.02,
      tiltZ: 0.01,
      toneIdx: 1,
      shapeSeed: 207,
    },
  ],
  // Variant 2: Clustered 3-slab mosaic + 5 tucked cobbles & corner pebbles
  [
    {
      x: 0.22,
      z: -0.28,
      rx: 0.34,
      rz: 0.25,
      sides: 6,
      yaw: 0.24,
      height: 0.045,
      tiltX: -0.015,
      tiltZ: 0.018,
      toneIdx: 2,
      shapeSeed: 301,
    },
    {
      x: -0.22,
      z: 0.02,
      rx: 0.35,
      rz: 0.26,
      sides: 6,
      yaw: -0.18,
      height: 0.046,
      tiltX: 0.018,
      tiltZ: -0.012,
      toneIdx: 0,
      shapeSeed: 302,
    },
    {
      x: 0.16,
      z: 0.38,
      rx: 0.32,
      rz: 0.22,
      sides: 5,
      yaw: 0.12,
      height: 0.042,
      tiltX: 0.012,
      tiltZ: 0.016,
      toneIdx: 3,
      shapeSeed: 303,
    },
    {
      x: -0.34,
      z: -0.46,
      rx: 0.17,
      rz: 0.14,
      sides: 5,
      yaw: -0.45,
      height: 0.035,
      tiltX: -0.016,
      tiltZ: -0.014,
      toneIdx: 4,
      shapeSeed: 304,
    },
    {
      x: -0.34,
      z: 0.44,
      rx: 0.15,
      rz: 0.13,
      sides: 6,
      yaw: 0.5,
      height: 0.033,
      tiltX: 0.014,
      tiltZ: 0.018,
      toneIdx: 1,
      shapeSeed: 305,
    },
    {
      x: 0.58,
      z: 0.04,
      rx: 0.12,
      rz: 0.1,
      sides: 5,
      yaw: -0.25,
      height: 0.03,
      tiltX: 0.02,
      tiltZ: -0.01,
      toneIdx: 5,
      shapeSeed: 306,
    },
    {
      x: -0.62,
      z: -0.18,
      rx: 0.11,
      rz: 0.09,
      sides: 5,
      yaw: 0.32,
      height: 0.029,
      tiltX: -0.015,
      tiltZ: 0.015,
      toneIdx: 2,
      shapeSeed: 307,
    },
    {
      x: 0.52,
      z: -0.52,
      rx: 0.1,
      rz: 0.08,
      sides: 5,
      yaw: 0.65,
      height: 0.028,
      tiltX: 0.01,
      tiltZ: 0.02,
      toneIdx: 0,
      shapeSeed: 308,
    },
  ],
];

/**
 * Sculpts a single asymmetric chamfered polygonal Low Poly flagstone or pebble
 * with baked per-face vertex colors (sunlit top face vs. subtly shaded bevel flanks)
 * and tucked bottom skirt so stones anchor cleanly into the dirt path without floating.
 */
function buildSculptedStoneSlab(
  spec: LocalStoneSpec,
  preset: PresetConfig
): THREE.BufferGeometry {
  const rand = seededRandom(spec.shapeSeed * 97 + 13);
  const sides = spec.sides;
  const h = spec.height * preset.heightMultiplier;
  const bottomY = -0.034; // tucked firmly beneath dirt surface so edges never float on slopes
  const shoulderY = h * 0.62;
  const topY = h;
  const crownY = h + 0.006;

  // Build deterministic irregular convex polygon radii & angular offsets
  const angles: number[] = [];
  const radii: number[] = [];
  for (let i = 0; i < sides; i += 1) {
    const baseAngle = (i / sides) * Math.PI * 2;
    const jitterAngle = (rand() - 0.5) * (Math.PI / sides) * 0.44;
    angles.push(baseAngle + jitterAngle);
    radii.push(0.84 + rand() * 0.32);
  }

  const topColor = new THREE.Color(preset.tones[spec.toneIdx % preset.tones.length]);
  // Slightly darker bevel & skirt gives crisp hand-cut Low Poly stone facet contrast
  const bevelColor = topColor.clone().multiplyScalar(0.86);
  const skirtColor = topColor.clone().multiplyScalar(0.74);

  const positions: number[] = [];
  const colors: number[] = [];

  const pushTri = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number,
    col: THREE.Color
  ) => {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    colors.push(col.r, col.g, col.b, col.r, col.g, col.b, col.r, col.g, col.b);
  };

  const ringPoint = (idx: number, scale: number): [number, number] => {
    const a = angles[idx];
    const r = radii[idx] * scale;
    return [Math.cos(a) * spec.rx * r, Math.sin(a) * spec.rz * r];
  };

  for (let s = 0; s < sides; s += 1) {
    const next = (s + 1) % sides;
    const [tx0, tz0] = ringPoint(s, preset.bevelRatio);
    const [tx1, tz1] = ringPoint(next, preset.bevelRatio);
    const [mx0, mz0] = ringPoint(s, 1.0);
    const [mx1, mz1] = ringPoint(next, 1.0);
    const [bx0, bz0] = ringPoint(s, 1.05);
    const [bx1, bz1] = ringPoint(next, 1.05);

    // Top chamfered cap (winding: center -> next -> curr => +Y normal)
    pushTri(0, crownY, 0, tx1, topY, tz1, tx0, topY, tz0, topColor);

    // Upper bevel flank (winding: top0 -> top1 -> mid1 & top0 -> mid1 -> mid0 => outward +Y normal)
    pushTri(tx0, topY, tz0, tx1, topY, tz1, mx1, shoulderY, mz1, bevelColor);
    pushTri(tx0, topY, tz0, mx1, shoulderY, mz1, mx0, shoulderY, mz0, bevelColor);

    // Lower tucked skirt dipping into packed dirt
    pushTri(mx0, shoulderY, mz0, mx1, shoulderY, mz1, bx1, bottomY, bz1, skirtColor);
    pushTri(mx0, shoulderY, mz0, bx1, bottomY, bz1, bx0, bottomY, bz0, skirtColor);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.rotateX(spec.tiltX);
  geo.rotateZ(spec.tiltZ);
  geo.rotateY(spec.yaw);
  geo.translate(spec.x, 0, spec.z);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates one reusable modular Low Poly flagstone segment geometry containing
 * multiple asymmetric chamfered slabs + interstitial cobbles and border pebbles.
 */
export function createFlagstoneSegmentArchetype(
  variantIndex: number,
  stylePreset: FlagstonePathStylePreset = 'village_artisanal'
): FlagstoneSegmentArchetype {
  const layout =
    SEGMENT_LAYOUTS[
      ((variantIndex % SEGMENT_LAYOUTS.length) + SEGMENT_LAYOUTS.length) %
        SEGMENT_LAYOUTS.length
    ];
  const preset = PRESET_CONFIGS[stylePreset];
  const stoneParts = layout.map((stone) => buildSculptedStoneSlab(stone, preset));
  const geometry = mergeGeometries(stoneParts, false);
  for (const part of stoneParts) {
    part.dispose();
  }
  if (!geometry) {
    throw new Error(`Failed to merge flagstone segment archetype ${variantIndex}`);
  }
  geometry.computeBoundingSphere();
  return {
    geometry,
    stoneCount: layout.length,
  };
}

interface PlacedSegmentTransform {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly tx: number;
  readonly tz: number;
  readonly widthScale: number;
  readonly lengthScale: number;
  readonly variant: number;
  readonly tintFactor: number;
  readonly warmShift: number;
  readonly flipX: boolean;
}

/**
 * Computes an orthonormal terrain-aligned orientation matching the local path tangent
 * projected onto the ground slope so flagstone segments sit flush on hills & flats alike.
 */
function writeTerrainAlignedOrientation(
  x: number,
  z: number,
  tx: number,
  tz: number,
  heightAt: (px: number, pz: number) => number,
  outQuat: THREE.Quaternion,
  tmpUp: THREE.Vector3,
  tmpForward: THREE.Vector3,
  tmpRight: THREE.Vector3,
  tmpBasis: THREE.Matrix4
): void {
  const eps = 0.28;
  const hL = heightAt(x - eps, z);
  const hR = heightAt(x + eps, z);
  const hB = heightAt(x, z - eps);
  const hF = heightAt(x, z + eps);

  // Surface normal from central finite differences
  tmpUp.set(hL - hR, 2 * eps, hB - hF).normalize();
  tmpForward.set(tx, 0, tz);
  // Project tangent onto the ground plane
  tmpForward.addScaledVector(tmpUp, -tmpForward.dot(tmpUp));
  if (tmpForward.lengthSq() < 1e-6) {
    tmpForward.set(0, 0, 1);
  } else {
    tmpForward.normalize();
  }
  tmpRight.crossVectors(tmpUp, tmpForward).normalize();
  tmpForward.crossVectors(tmpRight, tmpUp).normalize();

  tmpBasis.makeBasis(tmpRight, tmpUp, tmpForward);
  outQuat.setFromRotationMatrix(tmpBasis);
}

function resolveStoneThemeTint(theme: DioramaPaletteTheme | undefined): THREE.Color {
  if (!theme) return new THREE.Color('#ffffff');
  // Subtle harmonic tinting derived from active sun/sand atmosphere without washing out natural granite
  const sunTint = new THREE.Color(theme.sunColor);
  const sandTint = new THREE.Color(theme.sandPath);
  return new THREE.Color('#ffffff').lerp(sunTint, 0.16).lerp(sandTint, 0.1);
}

/**
 * Procedurally instantiates artisanal Low Poly flagstone path segments along all provided
 * path curves (and optional circular rings such as the Plaza perimeter) using at most
 * 3 InstancedMeshes (3 draw calls total) for Aldea Brisa or Sendero de los Cristales.
 */
export function generateProceduralFlagstonePaths(
  options: FlagstonePathGeneratorOptions
): FlagstonePathHandle {
  const stylePreset = options.stylePreset ?? 'village_artisanal';
  const presetCfg = PRESET_CONFIGS[stylePreset];
  const rand = seededRandom(options.seed ?? 202619);
  const plazaExcludeR = options.plazaExcludeRadius ?? 4.7;
  const quality = options.quality ?? 'high';

  const placements: PlacedSegmentTransform[] = [];
  let lastVariant = -1;

  const pickVariant = (): number => {
    let candidate = Math.floor(rand() * SEGMENT_LAYOUTS.length);
    if (candidate === lastVariant) {
      candidate =
        (candidate + 1 + Math.floor(rand() * (SEGMENT_LAYOUTS.length - 1))) %
        SEGMENT_LAYOUTS.length;
    }
    lastVariant = candidate;
    return candidate;
  };

  // 1. Optional circular rings (e.g., Central Plaza promenade ring)
  if (options.rings) {
    for (const ring of options.rings) {
      for (let i = 0; i < ring.count; i += 1) {
        const a = (i / ring.count) * Math.PI * 2 + (rand() - 0.5) * 0.08;
        const r = ring.radius + (rand() - 0.5) * 0.14;
        const x = ring.centerX + Math.cos(a) * r;
        const z = ring.centerZ + Math.sin(a) * r;
        if (options.shouldSkip?.(x, z)) continue;
        // Tangent along ring circumference
        const tx = -Math.sin(a);
        const tz = Math.cos(a);
        placements.push({
          x,
          y: options.heightAt(x, z) + presetCfg.baseLift,
          z,
          tx,
          tz,
          widthScale: (ring.widthScale ?? 0.84) * (0.94 + rand() * 0.12),
          lengthScale: 0.92 + rand() * 0.14,
          variant: pickVariant(),
          tintFactor: 0.93 + rand() * 0.14,
          warmShift: (rand() - 0.5) * 0.06,
          flipX: rand() > 0.5,
        });
      }
    }
  }

  // 2. Arc-length sampled segments along every organic path curve
  for (const curve of options.curves) {
    if (!curve.steppingStones) continue;
    const samples = sampleOrganicPathCurve(curve, 12);
    if (samples.length < 2) continue;

    const totalLen = samples[samples.length - 1].distAlong;
    const baseStep = Math.max(
      1.18,
      Math.min(curve.stoneSpacing, presetCfg.segmentSpacing)
    );
    let cursorDist = 0.72;

    for (let i = 1; i < samples.length - 1; i += 1) {
      const pt = samples[i];
      if (pt.distAlong < cursorDist) continue;
      if (totalLen - pt.distAlong < 0.42) break;

      if (Math.hypot(pt.x, pt.z) < plazaExcludeR) {
        cursorDist = pt.distAlong + baseStep * 0.65;
        continue;
      }

      if (options.shouldSkip?.(pt.x, pt.z)) {
        cursorDist = pt.distAlong + baseStep * 0.8;
        continue;
      }

      // Subtle lateral organic meander within the packed-dirt ribbon
      const nx = -pt.tz;
      const nz = pt.tx;
      const latJitter = (rand() - 0.5) * 0.14;
      const sx = pt.x + nx * latJitter;
      const sz = pt.z + nz * latJitter;

      if (options.shouldSkip?.(sx, sz)) {
        cursorDist = pt.distAlong + baseStep * 0.8;
        continue;
      }

      const widthScale = THREE.MathUtils.clamp(pt.halfWidth / 1.04, 0.76, 1.24);
      placements.push({
        x: sx,
        y: options.heightAt(sx, sz) + presetCfg.baseLift,
        z: sz,
        tx: pt.tx,
        tz: pt.tz,
        widthScale: widthScale * (0.95 + rand() * 0.1),
        lengthScale: 0.94 + rand() * 0.14,
        variant: pickVariant(),
        tintFactor: 0.92 + rand() * 0.15,
        warmShift: (rand() - 0.5) * 0.07,
        flipX: rand() > 0.5,
      });

      cursorDist = pt.distAlong + baseStep * (0.88 + rand() * 0.24);
    }
  }

  // Bucket placements by variant index (0..2) so each variant is a single InstancedMesh
  const buckets: PlacedSegmentTransform[][] = SEGMENT_LAYOUTS.map(() => []);
  for (const p of placements) {
    buckets[p.variant].push(p);
  }

  const sharedMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.89,
    metalness: 0.04,
    flatShading: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const group = new THREE.Group();
  group.name = 'AldeaBrisaFlagstonePathSegments';

  const variantMeshes: THREE.InstancedMesh[] = [];
  const stonesPerSegment: number[] = [];
  const fullCounts: number[] = [];

  const dummy = new THREE.Object3D();
  const tmpUp = new THREE.Vector3();
  const tmpForward = new THREE.Vector3();
  const tmpRight = new THREE.Vector3();
  const tmpBasis = new THREE.Matrix4();
  const tmpColor = new THREE.Color();
  const warmColor = new THREE.Color('#fff4e4');
  const coolColor = new THREE.Color('#ebf2fa');
  const baseThemeTint = resolveStoneThemeTint(options.theme);

  const primaryName = options.primaryMeshName ?? 'E18ParkSteppingPavers';

  for (let v = 0; v < SEGMENT_LAYOUTS.length; v += 1) {
    const archetype = createFlagstoneSegmentArchetype(v, stylePreset);
    stonesPerSegment.push(archetype.stoneCount);
    // Deterministic stride reordering so quality thinning removes segments evenly across all trails, never truncating the last path
    const rawItems = buckets[v];
    const items: PlacedSegmentTransform[] = [];
    if (rawItems.length > 0) {
      const stride = rawItems.length > 4 ? 3 : 1;
      const visited = new Uint8Array(rawItems.length);
      let cursor = 0;
      while (items.length < rawItems.length) {
        while (visited[cursor]) {
          cursor = (cursor + 1) % rawItems.length;
        }
        visited[cursor] = 1;
        items.push(rawItems[cursor]);
        cursor = (cursor + stride) % rawItems.length;
      }
      buckets[v] = items;
    }
    fullCounts.push(items.length);

    if (items.length === 0) {
      archetype.geometry.dispose();
      continue;
    }

    const inst = new THREE.InstancedMesh(archetype.geometry, sharedMat, items.length);
    inst.name = v === 0 ? primaryName : `${primaryName}_Variant${v + 1}`;
    inst.receiveShadow = true;

    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      dummy.position.set(item.x, item.y, item.z);
      writeTerrainAlignedOrientation(
        item.x,
        item.z,
        item.tx,
        item.tz,
        options.heightAt,
        dummy.quaternion,
        tmpUp,
        tmpForward,
        tmpRight,
        tmpBasis
      );
      // Mirror alternate segments along path axis via 180 deg yaw (preserves positive determinant & outward winding!)
      if (item.flipX) {
        dummy.rotateY(Math.PI);
      }
      dummy.scale.set(item.widthScale, 1.0, item.lengthScale);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);

      tmpColor.copy(baseThemeTint).multiplyScalar(item.tintFactor);
      if (item.warmShift > 0) {
        tmpColor.lerp(warmColor, item.warmShift);
      } else {
        tmpColor.lerp(coolColor, -item.warmShift);
      }
      inst.setColorAt(i, tmpColor);
    }

    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) {
      inst.instanceColor.needsUpdate = true;
    }
    inst.computeBoundingSphere();
    group.add(inst);
    variantMeshes.push(inst);
  }

  const applyQuality = (q: RenderQualityPreset) => {
    const ratio = q === 'low' ? 0.72 : 1.0;
    let meshIdx = 0;
    for (let v = 0; v < fullCounts.length; v += 1) {
      if (fullCounts[v] === 0) continue;
      const mesh = variantMeshes[meshIdx];
      mesh.count = Math.max(1, Math.round(fullCounts[v] * ratio));
      mesh.computeBoundingSphere();
      meshIdx += 1;
    }
  };
  applyQuality(quality);

  const applyPalette = (nextTheme: DioramaPaletteTheme) => {
    const nextTint = resolveStoneThemeTint(nextTheme);
    let meshIdx = 0;
    for (let v = 0; v < buckets.length; v += 1) {
      const items = buckets[v];
      if (items.length === 0) continue;
      const mesh = variantMeshes[meshIdx];
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        tmpColor.copy(nextTint).multiplyScalar(item.tintFactor);
        if (item.warmShift > 0) {
          tmpColor.lerp(warmColor, item.warmShift);
        } else {
          tmpColor.lerp(coolColor, -item.warmShift);
        }
        mesh.setColorAt(i, tmpColor);
      }
      if (mesh.instanceColor) {
        mesh.instanceColor.needsUpdate = true;
      }
      meshIdx += 1;
    }
  };

  return {
    group,
    variantMeshes,
    totalSegmentsPlaced: placements.length,
    stonesPerSegment,
    applyQuality,
    applyPalette,
  };
}
