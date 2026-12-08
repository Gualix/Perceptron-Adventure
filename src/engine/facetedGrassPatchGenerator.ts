import * as THREE from 'three';
import {
  isValidAldeaGrassPatchSpot,
  sampleAldeaMeadowPatchZones,
} from '../core/aldeaTerrainMath';
import type { RenderQualityPreset } from '../core/engineBenchmark';
import type { DioramaPaletteTheme } from './dioramaProps';

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function hash2D(a: number, b: number): number {
  const h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123;
  return h - Math.floor(h);
}

interface GrassPatchArchetypeSpec {
  readonly meshName: string;
  readonly radiusX: number;
  readonly radiusZ: number;
  readonly peakHeight: number;
  readonly sides: number;
  readonly rings: number;
  readonly skirtDrop: number;
  readonly seed: number;
  readonly mossBias: number;
}

const ARCHETYPE_SPECS: readonly GrassPatchArchetypeSpec[] = [
  // Variant 0: Broad organic meadow turf mound (hero open-lawn relief)
  {
    meshName: 'AldeaBrisaGrassPatchesWide',
    radiusX: 1.48,
    radiusZ: 1.24,
    peakHeight: 0.135,
    sides: 9,
    rings: 2,
    skirtDrop: 0.14,
    seed: 1031,
    mossBias: 0.18,
  },
  // Variant 1: Elongated trailside & yard turf patch (frames paths, fences, cottages)
  {
    meshName: 'AldeaBrisaGrassPatchesBorder',
    radiusX: 1.56,
    radiusZ: 0.9,
    peakHeight: 0.108,
    sides: 8,
    rings: 2,
    skirtDrop: 0.13,
    seed: 2087,
    mossBias: 0.26,
  },
  // Variant 2: Compact faceted moss hillock cushion (clusters near hills, trees & rocks)
  {
    meshName: 'AldeaBrisaGrassPatchesMoss',
    radiusX: 1.02,
    radiusZ: 0.88,
    peakHeight: 0.148,
    sides: 7,
    rings: 2,
    skirtDrop: 0.15,
    seed: 3169,
    mossBias: 0.62,
  },
];

interface PatchTriangleDescriptor {
  readonly sunBias: number;
  readonly elevation: number;
  readonly mossAffinity: number;
  readonly hash: number;
  readonly isSkirt: boolean;
}

export interface FacetedGrassPatchArchetype {
  readonly geometry: THREE.BufferGeometry;
  readonly triCount: number;
  readonly meshName: string;
  readonly baseRadius: number;
  readonly applyPalette: (theme: DioramaPaletteTheme) => void;
}

export interface FacetedGrassPatchPlacement {
  readonly x: number;
  readonly z: number;
  readonly variantIdx: number;
  readonly scaleX: number;
  readonly scaleY: number;
  readonly scaleZ: number;
  readonly yaw: number;
  readonly effectiveRadius: number;
}

export interface FacetedGrassPatchesOptions {
  readonly heightAt: (x: number, z: number) => number;
  readonly seed?: number;
  readonly quality?: RenderQualityPreset;
  readonly theme: DioramaPaletteTheme;
  readonly isValidSpot?: (x: number, z: number, radius: number) => boolean;
}

export interface FacetedGrassPatchesHandle {
  readonly group: THREE.Group;
  readonly variantMeshes: readonly THREE.InstancedMesh[];
  readonly totalPatchesPlaced: number;
  readonly placements: readonly FacetedGrassPatchPlacement[];
  readonly applyQuality: (quality: RenderQualityPreset) => void;
  readonly applyPalette: (theme: DioramaPaletteTheme) => void;
}

/**
 * Builds a single sculpted, non-indexed Low Poly 3D grass/moss patch archetype with:
 * - Organic radial asymmetry & angular crown ridges
 * - Grounded tucked skirt sinking below local terrain so edges never float on slopes
 * - Per-triangle flat vertex colors with medium sunlit/meadow/moss/shadow contrast
 * - Zero-allocation palette re-tinting across adventure, dusk, and frost themes
 */
export function createFacetedGrassPatchArchetype(
  variantIndex: number,
  initialTheme: DioramaPaletteTheme
): FacetedGrassPatchArchetype {
  const spec = ARCHETYPE_SPECS[variantIndex % ARCHETYPE_SPECS.length];
  const { radiusX, radiusZ, peakHeight, sides, rings, skirtDrop, seed, mossBias } = spec;

  const indexedPositions: number[] = [];
  const indices: number[] = [];
  const isSkirtTri: boolean[] = [];

  // Slightly off-center apex creates a natural asymmetrical sculpted crest
  const apexX = (hash2D(seed, 1.3) - 0.5) * radiusX * 0.24;
  const apexZ = (hash2D(seed, 2.7) - 0.5) * radiusZ * 0.24;
  indexedPositions.push(apexX, peakHeight, apexZ);

  // Build concentric irregular rings tapering down to y = 0 at the outer turf edge
  for (let r = 1; r <= rings; r += 1) {
    const t = r / rings;
    // Smooth dome-to-bevel profile with angular ridge variation on the mid ring
    const baseRingH = r === rings ? 0 : peakHeight * Math.pow(1 - t * 0.72, 1.18);
    for (let s = 0; s < sides; s += 1) {
      const angle =
        (s / sides) * Math.PI * 2 + (hash2D(seed + r * 13, s * 7.1) - 0.5) * 0.22;
      const lobeWave =
        1 +
        Math.sin(angle * 2 + seed * 0.13) * 0.12 +
        Math.cos(angle * 3 - seed * 0.29) * 0.1 +
        (hash2D(seed + s * 3.7, r * 5.9) - 0.5) * 0.16;
      const x = Math.cos(angle) * radiusX * t * lobeWave;
      const z = Math.sin(angle) * radiusZ * t * lobeWave;
      const ridgeH =
        r === rings ? 0 : baseRingH * (0.76 + hash2D(seed + s * 11.3, r * 17.1) * 0.44);
      indexedPositions.push(x, ridgeH, z);
    }
  }

  // Center fan triangles (right-handed +Y upward winding)
  for (let s = 0; s < sides; s += 1) {
    const next = (s + 1) % sides;
    indices.push(0, 1 + next, 1 + s);
    isSkirtTri.push(false);
  }

  // Ring quads with deterministic alternating diagonals for crisp Low Poly facet silhouettes
  for (let r = 1; r < rings; r += 1) {
    const ringStart = 1 + (r - 1) * sides;
    const nextRingStart = 1 + r * sides;
    for (let s = 0; s < sides; s += 1) {
      const next = (s + 1) % sides;
      const a = ringStart + s;
      const b = ringStart + next;
      const c = nextRingStart + s;
      const d = nextRingStart + next;
      if (hash2D(seed + r * 9.1, s * 13.7) > 0.5) {
        indices.push(a, b, c);
        indices.push(b, d, c);
      } else {
        indices.push(a, b, d);
        indices.push(a, d, c);
      }
      isSkirtTri.push(false, false);
    }
  }

  // Tucked outer skirt anchoring the mound into sloped meadows (eliminates floating seams)
  const outerRingStart = 1 + (rings - 1) * sides;
  const skirtRingStart = indexedPositions.length / 3;
  for (let s = 0; s < sides; s += 1) {
    const oIdx = (outerRingStart + s) * 3;
    indexedPositions.push(
      indexedPositions[oIdx] * 1.03,
      indexedPositions[oIdx + 1] - skirtDrop,
      indexedPositions[oIdx + 2] * 1.03
    );
  }
  for (let s = 0; s < sides; s += 1) {
    const next = (s + 1) % sides;
    const a = outerRingStart + s;
    const b = outerRingStart + next;
    const c = skirtRingStart + s;
    const d = skirtRingStart + next;
    indices.push(a, b, d);
    indices.push(a, d, c);
    isSkirtTri.push(true, true);
  }

  // Convert to non-indexed geometry so every triangle carries its own crisp flat color
  const indexedGeo = new THREE.BufferGeometry();
  indexedGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(indexedPositions, 3)
  );
  indexedGeo.setIndex(indices);
  const geo = indexedGeo.toNonIndexed();
  indexedGeo.dispose();
  geo.computeVertexNormals();

  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const normAttr = geo.attributes.normal as THREE.BufferAttribute;
  const triCount = posAttr.count / 3;
  const faceColors = new Float32Array(posAttr.count * 3);
  const colorAttr = new THREE.BufferAttribute(faceColors, 3);
  geo.setAttribute('color', colorAttr);

  const descriptors: PatchTriangleDescriptor[] = [];
  for (let t = 0; t < triCount; t += 1) {
    const v0 = t * 3;
    const v1 = v0 + 1;
    const v2 = v0 + 2;
    const cx = (posAttr.getX(v0) + posAttr.getX(v1) + posAttr.getX(v2)) / 3;
    const cy = (posAttr.getY(v0) + posAttr.getY(v1) + posAttr.getY(v2)) / 3;
    const cz = (posAttr.getZ(v0) + posAttr.getZ(v1) + posAttr.getZ(v2)) / 3;
    const nx = normAttr.getX(v0);
    const ny = normAttr.getY(v0);
    const nz = normAttr.getZ(v0);
    const sunBias = THREE.MathUtils.clamp(
      nx * 0.62 + nz * 0.42 + (ny - 0.88) * 1.15,
      -0.65,
      0.65
    );
    const elevation = THREE.MathUtils.clamp(cy / Math.max(0.01, peakHeight), 0, 1);
    const fHash = hash2D(seed + cx * 7.3 + t * 0.37, cz * 8.1 - t * 0.23);
    const mossAffinity = THREE.MathUtils.clamp(
      mossBias + (1 - elevation) * 0.24 + (fHash - 0.5) * 0.34,
      0,
      1
    );
    descriptors.push({
      sunBias,
      elevation,
      mossAffinity,
      hash: fHash,
      isSkirt: isSkirtTri[t] ?? false,
    });
  }

  const cMeadow = new THREE.Color();
  const cSunlit = new THREE.Color();
  const cMoss = new THREE.Color();
  const cShade = new THREE.Color();
  const tmpCol = new THREE.Color();

  const applyPalette = (activeTheme: DioramaPaletteTheme) => {
    const primary = new THREE.Color(activeTheme.grassPrimary);
    const secondary = new THREE.Color(activeTheme.grassSecondary);
    const sunCol = new THREE.Color(activeTheme.sunColor);

    cMeadow.copy(primary).lerp(new THREE.Color('#6dc045'), 0.34);
    cSunlit.copy(cMeadow).lerp(new THREE.Color('#a6de58'), 0.5).lerp(sunCol, 0.16);
    cMoss.copy(primary).lerp(new THREE.Color('#86a93f'), 0.54);
    cShade.copy(secondary).lerp(new THREE.Color('#396f35'), 0.34);

    for (let t = 0; t < triCount; t += 1) {
      const d = descriptors[t];
      if (d.isSkirt) {
        tmpCol.copy(cShade).lerp(cMoss, 0.22 + d.hash * 0.22);
      } else {
        // Medium-contrast faceted palette: sunlit crowns, moss flanks, cool shadow faces
        const driver =
          d.sunBias * 0.65 +
          (d.elevation - 0.42) * 0.52 +
          (d.hash - 0.5) * 0.44 -
          (d.mossAffinity - 0.35) * 0.28;

        if (driver > 0.18) {
          tmpCol
            .copy(cMeadow)
            .lerp(cSunlit, THREE.MathUtils.clamp((driver - 0.12) * 1.6, 0.25, 0.94));
        } else if (d.mossAffinity > 0.46 && driver > -0.18) {
          tmpCol
            .copy(cMeadow)
            .lerp(cMoss, THREE.MathUtils.clamp(0.32 + d.mossAffinity * 0.58, 0.3, 0.88));
        } else if (driver > -0.14) {
          tmpCol.copy(cMeadow).lerp(cMoss, 0.18 + d.hash * 0.24);
        } else {
          tmpCol
            .copy(cMeadow)
            .lerp(cShade, THREE.MathUtils.clamp((-driver - 0.08) * 1.9, 0.28, 0.92));
        }

        // Crisp per-triangle brightness step so every Low Poly face reads distinctly
        tmpCol.multiplyScalar(0.92 + d.hash * 0.16);
      }

      const base = t * 9;
      faceColors[base] = tmpCol.r;
      faceColors[base + 1] = tmpCol.g;
      faceColors[base + 2] = tmpCol.b;
      faceColors[base + 3] = tmpCol.r;
      faceColors[base + 4] = tmpCol.g;
      faceColors[base + 5] = tmpCol.b;
      faceColors[base + 6] = tmpCol.r;
      faceColors[base + 7] = tmpCol.g;
      faceColors[base + 8] = tmpCol.b;
    }

    colorAttr.needsUpdate = true;
  };

  applyPalette(initialTheme);
  geo.computeBoundingSphere();

  return {
    geometry: geo,
    triCount,
    meshName: spec.meshName,
    baseRadius: Math.max(radiusX, radiusZ),
    applyPalette,
  };
}

/**
 * Curated foreground lawn anchors around Aldea Brisa so the areas closest to Mito,
 * cottages, paths, and pastures always feature sculpted Low Poly grass patches.
 */
const CURATED_LAWN_SEEDS: readonly [number, number, number][] = [
  // Lawn between Casa de Mito, Plaza & Campo Ganadero
  [-8.6, 1.4, 0],
  [-10.4, 3.6, 1],
  [-6.8, 3.8, 2],
  [-14.8, 2.2, 0],
  [-16.4, -4.6, 2],
  // North village lawns near NW Cottage & Capilla
  [-9.8, -7.2, 0],
  [-1.8, -8.8, 1],
  [-2.2, -13.4, 0],
  [0.8, -11.6, 2],
  [8.6, -12.6, 1],
  // East meadow & pasture beside East Cottage and NE Cottage
  [6.6, -5.6, 0],
  [11.6, -3.2, 1],
  [15.6, -3.6, 0],
  [16.8, 2.8, 2],
  [15.8, 6.2, 1],
  // South village lawns flanking bridge & SE Cottage
  [-5.2, 8.2, 0],
  [-3.8, 10.6, 2],
  [-11.8, 9.8, 0],
  [-9.2, 6.8, 1],
  [5.4, 7.6, 1],
  [6.6, 3.4, 0],
  [1.2, 11.4, 2],
  // South riverbank meadows across the bridge
  [-7.2, 18.8, 0],
  [-10.4, 17.6, 1],
  [3.6, 19.2, 0],
  [7.8, 18.4, 2],
  [12.2, 16.4, 1],
];

function computeSurfaceNormal(
  heightAt: (x: number, z: number) => number,
  x: number,
  z: number,
  target: THREE.Vector3
): THREE.Vector3 {
  const eps = 0.42;
  const hL = heightAt(x - eps, z);
  const hR = heightAt(x + eps, z);
  const hD = heightAt(x, z - eps);
  const hU = heightAt(x, z + eps);
  return target.set(hL - hR, 2 * eps, hD - hU).normalize();
}

/**
 * Reorders placements via deterministic stride so reducing `InstancedMesh.count`
 * on low quality thins grass patches evenly across all sectors of Aldea Brisa.
 */
function reorderStrideUniform<T>(items: readonly T[]): T[] {
  if (items.length <= 2) return [...items];
  const out: T[] = [];
  const used = new Uint8Array(items.length);
  const strides = [3, 2, 1] as const;
  for (const stride of strides) {
    for (let i = 0; i < items.length; i += stride) {
      if (!used[i]) {
        used[i] = 1;
        out.push(items[i]);
      }
    }
  }
  return out;
}

/**
 * Generates instanced 3D sculpted Low Poly faceted grass patches across Aldea Brisa
 * in exactly 3 draw calls (1 InstancedMesh per archetype). Every patch aligns to the
 * terrain normal, respects all path/water/building/plaza exclusions, and harmonizes
 * dynamically with adventure, dusk, and frost palettes.
 */
export function generateAldeaFacetedGrassPatches(
  options: FacetedGrassPatchesOptions
): FacetedGrassPatchesHandle {
  const {
    heightAt,
    seed = 77321,
    quality = 'high',
    theme,
    isValidSpot = isValidAldeaGrassPatchSpot,
  } = options;

  const rand = seededRandom(seed);
  const archetypes = [0, 1, 2].map((v) => createFacetedGrassPatchArchetype(v, theme));

  const group = new THREE.Group();
  group.name = 'AldeaBrisaFacetedGrassPatches';

  const accepted: FacetedGrassPatchPlacement[] = [];
  const tryAddPatch = (
    x: number,
    z: number,
    variantIdx: number,
    minGapScale = 0.88
  ): boolean => {
    const arch = archetypes[variantIdx];
    const scaleX = 0.78 + rand() * 0.42;
    const scaleZ = 0.78 + rand() * 0.42;
    const scaleY = 0.82 + rand() * 0.36;
    const effectiveRadius = arch.baseRadius * Math.max(scaleX, scaleZ);

    if (!isValidSpot(x, z, effectiveRadius)) {
      return false;
    }

    // Prevent awkward patch-on-patch overlap while letting clusters sit gracefully nearby
    for (const prev of accepted) {
      const minDist = (prev.effectiveRadius + effectiveRadius) * minGapScale;
      if (Math.hypot(x - prev.x, z - prev.z) < minDist) {
        return false;
      }
    }

    accepted.push({
      x,
      z,
      variantIdx,
      scaleX,
      scaleY,
      scaleZ,
      yaw: rand() * Math.PI * 2,
      effectiveRadius,
    });
    return true;
  };

  // 1. Curated hero lawn seeds first (guarantees strong visual framing near Mito & cottages)
  for (const [cx, cz, vIdx] of CURATED_LAWN_SEEDS) {
    tryAddPatch(cx, cz, vIdx, 0.82);
  }

  // 2. Deterministic meadow sweep filling open glades, hillsides & perimeter lawns
  const targetPatches = 78;
  for (let attempt = 0; attempt < 950 && accepted.length < targetPatches; attempt += 1) {
    const angle = rand() * Math.PI * 2;
    const radius = 5.8 + Math.sqrt(rand()) * 16.4;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const zones = sampleAldeaMeadowPatchZones(x, z);
    // Favor compact moss cushions in moss/shade pockets and broad mounds in open meadows
    const vIdx =
      zones.mossCluster > 0.56 ? 2 : attempt % 3 === 1 ? 1 : attempt % 2 === 0 ? 0 : 2;
    tryAddPatch(x, z, vIdx, 0.86);
  }

  // Group placements by archetype and apply spatial stride reordering for even low-quality thinning
  const perVariantRaw: FacetedGrassPatchPlacement[][] = [[], [], []];
  for (const p of accepted) {
    perVariantRaw[p.variantIdx].push(p);
  }
  const perVariant = perVariantRaw.map((list) => reorderStrideUniform(list));

  // Shared strictly matte PBR material honoring per-triangle vertex colors + per-instance clearing tint
  const patchMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });

  const upVec = new THREE.Vector3(0, 1, 0);
  const normalVec = new THREE.Vector3();
  const slopeQuat = new THREE.Quaternion();
  const yawQuat = new THREE.Quaternion();
  const dummy = new THREE.Object3D();

  const variantMeshes: THREE.InstancedMesh[] = [];
  const fullCounts: number[] = [];

  for (let v = 0; v < archetypes.length; v += 1) {
    const list = perVariant[v];
    const count = Math.max(1, list.length);
    const mesh = new THREE.InstancedMesh(archetypes[v].geometry, patchMat, count);
    mesh.name = archetypes[v].meshName;
    mesh.castShadow = false;
    mesh.receiveShadow = true;

    for (let i = 0; i < list.length; i += 1) {
      const p = list[i];
      const y = heightAt(p.x, p.z);
      computeSurfaceNormal(heightAt, p.x, p.z, normalVec);
      slopeQuat.setFromUnitVectors(upVec, normalVec);
      yawQuat.setFromAxisAngle(upVec, p.yaw);

      dummy.position.set(p.x, y - 0.015, p.z);
      dummy.quaternion.copy(slopeQuat).multiply(yawQuat);
      dummy.scale.set(p.scaleX, p.scaleY, p.scaleZ);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }

    mesh.count = list.length;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    variantMeshes.push(mesh);
    fullCounts.push(list.length);
    group.add(mesh);
  }

  // Per-instance multiplicative clearing tint so patches harmonize with sunlit/moss/shadow zones
  const tintWhite = new THREE.Color('#ffffff');
  const tintSun = new THREE.Color();
  const tintMoss = new THREE.Color();
  const tintShade = new THREE.Color();
  const instTint = new THREE.Color();

  const applyInstanceTints = (activeTheme: DioramaPaletteTheme) => {
    const primary = new THREE.Color(activeTheme.grassPrimary);
    const sunCol = new THREE.Color(activeTheme.sunColor);
    const fogCol = new THREE.Color(activeTheme.fogColor);
    const isFrost = primary.b > primary.r * 1.05 && fogCol.b >= fogCol.r;
    const isDusk = !isFrost && sunCol.r - sunCol.b > 0.16;

    tintSun.set(isFrost ? '#eef5fb' : isDusk ? '#fff0d6' : '#f8ffde');
    tintMoss.set(isFrost ? '#dce6ea' : isDusk ? '#ebd7b5' : '#e5eece');
    tintShade.set(isFrost ? '#d4e2ee' : isDusk ? '#d4c3b8' : '#d0e2cf');

    for (let v = 0; v < variantMeshes.length; v += 1) {
      const mesh = variantMeshes[v];
      const list = perVariant[v];
      for (let i = 0; i < list.length; i += 1) {
        const p = list[i];
        const zones = sampleAldeaMeadowPatchZones(p.x, p.z);
        instTint.copy(tintWhite);
        if (zones.sunPatch > 0.12) {
          instTint.lerp(tintSun, Math.min(0.85, zones.sunPatch * 0.9));
        } else if (zones.shadeCluster > 0.2) {
          instTint.lerp(tintShade, Math.min(0.85, zones.shadeCluster * 0.85));
        }
        if (zones.mossCluster > 0.25) {
          instTint.lerp(tintMoss, Math.min(0.7, zones.mossCluster * 0.65));
        }
        mesh.setColorAt(i, instTint);
      }
      if (mesh.instanceColor) {
        mesh.instanceColor.needsUpdate = true;
      }
    }
  };

  applyInstanceTints(theme);

  const applyQuality = (q: RenderQualityPreset) => {
    const ratio = q === 'low' ? 0.58 : q === 'medium' ? 0.88 : 1.0;
    for (let v = 0; v < variantMeshes.length; v += 1) {
      const full = fullCounts[v];
      variantMeshes[v].count =
        full === 0 ? 0 : Math.min(full, Math.max(4, Math.round(full * ratio)));
      variantMeshes[v].computeBoundingSphere();
    }
  };
  applyQuality(quality);

  const applyPalette = (nextTheme: DioramaPaletteTheme) => {
    for (const arch of archetypes) {
      arch.applyPalette(nextTheme);
    }
    applyInstanceTints(nextTheme);
  };

  return {
    group,
    variantMeshes,
    totalPatchesPlaced: accepted.length,
    placements: accepted,
    applyQuality,
    applyPalette,
  };
}
