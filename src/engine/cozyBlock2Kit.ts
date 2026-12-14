import * as THREE from 'three';
import { mergeCozyColoredParts } from './cozyNatureCatalog';

export type CozyCropBedKind = 'cabbage' | 'berry_trellis' | 'root_veg';

export interface CozyStripedAwningOptions {
  readonly width?: number;
  readonly projection?: number;
  readonly drop?: number;
  readonly stripeCount?: number;
  readonly stripeColorA?: string;
  readonly stripeColorB?: string;
  readonly includeBrackets?: boolean;
}

export interface CozyBuntingGarlandOptions {
  readonly sag?: number;
  readonly pennantCount?: number;
  readonly pennantWidth?: number;
  readonly pennantHeight?: number;
  readonly colors?: readonly string[];
}

export interface CozySwallowtailBannerOptions {
  readonly scale?: number;
  readonly clothHex?: string;
  readonly trimHex?: string;
  readonly mountProjection?: number;
}

function kitRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function paintKitSolid(geo: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  g.computeVertexNormals();
  const c = new THREE.Color(hex);
  const count = g.getAttribute('position').count;
  const cols = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return g;
}

function shadeKitPart(
  geo: THREE.BufferGeometry,
  topHex: string,
  midHex: string,
  botHex: string,
  minY: number,
  maxY: number
): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  g.computeVertexNormals();

  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const norm = g.getAttribute('normal') as THREE.BufferAttribute;
  const cols = new Float32Array(pos.count * 3);

  const cTop = new THREE.Color(topHex);
  const cMid = new THREE.Color(midHex);
  const cBot = new THREE.Color(botHex);
  const tmp = new THREE.Color();
  const invSpan = 1 / Math.max(0.04, maxY - minY);

  for (let i = 0; i < pos.count; i += 3) {
    const ny = (norm.getY(i) + norm.getY(i + 1) + norm.getY(i + 2)) / 3;
    const nx = (norm.getX(i) + norm.getX(i + 1) + norm.getX(i + 2)) / 3;
    const avgY = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    const hT = THREE.MathUtils.clamp((avgY - minY) * invSpan, 0, 1);
    const sunDot = THREE.MathUtils.clamp(ny * 0.7 + nx * 0.25, -1, 1);
    const lightT = THREE.MathUtils.clamp(hT * 0.54 + (sunDot * 0.5 + 0.5) * 0.46, 0, 1);

    if (lightT >= 0.5) {
      tmp.copy(cMid).lerp(cTop, (lightT - 0.5) * 2);
    } else {
      tmp.copy(cBot).lerp(cMid, lightT * 2);
    }

    for (let k = 0; k < 3; k += 1) {
      const idx = (i + k) * 3;
      cols[idx] = tmp.r;
      cols[idx + 1] = tmp.g;
      cols[idx + 2] = tmp.b;
    }
  }

  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return g;
}

/**
 * Helper to transform and push a vertex-colored BufferGeometry into a shared colored bucket.
 */
export function appendTransformedColoredGeo(
  bucket: THREE.BufferGeometry[],
  geo: THREE.BufferGeometry,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  scale = 1
): void {
  if (scale !== 1) {
    geo.scale(scale, scale, scale);
  }
  if (rotY !== 0) {
    geo.rotateY(rotY);
  }
  geo.translate(x, y, z);
  bucket.push(geo);
}

/**
 * Sculpts a grounded timber-framed Cozy raised garden bed (`2.36 m × 1.16 m`) with `-0.36 m`
 * below-grade wooden skirts (never floats on sloped terrain), dark furrowed soil, and 1 of 3
 * multi-part 3D crop species (`'cabbage'`, `'berry_trellis'`, `'root_veg'`).
 */
export function buildCozyRaisedCropBedGeometry(
  cropKind: CozyCropBedKind,
  seed = 411
): THREE.BufferGeometry {
  const rand = kitRand(seed);
  const parts: THREE.BufferGeometry[] = [];
  const bedW = 2.36;
  const bedD = 1.16;
  const skirtBottom = -0.36;
  const wallTop = 0.24;
  const wallH = wallTop - skirtBottom;
  const wallCenterY = (wallTop + skirtBottom) * 0.5;

  // 1. Timber retaining plank walls & 4 corner stakes
  for (const sz of [-1, 1] as const) {
    const longPlank = new THREE.BoxGeometry(bedW, wallH, 0.1);
    longPlank.translate(0, wallCenterY, sz * (bedD * 0.5 - 0.05));
    parts.push(
      shadeKitPart(longPlank, '#96633c', '#774c2c', '#50311b', skirtBottom, wallTop)
    );
  }
  for (const sx of [-1, 1] as const) {
    const shortPlank = new THREE.BoxGeometry(0.1, wallH, bedD - 0.16);
    shortPlank.translate(sx * (bedW * 0.5 - 0.05), wallCenterY, 0);
    parts.push(
      shadeKitPart(shortPlank, '#96633c', '#774c2c', '#50311b', skirtBottom, wallTop)
    );
  }
  for (const sx of [-1, 1] as const) {
    for (const sz of [-1, 1] as const) {
      const stake = new THREE.BoxGeometry(0.13, wallH + 0.1, 0.13);
      stake.translate(
        sx * (bedW * 0.5 - 0.03),
        wallCenterY + 0.05,
        sz * (bedD * 0.5 - 0.03)
      );
      parts.push(
        shadeKitPart(stake, '#a26c42', '#7d5030', '#4f301b', skirtBottom, wallTop + 0.1)
      );
    }
  }

  // 2. Dark rich soil fill & two raised soil furrows
  const soilBase = new THREE.BoxGeometry(bedW - 0.16, 0.26, bedD - 0.16);
  soilBase.translate(0, 0.07, 0);
  parts.push(shadeKitPart(soilBase, '#6a482e', '#523621', '#3a2516', -0.06, 0.22));

  const rowZs = [-0.26, 0.26] as const;
  for (const rz of rowZs) {
    const ridge = new THREE.CylinderGeometry(0.18, 0.24, bedW - 0.26, 5);
    ridge.rotateZ(Math.PI * 0.5);
    ridge.scale(1, 0.45, 1);
    ridge.translate(0, 0.21, rz);
    parts.push(shadeKitPart(ridge, '#744f33', '#583b24', '#3d2717', 0.14, 0.28));
  }

  // 3. Two rows of 4 distinct 3D crops
  for (const rz of rowZs) {
    for (let col = 0; col < 4; col += 1) {
      const cx = -0.78 + col * 0.52 + (rand() - 0.5) * 0.05;
      const cz = rz + (rand() - 0.5) * 0.04;
      const baseCropY = 0.24;

      if (cropKind === 'cabbage') {
        // Outer rosette leaves + plump crisp pale-green cabbage head
        for (let leaf = 0; leaf < 4; leaf += 1) {
          const la = (leaf / 4) * Math.PI * 2 + rand() * 0.35;
          const outerLeaf = new THREE.DodecahedronGeometry(0.15, 0);
          outerLeaf.scale(1.25, 0.44, 0.92);
          outerLeaf.rotateZ(-0.28);
          outerLeaf.rotateY(la);
          outerLeaf.translate(
            cx + Math.cos(la) * 0.1,
            baseCropY + 0.06,
            cz - Math.sin(la) * 0.1
          );
          parts.push(
            shadeKitPart(
              outerLeaf,
              '#80c038',
              '#5c9828',
              '#3b671b',
              baseCropY,
              baseCropY + 0.16
            )
          );
        }
        const heart = new THREE.IcosahedronGeometry(0.145, 1);
        heart.scale(1.06, 0.88, 1.06);
        heart.translate(cx, baseCropY + 0.13, cz);
        parts.push(
          shadeKitPart(
            heart,
            '#b8eb5c',
            '#86c638',
            '#548824',
            baseCropY + 0.02,
            baseCropY + 0.26
          )
        );
      } else if (cropKind === 'berry_trellis') {
        // Wooden garden stake + bushy foliage + 3 crimson berries/tomatoes
        const stake = new THREE.CylinderGeometry(0.022, 0.028, 0.58, 5);
        stake.rotateZ((rand() - 0.5) * 0.08);
        stake.translate(cx, baseCropY + 0.24, cz);
        parts.push(
          shadeKitPart(
            stake,
            '#9c6940',
            '#784e2e',
            '#4e311c',
            baseCropY,
            baseCropY + 0.55
          )
        );

        const bush = new THREE.IcosahedronGeometry(0.18, 1);
        bush.scale(1.0, 1.18, 1.0);
        bush.translate(cx, baseCropY + 0.26, cz);
        parts.push(
          shadeKitPart(
            bush,
            '#8fd03c',
            '#629e29',
            '#3b661a',
            baseCropY + 0.06,
            baseCropY + 0.48
          )
        );

        for (let b = 0; b < 3; b += 1) {
          const ba = (b / 3) * Math.PI * 2 + col * 0.6;
          const berry = new THREE.DodecahedronGeometry(0.056, 0);
          berry.translate(
            cx + Math.cos(ba) * 0.15,
            baseCropY + 0.2 + (b % 2) * 0.1,
            cz + Math.sin(ba) * 0.15
          );
          parts.push(
            shadeKitPart(
              berry,
              '#f56f58',
              '#dc4234',
              '#9c241c',
              baseCropY + 0.14,
              baseCropY + 0.36
            )
          );
        }
      } else {
        // `'root_veg'`: Emerging warm carrot/turnip root crown + 3 fanned green leafy plumes
        const rootCrown = new THREE.ConeGeometry(0.075, 0.16, 6);
        rootCrown.rotateX(Math.PI);
        rootCrown.translate(cx, baseCropY + 0.03, cz);
        parts.push(
          shadeKitPart(
            rootCrown,
            '#f4953c',
            '#dd6e24',
            '#a24716',
            baseCropY - 0.04,
            baseCropY + 0.1
          )
        );

        for (let f = 0; f < 3; f += 1) {
          const fa = (f / 3) * Math.PI * 2 + rand() * 0.4;
          const frond = new THREE.ConeGeometry(0.065, 0.3, 5);
          frond.rotateZ(0.28);
          frond.rotateY(fa);
          frond.translate(
            cx + Math.cos(fa) * 0.04,
            baseCropY + 0.2,
            cz - Math.sin(fa) * 0.04
          );
          parts.push(
            shadeKitPart(
              frond,
              '#9ce046',
              '#6bad2b',
              '#43731c',
              baseCropY + 0.05,
              baseCropY + 0.36
            )
          );
        }
      }
    }
  }

  return mergeCozyColoredParts(parts);
}

/**
 * Sculpts a rustic wooden flower trough planter (`1.18 m × 0.44 m`) overflowing with
 * lush foliage, golden blossoms, and lavender spikes.
 */
export function buildCozyFlowerPlanterGeometry(seed = 503): THREE.BufferGeometry {
  const rand = kitRand(seed);
  const parts: THREE.BufferGeometry[] = [];

  // Chamfered wooden planter box grounded down to y = -0.22
  const trough = new THREE.BoxGeometry(1.18, 0.54, 0.44);
  trough.translate(0, 0.05, 0);
  parts.push(shadeKitPart(trough, '#9a663e', '#784c2c', '#50311c', -0.22, 0.32));

  const rim = new THREE.BoxGeometry(1.24, 0.06, 0.5);
  rim.translate(0, 0.33, 0);
  parts.push(shadeKitPart(rim, '#ad7549', '#875734', '#5c3921', 0.3, 0.36));

  const soil = new THREE.BoxGeometry(1.08, 0.08, 0.34);
  soil.translate(0, 0.33, 0);
  parts.push(paintKitSolid(soil, '#4f3420'));

  // Scalloped green foliage cushion
  for (let i = 0; i < 4; i += 1) {
    const fx = -0.39 + i * 0.26;
    const tuft = new THREE.DodecahedronGeometry(0.15, 0);
    tuft.scale(1.15, 0.76, 1.02);
    tuft.translate(fx, 0.39, (rand() - 0.5) * 0.06);
    parts.push(shadeKitPart(tuft, '#95d43e', '#69a62a', '#426e1b', 0.32, 0.5));
  }

  // Alternating golden blossoms & upright violet lavender spikes
  for (let i = 0; i < 5; i += 1) {
    const px = -0.42 + i * 0.21 + (rand() - 0.5) * 0.04;
    const pz = (i % 2 === 0 ? 1 : -1) * 0.07;
    if (i % 2 === 0) {
      const spike = new THREE.ConeGeometry(0.055, 0.24, 5);
      spike.rotateZ((rand() - 0.5) * 0.16);
      spike.translate(px, 0.54, pz);
      parts.push(shadeKitPart(spike, '#c8a8f6', '#986ed6', '#6b47a4', 0.42, 0.66));
    } else {
      const blossom = new THREE.OctahedronGeometry(0.078, 0);
      blossom.scale(1.15, 0.72, 1.15);
      blossom.translate(px, 0.5, pz);
      parts.push(shadeKitPart(blossom, '#fff29c', '#f5c73b', '#cc931e', 0.44, 0.56));
    }
  }

  return mergeCozyColoredParts(parts);
}

/**
 * Sculpts the Cozy Pasture Hay Shelter (`2.36 m × 2.16 m`):
 * 4 grounded timber posts (`y = -0.35 .. +1.64`), diagonal knee braces, pitched double-slope
 * terracotta tile roof with ridge cap, and 3 golden bound hay bales inside.
 */
export function buildCozyPastureShelterGeometry(seed = 617): THREE.BufferGeometry {
  const rand = kitRand(seed);
  const parts: THREE.BufferGeometry[] = [];
  const halfW = 0.92;
  const halfD = 0.84;
  const postBottom = -0.35;
  const eaveY = 1.56;
  const postH = eaveY - postBottom;

  // 4 grounded timber corner posts + stone base plinths
  for (const sx of [-1, 1] as const) {
    for (const sz of [-1, 1] as const) {
      const post = new THREE.BoxGeometry(0.15, postH, 0.15);
      post.translate(sx * halfW, postBottom + postH * 0.5, sz * halfD);
      parts.push(shadeKitPart(post, '#99653d', '#774b2b', '#4d2f1a', postBottom, eaveY));

      const stoneFoot = new THREE.BoxGeometry(0.24, 0.46, 0.24);
      stoneFoot.translate(sx * halfW, -0.12, sz * halfD);
      parts.push(shadeKitPart(stoneFoot, '#b3aba8', '#898186', '#5e5864', -0.35, 0.12));

      // Diagonal knee braces along X
      const brace = new THREE.BoxGeometry(0.46, 0.09, 0.09);
      brace.rotateZ(sx * 0.68);
      brace.translate(sx * (halfW - 0.18), eaveY - 0.24, sz * halfD);
      parts.push(shadeKitPart(brace, '#99653d', '#74492a', '#4d2f1a', 1.1, eaveY));
    }
  }

  // Eave tie beams & gable king posts
  for (const sz of [-1, 1] as const) {
    const tieBeam = new THREE.BoxGeometry(halfW * 2 + 0.24, 0.13, 0.14);
    tieBeam.translate(0, eaveY + 0.04, sz * halfD);
    parts.push(
      shadeKitPart(tieBeam, '#9c6840', '#784c2c', '#4e301b', eaveY - 0.04, eaveY + 0.12)
    );

    const king = new THREE.BoxGeometry(0.13, 0.52, 0.13);
    king.translate(0, eaveY + 0.3, sz * halfD);
    parts.push(shadeKitPart(king, '#9c6840', '#784c2c', '#4e301b', eaveY, eaveY + 0.56));
  }
  for (const sx of [-1, 1] as const) {
    const purlin = new THREE.BoxGeometry(0.13, 0.13, halfD * 2 + 0.28);
    purlin.translate(sx * halfW, eaveY + 0.04, 0);
    parts.push(
      shadeKitPart(purlin, '#9c6840', '#784c2c', '#4e301b', eaveY - 0.04, eaveY + 0.12)
    );
  }

  // Pitched double-slope terracotta tile roof + ridge cap
  const slopePitch = 0.42;
  const slopeSpan = 1.32;
  for (const sx of [-1, 1] as const) {
    const roofLeaf = new THREE.BoxGeometry(slopeSpan, 0.11, halfD * 2 + 0.58);
    roofLeaf.rotateZ(-sx * slopePitch);
    roofLeaf.translate(sx * 0.56, eaveY + 0.32, 0);
    parts.push(
      shadeKitPart(roofLeaf, '#e5654c', '#c84835', '#963123', eaveY + 0.05, eaveY + 0.62)
    );
  }
  const ridgeCap = new THREE.CylinderGeometry(0.11, 0.11, halfD * 2 + 0.62, 5);
  ridgeCap.rotateX(Math.PI * 0.5);
  ridgeCap.translate(0, eaveY + 0.59, 0);
  parts.push(
    shadeKitPart(ridgeCap, '#f0785c', '#cf4e3a', '#9c3425', eaveY + 0.48, eaveY + 0.7)
  );

  // 3 stacked golden bound hay bales sheltered underneath
  const baleConfigs: readonly [number, number, number, number][] = [
    [-0.38, 0.24, -0.1, 0.08],
    [0.36, 0.24, 0.08, -0.14],
    [-0.04, 0.72, -0.04, 0.22],
  ];
  for (const [bx, by, bz, rotY] of baleConfigs) {
    const bale = new THREE.BoxGeometry(0.68, 0.48, 0.58);
    bale.rotateY(rotY + (rand() - 0.5) * 0.05);
    bale.translate(bx, by, bz);
    parts.push(shadeKitPart(bale, '#f6d567', '#dfb043', '#b38225', by - 0.26, by + 0.26));

    for (const bandOff of [-0.18, 0.18] as const) {
      const strap = new THREE.BoxGeometry(0.04, 0.5, 0.6);
      strap.translate(bandOff, 0, 0);
      strap.rotateY(rotY);
      strap.translate(bx, by, bz);
      parts.push(paintKitSolid(strap, '#7c4e2b'));
    }
  }

  return mergeCozyColoredParts(parts);
}

/**
 * Sculpts a grounded wooden plank livestock water trough (`1.48 m × 0.54 m`)
 * with matte iron corner bands and a crystal-clear turquoise water sheet.
 */
export function buildCozyWaterTroughGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Grounded timber skids (`y = -0.24 .. +0.08`)
  for (const sx of [-0.48, 0.48] as const) {
    const skid = new THREE.BoxGeometry(0.16, 0.32, 0.6);
    skid.translate(sx, -0.08, 0);
    parts.push(shadeKitPart(skid, '#885834', '#694125', '#462a17', -0.24, 0.08));
  }

  // Plank trough body & recessed interior rim
  for (const sz of [-1, 1] as const) {
    const sideWall = new THREE.BoxGeometry(1.48, 0.38, 0.08);
    sideWall.translate(0, 0.26, sz * 0.23);
    parts.push(shadeKitPart(sideWall, '#9e6840', '#7b4e2e', '#52321c', 0.06, 0.46));
  }
  for (const sx of [-1, 1] as const) {
    const endWall = new THREE.BoxGeometry(0.08, 0.38, 0.38);
    endWall.translate(sx * 0.7, 0.26, 0);
    parts.push(shadeKitPart(endWall, '#9e6840', '#7b4e2e', '#52321c', 0.06, 0.46));
  }
  const bottom = new THREE.BoxGeometry(1.36, 0.08, 0.38);
  bottom.translate(0, 0.1, 0);
  parts.push(paintKitSolid(bottom, '#4e301b'));

  // Matte iron reinforcing straps
  for (const sx of [-0.56, 0.56] as const) {
    const band = new THREE.BoxGeometry(0.06, 0.4, 0.56);
    band.translate(sx, 0.26, 0);
    parts.push(shadeKitPart(band, '#858f99', '#67707a', '#495058', 0.06, 0.46));
  }

  // Luminous turquoise water sheet inside trough
  const waterSheet = new THREE.BoxGeometry(1.32, 0.05, 0.38);
  waterSheet.translate(0, 0.36, 0);
  parts.push(shadeKitPart(waterSheet, '#56f0f7', '#20cde0', '#168ebe', 0.33, 0.39));

  return mergeCozyColoredParts(parts);
}

/**
 * Sculpts a pair of traditional tapered matte-pewter dairy milk cans (`lecheras metálicas mate`).
 */
export function buildCozyMilkCanPairGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const canConfigs: readonly [number, number, number][] = [
    [-0.18, 0.0, 1.0],
    [0.2, 0.08, 0.86],
  ];

  for (const [cx, cz, s] of canConfigs) {
    // Grounded base ring (`y = -0.14 .. +0.04`)
    const baseFoot = new THREE.CylinderGeometry(0.155 * s, 0.165 * s, 0.18 * s, 8);
    baseFoot.translate(cx, -0.05 * s, cz);
    parts.push(shadeKitPart(baseFoot, '#9ea8b2', '#7c8690', '#5a636c', -0.14, 0.05));

    // Cylindrical lower drum
    const drum = new THREE.CylinderGeometry(0.15 * s, 0.155 * s, 0.36 * s, 8);
    drum.translate(cx, 0.21 * s, cz);
    parts.push(shadeKitPart(drum, '#d0d8e0', '#a6b0ba', '#7b8590', 0.03, 0.4));

    // Tapered shoulder cone
    const shoulder = new THREE.CylinderGeometry(0.095 * s, 0.15 * s, 0.13 * s, 8);
    shoulder.translate(cx, 0.455 * s, cz);
    parts.push(shadeKitPart(shoulder, '#dce3ea', '#b0bac4', '#828c96', 0.38, 0.52));

    // Neck + mushroom lid
    const neck = new THREE.CylinderGeometry(0.095 * s, 0.095 * s, 0.08 * s, 8);
    neck.translate(cx, 0.55 * s, cz);
    parts.push(shadeKitPart(neck, '#c6cfd7', '#9aa4ae', '#727b84', 0.5, 0.6));

    const lid = new THREE.CylinderGeometry(0.115 * s, 0.12 * s, 0.045 * s, 8);
    lid.translate(cx, 0.61 * s, cz);
    parts.push(shadeKitPart(lid, '#e5ebf0', '#b8c2cc', '#88929c', 0.58, 0.64));

    // Side handles
    for (const side of [-1, 1] as const) {
      const handle = new THREE.BoxGeometry(0.035 * s, 0.09 * s, 0.04 * s);
      handle.rotateZ(side * 0.35);
      handle.translate(cx + side * 0.145 * s, 0.46 * s, cz);
      parts.push(paintKitSolid(handle, '#7d8791'));
    }
  }

  return mergeCozyColoredParts(parts);
}

/**
 * Sculpts a Cozy striped red-and-cream sloped storefront/window awning (`toldo listado`):
 * Local origin sits at the top wall-mount center (`y = 0, z = 0`), projecting outward along `+Z`.
 */
export function buildCozyStripedAwningGeometry(
  options: CozyStripedAwningOptions = {}
): THREE.BufferGeometry {
  const {
    width = 1.65,
    projection = 0.76,
    drop = 0.42,
    stripeCount = 5,
    stripeColorA = '#d84b3a',
    stripeColorB = '#f8f1e1',
    includeBrackets = true,
  } = options;

  const parts: THREE.BufferGeometry[] = [];
  const count = Math.max(3, stripeCount);
  const stripeW = width / count;
  const slopeLen = Math.hypot(projection, drop);
  const pitchAngle = Math.atan2(drop, projection);

  // Top timber wall-ledger bar
  const ledger = new THREE.BoxGeometry(width + 0.08, 0.065, 0.065);
  ledger.translate(0, 0.01, 0.03);
  parts.push(shadeKitPart(ledger, '#8b5936', '#6b4328', '#482c19', -0.03, 0.05));

  const primaryMidHex = `#${new THREE.Color(stripeColorA).multiplyScalar(0.84).getHexString()}`;
  const primaryBotHex = `#${new THREE.Color(stripeColorA).multiplyScalar(0.66).getHexString()}`;
  const secondaryMidHex = `#${new THREE.Color(stripeColorB).multiplyScalar(0.92).getHexString()}`;
  const secondaryBotHex = `#${new THREE.Color(stripeColorB).multiplyScalar(0.78).getHexString()}`;

  for (let i = 0; i < count; i += 1) {
    const sx = -width * 0.5 + (i + 0.5) * stripeW;
    const isPrimary = i % 2 === 0;
    const topHex = isPrimary ? stripeColorA : stripeColorB;
    const midHex = isPrimary ? primaryMidHex : secondaryMidHex;
    const botHex = isPrimary ? primaryBotHex : secondaryBotHex;

    const panel = new THREE.BoxGeometry(stripeW + 0.006, 0.042, slopeLen);
    panel.rotateX(pitchAngle);
    panel.translate(sx, -drop * 0.5, projection * 0.5);
    parts.push(shadeKitPart(panel, topHex, midHex, botHex, -drop, 0.04));

    // Scalloped front valance tab hanging from the awning front edge
    const valance = new THREE.CylinderGeometry(stripeW * 0.48, stripeW * 0.42, 0.04, 5);
    valance.rotateX(Math.PI * 0.5);
    valance.scale(1, 0.36, 1);
    valance.translate(sx, -drop - 0.06, projection - 0.01);
    parts.push(shadeKitPart(valance, topHex, midHex, botHex, -drop - 0.14, -drop));
  }

  if (includeBrackets) {
    for (const side of [-1, 1] as const) {
      const bx = side * (width * 0.5 - 0.06);
      const arm = new THREE.BoxGeometry(0.05, 0.05, projection * 0.92);
      arm.translate(bx, -drop + 0.02, projection * 0.46);
      parts.push(shadeKitPart(arm, '#8b5936', '#6b4328', '#482c19', -drop - 0.05, 0));

      const strutLen = Math.hypot(projection * 0.82, drop * 0.88);
      const strut = new THREE.BoxGeometry(0.045, 0.045, strutLen);
      strut.rotateX(-Math.atan2(drop * 0.88, projection * 0.82));
      strut.translate(bx, -drop * 1.38, projection * 0.41);
      parts.push(
        shadeKitPart(strut, '#8b5936', '#6b4328', '#482c19', -drop * 1.85, -drop)
      );
    }
  }

  return mergeCozyColoredParts(parts);
}

/**
 * Sculpts Cozy exposed half-timber gable framing (`entramado de madera en hastial`):
 * Local origin sits at the gable base center (`y = 0, z = 0`), protruding slightly along `+Z`.
 */
export function buildCozyGableHalfTimberGeometry(
  spanWidth: number,
  gableHeight: number,
  beamThickness = 0.08
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const tieBeam = new THREE.BoxGeometry(spanWidth * 0.94, 0.11, beamThickness);
  tieBeam.translate(0, 0.055, 0);
  parts.push(shadeKitPart(tieBeam, '#8c5a37', '#6b4328', '#472c19', 0, 0.12));

  const kingH = Math.max(0.32, gableHeight * 0.78);
  const kingPost = new THREE.BoxGeometry(0.11, kingH, beamThickness);
  kingPost.translate(0, 0.08 + kingH * 0.5, 0);
  parts.push(shadeKitPart(kingPost, '#8c5a37', '#6b4328', '#472c19', 0.08, 0.08 + kingH));

  // Diagonal V-struts rising from central tie-beam foot outward to gable rafters
  const strutDx = spanWidth * 0.22;
  const strutDy = gableHeight * 0.46;
  const strutLen = Math.hypot(strutDx, strutDy);
  const strutAngle = Math.atan2(strutDx, strutDy);
  for (const side of [-1, 1] as const) {
    const strut = new THREE.BoxGeometry(0.085, strutLen, beamThickness * 0.92);
    strut.rotateZ(-side * strutAngle);
    strut.translate(side * (strutDx * 0.54), 0.1 + strutDy * 0.5, 0);
    parts.push(shadeKitPart(strut, '#8c5a37', '#6b4328', '#472c19', 0.08, 0.1 + strutDy));
  }

  return mergeCozyColoredParts(parts);
}

/**
 * Sculpts Cozy half-timber wall panel framing (`entramado de fachada`):
 * Vertical corner/mid studs, horizontal waist rail, and diagonal corner braces on the XY plane.
 */
export function buildCozyWallTimberFrameGeometry(
  panelWidth: number,
  panelHeight: number,
  beamThickness = 0.07
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const halfW = panelWidth * 0.5;

  // Horizontal waist belt beam
  const belt = new THREE.BoxGeometry(panelWidth, 0.1, beamThickness);
  belt.translate(0, panelHeight * 0.48, 0);
  parts.push(
    shadeKitPart(
      belt,
      '#8c5a37',
      '#6b4328',
      '#472c19',
      panelHeight * 0.42,
      panelHeight * 0.54
    )
  );

  // Left & right vertical timber posts
  for (const side of [-1, 1] as const) {
    const post = new THREE.BoxGeometry(0.11, panelHeight, beamThickness);
    post.translate(side * (halfW - 0.055), panelHeight * 0.5, 0);
    parts.push(shadeKitPart(post, '#8c5a37', '#6b4328', '#472c19', 0, panelHeight));

    // Lower diagonal corner brace
    const braceW = Math.min(0.68, panelWidth * 0.22);
    const braceH = panelHeight * 0.44;
    const braceLen = Math.hypot(braceW, braceH);
    const brace = new THREE.BoxGeometry(0.08, braceLen, beamThickness * 0.9);
    brace.rotateZ(side * Math.atan2(braceW, braceH));
    brace.translate(side * (halfW - 0.08 - braceW * 0.5), braceH * 0.5 + 0.04, 0);
    parts.push(shadeKitPart(brace, '#8c5a37', '#6b4328', '#472c19', 0, braceH));
  }

  return mergeCozyColoredParts(parts);
}

/**
 * Sculpts a 3D catenary garland of festive triangular Cozy bunting pennants (`guirnalda de banderines`)
 * directly in world coordinates between `(x0, y0, z0)` and `(x1, y1, z1)`.
 */
export function buildCozyBuntingGarlandGeometry(
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  options: CozyBuntingGarlandOptions = {}
): THREE.BufferGeometry {
  const {
    sag = 0.24,
    pennantCount = 7,
    pennantWidth = 0.2,
    pennantHeight = 0.25,
    colors = ['#dc533e', '#f0be44', '#f8f1e0', '#588d5c'],
  } = options;

  const parts: THREE.BufferGeometry[] = [];
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dz = z1 - z0;
  const yaw = Math.atan2(dx, dz);

  const sampleCatenary = (t: number): [number, number, number] => {
    const drop = 4 * sag * t * (1 - t);
    return [x0 + dx * t, y0 + dy * t - drop, z0 + dz * t];
  };

  // Segmented rope cord
  const segs = Math.max(6, pennantCount + 1);
  for (let s = 0; s < segs; s += 1) {
    const [ax, ay, az] = sampleCatenary(s / segs);
    const [bx, by, bz] = sampleCatenary((s + 1) / segs);
    const sdx = bx - ax;
    const sdy = by - ay;
    const sdz = bz - az;
    const sLen = Math.hypot(sdx, sdy, sdz);
    const cord = new THREE.BoxGeometry(0.024, 0.024, sLen + 0.01);
    const horiz = Math.hypot(sdx, sdz);
    cord.rotateX(-Math.atan2(sdy, Math.max(1e-4, horiz)));
    cord.rotateY(Math.atan2(sdx, sdz));
    cord.translate((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5);
    parts.push(paintKitSolid(cord, '#5c3b23'));
  }

  // Double-sided 3D triangular prism pennants along the catenary
  for (let i = 0; i < pennantCount; i += 1) {
    const t = (i + 0.8) / (pennantCount + 0.6);
    const [px, py, pz] = sampleCatenary(t);
    const hex = colors[i % colors.length];
    const baseCol = new THREE.Color(hex);
    const darkHex = '#' + baseCol.clone().multiplyScalar(0.76).getHexString();
    const lightHex =
      '#' + baseCol.clone().lerp(new THREE.Color('#ffffff'), 0.2).getHexString();

    const flag = new THREE.ConeGeometry(pennantWidth * 0.56, pennantHeight, 4);
    flag.rotateX(Math.PI); // tip pointing downward
    flag.scale(0.18, 1, 1); // thin triangular fabric prism aligned along local Z
    flag.rotateY(yaw);
    flag.translate(px, py - pennantHeight * 0.5, pz);
    parts.push(shadeKitPart(flag, lightHex, hex, darkHex, py - pennantHeight, py));
  }

  return mergeCozyColoredParts(parts);
}

/**
 * Sculpts a Cozy hanging swallowtail village banner (`estandarte colgante con emblema Δ`):
 * Local origin sits at the wall/pillar bracket anchor `(0, 0, 0)`, projecting outward along `+Z`.
 */
export function buildCozySwallowtailBannerGeometry(
  options: CozySwallowtailBannerOptions = {}
): THREE.BufferGeometry {
  const {
    scale = 1.0,
    clothHex = '#4e7e54',
    trimHex = '#e6be56',
    mountProjection = 0.42,
  } = options;

  const parts: THREE.BufferGeometry[] = [];
  const clothCol = new THREE.Color(clothHex);
  const clothLight =
    '#' + clothCol.clone().lerp(new THREE.Color('#ffffff'), 0.18).getHexString();
  const clothDark = '#' + clothCol.clone().multiplyScalar(0.72).getHexString();

  // Wall plate + projecting timber arm + transverse crossbar
  const plate = new THREE.BoxGeometry(0.14 * scale, 0.24 * scale, 0.05 * scale);
  plate.translate(0, 0, 0.025 * scale);
  parts.push(paintKitSolid(plate, '#5a626c'));

  const arm = new THREE.BoxGeometry(0.06 * scale, 0.06 * scale, mountProjection * scale);
  arm.translate(0, 0.04 * scale, mountProjection * 0.5 * scale);
  parts.push(shadeKitPart(arm, '#8d5b38', '#6b4328', '#472c19', 0, 0.08 * scale));

  const bannerZ = (mountProjection - 0.04) * scale;
  const bannerW = 0.54 * scale;
  const bodyH = 0.92 * scale;

  const crossbar = new THREE.CylinderGeometry(
    0.028 * scale,
    0.028 * scale,
    bannerW + 0.18 * scale,
    6
  );
  crossbar.rotateZ(Math.PI * 0.5);
  crossbar.translate(0, 0.04 * scale, bannerZ);
  parts.push(shadeKitPart(crossbar, '#99653e', '#75492b', '#4d2f1a', 0, 0.08 * scale));

  for (const side of [-1, 1] as const) {
    const finial = new THREE.OctahedronGeometry(0.045 * scale, 0);
    finial.translate(side * (bannerW * 0.5 + 0.09 * scale), 0.04 * scale, bannerZ);
    parts.push(shadeKitPart(finial, '#fae08c', trimHex, '#b58d2e', 0, 0.09 * scale));
  }

  // Main upper cloth body + gold side borders
  const clothBody = new THREE.BoxGeometry(bannerW, bodyH, 0.036 * scale);
  clothBody.translate(0, -bodyH * 0.5, bannerZ);
  parts.push(shadeKitPart(clothBody, clothLight, clothHex, clothDark, -bodyH, 0));

  for (const side of [-1, 1] as const) {
    const border = new THREE.BoxGeometry(0.045 * scale, bodyH, 0.042 * scale);
    border.translate(side * (bannerW * 0.5 - 0.022 * scale), -bodyH * 0.5, bannerZ);
    parts.push(shadeKitPart(border, '#fae08c', trimHex, '#b58d2e', -bodyH, 0));

    // Swallowtail bottom pennant point on left & right
    const tail = new THREE.ConeGeometry(bannerW * 0.27, 0.28 * scale, 4);
    tail.rotateX(Math.PI);
    tail.scale(1, 1, 0.16);
    tail.translate(side * (bannerW * 0.25), -bodyH - 0.14 * scale, bannerZ);
    parts.push(
      shadeKitPart(tail, clothLight, clothHex, clothDark, -bodyH - 0.28 * scale, -bodyH)
    );
  }

  // Proud raised Δ triangle emblem on both front and back faces of the banner
  const deltaTri = new THREE.CylinderGeometry(
    0.16 * scale,
    0.16 * scale,
    0.052 * scale,
    3
  );
  deltaTri.rotateX(Math.PI * 0.5);
  deltaTri.rotateZ(Math.PI); // apex pointing up (Δ)
  deltaTri.translate(0, -bodyH * 0.46, bannerZ);
  parts.push(
    shadeKitPart(deltaTri, '#fff0a8', trimHex, '#b88f2d', -bodyH * 0.62, -bodyH * 0.3)
  );

  return mergeCozyColoredParts(parts);
}
