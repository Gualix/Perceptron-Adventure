/**
 * Lazy-Loaded Interactive 3D Viewport Scene for the Admin World Generator Studio (E28).
 *
 * Loaded ONLY via dynamic `import()` when the Admin opens the World Generator tab,
 * keeping 0 KB of Three.js in the cold entry and standard Admin metrics bundles.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { RenderQualityPreset } from '../core/engineBenchmark';
import type { DioramaPalette } from '../core/settings';
import {
  solveGeneratedWorldLayout,
  WORLD_SIZE_SPECS,
  type WorldMapBlueprint,
} from '../core/worldGenerator';
import { ProceduralAssetManager } from './assetManager';
import { createSkyDome, DIORAMA_PALETTE_THEMES } from './dioramaProps';
import { buildGeneratedWorldZone } from './zones/generatedWorldZone';
import type { WorldZoneInstance } from './zones/types';

export interface BlueprintPreviewTelemetry {
  readonly drawCalls: number;
  readonly triangles: number;
  readonly geometries: number;
  readonly instanceCount: number;
  readonly approxSpanX: number;
  readonly approxSpanZ: number;
  readonly withinDrawCallBudget: boolean;
}

export interface BlueprintPreviewController {
  setBlueprint(blueprint: WorldMapBlueprint): void;
  setPalette(palette: DioramaPalette): void;
  setQuality(quality: RenderQualityPreset): void;
  resetCamera(): void;
  dispose(): void;
}

export interface CreateBlueprintPreviewOptions {
  readonly canvas: HTMLCanvasElement;
  readonly initialBlueprint: WorldMapBlueprint;
  readonly initialPalette?: DioramaPalette;
  readonly initialQuality?: RenderQualityPreset;
  readonly reducedMotion?: boolean;
  readonly onTelemetry?: (telemetry: BlueprintPreviewTelemetry) => void;
}

export function createBlueprintPreviewScene(
  options: CreateBlueprintPreviewOptions
): BlueprintPreviewController {
  const {
    canvas,
    initialBlueprint,
    initialPalette = 'adventure',
    initialQuality = 'medium',
    reducedMotion = false,
    onTelemetry,
  } = options;

  let currentPalette: DioramaPalette = initialPalette;
  let currentQuality: RenderQualityPreset = initialQuality;
  let currentBlueprint: WorldMapBlueprint = initialBlueprint;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  let theme = DIORAMA_PALETTE_THEMES[currentPalette];
  scene.fog = new THREE.FogExp2(theme.fogColor, 0.0042);

  const skyDome = createSkyDome(theme);
  scene.add(skyDome.mesh);

  const hemiLight = new THREE.HemisphereLight(theme.hemiSky, theme.hemiGround, 0.88);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(theme.sunColor, 1.55);
  sunLight.position.set(28, 38, 22);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 6;
  sunLight.shadow.camera.far = 140;
  const shadowExtent = 58;
  sunLight.shadow.camera.left = -shadowExtent;
  sunLight.shadow.camera.right = shadowExtent;
  sunLight.shadow.camera.top = shadowExtent;
  sunLight.shadow.camera.bottom = -shadowExtent;
  sunLight.shadow.bias = -0.00025;
  sunLight.shadow.normalBias = 0.048;
  scene.add(sunLight);

  const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.4, 420);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.48;
  controls.minDistance = 10;
  controls.maxDistance = 160;

  const assetManager = new ProceduralAssetManager();
  let activeScopeId: string | null = null;
  let activeZone: WorldZoneInstance | null = null;
  let scopeCounter = 0;
  let approxSpanX = 54;
  let approxSpanZ = 54;

  const fitCameraToBlueprint = (bp: WorldMapBlueprint) => {
    const r = WORLD_SIZE_SPECS[bp.sizeTier].baseRadius;
    camera.position.set(r * 1.15, r * 0.88, r * 1.35);
    controls.target.set(0, 1.4, 0);
    controls.update();
  };

  const rebuildZone = (bp: WorldMapBlueprint) => {
    if (activeZone) {
      scene.remove(activeZone.root);
      activeZone.dispose();
      activeZone = null;
    }
    if (activeScopeId) {
      assetManager.disposeScope(activeScopeId);
      activeScopeId = null;
    }

    scopeCounter += 1;
    const nextScope = `preview_scope_${scopeCounter}`;
    activeScopeId = nextScope;

    const solved = solveGeneratedWorldLayout(bp, ['aldea_brisa_plaza', 'puerto_nube']);
    approxSpanX = solved.approxSpanX;
    approxSpanZ = solved.approxSpanZ;

    activeZone = buildGeneratedWorldZone({
      zoneId: (bp.targetZoneId as never) || 'plaza_ciencia',
      blueprint: bp,
      connectedZones: ['aldea_brisa_plaza', 'puerto_nube'],
      ctx: {
        assetManager,
        scopeId: nextScope,
        theme,
        quality: currentQuality,
        isSoftwareWebGL: false,
      },
    });
    scene.add(activeZone.root);
  };

  const resize = () => {
    const parent = canvas.parentElement;
    const width = Math.max(240, parent?.clientWidth ?? (canvas.clientWidth || 640));
    const height = Math.max(220, parent?.clientHeight ?? (canvas.clientHeight || 400));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };

  const resizeObserver =
    typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
  if (resizeObserver && canvas.parentElement) {
    resizeObserver.observe(canvas.parentElement);
  }

  resize();
  fitCameraToBlueprint(currentBlueprint);
  rebuildZone(currentBlueprint);

  let rafId = 0;
  let disposed = false;
  const clock = new THREE.Clock();
  let lastTelemetryTime = -1;

  const animate = () => {
    if (disposed) return;
    rafId = window.requestAnimationFrame(animate);
    const dt = Math.min(0.05, clock.getDelta());
    const elapsed = clock.elapsedTime;

    controls.update();
    activeZone?.update(dt, elapsed, reducedMotion);
    renderer.render(scene, camera);

    if (onTelemetry && elapsed - lastTelemetryTime > 0.25) {
      lastTelemetryTime = elapsed;
      const drawCalls = renderer.info.render.calls;
      onTelemetry({
        drawCalls,
        triangles: renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        instanceCount: activeZone?.getInstanceCount() ?? 0,
        approxSpanX,
        approxSpanZ,
        withinDrawCallBudget: drawCalls < 150,
      });
    }
  };
  rafId = window.requestAnimationFrame(animate);

  return {
    setBlueprint(nextBlueprint: WorldMapBlueprint): void {
      const sizeChanged = nextBlueprint.sizeTier !== currentBlueprint.sizeTier;
      currentBlueprint = nextBlueprint;
      rebuildZone(nextBlueprint);
      if (sizeChanged) {
        fitCameraToBlueprint(nextBlueprint);
      }
      lastTelemetryTime = -1;
    },
    setPalette(palette: DioramaPalette): void {
      currentPalette = palette;
      theme = DIORAMA_PALETTE_THEMES[palette];
      skyDome.updatePalette(theme);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.set(theme.fogColor);
      }
      hemiLight.color.set(theme.hemiSky);
      hemiLight.groundColor.set(theme.hemiGround);
      sunLight.color.set(theme.sunColor);
      activeZone?.applyPalette(theme);
    },
    setQuality(quality: RenderQualityPreset): void {
      currentQuality = quality;
      activeZone?.applyQuality(quality);
      lastTelemetryTime = -1;
    },
    resetCamera(): void {
      fitCameraToBlueprint(currentBlueprint);
    },
    dispose(): void {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      controls.dispose();
      if (activeZone) {
        scene.remove(activeZone.root);
        activeZone.dispose();
        activeZone = null;
      }
      if (activeScopeId) {
        assetManager.disposeScope(activeScopeId);
        activeScopeId = null;
      }
      skyDome.mesh.geometry.dispose();
      if (skyDome.mesh.material instanceof THREE.Material) {
        skyDome.mesh.material.dispose();
      }
      renderer.dispose();
    },
  };
}
