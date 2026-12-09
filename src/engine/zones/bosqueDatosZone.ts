/**
 * Bosque de Datos (`bosque_datos`) — Stage E22 (Pixel & Perception Biome).
 *
 * Built strictly to `docs/design/ESTANDAR_ISLAS_Y_ZONAS.md`:
 * - Uniform hex-equilateral ring terrain (`toNonIndexed()`, per-face centroid flat colors, 0 pinwheel)
 * - Shared pure `computeBosqueDatosGroundHeight(x, z)`
 * - Watertight 360° emerald lip + open-ended multi-strata faceted cliff skirt
 * - Perception Ring (6 beveled monoliths), Pattern Calibration Terminal, Ancient Data Tree,
 *   instanced hexagonal canopy forest, rocks, grass tufts filtered outside paths,
 *   themed return portal (`buildThemedPortal`) and scenic cloud-sea horizon
 * - Strict matte PBR (`roughness >= 0.76`, `metalness <= 0.1`, 0 emissive), < 150 DC, 0 leaks.
 */

import * as THREE from 'three';
import { QUALITY_PRESETS, type RenderQualityPreset } from '../../core/engineBenchmark';
import {
  buildHighAltitudeClouds,
  buildScenicArenalHorizon,
  mergeStaticGeometries,
  type DioramaPaletteTheme,
} from '../dioramaProps';
import { createBeveledBoxGeometry } from '../mitoRigBuilder';
import { buildThemedPortal } from '../themedPortalBuilder';
import type { WorldZoneInstance, ZoneBuildContext } from './types';

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function smoothstepRange(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function distToSegment2D(
  px: number,
  pz: number,
  x1: number,
  z1: number,
  x2: number,
  z2: number
): number {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) return Math.hypot(px - x1, pz - z1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (pz - z1) * dz) / lenSq));
  return Math.hypot(px - (x1 + dx * t), pz - (z1 + dz * t));
}

const DATA_PATHS: readonly [number, number, number, number, number][] = [
  [-5.2, 12.6, -2.6, 2.8, 1.35],
  [-2.6, 2.8, -7.4, -4.6, 1.25],
  [-2.6, 2.8, 0.0, -9.2, 1.2],
  [-2.6, 2.8, 8.6, -5.8, 1.3],
  [0.0, -9.2, 8.6, -5.8, 1.15],
];

function isOnDataPath(x: number, z: number): boolean {
  if (Math.hypot(x - -2.6, z - 2.8) <= 2.2) return true;
  if (Math.hypot(x - -5.2, z - 12.6) <= 2.2) return true;
  if (Math.hypot(x - 8.6, z - -5.8) <= 3.1) return true;
  if (Math.hypot(x - -7.4, z - -4.6) <= 2.3) return true;
  for (const [x1, z1, x2, z2, halfW] of DATA_PATHS) {
    if (distToSegment2D(x, z, x1, z1, x2, z2) <= halfW) return true;
  }
  return false;
}

/**
 * Shared pure ground height function for Bosque de Datos (`bosque_datos`).
 */
export function computeBosqueDatosGroundHeight(x: number, z: number): number {
  let y = 0.42;
  const rises: readonly [number, number, number, number, number][] = [
    [-9.8, -6.4, 7.6, 6.8, 1.35], // NW Pattern Terminal terrace
    [0.0, -13.6, 7.8, 6.6, 1.5], // N Ancient Data Tree mound
    [8.6, -5.8, 8.2, 7.2, 1.45], // NE Perception Ring clearing
    [-13.8, 5.2, 6.2, 5.8, 0.75], // SW emerald knoll
    [14.0, 6.0, 6.2, 5.8, 0.78], // SE emerald knoll
  ];
  for (const [cx, cz, rx, rz, addH] of rises) {
    const d = Math.hypot((x - cx) / rx, (z - cz) / rz);
    if (d < 1.0) {
      const w = smoothstepRange(1.0, 0.0, d);
      y += addH * w * w;
    }
  }
  y += Math.sin(x * 0.25 + 0.9) * Math.cos(z * 0.22 - 0.5) * 0.18;
  return Number(y.toFixed(3));
}

function buildHexDataTerrain(
  radius: number,
  rings: number
): {
  readonly geometry: THREE.BufferGeometry;
  readonly rimPoints: readonly THREE.Vector3[];
} {
  const vertices: number[] = [];
  const ringNodes: THREE.Vector3[][] = [];

  const center = new THREE.Vector3(0, computeBosqueDatosGroundHeight(0, 0), 0);
  ringNodes.push([center]);

  for (let r = 1; r <= rings; r += 1) {
    const count = 6 * r;
    const rad = (r / rings) * radius;
    const nodes: THREE.Vector3[] = [];
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2;
      const x = Math.cos(angle) * rad;
      const z = Math.sin(angle) * rad;
      nodes.push(new THREE.Vector3(x, computeBosqueDatosGroundHeight(x, z), z));
    }
    ringNodes.push(nodes);
  }

  const pushTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    vertices.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };

  // Ring 0 -> Ring 1
  const r1 = ringNodes[1];
  for (let i = 0; i < 6; i += 1) {
    pushTri(center, r1[(i + 1) % 6], r1[i]);
  }

  // Ring r -> Ring r+1 (hex equilateral subdivision — zero polar pinwheel)
  for (let r = 1; r < rings; r += 1) {
    const inner = ringNodes[r];
    const outer = ringNodes[r + 1];
    for (let sector = 0; sector < 6; sector += 1) {
      for (let step = 0; step < r; step += 1) {
        const i0 = (sector * r + step) % inner.length;
        const i1 = (sector * r + step + 1) % inner.length;
        const o0 = (sector * (r + 1) + step) % outer.length;
        const o1 = (sector * (r + 1) + step + 1) % outer.length;
        const o2 = (sector * (r + 1) + step + 2) % outer.length;
        pushTri(inner[i0], outer[o1], outer[o0]);
        pushTri(inner[i0], inner[i1], outer[o1]);
        if (step === r - 1) {
          pushTri(inner[i1], outer[o2], outer[o1]);
        }
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.computeVertexNormals();

  // Per-triangle flat color by centroid
  const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const cTmp = new THREE.Color();
  const grassPalette = ['#4b9e6d', '#3e8c62', '#56ad76', '#357b58'];
  const pathPalette = ['#c9b994', '#bfa982', '#d2c29d'];

  for (let i = 0; i < posAttr.count; i += 3) {
    const cx = (posAttr.getX(i) + posAttr.getX(i + 1) + posAttr.getX(i + 2)) / 3;
    const cz = (posAttr.getZ(i) + posAttr.getZ(i + 1) + posAttr.getZ(i + 2)) / 3;
    const hash = Math.abs(Math.floor(Math.sin(cx * 12.9898 + cz * 78.233) * 43758.5453));

    if (isOnDataPath(cx, cz)) {
      cTmp.set(pathPalette[hash % pathPalette.length]);
    } else {
      cTmp.set(grassPalette[hash % grassPalette.length]);
    }

    for (let k = 0; k < 3; k += 1) {
      colors[(i + k) * 3] = cTmp.r;
      colors[(i + k) * 3 + 1] = cTmp.g;
      colors[(i + k) * 3 + 2] = cTmp.b;
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  return { geometry: geo, rimPoints: ringNodes[rings] };
}

function buildWatertightRimAndCliff(rimPoints: readonly THREE.Vector3[]): {
  readonly lipGeo: THREE.BufferGeometry;
  readonly cliffGeo: THREE.BufferGeometry;
} {
  const n = rimPoints.length;
  const lipVerts: number[] = [];
  const cliffVerts: number[] = [];
  const push = (arr: number[], a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    arr.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };

  for (let i = 0; i < n; i += 1) {
    const p0 = rimPoints[i];
    const p1 = rimPoints[(i + 1) % n];

    const l0 = new THREE.Vector3(p0.x * 1.015, p0.y - 0.55, p0.z * 1.015);
    const l1 = new THREE.Vector3(p1.x * 1.015, p1.y - 0.55, p1.z * 1.015);
    push(lipVerts, p0, p1, l1);
    push(lipVerts, p0, l1, l0);

    const mid0 = new THREE.Vector3(p0.x * 0.88, -3.2 - (i % 3) * 0.45, p0.z * 0.88);
    const mid1 = new THREE.Vector3(p1.x * 0.88, -3.2 - ((i + 1) % 3) * 0.45, p1.z * 0.88);
    const bot = new THREE.Vector3(0, -9.2, 0);

    push(cliffVerts, l0, l1, mid1);
    push(cliffVerts, l0, mid1, mid0);
    push(cliffVerts, mid0, mid1, bot);
  }

  const lipGeo = new THREE.BufferGeometry();
  lipGeo.setAttribute('position', new THREE.Float32BufferAttribute(lipVerts, 3));
  lipGeo.computeVertexNormals();

  const cliffGeo = new THREE.BufferGeometry();
  cliffGeo.setAttribute('position', new THREE.Float32BufferAttribute(cliffVerts, 3));
  cliffGeo.computeVertexNormals();

  return { lipGeo, cliffGeo };
}

export function buildBosqueDatosZone(ctx: ZoneBuildContext): WorldZoneInstance {
  const { assetManager, scopeId, theme, quality } = ctx;
  const root = new THREE.Group();
  root.name = 'zone_bosque_datos';

  const rand = seededRandom(22041);

  // 1. Hex-equilateral terrain + watertight 360° lip & cliff skirt
  const { geometry: terrainGeo, rimPoints } = buildHexDataTerrain(20.4, 14);
  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.03,
    flatShading: true,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);
  assetManager.trackInScope(scopeId, terrainMesh);

  const { lipGeo, cliffGeo } = buildWatertightRimAndCliff(rimPoints);
  const lipMat = new THREE.MeshStandardMaterial({
    color: '#347855',
    roughness: 0.9,
    metalness: 0.03,
    flatShading: true,
  });
  const cliffMat = new THREE.MeshStandardMaterial({
    color: theme.strataColors[0] ?? '#6e5746',
    roughness: 0.92,
    metalness: 0.04,
    flatShading: true,
  });
  const lipMesh = new THREE.Mesh(lipGeo, lipMat);
  const cliffMesh = new THREE.Mesh(cliffGeo, cliffMat);
  lipMesh.receiveShadow = true;
  cliffMesh.castShadow = true;
  cliffMesh.receiveShadow = true;
  root.add(lipMesh, cliffMesh);
  assetManager.trackInScope(scopeId, lipMesh);
  assetManager.trackInScope(scopeId, cliffMesh);

  // 2. Scenic Cloud-Sea Horizon & High-Altitude Clouds
  const scenicHorizon = buildScenicArenalHorizon(theme);
  root.add(scenicHorizon.group);
  assetManager.trackInScope(scopeId, scenicHorizon.group);

  const skyClouds = buildHighAltitudeClouds(theme);
  root.add(skyClouds.group);
  assetManager.trackInScope(scopeId, skyClouds.group);

  // 3. Return Portal to Sendero de los Cristales (-5.2, 12.6)
  const returnPortal = buildThemedPortal({
    id: 'bosque_to_sendero',
    theme: 'forest_crystal',
    x: -5.2,
    y: computeBosqueDatosGroundHeight(-5.2, 12.6) - 0.04,
    z: 12.6,
    rotY: Math.PI,
    scale: 0.96,
    groundHeightAt: computeBosqueDatosGroundHeight,
  });
  root.add(returnPortal.group);
  assetManager.trackInScope(scopeId, returnPortal.group);

  // 4. Perception Ring Clearing (NE: 8.6, -5.8) — 6 beveled basalt-teal monoliths
  const ringGeos: THREE.BufferGeometry[] = [];
  const ringCenterY = computeBosqueDatosGroundHeight(8.6, -5.8);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + 0.35;
    const mx = 8.6 + Math.cos(a) * 3.1;
    const mz = -5.8 + Math.sin(a) * 3.1;
    const my = computeBosqueDatosGroundHeight(mx, mz);
    const h = 2.1 + (i % 2) * 0.55;
    const pillar = createBeveledBoxGeometry(0.72, h, 0.72, 0.08);
    pillar.rotateY(-a);
    pillar.translate(mx, my + h * 0.5 - 0.25, mz);
    ringGeos.push(pillar);
  }
  const ringMesh = new THREE.Mesh(
    mergeStaticGeometries(ringGeos),
    new THREE.MeshStandardMaterial({
      color: '#5a6b78',
      roughness: 0.88,
      metalness: 0.06,
      flatShading: true,
    })
  );
  ringMesh.castShadow = true;
  ringMesh.receiveShadow = true;
  root.add(ringMesh);
  assetManager.trackInScope(scopeId, ringMesh);

  // Floating Perception Prism Marker above ring center
  const prismMarker = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.36, 0),
    new THREE.MeshStandardMaterial({
      color: '#48cae4',
      roughness: 0.78,
      metalness: 0.08,
      flatShading: true,
    })
  );
  prismMarker.position.set(8.6, ringCenterY + 2.4, -5.8);
  prismMarker.castShadow = true;
  root.add(prismMarker);
  assetManager.trackInScope(scopeId, prismMarker);

  // 5. Pattern Calibration Terminal (NW: -9.8, -6.4) anchored deep into slope
  const termY = computeBosqueDatosGroundHeight(-9.8, -6.4);
  const termBase = createBeveledBoxGeometry(3.2, 2.2, 2.6, 0.1);
  termBase.translate(-9.8, termY + 0.1, -6.4);
  const termTop = createBeveledBoxGeometry(2.4, 1.4, 1.8, 0.08);
  termTop.translate(-9.8, termY + 1.65, -6.4);
  const termMesh = new THREE.Mesh(
    mergeStaticGeometries([termBase, termTop]),
    new THREE.MeshStandardMaterial({
      color: '#d8d4c8',
      roughness: 0.86,
      metalness: 0.05,
      flatShading: true,
    })
  );
  termMesh.castShadow = true;
  termMesh.receiveShadow = true;
  root.add(termMesh);
  assetManager.trackInScope(scopeId, termMesh);

  const screenGeo = createBeveledBoxGeometry(1.5, 0.85, 0.14, 0.03);
  screenGeo.translate(-9.8, termY + 1.7, -5.45);
  const screenMesh = new THREE.Mesh(
    screenGeo,
    new THREE.MeshStandardMaterial({
      color: '#2a9d8f',
      roughness: 0.8,
      metalness: 0.08,
      flatShading: true,
    })
  );
  root.add(screenMesh);
  assetManager.trackInScope(scopeId, screenMesh);

  // 6. Ancient Data Tree (N: 0.0, -13.6)
  const treeY = computeBosqueDatosGroundHeight(0.0, -13.6);
  const trunkGeo = new THREE.CylinderGeometry(0.85, 1.45, 5.2, 6);
  trunkGeo.translate(0.0, treeY + 2.1, -13.6);
  const trunkMesh = new THREE.Mesh(
    trunkGeo,
    new THREE.MeshStandardMaterial({
      color: '#5b3f2b',
      roughness: 0.92,
      metalness: 0.02,
      flatShading: true,
    })
  );
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  root.add(trunkMesh);
  assetManager.trackInScope(scopeId, trunkMesh);

  const crownParts: THREE.BufferGeometry[] = [];
  const mainCrown = new THREE.IcosahedronGeometry(3.4, 0);
  mainCrown.scale(1.25, 0.65, 1.2);
  mainCrown.translate(0.0, treeY + 5.1, -13.6);
  crownParts.push(mainCrown);
  const subCrownA = new THREE.IcosahedronGeometry(2.1, 0);
  subCrownA.scale(1.1, 0.62, 1.1);
  subCrownA.translate(-2.2, treeY + 4.4, -12.8);
  crownParts.push(subCrownA);
  const subCrownB = new THREE.IcosahedronGeometry(2.0, 0);
  subCrownB.scale(1.1, 0.62, 1.1);
  subCrownB.translate(2.3, treeY + 4.5, -13.0);
  crownParts.push(subCrownB);
  const bigCrownMesh = new THREE.Mesh(
    mergeStaticGeometries(crownParts),
    new THREE.MeshStandardMaterial({
      color: '#2d7d5e',
      roughness: 0.88,
      metalness: 0.03,
      flatShading: true,
    })
  );
  bigCrownMesh.castShadow = true;
  bigCrownMesh.receiveShadow = true;
  root.add(bigCrownMesh);
  assetManager.trackInScope(scopeId, bigCrownMesh);

  // 7. Instanced Hex-Canopy Forest, Boulders & Grass Tufts (filtered outside paths)
  const treeCoords: [number, number, number][] = [];
  for (let i = 0; i < 42 && treeCoords.length < 24; i += 1) {
    const angle = rand() * Math.PI * 2;
    const rad = 6.5 + rand() * 11.4;
    const tx = Math.cos(angle) * rad;
    const tz = Math.sin(angle) * rad;
    if (
      isOnDataPath(tx, tz) ||
      Math.hypot(tx - 8.6, tz - -5.8) < 5.2 ||
      Math.hypot(tx - -9.8, tz - -6.4) < 4.8 ||
      Math.hypot(tx - 0.0, tz - -13.6) < 4.5
    ) {
      continue;
    }
    treeCoords.push([tx, tz, 0.82 + rand() * 0.45]);
  }

  const instTrunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 2.2, 5);
  instTrunkGeo.translate(0, 1.0, 0);
  const instCanopyGeo = new THREE.IcosahedronGeometry(1.25, 0);
  instCanopyGeo.scale(1.12, 0.74, 1.12);
  instCanopyGeo.translate(0, 2.45, 0);

  const trunksInst = new THREE.InstancedMesh(
    instTrunkGeo,
    new THREE.MeshStandardMaterial({
      color: '#644632',
      roughness: 0.92,
      metalness: 0.02,
      flatShading: true,
    }),
    treeCoords.length
  );
  const canopiesInst = new THREE.InstancedMesh(
    instCanopyGeo,
    new THREE.MeshStandardMaterial({
      color: '#3a916b',
      roughness: 0.86,
      metalness: 0.03,
      flatShading: true,
    }),
    treeCoords.length
  );
  trunksInst.castShadow = true;
  canopiesInst.castShadow = true;
  canopiesInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const cVar = new THREE.Color();
  treeCoords.forEach(([tx, tz, sc], idx) => {
    const ty = computeBosqueDatosGroundHeight(tx, tz);
    dummy.position.set(tx, ty - 0.1, tz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    trunksInst.setMatrixAt(idx, dummy.matrix);
    canopiesInst.setMatrixAt(idx, dummy.matrix);
    cVar.set(idx % 2 === 0 ? '#3a916b' : '#2f7c66');
    canopiesInst.setColorAt(idx, cVar);
  });
  trunksInst.instanceMatrix.needsUpdate = true;
  canopiesInst.instanceMatrix.needsUpdate = true;
  if (canopiesInst.instanceColor) canopiesInst.instanceColor.needsUpdate = true;

  const rockCoords: [number, number, number][] = [];
  for (let i = 0; i < 40 && rockCoords.length < 18; i += 1) {
    const a = rand() * Math.PI * 2;
    const rad = 3.5 + rand() * 14.5;
    const rx = Math.cos(a) * rad;
    const rz = Math.sin(a) * rad;
    if (isOnDataPath(rx, rz)) continue;
    rockCoords.push([rx, rz, 0.35 + rand() * 0.48]);
  }
  const bouldersInst = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.75, 0),
    new THREE.MeshStandardMaterial({
      color: '#6b757d',
      roughness: 0.9,
      metalness: 0.04,
      flatShading: true,
    }),
    rockCoords.length
  );
  bouldersInst.castShadow = true;
  bouldersInst.receiveShadow = true;
  rockCoords.forEach(([rx, rz, sc], idx) => {
    const ry = computeBosqueDatosGroundHeight(rx, rz);
    dummy.position.set(rx, ry + sc * 0.2, rz);
    dummy.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4);
    dummy.scale.set(sc * 1.15, sc * 0.72, sc);
    dummy.updateMatrix();
    bouldersInst.setMatrixAt(idx, dummy.matrix);
  });
  bouldersInst.instanceMatrix.needsUpdate = true;

  const grassCoords: [number, number][] = [];
  for (let i = 0; i < 120 && grassCoords.length < 64; i += 1) {
    const a = rand() * Math.PI * 2;
    const rad = 2.0 + rand() * 16.0;
    const gx = Math.cos(a) * rad;
    const gz = Math.sin(a) * rad;
    if (isOnDataPath(gx, gz)) continue;
    grassCoords.push([gx, gz]);
  }
  const tuftGeo = new THREE.ConeGeometry(0.14, 0.42, 4);
  tuftGeo.translate(0, 0.18, 0);
  const grassInst = new THREE.InstancedMesh(
    tuftGeo,
    new THREE.MeshStandardMaterial({
      color: '#46a372',
      roughness: 0.9,
      metalness: 0.02,
      flatShading: true,
    }),
    grassCoords.length
  );
  grassCoords.forEach(([gx, gz], idx) => {
    const gy = computeBosqueDatosGroundHeight(gx, gz);
    dummy.position.set(gx, gy - 0.04, gz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.8 + rand() * 0.55);
    dummy.updateMatrix();
    grassInst.setMatrixAt(idx, dummy.matrix);
  });
  grassInst.instanceMatrix.needsUpdate = true;

  root.add(trunksInst, canopiesInst, bouldersInst, grassInst);
  assetManager.trackInScope(scopeId, trunksInst);
  assetManager.trackInScope(scopeId, canopiesInst);
  assetManager.trackInScope(scopeId, bouldersInst);
  assetManager.trackInScope(scopeId, grassInst);

  const applyCounts = (q: RenderQualityPreset) => {
    const cfg = QUALITY_PRESETS[q];
    trunksInst.count = Math.min(treeCoords.length, cfg.treeInstances);
    canopiesInst.count = Math.min(treeCoords.length, cfg.treeInstances);
    bouldersInst.count = Math.min(rockCoords.length, cfg.rockInstances);
    trunksInst.computeBoundingSphere();
    canopiesInst.computeBoundingSphere();
    bouldersInst.computeBoundingSphere();
  };
  applyCounts(quality);

  return {
    zoneId: 'bosque_datos',
    root,
    groundHeightAt: computeBosqueDatosGroundHeight,
    update(dt: number, elapsed: number, reducedMotion: boolean): void {
      if (reducedMotion) return;
      returnPortal.update(elapsed, reducedMotion);
      prismMarker.rotation.y = elapsed * 0.95;
      prismMarker.position.y = ringCenterY + 2.4 + Math.sin(elapsed * 2.0) * 0.14;
      scenicHorizon.update(dt, elapsed, reducedMotion);
      skyClouds.update(dt, elapsed, reducedMotion);
    },
    updateSolarLighting(
      sunDirection: THREE.Vector3,
      sunColor: THREE.Color,
      skyBottomColor: THREE.Color,
      fogColor: THREE.Color,
      goldenFactor: number
    ): void {
      scenicHorizon.updateSolarLighting(
        sunDirection,
        sunColor,
        skyBottomColor,
        fogColor,
        goldenFactor
      );
    },
    applyPalette(nextTheme: DioramaPaletteTheme): void {
      cliffMat.color.set(nextTheme.strataColors[0] ?? '#6e5746');
      scenicHorizon.applyPalette(nextTheme);
      skyClouds.applyPalette(nextTheme);
    },
    applyQuality(nextQuality: RenderQualityPreset): void {
      applyCounts(nextQuality);
    },
    getInstanceCount(): number {
      return trunksInst.count + canopiesInst.count + bouldersInst.count + grassInst.count;
    },
    dispose(): void {
      // Scoped resources disposed cleanly by WorldSceneManager
    },
  };
}
