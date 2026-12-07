import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { AvatarAppearance } from '../content/avatarCatalog';
import type { PreviewAnimationPose } from '../core/avatar';
import { sharedAssetManager } from './assetManager';
import { createMitoRig } from './mitoRigBuilder';
import { createManagedWebGLContext, disposeObject3DTree } from './webglRuntime';

export type StudioAnglePreset = 'front' | 'threeQuarter' | 'back';
export type StudioZoomPreset = 1 | 1.25 | 1.5;

export interface MitoStudioTelemetry {
  readonly triangles: number;
  readonly drawCalls: number;
  readonly gpuGeometries: number;
  readonly isSoftwareWebGL: boolean;
}

export interface MitoStudioOptions {
  readonly canvas: HTMLCanvasElement;
  readonly initialAppearance: AvatarAppearance;
  readonly initialAngle: StudioAnglePreset;
  readonly initialZoom: StudioZoomPreset;
  readonly initialPose?: PreviewAnimationPose;
  readonly reducedMotion: boolean;
  readonly onContextLostChange?: (lost: boolean) => void;
  readonly onTelemetry?: (snapshot: MitoStudioTelemetry) => void;
}

export interface MitoStudioController {
  updateAppearance(appearance: AvatarAppearance): void;
  setViewPreset(angle: StudioAnglePreset, zoom: StudioZoomPreset): void;
  setAnimationPose(pose: PreviewAnimationPose): void;
  setReducedMotion(reducedMotion: boolean): void;
  getTelemetry(): MitoStudioTelemetry;
  dispose(): void;
}

function getPresetCameraFrame(
  angle: StudioAnglePreset,
  zoom: StudioZoomPreset
): { position: THREE.Vector3; target: THREE.Vector3 } {
  const yaw = angle === 'front' ? 0 : angle === 'threeQuarter' ? 0.62 : Math.PI;
  const distance = zoom === 1 ? 3.15 : zoom === 1.25 ? 2.15 : 1.28;
  const targetY = zoom === 1 ? 0.76 : zoom === 1.25 ? 0.96 : 1.22;
  const cameraY = targetY + (zoom === 1 ? 0.2 : zoom === 1.25 ? 0.12 : 0.03);
  return {
    position: new THREE.Vector3(
      Math.sin(yaw) * distance,
      cameraY,
      Math.cos(yaw) * distance
    ),
    target: new THREE.Vector3(0, targetY, 0),
  };
}

function buildStudioPedestal(): THREE.Group {
  const pedestal = new THREE.Group();
  pedestal.name = 'AldeaBrisaStudioPedestal';

  // Terracotta stone base ring
  const stoneBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.08, 0.18, 9),
    new THREE.MeshStandardMaterial({
      color: '#b47449',
      roughness: 0.9,
      metalness: 0.04,
      flatShading: true,
    })
  );
  stoneBase.position.y = -0.14;
  stoneBase.receiveShadow = true;
  pedestal.add(stoneBase);

  // Soft beveled Low Poly grass cap flush at Y = 0
  const grassCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.88, 0.96, 0.08, 9),
    new THREE.MeshStandardMaterial({
      color: '#5fa843',
      roughness: 0.85,
      metalness: 0.02,
      flatShading: true,
    })
  );
  grassCap.position.y = -0.04;
  grassCap.receiveShadow = true;
  pedestal.add(grassCap);

  // Decorative perimeter stone pebbles & wildflowers
  const pebbleMat = new THREE.MeshStandardMaterial({
    color: '#8f969e',
    roughness: 0.88,
    flatShading: true,
  });
  const flowerMat = new THREE.MeshStandardMaterial({
    color: '#d4b262',
    roughness: 0.84,
    metalness: 0.04,
    flatShading: true,
  });

  const pebblePositions: readonly [number, number, number][] = [
    [-0.62, 0.02, 0.42],
    [0.65, 0.02, 0.35],
    [-0.55, 0.02, -0.52],
    [0.54, 0.02, -0.48],
  ];
  for (const [x, y, z] of pebblePositions) {
    const pebble = new THREE.Mesh(new THREE.DodecahedronGeometry(0.065, 0), pebbleMat);
    pebble.scale.set(1.25, 0.65, 1);
    pebble.position.set(x, y, z);
    pedestal.add(pebble);
  }

  const flowerPositions: readonly [number, number][] = [
    [-0.68, 0.14],
    [0.7, -0.1],
    [0.45, 0.58],
  ];
  for (const [x, z] of flowerPositions) {
    const bloom = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), flowerMat);
    bloom.position.set(x, 0.045, z);
    pedestal.add(bloom);
  }

  return pedestal;
}

export function createMitoStudio(options: MitoStudioOptions): MitoStudioController {
  const { canvas } = options;
  const scopeId = `mito-studio-${Date.now()}`;
  const managed = createManagedWebGLContext(canvas, { alpha: true });
  const { renderer, isSoftwareWebGL } = managed;

  let disposed = false;
  let currentReducedMotion = options.reducedMotion;
  let currentPose: PreviewAnimationPose = options.initialPose ?? 'idle';

  const scene = new THREE.Scene();
  scene.environment = managed.environmentTexture;
  scene.environmentIntensity = 0.14;

  const width = Math.max(canvas.clientWidth || 300, 220);
  const height = Math.max(canvas.clientHeight || 360, 240);
  renderer.setSize(width, height, false);

  const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 40);
  const initialFrame = getPresetCameraFrame(options.initialAngle, options.initialZoom);
  const targetCameraPos = initialFrame.position.clone();
  const targetLookAt = initialFrame.target.clone();
  camera.position.copy(targetCameraPos);

  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(targetLookAt);
  controls.enablePan = false;
  controls.enableDamping = !isSoftwareWebGL;
  controls.dampingFactor = 0.08;
  controls.minDistance = 1.15;
  controls.maxDistance = 5.0;
  controls.minPolarAngle = 0.45;
  controls.maxPolarAngle = Math.PI * 0.56;
  controls.update();

  // Crisp matte 3-point directional lighting (warm key vs cool fill) to accentuate flat Low Poly bevel facets
  const keyLight = new THREE.DirectionalLight('#fff1d6', 1.58);
  keyLight.position.set(3.4, 4.6, 3.8);
  keyLight.castShadow = !isSoftwareWebGL;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -2;
  keyLight.shadow.camera.right = 2;
  keyLight.shadow.camera.top = 2.5;
  keyLight.shadow.camera.bottom = -1;
  keyLight.shadow.bias = -0.0006;
  scene.add(keyLight);

  const hemiLight = new THREE.HemisphereLight('#bcd0e8', '#5d6b58', 0.62);
  scene.add(hemiLight);

  const softFillLight = new THREE.DirectionalLight('#c9dcf2', 0.36);
  softFillLight.position.set(-3.2, 1.9, 2.6);
  scene.add(softFillLight);

  const rimLight = new THREE.DirectionalLight('#9bb8d6', 0.42);
  rimLight.position.set(-2.8, 3.0, -3.4);
  scene.add(rimLight);

  // Ground pedestal + modular 100% procedural Mito rig tracked by ProceduralAssetManager
  const pedestal = buildStudioPedestal();
  sharedAssetManager.trackInScope(scopeId, pedestal);
  scene.add(pedestal);

  const rig = createMitoRig(options.initialAppearance);
  sharedAssetManager.resolveSlot('mito.full', () => rig.root, { scopeId });
  scene.add(rig.root);

  let transitioningCamera = false;
  const cancelTransition = () => {
    transitioningCamera = false;
  };
  controls.addEventListener('start', cancelTransition);

  let lastFrameMs = performance.now();
  let lastTelemetryPush = 0;
  let elapsed = 0;
  let cancelNextFrame: (() => void) | null = null;

  const getTelemetrySnapshot = (): MitoStudioTelemetry => ({
    triangles: renderer.info.render.triangles,
    drawCalls: renderer.info.render.calls,
    gpuGeometries: renderer.info.memory.geometries,
    isSoftwareWebGL,
  });

  const tick = () => {
    if (disposed) {
      return;
    }

    const now = performance.now();
    const dt = Math.min(Math.max((now - lastFrameMs) / 1000, 0.001), 0.1);
    lastFrameMs = now;
    elapsed += dt;

    if (transitioningCamera) {
      camera.position.x = THREE.MathUtils.damp(
        camera.position.x,
        targetCameraPos.x,
        7,
        dt
      );
      camera.position.y = THREE.MathUtils.damp(
        camera.position.y,
        targetCameraPos.y,
        7,
        dt
      );
      camera.position.z = THREE.MathUtils.damp(
        camera.position.z,
        targetCameraPos.z,
        7,
        dt
      );
      controls.target.x = THREE.MathUtils.damp(controls.target.x, targetLookAt.x, 7, dt);
      controls.target.y = THREE.MathUtils.damp(controls.target.y, targetLookAt.y, 7, dt);
      controls.target.z = THREE.MathUtils.damp(controls.target.z, targetLookAt.z, 7, dt);
      if (
        camera.position.distanceTo(targetCameraPos) < 0.03 &&
        controls.target.distanceTo(targetLookAt) < 0.02
      ) {
        camera.position.copy(targetCameraPos);
        controls.target.copy(targetLookAt);
        transitioningCamera = false;
      }
    }

    const walkRatio = currentPose === 'idle' ? 0 : currentPose === 'walk' ? 0.65 : 1;
    const isSprinting = currentPose === 'run';
    rig.animate(elapsed, currentReducedMotion, walkRatio, dt, isSprinting, 0);
    controls.update();
    renderer.render(scene, camera);

    if (options.onTelemetry && now - lastTelemetryPush >= 400) {
      lastTelemetryPush = now;
      options.onTelemetry(getTelemetrySnapshot());
    }

    cancelNextFrame = managed.scheduleNextFrame(tick);
  };

  const handleResize = () => {
    if (disposed) return;
    const w = Math.max(canvas.clientWidth || 300, 220);
    const h = Math.max(canvas.clientHeight || 360, 240);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };

  const resizeObserver =
    typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => handleResize())
      : null;
  resizeObserver?.observe(canvas);

  const handleContextLost = (event: Event) => {
    event.preventDefault();
    options.onContextLostChange?.(true);
  };

  const handleContextRestored = () => {
    options.onContextLostChange?.(false);
    handleResize();
  };

  canvas.addEventListener('webglcontextlost', handleContextLost, false);
  canvas.addEventListener('webglcontextrestored', handleContextRestored, false);

  // Render first frame synchronously so Mito is immediately visible on mount
  controls.update();
  renderer.render(scene, camera);
  lastFrameMs = performance.now();

  cancelNextFrame = managed.scheduleNextFrame(tick);

  let refreshQueued = false;
  const requestImmediateRefresh = () => {
    if (disposed || refreshQueued) return;
    refreshQueued = true;
    window.requestAnimationFrame(() => {
      refreshQueued = false;
      if (disposed) return;
      if (transitioningCamera && isSoftwareWebGL) {
        camera.position.copy(targetCameraPos);
        controls.target.copy(targetLookAt);
        transitioningCamera = false;
      }
      const walkRatio = currentPose === 'idle' ? 0 : currentPose === 'walk' ? 0.65 : 1;
      rig.animate(
        elapsed,
        currentReducedMotion,
        walkRatio,
        0.05,
        currentPose === 'run',
        0
      );
      controls.update();
      renderer.render(scene, camera);
    });
  };

  return {
    updateAppearance(appearance: AvatarAppearance) {
      if (disposed) return;
      rig.updateAppearance(appearance);
      requestImmediateRefresh();
    },

    setViewPreset(angle: StudioAnglePreset, zoom: StudioZoomPreset) {
      if (disposed) return;
      const frame = getPresetCameraFrame(angle, zoom);
      targetCameraPos.copy(frame.position);
      targetLookAt.copy(frame.target);
      transitioningCamera = true;
      requestImmediateRefresh();
    },

    setAnimationPose(pose: PreviewAnimationPose) {
      currentPose = pose;
      requestImmediateRefresh();
    },

    setReducedMotion(reducedMotion: boolean) {
      currentReducedMotion = reducedMotion;
      requestImmediateRefresh();
    },

    getTelemetry() {
      return getTelemetrySnapshot();
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      if (cancelNextFrame) {
        cancelNextFrame();
        cancelNextFrame = null;
      }
      resizeObserver?.disconnect();
      controls.removeEventListener('start', cancelTransition);
      controls.dispose();
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      sharedAssetManager.disposeScope(scopeId);
      rig.dispose();
      disposeObject3DTree(scene);
      managed.dispose();
    },
  };
}
