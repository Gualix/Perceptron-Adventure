import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { DioramaPalette } from '../core/settings';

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
}

export function createSkyDome(theme: DioramaPaletteTheme): SkyDomeHandle {
  const uniforms = {
    uTopColor: { value: new THREE.Color(theme.skyTop) },
    uMidColor: { value: new THREE.Color(theme.skyMid) },
    uBottomColor: { value: new THREE.Color(theme.skyBottom) },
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
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        float tLow = smoothstep(-0.25, 0.14, h);
        float tHigh = smoothstep(0.10, 0.72, h);
        vec3 col = mix(uBottomColor, uMidColor, tLow);
        col = mix(col, uTopColor, tHigh);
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
  readonly waterMat: THREE.MeshStandardMaterial;
  readonly strataMaterials: readonly THREE.MeshStandardMaterial[];
  readonly updateWaterfallMist: (elapsed: number) => void;
}

/**
 * Returns the world Z center of Río Brisa at a given X coordinate.
 * The river flows diagonally from SE (+16, +10.5) to SW (-14, +18.2).
 */
export function getRioBrisaCenterZ(x: number): number {
  return 14.8 - x * 0.24;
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

const ALDEA_PATH_SEGMENTS: readonly [number, number, number, number, number][] = [
  [-4.2, -0.4, -9.4, -1.6, 1.35], // Plaza -> Casa de Mito
  [1.2, -4.0, 4.6, -7.8, 1.25], // Plaza -> Capilla
  [-3.0, -3.5, -8.8, -12.8, 1.2], // Plaza -> Bosque / Sendero
  [4.8, -6.4, 11.4, -10.4, 1.15], // Capilla -> Eólicas hill
  [-3.4, 3.2, -8.4, 6.4, 1.2], // Plaza -> Campo Ganadero
  [4.2, 1.0, 12.2, 2.2, 1.15], // Plaza -> East pasture
  [7.4, 2.0, 9.8, 6.2, 1.1], // East -> Campos
  [-0.4, 4.2, -2.0, 13.8, 1.35], // Plaza -> Puente del Río Brisa
  [-2.0, 17.4, -2.0, 21.0, 1.5], // South bridge landing
];

export function isOnAldeaPath(x: number, z: number): boolean {
  if (Math.hypot(x, z) <= 5.2) return true;
  if (Math.hypot(x - -2.0, z - 20.5) <= 2.65) return true;
  for (const [x1, z1, x2, z2, halfW] of ALDEA_PATH_SEGMENTS) {
    if (distToSegment2D(x, z, x1, z1, x2, z2) <= halfW) {
      return true;
    }
  }
  return false;
}

/**
 * Shared continuous terrain height function for Aldea Brisa (used by both the
 * triangulated 3D terrain mesh and Mito/prop grounding so nothing floats or clips).
 */
export function computeAldeaBrisaGroundHeight(x: number, z: number): number {
  const mainTopY = 0.34;

  // Walkable arched timber bridge spanning Río Brisa at x in [-3.8, -0.2], z in [13.0, 17.8]
  if (x >= -3.8 && x <= -0.2 && z >= 13.0 && z <= 17.8) {
    const t = Math.max(-0.5, Math.min(0.5, (z - 15.4) / 4.4));
    return Number((mainTopY + 0.24 + Math.cos(t * Math.PI) * 0.44).toFixed(3));
  }

  let y = mainTopY;

  // Smooth organic hills (no stepped cylinders!)
  const hills: readonly [number, number, number, number, number][] = [
    [-14.5, -12.5, 10.5, 9.5, 1.35], // NW Bosque hill
    [14.5, -14.2, 9.2, 8.2, 1.85], // NE Eólicas hill
    [4.6, -11.2, 7.6, 6.4, 0.72], // N-NE Capilla knoll
    [-12.4, -2.0, 6.2, 5.6, 0.24], // Casa de Mito subtle rise
  ];
  for (const [cx, cz, rx, rz, addH] of hills) {
    const d = Math.hypot((x - cx) / rx, (z - cz) / rz);
    if (d < 1.0) {
      const w = smoothstepRange(1.0, 0.0, d);
      y += addH * w * w;
    }
  }

  // Carved concave riverbed for Río Brisa (outside the bridge deck)
  const riverZ = getRioBrisaCenterZ(x);
  const riverDist = Math.abs(z - riverZ);
  if (riverDist < 2.6 && x > -18 && x < 20) {
    const carve = smoothstepRange(2.6, 0.65, riverDist);
    y -= carve * 0.72;
  }

  // Gentle Low Poly micro-undulation outside flat plaza & paths
  if (Math.hypot(x, z) > 5.5 && riverDist > 2.6) {
    y += Math.sin(x * 0.34) * Math.cos(z * 0.31) * 0.08;
  }

  return Number(y.toFixed(3));
}

/**
 * Expanded Low Poly Aldea Brisa floating island (radius ~25.5 m) with a continuous
 * triangulated vertex-colored surface (zero Z-fighting, zero cylinder hills),
 * carved Río Brisa riverbed + waterfall, and faceted cliff strata.
 */
export function buildAldeaBrisaTerrain(
  theme: DioramaPaletteTheme
): AldeaBrisaTerrainHandle {
  const group = new THREE.Group();
  group.name = 'AldeaBrisaExpandedTerrain';

  const mainTopY = 0.34;
  const strataMaterials = theme.strataColors.map(
    (hex) =>
      new THREE.MeshStandardMaterial({
        color: hex,
        roughness: 0.92,
        metalness: 0.03,
        flatShading: true,
      })
  );

  // Faceted inverted cliff strata under the island (top layer openEnded & craggy below the 0.42m grass lip)
  const strataLayers: readonly [number, number, number, number, number, boolean][] = [
    [25.15, 22.8, 2.35, -1.12, 0, true],
    [22.8, 18.0, 3.9, -4.15, 1, false],
    [18.0, 10.8, 5.2, -8.65, 2, false],
    [10.8, 2.4, 6.2, -14.3, 3, false],
  ];
  strataLayers.forEach(([rTop, rBot, h, yCenter, matIdx, openEnded]) => {
    const geo = new THREE.CylinderGeometry(rTop, rBot, h, 36, 2, openEnded);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const angle = Math.atan2(vz, vx);
      const baseWave = 1 + Math.sin(angle * 5) * 0.028 + Math.cos(angle * 3) * 0.02;
      const crag =
        1 +
        Math.sin(angle * 11 + matIdx * 1.7 + vy * 0.55) * 0.024 +
        Math.cos(angle * 7 - vy * 0.4) * 0.018;
      pos.setXYZ(i, vx * baseWave * crag, vy, vz * baseWave * crag);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, strataMaterials[matIdx % strataMaterials.length]);
    mesh.position.y = yCenter;
    mesh.receiveShadow = true;
    group.add(mesh);
  });

  // Continuous triangulated island surface with Low Poly vertex colors (grass, paths, riverbanks)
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
    color: theme.sandPath,
    roughness: 0.91,
    metalness: 0.02,
    flatShading: true,
  });

  const rings = 20;
  const segs = 36;
  const maxR = 25.4;
  const positions: number[] = [];
  const indices: number[] = [];

  const cGrassA = new THREE.Color('#74b947');
  const cGrassB = new THREE.Color('#8bc954');
  const cGrassC = new THREE.Color('#69ad42');
  const cGrassHill = new THREE.Color('#549439');
  const cPathA = new THREE.Color('#e3c894');
  const cPathB = new THREE.Color('#d9bc86');
  const cBank = new THREE.Color('#9e8968');
  const cRiverbed = new THREE.Color('#5a7a78');
  const tmpCol = new THREE.Color();

  const sampleTerrainY = (x: number, z: number): number => {
    // Raw ground height without the bridge deck override so the riverbed stays carved under the bridge
    let y = mainTopY;
    const hills: readonly [number, number, number, number, number][] = [
      [-14.5, -12.5, 10.5, 9.5, 1.35],
      [14.5, -14.2, 9.2, 8.2, 1.85],
      [4.6, -11.2, 7.6, 6.4, 0.72],
      [-12.4, -2.0, 6.2, 5.6, 0.24],
    ];
    for (const [cx, cz, rx, rz, addH] of hills) {
      const d = Math.hypot((x - cx) / rx, (z - cz) / rz);
      if (d < 1.0) {
        const w = smoothstepRange(1.0, 0.0, d);
        y += addH * w * w;
      }
    }
    const riverDist = Math.abs(z - getRioBrisaCenterZ(x));
    if (riverDist < 2.6 && x > -18 && x < 20) {
      y -= smoothstepRange(2.6, 0.65, riverDist) * 0.72;
    }
    if (Math.hypot(x, z) > 5.5 && riverDist > 2.6) {
      y += Math.sin(x * 0.34) * Math.cos(z * 0.31) * 0.08;
    }
    return y;
  };

  // Center vertex (index 0)
  positions.push(0, sampleTerrainY(0, 0), 0);
  for (let r = 1; r <= rings; r += 1) {
    const radius = (r / rings) * maxR;
    for (let s = 0; s < segs; s += 1) {
      const angle = (s / segs) * Math.PI * 2;
      const edgeWave =
        r === rings ? 1 + Math.sin(angle * 5) * 0.028 + Math.cos(angle * 3) * 0.02 : 1;
      const x = Math.cos(angle) * radius * edgeWave;
      const z = Math.sin(angle) * radius * edgeWave;
      positions.push(x, sampleTerrainY(x, z), z);
    }
  }

  // Center fan triangles
  for (let s = 0; s < segs; s += 1) {
    const next = (s + 1) % segs;
    indices.push(0, 1 + next, 1 + s);
  }
  // Concentric rings
  for (let r = 1; r < rings; r += 1) {
    const ringStart = 1 + (r - 1) * segs;
    const nextRingStart = 1 + r * segs;
    for (let s = 0; s < segs; s += 1) {
      const next = (s + 1) % segs;
      const a = ringStart + s;
      const b = ringStart + next;
      const c = nextRingStart + s;
      const d = nextRingStart + next;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  // Thick overhanging Low Poly grass turf lip (0.42 m vertical skirt around the outer island rim — 0 extra DC)
  const outerRingStart = 1 + (rings - 1) * segs;
  const skirtRingStart = positions.length / 3;
  for (let s = 0; s < segs; s += 1) {
    const oIdx = (outerRingStart + s) * 3;
    const ox = positions[oIdx];
    const oy = positions[oIdx + 1];
    const oz = positions[oIdx + 2];
    const drop = 0.42 + (s % 2 === 0 ? 0.1 : -0.06);
    positions.push(ox * 0.992, oy - drop, oz * 0.992);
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

  const terrainGeo = new THREE.BufferGeometry();
  terrainGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  terrainGeo.setIndex(indices);
  const nonIndexedTerrain = terrainGeo.toNonIndexed();
  terrainGeo.dispose();

  // Assign crisp PER-FACE flat Low Poly colors (all 3 vertices of each triangle share 1 exact color)
  const posAttr = nonIndexedTerrain.getAttribute('position');
  const faceColors = new Float32Array(posAttr.count * 3);
  for (let i = 0; i < posAttr.count; i += 3) {
    const cx = (posAttr.getX(i) + posAttr.getX(i + 1) + posAttr.getX(i + 2)) / 3;
    const cy = (posAttr.getY(i) + posAttr.getY(i + 1) + posAttr.getY(i + 2)) / 3;
    const cz = (posAttr.getZ(i) + posAttr.getZ(i + 1) + posAttr.getZ(i + 2)) / 3;

    const hash = Math.abs(Math.sin(cx * 12.9898 + cz * 78.233) * 43758.5453) % 1;
    const riverDist = Math.abs(cz - getRioBrisaCenterZ(cx));

    if (riverDist < 1.35 && cx > -18 && cx < 20) {
      tmpCol.copy(cRiverbed);
    } else if (riverDist < 2.25 && cx > -18 && cx < 20) {
      tmpCol.copy(cBank);
    } else if (isOnAldeaPath(cx, cz)) {
      tmpCol.copy(hash > 0.5 ? cPathA : cPathB);
    } else {
      const hillFactor = smoothstepRange(0.55, 1.65, cy);
      if (hash < 0.34) tmpCol.copy(cGrassA);
      else if (hash < 0.68) tmpCol.copy(cGrassB);
      else tmpCol.copy(cGrassC);
      if (hillFactor > 0.05) {
        tmpCol.lerp(cGrassHill, hillFactor * 0.58);
      }
    }

    for (let k = 0; k < 3; k += 1) {
      const idx = (i + k) * 3;
      faceColors[idx] = tmpCol.r;
      faceColors[idx + 1] = tmpCol.g;
      faceColors[idx + 2] = tmpCol.b;
    }
  }
  nonIndexedTerrain.setAttribute('color', new THREE.BufferAttribute(faceColors, 3));
  nonIndexedTerrain.computeVertexNormals();

  const terrainMesh = new THREE.Mesh(nonIndexedTerrain, grassPrimaryMat);
  terrainMesh.name = 'AldeaBrisaTriangulatedGround';
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Río Brisa: single continuous faceted water ribbon curving cleanly into the SW waterfall
  const waterMat = new THREE.MeshStandardMaterial({
    color: theme.waterColor,
    roughness: 0.75,
    metalness: 0.08,
    flatShading: true,
    side: THREE.DoubleSide,
  });
  const foamMat = new THREE.MeshStandardMaterial({
    color: '#e8f7fc',
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
  });

  // Build continuous spine points from SE (+16.8) -> SW cliff lip (-14.8) -> vertical waterfall down
  const ribbonPoints: [number, number, number][] = [];
  const riverSegs = 16;
  for (let i = 0; i <= riverSegs; i += 1) {
    const t = i / riverSegs;
    const rx = 16.8 - t * 31.6; // +16.8 down to -14.8
    const rz = getRioBrisaCenterZ(rx);
    ribbonPoints.push([rx, mainTopY - 0.16, rz]);
  }
  // Smooth waterfall lip curving over the SW cliff edge (-14.8, +18.35)
  const lipZ = getRioBrisaCenterZ(-14.8);
  ribbonPoints.push([-15.35, mainTopY - 0.45, lipZ + 0.16]);
  ribbonPoints.push([-15.55, mainTopY - 1.4, lipZ + 0.24]);
  ribbonPoints.push([-15.65, mainTopY - 8.8, lipZ + 0.28]);

  const halfW = 1.45;
  // Perpendicular to river flow (-1, 0.24) in XZ is (0.233, 0.972)
  const perpX = 0.233 * halfW;
  const perpZ = 0.972 * halfW;

  const rPos: number[] = [];
  const rIdx: number[] = [];
  for (let i = 0; i < ribbonPoints.length; i += 1) {
    const [px, py, pz] = ribbonPoints[i];
    rPos.push(px - perpX, py, pz - perpZ);
    rPos.push(px + perpX, py, pz + perpZ);
    if (i > 0) {
      const a = (i - 1) * 2;
      const b = a + 1;
      const c = i * 2;
      const d = c + 1;
      rIdx.push(a, c, b);
      rIdx.push(b, c, d);
    }
  }
  const riverRibbonGeo = new THREE.BufferGeometry();
  riverRibbonGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
  riverRibbonGeo.setIndex(rIdx);
  const nonIdxRiver = riverRibbonGeo.toNonIndexed();
  riverRibbonGeo.dispose();
  nonIdxRiver.computeVertexNormals();

  const riverMesh = new THREE.Mesh(nonIdxRiver, waterMat);
  riverMesh.name = 'RioBrisaWaterRibbon';
  riverMesh.receiveShadow = true;
  group.add(riverMesh);

  // Subtle white rapids foam bars nestled flush on the water surface
  const foamGeos: THREE.BufferGeometry[] = [];
  for (let i = 1; i < riverSegs; i += 2) {
    const [fx, fy, fz] = ribbonPoints[i];
    const foam = new THREE.BoxGeometry(0.95, 0.04, 0.26);
    foam.rotateY(0.24);
    foam.translate(fx, fy + 0.03, fz + (i % 4 === 1 ? 0.35 : -0.35));
    foamGeos.push(foam);
  }
  const foamMesh = new THREE.Mesh(mergeStaticGeometries(foamGeos), foamMat);
  group.add(foamMesh);

  // Waterfall mist instanced puffs (1 draw call)
  const mistCount = 6;
  const mistMesh = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.48, 0),
    foamMat,
    mistCount
  );
  mistMesh.name = 'RioBrisaWaterfallMist';
  const updateWaterfallMist = (elapsed: number) => {
    for (let i = 0; i < mistCount; i += 1) {
      const phase = (elapsed * 0.55 + i / mistCount) % 1;
      _instDummy.position.set(
        -14.9 + Math.sin(elapsed + i * 1.4) * 0.45,
        mainTopY - 0.6 - phase * 7.8,
        18.7 + Math.cos(elapsed * 0.8 + i) * 0.35
      );
      const s = 0.65 + phase * 0.9;
      _instDummy.scale.set(s, s * 0.72, s);
      _instDummy.rotation.set(0, elapsed * 0.4 + i, 0);
      _instDummy.updateMatrix();
      mistMesh.setMatrixAt(i, _instDummy.matrix);
    }
    mistMesh.instanceMatrix.needsUpdate = true;
  };
  updateWaterfallMist(0);
  group.add(mistMesh);

  return {
    group,
    mainTopY,
    grassPrimaryMat,
    grassSecondaryMat,
    sandPathMat,
    waterMat,
    strataMaterials,
    updateWaterfallMist,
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
}

/**
 * Distant Costa Rican scenic backdrop behind Aldea Brisa (North / -Z):
 * Lake Arenal-inspired valley lake, layered green/blue mountain ridges,
 * and a prominent symmetrical Volcán Arenal cone with subtle volcanic steam.
 */
export function buildScenicArenalHorizon(
  theme: DioramaPaletteTheme
): ScenicArenalHorizonHandle {
  const group = new THREE.Group();
  group.name = 'ScenicArenalHorizon';

  const lakeMat = new THREE.MeshStandardMaterial({
    color: theme.waterColor,
    roughness: 0.78,
    metalness: 0.08,
    flatShading: true,
  });
  const foothillMat = new THREE.MeshStandardMaterial({
    color: theme.grassSecondary,
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });
  const mountainMat = new THREE.MeshStandardMaterial({
    color: '#4c8194',
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });
  const volcanoMat = new THREE.MeshStandardMaterial({
    color: '#456a7a',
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

  // 1. Valley Lake (Lago Arenal) nestled behind the village
  const lakeGeo = new THREE.CylinderGeometry(28, 28, 0.6, 14);
  lakeGeo.scale(1.45, 1, 0.58);
  lakeGeo.translate(-6, -4.6, -68);
  group.add(new THREE.Mesh(lakeGeo, lakeMat));

  // 2. Green rolling foothills framing the lake
  const foothillSpecs: readonly [number, number, number, number][] = [
    [-46, -58, 22, 11],
    [-22, -62, 18, 9],
    [16, -64, 21, 10],
    [42, -56, 24, 12],
    [62, -46, 20, 10],
    [-62, -42, 20, 10],
  ];
  const foothillGeos = foothillSpecs.map(([x, z, r, h]) => {
    const g = new THREE.ConeGeometry(r, h, 7);
    g.translate(x, -4.5 + h * 0.5, z);
    return g;
  });
  group.add(new THREE.Mesh(mergeStaticGeometries(foothillGeos), foothillMat));

  // 3. Distant blue-green mountain range flanking the volcano
  const mountainSpecs: readonly [number, number, number, number][] = [
    [-58, -96, 30, 24],
    [-34, -104, 28, 27],
    [28, -106, 30, 26],
    [56, -98, 28, 22],
    [-82, -82, 26, 19],
    [80, -80, 26, 20],
  ];
  const mountainGeos = mountainSpecs.map(([x, z, r, h]) => {
    const g = new THREE.ConeGeometry(r, h, 6);
    g.translate(x, -5.0 + h * 0.5, z);
    return g;
  });
  group.add(new THREE.Mesh(mergeStaticGeometries(mountainGeos), mountainMat));

  // 4. Volcán Arenal (iconic symmetrical truncated volcanic cone at center-north)
  const volcanoGeos: THREE.BufferGeometry[] = [];
  const mainCone = new THREE.CylinderGeometry(3.2, 29.0, 35.0, 9, 1);
  mainCone.translate(-4, -5.0 + 17.5, -108);
  volcanoGeos.push(mainCone);
  // Secondary shoulder ridge
  const shoulder = new THREE.ConeGeometry(16.5, 19.0, 7);
  shoulder.translate(14, -5.0 + 9.5, -102);
  volcanoGeos.push(shoulder);
  group.add(new THREE.Mesh(mergeStaticGeometries(volcanoGeos), volcanoMat));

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
  group.add(new THREE.Mesh(mergeStaticGeometries(steamGeos), steamMat));

  return {
    group,
    applyPalette(nextTheme: DioramaPaletteTheme) {
      lakeMat.color.set(nextTheme.waterColor);
      foothillMat.color.set(nextTheme.grassSecondary);
      steamMat.color.set(nextTheme.skyBottom);
    },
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
}

/**
 * Appends a detailed Costa Rican Low Poly village house (stone plinth, cream stucco walls,
 * true pitched gable terracotta roof with overhanging eaves & ridge beam, recessed dark-blue
 * windows with timber sills & shutters, covered front porch with columns & steps, chimney,
 * and optional Casa de Mito signature curved hammock + lush climbing bougainvillea) into
 * shared material buckets (0 extra draw calls per house!).
 */
export function appendCostaRicanHouse(
  buckets: VillageArchitectureBuckets,
  spec: CostaRicanHouseSpec
): void {
  const w = spec.width ?? 3.6;
  const d = spec.depth ?? 3.0;
  const h = spec.wallHeight ?? 2.25;
  const porchDepth = spec.isMitoHouse ? 1.45 : 1.05;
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

  // 1. Stone foundation plinth + porch floor + front entry steps
  push(buckets.stone, new THREE.BoxGeometry(w + 0.24, 0.42, d + 0.24), 0, 0.14, 0);
  push(
    buckets.stone,
    new THREE.BoxGeometry(w + 0.18, 0.28, porchDepth),
    0,
    0.1,
    d * 0.5 + porchDepth * 0.5
  );
  push(
    buckets.stone,
    new THREE.BoxGeometry(1.35, 0.16, 0.48),
    0,
    0.04,
    d * 0.5 + porchDepth + 0.22
  );

  // 2. Main cream stucco walls + gable end triangles
  push(buckets.wall, new THREE.BoxGeometry(w, h, d), 0, 0.34 + h * 0.5, 0);
  const roofH = 1.25;
  // Gable wall infill triangles (front/back or left/right — ridge runs along X!)
  const wallGable = createGablePrismGeometry(d, roofH - 0.08, w - 0.04);
  push(buckets.wall, wallGable, 0, 0.34 + h, 0, 0, Math.PI * 0.5);

  // 3. True pitched terracotta gable roof (two overhanging slopes + ridge beam + porch awning)
  const slopeLen = Math.hypot(d * 0.5 + 0.48, roofH + 0.16);
  const slopeAngle = Math.atan2(roofH, d * 0.5);
  const roofWidth = w + 0.72;
  const roofMidY = 0.34 + h + roofH * 0.5 - 0.02;

  // Back slope
  push(
    buckets.roof,
    new THREE.BoxGeometry(roofWidth, 0.16, slopeLen),
    0,
    roofMidY,
    -(d * 0.25 + 0.12),
    -slopeAngle
  );
  // Front slope (extends over the porch!)
  const frontSlopeLen = slopeLen + porchDepth * 0.92;
  push(
    buckets.roof,
    new THREE.BoxGeometry(roofWidth, 0.16, frontSlopeLen),
    0,
    roofMidY - porchDepth * 0.16,
    d * 0.25 + porchDepth * 0.38,
    slopeAngle * 0.88
  );
  // Terracotta ridge cap beam + subtle roof tile ribs on both slopes
  push(
    buckets.roof,
    new THREE.BoxGeometry(roofWidth + 0.08, 0.18, 0.24),
    0,
    0.34 + h + roofH + 0.04,
    0
  );
  const ribCount = 5;
  for (let i = 0; i < ribCount; i += 1) {
    const rx = -roofWidth * 0.42 + (i / (ribCount - 1)) * roofWidth * 0.84;
    push(
      buckets.roof,
      new THREE.BoxGeometry(0.09, 0.08, slopeLen - 0.1),
      rx,
      roofMidY + 0.08,
      -(d * 0.25 + 0.12),
      -slopeAngle
    );
    push(
      buckets.roof,
      new THREE.BoxGeometry(0.09, 0.08, frontSlopeLen - 0.1),
      rx,
      roofMidY - porchDepth * 0.16 + 0.08,
      d * 0.25 + porchDepth * 0.38,
      slopeAngle * 0.88
    );
  }

  // Corner timber pilasters framing the cream stucco walls
  for (const [cx, cz] of [
    [-w * 0.5, -d * 0.5],
    [w * 0.5, -d * 0.5],
    [-w * 0.5, d * 0.5],
    [w * 0.5, d * 0.5],
  ]) {
    push(buckets.timber, new THREE.BoxGeometry(0.14, h, 0.14), cx, 0.34 + h * 0.5, cz);
  }

  // Chimney on the back-right roof slope
  push(
    buckets.stone,
    new THREE.BoxGeometry(0.46, 1.15, 0.46),
    w * 0.3,
    0.34 + h + roofH * 0.65,
    -d * 0.22
  );
  push(
    buckets.roof,
    new THREE.BoxGeometry(0.58, 0.12, 0.58),
    w * 0.3,
    0.34 + h + roofH * 0.65 + 0.6,
    -d * 0.22
  );

  // 4. Covered front porch timber posts + top fascia beam (tucked cleanly UNDER the roof eave!)
  const postZ = d * 0.5 + porchDepth - 0.16;
  const postH = h - 0.56;
  const postXs = [-w * 0.46, -0.78, 0.78, w * 0.46];
  for (const px of postXs) {
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.14, postH, 0.14),
      px,
      0.24 + postH * 0.5,
      postZ
    );
  }
  push(
    buckets.timber,
    new THREE.BoxGeometry(w - 0.08, 0.12, 0.14),
    0,
    0.24 + postH,
    postZ
  );

  // 5. Framed front wooden door with lintel & porch lantern + shuttered windows with flower boxes
  push(
    buckets.timber,
    new THREE.BoxGeometry(1.06, 1.72, 0.1),
    0,
    0.34 + 0.86,
    d * 0.5 + 0.01
  );
  push(
    buckets.timber,
    new THREE.BoxGeometry(0.88, 1.58, 0.14),
    0,
    0.34 + 0.8,
    d * 0.5 + 0.03
  );
  push(
    buckets.timber,
    new THREE.BoxGeometry(1.22, 0.12, 0.2),
    0,
    0.34 + 1.74,
    d * 0.5 + 0.06
  );
  push(
    buckets.gold,
    new THREE.BoxGeometry(0.08, 0.1, 0.1),
    0.3,
    0.34 + 0.84,
    d * 0.5 + 0.1
  );
  push(
    buckets.gold,
    new THREE.BoxGeometry(0.16, 0.24, 0.16),
    0.66,
    0.34 + 1.48,
    d * 0.5 + 0.14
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
      new THREE.BoxGeometry(0.76, 0.76, 0.12),
      lx,
      ly,
      lz,
      0,
      rotYLocal
    );
    push(buckets.window, new THREE.BoxGeometry(0.6, 0.6, 0.15), lx, ly, lz, 0, rotYLocal);
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.62, 0.06, 0.17),
      lx,
      ly,
      lz,
      0,
      rotYLocal
    );
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.06, 0.62, 0.17),
      lx,
      ly,
      lz,
      0,
      rotYLocal
    );
    push(
      buckets.timber,
      new THREE.BoxGeometry(0.92, 0.1, 0.22),
      lx,
      ly - 0.4,
      lz,
      0,
      rotYLocal
    );
    const cosW = Math.cos(rotYLocal);
    const sinW = Math.sin(rotYLocal);
    for (const side of [-0.5, 0.5]) {
      push(
        buckets.timber,
        new THREE.BoxGeometry(0.22, 0.74, 0.08),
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
        new THREE.BoxGeometry(0.78, 0.18, 0.22),
        lx,
        ly - 0.52,
        lz + 0.1,
        0,
        rotYLocal
      );
      push(
        buckets.foliage,
        new THREE.DodecahedronGeometry(0.14, 0),
        lx - 0.16,
        ly - 0.38,
        lz + 0.12
      );
      push(
        buckets.pink,
        new THREE.OctahedronGeometry(0.12, 0),
        lx + 0.04,
        ly - 0.36,
        lz + 0.14
      );
      push(
        buckets.yellow,
        new THREE.OctahedronGeometry(0.11, 0),
        lx + 0.22,
        ly - 0.38,
        lz + 0.12
      );
    }
  };
  // Front flanking windows with flower boxes
  addWindow(-w * 0.31, 0.34 + 1.18, d * 0.5 + 0.02, 0, true);
  addWindow(w * 0.31, 0.34 + 1.18, d * 0.5 + 0.02, 0, true);
  // Side windows
  addWindow(-w * 0.5 - 0.02, 0.34 + 1.18, 0, Math.PI * 0.5, false);
  addWindow(w * 0.5 + 0.02, 0.34 + 1.18, 0, Math.PI * 0.5, false);

  // 6. Casa de Mito signature details: curved catenary hammock + lush climbing bougainvillea + potted plant
  if (spec.isMitoHouse) {
    // 5-segment catenary hammock slung between right-front posts (0.78 -> w*0.46)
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
        1.18 - sag,
        postZ - 0.12,
        0,
        0,
        (t - 0.5) * 0.75
      );
    }
    // Lush pink bougainvillea climbing the left porch column & roof eave
    const vineClusters: readonly [number, number, number, number][] = [
      [-w * 0.46, 1.55, postZ + 0.08, 0.34],
      [-w * 0.42, 2.05, postZ + 0.1, 0.42],
      [-w * 0.28, 2.38, postZ + 0.06, 0.36],
      [-w * 0.48, 1.15, postZ + 0.05, 0.26],
    ];
    for (const [vx, vy, vz, vr] of vineClusters) {
      push(buckets.pink, new THREE.IcosahedronGeometry(vr, 0), vx, vy, vz);
    }
    // Terracotta pot with green plant on the porch
    push(
      buckets.roof,
      new THREE.CylinderGeometry(0.18, 0.13, 0.28, 6),
      -w * 0.46,
      0.38,
      postZ + 0.34
    );
    push(
      buckets.foliage,
      new THREE.IcosahedronGeometry(0.24, 0),
      -w * 0.46,
      0.64,
      postZ + 0.34
    );
  }
}

/**
 * Appends the white Aldea Brisa Chapel (Capilla) with real pitched gable nave,
 * front pediment, open 4-pillar belfry, hanging golden bell, wooden cross,
 * arched entry door, and 3-step stone stairs into shared material buckets.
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
    rotY = 0
  ) => {
    if (rotX !== 0) geo.rotateX(rotX);
    if (rotY !== 0) geo.rotateY(rotY);
    geo.translate(x + lx, y + ly, z + lz);
    bucket.push(geo);
  };

  // Stone plinth + 3-step front stairs
  push(buckets.stone, new THREE.BoxGeometry(4.1, 0.42, 5.0), 0, 0.16, 0);
  push(buckets.stone, new THREE.BoxGeometry(1.9, 0.24, 0.48), 0, 0.18, 2.66);
  push(buckets.stone, new THREE.BoxGeometry(2.1, 0.14, 0.44), 0, 0.07, 3.04);

  // Main white nave walls + front/back triangular gable pediments
  push(buckets.wall, new THREE.BoxGeometry(3.8, 2.6, 4.6), 0, 0.36 + 1.3, 0);
  const naveGable = createGablePrismGeometry(3.8, 1.45, 4.56);
  push(buckets.wall, naveGable, 0, 0.36 + 2.6, 0);

  // True pitched terracotta gable roof slopes (left & right) + ridge cap
  const slopeAngle = Math.atan2(1.45, 1.9);
  const slopeLen = Math.hypot(2.25, 1.55);
  push(
    buckets.roof,
    new THREE.BoxGeometry(slopeLen, 0.16, 5.15),
    -1.08,
    0.36 + 3.25,
    0,
    0,
    0
  );
  // Rotate left/right slopes around Z
  buckets.roof.pop();
  const leftSlope = new THREE.BoxGeometry(slopeLen, 0.16, 5.15);
  leftSlope.rotateZ(slopeAngle);
  leftSlope.translate(x - 1.06, y + 0.36 + 3.24, z);
  buckets.roof.push(leftSlope);

  const rightSlope = new THREE.BoxGeometry(slopeLen, 0.16, 5.15);
  rightSlope.rotateZ(-slopeAngle);
  rightSlope.translate(x + 1.06, y + 0.36 + 3.24, z);
  buckets.roof.push(rightSlope);

  push(buckets.roof, new THREE.BoxGeometry(0.24, 0.18, 5.2), 0, 0.36 + 4.06, 0);

  // Open 4-pillar bell tower belfry above the front pediment
  const towerZ = 1.65;
  const towerBaseY = 0.36 + 3.55;
  push(buckets.wall, new THREE.BoxGeometry(1.5, 0.35, 1.4), 0, towerBaseY, towerZ);
  for (const [px, pz] of [
    [-0.56, -0.52],
    [0.56, -0.52],
    [-0.56, 0.52],
    [0.56, 0.52],
  ]) {
    push(
      buckets.wall,
      new THREE.BoxGeometry(0.24, 1.15, 0.24),
      px,
      towerBaseY + 0.72,
      towerZ + pz
    );
  }
  push(
    buckets.roof,
    new THREE.ConeGeometry(1.22, 0.92, 4),
    0,
    towerBaseY + 1.72,
    towerZ,
    0,
    Math.PI * 0.25
  );

  // Visible hanging golden bell + wooden cross
  push(buckets.gold, new THREE.ConeGeometry(0.26, 0.42, 6), 0, towerBaseY + 0.72, towerZ);
  push(
    buckets.timber,
    new THREE.BoxGeometry(0.12, 0.95, 0.12),
    0,
    towerBaseY + 2.55,
    towerZ
  );
  push(
    buckets.timber,
    new THREE.BoxGeometry(0.58, 0.12, 0.12),
    0,
    towerBaseY + 2.74,
    towerZ
  );

  // Recessed arched front wooden door + side windows
  push(buckets.timber, new THREE.BoxGeometry(1.12, 1.72, 0.14), 0, 0.36 + 0.86, 2.32);
  push(
    buckets.window,
    new THREE.BoxGeometry(0.55, 0.95, 0.12),
    -1.92,
    0.36 + 1.45,
    -0.6,
    0,
    Math.PI * 0.5
  );
  push(
    buckets.window,
    new THREE.BoxGeometry(0.55, 0.95, 0.12),
    -1.92,
    0.36 + 1.45,
    0.7,
    0,
    Math.PI * 0.5
  );
  push(
    buckets.window,
    new THREE.BoxGeometry(0.55, 0.95, 0.12),
    1.92,
    0.36 + 1.45,
    -0.6,
    0,
    Math.PI * 0.5
  );
  push(
    buckets.window,
    new THREE.BoxGeometry(0.55, 0.95, 0.12),
    1.92,
    0.36 + 1.45,
    0.7,
    0,
    Math.PI * 0.5
  );
}

/**
 * Appends a curved Low Poly tropical palm tree (segmented trunk + 6 arched frond blades)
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
  const segCount = 5;
  const segH = 0.72 * scale;
  for (let i = 0; i < segCount; i += 1) {
    const lean = i * 0.09;
    const rBot = (0.2 - i * 0.022) * scale;
    const rTop = (0.17 - i * 0.022) * scale;
    const g = new THREE.CylinderGeometry(rTop, rBot, segH + 0.06, 6);
    g.rotateZ(-lean);
    if (leanYaw !== 0) g.rotateY(leanYaw);
    const wx = x + curX * cosY + curZ * sinY;
    const wz = z - curX * sinY + curZ * cosY;
    g.translate(wx, y + curY + segH * 0.5, wz);
    timberBucket.push(g);
    curX += Math.sin(lean) * segH;
    curY += Math.cos(lean) * segH;
  }

  const crownX = x + curX * cosY + curZ * sinY;
  const crownY = y + curY;
  const crownZ = z - curX * sinY + curZ * cosY;

  for (let f = 0; f < 6; f += 1) {
    const angle = (f / 6) * Math.PI * 2 + leanYaw;
    const frond = new THREE.ConeGeometry(0.32 * scale, 1.85 * scale, 4);
    frond.scale(1.0, 1.0, 0.25);
    frond.rotateX(Math.PI * 0.62);
    frond.translate(0, -0.18 * scale, 0.85 * scale);
    frond.rotateY(angle);
    frond.translate(crownX, crownY, crownZ);
    foliageBucket.push(frond);
  }
}
