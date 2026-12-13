/**
 * Deformed Non-Circular Procedural 3D World Zone Builder — Stage E28.
 *
 * Renders any `WorldMapBlueprint` (across all 6 topologies, 4 variable sizes,
 * multi-tier elevations, carved rivers, houses, workshop, fences, animals, and trees)
 * strictly under `docs/design/ESTANDAR_ISLAS_Y_ZONAS.md` (< 150 DC, 0 leaks, strict matte PBR).
 */

import * as THREE from 'three';
import {
  COZY_BALANCED_SPRING_PALETTE,
  COZY_FLORAL_ACCENT_TOKENS,
  computeCozyPathEdgeBlend,
  sampleCozyRegionalField,
} from '../../core/cozyTerrainPalette';
import type { RenderQualityPreset } from '../../core/engineBenchmark';
import type { PrimaryAgentSlug } from '../../core/saveMigrations';
import type { ExtendedWorldZoneId } from '../../core/territoryAtlas';
import {
  computeGeneratedGroundHeight,
  computeGeneratedGroundSlope,
  computeSafeSpawnForBlueprint,
  getRiverProximity,
  isPointNearAnyPath,
  mapUnitDiskToWorld,
  solveGeneratedWorldLayout,
  WORLD_SIZE_SPECS,
  type SolvedGeneratedWorldLayout,
  type WorldBiomeKind,
  type WorldMapBlueprint,
} from '../../core/worldGenerator';
import type { WorldZoneId } from '../../core/worldManifest';
import type { WorldStudioLayerVisibility } from '../../core/worldStudioState';
import {
  generateCozyRuralFloraAndDetails,
  type CozyFloraAndDetailsHandle,
} from '../cozyEnvironmentBuilder';
import {
  buildCozyFloatingPedestal,
  createDefaultCozyPedestalPalette,
  type CozyFloatingPedestalPalette,
} from '../cozyFloatingPedestal';
import { applyCozyPainterlySurface } from '../cozySurfaceMaterials';
import {
  buildHighAltitudeClouds,
  buildScenicArenalHorizon,
  mergeStaticGeometries,
  type DioramaPaletteTheme,
} from '../dioramaProps';
import { createBeveledBoxGeometry } from '../mitoRigBuilder';
import { buildPrimaryRig, type PrimaryRigHandle } from '../primaryRigFactory';
import { buildThemedPortal, type ThemedPortalTheme } from '../themedPortalBuilder';
import {
  buildGeneratedAnimalsGroup,
  buildGeneratedArchitectureGroup,
  buildGeneratedFencesGroup,
  buildGeneratedPathFlagstones,
  buildGeneratedRiversGroup,
  buildGeneratedVegetationGroup,
  buildGeneratedVillagePropsGroup,
  resolveBiomeAssetColors,
} from '../worldGeneratorAssets';
import type { WorldZoneInstance, ZoneBuildContext } from './types';

interface BiomeTerrainSpec {
  readonly groundPalette: readonly [string, string, string, string];
  readonly pathPalette: readonly [string, string, string];
  readonly slopeRockPalette: readonly [string, string];
  readonly riverbedPalette: readonly [string, string];
  readonly rimHex: string;
  readonly cliffHex: string;
  readonly monumentHex: string;
  readonly accentHex: string;
  readonly portalTheme: ThemedPortalTheme;
}

const BIOME_TERRAIN_SPECS: Readonly<Record<WorldBiomeKind, BiomeTerrainSpec>> = {
  breeze_plaza: {
    groundPalette: [
      COZY_BALANCED_SPRING_PALETTE.meadowGreen,
      COZY_BALANCED_SPRING_PALETTE.warmGreen,
      COZY_BALANCED_SPRING_PALETTE.oliveGreen,
      COZY_BALANCED_SPRING_PALETTE.dryGrassOchre,
    ],
    pathPalette: [
      COZY_BALANCED_SPRING_PALETTE.ochreEarth,
      COZY_BALANCED_SPRING_PALETTE.ochreEarthLight,
      '#c39356',
    ],
    slopeRockPalette: ['#8b8072', '#776d61'],
    riverbedPalette: ['#7e715d', '#6d6252'],
    rimHex: '#639b3e',
    cliffHex: '#9d6647',
    monumentHex: '#e5dfd1',
    accentHex: '#4ab5aa',
    portalTheme: 'village_breeze',
  },
  vector_peaks: {
    groundPalette: ['#b88352', '#a87446', '#c5905f', '#9c683d'],
    pathPalette: ['#d8c4a0', '#ccb690', '#e0ceab'],
    slopeRockPalette: ['#755947', '#664c3c'],
    riverbedPalette: ['#6e5646', '#5e493b'],
    rimHex: '#8d5b35',
    cliffHex: '#6b4732',
    monumentHex: '#59656f',
    accentHex: '#e76f51',
    portalTheme: 'forest_crystal',
  },
  glacial_valley: {
    groundPalette: ['#c8dce8', '#b7d0e0', '#d6e7f0', '#a9c4d6'],
    pathPalette: ['#8fa7b8', '#819aac', '#9cb3c2'],
    slopeRockPalette: ['#6c7e91', '#5d6e80'],
    riverbedPalette: ['#657c91', '#576d80'],
    rimHex: '#89a8bd',
    cliffHex: '#5c6f82',
    monumentHex: '#d7e6f2',
    accentHex: '#5b8ec9',
    portalTheme: 'forest_crystal',
  },
  thermo_forge: {
    groundPalette: ['#8c5642', '#7d4a38', '#9c624b', '#6f4030'],
    pathPalette: ['#b89d82', '#ab8f74', '#c4aa90'],
    slopeRockPalette: ['#5c433b', '#4d3730'],
    riverbedPalette: ['#54413b', '#473631'],
    rimHex: '#663a2c',
    cliffHex: '#4d2d24',
    monumentHex: '#5c5552',
    accentHex: '#f4a261',
    portalTheme: 'forest_crystal',
  },
  synaptic_isle: {
    groundPalette: ['#526685', '#475a78', '#5e7394', '#3d4f6b'],
    pathPalette: ['#b8c1d1', '#aab4c6', '#c4cddb'],
    slopeRockPalette: ['#4a526b', '#3e455c'],
    riverbedPalette: ['#44526b', '#39465c'],
    rimHex: '#394863',
    cliffHex: '#363b4f',
    monumentHex: '#c8cfde',
    accentHex: '#7c5cbf',
    portalTheme: 'forest_crystal',
  },
  fractal_garden: {
    groundPalette: ['#489688', '#3c8578', '#54a697', '#35786c'],
    pathPalette: ['#d2c9a9', '#c7bd9d', '#dcd3b5'],
    slopeRockPalette: ['#5c7073', '#4e6163'],
    riverbedPalette: ['#576e6b', '#495e5b'],
    rimHex: '#2f6e62',
    cliffHex: '#4c5c63',
    monumentHex: '#dce3e0',
    accentHex: '#eab308',
    portalTheme: 'forest_crystal',
  },
  silence_citadel: {
    groundPalette: ['#575d69', '#4c525e', '#626975', '#434854'],
    pathPalette: ['#969ca8', '#89909c', '#a3a9b5'],
    slopeRockPalette: ['#3d424d', '#333740'],
    riverbedPalette: ['#3b424d', '#313740'],
    rimHex: '#3b404a',
    cliffHex: '#2d313a',
    monumentHex: '#3f4552',
    accentHex: '#94a3b8',
    portalTheme: 'ruined_abandoned',
  },
};

function signedDistToGeneratedPaths(
  paths: SolvedGeneratedWorldLayout['paths'],
  x: number,
  z: number
): number {
  let best = Number.POSITIVE_INFINITY;
  for (const path of paths) {
    const pts = path.points;
    for (let i = 0; i < pts.length - 1; i += 1) {
      const a = pts[i];
      const b = pts[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const lenSq = dx * dx + dz * dz;
      const t =
        lenSq > 1e-6
          ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / lenSq))
          : 0;
      const d = Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t)) - path.halfWidth;
      if (d < best) best = d;
    }
  }
  return best;
}

function isInsideRimPolygon(
  x: number,
  z: number,
  rimPoints: readonly THREE.Vector3[],
  edgeMargin: number
): boolean {
  let inside = false;
  let minEdgeDist = Number.POSITIVE_INFINITY;
  const n = rimPoints.length;
  for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
    const pi = rimPoints[i];
    const pj = rimPoints[j];
    const intersect =
      pi.z > z !== pj.z > z &&
      x < ((pj.x - pi.x) * (z - pi.z)) / (pj.z - pi.z + 1e-9) + pi.x;
    if (intersect) inside = !inside;

    const dx = pj.x - pi.x;
    const dz = pj.z - pi.z;
    const lenSq = dx * dx + dz * dz;
    const t =
      lenSq > 1e-6
        ? Math.max(0, Math.min(1, ((x - pi.x) * dx + (z - pi.z) * dz) / lenSq))
        : 0;
    const d = Math.hypot(x - (pi.x + dx * t), z - (pi.z + dz * t));
    if (d < minEdgeDist) minEdgeDist = d;
  }
  return inside && minEdgeDist >= edgeMargin;
}

function buildDeformedHexTerrain(
  blueprint: WorldMapBlueprint,
  layout: SolvedGeneratedWorldLayout,
  spec: BiomeTerrainSpec
): {
  readonly geometry: THREE.BufferGeometry;
  readonly rimPoints: readonly THREE.Vector3[];
} {
  const rings = WORLD_SIZE_SPECS[blueprint.sizeTier].hexRings;
  const positions: number[] = [];
  const indices: number[] = [];
  const ringNodes: THREE.Vector3[][] = [];
  const ringStarts: number[] = [0];

  const c0 = mapUnitDiskToWorld(blueprint, 0, 0);
  const center = new THREE.Vector3(
    c0.x,
    computeGeneratedGroundHeight(blueprint, c0.x, c0.z),
    c0.z
  );
  positions.push(center.x, center.y, center.z);
  ringNodes.push([center]);

  for (let r = 1; r <= rings; r += 1) {
    ringStarts.push(positions.length / 3);
    const count = 6 * r;
    const normR = r / rings;
    const nodes: THREE.Vector3[] = [];
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2;
      const u = Math.cos(angle) * normR;
      const v = Math.sin(angle) * normR;
      const wp = mapUnitDiskToWorld(blueprint, u, v);
      const wy = computeGeneratedGroundHeight(blueprint, wp.x, wp.z);
      positions.push(wp.x, wy, wp.z);
      nodes.push(new THREE.Vector3(wp.x, wy, wp.z));
    }
    ringNodes.push(nodes);
  }

  for (let i = 0; i < 6; i += 1) {
    indices.push(0, 1 + ((i + 1) % 6), 1 + i);
  }
  for (let r = 1; r < rings; r += 1) {
    const innerStart = ringStarts[r];
    const outerStart = ringStarts[r + 1];
    const innerLen = 6 * r;
    const outerLen = 6 * (r + 1);
    for (let sector = 0; sector < 6; sector += 1) {
      for (let step = 0; step < r; step += 1) {
        const i0 = innerStart + ((sector * r + step) % innerLen);
        const i1 = innerStart + ((sector * r + step + 1) % innerLen);
        const o0 = outerStart + ((sector * (r + 1) + step) % outerLen);
        const o1 = outerStart + ((sector * (r + 1) + step + 1) % outerLen);
        const o2 = outerStart + ((sector * (r + 1) + step + 2) % outerLen);
        indices.push(i0, o1, o0);
        indices.push(i0, i1, o1);
        if (step === r - 1) {
          indices.push(i1, o2, o1);
        }
      }
    }
  }

  // Smooth indexed Cozy Low Poly ground surface with continuous organic biome & path-edge gradients
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const cBase = new THREE.Color(spec.groundPalette[0]);
  const cWarm = new THREE.Color(spec.groundPalette[1]);
  const cOlive = new THREE.Color(spec.groundPalette[2]);
  const cDry = new THREE.Color(spec.groundPalette[3]);
  const cPath = new THREE.Color(spec.pathPalette[0]);
  const cPathLight = new THREE.Color(spec.pathPalette[1]);
  const cSlope = new THREE.Color(spec.slopeRockPalette[0]);
  const cRiverBed = new THREE.Color(spec.riverbedPalette[0]);
  const cTmp = new THREE.Color();
  const seedOff = (blueprint.seed % 997) * 0.031;

  for (let v = 0; v < posAttr.count; v += 1) {
    const vx = posAttr.getX(v);
    const vz = posAttr.getZ(v);
    const reg = sampleCozyRegionalField(vx, vz, seedOff);

    cTmp.copy(cBase);
    cTmp.lerp(cWarm, reg.sunlit * 0.58);
    cTmp.lerp(cOlive, reg.olive * 0.52);
    cTmp.lerp(cDry, reg.dryOchre * 0.48);

    const slope = computeGeneratedGroundSlope(blueprint, vx, vz);
    if (slope > 0.44) {
      const slopeT = Math.min(1, (slope - 0.44) / 0.28);
      cTmp.lerp(cSlope, slopeT * 0.85);
    }

    const pathSigned = signedDistToGeneratedPaths(layout.paths, vx, vz);
    const activePathStyle = blueprint.paths?.style ?? 'cobble';
    const pathBlend = computeCozyPathEdgeBlend(
      pathSigned,
      reg.edgeNoise,
      activePathStyle === 'dirt' ? 'secondary' : 'primary'
    );
    if (pathBlend.dryRimBlend > 0.01) {
      cTmp.lerp(
        activePathStyle === 'mossy_cobble' ? cOlive : cDry,
        pathBlend.dryRimBlend * 0.55
      );
    }
    if (pathBlend.soilBlend > 0.01) {
      const pathTone = cPath.clone().lerp(cPathLight, reg.sunlit * 0.45);
      if (activePathStyle === 'mossy_cobble') {
        pathTone.lerp(
          new THREE.Color(COZY_FLORAL_ACCENT_TOKENS.mossyCobbleGreen),
          0.38 + reg.olive * 0.24
        );
      }
      cTmp.lerp(
        pathTone,
        pathBlend.soilBlend * (activePathStyle === 'mossy_cobble' ? 0.84 : 0.92)
      );
    }

    const riverProx = getRiverProximity(blueprint, vx, vz);
    if (riverProx.inChannel) {
      cTmp.lerp(cRiverBed, 0.92);
    }

    colors[v * 3] = cTmp.r;
    colors[v * 3 + 1] = cTmp.g;
    colors[v * 3 + 2] = cTmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  return { geometry: geo, rimPoints: ringNodes[rings] };
}

function resolveGeneratedPedestalPalette(
  spec: BiomeTerrainSpec,
  activeTheme: DioramaPaletteTheme
): CozyFloatingPedestalPalette {
  const cliffBase = new THREE.Color(spec.cliffHex);
  const strata0 = `#${cliffBase
    .clone()
    .lerp(new THREE.Color(activeTheme.strataColors[0] ?? spec.cliffHex), 0.45)
    .getHexString()}`;
  const strata1 = `#${cliffBase
    .clone()
    .multiplyScalar(0.86)
    .lerp(new THREE.Color(activeTheme.strataColors[1] ?? spec.cliffHex), 0.4)
    .getHexString()}`;
  const strata2 = `#${cliffBase
    .clone()
    .multiplyScalar(0.72)
    .lerp(new THREE.Color(activeTheme.strataColors[2] ?? spec.cliffHex), 0.35)
    .getHexString()}`;
  const strata3 = `#${cliffBase
    .clone()
    .multiplyScalar(0.58)
    .lerp(new THREE.Color(activeTheme.strataColors[3] ?? spec.cliffHex), 0.35)
    .getHexString()}`;
  return createDefaultCozyPedestalPalette({
    turfTopHex: spec.groundPalette[1],
    turfMidHex: spec.groundPalette[0],
    turfShadeHex: spec.rimHex,
    vineLeafHex: spec.rimHex,
    strataHexes: [strata0, strata1, strata2, strata3],
    crystalAccentHex: spec.portalTheme === 'forest_crystal' ? spec.accentHex : undefined,
  });
}

export interface BuildGeneratedWorldZoneOptions {
  readonly zoneId: WorldZoneId;
  readonly blueprint: WorldMapBlueprint;
  readonly connectedZones?: readonly ExtendedWorldZoneId[];
  readonly primaryEncounterId?: PrimaryAgentSlug;
  readonly ctx: ZoneBuildContext;
}

export function buildGeneratedWorldZone(
  options: BuildGeneratedWorldZoneOptions
): WorldZoneInstance {
  const { zoneId, blueprint, connectedZones = [], primaryEncounterId, ctx } = options;
  const { assetManager, scopeId, theme, quality } = ctx;

  const spec = BIOME_TERRAIN_SPECS[blueprint.biome];
  const assetColors = resolveBiomeAssetColors(blueprint.biome, blueprint.customPalette);
  const layout = solveGeneratedWorldLayout(blueprint, connectedZones);
  const groundHeightAt = (x: number, z: number) =>
    computeGeneratedGroundHeight(blueprint, x, z);

  const root = new THREE.Group();
  root.name = `zone_generated_${zoneId}`;

  // Semantic Layer Containers for instant live toggling in World Studio
  const terrainLayer = new THREE.Group();
  terrainLayer.name = 'layer_terrain';
  const vegetationLayer = new THREE.Group();
  vegetationLayer.name = 'layer_vegetation';
  const structuresLayer = new THREE.Group();
  structuresLayer.name = 'layer_structures';
  const gameplayLayer = new THREE.Group();
  gameplayLayer.name = 'layer_gameplay';
  root.add(terrainLayer, vegetationLayer, structuresLayer, gameplayLayer);

  // 1. Deformed Non-Circular Terrain + Watertight 360° Rim Lip & Cliff Skirt
  const { geometry: terrainGeo, rimPoints } = buildDeformedHexTerrain(
    blueprint,
    layout,
    spec
  );
  const generatedTerrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
    flatShading: false,
  });
  const isGrassyBiome =
    blueprint.biome === 'breeze_plaza' || blueprint.biome === 'fractal_garden';
  applyCozyPainterlySurface(
    generatedTerrainMat,
    isGrassyBiome ? 'cozy_meadow' : 'cozy_dirt_path',
    { detailStrength: isGrassyBiome ? 0.92 : 0.8 }
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, generatedTerrainMat);
  terrainMesh.name = 'generated_terrain_surface';
  terrainMesh.receiveShadow = true;
  terrainLayer.add(terrainMesh);
  assetManager.trackInScope(scopeId, terrainMesh);

  const hasWaterfallOutlet = blueprint.river.mode !== 'none' && blueprint.river.waterfall;
  const cozyPedestal = buildCozyFloatingPedestal({
    rimPoints,
    seed: (blueprint.seed ^ 0x3b71) >>> 0,
    includeCliffSpire: true,
    floralVines: isGrassyBiome,
    underShardCount: 10,
    depthScale: WORLD_SIZE_SPECS[blueprint.sizeTier].baseRadius / 28,
    palette: resolveGeneratedPedestalPalette(spec, theme),
    shouldSkipRimPoint: hasWaterfallOutlet
      ? (x, z) => getRiverProximity(blueprint, x, z).inChannel
      : undefined,
    overhangMeshName: 'generated_cozy_rim_overhang',
    cliffMeshName: 'generated_cozy_cliff_spire',
    shardsMeshName: 'generated_cozy_under_shards',
  });
  terrainLayer.add(cozyPedestal.group);
  assetManager.trackInScope(scopeId, cozyPedestal.group);

  // 2. Scenic Horizon & Clouds (always visible backdrop)
  const scenicHorizon = buildScenicArenalHorizon(theme);
  const skyClouds = buildHighAltitudeClouds(theme);
  root.add(scenicHorizon.group, skyClouds.group);
  assetManager.trackInScope(scopeId, scenicHorizon.group);
  assetManager.trackInScope(scopeId, skyClouds.group);

  // 3. Central Biome Beacon Monument & Spawn Pad Medallion (Gameplay Layer)
  const hubPt = mapUnitDiskToWorld(blueprint, 0, 0);
  const centerY = groundHeightAt(hubPt.x, hubPt.z);
  const plinth = createBeveledBoxGeometry(3.2, 1.35, 3.2, 0.1);
  plinth.translate(hubPt.x, centerY + 0.12, hubPt.z);
  const pillar = createBeveledBoxGeometry(1.3, 2.7, 1.3, 0.08);
  pillar.translate(hubPt.x, centerY + 1.9, hubPt.z);
  const monumentMesh = new THREE.Mesh(
    mergeStaticGeometries([plinth, pillar]),
    new THREE.MeshStandardMaterial({
      color: spec.monumentHex,
      roughness: 0.86,
      metalness: 0.06,
      flatShading: true,
    })
  );
  monumentMesh.castShadow = true;
  monumentMesh.receiveShadow = true;
  gameplayLayer.add(monumentMesh);
  assetManager.trackInScope(scopeId, monumentMesh);

  const beaconCrystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.54, 0),
    new THREE.MeshStandardMaterial({
      color: spec.accentHex,
      roughness: 0.78,
      metalness: 0.08,
      flatShading: true,
    })
  );
  beaconCrystal.position.set(hubPt.x, centerY + 3.9, hubPt.z);
  beaconCrystal.castShadow = true;
  gameplayLayer.add(beaconCrystal);
  assetManager.trackInScope(scopeId, beaconCrystal);

  const safeSpawn = computeSafeSpawnForBlueprint(blueprint);
  const spawnPad = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.25, 0.12, 8),
    new THREE.MeshStandardMaterial({
      color: spec.accentHex,
      roughness: 0.82,
      metalness: 0.06,
      flatShading: true,
    })
  );
  spawnPad.position.set(safeSpawn.x, safeSpawn.y + 0.02, safeSpawn.z);
  spawnPad.receiveShadow = true;
  gameplayLayer.add(spawnPad);
  assetManager.trackInScope(scopeId, spawnPad);

  // Optional Resident Primary Rig on Canonical Encounter Islands
  let residentRig: PrimaryRigHandle | null = null;
  if (primaryEncounterId) {
    residentRig = buildPrimaryRig(primaryEncounterId);
    const rx = hubPt.x + 2.4;
    const rz = hubPt.z + 2.4;
    residentRig.root.position.set(rx, groundHeightAt(rx, rz), rz);
    residentRig.root.rotation.y = -0.45;
    gameplayLayer.add(residentRig.root);
  }

  // 4. Path Flagstones & Curbs settled onto slopes (Terrain Layer)
  const flagstonesMesh = buildGeneratedPathFlagstones(
    layout.paths,
    groundHeightAt,
    layout,
    assetColors,
    blueprint.paths?.style ?? 'cobble'
  );
  if (flagstonesMesh) {
    terrainLayer.add(flagstonesMesh);
    assetManager.trackInScope(scopeId, flagstonesMesh);
  }

  // 5. Themed 3D Portals (Gameplay Layer)
  const portals = layout.portals.map((p) => {
    const portal = buildThemedPortal({
      id: `portal_${zoneId}_to_${p.targetZoneId}`,
      theme: spec.portalTheme,
      x: p.x,
      y: p.y - 0.04,
      z: p.z,
      rotY: p.rotY,
      scale: 0.94,
      groundHeightAt,
    });
    gameplayLayer.add(portal.group);
    assetManager.trackInScope(scopeId, portal.group);
    return portal;
  });

  // 6. Rivers (Terrain Layer) & Arched Bridges (Structures Layer)
  const riverSystem = buildGeneratedRiversGroup(
    layout.rivers,
    layout.bridges,
    assetColors,
    theme,
    blueprint.biome
  );
  if (riverSystem.waterGroup.children.length > 0) {
    terrainLayer.add(riverSystem.waterGroup);
    assetManager.trackInScope(scopeId, riverSystem.waterGroup);
  }
  if (riverSystem.bridgesGroup.children.length > 0) {
    structuresLayer.add(riverSystem.bridgesGroup);
    assetManager.trackInScope(scopeId, riverSystem.bridgesGroup);
  }

  // 7. Varied Houses, 3D Workshop & Village Life Props (Structures Layer)
  const isValidRuralSpot = (x: number, z: number, clearance: number): boolean => {
    if (!isInsideRimPolygon(x, z, rimPoints, 1.35 + clearance)) return false;
    if (isPointNearAnyPath(layout.paths, x, z, clearance + 0.25)) return false;
    if (getRiverProximity(blueprint, x, z).inChannel) return false;
    if (computeGeneratedGroundSlope(blueprint, x, z) > 0.56) return false;
    if (Math.hypot(x - hubPt.x, z - hubPt.z) < 3.4 + clearance) return false;
    for (const h of layout.houses) {
      const minHouseDist = Math.max(h.width, h.depth) * 0.5 + 0.55;
      if (Math.hypot(x - h.x, z - h.z) < minHouseDist) return false;
    }
    if (
      layout.workshop &&
      Math.hypot(x - layout.workshop.x, z - layout.workshop.z) < 3.6 + clearance
    ) {
      return false;
    }
    for (const p of layout.portals) {
      if (Math.hypot(x - p.x, z - p.z) < 3.2 + clearance) return false;
    }
    return true;
  };

  const architecture = buildGeneratedArchitectureGroup(
    layout.houses,
    layout.workshop,
    assetColors,
    {
      biome: blueprint.biome,
      groundHeightAt,
      animals: layout.animals,
      isValidRuralSpot,
      seed: blueprint.seed,
    }
  );
  architecture.applyPalette(theme);
  if (architecture.group.children.length > 0) {
    structuresLayer.add(architecture.group);
    assetManager.trackInScope(scopeId, architecture.group);
  }

  const villagePropsGroup = buildGeneratedVillagePropsGroup(
    layout.villageProps,
    assetColors
  );
  if (villagePropsGroup.children.length > 0) {
    structuresLayer.add(villagePropsGroup);
    assetManager.trackInScope(scopeId, villagePropsGroup);
  }

  // 8. Pasture Fences & Dry-Stone Walls (Structures Layer)
  const fencesGroup = buildGeneratedFencesGroup(
    layout.fences,
    groundHeightAt,
    assetColors
  );
  if (fencesGroup.children.length > 0) {
    structuresLayer.add(fencesGroup);
    assetManager.trackInScope(scopeId, fencesGroup);
  }

  // 9. Procedural Animals (Gameplay Layer)
  const animalsHandle = buildGeneratedAnimalsGroup(layout.animals);
  if (animalsHandle.group.children.length > 0) {
    gameplayLayer.add(animalsHandle.group);
    assetManager.trackInScope(scopeId, animalsHandle.group);
  }

  // 10. Multi-Species Trees, Bushes, Fallen Logs & Rocks (Vegetation Layer)
  const vegetation = buildGeneratedVegetationGroup(
    layout.trees,
    layout.rocks,
    blueprint.biome,
    assetColors,
    quality
  );
  vegetationLayer.add(vegetation.group);
  assetManager.trackInScope(scopeId, vegetation.group);

  // 10b. Reusable Cozy Rural Flora & Ambient Details for rural/garden biomes (<= 6 DC)
  let cozyFlora: CozyFloraAndDetailsHandle | null = null;
  if (blueprint.biome === 'breeze_plaza' || blueprint.biome === 'fractal_garden') {
    const baseRadius = WORLD_SIZE_SPECS[blueprint.sizeTier].baseRadius;
    cozyFlora = generateCozyRuralFloraAndDetails({
      radius: baseRadius * 0.96,
      heightAt: groundHeightAt,
      isValidMeadowSpot: (x, z, clearance) => {
        if (!isInsideRimPolygon(x, z, rimPoints, 1.35 + clearance)) return false;
        if (isPointNearAnyPath(layout.paths, x, z, clearance + 0.3)) return false;
        if (getRiverProximity(blueprint, x, z).inChannel) return false;
        if (computeGeneratedGroundSlope(blueprint, x, z) > 0.56) return false;
        if (Math.hypot(x - hubPt.x, z - hubPt.z) < 3.6 + clearance) return false;
        for (const h of layout.houses) {
          if (Math.hypot(x - h.x, z - h.z) < 3.4 + clearance) return false;
        }
        if (
          layout.workshop &&
          Math.hypot(x - layout.workshop.x, z - layout.workshop.z) < 4.2 + clearance
        ) {
          return false;
        }
        return true;
      },
      densityScale: 0.45,
      seed: (blueprint.seed ^ 0x51a7) >>> 0,
      quality,
      theme,
    });
    vegetationLayer.add(cozyFlora.group);
    assetManager.trackInScope(scopeId, cozyFlora.group);
  }

  return {
    zoneId,
    root,
    groundHeightAt,
    update(dt: number, elapsed: number, reducedMotion: boolean): void {
      if (reducedMotion) {
        residentRig?.update(elapsed, true);
        return;
      }
      for (const p of portals) {
        p.update(elapsed, reducedMotion);
      }
      beaconCrystal.rotation.y = elapsed * 0.85;
      beaconCrystal.position.y = centerY + 3.9 + Math.sin(elapsed * 2.1) * 0.16;
      residentRig?.update(elapsed, false);
      architecture.update(elapsed, reducedMotion);
      riverSystem.update(elapsed, reducedMotion);
      animalsHandle.update(dt, elapsed, reducedMotion);
      cozyPedestal.update(elapsed, reducedMotion);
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
      architecture.updateSolarLighting(
        sunDirection,
        sunColor,
        skyBottomColor,
        goldenFactor
      );
      riverSystem.updateSolarLighting(
        sunDirection,
        sunColor,
        skyBottomColor,
        fogColor,
        goldenFactor
      );
      scenicHorizon.updateSolarLighting(
        sunDirection,
        sunColor,
        skyBottomColor,
        fogColor,
        goldenFactor
      );
    },
    setLayerVisibility(layers: WorldStudioLayerVisibility): void {
      terrainLayer.visible = layers.terrain;
      vegetationLayer.visible = layers.vegetation;
      structuresLayer.visible = layers.structures;
      gameplayLayer.visible = layers.gameplay;
    },
    applyPalette(nextTheme: DioramaPaletteTheme): void {
      architecture.applyPalette(nextTheme);
      cozyPedestal.applyPalette(resolveGeneratedPedestalPalette(spec, nextTheme));
      riverSystem.applyPalette(nextTheme);
      scenicHorizon.applyPalette(nextTheme);
      skyClouds.applyPalette(nextTheme);
      animalsHandle.applyPalette(nextTheme);
      cozyFlora?.applyPalette(nextTheme);
    },
    applyQuality(nextQuality: RenderQualityPreset): void {
      vegetation.applyQuality(nextQuality);
      cozyFlora?.applyQuality(nextQuality);
      scenicHorizon.applyQuality?.(nextQuality);
    },
    getInstanceCount(): number {
      return (
        vegetation.getInstanceCount() +
        animalsHandle.instanceCount +
        (cozyFlora?.getInstanceCount() ?? 0)
      );
    },
    dispose(): void {
      residentRig?.dispose();
    },
  };
}
