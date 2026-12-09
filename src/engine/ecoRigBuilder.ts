/**
 * Procedural 3D Low Poly Rig for the First Eco ("Eco de Ruido").
 * Stage E19 — Strict matte PBR (roughness >= 0.78, metalness <= 0.1), 0 GLB,
 * deterministic disposal.
 */

import * as THREE from 'three';
import { mergeStaticGeometries } from './dioramaProps';

export interface EcoRigHandle {
  readonly root: THREE.Group;
  update(elapsedSec: number, reducedMotion: boolean): void;
  dispose(): void;
}

export function buildEcoRig(): EcoRigHandle {
  const root = new THREE.Group();
  root.name = 'eco_ruido_root';

  const corePivot = new THREE.Group();
  const ringPivot = new THREE.Group();
  root.add(corePivot, ringPivot);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // 1. Fractured Dark-Violet Core Crystal
  const mainCore = new THREE.OctahedronGeometry(0.46, 0);
  mainCore.scale(0.88, 1.42, 0.88);
  const shardTop = new THREE.OctahedronGeometry(0.24, 0);
  shardTop.scale(0.75, 1.35, 0.75);
  shardTop.translate(0.14, 0.56, -0.06);
  const shardBot = new THREE.OctahedronGeometry(0.22, 0);
  shardBot.scale(0.8, 1.2, 0.8);
  shardBot.translate(-0.16, -0.46, 0.1);

  const coreGeo = mergeStaticGeometries([mainCore, shardTop, shardBot]);
  const coreMat = new THREE.MeshStandardMaterial({
    color: '#5b3c7a',
    roughness: 0.8,
    metalness: 0.1,
    flatShading: true,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.castShadow = true;
  corePivot.add(coreMesh);
  geometries.push(coreGeo);
  materials.push(coreMat);

  // 2. Orbiting Interference Shards (merged into 1 draw call)
  const ringShards: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * Math.PI * 2;
    const shard = new THREE.OctahedronGeometry(0.16, 0);
    shard.scale(0.72, 1.45, 0.72);
    shard.rotateZ(0.35 * (i % 2 === 0 ? 1 : -1));
    shard.translate(
      Math.cos(angle) * 0.82,
      Math.sin(i * 1.4) * 0.15,
      Math.sin(angle) * 0.82
    );
    ringShards.push(shard);
  }
  const ringGeo = mergeStaticGeometries(ringShards);
  const ringMat = new THREE.MeshStandardMaterial({
    color: '#9b5de5',
    roughness: 0.78,
    metalness: 0.08,
    flatShading: true,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.castShadow = true;
  ringPivot.add(ringMesh);
  geometries.push(ringGeo);
  materials.push(ringMat);

  // 3. Ground Interference Shadow
  const shadowGeo = new THREE.CircleGeometry(0.58, 12);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: '#201033',
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.03;
  root.add(shadowMesh);
  geometries.push(shadowGeo);
  materials.push(shadowMat);

  corePivot.position.y = 1.25;
  ringPivot.position.y = 1.22;

  return {
    root,
    update(elapsedSec: number, reducedMotion: boolean): void {
      if (reducedMotion) {
        corePivot.position.y = 1.25;
        ringPivot.position.y = 1.22;
        return;
      }
      corePivot.position.y = 1.25 + Math.sin(elapsedSec * 2.3) * 0.14;
      corePivot.rotation.y = elapsedSec * 0.65;
      ringPivot.position.y = 1.22 + Math.cos(elapsedSec * 1.9) * 0.1;
      ringPivot.rotation.y = -elapsedSec * 1.25;
      ringPivot.rotation.z = Math.sin(elapsedSec * 1.5) * 0.12;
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
