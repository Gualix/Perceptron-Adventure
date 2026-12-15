import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createSoftContactShadowTexture } from './studioPedestal';
import {
  CANONICAL_MITO_APPEARANCE,
  type AvatarAppearance,
} from '../content/avatarCatalog';
import { getNpcsForZone } from '../content/narrativeCatalog';
import {
  classifyAldeaFootstepSurface,
  type AldeaFootstepSurface,
} from '../core/aldeaTerrainMath';
import {
  computeFrameTimeStats,
  QUALITY_PRESETS,
  type FrameTimeStats,
  type RenderQualityPreset,
  type SceneTelemetrySnapshot,
} from '../core/engineBenchmark';
import {
  createAdaptivePerformanceState,
  resolveAdaptivePerformance,
  shouldUpdateShadowMap,
  stepAdaptivePerformanceState,
  type AdaptivePerformanceState,
} from '../core/adaptivePerformance';
import type { InteriorArchetypeId } from '../core/cozyInteriorThemes';
import type { NpcIndicatorState } from '../core/narrativeEngine';
import type { DioramaPalette } from '../core/settings';
import type { AudioListenerState } from '../core/spatialAudio';
import {
  createInitialSolarCycleState,
  setSolarCycleManualPhase,
  setSolarCycleMode,
  type SolarCycleMode,
  type SolarCycleState,
} from '../core/solarCycle';
import {
  applyAtmospherePreferences,
  createInitialWeatherState,
  evaluateWorldAtmosphere,
  stepWeatherState,
  type AtmosphereEvaluation,
  type AtmospherePreferences,
  type DiurnalPeriod,
  type TimeCycleMode,
  type WeatherCondition,
  type WeatherMode,
  type WeatherSimulationState,
} from '../core/weatherSystem';
import {
  clampProjectedTriggerAnchor,
  findNearestActiveTrigger,
  resolveTriggerAnchorHeight,
  resolveZoneCameraPosition,
  SPRINT_SPEED_MPS,
  stepCharacterMovement,
  type CharacterMotionState,
  type ProjectedTriggerAnchor,
  type ZoneTrigger,
} from '../core/worldCollision';
import {
  getEffectiveZoneBlueprint,
  hasRuntimeZoneBlueprintOverride,
} from '../core/worldGenerator';
import {
  ALPHA_ZONE_IDS,
  evaluateZoneTransitionLeak,
  getZoneManifest,
  resolveZoneSpawnPoint,
  type LeakStressTestReport,
  type ResourceLedgerSnapshot,
  type SceneTransitionState,
  type WorldZoneId,
  type ZoneSpawnPoint,
} from '../core/worldManifest';
import { ProceduralAssetManager } from './assetManager';
import type { PrimaryAgentSlug } from '../core/saveMigrations';
import { buildEcoRig } from './ecoRigBuilder';
import { buildNimboRig } from './nimboRigBuilder';
import { buildPixelRig } from './pixelRigBuilder';
import { buildPrimaryRig, type PrimaryRigHandle } from './primaryRigFactory';
import { createSkyDome, DIORAMA_PALETTE_THEMES } from './dioramaProps';
import {
  createParticlePerformanceState,
  stepParticlePerformanceState,
  type ParticlePerformanceState,
} from '../core/particlePerformance';
import { createFootstepParticleSystem } from './footstepParticleSystem';
import { createWeatherParticleSystem } from './weatherParticleSystem';
import { createMitoRig } from './mitoRigBuilder';
import { createProceduralNpcRig, type ProceduralNpcRig } from './npcRigBuilder';
import {
  buildZoneTriggerSignage,
  type ZoneTriggerSignage,
} from './triggerSignageBuilder';
import {
  countObjectTriangles,
  createManagedWebGLContext,
  disposeObject3DTree,
} from './webglRuntime';
import type { WorldZoneInstance, ZoneBuildContext } from './zones/types';

export type CameraControlMode = 'follow' | 'orbit';

export interface SceneManagerTelemetry extends SceneTelemetrySnapshot {
  readonly activeZoneId: WorldZoneId;
  readonly activeSpawnPoint: ZoneSpawnPoint;
  readonly transitionState: SceneTransitionState;
  readonly transitionCount: number;
  readonly lastZoneLoadMs: number;
  readonly activeAssetScopes: number;
  readonly trackedScopedObjects: number;
  readonly lastLeakTestReport: LeakStressTestReport | null;
  readonly cameraMode: CameraControlMode;
  readonly playerPosition: readonly [number, number, number];
  readonly playerYaw: number;
  readonly playerMoving: boolean;
  readonly activeTrigger: ZoneTrigger | null;
  readonly lastInteractionId: string | null;
  readonly solarCycleMode: SolarCycleMode;
  readonly solarPhase: number;
  readonly timeCycleMode: TimeCycleMode;
  readonly timeOfDayHours: number;
  readonly formattedTime: string;
  readonly diurnalPeriod: DiurnalPeriod;
  readonly weatherMode: WeatherMode;
  readonly weatherCondition: WeatherCondition;
  readonly fogFactor: number;
  readonly rainFactor: number;
  readonly fireflyIntensity: number;
  readonly plazaDustIntensity: number;
  readonly ambientParticlesEnabled: boolean;
  readonly interiorArchetype: InteriorArchetypeId;
}

export interface WorldSceneManagerOptions {
  readonly canvas: HTMLCanvasElement;
  readonly initialZoneId?: WorldZoneId;
  readonly initialSpawnPointId?: string;
  readonly initialQuality: RenderQualityPreset;
  readonly initialPalette: DioramaPalette;
  readonly initialAtmosphere?: Partial<AtmospherePreferences>;
  readonly initialAppearance?: AvatarAppearance;
  readonly initialCameraMode?: CameraControlMode;
  readonly initialNpcIndicators?: Readonly<Record<string, NpcIndicatorState>>;
  readonly initialNimboFollowing?: boolean;
  readonly initialFirstEcoCleared?: boolean;
  readonly initialNimboForm?: 1 | 2 | 3;
  readonly initialPixelFollowing?: boolean;
  readonly initialPixelForm?: 1 | 2 | 3;
  readonly initialBosqueEcoCleared?: boolean;
  readonly reducedMotion: boolean;
  readonly onTelemetry: (snapshot: SceneManagerTelemetry) => void;
  readonly onContextLostChange: (lost: boolean) => void;
  readonly onInspect?: (trigger: ZoneTrigger | null) => void;
  readonly onPortalTravel?: (trigger: ZoneTrigger) => void;
  readonly onNpcInteract?: (npcId: string) => void;
  readonly onZoneEntered?: (zoneId: WorldZoneId) => void;
  readonly onAudioListenerFrame?: (listener: AudioListenerState) => void;
  readonly onTriggerAnchorFrame?: (anchor: ProjectedTriggerAnchor | null) => void;
}

export interface WorldSceneManagerController {
  loadZone(zoneId: WorldZoneId, spawnPointId?: string): Promise<void>;
  setQuality(quality: RenderQualityPreset): void;
  setPalette(palette: DioramaPalette): void;
  setAtmospherePreferences(
    patch: Partial<AtmospherePreferences>,
    snapTransition?: boolean
  ): void;
  setSolarCycleMode(mode: SolarCycleMode): void;
  setSolarPhase(phase: number): void;
  setReducedMotion(reducedMotion: boolean): void;
  setCameraMode(mode: CameraControlMode): void;
  setInteriorArchetype(archetype: InteriorArchetypeId): void;
  setAppearance(appearance: AvatarAppearance): void;
  setInputPaused(paused: boolean): void;
  setNpcIndicator(npcId: string, state: NpcIndicatorState): void;
  setNpcIndicators(indicators: Readonly<Record<string, NpcIndicatorState>>): void;
  setCompanionState(state: {
    readonly nimboFollowing: boolean;
    readonly firstEcoCleared: boolean;
    readonly nimboForm?: 1 | 2 | 3;
    readonly pixelFollowing?: boolean;
    readonly pixelForm?: 1 | 2 | 3;
    readonly bosqueEcoCleared?: boolean;
    readonly extraFollower?: {
      readonly id: PrimaryAgentSlug;
      readonly form: 1 | 2 | 3;
    } | null;
  }): void;
  setVirtualMovement(moveX: number, moveZ: number, sprint?: boolean): void;
  interact(): Promise<ZoneTrigger | null>;
  resetCamera(): void;
  startBenchmarkSweep(): void;
  runLeakStressTest(): Promise<LeakStressTestReport>;
  getTelemetry(): SceneManagerTelemetry;
  getResourceLedger(): ResourceLedgerSnapshot;
  dispose(): void;
}

interface FollowCameraFraming {
  readonly distance: number;
  readonly minDistance: number;
  readonly maxDistance: number;
  readonly heightOffset: number;
  readonly lookHeight: number;
  readonly defaultYaw: number;
  readonly minYaw?: number;
  readonly maxYaw?: number;
}

const DEFAULT_ISLAND_FOLLOW_FRAMING: FollowCameraFraming = {
  distance: 9.6,
  minDistance: 5.8,
  maxDistance: 14.5,
  heightOffset: 4.8,
  lookHeight: 1.2,
  defaultYaw: 0.08,
};

const ZONE_FOLLOW_FRAMING: Readonly<Partial<Record<WorldZoneId, FollowCameraFraming>>> = {
  aldea_brisa_casa: {
    distance: 5.7,
    minDistance: 4.2,
    maxDistance: 7.4,
    heightOffset: 2.95,
    lookHeight: 1.15,
    defaultYaw: 0.08,
    minYaw: -0.72,
    maxYaw: 0.72,
  },
  aldea_brisa_plaza: {
    distance: 9.8,
    minDistance: 5.8,
    maxDistance: 15.0,
    heightOffset: 4.9,
    lookHeight: 1.2,
    defaultYaw: 0.14,
  },
  sendero_cristales: DEFAULT_ISLAND_FOLLOW_FRAMING,
  bosque_datos: DEFAULT_ISLAND_FOLLOW_FRAMING,
};

function getFollowFraming(zoneId: WorldZoneId): FollowCameraFraming {
  return ZONE_FOLLOW_FRAMING[zoneId] ?? DEFAULT_ISLAND_FOLLOW_FRAMING;
}

// Reusable scratch helpers (zero per-frame GC allocation)
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _camLookScratch = { x: 0, y: 0, z: 0 };
const _camDesiredScratch = { x: 0, y: 0, z: 0 };
const _solarDir = new THREE.Vector3();
const _solarSunCol = new THREE.Color();
const _solarHemiSky = new THREE.Color();
const _solarHemiGround = new THREE.Color();
const _solarRimCol = new THREE.Color();
const _solarBounceCol = new THREE.Color();
const _solarSkyTop = new THREE.Color();
const _solarSkyMid = new THREE.Color();
const _solarSkyBottom = new THREE.Color();
const _solarFogCol = new THREE.Color();
const _solarGlowCol = new THREE.Color();
const _paletteScratch = new THREE.Color();
const _triggerAnchorWorld = new THREE.Vector3();

function getJsHeapUsedMb(): number | null {
  const perf = performance as Performance & {
    memory?: { readonly usedJSHeapSize: number };
  };
  if (!perf.memory || typeof perf.memory.usedJSHeapSize !== 'number') {
    return null;
  }
  return Number((perf.memory.usedJSHeapSize / (1024 * 1024)).toFixed(1));
}

function isEditableEventTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return (
    tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
  );
}

async function buildZoneLazily(
  zoneId: WorldZoneId,
  ctx: ZoneBuildContext
): Promise<WorldZoneInstance> {
  if (zoneId === 'aldea_brisa_casa') {
    const mod = await import('./zones/aldeaBrisaCasaZone');
    return mod.buildAldeaBrisaCasaZone(ctx);
  }
  if (zoneId === 'aldea_brisa_plaza') {
    const mod = await import('./zones/aldeaBrisaPlazaZone');
    return mod.buildAldeaBrisaPlazaZone(ctx);
  }
  if (zoneId === 'sendero_cristales') {
    const mod = await import('./zones/senderoCristalesZone');
    return mod.buildSenderoCristalesZone(ctx);
  }
  if (zoneId === 'bosque_datos') {
    const mod = await import('./zones/bosqueDatosZone');
    return mod.buildBosqueDatosZone(ctx);
  }
  const mod = await import('./zones/territoryIslandBuilder');
  return mod.buildTerritoryIslandZone(zoneId, ctx);
}

/**
 * E15/E16 WorldSceneManager — Centralized 3D Scene Lifecycle, Scoped Resources,
 * Playable Third-Person Mito Controller, Collision & Interactive Triggers.
 */
export function createWorldSceneManager(
  options: WorldSceneManagerOptions
): WorldSceneManagerController {
  const { canvas } = options;
  const assetManager = new ProceduralAssetManager();
  const managed = createManagedWebGLContext(canvas, { alpha: false });
  const { renderer, isSoftwareWebGL, rendererLabel, webglVersion } = managed;

  let currentQuality: RenderQualityPreset = options.initialQuality;
  let currentPalette: DioramaPalette = options.initialPalette;
  let currentReducedMotion = options.reducedMotion;
  let cameraMode: CameraControlMode = options.initialCameraMode ?? 'follow';
  let disposed = false;

  let activeZoneId: WorldZoneId = options.initialZoneId ?? 'aldea_brisa_plaza';
  let activeSpawnPoint: ZoneSpawnPoint = resolveZoneSpawnPoint(
    activeZoneId,
    options.initialSpawnPointId
  );
  let activeZone: WorldZoneInstance | null = null;
  let activeInteriorArchetype: InteriorArchetypeId = 'home';
  let hasExplicitInteriorArchetypeOverride = false;
  let activeScopeId: string | null = null;
  let activeNpcRigs: readonly ProceduralNpcRig[] = [];
  let npcIndicators: Readonly<Record<string, NpcIndicatorState>> =
    options.initialNpcIndicators ?? {};
  let inputPaused = false;
  let activeTriggerSignage: ZoneTriggerSignage | null = null;
  let lastAnchorKey = '';
  let transitionState: SceneTransitionState = 'idle';
  let transitionToken = 0;
  let transitionCount = 0;
  let scopeSequence = 0;
  let lastZoneLoadMs = 0;
  let lastAudioEmit = 0;
  let lastLeakTestReport: LeakStressTestReport | null = null;

  // E16 Player locomotion & interaction state
  let playerState: CharacterMotionState = {
    x: activeSpawnPoint.position[0],
    z: activeSpawnPoint.position[2],
    yaw: activeSpawnPoint.yawRadians,
    speed: 0,
    isMoving: false,
    isSprinting: false,
  };
  let playerGroundY = activeSpawnPoint.position[1];
  let activeTrigger: ZoneTrigger | null = null;
  let lastInteractionId: string | null = null;

  // Follow camera spherical offset
  let followYaw = getFollowFraming(activeZoneId).defaultYaw;
  let followDistance = getFollowFraming(activeZoneId).distance;
  let pointerDraggingFollow = false;
  let lastPointerX = 0;

  // Keyboard & virtual movement input state
  const pressedKeys = new Set<string>();
  let virtualMoveX = 0;
  let virtualMoveZ = 0;
  let virtualSprint = false;

  const scene = new THREE.Scene();
  scene.environment = managed.environmentTexture;
  // Soft matte IBL bounce for luminous Cozy Low Poly lavender-amber shadows (zero specular glare)
  scene.environmentIntensity = 0.24;

  let activeTheme = DIORAMA_PALETTE_THEMES[currentPalette];
  scene.fog = new THREE.FogExp2(activeTheme.fogColor, 0.0024);

  const width = Math.max(canvas.clientWidth || window.innerWidth, 320);
  const height = Math.max(canvas.clientHeight || window.innerHeight, 240);
  renderer.setSize(width, height, false);

  const initialPreset = getZoneManifest(activeZoneId).cameraPreset;
  const camera = new THREE.PerspectiveCamera(42, width / height, 0.25, 360);
  camera.position.set(...initialPreset.position);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(...initialPreset.target);
  controls.enableDamping = !isSoftwareWebGL;
  controls.dampingFactor = 0.07;
  controls.minDistance = initialPreset.minDistance;
  controls.maxDistance = initialPreset.maxDistance;
  controls.maxPolarAngle = initialPreset.maxPolarAngle;
  controls.minPolarAngle = 0.22;
  controls.enabled = cameraMode === 'orbit';
  controls.update();

  // Smooth camera glide state (canceled immediately when user grabs OrbitControls)
  let cameraGliding = false;
  _targetCamPos.set(...initialPreset.position);
  _targetLookAt.set(...initialPreset.target);
  const handleControlsStart = () => {
    cameraGliding = false;
    benchmarkState = benchmarkState === 'running' ? 'idle' : benchmarkState;
  };
  controls.addEventListener('start', handleControlsStart);

  // Persistent Sky Dome + 3-point Matte Lighting Rig (1 shadow caster)
  const skyDome = createSkyDome(activeTheme);
  scene.add(skyDome.mesh);

  const sunLight = new THREE.DirectionalLight(
    activeTheme.sunColor,
    activeTheme.sunIntensity
  );
  sunLight.position.set(18, 28, 16);
  sunLight.castShadow = !isSoftwareWebGL && QUALITY_PRESETS[currentQuality].enableShadows;
  const initialShadowSize = QUALITY_PRESETS[currentQuality].shadowMapSize || 2048;
  sunLight.shadow.mapSize.set(initialShadowSize, initialShadowSize);
  sunLight.shadow.camera.left = -24;
  sunLight.shadow.camera.right = 24;
  sunLight.shadow.camera.top = 24;
  sunLight.shadow.camera.bottom = -24;
  sunLight.shadow.camera.near = 6;
  sunLight.shadow.camera.far = 68;
  sunLight.shadow.bias = -0.00025;
  sunLight.shadow.normalBias = 0.046;
  sunLight.shadow.radius = 3.6;
  scene.add(sunLight);

  // Adaptive 60+ FPS governor & explicit shadow cadence state
  let adaptivePerfState: AdaptivePerformanceState = createAdaptivePerformanceState();
  let appliedPixelRatio = -1;
  let appliedShadowMapSize = initialShadowSize;
  let shadowMapDirty = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const hemiLight = new THREE.HemisphereLight(
    activeTheme.hemiSky,
    activeTheme.hemiGround,
    activeTheme.hemiIntensity
  );
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(activeTheme.rimColor, 0.32);
  rimLight.position.set(-18, 11.5, -16);
  scene.add(rimLight);

  // Shadowless grazing upward warm amber bounce light bathing lower facades, eaves, cliff terraces & roots
  const underBounceLight = new THREE.DirectionalLight('#f5a658', 0.48);
  underBounceLight.castShadow = false;
  underBounceLight.position.set(-16, -8.6, -15);
  scene.add(underBounceLight);

  // Persistent playable Mito rig (never re-created on zone transitions -> zero ΔGeo leaks)
  const mitoRig = createMitoRig(options.initialAppearance ?? CANONICAL_MITO_APPEARANCE);
  const contactShadowTex = createSoftContactShadowTexture();
  const contactShadow = new THREE.Mesh(
    contactShadowTex
      ? new THREE.PlaneGeometry(0.92, 0.92)
      : new THREE.CircleGeometry(0.38, 20),
    contactShadowTex
      ? new THREE.MeshBasicMaterial({
          map: contactShadowTex,
          transparent: true,
          opacity: 0.78,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      : new THREE.MeshBasicMaterial({
          color: '#2e2232',
          transparent: true,
          opacity: 0.16,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.018;
  mitoRig.root.add(contactShadow);
  scene.add(mitoRig.root);

  // Persistent procedural Nimbo + Pixel companion rigs & Eco rig (Stages E19–E22, 0 zone leak)
  let nimboFollowing = options.initialNimboFollowing ?? false;
  let firstEcoCleared = options.initialFirstEcoCleared ?? false;
  let pixelFollowing = options.initialPixelFollowing ?? false;
  let bosqueEcoCleared = options.initialBosqueEcoCleared ?? false;

  const nimboRig = buildNimboRig();
  nimboRig.setForm(options.initialNimboForm ?? 1);
  nimboRig.root.visible = false;
  scene.add(nimboRig.root);
  let nimboPosX = 0;
  let nimboPosZ = 0;
  let nimboInitialized = false;

  const pixelRig = buildPixelRig();
  pixelRig.setForm(options.initialPixelForm ?? 1);
  pixelRig.root.visible = false;
  scene.add(pixelRig.root);
  let pixelPosX = 0;
  let pixelPosZ = 0;
  let pixelInitialized = false;

  // Dynamic 3rd follower slot for any additional Primary (Vector/Crono/Lumo/Nodo/Prisma)
  let extraFollowerId: PrimaryAgentSlug | null = null;
  let extraFollowerRig: PrimaryRigHandle | null = null;
  let extraPosX = 0;
  let extraPosZ = 0;
  let extraInitialized = false;

  const ecoRig = buildEcoRig();
  ecoRig.root.visible = false;
  scene.add(ecoRig.root);

  const syncCompanionAndEcoVisuals = (dt: number, elapsedSec: number, snap = false) => {
    if (!activeZone) {
      nimboRig.root.visible = false;
      pixelRig.root.visible = false;
      ecoRig.root.visible = false;
      return;
    }

    if (nimboFollowing) {
      nimboRig.root.visible = true;
      const targetX =
        playerState.x -
        Math.sin(playerState.yaw) * 1.15 +
        Math.cos(playerState.yaw) * 0.72;
      const targetZ =
        playerState.z -
        Math.cos(playerState.yaw) * 1.15 -
        Math.sin(playerState.yaw) * 0.72;
      if (snap || !nimboInitialized) {
        nimboPosX = targetX;
        nimboPosZ = targetZ;
        nimboInitialized = true;
      } else {
        nimboPosX = THREE.MathUtils.damp(nimboPosX, targetX, 4.2, dt);
        nimboPosZ = THREE.MathUtils.damp(nimboPosZ, targetZ, 4.2, dt);
      }
      const nimboGroundY = activeZone.groundHeightAt(nimboPosX, nimboPosZ);
      nimboRig.root.position.set(nimboPosX, nimboGroundY, nimboPosZ);
      nimboRig.root.rotation.y = Math.atan2(
        playerState.x - nimboPosX,
        playerState.z - nimboPosZ
      );
      nimboRig.update(elapsedSec, currentReducedMotion);
    } else if (activeZoneId === 'sendero_cristales') {
      nimboRig.root.visible = true;
      const waitX = 9.35;
      const waitZ = -5.35;
      const waitY = activeZone.groundHeightAt(waitX, waitZ);
      nimboRig.root.position.set(waitX, waitY, waitZ);
      nimboRig.root.rotation.y = Math.atan2(playerState.x - waitX, playerState.z - waitZ);
      nimboRig.update(elapsedSec, currentReducedMotion);
    } else {
      nimboRig.root.visible = false;
    }

    // Pixel staggered left-flank formation or Perception Ring staging in Bosque de Datos
    if (pixelFollowing) {
      pixelRig.root.visible = true;
      const targetX =
        playerState.x -
        Math.sin(playerState.yaw) * 1.25 -
        Math.cos(playerState.yaw) * 0.78;
      const targetZ =
        playerState.z -
        Math.cos(playerState.yaw) * 1.25 +
        Math.sin(playerState.yaw) * 0.78;
      if (snap || !pixelInitialized) {
        pixelPosX = targetX;
        pixelPosZ = targetZ;
        pixelInitialized = true;
      } else {
        pixelPosX = THREE.MathUtils.damp(pixelPosX, targetX, 4.0, dt);
        pixelPosZ = THREE.MathUtils.damp(pixelPosZ, targetZ, 4.0, dt);
      }
      const pixelGroundY = activeZone.groundHeightAt(pixelPosX, pixelPosZ);
      pixelRig.root.position.set(pixelPosX, pixelGroundY, pixelPosZ);
      pixelRig.root.rotation.y = Math.atan2(
        playerState.x - pixelPosX,
        playerState.z - pixelPosZ
      );
      pixelRig.update(elapsedSec, currentReducedMotion);
    } else if (activeZoneId === 'bosque_datos') {
      pixelRig.root.visible = true;
      const waitX = 8.1;
      const waitZ = -5.6;
      const waitY = activeZone.groundHeightAt(waitX, waitZ);
      pixelRig.root.position.set(waitX, waitY, waitZ);
      pixelRig.root.rotation.y = Math.atan2(playerState.x - waitX, playerState.z - waitZ);
      pixelRig.update(elapsedSec, currentReducedMotion);
    } else {
      pixelRig.root.visible = false;
    }

    if (extraFollowerRig) {
      extraFollowerRig.root.visible = true;
      const targetX = playerState.x - Math.sin(playerState.yaw) * 1.95;
      const targetZ = playerState.z - Math.cos(playerState.yaw) * 1.95;
      if (snap || !extraInitialized) {
        extraPosX = targetX;
        extraPosZ = targetZ;
        extraInitialized = true;
      } else {
        extraPosX = THREE.MathUtils.damp(extraPosX, targetX, 3.8, dt);
        extraPosZ = THREE.MathUtils.damp(extraPosZ, targetZ, 3.8, dt);
      }
      const extraGroundY = activeZone.groundHeightAt(extraPosX, extraPosZ);
      extraFollowerRig.root.position.set(extraPosX, extraGroundY, extraPosZ);
      extraFollowerRig.root.rotation.y = Math.atan2(
        playerState.x - extraPosX,
        playerState.z - extraPosZ
      );
      extraFollowerRig.update(elapsedSec, currentReducedMotion);
    }

    if (activeZoneId === 'sendero_cristales' && !firstEcoCleared) {
      ecoRig.root.visible = true;
      const ecoX = 10.65;
      const ecoZ = -5.05;
      const ecoY = activeZone.groundHeightAt(ecoX, ecoZ);
      ecoRig.root.position.set(ecoX, ecoY, ecoZ);
      ecoRig.update(elapsedSec, currentReducedMotion);
    } else if (activeZoneId === 'bosque_datos' && !bosqueEcoCleared) {
      ecoRig.root.visible = true;
      const ecoX = 9.2;
      const ecoZ = -6.0;
      const ecoY = activeZone.groundHeightAt(ecoX, ecoZ);
      ecoRig.root.position.set(ecoX, ecoY, ecoZ);
      ecoRig.update(elapsedSec, currentReducedMotion);
    } else {
      ecoRig.root.visible = false;
    }
  };

  // Persistent pooled Low Poly footstep dust & grass-blade particle system (+2 DC, 0 zone leak)
  const footstepParticles = createFootstepParticleSystem(activeTheme, currentQuality);
  scene.add(footstepParticles.group);
  let pendingJumpLandingTimer = -1;

  // Persistent procedural weather & ambient particles (rain, ripples, forest fireflies, plaza dust)
  const weatherParticles = createWeatherParticleSystem(currentQuality, isSoftwareWebGL);
  scene.add(weatherParticles.group);
  let particlePerfState: ParticlePerformanceState = createParticlePerformanceState({
    isMobileViewport: typeof window !== 'undefined' && window.innerWidth < 768,
    isSoftwareWebGL,
    reducedMotion: currentReducedMotion,
  });

  let ambientParticlesEnabled =
    options.initialAtmosphere?.ambientParticlesEnabled ?? true;
  let weatherState: WeatherSimulationState = createInitialWeatherState(
    options.initialAtmosphere
  );
  let lastAtmosphereEval: AtmosphereEvaluation = evaluateWorldAtmosphere(weatherState, {
    zoneId: activeZoneId,
    ambientParticlesEnabled,
  });

  // Backward-compatible solar cycle mirror for telemetry
  let solarCycleState: SolarCycleState = createInitialSolarCycleState(
    weatherState.timeCycleMode === 'auto' ? 'auto' : 'manual',
    0.18
  );

  const resolveFootstepSurface = (
    zoneId: WorldZoneId,
    x: number,
    z: number
  ): AldeaFootstepSurface | null => {
    if (zoneId === 'aldea_brisa_plaza') {
      return classifyAldeaFootstepSurface(x, z);
    }
    if (zoneId !== 'aldea_brisa_casa') {
      return 'path';
    }
    return null;
  };

  let lastSolarStateKey = '';

  const applyDynamicSolarLighting = (force = false) => {
    const solarKey = `${activeZoneId}|${activeInteriorArchetype}|${currentPalette}|${ambientParticlesEnabled ? 1 : 0}|${weatherState.timeOfDayHours.toFixed(3)}|${weatherState.fogFactor.toFixed(3)}|${weatherState.rainFactor.toFixed(3)}|${weatherState.windStrength.toFixed(3)}`;
    if (!force && solarKey === lastSolarStateKey) {
      return;
    }
    lastSolarStateKey = solarKey;
    shadowMapDirty = true;

    const evaluation = evaluateWorldAtmosphere(weatherState, {
      zoneId: activeZoneId,
      ambientParticlesEnabled,
      baseFogDensity: 0.0046,
    });
    lastAtmosphereEval = evaluation;

    const isOutdoor = !evaluation.isIndoor;
    if (!isOutdoor) {
      const interiorBias = activeZone?.getInteriorLightingBias?.() ?? null;
      const golden = evaluation.diurnal.goldenFactor;
      const night = evaluation.diurnal.nightFactor;

      // Angle warm sunlight naturally through north-west windows for soft diagonal interior shadows
      sunLight.position.set(-10.5, 17.5, -13.5);
      sunLight.shadow.bias = -0.00045;
      sunLight.shadow.normalBias = 0.058;
      _solarSunCol.set(interiorBias?.sunTint ?? '#ffdfb0');
      _paletteScratch.set(activeTheme.sunColor);
      _solarSunCol.lerp(_paletteScratch, 0.25);
      if (golden > 0.05) {
        _paletteScratch.set('#ffc578');
        _solarSunCol.lerp(_paletteScratch, golden * 0.32);
      }
      sunLight.color.copy(_solarSunCol);
      sunLight.intensity =
        activeTheme.sunIntensity * (1.06 - night * 0.28 + golden * 0.08);

      // Warm sky fill + wood-floor bounce so shadows stay rich, cozy and never muddy
      _solarHemiSky.set('#fff2dc');
      _paletteScratch.set(activeTheme.hemiSky);
      _solarHemiSky.lerp(_paletteScratch, 0.28);
      hemiLight.color.copy(_solarHemiSky);

      _solarHemiGround.set(interiorBias?.bounceGround ?? '#9b673f');
      hemiLight.groundColor.copy(_solarHemiGround);
      hemiLight.intensity = Math.max(
        0.76,
        activeTheme.hemiIntensity * (1.05 - night * 0.12)
      );

      // Gentle warm hearth/lantern rim bounce from SW fireplace side + wood-floor upward bounce
      rimLight.position.set(-13.5, 7.5, 4.5);
      rimLight.color.set('#ffc27a');
      rimLight.intensity = 0.34 + night * 0.14 + golden * 0.08;

      underBounceLight.position.set(2.5, -9.5, 3.5);
      underBounceLight.color.set(interiorBias?.bounceGround ?? '#c88d5c');
      underBounceLight.intensity = 0.16;

      if (scene.fog instanceof THREE.FogExp2) {
        _solarFogCol.set('#efe3ce');
        scene.fog.color.copy(_solarFogCol);
        scene.fog.density = 0.0014;
      }

      _solarDir.set(
        evaluation.diurnal.lightDirection[0],
        evaluation.diurnal.lightDirection[1],
        evaluation.diurnal.lightDirection[2]
      );
      _solarSkyBottom.setRGB(
        evaluation.skyBottom.r,
        evaluation.skyBottom.g,
        evaluation.skyBottom.b
      );
      const overcast = Math.max(evaluation.rainFactor, evaluation.fogFactor);
      skyDome.updatePalette(activeTheme);
      activeZone?.updateSolarLighting?.(
        _solarDir,
        _solarSunCol,
        _solarSkyBottom,
        _solarFogCol,
        golden,
        overcast
      );
      return;
    }

    // Restore outdoor shadow bias for wide island terrain
    sunLight.shadow.bias = -0.00025;
    sunLight.shadow.normalBias = 0.046;

    // Harmonize active DioramaPaletteTheme subtly into the 24h diurnal & weather evaluation
    const paletteInfluence =
      currentPalette === 'adventure'
        ? 0.14
        : (currentPalette === 'frost' ? 0.34 : 0.28) *
          (1 - evaluation.diurnal.nightFactor * 0.55);

    _solarSunCol.setRGB(
      evaluation.sunColor.r,
      evaluation.sunColor.g,
      evaluation.sunColor.b
    );
    _paletteScratch.set(activeTheme.sunColor);
    _solarSunCol.lerp(_paletteScratch, paletteInfluence);

    _solarHemiSky.setRGB(
      evaluation.hemiSky.r,
      evaluation.hemiSky.g,
      evaluation.hemiSky.b
    );
    _paletteScratch.set(activeTheme.hemiSky);
    _solarHemiSky.lerp(_paletteScratch, paletteInfluence);

    _solarHemiGround.setRGB(
      evaluation.hemiGround.r,
      evaluation.hemiGround.g,
      evaluation.hemiGround.b
    );
    _paletteScratch.set(activeTheme.hemiGround);
    _solarHemiGround.lerp(_paletteScratch, paletteInfluence * 0.7);

    _solarRimCol.setRGB(
      evaluation.rimColor.r,
      evaluation.rimColor.g,
      evaluation.rimColor.b
    );
    _paletteScratch.set(activeTheme.rimColor);
    _solarRimCol.lerp(_paletteScratch, paletteInfluence * 0.65);

    _solarBounceCol.setRGB(
      evaluation.bounceColor.r,
      evaluation.bounceColor.g,
      evaluation.bounceColor.b
    );
    _solarBounceCol.lerp(_paletteScratch, paletteInfluence * 0.45);

    _solarSkyTop.setRGB(evaluation.skyTop.r, evaluation.skyTop.g, evaluation.skyTop.b);
    _solarSkyMid.setRGB(evaluation.skyMid.r, evaluation.skyMid.g, evaluation.skyMid.b);
    _solarSkyBottom.setRGB(
      evaluation.skyBottom.r,
      evaluation.skyBottom.g,
      evaluation.skyBottom.b
    );
    if (paletteInfluence > 0.01) {
      _paletteScratch.set(activeTheme.skyTop);
      _solarSkyTop.lerp(_paletteScratch, paletteInfluence * 0.65);
      _paletteScratch.set(activeTheme.skyMid);
      _solarSkyMid.lerp(_paletteScratch, paletteInfluence * 0.65);
      _paletteScratch.set(activeTheme.skyBottom);
      _solarSkyBottom.lerp(_paletteScratch, paletteInfluence * 0.65);
    }

    _solarFogCol.setRGB(
      evaluation.fogColor.r,
      evaluation.fogColor.g,
      evaluation.fogColor.b
    );
    _paletteScratch.set(activeTheme.fogColor);
    _solarFogCol.lerp(_paletteScratch, paletteInfluence * 0.55);

    _solarGlowCol.setRGB(
      evaluation.sunGlow.r,
      evaluation.sunGlow.g,
      evaluation.sunGlow.b
    );

    _solarDir.set(
      evaluation.diurnal.lightDirection[0],
      evaluation.diurnal.lightDirection[1],
      evaluation.diurnal.lightDirection[2]
    );

    sunLight.position.set(
      evaluation.diurnal.lightPosition[0],
      evaluation.diurnal.lightPosition[1],
      evaluation.diurnal.lightPosition[2]
    );
    sunLight.color.copy(_solarSunCol);
    sunLight.intensity = activeTheme.sunIntensity * evaluation.sunIntensityFactor;

    hemiLight.color.copy(_solarHemiSky);
    hemiLight.groundColor.copy(_solarHemiGround);
    hemiLight.intensity = activeTheme.hemiIntensity * evaluation.hemiIntensityFactor;

    rimLight.position.set(
      evaluation.diurnal.rimPosition[0],
      evaluation.diurnal.rimPosition[1],
      evaluation.diurnal.rimPosition[2]
    );
    rimLight.color.copy(_solarRimCol);
    rimLight.intensity = evaluation.rimIntensity;

    underBounceLight.position.set(
      evaluation.diurnal.bouncePosition[0],
      evaluation.diurnal.bouncePosition[1],
      evaluation.diurnal.bouncePosition[2]
    );
    underBounceLight.color.copy(_solarBounceCol);
    underBounceLight.intensity = evaluation.bounceIntensity;

    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(_solarFogCol);
      scene.fog.density = evaluation.fogDensity;
    }

    const starVis =
      evaluation.diurnal.starFactor *
      Math.max(0, 1 - evaluation.fogFactor * 0.72 - evaluation.rainFactor * 0.85);

    skyDome.updateSolarAtmosphere(
      _solarSkyTop,
      _solarSkyMid,
      _solarSkyBottom,
      _solarDir,
      _solarGlowCol,
      evaluation.diurnal.goldenFactor,
      starVis
    );

    activeZone?.updateSolarLighting?.(
      _solarDir,
      _solarSunCol,
      _solarSkyBottom,
      _solarFogCol,
      evaluation.diurnal.goldenFactor
    );
  };

  // Benchmark & frame pacing telemetry state
  let benchmarkState: 'idle' | 'running' | 'completed' = 'idle';
  let benchmarkReturnCameraMode: CameraControlMode = cameraMode;
  let benchmarkProgressPct = 0;
  let benchmarkElapsedSec = 0;
  let benchmarkSamples: number[] = [];
  let lastBenchmarkSummary: FrameTimeStats | null = null;
  const rollingFrameDeltas: number[] = [];
  let lastFrameTimestamp = performance.now();
  let lastTelemetryEmit = 0;
  let elapsedSeconds = 0;
  let cancelNextFrame: (() => void) | null = null;
  let contextLost = false;

  const clampFollowYaw = (zoneId: WorldZoneId, yaw: number): number => {
    const framing = getFollowFraming(zoneId);
    if (framing.minYaw !== undefined && framing.maxYaw !== undefined) {
      return Math.max(framing.minYaw, Math.min(framing.maxYaw, yaw));
    }
    return yaw;
  };

  const syncMitoTransform = () => {
    playerGroundY = activeZone
      ? activeZone.groundHeightAt(playerState.x, playerState.z)
      : activeSpawnPoint.position[1];
    mitoRig.root.position.set(playerState.x, playerGroundY, playerState.z);
    mitoRig.root.rotation.y = playerState.yaw;
  };

  const containCameraPosition = (
    lookTarget: THREE.Vector3,
    camPos: THREE.Vector3,
    mode: CameraControlMode
  ): boolean => {
    _camLookScratch.x = lookTarget.x;
    _camLookScratch.y = lookTarget.y;
    _camLookScratch.z = lookTarget.z;
    _camDesiredScratch.x = camPos.x;
    _camDesiredScratch.y = camPos.y;
    _camDesiredScratch.z = camPos.z;
    const resolved = resolveZoneCameraPosition(
      activeZoneId,
      _camLookScratch,
      _camDesiredScratch,
      mode
    );
    if (resolved.clipped) {
      camPos.set(resolved.position.x, resolved.position.y, resolved.position.z);
    }
    return resolved.clipped;
  };

  const computeFollowCameraTargets = () => {
    const framing = getFollowFraming(activeZoneId);
    const camX = playerState.x + Math.sin(followYaw) * followDistance;
    const camZ = playerState.z + Math.cos(followYaw) * followDistance;
    const groundAtCam = activeZone
      ? activeZone.groundHeightAt(camX, camZ)
      : playerGroundY;
    const camY = Math.max(playerGroundY + framing.heightOffset, groundAtCam + 1.65);
    _targetLookAt.set(playerState.x, playerGroundY + framing.lookHeight, playerState.z);
    _targetCamPos.set(camX, camY, camZ);
    containCameraPosition(_targetLookAt, _targetCamPos, 'follow');
  };

  const snapFollowCamera = () => {
    computeFollowCameraTargets();
    camera.position.copy(_targetCamPos);
    controls.target.copy(_targetLookAt);
    camera.lookAt(_targetLookAt);
    cameraGliding = false;
  };

  const unloadActiveZone = () => {
    if (!activeZone && !activeScopeId) {
      return;
    }
    transitionState = 'disposing';
    if (activeTriggerSignage) {
      activeTriggerSignage.dispose();
      activeTriggerSignage = null;
    }
    if (lastAnchorKey !== 'none') {
      lastAnchorKey = 'none';
      options.onTriggerAnchorFrame?.(null);
    }
    activeNpcRigs = [];
    if (activeZone) {
      activeZone.dispose();
      scene.remove(activeZone.root);
      disposeObject3DTree(activeZone.root);
      activeZone = null;
    }
    if (activeScopeId) {
      assetManager.disposeScope(activeScopeId);
      activeScopeId = null;
    }
    renderer.renderLists.dispose();
  };

  const applyCameraPreset = (zoneId: WorldZoneId, immediate: boolean) => {
    const framing = getFollowFraming(zoneId);
    followYaw = framing.defaultYaw;
    followDistance = framing.distance;

    if (cameraMode === 'follow') {
      controls.enabled = false;
      if (immediate || currentReducedMotion) {
        snapFollowCamera();
      } else {
        computeFollowCameraTargets();
      }
      return;
    }

    controls.enabled = true;
    const preset = getZoneManifest(zoneId).cameraPreset;
    controls.minDistance = preset.minDistance;
    controls.maxDistance = preset.maxDistance;
    controls.maxPolarAngle = preset.maxPolarAngle;
    _targetCamPos.set(...preset.position);
    _targetLookAt.set(...preset.target);
    if (immediate || currentReducedMotion) {
      camera.position.copy(_targetCamPos);
      controls.target.copy(_targetLookAt);
      controls.update();
      cameraGliding = false;
    } else {
      cameraGliding = true;
    }
  };

  const getResourceLedger = (): ResourceLedgerSnapshot => {
    const scopeStats = assetManager.getScopeStats();
    return {
      zoneId: activeZoneId,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      activeScopes: scopeStats.activeScopeCount,
      trackedObjects: scopeStats.trackedObjectCount,
      transitionCount,
    };
  };

  let cachedZoneTriangles = 0;
  let cachedZoneMeshes = 0;
  let cachedMitoTriangles = countObjectTriangles(mitoRig.root);

  const recomputeCachedZoneStats = () => {
    if (!activeZone) {
      cachedZoneTriangles = 0;
      cachedZoneMeshes = 0;
      return;
    }
    cachedZoneTriangles = countObjectTriangles(activeZone.root);
    let meshCount = 0;
    activeZone.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        meshCount += 1;
      }
    });
    cachedZoneMeshes = meshCount;
  };

  const buildTelemetry = (): SceneManagerTelemetry => {
    const stats = computeFrameTimeStats(rollingFrameDeltas);
    const scopeStats = assetManager.getScopeStats();
    const activeTriangles = cachedZoneTriangles + cachedMitoTriangles;
    const totalMeshes = cachedZoneMeshes;

    return {
      activeZoneId,
      activeSpawnPoint,
      transitionState,
      transitionCount,
      lastZoneLoadMs,
      activeAssetScopes: scopeStats.activeScopeCount,
      trackedScopedObjects: scopeStats.trackedObjectCount,
      lastLeakTestReport,
      cameraMode,
      playerPosition: [
        Number(playerState.x.toFixed(2)),
        Number(playerGroundY.toFixed(2)),
        Number(playerState.z.toFixed(2)),
      ],
      playerYaw: Number(playerState.yaw.toFixed(3)),
      playerMoving: playerState.isMoving,
      activeTrigger,
      lastInteractionId,
      solarCycleMode: weatherState.timeCycleMode === 'auto' ? 'auto' : 'manual',
      solarPhase: Number(lastAtmosphereEval.diurnal.goldenFactor.toFixed(3)),
      timeCycleMode: weatherState.timeCycleMode,
      timeOfDayHours: Number(weatherState.timeOfDayHours.toFixed(2)),
      formattedTime: lastAtmosphereEval.diurnal.formattedTime,
      diurnalPeriod: lastAtmosphereEval.diurnal.period,
      weatherMode: weatherState.weatherMode,
      weatherCondition: lastAtmosphereEval.condition,
      fogFactor: Number(lastAtmosphereEval.fogFactor.toFixed(2)),
      rainFactor: Number(lastAtmosphereEval.rainFactor.toFixed(2)),
      fireflyIntensity: Number(lastAtmosphereEval.fireflyIntensity.toFixed(2)),
      plazaDustIntensity: Number(lastAtmosphereEval.plazaDustIntensity.toFixed(2)),
      ambientParticlesEnabled,
      interiorArchetype: activeInteriorArchetype,
      quality: currentQuality,
      rendererLabel,
      isSoftwareWebGL,
      webglVersion,
      proceduralReady: activeZone !== null,
      assetBuildMs: lastZoneLoadMs,
      assetSource: 'procedural',
      activeLodLevel: 'high',
      activeTriangles,
      drawCalls: renderer.info.render.calls,
      totalMeshes,
      totalInstances: activeZone ? activeZone.getInstanceCount() : 0,
      gpuGeometries: renderer.info.memory.geometries,
      gpuTextures: renderer.info.memory.textures,
      jsHeapUsedMb: getJsHeapUsedMb(),
      fps: stats.avgFps,
      medianFrameMs: stats.medianFrameMs,
      p95FrameMs: stats.p95FrameMs,
      benchmarkState,
      benchmarkProgressPct,
      lastBenchmarkSummary,
    };
  };

  const loadZone = async (
    zoneId: WorldZoneId,
    spawnPointId?: string,
    immediateCamera = false
  ): Promise<void> => {
    if (disposed) {
      return;
    }

    const token = ++transitionToken;
    const started = performance.now();
    transitionState = 'loading';
    options.onInspect?.(null);
    options.onTelemetry(buildTelemetry());

    try {
      unloadActiveZone();
      scopeSequence += 1;
      const nextScopeId = `zone:${zoneId}:${scopeSequence}`;
      const runtimeInteriorBlueprint =
        zoneId === 'aldea_brisa_casa'
          ? hasRuntimeZoneBlueprintOverride('aldea_brisa_casa')
            ? getEffectiveZoneBlueprint('aldea_brisa_casa')
            : hasRuntimeZoneBlueprintOverride('aldea_brisa_plaza')
              ? getEffectiveZoneBlueprint('aldea_brisa_plaza')
              : null
          : null;
      const runtimeInteriorKit = runtimeInteriorBlueprint?.interiorKit ?? null;
      const resolvedInteriorArchetype =
        runtimeInteriorKit && !hasExplicitInteriorArchetypeOverride
          ? runtimeInteriorKit.archetype
          : activeInteriorArchetype;
      if (
        zoneId === 'aldea_brisa_casa' &&
        runtimeInteriorKit &&
        !hasExplicitInteriorArchetypeOverride
      ) {
        activeInteriorArchetype = resolvedInteriorArchetype;
      }

      const nextZone = await buildZoneLazily(zoneId, {
        assetManager,
        scopeId: nextScopeId,
        theme: activeTheme,
        quality: currentQuality,
        isSoftwareWebGL,
        interiorArchetype: resolvedInteriorArchetype,
        interiorVariantSeed: runtimeInteriorKit?.seed,
        interiorBiome:
          runtimeInteriorKit && runtimeInteriorBlueprint
            ? runtimeInteriorKit.followBiome
              ? runtimeInteriorBlueprint.biome
              : null
            : null,
        interiorModuleOverrides: runtimeInteriorKit?.modules ?? null,
      });

      // If another loadZone() or dispose() superseded this load, discard cleanly
      if (disposed || token !== transitionToken) {
        nextZone.dispose();
        disposeObject3DTree(nextZone.root);
        assetManager.disposeScope(nextScopeId);
        return;
      }

      // Build subtle matte doorway thresholds & pooled proximity focus cue inside the zone scope
      const signage = buildZoneTriggerSignage(zoneId, (x, z) =>
        nextZone.groundHeightAt(x, z)
      );
      nextZone.root.add(signage.group);
      assetManager.trackInScope(nextScopeId, signage.group);

      // Spawn procedural Low Poly 3D NPCs defined in the declarative narrative catalog
      const zoneNpcs = getNpcsForZone(zoneId);
      const spawnedNpcRigs: ProceduralNpcRig[] = [];
      for (const npcDef of zoneNpcs) {
        const npcRig = createProceduralNpcRig(npcDef);
        const npcY = nextZone.groundHeightAt(npcDef.position[0], npcDef.position[1]);
        npcRig.root.position.set(npcDef.position[0], npcY, npcDef.position[1]);
        npcRig.setIndicatorState(npcIndicators[npcDef.id] ?? 'dialogue');
        nextZone.root.add(npcRig.root);
        assetManager.trackInScope(nextScopeId, npcRig.root);
        spawnedNpcRigs.push(npcRig);
      }

      activeZone = nextZone;
      activeScopeId = nextScopeId;
      activeNpcRigs = spawnedNpcRigs;
      activeTriggerSignage = signage;
      activeZoneId = zoneId;
      activeSpawnPoint = resolveZoneSpawnPoint(zoneId, spawnPointId);

      playerState = {
        x: activeSpawnPoint.position[0],
        z: activeSpawnPoint.position[2],
        yaw: activeSpawnPoint.yawRadians,
        speed: 0,
        isMoving: false,
        isSprinting: false,
      };
      syncMitoTransform();
      syncCompanionAndEcoVisuals(0.016, elapsedSeconds, true);
      activeTrigger = findNearestActiveTrigger(zoneId, playerState.x, playerState.z);

      scene.add(nextZone.root);
      recomputeCachedZoneStats();
      footstepParticles.reset();
      pendingJumpLandingTimer = -1;
      applyDynamicSolarLighting(true);
      shadowMapDirty = true;
      transitionCount += 1;
      lastZoneLoadMs = Number((performance.now() - started).toFixed(2));
      transitionState = 'active';
      applyCameraPreset(zoneId, immediateCamera || cameraMode === 'follow');

      if (!contextLost) {
        if (!isSoftwareWebGL) {
          renderer.compile(scene, camera);
        }
        renderer.shadowMap.needsUpdate = sunLight.castShadow;
        shadowMapDirty = false;
        renderer.render(scene, camera);
      }

      options.onZoneEntered?.(zoneId);
      options.onAudioListenerFrame?.({
        zoneId,
        x: playerState.x,
        z: playerState.z,
        cameraYaw: followYaw,
        rainIntensity: lastAtmosphereEval.rainAudioLevel,
      });
      options.onTelemetry(buildTelemetry());
    } catch (error) {
      if (!disposed && token === transitionToken) {
        transitionState = 'error';
        options.onTelemetry(buildTelemetry());
      }
      throw error;
    }
  };

  const interact = async (): Promise<ZoneTrigger | null> => {
    if (disposed || transitionState !== 'active' || !activeTrigger) {
      return null;
    }
    const triggered = activeTrigger;
    lastInteractionId = triggered.id;
    mitoRig.triggerInteract();

    if (triggered.kind === 'portal' && triggered.targetZoneId) {
      options.onPortalTravel?.(triggered);
      options.onInspect?.(null);
      await loadZone(triggered.targetZoneId, triggered.targetSpawnPointId, true);
      return triggered;
    }

    if (triggered.kind === 'inspect') {
      options.onInspect?.(triggered);
      options.onTelemetry(buildTelemetry());
      return triggered;
    }

    if (triggered.kind === 'npc' && triggered.npcId) {
      options.onInspect?.(null);
      options.onNpcInteract?.(triggered.npcId);
      options.onTelemetry(buildTelemetry());
      return triggered;
    }

    return triggered;
  };

  const applyAdaptiveResolution = (forceShadowRebuild = false) => {
    const resolved = resolveAdaptivePerformance(adaptivePerfState, {
      preset: currentQuality,
      devicePixelRatio: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
      isSoftwareWebGL,
    });
    if (Math.abs(resolved.effectivePixelRatio - appliedPixelRatio) > 0.005) {
      appliedPixelRatio = resolved.effectivePixelRatio;
      renderer.setPixelRatio(resolved.effectivePixelRatio);
    }
    const wantShadows = !isSoftwareWebGL && resolved.shadowMapSize > 0;
    sunLight.castShadow = wantShadows;
    if (
      wantShadows &&
      (forceShadowRebuild || resolved.shadowMapSize !== appliedShadowMapSize)
    ) {
      appliedShadowMapSize = resolved.shadowMapSize;
      sunLight.shadow.mapSize.set(resolved.shadowMapSize, resolved.shadowMapSize);
      sunLight.shadow.map?.dispose();
      sunLight.shadow.map = null;
      shadowMapDirty = true;
    }
    return resolved;
  };

  const applyQualitySettings = (nextQuality: RenderQualityPreset) => {
    currentQuality = nextQuality;
    adaptivePerfState = createAdaptivePerformanceState();
    applyAdaptiveResolution(true);
    footstepParticles.applyQuality(nextQuality);
    weatherParticles.applyQuality(nextQuality, isSoftwareWebGL);
    activeZone?.applyQuality(nextQuality);
    recomputeCachedZoneStats();
    shadowMapDirty = true;
  };

  const applyPaletteTheme = (nextPalette: DioramaPalette) => {
    currentPalette = nextPalette;
    activeTheme = DIORAMA_PALETTE_THEMES[nextPalette];
    footstepParticles.applyPalette(activeTheme);
    activeZone?.applyPalette(activeTheme);
    applyDynamicSolarLighting(true);
  };

  const runLeakStressTest = async (): Promise<LeakStressTestReport> => {
    const startZone = activeZoneId;
    const others = ALPHA_ZONE_IDS.filter((id) => id !== startZone);
    const sequence: WorldZoneId[] = [
      ...others,
      startZone,
      others[0] ?? startZone,
      startZone,
    ];

    if (!contextLost) {
      renderer.render(scene, camera);
    }
    const baseline = getResourceLedger();

    for (const nextId of sequence) {
      if (disposed) {
        break;
      }
      await loadZone(nextId, undefined, true);
    }

    if (!contextLost && !disposed) {
      renderer.render(scene, camera);
    }
    const finalSnapshot = getResourceLedger();
    const evaluation = evaluateZoneTransitionLeak(baseline, finalSnapshot, {
      maxAllowedGeometryDelta: 0,
      maxAllowedTextureDelta: 0,
      expectedActiveScopes: 1,
    });

    const report: LeakStressTestReport = {
      completedAtUtc: new Date().toISOString(),
      sequence,
      transitionsExecuted: sequence.length,
      baseline,
      final: finalSnapshot,
      evaluation,
    };
    lastLeakTestReport = report;
    options.onTelemetry(buildTelemetry());
    return report;
  };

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
    contextLost = true;
    options.onContextLostChange(true);
  };

  const handleContextRestored = () => {
    contextLost = false;
    options.onContextLostChange(false);
    if (!disposed) {
      shadowMapDirty = true;
      renderer.shadowMap.needsUpdate = sunLight.castShadow;
      renderer.render(scene, camera);
    }
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (disposed || inputPaused || isEditableEventTarget(event.target)) {
      return;
    }
    const { code } = event;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      event.preventDefault();
    }
    pressedKeys.add(code);

    if ((code === 'KeyE' || code === 'Space') && !event.repeat && activeTrigger) {
      void interact();
    } else if (
      (code === 'Space' || code === 'KeyF') &&
      !event.repeat &&
      cameraMode === 'follow'
    ) {
      mitoRig.triggerJump();
      if (!currentReducedMotion && activeZoneId !== 'aldea_brisa_casa') {
        pendingJumpLandingTimer = 0.42;
      }
    } else if (code === 'Digit1' && !event.repeat && cameraMode === 'follow') {
      mitoRig.triggerEmote('wave');
    } else if (code === 'Digit2' && !event.repeat && cameraMode === 'follow') {
      mitoRig.triggerEmote('celebrate');
    }
  };

  const handleKeyUp = (event: KeyboardEvent) => {
    pressedKeys.delete(event.code);
  };

  const handleWindowBlur = () => {
    pressedKeys.clear();
    pointerDraggingFollow = false;
  };

  const handleCanvasPointerDown = (event: PointerEvent) => {
    if (cameraMode !== 'follow' || event.button !== 0) {
      return;
    }
    pointerDraggingFollow = true;
    lastPointerX = event.clientX;
  };

  const handleCanvasPointerMove = (event: PointerEvent) => {
    if (!pointerDraggingFollow || cameraMode !== 'follow') {
      return;
    }
    const dx = event.clientX - lastPointerX;
    lastPointerX = event.clientX;
    followYaw = clampFollowYaw(activeZoneId, followYaw - dx * 0.0055);
  };

  const handleCanvasPointerUp = () => {
    pointerDraggingFollow = false;
  };

  const handleCanvasWheel = (event: WheelEvent) => {
    if (cameraMode !== 'follow') {
      return;
    }
    const framing = getFollowFraming(activeZoneId);
    followDistance = Math.max(
      framing.minDistance,
      Math.min(framing.maxDistance, followDistance + Math.sign(event.deltaY) * 0.55)
    );
  };

  let tabHidden = typeof document !== 'undefined' && document.hidden;

  const handleVisibilityChange = () => {
    tabHidden = document.hidden;
    if (!tabHidden) {
      // Reset frame timestamp on tab return to avoid delta spikes
      lastFrameTimestamp = performance.now();
    } else {
      handleWindowBlur();
    }
  };

  window.addEventListener('resize', handleResize);
  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('keyup', handleKeyUp);
  window.addEventListener('blur', handleWindowBlur);
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }
  canvas.addEventListener('webglcontextlost', handleContextLost);
  canvas.addEventListener('webglcontextrestored', handleContextRestored);
  canvas.addEventListener('pointerdown', handleCanvasPointerDown);
  window.addEventListener('pointermove', handleCanvasPointerMove);
  window.addEventListener('pointerup', handleCanvasPointerUp);
  window.addEventListener('pointercancel', handleCanvasPointerUp);
  canvas.addEventListener('wheel', handleCanvasWheel, { passive: true });

  const tick = () => {
    if (disposed) {
      return;
    }

    if (tabHidden) {
      cancelNextFrame = managed.scheduleNextFrame(tick);
      return;
    }

    const now = performance.now();
    const deltaMs = now - lastFrameTimestamp;
    lastFrameTimestamp = now;
    const dt = Math.min(0.05, Math.max(0.001, deltaMs / 1000));
    elapsedSeconds += dt;

    if (deltaMs > 0 && deltaMs < 1000) {
      rollingFrameDeltas.push(deltaMs);
      if (rollingFrameDeltas.length > 90) {
        rollingFrameDeltas.shift();
      }
    }

    // E16 Camera yaw keys (Q / R) in follow mode
    if (cameraMode === 'follow' && benchmarkState !== 'running' && !inputPaused) {
      const yawTurn =
        (pressedKeys.has('KeyQ') ? 1 : 0) - (pressedKeys.has('KeyR') ? 1 : 0);
      if (yawTurn !== 0) {
        followYaw = clampFollowYaw(activeZoneId, followYaw + yawTurn * 1.8 * dt);
      }
    }

    // E16 Deterministic third-person locomotion & collision step
    if (activeZone && transitionState === 'active' && !inputPaused) {
      const keyMoveX =
        (pressedKeys.has('KeyD') || pressedKeys.has('ArrowRight') ? 1 : 0) -
        (pressedKeys.has('KeyA') || pressedKeys.has('ArrowLeft') ? 1 : 0);
      const keyMoveZ =
        (pressedKeys.has('KeyS') || pressedKeys.has('ArrowDown') ? 1 : 0) -
        (pressedKeys.has('KeyW') || pressedKeys.has('ArrowUp') ? 1 : 0);
      const moveX = keyMoveX !== 0 ? keyMoveX : virtualMoveX;
      const moveZ = keyMoveZ !== 0 ? keyMoveZ : virtualMoveZ;
      const sprint =
        pressedKeys.has('ShiftLeft') || pressedKeys.has('ShiftRight') || virtualSprint;

      const effectiveCameraYaw =
        cameraMode === 'follow'
          ? followYaw
          : Math.atan2(
              camera.position.x - controls.target.x,
              camera.position.z - controls.target.z
            );

      const prevYaw = playerState.yaw;
      const prevTriggerId = activeTrigger?.id ?? null;
      const step = stepCharacterMovement(activeZoneId, playerState, {
        moveX,
        moveZ,
        cameraYaw: effectiveCameraYaw,
        sprint,
        dt,
      });
      playerState = step.state;
      activeTrigger = step.activeTrigger;
      syncMitoTransform();

      let yawDelta = playerState.yaw - prevYaw;
      if (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
      if (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
      const turnRate = dt > 0 ? yawDelta / dt : 0;

      const walkRatio = Math.min(1, playerState.speed / SPRINT_SPEED_MPS);
      mitoRig.animate(
        elapsedSeconds,
        currentReducedMotion,
        walkRatio,
        dt,
        playerState.isSprinting,
        turnRate
      );

      // Emit telemetry immediately when crossing a trigger boundary so HUD prompt is instant
      if ((activeTrigger?.id ?? null) !== prevTriggerId) {
        lastTelemetryEmit = now;
        options.onTelemetry(buildTelemetry());
      }
    } else {
      mitoRig.animate(elapsedSeconds, currentReducedMotion, 0, dt, false, 0);
    }

    // Dynamic 24-hour diurnal cycle & procedural weather simulation
    weatherState = stepWeatherState(weatherState, dt, currentReducedMotion);
    applyDynamicSolarLighting();

    // Adaptive 60+ FPS governor (DPR + shadow cadence + emergency 1024 shadow fallback)
    adaptivePerfState = stepAdaptivePerformanceState(
      adaptivePerfState,
      deltaMs,
      isSoftwareWebGL
    );
    const adaptiveResolution = applyAdaptiveResolution(false);

    particlePerfState = stepParticlePerformanceState(particlePerfState, dt * 1000, {
      isMobileViewport: typeof window !== 'undefined' && window.innerWidth < 768,
      isSoftwareWebGL,
      reducedMotion: currentReducedMotion,
    });

    weatherParticles.update({
      dt,
      elapsedSec: elapsedSeconds,
      anchorX: cameraMode === 'orbit' ? controls.target.x : playerState.x,
      anchorZ: cameraMode === 'orbit' ? controls.target.z : playerState.z,
      areaRadius: activeZoneId === 'aldea_brisa_casa' ? 6.8 : 24,
      rainFactor: lastAtmosphereEval.visualRainFactor,
      windStrength: lastAtmosphereEval.windStrength,
      fireflyIntensity: lastAtmosphereEval.fireflyIntensity,
      plazaDustIntensity: lastAtmosphereEval.plazaDustIntensity,
      densityScale: particlePerfState.densityScale * adaptiveResolution.particleScale,
      visible: activeZone !== null && transitionState === 'active',
      reducedMotion: currentReducedMotion,
      groundHeightAt: (x, z) => activeZone?.groundHeightAt(x, z) ?? playerGroundY,
    });

    // Surface-aware Low Poly footstep dust & grass blade particles
    const footstepSurface = resolveFootstepSurface(
      activeZoneId,
      playerState.x,
      playerState.z
    );
    if (pendingJumpLandingTimer > 0) {
      pendingJumpLandingTimer -= dt;
      if (pendingJumpLandingTimer <= 0 && footstepSurface) {
        footstepParticles.emitLandingBurst(
          playerState.x,
          playerGroundY,
          playerState.z,
          footstepSurface
        );
      }
    }
    footstepParticles.update({
      dt,
      x: playerState.x,
      y: playerGroundY,
      z: playerState.z,
      yaw: playerState.yaw,
      speed: transitionState === 'active' && !inputPaused ? playerState.speed : 0,
      isSprinting: playerState.isSprinting,
      surface: footstepSurface,
      enabled:
        activeZone !== null && transitionState === 'active' && footstepSurface !== null,
      reducedMotion: currentReducedMotion,
    });

    // E17 Animate active zone procedural NPCs (idle breathing, subtle turn toward Mito, quest indicators)
    for (let i = 0; i < activeNpcRigs.length; i += 1) {
      activeNpcRigs[i].animate(
        elapsedSeconds,
        currentReducedMotion,
        playerState.x,
        playerState.z,
        dt
      );
    }

    // Update single pooled proximity focus cue (doorway directional chevron or object focus pointer)
    activeTriggerSignage?.update(
      activeTrigger,
      elapsedSeconds,
      dt,
      currentReducedMotion,
      inputPaused
    );

    // Camera update (Benchmark > Follow > Orbit)
    if (benchmarkState === 'running') {
      benchmarkElapsedSec += dt;
      benchmarkSamples.push(deltaMs);
      const durationSec = 4.2;
      const progress = Math.min(1, benchmarkElapsedSec / durationSec);
      benchmarkProgressPct = Math.round(progress * 100);
      const angle = progress * Math.PI * 2;
      const preset = getZoneManifest(activeZoneId).cameraPreset;
      const baseRadius = Math.hypot(preset.position[0], preset.position[2]);
      camera.position.set(
        Math.cos(angle) * baseRadius,
        preset.position[1],
        Math.sin(angle) * baseRadius
      );
      controls.target.set(...preset.target);
      controls.update();
      if (progress >= 1) {
        benchmarkState = 'completed';
        lastBenchmarkSummary = computeFrameTimeStats(benchmarkSamples);
        cameraMode = benchmarkReturnCameraMode;
        applyCameraPreset(activeZoneId, false);
        options.onTelemetry(buildTelemetry());
      }
    } else if (cameraMode === 'follow') {
      computeFollowCameraTargets();
      if (currentReducedMotion) {
        camera.position.copy(_targetCamPos);
        controls.target.copy(_targetLookAt);
      } else {
        const posLambda = 8.2;
        const lookLambda = 11.5;
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          _targetCamPos.x,
          posLambda,
          dt
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          _targetCamPos.y,
          posLambda,
          dt
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          _targetCamPos.z,
          posLambda,
          dt
        );
        controls.target.x = THREE.MathUtils.damp(
          controls.target.x,
          _targetLookAt.x,
          lookLambda,
          dt
        );
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          _targetLookAt.y,
          lookLambda,
          dt
        );
        controls.target.z = THREE.MathUtils.damp(
          controls.target.z,
          _targetLookAt.z,
          lookLambda,
          dt
        );
      }
      containCameraPosition(controls.target, camera.position, 'follow');
      camera.lookAt(controls.target);
    } else {
      if (cameraGliding) {
        const lambda = 6.5;
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          _targetCamPos.x,
          lambda,
          dt
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          _targetCamPos.y,
          lambda,
          dt
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          _targetCamPos.z,
          lambda,
          dt
        );
        controls.target.x = THREE.MathUtils.damp(
          controls.target.x,
          _targetLookAt.x,
          lambda,
          dt
        );
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          _targetLookAt.y,
          lambda,
          dt
        );
        controls.target.z = THREE.MathUtils.damp(
          controls.target.z,
          _targetLookAt.z,
          lambda,
          dt
        );
        if (
          camera.position.distanceToSquared(_targetCamPos) < 0.002 &&
          controls.target.distanceToSquared(_targetLookAt) < 0.002
        ) {
          camera.position.copy(_targetCamPos);
          controls.target.copy(_targetLookAt);
          cameraGliding = false;
        }
      }
      controls.update();
      if (containCameraPosition(controls.target, camera.position, 'orbit')) {
        camera.lookAt(controls.target);
      }
    }

    activeZone?.update(dt, elapsedSeconds, currentReducedMotion);
    activeZone?.updateCameraView?.(camera.position, controls.target);
    syncCompanionAndEcoVisuals(dt, elapsedSeconds, false);

    if (!contextLost) {
      if (
        sunLight.castShadow &&
        shouldUpdateShadowMap(
          adaptivePerfState.frameCounter,
          adaptiveResolution.shadowUpdateStride,
          shadowMapDirty
        )
      ) {
        renderer.shadowMap.needsUpdate = true;
        shadowMapDirty = false;
      }
      renderer.render(scene, camera);
    }

    if (options.onTriggerAnchorFrame) {
      if (!activeTrigger || inputPaused || !activeZone || transitionState !== 'active') {
        if (lastAnchorKey !== 'none') {
          lastAnchorKey = 'none';
          options.onTriggerAnchorFrame(null);
        }
      } else {
        const npcRig =
          activeTrigger.kind === 'npc' && activeTrigger.npcId
            ? activeNpcRigs.find((rig) => rig.npcId === activeTrigger?.npcId)
            : undefined;
        const groundY = activeZone.groundHeightAt(activeTrigger.x, activeTrigger.z);
        const anchorOffsetY = resolveTriggerAnchorHeight(
          activeTrigger,
          npcRig?.effectiveHeight
        );
        _triggerAnchorWorld.set(
          activeTrigger.x,
          groundY + anchorOffsetY,
          activeTrigger.z
        );
        _triggerAnchorWorld.project(camera);
        const vpW = canvas.clientWidth || renderer.domElement.width;
        const vpH = canvas.clientHeight || renderer.domElement.height;
        const projected = clampProjectedTriggerAnchor(
          activeTrigger.id,
          _triggerAnchorWorld.x,
          _triggerAnchorWorld.y,
          _triggerAnchorWorld.z,
          vpW,
          vpH
        );
        const nextKey = projected.visible
          ? `${projected.triggerId}:${projected.xPx}:${projected.yPx}`
          : 'hidden';
        if (nextKey !== lastAnchorKey) {
          lastAnchorKey = nextKey;
          options.onTriggerAnchorFrame(projected.visible ? projected : null);
        }
      }
    }

    if (options.onAudioListenerFrame && now - lastAudioEmit >= 60) {
      lastAudioEmit = now;
      const audioCameraYaw =
        cameraMode === 'follow'
          ? followYaw
          : Math.atan2(
              camera.position.x - controls.target.x,
              camera.position.z - controls.target.z
            );
      options.onAudioListenerFrame({
        zoneId: activeZoneId,
        x: playerState.x,
        z: playerState.z,
        cameraYaw: audioCameraYaw,
        rainIntensity: lastAtmosphereEval.rainAudioLevel,
      });
    }

    const telemetryIntervalMs = playerState.isMoving ? 180 : 350;
    if (now - lastTelemetryEmit >= telemetryIntervalMs) {
      lastTelemetryEmit = now;
      options.onTelemetry(buildTelemetry());
    }

    cancelNextFrame = managed.scheduleNextFrame(tick);
  };

  // Boot initial zone and start paced render loop
  void loadZone(activeZoneId, options.initialSpawnPointId, true).then(() => {
    if (!disposed) {
      lastFrameTimestamp = performance.now();
      cancelNextFrame = managed.scheduleNextFrame(tick);
    }
  });

  return {
    loadZone: (zoneId, spawnPointId) => loadZone(zoneId, spawnPointId, false),
    setQuality(quality) {
      applyQualitySettings(quality);
      options.onTelemetry(buildTelemetry());
    },
    setPalette(palette) {
      applyPaletteTheme(palette);
      options.onTelemetry(buildTelemetry());
    },
    setAtmospherePreferences(patch, snapTransition = false) {
      if (patch.ambientParticlesEnabled !== undefined) {
        ambientParticlesEnabled = patch.ambientParticlesEnabled;
      }
      weatherState = applyAtmospherePreferences(
        weatherState,
        patch,
        snapTransition || currentReducedMotion
      );
      applyDynamicSolarLighting();
      options.onTelemetry(buildTelemetry());
    },
    setSolarCycleMode(mode) {
      solarCycleState = setSolarCycleMode(solarCycleState, mode);
      weatherState = applyAtmospherePreferences(
        weatherState,
        { timeCycleMode: mode === 'auto' ? 'auto' : 'fixed' },
        false
      );
      applyDynamicSolarLighting();
      options.onTelemetry(buildTelemetry());
    },
    setSolarPhase(phase) {
      solarCycleState = setSolarCycleManualPhase(solarCycleState, phase);
      const mappedHour = 13.0 + Math.max(0, Math.min(1, phase)) * 5.6;
      weatherState = applyAtmospherePreferences(
        weatherState,
        { timeCycleMode: 'fixed', fixedTimeHour: mappedHour },
        false
      );
      applyDynamicSolarLighting();
      options.onTelemetry(buildTelemetry());
    },
    setReducedMotion(reducedMotion) {
      currentReducedMotion = reducedMotion;
    },
    setCameraMode(mode) {
      if (cameraMode === mode) {
        return;
      }
      cameraMode = mode;
      pointerDraggingFollow = false;
      applyCameraPreset(activeZoneId, false);
      options.onTelemetry(buildTelemetry());
    },
    setInteriorArchetype(archetype) {
      hasExplicitInteriorArchetypeOverride = true;
      if (activeInteriorArchetype === archetype) {
        return;
      }
      activeInteriorArchetype = archetype;
      activeZone?.setInteriorArchetype?.(archetype);
      recomputeCachedZoneStats();
      applyDynamicSolarLighting(true);
      options.onTelemetry(buildTelemetry());
    },
    setAppearance(appearance) {
      if (!disposed) {
        mitoRig.updateAppearance(appearance);
        cachedMitoTriangles = countObjectTriangles(mitoRig.root);
      }
    },
    setInputPaused(paused) {
      inputPaused = paused;
      if (paused) {
        pressedKeys.clear();
        pointerDraggingFollow = false;
      }
    },
    setNpcIndicator(npcId, state) {
      npcIndicators = { ...npcIndicators, [npcId]: state };
      for (const rig of activeNpcRigs) {
        if (rig.npcId === npcId) {
          rig.setIndicatorState(state);
        }
      }
    },
    setNpcIndicators(indicators) {
      npcIndicators = indicators;
      for (const rig of activeNpcRigs) {
        rig.setIndicatorState(indicators[rig.npcId] ?? 'dialogue');
      }
    },
    setCompanionState(state) {
      const wasNimbo = nimboFollowing;
      const wasPixel = pixelFollowing;
      nimboFollowing = state.nimboFollowing;
      firstEcoCleared = state.firstEcoCleared;
      if (state.nimboForm) {
        nimboRig.setForm(state.nimboForm);
      }
      if (state.pixelFollowing !== undefined) {
        pixelFollowing = state.pixelFollowing;
      }
      if (state.pixelForm) {
        pixelRig.setForm(state.pixelForm);
      }
      if (state.bosqueEcoCleared !== undefined) {
        bosqueEcoCleared = state.bosqueEcoCleared;
      }
      if (state.extraFollower !== undefined) {
        const nextExtra = state.extraFollower;
        if (!nextExtra) {
          if (extraFollowerRig) {
            scene.remove(extraFollowerRig.root);
            extraFollowerRig.dispose();
            extraFollowerRig = null;
          }
          extraFollowerId = null;
          extraInitialized = false;
        } else {
          if (extraFollowerId !== nextExtra.id) {
            if (extraFollowerRig) {
              scene.remove(extraFollowerRig.root);
              extraFollowerRig.dispose();
            }
            extraFollowerRig = buildPrimaryRig(nextExtra.id);
            scene.add(extraFollowerRig.root);
            extraFollowerId = nextExtra.id;
            extraInitialized = false;
          }
          extraFollowerRig?.setForm(nextExtra.form);
        }
      }
      if (nimboFollowing && !wasNimbo) {
        nimboInitialized = false;
      }
      if (pixelFollowing && !wasPixel) {
        pixelInitialized = false;
      }
      syncCompanionAndEcoVisuals(0.016, elapsedSeconds, !wasNimbo || !wasPixel);
    },
    setVirtualMovement(moveX, moveZ, sprint = false) {
      virtualMoveX = Math.max(-1, Math.min(1, moveX));
      virtualMoveZ = Math.max(-1, Math.min(1, moveZ));
      virtualSprint = sprint;
    },
    interact,
    resetCamera() {
      applyCameraPreset(activeZoneId, false);
    },
    startBenchmarkSweep() {
      benchmarkReturnCameraMode = cameraMode;
      cameraMode = 'orbit';
      controls.enabled = true;
      benchmarkState = 'running';
      benchmarkProgressPct = 0;
      benchmarkElapsedSec = 0;
      benchmarkSamples = [];
      cameraGliding = false;
      options.onTelemetry(buildTelemetry());
    },
    runLeakStressTest,
    getTelemetry: buildTelemetry,
    getResourceLedger,
    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      transitionToken += 1;
      if (cancelNextFrame) {
        cancelNextFrame();
        cancelNextFrame = null;
      }
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleWindowBlur);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      canvas.removeEventListener('pointerdown', handleCanvasPointerDown);
      window.removeEventListener('pointermove', handleCanvasPointerMove);
      window.removeEventListener('pointerup', handleCanvasPointerUp);
      window.removeEventListener('pointercancel', handleCanvasPointerUp);
      canvas.removeEventListener('wheel', handleCanvasWheel);
      controls.removeEventListener('start', handleControlsStart);
      unloadActiveZone();
      scene.remove(footstepParticles.group);
      footstepParticles.dispose();
      scene.remove(weatherParticles.group);
      weatherParticles.dispose();
      scene.remove(mitoRig.root);
      contactShadowTex?.dispose();
      mitoRig.dispose();
      scene.remove(nimboRig.root);
      nimboRig.dispose();
      scene.remove(pixelRig.root);
      pixelRig.dispose();
      if (extraFollowerRig) {
        scene.remove(extraFollowerRig.root);
        extraFollowerRig.dispose();
        extraFollowerRig = null;
      }
      scene.remove(ecoRig.root);
      ecoRig.dispose();
      scene.remove(skyDome.mesh);
      disposeObject3DTree(skyDome.mesh);
      assetManager.disposeAll();
      controls.dispose();
      managed.dispose();
    },
  };
}
