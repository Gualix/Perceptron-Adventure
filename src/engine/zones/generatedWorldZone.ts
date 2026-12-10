/**
 * Deformed Non-Circular Procedural 3D World Zone Builder — Stage E28.
 *
 * Renders any `WorldMapBlueprint` (across all 6 topologies, 4 variable sizes,
 * multi-tier elevations, carved rivers, houses, workshop, fences, animals, and trees)
 * strictly under `docs/design/ESTANDAR_ISLAS_Y_ZONAS.md` (< 150 DC, 0 leaks, strict matte PBR).
 */

import * as THREE from 'three';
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
    groundPalette: ['#5ba653', '#4f994a', '#68b25d', '#478b43'],
    pathPalette: ['#d5c5a1', '#cab993', '#dfd0ae'],
    slopeRockPalette: ['#7e7468', '#6f665b'],
    riverbedPalette: ['#7d705c', '#6c6252'],
    rimHex: '#43853f',
    cliffHex: '#7d624c',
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

function buildDeformedHexTerrain(
  blueprint: WorldMapBlueprint,
  layout: SolvedGeneratedWorldLayout,
  spec: BiomeTerrainSpec
): {
  readonly geometry: THREE.BufferGeometry;
  readonly rimPoints: readonly THREE.Vector3[];
} {
  const rings = WORLD_SIZE_SPECS[blueprint.sizeTier].hexRings;
  const vertices: number[] = [];
  const ringNodes: THREE.Vector3[][] = [];

  const c0 = mapUnitDiskToWorld(blueprint, 0, 0);
  const center = new THREE.Vector3(
    c0.x,
    computeGeneratedGroundHeight(blueprint, c0.x, c0.z),
    c0.z
  );
  ringNodes.push([center]);

  for (let r = 1; r <= rings; r += 1) {
    const count = 6 * r;
    const normR = r / rings;
    const nodes: THREE.Vector3[] = [];
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2;
      const u = Math.cos(angle) * normR;
      const v = Math.sin(angle) * normR;
      const wp = mapUnitDiskToWorld(blueprint, u, v);
      nodes.push(
        new THREE.Vector3(wp.x, computeGeneratedGroundHeight(blueprint, wp.x, wp.z), wp.z)
      );
    }
    ringNodes.push(nodes);
  }

  const pushTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    vertices.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };

  const r1 = ringNodes[1];
  for (let i = 0; i < 6; i += 1) {
    pushTri(center, r1[(i + 1) % 6], r1[i]);
  }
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

  const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const cTmp = new THREE.Color();

  for (let i = 0; i < posAttr.count; i += 3) {
    const cx = (posAttr.getX(i) + posAttr.getX(i + 1) + posAttr.getX(i + 2)) / 3;
    const cz = (posAttr.getZ(i) + posAttr.getZ(i + 1) + posAttr.getZ(i + 2)) / 3;
    const hash = Math.abs(
      Math.floor(Math.sin(cx * 12.9898 + cz * 78.233 + blueprint.seed) * 43758.5453)
    );

    const riverProx = getRiverProximity(blueprint, cx, cz);
    if (riverProx.inChannel) {
      cTmp.set(spec.riverbedPalette[hash % spec.riverbedPalette.length]);
    } else if (isPointNearAnyPath(layout.paths, cx, cz)) {
      cTmp.set(spec.pathPalette[hash % spec.pathPalette.length]);
    } else if (computeGeneratedGroundSlope(blueprint, cx, cz) > 0.64) {
      cTmp.set(spec.slopeRockPalette[hash % spec.slopeRockPalette.length]);
    } else {
      cTmp.set(spec.groundPalette[hash % spec.groundPalette.length]);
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

function buildWatertightNonCircularCliff(rimPoints: readonly THREE.Vector3[]): {
  readonly lipGeo: THREE.BufferGeometry;
  readonly cliffGeo: THREE.BufferGeometry;
} {
  const n = rimPoints.length;
  let centroidX = 0;
  let centroidZ = 0;
  let minRimY = Infinity;
  for (const p of rimPoints) {
    centroidX += p.x;
    centroidZ += p.z;
    if (p.y < minRimY) minRimY = p.y;
  }
  centroidX /= n || 1;
  centroidZ /= n || 1;

  const lipVerts: number[] = [];
  const cliffVerts: number[] = [];
  const push = (arr: number[], a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    arr.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };

  const bot = new THREE.Vector3(centroidX, minRimY - 10.8, centroidZ);

  for (let i = 0; i < n; i += 1) {
    const p0 = rimPoints[i];
    const p1 = rimPoints[(i + 1) % n];

    const out0x = centroidX + (p0.x - centroidX) * 1.015;
    const out0z = centroidZ + (p0.z - centroidZ) * 1.015;
    const out1x = centroidX + (p1.x - centroidX) * 1.015;
    const out1z = centroidZ + (p1.z - centroidZ) * 1.015;

    const l0 = new THREE.Vector3(out0x, p0.y - 0.58, out0z);
    const l1 = new THREE.Vector3(out1x, p1.y - 0.58, out1z);
    push(lipVerts, p0, p1, l1);
    push(lipVerts, p0, l1, l0);

    const mid0 = new THREE.Vector3(
      centroidX + (p0.x - centroidX) * 0.86,
      minRimY - 3.6 - (i % 3) * 0.45,
      centroidZ + (p0.z - centroidZ) * 0.86
    );
    const mid1 = new THREE.Vector3(
      centroidX + (p1.x - centroidX) * 0.86,
      minRimY - 3.6 - ((i + 1) % 3) * 0.45,
      centroidZ + (p1.z - centroidZ) * 0.86
    );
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
  const terrainMesh = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.03,
      flatShading: true,
    })
  );
  terrainMesh.name = 'generated_terrain_surface';
  terrainMesh.receiveShadow = true;
  terrainLayer.add(terrainMesh);
  assetManager.trackInScope(scopeId, terrainMesh);

  const { lipGeo, cliffGeo } = buildWatertightNonCircularCliff(rimPoints);
  const lipMesh = new THREE.Mesh(
    lipGeo,
    new THREE.MeshStandardMaterial({
      color: spec.rimHex,
      roughness: 0.9,
      metalness: 0.03,
      flatShading: true,
    })
  );
  const cliffMesh = new THREE.Mesh(
    cliffGeo,
    new THREE.MeshStandardMaterial({
      color: spec.cliffHex,
      roughness: 0.92,
      metalness: 0.04,
      flatShading: true,
    })
  );
  lipMesh.receiveShadow = true;
  cliffMesh.castShadow = true;
  cliffMesh.receiveShadow = true;
  terrainLayer.add(lipMesh, cliffMesh);
  assetManager.trackInScope(scopeId, lipMesh);
  assetManager.trackInScope(scopeId, cliffMesh);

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
    assetColors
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
  const architecture = buildGeneratedArchitectureGroup(
    layout.houses,
    layout.workshop,
    assetColors
  );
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
    setLayerVisibility(layers: WorldStudioLayerVisibility): void {
      terrainLayer.visible = layers.terrain;
      vegetationLayer.visible = layers.vegetation;
      structuresLayer.visible = layers.structures;
      gameplayLayer.visible = layers.gameplay;
    },
    applyPalette(nextTheme: DioramaPaletteTheme): void {
      scenicHorizon.applyPalette(nextTheme);
      skyClouds.applyPalette(nextTheme);
      animalsHandle.applyPalette(nextTheme);
    },
    applyQuality(nextQuality: RenderQualityPreset): void {
      vegetation.applyQuality(nextQuality);
    },
    getInstanceCount(): number {
      return vegetation.getInstanceCount() + animalsHandle.instanceCount;
    },
    dispose(): void {
      residentRig?.dispose();
    },
  };
}
