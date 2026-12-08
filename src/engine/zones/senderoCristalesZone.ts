import * as THREE from 'three';
import { QUALITY_PRESETS, type RenderQualityPreset } from '../../core/engineBenchmark';
import {
  appendLowPolyPalmTree,
  buildHighAltitudeClouds,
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

/**
 * Center X of the forest crystal stream flowing from the NE Crystal Cave (+9.5, -5.0)
 * down under the arched stone bridge (+6.0, +6.0) to the SE waterfall (+10.5, +17.5).
 */
function getBosqueStreamCenterX(z: number): number {
  return 6.4 + Math.sin(z * 0.16) * 1.45 + Math.max(0, z - 6.0) * 0.28;
}

const BOSQUE_PATHS: readonly [number, number, number, number, number][] = [
  [-5.0, 12.6, -3.2, 2.5, 1.3], // Return portal -> signpost hub
  [-3.2, 2.5, -8.2, -3.8, 1.25], // Hub -> PERCEPTRON Research Station
  [-3.2, 2.5, 0.2, -9.2, 1.2], // Hub -> Giant Ceiba
  [-8.2, -3.8, 0.2, -9.2, 1.1], // Station -> Ceiba
  [0.2, -9.2, 7.2, -5.2, 1.15], // Ceiba -> Crystal Cave clearing
  [-3.2, 2.5, 3.2, 6.0, 1.25], // Hub -> Stone Bridge west approach
  [8.8, 6.0, 9.6, -3.2, 1.2], // Stone Bridge east -> Crystal Cave
];

function isOnBosquePath(x: number, z: number): boolean {
  if (Math.hypot(x - -3.2, z - 2.5) <= 2.3) return true;
  if (Math.hypot(x - -5.0, z - 12.4) <= 2.2) return true;
  if (Math.hypot(x - 8.8, z - -4.4) <= 2.6) return true;
  for (const [x1, z1, x2, z2, halfW] of BOSQUE_PATHS) {
    if (distToSegment2D(x, z, x1, z1, x2, z2) <= halfW) return true;
  }
  return false;
}

/**
 * Shared pure height function for Bosque de Aldea Brisa (sendero_cristales):
 * wide walkable meadow, subtle rises under the PERCEPTRON station & Crystal Cave,
 * carved stream bed, and walkable arched stone bridge at (+6.0, +6.0).
 */
export function computeBosqueGroundHeight(x: number, z: number): number {
  const baseTopY = 0.42;

  // Walkable arched stone bridge spanning the stream at x in [3.4, 8.8], z in [4.5, 7.5]
  if (x >= 3.4 && x <= 8.8 && z >= 4.5 && z <= 7.5) {
    const t = Math.max(-0.5, Math.min(0.5, (x - 6.1) / 5.0));
    return Number((baseTopY + 0.26 + Math.cos(t * Math.PI) * 0.56).toFixed(3));
  }

  let y = baseTopY;

  // Gentle organic jungle rises
  const rises: readonly [number, number, number, number, number][] = [
    [-11.2, -7.5, 7.8, 6.8, 0.72], // PERCEPTRON Station knoll
    [0.0, -14.0, 7.5, 6.4, 0.85], // Giant Ceiba terrace
    [10.8, -7.8, 8.2, 7.2, 0.95], // Crystal Cave rock ridge
  ];
  for (const [cx, cz, rx, rz, addH] of rises) {
    const d = Math.hypot((x - cx) / rx, (z - cz) / rz);
    if (d < 1.0) {
      const w = smoothstepRange(1.0, 0.0, d);
      y += addH * w * w;
    }
  }

  // Carved stream bed NE -> SE
  if (z > -4.5 && z < 19.5) {
    const sx = getBosqueStreamCenterX(z);
    const streamDist = Math.abs(x - sx);
    const halfWidth = z > 7.5 ? 2.65 : 2.1;
    if (streamDist < halfWidth) {
      y -= smoothstepRange(halfWidth, 0.55, streamDist) * 0.74;
    }
  }

  return Number(y.toFixed(3));
}

function buildJungleCanopyGeo(): THREE.BufferGeometry {
  const main = new THREE.IcosahedronGeometry(1.22, 0);
  main.scale(1.18, 0.68, 1.18);
  main.translate(0, 0.12, 0);
  const sideA = new THREE.IcosahedronGeometry(0.84, 0);
  sideA.scale(1.1, 0.65, 1.1);
  sideA.translate(0.65, -0.1, 0.34);
  const sideB = new THREE.IcosahedronGeometry(0.78, 0);
  sideB.scale(1.1, 0.65, 1.1);
  sideB.translate(-0.58, -0.08, -0.32);
  return mergeStaticGeometries([main, sideA, sideB]);
}

/**
 * Zone 3: Bosque de Aldea Brisa (`sendero_cristales`) built strictly to
 * `docs/design/ESTANDAR_ISLAS_Y_ZONAS.md`:
 * - Continuous 20x36 triangulated island with per-face flat Low Poly colors,
 *   thick 0.42 m grass lip, craggy cliff strata & embedded cyan crystal seams
 * - PERCEPTRON Research Station (NW) with solar panels, satellite dish & comms tower
 * - Giant Ceiba Tree (N) with buttress roots & hanging lianas
 * - Crystal Cave Sanctuary (NE) with glowing matte cyan/blue resonance crystals
 * - Arched mossy stone bridge (E-S) over crystal stream, lily-pad pond & SE waterfall
 * - Tropical flora (palms, jungle trees, hibiscus, bird-of-paradise) & Return Portal
 */
export function buildSenderoCristalesZone(ctx: ZoneBuildContext): WorldZoneInstance {
  const root = new THREE.Group();
  root.name = 'zone:sendero_cristales';

  const { assetManager, scopeId, theme, quality } = ctx;
  const computeGroundHeight = computeBosqueGroundHeight;
  const rand = seededRandom(202619);

  // 1. Continuous 20x36 Triangulated Floating Island with Per-Face Flat Colors & Crystal Cliff
  const terrainGroup = new THREE.Group();
  terrainGroup.name = 'BosqueBrisaTerrain';

  const strataMaterials = theme.strataColors.map(
    (hex) =>
      new THREE.MeshStandardMaterial({
        color: hex,
        roughness: 0.92,
        metalness: 0.03,
        flatShading: true,
      })
  );

  // Craggy cliff strata (top layer openEnded so it never pokes through grass or stream bed)
  const strataLayers: readonly [number, number, number, number, number, boolean][] = [
    [20.7, 18.4, 2.2, -1.04, 0, true],
    [18.4, 14.2, 3.6, -3.9, 1, false],
    [14.2, 8.2, 4.8, -8.1, 2, false],
    [8.2, 1.8, 5.2, -13.0, 3, false],
  ];
  strataLayers.forEach(([rTop, rBot, h, yCenter, matIdx, openEnded]) => {
    const geo = new THREE.CylinderGeometry(rTop, rBot, h, 36, 2, openEnded);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const angle = Math.atan2(vz, vx);
      const wave = 1 + Math.sin(angle * 5) * 0.03 + Math.cos(angle * 3) * 0.022;
      const crag = 1 + Math.sin(angle * 11 + matIdx * 1.5 + vy * 0.5) * 0.026;
      pos.setXYZ(i, vx * wave * crag, vy, vz * wave * crag);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, strataMaterials[matIdx % strataMaterials.length]);
    mesh.position.y = yCenter;
    mesh.receiveShadow = true;
    terrainGroup.add(mesh);
  });

  // Triangulated meadow + thick 0.42 m overhanging grass lip
  const rings = 20;
  const segs = 36;
  const maxR = 21.0;
  const positions: number[] = [];
  const indices: number[] = [];

  const sampleRawTerrainY = (x: number, z: number): number => {
    let y = 0.42;
    const rises: readonly [number, number, number, number, number][] = [
      [-11.2, -7.5, 7.8, 6.8, 0.72],
      [0.0, -14.0, 7.5, 6.4, 0.85],
      [10.8, -7.8, 8.2, 7.2, 0.95],
    ];
    for (const [cx, cz, rx, rz, addH] of rises) {
      const d = Math.hypot((x - cx) / rx, (z - cz) / rz);
      if (d < 1.0) {
        const w = smoothstepRange(1.0, 0.0, d);
        y += addH * w * w;
      }
    }
    if (z > -4.5 && z < 19.5) {
      const sx = getBosqueStreamCenterX(z);
      const streamDist = Math.abs(x - sx);
      const halfWidth = z > 7.5 ? 2.65 : 2.1;
      if (streamDist < halfWidth) {
        y -= smoothstepRange(halfWidth, 0.55, streamDist) * 0.74;
      }
    }
    return y;
  };

  positions.push(0, sampleRawTerrainY(0, 0), 0);
  for (let r = 1; r <= rings; r += 1) {
    const radius = (r / rings) * maxR;
    for (let s = 0; s < segs; s += 1) {
      const angle = (s / segs) * Math.PI * 2;
      const edgeWave =
        r === rings ? 1 + Math.sin(angle * 5) * 0.03 + Math.cos(angle * 3) * 0.022 : 1;
      const x = Math.cos(angle) * radius * edgeWave;
      const z = Math.sin(angle) * radius * edgeWave;
      positions.push(x, sampleRawTerrainY(x, z), z);
    }
  }
  for (let s = 0; s < segs; s += 1) {
    indices.push(0, 1 + ((s + 1) % segs), 1 + s);
  }
  for (let r = 1; r < rings; r += 1) {
    const ringStart = 1 + (r - 1) * segs;
    const nextRingStart = 1 + r * segs;
    for (let s = 0; s < segs; s += 1) {
      const next = (s + 1) % segs;
      indices.push(ringStart + s, ringStart + next, nextRingStart + next);
      indices.push(ringStart + s, nextRingStart + next, nextRingStart + s);
    }
  }

  // Thick 0.42 m overhanging grass lip around the perimeter
  const outerStart = 1 + (rings - 1) * segs;
  const skirtStart = positions.length / 3;
  for (let s = 0; s < segs; s += 1) {
    const oIdx = (outerStart + s) * 3;
    const drop = 0.42 + (s % 2 === 0 ? 0.1 : -0.06);
    positions.push(
      positions[oIdx] * 0.992,
      positions[oIdx + 1] - drop,
      positions[oIdx + 2] * 0.992
    );
  }
  for (let s = 0; s < segs; s += 1) {
    const next = (s + 1) % segs;
    indices.push(outerStart + s, outerStart + next, skirtStart + next);
    indices.push(outerStart + s, skirtStart + next, skirtStart + s);
  }

  const rawTerrainGeo = new THREE.BufferGeometry();
  rawTerrainGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  rawTerrainGeo.setIndex(indices);
  const terrainGeo = rawTerrainGeo.toNonIndexed();
  rawTerrainGeo.dispose();

  const posAttr = terrainGeo.getAttribute('position');
  const faceColors = new Float32Array(posAttr.count * 3);
  const cGrassA = new THREE.Color('#6db446');
  const cGrassB = new THREE.Color('#86c452');
  const cGrassDeep = new THREE.Color('#52943b');
  const cPathA = new THREE.Color('#e0c48e');
  const cPathB = new THREE.Color('#d4b67f');
  const cBank = new THREE.Color('#8f826a');
  const cBed = new THREE.Color('#4a777d');
  const tmpCol = new THREE.Color();

  for (let i = 0; i < posAttr.count; i += 3) {
    const cx = (posAttr.getX(i) + posAttr.getX(i + 1) + posAttr.getX(i + 2)) / 3;
    const cy = (posAttr.getY(i) + posAttr.getY(i + 1) + posAttr.getY(i + 2)) / 3;
    const cz = (posAttr.getZ(i) + posAttr.getZ(i + 1) + posAttr.getZ(i + 2)) / 3;
    const hash = Math.abs(Math.sin(cx * 12.9898 + cz * 78.233) * 43758.5453) % 1;
    const streamDist =
      cz > -4.5 && cz < 19.5 ? Math.abs(cx - getBosqueStreamCenterX(cz)) : 99;

    if (streamDist < 1.35) {
      tmpCol.copy(cBed);
    } else if (streamDist < 2.2) {
      tmpCol.copy(cBank);
    } else if (isOnBosquePath(cx, cz)) {
      tmpCol.copy(hash > 0.5 ? cPathA : cPathB);
    } else {
      tmpCol.copy(hash < 0.36 ? cGrassA : hash < 0.72 ? cGrassB : cGrassDeep);
      if (cy > 0.75) tmpCol.lerp(cGrassDeep, 0.45);
    }
    for (let k = 0; k < 3; k += 1) {
      const idx = (i + k) * 3;
      faceColors[idx] = tmpCol.r;
      faceColors[idx + 1] = tmpCol.g;
      faceColors[idx + 2] = tmpCol.b;
    }
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(faceColors, 3));
  terrainGeo.computeVertexNormals();

  const groundMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });
  const groundMesh = new THREE.Mesh(terrainGeo, groundMat);
  groundMesh.name = 'BosqueTriangulatedGround';
  groundMesh.receiveShadow = true;
  terrainGroup.add(groundMesh);

  // Continuous crystal stream + lily-pad pond + SE waterfall ribbon
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#46b5d4',
    roughness: 0.75,
    metalness: 0.08,
    flatShading: true,
    side: THREE.DoubleSide,
  });
  const streamPts: [number, number, number, number][] = [];
  for (let i = 0; i <= 14; i += 1) {
    const z = -3.8 + (i / 14) * 21.8; // -3.8 -> +18.0
    const x = getBosqueStreamCenterX(z);
    const halfW = z > 8.5 ? 2.15 : 1.35;
    streamPts.push([x, 0.24, z, halfW]);
  }
  // Waterfall cascading off the SE cliff edge
  const endX = getBosqueStreamCenterX(18.0);
  streamPts.push([endX + 0.15, -0.25, 18.6, 1.55]);
  streamPts.push([endX + 0.25, -1.6, 18.9, 1.5]);
  streamPts.push([endX + 0.3, -9.2, 19.0, 1.45]);

  const wPos: number[] = [];
  const wIdx: number[] = [];
  for (let i = 0; i < streamPts.length; i += 1) {
    const [px, py, pz, hw] = streamPts[i];
    wPos.push(px - hw, py, pz);
    wPos.push(px + hw, py, pz);
    if (i > 0) {
      const a = (i - 1) * 2;
      wIdx.push(a, a + 2, a + 1);
      wIdx.push(a + 1, a + 2, a + 3);
    }
  }
  const rawWaterGeo = new THREE.BufferGeometry();
  rawWaterGeo.setAttribute('position', new THREE.Float32BufferAttribute(wPos, 3));
  rawWaterGeo.setIndex(wIdx);
  const waterGeo = rawWaterGeo.toNonIndexed();
  rawWaterGeo.dispose();
  waterGeo.computeVertexNormals();
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.name = 'BosqueStreamRibbon';
  terrainGroup.add(waterMesh);

  assetManager.trackInScope(scopeId, terrainGroup);
  root.add(terrainGroup);

  // 2. Batched Landmarks: PERCEPTRON Station, Giant Ceiba, Crystal Cave, Arched Stone Bridge & Signpost
  const propsGroup = new THREE.Group();
  propsGroup.name = 'SenderoE18WayfindingProps';

  const concreteMat = new THREE.MeshStandardMaterial({
    color: '#d8d5cc',
    roughness: 0.9,
    metalness: 0.04,
    flatShading: true,
  });
  const rockMat = new THREE.MeshStandardMaterial({
    color: '#7f848d',
    roughness: 0.91,
    metalness: 0.04,
    flatShading: true,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: '#34414f',
    roughness: 0.8,
    metalness: 0.12,
    flatShading: true,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    color: '#6e472c',
    roughness: 0.88,
    metalness: 0.03,
    flatShading: true,
  });
  const foliageMat = new THREE.MeshStandardMaterial({
    color: '#5ca342',
    roughness: 0.86,
    metalness: 0.02,
    flatShading: true,
  });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: '#46c6e0',
    roughness: 0.76,
    metalness: 0.09,
    flatShading: true,
  });
  const yellowAccentMat = new THREE.MeshStandardMaterial({
    color: '#e5b83b',
    roughness: 0.82,
    metalness: 0.08,
    flatShading: true,
  });
  const solarMat = new THREE.MeshStandardMaterial({
    color: '#2c5b8c',
    roughness: 0.78,
    metalness: 0.1,
    flatShading: true,
  });

  const concreteGeos: THREE.BufferGeometry[] = [];
  const rockGeos: THREE.BufferGeometry[] = [];
  const metalGeos: THREE.BufferGeometry[] = [];
  const timberGeos: THREE.BufferGeometry[] = [];
  const foliageGeos: THREE.BufferGeometry[] = [];
  const crystalGeos: THREE.BufferGeometry[] = [];
  const yellowGeos: THREE.BufferGeometry[] = [];
  const solarGeos: THREE.BufferGeometry[] = [];

  const push = (
    bucket: THREE.BufferGeometry[],
    geo: THREE.BufferGeometry,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0
  ) => {
    if (rx !== 0) geo.rotateX(rx);
    if (rz !== 0) geo.rotateZ(rz);
    if (ry !== 0) geo.rotateY(ry);
    geo.translate(x, y, z);
    bucket.push(geo);
  };

  // --- 2a. PERCEPTRON Research Station (NW: -11.0, -7.2) ---
  const stX = -11.0;
  const stZ = -7.2;
  const stY = computeGroundHeight(stX, stZ) - 0.1;
  const stYaw = 0.56;
  const cosS = Math.cos(stYaw);
  const sinS = Math.sin(stYaw);
  const pushSt = (
    bucket: THREE.BufferGeometry[],
    geo: THREE.BufferGeometry,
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
    geo.rotateY(stYaw);
    geo.translate(stX + lx * cosS + lz * sinS, stY + ly, stZ - lx * sinS + lz * cosS);
    bucket.push(geo);
  };

  // Main beveled concrete bunker + left wing + entry portal frame
  pushSt(concreteGeos, createBeveledBoxGeometry(5.6, 2.7, 3.6, 0.14), 0, 1.35, 0);
  pushSt(concreteGeos, createBeveledBoxGeometry(2.6, 1.85, 2.8, 0.12), -3.5, 0.92, 0.35);
  pushSt(concreteGeos, createBeveledBoxGeometry(2.4, 2.35, 0.65, 0.1), 0.2, 1.2, 1.92);
  // Recessed blue-lit tech interior bay + console desk
  pushSt(solarGeos, new THREE.BoxGeometry(1.72, 1.85, 0.2), 0.2, 1.0, 1.72);
  pushSt(metalGeos, new THREE.BoxGeometry(1.3, 0.72, 0.45), 0.2, 0.42, 1.85);
  // PERCEPTRON triangle emblem above entrance
  pushSt(
    metalGeos,
    new THREE.ConeGeometry(0.42, 0.65, 3),
    0.2,
    2.58,
    2.15,
    0,
    Math.PI / 6
  );
  // Tilted roof solar panels
  for (const sx of [-0.6, 0.85, 2.15]) {
    pushSt(solarGeos, new THREE.BoxGeometry(1.15, 0.12, 1.55), sx, 3.05, -0.35, 0.42);
    pushSt(metalGeos, new THREE.BoxGeometry(1.22, 0.08, 1.62), sx, 2.98, -0.35, 0.42);
  }
  // Satellite dish on truss tower
  pushSt(metalGeos, new THREE.CylinderGeometry(0.18, 0.48, 1.7, 4), -2.2, 3.35, -0.5);
  pushSt(concreteGeos, new THREE.ConeGeometry(1.05, 0.48, 8), -2.2, 4.35, -0.25, 0.85);
  pushSt(
    yellowGeos,
    new THREE.CylinderGeometry(0.06, 0.06, 0.55, 5),
    -2.2,
    4.45,
    0.05,
    0.85
  );
  // Comms mast with amber beacon tip
  pushSt(metalGeos, new THREE.CylinderGeometry(0.06, 0.1, 3.1, 6), -0.95, 4.15, -0.8);
  pushSt(yellowGeos, new THREE.OctahedronGeometry(0.16, 0), -0.95, 5.75, -0.8);
  // Yellow safety railings & field crates + hanging vines
  pushSt(yellowGeos, new THREE.BoxGeometry(2.3, 0.09, 0.09), -3.5, 2.22, 1.65);
  pushSt(yellowGeos, createBeveledBoxGeometry(0.62, 0.48, 0.56, 0.05), 2.35, 0.26, 2.15);
  pushSt(yellowGeos, createBeveledBoxGeometry(0.54, 0.44, 0.5, 0.05), -1.55, 0.24, 2.25);
  pushSt(foliageGeos, new THREE.DodecahedronGeometry(0.65, 0), -1.6, 2.72, 1.45);
  pushSt(foliageGeos, new THREE.DodecahedronGeometry(0.55, 0), 1.95, 2.68, 1.5);
  pushSt(foliageGeos, new THREE.BoxGeometry(0.16, 1.45, 0.16), -1.55, 1.95, 1.78);

  // --- 2b. Giant Ceiba Tree (N: 0.0, -14.2) with 5 Buttress Roots & Broad Canopy ---
  const ceibaY = computeGroundHeight(0.0, -14.2) - 0.12;
  push(
    timberGeos,
    new THREE.CylinderGeometry(0.95, 1.55, 5.6, 8),
    0,
    ceibaY + 2.8,
    -14.2
  );
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const rx = Math.cos(a) * 1.65;
    const rz = -14.2 + Math.sin(a) * 1.65;
    push(
      timberGeos,
      new THREE.BoxGeometry(0.45, 2.4, 1.8),
      rx,
      ceibaY + 0.85,
      rz,
      0.35,
      -a + Math.PI * 0.5
    );
  }
  // Wide spreading branches + multi-lobe giant canopy
  const ceibaLobes: readonly [number, number, number, number][] = [
    [0, 6.2, -14.2, 3.1],
    [-2.4, 5.5, -13.4, 2.2],
    [2.5, 5.6, -13.6, 2.3],
    [0.2, 5.4, -16.2, 2.1],
    [0.0, 7.2, -14.2, 2.0],
  ];
  for (const [lx, ly, lz, lr] of ceibaLobes) {
    const g = new THREE.IcosahedronGeometry(lr, 0);
    g.scale(1.2, 0.58, 1.2);
    push(foliageGeos, g, lx, ceibaY + ly, lz);
  }
  // Hanging lianas from the Ceiba canopy
  for (const [vx, vz] of [
    [-2.6, -12.8],
    [2.4, -12.6],
    [-1.2, -12.2],
  ]) {
    push(foliageGeos, new THREE.BoxGeometry(0.1, 2.2, 0.1), vx, ceibaY + 3.9, vz);
  }

  // --- 2c. Crystal Cave Sanctuary (NE: +10.4, -7.4) ---
  const caveX = 10.4;
  const caveZ = -7.4;
  const caveY = computeGroundHeight(caveX, caveZ) - 0.15;
  // Sculpted monumental cavern arch rocks
  const caveRocks: readonly [number, number, number, number, number, number][] = [
    [-3.1, 1.6, 0.4, 2.1, 2.4, 2.0],
    [3.1, 1.6, 0.4, 2.1, 2.4, 2.0],
    [-2.2, 3.5, -0.2, 2.2, 1.9, 2.1],
    [2.2, 3.5, -0.2, 2.2, 1.9, 2.1],
    [0.0, 4.3, -0.5, 2.8, 1.7, 2.3],
    [0.0, 2.2, -2.6, 3.6, 3.0, 1.8], // Back cavern wall
  ];
  for (const [rx, ry, rz, sx, sy, sz] of caveRocks) {
    const g = new THREE.DodecahedronGeometry(1.0, 0);
    g.scale(sx, sy, sz);
    push(rockGeos, g, caveX + rx, caveY + ry, caveZ + rz, 0.15, rx * 0.4);
  }
  // Glowing matte cyan/blue resonance crystal clusters inside & flanking the cave
  const crystalSpots: readonly [number, number, number, number, number][] = [
    [0.0, 0.9, -1.2, 1.35, 0.08],
    [-1.1, 0.7, -0.8, 1.05, -0.28],
    [1.15, 0.75, -0.9, 1.1, 0.25],
    [-2.4, 0.55, 1.75, 0.85, -0.35],
    [2.35, 0.55, 1.65, 0.9, 0.32],
    [0.45, 0.5, -1.5, 0.75, 0.18],
  ];
  for (const [cx, cy, cz, sc, tilt] of crystalSpots) {
    push(
      crystalGeos,
      new THREE.ConeGeometry(0.28 * sc, 1.45 * sc, 5),
      caveX + cx,
      caveY + cy,
      caveZ + cz,
      0.12,
      cx,
      tilt
    );
    push(
      crystalGeos,
      new THREE.ConeGeometry(0.2 * sc, 0.95 * sc, 5),
      caveX + cx + 0.24 * sc,
      caveY + cy - 0.18 * sc,
      caveZ + cz + 0.18,
      -0.15,
      cz,
      tilt - 0.32
    );
  }
  // Embedded cyan crystal seams in the island cliff underside (matching the reference!)
  for (const [cx, cy, cz] of [
    [-11.8, -3.2, 15.2],
    [-4.2, -5.8, 16.4],
    [4.6, -4.4, 16.2],
  ]) {
    push(crystalGeos, new THREE.OctahedronGeometry(0.95, 0), cx, cy, cz, 0.3, 0.5, 0.2);
  }
  // Floating rock shards orbiting the island underside
  for (const [fx, fy, fz, fr] of [
    [-16.2, -5.5, 12.4, 0.85],
    [-8.5, -8.2, 17.8, 0.72],
    [14.8, -6.2, 13.6, 0.8],
  ]) {
    push(rockGeos, new THREE.DodecahedronGeometry(fr, 0), fx, fy, fz, 0.4, 0.8);
  }

  // --- 2d. Arched Mossy Stone Bridge (+6.1, +6.0) over the Crystal Stream ---
  const brZ = 6.0;
  for (let i = 0; i < 11; i += 1) {
    const bx = 3.6 + (i / 10) * 5.0;
    const by = computeGroundHeight(bx, brZ);
    push(rockGeos, createBeveledBoxGeometry(0.52, 0.24, 2.75, 0.05), bx, by - 0.12, brZ);
  }
  for (const sz of [-1.28, 1.28]) {
    for (const px of [3.7, 6.1, 8.5]) {
      const py = computeGroundHeight(px, brZ + sz);
      push(
        rockGeos,
        createBeveledBoxGeometry(0.42, 0.95, 0.42, 0.05),
        px,
        py + 0.42,
        brZ + sz
      );
    }
    const yL = computeGroundHeight(3.7, brZ + sz);
    const yM = computeGroundHeight(6.1, brZ + sz);
    const yR = computeGroundHeight(8.5, brZ + sz);
    push(
      rockGeos,
      createBeveledBoxGeometry(2.45, 0.34, 0.26, 0.04),
      4.9,
      (yL + yM) * 0.5 + 0.42,
      brZ + sz,
      0,
      0,
      Math.atan2(yM - yL, 2.4)
    );
    push(
      rockGeos,
      createBeveledBoxGeometry(2.45, 0.34, 0.26, 0.04),
      7.3,
      (yM + yR) * 0.5 + 0.42,
      brZ + sz,
      0,
      0,
      Math.atan2(yR - yM, 2.4)
    );
  }
  // Lily pads in the pond south of the bridge
  for (const [lx, lz] of [
    [7.2, 11.4],
    [8.4, 12.6],
    [7.6, 13.8],
  ]) {
    push(foliageGeos, new THREE.CylinderGeometry(0.46, 0.46, 0.05, 7), lx, 0.27, lz);
  }

  // --- 2e. Wooden PERCEPTRON Signpost (-3.2, +2.0) & Tropical Palms ---
  const sgY = computeGroundHeight(-3.2, 2.0);
  push(timberGeos, new THREE.BoxGeometry(0.18, 1.85, 0.18), -3.2, sgY + 0.9, 2.0);
  push(
    yellowGeos,
    createBeveledBoxGeometry(0.68, 0.56, 0.14, 0.04),
    -3.2,
    sgY + 1.65,
    2.0,
    0,
    0.3
  );
  push(
    timberGeos,
    new THREE.BoxGeometry(0.75, 0.24, 0.08),
    -2.85,
    sgY + 1.12,
    2.0,
    0,
    0.3
  );

  // Tropical palm trees framing the island perimeter
  const palmSpots: readonly [number, number, number, number][] = [
    [-16.4, 2.2, 1.05, 0.4],
    [-14.8, -1.8, 0.92, -0.6],
    [15.4, 3.8, 1.08, -2.4],
    [13.6, -12.2, 0.95, 2.1],
    [-6.8, -14.8, 0.96, 1.2],
  ];
  for (const [px, pz, ps, pyaw] of palmSpots) {
    appendLowPolyPalmTree(
      timberGeos,
      foliageGeos,
      px,
      computeGroundHeight(px, pz) - 0.08,
      pz,
      ps,
      pyaw
    );
  }

  const addBatched = (
    geos: THREE.BufferGeometry[],
    mat: THREE.Material,
    name: string,
    cast = true
  ) => {
    if (geos.length === 0) return;
    const m = new THREE.Mesh(mergeStaticGeometries(geos), mat);
    m.name = name;
    m.castShadow = cast;
    m.receiveShadow = true;
    propsGroup.add(m);
  };
  addBatched(concreteGeos, concreteMat, 'BosqueStationConcrete');
  addBatched(rockGeos, rockMat, 'BosqueCaveAndBridgeRock');
  addBatched(metalGeos, darkMetalMat, 'BosqueStationMetal');
  addBatched(timberGeos, timberMat, 'BosqueTimberAndCeiba');
  addBatched(foliageGeos, foliageMat, 'BosqueFoliageAndVines');
  addBatched(crystalGeos, crystalMat, 'BosqueResonanceCrystals', false);
  addBatched(yellowGeos, yellowAccentMat, 'BosqueYellowAccents', false);
  addBatched(solarGeos, solarMat, 'BosqueSolarPanels', false);

  // 6 Instanced stone trail cairns (preserves E18 SenderoTrailCairnInstances invariant)
  const cairnCoords: readonly [number, number][] = [
    [-6.6, 9.8],
    [-1.4, 5.4],
    [-6.4, -0.8],
    [-2.4, -6.6],
    [4.4, -4.8],
    [10.2, 2.2],
  ];
  const cairnInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.22, 0.38, 0.68, 6),
    rockMat,
    cairnCoords.length
  );
  cairnInst.name = 'SenderoTrailCairnInstances';
  cairnInst.castShadow = true;
  const dummy = new THREE.Object3D();
  cairnCoords.forEach(([cx, cz], i) => {
    const cy = computeGroundHeight(cx, cz);
    dummy.position.set(cx, cy + 0.28, cz);
    dummy.rotation.set(0, i * 0.9, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    cairnInst.setMatrixAt(i, dummy.matrix);
  });
  cairnInst.instanceMatrix.needsUpdate = true;
  propsGroup.add(cairnInst);

  assetManager.trackInScope(scopeId, propsGroup);
  root.add(propsGroup);

  // 3. Instanced Jungle Trees, Mossy Boulders, Grass Tufts & Tropical Wildflowers
  const treeCoords: readonly [number, number, number][] = [
    [-16.8, -5.2, 1.25],
    [-14.6, -12.4, 1.3],
    [-9.2, -14.8, 1.2],
    [6.8, -14.6, 1.28],
    [15.4, -10.4, 1.22],
    [16.8, -2.4, 1.18],
    [14.8, 9.4, 1.15],
    [-15.2, 8.6, 1.2],
    [-11.2, 13.4, 1.12],
  ];
  const maxTrees = treeCoords.length;
  const treeTrunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.2, 0.38, 2.2, 6),
    timberMat,
    maxTrees
  );
  const treeCanopies = new THREE.InstancedMesh(
    buildJungleCanopyGeo(),
    foliageMat,
    maxTrees
  );
  treeTrunks.castShadow = true;
  treeCanopies.castShadow = true;
  for (let i = 0; i < maxTrees; i += 1) {
    const [tx, tz, s] = treeCoords[i];
    const gy = computeGroundHeight(tx, tz);
    const ry = rand() * Math.PI * 2;
    dummy.position.set(tx, gy + 0.92 * s, tz);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    treeTrunks.setMatrixAt(i, dummy.matrix);
    dummy.position.set(tx, gy + 2.45 * s, tz);
    dummy.updateMatrix();
    treeCanopies.setMatrixAt(i, dummy.matrix);
  }
  treeTrunks.instanceMatrix.needsUpdate = true;
  treeCanopies.instanceMatrix.needsUpdate = true;

  // Instanced mossy boulders
  const rockCoords: readonly [number, number, number][] = [
    [-13.4, 5.2, 0.95],
    [-8.8, 7.6, 0.78],
    [-0.4, 0.6, 0.85],
    [2.8, 10.6, 0.9],
    [11.4, 11.2, 0.92],
    [12.6, 1.4, 0.82],
    [-4.8, -10.8, 0.88],
    [5.6, -9.8, 0.84],
  ];
  const boulders = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.76, 0),
    rockMat,
    rockCoords.length
  );
  boulders.castShadow = true;
  boulders.receiveShadow = true;
  rockCoords.forEach(([rx, rz, s], i) => {
    const gy = computeGroundHeight(rx, rz);
    dummy.position.set(rx, gy + 0.16 * s, rz);
    dummy.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.3);
    dummy.scale.set(s * 1.25, s * 0.72, s);
    dummy.updateMatrix();
    boulders.setMatrixAt(i, dummy.matrix);
  });
  boulders.instanceMatrix.needsUpdate = true;

  // Instanced grass tufts (filtered outside paths & stream)
  const bladeA = new THREE.ConeGeometry(0.09, 0.42, 4);
  bladeA.rotateZ(0.24);
  bladeA.translate(-0.08, 0.2, 0.04);
  const bladeB = new THREE.ConeGeometry(0.08, 0.36, 4);
  bladeB.rotateZ(-0.26);
  bladeB.translate(0.09, 0.17, -0.04);
  const grassTufts = new THREE.InstancedMesh(
    mergeStaticGeometries([bladeA, bladeB]),
    foliageMat,
    100
  );
  let placedTufts = 0;
  for (let attempt = 0; attempt < 320 && placedTufts < 100; attempt += 1) {
    const a = rand() * Math.PI * 2;
    const r = 2.0 + Math.sqrt(rand()) * 16.5;
    const gx = Math.cos(a) * r;
    const gz = Math.sin(a) * r;
    if (
      isOnBosquePath(gx, gz) ||
      (gz > -4.5 && Math.abs(gx - getBosqueStreamCenterX(gz)) < 2.6)
    )
      continue;
    const gy = computeGroundHeight(gx, gz);
    const s = 0.75 + rand() * 0.65;
    dummy.position.set(gx, gy - 0.04, gz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    grassTufts.setMatrixAt(placedTufts, dummy.matrix);
    placedTufts += 1;
  }
  grassTufts.count = placedTufts;
  grassTufts.instanceMatrix.needsUpdate = true;

  // Instanced tropical flowers (red hibiscus, orange bird-of-paradise, purple & yellow blooms)
  const petalMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.85,
    metalness: 0.02,
    flatShading: true,
  });
  const tropicalFlowers = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.18, 0),
    petalMat,
    65
  );
  const flowerColors = ['#e84a4a', '#f28c28', '#9b6ae0', '#f5cf47'] as const;
  const tint = new THREE.Color();
  let placedFlowers = 0;
  for (let attempt = 0; attempt < 240 && placedFlowers < 65; attempt += 1) {
    const a = rand() * Math.PI * 2;
    const r = 2.5 + Math.sqrt(rand()) * 16.2;
    const fx = Math.cos(a) * r;
    const fz = Math.sin(a) * r;
    if (
      isOnBosquePath(fx, fz) ||
      (fz > -4.5 && Math.abs(fx - getBosqueStreamCenterX(fz)) < 2.5)
    )
      continue;
    const fy = computeGroundHeight(fx, fz);
    const s = 0.7 + rand() * 0.6;
    dummy.position.set(fx, fy + 0.14 * s, fz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s * 1.15, s * 0.85, s * 1.15);
    dummy.updateMatrix();
    tropicalFlowers.setMatrixAt(placedFlowers, dummy.matrix);
    tint.set(flowerColors[placedFlowers % flowerColors.length]);
    tropicalFlowers.setColorAt(placedFlowers, tint);
    placedFlowers += 1;
  }
  tropicalFlowers.count = placedFlowers;
  tropicalFlowers.instanceMatrix.needsUpdate = true;
  if (tropicalFlowers.instanceColor) tropicalFlowers.instanceColor.needsUpdate = true;

  // 4. Gently Floating Resonance Crystal Shards near the Crystal Cave
  const floatingShards: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i += 1) {
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), crystalMat);
    shard.position.set(caveX - 1.4 + i * 1.4, caveY + 2.4 + (i % 2) * 0.35, caveZ + 0.6);
    assetManager.trackInScope(scopeId, shard);
    root.add(shard);
    floatingShards.push(shard);
  }

  // 5. Themed Return Portal back to Aldea Brisa at SW trailhead (-5.0, +13.2)
  const villageReturnPortal = buildThemedPortal({
    id: 'sendero_to_aldea',
    theme: 'village_breeze',
    x: -5.0,
    y: computeGroundHeight(-5.0, 13.2) - 0.04,
    z: 13.2,
    rotY: Math.PI - 0.28,
    scale: 0.96,
    groundHeightAt: computeGroundHeight,
  });
  assetManager.trackInScope(scopeId, villageReturnPortal.group);
  root.add(villageReturnPortal.group);

  // 6. High-altitude clouds
  const skyClouds = buildHighAltitudeClouds(theme, 7721);
  assetManager.trackInScope(scopeId, skyClouds.group);
  root.add(skyClouds.group);

  assetManager.trackInScope(scopeId, treeTrunks);
  assetManager.trackInScope(scopeId, treeCanopies);
  assetManager.trackInScope(scopeId, boulders);
  assetManager.trackInScope(scopeId, grassTufts);
  assetManager.trackInScope(scopeId, tropicalFlowers);
  root.add(treeTrunks, treeCanopies, boulders, grassTufts, tropicalFlowers);

  const applyCounts = (q: RenderQualityPreset) => {
    const cfg = QUALITY_PRESETS[q];
    treeTrunks.count = Math.min(maxTrees, cfg.treeInstances);
    treeCanopies.count = Math.min(maxTrees, cfg.treeInstances);
    boulders.count = Math.min(rockCoords.length, cfg.rockInstances);
    treeTrunks.computeBoundingSphere();
    treeCanopies.computeBoundingSphere();
    boulders.computeBoundingSphere();
  };
  applyCounts(quality);

  return {
    zoneId: 'sendero_cristales',
    root,
    groundHeightAt: computeGroundHeight,
    update(dt: number, elapsed: number, reducedMotion: boolean): void {
      if (reducedMotion) return;
      villageReturnPortal.update(elapsed, reducedMotion);
      floatingShards.forEach((shard, idx) => {
        shard.rotation.y = elapsed * (0.85 + idx * 0.18);
        shard.position.y = caveY + 2.35 + Math.sin(elapsed * 1.8 + idx * 1.3) * 0.16;
      });
      skyClouds.update(dt, elapsed, reducedMotion);
    },
    applyPalette(nextTheme: DioramaPaletteTheme): void {
      waterMat.color.set(nextTheme.waterColor);
      strataMaterials.forEach((mat, idx) => {
        mat.color.set(nextTheme.strataColors[idx % nextTheme.strataColors.length]);
      });
      skyClouds.applyPalette(nextTheme);
    },
    applyQuality(nextQuality: RenderQualityPreset): void {
      applyCounts(nextQuality);
    },
    getInstanceCount(): number {
      return (
        treeTrunks.count +
        treeCanopies.count +
        boulders.count +
        cairnInst.count +
        grassTufts.count +
        tropicalFlowers.count
      );
    },
    dispose(): void {
      // Scoped resources disposed cleanly by WorldSceneManager
    },
  };
}
