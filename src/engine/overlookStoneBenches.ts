/**
 * Procedural Faceted Stone Overlook Benches with Organic Moss Cushions & Timber Slats.
 *
 * Built strictly to PERCEPTRON Cozy Low Poly & ESTANDAR_ISLAS_Y_ZONAS standards:
 * - 100% procedural multi-part artisan bench (~1.56 m wide x 0.58 m deep x 0.84 m high):
 *   faceted tapered stone legs with deep hillside footing wedges + chiseled stone lintel,
 *   3 chamfered warm oak seat planks with crisp plank gaps & matte iron fasteners,
 *   2 gently reclined timber backrest slats on wrought-iron brackets, and
 *   seeded pillowed Low Poly moss cushions clinging naturally to stone seams & corners.
 * - Batched into a single vertex-colored matte PBR Mesh (1 draw call for all overlooks).
 * - Palette-reactive (`adventure`, `dusk`, `frost`) and grounded via `heightAt(x, z)`.
 */

import * as THREE from 'three';
import { applyCozyPainterlySurface } from './cozySurfaceMaterials';
import { mergeVertexColoredGeometries, type DioramaPaletteTheme } from './dioramaProps';
import { createBeveledBoxGeometry } from './mitoRigBuilder';

export interface OverlookBenchPlacement {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly scale?: number;
  /** Mirrors the moss cushion bias left/right so adjacent overlooks feel handcrafted. */
  readonly mossSide?: -1 | 1;
}

export interface OverlookStoneBenchesConfig {
  readonly placements: readonly OverlookBenchPlacement[];
  readonly heightAt: (x: number, z: number) => number;
  readonly theme: DioramaPaletteTheme;
  readonly meshName?: string;
}

export interface OverlookStoneBenchesHandle {
  readonly group: THREE.Group;
  readonly mesh: THREE.Mesh;
  readonly placements: readonly (OverlookBenchPlacement & { readonly y: number })[];
  applyPalette(theme: DioramaPaletteTheme): void;
}

function paintFacetedPart(
  rawGeo: THREE.BufferGeometry,
  hex: string,
  jitter = 0.032,
  seedOffset = 0
): THREE.BufferGeometry {
  const geo = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone();
  rawGeo.dispose();
  if (!geo.getAttribute('normal')) {
    geo.computeVertexNormals();
  }
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const base = new THREE.Color(hex);
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 3) {
    const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    const h =
      Math.sin(cx * 41.7 + cy * 83.3 + cz * 59.1 + seedOffset * 13.7) * 43758.5453;
    const frac = h - Math.floor(h);
    const heightShade = THREE.MathUtils.clamp((cy - 0.32) * 0.14, -0.08, 0.08);
    const shade = 1 + (frac - 0.5) * 2 * jitter + heightShade;
    const r = Math.min(1, Math.max(0, base.r * shade));
    const g = Math.min(1, Math.max(0, base.g * shade));
    const b = Math.min(1, Math.max(0, base.b * shade));
    for (let k = 0; k < 3; k += 1) {
      const idx = (i + k) * 3;
      colors[idx] = r;
      colors[idx + 1] = g;
      colors[idx + 2] = b;
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/**
 * Sculpts a single faceted stone overlook bench in local space (pivoted at bottom-center y = 0,
 * facing +Z) with deep hillside footing blocks, timber slats, iron brackets, and moss cushions.
 */
export function buildSingleOverlookStoneBenchGeometry(
  mossSide: -1 | 1 = 1,
  seedOffset = 0
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const push = (
    geo: THREE.BufferGeometry,
    hex: string,
    x: number,
    y: number,
    z: number,
    rotX = 0,
    rotY = 0,
    rotZ = 0,
    jitter = 0.032
  ) => {
    if (rotX !== 0) geo.rotateX(rotX);
    if (rotZ !== 0) geo.rotateZ(rotZ);
    if (rotY !== 0) geo.rotateY(rotY);
    geo.translate(x, y, z);
    parts.push(paintFacetedPart(geo, hex, jitter, seedOffset));
  };

  // 1. Two Faceted Carved Stone Pedestal Supports (tucked -0.18 m into slope so never floating!)
  for (const side of [-1, 1] as const) {
    const lx = side * 0.56;
    // Deep buried foundation plinth stone
    push(
      createBeveledBoxGeometry(0.28, 0.24, 0.54, 0.036),
      '#7b8085',
      lx,
      -0.06,
      0.0,
      0,
      side * 0.04,
      0,
      0.04
    );
    // Main faceted stone cheek block (wider at base, slightly sculpted at upper notch)
    push(
      createBeveledBoxGeometry(0.22, 0.36, 0.48, 0.034),
      '#94999c',
      lx,
      0.22,
      0.0,
      0,
      side * -0.02,
      0,
      0.045
    );
    // Chiseled upper stone bolster saddle supporting the timber planks
    push(
      createBeveledBoxGeometry(0.24, 0.075, 0.51, 0.022),
      '#a8aba8',
      lx,
      0.415,
      0.0,
      0,
      0,
      0,
      0.036
    );
    // Grounded faceted rubble wedge stones tucked beside each foot
    const wedge = new THREE.DodecahedronGeometry(0.145, 0);
    wedge.scale(1.2, 0.65, 1.05);
    push(
      wedge,
      '#848a8d',
      lx + side * 0.16,
      0.03,
      side * 0.12,
      0.15,
      seedOffset + side * 0.7,
      0.1,
      0.045
    );
  }
  // Low faceted stone cross-stretcher tying both carved legs together visually
  push(
    createBeveledBoxGeometry(0.96, 0.12, 0.14, 0.025),
    '#888d90',
    0,
    0.18,
    -0.06,
    0,
    0,
    0,
    0.04
  );

  // 2. Three Chamfered Warm Timber Seat Slats with realistic gaps & dark iron carriage bolts
  const seatSpecs: readonly [number, string][] = [
    [-0.155, '#8e5f39'],
    [0.005, '#9d6c42'],
    [0.165, '#93633c'],
  ];
  for (const [sz, woodHex] of seatSpecs) {
    push(
      createBeveledBoxGeometry(1.56, 0.056, 0.136, 0.012),
      woodHex,
      0,
      0.476,
      sz,
      0,
      0,
      0,
      0.034
    );
    // Twin forged matte iron fastener studs over each stone support
    for (const side of [-1, 1] as const) {
      push(
        new THREE.CylinderGeometry(0.014, 0.016, 0.014, 6),
        '#363b42',
        side * 0.56,
        0.506,
        sz,
        0,
        0,
        0,
        0.015
      );
    }
  }

  // 3. Gently Reclined Backrest: Forged Dark Matte Iron Brackets + 2 Beveled Timber Slats
  const backrestTilt = -0.17; // reclined comfortably backward (-Z)
  for (const side of [-1, 1] as const) {
    const bx = side * 0.55;
    // Vertical iron strap bolted into rear of stone cheek
    push(
      new THREE.BoxGeometry(0.044, 0.44, 0.032),
      '#353a41',
      bx,
      0.66,
      -0.255,
      backrestTilt,
      0,
      0,
      0.018
    );
    // Lower L-foot flange anchored into the stone bolster
    push(
      new THREE.BoxGeometry(0.052, 0.036, 0.11),
      '#353a41',
      bx,
      0.455,
      -0.205,
      0,
      0,
      0,
      0.015
    );
  }
  const backSlatSpecs: readonly [number, number, string][] = [
    [0.64, -0.232, '#8b5c37'],
    [0.79, -0.258, '#9b6a40'],
  ];
  for (const [by, bz, woodHex] of backSlatSpecs) {
    push(
      createBeveledBoxGeometry(1.48, 0.118, 0.044, 0.01),
      woodHex,
      0,
      by,
      bz,
      backrestTilt,
      0,
      0,
      0.034
    );
  }

  // 4. Organic Faceted Moss Cushions clinging to stone legs, seat corner & backrest shoulder
  const pushMossPad = (
    rx: number,
    ry: number,
    rz: number,
    x: number,
    y: number,
    z: number,
    hex: string,
    rotY = 0
  ) => {
    const pad = new THREE.IcosahedronGeometry(1.0, 0);
    pad.scale(rx, ry, rz);
    push(pad, hex, x, y, z, 0.12, rotY, -0.08 * mossSide, 0.055);
  };

  // Plush multi-lobe moss cushion carpeting the primary stone leg base & lower side
  pushMossPad(0.19, 0.085, 0.24, mossSide * 0.64, 0.06, 0.08, '#557d35', 0.4);
  pushMossPad(0.14, 0.072, 0.17, mossSide * 0.56, 0.14, -0.18, '#66923f', 1.1);
  pushMossPad(0.11, 0.055, 0.13, mossSide * 0.44, 0.24, -0.05, '#4c7131', -0.6);

  // Creeping moss cushion draped across the stone bolster & outer edge of the seat plank
  pushMossPad(0.18, 0.052, 0.14, mossSide * 0.61, 0.51, -0.12, '#6d9b42', 0.35);
  pushMossPad(0.11, 0.04, 0.11, mossSide * 0.72, 0.49, 0.04, '#5a8338', 1.4);

  // Smaller secondary moss patch hugging the opposite stone foot & stretcher seam
  pushMossPad(0.15, 0.068, 0.19, -mossSide * 0.62, 0.05, -0.12, '#507633', -0.9);
  pushMossPad(0.1, 0.045, 0.09, -mossSide * 0.34, 0.23, -0.05, '#68933f', 0.8);

  // Delicate moss tuft resting on the upper corner of the wooden backrest
  pushMossPad(0.12, 0.044, 0.068, mossSide * 0.58, 0.845, -0.265, '#72a146', 0.2);

  const merged = mergeVertexColoredGeometries(parts);
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Builds and batches all scenic overlook stone benches into a single matte PBR draw call,
 * grounded cleanly onto the local terrain height at each overlook viewpoint.
 */
export function buildOverlookStoneBenches(
  config: OverlookStoneBenchesConfig
): OverlookStoneBenchesHandle {
  const group = new THREE.Group();
  group.name = 'SenderoOverlookBenchesGroup';

  const benchGeos: THREE.BufferGeometry[] = [];
  const groundedPlacements: (OverlookBenchPlacement & { readonly y: number })[] = [];

  for (let i = 0; i < config.placements.length; i += 1) {
    const spec = config.placements[i];
    const scale = spec.scale ?? 1.0;
    const mossSide: -1 | 1 = spec.mossSide ?? (i % 2 === 0 ? 1 : -1);

    // Sample both ends of the bench footprint and anchor to the lower side so legs always bite into the slope
    const cosY = Math.cos(spec.yaw);
    const sinY = Math.sin(spec.yaw);
    const hCenter = config.heightAt(spec.x, spec.z);
    const hLeft = config.heightAt(spec.x - cosY * 0.56, spec.z + sinY * 0.56);
    const hRight = config.heightAt(spec.x + cosY * 0.56, spec.z - sinY * 0.56);
    const anchorY = Math.min(hCenter, (hLeft + hRight) * 0.5 + 0.04);

    const benchGeo = buildSingleOverlookStoneBenchGeometry(mossSide, i + 1);
    if (scale !== 1) {
      benchGeo.scale(scale, scale, scale);
    }
    benchGeo.rotateY(spec.yaw);
    benchGeo.translate(spec.x, anchorY, spec.z);
    benchGeos.push(benchGeo);

    groundedPlacements.push({
      ...spec,
      y: Number(anchorY.toFixed(3)),
    });
  }

  const mergedGeo = mergeVertexColoredGeometries(benchGeos);
  mergedGeo.computeBoundingSphere();

  const material = applyCozyPainterlySurface(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.89,
      metalness: 0.04,
      flatShading: true,
    }),
    'cozy_stone',
    { detailStrength: 0.85, mossStrength: 0.46 }
  );

  const mesh = new THREE.Mesh(mergedGeo, material);
  mesh.name = config.meshName ?? 'SenderoOverlookStoneBenches';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.benchCount = groundedPlacements.length;
  mesh.userData.overlookIds = groundedPlacements.map((p) => p.id);
  group.add(mesh);

  const applyPalette = (nextTheme: DioramaPaletteTheme) => {
    const fog = new THREE.Color(nextTheme.fogColor);
    const sun = new THREE.Color(nextTheme.sunColor);
    // Subtle atmosphere tinting so benches harmonize with adventure, dusk, and frost palettes
    if (fog.r > fog.b + 0.06) {
      material.color.set('#f4e2d5');
    } else if (sun.b > sun.r - 0.05) {
      material.color.set('#dce8f2');
    } else {
      material.color.set('#ffffff');
    }
  };
  applyPalette(config.theme);

  return {
    group,
    mesh,
    placements: groundedPlacements,
    applyPalette,
  };
}
