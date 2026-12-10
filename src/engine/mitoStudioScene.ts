import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { AvatarAppearance } from '../content/avatarCatalog';
import type { CreatorEmoteActionId, PreviewAnimationPose } from '../core/avatar';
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
  triggerAction(action: CreatorEmoteActionId): void;
  setLoopingAction(action: CreatorEmoteActionId | null): void;
  setReducedMotion(reducedMotion: boolean): void;
  getTelemetry(): MitoStudioTelemetry;
  dispose(): void;
}

function getPresetCameraFrame(
  angle: StudioAnglePreset,
  zoom: StudioZoomPreset
): { position: THREE.Vector3; target: THREE.Vector3 } {
  const yaw = angle === 'front' ? 0 : angle === 'threeQuarter' ? 0.62 : Math.PI;
  const distance = zoom === 1 ? 5.05 : zoom === 1.25 ? 2.95 : 1.65;
  const targetY = zoom === 1 ? 0.22 : zoom === 1.25 ? 0.84 : 1.18;
  const cameraY = targetY + (zoom === 1 ? 0.42 : zoom === 1.25 ? 0.18 : 0.06);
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
  pedestal.name = 'AldeaBrisaFloatingIslandPedestal';

  // Faceted tapering floating cliff body underneath
  const cliffMainMat = new THREE.MeshStandardMaterial({
    color: '#9e6b49',
    roughness: 0.92,
    metalness: 0.03,
    flatShading: true,
  });
  const cliffShadeMat = new THREE.MeshStandardMaterial({
    color: '#6e4c3a',
    roughness: 0.94,
    metalness: 0.03,
    flatShading: true,
  });

  const cliffCore = new THREE.Mesh(new THREE.ConeGeometry(1.16, 0.94, 9), cliffMainMat);
  cliffCore.rotation.x = Math.PI;
  cliffCore.position.y = -0.58;
  cliffCore.receiveShadow = true;
  pedestal.add(cliffCore);

  // Secondary angular rock wedges for sculpted floating silhouette
  const wedgeSpecs: readonly [number, number, number, number, number][] = [
    [-0.54, -0.44, 0.34, 0.42, 0.56],
    [0.58, -0.42, 0.28, 0.38, 0.52],
    [0.12, -0.5, -0.52, 0.46, 0.6],
    [-0.22, -0.68, 0.18, 0.28, 0.42],
  ];
  for (let i = 0; i < wedgeSpecs.length; i += 1) {
    const [x, y, z, radius, height] = wedgeSpecs[i];
    const wedge = new THREE.Mesh(
      new THREE.ConeGeometry(radius, height, 6),
      i % 2 === 0 ? cliffShadeMat : cliffMainMat
    );
    wedge.rotation.x = Math.PI;
    wedge.rotation.y = i * 0.9;
    wedge.position.set(x, y, z);
    pedestal.add(wedge);
  }

  // Stepped vivid lime-emerald polygonal grass rim flush below Y = 0
  const grassEdgeMat = new THREE.MeshStandardMaterial({
    color: '#67b43b',
    roughness: 0.86,
    metalness: 0.02,
    flatShading: true,
  });
  const grassTopMat = new THREE.MeshStandardMaterial({
    color: '#88cf46',
    roughness: 0.84,
    metalness: 0.02,
    flatShading: true,
  });

  const grassUnderRim = new THREE.Mesh(
    new THREE.CylinderGeometry(1.18, 1.12, 0.14, 10),
    grassEdgeMat
  );
  grassUnderRim.position.y = -0.11;
  grassUnderRim.receiveShadow = true;
  pedestal.add(grassUnderRim);

  const grassTop = new THREE.Mesh(
    new THREE.CylinderGeometry(1.14, 1.2, 0.07, 10),
    grassTopMat
  );
  grassTop.position.y = -0.035;
  grassTop.receiveShadow = true;
  pedestal.add(grassTop);

  // Warm circular stone-paved courtyard flush at Y = 0 so Mito's boots sit grounded
  const plazaStoneMat = new THREE.MeshStandardMaterial({
    color: '#d9ccb0',
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });
  const plazaBorderMat = new THREE.MeshStandardMaterial({
    color: '#b8a98d',
    roughness: 0.92,
    metalness: 0.02,
    flatShading: true,
  });

  const stoneOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.84, 0.88, 0.03, 10),
    plazaBorderMat
  );
  stoneOuter.position.y = -0.015;
  stoneOuter.receiveShadow = true;
  pedestal.add(stoneOuter);

  const stoneCenter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.76, 0.78, 0.022, 10),
    plazaStoneMat
  );
  stoneCenter.position.y = -0.008;
  stoneCenter.receiveShadow = true;
  pedestal.add(stoneCenter);

  // Angular boulders along rim
  const boulderMat = new THREE.MeshStandardMaterial({
    color: '#8c949c',
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });
  const boulderSpecs: readonly [number, number, number, number][] = [
    [-0.82, 0.04, 0.42, 0.11],
    [0.86, 0.05, 0.34, 0.13],
    [-0.74, 0.03, -0.58, 0.1],
    [0.72, 0.04, -0.56, 0.11],
  ];
  for (const [x, y, z, r] of boulderSpecs) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), boulderMat);
    rock.scale.set(1.25, 0.72, 1.05);
    rock.position.set(x, y, z);
    rock.receiveShadow = true;
    pedestal.add(rock);
  }

  // Stylized low-poly grass blades & white daisy wildflowers with warm gold centers
  const bladeMat = new THREE.MeshStandardMaterial({
    color: '#4e9b34',
    roughness: 0.86,
    metalness: 0.02,
    flatShading: true,
  });
  const petalMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    roughness: 0.82,
    metalness: 0.01,
    flatShading: true,
  });
  const centerMat = new THREE.MeshStandardMaterial({
    color: '#f2c144',
    roughness: 0.8,
    metalness: 0.02,
    flatShading: true,
  });

  const tuftCoords: readonly [number, number, number][] = [
    [-0.92, 0.16, 0.25],
    [-0.84, 0.28, -0.35],
    [0.92, 0.14, -0.25],
    [0.82, 0.38, 0.4],
    [-0.58, 0.72, 0.15],
    [0.54, 0.74, -0.2],
  ];
  for (const [x, z, tilt] of tuftCoords) {
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 4), bladeMat);
    blade.position.set(x, 0.09, z);
    blade.rotation.z = tilt;
    pedestal.add(blade);
  }

  const flowerCoords: readonly [number, number][] = [
    [-0.78, 0.44],
    [-0.88, 0.24],
    [0.82, 0.42],
    [0.92, 0.18],
    [0.56, -0.74],
  ];
  for (const [x, z] of flowerCoords) {
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.01, 0.012, 0.1, 4),
      bladeMat
    );
    stem.position.set(x, 0.04, z);
    pedestal.add(stem);

    const petals = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.036, 0.02, 6),
      petalMat
    );
    petals.position.set(x, 0.095, z);
    pedestal.add(petals);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), centerMat);
    core.position.set(x, 0.11, z);
    pedestal.add(core);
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
  let loopingAction: CreatorEmoteActionId | null = null;
  let jumpLoopCooldown = 0;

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
  controls.minDistance = 1.25;
  controls.maxDistance = 6.0;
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

    if (!currentReducedMotion && loopingAction === 'jump') {
      jumpLoopCooldown -= dt;
      if (jumpLoopCooldown <= 0) {
        rig.triggerJump();
        jumpLoopCooldown = 0.92;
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

    triggerAction(action: CreatorEmoteActionId) {
      if (disposed || currentReducedMotion) return;
      loopingAction = null;
      rig.setLoopingEmote(null);
      if (action === 'jump') {
        rig.triggerJump();
      } else {
        rig.triggerEmote(action);
      }
      requestImmediateRefresh();
    },

    setLoopingAction(action: CreatorEmoteActionId | null) {
      if (disposed) return;
      loopingAction = currentReducedMotion ? null : action;
      if (!loopingAction) {
        rig.setLoopingEmote(null);
      } else if (loopingAction === 'jump') {
        rig.setLoopingEmote(null);
        rig.triggerJump();
        jumpLoopCooldown = 0.92;
      } else {
        rig.setLoopingEmote(loopingAction);
      }
      requestImmediateRefresh();
    },

    setReducedMotion(reducedMotion: boolean) {
      currentReducedMotion = reducedMotion;
      if (reducedMotion) {
        loopingAction = null;
        rig.setLoopingEmote(null);
      }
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
