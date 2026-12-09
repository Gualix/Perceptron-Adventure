/**
 * Procedural 3D Low Poly Rig for Nimbo (Form 1 — Information Primary Agent).
 * Stage E19 — Strict matte PBR (roughness >= 0.78, metalness <= 0.1), 0 GLB,
 * deterministic disposal.
 */

import * as THREE from 'three';
import { mergeStaticGeometries } from './dioramaProps';

export interface NimboRigHandle {
  readonly root: THREE.Group;
  setForm(form: 1 | 2 | 3): void;
  update(elapsedSec: number, reducedMotion: boolean): void;
  dispose(): void;
}

export function buildNimboRig(): NimboRigHandle {
  const root = new THREE.Group();
  root.name = 'nimbo_companion_root';

  const bodyPivot = new THREE.Group();
  bodyPivot.name = 'nimbo_body_pivot';
  root.add(bodyPivot);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // 1. Faceted Low Poly Cloud Body (merged icosahedron puffs for 1 draw call)
  const corePuff = new THREE.IcosahedronGeometry(0.38, 1);
  corePuff.scale(1.18, 0.86, 1.02);

  const leftPuff = new THREE.IcosahedronGeometry(0.25, 0);
  leftPuff.scale(1.05, 0.9, 0.95);
  leftPuff.translate(-0.29, -0.05, 0.04);

  const rightPuff = new THREE.IcosahedronGeometry(0.26, 0);
  rightPuff.scale(1.05, 0.9, 0.95);
  rightPuff.translate(0.29, -0.04, 0.03);

  const topPuff = new THREE.IcosahedronGeometry(0.24, 0);
  topPuff.scale(1.12, 0.85, 0.95);
  topPuff.translate(0.0, 0.22, -0.03);

  const backPuff = new THREE.IcosahedronGeometry(0.22, 0);
  backPuff.scale(1.05, 0.85, 1.0);
  backPuff.translate(0.0, -0.04, -0.24);

  const cloudGeo = mergeStaticGeometries([
    corePuff,
    leftPuff,
    rightPuff,
    topPuff,
    backPuff,
  ]);
  const cloudMat = new THREE.MeshStandardMaterial({
    color: '#eaf4fb',
    roughness: 0.86,
    metalness: 0.04,
    flatShading: true,
  });
  const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
  cloudMesh.castShadow = true;
  cloudMesh.receiveShadow = true;
  bodyPivot.add(cloudMesh);
  geometries.push(cloudGeo);
  materials.push(cloudMat);

  // 2. Forehead Information Crystal Emblem (subtle sky-cyan matte crystal)
  const crestGeo = new THREE.OctahedronGeometry(0.095, 0);
  crestGeo.scale(0.85, 1.25, 0.65);
  crestGeo.translate(0, 0.27, 0.25);
  const crestMat = new THREE.MeshStandardMaterial({
    color: '#4fc3f7',
    roughness: 0.78,
    metalness: 0.08,
    flatShading: true,
  });
  const crestMesh = new THREE.Mesh(crestGeo, crestMat);
  bodyPivot.add(crestMesh);
  geometries.push(crestGeo);
  materials.push(crestMat);

  // 3. Expressive Matte Eyes + Rosy Cheeks (merged into 2 tiny meshes)
  const leftEye = new THREE.OctahedronGeometry(0.048, 0);
  leftEye.scale(0.85, 1.15, 0.55);
  leftEye.translate(-0.13, 0.04, 0.35);

  const rightEye = new THREE.OctahedronGeometry(0.048, 0);
  rightEye.scale(0.85, 1.15, 0.55);
  rightEye.translate(0.13, 0.04, 0.35);

  const eyesGeo = mergeStaticGeometries([leftEye, rightEye]);
  const eyesMat = new THREE.MeshStandardMaterial({
    color: '#1b2b3b',
    roughness: 0.82,
    metalness: 0.05,
    flatShading: true,
  });
  const eyesMesh = new THREE.Mesh(eyesGeo, eyesMat);
  bodyPivot.add(eyesMesh);
  geometries.push(eyesGeo);
  materials.push(eyesMat);

  const leftCheek = new THREE.OctahedronGeometry(0.044, 0);
  leftCheek.scale(1.15, 0.68, 0.45);
  leftCheek.translate(-0.22, -0.04, 0.31);

  const rightCheek = new THREE.OctahedronGeometry(0.044, 0);
  rightCheek.scale(1.15, 0.68, 0.45);
  rightCheek.translate(0.22, -0.04, 0.31);

  const cheeksGeo = mergeStaticGeometries([leftCheek, rightCheek]);
  const cheeksMat = new THREE.MeshStandardMaterial({
    color: '#f2a4b0',
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
  });
  const cheeksMesh = new THREE.Mesh(cheeksGeo, cheeksMat);
  bodyPivot.add(cheeksMesh);
  geometries.push(cheeksGeo);
  materials.push(cheeksMat);

  // 4. Orbiting Data Sparkles (2 tiny matte diamonds)
  const sparkPivot = new THREE.Group();
  const sparkA = new THREE.OctahedronGeometry(0.05, 0);
  sparkA.translate(0.54, 0.06, 0);
  const sparkB = new THREE.OctahedronGeometry(0.04, 0);
  sparkB.translate(-0.5, 0.14, 0.12);
  const sparksGeo = mergeStaticGeometries([sparkA, sparkB]);
  const sparksMat = new THREE.MeshStandardMaterial({
    color: '#7dd3fc',
    roughness: 0.8,
    metalness: 0.08,
    flatShading: true,
  });
  const sparksMesh = new THREE.Mesh(sparksGeo, sparksMat);
  sparkPivot.add(sparksMesh);
  bodyPivot.add(sparkPivot);
  geometries.push(sparksGeo);
  materials.push(sparksMat);

  // 4b. Form 2 (Especialista) Faceted Information Crystal Halo (1 merged matte draw call)
  const haloPivot = new THREE.Group();
  const haloNodes: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const prism = new THREE.OctahedronGeometry(0.085, 0);
    prism.scale(0.8, 1.4, 0.8);
    prism.translate(Math.cos(a) * 0.62, 0.16, Math.sin(a) * 0.62);
    haloNodes.push(prism);
  }
  const haloGeo = mergeStaticGeometries(haloNodes);
  const haloMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    roughness: 0.78,
    metalness: 0.08,
    flatShading: true,
  });
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  haloMesh.castShadow = true;
  haloPivot.add(haloMesh);
  haloPivot.visible = false;
  bodyPivot.add(haloPivot);
  geometries.push(haloGeo);
  materials.push(haloMat);

  // 4c. Form 3 (Maestro) Golden-Sky Geometric Crown (1 merged matte draw call)
  const crownPivot = new THREE.Group();
  const crownNodes: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    const spire = new THREE.ConeGeometry(0.075, 0.24, 4);
    spire.translate(Math.cos(a) * 0.36, 0.44, Math.sin(a) * 0.36);
    crownNodes.push(spire);
  }
  const crownGeo = mergeStaticGeometries(crownNodes);
  const crownMat = new THREE.MeshStandardMaterial({
    color: '#eab308',
    roughness: 0.8,
    metalness: 0.1,
    flatShading: true,
  });
  const crownMesh = new THREE.Mesh(crownGeo, crownMat);
  crownMesh.castShadow = true;
  crownPivot.add(crownMesh);
  crownPivot.visible = false;
  bodyPivot.add(crownPivot);
  geometries.push(crownGeo);
  materials.push(crownMat);

  // 5. Soft Ground Contact Shadow
  const shadowGeo = new THREE.CircleGeometry(0.32, 12);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: '#102030',
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.03;
  root.add(shadowMesh);
  geometries.push(shadowGeo);
  materials.push(shadowMat);

  bodyPivot.position.y = 0.92;

  return {
    root,
    setForm(form: 1 | 2 | 3): void {
      const scale = form === 3 ? 1.24 : form === 2 ? 1.12 : 1.0;
      bodyPivot.scale.setScalar(scale);
      haloPivot.visible = form >= 2;
      crownPivot.visible = form >= 3;
    },
    update(elapsedSec: number, reducedMotion: boolean): void {
      if (reducedMotion) {
        bodyPivot.position.y = 0.92;
        bodyPivot.rotation.z = 0;
        sparkPivot.rotation.y = 0;
        haloPivot.rotation.y = 0;
        crownPivot.rotation.y = 0;
        return;
      }
      bodyPivot.position.y = 0.92 + Math.sin(elapsedSec * 2.7) * 0.11;
      bodyPivot.rotation.z = Math.sin(elapsedSec * 1.6) * 0.06;
      sparkPivot.rotation.y = elapsedSec * 1.35;
      if (haloPivot.visible) {
        haloPivot.rotation.y = -elapsedSec * 0.95;
      }
      if (crownPivot.visible) {
        crownPivot.rotation.y = elapsedSec * 0.65;
      }
    },
    dispose(): void {
      for (const geo of geometries) {
        geo.dispose();
      }
      for (const mat of materials) {
        mat.dispose();
      }
    },
  };
}
