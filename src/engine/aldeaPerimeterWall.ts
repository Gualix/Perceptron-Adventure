/**
 * Procedural Low Poly Architectural Craft Helpers for Aldea Brisa:
 * 1. Medium-height detailed masonry stone perimeter wall hugging the organic island rim
 *    with rhythmic buttress pillars, ashlar block relief, capstones, and natural openings
 *    for the SW waterfall and NW Sendero de los Cristales gateway.
 * 2. Stylized Costa Rican colonial street lamps (farolas) & matching stone-pillar lanterns.
 * 3. Upgraded arched timber bridge with dressed-stone corner piers, zero Z-fighting,
 *    curved underside arch ribs, X-braced railings, and 4 entry lanterns.
 *
 * All geometries batch cleanly into existing village buckets (+0 extra draw calls!).
 */

import * as THREE from 'three';
import {
  getAldeaPerimeterWallRadius,
  getRioBrisaCenterZ,
  isAldeaPerimeterWallOpening,
  RIO_BRISA_BRIDGE,
  RIO_BRISA_WATER_Y,
} from '../core/aldeaTerrainMath';
import { buildCozySwallowtailBannerGeometry } from './cozyBlock2Kit';
import {
  buildCozyWaterfallMouthGeometry,
  resolveWaterfallFlowAngleY,
} from './cozyWaterSystem';
import type { VillageArchitectureBuckets } from './dioramaProps';

const IRON_DARK_HEX = '#2a333c';
const IRON_TRIM_HEX = '#3a4652';
const LANTERN_GLASS_HEX = '#ffd97a';
const STONE_PALETTE_HEX = [
  '#969ea6',
  '#8b939b',
  '#a4a8a9',
  '#838b92',
  '#9c9a92',
] as const;
const STONE_CAP_HEX = '#b2b7bc';
const STONE_MOSS_HEX = '#6f8264';

function paintSolid(
  geo: THREE.BufferGeometry,
  hex: string,
  shadeJitter = 0.02
): THREE.BufferGeometry {
  const nonIndexed = geo.index ? geo.toNonIndexed() : geo;
  if (nonIndexed !== geo) {
    geo.dispose();
  }
  const pos = nonIndexed.getAttribute('position');
  const base = new THREE.Color(hex);
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i += 3) {
    const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    const hash = Math.sin(cx * 12.9898 + cy * 78.233 + cz * 37.719) * 43758.5453;
    const frac = hash - Math.floor(hash);
    const delta = (frac - 0.5) * 2 * shadeJitter;
    c.copy(base).offsetHSL(0, delta * 0.12, delta);
    for (let k = 0; k < 3; k += 1) {
      const idx = (i + k) * 3;
      colors[idx] = c.r;
      colors[idx + 1] = c.g;
      colors[idx + 2] = c.b;
    }
  }
  nonIndexed.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return nonIndexed;
}

function pushWorld(
  bucket: THREE.BufferGeometry[],
  geo: THREE.BufferGeometry,
  x: number,
  y: number,
  z: number,
  rotX = 0,
  rotY = 0,
  rotZ = 0
): void {
  if (rotX !== 0) geo.rotateX(rotX);
  if (rotZ !== 0) geo.rotateZ(rotZ);
  if (rotY !== 0) geo.rotateY(rotY);
  geo.translate(x, y, z);
  bucket.push(geo);
}

/**
 * Appends a crisp compact colonial wrought-iron lantern head seated cleanly atop a stone
 * bridge pier or trailhead gateway pillar (hexagonal warm glowing core, 6 slender vertical
 * iron corner ribs, flared cradle, stepped pagoda roof canopy, and turned finial).
 */
export function appendColonialPillarLantern(
  buckets: VillageArchitectureBuckets,
  x: number,
  baseY: number,
  z: number,
  scale = 1.0
): void {
  const colored = buckets.coloredArch ?? buckets.window;
  const s = scale;

  // Flared wrought-iron pedestal frog & gallery saucer
  pushWorld(
    colored,
    paintSolid(
      new THREE.CylinderGeometry(0.08 * s, 0.14 * s, 0.12 * s, 6),
      IRON_DARK_HEX,
      0.015
    ),
    x,
    baseY + 0.06 * s,
    z
  );
  pushWorld(
    colored,
    paintSolid(
      new THREE.CylinderGeometry(0.17 * s, 0.11 * s, 0.06 * s, 6),
      IRON_TRIM_HEX,
      0.015
    ),
    x,
    baseY + 0.14 * s,
    z
  );

  // Warm tapered hexagonal glowing lantern glass core
  pushWorld(
    colored,
    paintSolid(
      new THREE.CylinderGeometry(0.145 * s, 0.11 * s, 0.3 * s, 6),
      LANTERN_GLASS_HEX,
      0.018
    ),
    x,
    baseY + 0.31 * s,
    z
  );

  // 6 delicate wrought-iron corner ribs framing the glass panes
  for (let i = 0; i < 6; i += 1) {
    const a = (i * Math.PI * 2) / 6;
    const rx = x + Math.cos(a) * 0.135 * s;
    const rz = z + Math.sin(a) * 0.135 * s;
    pushWorld(
      colored,
      paintSolid(
        new THREE.BoxGeometry(0.024 * s, 0.32 * s, 0.024 * s),
        IRON_DARK_HEX,
        0.01
      ),
      rx,
      baseY + 0.31 * s,
      rz,
      0,
      -a
    );
  }

  // Overhanging upper gallery collar + stepped pagoda canopy + turned finial
  pushWorld(
    colored,
    paintSolid(
      new THREE.CylinderGeometry(0.2 * s, 0.17 * s, 0.05 * s, 6),
      IRON_DARK_HEX,
      0.015
    ),
    x,
    baseY + 0.47 * s,
    z
  );
  pushWorld(
    colored,
    paintSolid(new THREE.ConeGeometry(0.24 * s, 0.18 * s, 6), IRON_DARK_HEX, 0.018),
    x,
    baseY + 0.58 * s,
    z
  );
  pushWorld(
    buckets.gold,
    new THREE.OctahedronGeometry(0.048 * s, 0),
    x,
    baseY + 0.69 * s,
    z
  );
  pushWorld(
    colored,
    paintSolid(new THREE.ConeGeometry(0.028 * s, 0.12 * s, 5), IRON_TRIM_HEX, 0.01),
    x,
    baseY + 0.77 * s,
    z
  );
}

/**
 * Appends a full-height stylized Costa Rican colonial street lamp (farola) with a stepped
 * stone pedestal, fluted wrought-iron base, slender tapered dark shaft, decorative collar
 * rings, curved twin scroll brackets, and hexagonal glazed lantern head (+0 DC).
 */
export function appendColonialStreetLamp(
  buckets: VillageArchitectureBuckets,
  x: number,
  groundY: number,
  z: number,
  facingYaw = 0
): void {
  const colored = buckets.coloredArch ?? buckets.window;

  // 1. Stepped hexagonal stone pedestal plinth with molded cap
  pushWorld(
    buckets.stone,
    new THREE.CylinderGeometry(0.24, 0.29, 0.26, 6),
    x,
    groundY + 0.11,
    z
  );
  pushWorld(
    buckets.stone,
    new THREE.CylinderGeometry(0.2, 0.23, 0.22, 6),
    x,
    groundY + 0.34,
    z
  );
  pushWorld(
    buckets.stone,
    new THREE.CylinderGeometry(0.24, 0.21, 0.07, 6),
    x,
    groundY + 0.47,
    z
  );

  // 2. Fluted wrought-iron bell base + slender tapered shaft + mid decorative molding rings
  pushWorld(
    colored,
    paintSolid(new THREE.CylinderGeometry(0.085, 0.155, 0.34, 6), IRON_DARK_HEX, 0.018),
    x,
    groundY + 0.66,
    z
  );
  pushWorld(
    colored,
    paintSolid(new THREE.CylinderGeometry(0.052, 0.078, 2.02, 6), IRON_DARK_HEX, 0.015),
    x,
    groundY + 1.8,
    z
  );
  for (const [ry, rad] of [
    [0.84, 0.105],
    [1.68, 0.082],
    [2.64, 0.095],
  ] as const) {
    pushWorld(
      colored,
      paintSolid(
        new THREE.CylinderGeometry(rad, rad * 0.92, 0.07, 6),
        IRON_TRIM_HEX,
        0.015
      ),
      x,
      groundY + ry,
      z
    );
  }

  // 3. Delicate twin decorative iron scroll brackets flanking the upper lantern neck
  const cosY = Math.cos(facingYaw);
  const sinY = Math.sin(facingYaw);
  for (const side of [-1, 1]) {
    const sx = x + side * 0.16 * cosY;
    const sz = z - side * 0.16 * sinY;
    pushWorld(
      colored,
      paintSolid(new THREE.BoxGeometry(0.24, 0.042, 0.042), IRON_TRIM_HEX, 0.012),
      sx,
      groundY + 2.66,
      sz,
      0,
      facingYaw,
      side * 0.58
    );
    pushWorld(
      buckets.gold,
      new THREE.OctahedronGeometry(0.036, 0),
      x + side * 0.25 * cosY,
      groundY + 2.74,
      z - side * 0.25 * sinY
    );
  }

  // 4. Crowning hexagonal colonial lantern head with warm glowing panes
  appendColonialPillarLantern(buckets, x, groundY + 2.78, z, 1.12);
}

/**
 * Rebuilds the Río Brisa arched timber bridge with:
 * - Zero Z-fighting: sculpted masonry abutments sit strictly BELOW timber stringers & deck
 * - 4 dressed-stone corner bridge piers topped with matching colonial lanterns
 * - Curved underside timber arch ribs + 15 chamfered individual deck planks
 * - Artisanal X-braced timber railings smoothly following the arch profile
 */
export function appendUpgradedRioBrisaBridge(
  buckets: VillageArchitectureBuckets,
  computeGroundHeight: (x: number, z: number) => number,
  sampleBedHeight: (x: number, z: number) => number
): void {
  const colored = buckets.coloredArch ?? buckets.stone;
  const bridgeX = RIO_BRISA_BRIDGE.centerX;
  const bridgeZStart = 13.2;
  const bridgeZMid = RIO_BRISA_BRIDGE.centerZ;
  const bridgeZEnd = 17.6;

  const deckYAt = (z: number) => computeGroundHeight(bridgeX, z);
  const yStart = deckYAt(bridgeZStart);
  const yEnd = deckYAt(bridgeZEnd);

  // 1. Multi-tiered stone abutments strictly BELOW deck underside (top at y - 0.17 -> ZERO Z-fighting!)
  for (const [az, ay, dir] of [
    [bridgeZStart - 0.16, yStart, -1],
    [bridgeZEnd + 0.16, yEnd, 1],
  ] as const) {
    // Deep masonry foundation wall anchored into the carved riverbed
    pushWorld(
      colored,
      paintSolid(new THREE.BoxGeometry(3.72, 0.88, 0.62), STONE_PALETTE_HEX[1], 0.025),
      bridgeX,
      ay - 0.61,
      az
    );
    // Beveled stone curb sill supporting the bridge stringer ends (strictly below planks!)
    pushWorld(
      colored,
      paintSolid(new THREE.BoxGeometry(3.86, 0.1, 0.72), STONE_CAP_HEX, 0.018),
      bridgeX,
      ay - 0.19,
      az
    );
    // Angled stone wing walls flaring gently into both riverbanks
    for (const side of [-1, 1]) {
      pushWorld(
        colored,
        paintSolid(new THREE.BoxGeometry(0.42, 0.66, 0.78), STONE_PALETTE_HEX[0], 0.025),
        bridgeX + side * 1.98,
        ay - 0.42,
        az + dir * 0.24,
        0,
        side * dir * 0.32
      );
    }

    // Paired dressed-stone corner bridge piers + overhanging capstones + colonial lanterns!
    for (const side of [-1, 1]) {
      const px = bridgeX + side * 1.72;
      const pz = az + dir * 0.02;
      const groundAtPier = sampleBedHeight(px, pz);
      const pierBaseY = Math.min(groundAtPier - 0.25, ay - 0.55);
      const pierTopY = ay + 1.04;
      const pierH = pierTopY - pierBaseY;

      pushWorld(
        colored,
        paintSolid(new THREE.BoxGeometry(0.66, 0.34, 0.66), STONE_PALETTE_HEX[3], 0.022),
        px,
        pierBaseY + 0.17,
        pz
      );
      pushWorld(
        colored,
        paintSolid(new THREE.BoxGeometry(0.54, pierH, 0.54), STONE_PALETTE_HEX[0], 0.025),
        px,
        pierBaseY + pierH * 0.5,
        pz
      );
      // Molded stone capstone cornice
      pushWorld(
        colored,
        paintSolid(new THREE.BoxGeometry(0.66, 0.11, 0.66), STONE_CAP_HEX, 0.018),
        px,
        pierTopY + 0.055,
        pz
      );
      // Colonial wrought-iron lantern crowning every bridge pier
      appendColonialPillarLantern(buckets, px, pierTopY + 0.11, pz, 0.88);
    }
  }

  // 2. Smoothly arched underside timber ribs & twin longitudinal stringers (6 chord segments)
  const addTimberSpan = (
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
    const len = Math.hypot(dz, dy) + 0.05;
    const g = new THREE.BoxGeometry(w, h, len);
    g.rotateX(-Math.atan2(dy, dz));
    g.translate(bx, (y1 + y2) * 0.5, (z1 + z2) * 0.5);
    buckets.timber.push(g);
  };

  const archSegs = 6;
  for (let s = 0; s < archSegs; s += 1) {
    const t0 = s / archSegs;
    const t1 = (s + 1) / archSegs;
    const z0 = bridgeZStart + t0 * (bridgeZEnd - bridgeZStart);
    const z1 = bridgeZStart + t1 * (bridgeZEnd - bridgeZStart);
    const y0 = deckYAt(z0);
    const y1 = deckYAt(z1);

    // Outer deck fascia stringers + deep arched structural ribs under the bridge
    for (const sx of [-1.58, 1.58]) {
      addTimberSpan(bridgeX + sx, y0 - 0.11, z0, y1 - 0.11, z1, 0.16, 0.18);
      // Graceful curved arch rib dipping slightly toward the abutments beneath the stringer
      const archDip0 =
        Math.sin(t0 * Math.PI) * 0.06 - (1 - Math.sin(t0 * Math.PI)) * 0.26;
      const archDip1 =
        Math.sin(t1 * Math.PI) * 0.06 - (1 - Math.sin(t1 * Math.PI)) * 0.26;
      addTimberSpan(
        bridgeX + sx * 0.92,
        y0 - 0.26 + archDip0,
        z0,
        y1 - 0.26 + archDip1,
        z1,
        0.14,
        0.18
      );
    }
    // Inner under-deck support joists
    for (const jx of [-0.62, 0.62]) {
      addTimberSpan(bridgeX + jx, y0 - 0.14, z0, y1 - 0.14, z1, 0.13, 0.16);
    }
  }

  // 3. 15 individual chamfered wooden deck planks cleanly seated ON TOP of stringers (zero overlap!)
  const plankCount = 15;
  for (let i = 0; i < plankCount; i += 1) {
    const t = i / (plankCount - 1);
    const bz = bridgeZStart + t * (bridgeZEnd - bridgeZStart);
    const by = deckYAt(bz);
    const nextZ = Math.min(bridgeZEnd, bz + 0.15);
    const prevZ = Math.max(bridgeZStart, bz - 0.15);
    const slopePitch = -Math.atan2(deckYAt(nextZ) - deckYAt(prevZ), nextZ - prevZ);
    const plankW = i % 2 === 0 ? 3.24 : 3.2;

    pushWorld(
      buckets.timber,
      new THREE.BoxGeometry(plankW, 0.095, 0.265),
      bridgeX,
      by - 0.018,
      bz,
      slopePitch
    );
  }

  // 4. Artisanal arched side railings with intermediate posts, molded curbs & X-braces
  const postZs = [
    bridgeZStart + 0.18,
    bridgeZStart + (bridgeZMid - bridgeZStart) * 0.55,
    bridgeZMid,
    bridgeZMid + (bridgeZEnd - bridgeZMid) * 0.45,
    bridgeZEnd - 0.18,
  ];
  for (const sx of [-1.58, 1.58]) {
    const px = bridgeX + sx;
    for (let i = 0; i < postZs.length; i += 1) {
      const pz = postZs[i];
      const py = deckYAt(pz);
      // Chamfered timber railing post with top cap block
      pushWorld(
        buckets.timber,
        new THREE.BoxGeometry(0.13, 0.94, 0.13),
        px,
        py + 0.44,
        pz
      );
      pushWorld(
        buckets.timber,
        new THREE.BoxGeometry(0.18, 0.06, 0.18),
        px,
        py + 0.93,
        pz
      );

      if (i < postZs.length - 1) {
        const nz = postZs[i + 1];
        const ny = deckYAt(nz);
        // Continuous molded top handrail, mid rail & low deck curb
        addTimberSpan(px, py + 0.88, pz, ny + 0.88, nz, 0.13, 0.09);
        addTimberSpan(px, py + 0.2, pz, ny + 0.2, nz, 0.09, 0.09);
        // Crisscross diagonal X-braces inside each railing bay
        addTimberSpan(px, py + 0.22, pz + 0.04, ny + 0.84, nz - 0.04, 0.065, 0.07);
        addTimberSpan(px, py + 0.84, pz + 0.04, ny + 0.22, nz - 0.04, 0.065, 0.07);
      }
    }
  }
}

export interface PerimeterWallBuildSummary {
  readonly wallSegmentCount: number;
  readonly pillarCount: number;
  readonly openingCount: number;
  readonly rimRockCount: number;
}

/**
 * Builds a watertight 6-face mitered sloped masonry prism connecting two radial wall cross-sections
 * (vertex 0 -> vertex 1). Because adjacent bays share exact mitered start/end cross-section corners
 * and smoothed top elevations, there are ZERO jagged step-ups, ZERO protruding square corners,
 * and ZERO dark vertical seam cracks.
 */
function buildMiteredWallPrism(
  x0: number,
  z0: number,
  rx0: number,
  rz0: number,
  yBot0: number,
  yTop0: number,
  x1: number,
  z1: number,
  rx1: number,
  rz1: number,
  yBot1: number,
  yTop1: number,
  halfBotThick: number,
  halfTopThick: number,
  hex: string,
  shadeJitter = 0.022
): THREE.BufferGeometry {
  // 8 corner vertices:
  // 0: start-outer-bot, 1: start-inner-bot, 2: start-outer-top, 3: start-inner-top
  // 4: end-outer-bot,   5: end-inner-bot,   6: end-outer-top,   7: end-inner-top
  const pts: readonly [number, number, number][] = [
    [x0 + rx0 * halfBotThick, yBot0, z0 + rz0 * halfBotThick],
    [x0 - rx0 * halfBotThick, yBot0, z0 - rz0 * halfBotThick],
    [x0 + rx0 * halfTopThick, yTop0, z0 + rz0 * halfTopThick],
    [x0 - rx0 * halfTopThick, yTop0, z0 - rz0 * halfTopThick],
    [x1 + rx1 * halfBotThick, yBot1, z1 + rz1 * halfBotThick],
    [x1 - rx1 * halfBotThick, yBot1, z1 - rz1 * halfBotThick],
    [x1 + rx1 * halfTopThick, yTop1, z1 + rz1 * halfTopThick],
    [x1 - rx1 * halfTopThick, yTop1, z1 - rz1 * halfTopThick],
  ];

  // Angles increase clockwise from +X toward +Z viewed from +Y; all 6 quads wind outward!
  const quads: readonly [number, number, number, number][] = [
    [0, 2, 6, 4], // Outer face (+r)
    [5, 7, 3, 1], // Inner face (-r)
    [2, 3, 7, 6], // Top beveled face (+Y)
    [1, 0, 4, 5], // Bottom face (-Y)
    [1, 3, 2, 0], // Start miter endcap
    [4, 6, 7, 5], // End miter endcap
  ];

  const pos: number[] = [];
  const uvs: number[] = [];
  for (const [a, b, c, d] of quads) {
    const pa = pts[a];
    const pb = pts[b];
    const pc = pts[c];
    const pd = pts[d];
    pos.push(pa[0], pa[1], pa[2], pb[0], pb[1], pb[2], pc[0], pc[1], pc[2]);
    pos.push(pa[0], pa[1], pa[2], pc[0], pc[1], pc[2], pd[0], pd[1], pd[2]);
    uvs.push(0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return paintSolid(geo, hex, shadeJitter);
}

/**
 * Appends a medium-height, continuous mitered Low Poly masonry stone perimeter wall wrapping
 * the organic outer rim of Aldea Brisa, with seamless beveled capstones, varied handcrafted
 * multi-course stonework, rhythmic buttress pillars, outer-rim basalt rocks & ferns, and
 * volcanic gorge framing around the SW waterfall opening (+0 extra DC via shared buckets).
 */
export function appendIslandPerimeterStoneWall(
  buckets: VillageArchitectureBuckets,
  sampleBedHeight: (x: number, z: number) => number
): PerimeterWallBuildSummary {
  const colored = buckets.coloredArch ?? buckets.stone;
  const totalBays = 58;
  const wallHeight = 0.94;
  const footingDepth = 0.62;
  const basaltPalette = ['#687078', '#747c83', '#5c646c', '#7e8386'] as const;

  let wallSegmentCount = 0;
  let pillarCount = 0;
  let openingCount = 0;
  let rimRockCount = 0;

  const hash1 = (n: number): number => {
    const h = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return h - Math.floor(h);
  };

  // Pre-evaluate open bays and vertex geometry so adjacent solid bays share EXACT mitered joints
  const bayOpenKind: ('waterfall' | 'sendero' | null)[] = [];
  const vx: number[] = [];
  const vz: number[] = [];
  const vrx: number[] = [];
  const vrz: number[] = [];
  const vAngle: number[] = [];
  const vGroundY: number[] = [];
  const vTopY: number[] = [];

  for (let i = 0; i < totalBays; i += 1) {
    const midAngle = ((i + 0.5) / totalBays) * Math.PI * 2 - Math.PI;
    bayOpenKind.push(isAldeaPerimeterWallOpening(midAngle));

    const a = (i / totalBays) * Math.PI * 2 - Math.PI;
    const r = getAldeaPerimeterWallRadius(a);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const gy = sampleBedHeight(x, z);
    vAngle.push(a);
    vx.push(x);
    vz.push(z);
    vrx.push(Math.cos(a));
    vrz.push(Math.sin(a));
    vGroundY.push(gy);
    vTopY.push(gy + wallHeight);
  }

  // Smooth wall crest elevations across neighboring solid vertices (eliminates abrupt vertical jumps!)
  for (let pass = 0; pass < 2; pass += 1) {
    const smoothed = [...vTopY];
    for (let i = 0; i < totalBays; i += 1) {
      const prevBay = bayOpenKind[(i - 1 + totalBays) % totalBays];
      const nextBay = bayOpenKind[i];
      if (prevBay === null && nextBay === null) {
        const pIdx = (i - 1 + totalBays) % totalBays;
        const nIdx = (i + 1) % totalBays;
        smoothed[i] = vTopY[pIdx] * 0.25 + vTopY[i] * 0.5 + vTopY[nIdx] * 0.25;
      }
    }
    for (let i = 0; i < totalBays; i += 1) {
      vTopY[i] = Math.max(vGroundY[i] + 0.72, smoothed[i]);
    }
  }

  const addStonePillar = (idx: number, isGateway: boolean, withLantern: boolean) => {
    const px = vx[idx];
    const pz = vz[idx];
    const yaw = -vAngle[idx];
    const gy = vGroundY[idx];
    const crestY = vTopY[idx];
    const baseW = isGateway ? 0.98 : 0.8;
    const shaftW = isGateway ? 0.8 : 0.66;
    const pillarTopY = Math.max(
      gy + (isGateway ? 1.56 : 1.28),
      crestY + (isGateway ? 0.58 : 0.34)
    );
    const baseY = gy - footingDepth;
    const fullH = pillarTopY - baseY;
    const stoneHex = STONE_PALETTE_HEX[idx % STONE_PALETTE_HEX.length];

    // Stepped chamfered masonry footing plinth deeply embedded in turf
    pushWorld(
      colored,
      paintSolid(
        new THREE.BoxGeometry(baseW, footingDepth + 0.28, baseW),
        STONE_PALETTE_HEX[3],
        0.022
      ),
      px,
      baseY + (footingDepth + 0.28) * 0.5,
      pz,
      0,
      yaw
    );
    // Main masonry shaft (wider than the mitered wall so coping slabs terminate cleanly INSIDE!)
    pushWorld(
      colored,
      paintSolid(new THREE.BoxGeometry(shaftW, fullH, shaftW), stoneHex, 0.024),
      px,
      baseY + fullH * 0.5,
      pz,
      0,
      yaw
    );
    // Molded coping collar belt aligned cleanly with the wall coping elevation
    pushWorld(
      colored,
      paintSolid(
        new THREE.BoxGeometry(shaftW + 0.1, 0.13, shaftW + 0.1),
        STONE_CAP_HEX,
        0.016
      ),
      px,
      crestY + 0.065,
      pz,
      0,
      yaw
    );
    // Overhanging beveled capstone cornice
    const capY = pillarTopY + 0.06;
    pushWorld(
      colored,
      paintSolid(
        new THREE.BoxGeometry(baseW + 0.06, 0.12, baseW + 0.06),
        STONE_CAP_HEX,
        0.018
      ),
      px,
      capY,
      pz,
      0,
      yaw
    );

    if (withLantern) {
      appendColonialPillarLantern(buckets, px, capY + 0.06, pz, 0.94);
    } else {
      pushWorld(
        colored,
        paintSolid(new THREE.ConeGeometry(baseW * 0.46, 0.23, 4), STONE_CAP_HEX, 0.02),
        px,
        capY + 0.175,
        pz,
        0,
        yaw + Math.PI * 0.25
      );
    }

    // Occasional mossy stone tuft tucked naturally against pillar base
    if (idx % 3 === 0) {
      const inX = px - vrx[idx] * (baseW * 0.52);
      const inZ = pz - vrz[idx] * (baseW * 0.52);
      pushWorld(
        buckets.foliage,
        new THREE.DodecahedronGeometry(0.18, 0),
        inX,
        gy + 0.1,
        inZ
      );
    }

    pillarCount += 1;
  };

  for (let i = 0; i < totalBays; i += 1) {
    const openKind = bayOpenKind[i];
    const prevOpen = bayOpenKind[(i - 1 + totalBays) % totalBays];
    const nextIdx = (i + 1) % totalBays;

    if (openKind !== null && prevOpen !== openKind) {
      openingCount += 1;
    }

    const bordersOpening = (openKind === null) !== (prevOpen === null);
    const isSolidCorner = openKind === null && prevOpen === null;
    if (bordersOpening) {
      const openingType = openKind ?? prevOpen;
      addStonePillar(i, true, openingType === 'sendero');
    } else if (isSolidCorner && i % 2 === 0) {
      addStonePillar(i, false, false);
    }

    if (openKind !== null) {
      continue;
    }

    const x0 = vx[i];
    const z0 = vz[i];
    const x1 = vx[nextIdx];
    const z1 = vz[nextIdx];
    const gy0 = vGroundY[i];
    const gy1 = vGroundY[nextIdx];
    const top0 = vTopY[i];
    const top1 = vTopY[nextIdx];
    const bot0 = gy0 - footingDepth;
    const bot1 = gy1 - footingDepth;

    // 1. Continuous mitered darker stone foundation base plinth (tapered chamfered kick)
    colored.push(
      buildMiteredWallPrism(
        x0,
        z0,
        vrx[i],
        vrz[i],
        bot0,
        gy0 + 0.22,
        x1,
        z1,
        vrx[nextIdx],
        vrz[nextIdx],
        bot1,
        gy1 + 0.22,
        0.34,
        0.31,
        STONE_PALETTE_HEX[3],
        0.022
      )
    );

    // 2. Continuous mitered core masonry wall body (zero step-ups, zero vertical seams!)
    const wallHex = STONE_PALETTE_HEX[(i * 3) % STONE_PALETTE_HEX.length];
    colored.push(
      buildMiteredWallPrism(
        x0,
        z0,
        vrx[i],
        vrz[i],
        bot0,
        top0,
        x1,
        z1,
        vrx[nextIdx],
        vrz[nextIdx],
        bot1,
        top1,
        0.28,
        0.26,
        wallHex,
        0.024
      )
    );

    // 3. Continuous mitered beveled coping capstone flowing seamlessly into adjacent bays & pillars!
    colored.push(
      buildMiteredWallPrism(
        x0,
        z0,
        vrx[i],
        vrz[i],
        top0 - 0.01,
        top0 + 0.13,
        x1,
        z1,
        vrx[nextIdx],
        vrz[nextIdx],
        top1 - 0.01,
        top1 + 0.13,
        0.345,
        0.295,
        STONE_CAP_HEX,
        0.016
      )
    );

    // 4. Varied handcrafted multi-course ashlar stonework (recessed cleanly away from pillars!)
    const dx = x1 - x0;
    const dz = z1 - z0;
    const spanLen = Math.hypot(dx, dz);
    const spanYaw = Math.atan2(dx, dz);
    const hasStartPillar = bordersOpening || i % 2 === 0;
    const hasEndPillar = bayOpenKind[nextIdx] !== null || nextIdx % 2 === 0;
    const minAlong = hasStartPillar ? 0.22 : 0.1;
    const maxAlong = hasEndPillar ? 0.78 : 0.9;
    const usableFrac = Math.max(0.32, maxAlong - minAlong);

    const courseRows: readonly {
      relY: number;
      h: number;
      count: number;
      offsetShift: number;
    }[] = [
      { relY: 0.29, h: 0.2, count: i % 3 === 0 ? 3 : 2, offsetShift: 0.0 },
      { relY: 0.53, h: 0.19, count: i % 2 === 0 ? 2 : 3, offsetShift: 0.16 },
      { relY: 0.76, h: 0.16, count: 2, offsetShift: 0.08 },
    ];

    for (let rIdx = 0; rIdx < courseRows.length; rIdx += 1) {
      const row = courseRows[rIdx];
      for (let b = 0; b < row.count; b += 1) {
        const seed = i * 31 + rIdx * 13 + b * 7;
        const jitter = (hash1(seed) - 0.5) * 0.07;
        const cellFrac = usableFrac / row.count;
        const along =
          minAlong +
          (b + 0.5) * cellFrac +
          (b === 0 ? row.offsetShift * 0.18 : 0) +
          jitter;
        if (along < minAlong + 0.06 || along > maxAlong - 0.06) continue;

        const blockW = spanLen * cellFrac * (0.64 + hash1(seed + 3) * 0.22);
        const blockH = row.h * (0.86 + hash1(seed + 5) * 0.22);
        const reliefDepth = 0.56 + hash1(seed + 9) * 0.06;
        const bx = x0 + dx * along;
        const bz = z0 + dz * along;
        const groundAtBlock = gy0 + (gy1 - gy0) * along;
        const topAtBlock = top0 + (top1 - top0) * along;
        const by = Math.min(topAtBlock - blockH * 0.6, groundAtBlock + row.relY);

        const isMossy = rIdx === 0 && hash1(seed + 11) > 0.74;
        const blockHex = isMossy
          ? STONE_MOSS_HEX
          : STONE_PALETTE_HEX[Math.floor(hash1(seed + 17) * STONE_PALETTE_HEX.length)];

        pushWorld(
          colored,
          paintSolid(new THREE.BoxGeometry(reliefDepth, blockH, blockW), blockHex, 0.022),
          bx,
          by,
          bz,
          0,
          spanYaw
        );
      }
    }

    // 5. Outer-rim geological & botanical dressing along the grass strip outside the stone wall (+0 DC!)
    if (i % 2 === 1 || hash1(i * 19 + 4) > 0.55) {
      const midA = (vAngle[i] + vAngle[nextIdx]) * 0.5;
      const outOffset = 0.62 + hash1(i * 23 + 2) * 0.48;
      const rockR = getAldeaPerimeterWallRadius(midA) + outOffset;
      const rx = Math.cos(midA) * rockR;
      const rz = Math.sin(midA) * rockR;
      const rgy = sampleBedHeight(rx, rz);
      const scale = 0.22 + hash1(i * 29 + 5) * 0.28;
      const rockGeo = new THREE.DodecahedronGeometry(scale, 0);
      rockGeo.scale(
        1.15 + hash1(i * 7) * 0.45,
        0.52 + hash1(i * 11) * 0.32,
        0.95 + hash1(i * 13) * 0.4
      );
      pushWorld(
        colored,
        paintSolid(rockGeo, basaltPalette[i % basaltPalette.length], 0.026),
        rx,
        rgy + scale * 0.22,
        rz,
        hash1(i * 3) * 0.3,
        midA,
        hash1(i * 5) * 0.2
      );
      rimRockCount += 1;

      if (hash1(i * 37 + 1) > 0.42) {
        const fernA = midA + (hash1(i * 41) - 0.5) * 0.04;
        const fernR = rockR - 0.12;
        const fx = Math.cos(fernA) * fernR;
        const fz = Math.sin(fernA) * fernR;
        const fgy = sampleBedHeight(fx, fz);
        const fernGeo = new THREE.DodecahedronGeometry(0.16 + hash1(i * 43) * 0.1, 0);
        fernGeo.scale(1.3, 0.72, 1.15);
        pushWorld(buckets.foliage, fernGeo, fx, fgy + 0.09, fz, 0, fernA);
      }
    }

    wallSegmentCount += 1;
  }

  // 6. Sculpted volcanic basalt gorge boulders framing BOTH banks of the SW waterfall lip (+0 DC!)
  const waterfallGorgeSpecs: readonly [
    number,
    number,
    number,
    number,
    number,
    number,
    boolean,
  ][] = [
    [-18.35, 16.35, 0.88, 1.38, 0.72, 1.15, true],
    [-17.45, 16.05, 0.66, 1.25, 0.68, 1.05, false],
    [-18.95, 16.95, 0.72, 1.15, 0.86, 1.1, true],
    [-17.85, 15.65, 0.48, 1.35, 0.58, 0.95, false],
    [-16.15, 19.35, 0.92, 1.42, 0.74, 1.18, true],
    [-15.55, 18.75, 0.68, 1.22, 0.66, 1.08, false],
    [-16.85, 19.75, 0.74, 1.18, 0.82, 1.12, true],
    [-15.95, 19.85, 0.5, 1.3, 0.6, 0.96, false],
  ];
  waterfallGorgeSpecs.forEach(([gx, gz, rad, sx, sy, sz, withMoss], idx) => {
    const gy = sampleBedHeight(gx, gz);
    const geo = new THREE.DodecahedronGeometry(rad, 0);
    geo.scale(sx, sy, sz);
    pushWorld(
      colored,
      paintSolid(geo, basaltPalette[idx % basaltPalette.length], 0.028),
      gx,
      gy + rad * sy * 0.28 - 0.14,
      gz,
      0.18 * (idx % 2),
      idx * 1.15,
      -0.12
    );
    rimRockCount += 1;

    if (withMoss) {
      const mossGeo = new THREE.DodecahedronGeometry(rad * 0.42, 0);
      mossGeo.scale(1.35, 0.56, 1.2);
      pushWorld(
        buckets.foliage,
        mossGeo,
        gx + (idx % 2 === 0 ? 0.18 : -0.18),
        gy + rad * sy * 0.54,
        gz - 0.12,
        0,
        idx * 0.9
      );
    }
  });

  // 7. Cozy Block 2 Stone Sluice Culvert Archway spanning cleanly over the SW Río Brisa waterfall exit (+0 DC!)
  const wfMouthX = -17.0;
  const wfMouthZ = getRioBrisaCenterZ(wfMouthX);
  const wfFlowYaw = resolveWaterfallFlowAngleY(wfMouthX, wfMouthZ);
  colored.push(
    buildCozyWaterfallMouthGeometry({
      style: 'stone_sluice_arch',
      x: wfMouthX,
      waterY: RIO_BRISA_WATER_Y,
      z: wfMouthZ,
      flowAngleY: wfFlowYaw,
      spanWidth: 3.16,
      seed: 409,
    })
  );

  // 8. Cozy Swallowtail Δ Village Banners mounted on 4 landmark perimeter stone pillars (+0 DC!)
  const bannerAngles: readonly [number, string][] = [
    [-2.42, '#4e7e54'],
    [-2.18, '#4e7e54'],
    [0.54, '#c9523e'],
    [1.82, '#4e7e54'],
  ];
  for (const [ang, clothHex] of bannerAngles) {
    const r = getAldeaPerimeterWallRadius(ang);
    const px = Math.cos(ang) * r;
    const pz = Math.sin(ang) * r;
    const gy = sampleBedHeight(px, pz);
    const inwardYaw = Math.atan2(-px, -pz);
    const bannerGeo = buildCozySwallowtailBannerGeometry({
      scale: 0.78,
      clothHex,
      trimHex: '#e6be56',
      mountProjection: 0.36,
    });
    pushWorld(colored, bannerGeo, px, gy + 1.24, pz, 0, inwardYaw);
  }

  return {
    wallSegmentCount,
    pillarCount,
    openingCount,
    rimRockCount,
  };
}
