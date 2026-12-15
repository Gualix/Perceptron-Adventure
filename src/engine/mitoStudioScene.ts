import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { AvatarAppearance } from '../content/avatarCatalog';
import type { CreatorEmoteActionId, PreviewAnimationPose } from '../core/avatar';
import { sharedAssetManager } from './assetManager';
import { createMitoRig } from './mitoRigBuilder';
import {
  buildSharedFloatingIslandPedestal,
  configureStudioShadows,
} from './studioPedestal';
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
  zoom: StudioZoomPreset,
  effectiveHeight = 1.74
): { position: THREE.Vector3; target: THREE.Vector3 } {
  const heightDelta = Math.max(-0.34, Math.min(0.62, effectiveHeight - 1.74));
  const yaw = angle === 'front' ? 0 : angle === 'threeQuarter' ? 0.62 : Math.PI;
  const baseDistance = zoom === 1 ? 5.25 : zoom === 1.25 ? 3.1 : 1.72;
  const distance = baseDistance + (zoom === 1 ? Math.max(0, heightDelta * 1.05) : 0);
  const baseTargetY = zoom === 1 ? 0.62 : zoom === 1.25 ? 1.06 : 1.48;
  const targetY =
    baseTargetY + heightDelta * (zoom === 1 ? 0.56 : zoom === 1.25 ? 0.72 : 0.88);
  const cameraY = targetY + (zoom === 1 ? 0.34 : zoom === 1.25 ? 0.14 : 0.05);
  return {
    position: new THREE.Vector3(
      Math.sin(yaw) * distance,
      cameraY,
      Math.cos(yaw) * distance
    ),
    target: new THREE.Vector3(0, targetY, 0),
  };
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

  let currentAngle: StudioAnglePreset = options.initialAngle;
  let currentZoom: StudioZoomPreset = options.initialZoom;

  // Ground pedestal + modular 100% procedural Mito rig tracked by ProceduralAssetManager
  const pedestal = buildSharedFloatingIslandPedestal('AldeaBrisaFloatingIslandPedestal');
  sharedAssetManager.trackInScope(scopeId, pedestal);
  scene.add(pedestal);

  const rig = createMitoRig(options.initialAppearance);
  sharedAssetManager.resolveSlot('mito.full', () => rig.root, { scopeId });
  scene.add(rig.root);

  const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 40);
  const initialFrame = getPresetCameraFrame(
    currentAngle,
    currentZoom,
    rig.getEffectiveHeight()
  );
  const targetCameraPos = initialFrame.position.clone();
  const targetLookAt = initialFrame.target.clone();
  camera.position.copy(targetCameraPos);

  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(targetLookAt);
  controls.enablePan = false;
  controls.enableDamping = !isSoftwareWebGL;
  controls.dampingFactor = 0.08;
  controls.minDistance = 1.25;
  controls.maxDistance = 6.2;
  controls.minPolarAngle = 0.45;
  controls.maxPolarAngle = Math.PI * 0.56;
  controls.update();

  // Crisp matte 3-point directional lighting (warm key vs soft sky fill + clean contour rim) + 2048 shadows
  const keyLight = new THREE.DirectionalLight('#fff4e2', 1.48);
  keyLight.position.set(3.2, 5.4, 4.0);
  configureStudioShadows(keyLight, { isSoftwareWebGL });
  scene.add(keyLight);

  const hemiLight = new THREE.HemisphereLight('#d2e4f8', '#687962', 0.76);
  scene.add(hemiLight);

  const softFillLight = new THREE.DirectionalLight('#d4e5f7', 0.46);
  softFillLight.position.set(-3.2, 2.2, 2.8);
  scene.add(softFillLight);

  const rimLight = new THREE.DirectionalLight('#dce8f5', 0.5);
  rimLight.position.set(-2.6, 3.2, -3.4);
  scene.add(rimLight);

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
      const prevHeight = rig.getEffectiveHeight();
      rig.updateAppearance(appearance);
      const nextHeight = rig.getEffectiveHeight();
      if (Math.abs(nextHeight - prevHeight) > 0.015) {
        const frame = getPresetCameraFrame(currentAngle, currentZoom, nextHeight);
        targetCameraPos.copy(frame.position);
        targetLookAt.copy(frame.target);
        transitioningCamera = true;
      }
      requestImmediateRefresh();
    },

    setViewPreset(angle: StudioAnglePreset, zoom: StudioZoomPreset) {
      if (disposed) return;
      currentAngle = angle;
      currentZoom = zoom;
      const frame = getPresetCameraFrame(angle, zoom, rig.getEffectiveHeight());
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
