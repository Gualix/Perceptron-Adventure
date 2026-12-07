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

interface BuiltHairResult {
  readonly group: THREE.Group;
  readonly ponytailGroup: THREE.Group | null;
}

/**
 * Builds sculpted Low Poly hair anchored strictly on the crown, temples, and rear skull
 * so the forehead, eyebrows, and eyes (y <= +0.07, z > +0.06) remain 100% unobstructed.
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
    Math.min(0.92, finish.roughness + 0.06),
    0.03,
    true
  );
  const ribbonMat = makeMat('#d4a64a', finish.trimRoughness, finish.trimMetalness, true);

  // 1) Sculpted upper crown dome tilted slightly backward so front hairline stays above y = +0.12
  const crownCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.228, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.44),
    hairMat
  );
  crownCap.scale.set(1.02, 0.98, 1.02);
  crownCap.position.set(0, 0.036, -0.022);
  crownCap.rotation.x = -0.24;
  crownCap.castShadow = true;
  group.add(crownCap);

  // 2) Rear occipital dome covering back & nape cleanly without protruding forward
  const backCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.224, 12, 8, Math.PI * 0.96, Math.PI * 1.08, Math.PI * 0.16, Math.PI * 0.72),
    hairShadeMat
  );
  backCap.scale.set(1.01, 0.98, 1.0);
  backCap.position.set(0, 0.01, -0.022);
  backCap.castShadow = true;
  group.add(backCap);

  // 3) Side temple/sideburn framing tufts outside the face plane (|x| >= 0.185)
  for (const side of [-1, 1]) {
    const temple = new THREE.Mesh(
      new THREE.BoxGeometry(0.052, 0.13, 0.11),
      hairShadeMat
    );
    temple.position.set(side * 0.194, 0.055, 0.008);
    temple.rotation.z = side * -0.14;
    temple.castShadow = true;
    group.add(temple);
  }

  if (hairstyle === 'mito-spiky') {
    // Iconic energetic Aldea Brisa spikes sweeping upward & diagonally above the brow line
    const spikeSpecs: readonly [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ][] = [
      // Top & diagonal crown spikes
      [-0.07, 0.28, 0.04, -0.15, 0.12, 0.34, 1.02],
      [0.06, 0.3, 0.02, -0.18, -0.14, -0.32, 1.12],
      [0.16, 0.24, -0.02, -0.22, -0.2, -0.72, 0.94],
      [-0.17, 0.23, -0.03, -0.2, 0.2, 0.74, 0.92],
      [0.0, 0.27, -0.12, -0.68, 0, 0.04, 1.04],
      [-0.12, 0.17, -0.19, -1.05, 0.28, 0.42, 0.88],
      [0.12, 0.16, -0.19, -1.05, -0.28, -0.42, 0.88],
      // Swept-up forehead accent spikes (staying well above eyebrows y >= 0.145)
      [-0.11, 0.17, 0.14, 0.32, 0.22, 0.45, 0.68],
      [0.02, 0.2, 0.145, 0.24, -0.05, -0.18, 0.72],
      [0.12, 0.165, 0.135, 0.34, -0.22, -0.46, 0.66],
    ];
    for (let i = 0; i < spikeSpecs.length; i += 1) {
      const [x, y, z, rx, ry, rz, s] = spikeSpecs[i];
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.068 * s, 0.2 * s, 5),
        i % 3 === 0 ? hairShadeMat : hairMat
      );
      cone.position.set(x, y, z);
      cone.rotation.set(rx, ry, rz);
      cone.castShadow = true;
      group.add(cone);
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
    const sideLocks: readonly [number, number, number, number, number][] = [
      [-0.215, -0.02, 0.01, 0.07, 0.39],
      [0.215, -0.02, 0.01, 0.07, 0.39],
      [-0.215, -0.05, -0.09, 0.082, 0.46],
      [0.215, -0.05, -0.09, 0.082, 0.46],
      [-0.12, -0.08, -0.19, 0.092, 0.48],
      [0.12, -0.08, -0.19, 0.092, 0.48],
      [0, -0.09, -0.21, 0.1, 0.5],
    ];
    sideLocks.forEach(([x, y, z, r, h], idx) => {
      const lock = new THREE.Mesh(
        new THREE.CylinderGeometry(r * 0.78, r * 1.04, h, 6),
        idx % 2 === 0 ? hairMat : hairShadeMat
      );
      lock.position.set(x, y, z);
      lock.rotation.z = x > 0 ? -0.11 : x < 0 ? 0.11 : 0;
      lock.castShadow = true;
      group.add(lock);
    });
    // High swept side-part wave framing forehead cleanly above brows
    const waveLeft = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.1), hairMat);
    waveLeft.position.set(-0.08, 0.185, 0.135);
    waveLeft.rotation.set(0.15, 0.2, 0.24);
    const waveRight = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.075, 0.1), hairMat);
    waveRight.position.set(0.07, 0.18, 0.14);
    waveRight.rotation.set(0.15, -0.2, -0.22);
    group.add(waveLeft, waveRight);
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
    const tailUpper = new THREE.Mesh(
      new THREE.ConeGeometry(0.088, 0.26, 6),
      hairMat
    );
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
      new THREE.CylinderGeometry(0.18, 0.21, 0.27, 8, 1, false, Math.PI * 0.72, Math.PI * 1.56),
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

  for (const side of [-1, 1]) {
    if (style === 'classic') {
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.015, 0.016), browMat);
      brow.position.set(side * 0.078, 0.056, 0.204);
      brow.rotation.z = side * -0.06;
      group.add(brow);
    } else if (style === 'determined') {
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.019, 0.018), browMat);
      brow.position.set(side * 0.076, 0.053, 0.205);
      brow.rotation.z = side * 0.22;
      group.add(brow);
    } else if (style === 'arched') {
      const inner = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.013, 0.016), browMat);
      inner.position.set(side * 0.064, 0.058, 0.205);
      inner.rotation.z = side * 0.2;
      const outer = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.012, 0.016), browMat);
      outer.position.set(side * 0.098, 0.057, 0.2);
      outer.rotation.z = side * -0.28;
      group.add(inner, outer);
    } else {
      // thick
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.025, 0.02), browMat);
      brow.position.set(side * 0.078, 0.058, 0.205);
      brow.rotation.z = side * -0.04;
      group.add(brow);
    }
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
    const freckleMat = makeMat('#9c6244', 0.88, 0.02, true);
    const coords: readonly [number, number, number][] = [
      [-0.095, -0.045, 0.194],
      [-0.072, -0.053, 0.2],
      [-0.112, -0.036, 0.186],
      [0.095, -0.045, 0.194],
      [0.072, -0.053, 0.2],
      [0.112, -0.036, 0.186],
      [-0.016, -0.026, 0.208],
      [0.016, -0.026, 0.208],
    ];
    for (const [x, y, z] of coords) {
      const dot = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.011, 0.008), freckleMat);
      dot.position.set(x, y, z);
      group.add(dot);
    }
  } else if (feature === 'bandaid') {
    const stripMat = makeMat('#e2c79d', 0.88, 0.02, true);
    const padMat = makeMat('#f2eadc', 0.9, 0.02, true);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.026, 0.012), stripMat);
    strip.position.set(0, -0.012, 0.214);
    strip.rotation.z = -0.14;
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.022, 0.014), padMat);
    pad.position.set(0, -0.012, 0.215);
    pad.rotation.z = -0.14;
    group.add(strip, pad);
  } else if (feature === 'rosy-cheeks') {
    const blushMat = makeMat('#d4837a', 0.9, 0.02, true);
    for (const side of [-1, 1]) {
      const blush = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.026, 0.01), blushMat);
      blush.position.set(side * 0.1, -0.048, 0.191);
      blush.rotation.y = side * 0.32;
      group.add(blush);
    }
  } else if (feature === 'wind-mark') {
    const markMat = makeMat('#2e8c82', 0.84, 0.04, true);
    const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.01, 0.01), markMat);
    bar1.position.set(-0.105, -0.042, 0.19);
    bar1.rotation.set(0, -0.35, 0.24);
    const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.01, 0.01), markMat);
    bar2.position.set(-0.102, -0.056, 0.19);
    bar2.rotation.set(0, -0.35, 0.24);
    const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.011, 0), markMat);
    diamond.position.set(-0.122, -0.034, 0.183);
    group.add(bar1, bar2, diamond);
  } else if (feature === 'short-beard') {
    const beardMat = makeMat(hairShadeHex, 0.88, 0.02, true);
    const chin = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.056, 0.045), beardMat);
    chin.position.set(0, -0.148, 0.168);
    const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.018, 0.02), beardMat);
    mustache.position.set(0, -0.074, 0.205);
    for (const side of [-1, 1]) {
      const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.072, 0.09), beardMat);
      jaw.position.set(side * 0.118, -0.115, 0.115);
      jaw.rotation.y = side * 0.45;
      group.add(jaw);
    }
    group.add(chin, mustache);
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

  // Sculpted tapered torso core
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.175, 0.48, 8), clothMat);
  torso.scale.set(1.16, 1, 0.78);
  torso.position.set(0, 0.28, 0);
  torso.castShadow = true;
  torso.receiveShadow = true;
  group.add(torso);

  // Belt + brass buckle around waist
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.195, 0.198, 0.06, 8),
    shadeMat
  );
  belt.scale.set(1.14, 1, 0.82);
  belt.position.set(0, 0.055, 0);
  group.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.062, 0.04), trimMat);
  buckle.position.set(0, 0.055, 0.16);
  group.add(buckle);

  if (outfit === 'breeze-jacket') {
    const innerVest = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.42, 0.055), accentMat);
    innerVest.position.set(0, 0.29, 0.145);
    group.add(innerVest);

    for (const side of [-1, 1]) {
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.44, 0.072), clothMat);
      lapel.position.set(side * 0.128, 0.285, 0.138);
      lapel.rotation.y = side * -0.18;
      lapel.castShadow = true;
      group.add(lapel);

      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.068, 0.03), shadeMat);
      pocket.position.set(side * 0.13, 0.14, 0.165);
      group.add(pocket);

      const shoulderPad = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.108, 0),
        shadeMat
      );
      shoulderPad.scale.set(1.08, 0.68, 0.94);
      shoulderPad.position.set(side * 0.235, 0.47, 0);
      group.add(shoulderPad);
    }

    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.138, 0.17, 0.095, 8, 1, true),
      shadeMat
    );
    collar.position.set(0, 0.54, -0.01);
    group.add(collar);
  } else if (outfit === 'cartographer-tunic') {
    const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.265, 0.2, 8), clothMat);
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

    const furCollar = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.045, 6, 10), accentMat);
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
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.155, 0.038), metalTrimMat);
    plate.position.set(0, 0.185, 0.074);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.024, 0.14), soleMat);
    strap.position.set(0, 0.21, 0);
    group.add(plate, strap);
  } else {
    // ranger-moccasins: stitched wrap + braided ankle collar
    const stitch = new THREE.Mesh(new THREE.BoxGeometry(0.122, 0.016, 0.14), accentMat);
    stitch.position.set(0, 0.115, 0.086);
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.076, 0.016, 5, 8),
      accentMat
    );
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
      const vial = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.048, 0),
        crystalMat
      );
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
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.36, 0.028, 10), hatMat);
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

  // Shared core body materials updated live when colors/finish change
  const skinMat = makeMat('#efc29e', 0.82, 0.02, true);
  const skinShadeMat = makeMat('#d9a681', 0.85, 0.02, true);
  const eyeMat = makeMat('#2d8a3e', 0.74, 0.06, false);
  const pupilMat = makeMat('#181d24', 0.74, 0.06, false);
  const scleraMat = makeMat('#f2f5f7', 0.78, 0.02, false);
  const sleeveMat = makeMat('#2c3138', 0.86, 0.04, true);
  const cuffMat = makeMat('#1c2026', 0.88, 0.04, true);
  const pantsMat = makeMat('#3b4652', 0.88, 0.04, true);
  const pantsShadeMat = makeMat('#28313a', 0.9, 0.04, true);
  const browMat = makeMat('#252830', 0.86, 0.02, true);

  // Pelvis core anchored to hipsGroup
  const pelvis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.185, 0.175, 0.16, 8),
    pantsMat
  );
  pelvis.scale.set(1.15, 1, 0.8);
  pelvis.position.set(0, 0.01, 0);
  pelvis.castShadow = true;
  hipsGroup.add(pelvis);

  // Articulated Upper-Body Torso Group (child of hipsGroup at y = +0.04)
  const torsoGroup = new THREE.Group();
  torsoGroup.name = 'MitoTorso';
  torsoGroup.position.set(0, 0.04, 0);
  hipsGroup.add(torsoGroup);

  // Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.076, 0.11, 7), skinMat);
  neck.position.set(0, 0.56, 0);
  torsoGroup.add(neck);

  // Articulated Head Group (torso y = 0.76 -> world Y = 1.46)
  const headGroup = new THREE.Group();
  headGroup.name = 'MitoHead';
  headGroup.position.set(0, 0.76, 0);
  torsoGroup.add(headGroup);

  // Sculpted Low Poly cranium + gentle jaw taper
  const cranium = new THREE.Mesh(new THREE.IcosahedronGeometry(0.212, 2), skinMat);
  cranium.scale.set(0.96, 1.02, 0.94);
  cranium.castShadow = true;
  cranium.receiveShadow = true;
  headGroup.add(cranium);

  const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.095, 0.09, 7), skinMat);
  jaw.scale.set(1.04, 1, 0.92);
  jaw.position.set(0, -0.145, 0.025);
  headGroup.add(jaw);

  // Sculpted ears (outer + inner recess)
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.DodecahedronGeometry(0.044, 0), skinMat);
    ear.scale.set(0.52, 1.02, 0.74);
    ear.position.set(side * 0.205, -0.012, -0.01);
    headGroup.add(ear);

    const earInner = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, 0.036, 0.022),
      skinShadeMat
    );
    earInner.position.set(side * 0.214, -0.014, 0.0);
    headGroup.add(earInner);
  }

  // Sculpted nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.021, 0.046, 4), skinShadeMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.026, 0.212);
  headGroup.add(nose);

  // Expressive multi-layer eyes + blinking eyelids
  const eyelids: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const sclera = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.056, 0.02), scleraMat);
    sclera.position.set(side * 0.076, -0.004, 0.194);
    headGroup.add(sclera);

    const iris = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.046, 0.022), eyeMat);
    iris.position.set(side * 0.076, -0.004, 0.199);
    headGroup.add(iris);

    const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.026, 0.024), pupilMat);
    pupil.position.set(side * 0.076, -0.005, 0.203);
    headGroup.add(pupil);

    const catchlight = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.012, 0.01),
      scleraMat
    );
    catchlight.position.set(side * 0.088, 0.009, 0.212);
    headGroup.add(catchlight);

    const lash = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.01, 0.014), pupilMat);
    lash.position.set(side * 0.076, 0.026, 0.202);
    headGroup.add(lash);

    const eyelid = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.06, 0.026), skinMat);
    eyelid.position.set(side * 0.076, 0.024, 0.204);
    eyelid.scale.y = 0.02;
    headGroup.add(eyelid);
    eyelids.push(eyelid);
  }

  // Expressive smile
  const smile = new THREE.Mesh(
    new THREE.BoxGeometry(0.068, 0.013, 0.014),
    makeMat('#9c5a4a', 0.84, 0.02, true)
  );
  smile.position.set(0, -0.095, 0.198);
  headGroup.add(smile);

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

  // Articulated Arms (shoulder -> elbow forearm -> sculpted hand + thumb)
  const buildArm = (
    side: -1 | 1
  ): { arm: THREE.Group; forearm: THREE.Group } => {
    const arm = new THREE.Group();
    arm.name = side === -1 ? 'MitoLeftArm' : 'MitoRightArm';
    arm.position.set(side * 0.255, 0.46, 0);
    arm.rotation.z = side * -0.14;

    const shoulderCap = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.07, 0),
      sleeveMat
    );
    arm.add(shoulderCap);

    const upperSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.064, 0.056, 0.24, 6),
      sleeveMat
    );
    upperSleeve.position.set(0, -0.12, 0);
    upperSleeve.castShadow = true;
    arm.add(upperSleeve);

    const forearm = new THREE.Group();
    forearm.name = side === -1 ? 'MitoLeftForearm' : 'MitoRightForearm';
    forearm.position.set(0, -0.24, 0);
    arm.add(forearm);

    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.058, 0.045, 6),
      cuffMat
    );
    cuff.position.set(0, -0.02, 0);
    forearm.add(cuff);

    const lowerArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.044, 0.17, 6),
      skinMat
    );
    lowerArm.position.set(0, -0.11, 0);
    lowerArm.castShadow = true;
    forearm.add(lowerArm);

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.072, 0.048), skinMat);
    palm.position.set(0, -0.215, 0.008);
    palm.castShadow = true;
    forearm.add(palm);

    const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.036, 0.028), skinShadeMat);
    thumb.position.set(side * -0.034, -0.205, 0.026);
    thumb.rotation.z = side * 0.35;
    forearm.add(thumb);

    return { arm, forearm };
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
      new THREE.CylinderGeometry(0.088, 0.074, 0.3, 7),
      pantsMat
    );
    thigh.position.set(0, -0.15, 0);
    thigh.castShadow = true;
    leg.add(thigh);

    const kneeCap = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.074, 0),
      pantsShadeMat
    );
    kneeCap.scale.set(1, 0.85, 1.05);
    kneeCap.position.set(0, -0.3, 0.008);
    leg.add(kneeCap);

    const shin = new THREE.Group();
    shin.name = side === -1 ? 'MitoLeftShin' : 'MitoRightShin';
    shin.position.set(0, -0.3, 0);
    leg.add(shin);

    const calf = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.064, 0.22, 7),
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
    eyeMat.color.set(eyeColor.primaryHex);
    browMat.color.set(hairColor.shadeHex);

    sleeveMat.color.set(outfit.primaryHex);
    sleeveMat.roughness = Math.max(0.74, finish.roughness);
    sleeveMat.metalness = Math.min(0.12, finish.metalness);
    sleeveMat.flatShading = finish.flatShading;
    sleeveMat.needsUpdate = true;

    cuffMat.color.set(outfit.shadeHex);
    cuffMat.roughness = Math.max(0.74, Math.min(0.95, finish.roughness + 0.04));
    cuffMat.needsUpdate = true;

    pantsMat.color.set(pants.primaryHex);
    pantsShadeMat.color.set(pants.shadeHex);

    // Eyebrows & facial features
    clearGroup(eyebrowSlot);
    eyebrowSlot.add(buildEyebrowsMesh(appearance.eyebrowStyle, browMat));

    clearGroup(facialFeatureSlot);
    facialFeatureSlot.add(
      buildFacialFeatureMesh(appearance.facialFeature, hairColor.shadeHex)
    );

    // Hair slot
    activePonytail = null;
    clearGroup(hairSlot);
    const builtHair = buildHairMesh(
      appearance.hairstyle,
      hairColor.primaryHex,
      hairColor.shadeHex,
      finish
    );
    hairSlot.add(builtHair.group);
    activePonytail = builtHair.ponytailGroup;

    // Outfit slot
    clearGroup(outfitSlot);
    outfitSlot.add(
      buildOutfitMesh(
        appearance.outfit,
        outfit.primaryHex,
        outfit.shadeHex,
        outfit.accentHex ?? '#469943',
        finish
      )
    );

    // Articulated Footwear slots (mounted inside leftShin and rightShin)
    clearGroup(leftLegRig.footSlot);
    clearGroup(rightLegRig.footSlot);
    leftLegRig.footSlot.add(
      buildSingleFootwearMesh(
        appearance.footwear,
        footwear.primaryHex,
        footwear.shadeHex,
        finish
      )
    );
    rightLegRig.footSlot.add(
      buildSingleFootwearMesh(
        appearance.footwear,
        footwear.primaryHex,
        footwear.shadeHex,
        finish
      )
    );

    // Back gear slot
    activeCapePanel = null;
    clearGroup(backGearSlot);
    const builtBackGear = buildBackGearMesh(appearance.backGear, finish);
    backGearSlot.add(builtBackGear.group);
    activeCapePanel = builtBackGear.capePanel;

    // Accessories (split cleanly across head & chest)
    activeScarfTails = [];
    activeCompass = null;
    clearGroup(headAccessorySlot);
    clearGroup(accessorySlot);
    const builtAcc = buildAccessoryMeshes(appearance.accessory, finish);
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
    headGroup.rotation.set(0, 0, 0);
    leftArmRig.arm.rotation.set(0, 0, 0.14);
    rightArmRig.arm.rotation.set(0, 0, -0.14);
    leftArmRig.forearm.rotation.set(0, 0, 0);
    rightArmRig.forearm.rotation.set(0, 0, 0);
    leftLegRig.leg.rotation.set(0, 0, 0);
    rightLegRig.leg.rotation.set(0, 0, 0);
    leftLegRig.shin.rotation.set(0, 0, 0);
    rightLegRig.shin.rotation.set(0, 0, 0);
    for (const eyelid of eyelids) {
      eyelid.scale.y = 0.02;
    }
  };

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

      // Idle breathing & subtle life
      const idleWeight = 1 - blendMove;
      const idleBob = Math.sin(elapsedSeconds * 2.1) * 0.01 * idleWeight;
      const idleHeadYaw = Math.sin(elapsedSeconds * 0.85) * 0.075 * idleWeight;
      const idleHeadPitch = Math.sin(elapsedSeconds * 1.35) * 0.025 * idleWeight;

      // Leg & Knee articulation:
      // Negative X rotation swings thigh FORWARD (+Z); positive shin X bends knee BACKWARD (-Z)
      const hipSwingAmp = (0.58 + blendSprint * 0.34) * blendMove;
      const kneeBendAmp = (0.68 + blendSprint * 0.42) * blendMove;

      const leftHipRot = -sinP * hipSwingAmp;
      const rightHipRot = sinP * hipSwingAmp;
      // Knee bends naturally during swing-through lift & follow-through
      const leftKneeRot = Math.max(0.04 * blendMove, Math.max(0, cosP + 0.25) * kneeBendAmp);
      const rightKneeRot = Math.max(0.04 * blendMove, Math.max(0, -cosP + 0.25) * kneeBendAmp);

      leftLegRig.leg.rotation.x = leftHipRot;
      rightLegRig.leg.rotation.x = rightHipRot;
      leftLegRig.shin.rotation.x = leftKneeRot;
      rightLegRig.shin.rotation.x = rightKneeRot;

      // Pelvis vertical stride bounce, hip sway & twist
      const strideBob = Math.abs(sinP) * (0.048 + blendSprint * 0.028) * blendMove;
      const strideDrop = -(0.022 + blendSprint * 0.02) * blendMove;
      hipsGroup.position.y = 0.66 + idleBob + strideBob + strideDrop;
      hipsGroup.rotation.y = sinP * 0.1 * blendMove;
      hipsGroup.rotation.z = sinP * 0.038 * blendMove;

      // Torso forward lean, counter-twist & breathing
      torsoGroup.rotation.x = (0.09 + blendSprint * 0.14) * blendMove + Math.sin(elapsedSeconds * 2.1) * 0.014 * idleWeight;
      torsoGroup.rotation.y = -sinP * 0.14 * blendMove;

      // Subtle turn banking
      const clampedBank = Math.max(-0.14, Math.min(0.14, -turnRate * 0.045));
      bodyRoot.rotation.z += (clampedBank - bodyRoot.rotation.z) * damp;

      // Arm swing (opposite phase to legs) + anatomical forward elbow bend (< 0)
      const armSwingAmp = (0.56 + blendSprint * 0.36) * blendMove;
      const elbowBase = -(0.16 + blendMove * (0.28 + blendSprint * 0.48));
      leftArmRig.arm.rotation.x =
        sinP * armSwingAmp + Math.sin(elapsedSeconds * 1.6) * 0.04 * idleWeight;
      rightArmRig.arm.rotation.x =
        -sinP * armSwingAmp - Math.sin(elapsedSeconds * 1.6) * 0.04 * idleWeight;

      leftArmRig.forearm.rotation.x =
        elbowBase - Math.max(0, -sinP) * 0.34 * blendMove;
      rightArmRig.forearm.rotation.x =
        elbowBase - Math.max(0, sinP) * 0.34 * blendMove;

      // Interact reach gesture (right arm reaches forward briefly + subtle head nod)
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
        headGroup.rotation.x = idleHeadPitch + 0.12 * t;
      } else {
        headGroup.rotation.x = idleHeadPitch - torsoGroup.rotation.x * 0.45;
      }
      headGroup.rotation.y = idleHeadYaw + sinP * 0.045 * blendMove;

      // Periodic natural eye blink (~every 3.7 seconds for 0.14s)
      const blinkCycle = elapsedSeconds % 3.7;
      const blinkFactor =
        blinkCycle > 3.56 ? Math.sin(((blinkCycle - 3.56) / 0.14) * Math.PI) : 0;
      for (const eyelid of eyelids) {
        eyelid.scale.y = 0.02 + blinkFactor * 0.98;
      }

      // Secondary physics: scarf, compass, cape, ponytail
      for (let i = 0; i < activeScarfTails.length; i += 1) {
        const tail = activeScarfTails[i];
        tail.rotation.x =
          0.22 +
          blendMove * (0.36 + blendSprint * 0.28) +
          Math.sin(elapsedSeconds * (3.0 + blendMove * 5.2) + i * 0.85) * 0.11;
      }
      if (activeCompass) {
        activeCompass.rotation.z =
          Math.sin(elapsedSeconds * (1.9 + blendMove * 3.5)) * (0.07 + blendMove * 0.08);
      }
      if (activeCapePanel) {
        activeCapePanel.rotation.x =
          0.08 +
          blendMove * (0.36 + blendSprint * 0.3) +
          Math.sin(elapsedSeconds * (2.8 + blendMove * 4.6)) * (0.04 + blendMove * 0.07);
      }
      if (activePonytail) {
        activePonytail.rotation.x =
          blendMove * (0.28 + blendSprint * 0.25) +
          Math.abs(sinP) * 0.16 * blendMove;
        activePonytail.rotation.z =
          Math.sin(elapsedSeconds * 2.4) * 0.05 + sinP * 0.14 * blendMove;
      }
    },

    dispose() {
      disposeObject3DTree(root);
    },
  };
}
