import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { DioramaPaletteTheme, LowPolyCowSpec } from './dioramaProps';

export interface AnimatedCowHerdHandle {
  readonly group: THREE.Group;
  readonly bodyMesh: THREE.Mesh;
  readonly headMeshes: readonly THREE.InstancedMesh[];
  readonly tailMeshes: readonly THREE.InstancedMesh[];
  update(dt: number, elapsed: number, reducedMotion: boolean): void;
  applyPalette(theme: DioramaPaletteTheme): void;
}

interface CowAnimAnchor {
  readonly variant: 'holstein' | 'brown_white';
  readonly variantSlot: number;
  readonly pose: 'standing' | 'resting';
  readonly scale: number;
  readonly rotY: number;
  readonly phaseOffset: number;
  readonly headWorldX: number;
  readonly headWorldY: number;
  readonly headWorldZ: number;
  readonly tailWorldX: number;
  readonly tailWorldY: number;
  readonly tailWorldZ: number;
}

const _animDummy = new THREE.Object3D();
const _baseQuat = new THREE.Quaternion();
const _localQuat = new THREE.Quaternion();
const _eulerTmp = new THREE.Euler();
const _upAxis = new THREE.Vector3(0, 1, 0);

/**
 * Stamps a uniform linear RGB vertex color onto a BufferGeometry and converts it to
 * non-indexed flat facets so adjacent anatomical colors stay razor-sharp when merged.
 */
function paintFacetGeometry(
  source: THREE.BufferGeometry,
  hex: string
): THREE.BufferGeometry {
  const g = source.index ? source.toNonIndexed() : source.clone();
  source.dispose();
  if (!g.getAttribute('normal')) {
    g.computeVertexNormals();
  }
  const pos = g.getAttribute('position');
  const col = new THREE.Color(hex);
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 1) {
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'color') {
      g.deleteAttribute(key);
    }
  }
  return g;
}

function mergeVertexColoredParts(
  parts: readonly THREE.BufferGeometry[]
): THREE.BufferGeometry {
  const merged = mergeGeometries([...parts], false);
  for (const part of parts) {
    part.dispose();
  }
  if (!merged) {
    throw new Error('Failed to merge vertex-colored Low Poly cow geometries');
  }
  merged.computeVertexNormals();
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Builds the articulated head & neck assembly pivoted at the shoulder/neck base (0, 0, 0),
 * extending forward (+Z) so pitch rotates the entire neck+head down naturally toward the grass.
 */
function buildSculptedCowHeadTemplate(
  variant: 'holstein' | 'brown_white'
): THREE.BufferGeometry {
  const coatBase = variant === 'holstein' ? '#f3efe7' : '#f2e8da';
  const patchHex = variant === 'holstein' ? '#29292e' : '#8d5030';
  const muzzleHex = '#dfa69d';
  const hornHex = '#e6d8bd';
  const eyeHex = '#19191d';
  const collarHex = variant === 'holstein' ? '#7a3f28' : '#3a5d48';
  const bellHex = '#d9ae48';

  const parts: THREE.BufferGeometry[] = [];
  const add = (
    geo: THREE.BufferGeometry,
    hex: string,
    lx: number,
    ly: number,
    lz: number,
    rx = 0,
    ry = 0,
    rz = 0
  ) => {
    if (rx !== 0) geo.rotateX(rx);
    if (rz !== 0) geo.rotateZ(rz);
    if (ry !== 0) geo.rotateY(ry);
    geo.translate(lx, ly, lz);
    parts.push(paintFacetGeometry(geo, hex));
  };

  // Sculpted muscular tapered neck extending forward & slightly upward from pivot
  const neck = new THREE.CylinderGeometry(0.17, 0.24, 0.44, 7);
  neck.scale(0.92, 1.0, 1.08);
  add(neck, coatBase, 0, 0.08, 0.16, 0.62);

  // Subtle throat dewlap + leather collar + tiny golden brass cowbell beneath the neck
  const dewlap = new THREE.ConeGeometry(0.12, 0.26, 5);
  dewlap.scale(0.65, 1.0, 1.1);
  add(dewlap, coatBase, 0, -0.06, 0.14, Math.PI * 0.82);

  const collar = new THREE.CylinderGeometry(0.2, 0.21, 0.075, 7);
  collar.scale(0.95, 1.0, 1.1);
  add(collar, collarHex, 0, 0.06, 0.18, 0.64);

  const bell = new THREE.ConeGeometry(0.055, 0.11, 5);
  add(bell, bellHex, 0, -0.14, 0.22, 0.1);

  // Chamfered faceted cow cranium + cheek taper
  const skull = new THREE.CylinderGeometry(0.14, 0.21, 0.44, 6);
  skull.scale(1.02, 1.0, 0.94);
  add(skull, coatBase, 0, 0.19, 0.4, Math.PI * 0.44);

  // Asymmetric facial coat patch across left eye/brow for natural character
  const facePatch = new THREE.CylinderGeometry(0.148, 0.218, 0.24, 6);
  facePatch.scale(1.03, 1.0, 0.95);
  add(facePatch, patchHex, -0.03, 0.22, 0.36, Math.PI * 0.44, 0, 0.12);

  // Forehead tuft / brow crest
  const brow = new THREE.DodecahedronGeometry(0.11, 0);
  brow.scale(1.25, 0.65, 0.85);
  add(brow, patchHex, 0, 0.31, 0.31);

  // Soft wide pink muzzle with subtle faceted nostrils
  const muzzle = new THREE.CylinderGeometry(0.13, 0.155, 0.18, 6);
  muzzle.scale(1.16, 1.0, 0.88);
  add(muzzle, muzzleHex, 0, 0.09, 0.61, Math.PI * 0.48);

  for (const side of [-1, 1]) {
    // Nostrils
    add(new THREE.OctahedronGeometry(0.025, 0), '#6f4440', side * 0.065, 0.11, 0.7);
    // Dark expressive eyes tucked beneath brow
    add(new THREE.OctahedronGeometry(0.034, 0), eyeHex, side * 0.155, 0.22, 0.43);
    // Flared Low Poly ears angled outward
    const ear = new THREE.ConeGeometry(0.075, 0.22, 4);
    ear.scale(0.7, 1.0, 1.15);
    add(ear, patchHex, side * 0.25, 0.25, 0.28, -0.1, 0, -side * 1.18);
    // Two-part gently curved cream horns
    add(
      new THREE.ConeGeometry(0.038, 0.14, 5),
      hornHex,
      side * 0.14,
      0.34,
      0.26,
      -0.15,
      0,
      -side * 0.55
    );
    add(
      new THREE.ConeGeometry(0.026, 0.11, 5),
      hornHex,
      side * 0.2,
      0.42,
      0.27,
      0.1,
      0,
      -side * 0.18
    );
  }

  return mergeVertexColoredParts(parts);
}

/**
 * Builds the articulated tail & fluffy tuft pivoted cleanly at the rump (0, 0, 0)
 * so roll/pitch creates an organic swishing motion.
 */
function buildSculptedCowTailTemplate(
  variant: 'holstein' | 'brown_white'
): THREE.BufferGeometry {
  const coatBase = variant === 'holstein' ? '#f3efe7' : '#f2e8da';
  const tuftHex = variant === 'holstein' ? '#29292e' : '#8d5030';
  const parts: THREE.BufferGeometry[] = [];

  const upper = new THREE.CylinderGeometry(0.028, 0.02, 0.26, 4);
  upper.rotateX(-0.24);
  upper.translate(0, -0.12, -0.04);
  parts.push(paintFacetGeometry(upper, coatBase));

  const lower = new THREE.CylinderGeometry(0.02, 0.015, 0.22, 4);
  lower.rotateX(-0.08);
  lower.translate(0, -0.34, -0.08);
  parts.push(paintFacetGeometry(lower, coatBase));

  const tuft = new THREE.ConeGeometry(0.052, 0.15, 5);
  tuft.rotateX(Math.PI);
  tuft.translate(0, -0.49, -0.09);
  parts.push(paintFacetGeometry(tuft, tuftHex));

  return mergeVertexColoredParts(parts);
}

/**
 * Builds the upgraded Aldea Brisa Low Poly cow herd:
 * - 1 vertex-colored Mesh for sculpted bodies, articulated legs, hooves, udders & coat patches
 * - 2 InstancedMeshes for animated grazing/chewing heads (Holstein + Brown-White)
 * - 2 InstancedMeshes for animated swishing tails (Holstein + Brown-White)
 * Total: 5 DC (+1 DC net over previous static herd) with zero per-frame allocations.
 */
export function buildAnimatedLowPolyCowHerd(
  specs: readonly LowPolyCowSpec[]
): AnimatedCowHerdHandle {
  const group = new THREE.Group();
  group.name = 'AldeaBrisaCowHerd';

  const bodyParts: THREE.BufferGeometry[] = [];
  const anchors: CowAnimAnchor[] = [];
  let holsteinCount = 0;
  let brownCount = 0;

  for (let idx = 0; idx < specs.length; idx += 1) {
    const spec = specs[idx];
    const s = spec.scale ?? 1.0;
    const isResting = spec.pose === 'resting';
    const bodyY = isResting ? 0.34 : 0.78;
    const coatBase = spec.variant === 'holstein' ? '#f3efe7' : '#f2e8da';
    const patchHex = spec.variant === 'holstein' ? '#29292e' : '#8d5030';
    const hoofHex = '#232226';
    const udderHex = '#e6b2ab';
    const cosR = Math.cos(spec.rotY);
    const sinR = Math.sin(spec.rotY);

    const addBody = (
      geo: THREE.BufferGeometry,
      hex: string,
      lx: number,
      ly: number,
      lz: number,
      rx = 0,
      ry = 0,
      rz = 0
    ) => {
      if (rx !== 0) geo.rotateX(rx);
      if (rz !== 0) geo.rotateZ(rz);
      if (ry !== 0) geo.rotateY(ry);
      geo.scale(s, s, s);
      if (spec.rotY !== 0) geo.rotateY(spec.rotY);
      const wx = spec.x + (lx * cosR + lz * sinR) * s;
      const wz = spec.z + (-lx * sinR + lz * cosR) * s;
      geo.translate(wx, spec.y + ly * s, wz);
      bodyParts.push(paintFacetGeometry(geo, hex));
    };

    // Sculpted anatomical barrel torso: broad ribcage + deeper chest + tapered hindquarters
    const barrel = new THREE.CylinderGeometry(0.32, 0.37, 1.18, 8);
    barrel.scale(0.94, 1.0, 0.9);
    addBody(barrel, coatBase, 0, bodyY, 0, Math.PI * 0.5);

    // Raised shoulder withers & chest brisket
    const withers = new THREE.DodecahedronGeometry(0.33, 0);
    withers.scale(0.92, 0.98, 1.06);
    addBody(withers, coatBase, 0, bodyY + 0.04, 0.36);

    // Rounded sculpted rump / hindquarters
    const rump = new THREE.DodecahedronGeometry(0.31, 0);
    rump.scale(0.94, 0.92, 0.96);
    addBody(rump, coatBase, 0, bodyY + 0.01, -0.44);

    // Organic asymmetric coat patches wrapping the ribcage & shoulder (varied per cow index)
    const patchSide = idx % 2 === 0 ? 1 : -1;
    const saddlePatch = new THREE.CylinderGeometry(0.345, 0.378, 0.44, 8);
    saddlePatch.scale(0.96, 1.0, 0.92);
    addBody(saddlePatch, patchHex, patchSide * 0.02, bodyY + 0.02, -0.14, Math.PI * 0.5);

    const shoulderPatch = new THREE.DodecahedronGeometry(0.28, 0);
    shoulderPatch.scale(0.82, 0.92, 1.04);
    addBody(shoulderPatch, patchHex, -patchSide * 0.14, bodyY + 0.05, 0.34);

    const flankPatch = new THREE.DodecahedronGeometry(0.24, 0);
    flankPatch.scale(0.78, 0.85, 0.92);
    addBody(flankPatch, patchHex, patchSide * 0.16, bodyY + 0.03, -0.42);

    if (!isResting) {
      // Soft pink udder beneath rear belly
      const udder = new THREE.DodecahedronGeometry(0.15, 0);
      udder.scale(1.05, 0.82, 1.12);
      addBody(udder, udderHex, 0, bodyY - 0.31, -0.22);

      // Articulated 3-segment legs (muscular upper haunch/shoulder, knee, tapered cannon, cloven hoof)
      const legSpecs: readonly [number, number, boolean][] = [
        [-0.21, 0.38, true],
        [0.21, 0.38, true],
        [-0.21, -0.39, false],
        [0.21, -0.39, false],
      ];
      for (let li = 0; li < legSpecs.length; li += 1) {
        const [lx, lz, isFront] = legSpecs[li];
        const upperColor = li === idx % 4 ? patchHex : coatBase;
        // Upper leg / shoulder or haunch
        addBody(
          new THREE.CylinderGeometry(0.105, 0.072, 0.34, 6),
          upperColor,
          lx,
          0.49,
          lz + (isFront ? 0.02 : -0.02),
          isFront ? 0.06 : -0.1
        );
        // Subtle faceted knee joint
        addBody(new THREE.OctahedronGeometry(0.068, 0), coatBase, lx, 0.31, lz);
        // Tapered lower cannon bone
        addBody(new THREE.CylinderGeometry(0.062, 0.05, 0.25, 5), coatBase, lx, 0.18, lz);
        // Dark beveled cloven hoof
        addBody(
          new THREE.CylinderGeometry(0.056, 0.072, 0.085, 5),
          hoofHex,
          lx,
          0.042,
          lz + 0.015
        );
      }
    } else {
      // Resting cow: tucked folded front & hind legs resting naturally on the meadow grass
      for (const side of [-1, 1]) {
        addBody(
          new THREE.CylinderGeometry(0.08, 0.06, 0.44, 5),
          coatBase,
          side * 0.3,
          0.12,
          0.32,
          Math.PI * 0.48,
          side * 0.35
        );
        addBody(
          new THREE.CylinderGeometry(0.09, 0.065, 0.48, 5),
          coatBase,
          side * 0.32,
          0.13,
          -0.32,
          Math.PI * 0.48,
          -side * 0.25
        );
      }
    }

    // Record animated head & tail world pivot anchors
    const variantSlot = spec.variant === 'holstein' ? holsteinCount++ : brownCount++;
    const headLocalZ = 0.54;
    const headLocalY = isResting ? bodyY + 0.16 : bodyY + 0.14;
    const tailLocalZ = -0.64;
    const tailLocalY = bodyY + 0.12;

    anchors.push({
      variant: spec.variant,
      variantSlot,
      pose: spec.pose,
      scale: s,
      rotY: spec.rotY,
      phaseOffset: idx * 1.47 + 0.35,
      headWorldX: spec.x + headLocalZ * sinR * s,
      headWorldY: spec.y + headLocalY * s,
      headWorldZ: spec.z + headLocalZ * cosR * s,
      tailWorldX: spec.x + tailLocalZ * sinR * s,
      tailWorldY: spec.y + tailLocalY * s,
      tailWorldZ: spec.z + tailLocalZ * cosR * s,
    });
  }

  const sharedMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.87,
    metalness: 0.02,
    flatShading: true,
  });

  const bodyMesh = new THREE.Mesh(mergeVertexColoredParts(bodyParts), sharedMat);
  bodyMesh.name = 'AldeaBrisaCowBodies';
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  const headMeshes: THREE.InstancedMesh[] = [];
  const tailMeshes: THREE.InstancedMesh[] = [];
  let holsteinHeadMesh: THREE.InstancedMesh | null = null;
  let brownHeadMesh: THREE.InstancedMesh | null = null;
  let holsteinTailMesh: THREE.InstancedMesh | null = null;
  let brownTailMesh: THREE.InstancedMesh | null = null;

  if (holsteinCount > 0) {
    holsteinHeadMesh = new THREE.InstancedMesh(
      buildSculptedCowHeadTemplate('holstein'),
      sharedMat,
      holsteinCount
    );
    holsteinHeadMesh.name = 'AldeaBrisaCowHeadsHolstein';
    holsteinHeadMesh.castShadow = true;
    holsteinHeadMesh.frustumCulled = false;

    holsteinTailMesh = new THREE.InstancedMesh(
      buildSculptedCowTailTemplate('holstein'),
      sharedMat,
      holsteinCount
    );
    holsteinTailMesh.name = 'AldeaBrisaCowTailsHolstein';
    holsteinTailMesh.frustumCulled = false;

    group.add(holsteinHeadMesh, holsteinTailMesh);
    headMeshes.push(holsteinHeadMesh);
    tailMeshes.push(holsteinTailMesh);
  }

  if (brownCount > 0) {
    brownHeadMesh = new THREE.InstancedMesh(
      buildSculptedCowHeadTemplate('brown_white'),
      sharedMat,
      brownCount
    );
    brownHeadMesh.name = 'AldeaBrisaCowHeadsBrown';
    brownHeadMesh.castShadow = true;
    brownHeadMesh.frustumCulled = false;

    brownTailMesh = new THREE.InstancedMesh(
      buildSculptedCowTailTemplate('brown_white'),
      sharedMat,
      brownCount
    );
    brownTailMesh.name = 'AldeaBrisaCowTailsBrown';
    brownTailMesh.frustumCulled = false;

    group.add(brownHeadMesh, brownTailMesh);
    headMeshes.push(brownHeadMesh);
    tailMeshes.push(brownTailMesh);
  }

  let settledReducedMotion = false;

  const poseHerd = (elapsed: number, frozen: boolean) => {
    for (let i = 0; i < anchors.length; i += 1) {
      const a = anchors[i];
      const t = frozen ? 0 : elapsed + a.phaseOffset;

      // Smooth organic grazing, chewing & curious head-turn cycles
      let headPitch = 0.04;
      let headYaw = 0;
      let headRoll = 0;
      let tailRoll = 0;
      let tailPitch = 0;

      if (!frozen) {
        if (a.pose === 'standing') {
          // Slow grazing cycle (~11s): lowers neck to meadow grass, chews softly, lifts & looks around
          const grazeCycle = 0.5 + 0.5 * Math.sin(t * 0.55);
          const grazeFactor = Math.max(0, Math.min(1, (grazeCycle - 0.32) / 0.52));
          const smoothGraze = grazeFactor * grazeFactor * (3 - 2 * grazeFactor);
          const chewBob = smoothGraze * Math.sin(t * 4.4) * 0.065;
          headPitch = -0.04 + smoothGraze * 0.64 + chewBob;
          headYaw = (1 - smoothGraze * 0.72) * Math.sin(t * 0.42 + a.phaseOffset) * 0.28;
          headRoll = Math.sin(t * 0.7) * 0.05;
        } else {
          // Resting cow: gentle cud-chewing bob and relaxed side-to-side gaze
          headPitch = 0.08 + Math.sin(t * 2.8) * 0.045;
          headYaw = Math.sin(t * 0.48 + a.phaseOffset) * 0.26;
          headRoll = Math.cos(t * 0.55) * 0.04;
        }

        // Asymmetric natural tail swish with occasional fly-flick burst
        const swishBurst = Math.pow(
          0.5 + 0.5 * Math.sin(t * 0.85 + a.phaseOffset * 1.7),
          3
        );
        tailRoll = Math.sin(t * 2.3 + a.phaseOffset) * (0.14 + swishBurst * 0.34);
        tailPitch = -0.06 - swishBurst * 0.14;
      }

      // Apply head matrix (base cow yaw * local grazing pitch/yaw/roll)
      _baseQuat.setFromAxisAngle(_upAxis, a.rotY);
      _eulerTmp.set(headPitch, headYaw, headRoll, 'YXZ');
      _localQuat.setFromEuler(_eulerTmp);
      _animDummy.position.set(a.headWorldX, a.headWorldY, a.headWorldZ);
      _animDummy.quaternion.copy(_baseQuat).multiply(_localQuat);
      _animDummy.scale.set(a.scale, a.scale, a.scale);
      _animDummy.updateMatrix();

      const targetHead = a.variant === 'holstein' ? holsteinHeadMesh : brownHeadMesh;
      targetHead?.setMatrixAt(a.variantSlot, _animDummy.matrix);

      // Apply tail matrix
      _eulerTmp.set(tailPitch, 0, tailRoll, 'XYZ');
      _localQuat.setFromEuler(_eulerTmp);
      _animDummy.position.set(a.tailWorldX, a.tailWorldY, a.tailWorldZ);
      _animDummy.quaternion.copy(_baseQuat).multiply(_localQuat);
      _animDummy.scale.set(a.scale, a.scale, a.scale);
      _animDummy.updateMatrix();

      const targetTail = a.variant === 'holstein' ? holsteinTailMesh : brownTailMesh;
      targetTail?.setMatrixAt(a.variantSlot, _animDummy.matrix);
    }

    for (const m of headMeshes) {
      m.instanceMatrix.needsUpdate = true;
    }
    for (const m of tailMeshes) {
      m.instanceMatrix.needsUpdate = true;
    }
  };

  // Initialize calm neutral pose immediately so frame 0 renders cleanly
  poseHerd(0.4, false);

  const update = (_dt: number, elapsed: number, reducedMotion: boolean) => {
    if (reducedMotion) {
      if (!settledReducedMotion) {
        poseHerd(0, true);
        settledReducedMotion = true;
      }
      return;
    }
    settledReducedMotion = false;
    poseHerd(elapsed, false);
  };

  const applyPalette = (theme: DioramaPaletteTheme) => {
    const sandCol = new THREE.Color(theme.sandPath);
    const skyBotCol = new THREE.Color(theme.skyBottom);
    const isFrost = sandCol.b > sandCol.r;
    const isDusk = !isFrost && skyBotCol.r > skyBotCol.b + 0.08;
    if (isFrost) {
      sharedMat.color.set('#eef3f7');
    } else if (isDusk) {
      sharedMat.color.set('#f7e8d8');
    } else {
      sharedMat.color.set('#ffffff');
    }
  };

  return {
    group,
    bodyMesh,
    headMeshes,
    tailMeshes,
    update,
    applyPalette,
  };
}
