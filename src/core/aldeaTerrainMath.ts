/**
 * Pure Aldea Brisa Terrain, Sinuous Río Brisa & Organic Path Geometry Rules.
 *
 * Strictly framework-agnostic (zero Three.js, React, or DOM imports) so terrain
 * sculpting, contoured dirt paths, Low Poly stepping stones, translucent water
 * depth, shoreline dressing, continuous river collision, and minimap projection
 * share a single deterministic source of truth.
 */

export const ALDEA_MAIN_TOP_Y = 0.34;
export const RIO_BRISA_WATER_Y = ALDEA_MAIN_TOP_Y - 0.14; // 0.20 m

export interface RioBrisaProfile {
  readonly centerZ: number;
  /** Half-width of the water surface at coordinate x (meters). */
  readonly waterHalfWidth: number;
  /** Half-width of the gently sloped carved bank + shallow rim (meters). */
  readonly bankHalfWidth: number;
  /** Maximum riverbed carve depth below ALDEA_MAIN_TOP_Y at the channel spine (meters). */
  readonly maxDepth: number;
  /** Normalized lagoon widening factor in [0, 1] (peaks in the scenic Remanso). */
  readonly lagoonFactor: number;
}

export interface WalkableDeckSpec {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly centerX: number;
  readonly centerZ: number;
}

/** Arched timber bridge spanning Río Brisa south of the Plaza. */
export const RIO_BRISA_BRIDGE: WalkableDeckSpec = {
  minX: -3.7,
  maxX: -0.3,
  minZ: 13.0,
  maxZ: 17.8,
  centerX: -2.0,
  centerZ: 15.4,
};

/** Walkable rustic wooden pier extending from the north shore into the Remanso lagoon. */
export const RIO_BRISA_PIER: WalkableDeckSpec = {
  minX: 4.45,
  maxX: 6.35,
  minZ: 11.45,
  maxZ: 14.65,
  centerX: 5.4,
  centerZ: 13.05,
};

/**
 * Pure dimensional contract for the walkable hexagonal Plaza Central Kiosk:
 * - Two opposite grand stone staircases at South (+Z) and North (-Z)
 * - Generous interior ring around the compact central Red Raíz crystal pedestal
 */
export const ALDEA_KIOSK_LAYOUT = {
  centerX: 0,
  centerZ: 0,
  columnRadius: 2.52,
  /** Apothem from center to the flat North/South hexagonal faces (columnRadius * sqrt(3)/2). */
  apothem: 2.182,
  deckOuterRadius: 2.86,
  deckHeightOffset: 0.34,
  crystalPedestalRadius: 0.58,
  stairHalfWidth: 0.98,
  stairInnerZ: 2.18,
  stairOuterZ: 3.34,
  /** Indices of the 2 open entrance edges (South=+Z is edge 1, North=-Z is edge 4). */
  openEdgeIndices: [1, 4] as const,
} as const;

export const ALDEA_ISLAND_BASE_RADIUS = 25.4;
export const ALDEA_PERIMETER_WALL_HALF_THICKNESS = 0.34;

/**
 * Exact organic outer cliff rim radius of the Aldea Brisa floating island at polar angle `angle`
 * (`Math.atan2(z, x)`). Shared by terrain mesh sculpting and perimeter wall placement.
 */
export function getAldeaIslandRimRadius(angle: number): number {
  const edgeWave = 1 + Math.sin(angle * 5) * 0.028 + Math.cos(angle * 3) * 0.02;
  return ALDEA_ISLAND_BASE_RADIUS * edgeWave;
}

/**
 * Centerline radius of the medium-height masonry stone wall inset safely onto solid turf
 * inside the island cliff rim (always 1.1–2.4 m clear of the drop-off).
 */
export function getAldeaPerimeterWallRadius(angle: number): number {
  return 23.62 + Math.sin(angle * 5) * 0.32 + Math.cos(angle * 3) * 0.24;
}

/**
 * Walkable inner stone face radius of the island perimeter wall at polar angle `angle`.
 */
export function getAldeaPerimeterWallInnerRadius(angle: number): number {
  return getAldeaPerimeterWallRadius(angle) - ALDEA_PERIMETER_WALL_HALF_THICKNESS;
}

function wrapAngleDiff(a: number, b: number): number {
  let diff = (a - b + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

/**
 * Identifies natural architectural openings in the island perimeter stone wall:
 * - 'waterfall': SW cliff cascade where Río Brisa pours off the island
 * - 'sendero': NW gateway framing the trailhead toward Sendero de los Cristales
 */
export function isAldeaPerimeterWallOpening(
  angle: number
): 'waterfall' | 'sendero' | null {
  // SW waterfall lip at (-17.65, +17.65) -> atan2 ≈ +2.356 rad
  if (Math.abs(wrapAngleDiff(angle, 2.35)) < 0.19) {
    return 'waterfall';
  }
  // NW Sendero de los Cristales trailhead direction (-9.2, -13.2) -> atan2 ≈ -2.18 rad
  if (Math.abs(wrapAngleDiff(angle, -2.18)) < 0.125) {
    return 'sendero';
  }
  return null;
}

export interface OrganicPathCurveSpec {
  readonly id: string;
  readonly halfWidth: number;
  readonly controlPoints: readonly (readonly [number, number])[];
  /** Visual hierarchy: primary avenues (wider + flagstones + curbstones) vs secondary trails (simpler earth + sparse stones). */
  readonly hierarchy?: 'primary' | 'secondary';
  /** Whether to scatter Low Poly stepping flagstones along this path. */
  readonly steppingStones: boolean;
  readonly stoneSpacing: number;
}

export interface SampledCurvePoint {
  readonly x: number;
  readonly z: number;
  readonly tx: number;
  readonly tz: number;
  readonly halfWidth: number;
  readonly distAlong: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function smoothstepRange(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Returns the world Z centerline of sinuous Río Brisa at coordinate X.
 * Passes cleanly under the arched bridge at (-2.0, 15.40), opens into the scenic
 * Remanso lagoon around (+5.5, 15.45), and exits over the SW waterfall cliff.
 */
export function getRioBrisaCenterZ(x: number): number {
  return 15.08 - x * 0.16 + Math.sin((x + 2.0) * 0.2) * 1.25;
}

/**
 * Returns the full geometric cross-section of Río Brisa at world X:
 * - Natural stream width (~1.42 m half-width) with gentle organic variation
 * - Scenic Remanso (lagoon) widening around x = +5.5 (up to ~3.05 m half-width)
 * - Clean narrowing right under the arched bridge (-2.0) and approaching the SW waterfall lip
 */
export function getRioBrisaProfile(x: number): RioBrisaProfile {
  const centerZ = getRioBrisaCenterZ(x);

  // Smooth Gaussian-like Remanso widening centered near x = +5.5
  const lagoonDx = (x - 5.5) / 4.2;
  const lagoonFactor = Math.exp(-lagoonDx * lagoonDx);

  // Subtle organic stream width modulation
  const organicWobble = Math.sin(x * 0.42 + 0.7) * 0.14;

  // Taper smoothly near the eastern spring headwaters (x > 18.5)
  const springTaper = 1 - smoothstepRange(18.2, 22.0, x) * 0.35;

  // Keep bridge crossing crisp (~1.48 m half-width)
  const bridgeDx = (x + 2.0) / 2.2;
  const bridgePinch = 1 - Math.exp(-bridgeDx * bridgeDx) * 0.08;

  const waterHalfWidth =
    (1.44 + organicWobble + lagoonFactor * 1.56) * springTaper * bridgePinch;
  const bankHalfWidth = waterHalfWidth + 1.32 + lagoonFactor * 0.45;
  const maxDepth = 0.74 + lagoonFactor * 0.26;

  return {
    centerZ,
    waterHalfWidth,
    bankHalfWidth,
    maxDepth,
    lagoonFactor,
  };
}

/**
 * Evaluates whether world point (x, z) lies inside the active carved channel of Río Brisa.
 */
export function getRioBrisaChannelDistance(
  x: number,
  z: number
): {
  readonly profile: RioBrisaProfile;
  readonly signedDistFromWaterEdge: number;
  readonly absDistFromSpine: number;
  readonly insideSpanX: boolean;
} {
  const profile = getRioBrisaProfile(x);
  const absDistFromSpine = Math.abs(z - profile.centerZ);
  const insideSpanX = x >= -19.5 && x <= 21.8;
  // Smooth end cap around eastern spring basin (x ~ 21.0)
  const eastCapExtra = x > 20.0 ? (x - 20.0) * 1.4 : 0;
  const signedDistFromWaterEdge =
    absDistFromSpine + eastCapExtra - profile.waterHalfWidth;

  return {
    profile,
    signedDistFromWaterEdge,
    absDistFromSpine,
    insideSpanX,
  };
}

/**
 * Checks whether (x, z) sits on the walkable timber bridge deck over Río Brisa.
 */
export function isOnRioBrisaBridge(x: number, z: number): boolean {
  return (
    x >= RIO_BRISA_BRIDGE.minX &&
    x <= RIO_BRISA_BRIDGE.maxX &&
    z >= RIO_BRISA_BRIDGE.minZ &&
    z <= RIO_BRISA_BRIDGE.maxZ
  );
}

/**
 * Checks whether (x, z) sits on the walkable rustic wooden pier over the Remanso lagoon.
 */
export function isOnRioBrisaPier(x: number, z: number): boolean {
  return (
    x >= RIO_BRISA_PIER.minX &&
    x <= RIO_BRISA_PIER.maxX &&
    z >= RIO_BRISA_PIER.minZ &&
    z <= RIO_BRISA_PIER.maxZ
  );
}

/**
 * Smooth Catmull-Rom 2D path network connecting Aldea Brisa's Plaza, houses,
 * Capilla, Bosque, Eólicas, Campo Ganadero, Campos de cultivo, Puente, and Muelle.
 */
export const ALDEA_PATH_CURVES: readonly OrganicPathCurveSpec[] = [
  {
    id: 'plaza_to_casa_mito',
    halfWidth: 1.34,
    hierarchy: 'primary',
    controlPoints: [
      [-3.8, -0.3],
      [-6.4, -0.9],
      [-9.2, -1.65],
      [-10.2, -1.85],
    ],
    steppingStones: true,
    stoneSpacing: 1.32,
  },
  {
    id: 'plaza_to_capilla',
    halfWidth: 1.28,
    hierarchy: 'primary',
    controlPoints: [
      [1.1, -3.7],
      [2.5, -5.6],
      [3.9, -7.2],
      [4.6, -8.3],
    ],
    steppingStones: true,
    stoneSpacing: 1.3,
  },
  {
    id: 'plaza_to_bosque_sendero',
    halfWidth: 1.24,
    hierarchy: 'primary',
    controlPoints: [
      [-2.8, -3.2],
      [-5.1, -6.2],
      [-7.4, -9.8],
      [-9.1, -13.1],
    ],
    steppingStones: true,
    stoneSpacing: 1.38,
  },
  {
    id: 'capilla_to_eolicas',
    halfWidth: 1.02,
    hierarchy: 'secondary',
    controlPoints: [
      [4.8, -6.8],
      [7.4, -8.1],
      [9.9, -9.6],
      [11.6, -10.6],
    ],
    steppingStones: true,
    stoneSpacing: 1.82,
  },
  {
    id: 'plaza_to_ganadero',
    halfWidth: 1.06,
    hierarchy: 'secondary',
    controlPoints: [
      [-3.2, 3.0],
      [-5.4, 4.4],
      [-7.5, 5.7],
      [-8.8, 6.5],
    ],
    steppingStones: true,
    stoneSpacing: 1.78,
  },
  {
    id: 'plaza_to_east_pasture',
    halfWidth: 1.04,
    hierarchy: 'secondary',
    controlPoints: [
      [3.9, 0.8],
      [6.8, 1.5],
      [9.6, 1.9],
      [12.4, 2.3],
    ],
    steppingStones: true,
    stoneSpacing: 1.85,
  },
  {
    id: 'east_to_campos',
    halfWidth: 0.96,
    hierarchy: 'secondary',
    controlPoints: [
      [6.8, 1.6],
      [8.0, 3.5],
      [8.8, 5.1],
      [9.4, 6.0],
    ],
    steppingStones: true,
    stoneSpacing: 1.76,
  },
  {
    id: 'plaza_to_bridge',
    halfWidth: 1.4,
    hierarchy: 'primary',
    controlPoints: [
      [-0.3, 3.8],
      [-1.0, 6.9],
      [-1.75, 10.3],
      [-2.0, 13.45],
    ],
    steppingStones: true,
    stoneSpacing: 1.28,
  },
  {
    id: 'bridge_to_south_lookout',
    halfWidth: 1.38,
    hierarchy: 'primary',
    controlPoints: [
      [-2.0, 17.35],
      [-2.0, 18.8],
      [-2.0, 20.5],
    ],
    steppingStones: true,
    stoneSpacing: 1.26,
  },
  {
    id: 'bridge_branch_to_pier',
    halfWidth: 0.98,
    hierarchy: 'secondary',
    controlPoints: [
      [8.3, 4.4],
      [6.9, 6.8],
      [6.1, 9.5],
      [5.4, 11.75],
    ],
    steppingStones: true,
    stoneSpacing: 1.74,
  },
];

function catmullRom1D(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

/**
 * Samples an OrganicPathCurveSpec into evenly parameterized centerline points with unit tangents.
 */
export function sampleOrganicPathCurve(
  spec: OrganicPathCurveSpec,
  subdivisionsPerSpan = 8
): SampledCurvePoint[] {
  const pts = spec.controlPoints;
  if (pts.length < 2) return [];

  const raw: { x: number; z: number }[] = [];
  const spans = pts.length - 1;
  for (let i = 0; i < spans; i += 1) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const steps = i === spans - 1 ? subdivisionsPerSpan : subdivisionsPerSpan - 1;
    for (let s = 0; s <= steps; s += 1) {
      const t = s / subdivisionsPerSpan;
      raw.push({
        x: catmullRom1D(p0[0], p1[0], p2[0], p3[0], t),
        z: catmullRom1D(p0[1], p1[1], p2[1], p3[1], t),
      });
    }
  }

  const out: SampledCurvePoint[] = [];
  let accum = 0;
  for (let i = 0; i < raw.length; i += 1) {
    const prev = raw[Math.max(0, i - 1)];
    const curr = raw[i];
    const next = raw[Math.min(raw.length - 1, i + 1)];
    if (i > 0) {
      accum += Math.hypot(curr.x - prev.x, curr.z - prev.z);
    }
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    // Slight natural organic width breathing along the path
    const widthPulse = 1 + Math.sin(accum * 0.85 + i * 0.2) * 0.08;
    out.push({
      x: curr.x,
      z: curr.z,
      tx: dx / len,
      tz: dz / len,
      halfWidth: spec.halfWidth * widthPulse,
      distAlong: accum,
    });
  }
  return out;
}

// Pre-sampled polyline cache for fast deterministic point-to-path distance queries
const PRECOMPUTED_PATH_POLYLINES: readonly {
  readonly id: string;
  readonly halfWidth: number;
  readonly hierarchy: 'primary' | 'secondary';
  readonly points: readonly SampledCurvePoint[];
}[] = ALDEA_PATH_CURVES.map((spec) => ({
  id: spec.id,
  halfWidth: spec.halfWidth,
  hierarchy: spec.hierarchy ?? 'primary',
  points: sampleOrganicPathCurve(spec, 6),
}));

function distToSegment2D(
  px: number,
  pz: number,
  x1: number,
  z1: number,
  x2: number,
  z2: number
): number {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) return Math.hypot(px - x1, pz - z1);
  const t = clamp(((px - x1) * dx + (pz - z1) * dz) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + dx * t), pz - (z1 + dz * t));
}

export interface AldeaPathDistanceInfo {
  /** Signed distance in meters from the nearest path or plaza outer edge (<= 0 inside). */
  readonly signedDist: number;
  readonly hierarchy: 'primary' | 'secondary' | 'plaza';
}

/**
 * Returns exact continuous signed distance to the nearest Aldea Brisa path or Plaza edge
 * along with its hierarchy so terrain vertex gradients and border dressing blend organically.
 */
export function getAldeaPathDistanceInfo(x: number, z: number): AldeaPathDistanceInfo {
  let bestSigned = Math.hypot(x, z) - 5.05;
  let bestHierarchy: 'primary' | 'secondary' | 'plaza' = 'plaza';

  const lookoutSigned = Math.hypot(x - -2.0, z - 20.3) - 2.42;
  if (lookoutSigned < bestSigned) {
    bestSigned = lookoutSigned;
    bestHierarchy = 'primary';
  }

  for (const poly of PRECOMPUTED_PATH_POLYLINES) {
    const pts = poly.points;
    for (let i = 0; i < pts.length - 1; i += 1) {
      const a = pts[i];
      const b = pts[i + 1];
      const halfW = (a.halfWidth + b.halfWidth) * 0.5;
      const signed = distToSegment2D(x, z, a.x, a.z, b.x, b.z) - halfW;
      if (signed < bestSigned) {
        bestSigned = signed;
        bestHierarchy = poly.hierarchy;
      }
    }
  }

  return { signedDist: bestSigned, hierarchy: bestHierarchy };
}

/**
 * Returns true if (x, z) lies inside the Plaza clearing, south lookout clearing,
 * or any organic curved Aldea Brisa path (with optional padding for prop exclusion).
 */
export function isOnAldeaPath(x: number, z: number, extraMargin = 0): boolean {
  if (Math.hypot(x, z) <= 5.05 + extraMargin) return true;
  if (Math.hypot(x - -2.0, z - 20.3) <= 2.42 + extraMargin) return true;
  for (const poly of PRECOMPUTED_PATH_POLYLINES) {
    const pts = poly.points;
    for (let i = 0; i < pts.length - 1; i += 1) {
      const a = pts[i];
      const b = pts[i + 1];
      const halfW = (a.halfWidth + b.halfWidth) * 0.5 + extraMargin;
      if (distToSegment2D(x, z, a.x, a.z, b.x, b.z) <= halfW) {
        return true;
      }
    }
  }
  return false;
}

const ALDEA_HILLS: readonly [number, number, number, number, number][] = [
  [-14.5, -12.5, 10.5, 9.5, 1.35], // NW Bosque hill
  [14.5, -14.2, 9.2, 8.2, 1.85], // NE Eólicas hill
  [4.6, -11.2, 7.6, 6.4, 0.72], // N-NE Capilla knoll
  [-12.4, -2.0, 6.2, 5.6, 0.24], // Casa de Mito subtle rise
];

/**
 * Raw carved terrain height WITHOUT bridge/pier deck overrides so the riverbed
 * and lagoon floor stay smoothly excavated beneath the wooden decks.
 */
export function sampleAldeaBrisaBedHeight(x: number, z: number): number {
  let y = ALDEA_MAIN_TOP_Y;

  for (const [cx, cz, rx, rz, addH] of ALDEA_HILLS) {
    const d = Math.hypot((x - cx) / rx, (z - cz) / rz);
    if (d < 1.0) {
      const w = smoothstepRange(1.0, 0.0, d);
      y += addH * w * w;
    }
  }

  // Smoothly carved concave riverbed + wider Remanso lagoon basin
  const river = getRioBrisaChannelDistance(x, z);
  if (river.insideSpanX) {
    const eastFade = 1 - smoothstepRange(19.5, 22.0, x);
    const bankOuter = river.profile.bankHalfWidth;
    const innerFlat = Math.max(0.45, river.profile.waterHalfWidth * 0.42);
    if (river.absDistFromSpine < bankOuter) {
      const slopeT = smoothstepRange(bankOuter, innerFlat, river.absDistFromSpine);
      // Gentle shallow shelf near shoreline transitioning to deeper central channel
      const shallowShelf = smoothstepRange(
        bankOuter,
        river.profile.waterHalfWidth * 0.92,
        river.absDistFromSpine
      );
      const deepCore = slopeT * slopeT;
      const carveDepth =
        (shallowShelf * 0.22 + deepCore * (river.profile.maxDepth - 0.22)) * eastFade;
      y -= carveDepth;
    }
  }

  // Subtle Low Poly meadow micro-undulation outside flat plaza & river corridor
  if (Math.hypot(x, z) > 5.4 && river.absDistFromSpine > river.profile.bankHalfWidth) {
    y += Math.sin(x * 0.34) * Math.cos(z * 0.31) * 0.08;
  }

  return y;
}

/**
 * Shared continuous terrain height function for Aldea Brisa (used by Mito,
 * NPCs, bridge, pier, contoured paths, stepping stones, and all village props).
 */
export function computeAldeaBrisaGroundHeight(x: number, z: number): number {
  // Walkable hexagonal Plaza Central Kiosk deck + North & South grand stone staircases
  const kx = Math.abs(x - ALDEA_KIOSK_LAYOUT.centerX);
  const kz = Math.abs(z - ALDEA_KIOSK_LAYOUT.centerZ);
  const deckApothem = ALDEA_KIOSK_LAYOUT.apothem + 0.18;
  // Flat-top/bottom hexagon signed interior check (flat edges along ±Z)
  if (kz <= deckApothem && kz * 0.5 + kx * 0.8660254 <= deckApothem) {
    return Number((ALDEA_MAIN_TOP_Y + ALDEA_KIOSK_LAYOUT.deckHeightOffset).toFixed(3));
  }
  // Smooth elevation climb along both North (-Z) and South (+Z) grand kiosk staircases
  if (
    kx <= ALDEA_KIOSK_LAYOUT.stairHalfWidth + 0.14 &&
    kz >= ALDEA_KIOSK_LAYOUT.stairInnerZ &&
    kz <= ALDEA_KIOSK_LAYOUT.stairOuterZ
  ) {
    const rampT =
      1 -
      clamp(
        (kz - ALDEA_KIOSK_LAYOUT.stairInnerZ) /
          (ALDEA_KIOSK_LAYOUT.stairOuterZ - ALDEA_KIOSK_LAYOUT.stairInnerZ),
        0,
        1
      );
    return Number(
      (ALDEA_MAIN_TOP_Y + rampT * ALDEA_KIOSK_LAYOUT.deckHeightOffset).toFixed(3)
    );
  }

  // Walkable arched timber bridge deck over Río Brisa
  if (isOnRioBrisaBridge(x, z)) {
    const t = clamp((z - RIO_BRISA_BRIDGE.centerZ) / 4.4, -0.5, 0.5);
    return Number((ALDEA_MAIN_TOP_Y + 0.24 + Math.cos(t * Math.PI) * 0.44).toFixed(3));
  }

  // Walkable rustic wooden pier extending over the Remanso lagoon (flush at Y = 0.44 m)
  if (isOnRioBrisaPier(x, z)) {
    return Number((ALDEA_MAIN_TOP_Y + 0.1).toFixed(3));
  }

  return Number(sampleAldeaBrisaBedHeight(x, z).toFixed(3));
}

export interface RiverWaterBlockerCircle {
  readonly id: string;
  readonly kind: 'circle';
  readonly cx: number;
  readonly cz: number;
  readonly radius: number;
}

/**
 * Generates seamless overlapping river & lagoon collision blockers derived directly
 * from getRioBrisaProfile(x), leaving crisp open corridors for the arched bridge
 * (x in [-3.4, -0.6]) and the walkable wooden pier (x in [4.45, 6.35], z <= 14.65).
 */
export function buildRioBrisaCollisionBlockers(): readonly RiverWaterBlockerCircle[] {
  const blockers: RiverWaterBlockerCircle[] = [];
  let idx = 0;

  const pushCircle = (cx: number, cz: number, radius: number) => {
    blockers.push({
      id: `plaza_river_${idx}`,
      kind: 'circle',
      cx: Number(cx.toFixed(2)),
      cz: Number(cz.toFixed(2)),
      radius: Number(radius.toFixed(2)),
    });
    idx += 1;
  };

  // West reach: SW waterfall cliff (-16.6) up to west bridge abutment (-5.1)
  for (let x = -16.6; x <= -5.0; x += 1.45) {
    const profile = getRioBrisaProfile(x);
    pushCircle(x, profile.centerZ, profile.waterHalfWidth + 0.08);
  }
  // Tight abutment seal right beside west bridge railing (edge touches x = -3.45)
  {
    const wp = getRioBrisaProfile(-4.95);
    pushCircle(-4.95, wp.centerZ, Math.min(wp.waterHalfWidth + 0.05, 1.48));
  }

  // East abutment seal right beside east bridge railing (edge touches x = -0.55)
  {
    const ep = getRioBrisaProfile(0.95);
    pushCircle(0.95, ep.centerZ, Math.min(ep.waterHalfWidth + 0.05, 1.48));
  }

  // Mid-East reach + Remanso lagoon + East headwaters (+2.1 -> +20.4)
  for (let x = 2.2; x <= 20.41; x += 1.45) {
    const profile = getRioBrisaProfile(x);
    const waterNorthZ = profile.centerZ - profile.waterHalfWidth;
    const waterSouthZ = profile.centerZ + profile.waterHalfWidth;

    // Directly along the walkable wooden pier footprint (x in [4.1, 6.7]):
    // keep the pier walkway (z <= 14.65) open, seal the deep lagoon water south of pier tip
    if (x >= 4.0 && x <= 6.8) {
      const tipBoundaryZ = RIO_BRISA_PIER.maxZ + 0.08;
      const spanZ = Math.max(1.2, waterSouthZ - tipBoundaryZ);
      const r = spanZ * 0.52;
      const cz = tipBoundaryZ + r;
      pushCircle(x, cz, r);
      continue;
    }

    // Wide lagoon shoulders flanking the pier: split north/south circles so edges hug the bank
    if (profile.waterHalfWidth > 2.05) {
      const subR = profile.waterHalfWidth * 0.56;
      const northCz = waterNorthZ + subR;
      const southCz = waterSouthZ - subR;

      // Respect the pier's left/right timber flanks so Mito can walk right up to the pier railing
      let safeNorthR = subR;
      if (x < RIO_BRISA_PIER.minX) {
        safeNorthR = Math.min(subR, Math.max(0.75, RIO_BRISA_PIER.minX - x - 0.06));
      } else if (x > RIO_BRISA_PIER.maxX) {
        safeNorthR = Math.min(subR, Math.max(0.75, x - RIO_BRISA_PIER.maxX - 0.06));
      }
      pushCircle(x, northCz, safeNorthR);
      pushCircle(x, southCz, subR);
    } else {
      pushCircle(x, profile.centerZ, profile.waterHalfWidth + 0.08);
    }
  }

  // Seal immediate water flanks along the pier sides (z = 13.6..14.6) so Mito cannot step sideways into lagoon
  pushCircle(RIO_BRISA_PIER.minX - 0.95, 13.85, 0.92);
  pushCircle(RIO_BRISA_PIER.maxX + 0.95, 13.85, 0.92);
  pushCircle(RIO_BRISA_PIER.centerX, RIO_BRISA_PIER.maxZ + 1.35, 1.32);

  return blockers;
}

const PROTECTED_FLAT_FOOTPRINTS: readonly [number, number, number][] = [
  [-12.2, -2.0, 2.95], // Casa de Mito
  [-5.8, -8.8, 2.65], // NW Cottage
  [8.4, -1.6, 2.75], // East Cottage
  [13.8, -7.4, 2.6], // NE Cottage
  [2.8, 9.6, 2.75], // SE Cottage
  [4.6, -10.4, 2.9], // Chapel
  [-14.2, 7.6, 2.15], // Hay shelter
  [12.0, -13.6, 1.7], // Wind turbine 1
  [15.4, -15.6, 1.7], // Wind turbine 2
  [18.2, -12.8, 1.7], // Wind turbine 3
];

/**
 * Returns a smooth [0, 1] mask indicating how much Low Poly meadow micro-relief
 * may be applied at (x, z). Attenuates cleanly to 0 under all buildings, paths,
 * plaza, crop plots, bridge, pier, riverbanks, and outer cliff rim so no prop floats or clips,
 * while letting village yards and open lawns show crisp sculptural Low Poly facets.
 */
export function computeAldeaMeadowReliefMask(x: number, z: number): number {
  const rFromCenter = Math.hypot(x, z);
  // Keep central Plaza & outer island rim flush while opening relief right beside the village ring
  let mask =
    smoothstepRange(5.15, 6.25, rFromCenter) * smoothstepRange(24.5, 22.9, rFromCenter);
  if (mask <= 0.001) return 0;

  // Keep south lookout clearing flush
  const dLookout = Math.hypot(x - -2.0, z - 20.15);
  mask *= smoothstepRange(2.4, 3.45, dLookout);
  if (mask <= 0.001) return 0;

  // Keep organic dirt paths & flagstone margins flush while allowing crisp relief on flanking grass
  if (isOnAldeaPath(x, z, 0.58)) return 0;
  if (isOnAldeaPath(x, z, 1.08)) {
    mask *= 0.42;
  }

  // Keep Río Brisa banks, bridge, and pier approach smooth
  const river = getRioBrisaChannelDistance(x, z);
  if (river.insideSpanX) {
    mask *= smoothstepRange(
      river.profile.bankHalfWidth + 0.35,
      river.profile.bankHalfWidth + 1.45,
      river.absDistFromSpine
    );
    if (mask <= 0.001) return 0;
  }

  // Keep village houses, chapel, hay shelter, and turbines firmly grounded
  for (const [fx, fz, rad] of PROTECTED_FLAT_FOOTPRINTS) {
    const d = Math.hypot(x - fx, z - fz);
    if (d < rad + 0.85) {
      mask *= smoothstepRange(rad, rad + 0.85, d);
      if (mask <= 0.001) return 0;
    }
  }

  // Keep fenced crop plot level so furrows & pumpkins sit flush
  if (x >= 7.5 && x <= 14.9 && z >= 4.5 && z <= 11.1) {
    return 0;
  }

  return mask;
}

/**
 * Deterministic gentle rolling undulations (in meters) for open Cozy Low Poly meadows.
 * Eliminates harsh flat-plane stiffness and spiky ridge creases in favor of soft,
 * welcoming rural swells (~±0.11 m) that never disrupt walkability or foundations.
 */
export function computeAldeaMeadowMicroRelief(x: number, z: number): number {
  const mask = computeAldeaMeadowReliefMask(x, z);
  if (mask <= 0.001) return 0;

  const swellA = Math.sin(x * 0.42 + z * 0.34 + 0.35) * Math.cos(x * 0.28 - z * 0.46);
  const swellB = Math.sin(x * 0.78 - z * 0.68 + 1.25) * 0.46;
  const gentleRipple = Math.cos(x * 1.12 + z * 0.94 - 0.6) * 0.2;
  return (swellA * 0.076 + swellB * 0.044 + gentleRipple * 0.018) * mask;
}

export interface MeadowPatchZoneWeights {
  /** Positive in sunlit warm clearings, negative in cool shaded hollows ([-1, 1]). */
  readonly sunPatch: number;
  /** Cohesive olive-moss cluster intensity ([0, 1]). */
  readonly mossCluster: number;
  /** Cool sage shadow cluster intensity ([0, 1]). */
  readonly shadeCluster: number;
}

/**
 * Shared deterministic spatial field defining organic sunlit clearings, olive-moss clusters,
 * and cool sage shadow pockets across Aldea Brisa. Used by both the base triangulated meadow
 * and the sculpted 3D faceted grass patches so both layers harmonize naturally.
 */
export function sampleAldeaMeadowPatchZones(
  x: number,
  z: number
): MeadowPatchZoneWeights {
  const broadSun =
    Math.sin(x * 0.22 + z * 0.17 + 0.3) * 0.55 + Math.cos(x * 0.14 - z * 0.25) * 0.45;
  const medSun =
    Math.sin(x * 0.52 - z * 0.46 + 1.1) * 0.5 + Math.cos(x * 0.39 + z * 0.58) * 0.5;
  const sunPatch = Math.max(-1, Math.min(1, broadSun * 0.64 + medSun * 0.36));

  const mossRaw =
    Math.sin(x * 0.31 - z * 0.29 + 2.15) * 0.52 +
    Math.cos(x * 0.56 + z * 0.42 - 0.8) * 0.48;
  const mossCluster = smoothstepRange(0.08, 0.72, mossRaw);

  const shadeRaw = -broadSun * 0.52 + Math.sin(x * 0.43 + z * 0.51 + 3.4) * 0.48;
  const shadeCluster = smoothstepRange(0.12, 0.78, shadeRaw);

  return { sunPatch, mossCluster, shadeCluster };
}

/**
 * Pure deterministic validator confirming whether a 3D faceted grass patch of radius
 * `patchRadius` at `(x, z)` sits cleanly on open village meadow without overlapping
 * paths, central plaza, Río Brisa, bridge, pier, lookout, crop beds, or building footprints.
 */
export function isValidAldeaGrassPatchSpot(
  x: number,
  z: number,
  patchRadius: number
): boolean {
  const rFromCenter = Math.hypot(x, z);
  if (rFromCenter < 5.35 + patchRadius || rFromCenter > 22.8 - patchRadius) {
    return false;
  }

  // Exclude south lookout clearing
  if (Math.hypot(x - -2.0, z - 20.15) < 2.6 + patchRadius) {
    return false;
  }

  // Exclude organic paths + generous flagstone border margin
  if (isOnAldeaPath(x, z, patchRadius + 0.48)) {
    return false;
  }

  // Exclude Río Brisa channel and sloped shoreline banks
  const river = getRioBrisaChannelDistance(x, z);
  if (
    river.insideSpanX &&
    river.absDistFromSpine < river.profile.bankHalfWidth + patchRadius + 0.32
  ) {
    return false;
  }

  // Exclude bridge corridor & wooden pier approach
  if (
    x >= RIO_BRISA_BRIDGE.minX - patchRadius - 0.35 &&
    x <= RIO_BRISA_BRIDGE.maxX + patchRadius + 0.35 &&
    z >= RIO_BRISA_BRIDGE.minZ - patchRadius - 0.5 &&
    z <= RIO_BRISA_BRIDGE.maxZ + patchRadius + 0.5
  ) {
    return false;
  }
  if (
    x >= RIO_BRISA_PIER.minX - patchRadius - 0.45 &&
    x <= RIO_BRISA_PIER.maxX + patchRadius + 0.45 &&
    z >= RIO_BRISA_PIER.minZ - patchRadius - 0.75 &&
    z <= RIO_BRISA_PIER.maxZ + patchRadius + 0.35
  ) {
    return false;
  }

  // Exclude fenced crop plot
  if (
    x >= 7.45 - patchRadius &&
    x <= 14.95 + patchRadius &&
    z >= 4.45 - patchRadius &&
    z <= 11.15 + patchRadius
  ) {
    return false;
  }

  // Exclude village buildings, chapel, hay shelter, and turbines
  for (const [fx, fz, rad] of PROTECTED_FLAT_FOOTPRINTS) {
    if (Math.hypot(x - fx, z - fz) < rad + patchRadius + 0.26) {
      return false;
    }
  }

  return true;
}

export type AldeaFootstepSurface = 'grass' | 'path' | 'plaza' | 'wood';

/**
 * Pure deterministic ground-surface classifier for Aldea Brisa exterior locomotion.
 * Distinguishes timber bridge/pier planks, central stone plaza, organic dirt/flagstone paths,
 * and open meadow grass so footstep particles emit grass blades on lawns and warm dust on paths.
 */
export function classifyAldeaFootstepSurface(x: number, z: number): AldeaFootstepSurface {
  // Timber bridge & Remanso wooden pier planks
  if (
    x >= RIO_BRISA_BRIDGE.minX - 0.15 &&
    x <= RIO_BRISA_BRIDGE.maxX + 0.15 &&
    z >= RIO_BRISA_BRIDGE.minZ - 0.35 &&
    z <= RIO_BRISA_BRIDGE.maxZ + 0.35
  ) {
    return 'wood';
  }
  if (
    x >= RIO_BRISA_PIER.minX - 0.1 &&
    x <= RIO_BRISA_PIER.maxX + 0.1 &&
    z >= RIO_BRISA_PIER.minZ - 0.1 &&
    z <= RIO_BRISA_PIER.maxZ + 0.1
  ) {
    return 'wood';
  }

  // Central Plaza sandy-stone promenade
  if (Math.hypot(x, z) <= 4.95) {
    return 'plaza';
  }

  // Organic dirt & beveled flagstone paths
  if (isOnAldeaPath(x, z, 0.34)) {
    return 'path';
  }

  return 'grass';
}
