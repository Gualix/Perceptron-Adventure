/**
 * Distinct Costa Rican Village House Archetypes for Aldea Brisa.
 *
 * Keeps Casa de Mito's iconic silhouette intact while giving each of the 4 neighbor
 * homes a completely unique architectural form, roofline, proportion, lived-in detail
 * kit, and vertex-colored facade/roof/shutter palette — all batched into ONE extra
 * matte vertex-colored mesh (+1 DC net, staying well under the 150 DC ceiling).
 */

import * as THREE from 'three';
import {
  buildCozyFlowerPlanterGeometry,
  buildCozyGableHalfTimberGeometry,
  buildCozyStripedAwningGeometry,
  buildCozySwallowtailBannerGeometry,
  buildCozyWallTimberFrameGeometry,
} from './cozyBlock2Kit';
import { appendCostaRicanHouse, type VillageArchitectureBuckets } from './dioramaProps';

export type AldeaHouseArchetype =
  | 'mito_cottage'
  | 'two_story_mirador'
  | 'artisan_workshop'
  | 'garden_pergola'
  | 'l_shaped_courtyard';

export interface AldeaHousePalette {
  readonly wall: string;
  readonly wallUpper?: string;
  readonly roof: string;
  readonly roofTrim: string;
  readonly shutter: string;
  readonly accentA?: string;
  readonly accentB?: string;
}

export interface AldeaDistinctHouseSpec {
  readonly id: string;
  readonly archetype: AldeaHouseArchetype;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly rotY: number;
  readonly palette: AldeaHousePalette;
}

export const ALDEA_HOUSE_PALETTES: Readonly<
  Record<AldeaHouseArchetype, AldeaHousePalette>
> = {
  mito_cottage: {
    wall: '#f7efe0',
    roof: '#c75b3e',
    roofTrim: '#b04c32',
    shutter: '#7a5233',
  },
  two_story_mirador: {
    wall: '#d8e3cf',
    wallUpper: '#f2e8d0',
    roof: '#4e6c6b',
    roofTrim: '#3e5857',
    shutter: '#3d6952',
    accentA: '#c97b5d',
  },
  artisan_workshop: {
    wall: '#ebc886',
    roof: '#9e4336',
    roofTrim: '#843428',
    shutter: '#3c6e82',
    accentA: '#f6ebd7',
    accentB: '#cc523b',
  },
  garden_pergola: {
    wall: '#cce0ea',
    wallUpper: '#f5f0e4',
    roof: '#9b623b',
    roofTrim: '#824f2d',
    shutter: '#d19838',
    accentA: '#4b8a8b',
  },
  l_shaped_courtyard: {
    wall: '#edd1b5',
    roof: '#b84a31',
    roofTrim: '#983a24',
    shutter: '#5b7646',
    accentA: '#4c7ea3',
    accentB: '#c96844',
  },
};

function paintGeometry(
  geo: THREE.BufferGeometry,
  hex: string,
  shadeJitter = 0.025
): THREE.BufferGeometry {
  const nonIndexed = geo.index ? geo.toNonIndexed() : geo;
  if (nonIndexed !== geo) {
    geo.dispose();
  }
  const pos = nonIndexed.getAttribute('position');
  const base = new THREE.Color(hex);
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  // Subtle per-triangle shade variation gives matte Low Poly plaster & tile crisp facet depth
  for (let i = 0; i < pos.count; i += 3) {
    const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    const hash = Math.sin(cx * 12.9898 + cy * 78.233 + cz * 37.719) * 43758.5453;
    const frac = hash - Math.floor(hash);
    const delta = (frac - 0.5) * 2 * shadeJitter;
    c.copy(base).offsetHSL(0, delta * 0.15, delta);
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

function createGableTrianglePrism(
  width: number,
  height: number,
  depth: number
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-width * 0.5, 0);
  shape.lineTo(width * 0.5, 0);
  shape.lineTo(0, height);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    steps: 1,
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

function createHipRoofGeometry(
  baseWidth: number,
  baseDepth: number,
  ridgeWidth: number,
  height: number
): THREE.BufferGeometry {
  const hw = baseWidth * 0.5;
  const hd = baseDepth * 0.5;
  const rw = Math.max(0.05, ridgeWidth * 0.5);

  // 6 unique corners: 4 base eaves + 2 elevated ridge endpoints
  const bl = [-hw, 0, -hd];
  const br = [hw, 0, -hd];
  const fr = [hw, 0, hd];
  const fl = [-hw, 0, hd];
  const rl = [-rw, height, 0];
  const rr = [rw, height, 0];

  const verts: number[] = [];
  const pushTri = (a: readonly number[], b: readonly number[], c: readonly number[]) => {
    verts.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };

  // Back trapezoid slope
  pushTri(bl, rl, rr);
  pushTri(bl, rr, br);
  // Front trapezoid slope
  pushTri(fl, fr, rr);
  pushTri(fl, rr, rl);
  // Left triangular hip slope
  pushTri(bl, fl, rl);
  // Right triangular hip slope
  pushTri(br, rr, fr);
  // Bottom underside cap
  pushTri(bl, br, fr);
  pushTri(bl, fr, fl);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  return geo;
}

interface HouseTransformHelper {
  push: (
    bucket: THREE.BufferGeometry[],
    geo: THREE.BufferGeometry,
    lx: number,
    ly: number,
    lz: number,
    rotX?: number,
    rotYLocal?: number,
    rotZ?: number
  ) => void;
  pushColored: (
    geo: THREE.BufferGeometry,
    hex: string,
    lx: number,
    ly: number,
    lz: number,
    rotX?: number,
    rotYLocal?: number,
    rotZ?: number,
    shadeJitter?: number
  ) => void;
  pushPreColored: (
    geo: THREE.BufferGeometry,
    lx: number,
    ly: number,
    lz: number,
    rotYLocal?: number
  ) => void;
  addShutteredWindow: (
    lx: number,
    ly: number,
    lz: number,
    rotYLocal: number,
    shutterHex: string,
    withFlowerBox: boolean,
    scale?: number
  ) => void;
}

function createHouseHelper(
  buckets: VillageArchitectureBuckets,
  spec: AldeaDistinctHouseSpec
): HouseTransformHelper {
  const cosR = Math.cos(spec.rotY);
  const sinR = Math.sin(spec.rotY);
  const coloredBucket = buckets.coloredArch ?? buckets.wall;

  const push: HouseTransformHelper['push'] = (
    bucket,
    geo,
    lx,
    ly,
    lz,
    rotX = 0,
    rotYLocal = 0,
    rotZ = 0
  ) => {
    if (rotX !== 0) geo.rotateX(rotX);
    if (rotZ !== 0) geo.rotateZ(rotZ);
    if (rotYLocal !== 0) geo.rotateY(rotYLocal);
    if (spec.rotY !== 0) geo.rotateY(spec.rotY);
    const wx = spec.x + lx * cosR + lz * sinR;
    const wz = spec.z - lx * sinR + lz * cosR;
    geo.translate(wx, spec.y + ly, wz);
    bucket.push(geo);
  };

  const pushColored: HouseTransformHelper['pushColored'] = (
    geo,
    hex,
    lx,
    ly,
    lz,
    rotX = 0,
    rotYLocal = 0,
    rotZ = 0,
    shadeJitter = 0.024
  ) => {
    const painted = paintGeometry(geo, hex, shadeJitter);
    push(coloredBucket, painted, lx, ly, lz, rotX, rotYLocal, rotZ);
  };

  const pushPreColored: HouseTransformHelper['pushPreColored'] = (
    geo,
    lx,
    ly,
    lz,
    rotYLocal = 0
  ) => {
    push(coloredBucket, geo, lx, ly, lz, 0, rotYLocal, 0);
  };

  const addShutteredWindow: HouseTransformHelper['addShutteredWindow'] = (
    lx,
    ly,
    lz,
    rotYLocal,
    shutterHex,
    withFlowerBox,
    scale = 1
  ) => {
    const s = scale;
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.76 * s, 0.78 * s, 0.12),
      lx,
      ly,
      lz,
      0,
      rotYLocal
    );
    push(
      buckets.window,
      new THREE.BoxGeometry(0.6 * s, 0.62 * s, 0.15),
      lx,
      ly,
      lz,
      0,
      rotYLocal
    );
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.62 * s, 0.055 * s, 0.17),
      lx,
      ly,
      lz,
      0,
      rotYLocal
    );
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.055 * s, 0.64 * s, 0.17),
      lx,
      ly,
      lz,
      0,
      rotYLocal
    );
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.92 * s, 0.085 * s, 0.2),
      lx,
      ly + 0.42 * s,
      lz,
      0,
      rotYLocal
    );
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.92 * s, 0.095 * s, 0.2),
      lx,
      ly - 0.41 * s,
      lz,
      0,
      rotYLocal
    );

    const cosW = Math.cos(rotYLocal);
    const sinW = Math.sin(rotYLocal);
    for (const side of [-0.49 * s, 0.49 * s]) {
      pushColored(
        new THREE.BoxGeometry(0.21 * s, 0.74 * s, 0.08),
        shutterHex,
        lx + side * cosW,
        ly,
        lz - side * sinW,
        0,
        rotYLocal
      );
      push(
        buckets.timber,
        new THREE.BoxGeometry(0.23 * s, 0.055 * s, 0.1),
        lx + side * cosW,
        ly,
        lz - side * sinW,
        0,
        rotYLocal
      );
    }

    if (withFlowerBox) {
      const boxOffZ = 0.11 * cosW;
      const boxOffX = 0.11 * sinW;
      push(
        buckets.timber,
        new THREE.BoxGeometry(0.76 * s, 0.17 * s, 0.2),
        lx + boxOffX,
        ly - 0.52 * s,
        lz + boxOffZ,
        0,
        rotYLocal
      );
      push(
        buckets.foliage,
        new THREE.DodecahedronGeometry(0.13 * s, 0),
        lx + boxOffX - 0.16 * s * cosW,
        ly - 0.39 * s,
        lz + boxOffZ + 0.16 * s * sinW
      );
      push(
        buckets.pink,
        new THREE.OctahedronGeometry(0.11 * s, 0),
        lx + boxOffX + 0.04 * s * cosW,
        ly - 0.37 * s,
        lz + boxOffZ - 0.04 * s * sinW
      );
      push(
        buckets.yellow,
        new THREE.OctahedronGeometry(0.1 * s, 0),
        lx + boxOffX + 0.2 * s * cosW,
        ly - 0.39 * s,
        lz + boxOffZ - 0.2 * s * sinW
      );
    }
  };

  return { push, pushColored, pushPreColored, addShutteredWindow };
}

/**
 * 1. Casa Noroeste — Tall 2-Story Mountain House with Cantilevered Front Mirador Balcony,
 * sage lower stucco, timber-framed cream upper story, and mossy slate-teal pitched gable roof.
 */
function appendTwoStoryMiradorHouse(
  buckets: VillageArchitectureBuckets,
  spec: AldeaDistinctHouseSpec
): void {
  const { push, pushColored, pushPreColored, addShutteredWindow } = createHouseHelper(
    buckets,
    spec
  );
  const pal = spec.palette;
  const w = 2.95;
  const d = 2.55;
  const h1 = 1.85;
  const h2 = 1.68;
  const totalH = h1 + h2;

  // Stone foundation plinth + lower zócalo + compact front entry landing
  push(buckets.stone, new THREE.BoxGeometry(w + 0.32, 0.42, d + 0.32), 0, 0.14, 0);
  push(buckets.stone, new THREE.BoxGeometry(w + 0.38, 0.08, d + 0.38), 0, 0.35, 0);
  push(buckets.stone, new THREE.BoxGeometry(w + 0.08, 0.44, d + 0.08), 0, 0.56, 0);
  push(buckets.timber, new THREE.BoxGeometry(w + 0.13, 0.07, d + 0.13), 0, 0.8, 0);

  // Front stone entry steps (compact so footprint stays cleanly inside collider radius 2.15m)
  push(
    buckets.stone,
    new THREE.BoxGeometry(1.32, 0.24, 0.62),
    -0.52,
    0.12,
    d * 0.5 + 0.32
  );
  push(
    buckets.stone,
    new THREE.BoxGeometry(1.4, 0.11, 0.34),
    -0.52,
    0.04,
    d * 0.5 + 0.72
  );

  // Ground floor walls (soft sage-mint stucco)
  pushColored(new THREE.BoxGeometry(w, h1, d), pal.wall, 0, 0.34 + h1 * 0.5, 0);

  // Molded timber belt course & cantilevered upper floor deck
  const floor2Y = 0.34 + h1;
  push(
    buckets.timber,
    new THREE.BoxGeometry(w + 0.26, 0.16, d + 0.28),
    0,
    floor2Y + 0.04,
    0.04
  );

  // Second story walls (warm cream-ochre stucco + half-timber cedar bracing)
  const w2 = w + 0.14;
  const d2 = d + 0.12;
  pushColored(
    new THREE.BoxGeometry(w2, h2, d2),
    pal.wallUpper ?? '#f2e8d0',
    0,
    floor2Y + 0.1 + h2 * 0.5,
    0.02
  );

  // Vertical & corner timber pilasters on both stories + diagonal upper mountain braces
  for (const [cx, cz] of [
    [-w * 0.5, -d * 0.5],
    [w * 0.5, -d * 0.5],
    [-w * 0.5, d * 0.5],
    [w * 0.5, d * 0.5],
  ]) {
    push(buckets.timber, new THREE.BoxGeometry(0.15, h1, 0.15), cx, 0.34 + h1 * 0.5, cz);
  }
  for (const [cx, cz] of [
    [-w2 * 0.5, -d2 * 0.5 + 0.02],
    [w2 * 0.5, -d2 * 0.5 + 0.02],
    [-w2 * 0.5, d2 * 0.5 + 0.02],
    [w2 * 0.5, d2 * 0.5 + 0.02],
  ]) {
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.14, h2, 0.14),
      cx,
      floor2Y + 0.1 + h2 * 0.5,
      cz
    );
  }
  // Decorative half-timber cross-beams on side walls of upper floor
  for (const side of [-1, 1]) {
    const sx = side * (w2 * 0.5 + 0.01);
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.08, 0.1, d2 + 0.06),
      sx,
      floor2Y + 0.94,
      0.02
    );
    for (const dir of [-1, 1]) {
      push(
        buckets.timber,
        new THREE.BoxGeometry(0.08, 0.08, 1.05),
        sx,
        floor2Y + 0.56,
        dir * 0.62,
        dir * 0.72
      );
    }
  }

  // Cantilevered front Mirador balcony at y = floor2Y
  const balcDepth = 0.88;
  const balcZ = d2 * 0.5 + 0.02 + balcDepth * 0.5;
  push(
    buckets.timber,
    new THREE.BoxGeometry(w2 + 0.08, 0.12, balcDepth),
    0,
    floor2Y + 0.04,
    balcZ
  );
  // Heavy angled timber corbels supporting the cantilevered balcony from below
  for (const bx of [-w2 * 0.42, -0.38, 0.38, w2 * 0.42]) {
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.12, 0.12, 0.92),
      bx,
      floor2Y - 0.24,
      d2 * 0.5 + 0.26,
      0.66
    );
  }
  // Balcony corner posts rising to the overhanging roof eave + calado railing
  const balcFrontZ = d2 * 0.5 + 0.02 + balcDepth - 0.08;
  for (const px of [-w2 * 0.46, w2 * 0.46]) {
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.12, h2 + 0.04, 0.12),
      px,
      floor2Y + 0.1 + h2 * 0.5,
      balcFrontZ
    );
  }
  push(
    buckets.timber,
    new THREE.BoxGeometry(w2, 0.09, 0.1),
    0,
    floor2Y + 0.88,
    balcFrontZ
  );
  push(
    buckets.timber,
    new THREE.BoxGeometry(w2, 0.06, 0.08),
    0,
    floor2Y + 0.32,
    balcFrontZ
  );
  for (let i = 0; i < 9; i += 1) {
    const rx = -w2 * 0.42 + (i / 8) * w2 * 0.84;
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.055, 0.54, 0.055),
      rx,
      floor2Y + 0.59,
      balcFrontZ
    );
  }
  // Side balcony rails
  for (const side of [-1, 1]) {
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.08, 0.08, balcDepth),
      side * w2 * 0.46,
      floor2Y + 0.88,
      balcZ
    );
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.06, 0.52, 0.06),
      side * w2 * 0.46,
      floor2Y + 0.59,
      balcZ
    );
  }
  // Balcony front flower planter draped in pink & yellow blooms
  push(
    buckets.timber,
    new THREE.BoxGeometry(1.1, 0.18, 0.2),
    0,
    floor2Y + 0.96,
    balcFrontZ + 0.1
  );
  push(
    buckets.foliage,
    new THREE.DodecahedronGeometry(0.16, 0),
    -0.32,
    floor2Y + 1.1,
    balcFrontZ + 0.12
  );
  push(
    buckets.pink,
    new THREE.OctahedronGeometry(0.14, 0),
    0.0,
    floor2Y + 1.12,
    balcFrontZ + 0.14
  );
  push(
    buckets.yellow,
    new THREE.OctahedronGeometry(0.13, 0),
    0.34,
    floor2Y + 1.1,
    balcFrontZ + 0.12
  );

  // Steep mossy slate-teal pitched gable roof overhanging the front balcony
  const roofBaseY = 0.34 + totalH + 0.1;
  const roofH = 1.48;
  const gableGeo = createGableTrianglePrism(d2, roofH - 0.06, w2 - 0.04);
  pushColored(gableGeo, pal.wallUpper ?? '#f2e8d0', 0, roofBaseY, 0.02, 0, Math.PI * 0.5);

  const roofWidth = w2 + 0.72;
  const backSlopeLen = Math.hypot(d2 * 0.5 + 0.42, roofH + 0.14);
  const frontSlopeLen = backSlopeLen + balcDepth * 0.9;
  const slopeAngle = Math.atan2(roofH, d2 * 0.5 + 0.06);
  const roofMidY = roofBaseY + roofH * 0.5 - 0.02;

  pushColored(
    new THREE.BoxGeometry(roofWidth, 0.16, backSlopeLen),
    pal.roof,
    0,
    roofMidY,
    -(d2 * 0.25 + 0.1),
    -slopeAngle
  );
  pushColored(
    new THREE.BoxGeometry(roofWidth, 0.16, frontSlopeLen),
    pal.roof,
    0,
    roofMidY - balcDepth * 0.18,
    d2 * 0.25 + balcDepth * 0.36,
    slopeAngle * 0.88
  );
  // Slate ridge cap + decorative standing-seam ribs
  pushColored(
    new THREE.BoxGeometry(roofWidth + 0.12, 0.2, 0.24),
    pal.roofTrim,
    0,
    roofBaseY + roofH + 0.05,
    0.02
  );
  for (let i = 0; i < 6; i += 1) {
    const rx = -roofWidth * 0.44 + (i / 5) * roofWidth * 0.88;
    pushColored(
      new THREE.BoxGeometry(0.08, 0.08, backSlopeLen - 0.08),
      pal.roofTrim,
      rx,
      roofMidY + 0.085,
      -(d2 * 0.25 + 0.1),
      -slopeAngle
    );
    pushColored(
      new THREE.BoxGeometry(0.08, 0.08, frontSlopeLen - 0.08),
      pal.roofTrim,
      rx,
      roofMidY - balcDepth * 0.18 + 0.085,
      d2 * 0.25 + balcDepth * 0.36,
      slopeAngle * 0.88
    );
  }
  // Timber bargeboards
  for (const side of [-1, 1]) {
    const bx = side * (roofWidth * 0.5 - 0.03);
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.09, 0.18, backSlopeLen + 0.04),
      bx,
      roofMidY - 0.04,
      -(d2 * 0.25 + 0.1),
      -slopeAngle
    );
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.09, 0.18, frontSlopeLen + 0.04),
      bx,
      roofMidY - balcDepth * 0.18 - 0.04,
      d2 * 0.25 + balcDepth * 0.36,
      slopeAngle * 0.88
    );
  }

  // Tall stepped stone chimney rising cleanly from the back-left slope
  const chimX = -w2 * 0.32;
  const chimZ = -d2 * 0.22;
  push(
    buckets.stone,
    new THREE.BoxGeometry(0.48, 1.38, 0.48),
    chimX,
    roofBaseY + roofH * 0.65 + 0.22,
    chimZ
  );
  push(
    buckets.stone,
    new THREE.BoxGeometry(0.6, 0.12, 0.6),
    chimX,
    roofBaseY + roofH * 0.65 + 0.9,
    chimZ
  );
  pushColored(
    new THREE.BoxGeometry(0.66, 0.12, 0.66),
    pal.roofTrim,
    chimX,
    roofBaseY + roofH * 0.65 + 1.1,
    chimZ
  );

  // Ground-floor wooden entry door (offset left) + porch bracket lantern
  const doorX = -0.52;
  push(
    buckets.timber,
    new THREE.BoxGeometry(0.96, 1.56, 0.12),
    doorX,
    0.34 + 0.78,
    d * 0.5 + 0.02
  );
  pushColored(
    new THREE.BoxGeometry(0.76, 1.38, 0.15),
    pal.shutter,
    doorX,
    0.34 + 0.72,
    d * 0.5 + 0.04
  );
  push(
    buckets.gold,
    new THREE.BoxGeometry(0.08, 0.1, 0.1),
    doorX + 0.25,
    0.34 + 0.74,
    d * 0.5 + 0.12
  );
  push(
    buckets.gold,
    new THREE.BoxGeometry(0.15, 0.22, 0.15),
    doorX + 0.64,
    0.34 + 1.32,
    d * 0.5 + 0.18
  );

  // Ground-floor right window + upper balcony glazed French double-door + side windows
  addShutteredWindow(0.66, 0.34 + 1.06, d * 0.5 + 0.02, 0, pal.shutter, true, 0.92);
  // Upper balcony double glazed doors
  push(
    buckets.timber,
    new THREE.BoxGeometry(1.16, 1.36, 0.12),
    0,
    floor2Y + 0.78,
    d2 * 0.5 + 0.04
  );
  push(
    buckets.window,
    new THREE.BoxGeometry(0.96, 1.18, 0.15),
    0,
    floor2Y + 0.78,
    d2 * 0.5 + 0.05
  );
  push(
    buckets.timber,
    new THREE.BoxGeometry(0.07, 1.2, 0.18),
    0,
    floor2Y + 0.78,
    d2 * 0.5 + 0.06
  );
  // Upper & lower side windows
  addShutteredWindow(
    -w * 0.5 - 0.02,
    0.34 + 1.06,
    0,
    Math.PI * 0.5,
    pal.shutter,
    false,
    0.85
  );
  addShutteredWindow(
    w * 0.5 + 0.02,
    0.34 + 1.06,
    0,
    Math.PI * 0.5,
    pal.shutter,
    false,
    0.85
  );
  addShutteredWindow(
    -w2 * 0.5 - 0.02,
    floor2Y + 0.94,
    0.02,
    Math.PI * 0.5,
    pal.shutter,
    false,
    0.82
  );
  addShutteredWindow(
    w2 * 0.5 + 0.02,
    floor2Y + 0.94,
    0.02,
    Math.PI * 0.5,
    pal.shutter,
    false,
    0.82
  );

  // Cozy Block 2 Architectural Details: Gable half-timber framing, upper wall timber frame,
  // striped red-and-cream window awning, and village swallowtail Δ banner
  for (const side of [-1, 1] as const) {
    pushPreColored(
      buildCozyGableHalfTimberGeometry(d2, roofH - 0.12),
      side * (w2 * 0.5 + 0.03),
      roofBaseY,
      0.02,
      side * Math.PI * 0.5
    );
    pushPreColored(
      buildCozyWallTimberFrameGeometry(d2 - 0.12, 1.56),
      side * (w2 * 0.5 + 0.03),
      floor2Y + 0.06,
      0.02,
      side * Math.PI * 0.5
    );
  }
  pushPreColored(
    buildCozyStripedAwningGeometry({
      width: 1.24,
      projection: 0.56,
      drop: 0.3,
      stripeCount: 5,
    }),
    0.66,
    0.34 + 1.56,
    d * 0.5 + 0.04,
    0
  );
  pushPreColored(
    buildCozySwallowtailBannerGeometry({ scale: 0.82, clothHex: '#4e7e54' }),
    -w * 0.5 + 0.08,
    floor2Y + 0.28,
    d * 0.5 + 0.06,
    0
  );
}

/**
 * 2. Casa Este — Artisan Workshop with Striped Canvas Lean-To Awning (Taller con Toldo),
 * honey-ochre plaster, deep burgundy-terracotta roof, cobalt shutters, pottery workbench,
 * firewood rack, rain barrel & hanging wooden sign.
 */
function appendArtisanWorkshopHouse(
  buckets: VillageArchitectureBuckets,
  spec: AldeaDistinctHouseSpec
): void {
  const { push, pushColored, addShutteredWindow } = createHouseHelper(buckets, spec);
  const pal = spec.palette;
  const w = 3.15;
  const d = 2.4;
  const h = 2.22;
  const awningDepth = 1.18;

  // Stone foundation plinth & masonry zócalo + front stone work deck
  push(buckets.stone, new THREE.BoxGeometry(w + 0.3, 0.42, d + 0.3), 0, 0.14, 0);
  push(buckets.stone, new THREE.BoxGeometry(w + 0.36, 0.08, d + 0.36), 0, 0.35, 0);
  push(buckets.stone, new THREE.BoxGeometry(w + 0.08, 0.46, d + 0.08), 0, 0.58, 0);
  push(buckets.timber, new THREE.BoxGeometry(w + 0.12, 0.07, d + 0.12), 0, 0.82, 0);
  push(
    buckets.stone,
    new THREE.BoxGeometry(w + 0.24, 0.24, awningDepth),
    0,
    0.1,
    d * 0.5 + awningDepth * 0.5
  );

  // Main warm honey-ochre plaster walls + taller asymmetric workshop gable
  pushColored(new THREE.BoxGeometry(w, h, d), pal.wall, 0, 0.34 + h * 0.5, 0);
  const roofH = 1.32;
  const gableGeo = createGableTrianglePrism(d, roofH - 0.06, w - 0.04);
  pushColored(gableGeo, pal.wall, 0, 0.34 + h, 0, 0, Math.PI * 0.5);

  // Corner timber posts & horizontal eave tie
  for (const [cx, cz] of [
    [-w * 0.5, -d * 0.5],
    [w * 0.5, -d * 0.5],
    [-w * 0.5, d * 0.5],
    [w * 0.5, d * 0.5],
  ]) {
    push(buckets.timber, new THREE.BoxGeometry(0.15, h, 0.15), cx, 0.34 + h * 0.5, cz);
  }

  // Main deep burgundy-terracotta pitched roof + small center skylight dormer box
  const roofW = w + 0.72;
  const slopeLen = Math.hypot(d * 0.5 + 0.44, roofH + 0.14);
  const slopeAngle = Math.atan2(roofH, d * 0.5);
  const roofMidY = 0.34 + h + roofH * 0.5 - 0.02;

  pushColored(
    new THREE.BoxGeometry(roofW, 0.16, slopeLen),
    pal.roof,
    0,
    roofMidY,
    -(d * 0.25 + 0.1),
    -slopeAngle
  );
  pushColored(
    new THREE.BoxGeometry(roofW, 0.16, slopeLen),
    pal.roof,
    0,
    roofMidY,
    d * 0.25 + 0.1,
    slopeAngle
  );
  pushColored(
    new THREE.BoxGeometry(roofW + 0.12, 0.2, 0.24),
    pal.roofTrim,
    0,
    0.34 + h + roofH + 0.05,
    0
  );
  for (let i = 0; i < 6; i += 1) {
    const rx = -roofW * 0.44 + (i / 5) * roofW * 0.88;
    pushColored(
      new THREE.BoxGeometry(0.08, 0.08, slopeLen - 0.08),
      pal.roofTrim,
      rx,
      roofMidY + 0.085,
      -(d * 0.25 + 0.1),
      -slopeAngle
    );
    pushColored(
      new THREE.BoxGeometry(0.08, 0.08, slopeLen - 0.08),
      pal.roofTrim,
      rx,
      roofMidY + 0.085,
      d * 0.25 + 0.1,
      slopeAngle
    );
  }
  // Small front roof dormer window letting light into the artisan loft
  pushColored(
    new THREE.BoxGeometry(0.92, 0.62, 0.64),
    pal.wall,
    0.45,
    0.34 + h + 0.42,
    d * 0.28
  );
  push(
    buckets.window,
    new THREE.BoxGeometry(0.56, 0.38, 0.12),
    0.45,
    0.34 + h + 0.42,
    d * 0.28 + 0.32
  );
  pushColored(
    new THREE.BoxGeometry(1.06, 0.12, 0.78),
    pal.roofTrim,
    0.45,
    0.34 + h + 0.76,
    d * 0.28,
    0.22
  );

  // Signature striped canvas lean-to awning (toldo) extending across the front workshop facade!
  const stripeCount = 7;
  const awningW = w + 0.26;
  const stripeW = awningW / stripeCount;
  const awningMidY = 0.34 + h - 0.26;
  const awningMidZ = d * 0.5 + awningDepth * 0.54;
  for (let s = 0; s < stripeCount; s += 1) {
    const sx = -awningW * 0.5 + (s + 0.5) * stripeW;
    const stripeHex =
      s % 2 === 0 ? (pal.accentB ?? '#cc523b') : (pal.accentA ?? '#f6ebd7');
    pushColored(
      new THREE.BoxGeometry(stripeW - 0.015, 0.08, awningDepth + 0.22),
      stripeHex,
      sx,
      awningMidY,
      awningMidZ,
      0.34,
      0,
      0,
      0.015
    );
    // Scalloped front valance flap hanging down from the awning edge
    pushColored(
      new THREE.BoxGeometry(stripeW - 0.025, 0.22, 0.06),
      stripeHex,
      sx,
      awningMidY - 0.29,
      d * 0.5 + awningDepth + 0.08,
      0,
      0,
      0,
      0.015
    );
  }

  // Timber awning support posts & front beam
  const postZ = d * 0.5 + awningDepth - 0.06;
  const postH = h - 0.62;
  for (const px of [-w * 0.46, 0.1, w * 0.46]) {
    push(buckets.stone, new THREE.BoxGeometry(0.22, 0.26, 0.22), px, 0.22 + 0.13, postZ);
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.13, postH, 0.13),
      px,
      0.22 + postH * 0.5,
      postZ
    );
  }
  push(
    buckets.timber,
    new THREE.BoxGeometry(w + 0.14, 0.11, 0.13),
    0,
    0.22 + postH,
    postZ
  );

  // Hanging artisan guild sign & golden lantern extending from the right front post
  push(
    buckets.timber,
    new THREE.BoxGeometry(0.58, 0.07, 0.07),
    w * 0.46 + 0.3,
    0.22 + postH - 0.12,
    postZ
  );
  pushColored(
    new THREE.BoxGeometry(0.46, 0.34, 0.06),
    pal.shutter,
    w * 0.46 + 0.34,
    0.22 + postH - 0.38,
    postZ
  );
  push(
    buckets.gold,
    new THREE.BoxGeometry(0.16, 0.22, 0.16),
    w * 0.46 - 0.24,
    0.22 + postH - 0.24,
    postZ + 0.12
  );

  // Wide wooden workshop doorway (left-center) with cobalt-teal double leaves
  const doorX = -0.64;
  push(
    buckets.timber,
    new THREE.BoxGeometry(1.16, 1.76, 0.12),
    doorX,
    0.34 + 0.88,
    d * 0.5 + 0.02
  );
  pushColored(
    new THREE.BoxGeometry(0.96, 1.58, 0.15),
    pal.shutter,
    doorX,
    0.34 + 0.82,
    d * 0.5 + 0.04
  );
  push(
    buckets.timber,
    new THREE.BoxGeometry(0.07, 1.56, 0.18),
    doorX,
    0.34 + 0.82,
    d * 0.5 + 0.06
  );
  push(
    buckets.gold,
    new THREE.BoxGeometry(0.08, 0.1, 0.1),
    doorX + 0.14,
    0.34 + 0.82,
    d * 0.5 + 0.11
  );

  // Outdoor artisan workbench under right side of awning + 3 sculpted pottery jars
  const benchX = 0.78;
  const benchZ = d * 0.5 + 0.56;
  push(buckets.timber, new THREE.BoxGeometry(1.18, 0.09, 0.52), benchX, 0.92, benchZ);
  for (const [lx, lz] of [
    [-0.48, -0.18],
    [0.48, -0.18],
    [-0.48, 0.18],
    [0.48, 0.18],
  ]) {
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.09, 0.68, 0.09),
      benchX + lx,
      0.56,
      benchZ + lz
    );
  }
  pushColored(
    new THREE.CylinderGeometry(0.11, 0.15, 0.28, 6),
    '#c45e3c',
    benchX - 0.34,
    1.1,
    benchZ
  );
  pushColored(
    new THREE.CylinderGeometry(0.14, 0.1, 0.22, 6),
    pal.shutter,
    benchX + 0.04,
    1.07,
    benchZ + 0.04
  );
  pushColored(
    new THREE.CylinderGeometry(0.09, 0.13, 0.32, 6),
    '#d98c45',
    benchX + 0.36,
    1.12,
    benchZ - 0.04
  );

  // Rain barrel at left wall + neatly stacked firewood rack at right wall
  push(
    buckets.timber,
    new THREE.CylinderGeometry(0.24, 0.22, 0.66, 8),
    -w * 0.5 - 0.28,
    0.55,
    0.42
  );
  push(
    buckets.gold,
    new THREE.CylinderGeometry(0.255, 0.255, 0.05, 8),
    -w * 0.5 - 0.28,
    0.42,
    0.42
  );
  push(
    buckets.gold,
    new THREE.CylinderGeometry(0.255, 0.255, 0.05, 8),
    -w * 0.5 - 0.28,
    0.7,
    0.42
  );

  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      push(
        buckets.timber,
        new THREE.CylinderGeometry(0.07, 0.07, 0.46, 5),
        w * 0.5 + 0.24,
        0.42 + row * 0.14,
        -0.48 + col * 0.22,
        0,
        0,
        Math.PI * 0.5
      );
    }
  }

  // Front workshop window (above workbench) + side windows + stone chimney
  addShutteredWindow(0.76, 0.34 + 1.24, d * 0.5 + 0.02, 0, pal.shutter, false, 0.94);
  addShutteredWindow(
    -w * 0.5 - 0.02,
    0.34 + 1.18,
    -0.22,
    Math.PI * 0.5,
    pal.shutter,
    false,
    0.88
  );
  addShutteredWindow(
    w * 0.5 + 0.02,
    0.34 + 1.18,
    0.18,
    Math.PI * 0.5,
    pal.shutter,
    false,
    0.88
  );

  push(
    buckets.stone,
    new THREE.BoxGeometry(0.46, 1.15, 0.46),
    -w * 0.3,
    0.34 + h + roofH * 0.68,
    -d * 0.2
  );
  push(
    buckets.stone,
    new THREE.BoxGeometry(0.58, 0.12, 0.58),
    -w * 0.3,
    0.34 + h + roofH * 0.68 + 0.58,
    -d * 0.2
  );

  // Cozy Block 2 Architectural Details: Gable half-timber struts, striped side window awning,
  // terracotta swallowtail Δ guild banner, and rustic wooden flower planter
  const { pushPreColored: pushWorkshopCozy } = createHouseHelper(buckets, spec);
  for (const side of [-1, 1] as const) {
    pushWorkshopCozy(
      buildCozyGableHalfTimberGeometry(d, roofH - 0.12),
      side * (w * 0.5 + 0.03),
      0.34 + h,
      0,
      side * Math.PI * 0.5
    );
  }
  pushWorkshopCozy(
    buildCozyStripedAwningGeometry({
      width: 1.16,
      projection: 0.52,
      drop: 0.28,
      stripeCount: 5,
    }),
    w * 0.5 + 0.04,
    0.34 + 1.68,
    0.18,
    Math.PI * 0.5
  );
  pushWorkshopCozy(
    buildCozySwallowtailBannerGeometry({ scale: 0.84, clothHex: '#c9523e' }),
    -w * 0.46,
    0.22 + postH - 0.08,
    postZ + 0.06,
    0
  );
  pushWorkshopCozy(
    buildCozyFlowerPlanterGeometry(521),
    0.78,
    0.22,
    d * 0.5 + awningDepth + 0.16,
    0
  );
}

/**
 * 3. Casa Noreste — Hip-Roof Garden Bungalow with Flowering Trellis Pergola (Cabaña Jardín),
 * pastel sky-blue stucco, 4-sided cedar-chestnut hip roof with cupola finial, protruding bay
 * window, mustard shutters, and a flower-draped timber pergola over the front entry.
 */
function appendGardenPergolaHouse(
  buckets: VillageArchitectureBuckets,
  spec: AldeaDistinctHouseSpec
): void {
  const { push, pushColored, addShutteredWindow } = createHouseHelper(buckets, spec);
  const pal = spec.palette;
  const w = 2.95;
  const d = 2.45;
  const h = 2.08;
  const pergolaDepth = 1.12;

  // Stone foundation plinth + curved/stepped front garden flagstone terrace
  push(buckets.stone, new THREE.BoxGeometry(w + 0.28, 0.38, d + 0.28), 0, 0.13, 0);
  push(buckets.stone, new THREE.BoxGeometry(w + 0.34, 0.07, d + 0.34), 0, 0.32, 0);
  push(buckets.stone, new THREE.BoxGeometry(w + 0.06, 0.38, d + 0.06), 0, 0.5, 0);
  push(
    buckets.stone,
    new THREE.BoxGeometry(w * 0.84, 0.2, pergolaDepth),
    0,
    0.08,
    d * 0.5 + pergolaDepth * 0.5
  );

  // Soft pastel sky-blue bungalow walls + warm white corner quoins/pilasters
  pushColored(new THREE.BoxGeometry(w, h, d), pal.wall, 0, 0.32 + h * 0.5, 0);
  const cornerTrim = pal.wallUpper ?? '#f5f0e4';
  for (const [cx, cz] of [
    [-w * 0.5, -d * 0.5],
    [w * 0.5, -d * 0.5],
    [-w * 0.5, d * 0.5],
    [w * 0.5, d * 0.5],
  ]) {
    pushColored(
      new THREE.BoxGeometry(0.18, h + 0.02, 0.18),
      cornerTrim,
      cx,
      0.32 + h * 0.5,
      cz,
      0,
      0,
      0,
      0.01
    );
  }
  pushColored(
    new THREE.BoxGeometry(w + 0.16, 0.12, d + 0.16),
    cornerTrim,
    0,
    0.32 + h - 0.02,
    0,
    0,
    0,
    0,
    0.01
  );

  // 4-Sided Pyramidal Hip Roof (Techo a cuatro aguas) in warm cedar-chestnut!
  const roofBaseY = 0.32 + h + 0.02;
  const roofH = 1.38;
  const hipGeo = createHipRoofGeometry(w + 0.82, d + 0.78, 0.92, roofH);
  pushColored(hipGeo, pal.roof, 0, roofBaseY, 0, 0, 0, 0, 0.03);
  // Crisp hip ridge cap + wooden rooftop cupola finial (zero gable triangles!)
  pushColored(
    new THREE.BoxGeometry(1.04, 0.16, 0.22),
    pal.roofTrim,
    0,
    roofBaseY + roofH + 0.04,
    0
  );
  push(
    buckets.timber,
    new THREE.CylinderGeometry(0.12, 0.18, 0.32, 6),
    0,
    roofBaseY + roofH + 0.24,
    0
  );
  push(
    buckets.gold,
    new THREE.OctahedronGeometry(0.14, 0),
    0,
    roofBaseY + roofH + 0.46,
    0
  );

  // Exposed wooden eave soffit brackets around all 4 sides
  for (let i = -2; i <= 2; i += 1) {
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.08, 0.09, 0.28),
      i * 0.62,
      roofBaseY - 0.06,
      d * 0.5 + 0.18
    );
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.08, 0.09, 0.28),
      i * 0.62,
      roofBaseY - 0.06,
      -(d * 0.5 + 0.18)
    );
  }

  // Signature Front Open Timber Pergola Arbor draped in climbing pink & yellow flowers
  const pergW = w * 0.78;
  const pergZ = d * 0.5 + pergolaDepth - 0.1;
  const pergH = 1.92;
  for (const px of [-pergW * 0.5, pergW * 0.5]) {
    push(buckets.stone, new THREE.BoxGeometry(0.24, 0.28, 0.24), px, 0.22, pergZ);
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.13, pergH, 0.13),
      px,
      0.22 + pergH * 0.5,
      pergZ
    );
    // Side lattice trellis bars for vines
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.06, 0.06, pergolaDepth - 0.12),
      px,
      0.95,
      d * 0.5 + pergolaDepth * 0.5
    );
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.06, 0.06, pergolaDepth - 0.12),
      px,
      1.48,
      d * 0.5 + pergolaDepth * 0.5
    );
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.11, 0.12, pergolaDepth + 0.22),
      px,
      0.22 + pergH,
      d * 0.5 + pergolaDepth * 0.52
    );
  }
  // Overhead pergola cross-slats
  for (let s = 0; s < 5; s += 1) {
    const sz = d * 0.5 + 0.18 + (s / 4) * (pergolaDepth - 0.12);
    push(
      buckets.timber,
      new THREE.BoxGeometry(pergW + 0.44, 0.08, 0.09),
      0,
      0.22 + pergH + 0.09,
      sz
    );
  }
  // Lush flowering vine canopy draping over the pergola rafters & posts
  const pergolaVines: readonly [
    number,
    number,
    number,
    number,
    'foliage' | 'pink' | 'yellow',
  ][] = [
    [-pergW * 0.48, 1.65, pergZ + 0.06, 0.26, 'foliage'],
    [-pergW * 0.42, 2.24, pergZ - 0.12, 0.34, 'foliage'],
    [-pergW * 0.15, 2.34, pergZ - 0.22, 0.3, 'pink'],
    [0.24, 2.32, pergZ - 0.18, 0.32, 'foliage'],
    [pergW * 0.44, 2.26, pergZ - 0.08, 0.28, 'yellow'],
    [pergW * 0.48, 1.56, pergZ + 0.06, 0.24, 'foliage'],
    [-pergW * 0.36, 2.36, pergZ + 0.04, 0.22, 'yellow'],
    [pergW * 0.28, 2.38, pergZ + 0.04, 0.22, 'pink'],
  ];
  for (const [vx, vy, vz, vr, kind] of pergolaVines) {
    const b =
      kind === 'foliage'
        ? buckets.foliage
        : kind === 'pink'
          ? buckets.pink
          : buckets.yellow;
    push(b, new THREE.IcosahedronGeometry(vr, 0), vx, vy, vz);
  }

  // Protruding Bay Window on the right side wall with mini cedar hip-hood
  const bayX = w * 0.5 + 0.22;
  pushColored(new THREE.BoxGeometry(0.42, 1.05, 1.18), pal.wall, bayX, 0.32 + 1.08, 0);
  push(
    buckets.window,
    new THREE.BoxGeometry(0.12, 0.72, 0.86),
    bayX + 0.19,
    0.32 + 1.12,
    0
  );
  push(
    buckets.timber,
    new THREE.BoxGeometry(0.14, 0.06, 0.88),
    bayX + 0.2,
    0.32 + 1.12,
    0
  );
  pushColored(
    new THREE.BoxGeometry(0.56, 0.16, 1.34),
    pal.roof,
    bayX + 0.02,
    0.32 + 1.66,
    0,
    0,
    0,
    -0.26
  );

  // Turquoise-teal accented front door + mustard-shuttered windows + rounded stone planters
  push(
    buckets.timber,
    new THREE.BoxGeometry(1.02, 1.68, 0.12),
    0,
    0.32 + 0.84,
    d * 0.5 + 0.02
  );
  pushColored(
    new THREE.BoxGeometry(0.82, 1.5, 0.15),
    pal.accentA ?? '#4b8a8b',
    0,
    0.32 + 0.78,
    d * 0.5 + 0.04
  );
  push(
    buckets.window,
    new THREE.BoxGeometry(0.38, 0.34, 0.18),
    0,
    0.32 + 1.18,
    d * 0.5 + 0.05
  );
  push(
    buckets.gold,
    new THREE.BoxGeometry(0.08, 0.09, 0.09),
    0.26,
    0.32 + 0.78,
    d * 0.5 + 0.11
  );
  push(
    buckets.gold,
    new THREE.BoxGeometry(0.14, 0.2, 0.14),
    0.58,
    0.32 + 1.46,
    d * 0.5 + 0.16
  );

  addShutteredWindow(-w * 0.33, 0.32 + 1.14, d * 0.5 + 0.02, 0, pal.shutter, true, 0.78);
  addShutteredWindow(w * 0.33, 0.32 + 1.14, d * 0.5 + 0.02, 0, pal.shutter, true, 0.78);
  addShutteredWindow(
    -w * 0.5 - 0.02,
    0.32 + 1.14,
    0,
    Math.PI * 0.5,
    pal.shutter,
    true,
    0.86
  );

  // Rounded stone garden beds flanking the pergola front posts
  for (const sx of [-pergW * 0.58, pergW * 0.58]) {
    push(
      buckets.stone,
      new THREE.CylinderGeometry(0.32, 0.36, 0.24, 7),
      sx,
      0.16,
      pergZ + 0.22
    );
    push(
      buckets.foliage,
      new THREE.DodecahedronGeometry(0.24, 0),
      sx,
      0.38,
      pergZ + 0.22
    );
    push(
      sx < 0 ? buckets.pink : buckets.yellow,
      new THREE.OctahedronGeometry(0.14, 0),
      sx,
      0.54,
      pergZ + 0.22
    );
  }

  // Cozy Block 2 Architectural Details: Half-timber rear/flank wall frame & striped window awning
  const { pushPreColored: pushPergolaCozy } = createHouseHelper(buckets, spec);
  pushPergolaCozy(
    buildCozyWallTimberFrameGeometry(w - 0.24, h - 0.22),
    0,
    0.44,
    -d * 0.5 - 0.03,
    Math.PI
  );
  pushPergolaCozy(
    buildCozyStripedAwningGeometry({
      width: 1.14,
      projection: 0.5,
      drop: 0.28,
      stripeCount: 5,
    }),
    -w * 0.5 - 0.04,
    0.32 + 1.62,
    0,
    -Math.PI * 0.5
  );
}

/**
 * 4. Casa Sur — L-Shaped Courtyard Cottage (Casa en L con Patio Esquinero),
 * warm sandstone plaster, intersecting rust-sienna cross-gable roofs, olive-moss shutters,
 * sheltered corner veranda with timber post, wooden bench & glazed ceramic pots.
 */
function appendLShapedCourtyardHouse(
  buckets: VillageArchitectureBuckets,
  spec: AldeaDistinctHouseSpec
): void {
  const { push, pushColored, addShutteredWindow } = createHouseHelper(buckets, spec);
  const pal = spec.palette;
  const h = 2.12;
  const roofH = 1.18;

  // Two intersecting wings forming a crisp L-plan:
  // Main back wing: x in [-1.62, +1.62] (w=3.24), z in [-1.42, +0.26] (d=1.68, center z=-0.58)
  // Left forward wing: x in [-1.62, -0.08] (w=1.54, cx=-0.85), z in [+0.26, +1.56] (d=1.30, cz=+0.91)
  // Sheltered corner courtyard patio: x in [-0.08, +1.62], z in [+0.26, +1.56]
  const mainW = 3.24;
  const mainD = 1.68;
  const mainCz = -0.58;
  const wingW = 1.54;
  const wingD = 1.38;
  const wingCx = -0.85;
  const wingCz = 0.88;

  // Continuous L-shaped stone foundation plinth + zócalo + sheltered corner patio deck
  push(
    buckets.stone,
    new THREE.BoxGeometry(mainW + 0.28, 0.4, mainD + 0.28),
    0,
    0.14,
    mainCz
  );
  push(
    buckets.stone,
    new THREE.BoxGeometry(wingW + 0.28, 0.4, wingD + 0.28),
    wingCx,
    0.14,
    wingCz
  );
  push(
    buckets.stone,
    new THREE.BoxGeometry(mainW + 0.06, 0.42, mainD + 0.06),
    0,
    0.52,
    mainCz
  );
  push(
    buckets.stone,
    new THREE.BoxGeometry(wingW + 0.06, 0.42, wingD + 0.06),
    wingCx,
    0.52,
    wingCz
  );
  // Corner courtyard stone floor deck
  push(buckets.stone, new THREE.BoxGeometry(1.72, 0.26, 1.36), 0.76, 0.1, 0.88);
  push(buckets.stone, new THREE.BoxGeometry(1.16, 0.12, 0.34), 0.78, 0.04, 1.68);

  // Warm sandstone plaster walls for both wings
  pushColored(
    new THREE.BoxGeometry(mainW, h, mainD),
    pal.wall,
    0,
    0.34 + h * 0.5,
    mainCz
  );
  pushColored(
    new THREE.BoxGeometry(wingW, h, wingD),
    pal.wall,
    wingCx,
    0.34 + h * 0.5,
    wingCz
  );

  // Timber corner pilasters
  for (const [cx, cz] of [
    [-mainW * 0.5, mainCz - mainD * 0.5],
    [mainW * 0.5, mainCz - mainD * 0.5],
    [mainW * 0.5, mainCz + mainD * 0.5],
    [-mainW * 0.5, wingCz + wingD * 0.5],
    [wingCx + wingW * 0.5, wingCz + wingD * 0.5],
  ]) {
    push(buckets.timber, new THREE.BoxGeometry(0.14, h, 0.14), cx, 0.34 + h * 0.5, cz);
  }

  // Main wing east-west gable roof
  const mainGable = createGableTrianglePrism(mainD, roofH - 0.06, mainW - 0.04);
  pushColored(mainGable, pal.wall, 0, 0.34 + h, mainCz, 0, Math.PI * 0.5);
  const mainRoofW = mainW + 0.66;
  const mainSlopeLen = Math.hypot(mainD * 0.5 + 0.38, roofH + 0.12);
  const mainSlopeAng = Math.atan2(roofH, mainD * 0.5);
  const roofMidY = 0.34 + h + roofH * 0.5 - 0.02;

  pushColored(
    new THREE.BoxGeometry(mainRoofW, 0.15, mainSlopeLen),
    pal.roof,
    0,
    roofMidY,
    mainCz - (mainD * 0.25 + 0.08),
    -mainSlopeAng
  );
  pushColored(
    new THREE.BoxGeometry(mainRoofW, 0.15, mainSlopeLen),
    pal.roof,
    0,
    roofMidY,
    mainCz + (mainD * 0.25 + 0.08),
    mainSlopeAng
  );
  pushColored(
    new THREE.BoxGeometry(mainRoofW + 0.1, 0.19, 0.22),
    pal.roofTrim,
    0,
    0.34 + h + roofH + 0.04,
    mainCz
  );

  // Perpendicular left-wing north-south cross-gable roof intersecting cleanly into the main roof
  const wingGable = createGableTrianglePrism(wingW, roofH - 0.1, wingD + 0.45);
  pushColored(wingGable, pal.wall, wingCx, 0.34 + h, wingCz - 0.18);
  const wingRoofD = wingD + 0.95;
  const wingSlopeLen = Math.hypot(wingW * 0.5 + 0.36, roofH + 0.1);
  const wingSlopeAng = Math.atan2(roofH - 0.06, wingW * 0.5);
  const wingMidY = 0.34 + h + (roofH - 0.06) * 0.5 - 0.02;

  pushColored(
    new THREE.BoxGeometry(wingSlopeLen, 0.15, wingRoofD),
    pal.roof,
    wingCx - (wingW * 0.25 + 0.08),
    wingMidY,
    wingCz - 0.14,
    0,
    0,
    wingSlopeAng
  );
  pushColored(
    new THREE.BoxGeometry(wingSlopeLen, 0.15, wingRoofD),
    pal.roof,
    wingCx + (wingW * 0.25 + 0.08),
    wingMidY,
    wingCz - 0.14,
    0,
    0,
    -wingSlopeAng
  );
  pushColored(
    new THREE.BoxGeometry(0.22, 0.19, wingRoofD + 0.1),
    pal.roofTrim,
    wingCx,
    0.34 + h + roofH - 0.02,
    wingCz - 0.14
  );

  // Sheltered corner veranda lean-to roof covering the right-front L-patio
  const patioRoofW = 1.88;
  const patioRoofD = 1.54;
  pushColored(
    new THREE.BoxGeometry(patioRoofW, 0.12, patioRoofD),
    pal.roof,
    0.78,
    0.34 + h - 0.18,
    0.92,
    0.26
  );
  // Corner courtyard timber post, braces & low calado railing
  const cornerX = 1.52;
  const cornerZ = 1.44;
  const postH = h - 0.42;
  push(
    buckets.stone,
    new THREE.BoxGeometry(0.24, 0.3, 0.24),
    cornerX,
    0.24 + 0.15,
    cornerZ
  );
  push(
    buckets.timber,
    new THREE.BoxGeometry(0.14, postH, 0.14),
    cornerX,
    0.24 + postH * 0.5,
    cornerZ
  );
  push(
    buckets.timber,
    new THREE.BoxGeometry(1.66, 0.12, 0.12),
    0.72,
    0.24 + postH,
    cornerZ
  );
  push(
    buckets.timber,
    new THREE.BoxGeometry(0.12, 0.12, 1.24),
    cornerX,
    0.24 + postH,
    0.86
  );
  // Diagonal corner braces
  push(
    buckets.timber,
    new THREE.BoxGeometry(0.36, 0.08, 0.09),
    cornerX - 0.2,
    0.24 + postH - 0.2,
    cornerZ,
    0,
    0,
    -0.72
  );
  push(
    buckets.timber,
    new THREE.BoxGeometry(0.09, 0.08, 0.36),
    cornerX,
    0.24 + postH - 0.2,
    cornerZ - 0.2,
    0.72
  );
  // Right-side patio balustrade
  push(
    buckets.timber,
    new THREE.BoxGeometry(0.09, 0.08, 1.1),
    cornerX,
    0.24 + 0.74,
    0.86
  );
  for (const bz of [0.54, 0.86, 1.18]) {
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.055, 0.48, 0.055),
      cornerX,
      0.24 + 0.5,
      bz
    );
  }

  // Front entry door tucked warmly into the main wing facing the corner courtyard + hanging lantern
  push(
    buckets.timber,
    new THREE.BoxGeometry(1.0, 1.72, 0.12),
    0.76,
    0.34 + 0.86,
    mainCz + mainD * 0.5 + 0.02
  );
  pushColored(
    new THREE.BoxGeometry(0.8, 1.54, 0.15),
    pal.shutter,
    0.76,
    0.34 + 0.8,
    mainCz + mainD * 0.5 + 0.04
  );
  push(
    buckets.gold,
    new THREE.BoxGeometry(0.08, 0.1, 0.09),
    1.02,
    0.34 + 0.8,
    mainCz + mainD * 0.5 + 0.11
  );
  push(
    buckets.gold,
    new THREE.BoxGeometry(0.16, 0.24, 0.16),
    cornerX - 0.24,
    0.24 + postH - 0.28,
    cornerZ - 0.16
  );

  // Cozy courtyard wooden bench tucked against the wing inner wall + glazed pottery planters
  push(buckets.timber, new THREE.BoxGeometry(0.38, 0.08, 0.92), 0.14, 0.58, 0.86);
  push(buckets.timber, new THREE.BoxGeometry(0.07, 0.24, 0.92), -0.02, 0.8, 0.86);
  for (const bz of [0.52, 1.2]) {
    push(buckets.timber, new THREE.BoxGeometry(0.34, 0.32, 0.08), 0.14, 0.4, bz);
  }
  pushColored(
    new THREE.CylinderGeometry(0.16, 0.12, 0.26, 6),
    pal.accentA ?? '#4c7ea3',
    1.32,
    0.36,
    0.54
  );
  push(buckets.foliage, new THREE.DodecahedronGeometry(0.2, 0), 1.32, 0.58, 0.54);
  pushColored(
    new THREE.CylinderGeometry(0.14, 0.1, 0.22, 6),
    pal.accentB ?? '#c96844',
    -0.08,
    0.34,
    1.58
  );
  push(buckets.yellow, new THREE.OctahedronGeometry(0.13, 0), -0.08, 0.52, 1.58);

  // Olive-shuttered windows on the forward gable wing & outer flanks + compact stone chimney
  addShutteredWindow(
    wingCx,
    0.34 + 1.14,
    wingCz + wingD * 0.5 + 0.02,
    0,
    pal.shutter,
    true,
    0.88
  );
  addShutteredWindow(
    mainW * 0.5 + 0.02,
    0.34 + 1.14,
    mainCz,
    Math.PI * 0.5,
    pal.shutter,
    false,
    0.84
  );
  addShutteredWindow(
    -mainW * 0.5 - 0.02,
    0.34 + 1.14,
    mainCz + 0.4,
    Math.PI * 0.5,
    pal.shutter,
    false,
    0.84
  );

  push(
    buckets.stone,
    new THREE.BoxGeometry(0.44, 1.06, 0.44),
    0.95,
    0.34 + h + roofH * 0.65,
    mainCz - 0.22
  );
  push(
    buckets.stone,
    new THREE.BoxGeometry(0.54, 0.11, 0.54),
    0.95,
    0.34 + h + roofH * 0.65 + 0.54,
    mainCz - 0.22
  );

  // Cozy Block 2 Architectural Details: Forward cross-gable half-timber framing, striped window awning,
  // and wooden flower planter in the sheltered L-courtyard
  const { pushPreColored: pushCourtyardCozy } = createHouseHelper(buckets, spec);
  pushCourtyardCozy(
    buildCozyGableHalfTimberGeometry(wingW, roofH - 0.14),
    wingCx,
    0.34 + h,
    wingCz + wingD * 0.5 + 0.04,
    0
  );
  pushCourtyardCozy(
    buildCozyStripedAwningGeometry({
      width: 1.22,
      projection: 0.54,
      drop: 0.28,
      stripeCount: 5,
    }),
    wingCx,
    0.34 + 1.64,
    wingCz + wingD * 0.5 + 0.04,
    0
  );
  pushCourtyardCozy(buildCozyFlowerPlanterGeometry(539), 0.84, 0.24, 1.52, 0);
}

/**
 * Dispatcher appending any of the 5 distinct Aldea Brisa house archetypes into shared
 * village architecture buckets (preserving Casa de Mito's signature hero home).
 */
export function appendDistinctAldeaHouse(
  buckets: VillageArchitectureBuckets,
  spec: AldeaDistinctHouseSpec
): void {
  switch (spec.archetype) {
    case 'mito_cottage':
      appendCostaRicanHouse(buckets, {
        x: spec.x,
        y: spec.y,
        z: spec.z,
        rotY: spec.rotY,
        width: 3.9,
        depth: 3.1,
        wallHeight: 2.35,
        isMitoHouse: true,
      });
      return;
    case 'two_story_mirador':
      appendTwoStoryMiradorHouse(buckets, spec);
      return;
    case 'artisan_workshop':
      appendArtisanWorkshopHouse(buckets, spec);
      return;
    case 'garden_pergola':
      appendGardenPergolaHouse(buckets, spec);
      return;
    case 'l_shaped_courtyard':
      appendLShapedCourtyardHouse(buckets, spec);
      return;
  }
}
