import * as THREE from 'three';
import {
  EYE_COLOR_OPTIONS,
  FOOTWEAR_OPTIONS,
  HAIR_COLOR_OPTIONS,
  MATERIAL_FINISH_OPTIONS,
  OUTFIT_OPTIONS,
  PANTS_COLOR_OPTIONS,
  SKIN_TONE_OPTIONS,
  type AvatarAppearance,
  type BackGearId,
  type EyebrowStyleId,
  type FacialFeatureId,
  type MaterialFinishOption,
} from '../content/avatarCatalog';
import { batchGroupMeshesByMaterial, mergeStaticGeometries } from './dioramaProps';
import { disposeObject3DTree } from './webglRuntime';

export type MitoEmoteId = 'wave' | 'celebrate' | 'inspect';

export interface BuiltMitoRig {
  readonly root: THREE.Group;
  readonly bodyRoot: THREE.Group;
  readonly hipsGroup: THREE.Group;
  readonly torsoGroup: THREE.Group;
  readonly neckGroup: THREE.Group;
  readonly headGroup: THREE.Group;
  readonly leftArm: THREE.Group;
  readonly rightArm: THREE.Group;
  readonly leftForearm: THREE.Group;
  readonly rightForearm: THREE.Group;
  readonly leftHand: THREE.Group;
  readonly rightHand: THREE.Group;
  readonly leftLeg: THREE.Group;
  readonly rightLeg: THREE.Group;
  readonly leftShin: THREE.Group;
  readonly rightShin: THREE.Group;
  readonly hairSlot: THREE.Group;
  readonly outfitSlot: THREE.Group;
  readonly footwearSlot: THREE.Group;
  readonly accessorySlot: THREE.Group;
  readonly backGearSlot: THREE.Group;
  updateAppearance(appearance: AvatarAppearance): void;
  animate(
    elapsedSeconds: number,
    reducedMotion: boolean,
    walkSpeedRatio?: number,
    dt?: number,
    isSprinting?: boolean,
    turnRate?: number
  ): void;
  triggerInteract(): void;
  triggerJump(): void;
  triggerEmote(emote: MitoEmoteId): void;
  dispose(): void;
}

function findSwatch<T extends { readonly id: string }>(
  list: readonly T[],
  id: string
): T {
  return list.find((item) => item.id === id) ?? list[0];
}

function makeMat(
  color: string,
  roughness: number,
  metalness: number,
  flatShading = true
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: Math.max(0.74, Math.min(0.96, roughness)),
    metalness: Math.min(0.12, Math.max(0, metalness)),
    flatShading,
  });
}

function clearGroup(group: THREE.Group): void {
  while (group.children.length > 0) {
    const child = group.children[0];
    group.remove(child);
    disposeObject3DTree(child);
  }
}

function finalizeFacetedGeometry(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const nonIndexed = geo.index ? geo.toNonIndexed() : geo;
  if (nonIndexed !== geo) {
    geo.dispose();
  }
  nonIndexed.computeVertexNormals();
  return nonIndexed;
}

/**
 * Builds a chamfered 3-tier octagonal beveled box with crisp flat-shaded catch planes
 * along every vertical edge and top/bottom rim — signature high-detail Low Poly craft.
 */
export function createBeveledBoxGeometry(
  w: number,
  h: number,
  d: number,
  bevel: number,
  taperTopX = 1,
  taperTopZ = 1,
  taperBottomX = 1,
  taperBottomZ = 1
): THREE.BufferGeometry {
  const b = Math.min(bevel, w * 0.34, h * 0.34, d * 0.34);
  const hw = w * 0.5;
  const hh = h * 0.5;
  const hd = d * 0.5;

  const ringDefs: readonly {
    readonly y: number;
    readonly rx: number;
    readonly rz: number;
    readonly bx: number;
    readonly bz: number;
  }[] = [
    {
      y: -hh,
      rx: Math.max(0.002, (hw - b) * taperBottomX),
      rz: Math.max(0.002, (hd - b) * taperBottomZ),
      bx: Math.max(0.001, (hw - b * 1.42) * taperBottomX),
      bz: Math.max(0.001, (hd - b * 1.42) * taperBottomZ),
    },
    {
      y: -hh + b,
      rx: Math.max(0.003, hw * taperBottomX),
      rz: Math.max(0.003, hd * taperBottomZ),
      bx: Math.max(0.002, (hw - b) * taperBottomX),
      bz: Math.max(0.002, (hd - b) * taperBottomZ),
    },
    {
      y: hh - b,
      rx: Math.max(0.003, hw * taperTopX),
      rz: Math.max(0.003, hd * taperTopZ),
      bx: Math.max(0.002, (hw - b) * taperTopX),
      bz: Math.max(0.002, (hd - b) * taperTopZ),
    },
    {
      y: hh,
      rx: Math.max(0.002, (hw - b) * taperTopX),
      rz: Math.max(0.002, (hd - b) * taperTopZ),
      bx: Math.max(0.001, (hw - b * 1.42) * taperTopX),
      bz: Math.max(0.001, (hd - b * 1.42) * taperTopZ),
    },
  ];

  // 8 chamfered vertices per ring (counter-clockwise looking from +Y)
  const positions: number[] = [];
  const indices: number[] = [];
  const ringVerts = 8;

  for (const r of ringDefs) {
    const pts: readonly [number, number][] = [
      [r.bx, r.rz],
      [r.rx, r.bz],
      [r.rx, -r.bz],
      [r.bx, -r.rz],
      [-r.bx, -r.rz],
      [-r.rx, -r.bz],
      [-r.rx, r.bz],
      [-r.bx, r.rz],
    ];
    for (const [x, z] of pts) {
      positions.push(x, r.y, z);
    }
  }

  for (let tier = 0; tier < ringDefs.length - 1; tier += 1) {
    const r0 = tier * ringVerts;
    const r1 = (tier + 1) * ringVerts;
    for (let j = 0; j < ringVerts; j += 1) {
      const next = (j + 1) % ringVerts;
      const a = r0 + j;
      const bIdx = r0 + next;
      const c = r1 + next;
      const dIdx = r1 + j;
      // Outward winding for CCW ring from +Y
      indices.push(a, bIdx, c, a, c, dIdx);
    }
  }

  // Bottom cap (facing -Y)
  const bottomCenter = positions.length / 3;
  positions.push(0, -hh, 0);
  for (let j = 0; j < ringVerts; j += 1) {
    const next = (j + 1) % ringVerts;
    indices.push(bottomCenter, next, j);
  }

  // Top cap (facing +Y)
  const topCenter = positions.length / 3;
  positions.push(0, hh, 0);
  const topRing = (ringDefs.length - 1) * ringVerts;
  for (let j = 0; j < ringVerts; j += 1) {
    const next = (j + 1) % ringVerts;
    indices.push(topCenter, topRing + j, topRing + next);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  return finalizeFacetedGeometry(geo);
}

/**
 * Builds a minimal-segment beveled box directly from THREE.BoxGeometry(1, 1, 1, 3, 3, 3)
 * with exact closed-form single-plane 45° edge chamfers and flat triangular corner bevels
 * (ideal for robust, angular Low Poly hands, fingers, and thumbs).
 */
function createMinimalBeveledBoxGeometry(
  w: number,
  h: number,
  d: number,
  bevel: number,
  taperTopX = 1,
  taperTopZ = 1,
  taperBottomX = 1,
  taperBottomZ = 1
): THREE.BufferGeometry {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const hd = d * 0.5;
  const b = Math.min(bevel, hw * 0.42, hh * 0.42, hd * 0.42);
  const cornerInset = (2 / 3) * b;

  const box = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3);
  const pos = box.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i += 1) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);

    const onX = Math.abs(vx) > 0.45;
    const onY = Math.abs(vy) > 0.45;
    const onZ = Math.abs(vz) > 0.45;
    const n = (onX ? 1 : 0) + (onY ? 1 : 0) + (onZ ? 1 : 0);

    const sx = Math.sign(vx);
    const sy = Math.sign(vy);
    const sz = Math.sign(vz);

    let x: number;
    let y: number;
    let z: number;

    if (n === 1) {
      x = sx * (onX ? hw : hw - b);
      y = sy * (onY ? hh : hh - b);
      z = sz * (onZ ? hd : hd - b);
    } else if (n === 2) {
      x = sx * (onX ? hw - b * 0.5 : hw - b);
      y = sy * (onY ? hh - b * 0.5 : hh - b);
      z = sz * (onZ ? hd - b * 0.5 : hd - b);
    } else {
      x = sx * (hw - cornerInset);
      y = sy * (hh - cornerInset);
      z = sz * (hd - cornerInset);
    }

    const u = Math.max(0, Math.min(1, (y + hh) / Math.max(0.0001, h)));
    const scaleX = taperBottomX + (taperTopX - taperBottomX) * u;
    const scaleZ = taperBottomZ + (taperTopZ - taperBottomZ) * u;
    pos.setXYZ(i, x * scaleX, y, z * scaleZ);
  }

  pos.needsUpdate = true;
  return finalizeFacetedGeometry(box);
}

/**
 * Builds a chamfered polygonal prism (beveled cylinder) with flat shaded facets.
 */
export function createBeveledPrismGeometry(
  rTop: number,
  rBottom: number,
  h: number,
  radialSegments = 8,
  bevel = 0.014,
  scaleX = 1,
  scaleZ = 1
): THREE.BufferGeometry {
  const b = Math.min(bevel, h * 0.28, rTop * 0.35, rBottom * 0.35);
  const hh = h * 0.5;
  const rings: readonly [number, number][] = [
    [-hh, Math.max(0.002, rBottom - b * 0.9)],
    [-hh + b, rBottom],
    [hh - b, rTop],
    [hh, Math.max(0.002, rTop - b * 0.9)],
  ];

  const positions: number[] = [];
  const indices: number[] = [];

  for (const [y, r] of rings) {
    for (let j = 0; j < radialSegments; j += 1) {
      const a = (j / radialSegments) * Math.PI * 2 + Math.PI / radialSegments;
      positions.push(Math.cos(a) * r * scaleX, y, Math.sin(a) * r * scaleZ);
    }
  }

  for (let tier = 0; tier < rings.length - 1; tier += 1) {
    const r0 = tier * radialSegments;
    const r1 = (tier + 1) * radialSegments;
    for (let j = 0; j < radialSegments; j += 1) {
      const next = (j + 1) % radialSegments;
      const a = r0 + j;
      const bIdx = r0 + next;
      const c = r1 + next;
      const dIdx = r1 + j;
      indices.push(a, dIdx, c, a, c, bIdx);
    }
  }

  const bottomCenter = positions.length / 3;
  positions.push(0, -hh, 0);
  for (let j = 0; j < radialSegments; j += 1) {
    const next = (j + 1) % radialSegments;
    indices.push(bottomCenter, j, next);
  }

  const topCenter = positions.length / 3;
  positions.push(0, hh, 0);
  const topRing = (rings.length - 1) * radialSegments;
  for (let j = 0; j < radialSegments; j += 1) {
    const next = (j + 1) % radialSegments;
    indices.push(topCenter, topRing + next, topRing + j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  return finalizeFacetedGeometry(geo);
}

/**
 * Builds a crisp angular faceted lock/spike wedge (diamond-hex cross-section) for hair & beard.
 * Base sits at origin (y=0), extends toward +Y (or custom direction via rotation).
 */
export function createFacetedWedgeGeometry(
  baseW: number,
  baseD: number,
  length: number,
  bendX = 0,
  bendZ = 0
): THREE.BufferGeometry {
  const hw = baseW * 0.5;
  const hd = baseD * 0.5;
  const segments = 6;
  const ringSpecs: readonly {
    readonly y: number;
    readonly sx: number;
    readonly sz: number;
    readonly ox: number;
    readonly oz: number;
  }[] = [
    { y: 0, sx: 0.78, sz: 0.78, ox: 0, oz: 0 },
    { y: length * 0.28, sx: 1.0, sz: 1.0, ox: bendX * 0.22, oz: bendZ * 0.22 },
    { y: length * 0.68, sx: 0.58, sz: 0.56, ox: bendX * 0.65, oz: bendZ * 0.65 },
  ];

  const positions: number[] = [];
  const indices: number[] = [];

  for (const r of ringSpecs) {
    const pts: readonly [number, number][] = [
      [0, hd * r.sz],
      [hw * r.sx, hd * 0.35 * r.sz],
      [hw * 0.72 * r.sx, -hd * 0.72 * r.sz],
      [0, -hd * r.sz],
      [-hw * 0.72 * r.sx, -hd * 0.72 * r.sz],
      [-hw * r.sx, hd * 0.35 * r.sz],
    ];
    for (const [x, z] of pts) {
      positions.push(x + r.ox, r.y, z + r.oz);
    }
  }

  for (let tier = 0; tier < ringSpecs.length - 1; tier += 1) {
    const r0 = tier * segments;
    const r1 = (tier + 1) * segments;
    for (let j = 0; j < segments; j += 1) {
      const next = (j + 1) % segments;
      indices.push(r0 + j, r0 + next, r1 + next, r0 + j, r1 + next, r1 + j);
    }
  }

  const baseCenter = positions.length / 3;
  positions.push(0, -length * 0.04, 0);
  for (let j = 0; j < segments; j += 1) {
    const next = (j + 1) % segments;
    indices.push(baseCenter, next, j);
  }

  const tipIdx = positions.length / 3;
  positions.push(bendX, length, bendZ);
  const lastRing = (ringSpecs.length - 1) * segments;
  for (let j = 0; j < segments; j += 1) {
    const next = (j + 1) % segments;
    indices.push(tipIdx, lastRing + j, lastRing + next);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  return finalizeFacetedGeometry(geo);
}

// Compact heroic rig constants (grounded flush at Y = 0.00; total height ~1.58)
const HIPS_BASE_Y = 0.48;
const TORSO_BASE_Y = 0.03;
const HEAD_BASE_Y = 0.71;
const SHOULDER_X = 0.312;
const SHOULDER_Y = 0.418;
const ARM_OUTWARD_Z = 0.115;

// Expressive faceted face constants (headGroup local space)
const EYE_X = 0.064;
const EYE_Y = 0.012;
const EYE_Z = 0.161;
// Positive X rotation swings hanging lid backward (-Z) cleanly inside the brow recess when open; 0.0 closes flush over eye
const EYELID_OPEN_ROT_X = 1.54;
const EYELID_CLOSED_ROT_X = 0.0;

/**
 * Builds a single flat-shaded faceted head (`MitoSculptedHead`) combining:
 * - planar chamfered cranium, angled temples, overhanging brow ridge
 * - real recessed orbital eye shelf across the upper face
 * - clean faceted cheekbones, tapered strong heroic jaw, chamfered chin
 * - chunky beveled outer ears integrated seamlessly on the sides
 */
export function buildFacetedHeadGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Structured 7-tier x 12-column planar-beveled head loft
  // Angles ordered CCW looking from +Y (0 = front-right, 11 = front-left)
  const cols = 12;
  const colAngles: readonly number[] = [
    0.16, // 0: front center-right (eye inner/nose side)
    0.48, // 1: front outer-right (eye outer/cheekbone)
    0.86, // 2: front-right corner bevel
    1.32, // 3: right temple front
    1.82, // 4: right temple back
    2.45, // 5: back-right bevel
    Math.PI, // 6: back center
    -2.45, // 7: back-left bevel
    -1.82, // 8: left temple back
    -1.32, // 9: left temple front
    -0.86, // 10: front-left corner bevel
    -0.48, // 11: front outer-left (eye outer/cheekbone)
  ];
  // Use exact symmetric 12-column layout (including explicit front-center-left at -0.16)
  const symCols = 12;
  const symAngles: readonly number[] = [
    0.17, // 0: front inner-right
    0.52, // 1: front outer-right
    0.92, // 2: front-right chamfer
    1.48, // 3: side right
    2.18, // 4: back-right chamfer
    2.82, // 5: back right
    -2.82, // 6: back left
    -2.18, // 7: back-left chamfer
    -1.48, // 8: side left
    -0.92, // 9: front-left chamfer
    -0.52, // 10: front outer-left
    -0.17, // 11: front inner-left
  ];
  void colAngles;

  interface HeadTier {
    readonly y: number;
    readonly rx: number;
    readonly rzFront: number;
    readonly rzBack: number;
    readonly eyeRecess: number;
    readonly cheekBump: number;
    readonly chinPush: number;
  }

  const tiers: readonly HeadTier[] = [
    // 0: underside chin/jaw cap (tapered heroic chin)
    {
      y: -0.19,
      rx: 0.096,
      rzFront: 0.112,
      rzBack: 0.1,
      eyeRecess: 0,
      cheekBump: 0,
      chinPush: 0.014,
    },
    // 1: lower jaw / chin plane
    {
      y: -0.142,
      rx: 0.148,
      rzFront: 0.168,
      rzBack: 0.142,
      eyeRecess: 0,
      cheekBump: 0,
      chinPush: 0.014,
    },
    // 2: cheek & upper jaw plane (warm heroic cheekbones)
    {
      y: -0.056,
      rx: 0.19,
      rzFront: 0.184,
      rzBack: 0.172,
      eyeRecess: 0,
      cheekBump: 0.014,
      chinPush: 0,
    },
    // 3: orbital eye shelf lower edge (recessed cleanly under brow)
    {
      y: -0.016,
      rx: 0.196,
      rzFront: 0.18,
      rzBack: 0.184,
      eyeRecess: 0.024,
      cheekBump: 0.006,
      chinPush: 0,
    },
    // 4: orbital eye shelf upper edge
    {
      y: 0.048,
      rx: 0.198,
      rzFront: 0.182,
      rzBack: 0.188,
      eyeRecess: 0.022,
      cheekBump: 0,
      chinPush: 0,
    },
    // 5: overhanging brow ridge & forehead
    {
      y: 0.098,
      rx: 0.198,
      rzFront: 0.194,
      rzBack: 0.188,
      eyeRecess: -0.006,
      cheekBump: 0,
      chinPush: 0,
    },
    // 6: chamfered upper cranium
    {
      y: 0.172,
      rx: 0.18,
      rzFront: 0.17,
      rzBack: 0.172,
      eyeRecess: 0,
      cheekBump: 0,
      chinPush: 0,
    },
    // 7: crown flat bevel cap
    {
      y: 0.206,
      rx: 0.125,
      rzFront: 0.12,
      rzBack: 0.122,
      eyeRecess: 0,
      cheekBump: 0,
      chinPush: 0,
    },
  ];

  const positions: number[] = [];
  const indices: number[] = [];

  for (const tier of tiers) {
    for (let c = 0; c < symCols; c += 1) {
      const a = symAngles[c];
      const sinA = Math.sin(a);
      const cosA = Math.cos(a);
      const isFront = cosA > 0;
      let x = sinA * tier.rx;
      let z = cosA * (isFront ? tier.rzFront : tier.rzBack);

      // Flatten front facial plane slightly so eyes, nose & mouth sit on crisp planar facets
      if (c === 0 || c === 11) {
        z *= 0.965;
        z += tier.chinPush;
      }
      // Recess orbital eye sockets across front eye columns (0, 1, 10, 11)
      if ((c === 1 || c === 10) && tier.eyeRecess !== 0) {
        z -= tier.eyeRecess;
      } else if ((c === 0 || c === 11) && tier.eyeRecess > 0) {
        z -= tier.eyeRecess * 0.45;
      }
      // Subtle angled cheek plane accent
      if ((c === 1 || c === 2 || c === 9 || c === 10) && tier.cheekBump > 0) {
        z += tier.cheekBump;
        x += Math.sign(x) * tier.cheekBump * 0.35;
      }

      positions.push(x, tier.y, z);
    }
  }

  for (let t = 0; t < tiers.length - 1; t += 1) {
    const r0 = t * symCols;
    const r1 = (t + 1) * symCols;
    for (let c = 0; c < symCols; c += 1) {
      const next = (c + 1) % symCols;
      const a = r0 + c;
      const b = r0 + next;
      const cIdx = r1 + next;
      const d = r1 + c;
      indices.push(a, b, cIdx, a, cIdx, d);
    }
  }

  // Bottom cap
  const botCenter = positions.length / 3;
  positions.push(0, tiers[0].y - 0.008, -0.006);
  for (let c = 0; c < symCols; c += 1) {
    const next = (c + 1) % symCols;
    indices.push(botCenter, next, c);
  }

  // Top cap
  const topCenter = positions.length / 3;
  positions.push(0, tiers[tiers.length - 1].y + 0.006, 0);
  const topRing = (tiers.length - 1) * symCols;
  for (let c = 0; c < symCols; c += 1) {
    const next = (c + 1) % symCols;
    indices.push(topCenter, topRing + c, topRing + next);
  }

  void cols;
  const skullGeo = new THREE.BufferGeometry();
  skullGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  skullGeo.setIndex(indices);
  parts.push(finalizeFacetedGeometry(skullGeo));

  // Chunky beveled Low Poly ears (matching Images 1-4)
  for (const side of [-1, 1] as const) {
    const ear = createBeveledBoxGeometry(
      0.042,
      0.088,
      0.054,
      0.012,
      0.92,
      0.88,
      0.8,
      0.82
    );
    ear.rotateZ(side * 0.08);
    ear.rotateY(side * -0.24);
    ear.translate(side * 0.204, -0.004, -0.008);
    parts.push(ear);
  }

  return mergeStaticGeometries(parts);
}

export function buildFacetedInnerEarsGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1] as const) {
    // Embedded cleanly on front-outer ear face with positive relief (zero coplanar z-fighting)
    const concha = createBeveledBoxGeometry(0.016, 0.048, 0.026, 0.004);
    concha.rotateZ(side * 0.08);
    concha.rotateY(side * -0.24);
    concha.translate(side * 0.21, -0.006, 0.007);
    parts.push(concha);
  }
  return mergeStaticGeometries(parts);
}

/**
 * Builds the signature chunky beveled prismatic nose from reference Images 1-3:
 * narrow bridge rising between eyes, broader angled tip, crisp underside bevel.
 */
export function buildPrismaticNoseGeometry(): THREE.BufferGeometry {
  const nose = createBeveledBoxGeometry(
    0.064,
    0.06,
    0.064,
    0.014,
    0.58,
    0.48,
    1.08,
    1.04
  );
  nose.rotateX(0.14);
  nose.translate(0, -0.022, 0.186);
  return nose;
}

/**
 * Builds a sturdy beveled Low Poly neck deeply anchored into both the torso and skull base
 * so head pitch/tilt never exposes a neck gap.
 */
export function buildFacetedNeckGeometry(): THREE.BufferGeometry {
  const neck = createBeveledPrismGeometry(0.09, 0.116, 0.2, 8, 0.014, 1.06, 0.94);
  neck.translate(0, 0.095, 0);
  return neck;
}

/**
 * Builds a robust, angular faceted hand (1 single draw call per hand) using minimal-segment
 * beveled BoxGeometry blocks matching Mito's compact body proportions:
 * - deeply seated wrist plug tucked well inside the leather wrist bracer
 * - chunky beveled block palm + continuous knuckle bridge
 * - solid 2-block beveled thumb rooted cleanly into the palm's thenar pad
 * - 4 sturdy angular beveled fingers united across the palm with crisp bevel grooves & zero floating tips
 */
export function buildFacetedHandGeometry(side: -1 | 1): THREE.BufferGeometry {
  const inner = -side;
  const parts: THREE.BufferGeometry[] = [];

  const pushPart = (
    geo: THREE.BufferGeometry,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0
  ) => {
    if (rx !== 0) geo.rotateX(rx);
    if (ry !== 0) geo.rotateY(ry);
    if (rz !== 0) geo.rotateZ(rz);
    geo.translate(x, y, z);
    parts.push(geo);
  };

  // 1) Sturdy wrist plug buried deeply inside the leather wrist bracer (zero wrist gap on sway)
  pushPart(
    createMinimalBeveledBoxGeometry(0.082, 0.048, 0.092, 0.01, 0.94, 0.94, 1.04, 1.04),
    0,
    0.004,
    0
  );

  // 2) Chunky beveled rectangular palm block
  pushPart(
    createMinimalBeveledBoxGeometry(0.078, 0.096, 0.118, 0.014, 0.94, 0.92, 1.04, 1.03),
    0,
    -0.056,
    0.002
  );

  // 3) Continuous beveled knuckle bridge fusing palm cleanly into all 4 finger bases
  pushPart(
    createMinimalBeveledBoxGeometry(0.068, 0.032, 0.116, 0.008),
    side * 0.008,
    -0.096,
    0.002
  );

  // 4) Beveled thenar pad & robust 2-block angular thumb overlapping cleanly at every joint
  pushPart(
    createMinimalBeveledBoxGeometry(0.056, 0.058, 0.058, 0.01),
    inner * 0.014,
    -0.052,
    0.048,
    -0.22,
    0,
    inner * -0.14
  );
  pushPart(
    createMinimalBeveledBoxGeometry(0.036, 0.048, 0.038, 0.007, 0.98, 0.98, 0.92, 0.92),
    inner * 0.024,
    -0.068,
    0.07,
    -0.46,
    0,
    inner * -0.2
  );
  pushPart(
    createMinimalBeveledBoxGeometry(0.033, 0.04, 0.034, 0.006, 0.96, 0.96, 0.84, 0.84),
    inner * 0.035,
    -0.098,
    0.084,
    -0.16,
    0,
    inner * -0.38
  );

  // 5) 4 sturdy beveled angular fingers tightly united side-by-side with crisp bevel grooves
  const fingerSpecs: readonly {
    readonly z: number;
    readonly w: number;
    readonly d: number;
    readonly l1: number;
    readonly l2: number;
    readonly curl1: number;
    readonly curl2: number;
  }[] = [
    // Index
    { z: 0.041, w: 0.034, d: 0.0285, l1: 0.048, l2: 0.038, curl1: 0.16, curl2: 0.44 },
    // Middle (broadest & longest)
    { z: 0.014, w: 0.035, d: 0.029, l1: 0.052, l2: 0.042, curl1: 0.2, curl2: 0.5 },
    // Ring
    { z: -0.013, w: 0.034, d: 0.0285, l1: 0.048, l2: 0.038, curl1: 0.24, curl2: 0.56 },
    // Pinky
    { z: -0.039, w: 0.031, d: 0.0265, l1: 0.041, l2: 0.033, curl1: 0.28, curl2: 0.62 },
  ];

  for (const f of fingerSpecs) {
    // Proximal block starts inside the knuckle bridge (knuckY = -0.094) for zero base gap
    const knuckY = -0.094;
    const p1Half = f.l1 * 0.5;
    const p1X = inner * Math.sin(f.curl1) * p1Half;
    const p1Y = knuckY - Math.cos(f.curl1) * p1Half;
    pushPart(
      createMinimalBeveledBoxGeometry(f.w, f.l1, f.d, 0.0065, 1.0, 1.0, 0.94, 0.96),
      p1X,
      p1Y,
      f.z,
      0,
      0,
      inner * -f.curl1
    );

    // Distal block overlaps proximal tip deeply (l1 - 0.014) so zero dark seam appears from any angle
    const jointDist = f.l1 - 0.014;
    const jointX = inner * Math.sin(f.curl1) * jointDist;
    const jointY = knuckY - Math.cos(f.curl1) * jointDist;
    const p2Half = f.l2 * 0.5;
    const p2X = jointX + inner * Math.sin(f.curl2) * p2Half;
    const p2Y = jointY - Math.cos(f.curl2) * p2Half;
    pushPart(
      createMinimalBeveledBoxGeometry(
        f.w * 0.94,
        f.l2,
        f.d * 0.95,
        0.0055,
        0.98,
        0.98,
        0.84,
        0.88
      ),
      p2X,
      p2Y,
      f.z,
      0,
      0,
      inner * -f.curl2
    );
  }

  return mergeStaticGeometries(parts);
}

/**
 * Evaluates a calm, organic blink factor in [0, 1] across a 7.8s cycle containing
 * one serene single blink and one occasional soft double-blink.
 */
function evaluateSereneBlink(elapsedSeconds: number): number {
  const cycle = ((elapsedSeconds % 7.8) + 7.8) % 7.8;
  const evalPulse = (start: number, duration: number): number => {
    if (cycle < start || cycle > start + duration) return 0;
    const u = (cycle - start) / duration;
    if (u < 0.34) {
      const k = u / 0.34;
      return k * k * (3 - 2 * k);
    }
    const k = (u - 0.34) / 0.66;
    return 1 - k * k * (3 - 2 * k);
  };
  return Math.max(evalPulse(3.15, 0.17), evalPulse(6.85, 0.16), evalPulse(7.16, 0.16));
}

interface BuiltHairResult {
  readonly group: THREE.Group;
  readonly ponytailGroup: THREE.Group | null;
}

/**
 * Builds a snug, faceted beveled skull cap hugging the cranium, temples, and back of head
 * cleanly above the brow & jawline (zero smooth dome, zero poking beneath the chin).
 */
export function buildFacetedHairCapGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Crown beveled shell angled gently back so it hugs the cranium cleanly without a flat front bar
  const crown = createBeveledBoxGeometry(
    0.422,
    0.15,
    0.39,
    0.054,
    0.76,
    0.76,
    0.99,
    0.97
  );
  crown.rotateX(-0.1);
  crown.translate(0, 0.168, -0.018);
  parts.push(crown);

  // Back-of-head faceted occiput shell covering cleanly down to the nape
  const occiput = createBeveledBoxGeometry(
    0.412,
    0.265,
    0.225,
    0.038,
    1.0,
    1.0,
    0.88,
    0.88
  );
  occiput.translate(0, 0.008, -0.102);
  parts.push(occiput);

  // Tapered side temple shields hugging the cranium smoothly above the ears (zero boxy step)
  for (const side of [-1, 1] as const) {
    const temple = createBeveledBoxGeometry(
      0.044,
      0.135,
      0.175,
      0.014,
      0.86,
      0.92,
      0.84,
      0.94
    );
    temple.translate(side * 0.184, 0.096, -0.018);
    parts.push(temple);
  }

  return mergeStaticGeometries(parts);
}

/**
 * Builds crisp angular faceted hairstyles (`flatShading: true`) anchored seamlessly
 * to the compact beveled head with bold silhouettes from front, 3/4, and back.
 */
function buildHairMesh(
  hairstyle: AvatarAppearance['hairstyle'],
  primaryHex: string,
  shadeHex: string,
  finish: MaterialFinishOption
): BuiltHairResult {
  const group = new THREE.Group();
  group.name = `Hair_${hairstyle}`;
  let ponytailGroup: THREE.Group | null = null;

  const hairMat = makeMat(primaryHex, Math.min(0.86, finish.roughness), 0.04, true);
  const hairShadeMat = makeMat(
    shadeHex,
    Math.min(0.92, finish.roughness + 0.05),
    0.03,
    true
  );
  const ribbonMat = makeMat('#d4a64a', finish.trimRoughness, finish.trimMetalness, true);

  // 1) Snug faceted skull cap
  const cap = new THREE.Mesh(buildFacetedHairCapGeometry(), hairMat);
  cap.castShadow = true;
  cap.receiveShadow = true;
  group.add(cap);

  // 2) Crisp beveled sideburns tucked cleanly in front of ears
  for (const side of [-1, 1] as const) {
    const burn = new THREE.Mesh(
      createFacetedWedgeGeometry(0.046, 0.036, 0.105, side * -0.006, 0.006),
      hairShadeMat
    );
    burn.position.set(side * 0.182, 0.068, 0.052);
    burn.rotation.set(0.08, 0, Math.PI + side * -0.06);
    burn.castShadow = true;
    group.add(burn);
  }

  const addWedge = (
    w: number,
    d: number,
    len: number,
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    bendX = 0,
    bendZ = 0,
    shade = false,
    parent: THREE.Group = group
  ) => {
    const mesh = new THREE.Mesh(
      createFacetedWedgeGeometry(w, d, len, bendX, bendZ),
      shade ? hairShadeMat : hairMat
    );
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
  };

  if (hairstyle === 'mito-spiky') {
    // Layered asymmetrical diagonal swept bangs breaking up the hairline (inspired by Image 4!)
    addWedge(0.11, 0.074, 0.16, -0.035, 0.205, 0.132, 1.72, -0.1, 0.56, -0.02, 0.015);
    addWedge(0.105, 0.072, 0.155, 0.055, 0.208, 0.136, 1.56, 0.08, 0.36, -0.02, 0.02);
    addWedge(
      0.095,
      0.068,
      0.148,
      0.125,
      0.185,
      0.122,
      1.78,
      0.24,
      -0.42,
      0.02,
      0.015,
      true
    );
    addWedge(
      0.092,
      0.068,
      0.142,
      -0.128,
      0.18,
      0.118,
      1.82,
      -0.22,
      0.48,
      -0.02,
      0.015,
      true
    );

    // Energetic heroic crown spikes swept dynamically up & back with crisp facet catch planes
    addWedge(0.135, 0.11, 0.23, -0.06, 0.195, 0.035, -0.35, -0.15, 0.36, -0.04, -0.04);
    addWedge(0.145, 0.115, 0.255, 0.045, 0.2, 0.02, -0.38, 0.12, -0.28, 0.04, -0.05);
    addWedge(
      0.12,
      0.098,
      0.205,
      -0.145,
      0.168,
      -0.025,
      -0.26,
      -0.25,
      0.78,
      -0.03,
      -0.03,
      true
    );
    addWedge(
      0.12,
      0.098,
      0.205,
      0.145,
      0.168,
      -0.025,
      -0.26,
      0.25,
      -0.78,
      0.03,
      -0.03,
      true
    );

    // Back crown & layered angular nape wedges
    addWedge(0.145, 0.105, 0.21, 0, 0.185, -0.11, -1.12, 0, 0, 0, -0.04);
    addWedge(0.12, 0.092, 0.19, -0.115, 0.13, -0.145, -1.28, -0.34, 0.42, 0, -0.03, true);
    addWedge(0.12, 0.092, 0.19, 0.115, 0.13, -0.145, -1.28, 0.34, -0.42, 0, -0.03, true);

    // Stepped nape hair tips hugging back of neck
    addWedge(0.095, 0.068, 0.155, -0.09, -0.03, -0.185, 2.86, 0, -0.18, 0, -0.02, true);
    addWedge(0.115, 0.074, 0.175, 0, -0.035, -0.195, 2.9, 0, 0, 0, -0.025, true);
    addWedge(0.095, 0.068, 0.155, 0.09, -0.03, -0.185, 2.86, 0, 0.18, 0, -0.02, true);
  } else if (hairstyle === 'short-curly') {
    const curls: readonly [number, number, number, number][] = [
      [0, 0.255, 0.04, 0.105],
      [-0.125, 0.235, 0.065, 0.096],
      [0.125, 0.235, 0.065, 0.096],
      [-0.205, 0.145, 0.02, 0.088],
      [0.205, 0.145, 0.02, 0.088],
      [-0.195, 0.155, -0.11, 0.092],
      [0.195, 0.155, -0.11, 0.092],
      [0, 0.245, -0.115, 0.108],
      [-0.11, 0.11, -0.205, 0.092],
      [0.11, 0.11, -0.205, 0.092],
      [0, 0.02, -0.22, 0.088],
      [-0.068, 0.185, 0.155, 0.068],
      [0.068, 0.185, 0.155, 0.068],
    ];
    curls.forEach(([x, y, z, r], idx) => {
      const puff = new THREE.Mesh(
        new THREE.DodecahedronGeometry(r, 0),
        idx % 2 === 0 ? hairMat : hairShadeMat
      );
      puff.position.set(x, y, z);
      puff.castShadow = true;
      group.add(puff);
    });
  } else if (hairstyle === 'wavy-shoulder') {
    // Tiered angular locks swept gracefully sideways & downward framing temples like Image 1!
    for (const side of [-1, 1] as const) {
      addWedge(
        0.105,
        0.072,
        0.17,
        side * 0.025,
        0.195,
        0.135,
        2.12,
        side * -0.16,
        side * -0.78,
        side * 0.02,
        0.01
      );
      addWedge(
        0.11,
        0.09,
        0.34,
        side * 0.215,
        0.08,
        0.005,
        Math.PI - 0.06,
        0,
        side * -0.12,
        side * 0.02,
        0,
        true
      );
      addWedge(
        0.135,
        0.105,
        0.39,
        side * 0.15,
        0.06,
        -0.145,
        Math.PI + 0.16,
        0,
        side * -0.08,
        0,
        -0.03
      );
    }
    addWedge(0.18, 0.115, 0.42, 0, 0.07, -0.18, Math.PI + 0.2, 0, 0, 0, -0.035, true);
    // Stepped upper back ridge
    const backRidge = new THREE.Mesh(
      createBeveledBoxGeometry(0.38, 0.14, 0.14, 0.026, 0.94, 0.9, 1.05, 1.05),
      hairMat
    );
    backRidge.position.set(0, 0.06, -0.185);
    backRidge.castShadow = true;
    group.add(backRidge);
  } else if (hairstyle === 'braided-crown') {
    const segments = 12;
    for (let i = 0; i < segments; i += 1) {
      const theta = (i / segments) * Math.PI * 2;
      const bead = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.052, 0),
        i % 2 === 0 ? hairMat : hairShadeMat
      );
      bead.position.set(Math.cos(theta) * 0.23, 0.185, Math.sin(theta) * 0.215 - 0.012);
      group.add(bead);
    }
    ponytailGroup = new THREE.Group();
    ponytailGroup.position.set(0, 0.03, -0.23);
    for (let j = 0; j < 5; j += 1) {
      const link = new THREE.Mesh(
        createBeveledBoxGeometry(0.11 - j * 0.01, 0.09, 0.095 - j * 0.008, 0.02),
        j % 2 === 0 ? hairMat : hairShadeMat
      );
      link.position.set(0, -j * 0.078, -j * 0.012);
      link.castShadow = true;
      ponytailGroup.add(link);
    }
    const tie = new THREE.Mesh(
      createBeveledPrismGeometry(0.044, 0.044, 0.032, 6, 0.008),
      ribbonMat
    );
    tie.position.set(0, -0.355, -0.05);
    ponytailGroup.add(tie);
    group.add(ponytailGroup);
  } else if (hairstyle === 'cropped-fade') {
    const topBlock = new THREE.Mesh(
      createBeveledBoxGeometry(0.42, 0.125, 0.39, 0.034, 0.92, 0.92, 1.02, 1.02),
      hairMat
    );
    topBlock.position.set(0, 0.205, -0.008);
    topBlock.castShadow = true;
    group.add(topBlock);

    const frontEdge = new THREE.Mesh(
      createBeveledBoxGeometry(0.32, 0.064, 0.11, 0.016),
      hairShadeMat
    );
    frontEdge.position.set(0, 0.185, 0.145);
    group.add(frontEdge);
  } else if (hairstyle === 'high-ponytail') {
    const frontLift = new THREE.Mesh(
      createBeveledBoxGeometry(0.32, 0.076, 0.14, 0.022),
      hairMat
    );
    frontLift.position.set(0, 0.2, 0.12);
    frontLift.rotation.x = -0.24;
    group.add(frontLift);

    const band = new THREE.Mesh(
      createBeveledPrismGeometry(0.068, 0.068, 0.036, 8, 0.008),
      ribbonMat
    );
    band.position.set(0, 0.18, -0.22);
    band.rotation.x = Math.PI / 2 - 0.52;
    group.add(band);

    ponytailGroup = new THREE.Group();
    ponytailGroup.position.set(0, 0.18, -0.23);
    addWedge(
      0.155,
      0.135,
      0.28,
      0,
      -0.01,
      -0.02,
      -2.52,
      0,
      0,
      0,
      -0.04,
      false,
      ponytailGroup
    );
    addWedge(
      0.125,
      0.11,
      0.26,
      0,
      -0.18,
      -0.11,
      -2.86,
      0,
      0,
      0,
      -0.03,
      true,
      ponytailGroup
    );
    group.add(ponytailGroup);
  } else if (hairstyle === 'side-part-bob') {
    for (const side of [-1, 1] as const) {
      const curtain = new THREE.Mesh(
        createBeveledBoxGeometry(0.105, 0.28, 0.16, 0.024, 0.88, 0.9, 1.06, 1.04),
        side === 1 ? hairMat : hairShadeMat
      );
      curtain.position.set(side * 0.218, 0.02, -0.015);
      curtain.rotation.z = side * -0.08;
      curtain.castShadow = true;
      group.add(curtain);
    }
    const backBob = new THREE.Mesh(
      createBeveledBoxGeometry(0.44, 0.28, 0.18, 0.032, 0.92, 0.9, 1.06, 1.04),
      hairShadeMat
    );
    backBob.position.set(0, 0.015, -0.15);
    backBob.castShadow = true;
    group.add(backBob);

    const sideSweep = new THREE.Mesh(
      createBeveledBoxGeometry(0.3, 0.084, 0.115, 0.02),
      hairMat
    );
    sideSweep.position.set(0.04, 0.185, 0.148);
    sideSweep.rotation.set(0.12, -0.14, -0.2);
    group.add(sideSweep);
  } else {
    // twin-buns: chunky faceted twin buns with golden ties + neat beveled front part
    for (const side of [-1, 1] as const) {
      const part = new THREE.Mesh(
        createBeveledBoxGeometry(0.155, 0.068, 0.11, 0.016),
        hairMat
      );
      part.position.set(side * 0.08, 0.185, 0.142);
      part.rotation.z = side * -0.18;
      group.add(part);

      const bun = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.112, 0),
        side === -1 ? hairMat : hairShadeMat
      );
      bun.position.set(side * 0.23, 0.225, -0.06);
      bun.castShadow = true;
      group.add(bun);

      const tie = new THREE.Mesh(
        createBeveledPrismGeometry(0.078, 0.078, 0.032, 8, 0.008),
        ribbonMat
      );
      tie.position.set(side * 0.2, 0.2, -0.052);
      tie.rotation.set(0.4, side * 0.7, side * 0.5);
      group.add(tie);
    }
  }

  return { group, ponytailGroup };
}

/**
 * Builds bold chunky beveled eyebrows overhanging the recessed orbital shelf (Images 1-4).
 */
function buildEyebrowsMesh(
  style: EyebrowStyleId,
  browMat: THREE.MeshStandardMaterial
): THREE.Group {
  const group = new THREE.Group();
  group.name = `Eyebrows_${style}`;

  for (const side of [-1, 1] as const) {
    let w = 0.09;
    let h = 0.03;
    let d = 0.044;
    let y = 0.056;
    let rz = side * -0.05;

    if (style === 'determined') {
      w = 0.096;
      h = 0.035;
      y = 0.053;
      rz = side * 0.16;
    } else if (style === 'arched') {
      w = 0.09;
      h = 0.025;
      y = 0.062;
      rz = side * -0.12;
    } else if (style === 'thick') {
      w = 0.102;
      h = 0.042;
      d = 0.048;
      y = 0.057;
      rz = side * 0.04;
    }

    const brow = new THREE.Mesh(
      createBeveledBoxGeometry(w, h, d, 0.008, 0.96, 0.9, 1.0, 0.96),
      browMat
    );
    // Embedded cleanly across the entire forehead ridge (zero floating outer brow tips in 3/4)
    brow.position.set(side * 0.066, y, 0.18);
    brow.rotation.set(0.06, side * 0.2, rz);
    brow.castShadow = true;
    group.add(brow);
  }

  return group;
}

/**
 * Builds crisp faceted facial features aligned to the planar chamfered head.
 */
function buildFacialFeatureMesh(
  feature: FacialFeatureId,
  hairPrimaryHex: string,
  hairShadeHex: string
): THREE.Group {
  const group = new THREE.Group();
  group.name = `FacialFeature_${feature}`;

  if (feature === 'none') return group;

  if (feature === 'freckles') {
    const freckleMat = makeMat('#9c5f42', 0.88, 0.02, true);
    const coords: readonly [number, number, number][] = [
      [-0.092, -0.056, 0.184],
      [-0.068, -0.066, 0.189],
      [-0.114, -0.048, 0.174],
      [0.092, -0.056, 0.184],
      [0.068, -0.066, 0.189],
      [0.114, -0.048, 0.174],
      [-0.014, -0.022, 0.214],
      [0.014, -0.022, 0.214],
    ];
    for (const [x, y, z] of coords) {
      const dot = new THREE.Mesh(
        createBeveledBoxGeometry(0.012, 0.012, 0.008, 0.003),
        freckleMat
      );
      dot.position.set(x, y, z);
      group.add(dot);
    }
  } else if (feature === 'bandaid') {
    const stripMat = makeMat('#e2c79d', 0.88, 0.02, true);
    const padMat = makeMat('#f2eadc', 0.9, 0.02, true);
    const strip = new THREE.Mesh(
      createBeveledBoxGeometry(0.088, 0.026, 0.016, 0.004),
      stripMat
    );
    strip.position.set(0, -0.024, 0.215);
    strip.rotation.z = -0.14;
    const pad = new THREE.Mesh(
      createBeveledBoxGeometry(0.032, 0.02, 0.012, 0.003),
      padMat
    );
    pad.position.set(0, -0.024, 0.22);
    pad.rotation.z = -0.14;
    group.add(strip, pad);
  } else if (feature === 'rosy-cheeks') {
    const blushMat = makeMat('#d47a70', 0.9, 0.02, true);
    for (const side of [-1, 1] as const) {
      const blush = new THREE.Mesh(
        createBeveledBoxGeometry(0.058, 0.032, 0.014, 0.006),
        blushMat
      );
      blush.position.set(side * 0.098, -0.056, 0.182);
      blush.rotation.y = side * 0.34;
      group.add(blush);
    }
  } else if (feature === 'wind-mark') {
    const markMat = makeMat('#2e8c82', 0.84, 0.04, true);
    const bar1 = new THREE.Mesh(
      createBeveledBoxGeometry(0.052, 0.012, 0.012, 0.003),
      markMat
    );
    bar1.position.set(-0.104, -0.052, 0.18);
    bar1.rotation.set(0, -0.38, 0.22);
    const bar2 = new THREE.Mesh(
      createBeveledBoxGeometry(0.044, 0.011, 0.012, 0.003),
      markMat
    );
    bar2.position.set(-0.102, -0.068, 0.178);
    bar2.rotation.set(0, -0.38, 0.18);
    const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.012, 0), markMat);
    diamond.position.set(-0.124, -0.042, 0.156);
    group.add(bar1, bar2, diamond);
  } else if (feature === 'short-beard') {
    // Tiered angular Low Poly beard & mustache inspired directly by reference Images 1-4!
    const beardMat = makeMat(hairPrimaryHex, 0.88, 0.02, true);
    const beardShade = makeMat(hairShadeHex, 0.92, 0.02, true);

    const chinBlock = new THREE.Mesh(
      createBeveledBoxGeometry(0.24, 0.125, 0.14, 0.024, 1.06, 1.0, 0.78, 0.84),
      beardMat
    );
    chinBlock.position.set(0, -0.155, 0.132);
    chinBlock.castShadow = true;
    group.add(chinBlock);

    // Center angular beard point
    const beardTip = new THREE.Mesh(
      createFacetedWedgeGeometry(0.115, 0.085, 0.125, 0, 0.015),
      beardShade
    );
    beardTip.position.set(0, -0.17, 0.172);
    beardTip.rotation.x = Math.PI - 0.12;
    group.add(beardTip);

    // Sculpted faceted mustache wings
    for (const side of [-1, 1] as const) {
      const stache = new THREE.Mesh(
        createBeveledBoxGeometry(0.095, 0.038, 0.046, 0.01, 0.88, 0.9, 1.0, 0.96),
        beardShade
      );
      stache.position.set(side * 0.056, -0.082, 0.188);
      stache.rotation.set(0.08, side * 0.24, side * -0.22);
      group.add(stache);

      const jaw = new THREE.Mesh(
        createBeveledBoxGeometry(0.064, 0.125, 0.12, 0.016),
        beardMat
      );
      jaw.position.set(side * 0.158, -0.115, 0.072);
      jaw.rotation.y = side * 0.28;
      group.add(jaw);
    }
  }

  return group;
}

/**
 * Helper to build a real 4-bar open rectangular beveled brass belt buckle frame + pin
 * (matching reference Images 1-4!)
 */
function addOpenBuckleFrame(
  parent: THREE.Group,
  centerX: number,
  centerY: number,
  centerZ: number,
  brassMat: THREE.MeshStandardMaterial,
  darkMat: THREE.MeshStandardMaterial,
  w = 0.135,
  h = 0.112
): void {
  const barT = 0.022;
  const barD = 0.034;

  const top = new THREE.Mesh(createBeveledBoxGeometry(w, barT, barD, 0.005), brassMat);
  top.position.set(centerX, centerY + (h - barT) * 0.5, centerZ);
  const bot = new THREE.Mesh(createBeveledBoxGeometry(w, barT, barD, 0.005), brassMat);
  bot.position.set(centerX, centerY - (h - barT) * 0.5, centerZ);
  const left = new THREE.Mesh(
    createBeveledBoxGeometry(barT, h - barT * 1.4, barD, 0.005),
    brassMat
  );
  left.position.set(centerX - (w - barT) * 0.5, centerY, centerZ);
  const right = new THREE.Mesh(
    createBeveledBoxGeometry(barT, h - barT * 1.4, barD, 0.005),
    brassMat
  );
  right.position.set(centerX + (w - barT) * 0.5, centerY, centerZ);

  // Recessed leather backing clearly proud of belt front (zero coplanar z-fighting)
  const backing = new THREE.Mesh(
    createBeveledBoxGeometry(w - barT * 1.4, h - barT * 1.4, 0.024, 0.003),
    darkMat
  );
  backing.position.set(centerX, centerY, centerZ - 0.008);

  const pin = new THREE.Mesh(
    createBeveledBoxGeometry(0.054, 0.018, 0.022, 0.004),
    brassMat
  );
  pin.position.set(centerX - 0.014, centerY, centerZ + 0.006);

  parent.add(top, bot, left, right, backing, pin);
}

/**
 * Builds the upper-body modular outfit in torsoGroup local space (`flatShading: true`).
 * Compact robust proportions with positive Z-layer separation and tucked waist seams.
 */
function buildOutfitMesh(
  outfit: AvatarAppearance['outfit'],
  primaryHex: string,
  shadeHex: string,
  accentHex: string,
  finish: MaterialFinishOption
): { torsoGroup: THREE.Group; waistGroup: THREE.Group } {
  const group = new THREE.Group();
  group.name = `Outfit_${outfit}`;
  const waistGroup = new THREE.Group();
  waistGroup.name = `OutfitWaist_${outfit}`;

  const clothMat = makeMat(primaryHex, finish.roughness, finish.metalness, true);
  const shadeMat = makeMat(
    shadeHex,
    Math.min(0.95, finish.roughness + 0.05),
    finish.metalness,
    true
  );
  const accentMat = makeMat(accentHex, finish.roughness * 0.94, finish.metalness, true);
  const leatherMat = makeMat('#694024', 0.84, 0.05, true);
  const leatherDarkMat = makeMat('#422714', 0.88, 0.04, true);
  const brassMat = makeMat('#d4a64a', finish.trimRoughness, finish.trimMetalness, true);
  const shirtMat = makeMat('#e9e0cc', 0.88, 0.02, true);

  // Broad trapezoidal beveled torso core
  const torso = new THREE.Mesh(
    createBeveledBoxGeometry(0.51, 0.45, 0.34, 0.046, 1.08, 1.02, 0.94, 0.96),
    clothMat
  );
  torso.position.set(0, 0.275, 0);
  torso.castShadow = true;
  torso.receiveShadow = true;
  group.add(torso);

  // Heavy beveled leather waist belt + layered 4-bar open rectangular brass buckle frame (mounted on hips!)
  const belt = new THREE.Mesh(
    createBeveledBoxGeometry(0.535, 0.098, 0.382, 0.02, 0.99, 0.99, 1.02, 1.02),
    leatherMat
  );
  belt.position.set(0, 0.035, 0);
  belt.castShadow = true;
  waistGroup.add(belt);

  addOpenBuckleFrame(waistGroup, 0, 0.035, 0.202, brassMat, leatherDarkMat);

  // Chunky beveled leather side pouch anchored cleanly to the hip belt via strap loop
  const pouchLoop = new THREE.Mesh(
    createBeveledBoxGeometry(0.042, 0.068, 0.058, 0.008),
    leatherDarkMat
  );
  pouchLoop.position.set(0.266, 0.044, 0.045);
  const pouch = new THREE.Mesh(
    createBeveledBoxGeometry(0.072, 0.102, 0.104, 0.015),
    leatherMat
  );
  pouch.position.set(0.284, 0.012, 0.045);
  pouch.castShadow = true;
  const pouchFlap = new THREE.Mesh(
    createBeveledBoxGeometry(0.078, 0.04, 0.112, 0.009),
    leatherDarkMat
  );
  pouchFlap.position.set(0.286, 0.046, 0.045);
  const pouchStud = new THREE.Mesh(
    createBeveledBoxGeometry(0.018, 0.02, 0.024, 0.004),
    brassMat
  );
  pouchStud.position.set(0.322, 0.034, 0.045);
  waistGroup.add(pouchLoop, pouch, pouchFlap, pouchStud);

  if (outfit === 'breeze-jacket') {
    // Layered green inner tunic vest seated cleanly on chest front (front face at z = 0.182)
    const innerVest = new THREE.Mesh(
      createBeveledBoxGeometry(0.22, 0.43, 0.056, 0.014),
      accentMat
    );
    innerVest.position.set(0, 0.275, 0.154);
    group.add(innerVest);

    // Subtle quilted horizontal facet bands clearly proud of innerVest (front face at z = 0.192)
    for (let i = 0; i < 3; i += 1) {
      const seam = new THREE.Mesh(
        createBeveledBoxGeometry(0.202, 0.016, 0.016, 0.004),
        shadeMat
      );
      seam.position.set(0, 0.165 + i * 0.095, 0.184);
      group.add(seam);
    }

    // Center lower tunic tab tucked cleanly UP under the belt (top at y = +0.0145)
    const centerTab = new THREE.Mesh(
      createBeveledBoxGeometry(0.175, 0.165, 0.048, 0.012, 0.94, 1, 1.06, 1),
      accentMat
    );
    centerTab.position.set(0, -0.068, 0.156);
    centerTab.castShadow = true;
    group.add(centerTab);

    // Open beveled jacket lapels, chest pockets, lower flared coat panels & seated shoulder caps
    for (const side of [-1, 1] as const) {
      const lapel = new THREE.Mesh(
        createBeveledBoxGeometry(0.145, 0.435, 0.062, 0.016, 1.02, 1, 0.96, 1),
        clothMat
      );
      lapel.position.set(side * 0.172, 0.275, 0.156);
      lapel.rotation.y = side * -0.15;
      lapel.castShadow = true;
      group.add(lapel);

      const lapelTrim = new THREE.Mesh(
        createBeveledBoxGeometry(0.026, 0.42, 0.024, 0.005),
        shadeMat
      );
      lapelTrim.position.set(side * 0.106, 0.275, 0.184);
      lapelTrim.rotation.y = side * -0.12;
      group.add(lapelTrim);

      const pocket = new THREE.Mesh(
        createBeveledBoxGeometry(0.086, 0.072, 0.028, 0.008),
        shadeMat
      );
      pocket.position.set(side * 0.176, 0.158, 0.185);
      pocket.rotation.y = side * -0.15;
      group.add(pocket);

      // Lower jacket skirt panel tucked cleanly UP under belt (top at y = +0.0195)
      const skirtPanel = new THREE.Mesh(
        createBeveledBoxGeometry(0.21, 0.175, 0.345, 0.024, 0.96, 0.96, 1.08, 1.06),
        clothMat
      );
      skirtPanel.position.set(side * 0.16, -0.068, -0.004);
      skirtPanel.castShadow = true;
      group.add(skirtPanel);

      const skirtHem = new THREE.Mesh(
        createBeveledBoxGeometry(0.224, 0.032, 0.358, 0.008),
        shadeMat
      );
      skirtHem.position.set(side * 0.16, -0.146, -0.004);
      group.add(skirtHem);

      // Chunky beveled shoulder cap seated cleanly over shoulder hinge (zero clip on arm swing)
      const shoulderPad = new THREE.Mesh(
        createBeveledBoxGeometry(0.18, 0.082, 0.215, 0.022, 0.86, 0.86, 1.06, 1.04),
        shadeMat
      );
      shoulderPad.position.set(side * 0.285, 0.486, 0);
      shoulderPad.rotation.z = side * -0.2;
      shoulderPad.castShadow = true;
      group.add(shoulderPad);
    }

    // Thick beveled stand collar framing the neck cleanly
    const collar = new THREE.Mesh(
      createBeveledPrismGeometry(0.165, 0.184, 0.082, 8, 0.016, 1.12, 0.96),
      shadeMat
    );
    collar.position.set(0, 0.504, -0.008);
    group.add(collar);
  } else if (outfit === 'cartographer-tunic') {
    const hem = new THREE.Mesh(
      createBeveledBoxGeometry(0.54, 0.18, 0.38, 0.032, 0.96, 0.96, 1.12, 1.08),
      clothMat
    );
    hem.position.set(0, -0.068, 0);
    hem.castShadow = true;
    group.add(hem);

    const capelet = new THREE.Mesh(
      createBeveledPrismGeometry(0.24, 0.37, 0.18, 8, 0.024, 1.08, 0.88),
      accentMat
    );
    capelet.position.set(0, 0.435, -0.012);
    capelet.castShadow = true;
    group.add(capelet);

    const strap = new THREE.Mesh(
      createBeveledBoxGeometry(0.068, 0.5, 0.39, 0.014),
      leatherMat
    );
    strap.position.set(0, 0.268, 0.008);
    strap.rotation.z = 0.56;
    group.add(strap);
  } else if (outfit === 'workshop-overalls') {
    const shirtCollar = new THREE.Mesh(
      createBeveledPrismGeometry(0.155, 0.195, 0.11, 8, 0.018, 1.1, 0.95),
      shirtMat
    );
    shirtCollar.position.set(0, 0.468, 0);
    group.add(shirtCollar);

    const bib = new THREE.Mesh(
      createBeveledBoxGeometry(0.32, 0.34, 0.068, 0.016),
      clothMat
    );
    bib.position.set(0, 0.27, 0.165);
    group.add(bib);

    const pocket = new THREE.Mesh(
      createBeveledBoxGeometry(0.18, 0.12, 0.042, 0.01),
      accentMat
    );
    pocket.position.set(0, 0.285, 0.192);
    group.add(pocket);

    for (const side of [-1, 1] as const) {
      // Shoulder straps flush with top of torso (zero floating overhang above shoulders)
      const strap = new THREE.Mesh(
        createBeveledBoxGeometry(0.068, 0.165, 0.365, 0.014),
        shadeMat
      );
      strap.position.set(side * 0.125, 0.422, 0);
      group.add(strap);

      const button = new THREE.Mesh(
        createBeveledPrismGeometry(0.026, 0.026, 0.022, 6, 0.005),
        brassMat
      );
      button.rotation.x = Math.PI / 2;
      button.position.set(side * 0.125, 0.365, 0.2);
      group.add(button);
    }
  } else if (outfit === 'hills-poncho') {
    const poncho = new THREE.Mesh(
      createBeveledPrismGeometry(0.18, 0.45, 0.5, 8, 0.028, 1.06, 0.88),
      clothMat
    );
    poncho.position.set(0, 0.285, 0);
    poncho.castShadow = true;
    group.add(poncho);

    const trimRing = new THREE.Mesh(
      createBeveledPrismGeometry(0.41, 0.45, 0.068, 8, 0.014, 1.06, 0.88),
      accentMat
    );
    trimRing.position.set(0, 0.055, 0);
    group.add(trimRing);

    // Hood firmly anchored into upper back of poncho
    const hood = new THREE.Mesh(
      createBeveledBoxGeometry(0.28, 0.14, 0.2, 0.032),
      shadeMat
    );
    hood.position.set(0, 0.478, -0.142);
    group.add(hood);
  } else if (outfit === 'sky-vest') {
    // Undershirt cleanly layered proud of torso core beneath outer vest panels
    const undershirt = new THREE.Mesh(
      createBeveledBoxGeometry(0.52, 0.44, 0.352, 0.04, 1.06, 1.0, 0.94, 0.96),
      accentMat
    );
    undershirt.position.set(0, 0.275, 0);
    group.add(undershirt);

    for (const side of [-1, 1] as const) {
      const panel = new THREE.Mesh(
        createBeveledBoxGeometry(0.195, 0.43, 0.376, 0.026),
        clothMat
      );
      panel.position.set(side * 0.165, 0.275, 0.008);
      panel.castShadow = true;
      group.add(panel);
    }

    const furCollar = new THREE.Mesh(
      createBeveledPrismGeometry(0.21, 0.23, 0.088, 8, 0.022, 1.12, 0.98),
      shirtMat
    );
    furCollar.position.set(0, 0.5, -0.008);
    group.add(furCollar);
  } else {
    // guardian-coat: long beveled royal coat flaps tucked cleanly under belt + seated pauldrons
    for (const side of [-1, 1] as const) {
      const coatPanel = new THREE.Mesh(
        createBeveledBoxGeometry(0.215, 0.25, 0.37, 0.026, 0.96, 0.96, 1.12, 1.08),
        clothMat
      );
      coatPanel.position.set(side * 0.158, -0.1, -0.006);
      coatPanel.castShadow = true;
      group.add(coatPanel);

      const goldHem = new THREE.Mesh(
        createBeveledBoxGeometry(0.228, 0.038, 0.382, 0.008),
        brassMat
      );
      goldHem.position.set(side * 0.158, -0.215, -0.006);
      group.add(goldHem);

      const pauldron = new THREE.Mesh(
        createBeveledBoxGeometry(0.186, 0.1, 0.24, 0.026, 0.85, 0.85, 1.06, 1.04),
        accentMat
      );
      pauldron.position.set(side * 0.292, 0.49, 0);
      pauldron.rotation.z = side * -0.2;
      pauldron.castShadow = true;
      group.add(pauldron);
    }
    const sash = new THREE.Mesh(
      createBeveledBoxGeometry(0.072, 0.5, 0.38, 0.014),
      brassMat
    );
    sash.position.set(0, 0.272, 0.008);
    sash.rotation.z = -0.54;
    group.add(sash);
  }

  return { torsoGroup: group, waistGroup };
}

/**
 * Builds a single chunky beveled Low Poly boot grounded flush at y = 0.00
 * (matching reference Images 1-4!).
 */
function buildSingleFootwearMesh(
  footwear: AvatarAppearance['footwear'],
  primaryHex: string,
  shadeHex: string,
  finish: MaterialFinishOption
): THREE.Group {
  const group = new THREE.Group();
  group.name = `SingleFootwear_${footwear}`;

  const bootMat = makeMat(primaryHex, Math.max(0.76, finish.roughness), 0.05, true);
  const soleMat = makeMat(shadeHex, 0.92, 0.03, true);
  const accentMat = makeMat('#dfd4be', 0.86, 0.03, true);
  const metalTrimMat = makeMat(
    '#b89a56',
    finish.trimRoughness,
    finish.trimMetalness,
    true
  );

  // Thick beveled flat sole flush at y = 0.00..0.044
  const sole = new THREE.Mesh(
    createBeveledBoxGeometry(0.165, 0.044, 0.265, 0.01, 0.98, 0.98, 1.02, 1.02),
    soleMat
  );
  sole.position.set(0, 0.022, 0.038);
  sole.castShadow = true;
  sole.receiveShadow = true;
  group.add(sole);

  // Sturdy beveled boot shaft rising up around the calf cleanly
  const shaft = new THREE.Mesh(
    createBeveledBoxGeometry(0.154, 0.195, 0.165, 0.024, 1.04, 1.04, 0.96, 0.96),
    bootMat
  );
  shaft.position.set(0, 0.135, -0.006);
  shaft.castShadow = true;
  group.add(shaft);

  // Chunky beveled angled toe cap jutting forward cleanly
  const toe = new THREE.Mesh(
    createBeveledBoxGeometry(0.152, 0.095, 0.155, 0.022, 0.84, 0.82, 1.0, 1.0),
    bootMat
  );
  toe.position.set(0, 0.082, 0.088);
  toe.castShadow = true;
  group.add(toe);

  if (footwear === 'trail-boots') {
    const cuff = new THREE.Mesh(
      createBeveledBoxGeometry(0.178, 0.056, 0.188, 0.016),
      soleMat
    );
    cuff.position.set(0, 0.225, -0.004);
    group.add(cuff);
    for (let i = 0; i < 2; i += 1) {
      const lace = new THREE.Mesh(
        createBeveledBoxGeometry(0.082, 0.016, 0.026, 0.004),
        accentMat
      );
      lace.position.set(0, 0.132 + i * 0.044, 0.078);
      group.add(lace);
    }
  } else if (footwear === 'wind-sneakers') {
    const stripe = new THREE.Mesh(
      createBeveledBoxGeometry(0.164, 0.032, 0.22, 0.008),
      accentMat
    );
    stripe.position.set(0, 0.076, 0.036);
    const tongue = new THREE.Mesh(
      createBeveledBoxGeometry(0.092, 0.065, 0.038, 0.01),
      accentMat
    );
    tongue.position.set(0, 0.165, 0.078);
    group.add(stripe, tongue);
  } else if (footwear === 'workshop-greaves') {
    const plate = new THREE.Mesh(
      createBeveledBoxGeometry(0.122, 0.16, 0.048, 0.012),
      metalTrimMat
    );
    plate.position.set(0, 0.165, 0.084);
    const strap = new THREE.Mesh(
      createBeveledBoxGeometry(0.172, 0.032, 0.184, 0.008),
      soleMat
    );
    strap.position.set(0, 0.195, -0.004);
    group.add(plate, strap);
  } else {
    // ranger-moccasins: snug toe stitch hugging tapered toe cap without overhang
    const stitch = new THREE.Mesh(
      createBeveledBoxGeometry(0.136, 0.02, 0.138, 0.005),
      accentMat
    );
    stitch.position.set(0, 0.112, 0.084);
    const collar = new THREE.Mesh(
      createBeveledBoxGeometry(0.176, 0.046, 0.186, 0.014),
      accentMat
    );
    collar.position.set(0, 0.215, -0.004);
    group.add(stitch, collar);
  }

  return group;
}

interface BuiltBackGearResult {
  readonly group: THREE.Group;
  readonly capePanel: THREE.Group | null;
}

/**
 * Builds chunky beveled back equipment in torsoGroup local space (`z ≈ -0.17`)
 * inspired directly by reference Images 1 & 2 back views.
 */
function buildBackGearMesh(
  backGear: BackGearId,
  finish: MaterialFinishOption
): BuiltBackGearResult {
  const group = new THREE.Group();
  group.name = `BackGear_${backGear}`;
  let capePanel: THREE.Group | null = null;

  if (backGear === 'none') {
    return { group, capePanel };
  }

  const leatherMat = makeMat('#6b4125', 0.84, 0.05, true);
  const canvasMat = makeMat('#6c7a5c', finish.roughness, 0.04, true);
  const creamMat = makeMat('#d8c49a', 0.88, 0.02, true);
  const brassMat = makeMat('#d4a64a', finish.trimRoughness, finish.trimMetalness, true);
  const crystalMat = makeMat('#3ea8a0', 0.76, 0.08, true);

  if (backGear === 'explorer-pack') {
    // Chunky beveled canvas pack deeply seated against torso back + shoulder & lower harness straps
    const body = new THREE.Mesh(
      createBeveledBoxGeometry(0.37, 0.34, 0.205, 0.028, 0.96, 0.96, 1.04, 1.02),
      canvasMat
    );
    body.position.set(0, 0.255, -0.244);
    body.castShadow = true;
    group.add(body);

    const flap = new THREE.Mesh(
      createBeveledBoxGeometry(0.388, 0.105, 0.22, 0.022),
      leatherMat
    );
    flap.position.set(0, 0.398, -0.24);
    flap.castShadow = true;
    group.add(flap);

    // Horizontal beveled bedroll seated snugly into top of leather flap
    const bedroll = new THREE.Mesh(
      createBeveledPrismGeometry(0.078, 0.078, 0.44, 8, 0.016),
      creamMat
    );
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.set(0, 0.455, -0.236);
    bedroll.castShadow = true;
    group.add(bedroll);

    for (const side of [-1, 1] as const) {
      // Leather bedroll binding straps
      const rollStrap = new THREE.Mesh(
        createBeveledPrismGeometry(0.085, 0.085, 0.036, 8, 0.007),
        leatherMat
      );
      rollStrap.rotation.z = Math.PI / 2;
      rollStrap.position.set(side * 0.128, 0.455, -0.236);
      group.add(rollStrap);

      // Vertical leather pack straps + brass buckles
      const strap = new THREE.Mesh(
        createBeveledBoxGeometry(0.044, 0.31, 0.028, 0.006),
        leatherMat
      );
      strap.position.set(side * 0.105, 0.27, -0.346);
      group.add(strap);

      const buckle = new THREE.Mesh(
        createBeveledBoxGeometry(0.052, 0.052, 0.026, 0.006),
        brassMat
      );
      buckle.position.set(side * 0.105, 0.34, -0.354);
      group.add(buckle);

      // Upper over-shoulder harness straps & tucked lower cinch anchoring pack cleanly to torso
      const shoulderHarness = new THREE.Mesh(
        createBeveledBoxGeometry(0.044, 0.03, 0.3, 0.008),
        leatherMat
      );
      shoulderHarness.position.set(side * 0.205, 0.486, -0.048);
      shoulderHarness.rotation.x = 0.08;
      group.add(shoulderHarness);

      const lowerHarness = new THREE.Mesh(
        createBeveledBoxGeometry(0.042, 0.04, 0.15, 0.008),
        leatherMat
      );
      lowerHarness.position.set(side * 0.172, 0.155, -0.172);
      group.add(lowerHarness);
    }

    // Brass canteen strapped solidly to the right flank of the pack (zero floating gap)
    const canteen = new THREE.Mesh(
      createBeveledPrismGeometry(0.048, 0.048, 0.118, 7, 0.011),
      brassMat
    );
    canteen.position.set(0.212, 0.195, -0.242);
    const canteenCap = new THREE.Mesh(
      createBeveledPrismGeometry(0.022, 0.024, 0.026, 6, 0.005),
      leatherMat
    );
    canteenCap.position.set(0.212, 0.26, -0.242);
    const canteenBand = new THREE.Mesh(
      createBeveledBoxGeometry(0.11, 0.032, 0.106, 0.007),
      leatherMat
    );
    canteenBand.position.set(0.2, 0.195, -0.242);
    group.add(canteen, canteenCap, canteenBand);
  } else if (backGear === 'travel-cape') {
    const capeMat = makeMat('#3a6650', finish.roughness, 0.04, true);
    const capeTrim = makeMat('#d4a64a', finish.trimRoughness, finish.trimMetalness, true);

    const clasp = new THREE.Mesh(
      createBeveledBoxGeometry(0.38, 0.068, 0.082, 0.014),
      capeTrim
    );
    clasp.position.set(0, 0.482, -0.148);
    group.add(clasp);

    capePanel = new THREE.Group();
    capePanel.position.set(0, 0.468, -0.172);
    const cloth = new THREE.Mesh(
      createBeveledBoxGeometry(0.5, 0.64, 0.044, 0.012, 0.86, 1, 1.14, 1),
      capeMat
    );
    cloth.position.set(0, -0.305, -0.02);
    cloth.castShadow = true;
    const bottomBorder = new THREE.Mesh(
      createBeveledBoxGeometry(0.56, 0.064, 0.052, 0.01),
      capeTrim
    );
    bottomBorder.position.set(0, -0.605, -0.02);
    capePanel.add(cloth, bottomBorder);
    group.add(capePanel);
  } else if (backGear === 'crystal-satchel') {
    const caseMesh = new THREE.Mesh(
      createBeveledBoxGeometry(0.34, 0.32, 0.165, 0.026),
      leatherMat
    );
    caseMesh.position.set(0, 0.26, -0.225);
    caseMesh.castShadow = true;
    group.add(caseMesh);

    for (const side of [-1, 0, 1] as const) {
      const vial = new THREE.Mesh(new THREE.OctahedronGeometry(0.056, 0), crystalMat);
      vial.scale.set(0.75, 1.48, 0.75);
      vial.position.set(side * 0.095, 0.415, -0.225);
      group.add(vial);
    }

    const band = new THREE.Mesh(
      createBeveledBoxGeometry(0.36, 0.052, 0.18, 0.01),
      brassMat
    );
    band.position.set(0, 0.26, -0.225);
    group.add(band);
  } else {
    // wind-glider-pack: hub deeply seated + structural cross-brace linking wing spars
    const hub = new THREE.Mesh(
      createBeveledBoxGeometry(0.25, 0.34, 0.15, 0.022),
      leatherMat
    );
    hub.position.set(0, 0.29, -0.21);
    hub.castShadow = true;
    const crossBrace = new THREE.Mesh(
      createBeveledBoxGeometry(0.34, 0.056, 0.068, 0.01),
      brassMat
    );
    crossBrace.position.set(0, 0.31, -0.25);
    group.add(hub, crossBrace);

    for (const side of [-1, 1] as const) {
      const spar = new THREE.Mesh(
        createBeveledBoxGeometry(0.044, 0.56, 0.042, 0.008),
        leatherMat
      );
      spar.position.set(side * 0.152, 0.34, -0.258);
      spar.rotation.z = side * -0.32;
      group.add(spar);

      const wing = new THREE.Mesh(
        createBeveledBoxGeometry(0.2, 0.46, 0.028, 0.008),
        creamMat
      );
      wing.position.set(side * 0.195, 0.31, -0.272);
      wing.rotation.z = side * -0.32;
      wing.rotation.y = side * 0.22;
      wing.castShadow = true;
      group.add(wing);
    }
  }

  return { group, capePanel };
}

interface BuiltAccessoryResult {
  readonly headGroup: THREE.Group;
  readonly chestGroup: THREE.Group;
  readonly scarfTails: THREE.Mesh[];
  readonly compassMesh: THREE.Group | null;
}

/**
 * Builds crisp beveled head-mounted and chest-mounted accessories aligned to the compact rig.
 */
function buildAccessoryMeshes(
  accessory: AvatarAppearance['accessory'],
  finish: MaterialFinishOption
): BuiltAccessoryResult {
  const headAcc = new THREE.Group();
  headAcc.name = `HeadAcc_${accessory}`;
  const chestAcc = new THREE.Group();
  chestAcc.name = `ChestAcc_${accessory}`;
  const scarfTails: THREE.Mesh[] = [];
  let compassMesh: THREE.Group | null = null;

  if (accessory === 'none') {
    return { headGroup: headAcc, chestGroup: chestAcc, scarfTails, compassMesh };
  }

  const brassMat = makeMat('#d4a64a', finish.trimRoughness, finish.trimMetalness, true);
  const leatherMat = makeMat('#6e4528', 0.84, 0.06, true);

  if (accessory === 'wind-goggles') {
    const band = new THREE.Mesh(
      createBeveledBoxGeometry(0.455, 0.048, 0.425, 0.014),
      leatherMat
    );
    band.position.set(0, 0.13, -0.006);
    headAcc.add(band);

    const lensMat = makeMat('#4ab5aa', 0.78, 0.06, true);
    for (const side of [-1, 1] as const) {
      const rim = new THREE.Mesh(
        createBeveledPrismGeometry(0.068, 0.068, 0.048, 8, 0.01),
        brassMat
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.set(side * 0.088, 0.135, 0.212);
      headAcc.add(rim);

      const lens = new THREE.Mesh(
        createBeveledPrismGeometry(0.05, 0.05, 0.054, 8, 0.008),
        lensMat
      );
      lens.rotation.x = Math.PI / 2;
      lens.position.set(side * 0.088, 0.135, 0.216);
      headAcc.add(lens);
    }
  } else if (accessory === 'scholar-glasses') {
    const frameMat = makeMat('#2d3742', 0.78, 0.1, true);
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#c5d2e0',
      roughness: 0.78,
      metalness: 0.04,
      flatShading: true,
      transparent: true,
      opacity: 0.34,
    });
    for (const side of [-1, 1] as const) {
      const top = new THREE.Mesh(
        createBeveledBoxGeometry(0.092, 0.014, 0.016, 0.003),
        frameMat
      );
      top.position.set(side * 0.076, 0.044, 0.212);
      const bot = new THREE.Mesh(
        createBeveledBoxGeometry(0.092, 0.014, 0.016, 0.003),
        frameMat
      );
      bot.position.set(side * 0.076, -0.026, 0.212);
      const innerBar = new THREE.Mesh(
        createBeveledBoxGeometry(0.014, 0.074, 0.016, 0.003),
        frameMat
      );
      innerBar.position.set(side * 0.034, 0.009, 0.212);
      const outerBar = new THREE.Mesh(
        createBeveledBoxGeometry(0.014, 0.074, 0.016, 0.003),
        frameMat
      );
      outerBar.position.set(side * 0.118, 0.009, 0.212);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.058, 0.006), glassMat);
      pane.position.set(side * 0.076, 0.009, 0.211);
      // Side temple arm connecting frame cleanly back to ear (zero floating glasses in 3/4 view)
      const templeArm = new THREE.Mesh(
        createBeveledBoxGeometry(0.012, 0.014, 0.21, 0.003),
        frameMat
      );
      templeArm.position.set(side * 0.158, 0.022, 0.11);
      templeArm.rotation.y = side * -0.34;
      headAcc.add(top, bot, innerBar, outerBar, pane, templeArm);
    }
    const bridge = new THREE.Mesh(
      createBeveledBoxGeometry(0.06, 0.014, 0.016, 0.003),
      frameMat
    );
    bridge.position.set(0, 0.018, 0.214);
    headAcc.add(bridge);
  } else if (accessory === 'explorer-hat') {
    const hatMat = makeMat('#8d6542', 0.88, 0.03, true);
    const bandMat = makeMat('#3a6e4c', 0.86, 0.04, true);
    const brim = new THREE.Mesh(
      createBeveledPrismGeometry(0.36, 0.38, 0.036, 10, 0.01),
      hatMat
    );
    brim.position.set(0, 0.215, -0.008);
    brim.rotation.x = -0.12;
    brim.castShadow = true;
    const crown = new THREE.Mesh(
      createBeveledPrismGeometry(0.19, 0.24, 0.175, 8, 0.024),
      hatMat
    );
    crown.position.set(0, 0.3, -0.018);
    crown.rotation.x = -0.12;
    crown.castShadow = true;
    const ribbon = new THREE.Mesh(
      createBeveledPrismGeometry(0.242, 0.248, 0.044, 8, 0.008),
      bandMat
    );
    ribbon.position.set(0, 0.242, -0.012);
    ribbon.rotation.x = -0.12;
    headAcc.add(brim, crown, ribbon);
  } else if (accessory === 'headband') {
    const clothBandMat = makeMat('#c4583c', 0.86, 0.03, true);
    const band = new THREE.Mesh(
      createBeveledBoxGeometry(0.448, 0.052, 0.418, 0.014),
      clothBandMat
    );
    band.position.set(0, 0.112, -0.006);
    headAcc.add(band);

    const emblem = new THREE.Mesh(
      createBeveledBoxGeometry(0.088, 0.044, 0.024, 0.006),
      brassMat
    );
    emblem.position.set(0, 0.118, 0.212);
    headAcc.add(emblem);
  } else if (accessory === 'dario-compass') {
    // Continuous V-shaped beveled leather lanyard strictly in front of vest from collar straight into compass bail
    for (const side of [-1, 1] as const) {
      const lanyard = new THREE.Mesh(
        createBeveledBoxGeometry(0.017, 0.156, 0.014, 0.0035),
        leatherMat
      );
      lanyard.position.set(side * 0.041, 0.426, 0.187);
      lanyard.rotation.set(-0.1, 0, side * -0.55);
      chestAcc.add(lanyard);
    }

    // Pivot compass from its top bail loop resting flush against the chest vest (z = 0.194)
    compassMesh = new THREE.Group();
    compassMesh.position.set(0, 0.362, 0.194);
    const bail = new THREE.Mesh(
      createBeveledBoxGeometry(0.026, 0.024, 0.022, 0.005),
      brassMat
    );
    bail.position.set(0, -0.004, 0);
    const body = new THREE.Mesh(
      createBeveledPrismGeometry(0.064, 0.064, 0.026, 8, 0.006),
      brassMat
    );
    body.rotation.x = Math.PI / 2;
    body.position.set(0, -0.058, 0);
    const dial = new THREE.Mesh(
      createBeveledPrismGeometry(0.047, 0.047, 0.03, 8, 0.005),
      makeMat('#2b5c66', 0.84, 0.04, true)
    );
    dial.rotation.x = Math.PI / 2;
    dial.position.set(0, -0.058, 0);
    const needle = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), brassMat);
    needle.scale.set(0.58, 1.44, 0.48);
    needle.position.set(0, -0.058, 0.017);
    compassMesh.add(bail, body, dial, needle);
    chestAcc.add(compassMesh);
  } else if (accessory === 'green-scarf') {
    const scarfMat = makeMat('#3ca34b', finish.roughness, 0.04, true);
    const scarfAccent = makeMat('#267332', finish.roughness, 0.04, true);
    const wrap = new THREE.Mesh(
      createBeveledPrismGeometry(0.215, 0.23, 0.105, 8, 0.022, 1.08, 0.98),
      scarfMat
    );
    wrap.position.set(0, 0.515, 0.008);
    wrap.castShadow = true;
    chestAcc.add(wrap);

    // Tails rooted solidly inside the back of the neck wrap (zero detached floating tails)
    const tailLong = new THREE.Mesh(
      createBeveledBoxGeometry(0.125, 0.34, 0.044, 0.01),
      scarfMat
    );
    tailLong.position.set(0.115, 0.375, -0.172);
    tailLong.rotation.set(0.24, 0, -0.14);
    tailLong.castShadow = true;
    const tailShort = new THREE.Mesh(
      createBeveledBoxGeometry(0.102, 0.24, 0.04, 0.01),
      scarfAccent
    );
    tailShort.position.set(0.045, 0.42, -0.185);
    tailShort.rotation.set(0.28, 0, -0.06);
    chestAcc.add(tailLong, tailShort);
    scarfTails.push(tailLong, tailShort);
  }

  return { headGroup: headAcc, chestGroup: chestAcc, scarfTails, compassMesh };
}

/**
 * Builds the 100% procedural, compact & robust High-Detail Faceted Low Poly (`flatShading: true`)
 * Mito rig grounded flush at Y = 0.00, featuring chamfered planar head, recessed expressive
 * geometric eyes, warm rosy-tinted prismatic nose, robust beveled 5-finger hands, layered gear,
 * 12 customization slots, and serene grounded idle/walk/sprint/interact kinematics.
 */
export function createMitoRig(initialAppearance: AvatarAppearance): BuiltMitoRig {
  const root = new THREE.Group();
  root.name = 'MitoModularRig';

  const bodyRoot = new THREE.Group();
  bodyRoot.name = 'MitoBodyRoot';
  root.add(bodyRoot);

  // Articulated Hips Group (compact sturdy height Y = 0.48, YXZ order for clean pelvic twist + drop)
  const hipsGroup = new THREE.Group();
  hipsGroup.name = 'MitoHips';
  hipsGroup.position.set(0, HIPS_BASE_Y, 0);
  hipsGroup.rotation.order = 'YXZ';
  bodyRoot.add(hipsGroup);

  // Strict matte faceted PBR materials (flatShading: true, roughness >= 0.74, metalness <= 0.12)
  const skinMat = makeMat('#efc29e', 0.82, 0.02, true);
  const skinShadeMat = makeMat('#d9a681', 0.86, 0.02, true);
  const noseMat = makeMat('#e9a68a', 0.82, 0.02, true);
  const lipUpperMat = makeMat('#b87464', 0.84, 0.02, true);
  const lipLowerMat = makeMat('#c98676', 0.82, 0.02, true);
  const scleraMat = makeMat('#f3f3ee', 0.78, 0.02, true);
  const eyeMat = makeMat('#2d8a3e', 0.74, 0.04, true);
  const pupilMat = makeMat('#161a22', 0.78, 0.02, true);
  const catchlightMat = makeMat('#fafbf8', 0.74, 0.02, true);
  const browMat = makeMat('#252830', 0.86, 0.02, true);
  const sleeveMat = makeMat('#2c3138', 0.86, 0.04, true);
  const bracerMat = makeMat('#694024', 0.84, 0.05, true);
  const pantsMat = makeMat('#3b4652', 0.88, 0.04, true);

  // Pelvis core anchored deeply inside waist belt and upper thighs (sealed for sprint stride)
  const pelvis = new THREE.Mesh(
    createBeveledBoxGeometry(0.46, 0.165, 0.33, 0.03),
    pantsMat
  );
  pelvis.position.set(0, -0.006, 0);
  pelvis.castShadow = true;
  hipsGroup.add(pelvis);

  // Waist belt & side pouch slot mounted directly on hipsGroup so pelvis articulates visibly against torso
  const waistSlot = new THREE.Group();
  waistSlot.name = 'Slot_MitoWaist';
  waistSlot.position.set(0, TORSO_BASE_Y, 0);
  hipsGroup.add(waistSlot);

  // Articulated Upper-Body Torso Group (child of hipsGroup at y = +0.03, YXZ order for crisp counter-twist)
  const torsoGroup = new THREE.Group();
  torsoGroup.name = 'MitoTorso';
  torsoGroup.position.set(0, TORSO_BASE_Y, 0);
  torsoGroup.rotation.order = 'YXZ';
  hipsGroup.add(torsoGroup);

  // Articulated Neck Group (base of neck at torso y = 0.465, YXZ order for natural cervical bend & twist)
  const neckGroup = new THREE.Group();
  neckGroup.name = 'MitoNeckGroup';
  neckGroup.position.set(0, 0.465, -0.004);
  neckGroup.rotation.order = 'YXZ';
  torsoGroup.add(neckGroup);

  // Sturdy beveled neck deeply anchored into both torso and head base
  const neck = new THREE.Mesh(buildFacetedNeckGeometry(), skinMat);
  neck.name = 'MitoNeck';
  neck.position.set(0, 0, 0);
  neck.castShadow = true;
  neck.receiveShadow = true;
  neckGroup.add(neck);

  // Articulated Head Group (child of neckGroup: 0.465 + 0.245 = 0.71 -> world Y = 1.22 center)
  const headGroup = new THREE.Group();
  headGroup.name = 'MitoHead';
  headGroup.position.set(0, HEAD_BASE_Y - 0.465, 0.004);
  headGroup.rotation.order = 'YXZ';
  neckGroup.add(headGroup);

  // 1) Planar chamfered faceted head + chunky beveled outer ears (1 draw call)
  const headMesh = new THREE.Mesh(buildFacetedHeadGeometry(), skinMat);
  headMesh.name = 'MitoSculptedHead';
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  // 2) Recessed beveled inner ear conchae (1 draw call)
  const innerEarsMesh = new THREE.Mesh(buildFacetedInnerEarsGeometry(), skinShadeMat);
  innerEarsMesh.name = 'MitoInnerEars';
  headGroup.add(innerEarsMesh);

  // 3) Signature warm rosy-tinted beveled prismatic nose (Images 1-3, 1 draw call)
  const noseMesh = new THREE.Mesh(buildPrismaticNoseGeometry(), noseMat);
  noseMesh.name = 'MitoPrismaticNose';
  noseMesh.castShadow = true;
  noseMesh.receiveShadow = true;
  headGroup.add(noseMesh);

  // 4) Crisp graphic expressive faceted eyes inside the recessed orbital shelf (Image 3 style)
  const scleraGeos: THREE.BufferGeometry[] = [];
  const irisGeos: THREE.BufferGeometry[] = [];
  const pupilAndLashGeos: THREE.BufferGeometry[] = [];
  const catchlightGeos: THREE.BufferGeometry[] = [];
  const eyelidPivots: THREE.Group[] = [];

  for (const side of [-1, 1] as const) {
    const cx = side * EYE_X;
    const cy = EYE_Y;
    const cz = EYE_Z;
    const yaw = side * 0.18;

    // Clean rectangular-beveled warm-white sclera tile
    const sclera = createBeveledBoxGeometry(0.074, 0.06, 0.022, 0.005);
    sclera.rotateY(yaw);
    sclera.translate(cx, cy, cz);
    scleraGeos.push(sclera);

    // Rich colored faceted iris block centered slightly inward for soulful attentive gaze
    const iris = createBeveledBoxGeometry(0.046, 0.056, 0.014, 0.004);
    iris.translate(-side * 0.004, -0.001, 0.01);
    iris.rotateY(yaw);
    iris.translate(cx, cy, cz);
    irisGeos.push(iris);

    // Deep crisp centered pupil block + sleek upper eye-liner bar (merged into 1 DC!)
    const pupil = createBeveledBoxGeometry(0.026, 0.036, 0.01, 0.003);
    pupil.translate(-side * 0.004, 0.0, 0.014);
    pupil.rotateY(yaw);
    pupil.translate(cx, cy, cz);
    pupilAndLashGeos.push(pupil);

    const upperLash = createBeveledBoxGeometry(0.078, 0.014, 0.022, 0.003);
    upperLash.translate(0, 0.032, 0.008);
    upperLash.rotateY(yaw);
    upperLash.translate(cx, cy, cz);
    pupilAndLashGeos.push(upperLash);

    // Tiny crisp upper-right catchlight facet (matte bright white, zero emissive)
    const catchlight = createBeveledBoxGeometry(0.013, 0.014, 0.008, 0.002);
    catchlight.translate(0.008, 0.013, 0.018);
    catchlight.rotateY(yaw);
    catchlight.translate(cx, cy, cz);
    catchlightGeos.push(catchlight);

    // Faceted upper eyelid shutter hinged cleanly inside top of orbital recess:
    // rotation.x = +1.54 hides lid 100% inside upper brow overhang when open; 0.0 sweeps cleanly down over eye
    const eyelidPivot = new THREE.Group();
    eyelidPivot.name = side === -1 ? 'MitoLeftEyelidPivot' : 'MitoRightEyelidPivot';
    eyelidPivot.position.set(cx, cy + 0.032, cz + 0.017);
    eyelidPivot.rotation.order = 'YXZ';
    eyelidPivot.rotation.y = yaw;
    eyelidPivot.rotation.x = EYELID_OPEN_ROT_X;

    const lidGeo = createBeveledBoxGeometry(0.076, 0.06, 0.006, 0.0015);
    lidGeo.translate(0, -0.03, 0.002);
    const lidMesh = new THREE.Mesh(lidGeo, skinMat);
    lidMesh.name = side === -1 ? 'MitoLeftEyelid' : 'MitoRightEyelid';
    eyelidPivot.add(lidMesh);

    headGroup.add(eyelidPivot);
    eyelidPivots.push(eyelidPivot);
  }

  const scleraMesh = new THREE.Mesh(mergeStaticGeometries(scleraGeos), scleraMat);
  scleraMesh.name = 'MitoEyeSclerae';
  const irisMesh = new THREE.Mesh(mergeStaticGeometries(irisGeos), eyeMat);
  irisMesh.name = 'MitoEyeIrises';
  const pupilMesh = new THREE.Mesh(mergeStaticGeometries(pupilAndLashGeos), pupilMat);
  pupilMesh.name = 'MitoEyePupils';
  const catchlightMesh = new THREE.Mesh(
    mergeStaticGeometries(catchlightGeos),
    catchlightMat
  );
  catchlightMesh.name = 'MitoEyeCatchlights';
  const eyeGazeGroup = new THREE.Group();
  eyeGazeGroup.name = 'MitoEyeGaze';
  eyeGazeGroup.add(irisMesh, pupilMesh, catchlightMesh);
  headGroup.add(scleraMesh, eyeGazeGroup);

  // 5) Crisp understated faceted mouth planes cleanly embedded into lower face (zero z-fighting)
  const UPPER_LIP_BASE_Y = -0.088;
  const LOWER_LIP_BASE_Y = -0.099;
  const upperLipGeo = createBeveledBoxGeometry(0.066, 0.012, 0.018, 0.003);
  const upperLipMesh = new THREE.Mesh(upperLipGeo, lipUpperMat);
  upperLipMesh.name = 'MitoUpperLip';
  upperLipMesh.position.set(0, UPPER_LIP_BASE_Y, 0.175);

  const lowerLipGeo = createBeveledBoxGeometry(0.052, 0.012, 0.016, 0.003);
  const lowerLipMesh = new THREE.Mesh(lowerLipGeo, lipLowerMat);
  lowerLipMesh.name = 'MitoLowerLip';
  lowerLipMesh.position.set(0, LOWER_LIP_BASE_Y, 0.174);

  headGroup.add(upperLipMesh, lowerLipMesh);

  // Modular head slots
  const eyebrowSlot = new THREE.Group();
  eyebrowSlot.name = 'Slot_MitoEyebrows';
  headGroup.add(eyebrowSlot);

  const facialFeatureSlot = new THREE.Group();
  facialFeatureSlot.name = 'Slot_MitoFacialFeature';
  headGroup.add(facialFeatureSlot);

  const hairSlot = new THREE.Group();
  hairSlot.name = 'Slot_MitoHair';
  headGroup.add(hairSlot);

  const headAccessorySlot = new THREE.Group();
  headAccessorySlot.name = 'Slot_MitoHeadAccessory';
  headGroup.add(headAccessorySlot);

  // Articulated Robust Faceted Arms (sealed shoulder socket -> elbow cuff -> forearm -> bracer -> beveled BoxGeometry hand)
  const buildArm = (
    side: -1 | 1
  ): { arm: THREE.Group; forearm: THREE.Group; hand: THREE.Group } => {
    const arm = new THREE.Group();
    arm.name = side === -1 ? 'MitoLeftArm' : 'MitoRightArm';
    arm.position.set(side * SHOULDER_X, SHOULDER_Y, 0);
    // Outward sturdy heroic hang clear of wide belt & jacket flaps
    arm.rotation.z = side * ARM_OUTWARD_Z;

    // Merged faceted shoulder socket (embedded deeply inside torso) + sturdy upper sleeve (1 DC)
    const capGeo = createBeveledBoxGeometry(0.168, 0.128, 0.162, 0.026);
    capGeo.translate(side * -0.012, -0.008, 0);
    const sleeveGeo = createBeveledPrismGeometry(
      0.084,
      0.076,
      0.195,
      8,
      0.016,
      1.0,
      1.04
    );
    sleeveGeo.translate(0, -0.118, 0);
    const upperArmMesh = new THREE.Mesh(
      mergeStaticGeometries([capGeo, sleeveGeo]),
      sleeveMat
    );
    upperArmMesh.castShadow = true;
    upperArmMesh.receiveShadow = true;
    arm.add(upperArmMesh);

    const forearm = new THREE.Group();
    forearm.name = side === -1 ? 'MitoLeftForearm' : 'MitoRightForearm';
    forearm.position.set(0, -0.205, 0);
    arm.add(forearm);

    // Sturdy bare faceted forearm skin anchored deeply into both elbow cuff and wrist bracer
    const lowerArm = new THREE.Mesh(
      createBeveledPrismGeometry(0.066, 0.052, 0.176, 8, 0.014, 0.96, 1.04),
      skinMat
    );
    lowerArm.position.set(0, -0.072, 0);
    lowerArm.castShadow = true;
    lowerArm.receiveShadow = true;
    forearm.add(lowerArm);

    // Rolled sleeve cuff spanning the elbow hinge + sturdy leather wrist bracer (merged 1 DC)
    const elbowCuffGeo = createBeveledPrismGeometry(
      0.085,
      0.079,
      0.062,
      8,
      0.012,
      1.02,
      1.04
    );
    elbowCuffGeo.translate(0, -0.008, 0);
    const wristBracerGeo = createBeveledBoxGeometry(
      0.124,
      0.082,
      0.13,
      0.018,
      1.04,
      1.04,
      0.95,
      0.96
    );
    wristBracerGeo.translate(0, -0.13, 0);
    const bracerMesh = new THREE.Mesh(
      mergeStaticGeometries([elbowCuffGeo, wristBracerGeo]),
      bracerMat
    );
    bracerMesh.castShadow = true;
    forearm.add(bracerMesh);

    // Hand mounted deeply inside the wrist bracer cavity (zero gap under any wrist animation)
    const hand = new THREE.Group();
    hand.name = side === -1 ? 'MitoLeftHand' : 'MitoRightHand';
    hand.position.set(0, -0.158, 0.002);
    hand.rotation.z = side * -0.06;

    const handMesh = new THREE.Mesh(buildFacetedHandGeometry(side), skinMat);
    handMesh.name = side === -1 ? 'MitoLeftHandMesh' : 'MitoRightHandMesh';
    handMesh.castShadow = true;
    handMesh.receiveShadow = true;
    hand.add(handMesh);

    forearm.add(hand);

    return { arm, forearm, hand };
  };

  const leftArmRig = buildArm(-1);
  const rightArmRig = buildArm(1);
  torsoGroup.add(leftArmRig.arm, rightArmRig.arm);

  // Modular Torso Slots (outfit, chest accessory, back gear)
  const outfitSlot = new THREE.Group();
  outfitSlot.name = 'Slot_MitoOutfit';
  torsoGroup.add(outfitSlot);

  const accessorySlot = new THREE.Group();
  accessorySlot.name = 'Slot_MitoAccessory';
  torsoGroup.add(accessorySlot);

  const backGearSlot = new THREE.Group();
  backGearSlot.name = 'Slot_MitoBackGear';
  torsoGroup.add(backGearSlot);

  // Articulated Compact Sturdy Legs (sealed hip -> thigh -> knee cap overlap -> calf -> grounded boot at Y = 0.00)
  const buildLeg = (
    side: -1 | 1
  ): { leg: THREE.Group; shin: THREE.Group; footSlot: THREE.Group } => {
    const leg = new THREE.Group();
    leg.name = side === -1 ? 'MitoLeftLeg' : 'MitoRightLeg';
    leg.position.set(side * 0.122, -0.02, 0);

    // Sturdy beveled thigh + merged hip-socket dome embedded inside pelvis (0 extra DC, zero sprint clipping)
    const hipDomeGeo = createBeveledBoxGeometry(0.168, 0.115, 0.172, 0.04);
    const thighShaftGeo = createBeveledBoxGeometry(
      0.17,
      0.215,
      0.174,
      0.028,
      1.0,
      0.94,
      0.94,
      0.96
    );
    thighShaftGeo.translate(0, -0.094, 0);
    const thighGeo = mergeStaticGeometries([hipDomeGeo, thighShaftGeo]);
    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.castShadow = true;
    leg.add(thigh);

    const shin = new THREE.Group();
    shin.name = side === -1 ? 'MitoLeftShin' : 'MitoRightShin';
    shin.position.set(0, -0.19, 0);
    leg.add(shin);

    // Merged knee-hinge cap + slimmed calf centered inside boot shaft (zero pants clipping through boot front!)
    const kneeCapGeo = createBeveledBoxGeometry(0.15, 0.078, 0.156, 0.024);
    const calfGeo = createBeveledBoxGeometry(0.132, 0.175, 0.136, 0.02);
    calfGeo.translate(0, -0.088, -0.006);
    const calf = new THREE.Mesh(mergeStaticGeometries([kneeCapGeo, calfGeo]), pantsMat);
    calf.castShadow = true;
    shin.add(calf);

    // Foot slot placed at y = -0.27 relative to knee -> 0.48 - 0.02 - 0.19 - 0.27 = 0.00 EXACT flush!
    const footSlot = new THREE.Group();
    footSlot.name = side === -1 ? 'Slot_MitoLeftFoot' : 'Slot_MitoRightFoot';
    footSlot.position.set(0, -0.27, 0);
    shin.add(footSlot);

    return { leg, shin, footSlot };
  };

  const leftLegRig = buildLeg(-1);
  const rightLegRig = buildLeg(1);
  hipsGroup.add(leftLegRig.leg, rightLegRig.leg);

  // Secondary animation references
  let activeScarfTails: THREE.Mesh[] = [];
  let activeCompass: THREE.Group | null = null;
  let activeCapePanel: THREE.Group | null = null;
  let activePonytail: THREE.Group | null = null;

  // Phase-accumulated procedural animation state
  let stridePhase = 0;
  let blendMove = 0;
  let blendSprint = 0;
  let lastElapsed = -1;
  let interactTimer = 0;
  let jumpTimer = 0;
  let emoteTimer = 0;
  let emoteDuration = 0.55;
  let activeEmote: MitoEmoteId | null = null;
  let sprintStopTimer = 0;
  let wasSprintingHard = false;
  let idleStillTimer = 0;

  // Smoothed neck & facial expression channels (zero GC per frame)
  let smoothTurnLook = 0;
  let smoothGazeX = 0;
  let smoothGazeY = 0;
  let smoothBrowY = 0;
  let smoothBrowRotX = 0;
  let smoothBrowRotZ = 0;
  let smoothMouthOpen = 0;
  let smoothMouthWidth = 1;
  let smoothSquint = 0;

  // Reusable color helpers (zero GC inside appearance updates)
  const _rosyNoseTint = new THREE.Color('#d9664c');
  const _lipTint = new THREE.Color('#a85d54');

  const rebuildModularParts = (appearance: AvatarAppearance) => {
    const skin = findSwatch(SKIN_TONE_OPTIONS, appearance.skinTone);
    const hairColor = findSwatch(HAIR_COLOR_OPTIONS, appearance.hairColor);
    const eyeColor = findSwatch(EYE_COLOR_OPTIONS, appearance.eyeColor);
    const outfit = findSwatch(OUTFIT_OPTIONS, appearance.outfit);
    const pants = findSwatch(PANTS_COLOR_OPTIONS, appearance.pantsColor);
    const footwear = findSwatch(FOOTWEAR_OPTIONS, appearance.footwear);
    const finish = findSwatch(MATERIAL_FINISH_OPTIONS, appearance.materialFinish);

    skinMat.color.set(skin.primaryHex);
    skinShadeMat.color.set(skin.shadeHex);
    // Warm rosy-terracotta prismatic nose accent harmonized across all 6 skin tones (Images 1-3!)
    noseMat.color.set(skin.primaryHex).lerp(_rosyNoseTint, 0.34);
    lipUpperMat.color.set(skin.shadeHex).lerp(_lipTint, 0.24);
    lipLowerMat.color.set(skin.primaryHex).lerp(_lipTint, 0.16);
    browMat.color.set(hairColor.shadeHex);
    eyeMat.color.set(eyeColor.primaryHex);

    sleeveMat.color.set(outfit.primaryHex);
    sleeveMat.roughness = Math.max(0.74, finish.roughness);
    sleeveMat.metalness = Math.min(0.12, finish.metalness);
    sleeveMat.flatShading = true;
    sleeveMat.needsUpdate = true;

    bracerMat.roughness = Math.max(0.76, Math.min(0.94, finish.roughness + 0.02));
    bracerMat.needsUpdate = true;

    pantsMat.color.set(pants.primaryHex);

    // Eyebrows & facial features
    clearGroup(eyebrowSlot);
    const builtBrows = buildEyebrowsMesh(appearance.eyebrowStyle, browMat);
    batchGroupMeshesByMaterial(builtBrows);
    eyebrowSlot.add(builtBrows);

    clearGroup(facialFeatureSlot);
    const builtFeature = buildFacialFeatureMesh(
      appearance.facialFeature,
      hairColor.primaryHex,
      hairColor.shadeHex
    );
    batchGroupMeshesByMaterial(builtFeature);
    facialFeatureSlot.add(builtFeature);

    // Hair slot
    activePonytail = null;
    clearGroup(hairSlot);
    const builtHair = buildHairMesh(
      appearance.hairstyle,
      hairColor.primaryHex,
      hairColor.shadeHex,
      finish
    );
    batchGroupMeshesByMaterial(
      builtHair.group,
      builtHair.ponytailGroup ? new Set([builtHair.ponytailGroup]) : undefined
    );
    if (builtHair.ponytailGroup) {
      batchGroupMeshesByMaterial(builtHair.ponytailGroup);
    }
    hairSlot.add(builtHair.group);
    activePonytail = builtHair.ponytailGroup;

    // Outfit & Waist slots (belt/pouch follow hipsGroup; jacket/chest follow torsoGroup)
    clearGroup(outfitSlot);
    clearGroup(waistSlot);
    const builtOutfit = buildOutfitMesh(
      appearance.outfit,
      outfit.primaryHex,
      outfit.shadeHex,
      outfit.accentHex ?? '#469943',
      finish
    );
    batchGroupMeshesByMaterial(builtOutfit.torsoGroup);
    batchGroupMeshesByMaterial(builtOutfit.waistGroup);
    outfitSlot.add(builtOutfit.torsoGroup);
    waistSlot.add(builtOutfit.waistGroup);

    // Articulated Footwear slots (mounted inside leftShin and rightShin)
    clearGroup(leftLegRig.footSlot);
    clearGroup(rightLegRig.footSlot);
    const builtLeftFoot = buildSingleFootwearMesh(
      appearance.footwear,
      footwear.primaryHex,
      footwear.shadeHex,
      finish
    );
    batchGroupMeshesByMaterial(builtLeftFoot);
    leftLegRig.footSlot.add(builtLeftFoot);

    const builtRightFoot = buildSingleFootwearMesh(
      appearance.footwear,
      footwear.primaryHex,
      footwear.shadeHex,
      finish
    );
    batchGroupMeshesByMaterial(builtRightFoot);
    rightLegRig.footSlot.add(builtRightFoot);

    // Back gear slot
    activeCapePanel = null;
    clearGroup(backGearSlot);
    const builtBackGear = buildBackGearMesh(appearance.backGear, finish);
    batchGroupMeshesByMaterial(
      builtBackGear.group,
      builtBackGear.capePanel ? new Set([builtBackGear.capePanel]) : undefined
    );
    backGearSlot.add(builtBackGear.group);
    activeCapePanel = builtBackGear.capePanel;

    // Accessories (split cleanly across head & chest)
    activeScarfTails = [];
    activeCompass = null;
    clearGroup(headAccessorySlot);
    clearGroup(accessorySlot);
    const builtAcc = buildAccessoryMeshes(appearance.accessory, finish);
    batchGroupMeshesByMaterial(builtAcc.headGroup);
    const skipAcc = new Set<THREE.Object3D>([
      ...builtAcc.scarfTails,
      ...(builtAcc.compassMesh ? [builtAcc.compassMesh] : []),
    ]);
    batchGroupMeshesByMaterial(builtAcc.chestGroup, skipAcc);
    headAccessorySlot.add(builtAcc.headGroup);
    accessorySlot.add(builtAcc.chestGroup);
    activeScarfTails = builtAcc.scarfTails;
    activeCompass = builtAcc.compassMesh;
  };

  rebuildModularParts(initialAppearance);

  const resetPose = () => {
    bodyRoot.position.set(0, 0, 0);
    bodyRoot.rotation.set(0, 0, 0);
    hipsGroup.position.set(0, HIPS_BASE_Y, 0);
    hipsGroup.rotation.set(0, 0, 0);
    torsoGroup.position.set(0, TORSO_BASE_Y, 0);
    torsoGroup.rotation.set(0, 0, 0);
    torsoGroup.scale.set(1, 1, 1);
    neckGroup.rotation.set(0, 0, 0);
    headGroup.rotation.set(0, 0, 0);
    eyeGazeGroup.position.set(0, 0, 0);
    eyebrowSlot.position.set(0, 0, 0);
    eyebrowSlot.rotation.set(0, 0, 0);
    upperLipMesh.position.set(0, UPPER_LIP_BASE_Y, 0.175);
    upperLipMesh.scale.set(1, 1, 1);
    lowerLipMesh.position.set(0, LOWER_LIP_BASE_Y, 0.174);
    lowerLipMesh.scale.set(1, 1, 1);
    leftArmRig.arm.position.set(-SHOULDER_X, SHOULDER_Y, 0);
    rightArmRig.arm.position.set(SHOULDER_X, SHOULDER_Y, 0);
    // Outward relaxed shoulder hang clear of belt & jacket flaps
    leftArmRig.arm.rotation.set(0.05, 0, -ARM_OUTWARD_Z);
    rightArmRig.arm.rotation.set(0.05, 0, ARM_OUTWARD_Z);
    leftArmRig.forearm.rotation.set(-0.2, 0, 0);
    rightArmRig.forearm.rotation.set(-0.2, 0, 0);
    leftArmRig.hand.rotation.set(0.04, 0.22, 0.06);
    rightArmRig.hand.rotation.set(0.04, -0.22, -0.06);
    leftLegRig.leg.rotation.set(0, 0, 0);
    rightLegRig.leg.rotation.set(0, 0, 0);
    leftLegRig.shin.rotation.set(0, 0, 0);
    rightLegRig.shin.rotation.set(0, 0, 0);
    for (const pivot of eyelidPivots) {
      pivot.rotation.x = EYELID_OPEN_ROT_X;
    }
  };

  resetPose();

  return {
    root,
    bodyRoot,
    hipsGroup,
    torsoGroup,
    neckGroup,
    headGroup,
    leftArm: leftArmRig.arm,
    rightArm: rightArmRig.arm,
    leftForearm: leftArmRig.forearm,
    rightForearm: rightArmRig.forearm,
    leftHand: leftArmRig.hand,
    rightHand: rightArmRig.hand,
    leftLeg: leftLegRig.leg,
    rightLeg: rightLegRig.leg,
    leftShin: leftLegRig.shin,
    rightShin: rightLegRig.shin,
    hairSlot,
    outfitSlot,
    footwearSlot: leftLegRig.footSlot,
    accessorySlot,
    backGearSlot,

    updateAppearance(appearance: AvatarAppearance) {
      rebuildModularParts(appearance);
    },

    triggerInteract() {
      interactTimer = 0.55;
      activeEmote = 'inspect';
      emoteDuration = 0.55;
      emoteTimer = 0.55;
    },

    triggerJump() {
      if (jumpTimer <= 0.05) {
        jumpTimer = 0.62;
      }
    },

    triggerEmote(emote: MitoEmoteId) {
      activeEmote = emote;
      emoteDuration = emote === 'wave' ? 1.15 : emote === 'celebrate' ? 1.05 : 0.55;
      emoteTimer = emoteDuration;
      if (emote === 'inspect') {
        interactTimer = emoteDuration;
      }
    },

    animate(
      elapsedSeconds: number,
      reducedMotion: boolean,
      walkSpeedRatio = 0,
      dt?: number,
      isSprinting = false,
      turnRate = 0
    ) {
      if (reducedMotion) {
        jumpTimer = 0;
        emoteTimer = 0;
        activeEmote = null;
        interactTimer = 0;
        sprintStopTimer = 0;
        idleStillTimer = 0;
        smoothTurnLook = 0;
        smoothGazeX = 0;
        smoothGazeY = 0;
        smoothBrowY = 0;
        smoothBrowRotX = 0;
        smoothBrowRotZ = 0;
        smoothMouthOpen = 0;
        smoothMouthWidth = 1;
        smoothSquint = 0;
        resetPose();
        return;
      }

      const clampedTarget = Math.max(0, Math.min(1, walkSpeedRatio));
      const sprintTarget = isSprinting && clampedTarget > 0.2 ? 1 : 0;

      let stepDt = dt ?? 0;
      if (dt === undefined) {
        if (lastElapsed < 0) {
          stepDt = 0.016;
          if (clampedTarget > 0.04 && elapsedSeconds > 0) {
            stridePhase = elapsedSeconds * (sprintTarget > 0.5 ? 11.4 : 8.2);
            blendMove = clampedTarget;
            blendSprint = sprintTarget;
          }
        } else {
          const rawDelta = elapsedSeconds - lastElapsed;
          stepDt = rawDelta > 0 && rawDelta < 0.25 ? rawDelta : 0.016;
        }
      }
      lastElapsed = elapsedSeconds;

      const damp = 1 - Math.exp(-12 * stepDt);
      blendMove += (clampedTarget - blendMove) * damp;
      blendSprint += (sprintTarget - blendSprint) * damp;

      // Detect sudden stop from sprint to trigger subtle forward deceleration inertia
      if (blendSprint > 0.55 && clampedTarget > 0.3) {
        wasSprintingHard = true;
      } else if (wasSprintingHard && clampedTarget < 0.08) {
        sprintStopTimer = 0.28;
        wasSprintingHard = false;
      }
      if (sprintStopTimer > 0) {
        sprintStopTimer = Math.max(0, sprintStopTimer - stepDt);
      }

      // Track quiet idle time for subtle periodic lookAround secondary idle
      if (blendMove < 0.03 && jumpTimer <= 0 && emoteTimer <= 0) {
        idleStillTimer += stepDt;
      } else {
        idleStillTimer = 0;
      }

      if (blendMove > 0.02) {
        const cadence = 8.4 + blendSprint * 3.4;
        stridePhase += stepDt * cadence * (0.45 + 0.55 * blendMove);
      }

      const sinP = Math.sin(stridePhase);
      const cosP = Math.cos(stridePhase);
      const sinLag = Math.sin(stridePhase - 0.24);
      const doubleBounce = Math.cos(stridePhase * 2 - 0.3);

      // --- Serene, Grounded Idle Kinematics (asymmetric breath, calm sway, crisp blink) ---
      const idleWeight = 1 - blendMove;
      const breathPhase = elapsedSeconds * 1.65;
      const breathWave =
        (Math.sin(breathPhase) + 0.22 * Math.sin(breathPhase * 2 - 0.6)) / 1.18;
      const breathLag = Math.sin(breathPhase - 0.45);
      const swayWave = Math.sin(elapsedSeconds * 0.72);
      const swayLag = Math.sin(elapsedSeconds * 0.72 - 0.35);

      // Subtle periodic lookAround when standing still > 6s (every 8s cycle, 2.4s window)
      let lookAroundYaw = 0;
      let lookAroundTorsoYaw = 0;
      if (idleStillTimer > 6) {
        const cycle = (idleStillTimer - 6) % 8;
        if (cycle < 2.4) {
          const env = Math.sin((cycle / 2.4) * Math.PI);
          const dir = Math.floor((idleStillTimer - 6) / 8) % 2 === 0 ? 1 : -1;
          lookAroundYaw = dir * 0.24 * env * idleWeight;
          lookAroundTorsoYaw = dir * 0.07 * env * idleWeight;
        }
      }

      const idleBob = breathWave * 0.0045 * idleWeight;
      const idleHeadYaw =
        (Math.sin(elapsedSeconds * 0.52) * 0.045 + lookAroundYaw) * idleWeight;
      const idleHeadTilt = Math.sin(elapsedSeconds * 0.38 + 1.1) * 0.022 * idleWeight;
      const idleHeadPitch =
        (-breathWave * 0.015 + Math.sin(elapsedSeconds * 0.64) * 0.01) * idleWeight;

      // Leg & Knee articulation (scaled cleanly for compact sturdy legs)
      const hipSwingAmp = (0.5 + blendSprint * 0.3) * blendMove;
      const kneeBendAmp = (0.62 + blendSprint * 0.36) * blendMove;

      const leftHipRot = -sinP * hipSwingAmp;
      const rightHipRot = sinP * hipSwingAmp;
      const leftKneeRot = Math.max(
        0.04 * blendMove,
        Math.max(0, cosP + 0.25) * kneeBendAmp
      );
      const rightKneeRot = Math.max(
        0.04 * blendMove,
        Math.max(0, -cosP + 0.25) * kneeBendAmp
      );

      leftLegRig.leg.rotation.x = leftHipRot;
      rightLegRig.leg.rotation.x = rightHipRot;
      leftLegRig.leg.rotation.z = -swayWave * 0.012 * idleWeight;
      rightLegRig.leg.rotation.z = -swayWave * 0.012 * idleWeight;
      leftLegRig.shin.rotation.x = leftKneeRot;
      rightLegRig.shin.rotation.x = rightKneeRot;

      // Pelvis vertical stride bounce, stance-aligned lateral weight shift, pelvic drop & visible pelvic twist
      const strideIntensity = Math.min(1, blendMove * 1.45);
      const strideBob = Math.abs(sinP) * (0.044 + blendSprint * 0.028) * strideIntensity;
      const strideDrop = -(0.018 + blendSprint * 0.018) * strideIntensity;
      const lateralWeightShift = cosP * (0.042 + blendSprint * 0.02) * strideIntensity;
      const stopInertia =
        sprintStopTimer > 0 ? Math.sin((sprintStopTimer / 0.28) * Math.PI) * 0.16 : 0;

      hipsGroup.position.x = swayWave * 0.013 * idleWeight + lateralWeightShift;
      hipsGroup.position.y = HIPS_BASE_Y + idleBob + strideBob + strideDrop;
      hipsGroup.position.z = 0;
      hipsGroup.rotation.x =
        (0.06 + blendSprint * 0.09) * strideIntensity +
        doubleBounce * 0.032 * strideIntensity +
        stopInertia * 0.35;
      hipsGroup.rotation.y =
        sinP * (0.24 + blendSprint * 0.1) * strideIntensity +
        swayLag * 0.032 * idleWeight;
      hipsGroup.rotation.z =
        -cosP * (0.11 + blendSprint * 0.045) * strideIntensity +
        swayWave * 0.042 * idleWeight;

      // Torso forward lean, double-frequency spine bounce, counter-tilt & net counter-twist against hips
      torsoGroup.rotation.x =
        (0.07 + blendSprint * 0.12) * strideIntensity +
        doubleBounce * (0.028 + blendSprint * 0.028) * strideIntensity +
        stopInertia -
        breathWave * 0.016 * idleWeight;
      torsoGroup.rotation.y =
        -sinLag * (0.42 + blendSprint * 0.16) * strideIntensity -
        swayLag * 0.026 * idleWeight +
        lookAroundTorsoYaw;
      torsoGroup.rotation.z = -hipsGroup.rotation.z * 0.88 - swayLag * 0.022 * idleWeight;
      const chestExpand = breathWave * idleWeight;
      torsoGroup.scale.set(
        1 + chestExpand * 0.008,
        1 + chestExpand * 0.012,
        1 + chestExpand * 0.018
      );

      // Subtle turn banking
      const clampedBank = Math.max(-0.14, Math.min(0.14, -turnRate * 0.045));
      bodyRoot.rotation.z += (clampedBank - bodyRoot.rotation.z) * damp;

      // Shoulders rise subtly with inhale; sturdy arms hang relaxed clear of belt & hips
      const shoulderLift = breathWave * 0.0065 * idleWeight;
      leftArmRig.arm.position.y = SHOULDER_Y + shoulderLift;
      rightArmRig.arm.position.y = SHOULDER_Y + shoulderLift;
      leftArmRig.arm.rotation.z = -ARM_OUTWARD_Z - breathLag * 0.012 * idleWeight;
      rightArmRig.arm.rotation.z = ARM_OUTWARD_Z + breathLag * 0.012 * idleWeight;

      const armSwingAmp = (0.54 + blendSprint * 0.34) * blendMove;
      const elbowBase = -(0.2 + blendMove * (0.24 + blendSprint * 0.44));
      leftArmRig.arm.rotation.x =
        sinP * armSwingAmp + (0.05 + breathLag * 0.022) * idleWeight + stopInertia * 0.6;
      rightArmRig.arm.rotation.x =
        -sinP * armSwingAmp + (0.05 - breathLag * 0.018) * idleWeight + stopInertia * 0.6;

      leftArmRig.forearm.rotation.x =
        elbowBase -
        Math.max(0, -sinP) * 0.32 * blendMove -
        breathLag * 0.024 * idleWeight;
      rightArmRig.forearm.rotation.x =
        elbowBase - Math.max(0, sinP) * 0.32 * blendMove - breathLag * 0.024 * idleWeight;

      const wristIdle = Math.sin(breathPhase - 0.85) * 0.026 * idleWeight;
      leftArmRig.hand.rotation.set(0.04 + wristIdle, 0.22 * idleWeight, 0.06);
      rightArmRig.hand.rotation.set(0.04 + wristIdle, -0.22 * idleWeight, -0.06);

      // --- Parabolic Jump & Soft Landing Overlay ---
      if (jumpTimer > 0) {
        jumpTimer = Math.max(0, jumpTimer - stepDt);
        const p = 1 - jumpTimer / 0.62;
        if (p < 0.14) {
          // Anticipation crouch (pelvis drops, shifts back & tilts forward)
          const c = Math.sin((p / 0.14) * Math.PI);
          hipsGroup.position.y -= 0.055 * c;
          hipsGroup.position.z -= 0.04 * c;
          hipsGroup.rotation.x += 0.18 * c;
          torsoGroup.rotation.x += 0.14 * c;
          leftLegRig.leg.rotation.x = THREE.MathUtils.lerp(
            leftLegRig.leg.rotation.x,
            -0.38,
            c
          );
          rightLegRig.leg.rotation.x = THREE.MathUtils.lerp(
            rightLegRig.leg.rotation.x,
            -0.38,
            c
          );
          leftLegRig.shin.rotation.x = THREE.MathUtils.lerp(
            leftLegRig.shin.rotation.x,
            0.72,
            c
          );
          rightLegRig.shin.rotation.x = THREE.MathUtils.lerp(
            rightLegRig.shin.rotation.x,
            0.72,
            c
          );
        } else if (p < 0.78) {
          // Airborne arc (pelvis twists & tilts asymmetrically with leading leg)
          const airT = (p - 0.14) / 0.64;
          const arc = Math.sin(airT * Math.PI);
          hipsGroup.position.y += 0.34 * arc;
          hipsGroup.rotation.y += 0.14 * arc;
          hipsGroup.rotation.z -= 0.08 * arc;
          torsoGroup.rotation.x += 0.12 * arc;
          leftLegRig.leg.rotation.x = THREE.MathUtils.lerp(
            leftLegRig.leg.rotation.x,
            -0.46,
            arc
          );
          rightLegRig.leg.rotation.x = THREE.MathUtils.lerp(
            rightLegRig.leg.rotation.x,
            0.22,
            arc
          );
          leftLegRig.shin.rotation.x = THREE.MathUtils.lerp(
            leftLegRig.shin.rotation.x,
            0.82,
            arc
          );
          rightLegRig.shin.rotation.x = THREE.MathUtils.lerp(
            rightLegRig.shin.rotation.x,
            0.34,
            arc
          );
          leftArmRig.arm.rotation.x = THREE.MathUtils.lerp(
            leftArmRig.arm.rotation.x,
            -0.85,
            arc * 0.85
          );
          rightArmRig.arm.rotation.x = THREE.MathUtils.lerp(
            rightArmRig.arm.rotation.x,
            -0.85,
            arc * 0.85
          );
          leftArmRig.arm.rotation.z -= 0.22 * arc;
          rightArmRig.arm.rotation.z += 0.22 * arc;
        } else {
          // Soft landing squash & recovery (pelvis absorbs impact)
          const landT = (p - 0.78) / 0.22;
          const squash = Math.sin(landT * Math.PI);
          hipsGroup.position.y -= 0.06 * squash;
          hipsGroup.position.z -= 0.035 * squash;
          hipsGroup.rotation.x += 0.22 * squash;
          torsoGroup.rotation.x += 0.16 * squash;
          leftLegRig.leg.rotation.x = THREE.MathUtils.lerp(
            leftLegRig.leg.rotation.x,
            -0.32,
            squash
          );
          rightLegRig.leg.rotation.x = THREE.MathUtils.lerp(
            rightLegRig.leg.rotation.x,
            -0.32,
            squash
          );
          leftLegRig.shin.rotation.x = THREE.MathUtils.lerp(
            leftLegRig.shin.rotation.x,
            0.62,
            squash
          );
          rightLegRig.shin.rotation.x = THREE.MathUtils.lerp(
            rightLegRig.shin.rotation.x,
            0.62,
            squash
          );
        }
      }

      // --- Expressive Emotes & Interact Overlay ---
      let headPitchOverride: number | null = null;
      if (emoteTimer > 0 && activeEmote) {
        emoteTimer = Math.max(0, emoteTimer - stepDt);
        if (interactTimer > 0) {
          interactTimer = Math.max(0, interactTimer - stepDt);
        }
        const progress = 1 - emoteTimer / Math.max(0.01, emoteDuration);
        const env = Math.sin(progress * Math.PI);

        if (activeEmote === 'inspect') {
          hipsGroup.position.x -= 0.025 * env;
          hipsGroup.position.z += 0.02 * env;
          hipsGroup.rotation.x += 0.12 * env;
          hipsGroup.rotation.y -= 0.16 * env;
          torsoGroup.rotation.x += 0.14 * env;
          torsoGroup.rotation.y -= 0.12 * env;
          rightArmRig.arm.rotation.x = THREE.MathUtils.lerp(
            rightArmRig.arm.rotation.x,
            -1.08,
            env * 0.88
          );
          rightArmRig.forearm.rotation.x = THREE.MathUtils.lerp(
            rightArmRig.forearm.rotation.x,
            -0.45,
            env * 0.85
          );
          rightArmRig.hand.rotation.y = -0.35 * env;
          headPitchOverride = idleHeadPitch + 0.14 * env;
        } else if (activeEmote === 'wave') {
          const waveOsc = Math.sin(progress * Math.PI * 6) * 0.28 * env;
          hipsGroup.position.x -= 0.045 * env;
          hipsGroup.rotation.z += 0.09 * env;
          hipsGroup.rotation.y -= 0.1 * env;
          torsoGroup.rotation.z -= 0.08 * env;
          rightArmRig.arm.rotation.x = THREE.MathUtils.lerp(
            rightArmRig.arm.rotation.x,
            -2.15,
            env * 0.9
          );
          rightArmRig.arm.rotation.z = THREE.MathUtils.lerp(
            rightArmRig.arm.rotation.z,
            0.48 + waveOsc * 0.35,
            env * 0.9
          );
          rightArmRig.forearm.rotation.x = THREE.MathUtils.lerp(
            rightArmRig.forearm.rotation.x,
            -0.55 + waveOsc,
            env * 0.9
          );
          headPitchOverride = idleHeadPitch - 0.06 * env;
        } else if (activeEmote === 'celebrate') {
          const hipGroove = Math.sin(progress * Math.PI * 2);
          const hop = Math.max(0, hipGroove) * 0.16 * env;
          hipsGroup.position.y += hop;
          hipsGroup.rotation.x -= 0.12 * env;
          hipsGroup.rotation.y += hipGroove * 0.18 * env;
          hipsGroup.rotation.z += hipGroove * 0.1 * env;
          torsoGroup.rotation.x -= 0.1 * env;
          leftArmRig.arm.rotation.x = THREE.MathUtils.lerp(
            leftArmRig.arm.rotation.x,
            -2.45,
            env * 0.92
          );
          rightArmRig.arm.rotation.x = THREE.MathUtils.lerp(
            rightArmRig.arm.rotation.x,
            -2.45,
            env * 0.92
          );
          leftArmRig.arm.rotation.z -= 0.32 * env;
          rightArmRig.arm.rotation.z += 0.32 * env;
          leftArmRig.forearm.rotation.x = THREE.MathUtils.lerp(
            leftArmRig.forearm.rotation.x,
            -0.35,
            env * 0.85
          );
          rightArmRig.forearm.rotation.x = THREE.MathUtils.lerp(
            rightArmRig.forearm.rotation.x,
            -0.35,
            env * 0.85
          );
          headPitchOverride = idleHeadPitch - 0.12 * env;
        }

        if (emoteTimer <= 0) {
          activeEmote = null;
        }
      }

      // --- Two-Segment Articulated Neck + Head (vestibulo-ocular stabilization, turn anticipation & follow-through) ---
      const turnLookTarget = Math.max(-0.32, Math.min(0.32, turnRate * 0.11));
      const neckDamp = 1 - Math.exp(-10 * stepDt);
      smoothTurnLook += (turnLookTarget - smoothTurnLook) * neckDamp;

      const combinedSpineYaw = hipsGroup.rotation.y + torsoGroup.rotation.y;
      const combinedSpineRoll = hipsGroup.rotation.z + torsoGroup.rotation.z;
      const combinedSpinePitch = hipsGroup.rotation.x + torsoGroup.rotation.x;
      const strideHeadBob =
        Math.cos(stridePhase * 2 - 0.9) * (0.032 + blendSprint * 0.025) * strideIntensity;

      const targetHeadPitch =
        headPitchOverride !== null
          ? headPitchOverride
          : idleHeadPitch - combinedSpinePitch * 0.58 + strideHeadBob;
      const targetHeadYaw =
        idleHeadYaw - combinedSpineYaw * 0.82 * strideIntensity + smoothTurnLook;
      const targetHeadRoll =
        idleHeadTilt - combinedSpineRoll * 0.72 + smoothTurnLook * 0.18;

      // Split total cervical rotation cleanly: 40% lower neck (neckGroup) + 60% upper head (headGroup)
      neckGroup.rotation.x = targetHeadPitch * 0.4;
      neckGroup.rotation.y = targetHeadYaw * 0.42;
      neckGroup.rotation.z = targetHeadRoll * 0.4;

      headGroup.rotation.x = targetHeadPitch * 0.6;
      headGroup.rotation.y = targetHeadYaw * 0.58;
      headGroup.rotation.z = targetHeadRoll * 0.6;

      // --- Expressive Facial Kinematics (eye gaze, eyebrows, squint + blink, mouth; +0 DC) ---
      const emoteProgress =
        emoteTimer > 0 && activeEmote
          ? 1 - emoteTimer / Math.max(0.01, emoteDuration)
          : 0;
      const emoteEnv =
        emoteTimer > 0 && activeEmote ? Math.sin(emoteProgress * Math.PI) : 0;
      const jumpEnv = jumpTimer > 0 ? Math.sin((1 - jumpTimer / 0.62) * Math.PI) : 0;

      // 1) Eye gaze: leads turns, subtle idle micro-saccades, focuses during actions
      const idleMicroGazeX =
        (Math.sin(elapsedSeconds * 0.9) * 0.0022 +
          Math.sin(elapsedSeconds * 2.1) * 0.0012) *
        idleWeight;
      const lookAroundGazeX = Math.max(-0.007, Math.min(0.007, lookAroundYaw * 0.032));
      let targetGazeX = Math.max(
        -0.0085,
        Math.min(0.0085, smoothTurnLook * 0.024 + idleMicroGazeX + lookAroundGazeX)
      );
      let targetGazeY = Math.sin(elapsedSeconds * 0.68) * 0.0014 * idleWeight;

      // 2) Eyebrows, squint & mouth targets driven by active action/locomotion
      let targetBrowY = Math.abs(lookAroundYaw) * 0.018;
      let targetBrowRotX = 0;
      let targetBrowRotZ = 0;
      let targetSquint = 0;
      let targetMouthOpen = breathWave * 0.0008 * idleWeight;
      let targetMouthWidth = 1.0;

      if (blendSprint > 0.15) {
        targetBrowY -= 0.005 * blendSprint;
        targetBrowRotX += 0.12 * blendSprint;
        targetSquint = Math.max(targetSquint, 0.14 * blendSprint);
        targetMouthOpen += 0.0045 * blendSprint;
        targetMouthWidth = 1.0 + 0.04 * blendSprint;
      }
      if (jumpEnv > 0.02) {
        targetBrowY += 0.006 * jumpEnv;
        targetGazeY += 0.003 * jumpEnv;
        targetMouthOpen += 0.005 * jumpEnv;
      }
      if (activeEmote === 'wave' && emoteEnv > 0.01) {
        targetBrowY += 0.01 * emoteEnv;
        targetBrowRotZ += 0.04 * emoteEnv;
        targetSquint = Math.max(targetSquint, 0.16 * emoteEnv);
        targetMouthOpen += 0.004 * emoteEnv;
        targetMouthWidth = 1.0 + 0.14 * emoteEnv;
        targetGazeX *= 1 - 0.6 * emoteEnv;
        targetGazeY += 0.002 * emoteEnv;
      } else if (activeEmote === 'celebrate' && emoteEnv > 0.01) {
        targetBrowY += 0.013 * emoteEnv;
        targetSquint = Math.max(targetSquint, 0.18 * emoteEnv);
        targetMouthOpen += 0.011 * emoteEnv;
        targetMouthWidth = 1.0 + 0.18 * emoteEnv;
        targetGazeY += 0.004 * emoteEnv;
      } else if (activeEmote === 'inspect' && emoteEnv > 0.01) {
        targetBrowY -= 0.003 * emoteEnv;
        targetBrowRotX += 0.1 * emoteEnv;
        targetBrowRotZ -= 0.05 * emoteEnv;
        targetSquint = Math.max(targetSquint, 0.12 * emoteEnv);
        targetMouthWidth = 1.0 - 0.08 * emoteEnv;
        targetGazeY -= 0.0045 * emoteEnv;
      }

      const faceDamp = 1 - Math.exp(-14 * stepDt);
      smoothGazeX += (targetGazeX - smoothGazeX) * faceDamp;
      smoothGazeY += (targetGazeY - smoothGazeY) * faceDamp;
      smoothBrowY += (targetBrowY - smoothBrowY) * faceDamp;
      smoothBrowRotX += (targetBrowRotX - smoothBrowRotX) * faceDamp;
      smoothBrowRotZ += (targetBrowRotZ - smoothBrowRotZ) * faceDamp;
      smoothSquint += (targetSquint - smoothSquint) * faceDamp;
      smoothMouthOpen += (targetMouthOpen - smoothMouthOpen) * faceDamp;
      smoothMouthWidth += (targetMouthWidth - smoothMouthWidth) * faceDamp;

      eyeGazeGroup.position.set(
        Math.max(-0.0085, Math.min(0.0085, smoothGazeX)),
        Math.max(-0.0055, Math.min(0.0055, smoothGazeY)),
        0
      );
      eyebrowSlot.position.y = smoothBrowY;
      eyebrowSlot.rotation.x = smoothBrowRotX;
      eyebrowSlot.rotation.z = smoothBrowRotZ;

      upperLipMesh.position.y = UPPER_LIP_BASE_Y + smoothMouthOpen * 0.25;
      upperLipMesh.scale.set(smoothMouthWidth, 1, 1);
      lowerLipMesh.position.y = LOWER_LIP_BASE_Y - smoothMouthOpen;
      lowerLipMesh.scale.set(smoothMouthWidth, 1, 1);

      // Crisp faceted upper-eyelid blink sweep combined with expressive squint
      const blinkFactor = Math.max(evaluateSereneBlink(elapsedSeconds), smoothSquint);
      const lidRotX = THREE.MathUtils.lerp(
        EYELID_OPEN_ROT_X,
        EYELID_CLOSED_ROT_X,
        blinkFactor
      );
      for (const pivot of eyelidPivots) {
        pivot.rotation.x = lidRotX;
      }

      // Secondary motion: scarf, compass, cape, ponytail
      for (let i = 0; i < activeScarfTails.length; i += 1) {
        const tail = activeScarfTails[i];
        tail.rotation.x =
          0.22 +
          blendMove * (0.36 + blendSprint * 0.28) +
          Math.sin(elapsedSeconds * (2.4 + blendMove * 5.2) + i * 0.85) * 0.09;
      }
      if (activeCompass) {
        activeCompass.rotation.z =
          Math.sin(elapsedSeconds * (1.65 + blendMove * 3.5)) * (0.05 + blendMove * 0.08);
      }
      if (activeCapePanel) {
        activeCapePanel.rotation.x =
          0.08 +
          blendMove * (0.36 + blendSprint * 0.3) +
          Math.sin(elapsedSeconds * (2.2 + blendMove * 4.6)) * (0.03 + blendMove * 0.07);
      }
      if (activePonytail) {
        activePonytail.rotation.x =
          blendMove * (0.28 + blendSprint * 0.25) + Math.abs(sinP) * 0.16 * blendMove;
        activePonytail.rotation.z =
          Math.sin(elapsedSeconds * 1.9) * 0.035 + sinP * 0.14 * blendMove;
      }
    },

    dispose() {
      disposeObject3DTree(root);
    },
  };
}
