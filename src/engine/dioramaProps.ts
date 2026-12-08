import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  ALDEA_MAIN_TOP_Y,
  ALDEA_PATH_CURVES,
  computeAldeaBrisaGroundHeight,
  computeAldeaMeadowMicroRelief,
  computeAldeaMeadowReliefMask,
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
import type { DioramaPalette } from '../core/settings';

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
    skyTop: '#5b7fa3',
    skyMid: '#9eb8cf',
    skyBottom: '#d7e1ec',
    fogColor: '#c5d2e0',
    sunColor: '#f2eadc',
    sunIntensity: 1.4,
    hemiSky: '#d2e0ee',
    hemiGround: '#594b3d',
    hemiIntensity: 0.68,
    rimColor: '#9eb8cf',
    grassPrimary: '#5b8f48',
    grassSecondary: '#48783e',
    sandPath: '#cfc2a6',
    strataColors: ['#9e6f52', '#825943', '#664638', '#4c3630'],
    waterColor: '#367d82',
    waterGlow: '#5c9fa3',
    roofPrimary: '#a65442',
    roofSecondary: '#346966',
    foliageTints: ['#467d46', '#598f4d', '#38693c', '#699954'],
  },
  dusk: {
    skyTop: '#222b3d',
    skyMid: '#6b535e',
    skyBottom: '#b88f79',
    fogColor: '#9e7d75',
    sunColor: '#e3c098',
    sunIntensity: 1.35,
    hemiSky: '#c7a496',
    hemiGround: '#392e36',
    hemiIntensity: 0.64,
    rimColor: '#7c96b3',
    grassPrimary: '#527345',
    grassSecondary: '#415e38',
    sandPath: '#b59d80',
    strataColors: ['#8c5b4b', '#70473d', '#573836', '#3d2a30'],
    waterColor: '#326670',
    waterGlow: '#598d94',
    roofPrimary: '#8c493d',
    roofSecondary: '#395566',
    foliageTints: ['#4b6e40', '#637a45', '#3a5736', '#786e42'],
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

/**
 * Creates a rounded organic 2D shape for terraced island strata and grass cushions.
 */
function createOrganicIslandShape(
  radiusX: number,
  radiusZ: number,
  lobes: number,
  wobble: number,
  segments = 40,
  phase = 0.4
): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i <= segments; i += 1) {
    const theta = (i / segments) * Math.PI * 2;
    const mod =
      1 +
      wobble * Math.sin(theta * lobes + phase) +
      wobble * 0.45 * Math.cos(theta * (lobes + 2) - phase * 1.4);
    const x = Math.cos(theta) * radiusX * mod;
    const y = Math.sin(theta) * radiusZ * mod;
    if (i === 0) {
      shape.moveTo(x, y);
    } else {
      shape.lineTo(x, y);
    }
  }
  shape.closePath();
  return shape;
}

export interface SkyDomeHandle {
  readonly mesh: THREE.Mesh;
  updatePalette(theme: DioramaPaletteTheme): void;
  updateSolarAtmosphere(
    topColor: THREE.Color,
    midColor: THREE.Color,
    bottomColor: THREE.Color,
    sunDirection: THREE.Vector3,
    sunGlowColor: THREE.Color,
    goldenFactor: number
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
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = dir.y;
        float tLow = smoothstep(-0.25, 0.14, h);
        float tHigh = smoothstep(0.10, 0.72, h);
        vec3 col = mix(uBottomColor, uMidColor, tLow);
        col = mix(col, uTopColor, tHigh);
        // Subtle stylized matte sun-band warmth near the horizon during golden sunset
        float sunAlign = max(dot(dir, normalize(uSunDir)), 0.0);
        float horizonBand = 1.0 - smoothstep(0.0, 0.55, abs(h - 0.08));
        float softGlow = pow(sunAlign, 5.0) * (0.14 + uGoldenFactor * 0.34) * horizonBand;
        float sunDisc = smoothstep(0.992, 0.9985, sunAlign) * (0.28 + uGoldenFactor * 0.48);
        col = mix(col, uSunGlowColor, clamp(softGlow + sunDisc, 0.0, 0.78));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const geometry = new THREE.SphereGeometry(140, 24, 16);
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
      goldenFactor
    ) {
      uniforms.uTopColor.value.copy(topColor);
      uniforms.uMidColor.value.copy(midColor);
      uniforms.uBottomColor.value.copy(bottomColor);
      uniforms.uSunDir.value.copy(sunDirection).normalize();
      uniforms.uSunGlowColor.value.copy(sunGlowColor);
      uniforms.uGoldenFactor.value = goldenFactor;
    },
  };
}

export interface TerracedIslandHandle {
  readonly group: THREE.Group;
  readonly waterMesh: THREE.Mesh;
  readonly rippleRing: THREE.Mesh;
  readonly waterfallMistMesh: THREE.InstancedMesh;
  updateWaterfallMist(elapsed: number): void;
  readonly strataMaterials: readonly THREE.MeshStandardMaterial[];
  readonly grassPrimaryMat: THREE.MeshStandardMaterial;
  readonly grassSecondaryMat: THREE.MeshStandardMaterial;
  readonly sandPathMat: THREE.MeshStandardMaterial;
  readonly waterMat: THREE.MeshStandardMaterial;
  readonly pondGlowMat: THREE.MeshStandardMaterial;
  readonly mainTopY: number;
}

/**
 * Builds the Aldea Brisa floating archipelago island with 4 beveled terracotta strata,
 * tapered underside rock core, raised plush grass cushions framing sandy village paths,
 * a recessed turquoise pond, satellite islets, and an arched timber footbridge.
 */
export function buildTerracedIsland(theme: DioramaPaletteTheme): TerracedIslandHandle {
  const group = new THREE.Group();
  group.name = 'AldeaBrisaTerracedIsland';

  const strataMaterials = theme.strataColors.map(
    (hex, idx) =>
      new THREE.MeshStandardMaterial({
        color: hex,
        roughness: 0.88 - idx * 0.03,
        metalness: 0.04,
        flatShading: true,
      })
  );

  // 4 beveled terraced cliff strata (inspired by Isla Viva SDF strata, zero void box)
  const strataSpecs = [
    { rx: 17.5, rz: 15.8, depth: 1.5, y: -1.45, wobble: 0.075 },
    { rx: 15.4, rz: 13.9, depth: 1.7, y: -3.05, wobble: 0.09 },
    { rx: 12.1, rz: 10.9, depth: 2.0, y: -4.95, wobble: 0.1 },
    { rx: 8.2, rz: 7.4, depth: 2.3, y: -7.15, wobble: 0.11 },
  ] as const;

  strataSpecs.forEach((spec, idx) => {
    const shape = createOrganicIslandShape(
      spec.rx,
      spec.rz,
      3,
      spec.wobble,
      36,
      0.35 + idx * 0.25
    );
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: spec.depth,
      bevelEnabled: true,
      bevelThickness: 0.22,
      bevelSize: 0.24,
      bevelSegments: 2,
    });
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, strataMaterials[idx]);
    mesh.position.y = spec.y;
    mesh.receiveShadow = true;
    mesh.castShadow = idx === 0;
    mesh.name = `IslandStratum_${idx}`;
    group.add(mesh);
  });

  // Tapered rocky floating underside + mineral energy crystal tip
  const undersideGeo = new THREE.ConeGeometry(7.2, 6.4, 9);
  undersideGeo.rotateX(Math.PI);
  const undersideMesh = new THREE.Mesh(undersideGeo, strataMaterials[3]);
  undersideMesh.position.y = -9.9;
  group.add(undersideMesh);

  const coreCrystalMat = new THREE.MeshStandardMaterial({
    color: theme.waterGlow,
    roughness: 0.84,
    metalness: 0.04,
    flatShading: true,
  });
  const crystalTip = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.45, 0),
    coreCrystalMat
  );
  crystalTip.position.y = -13.1;
  crystalTip.scale.set(0.8, 1.45, 0.8);
  group.add(crystalTip);

  // Warm sandy village plaza base (Y = 0.05)
  const sandPathMat = new THREE.MeshStandardMaterial({
    color: theme.sandPath,
    roughness: 0.92,
    metalness: 0.02,
    flatShading: true,
  });
  const sandShape = createOrganicIslandShape(16.6, 15.0, 3, 0.072, 36, 0.35);
  const sandGeo = new THREE.ExtrudeGeometry(sandShape, {
    depth: 0.35,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.18,
    bevelSegments: 2,
  });
  sandGeo.rotateX(-Math.PI / 2);
  const sandMesh = new THREE.Mesh(sandGeo, sandPathMat);
  sandMesh.position.y = -0.25;
  sandMesh.receiveShadow = true;
  group.add(sandMesh);

  // Raised plush beveled grass cushions framing the sandy paths (disjoint Y offset >= 0.06)
  const grassPrimaryMat = new THREE.MeshStandardMaterial({
    color: theme.grassPrimary,
    roughness: 0.85,
    metalness: 0.02,
    flatShading: true,
  });
  const grassSecondaryMat = new THREE.MeshStandardMaterial({
    color: theme.grassSecondary,
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
  });

  const grassCushions = [
    { x: -6.2, z: -4.2, rx: 6.4, rz: 5.5, h: 0.44, mat: grassPrimaryMat, phase: 0.2 },
    { x: 6.8, z: -3.5, rx: 5.6, rz: 4.9, h: 0.4, mat: grassSecondaryMat, phase: 1.1 },
    { x: -5.4, z: 5.4, rx: 6.1, rz: 5.2, h: 0.46, mat: grassSecondaryMat, phase: 2.0 },
    { x: 5.6, z: 5.2, rx: 5.2, rz: 4.5, h: 0.38, mat: grassPrimaryMat, phase: 0.8 },
    // Elevated upper terrace hill for the Windmill
    { x: -7.5, z: -5.4, rx: 4.4, rz: 3.9, h: 1.15, mat: grassPrimaryMat, phase: 0.5 },
  ] as const;

  grassCushions.forEach((pad, idx) => {
    const padShape = createOrganicIslandShape(pad.rx, pad.rz, 4, 0.08, 24, pad.phase);
    const padGeo = new THREE.ExtrudeGeometry(padShape, {
      depth: pad.h,
      bevelEnabled: true,
      bevelThickness: 0.16,
      bevelSize: 0.22,
      bevelSegments: 2,
    });
    padGeo.rotateX(-Math.PI / 2);
    const padMesh = new THREE.Mesh(padGeo, pad.mat);
    padMesh.position.set(pad.x, 0.12, pad.z);
    padMesh.receiveShadow = true;
    padMesh.castShadow = true;
    padMesh.name = `GrassCushion_${idx}`;
    group.add(padMesh);
  });

  // Stone stepping stairs climbing smoothly onto the Windmill terrace hill (instanced)
  const plazaStoneMat = new THREE.MeshStandardMaterial({
    color: '#b8b2a6',
    roughness: 0.82,
    metalness: 0.06,
    flatShading: true,
  });
  const stairInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.75, 0.22, 0.68),
    plazaStoneMat,
    4
  );
  stairInst.receiveShadow = true;
  stairInst.castShadow = true;
  for (let s = 0; s < 4; s += 1) {
    const t = s / 3;
    _instDummy.position.set(
      THREE.MathUtils.lerp(-3.55, -5.05, t),
      THREE.MathUtils.lerp(0.68, 1.32, t),
      THREE.MathUtils.lerp(-2.65, -3.75, t)
    );
    _instDummy.rotation.set(0, 0.68, 0);
    _instDummy.scale.set(1, 1, 1);
    _instDummy.updateMatrix();
    stairInst.setMatrixAt(s, _instDummy.matrix);
  }
  stairInst.instanceMatrix.needsUpdate = true;
  stairInst.computeBoundingSphere();
  group.add(stairInst);

  // Circular village stone plaza apron around the central Root Network beacon
  const plazaApron = new THREE.Mesh(
    new THREE.CylinderGeometry(3.5, 3.8, 0.18, 12),
    plazaStoneMat
  );
  plazaApron.position.set(0, 0.24, 0.2);
  plazaApron.receiveShadow = true;
  group.add(plazaApron);

  // Koi / reflection pond on the south-east quadrant
  const pondX = 5.4;
  const pondZ = 4.9;
  const waterMat = new THREE.MeshStandardMaterial({
    color: theme.waterColor,
    roughness: 0.82,
    metalness: 0.04,
    transparent: true,
    opacity: 0.92,
    flatShading: true,
  });
  const waterMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 3.0, 0.14, 18),
    waterMat
  );
  waterMesh.position.set(pondX, 0.56, pondZ);
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  const pondGlowMat = new THREE.MeshStandardMaterial({
    color: theme.waterGlow,
    roughness: 0.88,
    metalness: 0.0,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    flatShading: true,
  });
  const rippleRing = new THREE.Mesh(new THREE.RingGeometry(0.65, 0.82, 20), pondGlowMat);
  rippleRing.rotation.x = -Math.PI / 2;
  rippleRing.position.set(pondX, 0.65, pondZ);
  group.add(rippleRing);

  // Lily pads resting flush on the pond surface (instanced)
  const lilyMat = new THREE.MeshStandardMaterial({
    color: '#3f8a4c',
    roughness: 0.72,
    flatShading: true,
  });
  const lilyCoords: readonly [number, number, number][] = [
    [pondX - 1.2, pondZ - 0.8, 0.42],
    [pondX + 1.3, pondZ + 0.6, 0.36],
    [pondX + 0.4, pondZ - 1.4, 0.3],
  ];
  const lilyInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(1, 1, 0.05, 9),
    lilyMat,
    lilyCoords.length
  );
  lilyCoords.forEach(([lx, lz, lr], idx) => {
    _instDummy.position.set(lx, 0.65, lz);
    _instDummy.rotation.set(0, 0, 0);
    _instDummy.scale.set(lr, 1, lr);
    _instDummy.updateMatrix();
    lilyInst.setMatrixAt(idx, _instDummy.matrix);
  });
  lilyInst.instanceMatrix.needsUpdate = true;
  lilyInst.computeBoundingSphere();
  group.add(lilyInst);

  // Procedural overflow stream & cascading waterfall pouring off the SE island cliff
  const streamChannel = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.14, 5.2), waterMat);
  streamChannel.position.set(pondX + 3.4, 0.48, pondZ + 3.1);
  streamChannel.rotation.y = Math.PI / 4;
  streamChannel.receiveShadow = true;
  group.add(streamChannel);

  const waterfallGroup = new THREE.Group();
  waterfallGroup.name = 'ProceduralWaterfall';
  waterfallGroup.position.set(pondX + 5.15, 0.45, pondZ + 4.85);
  waterfallGroup.rotation.y = Math.PI / 4;

  const waterfallMain = new THREE.Mesh(new THREE.BoxGeometry(1.5, 7.6, 0.34), waterMat);
  waterfallMain.position.set(0, -3.75, 0.18);
  waterfallGroup.add(waterfallMain);

  const waterfallCrest = new THREE.Mesh(
    new THREE.BoxGeometry(1.36, 0.24, 0.46),
    pondGlowMat
  );
  waterfallCrest.position.set(0, 0.02, 0.12);
  waterfallGroup.add(waterfallCrest);

  const mistMat = new THREE.MeshStandardMaterial({
    color: '#e6faff',
    roughness: 0.9,
    transparent: true,
    opacity: 0.72,
    flatShading: true,
  });
  const waterfallMistSpecs = [0, 1, 2, 3].map((i) => ({
    baseX: (i - 1.5) * 0.38,
    baseScale: 0.32 + (i % 2) * 0.12,
    phase: i * 0.27,
  }));
  const waterfallMistMesh = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 0),
    mistMat,
    waterfallMistSpecs.length
  );
  waterfallMistMesh.frustumCulled = false;
  const updateWaterfallMist = (elapsed: number) => {
    for (let i = 0; i < waterfallMistSpecs.length; i += 1) {
      const spec = waterfallMistSpecs[i];
      const phase = (((elapsed * 0.48 + spec.phase) % 1) + 1) % 1;
      const y = -0.6 - phase * 6.2;
      const x = spec.baseX + Math.sin(elapsed * 2.2 + i) * 0.1;
      const mistScale = spec.baseScale * (0.35 + Math.sin(phase * Math.PI) * 0.85);
      _instDummy.position.set(x, y, 0.42);
      _instDummy.rotation.set(0, 0, 0);
      _instDummy.scale.setScalar(mistScale);
      _instDummy.updateMatrix();
      waterfallMistMesh.setMatrixAt(i, _instDummy.matrix);
    }
    waterfallMistMesh.instanceMatrix.needsUpdate = true;
  };
  updateWaterfallMist(0);
  waterfallGroup.add(waterfallMistMesh);
  group.add(waterfallGroup);

  // Floating satellite islet aligned cleanly East-West at z = -1.6 (top surface flush at Y = 0.28)
  const satGroup = new THREE.Group();
  satGroup.position.set(22.2, -0.14, -1.6);
  const satRock = new THREE.Mesh(
    new THREE.CylinderGeometry(4.5, 2.3, 3.2, 10),
    strataMaterials[1]
  );
  satRock.position.y = -1.62;
  satRock.receiveShadow = true;
  satGroup.add(satRock);

  const satTip = new THREE.Mesh(new THREE.ConeGeometry(2.2, 2.3, 8), strataMaterials[3]);
  satTip.rotation.x = Math.PI;
  satTip.position.y = -4.3;
  satGroup.add(satTip);

  const satGrass = new THREE.Mesh(
    new THREE.CylinderGeometry(4.6, 4.4, 0.56, 14),
    grassPrimaryMat
  );
  satGrass.position.y = 0.14;
  satGrass.receiveShadow = true;
  satGrass.castShadow = true;
  satGroup.add(satGrass);
  group.add(satGroup);

  // Arched wooden footbridge linking main island (x=14.1) to East Satellite Islet (x=20.3) along z=-1.6
  const woodMat = new THREE.MeshStandardMaterial({
    color: '#8f5d38',
    roughness: 0.84,
    metalness: 0.04,
    flatShading: true,
  });
  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(17.2, 0.28, -1.6);
  bridgeGroup.rotation.y = 0;
  const plankCount = 11;
  const plankInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.64, 0.14, 2.1),
    woodMat,
    plankCount
  );
  plankInst.castShadow = true;
  plankInst.receiveShadow = true;

  const postInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.14, 0.95, 0.14),
    woodMat,
    12
  );
  postInst.castShadow = true;

  const bridgeDummy = new THREE.Object3D();
  let postIdx = 0;
  for (let i = 0; i < plankCount; i += 1) {
    const t = i / (plankCount - 1) - 0.5;
    const archY = Math.cos(t * Math.PI) * 0.85;
    bridgeDummy.position.set(t * 6.0, archY, 0);
    bridgeDummy.rotation.set(0, 0, -Math.sin(t * Math.PI) * 0.22);
    bridgeDummy.scale.set(1, 1, 1);
    bridgeDummy.updateMatrix();
    plankInst.setMatrixAt(i, bridgeDummy.matrix);

    if (i % 2 === 0 && postIdx < 12) {
      for (const side of [-0.95, 0.95]) {
        bridgeDummy.position.set(t * 6.0, archY + 0.45, side);
        bridgeDummy.rotation.set(0, 0, 0);
        bridgeDummy.updateMatrix();
        postInst.setMatrixAt(postIdx, bridgeDummy.matrix);
        postIdx += 1;
      }
    }
  }
  plankInst.instanceMatrix.needsUpdate = true;
  plankInst.computeBoundingSphere();
  postInst.instanceMatrix.needsUpdate = true;
  postInst.computeBoundingSphere();

  // Continuous side rope rails along the bridge arch
  const railRopeMat = new THREE.MeshStandardMaterial({
    color: '#c4a676',
    roughness: 0.92,
    metalness: 0.0,
    flatShading: true,
  });
  for (const side of [-0.95, 0.95]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-3.0, 0.85, side),
      new THREE.Vector3(0, 1.72, side),
      new THREE.Vector3(3.0, 0.85, side),
    ]);
    const rail = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 14, 0.045, 5, false),
      railRopeMat
    );
    bridgeGroup.add(rail);
  }

  bridgeGroup.add(plankInst, postInst);
  group.add(bridgeGroup);

  // Distant floating spire islet for horizon vista depth
  const farIslet = new THREE.Group();
  farIslet.position.set(-24.5, 2.2, -16.0);
  const farRock = new THREE.Mesh(new THREE.ConeGeometry(4.2, 7.2, 8), strataMaterials[2]);
  farRock.rotation.x = Math.PI;
  farRock.position.y = -3.4;
  farIslet.add(farRock);
  const farTop = new THREE.Mesh(
    new THREE.CylinderGeometry(4.2, 3.8, 0.65, 9),
    grassSecondaryMat
  );
  farTop.position.y = 0.2;
  farIslet.add(farTop);
  group.add(farIslet);

  // Batch static same-material island meshes (grass cushions, bridge ropes) while keeping animated refs intact
  batchGroupMeshesByMaterial(group, new Set<THREE.Object3D>([waterMesh, rippleRing]));
  batchGroupMeshesByMaterial(bridgeGroup);

  return {
    group,
    waterMesh,
    rippleRing,
    waterfallMistMesh,
    updateWaterfallMist,
    strataMaterials,
    grassPrimaryMat,
    grassSecondaryMat,
    sandPathMat,
    waterMat,
    pondGlowMat,
    mainTopY: 0.34,
  };
}

export interface CottageBuildResult {
  readonly lod: THREE.LOD;
  readonly smokeMesh: THREE.InstancedMesh;
  updateSmoke(elapsed: number, seedOffset: number): void;
  readonly roofMat: THREE.MeshStandardMaterial;
}

/**
 * Builds a composite multi-part Aldea Brisa cottage ("Casa de las Ventanas Verdes")
 * wrapped in THREE.LOD (High: shutters + arched doorway + lantern + chimney;
 * Medium: simplified gables; Low: compact silhouette).
 */
export function buildCompositeCottageLod(options: {
  readonly roofHex: string;
  readonly wallHex: string;
  readonly shutterHex: string;
  readonly scale?: number;
  readonly lodMediumDist: number;
  readonly lodLowDist: number;
}): CottageBuildResult {
  const lod = new THREE.LOD();
  const scale = options.scale ?? 1;

  const wallMat = new THREE.MeshStandardMaterial({
    color: options.wallHex,
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
  });
  const plinthMat = new THREE.MeshStandardMaterial({
    color: '#7c8187',
    roughness: 0.9,
    metalness: 0.05,
    flatShading: true,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: options.roofHex,
    roughness: 0.72,
    metalness: 0.08,
    flatShading: true,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    color: '#6b4528',
    roughness: 0.82,
    metalness: 0.04,
    flatShading: true,
  });
  const shutterMat = new THREE.MeshStandardMaterial({
    color: options.shutterHex,
    roughness: 0.84,
    metalness: 0.04,
    flatShading: true,
  });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: '#d4b262',
    roughness: 0.84,
    metalness: 0.02,
    flatShading: true,
  });

  // --- LOD 0: High Detail (composite parts merged per material + instanced smoke, grounded at Y = 0) ---
  const high = new THREE.Group();

  // Merge plinth + door jambs + stone chimney into 1 masonry draw call
  const plinthGeo = new THREE.BoxGeometry(3.2, 0.45, 2.7);
  plinthGeo.translate(0, 0.225, 0);
  const leftJambGeo = new THREE.BoxGeometry(0.12, 1.12, 0.18);
  leftJambGeo.translate(-0.42, 1.0, 1.24);
  const rightJambGeo = new THREE.BoxGeometry(0.12, 1.12, 0.18);
  rightJambGeo.translate(0.42, 1.0, 1.24);
  const chimneyGeo = new THREE.BoxGeometry(0.5, 1.35, 0.5);
  chimneyGeo.translate(0.85, 3.05, -0.45);
  const masonryMesh = new THREE.Mesh(
    mergeStaticGeometries([plinthGeo, leftJambGeo, rightJambGeo, chimneyGeo]),
    plinthMat
  );
  masonryMesh.castShadow = true;
  masonryMesh.receiveShadow = true;
  high.add(masonryMesh);

  const walls = new THREE.Mesh(new THREE.BoxGeometry(2.96, 1.85, 2.46), wallMat);
  walls.position.y = 1.375;
  walls.castShadow = true;
  walls.receiveShadow = true;
  high.add(walls);

  // Pitched prism roof with overhang
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-1.82, 0);
  roofShape.lineTo(0, 1.35);
  roofShape.lineTo(1.82, 0);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 2.95,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 1,
  });
  roofGeo.translate(0, 0, -1.475);
  const roofMesh = new THREE.Mesh(roofGeo, roofMat);
  roofMesh.position.y = 2.24;
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  high.add(roofMesh);

  // Recessed arched doorway
  const doorArchShape = new THREE.Shape();
  doorArchShape.moveTo(-0.36, 0);
  doorArchShape.lineTo(-0.36, 0.78);
  doorArchShape.absarc(0, 0.78, 0.36, Math.PI, 0, true);
  doorArchShape.lineTo(0.36, 0);
  doorArchShape.closePath();
  const doorGeo = new THREE.ExtrudeGeometry(doorArchShape, {
    depth: 0.12,
    bevelEnabled: false,
  });
  const doorMesh = new THREE.Mesh(doorGeo, timberMat);
  doorMesh.position.set(0, 0.45, 1.21);
  high.add(doorMesh);

  // Merge both green shutter frames into 1 draw call, and both panes + porch lantern into 1 draw call
  const shutterGeos: THREE.BufferGeometry[] = [];
  const warmAccentGeos: THREE.BufferGeometry[] = [];
  for (const wx of [-0.95, 0.95]) {
    const fGeo = new THREE.BoxGeometry(0.56, 0.56, 0.1);
    fGeo.translate(wx, 1.5, 1.23);
    shutterGeos.push(fGeo);

    const pGeo = new THREE.BoxGeometry(0.38, 0.38, 0.12);
    pGeo.translate(wx, 1.5, 1.25);
    warmAccentGeos.push(pGeo);
  }
  const lanternGeo = new THREE.OctahedronGeometry(0.14, 0);
  lanternGeo.translate(0.55, 1.52, 1.38);
  warmAccentGeos.push(lanternGeo);

  high.add(new THREE.Mesh(mergeStaticGeometries(shutterGeos), shutterMat));
  high.add(new THREE.Mesh(mergeStaticGeometries(warmAccentGeos), windowGlowMat));

  // Instanced chimney smoke puffs (1 draw call for all 3 puffs rising cleanly above rim)
  const smokeMat = new THREE.MeshStandardMaterial({
    color: '#f5f2ea',
    roughness: 0.95,
    transparent: true,
    opacity: 0.72,
    flatShading: true,
  });
  const smokeMesh = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 0),
    smokeMat,
    3
  );
  smokeMesh.frustumCulled = false;
  const updateSmoke = (elapsed: number, seedOffset: number) => {
    for (let i = 0; i < 3; i += 1) {
      const baseRadius = 0.24 + i * 0.06;
      const phase = (((elapsed * 0.42 + i * 0.333 + seedOffset * 0.19) % 1) + 1) % 1;
      const y = 3.78 + phase * 1.5;
      const x = 0.85 + Math.sin(elapsed * 1.1 + i + seedOffset) * 0.08 + phase * 0.22;
      const puffScale = baseRadius * (Math.sin(phase * Math.PI) * 1.05 + 0.18);
      _instDummy.position.set(x, y, -0.45);
      _instDummy.rotation.set(0, 0, 0);
      _instDummy.scale.setScalar(puffScale);
      _instDummy.updateMatrix();
      smokeMesh.setMatrixAt(i, _instDummy.matrix);
    }
    smokeMesh.instanceMatrix.needsUpdate = true;
  };
  updateSmoke(0, 0);
  high.add(smokeMesh);

  // --- LOD 1: Medium Detail ---
  const medium = new THREE.Group();
  const medWalls = new THREE.Mesh(new THREE.BoxGeometry(2.96, 2.2, 2.46), wallMat);
  medWalls.position.y = 1.1;
  medWalls.castShadow = true;
  medium.add(medWalls);
  const medRoof = new THREE.Mesh(new THREE.ConeGeometry(2.3, 1.4, 4), roofMat);
  medRoof.rotation.y = Math.PI / 4;
  medRoof.position.y = 2.85;
  medium.add(medRoof);

  // --- LOD 2: Low Silhouette ---
  const low = new THREE.Group();
  const lowBlock = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.4, 2.3), wallMat);
  lowBlock.position.y = 1.2;
  low.add(lowBlock);

  lod.addLevel(high, 0);
  lod.addLevel(medium, options.lodMediumDist);
  lod.addLevel(low, options.lodLowDist);
  lod.scale.setScalar(scale);

  return { lod, smokeMesh, updateSmoke, roofMat };
}

export interface WindmillBuildResult {
  readonly lod: THREE.LOD;
  readonly rotorHub: THREE.Group;
}

/**
 * Builds the iconic Wind Hills synthetic windmill wrapped in THREE.LOD.
 */
export function buildCompositeWindmillLod(
  lodMediumDist: number,
  lodLowDist: number
): WindmillBuildResult {
  const lod = new THREE.LOD();

  const stoneMat = new THREE.MeshStandardMaterial({
    color: '#dcd4c2',
    roughness: 0.86,
    metalness: 0.04,
    flatShading: true,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#6e492c',
    roughness: 0.78,
    metalness: 0.05,
    flatShading: true,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: '#2e7d75',
    roughness: 0.82,
    metalness: 0.08,
    flatShading: true,
  });
  const sailMat = new THREE.MeshStandardMaterial({
    color: '#f7efd9',
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });

  const high = new THREE.Group();
  const baseGeo = new THREE.CylinderGeometry(1.55, 1.85, 0.8, 8);
  baseGeo.translate(0, 0.4, 0);
  const collarGeo = new THREE.CylinderGeometry(1.22, 1.18, 0.25, 8);
  collarGeo.translate(0, 4.95, 0);
  const trimTowerMesh = new THREE.Mesh(
    mergeStaticGeometries([baseGeo, collarGeo]),
    trimMat
  );
  trimTowerMesh.castShadow = true;
  trimTowerMesh.receiveShadow = true;
  high.add(trimTowerMesh);

  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.48, 4.4, 8), stoneMat);
  tower.position.y = 2.95;
  tower.castShadow = true;
  tower.receiveShadow = true;
  high.add(tower);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.28, 1.5, 8), capMat);
  cap.position.y = 5.82;
  cap.castShadow = true;
  high.add(cap);

  const rotorHub = new THREE.Group();
  rotorHub.position.set(0, 4.7, 1.18);
  const hubMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.5, 8), capMat);
  hubMesh.rotation.x = Math.PI / 2;
  rotorHub.add(hubMesh);

  // Merge all 4 spars into 1 mesh and all 4 sails into 1 mesh inside rotorHub
  const sparGeos: THREE.BufferGeometry[] = [];
  const sailGeos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i += 1) {
    const rotZ = (i * Math.PI) / 2;
    const sparGeo = new THREE.BoxGeometry(0.12, 2.75, 0.1);
    sparGeo.translate(0, 1.42, 0);
    sparGeo.rotateZ(rotZ);
    sparGeos.push(sparGeo);

    const clothGeo = new THREE.BoxGeometry(0.72, 2.15, 0.05);
    clothGeo.translate(0.32, 1.55, 0.04);
    clothGeo.rotateZ(rotZ);
    sailGeos.push(clothGeo);
  }
  rotorHub.add(new THREE.Mesh(mergeStaticGeometries(sparGeos), trimMat));
  const sailsMesh = new THREE.Mesh(mergeStaticGeometries(sailGeos), sailMat);
  sailsMesh.castShadow = true;
  rotorHub.add(sailsMesh);
  // Keep rotorHub mounted on the LOD root so the iconic spinning sails remain visible in High & Medium LOD
  lod.add(rotorHub);

  // Medium LOD
  const medium = new THREE.Group();
  const medTower = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 1.55, 5.1, 6),
    stoneMat
  );
  medTower.position.y = 2.55;
  medium.add(medTower);
  const medCap = new THREE.Mesh(new THREE.ConeGeometry(1.25, 1.4, 6), capMat);
  medCap.position.y = 5.75;
  medium.add(medCap);

  // Low LOD
  const low = new THREE.Group();
  const lowTower = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.5, 5.8, 5),
    stoneMat
  );
  lowTower.position.y = 2.9;
  low.add(lowTower);

  lod.addLevel(high, 0);
  lod.addLevel(medium, lodMediumDist);
  lod.addLevel(low, lodLowDist);

  return { lod, rotorHub };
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
    color: theme.skyBottom,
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

  const cloudCount = 7;
  for (let i = 0; i < cloudCount; i += 1) {
    const lobeCount = 3 + (i % 2);
    const lobes: CloudLobeSpec[] = [];
    for (let j = 0; j < lobeCount; j += 1) {
      const t = j / Math.max(1, lobeCount - 1) - 0.5;
      const r = 2.6 - Math.abs(t) * 1.1;
      lobes.push({
        localX: t * 5.2,
        localY: (1 - Math.abs(t) * 1.4) * 0.6,
        localZ: j % 2 === 0 ? 0.5 : -0.5,
        scaleX: r * 1.45,
        scaleY: r * 0.58,
        scaleZ: r * 1.05,
      });
      totalLobes += 1;
    }
    const radius = 50 + rand() * 20;
    const baseY = 21.5 + rand() * 7.5;
    const angle = (i / cloudCount) * Math.PI * 2 + rand() * 0.4;
    const speed = 0.008 + rand() * 0.007;
    cloudAltitudes.push(baseY);
    cloudRadii.push(radius);
    clusters.push({ radius, baseY, speed, angle, lobes });
  }

  const cloudMesh = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 0),
    cloudMat,
    totalLobes
  );
  cloudMesh.name = 'HighAltitudeCloudInstances';
  cloudMesh.frustumCulled = false;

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
      cloudMat.color.set(nextTheme.skyBottom);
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

  const pushDiscPad = (
    cx: number,
    cz: number,
    innerR: number,
    outerR: number,
    segs: number
  ) => {
    const pos: number[] = [];
    const idx: number[] = [];
    // Center vertex
    pos.push(cx, sampleAldeaBrisaBedHeight(cx, cz) + 0.026, cz);
    // Inner shoulder ring (flat flush dirt)
    for (let s = 0; s < segs; s += 1) {
      const a = (s / segs) * Math.PI * 2;
      const wobble = 1 + Math.sin(a * 5 + cx) * 0.035 + Math.cos(a * 3 - cz) * 0.025;
      const x = cx + Math.cos(a) * innerR * wobble;
      const z = cz + Math.sin(a) * innerR * wobble;
      pos.push(x, sampleAldeaBrisaBedHeight(x, z) + 0.024, z);
    }
    // Outer tucked bevel skirt dipping cleanly beneath the grass mesh
    for (let s = 0; s < segs; s += 1) {
      const a = (s / segs) * Math.PI * 2;
      const wobble = 1 + Math.sin(a * 5 + cx) * 0.035 + Math.cos(a * 3 - cz) * 0.025;
      const x = cx + Math.cos(a) * outerR * wobble;
      const z = cz + Math.sin(a) * outerR * wobble;
      pos.push(x, sampleAldeaBrisaBedHeight(x, z) - 0.055, z);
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
    g.setIndex(idx);
    const nonIdx = g.toNonIndexed();
    g.dispose();
    nonIdx.computeVertexNormals();
    parts.push(nonIdx);
  };

  // Central Village Plaza clearing & South Bridge Lookout landing pad
  pushDiscPad(0, 0, 4.45, 4.88, 28);
  pushDiscPad(-2.0, 20.15, 2.05, 2.38, 20);

  // Smooth Catmull-Rom dirt trail ribbons with 4-point cross-sections (tucked left, shoulder left, shoulder right, tucked right)
  for (const spec of ALDEA_PATH_CURVES) {
    const samples = sampleOrganicPathCurve(spec, 8);
    if (samples.length < 2) continue;

    const pos: number[] = [];
    const idx: number[] = [];

    for (let i = 0; i < samples.length; i += 1) {
      const pt = samples[i];
      // Taper gently at tips so paths terminate cleanly
      const endFade =
        i === 0 || i === samples.length - 1
          ? 0.72
          : i === 1 || i === samples.length - 2
            ? 0.92
            : 1.0;
      const hw = pt.halfWidth * endFade;
      const skirtW = hw + 0.2;
      const nx = -pt.tz;
      const nz = pt.tx;

      const offsets: readonly [number, number][] = [
        [-skirtW, -0.055],
        [-hw * 0.76, 0.024],
        [hw * 0.76, 0.024],
        [skirtW, -0.055],
      ];

      for (const [lat, dy] of offsets) {
        const vx = pt.x + nx * lat;
        const vz = pt.z + nz * lat;
        const vy = sampleAldeaBrisaBedHeight(vx, vz) + dy;
        pos.push(vx, vy, vz);
      }

      if (i > 0) {
        const prevRow = (i - 1) * 4;
        const currRow = i * 4;
        for (let k = 0; k < 3; k += 1) {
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
    g.setIndex(idx);
    const nonIdx = g.toNonIndexed();
    g.dispose();
    nonIdx.computeVertexNormals();
    parts.push(nonIdx);
  }

  return mergeStaticGeometries(parts);
}

/**
 * Derives stylized shallow/deep/foam/sky colors for Río Brisa from the active DioramaPaletteTheme.
 */
function resolveRioBrisaWaterPalette(theme: DioramaPaletteTheme): {
  readonly shallow: THREE.Color;
  readonly deep: THREE.Color;
  readonly sky: THREE.Color;
  readonly foam: THREE.Color;
  readonly sun: THREE.Color;
} {
  const base = new THREE.Color(theme.waterColor);
  const glow = new THREE.Color(theme.waterGlow);
  // Brighter emerald-turquoise shallow rim inspired by alpine reference water
  const shallow = glow.clone().lerp(new THREE.Color('#64e3bf'), 0.62);
  // Richer deep alpine teal-blue core
  const deep = base.clone().lerp(new THREE.Color('#237996'), 0.5);
  const sky = new THREE.Color(theme.skyBottom).lerp(new THREE.Color(theme.skyMid), 0.35);
  const foam = new THREE.Color('#eefaf9');
  const sun = new THREE.Color(theme.sunColor);
  return { shallow, deep, sky, foam, sun };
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
  // Single watertight stitched multi-strata cliff material (saves 3 DC & guarantees 0 rim gaps!)
  const cliffMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.03,
    flatShading: true,
  });
  const strataMaterials: readonly THREE.MeshStandardMaterial[] = [cliffMat];

  // 1. Faceted Low Poly meadow terrain (non-indexed per-triangle flat colors + organic micro-relief, 1 draw call)
  const grassPrimaryMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });
  const grassSecondaryMat = new THREE.MeshStandardMaterial({
    color: theme.grassSecondary,
    roughness: 0.89,
    metalness: 0.02,
    flatShading: true,
  });
  const sandPathMat = new THREE.MeshStandardMaterial({
    color: '#dec79b',
    roughness: 0.92,
    metalness: 0.02,
    flatShading: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const rings = 46;
  const segs = 76;
  const maxR = 25.4;
  const indexedPositions: number[] = [];
  const indices: number[] = [];
  const isSkirtTri: boolean[] = [];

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
    isSkirtTri.push(false);
  }
  // Concentric rings with deterministic alternating quad diagonals for handcrafted Low Poly triangulation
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
      isSkirtTri.push(false, false);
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
    isSkirtTri.push(true, true);
  }

  // Watertight 76-segment cliff underside stitched 1:1 directly to skirtBottomRing (ZERO gaps, ZERO waterfall shards, 1 DC!)
  const cliffIndexedPos: number[] = [];
  const cliffIndices: number[] = [];
  // 5 concentric rings from exact grass skirt seam down to deep volcanic spire
  // [radialScale, targetY, cragAmp, yJitterAmp]
  const cliffRingSpecs: readonly [number, number, number, number][] = [
    [1.0, 0, 0, 0], // Ring 0: exact 1:1 stitched seam collar tucked +0.06 m inside grass skirt
    [0.945, -1.65, 0.022, 0.16], // Ring 1: upper terracotta soil & root shoulder
    [0.815, -4.65, 0.036, 0.34], // Ring 2: mid-cliff warm clay & basalt shelf
    [0.575, -8.85, 0.052, 0.48], // Ring 3: lower craggy volcanic slate strata
    [0.275, -13.6, 0.068, 0.52], // Ring 4: deep floating island tapered spire
  ];

  for (let rIdx = 0; rIdx < cliffRingSpecs.length; rIdx += 1) {
    const [radScale, targetY, cragAmp, yJit] = cliffRingSpecs[rIdx];
    for (let s = 0; s < segs; s += 1) {
      const [bx, by, bz] = skirtBottomRing[s];
      if (rIdx === 0) {
        // Tuck 0.06 m strictly behind grass skirt lip so zero hairline gap can ever appear
        cliffIndexedPos.push(bx * 0.999, by + 0.06, bz * 0.999);
      } else {
        const angle = (s / segs) * Math.PI * 2;
        const crag =
          1 +
          Math.sin(angle * 11 + rIdx * 1.9) * cragAmp +
          Math.cos(angle * 7 - rIdx * 1.3) * (cragAmp * 0.72);
        const yOff =
          Math.sin(angle * 9 + rIdx * 2.4) * yJit +
          Math.cos(angle * 5 - rIdx * 1.7) * (yJit * 0.55);
        // Ring 1 still follows carved riverbed dip slightly so cliff rock stays smoothly tucked below waterfall
        const yVal =
          rIdx === 1 ? Math.min(by - 1.15, targetY + yOff) : targetY + yOff;
        cliffIndexedPos.push(bx * radScale * crag, yVal, bz * radScale * crag);
      }
    }
  }
  const cliffApexIdx = cliffIndexedPos.length / 3;
  cliffIndexedPos.push(0, -17.4, 0);

  for (let rIdx = 0; rIdx < cliffRingSpecs.length - 1; rIdx += 1) {
    const r0 = rIdx * segs;
    const r1 = (rIdx + 1) * segs;
    for (let s = 0; s < segs; s += 1) {
      const next = (s + 1) % segs;
      const a = r0 + s;
      const b = r0 + next;
      const c = r1 + s;
      const d = r1 + next;
      if ((rIdx + s) % 2 === 0) {
        cliffIndices.push(a, b, d);
        cliffIndices.push(a, d, c);
      } else {
        cliffIndices.push(a, b, c);
        cliffIndices.push(b, d, c);
      }
    }
  }
  const lastCliffRingStart = (cliffRingSpecs.length - 1) * segs;
  for (let s = 0; s < segs; s += 1) {
    const next = (s + 1) % segs;
    cliffIndices.push(lastCliffRingStart + s, lastCliffRingStart + next, cliffApexIdx);
  }

  const cliffIndexedGeo = new THREE.BufferGeometry();
  cliffIndexedGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(cliffIndexedPos, 3)
  );
  cliffIndexedGeo.setIndex(cliffIndices);
  const cliffGeo = cliffIndexedGeo.toNonIndexed();
  cliffIndexedGeo.dispose();
  cliffGeo.computeVertexNormals();

  const cliffPosAttr = cliffGeo.attributes.position as THREE.BufferAttribute;
  const cliffNormAttr = cliffGeo.attributes.normal as THREE.BufferAttribute;
  const cliffTriCount = cliffPosAttr.count / 3;
  const cliffFaceColors = new Float32Array(cliffPosAttr.count * 3);
  const cliffColorAttr = new THREE.BufferAttribute(cliffFaceColors, 3);
  cliffGeo.setAttribute('color', cliffColorAttr);

  const cliffTriCy = new Float32Array(cliffTriCount);
  const cliffTriSun = new Float32Array(cliffTriCount);
  const cliffTriHash = new Float32Array(cliffTriCount);
  for (let t = 0; t < cliffTriCount; t += 1) {
    const v0 = t * 3;
    const cx =
      (cliffPosAttr.getX(v0) + cliffPosAttr.getX(v0 + 1) + cliffPosAttr.getX(v0 + 2)) / 3;
    const cy =
      (cliffPosAttr.getY(v0) + cliffPosAttr.getY(v0 + 1) + cliffPosAttr.getY(v0 + 2)) / 3;
    const cz =
      (cliffPosAttr.getZ(v0) + cliffPosAttr.getZ(v0 + 1) + cliffPosAttr.getZ(v0 + 2)) / 3;
    cliffTriCy[t] = cy;
    cliffTriSun[t] = THREE.MathUtils.clamp(
      cliffNormAttr.getX(v0) * 0.55 +
        cliffNormAttr.getY(v0) * 0.35 +
        cliffNormAttr.getZ(v0) * 0.35,
      -0.6,
      0.6
    );
    cliffTriHash[t] = hash2D(cx * 2.13 + t * 0.17, cz * 2.41 - cy * 0.73);
  }

  const cliffMesh = new THREE.Mesh(cliffGeo, cliffMat);
  cliffMesh.name = 'AldeaBrisaWatertightCliff';
  cliffMesh.receiveShadow = true;
  cliffMesh.userData.stitchedSegments = segs;
  cliffMesh.userData.watertightRim = true;
  group.add(cliffMesh);

  // Convert to non-indexed geometry so every triangle face holds its own crisp flat Low Poly color!
  const indexedGeo = new THREE.BufferGeometry();
  indexedGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(indexedPositions, 3)
  );
  indexedGeo.setIndex(indices);
  const terrainGeo = indexedGeo.toNonIndexed();
  indexedGeo.dispose();
  terrainGeo.computeVertexNormals();

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const normAttr = terrainGeo.attributes.normal as THREE.BufferAttribute;
  const triCount = posAttr.count / 3;
  const faceColors = new Float32Array(posAttr.count * 3);
  const colorAttr = new THREE.BufferAttribute(faceColors, 3);
  terrainGeo.setAttribute('color', colorAttr);

  // Precompute per-triangle descriptors once for instant <1 ms palette re-tinting
  const triCx = new Float32Array(triCount);
  const triCy = new Float32Array(triCount);
  const triCz = new Float32Array(triCount);
  const triSunBias = new Float32Array(triCount);
  const triHash = new Float32Array(triCount);

  for (let t = 0; t < triCount; t += 1) {
    const v0 = t * 3;
    const v1 = v0 + 1;
    const v2 = v0 + 2;
    const cx = (posAttr.getX(v0) + posAttr.getX(v1) + posAttr.getX(v2)) / 3;
    const cy = (posAttr.getY(v0) + posAttr.getY(v1) + posAttr.getY(v2)) / 3;
    const cz = (posAttr.getZ(v0) + posAttr.getZ(v1) + posAttr.getZ(v2)) / 3;
    triCx[t] = cx;
    triCy[t] = cy;
    triCz[t] = cz;
    // Directional light inclination proxy (warm sun from +X, +Y, +Z)
    const nx = normAttr.getX(v0);
    const ny = normAttr.getY(v0);
    const nz = normAttr.getZ(v0);
    triSunBias[t] = THREE.MathUtils.clamp(
      nx * 0.55 + nz * 0.35 + (ny - 0.96) * 1.4,
      -0.5,
      0.5
    );
    triHash[t] = hash2D(cx * 3.71 + t * 0.13, cz * 4.19 - t * 0.07);
  }

  const cGrassMeadow = new THREE.Color();
  const cGrassSunlit = new THREE.Color();
  const cGrassOlive = new THREE.Color();
  const cGrassClover = new THREE.Color();
  const cGrassShade = new THREE.Color();
  const cShoreSand = new THREE.Color();
  const cShallowBed = new THREE.Color();
  const cDeepBed = new THREE.Color();
  const tmpCol = new THREE.Color();

  const applyTerrainPalette = (activeTheme: DioramaPaletteTheme) => {
    // Derive a rich 5-tone medium-contrast Low Poly alpine meadow palette from the active theme
    const primary = new THREE.Color(activeTheme.grassPrimary);
    const secondary = new THREE.Color(activeTheme.grassSecondary);
    const sunCol = new THREE.Color(activeTheme.sunColor);

    // Cohesive families: sunlit lime clearings, fresh meadow, olive moss, clover mid-tone, cool sage shadow
    cGrassMeadow.copy(primary).lerp(new THREE.Color('#6cbf46'), 0.36);
    cGrassSunlit
      .copy(cGrassMeadow)
      .lerp(new THREE.Color('#a6de58'), 0.52)
      .lerp(sunCol, 0.16);
    cGrassOlive.copy(primary).lerp(new THREE.Color('#86a93f'), 0.55);
    cGrassClover.copy(primary).lerp(secondary, 0.52);
    cGrassShade.copy(secondary).lerp(new THREE.Color('#386d35'), 0.35);

    cShoreSand.set(activeTheme.sandPath).lerp(new THREE.Color('#cbb68c'), 0.4);
    cShallowBed.set(activeTheme.waterGlow).lerp(new THREE.Color('#95b89a'), 0.55);
    cDeepBed.set(activeTheme.waterColor).lerp(new THREE.Color('#355d65'), 0.52);

    for (let t = 0; t < triCount; t += 1) {
      const cx = triCx[t];
      const cy = triCy[t];
      const cz = triCz[t];
      const fHash = triHash[t];

      if (isSkirtTri[t]) {
        tmpCol.copy(cGrassShade).lerp(cGrassClover, fHash * 0.36);
      } else {
        // Shared sunlit/moss/shadow clearing field harmonizes base meadow with 3D faceted patches
        const zones = sampleAldeaMeadowPatchZones(cx, cz);

        // Medium-contrast per-triangle facet driver (sunlit clearings + olive moss + cool shadow)
        const facetDriver =
          zones.sunPatch * 0.48 +
          triSunBias[t] * 0.58 +
          (fHash - 0.5) * 0.62 -
          zones.shadeCluster * 0.32;

        if (facetDriver > 0.2) {
          tmpCol
            .copy(cGrassMeadow)
            .lerp(
              cGrassSunlit,
              THREE.MathUtils.clamp((facetDriver - 0.14) * 1.45, 0.28, 0.95)
            );
        } else if (zones.mossCluster > 0.42 && facetDriver > -0.22) {
          tmpCol
            .copy(cGrassMeadow)
            .lerp(
              cGrassOlive,
              THREE.MathUtils.clamp(0.28 + zones.mossCluster * 0.62, 0.28, 0.88)
            );
        } else if (facetDriver > 0.0) {
          tmpCol
            .copy(cGrassMeadow)
            .lerp(
              cGrassOlive,
              THREE.MathUtils.clamp(facetDriver * 2.1 + fHash * 0.24, 0.14, 0.68)
            );
        } else if (facetDriver > -0.22) {
          tmpCol
            .copy(cGrassMeadow)
            .lerp(cGrassClover, THREE.MathUtils.clamp(-facetDriver * 2.5, 0.2, 0.82));
        } else {
          tmpCol
            .copy(cGrassClover)
            .lerp(
              cGrassShade,
              THREE.MathUtils.clamp(
                (-facetDriver - 0.16) * 1.95 + zones.shadeCluster * 0.25,
                0.28,
                0.92
              )
            );
        }

        // Subtle sunlit hilltop warmth & mossy ridge accents on NW Bosque & NE Eólicas slopes
        const hillFactor = smoothstepRange(0.55, 1.85, cy);
        if (hillFactor > 0.01) {
          tmpCol.lerp(fHash > 0.52 ? cGrassSunlit : cGrassOlive, hillFactor * 0.38);
        }

        // Crisp per-triangle luminance step so adjacent Low Poly facets stay unmistakably legible
        const lumNudge = 0.91 + fHash * 0.18;
        tmpCol.multiplyScalar(lumNudge);

        // Smooth shoreline & submerged riverbed tinting aligned to exact water depth
        const river = getRioBrisaChannelDistance(cx, cz);
        if (river.insideSpanX) {
          const eastFade = 1 - smoothstepRange(19.5, 22.0, cx);
          const bankMix =
            smoothstepRange(
              river.profile.bankHalfWidth + 0.18,
              river.profile.waterHalfWidth + 0.1,
              river.absDistFromSpine
            ) * eastFade;

          if (bankMix > 0.01) {
            const lushRim = smoothstepRange(0, 0.45, bankMix);
            tmpCol.lerp(cGrassShade, lushRim * 0.24);
            const sandFactor = smoothstepRange(0.28, 0.95, bankMix);
            tmpCol.lerp(cShoreSand, sandFactor * 0.88);

            const subDepth = Math.max(0, RIO_BRISA_WATER_Y - cy);
            if (subDepth > 0.01) {
              const shallowT = smoothstepRange(0.02, 0.3, subDepth);
              const deepT = smoothstepRange(0.26, 0.82, subDepth);
              tmpCol.lerp(cShallowBed, shallowT * 0.72);
              tmpCol.lerp(cDeepBed, deepT * 0.85);
            }
          }
        }
      }

      const baseIdx = t * 9;
      faceColors[baseIdx] = tmpCol.r;
      faceColors[baseIdx + 1] = tmpCol.g;
      faceColors[baseIdx + 2] = tmpCol.b;
      faceColors[baseIdx + 3] = tmpCol.r;
      faceColors[baseIdx + 4] = tmpCol.g;
      faceColors[baseIdx + 5] = tmpCol.b;
      faceColors[baseIdx + 6] = tmpCol.r;
      faceColors[baseIdx + 7] = tmpCol.g;
      faceColors[baseIdx + 8] = tmpCol.b;
    }

    colorAttr.needsUpdate = true;

    // Recolor the watertight 76-segment cliff strata dynamically with organic rock facets & mossy upper shoulders
    const cStrata = activeTheme.strataColors.map((hex) => new THREE.Color(hex));
    const cCliffMoss = cGrassShade.clone().lerp(cStrata[0], 0.55);
    for (let t = 0; t < cliffTriCount; t += 1) {
      const cy = cliffTriCy[t];
      const fHash = cliffTriHash[t];
      const depthBand =
        cy > -2.0 ? 0 : cy > -5.5 ? 1 : cy > -10.2 ? 2 : 3;
      tmpCol.copy(cStrata[depthBand % cStrata.length]);
      if (depthBand < 3) {
        const nextCol = cStrata[(depthBand + 1) % cStrata.length];
        tmpCol.lerp(nextCol, fHash * 0.28);
      }
      if (depthBand === 0 && fHash > 0.62) {
        tmpCol.lerp(cCliffMoss, 0.34);
      }
      const shade = 0.9 + fHash * 0.18 + cliffTriSun[t] * 0.14;
      tmpCol.multiplyScalar(shade);
      const baseIdx = t * 9;
      cliffFaceColors[baseIdx] = tmpCol.r;
      cliffFaceColors[baseIdx + 1] = tmpCol.g;
      cliffFaceColors[baseIdx + 2] = tmpCol.b;
      cliffFaceColors[baseIdx + 3] = tmpCol.r;
      cliffFaceColors[baseIdx + 4] = tmpCol.g;
      cliffFaceColors[baseIdx + 5] = tmpCol.b;
      cliffFaceColors[baseIdx + 6] = tmpCol.r;
      cliffFaceColors[baseIdx + 7] = tmpCol.g;
      cliffFaceColors[baseIdx + 8] = tmpCol.b;
    }
    cliffColorAttr.needsUpdate = true;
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

  // 3. Sinuous Río Brisa + Remanso Lagoon: Translucent Animated Stylized Water Shader (1 draw call)
  const initialWaterPal = resolveRioBrisaWaterPalette(theme);
  const waterUniforms = {
    uTime: { value: 0 },
    uShallowColor: { value: initialWaterPal.shallow },
    uDeepColor: { value: initialWaterPal.deep },
    uSkyColor: { value: initialWaterPal.sky },
    uFoamColor: { value: initialWaterPal.foam },
    uSunColor: { value: initialWaterPal.sun },
    uSunDir: { value: new THREE.Vector3(0.45, 0.78, 0.42).normalize() },
    uFogColor: { value: new THREE.Color(theme.fogColor) },
    uFogNear: { value: 52.0 },
    uFogFar: { value: 145.0 },
    uGoldenFactor: { value: 0.0 },
  };

  const waterMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute float aWaterDepth;
      attribute float aBankEdge;
      attribute vec2 aFlowUv;
      attribute float aCascade;

      varying float vDepth;
      varying float vBankEdge;
      varying vec2 vFlowUv;
      varying float vCascade;
      varying vec3 vWorldPos;
      varying float vWaveHeight;

      void main() {
        vec3 pos = position;
        // Subtle flowing waves dampened cleanly at the shoreline so edges never detach from the bank
        float shoreMask = smoothstep(0.0, 0.35, aBankEdge);
        float w1 = sin(aFlowUv.x * 2.1 - uTime * 2.2 + aFlowUv.y * 4.5);
        float w2 = cos(aFlowUv.x * 3.6 - uTime * 3.1 - aFlowUv.y * 7.2);
        float wave = (w1 * 0.6 + w2 * 0.4) * 0.024 * shoreMask * (1.0 - aCascade * 0.65);
        pos.y += wave;

        vDepth = aWaterDepth;
        vBankEdge = aBankEdge;
        vFlowUv = aFlowUv;
        vCascade = aCascade;
        vWaveHeight = wave;

        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      uniform vec3 uSkyColor;
      uniform vec3 uFoamColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform vec3 uFogColor;
      uniform float uFogNear;
      uniform float uFogFar;
      uniform float uGoldenFactor;

      varying float vDepth;
      varying float vBankEdge;
      varying vec2 vFlowUv;
      varying float vCascade;
      varying vec3 vWorldPos;
      varying float vWaveHeight;

      // Crisp Low Poly diamond-web caustic interference pattern (branchless & fast)
      float causticPattern(vec2 uv, float phase) {
        vec2 a = vec2(uv.x * 1.18 + uv.y * 0.64, -uv.x * 0.58 + uv.y * 1.14);
        vec2 b = vec2(uv.x * 0.72 - uv.y * 1.12, uv.x * 1.08 + uv.y * 0.76);
        float warpA = sin(a.y * 2.2 + phase * 1.1) * 0.42;
        float warpB = cos(b.x * 2.4 - phase * 0.95) * 0.42;
        float ridgeA = 1.0 - abs(sin(a.x * 3.1 + warpA + phase * 0.75));
        float ridgeB = 1.0 - abs(sin(b.y * 3.4 + warpB - phase * 0.68));
        float net = pow(clamp(ridgeA * 0.55 + ridgeB * 0.55, 0.0, 1.0), 3.4);
        float nodes = pow(clamp(ridgeA * ridgeB, 0.0, 1.0), 2.2);
        return clamp(net * 0.62 + nodes * 0.78, 0.0, 1.0);
      }

      // Deterministic pseudo-random hash for soft faceted wave micro-glints
      float glintHash(vec2 cell) {
        return fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
      }

      float softWaveSparkle(vec2 uv, float phase) {
        vec2 cell = floor(uv);
        vec2 local = fract(uv) - 0.5;
        float h = glintHash(cell);
        vec2 center = (vec2(fract(h * 17.3), fract(h * 31.7)) - 0.5) * 0.42;
        float d = length(local - center);
        float star = smoothstep(0.36, 0.04, d);
        float twinkle = 0.5 + 0.5 * sin(phase * (2.4 + h * 2.8) + h * 6.28318);
        return star * pow(twinkle, 2.2) * smoothstep(0.32, 0.88, h);
      }

      void main() {
        float t = uTime;
        float golden = clamp(uGoldenFactor, 0.0, 1.0);
        vec2 p = vWorldPos.xz;
        float flowShift = vFlowUv.x * 1.45 - t * 1.65;
        float r1 = sin(flowShift * 2.6 + p.y * 3.2 + sin(p.x * 1.7 + t * 0.9) * 0.8);
        float r2 = cos(p.x * 4.1 - p.y * 3.6 + t * 1.85);
        float r3 = sin((p.x + p.y) * 5.8 - t * 2.4);
        float r4 = cos((p.x * 1.3 - p.y * 1.9) * 4.6 + t * 1.55);

        // Gently perturbed surface normal + softer macro normal for velvety sunset glide
        float calmFactor = 1.0 - vCascade * 0.55;
        vec3 baseN = normalize(vec3(
          (r1 * 0.062 + r2 * 0.045 + r4 * 0.025) * calmFactor,
          1.0,
          (r2 * 0.062 + r3 * 0.04 - r4 * 0.022) * calmFactor
        ));
        vec3 softN = normalize(vec3(
          (r1 * 0.032 + r2 * 0.022) * calmFactor,
          1.0,
          (r2 * 0.032 + r3 * 0.018) * calmFactor
        ));

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float ndv = clamp(dot(baseN, viewDir), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 2.85);

        // Depth-based body color: clear turquoise shallows -> deep alpine teal-blue
        float depthT = smoothstep(0.04, 0.72, vDepth);
        vec3 waterCol = mix(uShallowColor, uDeepColor, depthT);

        // Snell-inspired riverbed refraction offset driven by view angle, depth & wave slope
        vec2 refractShift =
          (baseN.xz * 0.46 - viewDir.xz * (0.24 / max(ndv, 0.34))) * (0.32 + vDepth * 0.92);
        vec2 flowBedUv = p * 0.78 + vec2(vFlowUv.x * 0.22 - t * 0.26, sin(p.x * 0.45) * 0.14) + refractShift;

        // Dual-layer crisp underwater caustics with subtle warm/cool chromatic edge dispersion
        vec2 chromaDelta = refractShift * 0.24 + vec2(0.035, -0.025);
        float cR = max(
          causticPattern(flowBedUv + chromaDelta, t * 0.85),
          causticPattern(flowBedUv * 1.48 - vec2(t * 0.22, -t * 0.16) + chromaDelta * 0.8, -t * 0.72) * 0.82
        );
        float cG = max(
          causticPattern(flowBedUv, t * 0.85),
          causticPattern(flowBedUv * 1.48 - vec2(t * 0.22, -t * 0.16), -t * 0.72) * 0.82
        );
        float cB = max(
          causticPattern(flowBedUv - chromaDelta, t * 0.85),
          causticPattern(flowBedUv * 1.48 - vec2(t * 0.22, -t * 0.16) - chromaDelta * 0.8, -t * 0.72) * 0.82
        );
        vec3 causticWeb = vec3(cR, cG, cB);

        // Crispest in clear shallow banks & Remanso lagoon; softly fades in deep channel & cascade foam
        float causticVisibility =
          (1.0 - depthT * 0.56) * smoothstep(0.02, 0.18, vBankEdge) * (1.0 - vCascade * 0.85);
        vec3 causticTint = mix(
          vec3(0.88, 1.0, 0.96),
          vec3(1.0, 0.86, 0.56),
          golden * 0.82
        );
        // Secondary refracted light bands illuminating the translucent riverbed
        float bedRipple = smoothstep(0.28, 0.88, 0.5 + 0.5 * sin(flowBedUv.x * 4.4 + r1 * 1.1) * cos(flowBedUv.y * 4.2 + r2 * 1.1));
        waterCol += uShallowColor * bedRipple * causticVisibility * 0.14;
        waterCol += causticWeb * causticTint * causticVisibility * mix(0.42, 0.54, golden);

        // Warm golden-hour Fresnel sky sheen at grazing angles
        vec3 sunsetSkyReflect = mix(
          uSkyColor,
          mix(uSkyColor, vec3(1.0, 0.72, 0.42), 0.52),
          golden
        );
        waterCol = mix(waterCol, sunsetSkyReflect, fresnel * mix(0.46, 0.62, golden));

        // Soft golden solar reflection glide + faceted animated wave glints
        vec3 halfVec = normalize(uSunDir + viewDir);
        float ndh = max(dot(baseN, halfVec), 0.0);
        float softNdh = max(dot(softN, halfVec), 0.0);

        // Velvety golden reflection corridor stretching smoothly toward the low sun
        float sunCorridor = pow(softNdh, mix(20.0, 9.5, golden)) * mix(0.24, 0.46, golden);
        float waveCrestSpec = smoothstep(0.18, 0.64, pow(ndh, 46.0)) * mix(0.44, 0.66, golden);

        // Soft dancing micro-glints riding downstream on wave facets inside the sun reflection envelope
        vec2 glintUvA = p * 2.15 + vec2(vFlowUv.x * 0.35 - t * 0.55, t * 0.14) + baseN.xz * 1.8;
        vec2 glintUvB = p * 3.1 - vec2(vFlowUv.x * 0.25 + t * 0.38, -t * 0.22) - baseN.xz * 1.4;
        float sparkleField =
          softWaveSparkle(glintUvA, t) * 0.72 + softWaveSparkle(glintUvB, t * 1.18) * 0.58;
        float glintEnvelope =
          pow(softNdh, mix(10.0, 4.2, golden)) * (0.45 + 0.55 * fresnel);
        float sparkleMask = smoothstep(0.05, 0.22, vBankEdge) * (1.0 - vCascade * 0.78);
        float goldenSparkles = sparkleField * glintEnvelope * sparkleMask * mix(0.65, 1.35, golden);

        vec3 warmGlintColor = mix(
          uSunColor,
          mix(uSunColor, vec3(1.0, 0.84, 0.46), 0.58),
          golden
        );
        waterCol += warmGlintColor * (sunCorridor + waveCrestSpec);
        waterCol += mix(vec3(1.0, 0.96, 0.86), vec3(1.0, 0.88, 0.54), golden) * goldenSparkles;

        // Delicate animated shoreline foam & waterfall crest whitewater (warmed slightly at sunset)
        float shoreWave = 0.025 * sin(vFlowUv.x * 3.8 - t * 2.1);
        float shoreLine = (1.0 - smoothstep(0.01, 0.13 + shoreWave, vDepth)) * smoothstep(0.0, 0.08, vBankEdge);
        float rippleFoam = smoothstep(0.68, 0.96, 0.5 + 0.5 * r1 * r2) * (1.0 - smoothstep(0.05, 0.24, vDepth));
        float cascadeStreaks = vCascade * (0.45 + 0.45 * smoothstep(0.1, 0.85, 0.5 + 0.5 * sin(vFlowUv.y * 24.0 + r1 * 2.0) * sin(vFlowUv.x * 4.5 - t * 6.5)));
        float foamAmount = clamp(shoreLine * 0.62 + rippleFoam * 0.35 + cascadeStreaks, 0.0, 0.92);
        vec3 tintedFoam = mix(uFoamColor, uFoamColor * vec3(1.0, 0.93, 0.84), golden * 0.65);
        waterCol = mix(waterCol, tintedFoam, foamAmount);

        // Depth-based translucency: soft feathered edge -> crystal-clear shallows -> deeper rich body
        float edgeFeather = smoothstep(0.0, 0.09, vBankEdge);
        float bodyAlpha = mix(0.36, 0.85, depthT);
        float glintAlphaBoost = clamp(goldenSparkles * 0.22 + sunCorridor * 0.16, 0.0, 0.18);
        // Smooth lower plunge dissolve into the valley cloud sea so waterfall never cuts off midair
        float plungeFade = smoothstep(-10.2, -5.2, vWorldPos.y);
        float plungeMist = 1.0 - smoothstep(-8.8, -3.4, vWorldPos.y);
        float finalAlpha = clamp(
          (max(bodyAlpha + glintAlphaBoost, foamAmount * 0.9) * edgeFeather + vCascade * 0.34) * plungeFade,
          0.0,
          0.95
        );

        // Distance fog & lower valley mist integration
        float dist = length(cameraPosition - vWorldPos);
        float fogFactor = smoothstep(uFogNear, uFogFar, dist);
        waterCol = mix(waterCol, uFogColor, clamp(max(fogFactor, plungeMist * 0.85), 0.0, 1.0));

        gl_FragColor = vec4(waterCol, finalAlpha);
      }
    `,
  });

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

  const mistQuads: THREE.BufferGeometry[] = [];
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
    const q = new THREE.PlaneGeometry(w, h, 1, 1);
    const uvAttr = q.getAttribute('uv') as THREE.BufferAttribute;
    const seeds = new Float32Array(uvAttr.count);
    seeds.fill(seed);
    q.setAttribute('aSpraySeed', new THREE.BufferAttribute(seeds, 1));
    q.rotateX(pitchX);
    q.rotateY(wfYaw + yawJitter);
    q.translate(
      lipEndX + wfDirX * outDist + wfTanX * across,
      yPos,
      lipEndZ + wfDirZ * outDist + wfTanZ * across
    );
    mistQuads.push(q);
  };

  // Crest whitewater foam tightly hugging the curved SW waterfall lip (8 soft layered plumes)
  for (let i = 0; i < 8; i += 1) {
    const frac = (i / 7) * 2 - 1; // -1..+1 across waterfall lip
    const bow = (1 - frac * frac) * 0.3;
    pushSprayRibbon(
      0.85 + bow + (i % 2) * 0.22,
      frac * 1.25,
      RIO_BRISA_WATER_Y - 0.16 - (i % 3) * 0.14,
      1.15 + (i % 2) * 0.25,
      0.72 + (i % 3) * 0.12,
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
      1.35,
      1.45,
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
      2.4 + (i % 2) * 0.65,
      1.95 + (i % 3) * 0.32,
      -0.65 + (i % 2) * 0.25,
      frac * 0.68,
      11.4 + i * 0.91
    );
  }

  const mergedMistGeo = mergeGeometries(mistQuads, false);
  for (const q of mistQuads) q.dispose();
  if (!mergedMistGeo) {
    throw new Error('Failed to merge waterfall foam spray veil geometry');
  }

  const mistUniforms = {
    uTime: { value: 0 },
    uFoamColor: { value: initialWaterPal.foam.clone() },
    uSunColor: { value: initialWaterPal.sun.clone() },
    uFogColor: { value: new THREE.Color(theme.fogColor) },
    uGoldenFactor: { value: 0.0 },
  };
  const mistMat = new THREE.ShaderMaterial({
    uniforms: mistUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute float aSpraySeed;
      varying vec2 vUv;
      varying float vSeed;
      varying vec3 vWorldPos;
      uniform float uTime;

      void main() {
        vUv = uv;
        vSeed = aSpraySeed;
        vec3 pos = position;
        // Gentle billowing drift strictly hugging the water curtain (zero detached jumping!)
        float sway = sin(uTime * 1.85 + aSpraySeed * 2.3) * 0.08;
        float bob = cos(uTime * 2.1 + aSpraySeed * 1.7) * 0.06;
        pos.x += sway;
        pos.y += bob;
        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying float vSeed;
      varying vec3 vWorldPos;
      uniform float uTime;
      uniform vec3 uFoamColor;
      uniform vec3 uSunColor;
      uniform vec3 uFogColor;
      uniform float uGoldenFactor;

      void main() {
        vec2 centered = vUv * 2.0 - 1.0;
        float r2 = dot(centered, centered);
        if (r2 >= 1.0) discard;
        // Soft silky circular cloud-puff envelope
        float softMask = pow(1.0 - r2, 1.65);
        // Animated flowing foam wisps scrolling downward with the cascade
        float flowT = uTime * 2.8 + vSeed * 1.9;
        float wisp =
          0.56 +
          0.24 * sin(vUv.x * 8.0 + vSeed + sin(vUv.y * 5.0 + flowT)) +
          0.2 * cos(vUv.y * 10.0 + flowT * 1.25 - vUv.x * 4.0);
        float alpha = clamp(softMask * wisp * 0.62, 0.0, 0.72);
        vec3 baseCol = mix(uFoamColor, mix(uFoamColor, uSunColor, 0.44), uGoldenFactor);
        float plungeTint = 1.0 - smoothstep(-6.8, -1.8, vWorldPos.y);
        vec3 finalCol = mix(baseCol, mix(uFogColor, baseCol, 0.55), plungeTint * 0.52);
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
  });

  const mistMesh = new THREE.Mesh(mergedMistGeo, mistMat);
  mistMesh.name = 'RioBrisaWaterfallMist';
  mistMesh.renderOrder = 3;
  group.add(mistMesh);

  const updateWaterfallMist = (elapsed: number) => {
    mistUniforms.uTime.value = elapsed;
  };
  updateWaterfallMist(0);

  const updateWater = (elapsed: number) => {
    waterUniforms.uTime.value = elapsed;
  };

  const updateSunLighting = (
    sunDirection: THREE.Vector3,
    sunColor: THREE.Color,
    skyBottomColor: THREE.Color,
    fogColor: THREE.Color,
    goldenFactor = 0
  ) => {
    const clampedGolden = THREE.MathUtils.clamp(goldenFactor, 0, 1);
    waterUniforms.uSunDir.value.copy(sunDirection).normalize();
    waterUniforms.uSunColor.value.copy(sunColor);
    waterUniforms.uSkyColor.value.copy(skyBottomColor);
    waterUniforms.uFogColor.value.copy(fogColor);
    waterUniforms.uGoldenFactor.value = clampedGolden;
    mistUniforms.uSunColor.value.copy(sunColor);
    mistUniforms.uFogColor.value.copy(fogColor);
    mistUniforms.uGoldenFactor.value = clampedGolden;
  };

  const applyWaterPalette = (nextTheme: DioramaPaletteTheme) => {
    const pal = resolveRioBrisaWaterPalette(nextTheme);
    waterUniforms.uShallowColor.value.copy(pal.shallow);
    waterUniforms.uDeepColor.value.copy(pal.deep);
    waterUniforms.uSkyColor.value.copy(pal.sky);
    waterUniforms.uFoamColor.value.copy(pal.foam);
    waterUniforms.uSunColor.value.copy(pal.sun);
    waterUniforms.uFogColor.value.set(nextTheme.fogColor);
    mistUniforms.uFoamColor.value.copy(pal.foam);
    mistUniforms.uSunColor.value.copy(pal.sun);
    mistUniforms.uFogColor.value.set(nextTheme.fogColor);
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
  const stripeMat = new THREE.MeshStandardMaterial({
    color: '#d95343',
    roughness: 0.84,
    metalness: 0.04,
    flatShading: true,
  });

  // Base concrete footing + red warning band + tapered tower
  const towerGeos: THREE.BufferGeometry[] = [];
  const footing = new THREE.CylinderGeometry(0.52, 0.68, 0.45, 8);
  footing.translate(0, 0.22, 0);
  towerGeos.push(footing);

  const mast = new THREE.CylinderGeometry(0.18, 0.44, 6.8, 8);
  mast.translate(0, 3.65, 0);
  towerGeos.push(mast);

  const nacelle = new THREE.BoxGeometry(0.56, 0.52, 1.15);
  nacelle.translate(0, 7.12, -0.08);
  towerGeos.push(nacelle);

  const towerMesh = new THREE.Mesh(mergeStaticGeometries(towerGeos), whiteMat);
  towerMesh.castShadow = true;
  towerMesh.receiveShadow = true;
  group.add(towerMesh);

  const stripeGeo = new THREE.CylinderGeometry(0.4, 0.43, 0.42, 8);
  stripeGeo.translate(0, 1.15, 0);
  const stripeMesh = new THREE.Mesh(stripeGeo, stripeMat);
  group.add(stripeMesh);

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
        .replace(
          '#include <common>',
          '#include <common>\nvarying float vHorizonWorldY;'
        )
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

  // 2. Subdivided sculpted green rolling foothills with deep extended bases into the cloud sea (1 DC)
  const foothillSpecs: readonly [number, number, number, number, number][] = [
    [-46, -58, 26, 22.0, 1.3],
    [-22, -62, 22.5, 20.0, 2.7],
    [16, -64, 25.5, 21.0, 4.1],
    [42, -56, 28.5, 22.7, 5.5],
    [62, -46, 24.5, 20.7, 6.9],
    [-62, -42, 24.5, 20.9, 8.2],
  ];
  const foothillGeos = foothillSpecs.map(([x, z, r, h, seed]) =>
    buildSculptedHorizonPeakGeometry(r * 0.12, r, h, 10, 5, x, -15.0, z, 0.15, seed)
  );
  const foothills = createFacetedHorizonMesh(
    'ScenicArenalFoothills',
    foothillGeos,
    foothillMat
  );
  group.add(foothills.mesh);

  // 3. Distant faceted alpine mountain range with deep skirts submerged in lower cloud sea (1 DC)
  const mountainSpecs: readonly [number, number, number, number, number][] = [
    [-58, -96, 36, 34.5, 11.1],
    [-34, -104, 34, 37.5, 12.7],
    [28, -106, 36, 36.5, 14.3],
    [56, -98, 34, 32.5, 15.9],
    [-82, -82, 32, 29.5, 17.5],
    [80, -80, 32, 30.5, 19.1],
  ];
  const mountainGeos = mountainSpecs.map(([x, z, r, h, seed]) =>
    buildSculptedHorizonPeakGeometry(r * 0.07, r, h, 8, 5, x, -15.5, z, 0.17, seed)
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

  // 7. Stylized Low Poly Drifting Lower Cloud-Sea Banks cushioning all distant mountain valleys (1 DC)
  const lowerCloudMat = new THREE.MeshStandardMaterial({
    color: '#f2f6fa',
    roughness: 0.94,
    metalness: 0.01,
    flatShading: true,
    transparent: true,
    opacity: 0.88,
  });
  const lowerCloudGeo = new THREE.DodecahedronGeometry(1.0, 0);
  interface LowerCloudBank {
    readonly baseAngle: number;
    readonly radius: number;
    readonly y: number;
    readonly sx: number;
    readonly sy: number;
    readonly sz: number;
    readonly rotY: number;
    readonly speed: number;
  }
  const lowerCloudBanks: LowerCloudBank[] = [];
  const lowerCloudCount = 44;
  for (let i = 0; i < lowerCloudCount; i += 1) {
    // Concentrate ~55% of banks in the scenic northern valley arc framing the foothills & volcano,
    // and distribute the remaining ~45% around W/S/E so looking off ANY edge sees a rich cloud sea!
    const isValleyArc = i < 24;
    const angle = isValleyArc
      ? -Math.PI * 0.92 + (i / 23) * (Math.PI * 0.84) + Math.sin(i * 2.7) * 0.05
      : Math.PI * 0.05 + ((i - 24) / 20) * (Math.PI * 0.98) + Math.cos(i * 1.9) * 0.06;
    const radius = isValleyArc
      ? 48 + ((i * 19) % 72)
      : 54 + ((i * 23) % 76);
    const y = -6.2 + ((i * 13) % 10) * 0.34;
    const sx = 12.5 + ((i * 7) % 14);
    const sy = 2.0 + ((i * 5) % 6) * 0.38;
    const sz = 9.0 + ((i * 11) % 11);
    lowerCloudBanks.push({
      baseAngle: angle,
      radius,
      y,
      sx,
      sy,
      sz,
      rotY: i * 0.92,
      speed: 0.0022 + (i % 5) * 0.0005,
    });
  }
  const lowerCloudMesh = new THREE.InstancedMesh(
    lowerCloudGeo,
    lowerCloudMat,
    lowerCloudCount
  );
  lowerCloudMesh.name = 'ScenicLowerCloudSea';
  lowerCloudMesh.frustumCulled = false;

  const updateLowerClouds = (elapsed: number) => {
    for (let i = 0; i < lowerCloudBanks.length; i += 1) {
      const b = lowerCloudBanks[i];
      const a = b.baseAngle + elapsed * b.speed;
      _instDummy.position.set(
        Math.cos(a) * b.radius,
        b.y + Math.sin(elapsed * 0.25 + i) * 0.22,
        Math.sin(a) * b.radius
      );
      _instDummy.scale.set(b.sx, b.sy, b.sz);
      _instDummy.rotation.set(0, b.rotY + elapsed * 0.015, 0);
      _instDummy.updateMatrix();
      lowerCloudMesh.setMatrixAt(i, _instDummy.matrix);
    }
    lowerCloudMesh.instanceMatrix.needsUpdate = true;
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
  const cCloudNoon = new THREE.Color('#f4f8fb');
  const cCloudSunset = new THREE.Color('#f6cbb0');

  const applyHorizonPalette = (activeTheme: DioramaPaletteTheme) => {
    const primary = new THREE.Color(activeTheme.grassPrimary);
    const secondary = new THREE.Color(activeTheme.grassSecondary);
    const sunCol = new THREE.Color(activeTheme.sunColor);
    const fogCol = new THREE.Color(activeTheme.fogColor);
    const isFrost = primary.b > primary.r * 1.05 && fogCol.b >= fogCol.r;
    const isDusk = !isFrost && sunCol.r - sunCol.b > 0.16;

    lakeMat.color.set(activeTheme.waterColor);
    steamMat.color.set(activeTheme.skyBottom);

    // Green horizon foothills: medium-contrast sunlit alpine slopes, olive moss & shadowed valleys
    cHillBase.copy(primary).lerp(secondary, 0.42);
    cHillSun.copy(primary).lerp(new THREE.Color('#a4d856'), 0.45).lerp(sunCol, 0.18);
    cHillMoss.copy(primary).lerp(new THREE.Color('#84a342'), 0.56);
    cHillShade.copy(secondary).lerp(new THREE.Color('#2f603a'), 0.42);
    cHillRock
      .set(isFrost ? '#9eb2c2' : isDusk ? '#8d7f76' : '#808f89')
      .lerp(fogCol, 0.16);

    foothills.recolor((tNormY, sunBias, steepness, fHash, cx, cz, out) => {
      const zoneWave =
        Math.sin(cx * 0.09 + cz * 0.07) * 0.5 + Math.cos(cx * 0.06 - cz * 0.11) * 0.5;
      const driver = sunBias * 0.58 + zoneWave * 0.34 + (fHash - 0.5) * 0.44;
      if (driver > 0.28) {
        out
          .copy(cHillBase)
          .lerp(cHillSun, THREE.MathUtils.clamp((driver - 0.15) * 1.15, 0.25, 0.92));
      } else if (driver > 0.0) {
        out
          .copy(cHillBase)
          .lerp(cHillMoss, THREE.MathUtils.clamp(0.28 + fHash * 0.45, 0.25, 0.8));
      } else {
        out
          .copy(cHillBase)
          .lerp(cHillShade, THREE.MathUtils.clamp(-driver * 1.35 + 0.18, 0.25, 0.9));
      }
      // Subtle rocky crag facets on high steep crests
      const rockMix =
        smoothstepRange(0.58, 0.95, tNormY) * smoothstepRange(0.32, 0.72, steepness);
      if (rockMix > 0.02) {
        out.lerp(cHillRock, rockMix * (0.45 + fHash * 0.3));
      }
      out.multiplyScalar(0.92 + fHash * 0.16);
    });

    // Distant blue-green alpine mountains with sunlit rocky crests and mossy lower aprons
    cMtnBase.set(isFrost ? '#6e8da8' : isDusk ? '#65697e' : '#4f8394').lerp(fogCol, 0.14);
    cMtnLit.set(isFrost ? '#c4d8ea' : isDusk ? '#b89488' : '#8db0b6').lerp(sunCol, 0.16);
    cMtnShade.set(isFrost ? '#4a6278' : isDusk ? '#41445c' : '#355c6e');

    mountains.recolor((tNormY, sunBias, _steep, fHash, _cx, _cz, out) => {
      const driver = sunBias * 0.6 + (fHash - 0.5) * 0.4;
      if (driver > 0.18) {
        out.copy(cMtnBase).lerp(cMtnLit, THREE.MathUtils.clamp(driver * 0.95, 0.2, 0.85));
      } else {
        out
          .copy(cMtnBase)
          .lerp(cMtnShade, THREE.MathUtils.clamp(-driver * 1.2 + 0.15, 0.2, 0.85));
      }
      // Hints of green vegetation along lower mountain flanks
      const lowerGreen = 1 - smoothstepRange(0.08, 0.42, tNormY);
      if (lowerGreen > 0.02) {
        out.lerp(cHillShade, lowerGreen * 0.42);
      }
      // Bright alpine mist/snow highlight near high peaks
      const summit = smoothstepRange(0.68, 0.98, tNormY);
      if (summit > 0.02) {
        out.lerp(cMtnLit, summit * (isFrost ? 0.72 : 0.36));
      }
      out.multiplyScalar(0.93 + fHash * 0.14);
    });

    // Volcán Arenal: lush dark-green base transitioning to faceted volcanic slate & sunlit ridges
    cVolcBase.set(isFrost ? '#5c758a' : isDusk ? '#5a5263' : '#476b7a');
    cVolcMoss.copy(cHillShade).lerp(cVolcBase, 0.35);
    cVolcRidge
      .set(isFrost ? '#b6cadc' : isDusk ? '#a7837c' : '#7b99a4')
      .lerp(sunCol, 0.14);

    volcano.recolor((tNormY, sunBias, _steep, fHash, _cx, _cz, out) => {
      out.copy(cVolcBase);
      const mossFoot = 1 - smoothstepRange(0.12, 0.52, tNormY);
      if (mossFoot > 0.02) {
        out.lerp(cVolcMoss, mossFoot * (0.55 + fHash * 0.25));
      }
      if (sunBias > 0.12) {
        out.lerp(cVolcRidge, THREE.MathUtils.clamp(sunBias * 0.85, 0.15, 0.75));
      } else {
        out.lerp(cMtnShade, THREE.MathUtils.clamp(-sunBias * 0.9 + 0.12, 0.15, 0.65));
      }
      out.multiplyScalar(0.93 + fHash * 0.14);
    });
    valleyMistUniforms.uValleyMistColor.value
      .set(activeTheme.fogColor)
      .lerp(new THREE.Color(activeTheme.skyBottom), 0.56);
    mistSeaUniforms.uSkyBottom.value.set(activeTheme.skyBottom);
    mistSeaUniforms.uFogColor.value.set(activeTheme.fogColor);
    mistSeaUniforms.uSunColor.value.set(activeTheme.sunColor);
    lowerCloudMat.color.set(activeTheme.skyBottom).lerp(cCloudNoon, 0.48);
  };

  applyHorizonPalette(theme);

  const updateSolarLighting = (
    sunDirection: THREE.Vector3,
    sunColor: THREE.Color,
    skyBottomColor: THREE.Color,
    fogColor: THREE.Color,
    goldenFactor: number
  ) => {
    const g = THREE.MathUtils.clamp(goldenFactor, 0, 1);
    valleyMistUniforms.uValleyMistColor.value
      .copy(fogColor)
      .lerp(skyBottomColor, 0.56);
    mistSeaUniforms.uSunDir.value.copy(sunDirection).normalize();
    mistSeaUniforms.uSunColor.value.copy(sunColor);
    mistSeaUniforms.uSkyBottom.value.copy(skyBottomColor);
    mistSeaUniforms.uFogColor.value.copy(fogColor);
    mistSeaUniforms.uGoldenFactor.value = g;
    lowerCloudMat.color
      .copy(cCloudNoon)
      .lerp(cCloudSunset, g * 0.78)
      .lerp(skyBottomColor, 0.34);
  };

  const update = (_dt: number, elapsed: number, reducedMotion: boolean) => {
    if (reducedMotion) return;
    mistSeaUniforms.uTime.value = elapsed;
    updateLowerClouds(elapsed);
  };

  return {
    group,
    applyPalette: applyHorizonPalette,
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

/**
 * Builds a batched, sculpted Low Poly cow herd (Holstein black/white and brown/white)
 * using chamfered/faceted cylinders & tapered limbs (no raw Minecraft cubes) in 4 draw calls.
 */
export function buildLowPolyCowHerd(specs: readonly LowPolyCowSpec[]): THREE.Group {
  const group = new THREE.Group();
  group.name = 'AldeaBrisaCowHerd';

  const whiteMat = new THREE.MeshStandardMaterial({
    color: '#f2eee6',
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
  });
  const blackMat = new THREE.MeshStandardMaterial({
    color: '#2c2c30',
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
  });
  const brownMat = new THREE.MeshStandardMaterial({
    color: '#8f5232',
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
  });
  const muzzleMat = new THREE.MeshStandardMaterial({
    color: '#d9a49c',
    roughness: 0.86,
    metalness: 0.02,
    flatShading: true,
  });

  const whiteGeos: THREE.BufferGeometry[] = [];
  const blackGeos: THREE.BufferGeometry[] = [];
  const brownGeos: THREE.BufferGeometry[] = [];
  const muzzleGeos: THREE.BufferGeometry[] = [];

  for (const spec of specs) {
    const s = spec.scale ?? 1.0;
    const isResting = spec.pose === 'resting';
    const bodyY = isResting ? 0.34 : 0.76;
    const patchBucket = spec.variant === 'holstein' ? blackGeos : brownGeos;
    const cosR = Math.cos(spec.rotY);
    const sinR = Math.sin(spec.rotY);

    const addPart = (
      bucket: THREE.BufferGeometry[],
      geo: THREE.BufferGeometry,
      lx: number,
      ly: number,
      lz: number,
      rx = 0,
      rz = 0
    ) => {
      if (rx !== 0) geo.rotateX(rx);
      if (rz !== 0) geo.rotateZ(rz);
      geo.scale(s, s, s);
      if (spec.rotY !== 0) geo.rotateY(spec.rotY);
      const wx = spec.x + (lx * cosR + lz * sinR) * s;
      const wz = spec.z + (-lx * sinR + lz * cosR) * s;
      geo.translate(wx, spec.y + ly * s, wz);
      bucket.push(geo);
    };

    // Sculpted octagonal barrel torso (horizontally oriented along Z)
    const torso = new THREE.CylinderGeometry(0.32, 0.36, 1.18, 7);
    torso.scale(0.95, 1.0, 0.88);
    addPart(whiteGeos, torso, 0, bodyY, 0, Math.PI * 0.5);

    // Organic saddle & rump coat patches hugging the octagonal barrel
    const patchA = new THREE.CylinderGeometry(0.34, 0.37, 0.42, 7);
    patchA.scale(0.97, 1.0, 0.9);
    addPart(patchBucket, patchA, 0, bodyY + 0.02, -0.16, Math.PI * 0.5);

    const patchB = new THREE.CylinderGeometry(0.33, 0.34, 0.32, 7);
    patchB.scale(0.97, 1.0, 0.9);
    addPart(patchBucket, patchB, 0, bodyY + 0.01, 0.34, Math.PI * 0.5);

    // Sloped neck + faceted chamfered head + soft muzzle + angled ears & horns
    const neck = new THREE.CylinderGeometry(0.18, 0.24, 0.42, 6);
    addPart(whiteGeos, neck, 0, bodyY + 0.14, 0.56, 0.52);

    const headY = isResting ? bodyY + 0.22 : bodyY + 0.28;
    const head = new THREE.CylinderGeometry(0.16, 0.21, 0.44, 6);
    addPart(whiteGeos, head, 0, headY, 0.82, Math.PI * 0.42);

    const muzzle = new THREE.CylinderGeometry(0.14, 0.16, 0.18, 6);
    addPart(muzzleGeos, muzzle, 0, headY - 0.09, 1.02, Math.PI * 0.48);

    // Angled ears + small upward horns
    addPart(
      patchBucket,
      new THREE.ConeGeometry(0.07, 0.18, 4),
      -0.24,
      headY + 0.06,
      0.72,
      0,
      1.15
    );
    addPart(
      patchBucket,
      new THREE.ConeGeometry(0.07, 0.18, 4),
      0.24,
      headY + 0.06,
      0.72,
      0,
      -1.15
    );
    addPart(
      muzzleGeos,
      new THREE.ConeGeometry(0.035, 0.16, 5),
      -0.13,
      headY + 0.22,
      0.7,
      -0.2,
      0.35
    );
    addPart(
      muzzleGeos,
      new THREE.ConeGeometry(0.035, 0.16, 5),
      0.13,
      headY + 0.22,
      0.7,
      -0.2,
      -0.35
    );

    // Tapered legs with dark hooves (standing)
    if (!isResting) {
      const legCoords: readonly [number, number][] = [
        [-0.2, 0.38],
        [0.2, 0.38],
        [-0.2, -0.38],
        [0.2, -0.38],
      ];
      for (const [lx, lz] of legCoords) {
        addPart(
          whiteGeos,
          new THREE.CylinderGeometry(0.08, 0.055, 0.52, 5),
          lx,
          0.28,
          lz
        );
        addPart(
          blackGeos,
          new THREE.CylinderGeometry(0.062, 0.07, 0.09, 5),
          lx,
          0.045,
          lz
        );
      }
    }
    // Tapered tail with tuft
    addPart(
      whiteGeos,
      new THREE.CylinderGeometry(0.025, 0.018, 0.4, 4),
      0,
      bodyY - 0.14,
      -0.64,
      -0.22
    );
    addPart(
      patchBucket,
      new THREE.ConeGeometry(0.045, 0.12, 4),
      0,
      bodyY - 0.35,
      -0.69,
      Math.PI
    );
  }

  if (whiteGeos.length > 0) {
    const m = new THREE.Mesh(mergeStaticGeometries(whiteGeos), whiteMat);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }
  if (blackGeos.length > 0) {
    const m = new THREE.Mesh(mergeStaticGeometries(blackGeos), blackMat);
    m.castShadow = true;
    group.add(m);
  }
  if (brownGeos.length > 0) {
    const m = new THREE.Mesh(mergeStaticGeometries(brownGeos), brownMat);
    m.castShadow = true;
    group.add(m);
  }
  if (muzzleGeos.length > 0) {
    const m = new THREE.Mesh(mergeStaticGeometries(muzzleGeos), muzzleMat);
    group.add(m);
  }

  return group;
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
