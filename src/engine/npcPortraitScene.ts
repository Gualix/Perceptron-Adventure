/**
 * Lazy-loaded 3D Low Poly NPC Portrait & Studio Scene.
 *
 * Reuses createProceduralNpcRig() directly from npcRigBuilder.ts so there is zero
 * duplication of Low Poly geometry, matte PBR materials, idle animation, or diegetic
 * quest/dialogue indicators between the explorable world, dialogue portraits, and Admin NPC Studio.
 *
 * Supports two modes:
 * - `'portrait'` (default): tight bust/upper-body framing on a compact stone pedestal.
 * - `'studio'`: full-body framing on a floating Low Poly green sky island with pointer drag
 *   360° orbit rotation, wheel zoom, and Front / 3-4 / Back camera angle presets.
 */

import * as THREE from 'three';
import type { NpcDef, NpcIndicatorState } from '../core/narrativeEngine';
import { createProceduralNpcRig, type ProceduralNpcRig } from './npcRigBuilder';
import {
  buildSharedFloatingIslandPedestal,
  configureStudioShadows,
} from './studioPedestal';
import { createManagedWebGLContext, disposeObject3DTree } from './webglRuntime';

export type NpcStudioCameraAngle = 'front' | 'threeQuarter' | 'back';

export interface NpcPortraitSceneOptions {
  readonly canvas: HTMLCanvasElement;
  readonly npcDef: NpcDef;
  readonly initialIndicatorState: NpcIndicatorState;
  readonly reducedMotion: boolean;
  readonly stageMode?: 'portrait' | 'studio';
  readonly initialAngle?: NpcStudioCameraAngle;
  readonly initialZoom?: number;
  readonly onContextLostChange?: (lost: boolean) => void;
}

export interface NpcPortraitSceneController {
  setNpc(npcDef: NpcDef, indicatorState: NpcIndicatorState): void;
  setIndicatorState(state: NpcIndicatorState): void;
  setReducedMotion(reducedMotion: boolean): void;
  setCameraAngle(angle: NpcStudioCameraAngle): void;
  setZoom(zoom: number): void;
  resetView(): void;
  dispose(): void;
}

function buildPortraitPedestal(accentHex: string): THREE.Group {
  const pedestal = new THREE.Group();
  pedestal.name = 'NpcPortraitPedestal';

  const stoneBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.78, 0.14, 9),
    new THREE.MeshStandardMaterial({
      color: '#7c848c',
      roughness: 0.9,
      metalness: 0.04,
      flatShading: true,
    })
  );
  stoneBase.position.y = -0.1;
  stoneBase.receiveShadow = true;
  pedestal.add(stoneBase);

  const rimCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.68, 0.06, 9),
    new THREE.MeshStandardMaterial({
      color: accentHex,
      roughness: 0.86,
      metalness: 0.04,
      flatShading: true,
    })
  );
  rimCap.position.y = -0.03;
  rimCap.receiveShadow = true;
  pedestal.add(rimCap);

  return pedestal;
}

function hideWorldShadowInStudio(rigRoot: THREE.Group, isStudio: boolean): void {
  if (!isStudio) return;
  rigRoot.traverse((node) => {
    if (node.name.endsWith(':WorldContactShadow')) {
      node.visible = false;
    }
  });
}

function resolveAngleYaw(angle: NpcStudioCameraAngle): number {
  if (angle === 'back') return Math.PI;
  if (angle === 'threeQuarter') return -0.52;
  return 0;
}

export function createNpcPortraitScene(
  options: NpcPortraitSceneOptions
): NpcPortraitSceneController {
  const { canvas } = options;
  const stageMode = options.stageMode ?? 'portrait';
  const isStudio = stageMode === 'studio';
  const managed = createManagedWebGLContext(canvas, { alpha: true });
  const { renderer, isSoftwareWebGL } = managed;

  let disposed = false;
  let currentReducedMotion = options.reducedMotion;
  let currentIndicatorState: NpcIndicatorState = options.initialIndicatorState;
  let currentNpcSignature = `${options.npcDef.id}:${JSON.stringify(options.npcDef.palette)}`;

  let targetYaw = resolveAngleYaw(options.initialAngle ?? 'front');
  let currentYaw = targetYaw;
  let targetZoom = Math.min(1.75, Math.max(0.75, options.initialZoom ?? 1.0));
  let currentZoom = targetZoom;

  const scene = new THREE.Scene();
  scene.environment = managed.environmentTexture;
  scene.environmentIntensity = isStudio ? 0.18 : 0.14;

  const width = Math.max(canvas.clientWidth || (isStudio ? 420 : 168), 112);
  const height = Math.max(canvas.clientHeight || (isStudio ? 480 : 200), 132);
  renderer.setSize(width, height, false);

  const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);

  // Soft matte studio 3-point lighting matching Aldea Brisa (zero PointLight / glow)
  const keyLight = new THREE.DirectionalLight('#fff2da', isStudio ? 1.44 : 1.38);
  keyLight.position.set(3.2, 5.2, 4.0);
  configureStudioShadows(keyLight, { isSoftwareWebGL, isPortrait: !isStudio });
  scene.add(keyLight);

  const hemiLight = new THREE.HemisphereLight(
    '#d0e3f7',
    '#627858',
    isStudio ? 0.76 : 0.76
  );
  scene.add(hemiLight);

  const softFillLight = new THREE.DirectionalLight('#cde0f5', isStudio ? 0.4 : 0.28);
  softFillLight.position.set(-3.0, 2.0, 2.6);
  scene.add(softFillLight);

  const rimLight = new THREE.DirectionalLight('#9ab8d6', 0.38);
  rimLight.position.set(-2.8, 2.8, -3.2);
  scene.add(rimLight);

  const stageRoot = new THREE.Group();
  stageRoot.name = 'NpcStageRoot';
  scene.add(stageRoot);

  let pedestal: THREE.Group = isStudio
    ? buildSharedFloatingIslandPedestal('NpcStudioFloatingIsland')
    : buildPortraitPedestal(options.npcDef.palette.accentHex);
  stageRoot.add(pedestal);

  let rig: ProceduralNpcRig = createProceduralNpcRig(options.npcDef);
  hideWorldShadowInStudio(rig.root, isStudio);
  rig.root.position.set(0, 0, 0);
  rig.setIndicatorState(currentIndicatorState);
  rig.animate(0, true, 0.45, 3.0, 0.016);
  stageRoot.add(rig.root);

  const applyCameraFraming = () => {
    const heightDelta = Math.max(-0.28, Math.min(0.42, rig.effectiveHeight - 1.5));
    if (isStudio) {
      const dist = (4.65 + Math.max(0, heightDelta * 0.9)) / currentZoom;
      const camY = 1.06 + heightDelta * 0.52 + (currentZoom - 1) * 0.24;
      const lookY = 0.84 + heightDelta * 0.56 + (currentZoom - 1) * 0.28;
      camera.position.set(0, camY, dist);
      camera.lookAt(0, lookY, 0);
    } else {
      const headFocusY = 1.32 + heightDelta * 0.85;
      camera.position.set(0.38, headFocusY + 0.14, 3.12);
      camera.lookAt(0, headFocusY, 0);
    }
  };
  applyCameraFraming();

  // Interactive pointer drag & wheel zoom in studio mode
  let isDragging = false;
  let lastPointerX = 0;

  const onPointerDown = (event: PointerEvent) => {
    if (!isStudio) return;
    isDragging = true;
    lastPointerX = event.clientX;
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // Ignore synthetic events
    }
  };

  const onPointerMove = (event: PointerEvent) => {
    if (!isStudio || !isDragging) return;
    const dx = event.clientX - lastPointerX;
    lastPointerX = event.clientX;
    targetYaw += dx * 0.011;
  };

  const onPointerUp = (event: PointerEvent) => {
    if (!isStudio || !isDragging) return;
    isDragging = false;
    try {
      canvas.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore synthetic events
    }
  };

  const onWheel = (event: WheelEvent) => {
    if (!isStudio) return;
    event.preventDefault();
    const delta = event.deltaY > 0 ? -0.08 : 0.08;
    targetZoom = Math.min(1.65, Math.max(0.8, targetZoom + delta));
  };

  if (isStudio) {
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
  }

  let lastFrameMs = performance.now();
  let elapsed = 0;
  let cancelNextFrame: (() => void) | null = null;
  let contextLost = false;

  const renderSingleFrame = (dt: number) => {
    if (disposed || contextLost) {
      return;
    }
    if (isStudio) {
      const lerpFactor = currentReducedMotion ? 1 : Math.min(1, dt * 9);
      currentYaw += (targetYaw - currentYaw) * lerpFactor;
      currentZoom += (targetZoom - currentZoom) * lerpFactor;
      stageRoot.rotation.y = currentYaw;
      stageRoot.position.y = currentReducedMotion ? 0 : Math.sin(elapsed * 1.45) * 0.035;
      applyCameraFraming();
    }
    rig.animate(elapsed, currentReducedMotion, 0.45, 3.0, dt);
    renderer.render(scene, camera);
  };

  const tick = () => {
    if (disposed) {
      return;
    }
    const now = performance.now();
    const dt = Math.min(Math.max((now - lastFrameMs) / 1000, 0.001), 0.1);
    lastFrameMs = now;
    elapsed += dt;
    renderSingleFrame(dt);
    cancelNextFrame = managed.scheduleNextFrame(tick);
  };

  const handleResize = () => {
    if (disposed) {
      return;
    }
    const nextWidth = Math.max(canvas.clientWidth || (isStudio ? 420 : 168), 112);
    const nextHeight = Math.max(canvas.clientHeight || (isStudio ? 480 : 200), 132);
    camera.aspect = nextWidth / nextHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(nextWidth, nextHeight, false);
    renderSingleFrame(0.016);
  };

  const resizeObserver =
    typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => handleResize())
      : null;
  resizeObserver?.observe(canvas);

  const handleContextLost = (event: Event) => {
    event.preventDefault();
    contextLost = true;
    options.onContextLostChange?.(true);
  };

  const handleContextRestored = () => {
    contextLost = false;
    options.onContextLostChange?.(false);
    handleResize();
  };

  canvas.addEventListener('webglcontextlost', handleContextLost, false);
  canvas.addEventListener('webglcontextrestored', handleContextRestored, false);

  renderSingleFrame(0.016);
  lastFrameMs = performance.now();
  cancelNextFrame = managed.scheduleNextFrame(tick);

  return {
    setNpc(nextDef: NpcDef, indicatorState: NpcIndicatorState) {
      if (disposed) {
        return;
      }
      currentIndicatorState = indicatorState;
      const nextSignature = `${nextDef.id}:${JSON.stringify(nextDef.palette)}`;
      if (nextSignature === currentNpcSignature) {
        rig.setIndicatorState(indicatorState);
        renderSingleFrame(0.016);
        return;
      }

      stageRoot.remove(rig.root);
      disposeObject3DTree(rig.root);
      if (!isStudio) {
        stageRoot.remove(pedestal);
        disposeObject3DTree(pedestal);
        pedestal = buildPortraitPedestal(nextDef.palette.accentHex);
        stageRoot.add(pedestal);
      }

      currentNpcSignature = nextSignature;
      rig = createProceduralNpcRig(nextDef);
      hideWorldShadowInStudio(rig.root, isStudio);
      rig.root.position.set(0, 0, 0);
      rig.setIndicatorState(indicatorState);
      rig.animate(elapsed, true, 0.45, 3.0, 0.016);
      stageRoot.add(rig.root);
      applyCameraFraming();

      renderSingleFrame(0.016);
    },

    setIndicatorState(state: NpcIndicatorState) {
      if (disposed) {
        return;
      }
      currentIndicatorState = state;
      rig.setIndicatorState(state);
      renderSingleFrame(0.016);
    },

    setReducedMotion(reducedMotion: boolean) {
      if (disposed) {
        return;
      }
      currentReducedMotion = reducedMotion;
      renderSingleFrame(0.016);
    },

    setCameraAngle(angle: NpcStudioCameraAngle) {
      if (disposed) return;
      targetYaw = resolveAngleYaw(angle);
      renderSingleFrame(0.016);
    },

    setZoom(zoom: number) {
      if (disposed) return;
      targetZoom = Math.min(1.65, Math.max(0.8, zoom));
      renderSingleFrame(0.016);
    },

    resetView() {
      if (disposed) return;
      targetYaw = 0;
      targetZoom = 1.0;
      renderSingleFrame(0.016);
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
      resizeObserver?.disconnect();
      if (isStudio) {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', onPointerUp);
        canvas.removeEventListener('wheel', onWheel);
      }
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      stageRoot.remove(rig.root);
      stageRoot.remove(pedestal);
      disposeObject3DTree(scene);
      managed.dispose();
    },
  };
}
