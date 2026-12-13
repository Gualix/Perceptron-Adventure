import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  ALDEA_MAIN_TOP_Y,
  ALDEA_PATH_CURVES,
  computeAldeaBrisaGroundHeight,
  computeAldeaMeadowMicroRelief,
  computeAldeaMeadowReliefMask,
  getAldeaPathDistanceInfo,
  getRioBrisaCenterZ,
  getRioBrisaChannelDistance,
  getRioBrisaProfile,
  isOnAldeaPath,
  isValidAldeaGrassPatchSpot,
  RIO_BRISA_WATER_Y,
  sampleAldeaBrisaBedHeight,
  sampleAldeaMeadowPatchZones,
  sampleOrganicPathCurve,
  smoothstepRange,
} from '../core/aldeaTerrainMath';
import {
  COZY_BALANCED_SPRING_PALETTE,
  computeCozyPathEdgeBlend,
  sampleCozyRegionalField,
} from '../core/cozyTerrainPalette';
import type { RenderQualityPreset } from '../core/engineBenchmark';
import type { DioramaPalette } from '../core/settings';
import {
  buildCozyFloatingPedestal,
  createDefaultCozyPedestalPalette,
} from './cozyFloatingPedestal';
import {
  applyCozyPainterlySurface,
  bakeSolidColorToGeometry,
  updateCozySurfacePalette,
} from './cozySurfaceMaterials';
import {
  buildCozyFlowerPlanterGeometry,
  buildCozyGableHalfTimberGeometry,
  buildCozyStripedAwningGeometry,
  buildCozySwallowtailBannerGeometry,
  buildCozyWallTimberFrameGeometry,
} from './cozyBlock2Kit';
import {
  buildCozyWaterfallSpraySpecs,
  createCozyWaterfallSplashMesh,
  createCozyWaterMaterial,
  type CozyWaterfallSplashRibbonSpec,
} from './cozyWaterSystem';

export {
  ALDEA_MAIN_TOP_Y,
  ALDEA_PATH_CURVES,
  computeAldeaBrisaGroundHeight,
  computeAldeaMeadowMicroRelief,
  computeAldeaMeadowReliefMask,
  getRioBrisaCenterZ,
  getRioBrisaProfile,
  isOnAldeaPath,
  isValidAldeaGrassPatchSpot,
  RIO_BRISA_WATER_Y,
  sampleAldeaBrisaBedHeight,
  sampleAldeaMeadowPatchZones,
  sampleOrganicPathCurve,
};

const _instDummy = new THREE.Object3D();

/**
 * Normalizes and merges an array of static BufferGeometries sharing a single material
 * into one draw call, disposing all intermediate input geometries cleanly.
 */
export function mergeStaticGeometries(
  parts: readonly THREE.BufferGeometry[]
): THREE.BufferGeometry {
  const normalized: THREE.BufferGeometry[] = [];
  for (const part of parts) {
    const g = part.index ? part.toNonIndexed() : part.clone();
    if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }
    if (!g.getAttribute('uv')) {
      const count = g.getAttribute('position').count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    // Strip extra attributes beyond position/normal/uv so mergeGeometries never fails
    for (const key of Object.keys(g.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') {
        g.deleteAttribute(key);
      }
    }
    normalized.push(g);
    part.dispose();
  }

  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) {
    g.dispose();
  }
  if (!merged) {
    throw new Error('Failed to merge static procedural geometries');
  }
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Normalizes and merges an array of vertex-colored static BufferGeometries into a single
 * matte draw call while preserving each geometry's `color` attribute cleanly.
 */
export function mergeVertexColoredGeometries(
  parts: readonly THREE.BufferGeometry[]
): THREE.BufferGeometry {
  const normalized: THREE.BufferGeometry[] = [];
  for (const part of parts) {
    const g = part.index ? part.toNonIndexed() : part.clone();
    if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }
    const count = g.getAttribute('position').count;
    if (!g.getAttribute('uv')) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    if (!g.getAttribute('color')) {
      const white = new Float32Array(count * 3);
      white.fill(1);
      g.setAttribute('color', new THREE.BufferAttribute(white, 3));
    }
    for (const key of Object.keys(g.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv' && key !== 'color') {
        g.deleteAttribute(key);
      }
    }
    normalized.push(g);
    part.dispose();
  }

  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) {
    g.dispose();
  }
  if (!merged) {
    throw new Error('Failed to merge vertex-colored static procedural geometries');
  }
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Merges static sibling THREE.Mesh children inside a Group that share the exact same
 * Material instance into a single draw call (preserving local transforms, castShadow,
 * and receiveShadow, while leaving animated objects in `skip` untouched).
 */
export function batchGroupMeshesByMaterial(
  group: THREE.Group,
  skip?: ReadonlySet<THREE.Object3D>
): void {
  const buckets = new Map<THREE.Material, THREE.Mesh[]>();
  for (const child of group.children) {
    if (skip?.has(child)) continue;
    if (child instanceof THREE.InstancedMesh) continue;
    if (!(child as THREE.Mesh).isMesh) continue;
    const mesh = child as THREE.Mesh;
    if (Array.isArray(mesh.material) || !mesh.geometry) continue;
    const list = buckets.get(mesh.material);
    if (list) {
      list.push(mesh);
    } else {
      buckets.set(mesh.material, [mesh]);
    }
  }

  for (const [mat, meshes] of buckets.entries()) {
    if (meshes.length < 2) continue;
    const parts: THREE.BufferGeometry[] = [];
    let castShadow = false;
    let receiveShadow = false;
    for (const mesh of meshes) {
      mesh.updateMatrix();
      const baked = mesh.geometry.clone();
      baked.applyMatrix4(mesh.matrix);
      parts.push(baked);
      castShadow = castShadow || mesh.castShadow;
      receiveShadow = receiveShadow || mesh.receiveShadow;
      group.remove(mesh);
      mesh.geometry.dispose();
    }
    const mergedMesh = new THREE.Mesh(mergeStaticGeometries(parts), mat);
    mergedMesh.castShadow = castShadow;
    mergedMesh.receiveShadow = receiveShadow;
    group.add(mergedMesh);
  }
}

function isMergeableSolidMatteMaterial(
  mat: THREE.Material
): mat is THREE.MeshStandardMaterial {
  if (!(mat instanceof THREE.MeshStandardMaterial)) return false;
  if (
    mat.map ||
    mat.normalMap ||
    mat.roughnessMap ||
    mat.metalnessMap ||
    mat.aoMap ||
    mat.alphaMap ||
    mat.emissiveMap
  ) {
    return false;
  }
  if (mat.transparent || mat.opacity < 0.999) return false;
  if (mat.vertexColors) return false;
  if (mat.side !== THREE.FrontSide) return false;
  const hasEmissive =
    mat.emissiveIntensity > 0 &&
    (mat.emissive.r > 0.001 || mat.emissive.g > 0.001 || mat.emissive.b > 0.001);
  if (hasEmissive) return false;
  if (mat.userData?.cozySurfaceVariant) return false;
  return true;
}

/**
 * First batches identical material references (including textured materials), then
 * consolidates remaining untextured opaque matte MeshStandardMaterial siblings into
 * vertex-colored draw calls partitioned by (castShadow, flatShading). Preserves exact
 * transforms, silhouette, matte PBR parameters, and `skip` animated nodes.
 */
export function batchSolidGroupMeshes(
  group: THREE.Group,
  skip?: ReadonlySet<THREE.Object3D>
): void {
  batchGroupMeshesByMaterial(group, skip);

  const buckets = new Map<string, THREE.Mesh[]>();
  for (const child of group.children) {
    if (skip?.has(child)) continue;
    if (child instanceof THREE.InstancedMesh) continue;
    if (!(child as THREE.Mesh).isMesh) continue;
    const mesh = child as THREE.Mesh;
    if (Array.isArray(mesh.material) || !mesh.geometry) continue;
    if (!isMergeableSolidMatteMaterial(mesh.material)) continue;

    const key = `${mesh.castShadow ? '1' : '0'}:${mesh.material.flatShading ? '1' : '0'}`;
    const list = buckets.get(key);
    if (list) {
      list.push(mesh);
    } else {
      buckets.set(key, [mesh]);
    }
  }

  for (const meshes of buckets.values()) {
    if (meshes.length < 2) continue;
    const parts: THREE.BufferGeometry[] = [];
    let castShadow = false;
    let receiveShadow = false;
    let roughnessSum = 0;
    let metalnessSum = 0;
    let flatShading = true;

    for (const mesh of meshes) {
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mesh.updateMatrix();
      const transformed = mesh.geometry.clone();
      transformed.applyMatrix4(mesh.matrix);
      const colored = bakeSolidColorToGeometry(transformed, mat.color);
      transformed.dispose();
      parts.push(colored);

      castShadow = castShadow || mesh.castShadow;
      receiveShadow = receiveShadow || mesh.receiveShadow;
      roughnessSum += mat.roughness;
      metalnessSum += mat.metalness;
      flatShading = mat.flatShading;

      group.remove(mesh);
      mesh.geometry.dispose();
    }

    const mergedMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      vertexColors: true,
      roughness: roughnessSum / meshes.length,
      metalness: metalnessSum / meshes.length,
      flatShading,
    });
    const mergedMesh = new THREE.Mesh(mergeVertexColoredGeometries(parts), mergedMat);
    mergedMesh.castShadow = castShadow;
    mergedMesh.receiveShadow = receiveShadow;
    group.add(mergedMesh);
  }
}

export interface DioramaPaletteTheme {
  readonly skyTop: string;
  readonly skyMid: string;
  readonly skyBottom: string;
  readonly fogColor: string;
  readonly sunColor: string;
  readonly sunIntensity: number;
  readonly hemiSky: string;
  readonly hemiGround: string;
  readonly hemiIntensity: number;
  readonly rimColor: string;
  readonly grassPrimary: string;
  readonly grassSecondary: string;
  readonly sandPath: string;
  readonly strataColors: readonly [string, string, string, string];
  readonly waterColor: string;
  readonly waterGlow: string;
  readonly roofPrimary: string;
  readonly roofSecondary: string;
  readonly foliageTints: readonly [string, string, string, string];
}

export const DIORAMA_PALETTE_THEMES: Readonly<
  Record<DioramaPalette, DioramaPaletteTheme>
> = {
  adventure: {
    skyTop: '#4c8cd0',
    skyMid: '#9cc8ee',
    skyBottom: '#f7e5c6',
    fogColor: '#e9e5dc',
    sunColor: '#ffe29e',
    sunIntensity: 1.64,
    hemiSky: '#dcecff',
    hemiGround: '#9a828a',
    hemiIntensity: 0.88,
    rimColor: '#f6b678',
    grassPrimary: COZY_BALANCED_SPRING_PALETTE.meadowGreen,
    grassSecondary: COZY_BALANCED_SPRING_PALETTE.oliveGreen,
    sandPath: COZY_BALANCED_SPRING_PALETTE.ochreEarth,
    strataColors: ['#b57952', '#996244', '#7c4e3b', '#5d3b31'],
    waterColor: '#35858c',
    waterGlow: '#62b3b8',
    roofPrimary: '#cf5745',
    roofSecondary: '#38706c',
    foliageTints: ['#69a03f', '#88b848', '#568038', '#9ec04d'],
  },
  dusk: {
    skyTop: '#222b3d',
    skyMid: '#6b535e',
    skyBottom: '#b88f79',
    fogColor: '#9e7d75',
    sunColor: '#e8c296',
    sunIntensity: 1.38,
    hemiSky: '#cca99a',
    hemiGround: '#52403c',
    hemiIntensity: 0.7,
    rimColor: '#7c96b3',
    grassPrimary: '#5e7642',
    grassSecondary: '#4a5f37',
    sandPath: '#b58d5e',
    strataColors: ['#8c5b4b', '#70473d', '#573836', '#3d2a30'],
    waterColor: '#326670',
    waterGlow: '#598d94',
    roofPrimary: '#8c493d',
    roofSecondary: '#395566',
    foliageTints: ['#4e6e3e', '#657a43', '#3d5734', '#7a6f42'],
  },
  frost: {
    skyTop: '#4a6885',
    skyMid: '#8ba8c2',
    skyBottom: '#d7e1ec',
    fogColor: '#c1d0de',
    sunColor: '#e5edf4',
    sunIntensity: 1.3,
    hemiSky: '#d2e0ee',
    hemiGround: '#526170',
    hemiIntensity: 0.72,
    rimColor: '#a6bfd4',
    grassPrimary: '#6d9485',
    grassSecondary: '#547a6e',
    sandPath: '#c5d2dc',
    strataColors: ['#7d8e9e', '#657787', '#4e5f70', '#3a4959'],
    waterColor: '#3d7994',
    waterGlow: '#6ba0b8',
    roofPrimary: '#47657d',
    roofSecondary: '#356669',
    foliageTints: ['#568273', '#6e9c8c', '#42695e', '#7fa89b'],
  },
};

export interface SkyDomeHandle {
  readonly mesh: THREE.Mesh;
  updatePalette(theme: DioramaPaletteTheme): void;
  updateSolarAtmosphere(
    topColor: THREE.Color,
    midColor: THREE.Color,
    bottomColor: THREE.Color,
    sunDirection: THREE.Vector3,
    sunGlowColor: THREE.Color,
    goldenFactor: number,
    starFactor?: number
  ): void;
}

export function createSkyDome(theme: DioramaPaletteTheme): SkyDomeHandle {
  const uniforms = {
    uTopColor: { value: new THREE.Color(theme.skyTop) },
    uMidColor: { value: new THREE.Color(theme.skyMid) },
    uBottomColor: { value: new THREE.Color(theme.skyBottom) },
    uSunDir: { value: new THREE.Vector3(0.45, 0.78, 0.42).normalize() },
    uSunGlowColor: { value: new THREE.Color('#ffd392') },
    uGoldenFactor: { value: 0.0 },
    uStarFactor: { value: 0.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uBottomColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunGlowColor;
      uniform float uGoldenFactor;
      uniform float uStarFactor;
      varying vec3 vWorldPos;

      float starHash(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = dir.y;
        float tLow = smoothstep(-0.25, 0.14, h);
        float tHigh = smoothstep(0.10, 0.72, h);
        vec3 col = mix(uBottomColor, uMidColor, tLow);
        col = mix(col, uTopColor, tHigh);
        // Subtle stylized matte sun/moon disc and horizon glow
        float sunAlign = max(dot(dir, normalize(uSunDir)), 0.0);
        float horizonBand = 1.0 - smoothstep(0.0, 0.55, abs(h - 0.08));
        float softGlow = pow(sunAlign, 5.0) * (0.14 + uGoldenFactor * 0.34) * horizonBand;
        float sunDisc = smoothstep(0.992, 0.9985, sunAlign) * (0.28 + uGoldenFactor * 0.48);
        col = mix(col, uSunGlowColor, clamp(softGlow + sunDisc, 0.0, 0.78));
        // Subtle procedural night stars high above the horizon (0 extra draw calls)
        if (uStarFactor > 0.02 && h > 0.12) {
          vec3 grid = floor(dir * 95.0);
          float rnd = starHash(grid);
          float spark = step(0.9935, rnd) * smoothstep(0.12, 0.42, h);
          col += vec3(0.86, 0.91, 1.0) * spark * uStarFactor * 0.62;
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const geometry = new THREE.SphereGeometry(268, 24, 16);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'SkyGradientDome';
  mesh.frustumCulled = false;

  return {
    mesh,
    updatePalette(nextTheme: DioramaPaletteTheme) {
      uniforms.uTopColor.value.set(nextTheme.skyTop);
      uniforms.uMidColor.value.set(nextTheme.skyMid);
      uniforms.uBottomColor.value.set(nextTheme.skyBottom);
    },
    updateSolarAtmosphere(
      topColor,
      midColor,
      bottomColor,
      sunDirection,
      sunGlowColor,
      goldenFactor,
      starFactor = 0
    ) {
      uniforms.uTopColor.value.copy(topColor);
      uniforms.uMidColor.value.copy(midColor);
      uniforms.uBottomColor.value.copy(bottomColor);
      uniforms.uSunDir.value.copy(sunDirection).normalize();
      uniforms.uSunGlowColor.value.copy(sunGlowColor);
      uniforms.uGoldenFactor.value = goldenFactor;
      uniforms.uStarFactor.value = Math.max(0, Math.min(1, starFactor));
    },
  };
}

/**
 * Sculptural 100% procedural Root Network beacon (grounded at Y = 0, height ~3.0m)
 * with tiered octagonal masonry plinth, four buttress fins, brass resonator rings,
 * faceted turquoise energy crystal, and three orbiting crystal shards.
 */
export function buildProceduralRootBeacon(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'ProceduralRootBeacon';

  const stoneMat = new THREE.MeshStandardMaterial({
    color: '#5a6b7c',
    roughness: 0.9,
    metalness: 0.04,
    flatShading: true,
  });
  const stoneTrimMat = new THREE.MeshStandardMaterial({
    color: '#758799',
    roughness: 0.86,
    metalness: 0.05,
    flatShading: true,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#d4b262',
    roughness: 0.78,
    metalness: 0.12,
    flatShading: true,
  });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: '#4ab5aa',
    roughness: 0.8,
    metalness: 0.06,
    flatShading: true,
  });
  const shardMat = new THREE.MeshStandardMaterial({
    color: '#6bb8b0',
    roughness: 0.82,
    metalness: 0.04,
    flatShading: true,
  });

  // 1. Wide stepped octagonal plinth + 4 diagonal stone buttress fins merged into 1 draw call
  const plinthGeos: THREE.BufferGeometry[] = [];
  const plinthLowerGeo = new THREE.CylinderGeometry(1.06, 1.24, 0.34, 8);
  plinthLowerGeo.translate(0, 0.17, 0);
  plinthGeos.push(plinthLowerGeo);
  for (let i = 0; i < 4; i += 1) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const finGeo = new THREE.BoxGeometry(0.18, 0.72, 0.38);
    finGeo.rotateY(-angle);
    finGeo.translate(Math.cos(angle) * 0.78, 0.42, Math.sin(angle) * 0.78);
    plinthGeos.push(finGeo);
  }
  const plinthMesh = new THREE.Mesh(mergeStaticGeometries(plinthGeos), stoneMat);
  plinthMesh.castShadow = true;
  plinthMesh.receiveShadow = true;
  group.add(plinthMesh);

  const plinthUpper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.78, 0.96, 0.38, 8),
    stoneTrimMat
  );
  plinthUpper.position.y = 0.53;
  plinthUpper.castShadow = true;
  plinthUpper.receiveShadow = true;
  group.add(plinthUpper);

  // 2. Discreet matte antique-gold cradle & upper halo merged into 1 draw call
  const lowerRingGeo = new THREE.TorusGeometry(0.7, 0.08, 6, 12);
  lowerRingGeo.rotateX(Math.PI / 2);
  lowerRingGeo.translate(0, 0.88, 0);
  const upperHaloGeo = new THREE.TorusGeometry(0.46, 0.05, 6, 12);
  upperHaloGeo.rotateX(Math.PI / 2);
  upperHaloGeo.translate(0, 2.45, 0);
  const brassMesh = new THREE.Mesh(
    mergeStaticGeometries([lowerRingGeo, upperHaloGeo]),
    brassMat
  );
  brassMesh.castShadow = true;
  group.add(brassMesh);

  // 3. Primary faceted levitating matte turquoise crystal spire
  const spire = new THREE.Mesh(new THREE.OctahedronGeometry(0.54, 0), crystalMat);
  spire.scale.set(0.84, 1.65, 0.84);
  spire.position.y = 1.82;
  spire.castShadow = true;
  group.add(spire);

  // 4. Three orbiting miniature crystal shards (1 InstancedMesh draw call, strict matte)
  const shardInst = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.16, 0),
    shardMat,
    3
  );
  for (let i = 0; i < 3; i += 1) {
    const angle = (i * Math.PI * 2) / 3;
    _instDummy.position.set(
      Math.cos(angle) * 0.92,
      1.68 + (i % 2) * 0.24,
      Math.sin(angle) * 0.92
    );
    _instDummy.rotation.set(0, 0, 0.18);
    _instDummy.scale.set(0.75, 1.45, 0.75);
    _instDummy.updateMatrix();
    shardInst.setMatrixAt(i, _instDummy.matrix);
  }
  shardInst.instanceMatrix.needsUpdate = true;
  shardInst.computeBoundingSphere();
  group.add(shardInst);

  return group;
}

export interface HighAltitudeCloudsHandle {
  readonly group: THREE.Group;
  readonly cloudMesh: THREE.InstancedMesh;
  readonly cloudAltitudes: readonly number[];
  readonly cloudRadii: readonly number[];
  update(dt: number, elapsed: number, reducedMotion: boolean): void;
  applyPalette(theme: DioramaPaletteTheme): void;
}

/**
 * Builds distant high-altitude Low Poly matte cloud clusters orbiting strictly in the
 * upper sky ring (altitude y in [21, 29], horizontal radius in [48, 72]) using a single
 * GPU InstancedMesh (1 draw call total) so they never intersect terrain or bloat draw calls.
 */
export function buildHighAltitudeClouds(
  theme: DioramaPaletteTheme,
  seed = 104729
): HighAltitudeCloudsHandle {
  const group = new THREE.Group();
  group.name = 'HighAltitudeSkyClouds';

  let s = seed >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };

  const cloudMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.94,
    metalness: 0.0,
    flatShading: true,
  });

  interface CloudLobeSpec {
    readonly localX: number;
    readonly localY: number;
    readonly localZ: number;
    readonly scaleX: number;
    readonly scaleY: number;
    readonly scaleZ: number;
    readonly isCrown: boolean;
  }

  interface CloudClusterSpec {
    readonly radius: number;
    readonly baseY: number;
    readonly speed: number;
    angle: number;
    readonly lobes: readonly CloudLobeSpec[];
  }

  const clusters: CloudClusterSpec[] = [];
  const cloudAltitudes: number[] = [];
  const cloudRadii: number[] = [];
  let totalLobes = 0;

  const cloudCount = 8;
  for (let i = 0; i < cloudCount; i += 1) {
    const baseLobes = 4 + (i % 2);
    const lobes: CloudLobeSpec[] = [];
    for (let j = 0; j < baseLobes; j += 1) {
      const t = j / Math.max(1, baseLobes - 1) - 0.5;
      const r = 2.75 - Math.abs(t) * 1.05;
      lobes.push({
        localX: t * 5.4,
        localY: (1 - Math.abs(t) * 1.2) * 0.45,
        localZ: j % 2 === 0 ? 0.55 : -0.55,
        scaleX: r * 1.38,
        scaleY: r * 0.78,
        scaleZ: r * 1.12,
        isCrown: false,
      });
      totalLobes += 1;
    }
    // Upper plump cumulus crown puff giving authentic Cozy 3D cloud volume
    lobes.push({
      localX: i % 2 === 0 ? 0.4 : -0.4,
      localY: 1.55,
      localZ: 0.1,
      scaleX: 2.35,
      scaleY: 1.52,
      scaleZ: 1.95,
      isCrown: true,
    });
    totalLobes += 1;

    const radius = 50 + rand() * 20;
    const baseY = 21.5 + rand() * 7.2;
    const angle = (i / cloudCount) * Math.PI * 2 + rand() * 0.4;
    const speed = 0.008 + rand() * 0.006;
    cloudAltitudes.push(baseY);
    cloudRadii.push(radius);
    clusters.push({ radius, baseY, speed, angle, lobes });
  }

  const cloudMesh = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 1),
    cloudMat,
    totalLobes
  );
  cloudMesh.name = 'HighAltitudeCloudInstances';
  cloudMesh.frustumCulled = false;

  const tintClouds = (activeTheme: DioramaPaletteTheme) => {
    const skyBot = new THREE.Color(activeTheme.skyBottom);
    const crownCol = new THREE.Color('#fdf9f2').lerp(skyBot, 0.26);
    const bellyCol = new THREE.Color('#eae4ec').lerp(skyBot, 0.44);
    let idx = 0;
    for (let c = 0; c < clusters.length; c += 1) {
      for (const lobe of clusters[c].lobes) {
        cloudMesh.setColorAt(idx, lobe.isCrown ? crownCol : bellyCol);
        idx += 1;
      }
    }
    if (cloudMesh.instanceColor) {
      cloudMesh.instanceColor.needsUpdate = true;
    }
  };

  const syncMatrices = (elapsed: number) => {
    let idx = 0;
    for (let c = 0; c < clusters.length; c += 1) {
      const cluster = clusters[c];
      const cx = Math.cos(cluster.angle) * cluster.radius;
      const cz = Math.sin(cluster.angle) * cluster.radius;
      const cy = cluster.baseY + Math.sin(elapsed * 0.35 + c) * 0.3;
      const rotY = -cluster.angle;
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);

      for (let j = 0; j < cluster.lobes.length; j += 1) {
        const lobe = cluster.lobes[j];
        const wx = cx + lobe.localX * cosR + lobe.localZ * sinR;
        const wz = cz - lobe.localX * sinR + lobe.localZ * cosR;
        _instDummy.position.set(wx, cy + lobe.localY, wz);
        _instDummy.rotation.set(0, rotY, 0);
        _instDummy.scale.set(lobe.scaleX, lobe.scaleY, lobe.scaleZ);
        _instDummy.updateMatrix();
        cloudMesh.setMatrixAt(idx, _instDummy.matrix);
        idx += 1;
      }
    }
    cloudMesh.instanceMatrix.needsUpdate = true;
  };
  syncMatrices(0);
  tintClouds(theme);
  group.add(cloudMesh);

  return {
    group,
    cloudMesh,
    cloudAltitudes,
    cloudRadii,
    update(dt: number, elapsed: number, reducedMotion: boolean) {
      if (reducedMotion) return;
      for (let i = 0; i < clusters.length; i += 1) {
        clusters[i].angle += dt * clusters[i].speed;
      }
      syncMatrices(elapsed);
    },
    applyPalette(nextTheme: DioramaPaletteTheme) {
      tintClouds(nextTheme);
    },
  };
}

export interface AldeaBrisaTerrainHandle {
  readonly group: THREE.Group;
  readonly mainTopY: number;
  readonly grassPrimaryMat: THREE.MeshStandardMaterial;
  readonly grassSecondaryMat: THREE.MeshStandardMaterial;
  readonly sandPathMat: THREE.MeshStandardMaterial;
  readonly waterMat: THREE.ShaderMaterial;
  readonly strataMaterials: readonly THREE.MeshStandardMaterial[];
  readonly updateWaterfallMist: (elapsed: number) => void;
  readonly updateWater: (elapsed: number) => void;
  readonly updateSunLighting: (
    sunDirection: THREE.Vector3,
    sunColor: THREE.Color,
    skyBottomColor: THREE.Color,
    fogColor: THREE.Color,
    goldenFactor?: number
  ) => void;
  readonly applyWaterPalette: (theme: DioramaPaletteTheme) => void;
  readonly applyTerrainPalette: (theme: DioramaPaletteTheme) => void;
}

/**
 * Builds a single merged BufferGeometry for all contoured organic dirt paths + Plaza apron
 * + south lookout pad, hugging exact terrain height with gently tucked beveled skirts
 * so paths never produce sawtooth terrain triangles or Z-fighting.
 */
function buildContouredOrganicPathsGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const tmpCol = new THREE.Color();
  const cCenter = new THREE.Color('#fff9ed');
  const cShoulder = new THREE.Color('#eee1cc');
  const cSecondaryCenter = new THREE.Color('#f2e6d3');
  const cSkirt = new THREE.Color('#bfb78e');

  const pushDiscPad = (
    cx: number,
    cz: number,
    innerR: number,
    outerR: number,
    segs: number
  ) => {
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];

    // Center vertex (sunlit warm compacted earth)
    pos.push(cx, sampleAldeaBrisaBedHeight(cx, cz) + 0.015, cz);
    col.push(cCenter.r, cCenter.g, cCenter.b);

    // Inner shoulder ring (soft irregular perimeter)
    for (let s = 0; s < segs; s += 1) {
      const a = (s / segs) * Math.PI * 2;
      const wobble = 1 + Math.sin(a * 5 + cx) * 0.045 + Math.cos(a * 3 - cz) * 0.032;
      const x = cx + Math.cos(a) * innerR * wobble;
      const z = cz + Math.sin(a) * innerR * wobble;
      pos.push(x, sampleAldeaBrisaBedHeight(x, z) + 0.01, z);
      const reg = sampleCozyRegionalField(x, z, 3.1);
      tmpCol.copy(cShoulder).lerp(cCenter, reg.sunlit * 0.45);
      col.push(tmpCol.r, tmpCol.g, tmpCol.b);
    }

    // Outer tucked bevel skirt dipping smoothly beneath painterly meadow turf
    for (let s = 0; s < segs; s += 1) {
      const a = (s / segs) * Math.PI * 2;
      const wobble = 1 + Math.sin(a * 5 + cx) * 0.048 + Math.cos(a * 3 - cz) * 0.036;
      const x = cx + Math.cos(a) * outerR * wobble;
      const z = cz + Math.sin(a) * outerR * wobble;
      pos.push(x, sampleAldeaBrisaBedHeight(x, z) - 0.048, z);
      col.push(cSkirt.r, cSkirt.g, cSkirt.b);
    }

    for (let s = 0; s < segs; s += 1) {
      const next = (s + 1) % segs;
      idx.push(0, 1 + next, 1 + s);
      const a = 1 + s;
      const b = 1 + next;
      const c = 1 + segs + s;
      const d = 1 + segs + next;
      idx.push(a, b, d);
      idx.push(a, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    // Compute smooth normals BEFORE converting to non-indexed so dirt surfaces stay velvety
    g.computeVertexNormals();
    parts.push(g);
  };

  // Central Village Plaza clearing & South Bridge Lookout landing pad
  pushDiscPad(0, 0, 4.58, 5.06, 30);
  pushDiscPad(-2.0, 20.15, 2.12, 2.48, 22);

  // Smooth Catmull-Rom dirt trail ribbons with 5-point cross-sections (tucked L, shoulder L, crowned center, shoulder R, tucked R)
  for (const spec of ALDEA_PATH_CURVES) {
    const isSecondary = (spec.hierarchy ?? 'primary') === 'secondary';
    const samples = sampleOrganicPathCurve(spec, 9);
    if (samples.length < 2) continue;

    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];

    for (let i = 0; i < samples.length; i += 1) {
      const pt = samples[i];
      const endFade =
        i === 0 || i === samples.length - 1
          ? 0.72
          : i === 1 || i === samples.length - 2
            ? 0.92
            : 1.0;
      const reg = sampleCozyRegionalField(pt.x, pt.z, 1.7);
      // Irregular organic edge breathing so straight borders break naturally
      const edgeWobbleL = 1 + reg.edgeNoise * (isSecondary ? 0.12 : 0.07);
      const edgeWobbleR = 1 - reg.edgeNoise * (isSecondary ? 0.11 : 0.06);
      const hwL = pt.halfWidth * endFade * edgeWobbleL;
      const hwR = pt.halfWidth * endFade * edgeWobbleR;
      const skirtL = hwL + (isSecondary ? 0.24 : 0.2);
      const skirtR = hwR + (isSecondary ? 0.24 : 0.2);
      const nx = -pt.tz;
      const nz = pt.tx;

      const baseCenterCol = isSecondary ? cSecondaryCenter : cCenter;
      const offsets: readonly [number, number, number][] = [
        [-skirtL, -0.048, 0],
        [-hwL * 0.78, 0.009, 1],
        [0, 0.015, 2],
        [hwR * 0.78, 0.009, 1],
        [skirtR, -0.048, 0],
      ];

      for (const [lat, dy, role] of offsets) {
        const vx = pt.x + nx * lat;
        const vz = pt.z + nz * lat;
        const vy = sampleAldeaBrisaBedHeight(vx, vz) + dy;
        pos.push(vx, vy, vz);
        if (role === 0) {
          tmpCol.copy(cSkirt);
        } else if (role === 2) {
          tmpCol
            .copy(baseCenterCol)
            .multiplyScalar(0.95 + reg.sunlit * 0.08 - reg.olive * 0.04);
        } else {
          tmpCol
            .copy(cShoulder)
            .multiplyScalar(0.92 + reg.sunlit * 0.06 - reg.olive * 0.05);
        }
        col.push(tmpCol.r, tmpCol.g, tmpCol.b);
      }

      if (i > 0) {
        const prevRow = (i - 1) * 5;
        const currRow = i * 5;
        for (let k = 0; k < 4; k += 1) {
          const a = prevRow + k;
          const b = prevRow + k + 1;
          const c = currRow + k;
          const d = currRow + k + 1;
          idx.push(a, b, c);
          idx.push(b, d, c);
        }
      }
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    parts.push(g);
  }

  return mergeVertexColoredGeometries(parts);
}

/**
 * Builds the subdivided sinuous Río Brisa + Remanso lagoon + SW waterfall geometry
 * with per-vertex physical depth, bank proximity, and downstream flow UVs.
 */
function buildRioBrisaWaterGeometry(): THREE.BufferGeometry {
  const waterY = RIO_BRISA_WATER_Y;
  const crossSegs = 10;
  const riverSegs = 56;
  const startX = 21.1;
  const endX = -17.0;

  interface SpineStation {
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly nx: number;
    readonly nz: number;
    readonly halfW: number;
    readonly bowOut: number;
    readonly flowDist: number;
    readonly cascadeFactor: number;
  }

  const stations: SpineStation[] = [];
  let accumFlow = 0;

  for (let i = 0; i <= riverSegs; i += 1) {
    const t = i / riverSegs;
    const x = THREE.MathUtils.lerp(startX, endX, t);
    const profile = getRioBrisaProfile(x);
    const z = profile.centerZ;
    // Derivative dZ/dX for accurate perpendicular cross-sections along the sinuous curve
    const eps = 0.08;
    const dzdx = (getRioBrisaCenterZ(x + eps) - getRioBrisaCenterZ(x - eps)) / (2 * eps);
    // Downstream flow direction is (-1, -dzdx)
    const tx = -1;
    const tz = -dzdx;
    const tLen = Math.hypot(tx, tz) || 1;
    const utx = tx / tLen;
    const utz = tz / tLen;
    // Right-hand perpendicular in XZ
    const nx = -utz;
    const nz = utx;

    if (i > 0) {
      const prev = stations[i - 1];
      accumFlow += Math.hypot(x - prev.x, z - prev.z);
    }

    // Extend slightly beyond exact waterline so the transparent edge feathers seamlessly into the sloped sandy bank
    const halfW = profile.waterHalfWidth + 0.34;
    stations.push({
      x,
      y: waterY,
      z,
      nx,
      nz,
      halfW,
      bowOut: 0,
      flowDist: accumFlow,
      cascadeFactor: smoothstepRange(-15.8, -17.0, x) * 0.35,
    });
  }

  // Wide, volumetric SW waterfall curving squarely over the SW cliff rim (zero edge-on pinch!)
  const lip = stations[stations.length - 1];
  const lipRadialLen = Math.hypot(lip.x, lip.z) || 1;
  const fallDirX = lip.x / lipRadialLen; // ≈ -0.694 (outward SW over cliff)
  const fallDirZ = lip.z / lipRadialLen; // ≈ +0.720
  // Tangent perpendicular to outward SW cliff normal, oriented to match lip.nx/nz (dot > 0 -> zero twist!)
  let cliffTanX = -fallDirZ;
  let cliffTanZ = fallDirX;
  if (cliffTanX * lip.nx + cliffTanZ * lip.nz < 0) {
    cliffTanX = -cliffTanX;
    cliffTanZ = -cliffTanZ;
  }

  // [outwardDist, dropY, halfWidth, bowOut3D, alignT, cascadeFactor]
  const waterfallSteps: readonly [number, number, number, number, number, number][] = [
    [0.52, -0.08, 1.72, 0.14, 0.35, 0.58],
    [1.12, -0.42, 1.68, 0.28, 0.72, 0.85],
    [1.62, -1.25, 1.62, 0.38, 0.94, 0.96],
    [1.96, -2.95, 1.54, 0.44, 1.0, 1.0],
    [2.22, -6.1, 1.46, 0.45, 1.0, 1.0],
    [2.44, -10.5, 1.38, 0.45, 1.0, 1.0],
  ];
  for (const [outDist, dy, wHalf, bowOut, alignT, cascade] of waterfallSteps) {
    const prev = stations[stations.length - 1];
    const wx = lip.x + fallDirX * outDist;
    const wy = waterY + dy;
    const wz = lip.z + fallDirZ * outDist;
    const rawNx = THREE.MathUtils.lerp(lip.nx, cliffTanX, alignT);
    const rawNz = THREE.MathUtils.lerp(lip.nz, cliffTanZ, alignT);
    const nLen = Math.hypot(rawNx, rawNz) || 1;
    accumFlow += Math.hypot(wx - prev.x, wy - prev.y, wz - prev.z);
    stations.push({
      x: wx,
      y: wy,
      z: wz,
      nx: rawNx / nLen,
      nz: rawNz / nLen,
      halfW: wHalf,
      bowOut,
      flowDist: accumFlow,
      cascadeFactor: cascade,
    });
  }

  const cols = crossSegs + 1;
  const positions: number[] = [];
  const depths: number[] = [];
  const bankEdges: number[] = [];
  const flowUvs: number[] = [];
  const cascades: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < stations.length; i += 1) {
    const st = stations[i];
    const eastCapFade = 1 - smoothstepRange(19.6, 21.1, st.x);

    for (let j = 0; j <= crossSegs; j += 1) {
      const u = j / crossSegs; // 0..1 across width
      const s = u * 2 - 1; // -1..+1
      // Gentle 3D horseshoe curvature across waterfall curtain so it reads voluminous from every angle
      const archBow = (1 - s * s) * st.bowOut;
      const vx = st.x + st.nx * (s * st.halfW) + fallDirX * archBow;
      const vz = st.z + st.nz * (s * st.halfW) + fallDirZ * archBow;
      const vy = st.y;
      positions.push(vx, vy, vz);

      // Compute physical local water depth over the carved riverbed (0 at shore -> ~0.95 in Remanso core)
      const bedY = sampleAldeaBrisaBedHeight(vx, vz);
      const rawDepth = st.cascadeFactor > 0.45 ? 0.72 : Math.max(0, waterY - bedY);
      depths.push(rawDepth * eastCapFade);

      // Distance from nearest shoreline (0 at bank -> 1 in mid-channel)
      const bankEdge = Math.max(0, 1 - Math.abs(s)) * eastCapFade;
      bankEdges.push(bankEdge);
      flowUvs.push(st.flowDist, u);
      cascades.push(st.cascadeFactor);
    }

    if (i > 0) {
      const prevRow = (i - 1) * cols;
      const currRow = i * cols;
      for (let j = 0; j < crossSegs; j += 1) {
        const a = prevRow + j;
        const b = prevRow + j + 1;
        const c = currRow + j;
        const d = currRow + j + 1;
        indices.push(a, b, c);
        indices.push(b, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aWaterDepth', new THREE.Float32BufferAttribute(depths, 1));
  geo.setAttribute('aBankEdge', new THREE.Float32BufferAttribute(bankEdges, 1));
  geo.setAttribute('aFlowUv', new THREE.Float32BufferAttribute(flowUvs, 2));
  geo.setAttribute('aCascade', new THREE.Float32BufferAttribute(cascades, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Expanded Low Poly Aldea Brisa floating island (radius ~25.5 m) with:
 * - Refined continuous triangulated meadow & sculpted Remanso riverbed (no zigzag road edges)
 * - Dedicated contoured organic dirt paths following Catmull-Rom curves
 * - Sinuous Río Brisa + Remanso lagoon with translucent animated GLSL depth/ripple/sunlight shader
 * - Faceted cliff strata & animated SW waterfall mist
 */
export function buildAldeaBrisaTerrain(
  theme: DioramaPaletteTheme
): AldeaBrisaTerrainHandle {
  const group = new THREE.Group();
  group.name = 'AldeaBrisaExpandedTerrain';

  const mainTopY = ALDEA_MAIN_TOP_Y;

  // 1. Cozy Low Poly smooth-shaded alpine painterly meadow terrain (multi-layer splat + organic gradients, 1 DC)
  const grassPrimaryMat = applyCozyPainterlySurface(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.91,
      metalness: 0.02,
      flatShading: false,
    }),
    'cozy_meadow',
    {
      detailStrength: 1.0,
      mossStrength: 0.42,
      useTerrainSplat: true,
      rockColor: '#9e988c',
      earthColor: theme.sandPath,
      mossColor: '#5f7e34',
    }
  );
  const grassSecondaryMat = new THREE.MeshStandardMaterial({
    color: theme.grassSecondary,
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });
  const sandPathMat = applyCozyPainterlySurface(
    new THREE.MeshStandardMaterial({
      color: theme.sandPath,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02,
      flatShading: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    'cozy_dirt_path',
    {
      detailStrength: 1.0,
      earthColor: theme.sandPath,
    }
  );

  const rings = 46;
  const segs = 76;
  const maxR = 25.4;
  const indexedPositions: number[] = [];
  const indices: number[] = [];

  // Deterministic 2D hash in [0, 1] for organic vertex jitter & crisp per-triangle Low Poly tonal facets
  const hash2D = (a: number, b: number): number => {
    const h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123;
    return h - Math.floor(h);
  };

  // Center vertex (index 0)
  const c0y = sampleAldeaBrisaBedHeight(0, 0);
  indexedPositions.push(0, c0y, 0);

  for (let r = 1; r <= rings; r += 1) {
    const radius = (r / rings) * maxR;
    for (let s = 0; s < segs; s += 1) {
      const angle = (s / segs) * Math.PI * 2;
      const edgeWave =
        r === rings ? 1 + Math.sin(angle * 5) * 0.028 + Math.cos(angle * 3) * 0.02 : 1;
      let x = Math.cos(angle) * radius * edgeWave;
      let z = Math.sin(angle) * radius * edgeWave;

      // Organic XZ vertex jitter on open interior meadow breaks concentric ring lines
      if (r >= 3 && r <= rings - 2) {
        const reliefMask = computeAldeaMeadowReliefMask(x, z);
        if (reliefMask > 0.04) {
          const jx = (hash2D(r * 1.37, s * 2.91) - 0.5) * 0.34 * reliefMask;
          const jz = (hash2D(s * 1.83, r * 3.19) - 0.5) * 0.34 * reliefMask;
          x += jx;
          z += jz;
        }
      }

      const y = sampleAldeaBrisaBedHeight(x, z) + computeAldeaMeadowMicroRelief(x, z);
      indexedPositions.push(x, y, z);
    }
  }

  // Center fan triangles
  for (let s = 0; s < segs; s += 1) {
    const next = (s + 1) % segs;
    indices.push(0, 1 + next, 1 + s);
  }
  // Concentric rings with deterministic alternating quad diagonals for organic Cozy Low Poly triangulation
  for (let r = 1; r < rings; r += 1) {
    const ringStart = 1 + (r - 1) * segs;
    const nextRingStart = 1 + r * segs;
    for (let s = 0; s < segs; s += 1) {
      const next = (s + 1) % segs;
      const a = ringStart + s;
      const b = ringStart + next;
      const c = nextRingStart + s;
      const d = nextRingStart + next;
      const flipDiag = hash2D(r * 5.3, s * 7.1) > 0.5;
      if (flipDiag) {
        indices.push(a, b, c);
        indices.push(b, d, c);
      } else {
        indices.push(a, b, d);
        indices.push(a, d, c);
      }
    }
  }

  // Thick overhanging Low Poly grass turf lip (0.44 m vertical skirt around the outer island rim — 0 extra DC)
  const outerRingStart = 1 + (rings - 1) * segs;
  const skirtRingStart = indexedPositions.length / 3;
  const skirtBottomRing: [number, number, number][] = [];
  for (let s = 0; s < segs; s += 1) {
    const oIdx = (outerRingStart + s) * 3;
    const ox = indexedPositions[oIdx];
    const oy = indexedPositions[oIdx + 1];
    const oz = indexedPositions[oIdx + 2];
    const drop = 0.44 + (s % 2 === 0 ? 0.08 : -0.05);
    const sx = ox * 0.992;
    const sy = oy - drop;
    const sz = oz * 0.992;
    indexedPositions.push(sx, sy, sz);
    skirtBottomRing.push([sx, sy, sz]);
  }
  for (let s = 0; s < segs; s += 1) {
    const next = (s + 1) % segs;
    const a = outerRingStart + s;
    const b = outerRingStart + next;
    const c = skirtRingStart + s;
    const d = skirtRingStart + next;
    indices.push(a, b, d);
    indices.push(a, d, c);
  }

  // Unified Cozy Low Poly stepped rock cone with horizontal strata terraces, vertical stone buttresses,
  // exposed woody roots, overhanging scalloped 3D grass turf lip, floral vines & floating shards (3 DC total)
  const aldeaRimPoints: THREE.Vector3[] = [];
  const aldeaSeamPoints: THREE.Vector3[] = [];
  for (let s = 0; s < segs; s += 1) {
    const oIdx = (outerRingStart + s) * 3;
    aldeaRimPoints.push(
      new THREE.Vector3(
        indexedPositions[oIdx],
        indexedPositions[oIdx + 1],
        indexedPositions[oIdx + 2]
      )
    );
    const [bx, by, bz] = skirtBottomRing[s];
    aldeaSeamPoints.push(new THREE.Vector3(bx, by, bz));
  }
  const resolveAldeaPedestalPalette = (activeTheme: DioramaPaletteTheme) => {
    const top = new THREE.Color(activeTheme.grassPrimary)
      .offsetHSL(-0.03, 0.04, 0.08)
      .getHexString();
    return createDefaultCozyPedestalPalette({
      turfTopHex: `#${top}`,
      turfMidHex: activeTheme.grassPrimary,
      turfShadeHex: activeTheme.grassSecondary,
      strataHexes: activeTheme.strataColors,
      buttressStoneHex: '#a89a8c',
      rootWoodHex: '#6e472b',
    });
  };
  const aldeaPedestal = buildCozyFloatingPedestal({
    rimPoints: aldeaRimPoints,
    seamPoints: aldeaSeamPoints,
    seed: 40419,
    palette: resolveAldeaPedestalPalette(theme),
    includeCliffSpire: true,
    floralVines: true,
    underShardCount: 12,
    shouldSkipRimPoint: (rx, rz) =>
      rx < -4.0 && getRioBrisaChannelDistance(rx, rz).absDistFromSpine < 3.6,
    overhangMeshName: 'AldeaBrisaCozyRimOverhang',
    cliffMeshName: 'AldeaBrisaWatertightCliff',
    shardsMeshName: 'AldeaBrisaFloatingUnderShards',
  });
  const cliffMat =
    (aldeaPedestal.cliffMesh?.material as THREE.MeshStandardMaterial | undefined) ??
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.03,
      flatShading: true,
    });
  const strataMaterials: readonly THREE.MeshStandardMaterial[] = [cliffMat];
  group.add(aldeaPedestal.group);

  // Keep indexed smooth-shaded Cozy Low Poly geometry so triangle edges soften into continuous organic gradients
  const terrainGeo = new THREE.BufferGeometry();
  terrainGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(indexedPositions, 3)
  );
  terrainGeo.setIndex(indices);
  terrainGeo.computeVertexNormals();

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const normAttr = terrainGeo.attributes.normal as THREE.BufferAttribute;
  const vertCount = posAttr.count;
  const vertColors = new Float32Array(vertCount * 3);
  const colorAttr = new THREE.BufferAttribute(vertColors, 3);
  terrainGeo.setAttribute('color', colorAttr);

  // Precompute per-vertex organic regional & path-proximity descriptors once for <1 ms palette switching
  const vertX = new Float32Array(vertCount);
  const vertY = new Float32Array(vertCount);
  const vertZ = new Float32Array(vertCount);
  const vertSunBias = new Float32Array(vertCount);
  const vertMicroHash = new Float32Array(vertCount);
  const vertPathSignedDist = new Float32Array(vertCount);
  const vertPathIsPrimary = new Uint8Array(vertCount);
  const vertSunlit = new Float32Array(vertCount);
  const vertOlive = new Float32Array(vertCount);
  const vertDryOchre = new Float32Array(vertCount);
  const vertLush = new Float32Array(vertCount);
  const vertEdgeNoise = new Float32Array(vertCount);
  const terrainWeights = new Float32Array(vertCount * 4);

  for (let v = 0; v < vertCount; v += 1) {
    const vx = posAttr.getX(v);
    const vy = posAttr.getY(v);
    const vz = posAttr.getZ(v);
    vertX[v] = vx;
    vertY[v] = vy;
    vertZ[v] = vz;

    const nx = normAttr.getX(v);
    const ny = normAttr.getY(v);
    const nz = normAttr.getZ(v);
    vertSunBias[v] = THREE.MathUtils.clamp(
      nx * 0.52 + nz * 0.34 + (ny - 0.96) * 1.1,
      -0.4,
      0.4
    );
    vertMicroHash[v] = hash2D(vx * 1.73 + v * 0.05, vz * 2.11 - v * 0.03);

    const pathInfo = getAldeaPathDistanceInfo(vx, vz);
    vertPathSignedDist[v] = pathInfo.signedDist;
    vertPathIsPrimary[v] = pathInfo.hierarchy === 'primary' ? 1 : 0;

    const reg = sampleCozyRegionalField(vx, vz, 0);
    vertSunlit[v] = reg.sunlit;
    vertOlive[v] = reg.olive;
    vertDryOchre[v] = reg.dryOchre;
    vertLush[v] = reg.lush;
    vertEdgeNoise[v] = reg.edgeNoise;

    const wIdx = v * 4;
    if (v >= skirtRingStart) {
      terrainWeights[wIdx] = 0;
      terrainWeights[wIdx + 1] = 0.74;
      terrainWeights[wIdx + 2] = 0.25;
      terrainWeights[wIdx + 3] = 0;
    } else {
      const pathBlend = computeCozyPathEdgeBlend(
        pathInfo.signedDist,
        reg.edgeNoise,
        pathInfo.hierarchy
      );
      const earthWeight = THREE.MathUtils.clamp(
        pathBlend.soilBlend * 0.96 + pathBlend.dryRimBlend * 0.34,
        0,
        1
      );

      // Soft alpine rock emerges gently on steeper hillsides, rocky Río Brisa banks & outer cliff shoulders
      const slopeRock = smoothstepRange(0.11, 0.36, 1 - ny) * 0.84;
      const rimRock = smoothstepRange(22.4, 25.1, Math.hypot(vx, vz)) * 0.62;
      let riverRock = 0;
      let riverMoisture = 0;
      const river = getRioBrisaChannelDistance(vx, vz);
      if (river.insideSpanX) {
        const eastFade = 1 - smoothstepRange(19.5, 22.0, vx);
        const bankBand =
          smoothstepRange(
            river.profile.bankHalfWidth + 0.35,
            river.profile.waterHalfWidth + 0.04,
            river.absDistFromSpine
          ) * eastFade;
        const aboveWaterMask =
          1 - smoothstepRange(0.02, 0.24, Math.max(0, RIO_BRISA_WATER_Y - vy));
        riverRock =
          bankBand * aboveWaterMask * (0.28 + smoothstepRange(0.04, 0.22, 1 - ny) * 0.54);
        riverMoisture =
          smoothstepRange(
            river.profile.bankHalfWidth + 1.8,
            river.profile.waterHalfWidth + 0.15,
            river.absDistFromSpine
          ) *
          eastFade *
          0.85;
      }

      const rawRock = Math.min(
        1,
        Math.max(slopeRock, riverRock, rimRock) + slopeRock * 0.22
      );
      const rockWeight = THREE.MathUtils.clamp(
        rawRock * (1 - Math.min(1, earthWeight * 1.18)),
        0,
        1
      );
      const moistureWeight = THREE.MathUtils.clamp(riverMoisture + reg.lush * 0.52, 0, 1);
      const crestSunWeight = THREE.MathUtils.clamp(
        smoothstepRange(0.4, 1.85, vy) * 0.72 + reg.sunlit * 0.38,
        0,
        1
      );

      terrainWeights[wIdx] = earthWeight;
      terrainWeights[wIdx + 1] = rockWeight;
      terrainWeights[wIdx + 2] = moistureWeight;
      terrainWeights[wIdx + 3] = crestSunWeight;
    }
  }
  terrainGeo.setAttribute(
    'aTerrainWeights',
    new THREE.Float32BufferAttribute(terrainWeights, 4)
  );

  const cGrassMeadow = new THREE.Color();
  const cGrassWarm = new THREE.Color();
  const cGrassOlive = new THREE.Color();
  const cGrassDryOchre = new THREE.Color();
  const cGrassShade = new THREE.Color();
  const cPathEarth = new THREE.Color();
  const cShoreSand = new THREE.Color();
  const cShallowBed = new THREE.Color();
  const cDeepBed = new THREE.Color();
  const tmpCol = new THREE.Color();

  const applyTerrainPalette = (activeTheme: DioramaPaletteTheme) => {
    // Cozy Low Poly "Clásica Acogedora" regional palette derived dynamically from activeTheme
    const primary = new THREE.Color(activeTheme.grassPrimary);
    const secondary = new THREE.Color(activeTheme.grassSecondary);
    const sandCol = new THREE.Color(activeTheme.sandPath);
    const sunCol = new THREE.Color(activeTheme.sunColor);

    cGrassMeadow.copy(primary);
    cGrassWarm.copy(primary).offsetHSL(-0.042, 0.04, 0.085).lerp(sunCol, 0.12);
    cGrassOlive.copy(secondary).offsetHSL(-0.02, -0.04, -0.015);
    cGrassDryOchre.copy(primary).lerp(sandCol, 0.56);
    cGrassShade.copy(secondary).lerp(primary, 0.25).multiplyScalar(0.86);
    cPathEarth.copy(sandCol).multiplyScalar(0.95);

    cShoreSand.copy(sandCol).lerp(new THREE.Color('#ccb489'), 0.32);
    cShallowBed.set(activeTheme.waterGlow).lerp(new THREE.Color('#98b698'), 0.52);
    cDeepBed.set(activeTheme.waterColor).lerp(new THREE.Color('#395e66'), 0.5);

    for (let v = 0; v < vertCount; v += 1) {
      const vx = vertX[v];
      const vy = vertY[v];
      const vz = vertZ[v];

      if (v >= skirtRingStart) {
        tmpCol.copy(cGrassShade).lerp(cGrassOlive, vertMicroHash[v] * 0.35);
      } else {
        const zones = sampleAldeaMeadowPatchZones(vx, vz);

        // Smooth organic regional transitions (meadow -> warm sunlit -> olive -> subtle dry ochre)
        tmpCol.copy(cGrassMeadow);
        tmpCol.lerp(
          cGrassWarm,
          THREE.MathUtils.clamp(vertSunlit[v] * 0.58 + zones.sunPatch * 0.28, 0, 0.78)
        );
        tmpCol.lerp(
          cGrassOlive,
          THREE.MathUtils.clamp(vertOlive[v] * 0.55 + zones.mossCluster * 0.24, 0, 0.66)
        );
        tmpCol.lerp(
          cGrassDryOchre,
          THREE.MathUtils.clamp(vertDryOchre[v] * 0.52, 0, 0.52)
        );
        tmpCol.lerp(
          cGrassShade,
          THREE.MathUtils.clamp(vertLush[v] * 0.24 + zones.shadeCluster * 0.24, 0, 0.42)
        );

        // Subtle warm hilltop sunlit tint on gentle NW/NE rises
        const hillFactor = smoothstepRange(0.55, 1.85, vy);
        if (hillFactor > 0.01) {
          tmpCol.lerp(cGrassWarm, hillFactor * 0.24);
        }

        // Soft natural shading nudge (low contrast so triangles stay calm and cohesive!)
        const lumNudge = 0.965 + vertSunBias[v] * 0.08 + (vertMicroHash[v] - 0.5) * 0.032;
        tmpCol.multiplyScalar(lumNudge);

        // Soft irregular grass -> dry ochre -> compacted earth halo along all paths & plaza
        const pathBlend = computeCozyPathEdgeBlend(
          vertPathSignedDist[v],
          vertEdgeNoise[v],
          vertPathIsPrimary[v] === 1 ? 'primary' : 'secondary'
        );
        if (pathBlend.dryRimBlend > 0.01) {
          tmpCol.lerp(cGrassDryOchre, pathBlend.dryRimBlend * 0.65);
        }
        if (pathBlend.soilBlend > 0.01) {
          tmpCol.lerp(cPathEarth, pathBlend.soilBlend * 0.92);
        }

        // Subtle grounded contact darkening (fake AO) beneath central kiosk & cottage foundations
        const kioskRingAO = 1 - smoothstepRange(3.2, 4.4, Math.hypot(vx, vz));
        let contactAO = kioskRingAO * 0.1;
        const houseFootprints: readonly [number, number, number][] = [
          [-10.2, 1.4, 3.1], // Casa de Mito
          [11.0, -7.8, 3.2], // Capilla / Taller
          [-5.2, -9.8, 3.0], // Casa Norte-Oeste
          [4.8, -11.4, 3.0], // Casa Norte
          [11.6, 5.2, 3.0], // Casa Este
        ];
        for (const [hx, hz, hr] of houseFootprints) {
          const d = Math.hypot(vx - hx, vz - hz);
          if (d < hr + 1.1) {
            contactAO = Math.max(
              contactAO,
              (1 - smoothstepRange(hr * 0.65, hr + 1.0, d)) * 0.13
            );
          }
        }
        if (contactAO > 0.005) {
          tmpCol.multiplyScalar(1 - contactAO);
        }

        // Smooth shoreline & submerged riverbed tinting aligned to exact water depth
        const river = getRioBrisaChannelDistance(vx, vz);
        if (river.insideSpanX) {
          const eastFade = 1 - smoothstepRange(19.5, 22.0, vx);
          const bankMix =
            smoothstepRange(
              river.profile.bankHalfWidth + 0.22,
              river.profile.waterHalfWidth + 0.08,
              river.absDistFromSpine
            ) * eastFade;

          if (bankMix > 0.01) {
            const lushRim = smoothstepRange(0, 0.45, bankMix);
            tmpCol.lerp(cGrassShade, lushRim * 0.26);
            const sandFactor = smoothstepRange(0.28, 0.95, bankMix);
            tmpCol.lerp(cShoreSand, sandFactor * 0.88);

            const subDepth = Math.max(0, RIO_BRISA_WATER_Y - vy);
            if (subDepth > 0.01) {
              const shallowT = smoothstepRange(0.02, 0.3, subDepth);
              const deepT = smoothstepRange(0.26, 0.82, subDepth);
              tmpCol.lerp(cShallowBed, shallowT * 0.72);
              tmpCol.lerp(cDeepBed, deepT * 0.85);
            }
          }
        }
      }

      const baseIdx = v * 3;
      vertColors[baseIdx] = tmpCol.r;
      vertColors[baseIdx + 1] = tmpCol.g;
      vertColors[baseIdx + 2] = tmpCol.b;
    }

    colorAttr.needsUpdate = true;

    // Sync theme-calibrated alpine limestone, compacted earth & moss colors into live shader uniforms
    const cStrata0 = new THREE.Color(activeTheme.strataColors[0]);
    const fogCol = new THREE.Color(activeTheme.fogColor);
    const rockColor = new THREE.Color('#9e988c').lerp(cStrata0, 0.24).lerp(fogCol, 0.16);
    const earthColor = sandCol;
    const mossColor = secondary.clone().lerp(primary, 0.32).multiplyScalar(0.84);

    updateCozySurfacePalette(grassPrimaryMat, {
      rockColor,
      earthColor,
      mossColor,
    });
    updateCozySurfacePalette(sandPathMat, {
      earthColor,
    });
    aldeaPedestal.applyPalette(resolveAldeaPedestalPalette(activeTheme));
  };

  applyTerrainPalette(theme);
  terrainGeo.computeBoundingSphere();

  const terrainMesh = new THREE.Mesh(terrainGeo, grassPrimaryMat);
  terrainMesh.name = 'AldeaBrisaTriangulatedGround';
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // 2. Dedicated Contoured Organic Dirt Paths (zero zigzag edges, zero Z-fighting, 1 draw call)
  const organicPathsGeo = buildContouredOrganicPathsGeometry();
  const organicPathsMesh = new THREE.Mesh(organicPathsGeo, sandPathMat);
  organicPathsMesh.name = 'AldeaBrisaOrganicPaths';
  organicPathsMesh.receiveShadow = true;
  group.add(organicPathsMesh);

  // 3. Sinuous Río Brisa + Remanso Lagoon: Unified Cozy Stylized Water Shader (1 draw call)
  const cozyWater = createCozyWaterMaterial({
    theme,
    flowSpeed: 1.0,
    reflectionStrength: 1.05,
    plungeFadeEnabled: true,
    fogNear: 52.0,
    fogFar: 145.0,
  });
  const waterMat = cozyWater.material;

  const riverMesh = new THREE.Mesh(buildRioBrisaWaterGeometry(), waterMat);
  riverMesh.name = 'RioBrisaWaterRibbon';
  riverMesh.renderOrder = 2;
  group.add(riverMesh);

  // 4. Soft translucent hugged waterfall crest foam & plunge spray veil (ZERO floating grey polyhedrons, 1 DC!)
  const lipEndX = -17.0;
  const lipEndZ = getRioBrisaCenterZ(lipEndX);
  const lipLen = Math.hypot(lipEndX, lipEndZ) || 1;
  const wfDirX = lipEndX / lipLen; // outward SW
  const wfDirZ = lipEndZ / lipLen;
  const wfTanX = -wfDirZ;
  const wfTanZ = wfDirX;
  const wfYaw = Math.atan2(wfDirX, wfDirZ);

  const splashRibbons: CozyWaterfallSplashRibbonSpec[] = [
    ...buildCozyWaterfallSpraySpecs({
      x: lipEndX,
      waterY: RIO_BRISA_WATER_Y,
      z: lipEndZ,
      flowAngleY: wfYaw,
      spanWidth: 3.16,
      plungeDepth: 6.2,
      seed: 2.3,
    }),
  ];
  const pushSprayRibbon = (
    outDist: number,
    across: number,
    yPos: number,
    w: number,
    h: number,
    pitchX: number,
    yawJitter: number,
    seed: number
  ) => {
    splashRibbons.push({
      x: lipEndX + wfDirX * outDist + wfTanX * across,
      y: yPos,
      z: lipEndZ + wfDirZ * outDist + wfTanZ * across,
      width: w,
      height: h,
      rotY: wfYaw + yawJitter,
      pitchX,
      seed,
    });
  };

  // Crest whitewater foam tightly hugging the curved SW waterfall lip (8 soft layered plumes)
  for (let i = 0; i < 8; i += 1) {
    const frac = (i / 7) * 2 - 1;
    const bow = (1 - frac * frac) * 0.3;
    pushSprayRibbon(
      0.85 + bow + (i % 2) * 0.22,
      frac * 1.25,
      RIO_BRISA_WATER_Y - 0.16 - (i % 3) * 0.14,
      1.18 + (i % 2) * 0.25,
      0.74 + (i % 3) * 0.12,
      -0.42 + (i % 2) * 0.18,
      frac * 0.34,
      i * 0.87
    );
  }
  // Mid-fall aerated mist wisps hugging the curved curtain edges
  for (let i = 0; i < 6; i += 1) {
    const frac = (i / 5) * 2 - 1;
    const bow = (1 - frac * frac) * 0.42;
    pushSprayRibbon(
      1.95 + bow,
      frac * 1.05,
      RIO_BRISA_WATER_Y - 1.5 - i * 0.68,
      1.38,
      1.48,
      -0.12,
      frac * 0.42,
      5.2 + i * 1.13
    );
  }
  // Lush sunlit plunge mist cloud where the waterfall meets the lower valley cloud sea
  for (let i = 0; i < 8; i += 1) {
    const frac = (i / 7) * 2 - 1;
    pushSprayRibbon(
      2.32 + Math.cos(i * 1.3) * 0.35,
      frac * 1.65,
      -5.4 - (i % 3) * 0.72,
      2.45 + (i % 2) * 0.65,
      1.98 + (i % 3) * 0.32,
      -0.65 + (i % 2) * 0.25,
      frac * 0.68,
      11.4 + i * 0.91
    );
  }

  const waterfallSplash = createCozyWaterfallSplashMesh(
    splashRibbons,
    theme,
    'RioBrisaWaterfallMist'
  );
  group.add(waterfallSplash.mesh);

  const updateWaterfallMist = (elapsed: number) => {
    waterfallSplash.update(elapsed, false);
  };
  updateWaterfallMist(0);

  const updateWater = (elapsed: number) => {
    cozyWater.update(elapsed, false);
    aldeaPedestal.update(elapsed, false);
  };

  const updateSunLighting = (
    sunDirection: THREE.Vector3,
    sunColor: THREE.Color,
    skyBottomColor: THREE.Color,
    fogColor: THREE.Color,
    goldenFactor = 0
  ) => {
    const clampedGolden = THREE.MathUtils.clamp(goldenFactor, 0, 1);
    cozyWater.updateSolarLighting(
      sunDirection,
      sunColor,
      skyBottomColor,
      fogColor,
      clampedGolden
    );
    waterfallSplash.updateSolarLighting(sunColor, clampedGolden);
  };

  const applyWaterPalette = (nextTheme: DioramaPaletteTheme) => {
    cozyWater.applyPalette(nextTheme);
    waterfallSplash.applyPalette(nextTheme);
  };

  return {
    group,
    mainTopY,
    grassPrimaryMat,
    grassSecondaryMat,
    sandPathMat,
    waterMat,
    strataMaterials,
    updateWaterfallMist,
    updateWater,
    updateSunLighting,
    applyWaterPalette,
    applyTerrainPalette,
  };
}

export interface WindTurbineBuild {
  readonly group: THREE.Group;
  readonly rotorHub: THREE.Group;
}

/**
 * Modern white 3-blade wind turbine (Eólica) matching the Aldea Brisa reference:
 * tapered white mast with subtle terracotta-red base stripe, nacelle, and spinning 3-blade rotor.
 */
export function buildWindTurbine(scale = 1.0): WindTurbineBuild {
  const group = new THREE.Group();
  group.name = 'AldeaBrisaWindTurbine';

  const whiteMat = new THREE.MeshStandardMaterial({
    color: '#eef2f5',
    roughness: 0.78,
    metalness: 0.08,
    flatShading: true,
  });
  const towerMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.8,
    metalness: 0.07,
    flatShading: true,
  });

  const paintPart = (geo: THREE.BufferGeometry, hex: string): THREE.BufferGeometry => {
    const col = new THREE.Color(hex);
    const count = geo.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  };

  // Base concrete footing + red warning band + tapered tower merged into 1 draw call
  const towerGeos: THREE.BufferGeometry[] = [];
  const footing = new THREE.CylinderGeometry(0.52, 0.68, 0.45, 8);
  footing.translate(0, 0.22, 0);
  towerGeos.push(paintPart(footing, '#eef2f5'));

  const mast = new THREE.CylinderGeometry(0.18, 0.44, 6.8, 8);
  mast.translate(0, 3.65, 0);
  towerGeos.push(paintPart(mast, '#eef2f5'));

  const nacelle = new THREE.BoxGeometry(0.56, 0.52, 1.15);
  nacelle.translate(0, 7.12, -0.08);
  towerGeos.push(paintPart(nacelle, '#eef2f5'));

  const stripeGeo = new THREE.CylinderGeometry(0.4, 0.43, 0.42, 8);
  stripeGeo.translate(0, 1.15, 0);
  towerGeos.push(paintPart(stripeGeo, '#d95343'));

  const towerMesh = new THREE.Mesh(mergeVertexColoredGeometries(towerGeos), towerMat);
  towerMesh.castShadow = true;
  towerMesh.receiveShadow = true;
  group.add(towerMesh);

  // Rotating 3-blade rotor hub (noseCone merged with blades -> 1 draw call per rotor)
  const rotorHub = new THREE.Group();
  rotorHub.name = 'WindTurbineRotor';
  rotorHub.position.set(0, 7.12, 0.56);

  const bladeGeos: THREE.BufferGeometry[] = [];
  const noseGeo = new THREE.ConeGeometry(0.24, 0.52, 6);
  noseGeo.rotateX(Math.PI * 0.5);
  noseGeo.translate(0, 0, 0.22);
  bladeGeos.push(noseGeo);
  for (let i = 0; i < 3; i += 1) {
    const angle = (i * Math.PI * 2) / 3;
    const blade = new THREE.BoxGeometry(0.24, 2.75, 0.08);
    blade.translate(0, 1.42, 0);
    blade.rotateZ(angle);
    bladeGeos.push(blade);
  }
  const bladesMesh = new THREE.Mesh(mergeStaticGeometries(bladeGeos), whiteMat);
  bladesMesh.castShadow = true;
  rotorHub.add(bladesMesh);

  group.add(rotorHub);
  group.scale.setScalar(scale);

  return { group, rotorHub };
}

export interface ScenicArenalHorizonHandle {
  readonly group: THREE.Group;
  readonly applyPalette: (theme: DioramaPaletteTheme) => void;
  readonly applyQuality?: (quality: RenderQualityPreset) => void;
  readonly update: (dt: number, elapsed: number, reducedMotion: boolean) => void;
  readonly updateSolarLighting: (
    sunDirection: THREE.Vector3,
    sunColor: THREE.Color,
    skyBottomColor: THREE.Color,
    fogColor: THREE.Color,
    goldenFactor: number
  ) => void;
}

/**
 * Builds a subdivided, organically sculpted Low Poly hill/mountain cone with craggy radial
 * ridges and deterministic height ripples, converted to non-indexed geometry for crisp
 * per-triangle flat vertex coloring.
 */
function buildSculptedHorizonPeakGeometry(
  topRadius: number,
  bottomRadius: number,
  height: number,
  radialSegs: number,
  heightSegs: number,
  centerX: number,
  baseY: number,
  centerZ: number,
  cragStrength: number,
  seed: number
): THREE.BufferGeometry {
  const raw = new THREE.CylinderGeometry(
    topRadius,
    bottomRadius,
    height,
    radialSegs,
    heightSegs,
    false
  );
  const pos = raw.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const tHeight = THREE.MathUtils.clamp((vy + height * 0.5) / height, 0, 1);
    const angle = Math.atan2(vz, vx);
    // Natural ridge spurs radiating down the slopes (attenuated near the summit to prevent spikes)
    const spurWave =
      1 +
      Math.sin(angle * 3 + seed * 1.3 + tHeight * 1.6) * cragStrength +
      Math.cos(angle * 5 - seed * 0.9 - tHeight * 2.1) * (cragStrength * 0.62);
    const radialScale = THREE.MathUtils.lerp(
      spurWave,
      1 + (spurWave - 1) * 0.35,
      tHeight
    );
    // Subtle shoulder terraces on mid-slopes
    const terraceY =
      tHeight > 0.06 && tHeight < 0.96
        ? Math.sin(angle * 4 + seed * 2.1 + tHeight * 5.2) * height * 0.032
        : 0;
    pos.setXYZ(i, vx * radialScale, vy + terraceY, vz * radialScale);
  }
  raw.translate(centerX, baseY + height * 0.5, centerZ);
  const nonIndexed = raw.toNonIndexed();
  raw.dispose();
  // Normalize attribute set before mergeGeometries (position + normal)
  if (nonIndexed.getAttribute('uv')) {
    nonIndexed.deleteAttribute('uv');
  }
  nonIndexed.computeVertexNormals();
  return nonIndexed;
}

interface HorizonFacetMeshHandle {
  readonly mesh: THREE.Mesh;
  readonly recolor: (
    palette: (
      tNormY: number,
      sunBias: number,
      steepness: number,
      fHash: number,
      cx: number,
      cz: number,
      target: THREE.Color
    ) => void
  ) => void;
}

function createFacetedHorizonMesh(
  name: string,
  parts: readonly THREE.BufferGeometry[],
  material: THREE.MeshStandardMaterial
): HorizonFacetMeshHandle {
  const merged = mergeGeometries([...parts], false);
  for (const part of parts) {
    part.dispose();
  }
  if (!merged) {
    throw new Error(`Failed to merge horizon geometry for ${name}`);
  }
  merged.computeVertexNormals();
  merged.computeBoundingBox();
  merged.computeBoundingSphere();

  const posAttr = merged.attributes.position as THREE.BufferAttribute;
  const normAttr = merged.attributes.normal as THREE.BufferAttribute;
  const triCount = posAttr.count / 3;
  const faceColors = new Float32Array(posAttr.count * 3);
  const colorAttr = new THREE.BufferAttribute(faceColors, 3);
  merged.setAttribute('color', colorAttr);

  const minY = merged.boundingBox?.min.y ?? -5;
  const maxY = merged.boundingBox?.max.y ?? 15;
  const spanY = Math.max(0.01, maxY - minY);

  const triNormY = new Float32Array(triCount);
  const triSunBias = new Float32Array(triCount);
  const triSteepness = new Float32Array(triCount);
  const triHash = new Float32Array(triCount);
  const triCx = new Float32Array(triCount);
  const triCz = new Float32Array(triCount);

  const hash2D = (a: number, b: number): number => {
    const h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123;
    return h - Math.floor(h);
  };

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
    triCx[t] = cx;
    triCz[t] = cz;
    triNormY[t] = THREE.MathUtils.clamp((cy - minY) / spanY, 0, 1);
    triSunBias[t] = THREE.MathUtils.clamp(nx * 0.56 + ny * 0.44 + nz * 0.34, -1, 1);
    triSteepness[t] = THREE.MathUtils.clamp(1 - Math.abs(ny), 0, 1);
    triHash[t] = hash2D(cx * 0.47 + t * 0.19, cz * 0.53 - t * 0.11);
  }

  const mesh = new THREE.Mesh(merged, material);
  mesh.name = name;
  const tmpCol = new THREE.Color();

  return {
    mesh,
    recolor(computeFaceColor) {
      for (let t = 0; t < triCount; t += 1) {
        computeFaceColor(
          triNormY[t],
          triSunBias[t],
          triSteepness[t],
          triHash[t],
          triCx[t],
          triCz[t],
          tmpCol
        );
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
    },
  };
}

/**
 * Distant Costa Rican scenic backdrop behind Aldea Brisa (North / -Z):
 * Lake Arenal-inspired valley lake, subdivided Low Poly per-triangle faceted green
 * foothills, alpine mountain ridges, and Volcán Arenal cone with volcanic steam (0 extra DC).
 */
export function buildScenicArenalHorizon(
  theme: DioramaPaletteTheme
): ScenicArenalHorizonHandle {
  const group = new THREE.Group();
  group.name = 'ScenicArenalHorizon';

  // Shared vertical elevation valley-mist uniforms seamlessly dissolving all distant mountain bases
  const valleyMistUniforms = {
    uValleyMistColor: { value: new THREE.Color(theme.skyBottom) },
    uMistLowY: { value: -7.5 },
    uMistHighY: { value: 4.6 },
  };
  const applyVerticalValleyMist = (mat: THREE.MeshStandardMaterial) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uValleyMistColor = valleyMistUniforms.uValleyMistColor;
      shader.uniforms.uMistLowY = valleyMistUniforms.uMistLowY;
      shader.uniforms.uMistHighY = valleyMistUniforms.uMistHighY;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vHorizonWorldY;')
        .replace(
          '#include <worldpos_vertex>',
          '#include <worldpos_vertex>\nvHorizonWorldY = (modelMatrix * vec4(transformed, 1.0)).y;'
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying float vHorizonWorldY;\nuniform vec3 uValleyMistColor;\nuniform float uMistLowY;\nuniform float uMistHighY;'
        )
        .replace(
          '#include <fog_fragment>',
          `
          float vMistT = 1.0 - smoothstep(uMistLowY, uMistHighY, vHorizonWorldY);
          vMistT = vMistT * vMistT;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uValleyMistColor, vMistT * 0.96);
          #include <fog_fragment>
          `
        );
    };
  };

  const lakeMat = new THREE.MeshStandardMaterial({
    color: theme.waterColor,
    roughness: 0.78,
    metalness: 0.08,
    flatShading: true,
  });
  const foothillMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });
  const mountainMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });
  const volcanoMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.91,
    metalness: 0.03,
    flatShading: true,
  });
  const steamMat = new THREE.MeshStandardMaterial({
    color: '#f2f6fa',
    roughness: 0.92,
    metalness: 0.01,
    flatShading: true,
  });
  applyVerticalValleyMist(foothillMat);
  applyVerticalValleyMist(mountainMat);
  applyVerticalValleyMist(volcanoMat);
  applyVerticalValleyMist(lakeMat);

  // 1. Valley Lake (Lago Arenal) nestled gently beneath the valley mist behind the village
  const lakeGeo = new THREE.CylinderGeometry(28, 28, 0.6, 14);
  lakeGeo.scale(1.45, 1, 0.58);
  lakeGeo.translate(-6, -5.4, -68);
  const lakeMesh = new THREE.Mesh(lakeGeo, lakeMat);
  lakeMesh.name = 'ScenicArenalLake';
  group.add(lakeMesh);

  // 2. Subdivided sculpted green rolling foothills around the valley horizon with deep bases into the cloud sea (1 DC)
  const foothillSpecs: readonly [number, number, number, number, number][] = [
    [-46, -58, 26, 22.0, 1.3],
    [-22, -62, 22.5, 20.0, 2.7],
    [16, -64, 25.5, 21.0, 4.1],
    [42, -56, 28.5, 22.7, 5.5],
    [62, -46, 24.5, 20.7, 6.9],
    [-62, -42, 24.5, 20.9, 8.2],
    [72, 16, 25.0, 19.8, 9.4],
    [-74, 20, 24.0, 19.4, 10.6],
    [38, 66, 23.5, 18.8, 11.8],
    [-42, 64, 24.5, 19.2, 13.0],
  ];
  const foothillGeos = foothillSpecs.map(([x, z, r, h, seed]) =>
    buildSculptedHorizonPeakGeometry(r * 0.12, r, h, 10, 5, x, -15.5, z, 0.15, seed)
  );
  const foothills = createFacetedHorizonMesh(
    'ScenicArenalFoothills',
    foothillGeos,
    foothillMat
  );
  group.add(foothills.mesh);

  // 3. Distant 360° faceted Cozy Low Poly alpine mountain range emerging from the cloud sea (1 DC)
  const mountainSpecs: readonly [number, number, number, number, number][] = [
    [-58, -96, 36, 35.5, 11.1],
    [-34, -104, 34, 38.5, 12.7],
    [28, -106, 36, 37.5, 14.3],
    [56, -98, 34, 33.5, 15.9],
    [-82, -82, 32, 30.5, 17.5],
    [80, -80, 32, 31.5, 19.1],
    [102, -16, 35, 31.0, 20.7],
    [-104, -12, 35, 30.2, 22.3],
    [92, 58, 33, 28.8, 23.9],
    [-90, 62, 34, 29.4, 25.5],
    [22, 106, 35, 28.5, 27.1],
    [-28, 104, 34, 29.0, 28.7],
  ];
  const mountainGeos = mountainSpecs.map(([x, z, r, h, seed]) =>
    buildSculptedHorizonPeakGeometry(r * 0.07, r, h, 9, 5, x, -15.5, z, 0.17, seed)
  );
  const mountains = createFacetedHorizonMesh(
    'ScenicArenalMountains',
    mountainGeos,
    mountainMat
  );
  group.add(mountains.mesh);

  // 4. Volcán Arenal (extended volcanic base + mossy shoulder ridge, 1 DC)
  const volcanoGeos = [
    buildSculptedHorizonPeakGeometry(3.2, 35.0, 45.5, 10, 6, -4, -15.5, -108, 0.1, 21.4),
    buildSculptedHorizonPeakGeometry(1.8, 21.0, 29.5, 8, 5, 14, -15.5, -102, 0.13, 25.8),
  ];
  const volcano = createFacetedHorizonMesh(
    'ScenicArenalVolcano',
    volcanoGeos,
    volcanoMat
  );
  group.add(volcano.mesh);

  // 5. Subtle volcanic steam / crater cloud wisp
  const steamGeos: THREE.BufferGeometry[] = [];
  const puffs: readonly [number, number, number, number][] = [
    [-3.5, 31.2, -107.5, 3.2],
    [-0.5, 33.4, -108.0, 4.1],
    [3.8, 34.8, -108.5, 3.5],
  ];
  for (const [px, py, pz, pr] of puffs) {
    const g = new THREE.IcosahedronGeometry(pr, 0);
    g.scale(1.3, 0.65, 1.0);
    g.translate(px, py, pz);
    steamGeos.push(g);
  }
  const steamMesh = new THREE.Mesh(mergeStaticGeometries(steamGeos), steamMat);
  steamMesh.name = 'ScenicArenalSteam';
  group.add(steamMesh);

  // 6. 360° Lower Valley Cloud-Sea & Atmospheric Mist Veil seamlessly erasing the horizon cutoff (1 DC)
  const mistSeaSegs = 48;
  const mistSeaRings = 16;
  const mistSeaInnerR = 14.0;
  const mistSeaOuterR = 265.0;
  const mistSeaPos: number[] = [];
  const mistSeaUvs: number[] = [];
  const mistSeaIdx: number[] = [];
  for (let r = 0; r <= mistSeaRings; r += 1) {
    const frac = r / mistSeaRings;
    // Non-linear radial distribution: dense near island & mountain valleys, sweeping to far horizon
    const rad = mistSeaInnerR + Math.pow(frac, 1.55) * (mistSeaOuterR - mistSeaInnerR);
    // Gently cradles beneath the floating island spire (-8.4 m) and lifts into the mountain valley (-4.8 m)
    const yDip = -8.4 + smoothstepRange(18.0, 56.0, rad) * 3.6;
    for (let s = 0; s <= mistSeaSegs; s += 1) {
      const a = (s / mistSeaSegs) * Math.PI * 2;
      mistSeaPos.push(Math.cos(a) * rad, yDip, Math.sin(a) * rad);
      mistSeaUvs.push(s / mistSeaSegs, frac);
    }
  }
  const ringCols = mistSeaSegs + 1;
  for (let r = 0; r < mistSeaRings; r += 1) {
    for (let s = 0; s < mistSeaSegs; s += 1) {
      const a = r * ringCols + s;
      const b = a + 1;
      const c = (r + 1) * ringCols + s;
      const d = c + 1;
      mistSeaIdx.push(a, c, b);
      mistSeaIdx.push(b, c, d);
    }
  }
  const mistSeaGeo = new THREE.BufferGeometry();
  mistSeaGeo.setAttribute('position', new THREE.Float32BufferAttribute(mistSeaPos, 3));
  mistSeaGeo.setAttribute('uv', new THREE.Float32BufferAttribute(mistSeaUvs, 2));
  mistSeaGeo.setIndex(mistSeaIdx);
  mistSeaGeo.computeVertexNormals();

  const mistSeaUniforms = {
    uTime: { value: 0 },
    uSkyBottom: { value: new THREE.Color(theme.skyBottom) },
    uFogColor: { value: new THREE.Color(theme.fogColor) },
    uSunColor: { value: new THREE.Color(theme.sunColor) },
    uSunDir: { value: new THREE.Vector3(0.45, 0.78, 0.42).normalize() },
    uGoldenFactor: { value: 0.0 },
  };
  const mistSeaMat = new THREE.ShaderMaterial({
    uniforms: mistSeaUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vWorldPos;
      uniform float uTime;
      uniform vec3 uSkyBottom;
      uniform vec3 uFogColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uGoldenFactor;

      float cloudBillow(vec2 p, float t) {
        float w1 = sin(p.x * 0.042 + t * 0.14 + cos(p.y * 0.036 - t * 0.11));
        float w2 = cos(p.x * 0.025 - p.y * 0.048 + t * 0.09);
        float w3 = sin((p.x + p.y) * 0.018 - t * 0.07);
        return clamp((w1 * 0.42 + w2 * 0.34 + w3 * 0.24) * 0.5 + 0.5, 0.0, 1.0);
      }

      void main() {
        float radial = length(vWorldPos.xz);
        // Keep island underside rock spire crisp up close while cradling it with lush cloud mist
        float innerFade = smoothstep(16.0, 38.0, radial);
        float outerFade = 1.0 - smoothstep(180.0, 260.0, radial);
        float billow = cloudBillow(vWorldPos.xz, uTime);
        float sunAlign = clamp(dot(normalize(vWorldPos.xz), normalize(uSunDir.xz)), -1.0, 1.0) * 0.5 + 0.5;

        vec3 coolMist = mix(uFogColor, uSkyBottom, 0.58);
        vec3 cloudCrest = mix(vec3(0.96, 0.97, 0.99), mix(uSkyBottom, uSunColor, 0.55), uGoldenFactor * 0.85);
        vec3 col = mix(coolMist, cloudCrest, billow * 0.68 + sunAlign * uGoldenFactor * 0.28);
        // Far outer ring matches skyBottom/fog exactly for an invisible seam into the sky dome
        float horizonBlend = smoothstep(115.0, 215.0, radial);
        col = mix(col, mix(uFogColor, uSkyBottom, 0.62), horizonBlend * 0.85);

        float alpha = innerFade * outerFade * mix(0.76, 0.96, billow * 0.55 + horizonBlend * 0.45);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const mistSeaMesh = new THREE.Mesh(mistSeaGeo, mistSeaMat);
  mistSeaMesh.name = 'ScenicValleyMistSea';
  mistSeaMesh.renderOrder = 1;
  group.add(mistSeaMesh);

  // 7. Double-Layer Volumetric Cozy Low Poly Cumulus Cloud Sea (7-lobe pillows, 1 single GPU InstancedMesh DC):
  //    - Layer 1 (cradle): plump cumulus pillows hugging the lower cliff spire & catching waterfall plunge mist
  //    - Layer 2 (valley): broad multi-altitude fluffy cloud carpet filling the surrounding alpine valley
  const lowerCloudMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.94,
    metalness: 0.01,
    flatShading: true,
  });
  const lowerCloudGeo = new THREE.IcosahedronGeometry(1.0, 1);
  type LowerCloudLobeTier = 'crown' | 'mid' | 'belly';
  interface LowerCloudLobeOffset {
    readonly lx: number;
    readonly ly: number;
    readonly lz: number;
    readonly sx: number;
    readonly sy: number;
    readonly sz: number;
    readonly tier: LowerCloudLobeTier;
  }
  const CLOUD_BANK_LOBES: readonly LowerCloudLobeOffset[] = [
    { lx: 0.0, ly: 0.24, lz: 0.0, sx: 0.84, sy: 1.14, sz: 0.86, tier: 'crown' },
    { lx: 0.22, ly: 0.48, lz: 0.08, sx: 0.56, sy: 1.04, sz: 0.58, tier: 'crown' },
    { lx: -0.24, ly: 0.36, lz: -0.09, sx: 0.52, sy: 0.94, sz: 0.54, tier: 'crown' },
    { lx: -0.48, ly: 0.04, lz: 0.14, sx: 0.68, sy: 0.86, sz: 0.7, tier: 'mid' },
    { lx: 0.48, ly: 0.02, lz: -0.12, sx: 0.66, sy: 0.84, sz: 0.68, tier: 'mid' },
    { lx: -0.22, ly: -0.2, lz: -0.18, sx: 0.78, sy: 0.64, sz: 0.78, tier: 'belly' },
    { lx: 0.24, ly: -0.22, lz: 0.18, sx: 0.76, sy: 0.62, sz: 0.76, tier: 'belly' },
  ];
  interface LowerCloudBank {
    readonly layer: 'cradle' | 'valley';
    readonly baseAngle: number;
    readonly radius: number;
    readonly y: number;
    readonly sx: number;
    readonly sy: number;
    readonly sz: number;
    readonly rotY: number;
    readonly speed: number;
    readonly phase: number;
    readonly tintJitter: number;
  }
  const lowerCloudBanks: LowerCloudBank[] = [];
  const lowerCloudBankCount = 60;
  let cradleCounter = 0;
  let valleyCounter = 0;
  for (let i = 0; i < lowerCloudBankCount; i += 1) {
    // Interleave 1 cradle bank + 2 valley banks per triad so quality slicing preserves full 360° coverage on both layers
    const isInnerCradle = i % 3 === 0;
    if (isInnerCradle) {
      const cIdx = cradleCounter;
      cradleCounter += 1;
      const ringSub = cIdx % 10;
      const ringPass = Math.floor(cIdx / 10);
      const angle =
        (ringSub / 10) * Math.PI * 2 +
        ringPass * (Math.PI / 10) +
        Math.sin(cIdx * 2.3) * 0.075;
      const radius = 27.5 + ((cIdx * 7) % 16) + ringPass * 1.6;
      const y = -9.1 + ((cIdx * 5) % 7) * 0.46;
      const sx = 7.4 + ((cIdx * 5) % 5) * 0.95;
      const sy = 2.55 + ((cIdx * 3) % 4) * 0.38;
      const sz = 6.2 + ((cIdx * 7) % 5) * 0.78;
      lowerCloudBanks.push({
        layer: 'cradle',
        baseAngle: angle,
        radius,
        y,
        sx,
        sy,
        sz,
        rotY: cIdx * 0.87 + 0.35,
        speed: 0.0024 + (cIdx % 4) * 0.00042,
        phase: cIdx * 1.13,
        tintJitter: ((cIdx * 13) % 10) / 10,
      });
    } else {
      const vIdx = valleyCounter;
      valleyCounter += 1;
      const ringSub = vIdx % 20;
      const ringPass = Math.floor(vIdx / 20);
      const angle =
        (ringSub / 20) * Math.PI * 2 +
        ringPass * (Math.PI / 20) +
        Math.cos(vIdx * 1.9) * 0.065;
      const radius = 48.0 + ((vIdx * 19) % 82);
      const y = -8.35 + ((vIdx * 11) % 9) * 0.43;
      const sx = 13.0 + ((vIdx * 7) % 12) * 0.96;
      const sy = 3.15 + ((vIdx * 5) % 6) * 0.42;
      const sz = 9.8 + ((vIdx * 11) % 10) * 0.88;
      lowerCloudBanks.push({
        layer: 'valley',
        baseAngle: angle,
        radius,
        y,
        sx,
        sy,
        sz,
        rotY: vIdx * 0.94,
        speed: 0.0014 + (vIdx % 5) * 0.00034,
        phase: vIdx * 0.79 + 0.6,
        tintJitter: ((vIdx * 17) % 10) / 10,
      });
    }
  }
  const totalLowerCloudInstances = lowerCloudBanks.length * CLOUD_BANK_LOBES.length;
  const lowerCloudMesh = new THREE.InstancedMesh(
    lowerCloudGeo,
    lowerCloudMat,
    totalLowerCloudInstances
  );
  lowerCloudMesh.name = 'ScenicLowerCloudSea';
  lowerCloudMesh.frustumCulled = false;
  lowerCloudMesh.userData.cloudLayers = 2;
  lowerCloudMesh.userData.cradleBankCount = cradleCounter;
  lowerCloudMesh.userData.valleyBankCount = valleyCounter;
  lowerCloudMesh.userData.lobesPerBank = CLOUD_BANK_LOBES.length;

  let activeCloudBankCount = lowerCloudBanks.length;
  const cCloudCrown = new THREE.Color();
  const cCloudMid = new THREE.Color();
  const cCloudBelly = new THREE.Color();
  const cCloudWarmLift = new THREE.Color();
  const cCloudInstance = new THREE.Color();
  const cGoldCrown = new THREE.Color('#ffd0a0');
  const cGoldMid = new THREE.Color('#f0b89c');
  const cGoldBelly = new THREE.Color('#ce9ea6');

  const tintLowerClouds = (skyBotCol: THREE.Color, golden = 0) => {
    cCloudCrown
      .set('#fef9ef')
      .lerp(cGoldCrown, golden * 0.68)
      .lerp(skyBotCol, 0.2);
    cCloudMid
      .set('#f3eee9')
      .lerp(cGoldMid, golden * 0.6)
      .lerp(skyBotCol, 0.28);
    cCloudBelly
      .set('#dad6ea')
      .lerp(cGoldBelly, golden * 0.56)
      .lerp(skyBotCol, 0.34);
    cCloudWarmLift.set('#f7cca0').lerp(skyBotCol, 0.35);

    let idx = 0;
    for (let i = 0; i < lowerCloudBanks.length; i += 1) {
      const bank = lowerCloudBanks[i];
      for (let l = 0; l < CLOUD_BANK_LOBES.length; l += 1) {
        const lobe = CLOUD_BANK_LOBES[l];
        if (lobe.tier === 'crown') {
          cCloudInstance.copy(cCloudCrown);
        } else if (lobe.tier === 'mid') {
          cCloudInstance.copy(cCloudMid);
        } else {
          cCloudInstance.copy(cCloudBelly);
          if (bank.layer === 'cradle') {
            cCloudInstance.lerp(cCloudWarmLift, 0.16);
          }
        }
        cCloudInstance.multiplyScalar(0.97 + bank.tintJitter * 0.05);
        lowerCloudMesh.setColorAt(idx, cCloudInstance);
        idx += 1;
      }
    }
    if (lowerCloudMesh.instanceColor) {
      lowerCloudMesh.instanceColor.needsUpdate = true;
    }
  };

  const updateLowerClouds = (elapsed: number) => {
    let idx = 0;
    for (let i = 0; i < activeCloudBankCount; i += 1) {
      const b = lowerCloudBanks[i];
      const a = b.baseAngle + elapsed * b.speed;
      const cx = Math.cos(a) * b.radius;
      const cz = Math.sin(a) * b.radius;
      const bobAmp = b.layer === 'cradle' ? 0.26 : 0.2;
      const cy = b.y + Math.sin(elapsed * 0.28 + b.phase) * bobAmp;
      const yaw = b.rotY + elapsed * (b.layer === 'cradle' ? 0.015 : 0.01);
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      for (let l = 0; l < CLOUD_BANK_LOBES.length; l += 1) {
        const lobe = CLOUD_BANK_LOBES[l];
        const ox = lobe.lx * b.sx;
        const oz = lobe.lz * b.sz;
        _instDummy.position.set(
          cx + ox * cosY + oz * sinY,
          cy + lobe.ly * b.sy,
          cz - ox * sinY + oz * cosY
        );
        _instDummy.scale.set(b.sx * lobe.sx, b.sy * lobe.sy, b.sz * lobe.sz);
        _instDummy.rotation.set(0, yaw, 0);
        _instDummy.updateMatrix();
        lowerCloudMesh.setMatrixAt(idx, _instDummy.matrix);
        idx += 1;
      }
    }
    lowerCloudMesh.instanceMatrix.needsUpdate = true;
  };
  const applyCloudQuality = (quality: RenderQualityPreset) => {
    activeCloudBankCount =
      quality === 'high' ? lowerCloudBanks.length : quality === 'medium' ? 45 : 30;
    lowerCloudMesh.count = activeCloudBankCount * CLOUD_BANK_LOBES.length;
    updateLowerClouds(mistSeaUniforms.uTime.value);
  };
  updateLowerClouds(0);
  group.add(lowerCloudMesh);

  // Palette-reactive per-triangle colorizer for foothills, mountains, and volcano
  const cHillBase = new THREE.Color();
  const cHillSun = new THREE.Color();
  const cHillMoss = new THREE.Color();
  const cHillShade = new THREE.Color();
  const cHillRock = new THREE.Color();
  const cMtnBase = new THREE.Color();
  const cMtnLit = new THREE.Color();
  const cMtnShade = new THREE.Color();
  const cVolcBase = new THREE.Color();
  const cVolcMoss = new THREE.Color();
  const cVolcRidge = new THREE.Color();

  const applyHorizonPalette = (activeTheme: DioramaPaletteTheme) => {
    const primary = new THREE.Color(activeTheme.grassPrimary);
    const secondary = new THREE.Color(activeTheme.grassSecondary);
    const sunCol = new THREE.Color(activeTheme.sunColor);
    const fogCol = new THREE.Color(activeTheme.fogColor);
    const skyTopCol = new THREE.Color(activeTheme.skyTop);
    const isFrost = primary.b > primary.r * 1.05 && fogCol.b >= fogCol.r;
    const isDusk =
      !isFrost && skyTopCol.b - skyTopCol.r < 0.25 && sunCol.r - sunCol.b > 0.16;

    lakeMat.color.set(activeTheme.waterColor);
    steamMat.color.set(activeTheme.skyBottom);

    // Green horizon foothills: sunlit spring slopes, warm olive moss & soft lavender-sage valleys
    cHillBase.copy(primary).lerp(secondary, 0.36);
    cHillSun.copy(primary).lerp(new THREE.Color('#b6de62'), 0.48).lerp(sunCol, 0.22);
    cHillMoss.copy(primary).lerp(new THREE.Color('#88ab47'), 0.56);
    cHillShade.copy(secondary).lerp(new THREE.Color('#44675c'), 0.44);
    cHillRock
      .set(isFrost ? '#a8bdd0' : isDusk ? '#a88c82' : '#baa894')
      .lerp(fogCol, 0.14);

    foothills.recolor((tNormY, sunBias, steepness, fHash, cx, cz, out) => {
      const zoneWave =
        Math.sin(cx * 0.09 + cz * 0.07) * 0.5 + Math.cos(cx * 0.06 - cz * 0.11) * 0.5;
      const driver = sunBias * 0.58 + zoneWave * 0.34 + (fHash - 0.5) * 0.44;
      if (driver > 0.26) {
        out
          .copy(cHillBase)
          .lerp(cHillSun, THREE.MathUtils.clamp((driver - 0.14) * 1.18, 0.26, 0.94));
      } else if (driver > 0.0) {
        out
          .copy(cHillBase)
          .lerp(cHillMoss, THREE.MathUtils.clamp(0.28 + fHash * 0.45, 0.25, 0.8));
      } else {
        out
          .copy(cHillBase)
          .lerp(cHillShade, THREE.MathUtils.clamp(-driver * 1.3 + 0.18, 0.24, 0.88));
      }
      const rockMix =
        smoothstepRange(0.58, 0.95, tNormY) * smoothstepRange(0.32, 0.72, steepness);
      if (rockMix > 0.02) {
        out.lerp(cHillRock, rockMix * (0.48 + fHash * 0.3));
      }
      out.multiplyScalar(0.93 + fHash * 0.15);
    });

    // Distant Cozy Low Poly alpine mountains: warm sunlit apricot-limestone crests & soft lavender-periwinkle shadows
    cMtnBase.set(isFrost ? '#7898b5' : isDusk ? '#7c7494' : '#7a88ad').lerp(fogCol, 0.12);
    cMtnLit.set(isFrost ? '#d4e5f4' : isDusk ? '#e6a685' : '#eac69b').lerp(sunCol, 0.22);
    cMtnShade.set(isFrost ? '#526c86' : isDusk ? '#514e6e' : '#5b6891');

    mountains.recolor((tNormY, sunBias, _steep, fHash, _cx, _cz, out) => {
      const driver = sunBias * 0.64 + (fHash - 0.5) * 0.38;
      if (driver > 0.14) {
        out
          .copy(cMtnBase)
          .lerp(cMtnLit, THREE.MathUtils.clamp(driver * 1.05 + 0.12, 0.24, 0.9));
      } else {
        out
          .copy(cMtnBase)
          .lerp(cMtnShade, THREE.MathUtils.clamp(-driver * 1.15 + 0.15, 0.2, 0.85));
      }
      // Lush meadow-green vegetation aprons climbing lower mountain flanks
      const lowerGreen = 1 - smoothstepRange(0.1, 0.48, tNormY);
      if (lowerGreen > 0.02) {
        out.lerp(cHillMoss, lowerGreen * 0.48);
      }
      // Sunlit golden-cream / alpine snow highlights on upper ridges
      const summit = smoothstepRange(0.62, 0.96, tNormY);
      if (summit > 0.02) {
        out.lerp(cMtnLit, summit * (isFrost ? 0.76 : 0.48));
      }
      out.multiplyScalar(0.94 + fHash * 0.13);
    });

    // Volcán Arenal: lush mossy apron transitioning to warm sunlit volcanic ridges & lavender shadow facets
    cVolcBase.set(isFrost ? '#658098' : isDusk ? '#6b5e78' : '#667598');
    cVolcMoss.copy(cHillMoss).lerp(cVolcBase, 0.3);
    cVolcRidge
      .set(isFrost ? '#c6daec' : isDusk ? '#d9967f' : '#dfb992')
      .lerp(sunCol, 0.2);

    volcano.recolor((tNormY, sunBias, _steep, fHash, _cx, _cz, out) => {
      out.copy(cVolcBase);
      const mossFoot = 1 - smoothstepRange(0.12, 0.54, tNormY);
      if (mossFoot > 0.02) {
        out.lerp(cVolcMoss, mossFoot * (0.58 + fHash * 0.24));
      }
      if (sunBias > 0.1) {
        out.lerp(cVolcRidge, THREE.MathUtils.clamp(sunBias * 0.9 + 0.1, 0.18, 0.82));
      } else {
        out.lerp(cMtnShade, THREE.MathUtils.clamp(-sunBias * 0.9 + 0.12, 0.15, 0.65));
      }
      out.multiplyScalar(0.94 + fHash * 0.13);
    });
    const skyBotCol = new THREE.Color(activeTheme.skyBottom);
    valleyMistUniforms.uValleyMistColor.value
      .set(activeTheme.fogColor)
      .lerp(skyBotCol, 0.62);
    mistSeaUniforms.uSkyBottom.value.copy(skyBotCol);
    mistSeaUniforms.uFogColor.value.set(activeTheme.fogColor);
    mistSeaUniforms.uSunColor.value.set(activeTheme.sunColor);
    lowerCloudMat.color.set('#ffffff');
    tintLowerClouds(skyBotCol, isDusk ? 0.65 : 0.0);
  };

  applyHorizonPalette(theme);

  let lastCloudGolden = -1;
  let lastCloudSkyHex = -1;

  const updateSolarLighting = (
    sunDirection: THREE.Vector3,
    sunColor: THREE.Color,
    skyBottomColor: THREE.Color,
    fogColor: THREE.Color,
    goldenFactor: number
  ) => {
    const g = THREE.MathUtils.clamp(goldenFactor, 0, 1);
    valleyMistUniforms.uValleyMistColor.value.copy(fogColor).lerp(skyBottomColor, 0.56);
    mistSeaUniforms.uSunDir.value.copy(sunDirection).normalize();
    mistSeaUniforms.uSunColor.value.copy(sunColor);
    mistSeaUniforms.uSkyBottom.value.copy(skyBottomColor);
    mistSeaUniforms.uFogColor.value.copy(fogColor);
    mistSeaUniforms.uGoldenFactor.value = g;
    lowerCloudMat.color.set('#ffffff');
    const skyHex = skyBottomColor.getHex();
    if (Math.abs(g - lastCloudGolden) > 0.01 || skyHex !== lastCloudSkyHex) {
      lastCloudGolden = g;
      lastCloudSkyHex = skyHex;
      tintLowerClouds(skyBottomColor, g);
    }
  };

  const update = (_dt: number, elapsed: number, reducedMotion: boolean) => {
    if (reducedMotion) return;
    mistSeaUniforms.uTime.value = elapsed;
    updateLowerClouds(elapsed);
  };

  return {
    group,
    applyPalette: applyHorizonPalette,
    applyQuality: applyCloudQuality,
    update,
    updateSolarLighting,
  };
}

export interface LowPolyCowSpec {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly rotY: number;
  readonly variant: 'holstein' | 'brown_white';
  readonly pose: 'standing' | 'resting';
  readonly scale?: number;
}

export interface VillageArchitectureBuckets {
  readonly wall: THREE.BufferGeometry[];
  readonly roof: THREE.BufferGeometry[];
  readonly timber: THREE.BufferGeometry[];
  readonly stone: THREE.BufferGeometry[];
  readonly window: THREE.BufferGeometry[];
  readonly gold: THREE.BufferGeometry[];
  readonly pink: THREE.BufferGeometry[];
  readonly yellow: THREE.BufferGeometry[];
  readonly foliage: THREE.BufferGeometry[];
  readonly coloredArch?: THREE.BufferGeometry[];
}

function createGablePrismGeometry(
  width: number,
  height: number,
  depth: number
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-width * 0.5, 0);
  shape.lineTo(width * 0.5, 0);
  shape.lineTo(0, height);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    steps: 1,
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

export interface CostaRicanHouseSpec {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly rotY: number;
  readonly width?: number;
  readonly depth?: number;
  readonly wallHeight?: number;
  readonly isMitoHouse?: boolean;
  readonly accentStyle?: 'bench' | 'firewood' | 'planter';
}

/**
 * Appends a richly detailed traditional Costa Rican Low Poly village house (molded stone
 * plinth & wainscot zócalo, cheek-walled entry steps, cream stucco walls, true pitched gable
 * terracotta roof with tile courses, ridge caps, bargeboards, attic louver & exposed eave
 * rafter tails, covered porch with stone column pedestals, diagonal corbel braces & calado
 * balustrade railings, double-panel door with transom & wrought-iron lantern, shuttered
 * windows with flower boxes, stepped chimney, and house-specific lived-in accents including
 * Casa de Mito's hammock & climbing bougainvillea) into shared material buckets (+0 DC!).
 */
export function appendCostaRicanHouse(
  buckets: VillageArchitectureBuckets,
  spec: CostaRicanHouseSpec
): void {
  const w = spec.width ?? 3.6;
  const d = spec.depth ?? 3.0;
  const h = spec.wallHeight ?? 2.25;
  const porchDepth = spec.isMitoHouse ? 1.48 : 1.08;
  const cosR = Math.cos(spec.rotY);
  const sinR = Math.sin(spec.rotY);

  const push = (
    bucket: THREE.BufferGeometry[],
    geo: THREE.BufferGeometry,
    lx: number,
    ly: number,
    lz: number,
    rotX = 0,
    rotYLocal = 0,
    rotZ = 0
  ) => {
    if (rotX !== 0) geo.rotateX(rotX);
    if (rotZ !== 0) geo.rotateZ(rotZ);
    if (rotYLocal !== 0) geo.rotateY(rotYLocal);
    if (spec.rotY !== 0) geo.rotateY(spec.rotY);
    const wx = spec.x + lx * cosR + lz * sinR;
    const wz = spec.z - lx * sinR + lz * cosR;
    geo.translate(wx, spec.y + ly, wz);
    bucket.push(geo);
  };

  // 1. Molded stone foundation plinth + wainscot zócalo + porch deck + cheek-walled entry steps
  push(buckets.stone, new THREE.BoxGeometry(w + 0.3, 0.44, d + 0.3), 0, 0.14, 0);
  // Crisp overhanging stone water-table cornice capping the plinth
  push(buckets.stone, new THREE.BoxGeometry(w + 0.36, 0.08, d + 0.36), 0, 0.35, 0);
  // Traditional lower Costa Rican masonry zócalo band wrapped around walls
  push(buckets.stone, new THREE.BoxGeometry(w + 0.08, 0.46, d + 0.08), 0, 0.36 + 0.23, 0);
  push(
    buckets.timber,
    new THREE.BoxGeometry(w + 0.13, 0.07, d + 0.13),
    0,
    0.36 + 0.47,
    0
  );

  // Porch floor deck + top stone edge trim
  push(
    buckets.stone,
    new THREE.BoxGeometry(w + 0.22, 0.3, porchDepth),
    0,
    0.1,
    d * 0.5 + porchDepth * 0.5
  );
  push(
    buckets.stone,
    new THREE.BoxGeometry(w + 0.28, 0.06, porchDepth + 0.06),
    0,
    0.25,
    d * 0.5 + porchDepth * 0.5
  );
  // Two-step front entry stair with low flanking stone cheek walls
  push(
    buckets.stone,
    new THREE.BoxGeometry(1.36, 0.18, 0.44),
    0,
    0.07,
    d * 0.5 + porchDepth + 0.2
  );
  push(
    buckets.stone,
    new THREE.BoxGeometry(1.44, 0.09, 0.34),
    0,
    0.02,
    d * 0.5 + porchDepth + 0.54
  );
  for (const sx of [-0.74, 0.74]) {
    push(
      buckets.stone,
      new THREE.BoxGeometry(0.14, 0.28, 0.62),
      sx,
      0.14,
      d * 0.5 + porchDepth + 0.28
    );
  }

  // 2. Main cream stucco walls + gable end triangles + attic timber louver vent
  push(buckets.wall, new THREE.BoxGeometry(w, h, d), 0, 0.34 + h * 0.5, 0);
  const roofH = 1.28;
  const wallGable = createGablePrismGeometry(d, roofH - 0.06, w - 0.04);
  push(buckets.wall, wallGable, 0, 0.34 + h, 0, 0, Math.PI * 0.5);

  // Side gable timber horizontal collar tie & louvered attic ventilation window
  for (const side of [-1, 1]) {
    const gx = side * (w * 0.5 + 0.01);
    push(buckets.timber, new THREE.BoxGeometry(0.08, 0.09, d + 0.08), gx, 0.34 + h, 0);
    // Triangular attic vent frame + horizontal louver slats
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.08, 0.44, 0.56),
      gx,
      0.34 + h + roofH * 0.42,
      0
    );
    push(
      buckets.window,
      new THREE.BoxGeometry(0.1, 0.32, 0.42),
      gx,
      0.34 + h + roofH * 0.42,
      0
    );
    for (const slatY of [-0.09, 0, 0.09]) {
      push(
        buckets.timber,
        new THREE.BoxGeometry(0.12, 0.035, 0.44),
        gx,
        0.34 + h + roofH * 0.42 + slatY,
        0
      );
    }
  }

  // 3. True pitched terracotta gable roof with tile ribs, horizontal purlins, bargeboards & eave rafters
  const slopeLen = Math.hypot(d * 0.5 + 0.5, roofH + 0.16);
  const slopeAngle = Math.atan2(roofH, d * 0.5);
  const roofWidth = w + 0.78;
  const roofMidY = 0.34 + h + roofH * 0.5 - 0.02;

  // Back roof plane
  push(
    buckets.roof,
    new THREE.BoxGeometry(roofWidth, 0.16, slopeLen),
    0,
    roofMidY,
    -(d * 0.25 + 0.12),
    -slopeAngle
  );
  // Front roof plane extending smoothly over the covered porch
  const frontSlopeLen = slopeLen + porchDepth * 0.94;
  push(
    buckets.roof,
    new THREE.BoxGeometry(roofWidth, 0.16, frontSlopeLen),
    0,
    roofMidY - porchDepth * 0.16,
    d * 0.25 + porchDepth * 0.38,
    slopeAngle * 0.88
  );

  // Terracotta ridge cap beam + decorative end cap tiles
  push(
    buckets.roof,
    new THREE.BoxGeometry(roofWidth + 0.12, 0.2, 0.26),
    0,
    0.34 + h + roofH + 0.05,
    0
  );
  for (const endSide of [-1, 1]) {
    push(
      buckets.roof,
      new THREE.CylinderGeometry(0.11, 0.13, 0.18, 6),
      endSide * (roofWidth * 0.5 + 0.02),
      0.34 + h + roofH + 0.14,
      0
    );
  }

  // Vertical barrel-tile ribs along both roof slopes (7 courses for richer artisanal rhythm)
  const ribCount = 7;
  for (let i = 0; i < ribCount; i += 1) {
    const rx = -roofWidth * 0.44 + (i / (ribCount - 1)) * roofWidth * 0.88;
    push(
      buckets.roof,
      new THREE.BoxGeometry(0.085, 0.085, slopeLen - 0.08),
      rx,
      roofMidY + 0.085,
      -(d * 0.25 + 0.12),
      -slopeAngle
    );
    push(
      buckets.roof,
      new THREE.BoxGeometry(0.085, 0.085, frontSlopeLen - 0.08),
      rx,
      roofMidY - porchDepth * 0.16 + 0.085,
      d * 0.25 + porchDepth * 0.38,
      slopeAngle * 0.88
    );
  }

  // Horizontal timber bargeboards framing left & right gable roof edges + exposed rafter tails (canes)
  for (const side of [-1, 1]) {
    const bx = side * (roofWidth * 0.5 - 0.03);
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.09, 0.18, slopeLen + 0.04),
      bx,
      roofMidY - 0.04,
      -(d * 0.25 + 0.12),
      -slopeAngle
    );
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.09, 0.18, frontSlopeLen + 0.04),
      bx,
      roofMidY - porchDepth * 0.16 - 0.04,
      d * 0.25 + porchDepth * 0.38,
      slopeAngle * 0.88
    );
  }
  const rafterCount = 6;
  const frontEaveZ = d * 0.5 + porchDepth + 0.08;
  const backEaveZ = -(d * 0.5 + 0.32);
  const frontEaveY = 0.24 + (h - 0.56) + 0.1;
  const backEaveY = 0.34 + h - 0.08;
  for (let r = 0; r < rafterCount; r += 1) {
    const rx = -w * 0.46 + (r / (rafterCount - 1)) * w * 0.92;
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.09, 0.1, 0.38),
      rx,
      frontEaveY,
      frontEaveZ
    );
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.09, 0.1, 0.34),
      rx,
      backEaveY,
      backEaveZ
    );
  }

  // Corner timber pilasters & top wall plate framing the cream stucco walls
  for (const [cx, cz] of [
    [-w * 0.5, -d * 0.5],
    [w * 0.5, -d * 0.5],
    [-w * 0.5, d * 0.5],
    [w * 0.5, d * 0.5],
  ]) {
    push(buckets.timber, new THREE.BoxGeometry(0.15, h, 0.15), cx, 0.34 + h * 0.5, cz);
  }
  push(
    buckets.timber,
    new THREE.BoxGeometry(w + 0.08, 0.09, 0.12),
    0,
    0.34 + h - 0.04,
    d * 0.5
  );
  push(
    buckets.timber,
    new THREE.BoxGeometry(w + 0.08, 0.09, 0.12),
    0,
    0.34 + h - 0.04,
    -d * 0.5
  );

  // Stepped stone chimney on back-right roof slope with collar, molded cornice & rain hood
  const chimX = w * 0.3;
  const chimZ = -d * 0.22;
  const chimBaseY = 0.34 + h + roofH * 0.58;
  push(
    buckets.stone,
    new THREE.BoxGeometry(0.56, 0.32, 0.56),
    chimX,
    chimBaseY - 0.25,
    chimZ
  );
  push(
    buckets.stone,
    new THREE.BoxGeometry(0.46, 1.08, 0.46),
    chimX,
    chimBaseY + 0.18,
    chimZ
  );
  push(
    buckets.stone,
    new THREE.BoxGeometry(0.58, 0.11, 0.58),
    chimX,
    chimBaseY + 0.72,
    chimZ
  );
  for (const [px, pz] of [
    [-0.17, -0.17],
    [0.17, -0.17],
    [-0.17, 0.17],
    [0.17, 0.17],
  ]) {
    push(
      buckets.stone,
      new THREE.BoxGeometry(0.08, 0.2, 0.08),
      chimX + px,
      chimBaseY + 0.85,
      chimZ + pz
    );
  }
  push(
    buckets.roof,
    new THREE.BoxGeometry(0.64, 0.12, 0.64),
    chimX,
    chimBaseY + 0.96,
    chimZ
  );

  // 4. Covered front porch: stone pedestals, timber posts, diagonal corbel braces, fascia & calado railings
  const postZ = d * 0.5 + porchDepth - 0.16;
  const postH = h - 0.56;
  const postXs = [-w * 0.46, -0.78, 0.78, w * 0.46];
  for (let i = 0; i < postXs.length; i += 1) {
    const px = postXs[i];
    // Stone column pedestal base
    push(buckets.stone, new THREE.BoxGeometry(0.24, 0.32, 0.24), px, 0.24 + 0.16, postZ);
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.14, postH, 0.14),
      px,
      0.24 + postH * 0.5,
      postZ
    );
    // Decorative capital block + diagonal wooden corbel braces (ménsulas) under porch beam
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.2, 0.08, 0.2),
      px,
      0.24 + postH - 0.08,
      postZ
    );
    const braceDirs = i === 0 ? [1] : i === postXs.length - 1 ? [-1] : [-1, 1];
    for (const dir of braceDirs) {
      push(
        buckets.timber,
        new THREE.BoxGeometry(0.32, 0.075, 0.09),
        px + dir * 0.16,
        0.24 + postH - 0.18,
        postZ,
        0,
        0,
        dir * 0.72
      );
    }
  }
  // Porch top fascia beam + subtle lower trim molding
  push(
    buckets.timber,
    new THREE.BoxGeometry(w + 0.02, 0.13, 0.15),
    0,
    0.24 + postH,
    postZ
  );
  push(
    buckets.timber,
    new THREE.BoxGeometry(w - 0.04, 0.06, 0.11),
    0,
    0.24 + postH - 0.1,
    postZ
  );

  // Calado vertical balustrade railings along left & right porch bays (center steps remain open)
  const baySpans: readonly [number, number][] = [
    [-w * 0.46, -0.78],
    [0.78, w * 0.46],
  ];
  for (const [x0, x1] of baySpans) {
    const span = Math.abs(x1 - x0);
    if (span < 0.35) continue;
    const midX = (x0 + x1) * 0.5;
    push(
      buckets.timber,
      new THREE.BoxGeometry(span, 0.08, 0.11),
      midX,
      0.24 + 0.78,
      postZ
    );
    push(
      buckets.timber,
      new THREE.BoxGeometry(span, 0.06, 0.09),
      midX,
      0.24 + 0.32,
      postZ
    );
    const balusterCount = Math.max(2, Math.floor(span / 0.24));
    for (let b = 1; b < balusterCount; b += 1) {
      const bx = x0 + (b / balusterCount) * (x1 - x0);
      push(
        buckets.timber,
        new THREE.BoxGeometry(0.055, 0.44, 0.055),
        bx,
        0.24 + 0.55,
        postZ
      );
    }
  }
  // Side porch railings linking front corners back to house corners
  for (const side of [-1, 1]) {
    const sideX = side * (w * 0.46);
    const sideLen = Math.max(0.2, postZ - d * 0.5 - 0.06);
    const sideMidZ = d * 0.5 + sideLen * 0.5;
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.09, 0.08, sideLen),
      sideX,
      0.24 + 0.78,
      sideMidZ
    );
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.08, 0.06, sideLen),
      sideX,
      0.24 + 0.32,
      sideMidZ
    );
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.055, 0.44, 0.055),
      sideX,
      0.24 + 0.55,
      sideMidZ
    );
  }

  // 5. Sculpted front wooden door with lintel, transom pane, recessed relief panels, hardware & bracket lantern
  push(
    buckets.timber,
    new THREE.BoxGeometry(1.12, 1.84, 0.11),
    0,
    0.34 + 0.92,
    d * 0.5 + 0.01
  );
  push(
    buckets.timber,
    new THREE.BoxGeometry(0.9, 1.56, 0.15),
    0,
    0.34 + 0.78,
    d * 0.5 + 0.03
  );
  // Decorative raised door panels + cross-rail
  push(
    buckets.timber,
    new THREE.BoxGeometry(0.68, 0.08, 0.18),
    0,
    0.34 + 0.88,
    d * 0.5 + 0.05
  );
  push(
    buckets.timber,
    new THREE.BoxGeometry(0.08, 1.46, 0.18),
    0,
    0.34 + 0.78,
    d * 0.5 + 0.05
  );
  // Small glazed transom window tucked above the door
  push(
    buckets.window,
    new THREE.BoxGeometry(0.84, 0.2, 0.14),
    0,
    0.34 + 1.7,
    d * 0.5 + 0.03
  );
  push(
    buckets.timber,
    new THREE.BoxGeometry(1.28, 0.13, 0.22),
    0,
    0.34 + 1.86,
    d * 0.5 + 0.07
  );
  // Golden doorknob + hinge straps
  push(
    buckets.gold,
    new THREE.BoxGeometry(0.08, 0.1, 0.1),
    0.3,
    0.34 + 0.84,
    d * 0.5 + 0.11
  );
  for (const hy of [0.34 + 0.42, 0.34 + 1.24]) {
    push(buckets.gold, new THREE.BoxGeometry(0.18, 0.05, 0.06), -0.34, hy, d * 0.5 + 0.1);
  }
  // Wrought-iron bracket + warm golden porch lantern beside door
  push(
    buckets.window,
    new THREE.BoxGeometry(0.06, 0.06, 0.24),
    0.68,
    0.34 + 1.66,
    d * 0.5 + 0.12
  );
  push(
    buckets.gold,
    new THREE.BoxGeometry(0.16, 0.24, 0.16),
    0.68,
    0.34 + 1.5,
    d * 0.5 + 0.2
  );
  push(
    buckets.window,
    new THREE.ConeGeometry(0.14, 0.12, 4),
    0.68,
    0.34 + 1.66,
    d * 0.5 + 0.2
  );

  const addWindow = (
    lx: number,
    ly: number,
    lz: number,
    rotYLocal: number,
    withFlowerBox: boolean
  ) => {
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.78, 0.8, 0.12),
      lx,
      ly,
      lz,
      0,
      rotYLocal
    );
    push(
      buckets.window,
      new THREE.BoxGeometry(0.62, 0.64, 0.15),
      lx,
      ly,
      lz,
      0,
      rotYLocal
    );
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.64, 0.06, 0.17),
      lx,
      ly,
      lz,
      0,
      rotYLocal
    );
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.06, 0.66, 0.17),
      lx,
      ly,
      lz,
      0,
      rotYLocal
    );
    // Molded top window cornice & bottom sill
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.94, 0.09, 0.22),
      lx,
      ly + 0.43,
      lz,
      0,
      rotYLocal
    );
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.94, 0.1, 0.22),
      lx,
      ly - 0.42,
      lz,
      0,
      rotYLocal
    );
    const cosW = Math.cos(rotYLocal);
    const sinW = Math.sin(rotYLocal);
    for (const side of [-0.51, 0.51]) {
      push(
        buckets.timber,
        new THREE.BoxGeometry(0.22, 0.76, 0.08),
        lx + side * cosW,
        ly,
        lz - side * sinW,
        0,
        rotYLocal
      );
      // Shutter cross-rail accent
      push(
        buckets.timber,
        new THREE.BoxGeometry(0.24, 0.06, 0.11),
        lx + side * cosW,
        ly,
        lz - side * sinW,
        0,
        rotYLocal
      );
    }
    if (withFlowerBox) {
      push(
        buckets.timber,
        new THREE.BoxGeometry(0.8, 0.18, 0.22),
        lx,
        ly - 0.54,
        lz + 0.1,
        0,
        rotYLocal
      );
      push(
        buckets.foliage,
        new THREE.DodecahedronGeometry(0.14, 0),
        lx - 0.17,
        ly - 0.4,
        lz + 0.12
      );
      push(
        buckets.pink,
        new THREE.OctahedronGeometry(0.12, 0),
        lx + 0.04,
        ly - 0.38,
        lz + 0.14
      );
      push(
        buckets.yellow,
        new THREE.OctahedronGeometry(0.11, 0),
        lx + 0.22,
        ly - 0.4,
        lz + 0.12
      );
    }
  };
  // Front flanking windows with flower boxes
  addWindow(-w * 0.31, 0.34 + 1.2, d * 0.5 + 0.02, 0, true);
  addWindow(w * 0.31, 0.34 + 1.2, d * 0.5 + 0.02, 0, true);
  // Side windows
  addWindow(-w * 0.5 - 0.02, 0.34 + 1.2, 0, Math.PI * 0.5, false);
  addWindow(w * 0.5 + 0.02, 0.34 + 1.2, 0, Math.PI * 0.5, false);

  // 6. Signature house accents (Casa de Mito hammock + bougainvillea; neighbor cottages vary!)
  if (spec.isMitoHouse) {
    // 5-segment catenary hammock slung between right-front posts
    const hx0 = 0.82;
    const hx1 = w * 0.44;
    for (let i = 0; i < 5; i += 1) {
      const t = (i + 0.5) / 5;
      const hx = hx0 + (hx1 - hx0) * t;
      const sag = Math.sin(t * Math.PI) * 0.36;
      const bucket = i % 2 === 0 ? buckets.yellow : buckets.pink;
      push(
        bucket,
        new THREE.BoxGeometry((hx1 - hx0) * 0.24, 0.1, 0.56),
        hx,
        1.2 - sag,
        postZ - 0.12,
        0,
        0,
        (t - 0.5) * 0.75
      );
    }
    // Lush pink bougainvillea climbing the left porch column & roof eave with foliage clusters
    const vineClusters: readonly [number, number, number, number, boolean][] = [
      [-w * 0.46, 1.52, postZ + 0.08, 0.34, false],
      [-w * 0.42, 2.02, postZ + 0.1, 0.42, false],
      [-w * 0.24, 2.34, postZ + 0.06, 0.36, false],
      [-w * 0.48, 1.15, postZ + 0.06, 0.28, true],
      [-w * 0.34, 2.18, postZ + 0.12, 0.26, true],
    ];
    for (const [vx, vy, vz, vr, isLeaf] of vineClusters) {
      push(
        isLeaf ? buckets.foliage : buckets.pink,
        new THREE.IcosahedronGeometry(vr, 0),
        vx,
        vy,
        vz
      );
    }
    // Pair of terracotta planters flanking the porch steps
    for (const [px, ps] of [
      [-w * 0.46, 1.0],
      [w * 0.46, 0.82],
    ]) {
      push(
        buckets.roof,
        new THREE.CylinderGeometry(0.18 * ps, 0.13 * ps, 0.28 * ps, 6),
        px,
        0.26 + 0.14 * ps,
        postZ + 0.34
      );
      push(
        buckets.foliage,
        new THREE.IcosahedronGeometry(0.24 * ps, 0),
        px,
        0.26 + 0.38 * ps,
        postZ + 0.34
      );
    }
  } else if (spec.accentStyle === 'bench') {
    // Cozy wooden porch bench tucked on the left side of the porch
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.92, 0.08, 0.36),
      -w * 0.3,
      0.62,
      d * 0.5 + 0.42
    );
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.92, 0.22, 0.07),
      -w * 0.3,
      0.84,
      d * 0.5 + 0.26
    );
    for (const bx of [-w * 0.3 - 0.34, -w * 0.3 + 0.34]) {
      push(
        buckets.timber,
        new THREE.BoxGeometry(0.09, 0.34, 0.32),
        bx,
        0.44,
        d * 0.5 + 0.42
      );
    }
  } else if (spec.accentStyle === 'firewood') {
    // Neatly stacked firewood rack beside the right exterior wall
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.12, 0.56, 0.96),
      w * 0.5 + 0.28,
      0.62,
      -0.35
    );
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < 3; col += 1) {
        push(
          buckets.timber,
          new THREE.CylinderGeometry(0.07, 0.07, 0.48, 5),
          w * 0.5 + 0.28,
          0.42 + row * 0.14,
          -0.58 + col * 0.22,
          0,
          0,
          Math.PI * 0.5
        );
      }
    }
  } else {
    // Flowering terracotta planter beside the front stair
    push(
      buckets.roof,
      new THREE.CylinderGeometry(0.17, 0.12, 0.26, 6),
      w * 0.38,
      0.38,
      postZ + 0.3
    );
    push(
      buckets.foliage,
      new THREE.DodecahedronGeometry(0.2, 0),
      w * 0.38,
      0.58,
      postZ + 0.3
    );
    push(
      buckets.yellow,
      new THREE.OctahedronGeometry(0.11, 0),
      w * 0.38 + 0.08,
      0.66,
      postZ + 0.34
    );
  }

  // Cozy Block 2 Cottage Details (Casa de Mito & cottages when `buckets.coloredArch` is present):
  // Half-timber gable & rear wall framing, striped red-and-cream side window awning, and flower trough planter
  if (buckets.coloredArch) {
    for (const side of [-1, 1] as const) {
      push(
        buckets.coloredArch,
        buildCozyGableHalfTimberGeometry(d, roofH - 0.14),
        side * (w * 0.5 + 0.03),
        0.34 + h,
        0,
        0,
        side * Math.PI * 0.5
      );
    }
    push(
      buckets.coloredArch,
      buildCozyWallTimberFrameGeometry(w - 0.24, h - 0.24),
      0,
      0.46,
      -d * 0.5 - 0.03,
      0,
      Math.PI
    );
    push(
      buckets.coloredArch,
      buildCozyStripedAwningGeometry({
        width: 1.24,
        projection: 0.54,
        drop: 0.28,
        stripeCount: 5,
      }),
      -w * 0.5 - 0.04,
      0.34 + 1.66,
      0,
      0,
      -Math.PI * 0.5
    );
    push(
      buckets.coloredArch,
      buildCozyFlowerPlanterGeometry(509),
      -1.26,
      0.22,
      postZ + 0.34,
      0,
      0
    );
  }
}

/**
 * Appends the traditional white Aldea Brisa Chapel (Capilla) with continuous molded stone
 * plinth & stepped corner/flank buttresses, arched stone portal with double wooden doors &
 * flanking lanterns, pitched terracotta nave roof with exposed rafter tails & bargeboards,
 * arched side lancet windows with cross mullions, circular rosette surround, and an enriched
 * 4-pillar open belfry with wooden arches, hanging golden bell + headstock, and top cross.
 */
export function appendAldeaBrisaChapel(
  buckets: VillageArchitectureBuckets,
  x: number,
  y: number,
  z: number
): void {
  const push = (
    bucket: THREE.BufferGeometry[],
    geo: THREE.BufferGeometry,
    lx: number,
    ly: number,
    lz: number,
    rotX = 0,
    rotY = 0,
    rotZ = 0
  ) => {
    if (rotX !== 0) geo.rotateX(rotX);
    if (rotZ !== 0) geo.rotateZ(rotZ);
    if (rotY !== 0) geo.rotateY(rotY);
    geo.translate(x + lx, y + ly, z + lz);
    bucket.push(geo);
  };

  // 1. Molded stone plinth + zócalo band + 3-step entrance stair with cheek walls
  push(buckets.stone, new THREE.BoxGeometry(4.24, 0.44, 5.14), 0, 0.16, 0);
  push(buckets.stone, new THREE.BoxGeometry(4.32, 0.08, 5.22), 0, 0.38, 0);
  push(buckets.stone, new THREE.BoxGeometry(3.92, 0.48, 4.72), 0, 0.38 + 0.24, 0);
  push(buckets.stone, new THREE.BoxGeometry(2.0, 0.28, 0.48), 0, 0.22, 2.66);
  push(buckets.stone, new THREE.BoxGeometry(2.2, 0.18, 0.44), 0, 0.11, 3.04);
  push(buckets.stone, new THREE.BoxGeometry(2.36, 0.09, 0.38), 0, 0.04, 3.38);
  for (const sx of [-1.14, 1.14]) {
    push(buckets.stone, new THREE.BoxGeometry(0.18, 0.38, 0.92), sx, 0.2, 2.94);
  }

  // 2. Main white nave walls + stepped colonial buttresses (contrafuertes) + gable pediments
  push(buckets.wall, new THREE.BoxGeometry(3.84, 2.7, 4.66), 0, 0.38 + 1.35, 0);
  const naveGable = createGablePrismGeometry(3.84, 1.52, 4.62);
  push(buckets.wall, naveGable, 0, 0.38 + 2.7, 0);

  // Corner & mid-nave stepped buttresses for sculptural Costa Rican chapel depth
  for (const bx of [-1.98, 1.98]) {
    for (const bz of [-2.12, 0.05, 2.12]) {
      push(buckets.wall, new THREE.BoxGeometry(0.32, 1.85, 0.36), bx, 0.38 + 0.92, bz);
      push(buckets.stone, new THREE.BoxGeometry(0.38, 0.1, 0.42), bx, 0.38 + 1.88, bz);
      push(
        buckets.wall,
        new THREE.BoxGeometry(0.22, 0.72, 0.28),
        bx * 0.98,
        0.38 + 2.26,
        bz
      );
    }
  }

  // 3. Pitched terracotta gable roof slopes + tile ribs + ridge crest + bargeboards + eave rafters
  const slopeAngle = Math.atan2(1.52, 1.92);
  const slopeLen = Math.hypot(2.34, 1.62);
  push(
    buckets.roof,
    new THREE.BoxGeometry(slopeLen, 0.16, 5.26),
    -1.09,
    0.38 + 3.35,
    0,
    0,
    0,
    slopeAngle
  );
  push(
    buckets.roof,
    new THREE.BoxGeometry(slopeLen, 0.16, 5.26),
    1.09,
    0.38 + 3.35,
    0,
    0,
    0,
    -slopeAngle
  );
  push(buckets.roof, new THREE.BoxGeometry(0.26, 0.2, 5.34), 0, 0.38 + 4.22, 0);

  // Roof tile ribs + front/back gable wooden bargeboards
  for (const rz of [-2.1, -1.25, -0.4, 0.45, 1.3, 2.15]) {
    push(
      buckets.roof,
      new THREE.BoxGeometry(slopeLen - 0.1, 0.08, 0.09),
      -1.09,
      0.38 + 3.43,
      rz,
      0,
      0,
      slopeAngle
    );
    push(
      buckets.roof,
      new THREE.BoxGeometry(slopeLen - 0.1, 0.08, 0.09),
      1.09,
      0.38 + 3.43,
      rz,
      0,
      0,
      -slopeAngle
    );
  }
  for (const endZ of [-2.6, 2.6]) {
    push(
      buckets.timber,
      new THREE.BoxGeometry(slopeLen + 0.04, 0.18, 0.1),
      -1.09,
      0.38 + 3.3,
      endZ,
      0,
      0,
      slopeAngle
    );
    push(
      buckets.timber,
      new THREE.BoxGeometry(slopeLen + 0.04, 0.18, 0.1),
      1.09,
      0.38 + 3.3,
      endZ,
      0,
      0,
      -slopeAngle
    );
  }
  // Exposed eave rafter tails along left & right walls
  for (const rz of [-2.0, -1.2, -0.4, 0.4, 1.2, 2.0]) {
    push(buckets.timber, new THREE.BoxGeometry(0.36, 0.1, 0.09), -2.08, 0.38 + 2.62, rz);
    push(buckets.timber, new THREE.BoxGeometry(0.36, 0.1, 0.09), 2.08, 0.38 + 2.62, rz);
  }

  // 4. Arched front stone portal + double timber doors + hardware + flanking chapel lanterns
  const frontZ = 2.34;
  // Stone portal jambs & stepped arch lintel
  for (const jx of [-0.74, 0.74]) {
    push(buckets.stone, new THREE.BoxGeometry(0.22, 1.65, 0.2), jx, 0.38 + 0.82, frontZ);
  }
  push(
    buckets.stone,
    new THREE.BoxGeometry(1.74, 0.2, 0.24),
    0,
    0.38 + 1.72,
    frontZ + 0.02
  );
  push(
    buckets.stone,
    new THREE.BoxGeometry(1.26, 0.2, 0.22),
    0,
    0.38 + 1.9,
    frontZ + 0.02
  );
  push(
    buckets.stone,
    new THREE.BoxGeometry(0.74, 0.16, 0.2),
    0,
    0.38 + 2.05,
    frontZ + 0.02
  );

  // Recessed double wooden chapel door + central seam + golden rings
  push(buckets.timber, new THREE.BoxGeometry(1.24, 1.66, 0.14), 0, 0.38 + 0.84, frontZ);
  push(
    buckets.timber,
    new THREE.BoxGeometry(0.08, 1.66, 0.19),
    0,
    0.38 + 0.84,
    frontZ + 0.03
  );
  for (const hx of [-0.16, 0.16]) {
    push(
      buckets.gold,
      new THREE.BoxGeometry(0.08, 0.14, 0.08),
      hx,
      0.38 + 0.86,
      frontZ + 0.1
    );
  }
  // Flanking wrought-iron chapel entrance lanterns
  for (const lx of [-1.22, 1.22]) {
    push(
      buckets.window,
      new THREE.BoxGeometry(0.07, 0.07, 0.24),
      lx,
      0.38 + 1.72,
      frontZ + 0.1
    );
    push(
      buckets.gold,
      new THREE.BoxGeometry(0.18, 0.28, 0.18),
      lx,
      0.38 + 1.54,
      frontZ + 0.2
    );
    push(
      buckets.window,
      new THREE.ConeGeometry(0.16, 0.14, 4),
      lx,
      0.38 + 1.73,
      frontZ + 0.2
    );
  }

  // Circular stone & timber surround framing the front polychrome stained-glass rosette
  const roseY = 0.38 + 2.94;
  const roseZ = 2.34;
  push(
    buckets.stone,
    new THREE.CylinderGeometry(0.58, 0.58, 0.14, 8),
    0,
    roseY,
    roseZ - 0.02,
    Math.PI * 0.5
  );
  // Radial timber tracery spokes in front of the stained glass
  for (let s = 0; s < 4; s += 1) {
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.055, 0.94, 0.08),
      0,
      roseY,
      roseZ + 0.05,
      0,
      0,
      (s * Math.PI) / 4
    );
  }

  // Cozy Block 2 Chapel Facade Accents: Pair of hanging sage-and-gold swallowtail Δ village banners
  if (buckets.coloredArch) {
    for (const bx of [-1.56, 1.56] as const) {
      push(
        buckets.coloredArch,
        buildCozySwallowtailBannerGeometry({
          scale: 0.96,
          clothHex: '#4e7e54',
          trimHex: '#e6be56',
          mountProjection: 0.38,
        }),
        bx,
        0.38 + 2.42,
        frontZ + 0.04
      );
    }
  }

  // 5. Enriched 4-pillar open bell tower belfry with timber arches, hanging bell & top cross
  const towerZ = 1.62;
  const towerBaseY = 0.38 + 3.68;
  push(
    buckets.stone,
    new THREE.BoxGeometry(1.74, 0.14, 1.64),
    0,
    towerBaseY - 0.12,
    towerZ
  );
  push(
    buckets.wall,
    new THREE.BoxGeometry(1.56, 0.36, 1.46),
    0,
    towerBaseY + 0.08,
    towerZ
  );
  push(
    buckets.stone,
    new THREE.BoxGeometry(1.68, 0.1, 1.58),
    0,
    towerBaseY + 0.28,
    towerZ
  );

  const pillarOffsets: readonly [number, number][] = [
    [-0.58, -0.54],
    [0.58, -0.54],
    [-0.58, 0.54],
    [0.58, 0.54],
  ];
  for (const [px, pz] of pillarOffsets) {
    push(
      buckets.stone,
      new THREE.BoxGeometry(0.32, 0.14, 0.32),
      px,
      towerBaseY + 0.36,
      towerZ + pz
    );
    push(
      buckets.wall,
      new THREE.BoxGeometry(0.24, 1.2, 0.24),
      px,
      towerBaseY + 0.96,
      towerZ + pz
    );
    push(
      buckets.stone,
      new THREE.BoxGeometry(0.3, 0.1, 0.3),
      px,
      towerBaseY + 1.56,
      towerZ + pz
    );
  }
  // Pointed timber arch brackets spanning all 4 open belfry sides
  for (const sz of [-0.54, 0.54]) {
    push(
      buckets.timber,
      new THREE.BoxGeometry(1.24, 0.12, 0.14),
      0,
      towerBaseY + 1.58,
      towerZ + sz
    );
    for (const dir of [-1, 1]) {
      push(
        buckets.timber,
        new THREE.BoxGeometry(0.38, 0.09, 0.12),
        dir * 0.38,
        towerBaseY + 1.44,
        towerZ + sz,
        0,
        0,
        -dir * 0.58
      );
    }
  }
  for (const sx of [-0.58, 0.58]) {
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.14, 0.12, 1.16),
      sx,
      towerBaseY + 1.58,
      towerZ
    );
    for (const dir of [-1, 1]) {
      push(
        buckets.timber,
        new THREE.BoxGeometry(0.12, 0.09, 0.36),
        sx,
        towerBaseY + 1.44,
        towerZ + dir * 0.36,
        dir * 0.58
      );
    }
  }
  // Overhanging pyramidal belfry roof with gold finial collar
  push(
    buckets.roof,
    new THREE.ConeGeometry(1.32, 0.98, 4),
    0,
    towerBaseY + 2.08,
    towerZ,
    0,
    Math.PI * 0.25
  );
  push(
    buckets.gold,
    new THREE.CylinderGeometry(0.14, 0.2, 0.16, 6),
    0,
    towerBaseY + 2.58,
    towerZ
  );

  // Hanging golden bell with wooden headstock & clapper + octagonal-base wooden cross
  push(
    buckets.timber,
    new THREE.BoxGeometry(1.06, 0.12, 0.14),
    0,
    towerBaseY + 1.24,
    towerZ
  );
  push(buckets.gold, new THREE.ConeGeometry(0.28, 0.44, 7), 0, towerBaseY + 0.92, towerZ);
  push(buckets.gold, new THREE.OctahedronGeometry(0.08, 0), 0, towerBaseY + 0.68, towerZ);
  push(
    buckets.timber,
    new THREE.BoxGeometry(0.12, 0.96, 0.12),
    0,
    towerBaseY + 3.06,
    towerZ
  );
  push(
    buckets.timber,
    new THREE.BoxGeometry(0.6, 0.12, 0.12),
    0,
    towerBaseY + 3.26,
    towerZ
  );

  // 6. Arched side lancet windows with stone sills, timber frames & delicate cross mullions
  for (const side of [-1, 1]) {
    const wx = side * 1.94;
    for (const wz of [-0.95, 0.95]) {
      push(buckets.stone, new THREE.BoxGeometry(0.22, 0.1, 0.78), wx, 0.38 + 0.98, wz);
      push(buckets.timber, new THREE.BoxGeometry(0.14, 1.04, 0.66), wx, 0.38 + 1.54, wz);
      push(buckets.window, new THREE.BoxGeometry(0.16, 0.88, 0.5), wx, 0.38 + 1.54, wz);
      // Stepped arched window crown
      push(buckets.timber, new THREE.BoxGeometry(0.15, 0.16, 0.42), wx, 0.38 + 2.1, wz);
      // Cross mullion
      push(buckets.timber, new THREE.BoxGeometry(0.19, 0.055, 0.52), wx, 0.38 + 1.62, wz);
      push(buckets.timber, new THREE.BoxGeometry(0.19, 0.88, 0.055), wx, 0.38 + 1.54, wz);
    }
  }
}

/**
 * Builds the Aldea Brisa Chapel's polychrome faceted Low Poly stained-glass rosette
 * (1 single strictly matte vertex-colored Mesh = +1 DC, zero textures).
 */
export function buildChapelStainedGlassRosette(
  x: number,
  y: number,
  z: number
): THREE.Mesh {
  const roseY = y + 0.38 + 2.94;
  const roseZ = z + 2.38;
  const petalColors = [
    '#2f6fd6', // cobalt blue
    '#e8b138', // golden amber
    '#2f9c6b', // emerald
    '#d64e5a', // crimson ruby
    '#2f6fd6',
    '#e8b138',
    '#2f9c6b',
    '#d64e5a',
  ] as const;

  const positions: number[] = [];
  const colors: number[] = [];
  const tmpColor = new THREE.Color();
  const outerR = 0.48;
  const midR = 0.2;

  const pushTri = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number,
    hex: string
  ) => {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    tmpColor.set(hex);
    for (let k = 0; k < 3; k += 1) {
      colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
    }
  };

  for (let i = 0; i < 8; i += 1) {
    const a0 = (i / 8) * Math.PI * 2;
    const a1 = ((i + 1) / 8) * Math.PI * 2;
    const am = (a0 + a1) * 0.5;
    const x0 = Math.cos(a0) * outerR;
    const y0 = Math.sin(a0) * outerR;
    const x1 = Math.cos(a1) * outerR;
    const y1 = Math.sin(a1) * outerR;
    const mx0 = Math.cos(a0) * midR;
    const my0 = Math.sin(a0) * midR;
    const mx1 = Math.cos(a1) * midR;
    const my1 = Math.sin(a1) * midR;
    const peakX = Math.cos(am) * (outerR * 0.62);
    const peakY = Math.sin(am) * (outerR * 0.62);

    // Inner golden sunburst center petal
    pushTri(0, 0, 0.03, mx0, my0, 0.01, mx1, my1, 0.01, '#f4cf58');
    // Outer faceted jewel-tone stained-glass wedge (2 angled triangles per petal for crisp light catch)
    pushTri(mx0, my0, 0.01, x0, y0, 0.0, peakX, peakY, 0.025, petalColors[i]);
    pushTri(mx1, my1, 0.01, peakX, peakY, 0.025, x1, y1, 0.0, petalColors[i]);
    pushTri(mx0, my0, 0.01, peakX, peakY, 0.025, mx1, my1, 0.01, petalColors[i]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  const mat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.05,
    flatShading: true,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'CapillaStainedGlassRosette';
  mesh.position.set(x, roseY, roseZ);
  return mesh;
}

/**
 * Appends a curved, ringed Low Poly tropical palm tree (segmented trunk with bark collars,
 * cluster of 3 coconuts under the crown, and 8 arched frond blades in a lush double whorl)
 * into timber & foliage buckets (0 extra draw calls).
 */
export function appendLowPolyPalmTree(
  timberBucket: THREE.BufferGeometry[],
  foliageBucket: THREE.BufferGeometry[],
  x: number,
  y: number,
  z: number,
  scale = 1.0,
  leanYaw = 0
): void {
  const cosY = Math.cos(leanYaw);
  const sinY = Math.sin(leanYaw);
  let curX = 0;
  let curY = 0;
  const curZ = 0;
  const segCount = 6;
  const segH = 0.64 * scale;
  for (let i = 0; i < segCount; i += 1) {
    const lean = i * 0.082;
    const rBot = (0.21 - i * 0.019) * scale;
    const rTop = (0.18 - i * 0.019) * scale;
    const g = new THREE.CylinderGeometry(rTop, rBot, segH + 0.05, 6);
    g.rotateZ(-lean);
    if (leanYaw !== 0) g.rotateY(leanYaw);
    const wx = x + curX * cosY + curZ * sinY;
    const wz = z - curX * sinY + curZ * cosY;
    g.translate(wx, y + curY + segH * 0.5, wz);
    timberBucket.push(g);

    // Subtle flared bark ring collar between trunk segments
    if (i > 0) {
      const collar = new THREE.CylinderGeometry(
        rBot * 1.12,
        rBot * 0.96,
        0.09 * scale,
        6
      );
      collar.rotateZ(-lean);
      if (leanYaw !== 0) collar.rotateY(leanYaw);
      collar.translate(wx, y + curY + 0.04 * scale, wz);
      timberBucket.push(collar);
    }

    curX += Math.sin(lean) * segH;
    curY += Math.cos(lean) * segH;
  }

  const crownX = x + curX * cosY + curZ * sinY;
  const crownY = y + curY;
  const crownZ = z - curX * sinY + curZ * cosY;

  // Cluster of 3 coconuts tucked beneath the fronds
  for (let c = 0; c < 3; c += 1) {
    const ca = leanYaw + (c / 3) * Math.PI * 2 + 0.4;
    const nut = new THREE.IcosahedronGeometry(0.11 * scale, 0);
    nut.translate(
      crownX + Math.cos(ca) * 0.16 * scale,
      crownY - 0.14 * scale,
      crownZ + Math.sin(ca) * 0.16 * scale
    );
    timberBucket.push(nut);
  }

  // Lush double whorl of 8 arched Low Poly fronds (5 outer drooping + 3 upper upright)
  for (let f = 0; f < 5; f += 1) {
    const angle = (f / 5) * Math.PI * 2 + leanYaw;
    const frond = new THREE.ConeGeometry(0.34 * scale, 1.98 * scale, 4);
    frond.scale(1.0, 1.0, 0.24);
    frond.rotateX(Math.PI * 0.65);
    frond.translate(0, -0.22 * scale, 0.92 * scale);
    frond.rotateY(angle);
    frond.translate(crownX, crownY, crownZ);
    foliageBucket.push(frond);
  }
  for (let f = 0; f < 3; f += 1) {
    const angle = ((f + 0.5) / 3) * Math.PI * 2 + leanYaw;
    const frond = new THREE.ConeGeometry(0.28 * scale, 1.48 * scale, 4);
    frond.scale(1.0, 1.0, 0.26);
    frond.rotateX(Math.PI * 0.42);
    frond.translate(0, 0.18 * scale, 0.66 * scale);
    frond.rotateY(angle);
    frond.translate(crownX, crownY + 0.06 * scale, crownZ);
    foliageBucket.push(frond);
  }
}
