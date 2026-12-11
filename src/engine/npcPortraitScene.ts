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

/**
 * Floating Low Poly green sky island plinth matching the Character Creator stage
 * (strict matte PBR: roughness >= 0.84, metalness <= 0.06, zero emissive).
 */
function buildFloatingIslandPedestal(): THREE.Group {
  const island = new THREE.Group();
  island.name = 'NpcStudioFloatingIsland';

  const grassMat = new THREE.MeshStandardMaterial({
    color: '#6ec03c',
    roughness: 0.88,
    metalness: 0.04,
    flatShading: true,
  });
  const grassEdgeMat = new THREE.MeshStandardMaterial({
    color: '#58a62e',
    roughness: 0.9,
    metalness: 0.04,
    flatShading: true,
  });
  const dirtMat = new THREE.MeshStandardMaterial({
    color: '#8e5a38',
    roughness: 0.92,
    metalness: 0.03,
    flatShading: true,
  });
  const rockMat = new THREE.MeshStandardMaterial({
    color: '#7b8794',
    roughness: 0.9,
    metalness: 0.05,
    flatShading: true,
  });
  const flowerMat = new THREE.MeshStandardMaterial({
    color: '#f5d962',
    roughness: 0.85,
    metalness: 0.02,
    flatShading: true,
  });

  // Top grass plateau (10-sided faceted slab)
  const grassTop = new THREE.Mesh(
    new THREE.CylinderGeometry(1.42, 1.38, 0.16, 10),
    grassMat
  );
  grassTop.position.y = -0.08;
  grassTop.receiveShadow = true;
  island.add(grassTop);

  // Darker grass lip overhang
  const grassLip = new THREE.Mesh(
    new THREE.CylinderGeometry(1.38, 1.24, 0.14, 10),
    grassEdgeMat
  );
  grassLip.position.y = -0.22;
  grassLip.receiveShadow = true;
  island.add(grassLip);

  // Tapered Low Poly dirt/cliff underside
  const underside = new THREE.Mesh(new THREE.ConeGeometry(1.22, 0.86, 8), dirtMat);
  underside.rotation.x = Math.PI;
  underside.position.y = -0.71;
  island.add(underside);

  // Accent rocks on the grass rim
  const rockOffsets: readonly [number, number, number, number][] = [
    [-0.95, 0.05, 0.48, 0.2],
    [0.98, 0.04, 0.36, 0.17],
    [0.72, 0.03, -0.78, 0.15],
  ];
  for (const [rx, ry, rz, rScale] of rockOffsets) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rScale, 0), rockMat);
    rock.position.set(rx, ry, rz);
    rock.scale.set(1.2, 0.72, 1.0);
    rock.rotation.set(0.3, rx * 2.1, 0.1);
    rock.castShadow = true;
    rock.receiveShadow = true;
    island.add(rock);
  }

  // Tiny Low Poly meadow flowers & grass tufts
  const tuftOffsets: readonly [number, number][] = [
    [-0.78, 0.72],
    [0.82, 0.64],
    [-0.96, -0.45],
    [0.52, 0.96],
  ];
  for (const [tx, tz] of tuftOffsets) {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 4), grassEdgeMat);
    tuft.position.set(tx, 0.07, tz);
    island.add(tuft);

    const bloom = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), flowerMat);
    bloom.position.set(tx + 0.04, 0.12, tz - 0.03);
    island.add(bloom);
  }

  return island;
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

  const camera = new THREE.PerspectiveCamera(isStudio ? 34 : 34, width / height, 0.1, 40);

  const applyCameraFraming = () => {
    if (isStudio) {
      const dist = 4.6 / currentZoom;
      const camY = 1.08 + (currentZoom - 1) * 0.22;
      const lookY = 0.86 + (currentZoom - 1) * 0.26;
      camera.position.set(0, camY, dist);
      camera.lookAt(0, lookY, 0);
    } else {
      camera.position.set(0.38, 1.46, 3.12);
      camera.lookAt(0, 1.32, 0);
    }
  };
  applyCameraFraming();

  // Soft matte studio 3-point lighting matching Aldea Brisa (zero PointLight / glow)
  const keyLight = new THREE.DirectionalLight('#f8f0dc', isStudio ? 1.46 : 1.38);
  keyLight.position.set(3.2, 5.2, 4.2);
  keyLight.castShadow = !isSoftwareWebGL;
  keyLight.shadow.mapSize.set(isStudio ? 1024 : 512, isStudio ? 1024 : 512);
  keyLight.shadow.bias = -0.0006;
  scene.add(keyLight);

  const hemiLight = new THREE.HemisphereLight(
    '#d6e6f8',
    '#5e7652',
    isStudio ? 0.84 : 0.76
  );
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight('#9ab8d6', 0.38);
  rimLight.position.set(-2.8, 2.8, -3.2);
  scene.add(rimLight);

  const stageRoot = new THREE.Group();
  stageRoot.name = 'NpcStageRoot';
  scene.add(stageRoot);

  let pedestal: THREE.Group = isStudio
    ? buildFloatingIslandPedestal()
    : buildPortraitPedestal(options.npcDef.palette.accentHex);
  stageRoot.add(pedestal);

  let rig: ProceduralNpcRig = createProceduralNpcRig(options.npcDef);
  rig.root.position.set(0, 0, 0);
  rig.setIndicatorState(currentIndicatorState);
  rig.animate(0, true, 0.45, 3.0, 0.016);
  stageRoot.add(rig.root);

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
      rig.root.position.set(0, 0, 0);
      rig.setIndicatorState(indicatorState);
      rig.animate(elapsed, true, 0.45, 3.0, 0.016);
      stageRoot.add(rig.root);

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
