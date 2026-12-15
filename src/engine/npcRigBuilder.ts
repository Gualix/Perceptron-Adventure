/**
 * Procedural Low Poly 3D NPC Rig Builder (Mito-Standard Craftsmanship).
 *
 * Uses the exact same beveled/faceted Low Poly geometry primitives as Mito:
 * - sculpted planar head with recessed orbital eye shelf, prismatic nose & ears
 * - full expressive eyes (sclera, iris, pupil, catchlight, hinged upper eyelids)
 * - faceted 5-finger hands, beveled garments, boots, hair wedges & accessories
 * - articulated Hips -> Torso -> Neck -> Head hierarchy with personality profiles
 * - strict Minimal Soft Neumorphism matte PBR (roughness >= 0.78, metalness <= 0.12,
 *   flatShading: true, zero emissive/glow/clearcoat, batched by material < 150 DC)
 */

import * as THREE from 'three';
import type {
  NpcDef,
  NpcIndicatorState,
  NpcPersonalityId,
} from '../core/narrativeEngine';
import { batchSolidGroupMeshes, mergeStaticGeometries } from './dioramaProps';
import {
  buildFacetedHairCapGeometry,
  buildFacetedHandGeometry,
  buildFacetedHeadGeometry,
  buildFacetedInnerEarsGeometry,
  buildFacetedNeckGeometry,
  buildPrismaticNoseGeometry,
  computeAnatomicalProportions,
  createBeveledBoxGeometry,
  createBeveledPrismGeometry,
  createFacetedWedgeGeometry,
  createMitoRig,
} from './mitoRigBuilder';

export interface ProceduralNpcRig {
  readonly npcId: string;
  readonly root: THREE.Group;
  readonly baseYaw: number;
  readonly effectiveHeight: number;
  setIndicatorState(state: NpcIndicatorState): void;
  animate(
    elapsed: number,
    reducedMotion: boolean,
    playerX: number,
    playerZ: number,
    dt: number
  ): void;
}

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
    browLiftEngage: 0.01,
    smileWidthEngage: 0.18,
    squintEngage: 0.16,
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
    headPitchEngage: -0.05,
    browLiftEngage: 0.007,
    smileWidthEngage: 0.13,
    squintEngage: 0.12,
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
    browLiftEngage: 0.012,
    smileWidthEngage: 0.2,
    squintEngage: 0.18,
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
    smileWidthEngage: 0.09,
    squintEngage: 0.08,
  },
};

// Shared Mito-standard facial coordinates (headGroup local space)
const EYE_X = 0.064;
const EYE_Y = 0.012;
const EYE_Z = 0.161;
const EYELID_OPEN_ROT_X = 1.54;
const EYELID_CLOSED_ROT_X = 0.0;
const UPPER_LIP_BASE_Y = -0.088;
const LOWER_LIP_BASE_Y = -0.099;

function createMatteNpcMat(color: string, roughness = 0.86, metalness = 0.04) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: Math.max(0.78, Math.min(0.96, roughness)),
    metalness: Math.min(0.12, Math.max(0, metalness)),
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

function buildNpcIndicator(
  npcId: string,
  indicatorBaseY: number
): {
  indicatorGroup: THREE.Group;
  indicatorDiamond: THREE.Mesh;
  indicatorHalo: THREE.Mesh;
  applyIndicator: (next: NpcIndicatorState) => void;
  getState: () => NpcIndicatorState;
} {
  const indicatorGroup = new THREE.Group();
  indicatorGroup.name = `${npcId}:Indicator`;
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

  let indicatorState: NpcIndicatorState = 'dialogue';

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
    indicatorGroup,
    indicatorDiamond,
    indicatorHalo,
    applyIndicator,
    getState: () => indicatorState,
  };
}

function createModularNpcRig(def: NpcDef): ProceduralNpcRig {
  const { palette } = def;
  const modular = palette.modularAppearance!;
  const resolvedHeight = modular.bodyHeight ?? palette.bodyScale?.height ?? 1.0;
  const resolvedBuild = modular.bodyBuild ?? palette.bodyScale?.width ?? 1.0;

  const root = new THREE.Group();
  root.name = `NpcRig:${def.id}`;
  root.rotation.y = def.yawRadians;

  const profile = PERSONALITY_PROFILES[palette.personality ?? 'warm_artisan'];
  const shadowRadius = 0.42 * (1 + (resolvedBuild - 1) * 0.35);

  // Subtle matte contact shadow (hidden automatically in studio mode when pedestal shadow is active)
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(shadowRadius, 14),
    new THREE.MeshBasicMaterial({
      color: '#101b26',
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  shadow.name = `${def.id}:WorldContactShadow`;
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.018;
  root.add(shadow);

  const mitoRig = createMitoRig({
    ...modular,
    faceShape: modular.faceShape,
    bodyHeight: resolvedHeight,
    bodyBuild: resolvedBuild,
    bodySilhouette: modular.bodySilhouette,
  });
  mitoRig.root.name = `${def.id}:ModularBody`;
  root.add(mitoRig.root);

  const effectiveHeight = mitoRig.getEffectiveHeight();
  const indicatorBaseY = effectiveHeight + 0.38;
  const indicator = buildNpcIndicator(def.id, indicatorBaseY);
  root.add(indicator.indicatorGroup);

  let currentYaw = def.yawRadians;
  let smoothEngage = 0;
  let smoothLookYaw = 0;
  const phaseOffset = def.position[0] * 1.37 + def.position[1] * 0.91;

  return {
    npcId: def.id,
    root,
    baseYaw: def.yawRadians,
    effectiveHeight,
    setIndicatorState: indicator.applyIndicator,
    animate(elapsed, reducedMotion, playerX, playerZ, dt) {
      const dx = playerX - root.position.x;
      const dz = playerZ - root.position.z;
      const distSq = dx * dx + dz * dz;
      const inNoticeRange = distSq < profile.noticeRange * profile.noticeRange;
      const inGreetRange = distSq < profile.greetRange * profile.greetRange;
      const angleToPlayer = Math.atan2(dx, dz);
      const desiredYaw = inGreetRange ? angleToPlayer : def.yawRadians;
      const stepDt = Math.min(0.05, Math.max(0.001, dt));

      mitoRig.animate(elapsed + phaseOffset * 0.25, reducedMotion, 0, stepDt, false, 0);

      if (reducedMotion) {
        currentYaw = desiredYaw;
        root.rotation.y = currentYaw;
        smoothEngage = 0;
        smoothLookYaw = 0;
        indicator.indicatorGroup.position.y = indicatorBaseY;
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

      // Blend personality gaze & welcoming nod cleanly on top of Mito's serene idle
      mitoRig.torsoGroup.rotation.y += smoothLookYaw * 0.14;
      mitoRig.torsoGroup.rotation.x += smoothEngage * 0.032;
      mitoRig.neckGroup.rotation.y += smoothLookYaw * 0.36;
      mitoRig.neckGroup.rotation.x += smoothEngage * profile.headPitchEngage * 0.4;
      mitoRig.neckGroup.rotation.z += smoothEngage * profile.headTiltEngage * 0.4;
      mitoRig.headGroup.rotation.y += smoothLookYaw * 0.5;
      mitoRig.headGroup.rotation.x += smoothEngage * profile.headPitchEngage * 0.6;
      mitoRig.headGroup.rotation.z += smoothEngage * profile.headTiltEngage * 0.6;

      if (indicator.indicatorGroup.visible) {
        const bobSpeed = indicator.getState() === 'quest_objective' ? 2.6 : 1.8;
        indicator.indicatorGroup.position.y =
          indicatorBaseY + Math.sin(elapsed * bobSpeed + def.position[0]) * 0.065;
        indicator.indicatorDiamond.rotation.y = elapsed * 1.25;
        indicator.indicatorHalo.rotation.z = -elapsed * 0.85;
      }
    },
  };
}

export function createProceduralNpcRig(def: NpcDef): ProceduralNpcRig {
  const { palette } = def;
  if (palette.modularAppearance) {
    return createModularNpcRig(def);
  }
  const root = new THREE.Group();
  root.name = `NpcRig:${def.id}`;
  root.rotation.y = def.yawRadians;

  // Harmonized matte PBR materials matching Mito's visual standard
  const skinMat = createMatteNpcMat(palette.skinHex, 0.82, 0.02);
  const skinShadeMat = createMatteNpcMat(palette.skinHex, 0.86, 0.02);
  skinShadeMat.color.multiplyScalar(0.88);
  const noseMat = createMatteNpcMat(palette.skinHex, 0.82, 0.02);
  noseMat.color.lerp(new THREE.Color('#d9664c'), 0.26);
  const lipUpperMat = createMatteNpcMat(palette.skinHex, 0.84, 0.02);
  lipUpperMat.color.lerp(new THREE.Color('#a85d54'), 0.28);
  const lipLowerMat = createMatteNpcMat(palette.skinHex, 0.82, 0.02);
  lipLowerMat.color.lerp(new THREE.Color('#a85d54'), 0.2);

  const scleraMat = createMatteNpcMat('#f3f3ee', 0.78, 0.02);
  const irisMat = createMatteNpcMat(
    palette.personality === 'wise_scholar' ? '#4a3525' : '#3a5a44',
    0.78,
    0.04
  );
  const pupilMat = createMatteNpcMat('#161a22', 0.78, 0.02);
  const catchlightMat = createMatteNpcMat('#fafbf8', 0.78, 0.02);

  const hairMat = createMatteNpcMat(palette.hairHex, 0.86, 0.02);
  const hairHighlightMat = createMatteNpcMat(
    palette.hairHighlightHex ?? palette.hairHex,
    0.84,
    0.03
  );
  const tunicMat = createMatteNpcMat(palette.tunicHex, 0.86, 0.03);
  const accentMat = createMatteNpcMat(palette.accentHex, 0.85, 0.04);
  const trimMat = createMatteNpcMat(palette.trimHex, 0.8, 0.12);
  const bootMat = createMatteNpcMat(palette.bootHex, 0.88, 0.04);
  const leatherDarkMat = createMatteNpcMat('#422714', 0.88, 0.04);
  const frameMat = createMatteNpcMat('#272b33', 0.8, 0.1);
  const patternLightMat = createMatteNpcMat('#e7e8ec', 0.88, 0.02);

  const profile = PERSONALITY_PROFILES[palette.personality ?? 'warm_artisan'];
  const props = computeAnatomicalProportions(
    palette.bodyScale?.height,
    palette.bodyScale?.width
  );
  const scaleH = props.bodyHeight;
  const scaleW = props.bodyBuild;

  // Subtle matte contact shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.42 * (1 + (scaleW - 1) * 0.32), 14),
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
  shadow.name = `${def.id}:WorldContactShadow`;
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.024;
  root.add(shadow);

  // Body proportion group keeps boots flush at Y = 0 while giving each NPC a unique silhouette
  const bodyScaleGroup = new THREE.Group();
  bodyScaleGroup.name = `${def.id}:BodyScale`;
  bodyScaleGroup.scale.set(scaleW, scaleH, scaleW);
  root.add(bodyScaleGroup);

  // 1) Lower body: beveled boots & sturdy legs grounded flush at Y = 0.00
  const lowerGroup = new THREE.Group();
  lowerGroup.name = `${def.id}:Lower`;
  for (const side of [-1, 1] as const) {
    const bootSole = new THREE.Mesh(
      createBeveledBoxGeometry(0.16, 0.06, 0.24, 0.014, 0.96, 0.96, 1.02, 1.02),
      leatherDarkMat
    );
    bootSole.position.set(side * 0.118, 0.03, 0.025);
    bootSole.castShadow = false;
    lowerGroup.add(bootSole);

    const bootUpper = new THREE.Mesh(
      createBeveledBoxGeometry(0.15, 0.14, 0.21, 0.022, 0.94, 0.92, 1.0, 1.0),
      bootMat
    );
    bootUpper.position.set(side * 0.118, 0.115, 0.014);
    bootUpper.castShadow = true;
    lowerGroup.add(bootUpper);

    const leg = new THREE.Mesh(
      createBeveledBoxGeometry(0.148, 0.34, 0.152, 0.024, 1.02, 0.98, 0.92, 0.94),
      bootMat
    );
    leg.position.set(side * 0.118, 0.34, 0);
    leg.castShadow = true;
    lowerGroup.add(leg);
  }
  batchSolidGroupMeshes(lowerGroup);
  bodyScaleGroup.add(lowerGroup);

  // 2) Articulated Hips & Waist Group (world Y = 0.48, YXZ order matching Mito)
  const HIPS_BASE_Y = 0.48;
  const hipsGroup = new THREE.Group();
  hipsGroup.name = `${def.id}:Hips`;
  hipsGroup.position.set(0, HIPS_BASE_Y, 0);
  hipsGroup.rotation.order = 'YXZ';

  const hipsVisuals = new THREE.Group();
  const outfitStyle = palette.outfitStyle ?? 'artisan_tunic';

  // Beveled skirt/pelvis flare anchored cleanly over upper legs
  const pelvisSkirt = new THREE.Mesh(
    createBeveledBoxGeometry(
      0.46,
      0.24,
      0.34,
      0.036,
      0.96,
      0.96,
      outfitStyle === 'artisan_tunic' ? 1.18 : 1.08,
      outfitStyle === 'artisan_tunic' ? 1.14 : 1.06
    ),
    tunicMat
  );
  pelvisSkirt.position.y = -0.04;
  pelvisSkirt.castShadow = true;
  hipsVisuals.add(pelvisSkirt);

  if (outfitStyle === 'artisan_tunic') {
    const hemTrim = new THREE.Mesh(
      createBeveledBoxGeometry(0.54, 0.045, 0.39, 0.012),
      trimMat
    );
    hemTrim.position.y = -0.145;
    hipsVisuals.add(hemTrim);
  }

  // Beveled waist belt + buckle mounted on hipsGroup
  const belt = new THREE.Mesh(
    createBeveledBoxGeometry(0.49, 0.082, 0.355, 0.018),
    outfitStyle === 'cardigan_blouse' ? bootMat : leatherDarkMat
  );
  belt.position.y = 0.055;
  belt.castShadow = false;
  hipsVisuals.add(belt);

  const buckle = new THREE.Mesh(
    createBeveledBoxGeometry(0.088, 0.072, 0.028, 0.008),
    trimMat
  );
  buckle.position.set(0, 0.055, 0.184);
  hipsVisuals.add(buckle);

  if (palette.propKind === 'lantern_charm') {
    // Alma's artisan belt satchel & wind-charm anchored to hips
    const satchel = new THREE.Mesh(
      createBeveledBoxGeometry(0.11, 0.13, 0.088, 0.016),
      bootMat
    );
    satchel.position.set(-0.245, 0.015, 0.05);
    satchel.rotation.y = 0.22;
    satchel.castShadow = false;
    hipsVisuals.add(satchel);

    const charm = new THREE.Mesh(
      createBeveledBoxGeometry(0.056, 0.072, 0.056, 0.014),
      trimMat
    );
    charm.position.set(0.24, 0.0, 0.08);
    charm.rotation.y = Math.PI / 4;
    hipsVisuals.add(charm);
  }

  batchSolidGroupMeshes(hipsVisuals);
  hipsGroup.add(hipsVisuals);
  bodyScaleGroup.add(hipsGroup);

  // 3) Articulated Torso Group (child of hipsGroup at y = +0.03, YXZ order matching Mito)
  const TORSO_BASE_Y = 0.03;
  const torsoGroup = new THREE.Group();
  torsoGroup.name = `${def.id}:Torso`;
  torsoGroup.position.set(0, TORSO_BASE_Y, 0);
  torsoGroup.rotation.order = 'YXZ';

  const torsoVisuals = new THREE.Group();
  // Broad trapezoidal beveled torso core matching Mito's craft
  const torsoCore = new THREE.Mesh(
    createBeveledBoxGeometry(0.47, 0.44, 0.315, 0.044, 1.04, 1.0, 0.94, 0.96),
    tunicMat
  );
  torsoCore.position.set(0, 0.27, 0);
  torsoCore.castShadow = true;
  torsoCore.receiveShadow = true;
  torsoVisuals.add(torsoCore);

  if (outfitStyle === 'cardigan_blouse') {
    // Dra. Elara Lumen: dark V-neck blouse with subtle collar inset + tailored open light-grey cardigan
    const vNeckSkin = new THREE.Mesh(
      createBeveledBoxGeometry(0.088, 0.068, 0.02, 0.006, 1.0, 1.0, 0.35, 1.0),
      skinMat
    );
    vNeckSkin.position.set(0, 0.456, 0.148);
    torsoVisuals.add(vNeckSkin);

    const blousePattern = new THREE.Mesh(
      createBeveledBoxGeometry(0.15, 0.22, 0.02, 0.006),
      patternLightMat
    );
    blousePattern.position.set(0, 0.225, 0.151);
    torsoVisuals.add(blousePattern);

    // Tailored beveled cardigan back + side lapels hugging the torso cleanly
    const cardiganBack = new THREE.Mesh(
      createBeveledBoxGeometry(0.495, 0.435, 0.22, 0.038, 1.03, 1.0, 0.98, 1.0),
      accentMat
    );
    cardiganBack.position.set(0, 0.268, -0.058);
    cardiganBack.castShadow = true;
    torsoVisuals.add(cardiganBack);

    for (const side of [-1, 1] as const) {
      const lapel = new THREE.Mesh(
        createBeveledBoxGeometry(0.135, 0.44, 0.155, 0.026, 0.96, 0.96, 1.02, 1.0),
        accentMat
      );
      lapel.position.set(side * 0.172, 0.268, 0.088);
      lapel.castShadow = true;
      torsoVisuals.add(lapel);
    }
  } else if (outfitStyle === 'coat') {
    const collar = new THREE.Mesh(
      createBeveledBoxGeometry(0.48, 0.11, 0.34, 0.024),
      accentMat
    );
    collar.position.set(0, 0.44, 0);
    torsoVisuals.add(collar);
  } else if (outfitStyle === 'vest') {
    const vestPanel = new THREE.Mesh(
      createBeveledBoxGeometry(0.485, 0.36, 0.33, 0.032),
      accentMat
    );
    vestPanel.position.set(0, 0.26, 0);
    torsoVisuals.add(vestPanel);
  } else {
    // Alma (mamá de Mito): warm beveled artisan shawl draped cleanly over shoulders
    const shawl = new THREE.Mesh(
      createBeveledBoxGeometry(0.535, 0.175, 0.365, 0.034, 0.92, 0.94, 1.06, 1.04),
      accentMat
    );
    shawl.position.set(0, 0.4, 0);
    shawl.castShadow = true;
    torsoVisuals.add(shawl);

    const shawlClasp = new THREE.Mesh(
      createBeveledBoxGeometry(0.056, 0.056, 0.024, 0.008),
      trimMat
    );
    shawlClasp.position.set(0, 0.39, 0.184);
    shawlClasp.rotation.z = Math.PI / 4;
    torsoVisuals.add(shawlClasp);
  }

  // Beveled arms, cuffs & Mito-standard faceted 5-finger hands
  const sleeveColorMat = outfitStyle === 'cardigan_blouse' ? accentMat : tunicMat;
  for (const side of [-1, 1] as const) {
    const shoulderCap = new THREE.Mesh(
      createBeveledBoxGeometry(0.145, 0.115, 0.145, 0.024),
      sleeveColorMat
    );
    shoulderCap.position.set(side * 0.275, 0.41, 0);
    shoulderCap.castShadow = true;
    torsoVisuals.add(shoulderCap);

    const upperArm = new THREE.Mesh(
      createBeveledPrismGeometry(0.072, 0.064, 0.22, 8, 0.014),
      sleeveColorMat
    );
    upperArm.position.set(side * 0.295, 0.285, 0.008);
    upperArm.rotation.z = side * 0.12;
    upperArm.castShadow = true;
    torsoVisuals.add(upperArm);

    const forearm = new THREE.Mesh(
      createBeveledPrismGeometry(0.058, 0.048, 0.16, 8, 0.012),
      skinMat
    );
    forearm.position.set(side * 0.312, 0.135, 0.026);
    forearm.rotation.set(-0.18, 0, side * 0.08);
    forearm.castShadow = true;
    torsoVisuals.add(forearm);

    const cuff = new THREE.Mesh(
      createBeveledPrismGeometry(0.072, 0.068, 0.052, 8, 0.01),
      outfitStyle === 'cardigan_blouse' ? tunicMat : accentMat
    );
    cuff.position.set(side * 0.305, 0.195, 0.018);
    cuff.rotation.z = side * 0.1;
    torsoVisuals.add(cuff);

    const handGeo = buildFacetedHandGeometry(side);
    handGeo.scale(0.84, 0.84, 0.84);
    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.set(side * 0.322, 0.06, 0.045);
    hand.rotation.set(-0.18, side * -0.18, side * 0.06);
    hand.castShadow = true;
    torsoVisuals.add(hand);
  }

  if (palette.propKind === 'archivist_tablet') {
    // Dra. Elara Lumen's Root Network field folio held cleanly at her right side
    const folio = new THREE.Mesh(
      createBeveledBoxGeometry(0.2, 0.26, 0.036, 0.008),
      bootMat
    );
    folio.position.set(0.32, 0.09, 0.13);
    folio.rotation.set(-0.28, -0.42, 0.16);
    folio.castShadow = false;
    torsoVisuals.add(folio);

    const folioClasp = new THREE.Mesh(
      createBeveledBoxGeometry(0.14, 0.034, 0.044, 0.006),
      trimMat
    );
    folioClasp.position.set(0.32, 0.12, 0.13);
    folioClasp.rotation.set(-0.28, -0.42, 0.16);
    torsoVisuals.add(folioClasp);
  }

  batchSolidGroupMeshes(torsoVisuals);
  torsoGroup.add(torsoVisuals);
  hipsGroup.add(torsoGroup);

  // 4) Two-Segment Articulated Neck + Sculpted Head (exact Mito coordinates: world Y = 1.22)
  const neckGroup = new THREE.Group();
  neckGroup.name = `${def.id}:Neck`;
  neckGroup.position.set(0, 0.465, -0.004);
  neckGroup.rotation.order = 'YXZ';

  const neck = new THREE.Mesh(buildFacetedNeckGeometry(), skinMat);
  neck.castShadow = true;
  neck.receiveShadow = true;
  neckGroup.add(neck);
  torsoGroup.add(neckGroup);

  const headGroup = new THREE.Group();
  headGroup.name = `${def.id}:Head`;
  headGroup.position.set(0, 0.245, 0.004);
  headGroup.rotation.order = 'YXZ';
  // Optical head counter-compensation so classic NPCs keep natural cranial proportions across tall/broad scales
  headGroup.scale.set(
    props.headScaleXZ / scaleW,
    props.headScaleY / scaleH,
    props.headScaleXZ / scaleW
  );

  const headStatic = new THREE.Group();
  const skull = new THREE.Mesh(buildFacetedHeadGeometry(), skinMat);
  skull.castShadow = true;
  skull.receiveShadow = true;
  headStatic.add(skull);

  const innerEars = new THREE.Mesh(buildFacetedInnerEarsGeometry(), skinShadeMat);
  headStatic.add(innerEars);

  const nose = new THREE.Mesh(buildPrismaticNoseGeometry(), noseMat);
  nose.castShadow = false;
  headStatic.add(nose);

  // Earrings anchored cleanly to the real earlobes of buildFacetedHeadGeometry()
  if (palette.earrings === 'gold_hoops') {
    for (const side of [-1, 1] as const) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.005, 5, 10), trimMat);
      hoop.position.set(side * 0.208, -0.048, -0.006);
      hoop.rotation.y = Math.PI / 2;
      headStatic.add(hoop);
    }
  } else if (palette.earrings === 'studs') {
    for (const side of [-1, 1] as const) {
      const stud = new THREE.Mesh(
        createBeveledBoxGeometry(0.018, 0.018, 0.018, 0.004),
        trimMat
      );
      stud.position.set(side * 0.214, -0.036, 0.002);
      headStatic.add(stud);
    }
  }

  // Sculpted Low Poly Hairstyles using Mito's exact skull cap (zero forehead gap, zero upright spikes)
  const hairCap = new THREE.Mesh(buildFacetedHairCapGeometry(), hairMat);
  hairCap.castShadow = true;
  headStatic.add(hairCap);

  if (palette.hairStyle === 'short_silver_crop') {
    // Dra. Elara Lumen: smooth side-swept short dark crop with integrated silver fringe & temple strands
    const frontSweepMain = new THREE.Mesh(
      createBeveledBoxGeometry(0.36, 0.092, 0.15, 0.026, 0.92, 0.9, 1.0, 1.0),
      hairMat
    );
    frontSweepMain.position.set(0.015, 0.152, 0.118);
    frontSweepMain.rotation.set(0.16, 0, -0.09);
    frontSweepMain.castShadow = true;
    headStatic.add(frontSweepMain);

    const silverSideBang = new THREE.Mesh(
      createBeveledBoxGeometry(0.165, 0.044, 0.088, 0.014, 0.92, 0.9, 1.0, 1.0),
      hairHighlightMat
    );
    silverSideBang.position.set(-0.075, 0.148, 0.165);
    silverSideBang.rotation.set(0.2, 0.14, -0.14);
    headStatic.add(silverSideBang);

    // Subtle silver streaks hugging the temples above the ears
    for (const side of [-1, 1] as const) {
      const temple = new THREE.Mesh(
        createBeveledBoxGeometry(0.032, 0.115, 0.115, 0.01),
        hairHighlightMat
      );
      temple.position.set(side * 0.194, 0.068, 0.016);
      temple.rotation.z = side * 0.05;
      headStatic.add(temple);
    }
  } else if (palette.hairStyle === 'bun') {
    // Alma (mamá de Mito): soft parted forehead bangs hugging the brow + sculpted artisan bun & golden hairpin
    for (const side of [-1, 1] as const) {
      const partedBang = new THREE.Mesh(
        createBeveledBoxGeometry(0.195, 0.088, 0.135, 0.024, 0.92, 0.9, 1.0, 1.0),
        hairMat
      );
      partedBang.position.set(side * 0.092, 0.145, 0.125);
      partedBang.rotation.set(0.18, side * -0.16, side * -0.12);
      partedBang.castShadow = true;
      headStatic.add(partedBang);

      const cheekFrame = new THREE.Mesh(
        createBeveledBoxGeometry(0.048, 0.155, 0.088, 0.014),
        hairMat
      );
      cheekFrame.position.set(side * 0.188, 0.018, 0.032);
      cheekFrame.rotation.z = side * 0.06;
      headStatic.add(cheekFrame);
    }

    const bun = new THREE.Mesh(
      createBeveledBoxGeometry(0.175, 0.155, 0.165, 0.042),
      hairMat
    );
    bun.position.set(0, 0.12, -0.225);
    bun.castShadow = true;
    headStatic.add(bun);

    const hairpin = new THREE.Mesh(
      createBeveledPrismGeometry(0.012, 0.012, 0.28, 6, 0.003),
      trimMat
    );
    hairpin.position.set(0, 0.125, -0.228);
    hairpin.rotation.z = 0.78;
    headStatic.add(hairpin);
  } else if (palette.hairStyle === 'braid') {
    const braid = new THREE.Mesh(
      createBeveledPrismGeometry(0.058, 0.038, 0.34, 6, 0.01),
      hairMat
    );
    braid.position.set(0.05, -0.12, -0.2);
    braid.rotation.set(0.14, 0, 0.1);
    headStatic.add(braid);
  } else if (palette.hairStyle === 'spiky') {
    for (let i = -1; i <= 1; i += 1) {
      const spike = new THREE.Mesh(
        createFacetedWedgeGeometry(0.09, 0.08, 0.18, i * 0.04, 0.02),
        hairMat
      );
      spike.position.set(i * 0.075, 0.19, 0.04);
      spike.rotation.z = -i * 0.25;
      headStatic.add(spike);
    }
  } else {
    for (const side of [-1, 1] as const) {
      const sideLock = new THREE.Mesh(
        createBeveledBoxGeometry(0.068, 0.22, 0.16, 0.018),
        hairMat
      );
      sideLock.position.set(side * 0.182, -0.01, -0.01);
      sideLock.rotation.z = side * 0.08;
      headStatic.add(sideLock);
    }
    const backBob = new THREE.Mesh(
      createBeveledBoxGeometry(0.34, 0.22, 0.12, 0.024),
      hairMat
    );
    backBob.position.set(0, -0.02, -0.16);
    headStatic.add(backBob);
  }

  // Precision matte eyewear aligned directly to the real orbital eye shelf & prismatic nose
  if (palette.eyewear === 'half_rim_glasses') {
    const bridge = new THREE.Mesh(
      createBeveledBoxGeometry(0.036, 0.009, 0.01, 0.002),
      frameMat
    );
    bridge.position.set(0, EYE_Y + 0.014, EYE_Z + 0.036);
    headStatic.add(bridge);

    for (const side of [-1, 1] as const) {
      const topBar = new THREE.Mesh(
        createBeveledBoxGeometry(0.082, 0.011, 0.012, 0.002),
        frameMat
      );
      topBar.position.set(side * (EYE_X + 0.004), EYE_Y + 0.026, EYE_Z + 0.032);
      topBar.rotation.y = side * 0.14;
      headStatic.add(topBar);

      const outerEdge = new THREE.Mesh(
        createBeveledBoxGeometry(0.009, 0.034, 0.01, 0.002),
        frameMat
      );
      outerEdge.position.set(side * (EYE_X + 0.044), EYE_Y + 0.01, EYE_Z + 0.026);
      headStatic.add(outerEdge);

      const templeArm = new THREE.Mesh(
        createBeveledBoxGeometry(0.008, 0.01, 0.21, 0.002),
        frameMat
      );
      templeArm.position.set(side * 0.168, EYE_Y + 0.02, 0.082);
      templeArm.rotation.y = side * -0.24;
      headStatic.add(templeArm);
    }
  } else if (palette.eyewear === 'round_glasses') {
    const bridge = new THREE.Mesh(
      createBeveledBoxGeometry(0.034, 0.009, 0.01, 0.002),
      frameMat
    );
    bridge.position.set(0, EYE_Y + 0.01, EYE_Z + 0.036);
    headStatic.add(bridge);
    for (const side of [-1, 1] as const) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0045, 5, 10), frameMat);
      rim.position.set(side * EYE_X, EYE_Y, EYE_Z + 0.032);
      headStatic.add(rim);
    }
  }

  batchSolidGroupMeshes(headStatic);
  headGroup.add(headStatic);

  // Full Mito-standard expressive eyes inside the orbital shelf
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

    const sclera = createBeveledBoxGeometry(0.072, 0.056, 0.022, 0.005);
    sclera.rotateY(yaw);
    sclera.translate(cx, cy, cz);
    scleraGeos.push(sclera);

    const iris = createBeveledBoxGeometry(0.044, 0.052, 0.014, 0.004);
    iris.translate(-side * 0.004, -0.001, 0.01);
    iris.rotateY(yaw);
    iris.translate(cx, cy, cz);
    irisGeos.push(iris);

    const pupil = createBeveledBoxGeometry(0.024, 0.034, 0.01, 0.003);
    pupil.translate(-side * 0.004, 0, 0.014);
    pupil.rotateY(yaw);
    pupil.translate(cx, cy, cz);
    pupilAndLashGeos.push(pupil);

    const upperLash = createBeveledBoxGeometry(0.076, 0.013, 0.022, 0.003);
    upperLash.translate(0, 0.03, 0.008);
    upperLash.rotateY(yaw);
    upperLash.translate(cx, cy, cz);
    pupilAndLashGeos.push(upperLash);

    const catchlight = createBeveledBoxGeometry(0.012, 0.013, 0.008, 0.002);
    catchlight.translate(0.008, 0.012, 0.018);
    catchlight.rotateY(yaw);
    catchlight.translate(cx, cy, cz);
    catchlightGeos.push(catchlight);

    const eyelidPivot = new THREE.Group();
    eyelidPivot.position.set(cx, cy + 0.03, cz + 0.017);
    eyelidPivot.rotation.order = 'YXZ';
    eyelidPivot.rotation.y = yaw;
    eyelidPivot.rotation.x = EYELID_OPEN_ROT_X;

    const lidGeo = createBeveledBoxGeometry(0.074, 0.058, 0.006, 0.0015);
    lidGeo.translate(0, -0.029, 0.002);
    eyelidPivot.add(new THREE.Mesh(lidGeo, skinMat));
    headGroup.add(eyelidPivot);
    eyelidPivots.push(eyelidPivot);
  }

  const scleraMesh = new THREE.Mesh(mergeStaticGeometries(scleraGeos), scleraMat);
  const eyeGazeGroup = new THREE.Group();
  eyeGazeGroup.name = `${def.id}:EyeGaze`;
  eyeGazeGroup.add(
    new THREE.Mesh(mergeStaticGeometries(irisGeos), irisMat),
    new THREE.Mesh(mergeStaticGeometries(pupilAndLashGeos), pupilMat),
    new THREE.Mesh(mergeStaticGeometries(catchlightGeos), catchlightMat)
  );
  batchSolidGroupMeshes(eyeGazeGroup);
  headGroup.add(scleraMesh, eyeGazeGroup);

  // Beveled expressive eyebrows
  const eyebrowsGroup = new THREE.Group();
  eyebrowsGroup.name = `${def.id}:Eyebrows`;
  for (const side of [-1, 1] as const) {
    const brow = new THREE.Mesh(
      createBeveledBoxGeometry(0.084, 0.022, 0.036, 0.006),
      hairMat
    );
    brow.position.set(side * 0.066, 0.056, 0.178);
    brow.rotation.set(0.06, side * 0.2, side * -0.07);
    eyebrowsGroup.add(brow);
  }
  batchSolidGroupMeshes(eyebrowsGroup);
  headGroup.add(eyebrowsGroup);

  // Crisp beveled upper & lower lips
  const upperLipMesh = new THREE.Mesh(
    createBeveledBoxGeometry(0.064, 0.012, 0.018, 0.003),
    lipUpperMat
  );
  upperLipMesh.position.set(0, UPPER_LIP_BASE_Y, 0.175);
  const mouthMesh = new THREE.Mesh(
    createBeveledBoxGeometry(0.052, 0.012, 0.016, 0.003),
    lipLowerMat
  );
  mouthMesh.name = `${def.id}:Mouth`;
  mouthMesh.position.set(0, LOWER_LIP_BASE_Y, 0.174);
  headGroup.add(upperLipMesh, mouthMesh);

  neckGroup.add(headGroup);

  // Reactive matte diegetic quest / dialogue indicator above head (zero glow)
  const effectiveHeight = 1.22 * scaleH + 0.28 * props.headScaleY;
  const indicatorBaseY = Math.max(1.88, effectiveHeight + 0.4);
  const indicator = buildNpcIndicator(def.id, indicatorBaseY);
  const { indicatorGroup, indicatorDiamond, indicatorHalo, applyIndicator } = indicator;
  root.add(indicatorGroup);

  let currentYaw = def.yawRadians;
  let smoothEngage = 0;
  let smoothLookYaw = 0;
  let smoothGazeX = 0;
  const phaseOffset = def.position[0] * 1.37 + def.position[1] * 0.91;

  return {
    npcId: def.id,
    root,
    baseYaw: def.yawRadians,
    effectiveHeight,
    setIndicatorState: applyIndicator,
    animate(elapsed, reducedMotion, playerX, playerZ, dt) {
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
        for (const pivot of eyelidPivots) {
          pivot.rotation.x = EYELID_OPEN_ROT_X;
        }
        eyebrowsGroup.position.set(0, 0, 0);
        upperLipMesh.position.set(0, UPPER_LIP_BASE_Y, 0.175);
        upperLipMesh.scale.set(1, 1, 1);
        mouthMesh.position.set(0, LOWER_LIP_BASE_Y, 0.174);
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
      hipsGroup.position.y = HIPS_BASE_Y + breath * 0.006;
      hipsGroup.rotation.y = swayLag * profile.hipYawAmp + turnWeight * 0.35;
      hipsGroup.rotation.z = sway * (profile.hipYawAmp * 0.85) + turnWeight * 0.12;

      torsoGroup.position.y = TORSO_BASE_Y + breath * 0.004;
      torsoGroup.rotation.x = -breath * 0.014 + smoothEngage * 0.04;
      torsoGroup.rotation.y = -swayLag * (profile.hipYawAmp * 0.7) + smoothLookYaw * 0.16;
      torsoGroup.rotation.z = -hipsGroup.rotation.z * 0.82;
      torsoGroup.scale.set(1 + breath * 0.006, 1 + breath * 0.01, 1 + breath * 0.014);

      // Two-segment neck (40%) + head (60%) with personality-driven nod & tilt
      const totalHeadPitch =
        Math.sin(elapsed * 0.95 + phaseOffset) * 0.04 +
        smoothEngage * profile.headPitchEngage;
      const totalHeadYaw =
        smoothLookYaw * 0.85 +
        Math.sin(elapsed * 0.55 + phaseOffset) * 0.045 * (1 - smoothEngage);
      const totalHeadRoll =
        Math.sin(elapsed * 0.42 + phaseOffset) * 0.025 +
        smoothEngage * profile.headTiltEngage;

      neckGroup.rotation.x = totalHeadPitch * 0.4;
      neckGroup.rotation.y = totalHeadYaw * 0.42;
      neckGroup.rotation.z = totalHeadRoll * 0.4;
      headGroup.rotation.x = totalHeadPitch * 0.6;
      headGroup.rotation.y = totalHeadYaw * 0.58;
      headGroup.rotation.z = totalHeadRoll * 0.6;

      // Expressive facial features: eye gaze, hinged eyelids (blink + squint), brows & lips
      const idleMicroGaze =
        Math.sin(elapsed * 1.1 + phaseOffset) * 0.0025 * (1 - smoothEngage);
      const targetGazeX = Math.max(
        -0.0085,
        Math.min(0.0085, smoothLookYaw * 0.018 + idleMicroGaze)
      );
      smoothGazeX += (targetGazeX - smoothGazeX) * damp;
      eyeGazeGroup.position.set(smoothGazeX, smoothEngage * 0.0018, 0);

      const blink = Math.max(
        evaluateNpcBlink(elapsed, phaseOffset),
        smoothEngage * profile.squintEngage
      );
      const lidRotX = THREE.MathUtils.lerp(EYELID_OPEN_ROT_X, EYELID_CLOSED_ROT_X, blink);
      for (const pivot of eyelidPivots) {
        pivot.rotation.x = lidRotX;
      }

      eyebrowsGroup.position.y = smoothEngage * profile.browLiftEngage + breath * 0.0012;
      const lipWidth = 1 + smoothEngage * profile.smileWidthEngage;
      upperLipMesh.position.y = UPPER_LIP_BASE_Y + smoothEngage * 0.0015;
      upperLipMesh.scale.set(lipWidth, 1, 1);
      mouthMesh.position.y = LOWER_LIP_BASE_Y - smoothEngage * 0.002;
      mouthMesh.scale.set(lipWidth, 1, 1);

      if (indicatorGroup.visible) {
        const bobSpeed = indicator.getState() === 'quest_objective' ? 2.6 : 1.8;
        indicatorGroup.position.y =
          indicatorBaseY + Math.sin(elapsed * bobSpeed + def.position[0]) * 0.065;
        indicatorDiamond.rotation.y = elapsed * 1.25;
        indicatorHalo.rotation.z = -elapsed * 0.85;
      }
    },
  };
}
