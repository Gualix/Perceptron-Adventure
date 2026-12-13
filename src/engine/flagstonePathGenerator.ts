import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  sampleOrganicPathCurve,
  type OrganicPathCurveSpec,
} from '../core/aldeaTerrainMath';
import type { RenderQualityPreset } from '../core/engineBenchmark';
import { applyCozyPainterlySurface } from './cozySurfaceMaterials';
import type { DioramaPaletteTheme } from './dioramaProps';

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

export type FlagstonePathStylePreset =
  'village_artisanal' | 'mountain_trail' | 'mixed_earth_stone' | 'mossy_cobble';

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
    tones: ['#dfd3be', '#cfbda3', '#b7aea0', '#c9b394', '#a69e92', '#e4dac7'],
    segmentSpacing: 0.78,
    heightMultiplier: 1.0,
    bevelRatio: 0.84,
    baseLift: 0.011,
  },
  mixed_earth_stone: {
    tones: ['#d8c8af', '#c6b49a', '#b1a696', '#cfb898', '#9e978c', '#e0d3be'],
    segmentSpacing: 0.96,
    heightMultiplier: 0.96,
    bevelRatio: 0.83,
    baseLift: 0.011,
  },
  mountain_trail: {
    tones: ['#9a9c9e', '#868b90', '#aca99f', '#899282', '#7a8086', '#9a9285'],
    segmentSpacing: 1.28,
    heightMultiplier: 1.18,
    bevelRatio: 0.78,
    baseLift: 0.015,
  },
  mossy_cobble: {
    tones: ['#c3c0aa', '#aeb296', '#9ea688', '#ccc5ae', '#8d987a', '#bdbba4'],
    segmentSpacing: 0.84,
    heightMultiplier: 1.02,
    bevelRatio: 0.82,
    baseLift: 0.012,
  },
};

/**
 * Three handcrafted artisanal Low Poly cobblestone mosaic bands (local X = across path,
 * local Z = along path). Each module weaves 12-13 rounded polygonal flagstones — broad hero
 * slabs, curb-hugging shoulder stones, and end-spanning chinking cobbles — so consecutive
 * bands lock together into a continuous rustic European carpet with fine earthen joints.
 */
const SEGMENT_LAYOUTS: readonly (readonly LocalStoneSpec[])[] = [
  // Variant 0: Dense 13-stone interlocking village mosaic (4 hero slabs + 4 shoulders + 5 weaving cobbles)
  [
    {
      x: -0.34,
      z: -0.22,
      rx: 0.42,
      rz: 0.28,
      sides: 7,
      yaw: 0.1,
      height: 0.044,
      tiltX: 0.013,
      tiltZ: -0.012,
      toneIdx: 0,
      shapeSeed: 101,
    },
    {
      x: 0.34,
      z: 0.21,
      rx: 0.43,
      rz: 0.29,
      sides: 7,
      yaw: -0.14,
      height: 0.046,
      tiltX: -0.012,
      tiltZ: 0.014,
      toneIdx: 1,
      shapeSeed: 102,
    },
    {
      x: 0.37,
      z: -0.26,
      rx: 0.32,
      rz: 0.23,
      sides: 6,
      yaw: 0.28,
      height: 0.042,
      tiltX: 0.011,
      tiltZ: 0.011,
      toneIdx: 2,
      shapeSeed: 103,
    },
    {
      x: -0.36,
      z: 0.26,
      rx: 0.33,
      rz: 0.23,
      sides: 6,
      yaw: -0.3,
      height: 0.041,
      tiltX: -0.011,
      tiltZ: -0.012,
      toneIdx: 3,
      shapeSeed: 104,
    },
    {
      x: 0.01,
      z: 0.0,
      rx: 0.26,
      rz: 0.21,
      sides: 7,
      yaw: 0.22,
      height: 0.043,
      tiltX: 0.009,
      tiltZ: -0.009,
      toneIdx: 5,
      shapeSeed: 108,
    },
    // Shoulder stones hugging left & right curbstones
    {
      x: -0.75,
      z: 0.02,
      rx: 0.2,
      rz: 0.19,
      sides: 6,
      yaw: 0.24,
      height: 0.036,
      tiltX: 0.012,
      tiltZ: 0.012,
      toneIdx: 4,
      shapeSeed: 105,
    },
    {
      x: 0.74,
      z: -0.04,
      rx: 0.2,
      rz: 0.18,
      sides: 6,
      yaw: -0.32,
      height: 0.036,
      tiltX: -0.012,
      tiltZ: 0.01,
      toneIdx: 0,
      shapeSeed: 106,
    },
    {
      x: -0.73,
      z: -0.36,
      rx: 0.17,
      rz: 0.14,
      sides: 6,
      yaw: -0.18,
      height: 0.033,
      tiltX: 0.01,
      tiltZ: -0.01,
      toneIdx: 2,
      shapeSeed: 110,
    },
    {
      x: 0.73,
      z: 0.34,
      rx: 0.17,
      rz: 0.14,
      sides: 6,
      yaw: 0.2,
      height: 0.033,
      tiltX: -0.01,
      tiltZ: 0.012,
      toneIdx: 3,
      shapeSeed: 111,
    },
    // End-spanning weaving cobbles sealing longitudinal joints between segments
    {
      x: -0.01,
      z: 0.42,
      rx: 0.24,
      rz: 0.15,
      sides: 6,
      yaw: 0.16,
      height: 0.038,
      tiltX: 0.009,
      tiltZ: -0.012,
      toneIdx: 2,
      shapeSeed: 107,
    },
    {
      x: 0.02,
      z: -0.42,
      rx: 0.23,
      rz: 0.15,
      sides: 6,
      yaw: -0.2,
      height: 0.037,
      tiltX: -0.009,
      tiltZ: 0.011,
      toneIdx: 1,
      shapeSeed: 109,
    },
    {
      x: -0.44,
      z: -0.46,
      rx: 0.16,
      rz: 0.11,
      sides: 5,
      yaw: 0.32,
      height: 0.032,
      tiltX: 0.01,
      tiltZ: 0.008,
      toneIdx: 5,
      shapeSeed: 112,
    },
    {
      x: 0.45,
      z: 0.46,
      rx: 0.16,
      rz: 0.11,
      sides: 5,
      yaw: -0.28,
      height: 0.032,
      tiltX: -0.01,
      tiltZ: -0.009,
      toneIdx: 4,
      shapeSeed: 113,
    },
  ],
  // Variant 1: 12-stone broad central hero flagstone ringed by tightly nested shoulder & joint slabs
  [
    {
      x: 0.01,
      z: -0.01,
      rx: 0.46,
      rz: 0.32,
      sides: 8,
      yaw: -0.07,
      height: 0.048,
      tiltX: 0.01,
      tiltZ: 0.009,
      toneIdx: 3,
      shapeSeed: 201,
    },
    {
      x: -0.42,
      z: 0.31,
      rx: 0.35,
      rz: 0.23,
      sides: 7,
      yaw: 0.2,
      height: 0.043,
      tiltX: -0.012,
      tiltZ: -0.01,
      toneIdx: 2,
      shapeSeed: 202,
    },
    {
      x: 0.42,
      z: -0.32,
      rx: 0.35,
      rz: 0.23,
      sides: 7,
      yaw: -0.22,
      height: 0.043,
      tiltX: 0.012,
      tiltZ: -0.01,
      toneIdx: 1,
      shapeSeed: 203,
    },
    {
      x: -0.55,
      z: -0.21,
      rx: 0.28,
      rz: 0.22,
      sides: 6,
      yaw: 0.34,
      height: 0.04,
      tiltX: 0.012,
      tiltZ: 0.01,
      toneIdx: 4,
      shapeSeed: 204,
    },
    {
      x: 0.56,
      z: 0.2,
      rx: 0.28,
      rz: 0.22,
      sides: 6,
      yaw: -0.24,
      height: 0.039,
      tiltX: -0.01,
      tiltZ: 0.012,
      toneIdx: 0,
      shapeSeed: 205,
    },
    {
      x: 0.14,
      z: 0.41,
      rx: 0.27,
      rz: 0.16,
      sides: 6,
      yaw: 0.26,
      height: 0.038,
      tiltX: 0.009,
      tiltZ: -0.012,
      toneIdx: 5,
      shapeSeed: 206,
    },
    {
      x: -0.15,
      z: -0.41,
      rx: 0.26,
      rz: 0.16,
      sides: 6,
      yaw: -0.24,
      height: 0.038,
      tiltX: -0.01,
      tiltZ: 0.01,
      toneIdx: 0,
      shapeSeed: 208,
    },
    {
      x: -0.77,
      z: 0.09,
      rx: 0.18,
      rz: 0.16,
      sides: 6,
      yaw: -0.42,
      height: 0.034,
      tiltX: -0.012,
      tiltZ: 0.009,
      toneIdx: 1,
      shapeSeed: 207,
    },
    {
      x: 0.77,
      z: -0.1,
      rx: 0.18,
      rz: 0.16,
      sides: 6,
      yaw: 0.38,
      height: 0.034,
      tiltX: 0.01,
      tiltZ: -0.01,
      toneIdx: 4,
      shapeSeed: 209,
    },
    {
      x: -0.75,
      z: 0.39,
      rx: 0.15,
      rz: 0.12,
      sides: 5,
      yaw: 0.22,
      height: 0.031,
      tiltX: 0.009,
      tiltZ: 0.01,
      toneIdx: 5,
      shapeSeed: 210,
    },
    {
      x: 0.74,
      z: -0.39,
      rx: 0.15,
      rz: 0.12,
      sides: 5,
      yaw: -0.3,
      height: 0.031,
      tiltX: -0.009,
      tiltZ: -0.01,
      toneIdx: 2,
      shapeSeed: 211,
    },
    {
      x: 0.56,
      z: 0.44,
      rx: 0.17,
      rz: 0.11,
      sides: 6,
      yaw: 0.14,
      height: 0.033,
      tiltX: 0.008,
      tiltZ: 0.01,
      toneIdx: 3,
      shapeSeed: 212,
    },
  ],
  // Variant 2: 12-stone interlocking diagonal chevron + dense curb-to-curb chinking cobbles
  [
    {
      x: 0.28,
      z: -0.25,
      rx: 0.41,
      rz: 0.26,
      sides: 7,
      yaw: 0.16,
      height: 0.045,
      tiltX: -0.01,
      tiltZ: 0.012,
      toneIdx: 2,
      shapeSeed: 301,
    },
    {
      x: -0.27,
      z: 0.01,
      rx: 0.43,
      rz: 0.29,
      sides: 7,
      yaw: -0.12,
      height: 0.047,
      tiltX: 0.012,
      tiltZ: -0.009,
      toneIdx: 0,
      shapeSeed: 302,
    },
    {
      x: 0.25,
      z: 0.29,
      rx: 0.4,
      rz: 0.25,
      sides: 7,
      yaw: 0.1,
      height: 0.044,
      tiltX: 0.009,
      tiltZ: 0.012,
      toneIdx: 4,
      shapeSeed: 303,
    },
    {
      x: -0.44,
      z: -0.36,
      rx: 0.27,
      rz: 0.2,
      sides: 6,
      yaw: -0.3,
      height: 0.039,
      tiltX: -0.012,
      tiltZ: -0.01,
      toneIdx: 3,
      shapeSeed: 304,
    },
    {
      x: -0.42,
      z: 0.37,
      rx: 0.27,
      rz: 0.19,
      sides: 6,
      yaw: 0.32,
      height: 0.039,
      tiltX: 0.01,
      tiltZ: 0.012,
      toneIdx: 1,
      shapeSeed: 305,
    },
    {
      x: 0.69,
      z: 0.03,
      rx: 0.22,
      rz: 0.19,
      sides: 6,
      yaw: -0.18,
      height: 0.037,
      tiltX: 0.012,
      tiltZ: -0.009,
      toneIdx: 5,
      shapeSeed: 306,
    },
    {
      x: -0.75,
      z: -0.13,
      rx: 0.19,
      rz: 0.16,
      sides: 6,
      yaw: 0.26,
      height: 0.035,
      tiltX: -0.01,
      tiltZ: 0.01,
      toneIdx: 2,
      shapeSeed: 307,
    },
    {
      x: -0.74,
      z: 0.22,
      rx: 0.17,
      rz: 0.15,
      sides: 6,
      yaw: -0.24,
      height: 0.034,
      tiltX: 0.01,
      tiltZ: -0.009,
      toneIdx: 3,
      shapeSeed: 310,
    },
    {
      x: 0.68,
      z: -0.37,
      rx: 0.19,
      rz: 0.15,
      sides: 6,
      yaw: 0.42,
      height: 0.034,
      tiltX: 0.009,
      tiltZ: 0.012,
      toneIdx: 0,
      shapeSeed: 308,
    },
    {
      x: -0.08,
      z: -0.42,
      rx: 0.24,
      rz: 0.15,
      sides: 6,
      yaw: 0.14,
      height: 0.037,
      tiltX: -0.009,
      tiltZ: 0.01,
      toneIdx: 1,
      shapeSeed: 309,
    },
    {
      x: 0.69,
      z: 0.36,
      rx: 0.18,
      rz: 0.14,
      sides: 5,
      yaw: -0.34,
      height: 0.033,
      tiltX: -0.01,
      tiltZ: 0.01,
      toneIdx: 1,
      shapeSeed: 311,
    },
    {
      x: -0.11,
      z: 0.45,
      rx: 0.21,
      rz: 0.12,
      sides: 6,
      yaw: -0.16,
      height: 0.035,
      tiltX: 0.009,
      tiltZ: -0.01,
      toneIdx: 5,
      shapeSeed: 312,
    },
  ],
];

/**
 * Sculpts a single rounded polygonal Cozy Low Poly flagstone with:
 * - Softly rounded irregular perimeter (smoothed corner radii, zero sharp spikes)
 * - Two-step soft bevel (tucked earthen skirt -> rounded shoulder -> soft chamfer rim -> gently pillowed dome)
 * - Subtle per-stone hand-hewn height ripple and warm natural bevel-to-top tonal shading
 */
function buildSculptedStoneSlab(
  spec: LocalStoneSpec,
  preset: PresetConfig
): THREE.BufferGeometry {
  const rand = seededRandom(spec.shapeSeed * 97 + 13);
  const sides = Math.max(6, spec.sides);
  const h = spec.height * preset.heightMultiplier;
  const bottomY = -0.036; // tucked firmly beneath dirt surface so edges never float on slopes
  const shoulderY = h * 0.56;
  const rimY = h * 0.94;
  const topY = h * 1.04;
  const crownY = h + 0.014; // gentle pillowed dome catching warm diagonal sunlight

  // Build deterministic irregular convex polygon, then apply one circular neighbor smoothing pass
  // so corners feel naturally river-worn and hand-dressed rather than jagged.
  const rawAngles: number[] = [];
  const rawRadii: number[] = [];
  const vertHeightJitter: number[] = [];
  for (let i = 0; i < sides; i += 1) {
    const baseAngle = (i / sides) * Math.PI * 2;
    const jitterAngle = (rand() - 0.5) * (Math.PI / sides) * 0.34;
    rawAngles.push(baseAngle + jitterAngle);
    rawRadii.push(0.88 + rand() * 0.24);
    vertHeightJitter.push((rand() - 0.5) * 0.005);
  }
  const radii: number[] = rawRadii.map((r, idx) => {
    const prev = rawRadii[(idx - 1 + sides) % sides];
    const next = rawRadii[(idx + 1) % sides];
    return r * 0.62 + (prev + next) * 0.19;
  });

  const baseTone = new THREE.Color(preset.tones[spec.toneIdx % preset.tones.length]);
  // Subtle sunlit pillowed crown, soft upper bevel, and warm earthen occlusion along tucked skirt
  const crownColor = baseTone.clone().multiplyScalar(1.03);
  const rimColor = baseTone.clone().multiplyScalar(0.95);
  const bevelColor = baseTone.clone().multiplyScalar(0.85);
  const skirtColor = baseTone.clone().multiplyScalar(0.71);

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
    colA: THREE.Color,
    colB: THREE.Color = colA,
    colC: THREE.Color = colA
  ) => {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    colors.push(colA.r, colA.g, colA.b, colB.r, colB.g, colB.b, colC.r, colC.g, colC.b);
  };

  const ringPoint = (idx: number, scale: number): [number, number] => {
    const a = rawAngles[idx];
    const r = radii[idx] * scale;
    return [Math.cos(a) * spec.rx * r, Math.sin(a) * spec.rz * r];
  };

  const innerCrownScale = preset.bevelRatio * 0.72;
  const outerRimScale = preset.bevelRatio * 0.94;

  for (let s = 0; s < sides; s += 1) {
    const next = (s + 1) % sides;
    const j0 = vertHeightJitter[s];
    const j1 = vertHeightJitter[next];

    const [cx0, cz0] = ringPoint(s, innerCrownScale);
    const [cx1, cz1] = ringPoint(next, innerCrownScale);
    const [tx0, tz0] = ringPoint(s, outerRimScale);
    const [tx1, tz1] = ringPoint(next, outerRimScale);
    const [mx0, mz0] = ringPoint(s, 1.0);
    const [mx1, mz1] = ringPoint(next, 1.0);
    const [bx0, bz0] = ringPoint(s, 1.045);
    const [bx1, bz1] = ringPoint(next, 1.045);

    const cy0 = topY + j0;
    const cy1 = topY + j1;
    const ry0 = rimY + j0 * 0.6;
    const ry1 = rimY + j1 * 0.6;

    // 1. Gently pillowed inner crown fan (winding: center -> next -> curr => +Y normal)
    pushTri(0, crownY, 0, cx1, cy1, cz1, cx0, cy0, cz0, crownColor);

    // 2. Soft upper pillow-to-rim bevel band (rounded stone lip)
    pushTri(
      cx0,
      cy0,
      cz0,
      cx1,
      cy1,
      cz1,
      tx1,
      ry1,
      tz1,
      crownColor,
      crownColor,
      rimColor
    );
    pushTri(cx0, cy0, cz0, tx1, ry1, tz1, tx0, ry0, tz0, crownColor, rimColor, rimColor);

    // 3. Rounded shoulder bevel flank
    pushTri(
      tx0,
      ry0,
      tz0,
      tx1,
      ry1,
      tz1,
      mx1,
      shoulderY,
      mz1,
      rimColor,
      rimColor,
      bevelColor
    );
    pushTri(
      tx0,
      ry0,
      tz0,
      mx1,
      shoulderY,
      mz1,
      mx0,
      shoulderY,
      mz0,
      rimColor,
      bevelColor,
      bevelColor
    );

    // 4. Lower tucked skirt dipping cleanly into compacted dirt joints
    pushTri(
      mx0,
      shoulderY,
      mz0,
      mx1,
      shoulderY,
      mz1,
      bx1,
      bottomY,
      bz1,
      bevelColor,
      bevelColor,
      skirtColor
    );
    pushTri(
      mx0,
      shoulderY,
      mz0,
      bx1,
      bottomY,
      bz1,
      bx0,
      bottomY,
      bz0,
      bevelColor,
      skirtColor,
      skirtColor
    );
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
 * multiple rounded double-bevel slabs + interstitial cobbles and curb-edge pebbles.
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

/**
 * Three distinct individual sculpted Low Poly stone silhouettes (unit radius ≈ 1.0,
 * neutral light-to-shadow AO baked into vertex colors so every stone instance can carry
 * its own distinct warm village limestone/sandstone/taupe hue via instanceColor).
 */
const INDIVIDUAL_STONE_SPECS: readonly LocalStoneSpec[] = [
  // Variant 0: Chunky 7-sided rounded European hero flagstone
  {
    x: 0,
    z: 0,
    rx: 1.0,
    rz: 0.95,
    sides: 7,
    yaw: 0.25,
    height: 0.062,
    tiltX: 0.014,
    tiltZ: -0.012,
    toneIdx: 0,
    shapeSeed: 1.4,
  },
  // Variant 1: Hand-chiseled 6-sided organic rural flagstone
  {
    x: 0,
    z: 0,
    rx: 1.0,
    rz: 0.92,
    sides: 6,
    yaw: -0.35,
    height: 0.058,
    tiltX: -0.015,
    tiltZ: 0.014,
    toneIdx: 0,
    shapeSeed: 3.7,
  },
  // Variant 2: Smooth 6-sided compact village cobble / gap-filler stone
  {
    x: 0,
    z: 0,
    rx: 0.98,
    rz: 0.93,
    sides: 6,
    yaw: 0.55,
    height: 0.052,
    tiltX: 0.012,
    tiltZ: 0.016,
    toneIdx: 0,
    shapeSeed: 6.2,
  },
];

/**
 * Generates one reusable individual rounded double-bevel Low Poly flagstone geometry
 * (unit radius ≈ 1.0) with neutral vertex-color bevel shading for per-instance stone tinting.
 */
export function createIndividualFlagstoneArchetype(
  variantIndex: number,
  stylePreset: FlagstonePathStylePreset = 'village_artisanal'
): THREE.BufferGeometry {
  const idx =
    ((variantIndex % INDIVIDUAL_STONE_SPECS.length) + INDIVIDUAL_STONE_SPECS.length) %
    INDIVIDUAL_STONE_SPECS.length;
  const preset = PRESET_CONFIGS[stylePreset];
  const neutralPreset: PresetConfig = {
    ...preset,
    tones: ['#ffffff'],
  };
  const geo = buildSculptedStoneSlab(INDIVIDUAL_STONE_SPECS[idx], neutralPreset);
  geo.computeBoundingSphere();
  return geo;
}

interface PlacedStoneTransform {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly scaleX: number;
  readonly scaleY: number;
  readonly scaleZ: number;
  readonly effectiveRadius: number;
  readonly variant: number;
  readonly toneIdx: number;
  readonly tintFactor: number;
  readonly warmShift: number;
  /** True for large protagonist flagstones (preserved first under low quality). */
  readonly isHero: boolean;
}

interface GridStoneEntry {
  readonly x: number;
  readonly z: number;
  readonly r: number;
}

/**
 * Fast deterministic 2D spatial hash grid guaranteeing zero stone-on-stone overlap
 * across plaza rings, primary avenues, curves, intersections, and secondary trails.
 */
class SpatialStoneGrid {
  private readonly cellSize: number;
  private readonly cells = new Map<string, GridStoneEntry[]>();

  constructor(cellSize = 0.72) {
    this.cellSize = cellSize;
  }

  private key(cx: number, cz: number): string {
    return `${cx},${cz}`;
  }

  canPlace(x: number, z: number, radius: number, mortarGap: number): boolean {
    const cx = Math.floor(x / this.cellSize);
    const cz = Math.floor(z / this.cellSize);
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dz = -1; dz <= 1; dz += 1) {
        const list = this.cells.get(this.key(cx + dx, cz + dz));
        if (!list) continue;
        for (let i = 0; i < list.length; i += 1) {
          const other = list[i];
          const minDist = radius + other.r + mortarGap;
          const ox = x - other.x;
          const oz = z - other.z;
          if (ox * ox + oz * oz < minDist * minDist) {
            return false;
          }
        }
      }
    }
    return true;
  }

  insert(x: number, z: number, radius: number): void {
    const cx = Math.floor(x / this.cellSize);
    const cz = Math.floor(z / this.cellSize);
    const k = this.key(cx, cz);
    const existing = this.cells.get(k);
    if (existing) {
      existing.push({ x, z, r: radius });
    } else {
      this.cells.set(k, [{ x, z, r: radius }]);
    }
  }
}

/**
 * Computes an orthonormal terrain-aligned orientation matching the stone's free organic yaw
 * projected onto the ground slope so every flagstone sits flush on hills & flats alike.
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
  const eps = 0.26;
  const hL = heightAt(x - eps, z);
  const hR = heightAt(x + eps, z);
  const hB = heightAt(x, z - eps);
  const hF = heightAt(x, z + eps);

  // Surface normal from central finite differences
  tmpUp.set(hL - hR, 2 * eps, hB - hF).normalize();
  tmpForward.set(tx, 0, tz);
  // Project facing vector onto local ground tangent plane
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
 * Procedurally instantiates individual non-overlapping Low Poly flagstones along all
 * provided path curves and optional circular plaza rings using strictly 3 InstancedMeshes
 * (3 draw calls total):
 * - Primary avenues & Plaza: ~55% balanced hand-laid rounded polygonal flagstones with
 *   crisp warm compacted-earth mortar joints, quasi-isotropic proportions (never stretched),
 *   and natural per-stone tonal variety.
 * - Secondary trails: loose individual stepping stones & small edge gravel (zero rosettes).
 */
export function generateProceduralFlagstonePaths(
  options: FlagstonePathGeneratorOptions
): FlagstonePathHandle {
  const stylePreset = options.stylePreset ?? 'village_artisanal';
  const presetCfg = PRESET_CONFIGS[stylePreset];
  const rand = seededRandom(options.seed ?? 202619);
  const plazaExcludeR = options.plazaExcludeRadius ?? 4.7;
  const quality = options.quality ?? 'high';

  const placements: PlacedStoneTransform[] = [];
  const grid = new SpatialStoneGrid(0.9);
  const paletteColors = presetCfg.tones.map((hex) => new THREE.Color(hex));

  const isFootprintSkipped = (x: number, z: number, effR: number): boolean => {
    if (!options.shouldSkip) return false;
    if (options.shouldSkip(x, z)) return true;
    const probe = effR * 0.68;
    return (
      options.shouldSkip(x + probe, z) ||
      options.shouldSkip(x - probe, z) ||
      options.shouldSkip(x, z + probe) ||
      options.shouldSkip(x, z - probe)
    );
  };

  const tryPlaceStone = (
    x: number,
    z: number,
    baseRadius: number,
    mortarGap: number,
    variant: number,
    isHero: boolean,
    warmBias = 0
  ): boolean => {
    // Strictly quasi-isotropic aspect ratio (<= 1.28) so flagstones never stretch into ovals!
    const aspect = 0.89 + rand() * 0.22;
    const sqrtAspect = Math.sqrt(aspect);
    const scaleX = baseRadius * sqrtAspect;
    const scaleZ = baseRadius / sqrtAspect;
    const effR = Math.max(scaleX, scaleZ) * 0.96;

    if (isFootprintSkipped(x, z, effR)) {
      return false;
    }
    if (!grid.canPlace(x, z, effR, mortarGap)) {
      return false;
    }

    grid.insert(x, z, effR);
    const scaleY = isHero ? 0.94 + rand() * 0.2 : 0.78 + rand() * 0.22;
    const liftJitter = (rand() - 0.5) * 0.005;
    placements.push({
      x,
      y: options.heightAt(x, z) + presetCfg.baseLift + liftJitter,
      z,
      yaw: rand() * Math.PI * 2,
      scaleX,
      scaleY,
      scaleZ,
      effectiveRadius: effR,
      variant,
      toneIdx: Math.floor(rand() * paletteColors.length),
      tintFactor: 0.94 + rand() * 0.12,
      warmShift: (rand() - 0.5) * 0.08 + warmBias,
      isHero,
    });
    return true;
  };

  // 1. Optional circular rings (e.g., Central Plaza promenade apron — hand-laid individual stones)
  if (options.rings) {
    for (const ring of options.rings) {
      const bandHalfWidth = Math.max(0.74, (ring.widthScale ?? 0.98) * 0.84);
      const circumference = Math.PI * 2 * ring.radius;
      const arcSteps = Math.max(36, Math.round(circumference / 0.36));

      // Pass 1: Large rounded hero flagstones weaving organically around the promenade apron
      for (let i = 0; i < arcSteps; i += 1) {
        const baseAngle = (i / arcSteps) * Math.PI * 2;
        for (const radialBand of [-0.55, 0.0, 0.55]) {
          const a = baseAngle + (rand() - 0.5) * (0.22 / Math.max(1, ring.radius));
          const r = ring.radius + radialBand * bandHalfWidth + (rand() - 0.5) * 0.14;
          const x = ring.centerX + Math.cos(a) * r;
          const z = ring.centerZ + Math.sin(a) * r;
          const stoneR = 0.22 + rand() * 0.12;
          const variant = rand() < 0.56 ? 0 : 1;
          tryPlaceStone(x, z, stoneR, 0.068 + rand() * 0.032, variant, true);
        }
      }

      // Pass 2: Medium companion flagstones nestling between hero slabs
      const medTries = Math.round(arcSteps * 4.5);
      for (let i = 0; i < medTries; i += 1) {
        const a = rand() * Math.PI * 2;
        const r = ring.radius + (rand() * 2 - 1) * (bandHalfWidth * 0.88);
        const x = ring.centerX + Math.cos(a) * r;
        const z = ring.centerZ + Math.sin(a) * r;
        const stoneR = 0.15 + rand() * 0.07;
        const variant = rand() < 0.5 ? 1 : 0;
        tryPlaceStone(x, z, stoneR, 0.062 + rand() * 0.03, variant, true);
      }

      // Pass 3: Small rounded chinking cobbles completing ~55% stone / 45% ochre earth balance
      const cobbleTries = Math.round(arcSteps * 4.2);
      for (let i = 0; i < cobbleTries; i += 1) {
        const a = rand() * Math.PI * 2;
        const r = ring.radius + (rand() * 2 - 1) * (bandHalfWidth * 0.94);
        const x = ring.centerX + Math.cos(a) * r;
        const z = ring.centerZ + Math.sin(a) * r;
        const stoneR = 0.095 + rand() * 0.055;
        const variant = rand() < 0.74 ? 2 : 1;
        tryPlaceStone(x, z, stoneR, 0.058 + rand() * 0.03, variant, false);
      }
    }
  }

  // 2. Organic path curves: Primary avenues (~55% balanced individual flagstones) vs. Secondary (loose stones)
  for (const curve of options.curves) {
    if (!curve.steppingStones) continue;
    const isSecondary = curve.hierarchy === 'secondary';
    const samples = sampleOrganicPathCurve(curve, 16);
    if (samples.length < 2) continue;
    const totalLen = samples[samples.length - 1].distAlong;

    const sampleAtDist = (dist: number) => {
      for (let i = 1; i < samples.length - 1; i += 1) {
        if (samples[i].distAlong >= dist) return samples[i];
      }
      return samples[samples.length - 2];
    };

    if (!isSecondary) {
      // --- PRIMARY AVENUE PASS 1: Chunky rounded hero flagstones with crisp warm ochre mortar joints ---
      let cursorDist = 0.18;
      while (cursorDist < totalLen - 0.14) {
        const pt = sampleAtDist(cursorDist);
        const nx = -pt.tz;
        const nz = pt.tx;

        if (Math.hypot(pt.x, pt.z) >= plazaExcludeR - 0.35) {
          const usableHalfW = Math.max(0.45, pt.halfWidth * 0.86);
          const lanes = [-0.74, -0.24, 0.24, 0.74];
          for (const lane of lanes) {
            if (rand() > 0.85) continue;
            const stoneR = 0.22 + rand() * 0.12;
            const maxLat = Math.max(0.08, usableHalfW - stoneR * 0.85);
            const lat = THREE.MathUtils.clamp(
              lane * maxLat + (rand() - 0.5) * 0.2,
              -maxLat,
              maxLat
            );
            const alongJitter = (rand() - 0.5) * 0.22;
            const sx = pt.x + nx * lat + pt.tx * alongJitter;
            const sz = pt.z + nz * lat + pt.tz * alongJitter;
            if (plazaExcludeR > 0 && Math.hypot(sx, sz) < plazaExcludeR - 0.55) {
              continue;
            }
            const variant = rand() < 0.55 ? 0 : 1;
            tryPlaceStone(sx, sz, stoneR, 0.068 + rand() * 0.032, variant, true);
          }
        }
        cursorDist += 0.32 + rand() * 0.1;
      }

      // --- PRIMARY AVENUE PASS 2: Medium companion slabs weaving into open pockets ---
      let medDist = 0.15;
      while (medDist < totalLen - 0.12) {
        const pt = sampleAtDist(medDist);
        const nx = -pt.tz;
        const nz = pt.tx;

        if (Math.hypot(pt.x, pt.z) >= plazaExcludeR - 0.35) {
          const usableHalfW = Math.max(0.46, pt.halfWidth * 0.89);
          for (let attempt = 0; attempt < 5; attempt += 1) {
            const stoneR = 0.15 + rand() * 0.072;
            const maxLat = Math.max(0.1, usableHalfW - stoneR * 0.82);
            const lat = (rand() * 2 - 1) * maxLat;
            const alongJitter = (rand() - 0.5) * 0.26;
            const sx = pt.x + nx * lat + pt.tx * alongJitter;
            const sz = pt.z + nz * lat + pt.tz * alongJitter;
            if (plazaExcludeR > 0 && Math.hypot(sx, sz) < plazaExcludeR - 0.55) {
              continue;
            }
            const variant = rand() < 0.55 ? 1 : 0;
            tryPlaceStone(sx, sz, stoneR, 0.062 + rand() * 0.03, variant, true);
          }
        }
        medDist += 0.26 + rand() * 0.08;
      }

      // --- PRIMARY AVENUE PASS 3: Small rounded chinking cobbles completing ~55% balanced mosaic ---
      let cobbleDist = 0.15;
      while (cobbleDist < totalLen - 0.12) {
        const pt = sampleAtDist(cobbleDist);
        const nx = -pt.tz;
        const nz = pt.tx;

        if (Math.hypot(pt.x, pt.z) >= plazaExcludeR - 0.35) {
          const usableHalfW = Math.max(0.48, pt.halfWidth * 0.92);
          for (let attempt = 0; attempt < 4; attempt += 1) {
            const stoneR = 0.095 + rand() * 0.052;
            const maxLat = Math.max(0.1, usableHalfW - stoneR * 0.8);
            const lat = (rand() * 2 - 1) * maxLat;
            const alongJitter = (rand() - 0.5) * 0.28;
            const sx = pt.x + nx * lat + pt.tx * alongJitter;
            const sz = pt.z + nz * lat + pt.tz * alongJitter;
            if (plazaExcludeR > 0 && Math.hypot(sx, sz) < plazaExcludeR - 0.55) {
              continue;
            }
            const variant = rand() < 0.74 ? 2 : 1;
            tryPlaceStone(sx, sz, stoneR, 0.058 + rand() * 0.03, variant, false);
          }
        }
        cobbleDist += 0.28 + rand() * 0.1;
      }
    } else {
      // --- SECONDARY TRAIL: Loose individual stepping stones & sparse edge gravel (ZERO rosettes!) ---
      let stepDist = 0.6 + rand() * 0.35;
      while (stepDist < totalLen - 0.35) {
        const pt = sampleAtDist(stepDist);
        const nx = -pt.tz;
        const nz = pt.tx;

        if (Math.hypot(pt.x, pt.z) >= plazaExcludeR + 0.15) {
          const stoneR = 0.15 + rand() * 0.085;
          const lat = (rand() * 2 - 1) * (pt.halfWidth * 0.54);
          const sx = pt.x + nx * lat;
          const sz = pt.z + nz * lat;
          const variant = rand() < 0.45 ? 0 : rand() < 0.75 ? 1 : 2;
          tryPlaceStone(sx, sz, stoneR, 0.26 + rand() * 0.12, variant, true, 0.04);
        }
        stepDist += 0.9 + rand() * 0.55;
      }

      // Sparse individual small pebbles / gravel near secondary trail margins
      let pebbleDist = 0.42 + rand() * 0.35;
      while (pebbleDist < totalLen - 0.3) {
        const pt = sampleAtDist(pebbleDist);
        const nx = -pt.tz;
        const nz = pt.tx;

        if (Math.hypot(pt.x, pt.z) >= plazaExcludeR + 0.15) {
          const side = rand() > 0.5 ? 1 : -1;
          const stoneR = 0.078 + rand() * 0.048;
          const lat = side * pt.halfWidth * (0.48 + rand() * 0.42);
          const sx = pt.x + nx * lat;
          const sz = pt.z + nz * lat;
          tryPlaceStone(sx, sz, stoneR, 0.22 + rand() * 0.1, 2, false, 0.05);
        }
        pebbleDist += 0.7 + rand() * 0.52;
      }
    }
  }

  // Bucket individual stones by archetype variant (0..2) so all paths use strictly 3 draw calls!
  const buckets: PlacedStoneTransform[][] = INDIVIDUAL_STONE_SPECS.map(() => []);
  for (const p of placements) {
    buckets[p.variant].push(p);
  }

  const sharedMat = applyCozyPainterlySurface(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.04,
      flatShading: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    'cozy_stone',
    {
      detailStrength: 1.0,
      mossStrength:
        stylePreset === 'mossy_cobble'
          ? 0.65
          : stylePreset === 'mountain_trail'
            ? 0.42
            : 0.24,
    }
  );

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
  const warmColor = new THREE.Color('#fff2de');
  const coolColor = new THREE.Color('#eaeff5');
  const baseThemeTint = resolveStoneThemeTint(options.theme);

  const primaryName = options.primaryMeshName ?? 'E18ParkSteppingPavers';

  const applyStoneColor = (
    item: PlacedStoneTransform,
    themeTint: THREE.Color,
    out: THREE.Color
  ) => {
    out
      .copy(paletteColors[item.toneIdx % paletteColors.length])
      .multiply(themeTint)
      .multiplyScalar(item.tintFactor);
    if (item.warmShift > 0) {
      out.lerp(warmColor, item.warmShift);
    } else {
      out.lerp(coolColor, -item.warmShift);
    }
  };

  for (let v = 0; v < INDIVIDUAL_STONE_SPECS.length; v += 1) {
    const stoneGeo = createIndividualFlagstoneArchetype(v, stylePreset);
    stonesPerSegment.push(1);

    // Order hero flagstones first and smaller filler cobbles last (with even stride within each group)
    // so low-quality thinning trims filler stones uniformly while keeping main stepping stones intact!
    const rawItems = buckets[v];
    const reorderEvenly = (list: PlacedStoneTransform[]): PlacedStoneTransform[] => {
      if (list.length <= 4) return list;
      const out: PlacedStoneTransform[] = [];
      const stride = 3;
      const visited = new Uint8Array(list.length);
      let cursor = 0;
      while (out.length < list.length) {
        while (visited[cursor]) {
          cursor = (cursor + 1) % list.length;
        }
        visited[cursor] = 1;
        out.push(list[cursor]);
        cursor = (cursor + stride) % list.length;
      }
      return out;
    };
    const heroes = reorderEvenly(rawItems.filter((item) => item.isHero));
    const fillers = reorderEvenly(rawItems.filter((item) => !item.isHero));
    const items = [...heroes, ...fillers];
    buckets[v] = items;
    fullCounts.push(items.length);

    if (items.length === 0) {
      stoneGeo.dispose();
      continue;
    }

    const inst = new THREE.InstancedMesh(stoneGeo, sharedMat, items.length);
    inst.name = v === 0 ? primaryName : `${primaryName}_Variant${v + 1}`;
    inst.receiveShadow = true;

    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      dummy.position.set(item.x, item.y, item.z);
      writeTerrainAlignedOrientation(
        item.x,
        item.z,
        Math.sin(item.yaw),
        Math.cos(item.yaw),
        options.heightAt,
        dummy.quaternion,
        tmpUp,
        tmpForward,
        tmpRight,
        tmpBasis
      );
      dummy.scale.set(item.scaleX, item.scaleY, item.scaleZ);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);

      applyStoneColor(item, baseThemeTint, tmpColor);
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
        applyStoneColor(items[i], nextTint, tmpColor);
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
