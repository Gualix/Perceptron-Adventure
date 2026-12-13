import * as THREE from 'three';
import {
  COZY_BALANCED_SPRING_PALETTE,
  computeCozyPathEdgeBlend,
  sampleCozyRegionalField,
} from '../../core/cozyTerrainPalette';
import { QUALITY_PRESETS, type RenderQualityPreset } from '../../core/engineBenchmark';
import {
  createCozyAquaticEcosystemMesh,
  type CozyAquaticPlacementPoint,
} from '../cozyAquaticCatalog';
import { generateCozyRuralFloraAndDetails } from '../cozyEnvironmentBuilder';
import {
  buildCozyFloatingPedestal,
  createDefaultCozyPedestalPalette,
  type CozyFloatingPedestalPalette,
} from '../cozyFloatingPedestal';
import {
  buildCozyBroadleafCanopyGeometry,
  buildCozyBroadleafTrunkGeometry,
  buildCozyPineCanopyGeometry,
  buildCozyRockArchetype,
} from '../cozyNatureCatalog';
import {
  applyCozyPainterlySurface,
  bakeSolidColorToGeometry,
} from '../cozySurfaceMaterials';
import {
  buildCozyWaterfallMouthGeometry,
  buildCozyWaterfallSpraySpecs,
  createCozyWaterfallSplashMesh,
  createCozyWaterMaterial,
  resolveWaterfallFlowAngleY,
  type CozyWaterfallSplashRibbonSpec,
} from '../cozyWaterSystem';
import {
  buildHighAltitudeClouds,
  buildScenicArenalHorizon,
  mergeStaticGeometries,
  mergeVertexColoredGeometries,
  type DioramaPaletteTheme,
} from '../dioramaProps';
import { createBeveledBoxGeometry } from '../mitoRigBuilder';
import {
  buildOverlookStoneBenches,
  type OverlookBenchPlacement,
} from '../overlookStoneBenches';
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

function getBosquePathSignedDist(x: number, z: number): number {
  let best = Math.min(
    Math.hypot(x - -3.2, z - 2.5) - 2.2,
    Math.hypot(x - -5.0, z - 12.4) - 2.1,
    Math.hypot(x - 8.8, z - -4.4) - 2.5
  );
  for (const [x1, z1, x2, z2, halfW] of BOSQUE_PATHS) {
    const d = distToSegment2D(x, z, x1, z1, x2, z2) - halfW;
    if (d < best) best = d;
  }
  return best;
}

function isOnBosquePath(x: number, z: number): boolean {
  return getBosquePathSignedDist(x, z) <= 0;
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

  // Unified Cozy Low Poly stepped rock cone with stone buttresses, exposed roots, overhanging scalloped
  // 3D turf lip, floral vines & crystal-studded floating under-shards (replaces 4 legacy cliff meshes -> saves 3 DC)
  const senderoRimPoints: THREE.Vector3[] = [];
  const senderoSeamPoints: THREE.Vector3[] = [];
  for (let s = 0; s < rimCount; s += 1) {
    const oIdx = (rimStart + s) * 3;
    const lIdx = (lipStart + s) * 3;
    senderoRimPoints.push(
      new THREE.Vector3(positions[oIdx], positions[oIdx + 1], positions[oIdx + 2])
    );
    senderoSeamPoints.push(
      new THREE.Vector3(positions[lIdx], positions[lIdx + 1], positions[lIdx + 2])
    );
  }
  const resolveSenderoPedestalPalette = (
    activeTheme: DioramaPaletteTheme
  ): CozyFloatingPedestalPalette =>
    createDefaultCozyPedestalPalette({
      turfTopHex: activeTheme.grassPrimary,
      turfMidHex: COZY_BALANCED_SPRING_PALETTE.meadowGreen,
      turfShadeHex: activeTheme.grassSecondary,
      strataHexes: [
        activeTheme.strataColors[0] ?? '#b57952',
        activeTheme.strataColors[1] ?? '#9a6343',
        activeTheme.strataColors[2] ?? '#7c4d39',
        activeTheme.strataColors[3] ?? '#5d3b31',
      ],
      buttressStoneHex: '#a3978a',
      rootWoodHex: '#6c4529',
      crystalAccentHex: '#4fd2db',
    });
  const senderoWaterfallMouthX = getBosqueStreamCenterX(18.0);
  const senderoPedestal = buildCozyFloatingPedestal({
    rimPoints: senderoRimPoints,
    seamPoints: senderoSeamPoints,
    seed: 71043,
    includeCliffSpire: true,
    floralVines: true,
    underShardCount: 11,
    palette: resolveSenderoPedestalPalette(theme),
    shouldSkipRimPoint: (x, z) => z > 14.8 && Math.abs(x - senderoWaterfallMouthX) < 3.4,
    overhangMeshName: 'SenderoCozyRimOverhang',
    cliffMeshName: 'BosqueCliffCollar',
    shardsMeshName: 'SenderoFloatingUnderShards',
  });
  terrainGroup.add(senderoPedestal.group);

  // Smooth-shaded indexed Cozy Low Poly ground surface with organic regional & trail-edge gradients
  const terrainGeo = new THREE.BufferGeometry();
  terrainGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  terrainGeo.setIndex(indices);
  terrainGeo.computeVertexNormals();

  const posAttr = terrainGeo.getAttribute('position') as THREE.BufferAttribute;
  const vertColors = new Float32Array(posAttr.count * 3);
  const cGrassMeadow = new THREE.Color(COZY_BALANCED_SPRING_PALETTE.meadowGreen);
  const cGrassWarm = new THREE.Color(COZY_BALANCED_SPRING_PALETTE.warmGreen);
  const cGrassOlive = new THREE.Color(COZY_BALANCED_SPRING_PALETTE.oliveGreen);
  const cGrassDeep = new THREE.Color('#517336');
  const cGrassDry = new THREE.Color(COZY_BALANCED_SPRING_PALETTE.dryGrassOchre);
  const cPathEarth = new THREE.Color(COZY_BALANCED_SPRING_PALETTE.ochreEarth);
  const cBank = new THREE.Color('#9c8b6d');
  const cBed = new THREE.Color('#3d6a70');
  const tmpCol = new THREE.Color();

  for (let v = 0; v < posAttr.count; v += 1) {
    const vx = posAttr.getX(v);
    const vy = posAttr.getY(v);
    const vz = posAttr.getZ(v);
    const reg = sampleCozyRegionalField(vx, vz, 11.4);

    if (v >= lipStart) {
      tmpCol.copy(cGrassDeep).lerp(cGrassOlive, reg.olive * 0.45);
    } else {
      tmpCol.copy(cGrassMeadow);
      tmpCol.lerp(cGrassWarm, reg.sunlit * 0.56);
      tmpCol.lerp(cGrassOlive, reg.olive * 0.54);
      tmpCol.lerp(cGrassDry, reg.dryOchre * 0.42);
      tmpCol.lerp(cGrassDeep, reg.lush * 0.36);

      if (vy > 0.95) {
        tmpCol.lerp(cGrassDeep, smoothstepRange(0.95, 2.2, vy) * 0.34);
      }

      const pathBlend = computeCozyPathEdgeBlend(
        getBosquePathSignedDist(vx, vz),
        reg.edgeNoise,
        'secondary'
      );
      if (pathBlend.dryRimBlend > 0.01) {
        tmpCol.lerp(cGrassDry, pathBlend.dryRimBlend * 0.58);
      }
      if (pathBlend.soilBlend > 0.01) {
        tmpCol.lerp(cPathEarth, pathBlend.soilBlend * 0.88);
      }

      if (vz > -7.2 && vz < 19.5) {
        const streamDist = Math.abs(vx - getBosqueStreamCenterX(vz));
        const bankT = smoothstepRange(2.8, 1.55, streamDist);
        if (bankT > 0.01) {
          tmpCol.lerp(cBank, bankT * 0.82);
        }
        const bedT = smoothstepRange(1.65, 0.95, streamDist);
        if (bedT > 0.01) {
          tmpCol.lerp(cBed, bedT * 0.92);
        }
      }
    }

    vertColors[v * 3] = tmpCol.r;
    vertColors[v * 3 + 1] = tmpCol.g;
    vertColors[v * 3 + 2] = tmpCol.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(vertColors, 3));

  const groundMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
    flatShading: false,
  });
  applyCozyPainterlySurface(groundMat, 'cozy_meadow', { detailStrength: 0.95 });
  const groundMesh = new THREE.Mesh(terrainGeo, groundMat);
  groundMesh.name = 'BosqueTriangulatedGround';
  groundMesh.receiveShadow = true;
  terrainGroup.add(groundMesh);

  // Crystal-clear Cozy Water stream emerging from the Crystal Cave (z = -6.8) -> SE waterfall
  const bosqueWater = createCozyWaterMaterial({
    theme,
    flowSpeed: 1.15,
    reflectionStrength: 0.94,
    plungeFadeEnabled: true,
  });
  const streamPts: [number, number, number, number, number, number][] = [];
  for (let i = 0; i <= 20; i += 1) {
    const z = -6.8 + (i / 20) * 24.8;
    const x = getBosqueStreamCenterX(z);
    const halfW = z < -3.5 ? 1.2 : z > 8.5 ? 2.35 : 1.52;
    const waterY = Math.min(0.45, sampleRawTerrainY(x, z) + 0.54);
    const centerDepth = z > 8.5 ? 0.78 : z < -2.0 ? 0.44 : 0.58;
    streamPts.push([x, waterY, z, halfW, 0, centerDepth]);
  }
  const endX = getBosqueStreamCenterX(18.0);
  const crestY = streamPts[streamPts.length - 1][1];
  streamPts.push([endX + 0.12, -0.25, 18.6, 1.6, 0.62, 0.48]);
  streamPts.push([endX + 0.22, -1.7, 18.9, 1.54, 1.0, 0.42]);
  streamPts.push([endX + 0.28, -9.4, 19.05, 1.48, 1.0, 0.35]);

  const cols = 6;
  const wPos: number[] = [];
  const wDepth: number[] = [];
  const wBank: number[] = [];
  const wFlow: number[] = [];
  const wCasc: number[] = [];
  const wIdx: number[] = [];
  for (let i = 0; i < streamPts.length; i += 1) {
    const [px, py, pz, hw, casc, centerDepth] = streamPts[i];
    for (let c = 0; c <= cols; c += 1) {
      const u = c / cols;
      const offset = (u * 2 - 1) * hw;
      const bankEdge = 1 - Math.abs(u * 2 - 1);
      const profileDepth = Math.pow(Math.max(0, bankEdge), 0.72) * centerDepth;
      wPos.push(px + offset, py, pz);
      wDepth.push(profileDepth);
      wBank.push(bankEdge);
      wFlow.push(i * 0.62, u);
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
  waterGeo.setAttribute('aWaterDepth', new THREE.Float32BufferAttribute(wDepth, 1));
  waterGeo.setAttribute('aBankEdge', new THREE.Float32BufferAttribute(wBank, 1));
  waterGeo.setAttribute('aFlowUv', new THREE.Float32BufferAttribute(wFlow, 2));
  waterGeo.setAttribute('aCascade', new THREE.Float32BufferAttribute(wCasc, 1));
  waterGeo.setIndex(wIdx);
  waterGeo.computeVertexNormals();
  const waterMesh = new THREE.Mesh(waterGeo, bosqueWater.material);
  waterMesh.name = 'BosqueStreamRibbon';
  terrainGroup.add(waterMesh);

  // Cozy Block 2 Mossy Rock Gorge Lip & Stepped Spillway Ledges framing the SE waterfall exit (1 matte DC)
  const senderoWfYaw = resolveWaterfallFlowAngleY(0.16, 1.0);
  const waterfallMouthMat = applyCozyPainterlySurface(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.02,
      flatShading: true,
    }),
    'cozy_stone',
    { detailStrength: 0.85 }
  );
  const waterfallMouthMesh = new THREE.Mesh(
    buildCozyWaterfallMouthGeometry({
      style: 'mossy_rock_lip',
      x: endX + 0.06,
      waterY: crestY,
      z: 18.24,
      flowAngleY: senderoWfYaw,
      spanWidth: 3.12,
      seed: 519,
    }),
    waterfallMouthMat
  );
  waterfallMouthMesh.name = 'BosqueWaterfallMouth';
  waterfallMouthMesh.castShadow = true;
  waterfallMouthMesh.receiveShadow = true;
  terrainGroup.add(waterfallMouthMesh);

  // Translucent frothy waterfall crest curl, mid-curtain spray & cloud-sea plunge mist ribbons (1 DC)
  const splashSpecs: CozyWaterfallSplashRibbonSpec[] = buildCozyWaterfallSpraySpecs({
    x: endX + 0.08,
    waterY: crestY,
    z: 18.28,
    flowAngleY: senderoWfYaw,
    spanWidth: 3.12,
    plungeDepth: 6.2,
    seed: 3.1,
  });
  const waterfallSplash = createCozyWaterfallSplashMesh(
    splashSpecs,
    theme,
    'BosqueWaterfallMist'
  );
  terrainGroup.add(waterfallSplash.mesh);

  // Cozy Aquatic Ecosystem (1 DC): submerged stream pebbles, river stones, cattails & floating lotus lily pads
  const senderoPebbleSpots: CozyAquaticPlacementPoint[] = [];
  const senderoRiverStoneSpots: CozyAquaticPlacementPoint[] = [];
  const senderoCattailSpots: CozyAquaticPlacementPoint[] = [];
  const senderoLilyPadSpots: (CozyAquaticPlacementPoint & { hasLotus?: boolean })[] = [];

  for (let i = 0; i < 16; i += 1) {
    const z = -3.4 + i * 1.24;
    const sx = getBosqueStreamCenterX(z);
    const halfW = z > 8.5 ? 2.15 : 1.35;
    const lat = ((i % 3) - 1) * halfW * 0.46;
    const px = sx + lat;
    senderoPebbleSpots.push({
      x: px,
      y: sampleRawTerrainY(px, z) + 0.04,
      z,
      scale: 0.84 + (i % 4) * 0.11,
      rotY: i * 1.27,
    });
  }

  for (let i = 0; i < 12; i += 1) {
    const z = -3.6 + i * 1.85;
    if (z > 4.0 && z < 7.9) continue; // Keep stone bridge abutments clear
    const sx = getBosqueStreamCenterX(z);
    const halfW = z > 8.5 ? 2.3 : 1.5;
    const side = i % 2 === 0 ? -1 : 1;
    const rx = sx + side * (halfW + 0.24);
    senderoRiverStoneSpots.push({
      x: rx,
      y: sampleRawTerrainY(rx, z) - 0.05,
      z,
      scale: 0.78 + (i % 3) * 0.16,
      rotY: i * 1.63,
    });
  }

  for (let i = 0; i < 20; i += 1) {
    const z = -2.8 + i * 1.02;
    if (z > 4.1 && z < 7.9) continue;
    const sx = getBosqueStreamCenterX(z);
    const halfW = z > 8.5 ? 2.28 : 1.48;
    const side = i % 2 === 0 ? 1 : -1;
    const cx = sx + side * (halfW + 0.18 + (i % 3) * 0.12);
    if (getBosquePathSignedDist(cx, z) < 0.75) continue;
    senderoCattailSpots.push({
      x: cx,
      y: sampleRawTerrainY(cx, z) - 0.06,
      z,
      scale: 0.85 + (i % 4) * 0.1,
      rotY: i * 0.94,
    });
  }

  const lilySpecs: readonly [number, number, number, boolean][] = [
    [-0.9, -1.2, 0.92, true],
    [0.65, 1.4, 0.82, false],
    [-0.7, 2.8, 0.88, false],
    [-1.15, 9.6, 1.02, true],
    [0.85, 10.8, 0.86, false],
    [-0.55, 12.6, 0.94, false],
    [1.05, 14.1, 1.05, true],
    [-0.85, 15.6, 0.84, false],
  ];
  lilySpecs.forEach(([latOffset, z, scale, hasLotus], idx) => {
    const sx = getBosqueStreamCenterX(z);
    const waterY = Math.min(0.45, sampleRawTerrainY(sx, z) + 0.54);
    senderoLilyPadSpots.push({
      x: sx + latOffset,
      y: waterY + 0.015,
      z,
      scale,
      rotY: idx * 1.41 + 0.35,
      hasLotus,
    });
  });

  const senderoAquatic = createCozyAquaticEcosystemMesh({
    name: 'SenderoAquaticEcosystem',
    pebbleSpots: senderoPebbleSpots,
    riverStoneSpots: senderoRiverStoneSpots,
    cattailSpots: senderoCattailSpots,
    lilyPadSpots: senderoLilyPadSpots,
    seed: 71301,
  });
  terrainGroup.add(senderoAquatic.mesh);

  assetManager.trackInScope(scopeId, terrainGroup);
  root.add(terrainGroup);

  // 3. Batched Landmarks: Fixed PERCEPTRON Station, Giant Ceiba, Crystal Cave, Fallen Logs, Bridge, Bushes & Flagstones
  const propsGroup = new THREE.Group();
  propsGroup.name = 'SenderoE18WayfindingProps';

  const rockMat = new THREE.MeshStandardMaterial({
    color: '#7f848d',
    roughness: 0.91,
    metalness: 0.04,
    flatShading: true,
  });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: '#46c6e0',
    roughness: 0.76,
    metalness: 0.09,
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

  const paintBucket = (
    target: THREE.BufferGeometry[],
    geos: THREE.BufferGeometry[],
    hex: string
  ) => {
    if (geos.length === 0) return;
    const merged = mergeStaticGeometries(geos);
    target.push(bakeSolidColorToGeometry(merged, hex));
    merged.dispose();
  };

  // Batch all 5 shadow-casting static landmarks into 1 vertex-colored draw call (-4 DC, -4 shadow passes)
  const staticLandmarkParts: THREE.BufferGeometry[] = [];
  paintBucket(staticLandmarkParts, concreteGeos, '#d8d5cc');
  paintBucket(staticLandmarkParts, rockGeos, '#7f848d');
  paintBucket(staticLandmarkParts, metalGeos, '#34414f');
  paintBucket(staticLandmarkParts, timberGeos, '#6e472c');
  paintBucket(staticLandmarkParts, foliageGeos, '#589e40');
  if (staticLandmarkParts.length > 0) {
    const landmarkMesh = new THREE.Mesh(
      mergeVertexColoredGeometries(staticLandmarkParts),
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        vertexColors: true,
        roughness: 0.88,
        metalness: 0.04,
        flatShading: true,
      })
    );
    landmarkMesh.name = 'SenderoStaticLandmarks';
    landmarkMesh.castShadow = true;
    landmarkMesh.receiveShadow = true;
    propsGroup.add(landmarkMesh);
  }

  // Batch all 5 non-shadow-casting static accents into 1 vertex-colored draw call (-4 DC)
  const accentParts: THREE.BufferGeometry[] = [];
  paintBucket(accentParts, crystalGeos, '#46c6e0');
  paintBucket(accentParts, yellowGeos, '#e5b83b');
  paintBucket(accentParts, solarGeos, '#2b5f94');
  paintBucket(accentParts, redGeos, '#e24c4c');
  paintBucket(accentParts, orangeGeos, '#f08a24');
  if (accentParts.length > 0) {
    const accentMesh = new THREE.Mesh(
      mergeVertexColoredGeometries(accentParts),
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        vertexColors: true,
        roughness: 0.82,
        metalness: 0.07,
        flatShading: true,
      })
    );
    accentMesh.name = 'SenderoAccentDetails';
    accentMesh.castShadow = false;
    accentMesh.receiveShadow = true;
    propsGroup.add(accentMesh);
  }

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
  const barkCatalogMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.91,
    metalness: 0.02,
    flatShading: true,
  });
  const canopyTintMat = applyCozyPainterlySurface(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.02,
      flatShading: true,
    }),
    'cozy_foliage',
    { detailStrength: 0.85 }
  );
  const pineMat = applyCozyPainterlySurface(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.87,
      metalness: 0.02,
      flatShading: true,
    }),
    'cozy_foliage',
    { detailStrength: 0.85 }
  );

  const floridoCremaCoords: readonly [number, number, number][] = [
    [-16.4, 2.2, 1.06],
    [15.4, 3.8, 1.08],
    [13.6, -12.2, 1.02],
    [-11.8, 11.4, 1.0],
  ];
  const treeTrunks = new THREE.InstancedMesh(
    buildCozyBroadleafTrunkGeometry(901),
    barkCatalogMat,
    umbrellaCoords.length + floridoCremaCoords.length + pineCoords.length
  );
  const frondosoCoords: [number, number, number][] = [];
  const otonalCoords: [number, number, number][] = [];
  const floridoCoords: [number, number, number][] = [];
  const frutalCoords: [number, number, number][] = [];
  umbrellaCoords.forEach((coord, i) => {
    if (i % 7 === 1) otonalCoords.push([coord[0], coord[1], coord[2]]);
    else if (i % 7 === 3) floridoCoords.push([coord[0], coord[1], coord[2]]);
    else if (i % 7 === 5) frutalCoords.push([coord[0], coord[1], coord[2]]);
    else frondosoCoords.push([coord[0], coord[1], coord[2]]);
  });

  const umbrellaCanopies = new THREE.InstancedMesh(
    buildCozyBroadleafCanopyGeometry('frondoso', 911),
    canopyTintMat,
    Math.max(1, frondosoCoords.length)
  );
  const otonalCanopies = new THREE.InstancedMesh(
    buildCozyBroadleafCanopyGeometry('otonal', 913),
    canopyTintMat,
    Math.max(1, otonalCoords.length)
  );
  const floridoCanopies = new THREE.InstancedMesh(
    buildCozyBroadleafCanopyGeometry('florido', 915),
    canopyTintMat,
    Math.max(1, floridoCoords.length)
  );
  const floridoCremaCanopies = new THREE.InstancedMesh(
    buildCozyBroadleafCanopyGeometry('florido_crema', 916),
    canopyTintMat,
    floridoCremaCoords.length
  );
  floridoCremaCanopies.name = 'SenderoCreamBlossomCanopies';
  const frutalCanopies = new THREE.InstancedMesh(
    buildCozyBroadleafCanopyGeometry('frutal', 917),
    canopyTintMat,
    Math.max(1, frutalCoords.length)
  );
  const pineCanopies = new THREE.InstancedMesh(
    buildCozyPineCanopyGeometry(),
    pineMat,
    pineCoords.length
  );
  treeTrunks.castShadow = true;
  umbrellaCanopies.castShadow = true;
  otonalCanopies.castShadow = true;
  floridoCanopies.castShadow = true;
  floridoCremaCanopies.castShadow = true;
  frutalCanopies.castShadow = true;
  pineCanopies.castShadow = true;

  const tint = new THREE.Color();
  const luminousTints = ['#ffffff', '#f5ffea', '#eef7e2', '#fbfff2'] as const;
  let trunkCursor = 0;
  const placeCanopyGroup = (
    coords: readonly [number, number, number][],
    mesh: THREE.InstancedMesh,
    useLuminousTint: boolean
  ) => {
    coords.forEach(([tx, tz, s], idx) => {
      const gy = computeGroundHeight(tx, tz) - 0.05;
      const ry = rand() * Math.PI * 2;
      dummy.position.set(tx, gy, tz);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      treeTrunks.setMatrixAt(trunkCursor, dummy.matrix);
      trunkCursor += 1;
      dummy.position.set(tx, gy + 2.46 * s, tz);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
      if (useLuminousTint) {
        tint.set(luminousTints[idx % luminousTints.length]);
        mesh.setColorAt(idx, tint);
      }
    });
    mesh.count = coords.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };
  placeCanopyGroup(frondosoCoords, umbrellaCanopies, true);
  placeCanopyGroup(otonalCoords, otonalCanopies, false);
  placeCanopyGroup(floridoCoords, floridoCanopies, false);
  placeCanopyGroup(floridoCremaCoords, floridoCremaCanopies, false);
  placeCanopyGroup(frutalCoords, frutalCanopies, false);

  pineCoords.forEach(([tx, tz, s], i) => {
    const gy = computeGroundHeight(tx, tz) - 0.05;
    const ry = rand() * Math.PI * 2;
    dummy.position.set(tx, gy, tz);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(s * 0.82, s * 0.78, s * 0.82);
    dummy.updateMatrix();
    treeTrunks.setMatrixAt(trunkCursor, dummy.matrix);
    trunkCursor += 1;
    dummy.position.set(tx, gy + 0.95 * s, tz);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    pineCanopies.setMatrixAt(i, dummy.matrix);
  });
  treeTrunks.instanceMatrix.needsUpdate = true;
  pineCanopies.instanceMatrix.needsUpdate = true;

  // Instanced Cozy mossy faceted boulders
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
  const senderoRockMat = applyCozyPainterlySurface(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.04,
      flatShading: true,
    }),
    'cozy_stone',
    { detailStrength: 0.85, mossStrength: 0.35 }
  );
  const boulders = new THREE.InstancedMesh(
    buildCozyRockArchetype('mossy', 921),
    senderoRockMat,
    rockCoords.length
  );
  boulders.castShadow = true;
  boulders.receiveShadow = true;
  rockCoords.forEach(([rx, rz, s], i) => {
    const gy = computeGroundHeight(rx, rz);
    dummy.position.set(rx, gy - 0.04 * s, rz);
    dummy.rotation.set(rand() * 0.12, rand() * Math.PI * 2, rand() * 0.12);
    dummy.scale.set(s * 1.15, s * 0.92, s);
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
  const grassTuftMat = new THREE.MeshStandardMaterial({
    color: '#6aa646',
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });
  const grassTufts = new THREE.InstancedMesh(
    mergeStaticGeometries([bladeA, bladeB]),
    grassTuftMat,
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

  // 6b. Four Faceted Stone Overlook Benches with Moss Cushions & Timber Slats (1 batched matte DC)
  const overlookBenchSpecs: readonly OverlookBenchPlacement[] = [
    {
      id: 'mirador_estacion_nw',
      x: -11.4,
      z: -2.1,
      yaw: 0.96, // NW Station terrace overlooking central forest valley
      scale: 1.0,
      mossSide: 1,
    },
    {
      id: 'mirador_ceiba_n',
      x: -2.4,
      z: -11.2,
      yaw: 0.24, // Giant Ceiba hillside clearing overlooking the valley & clearing
      scale: 1.04,
      mossSide: -1,
    },
    {
      id: 'mirador_cueva_ne',
      x: 12.2,
      z: -3.1,
      yaw: -1.22, // NE Crystal Cave rim overlooking resonance sanctuary & stream
      scale: 1.0,
      mossSide: 1,
    },
    {
      id: 'mirador_puente_se',
      x: 2.6,
      z: 8.6,
      yaw: 1.24, // SE Arched Stone Bridge & waterfall overlook
      scale: 1.02,
      mossSide: -1,
    },
  ];
  const overlookBenches = buildOverlookStoneBenches({
    placements: overlookBenchSpecs,
    heightAt: computeGroundHeight,
    theme,
    meshName: 'SenderoOverlookStoneBenches',
  });
  assetManager.trackInScope(scopeId, overlookBenches.group);
  root.add(overlookBenches.group);

  // 7b. Reusable Cozy Low Poly Wildflowers, Fallen Leaves, Pebbles & Damp Stream Shoulders
  const cozyForestDetails = generateCozyRuralFloraAndDetails({
    radius: 19.2,
    heightAt: computeGroundHeight,
    isValidMeadowSpot: (x, z, clearance) => {
      if (Math.hypot(x, z) > 18.6 - clearance) return false;
      if (getBosquePathSignedDist(x, z) < clearance + 0.25) return false;
      if (z > -5.5 && Math.abs(x - getBosqueStreamCenterX(z)) < 2.75 + clearance) {
        return false;
      }
      if (Math.hypot(x + 11.2, z + 7.5) < 4.5 + clearance) return false;
      if (Math.hypot(x - 10.8, z + 7.8) < 4.8 + clearance) return false;
      if (Math.hypot(x, z + 14.2) < 4.2 + clearance) return false;
      for (const b of overlookBenchSpecs) {
        if (Math.hypot(x - b.x, z - b.z) < 1.25 + clearance) return false;
      }
      return true;
    },
    mudPatchSpots: [
      [2.6, 5.4, 0.85, 0.4],
      [-4.1, 7.6, 0.78, -0.35],
    ],
    cairnSpots: [
      [-10.2, -3.4, 0.95, 0.4],
      [3.8, 7.4, 0.92, -0.3],
    ],
    runicMonolithSpots: [[8.8, -5.2, 1.06, -0.7]],
    densityScale: 0.5,
    seed: 71029,
    quality,
    theme,
  });
  assetManager.trackInScope(scopeId, cozyForestDetails.group);
  root.add(cozyForestDetails.group);

  // 7. High-altitude clouds
  const skyClouds = buildHighAltitudeClouds(theme, 7721);
  assetManager.trackInScope(scopeId, skyClouds.group);
  root.add(skyClouds.group);

  assetManager.trackInScope(scopeId, treeTrunks);
  assetManager.trackInScope(scopeId, umbrellaCanopies);
  assetManager.trackInScope(scopeId, otonalCanopies);
  assetManager.trackInScope(scopeId, floridoCanopies);
  assetManager.trackInScope(scopeId, floridoCremaCanopies);
  assetManager.trackInScope(scopeId, frutalCanopies);
  assetManager.trackInScope(scopeId, pineCanopies);
  assetManager.trackInScope(scopeId, boulders);
  assetManager.trackInScope(scopeId, grassTufts);
  root.add(
    treeTrunks,
    umbrellaCanopies,
    otonalCanopies,
    floridoCanopies,
    floridoCremaCanopies,
    frutalCanopies,
    pineCanopies,
    boulders,
    grassTufts
  );

  const applyCounts = (q: RenderQualityPreset) => {
    const cfg = QUALITY_PRESETS[q];
    const ratio = q === 'low' ? 0.55 : q === 'medium' ? 0.8 : 1;
    umbrellaCanopies.count = Math.min(
      frondosoCoords.length,
      Math.max(1, Math.ceil(frondosoCoords.length * ratio))
    );
    otonalCanopies.count = Math.min(
      otonalCoords.length,
      Math.ceil(otonalCoords.length * ratio)
    );
    floridoCanopies.count = Math.min(
      floridoCoords.length,
      Math.ceil(floridoCoords.length * ratio)
    );
    floridoCremaCanopies.count = Math.min(
      floridoCremaCoords.length,
      Math.max(2, Math.ceil(floridoCremaCoords.length * ratio))
    );
    frutalCanopies.count = Math.min(
      frutalCoords.length,
      Math.ceil(frutalCoords.length * ratio)
    );
    pineCanopies.count = Math.min(pineCoords.length, cfg.treeInstances);
    boulders.count = Math.min(rockCoords.length, cfg.rockInstances);
    cozyForestDetails.applyQuality(q);
    scenicHorizon.applyQuality?.(q);
    umbrellaCanopies.computeBoundingSphere();
    otonalCanopies.computeBoundingSphere();
    floridoCanopies.computeBoundingSphere();
    floridoCremaCanopies.computeBoundingSphere();
    frutalCanopies.computeBoundingSphere();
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
      bosqueWater.update(elapsed, reducedMotion);
      waterfallSplash.update(elapsed, reducedMotion);
      senderoAquatic.update(elapsed, reducedMotion);
      villageReturnPortal.update(elapsed, reducedMotion);
      bosqueDatosPortal.update(elapsed, reducedMotion);
      floatingShards.forEach((shard, idx) => {
        shard.rotation.y = elapsed * (0.85 + idx * 0.18);
        shard.position.y = caveY + 2.35 + Math.sin(elapsed * 1.8 + idx * 1.3) * 0.16;
      });
      senderoPedestal.update(elapsed, reducedMotion);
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
      bosqueWater.updateSolarLighting(
        sunDirection,
        sunColor,
        skyBottomColor,
        fogColor,
        goldenFactor
      );
      waterfallSplash.updateSolarLighting(sunColor, goldenFactor);
      scenicHorizon.updateSolarLighting(
        sunDirection,
        sunColor,
        skyBottomColor,
        fogColor,
        goldenFactor
      );
    },
    applyPalette(nextTheme: DioramaPaletteTheme): void {
      bosqueWater.applyPalette(nextTheme);
      waterfallSplash.applyPalette(nextTheme);
      senderoAquatic.applyPalette(nextTheme);
      senderoPedestal.applyPalette(resolveSenderoPedestalPalette(nextTheme));
      cozyForestDetails.applyPalette(nextTheme);
      overlookBenches.applyPalette(nextTheme);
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
        otonalCanopies.count +
        floridoCanopies.count +
        frutalCanopies.count +
        pineCanopies.count +
        boulders.count +
        cairnInst.count +
        grassTufts.count +
        cozyForestDetails.getInstanceCount()
      );
    },
    dispose(): void {
      // Scoped resources disposed cleanly by WorldSceneManager
    },
  };
}
