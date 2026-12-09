/**
 * Parametric 3D Low Poly Territory Island Builder — Stage E24.
 *
 * Builds all 22 non-handcrafted locations across the 5 Territories strictly under
 * `docs/design/ESTANDAR_ISLAS_Y_ZONAS.md`:
 * - Uniform 14-ring hex-equilateral terrain (`toNonIndexed()`, per-face centroid flat colors, 0 pinwheel)
 * - Shared pure `computeTerritoryGroundHeight(seed, x, z)`
 * - Watertight 360° rim lip & faceted cliff skirt
 * - Biome-specific central monument + instanced trees/crystals/boulders filtered outside paths
 * - Themed 3D portals (`buildThemedPortal`) for every connected zone
 * - Scenic cloud-sea horizon (`buildScenicArenalHorizon` + `buildHighAltitudeClouds`)
 * - Strict matte PBR (`roughness >= 0.78`, `metalness <= 0.1`, 0 emissive), < 150 DC, 0 leaks.
 */

import * as THREE from 'three';
import { QUALITY_PRESETS, type RenderQualityPreset } from '../../core/engineBenchmark';
import { getLocationDossier, type TerritoryBiomeKind } from '../../core/territoryAtlas';
import type { WorldZoneId } from '../../core/worldManifest';
import {
  buildHighAltitudeClouds,
  buildScenicArenalHorizon,
  mergeStaticGeometries,
  type DioramaPaletteTheme,
} from '../dioramaProps';
import { createBeveledBoxGeometry } from '../mitoRigBuilder';
import { buildPrimaryRig, type PrimaryRigHandle } from '../primaryRigFactory';
import { buildThemedPortal, type ThemedPortalTheme } from '../themedPortalBuilder';
import type { WorldZoneInstance, ZoneBuildContext } from './types';

interface BiomeVisualSpec {
  readonly groundPalette: readonly [string, string, string, string];
  readonly pathPalette: readonly [string, string, string];
  readonly rimHex: string;
  readonly cliffHex: string;
  readonly monumentHex: string;
  readonly accentHex: string;
  readonly foliageHex: string;
  readonly rockHex: string;
  readonly portalTheme: ThemedPortalTheme;
}

const BIOME_SPECS: Readonly<Record<TerritoryBiomeKind, BiomeVisualSpec>> = {
  breeze_plaza: {
    groundPalette: ['#5ba653', '#4f994a', '#68b25d', '#478b43'],
    pathPalette: ['#d5c5a1', '#cab993', '#dfd0ae'],
    rimHex: '#43853f',
    cliffHex: '#7d624c',
    monumentHex: '#e5dfd1',
    accentHex: '#4ab5aa',
    foliageHex: '#3e8c4b',
    rockHex: '#7a8086',
    portalTheme: 'village_breeze',
  },
  vector_peaks: {
    groundPalette: ['#b88352', '#a87446', '#c5905f', '#9c683d'],
    pathPalette: ['#d8c4a0', '#ccb690', '#e0ceab'],
    rimHex: '#8d5b35',
    cliffHex: '#6b4732',
    monumentHex: '#59656f',
    accentHex: '#e76f51',
    foliageHex: '#6c8b4e',
    rockHex: '#6e645c',
    portalTheme: 'forest_crystal',
  },
  glacial_valley: {
    groundPalette: ['#c8dce8', '#b7d0e0', '#d6e7f0', '#a9c4d6'],
    pathPalette: ['#8fa7b8', '#819aac', '#9cb3c2'],
    rimHex: '#89a8bd',
    cliffHex: '#5c6f82',
    monumentHex: '#d7e6f2',
    accentHex: '#5b8ec9',
    foliageHex: '#4c7b8a',
    rockHex: '#6c7c8c',
    portalTheme: 'forest_crystal',
  },
  thermo_forge: {
    groundPalette: ['#8c5642', '#7d4a38', '#9c624b', '#6f4030'],
    pathPalette: ['#b89d82', '#ab8f74', '#c4aa90'],
    rimHex: '#663a2c',
    cliffHex: '#4d2d24',
    monumentHex: '#5c5552',
    accentHex: '#f4a261',
    foliageHex: '#9c6f3b',
    rockHex: '#594e4a',
    portalTheme: 'forest_crystal',
  },
  synaptic_isle: {
    groundPalette: ['#526685', '#475a78', '#5e7394', '#3d4f6b'],
    pathPalette: ['#b8c1d1', '#aab4c6', '#c4cddb'],
    rimHex: '#394863',
    cliffHex: '#363b4f',
    monumentHex: '#c8cfde',
    accentHex: '#7c5cbf',
    foliageHex: '#3b8278',
    rockHex: '#5e6578',
    portalTheme: 'forest_crystal',
  },
  fractal_garden: {
    groundPalette: ['#489688', '#3c8578', '#54a697', '#35786c'],
    pathPalette: ['#d2c9a9', '#c7bd9d', '#dcd3b5'],
    rimHex: '#2f6e62',
    cliffHex: '#4c5c63',
    monumentHex: '#dce3e0',
    accentHex: '#eab308',
    foliageHex: '#3fa384',
    rockHex: '#627378',
    portalTheme: 'forest_crystal',
  },
  silence_citadel: {
    groundPalette: ['#575d69', '#4c525e', '#626975', '#434854'],
    pathPalette: ['#969ca8', '#89909c', '#a3a9b5'],
    rimHex: '#3b404a',
    cliffHex: '#2d313a',
    monumentHex: '#3f4552',
    accentHex: '#94a3b8',
    foliageHex: '#525b66',
    rockHex: '#4a4f59',
    portalTheme: 'ruined_abandoned',
  },
};

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

export function computeTerritoryGroundHeight(seed: number, x: number, z: number): number {
  const phase = (seed % 17) * 0.35;
  const distCenter = Math.hypot(x, z);
  const centralPlateau =
    distCenter < 4.8 ? 0.36 : 0.36 * Math.max(0, 1 - (distCenter - 4.8) / 5.5);
  const wave =
    Math.sin(x * 0.22 + phase) * Math.cos(z * 0.2 - phase * 0.5) * 0.28 +
    Math.cos((x + z) * 0.14 + phase) * 0.14;
  return Number((0.42 + centralPlateau + wave).toFixed(3));
}

function isOnIslandCrossPath(x: number, z: number): boolean {
  if (Math.hypot(x, z) <= 4.2) return true;
  if (Math.abs(x) <= 1.55 && Math.abs(z) <= 15.2) return true;
  if (Math.abs(z) <= 1.55 && Math.abs(x) <= 14.5) return true;
  return false;
}

function buildHexTerrain(
  seed: number,
  spec: BiomeVisualSpec
): {
  readonly geometry: THREE.BufferGeometry;
  readonly rimPoints: readonly THREE.Vector3[];
} {
  const radius = 20.2;
  const rings = 14;
  const vertices: number[] = [];
  const ringNodes: THREE.Vector3[][] = [];

  const center = new THREE.Vector3(0, computeTerritoryGroundHeight(seed, 0, 0), 0);
  ringNodes.push([center]);

  for (let r = 1; r <= rings; r += 1) {
    const count = 6 * r;
    const rad = (r / rings) * radius;
    const nodes: THREE.Vector3[] = [];
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2;
      const x = Math.cos(angle) * rad;
      const z = Math.sin(angle) * rad;
      nodes.push(new THREE.Vector3(x, computeTerritoryGroundHeight(seed, x, z), z));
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
      Math.floor(Math.sin(cx * 12.9898 + cz * 78.233 + seed) * 43758.5453)
    );
    if (isOnIslandCrossPath(cx, cz)) {
      cTmp.set(spec.pathPalette[hash % spec.pathPalette.length]);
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

function buildWatertightCliff(rimPoints: readonly THREE.Vector3[]): {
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

export function buildTerritoryIslandZone(
  zoneId: WorldZoneId,
  ctx: ZoneBuildContext
): WorldZoneInstance {
  const { assetManager, scopeId, theme, quality } = ctx;
  const dossier = getLocationDossier(zoneId);
  const spec = BIOME_SPECS[dossier.biome];
  const rand = seededRandom(dossier.seed * 97 + 13);
  const groundHeightAt = (x: number, z: number) =>
    computeTerritoryGroundHeight(dossier.seed, x, z);

  const root = new THREE.Group();
  root.name = `zone_territory_${zoneId}`;

  // 1. Hex-equilateral terrain + watertight 360° lip & cliff skirt
  const { geometry: terrainGeo, rimPoints } = buildHexTerrain(dossier.seed, spec);
  const terrainMesh = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.03,
      flatShading: true,
    })
  );
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);
  assetManager.trackInScope(scopeId, terrainMesh);

  const { lipGeo, cliffGeo } = buildWatertightCliff(rimPoints);
  const lipMesh = new THREE.Mesh(
    lipGeo,
    new THREE.MeshStandardMaterial({
      color: spec.rimHex,
      roughness: 0.9,
      metalness: 0.03,
      flatShading: true,
    })
  );
  const cliffMat = new THREE.MeshStandardMaterial({
    color: spec.cliffHex,
    roughness: 0.92,
    metalness: 0.04,
    flatShading: true,
  });
  const cliffMesh = new THREE.Mesh(cliffGeo, cliffMat);
  lipMesh.receiveShadow = true;
  cliffMesh.castShadow = true;
  cliffMesh.receiveShadow = true;
  root.add(lipMesh, cliffMesh);
  assetManager.trackInScope(scopeId, lipMesh);
  assetManager.trackInScope(scopeId, cliffMesh);

  // 2. Scenic Horizon & Clouds
  const scenicHorizon = buildScenicArenalHorizon(theme);
  const skyClouds = buildHighAltitudeClouds(theme);
  root.add(scenicHorizon.group, skyClouds.group);
  assetManager.trackInScope(scopeId, scenicHorizon.group);
  assetManager.trackInScope(scopeId, skyClouds.group);

  // 3. Central Biome Monument at (0, 0)
  const centerY = groundHeightAt(0, 0);
  const plinth = createBeveledBoxGeometry(3.4, 1.2, 3.4, 0.1);
  plinth.translate(0, centerY + 0.25, 0);
  const pillar = createBeveledBoxGeometry(1.4, 2.8, 1.4, 0.08);
  pillar.translate(0, centerY + 2.0, 0);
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
  root.add(monumentMesh);
  assetManager.trackInScope(scopeId, monumentMesh);

  const beaconCrystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.56, 0),
    new THREE.MeshStandardMaterial({
      color: spec.accentHex,
      roughness: 0.78,
      metalness: 0.08,
      flatShading: true,
    })
  );
  beaconCrystal.position.set(0, centerY + 4.0, 0);
  beaconCrystal.castShadow = true;
  root.add(beaconCrystal);
  assetManager.trackInScope(scopeId, beaconCrystal);

  // Optional resident Primary Rig on canonical encounter islands (Vector/Crono/Lumo/Nodo/Prisma)
  let residentRig: PrimaryRigHandle | null = null;
  if (dossier.primaryEncounterId) {
    residentRig = buildPrimaryRig(dossier.primaryEncounterId);
    const rx = 2.4;
    const rz = 2.6;
    residentRig.root.position.set(rx, groundHeightAt(rx, rz), rz);
    residentRig.root.rotation.y = -0.45;
    root.add(residentRig.root);
  }

  // 4. Themed 3D Portals to every connected zone
  const portalAnchors: readonly [number, number, number][] = [
    [0.0, 14.2, Math.PI],
    [0.0, -14.2, 0],
    [13.4, 0.0, -Math.PI * 0.5],
    [-13.4, 0.0, Math.PI * 0.5],
  ];
  const portals = dossier.connectedZones.map((targetId, idx) => {
    const [px, pz, rotY] = portalAnchors[idx % portalAnchors.length];
    const portal = buildThemedPortal({
      id: `portal_${zoneId}_to_${targetId}`,
      theme: spec.portalTheme,
      x: px,
      y: groundHeightAt(px, pz) - 0.04,
      z: pz,
      rotY,
      scale: 0.94,
      groundHeightAt,
    });
    root.add(portal.group);
    assetManager.trackInScope(scopeId, portal.group);
    return portal;
  });

  // 5. Instanced Biome Landmarks (Trees/Spires) & Boulders filtered outside paths
  const propCoords: [number, number, number][] = [];
  for (let i = 0; i < 42 && propCoords.length < 22; i += 1) {
    const a = rand() * Math.PI * 2;
    const rad = 6.2 + rand() * 11.2;
    const px = Math.cos(a) * rad;
    const pz = Math.sin(a) * rad;
    if (isOnIslandCrossPath(px, pz)) continue;
    propCoords.push([px, pz, 0.8 + rand() * 0.5]);
  }

  const spireGeo =
    dossier.biome === 'glacial_valley' ||
    dossier.biome === 'vector_peaks' ||
    dossier.biome === 'silence_citadel'
      ? new THREE.ConeGeometry(0.92, 3.1, 5)
      : new THREE.IcosahedronGeometry(1.15, 0);
  spireGeo.translate(0, 1.5, 0);

  const floraInst = new THREE.InstancedMesh(
    spireGeo,
    new THREE.MeshStandardMaterial({
      color: spec.foliageHex,
      roughness: 0.88,
      metalness: 0.04,
      flatShading: true,
    }),
    propCoords.length
  );
  floraInst.castShadow = true;
  floraInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  propCoords.forEach(([px, pz, sc], idx) => {
    const py = groundHeightAt(px, pz);
    dummy.position.set(px, py - 0.12, pz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    floraInst.setMatrixAt(idx, dummy.matrix);
  });
  floraInst.instanceMatrix.needsUpdate = true;

  const rockCoords: [number, number, number][] = [];
  for (let i = 0; i < 36 && rockCoords.length < 16; i += 1) {
    const a = rand() * Math.PI * 2;
    const rad = 4.2 + rand() * 13.8;
    const rx = Math.cos(a) * rad;
    const rz = Math.sin(a) * rad;
    if (isOnIslandCrossPath(rx, rz)) continue;
    rockCoords.push([rx, rz, 0.38 + rand() * 0.45]);
  }
  const rockInst = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.72, 0),
    new THREE.MeshStandardMaterial({
      color: spec.rockHex,
      roughness: 0.9,
      metalness: 0.04,
      flatShading: true,
    }),
    rockCoords.length
  );
  rockInst.castShadow = true;
  rockInst.receiveShadow = true;
  rockCoords.forEach(([rx, rz, sc], idx) => {
    const ry = groundHeightAt(rx, rz);
    dummy.position.set(rx, ry + sc * 0.18, rz);
    dummy.rotation.set(rand() * 0.3, rand() * Math.PI * 2, rand() * 0.3);
    dummy.scale.set(sc * 1.12, sc * 0.74, sc);
    dummy.updateMatrix();
    rockInst.setMatrixAt(idx, dummy.matrix);
  });
  rockInst.instanceMatrix.needsUpdate = true;

  root.add(floraInst, rockInst);
  assetManager.trackInScope(scopeId, floraInst);
  assetManager.trackInScope(scopeId, rockInst);

  const applyCounts = (q: RenderQualityPreset) => {
    const cfg = QUALITY_PRESETS[q];
    floraInst.count = Math.min(propCoords.length, cfg.treeInstances);
    rockInst.count = Math.min(rockCoords.length, cfg.rockInstances);
    floraInst.computeBoundingSphere();
    rockInst.computeBoundingSphere();
  };
  applyCounts(quality);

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
      beaconCrystal.position.y = centerY + 4.0 + Math.sin(elapsed * 2.1) * 0.16;
      residentRig?.update(elapsed, false);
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
      scenicHorizon.applyPalette(nextTheme);
      skyClouds.applyPalette(nextTheme);
    },
    applyQuality(nextQuality: RenderQualityPreset): void {
      applyCounts(nextQuality);
    },
    getInstanceCount(): number {
      return floraInst.count + rockInst.count;
    },
    dispose(): void {
      residentRig?.dispose();
    },
  };
}
