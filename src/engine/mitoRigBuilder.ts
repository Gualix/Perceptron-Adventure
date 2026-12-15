import * as THREE from 'three';
import {
  BODY_BUILD_DEFAULT,
  BODY_BUILD_MAX,
  BODY_BUILD_MIN,
  BODY_HEIGHT_DEFAULT,
  BODY_HEIGHT_MAX,
  BODY_HEIGHT_MIN,
  BODY_SILHOUETTE_DEFAULT,
  EYE_COLOR_OPTIONS,
  FACE_SHAPE_DEFAULT,
  FOOTWEAR_OPTIONS,
  HAIR_COLOR_OPTIONS,
  MATERIAL_FINISH_OPTIONS,
  PANTS_COLOR_OPTIONS,
  resolveAccessoryPalette,
  resolveOutfitPalette,
  SKIN_TONE_OPTIONS,
  type AvatarAppearance,
  type BackGearId,
  type BodySilhouetteId,
  type EyebrowStyleId,
  type FaceShapeId,
  type FacialFeatureId,
  type MaterialFinishOption,
  type OutfitId,
  type OutfitPatternId,
  type ResolvedAccessoryPalette,
} from '../content/avatarCatalog';
import { batchSolidGroupMeshes, mergeStaticGeometries } from './dioramaProps';
import {
  createAccessoryFabricTexture,
  createProceduralFabricTexture,
} from './proceduralFabricTextures';
import { disposeObject3DTree } from './webglRuntime';

export type MitoEmoteId = 'wave' | 'celebrate' | 'think' | 'inspect';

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
  setLoopingEmote(emote: MitoEmoteId | null): void;
  getEffectiveHeight(): number;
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

function makeTexturedClothMat(
  primaryHex: string,
  shadeHex: string,
  accentHex: string,
  pattern: OutfitPatternId,
  finish: MaterialFinishOption,
  repeatX = 2.2,
  repeatY = 2.2
): THREE.MeshStandardMaterial {
  const tex = createProceduralFabricTexture({
    pattern,
    finish: finish.id,
    primaryHex,
    shadeHex,
    accentHex,
    repeatX,
    repeatY,
  });
  if (!tex) {
    return makeMat(primaryHex, finish.roughness, finish.metalness, true);
  }
  return new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: tex,
    roughness: Math.max(0.74, Math.min(0.96, finish.roughness)),
    metalness: Math.min(0.12, Math.max(0, finish.metalness)),
    flatShading: true,
  });
}

function makeAccessoryClothMat(
  primaryHex: string,
  shadeHex: string,
  accentHex: string,
  finish: MaterialFinishOption
): THREE.MeshStandardMaterial {
  const tex = createAccessoryFabricTexture(finish.id, primaryHex, shadeHex, accentHex);
  if (!tex) {
    return makeMat(primaryHex, finish.roughness, finish.metalness, true);
  }
  return new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: tex,
    roughness: Math.max(0.74, Math.min(0.96, finish.roughness)),
    metalness: Math.min(0.12, Math.max(0, finish.metalness)),
    flatShading: true,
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
  // Ensure clean triplanar box UVs on every procedural beveled/loft geometry so fabric
  // patterns (stripes, tartan, chevron, diamond, quilted, botanical) project crisply in 3D.
  if (!nonIndexed.attributes.uv) {
    const pos = nonIndexed.attributes.position as THREE.BufferAttribute;
    const norm = nonIndexed.attributes.normal as THREE.BufferAttribute;
    const uvs = new Float32Array(pos.count * 2);
    const uvScale = 2.0;
    for (let i = 0; i < pos.count; i += 3) {
      const nx = Math.abs(norm.getX(i) + norm.getX(i + 1) + norm.getX(i + 2));
      const ny = Math.abs(norm.getY(i) + norm.getY(i + 1) + norm.getY(i + 2));
      const nz = Math.abs(norm.getZ(i) + norm.getZ(i + 1) + norm.getZ(i + 2));
      for (let k = 0; k < 3; k += 1) {
        const vi = i + k;
        const x = pos.getX(vi);
        const y = pos.getY(vi);
        const z = pos.getZ(vi);
        let u: number;
        let v: number;
        if (ny >= nx && ny >= nz) {
          u = x * uvScale + 0.5;
          v = z * uvScale + 0.5;
        } else if (nx >= nz) {
          u = z * uvScale + 0.5;
          v = y * uvScale + 0.5;
        } else {
          u = x * uvScale + 0.5;
          v = y * uvScale + 0.5;
        }
        uvs[vi * 2] = u;
        uvs[vi * 2 + 1] = v;
      }
    }
    nonIndexed.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  }
  return nonIndexed;
}

/**
 * Applies deterministic per-triangle subtle tonal modulation (vertexColors multiplier around 1.0)
 * so flat-shaded skin, trousers, sleeves, and sculpted hair catch light with rich studio depth
 * while preserving live material.color updates and 0 extra draw calls.
 */
function applySubtleFacetShading(
  geo: THREE.BufferGeometry,
  strength = 0.055
): THREE.BufferGeometry {
  const nonIndexed = geo.index ? geo.toNonIndexed() : geo;
  if (nonIndexed !== geo) {
    geo.dispose();
  }
  nonIndexed.computeVertexNormals();
  const pos = nonIndexed.attributes.position as THREE.BufferAttribute;
  const norm = nonIndexed.attributes.normal as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i += 3) {
    const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    const ny = (norm.getY(i) + norm.getY(i + 1) + norm.getY(i + 2)) / 3;
    const h = Math.sin(cx * 127.1 + cy * 311.7 + cz * 74.7) * 43758.5453;
    const frac = (h - Math.floor(h)) * 2 - 1;
    const shade = Math.max(0.88, Math.min(1.08, 0.99 + frac * strength + ny * 0.035));
    const warmR = Math.min(1.09, shade * 1.012);
    const coolB = Math.max(0.86, shade * 0.988);
    for (let k = 0; k < 3; k += 1) {
      const idx = (i + k) * 3;
      colors[idx] = warmR;
      colors[idx + 1] = shade;
      colors[idx + 2] = coolB;
    }
  }

  nonIndexed.setAttribute('color', new THREE.BufferAttribute(colors, 3));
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
 * Builds a hollow 12-column beveled elliptical ring hugging the sculpted cranium contour
 * (`buildFacetedHairCapGeometry`) so headbands & goggle straps never protrude as flat boxes.
 */
export function createContouredHeadbandRingGeometry(
  rx: number,
  rzFront: number,
  rzBack: number,
  height: number,
  thickness = 0.024,
  bevel = 0.007
): THREE.BufferGeometry {
  const cols = 12;
  const hh = height * 0.5;
  const b = Math.min(bevel, height * 0.26, thickness * 0.4);
  const angles: number[] = [];
  for (let c = 0; c < cols; c += 1) {
    angles.push(((c + 0.5) / cols) * Math.PI * 2);
  }

  const positions: number[] = [];
  const indices: number[] = [];

  const pushRing = (y: number, inset: number) => {
    const start = positions.length / 3;
    for (let c = 0; c < cols; c += 1) {
      const a = angles[c]!;
      const sinA = Math.sin(a);
      const cosA = Math.cos(a);
      const curRx = Math.max(0.02, rx - inset);
      const curRz = Math.max(0.02, (cosA >= 0 ? rzFront : rzBack) - inset);
      positions.push(sinA * curRx, y, cosA * curRz);
    }
    return start;
  };

  // Outer profile rings (bottom-to-top with top/bottom bevels)
  const o0 = pushRing(-hh, b * 0.85);
  const o1 = pushRing(-hh + b, 0);
  const o2 = pushRing(hh - b, 0);
  const o3 = pushRing(hh, b * 0.85);

  // Inner profile rings (bottom-to-top)
  const i0 = pushRing(-hh, thickness);
  const i1 = pushRing(hh, thickness);

  const stitchQuadStrip = (r0: number, r1: number, flip: boolean) => {
    for (let c = 0; c < cols; c += 1) {
      const next = (c + 1) % cols;
      const a = r0 + c;
      const bIdx = r0 + next;
      const cIdx = r1 + next;
      const d = r1 + c;
      if (flip) {
        indices.push(a, cIdx, bIdx, a, d, cIdx);
      } else {
        indices.push(a, bIdx, cIdx, a, cIdx, d);
      }
    }
  };

  // Outer wall (outward)
  stitchQuadStrip(o0, o1, false);
  stitchQuadStrip(o1, o2, false);
  stitchQuadStrip(o2, o3, false);
  // Inner wall (inward)
  stitchQuadStrip(i0, i1, true);
  // Top cap (+Y)
  stitchQuadStrip(o3, i1, false);
  // Bottom cap (-Y)
  stitchQuadStrip(o0, i0, true);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  return finalizeFacetedGeometry(geo);
}

/**
 * Builds an organic, softly beveled faceted hair/beard lock (hexagonal cross-section)
 * terminating in a blunted chamfered tip instead of a razor-sharp spike apex.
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
    { y: 0, sx: 0.84, sz: 0.84, ox: 0, oz: 0 },
    { y: length * 0.3, sx: 1.0, sz: 1.0, ox: bendX * 0.22, oz: bendZ * 0.22 },
    { y: length * 0.68, sx: 0.74, sz: 0.68, ox: bendX * 0.64, oz: bendZ * 0.64 },
    { y: length * 0.93, sx: 0.36, sz: 0.3, ox: bendX * 0.94, oz: bendZ * 0.94 },
  ];

  const positions: number[] = [];
  const indices: number[] = [];

  for (const r of ringSpecs) {
    const pts: readonly [number, number][] = [
      [0, hd * r.sz],
      [hw * 0.88 * r.sx, hd * 0.45 * r.sz],
      [hw * 0.78 * r.sx, -hd * 0.66 * r.sz],
      [0, -hd * r.sz],
      [-hw * 0.78 * r.sx, -hd * 0.66 * r.sz],
      [-hw * 0.88 * r.sx, hd * 0.45 * r.sz],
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
  positions.push(0, -length * 0.03, 0);
  for (let j = 0; j < segments; j += 1) {
    const next = (j + 1) % segments;
    indices.push(baseCenter, next, j);
  }

  // Shallow beveled dome cap at tip (no harsh single-point needle spike)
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

interface LimbLoftTier {
  readonly y: number;
  readonly rx: number;
  readonly rz: number;
  readonly zOffset?: number;
}

/**
 * Builds a sleek 8-sided faceted anatomical limb loft (thigh, calf, upper arm, forearm)
 * with clean octagonal catch-planes and sealed caps — zero blocky rectangular shafts.
 */
function createFacetedLimbLoftGeometry(
  tiers: readonly LimbLoftTier[]
): THREE.BufferGeometry {
  const segs = 8;
  const positions: number[] = [];
  const indices: number[] = [];

  for (const t of tiers) {
    const zOff = t.zOffset ?? 0;
    for (let j = 0; j < segs; j += 1) {
      const a = ((j + 0.5) / segs) * Math.PI * 2;
      positions.push(Math.sin(a) * t.rx, t.y, Math.cos(a) * t.rz + zOff);
    }
  }

  for (let i = 0; i < tiers.length - 1; i += 1) {
    const r0 = i * segs;
    const r1 = (i + 1) * segs;
    for (let j = 0; j < segs; j += 1) {
      const next = (j + 1) % segs;
      const a = r0 + j;
      const b = r0 + next;
      const c = r1 + next;
      const d = r1 + j;
      indices.push(a, b, c, a, c, d);
    }
  }

  const botCenter = positions.length / 3;
  positions.push(0, tiers[0].y, tiers[0].zOffset ?? 0);
  for (let j = 0; j < segs; j += 1) {
    const next = (j + 1) % segs;
    indices.push(botCenter, next, j);
  }

  const last = tiers.length - 1;
  const topCenter = positions.length / 3;
  positions.push(0, tiers[last].y, tiers[last].zOffset ?? 0);
  const topRing = last * segs;
  for (let j = 0; j < segs; j += 1) {
    const next = (j + 1) % segs;
    indices.push(topCenter, topRing + j, topRing + next);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  return finalizeFacetedGeometry(geo);
}

// Stylized Cozy Low Poly ~4.55-head balanced heroic rig constants (grounded flush at Y = 0.00; total height ~1.62)
const HIPS_BASE_Y = 0.66;
const TORSO_BASE_Y = 0.03;
const HEAD_BASE_Y = 0.745;
const SHOULDER_X = 0.224;
const SHOULDER_Y = 0.436;
const ARM_OUTWARD_Z = 0.082;

// Base calibration factors transforming modular garment slots to balanced stylized proportions
const BASE_TORSO_SCALE_X = 0.76;
const BASE_TORSO_SCALE_Y = 1.04;
const BASE_TORSO_SCALE_Z = 0.76;
const BASE_HEAD_SCALE = 0.86;
const BASE_HAND_SCALE = 0.82;
const BASE_FOOT_SCALE_XZ = 0.82;
const BASE_FOOT_SCALE_Y = 0.78;

export interface AnatomicalProportions {
  readonly bodyHeight: number;
  readonly bodyBuild: number;
  readonly bodySilhouette: BodySilhouetteId;
  readonly legScaleY: number;
  readonly torsoScaleY: number;
  readonly torsoScaleX: number;
  readonly torsoScaleZ: number;
  readonly pelvisScaleX: number;
  readonly armScaleY: number;
  readonly limbScaleXZ: number;
  readonly handScale: number;
  readonly footScaleXZ: number;
  readonly footScaleY: number;
  readonly neckScaleY: number;
  readonly neckScaleXZ: number;
  readonly headScaleX: number;
  readonly headScaleY: number;
  readonly headScaleXZ: number;
  readonly hipsBaseY: number;
  readonly shinOffsetY: number;
  readonly footOffsetY: number;
  readonly legOffsetX: number;
  readonly neckOffsetY: number;
  readonly headOffsetY: number;
  readonly shoulderX: number;
  readonly shoulderY: number;
  readonly armOutwardZ: number;
  readonly forearmOffsetY: number;
  readonly handOffsetY: number;
  readonly backGearOffsetY: number;
  readonly backGearOffsetZ: number;
  readonly backGearScaleX: number;
  readonly backGearScaleY: number;
  readonly backGearScaleZ: number;
  readonly effectiveTopY: number;
}

/**
 * Computes zero-shear ~5-head stylized anatomical proportions from `bodyHeight` (0.80..1.24),
 * `bodyBuild` (0.78..1.28), and `bodySilhouette` ('standard' | 'slender' | 'athletic')
 * so legs represent ~47% of total height, neck is cleanly visible, shoulders & waist follow
 * the chosen silhouette without arm/torso clipping, and footwear always rests flush at Y = 0.000.
 */
export function computeAnatomicalProportions(
  rawHeight?: number,
  rawBuild?: number,
  rawSilhouette?: BodySilhouetteId
): AnatomicalProportions {
  const bodyHeight = Math.max(
    BODY_HEIGHT_MIN,
    Math.min(
      BODY_HEIGHT_MAX,
      typeof rawHeight === 'number' && Number.isFinite(rawHeight)
        ? rawHeight
        : BODY_HEIGHT_DEFAULT
    )
  );
  const bodyBuild = Math.max(
    BODY_BUILD_MIN,
    Math.min(
      BODY_BUILD_MAX,
      typeof rawBuild === 'number' && Number.isFinite(rawBuild)
        ? rawBuild
        : BODY_BUILD_DEFAULT
    )
  );
  const bodySilhouette: BodySilhouetteId =
    rawSilhouette === 'slender' || rawSilhouette === 'athletic'
      ? rawSilhouette
      : BODY_SILHOUETTE_DEFAULT;

  // Silhouette modifiers (slender = feminine/graceful, athletic = broad-shouldered/firm)
  const silTorsoX =
    bodySilhouette === 'slender' ? 0.88 : bodySilhouette === 'athletic' ? 1.07 : 1.0;
  const silTorsoZ =
    bodySilhouette === 'slender' ? 0.91 : bodySilhouette === 'athletic' ? 1.05 : 1.0;
  const silPelvisX =
    bodySilhouette === 'slender' ? 1.04 : bodySilhouette === 'athletic' ? 1.0 : 1.0;
  const silShoulder =
    bodySilhouette === 'slender' ? 0.89 : bodySilhouette === 'athletic' ? 1.08 : 1.0;
  const silLimb =
    bodySilhouette === 'slender' ? 0.89 : bodySilhouette === 'athletic' ? 1.06 : 1.0;
  const silHeadX =
    bodySilhouette === 'slender' ? 0.95 : bodySilhouette === 'athletic' ? 1.03 : 1.0;
  const silNeck =
    bodySilhouette === 'slender' ? 0.88 : bodySilhouette === 'athletic' ? 1.08 : 1.0;

  const dh = bodyHeight - 1;
  const db = bodyBuild - 1;

  const legScaleY = 1 + dh * 1.45;
  const torsoScaleY = BASE_TORSO_SCALE_Y * (1 + dh * 1.12);
  const torsoScaleX = BASE_TORSO_SCALE_X * bodyBuild * silTorsoX;
  const torsoScaleZ = BASE_TORSO_SCALE_Z * (1 + db * 1.1) * silTorsoZ;
  const pelvisScaleX = BASE_TORSO_SCALE_X * bodyBuild * silPelvisX;
  const armScaleY = 1 + dh * 1.08;
  const limbScaleXZ = (1 + db * 0.56) * silLimb;
  const handScale =
    BASE_HAND_SCALE *
    (1 + dh * 0.3 + db * 0.18) *
    (bodySilhouette === 'slender' ? 0.92 : 1.0);
  const footScaleXZ =
    BASE_FOOT_SCALE_XZ *
    (1 + db * 0.24 + dh * 0.16) *
    (bodySilhouette === 'slender' ? 0.92 : 1.0);
  const footScaleY = BASE_FOOT_SCALE_Y * (1 + dh * 0.16);

  const neckScaleY = 1 + dh * 0.35;
  const neckScaleXZ = (1 + db * 0.36) * silNeck;
  // Optical head counter-compensation: gentle scale with height & build, never egg-stretched
  const headScaleY = BASE_HEAD_SCALE * (1 + dh * 0.24);
  const headScaleXZ = headScaleY * (1 + db * 0.16);
  const headScaleX = headScaleXZ * silHeadX;

  // Exact leg drop math: 0.02 + shinDrop + footDrop === hipsBaseY -> sole always at Y = 0.000
  const shinDrop = 0.285 * legScaleY;
  const footDrop = 0.095 + 0.26 * legScaleY;
  const hipsBaseY = 0.02 + shinDrop + footDrop;

  const legOffsetX = (0.098 + db * 0.044) * (bodySilhouette === 'slender' ? 0.97 : 1.0);
  const neckOffsetY = 0.455 * torsoScaleY;
  const headOffsetY = (HEAD_BASE_Y - 0.5) * neckScaleY;
  const shoulderX = (SHOULDER_X + db * 0.18) * silShoulder;
  const shoulderY = (SHOULDER_Y / BASE_TORSO_SCALE_Y) * torsoScaleY;
  const armOutwardZ = ARM_OUTWARD_Z + (db > 0 ? db * 0.07 : db * 0.04);
  const forearmOffsetY = -0.228 * armScaleY;
  const handOffsetY = -0.192 * armScaleY;

  const backGearOffsetY = (torsoScaleY - BASE_TORSO_SCALE_Y) * 0.24 + 0.015;
  const backGearOffsetZ = -(torsoScaleZ - BASE_TORSO_SCALE_Z) * 0.15 + 0.076;
  const backGearScaleX = 0.78 * (1 + db * 0.32) * silTorsoX;
  const backGearScaleY = 0.92 * (1 + dh * 0.32);
  const backGearScaleZ = 0.78 * (1 + db * 0.28);

  const effectiveTopY =
    hipsBaseY + TORSO_BASE_Y + neckOffsetY + headOffsetY + 0.24 * headScaleY;

  return {
    bodyHeight,
    bodyBuild,
    bodySilhouette,
    legScaleY,
    torsoScaleY,
    torsoScaleX,
    torsoScaleZ,
    pelvisScaleX,
    armScaleY,
    limbScaleXZ,
    handScale,
    footScaleXZ,
    footScaleY,
    neckScaleY,
    neckScaleXZ,
    headScaleX,
    headScaleY,
    headScaleXZ,
    hipsBaseY,
    shinOffsetY: -shinDrop,
    footOffsetY: -footDrop,
    legOffsetX,
    neckOffsetY,
    headOffsetY,
    shoulderX,
    shoulderY,
    armOutwardZ,
    forearmOffsetY,
    handOffsetY,
    backGearOffsetY,
    backGearOffsetZ,
    backGearScaleX,
    backGearScaleY,
    backGearScaleZ,
    effectiveTopY,
  };
}

// Expressive faceted face constants (headGroup local space)
const EYE_X = 0.061;
const EYE_Y = 0.012;
const EYE_Z = 0.161;
// Positive X rotation swings hanging lid backward (-Z) cleanly inside the brow recess when open; 0.0 closes flush over eye
const EYELID_OPEN_ROT_X = 1.54;
const EYELID_CLOSED_ROT_X = 0.0;

/**
 * Builds a single flat-shaded faceted head (`MitoSculptedHead`) supporting 5 distinct
 * face shapes (`oval`, `heart`, `square`, `round`, `angular`) with subtle per-triangle
 * facet shading, sculpted cheekbones, recessed orbital eye shelf, tapered jaw & ears.
 */
export function buildFacetedHeadGeometry(
  faceShape: FaceShapeId = FACE_SHAPE_DEFAULT
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Clearly distinct sculpted anatomical face profiles (front silhouette + chin + jaw + cheekbones)
  const shapeProfile =
    faceShape === 'heart'
      ? {
          chinRx: 0.44,
          jawRx: 0.72,
          cheekRx: 1.02,
          browRx: 1.08,
          yScale: 1.02,
          chinY: -0.212,
          jawY: -0.148,
          cheekBump: 1.15,
          chinPush: 1.32,
        }
      : faceShape === 'square'
        ? {
            chinRx: 1.24,
            jawRx: 1.2,
            cheekRx: 1.04,
            browRx: 1.03,
            yScale: 0.98,
            chinY: -0.194,
            jawY: -0.156,
            cheekBump: 0.88,
            chinPush: 1.08,
          }
        : faceShape === 'round'
          ? {
              chinRx: 1.06,
              jawRx: 1.12,
              cheekRx: 1.14,
              browRx: 1.04,
              yScale: 0.92,
              chinY: -0.188,
              jawY: -0.136,
              cheekBump: 1.28,
              chinPush: 0.72,
            }
          : faceShape === 'angular'
            ? {
                chinRx: 0.58,
                jawRx: 0.84,
                cheekRx: 0.94,
                browRx: 0.94,
                yScale: 1.07,
                chinY: -0.214,
                jawY: -0.146,
                cheekBump: 1.65,
                chinPush: 1.3,
              }
            : {
                chinRx: 0.78,
                jawRx: 0.92,
                cheekRx: 0.98,
                browRx: 0.99,
                yScale: 1.01,
                chinY: -0.204,
                jawY: -0.144,
                cheekBump: 1.05,
                chinPush: 1.05,
              };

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
    // 0: sculpted rounded/pointed chin tip (no flat boxy cutoff)
    {
      y: shapeProfile.chinY * shapeProfile.yScale,
      rx: 0.082 * shapeProfile.chinRx,
      rzFront: 0.106 * (faceShape === 'round' ? 0.95 : 1.02),
      rzBack: 0.088,
      eyeRecess: 0,
      cheekBump: 0,
      chinPush: 0.018 * shapeProfile.chinPush,
    },
    // 1: lower jaw angle
    {
      y: shapeProfile.jawY * shapeProfile.yScale,
      rx: 0.14 * shapeProfile.jawRx,
      rzFront: 0.166,
      rzBack: 0.138,
      eyeRecess: 0,
      cheekBump: 0,
      chinPush: 0.014 * shapeProfile.chinPush,
    },
    // 2: cheek & cheekbone prominence
    {
      y: -0.056 * shapeProfile.yScale,
      rx: 0.184 * shapeProfile.cheekRx,
      rzFront: 0.182,
      rzBack: 0.172,
      eyeRecess: 0,
      cheekBump: 0.016 * shapeProfile.cheekBump,
      chinPush: 0,
    },
    // 3: orbital eye shelf lower edge
    {
      y: -0.016,
      rx: 0.192 * shapeProfile.cheekRx,
      rzFront: 0.178,
      rzBack: 0.184,
      eyeRecess: 0.028,
      cheekBump: 0.008 * shapeProfile.cheekBump,
      chinPush: 0,
    },
    // 4: orbital eye shelf upper edge
    {
      y: 0.048,
      rx: 0.194 * shapeProfile.browRx,
      rzFront: 0.18,
      rzBack: 0.188,
      eyeRecess: 0.025,
      cheekBump: 0,
      chinPush: 0,
    },
    // 5: overhanging brow ridge & forehead
    {
      y: 0.098 * (0.5 + 0.5 * shapeProfile.yScale),
      rx: 0.195 * shapeProfile.browRx,
      rzFront: 0.192,
      rzBack: 0.188,
      eyeRecess: -0.005,
      cheekBump: 0,
      chinPush: 0,
    },
    // 6: chamfered upper cranium
    {
      y: 0.172 * (0.5 + 0.5 * shapeProfile.yScale),
      rx: 0.178 * shapeProfile.browRx,
      rzFront: 0.17,
      rzBack: 0.172,
      eyeRecess: 0,
      cheekBump: 0,
      chinPush: 0,
    },
    // 7: crown flat bevel cap
    {
      y: 0.206 * (0.5 + 0.5 * shapeProfile.yScale),
      rx: 0.124,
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

      if (c === 0 || c === 11) {
        z *= 0.965;
        z += tier.chinPush;
      }
      if ((c === 1 || c === 10) && tier.eyeRecess !== 0) {
        z -= tier.eyeRecess;
      } else if ((c === 0 || c === 11) && tier.eyeRecess > 0) {
        z -= tier.eyeRecess * 0.45;
      }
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

  // Sculpted downward chin apex (prevents flat boxy chin cutoff)
  const botCenter = positions.length / 3;
  positions.push(0, tiers[0].y - 0.015, 0.016);
  for (let c = 0; c < symCols; c += 1) {
    const next = (c + 1) % symCols;
    indices.push(botCenter, next, c);
  }

  const topCenter = positions.length / 3;
  positions.push(0, tiers[tiers.length - 1].y + 0.006, 0);
  const topRing = (tiers.length - 1) * symCols;
  for (let c = 0; c < symCols; c += 1) {
    const next = (c + 1) % symCols;
    indices.push(topCenter, topRing + c, topRing + next);
  }

  const skullGeo = new THREE.BufferGeometry();
  skullGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  skullGeo.setIndex(indices);
  parts.push(finalizeFacetedGeometry(skullGeo));

  // Stylized beveled Low Poly ears tucked cleanly to temple width
  const earX = 0.194 * shapeProfile.cheekRx;
  for (const side of [-1, 1] as const) {
    const ear = createBeveledBoxGeometry(
      0.036,
      0.082,
      0.048,
      0.011,
      0.9,
      0.86,
      0.76,
      0.8
    );
    ear.rotateZ(side * 0.1);
    ear.rotateY(side * -0.26);
    ear.translate(side * earX, -0.004, -0.01);
    parts.push(ear);
  }

  return applySubtleFacetShading(mergeStaticGeometries(parts), 0.014);
}

export function buildFacetedInnerEarsGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1] as const) {
    const concha = createBeveledBoxGeometry(0.014, 0.044, 0.022, 0.004);
    concha.rotateZ(side * 0.1);
    concha.rotateY(side * -0.26);
    concha.translate(side * 0.202, -0.006, 0.004);
    parts.push(concha);
  }
  return mergeStaticGeometries(parts);
}

/**
 * Builds a clean single-piece sculpted Low Poly nose (References 7 & 8):
 * crisp integrated bridge between the eyes tapering cleanly to a soft triangular tip.
 */
export function buildPrismaticNoseGeometry(): THREE.BufferGeometry {
  const nose = createBeveledBoxGeometry(
    0.042,
    0.068,
    0.042,
    0.009,
    0.54,
    0.48,
    1.04,
    1.08
  );
  nose.rotateX(0.18);
  nose.translate(0, -0.018, 0.186);
  return nose;
}

/**
 * Builds a sleek, visible beveled Low Poly neck deeply anchored into both the torso and skull base
 * so head pitch/tilt never exposes a neck gap while matching stylized 5-head proportions.
 */
export function buildFacetedNeckGeometry(): THREE.BufferGeometry {
  const neck = createBeveledPrismGeometry(0.056, 0.068, 0.22, 8, 0.01, 1.02, 0.96);
  neck.translate(0, 0.1, 0);
  return neck;
}

/**
 * Builds a clean, watertight Low Poly mitten-sculpted hand (1 single draw call per hand,
 * matching References 8 & 9):
 * - smooth lofted palm anchored inside the wrist cuff
 * - unified sculpted 4-finger wedge with natural gentle curl and index-to-pinky slope
 * - single continuous lofted thumb fused solidly into the anterior-inner palm (zero floating blocks)
 */
export function buildFacetedHandGeometry(side: -1 | 1): THREE.BufferGeometry {
  const inner = -side;
  const parts: THREE.BufferGeometry[] = [];

  // 1) Smooth continuous palm loft from wrist to knuckle line
  parts.push(
    createFacetedLimbLoftGeometry([
      { y: -0.088, rx: 0.023, rz: 0.043, zOffset: 0.002 },
      { y: -0.06, rx: 0.026, rz: 0.046, zOffset: 0.002 },
      { y: -0.024, rx: 0.027, rz: 0.041, zOffset: 0.001 },
      { y: 0.018, rx: 0.027, rz: 0.034, zOffset: 0 },
    ])
  );

  // 2) Unified sculpted 4-finger mitten block (clean planar Low Poly silhouette, gentle inward curl)
  const fingersGeo = createFacetedLimbLoftGeometry([
    { y: -0.146, rx: 0.012, rz: 0.028, zOffset: 0.006 },
    { y: -0.126, rx: 0.017, rz: 0.036, zOffset: 0.005 },
    { y: -0.104, rx: 0.021, rz: 0.041, zOffset: 0.003 },
    { y: -0.078, rx: 0.023, rz: 0.043, zOffset: 0.002 },
  ]);
  fingersGeo.rotateZ(inner * -0.18);
  fingersGeo.translate(inner * 0.005, 0, 0);
  parts.push(fingersGeo);

  // 3) Single continuous sculpted thumb fused deeply into the anterior-inner palm
  const thumbGeo = createFacetedLimbLoftGeometry([
    { y: -0.056, rx: 0.011, rz: 0.012 },
    { y: -0.036, rx: 0.014, rz: 0.015 },
    { y: -0.014, rx: 0.017, rz: 0.019 },
    { y: 0.006, rx: 0.02, rz: 0.022 },
  ]);
  thumbGeo.rotateX(-0.42);
  thumbGeo.rotateZ(inner * -0.26);
  thumbGeo.translate(inner * 0.012, -0.044, 0.036);
  parts.push(thumbGeo);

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
 * Builds a smooth, contoured 12-column faceted skull cap hugging the sculpted cranium,
 * sloping organically above the brow and ears down to the nape (zero boxy temple steps).
 */
export function buildFacetedHairCapGeometry(): THREE.BufferGeometry {
  const cols = 12;
  const angles: number[] = [];
  for (let c = 0; c < cols; c += 1) {
    angles.push(((c + 0.5) / cols) * Math.PI * 2);
  }

  // Matches buildFacetedHeadGeometry's 12-column symmetry with snug +0.016..0.022 offset
  // Front columns (cosA > 0.35) sit high on the forehead; side temples dip softly; back covers down to nape.
  const tiers: readonly {
    readonly yFront: number;
    readonly ySide: number;
    readonly yBack: number;
    readonly rx: number;
    readonly rzFront: number;
    readonly rzBack: number;
  }[] = [
    {
      yFront: 0.128,
      ySide: 0.068,
      yBack: -0.095,
      rx: 0.214,
      rzFront: 0.204,
      rzBack: 0.206,
    },
    {
      yFront: 0.158,
      ySide: 0.122,
      yBack: 0.015,
      rx: 0.222,
      rzFront: 0.212,
      rzBack: 0.224,
    },
    {
      yFront: 0.194,
      ySide: 0.178,
      yBack: 0.125,
      rx: 0.216,
      rzFront: 0.206,
      rzBack: 0.222,
    },
    {
      yFront: 0.232,
      ySide: 0.226,
      yBack: 0.214,
      rx: 0.184,
      rzFront: 0.178,
      rzBack: 0.194,
    },
    {
      yFront: 0.258,
      ySide: 0.256,
      yBack: 0.252,
      rx: 0.126,
      rzFront: 0.124,
      rzBack: 0.132,
    },
  ];

  const positions: number[] = [];
  const indices: number[] = [];

  for (const tier of tiers) {
    for (let c = 0; c < cols; c += 1) {
      const a = angles[c];
      const sinA = Math.sin(a);
      const cosA = Math.cos(a);
      const x = sinA * tier.rx;
      const z = cosA * (cosA >= 0 ? tier.rzFront : tier.rzBack);

      let y: number;
      if (cosA >= 0) {
        // Blend smoothly from side temple height to forehead hairline height
        const f = Math.pow(cosA, 0.8);
        y = tier.ySide + (tier.yFront - tier.ySide) * f;
      } else {
        // Blend smoothly from side temple height down to nape height
        const b = Math.pow(-cosA, 0.75);
        y = tier.ySide + (tier.yBack - tier.ySide) * b;
      }
      positions.push(x, y, z);
    }
  }

  for (let t = 0; t < tiers.length - 1; t += 1) {
    const r0 = t * cols;
    const r1 = (t + 1) * cols;
    for (let c = 0; c < cols; c += 1) {
      const next = (c + 1) % cols;
      const a = r0 + c;
      const b = r0 + next;
      const cIdx = r1 + next;
      const d = r1 + c;
      indices.push(a, b, cIdx, a, cIdx, d);
    }
  }

  // Bottom rim closure (tucked subtly inward inside skull so zero open underside gap)
  const botCenter = positions.length / 3;
  positions.push(0, 0.04, -0.02);
  for (let c = 0; c < cols; c += 1) {
    const next = (c + 1) % cols;
    indices.push(botCenter, next, c);
  }

  // Top crown cap
  const topCenter = positions.length / 3;
  positions.push(0, 0.266, -0.008);
  const topRing = (tiers.length - 1) * cols;
  for (let c = 0; c < cols; c += 1) {
    const next = (c + 1) % cols;
    indices.push(topCenter, topRing + c, topRing + next);
  }

  const capGeo = new THREE.BufferGeometry();
  capGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  capGeo.setIndex(indices);
  return finalizeFacetedGeometry(capGeo);
}

/**
 * Builds 14 distinct sculpted faceted hairstyles (`flatShading: true`) anchored seamlessly
 * to the contoured skull cap with readable silhouettes from front, 3/4, and back.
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
  const accentBandMat = makeMat('#3a827a', finish.roughness, 0.04, true);

  // 1) Contoured faceted skull cap (no boxy temple steps)
  const cap = new THREE.Mesh(buildFacetedHairCapGeometry(), hairMat);
  cap.castShadow = true;
  cap.receiveShadow = true;
  group.add(cap);

  // 2) Soft beveled sideburns tucked smoothly in front of ears (skipped on cropped-fade)
  if (hairstyle !== 'cropped-fade') {
    for (const side of [-1, 1] as const) {
      const burn = new THREE.Mesh(
        createBeveledBoxGeometry(0.028, 0.078, 0.038, 0.008, 1.0, 1.0, 0.68, 0.76),
        hairShadeMat
      );
      burn.position.set(side * 0.184, 0.036, 0.046);
      burn.rotation.set(0.06, side * 0.16, side * 0.04);
      burn.castShadow = true;
      group.add(burn);
    }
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
    // Organic sculpted crown pad giving cohesive volume before individual swept locks
    const crownVolume = new THREE.Mesh(
      createBeveledBoxGeometry(0.35, 0.105, 0.34, 0.036, 0.86, 0.86, 1.04, 1.02),
      hairMat
    );
    crownVolume.position.set(0, 0.236, -0.014);
    crownVolume.castShadow = true;
    group.add(crownVolume);

    // Soft asymmetrical swept fringe tucked cleanly above brow & headband line (zero headband clipping)
    addWedge(0.118, 0.066, 0.125, -0.048, 0.218, 0.126, 1.66, -0.14, 0.44, -0.016, 0.01);
    addWedge(0.122, 0.068, 0.132, 0.046, 0.222, 0.128, 1.56, 0.1, 0.32, -0.014, 0.012);
    addWedge(
      0.096,
      0.058,
      0.112,
      0.124,
      0.204,
      0.106,
      1.72,
      0.26,
      -0.44,
      0.012,
      0.008,
      true
    );
    addWedge(
      0.094,
      0.058,
      0.11,
      -0.126,
      0.202,
      0.104,
      1.74,
      -0.24,
      0.48,
      -0.012,
      0.008,
      true
    );

    // Energetic yet organic windswept crown locks (shortened, fuller, soft beveled tips)
    addWedge(
      0.136,
      0.098,
      0.158,
      -0.056,
      0.224,
      0.026,
      -0.56,
      -0.14,
      0.3,
      -0.022,
      -0.028
    );
    addWedge(0.144, 0.102, 0.172, 0.042, 0.228, 0.014, -0.62, 0.12, -0.24, 0.022, -0.032);
    addWedge(
      0.122,
      0.088,
      0.142,
      -0.136,
      0.194,
      -0.024,
      -0.48,
      -0.22,
      0.58,
      -0.018,
      -0.022,
      true
    );
    addWedge(
      0.122,
      0.088,
      0.142,
      0.136,
      0.194,
      -0.024,
      -0.48,
      0.22,
      -0.58,
      0.018,
      -0.022,
      true
    );

    // Layered back crown & soft tapered nape locks hugging the skull cleanly
    addWedge(0.148, 0.096, 0.152, 0, 0.204, -0.106, -1.24, 0, 0, 0, -0.026);
    addWedge(
      0.122,
      0.084,
      0.142,
      -0.108,
      0.144,
      -0.146,
      -1.36,
      -0.28,
      0.34,
      0,
      -0.02,
      true
    );
    addWedge(
      0.122,
      0.084,
      0.142,
      0.108,
      0.144,
      -0.146,
      -1.36,
      0.28,
      -0.34,
      0,
      -0.02,
      true
    );
    addWedge(
      0.096,
      0.062,
      0.118,
      -0.088,
      -0.016,
      -0.184,
      2.88,
      0,
      -0.14,
      0,
      -0.012,
      true
    );
    addWedge(0.116, 0.068, 0.13, 0, -0.02, -0.194, 2.92, 0, 0, 0, -0.014, true);
    addWedge(0.096, 0.062, 0.118, 0.088, -0.016, -0.184, 2.88, 0, 0.14, 0, -0.012, true);
  } else if (hairstyle === 'short-curly') {
    const curls: readonly [number, number, number, number][] = [
      [0, 0.232, 0.036, 0.098],
      [-0.106, 0.214, 0.062, 0.088],
      [0.106, 0.214, 0.062, 0.088],
      [-0.052, 0.196, 0.132, 0.068],
      [0.052, 0.196, 0.132, 0.068],
      [-0.178, 0.146, 0.02, 0.082],
      [0.178, 0.146, 0.02, 0.082],
      [-0.176, 0.15, -0.098, 0.084],
      [0.176, 0.15, -0.098, 0.084],
      [0, 0.226, -0.102, 0.098],
      [-0.104, 0.108, -0.188, 0.084],
      [0.104, 0.108, -0.188, 0.084],
      [0, 0.022, -0.204, 0.08],
      [-0.118, -0.028, -0.168, 0.064],
      [0.118, -0.028, -0.168, 0.064],
    ];
    curls.forEach(([x, y, z, r], idx) => {
      const puff = new THREE.Mesh(
        new THREE.IcosahedronGeometry(r, 1),
        idx % 2 === 0 ? hairMat : hairShadeMat
      );
      puff.scale.set(1.06, 0.88, 1.02);
      puff.position.set(x, y, z);
      puff.rotation.set(idx * 0.35, idx * 0.55, 0);
      puff.castShadow = true;
      group.add(puff);
    });
  } else if (hairstyle === 'wavy-shoulder') {
    for (const side of [-1, 1] as const) {
      addWedge(
        0.105,
        0.07,
        0.168,
        side * 0.032,
        0.196,
        0.142,
        2.1,
        side * -0.16,
        side * -0.74,
        side * 0.02,
        0.01
      );
      // Cheek-framing front wave locks
      addWedge(
        0.098,
        0.082,
        0.33,
        side * 0.208,
        0.09,
        0.025,
        Math.PI - 0.05,
        0,
        side * -0.11,
        side * 0.022,
        0.008,
        true
      );
      // Back-side layered shoulder flow
      addWedge(
        0.132,
        0.1,
        0.38,
        side * 0.145,
        0.068,
        -0.14,
        Math.PI + 0.14,
        0,
        side * -0.08,
        side * 0.012,
        -0.028
      );
    }
    addWedge(0.175, 0.11, 0.41, 0, 0.075, -0.182, Math.PI + 0.18, 0, 0, 0, -0.032, true);
    const backVolume = new THREE.Mesh(
      createBeveledBoxGeometry(0.37, 0.15, 0.135, 0.028, 0.94, 0.9, 1.06, 1.04),
      hairMat
    );
    backVolume.position.set(0, 0.055, -0.184);
    backVolume.castShadow = true;
    group.add(backVolume);
  } else if (hairstyle === 'braided-crown') {
    // Smooth interlocking beveled plait halo wrapping organically around the crown (zero thorny spikes)
    const segments = 16;
    for (let i = 0; i < segments; i += 1) {
      const theta = (i / segments) * Math.PI * 2;
      const link = new THREE.Mesh(
        createBeveledBoxGeometry(0.076, 0.048, 0.056, 0.015, 0.94, 0.94, 0.94, 0.94),
        i % 2 === 0 ? hairMat : hairShadeMat
      );
      link.position.set(
        Math.cos(theta) * 0.208,
        0.194 + (i % 2 === 0 ? 0.004 : -0.004),
        Math.sin(theta) * 0.198 - 0.008
      );
      // Align tangentially along the elliptical halo with subtle alternating weave tilt
      link.rotation.set(
        i % 2 === 0 ? 0.2 : -0.2,
        -theta + Math.PI * 0.5,
        i % 2 === 0 ? 0.14 : -0.14
      );
      link.castShadow = true;
      group.add(link);
    }
    // Gentle curved temple-framing strands tucked softly along the sides (no pointed forehead fangs)
    for (const side of [-1, 1] as const) {
      const strand = new THREE.Mesh(
        createBeveledBoxGeometry(0.046, 0.074, 0.042, 0.013, 0.96, 0.94, 0.72, 0.78),
        hairShadeMat
      );
      strand.position.set(side * 0.146, 0.142, 0.132);
      strand.rotation.set(0.14, side * 0.42, side * 0.26);
      strand.castShadow = true;
      group.add(strand);
    }
    ponytailGroup = new THREE.Group();
    ponytailGroup.position.set(0, 0.032, -0.214);
    for (let j = 0; j < 5; j += 1) {
      const link = new THREE.Mesh(
        createBeveledBoxGeometry(0.104 - j * 0.01, 0.088, 0.09 - j * 0.008, 0.022),
        j % 2 === 0 ? hairMat : hairShadeMat
      );
      link.position.set(0, -j * 0.072, -j * 0.01);
      link.rotation.y = j % 2 === 0 ? 0.18 : -0.18;
      link.castShadow = true;
      ponytailGroup.add(link);
    }
    const tie = new THREE.Mesh(
      createBeveledPrismGeometry(0.042, 0.042, 0.03, 6, 0.007),
      ribbonMat
    );
    tie.position.set(0, -0.332, -0.044);
    ponytailGroup.add(tie);
    addWedge(
      0.072,
      0.056,
      0.092,
      0,
      -0.348,
      -0.046,
      Math.PI + 0.1,
      0,
      0,
      0,
      -0.008,
      false,
      ponytailGroup
    );
    group.add(ponytailGroup);
  } else if (hairstyle === 'cropped-fade') {
    const topCrop = new THREE.Mesh(
      createBeveledBoxGeometry(0.365, 0.11, 0.345, 0.034, 0.9, 0.9, 1.02, 1.02),
      hairMat
    );
    topCrop.position.set(0, 0.228, -0.004);
    topCrop.castShadow = true;
    group.add(topCrop);

    // Subtle textured forward-angled crop tufts (blunted beveled ridges)
    for (const x of [-0.088, 0, 0.088]) {
      addWedge(
        0.096,
        0.064,
        0.096,
        x,
        0.242,
        0.064,
        1.32,
        0,
        x * -0.32,
        0,
        0.01,
        x === 0
      );
    }
    const frontLine = new THREE.Mesh(
      createBeveledBoxGeometry(0.285, 0.044, 0.082, 0.014),
      hairShadeMat
    );
    frontLine.position.set(0, 0.194, 0.154);
    group.add(frontLine);
  } else if (hairstyle === 'high-ponytail') {
    // Sleek swept-back crown crest + side wisps
    addWedge(0.115, 0.068, 0.15, -0.045, 0.212, 0.132, -0.82, 0.14, 0.18, 0, -0.02);
    addWedge(
      0.115,
      0.068,
      0.15,
      0.045,
      0.212,
      0.132,
      -0.82,
      -0.14,
      -0.18,
      0,
      -0.02,
      true
    );
    for (const side of [-1, 1] as const) {
      addWedge(
        0.056,
        0.04,
        0.135,
        side * 0.145,
        0.152,
        0.132,
        2.5,
        side * -0.18,
        side * -0.16,
        side * 0.008,
        0.005,
        true
      );
    }

    const band = new THREE.Mesh(
      createBeveledPrismGeometry(0.066, 0.066, 0.038, 8, 0.008),
      ribbonMat
    );
    band.position.set(0, 0.205, -0.202);
    band.rotation.x = Math.PI / 2 - 0.56;
    group.add(band);

    ponytailGroup = new THREE.Group();
    ponytailGroup.position.set(0, 0.205, -0.212);
    addWedge(
      0.15,
      0.132,
      0.27,
      0,
      0.008,
      -0.02,
      -2.42,
      0,
      0,
      0,
      -0.045,
      false,
      ponytailGroup
    );
    addWedge(
      0.125,
      0.108,
      0.275,
      0,
      -0.165,
      -0.115,
      -2.84,
      0,
      0,
      0,
      -0.035,
      true,
      ponytailGroup
    );
    addWedge(
      0.088,
      0.075,
      0.18,
      -0.045,
      -0.12,
      -0.088,
      -2.7,
      0.18,
      0.14,
      -0.015,
      -0.02,
      false,
      ponytailGroup
    );
    addWedge(
      0.088,
      0.075,
      0.18,
      0.045,
      -0.12,
      -0.088,
      -2.7,
      -0.18,
      -0.14,
      0.015,
      -0.02,
      false,
      ponytailGroup
    );
    group.add(ponytailGroup);
  } else if (hairstyle === 'side-part-bob') {
    for (const side of [-1, 1] as const) {
      const curtain = new THREE.Mesh(
        createBeveledBoxGeometry(0.095, 0.265, 0.155, 0.024, 0.88, 0.9, 1.06, 1.02),
        side === 1 ? hairMat : hairShadeMat
      );
      curtain.position.set(side * 0.206, 0.022, -0.008);
      curtain.rotation.z = side * -0.07;
      curtain.castShadow = true;
      group.add(curtain);
    }
    const backBob = new THREE.Mesh(
      createBeveledBoxGeometry(0.42, 0.265, 0.17, 0.032, 0.92, 0.9, 1.05, 1.04),
      hairShadeMat
    );
    backBob.position.set(0, 0.02, -0.148);
    backBob.castShadow = true;
    group.add(backBob);

    // Layered asymmetrical side-swept fringe
    addWedge(0.14, 0.068, 0.185, 0.055, 0.202, 0.138, 1.92, -0.22, -0.68, -0.024, 0.014);
    addWedge(
      0.105,
      0.06,
      0.145,
      -0.095,
      0.186,
      0.132,
      2.02,
      0.2,
      0.42,
      0.015,
      0.01,
      true
    );
  } else if (hairstyle === 'twin-buns') {
    for (const side of [-1, 1] as const) {
      addWedge(
        0.098,
        0.06,
        0.138,
        side * 0.065,
        0.198,
        0.142,
        2.06,
        side * -0.16,
        side * -0.58,
        side * 0.014,
        0.01
      );
      // Small playful ear-framing wisps
      addWedge(
        0.048,
        0.038,
        0.145,
        side * 0.172,
        0.108,
        0.075,
        Math.PI - 0.12,
        0,
        side * -0.1,
        side * 0.006,
        0,
        true
      );
      const bun = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.108, 0),
        side === -1 ? hairMat : hairShadeMat
      );
      bun.position.set(side * 0.224, 0.232, -0.054);
      bun.castShadow = true;
      group.add(bun);

      const tie = new THREE.Mesh(
        createBeveledPrismGeometry(0.076, 0.076, 0.032, 8, 0.008),
        ribbonMat
      );
      tie.position.set(side * 0.194, 0.206, -0.046);
      tie.rotation.set(0.4, side * 0.7, side * 0.5);
      group.add(tie);
    }
  } else if (hairstyle === 'layered-wolf') {
    // Organic wolf-cut: soft layered fringe + hugging cheek layers + feathered nape
    addWedge(0.094, 0.058, 0.128, -0.078, 0.208, 0.132, 1.98, -0.1, 0.24, -0.01, 0.008);
    addWedge(
      0.092,
      0.056,
      0.124,
      0.005,
      0.212,
      0.136,
      1.92,
      0.05,
      -0.14,
      0.008,
      0.01,
      true
    );
    addWedge(0.094, 0.058, 0.128, 0.086, 0.206, 0.13, 2.0, 0.12, -0.3, 0.012, 0.008);

    // Soft layered top volume hugging crown curve
    addWedge(0.132, 0.088, 0.146, -0.062, 0.23, 0.016, -0.62, -0.18, 0.34, -0.018, -0.02);
    addWedge(
      0.132,
      0.088,
      0.146,
      0.062,
      0.23,
      0.016,
      -0.62,
      0.18,
      -0.34,
      0.018,
      -0.02,
      true
    );

    for (const side of [-1, 1] as const) {
      // Mid-cheek softly curved wolf layers
      addWedge(
        0.096,
        0.072,
        0.2,
        side * 0.194,
        0.106,
        0.032,
        Math.PI - 0.12,
        side * 0.14,
        side * -0.2,
        side * 0.02,
        0.006,
        true
      );
      addWedge(
        0.108,
        0.078,
        0.275,
        side * 0.166,
        0.052,
        -0.096,
        Math.PI + 0.06,
        0,
        side * -0.18,
        side * 0.024,
        -0.014
      );
    }
    // Soft feathered nape tails
    addWedge(
      0.142,
      0.086,
      0.295,
      0,
      0.034,
      -0.192,
      Math.PI + 0.18,
      0,
      0,
      0,
      -0.024,
      true
    );
    addWedge(
      0.114,
      0.074,
      0.26,
      -0.102,
      0.026,
      -0.178,
      Math.PI + 0.16,
      -0.14,
      0.16,
      -0.014,
      -0.02
    );
    addWedge(
      0.114,
      0.074,
      0.26,
      0.102,
      0.026,
      -0.178,
      Math.PI + 0.16,
      0.14,
      -0.16,
      0.014,
      -0.02
    );
  } else if (hairstyle === 'twin-braids') {
    // Neat parted bangs + twin braided tails swaying behind the ears
    for (const side of [-1, 1] as const) {
      addWedge(
        0.102,
        0.062,
        0.148,
        side * 0.055,
        0.202,
        0.144,
        2.05,
        side * -0.18,
        side * -0.62,
        side * 0.016,
        0.01
      );
    }
    ponytailGroup = new THREE.Group();
    ponytailGroup.position.set(0, 0.055, -0.105);
    for (const side of [-1, 1] as const) {
      const topTie = new THREE.Mesh(
        createBeveledPrismGeometry(0.046, 0.046, 0.026, 6, 0.006),
        ribbonMat
      );
      topTie.position.set(side * 0.172, -0.008, -0.03);
      ponytailGroup.add(topTie);

      for (let j = 0; j < 4; j += 1) {
        const link = new THREE.Mesh(
          createBeveledBoxGeometry(0.072 - j * 0.006, 0.074, 0.068 - j * 0.005, 0.016),
          (j + (side > 0 ? 1 : 0)) % 2 === 0 ? hairMat : hairShadeMat
        );
        link.position.set(
          side * (0.174 + j * 0.005),
          -0.052 - j * 0.066,
          -0.028 - j * 0.008
        );
        link.rotation.y = j % 2 === 0 ? 0.22 : -0.22;
        link.castShadow = true;
        ponytailGroup.add(link);
      }

      const endTie = new THREE.Mesh(
        createBeveledPrismGeometry(0.034, 0.034, 0.022, 6, 0.006),
        accentBandMat
      );
      endTie.position.set(side * 0.19, -0.298, -0.056);
      ponytailGroup.add(endTie);

      addWedge(
        0.054,
        0.044,
        0.088,
        side * 0.192,
        -0.312,
        -0.058,
        Math.PI + 0.08,
        0,
        side * -0.08,
        0,
        -0.01,
        false,
        ponytailGroup
      );
    }
    group.add(ponytailGroup);
  } else if (hairstyle === 'curtain-bangs') {
    // Expressive 60/40 parted curtain fringes framing brow & temples + fluffy layered crown
    addWedge(0.118, 0.072, 0.185, -0.032, 0.212, 0.144, 2.08, -0.22, 0.68, -0.024, 0.016);
    addWedge(
      0.112,
      0.07,
      0.175,
      0.058,
      0.21,
      0.142,
      2.04,
      0.22,
      -0.64,
      0.024,
      0.016,
      true
    );
    addWedge(
      0.085,
      0.058,
      0.155,
      -0.142,
      0.152,
      0.112,
      2.48,
      -0.18,
      0.28,
      -0.016,
      0.01,
      true
    );
    addWedge(0.085, 0.058, 0.155, 0.146, 0.152, 0.112, 2.48, 0.18, -0.28, 0.016, 0.01);

    // Soft parted top volume
    for (const side of [-1, 1] as const) {
      const loft = new THREE.Mesh(
        createBeveledBoxGeometry(0.175, 0.088, 0.295, 0.028, 0.88, 0.9, 1.04, 1.02),
        side === -1 ? hairMat : hairShadeMat
      );
      loft.position.set(side * 0.082, 0.236, -0.015);
      loft.rotation.z = side * -0.14;
      loft.castShadow = true;
      group.add(loft);
    }
    // Clean tapered layered back
    addWedge(0.14, 0.082, 0.19, 0, 0.04, -0.195, Math.PI + 0.14, 0, 0, 0, -0.02, true);
    addWedge(
      0.105,
      0.072,
      0.175,
      -0.11,
      0.045,
      -0.178,
      Math.PI + 0.12,
      0,
      0.14,
      0,
      -0.018
    );
    addWedge(
      0.105,
      0.072,
      0.175,
      0.11,
      0.045,
      -0.178,
      Math.PI + 0.12,
      0,
      -0.14,
      0,
      -0.018
    );
  } else if (hairstyle === 'explorer-locs') {
    // Rich bundled faceted locs arrayed around crown, sides & back with golden bead cuffs
    const locAngles = [
      -2.75,
      -2.35,
      -1.95,
      -1.55,
      -1.18,
      1.18,
      1.55,
      1.95,
      2.35,
      2.75,
      Math.PI,
    ];
    locAngles.forEach((theta, idx) => {
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const isFrontSide = Math.abs(theta) < 1.4;
      const len = isFrontSide ? 0.27 : 0.34;
      const loc = new THREE.Mesh(
        createBeveledPrismGeometry(0.042, 0.036, len, 6, 0.01),
        idx % 2 === 0 ? hairMat : hairShadeMat
      );
      loc.position.set(sinT * 0.202, 0.165 - len * 0.44, cosT * 0.192 - 0.014);
      loc.rotation.z = -sinT * 0.14;
      loc.rotation.x = cosT * -0.16;
      loc.castShadow = true;
      group.add(loc);

      if (idx === 4 || idx === 5) {
        const cuff = new THREE.Mesh(
          createBeveledPrismGeometry(0.048, 0.048, 0.032, 6, 0.006),
          ribbonMat
        );
        cuff.position.set(sinT * 0.214, -0.015, cosT * 0.198 - 0.014);
        cuff.rotation.z = -sinT * 0.14;
        group.add(cuff);
      }
    });
    // Swept top crown locs folded softly back over the forehead
    for (const x of [-0.095, -0.03, 0.035, 0.098]) {
      const topLoc = new THREE.Mesh(
        createBeveledPrismGeometry(0.04, 0.038, 0.24, 6, 0.01),
        x < 0 ? hairMat : hairShadeMat
      );
      topLoc.position.set(x, 0.252, 0.025);
      topLoc.rotation.x = Math.PI / 2 - 0.18;
      topLoc.rotation.z = x * -0.5;
      topLoc.castShadow = true;
      group.add(topLoc);
    }
  } else if (hairstyle === 'half-up-braid') {
    // Loose shoulder hair framing sides + gathered half-up top knot with swinging cascade
    for (const side of [-1, 1] as const) {
      addWedge(
        0.09,
        0.06,
        0.148,
        side * 0.055,
        0.198,
        0.142,
        2.02,
        side * -0.16,
        side * -0.58,
        side * 0.014,
        0.01
      );
      addWedge(
        0.095,
        0.078,
        0.31,
        side * 0.202,
        0.072,
        -0.01,
        Math.PI - 0.04,
        0,
        side * -0.1,
        side * 0.018,
        0,
        true
      );
    }
    const lowerBack = new THREE.Mesh(
      createBeveledBoxGeometry(0.39, 0.24, 0.145, 0.028, 0.94, 0.9, 1.06, 1.04),
      hairShadeMat
    );
    lowerBack.position.set(0, 0.008, -0.162);
    lowerBack.castShadow = true;
    group.add(lowerBack);

    // Gathered upper crown bun & brass clasp
    const topBun = new THREE.Mesh(new THREE.DodecahedronGeometry(0.092, 0), hairMat);
    topBun.position.set(0, 0.258, -0.118);
    topBun.castShadow = true;
    group.add(topBun);

    const clasp = new THREE.Mesh(
      createBeveledPrismGeometry(0.064, 0.064, 0.032, 8, 0.008),
      ribbonMat
    );
    clasp.position.set(0, 0.226, -0.132);
    clasp.rotation.x = 0.45;
    group.add(clasp);

    ponytailGroup = new THREE.Group();
    ponytailGroup.position.set(0, 0.215, -0.195);
    addWedge(
      0.125,
      0.096,
      0.34,
      0,
      -0.02,
      -0.025,
      -2.74,
      0,
      0,
      0,
      -0.032,
      false,
      ponytailGroup
    );
    addWedge(
      0.092,
      0.072,
      0.24,
      0,
      -0.17,
      -0.088,
      -2.96,
      0,
      0,
      0,
      -0.02,
      true,
      ponytailGroup
    );
    group.add(ponytailGroup);
  } else if (hairstyle === 'sculpted-pompadour') {
    // Layered swept-back pompadour with crisp sculpted ridges (References 1, 3, 5)
    addWedge(0.148, 0.088, 0.21, -0.024, 0.244, 0.102, 0.16, -0.32, -0.14, 0.024, 0.014);
    addWedge(
      0.132,
      0.082,
      0.195,
      0.048,
      0.242,
      0.088,
      -0.18,
      -0.34,
      0.12,
      0.022,
      0.012,
      true
    );
    addWedge(0.142, 0.094, 0.225, -0.064, 0.248, -0.018, 0.08, -0.26, -0.18, 0.02, -0.01);
    addWedge(
      0.134,
      0.092,
      0.22,
      0.036,
      0.248,
      -0.032,
      -0.1,
      -0.26,
      0.14,
      0.02,
      -0.012,
      true
    );
    addWedge(0.118, 0.078, 0.182, -0.126, 0.21, 0.044, 0.62, -0.24, -0.38, 0.018, 0.008);
    addWedge(
      0.118,
      0.078,
      0.182,
      0.126,
      0.21,
      0.044,
      -0.62,
      -0.24,
      0.38,
      0.018,
      0.008,
      true
    );
    addWedge(0.092, 0.068, 0.148, -0.166, 0.124, 0.014, 1.48, -0.28, -0.2, 0.012, 0);
    addWedge(0.092, 0.068, 0.148, 0.166, 0.124, 0.014, -1.48, -0.28, 0.2, 0.012, 0, true);
    addWedge(
      0.144,
      0.082,
      0.165,
      0,
      0.142,
      -0.168,
      Math.PI,
      -0.38,
      0,
      0.016,
      -0.014,
      true
    );
    addWedge(0.128, 0.074, 0.142, 0, 0.048, -0.172, Math.PI, -0.28, 0, 0.012, -0.01);
  } else if (hairstyle === 'messy-curly-bun') {
    // High voluminous sculpted curly bun + face-framing wavy locks (Reference 2)
    addWedge(0.146, 0.082, 0.19, -0.064, 0.216, 0.082, 0.84, -0.22, -0.44, 0.022, 0.01);
    addWedge(
      0.146,
      0.082,
      0.19,
      0.064,
      0.216,
      0.082,
      -0.84,
      -0.22,
      0.44,
      0.022,
      0.01,
      true
    );
    addWedge(0.124, 0.076, 0.178, -0.158, 0.118, 0.036, 1.38, -0.16, -0.32, 0.018, 0.006);
    addWedge(
      0.124,
      0.076,
      0.178,
      0.158,
      0.118,
      0.036,
      -1.38,
      -0.16,
      0.32,
      0.018,
      0.006,
      true
    );
    // Soft curly face-framing tendrils beside cheeks
    for (const side of [-1, 1] as const) {
      addWedge(
        0.052,
        0.044,
        0.145,
        side * 0.178,
        0.016,
        0.062,
        side * 0.38,
        0.88,
        side * 0.16,
        0.014,
        0.012,
        side === 1
      );
      addWedge(
        0.046,
        0.038,
        0.132,
        side * 0.172,
        -0.092,
        0.056,
        side * 0.22,
        1.18,
        side * -0.14,
        0.012,
        0.008
      );
    }
    // Layered high bun crown on top-back of head
    const bunClusters: readonly [number, number, number, number, boolean][] = [
      [0, 0.308, -0.054, 0.118, false],
      [-0.068, 0.288, -0.062, 0.086, true],
      [0.068, 0.288, -0.062, 0.086, false],
      [0, 0.354, -0.044, 0.084, true],
      [0, 0.278, -0.116, 0.082, false],
    ];
    for (const [bx, by, bz, br, useShade] of bunClusters) {
      const puff = new THREE.Mesh(
        new THREE.IcosahedronGeometry(br, 1),
        useShade ? hairShadeMat : hairMat
      );
      puff.scale.set(1.06, 0.88, 1.02);
      puff.position.set(bx, by, bz);
      puff.castShadow = true;
      group.add(puff);
    }
  } else if (hairstyle === 'wavy-low-bun') {
    // Sweeping asymmetric side-parted waves + elegant low nape chignon (References 4, 6)
    addWedge(0.162, 0.088, 0.21, -0.048, 0.228, 0.094, 0.94, -0.24, -0.52, 0.028, 0.012);
    addWedge(
      0.142,
      0.082,
      0.195,
      0.068,
      0.214,
      0.082,
      -1.04,
      -0.22,
      0.46,
      0.024,
      0.01,
      true
    );
    addWedge(0.136, 0.084, 0.205, -0.168, 0.126, 0.026, 1.44, -0.12, -0.34, 0.022, 0.006);
    addWedge(
      0.128,
      0.08,
      0.195,
      0.168,
      0.118,
      0.024,
      -1.44,
      -0.12,
      0.34,
      0.02,
      0.006,
      true
    );
    // Graceful framing tendrils
    for (const side of [-1, 1] as const) {
      addWedge(
        0.054,
        0.042,
        0.14,
        side * 0.176,
        -0.036,
        0.058,
        side * 0.32,
        1.06,
        side * -0.12,
        0.014,
        0.01,
        side === -1
      );
    }
    // Low nape bun (animated slightly with ponytailGroup)
    ponytailGroup = new THREE.Group();
    ponytailGroup.name = 'HairPonytailPivot';
    ponytailGroup.position.set(0, -0.064, -0.192);
    const lowBunCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.104, 1), hairMat);
    lowBunCore.scale.set(1.22, 0.92, 0.96);
    lowBunCore.castShadow = true;
    ponytailGroup.add(lowBunCore);
    for (const side of [-1, 1] as const) {
      const bunSwirl = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.068, 1),
        hairShadeMat
      );
      bunSwirl.position.set(side * 0.072, -0.01, -0.012);
      ponytailGroup.add(bunSwirl);
    }
    group.add(ponytailGroup);
  } else {
    // windswept-waves: smooth flowing side-swept waves catching an archipelago breeze
    addWedge(0.136, 0.078, 0.165, -0.056, 0.222, 0.114, 1.66, -0.24, -0.82, 0.028, 0.012);
    addWedge(
      0.124,
      0.074,
      0.158,
      0.038,
      0.23,
      0.098,
      1.48,
      -0.28,
      -0.88,
      0.032,
      0.01,
      true
    );
    addWedge(
      0.142,
      0.092,
      0.185,
      -0.076,
      0.236,
      -0.018,
      -0.46,
      -0.34,
      -0.82,
      0.032,
      -0.018
    );
    addWedge(
      0.138,
      0.09,
      0.192,
      0.056,
      0.214,
      -0.058,
      -0.64,
      -0.38,
      -0.94,
      0.036,
      -0.022,
      true
    );
    addWedge(
      0.124,
      0.084,
      0.205,
      0.168,
      0.136,
      -0.042,
      -1.42,
      -0.2,
      -1.14,
      0.028,
      -0.018
    );
    addWedge(
      0.13,
      0.086,
      0.225,
      0.134,
      0.078,
      -0.148,
      -2.22,
      -0.28,
      -0.62,
      0.03,
      -0.022,
      true
    );
    addWedge(0.118, 0.078, 0.21, -0.02, 0.066, -0.184, -2.46, -0.22, -0.46, 0.024, -0.02);
    addWedge(
      0.102,
      0.068,
      0.182,
      -0.142,
      0.11,
      -0.106,
      Math.PI - 0.16,
      0.12,
      -0.32,
      0.018,
      -0.012,
      true
    );
  }

  return { group, ponytailGroup };
}

/**
 * Builds crisp single-piece beveled Low Poly eyebrows (References 7 & 8):
 * clean planar silhouette sitting snugly on the brow ridge with zero double-block stepping.
 */
function buildEyebrowsMesh(
  style: EyebrowStyleId,
  browMat: THREE.MeshStandardMaterial
): THREE.Group {
  const group = new THREE.Group();
  group.name = `Eyebrows_${style}`;

  for (const side of [-1, 1] as const) {
    let w = 0.072;
    let h = 0.018;
    let d = 0.022;
    let y = 0.049;
    let rz = side * -0.08;

    if (style === 'determined') {
      w = 0.078;
      h = 0.022;
      y = 0.046;
      rz = side * 0.16;
    } else if (style === 'arched') {
      w = 0.07;
      h = 0.014;
      y = 0.055;
      rz = side * -0.18;
    } else if (style === 'thick') {
      w = 0.082;
      h = 0.026;
      d = 0.026;
      y = 0.05;
      rz = side * 0.02;
    }

    const brow = new THREE.Mesh(
      createBeveledBoxGeometry(w, h, d, 0.004, 0.9, 0.86, 1.0, 0.94),
      browMat
    );
    brow.position.set(side * 0.062, y, 0.174);
    brow.rotation.set(0.06, side * 0.22, rz);
    brow.castShadow = true;
    group.add(brow);
  }

  return group;
}

/**
 * Builds a single continuous wrap-around Low Poly beard shell (References 7 & 9)
 * following the exact jawline arc from left sideburn across chin to right sideburn
 * with zero detached cheek blocks or gaps.
 */
function buildContinuousBeardShellGeometry(full: boolean): THREE.BufferGeometry {
  const angles: readonly number[] = [-1.42, -1.04, -0.62, -0.2, 0.2, 0.62, 1.04, 1.42];
  const depthBoost = full ? 0.016 : 0.008;
  const chinBottomY = full ? -0.204 : -0.194;
  const upperCheekY = full ? -0.022 : -0.044;

  const tiers: readonly {
    readonly yCenter: number;
    readonly ySide: number;
    readonly rx: number;
    readonly rz: number;
    readonly thick: number;
  }[] = [
    {
      yCenter: chinBottomY,
      ySide: -0.152,
      rx: full ? 0.118 : 0.11,
      rz: 0.128 + depthBoost,
      thick: 0.024,
    },
    {
      yCenter: -0.146,
      ySide: -0.112,
      rx: 0.168 + (full ? 0.008 : 0.003),
      rz: 0.184 + depthBoost,
      thick: 0.028,
    },
    {
      yCenter: -0.104,
      ySide: upperCheekY,
      rx: 0.196 + (full ? 0.006 : 0.002),
      rz: 0.186 + depthBoost * 0.7,
      thick: 0.022,
    },
  ];

  const cols = angles.length;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let pass = 0; pass < 2; pass += 1) {
    const isInner = pass === 1;
    for (const t of tiers) {
      for (let c = 0; c < cols; c += 1) {
        const a = angles[c];
        const sideFactor = Math.min(1, Math.abs(a) / 1.42);
        const y = t.yCenter * (1 - sideFactor) + t.ySide * sideFactor;
        const inset = isInner ? t.thick : 0;
        const x = Math.sin(a) * Math.max(0.02, t.rx - inset);
        const z = Math.cos(a) * Math.max(0.02, t.rz - inset);
        positions.push(x, y, z);
      }
    }
  }

  const outerOffset = 0;
  const innerOffset = tiers.length * cols;

  for (let r = 0; r < tiers.length - 1; r += 1) {
    const r0 = outerOffset + r * cols;
    const r1 = outerOffset + (r + 1) * cols;
    for (let c = 0; c < cols - 1; c += 1) {
      indices.push(r0 + c, r0 + c + 1, r1 + c + 1, r0 + c, r1 + c + 1, r1 + c);
    }
  }
  for (let r = 0; r < tiers.length - 1; r += 1) {
    const r0 = innerOffset + r * cols;
    const r1 = innerOffset + (r + 1) * cols;
    for (let c = 0; c < cols - 1; c += 1) {
      indices.push(r0 + c, r1 + c + 1, r0 + c + 1, r0 + c, r1 + c, r1 + c + 1);
    }
  }
  const topOut = outerOffset + (tiers.length - 1) * cols;
  const topIn = innerOffset + (tiers.length - 1) * cols;
  for (let c = 0; c < cols - 1; c += 1) {
    indices.push(
      topOut + c,
      topOut + c + 1,
      topIn + c + 1,
      topOut + c,
      topIn + c + 1,
      topIn + c
    );
  }
  for (let c = 0; c < cols - 1; c += 1) {
    indices.push(
      outerOffset + c,
      innerOffset + c + 1,
      outerOffset + c + 1,
      outerOffset + c,
      innerOffset + c,
      innerOffset + c + 1
    );
  }
  for (let r = 0; r < tiers.length - 1; r += 1) {
    const lo0 = outerOffset + r * cols;
    const lo1 = outerOffset + (r + 1) * cols;
    const li0 = innerOffset + r * cols;
    const li1 = innerOffset + (r + 1) * cols;
    indices.push(li0, lo0, lo1, li0, lo1, li1);

    const ro0 = outerOffset + r * cols + (cols - 1);
    const ro1 = outerOffset + (r + 1) * cols + (cols - 1);
    const ri0 = innerOffset + r * cols + (cols - 1);
    const ri1 = innerOffset + (r + 1) * cols + (cols - 1);
    indices.push(ro0, ri0, ri1, ro0, ri1, ro1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  return finalizeFacetedGeometry(geo);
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
      [-0.088, -0.052, 0.178],
      [-0.066, -0.062, 0.183],
      [-0.108, -0.044, 0.168],
      [0.088, -0.052, 0.178],
      [0.066, -0.062, 0.183],
      [0.108, -0.044, 0.168],
      [-0.012, -0.022, 0.198],
      [0.012, -0.022, 0.198],
    ];
    for (const [x, y, z] of coords) {
      const dot = new THREE.Mesh(
        createBeveledBoxGeometry(0.01, 0.01, 0.008, 0.0025),
        freckleMat
      );
      dot.position.set(x, y, z);
      group.add(dot);
    }
  } else if (feature === 'bandaid') {
    const stripMat = makeMat('#e2c79d', 0.88, 0.02, true);
    const padMat = makeMat('#f2eadc', 0.9, 0.02, true);
    const strip = new THREE.Mesh(
      createBeveledBoxGeometry(0.074, 0.022, 0.014, 0.0035),
      stripMat
    );
    strip.position.set(0, -0.025, 0.196);
    strip.rotation.z = -0.12;
    const pad = new THREE.Mesh(
      createBeveledBoxGeometry(0.028, 0.017, 0.01, 0.0025),
      padMat
    );
    pad.position.set(0, -0.025, 0.201);
    pad.rotation.z = -0.12;
    group.add(strip, pad);
  } else if (feature === 'rosy-cheeks') {
    const blushMat = makeMat('#d47a70', 0.9, 0.02, true);
    for (const side of [-1, 1] as const) {
      const blush = new THREE.Mesh(
        createBeveledBoxGeometry(0.054, 0.028, 0.012, 0.005),
        blushMat
      );
      blush.position.set(side * 0.094, -0.054, 0.175);
      blush.rotation.y = side * 0.34;
      group.add(blush);
    }
  } else if (feature === 'wind-mark') {
    const markMat = makeMat('#2e8c82', 0.84, 0.04, true);
    const bar1 = new THREE.Mesh(
      createBeveledBoxGeometry(0.048, 0.011, 0.011, 0.0025),
      markMat
    );
    bar1.position.set(-0.098, -0.05, 0.173);
    bar1.rotation.set(0, -0.38, 0.2);
    const bar2 = new THREE.Mesh(
      createBeveledBoxGeometry(0.04, 0.01, 0.011, 0.0025),
      markMat
    );
    bar2.position.set(-0.096, -0.065, 0.171);
    bar2.rotation.set(0, -0.38, 0.16);
    const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.01, 0), markMat);
    diamond.position.set(-0.118, -0.042, 0.152);
    group.add(bar1, bar2, diamond);
  } else if (feature === 'short-beard' || feature === 'full-beard') {
    // Seamless single-shell Low Poly beard wrap + crisp inverted-V mustache (References 7 & 9)
    const isFull = feature === 'full-beard';
    const beardMat = makeMat(hairPrimaryHex, 0.88, 0.02, true);
    const beardShade = makeMat(hairShadeHex, 0.92, 0.02, true);

    const wrapMesh = new THREE.Mesh(buildContinuousBeardShellGeometry(isFull), beardMat);
    wrapMesh.castShadow = true;
    group.add(wrapMesh);

    // Clean inverted-V sculpted mustache integrated over upper lip
    for (const side of [-1, 1] as const) {
      const stache = new THREE.Mesh(
        createBeveledBoxGeometry(
          isFull ? 0.094 : 0.082,
          isFull ? 0.032 : 0.024,
          0.036,
          0.008,
          0.84,
          0.88,
          1.0,
          0.96
        ),
        beardShade
      );
      stache.position.set(side * 0.044, -0.078, 0.184);
      stache.rotation.set(0.08, side * 0.3, side * -0.26);
      group.add(stache);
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

interface BuiltOutfitResult {
  readonly torsoGroup: THREE.Group;
  readonly waistGroup: THREE.Group;
  readonly sleeveHex: string;
  readonly bracerHex: string;
}

/**
 * Helper to add a contoured diagonal chest + back strap hugging the torso cleanly
 * (zero lateral overhang or clipping through arms/waist).
 */
function addContouredCrossStrap(
  parent: THREE.Group,
  mat: THREE.MeshStandardMaterial,
  buckleMat: THREE.MeshStandardMaterial,
  direction: -1 | 1
): void {
  // Full shoulder-to-belt diagonal bandolier (never stops mid-chest!)
  const frontStrap = new THREE.Mesh(
    createBeveledBoxGeometry(0.056, 0.54, 0.022, 0.006),
    mat
  );
  frontStrap.position.set(direction * 0.008, 0.255, 0.168);
  frontStrap.rotation.z = direction * 0.42;
  parent.add(frontStrap);

  const backStrap = new THREE.Mesh(
    createBeveledBoxGeometry(0.056, 0.54, 0.022, 0.006),
    mat
  );
  backStrap.position.set(direction * 0.008, 0.255, -0.168);
  backStrap.rotation.z = -direction * 0.42;
  parent.add(backStrap);

  // Top shoulder bridge connecting front & back straps cleanly
  const topBridge = new THREE.Mesh(
    createBeveledBoxGeometry(0.062, 0.028, 0.34, 0.007),
    mat
  );
  topBridge.position.set(direction * -0.105, 0.486, 0);
  parent.add(topBridge);

  const clasp = new THREE.Mesh(
    createBeveledBoxGeometry(0.072, 0.048, 0.03, 0.006),
    buckleMat
  );
  clasp.position.set(direction * -0.028, 0.335, 0.178);
  clasp.rotation.z = direction * 0.42;
  parent.add(clasp);
}

/**
 * Builds all 12 modular upper-body outfits in torsoGroup local space (`flatShading: true`).
 * Strictly enforces arm-clearance bounds (`|x| <= 0.278` below `y = 0.44`) so sleeves,
 * forearms, and hands never clip into ponchos, capes, robes, or coats in any animation.
 */
function buildOutfitMesh(
  outfit: OutfitId,
  primaryHex: string,
  shadeHex: string,
  accentHex: string,
  pattern: OutfitPatternId,
  finish: MaterialFinishOption
): BuiltOutfitResult {
  const group = new THREE.Group();
  group.name = `Outfit_${outfit}`;
  const waistGroup = new THREE.Group();
  waistGroup.name = `OutfitWaist_${outfit}`;

  const clothMat = makeTexturedClothMat(
    primaryHex,
    shadeHex,
    accentHex,
    pattern,
    finish,
    1.35,
    1.35
  );
  const shadeTex = createAccessoryFabricTexture(
    finish.id,
    shadeHex,
    primaryHex,
    accentHex
  );
  const shadeMat = shadeTex
    ? new THREE.MeshStandardMaterial({
        color: '#ffffff',
        map: shadeTex,
        roughness: Math.max(0.74, Math.min(0.96, finish.roughness + 0.04)),
        metalness: Math.min(0.12, Math.max(0, finish.metalness)),
        flatShading: true,
      })
    : makeMat(shadeHex, Math.min(0.95, finish.roughness + 0.05), finish.metalness, true);
  const accentMat = makeMat(accentHex, finish.roughness * 0.94, finish.metalness, true);
  const leatherMat = makeMat('#694024', 0.84, 0.05, true);
  const leatherDarkMat = makeMat('#422714', 0.88, 0.04, true);
  const brassMat = makeMat('#d4a64a', finish.trimRoughness, finish.trimMetalness, true);
  const shirtHex = '#e9e0cc';
  const shirtMat = makeMat(shirtHex, 0.88, 0.02, true);

  // Outfit-specific sleeve & bracer coordination
  let sleeveHex = primaryHex;
  let bracerHex = '#694024';
  if (
    outfit === 'workshop-overalls' ||
    outfit === 'sky-vest' ||
    outfit === 'nomad-layered-vest'
  ) {
    sleeveHex = shirtHex;
  } else if (outfit === 'hills-poncho' || outfit === 'dawn-ceremonial-tunic') {
    sleeveHex = shadeHex;
    bracerHex = '#57341c';
  } else if (outfit === 'scholar-robe') {
    sleeveHex = primaryHex;
    bracerHex = accentHex;
  } else if (outfit === 'aero-pilot-jacket' || outfit === 'ranger-parka') {
    sleeveHex = primaryHex;
    bracerHex = '#4a2c18';
  }

  // Sculpted 5-tier anatomical torso loft (tapered waist -> ribs -> projected chest -> sloped shoulders)
  const torsoBaseMat =
    outfit === 'workshop-overalls' ||
    outfit === 'sky-vest' ||
    outfit === 'nomad-layered-vest'
      ? shirtMat
      : clothMat;
  const torso = new THREE.Mesh(
    createFacetedLimbLoftGeometry([
      { y: 0.045, rx: 0.214, rz: 0.146, zOffset: 0 },
      { y: 0.165, rx: 0.228, rz: 0.156, zOffset: 0.004 },
      { y: 0.315, rx: 0.248, rz: 0.166, zOffset: 0.008 },
      { y: 0.445, rx: 0.252, rz: 0.158, zOffset: 0.002 },
      { y: 0.498, rx: 0.175, rz: 0.132, zOffset: -0.004 },
    ]),
    torsoBaseMat
  );
  torso.castShadow = true;
  torso.receiveShadow = true;
  group.add(torso);

  // Waist belt system adapted per garment so woven ponchos/robes never clip with bulky leather pouches
  const usesSashBelt =
    outfit === 'hills-poncho' ||
    outfit === 'scholar-robe' ||
    outfit === 'dawn-ceremonial-tunic';

  if (usesSashBelt) {
    const sashBelt = new THREE.Mesh(
      createBeveledBoxGeometry(0.456, 0.072, 0.308, 0.048, 0.99, 0.99, 1.01, 1.01),
      outfit === 'hills-poncho' ? shadeMat : accentMat
    );
    sashBelt.position.set(0, 0.036, 0);
    sashBelt.castShadow = true;
    waistGroup.add(sashBelt);

    const knot = new THREE.Mesh(
      createBeveledBoxGeometry(0.082, 0.062, 0.032, 0.012),
      brassMat
    );
    knot.position.set(0, 0.036, 0.162);
    waistGroup.add(knot);
  } else {
    const belt = new THREE.Mesh(
      createBeveledBoxGeometry(0.464, 0.078, 0.316, 0.052, 0.99, 0.99, 1.01, 1.01),
      leatherMat
    );
    belt.position.set(0, 0.035, 0);
    belt.castShadow = true;
    waistGroup.add(belt);

    addOpenBuckleFrame(waistGroup, 0, 0.035, 0.162, brassMat, leatherDarkMat);

    // Belt keeper loops for crafted Low Poly detail
    for (const side of [-1, 1] as const) {
      const keeper = new THREE.Mesh(
        createBeveledBoxGeometry(0.026, 0.088, 0.024, 0.004),
        leatherDarkMat
      );
      keeper.position.set(side * 0.135, 0.036, 0.154);
      waistGroup.add(keeper);
    }

    // Compact beveled leather side pouch tucked tightly at hip (max x <= 0.275, zero floating stud)
    const pouchLoop = new THREE.Mesh(
      createBeveledBoxGeometry(0.03, 0.058, 0.05, 0.007),
      leatherDarkMat
    );
    pouchLoop.position.set(0.228, 0.042, 0.042);
    const pouch = new THREE.Mesh(
      createBeveledBoxGeometry(0.05, 0.084, 0.084, 0.012),
      leatherMat
    );
    pouch.position.set(0.24, 0.014, 0.042);
    pouch.castShadow = true;
    const pouchFlap = new THREE.Mesh(
      createBeveledBoxGeometry(0.056, 0.032, 0.09, 0.008),
      leatherDarkMat
    );
    pouchFlap.position.set(0.242, 0.042, 0.042);
    const pouchStud = new THREE.Mesh(
      createBeveledBoxGeometry(0.014, 0.016, 0.016, 0.004),
      brassMat
    );
    pouchStud.position.set(0.268, 0.034, 0.048);
    waistGroup.add(pouchLoop, pouch, pouchFlap, pouchStud);
  }

  if (outfit === 'breeze-jacket') {
    const innerVest = new THREE.Mesh(
      createBeveledBoxGeometry(0.215, 0.425, 0.054, 0.014),
      accentMat
    );
    innerVest.position.set(0, 0.275, 0.152);
    group.add(innerVest);

    for (let i = 0; i < 3; i += 1) {
      const seam = new THREE.Mesh(
        createBeveledBoxGeometry(0.198, 0.016, 0.016, 0.004),
        shadeMat
      );
      seam.position.set(0, 0.165 + i * 0.095, 0.182);
      group.add(seam);
    }

    const centerTab = new THREE.Mesh(
      createBeveledBoxGeometry(0.172, 0.16, 0.046, 0.012, 0.94, 1, 1.06, 1),
      accentMat
    );
    centerTab.position.set(0, -0.068, 0.154);
    centerTab.castShadow = true;
    group.add(centerTab);

    for (const side of [-1, 1] as const) {
      const lapel = new THREE.Mesh(
        createBeveledBoxGeometry(0.142, 0.43, 0.06, 0.015, 1.02, 1, 0.96, 1),
        clothMat
      );
      lapel.position.set(side * 0.168, 0.275, 0.154);
      lapel.rotation.y = side * -0.15;
      lapel.castShadow = true;
      group.add(lapel);

      const lapelTrim = new THREE.Mesh(
        createBeveledBoxGeometry(0.025, 0.415, 0.022, 0.005),
        shadeMat
      );
      lapelTrim.position.set(side * 0.104, 0.275, 0.182);
      lapelTrim.rotation.y = side * -0.12;
      group.add(lapelTrim);

      const pocket = new THREE.Mesh(
        createBeveledBoxGeometry(0.084, 0.07, 0.026, 0.008),
        shadeMat
      );
      pocket.position.set(side * 0.172, 0.158, 0.183);
      pocket.rotation.y = side * -0.15;
      group.add(pocket);

      const skirtPanel = new THREE.Mesh(
        createBeveledBoxGeometry(0.204, 0.172, 0.34, 0.022, 0.96, 0.96, 1.07, 1.05),
        clothMat
      );
      skirtPanel.position.set(side * 0.154, -0.068, -0.004);
      skirtPanel.castShadow = true;
      group.add(skirtPanel);

      const skirtHem = new THREE.Mesh(
        createBeveledBoxGeometry(0.216, 0.03, 0.352, 0.008),
        shadeMat
      );
      skirtHem.position.set(side * 0.154, -0.146, -0.004);
      group.add(skirtHem);

      const shoulderPad = new THREE.Mesh(
        createBeveledBoxGeometry(0.168, 0.078, 0.21, 0.02, 0.86, 0.86, 1.05, 1.04),
        shadeMat
      );
      shoulderPad.position.set(side * 0.278, 0.486, 0);
      shoulderPad.rotation.z = side * -0.2;
      shoulderPad.castShadow = true;
      group.add(shoulderPad);
    }

    const collar = new THREE.Mesh(
      createBeveledPrismGeometry(0.162, 0.18, 0.08, 8, 0.016, 1.12, 0.96),
      shadeMat
    );
    collar.position.set(0, 0.504, -0.008);
    group.add(collar);
  } else if (outfit === 'cartographer-tunic') {
    const hem = new THREE.Mesh(
      createBeveledBoxGeometry(0.51, 0.175, 0.36, 0.028, 0.96, 0.96, 1.06, 1.05),
      clothMat
    );
    hem.position.set(0, -0.068, 0);
    hem.castShadow = true;
    group.add(hem);

    const hemTrim = new THREE.Mesh(
      createBeveledBoxGeometry(0.532, 0.03, 0.376, 0.008),
      accentMat
    );
    hemTrim.position.set(0, -0.148, 0);
    group.add(hemTrim);

    // Tailored shoulder capelet kept strictly inside arm-pivot clearance (rx <= 0.275)
    const capelet = new THREE.Mesh(
      createBeveledPrismGeometry(0.19, 0.268, 0.13, 8, 0.02, 1.04, 0.92),
      accentMat
    );
    capelet.position.set(0, 0.468, -0.01);
    capelet.castShadow = true;
    group.add(capelet);

    const neckCollar = new THREE.Mesh(
      createBeveledPrismGeometry(0.155, 0.174, 0.068, 8, 0.014),
      shadeMat
    );
    neckCollar.position.set(0, 0.508, -0.006);
    group.add(neckCollar);

    addContouredCrossStrap(group, leatherMat, brassMat, 1);

    // Map pocket with buttoned flap tucked neatly on left chest
    const mapPocket = new THREE.Mesh(
      createBeveledBoxGeometry(0.092, 0.084, 0.026, 0.007),
      shadeMat
    );
    mapPocket.position.set(0.135, 0.195, 0.164);
    const pocketFlap = new THREE.Mesh(
      createBeveledBoxGeometry(0.098, 0.028, 0.03, 0.006),
      leatherMat
    );
    pocketFlap.position.set(0.135, 0.234, 0.166);
    const pocketButton = new THREE.Mesh(
      createBeveledPrismGeometry(0.012, 0.012, 0.012, 6, 0.003),
      brassMat
    );
    pocketButton.rotation.x = Math.PI / 2;
    pocketButton.position.set(0.135, 0.228, 0.181);
    group.add(mapPocket, pocketFlap, pocketButton);
  } else if (outfit === 'workshop-overalls') {
    const shirtCollar = new THREE.Mesh(
      createBeveledPrismGeometry(0.152, 0.188, 0.095, 8, 0.016, 1.08, 0.96),
      shirtMat
    );
    shirtCollar.position.set(0, 0.486, 0);
    group.add(shirtCollar);

    // Front & back canvas overall apron + lower waist panels
    const bibFront = new THREE.Mesh(
      createBeveledBoxGeometry(0.325, 0.34, 0.058, 0.014),
      clothMat
    );
    bibFront.position.set(0, 0.268, 0.164);
    group.add(bibFront);

    const bibBack = new THREE.Mesh(
      createBeveledBoxGeometry(0.32, 0.31, 0.052, 0.014),
      clothMat
    );
    bibBack.position.set(0, 0.255, -0.162);
    group.add(bibBack);

    const waistWrap = new THREE.Mesh(
      createBeveledBoxGeometry(0.508, 0.155, 0.352, 0.022),
      clothMat
    );
    waistWrap.position.set(0, 0.118, 0);
    group.add(waistWrap);

    const pocket = new THREE.Mesh(
      createBeveledBoxGeometry(0.185, 0.118, 0.038, 0.01),
      accentMat
    );
    pocket.position.set(0, 0.282, 0.194);
    group.add(pocket);

    for (const side of [-1, 1] as const) {
      const strap = new THREE.Mesh(
        createBeveledBoxGeometry(0.064, 0.155, 0.355, 0.012),
        shadeMat
      );
      strap.position.set(side * 0.122, 0.428, 0);
      group.add(strap);

      const button = new THREE.Mesh(
        createBeveledPrismGeometry(0.024, 0.024, 0.02, 6, 0.005),
        brassMat
      );
      button.rotation.x = Math.PI / 2;
      button.position.set(side * 0.122, 0.372, 0.198);
      group.add(button);
    }
  } else if (outfit === 'hills-poncho') {
    // ZERO-CLIPPING Tailored Highland Poncho:
    // Sculpted upper yoke + front & back pointed woven drapes staying strictly clear of arms (|x| <= 0.265)!
    const yoke = new THREE.Mesh(
      createBeveledBoxGeometry(0.515, 0.145, 0.365, 0.032, 0.92, 0.94, 1.04, 1.04),
      clothMat
    );
    yoke.position.set(0, 0.435, 0);
    yoke.castShadow = true;
    group.add(yoke);

    // Subtle shoulder mantle caps seated snugly over shoulder slope (zero floating cap)
    for (const side of [-1, 1] as const) {
      const cap = new THREE.Mesh(
        createBeveledBoxGeometry(0.142, 0.064, 0.215, 0.02, 0.84, 0.86, 1.04, 1.02),
        clothMat
      );
      cap.position.set(side * 0.242, 0.462, 0);
      cap.rotation.z = side * -0.28;
      cap.castShadow = true;
      group.add(cap);
    }

    // Front & back tapered woven poncho panels hugging torso cleanly
    for (const zDir of [-1, 1] as const) {
      const upperDrape = new THREE.Mesh(
        createBeveledBoxGeometry(0.438, 0.33, 0.054, 0.016, 1.02, 1, 0.88, 1),
        clothMat
      );
      upperDrape.position.set(0, 0.248, zDir * 0.148);
      upperDrape.rotation.x = zDir * -0.05;
      upperDrape.castShadow = true;
      group.add(upperDrape);

      // Lower pointed poncho diamond tail hanging cleanly over hips/thighs
      const lowerPoint = new THREE.Mesh(
        createBeveledBoxGeometry(0.37, 0.22, 0.048, 0.014, 1.0, 1, 0.42, 1),
        clothMat
      );
      lowerPoint.position.set(0, -0.018, zDir * 0.16);
      lowerPoint.rotation.x = zDir * -0.04;
      lowerPoint.castShadow = true;
      group.add(lowerPoint);

      // Embroidered woven accent bands across front & back drapes
      const stripe = new THREE.Mesh(
        createBeveledBoxGeometry(0.395, 0.042, 0.02, 0.005),
        accentMat
      );
      stripe.position.set(0, 0.125, zDir * 0.178);
      group.add(stripe);

      const lowerTrim = new THREE.Mesh(
        createBeveledBoxGeometry(0.245, 0.034, 0.02, 0.005, 1.0, 1, 0.68, 1),
        accentMat
      );
      lowerTrim.position.set(0, -0.088, zDir * 0.184);
      group.add(lowerTrim);
    }

    // Woven V-neck slit & leather cord laces on front chest
    const neckSlit = new THREE.Mesh(
      createBeveledBoxGeometry(0.068, 0.12, 0.026, 0.006),
      shadeMat
    );
    neckSlit.position.set(0, 0.415, 0.186);
    group.add(neckSlit);
    for (const side of [-1, 1] as const) {
      const lace = new THREE.Mesh(
        createBeveledBoxGeometry(0.018, 0.095, 0.018, 0.004),
        leatherMat
      );
      lace.position.set(side * 0.036, 0.398, 0.202);
      lace.rotation.z = side * 0.34;
      group.add(lace);
    }

    // Seated folded hood resting smoothly on upper back
    const hood = new THREE.Mesh(
      createBeveledBoxGeometry(0.265, 0.13, 0.185, 0.028),
      shadeMat
    );
    hood.position.set(0, 0.484, -0.146);
    hood.castShadow = true;
    group.add(hood);
  } else if (outfit === 'sky-vest') {
    const undershirtCollar = new THREE.Mesh(
      createBeveledPrismGeometry(0.155, 0.185, 0.08, 8, 0.015),
      shirtMat
    );
    undershirtCollar.position.set(0, 0.494, -0.004);
    group.add(undershirtCollar);

    for (const side of [-1, 1] as const) {
      const panel = new THREE.Mesh(
        createBeveledBoxGeometry(0.188, 0.428, 0.364, 0.024),
        clothMat
      );
      panel.position.set(side * 0.16, 0.275, 0.006);
      panel.castShadow = true;
      group.add(panel);

      const trim = new THREE.Mesh(
        createBeveledBoxGeometry(0.024, 0.415, 0.022, 0.005),
        shadeMat
      );
      trim.position.set(side * 0.074, 0.275, 0.188);
      group.add(trim);

      const pocket = new THREE.Mesh(
        createBeveledBoxGeometry(0.088, 0.068, 0.024, 0.007),
        shadeMat
      );
      pocket.position.set(side * 0.165, 0.155, 0.19);
      group.add(pocket);
    }

    // Back vest bridge joining left & right vest halves cleanly
    const vestBack = new THREE.Mesh(
      createBeveledBoxGeometry(0.36, 0.425, 0.062, 0.014),
      clothMat
    );
    vestBack.position.set(0, 0.275, -0.155);
    group.add(vestBack);

    const furCollar = new THREE.Mesh(
      createBeveledPrismGeometry(0.195, 0.215, 0.082, 8, 0.02, 1.1, 0.98),
      accentMat
    );
    furCollar.position.set(0, 0.502, -0.008);
    group.add(furCollar);
  } else if (outfit === 'guardian-coat') {
    for (const side of [-1, 1] as const) {
      const coatPanel = new THREE.Mesh(
        createBeveledBoxGeometry(0.228, 0.238, 0.34, 0.024, 0.96, 0.96, 1.06, 1.04),
        clothMat
      );
      coatPanel.position.set(side * 0.132, -0.094, -0.006);
      coatPanel.castShadow = true;
      group.add(coatPanel);

      const goldHem = new THREE.Mesh(
        createBeveledBoxGeometry(0.238, 0.034, 0.352, 0.008),
        brassMat
      );
      goldHem.position.set(side * 0.132, -0.204, -0.006);
      group.add(goldHem);

      // Snugly seated shoulder pauldrons hugging deltoid slope (zero floating gap)
      const pauldron = new THREE.Mesh(
        createBeveledBoxGeometry(0.155, 0.078, 0.215, 0.022, 0.84, 0.84, 1.04, 1.02),
        accentMat
      );
      pauldron.position.set(side * 0.248, 0.462, 0);
      pauldron.rotation.z = side * -0.26;
      pauldron.castShadow = true;
      group.add(pauldron);
    }

    // Crafted double-breasted brass buttons along front coat
    for (let i = 0; i < 3; i += 1) {
      for (const side of [-1, 1] as const) {
        const btn = new THREE.Mesh(
          createBeveledPrismGeometry(0.013, 0.013, 0.012, 6, 0.003),
          brassMat
        );
        btn.rotation.x = Math.PI / 2;
        btn.position.set(side * 0.068, 0.165 + i * 0.092, 0.165);
        group.add(btn);
      }
    }

    const highCollar = new THREE.Mesh(
      createBeveledPrismGeometry(0.17, 0.19, 0.092, 8, 0.016, 1.12, 0.96),
      shadeMat
    );
    highCollar.position.set(0, 0.506, -0.01);
    group.add(highCollar);

    addContouredCrossStrap(group, brassMat, shadeMat, -1);
  } else if (outfit === 'ranger-parka') {
    // Fur-collared insulated expedition parka with toggle fasteners & belted lower skirt
    const frontPlacket = new THREE.Mesh(
      createBeveledBoxGeometry(0.088, 0.435, 0.044, 0.012),
      shadeMat
    );
    frontPlacket.position.set(0, 0.275, 0.168);
    group.add(frontPlacket);

    for (let i = 0; i < 3; i += 1) {
      const toggle = new THREE.Mesh(
        createBeveledBoxGeometry(0.112, 0.024, 0.024, 0.006),
        leatherMat
      );
      toggle.position.set(0, 0.18 + i * 0.095, 0.192);
      group.add(toggle);
    }

    const parkaSkirt = new THREE.Mesh(
      createBeveledBoxGeometry(0.515, 0.185, 0.365, 0.026, 0.98, 0.98, 1.06, 1.05),
      clothMat
    );
    parkaSkirt.position.set(0, -0.072, 0);
    parkaSkirt.castShadow = true;
    group.add(parkaSkirt);

    const furHem = new THREE.Mesh(
      createBeveledBoxGeometry(0.534, 0.042, 0.38, 0.012),
      accentMat
    );
    furHem.position.set(0, -0.155, 0);
    group.add(furHem);

    // Plush fur collar & thick folded parka hood
    const furRim = new THREE.Mesh(
      createBeveledPrismGeometry(0.195, 0.215, 0.09, 8, 0.022, 1.12, 0.98),
      accentMat
    );
    furRim.position.set(0, 0.504, -0.006);
    group.add(furRim);

    const parkaHood = new THREE.Mesh(
      createBeveledBoxGeometry(0.285, 0.145, 0.19, 0.032),
      shadeMat
    );
    parkaHood.position.set(0, 0.476, -0.15);
    parkaHood.castShadow = true;
    group.add(parkaHood);

    for (const side of [-1, 1] as const) {
      const pocket = new THREE.Mesh(
        createBeveledBoxGeometry(0.102, 0.088, 0.032, 0.009),
        shadeMat
      );
      pocket.position.set(side * 0.145, 0.155, 0.182);
      group.add(pocket);
    }
  } else if (outfit === 'aero-pilot-jacket') {
    // Cropped sky-aviator leather jacket with shearling collar, diagonal flight zip & wing badge
    const shearlingCollar = new THREE.Mesh(
      createBeveledPrismGeometry(0.185, 0.21, 0.092, 8, 0.022, 1.14, 0.96),
      accentMat
    );
    shearlingCollar.position.set(0, 0.502, -0.006);
    group.add(shearlingCollar);

    for (const side of [-1, 1] as const) {
      // Shearling fold-out lapels
      const lapel = new THREE.Mesh(
        createBeveledBoxGeometry(0.115, 0.155, 0.044, 0.014, 1.04, 1, 0.72, 1),
        accentMat
      );
      lapel.position.set(side * 0.112, 0.415, 0.172);
      lapel.rotation.z = side * 0.26;
      group.add(lapel);

      // Aviator shoulder epaulette tabs
      const tab = new THREE.Mesh(
        createBeveledBoxGeometry(0.145, 0.036, 0.095, 0.008),
        shadeMat
      );
      tab.position.set(side * 0.225, 0.498, 0);
      tab.rotation.z = side * -0.12;
      group.add(tab);
    }

    // Asymmetric diagonal aviator brass zipper & chest wing insignia
    const zip = new THREE.Mesh(
      createBeveledBoxGeometry(0.022, 0.34, 0.022, 0.004),
      brassMat
    );
    zip.position.set(-0.042, 0.258, 0.18);
    zip.rotation.z = -0.18;
    group.add(zip);

    const wingBadge = new THREE.Mesh(
      createBeveledBoxGeometry(0.096, 0.034, 0.022, 0.005),
      brassMat
    );
    wingBadge.position.set(0.128, 0.31, 0.182);
    group.add(wingBadge);

    // Ribbed cropped waist cuff
    const waistCuff = new THREE.Mesh(
      createBeveledBoxGeometry(0.515, 0.068, 0.358, 0.016),
      shadeMat
    );
    waistCuff.position.set(0, 0.088, 0);
    group.add(waistCuff);
  } else if (outfit === 'scholar-robe') {
    // Academic explorer robe with embroidered center stole, brooch, and split lower tails
    const stole = new THREE.Mesh(
      createBeveledBoxGeometry(0.148, 0.44, 0.044, 0.012),
      accentMat
    );
    stole.position.set(0, 0.275, 0.166);
    group.add(stole);

    const stoleLower = new THREE.Mesh(
      createBeveledBoxGeometry(0.138, 0.22, 0.04, 0.01, 0.96, 1, 1.06, 1),
      accentMat
    );
    stoleLower.position.set(0, -0.092, 0.168);
    group.add(stoleLower);

    const brooch = new THREE.Mesh(
      createBeveledPrismGeometry(0.042, 0.042, 0.026, 6, 0.006),
      brassMat
    );
    brooch.rotation.x = Math.PI / 2;
    brooch.position.set(0, 0.425, 0.194);
    group.add(brooch);

    // High folded scholar shawl collar
    const shawl = new THREE.Mesh(
      createBeveledPrismGeometry(0.185, 0.235, 0.096, 8, 0.02, 1.1, 0.94),
      shadeMat
    );
    shawl.position.set(0, 0.495, -0.01);
    group.add(shawl);

    for (const side of [-1, 1] as const) {
      const robeFlap = new THREE.Mesh(
        createBeveledBoxGeometry(0.205, 0.255, 0.358, 0.024, 0.96, 0.96, 1.08, 1.05),
        clothMat
      );
      robeFlap.position.set(side * 0.15, -0.104, -0.006);
      robeFlap.castShadow = true;
      group.add(robeFlap);

      const trim = new THREE.Mesh(
        createBeveledBoxGeometry(0.216, 0.034, 0.368, 0.008),
        accentMat
      );
      trim.position.set(side * 0.15, -0.222, -0.006);
      group.add(trim);
    }
  } else if (outfit === 'nomad-layered-vest') {
    // Sleeveless quilted utility vest over linen shirt + diagonal desert scarf-wrap & hip cloth
    for (const side of [-1, 1] as const) {
      const vestHalf = new THREE.Mesh(
        createBeveledBoxGeometry(0.186, 0.42, 0.36, 0.022),
        clothMat
      );
      vestHalf.position.set(side * 0.158, 0.275, 0.004);
      vestHalf.castShadow = true;
      group.add(vestHalf);
    }
    const vestBack = new THREE.Mesh(
      createBeveledBoxGeometry(0.35, 0.42, 0.06, 0.014),
      clothMat
    );
    vestBack.position.set(0, 0.275, -0.152);
    group.add(vestBack);

    // Draped teal/accent nomad cross-wrap
    addContouredCrossStrap(group, accentMat, brassMat, 1);

    const cowl = new THREE.Mesh(
      createBeveledPrismGeometry(0.185, 0.212, 0.088, 8, 0.02, 1.08, 0.96),
      accentMat
    );
    cowl.position.set(0, 0.498, -0.004);
    group.add(cowl);

    // Asymmetric nomad hip cloth flap (clear of legs & arms)
    const hipDrape = new THREE.Mesh(
      createBeveledBoxGeometry(0.26, 0.185, 0.35, 0.022, 0.96, 0.96, 1.06, 1.04),
      accentMat
    );
    hipDrape.position.set(-0.118, -0.072, 0);
    hipDrape.castShadow = true;
    group.add(hipDrape);
  } else if (outfit === 'dawn-ceremonial-tunic') {
    // Ceremonial woven tunic with sunburst chest chevron, mantle yoke & scalloped skirt
    const mantle = new THREE.Mesh(
      createBeveledPrismGeometry(0.19, 0.258, 0.115, 8, 0.018, 1.04, 0.94),
      accentMat
    );
    mantle.position.set(0, 0.474, -0.006);
    group.add(mantle);

    const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.062, 0), brassMat);
    crest.scale.set(1.15, 1.15, 0.45);
    crest.position.set(0, 0.34, 0.182);
    group.add(crest);

    for (const side of [-1, 1] as const) {
      const chevron = new THREE.Mesh(
        createBeveledBoxGeometry(0.135, 0.032, 0.024, 0.006),
        accentMat
      );
      chevron.position.set(side * 0.072, 0.235, 0.178);
      chevron.rotation.z = side * 0.42;
      group.add(chevron);
    }

    const tunicHem = new THREE.Mesh(
      createBeveledBoxGeometry(0.505, 0.195, 0.356, 0.024, 0.96, 0.96, 1.07, 1.05),
      clothMat
    );
    tunicHem.position.set(0, -0.075, 0);
    tunicHem.castShadow = true;
    group.add(tunicHem);

    const goldBorder = new THREE.Mesh(
      createBeveledBoxGeometry(0.526, 0.038, 0.372, 0.008),
      accentMat
    );
    goldBorder.position.set(0, -0.16, 0);
    group.add(goldBorder);
  } else {
    // mechanic-field-coat: rugged workshop coat with reinforced apron, chest tool loops & coat tails
    const apron = new THREE.Mesh(
      createBeveledBoxGeometry(0.28, 0.35, 0.048, 0.012),
      shadeMat
    );
    apron.position.set(0, 0.258, 0.162);
    group.add(apron);

    const utilityPocket = new THREE.Mesh(
      createBeveledBoxGeometry(0.21, 0.105, 0.036, 0.008),
      accentMat
    );
    utilityPocket.position.set(0, 0.195, 0.188);
    group.add(utilityPocket);

    // Brass tool clasps across upper chest
    for (const x of [-0.075, 0, 0.075]) {
      const rivet = new THREE.Mesh(
        createBeveledBoxGeometry(0.026, 0.052, 0.024, 0.005),
        brassMat
      );
      rivet.position.set(x, 0.325, 0.188);
      group.add(rivet);
    }

    const workCollar = new THREE.Mesh(
      createBeveledPrismGeometry(0.168, 0.192, 0.082, 8, 0.016, 1.1, 0.96),
      shadeMat
    );
    workCollar.position.set(0, 0.504, -0.008);
    group.add(workCollar);

    for (const side of [-1, 1] as const) {
      const tail = new THREE.Mesh(
        createBeveledBoxGeometry(0.205, 0.205, 0.35, 0.022, 0.96, 0.96, 1.06, 1.04),
        clothMat
      );
      tail.position.set(side * 0.152, -0.082, -0.005);
      tail.castShadow = true;
      group.add(tail);

      const shoulderPatch = new THREE.Mesh(
        createBeveledBoxGeometry(0.168, 0.074, 0.205, 0.018),
        accentMat
      );
      shoulderPatch.position.set(side * 0.272, 0.486, 0);
      shoulderPatch.rotation.z = side * -0.18;
      group.add(shoulderPatch);
    }
  }

  return { torsoGroup: group, waistGroup, sleeveHex, bracerHex };
}

/**
 * Builds a single chunky beveled Low Poly footwear unit grounded flush at y = 0.00
 * across all 6 distinct silhouettes.
 */
function buildSingleFootwearMesh(
  footwear: AvatarAppearance['footwear'],
  primaryHex: string,
  shadeHex: string,
  finish: MaterialFinishOption,
  skinPrimaryHex: string,
  side: -1 | 1 = 1
): THREE.Group {
  const group = new THREE.Group();
  group.name = `SingleFootwear_${footwear}`;

  const bootMat = makeMat(primaryHex, Math.max(0.76, finish.roughness), 0.05, true);
  const soleMat = makeMat(shadeHex, 0.92, 0.03, true);
  const accentMat = makeMat('#dfd4be', 0.86, 0.03, true);
  const corkMat = makeMat('#c4a47c', 0.9, 0.02, true);
  const footSkinMat = makeMat(skinPrimaryHex, 0.88, 0.02, true);
  const metalTrimMat = makeMat(
    '#b89a56',
    finish.trimRoughness,
    finish.trimMetalness,
    true
  );

  // Thick beveled flat sole flush at y = 0.00..0.042
  const sole = new THREE.Mesh(
    createBeveledBoxGeometry(0.164, 0.042, 0.264, 0.01, 0.98, 0.98, 1.02, 1.02),
    soleMat
  );
  sole.position.set(0, 0.021, 0.038);
  sole.castShadow = true;
  sole.receiveShadow = true;
  group.add(sole);

  if (footwear === 'ridge-sandals') {
    // Anatomically grounded trail sandals: warm cork footbed, sculpted foot/ankle core, and connected leather straps
    const footbed = new THREE.Mesh(
      createBeveledBoxGeometry(0.15, 0.018, 0.246, 0.006),
      corkMat
    );
    footbed.position.set(0, 0.048, 0.036);
    footbed.receiveShadow = true;
    group.add(footbed);

    // Sculpted lower ankle tucking seamlessly inside the trouser calf bottom (y = 0.095..0.165)
    const ankleCore = new THREE.Mesh(
      createBeveledBoxGeometry(0.116, 0.118, 0.12, 0.02, 0.96, 0.96, 1.0, 1.0),
      footSkinMat
    );
    ankleCore.position.set(0, 0.106, -0.006);
    ankleCore.castShadow = true;
    group.add(ankleCore);

    // Sculpted Low Poly foot resting flush on the cork footbed (zero hollow gap under straps)
    const footCore = new THREE.Mesh(
      createBeveledBoxGeometry(0.13, 0.064, 0.174, 0.018, 0.88, 0.86, 1.0, 1.0),
      footSkinMat
    );
    footCore.position.set(0, 0.078, 0.064);
    footCore.castShadow = true;
    group.add(footCore);

    // Contoured heel counter anchored into the sole and rising seamlessly into the ankle strap
    const heelCup = new THREE.Mesh(
      createBeveledBoxGeometry(0.144, 0.102, 0.074, 0.014),
      bootMat
    );
    heelCup.position.set(0, 0.09, -0.054);
    heelCup.castShadow = true;
    group.add(heelCup);

    // Side vertical harness pillars physically connecting the footbed to the ankle collar
    for (const s of [-1, 1] as const) {
      const sidePost = new THREE.Mesh(
        createBeveledBoxGeometry(0.022, 0.084, 0.034, 0.006),
        bootMat
      );
      sidePost.position.set(s * 0.062, 0.088, -0.018);
      group.add(sidePost);
    }

    // Snug ankle collar hugging the ankle smoothly right below the trouser hem (no floating shelf)
    const ankleWrap = new THREE.Mesh(
      createBeveledBoxGeometry(0.138, 0.036, 0.144, 0.01),
      bootMat
    );
    ankleWrap.position.set(0, 0.13, -0.006);
    ankleWrap.castShadow = true;
    group.add(ankleWrap);

    // Forefoot toe strap wrapping snugly around footCore down into footbed edges
    const toeStrap = new THREE.Mesh(
      createBeveledBoxGeometry(0.148, 0.048, 0.062, 0.012),
      bootMat
    );
    toeStrap.position.set(0, 0.078, 0.092);
    toeStrap.castShadow = true;
    group.add(toeStrap);

    // Crossed leather instep straps resting flush against the top of the foot arch
    for (const s of [-1, 1] as const) {
      const crossStrap = new THREE.Mesh(
        createBeveledBoxGeometry(0.144, 0.024, 0.036, 0.006),
        soleMat
      );
      crossStrap.position.set(0, 0.096, 0.036);
      crossStrap.rotation.set(0.26, s * 0.34, 0);
      group.add(crossStrap);
    }

    // Outer brass ankle buckle mirrored properly for left & right feet
    const buckle = new THREE.Mesh(
      createBeveledBoxGeometry(0.02, 0.026, 0.032, 0.004),
      metalTrimMat
    );
    buckle.position.set(side * 0.072, 0.13, 0.006);
    group.add(buckle);

    return group;
  }

  // Sleek contoured footwear shaft hugging ankle cleanly
  const shaftHeight = footwear === 'high-explorer-boots' ? 0.24 : 0.185;
  const shaftY = footwear === 'high-explorer-boots' ? 0.154 : 0.128;
  const shaft = new THREE.Mesh(
    createBeveledBoxGeometry(0.142, shaftHeight, 0.152, 0.024, 1.02, 1.02, 0.94, 0.96),
    bootMat
  );
  shaft.position.set(0, shaftY, -0.006);
  shaft.castShadow = true;
  group.add(shaft);

  // Sculpted sloped vamp & rounded-faceted toe cap (replaces blocky square toe!)
  const toe = new THREE.Mesh(
    createBeveledBoxGeometry(0.144, 0.084, 0.162, 0.022, 0.78, 0.76, 1.0, 1.0),
    bootMat
  );
  toe.rotation.x = 0.12;
  toe.position.set(0, 0.074, 0.084);
  toe.castShadow = true;
  group.add(toe);

  if (footwear === 'trail-boots') {
    const cuff = new THREE.Mesh(
      createBeveledBoxGeometry(0.162, 0.048, 0.172, 0.015),
      soleMat
    );
    cuff.position.set(0, 0.214, -0.004);
    group.add(cuff);
    for (let i = 0; i < 3; i += 1) {
      const lace = new THREE.Mesh(
        createBeveledBoxGeometry(0.074, 0.013, 0.022, 0.0035),
        accentMat
      );
      lace.position.set(0, 0.114 + i * 0.032, 0.072);
      group.add(lace);
    }
  } else if (footwear === 'wind-sneakers') {
    // Low-profile athletic sneaker midsole stripe + sloped tongue + 3 crisp laces
    const stripe = new THREE.Mesh(
      createBeveledBoxGeometry(0.154, 0.026, 0.236, 0.008),
      accentMat
    );
    stripe.position.set(0, 0.056, 0.034);
    const tongue = new THREE.Mesh(
      createBeveledBoxGeometry(0.078, 0.056, 0.028, 0.008),
      accentMat
    );
    tongue.rotation.x = -0.22;
    tongue.position.set(0, 0.15, 0.068);
    group.add(stripe, tongue);
    for (let i = 0; i < 3; i += 1) {
      const lace = new THREE.Mesh(
        createBeveledBoxGeometry(0.068, 0.012, 0.02, 0.003),
        accentMat
      );
      lace.position.set(0, 0.104 + i * 0.022, 0.078 - i * 0.008);
      group.add(lace);
    }
  } else if (footwear === 'workshop-greaves') {
    const plate = new THREE.Mesh(
      createBeveledBoxGeometry(0.112, 0.148, 0.036, 0.01),
      metalTrimMat
    );
    plate.position.set(0, 0.162, 0.078);
    const strap = new THREE.Mesh(
      createBeveledBoxGeometry(0.148, 0.026, 0.158, 0.007),
      soleMat
    );
    strap.position.set(0, 0.192, -0.006);
    group.add(plate, strap);
  } else if (footwear === 'high-explorer-boots') {
    // Tall knee-guard explorer boots with double buckled straps & reinforced toe guard
    const foldCuff = new THREE.Mesh(
      createBeveledBoxGeometry(0.162, 0.056, 0.172, 0.016),
      soleMat
    );
    foldCuff.position.set(0, 0.268, -0.006);
    group.add(foldCuff);

    for (const y of [0.148, 0.214]) {
      const strap = new THREE.Mesh(
        createBeveledBoxGeometry(0.152, 0.024, 0.162, 0.006),
        soleMat
      );
      strap.position.set(0, y, -0.006);
      const clasp = new THREE.Mesh(
        createBeveledBoxGeometry(0.022, 0.028, 0.028, 0.005),
        metalTrimMat
      );
      clasp.position.set(side * 0.078, y, 0.014);
      group.add(strap, clasp);
    }

    const toeGuard = new THREE.Mesh(
      createBeveledBoxGeometry(0.136, 0.046, 0.068, 0.01),
      metalTrimMat
    );
    toeGuard.position.set(0, 0.072, 0.138);
    group.add(toeGuard);
  } else if (footwear === 'oxford-shoes') {
    // Tailored dress leather Oxford shoe (Reference 1): low heel, stitched cap-toe & fine laces
    const heel = new THREE.Mesh(
      createBeveledBoxGeometry(0.146, 0.032, 0.082, 0.008),
      soleMat
    );
    heel.position.set(0, 0.022, -0.052);
    const capSeam = new THREE.Mesh(
      createBeveledBoxGeometry(0.138, 0.02, 0.016, 0.004),
      soleMat
    );
    capSeam.position.set(0, 0.088, 0.108);
    const ankleCollar = new THREE.Mesh(
      createBeveledBoxGeometry(0.148, 0.036, 0.156, 0.01),
      soleMat
    );
    ankleCollar.position.set(0, 0.156, -0.006);
    group.add(heel, capSeam, ankleCollar);
    for (let i = 0; i < 3; i += 1) {
      const lace = new THREE.Mesh(
        createBeveledBoxGeometry(0.062, 0.01, 0.016, 0.003),
        soleMat
      );
      lace.position.set(0, 0.104 + i * 0.018, 0.078 - i * 0.012);
      group.add(lace);
    }
  } else if (footwear === 'canvas-high-tops') {
    // Urban two-tone high-top sneakers (Reference 5): white midsole, bright toe-cap, side panel & 4 laces
    const midsole = new THREE.Mesh(
      createBeveledBoxGeometry(0.166, 0.034, 0.266, 0.008),
      accentMat
    );
    midsole.position.set(0, 0.044, 0.038);
    const toeCap = new THREE.Mesh(
      createBeveledBoxGeometry(0.146, 0.066, 0.095, 0.016, 0.84, 0.82, 1.0, 1.0),
      accentMat
    );
    toeCap.rotation.x = 0.1;
    toeCap.position.set(0, 0.074, 0.116);
    const anklePad = new THREE.Mesh(
      createBeveledBoxGeometry(0.158, 0.048, 0.166, 0.014),
      accentMat
    );
    anklePad.position.set(0, 0.212, -0.006);
    group.add(midsole, toeCap, anklePad);
    for (let i = 0; i < 4; i += 1) {
      const lace = new THREE.Mesh(
        createBeveledBoxGeometry(0.072, 0.012, 0.018, 0.003),
        accentMat
      );
      lace.position.set(0, 0.1 + i * 0.024, 0.076 - i * 0.006);
      group.add(lace);
    }
  } else if (footwear === 'buckle-loafers') {
    // Sleek low-cut dress loafers with brass saddle strap & buckle (Reference 6)
    const saddleStrap = new THREE.Mesh(
      createBeveledBoxGeometry(0.15, 0.026, 0.056, 0.006),
      soleMat
    );
    saddleStrap.position.set(0, 0.104, 0.054);
    const brassBit = new THREE.Mesh(
      createBeveledBoxGeometry(0.088, 0.018, 0.024, 0.004),
      metalTrimMat
    );
    brassBit.position.set(0, 0.114, 0.068);
    const lowCollar = new THREE.Mesh(
      createBeveledBoxGeometry(0.146, 0.032, 0.154, 0.01),
      soleMat
    );
    lowCollar.position.set(0, 0.152, -0.006);
    group.add(saddleStrap, brassBit, lowCollar);
  } else if (footwear === 'armored-striders') {
    // Expedition guardian boots with angled shin plate, dual straps & brass toe guard
    const shinGuard = new THREE.Mesh(
      createBeveledBoxGeometry(0.116, 0.155, 0.036, 0.01, 0.88, 0.9, 1.0, 1.0),
      metalTrimMat
    );
    shinGuard.rotation.x = -0.08;
    shinGuard.position.set(0, 0.168, 0.076);
    const toePlate = new THREE.Mesh(
      createBeveledBoxGeometry(0.132, 0.044, 0.072, 0.01),
      metalTrimMat
    );
    toePlate.position.set(0, 0.072, 0.132);
    const ankleWing = new THREE.Mesh(
      createBeveledBoxGeometry(0.024, 0.072, 0.066, 0.006),
      metalTrimMat
    );
    ankleWing.position.set(side * 0.082, 0.155, -0.004);
    group.add(shinGuard, toePlate, ankleWing);
    for (const y of [0.135, 0.195]) {
      const strap = new THREE.Mesh(
        createBeveledBoxGeometry(0.158, 0.022, 0.168, 0.005),
        soleMat
      );
      strap.position.set(0, y, -0.006);
      group.add(strap);
    }
  } else {
    // ranger-moccasins: snug toe stitch hugging tapered toe cap without overhang
    const stitch = new THREE.Mesh(
      createBeveledBoxGeometry(0.136, 0.02, 0.138, 0.005),
      accentMat
    );
    stitch.position.set(0, 0.112, 0.084);
    const collar = new THREE.Mesh(
      createBeveledBoxGeometry(0.156, 0.042, 0.166, 0.012),
      accentMat
    );
    collar.position.set(0, 0.215, -0.006);
    group.add(stitch, collar);
  }

  return group;
}

interface BuiltBackGearResult {
  readonly group: THREE.Group;
  readonly capePanel: THREE.Group | null;
}

/**
 * Builds chunky beveled back equipment in torsoGroup local space (`z ≈ -0.17`).
 * Adapts shoulder harness clearance to the active outfit so straps never clip poncho/robe fronts.
 */
function buildBackGearMesh(
  backGear: BackGearId,
  finish: MaterialFinishOption,
  outfit: OutfitId,
  accessoryPalette: ResolvedAccessoryPalette
): BuiltBackGearResult {
  const group = new THREE.Group();
  group.name = `BackGear_${backGear}`;
  let capePanel: THREE.Group | null = null;

  if (backGear === 'none') {
    return { group, capePanel };
  }

  const leatherMat = makeMat('#6b4125', 0.84, 0.05, true);
  const canvasHex = accessoryPalette.isCustom ? accessoryPalette.primaryHex : '#6c7a5c';
  const canvasShadeHex = accessoryPalette.isCustom
    ? accessoryPalette.shadeHex
    : '#4e5942';
  const canvasMat = makeAccessoryClothMat(
    canvasHex,
    canvasShadeHex,
    accessoryPalette.accentHex,
    finish
  );
  const creamMat = makeMat('#d8c49a', 0.88, 0.02, true);
  const brassHex = accessoryPalette.isCustom ? accessoryPalette.accentHex : '#d4a64a';
  const brassMat = makeMat(brassHex, finish.trimRoughness, finish.trimMetalness, true);
  const crystalHex = accessoryPalette.isCustom ? accessoryPalette.primaryHex : '#3ea8a0';
  const crystalMat = makeMat(crystalHex, 0.76, 0.08, true);
  const darkIronMat = makeMat('#37404a', 0.82, 0.1, true);
  const amberLanternMat = makeMat('#f0c052', 0.75, 0.06, true);

  const hasDrapedFrontOutfit =
    outfit === 'hills-poncho' ||
    outfit === 'ranger-parka' ||
    outfit === 'scholar-robe' ||
    outfit === 'cartographer-tunic' ||
    outfit === 'dawn-ceremonial-tunic';

  const addSafePackStraps = () => {
    for (const side of [-1, 1] as const) {
      // Keep harness behind front chest on draped outfits so zero bar ever pokes through poncho/collar
      const harnessDepth = hasDrapedFrontOutfit ? 0.14 : 0.22;
      const harnessZ = hasDrapedFrontOutfit ? -0.125 : -0.09;
      const shoulderHarness = new THREE.Mesh(
        createBeveledBoxGeometry(0.042, 0.028, harnessDepth, 0.007),
        leatherMat
      );
      shoulderHarness.position.set(side * 0.188, 0.492, harnessZ);
      shoulderHarness.rotation.x = 0.06;
      group.add(shoulderHarness);

      const lowerHarness = new THREE.Mesh(
        createBeveledBoxGeometry(0.04, 0.038, 0.14, 0.007),
        leatherMat
      );
      lowerHarness.position.set(side * 0.168, 0.155, -0.172);
      group.add(lowerHarness);
    }
  };

  if (backGear === 'explorer-pack') {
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

    const bedroll = new THREE.Mesh(
      createBeveledPrismGeometry(0.078, 0.078, 0.44, 8, 0.016),
      creamMat
    );
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.set(0, 0.455, -0.236);
    bedroll.castShadow = true;
    group.add(bedroll);

    for (const side of [-1, 1] as const) {
      const rollStrap = new THREE.Mesh(
        createBeveledPrismGeometry(0.085, 0.085, 0.036, 8, 0.007),
        leatherMat
      );
      rollStrap.rotation.z = Math.PI / 2;
      rollStrap.position.set(side * 0.128, 0.455, -0.236);
      group.add(rollStrap);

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
    }

    addSafePackStraps();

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
    const capeBaseHex = accessoryPalette.isCustom
      ? accessoryPalette.primaryHex
      : '#3a6650';
    const capeShadeHex = accessoryPalette.isCustom
      ? accessoryPalette.shadeHex
      : '#264736';
    const capeMat = makeAccessoryClothMat(capeBaseHex, capeShadeHex, brassHex, finish);
    const capeTrim = makeMat(brassHex, finish.trimRoughness, finish.trimMetalness, true);

    const clasp = new THREE.Mesh(
      createBeveledBoxGeometry(0.38, 0.068, 0.082, 0.014),
      capeTrim
    );
    clasp.position.set(0, 0.482, -0.148);
    group.add(clasp);

    capePanel = new THREE.Group();
    capePanel.position.set(0, 0.468, -0.172);
    const cloth = new THREE.Mesh(
      createBeveledBoxGeometry(0.49, 0.64, 0.044, 0.012, 0.86, 1, 1.12, 1),
      capeMat
    );
    cloth.position.set(0, -0.305, -0.02);
    cloth.castShadow = true;
    const bottomBorder = new THREE.Mesh(
      createBeveledBoxGeometry(0.54, 0.064, 0.052, 0.01),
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
    addSafePackStraps();
  } else if (backGear === 'cartographer-scroll-pack') {
    // Leather folio case with 3 angled map tubes & rolled parchment
    const folio = new THREE.Mesh(
      createBeveledBoxGeometry(0.35, 0.33, 0.175, 0.026),
      leatherMat
    );
    folio.position.set(0, 0.255, -0.232);
    folio.castShadow = true;
    group.add(folio);

    const folioFlap = new THREE.Mesh(
      createBeveledBoxGeometry(0.368, 0.11, 0.19, 0.02),
      makeMat(
        accessoryPalette.isCustom ? accessoryPalette.shadeHex : '#4f2f1a',
        0.86,
        0.04,
        true
      )
    );
    folioFlap.position.set(0, 0.385, -0.23);
    group.add(folioFlap);

    for (const side of [-1, 1] as const) {
      const brassLock = new THREE.Mesh(
        createBeveledBoxGeometry(0.046, 0.052, 0.024, 0.005),
        brassMat
      );
      brassLock.position.set(side * 0.095, 0.325, -0.324);
      group.add(brassLock);
    }

    // Diagonal map scroll cylinder strapped across the upper back
    const mainTube = new THREE.Mesh(
      createBeveledPrismGeometry(0.062, 0.062, 0.48, 8, 0.012),
      leatherMat
    );
    mainTube.position.set(0.04, 0.43, -0.248);
    mainTube.rotation.z = -0.58;
    mainTube.castShadow = true;
    group.add(mainTube);

    for (const end of [-1, 1] as const) {
      const cap = new THREE.Mesh(
        createBeveledPrismGeometry(0.068, 0.068, 0.042, 8, 0.008),
        brassMat
      );
      cap.position.set(0.04 + end * -0.125, 0.43 + end * 0.195, -0.248);
      cap.rotation.z = -0.58;
      group.add(cap);
    }

    // Two protruding parchment rolls peeking from the left side pocket
    for (let i = 0; i < 2; i += 1) {
      const scroll = new THREE.Mesh(
        createBeveledPrismGeometry(0.034, 0.034, 0.24, 7, 0.006),
        creamMat
      );
      scroll.position.set(-0.155 - i * 0.045, 0.44 - i * 0.02, -0.232);
      scroll.rotation.z = 0.22 + i * 0.12;
      group.add(scroll);
    }
    addSafePackStraps();
  } else if (backGear === 'lantern-camp-pack') {
    // Trail camp pack with hanging brass explorer lantern & coiled rope
    const pack = new THREE.Mesh(
      createBeveledBoxGeometry(0.35, 0.34, 0.195, 0.026, 0.96, 0.96, 1.04, 1.02),
      canvasMat
    );
    pack.position.set(0, 0.25, -0.242);
    pack.castShadow = true;
    group.add(pack);

    const topLid = new THREE.Mesh(
      createBeveledBoxGeometry(0.365, 0.095, 0.21, 0.02),
      leatherMat
    );
    topLid.position.set(0, 0.4, -0.24);
    group.add(topLid);

    // Coiled camp rope lashed to back face
    const rope = new THREE.Mesh(
      createBeveledPrismGeometry(0.11, 0.11, 0.048, 8, 0.012),
      creamMat
    );
    rope.rotation.x = Math.PI / 2;
    rope.position.set(-0.04, 0.245, -0.35);
    group.add(rope);

    const ropeCore = new THREE.Mesh(
      createBeveledPrismGeometry(0.056, 0.056, 0.054, 8, 0.008),
      leatherMat
    );
    ropeCore.rotation.x = Math.PI / 2;
    ropeCore.position.set(-0.04, 0.245, -0.352);
    group.add(ropeCore);

    // Iron arm & hanging brass explorer lantern on right flank
    const arm = new THREE.Mesh(
      createBeveledBoxGeometry(0.11, 0.026, 0.028, 0.005),
      darkIronMat
    );
    arm.position.set(0.195, 0.415, -0.265);
    group.add(arm);

    const lanternCap = new THREE.Mesh(
      createBeveledPrismGeometry(0.032, 0.068, 0.046, 6, 0.008),
      darkIronMat
    );
    lanternCap.position.set(0.232, 0.382, -0.265);
    const lanternGlass = new THREE.Mesh(
      createBeveledPrismGeometry(0.054, 0.05, 0.11, 6, 0.008),
      amberLanternMat
    );
    lanternGlass.position.set(0.232, 0.305, -0.265);
    const lanternBase = new THREE.Mesh(
      createBeveledPrismGeometry(0.062, 0.064, 0.036, 6, 0.008),
      brassMat
    );
    lanternBase.position.set(0.232, 0.238, -0.265);
    group.add(lanternCap, lanternGlass, lanternBase);
    addSafePackStraps();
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
        accessoryPalette.isCustom ? canvasMat : creamMat
      );
      wing.position.set(side * 0.195, 0.31, -0.272);
      wing.rotation.z = side * -0.32;
      wing.rotation.y = side * 0.22;
      wing.castShadow = true;
      group.add(wing);
    }
    addSafePackStraps();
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
 * Builds crisp beveled head-mounted and chest-mounted accessories aligned to the compact rig
 * across all 10 options.
 */
function buildAccessoryMeshes(
  accessory: AvatarAppearance['accessory'],
  finish: MaterialFinishOption,
  accessoryPalette: ResolvedAccessoryPalette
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

  const custom = accessoryPalette.isCustom;
  const brassMat = makeMat(
    custom ? accessoryPalette.accentHex : '#d4a64a',
    finish.trimRoughness,
    finish.trimMetalness,
    true
  );
  const leatherMat = makeMat(
    custom ? accessoryPalette.shadeHex : '#6e4528',
    0.84,
    0.06,
    true
  );

  if (accessory === 'wind-goggles') {
    // Contoured 12-column elliptical goggle strap hugging the skull cleanly (no rectangular shelf overhang)
    const band = new THREE.Mesh(
      createContouredHeadbandRingGeometry(0.232, 0.22, 0.234, 0.042, 0.024, 0.007),
      leatherMat
    );
    band.position.set(0, 0.132, -0.004);
    headAcc.add(band);

    const lensMat = makeMat(
      custom ? accessoryPalette.primaryHex : '#4ab5aa',
      0.78,
      0.06,
      true
    );
    for (const side of [-1, 1] as const) {
      const rim = new THREE.Mesh(
        createBeveledPrismGeometry(0.066, 0.066, 0.046, 8, 0.01),
        brassMat
      );
      rim.rotation.set(Math.PI / 2, 0, side * -0.14);
      rim.position.set(side * 0.082, 0.134, 0.214);
      headAcc.add(rim);

      const lens = new THREE.Mesh(
        createBeveledPrismGeometry(0.048, 0.048, 0.052, 8, 0.008),
        lensMat
      );
      lens.rotation.set(Math.PI / 2, 0, side * -0.14);
      lens.position.set(side * 0.082, 0.134, 0.218);
      headAcc.add(lens);
    }
  } else if (accessory === 'scholar-glasses') {
    const frameMat = makeMat(
      custom ? accessoryPalette.shadeHex : '#2d3742',
      0.78,
      0.1,
      true
    );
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
    const hatMat = makeAccessoryClothMat(
      custom ? accessoryPalette.shadeHex : '#8d6542',
      custom ? accessoryPalette.primaryHex : '#63452b',
      accessoryPalette.accentHex,
      finish
    );
    const bandMat = makeAccessoryClothMat(
      custom ? accessoryPalette.primaryHex : '#3a6e4c',
      custom ? accessoryPalette.shadeHex : '#254a32',
      accessoryPalette.accentHex,
      finish
    );
    const brim = new THREE.Mesh(
      createBeveledPrismGeometry(0.35, 0.37, 0.034, 10, 0.01),
      hatMat
    );
    brim.position.set(0, 0.214, -0.008);
    brim.rotation.x = -0.1;
    brim.castShadow = true;
    const crown = new THREE.Mesh(
      createBeveledPrismGeometry(0.192, 0.238, 0.168, 8, 0.024),
      hatMat
    );
    crown.position.set(0, 0.296, -0.018);
    crown.rotation.x = -0.1;
    crown.castShadow = true;
    const ribbon = new THREE.Mesh(
      createBeveledPrismGeometry(0.24, 0.246, 0.042, 8, 0.008),
      bandMat
    );
    ribbon.position.set(0, 0.238, -0.012);
    ribbon.rotation.x = -0.1;
    headAcc.add(brim, crown, ribbon);
  } else if (accessory === 'workshop-beret') {
    const beretMat = makeAccessoryClothMat(
      custom ? accessoryPalette.primaryHex : '#7d353c',
      custom ? accessoryPalette.shadeHex : '#4f2025',
      accessoryPalette.accentHex,
      finish
    );
    const rimMat = makeMat(
      custom ? accessoryPalette.shadeHex : '#4f2025',
      0.9,
      0.03,
      true
    );
    const beretRim = new THREE.Mesh(
      createBeveledPrismGeometry(0.218, 0.222, 0.04, 10, 0.01),
      rimMat
    );
    beretRim.position.set(0.014, 0.208, -0.012);
    beretRim.rotation.set(-0.08, 0, -0.16);
    const beretBody = new THREE.Mesh(
      createBeveledPrismGeometry(0.27, 0.228, 0.092, 10, 0.026, 1.05, 0.96),
      beretMat
    );
    beretBody.position.set(0.032, 0.258, -0.018);
    beretBody.rotation.set(-0.08, 0, -0.16);
    beretBody.castShadow = true;
    const stem = new THREE.Mesh(
      createBeveledPrismGeometry(0.017, 0.021, 0.044, 6, 0.005),
      rimMat
    );
    stem.position.set(0.044, 0.314, -0.022);
    stem.rotation.z = -0.2;
    const pin = new THREE.Mesh(
      createBeveledPrismGeometry(0.022, 0.022, 0.014, 6, 0.004),
      brassMat
    );
    pin.rotation.x = Math.PI / 2;
    pin.position.set(-0.104, 0.254, 0.162);
    headAcc.add(beretRim, beretBody, stem, pin);
  } else if (accessory === 'crystal-earrings') {
    const crystalMat = makeMat(
      custom ? accessoryPalette.primaryHex : '#45bfb5',
      0.76,
      0.08,
      true
    );
    for (const side of [-1, 1] as const) {
      const stud = new THREE.Mesh(
        createBeveledPrismGeometry(0.014, 0.014, 0.014, 6, 0.003),
        brassMat
      );
      stud.position.set(side * 0.214, -0.042, -0.004);
      const drop = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), crystalMat);
      drop.scale.set(0.75, 1.55, 0.75);
      drop.position.set(side * 0.218, -0.078, -0.004);
      headAcc.add(stud, drop);
    }
  } else if (accessory === 'headband') {
    const clothBandMat = makeAccessoryClothMat(
      custom ? accessoryPalette.primaryHex : '#c4583c',
      custom ? accessoryPalette.shadeHex : '#883a26',
      accessoryPalette.accentHex,
      finish
    );
    // Contoured 12-column elliptical headband wrapping tightly around forehead & temples
    const band = new THREE.Mesh(
      createContouredHeadbandRingGeometry(0.23, 0.218, 0.232, 0.046, 0.024, 0.007),
      clothBandMat
    );
    band.position.set(0, 0.118, -0.004);
    band.castShadow = true;
    headAcc.add(band);

    const emblem = new THREE.Mesh(
      createBeveledBoxGeometry(0.082, 0.038, 0.02, 0.005),
      brassMat
    );
    emblem.position.set(0, 0.119, 0.22);
    headAcc.add(emblem);

    // Compact rear cloth knot + short softly draped ribbon tails at nape
    const knot = new THREE.Mesh(
      createBeveledBoxGeometry(0.058, 0.044, 0.036, 0.01),
      clothBandMat
    );
    knot.position.set(0, 0.114, -0.236);
    headAcc.add(knot);
    for (const side of [-1, 1] as const) {
      const tail = new THREE.Mesh(
        createBeveledBoxGeometry(0.034, 0.095, 0.016, 0.004, 1.0, 1.0, 0.75, 0.9),
        clothBandMat
      );
      tail.position.set(side * 0.026, 0.068, -0.246);
      tail.rotation.set(0.24, 0, side * -0.22);
      headAcc.add(tail);
    }
  } else if (accessory === 'dario-compass') {
    for (const side of [-1, 1] as const) {
      const lanyard = new THREE.Mesh(
        createBeveledBoxGeometry(0.016, 0.152, 0.012, 0.003),
        leatherMat
      );
      lanyard.position.set(side * 0.041, 0.422, 0.166);
      lanyard.rotation.set(-0.08, 0, side * -0.55);
      chestAcc.add(lanyard);
    }

    compassMesh = new THREE.Group();
    compassMesh.position.set(0, 0.358, 0.172);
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
      makeMat(custom ? accessoryPalette.primaryHex : '#2b5c66', 0.84, 0.04, true)
    );
    dial.rotation.x = Math.PI / 2;
    dial.position.set(0, -0.058, 0);
    const needle = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), brassMat);
    needle.scale.set(0.58, 1.44, 0.48);
    needle.position.set(0, -0.058, 0.017);
    compassMesh.add(bail, body, dial, needle);
    chestAcc.add(compassMesh);
  } else if (accessory === 'bandana-neckerchief') {
    const bandanaMat = makeAccessoryClothMat(
      custom ? accessoryPalette.primaryHex : '#b84539',
      custom ? accessoryPalette.shadeHex : '#7d2c24',
      accessoryPalette.accentHex,
      finish
    );
    const trimMat = makeMat(
      custom ? accessoryPalette.accentHex : '#f0d8a8',
      finish.roughness,
      0.02,
      true
    );
    const neckWrap = new THREE.Mesh(
      createBeveledPrismGeometry(0.195, 0.215, 0.082, 8, 0.018, 1.08, 0.96),
      bandanaMat
    );
    neckWrap.position.set(0, 0.506, 0.008);
    neckWrap.castShadow = true;
    chestAcc.add(neckWrap);

    // Triangular folded bandana front point
    const frontTriangle = new THREE.Mesh(
      createBeveledBoxGeometry(0.24, 0.165, 0.034, 0.01, 1.0, 1, 0.22, 1),
      bandanaMat
    );
    frontTriangle.position.set(0, 0.415, 0.194);
    frontTriangle.rotation.x = -0.14;
    frontTriangle.castShadow = true;
    chestAcc.add(frontTriangle);

    const trimStripe = new THREE.Mesh(
      createBeveledBoxGeometry(0.17, 0.022, 0.018, 0.004),
      trimMat
    );
    trimStripe.position.set(0, 0.445, 0.21);
    chestAcc.add(trimStripe);

    const backKnot = new THREE.Mesh(
      createBeveledBoxGeometry(0.072, 0.054, 0.044, 0.012),
      bandanaMat
    );
    backKnot.position.set(0, 0.495, -0.165);
    chestAcc.add(backKnot);
  } else if (accessory === 'green-scarf') {
    const scarfMat = makeAccessoryClothMat(
      custom ? accessoryPalette.primaryHex : '#3ca34b',
      custom ? accessoryPalette.shadeHex : '#267332',
      accessoryPalette.accentHex,
      finish
    );
    const scarfAccent = makeMat(
      custom ? accessoryPalette.shadeHex : '#267332',
      finish.roughness,
      0.04,
      true
    );
    const wrap = new THREE.Mesh(
      createBeveledPrismGeometry(0.212, 0.228, 0.102, 8, 0.022, 1.08, 0.98),
      scarfMat
    );
    wrap.position.set(0, 0.514, 0.008);
    wrap.castShadow = true;
    chestAcc.add(wrap);

    const tailLong = new THREE.Mesh(
      createBeveledBoxGeometry(0.122, 0.33, 0.042, 0.01),
      scarfMat
    );
    tailLong.position.set(0.112, 0.375, -0.174);
    tailLong.rotation.set(0.24, 0, -0.14);
    tailLong.castShadow = true;
    const tailShort = new THREE.Mesh(
      createBeveledBoxGeometry(0.098, 0.235, 0.038, 0.01),
      scarfAccent
    );
    tailShort.position.set(0.045, 0.42, -0.186);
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
  skinMat.vertexColors = true;
  const skinShadeMat = makeMat('#d9a681', 0.86, 0.02, true);
  const noseMat = makeMat('#e9a68a', 0.82, 0.02, true);
  const lipUpperMat = makeMat('#b87464', 0.84, 0.02, true);
  const lipLowerMat = makeMat('#c98676', 0.82, 0.02, true);
  const scleraMat = makeMat('#181b22', 0.84, 0.02, true);
  const eyeMat = makeMat('#1f2822', 0.78, 0.04, true);
  const pupilMat = makeMat('#111318', 0.8, 0.02, true);
  const catchlightMat = makeMat('#f8f9fa', 0.74, 0.02, true);
  const browMat = makeMat('#252830', 0.86, 0.02, true);
  const sleeveMat = makeMat('#2c3138', 0.86, 0.04, true);
  const bracerMat = makeMat('#694024', 0.84, 0.05, true);
  const pantsMat = makeMat('#3b4652', 0.88, 0.04, true);
  pantsMat.vertexColors = true;

  // Pelvis core anchored deeply inside waist belt and upper thighs (with subtle facet shading)
  const pelvis = new THREE.Mesh(
    applySubtleFacetShading(createBeveledBoxGeometry(0.42, 0.165, 0.295, 0.048), 0.05),
    pantsMat
  );
  pelvis.position.set(0, -0.006, 0);
  pelvis.castShadow = true;
  hipsGroup.add(pelvis);

  // Waist belt & side pouch slot mounted directly on hipsGroup with intermediate spine blend
  const waistSlot = new THREE.Group();
  waistSlot.name = 'Slot_MitoWaist';
  waistSlot.position.set(0, TORSO_BASE_Y, 0);
  waistSlot.rotation.order = 'YXZ';
  hipsGroup.add(waistSlot);

  // Articulated Upper-Body Torso Group (child of hipsGroup at y = +0.03, YXZ order for crisp counter-twist)
  const torsoGroup = new THREE.Group();
  torsoGroup.name = 'MitoTorso';
  torsoGroup.position.set(0, TORSO_BASE_Y, 0);
  torsoGroup.rotation.order = 'YXZ';
  hipsGroup.add(torsoGroup);

  // Articulated Neck Group (base of neck at torso y = 0.455, YXZ order for natural cervical bend & twist)
  const neckGroup = new THREE.Group();
  neckGroup.name = 'MitoNeckGroup';
  neckGroup.position.set(0, 0.455, -0.004);
  neckGroup.rotation.order = 'YXZ';
  torsoGroup.add(neckGroup);

  // Sleek visible neck deeply anchored into both torso and head base
  const neck = new THREE.Mesh(
    applySubtleFacetShading(buildFacetedNeckGeometry(), 0.032),
    skinMat
  );
  neck.name = 'MitoNeck';
  neck.position.set(0, 0, 0);
  neck.castShadow = true;
  neck.receiveShadow = true;
  neckGroup.add(neck);

  // Articulated Head Group
  const headGroup = new THREE.Group();
  headGroup.name = 'MitoHead';
  headGroup.position.set(0, HEAD_BASE_Y - 0.5, 0.004);
  headGroup.rotation.order = 'YXZ';
  neckGroup.add(headGroup);

  // 1) Sculpted faceted head + outer ears supporting 5 face shapes (1 draw call)
  let currentFaceShape: FaceShapeId = initialAppearance.faceShape ?? FACE_SHAPE_DEFAULT;
  const headMesh = new THREE.Mesh(buildFacetedHeadGeometry(currentFaceShape), skinMat);
  headMesh.name = 'MitoSculptedHead';
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  // 2) Recessed beveled inner ear conchae (1 draw call)
  const innerEarsMesh = new THREE.Mesh(buildFacetedInnerEarsGeometry(), skinShadeMat);
  innerEarsMesh.name = 'MitoInnerEars';
  headGroup.add(innerEarsMesh);

  // 3) Refined sculpted nose with nasal bridge & soft tip (1 draw call)
  const noseMesh = new THREE.Mesh(buildPrismaticNoseGeometry(), noseMat);
  noseMesh.name = 'MitoPrismaticNose';
  noseMesh.castShadow = false;
  noseMesh.receiveShadow = true;
  headGroup.add(noseMesh);

  // 4) Iconic minimalist dark stylized Low Poly eyes (References 7, 8 & 9: zero googly white sclera!)
  const scleraGeos: THREE.BufferGeometry[] = [];
  const irisGeos: THREE.BufferGeometry[] = [];
  const pupilGeos: THREE.BufferGeometry[] = [];
  const catchlightGeos: THREE.BufferGeometry[] = [];
  const eyelidPivots: THREE.Group[] = [];

  for (const side of [-1, 1] as const) {
    const cx = side * EYE_X;
    const cz = EYE_Z - 0.005;
    const yaw = side * 0.2;

    // Subtle dark orbital rim behind eye (replaces giant white sclera completely)
    const rim = new THREE.SphereGeometry(0.0255, 10, 8);
    rim.scale(0.88, 1.12, 0.42);
    rim.rotateY(yaw);
    rim.translate(cx, 0, cz - 0.002);
    scleraGeos.push(finalizeFacetedGeometry(rim));

    // Rich dark oval eye subtly tinted by selected eyeColor (charming Ref 7 & 8 look)
    const iris = new THREE.SphereGeometry(0.0235, 10, 8);
    iris.scale(0.84, 1.08, 0.44);
    iris.rotateY(yaw);
    iris.translate(cx, 0, cz + 0.001);
    irisGeos.push(finalizeFacetedGeometry(iris));

    // Deep glossy-matte dark center
    const pupil = new THREE.SphereGeometry(0.0155, 8, 6);
    pupil.scale(0.82, 1.04, 0.36);
    pupil.rotateY(yaw);
    pupil.translate(cx, 0, cz + 0.005);
    pupilGeos.push(finalizeFacetedGeometry(pupil));

    // Single crisp micro-catchlight in upper-right quadrant (Ref 8 origami mage charm)
    const mainCatch = new THREE.SphereGeometry(0.0054, 6, 5);
    mainCatch.scale(1.0, 1.0, 0.5);
    mainCatch.translate(0.006, 0.008, 0.0105);
    mainCatch.rotateY(yaw);
    mainCatch.translate(cx, 0, cz);
    catchlightGeos.push(finalizeFacetedGeometry(mainCatch));

    // Lightweight blink pivot kept for rig API & animation parity (actual blink scales eyeCluster smoothly)
    const eyelidPivot = new THREE.Group();
    eyelidPivot.name = side === -1 ? 'MitoLeftEyelidPivot' : 'MitoRightEyelidPivot';
    eyelidPivot.position.set(cx, EYE_Y + 0.024, cz);
    eyelidPivot.rotation.order = 'YXZ';
    eyelidPivot.rotation.y = yaw;
    eyelidPivot.rotation.x = EYELID_OPEN_ROT_X;
    headGroup.add(eyelidPivot);
    eyelidPivots.push(eyelidPivot);
  }

  const eyeClusterGroup = new THREE.Group();
  eyeClusterGroup.name = 'MitoEyeCluster';
  eyeClusterGroup.position.y = EYE_Y;

  const scleraMesh = new THREE.Mesh(mergeStaticGeometries(scleraGeos), scleraMat);
  scleraMesh.name = 'MitoEyeSclerae';
  const irisMesh = new THREE.Mesh(mergeStaticGeometries(irisGeos), eyeMat);
  irisMesh.name = 'MitoEyeIrises';
  const pupilMesh = new THREE.Mesh(mergeStaticGeometries(pupilGeos), pupilMat);
  pupilMesh.name = 'MitoEyePupils';
  const catchlightMesh = new THREE.Mesh(
    mergeStaticGeometries(catchlightGeos),
    catchlightMat
  );
  catchlightMesh.name = 'MitoEyeCatchlights';
  const eyeGazeGroup = new THREE.Group();
  eyeGazeGroup.name = 'MitoEyeGaze';
  eyeGazeGroup.add(irisMesh, pupilMesh, catchlightMesh);
  eyeClusterGroup.add(scleraMesh, eyeGazeGroup);
  headGroup.add(eyeClusterGroup);

  // 5) Gentle sculpted smiling mouth (3-segment arched upper lip + curved lower lip)
  const UPPER_LIP_BASE_Y = -0.088;
  const LOWER_LIP_BASE_Y = -0.098;
  const upperLipCenter = createBeveledBoxGeometry(0.036, 0.01, 0.016, 0.003);
  const upperLipLeft = createBeveledBoxGeometry(0.024, 0.009, 0.014, 0.0025);
  upperLipLeft.rotateZ(-0.22);
  upperLipLeft.rotateY(-0.22);
  upperLipLeft.translate(-0.024, 0.003, -0.003);
  const upperLipRight = createBeveledBoxGeometry(0.024, 0.009, 0.014, 0.0025);
  upperLipRight.rotateZ(0.22);
  upperLipRight.rotateY(0.22);
  upperLipRight.translate(0.024, 0.003, -0.003);
  const upperLipMesh = new THREE.Mesh(
    mergeStaticGeometries([upperLipCenter, upperLipLeft, upperLipRight]),
    lipUpperMat
  );
  upperLipMesh.name = 'MitoUpperLip';
  upperLipMesh.position.set(0, UPPER_LIP_BASE_Y, 0.176);

  const lowerLipGeo = createBeveledBoxGeometry(
    0.048,
    0.012,
    0.015,
    0.0035,
    1.0,
    1.0,
    0.78,
    0.85
  );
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
  ): {
    arm: THREE.Group;
    forearm: THREE.Group;
    hand: THREE.Group;
    upperArmMesh: THREE.Mesh;
    lowerArm: THREE.Mesh;
    bracerMesh: THREE.Mesh;
  } => {
    const arm = new THREE.Group();
    arm.name = side === -1 ? 'MitoLeftArm' : 'MitoRightArm';
    arm.position.set(side * SHOULDER_X, SHOULDER_Y, 0);
    // Outward sturdy heroic hang clear of wide belt & jacket flaps
    arm.rotation.z = side * ARM_OUTWARD_Z;

    // Merged gently sloped deltoid shoulder cap (tucked cleanly into torso, zero 90-degree step) + tapered sleeve (1 DC)
    const capGeo = createFacetedLimbLoftGeometry([
      { y: -0.044, rx: 0.056, rz: 0.058 },
      { y: -0.002, rx: 0.058, rz: 0.06 },
      { y: 0.028, rx: 0.042, rz: 0.044 },
      { y: 0.044, rx: 0.022, rz: 0.024 },
    ]);
    capGeo.rotateZ(side * 0.24);
    capGeo.translate(side * -0.024, -0.006, 0);
    const sleeveGeo = createFacetedLimbLoftGeometry([
      { y: -0.24, rx: 0.049, rz: 0.051 },
      { y: -0.135, rx: 0.054, rz: 0.056 },
      { y: -0.022, rx: 0.057, rz: 0.059 },
    ]);
    const upperArmMesh = new THREE.Mesh(
      mergeStaticGeometries([capGeo, sleeveGeo]),
      sleeveMat
    );
    upperArmMesh.castShadow = true;
    upperArmMesh.receiveShadow = true;
    arm.add(upperArmMesh);

    const forearm = new THREE.Group();
    forearm.name = side === -1 ? 'MitoLeftForearm' : 'MitoRightForearm';
    forearm.position.set(0, -0.228, 0);
    arm.add(forearm);

    // Sleek tapered faceted forearm skin with subtle facet shading
    const lowerArm = new THREE.Mesh(
      applySubtleFacetShading(
        createFacetedLimbLoftGeometry([
          { y: -0.192, rx: 0.032, rz: 0.034 },
          { y: -0.108, rx: 0.04, rz: 0.043 },
          { y: 0.012, rx: 0.048, rz: 0.05 },
        ]),
        0.034
      ),
      skinMat
    );
    lowerArm.castShadow = true;
    lowerArm.receiveShadow = true;
    forearm.add(lowerArm);

    // Subtle rolled sleeve cuff at elbow + trim wrist cuff/watch band (merged 1 DC)
    const elbowCuffGeo = createFacetedLimbLoftGeometry([
      { y: -0.036, rx: 0.056, rz: 0.058 },
      { y: 0.008, rx: 0.06, rz: 0.062 },
      { y: 0.022, rx: 0.053, rz: 0.055 },
    ]);
    const wristBracerGeo = createFacetedLimbLoftGeometry([
      { y: -0.178, rx: 0.039, rz: 0.041 },
      { y: -0.158, rx: 0.042, rz: 0.044 },
      { y: -0.142, rx: 0.039, rz: 0.041 },
    ]);
    const bracerMesh = new THREE.Mesh(
      mergeStaticGeometries([elbowCuffGeo, wristBracerGeo]),
      bracerMat
    );
    bracerMesh.castShadow = true;
    forearm.add(bracerMesh);

    // Slender hand anchored cleanly at wrist with subtle facet shading
    const hand = new THREE.Group();
    hand.name = side === -1 ? 'MitoLeftHand' : 'MitoRightHand';
    hand.position.set(0, -0.192, 0.002);
    hand.rotation.z = side * -0.06;

    const handMesh = new THREE.Mesh(
      applySubtleFacetShading(buildFacetedHandGeometry(side), 0.03),
      skinMat
    );
    handMesh.name = side === -1 ? 'MitoLeftHandMesh' : 'MitoRightHandMesh';
    handMesh.castShadow = true;
    handMesh.receiveShadow = true;
    hand.add(handMesh);

    forearm.add(hand);

    return { arm, forearm, hand, upperArmMesh, lowerArm, bracerMesh };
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

  // Articulated Balanced Detailed Legs (fuller cargo trousers + side pocket + knee crease + rolled cuff -> grounded shoe at Y = 0.00)
  const buildLeg = (
    side: -1 | 1
  ): {
    leg: THREE.Group;
    shin: THREE.Group;
    footSlot: THREE.Group;
    thigh: THREE.Mesh;
    calf: THREE.Mesh;
  } => {
    const leg = new THREE.Group();
    leg.name = side === -1 ? 'MitoLeftLeg' : 'MitoRightLeg';
    leg.position.set(side * 0.098, -0.02, 0);

    // Sculpted trouser thigh with natural volume + integrated faceted cargo side pocket & flap (1 DC)
    const thighShaftGeo = createFacetedLimbLoftGeometry([
      { y: -0.292, rx: 0.068, rz: 0.072, zOffset: 0.004 },
      { y: -0.19, rx: 0.078, rz: 0.082, zOffset: 0.002 },
      { y: -0.07, rx: 0.086, rz: 0.089, zOffset: 0 },
      { y: 0.036, rx: 0.084, rz: 0.085, zOffset: 0 },
    ]);
    const cargoPocketGeo = createBeveledBoxGeometry(
      0.028,
      0.096,
      0.086,
      0.006,
      0.94,
      0.96,
      1.04,
      1.02
    );
    cargoPocketGeo.translate(side * 0.076, -0.165, 0.004);
    const cargoFlapGeo = createBeveledBoxGeometry(0.032, 0.026, 0.09, 0.005);
    cargoFlapGeo.translate(side * 0.078, -0.118, 0.004);

    const thigh = new THREE.Mesh(
      applySubtleFacetShading(
        mergeStaticGeometries([thighShaftGeo, cargoPocketGeo, cargoFlapGeo]),
        0.058
      ),
      pantsMat
    );
    thigh.castShadow = true;
    thigh.receiveShadow = true;
    leg.add(thigh);

    const shin = new THREE.Group();
    shin.name = side === -1 ? 'MitoLeftShin' : 'MitoRightShin';
    shin.position.set(0, -0.285, 0);
    leg.add(shin);

    // Sculpted knee -> fuller trouser calf -> rolled trouser cuff -> clean ankle tucking into shoe (1 DC)
    const calfShaftGeo = createFacetedLimbLoftGeometry([
      { y: -0.28, rx: 0.048, rz: 0.052, zOffset: -0.005 },
      { y: -0.205, rx: 0.06, rz: 0.064, zOffset: -0.006 },
      { y: -0.1, rx: 0.069, rz: 0.073, zOffset: -0.003 },
      { y: 0.028, rx: 0.066, rz: 0.069, zOffset: 0.003 },
    ]);
    const rolledCuffGeo = createFacetedLimbLoftGeometry([
      { y: -0.242, rx: 0.064, rz: 0.068, zOffset: -0.005 },
      { y: -0.222, rx: 0.069, rz: 0.073, zOffset: -0.005 },
      { y: -0.2, rx: 0.065, rz: 0.069, zOffset: -0.005 },
    ]);
    const calf = new THREE.Mesh(
      applySubtleFacetShading(
        mergeStaticGeometries([calfShaftGeo, rolledCuffGeo]),
        0.058
      ),
      pantsMat
    );
    calf.castShadow = true;
    calf.receiveShadow = true;
    shin.add(calf);

    // Foot slot placed at y = -0.355 relative to knee -> 0.66 - 0.02 - 0.285 - 0.355 = 0.000 EXACT flush!
    const footSlot = new THREE.Group();
    footSlot.name = side === -1 ? 'Slot_MitoLeftFoot' : 'Slot_MitoRightFoot';
    footSlot.position.set(0, -0.355, 0);
    shin.add(footSlot);

    return { leg, shin, footSlot, thigh, calf };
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
  let loopingEmote: MitoEmoteId | null = null;
  let emoteLoopPhase = 0;
  let emoteBlend = 0;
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

  // Active anatomical proportions (updated immediately when appearance changes)
  let activeProps = computeAnatomicalProportions(
    initialAppearance.bodyHeight,
    initialAppearance.bodyBuild,
    initialAppearance.bodySilhouette
  );

  const applyProportions = (props: AnatomicalProportions) => {
    activeProps = props;

    hipsGroup.position.y = props.hipsBaseY;
    pelvis.scale.set(props.pelvisScaleX, 1, props.torsoScaleZ);
    waistSlot.scale.set(props.pelvisScaleX, 1, props.torsoScaleZ);

    outfitSlot.scale.set(props.torsoScaleX, props.torsoScaleY, props.torsoScaleZ);
    accessorySlot.scale.set(props.torsoScaleX, props.torsoScaleY, props.torsoScaleZ);
    backGearSlot.position.set(0, props.backGearOffsetY, props.backGearOffsetZ);
    backGearSlot.scale.set(
      props.backGearScaleX,
      props.backGearScaleY,
      props.backGearScaleZ
    );

    neckGroup.position.y = props.neckOffsetY;
    neck.scale.set(props.neckScaleXZ, props.neckScaleY, props.neckScaleXZ);
    headGroup.position.y = props.headOffsetY;
    headGroup.scale.set(props.headScaleX, props.headScaleY, props.headScaleXZ);

    for (const [side, armRig] of [[-1, leftArmRig] as const, [1, rightArmRig] as const]) {
      armRig.arm.position.set(side * props.shoulderX, props.shoulderY, 0);
      armRig.arm.rotation.z = side * props.armOutwardZ;
      armRig.upperArmMesh.scale.set(
        props.limbScaleXZ,
        props.armScaleY,
        props.limbScaleXZ
      );
      armRig.forearm.position.y = props.forearmOffsetY;
      armRig.lowerArm.scale.set(props.limbScaleXZ, props.armScaleY, props.limbScaleXZ);
      armRig.bracerMesh.scale.set(props.limbScaleXZ, props.armScaleY, props.limbScaleXZ);
      armRig.hand.position.y = props.handOffsetY;
      armRig.hand.scale.setScalar(props.handScale);
    }

    for (const [side, legRig] of [[-1, leftLegRig] as const, [1, rightLegRig] as const]) {
      legRig.leg.position.set(side * props.legOffsetX, -0.02, 0);
      legRig.thigh.scale.set(props.limbScaleXZ, props.legScaleY, props.limbScaleXZ);
      legRig.shin.position.y = props.shinOffsetY;
      legRig.calf.scale.set(props.limbScaleXZ, props.legScaleY, props.limbScaleXZ);
      legRig.footSlot.position.y = props.footOffsetY;
      legRig.footSlot.scale.set(props.footScaleXZ, props.footScaleY, props.footScaleXZ);
    }
  };

  const rebuildModularParts = (appearance: AvatarAppearance) => {
    const skin = findSwatch(SKIN_TONE_OPTIONS, appearance.skinTone);
    const hairColor = findSwatch(HAIR_COLOR_OPTIONS, appearance.hairColor);
    const eyeColor = findSwatch(EYE_COLOR_OPTIONS, appearance.eyeColor);
    const outfitPalette = resolveOutfitPalette(appearance.outfit, appearance.outfitColor);
    const accessoryPalette = resolveAccessoryPalette(appearance.accessoryColor);
    const pants = findSwatch(PANTS_COLOR_OPTIONS, appearance.pantsColor);
    const footwear = findSwatch(FOOTWEAR_OPTIONS, appearance.footwear);
    const finish = findSwatch(MATERIAL_FINISH_OPTIONS, appearance.materialFinish);

    skinMat.color.set(skin.primaryHex);
    skinShadeMat.color.set(skin.shadeHex);
    // Subtle natural nose tint (blends seamlessly into face like Refs 7 & 8)
    noseMat.color.set(skin.primaryHex).lerp(_rosyNoseTint, 0.14);
    lipUpperMat.color.set(skin.shadeHex).lerp(_lipTint, 0.22);
    lipLowerMat.color.set(skin.primaryHex).lerp(_lipTint, 0.14);
    browMat.color.set(hairColor.shadeHex);
    // Deep ink eye subtly tinted by selected eyeColor (Ref 7 & 8 charming dark Low Poly eyes)
    eyeMat.color.set('#1a1c24').lerp(new THREE.Color(eyeColor.primaryHex), 0.26);

    pantsMat.color.set(pants.primaryHex);

    // Swap sculpted head geometry cleanly when faceShape changes (0 GPU leaks)
    const nextFaceShape = appearance.faceShape ?? FACE_SHAPE_DEFAULT;
    if (nextFaceShape !== currentFaceShape) {
      const oldHeadGeo = headMesh.geometry;
      headMesh.geometry = buildFacetedHeadGeometry(nextFaceShape);
      oldHeadGeo.dispose();
      currentFaceShape = nextFaceShape;
    }

    // Eyebrows & facial features
    clearGroup(eyebrowSlot);
    const builtBrows = buildEyebrowsMesh(appearance.eyebrowStyle, browMat);
    batchSolidGroupMeshes(builtBrows);
    eyebrowSlot.add(builtBrows);

    clearGroup(facialFeatureSlot);
    const builtFeature = buildFacialFeatureMesh(
      appearance.facialFeature,
      hairColor.primaryHex,
      hairColor.shadeHex
    );
    batchSolidGroupMeshes(builtFeature);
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
    batchSolidGroupMeshes(
      builtHair.group,
      builtHair.ponytailGroup ? new Set([builtHair.ponytailGroup]) : undefined
    );
    if (builtHair.ponytailGroup) {
      batchSolidGroupMeshes(builtHair.ponytailGroup);
    }
    hairSlot.add(builtHair.group);
    activePonytail = builtHair.ponytailGroup;

    // Outfit & Waist slots (belt/pouch follow hipsGroup; jacket/chest follow torsoGroup)
    clearGroup(outfitSlot);
    clearGroup(waistSlot);
    const builtOutfit = buildOutfitMesh(
      appearance.outfit,
      outfitPalette.primaryHex,
      outfitPalette.shadeHex,
      outfitPalette.accentHex,
      appearance.outfitPattern,
      finish
    );
    batchSolidGroupMeshes(builtOutfit.torsoGroup);
    batchSolidGroupMeshes(builtOutfit.waistGroup);
    outfitSlot.add(builtOutfit.torsoGroup);
    waistSlot.add(builtOutfit.waistGroup);

    // Coordinate sleeve & bracer materials cleanly with the active outfit + dye + pattern
    if (sleeveMat.map) {
      sleeveMat.map.dispose();
      sleeveMat.map = null;
    }
    const sleeveMatchesMainCloth =
      builtOutfit.sleeveHex.toLowerCase() === outfitPalette.primaryHex.toLowerCase();
    const sleeveTex = sleeveMatchesMainCloth
      ? createProceduralFabricTexture({
          pattern: appearance.outfitPattern,
          finish: finish.id,
          primaryHex: builtOutfit.sleeveHex,
          shadeHex: outfitPalette.shadeHex,
          accentHex: outfitPalette.accentHex,
          repeatX: 1.5,
          repeatY: 1.5,
        })
      : createAccessoryFabricTexture(
          finish.id,
          builtOutfit.sleeveHex,
          outfitPalette.shadeHex,
          outfitPalette.accentHex
        );
    if (sleeveTex) {
      sleeveMat.color.set('#ffffff');
      sleeveMat.map = sleeveTex;
    } else {
      sleeveMat.color.set(builtOutfit.sleeveHex);
    }
    sleeveMat.roughness = Math.max(0.74, finish.roughness);
    sleeveMat.metalness = Math.min(0.12, finish.metalness);
    sleeveMat.flatShading = true;
    sleeveMat.needsUpdate = true;

    bracerMat.color.set(builtOutfit.bracerHex);
    bracerMat.roughness = Math.max(0.76, Math.min(0.94, finish.roughness + 0.02));
    bracerMat.needsUpdate = true;

    // Articulated Footwear slots (mounted inside leftShin and rightShin, mirrored buckles + skin foot core)
    clearGroup(leftLegRig.footSlot);
    clearGroup(rightLegRig.footSlot);
    const builtLeftFoot = buildSingleFootwearMesh(
      appearance.footwear,
      footwear.primaryHex,
      footwear.shadeHex,
      finish,
      skin.primaryHex,
      -1
    );
    batchSolidGroupMeshes(builtLeftFoot);
    leftLegRig.footSlot.add(builtLeftFoot);

    const builtRightFoot = buildSingleFootwearMesh(
      appearance.footwear,
      footwear.primaryHex,
      footwear.shadeHex,
      finish,
      skin.primaryHex,
      1
    );
    batchSolidGroupMeshes(builtRightFoot);
    rightLegRig.footSlot.add(builtRightFoot);

    // Back gear slot (outfit-aware harness clearance + accessory palette harmony)
    activeCapePanel = null;
    clearGroup(backGearSlot);
    const builtBackGear = buildBackGearMesh(
      appearance.backGear,
      finish,
      appearance.outfit,
      accessoryPalette
    );
    batchSolidGroupMeshes(
      builtBackGear.group,
      builtBackGear.capePanel ? new Set([builtBackGear.capePanel]) : undefined
    );
    backGearSlot.add(builtBackGear.group);
    activeCapePanel = builtBackGear.capePanel;

    // Accessories (split cleanly across head & chest with custom tint + matte weave)
    activeScarfTails = [];
    activeCompass = null;
    clearGroup(headAccessorySlot);
    clearGroup(accessorySlot);
    const builtAcc = buildAccessoryMeshes(appearance.accessory, finish, accessoryPalette);
    batchSolidGroupMeshes(builtAcc.headGroup);
    const skipAcc = new Set<THREE.Object3D>([
      ...builtAcc.scarfTails,
      ...(builtAcc.compassMesh ? [builtAcc.compassMesh] : []),
    ]);
    if (builtAcc.compassMesh) {
      batchSolidGroupMeshes(builtAcc.compassMesh);
    }
    batchSolidGroupMeshes(builtAcc.chestGroup, skipAcc);
    headAccessorySlot.add(builtAcc.headGroup);
    accessorySlot.add(builtAcc.chestGroup);
    activeScarfTails = builtAcc.scarfTails;
    activeCompass = builtAcc.compassMesh;

    applyProportions(
      computeAnatomicalProportions(
        appearance.bodyHeight,
        appearance.bodyBuild,
        appearance.bodySilhouette
      )
    );
  };

  rebuildModularParts(initialAppearance);

  const resetPose = () => {
    bodyRoot.position.set(0, 0, 0);
    bodyRoot.rotation.set(0, 0, 0);
    hipsGroup.position.set(0, activeProps.hipsBaseY, 0);
    hipsGroup.rotation.set(0, 0, 0);
    waistSlot.rotation.set(0, 0, 0);
    torsoGroup.position.set(0, TORSO_BASE_Y, 0);
    torsoGroup.rotation.set(0, 0, 0);
    torsoGroup.scale.set(1, 1, 1);
    neckGroup.rotation.set(0, 0, 0);
    headGroup.rotation.set(0, 0, 0);
    eyeGazeGroup.position.set(0, 0, 0);
    eyeClusterGroup.scale.set(1, 1, 1);
    eyebrowSlot.position.set(0, 0, 0);
    eyebrowSlot.rotation.set(0, 0, 0);
    upperLipMesh.position.set(0, UPPER_LIP_BASE_Y, 0.175);
    upperLipMesh.scale.set(1, 1, 1);
    lowerLipMesh.position.set(0, LOWER_LIP_BASE_Y, 0.174);
    lowerLipMesh.scale.set(1, 1, 1);
    leftArmRig.arm.position.set(-activeProps.shoulderX, activeProps.shoulderY, 0);
    rightArmRig.arm.position.set(activeProps.shoulderX, activeProps.shoulderY, 0);
    // Outward relaxed shoulder hang clear of belt & jacket flaps
    leftArmRig.arm.rotation.set(0.05, 0, -activeProps.armOutwardZ);
    rightArmRig.arm.rotation.set(0.05, 0, activeProps.armOutwardZ);
    leftArmRig.forearm.rotation.set(-0.2, 0, 0);
    rightArmRig.forearm.rotation.set(-0.2, 0, 0);
    leftArmRig.hand.rotation.set(0.04, 0.22, 0.06);
    rightArmRig.hand.rotation.set(0.04, -0.22, -0.06);
    leftLegRig.leg.rotation.set(0, 0, 0);
    rightLegRig.leg.rotation.set(0, 0, 0);
    leftLegRig.shin.rotation.set(0, 0, 0);
    rightLegRig.shin.rotation.set(0, 0, 0);
    leftLegRig.footSlot.rotation.set(0, 0, 0);
    rightLegRig.footSlot.rotation.set(0, 0, 0);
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
      loopingEmote = null;
      activeEmote = emote;
      emoteDuration =
        emote === 'wave'
          ? 1.2
          : emote === 'celebrate'
            ? 1.1
            : emote === 'think'
              ? 1.75
              : 0.65;
      emoteTimer = emoteDuration;
      if (emote === 'inspect') {
        interactTimer = emoteDuration;
      }
    },

    setLoopingEmote(emote: MitoEmoteId | null) {
      if (emote === null) {
        loopingEmote = null;
        emoteTimer = 0;
        activeEmote = null;
        return;
      }
      if (loopingEmote !== emote) {
        loopingEmote = emote;
        activeEmote = emote;
        emoteLoopPhase = 0;
        emoteTimer = 0;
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

      // Leg, Knee & Ankle articulation (heel-strike -> flat-stance -> toe-off -> swing clearance)
      const hipSwingAmp = (0.5 + blendSprint * 0.3) * blendMove;
      const kneeBendAmp = (0.72 + blendSprint * 0.42) * blendMove;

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

      // Compute ankle pitch so the sole lands heel-first, stays flat in mid-stance, pushes off on toe-off, and clears ground in swing
      const computeAnklePitch = (
        sinLeg: number,
        cosLeg: number,
        hipRot: number,
        kneeRot: number
      ): number => {
        if (blendMove <= 0.001) return 0;
        const targetWorldPitch =
          -sinLeg * (0.26 + blendSprint * 0.1) +
          Math.max(0, -sinLeg) * (0.08 + blendSprint * 0.08) -
          Math.max(0, cosLeg) * 0.06;
        const rawAnkle = (targetWorldPitch - (hipRot + kneeRot)) * blendMove;
        return Math.max(-0.58, Math.min(0.45, rawAnkle));
      };

      const leftFootRotX = computeAnklePitch(sinP, cosP, leftHipRot, leftKneeRot);
      const rightFootRotX = computeAnklePitch(-sinP, -cosP, rightHipRot, rightKneeRot);
      const naturalToeOut = 0.08 * (1 - 0.5 * blendMove);

      leftLegRig.leg.rotation.x = leftHipRot;
      rightLegRig.leg.rotation.x = rightHipRot;
      leftLegRig.leg.rotation.z = -swayWave * 0.012 * idleWeight;
      rightLegRig.leg.rotation.z = -swayWave * 0.012 * idleWeight;
      leftLegRig.shin.rotation.x = leftKneeRot;
      rightLegRig.shin.rotation.x = rightKneeRot;
      leftLegRig.footSlot.rotation.set(leftFootRotX, -naturalToeOut, 0);
      rightLegRig.footSlot.rotation.set(rightFootRotX, naturalToeOut, 0);

      // Pelvis vertical stride bounce (peaks at mid-stance cos(2p)=+1, dips at split-stance cos(2p)=-1 so feet stay grounded)
      const strideIntensity = Math.min(1, blendMove * 1.45);
      const stanceArc = 0.5 * (1 + Math.cos(stridePhase * 2));
      const strideBob = stanceArc * (0.028 + blendSprint * 0.022) * strideIntensity;
      const strideDrop = -(0.024 + blendSprint * 0.018) * strideIntensity;
      const lateralWeightShift = cosP * (0.022 + blendSprint * 0.012) * strideIntensity;
      const stopInertia =
        sprintStopTimer > 0 ? Math.sin((sprintStopTimer / 0.28) * Math.PI) * 0.14 : 0;

      hipsGroup.position.x = swayWave * 0.01 * idleWeight + lateralWeightShift;
      hipsGroup.position.y = activeProps.hipsBaseY + idleBob + strideBob + strideDrop;
      hipsGroup.position.z = 0;
      hipsGroup.rotation.x =
        (0.045 + blendSprint * 0.075) * strideIntensity +
        doubleBounce * 0.022 * strideIntensity +
        stopInertia * 0.3;
      hipsGroup.rotation.y =
        sinP * (0.13 + blendSprint * 0.06) * strideIntensity +
        swayLag * 0.022 * idleWeight;
      hipsGroup.rotation.z =
        -cosP * (0.055 + blendSprint * 0.025) * strideIntensity +
        swayWave * 0.028 * idleWeight;

      // Torso forward lean, double-frequency spine bounce, counter-tilt & organic counter-twist against hips
      torsoGroup.rotation.x =
        (0.05 + blendSprint * 0.095) * strideIntensity +
        doubleBounce * (0.02 + blendSprint * 0.022) * strideIntensity +
        stopInertia * 0.85 -
        breathWave * 0.014 * idleWeight;
      torsoGroup.rotation.y =
        -sinLag * (0.23 + blendSprint * 0.1) * strideIntensity -
        swayLag * 0.018 * idleWeight +
        lookAroundTorsoYaw;
      torsoGroup.rotation.z = -hipsGroup.rotation.z * 0.88 - swayLag * 0.016 * idleWeight;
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
      leftArmRig.arm.position.set(
        -activeProps.shoulderX,
        activeProps.shoulderY + shoulderLift,
        0
      );
      rightArmRig.arm.position.set(
        activeProps.shoulderX,
        activeProps.shoulderY + shoulderLift,
        0
      );
      leftArmRig.arm.rotation.z =
        -activeProps.armOutwardZ - breathLag * 0.012 * idleWeight;
      rightArmRig.arm.rotation.z =
        activeProps.armOutwardZ + breathLag * 0.012 * idleWeight;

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

      // --- Expressive Emotes & Continuous Loop Overlay ---
      let headPitchOverride: number | null = null;
      let headYawOverride: number | null = null;
      let headRollOverride: number | null = null;
      let resolvedEmote: MitoEmoteId | null = null;
      let resolvedEmoteEnv = 0;
      let resolvedEmoteProgress = 0;

      if (loopingEmote) {
        resolvedEmote = loopingEmote;
        activeEmote = loopingEmote;
        const cycleDuration =
          loopingEmote === 'wave'
            ? 1.35
            : loopingEmote === 'celebrate'
              ? 1.25
              : loopingEmote === 'think'
                ? 2.4
                : 1.15;
        emoteLoopPhase += stepDt;
        emoteBlend += (1 - emoteBlend) * (1 - Math.exp(-9 * stepDt));
        resolvedEmoteEnv = emoteBlend;
        resolvedEmoteProgress = (emoteLoopPhase % cycleDuration) / cycleDuration;
      } else if (emoteTimer > 0 && activeEmote) {
        emoteTimer = Math.max(0, emoteTimer - stepDt);
        if (interactTimer > 0) {
          interactTimer = Math.max(0, interactTimer - stepDt);
        }
        resolvedEmote = activeEmote;
        resolvedEmoteProgress = 1 - emoteTimer / Math.max(0.01, emoteDuration);
        resolvedEmoteEnv = Math.sin(resolvedEmoteProgress * Math.PI);
        emoteBlend = resolvedEmoteEnv;
        if (emoteTimer <= 0) {
          activeEmote = null;
        }
      } else {
        emoteBlend *= Math.exp(-10 * stepDt);
      }

      if (resolvedEmote && resolvedEmoteEnv > 0.005) {
        const env = resolvedEmoteEnv;
        const progress = resolvedEmoteProgress;

        if (resolvedEmote === 'inspect') {
          const inspectPulse = loopingEmote
            ? 0.72 + 0.28 * Math.sin(progress * Math.PI * 2)
            : 1;
          const k = env * inspectPulse;
          hipsGroup.position.x -= 0.025 * k;
          hipsGroup.position.z += 0.02 * k;
          hipsGroup.rotation.x += 0.12 * k;
          hipsGroup.rotation.y -= 0.16 * k;
          torsoGroup.rotation.x += 0.14 * k;
          torsoGroup.rotation.y -= 0.12 * k;
          rightArmRig.arm.rotation.x = THREE.MathUtils.lerp(
            rightArmRig.arm.rotation.x,
            -1.08,
            k * 0.88
          );
          rightArmRig.forearm.rotation.x = THREE.MathUtils.lerp(
            rightArmRig.forearm.rotation.x,
            -0.45,
            k * 0.85
          );
          rightArmRig.hand.rotation.y = -0.35 * k;
          headPitchOverride = idleHeadPitch + 0.14 * k;
        } else if (resolvedEmote === 'wave') {
          const waveOsc = Math.sin(progress * Math.PI * 6) * 0.3 * env;
          hipsGroup.position.x -= 0.045 * env;
          hipsGroup.rotation.z += 0.09 * env;
          hipsGroup.rotation.y -= 0.1 * env;
          torsoGroup.rotation.z -= 0.08 * env;
          rightArmRig.arm.rotation.x = THREE.MathUtils.lerp(
            rightArmRig.arm.rotation.x,
            -2.18,
            env * 0.92
          );
          rightArmRig.arm.rotation.z = THREE.MathUtils.lerp(
            rightArmRig.arm.rotation.z,
            0.5 + waveOsc * 0.38,
            env * 0.92
          );
          rightArmRig.forearm.rotation.x = THREE.MathUtils.lerp(
            rightArmRig.forearm.rotation.x,
            -0.55 + waveOsc,
            env * 0.92
          );
          headPitchOverride = idleHeadPitch - 0.06 * env;
          headRollOverride = -0.11 * env + waveOsc * 0.14;
        } else if (resolvedEmote === 'celebrate') {
          const hipGroove = Math.sin(progress * Math.PI * 2);
          const hop = Math.max(0, hipGroove) * 0.16 * env;
          hipsGroup.position.y += hop;
          hipsGroup.rotation.x -= 0.12 * env;
          hipsGroup.rotation.y += hipGroove * 0.18 * env;
          hipsGroup.rotation.z += hipGroove * 0.1 * env;
          torsoGroup.rotation.x -= 0.1 * env;
          leftArmRig.arm.rotation.x = THREE.MathUtils.lerp(
            leftArmRig.arm.rotation.x,
            -2.46,
            env * 0.92
          );
          rightArmRig.arm.rotation.x = THREE.MathUtils.lerp(
            rightArmRig.arm.rotation.x,
            -2.46,
            env * 0.92
          );
          leftArmRig.arm.rotation.z -= 0.34 * env;
          rightArmRig.arm.rotation.z += 0.34 * env;
          leftArmRig.forearm.rotation.x = THREE.MathUtils.lerp(
            leftArmRig.forearm.rotation.x,
            -0.36 + hipGroove * 0.12,
            env * 0.88
          );
          rightArmRig.forearm.rotation.x = THREE.MathUtils.lerp(
            rightArmRig.forearm.rotation.x,
            -0.36 - hipGroove * 0.12,
            env * 0.88
          );
          headPitchOverride = idleHeadPitch - 0.13 * env;
          headRollOverride = hipGroove * 0.08 * env;
        } else if (resolvedEmote === 'think') {
          // Contemplative pose: right hand resting at chin, left arm supporting elbow, tilted pensive head
          const ponderWave = Math.sin(progress * Math.PI * 2);
          const chinTap = Math.sin(progress * Math.PI * 4) * 0.055;
          hipsGroup.position.x -= 0.028 * env;
          hipsGroup.rotation.z += 0.055 * env;
          hipsGroup.rotation.y += 0.13 * env;
          torsoGroup.rotation.x += 0.05 * env;
          torsoGroup.rotation.y += 0.08 * env;
          torsoGroup.rotation.z -= 0.03 * env;

          // Left arm folds calmly across midsection supporting right elbow
          leftArmRig.arm.rotation.x = THREE.MathUtils.lerp(
            leftArmRig.arm.rotation.x,
            -0.68,
            env * 0.9
          );
          leftArmRig.arm.rotation.z = THREE.MathUtils.lerp(
            leftArmRig.arm.rotation.z,
            0.16,
            env * 0.88
          );
          leftArmRig.forearm.rotation.x = THREE.MathUtils.lerp(
            leftArmRig.forearm.rotation.x,
            -1.12,
            env * 0.9
          );
          leftArmRig.hand.rotation.set(0.08 * env, 0.45 * env, 0.18 * env);

          // Right arm lifts cleanly with forearm tucked toward chin
          rightArmRig.arm.rotation.x = THREE.MathUtils.lerp(
            rightArmRig.arm.rotation.x,
            -1.24,
            env * 0.92
          );
          rightArmRig.arm.rotation.z = THREE.MathUtils.lerp(
            rightArmRig.arm.rotation.z,
            -0.28,
            env * 0.9
          );
          rightArmRig.forearm.rotation.x = THREE.MathUtils.lerp(
            rightArmRig.forearm.rotation.x,
            -1.42 + chinTap,
            env * 0.92
          );
          rightArmRig.hand.rotation.set(
            -0.22 * env + chinTap * 0.6,
            -0.48 * env,
            -0.18 * env
          );

          headPitchOverride = idleHeadPitch - 0.05 * env + ponderWave * 0.03 * env;
          headYawOverride = 0.12 * env + ponderWave * 0.05 * env;
          headRollOverride = 0.16 * env + ponderWave * 0.04 * env;
        }
      }

      // Smooth intermediate waist articulation so belt/pouch bridges hips and torso without stepping/jutting
      waistSlot.rotation.x = torsoGroup.rotation.x * 0.58;
      waistSlot.rotation.y = torsoGroup.rotation.y * 0.52;
      waistSlot.rotation.z = torsoGroup.rotation.z * 0.52;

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
        headYawOverride !== null
          ? headYawOverride
          : idleHeadYaw - combinedSpineYaw * 0.82 * strideIntensity + smoothTurnLook;
      const targetHeadRoll =
        headRollOverride !== null
          ? headRollOverride
          : idleHeadTilt - combinedSpineRoll * 0.72 + smoothTurnLook * 0.18;

      // Split total cervical rotation cleanly: 40% lower neck (neckGroup) + 60% upper head (headGroup)
      neckGroup.rotation.x = targetHeadPitch * 0.4;
      neckGroup.rotation.y = targetHeadYaw * 0.42;
      neckGroup.rotation.z = targetHeadRoll * 0.4;

      headGroup.rotation.x = targetHeadPitch * 0.6;
      headGroup.rotation.y = targetHeadYaw * 0.58;
      headGroup.rotation.z = targetHeadRoll * 0.6;

      // --- Expressive Facial Kinematics (eye gaze, eyebrows, squint + blink, mouth; +0 DC) ---
      const emoteEnv = resolvedEmoteEnv;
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
      if (resolvedEmote === 'wave' && emoteEnv > 0.01) {
        targetBrowY += 0.011 * emoteEnv;
        targetBrowRotZ += 0.045 * emoteEnv;
        targetSquint = Math.max(targetSquint, 0.18 * emoteEnv);
        targetMouthOpen += 0.0045 * emoteEnv;
        targetMouthWidth = 1.0 + 0.16 * emoteEnv;
        targetGazeX *= 1 - 0.65 * emoteEnv;
        targetGazeY += 0.0022 * emoteEnv;
      } else if (resolvedEmote === 'celebrate' && emoteEnv > 0.01) {
        targetBrowY += 0.014 * emoteEnv;
        targetSquint = Math.max(targetSquint, 0.22 * emoteEnv);
        targetMouthOpen += 0.012 * emoteEnv;
        targetMouthWidth = 1.0 + 0.2 * emoteEnv;
        targetGazeY += 0.0042 * emoteEnv;
      } else if (resolvedEmote === 'think' && emoteEnv > 0.01) {
        // Asymmetric inquisitive brow lift, thoughtful upward-sideways gaze, gentle pursed mouth
        const gazeDrift = Math.sin(resolvedEmoteProgress * Math.PI * 2) * 0.0014;
        targetBrowY += 0.0065 * emoteEnv;
        targetBrowRotX += 0.055 * emoteEnv;
        targetBrowRotZ += 0.125 * emoteEnv;
        targetSquint = Math.max(targetSquint, 0.16 * emoteEnv);
        targetMouthOpen = 0.0012 * emoteEnv;
        targetMouthWidth = 1.0 - 0.16 * emoteEnv;
        targetGazeX = 0.0062 * emoteEnv + gazeDrift;
        targetGazeY = 0.004 * emoteEnv;
      } else if (resolvedEmote === 'inspect' && emoteEnv > 0.01) {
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
        Math.max(-0.006, Math.min(0.006, smoothGazeX)),
        Math.max(-0.004, Math.min(0.004, smoothGazeY)),
        0
      );
      eyebrowSlot.position.y = smoothBrowY;
      eyebrowSlot.rotation.x = smoothBrowRotX;
      eyebrowSlot.rotation.z = smoothBrowRotZ;

      upperLipMesh.position.y = UPPER_LIP_BASE_Y + smoothMouthOpen * 0.25;
      upperLipMesh.scale.set(smoothMouthWidth, 1, 1);
      lowerLipMesh.position.y = LOWER_LIP_BASE_Y - smoothMouthOpen;
      lowerLipMesh.scale.set(smoothMouthWidth, 1, 1);

      // Clean Low Poly blink: smooth vertical eye squash around EYE_Y + eyelid pivot parity
      const blinkFactor = Math.max(evaluateSereneBlink(elapsedSeconds), smoothSquint);
      eyeClusterGroup.scale.y = Math.max(0.14, 1 - blinkFactor * 0.86);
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

    getEffectiveHeight() {
      return activeProps.effectiveTopY;
    },

    dispose() {
      disposeObject3DTree(root);
    },
  };
}
