/**
 * Procedural Low Poly 3D NPC Rig Builder (Stage E17 — Alma & Elara).
 *
 * Strictly obeys PERCEPTRON's Minimal Soft Neumorphism matte PBR rules:
 * - roughness >= 0.80, metalness <= 0.12, flatShading: true
 * - zero emissive / glow / clearcoat
 * - static sub-parts batched by material via batchGroupMeshesByMaterial to stay
 *   well within the < 150 draw-call zone budget
 * - reactive diegetic quest/dialogue indicator above each NPC's head
 */

import * as THREE from 'three';
import type {
  NpcDef,
  NpcIndicatorState,
  NpcPersonalityId,
} from '../core/narrativeEngine';
import { batchGroupMeshesByMaterial } from './dioramaProps';

interface NpcPersonalityProfile {
  readonly breathSpeed: number;
  readonly swaySpeed: number;
  readonly hipSwayAmp: number;
  readonly hipYawAmp: number;
  readonly noticeRange: number;
  readonly greetRange: number;
  readonly turnSpeed: number;
  readonly headTiltEngage: number;
  readonly headPitchEngage: number;
  readonly browLiftEngage: number;
  readonly smileWidthEngage: number;
  readonly squintEngage: number;
}

const PERSONALITY_PROFILES: Readonly<Record<NpcPersonalityId, NpcPersonalityProfile>> = {
  warm_artisan: {
    breathSpeed: 1.8,
    swaySpeed: 0.78,
    hipSwayAmp: 0.018,
    hipYawAmp: 0.052,
    noticeRange: 6.0,
    greetRange: 4.5,
    turnSpeed: 5.0,
    headTiltEngage: 0.065,
    headPitchEngage: -0.035,
    browLiftEngage: 0.011,
    smileWidthEngage: 0.22,
    squintEngage: 0.18,
  },
  wise_scholar: {
    breathSpeed: 1.45,
    swaySpeed: 0.56,
    hipSwayAmp: 0.012,
    hipYawAmp: 0.036,
    noticeRange: 6.8,
    greetRange: 4.8,
    turnSpeed: 4.1,
    headTiltEngage: 0.032,
    headPitchEngage: -0.055,
    browLiftEngage: 0.008,
    smileWidthEngage: 0.15,
    squintEngage: 0.13,
  },
  energetic_scout: {
    breathSpeed: 2.25,
    swaySpeed: 1.05,
    hipSwayAmp: 0.022,
    hipYawAmp: 0.064,
    noticeRange: 6.4,
    greetRange: 4.6,
    turnSpeed: 6.2,
    headTiltEngage: 0.08,
    headPitchEngage: -0.025,
    browLiftEngage: 0.013,
    smileWidthEngage: 0.24,
    squintEngage: 0.2,
  },
  calm_guardian: {
    breathSpeed: 1.3,
    swaySpeed: 0.45,
    hipSwayAmp: 0.009,
    hipYawAmp: 0.028,
    noticeRange: 6.5,
    greetRange: 4.2,
    turnSpeed: 3.4,
    headTiltEngage: 0.018,
    headPitchEngage: -0.02,
    browLiftEngage: 0.005,
    smileWidthEngage: 0.1,
    squintEngage: 0.08,
  },
};

export interface ProceduralNpcRig {
  readonly npcId: string;
  readonly root: THREE.Group;
  readonly baseYaw: number;
  setIndicatorState(state: NpcIndicatorState): void;
  animate(
    elapsed: number,
    reducedMotion: boolean,
    playerX: number,
    playerZ: number,
    dt: number
  ): void;
}

function createMatteNpcMat(color: string, roughness = 0.86, metalness = 0.04) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: Math.max(0.8, roughness),
    metalness: Math.min(0.12, metalness),
    flatShading: true,
  });
}

function shortestAngleDiff(from: number, to: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) {
    diff += Math.PI * 2;
  }
  return diff;
}

function evaluateNpcBlink(elapsed: number, phaseOffset: number): number {
  const t = elapsed + phaseOffset;
  const cycle = ((t % 6.9) + 6.9) % 6.9;
  const evalPulse = (start: number, duration: number): number => {
    if (cycle < start || cycle > start + duration) return 0;
    const u = (cycle - start) / duration;
    if (u < 0.35) {
      const k = u / 0.35;
      return k * k * (3 - 2 * k);
    }
    const k = (u - 0.35) / 0.65;
    return 1 - k * k * (3 - 2 * k);
  };
  return Math.max(evalPulse(2.6, 0.17), evalPulse(6.0, 0.16));
}

export function createProceduralNpcRig(def: NpcDef): ProceduralNpcRig {
  const { palette } = def;
  const root = new THREE.Group();
  root.name = `NpcRig:${def.id}`;
  root.rotation.y = def.yawRadians;

  // Shared matte PBR materials (batched per articulated group to stay well within < 150 DC)
  const skinMat = createMatteNpcMat(palette.skinHex, 0.86, 0.02);
  const mouthMat = createMatteNpcMat(palette.skinHex, 0.88, 0.02);
  mouthMat.color.lerp(new THREE.Color('#9c524a'), 0.32);
  const hairMat = createMatteNpcMat(palette.hairHex, 0.88, 0.02);
  const hairHighlightMat = createMatteNpcMat(
    palette.hairHighlightHex ?? palette.hairHex,
    0.86,
    0.03
  );
  const tunicMat = createMatteNpcMat(palette.tunicHex, 0.86, 0.03);
  const accentMat = createMatteNpcMat(palette.accentHex, 0.85, 0.04);
  const trimMat = createMatteNpcMat(palette.trimHex, 0.8, 0.12);
  const bootMat = createMatteNpcMat(palette.bootHex, 0.9, 0.03);
  const eyeMat = createMatteNpcMat('#1d2834', 0.84, 0.02);
  const frameMat = createMatteNpcMat('#272b33', 0.8, 0.1);
  const patternLightMat = createMatteNpcMat('#e7e8ec', 0.88, 0.02);

  const profile = PERSONALITY_PROFILES[palette.personality ?? 'warm_artisan'];
  const scaleH = palette.bodyScale?.height ?? 1.0;
  const scaleW = palette.bodyScale?.width ?? 1.0;

  // Body proportion group keeps boots flush at Y = 0 while giving each NPC a unique silhouette
  const bodyScaleGroup = new THREE.Group();
  bodyScaleGroup.name = `${def.id}:BodyScale`;
  bodyScaleGroup.scale.set(scaleW, scaleH, scaleW);
  root.add(bodyScaleGroup);

  // Subtle matte contact shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.4, 14),
    new THREE.MeshBasicMaterial({
      color: '#101b26',
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.024;
  root.add(shadow);

  // Lower body (grounded boots & legs, batched by material)
  const lowerGroup = new THREE.Group();
  lowerGroup.name = `${def.id}:Lower`;
  for (const side of [-1, 1] as const) {
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.22), bootMat);
    boot.position.set(side * 0.11, 0.08, 0.02);
    boot.castShadow = true;
    lowerGroup.add(boot);

    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.06, 0.44, 6), bootMat);
    leg.position.set(side * 0.11, 0.36, 0);
    leg.castShadow = true;
    lowerGroup.add(leg);
  }
  batchGroupMeshesByMaterial(lowerGroup);
  bodyScaleGroup.add(lowerGroup);

  // Articulated Hips & Waist Group (YXZ order: lower tunic, belt & hip satchel follow pelvis)
  const HIPS_BASE_Y = 0.56;
  const hipsGroup = new THREE.Group();
  hipsGroup.name = `${def.id}:Hips`;
  hipsGroup.position.set(0, HIPS_BASE_Y, 0);
  hipsGroup.rotation.order = 'YXZ';

  const hipsVisuals = new THREE.Group();
  const lowerTunic = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.28, 0.36, 7),
    tunicMat
  );
  lowerTunic.position.y = 0;
  lowerTunic.castShadow = true;
  hipsVisuals.add(lowerTunic);

  const hemTrim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.282, 0.288, 0.05, 7),
    trimMat
  );
  hemTrim.position.y = -0.16;
  hipsVisuals.add(hemTrim);

  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.214, 0.214, 0.065, 7),
    trimMat
  );
  belt.position.y = 0.21;
  hipsVisuals.add(belt);

  if (palette.propKind === 'lantern_charm') {
    // Alma's braided artisan belt satchel & brass wind-charm anchored to hips
    const satchel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.09), bootMat);
    satchel.position.set(-0.22, 0.16, 0.08);
    satchel.rotation.y = 0.3;
    hipsVisuals.add(satchel);

    const charm = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), trimMat);
    charm.position.set(0.24, 0.14, 0.12);
    hipsVisuals.add(charm);
  }
  batchGroupMeshesByMaterial(hipsVisuals);
  hipsGroup.add(hipsVisuals);
  bodyScaleGroup.add(hipsGroup);

  // Articulated Torso Group (child of hipsGroup at y = +0.16 -> world Y = 0.72)
  const TORSO_BASE_Y = 0.16;
  const torsoGroup = new THREE.Group();
  torsoGroup.name = `${def.id}:Torso`;
  torsoGroup.position.set(0, TORSO_BASE_Y, 0);
  torsoGroup.rotation.order = 'YXZ';

  const torsoVisuals = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.48, 7), tunicMat);
  torso.position.y = 0.24;
  torso.castShadow = true;
  torsoVisuals.add(torso);

  const outfitStyle = palette.outfitStyle ?? 'artisan_tunic';
  if (outfitStyle === 'cardigan_blouse') {
    // Open light-grey cardigan lapels over dark patterned V-neck blouse (Dra. Elara Lumen reference)
    const vNeckInset = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.04), skinMat);
    vNeckInset.position.set(0, 0.43, 0.155);
    vNeckInset.rotation.z = Math.PI / 4;
    torsoVisuals.add(vNeckInset);

    const blouseTrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.022, 0.048),
      patternLightMat
    );
    blouseTrim.position.set(0, 0.34, 0.168);
    torsoVisuals.add(blouseTrim);

    const blouseAccent = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.14, 0.036),
      patternLightMat
    );
    blouseAccent.position.set(0, 0.21, 0.172);
    torsoVisuals.add(blouseAccent);

    // Open cardigan panels framing shoulders, back & front sides
    const cardiganBack = new THREE.Mesh(
      new THREE.CylinderGeometry(
        0.205,
        0.23,
        0.46,
        7,
        1,
        false,
        Math.PI * 0.22,
        Math.PI * 1.56
      ),
      accentMat
    );
    cardiganBack.position.y = 0.24;
    cardiganBack.castShadow = true;
    torsoVisuals.add(cardiganBack);

    for (const side of [-1, 1] as const) {
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.46, 0.08), accentMat);
      lapel.position.set(side * 0.135, 0.24, 0.135);
      lapel.rotation.y = side * -0.22;
      lapel.castShadow = true;
      torsoVisuals.add(lapel);
    }
  } else if (outfitStyle === 'coat') {
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.25, 0.12, 7),
      accentMat
    );
    collar.position.y = 0.44;
    torsoVisuals.add(collar);
  } else if (outfitStyle === 'vest') {
    const vestPanel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.195, 0.22, 0.36, 7),
      accentMat
    );
    vestPanel.position.y = 0.25;
    torsoVisuals.add(vestPanel);
  } else {
    const shawl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.23, 0.27, 0.18, 7),
      accentMat
    );
    shawl.position.y = 0.4;
    shawl.castShadow = true;
    torsoVisuals.add(shawl);
  }

  // Arms
  for (const side of [-1, 1] as const) {
    const upperArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.064, 0.056, 0.38, 6),
      tunicMat
    );
    upperArm.position.set(side * 0.24, 0.24, 0.01);
    upperArm.rotation.z = side * 0.14;
    upperArm.castShadow = true;
    torsoVisuals.add(upperArm);

    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.062, 0.06, 6),
      accentMat
    );
    cuff.position.set(side * 0.265, 0.08, 0.02);
    cuff.rotation.z = side * 0.14;
    torsoVisuals.add(cuff);

    const hand = new THREE.Mesh(new THREE.DodecahedronGeometry(0.055, 0), skinMat);
    hand.position.set(side * 0.275, 0.02, 0.04);
    torsoVisuals.add(hand);
  }

  if (palette.propKind !== 'lantern_charm') {
    // Elara's Root Network archivist field folio held cleanly at her right side
    const folio = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.04), bootMat);
    folio.position.set(0.26, 0.08, 0.14);
    folio.rotation.set(-0.32, -0.45, 0.18);
    folio.castShadow = true;
    torsoVisuals.add(folio);

    const folioClasp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.048), trimMat);
    folioClasp.position.set(0.26, 0.12, 0.14);
    folioClasp.rotation.set(-0.32, -0.45, 0.18);
    torsoVisuals.add(folioClasp);
  }

  batchGroupMeshesByMaterial(torsoVisuals);
  torsoGroup.add(torsoVisuals);
  hipsGroup.add(torsoGroup);

  // Two-Segment Articulated Neck + Head (0.56 + 0.16 + 0.48 + 0.04 = 1.24 world Y exact)
  const neckGroup = new THREE.Group();
  neckGroup.name = `${def.id}:Neck`;
  neckGroup.position.set(0, 0.48, 0);
  neckGroup.rotation.order = 'YXZ';

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.12, 6), skinMat);
  neck.position.y = 0.05;
  neckGroup.add(neck);
  torsoGroup.add(neckGroup);

  const headGroup = new THREE.Group();
  headGroup.name = `${def.id}:Head`;
  headGroup.position.set(0, 0.04, 0);
  headGroup.rotation.order = 'YXZ';

  const headStatic = new THREE.Group();
  const cranium = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 1), skinMat);
  cranium.position.y = 0.21;
  cranium.scale.set(0.96, 1.02, 0.94);
  cranium.castShadow = true;
  headStatic.add(cranium);

  // Subtle faceted ears + optional earrings (gold hoops / studs)
  for (const side of [-1, 1] as const) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.068, 0.044), skinMat);
    ear.position.set(side * 0.192, 0.2, -0.01);
    headStatic.add(ear);

    if (palette.earrings === 'gold_hoops') {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0055, 5, 10), trimMat);
      hoop.position.set(side * 0.205, 0.155, -0.004);
      hoop.rotation.y = Math.PI / 2;
      headStatic.add(hoop);
    } else if (palette.earrings === 'studs') {
      const stud = new THREE.Mesh(new THREE.OctahedronGeometry(0.012, 0), trimMat);
      stud.position.set(side * 0.204, 0.168, 0.004);
      headStatic.add(stud);
    }
  }

  // Distinct low-poly hairstyle per NPC
  const hairCap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.215, 1), hairMat);
  hairCap.position.set(0, 0.255, -0.025);
  hairCap.scale.set(1.02, 0.94, 1.02);
  hairCap.castShadow = true;
  headStatic.add(hairCap);

  if (palette.hairStyle === 'short_silver_crop') {
    // Short sculpted dark crop with soft side-swept bangs & silver temple highlights (Dra. Elara Lumen)
    const crownSweep = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.24), hairMat);
    crownSweep.position.set(0.02, 0.365, 0.015);
    crownSweep.rotation.z = -0.14;
    crownSweep.castShadow = true;
    headStatic.add(crownSweep);

    const silverFringe = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.045, 0.12),
      hairHighlightMat
    );
    silverFringe.position.set(-0.04, 0.355, 0.115);
    silverFringe.rotation.set(0.14, 0.18, -0.18);
    headStatic.add(silverFringe);

    for (const side of [-1, 1] as const) {
      const templeStreak = new THREE.Mesh(
        new THREE.BoxGeometry(0.048, 0.11, 0.14),
        hairHighlightMat
      );
      templeStreak.position.set(side * 0.178, 0.275, 0.02);
      templeStreak.rotation.z = side * 0.08;
      headStatic.add(templeStreak);
    }

    const napeCrop = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.12), hairMat);
    napeCrop.position.set(0, 0.185, -0.155);
    headStatic.add(napeCrop);
  } else if (palette.hairStyle === 'bun') {
    const bun = new THREE.Mesh(new THREE.DodecahedronGeometry(0.105, 0), hairMat);
    bun.position.set(0, 0.36, -0.17);
    bun.castShadow = true;
    headStatic.add(bun);

    const hairpin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.26, 5),
      trimMat
    );
    hairpin.position.set(0, 0.36, -0.17);
    hairpin.rotation.z = 0.85;
    headStatic.add(hairpin);
  } else if (palette.hairStyle === 'braid') {
    const braid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.036, 0.34, 6),
      hairMat
    );
    braid.position.set(0.06, 0.1, -0.18);
    braid.rotation.set(0.16, 0, 0.12);
    headStatic.add(braid);
  } else if (palette.hairStyle === 'spiky') {
    for (let i = -1; i <= 1; i += 1) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.15, 5), hairMat);
      spike.position.set(i * 0.09, 0.4, 0.02);
      spike.rotation.z = -i * 0.28;
      headStatic.add(spike);
    }
  } else {
    for (const side of [-1, 1] as const) {
      const sideLock = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.22, 0.16), hairMat);
      sideLock.position.set(side * 0.165, 0.17, -0.02);
      sideLock.rotation.z = side * 0.1;
      headStatic.add(sideLock);
    }
    const backBob = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.1), hairMat);
    backBob.position.set(0, 0.16, -0.15);
    headStatic.add(backBob);

    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.026, 0.03), trimMat);
    clip.position.set(0.13, 0.29, 0.12);
    clip.rotation.z = -0.35;
    headStatic.add(clip);
  }

  // Optional matte eyewear (half-rim rectangular glasses for Dra. Elara Lumen or round glasses)
  if (palette.eyewear === 'half_rim_glasses') {
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.01, 0.012), frameMat);
    bridge.position.set(0, 0.236, 0.198);
    headStatic.add(bridge);

    for (const side of [-1, 1] as const) {
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.012, 0.014), frameMat);
      topBar.position.set(side * 0.072, 0.244, 0.196);
      headStatic.add(topBar);

      const outerSide = new THREE.Mesh(
        new THREE.BoxGeometry(0.01, 0.042, 0.012),
        frameMat
      );
      outerSide.position.set(side * 0.108, 0.224, 0.194);
      headStatic.add(outerSide);

      const templeArm = new THREE.Mesh(
        new THREE.BoxGeometry(0.01, 0.012, 0.19),
        frameMat
      );
      templeArm.position.set(side * 0.15, 0.232, 0.095);
      templeArm.rotation.y = side * -0.22;
      headStatic.add(templeArm);
    }
  } else if (palette.eyewear === 'round_glasses') {
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.01, 0.012), frameMat);
    bridge.position.set(0, 0.226, 0.198);
    headStatic.add(bridge);
    for (const side of [-1, 1] as const) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.005, 5, 10), frameMat);
      rim.position.set(side * 0.072, 0.222, 0.196);
      headStatic.add(rim);
    }
  }
  batchGroupMeshesByMaterial(headStatic);
  headGroup.add(headStatic);

  // Expressive Facial Features: Eye Gaze, Eyelids, Eyebrows & Mouth (each batched -> 1 DC per feature)
  const eyeGazeGroup = new THREE.Group();
  eyeGazeGroup.name = `${def.id}:EyeGaze`;
  for (const side of [-1, 1] as const) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.044, 0.02), eyeMat);
    eye.position.set(side * 0.072, 0.22, 0.175);
    eyeGazeGroup.add(eye);
  }
  batchGroupMeshesByMaterial(eyeGazeGroup);
  headGroup.add(eyeGazeGroup);

  const eyelidsGroup = new THREE.Group();
  eyelidsGroup.name = `${def.id}:Eyelids`;
  eyelidsGroup.position.set(0, 0.244, 0.184);
  for (const side of [-1, 1] as const) {
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.048, 0.008), skinMat);
    lid.position.set(side * 0.072, -0.024, 0);
    eyelidsGroup.add(lid);
  }
  batchGroupMeshesByMaterial(eyelidsGroup);
  eyelidsGroup.scale.y = 0.02;
  headGroup.add(eyelidsGroup);

  const eyebrowsGroup = new THREE.Group();
  eyebrowsGroup.name = `${def.id}:Eyebrows`;
  for (const side of [-1, 1] as const) {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.016, 0.02), hairMat);
    brow.position.set(side * 0.072, 0.268, 0.178);
    brow.rotation.z = side * -0.08;
    eyebrowsGroup.add(brow);
  }
  batchGroupMeshesByMaterial(eyebrowsGroup);
  headGroup.add(eyebrowsGroup);

  const MOUTH_BASE_Y = 0.135;
  const mouthMesh = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.012, 0.016), mouthMat);
  mouthMesh.name = `${def.id}:Mouth`;
  mouthMesh.position.set(0, MOUTH_BASE_Y, 0.178);
  headGroup.add(mouthMesh);

  neckGroup.add(headGroup);

  // Reactive matte diegetic quest / dialogue indicator above head (zero glow)
  const indicatorGroup = new THREE.Group();
  indicatorGroup.name = `${def.id}:Indicator`;
  const indicatorBaseY = 2.02;
  indicatorGroup.position.y = indicatorBaseY;

  const indicatorCoreMat = createMatteNpcMat('#d4b262', 0.8, 0.1);
  const indicatorRingMat = createMatteNpcMat('#d4b262', 0.82, 0.1);

  const indicatorDiamond = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.125, 0),
    indicatorCoreMat
  );
  indicatorDiamond.scale.set(0.85, 1.35, 0.85);
  indicatorGroup.add(indicatorDiamond);

  const indicatorHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.2, 0.028, 6, 14),
    indicatorRingMat
  );
  indicatorHalo.rotation.x = Math.PI / 2;
  indicatorGroup.add(indicatorHalo);

  root.add(indicatorGroup);

  let currentYaw = def.yawRadians;
  let indicatorState: NpcIndicatorState = 'dialogue';
  let smoothEngage = 0;
  let smoothLookYaw = 0;
  let smoothGazeX = 0;
  const phaseOffset = def.position[0] * 1.37 + def.position[1] * 0.91;

  const applyIndicator = (next: NpcIndicatorState) => {
    indicatorState = next;
    if (next === 'none') {
      indicatorGroup.visible = false;
      return;
    }
    indicatorGroup.visible = true;
    if (next === 'quest_objective') {
      indicatorCoreMat.color.set('#d4b262');
      indicatorRingMat.color.set('#d4b262');
      indicatorDiamond.scale.set(0.92, 1.42, 0.92);
      indicatorHalo.visible = true;
    } else if (next === 'quest_available') {
      indicatorCoreMat.color.set('#d4b262');
      indicatorRingMat.color.set('#5fa833');
      indicatorDiamond.scale.set(0.82, 1.28, 0.82);
      indicatorHalo.visible = true;
    } else {
      indicatorCoreMat.color.set('#4ab5aa');
      indicatorDiamond.scale.set(0.68, 1.02, 0.68);
      indicatorHalo.visible = false;
    }
  };

  applyIndicator('dialogue');

  return {
    npcId: def.id,
    root,
    baseYaw: def.yawRadians,
    setIndicatorState: applyIndicator,
    animate(elapsed, reducedMotion, playerX, playerZ, dt) {
      // Progressive attention toward Mito: eyes & neck lead before body turns smoothly
      const dx = playerX - root.position.x;
      const dz = playerZ - root.position.z;
      const distSq = dx * dx + dz * dz;
      const inNoticeRange = distSq < profile.noticeRange * profile.noticeRange;
      const inGreetRange = distSq < profile.greetRange * profile.greetRange;
      const angleToPlayer = Math.atan2(dx, dz);
      const desiredYaw = inGreetRange ? angleToPlayer : def.yawRadians;
      const stepDt = Math.min(0.05, Math.max(0.001, dt));

      if (reducedMotion) {
        currentYaw = desiredYaw;
        root.rotation.y = currentYaw;
        smoothEngage = 0;
        smoothLookYaw = 0;
        smoothGazeX = 0;
        hipsGroup.position.set(0, HIPS_BASE_Y, 0);
        hipsGroup.rotation.set(0, 0, 0);
        torsoGroup.position.set(0, TORSO_BASE_Y, 0);
        torsoGroup.rotation.set(0, 0, 0);
        torsoGroup.scale.set(1, 1, 1);
        neckGroup.rotation.set(0, 0, 0);
        headGroup.rotation.set(0, 0, 0);
        eyeGazeGroup.position.set(0, 0, 0);
        eyelidsGroup.scale.y = 0.02;
        eyebrowsGroup.position.set(0, 0, 0);
        mouthMesh.position.set(0, MOUTH_BASE_Y, 0.178);
        mouthMesh.scale.set(1, 1, 1);
        indicatorGroup.position.y = indicatorBaseY;
        return;
      }

      const turnAlpha = 1 - Math.exp(-profile.turnSpeed * stepDt);
      const yawDiff = shortestAngleDiff(currentYaw, desiredYaw);
      currentYaw += yawDiff * turnAlpha;
      root.rotation.y = currentYaw;

      const damp = 1 - Math.exp(-8 * stepDt);
      smoothEngage += ((inGreetRange ? 1 : 0) - smoothEngage) * damp;
      const rawLookDiff = inNoticeRange
        ? Math.max(-0.52, Math.min(0.52, shortestAngleDiff(currentYaw, angleToPlayer)))
        : 0;
      smoothLookYaw += (rawLookDiff - smoothLookYaw) * damp;

      // Personality-driven hip weight shift & pelvic sway counter-balanced by torso breathing
      const breath = Math.sin(elapsed * profile.breathSpeed + phaseOffset);
      const sway = Math.sin(elapsed * profile.swaySpeed + phaseOffset);
      const swayLag = Math.sin(elapsed * profile.swaySpeed + phaseOffset - 0.35);
      const turnWeight = Math.max(-0.18, Math.min(0.18, yawDiff * 0.25));

      hipsGroup.position.x = sway * profile.hipSwayAmp + turnWeight * 0.08;
      hipsGroup.position.y = HIPS_BASE_Y + breath * 0.008;
      hipsGroup.rotation.y = swayLag * profile.hipYawAmp + turnWeight * 0.35;
      hipsGroup.rotation.z = sway * (profile.hipYawAmp * 0.85) + turnWeight * 0.12;

      torsoGroup.position.y = TORSO_BASE_Y + breath * 0.005;
      torsoGroup.rotation.x = -breath * 0.015 + smoothEngage * 0.045;
      torsoGroup.rotation.y = -swayLag * (profile.hipYawAmp * 0.7) + smoothLookYaw * 0.16;
      torsoGroup.rotation.z = -hipsGroup.rotation.z * 0.82;
      torsoGroup.scale.set(1 + breath * 0.006, 1 + breath * 0.01, 1 + breath * 0.014);

      // Two-segment neck (40%) + head (60%) with personality-driven nod & tilt
      const totalHeadPitch =
        Math.sin(elapsed * 0.95 + phaseOffset) * 0.042 +
        smoothEngage * profile.headPitchEngage;
      const totalHeadYaw =
        smoothLookYaw * 0.85 +
        Math.sin(elapsed * 0.55 + phaseOffset) * 0.05 * (1 - smoothEngage);
      const totalHeadRoll =
        Math.sin(elapsed * 0.42 + phaseOffset) * 0.028 +
        smoothEngage * profile.headTiltEngage;

      neckGroup.rotation.x = totalHeadPitch * 0.4;
      neckGroup.rotation.y = totalHeadYaw * 0.42;
      neckGroup.rotation.z = totalHeadRoll * 0.4;
      headGroup.rotation.x = totalHeadPitch * 0.6;
      headGroup.rotation.y = totalHeadYaw * 0.58;
      headGroup.rotation.z = totalHeadRoll * 0.6;

      // Expressive facial features: eye gaze, blink + personality squint, eyebrows & smile
      const idleMicroGaze =
        Math.sin(elapsed * 1.1 + phaseOffset) * 0.003 * (1 - smoothEngage);
      const targetGazeX = Math.max(
        -0.009,
        Math.min(0.009, smoothLookYaw * 0.018 + idleMicroGaze)
      );
      smoothGazeX += (targetGazeX - smoothGazeX) * damp;
      eyeGazeGroup.position.set(smoothGazeX, smoothEngage * 0.002, 0);

      const blink = Math.max(
        evaluateNpcBlink(elapsed, phaseOffset),
        smoothEngage * profile.squintEngage
      );
      eyelidsGroup.scale.y = 0.02 + blink * 0.98;
      eyebrowsGroup.position.y = smoothEngage * profile.browLiftEngage + breath * 0.0015;
      mouthMesh.position.y = MOUTH_BASE_Y + smoothEngage * 0.002;
      mouthMesh.scale.set(
        1 + smoothEngage * profile.smileWidthEngage,
        1 + smoothEngage * 0.15,
        1
      );

      if (indicatorGroup.visible) {
        const bobSpeed = indicatorState === 'quest_objective' ? 2.6 : 1.8;
        indicatorGroup.position.y =
          indicatorBaseY + Math.sin(elapsed * bobSpeed + def.position[0]) * 0.065;
        indicatorDiamond.rotation.y = elapsed * 1.25;
        indicatorHalo.rotation.z = -elapsed * 0.85;
      }
    },
  };
}
