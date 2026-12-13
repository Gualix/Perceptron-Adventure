/**
 * Lazy-Loaded Interactive 3D Viewport Scene for PERCEPTRON World Studio.
 *
 * Loaded ONLY via dynamic `import()` when the Admin opens World Studio,
 * keeping 0 KB of Three.js in the cold entry and standard Admin metrics bundles.
 *
 * Features:
 * - Perspective, Orthographic (isometric), and Top-Down camera projections with smooth damping
 * - Software-WebGL detection & GPU fence-paced loop for glitch-free rendering on all hardware
 * - Live 4-layer visibility toggles (terrain, vegetation, structures, gameplay)
 * - Toggleable 1 m surface-draped terrain grid overlay (+1 DC when enabled, 0 leaks)
 * - Raycasted 3D circular terrain reticle + live hover elevation/surface inspection
 * - Real-time X/Y/Z axis gizmo projection & FPS/draw-call telemetry
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { RenderQualityPreset } from '../core/engineBenchmark';
import {
  createAdaptivePerformanceState,
  resolveAdaptivePerformance,
  stepAdaptivePerformanceState,
  type AdaptivePerformanceState,
} from '../core/adaptivePerformance';
import type { DioramaPalette } from '../core/settings';
import {
  computeGeneratedGroundHeight,
  computeGeneratedGroundSlope,
  getRiverProximity,
  inverseWorldToUnitDisk,
  isPointNearAnyPath,
  solveGeneratedWorldLayout,
  WORLD_SIZE_SPECS,
  type SolvedGeneratedWorldLayout,
  type WorldMapBlueprint,
  type WorldReliefStamp,
  type WorldReliefStampMode,
} from '../core/worldGenerator';
import {
  DEFAULT_WORLD_STUDIO_LAYERS,
  type WorldStudioCameraMode,
  type WorldStudioLayerVisibility,
  type WorldStudioNavMode,
  type WorldStudioTerrainInspection,
} from '../core/worldStudioState';
import {
  applyAtmospherePreferences,
  createInitialWeatherState,
  evaluateWorldAtmosphere,
  stepWeatherState,
  type AtmosphereEvaluation,
  type AtmospherePreferences,
  type DiurnalPeriod,
  type WeatherCondition,
  type WeatherSimulationState,
} from '../core/weatherSystem';
import { ProceduralAssetManager } from './assetManager';
import { createSkyDome, DIORAMA_PALETTE_THEMES } from './dioramaProps';
import {
  createParticlePerformanceState,
  stepParticlePerformanceState,
  type ParticlePerformanceState,
} from '../core/particlePerformance';
import type {
  WorldBiomeKind,
  WorldInteriorModuleOverrides,
} from '../../packages/contracts/src/index';
import {
  computeInteriorVariantStructuralKey,
  DEFAULT_INTERIOR_VARIANT_SEED,
  resolveCozyInteriorVariant,
  type InteriorArchetypeId,
} from '../core/cozyInteriorThemes';
import { createWeatherParticleSystem } from './weatherParticleSystem';
import { buildAldeaBrisaCasaZone } from './zones/aldeaBrisaCasaZone';
import { buildGeneratedWorldZone } from './zones/generatedWorldZone';
import type { WorldZoneInstance } from './zones/types';

export interface BlueprintPreviewTelemetry {
  readonly drawCalls: number;
  readonly triangles: number;
  readonly geometries: number;
  readonly instanceCount: number;
  readonly approxSpanX: number;
  readonly approxSpanZ: number;
  readonly fps: number;
  readonly withinDrawCallBudget: boolean;
  readonly timeOfDayHours: number;
  readonly formattedTime: string;
  readonly diurnalPeriod: DiurnalPeriod;
  readonly weatherCondition: WeatherCondition;
  readonly fogFactor: number;
  readonly rainFactor: number;
}

export interface CameraAxisProjection2D {
  readonly x: { readonly dx: number; readonly dy: number; readonly z: number };
  readonly y: { readonly dx: number; readonly dy: number; readonly z: number };
  readonly z: { readonly dx: number; readonly dy: number; readonly z: number };
}

export interface SculptBrushConfig {
  readonly enabled: boolean;
  readonly mode: WorldReliefStampMode;
  readonly radiusMeters: number;
  readonly intensity: number;
}

export interface WorldStudioInteriorPreviewConfig {
  readonly enabled: boolean;
  readonly archetype: InteriorArchetypeId;
  readonly seed: number;
  readonly followBiome?: boolean;
  readonly biome?: WorldBiomeKind | null;
  readonly modules?: Partial<WorldInteriorModuleOverrides> | null;
}

export interface BlueprintPreviewController {
  setBlueprint(blueprint: WorldMapBlueprint): void;
  setPalette(palette: DioramaPalette): void;
  setAtmospherePreferences(
    patch: Partial<AtmospherePreferences>,
    snapTransition?: boolean
  ): void;
  setQuality(quality: RenderQualityPreset): void;
  setLayers(layers: WorldStudioLayerVisibility): void;
  setGridVisible(visible: boolean): void;
  setCameraMode(mode: WorldStudioCameraMode): void;
  setNavMode(mode: WorldStudioNavMode): void;
  setReticleConfig(visible: boolean, radiusMeters: number): void;
  setSculptConfig(config: SculptBrushConfig): void;
  setInteriorPreview(config: WorldStudioInteriorPreviewConfig): void;
  zoomBy(factor: number): void;
  frameAll(): void;
  resetCamera(): void;
  dispose(): void;
}

export interface CreateBlueprintPreviewOptions {
  readonly canvas: HTMLCanvasElement;
  readonly initialBlueprint: WorldMapBlueprint;
  readonly initialPalette?: DioramaPalette;
  readonly initialAtmosphere?: Partial<AtmospherePreferences>;
  readonly initialQuality?: RenderQualityPreset;
  readonly initialLayers?: WorldStudioLayerVisibility;
  readonly initialGridVisible?: boolean;
  readonly initialCameraMode?: WorldStudioCameraMode;
  readonly initialReticleVisible?: boolean;
  readonly initialReticleRadius?: number;
  readonly initialSculptConfig?: SculptBrushConfig;
  readonly initialInteriorPreview?: WorldStudioInteriorPreviewConfig;
  readonly reducedMotion?: boolean;
  readonly onTelemetry?: (telemetry: BlueprintPreviewTelemetry) => void;
  readonly onCameraAxes?: (axes: CameraAxisProjection2D) => void;
  readonly onInspectPoint?: (point: WorldStudioTerrainInspection | null) => void;
  readonly onSculptStamp?: (stamp: WorldReliefStamp) => void;
}

// Reusable scratch math objects (0 per-frame allocations)
const _invCamQuat = new THREE.Quaternion();
const _axisX = new THREE.Vector3();
const _axisY = new THREE.Vector3();
const _axisZ = new THREE.Vector3();
const _camOffset = new THREE.Vector3();
const _rayMouse = new THREE.Vector2();
const _atmoSunDir = new THREE.Vector3();
const _atmoSkyTop = new THREE.Color();
const _atmoSkyMid = new THREE.Color();
const _atmoSkyBot = new THREE.Color();
const _atmoFogCol = new THREE.Color();
const _atmoSunCol = new THREE.Color();
const _atmoHemiSky = new THREE.Color();
const _atmoHemiGround = new THREE.Color();
const _atmoRimCol = new THREE.Color();
const _atmoBounceCol = new THREE.Color();
const _atmoGlowCol = new THREE.Color();
const _atmoPalScratch = new THREE.Color();

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') {
    return true;
  }
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

/**
 * Builds a single-draw-call 1 m grid draped across the non-circular island surface,
 * highlighting major 5 m lines slightly brighter than minor 1 m lines.
 */
function buildDrapedOneMeterGrid(
  blueprint: WorldMapBlueprint,
  approxSpanX: number,
  approxSpanZ: number
): THREE.LineSegments {
  const halfX = Math.ceil(approxSpanX * 0.52);
  const halfZ = Math.ceil(approxSpanZ * 0.52);
  const positions: number[] = [];
  const colors: number[] = [];

  const minorR = 0.85;
  const minorG = 0.94;
  const minorB = 1.0;
  const majorR = 1.0;
  const majorG = 1.0;
  const majorB = 1.0;

  const inside = (x: number, z: number) =>
    inverseWorldToUnitDisk(blueprint, x, z).r <= 0.985;

  const pushSeg = (x0: number, z0: number, x1: number, z1: number, isMajor: boolean) => {
    const y0 = computeGeneratedGroundHeight(blueprint, x0, z0) + 0.065;
    const y1 = computeGeneratedGroundHeight(blueprint, x1, z1) + 0.065;
    positions.push(x0, y0, z0, x1, y1, z1);
    const r = isMajor ? majorR : minorR;
    const g = isMajor ? majorG : minorG;
    const b = isMajor ? majorB : minorB;
    colors.push(r, g, b, r, g, b);
  };

  // Lines along Z (constant X every 1 m)
  for (let x = -halfX; x <= halfX; x += 1) {
    const isMajor = x % 5 === 0;
    for (let z = -halfZ; z < halfZ; z += 1) {
      if (inside(x, z) && inside(x, z + 1)) {
        pushSeg(x, z, x, z + 1, isMajor);
      }
    }
  }

  // Lines along X (constant Z every 1 m)
  for (let z = -halfZ; z <= halfZ; z += 1) {
    const isMajor = z % 5 === 0;
    for (let x = -halfX; x < halfX; x += 1) {
      if (inside(x, z) && inside(x + 1, z)) {
        pushSeg(x, z, x + 1, z, isMajor);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

  const mat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });

  const grid = new THREE.LineSegments(geo, mat);
  grid.name = 'studio_one_meter_grid';
  grid.renderOrder = 2;
  return grid;
}

interface TerrainReticleHandle {
  readonly group: THREE.Group;
  setColor(hex: number): void;
  updateTransform(
    blueprint: WorldMapBlueprint,
    cx: number,
    cz: number,
    radius: number
  ): void;
  dispose(): void;
}

function createTerrainBrushReticle(): TerrainReticleHandle {
  const group = new THREE.Group();
  group.name = 'studio_terrain_reticle';

  const segments = 48;
  const ringPositions = new Float32Array((segments + 1) * 3);
  const ringGeo = new THREE.BufferGeometry();
  ringGeo.setAttribute('position', new THREE.BufferAttribute(ringPositions, 3));

  const ringMat = new THREE.LineDashedMaterial({
    color: 0xffffff,
    dashSize: 0.42,
    gapSize: 0.24,
    transparent: true,
    opacity: 0.92,
    depthTest: true,
  });
  const ringLine = new THREE.Line(ringGeo, ringMat);
  ringLine.renderOrder = 5;

  const crossPositions = new Float32Array(4 * 3);
  const crossGeo = new THREE.BufferGeometry();
  crossGeo.setAttribute('position', new THREE.BufferAttribute(crossPositions, 3));
  const crossMat = new THREE.LineBasicMaterial({
    color: 0xe2f5ff,
    transparent: true,
    opacity: 0.85,
    depthTest: true,
  });
  const crossLines = new THREE.LineSegments(crossGeo, crossMat);
  crossLines.renderOrder = 5;

  group.add(ringLine, crossLines);

  const updateTransform = (
    blueprint: WorldMapBlueprint,
    cx: number,
    cz: number,
    radius: number
  ) => {
    const r = Math.max(1.2, Math.min(12, radius));
    const rAttr = ringGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i <= segments; i += 1) {
      const a = (i / segments) * Math.PI * 2;
      const px = cx + Math.cos(a) * r;
      const pz = cz + Math.sin(a) * r;
      const py = computeGeneratedGroundHeight(blueprint, px, pz) + 0.14;
      rAttr.setXYZ(i, px, py, pz);
    }
    rAttr.needsUpdate = true;
    ringLine.computeLineDistances();

    const cAttr = crossGeo.getAttribute('position') as THREE.BufferAttribute;
    const crossHalf = r * 0.92;
    cAttr.setXYZ(
      0,
      cx - crossHalf,
      computeGeneratedGroundHeight(blueprint, cx - crossHalf, cz) + 0.14,
      cz
    );
    cAttr.setXYZ(
      1,
      cx + crossHalf,
      computeGeneratedGroundHeight(blueprint, cx + crossHalf, cz) + 0.14,
      cz
    );
    cAttr.setXYZ(
      2,
      cx,
      computeGeneratedGroundHeight(blueprint, cx, cz - crossHalf) + 0.14,
      cz - crossHalf
    );
    cAttr.setXYZ(
      3,
      cx,
      computeGeneratedGroundHeight(blueprint, cx, cz + crossHalf) + 0.14,
      cz + crossHalf
    );
    cAttr.needsUpdate = true;
  };

  return {
    group,
    setColor(hex: number): void {
      ringMat.color.setHex(hex);
      crossMat.color.setHex(hex);
    },
    updateTransform,
    dispose(): void {
      ringGeo.dispose();
      ringMat.dispose();
      crossGeo.dispose();
      crossMat.dispose();
    },
  };
}

const SCULPT_BRUSH_RETICLE_HEX: Readonly<Record<WorldReliefStampMode, number>> = {
  raise: 0x6ee787,
  lower: 0xf58a7a,
  smooth: 0x7cc4fa,
  flatten: 0xf3cf6a,
};

export function createBlueprintPreviewScene(
  options: CreateBlueprintPreviewOptions
): BlueprintPreviewController {
  const {
    canvas,
    initialBlueprint,
    initialPalette = 'adventure',
    initialAtmosphere,
    initialQuality = 'medium',
    initialLayers = DEFAULT_WORLD_STUDIO_LAYERS,
    initialGridVisible = false,
    initialCameraMode = 'perspective',
    initialReticleVisible = true,
    initialReticleRadius = 4.2,
    initialSculptConfig = {
      enabled: false,
      mode: 'raise',
      radiusMeters: 4.5,
      intensity: 0.55,
    },
    initialInteriorPreview = {
      enabled: false,
      archetype: 'home',
      seed: DEFAULT_INTERIOR_VARIANT_SEED,
    },
    reducedMotion = false,
    onTelemetry,
    onCameraAxes,
    onInspectPoint,
    onSculptStamp,
  } = options;

  const isSoftwareGl = detectSoftwareWebGL();

  let currentPalette: DioramaPalette = initialPalette;
  let currentQuality: RenderQualityPreset = initialQuality;
  let currentBlueprint: WorldMapBlueprint = initialBlueprint;
  let currentLayers: WorldStudioLayerVisibility = { ...initialLayers };
  let gridVisible = initialGridVisible;
  let cameraMode: WorldStudioCameraMode = initialCameraMode;
  let currentNavMode: WorldStudioNavMode = 'select';
  let reticleVisible = initialReticleVisible;
  let reticleRadius = initialReticleRadius;
  let sculptConfig: SculptBrushConfig = { ...initialSculptConfig };
  let interiorPreview: WorldStudioInteriorPreviewConfig = { ...initialInteriorPreview };
  let reticlePos = { x: -3.2, z: 2.8 };
  let ambientParticlesEnabled = initialAtmosphere?.ambientParticlesEnabled ?? true;
  let weatherState: WeatherSimulationState = createInitialWeatherState(
    initialAtmosphere ?? {
      timeCycleMode: 'fixed',
      fixedTimeHour: 13.5,
      weatherMode: 'clear',
      ambientParticlesEnabled: true,
    },
    0x51839c71
  );
  let lastAtmosphereEval: AtmosphereEvaluation = evaluateWorldAtmosphere(weatherState, {
    biome: initialBlueprint.biome,
    ambientParticlesEnabled,
    baseFogDensity: 0.0024,
  });

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = !isSoftwareGl;

  let adaptivePerfState: AdaptivePerformanceState = createAdaptivePerformanceState();
  let appliedPixelRatio = -1;
  let appliedShadowMapSize = 2048;
  let studioShadowDirty = true;
  let lastStudioAtmoKey = '';

  const scene = new THREE.Scene();
  let theme = DIORAMA_PALETTE_THEMES[currentPalette];
  scene.fog = new THREE.FogExp2(theme.fogColor, 0.0024);

  const skyDome = createSkyDome(theme);
  scene.add(skyDome.mesh);

  const hemiLight = new THREE.HemisphereLight(theme.hemiSky, theme.hemiGround, 0.9);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(theme.sunColor, 1.55);
  sunLight.position.set(28, 38, 22);
  sunLight.castShadow = !isSoftwareGl;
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

  const rimLight = new THREE.DirectionalLight(theme.rimColor, 0.32);
  rimLight.position.set(-24, 12, -22);
  scene.add(rimLight);

  const underBounceLight = new THREE.DirectionalLight('#f5a658', 0.48);
  underBounceLight.castShadow = false;
  underBounceLight.position.set(-19, -8.6, -17);
  scene.add(underBounceLight);

  const weatherParticles = createWeatherParticleSystem(
    currentQuality,
    isSoftwareGl,
    0x39b1c205
  );
  scene.add(weatherParticles.group);
  let particlePerfState: ParticlePerformanceState = createParticlePerformanceState({
    isMobileViewport: typeof window !== 'undefined' && window.innerWidth < 768,
    isSoftwareWebGL: isSoftwareGl,
    reducedMotion,
  });

  const applyStudioAdaptiveResolution = (forceShadowRebuild = false) => {
    const resolved = resolveAdaptivePerformance(adaptivePerfState, {
      preset: currentQuality,
      devicePixelRatio: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
      isSoftwareWebGL: isSoftwareGl,
    });
    if (Math.abs(resolved.effectivePixelRatio - appliedPixelRatio) > 0.005) {
      appliedPixelRatio = resolved.effectivePixelRatio;
      renderer.setPixelRatio(resolved.effectivePixelRatio);
    }
    const wantShadows = !isSoftwareGl && resolved.shadowMapSize > 0;
    sunLight.castShadow = wantShadows;
    if (
      wantShadows &&
      (forceShadowRebuild || resolved.shadowMapSize !== appliedShadowMapSize)
    ) {
      appliedShadowMapSize = resolved.shadowMapSize;
      sunLight.shadow.mapSize.set(resolved.shadowMapSize, resolved.shadowMapSize);
      sunLight.shadow.map?.dispose();
      sunLight.shadow.map = null;
      studioShadowDirty = true;
    }
    return resolved;
  };

  const resolveInteriorEffectiveBiome = (): WorldBiomeKind | null =>
    interiorPreview.followBiome === false
      ? null
      : (interiorPreview.biome ?? currentBlueprint.biome);

  const applyStudioAtmosphere = (force = false) => {
    const interiorAtmoTag = interiorPreview.enabled
      ? `${interiorPreview.archetype}:${resolveInteriorEffectiveBiome() ?? 'fixed'}`
      : 'ext';
    const atmoKey = `${currentBlueprint.biome}|${currentPalette}|${interiorAtmoTag}|${currentLayers.atmosphere ? 1 : 0}|${ambientParticlesEnabled ? 1 : 0}|${weatherState.timeOfDayHours.toFixed(3)}|${weatherState.fogFactor.toFixed(3)}|${weatherState.rainFactor.toFixed(3)}|${weatherState.windStrength.toFixed(3)}`;
    if (!force && atmoKey === lastStudioAtmoKey) {
      return;
    }
    lastStudioAtmoKey = atmoKey;
    studioShadowDirty = true;

    const evaluation = evaluateWorldAtmosphere(weatherState, {
      biome: currentBlueprint.biome,
      ambientParticlesEnabled: ambientParticlesEnabled && currentLayers.atmosphere,
      baseFogDensity: 0.0024,
    });
    lastAtmosphereEval = evaluation;

    if (interiorPreview.enabled && interiorZone) {
      const interiorBias = interiorZone.getInteriorLightingBias?.() ?? null;
      const golden = evaluation.diurnal.goldenFactor;
      const night = evaluation.diurnal.nightFactor;

      sunLight.position.set(-10.5, 17.5, -13.5);
      sunLight.shadow.bias = -0.00045;
      sunLight.shadow.normalBias = 0.058;
      _atmoSunCol.set(interiorBias?.sunTint ?? '#ffdfb0');
      _atmoPalScratch.set(theme.sunColor);
      _atmoSunCol.lerp(_atmoPalScratch, 0.25);
      if (golden > 0.05) {
        _atmoPalScratch.set('#ffc578');
        _atmoSunCol.lerp(_atmoPalScratch, golden * 0.32);
      }
      sunLight.color.copy(_atmoSunCol);
      sunLight.intensity = theme.sunIntensity * (1.06 - night * 0.28 + golden * 0.08);

      _atmoHemiSky.set('#fff2dc');
      _atmoPalScratch.set(theme.hemiSky);
      _atmoHemiSky.lerp(_atmoPalScratch, 0.28);
      hemiLight.color.copy(_atmoHemiSky);
      hemiLight.groundColor.set(interiorBias?.bounceGround ?? '#9b673f');
      hemiLight.intensity = Math.max(0.76, theme.hemiIntensity * (1.05 - night * 0.12));

      rimLight.position.set(-13.5, 7.5, 4.5);
      rimLight.color.set('#ffc27a');
      rimLight.intensity = 0.34 + night * 0.14 + golden * 0.08;

      underBounceLight.position.set(2.5, -9.5, 3.5);
      underBounceLight.color.set(interiorBias?.bounceGround ?? '#c88d5c');
      underBounceLight.intensity = 0.16;

      if (scene.fog instanceof THREE.FogExp2) {
        _atmoFogCol.set('#efe3ce');
        scene.fog.color.copy(_atmoFogCol);
        scene.fog.density = 0.0014;
      }

      _atmoSunDir.set(
        evaluation.diurnal.lightDirection[0],
        evaluation.diurnal.lightDirection[1],
        evaluation.diurnal.lightDirection[2]
      );
      _atmoSkyBot.setRGB(
        evaluation.skyBottom.r,
        evaluation.skyBottom.g,
        evaluation.skyBottom.b
      );
      const overcast = Math.max(evaluation.rainFactor, evaluation.fogFactor);
      skyDome.updatePalette(theme);
      interiorZone.updateSolarLighting?.(
        _atmoSunDir,
        _atmoSunCol,
        _atmoSkyBot,
        _atmoFogCol,
        golden,
        overcast
      );
      return;
    }

    sunLight.shadow.bias = -0.00025;
    sunLight.shadow.normalBias = 0.048;

    if (!currentLayers.atmosphere) {
      skyDome.updatePalette(theme);
      sunLight.position.set(28, 38, 22);
      sunLight.color.set(theme.sunColor);
      sunLight.intensity = 1.55;
      hemiLight.color.set(theme.hemiSky);
      hemiLight.groundColor.set(theme.hemiGround);
      hemiLight.intensity = 0.9;
      rimLight.color.set(theme.rimColor);
      rimLight.intensity = 0.32;
      underBounceLight.position.set(-19, -8.6, -17);
      underBounceLight.color.set('#f5a658');
      underBounceLight.intensity = 0.46;
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.set(theme.fogColor);
        scene.fog.density = 0.0024;
      }
      _atmoSunDir.set(28, 38, 22).normalize();
      _atmoSunCol.set(theme.sunColor);
      _atmoSkyBot.set(theme.skyBottom);
      _atmoFogCol.set(theme.fogColor);
      activeZone?.updateSolarLighting?.(
        _atmoSunDir,
        _atmoSunCol,
        _atmoSkyBot,
        _atmoFogCol,
        0.25
      );
      return;
    }

    const palMix =
      currentPalette === 'adventure'
        ? 0.14
        : (currentPalette === 'frost' ? 0.32 : 0.26) *
          (1 - evaluation.diurnal.nightFactor * 0.52);

    _atmoSunCol.setRGB(
      evaluation.sunColor.r,
      evaluation.sunColor.g,
      evaluation.sunColor.b
    );
    _atmoPalScratch.set(theme.sunColor);
    _atmoSunCol.lerp(_atmoPalScratch, palMix);

    _atmoHemiSky.setRGB(evaluation.hemiSky.r, evaluation.hemiSky.g, evaluation.hemiSky.b);
    _atmoPalScratch.set(theme.hemiSky);
    _atmoHemiSky.lerp(_atmoPalScratch, palMix);

    _atmoHemiGround.setRGB(
      evaluation.hemiGround.r,
      evaluation.hemiGround.g,
      evaluation.hemiGround.b
    );
    _atmoPalScratch.set(theme.hemiGround);
    _atmoHemiGround.lerp(_atmoPalScratch, palMix * 0.65);

    _atmoRimCol.setRGB(
      evaluation.rimColor.r,
      evaluation.rimColor.g,
      evaluation.rimColor.b
    );
    _atmoBounceCol.setRGB(
      evaluation.bounceColor.r,
      evaluation.bounceColor.g,
      evaluation.bounceColor.b
    );

    _atmoSkyTop.setRGB(evaluation.skyTop.r, evaluation.skyTop.g, evaluation.skyTop.b);
    _atmoSkyMid.setRGB(evaluation.skyMid.r, evaluation.skyMid.g, evaluation.skyMid.b);
    _atmoSkyBot.setRGB(
      evaluation.skyBottom.r,
      evaluation.skyBottom.g,
      evaluation.skyBottom.b
    );
    _atmoFogCol.setRGB(
      evaluation.fogColor.r,
      evaluation.fogColor.g,
      evaluation.fogColor.b
    );
    _atmoGlowCol.setRGB(evaluation.sunGlow.r, evaluation.sunGlow.g, evaluation.sunGlow.b);

    if (palMix > 0.01) {
      _atmoPalScratch.set(theme.skyTop);
      _atmoSkyTop.lerp(_atmoPalScratch, palMix * 0.55);
      _atmoPalScratch.set(theme.skyMid);
      _atmoSkyMid.lerp(_atmoPalScratch, palMix * 0.55);
      _atmoPalScratch.set(theme.skyBottom);
      _atmoSkyBot.lerp(_atmoPalScratch, palMix * 0.55);
      _atmoPalScratch.set(theme.fogColor);
      _atmoFogCol.lerp(_atmoPalScratch, palMix * 0.5);
    }

    _atmoSunDir.set(
      evaluation.diurnal.lightDirection[0],
      evaluation.diurnal.lightDirection[1],
      evaluation.diurnal.lightDirection[2]
    );

    const lightSpan = Math.max(
      42,
      WORLD_SIZE_SPECS[currentBlueprint.sizeTier].baseRadius * 1.45
    );
    sunLight.position.set(
      _atmoSunDir.x * lightSpan,
      Math.max(12, _atmoSunDir.y * lightSpan),
      _atmoSunDir.z * lightSpan
    );
    sunLight.color.copy(_atmoSunCol);
    sunLight.intensity = 1.52 * evaluation.sunIntensityFactor;

    hemiLight.color.copy(_atmoHemiSky);
    hemiLight.groundColor.copy(_atmoHemiGround);
    hemiLight.intensity = 0.88 * evaluation.hemiIntensityFactor;

    rimLight.position.set(
      -_atmoSunDir.x * lightSpan * 0.72,
      14,
      -_atmoSunDir.z * lightSpan * 0.72
    );
    rimLight.color.copy(_atmoRimCol);
    rimLight.intensity = evaluation.rimIntensity;

    underBounceLight.position.set(
      evaluation.diurnal.bouncePosition[0],
      evaluation.diurnal.bouncePosition[1],
      evaluation.diurnal.bouncePosition[2]
    );
    underBounceLight.color.copy(_atmoBounceCol);
    underBounceLight.intensity = evaluation.bounceIntensity;

    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(_atmoFogCol);
      scene.fog.density = evaluation.fogDensity * 0.85;
    }

    const starVis =
      evaluation.diurnal.starFactor *
      Math.max(0, 1 - evaluation.fogFactor * 0.72 - evaluation.rainFactor * 0.85);

    skyDome.updateSolarAtmosphere(
      _atmoSkyTop,
      _atmoSkyMid,
      _atmoSkyBot,
      _atmoSunDir,
      _atmoGlowCol,
      evaluation.diurnal.goldenFactor,
      starVis
    );

    activeZone?.updateSolarLighting?.(
      _atmoSunDir,
      _atmoSunCol,
      _atmoSkyBot,
      _atmoFogCol,
      evaluation.diurnal.goldenFactor
    );
  };

  const perspectiveCamera = new THREE.PerspectiveCamera(42, 16 / 9, 0.4, 440);
  const orthoCamera = new THREE.OrthographicCamera(-40, 40, 24, -24, 0.4, 440);
  let activeCamera: THREE.PerspectiveCamera | THREE.OrthographicCamera =
    cameraMode === 'orthographic' ? orthoCamera : perspectiveCamera;

  const controls = new OrbitControls(activeCamera, canvas);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.minDistance = 10;
  controls.maxDistance = 175;
  controls.minZoom = 0.4;
  controls.maxZoom = 3.2;

  // Smooth camera transition targets (canceled on user OrbitControls 'start')
  let transitionActive = false;
  const transitionCamPos = new THREE.Vector3();
  const transitionTarget = new THREE.Vector3();
  controls.addEventListener('start', () => {
    transitionActive = false;
  });

  const assetManager = new ProceduralAssetManager();
  let activeScopeId: string | null = null;
  let activeZone: WorldZoneInstance | null = null;
  let interiorScopeId: string | null = null;
  let interiorZone: WorldZoneInstance | null = null;
  let activeLayout: SolvedGeneratedWorldLayout | null = null;
  let activeTerrainMesh: THREE.Object3D | null = null;
  let gridOverlay: THREE.LineSegments | null = null;
  let scopeCounter = 0;
  let approxSpanX = 54;
  let approxSpanZ = 54;

  const reticle = createTerrainBrushReticle();
  reticle.group.visible = reticleVisible;
  reticle.setColor(
    sculptConfig.enabled ? SCULPT_BRUSH_RETICLE_HEX[sculptConfig.mode] : 0xffffff
  );
  scene.add(reticle.group);

  const syncOrbitMouseButtons = () => {
    if (sculptConfig.enabled && currentNavMode === 'select') {
      controls.mouseButtons.LEFT = null as unknown as THREE.MOUSE;
      controls.mouseButtons.RIGHT = THREE.MOUSE.ROTATE;
      controls.mouseButtons.MIDDLE = THREE.MOUSE.PAN;
    } else if (currentNavMode === 'pan') {
      controls.mouseButtons.LEFT = THREE.MOUSE.PAN;
      controls.mouseButtons.RIGHT = THREE.MOUSE.ROTATE;
      controls.mouseButtons.MIDDLE = THREE.MOUSE.DOLLY;
    } else {
      controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
      controls.mouseButtons.RIGHT = THREE.MOUSE.PAN;
      controls.mouseButtons.MIDDLE = THREE.MOUSE.DOLLY;
    }
  };
  syncOrbitMouseButtons();

  let viewportWidth = 640;
  let viewportHeight = 420;

  const updateOrthoFrustum = (radius: number) => {
    const aspect = Math.max(0.4, viewportWidth / Math.max(1, viewportHeight));
    const frustumHalfH = Math.max(18, radius * 1.18);
    orthoCamera.left = -frustumHalfH * aspect;
    orthoCamera.right = frustumHalfH * aspect;
    orthoCamera.top = frustumHalfH;
    orthoCamera.bottom = -frustumHalfH;
    orthoCamera.updateProjectionMatrix();
  };

  const computePresetCameraPose = (
    bp: WorldMapBlueprint,
    mode: WorldStudioCameraMode
  ): { pos: THREE.Vector3; target: THREE.Vector3 } => {
    if (interiorPreview.enabled) {
      if (mode === 'top') {
        return {
          pos: new THREE.Vector3(0, 14.5, 0.05),
          target: new THREE.Vector3(0, 0.8, -0.5),
        };
      }
      return {
        pos: new THREE.Vector3(5.2, 5.1, 7.6),
        target: new THREE.Vector3(-0.35, 1.35, -0.55),
      };
    }
    const r = WORLD_SIZE_SPECS[bp.sizeTier].baseRadius;
    if (mode === 'top') {
      return {
        pos: new THREE.Vector3(0, r * 2.35, 0.05),
        target: new THREE.Vector3(0, 1.0, 0),
      };
    }
    if (mode === 'orthographic') {
      return {
        pos: new THREE.Vector3(r * 1.35, r * 1.15, r * 1.35),
        target: new THREE.Vector3(0, 1.2, 0),
      };
    }
    return {
      pos: new THREE.Vector3(r * 1.44, r * 1.12, r * 1.56),
      target: new THREE.Vector3(0, 1.1, 0),
    };
  };

  const applyCameraPoseImmediate = (
    bp: WorldMapBlueprint,
    mode: WorldStudioCameraMode
  ) => {
    const pose = computePresetCameraPose(bp, mode);
    perspectiveCamera.position.copy(pose.pos);
    orthoCamera.position.copy(pose.pos);
    orthoCamera.zoom = 1;
    updateOrthoFrustum(WORLD_SIZE_SPECS[bp.sizeTier].baseRadius);
    controls.target.copy(pose.target);
    controls.update();
    transitionActive = false;
  };

  const scheduleCameraPose = (bp: WorldMapBlueprint, mode: WorldStudioCameraMode) => {
    const pose = computePresetCameraPose(bp, mode);
    transitionCamPos.copy(pose.pos);
    transitionTarget.copy(pose.target);
    transitionActive = true;
  };

  const rebuildGridOverlay = (bp: WorldMapBlueprint) => {
    if (gridOverlay) {
      scene.remove(gridOverlay);
      gridOverlay.geometry.dispose();
      if (gridOverlay.material instanceof THREE.Material) {
        gridOverlay.material.dispose();
      }
      gridOverlay = null;
    }
    gridOverlay = buildDrapedOneMeterGrid(bp, approxSpanX, approxSpanZ);
    gridOverlay.visible = gridVisible;
    scene.add(gridOverlay);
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
    activeLayout = solved;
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
        isSoftwareWebGL: isSoftwareGl,
      },
    });
    activeZone.setLayerVisibility?.(currentLayers);
    activeZone.root.visible = !interiorPreview.enabled;
    scene.add(activeZone.root);

    activeTerrainMesh =
      activeZone.root.getObjectByName('generated_terrain_surface') ?? null;

    rebuildGridOverlay(bp);
    if (gridOverlay) {
      gridOverlay.visible =
        !interiorPreview.enabled && gridVisible && currentLayers.terrain;
    }
    reticle.group.visible =
      !interiorPreview.enabled && reticleVisible && currentLayers.terrain;
    reticle.updateTransform(bp, reticlePos.x, reticlePos.z, reticleRadius);
    updateOrthoFrustum(
      interiorPreview.enabled ? 8.5 : WORLD_SIZE_SPECS[bp.sizeTier].baseRadius
    );
  };

  const disposeInteriorPreviewZone = () => {
    if (interiorZone) {
      scene.remove(interiorZone.root);
      interiorZone.dispose();
      interiorZone = null;
    }
    if (interiorScopeId) {
      assetManager.disposeScope(interiorScopeId);
      interiorScopeId = null;
    }
  };

  const syncInteriorPreviewState = (reframeCamera: boolean) => {
    if (!interiorPreview.enabled) {
      disposeInteriorPreviewZone();
      if (activeZone) {
        activeZone.root.visible = true;
      }
      if (gridOverlay) {
        gridOverlay.visible = gridVisible && currentLayers.terrain;
      }
      reticle.group.visible = reticleVisible && currentLayers.terrain;
      controls.minDistance = 10;
      controls.maxDistance = 175;
      sunLight.shadow.camera.left = -shadowExtent;
      sunLight.shadow.camera.right = shadowExtent;
      sunLight.shadow.camera.top = shadowExtent;
      sunLight.shadow.camera.bottom = -shadowExtent;
      sunLight.shadow.camera.updateProjectionMatrix();
      updateOrthoFrustum(WORLD_SIZE_SPECS[currentBlueprint.sizeTier].baseRadius);
      applyStudioAtmosphere();
      if (reframeCamera) {
        scheduleCameraPose(currentBlueprint, cameraMode);
      }
      return;
    }

    const effectiveBiome = resolveInteriorEffectiveBiome();
    const desiredVariant = resolveCozyInteriorVariant(
      interiorPreview.archetype,
      interiorPreview.seed,
      interiorPreview.modules ?? null,
      effectiveBiome
    );
    const desiredStructuralKey = computeInteriorVariantStructuralKey(desiredVariant);

    if (
      !interiorZone ||
      interiorZone.getInteriorStructuralKey?.() !== desiredStructuralKey
    ) {
      disposeInteriorPreviewZone();
      scopeCounter += 1;
      const nextIntScope = `preview_interior_scope_${scopeCounter}`;
      interiorScopeId = nextIntScope;
      interiorZone = buildAldeaBrisaCasaZone({
        assetManager,
        scopeId: nextIntScope,
        theme,
        quality: currentQuality,
        isSoftwareWebGL: isSoftwareGl,
        interiorArchetype: interiorPreview.archetype,
        interiorVariantSeed: interiorPreview.seed,
        interiorBiome: effectiveBiome,
        interiorModuleOverrides: interiorPreview.modules ?? null,
      });
      scene.add(interiorZone.root);
    } else {
      if (interiorZone.getInteriorArchetype?.() !== interiorPreview.archetype) {
        interiorZone.setInteriorArchetype?.(interiorPreview.archetype);
      }
      if (interiorZone.getInteriorBiome?.() !== effectiveBiome) {
        interiorZone.setInteriorBiome?.(effectiveBiome);
      }
    }

    if (activeZone) {
      activeZone.root.visible = false;
    }
    if (gridOverlay) {
      gridOverlay.visible = false;
    }
    reticle.group.visible = false;
    controls.minDistance = 4.2;
    controls.maxDistance = 24;
    const interiorShadowExtent = 18;
    sunLight.shadow.camera.left = -interiorShadowExtent;
    sunLight.shadow.camera.right = interiorShadowExtent;
    sunLight.shadow.camera.top = interiorShadowExtent;
    sunLight.shadow.camera.bottom = -interiorShadowExtent;
    sunLight.shadow.camera.updateProjectionMatrix();
    updateOrthoFrustum(8.5);
    applyStudioAtmosphere();
    if (reframeCamera) {
      scheduleCameraPose(currentBlueprint, cameraMode);
    }
    interiorZone?.updateCameraView?.(activeCamera.position, controls.target);
  };

  // Throttled pointer hover raycasting + direct click/drag relief sculpting
  const raycaster = new THREE.Raycaster();
  let lastRaycastMs = 0;
  let isSculptDragging = false;
  let activeSculptPointerId: number | null = null;
  let lastSculptStampPos = { x: 0, z: 0 };
  let flattenTargetY = 0;

  const raycastTerrainPoint = (event: PointerEvent): THREE.Vector3 | null => {
    if (!activeTerrainMesh || !currentLayers.terrain) {
      return null;
    }
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    _rayMouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    _rayMouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(_rayMouse, activeCamera);
    const hits = raycaster.intersectObject(activeTerrainMesh, false);
    return hits.length > 0 ? hits[0].point : null;
  };

  const emitSculptStampAt = (pt: THREE.Vector3) => {
    if (!onSculptStamp) return;
    const clampedRadius = Math.max(
      1.5,
      Math.min(16, Number(sculptConfig.radiusMeters.toFixed(2)))
    );
    const magnitude = Math.max(
      0.22,
      Math.min(2.6, Number((0.35 + sculptConfig.intensity * 1.65).toFixed(2)))
    );
    const delta = sculptConfig.mode === 'lower' ? -magnitude : magnitude;
    const stamp: WorldReliefStamp = {
      x: Number(pt.x.toFixed(2)),
      z: Number(pt.z.toFixed(2)),
      radius: clampedRadius,
      delta,
      mode: sculptConfig.mode,
      ...(sculptConfig.mode === 'flatten'
        ? { targetHeight: Number(flattenTargetY.toFixed(2)) }
        : {}),
    };
    lastSculptStampPos = { x: pt.x, z: pt.z };
    onSculptStamp(stamp);
  };

  const handlePointerDown = (event: PointerEvent) => {
    if (
      interiorPreview.enabled ||
      event.button !== 0 ||
      !sculptConfig.enabled ||
      currentNavMode !== 'select' ||
      !onSculptStamp
    ) {
      return;
    }
    const pt = raycastTerrainPoint(event);
    if (!pt) return;
    isSculptDragging = true;
    activeSculptPointerId = event.pointerId;
    flattenTargetY = pt.y;
    reticlePos = { x: pt.x, z: pt.z };
    if (reticleVisible) {
      reticle.group.visible = true;
      reticle.updateTransform(currentBlueprint, pt.x, pt.z, reticleRadius);
    }
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic pointer events in tests may not support capture
    }
    emitSculptStampAt(pt);
  };

  const handlePointerMove = (event: PointerEvent) => {
    if (interiorPreview.enabled || !activeTerrainMesh || !currentLayers.terrain) {
      return;
    }
    const now = performance.now();
    if (!isSculptDragging && now - lastRaycastMs < 40) {
      return;
    }
    if (isSculptDragging && now - lastRaycastMs < 55) {
      return;
    }
    lastRaycastMs = now;

    const pt = raycastTerrainPoint(event);
    if (pt) {
      reticlePos = { x: pt.x, z: pt.z };
      if (reticleVisible) {
        reticle.group.visible = true;
        reticle.updateTransform(currentBlueprint, pt.x, pt.z, reticleRadius);
      }

      if (isSculptDragging && event.pointerId === activeSculptPointerId) {
        const dragStep = Math.max(1.4, sculptConfig.radiusMeters * 0.44);
        const moved = Math.hypot(
          pt.x - lastSculptStampPos.x,
          pt.z - lastSculptStampPos.z
        );
        if (moved >= dragStep) {
          emitSculptStampAt(pt);
        }
      }

      if (onInspectPoint) {
        const slope = computeGeneratedGroundSlope(currentBlueprint, pt.x, pt.z);
        const riverProx = getRiverProximity(currentBlueprint, pt.x, pt.z);
        const onPath = activeLayout
          ? isPointNearAnyPath(activeLayout.paths, pt.x, pt.z)
          : false;
        const surface: WorldStudioTerrainInspection['surface'] = riverProx.inChannel
          ? 'river'
          : onPath
            ? 'path'
            : slope > 0.64
              ? 'cliff'
              : 'ground';
        onInspectPoint({
          x: Number(pt.x.toFixed(1)),
          y: Number(pt.y.toFixed(2)),
          z: Number(pt.z.toFixed(1)),
          slope: Number(slope.toFixed(2)),
          surface,
        });
      }
    }
  };

  const endSculptDrag = (event?: PointerEvent) => {
    if (!isSculptDragging) return;
    if (event && activeSculptPointerId !== null) {
      try {
        canvas.releasePointerCapture(activeSculptPointerId);
      } catch {
        // Ignore if not captured
      }
    }
    isSculptDragging = false;
    activeSculptPointerId = null;
  };

  const handlePointerLeave = () => {
    if (!isSculptDragging) {
      onInspectPoint?.(null);
    }
  };

  canvas.addEventListener('pointerdown', handlePointerDown);
  canvas.addEventListener('pointermove', handlePointerMove, { passive: true });
  canvas.addEventListener('pointerup', endSculptDrag, { passive: true });
  canvas.addEventListener('pointercancel', endSculptDrag, { passive: true });
  canvas.addEventListener('pointerleave', handlePointerLeave, { passive: true });

  const resize = () => {
    const parent = canvas.parentElement;
    viewportWidth = Math.max(240, parent?.clientWidth ?? (canvas.clientWidth || 640));
    viewportHeight = Math.max(220, parent?.clientHeight ?? (canvas.clientHeight || 420));
    renderer.setSize(viewportWidth, viewportHeight, false);
    perspectiveCamera.aspect = viewportWidth / viewportHeight;
    perspectiveCamera.updateProjectionMatrix();
    updateOrthoFrustum(WORLD_SIZE_SPECS[currentBlueprint.sizeTier].baseRadius);
  };

  const resizeObserver =
    typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
  if (resizeObserver && canvas.parentElement) {
    resizeObserver.observe(canvas.parentElement);
  }

  resize();
  applyStudioAdaptiveResolution(true);
  applyCameraPoseImmediate(currentBlueprint, cameraMode);
  rebuildZone(currentBlueprint);
  if (interiorPreview.enabled) {
    syncInteriorPreviewState(false);
  }
  applyStudioAtmosphere(true);
  renderer.shadowMap.needsUpdate = sunLight.castShadow;
  studioShadowDirty = false;
  renderer.render(scene, activeCamera);

  let frameHandle = 0;
  let disposed = false;
  const clock = new THREE.Clock();
  let lastTelemetryTime = -1;
  let lastAxesEmitTime = -1;
  let fpsFrameCount = 0;
  let fpsWindowStart = performance.now();
  let measuredFps = 60;

  const emitCameraAxes = () => {
    if (!onCameraAxes) return;
    _invCamQuat.copy(activeCamera.quaternion).invert();
    _axisX.set(1, 0, 0).applyQuaternion(_invCamQuat);
    _axisY.set(0, 1, 0).applyQuaternion(_invCamQuat);
    _axisZ.set(0, 0, 1).applyQuaternion(_invCamQuat);
    onCameraAxes({
      x: { dx: _axisX.x, dy: -_axisX.y, z: _axisX.z },
      y: { dx: _axisY.x, dy: -_axisY.y, z: _axisY.z },
      z: { dx: _axisZ.x, dy: -_axisZ.y, z: _axisZ.z },
    });
  };
  emitCameraAxes();

  const afterSoftwareDraw = (cb: () => void) => {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          frameHandle = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameHandle = window.setTimeout(cb, 80);
        }
      };
      frameHandle = window.setTimeout(poll, 5);
      return;
    }
    frameHandle = window.setTimeout(cb, 80);
  };

  const animate = () => {
    if (disposed) return;
    const dt = Math.min(0.05, clock.getDelta());
    const elapsed = clock.elapsedTime;

    if (transitionActive) {
      const lambda = 7.5;
      activeCamera.position.x = THREE.MathUtils.damp(
        activeCamera.position.x,
        transitionCamPos.x,
        lambda,
        dt
      );
      activeCamera.position.y = THREE.MathUtils.damp(
        activeCamera.position.y,
        transitionCamPos.y,
        lambda,
        dt
      );
      activeCamera.position.z = THREE.MathUtils.damp(
        activeCamera.position.z,
        transitionCamPos.z,
        lambda,
        dt
      );
      controls.target.x = THREE.MathUtils.damp(
        controls.target.x,
        transitionTarget.x,
        lambda,
        dt
      );
      controls.target.y = THREE.MathUtils.damp(
        controls.target.y,
        transitionTarget.y,
        lambda,
        dt
      );
      controls.target.z = THREE.MathUtils.damp(
        controls.target.z,
        transitionTarget.z,
        lambda,
        dt
      );
      if (
        activeCamera.position.distanceToSquared(transitionCamPos) < 0.04 &&
        controls.target.distanceToSquared(transitionTarget) < 0.01
      ) {
        activeCamera.position.copy(transitionCamPos);
        controls.target.copy(transitionTarget);
        transitionActive = false;
      }
    }

    controls.update();
    weatherState = stepWeatherState(weatherState, dt, reducedMotion);
    applyStudioAtmosphere(false);
    adaptivePerfState = stepAdaptivePerformanceState(
      adaptivePerfState,
      dt * 1000,
      isSoftwareGl
    );
    const adaptiveRes = applyStudioAdaptiveResolution(false);
    particlePerfState = stepParticlePerformanceState(particlePerfState, dt * 1000, {
      isMobileViewport: typeof window !== 'undefined' && window.innerWidth < 768,
      isSoftwareWebGL: isSoftwareGl,
      reducedMotion,
    });

    weatherParticles.update({
      dt,
      elapsedSec: elapsed,
      anchorX: 0,
      anchorZ: 0,
      areaRadius: Math.max(16, Math.min(34, Math.max(approxSpanX, approxSpanZ) * 0.44)),
      rainFactor: currentLayers.atmosphere ? lastAtmosphereEval.visualRainFactor : 0,
      windStrength: lastAtmosphereEval.windStrength,
      fireflyIntensity: currentLayers.atmosphere
        ? lastAtmosphereEval.fireflyIntensity
        : 0,
      plazaDustIntensity: currentLayers.atmosphere
        ? lastAtmosphereEval.plazaDustIntensity
        : 0,
      densityScale: particlePerfState.densityScale * adaptiveRes.particleScale,
      visible:
        !interiorPreview.enabled && currentLayers.atmosphere && activeZone !== null,
      reducedMotion,
      groundHeightAt: (x, z) => computeGeneratedGroundHeight(currentBlueprint, x, z),
    });
    if (interiorPreview.enabled && interiorZone) {
      interiorZone.update(dt, elapsed, reducedMotion);
      interiorZone.updateCameraView?.(activeCamera.position, controls.target);
    } else {
      activeZone?.update(dt, elapsed, reducedMotion);
    }
    if (studioShadowDirty && sunLight.castShadow) {
      renderer.shadowMap.needsUpdate = true;
      studioShadowDirty = false;
    }
    renderer.render(scene, activeCamera);

    fpsFrameCount += 1;
    const nowMs = performance.now();
    if (nowMs - fpsWindowStart >= 500) {
      const rawFps = (fpsFrameCount * 1000) / Math.max(1, nowMs - fpsWindowStart);
      measuredFps = isSoftwareGl
        ? Math.max(1, Math.min(60, Math.round(rawFps)))
        : Math.max(1, Math.min(144, Math.round(rawFps)));
      fpsFrameCount = 0;
      fpsWindowStart = nowMs;
    }

    if (onCameraAxes && elapsed - lastAxesEmitTime > 0.06) {
      lastAxesEmitTime = elapsed;
      emitCameraAxes();
    }

    if (onTelemetry && elapsed - lastTelemetryTime > 0.25) {
      lastTelemetryTime = elapsed;
      const drawCalls = renderer.info.render.calls;
      onTelemetry({
        drawCalls,
        triangles: renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        instanceCount:
          (interiorPreview.enabled ? interiorZone : activeZone)?.getInstanceCount() ?? 0,
        approxSpanX,
        approxSpanZ,
        fps: measuredFps,
        withinDrawCallBudget: drawCalls < 150,
        timeOfDayHours: Number(weatherState.timeOfDayHours.toFixed(2)),
        formattedTime: lastAtmosphereEval.diurnal.formattedTime,
        diurnalPeriod: lastAtmosphereEval.diurnal.period,
        weatherCondition: lastAtmosphereEval.condition,
        fogFactor: Number(lastAtmosphereEval.fogFactor.toFixed(2)),
        rainFactor: Number(lastAtmosphereEval.rainFactor.toFixed(2)),
      });
    }

    if (isSoftwareGl) {
      afterSoftwareDraw(animate);
    } else {
      frameHandle = window.requestAnimationFrame(animate);
    }
  };

  if (isSoftwareGl) {
    frameHandle = window.setTimeout(animate, 16);
  } else {
    frameHandle = window.requestAnimationFrame(animate);
  }

  return {
    setBlueprint(nextBlueprint: WorldMapBlueprint): void {
      const sizeChanged = nextBlueprint.sizeTier !== currentBlueprint.sizeTier;
      const biomeChanged = nextBlueprint.biome !== currentBlueprint.biome;
      const exteriorChanged =
        JSON.stringify({ ...nextBlueprint, interiorKit: null }) !==
        JSON.stringify({ ...currentBlueprint, interiorKit: null });
      currentBlueprint = nextBlueprint;
      if (exteriorChanged) {
        rebuildZone(nextBlueprint);
        if (sizeChanged && !interiorPreview.enabled) {
          scheduleCameraPose(nextBlueprint, cameraMode);
        }
      }
      if (
        interiorPreview.enabled &&
        biomeChanged &&
        interiorPreview.followBiome !== false
      ) {
        syncInteriorPreviewState(false);
      }
      if (exteriorChanged || biomeChanged) {
        applyStudioAtmosphere(true);
        renderer.shadowMap.needsUpdate = sunLight.castShadow;
        studioShadowDirty = false;
        renderer.render(scene, activeCamera);
        lastTelemetryTime = -1;
      }
    },
    setPalette(palette: DioramaPalette): void {
      currentPalette = palette;
      theme = DIORAMA_PALETTE_THEMES[palette];
      activeZone?.applyPalette(theme);
      interiorZone?.applyPalette(theme);
      applyStudioAtmosphere(true);
    },
    setAtmospherePreferences(
      patch: Partial<AtmospherePreferences>,
      snapTransition = false
    ): void {
      if (patch.ambientParticlesEnabled !== undefined) {
        ambientParticlesEnabled = patch.ambientParticlesEnabled;
      }
      weatherState = applyAtmospherePreferences(
        weatherState,
        patch,
        snapTransition || reducedMotion
      );
      applyStudioAtmosphere(true);
      lastTelemetryTime = -1;
    },
    setQuality(quality: RenderQualityPreset): void {
      currentQuality = quality;
      adaptivePerfState = createAdaptivePerformanceState();
      applyStudioAdaptiveResolution(true);
      weatherParticles.applyQuality(quality, isSoftwareGl);
      activeZone?.applyQuality(quality);
      interiorZone?.applyQuality(quality);
      studioShadowDirty = true;
      lastTelemetryTime = -1;
    },
    setLayers(layers: WorldStudioLayerVisibility): void {
      currentLayers = { ...layers };
      activeZone?.setLayerVisibility?.(currentLayers);
      applyStudioAtmosphere(true);
      studioShadowDirty = true;
      if (gridOverlay) {
        gridOverlay.visible =
          !interiorPreview.enabled && gridVisible && currentLayers.terrain;
      }
      if (!currentLayers.terrain || interiorPreview.enabled) {
        reticle.group.visible = false;
      } else {
        reticle.group.visible = reticleVisible;
      }
      lastTelemetryTime = -1;
    },
    setGridVisible(visible: boolean): void {
      gridVisible = visible;
      if (gridOverlay) {
        gridOverlay.visible =
          !interiorPreview.enabled && gridVisible && currentLayers.terrain;
      }
      lastTelemetryTime = -1;
    },
    setCameraMode(mode: WorldStudioCameraMode): void {
      if (mode === cameraMode) {
        scheduleCameraPose(currentBlueprint, mode);
        return;
      }
      const prevPos = activeCamera.position.clone();
      cameraMode = mode;
      activeCamera = mode === 'orthographic' ? orthoCamera : perspectiveCamera;
      activeCamera.position.copy(prevPos);
      if (activeCamera === orthoCamera) {
        orthoCamera.zoom = 1;
        updateOrthoFrustum(
          interiorPreview.enabled
            ? 8.5
            : WORLD_SIZE_SPECS[currentBlueprint.sizeTier].baseRadius
        );
      }
      controls.object = activeCamera;
      controls.update();
      scheduleCameraPose(currentBlueprint, mode);
      emitCameraAxes();
    },
    setNavMode(mode: WorldStudioNavMode): void {
      currentNavMode = mode;
      syncOrbitMouseButtons();
    },
    setReticleConfig(visible: boolean, radiusMeters: number): void {
      reticleVisible = visible;
      reticleRadius = radiusMeters;
      reticle.group.visible =
        !interiorPreview.enabled && visible && currentLayers.terrain;
      reticle.updateTransform(
        currentBlueprint,
        reticlePos.x,
        reticlePos.z,
        reticleRadius
      );
    },
    setSculptConfig(config: SculptBrushConfig): void {
      sculptConfig = { ...config };
      reticle.setColor(
        sculptConfig.enabled ? SCULPT_BRUSH_RETICLE_HEX[sculptConfig.mode] : 0xffffff
      );
      syncOrbitMouseButtons();
    },
    setInteriorPreview(config: WorldStudioInteriorPreviewConfig): void {
      const modeChanged = config.enabled !== interiorPreview.enabled;
      const changed =
        modeChanged ||
        config.archetype !== interiorPreview.archetype ||
        config.seed !== interiorPreview.seed ||
        (config.followBiome ?? true) !== (interiorPreview.followBiome ?? true) ||
        (config.biome ?? null) !== (interiorPreview.biome ?? null) ||
        JSON.stringify(config.modules ?? null) !==
          JSON.stringify(interiorPreview.modules ?? null);
      if (!changed) {
        return;
      }
      interiorPreview = {
        enabled: config.enabled,
        archetype: config.archetype,
        seed: config.seed,
        followBiome: config.followBiome ?? true,
        biome: config.biome ?? null,
        modules: config.modules ? { ...config.modules } : null,
      };
      syncInteriorPreviewState(modeChanged);
      applyStudioAtmosphere(true);
      renderer.shadowMap.needsUpdate = sunLight.castShadow;
      studioShadowDirty = false;
      renderer.render(scene, activeCamera);
      lastTelemetryTime = -1;
    },
    zoomBy(factor: number): void {
      transitionActive = false;
      if (activeCamera === orthoCamera) {
        orthoCamera.zoom = Math.max(0.45, Math.min(3.0, orthoCamera.zoom / factor));
        orthoCamera.updateProjectionMatrix();
        return;
      }
      _camOffset.copy(activeCamera.position).sub(controls.target);
      const minDist = interiorPreview.enabled ? 4.2 : 10;
      const maxDist = interiorPreview.enabled ? 24 : 165;
      const nextLen = Math.max(minDist, Math.min(maxDist, _camOffset.length() * factor));
      _camOffset.setLength(nextLen);
      activeCamera.position.copy(controls.target).add(_camOffset);
      controls.update();
    },
    frameAll(): void {
      if (interiorPreview.enabled) {
        transitionCamPos.set(5.2, 5.1, 7.6);
        transitionTarget.set(-0.35, 1.35, -0.55);
        transitionActive = true;
        return;
      }
      const r = WORLD_SIZE_SPECS[currentBlueprint.sizeTier].baseRadius;
      transitionCamPos.set(r * 1.42, r * 1.12, r * 1.56);
      transitionTarget.set(0, 1.2, 0);
      if (activeCamera === orthoCamera) {
        orthoCamera.zoom = 0.88;
        orthoCamera.updateProjectionMatrix();
      }
      transitionActive = true;
    },
    resetCamera(): void {
      if (activeCamera === orthoCamera) {
        orthoCamera.zoom = 1;
        orthoCamera.updateProjectionMatrix();
      }
      scheduleCameraPose(currentBlueprint, cameraMode);
    },
    dispose(): void {
      disposed = true;
      window.cancelAnimationFrame(frameHandle);
      window.clearTimeout(frameHandle);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerup', endSculptDrag);
      canvas.removeEventListener('pointercancel', endSculptDrag);
      canvas.removeEventListener('pointerleave', handlePointerLeave);
      resizeObserver?.disconnect();
      controls.dispose();
      if (gridOverlay) {
        scene.remove(gridOverlay);
        gridOverlay.geometry.dispose();
        if (gridOverlay.material instanceof THREE.Material) {
          gridOverlay.material.dispose();
        }
        gridOverlay = null;
      }
      scene.remove(reticle.group);
      reticle.dispose();
      scene.remove(weatherParticles.group);
      weatherParticles.dispose();
      disposeInteriorPreviewZone();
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
