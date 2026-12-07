import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { DioramaPalette } from '../core/settings';
import {
  computeFrameTimeStats,
  QUALITY_PRESETS,
  type FrameTimeStats,
  type RenderQualityPreset,
  type SceneTelemetrySnapshot,
} from '../core/engineBenchmark';
import { resolveLodTier, type AssetSourceMode } from '../core/assetRegistry';
import { sharedAssetManager } from './assetManager';
import {
  buildCompositeCottageLod,
  buildCompositeWindmillLod,
  buildProceduralRootBeacon,
  buildTerracedIsland,
  createSkyDome,
  DIORAMA_PALETTE_THEMES,
} from './dioramaProps';
import { createManagedWebGLContext, disposeObject3DTree } from './webglRuntime';

export interface ThreeDioramaOptions {
  readonly canvas: HTMLCanvasElement;
  readonly initialQuality: RenderQualityPreset;
  readonly initialPalette: DioramaPalette;
  readonly reducedMotion: boolean;
  readonly onTelemetry: (snapshot: SceneTelemetrySnapshot) => void;
  readonly onContextLostChange: (lost: boolean) => void;
}

export interface ThreeDioramaController {
  setQuality(quality: RenderQualityPreset): void;
  setPalette(palette: DioramaPalette): void;
  setReducedMotion(reducedMotion: boolean): void;
  resetCamera(): void;
  startBenchmarkSweep(): void;
  getTelemetry(): SceneTelemetrySnapshot;
  dispose(): void;
}

// Reusable scratch helpers (zero per-frame GC allocation)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _cameraTargetPos = new THREE.Vector3();
const _originTarget = new THREE.Vector3(0, 1.5, 0);

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function getJsHeapUsedMb(): number | null {
  const perf = performance as Performance & {
    memory?: { readonly usedJSHeapSize: number };
  };
  if (!perf.memory || typeof perf.memory.usedJSHeapSize !== 'number') {
    return null;
  }
  return Number((perf.memory.usedJSHeapSize / (1024 * 1024)).toFixed(1));
}

export function createThreeDiorama(options: ThreeDioramaOptions): ThreeDioramaController {
  const { canvas } = options;
  const scopeId = `diorama-${Date.now()}`;
  const managed = createManagedWebGLContext(canvas, { alpha: false });
  const { renderer, isSoftwareWebGL, rendererLabel, webglVersion } = managed;

  let currentQuality: RenderQualityPreset = options.initialQuality;
  let currentPalette: DioramaPalette = options.initialPalette;
  let currentReducedMotion = options.reducedMotion;
  let disposed = false;

  const scene = new THREE.Scene();
  scene.environment = managed.environmentTexture;
  scene.environmentIntensity = 0.36;

  let activeTheme = DIORAMA_PALETTE_THEMES[currentPalette];
  scene.fog = new THREE.FogExp2(activeTheme.fogColor, 0.0046);

  const width = Math.max(canvas.clientWidth || window.innerWidth, 320);
  const height = Math.max(canvas.clientHeight || window.innerHeight, 240);
  renderer.setSize(width, height, false);

  const camera = new THREE.PerspectiveCamera(42, width / height, 0.25, 280);
  const defaultCameraPos = new THREE.Vector3(20.5, 13.2, 21.5);
  camera.position.copy(defaultCameraPos);

  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(_originTarget);
  controls.enableDamping = !isSoftwareWebGL;
  controls.dampingFactor = 0.07;
  controls.minDistance = 12;
  controls.maxDistance = 58;
  controls.maxPolarAngle = Math.PI * 0.47;
  controls.minPolarAngle = 0.22;
  controls.update();

  // Sky gradient dome + 3-point lighting rig (1 shadow caster only)
  const skyDome = createSkyDome(activeTheme);
  scene.add(skyDome.mesh);

  const sunLight = new THREE.DirectionalLight(
    activeTheme.sunColor,
    activeTheme.sunIntensity
  );
  sunLight.position.set(18, 28, 16);
  sunLight.castShadow = !isSoftwareWebGL && QUALITY_PRESETS[currentQuality].enableShadows;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.left = -24;
  sunLight.shadow.camera.right = 24;
  sunLight.shadow.camera.top = 24;
  sunLight.shadow.camera.bottom = -24;
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 75;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.02;
  scene.add(sunLight);

  const hemiLight = new THREE.HemisphereLight(
    activeTheme.hemiSky,
    activeTheme.hemiGround,
    activeTheme.hemiIntensity
  );
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(activeTheme.rimColor, 0.55);
  rimLight.position.set(-20, 12, -18);
  scene.add(rimLight);

  // Terraced island base + procedural waterfall resolved via centralized AssetManager
  const island = buildTerracedIsland(activeTheme);
  const islandResolved = sharedAssetManager.resolveSlot(
    'diorama.island',
    () => island.group,
    { scopeId }
  );
  scene.add(islandResolved.object);

  // Hero structures with THREE.LOD tracked through ProceduralAssetManager
  const lodObjects: THREE.LOD[] = [];
  const allSmokePuffs: THREE.Mesh[] = [];
  const cottageRoofMats: THREE.MeshStandardMaterial[] = [];

  const initialPreset = QUALITY_PRESETS[currentQuality];
  const windmill = buildCompositeWindmillLod(
    initialPreset.lodMediumDistance,
    initialPreset.lodLowDistance
  );
  const windmillResolved = sharedAssetManager.resolveSlot(
    'diorama.windmill',
    () => windmill.lod,
    { scopeId }
  );
  windmillResolved.object.position.set(-7.4, 1.32, -5.2);
  windmillResolved.object.rotation.y = 0.45;
  scene.add(windmillResolved.object);
  lodObjects.push(windmill.lod);

  const cottageSpecs = [
    {
      x: -5.6,
      y: 0.52,
      z: 4.7,
      rotY: 0.62,
      roofHex: activeTheme.roofPrimary,
      wallHex: '#f6edda',
      shutterHex: '#2f8f54',
      scale: 1.05,
    },
    {
      x: 6.4,
      y: 0.48,
      z: -3.2,
      rotY: -0.78,
      roofHex: activeTheme.roofSecondary,
      wallHex: '#f1e6cf',
      shutterHex: '#3c7a96',
      scale: 0.94,
    },
    {
      x: 1.8,
      y: 0.44,
      z: -6.8,
      rotY: -0.18,
      roofHex: activeTheme.roofPrimary,
      wallHex: '#f5ead6',
      shutterHex: '#4f8c46',
      scale: 0.88,
    },
  ] as const;

  for (const spec of cottageSpecs) {
    const cottage = buildCompositeCottageLod({
      roofHex: spec.roofHex,
      wallHex: spec.wallHex,
      shutterHex: spec.shutterHex,
      scale: spec.scale,
      lodMediumDist: initialPreset.lodMediumDistance,
      lodLowDist: initialPreset.lodLowDistance,
    });
    const cottageResolved = sharedAssetManager.resolveSlot(
      'diorama.cottage',
      () => cottage.lod,
      { scopeId }
    );
    cottageResolved.object.position.set(spec.x, spec.y, spec.z);
    cottageResolved.object.rotation.y = spec.rotY;
    scene.add(cottageResolved.object);
    lodObjects.push(cottage.lod);
    allSmokePuffs.push(...cottage.smokePuffs);
    cottageRoofMats.push(cottage.roofMat);
  }

  // Central 100% procedural Root Network beacon resolved via ProceduralAssetManager
  const beaconMount = new THREE.Group();
  beaconMount.position.set(0, 0.34, 0.2);
  beaconMount.scale.setScalar(1.28);
  scene.add(beaconMount);

  const resolvedBeacon = sharedAssetManager.resolveSlot(
    'diorama.beacon',
    buildProceduralRootBeacon,
    { scopeId, cacheKey: 'diorama.beacon:v1' }
  );
  beaconMount.add(resolvedBeacon.object);
  const totalProceduralBuildMs = Number(
    (
      islandResolved.state.buildMs +
      windmillResolved.state.buildMs +
      resolvedBeacon.state.buildMs
    ).toFixed(2)
  );

  // --- GPU InstancedMesh foliage, rocks, wildflowers, clouds, and wind motes ---
  const instancedRoot = new THREE.Group();
  instancedRoot.name = 'InstancedEnvironment';
  scene.add(instancedRoot);

  let totalInstanceCount = 0;
  let cloudMeshRef: THREE.InstancedMesh | null = null;
  let moteMeshRef: THREE.InstancedMesh | null = null;
  const cloudBasePositions: {
    x: number;
    y: number;
    z: number;
    speed: number;
    scale: number;
  }[] = [];
  const moteBasePositions: {
    x: number;
    y: number;
    z: number;
    phase: number;
    speed: number;
  }[] = [];

  const rebuildInstancedEnvironment = (
    quality: RenderQualityPreset,
    theme: typeof activeTheme
  ) => {
    while (instancedRoot.children.length > 0) {
      const child = instancedRoot.children[0];
      instancedRoot.remove(child);
      disposeObject3DTree(child);
    }
    cloudBasePositions.length = 0;
    moteBasePositions.length = 0;

    const preset = QUALITY_PRESETS[quality];
    const rand = seededRandom(2026111);

    // Helper: pick valid scatter point avoiding village plaza, cottages, windmill, and pond
    const pickIslandSpot = (minR: number, maxR: number): [number, number] => {
      for (let attempt = 0; attempt < 18; attempt += 1) {
        const angle = rand() * Math.PI * 2;
        const r = minR + rand() * (maxR - minR);
        const x = Math.cos(angle) * r;
        const z = Math.sin(angle) * r * 0.9;
        const nearPlaza = Math.hypot(x, z - 0.2) < 4.5;
        const nearPond = Math.hypot(x - 5.4, z - 4.9) < 3.8;
        const nearWindmill = Math.hypot(x + 7.4, z + 5.2) < 3.4;
        const nearCottage =
          Math.hypot(x + 5.6, z - 4.7) < 3.2 ||
          Math.hypot(x - 6.4, z + 3.2) < 3.0 ||
          Math.hypot(x - 1.8, z + 6.8) < 2.8;
        if (!nearPlaza && !nearPond && !nearWindmill && !nearCottage) {
          return [x, z];
        }
      }
      const fallbackAngle = rand() * Math.PI * 2;
      return [Math.cos(fallbackAngle) * 12.2, Math.sin(fallbackAngle) * 10.6];
    };

    // 1. Multi-layer Instanced Trees (trunk + lower canopy + upper canopy = 3 draw calls total)
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 1.35, 6);
    trunkGeo.translate(0, 0.675, 0);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: '#734b2e',
      roughness: 0.9,
      metalness: 0.02,
      flatShading: true,
    });
    const crownLowerGeo = new THREE.IcosahedronGeometry(0.95, 0);
    crownLowerGeo.translate(0, 1.75, 0);
    const crownUpperGeo = new THREE.IcosahedronGeometry(0.68, 0);
    crownUpperGeo.translate(0, 2.55, 0);
    const foliageMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.78,
      metalness: 0.02,
      flatShading: true,
    });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, preset.treeInstances);
    const crownsLower = new THREE.InstancedMesh(
      crownLowerGeo,
      foliageMat,
      preset.treeInstances
    );
    const crownsUpper = new THREE.InstancedMesh(
      crownUpperGeo,
      foliageMat,
      preset.treeInstances
    );
    trunks.castShadow = true;
    crownsLower.castShadow = true;
    crownsLower.receiveShadow = true;
    crownsUpper.castShadow = true;

    for (let i = 0; i < preset.treeInstances; i += 1) {
      const onSatellite = i % 9 === 0;
      const [x, z] = onSatellite
        ? [22.2 + (rand() - 0.5) * 5.2, -2.2 + (rand() - 0.5) * 5.2]
        : pickIslandSpot(5.5, 14.2);
      const baseY = onSatellite ? 0.4 : 0.45;
      const s = 0.78 + rand() * 0.48;
      const rotY = rand() * Math.PI * 2;

      _dummy.position.set(x, baseY, z);
      _dummy.rotation.set(0, rotY, 0);
      _dummy.scale.set(s, s * (0.9 + rand() * 0.25), s);
      _dummy.updateMatrix();

      trunks.setMatrixAt(i, _dummy.matrix);
      crownsLower.setMatrixAt(i, _dummy.matrix);
      crownsUpper.setMatrixAt(i, _dummy.matrix);

      const tintHex = theme.foliageTints[i % theme.foliageTints.length];
      _color.set(tintHex);
      crownsLower.setColorAt(i, _color);
      _color.offsetHSL(0.01, 0.03, 0.06);
      crownsUpper.setColorAt(i, _color);
    }
    trunks.instanceMatrix.needsUpdate = true;
    crownsLower.instanceMatrix.needsUpdate = true;
    crownsUpper.instanceMatrix.needsUpdate = true;
    if (crownsLower.instanceColor) crownsLower.instanceColor.needsUpdate = true;
    if (crownsUpper.instanceColor) crownsUpper.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    crownsLower.computeBoundingSphere();
    crownsUpper.computeBoundingSphere();
    instancedRoot.add(trunks, crownsLower, crownsUpper);

    // 2. Instanced Bushes
    const bushGeo = new THREE.DodecahedronGeometry(0.45, 0);
    bushGeo.translate(0, 0.34, 0);
    const bushes = new THREE.InstancedMesh(bushGeo, foliageMat, preset.bushInstances);
    bushes.receiveShadow = true;
    for (let i = 0; i < preset.bushInstances; i += 1) {
      const [x, z] = pickIslandSpot(4.6, 14.8);
      const s = 0.65 + rand() * 0.65;
      _dummy.position.set(x, 0.42, z);
      _dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      _dummy.scale.set(s * 1.15, s * 0.8, s);
      _dummy.updateMatrix();
      bushes.setMatrixAt(i, _dummy.matrix);
      _color.set(theme.foliageTints[(i + 1) % theme.foliageTints.length]);
      bushes.setColorAt(i, _color);
    }
    bushes.instanceMatrix.needsUpdate = true;
    if (bushes.instanceColor) bushes.instanceColor.needsUpdate = true;
    bushes.computeBoundingSphere();
    instancedRoot.add(bushes);

    // 3. Instanced Rocks & Cliff Pebbles
    const rockGeo = new THREE.DodecahedronGeometry(0.42, 0);
    const rockMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.9,
      metalness: 0.05,
      flatShading: true,
    });
    const totalRocks = preset.rockInstances + preset.pebbleInstances;
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, totalRocks);
    rocks.receiveShadow = true;
    for (let i = 0; i < totalRocks; i += 1) {
      const isRimPebble = i >= preset.rockInstances;
      if (isRimPebble) {
        const theta = (i / preset.pebbleInstances) * Math.PI * 2 + rand() * 0.2;
        const r = 14.4 + rand() * 2.2;
        _dummy.position.set(
          Math.cos(theta) * r,
          -0.6 - rand() * 3.4,
          Math.sin(theta) * r * 0.9
        );
        const s = 0.55 + rand() * 0.55;
        _dummy.scale.set(s * 1.2, s * 0.75, s);
      } else {
        const [x, z] = pickIslandSpot(4.8, 14.5);
        _dummy.position.set(x, 0.36, z);
        const s = 0.5 + rand() * 0.75;
        _dummy.scale.set(s * 1.25, s * 0.7, s);
      }
      _dummy.rotation.set(rand() * 2, rand() * 2, rand() * 2);
      _dummy.updateMatrix();
      rocks.setMatrixAt(i, _dummy.matrix);
      _color.set(isRimPebble ? theme.strataColors[1] : '#8a9199');
      _color.offsetHSL(0, 0, (rand() - 0.5) * 0.08);
      rocks.setColorAt(i, _color);
    }
    rocks.instanceMatrix.needsUpdate = true;
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
    rocks.computeBoundingSphere();
    instancedRoot.add(rocks);

    // 4. Instanced Wildflower Blooms
    const flowerGeo = new THREE.OctahedronGeometry(0.14, 0);
    flowerGeo.translate(0, 0.16, 0);
    const flowerMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.84,
      metalness: 0.02,
      flatShading: true,
    });
    const flowerColors = ['#ffd452', '#ff8c7a', '#f7f4e8', '#7cd6ff'] as const;
    const flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, preset.flowerInstances);
    for (let i = 0; i < preset.flowerInstances; i += 1) {
      const [x, z] = pickIslandSpot(4.5, 13.8);
      _dummy.position.set(x, 0.52, z);
      _dummy.rotation.set(0, rand() * Math.PI, 0);
      _dummy.scale.setScalar(0.85 + rand() * 0.45);
      _dummy.updateMatrix();
      flowers.setMatrixAt(i, _dummy.matrix);
      _color.set(flowerColors[i % flowerColors.length]);
      flowers.setColorAt(i, _color);
    }
    flowers.instanceMatrix.needsUpdate = true;
    if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
    flowers.computeBoundingSphere();
    instancedRoot.add(flowers);

    // 5. Instanced Fluffy Low Poly Clouds
    const cloudGeo = new THREE.IcosahedronGeometry(1.75, 0);
    const cloudMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.92,
      metalness: 0.0,
      flatShading: true,
    });
    const clouds = new THREE.InstancedMesh(cloudGeo, cloudMat, preset.cloudInstances);
    clouds.frustumCulled = false;
    for (let i = 0; i < preset.cloudInstances; i += 1) {
      const angle = (i / preset.cloudInstances) * Math.PI * 2;
      const radius = 26 + rand() * 20;
      const cx = Math.cos(angle) * radius;
      const cz = Math.sin(angle) * radius;
      const cy = 9.5 + rand() * 8.5;
      const scale = 0.85 + rand() * 0.95;
      cloudBasePositions.push({
        x: cx,
        y: cy,
        z: cz,
        speed: 0.16 + rand() * 0.18,
        scale,
      });
      _dummy.position.set(cx, cy, cz);
      _dummy.rotation.set(0, rand() * Math.PI, 0);
      _dummy.scale.set(scale * 1.8, scale * 0.72, scale * 1.15);
      _dummy.updateMatrix();
      clouds.setMatrixAt(i, _dummy.matrix);
    }
    clouds.instanceMatrix.needsUpdate = true;
    cloudMeshRef = clouds;
    instancedRoot.add(clouds);

    // 6. Instanced Ambient Breeze Motes
    const moteGeo = new THREE.OctahedronGeometry(0.09, 0);
    const moteMat = new THREE.MeshBasicMaterial({
      color: '#fff6cc',
      transparent: true,
      opacity: 0.8,
    });
    const motes = new THREE.InstancedMesh(moteGeo, moteMat, preset.moteInstances);
    motes.frustumCulled = false;
    for (let i = 0; i < preset.moteInstances; i += 1) {
      const mx = (rand() - 0.5) * 26;
      const mz = (rand() - 0.5) * 24;
      const my = 1.6 + rand() * 5.5;
      moteBasePositions.push({
        x: mx,
        y: my,
        z: mz,
        phase: rand() * Math.PI * 2,
        speed: 0.5 + rand() * 0.8,
      });
      _dummy.position.set(mx, my, mz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      motes.setMatrixAt(i, _dummy.matrix);
    }
    motes.instanceMatrix.needsUpdate = true;
    moteMeshRef = motes;
    instancedRoot.add(motes);

    totalInstanceCount =
      preset.treeInstances * 3 +
      preset.bushInstances +
      totalRocks +
      preset.flowerInstances +
      preset.cloudInstances +
      preset.moteInstances;
  };

  rebuildInstancedEnvironment(currentQuality, activeTheme);

  const applyQualitySettings = (quality: RenderQualityPreset) => {
    currentQuality = quality;
    const preset = QUALITY_PRESETS[quality];
    if (!isSoftwareWebGL) {
      const targetPr = Math.min(window.devicePixelRatio || 1, 2) / preset.hardwareScaling;
      renderer.setPixelRatio(Math.max(0.75, Math.min(targetPr, 2)));
      sunLight.castShadow = preset.enableShadows;
      renderer.shadowMap.enabled = preset.enableShadows;
      if (preset.enableShadows && preset.shadowMapSize > 0) {
        sunLight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
      }
    } else {
      renderer.setPixelRatio(1);
      sunLight.castShadow = false;
      renderer.shadowMap.enabled = false;
    }

    // Sync THREE.LOD thresholds across all LOD structures
    for (const lod of lodObjects) {
      if (lod.levels.length >= 3) {
        lod.levels[1].distance = preset.lodMediumDistance;
        lod.levels[2].distance = preset.lodLowDistance;
      }
    }

    rebuildInstancedEnvironment(quality, activeTheme);
  };

  const applyPaletteTheme = (palette: DioramaPalette) => {
    currentPalette = palette;
    activeTheme = DIORAMA_PALETTE_THEMES[palette];
    skyDome.updatePalette(activeTheme);
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.set(activeTheme.fogColor);
    }
    sunLight.color.set(activeTheme.sunColor);
    sunLight.intensity = activeTheme.sunIntensity;
    hemiLight.color.set(activeTheme.hemiSky);
    hemiLight.groundColor.set(activeTheme.hemiGround);
    hemiLight.intensity = activeTheme.hemiIntensity;
    rimLight.color.set(activeTheme.rimColor);

    island.grassPrimaryMat.color.set(activeTheme.grassPrimary);
    island.grassSecondaryMat.color.set(activeTheme.grassSecondary);
    island.sandPathMat.color.set(activeTheme.sandPath);
    island.waterMat.color.set(activeTheme.waterColor);
    island.pondGlowMat.color.set(activeTheme.waterGlow);
    island.strataMaterials.forEach((mat, idx) => {
      mat.color.set(activeTheme.strataColors[idx]);
    });
    cottageRoofMats.forEach((mat, idx) => {
      mat.color.set(idx % 2 === 0 ? activeTheme.roofPrimary : activeTheme.roofSecondary);
    });
    rebuildInstancedEnvironment(currentQuality, activeTheme);
  };

  // Pre-warm shaders once on hardware GPUs (skip on software WebGL)
  if (!isSoftwareWebGL) {
    renderer.compile(scene, camera);
  }

  // Camera reset transition & benchmark sweep state
  let resettingCamera = false;
  let benchmarkState: 'idle' | 'running' | 'completed' = 'idle';
  let benchmarkStartMs = 0;
  const BENCHMARK_DURATION_MS = 5500;
  let benchmarkSamples: number[] = [];
  let lastBenchmarkSummary: FrameTimeStats | null = null;

  const cancelScriptedCamera = () => {
    resettingCamera = false;
  };
  controls.addEventListener('start', cancelScriptedCamera);

  // Rolling frame-time stats (skip first warm-up frame so one-time shader compilation doesn't skew FPS/p95)
  const rollingDeltas: number[] = [];
  let frameCounter = 0;
  let lastFrameTime = performance.now();
  let lastTelemetryPush = 0;
  let elapsedSeconds = 0;

  const buildSnapshot = (): SceneTelemetrySnapshot => {
    const stats = computeFrameTimeStats(rollingDeltas);
    const preset = QUALITY_PRESETS[currentQuality];
    const camDist = camera.position.distanceTo(_originTarget);
    const activeLod = resolveLodTier(
      camDist,
      preset.lodMediumDistance,
      preset.lodLowDistance
    );

    const progressPct =
      benchmarkState === 'running'
        ? Math.min(
            100,
            Math.round(
              ((performance.now() - benchmarkStartMs) / BENCHMARK_DURATION_MS) * 100
            )
          )
        : benchmarkState === 'completed'
          ? 100
          : 0;

    return {
      quality: currentQuality,
      rendererLabel,
      isSoftwareWebGL,
      webglVersion,
      proceduralReady: true,
      assetBuildMs: totalProceduralBuildMs,
      assetSource: 'procedural' as AssetSourceMode,
      activeLodLevel: activeLod,
      activeTriangles: renderer.info.render.triangles,
      drawCalls: renderer.info.render.calls,
      totalMeshes: scene.children.length,
      totalInstances: totalInstanceCount,
      gpuGeometries: renderer.info.memory.geometries,
      gpuTextures: renderer.info.memory.textures,
      jsHeapUsedMb: getJsHeapUsedMb(),
      fps: stats.avgFps,
      medianFrameMs: stats.medianFrameMs,
      p95FrameMs: stats.p95FrameMs,
      benchmarkState,
      benchmarkProgressPct: progressPct,
      lastBenchmarkSummary,
    };
  };

  let cancelNextFrame: (() => void) | null = null;

  const tick = () => {
    if (disposed) {
      return;
    }

    const now = performance.now();
    const rawDeltaMs = Math.max(1, now - lastFrameTime);
    lastFrameTime = now;
    const dt = Math.min(rawDeltaMs / 1000, 0.1);
    elapsedSeconds += dt;
    frameCounter += 1;

    if (frameCounter > 1) {
      rollingDeltas.push(rawDeltaMs);
      if (rollingDeltas.length > 60) {
        rollingDeltas.shift();
      }
    }

    // Repeatable 5.5 s orbital benchmark sweep
    if (benchmarkState === 'running') {
      benchmarkSamples.push(rawDeltaMs);
      const t = Math.min(1, (now - benchmarkStartMs) / BENCHMARK_DURATION_MS);
      const angle = 0.78 + t * Math.PI * 2;
      const radius = 26 - Math.sin(t * Math.PI) * 7;
      const camY = 14.5 + Math.sin(t * Math.PI * 2) * 3.5;
      camera.position.set(Math.cos(angle) * radius, camY, Math.sin(angle) * radius);
      controls.target.copy(_originTarget);
      if (t >= 1) {
        benchmarkState = 'completed';
        lastBenchmarkSummary = computeFrameTimeStats(benchmarkSamples);
        options.onTelemetry(buildSnapshot());
      }
    } else if (resettingCamera) {
      camera.position.x = THREE.MathUtils.damp(
        camera.position.x,
        defaultCameraPos.x,
        6,
        dt
      );
      camera.position.y = THREE.MathUtils.damp(
        camera.position.y,
        defaultCameraPos.y,
        6,
        dt
      );
      camera.position.z = THREE.MathUtils.damp(
        camera.position.z,
        defaultCameraPos.z,
        6,
        dt
      );
      controls.target.x = THREE.MathUtils.damp(controls.target.x, _originTarget.x, 6, dt);
      controls.target.y = THREE.MathUtils.damp(controls.target.y, _originTarget.y, 6, dt);
      controls.target.z = THREE.MathUtils.damp(controls.target.z, _originTarget.z, 6, dt);
      _cameraTargetPos.copy(defaultCameraPos);
      if (camera.position.distanceTo(_cameraTargetPos) < 0.08) {
        camera.position.copy(defaultCameraPos);
        controls.target.copy(_originTarget);
        resettingCamera = false;
      }
    }

    // Animate scene life (honoring reducedMotion)
    if (!currentReducedMotion) {
      windmill.rotorHub.rotation.z -= dt * 0.9;
      beaconMount.rotation.y += dt * 0.45;

      // Pond ripple breathing & procedural waterfall cascade droplets
      if (QUALITY_PRESETS[currentQuality].waterAnimated) {
        const pulse = 0.85 + Math.sin(elapsedSeconds * 1.8) * 0.35;
        island.rippleRing.scale.set(pulse, pulse, 1);

        for (const mist of island.waterfallPuffs) {
          const phase = Number(mist.userData.phase ?? 0);
          const cycle = (elapsedSeconds * 0.65 + phase) % 1;
          mist.position.y = -0.5 - cycle * 6.9;
          const mistScale = 0.55 + Math.sin(cycle * Math.PI) * 0.75;
          mist.scale.setScalar(mistScale);
        }
      }

      // Chimney smoke puffs rising gently
      for (const puff of allSmokePuffs) {
        const phase = Number(puff.userData.phase ?? 0);
        const cycle = (elapsedSeconds * 0.55 + phase) % 1;
        puff.position.y = 3.75 + cycle * 1.55;
        const puffScale = 0.55 + Math.sin(cycle * Math.PI) * 0.7;
        puff.scale.setScalar(puffScale);
      }

      // Drifting clouds
      if (cloudMeshRef) {
        for (let i = 0; i < cloudBasePositions.length; i += 1) {
          const c = cloudBasePositions[i];
          const angle = Math.atan2(c.z, c.x) + elapsedSeconds * 0.015 * c.speed;
          const r = Math.hypot(c.x, c.z);
          _dummy.position.set(
            Math.cos(angle) * r,
            c.y + Math.sin(elapsedSeconds * 0.5 + i) * 0.25,
            Math.sin(angle) * r
          );
          _dummy.rotation.set(0, -angle, 0);
          _dummy.scale.set(c.scale * 1.8, c.scale * 0.72, c.scale * 1.15);
          _dummy.updateMatrix();
          cloudMeshRef.setMatrixAt(i, _dummy.matrix);
        }
        cloudMeshRef.instanceMatrix.needsUpdate = true;
      }

      // Floating breeze motes
      if (moteMeshRef) {
        for (let i = 0; i < moteBasePositions.length; i += 1) {
          const m = moteBasePositions[i];
          _dummy.position.set(
            m.x + Math.sin(elapsedSeconds * m.speed + m.phase) * 0.6,
            m.y + Math.cos(elapsedSeconds * m.speed * 0.8 + m.phase) * 0.4,
            m.z + Math.cos(elapsedSeconds * m.speed * 0.7 + m.phase) * 0.6
          );
          _dummy.rotation.set(elapsedSeconds + m.phase, elapsedSeconds * 0.7, 0);
          _dummy.scale.setScalar(0.85 + Math.sin(elapsedSeconds * 2 + m.phase) * 0.25);
          _dummy.updateMatrix();
          moteMeshRef.setMatrixAt(i, _dummy.matrix);
        }
        moteMeshRef.instanceMatrix.needsUpdate = true;
      }
    }

    // Update LOD levels against current camera position
    for (const lod of lodObjects) {
      lod.update(camera);
    }

    controls.update();
    renderer.render(scene, camera);

    if (now - lastTelemetryPush >= 260) {
      lastTelemetryPush = now;
      options.onTelemetry(buildSnapshot());
    }

    cancelNextFrame = managed.scheduleNextFrame(tick);
  };

  // Resize & WebGL context-loss resilience
  const handleResize = () => {
    if (disposed) {
      return;
    }
    const w = Math.max(canvas.clientWidth || window.innerWidth, 320);
    const h = Math.max(canvas.clientHeight || window.innerHeight, 240);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };

  const handleContextLost = (event: Event) => {
    event.preventDefault();
    options.onContextLostChange(true);
  };

  const handleContextRestored = () => {
    options.onContextLostChange(false);
    handleResize();
  };

  window.addEventListener('resize', handleResize);
  canvas.addEventListener('webglcontextlost', handleContextLost, false);
  canvas.addEventListener('webglcontextrestored', handleContextRestored, false);

  // Render initial frame synchronously so the first visible paint is immediately populated
  for (const lod of lodObjects) {
    lod.update(camera);
  }
  controls.update();
  renderer.render(scene, camera);
  lastFrameTime = performance.now();

  // Start continuous loop
  cancelNextFrame = managed.scheduleNextFrame(tick);

  return {
    setQuality(quality: RenderQualityPreset) {
      if (disposed) return;
      applyQualitySettings(quality);
      options.onTelemetry(buildSnapshot());
    },

    setPalette(palette: DioramaPalette) {
      if (disposed) return;
      applyPaletteTheme(palette);
    },

    setReducedMotion(reducedMotion: boolean) {
      currentReducedMotion = reducedMotion;
    },

    resetCamera() {
      benchmarkState = 'idle';
      resettingCamera = true;
    },

    startBenchmarkSweep() {
      resettingCamera = false;
      benchmarkSamples = [];
      benchmarkStartMs = performance.now();
      benchmarkState = 'running';
      options.onTelemetry(buildSnapshot());
    },

    getTelemetry() {
      return buildSnapshot();
    },

    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      if (cancelNextFrame) {
        cancelNextFrame();
        cancelNextFrame = null;
      }
      controls.removeEventListener('start', cancelScriptedCamera);
      controls.dispose();
      window.removeEventListener('resize', handleResize);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      sharedAssetManager.disposeScope(scopeId);
      disposeObject3DTree(scene);
      managed.dispose();
    },
  };
}
