import * as THREE from 'three';
import { QUALITY_PRESETS, type RenderQualityPreset } from '../../core/engineBenchmark';
import {
  appendLowPolyPalmTree,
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

function getBosqueStreamCenterX(z: number): number {
  return 6.4 + Math.sin(z * 0.16) * 1.45 + Math.max(0, z - 6.0) * 0.28;
}

const BOSQUE_PATHS: readonly [number, number, number, number, number][] = [
  [-5.0, 12.6, -3.2, 2.5, 1.3],
  [-3.2, 2.5, -8.2, -3.8, 1.25],
  [-3.2, 2.5, 0.2, -9.2, 1.2],
  [-8.2, -3.8, 0.2, -9.2, 1.1],
  [0.2, -9.2, 7.2, -5.2, 1.15],
  [-3.2, 2.5, 3.2, 6.0, 1.25],
  [8.8, 6.0, 9.6, -3.2, 1.2],
];

function isOnBosquePath(x: number, z: number): boolean {
  if (Math.hypot(x - -3.2, z - 2.5) <= 2.2) return true;
  if (Math.hypot(x - -5.0, z - 12.4) <= 2.1) return true;
  if (Math.hypot(x - 8.8, z - -4.4) <= 2.5) return true;
  for (const [x1, z1, x2, z2, halfW] of BOSQUE_PATHS) {
    if (distToSegment2D(x, z, x1, z1, x2, z2) <= halfW) return true;
  }
  return false;
}

/**
 * Shared pure height function for Bosque de Aldea Brisa (`sendero_cristales`):
 * pronounced multi-level jungle topography (NW station terrace, N-NE Ceiba & Crystal Cave ridge,
 * rolling east/west knolls, meadow micro-relief, carved stream bed & arched stone bridge).
 */
export function computeBosqueGroundHeight(x: number, z: number): number {
  const baseTopY = 0.42;

  // Walkable arched stone bridge spanning the stream at x in [3.4, 8.8], z in [4.5, 7.5]
  if (x >= 3.4 && x <= 8.8 && z >= 4.5 && z <= 7.5) {
    const t = Math.max(-0.5, Math.min(0.5, (x - 6.1) / 5.0));
    return Number((baseTopY + 0.34 + Math.cos(t * Math.PI) * 0.58).toFixed(3));
  }

  let y = baseTopY;

  // Rich multi-level forest hills & terraces
  const rises: readonly [number, number, number, number, number][] = [
    [-11.2, -7.5, 8.4, 7.4, 1.55], // NW PERCEPTRON Station elevated terrace
    [0.0, -14.2, 8.2, 7.0, 1.65], // N Giant Ceiba hill
    [10.8, -7.8, 8.8, 7.6, 1.75], // NE Crystal Cave ridge
    [-14.2, 6.4, 6.8, 6.2, 0.88], // SW jungle knoll
    [14.6, 4.2, 6.4, 6.0, 0.82], // East mossy hill
    [-0.8, -1.8, 5.2, 4.6, 0.42], // Central grassy mound
  ];
  for (const [cx, cz, rx, rz, addH] of rises) {
    const d = Math.hypot((x - cx) / rx, (z - cz) / rz);
    if (d < 1.0) {
      const w = smoothstepRange(1.0, 0.0, d);
      y += addH * w * w;
    }
  }

  // Carved stream bed NE -> SE
  let streamFactor = 0;
  if (z > -4.5 && z < 19.5) {
    const sx = getBosqueStreamCenterX(z);
    const streamDist = Math.abs(x - sx);
    const halfWidth = z > 7.5 ? 2.75 : 2.15;
    if (streamDist < halfWidth) {
      streamFactor = smoothstepRange(halfWidth, 0.55, streamDist);
      y -= streamFactor * 0.85;
    }
  }

  // Natural rolling jungle micro-relief outside stream
  if (streamFactor < 0.05) {
    y += Math.sin(x * 0.27 + 0.4) * Math.cos(z * 0.24 - 0.3) * 0.22;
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

function buildLayeredPineCanopyGeo(): THREE.BufferGeometry {
  const bot = new THREE.ConeGeometry(1.12, 1.55, 6);
  bot.translate(0, -0.1, 0);
  const mid = new THREE.ConeGeometry(0.88, 1.35, 6);
  mid.translate(0, 0.72, 0);
  const top = new THREE.ConeGeometry(0.58, 1.05, 6);
  top.translate(0, 1.48, 0);
  return mergeStaticGeometries([bot, mid, top]);
}

function createBosqueWaterMaterial(theme: DioramaPaletteTheme): {
  readonly material: THREE.ShaderMaterial;
  readonly uniforms: {
    readonly uTime: { value: number };
    readonly uShallowColor: { value: THREE.Color };
    readonly uDeepColor: { value: THREE.Color };
    readonly uFoamColor: { value: THREE.Color };
    readonly uSunColor: { value: THREE.Color };
  };
} {
  const uniforms = {
    uTime: { value: 0 },
    uShallowColor: { value: new THREE.Color('#58d0e4') },
    uDeepColor: { value: new THREE.Color(theme.waterColor) },
    uFoamColor: { value: new THREE.Color('#ebf8fc') },
    uSunColor: { value: new THREE.Color(theme.sunColor) },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute float aBankEdge;
      attribute vec2 aFlowUv;
      attribute float aCascade;
      varying float vBankEdge;
      varying vec2 vFlowUv;
      varying float vCascade;
      void main() {
        vec3 pos = position;
        float shore = smoothstep(0.0, 0.35, aBankEdge);
        float wave = sin(aFlowUv.x * 2.4 - uTime * 2.6 + aFlowUv.y * 5.0) * 0.024 * shore * (1.0 - aCascade * 0.6);
        pos.y += wave;
        vBankEdge = aBankEdge;
        vFlowUv = aFlowUv;
        vCascade = aCascade;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      uniform vec3 uFoamColor;
      uniform vec3 uSunColor;
      varying float vBankEdge;
      varying vec2 vFlowUv;
      varying float vCascade;
      void main() {
        float flowT = uTime * (1.25 + vCascade * 1.4);
        float c1 = sin(vFlowUv.x * 3.2 - flowT + sin(vFlowUv.y * 4.5 + uTime * 0.8));
        float c2 = cos(vFlowUv.x * 4.8 - flowT * 1.3 - vFlowUv.y * 6.0);
        float caustic = smoothstep(0.45, 0.95, (c1 * 0.5 + c2 * 0.5) * 0.5 + 0.5);
        float shoreFoam = (1.0 - smoothstep(0.0, 0.24, vBankEdge)) * 0.72;
        float cascadeFoam = vCascade * (0.48 + 0.32 * sin(vFlowUv.x * 6.0 - uTime * 5.2));
        vec3 baseCol = mix(uShallowColor, uDeepColor, smoothstep(0.05, 0.85, vBankEdge));
        baseCol = mix(baseCol, uSunColor, caustic * 0.22);
        baseCol = mix(baseCol, uFoamColor, clamp(shoreFoam + cascadeFoam + caustic * 0.16, 0.0, 0.9));
        float alpha = mix(0.68, 0.88, smoothstep(0.0, 0.4, vBankEdge)) + vCascade * 0.12;
        gl_FragColor = vec4(baseCol, clamp(alpha, 0.65, 0.94));
      }
    `,
  });
  return { material, uniforms };
}

/**
 * Zone 3: Bosque de Aldea Brisa (`sendero_cristales`) built strictly to
 * `docs/design/ESTANDAR_ISLAS_Y_ZONAS.md`:
 * - Multi-level jungle relief + continuous 20x36 triangulated per-face ground + crystal cliff
 * - Dense forest (26 varied trees + 7 palms + 5 fallen mossy logs + 42 flower bushes + reeds + flagstones)
 * - Fixed & detailed PERCEPTRON Research Station, Giant Ceiba, Crystal Cave & Arched Stone Bridge
 * - Translucent animated water shader + SE waterfall mist + Scenic Cloud-Sea & Mountain Horizon
 */
export function buildSenderoCristalesZone(ctx: ZoneBuildContext): WorldZoneInstance {
  const root = new THREE.Group();
  root.name = 'zone:sendero_cristales';

  const { assetManager, scopeId, theme, quality } = ctx;
  const computeGroundHeight = computeBosqueGroundHeight;
  const rand = seededRandom(202619);

  // 1. Scenic Cloud-Sea, Mist Veil & Mountain Horizon (same atmosphere as Aldea Brisa!)
  const scenicHorizon = buildScenicArenalHorizon(theme);
  assetManager.trackInScope(scopeId, scenicHorizon.group);
  root.add(scenicHorizon.group);

  // 2. Continuous 20x36 Triangulated Island with Per-Face Colors & Craggy Cliff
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

  const strataLayers: readonly [number, number, number, number, number, boolean][] = [
    [19.2, 14.2, 3.8, -4.1, 1, false],
    [14.2, 8.2, 4.8, -8.3, 2, false],
    [8.2, 1.8, 5.2, -13.2, 3, false],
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

  // Uniform hexagonal equilateral ring disc (ring r has 6*r vertices -> ZERO center pinwheel!)
  const hexRings = 14;
  const maxR = 21.0;
  const positions: number[] = [];
  const indices: number[] = [];

  const sampleRawTerrainY = (x: number, z: number): number => {
    let y = 0.42;
    const rises: readonly [number, number, number, number, number][] = [
      [-11.2, -7.5, 8.4, 7.4, 1.55],
      [0.0, -14.2, 8.2, 7.0, 1.65],
      [10.8, -7.8, 8.8, 7.6, 1.75],
      [-14.2, 6.4, 6.8, 6.2, 0.88],
      [14.6, 4.2, 6.4, 6.0, 0.82],
      [-0.8, -1.8, 5.2, 4.6, 0.42],
    ];
    for (const [cx, cz, rx, rz, addH] of rises) {
      const d = Math.hypot((x - cx) / rx, (z - cz) / rz);
      if (d < 1.0) {
        const w = smoothstepRange(1.0, 0.0, d);
        y += addH * w * w;
      }
    }
    let streamFactor = 0;
    if (z > -7.2 && z < 19.5) {
      const sx = getBosqueStreamCenterX(z);
      const streamDist = Math.abs(x - sx);
      const halfWidth = z > 7.5 ? 2.75 : 2.15;
      if (streamDist < halfWidth) {
        streamFactor = smoothstepRange(halfWidth, 0.55, streamDist);
        y -= streamFactor * 0.85;
      }
    }
    if (streamFactor < 0.05) {
      y += Math.sin(x * 0.27 + 0.4) * Math.cos(z * 0.24 - 0.3) * 0.22;
    }
    return y;
  };

  const ringStarts: number[] = [0];
  positions.push(0, sampleRawTerrainY(0, 0), 0);
  for (let r = 1; r <= hexRings; r += 1) {
    ringStarts.push(positions.length / 3);
    const count = 6 * r;
    const radius = (r / hexRings) * maxR;
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2;
      const edgeWave =
        r === hexRings ? 1 + Math.sin(angle * 5) * 0.03 + Math.cos(angle * 3) * 0.022 : 1;
      const x = Math.cos(angle) * radius * edgeWave;
      const z = Math.sin(angle) * radius * edgeWave;
      positions.push(x, sampleRawTerrainY(x, z), z);
    }
  }
  for (let i = 0; i < 6; i += 1) {
    indices.push(0, 1 + ((i + 1) % 6), 1 + i);
  }
  for (let r = 2; r <= hexRings; r += 1) {
    const innerStart = ringStarts[r - 1];
    const outerStart = ringStarts[r];
    const innerCount = 6 * (r - 1);
    const outerCount = 6 * r;
    for (let sector = 0; sector < 6; sector += 1) {
      for (let k = 0; k < r; k += 1) {
        const o0 = outerStart + ((sector * r + k) % outerCount);
        const o1 = outerStart + ((sector * r + k + 1) % outerCount);
        const i0 = innerStart + ((sector * (r - 1) + Math.min(k, r - 1)) % innerCount);
        indices.push(i0, o1, o0);
        if (k < r - 1) {
          const i1 = innerStart + ((sector * (r - 1) + k + 1) % innerCount);
          indices.push(i0, i1, o1);
        }
      }
    }
  }

  // Watertight 360° green grass lip (0.52 m) + upper brown cliff wall down to y = -2.6 (ZERO air gaps!)
  const rimStart = ringStarts[hexRings];
  const rimCount = 6 * hexRings;
  const lipStart = positions.length / 3;
  for (let s = 0; s < rimCount; s += 1) {
    const oIdx = (rimStart + s) * 3;
    const drop = 0.52 + (s % 2 === 0 ? 0.1 : -0.06);
    positions.push(
      positions[oIdx] * 0.992,
      positions[oIdx + 1] - drop,
      positions[oIdx + 2] * 0.992
    );
  }
  for (let s = 0; s < rimCount; s += 1) {
    const next = (s + 1) % rimCount;
    indices.push(rimStart + s, rimStart + next, lipStart + next);
    indices.push(rimStart + s, lipStart + next, lipStart + s);
  }

  const cliffBotStart = positions.length / 3;
  for (let s = 0; s < rimCount; s += 1) {
    const lIdx = (lipStart + s) * 3;
    const angle = (s / rimCount) * Math.PI * 2;
    const crag = 0.92 + Math.sin(angle * 11) * 0.022;
    positions.push(positions[lIdx] * crag, -2.6, positions[lIdx + 2] * crag);
  }
  const cliffSkirtTriStart = indices.length;
  for (let s = 0; s < rimCount; s += 1) {
    const next = (s + 1) % rimCount;
    indices.push(lipStart + s, lipStart + next, cliffBotStart + next);
    indices.push(lipStart + s, cliffBotStart + next, cliffBotStart + s);
  }

  const rawTerrainGeo = new THREE.BufferGeometry();
  rawTerrainGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  rawTerrainGeo.setIndex(indices);
  const terrainGeo = rawTerrainGeo.toNonIndexed();
  rawTerrainGeo.dispose();

  const posAttr = terrainGeo.getAttribute('position');
  const faceColors = new Float32Array(posAttr.count * 3);
  const cGrassA = new THREE.Color('#6ab344');
  const cGrassB = new THREE.Color('#83c250');
  const cGrassDeep = new THREE.Color('#4a8a36');
  const cPathA = new THREE.Color('#e0c48e');
  const cPathB = new THREE.Color('#d2b47c');
  const cBank = new THREE.Color('#8a7e67');
  const cBed = new THREE.Color('#3b6a72');
  const cCliffA = new THREE.Color(theme.strataColors[0]);
  const cCliffB = new THREE.Color(theme.strataColors[1]);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < posAttr.count; i += 3) {
    const cx = (posAttr.getX(i) + posAttr.getX(i + 1) + posAttr.getX(i + 2)) / 3;
    const cy = (posAttr.getY(i) + posAttr.getY(i + 1) + posAttr.getY(i + 2)) / 3;
    const cz = (posAttr.getZ(i) + posAttr.getZ(i + 1) + posAttr.getZ(i + 2)) / 3;
    const hash = Math.abs(Math.sin(cx * 12.9898 + cz * 78.233) * 43758.5453) % 1;
    const streamDist =
      cz > -7.2 && cz < 19.5 ? Math.abs(cx - getBosqueStreamCenterX(cz)) : 99;

    if (i >= cliffSkirtTriStart) {
      tmpCol.copy(hash > 0.5 ? cCliffA : cCliffB);
    } else if (streamDist < 1.35) {
      tmpCol.copy(cBed);
    } else if (streamDist < 2.25) {
      tmpCol.copy(cBank);
    } else if (isOnBosquePath(cx, cz)) {
      tmpCol.copy(hash > 0.5 ? cPathA : cPathB);
    } else {
      tmpCol.copy(hash < 0.36 ? cGrassA : hash < 0.72 ? cGrassB : cGrassDeep);
      if (cy > 1.0) tmpCol.lerp(cGrassDeep, 0.5);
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

  // Translucent animated crystal stream emerging smoothly from inside the Crystal Cave (z = -6.8) -> SE waterfall
  const bosqueWater = createBosqueWaterMaterial(theme);
  const streamPts: [number, number, number, number, number][] = [];
  for (let i = 0; i <= 18; i += 1) {
    const z = -6.8 + (i / 18) * 24.8;
    const x = getBosqueStreamCenterX(z);
    const halfW = z < -3.5 ? 1.15 : z > 8.5 ? 2.2 : 1.45;
    const waterY = Math.min(0.45, sampleRawTerrainY(x, z) + 0.54);
    streamPts.push([x, waterY, z, halfW, 0]);
  }
  const endX = getBosqueStreamCenterX(18.0);
  streamPts.push([endX + 0.12, -0.25, 18.6, 1.55, 0.6]);
  streamPts.push([endX + 0.22, -1.7, 18.9, 1.5, 1.0]);
  streamPts.push([endX + 0.28, -9.4, 19.05, 1.45, 1.0]);

  const cols = 4;
  const wPos: number[] = [];
  const wBank: number[] = [];
  const wFlow: number[] = [];
  const wCasc: number[] = [];
  const wIdx: number[] = [];
  for (let i = 0; i < streamPts.length; i += 1) {
    const [px, py, pz, hw, casc] = streamPts[i];
    for (let c = 0; c <= cols; c += 1) {
      const u = c / cols;
      const offset = (u * 2 - 1) * hw;
      wPos.push(px + offset, py, pz);
      wBank.push(1 - Math.abs(u * 2 - 1));
      wFlow.push(i * 0.65, u);
      wCasc.push(casc);
    }
    if (i > 0) {
      const rowA = (i - 1) * (cols + 1);
      const rowB = i * (cols + 1);
      for (let c = 0; c < cols; c += 1) {
        wIdx.push(rowA + c, rowB + c, rowA + c + 1);
        wIdx.push(rowA + c + 1, rowB + c, rowB + c + 1);
      }
    }
  }
  const waterGeo = new THREE.BufferGeometry();
  waterGeo.setAttribute('position', new THREE.Float32BufferAttribute(wPos, 3));
  waterGeo.setAttribute('aBankEdge', new THREE.Float32BufferAttribute(wBank, 1));
  waterGeo.setAttribute('aFlowUv', new THREE.Float32BufferAttribute(wFlow, 2));
  waterGeo.setAttribute('aCascade', new THREE.Float32BufferAttribute(wCasc, 1));
  waterGeo.setIndex(wIdx);
  waterGeo.computeVertexNormals();
  const waterMesh = new THREE.Mesh(waterGeo, bosqueWater.material);
  waterMesh.name = 'BosqueStreamRibbon';
  terrainGroup.add(waterMesh);

  // Instanced SE waterfall mist puffs (1 draw call)
  const mistMat = new THREE.MeshStandardMaterial({
    color: '#ebf7fc',
    roughness: 0.9,
    metalness: 0.01,
    flatShading: true,
    transparent: true,
    opacity: 0.78,
  });
  const mistCount = 8;
  const mistMesh = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.55, 0),
    mistMat,
    mistCount
  );
  mistMesh.name = 'BosqueWaterfallMist';
  const mistDummy = new THREE.Object3D();
  const updateWaterfallMist = (elapsed: number) => {
    for (let i = 0; i < mistCount; i += 1) {
      const phase = (elapsed * 0.58 + i / mistCount) % 1;
      mistDummy.position.set(
        endX + 0.25 + Math.sin(elapsed * 1.1 + i * 1.5) * 0.65,
        -0.5 - phase * 8.2,
        19.1 + Math.cos(elapsed * 0.8 + i) * 0.35
      );
      const s = 0.65 + phase * 1.15;
      mistDummy.scale.set(s, s * 0.72, s);
      mistDummy.rotation.set(0, elapsed * 0.4 + i, 0);
      mistDummy.updateMatrix();
      mistMesh.setMatrixAt(i, mistDummy.matrix);
    }
    mistMesh.instanceMatrix.needsUpdate = true;
  };
  updateWaterfallMist(0);
  terrainGroup.add(mistMesh);

  assetManager.trackInScope(scopeId, terrainGroup);
  root.add(terrainGroup);

  // 3. Batched Landmarks: Fixed PERCEPTRON Station, Giant Ceiba, Crystal Cave, Fallen Logs, Bridge, Bushes & Flagstones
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
    color: '#589e40',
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
    color: '#2b5f94',
    roughness: 0.78,
    metalness: 0.1,
    flatShading: true,
  });
  const redBloomMat = new THREE.MeshStandardMaterial({
    color: '#e24c4c',
    roughness: 0.85,
    metalness: 0.02,
    flatShading: true,
  });
  const orangeBloomMat = new THREE.MeshStandardMaterial({
    color: '#f08a24',
    roughness: 0.85,
    metalness: 0.02,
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
  const redGeos: THREE.BufferGeometry[] = [];
  const orangeGeos: THREE.BufferGeometry[] = [];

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

  // --- 3a. Detailed PERCEPTRON Research Station (NW: -11.0, -7.2) with VISIBLE recessed tech bay ---
  const stX = -11.0;
  const stZ = -7.2;
  const stY = computeGroundHeight(stX, stZ) - 0.14;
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

  // Deep 2.5 m retaining foundation buried solidly into the NW hill + 3-step stone front stairs
  pushSt(rockGeos, createBeveledBoxGeometry(9.4, 2.5, 4.6, 0.1), -1.0, -0.82, 0.2);
  pushSt(rockGeos, createBeveledBoxGeometry(2.5, 0.45, 0.72, 0.05), 0.2, -0.05, 2.7);
  pushSt(rockGeos, createBeveledBoxGeometry(2.5, 0.45, 0.72, 0.05), 0.2, -0.35, 3.25);
  pushSt(concreteGeos, createBeveledBoxGeometry(5.6, 2.75, 3.6, 0.14), 0, 1.48, 0);
  pushSt(concreteGeos, createBeveledBoxGeometry(2.7, 1.9, 2.8, 0.12), -3.55, 1.05, 0.35);
  // Open entry portal surround (2 piers + overhead lintel — NEVER covers the blue interior!)
  pushSt(
    concreteGeos,
    createBeveledBoxGeometry(0.45, 2.35, 0.65, 0.08),
    -0.95,
    1.32,
    1.95
  );
  pushSt(
    concreteGeos,
    createBeveledBoxGeometry(0.45, 2.35, 0.65, 0.08),
    1.35,
    1.32,
    1.95
  );
  pushSt(concreteGeos, createBeveledBoxGeometry(2.85, 0.58, 0.72, 0.08), 0.2, 2.58, 1.95);
  // Recessed glowing blue tech bay + console desk + twin screens clearly visible in front
  pushSt(solarGeos, new THREE.BoxGeometry(1.85, 1.95, 0.18), 0.2, 1.22, 1.88);
  pushSt(metalGeos, new THREE.BoxGeometry(1.38, 0.76, 0.42), 0.2, 0.58, 2.04);
  pushSt(crystalGeos, new THREE.BoxGeometry(0.54, 0.36, 0.08), -0.14, 1.24, 2.02);
  pushSt(crystalGeos, new THREE.BoxGeometry(0.54, 0.36, 0.08), 0.52, 1.24, 2.02);
  // Side glass windows on right wing & left bunker
  pushSt(solarGeos, new THREE.BoxGeometry(1.05, 0.92, 0.12), 2.1, 1.42, 1.82);
  pushSt(metalGeos, new THREE.BoxGeometry(1.16, 0.1, 0.18), 2.1, 0.92, 1.84);
  pushSt(solarGeos, new THREE.BoxGeometry(1.4, 0.84, 0.12), -3.55, 1.15, 1.78);
  // PERCEPTRON triangle emblem on overhead lintel
  pushSt(
    metalGeos,
    new THREE.ConeGeometry(0.36, 0.56, 3),
    0.2,
    2.62,
    2.34,
    0,
    Math.PI / 6
  );
  // Tilted roof solar panels
  for (const sx of [-0.6, 0.85, 2.15]) {
    pushSt(solarGeos, new THREE.BoxGeometry(1.15, 0.12, 1.55), sx, 3.18, -0.35, 0.42);
    pushSt(metalGeos, new THREE.BoxGeometry(1.22, 0.08, 1.62), sx, 3.11, -0.35, 0.42);
  }
  // Satellite dish + comms mast
  pushSt(metalGeos, new THREE.CylinderGeometry(0.18, 0.48, 1.7, 4), -2.2, 3.48, -0.5);
  pushSt(concreteGeos, new THREE.ConeGeometry(1.08, 0.48, 8), -2.2, 4.48, -0.25, 0.85);
  pushSt(
    yellowGeos,
    new THREE.CylinderGeometry(0.06, 0.06, 0.55, 5),
    -2.2,
    4.58,
    0.05,
    0.85
  );
  pushSt(metalGeos, new THREE.CylinderGeometry(0.06, 0.1, 3.2, 6), -0.95, 4.28, -0.8);
  pushSt(yellowGeos, new THREE.OctahedronGeometry(0.18, 0), -0.95, 5.92, -0.8);
  // Yellow rails, field crates & lush overhanging vines
  pushSt(yellowGeos, new THREE.BoxGeometry(2.4, 0.09, 0.09), -3.55, 2.34, 1.68);
  pushSt(yellowGeos, createBeveledBoxGeometry(0.64, 0.5, 0.58, 0.05), 2.42, 0.42, 2.18);
  pushSt(yellowGeos, createBeveledBoxGeometry(0.56, 0.46, 0.52, 0.05), -1.62, 0.4, 2.28);
  pushSt(foliageGeos, new THREE.DodecahedronGeometry(0.68, 0), -1.55, 2.84, 1.62);
  pushSt(foliageGeos, new THREE.DodecahedronGeometry(0.58, 0), 1.98, 2.8, 1.62);
  pushSt(foliageGeos, new THREE.BoxGeometry(0.16, 1.45, 0.16), -1.52, 2.08, 1.92);

  // --- 3b. Giant Ceiba Tree (N: 0.0, -14.2) ---
  const ceibaY = computeGroundHeight(0.0, -14.2) - 0.16;
  push(
    timberGeos,
    new THREE.CylinderGeometry(0.95, 1.55, 5.8, 8),
    0,
    ceibaY + 2.9,
    -14.2
  );
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    push(
      timberGeos,
      new THREE.BoxGeometry(0.45, 2.5, 1.85),
      Math.cos(a) * 1.65,
      ceibaY + 0.9,
      -14.2 + Math.sin(a) * 1.65,
      0.35,
      -a + Math.PI * 0.5
    );
  }
  for (const [lx, ly, lz, lr] of [
    [0, 6.4, -14.2, 3.2],
    [-2.5, 5.7, -13.4, 2.3],
    [2.6, 5.8, -13.6, 2.4],
    [0.2, 5.6, -16.2, 2.2],
    [0.0, 7.4, -14.2, 2.1],
  ] as const) {
    const g = new THREE.IcosahedronGeometry(lr, 0);
    g.scale(1.22, 0.58, 1.22);
    push(foliageGeos, g, lx, ceibaY + ly, lz);
  }
  for (const [vx, vz] of [
    [-2.6, -12.8],
    [2.4, -12.6],
    [-1.2, -12.2],
  ] as const) {
    push(foliageGeos, new THREE.BoxGeometry(0.1, 2.3, 0.1), vx, ceibaY + 4.0, vz);
  }

  // --- 3c. Crystal Cave Sanctuary (NE: +10.4, -7.4) + Cliff Crystals ---
  const caveX = 10.4;
  const caveZ = -7.4;
  const caveY = computeGroundHeight(caveX, caveZ) - 0.2;
  for (const [rx, ry, rz, sx, sy, sz] of [
    [-3.1, 1.6, 0.4, 2.1, 2.4, 2.0],
    [3.1, 1.6, 0.4, 2.1, 2.4, 2.0],
    [-2.2, 3.5, -0.2, 2.2, 1.9, 2.1],
    [2.2, 3.5, -0.2, 2.2, 1.9, 2.1],
    [0.0, 4.3, -0.5, 2.8, 1.7, 2.3],
    [0.0, 2.2, -2.6, 3.6, 3.0, 1.8],
  ] as const) {
    const g = new THREE.DodecahedronGeometry(1.0, 0);
    g.scale(sx, sy, sz);
    push(rockGeos, g, caveX + rx, caveY + ry, caveZ + rz, 0.15, rx * 0.4);
  }
  for (const [cx, cy, cz, sc, tilt] of [
    [0.0, 0.9, -1.2, 1.35, 0.08],
    [-1.1, 0.7, -0.8, 1.05, -0.28],
    [1.15, 0.75, -0.9, 1.1, 0.25],
    [-2.4, 0.55, 1.75, 0.85, -0.35],
    [2.35, 0.55, 1.65, 0.9, 0.32],
    [0.45, 0.5, -1.5, 0.75, 0.18],
  ] as const) {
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
  for (const [cx, cy, cz] of [
    [-11.8, -3.2, 15.2],
    [-4.2, -5.8, 16.4],
    [4.6, -4.4, 16.2],
  ] as const) {
    push(crystalGeos, new THREE.OctahedronGeometry(0.95, 0), cx, cy, cz, 0.3, 0.5, 0.2);
  }
  for (const [fx, fy, fz, fr] of [
    [-16.2, -5.5, 12.4, 0.85],
    [-8.5, -8.2, 17.8, 0.72],
    [14.8, -6.2, 13.6, 0.8],
  ] as const) {
    push(rockGeos, new THREE.DodecahedronGeometry(fr, 0), fx, fy, fz, 0.4, 0.8);
  }

  // --- 3d. Five Fallen Mossy Tree Logs ("árboles caídos") with Broken Branches & Moss ---
  const fallenLogs: readonly [number, number, number, number][] = [
    [-9.8, 5.6, 0.62, 3.1], // SW clearing beside path
    [-1.4, -2.6, -0.45, 2.8], // Central mossy knoll
    [12.4, 2.2, 1.25, 2.9], // East hill above bridge
    [-6.6, -12.4, 0.22, 3.3], // North forest between station & Ceiba
    [1.8, 11.4, -0.85, 2.6], // South meadow west of pond
  ];
  for (const [lx, lz, yaw, len] of fallenLogs) {
    const ly = computeGroundHeight(lx, lz);
    const logGeo = new THREE.CylinderGeometry(0.26, 0.34, len, 6);
    logGeo.rotateZ(Math.PI * 0.5);
    push(timberGeos, logGeo, lx, ly + 0.2, lz, 0, yaw);
    // Broken branch stub + moss cushions hugging the fallen log
    push(
      timberGeos,
      new THREE.CylinderGeometry(0.08, 0.14, 0.85, 5),
      lx + Math.cos(yaw) * 0.45,
      ly + 0.42,
      lz - Math.sin(yaw) * 0.45,
      0.4,
      yaw,
      0.65
    );
    push(
      foliageGeos,
      new THREE.DodecahedronGeometry(0.32, 0),
      lx - Math.cos(yaw) * 0.35,
      ly + 0.38,
      lz + Math.sin(yaw) * 0.35
    );
    push(
      foliageGeos,
      new THREE.DodecahedronGeometry(0.24, 0),
      lx + Math.cos(yaw) * 0.55,
      ly + 0.34,
      lz - Math.sin(yaw) * 0.55
    );
  }

  // --- 3e. Arched Mossy Stone Bridge (+6.1, +6.0) with Solid Bank Abutments + Lily Pads ---
  const brZ = 6.0;
  // Deep solid masonry bank abutments (1.8 m deep) so the bridge never floats over the stream
  push(
    rockGeos,
    createBeveledBoxGeometry(1.15, 1.8, 3.15, 0.06),
    3.45,
    computeGroundHeight(3.45, brZ) - 0.92,
    brZ
  );
  push(
    rockGeos,
    createBeveledBoxGeometry(1.15, 1.8, 3.15, 0.06),
    8.75,
    computeGroundHeight(8.75, brZ) - 0.92,
    brZ
  );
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
  for (const [lx, lz] of [
    [7.2, 11.4],
    [8.4, 12.6],
    [7.6, 13.8],
  ] as const) {
    const wy = Math.min(0.45, sampleRawTerrainY(lx, lz) + 0.54);
    push(foliageGeos, new THREE.CylinderGeometry(0.48, 0.48, 0.05, 7), lx, wy + 0.03, lz);
    push(redGeos, new THREE.OctahedronGeometry(0.16, 0), lx, wy + 0.14, lz);
  }

  // --- 3f. Lush Tropical Flower Bushes (Hibiscus & Bird-of-Paradise) + Path Flagstones + Signpost + Palms ---
  for (let i = 0; i < 42; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = 3.2 + Math.sqrt(rand()) * 15.6;
    const bx = Math.cos(a) * r;
    const bz = Math.sin(a) * r;
    if (
      isOnBosquePath(bx, bz) ||
      (bz > -4.5 && Math.abs(bx - getBosqueStreamCenterX(bz)) < 2.6)
    )
      continue;
    const by = computeGroundHeight(bx, bz);
    const s = 0.72 + rand() * 0.58;
    push(
      foliageGeos,
      new THREE.DodecahedronGeometry(0.46 * s, 0),
      bx,
      by + 0.24 * s,
      bz,
      0.2,
      rand() * 6
    );
    const bloomBucket = i % 3 === 0 ? redGeos : i % 3 === 1 ? orangeGeos : yellowGeos;
    push(
      bloomBucket,
      new THREE.OctahedronGeometry(0.18 * s, 0),
      bx + 0.16 * s,
      by + 0.52 * s,
      bz + 0.1 * s
    );
    push(
      bloomBucket,
      new THREE.OctahedronGeometry(0.15 * s, 0),
      bx - 0.14 * s,
      by + 0.46 * s,
      bz - 0.12 * s
    );
  }

  // Grounded beveled stepping flagstones along the main dirt trails
  for (const [x1, z1, x2, z2] of BOSQUE_PATHS) {
    const steps = 6;
    for (let i = 1; i < steps; i += 1) {
      const t = i / steps;
      const fx = x1 + (x2 - x1) * t + (rand() - 0.5) * 0.45;
      const fz = z1 + (z2 - z1) * t + (rand() - 0.5) * 0.45;
      const fy = computeGroundHeight(fx, fz);
      push(
        rockGeos,
        createBeveledBoxGeometry(0.56, 0.09, 0.46, 0.03),
        fx,
        fy + 0.01,
        fz,
        0,
        rand() * Math.PI
      );
    }
  }

  // Stream bank reeds (36 reeds)
  for (let i = 0; i < 18; i += 1) {
    const rz = -2.4 + (i / 17) * 18.2;
    if (rz > 4.2 && rz < 7.8) continue;
    const sx = getBosqueStreamCenterX(rz);
    const hw = rz > 7.5 ? 2.35 : 1.65;
    for (const side of [-1, 1] as const) {
      const rx = sx + side * hw;
      const ry = computeGroundHeight(rx, rz);
      push(
        foliageGeos,
        new THREE.ConeGeometry(0.08, 0.95, 4),
        rx,
        ry + 0.42,
        rz,
        0.1,
        i,
        side * -0.15
      );
    }
  }

  // Wooden PERCEPTRON Signpost (-3.2, +2.0) & 7 Tropical Palms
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

  for (const [px, pz, ps, pyaw] of [
    [-16.4, 2.2, 1.08, 0.4],
    [-14.8, -1.8, 0.94, -0.6],
    [15.4, 3.8, 1.12, -2.4],
    [13.6, -12.2, 0.98, 2.1],
    [-6.8, -14.8, 0.98, 1.2],
    [15.6, 10.2, 1.0, -1.8],
    [-11.8, 11.4, 0.92, 0.9],
  ] as const) {
    appendLowPolyPalmTree(
      timberGeos,
      foliageGeos,
      px,
      computeGroundHeight(px, pz) - 0.1,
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
  addBatched(redGeos, redBloomMat, 'BosqueRedBlooms', false);
  addBatched(orangeGeos, orangeBloomMat, 'BosqueOrangeBlooms', false);

  // 6 Instanced stone trail cairns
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
    dummy.position.set(cx, computeGroundHeight(cx, cz) + 0.24, cz);
    dummy.rotation.set(0, i * 0.9, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    cairnInst.setMatrixAt(i, dummy.matrix);
  });
  cairnInst.instanceMatrix.needsUpdate = true;
  propsGroup.add(cairnInst);

  assetManager.trackInScope(scopeId, propsGroup);
  root.add(propsGroup);

  // 4. Dense Multi-Species Instanced Forest (18 Umbrella Jungle Trees + 8 Layered Pines) + Boulders + 140 Grass Tufts
  const umbrellaCoords: readonly [number, number, number][] = [
    [-16.8, -5.2, 1.32],
    [-14.6, -12.4, 1.38],
    [-9.2, -14.8, 1.24],
    [6.8, -14.6, 1.34],
    [15.4, -10.4, 1.28],
    [16.8, -2.4, 1.24],
    [14.8, 9.4, 1.2],
    [-15.2, 8.6, 1.26],
    [-11.2, 13.4, 1.18],
    [-17.4, 0.2, 1.22],
    [-12.8, 2.4, 1.08],
    [-5.8, -4.8, 1.02],
    [3.8, -10.6, 1.15],
    [14.2, -4.6, 1.16],
    [12.8, 7.6, 1.08],
    [2.6, 14.2, 1.14],
    [-1.4, 15.8, 1.18],
    [-8.6, 14.8, 1.12],
  ];
  const pineCoords: readonly [number, number, number][] = [
    [-15.8, -9.2, 1.3],
    [-4.6, -15.6, 1.35],
    [4.6, -15.8, 1.28],
    [16.2, -6.8, 1.25],
    [16.6, 1.2, 1.22],
    [-16.6, 5.4, 1.26],
    [-13.4, 11.8, 1.18],
    [12.2, 12.8, 1.16],
  ];
  const canopyTintMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.86,
    metalness: 0.02,
    flatShading: true,
  });
  const pineMat = new THREE.MeshStandardMaterial({
    color: '#3b7c47',
    roughness: 0.87,
    metalness: 0.02,
    flatShading: true,
  });

  const treeTrunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.2, 0.38, 2.3, 6),
    timberMat,
    umbrellaCoords.length + pineCoords.length
  );
  const umbrellaCanopies = new THREE.InstancedMesh(
    buildJungleCanopyGeo(),
    canopyTintMat,
    umbrellaCoords.length
  );
  const pineCanopies = new THREE.InstancedMesh(
    buildLayeredPineCanopyGeo(),
    pineMat,
    pineCoords.length
  );
  treeTrunks.castShadow = true;
  umbrellaCanopies.castShadow = true;
  pineCanopies.castShadow = true;

  const tint = new THREE.Color();
  const greenPalette = ['#5ca642', '#73ba4c', '#458a3a'] as const;
  umbrellaCoords.forEach(([tx, tz, s], i) => {
    const gy = computeGroundHeight(tx, tz);
    const ry = rand() * Math.PI * 2;
    dummy.position.set(tx, gy + 0.88 * s, tz);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    treeTrunks.setMatrixAt(i, dummy.matrix);
    dummy.position.set(tx, gy + 2.42 * s, tz);
    dummy.updateMatrix();
    umbrellaCanopies.setMatrixAt(i, dummy.matrix);
    tint.set(greenPalette[i % greenPalette.length]);
    umbrellaCanopies.setColorAt(i, tint);
  });
  pineCoords.forEach(([tx, tz, s], i) => {
    const gy = computeGroundHeight(tx, tz);
    const ry = rand() * Math.PI * 2;
    dummy.position.set(tx, gy + 0.72 * s, tz);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(s * 0.85, s, s * 0.85);
    dummy.updateMatrix();
    treeTrunks.setMatrixAt(umbrellaCoords.length + i, dummy.matrix);
    dummy.position.set(tx, gy + 2.05 * s, tz);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    pineCanopies.setMatrixAt(i, dummy.matrix);
  });
  treeTrunks.instanceMatrix.needsUpdate = true;
  umbrellaCanopies.instanceMatrix.needsUpdate = true;
  if (umbrellaCanopies.instanceColor) umbrellaCanopies.instanceColor.needsUpdate = true;
  pineCanopies.instanceMatrix.needsUpdate = true;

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
    [3.8, 2.2, 0.72],
    [11.6, 5.4, 0.76],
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
    dummy.position.set(rx, gy + 0.14 * s, rz);
    dummy.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.3);
    dummy.scale.set(s * 1.25, s * 0.72, s);
    dummy.updateMatrix();
    boulders.setMatrixAt(i, dummy.matrix);
  });
  boulders.instanceMatrix.needsUpdate = true;

  // 140 Instanced grass tufts filtered outside paths & stream
  const bladeA = new THREE.ConeGeometry(0.09, 0.44, 4);
  bladeA.rotateZ(0.24);
  bladeA.translate(-0.08, 0.2, 0.04);
  const bladeB = new THREE.ConeGeometry(0.08, 0.38, 4);
  bladeB.rotateZ(-0.26);
  bladeB.translate(0.09, 0.18, -0.04);
  const grassTufts = new THREE.InstancedMesh(
    mergeStaticGeometries([bladeA, bladeB]),
    foliageMat,
    140
  );
  let placedTufts = 0;
  for (let attempt = 0; attempt < 420 && placedTufts < 140; attempt += 1) {
    const a = rand() * Math.PI * 2;
    const r = 1.8 + Math.sqrt(rand()) * 17.0;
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

  // 5. Gently Floating Resonance Crystal Shards near the Crystal Cave
  const floatingShards: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i += 1) {
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), crystalMat);
    shard.position.set(caveX - 1.4 + i * 1.4, caveY + 2.4 + (i % 2) * 0.35, caveZ + 0.6);
    assetManager.trackInScope(scopeId, shard);
    root.add(shard);
    floatingShards.push(shard);
  }

  // 6. Themed Return Portal back to Aldea Brisa at SW trailhead (-5.0, +13.2)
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

  // Portal leading west to Bosque de Datos (Stage E22)
  const bosqueDatosPortal = buildThemedPortal({
    id: 'sendero_to_bosque_datos',
    theme: 'forest_crystal',
    x: -11.2,
    y: computeGroundHeight(-11.2, 4.8) - 0.04,
    z: 4.8,
    rotY: Math.PI * 0.5,
    scale: 0.94,
    groundHeightAt: computeGroundHeight,
  });
  assetManager.trackInScope(scopeId, bosqueDatosPortal.group);
  root.add(bosqueDatosPortal.group);

  // 7. High-altitude clouds
  const skyClouds = buildHighAltitudeClouds(theme, 7721);
  assetManager.trackInScope(scopeId, skyClouds.group);
  root.add(skyClouds.group);

  assetManager.trackInScope(scopeId, treeTrunks);
  assetManager.trackInScope(scopeId, umbrellaCanopies);
  assetManager.trackInScope(scopeId, pineCanopies);
  assetManager.trackInScope(scopeId, boulders);
  assetManager.trackInScope(scopeId, grassTufts);
  root.add(treeTrunks, umbrellaCanopies, pineCanopies, boulders, grassTufts);

  const applyCounts = (q: RenderQualityPreset) => {
    const cfg = QUALITY_PRESETS[q];
    umbrellaCanopies.count = Math.min(umbrellaCoords.length, cfg.treeInstances);
    pineCanopies.count = Math.min(pineCoords.length, cfg.treeInstances);
    boulders.count = Math.min(rockCoords.length, cfg.rockInstances);
    umbrellaCanopies.computeBoundingSphere();
    pineCanopies.computeBoundingSphere();
    boulders.computeBoundingSphere();
  };
  applyCounts(quality);

  return {
    zoneId: 'sendero_cristales',
    root,
    groundHeightAt: computeGroundHeight,
    update(dt: number, elapsed: number, reducedMotion: boolean): void {
      if (reducedMotion) return;
      bosqueWater.uniforms.uTime.value = elapsed;
      updateWaterfallMist(elapsed);
      villageReturnPortal.update(elapsed, reducedMotion);
      bosqueDatosPortal.update(elapsed, reducedMotion);
      floatingShards.forEach((shard, idx) => {
        shard.rotation.y = elapsed * (0.85 + idx * 0.18);
        shard.position.y = caveY + 2.35 + Math.sin(elapsed * 1.8 + idx * 1.3) * 0.16;
      });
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
      bosqueWater.uniforms.uSunColor.value.copy(sunColor);
      scenicHorizon.updateSolarLighting(
        sunDirection,
        sunColor,
        skyBottomColor,
        fogColor,
        goldenFactor
      );
    },
    applyPalette(nextTheme: DioramaPaletteTheme): void {
      bosqueWater.uniforms.uDeepColor.value.set(nextTheme.waterColor);
      strataMaterials.forEach((mat, idx) => {
        mat.color.set(nextTheme.strataColors[idx % nextTheme.strataColors.length]);
      });
      scenicHorizon.applyPalette(nextTheme);
      skyClouds.applyPalette(nextTheme);
    },
    applyQuality(nextQuality: RenderQualityPreset): void {
      applyCounts(nextQuality);
    },
    getInstanceCount(): number {
      return (
        treeTrunks.count +
        umbrellaCanopies.count +
        pineCanopies.count +
        boulders.count +
        cairnInst.count +
        grassTufts.count
      );
    },
    dispose(): void {
      // Scoped resources disposed cleanly by WorldSceneManager
    },
  };
}
