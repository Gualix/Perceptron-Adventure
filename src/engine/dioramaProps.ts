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
