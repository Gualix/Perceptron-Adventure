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
import type { NpcDef, NpcIndicatorState } from '../core/narrativeEngine';
import { batchGroupMeshesByMaterial } from './dioramaProps';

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

export function createProceduralNpcRig(def: NpcDef): ProceduralNpcRig {
  const { palette } = def;
  const root = new THREE.Group();
  root.name = `NpcRig:${def.id}`;
  root.rotation.y = def.yawRadians;

  // Shared matte PBR materials (batched per body group -> ~7-8 draw calls total)
  const skinMat = createMatteNpcMat(palette.skinHex, 0.86, 0.02);
  const hairMat = createMatteNpcMat(palette.hairHex, 0.88, 0.02);
  const tunicMat = createMatteNpcMat(palette.tunicHex, 0.86, 0.03);
  const accentMat = createMatteNpcMat(palette.accentHex, 0.85, 0.04);
  const trimMat = createMatteNpcMat(palette.trimHex, 0.8, 0.12);
  const bootMat = createMatteNpcMat(palette.bootHex, 0.9, 0.03);
  const eyeMat = createMatteNpcMat('#1d2834', 0.84, 0.02);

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

  // Lower body (static grounded stance, batched by material)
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
  const lowerTunic = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.28, 0.36, 7),
    tunicMat
  );
  lowerTunic.position.y = 0.56;
  lowerTunic.castShadow = true;
  lowerGroup.add(lowerTunic);

  const hemTrim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.282, 0.288, 0.05, 7),
    trimMat
  );
  hemTrim.position.y = 0.4;
  lowerGroup.add(hemTrim);
  batchGroupMeshesByMaterial(lowerGroup);
  root.add(lowerGroup);

  // Upper body (subtle idle breathing pivot)
  const upperGroup = new THREE.Group();
  upperGroup.name = `${def.id}:Upper`;
  upperGroup.position.y = 0.72;

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.48, 7), tunicMat);
  torso.position.y = 0.24;
  torso.castShadow = true;
  upperGroup.add(torso);

  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.214, 0.214, 0.065, 7),
    trimMat
  );
  belt.position.y = 0.05;
  upperGroup.add(belt);

  const shawl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.23, 0.27, 0.18, 7),
    accentMat
  );
  shawl.position.y = 0.4;
  shawl.castShadow = true;
  upperGroup.add(shawl);

  // Arms
  for (const side of [-1, 1] as const) {
    const upperArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.064, 0.056, 0.38, 6),
      tunicMat
    );
    upperArm.position.set(side * 0.24, 0.24, 0.01);
    upperArm.rotation.z = side * 0.14;
    upperArm.castShadow = true;
    upperGroup.add(upperArm);

    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.062, 0.06, 6),
      accentMat
    );
    cuff.position.set(side * 0.265, 0.08, 0.02);
    cuff.rotation.z = side * 0.14;
    upperGroup.add(cuff);

    const hand = new THREE.Mesh(new THREE.DodecahedronGeometry(0.055, 0), skinMat);
    hand.position.set(side * 0.275, 0.02, 0.04);
    upperGroup.add(hand);
  }

  // Signature matte character prop (zero glow/emissive)
  if (palette.propKind === 'lantern_charm') {
    // Alma's braided artisan belt satchel & brass wind-charm
    const satchel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.09), bootMat);
    satchel.position.set(-0.22, 0.0, 0.08);
    satchel.rotation.y = 0.3;
    upperGroup.add(satchel);

    const charm = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), trimMat);
    charm.position.set(0.24, -0.02, 0.12);
    upperGroup.add(charm);
  } else {
    // Elara's Root Network archivist field folio held cleanly at her right side
    const folio = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.04), bootMat);
    folio.position.set(0.26, 0.08, 0.14);
    folio.rotation.set(-0.32, -0.45, 0.18);
    folio.castShadow = true;
    upperGroup.add(folio);

    const folioClasp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.048), trimMat);
    folioClasp.position.set(0.26, 0.12, 0.14);
    folioClasp.rotation.set(-0.32, -0.45, 0.18);
    upperGroup.add(folioClasp);
  }

  batchGroupMeshesByMaterial(upperGroup);
  root.add(upperGroup);

  // Head group (gentle glance / nod animation)
  const headGroup = new THREE.Group();
  headGroup.name = `${def.id}:Head`;
  headGroup.position.y = 1.24;

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.1, 6), skinMat);
  neck.position.y = 0.02;
  headGroup.add(neck);

  const cranium = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 1), skinMat);
  cranium.position.y = 0.21;
  cranium.scale.set(0.96, 1.02, 0.94);
  cranium.castShadow = true;
  headGroup.add(cranium);

  for (const side of [-1, 1] as const) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.044, 0.02), eyeMat);
    eye.position.set(side * 0.072, 0.22, 0.175);
    headGroup.add(eye);
  }

  // Distinct low-poly hairstyle per NPC
  const hairCap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.215, 1), hairMat);
  hairCap.position.set(0, 0.255, -0.025);
  hairCap.scale.set(1.02, 0.94, 1.02);
  hairCap.castShadow = true;
  headGroup.add(hairCap);

  if (palette.hairStyle === 'bun') {
    const bun = new THREE.Mesh(new THREE.DodecahedronGeometry(0.105, 0), hairMat);
    bun.position.set(0, 0.36, -0.17);
    bun.castShadow = true;
    headGroup.add(bun);

    const hairpin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.26, 5),
      trimMat
    );
    hairpin.position.set(0, 0.36, -0.17);
    hairpin.rotation.z = 0.85;
    headGroup.add(hairpin);
  } else {
    for (const side of [-1, 1] as const) {
      const sideLock = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.22, 0.16), hairMat);
      sideLock.position.set(side * 0.165, 0.17, -0.02);
      sideLock.rotation.z = side * 0.1;
      headGroup.add(sideLock);
    }
    const backBob = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.1), hairMat);
    backBob.position.set(0, 0.16, -0.15);
    headGroup.add(backBob);

    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.026, 0.03), trimMat);
    clip.position.set(0.13, 0.29, 0.12);
    clip.rotation.z = -0.35;
    headGroup.add(clip);
  }

  batchGroupMeshesByMaterial(headGroup);
  root.add(headGroup);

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
      // Gentle turn toward Mito when nearby, returning to resting orientation otherwise
      const dx = playerX - root.position.x;
      const dz = playerZ - root.position.z;
      const distSq = dx * dx + dz * dz;
      const desiredYaw = distSq < 4.4 * 4.4 ? Math.atan2(dx, dz) : def.yawRadians;
      if (reducedMotion) {
        currentYaw = desiredYaw;
      } else {
        const turnAlpha = 1 - Math.exp(-5.5 * Math.min(0.05, Math.max(0.001, dt)));
        currentYaw += shortestAngleDiff(currentYaw, desiredYaw) * turnAlpha;
      }
      root.rotation.y = currentYaw;

      if (reducedMotion) {
        upperGroup.position.y = 0.72;
        headGroup.position.y = 1.24;
        headGroup.rotation.x = 0;
        indicatorGroup.position.y = indicatorBaseY;
        return;
      }

      const breath = Math.sin(elapsed * 1.9 + def.position[0]);
      upperGroup.position.y = 0.72 + breath * 0.012;
      headGroup.position.y = 1.24 + breath * 0.014;
      headGroup.rotation.x = Math.sin(elapsed * 0.95 + def.position[1]) * 0.04;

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
