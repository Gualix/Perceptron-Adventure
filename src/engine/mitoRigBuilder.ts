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

export interface BuiltMitoRig {
  readonly root: THREE.Group;
  readonly bodyRoot: THREE.Group;
  readonly hipsGroup: THREE.Group;
  readonly torsoGroup: THREE.Group;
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
  flatShading: boolean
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

const EYE_CENTER_X = 0.064;
const EYE_CENTER_Y = 0.004;
const EYE_CENTER_Z = 0.156;
const EYE_YAW = 0.18;
const EYE_SCLERA_RX = 0.0365;
const EYE_SCLERA_RY = 0.0305;
const EYE_SCLERA_RZ = 0.0255;
// Relaxed, serene upper eyelid resting right along the upper lash arch (~12% iris drape)
const EYELID_OPEN_ROT_X = -0.66;
const EYELID_CLOSED_ROT_X = 0.56;

function smoothstep01(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Generates a crisp painterly matte iris CanvasTexture (128x128, SRGBColorSpace)
 * with limbal outer ring, upper-lid shadow, warm radial iris luminosity, dark pupil,
 * and subtle dual catchlights — zero external assets and safe null fallback in Node tests.
 */
function createProceduralIrisTexture(eyeHex: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return null;
  }

  const base = new THREE.Color(eyeHex);
  const darkRim = base.clone().multiplyScalar(0.28);
  const brightLower = base.clone().lerp(new THREE.Color('#fff7e2'), 0.44);
  const upperShadow = base.clone().multiplyScalar(0.48);

  const cx = 64;
  const cy = 64;
  const radius = 61;

  ctx.clearRect(0, 0, 128, 128);

  // Soft dark limbal ring framing rich saturated iris
  const outerGrad = ctx.createRadialGradient(cx, cy, radius * 0.42, cx, cy, radius);
  outerGrad.addColorStop(0, `#${base.getHexString()}`);
  outerGrad.addColorStop(0.76, `#${base.getHexString()}`);
  outerGrad.addColorStop(0.91, `#${darkRim.getHexString()}`);
  outerGrad.addColorStop(1, '#141920');
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = outerGrad;
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.9, 0, Math.PI * 2);
  ctx.clip();

  // Warm sunlit lower iris crescent for soulful warmth
  const lowerGlow = ctx.createRadialGradient(cx, cy + 20, 4, cx, cy + 16, 46);
  lowerGlow.addColorStop(0, `#${brightLower.getHexString()}`);
  lowerGlow.addColorStop(
    0.68,
    `rgba(${Math.round(brightLower.r * 255)}, ${Math.round(brightLower.g * 255)}, ${Math.round(brightLower.b * 255)}, 0.52)`
  );
  lowerGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = lowerGlow;
  ctx.fillRect(0, 0, 128, 128);

  // Gentle upper eyelid shadow across top third of iris
  const topShade = ctx.createLinearGradient(0, cy - radius, 0, cy + 4);
  topShade.addColorStop(
    0,
    `rgba(${Math.round(upperShadow.r * 130)}, ${Math.round(upperShadow.g * 130)}, ${Math.round(upperShadow.b * 130)}, 0.72)`
  );
  topShade.addColorStop(
    0.6,
    `rgba(${Math.round(upperShadow.r * 165)}, ${Math.round(upperShadow.g * 165)}, ${Math.round(upperShadow.b * 165)}, 0.22)`
  );
  topShade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topShade;
  ctx.fillRect(0, 0, 128, 128);

  // Subtle radial iris fibers
  ctx.strokeStyle = `rgba(${Math.round(brightLower.r * 255)}, ${Math.round(brightLower.g * 255)}, ${Math.round(brightLower.b * 255)}, 0.2)`;
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 28; i += 1) {
    const a = (i / 28) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 19, cy + Math.sin(a) * 19);
    ctx.lineTo(cx + Math.cos(a) * 51, cy + Math.sin(a) * 51);
    ctx.stroke();
  }

  // Deep centered pupil (~36% of iris diameter)
  const pupilGrad = ctx.createRadialGradient(cx, cy, 6, cx, cy, 22);
  pupilGrad.addColorStop(0, '#0d1117');
  pupilGrad.addColorStop(0.82, '#151a22');
  pupilGrad.addColorStop(1, 'rgba(21, 26, 34, 0)');
  ctx.beginPath();
  ctx.arc(cx, cy, 22, 0, Math.PI * 2);
  ctx.fillStyle = pupilGrad;
  ctx.fill();

  // Crisp matte painted dual catchlights (warm lifelike gaze, zero emissive)
  ctx.fillStyle = 'rgba(252, 253, 250, 0.96)';
  ctx.beginPath();
  ctx.ellipse(cx + 16, cy - 15, 10.5, 8.2, -0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(248, 251, 246, 0.65)';
  ctx.beginPath();
  ctx.arc(cx - 15, cy + 17, 4.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Shared skull contour deformation used by both the sculpted head and the snug
 * skull-conformed hair base so hair hugs the cranium and nape with zero gaps.
 */
function deformSkullPoint(
  ox: number,
  oy: number,
  oz: number,
  includeFacialFeatures: boolean
): [number, number, number] {
  let x = ox * 0.9;
  const y = oy * 1.06;
  let z = oz >= 0 ? oz * 0.95 : oz * 0.97;

  // Youthful heroic jawline & tapered chin
  if (y < -0.015) {
    const jawT = Math.max(0, Math.min(1, (-0.015 - y) / 0.205));
    const widthTaper = 1 - 0.37 * Math.pow(jawT, 1.38);
    x *= widthTaper;

    if (z > -0.03) {
      const chinCenter = 1 - Math.min(1, Math.abs(x) / 0.088);
      const chinAdvance =
        smoothstep01(0.45, 0.85, jawT) * (1 - smoothstep01(0.85, 1, jawT));
      z += 0.015 * chinAdvance * chinCenter;
    }
    if (y < -0.175) {
      const underT = smoothstep01(-0.175, -0.218, y);
      z -= 0.018 * underT;
    }
  }

  if (includeFacialFeatures && z > 0.095) {
    // Soft orbital sockets framing curved eyes cleanly inside facial planes
    const dEye = Math.hypot(
      (Math.abs(x) - EYE_CENTER_X) / 0.048,
      (y - EYE_CENTER_Y) / 0.038
    );
    if (dEye < 1) {
      const hollow = 0.015 * (Math.cos(dEye * Math.PI) * 0.5 + 0.5);
      z -= hollow;
    }

    // Gentle brow ridge above sockets
    const browMask =
      Math.exp(-Math.pow((y - 0.052) / 0.024, 2)) *
      Math.exp(-Math.pow(Math.abs(x) / 0.11, 2));
    z += 0.006 * browMask;

    // Soft youthful cheekbones catching warm light in 3/4 view
    const cheekMask =
      Math.exp(-Math.pow((Math.abs(x) - 0.086) / 0.048, 2)) *
      Math.exp(-Math.pow((y + 0.044) / 0.04, 2));
    z += 0.0085 * cheekMask;
    x += Math.sign(x) * 0.003 * cheekMask;

    // Crisp symmetric stylized sculpted nose (high-res 56x40 grid aligns cleanly along x = 0)
    const noseBridge =
      Math.exp(-Math.pow(x / 0.013, 2)) *
      smoothstep01(0.022, -0.004, y) *
      smoothstep01(-0.058, -0.035, y);
    const noseTip =
      Math.exp(-Math.pow(x / 0.017, 2)) * Math.exp(-Math.pow((y + 0.043) / 0.013, 2));
    const nostrilFlare =
      Math.exp(-Math.pow((Math.abs(x) - 0.013) / 0.009, 2)) *
      Math.exp(-Math.pow((y + 0.048) / 0.009, 2));
    const noseUnder =
      Math.exp(-Math.pow(x / 0.02, 2)) * Math.exp(-Math.pow((y + 0.06) / 0.008, 2));
    z += 0.012 * noseBridge + 0.021 * noseTip + 0.005 * nostrilFlare - 0.004 * noseUnder;

    // Subtle philtrum & gentle lower-lip cushion mound
    const philtrum =
      Math.exp(-Math.pow(x / 0.011, 2)) * Math.exp(-Math.pow((y + 0.074) / 0.012, 2));
    z -= 0.003 * philtrum;

    const mouthMound =
      Math.exp(-Math.pow(x / 0.038, 2)) * Math.exp(-Math.pow((y + 0.098) / 0.018, 2));
    z += 0.0055 * mouthMound;

    // Soft mentolabial indentation between lower lip and chin
    const chinFold =
      Math.exp(-Math.pow((y + 0.128) / 0.017, 2)) * Math.exp(-Math.pow(x / 0.042, 2));
    z -= 0.006 * chinFold;
  }

  return [x, y, z];
}

/**
 * Builds a single smooth-shaded sculpted humanoid head mesh combining:
 * - continuous sculpted cranium, brow ridge, orbital eye sockets, seamless nose, cheekbones, tapered jaw & chin
 * - snug, smoothly angled outer ears & earlobes
 */
function buildSculptedHeadGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const skull = new THREE.SphereGeometry(0.205, 56, 40);
  const pos = skull.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    const [x, y, z] = deformSkullPoint(pos.getX(i), pos.getY(i), pos.getZ(i), true);
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  skull.computeVertexNormals();
  parts.push(skull);

  // Snug contoured outer ears angled naturally backward
  for (const side of [-1, 1] as const) {
    const earOuter = new THREE.SphereGeometry(0.033, 12, 10);
    earOuter.scale(0.38, 1.12, 0.68);
    earOuter.rotateZ(side * 0.07);
    earOuter.rotateY(side * -0.32);
    earOuter.translate(side * 0.179, -0.012, -0.014);
    earOuter.computeVertexNormals();
    parts.push(earOuter);

    const earLobe = new THREE.SphereGeometry(0.0145, 10, 8);
    earLobe.scale(0.5, 0.85, 0.72);
    earLobe.rotateY(side * -0.32);
    earLobe.translate(side * 0.176, -0.039, -0.01);
    earLobe.computeVertexNormals();
    parts.push(earLobe);
  }

  return mergeStaticGeometries(parts);
}

function buildSculptedInnerEarsGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1] as const) {
    const concha = new THREE.SphereGeometry(0.019, 10, 8);
    concha.scale(0.24, 0.78, 0.52);
    concha.rotateZ(side * 0.07);
    concha.rotateY(side * -0.32);
    concha.translate(side * 0.183, -0.012, -0.008);
    concha.computeVertexNormals();
    parts.push(concha);
  }
  return mergeStaticGeometries(parts);
}

/**
 * Projects a circular planar-UV iris disc cleanly onto the EXACT sclera ellipsoid
 * surface (+clearance) so 100% of the painted iris, limbal ring, pupil, and catchlights
 * conform smoothly over the curved eye with zero sclera clipping or z-fighting.
 */
function buildCurvedIrisGeometry(
  discRadiusX: number,
  discRadiusY: number,
  rx: number,
  ry: number,
  rz: number,
  clearance = 0.0018
): THREE.BufferGeometry {
  const geo = new THREE.CircleGeometry(1, 28);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const erx = rx + clearance;
  const ery = ry + clearance;
  const erz = rz + clearance;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i) * discRadiusX;
    const y = pos.getY(i) * discRadiusY;
    const normSq = (x / erx) * (x / erx) + (y / ery) * (y / ery);
    const z = erz * Math.sqrt(Math.max(0.04, 1 - normSq));
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a smoothly tapered anatomical neck via LatheGeometry flaring softly into the clavicles.
 */
function buildSculptedNeckGeometry(): THREE.BufferGeometry {
  const profile = [
    new THREE.Vector2(0.084, 0.0),
    new THREE.Vector2(0.064, 0.032),
    new THREE.Vector2(0.056, 0.085),
    new THREE.Vector2(0.059, 0.135),
    new THREE.Vector2(0.055, 0.168),
  ];
  const geo = new THREE.LatheGeometry(profile, 18);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a smooth-shaded sculpted hand (1 single draw call per hand) in relaxed
 * anatomical hanging orientation: palm faces inward (-side), opposable 2-segment thumb
 * leads forward (+Z), and 4 individually proportioned 2-segment fingers curl gently inward.
 */
function buildSculptedHandGeometry(side: -1 | 1): THREE.BufferGeometry {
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
    geo.computeVertexNormals();
    parts.push(geo);
  };

  // Smooth tapered wrist transition blending seamlessly from forearm (zero ball-joint gap)
  const wrist = new THREE.CylinderGeometry(0.031, 0.029, 0.036, 12);
  wrist.scale(0.84, 1, 1.06);
  pushPart(wrist, 0, -0.006, 0);

  // Sculpted metacarpal palm (flattened along X so palm faces inward toward body)
  const palm = new THREE.SphereGeometry(0.043, 14, 12);
  palm.scale(0.52, 1.16, 0.96);
  pushPart(palm, 0, -0.044, 0.002);

  // Soft thenar pad at thumb base
  const thenar = new THREE.SphereGeometry(0.023, 10, 8);
  thenar.scale(0.76, 1.08, 0.92);
  pushPart(thenar, inner * 0.011, -0.038, 0.025);

  // Separate 2-segment opposable thumb leading naturally forward (+Z)
  pushPart(
    new THREE.CapsuleGeometry(0.0112, 0.021, 5, 10),
    inner * 0.013,
    -0.045,
    0.04,
    -0.44,
    0,
    inner * -0.16
  );
  pushPart(
    new THREE.CapsuleGeometry(0.0096, 0.017, 5, 10),
    inner * 0.02,
    -0.067,
    0.053,
    -0.2,
    0,
    inner * -0.32
  );

  // 4 sculpted 2-segment fingers (index -> middle -> ring -> pinky cascade & relaxed inward curl)
  const fingerSpecs: readonly {
    readonly z: number;
    readonly r1: number;
    readonly l1: number;
    readonly r2: number;
    readonly l2: number;
    readonly curl1: number;
    readonly curl2: number;
    readonly splayX: number;
  }[] = [
    // Index: distinct slightly straighter relaxed silhouette
    {
      z: 0.026,
      r1: 0.0094,
      l1: 0.025,
      r2: 0.0082,
      l2: 0.019,
      curl1: 0.16,
      curl2: 0.36,
      splayX: -0.05,
    },
    // Middle: longest finger
    {
      z: 0.009,
      r1: 0.0098,
      l1: 0.028,
      r2: 0.0085,
      l2: 0.021,
      curl1: 0.22,
      curl2: 0.48,
      splayX: 0,
    },
    // Ring: slightly shorter with gentle curl
    {
      z: -0.009,
      r1: 0.0092,
      l1: 0.025,
      r2: 0.008,
      l2: 0.019,
      curl1: 0.28,
      curl2: 0.56,
      splayX: 0.04,
    },
    // Pinky: delicate & naturally more curled
    {
      z: -0.025,
      r1: 0.008,
      l1: 0.02,
      r2: 0.007,
      l2: 0.015,
      curl1: 0.34,
      curl2: 0.64,
      splayX: 0.08,
    },
  ];

  for (const f of fingerSpecs) {
    const knuckY = -0.082;
    const p1Half = f.l1 * 0.5 + f.r1 * 0.5;
    const p1X = inner * Math.sin(f.curl1) * p1Half;
    const p1Y = knuckY - Math.cos(f.curl1) * p1Half;
    pushPart(
      new THREE.CapsuleGeometry(f.r1, f.l1, 4, 8),
      p1X,
      p1Y,
      f.z,
      f.splayX,
      0,
      inner * -f.curl1
    );

    const jointX = inner * Math.sin(f.curl1) * (f.l1 + f.r1);
    const jointY = knuckY - Math.cos(f.curl1) * (f.l1 + f.r1);
    const p2Half = f.l2 * 0.5 + f.r2 * 0.45;
    const p2X = jointX + inner * Math.sin(f.curl2) * p2Half;
    const p2Y = jointY - Math.cos(f.curl2) * p2Half;
    pushPart(
      new THREE.CapsuleGeometry(f.r2, f.l2, 4, 8),
      p2X,
      p2Y,
      f.z,
      f.splayX * 0.7,
      0,
      inner * -f.curl2
    );
  }

  return mergeStaticGeometries(parts);
}

/**
 * Evaluates a calm, organic blink factor in [0, 1] across a 7.8s cycle containing
 * one serene single blink and one occasional soft double-blink, with brisk close
 * and gentler open curve.
 */
function evaluateSereneBlink(elapsedSeconds: number): number {
  const cycle = ((elapsedSeconds % 7.8) + 7.8) % 7.8;
  const evalPulse = (start: number, duration: number): number => {
    if (cycle < start || cycle > start + duration) return 0;
    const u = (cycle - start) / duration;
    // Brisk close (0 -> 0.34), smooth gentle open (0.34 -> 1.0)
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
 * Builds a snug, continuous skull-conformed hair base dome covering crown, temples,
 * and back of head cleanly down to the nape — zero floating gap from any 360° angle.
 */
function buildConformedHairBaseGeometry(): THREE.BufferGeometry {
  // End hemisphere cleanly at 0.70*PI so zero dark hair triangles ever poke beneath the chin/jawline
  const base = new THREE.SphereGeometry(0.218, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.7);
  const pos = base.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    const ox = pos.getX(i);
    const oy = pos.getY(i);
    const oz = pos.getZ(i);
    let [x, y, z] = deformSkullPoint(ox, oy, oz, false);

    // Pull ONLY the central front face vertices smoothly behind the hairline so temples & ears stay fully framed
    if (z > 0.055) {
      const frontT = smoothstep01(0.055, 0.155, z);
      const lowFaceT = smoothstep01(0.118, 0.045, y);
      const centerFaceT = 1 - smoothstep01(0.11, 0.175, Math.abs(x));
      const pull = frontT * lowFaceT * (0.35 + 0.65 * centerFaceT);
      z -= pull * 0.16;
      y += pull * 0.05;
      x *= 1 - pull * 0.05;
    }

    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  base.computeVertexNormals();
  return base;
}

/**
 * Builds a smoothly curved, tapered sculpted hair lock along a 3D spline (zero rigid cones).
 */
function buildTaperedHairLockGeometry(
  points: readonly THREE.Vector3[],
  baseRadius: number,
  tipRadius: number,
  flatScaleX = 1.25,
  tubularSegments = 10,
  radialSegments = 7
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([...points]);
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegments; i += 1) {
    const t = i / tubularSegments;
    const center = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    // Swell gently near base, then taper gracefully to a sculpted tip
    const profile =
      t < 0.22 ? 0.72 + 0.28 * (t / 0.22) : Math.pow(1 - (t - 0.22) / 0.78, 0.82);
    const r = tipRadius + (baseRadius - tipRadius) * profile;

    for (let j = 0; j < radialSegments; j += 1) {
      const theta = (j / radialSegments) * Math.PI * 2;
      const cos = Math.cos(theta) * flatScaleX;
      const sin = Math.sin(theta) * 0.72;
      positions.push(
        center.x + r * (cos * N.x + sin * B.x),
        center.y + r * (cos * N.y + sin * B.y),
        center.z + r * (cos * N.z + sin * B.z)
      );
    }
  }

  for (let i = 0; i < tubularSegments; i += 1) {
    for (let j = 0; j < radialSegments; j += 1) {
      const nextJ = (j + 1) % radialSegments;
      const a = i * radialSegments + j;
      const b = (i + 1) * radialSegments + j;
      const c = (i + 1) * radialSegments + nextJ;
      const d = i * radialSegments + nextJ;
      indices.push(a, b, d, b, c, d);
    }
  }

  // Close tip cleanly
  const tipCenter = curve.getPointAt(1);
  const tipIdx = positions.length / 3;
  positions.push(tipCenter.x, tipCenter.y, tipCenter.z);
  const lastRing = tubularSegments * radialSegments;
  for (let j = 0; j < radialSegments; j += 1) {
    indices.push(lastRing + j, tipIdx, lastRing + ((j + 1) % radialSegments));
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds sculpted stylized hair anchored seamlessly to the conformed skull base
 * so forehead, eyebrows, and curved eyes stay clean with zero crown/nape gaps.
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

  const hairMat = makeMat(primaryHex, Math.min(0.86, finish.roughness), 0.04, false);
  const hairShadeMat = makeMat(
    shadeHex,
    Math.min(0.92, finish.roughness + 0.06),
    0.03,
    false
  );
  const ribbonMat = makeMat('#d4a64a', finish.trimRoughness, finish.trimMetalness, false);

  // 1) Continuous skull-conformed hair base hugging cranium, temples, and nape cleanly
  const hairBase = new THREE.Mesh(buildConformedHairBaseGeometry(), hairMat);
  hairBase.castShadow = true;
  hairBase.receiveShadow = true;
  group.add(hairBase);

  // 2) Soft tapered sideburns framing temples cleanly in front of ears
  for (const side of [-1, 1] as const) {
    const sideburn = new THREE.Mesh(
      buildTaperedHairLockGeometry(
        [
          new THREE.Vector3(side * 0.168, 0.11, 0.048),
          new THREE.Vector3(side * 0.178, 0.045, 0.044),
          new THREE.Vector3(side * 0.172, -0.025, 0.036),
        ],
        0.025,
        0.004,
        1.15,
        8,
        7
      ),
      hairShadeMat
    );
    sideburn.castShadow = true;
    group.add(sideburn);
  }

  if (hairstyle === 'mito-spiky') {
    // Flowing sculpted curved locks framing the forehead cleanly above brows + energetic crown sweeps
    const lockSpecs: readonly {
      readonly pts: readonly [number, number, number][];
      readonly rBase: number;
      readonly rTip: number;
      readonly shade?: boolean;
    }[] = [
      // Softly swept frontal bangs (framing upper forehead cleanly above eyebrows y >= 0.088)
      {
        pts: [
          [-0.01, 0.215, 0.08],
          [-0.055, 0.172, 0.165],
          [-0.082, 0.095, 0.184],
        ],
        rBase: 0.036,
        rTip: 0.005,
      },
      {
        pts: [
          [0.015, 0.22, 0.075],
          [0.012, 0.175, 0.174],
          [-0.008, 0.098, 0.194],
        ],
        rBase: 0.04,
        rTip: 0.005,
      },
      {
        pts: [
          [0.045, 0.21, 0.072],
          [0.082, 0.165, 0.158],
          [0.105, 0.092, 0.174],
        ],
        rBase: 0.036,
        rTip: 0.005,
        shade: true,
      },
      {
        pts: [
          [-0.095, 0.185, 0.06],
          [-0.142, 0.135, 0.125],
          [-0.155, 0.055, 0.132],
        ],
        rBase: 0.032,
        rTip: 0.005,
        shade: true,
      },
      {
        pts: [
          [0.095, 0.185, 0.06],
          [0.142, 0.135, 0.125],
          [0.155, 0.055, 0.132],
        ],
        rBase: 0.032,
        rTip: 0.005,
      },
      // Iconic energetic curved Aldea Brisa crown & back locks
      {
        pts: [
          [-0.035, 0.21, 0.02],
          [-0.07, 0.285, 0.015],
          [-0.125, 0.325, -0.015],
        ],
        rBase: 0.046,
        rTip: 0.006,
      },
      {
        pts: [
          [0.025, 0.215, 0.01],
          [0.06, 0.305, 0.0],
          [0.105, 0.345, -0.03],
        ],
        rBase: 0.048,
        rTip: 0.006,
      },
      {
        pts: [
          [0.095, 0.185, -0.02],
          [0.18, 0.235, -0.05],
          [0.245, 0.245, -0.08],
        ],
        rBase: 0.042,
        rTip: 0.006,
        shade: true,
      },
      {
        pts: [
          [-0.095, 0.185, -0.02],
          [-0.18, 0.23, -0.05],
          [-0.242, 0.238, -0.08],
        ],
        rBase: 0.042,
        rTip: 0.006,
        shade: true,
      },
      {
        pts: [
          [0.0, 0.2, -0.085],
          [0.0, 0.255, -0.175],
          [0.0, 0.24, -0.255],
        ],
        rBase: 0.048,
        rTip: 0.006,
      },
      {
        pts: [
          [-0.085, 0.12, -0.14],
          [-0.145, 0.115, -0.215],
          [-0.185, 0.065, -0.245],
        ],
        rBase: 0.04,
        rTip: 0.006,
        shade: true,
      },
      {
        pts: [
          [0.085, 0.12, -0.14],
          [0.145, 0.115, -0.215],
          [0.185, 0.065, -0.245],
        ],
        rBase: 0.04,
        rTip: 0.006,
        shade: true,
      },
      // Nape layered hair locks hugging the back of the neck cleanly
      {
        pts: [
          [-0.06, -0.03, -0.165],
          [-0.075, -0.095, -0.175],
          [-0.065, -0.145, -0.15],
        ],
        rBase: 0.034,
        rTip: 0.005,
        shade: true,
      },
      {
        pts: [
          [0.0, -0.035, -0.172],
          [0.0, -0.105, -0.182],
          [0.0, -0.158, -0.155],
        ],
        rBase: 0.038,
        rTip: 0.005,
        shade: true,
      },
      {
        pts: [
          [0.06, -0.03, -0.165],
          [0.075, -0.095, -0.175],
          [0.065, -0.145, -0.15],
        ],
        rBase: 0.034,
        rTip: 0.005,
        shade: true,
      },
    ];
    for (const spec of lockSpecs) {
      const mesh = new THREE.Mesh(
        buildTaperedHairLockGeometry(
          spec.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
          spec.rBase,
          spec.rTip
        ),
        spec.shade ? hairShadeMat : hairMat
      );
      mesh.castShadow = true;
      group.add(mesh);
    }
  } else if (hairstyle === 'short-curly') {
    const curlOffsets: readonly [number, number, number, number][] = [
      [0, 0.26, 0.04, 0.095],
      [-0.11, 0.24, 0.06, 0.088],
      [0.11, 0.24, 0.06, 0.088],
      [-0.19, 0.15, 0.02, 0.082],
      [0.19, 0.15, 0.02, 0.082],
      [-0.18, 0.16, -0.1, 0.088],
      [0.18, 0.16, -0.1, 0.088],
      [0, 0.25, -0.11, 0.1],
      [-0.1, 0.12, -0.2, 0.088],
      [0.1, 0.12, -0.2, 0.088],
      [0, 0.04, -0.22, 0.082],
      [-0.06, 0.195, 0.145, 0.064],
      [0.06, 0.195, 0.145, 0.064],
    ];
    curlOffsets.forEach(([x, y, z, r], idx) => {
      const puff = new THREE.Mesh(
        new THREE.DodecahedronGeometry(r, 0),
        idx % 2 === 0 ? hairMat : hairShadeMat
      );
      puff.position.set(x, y, z);
      puff.castShadow = true;
      group.add(puff);
    });
  } else if (hairstyle === 'wavy-shoulder') {
    // Flowing sculpted shoulder-length waves hugging the head & shoulders smoothly
    const waveLocks: readonly {
      readonly pts: readonly [number, number, number][];
      readonly rBase: number;
      readonly rTip: number;
      readonly shade?: boolean;
    }[] = [
      // Soft side-parted frontal waves tucked smoothly into the crown and cascading down
      {
        pts: [
          [-0.025, 0.185, 0.07],
          [-0.115, 0.145, 0.125],
          [-0.178, 0.02, 0.085],
          [-0.195, -0.15, 0.03],
        ],
        rBase: 0.036,
        rTip: 0.011,
      },
      {
        pts: [
          [0.02, 0.188, 0.072],
          [0.115, 0.148, 0.125],
          [0.178, 0.025, 0.085],
          [0.195, -0.15, 0.03],
        ],
        rBase: 0.038,
        rTip: 0.011,
      },
      // Layered cascading side & back shoulder waves
      {
        pts: [
          [-0.165, 0.13, 0.0],
          [-0.215, -0.02, -0.01],
          [-0.2, -0.18, -0.02],
          [-0.225, -0.27, 0.01],
        ],
        rBase: 0.058,
        rTip: 0.016,
        shade: true,
      },
      {
        pts: [
          [0.165, 0.13, 0.0],
          [0.215, -0.02, -0.01],
          [0.2, -0.18, -0.02],
          [0.225, -0.27, 0.01],
        ],
        rBase: 0.058,
        rTip: 0.016,
        shade: true,
      },
      {
        pts: [
          [-0.12, 0.14, -0.12],
          [-0.155, -0.04, -0.175],
          [-0.14, -0.22, -0.16],
          [-0.16, -0.31, -0.135],
        ],
        rBase: 0.068,
        rTip: 0.018,
      },
      {
        pts: [
          [0.12, 0.14, -0.12],
          [0.155, -0.04, -0.175],
          [0.14, -0.22, -0.16],
          [0.16, -0.31, -0.135],
        ],
        rBase: 0.068,
        rTip: 0.018,
      },
      {
        pts: [
          [0.0, 0.145, -0.145],
          [0.0, -0.04, -0.205],
          [0.0, -0.23, -0.185],
          [0.0, -0.32, -0.155],
        ],
        rBase: 0.076,
        rTip: 0.022,
        shade: true,
      },
    ];
    for (const spec of waveLocks) {
      const lock = new THREE.Mesh(
        buildTaperedHairLockGeometry(
          spec.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
          spec.rBase,
          spec.rTip,
          1.3,
          12,
          8
        ),
        spec.shade ? hairShadeMat : hairMat
      );
      lock.castShadow = true;
      group.add(lock);
    }
  } else if (hairstyle === 'braided-crown') {
    const segments = 12;
    for (let i = 0; i < segments; i += 1) {
      const theta = (i / segments) * Math.PI * 2;
      const bead = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.048, 0),
        i % 2 === 0 ? hairMat : hairShadeMat
      );
      bead.position.set(Math.cos(theta) * 0.215, 0.185, Math.sin(theta) * 0.205 - 0.015);
      group.add(bead);
    }
    ponytailGroup = new THREE.Group();
    ponytailGroup.position.set(0, 0.04, -0.22);
    for (let j = 0; j < 5; j += 1) {
      const link = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.058 - j * 0.005, 0),
        j % 2 === 0 ? hairMat : hairShadeMat
      );
      link.position.set(0, -j * 0.082, -j * 0.01);
      link.castShadow = true;
      ponytailGroup.add(link);
    }
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.012, 5, 8), ribbonMat);
    tie.position.set(0, -0.37, -0.045);
    tie.rotation.x = Math.PI / 2;
    ponytailGroup.add(tie);
    group.add(ponytailGroup);
  } else if (hairstyle === 'cropped-fade') {
    const topBlock = new THREE.Mesh(
      new THREE.CylinderGeometry(0.205, 0.218, 0.11, 8),
      hairMat
    );
    topBlock.position.set(0, 0.2, -0.01);
    topBlock.castShadow = true;
    group.add(topBlock);

    const frontEdge = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.055, 0.09),
      hairShadeMat
    );
    frontEdge.position.set(0, 0.185, 0.125);
    group.add(frontEdge);
  } else if (hairstyle === 'high-ponytail') {
    // Sleek pulled-back crown with hair band and high swinging tail
    const frontLift = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.065, 0.12), hairMat);
    frontLift.position.set(0, 0.195, 0.105);
    frontLift.rotation.x = -0.25;
    group.add(frontLift);

    const band = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.016, 6, 10), ribbonMat);
    band.position.set(0, 0.18, -0.2);
    band.rotation.x = Math.PI / 2 - 0.55;
    group.add(band);

    ponytailGroup = new THREE.Group();
    ponytailGroup.position.set(0, 0.18, -0.21);
    const tailUpper = new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.26, 6), hairMat);
    tailUpper.position.set(0, -0.08, -0.07);
    tailUpper.rotation.x = -2.65;
    tailUpper.castShadow = true;
    const tailLower = new THREE.Mesh(
      new THREE.ConeGeometry(0.072, 0.28, 6),
      hairShadeMat
    );
    tailLower.position.set(0, -0.26, -0.11);
    tailLower.rotation.x = -2.95;
    tailLower.castShadow = true;
    ponytailGroup.add(tailUpper, tailLower);
    group.add(ponytailGroup);
  } else if (hairstyle === 'side-part-bob') {
    // Crisp asymmetrical bob framing the cheeks cleanly
    for (const side of [-1, 1]) {
      const cheekCurtain = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.086, 0.28, 6),
        side === 1 ? hairMat : hairShadeMat
      );
      cheekCurtain.position.set(side * 0.212, 0.02, -0.015);
      cheekCurtain.rotation.z = side * -0.08;
      cheekCurtain.castShadow = true;
      group.add(cheekCurtain);
    }
    const backBob = new THREE.Mesh(
      new THREE.CylinderGeometry(
        0.18,
        0.21,
        0.27,
        8,
        1,
        false,
        Math.PI * 0.72,
        Math.PI * 1.56
      ),
      hairShadeMat
    );
    backBob.position.set(0, 0.01, -0.055);
    backBob.castShadow = true;
    group.add(backBob);

    const sideSweep = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.072, 0.1), hairMat);
    sideSweep.position.set(0.04, 0.185, 0.135);
    sideSweep.rotation.set(0.12, -0.15, -0.22);
    group.add(sideSweep);
  } else {
    // twin-buns: playful twin top-side buns with golden ties + neat center part
    const partLeft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.062, 0.095), hairMat);
    partLeft.position.set(-0.07, 0.185, 0.13);
    partLeft.rotation.z = 0.2;
    const partRight = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.062, 0.095), hairMat);
    partRight.position.set(0.07, 0.185, 0.13);
    partRight.rotation.z = -0.2;
    group.add(partLeft, partRight);

    for (const side of [-1, 1]) {
      const bun = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.105, 0),
        side === -1 ? hairMat : hairShadeMat
      );
      bun.position.set(side * 0.215, 0.22, -0.06);
      bun.castShadow = true;
      group.add(bun);

      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 5, 8), ribbonMat);
      tie.position.set(side * 0.185, 0.195, -0.05);
      tie.rotation.y = side * 0.7;
      tie.rotation.x = 0.4;
      group.add(tie);
    }
  }

  return { group, ponytailGroup };
}

function buildEyebrowsMesh(
  style: EyebrowStyleId,
  browMat: THREE.MeshStandardMaterial
): THREE.Group {
  const group = new THREE.Group();
  group.name = `Eyebrows_${style}`;

  // Smooth curved brows hugging the sculpted brow ridge cleanly
  for (const side of [-1, 1] as const) {
    let points: THREE.Vector3[];
    let radius: number;

    if (style === 'determined') {
      radius = 0.008;
      points = [
        new THREE.Vector3(side * 0.036, 0.044, 0.194),
        new THREE.Vector3(side * 0.068, 0.055, 0.189),
        new THREE.Vector3(side * 0.104, 0.064, 0.172),
      ];
    } else if (style === 'arched') {
      radius = 0.0062;
      points = [
        new THREE.Vector3(side * 0.038, 0.052, 0.193),
        new THREE.Vector3(side * 0.072, 0.066, 0.188),
        new THREE.Vector3(side * 0.106, 0.052, 0.171),
      ];
    } else if (style === 'thick') {
      radius = 0.0102;
      points = [
        new THREE.Vector3(side * 0.036, 0.053, 0.194),
        new THREE.Vector3(side * 0.071, 0.061, 0.189),
        new THREE.Vector3(side * 0.108, 0.054, 0.171),
      ];
    } else {
      // classic: gentle expressive serene arch
      radius = 0.007;
      points = [
        new THREE.Vector3(side * 0.038, 0.052, 0.193),
        new THREE.Vector3(side * 0.07, 0.06, 0.188),
        new THREE.Vector3(side * 0.105, 0.053, 0.171),
      ];
    }

    const curve = new THREE.CatmullRomCurve3(points);
    const tubeGeo = new THREE.TubeGeometry(curve, 12, radius, 8, false);
    tubeGeo.computeVertexNormals();
    const brow = new THREE.Mesh(tubeGeo, browMat);
    group.add(brow);
  }

  return group;
}

function buildFacialFeatureMesh(
  feature: FacialFeatureId,
  hairShadeHex: string
): THREE.Group {
  const group = new THREE.Group();
  group.name = `FacialFeature_${feature}`;

  if (feature === 'none') return group;

  if (feature === 'freckles') {
    const freckleMat = makeMat('#9c6244', 0.88, 0.02, false);
    const coords: readonly [number, number, number][] = [
      [-0.084, -0.044, 0.184],
      [-0.064, -0.051, 0.191],
      [-0.102, -0.036, 0.174],
      [0.084, -0.044, 0.184],
      [0.064, -0.051, 0.191],
      [0.102, -0.036, 0.174],
      [-0.014, -0.028, 0.203],
      [0.014, -0.028, 0.203],
    ];
    for (const [x, y, z] of coords) {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0052, 8, 6), freckleMat);
      dot.scale.set(1, 1, 0.45);
      dot.position.set(x, y, z);
      group.add(dot);
    }
  } else if (feature === 'bandaid') {
    const stripMat = makeMat('#e2c79d', 0.88, 0.02, false);
    const padMat = makeMat('#f2eadc', 0.9, 0.02, false);
    const stripCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.042, -0.014, 0.194),
      new THREE.Vector3(0, -0.018, 0.209),
      new THREE.Vector3(0.042, -0.024, 0.194),
    ]);
    const stripGeo = new THREE.TubeGeometry(stripCurve, 10, 0.011, 8, false);
    stripGeo.scale(1, 1, 0.45);
    const strip = new THREE.Mesh(stripGeo, stripMat);
    strip.position.z = 0.114;
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), padMat);
    pad.scale.set(1.25, 0.72, 0.35);
    pad.position.set(0, -0.018, 0.21);
    pad.rotation.z = -0.12;
    group.add(strip, pad);
  } else if (feature === 'rosy-cheeks') {
    const blushMat = makeMat('#d4837a', 0.9, 0.02, false);
    for (const side of [-1, 1]) {
      const blush = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 8), blushMat);
      blush.scale.set(1.18, 0.62, 0.22);
      blush.position.set(side * 0.092, -0.047, 0.183);
      blush.rotation.y = side * 0.36;
      group.add(blush);
    }
  } else if (feature === 'wind-mark') {
    const markMat = makeMat('#2e8c82', 0.84, 0.04, false);
    const curve1 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.076, -0.048, 0.186),
      new THREE.Vector3(-0.098, -0.042, 0.178),
      new THREE.Vector3(-0.118, -0.036, 0.166),
    ]);
    const curve2 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.078, -0.06, 0.184),
      new THREE.Vector3(-0.098, -0.055, 0.176),
      new THREE.Vector3(-0.114, -0.05, 0.167),
    ]);
    group.add(
      new THREE.Mesh(new THREE.TubeGeometry(curve1, 8, 0.0042, 6, false), markMat),
      new THREE.Mesh(new THREE.TubeGeometry(curve2, 8, 0.0038, 6, false), markMat)
    );
    const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.009, 0), markMat);
    diamond.position.set(-0.123, -0.031, 0.163);
    group.add(diamond);
  } else if (feature === 'short-beard') {
    const beardMat = makeMat(hairShadeHex, 0.88, 0.02, false);
    const chinBeard = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 10), beardMat);
    chinBeard.scale.set(1.15, 0.88, 0.85);
    chinBeard.position.set(0, -0.155, 0.146);
    const mustacheCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.044, -0.084, 0.178),
      new THREE.Vector3(0, -0.075, 0.194),
      new THREE.Vector3(0.044, -0.084, 0.178),
    ]);
    const mustache = new THREE.Mesh(
      new THREE.TubeGeometry(mustacheCurve, 10, 0.0095, 8, false),
      beardMat
    );
    for (const side of [-1, 1]) {
      const jawPatch = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.024, 0.066, 5, 8),
        beardMat
      );
      jawPatch.position.set(side * 0.098, -0.112, 0.115);
      jawPatch.rotation.set(0.35, side * 0.45, side * 0.22);
      group.add(jawPatch);
    }
    group.add(chinBeard, mustache);
  }

  return group;
}

/**
 * Builds the upper-body modular outfit in torsoGroup local space
 * (waist sits at y = 0.02, chest center at y = 0.28, shoulder line at y = 0.48).
 */
function buildOutfitMesh(
  outfit: AvatarAppearance['outfit'],
  primaryHex: string,
  shadeHex: string,
  accentHex: string,
  finish: MaterialFinishOption
): THREE.Group {
  const group = new THREE.Group();
  group.name = `Outfit_${outfit}`;

  const clothMat = makeMat(
    primaryHex,
    finish.roughness,
    finish.metalness,
    finish.flatShading
  );
  const shadeMat = makeMat(
    shadeHex,
    Math.min(0.95, finish.roughness + 0.06),
    finish.metalness,
    finish.flatShading
  );
  const accentMat = makeMat(
    accentHex,
    finish.roughness * 0.94,
    finish.metalness,
    finish.flatShading
  );
  const trimMat = makeMat('#d4a64a', finish.trimRoughness, finish.trimMetalness, true);
  const shirtMat = makeMat('#e9e2d2', 0.88, 0.02, true);

  // Soft-sculpted smooth torso & clothing harmonizing with sculpted head & hands
  const clothSmoothMat = makeMat(primaryHex, finish.roughness, finish.metalness, false);
  const shadeSmoothMat = makeMat(
    shadeHex,
    Math.min(0.95, finish.roughness + 0.04),
    finish.metalness,
    false
  );
  const accentSmoothMat = makeMat(
    accentHex,
    finish.roughness * 0.94,
    finish.metalness,
    false
  );

  // Sculpted tapered torso core
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.205, 0.172, 0.48, 16),
    clothSmoothMat
  );
  torso.scale.set(1.14, 1, 0.78);
  torso.position.set(0, 0.28, 0);
  torso.castShadow = true;
  torso.receiveShadow = true;
  group.add(torso);

  // Belt + brass buckle around waist
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.192, 0.196, 0.06, 16),
    shadeSmoothMat
  );
  belt.scale.set(1.12, 1, 0.82);
  belt.position.set(0, 0.055, 0);
  group.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.062, 0.04), trimMat);
  buckle.position.set(0, 0.055, 0.158);
  group.add(buckle);

  if (outfit === 'breeze-jacket') {
    const innerVest = new THREE.Mesh(
      new THREE.CylinderGeometry(0.168, 0.148, 0.43, 16, 1, false, -0.58, 1.16),
      accentSmoothMat
    );
    innerVest.scale.set(1.12, 1, 0.96);
    innerVest.position.set(0, 0.288, 0.008);
    group.add(innerVest);

    for (const side of [-1, 1]) {
      // Sleek tailored front jacket panel hugging the torso silhouette cleanly
      const lapel = new THREE.Mesh(
        new THREE.BoxGeometry(0.098, 0.415, 0.032),
        clothSmoothMat
      );
      lapel.position.set(side * 0.122, 0.285, 0.138);
      lapel.rotation.y = side * -0.26;
      lapel.castShadow = true;
      group.add(lapel);

      const pocket = new THREE.Mesh(
        new THREE.BoxGeometry(0.068, 0.056, 0.02),
        shadeSmoothMat
      );
      pocket.position.set(side * 0.126, 0.145, 0.15);
      pocket.rotation.y = side * -0.26;
      group.add(pocket);

      // Soft ergonomic rounded shoulder cap
      const shoulderPad = new THREE.Mesh(
        new THREE.SphereGeometry(0.084, 14, 10),
        shadeSmoothMat
      );
      shoulderPad.scale.set(1.04, 0.68, 0.92);
      shoulderPad.position.set(side * 0.222, 0.466, 0);
      shoulderPad.castShadow = true;
      group.add(shoulderPad);
    }

    // Smooth contoured rolled jacket collar framing the neck cleanly without jagged edges
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.105, 0.024, 10, 20),
      shadeSmoothMat
    );
    collar.rotation.x = Math.PI / 2 + 0.12;
    collar.scale.set(1.06, 0.94, 1.0);
    collar.position.set(0, 0.506, -0.004);
    group.add(collar);
  } else if (outfit === 'cartographer-tunic') {
    const hem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.205, 0.265, 0.2, 8),
      clothMat
    );
    hem.scale.set(1.12, 1, 0.84);
    hem.position.set(0, -0.03, 0);
    hem.castShadow = true;
    group.add(hem);

    const capelet = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.22, 8, 1, true),
      accentMat
    );
    capelet.position.set(0, 0.45, -0.015);
    capelet.scale.set(1.1, 1, 0.9);
    capelet.castShadow = true;
    group.add(capelet);

    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.52, 0.34), trimMat);
    strap.position.set(0, 0.28, 0.01);
    strap.rotation.z = 0.58;
    group.add(strap);
  } else if (outfit === 'workshop-overalls') {
    // Cream under-shirt collar
    const shirtCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.175, 0.12, 8),
      shirtMat
    );
    shirtCollar.position.set(0, 0.46, 0);
    group.add(shirtCollar);

    const bib = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.065), clothMat);
    bib.position.set(0, 0.27, 0.145);
    group.add(bib);

    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.115, 0.042), accentMat);
    pocket.position.set(0, 0.29, 0.172);
    group.add(pocket);

    for (const side of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.24, 0.32), shadeMat);
      strap.position.set(side * 0.108, 0.44, 0);
      group.add(strap);

      const button = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 0.02, 6),
        trimMat
      );
      button.rotation.x = Math.PI / 2;
      button.position.set(side * 0.108, 0.37, 0.182);
      group.add(button);
    }

    const sidePouch = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.13, 0.12), accentMat);
    sidePouch.position.set(0.225, 0.03, 0.03);
    group.add(sidePouch);
  } else if (outfit === 'hills-poncho') {
    const poncho = new THREE.Mesh(new THREE.ConeGeometry(0.41, 0.54, 6), clothMat);
    poncho.scale.set(1.06, 1, 0.88);
    poncho.position.set(0, 0.3, 0);
    poncho.castShadow = true;
    group.add(poncho);

    const trimRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.4, 0.06, 6),
      accentMat
    );
    trimRing.scale.set(1.06, 1, 0.88);
    trimRing.position.set(0, 0.06, 0);
    group.add(trimRing);

    const hood = new THREE.Mesh(new THREE.DodecahedronGeometry(0.135, 0), shadeMat);
    hood.position.set(0, 0.49, -0.14);
    hood.scale.set(1.1, 0.65, 0.85);
    group.add(hood);
  } else if (outfit === 'sky-vest') {
    // Aviator cream undershirt + quilted leather vest + collar fur trim
    const undershirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.205, 0.172, 0.46, 8),
      accentMat
    );
    undershirt.scale.set(1.12, 1, 0.76);
    undershirt.position.set(0, 0.28, 0.008);
    group.add(undershirt);

    for (const side of [-1, 1]) {
      const vestPanel = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.42, 0.18), clothMat);
      vestPanel.position.set(side * 0.125, 0.28, 0.04);
      vestPanel.castShadow = true;
      group.add(vestPanel);

      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.025, 0.05), trimMat);
      strap.position.set(side * 0.125, 0.2 + side * 0.06, 0.15);
      group.add(strap);
    }

    const furCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.15, 0.045, 6, 10),
      accentMat
    );
    furCollar.rotation.x = Math.PI / 2;
    furCollar.position.set(0, 0.51, 0);
    group.add(furCollar);
  } else {
    // guardian-coat: long ceremonial explorer trench coat with golden epaulets & split coattails
    const chestPlastron = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.4, 0.05),
      shadeMat
    );
    chestPlastron.position.set(0, 0.3, 0.145);
    group.add(chestPlastron);

    for (let i = 0; i < 3; i += 1) {
      for (const side of [-1, 1]) {
        const btn = new THREE.Mesh(
          new THREE.CylinderGeometry(0.018, 0.018, 0.018, 6),
          trimMat
        );
        btn.rotation.x = Math.PI / 2;
        btn.position.set(side * 0.065, 0.38 - i * 0.11, 0.175);
        group.add(btn);
      }
    }

    for (const side of [-1, 1]) {
      const epaulet = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.032, 0.14), trimMat);
      epaulet.position.set(side * 0.22, 0.51, 0);
      epaulet.rotation.z = side * -0.18;
      group.add(epaulet);

      // Coattail panels flanking the legs
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.32, 0.06), clothMat);
      tail.position.set(side * 0.13, -0.09, -0.08);
      tail.rotation.x = 0.12;
      tail.castShadow = true;
      group.add(tail);
    }

    const highCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.175, 0.12, 8, 1, true),
      clothMat
    );
    highCollar.position.set(0, 0.545, -0.01);
    group.add(highCollar);
  }

  return group;
}

/**
 * Builds a single grounded boot/shoe in footSlot local space (sole bottom at y = 0).
 */
function buildSingleFootwearMesh(
  footwear: AvatarAppearance['footwear'],
  primaryHex: string,
  shadeHex: string,
  finish: MaterialFinishOption
): THREE.Group {
  const group = new THREE.Group();
  group.name = `Foot_${footwear}`;

  const bootMat = makeMat(primaryHex, finish.roughness * 0.94, finish.metalness, true);
  const soleMat = makeMat(shadeHex, 0.9, 0.05, true);
  const accentMat = makeMat('#e9e0cc', finish.trimRoughness, finish.trimMetalness, true);
  const metalTrimMat = makeMat('#9aa6b2', 0.76, 0.12, true);

  // Grounded treaded sole resting flush at y = 0
  const sole = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.052, 0.245), soleMat);
  sole.position.set(0, 0.026, 0.032);
  sole.castShadow = true;
  sole.receiveShadow = true;
  group.add(sole);

  const upperHeight = footwear === 'wind-sneakers' ? 0.135 : 0.215;
  const upper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.08, upperHeight, 6),
    bootMat
  );
  upper.position.set(0, 0.052 + upperHeight / 2, 0);
  upper.castShadow = true;
  group.add(upper);

  // Toe cap
  const toe = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.085, 0.135), bootMat);
  toe.position.set(0, 0.086, 0.086);
  toe.castShadow = true;
  group.add(toe);

  if (footwear === 'trail-boots') {
    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.084, 0.08, 0.052, 6),
      accentMat
    );
    cuff.position.set(0, 0.255, 0);
    group.add(cuff);
    // Lace bars
    for (let i = 0; i < 2; i += 1) {
      const lace = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 0.018), accentMat);
      lace.position.set(0, 0.145 + i * 0.042, 0.072);
      group.add(lace);
    }
  } else if (footwear === 'wind-sneakers') {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.028, 0.18), accentMat);
    stripe.position.set(0, 0.078, 0.028);
    const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.055, 0.03), accentMat);
    tongue.position.set(0, 0.165, 0.068);
    group.add(stripe, tongue);
  } else if (footwear === 'workshop-greaves') {
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.098, 0.155, 0.038),
      metalTrimMat
    );
    plate.position.set(0, 0.185, 0.074);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.024, 0.14), soleMat);
    strap.position.set(0, 0.21, 0);
    group.add(plate, strap);
  } else {
    // ranger-moccasins: stitched wrap + braided ankle collar
    const stitch = new THREE.Mesh(new THREE.BoxGeometry(0.122, 0.016, 0.14), accentMat);
    stitch.position.set(0, 0.115, 0.086);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.076, 0.016, 5, 8), accentMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.23, 0);
    group.add(stitch, collar);
  }

  return group;
}

interface BuiltBackGearResult {
  readonly group: THREE.Group;
  readonly capePanel: THREE.Group | null;
}

/**
 * Builds back equipment in torsoGroup local space (back sits at z ≈ -0.17).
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

  const leatherMat = makeMat('#754a2c', 0.84, 0.05, true);
  const canvasMat = makeMat('#66735a', finish.roughness, 0.04, true);
  const creamMat = makeMat('#dfd4be', 0.88, 0.02, true);
  const brassMat = makeMat('#d4a64a', finish.trimRoughness, finish.trimMetalness, true);
  const crystalMat = makeMat('#3ea8a0', 0.76, 0.08, true);

  if (backGear === 'explorer-pack') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.17), canvasMat);
    body.position.set(0, 0.3, -0.225);
    body.castShadow = true;
    group.add(body);

    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.11, 0.185), leatherMat);
    flap.position.set(0, 0.44, -0.22);
    flap.castShadow = true;
    group.add(flap);

    const bedroll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.058, 0.36, 7),
      creamMat
    );
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.set(0, 0.515, -0.22);
    bedroll.castShadow = true;
    group.add(bedroll);

    for (const side of [-1, 1]) {
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.045, 0.022), brassMat);
      buckle.position.set(side * 0.09, 0.38, -0.315);
      group.add(buckle);
    }

    const canteen = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.11, 6),
      brassMat
    );
    canteen.position.set(0.19, 0.22, -0.21);
    group.add(canteen);
  } else if (backGear === 'travel-cape') {
    const capeMat = makeMat('#3a6650', finish.roughness, 0.04, true);
    const capeTrim = makeMat('#d4a64a', finish.trimRoughness, finish.trimMetalness, true);

    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.055, 0.06), capeTrim);
    clasp.position.set(0, 0.49, -0.14);
    group.add(clasp);

    capePanel = new THREE.Group();
    capePanel.position.set(0, 0.48, -0.16);
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.72, 0.035), capeMat);
    cloth.position.set(0, -0.36, -0.02);
    cloth.castShadow = true;
    const bottomBorder = new THREE.Mesh(
      new THREE.BoxGeometry(0.445, 0.055, 0.04),
      capeTrim
    );
    bottomBorder.position.set(0, -0.7, -0.02);
    capePanel.add(cloth, bottomBorder);
    group.add(capePanel);
  } else if (backGear === 'crystal-satchel') {
    const caseMesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 0.14), leatherMat);
    caseMesh.position.set(0, 0.28, -0.21);
    caseMesh.castShadow = true;
    group.add(caseMesh);

    for (const side of [-1, 0, 1]) {
      const vial = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), crystalMat);
      vial.scale.set(0.75, 1.5, 0.75);
      vial.position.set(side * 0.085, 0.46, -0.21);
      group.add(vial);
    }

    const band = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.045, 0.155), brassMat);
    band.position.set(0, 0.28, -0.21);
    group.add(band);
  } else {
    // wind-glider-pack: folded wooden frame + canvas glider wings
    const hub = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.34, 0.12), leatherMat);
    hub.position.set(0, 0.32, -0.2);
    hub.castShadow = true;
    group.add(hub);

    for (const side of [-1, 1]) {
      const spar = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.56, 0.035), leatherMat);
      spar.position.set(side * 0.15, 0.36, -0.25);
      spar.rotation.z = side * -0.34;
      group.add(spar);

      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.48, 0.024), creamMat);
      wing.position.set(side * 0.19, 0.33, -0.265);
      wing.rotation.z = side * -0.34;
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
 * Splits accessories cleanly into head-mounted (following headGroup local space)
 * and chest-mounted (following torsoGroup local space).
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
    // Rests neatly on forehead above eyebrows (headGroup local y = +0.13)
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.222, 0.02, 5, 14), leatherMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.125, -0.005);
    headAcc.add(band);

    const lensMat = makeMat('#4ab5aa', 0.78, 0.06, true);
    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.062, 0.062, 0.042, 8),
        brassMat
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.set(side * 0.084, 0.135, 0.205);
      headAcc.add(rim);

      const lens = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.048, 0.046, 8),
        lensMat
      );
      lens.rotation.x = Math.PI / 2;
      lens.position.set(side * 0.084, 0.135, 0.21);
      headAcc.add(lens);
    }
  } else if (accessory === 'scholar-glasses') {
    const frameMat = makeMat('#2d3742', 0.78, 0.1, true);
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#c5d2e0',
      roughness: 0.78,
      metalness: 0.04,
      transparent: true,
      opacity: 0.36,
    });
    for (const side of [-1, 1]) {
      const frame = new THREE.Mesh(
        new THREE.TorusGeometry(0.048, 0.008, 5, 12),
        frameMat
      );
      frame.position.set(side * 0.078, -0.002, 0.216);
      headAcc.add(frame);

      const pane = new THREE.Mesh(new THREE.CircleGeometry(0.044, 10), glassMat);
      pane.position.set(side * 0.078, -0.002, 0.215);
      headAcc.add(pane);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.011, 0.012), frameMat);
    bridge.position.set(0, 0.002, 0.218);
    headAcc.add(bridge);
  } else if (accessory === 'explorer-hat') {
    const hatMat = makeMat('#8d6542', 0.88, 0.03, true);
    const bandMat = makeMat('#3a6e4c', 0.86, 0.04, true);
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.36, 0.028, 10),
      hatMat
    );
    brim.position.set(0, 0.21, -0.01);
    brim.rotation.x = -0.14;
    brim.castShadow = true;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.16, 8), hatMat);
    crown.position.set(0, 0.29, -0.02);
    crown.rotation.x = -0.14;
    crown.castShadow = true;
    const ribbon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.218, 0.222, 0.04, 8),
      bandMat
    );
    ribbon.position.set(0, 0.235, -0.014);
    ribbon.rotation.x = -0.14;
    headAcc.add(brim, crown, ribbon);
  } else if (accessory === 'headband') {
    const clothBandMat = makeMat('#c4583c', 0.86, 0.03, true);
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.218, 0.022, 5, 14),
      clothBandMat
    );
    band.rotation.x = Math.PI / 2 - 0.1;
    band.position.set(0, 0.105, -0.006);
    headAcc.add(band);

    const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.038, 0.018), brassMat);
    emblem.position.set(0, 0.115, 0.212);
    headAcc.add(emblem);
  } else if (accessory === 'dario-compass') {
    const cord = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.012, 4, 12), leatherMat);
    cord.rotation.x = Math.PI / 2 + 0.35;
    cord.position.set(0, 0.48, 0.05);
    chestAcc.add(cord);

    compassMesh = new THREE.Group();
    compassMesh.position.set(0, 0.33, 0.195);
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.066, 0.066, 0.026, 8),
      brassMat
    );
    body.rotation.x = Math.PI / 2;
    const dial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.03, 8),
      makeMat('#2b5c66', 0.84, 0.04, true)
    );
    dial.rotation.x = Math.PI / 2;
    const needle = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.024, 0),
      makeMat('#d4b262', 0.78, 0.12, true)
    );
    needle.scale.set(0.6, 1.5, 0.5);
    needle.position.set(0, 0, 0.018);
    compassMesh.add(body, dial, needle);
    chestAcc.add(compassMesh);
  } else if (accessory === 'green-scarf') {
    const scarfMat = makeMat('#3ca34b', finish.roughness, 0.04, true);
    const scarfAccent = makeMat('#267332', finish.roughness, 0.04, true);
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.162, 0.052, 6, 10), scarfMat);
    wrap.rotation.x = Math.PI / 2;
    wrap.position.set(0, 0.54, 0.01);
    wrap.castShadow = true;
    chestAcc.add(wrap);

    const tailLong = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.36, 0.038), scarfMat);
    tailLong.position.set(0.12, 0.37, -0.175);
    tailLong.rotation.set(0.24, 0, -0.16);
    tailLong.castShadow = true;
    const tailShort = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.25, 0.034),
      scarfAccent
    );
    tailShort.position.set(0.05, 0.42, -0.195);
    tailShort.rotation.set(0.3, 0, -0.06);
    chestAcc.add(tailLong, tailShort);
    scarfTails.push(tailLong, tailShort);
  }

  return { headGroup: headAcc, chestGroup: chestAcc, scarfTails, compassMesh };
}

/**
 * Builds the 100% procedural, fully articulated Low Poly 3D Mito rig grounded flush at Y = 0.
 * Features articulated hip/knee legs, shoulder/elbow arms, blinking eyes, clean hairlines,
 * 12 customization slots, and smooth phase-accumulated walk/sprint/idle/interact animations.
 */
export function createMitoRig(initialAppearance: AvatarAppearance): BuiltMitoRig {
  const root = new THREE.Group();
  root.name = 'MitoModularRig';

  const bodyRoot = new THREE.Group();
  bodyRoot.name = 'MitoBodyRoot';
  root.add(bodyRoot);

  // Articulated Hips Group (sits at hip height Y = 0.66)
  const hipsGroup = new THREE.Group();
  hipsGroup.name = 'MitoHips';
  hipsGroup.position.set(0, 0.66, 0);
  bodyRoot.add(hipsGroup);

  // Smooth matte skin & facial materials (strictly roughness >= 0.74, metalness <= 0.12, zero emissive)
  const skinMat = makeMat('#efc29e', 0.8, 0.02, false);
  const skinShadeMat = makeMat('#d9a681', 0.84, 0.02, false);
  const lipUpperMat = makeMat('#b47568', 0.82, 0.02, false);
  const lipLowerMat = makeMat('#c48477', 0.8, 0.02, false);
  const lipSeamMat = makeMat('#8d5248', 0.86, 0.02, false);
  const eyeMat = makeMat('#2d8a3e', 0.74, 0.04, false);
  const scleraMat = makeMat('#f1f2ee', 0.78, 0.02, false);
  const lashMat = makeMat('#1d2128', 0.82, 0.02, false);
  const browMat = makeMat('#252830', 0.85, 0.02, false);
  const sleeveMat = makeMat('#2c3138', 0.86, 0.04, false);
  const cuffMat = makeMat('#1c2026', 0.88, 0.04, false);
  const pantsMat = makeMat('#3b4652', 0.88, 0.04, false);
  const pantsShadeMat = makeMat('#28313a', 0.9, 0.04, false);

  let activeIrisTexture: THREE.CanvasTexture | null = null;
  let lastEyeHex = '';

  // Pelvis core anchored to hipsGroup
  const pelvis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.185, 0.175, 0.16, 16),
    pantsMat
  );
  pelvis.scale.set(1.14, 1, 0.8);
  pelvis.position.set(0, 0.01, 0);
  pelvis.castShadow = true;
  hipsGroup.add(pelvis);

  // Articulated Upper-Body Torso Group (child of hipsGroup at y = +0.04)
  const torsoGroup = new THREE.Group();
  torsoGroup.name = 'MitoTorso';
  torsoGroup.position.set(0, 0.04, 0);
  hipsGroup.add(torsoGroup);

  // Smooth anatomical tapered neck flaring into clavicles
  const neck = new THREE.Mesh(buildSculptedNeckGeometry(), skinMat);
  neck.name = 'MitoNeck';
  neck.position.set(0, 0.495, -0.004);
  neck.castShadow = true;
  neck.receiveShadow = true;
  torsoGroup.add(neck);

  // Articulated Head Group (torso y = 0.785 -> world Y = 1.485, showing clean neck transition)
  const headGroup = new THREE.Group();
  headGroup.name = 'MitoHead';
  headGroup.position.set(0, 0.785, 0);
  torsoGroup.add(headGroup);

  // 1) Continuous smooth-shaded sculpted head + seamless nose + snug ears (1 draw call)
  const headMesh = new THREE.Mesh(buildSculptedHeadGeometry(), skinMat);
  headMesh.name = 'MitoSculptedHead';
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  // 2) Soft recessed inner ear conchae (1 draw call)
  const innerEarsMesh = new THREE.Mesh(buildSculptedInnerEarsGeometry(), skinShadeMat);
  innerEarsMesh.name = 'MitoInnerEars';
  headGroup.add(innerEarsMesh);

  // 3) Curved expressive eyes (ellipsoid sclera + exact-conformed vivid iris + sleek upper lash + calm eyelids)
  const scleraGeos: THREE.BufferGeometry[] = [];
  const irisGeos: THREE.BufferGeometry[] = [];
  const lashGeos: THREE.BufferGeometry[] = [];
  const lowerLidGeos: THREE.BufferGeometry[] = [];
  const eyelidPivots: THREE.Group[] = [];

  for (const side of [-1, 1] as const) {
    const cx = side * EYE_CENTER_X;
    const cy = EYE_CENTER_Y;
    const cz = EYE_CENTER_Z;
    const yaw = side * EYE_YAW;

    // Warm almond-proportioned sclera ellipsoid resting smoothly inside orbital socket
    const scleraGeo = new THREE.SphereGeometry(1, 20, 16);
    scleraGeo.scale(EYE_SCLERA_RX, EYE_SCLERA_RY, EYE_SCLERA_RZ);
    scleraGeo.rotateY(yaw);
    scleraGeo.translate(cx, cy, cz);
    scleraGeo.computeVertexNormals();
    scleraGeos.push(scleraGeo);

    // Exact ellipsoid-conformed curved iris (65% eye width, zero sclera clipping or z-fighting)
    const irisGeo = buildCurvedIrisGeometry(
      0.0238,
      0.0246,
      EYE_SCLERA_RX,
      EYE_SCLERA_RY,
      EYE_SCLERA_RZ,
      0.0018
    );
    irisGeo.rotateY(yaw);
    irisGeo.translate(cx, cy, cz);
    irisGeos.push(irisGeo);

    // Sleek, warm upper eyelash arch framing the upper rim cleanly (no heavy dark eye-bag underneath)
    const upperLashCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-side * 0.032, 0.004, 0.017),
      new THREE.Vector3(-side * 0.012, 0.022, 0.0265),
      new THREE.Vector3(side * 0.014, 0.021, 0.026),
      new THREE.Vector3(side * 0.035, 0.009, 0.016),
    ]);
    const upperLashGeo = new THREE.TubeGeometry(upperLashCurve, 14, 0.0038, 6, false);
    upperLashGeo.rotateY(yaw);
    upperLashGeo.translate(cx, cy, cz);
    upperLashGeo.computeVertexNormals();
    lashGeos.push(upperLashGeo);

    // Soft, flush skin-tone lower lid rim (rested, youthful — zero dark bags)
    const lowerLidCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-side * 0.027, -0.021, 0.017),
      new THREE.Vector3(0, -0.0245, 0.023),
      new THREE.Vector3(side * 0.03, -0.018, 0.016),
    ]);
    const lowerLidGeo = new THREE.TubeGeometry(lowerLidCurve, 10, 0.0034, 6, false);
    lowerLidGeo.rotateY(yaw);
    lowerLidGeo.translate(cx, cy, cz);
    lowerLidGeo.computeVertexNormals();
    lowerLidGeos.push(lowerLidGeo);

    // Animated curved upper eyelid conforming tightly to the sclera ellipsoid
    const eyelidPivot = new THREE.Group();
    eyelidPivot.name = side === -1 ? 'MitoLeftEyelidPivot' : 'MitoRightEyelidPivot';
    eyelidPivot.position.set(cx, cy, cz);
    eyelidPivot.rotation.order = 'YXZ';
    eyelidPivot.rotation.y = yaw;
    eyelidPivot.rotation.x = EYELID_OPEN_ROT_X;

    const lidDomeGeo = new THREE.SphereGeometry(
      1,
      18,
      12,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.56
    );
    lidDomeGeo.scale(
      EYE_SCLERA_RX + 0.0036,
      EYE_SCLERA_RY + 0.0036,
      EYE_SCLERA_RZ + 0.0038
    );
    lidDomeGeo.computeVertexNormals();
    const lidMesh = new THREE.Mesh(lidDomeGeo, skinMat);
    lidMesh.name = side === -1 ? 'MitoLeftEyelid' : 'MitoRightEyelid';
    eyelidPivot.add(lidMesh);

    headGroup.add(eyelidPivot);
    eyelidPivots.push(eyelidPivot);
  }

  const scleraMesh = new THREE.Mesh(mergeStaticGeometries(scleraGeos), scleraMat);
  scleraMesh.name = 'MitoEyeSclerae';
  const irisMesh = new THREE.Mesh(mergeStaticGeometries(irisGeos), eyeMat);
  irisMesh.name = 'MitoEyeIrises';
  const lashMesh = new THREE.Mesh(mergeStaticGeometries(lashGeos), lashMat);
  lashMesh.name = 'MitoEyeLashes';
  const lowerLidMesh = new THREE.Mesh(mergeStaticGeometries(lowerLidGeos), skinMat);
  lowerLidMesh.name = 'MitoLowerEyelids';
  headGroup.add(scleraMesh, irisMesh, lashMesh, lowerLidMesh);

  // 4) Delicate sculpted serene smile (naturally proportioned, gently upturned corners — never puckered)
  const upperLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.034, -0.095, 0.168),
    new THREE.Vector3(-0.013, -0.096, 0.179),
    new THREE.Vector3(0, -0.097, 0.181),
    new THREE.Vector3(0.013, -0.096, 0.179),
    new THREE.Vector3(0.034, -0.095, 0.168),
  ]);
  const upperLipMesh = new THREE.Mesh(
    new THREE.TubeGeometry(upperLipCurve, 14, 0.0034, 8, false),
    lipUpperMat
  );
  upperLipMesh.name = 'MitoUpperLip';

  const lowerLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.025, -0.101, 0.173),
    new THREE.Vector3(0, -0.104, 0.181),
    new THREE.Vector3(0.025, -0.101, 0.173),
  ]);
  const lowerLipMesh = new THREE.Mesh(
    new THREE.TubeGeometry(lowerLipCurve, 12, 0.0044, 8, false),
    lipLowerMat
  );
  lowerLipMesh.name = 'MitoLowerLip';

  const lipSeamCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.036, -0.094, 0.168),
    new THREE.Vector3(-0.015, -0.0985, 0.18),
    new THREE.Vector3(0, -0.0992, 0.1825),
    new THREE.Vector3(0.015, -0.0985, 0.18),
    new THREE.Vector3(0.036, -0.094, 0.168),
  ]);
  const lipSeamMesh = new THREE.Mesh(
    new THREE.TubeGeometry(lipSeamCurve, 14, 0.0018, 6, false),
    lipSeamMat
  );
  lipSeamMesh.name = 'MitoLipSeam';
  headGroup.add(upperLipMesh, lowerLipMesh, lipSeamMesh);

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

  // Articulated Arms (shoulder -> elbow forearm -> seamless tapered wrist -> sculpted 1-DC hand)
  const buildArm = (
    side: -1 | 1
  ): { arm: THREE.Group; forearm: THREE.Group; hand: THREE.Group } => {
    const arm = new THREE.Group();
    arm.name = side === -1 ? 'MitoLeftArm' : 'MitoRightArm';
    arm.position.set(side * 0.256, 0.46, 0);
    // Outward relaxed hang (side=-1 -> -0.10 swings outward -X; side=+1 -> +0.10 swings outward +X)
    arm.rotation.z = side * 0.1;

    const shoulderCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 14, 10),
      sleeveMat
    );
    arm.add(shoulderCap);

    const upperSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.063, 0.054, 0.235, 14),
      sleeveMat
    );
    upperSleeve.position.set(0, -0.118, 0);
    upperSleeve.castShadow = true;
    arm.add(upperSleeve);

    const forearm = new THREE.Group();
    forearm.name = side === -1 ? 'MitoLeftForearm' : 'MitoRightForearm';
    forearm.position.set(0, -0.235, 0);
    arm.add(forearm);

    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.053, 0.044, 14),
      cuffMat
    );
    cuff.position.set(0, -0.02, 0);
    forearm.add(cuff);

    const lowerArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.047, 0.032, 0.172, 14),
      skinMat
    );
    lowerArm.position.set(0, -0.104, 0);
    lowerArm.castShadow = true;
    lowerArm.receiveShadow = true;
    forearm.add(lowerArm);

    const hand = new THREE.Group();
    hand.name = side === -1 ? 'MitoLeftHand' : 'MitoRightHand';
    hand.position.set(0, -0.168, 0.002);
    hand.rotation.z = side * -0.06;

    const handMesh = new THREE.Mesh(buildSculptedHandGeometry(side), skinMat);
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

  // Articulated Legs (hip -> thigh -> knee pivot -> shin -> grounded footSlot at world Y = 0)
  const buildLeg = (
    side: -1 | 1
  ): { leg: THREE.Group; shin: THREE.Group; footSlot: THREE.Group } => {
    const leg = new THREE.Group();
    leg.name = side === -1 ? 'MitoLeftLeg' : 'MitoRightLeg';
    leg.position.set(side * 0.105, 0, 0);

    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.074, 0.3, 14),
      pantsMat
    );
    thigh.position.set(0, -0.15, 0);
    thigh.castShadow = true;
    leg.add(thigh);

    const kneeCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.072, 12, 10),
      pantsShadeMat
    );
    kneeCap.scale.set(1, 0.85, 1.04);
    kneeCap.position.set(0, -0.3, 0.008);
    leg.add(kneeCap);

    const shin = new THREE.Group();
    shin.name = side === -1 ? 'MitoLeftShin' : 'MitoRightShin';
    shin.position.set(0, -0.3, 0);
    leg.add(shin);

    const calf = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.064, 0.22, 14),
      pantsMat
    );
    calf.position.set(0, -0.11, 0);
    calf.castShadow = true;
    shin.add(calf);

    // Foot slot placed at y = -0.36 relative to knee -> 0.66 - 0.30 - 0.36 = 0.00 flush!
    const footSlot = new THREE.Group();
    footSlot.name = side === -1 ? 'Slot_MitoLeftFoot' : 'Slot_MitoRightFoot';
    footSlot.position.set(0, -0.36, 0);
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

  // Reusable color helpers (zero GC inside appearance updates)
  const _lipTint = new THREE.Color('#a85d54');
  const _lipDeep = new THREE.Color('#7a3e38');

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
    // Subtle natural skin-tone-harmonized lip colors across all skin tones
    lipUpperMat.color.set(skin.shadeHex).lerp(_lipTint, 0.24);
    lipLowerMat.color.set(skin.primaryHex).lerp(_lipTint, 0.18);
    lipSeamMat.color.set(skin.shadeHex).lerp(_lipDeep, 0.42);
    browMat.color.set(hairColor.shadeHex);

    if (lastEyeHex !== eyeColor.primaryHex) {
      lastEyeHex = eyeColor.primaryHex;
      const nextTex = createProceduralIrisTexture(eyeColor.primaryHex);
      const prevTex = activeIrisTexture;
      activeIrisTexture = nextTex;
      if (nextTex) {
        eyeMat.color.set('#ffffff');
        eyeMat.map = nextTex;
      } else {
        eyeMat.map = null;
        eyeMat.color.set(eyeColor.primaryHex);
      }
      eyeMat.needsUpdate = true;
      if (prevTex) {
        prevTex.dispose();
      }
    }

    sleeveMat.color.set(outfit.primaryHex);
    sleeveMat.roughness = Math.max(0.74, finish.roughness);
    sleeveMat.metalness = Math.min(0.12, finish.metalness);
    sleeveMat.flatShading = false;
    sleeveMat.needsUpdate = true;

    cuffMat.color.set(outfit.shadeHex);
    cuffMat.roughness = Math.max(0.74, Math.min(0.95, finish.roughness + 0.04));
    cuffMat.needsUpdate = true;

    pantsMat.color.set(pants.primaryHex);
    pantsShadeMat.color.set(pants.shadeHex);

    // Eyebrows & facial features
    clearGroup(eyebrowSlot);
    const builtBrows = buildEyebrowsMesh(appearance.eyebrowStyle, browMat);
    batchGroupMeshesByMaterial(builtBrows);
    eyebrowSlot.add(builtBrows);

    clearGroup(facialFeatureSlot);
    const builtFeature = buildFacialFeatureMesh(
      appearance.facialFeature,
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

    // Outfit slot
    clearGroup(outfitSlot);
    const builtOutfit = buildOutfitMesh(
      appearance.outfit,
      outfit.primaryHex,
      outfit.shadeHex,
      outfit.accentHex ?? '#469943',
      finish
    );
    batchGroupMeshesByMaterial(builtOutfit);
    outfitSlot.add(builtOutfit);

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
    hipsGroup.position.set(0, 0.66, 0);
    hipsGroup.rotation.set(0, 0, 0);
    torsoGroup.position.set(0, 0.04, 0);
    torsoGroup.rotation.set(0, 0, 0);
    torsoGroup.scale.set(1, 1, 1);
    headGroup.rotation.set(0, 0, 0);
    leftArmRig.arm.position.set(-0.256, 0.46, 0);
    rightArmRig.arm.position.set(0.256, 0.46, 0);
    // Outward relaxed shoulder hang clear of hips
    leftArmRig.arm.rotation.set(0.04, 0, -0.1);
    rightArmRig.arm.rotation.set(0.04, 0, 0.1);
    leftArmRig.forearm.rotation.set(-0.18, 0, 0);
    rightArmRig.forearm.rotation.set(-0.18, 0, 0);
    leftArmRig.hand.rotation.set(0.04, 0, 0.06);
    rightArmRig.hand.rotation.set(0.04, 0, -0.06);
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
      interactTimer = 0.46;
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
        resetPose();
        return;
      }

      const clampedTarget = Math.max(0, Math.min(1, walkSpeedRatio));
      const sprintTarget = isSprinting && clampedTarget > 0.2 ? 1 : 0;

      // Determine frame delta safely, supporting both continuous loops & single-shot test calls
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

      if (blendMove > 0.02) {
        const cadence = 8.2 + blendSprint * 3.4;
        stridePhase += stepDt * cadence * (0.45 + 0.55 * blendMove);
      }

      const sinP = Math.sin(stridePhase);
      const cosP = Math.cos(stridePhase);

      // --- Serene, Grounded Idle Kinematics (asymmetric breath, calm sway, relaxed limbs) ---
      const idleWeight = 1 - blendMove;
      // ~3.8s calm asymmetric breathing rhythm (gentle inhale lift, softer exhale settle)
      const breathPhase = elapsedSeconds * 1.65;
      const breathWave =
        (Math.sin(breathPhase) + 0.22 * Math.sin(breathPhase * 2 - 0.6)) / 1.18;
      const breathLag = Math.sin(breathPhase - 0.45);
      // ~8.7s ultra-subtle grounded weight sway
      const swayWave = Math.sin(elapsedSeconds * 0.72);
      const swayLag = Math.sin(elapsedSeconds * 0.72 - 0.35);

      const idleBob = breathWave * 0.005 * idleWeight;
      const idleHeadYaw = Math.sin(elapsedSeconds * 0.52) * 0.045 * idleWeight;
      const idleHeadTilt = Math.sin(elapsedSeconds * 0.38 + 1.1) * 0.022 * idleWeight;
      const idleHeadPitch =
        (-breathWave * 0.016 + Math.sin(elapsedSeconds * 0.64) * 0.01) * idleWeight;

      // Leg & Knee articulation:
      // Negative X rotation swings thigh FORWARD (+Z); positive shin X bends knee BACKWARD (-Z)
      const hipSwingAmp = (0.58 + blendSprint * 0.34) * blendMove;
      const kneeBendAmp = (0.68 + blendSprint * 0.42) * blendMove;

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

      // Feet remain grounded during idle while knees absorb subtle hip sway cleanly
      leftLegRig.leg.rotation.x = leftHipRot;
      rightLegRig.leg.rotation.x = rightHipRot;
      leftLegRig.leg.rotation.z = -swayWave * 0.012 * idleWeight;
      rightLegRig.leg.rotation.z = -swayWave * 0.012 * idleWeight;
      leftLegRig.shin.rotation.x = leftKneeRot;
      rightLegRig.shin.rotation.x = rightKneeRot;

      // Pelvis vertical stride bounce, grounded lateral sway & counter-twist
      const strideBob = Math.abs(sinP) * (0.048 + blendSprint * 0.028) * blendMove;
      const strideDrop = -(0.022 + blendSprint * 0.02) * blendMove;
      hipsGroup.position.x = swayWave * 0.008 * idleWeight;
      hipsGroup.position.y = 0.66 + idleBob + strideBob + strideDrop;
      hipsGroup.rotation.y = sinP * 0.1 * blendMove + swayLag * 0.012 * idleWeight;
      hipsGroup.rotation.z = sinP * 0.038 * blendMove + swayWave * 0.014 * idleWeight;

      // Torso forward lean, subtle ribcage expansion, shoulder-level counter-balance
      torsoGroup.rotation.x =
        (0.09 + blendSprint * 0.14) * blendMove - breathWave * 0.014 * idleWeight;
      torsoGroup.rotation.y = -sinP * 0.14 * blendMove - swayLag * 0.014 * idleWeight;
      torsoGroup.rotation.z = -swayLag * 0.018 * idleWeight;
      const chestExpand = breathWave * idleWeight;
      torsoGroup.scale.set(
        1 + chestExpand * 0.008,
        1 + chestExpand * 0.012,
        1 + chestExpand * 0.018
      );

      // Subtle turn banking
      const clampedBank = Math.max(-0.14, Math.min(0.14, -turnRate * 0.045));
      bodyRoot.rotation.z += (clampedBank - bodyRoot.rotation.z) * damp;

      // Shoulders rise subtly with inhale; arms hang relaxed just clear of the hips
      const shoulderLift = breathWave * 0.0065 * idleWeight;
      leftArmRig.arm.position.y = 0.46 + shoulderLift;
      rightArmRig.arm.position.y = 0.46 + shoulderLift;
      leftArmRig.arm.rotation.z = -0.1 - breathLag * 0.012 * idleWeight;
      rightArmRig.arm.rotation.z = 0.1 + breathLag * 0.012 * idleWeight;

      const armSwingAmp = (0.56 + blendSprint * 0.36) * blendMove;
      const elbowBase = -(0.18 + blendMove * (0.26 + blendSprint * 0.48));
      leftArmRig.arm.rotation.x =
        sinP * armSwingAmp + (0.04 + breathLag * 0.022) * idleWeight;
      rightArmRig.arm.rotation.x =
        -sinP * armSwingAmp + (0.04 - breathLag * 0.018) * idleWeight;

      leftArmRig.forearm.rotation.x =
        elbowBase -
        Math.max(0, -sinP) * 0.34 * blendMove -
        breathLag * 0.024 * idleWeight;
      rightArmRig.forearm.rotation.x =
        elbowBase - Math.max(0, sinP) * 0.34 * blendMove - breathLag * 0.024 * idleWeight;

      // Subtle relaxed wrist hang & micro-sway
      const wristIdle = Math.sin(breathPhase - 0.85) * 0.028 * idleWeight;
      leftArmRig.hand.rotation.set(0.04 + wristIdle, 0, 0.06);
      rightArmRig.hand.rotation.set(0.04 + wristIdle, 0, -0.06);

      // Interact reach gesture (right arm reaches forward briefly + subtle wrist turn + head nod)
      if (interactTimer > 0) {
        interactTimer = Math.max(0, interactTimer - stepDt);
        const t = Math.sin((interactTimer / 0.46) * Math.PI);
        rightArmRig.arm.rotation.x = THREE.MathUtils.lerp(
          rightArmRig.arm.rotation.x,
          -1.05,
          t * 0.85
        );
        rightArmRig.forearm.rotation.x = THREE.MathUtils.lerp(
          rightArmRig.forearm.rotation.x,
          -0.45,
          t * 0.85
        );
        rightArmRig.hand.rotation.y = -0.35 * t;
        headGroup.rotation.x = idleHeadPitch + 0.12 * t;
      } else {
        headGroup.rotation.x = idleHeadPitch - torsoGroup.rotation.x * 0.45;
      }
      headGroup.rotation.y = idleHeadYaw + sinP * 0.045 * blendMove;
      headGroup.rotation.z = idleHeadTilt;

      // Organic curved-eyelid blink sweeping smoothly over eyeball curvature
      const blinkFactor = evaluateSereneBlink(elapsedSeconds);
      const lidRotX = THREE.MathUtils.lerp(
        EYELID_OPEN_ROT_X,
        EYELID_CLOSED_ROT_X,
        blinkFactor
      );
      for (const pivot of eyelidPivots) {
        pivot.rotation.x = lidRotX;
      }

      // Secondary physics: scarf, compass, cape, ponytail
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
      if (activeIrisTexture) {
        eyeMat.map = null;
        activeIrisTexture.dispose();
        activeIrisTexture = null;
      }
      disposeObject3DTree(root);
    },
  };
}
