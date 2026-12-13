/**
 * Pure Cozy Low Poly Terrain Palette, Regional Field & Organic Edge Blend Rules.
 *
 * Strictly framework-agnostic (zero Three.js, React, or DOM imports) so Aldea Brisa,
 * Sendero de los Cristales, Bosque de Datos, and the Procedural World Generator share
 * one consistent rural European Cozy Low Poly visual foundation.
 */

export type CozyPathHierarchy = 'primary' | 'secondary';

export interface CozyTerrainColorTokens {
  /** Base warm meadow green (Verde pradera). */
  readonly meadowGreen: string;
  /** Sunlit warm yellow-green (Verde cálido). */
  readonly warmGreen: string;
  /** Earthy olive green for shaded/older turf (Verde oliva). */
  readonly oliveGreen: string;
  /** Subtle warm golden dry-grass / high-traffic tint (Zona ocre transitada). */
  readonly dryGrassOchre: string;
  /** Compacted ochre dirt path color (Tierra ocre). */
  readonly ochreEarth: string;
  /** Slightly brighter sun-baked center of main dirt paths. */
  readonly ochreEarthLight: string;
  /** Damp earth / matte mud patch color (Tierra húmeda). */
  readonly dampEarth: string;
  /** Warm sandstone flagstone tone (Piedra cálida). */
  readonly warmStone: string;
  /** Light cream-limestone flagstone tone. */
  readonly creamStone: string;
  /** Neutral warm-gray cobble/boulder tone (Piedra gris). */
  readonly grayStone: string;
  /** Beveled stone curbstone top tone (Bordillo). */
  readonly curbStoneTop: string;
  /** Beveled stone curbstone side/shadow tone. */
  readonly curbStoneSide: string;
}

/**
 * Canonical "1. Clásica Acogedora" Cozy Low Poly palette derived from the
 * approved Aldea Brisa reference sheet (clean, balanced, warm rural village).
 */
export const COZY_CLASICA_PALETTE: CozyTerrainColorTokens = {
  meadowGreen: '#759d43',
  warmGreen: '#95b94a',
  oliveGreen: '#637e3a',
  dryGrassOchre: '#baa454',
  ochreEarth: '#ca9859',
  ochreEarthLight: '#daad73',
  dampEarth: '#865d3a',
  warmStone: '#ccbc9f',
  creamStone: '#dcd0ba',
  grayStone: '#958f88',
  curbStoneTop: '#c8c0b5',
  curbStoneSide: '#9b9389',
};

/**
 * "3. Primavera Viva" palette with lusher spring meadow greens and vibrant sunlit clearings.
 */
export const COZY_PRIMAVERA_VIVA_PALETTE: CozyTerrainColorTokens = {
  meadowGreen: '#69a63f',
  warmGreen: '#90c248',
  oliveGreen: '#5b8238',
  dryGrassOchre: '#b8a852',
  ochreEarth: '#cf9a5a',
  ochreEarthLight: '#ddb076',
  dampEarth: '#875e3c',
  warmStone: '#cfc0a4',
  creamStone: '#dfd4be',
  grayStone: '#97918a',
  curbStoneTop: '#ccc4b9',
  curbStoneSide: '#9e968c',
};

/**
 * Approved master blend ("Equilibrio entre Clásica Acogedora y Primavera Viva"):
 * preserves the crisp ochre-and-stone readability of Clásica Acogedora while bringing
 * the fresh spring meadow greens and floral harmony of Primavera Viva.
 */
export const COZY_BALANCED_SPRING_PALETTE: CozyTerrainColorTokens = {
  meadowGreen: '#6ca441',
  warmGreen: '#93be49',
  oliveGreen: '#5f8039',
  dryGrassOchre: '#b9a653',
  ochreEarth: '#ce9959',
  ochreEarthLight: '#dcaf75',
  dampEarth: '#865d3b',
  warmStone: '#cebea2',
  creamStone: '#ded2bc',
  grayStone: '#969089',
  curbStoneTop: '#cac2b7',
  curbStoneSide: '#9c958b',
};

/**
 * Shared floral, blossom, and mossy-cobble accent tokens matching the Primavera Viva
 * & Clásica Acogedora reference sheet (sakura pink, white blossom, lavender, buttercup, moss).
 */
export const COZY_FLORAL_ACCENT_TOKENS = {
  sakuraPink: '#f18ba7',
  sakuraPinkDeep: '#dc6d8c',
  blossomWhite: '#faf5ec',
  buttercupYellow: '#f3c647',
  daisyWhite: '#fbf8f0',
  lavenderPurple: '#9b79df',
  mossyCobbleGreen: '#6d993e',
  mossyCobbleOlive: '#587e34',
  terracottaCliff: '#b67852',
  terracottaCliffDeep: '#84523d',
} as const;

export interface CozyRegionalFieldSample {
  /** Warm sunlit clearing bias in [0, 1]. */
  readonly sunlit: number;
  /** Earther olive-moss meadow bias in [0, 1]. */
  readonly olive: number;
  /** Dry golden-ochre worn-meadow bias in [0, 1]. */
  readonly dryOchre: number;
  /** Lush deeper meadow pocket bias in [0, 1]. */
  readonly lush: number;
  /** Smooth organic edge perturbation in [-1, 1] for irregular grass/earth transitions. */
  readonly edgeNoise: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Computes a soft worn-earth / dry-grass halo weight [0, 1] around building thresholds,
 * plazas, or high-traffic hubs so structures blend naturally into the meadow turf.
 */
export function computeCozyStructureWearFactor(
  distFromFootprintCenter: number,
  footprintRadius: number,
  edgeNoise: number
): number {
  const warped = distFromFootprintCenter + edgeNoise * 0.28;
  return 1 - smoothstep(footprintRadius * 0.72, footprintRadius + 1.35, warped);
}

/**
 * Continuous low-frequency spatial field defining cozy regional turf variation
 * (lush green groves, warm sunlit clearings, olive pockets, and subtle worn ochre
 * areas) with zero harsh triangle-to-triangle jitter.
 */
export function sampleCozyRegionalField(
  x: number,
  z: number,
  seedOffset = 0
): CozyRegionalFieldSample {
  const s = seedOffset * 0.017;

  // Broad sunlit warm clearings (low spatial frequency so transitions feel painterly)
  const broadSun =
    Math.sin(x * 0.17 + z * 0.13 + 0.4 + s) * 0.56 +
    Math.cos(x * 0.11 - z * 0.19 + 1.1 - s) * 0.44;
  const medSun =
    Math.sin(x * 0.34 - z * 0.28 + 2.0 + s) * 0.52 +
    Math.cos(x * 0.27 + z * 0.36 - 0.6) * 0.48;
  const sunlit = smoothstep(-0.32, 0.72, broadSun * 0.68 + medSun * 0.32);

  // Warm olive green pockets near tree lines, meadows, and slopes
  const oliveRaw =
    Math.sin(x * 0.21 - z * 0.24 + 2.4 - s) * 0.54 +
    Math.cos(x * 0.39 + z * 0.29 - 1.2 + s) * 0.46;
  const olive = smoothstep(-0.08, 0.76, oliveRaw);

  // Subtle dry-grass / worn golden ochre zones (equilibrio regional without overdoing it)
  const dryRaw =
    Math.sin(x * 0.15 + z * 0.22 - 1.8 + s) * 0.58 +
    Math.cos(x * 0.33 - z * 0.25 + 0.9) * 0.42;
  const dryOchre = smoothstep(0.22, 0.88, dryRaw) * 0.72;

  // Deeper lush green zones away from sunlit dry clearings
  const lushRaw = -broadSun * 0.55 + Math.cos(x * 0.25 + z * 0.21 + 3.1) * 0.45;
  const lush = smoothstep(0.06, 0.78, lushRaw);

  // Organic edge noise for irregular grass -> earth -> stone borders
  const edgeNoise =
    Math.sin(x * 0.78 + z * 0.64 + 0.5 + s) * 0.52 +
    Math.cos(x * 1.32 - z * 1.15 - 0.9) * 0.32 +
    Math.sin(x * 2.15 + z * 1.88 + 1.7) * 0.16;

  return {
    sunlit,
    olive,
    dryOchre,
    lush,
    edgeNoise: Math.max(-1, Math.min(1, edgeNoise)),
  };
}

export interface CozyPathEdgeBlend {
  /** Weight [0, 1] of compacted ochre dirt bleeding into terrain vertices. */
  readonly soilBlend: number;
  /** Weight [0, 1] of warm dry-olive/ochre worn grass along the irregular path shoulder. */
  readonly dryRimBlend: number;
}

/**
 * Computes soft, irregular transition weights between grass and compacted earth around
 * a path or plaza given signed distance from the path outer edge (<= 0 inside path,
 * > 0 outside path in meters).
 */
export function computeCozyPathEdgeBlend(
  signedDistFromEdge: number,
  edgeNoise: number,
  hierarchy: CozyPathHierarchy | 'plaza'
): CozyPathEdgeBlend {
  // Primary avenues & plaza have cleaner, slightly tighter transitions; secondary trails feather organically
  const warpAmp = hierarchy === 'secondary' ? 0.34 : 0.24;
  const featherWidth = hierarchy === 'secondary' ? 1.18 : 0.95;
  const warpedDist = signedDistFromEdge + edgeNoise * warpAmp;

  // Inner compacted dirt bleed extends slightly beyond geometric ribbon so edges never look pasted on
  const soilBlend = 1 - smoothstep(-0.18, featherWidth * 0.58, warpedDist);

  // Soft dry-ochre/olive grass collar framing the dirt edge
  const rimInner = smoothstep(-0.15, featherWidth * 0.38, warpedDist);
  const rimOuter = 1 - smoothstep(featherWidth * 0.35, featherWidth * 1.48, warpedDist);
  const dryRimBlend = clamp01(
    rimInner * rimOuter * (hierarchy === 'secondary' ? 0.85 : 0.7)
  );

  return { soilBlend, dryRimBlend };
}

/**
 * Deterministic 2D value hash in [0, 1] for subtle organic placement jitter without patterns.
 */
export function cozyHash2D(a: number, b: number): number {
  const h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123;
  return h - Math.floor(h);
}
