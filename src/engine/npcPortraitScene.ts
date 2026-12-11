/**
 * Lazy-loaded 3D Low Poly NPC Portrait Scene (Alma & Elara).
 *
 * Reuses createProceduralNpcRig() directly from npcRigBuilder.ts so there is zero
 * duplication of Low Poly geometry, matte PBR materials, idle animation, or diegetic
 * quest/dialogue indicators between the explorable world and dialogue portraits.
 */

import * as THREE from 'three';
import type { NpcDef, NpcIndicatorState } from '../core/narrativeEngine';
import { createProceduralNpcRig, type ProceduralNpcRig } from './npcRigBuilder';
import { createManagedWebGLContext, disposeObject3DTree } from './webglRuntime';

export interface NpcPortraitSceneOptions {
  readonly canvas: HTMLCanvasElement;
  readonly npcDef: NpcDef;
  readonly initialIndicatorState: NpcIndicatorState;
  readonly reducedMotion: boolean;
  readonly onContextLostChange?: (lost: boolean) => void;
}

export interface NpcPortraitSceneController {
  setNpc(npcDef: NpcDef, indicatorState: NpcIndicatorState): void;
  setIndicatorState(state: NpcIndicatorState): void;
  setReducedMotion(reducedMotion: boolean): void;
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

export function createNpcPortraitScene(
  options: NpcPortraitSceneOptions
): NpcPortraitSceneController {
  const { canvas } = options;
  const managed = createManagedWebGLContext(canvas, { alpha: true });
  const { renderer, isSoftwareWebGL } = managed;

  let disposed = false;
  let currentReducedMotion = options.reducedMotion;
  let currentIndicatorState: NpcIndicatorState = options.initialIndicatorState;
  let currentNpcSignature = `${options.npcDef.id}:${JSON.stringify(options.npcDef.palette)}`;

  const scene = new THREE.Scene();
  scene.environment = managed.environmentTexture;
  scene.environmentIntensity = 0.14;

  const width = Math.max(canvas.clientWidth || 168, 112);
  const height = Math.max(canvas.clientHeight || 200, 132);
  renderer.setSize(width, height, false);

  const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 30);
  camera.position.set(0.38, 1.46, 3.12);
  camera.lookAt(0, 1.32, 0);

  // Soft matte studio 3-point lighting matching Aldea Brisa (zero PointLight / glow)
  const keyLight = new THREE.DirectionalLight('#f4ecd8', 1.38);
  keyLight.position.set(2.8, 4.4, 3.6);
  keyLight.castShadow = !isSoftwareWebGL;
  keyLight.shadow.mapSize.set(512, 512);
  keyLight.shadow.bias = -0.0006;
  scene.add(keyLight);

  const hemiLight = new THREE.HemisphereLight('#c5d2e0', '#5a7054', 0.76);
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight('#8da6bc', 0.32);
  rimLight.position.set(-2.6, 2.4, -2.8);
  scene.add(rimLight);

  let pedestal = buildPortraitPedestal(options.npcDef.palette.accentHex);
  scene.add(pedestal);

  let rig: ProceduralNpcRig = createProceduralNpcRig(options.npcDef);
  rig.root.position.set(0, 0, 0);
  rig.setIndicatorState(currentIndicatorState);
  // Orient slightly three-quarter toward camera immediately
  rig.animate(0, true, 0.45, 3.0, 0.016);
  scene.add(rig.root);

  let lastFrameMs = performance.now();
  let elapsed = 0;
  let cancelNextFrame: (() => void) | null = null;
  let contextLost = false;

  const renderSingleFrame = (dt: number) => {
    if (disposed || contextLost) {
      return;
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
    const nextWidth = Math.max(canvas.clientWidth || 168, 112);
    const nextHeight = Math.max(canvas.clientHeight || 200, 132);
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

  // Synchronous initial frame so the Low Poly portrait appears immediately with zero flash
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

      scene.remove(rig.root);
      disposeObject3DTree(rig.root);
      scene.remove(pedestal);
      disposeObject3DTree(pedestal);

      currentNpcSignature = nextSignature;
      pedestal = buildPortraitPedestal(nextDef.palette.accentHex);
      scene.add(pedestal);

      rig = createProceduralNpcRig(nextDef);
      rig.root.position.set(0, 0, 0);
      rig.setIndicatorState(indicatorState);
      rig.animate(elapsed, true, 0.45, 3.0, 0.016);
      scene.add(rig.root);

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
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      scene.remove(rig.root);
      scene.remove(pedestal);
      disposeObject3DTree(scene);
      managed.dispose();
    },
  };
}
