/**
 * Procedural 3D Low Poly Rig Factory for All 7 Canonical Primaries (21 Forms).
 * Stage E23 — Strict matte PBR (roughness >= 0.78, metalness <= 0.1, zero emissive),
 * 0 GLB, deterministic disposal.
 */

import * as THREE from 'three';
import type { CompanionForm } from '../core/companionCatalog';
import type { PrimaryAgentSlug } from '../core/saveMigrations';
import { mergeStaticGeometries } from './dioramaProps';
import { createBeveledBoxGeometry } from './mitoRigBuilder';
import { buildNimboRig } from './nimboRigBuilder';
import { buildPixelRig } from './pixelRigBuilder';

export interface PrimaryRigHandle {
  readonly root: THREE.Group;
  setForm(form: CompanionForm): void;
  update(elapsedSec: number, reducedMotion: boolean): void;
  dispose(): void;
}

interface ArchetypeStyle {
  readonly primaryHex: string;
  readonly accentHex: string;
  readonly trimHex: string;
  readonly silhouette: 'vector' | 'crono' | 'lumo' | 'nodo' | 'prisma';
}

const ARCHETYPE_STYLES: Readonly<
  Record<'vector' | 'crono' | 'lumo' | 'nodo' | 'prisma', ArchetypeStyle>
> = {
  vector: {
    primaryHex: '#e76f51',
    accentHex: '#264653',
    trimHex: '#f4a261',
    silhouette: 'vector',
  },
  crono: {
    primaryHex: '#6c8ebf',
    accentHex: '#3b4d7a',
    trimHex: '#a8dadc',
    silhouette: 'crono',
  },
  lumo: {
    primaryHex: '#f4a261',
    accentHex: '#d65a31',
    trimHex: '#e9c46a',
    silhouette: 'lumo',
  },
  nodo: {
    primaryHex: '#7c5cbf',
    accentHex: '#2a9d8f',
    trimHex: '#c7b8ea',
    silhouette: 'nodo',
  },
  prisma: {
    primaryHex: '#38a3a5',
    accentHex: '#57cc99',
    trimHex: '#eab308',
    silhouette: 'prisma',
  },
};

function buildStylizedPrimaryRig(style: ArchetypeStyle): PrimaryRigHandle {
  const root = new THREE.Group();
  root.name = `primary_rig_${style.silhouette}`;

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // 1. Core Silhouette Geometry (distinct per Primary domain)
  const coreParts: THREE.BufferGeometry[] = [];
  if (style.silhouette === 'vector') {
    const dart = new THREE.ConeGeometry(0.32, 0.72, 4);
    dart.rotateX(Math.PI * 0.5);
    const wingL = createBeveledBoxGeometry(0.46, 0.08, 0.24, 0.02);
    wingL.translate(-0.28, 0.02, -0.06);
    const wingR = createBeveledBoxGeometry(0.46, 0.08, 0.24, 0.02);
    wingR.translate(0.28, 0.02, -0.06);
    coreParts.push(dart, wingL, wingR);
  } else if (style.silhouette === 'crono') {
    const topCone = new THREE.ConeGeometry(0.3, 0.42, 6);
    topCone.rotateX(Math.PI);
    topCone.translate(0, 0.19, 0);
    const botCone = new THREE.ConeGeometry(0.3, 0.42, 6);
    botCone.translate(0, -0.19, 0);
    coreParts.push(topCone, botCone);
  } else if (style.silhouette === 'lumo') {
    const core = new THREE.DodecahedronGeometry(0.36, 0);
    const finA = new THREE.OctahedronGeometry(0.16, 0);
    finA.translate(0.32, 0.08, 0);
    const finB = new THREE.OctahedronGeometry(0.16, 0);
    finB.translate(-0.32, 0.08, 0);
    coreParts.push(core, finA, finB);
  } else if (style.silhouette === 'nodo') {
    const hub = new THREE.OctahedronGeometry(0.34, 0);
    const armX = createBeveledBoxGeometry(0.74, 0.09, 0.09, 0.02);
    const armY = createBeveledBoxGeometry(0.09, 0.74, 0.09, 0.02);
    coreParts.push(hub, armX, armY);
  } else {
    // prisma
    const main = new THREE.OctahedronGeometry(0.38, 0);
    main.scale(0.92, 1.28, 0.92);
    const facetL = new THREE.OctahedronGeometry(0.2, 0);
    facetL.translate(-0.3, -0.05, 0.06);
    const facetR = new THREE.OctahedronGeometry(0.2, 0);
    facetR.translate(0.3, -0.05, -0.06);
    coreParts.push(main, facetL, facetR);
  }

  const bodyGeo = mergeStaticGeometries(coreParts);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: style.primaryHex,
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

  // 2. Expressive Face/Core Accent
  const eyeL = new THREE.OctahedronGeometry(0.05, 0);
  eyeL.translate(-0.12, 0.06, 0.31);
  const eyeR = new THREE.OctahedronGeometry(0.05, 0);
  eyeR.translate(0.12, 0.06, 0.31);
  const faceGeo = mergeStaticGeometries([eyeL, eyeR]);
  const faceMat = new THREE.MeshStandardMaterial({
    color: style.accentHex,
    roughness: 0.8,
    metalness: 0.06,
    flatShading: true,
  });
  const faceMesh = new THREE.Mesh(faceGeo, faceMat);
  bodyPivot.add(faceMesh);
  geometries.push(faceGeo);
  materials.push(faceMat);

  // 3. Form 2 (Especialista) Orbiting Accent Ring
  const form2Pivot = new THREE.Group();
  const f2Nodes: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2;
    const node = new THREE.OctahedronGeometry(0.09, 0);
    node.translate(Math.cos(a) * 0.62, 0.1, Math.sin(a) * 0.62);
    f2Nodes.push(node);
  }
  const f2Geo = mergeStaticGeometries(f2Nodes);
  const f2Mat = new THREE.MeshStandardMaterial({
    color: style.trimHex,
    roughness: 0.8,
    metalness: 0.08,
    flatShading: true,
  });
  const f2Mesh = new THREE.Mesh(f2Geo, f2Mat);
  form2Pivot.add(f2Mesh);
  form2Pivot.visible = false;
  bodyPivot.add(form2Pivot);
  geometries.push(f2Geo);
  materials.push(f2Mat);

  // 4. Form 3 (Maestro) Golden Geometric Crown
  const form3Pivot = new THREE.Group();
  const f3Nodes: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    const spire = new THREE.ConeGeometry(0.075, 0.24, 4);
    spire.translate(Math.cos(a) * 0.38, 0.48, Math.sin(a) * 0.38);
    f3Nodes.push(spire);
  }
  const f3Geo = mergeStaticGeometries(f3Nodes);
  const f3Mat = new THREE.MeshStandardMaterial({
    color: '#eab308',
    roughness: 0.8,
    metalness: 0.1,
    flatShading: true,
  });
  const f3Mesh = new THREE.Mesh(f3Geo, f3Mat);
  form3Pivot.add(f3Mesh);
  form3Pivot.visible = false;
  bodyPivot.add(form3Pivot);
  geometries.push(f3Geo);
  materials.push(f3Mat);

  // 5. Soft Ground Contact Shadow
  const shadowGeo = new THREE.CircleGeometry(0.32, 12);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: '#101b26',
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
    setForm(form: CompanionForm): void {
      const scale = form === 3 ? 1.24 : form === 2 ? 1.12 : 1.0;
      bodyPivot.scale.setScalar(scale);
      form2Pivot.visible = form >= 2;
      form3Pivot.visible = form >= 3;
    },
    update(elapsedSec: number, reducedMotion: boolean): void {
      if (reducedMotion) {
        bodyPivot.position.y = 0.96;
        bodyPivot.rotation.z = 0;
        form2Pivot.rotation.y = 0;
        form3Pivot.rotation.y = 0;
        return;
      }
      bodyPivot.position.y = 0.96 + Math.sin(elapsedSec * 2.4) * 0.1;
      bodyPivot.rotation.z = Math.sin(elapsedSec * 1.4) * 0.05;
      if (form2Pivot.visible) {
        form2Pivot.rotation.y = elapsedSec * 1.05;
      }
      if (form3Pivot.visible) {
        form3Pivot.rotation.y = -elapsedSec * 0.72;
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

export function buildPrimaryRig(id: PrimaryAgentSlug): PrimaryRigHandle {
  if (id === 'nimbo') {
    return buildNimboRig();
  }
  if (id === 'pixel') {
    return buildPixelRig();
  }
  return buildStylizedPrimaryRig(ARCHETYPE_STYLES[id]);
}
