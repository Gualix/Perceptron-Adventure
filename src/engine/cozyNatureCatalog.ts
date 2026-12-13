import * as THREE from 'three';

/**
 * Canonical Cozy Low Poly Nature Material Palette (strictly matte PBR, 0 emissive, 0 PointLight).
 * Directly calibrated to the reference sheet ("Paleta de Materiales Referencial"):
 * - 3-tier warm lavender-slate rock tones (sunlit light / mid bevel / deep crevice)
 * - Lush sunlit lime-to-olive moss, warm ochre earth, grooved chestnut bark & heartwood rings
 * - Broadleaf, golden autumn, sakura blossom, alpine pine, red orchard apple & matte cyan rune accents
 */
export const COZY_NATURE_PALETTE = {
  stoneLight: '#afa5a9',
  stoneMid: '#857c85',
  stoneDark: '#5d5864',
  stoneCrack: '#3d3945',
  mossBright: '#8ec434',
  mossMid: '#6a9929',
  mossDark: '#476e1f',
  earthWarm: '#b88047',
  earthDeep: '#8c5e33',
  barkLight: '#8e5b34',
  barkMid: '#744827',
  barkDark: '#4e2f18',
  hollowInner: '#2a190d',
  heartwoodLight: '#deb075',
  heartwoodRing: '#bc864c',
  mushroomCap: '#d44134',
  mushroomCapShade: '#ab2d23',
  mushroomSpot: '#f6eedc',
  mushroomStem: '#ebd9b8',
  runeCyan: '#5bc9db',
  runeOutline: '#385266',
  grassLight: '#89ba38',
  grassDark: '#4f7a25',
  daisyPetal: '#f7f3e8',
  yellowFlower: '#f4c83c',
  lavenderMid: '#9268cf',
  lavenderTip: '#b794ec',
  appleRed: '#d64137',
  appleHighlight: '#ee6a52',
  appleShade: '#9e2620',
} as const;

export type CozyRockArchetype =
  | 'small'
  | 'medium'
  | 'large'
  | 'mossy'
  | 'clustered'
  | 'flat'
  | 'irregular'
  | 'cracked'
  | 'border'
  | 'stacked';

export type CozyRockCompositionKind =
  | 'rock_lavender_cluster'
  | 'rock_flower_cluster'
  | 'stepping_cluster'
  | 'mossy_rock_mound'
  | 'runic_monolith';

export type CozyWoodArchetype =
  'simple_log' | 'log_pile' | 'hollow_log' | 'mossy_log' | 'stump' | 'detailed_stump';

export type CozyTreeCanopyArchetype =
  'frondoso' | 'otonal' | 'florido' | 'florido_crema' | 'frutal';

export const COZY_ROCK_ARCHETYPES: readonly CozyRockArchetype[] = [
  'small',
  'medium',
  'large',
  'mossy',
  'clustered',
  'flat',
  'irregular',
  'cracked',
  'border',
  'stacked',
] as const;

export const COZY_ROCK_COMPOSITIONS: readonly CozyRockCompositionKind[] = [
  'rock_lavender_cluster',
  'rock_flower_cluster',
  'stepping_cluster',
  'mossy_rock_mound',
  'runic_monolith',
] as const;

export const COZY_WOOD_ARCHETYPES: readonly CozyWoodArchetype[] = [
  'simple_log',
  'log_pile',
  'hollow_log',
  'mossy_log',
  'stump',
  'detailed_stump',
] as const;

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

/**
 * Merges an array of non-indexed or indexed BufferGeometries that all carry
 * `position`, `normal`, and `color` attributes into one flat-shaded static BufferGeometry,
 * disposing every intermediate part cleanly.
 */
export function mergeCozyColoredParts(
  parts: THREE.BufferGeometry[]
): THREE.BufferGeometry {
  const nonIndexedParts = parts.map((p) => {
    const g = p.index ? p.toNonIndexed() : p;
    if (g !== p) p.dispose();
    if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }
    if (!g.getAttribute('color')) {
      const count = g.getAttribute('position').count;
      const arr = new Float32Array(count * 3);
      arr.fill(1);
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    }
    return g;
  });

  let totalVerts = 0;
  for (const g of nonIndexedParts) {
    totalVerts += g.getAttribute('position').count;
  }

  const posOut = new Float32Array(totalVerts * 3);
  const normOut = new Float32Array(totalVerts * 3);
  const colOut = new Float32Array(totalVerts * 3);

  let offset = 0;
  for (const g of nonIndexedParts) {
    const pAttr = g.getAttribute('position') as THREE.BufferAttribute;
    const nAttr = g.getAttribute('normal') as THREE.BufferAttribute;
    const cAttr = g.getAttribute('color') as THREE.BufferAttribute;
    posOut.set(pAttr.array as Float32Array, offset * 3);
    normOut.set(nAttr.array as Float32Array, offset * 3);
    colOut.set(cAttr.array as Float32Array, offset * 3);
    offset += pAttr.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(posOut, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normOut, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(colOut, 3));
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

function paintSolidPart(geo: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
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

/**
 * Colors every flat triangle of a rock or organic mesh by its face normal & vertical height,
 * recreating the warm-sunlit top planes, mid lavender-slate bevels, and deep base shadow
 * shown in the Cozy reference sheet.
 */
function shadeByFaceNormalAndHeight(
  geo: THREE.BufferGeometry,
  lightHex: string,
  midHex: string,
  darkHex: string,
  minY: number,
  maxY: number,
  sunDir = new THREE.Vector3(0.45, 0.82, 0.35).normalize()
): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  g.computeVertexNormals();

  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const norm = g.getAttribute('normal') as THREE.BufferAttribute;
  const cols = new Float32Array(pos.count * 3);

  const cLight = new THREE.Color(lightHex);
  const cMid = new THREE.Color(midHex);
  const cDark = new THREE.Color(darkHex);
  const tmp = new THREE.Color();
  const triNorm = new THREE.Vector3();
  const spanY = Math.max(0.05, maxY - minY);

  for (let i = 0; i < pos.count; i += 3) {
    triNorm
      .set(
        (norm.getX(i) + norm.getX(i + 1) + norm.getX(i + 2)) / 3,
        (norm.getY(i) + norm.getY(i + 1) + norm.getY(i + 2)) / 3,
        (norm.getZ(i) + norm.getZ(i + 1) + norm.getZ(i + 2)) / 3
      )
      .normalize();
    const avgY = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    const hT = THREE.MathUtils.clamp((avgY - minY) / spanY, 0, 1);
    const sunDot = THREE.MathUtils.clamp(triNorm.dot(sunDir) * 0.5 + 0.5, 0, 1);
    const upBias = THREE.MathUtils.clamp(triNorm.y * 0.5 + 0.5, 0, 1);
    const shade = THREE.MathUtils.clamp(
      sunDot * 0.48 + upBias * 0.28 + hT * 0.32 - 0.08,
      0,
      1
    );

    if (shade >= 0.54) {
      tmp.copy(cMid).lerp(cLight, (shade - 0.54) / 0.46);
    } else {
      tmp.copy(cDark).lerp(cMid, shade / 0.54);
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
 * Core procedural faceted Cozy boulder builder:
 * Deforms a low-poly polyhedron into crisp beveled stone planes with a grounded buried base
 * and deterministic warm-lavender-slate per-face shading.
 */
function sculptFacetedBoulder(
  rx: number,
  ry: number,
  rz: number,
  seed: number,
  options?: {
    detail?: 0 | 1;
    flatTop?: number;
    craggy?: number;
    buryDepth?: number;
    lightHex?: string;
    midHex?: string;
    darkHex?: string;
  }
): THREE.BufferGeometry {
  const rand = seededRand(seed);
  const detail = options?.detail ?? 1;
  const flatTop = options?.flatTop ?? 0.14;
  const craggy = options?.craggy ?? 0.22;
  const buryDepth = options?.buryDepth ?? 0.08;

  const base =
    detail === 1
      ? new THREE.IcosahedronGeometry(1, 1)
      : new THREE.DodecahedronGeometry(1, 0);

  const p1 = rand() * Math.PI * 2;
  const p2 = rand() * Math.PI * 2;
  const p3 = rand() * Math.PI * 2;

  const pos = base.getAttribute('position') as THREE.BufferAttribute;
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < pos.count; i += 1) {
    const ux = pos.getX(i);
    const uy = pos.getY(i);
    const uz = pos.getZ(i);
    const ang = Math.atan2(uz, ux);

    // Chiseled angular plane modulation
    const facetNoise =
      Math.sin(ux * 2.9 + p1) * Math.cos(uz * 2.5 + p2) * craggy +
      Math.sin(uy * 3.4 + ang * 2.0 + p3) * (craggy * 0.55);

    const radialScale = 1.0 + facetNoise;
    let x = ux * rx * radialScale;
    let z = uz * rz * radialScale;
    let y = uy * ry * (1.0 + facetNoise * 0.52);

    // Broaden skirt near bottom and flatten underbelly so boulders anchor solidly
    if (uy < -0.15) {
      const lowT = THREE.MathUtils.clamp((-uy - 0.15) / 0.85, 0, 1);
      x *= 1.0 + lowT * 0.16;
      z *= 1.0 + lowT * 0.16;
      y = Math.max(-ry * 0.42, y * 0.65);
    }

    // Subtle tabletop bevel on crown matching reference flat upper rock faces
    if (uy > 0.45 && flatTop > 0) {
      const topT = THREE.MathUtils.clamp((uy - 0.45) / 0.55, 0, 1);
      y -= topT * ry * flatTop;
    }

    // Shift bottom to tuck below y = 0
    y += ry * 0.42 - buryDepth;

    pos.setXYZ(i, x, y, z);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  return shadeByFaceNormalAndHeight(
    base,
    options?.lightHex ?? COZY_NATURE_PALETTE.stoneLight,
    options?.midHex ?? COZY_NATURE_PALETTE.stoneMid,
    options?.darkHex ?? COZY_NATURE_PALETTE.stoneDark,
    minY,
    maxY
  );
}

/**
 * Sculpts a thick pillowed moss cap draped naturally over the crest of a rock or log,
 * featuring sunlit lime upper facets and shadowed olive overhanging lips.
 */
function buildMossCapPart(
  rx: number,
  ry: number,
  rz: number,
  yCenter: number,
  seed: number,
  offsetX = 0,
  offsetZ = 0
): THREE.BufferGeometry {
  const rand = seededRand(seed);
  const pA = rand() * Math.PI * 2;
  const pB = rand() * Math.PI * 2;
  const cap = new THREE.IcosahedronGeometry(1, 1);
  const pos = cap.getAttribute('position') as THREE.BufferAttribute;
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < pos.count; i += 1) {
    const ux = pos.getX(i);
    const uy = pos.getY(i);
    const uz = pos.getZ(i);
    const ang = Math.atan2(uz, ux);
    const lobe = 1.0 + Math.sin(ang * 3 + pA) * 0.16 + Math.cos(ang * 5 + pB) * 0.08;
    const droop = uy < 0.05 ? -Math.abs(Math.sin(ang * 4 + pA)) * ry * 0.65 : 0;
    const x = offsetX + ux * rx * lobe;
    const z = offsetZ + uz * rz * lobe;
    const y = yCenter + (uy > 0 ? uy * ry : uy * ry * 0.35) + droop;
    pos.setXYZ(i, x, y, z);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  return shadeByFaceNormalAndHeight(
    cap,
    COZY_NATURE_PALETTE.mossBright,
    COZY_NATURE_PALETTE.mossMid,
    COZY_NATURE_PALETTE.mossDark,
    minY,
    maxY
  );
}

/**
 * Sculpts an iconic Cozy red-capped white-spotted mushroom (Amanita) cluster for logs & stumps.
 */
function buildAmanitaMushroomParts(
  x: number,
  y: number,
  z: number,
  scale: number,
  leanX: number,
  leanZ: number
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];

  // Creamy tapered stem
  const stem = new THREE.CylinderGeometry(0.024 * scale, 0.036 * scale, 0.11 * scale, 6);
  stem.translate(0, 0.05 * scale, 0);
  stem.rotateX(leanX);
  stem.rotateZ(leanZ);
  stem.translate(x, y, z);
  parts.push(paintSolidPart(stem, COZY_NATURE_PALETTE.mushroomStem));

  // Beveled red toadstool dome
  const cap = new THREE.CylinderGeometry(0.018 * scale, 0.082 * scale, 0.068 * scale, 7);
  cap.translate(0, 0.125 * scale, 0);
  cap.rotateX(leanX);
  cap.rotateZ(leanZ);
  cap.translate(x, y, z);
  parts.push(
    shadeByFaceNormalAndHeight(
      cap,
      COZY_NATURE_PALETTE.mushroomCap,
      COZY_NATURE_PALETTE.mushroomCap,
      COZY_NATURE_PALETTE.mushroomCapShade,
      y + 0.08 * scale,
      y + 0.17 * scale
    )
  );

  // 4 tiny ivory spots perched cleanly on the cap dome
  const spotSpecs: readonly [number, number, number][] = [
    [0.034, 0.132, 0.024],
    [-0.032, 0.134, 0.02],
    [0.008, 0.142, -0.034],
    [-0.018, 0.152, -0.005],
  ];
  for (const [sx, sy, sz] of spotSpecs) {
    const spot = new THREE.OctahedronGeometry(0.014 * scale, 0);
    spot.scale(1.15, 0.62, 1.15);
    spot.translate(sx * scale, sy * scale, sz * scale);
    spot.rotateX(leanX);
    spot.rotateZ(leanZ);
    spot.translate(x, y, z);
    parts.push(paintSolidPart(spot, COZY_NATURE_PALETTE.mushroomSpot));
  }

  return parts;
}

/**
 * Sculpts a small fanned Low Poly grass tuft anchored around rocks, logs & stumps.
 */
function buildMicroGrassTuftParts(
  x: number,
  y: number,
  z: number,
  scale: number,
  seed: number
): THREE.BufferGeometry[] {
  const rand = seededRand(seed);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + rand() * 0.45;
    const h = (0.18 + rand() * 0.1) * scale;
    const blade = new THREE.ConeGeometry(0.036 * scale, h, 3);
    blade.translate(0, h * 0.45, 0);
    blade.rotateZ(0.28 + rand() * 0.18);
    blade.rotateY(a);
    blade.translate(
      x + Math.cos(a) * 0.04 * scale,
      y - 0.02,
      z + Math.sin(a) * 0.04 * scale
    );
    parts.push(
      shadeByFaceNormalAndHeight(
        blade,
        COZY_NATURE_PALETTE.grassLight,
        COZY_NATURE_PALETTE.grassLight,
        COZY_NATURE_PALETTE.grassDark,
        y - 0.02,
        y + h
      )
    );
  }
  return parts;
}

/**
 * Sculpts a tiny Low Poly wildflower (white daisy or yellow blossom) anchored at rock/stump bases.
 */
function buildMicroWildflowerParts(
  x: number,
  y: number,
  z: number,
  scale: number,
  petalHex: string
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const stemH = 0.16 * scale;
  const stem = new THREE.CylinderGeometry(0.01 * scale, 0.014 * scale, stemH, 4);
  stem.translate(x, y + stemH * 0.44, z);
  parts.push(paintSolidPart(stem, COZY_NATURE_PALETTE.grassDark));

  for (let p = 0; p < 5; p += 1) {
    const a = (p / 5) * Math.PI * 2;
    const petal = new THREE.OctahedronGeometry(0.032 * scale, 0);
    petal.scale(1.2, 0.35, 0.8);
    petal.rotateY(a);
    petal.translate(
      x + Math.cos(a) * 0.036 * scale,
      y + stemH * 0.92,
      z + Math.sin(a) * 0.036 * scale
    );
    parts.push(paintSolidPart(petal, petalHex));
  }
  const core = new THREE.OctahedronGeometry(0.022 * scale, 0);
  core.translate(x, y + stemH * 0.96, z);
  parts.push(paintSolidPart(core, '#e89d22'));
  return parts;
}

/**
 * Sculpts a violet lavender spike cluster for `rock_lavender_cluster`.
 */
function buildMicroLavenderSpikeParts(
  x: number,
  y: number,
  z: number,
  scale: number
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const stalks: readonly [number, number, number, number][] = [
    [0, 0, 0.42, 0.06],
    [0.09, 0.05, 0.34, -0.14],
    [-0.08, -0.04, 0.36, 0.15],
  ];
  for (const [ox, oz, h, tilt] of stalks) {
    const stem = new THREE.CylinderGeometry(0.012 * scale, 0.018 * scale, h * scale, 4);
    stem.translate(0, h * scale * 0.45, 0);
    stem.rotateZ(tilt);
    stem.translate(x + ox * scale, y - 0.02, z + oz * scale);
    parts.push(paintSolidPart(stem, COZY_NATURE_PALETTE.grassDark));

    for (let t = 0; t < 3; t += 1) {
      const bud = new THREE.OctahedronGeometry((0.052 - t * 0.011) * scale, 0);
      bud.scale(0.85, 1.35, 0.85);
      bud.translate(0, h * scale * (0.52 + t * 0.2), 0);
      bud.rotateZ(tilt);
      bud.translate(x + ox * scale, y - 0.02, z + oz * scale);
      parts.push(
        paintSolidPart(
          bud,
          t === 2 ? COZY_NATURE_PALETTE.lavenderTip : COZY_NATURE_PALETTE.lavenderMid
        )
      );
    }
  }
  return parts;
}

// ============================================================================
// 1. ROCK ARCHETYPES (10 CANONICAL TYPES FROM THE REFERENCE SHEET)
// ============================================================================

/**
 * Builds any of the 10 canonical rock archetypes from the reference sheet ("Piedras / Rocas"):
 * `small`, `medium`, `large`, `mossy`, `clustered`, `flat`, `irregular`, `cracked`, `border`, `stacked`.
 */
export function buildCozyRockArchetype(
  kind: CozyRockArchetype,
  seed = 101
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  switch (kind) {
    case 'small': {
      // Pair of small rounded-faceted meadow stones (Roca pequeña)
      const main = sculptFacetedBoulder(0.32, 0.22, 0.27, seed + 1, {
        detail: 0,
        flatTop: 0.16,
        craggy: 0.16,
        buryDepth: 0.05,
      });
      main.translate(-0.08, 0, 0.02);
      parts.push(main);

      const companion = sculptFacetedBoulder(0.18, 0.13, 0.16, seed + 7, {
        detail: 0,
        flatTop: 0.12,
        craggy: 0.15,
        buryDepth: 0.04,
      });
      companion.translate(0.24, -0.01, 0.08);
      parts.push(companion);
      break;
    }

    case 'medium': {
      // Chunky single beveled boulder (Roca mediana)
      parts.push(
        sculptFacetedBoulder(0.56, 0.39, 0.48, seed + 11, {
          detail: 1,
          flatTop: 0.22,
          craggy: 0.18,
          buryDepth: 0.08,
        })
      );
      break;
    }

    case 'large': {
      // Dramatic multi-faceted hero boulder (Roca grande)
      parts.push(
        sculptFacetedBoulder(0.78, 0.68, 0.66, seed + 23, {
          detail: 1,
          flatTop: 0.14,
          craggy: 0.24,
          buryDepth: 0.12,
        })
      );
      break;
    }

    case 'mossy': {
      // Faceted boulder crowned with lush two-tone overhanging moss cap (Roca con musgo)
      parts.push(
        sculptFacetedBoulder(0.68, 0.5, 0.58, seed + 31, {
          detail: 1,
          flatTop: 0.2,
          craggy: 0.18,
          buryDepth: 0.1,
        })
      );
      parts.push(buildMossCapPart(0.54, 0.17, 0.45, 0.55, seed + 37, -0.02, 0.02));
      parts.push(buildMossCapPart(0.26, 0.1, 0.22, 0.46, seed + 41, 0.28, 0.16));
      break;
    }

    case 'clustered': {
      // Tri-rock formation with moss cap & nestled meadow grass (Roca agrupada)
      const tall = sculptFacetedBoulder(0.46, 0.52, 0.42, seed + 51, {
        detail: 1,
        flatTop: 0.12,
        craggy: 0.26,
        buryDepth: 0.09,
      });
      tall.translate(0.05, 0, -0.08);
      parts.push(tall);

      const left = sculptFacetedBoulder(0.32, 0.26, 0.28, seed + 53, {
        detail: 0,
        flatTop: 0.15,
        craggy: 0.2,
        buryDepth: 0.06,
      });
      left.translate(-0.42, -0.02, 0.14);
      parts.push(left);

      const right = sculptFacetedBoulder(0.3, 0.24, 0.26, seed + 59, {
        detail: 0,
        flatTop: 0.18,
        craggy: 0.18,
        buryDepth: 0.06,
      });
      right.translate(0.38, -0.02, 0.2);
      parts.push(right);

      parts.push(buildMossCapPart(0.22, 0.08, 0.19, 0.26, seed + 61, -0.38, 0.14));
      parts.push(...buildMicroGrassTuftParts(0.5, 0.0, -0.04, 1.05, seed + 63));
      parts.push(...buildMicroGrassTuftParts(-0.18, 0.0, 0.34, 0.85, seed + 67));
      break;
    }

    case 'flat': {
      // Wide beveled flat slab / resting rock (Roca plana)
      parts.push(
        sculptFacetedBoulder(0.74, 0.24, 0.6, seed + 71, {
          detail: 1,
          flatTop: 0.42,
          craggy: 0.12,
          buryDepth: 0.06,
        })
      );
      break;
    }

    case 'irregular': {
      // Craggy angular asymmetric outcrop (Roca irregular)
      const main = sculptFacetedBoulder(0.56, 0.58, 0.46, seed + 81, {
        detail: 1,
        flatTop: 0.04,
        craggy: 0.34,
        buryDepth: 0.1,
      });
      main.rotateY(0.45);
      parts.push(main);

      const spur = sculptFacetedBoulder(0.32, 0.34, 0.28, seed + 83, {
        detail: 0,
        flatTop: 0.05,
        craggy: 0.32,
        buryDepth: 0.07,
      });
      spur.translate(0.34, -0.04, 0.16);
      parts.push(spur);
      break;
    }

    case 'cracked': {
      // Faceted boulder with carved dark fissure channels across top & front faces (Roca con grietas)
      parts.push(
        sculptFacetedBoulder(0.66, 0.5, 0.56, seed + 91, {
          detail: 1,
          flatTop: 0.18,
          craggy: 0.2,
          buryDepth: 0.09,
        })
      );
      // 3 crisp beveled dark crevice strips nestled tight against the boulder contour
      const crackA = new THREE.BoxGeometry(0.052, 0.36, 0.042);
      crackA.rotateZ(0.38);
      crackA.rotateX(-0.24);
      crackA.translate(-0.08, 0.44, 0.39);
      parts.push(paintSolidPart(crackA, COZY_NATURE_PALETTE.stoneCrack));

      const crackB = new THREE.BoxGeometry(0.046, 0.3, 0.04);
      crackB.rotateZ(-0.56);
      crackB.rotateX(-0.34);
      crackB.translate(0.14, 0.49, 0.31);
      parts.push(paintSolidPart(crackB, COZY_NATURE_PALETTE.stoneCrack));

      const crackC = new THREE.BoxGeometry(0.04, 0.24, 0.038);
      crackC.rotateZ(0.85);
      crackC.rotateX(-0.55);
      crackC.translate(-0.22, 0.32, 0.42);
      parts.push(paintSolidPart(crackC, COZY_NATURE_PALETTE.stoneCrack));
      break;
    }

    case 'border': {
      // Paired beveled rectangular curb / border blocks (Roca de borde)
      const makeBlock = (
        w: number,
        h: number,
        d: number,
        ox: number,
        oz: number,
        ry: number
      ) => {
        const g = new THREE.BoxGeometry(w, h, d, 2, 2, 2);
        const pos = g.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i += 1) {
          const x = pos.getX(i);
          const y = pos.getY(i);
          const z = pos.getZ(i);
          const topTaper = y > h * 0.25 ? 0.9 : 1.04;
          pos.setXYZ(i, x * topTaper, y + h * 0.38, z * topTaper);
        }
        g.rotateY(ry);
        g.translate(ox, 0, oz);
        return shadeByFaceNormalAndHeight(
          g,
          COZY_NATURE_PALETTE.stoneLight,
          COZY_NATURE_PALETTE.stoneMid,
          COZY_NATURE_PALETTE.stoneDark,
          -0.06,
          h
        );
      };
      parts.push(makeBlock(0.46, 0.28, 0.34, -0.24, 0.04, 0.08));
      parts.push(makeBlock(0.44, 0.26, 0.32, 0.25, -0.04, -0.06));
      break;
    }

    case 'stacked': {
      // 4-tier balanced zen cairn (Rocas apiladas)
      const tiers: readonly [number, number, number, number, number, number][] = [
        [0.44, 0.14, 0.38, 0.0, 0.0, 0.0],
        [0.34, 0.12, 0.29, 0.03, 0.2, -0.02],
        [0.24, 0.1, 0.21, -0.02, 0.37, 0.02],
        [0.14, 0.085, 0.13, 0.01, 0.52, -0.01],
      ];
      tiers.forEach(([rx, ry, rz, ox, oy, oz], idx) => {
        const stone = sculptFacetedBoulder(rx, ry, rz, seed + 120 + idx * 13, {
          detail: 0,
          flatTop: 0.38,
          craggy: 0.12,
          buryDepth: idx === 0 ? 0.04 : 0.0,
        });
        stone.rotateY(idx * 0.85);
        stone.translate(ox, oy, oz);
        parts.push(stone);
      });
      break;
    }
  }

  return mergeCozyColoredParts(parts);
}

// ============================================================================
// 2. SPECIAL ROCK & MICRO-DIORAMA COMPOSITIONS (5 VARIATIONS FROM REFERENCE)
// ============================================================================

/**
 * Builds the 5 additional decorative rock compositions from "Variaciones y Detalles Adicionales":
 * - `rock_lavender_cluster`: rock group + violet lavender spikes + meadow grass
 * - `rock_flower_cluster`: rock group + yellow wildflowers + white daisies + grass
 * - `stepping_cluster`: organic 5-stone stepping cluster with mossy tufts
 * - `mossy_rock_mound`: warm earthen mossy mound studded with faceted rocks + grass
 * - `runic_monolith`: standing carved monolith with matte cyan spiral rune + flanking rocks
 */
export function buildCozyRockComposition(
  kind: CozyRockCompositionKind,
  seed = 303
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  switch (kind) {
    case 'rock_lavender_cluster': {
      parts.push(
        sculptFacetedBoulder(0.48, 0.36, 0.4, seed + 1, {
          detail: 1,
          flatTop: 0.18,
          craggy: 0.2,
          buryDepth: 0.07,
        })
      );
      const side = sculptFacetedBoulder(0.28, 0.22, 0.24, seed + 5, {
        detail: 0,
        buryDepth: 0.05,
      });
      side.translate(-0.44, -0.01, 0.16);
      parts.push(side);
      parts.push(...buildMicroLavenderSpikeParts(0.46, 0.0, -0.08, 1.12));
      parts.push(...buildMicroGrassTuftParts(-0.22, 0.0, 0.36, 1.0, seed + 11));
      parts.push(...buildMicroGrassTuftParts(0.24, 0.0, 0.32, 0.9, seed + 13));
      break;
    }

    case 'rock_flower_cluster': {
      parts.push(
        sculptFacetedBoulder(0.46, 0.34, 0.38, seed + 21, {
          detail: 1,
          flatTop: 0.2,
          craggy: 0.18,
          buryDepth: 0.07,
        })
      );
      const low = sculptFacetedBoulder(0.24, 0.17, 0.22, seed + 23, {
        detail: 0,
        buryDepth: 0.05,
      });
      low.translate(0.4, -0.02, 0.16);
      parts.push(low);
      parts.push(
        ...buildMicroWildflowerParts(
          0.32,
          0.0,
          -0.18,
          1.15,
          COZY_NATURE_PALETTE.yellowFlower
        )
      );
      parts.push(
        ...buildMicroWildflowerParts(
          0.48,
          0.0,
          -0.02,
          1.0,
          COZY_NATURE_PALETTE.yellowFlower
        )
      );
      parts.push(
        ...buildMicroWildflowerParts(
          -0.34,
          0.0,
          0.24,
          1.05,
          COZY_NATURE_PALETTE.daisyPetal
        )
      );
      parts.push(...buildMicroGrassTuftParts(-0.42, 0.0, -0.04, 1.0, seed + 29));
      break;
    }

    case 'stepping_cluster': {
      const slabs: readonly [number, number, number, number, number][] = [
        [0.0, 0.0, 0.34, 0.28, 0.2],
        [-0.44, -0.18, 0.26, 0.22, 0.9],
        [0.42, -0.16, 0.24, 0.2, -0.5],
        [-0.22, 0.38, 0.25, 0.2, 1.4],
        [0.36, 0.34, 0.28, 0.22, -1.1],
      ];
      slabs.forEach(([sx, sz, rx, rz, ry], idx) => {
        const s = sculptFacetedBoulder(rx, 0.085, rz, seed + 40 + idx * 7, {
          detail: 0,
          flatTop: 0.48,
          craggy: 0.1,
          buryDepth: 0.03,
        });
        s.rotateY(ry);
        s.translate(sx, 0, sz);
        parts.push(s);
      });
      parts.push(...buildMicroGrassTuftParts(-0.56, 0.0, 0.18, 0.72, seed + 77));
      parts.push(...buildMicroGrassTuftParts(0.54, 0.0, 0.08, 0.68, seed + 79));
      break;
    }

    case 'mossy_rock_mound': {
      // Warm earthy-mossy hillock embedded with clustered boulders (Montículo con rocas)
      const mound = new THREE.CylinderGeometry(0.52, 0.96, 0.34, 9);
      mound.translate(0, 0.12, 0);
      parts.push(
        shadeByFaceNormalAndHeight(
          mound,
          COZY_NATURE_PALETTE.mossBright,
          COZY_NATURE_PALETTE.mossMid,
          COZY_NATURE_PALETTE.earthWarm,
          -0.05,
          0.32
        )
      );

      const core = sculptFacetedBoulder(0.5, 0.42, 0.44, seed + 91, {
        detail: 1,
        flatTop: 0.16,
        craggy: 0.22,
        buryDepth: 0.05,
      });
      core.translate(0.02, 0.14, -0.04);
      parts.push(core);

      const flankA = sculptFacetedBoulder(0.28, 0.24, 0.24, seed + 93, {
        detail: 0,
        buryDepth: 0.04,
      });
      flankA.translate(-0.46, 0.04, 0.22);
      parts.push(flankA);

      const flankB = sculptFacetedBoulder(0.26, 0.2, 0.22, seed + 97, {
        detail: 0,
        buryDepth: 0.04,
      });
      flankB.translate(0.42, 0.02, 0.26);
      parts.push(flankB);

      parts.push(buildMossCapPart(0.32, 0.11, 0.26, 0.56, seed + 101, -0.02, -0.02));
      parts.push(...buildMicroGrassTuftParts(-0.62, 0.02, -0.14, 1.0, seed + 103));
      parts.push(...buildMicroGrassTuftParts(0.58, 0.02, -0.18, 0.95, seed + 107));
      break;
    }

    case 'runic_monolith': {
      // Standing carved monolith flanked by boulders with matte cyan spiral rune (Rocas decorativas)
      const pillar = new THREE.CylinderGeometry(0.3, 0.46, 1.18, 6, 3);
      const pPos = pillar.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pPos.count; i += 1) {
        const px = pPos.getX(i);
        const py = pPos.getY(i);
        const pz = pPos.getZ(i);
        const topBevel = py > 0.36 ? 0.72 : 1.0;
        // Flatten front/back slightly into a carved menhir slab
        pPos.setXYZ(i, px * 1.12 * topBevel, py + 0.5, pz * 0.66 * topBevel);
      }
      parts.push(
        shadeByFaceNormalAndHeight(
          pillar,
          COZY_NATURE_PALETTE.stoneLight,
          COZY_NATURE_PALETTE.stoneMid,
          COZY_NATURE_PALETTE.stoneDark,
          -0.08,
          1.12
        )
      );

      // Flanking support boulders
      const leftStone = sculptFacetedBoulder(0.3, 0.34, 0.26, seed + 131, {
        detail: 0,
        craggy: 0.24,
        buryDepth: 0.07,
      });
      leftStone.translate(-0.46, 0, 0.08);
      parts.push(leftStone);

      const rightStone = sculptFacetedBoulder(0.28, 0.28, 0.24, seed + 137, {
        detail: 0,
        craggy: 0.22,
        buryDepth: 0.07,
      });
      rightStone.translate(0.45, -0.02, 0.12);
      parts.push(rightStone);

      // Matte mineral cyan carved spiral rune on BOTH front (+Z) and back (-Z) faces
      const runeSegments: readonly [number, number, number, number, number][] = [
        // [cx, cy, lenX, lenY, rotZ] forming an iconic stylized spiral glyph
        [0.0, 0.74, 0.19, 0.036, 0.08],
        [0.085, 0.66, 0.036, 0.18, -0.06],
        [0.0, 0.57, 0.18, 0.036, -0.08],
        [-0.082, 0.64, 0.036, 0.15, 0.05],
        [-0.015, 0.68, 0.1, 0.032, 0.04],
        [0.025, 0.64, 0.032, 0.075, -0.04],
      ];
      for (const side of [1, -1] as const) {
        const zBase = side * 0.255;
        // Dark carved inset tablet behind the rune
        const inset = new THREE.BoxGeometry(0.25, 0.26, 0.022);
        inset.translate(0, 0.655, zBase);
        parts.push(paintSolidPart(inset, COZY_NATURE_PALETTE.runeOutline));

        for (const [rx, ry, lx, ly, rz] of runeSegments) {
          const bar = new THREE.BoxGeometry(lx, ly, 0.026);
          bar.rotateZ(rz * side);
          bar.translate(rx * side, ry, zBase + side * 0.012);
          parts.push(paintSolidPart(bar, COZY_NATURE_PALETTE.runeCyan));
        }
      }

      parts.push(buildMossCapPart(0.22, 0.08, 0.18, 0.34, seed + 141, -0.45, 0.08));
      parts.push(...buildMicroGrassTuftParts(0.56, 0.0, -0.02, 0.95, seed + 143));
      break;
    }
  }

  return mergeCozyColoredParts(parts);
}

// ============================================================================
// 3. WOOD, LOGS, LOG PILES, HOLLOW LOGS & DETAILED STUMPS (REFERENCE SHEET)
// ============================================================================

/**
 * Sculpts a grooved bark log body along the X axis with warm concentric cut heartwood caps.
 */
function buildGroovedLogSegmentParts(
  length: number,
  radiusA: number,
  radiusB: number,
  seed: number,
  options?: {
    hollow?: boolean;
    addBranchStub?: boolean;
  }
): THREE.BufferGeometry[] {
  const rand = seededRand(seed);
  const parts: THREE.BufferGeometry[] = [];
  const radialSegs = 10;
  const lenSegs = 4;

  if (!options?.hollow) {
    // Solid fluted bark cylinder with vertical (longitudinal) bark ridges & slight organic bow
    const outer = new THREE.CylinderGeometry(
      radiusA,
      radiusB,
      length,
      radialSegs,
      lenSegs,
      true
    );
    const pos = outer.getAttribute('position') as THREE.BufferAttribute;
    const phase = rand() * Math.PI * 2;
    for (let i = 0; i < pos.count; i += 1) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const ang = Math.atan2(vz, vx);
      const groove =
        1.0 + Math.sin(ang * 5.0 + phase) * 0.075 + Math.cos(ang * 10.0) * 0.028;
      const bow = Math.sin((vy / length + 0.5) * Math.PI) * 0.032;
      pos.setXYZ(i, vx * groove + bow, vy, vz * groove);
    }
    outer.rotateZ(Math.PI * 0.5);
    parts.push(
      shadeByFaceNormalAndHeight(
        outer,
        COZY_NATURE_PALETTE.barkLight,
        COZY_NATURE_PALETTE.barkMid,
        COZY_NATURE_PALETTE.barkDark,
        -Math.max(radiusA, radiusB),
        Math.max(radiusA, radiusB)
      )
    );

    // Cut heartwood ends + concentric growth rings
    for (const [sign, r] of [
      [-1, radiusA],
      [1, radiusB],
    ] as const) {
      const outerDisc = new THREE.CylinderGeometry(r * 0.94, r * 0.94, 0.024, radialSegs);
      outerDisc.rotateZ(Math.PI * 0.5);
      outerDisc.translate(sign * (length * 0.5 - 0.004), 0, 0);
      parts.push(paintSolidPart(outerDisc, COZY_NATURE_PALETTE.heartwoodLight));

      const ringMid = new THREE.CylinderGeometry(r * 0.62, r * 0.62, 0.028, 8);
      ringMid.rotateZ(Math.PI * 0.5);
      ringMid.translate(sign * (length * 0.5 + 0.002), 0, 0);
      parts.push(paintSolidPart(ringMid, COZY_NATURE_PALETTE.heartwoodRing));

      const pith = new THREE.CylinderGeometry(r * 0.28, r * 0.28, 0.03, 6);
      pith.rotateZ(Math.PI * 0.5);
      pith.translate(sign * (length * 0.5 + 0.005), 0, 0);
      parts.push(paintSolidPart(pith, COZY_NATURE_PALETTE.heartwoodLight));
    }
  } else {
    // True HOLLOW log (Tronco hueco): thick grooved outer bark shell + dark recessed inner tube + cut rim!
    const wallThick = 0.068;
    const outer = new THREE.CylinderGeometry(
      radiusA,
      radiusB,
      length,
      radialSegs,
      lenSegs,
      true
    );
    const oPos = outer.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < oPos.count; i += 1) {
      const vx = oPos.getX(i);
      const vy = oPos.getY(i);
      const vz = oPos.getZ(i);
      const ang = Math.atan2(vz, vx);
      const groove = 1.0 + Math.sin(ang * 5.0 + 0.4) * 0.08;
      // Slightly organic uneven cut edge on ends
      const chip = Math.abs(vy) > length * 0.4 ? Math.sin(ang * 3.0) * 0.05 : 0;
      oPos.setXYZ(i, vx * groove, vy + chip, vz * groove);
    }
    outer.rotateZ(Math.PI * 0.5);
    parts.push(
      shadeByFaceNormalAndHeight(
        outer,
        COZY_NATURE_PALETTE.barkLight,
        COZY_NATURE_PALETTE.barkMid,
        COZY_NATURE_PALETTE.barkDark,
        -radiusB,
        radiusB
      )
    );

    // Inverted inner dark cavity cylinder (visible when peering into either open end!)
    const inner = new THREE.CylinderGeometry(
      radiusA - wallThick,
      radiusB - wallThick,
      length * 0.99,
      radialSegs,
      1,
      true
    );
    // Flip winding order so normals point INWARD into the hollow tunnel
    const idx = inner.getIndex();
    if (idx) {
      for (let i = 0; i < idx.count; i += 3) {
        const b = idx.getX(i + 1);
        const c = idx.getX(i + 2);
        idx.setX(i + 1, c);
        idx.setX(i + 2, b);
      }
    }
    inner.rotateZ(Math.PI * 0.5);
    parts.push(paintSolidPart(inner, COZY_NATURE_PALETTE.hollowInner));

    // Thick wood end rims connecting outer bark to inner cavity
    for (const [sign, r] of [
      [-1, radiusA],
      [1, radiusB],
    ] as const) {
      const rim = new THREE.RingGeometry(r - wallThick, r * 0.98, radialSegs, 1);
      rim.rotateY(sign > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
      rim.translate(sign * (length * 0.495), 0, 0);
      parts.push(paintSolidPart(rim, COZY_NATURE_PALETTE.heartwoodLight));
    }

    // Deep dark core baffle at midpoint so shadow inside cavity always reads rich and dark
    const coreDark = new THREE.CylinderGeometry(
      (radiusA + radiusB) * 0.5 - wallThick * 0.9,
      (radiusA + radiusB) * 0.5 - wallThick * 0.9,
      0.04,
      8
    );
    coreDark.rotateZ(Math.PI * 0.5);
    parts.push(paintSolidPart(coreDark, COZY_NATURE_PALETTE.hollowInner));
  }

  if (options?.addBranchStub) {
    const stub = new THREE.CylinderGeometry(0.052, 0.088, 0.24, 6);
    stub.rotateZ(-0.62);
    stub.rotateY(0.45);
    stub.translate(length * 0.16, radiusA * 0.78, 0.11);
    parts.push(paintSolidPart(stub, COZY_NATURE_PALETTE.barkMid));

    const stubCap = new THREE.CylinderGeometry(0.048, 0.048, 0.02, 6);
    stubCap.rotateZ(-0.62);
    stubCap.rotateY(0.45);
    stubCap.translate(length * 0.16 + 0.07, radiusA * 0.78 + 0.09, 0.14);
    parts.push(paintSolidPart(stubCap, COZY_NATURE_PALETTE.heartwoodLight));
  }

  return parts;
}

/**
 * Sculpts the flared-root cut tree stump core matching the reference close-up:
 * 6 organic curved buttress roots gripping below y=0, deep fluted bark ribs, and concentric wood top.
 */
function buildFlaredStumpCoreParts(seed: number): THREE.BufferGeometry[] {
  const rand = seededRand(seed);
  const parts: THREE.BufferGeometry[] = [];

  // Fluted tapered main stump trunk
  const body = new THREE.CylinderGeometry(0.28, 0.42, 0.56, 10, 3);
  body.translate(0, 0.24, 0);
  const pos = body.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const ang = Math.atan2(vz, vx);
    const flare = vy < 0.2 ? 1.0 + ((0.2 - vy) / 0.24) * 0.24 : 1.0;
    const groove = 1.0 + Math.sin(ang * 6.0 + 0.3) * 0.11 + Math.cos(ang * 12.0) * 0.03;
    pos.setXYZ(i, vx * flare * groove, vy, vz * flare * groove);
  }
  parts.push(
    shadeByFaceNormalAndHeight(
      body,
      COZY_NATURE_PALETTE.barkLight,
      COZY_NATURE_PALETTE.barkMid,
      COZY_NATURE_PALETTE.barkDark,
      -0.06,
      0.52
    )
  );

  // 6 sturdy flared buttress roots diving cleanly into the soil
  for (let r = 0; r < 6; r += 1) {
    const a = (r / 6) * Math.PI * 2 + (rand() - 0.5) * 0.24;
    const rLen = 0.46 + rand() * 0.14;
    const root = new THREE.ConeGeometry(0.115, rLen, 5);
    root.rotateZ(Math.PI * 0.39);
    root.rotateY(a);
    root.translate(Math.cos(a) * 0.36, 0.04, -Math.sin(a) * 0.36);
    parts.push(
      shadeByFaceNormalAndHeight(
        root,
        COZY_NATURE_PALETTE.barkMid,
        COZY_NATURE_PALETTE.barkMid,
        COZY_NATURE_PALETTE.barkDark,
        -0.08,
        0.28
      )
    );
  }

  // Flat warm cut heartwood top with crisp concentric growth rings
  const topDisc = new THREE.CylinderGeometry(0.272, 0.28, 0.03, 10);
  topDisc.translate(0, 0.522, 0);
  parts.push(paintSolidPart(topDisc, COZY_NATURE_PALETTE.heartwoodLight));

  const ringOuter = new THREE.CylinderGeometry(0.205, 0.208, 0.034, 9);
  ringOuter.translate(0.005, 0.526, -0.005);
  parts.push(paintSolidPart(ringOuter, COZY_NATURE_PALETTE.heartwoodRing));

  const ringInner = new THREE.CylinderGeometry(0.132, 0.135, 0.038, 8);
  ringInner.translate(0.008, 0.529, -0.006);
  parts.push(paintSolidPart(ringInner, COZY_NATURE_PALETTE.heartwoodLight));

  const pith = new THREE.CylinderGeometry(0.056, 0.058, 0.041, 6);
  pith.translate(0.01, 0.531, -0.006);
  parts.push(paintSolidPart(pith, COZY_NATURE_PALETTE.heartwoodRing));

  return parts;
}

/**
 * Builds any of the 6 natural wood archetypes from the reference sheet ("Troncos y Madera Natural" +
 * Hero "Troncos y detalles" woodpile):
 * `simple_log`, `log_pile`, `hollow_log`, `mossy_log`, `stump`, `detailed_stump`.
 */
export function buildCozyWoodArchetype(
  kind: CozyWoodArchetype,
  seed = 505
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  switch (kind) {
    case 'simple_log': {
      const segs = buildGroovedLogSegmentParts(1.38, 0.19, 0.22, seed + 1, {
        addBranchStub: false,
      });
      for (const s of segs) {
        s.translate(0, 0.16, 0);
        parts.push(s);
      }
      break;
    }

    case 'log_pile': {
      // Hero stacked 3-log timber pile (2 bottom logs + 1 top log cradled neatly between them!)
      const bottomA = buildGroovedLogSegmentParts(1.42, 0.18, 0.21, seed + 11);
      for (const s of bottomA) {
        s.rotateY(0.04);
        s.translate(0.02, 0.155, -0.2);
        parts.push(s);
      }
      const bottomB = buildGroovedLogSegmentParts(1.36, 0.19, 0.2, seed + 17);
      for (const s of bottomB) {
        s.rotateY(-0.05);
        s.translate(-0.04, 0.155, 0.2);
        parts.push(s);
      }
      const topLog = buildGroovedLogSegmentParts(1.38, 0.175, 0.195, seed + 23, {
        addBranchStub: true,
      });
      for (const s of topLog) {
        s.rotateY(0.03);
        s.translate(0.03, 0.45, 0.0);
        parts.push(s);
      }
      parts.push(...buildMicroGrassTuftParts(-0.62, 0.0, 0.36, 0.95, seed + 29));
      parts.push(
        ...buildMicroWildflowerParts(0.56, 0.0, 0.38, 1.0, COZY_NATURE_PALETTE.daisyPetal)
      );
      break;
    }

    case 'hollow_log': {
      // Open hollow mossy log with dark cavity, side stub, moss blanket & red Amanita mushrooms!
      const segs = buildGroovedLogSegmentParts(1.26, 0.24, 0.27, seed + 31, {
        hollow: true,
        addBranchStub: true,
      });
      for (const s of segs) {
        s.translate(0, 0.21, 0);
        parts.push(s);
      }
      parts.push(buildMossCapPart(0.46, 0.085, 0.21, 0.45, seed + 37, -0.06, 0.0));
      parts.push(...buildAmanitaMushroomParts(0.28, -0.01, 0.31, 1.15, 0.08, -0.1));
      parts.push(...buildAmanitaMushroomParts(0.16, -0.01, 0.34, 0.82, 0.12, 0.08));
      parts.push(...buildMicroGrassTuftParts(-0.42, 0.0, 0.28, 0.9, seed + 41));
      break;
    }

    case 'mossy_log': {
      // Fallen log draped with lush lime-olive moss cushions, grass & red white-spotted mushrooms
      const segs = buildGroovedLogSegmentParts(1.42, 0.21, 0.24, seed + 51, {
        addBranchStub: true,
      });
      for (const s of segs) {
        s.translate(0, 0.18, 0);
        parts.push(s);
      }
      parts.push(buildMossCapPart(0.38, 0.085, 0.19, 0.39, seed + 53, -0.24, 0.02));
      parts.push(buildMossCapPart(0.28, 0.075, 0.17, 0.38, seed + 59, 0.24, -0.01));
      parts.push(...buildAmanitaMushroomParts(0.32, -0.01, 0.28, 1.1, 0.06, -0.12));
      parts.push(...buildAmanitaMushroomParts(0.44, -0.01, 0.24, 0.78, -0.08, 0.1));
      parts.push(...buildMicroGrassTuftParts(-0.5, 0.0, 0.26, 0.95, seed + 61));
      parts.push(...buildMicroGrassTuftParts(0.05, 0.0, -0.28, 0.85, seed + 67));
      break;
    }

    case 'stump': {
      parts.push(...buildFlaredStumpCoreParts(seed + 71));
      break;
    }

    case 'detailed_stump': {
      // Hero detailed cut stump: 6 flared roots + moss cushions + grass + flowers + red Amanita mushrooms!
      parts.push(...buildFlaredStumpCoreParts(seed + 81));
      parts.push(buildMossCapPart(0.18, 0.07, 0.15, 0.1, seed + 83, -0.32, 0.22));
      parts.push(buildMossCapPart(0.14, 0.06, 0.12, 0.08, seed + 89, 0.28, -0.26));
      parts.push(...buildAmanitaMushroomParts(0.36, -0.01, 0.22, 1.18, 0.08, -0.14));
      parts.push(...buildAmanitaMushroomParts(0.47, -0.01, 0.12, 0.84, -0.06, -0.18));
      parts.push(...buildMicroGrassTuftParts(-0.36, 0.0, -0.24, 1.0, seed + 93));
      parts.push(
        ...buildMicroWildflowerParts(
          -0.24,
          0.0,
          0.36,
          0.95,
          COZY_NATURE_PALETTE.yellowFlower
        )
      );
      break;
    }
  }

  return mergeCozyColoredParts(parts);
}

// ============================================================================
// 4. SCULPTED COZY TREE TRUNKS & 5-SPECIES CANOPIES (FRONDOSO, OTOÑAL, FLORIDO, PINO, FRUTAL)
// ============================================================================

/**
 * Sculpts a hero broadleaf tree trunk directly matching the reference sheet ("Árboles en entorno" &
 * "Acercamientos"):
 * - 6 sturdy flared buttress roots gripping deeply below y=0
 * - Grooved vertical bark ribs with sunlit-to-crevice per-vertex shading
 * - 4 visible angled upper limbs forking cleanly into the canopy
 */
export function buildCozyBroadleafTrunkGeometry(seed = 701): THREE.BufferGeometry {
  const rand = seededRand(seed);
  const parts: THREE.BufferGeometry[] = [];

  // Tapered fluted main bole with subtle organic flare at base & crown split
  const bole = new THREE.CylinderGeometry(0.19, 0.36, 2.05, 8, 4);
  bole.translate(0, 0.96, 0);
  const bPos = bole.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < bPos.count; i += 1) {
    const vx = bPos.getX(i);
    const vy = bPos.getY(i);
    const vz = bPos.getZ(i);
    const ang = Math.atan2(vz, vx);
    const rootFlare = vy < 0.55 ? 1.0 + Math.pow((0.55 - vy) / 0.65, 1.4) * 0.38 : 1.0;
    const crownFlare = vy > 1.6 ? 1.0 + ((vy - 1.6) / 0.45) * 0.2 : 1.0;
    const barkRib =
      1.0 + Math.sin(ang * 5.0 + 0.25) * 0.095 + Math.cos(ang * 10.0) * 0.025;
    bPos.setXYZ(
      i,
      vx * rootFlare * crownFlare * barkRib,
      vy,
      vz * rootFlare * crownFlare * barkRib
    );
  }
  parts.push(
    shadeByFaceNormalAndHeight(
      bole,
      COZY_NATURE_PALETTE.barkLight,
      COZY_NATURE_PALETTE.barkMid,
      COZY_NATURE_PALETTE.barkDark,
      -0.12,
      2.0
    )
  );

  // 6 organic flared buttress roots hugging the terrain well below y = 0
  for (let r = 0; r < 6; r += 1) {
    const a = (r / 6) * Math.PI * 2 + (rand() - 0.5) * 0.22;
    const len = 0.72 + rand() * 0.18;
    const root = new THREE.ConeGeometry(0.155, len, 5);
    root.rotateZ(0.68);
    root.rotateY(a);
    root.translate(Math.cos(a) * 0.34, 0.14, -Math.sin(a) * 0.34);
    parts.push(
      shadeByFaceNormalAndHeight(
        root,
        COZY_NATURE_PALETTE.barkMid,
        COZY_NATURE_PALETTE.barkMid,
        COZY_NATURE_PALETTE.barkDark,
        -0.15,
        0.55
      )
    );
  }

  // 4 visible forked main boughs cradling the multi-lobe crown (clearly readable from player eye-level!)
  const limbSpecs: readonly [number, number, number, number, number, number][] = [
    [0.42, 2.08, 0.18, -0.56, 0.22, 1.04],
    [-0.44, 2.04, -0.14, 0.58, -0.18, 1.02],
    [0.08, 2.12, -0.42, -0.16, -0.58, 0.96],
    [-0.14, 2.1, 0.38, 0.2, 0.52, 0.92],
  ];
  for (const [lx, ly, lz, rz, rx, len] of limbSpecs) {
    const limb = new THREE.CylinderGeometry(0.075, 0.145, len, 6);
    limb.rotateZ(rz);
    limb.rotateX(rx);
    limb.translate(lx, ly, lz);
    parts.push(
      shadeByFaceNormalAndHeight(
        limb,
        COZY_NATURE_PALETTE.barkLight,
        COZY_NATURE_PALETTE.barkMid,
        COZY_NATURE_PALETTE.barkDark,
        1.5,
        2.6
      )
    );
  }

  // Subtle grounded root stone & moss accent nestled at base (matches reference tree base details!)
  const rootStone = sculptFacetedBoulder(0.18, 0.11, 0.15, seed + 19, {
    detail: 0,
    buryDepth: 0.04,
  });
  rootStone.translate(0.46, 0.0, 0.32);
  parts.push(rootStone);

  return mergeCozyColoredParts(parts);
}

/**
 * Sculpts rich multi-lobed Cozy Low Poly foliage canopies with sunlit-crown to shadowed-underside
 * vertex colors for the 4 broadleaf tree species:
 * - `frondoso` (lush green)
 * - `otonal` (warm amber-gold)
 * - `florido` (sakura pink blossom)
 * - `frutal` (lush orchard green studded with 9 faceted red apples!)
 *
 * Designed so the vertex colors carry relative sunlit/shadow value (neutral-to-vivid),
 * allowing `InstancedMesh.setColorAt` palette modulation to harmonize cleanly across seasons/biomes.
 */
export function buildCozyBroadleafCanopyGeometry(
  species: CozyTreeCanopyArchetype,
  seed = 801
): THREE.BufferGeometry {
  const rand = seededRand(seed);
  const parts: THREE.BufferGeometry[] = [];

  const isFruit = species === 'frutal';
  const paletteBySpecies: Record<
    CozyTreeCanopyArchetype,
    readonly [string, string, string]
  > = {
    frondoso: ['#a4da44', '#71ac2b', '#41701d'],
    otonal: ['#f8c346', '#e18b2d', '#a94f1e'],
    florido: ['#fba6c4', '#e8749e', '#b44972'],
    florido_crema: ['#fffaf0', '#f2e3c5', '#c8b393'],
    frutal: ['#9ed444', '#74ac2f', '#416f1e'],
  };
  const [topHex, midHex, botHex] = paletteBySpecies[species];

  const lobeSpecs: readonly [number, number, number, number, number, number, number][] =
    species === 'florido'
      ? [
          // 11 airy clustered sakura blossom tiers
          [0.0, 0.42, 0.0, 0.86, 1.15, 0.78, 1.12],
          [0.72, 0.08, 0.36, 0.68, 1.12, 0.74, 1.06],
          [-0.74, 0.06, -0.28, 0.7, 1.12, 0.76, 1.06],
          [0.14, 0.16, -0.7, 0.64, 1.08, 0.72, 1.04],
          [-0.26, 0.02, 0.66, 0.62, 1.08, 0.72, 1.02],
          [0.56, 0.46, -0.44, 0.58, 1.06, 0.74, 1.04],
          [-0.5, 0.5, 0.38, 0.56, 1.06, 0.74, 1.04],
          [0.04, 0.82, -0.06, 0.58, 1.08, 0.72, 1.06],
          [0.78, -0.14, -0.26, 0.48, 1.05, 0.68, 1.02],
          [-0.68, -0.16, 0.36, 0.48, 1.05, 0.68, 1.02],
          [0.24, 0.64, 0.46, 0.46, 1.04, 0.7, 1.02],
        ]
      : species === 'florido_crema'
        ? [
            // 12 pillowy creamy-white spring blossom puffs matching the Cozy village reference
            [0.0, 0.38, 0.0, 0.9, 1.16, 0.78, 1.14],
            [0.74, 0.06, 0.34, 0.7, 1.12, 0.74, 1.08],
            [-0.76, 0.04, -0.26, 0.72, 1.12, 0.76, 1.08],
            [0.16, 0.12, -0.72, 0.66, 1.1, 0.72, 1.05],
            [-0.22, 0.04, 0.7, 0.64, 1.1, 0.72, 1.04],
            [0.54, 0.48, -0.4, 0.6, 1.08, 0.74, 1.05],
            [-0.52, 0.48, 0.4, 0.58, 1.08, 0.74, 1.05],
            [0.02, 0.84, -0.04, 0.6, 1.08, 0.74, 1.08],
            [0.8, -0.12, -0.28, 0.5, 1.06, 0.68, 1.02],
            [-0.72, -0.14, 0.38, 0.5, 1.06, 0.68, 1.02],
            [0.34, 0.56, 0.46, 0.5, 1.05, 0.7, 1.02],
            [-0.32, 0.54, -0.46, 0.5, 1.05, 0.7, 1.02],
          ]
        : [
            // Full sculpted 10-lobe layered crown (frondoso, otoñal, frutal)
            [0.0, 0.34, 0.0, 1.02, 1.14, 0.8, 1.12],
            [-0.74, -0.04, 0.34, 0.74, 1.1, 0.76, 1.04],
            [0.76, -0.02, -0.24, 0.76, 1.1, 0.78, 1.06],
            [0.18, -0.04, 0.74, 0.68, 1.08, 0.74, 1.02],
            [-0.18, 0.0, -0.74, 0.68, 1.08, 0.76, 1.02],
            [-0.46, 0.52, -0.34, 0.64, 1.06, 0.74, 1.04],
            [0.48, 0.5, 0.32, 0.62, 1.06, 0.74, 1.02],
            [0.0, 0.84, -0.04, 0.62, 1.08, 0.72, 1.06],
            [0.64, -0.18, 0.48, 0.5, 1.04, 0.68, 1.0],
            [-0.66, -0.16, -0.46, 0.5, 1.04, 0.68, 1.0],
          ];

  for (const [lx, ly, lz, r, sx, sy, sz] of lobeSpecs) {
    const lobe = new THREE.IcosahedronGeometry(r, 1);
    const lPos = lobe.getAttribute('position') as THREE.BufferAttribute;
    const phase = rand() * Math.PI * 2;
    for (let i = 0; i < lPos.count; i += 1) {
      const ux = lPos.getX(i);
      const uy = lPos.getY(i);
      const uz = lPos.getZ(i);
      // Organic scalloped foliage puff ripple
      const puff = 1.0 + Math.sin(ux * 3.8 + phase) * Math.cos(uz * 3.6 - phase) * 0.1;
      lPos.setXYZ(i, ux * sx * puff + lx, uy * sy * puff + ly, uz * sz * puff + lz);
    }
    parts.push(shadeByFaceNormalAndHeight(lobe, topHex, midHex, botHex, -0.58, 1.25));
  }

  // For the canonical 5th species (`frutal`): 9 juicy red apples nestled around the outer crown!
  if (isFruit) {
    const appleSpots: readonly [number, number, number][] = [
      [0.86, 0.14, 0.42],
      [-0.84, 0.12, 0.48],
      [0.32, 0.08, 0.96],
      [-0.36, 0.34, 0.78],
      [0.92, 0.18, -0.34],
      [-0.86, 0.16, -0.44],
      [0.24, 0.22, -0.92],
      [-0.42, 0.66, 0.48],
      [0.54, 0.64, -0.26],
    ];
    for (const [ax, ay, az] of appleSpots) {
      const apple = new THREE.DodecahedronGeometry(0.115, 0);
      apple.scale(1.04, 0.94, 1.04);
      apple.translate(ax, ay, az);
      parts.push(
        shadeByFaceNormalAndHeight(
          apple,
          COZY_NATURE_PALETTE.appleHighlight,
          COZY_NATURE_PALETTE.appleRed,
          COZY_NATURE_PALETTE.appleShade,
          ay - 0.11,
          ay + 0.11
        )
      );
      const stem = new THREE.BoxGeometry(0.022, 0.065, 0.022);
      stem.translate(ax, ay + 0.11, az);
      parts.push(paintSolidPart(stem, COZY_NATURE_PALETTE.barkDark));
    }
  }

  return mergeCozyColoredParts(parts);
}

/**
 * Sculpts the Alpine Pine trunk matching the reference ("Pino"):
 * Tapered grooved bark bole with 4 flared surface roots anchoring firmly below y=0.
 */
export function buildCozyPineTrunkGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const bole = new THREE.CylinderGeometry(0.11, 0.28, 1.55, 7, 2);
  bole.translate(0, 0.72, 0);
  parts.push(
    shadeByFaceNormalAndHeight(
      bole,
      COZY_NATURE_PALETTE.barkLight,
      COZY_NATURE_PALETTE.barkMid,
      COZY_NATURE_PALETTE.barkDark,
      -0.1,
      1.5
    )
  );
  for (let r = 0; r < 4; r += 1) {
    const a = (r / 4) * Math.PI * 2 + 0.4;
    const root = new THREE.ConeGeometry(0.125, 0.56, 4);
    root.rotateZ(0.65);
    root.rotateY(a);
    root.translate(Math.cos(a) * 0.25, 0.1, -Math.sin(a) * 0.25);
    parts.push(
      shadeByFaceNormalAndHeight(
        root,
        COZY_NATURE_PALETTE.barkMid,
        COZY_NATURE_PALETTE.barkMid,
        COZY_NATURE_PALETTE.barkDark,
        -0.12,
        0.4
      )
    );
  }
  return mergeCozyColoredParts(parts);
}

/**
 * Sculpts the iconic 5-tier scalloped drooping Alpine Pine canopy matching the reference ("Pino"):
 * Five gracefully flaring bough tiers with wavy lower skirts & vertex-color depth from rich forest shadow
 * under each tier to sunlit pine-green crests.
 */
export function buildCozyPineCanopyGeometry(): THREE.BufferGeometry {
  const tiers: readonly [number, number, number, number, number][] = [
    [0.0, 1.24, 1.18, 8, 0.0],
    [0.64, 1.04, 1.14, 8, 0.39],
    [1.24, 0.82, 1.08, 7, 0.82],
    [1.82, 0.58, 0.98, 7, 1.25],
    [2.32, 0.36, 0.84, 6, 1.68],
  ];
  const parts: THREE.BufferGeometry[] = [];
  for (const [ty, radius, height, segs, rotY] of tiers) {
    const cone = new THREE.ConeGeometry(radius, height, segs, 2);
    const pos = cone.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i += 1) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      const ang = Math.atan2(pz, px);
      // Graceful concave flare + drooping scalloped frond tips along lower skirt
      if (py < -height * 0.2) {
        const skirtT = THREE.MathUtils.clamp((-py - height * 0.2) / (height * 0.3), 0, 1);
        const wave = 1.0 + Math.sin(ang * 4.0 + ty * 2.3) * 0.13 * skirtT;
        const droopY = -Math.abs(Math.cos(ang * 4.0 + ty)) * 0.11 * skirtT;
        pos.setXYZ(
          i,
          px * wave * (1.0 + skirtT * 0.08),
          py + droopY,
          pz * wave * (1.0 + skirtT * 0.08)
        );
      }
    }
    cone.rotateY(rotY);
    cone.translate(0, ty + height * 0.5, 0);
    // Baked alpine pine vertex palette (sunlit spruce green to deep forest bough shadow)
    parts.push(
      shadeByFaceNormalAndHeight(
        cone,
        '#63a84b',
        '#427e35',
        '#265123',
        ty - 0.1,
        ty + height
      )
    );
  }
  return mergeCozyColoredParts(parts);
}
