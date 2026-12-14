import * as THREE from 'three';

/**
 * Reusable Cozy Low Poly Exterior Architecture Kit (Stage 1).
 *
 * Powers the 6 "Aldea Brisa · Casas" archetypes, the 6 "Aldea Brisa · Edificios"
 * civic buildings, and the Procedural World Generator:
 * - 100% procedural, 0 GLB, strict matte PBR (vertexColors + flatShading)
 * - 9-point adaptive site grounding (`computeBuildingSiteGrounding`) with deep
 *   stone foundation skirts and slope-aware staircases (zero floating steps/plinths)
 * - Sculpted staggered shingle roofs, wavy thatched roofs, conical turrets, dormers,
 *   half-timber framing, arched stone doors, louvered windows with flowerboxes,
 *   climbing vines/wisteria, chimneys, hanging lanterns, and terrain-seated gardens.
 */

export type CozyRoofMaterialStyle =
  'terracotta' | 'slateBlue' | 'mossGreen' | 'teal' | 'charcoal' | 'thatch' | 'copper';

export interface CozyRoofPalette {
  readonly base: string;
  readonly altA: string;
  readonly altB: string;
  readonly ridge: string;
}

export const COZY_ROOF_PALETTES: Readonly<
  Record<CozyRoofMaterialStyle, CozyRoofPalette>
> = {
  terracotta: {
    base: '#cf6440',
    altA: '#be5434',
    altB: '#dc774d',
    ridge: '#a6452a',
  },
  slateBlue: {
    base: '#4e6791',
    altA: '#41587e',
    altB: '#5f7aa6',
    ridge: '#36496b',
  },
  mossGreen: {
    base: '#7ea437',
    altA: '#6c902d',
    altB: '#93b845',
    ridge: '#587824',
  },
  teal: {
    base: '#469087',
    altA: '#387d75',
    altB: '#59a69d',
    ridge: '#2d6862',
  },
  charcoal: {
    base: '#5a5b6a',
    altA: '#4c4d5b',
    altB: '#6c6d7d',
    ridge: '#3d3e4a',
  },
  thatch: {
    base: '#dfb159',
    altA: '#cfa048',
    altB: '#ecc46e',
    ridge: '#b88a3a',
  },
  copper: {
    base: '#b96d44',
    altA: '#a35b37',
    altB: '#cd8155',
    ridge: '#87482a',
  },
};

export const COZY_ARCH_PALETTE = {
  plasterCream: '#f2e0ba',
  plasterWarm: '#ead3a7',
  plasterShade: '#dcc090',
  timberMid: '#633e24',
  timberLight: '#7e5232',
  timberDark: '#472b17',
  stoneLight: '#b3abb1',
  stoneMid: '#968f97',
  stoneDark: '#756f79',
  stoneDeep: '#5d5863',
  shutterGreen: '#4b7a3d',
  shutterTeal: '#3d7470',
  doorGreen: '#4f7f44',
  doorWood: '#825231',
  doorTeal: '#3e7775',
  windowAmber: '#f2c866',
  windowAmberWarm: '#e6b24c',
  windowBlue: '#8cc4d8',
  ironDark: '#3f434a',
  brassGold: '#d9b152',
  vineGreen: '#599434',
  vineBright: '#78b542',
  rosePink: '#e66c8e',
  wisteriaPurple: '#9b73d6',
  wisteriaLight: '#ba97ed',
  flowerYellow: '#f2c844',
  flowerWhite: '#f8f4e8',
  autumnOrange: '#db7439',
  terracottaPot: '#be643f',
  bushMid: '#5e9636',
  bushLight: '#7ab344',
} as const;

export interface BuildingSiteGroundingInput {
  readonly x: number;
  readonly z: number;
  readonly rotY: number;
  readonly width: number;
  readonly depth: number;
  readonly stairProjection?: number;
  readonly plinthHeight?: number;
  readonly groundHeightAt: (wx: number, wz: number) => number;
}

export interface BuildingSiteGrounding {
  readonly centerGroundY: number;
  readonly entranceGroundY: number;
  readonly minGroundY: number;
  readonly maxGroundY: number;
  readonly slopeDelta: number;
  /** World Y of the building's main finished floor / top of stone plinth. */
  readonly floorY: number;
  /** World Y of the deep stone foundation bottom (always well below minGroundY). */
  readonly skirtBottomY: number;
  /** Local Y (relative to floorY) of the deep foundation bottom (negative). */
  readonly localSkirtBottomY: number;
  /** Local Y (relative to floorY) of the terrain at the front stair landing. */
  readonly localEntranceGroundY: number;
  /** Number of masonry steps needed from entranceGroundY up to floorY. */
  readonly stepCount: number;
}

/**
 * Samples 9 footprint points (center, 4 corners, 4 mid-edges including the front
 * stair entrance) in world coordinates so buildings and stairs NEVER float on slopes.
 */
export function computeBuildingSiteGrounding(
  input: BuildingSiteGroundingInput
): BuildingSiteGrounding {
  const halfW = input.width * 0.5;
  const halfD = input.depth * 0.5;
  const stairProj = input.stairProjection ?? 0.95;
  const plinthHeight = input.plinthHeight ?? 0.42;

  const cos = Math.cos(input.rotY);
  const sin = Math.sin(input.rotY);
  const sampleLocal = (lx: number, lz: number): number => {
    const wx = input.x + lx * cos + lz * sin;
    const wz = input.z - lx * sin + lz * cos;
    return input.groundHeightAt(wx, wz);
  };

  const centerGroundY = sampleLocal(0, 0);
  const entranceGroundY = sampleLocal(0, halfD + stairProj);

  const probeHeights = [
    centerGroundY,
    entranceGroundY,
    sampleLocal(-halfW, -halfD),
    sampleLocal(halfW, -halfD),
    sampleLocal(-halfW, halfD),
    sampleLocal(halfW, halfD),
    sampleLocal(-halfW, 0),
    sampleLocal(halfW, 0),
    sampleLocal(0, -halfD),
  ];

  let minGroundY = Infinity;
  let maxGroundY = -Infinity;
  for (const h of probeHeights) {
    if (h < minGroundY) minGroundY = h;
    if (h > maxGroundY) maxGroundY = h;
  }

  const slopeDelta = maxGroundY - minGroundY;
  // Seat finished floor cleanly above the center/entrance and uphill edge so door never buries
  const floorY =
    Math.max(centerGroundY, entranceGroundY, maxGroundY - 0.14) + plinthHeight;
  // Extend solid masonry foundation skirt deeply below lowest terrain probe
  const skirtBottomY = minGroundY - 0.62;
  const localSkirtBottomY = skirtBottomY - floorY;
  const localEntranceGroundY = entranceGroundY - floorY;
  const stairRise = Math.max(0.16, floorY - entranceGroundY);
  const stepCount = Math.max(1, Math.min(5, Math.ceil(stairRise / 0.16)));

  return {
    centerGroundY,
    entranceGroundY,
    minGroundY,
    maxGroundY,
    slopeDelta,
    floorY,
    skirtBottomY,
    localSkirtBottomY,
    localEntranceGroundY,
    stepCount,
  };
}

function deterministicHash(x: number, y: number, z: number): number {
  const h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
  return h - Math.floor(h);
}

/**
 * Converts a BufferGeometry to non-indexed flat-shaded geometry painted with
 * subtle per-triangle shade jitter for crisp Cozy Low Poly facet depth.
 */
export function paintCozyArchGeometry(
  geo: THREE.BufferGeometry,
  hex: string,
  shadeJitter = 0.028
): THREE.BufferGeometry {
  const nonIndexed = geo.index ? geo.toNonIndexed() : geo;
  if (nonIndexed !== geo) {
    geo.dispose();
  }
  const pos = nonIndexed.getAttribute('position') as THREE.BufferAttribute;
  const base = new THREE.Color(hex);
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i += 3) {
    const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    const delta = (deterministicHash(cx, cy, cz) - 0.5) * 2 * shadeJitter;
    c.copy(base).offsetHSL(0, delta * 0.14, delta);
    for (let k = 0; k < 3; k += 1) {
      const idx = (i + k) * 3;
      colors[idx] = c.r;
      colors[idx + 1] = c.g;
      colors[idx + 2] = c.b;
    }
  }

  nonIndexed.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  nonIndexed.computeVertexNormals();
  return nonIndexed;
}

/**
 * Local-to-world transform builder for assembling a single Cozy building directly
 * into a shared vertex-colored BufferGeometry bucket (+0 extra draw calls).
 */
export interface CozyBuildingBuilder {
  readonly originX: number;
  readonly originY: number;
  readonly originZ: number;
  readonly rotY: number;
  readonly grounding: BuildingSiteGrounding;
  readonly bucket: THREE.BufferGeometry[];
  localToWorldXZ(lx: number, lz: number): { readonly wx: number; readonly wz: number };
  /** Pushes a geometry at local (lx, ly, lz) relative to (originX, floorY, originZ). */
  push(
    geo: THREE.BufferGeometry,
    hex: string,
    lx: number,
    ly: number,
    lz: number,
    rotX?: number,
    rotY?: number,
    rotZ?: number,
    jitter?: number
  ): void;
  /** Pushes a box part at local (lx, ly, lz) relative to floorY. */
  pushBox(
    w: number,
    h: number,
    d: number,
    hex: string,
    lx: number,
    ly: number,
    lz: number,
    rotX?: number,
    rotY?: number,
    rotZ?: number,
    jitter?: number
  ): void;
  /** Pushes a prop seated directly onto `groundHeightAt(wx, wz) + groundOffsetY`. */
  pushOnGround(
    geo: THREE.BufferGeometry,
    hex: string,
    lx: number,
    groundOffsetY: number,
    lz: number,
    localRotY?: number,
    jitter?: number
  ): void;
}

export function createCozyBuildingBuilder(options: {
  readonly x: number;
  readonly z: number;
  readonly rotY: number;
  readonly grounding: BuildingSiteGrounding;
  readonly groundHeightAt: (wx: number, wz: number) => number;
  readonly bucket: THREE.BufferGeometry[];
}): CozyBuildingBuilder {
  const cos = Math.cos(options.rotY);
  const sin = Math.sin(options.rotY);
  const originX = options.x;
  const originY = options.grounding.floorY;
  const originZ = options.z;

  const localToWorldXZ = (lx: number, lz: number) => ({
    wx: originX + lx * cos + lz * sin,
    wz: originZ - lx * sin + lz * cos,
  });

  const push = (
    geo: THREE.BufferGeometry,
    hex: string,
    lx: number,
    ly: number,
    lz: number,
    rotX = 0,
    localRotY = 0,
    rotZ = 0,
    jitter = 0.026
  ) => {
    const painted = paintCozyArchGeometry(geo, hex, jitter);
    if (rotX !== 0) painted.rotateX(rotX);
    if (rotZ !== 0) painted.rotateZ(rotZ);
    if (localRotY !== 0) painted.rotateY(localRotY);
    const { wx, wz } = localToWorldXZ(lx, lz);
    if (options.rotY !== 0) {
      painted.rotateY(options.rotY);
    }
    painted.translate(wx, originY + ly, wz);
    options.bucket.push(painted);
  };

  const pushBox = (
    w: number,
    h: number,
    d: number,
    hex: string,
    lx: number,
    ly: number,
    lz: number,
    rotX = 0,
    localRotY = 0,
    rotZ = 0,
    jitter = 0.026
  ) => {
    push(new THREE.BoxGeometry(w, h, d), hex, lx, ly, lz, rotX, localRotY, rotZ, jitter);
  };

  const pushOnGround = (
    geo: THREE.BufferGeometry,
    hex: string,
    lx: number,
    groundOffsetY: number,
    lz: number,
    localRotY = 0,
    jitter = 0.03
  ) => {
    const painted = paintCozyArchGeometry(geo, hex, jitter);
    if (localRotY !== 0) painted.rotateY(localRotY);
    if (options.rotY !== 0) painted.rotateY(options.rotY);
    const { wx, wz } = localToWorldXZ(lx, lz);
    const gy = options.groundHeightAt(wx, wz);
    painted.translate(wx, gy + groundOffsetY, wz);
    options.bucket.push(painted);
  };

  return {
    originX,
    originY,
    originZ,
    rotY: options.rotY,
    grounding: options.grounding,
    bucket: options.bucket,
    localToWorldXZ,
    push,
    pushBox,
    pushOnGround,
  };
}

/**
 * 1. Sculpted stone masonry foundation skirt (extends down to `localSkirtBottomY` so
 *    nothing ever floats on sloped hills), beveled stone blocks, cornice cap, and
 *    slope-adaptive front staircase with grounded cheek walls.
 */
export function appendCozyStoneFoundationAndStairs(
  b: CozyBuildingBuilder,
  options: {
    readonly width: number;
    readonly depth: number;
    readonly doorOffsetX?: number;
    readonly stairWidth?: number;
    readonly includeStairs?: boolean;
  }
): void {
  const { width, depth } = options;
  const doorX = options.doorOffsetX ?? 0;
  const stairWidth = options.stairWidth ?? 1.55;
  const includeStairs = options.includeStairs ?? true;

  const skirtBottom = b.grounding.localSkirtBottomY;
  const skirtHeight = Math.max(0.55, -skirtBottom);
  const skirtCenterY = skirtBottom + skirtHeight * 0.5;

  // Deep solid foundation core extending well below lowest slope corner
  b.pushBox(
    width + 0.28,
    skirtHeight,
    depth + 0.28,
    COZY_ARCH_PALETTE.stoneDark,
    0,
    skirtCenterY,
    0,
    0,
    0,
    0,
    0.032
  );

  // Molded stone cap cornice right at floorY (y = 0)
  b.pushBox(
    width + 0.38,
    0.1,
    depth + 0.38,
    COZY_ARCH_PALETTE.stoneLight,
    0,
    -0.02,
    0,
    0,
    0,
    0,
    0.022
  );

  // Sculpted alternating stone masonry blocks along the upper plinth ring (front/back/sides)
  const stoneTones = [
    COZY_ARCH_PALETTE.stoneLight,
    COZY_ARCH_PALETTE.stoneMid,
    COZY_ARCH_PALETTE.stoneDark,
  ] as const;

  const courseRows = 1;
  for (let row = 0; row < courseRows; row += 1) {
    const ry = -0.22;
    const blockH = 0.28;
    // Front course (rear -Z faces outer island rim/foliage, keeping triangle budget lean)
    const countX = Math.max(2, Math.round(width / 1.35));
    const stepX = width / countX;
    for (let i = 0; i < countX; i += 1) {
      const bx = -width * 0.5 + (i + 0.5) * stepX;
      const bw = stepX * 0.88;
      const tone = stoneTones[i % stoneTones.length];
      b.pushBox(bw, blockH, 0.12, tone, bx, ry, depth * 0.5 + 0.15);
    }
    // Left & Right courses
    const countZ = Math.max(2, Math.round(depth / 1.35));
    const stepZ = depth / countZ;
    for (let j = 0; j < countZ; j += 1) {
      const bz = -depth * 0.5 + (j + 0.5) * stepZ;
      const bd = stepZ * 0.88;
      const tone = stoneTones[j % stoneTones.length];
      b.pushBox(0.12, blockH, bd, tone, -(width * 0.5 + 0.15), ry, bz);
      b.pushBox(
        0.12,
        blockH,
        bd,
        stoneTones[(j + 2) % stoneTones.length],
        width * 0.5 + 0.15,
        ry,
        bz
      );
    }
  }

  // Sculpted corner stone quoins on all 4 corners
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b.pushBox(
        0.34,
        skirtHeight * 0.85,
        0.34,
        COZY_ARCH_PALETTE.stoneMid,
        sx * (width * 0.5 + 0.08),
        skirtCenterY + skirtHeight * 0.06,
        sz * (depth * 0.5 + 0.08)
      );
    }
  }

  // Adaptive grounded front staircase (each tread + solid masonry skirt down to skirtBottom!)
  if (includeStairs) {
    const steps = b.grounding.stepCount;
    const riseTotal = Math.max(0.18, -b.grounding.localEntranceGroundY);
    const stepRise = riseTotal / steps;
    const treadDepth = 0.34;
    const startZ = depth * 0.5 + 0.18;

    for (let s = 0; s < steps; s += 1) {
      const topY = -s * stepRise;
      const blockH = Math.max(0.22, topY - skirtBottom);
      const centerY = skirtBottom + blockH * 0.5;
      const stepW = stairWidth + s * 0.12;
      const cz = startZ + treadDepth * (s + 0.5);
      // Solid grounded riser extending all the way down to skirtBottom (zero floating gap!)
      b.pushBox(
        stepW,
        blockH,
        treadDepth + 0.04,
        COZY_ARCH_PALETTE.stoneMid,
        doorX,
        centerY,
        cz
      );
      // Crisp beveled light-stone tread nosing on top
      b.pushBox(
        stepW + 0.06,
        0.065,
        treadDepth + 0.08,
        COZY_ARCH_PALETTE.stoneLight,
        doorX,
        topY - 0.03,
        cz + 0.01
      );
      // Low stepped side curb descending smoothly with each tread (grounded to skirtBottom)
      const curbTopY = topY + 0.05;
      const curbH = Math.max(0.24, curbTopY - skirtBottom);
      const curbCenterY = skirtBottom + curbH * 0.5;
      for (const side of [-1, 1]) {
        const curbX = doorX + side * (stepW * 0.5 + 0.1);
        b.pushBox(
          0.18,
          curbH,
          treadDepth + 0.06,
          COZY_ARCH_PALETTE.stoneMid,
          curbX,
          curbCenterY,
          cz
        );
      }
    }
  }
}

/**
 * Creates a triangular gable prism along Z (width along X, peakHeight along Y, depth along Z).
 */
export function createCozyGablePrismGeometry(
  width: number,
  peakHeight: number,
  depth: number
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-width * 0.5, 0);
  shape.lineTo(width * 0.5, 0);
  shape.lineTo(0, peakHeight);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    steps: 1,
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

/**
 * 2. Warm cream plaster wall body + gable + carved half-timber framing.
 */
export function appendCozyHalfTimberWall(
  b: CozyBuildingBuilder,
  options: {
    readonly width: number;
    readonly height: number;
    readonly depth: number;
    readonly gableHeight?: number;
    readonly gableAxis?: 'z' | 'x';
    readonly omitFrontGableBraces?: boolean;
    readonly baseY?: number;
    readonly wallHex?: string;
    readonly timberHex?: string;
    readonly includeMidBand?: boolean;
  }
): void {
  const { width, height, depth } = options;
  const baseY = options.baseY ?? 0;
  const wallHex = options.wallHex ?? COZY_ARCH_PALETTE.plasterCream;
  const timberHex = options.timberHex ?? COZY_ARCH_PALETTE.timberMid;
  const gableH = options.gableHeight ?? 0;

  // Two-band vertical AO plaster walls: lower warm-ochre bounce band + upper sunlit honey plaster
  const wallBaseColor = new THREE.Color(wallHex);
  const botHex = `#${wallBaseColor.clone().lerp(new THREE.Color('#d2b486'), 0.34).getHexString()}`;
  const bandBotH = height * 0.3;
  const bandTopH = height - bandBotH;
  b.pushBox(
    width,
    bandBotH + 0.01,
    depth,
    botHex,
    0,
    baseY + bandBotH * 0.5,
    0,
    0,
    0,
    0,
    0.022
  );
  b.pushBox(
    width,
    bandTopH + 0.01,
    depth,
    wallHex,
    0,
    baseY + bandBotH + bandTopH * 0.5,
    0,
    0,
    0,
    0,
    0.026
  );

  // Corner vertical timber posts + bold sculpted stone corner quoins on lower wall corners
  const postW = 0.17;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b.pushBox(
        postW,
        height + 0.04,
        postW,
        timberHex,
        sx * (width * 0.5 - 0.02),
        baseY + height * 0.5,
        sz * (depth * 0.5 - 0.02)
      );
      // Sculpted stone corner quoin bridging the masonry plinth into the plaster walls
      b.pushBox(
        0.26,
        0.34,
        0.26,
        COZY_ARCH_PALETTE.stoneMid,
        sx * (width * 0.5 - 0.01),
        baseY + 0.32,
        sz * (depth * 0.5 - 0.01)
      );
    }
  }

  // Intermediate vertical timber studs, corner knee-braces & subtle recessed plaster/stone bricks on side walls
  for (const sx of [-1, 1]) {
    const sideX = sx * (width * 0.5 + 0.02);
    // Mid vertical stud & subtle diagonal upper knee braces
    b.pushBox(0.11, height - 0.14, 0.13, timberHex, sideX, baseY + height * 0.5, 0);
    for (const sz of [-1, 1]) {
      b.pushBox(
        0.1,
        0.58,
        0.1,
        timberHex,
        sideX,
        baseY + height - 0.36,
        sz * (depth * 0.5 - 0.28),
        sz * 0.72
      );
    }
    // Exposed warm stone accent brick breaking up blank side plaster
    b.pushBox(
      0.06,
      0.16,
      0.34,
      COZY_ARCH_PALETTE.stoneLight,
      sideX,
      baseY + height * 0.38,
      sx * (depth * 0.24)
    );
  }

  // Top & bottom horizontal timber tie beams around all 4 facades
  for (const ty of [baseY + 0.08, baseY + height - 0.08]) {
    b.pushBox(width + 0.06, 0.14, 0.14, timberHex, 0, ty, depth * 0.5 + 0.01);
    b.pushBox(width + 0.06, 0.14, 0.14, timberHex, 0, ty, -(depth * 0.5 + 0.01));
    b.pushBox(0.14, 0.14, depth + 0.06, timberHex, -(width * 0.5 + 0.01), ty, 0);
    b.pushBox(0.14, 0.14, depth + 0.06, timberHex, width * 0.5 + 0.01, ty, 0);
  }

  if (options.includeMidBand) {
    const midY = baseY + height * 0.52;
    b.pushBox(width + 0.08, 0.14, 0.16, timberHex, 0, midY, depth * 0.5 + 0.02);
    b.pushBox(width + 0.08, 0.14, 0.16, timberHex, 0, midY, -(depth * 0.5 + 0.02));
    b.pushBox(0.16, 0.14, depth + 0.08, timberHex, -(width * 0.5 + 0.02), midY, 0);
    b.pushBox(0.16, 0.14, depth + 0.08, timberHex, width * 0.5 + 0.02, midY, 0);
  }

  // Optional triangular gable prism + half-timber king-post & V-braces
  const gableAxis = options.gableAxis ?? 'z';
  if (gableH > 0.1) {
    if (gableAxis === 'x') {
      // Side gables (±X) for 90°-rotated roofs (e.g., casa_familiar, posada_comunal)
      const sideGable = createCozyGablePrismGeometry(depth, gableH, width);
      b.push(sideGable, wallHex, 0, baseY + height, 0, 0, Math.PI * 0.5, 0, 0.02);
    } else {
      b.push(
        createCozyGablePrismGeometry(width, gableH, depth),
        wallHex,
        0,
        baseY + height,
        0,
        0,
        0,
        0,
        0.02
      );

      for (const sz of [-1, 1]) {
        if (sz === 1 && options.omitFrontGableBraces) {
          continue;
        }
        const fz = sz * (depth * 0.5 + 0.03);
        // Central vertical king-post
        b.pushBox(
          0.13,
          gableH * 0.86,
          0.1,
          timberHex,
          0,
          baseY + height + gableH * 0.43,
          fz
        );
        // Diagonal V-struts from center base up to slope rafters
        const strutLen = Math.hypot(width * 0.24, gableH * 0.48);
        const strutAngle = Math.atan2(gableH * 0.48, width * 0.24);
        for (const sx of [-1, 1]) {
          b.pushBox(
            strutLen,
            0.11,
            0.09,
            timberHex,
            sx * width * 0.13,
            baseY + height + gableH * 0.3,
            fz,
            0,
            0,
            sx * strutAngle
          );
        }
      }
    }
  }
}

/**
 * 3. Sculpted pitched roof with staggered rows of beveled Low Poly shingles,
 *    per-shingle tonal variation, ridge crest, bargeboards, and cleanly tucked
 *    under-eave rafters (strictly below the roof deck — NEVER poking through!).
 */
export function appendCozyShingledRoof(
  b: CozyBuildingBuilder,
  options: {
    readonly width: number;
    readonly depth: number;
    readonly eaveY: number;
    readonly peakHeight: number;
    readonly style: CozyRoofMaterialStyle;
    readonly overhangX?: number;
    readonly overhangZ?: number;
    readonly localOffsetX?: number;
    readonly localOffsetZ?: number;
    readonly localRotY?: number;
  }
): void {
  const palette = COZY_ROOF_PALETTES[options.style];
  const overhangX = options.overhangX ?? 0.46;
  const overhangZ = options.overhangZ ?? 0.44;
  const offX = options.localOffsetX ?? 0;
  const offZ = options.localOffsetZ ?? 0;

  const halfRun = options.width * 0.5 + overhangX;
  const slopeAngle = Math.atan2(options.peakHeight, options.width * 0.5);
  const slopeLen = Math.hypot(halfRun, halfRun * Math.tan(slopeAngle));
  const roofLenZ = options.depth + overhangZ * 2;
  const peakY = options.eaveY + options.peakHeight;
  const deckThickness = 0.14;

  // Build into a temporary local bucket if rotated locally, else direct
  const emit = (
    w: number,
    h: number,
    d: number,
    hex: string,
    lx: number,
    ly: number,
    lz: number,
    rotZ = 0,
    jitter = 0.028
  ) => {
    const r = options.localRotY ?? 0;
    if (r === 0) {
      b.pushBox(w, h, d, hex, offX + lx, ly, offZ + lz, 0, 0, rotZ, jitter);
      return;
    }
    const geo = new THREE.BoxGeometry(w, h, d);
    if (rotZ !== 0) geo.rotateZ(rotZ);
    geo.translate(lx, 0, lz);
    b.push(geo, hex, offX, ly, offZ, 0, r, 0, jitter);
  };

  const shingleTones = [palette.base, palette.altA, palette.altB] as const;

  for (const side of [-1, 1]) {
    const rotZ = -side * slopeAngle;
    const midRun = halfRun * 0.5;
    const midDrop = midRun * Math.tan(slopeAngle);
    const deckCenterX = side * midRun;
    const deckCenterY = peakY - midDrop;

    // Solid watertight roof deck
    emit(
      slopeLen,
      deckThickness,
      roofLenZ,
      palette.altA,
      deckCenterX,
      deckCenterY,
      0,
      rotZ,
      0.018
    );

    // Sculpted staggered shingle rows laid cleanly ON TOP of the deck (3 chunky Cozy rows)
    const rowCount = 3;
    const tileCols = Math.max(3, Math.min(4, Math.round(roofLenZ / 1.25)));
    const rowStep = slopeLen / rowCount;
    const colStep = roofLenZ / tileCols;

    for (let r = 0; r < rowCount; r += 1) {
      // Distance down from ridge along the slope
      const sAlong = (r + 0.5) * rowStep;
      const horiz = sAlong * Math.cos(slopeAngle);
      const vert = sAlong * Math.sin(slopeAngle);
      // Normal offset strictly ABOVE the roof deck
      const nx = side * Math.sin(slopeAngle);
      const ny = Math.cos(slopeAngle);
      const lift = deckThickness * 0.5 + 0.036 + (r % 2) * 0.008;

      const tileX = side * horiz + nx * lift;
      const tileY = peakY - vert + ny * lift;

      const halfLenZ = roofLenZ * 0.5 - 0.02;
      const stagger = r % 2 === 0 ? 0 : colStep * 0.46;
      const startCol = stagger > 0 ? -1 : 0;
      for (let c = startCol; c < tileCols; c += 1) {
        const rawCenter = -roofLenZ * 0.5 + (c + 0.5) * colStep + stagger;
        const halfTile = colStep * 0.46;
        const zMin = Math.max(-halfLenZ, rawCenter - halfTile);
        const zMax = Math.min(halfLenZ, rawCenter + halfTile);
        const clampedW = zMax - zMin;
        if (clampedW < 0.18) {
          continue;
        }
        const tz = (zMin + zMax) * 0.5;
        const tone =
          shingleTones[
            (((r * 3 + (c + 2) * 5 + (side > 0 ? 1 : 0)) % shingleTones.length) +
              shingleTones.length) %
              shingleTones.length
          ];
        emit(
          rowStep * 1.04,
          0.075,
          clampedW,
          tone,
          tileX,
          tileY,
          tz,
          rotZ + side * 0.045,
          0.025
        );
      }
    }

    // Timber bargeboards along front & back roof edges
    for (const fz of [-roofLenZ * 0.5 + 0.05, roofLenZ * 0.5 - 0.05]) {
      emit(
        slopeLen + 0.08,
        0.18,
        0.11,
        COZY_ARCH_PALETTE.timberDark,
        deckCenterX,
        deckCenterY - 0.04,
        fz,
        rotZ,
        0.02
      );
    }

    // Under-eave timber rafters strictly BELOW the deck (y offset -0.14 so they NEVER poke through!)
    const rafterCount = Math.max(3, Math.round(roofLenZ / 1.35));
    for (let k = 0; k < rafterCount; k += 1) {
      const rz =
        -roofLenZ * 0.42 + (k / Math.max(1, rafterCount - 1)) * (roofLenZ * 0.84);
      const eaveX = side * (halfRun - 0.24);
      const eaveY = peakY - (halfRun - 0.24) * Math.tan(slopeAngle) - 0.16;
      emit(0.46, 0.1, 0.1, COZY_ARCH_PALETTE.timberDark, eaveX, eaveY, rz, rotZ, 0.02);
    }
  }

  // Sculpted ridge crest beam + end finials
  emit(0.28, 0.2, roofLenZ + 0.12, palette.ridge, 0, peakY + 0.08, 0, 0, 0.025);
  for (const fz of [-roofLenZ * 0.5 - 0.04, roofLenZ * 0.5 + 0.04]) {
    emit(0.22, 0.28, 0.22, COZY_ARCH_PALETTE.timberLight, 0, peakY + 0.16, fz, 0, 0.02);
  }
}

/**
 * 4. Sculpted wavy golden thatched/straw roof (for "Casa de jardín").
 */
export function appendCozyThatchedRoof(
  b: CozyBuildingBuilder,
  options: {
    readonly width: number;
    readonly depth: number;
    readonly eaveY: number;
    readonly peakHeight: number;
  }
): void {
  const palette = COZY_ROOF_PALETTES.thatch;
  const halfRun = options.width * 0.5 + 0.55;
  const slopeAngle = Math.atan2(options.peakHeight, options.width * 0.5);
  const slopeLen = Math.hypot(halfRun, halfRun * Math.tan(slopeAngle));
  const roofLenZ = options.depth + 0.92;
  const peakY = options.eaveY + options.peakHeight;

  for (const side of [-1, 1]) {
    const rotZ = -side * slopeAngle;
    // 3 overlapping stepped beveled straw courses (warm golden -> deep honey -> shaded ochre) — zero spiky shapes!
    const layerSpecs: readonly [number, number, number, string][] = [
      [0.0, 0.42, 0.32, palette.altB],
      [0.34, 0.72, 0.3, palette.base],
      [0.64, 1.02, 0.28, palette.altA],
    ];
    for (let i = 0; i < layerSpecs.length; i += 1) {
      const [tStart, tEnd, thick, hex] = layerSpecs[i]!;
      const len = (tEnd - tStart) * slopeLen;
      const midAlong = (tStart + tEnd) * 0.5 * slopeLen;
      const horiz = midAlong * Math.cos(slopeAngle);
      const vert = midAlong * Math.sin(slopeAngle);
      const nx = side * Math.sin(slopeAngle);
      const ny = Math.cos(slopeAngle);
      const lift = 0.06 + (2 - i) * 0.05;
      b.pushBox(
        len,
        thick,
        roofLenZ + i * 0.06,
        hex,
        side * horiz + nx * lift,
        peakY - vert + ny * lift,
        0,
        0,
        0,
        rotZ,
        0.032
      );
    }
  }
  // Soft rounded straw ridge cap
  b.push(
    new THREE.CylinderGeometry(0.28, 0.34, roofLenZ + 0.18, 7),
    palette.ridge,
    0,
    peakY + 0.18,
    0,
    Math.PI * 0.5,
    0,
    0,
    0.03
  );
}

/**
 * 5. Conical / octagonal shingled turret roof with golden finial.
 */
export function appendCozyConicalTurretRoof(
  b: CozyBuildingBuilder,
  options: {
    readonly lx: number;
    readonly baseY: number;
    readonly lz: number;
    readonly radius: number;
    readonly height: number;
    readonly style: CozyRoofMaterialStyle;
    readonly segments?: number;
    readonly withFlag?: boolean;
  }
): void {
  const palette = COZY_ROOF_PALETTES[options.style];
  const segs = options.segments ?? 8;

  // Lower flared eave skirt + upper spire cone for cozy silhouette
  b.push(
    new THREE.CylinderGeometry(
      options.radius * 0.72,
      options.radius * 1.12,
      options.height * 0.36,
      segs
    ),
    palette.altA,
    options.lx,
    options.baseY + options.height * 0.18,
    options.lz,
    0,
    Math.PI / segs,
    0,
    0.03
  );
  b.push(
    new THREE.ConeGeometry(options.radius * 0.76, options.height * 0.74, segs),
    palette.base,
    options.lx,
    options.baseY + options.height * 0.32 + options.height * 0.37,
    options.lz,
    0,
    Math.PI / segs,
    0,
    0.03
  );
  // Golden finial orb & spire
  b.push(
    new THREE.OctahedronGeometry(0.14, 0),
    COZY_ARCH_PALETTE.brassGold,
    options.lx,
    options.baseY + options.height + 0.08,
    options.lz
  );
  if (options.withFlag) {
    b.push(
      new THREE.CylinderGeometry(0.03, 0.03, 0.65, 5),
      COZY_ARCH_PALETTE.ironDark,
      options.lx,
      options.baseY + options.height + 0.38,
      options.lz
    );
    b.pushBox(
      0.48,
      0.24,
      0.04,
      '#d4483b',
      options.lx + 0.25,
      options.baseY + options.height + 0.56,
      options.lz
    );
  }
}

/**
 * 6. Roof dormer window (buhardilla) with shingled mini-roof & flowerbox.
 */
export function appendCozyDormer(
  b: CozyBuildingBuilder,
  options: {
    readonly lx: number;
    readonly baseY: number;
    readonly lz: number;
    readonly style: CozyRoofMaterialStyle;
    readonly facingSignZ?: 1 | -1;
  }
): void {
  const palette = COZY_ROOF_PALETTES[options.style];
  const fz = options.facingSignZ ?? 1;
  const dw = 0.88;
  const dh = 0.78;
  const dd = 0.96;

  b.pushBox(
    dw,
    dh,
    dd,
    COZY_ARCH_PALETTE.plasterCream,
    options.lx,
    options.baseY + dh * 0.5,
    options.lz
  );
  // Mini-gable + 2 sloped roof faces
  const peakH = 0.44;
  const slopeAngle = Math.atan2(peakH, dw * 0.5);
  const slopeLen = Math.hypot(dw * 0.5 + 0.16, peakH + 0.12);
  for (const side of [-1, 1]) {
    b.pushBox(
      slopeLen,
      0.1,
      dd + 0.28,
      palette.base,
      options.lx + side * (dw * 0.28),
      options.baseY + dh + peakH * 0.48,
      options.lz,
      0,
      0,
      -side * slopeAngle
    );
  }
  // Mini window + timber frame
  const winZ = options.lz + fz * (dd * 0.5 + 0.03);
  b.pushBox(
    0.56,
    0.52,
    0.08,
    COZY_ARCH_PALETTE.timberDark,
    options.lx,
    options.baseY + 0.42,
    winZ
  );
  b.pushBox(
    0.42,
    0.38,
    0.09,
    COZY_ARCH_PALETTE.windowAmber,
    options.lx,
    options.baseY + 0.42,
    winZ + fz * 0.01
  );
  b.pushBox(
    0.05,
    0.38,
    0.11,
    COZY_ARCH_PALETTE.timberMid,
    options.lx,
    options.baseY + 0.42,
    winZ + fz * 0.02
  );
  b.pushBox(
    0.42,
    0.05,
    0.11,
    COZY_ARCH_PALETTE.timberMid,
    options.lx,
    options.baseY + 0.42,
    winZ + fz * 0.02
  );
  // Sill + tiny flowers
  b.pushBox(
    0.68,
    0.08,
    0.18,
    COZY_ARCH_PALETTE.timberMid,
    options.lx,
    options.baseY + 0.14,
    winZ + fz * 0.06
  );
  b.push(
    new THREE.OctahedronGeometry(0.12, 0),
    COZY_ARCH_PALETTE.rosePink,
    options.lx - 0.14,
    options.baseY + 0.24,
    winZ + fz * 0.1
  );
  b.push(
    new THREE.OctahedronGeometry(0.11, 0),
    COZY_ARCH_PALETTE.flowerYellow,
    options.lx + 0.14,
    options.baseY + 0.23,
    winZ + fz * 0.1
  );
}

/**
 * 7. Arched wooden door with stone voussoir arch surround, iron strap hinges, and brass ring.
 */
export function appendCozyArchedDoor(
  b: CozyBuildingBuilder,
  options: {
    readonly lx: number;
    readonly baseY?: number;
    readonly lz: number;
    readonly width?: number;
    readonly height?: number;
    readonly doorHex?: string;
    readonly doubleDoor?: boolean;
    readonly localRotY?: number;
  }
): void {
  const baseY = options.baseY ?? 0;
  const w = options.width ?? 1.05;
  const h = options.height ?? 1.75;
  const doorHex = options.doorHex ?? COZY_ARCH_PALETTE.doorWood;
  const rotY = options.localRotY ?? 0;

  const pushLocal = (
    geo: THREE.BufferGeometry,
    hex: string,
    dx: number,
    dy: number,
    dz: number
  ) => {
    geo.translate(dx, dy, dz);
    b.push(geo, hex, options.lx, baseY, options.lz, 0, rotY, 0);
  };

  // True watertight arched wooden door panel + continuous stone arch surround (zero gaps!)
  const halfW = w * 0.47;
  const rectH = Math.max(0.45, h - halfW);
  const archFrameOuterR = halfW + 0.15;

  // 1. Extruded stone horseshoe arch surround (continuous Jambs + Arch Ring)
  const archShape = new THREE.Shape();
  archShape.moveTo(-archFrameOuterR, 0);
  archShape.lineTo(-archFrameOuterR, rectH);
  archShape.absarc(0, rectH, archFrameOuterR, Math.PI, 0, true);
  archShape.lineTo(archFrameOuterR, 0);
  archShape.lineTo(halfW, 0);
  archShape.lineTo(halfW, rectH);
  archShape.absarc(0, rectH, halfW, 0, Math.PI, false);
  archShape.lineTo(-halfW, 0);
  archShape.closePath();

  const archFrameGeo = new THREE.ExtrudeGeometry(archShape, {
    depth: 0.2,
    bevelEnabled: false,
    curveSegments: 4,
    steps: 1,
  });
  archFrameGeo.translate(0, 0, -0.06);
  pushLocal(archFrameGeo, COZY_ARCH_PALETTE.stoneMid, 0, 0, 0);

  // Subtle keystone accent at top of stone arch
  pushLocal(
    new THREE.BoxGeometry(0.19, 0.2, 0.23),
    COZY_ARCH_PALETTE.stoneLight,
    0,
    rectH + halfW + 0.08,
    0.04
  );

  // 2. Single-piece extruded arched wooden door panel seated snugly inside stone frame
  const doorShape = new THREE.Shape();
  doorShape.moveTo(-halfW - 0.01, 0);
  doorShape.lineTo(-halfW - 0.01, rectH);
  doorShape.absarc(0, rectH, halfW + 0.01, Math.PI, 0, true);
  doorShape.lineTo(halfW + 0.01, 0);
  doorShape.closePath();

  const doorGeo = new THREE.ExtrudeGeometry(doorShape, {
    depth: 0.12,
    bevelEnabled: false,
    curveSegments: 4,
    steps: 1,
  });
  doorGeo.translate(0, 0, -0.04);
  pushLocal(doorGeo, doorHex, 0, 0, 0);

  if (options.doubleDoor) {
    pushLocal(
      new THREE.BoxGeometry(0.05, h * 0.96, 0.14),
      COZY_ARCH_PALETTE.timberDark,
      0,
      h * 0.48,
      0.03
    );
    pushLocal(
      new THREE.BoxGeometry(0.08, 0.12, 0.08),
      COZY_ARCH_PALETTE.brassGold,
      -0.11,
      h * 0.44,
      0.1
    );
    pushLocal(
      new THREE.BoxGeometry(0.08, 0.12, 0.08),
      COZY_ARCH_PALETTE.brassGold,
      0.11,
      h * 0.44,
      0.1
    );
  } else {
    // Iron strap hinges & brass ring handle
    pushLocal(
      new THREE.BoxGeometry(w * 0.52, 0.06, 0.05),
      COZY_ARCH_PALETTE.ironDark,
      -w * 0.16,
      h * 0.24,
      0.08
    );
    pushLocal(
      new THREE.BoxGeometry(w * 0.52, 0.06, 0.05),
      COZY_ARCH_PALETTE.ironDark,
      -w * 0.16,
      h * 0.54,
      0.08
    );
    pushLocal(
      new THREE.IcosahedronGeometry(0.055, 0),
      COZY_ARCH_PALETTE.brassGold,
      w * 0.26,
      h * 0.42,
      0.1
    );
  }
}

/**
 * 8. Cozy recessed window with cross-mullions, optional green louvered shutters & lush flowerbox.
 */
export function appendCozyWindowWithFlowerbox(
  b: CozyBuildingBuilder,
  options: {
    readonly lx: number;
    readonly ly: number;
    readonly lz: number;
    readonly width?: number;
    readonly height?: number;
    readonly localRotY?: number;
    readonly withShutters?: boolean;
    readonly shutterHex?: string;
    readonly withFlowerbox?: boolean;
    readonly flowerHex?: string;
    readonly glassHex?: string;
  }
): void {
  const w = options.width ?? 0.92;
  const h = options.height ?? 0.88;
  const rotY = options.localRotY ?? 0;
  const withShutters = options.withShutters ?? true;
  const shutterHex = options.shutterHex ?? COZY_ARCH_PALETTE.shutterGreen;
  const withFlowerbox = options.withFlowerbox ?? true;
  const flowerHex = options.flowerHex ?? COZY_ARCH_PALETTE.rosePink;
  const glassHex = options.glassHex ?? COZY_ARCH_PALETTE.windowAmber;

  const pushLocal = (
    geo: THREE.BufferGeometry,
    hex: string,
    dx: number,
    dy: number,
    dz: number
  ) => {
    geo.translate(dx, dy, dz);
    b.push(geo, hex, options.lx, options.ly, options.lz, 0, rotY, 0);
  };

  // Recessed timber frame & warm matte panes
  pushLocal(
    new THREE.BoxGeometry(w + 0.18, h + 0.18, 0.12),
    COZY_ARCH_PALETTE.timberDark,
    0,
    0,
    0.02
  );
  pushLocal(new THREE.BoxGeometry(w, h, 0.13), glassHex, 0, 0, 0.03);
  // '+' cross mullions
  pushLocal(
    new THREE.BoxGeometry(0.06, h, 0.16),
    COZY_ARCH_PALETTE.timberMid,
    0,
    0,
    0.04
  );
  pushLocal(
    new THREE.BoxGeometry(w, 0.06, 0.16),
    COZY_ARCH_PALETTE.timberMid,
    0,
    0.02,
    0.04
  );

  // Louvered shutters
  if (withShutters) {
    const sw = Math.min(0.36, w * 0.4);
    for (const side of [-1, 1]) {
      pushLocal(
        new THREE.BoxGeometry(sw, h + 0.1, 0.07),
        shutterHex,
        side * (w * 0.5 + sw * 0.5 + 0.08),
        0,
        0.06
      );
      pushLocal(
        new THREE.BoxGeometry(sw * 0.78, 0.05, 0.09),
        COZY_ARCH_PALETTE.timberDark,
        side * (w * 0.5 + sw * 0.5 + 0.08),
        0,
        0.07
      );
    }
  }

  // Deep timber sill & flowerbox overflowing with blooms
  pushLocal(
    new THREE.BoxGeometry(w + 0.28, 0.09, 0.24),
    COZY_ARCH_PALETTE.timberMid,
    0,
    -h * 0.5 - 0.1,
    0.1
  );
  if (withFlowerbox) {
    pushLocal(
      new THREE.BoxGeometry(w + 0.12, 0.22, 0.26),
      COZY_ARCH_PALETTE.timberLight,
      0,
      -h * 0.5 - 0.21,
      0.14
    );
    pushLocal(
      new THREE.BoxGeometry(w + 0.04, 0.12, 0.2),
      COZY_ARCH_PALETTE.vineGreen,
      0,
      -h * 0.5 - 0.08,
      0.15
    );
    const bloomCount = 2;
    for (let i = 0; i < bloomCount; i += 1) {
      const fx = -w * 0.24 + i * (w * 0.48);
      const tone = i === 1 ? COZY_ARCH_PALETTE.flowerYellow : flowerHex;
      const bloom = new THREE.IcosahedronGeometry(0.12, 0);
      bloom.scale(1.18, 0.84, 1.05);
      pushLocal(bloom, tone, fx, -h * 0.5 + 0.01, 0.18);
    }
  }
}

/**
 * 9. Sculpted stone chimney stack with wide stone crown & dark recessed flue.
 */
export function appendCozyStoneChimney(
  b: CozyBuildingBuilder,
  options: {
    readonly lx: number;
    readonly baseY: number;
    readonly lz: number;
    readonly height: number;
    readonly width?: number;
  }
): void {
  const w = options.width ?? 0.68;
  b.pushBox(
    w,
    options.height,
    w,
    COZY_ARCH_PALETTE.stoneMid,
    options.lx,
    options.baseY + options.height * 0.5,
    options.lz
  );
  b.pushBox(
    w + 0.16,
    0.14,
    w + 0.16,
    COZY_ARCH_PALETTE.stoneLight,
    options.lx,
    options.baseY + options.height + 0.05,
    options.lz
  );
  b.pushBox(
    w * 0.68,
    0.06,
    w * 0.68,
    COZY_ARCH_PALETTE.ironDark,
    options.lx,
    options.baseY + options.height + 0.12,
    options.lz
  );
}

/**
 * 10. Warm matte hanging wrought-iron wall lantern (0 emissive, 0 PointLight).
 */
export function appendCozyHangingLantern(
  b: CozyBuildingBuilder,
  lx: number,
  ly: number,
  lz: number
): void {
  // Wall mounting plate anchored cleanly into the plaster wall + wrought-iron arm
  b.pushBox(0.11, 0.24, 0.06, COZY_ARCH_PALETTE.ironDark, lx, ly + 0.18, lz - 0.07);
  b.pushBox(0.06, 0.06, 0.24, COZY_ARCH_PALETTE.ironDark, lx, ly + 0.22, lz + 0.02);
  b.push(
    new THREE.ConeGeometry(0.15, 0.12, 6),
    COZY_ARCH_PALETTE.ironDark,
    lx,
    ly + 0.12,
    lz + 0.1
  );
  b.push(
    new THREE.CylinderGeometry(0.1, 0.08, 0.2, 6),
    COZY_ARCH_PALETTE.windowAmber,
    lx,
    ly - 0.02,
    lz + 0.1
  );
  b.push(
    new THREE.CylinderGeometry(0.11, 0.06, 0.06, 6),
    COZY_ARCH_PALETTE.ironDark,
    lx,
    ly - 0.14,
    lz + 0.1
  );
}

/**
 * 11. Organic climbing vines (ivy, pink roses, purple wisteria, or autumn foliage).
 */
export function appendCozyClimbingVines(
  b: CozyBuildingBuilder,
  options: {
    readonly lx: number;
    readonly startY: number;
    readonly lz: number;
    readonly length: number;
    readonly kind: 'ivy' | 'roses' | 'wisteria' | 'autumn';
    readonly direction?: 'down' | 'arch';
  }
): void {
  const leafHex =
    options.kind === 'autumn'
      ? COZY_ARCH_PALETTE.autumnOrange
      : COZY_ARCH_PALETTE.vineGreen;
  const blossomHex =
    options.kind === 'roses'
      ? COZY_ARCH_PALETTE.rosePink
      : options.kind === 'wisteria'
        ? COZY_ARCH_PALETTE.wisteriaPurple
        : options.kind === 'autumn'
          ? COZY_ARCH_PALETTE.flowerYellow
          : COZY_ARCH_PALETTE.vineBright;

  const steps = Math.max(3, Math.round(options.length / 0.5));
  for (let i = 0; i < steps; i += 1) {
    const t = i / Math.max(1, steps - 1);
    const sway = Math.sin(i * 1.45) * 0.1;
    const vx = options.lx + sway;
    const vy = options.startY - t * options.length;
    const radius = 0.14 + (1 - t) * 0.05;
    const leafGeo = new THREE.IcosahedronGeometry(radius, 0);
    leafGeo.scale(1.1, 0.9, 0.72);
    b.push(leafGeo, leafHex, vx, vy, options.lz - 0.04);
    if (i % 2 === 1) {
      const bloomGeo = new THREE.IcosahedronGeometry(radius * 0.65, 0);
      bloomGeo.scale(1.1, 0.85, 0.75);
      b.push(
        bloomGeo,
        blossomHex,
        vx + (i % 4 === 1 ? 0.08 : -0.08),
        vy - 0.03,
        options.lz + 0.02
      );
    }
  }
}

/**
 * 12. Cozy wooden barrel, crate & hanging shop sign props seated on terrain.
 */
export function appendCozyBarrel(b: CozyBuildingBuilder, lx: number, lz: number): void {
  b.pushOnGround(
    new THREE.CylinderGeometry(0.24, 0.24, 0.56, 8),
    COZY_ARCH_PALETTE.timberLight,
    lx,
    0.26,
    lz
  );
  b.pushOnGround(
    new THREE.CylinderGeometry(0.26, 0.26, 0.06, 8),
    COZY_ARCH_PALETTE.ironDark,
    lx,
    0.16,
    lz
  );
  b.pushOnGround(
    new THREE.CylinderGeometry(0.26, 0.26, 0.06, 8),
    COZY_ARCH_PALETTE.ironDark,
    lx,
    0.4,
    lz
  );
}

export function appendCozyWoodenCrate(
  b: CozyBuildingBuilder,
  lx: number,
  lz: number,
  size = 0.52
): void {
  b.pushOnGround(
    new THREE.BoxGeometry(size, size, size),
    COZY_ARCH_PALETTE.timberLight,
    lx,
    size * 0.48,
    lz,
    0.18
  );
  b.pushOnGround(
    new THREE.BoxGeometry(size + 0.04, 0.07, size + 0.04),
    COZY_ARCH_PALETTE.timberDark,
    lx,
    size * 0.88,
    lz,
    0.18
  );
}

export function appendCozyHangingSign(
  b: CozyBuildingBuilder,
  lx: number,
  ly: number,
  lz: number,
  accentHex: string = COZY_ARCH_PALETTE.brassGold
): void {
  b.pushBox(0.62, 0.06, 0.06, COZY_ARCH_PALETTE.ironDark, lx + 0.3, ly + 0.34, lz);
  b.pushBox(0.46, 0.42, 0.07, COZY_ARCH_PALETTE.timberMid, lx + 0.34, ly + 0.05, lz);
  b.pushBox(0.22, 0.22, 0.09, accentHex, lx + 0.34, ly + 0.05, lz);
}

/**
 * 13. Terrain-conformed perimeter garden dressing: low wooden fence segments,
 *     beveled border rocks, and flowering bushes seated via `groundHeightAt`.
 */
export function appendCozyPerimeterGarden(
  b: CozyBuildingBuilder,
  options: {
    readonly halfWidth: number;
    readonly halfDepth: number;
    readonly flowerHex?: string;
    readonly includeFence?: boolean;
    readonly fenceSides?: 'both' | 'left' | 'none';
  }
): void {
  const flowerHex = options.flowerHex ?? COZY_ARCH_PALETTE.rosePink;
  const hw = options.halfWidth;
  const hd = options.halfDepth;

  // Lush rounded flowering shrubs & border stones flanking the front corners (always seated on real ground!)
  const shrubCoords: readonly [number, number, number][] = [
    [-(hw + 0.52), hd + 0.35, 1.0],
    [hw + 0.52, hd + 0.35, 0.92],
  ];
  for (let i = 0; i < shrubCoords.length; i += 1) {
    const [sx, sz, sc] = shrubCoords[i]!;
    const bushGeo = new THREE.IcosahedronGeometry(0.36 * sc, 0);
    bushGeo.scale(1.16, 0.84, 1.1);
    b.pushOnGround(
      bushGeo,
      i % 2 === 0 ? COZY_ARCH_PALETTE.bushMid : COZY_ARCH_PALETTE.bushLight,
      sx,
      0.22 * sc,
      sz,
      i * 0.9
    );
    const bloomGeo = new THREE.OctahedronGeometry(0.13 * sc, 0);
    bloomGeo.scale(1.1, 0.82, 1.1);
    b.pushOnGround(
      bloomGeo,
      i % 2 === 0 ? flowerHex : COZY_ARCH_PALETTE.flowerYellow,
      sx + 0.14,
      0.4 * sc,
      sz + 0.12
    );
    const rockGeo = new THREE.OctahedronGeometry(0.22 * sc, 0);
    rockGeo.scale(1.2, 0.65, 1.05);
    b.pushOnGround(rockGeo, COZY_ARCH_PALETTE.stoneMid, sx - 0.26, 0.08, sz + 0.22);
  }

  // Low rustic wooden fence wings on left &/or right of front garden
  const fenceSides = options.fenceSides ?? (options.includeFence ? 'both' : 'none');
  if (fenceSides !== 'none') {
    const sides = fenceSides === 'left' ? ([-1] as const) : ([-1, 1] as const);
    for (const side of sides) {
      const fx = side * (hw + 0.85);
      for (const fz of [hd * 0.1, hd * 0.72]) {
        b.pushOnGround(
          new THREE.BoxGeometry(0.12, 0.72, 0.12),
          COZY_ARCH_PALETTE.timberMid,
          fx,
          0.32,
          fz
        );
      }
      b.pushOnGround(
        new THREE.BoxGeometry(0.08, 0.1, hd * 0.7),
        COZY_ARCH_PALETTE.timberLight,
        fx,
        0.52,
        hd * 0.41
      );
      b.pushOnGround(
        new THREE.BoxGeometry(0.08, 0.1, hd * 0.7),
        COZY_ARCH_PALETTE.timberLight,
        fx,
        0.26,
        hd * 0.41
      );
    }
  }
}
