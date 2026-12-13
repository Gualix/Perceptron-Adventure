import * as THREE from 'three';
import { COZY_NATURE_PALETTE, mergeCozyColoredParts } from './cozyNatureCatalog';
import { applyCozyPainterlySurface } from './cozySurfaceMaterials';
import type { DioramaPaletteTheme } from './dioramaProps';

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function paintColoredPart(
  geo: THREE.BufferGeometry,
  hex: string,
  bottomHex?: string
): THREE.BufferGeometry {
  const nonIndexed = geo.index ? geo.toNonIndexed() : geo.clone();
  if (geo !== nonIndexed) geo.dispose();
  nonIndexed.computeVertexNormals();
  nonIndexed.computeBoundingBox();

  const pos = nonIndexed.getAttribute('position') as THREE.BufferAttribute;
  const minY = nonIndexed.boundingBox?.min.y ?? 0;
  const maxY = nonIndexed.boundingBox?.max.y ?? 1;
  const spanY = Math.max(1e-4, maxY - minY);

  const topCol = new THREE.Color(hex);
  const botCol = new THREE.Color(bottomHex ?? hex);
  const tmp = new THREE.Color();
  const colors = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i += 1) {
    const t = Math.max(0, Math.min(1, (pos.getY(i) - minY) / spanY));
    tmp.copy(botCol).lerp(topCol, t);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  nonIndexed.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return nonIndexed;
}

function attachFloatWeight(
  geo: THREE.BufferGeometry,
  weight: number
): THREE.BufferGeometry {
  const count = (geo.getAttribute('position') as THREE.BufferAttribute).count;
  const arr = new Float32Array(count);
  arr.fill(weight);
  geo.setAttribute('aFloatWeight', new THREE.BufferAttribute(arr, 1));
  return geo;
}

function mergeAquaticPartsWithFloat(
  entries: readonly { geo: THREE.BufferGeometry; floatWeight: number }[]
): THREE.BufferGeometry {
  if (entries.length === 0) {
    const empty = new THREE.BufferGeometry();
    empty.setAttribute('position', new THREE.Float32BufferAttribute([], 3));
    empty.setAttribute('normal', new THREE.Float32BufferAttribute([], 3));
    empty.setAttribute('color', new THREE.Float32BufferAttribute([], 3));
    empty.setAttribute('aFloatWeight', new THREE.Float32BufferAttribute([], 1));
    return empty;
  }

  let totalVerts = 0;
  const prepared: {
    pos: THREE.BufferAttribute;
    norm: THREE.BufferAttribute;
    col: THREE.BufferAttribute;
    fw: THREE.BufferAttribute;
    geo: THREE.BufferGeometry;
  }[] = [];

  for (const item of entries) {
    const g = item.geo.index ? item.geo.toNonIndexed() : item.geo;
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    if (!g.getAttribute('aFloatWeight')) attachFloatWeight(g, item.floatWeight);
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const norm = g.getAttribute('normal') as THREE.BufferAttribute;
    const col = g.getAttribute('color') as THREE.BufferAttribute;
    const fw = g.getAttribute('aFloatWeight') as THREE.BufferAttribute;
    totalVerts += pos.count;
    prepared.push({ pos, norm, col, fw, geo: g });
  }

  const posOut = new Float32Array(totalVerts * 3);
  const normOut = new Float32Array(totalVerts * 3);
  const colOut = new Float32Array(totalVerts * 3);
  const fwOut = new Float32Array(totalVerts);

  let offset = 0;
  for (const p of prepared) {
    const c = p.pos.count;
    posOut.set(p.pos.array as Float32Array, offset * 3);
    normOut.set(p.norm.array as Float32Array, offset * 3);
    colOut.set(p.col.array as Float32Array, offset * 3);
    fwOut.set(p.fw.array as Float32Array, offset);
    offset += c;
    p.geo.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(posOut, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normOut, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(colOut, 3));
  merged.setAttribute('aFloatWeight', new THREE.BufferAttribute(fwOut, 1));
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Smooth water-worn submerged river pebble cluster visible through clear shallow turquoise water
 * ("Fondo visible (poca profundidad)" from the reference sheet).
 */
export function buildSubmergedRiverPebbleCluster(seed = 101): THREE.BufferGeometry {
  const rand = seededRand(seed);
  const parts: THREE.BufferGeometry[] = [];
  const stonePalette: readonly [string, string][] = [
    ['#c9b48f', '#8e7d62'], // Warm sandy river cobble
    ['#9ea6ad', '#6d7780'], // Cool slate cobble
    ['#b89e7c', '#7d6b54'], // Ochre river stone
    ['#8ca195', '#5d7369'], // Mossy aqua stone
  ];

  const count = 4 + Math.floor(rand() * 3);
  for (let i = 0; i < count; i += 1) {
    const ang = (i / count) * Math.PI * 2 + rand() * 0.65;
    const dist = i === 0 ? 0.04 : 0.24 + rand() * 0.42;
    const rad = i === 0 ? 0.24 + rand() * 0.09 : 0.13 + rand() * 0.11;
    const pebble = new THREE.DodecahedronGeometry(rad, 0);
    pebble.scale(1.18 + rand() * 0.35, 0.36 + rand() * 0.14, 0.92 + rand() * 0.28);
    pebble.rotateY(rand() * Math.PI * 2);
    pebble.translate(Math.cos(ang) * dist, rad * 0.08 - 0.02, Math.sin(ang) * dist);
    const [top, bot] = stonePalette[(i + seed) % stonePalette.length];
    parts.push(paintColoredPart(pebble, top, bot));
  }
  return mergeCozyColoredParts(parts);
}

/**
 * Faceted angular river boulder cluster with darker wet waterline collar ("Rocas de río").
 */
export function buildRiverStoneClusterGeometry(seed = 202): THREE.BufferGeometry {
  const rand = seededRand(seed);
  const parts: THREE.BufferGeometry[] = [];
  const specs: readonly [number, number, number, number, number, number][] = [
    [0, 0.1, 0, 0.44, 0.32, 0.38],
    [0.36, 0.04, 0.18, 0.26, 0.2, 0.24],
    [-0.3, 0.03, -0.15, 0.22, 0.17, 0.21],
  ];
  for (let i = 0; i < specs.length; i += 1) {
    const [ox, oy, oz, sx, sy, sz] = specs[i];
    const g = new THREE.DodecahedronGeometry(1.0, 0);
    g.scale(sx, sy, sz);
    g.rotateY(rand() * Math.PI * 2);
    g.translate(ox, oy, oz);
    parts.push(
      paintColoredPart(g, COZY_NATURE_PALETTE.stoneLight, COZY_NATURE_PALETTE.stoneDark)
    );
  }
  return mergeCozyColoredParts(parts);
}

/**
 * Floating notched green lily pad with optional sculpted pink lotus blossom & golden stamen
 * ("Poza con nenúfares" & "Vegetación acuática" from the reference sheet).
 */
export function buildLilyPadWithLotusGeometry(
  hasLotus: boolean,
  seed = 303
): THREE.BufferGeometry {
  const rand = seededRand(seed);
  const parts: THREE.BufferGeometry[] = [];

  // Notched lily pad disc (wedge gap of ~38 degrees)
  const padRadius = hasLotus ? 0.36 : 0.26 + rand() * 0.1;
  const padShape = new THREE.Shape();
  const notchHalf = 0.32;
  padShape.moveTo(0, 0);
  const segs = 12;
  for (let i = 0; i <= segs; i += 1) {
    const a = notchHalf + (i / segs) * (Math.PI * 2 - notchHalf * 2);
    const rJitter = padRadius * (0.94 + Math.sin(i * 1.9 + seed) * 0.06);
    padShape.lineTo(Math.cos(a) * rJitter, Math.sin(a) * rJitter);
  }
  padShape.lineTo(0, 0);

  const padGeo = new THREE.ExtrudeGeometry(padShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.01,
    bevelSegments: 1,
  });
  padGeo.rotateX(-Math.PI * 0.5);
  padGeo.translate(0, 0.004, 0);
  parts.push(paintColoredPart(padGeo, '#82cc38', '#4f9624'));

  // Subtle brighter leaf vein highlight disc
  const veinHub = new THREE.CylinderGeometry(
    padRadius * 0.18,
    padRadius * 0.24,
    0.016,
    6
  );
  veinHub.translate(0, 0.042, 0);
  parts.push(paintColoredPart(veinHub, '#a2de4d', '#6db32d'));

  if (hasLotus) {
    // Outer ring of 6 sculpted pink lotus petals
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + 0.2;
      const petal = new THREE.ConeGeometry(0.068, 0.16, 4);
      petal.scale(1.1, 1.0, 0.45);
      petal.rotateZ(0.95);
      petal.rotateY(a);
      petal.translate(Math.cos(a) * 0.082, 0.088, -Math.sin(a) * 0.082);
      parts.push(paintColoredPart(petal, '#ffa8c8', '#e66c9a'));
    }
    // Inner upright ring of 5 bright pink petals
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2 + 0.55;
      const innerPetal = new THREE.ConeGeometry(0.052, 0.135, 4);
      innerPetal.scale(1.0, 1.0, 0.48);
      innerPetal.rotateZ(0.45);
      innerPetal.rotateY(a);
      innerPetal.translate(Math.cos(a) * 0.044, 0.105, -Math.sin(a) * 0.044);
      parts.push(paintColoredPart(innerPetal, '#ffd0e2', '#f282ae'));
    }
    // Warm golden stamen crown
    const stamen = new THREE.DodecahedronGeometry(0.044, 0);
    stamen.scale(1.0, 0.72, 1.0);
    stamen.translate(0, 0.115, 0);
    parts.push(paintColoredPart(stamen, '#ffe052', '#e0a21c'));
  }

  return mergeCozyColoredParts(parts);
}

/**
 * Shoreline aquatic reed & cattail cluster (fanned green blades + dark brown velvety totoras)
 * ("Orilla con vegetación" from the reference sheet).
 */
export function buildCattailReedClusterGeometry(seed = 404): THREE.BufferGeometry {
  const rand = seededRand(seed);
  const parts: THREE.BufferGeometry[] = [];

  // 6 gracefully fanned aquatic sword blades anchored below y=0
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + rand() * 0.4;
    const h = 0.62 + rand() * 0.44;
    const blade = new THREE.ConeGeometry(0.052, h, 3);
    blade.scale(1.3, 1.0, 0.38);
    blade.rotateZ(0.16 + rand() * 0.24);
    blade.rotateY(a);
    blade.translate(Math.cos(a) * 0.09, h * 0.44 - 0.08, Math.sin(a) * 0.09);
    parts.push(paintColoredPart(blade, '#88c63f', '#427d28'));
  }

  // 2 iconic slender cattail stalks with dark-brown cylindrical seed spikes
  for (let c = 0; c < 2; c += 1) {
    const a = c * 2.7 + rand() * 0.8;
    const ox = Math.cos(a) * (0.05 + c * 0.06);
    const oz = Math.sin(a) * (0.05 + c * 0.06);
    const stalkH = 0.88 + c * 0.16 + rand() * 0.12;
    const tilt = (c === 0 ? 1 : -1) * (0.07 + rand() * 0.06);

    const stalk = new THREE.CylinderGeometry(0.015, 0.022, stalkH, 5);
    stalk.translate(0, stalkH * 0.5 - 0.08, 0);
    stalk.rotateZ(tilt);
    stalk.rotateY(a);
    stalk.translate(ox, 0, oz);
    parts.push(paintColoredPart(stalk, '#6ba836', '#3d7024'));

    const spikeY = stalkH - 0.22;
    const head = new THREE.CylinderGeometry(0.036, 0.038, 0.22, 6);
    head.translate(0, spikeY, 0);
    head.rotateZ(tilt);
    head.rotateY(a);
    head.translate(ox, 0, oz);
    parts.push(paintColoredPart(head, '#7a462b', '#4d2817'));

    const tip = new THREE.ConeGeometry(0.014, 0.11, 4);
    tip.translate(0, spikeY + 0.155, 0);
    tip.rotateZ(tilt);
    tip.rotateY(a);
    tip.translate(ox, 0, oz);
    parts.push(paintColoredPart(tip, '#c99b52', '#8f6930'));
  }

  return mergeCozyColoredParts(parts);
}

export interface RemansoPierBoatSpec {
  readonly pierMinX: number;
  readonly pierMaxX: number;
  readonly pierMinZ: number;
  readonly pierMaxZ: number;
  readonly pierDeckY: number;
  readonly waterY: number;
}

/**
 * Builds the reference hero scene's rustic lakeside pier accents & moored wooden-and-blue rowboat:
 * - Crooked timber lantern crane post with diagonal brace, coiled mooring rope, and matte warm lantern (0 PointLight)
 * - Slatted rustic wooden barrel with dark-iron hoops on the pier deck
 * - Gently bobbing wooden rowboat with coastal-blue hull stripe, white trim, bench thwarts & tucked oar
 */
export function buildRemansoPierAccentsAndBoatParts(spec: RemansoPierBoatSpec): {
  readonly staticPierProps: THREE.BufferGeometry;
  readonly floatingBoat: THREE.BufferGeometry;
} {
  const staticParts: THREE.BufferGeometry[] = [];
  const boatParts: THREE.BufferGeometry[] = [];

  // 1. Timber Lantern Crane Post on the West edge of the pier (x = pierMinX + 0.12)
  const postX = spec.pierMinX + 0.14;
  const postZ = spec.pierMaxZ - 1.15;
  const baseY = spec.pierDeckY;

  const mainPost = new THREE.BoxGeometry(0.16, 1.82, 0.16);
  mainPost.translate(postX, baseY + 0.86, postZ);
  staticParts.push(paintColoredPart(mainPost, '#8d5b34', '#5c391f'));

  // Horizontal overhanging lantern arm reaching slightly out toward the lagoon
  const armBeam = new THREE.BoxGeometry(0.76, 0.12, 0.12);
  armBeam.translate(postX + 0.3, baseY + 1.68, postZ);
  staticParts.push(paintColoredPart(armBeam, '#9c663b', '#694225'));

  // Diagonal timber knee brace
  const brace = new THREE.BoxGeometry(0.46, 0.085, 0.085);
  brace.rotateZ(0.78);
  brace.translate(postX + 0.2, baseY + 1.48, postZ);
  staticParts.push(paintColoredPart(brace, '#855430', '#5a371e'));

  // Coiled hemp mooring rope wrapped around the lower post
  for (let r = 0; r < 3; r += 1) {
    const coil = new THREE.TorusGeometry(0.115, 0.024, 5, 10);
    coil.rotateX(Math.PI * 0.5);
    coil.translate(postX, baseY + 0.56 + r * 0.045, postZ);
    staticParts.push(paintColoredPart(coil, '#d6b47a', '#9c7d4d'));
  }

  // Hanging wrought-iron lantern with matte glowing warm amber panes (0 PointLight!)
  const lanX = postX + 0.58;
  const lanZ = postZ;
  const chain = new THREE.CylinderGeometry(0.015, 0.015, 0.22, 5);
  chain.translate(lanX, baseY + 1.54, lanZ);
  staticParts.push(paintColoredPart(chain, '#464a52', '#2c2f36'));

  const lanCap = new THREE.ConeGeometry(0.17, 0.13, 6);
  lanCap.translate(lanX, baseY + 1.4, lanZ);
  staticParts.push(paintColoredPart(lanCap, '#4a4e56', '#2e3138'));

  const lanGlass = new THREE.CylinderGeometry(0.105, 0.09, 0.22, 6);
  lanGlass.translate(lanX, baseY + 1.24, lanZ);
  staticParts.push(paintColoredPart(lanGlass, '#ffe278', '#f29e2e'));

  const lanBase = new THREE.CylinderGeometry(0.13, 0.11, 0.06, 6);
  lanBase.translate(lanX, baseY + 1.11, lanZ);
  staticParts.push(paintColoredPart(lanBase, '#464a52', '#2c2f36'));

  // 2. Slatted Wooden Barrel with dark-iron hoops beside the crane post
  const barrelX = spec.pierMinX + 0.44;
  const barrelZ = spec.pierMinZ + 0.85;
  const barrelBody = new THREE.CylinderGeometry(0.24, 0.25, 0.54, 10);
  barrelBody.translate(barrelX, baseY + 0.27, barrelZ);
  staticParts.push(paintColoredPart(barrelBody, '#9e6638', '#684022'));

  const barrelMid = new THREE.CylinderGeometry(0.275, 0.275, 0.26, 10);
  barrelMid.translate(barrelX, baseY + 0.27, barrelZ);
  staticParts.push(paintColoredPart(barrelMid, '#a86e3e', '#744827'));

  for (const hy of [0.13, 0.41]) {
    const hoop = new THREE.TorusGeometry(0.262, 0.016, 5, 12);
    hoop.rotateX(Math.PI * 0.5);
    hoop.translate(barrelX, baseY + hy, barrelZ);
    staticParts.push(paintColoredPart(hoop, '#4b5058', '#2f333a'));
  }

  // 3. Moored Cozy Wooden-and-Blue Rowboat gently bobbing alongside the East edge of the pier
  const boatX = spec.pierMaxX + 0.64;
  const boatZ = spec.pierMaxZ - 0.68;
  const boatY = spec.waterY - 0.02;
  const boatYaw = -0.22;

  const pushBoat = (geo: THREE.BufferGeometry, topHex: string, botHex: string) => {
    geo.rotateY(boatYaw);
    geo.translate(boatX, boatY, boatZ);
    boatParts.push(paintColoredPart(geo, topHex, botHex));
  };

  // Sculpted solid canoe/rowboat hull (strict outward normals on outer skin, inward normals on interior)
  const hullLen = 1.96;
  const hullWidth = 0.84;
  const hullSegs = 10;

  const ringProfile = (t: number, wScale: number): [number, number] => {
    const z = (t - 0.5) * hullLen;
    const bow = Math.sin(t * Math.PI);
    const halfW = hullWidth * 0.5 * Math.pow(Math.max(0.015, bow), 0.62) * wScale;
    return [halfW, z];
  };
  const sheerLift = (t: number): number => Math.pow(Math.abs(t - 0.5) * 2, 2.2) * 0.14;

  const buildHullLayer = (
    yBot: number,
    yTop: number,
    wScaleBot: number,
    wScaleTop: number,
    insetInner: number,
    inwardFacing = false
  ): THREE.BufferGeometry => {
    const verts: number[] = [];

    for (let i = 0; i < hullSegs; i += 1) {
      const t0 = i / hullSegs;
      const t1 = (i + 1) / hullSegs;
      const [w0b, z0] = ringProfile(t0, wScaleBot);
      const [w1b, z1] = ringProfile(t1, wScaleBot);
      const [w0t] = ringProfile(t0, wScaleTop);
      const [w1t] = ringProfile(t1, wScaleTop);
      const lift0 = sheerLift(t0);
      const lift1 = sheerLift(t1);

      for (const side of [-1, 1] as const) {
        const ax = side * Math.max(0.004, w0b - insetInner);
        const bx = side * Math.max(0.004, w1b - insetInner);
        const cx = side * Math.max(0.004, w0t - insetInner);
        const dx = side * Math.max(0.004, w1t - insetInner);
        const flip = inwardFacing ? -1 : 1;
        if (side * flip === 1) {
          // Outward +X (or inward +X on left wall)
          verts.push(ax, yBot + lift0, z0, cx, yTop + lift0, z0, dx, yTop + lift1, z1);
          verts.push(ax, yBot + lift0, z0, dx, yTop + lift1, z1, bx, yBot + lift1, z1);
        } else {
          // Outward -X (or inward -X on right wall)
          verts.push(ax, yBot + lift0, z0, dx, yTop + lift1, z1, cx, yTop + lift0, z0);
          verts.push(ax, yBot + lift0, z0, bx, yBot + lift1, z1, dx, yTop + lift1, z1);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.computeVertexNormals();
    return g;
  };

  // Solid creamy-white horizontal gunwale top cap connecting outer rim to inner planking wall
  const buildGunwaleTopCap = (): THREE.BufferGeometry => {
    const verts: number[] = [];
    const yCap = 0.34;
    for (let i = 0; i < hullSegs; i += 1) {
      const t0 = i / hullSegs;
      const t1 = (i + 1) / hullSegs;
      const [wo0, z0] = ringProfile(t0, 1.05);
      const [wo1, z1] = ringProfile(t1, 1.05);
      const [wi0Raw] = ringProfile(t0, 0.92);
      const [wi1Raw] = ringProfile(t1, 0.92);
      const wi0 = Math.max(0.004, wi0Raw - 0.04);
      const wi1 = Math.max(0.004, wi1Raw - 0.04);
      const y0 = yCap + sheerLift(t0);
      const y1 = yCap + sheerLift(t1);

      // Right gunwale (+X, facing +Y upward)
      verts.push(wo0, y0, z0, wi0, y0, z0, wi1, y1, z1);
      verts.push(wo0, y0, z0, wi1, y1, z1, wo1, y1, z1);
      // Left gunwale (-X, facing +Y upward)
      verts.push(-wo0, y0, z0, -wo1, y1, z1, -wi1, y1, z1);
      verts.push(-wo0, y0, z0, -wi1, y1, z1, -wi0, y0, z0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.computeVertexNormals();
    return g;
  };

  // Closed curved wooden bilge floor & outer hull underside (facing +Y inside and -Y outside)
  const buildHullBottomFloor = (): THREE.BufferGeometry => {
    const verts: number[] = [];
    for (let i = 0; i < hullSegs; i += 1) {
      const t0 = i / hullSegs;
      const t1 = (i + 1) / hullSegs;
      const [w0, z0] = ringProfile(t0, 0.72);
      const [w1, z1] = ringProfile(t1, 0.72);
      const yIn0 = 0.04 + sheerLift(t0) * 0.45;
      const yIn1 = 0.04 + sheerLift(t1) * 0.45;
      const yOut0 = -0.08 + sheerLift(t0) * 0.8;
      const yOut1 = -0.08 + sheerLift(t1) * 0.8;

      // Interior bilge floor (+Y normal)
      verts.push(-w0, yIn0, z0, -w1, yIn1, z1, w1, yIn1, z1);
      verts.push(-w0, yIn0, z0, w1, yIn1, z1, w0, yIn0, z0);
      // Exterior keel underside (-Y normal)
      verts.push(-w0, yOut0, z0, w1, yOut1, z1, -w1, yOut1, z1);
      verts.push(-w0, yOut0, z0, w0, yOut0, z0, w1, yOut1, z1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.computeVertexNormals();
    return g;
  };

  // Warm oak outer lower hull
  pushBoat(buildHullLayer(-0.08, 0.14, 0.7, 0.94, 0, false), '#c07f44', '#7e4f26');
  // Vibrant coastal-blue upper hull band (iconic detail from the hero reference!)
  pushBoat(buildHullLayer(0.14, 0.28, 0.94, 1.02, 0, false), '#2e84d0', '#1d5e9e');
  // Creamy-white top trim gunwale rail + closed horizontal top cap
  pushBoat(buildHullLayer(0.28, 0.34, 1.02, 1.05, 0, false), '#f4efe6', '#d8d0c2');
  pushBoat(buildGunwaleTopCap(), '#f6f1e8', '#dfd7c8');
  // Dark wooden inner planking wall facing INWARD so the boat looks genuinely hollowed & solid
  pushBoat(buildHullLayer(0.02, 0.34, 0.72, 0.92, 0.04, true), '#7a4d28', '#523218');
  // Solid curved wooden bottom floor & outer keel underside
  pushBoat(buildHullBottomFloor(), '#8c5a30', '#5e3a1e');

  // Sculpted bow & stern vertical stem posts sealing both tips cleanly
  for (const endZ of [-hullLen * 0.495, hullLen * 0.495]) {
    const stem = new THREE.BoxGeometry(0.065, 0.44, 0.08);
    stem.translate(0, 0.27, endZ);
    pushBoat(stem, '#f0e9dc', '#8c5a30');
  }

  // Two wooden rowing benches (thwarts) fitted snugly across the inner planking
  for (const bz of [-0.28, 0.24]) {
    const bench = new THREE.BoxGeometry(0.68, 0.045, 0.18);
    bench.translate(0, 0.22, bz);
    pushBoat(bench, '#c4864a', '#8c592e');
  }

  // Tucked wooden oar resting diagonally inside the boat
  const oarShaft = new THREE.CylinderGeometry(0.018, 0.02, 1.15, 5);
  oarShaft.rotateX(Math.PI * 0.5);
  oarShaft.rotateY(0.18);
  oarShaft.translate(0.14, 0.255, -0.05);
  pushBoat(oarShaft, '#d49d5e', '#9c6c38');

  const oarBlade = new THREE.BoxGeometry(0.11, 0.018, 0.28);
  oarBlade.rotateY(0.18);
  oarBlade.translate(0.24, 0.255, 0.52);
  pushBoat(oarBlade, '#d8a566', '#9e6f3b');

  // Mooring line stretching from boat bow toward the pier bollard
  const ropeSpan = new THREE.CylinderGeometry(0.014, 0.014, 0.62, 5);
  ropeSpan.rotateZ(Math.PI * 0.44);
  ropeSpan.rotateY(0.22);
  ropeSpan.translate(-0.38, 0.34, -0.58);
  pushBoat(ropeSpan, '#d8b77e', '#9e804e');

  return {
    staticPierProps: mergeCozyColoredParts(staticParts),
    floatingBoat: mergeCozyColoredParts(boatParts),
  };
}

export interface CozyAquaticPlacementPoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly scale: number;
  readonly rotY: number;
}

export interface CozyAquaticEcosystemOptions {
  readonly name?: string;
  readonly pebbleSpots: readonly CozyAquaticPlacementPoint[];
  readonly riverStoneSpots?: readonly CozyAquaticPlacementPoint[];
  readonly cattailSpots: readonly CozyAquaticPlacementPoint[];
  readonly lilyPadSpots: readonly (CozyAquaticPlacementPoint & {
    readonly hasLotus?: boolean;
  })[];
  readonly remansoPierBoat?: RemansoPierBoatSpec;
  readonly seed?: number;
}

export interface CozyAquaticEcosystemSummary {
  readonly pebbleClusterCount: number;
  readonly riverStoneCount: number;
  readonly cattailClusterCount: number;
  readonly lilyPadCount: number;
  readonly lotusFlowerCount: number;
  readonly hasPierAccentsAndBoat: boolean;
}

export interface CozyAquaticEcosystemHandle {
  readonly mesh: THREE.Mesh;
  readonly summary: CozyAquaticEcosystemSummary;
  update(elapsed: number, reducedMotion: boolean): void;
  applyPalette(theme: DioramaPaletteTheme): void;
}

/**
 * Merges the complete Cozy aquatic ecosystem (submerged river pebbles, faceted river stones,
 * brown-tipped cattails/reeds, floating notched lily pads with pink lotus flowers, and
 * optional Remanso pier accents + moored wooden rowboat) into ONE strict matte PBR draw call (1 DC).
 * Floating parts (`aFloatWeight = 1`) gently bob & rock via GPU vertex shader synced with the water!
 */
export function createCozyAquaticEcosystemMesh(
  options: CozyAquaticEcosystemOptions
): CozyAquaticEcosystemHandle {
  const {
    name = 'CozyAquaticEcosystem',
    pebbleSpots,
    riverStoneSpots = [],
    cattailSpots,
    lilyPadSpots,
    remansoPierBoat,
    seed = 505,
  } = options;

  const entries: { geo: THREE.BufferGeometry; floatWeight: number }[] = [];

  // 1. Submerged smooth river pebbles (anchored to riverbed, floatWeight = 0)
  pebbleSpots.forEach((p, idx) => {
    const geo = buildSubmergedRiverPebbleCluster(seed + idx * 17);
    geo.scale(p.scale, p.scale, p.scale);
    geo.rotateY(p.rotY);
    geo.translate(p.x, p.y, p.z);
    entries.push({ geo, floatWeight: 0 });
  });

  // 2. Faceted river stones (anchored to shoreline, floatWeight = 0)
  riverStoneSpots.forEach((p, idx) => {
    const geo = buildRiverStoneClusterGeometry(seed + 1000 + idx * 19);
    geo.scale(p.scale, p.scale, p.scale);
    geo.rotateY(p.rotY);
    geo.translate(p.x, p.y, p.z);
    entries.push({ geo, floatWeight: 0 });
  });

  // 3. Shoreline aquatic reeds with brown cattails (anchored, floatWeight = 0)
  cattailSpots.forEach((p, idx) => {
    const geo = buildCattailReedClusterGeometry(seed + 2000 + idx * 23);
    geo.scale(p.scale, p.scale, p.scale);
    geo.rotateY(p.rotY);
    geo.translate(p.x, p.y, p.z);
    entries.push({ geo, floatWeight: 0 });
  });

  // 4. Floating notched lily pads & pink lotus blossoms (gently bobbing, floatWeight = 1)
  let lotusFlowerCount = 0;
  lilyPadSpots.forEach((p, idx) => {
    const hasLotus = Boolean(p.hasLotus);
    if (hasLotus) lotusFlowerCount += 1;
    const geo = buildLilyPadWithLotusGeometry(hasLotus, seed + 3000 + idx * 29);
    geo.scale(p.scale, p.scale, p.scale);
    geo.rotateY(p.rotY);
    geo.translate(p.x, p.y, p.z);
    entries.push({ geo, floatWeight: 1 });
  });

  // 5. Optional Remanso pier crane-lantern, wooden barrel & gently rocking moored rowboat
  if (remansoPierBoat) {
    const { staticPierProps, floatingBoat } =
      buildRemansoPierAccentsAndBoatParts(remansoPierBoat);
    entries.push({ geo: staticPierProps, floatWeight: 0 });
    entries.push({ geo: floatingBoat, floatWeight: 1 });
  }

  const mergedGeo = mergeAquaticPartsWithFloat(entries);

  const floatUniform = { value: 0 };
  const mat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.03,
    flatShading: true,
  });

  // Apply painterly surface micro-grain while preserving our gentle wave-bobbing vertex shader hook
  applyCozyPainterlySurface(mat, 'cozy_foliage', { detailStrength: 0.55 });
  const prevOnBeforeCompile = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    prevOnBeforeCompile.call(mat, shader, renderer);
    shader.uniforms.uAquaticTime = floatUniform;
    shader.vertexShader =
      'uniform float uAquaticTime;\nattribute float aFloatWeight;\n' +
      shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      /* glsl */ `
      #include <begin_vertex>
      if (aFloatWeight > 0.01) {
        float phase = position.x * 0.75 + position.z * 0.65;
        float bob = sin(uAquaticTime * 2.1 + phase) * 0.022 + cos(uAquaticTime * 1.45 - phase * 0.7) * 0.012;
        transformed.y += bob * aFloatWeight;
      }
      `
    );
  };
  mat.customProgramCacheKey = () => 'cozy-aquatic-ecosystem-v1';

  const mesh = new THREE.Mesh(mergedGeo, mat);
  mesh.name = name;
  // Submerged pebbles, floating lily pads, and shoreline reeds sit in/on water:
  // receiving shadows preserves full Cozy grounding while skipping ~7k–14k shadow-pass tris.
  mesh.castShadow = false;
  mesh.receiveShadow = true;

  const summary: CozyAquaticEcosystemSummary = {
    pebbleClusterCount: pebbleSpots.length,
    riverStoneCount: riverStoneSpots.length,
    cattailClusterCount: cattailSpots.length,
    lilyPadCount: lilyPadSpots.length,
    lotusFlowerCount,
    hasPierAccentsAndBoat: Boolean(remansoPierBoat),
  };
  mesh.userData.cozyAquaticSummary = summary;

  return {
    mesh,
    summary,
    update(elapsed: number, reducedMotion: boolean) {
      if (reducedMotion) return;
      floatUniform.value = elapsed;
    },
    applyPalette(theme: DioramaPaletteTheme) {
      const sandCol = new THREE.Color(theme.sandPath);
      const skyBotCol = new THREE.Color(theme.skyBottom);
      const isFrost = sandCol.b > sandCol.r;
      const isDusk = !isFrost && skyBotCol.r > skyBotCol.b + 0.08;
      if (isFrost) {
        mat.color.set('#dcebf4');
      } else if (isDusk) {
        mat.color.set('#f7e4d2');
      } else {
        mat.color.set('#ffffff');
      }
    },
  };
}
