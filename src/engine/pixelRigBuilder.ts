/**
 * Procedural 3D Low Poly Rig for Pixel (Perception Primary Agent — 3 Forms).
 * Stage E22 — Strict matte PBR (roughness >= 0.78, metalness <= 0.1, zero emissive),
 * 0 GLB, deterministic disposal.
 */

import * as THREE from 'three';
import { mergeStaticGeometries } from './dioramaProps';
import { createBeveledBoxGeometry } from './mitoRigBuilder';

export interface PixelRigHandle {
  readonly root: THREE.Group;
  setForm(form: 1 | 2 | 3): void;
  update(elapsedSec: number, reducedMotion: boolean): void;
  dispose(): void;
}

export function buildPixelRig(): PixelRigHandle {
  const root = new THREE.Group();
  root.name = 'pixel_companion_root';

  const bodyPivot = new THREE.Group();
  bodyPivot.name = 'pixel_body_pivot';
  root.add(bodyPivot);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // 1. Faceted Prism-Owl Chassis (beveled geometric body + ear tufts, 1 draw call)
  const torso = createBeveledBoxGeometry(0.56, 0.52, 0.44, 0.09);
  const leftEar = new THREE.ConeGeometry(0.11, 0.22, 4);
  leftEar.translate(-0.2, 0.34, 0.02);
  const rightEar = new THREE.ConeGeometry(0.11, 0.22, 4);
  rightEar.translate(0.2, 0.34, 0.02);
  const tailPrism = new THREE.OctahedronGeometry(0.16, 0);
  tailPrism.scale(1.1, 0.65, 1.3);
  tailPrism.translate(0, -0.18, -0.26);

  const bodyGeo = mergeStaticGeometries([torso, leftEar, rightEar, tailPrism]);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#2a9d8f',
    roughness: 0.84,
    metalness: 0.06,
    flatShading: true,
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyPivot.add(bodyMesh);
  geometries.push(bodyGeo);
  materials.push(bodyMat);

  // 2. Optical Visor Frame & Matte Amber Lenses (2 merged meshes)
  const visorFrame = createBeveledBoxGeometry(0.46, 0.2, 0.1, 0.03);
  visorFrame.translate(0, 0.05, 0.21);
  const visorMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.82,
    metalness: 0.08,
    flatShading: true,
  });
  const visorMesh = new THREE.Mesh(visorFrame, visorMat);
  bodyPivot.add(visorMesh);
  geometries.push(visorFrame);
  materials.push(visorMat);

  const leftLens = new THREE.OctahedronGeometry(0.068, 0);
  leftLens.scale(1.0, 1.0, 0.45);
  leftLens.translate(-0.11, 0.05, 0.26);
  const rightLens = new THREE.OctahedronGeometry(0.068, 0);
  rightLens.scale(1.0, 1.0, 0.45);
  rightLens.translate(0.11, 0.05, 0.26);
  const beak = new THREE.ConeGeometry(0.055, 0.1, 4);
  beak.rotateX(Math.PI * 0.5);
  beak.translate(0, -0.05, 0.26);

  const opticsGeo = mergeStaticGeometries([leftLens, rightLens, beak]);
  const opticsMat = new THREE.MeshStandardMaterial({
    color: '#f4a261',
    roughness: 0.8,
    metalness: 0.06,
    flatShading: true,
  });
  const opticsMesh = new THREE.Mesh(opticsGeo, opticsMat);
  bodyPivot.add(opticsMesh);
  geometries.push(opticsGeo);
  materials.push(opticsMat);

  // 3. Orbiting Perception Cubes (Form 1+)
  const orbitPivot = new THREE.Group();
  const cubeA = createBeveledBoxGeometry(0.1, 0.1, 0.1, 0.02);
  cubeA.translate(0.52, 0.08, 0.04);
  const cubeB = createBeveledBoxGeometry(0.085, 0.085, 0.085, 0.018);
  cubeB.translate(-0.5, 0.16, -0.08);
  const orbitGeo = mergeStaticGeometries([cubeA, cubeB]);
  const orbitMat = new THREE.MeshStandardMaterial({
    color: '#e9c46a',
    roughness: 0.8,
    metalness: 0.08,
    flatShading: true,
  });
  const orbitMesh = new THREE.Mesh(orbitGeo, orbitMat);
  orbitPivot.add(orbitMesh);
  bodyPivot.add(orbitPivot);
  geometries.push(orbitGeo);
  materials.push(orbitMat);

  // 4. Form 2 (Especialista) Tilted Optical Ring
  const ringPivot = new THREE.Group();
  const ringNodes: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2;
    const node = createBeveledBoxGeometry(0.12, 0.12, 0.12, 0.02);
    node.translate(Math.cos(a) * 0.66, 0.12, Math.sin(a) * 0.66);
    ringNodes.push(node);
  }
  const ringGeo = mergeStaticGeometries(ringNodes);
  const ringMat = new THREE.MeshStandardMaterial({
    color: '#48cae4',
    roughness: 0.78,
    metalness: 0.08,
    flatShading: true,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringPivot.add(ringMesh);
  ringPivot.visible = false;
  bodyPivot.add(ringPivot);
  geometries.push(ringGeo);
  materials.push(ringMat);

  // 5. Form 3 (Maestro) Golden Prism Crown
  const crownPivot = new THREE.Group();
  const crownParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    const shard = new THREE.OctahedronGeometry(0.085, 0);
    shard.scale(0.8, 1.4, 0.8);
    shard.translate(Math.cos(a) * 0.38, 0.48, Math.sin(a) * 0.38);
    crownParts.push(shard);
  }
  const crownGeo = mergeStaticGeometries(crownParts);
  const crownMat = new THREE.MeshStandardMaterial({
    color: '#eab308',
    roughness: 0.8,
    metalness: 0.1,
    flatShading: true,
  });
  const crownMesh = new THREE.Mesh(crownGeo, crownMat);
  crownPivot.add(crownMesh);
  crownPivot.visible = false;
  bodyPivot.add(crownPivot);
  geometries.push(crownGeo);
  materials.push(crownMat);

  // 6. Soft Ground Contact Shadow
  const shadowGeo = new THREE.CircleGeometry(0.32, 12);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: '#0f2224',
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.03;
  root.add(shadowMesh);
  geometries.push(shadowGeo);
  materials.push(shadowMat);

  bodyPivot.position.y = 0.96;

  return {
    root,
    setForm(form: 1 | 2 | 3): void {
      const scale = form === 3 ? 1.24 : form === 2 ? 1.12 : 1.0;
      bodyPivot.scale.setScalar(scale);
      ringPivot.visible = form >= 2;
      crownPivot.visible = form >= 3;
    },
    update(elapsedSec: number, reducedMotion: boolean): void {
      if (reducedMotion) {
        bodyPivot.position.y = 0.96;
        bodyPivot.rotation.z = 0;
        orbitPivot.rotation.y = 0;
        ringPivot.rotation.y = 0;
        crownPivot.rotation.y = 0;
        return;
      }
      bodyPivot.position.y = 0.96 + Math.sin(elapsedSec * 2.5 + 0.8) * 0.1;
      bodyPivot.rotation.z = Math.cos(elapsedSec * 1.5) * 0.05;
      orbitPivot.rotation.y = -elapsedSec * 1.45;
      if (ringPivot.visible) {
        ringPivot.rotation.y = elapsedSec * 0.9;
        ringPivot.rotation.z = 0.18;
      }
      if (crownPivot.visible) {
        crownPivot.rotation.y = -elapsedSec * 0.7;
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
