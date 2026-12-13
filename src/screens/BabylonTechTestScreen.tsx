import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Box,
  ChevronDown,
  ChevronUp,
  Clock,
  Cloud,
  CloudFog,
  CloudRain,
  Compass,
  DoorOpen,
  Eye,
  Home,
  MessageCircle,
  Moon,
  Play,
  RotateCcw,
  Save,
  ShieldCheck,
  Signpost,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Terminal,
  Video,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import {
  createProceduralAudioEngine,
  type ProceduralAudioEngine,
} from '../adapters/proceduralAudioEngine';
import { classifyTriggerSoundEvent } from '../core/spatialAudio';
import { getNpcsForZone } from '../content/narrativeCatalog';
import {
  COZY_INTERIOR_THEMES,
  INTERIOR_ARCHETYPE_IDS,
  type InteriorArchetypeId,
} from '../core/cozyInteriorThemes';
import { getCompanionSpecies } from '../core/companionCatalog';
import { getLocationDossier } from '../core/territoryAtlas';
import type { ProtagonistProfile } from '../core/avatar';
import {
  CAMPAIGN_ENDING_FLAGS,
  type CampaignEncounterId,
  type CampaignEndingId,
} from '../core/campaignCatalog';
import {
  completeCampaignChapter,
  getActiveChapterForEncounter,
} from '../core/campaignEngine';
import {
  ECO_ESPEJISMO_DATOS,
  ENCOUNTER_ASTER_THRESHOLD,
  ENCOUNTER_IVO_DUEL,
  ENCOUNTER_NEXO_CORE,
  FIRST_ECO_ENCOUNTER,
  type EcoEncounterDef,
} from '../core/combatEngine';
import {
  approveCertification,
  awardCompanionXp,
  toggleEquippedFunction,
  type CompanionProgressState,
} from '../core/companionState';
import {
  activateCompanion,
  deactivateCompanion,
  getActiveCompanions,
  getCompanionFromRoster,
  recruitCompanion,
  syncTeamRosterWithWorkshop,
  updateCompanionInRoster,
  type TeamRosterState,
} from '../core/teamEngine';
import {
  advanceWorkshopByActivity,
  advanceWorkshopByPlaySeconds,
  assignAgentToTraining,
  canAgentEnterCombat,
  cancelTrainingWithoutLoss,
  claimTrainingReward,
  isAgentTraining,
  runRecoveryStation,
  toggleWorkshopModule,
  type WorkshopState,
} from '../core/workshopEngine';
import type { LocaleCode } from '../core/i18n';
import type { StoryFlagMap } from '../core/narrativeEngine';
import type { E23MinigameId } from '../core/primaryMinigames';
import type { PrimaryAgentSlug } from '../core/saveMigrations';
import type { SaveSlotNumber } from '../core/saves';
import type { DioramaPalette } from '../core/settings';
import {
  DEFAULT_ATMOSPHERE_PREFERENCES,
  formatTimeOfDay,
  TIME_PRESET_HOURS,
  VALID_TIME_CYCLE_MODES,
  VALID_WEATHER_MODES,
  type AtmospherePreferences,
  type TimeCycleMode,
  type TimePresetId,
  type WeatherMode,
} from '../core/weatherSystem';
import {
  E08_BUDGET_LIMITS,
  evaluateSceneBudgetCompliance,
  type RenderQualityPreset,
} from '../core/engineBenchmark';
import type { ProjectedTriggerAnchor, ZoneTrigger } from '../core/worldCollision';
import { ALPHA_ZONE_IDS, getZoneManifest, type WorldZoneId } from '../core/worldManifest';
import type {
  CameraControlMode,
  SceneManagerTelemetry,
  WorldSceneManagerController,
} from '../engine/sceneManager';
import { NPCInstance } from '../components/diorama/NPCInstance';
import { CombatEncounterOverlay } from '../components/world/CombatEncounterOverlay';
import { CompanionSheetModal } from '../components/world/CompanionSheetModal';
import { LluviaDeDatosOverlay } from '../components/world/LluviaDeDatosOverlay';
import { PatronPerdidoOverlay } from '../components/world/PatronPerdidoOverlay';
import { PrimaryMinigameOverlay } from '../components/world/PrimaryMinigameOverlay';
import { CampaignChronicleModal } from '../components/world/CampaignChronicleModal';
import { WorldAtlasModal } from '../components/world/WorldAtlasModal';
import { WorkshopModal } from '../components/world/WorkshopModal';
import { useNarrative } from '../components/world/NarrativeContext';
import {
  DialogueModal,
  NarrativeToast,
  QuestHudTracker,
  QuestJournalModal,
} from '../components/world/NarrativeHudOverlay';
import { WorldMinimapHud } from '../components/world/WorldMinimapHud';

interface BabylonTechTestScreenProps {
  readonly locale: LocaleCode;
  readonly profile: ProtagonistProfile;
  readonly initialZoneId?: WorldZoneId;
  readonly initialSpawnPointId?: string;
  readonly activeSlotNumber: SaveSlotNumber | null;
  readonly teamRoster: TeamRosterState;
  readonly onUpdateTeamRoster: (
    updater: TeamRosterState | ((prev: TeamRosterState) => TeamRosterState)
  ) => void;
  readonly workshopState: WorkshopState;
  readonly onUpdateWorkshopState: (
    updater: WorkshopState | ((prev: WorkshopState) => WorkshopState)
  ) => void;
  readonly palette: DioramaPalette;
  readonly reducedMotion: boolean;
  readonly masterVolume?: number;
  readonly musicVolume?: number;
  readonly sfxVolume?: number;
  readonly audioMuted?: boolean;
  readonly timeCycleMode?: TimeCycleMode;
  readonly fixedTimeHour?: number;
  readonly weatherMode?: WeatherMode;
  readonly ambientParticlesEnabled?: boolean;
  readonly developerMode?: boolean;
  readonly onToggleDeveloperMode?: () => void;
  readonly onUpdateAtmosphere?: (patch: Partial<AtmospherePreferences>) => void;
  readonly onToggleAudioMuted?: () => void;
  readonly onChangePalette: (palette: DioramaPalette) => void;
  readonly onSaveSafePoint: (
    zoneId: WorldZoneId,
    safePointId: string,
    storyFlags: StoryFlagMap,
    trackedQuestId: string | null,
    nimboState?: CompanionProgressState,
    workshopState?: WorkshopState,
    teamRoster?: TeamRosterState
  ) => Promise<{ readonly slotNumber: SaveSlotNumber; readonly revision: number }>;
  readonly onBack: () => void;
  readonly onGoHome?: () => void;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

const QUALITIES: readonly RenderQualityPreset[] = ['low', 'medium', 'high'] as const;
const PALETTES: readonly DioramaPalette[] = ['adventure', 'dusk', 'frost'] as const;

const PALETTE_SWATCH_SOLID: Readonly<Record<DioramaPalette, string>> = {
  adventure: '#5fa833',
  dusk: '#b8724e',
  frost: '#5a8ab0',
};

export function BabylonTechTestScreen({
  locale,
  profile,
  initialZoneId = 'aldea_brisa_plaza',
  initialSpawnPointId,
  activeSlotNumber,
  teamRoster,
  onUpdateTeamRoster,
  workshopState,
  onUpdateWorkshopState,
  palette,
  reducedMotion,
  masterVolume = 75,
  musicVolume = 65,
  sfxVolume = 80,
  audioMuted,
  timeCycleMode,
  fixedTimeHour,
  weatherMode,
  ambientParticlesEnabled,
  developerMode,
  onToggleDeveloperMode,
  onUpdateAtmosphere,
  onToggleAudioMuted,
  onChangePalette,
  onSaveSafePoint,
  onBack,
  onGoHome,
  t,
}: BabylonTechTestScreenProps) {
  const {
    catalog,
    storyFlags,
    trackedQuestId,
    activeDialogue,
    notification,
    evaluatedQuests,
    trackedQuest,
    activeObjectives,
    npcIndicators,
    activeQuestCount,
    completedQuestCount,
    dispatchEvent,
    startDialogue,
    advanceDialogue,
    closeDialogue,
    setTrackedQuest,
    dismissNotification,
  } = useNarrative();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const floatingAnchorRef = useRef<HTMLDivElement | null>(null);
  const lastProjectedAnchorRef = useRef<ProjectedTriggerAnchor | null>(null);
  const [lastFloatingTrigger, setLastFloatingTrigger] = useState<ZoneTrigger | null>(
    null
  );
  const [floatingAnchorTriggerId, setFloatingAnchorTriggerId] = useState<string | null>(
    null
  );
  const controllerRef = useRef<WorldSceneManagerController | null>(null);
  const audioEngineRef = useRef<ProceduralAudioEngine | null>(null);
  const initialPaletteRef = useRef<DioramaPalette>(palette);
  const initialReducedRef = useRef<boolean>(reducedMotion);
  const initialAppearanceRef = useRef(profile.appearance);
  const initialZoneRef = useRef<WorldZoneId>(initialZoneId);
  const initialSpawnRef = useRef<string | undefined>(initialSpawnPointId);
  const storyFlagsRef = useRef<StoryFlagMap>(storyFlags);
  const initialIndicatorsRef = useRef(npcIndicators);
  const [localAudioMuted, setLocalAudioMuted] = useState(false);
  const effectiveAudioMuted = audioMuted ?? localAudioMuted;
  const [localAtmosphere, setLocalAtmosphere] = useState<AtmospherePreferences>(() => ({
    timeCycleMode: timeCycleMode ?? DEFAULT_ATMOSPHERE_PREFERENCES.timeCycleMode,
    fixedTimeHour: fixedTimeHour ?? DEFAULT_ATMOSPHERE_PREFERENCES.fixedTimeHour,
    weatherMode: weatherMode ?? DEFAULT_ATMOSPHERE_PREFERENCES.weatherMode,
    ambientParticlesEnabled:
      ambientParticlesEnabled ?? DEFAULT_ATMOSPHERE_PREFERENCES.ambientParticlesEnabled,
  }));
  const effectiveAtmosphere = useMemo<AtmospherePreferences>(
    () => ({
      timeCycleMode: timeCycleMode ?? localAtmosphere.timeCycleMode,
      fixedTimeHour: fixedTimeHour ?? localAtmosphere.fixedTimeHour,
      weatherMode: weatherMode ?? localAtmosphere.weatherMode,
      ambientParticlesEnabled:
        ambientParticlesEnabled ?? localAtmosphere.ambientParticlesEnabled,
    }),
    [timeCycleMode, fixedTimeHour, weatherMode, ambientParticlesEnabled, localAtmosphere]
  );
  const initialAtmosphereRef = useRef<AtmospherePreferences>(effectiveAtmosphere);
  const handleUpdateAtmosphere = useCallback(
    (patch: Partial<AtmospherePreferences>) => {
      setLocalAtmosphere((prev) => ({ ...prev, ...patch }));
      onUpdateAtmosphere?.(patch);
    },
    [onUpdateAtmosphere]
  );
  const [weatherMenuOpen, setWeatherMenuOpen] = useState(false);
  const [localDeveloperMode, setLocalDeveloperMode] = useState(false);
  const effectiveDeveloperMode = developerMode ?? localDeveloperMode;
  const [devModeToast, setDevModeToast] = useState<string | null>(null);
  const initialAudioPrefsRef = useRef({
    masterVolume,
    musicVolume,
    sfxVolume,
    muted: effectiveAudioMuted,
  });

  const [sceneController, setSceneController] =
    useState<WorldSceneManagerController | null>(null);
  const [quality, setQuality] = useState<RenderQualityPreset>('medium');
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [telemetry, setTelemetry] = useState<SceneManagerTelemetry | null>(null);
  const [dockExpanded, setDockExpanded] = useState(false);
  const [interiorArchetype, setInteriorArchetype] = useState<InteriorArchetypeId>('home');

  const handleSelectInteriorArchetype = useCallback((next: InteriorArchetypeId) => {
    setInteriorArchetype(next);
    controllerRef.current?.setInteriorArchetype(next);
  }, []);

  const handleToggleDeveloperMode = useCallback(() => {
    const nextEnabled = !effectiveDeveloperMode;
    if (!nextEnabled) {
      setDockExpanded(false);
      setWeatherMenuOpen(false);
    }
    if (onToggleDeveloperMode) {
      onToggleDeveloperMode();
    } else {
      setLocalDeveloperMode(nextEnabled);
    }
    setDevModeToast(
      nextEnabled ? t('developerMode.enabledToast') : t('developerMode.disabledToast')
    );
  }, [effectiveDeveloperMode, onToggleDeveloperMode, t]);

  useEffect(() => {
    if (!devModeToast) {
      return;
    }
    const timer = window.setTimeout(() => setDevModeToast(null), 2400);
    return () => window.clearTimeout(timer);
  }, [devModeToast]);
  const [leakTesting, setLeakTesting] = useState(false);
  const [savingSafePoint, setSavingSafePoint] = useState(false);
  const [safePointNotice, setSafePointNotice] = useState<string | null>(null);
  const [activeInspection, setActiveInspection] = useState<ZoneTrigger | null>(null);
  const [journalOpen, setJournalOpen] = useState(false);
  const [companionSheetOpen, setCompanionSheetOpen] = useState(false);
  const [workshopOpen, setWorkshopOpen] = useState(false);
  const [atlasOpen, setAtlasOpen] = useState(false);
  const [campaignOpen, setCampaignOpen] = useState(false);
  const [activeCombatEncounter, setActiveCombatEncounter] =
    useState<EcoEncounterDef | null>(null);
  const [lluviaOpen, setLluviaOpen] = useState(false);
  const [patronOpen, setPatronOpen] = useState(false);
  const [activePrimaryMinigame, setActivePrimaryMinigame] = useState<{
    readonly agentId: PrimaryAgentSlug;
    readonly minigameId: E23MinigameId;
  } | null>(null);
  const [minimapExpanded, setMinimapExpanded] = useState(true);

  useEffect(() => {
    storyFlagsRef.current = storyFlags;
  }, [storyFlags]);

  const handleOpenNpcDialogue = useCallback(
    (npcId: string) => {
      setActiveInspection(null);
      setJournalOpen(false);
      startDialogue(npcId);
    },
    [startDialogue]
  );

  const dispatchEventRef = useRef(dispatchEvent);
  const onUpdateWorkshopStateRef = useRef(onUpdateWorkshopState);
  useEffect(() => {
    onUpdateWorkshopStateRef.current = onUpdateWorkshopState;
  }, [onUpdateWorkshopState]);
  const handleOpenNpcDialogueRef = useRef(handleOpenNpcDialogue);

  useEffect(() => {
    dispatchEventRef.current = dispatchEvent;
  }, [dispatchEvent]);

  useEffect(() => {
    handleOpenNpcDialogueRef.current = handleOpenNpcDialogue;
  }, [handleOpenNpcDialogue]);

  const narrativeToastMessage = useMemo(() => {
    if (!notification) {
      return null;
    }
    if (notification.kind === 'quest_completed') {
      return t('narrative.ui.questCompletedToast', {
        title: t(notification.titleKey),
      });
    }
    if (notification.kind === 'quest_started') {
      return t('narrative.ui.questStartedToast', {
        title: t(notification.titleKey),
      });
    }
    if (notification.labelKey) {
      return t('narrative.ui.objectiveCompletedToast', {
        label: t(notification.labelKey),
      });
    }
    return null;
  }, [notification, t]);

  // Auto-dismiss subtle narrative toast cleanly
  useEffect(() => {
    if (!notification) {
      return;
    }
    const timer = window.setTimeout(() => dismissNotification(), 4600);
    return () => window.clearTimeout(timer);
  }, [dismissNotification, notification]);

  // Procedural Web Audio engine lifecycle (lazy autoplay unlock, visibility suspend, clean dispose)
  useEffect(() => {
    const engine = createProceduralAudioEngine({
      initialPreferences: initialAudioPrefsRef.current,
      reducedMotion: initialReducedRef.current,
    });
    audioEngineRef.current = engine;

    const unlockOnGesture = () => {
      engine.unlock();
    };
    const handleVisibility = () => {
      engine.setSuspended(document.hidden);
    };

    window.addEventListener('pointerdown', unlockOnGesture, { passive: true });
    window.addEventListener('keydown', unlockOnGesture, { passive: true });
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('pointerdown', unlockOnGesture);
      window.removeEventListener('keydown', unlockOnGesture);
      document.removeEventListener('visibilitychange', handleVisibility);
      engine.dispose();
      audioEngineRef.current = null;
    };
  }, []);

  useEffect(() => {
    audioEngineRef.current?.setPreferences({
      masterVolume,
      musicVolume,
      sfxVolume,
      muted: effectiveAudioMuted,
    });
  }, [masterVolume, musicVolume, sfxVolume, effectiveAudioMuted]);

  useEffect(() => {
    audioEngineRef.current?.setReducedMotion(reducedMotion);
  }, [reducedMotion]);

  // Lazily import E15/E16/E17 WorldSceneManager ONLY when entering the 3D scene (0 KB in cold title bundle)
  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    void import('../engine/sceneManager')
      .then(({ createWorldSceneManager }) => {
        if (cancelled || !canvasRef.current) {
          return;
        }
        const controller = createWorldSceneManager({
          canvas: canvasRef.current,
          initialZoneId: initialZoneRef.current,
          initialSpawnPointId: initialSpawnRef.current,
          initialQuality: 'medium',
          initialPalette: initialPaletteRef.current,
          initialAppearance: initialAppearanceRef.current,
          initialCameraMode: 'follow',
          initialNpcIndicators: initialIndicatorsRef.current,
          initialNimboFollowing: Boolean(storyFlagsRef.current.flag_nimbo_joined),
          initialFirstEcoCleared: Boolean(storyFlagsRef.current.flag_first_eco_cleared),
          initialAtmosphere: initialAtmosphereRef.current,
          reducedMotion: initialReducedRef.current,
          onTelemetry: (snap) => {
            if (!cancelled) {
              setTelemetry(snap);
              if (snap.activeTrigger) {
                setLastFloatingTrigger(snap.activeTrigger);
              }
            }
          },
          onContextLostChange: (lost) => {
            if (!cancelled) {
              setContextLost(lost);
            }
          },
          onInspect: (trigger) => {
            if (!cancelled) {
              setActiveInspection(trigger);
              if (trigger) {
                const lastMix = audioEngineRef.current?.getLastMix();
                const inspectPan =
                  trigger.id === 'inspect_islet_lookout'
                    ? (lastMix?.abandonedPortal.pan ?? 0)
                    : 0;
                audioEngineRef.current?.playEvent(
                  classifyTriggerSoundEvent(trigger),
                  inspectPan
                );
                dispatchEventRef.current({
                  kind: 'inspect',
                  triggerId: trigger.id,
                });
                onUpdateWorkshopStateRef.current((prev) =>
                  advanceWorkshopByActivity(prev, 1)
                );
              }
            }
          },
          onPortalTravel: (trigger) => {
            if (!cancelled) {
              const lastMix = audioEngineRef.current?.getLastMix();
              const travelPan = lastMix?.forestPortal.pan ?? 0;
              audioEngineRef.current?.playEvent(
                classifyTriggerSoundEvent(trigger),
                travelPan
              );
            }
          },
          onAudioListenerFrame: (listener) => {
            if (!cancelled) {
              audioEngineRef.current?.updateSpatialListener(listener);
            }
          },
          onNpcInteract: (npcId) => {
            if (!cancelled) {
              handleOpenNpcDialogueRef.current(npcId);
            }
          },
          onZoneEntered: (zoneId) => {
            if (!cancelled) {
              dispatchEventRef.current({ kind: 'visit_zone', zoneId });
              onUpdateWorkshopStateRef.current((prev) =>
                advanceWorkshopByActivity(prev, 1)
              );
            }
          },
          onTriggerAnchorFrame: (anchor) => {
            if (cancelled) return;
            lastProjectedAnchorRef.current = anchor;
            const nextId = anchor && anchor.visible ? anchor.triggerId : null;
            setFloatingAnchorTriggerId((prev) => (prev === nextId ? prev : nextId));
            const el = floatingAnchorRef.current;
            if (el && anchor && anchor.visible) {
              el.style.transform = `translate3d(${anchor.xPx}px, ${anchor.yPx}px, 0) translate(-50%, -100%)`;
            }
          },
        });
        controllerRef.current = controller;
        setSceneController(controller);
        const initialTelemetry = controller.getTelemetry();
        setTelemetry(initialTelemetry);
        if (initialTelemetry.activeTrigger) {
          setLastFloatingTrigger(initialTelemetry.activeTrigger);
        }
        setLoadState('ready');
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadState('error');
          setLoadError(err instanceof Error ? err.message : 'WebGL initialization error');
        }
      });

    return () => {
      cancelled = true;
      setSceneController(null);
      if (controllerRef.current) {
        controllerRef.current.dispose();
        controllerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    controllerRef.current?.setPalette(palette);
  }, [palette]);

  useEffect(() => {
    controllerRef.current?.setReducedMotion(reducedMotion);
  }, [reducedMotion]);

  useEffect(() => {
    controllerRef.current?.setAppearance(profile.appearance);
  }, [profile.appearance]);

  useEffect(() => {
    controllerRef.current?.setAtmospherePreferences(effectiveAtmosphere);
  }, [effectiveAtmosphere]);

  const nimboJoined = Boolean(storyFlags.flag_nimbo_joined);
  const firstEcoCleared = Boolean(storyFlags.flag_first_eco_cleared);
  const pixelJoined = Boolean(storyFlags.flag_pixel_joined);
  const bosqueEcoCleared = Boolean(storyFlags.flag_bosque_datos_eco_cleared);
  const syncedRoster = useMemo(
    () => syncTeamRosterWithWorkshop(teamRoster, workshopState),
    [teamRoster, workshopState]
  );
  const nimboState = getCompanionFromRoster(syncedRoster, 'nimbo');
  const pixelState = getCompanionFromRoster(syncedRoster, 'pixel');
  const activeCombatTeam = getActiveCompanions(syncedRoster);
  const anyTraining = Boolean(workshopState.trainingSlot);
  const nimboTraining = isAgentTraining(workshopState, 'nimbo');
  const pixelTraining = isAgentTraining(workshopState, 'pixel');
  const teamCanFight =
    activeCombatTeam.length > 0 &&
    canAgentEnterCombat(activeCombatTeam[0].id, workshopState);

  const extraFollowerId =
    syncedRoster.activeTeamIds.find((id) => id !== 'nimbo' && id !== 'pixel') ?? null;
  const extraFollowerState = extraFollowerId
    ? getCompanionFromRoster(syncedRoster, extraFollowerId)
    : null;

  useEffect(() => {
    controllerRef.current?.setCompanionState({
      nimboFollowing:
        nimboJoined && syncedRoster.activeTeamIds.includes('nimbo') && !nimboTraining,
      firstEcoCleared,
      nimboForm: nimboState.form,
      pixelFollowing:
        pixelJoined && syncedRoster.activeTeamIds.includes('pixel') && !pixelTraining,
      pixelForm: pixelState.form,
      bosqueEcoCleared,
      extraFollower:
        extraFollowerState && !isAgentTraining(workshopState, extraFollowerState.id)
          ? { id: extraFollowerState.id, form: extraFollowerState.form }
          : null,
    });
  }, [
    bosqueEcoCleared,
    extraFollowerState,
    firstEcoCleared,
    nimboJoined,
    nimboState.form,
    nimboTraining,
    pixelJoined,
    pixelState.form,
    pixelTraining,
    syncedRoster.activeTeamIds,
    workshopState,
  ]);

  const anyModalOpen = Boolean(
    activeDialogue ||
    journalOpen ||
    activeInspection ||
    companionSheetOpen ||
    workshopOpen ||
    atlasOpen ||
    campaignOpen ||
    activeCombatEncounter ||
    lluviaOpen ||
    patronOpen ||
    activePrimaryMinigame
  );

  // Active play-time Workshop progress (only while actively playing, never real-hour offline waits)
  useEffect(() => {
    if (!anyTraining || workshopState.trainingSlot?.completed || anyModalOpen) {
      return;
    }
    const timer = window.setInterval(() => {
      onUpdateWorkshopState((prev) => advanceWorkshopByPlaySeconds(prev, 5));
    }, 5000);
    return () => window.clearInterval(timer);
  }, [
    anyModalOpen,
    anyTraining,
    onUpdateWorkshopState,
    workshopState.trainingSlot?.completed,
  ]);

  useEffect(() => {
    controllerRef.current?.setInputPaused(anyModalOpen);
  }, [anyModalOpen]);

  // Capture Escape for open modals before App's global Escape, and toggle Journal with J
  useEffect(() => {
    const handleModalKeys = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && anyModalOpen) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (activeDialogue) {
          closeDialogue();
        } else if (activeCombatEncounter) {
          setActiveCombatEncounter(null);
        } else if (lluviaOpen) {
          setLluviaOpen(false);
        } else if (patronOpen) {
          setPatronOpen(false);
        } else if (activePrimaryMinigame) {
          setActivePrimaryMinigame(null);
        } else if (companionSheetOpen) {
          setCompanionSheetOpen(false);
        } else if (workshopOpen) {
          setWorkshopOpen(false);
        } else if (atlasOpen) {
          setAtlasOpen(false);
        } else if (campaignOpen) {
          setCampaignOpen(false);
        } else if (journalOpen) {
          setJournalOpen(false);
        } else if (activeInspection) {
          setActiveInspection(null);
        }
        return;
      }

      if (
        event.code === 'KeyC' &&
        !event.repeat &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !activeDialogue &&
        !activeCombatEncounter &&
        !lluviaOpen &&
        !patronOpen
      ) {
        const target = event.target;
        if (
          target instanceof HTMLElement &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
        ) {
          return;
        }
        event.preventDefault();
        setActiveInspection(null);
        setJournalOpen(false);
        setWorkshopOpen(false);
        setCompanionSheetOpen((prev) => !prev);
        return;
      }

      if (
        event.code === 'KeyT' &&
        !event.repeat &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !activeDialogue &&
        !activeCombatEncounter &&
        !lluviaOpen &&
        !patronOpen
      ) {
        const target = event.target;
        if (
          target instanceof HTMLElement &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
        ) {
          return;
        }
        event.preventDefault();
        setActiveInspection(null);
        setJournalOpen(false);
        setCompanionSheetOpen(false);
        setAtlasOpen(false);
        setWorkshopOpen((prev) => !prev);
        return;
      }

      if (
        event.code === 'KeyG' &&
        !event.repeat &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !activeDialogue &&
        !activeCombatEncounter &&
        !lluviaOpen &&
        !patronOpen
      ) {
        const target = event.target;
        if (
          target instanceof HTMLElement &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
        ) {
          return;
        }
        event.preventDefault();
        setActiveInspection(null);
        setJournalOpen(false);
        setCompanionSheetOpen(false);
        setWorkshopOpen(false);
        setCampaignOpen(false);
        setAtlasOpen((prev) => !prev);
        return;
      }

      if (
        event.code === 'KeyK' &&
        !event.repeat &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !activeDialogue &&
        !activeCombatEncounter &&
        !lluviaOpen &&
        !patronOpen
      ) {
        const target = event.target;
        if (
          target instanceof HTMLElement &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
        ) {
          return;
        }
        event.preventDefault();
        setActiveInspection(null);
        setJournalOpen(false);
        setCompanionSheetOpen(false);
        setWorkshopOpen(false);
        setAtlasOpen(false);
        setCampaignOpen((prev) => !prev);
        return;
      }

      if (
        event.code === 'KeyJ' &&
        !event.repeat &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !activeDialogue
      ) {
        const target = event.target;
        if (
          target instanceof HTMLElement &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
        ) {
          return;
        }
        event.preventDefault();
        setActiveInspection(null);
        setJournalOpen((prev) => !prev);
        return;
      }

      if (
        !event.repeat &&
        (event.code === 'F9' || (event.altKey && event.shiftKey && event.code === 'KeyD'))
      ) {
        const target = event.target;
        if (
          target instanceof HTMLElement &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
        ) {
          return;
        }
        event.preventDefault();
        handleToggleDeveloperMode();
        return;
      }

      if (
        event.code === 'KeyM' &&
        !event.repeat &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !activeDialogue &&
        !journalOpen
      ) {
        const target = event.target;
        if (
          target instanceof HTMLElement &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
        ) {
          return;
        }
        event.preventDefault();
        setMinimapExpanded((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleModalKeys, { capture: true });
    return () =>
      window.removeEventListener('keydown', handleModalKeys, { capture: true });
  }, [
    activeCombatEncounter,
    activeDialogue,
    activeInspection,
    activePrimaryMinigame,
    anyModalOpen,
    atlasOpen,
    campaignOpen,
    closeDialogue,
    companionSheetOpen,
    handleToggleDeveloperMode,
    journalOpen,
    lluviaOpen,
    patronOpen,
    workshopOpen,
  ]);

  const handleSelectQuality = (nextQuality: RenderQualityPreset) => {
    setQuality(nextQuality);
    controllerRef.current?.setQuality(nextQuality);
  };

  const handleSelectZone = (nextZoneId: WorldZoneId) => {
    if (!controllerRef.current || leakTesting) {
      return;
    }
    const involvesForest =
      nextZoneId === 'sendero_cristales' ||
      nextZoneId === 'bosque_datos' ||
      telemetry?.activeZoneId === 'sendero_cristales' ||
      telemetry?.activeZoneId === 'bosque_datos';
    audioEngineRef.current?.playEvent(
      involvesForest ? 'travel_forest_portal' : 'travel_standard_portal'
    );
    setActiveInspection(null);
    closeDialogue();
    setJournalOpen(false);
    void controllerRef.current.loadZone(nextZoneId);
  };

  const handleToggleAudioMuted = () => {
    audioEngineRef.current?.unlock();
    if (onToggleAudioMuted) {
      onToggleAudioMuted();
    } else {
      setLocalAudioMuted((prev) => !prev);
    }
  };

  const handleToggleCameraMode = () => {
    if (!controllerRef.current) {
      return;
    }
    const nextMode: CameraControlMode =
      (telemetry?.cameraMode ?? 'follow') === 'follow' ? 'orbit' : 'follow';
    controllerRef.current.setCameraMode(nextMode);
  };

  const handleInteract = () => {
    if (!controllerRef.current || leakTesting || activeDialogue || journalOpen) {
      return;
    }
    void controllerRef.current.interact();
  };

  const handleResetCamera = () => {
    controllerRef.current?.resetCamera();
  };

  const handleRunBenchmark = () => {
    controllerRef.current?.startBenchmarkSweep();
  };

  const handleRunLeakTest = async () => {
    if (!controllerRef.current || leakTesting) {
      return;
    }
    setActiveInspection(null);
    closeDialogue();
    setJournalOpen(false);
    setLeakTesting(true);
    try {
      await controllerRef.current.runLeakStressTest();
    } finally {
      setLeakTesting(false);
    }
  };

  const handleSaveSafePoint = async () => {
    if (!telemetry || savingSafePoint || leakTesting) {
      return;
    }
    setSavingSafePoint(true);
    setSafePointNotice(null);
    try {
      const zoneId = telemetry.activeZoneId;
      const safePointId = telemetry.activeSpawnPoint.safePointId;
      const result = await onSaveSafePoint(
        zoneId,
        safePointId,
        storyFlagsRef.current,
        trackedQuest?.def.id ?? trackedQuestId,
        nimboState,
        workshopState,
        syncedRoster
      );
      setSafePointNotice(
        t('interaction.safePointSaved', {
          zone: t(getZoneManifest(zoneId).nameKey),
          slot: result.slotNumber,
          rev: result.revision,
        })
      );
    } catch {
      setSafePointNotice(t('interaction.safePointSaveError'));
    } finally {
      setSavingSafePoint(false);
    }
  };

  const activeZoneId: WorldZoneId = telemetry?.activeZoneId ?? initialZoneId;
  const activeZoneManifest = getZoneManifest(activeZoneId);
  const cameraMode: CameraControlMode = telemetry?.cameraMode ?? 'follow';
  const activeTrigger = telemetry?.activeTrigger ?? null;
  const playerPos = telemetry?.playerPosition ?? [0, 0, 0];
  const playerYaw = telemetry?.playerYaw ?? 0;
  const solarCycleMode = telemetry?.solarCycleMode ?? 'auto';
  const solarPhase = telemetry?.solarPhase ?? 0.14;
  const liveTimeOfDayHours =
    telemetry?.timeOfDayHours ?? effectiveAtmosphere.fixedTimeHour;
  const liveWeatherCondition = telemetry?.weatherCondition ?? 'clear';
  const liveDiurnalPeriod = telemetry?.diurnalPeriod ?? 'day';
  const isTransitioning =
    telemetry?.transitionState === 'loading' ||
    telemetry?.transitionState === 'disposing';

  const budgetCheck = telemetry
    ? evaluateSceneBudgetCompliance({
        drawCalls: telemetry.drawCalls,
        activeTriangles: telemetry.activeTriangles,
      })
    : null;

  const activeZoneNpcs = useMemo(
    () => getNpcsForZone(activeZoneId, catalog),
    [activeZoneId, catalog]
  );

  const floatingDisplayTrigger = activeTrigger ?? lastFloatingTrigger;
  const isFloatingTagVisible =
    loadState === 'ready' &&
    activeTrigger !== null &&
    !anyModalOpen &&
    floatingAnchorTriggerId === activeTrigger.id;

  useEffect(() => {
    const el = floatingAnchorRef.current;
    const anchor = lastProjectedAnchorRef.current;
    if (el && anchor && anchor.visible && isFloatingTagVisible) {
      el.style.transform = `translate3d(${anchor.xPx}px, ${anchor.yPx}px, 0) translate(-50%, -100%)`;
    }
  }, [isFloatingTagVisible]);

  const handleFloatingTagInteract = () => {
    if (!isFloatingTagVisible || !activeTrigger || anyModalOpen) return;
    if (activeTrigger.kind === 'npc' && activeTrigger.npcId) {
      handleOpenNpcDialogue(activeTrigger.npcId);
      return;
    }
    handleInteract();
  };

  return (
    <div
      className="relative h-screen w-screen overflow-hidden bg-[var(--app-bg)] select-none"
      data-testid="babylon-tech-screen"
      data-load-state={loadState}
      data-active-zone={activeZoneId}
      data-safe-point={telemetry?.activeSpawnPoint.safePointId ?? 'none'}
      data-save-slot={activeSlotNumber ?? 1}
      data-transition-state={telemetry?.transitionState ?? 'idle'}
      data-transition-count={telemetry?.transitionCount ?? 0}
      data-active-scopes={telemetry?.activeAssetScopes ?? 0}
      data-camera-mode={cameraMode}
      data-player-x={playerPos[0]}
      data-player-z={playerPos[2]}
      data-player-moving={telemetry?.playerMoving ? 'true' : 'false'}
      data-active-trigger={activeTrigger?.id ?? 'none'}
      data-last-interaction={telemetry?.lastInteractionId ?? 'none'}
      data-tracked-quest={trackedQuest?.def.id ?? 'none'}
      data-active-quests={activeQuestCount}
      data-active-objectives={activeObjectives.length}
      data-weather-condition={liveWeatherCondition}
      data-time-of-day={liveTimeOfDayHours.toFixed(2)}
      data-completed-quests={completedQuestCount}
      data-dialogue-open={activeDialogue ? 'true' : 'false'}
      data-journal-open={journalOpen ? 'true' : 'false'}
      data-leak-passed={
        telemetry?.lastLeakTestReport
          ? String(telemetry.lastLeakTestReport.evaluation.passed)
          : 'pending'
      }
      data-asset-source={telemetry?.assetSource ?? 'procedural'}
      data-lod-level={telemetry?.activeLodLevel ?? 'high'}
      data-quality={quality}
      data-draw-calls={telemetry?.drawCalls ?? 0}
      data-triangles={telemetry?.activeTriangles ?? 0}
      data-benchmark-state={telemetry?.benchmarkState ?? 'idle'}
      data-developer-mode={effectiveDeveloperMode ? 'true' : 'false'}
    >
      {/* Dedicated WebGL 2 Canvas Mount (sibling to HUD, zero backdrop-blur overlays) */}
      <canvas
        ref={canvasRef}
        data-testid="babylon-canvas"
        aria-label={t('techDemo3d.canvasAria')}
        className="block h-full w-full touch-none outline-none"
      />

      {/* Discreet 3D-projected floating tag anchored over the active doorway, object, or NPC (zero backdrop-blur) */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        <div
          ref={floatingAnchorRef}
          className="pointer-events-none absolute top-0 left-0 will-change-transform"
        >
          {floatingDisplayTrigger ? (
            <div
              aria-hidden={!isFloatingTagVisible}
              data-floating-visible={isFloatingTagVisible ? 'true' : 'false'}
              className={`flex flex-col items-center origin-bottom will-change-[opacity,transform] motion-reduce:transition-none ${
                reducedMotion
                  ? 'transition-none'
                  : 'transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]'
              } ${
                isFloatingTagVisible
                  ? 'opacity-100 scale-100 translate-y-0 starting:opacity-0 starting:scale-90 starting:translate-y-1.5'
                  : 'opacity-0 scale-90 translate-y-1.5 pointer-events-none'
              }`}
            >
              <button
                type="button"
                data-testid="world-floating-trigger-tag"
                data-trigger-id={floatingDisplayTrigger.id}
                data-trigger-kind={floatingDisplayTrigger.kind}
                disabled={!isFloatingTagVisible}
                tabIndex={isFloatingTagVisible ? 0 : -1}
                onClick={handleFloatingTagInteract}
                className={`inline-flex items-center gap-1.5 rounded-xl bg-slate-950/90 hover:bg-slate-900 active:scale-[0.98] border border-white/15 px-2.5 py-1.5 text-slate-100 shadow-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)] ${
                  isFloatingTagVisible
                    ? 'pointer-events-auto cursor-pointer'
                    : 'pointer-events-none'
                }`}
              >
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-white/12 px-1 font-display text-[10px] font-bold leading-none text-[var(--accent-gold)]">
                  {t('interaction.interactKeyBadge')}
                </span>
                {floatingDisplayTrigger.kind === 'portal' ? (
                  <DoorOpen
                    className="h-3.5 w-3.5 shrink-0 text-[var(--accent-gold)]"
                    aria-hidden="true"
                  />
                ) : floatingDisplayTrigger.kind === 'npc' ? (
                  <MessageCircle
                    className="h-3.5 w-3.5 shrink-0 text-emerald-300"
                    aria-hidden="true"
                  />
                ) : (
                  <Eye
                    className="h-3.5 w-3.5 shrink-0 text-teal-300"
                    aria-hidden="true"
                  />
                )}
                <span className="max-w-[175px] truncate whitespace-nowrap text-xs font-semibold leading-none">
                  {t(floatingDisplayTrigger.labelKey)}
                </span>
              </button>
              <span
                aria-hidden="true"
                className="-mt-1 h-2 w-2 rotate-45 border-r border-b border-white/15 bg-slate-950/90"
              />
            </div>
          ) : null}
        </div>
      </div>

      {/* Minimalist Translucent Top HUD Bar (keeps 3D world unobstructed) */}
      <header className="pointer-events-none absolute top-0 left-0 right-0 z-20 flex items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label={t('common.backToMenu')}
            title={t('common.backToMenu')}
            className="world-hud-btn inline-flex h-9 items-center gap-1.5 px-2.5 sm:px-3 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{t('hud.menuShort')}</span>
          </button>

          {onGoHome ? (
            <button
              type="button"
              onClick={onGoHome}
              aria-label={t('common.backToHomeAria')}
              title={t('common.backToHome')}
              data-testid="world-home-btn"
              className="world-hud-btn inline-flex h-9 w-9 items-center justify-center cursor-pointer shrink-0"
            >
              <Home className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </button>
          ) : null}

          {/* Unified Translucent Zone & Atmosphere Strip */}
          <div className="world-hud-surface-subtle relative inline-flex h-9 items-center gap-2 px-3 min-w-0">
            <span className="font-display text-xs sm:text-[13px] font-bold tracking-wide text-[var(--world-hud-ink)] truncate">
              {t(activeZoneManifest.nameKey)}
            </span>

            <span
              aria-hidden="true"
              className="hidden sm:inline text-[var(--world-hud-ink-muted)]"
            >
              ·
            </span>

            {effectiveDeveloperMode ? (
              <div className="relative flex items-center">
                <button
                  type="button"
                  data-testid="hud-weather-toggle-btn"
                  aria-expanded={weatherMenuOpen}
                  aria-label={t('weather.hudButtonAria')}
                  onClick={() => setWeatherMenuOpen((prev) => !prev)}
                  className={`world-hud-btn-ghost inline-flex h-7 items-center gap-1.5 px-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                    weatherMenuOpen
                      ? 'bg-white/15 text-white'
                      : 'text-[var(--world-hud-ink-secondary)]'
                  }`}
                >
                  {liveWeatherCondition === 'light_rain' ? (
                    <CloudRain
                      className="h-3.5 w-3.5 shrink-0 text-[var(--world-hud-sky)]"
                      aria-hidden="true"
                    />
                  ) : liveWeatherCondition === 'mist' ? (
                    <CloudFog
                      className="h-3.5 w-3.5 shrink-0 text-[var(--world-hud-sky)]"
                      aria-hidden="true"
                    />
                  ) : liveDiurnalPeriod === 'night' ? (
                    <Moon
                      className="h-3.5 w-3.5 shrink-0 text-[var(--world-hud-sky)]"
                      aria-hidden="true"
                    />
                  ) : liveDiurnalPeriod === 'dusk' ? (
                    <Sunset
                      className="h-3.5 w-3.5 shrink-0 text-[var(--world-hud-gold)]"
                      aria-hidden="true"
                    />
                  ) : liveDiurnalPeriod === 'dawn' ? (
                    <Sunrise
                      className="h-3.5 w-3.5 shrink-0 text-[var(--world-hud-gold)]"
                      aria-hidden="true"
                    />
                  ) : (
                    <Sun
                      className="h-3.5 w-3.5 shrink-0 text-[var(--world-hud-gold)]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="tabular-nums">
                    {formatTimeOfDay(liveTimeOfDayHours)}
                  </span>
                  <span className="hidden md:inline text-[11px] opacity-85">
                    {t(`weather.conditions.${liveWeatherCondition}`)}
                  </span>
                </button>

                {weatherMenuOpen ? (
                  <div
                    data-testid="hud-weather-popover"
                    className="glass-modal elevation-3 absolute left-0 top-9 w-72 sm:w-80 p-3.5 space-y-3 z-40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[var(--accent-sky)]">
                        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{t('weather.hudTitle')}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setWeatherMenuOpen(false)}
                        aria-label={t('common.close')}
                        className="btn-tactile pill-option h-7 w-7 inline-flex items-center justify-center cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    {/* 24h Cycle Mode */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-[var(--ink-secondary)]">
                          {t('weather.timeCycleLabel')}
                        </span>
                        <span className="font-mono font-bold text-[var(--accent-gold)] tabular-nums">
                          {formatTimeOfDay(liveTimeOfDayHours)} ·{' '}
                          {t(`weather.periods.${liveDiurnalPeriod}`)}
                        </span>
                      </div>
                      <div className="segmented-track grid grid-cols-2 gap-1">
                        {VALID_TIME_CYCLE_MODES.map((mode) => {
                          const active = effectiveAtmosphere.timeCycleMode === mode;
                          return (
                            <button
                              key={mode}
                              type="button"
                              aria-pressed={active}
                              onClick={() =>
                                handleUpdateAtmosphere({
                                  timeCycleMode: mode,
                                  fixedTimeHour:
                                    mode === 'fixed'
                                      ? liveTimeOfDayHours
                                      : effectiveAtmosphere.fixedTimeHour,
                                })
                              }
                              className={`btn-tactile segmented-item min-h-[32px] px-2 py-1 text-[11px] font-bold cursor-pointer ${
                                active ? 'segmented-item-active' : 'segmented-item-idle'
                              }`}
                            >
                              {t(`weather.timeModes.${mode}`)}
                            </button>
                          );
                        })}
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={23.75}
                        step={0.25}
                        value={Number(liveTimeOfDayHours.toFixed(2))}
                        aria-label={t('weather.hourSliderLabel')}
                        onChange={(event) => {
                          const hour = Number(event.target.value);
                          if (Number.isFinite(hour)) {
                            handleUpdateAtmosphere({
                              timeCycleMode: 'fixed',
                              fixedTimeHour: hour,
                            });
                          }
                        }}
                        className="w-full accent-[var(--accent-gold)] cursor-pointer"
                      />
                      <div className="grid grid-cols-4 gap-1">
                        {(
                          ['dawn', 'noon', 'dusk', 'night'] as readonly TimePresetId[]
                        ).map((preset) => {
                          const presetHour = TIME_PRESET_HOURS[preset];
                          const active =
                            effectiveAtmosphere.timeCycleMode === 'fixed' &&
                            Math.abs(effectiveAtmosphere.fixedTimeHour - presetHour) <
                              0.4;
                          return (
                            <button
                              key={preset}
                              type="button"
                              aria-pressed={active}
                              onClick={() =>
                                handleUpdateAtmosphere({
                                  timeCycleMode: 'fixed',
                                  fixedTimeHour: presetHour,
                                })
                              }
                              className={`btn-tactile min-h-[30px] px-1.5 py-1 text-[10px] font-bold cursor-pointer ${
                                active ? 'pill-option pill-option-active' : 'pill-option'
                              }`}
                            >
                              {t(`weather.presets.${preset}`)}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Weather Mode */}
                    <div className="space-y-1.5 pt-2 border-t glass-divider">
                      <span className="block text-[11px] font-bold text-[var(--ink-secondary)]">
                        {t('weather.weatherModeLabel')}
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {VALID_WEATHER_MODES.map((mode) => {
                          const active = effectiveAtmosphere.weatherMode === mode;
                          return (
                            <button
                              key={mode}
                              type="button"
                              aria-pressed={active}
                              onClick={() =>
                                handleUpdateAtmosphere({ weatherMode: mode })
                              }
                              className={`btn-tactile min-h-[32px] px-2 py-1 text-[11px] font-bold cursor-pointer ${
                                active ? 'pill-option pill-option-active' : 'pill-option'
                              }`}
                            >
                              {t(`weather.modes.${mode}`)}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Ambient Fireflies & Plaza Dust Toggle */}
                    <div className="flex items-center justify-between gap-2 pt-2 border-t glass-divider">
                      <span className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--ink-primary)]">
                        <Sparkles
                          className="h-3.5 w-3.5 shrink-0 text-[var(--accent-lime)]"
                          aria-hidden="true"
                        />
                        <span>{t('weather.particlesLabel')}</span>
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={effectiveAtmosphere.ambientParticlesEnabled}
                        onClick={() =>
                          handleUpdateAtmosphere({
                            ambientParticlesEnabled:
                              !effectiveAtmosphere.ambientParticlesEnabled,
                          })
                        }
                        className={`btn-tactile relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border-2 transition-colors cursor-pointer ${
                          effectiveAtmosphere.ambientParticlesEnabled
                            ? 'border-[var(--accent-emerald)] bg-[var(--accent-lime)]'
                            : 'border-[var(--panel-border-strong)] bg-[var(--inset-bg)]'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                            effectiveAtmosphere.ambientParticlesEnabled
                              ? 'translate-x-5'
                              : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
              <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-[var(--world-hud-ink-secondary)] whitespace-nowrap shrink-0">
                {liveWeatherCondition === 'light_rain' ? (
                  <CloudRain
                    className="h-3.5 w-3.5 shrink-0 text-[var(--world-hud-sky)]"
                    aria-hidden="true"
                  />
                ) : liveWeatherCondition === 'mist' ? (
                  <CloudFog
                    className="h-3.5 w-3.5 shrink-0 text-[var(--world-hud-sky)]"
                    aria-hidden="true"
                  />
                ) : liveDiurnalPeriod === 'night' ? (
                  <Moon
                    className="h-3.5 w-3.5 shrink-0 text-[var(--world-hud-sky)]"
                    aria-hidden="true"
                  />
                ) : liveDiurnalPeriod === 'dusk' ? (
                  <Sunset
                    className="h-3.5 w-3.5 shrink-0 text-[var(--world-hud-gold)]"
                    aria-hidden="true"
                  />
                ) : liveDiurnalPeriod === 'dawn' ? (
                  <Sunrise
                    className="h-3.5 w-3.5 shrink-0 text-[var(--world-hud-gold)]"
                    aria-hidden="true"
                  />
                ) : (
                  <Sun
                    className="h-3.5 w-3.5 shrink-0 text-[var(--world-hud-gold)]"
                    aria-hidden="true"
                  />
                )}
                <span className="tabular-nums">
                  {formatTimeOfDay(liveTimeOfDayHours)}
                </span>
                <span className="hidden md:inline text-[11px] opacity-80">
                  {t(`weather.conditions.${liveWeatherCondition}`)}
                </span>
              </span>
            )}
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
          {effectiveDeveloperMode && telemetry ? (
            <div
              data-testid="developer-telemetry-strip"
              className="world-hud-dev-bar hidden lg:inline-flex h-9 items-center gap-2 px-3 text-[11px] font-semibold tabular-nums"
            >
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--world-hud-gold)]">
                <Terminal className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{t('developerMode.badge')}</span>
              </span>
              <span className="text-[var(--world-hud-ink-muted)]">·</span>
              <span className="text-[var(--world-hud-emerald)]">
                {telemetry.fps > 0 ? `${telemetry.fps.toFixed(1)} FPS` : '— FPS'}
              </span>
              <span className="text-[var(--world-hud-ink-muted)]">·</span>
              <span>{telemetry.drawCalls} DC</span>
              <span className="text-[var(--world-hud-ink-muted)]">·</span>
              <span className="text-[var(--world-hud-sky)]">
                {telemetry.gpuGeometries}G / {telemetry.gpuTextures}T
              </span>
              <span className="text-[var(--world-hud-ink-muted)]">·</span>
              <span>
                {playerPos[0].toFixed(1)}, {playerPos[2].toFixed(1)}
              </span>
            </div>
          ) : null}

          <button
            type="button"
            data-testid="hud-audio-toggle"
            aria-pressed={effectiveAudioMuted}
            aria-label={effectiveAudioMuted ? t('audio.unmuteAria') : t('audio.muteAria')}
            title={
              effectiveAudioMuted || masterVolume <= 0
                ? t('audio.soundMuted')
                : t('audio.soundOn')
            }
            onClick={handleToggleAudioMuted}
            className="world-hud-btn inline-flex h-9 w-9 items-center justify-center cursor-pointer shrink-0"
          >
            {effectiveAudioMuted || masterVolume <= 0 ? (
              <VolumeX className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* Brief Developer Mode Toggle Feedback Toast */}
      {devModeToast ? (
        <div
          role="status"
          aria-live="polite"
          data-testid="developer-mode-toast"
          className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-30 world-hud-dev-bar inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap"
        >
          <Terminal
            className="h-3.5 w-3.5 shrink-0 text-[var(--world-hud-gold)]"
            aria-hidden="true"
          />
          <span>{devModeToast}</span>
        </div>
      ) : null}

      {/* Loading / Error / Context Loss Overlay */}
      {loadState === 'loading' ? (
        <div
          role="status"
          aria-live="polite"
          className="absolute inset-0 z-30 flex items-center justify-center bg-[var(--app-bg)] p-6"
        >
          <div className="glass-modal max-w-md p-6 text-center">
            <Box
              className="mx-auto h-8 w-8 text-[var(--accent-lime)] mb-3"
              aria-hidden="true"
            />
            <p className="font-display text-base font-bold text-[var(--ink-primary)]">
              {t('techDemo3d.loadingTitle')}
            </p>
            <p className="mt-1.5 text-xs text-[var(--ink-secondary)] leading-relaxed">
              {t('techDemo3d.loadingBody')}
            </p>
          </div>
        </div>
      ) : null}

      {loadState === 'error' ? (
        <div
          role="alert"
          className="absolute inset-0 z-30 flex items-center justify-center bg-[var(--app-bg)] p-6"
        >
          <div className="glass-modal max-w-md p-6 border-[var(--accent-terracotta)] space-y-3">
            <div className="flex items-center gap-2 text-[var(--accent-terracotta)]">
              <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
              <p className="font-display text-base font-bold">
                {t('techDemo3d.errorTitle')}
              </p>
            </div>
            <p className="text-xs sm:text-sm text-[var(--ink-secondary)]">
              {loadError ?? t('techDemo3d.errorFallback')}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onBack}
                className="btn-tactile pill-option px-4 py-2 text-xs font-bold cursor-pointer"
              >
                {t('common.backToMenu')}
              </button>
              {onGoHome ? (
                <button
                  type="button"
                  onClick={onGoHome}
                  aria-label={t('common.backToHomeAria')}
                  className="btn-tactile pill-option inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  <Home className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('common.backToHome')}</span>
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {contextLost ? (
        <div
          role="alert"
          className="glass-status-danger elevation-3 absolute top-20 left-1/2 -translate-x-1/2 z-30 px-4 py-2.5 text-xs font-bold"
        >
          {t('techDemo3d.contextLostNotice')}
        </div>
      ) : null}

      {/* E17/E18 Compact HUD Objective Tracker, Cardinal Minimap/Compass & Subtle Narrative Toast */}
      {loadState === 'ready' ? (
        <>
          <QuestHudTracker
            trackedQuest={trackedQuest}
            activeCount={activeQuestCount}
            hidden={Boolean(activeDialogue || journalOpen)}
            onOpenJournal={() => {
              setActiveInspection(null);
              setJournalOpen(true);
            }}
            t={t}
          />
          <WorldMinimapHud
            zoneId={activeZoneId}
            playerX={playerPos[0]}
            playerZ={playerPos[2]}
            playerYaw={playerYaw}
            trackedQuest={trackedQuest}
            expanded={minimapExpanded}
            hidden={Boolean(activeDialogue || journalOpen)}
            onToggleExpanded={() => setMinimapExpanded((prev) => !prev)}
            t={t}
          />
          <NarrativeToast
            message={narrativeToastMessage}
            onDismiss={dismissNotification}
            t={t}
          />
        </>
      ) : null}

      {/* E17 Branching Dialogue Modal with live 3D Low Poly NPCInstance portrait */}
      {activeDialogue?.session && activeDialogue.node ? (
        <DialogueModal
          session={activeDialogue.session}
          node={activeDialogue.node}
          visibleChoices={activeDialogue.visibleChoices}
          protagonistName={profile.name}
          reducedMotion={reducedMotion}
          onAdvance={advanceDialogue}
          onClose={closeDialogue}
          t={t}
        />
      ) : null}

      {/* E17 Quest Journal Modal (hotkey J) */}
      {journalOpen ? (
        <QuestJournalModal
          quests={evaluatedQuests}
          trackedQuestId={trackedQuest?.def.id ?? null}
          onTrackQuest={(questId) => setTrackedQuest(questId)}
          onClose={() => setJournalOpen(false)}
          t={t}
        />
      ) : null}

      {/* E19/E21/E22 Team & Companion Sheet Modal (hotkey C) */}
      {companionSheetOpen ? (
        <CompanionSheetModal
          roster={syncedRoster}
          workshop={workshopState}
          nimboJoined={nimboJoined}
          pixelJoined={pixelJoined}
          onToggleActive={(agentId) => {
            onUpdateTeamRoster((prev) => {
              if (prev.activeTeamIds.includes(agentId)) {
                return deactivateCompanion(prev, agentId);
              }
              return activateCompanion(prev, agentId, workshopState).roster;
            });
          }}
          onApproveCertification={(agentId, tier) => {
            onUpdateTeamRoster((prev) => {
              const target = getCompanionFromRoster(prev, agentId);
              const res = approveCertification(target, tier);
              return res.ok ? updateCompanionInRoster(prev, res.companion) : prev;
            });
          }}
          onToggleFunction={(agentId, fnId) => {
            onUpdateTeamRoster((prev) => {
              const target = getCompanionFromRoster(prev, agentId);
              return updateCompanionInRoster(prev, toggleEquippedFunction(target, fnId));
            });
          }}
          onOpenLluvia={() => {
            setCompanionSheetOpen(false);
            setLluviaOpen(true);
          }}
          onOpenPatron={() => {
            setCompanionSheetOpen(false);
            setPatronOpen(true);
          }}
          onOpenPrimaryMinigame={(agentId, minigameId) => {
            setCompanionSheetOpen(false);
            setActivePrimaryMinigame({ agentId, minigameId });
          }}
          onClose={() => setCompanionSheetOpen(false)}
          t={t}
        />
      ) : null}

      {/* E20/E22 Multi-Agent Workshop Modal (hotkey T) */}
      {workshopOpen ? (
        <WorkshopModal
          workshop={workshopState}
          roster={syncedRoster}
          nimboJoined={nimboJoined}
          onAssignTraining={(agentId) => {
            const res = assignAgentToTraining(
              workshopState,
              syncedRoster.activeTeamIds,
              agentId
            );
            onUpdateWorkshopState(res.workshop);
            onUpdateTeamRoster((prev) => syncTeamRosterWithWorkshop(prev, res.workshop));
          }}
          onClaimTraining={() => {
            const slotAgentId = workshopState.trainingSlot?.agentId;
            if (!slotAgentId) return;
            const comp = getCompanionFromRoster(syncedRoster, slotAgentId);
            const res = claimTrainingReward(
              workshopState,
              comp,
              syncedRoster.activeTeamIds
            );
            if (res.ok) {
              onUpdateWorkshopState(res.workshop);
              onUpdateTeamRoster((prev) => {
                const updated = updateCompanionInRoster(prev, res.companion);
                return activateCompanion(updated, slotAgentId, res.workshop).roster;
              });
            }
          }}
          onWithdrawTraining={() => {
            const slotAgentId = workshopState.trainingSlot?.agentId;
            const res = cancelTrainingWithoutLoss(
              workshopState,
              syncedRoster.activeTeamIds
            );
            onUpdateWorkshopState(res.workshop);
            if (slotAgentId) {
              onUpdateTeamRoster(
                (prev) => activateCompanion(prev, slotAgentId, res.workshop).roster
              );
            }
          }}
          onRunRecovery={(agentId) => {
            const comp = getCompanionFromRoster(syncedRoster, agentId);
            const res = runRecoveryStation(workshopState, comp);
            onUpdateWorkshopState(res.workshop);
            onUpdateTeamRoster((prev) => updateCompanionInRoster(prev, res.companion));
          }}
          onToggleModule={(moduleId) => {
            onUpdateWorkshopState((prev) => toggleWorkshopModule(prev, moduleId));
          }}
          onOpenLluvia={() => {
            setWorkshopOpen(false);
            setLluviaOpen(true);
          }}
          onClose={() => setWorkshopOpen(false)}
          t={t}
        />
      ) : null}

      {/* E19/E22 Turn-Based Multi-Agent Combat Overlay */}
      {activeCombatEncounter && activeCombatTeam.length > 0 ? (
        <CombatEncounterOverlay
          team={activeCombatTeam}
          encounter={activeCombatEncounter}
          onVictory={(updatedTeam) => {
            onUpdateTeamRoster((prev) => {
              let next = prev;
              for (const member of updatedTeam) {
                next = updateCompanionInRoster(next, member);
              }
              return next;
            });
            if (activeCombatEncounter.id === ECO_ESPEJISMO_DATOS.id) {
              dispatchEvent({
                kind: 'dialogue_flag',
                flag: 'flag_bosque_datos_eco_cleared',
              });
            } else if (
              activeCombatEncounter.id === ENCOUNTER_IVO_DUEL.id ||
              activeCombatEncounter.id === ENCOUNTER_ASTER_THRESHOLD.id ||
              activeCombatEncounter.id === ENCOUNTER_NEXO_CORE.id
            ) {
              const activeCh = getActiveChapterForEncounter(
                activeCombatEncounter.id as CampaignEncounterId,
                storyFlags
              );
              if (activeCh) {
                dispatchEvent({ kind: 'dialogue_flag', flag: activeCh.flagKey });
              }
            } else {
              dispatchEvent({ kind: 'dialogue_flag', flag: 'flag_first_eco_cleared' });
            }
            setActiveCombatEncounter(null);
          }}
          onRecoverableDefeat={(recoveredTeam, safePointId) => {
            onUpdateTeamRoster((prev) => {
              let next = prev;
              for (const member of recoveredTeam) {
                next = updateCompanionInRoster(next, member);
              }
              return next;
            });
            setActiveCombatEncounter(null);
            const safeZone: WorldZoneId =
              safePointId === 'bosque_datos_entrada'
                ? 'bosque_datos'
                : 'aldea_brisa_plaza';
            void controllerRef.current?.loadZone(safeZone, safePointId);
          }}
          onRetreat={(currentTeam) => {
            onUpdateTeamRoster((prev) => {
              let next = prev;
              for (const member of currentTeam) {
                next = updateCompanionInRoster(next, member);
              }
              return next;
            });
            setActiveCombatEncounter(null);
          }}
          t={t}
        />
      ) : null}

      {/* E19 Minigame: Lluvia de datos (Nimbo) */}
      {lluviaOpen ? (
        <LluviaDeDatosOverlay
          reducedMotion={reducedMotion}
          onComplete={(result) => {
            onUpdateTeamRoster((prev) => {
              const current = getCompanionFromRoster(prev, 'nimbo');
              const leveled = awardCompanionXp(current, result.xpReward);
              return updateCompanionInRoster(prev, {
                ...leveled,
                bestLluviaScore: Math.max(current.bestLluviaScore, result.score),
              });
            });
            onUpdateWorkshopState((prev) => advanceWorkshopByActivity(prev, 1));
            dispatchEvent({ kind: 'dialogue_flag', flag: 'flag_lluvia_datos_done' });
          }}
          onClose={() => setLluviaOpen(false)}
          t={t}
        />
      ) : null}

      {/* E22 Minigame: Patrón perdido (Pixel) */}
      {patronOpen ? (
        <PatronPerdidoOverlay
          reducedMotion={reducedMotion}
          onComplete={(result) => {
            onUpdateTeamRoster((prev) => {
              const current = getCompanionFromRoster(prev, 'pixel');
              const leveled = awardCompanionXp(current, result.xpReward);
              return updateCompanionInRoster(prev, {
                ...leveled,
                bestLluviaScore: Math.max(current.bestLluviaScore, result.score),
              });
            });
            onUpdateWorkshopState((prev) => advanceWorkshopByActivity(prev, 1));
            dispatchEvent({ kind: 'dialogue_flag', flag: 'flag_patron_perdido_done' });
          }}
          onClose={() => setPatronOpen(false)}
          t={t}
        />
      ) : null}

      {/* E23 Minigames: Vector / Crono / Lumo / Nodo / Prisma */}
      {activePrimaryMinigame ? (
        <PrimaryMinigameOverlay
          minigameId={activePrimaryMinigame.minigameId}
          reducedMotion={reducedMotion}
          onComplete={(result) => {
            onUpdateTeamRoster((prev) => {
              const current = getCompanionFromRoster(prev, activePrimaryMinigame.agentId);
              const leveled = awardCompanionXp(current, result.xpReward);
              return updateCompanionInRoster(prev, {
                ...leveled,
                bestLluviaScore: Math.max(current.bestLluviaScore, result.score),
              });
            });
            onUpdateWorkshopState((prev) => advanceWorkshopByActivity(prev, 1));
          }}
          onClose={() => setActivePrimaryMinigame(null)}
          t={t}
        />
      ) : null}

      {/* E24 World Archipelago Atlas Modal (hotkey G) */}
      {atlasOpen ? (
        <WorldAtlasModal
          currentZoneId={activeZoneId}
          onTravelToZone={(targetZoneId) => {
            void controllerRef.current?.loadZone(targetZoneId);
          }}
          onClose={() => setAtlasOpen(false)}
          t={t}
        />
      ) : null}

      {/* E25 42-Chapter Campaign Chronicle & Epilogue Modal (hotkey K) */}
      {campaignOpen ? (
        <CampaignChronicleModal
          storyFlags={storyFlags}
          currentZoneId={activeZoneId}
          onTravelToZone={(targetZoneId) => {
            void controllerRef.current?.loadZone(targetZoneId);
          }}
          onCompleteChapter={(chapterId, endingChoice?: CampaignEndingId) => {
            const nextFlags = completeCampaignChapter(
              storyFlags,
              chapterId,
              endingChoice
            );
            for (const [flag, value] of Object.entries(nextFlags)) {
              if (value && !storyFlags[flag]) {
                dispatchEvent({ kind: 'dialogue_flag', flag });
              }
            }
            if (endingChoice) {
              dispatchEvent({
                kind: 'dialogue_flag',
                flag: CAMPAIGN_ENDING_FLAGS[endingChoice],
              });
            }
          }}
          onStartEncounter={(encounterId) => {
            const encounterMap: Record<CampaignEncounterId, EcoEncounterDef> = {
              encounter_ivo_duel: ENCOUNTER_IVO_DUEL,
              encounter_aster_threshold: ENCOUNTER_ASTER_THRESHOLD,
              encounter_nexo_core: ENCOUNTER_NEXO_CORE,
            };
            setActiveCombatEncounter(encounterMap[encounterId]);
          }}
          onClose={() => setCampaignOpen(false)}
          t={t}
        />
      ) : null}

      {/* E16 Inspection Modal (Matte Minimal Soft Neumorphism, Elevation 3) */}
      {activeInspection &&
      activeInspection.inspectTitleKey &&
      activeInspection.inspectBodyKey ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="inspect-card-title"
          data-testid="inspect-card"
          className="pointer-events-none absolute inset-x-4 bottom-24 z-30 flex justify-center"
        >
          <div className="pointer-events-auto glass-modal glass-panel-gold w-full max-w-lg p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--accent-sky)]">
                  <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('interaction.inspectBadge')}</span>
                </span>
                <h2
                  id="inspect-card-title"
                  className="font-display text-base sm:text-lg font-bold text-[var(--ink-primary)]"
                >
                  {t(activeInspection.inspectTitleKey)}
                </h2>
              </div>
              <button
                type="button"
                data-testid="close-inspect-card"
                onClick={() => setActiveInspection(null)}
                aria-label={t('interaction.closeInspectCta')}
                className="btn-tactile pill-option inline-flex h-9 w-9 items-center justify-center cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p className="text-xs sm:text-sm leading-relaxed text-[var(--ink-secondary)]">
              {t(activeInspection.inspectBodyKey)}
            </p>
            <div className="flex flex-wrap justify-end gap-2 pt-1">
              {activeInspection.id === 'inspect_home_workbench' ? (
                <button
                  type="button"
                  data-testid="open-workshop-from-home-cta"
                  onClick={() => {
                    setActiveInspection(null);
                    setWorkshopOpen(true);
                  }}
                  className="btn-tactile btn-lime-cta px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  {t('workshop.openWorkshopCta')}
                </button>
              ) : null}
              {activeInspection.id === 'inspect_home_map' ? (
                <button
                  type="button"
                  data-testid="open-atlas-from-home-cta"
                  onClick={() => {
                    setActiveInspection(null);
                    setAtlasOpen(true);
                  }}
                  className="btn-tactile btn-lime-cta px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  {t('atlas.title')}
                </button>
              ) : null}
              {activeInspection.id === 'inspect_relay_arch' && !nimboJoined ? (
                <button
                  type="button"
                  data-testid="awaken-nimbo-cta"
                  onClick={() => {
                    dispatchEvent({ kind: 'dialogue_flag', flag: 'flag_nimbo_joined' });
                  }}
                  className="btn-tactile btn-lime-cta px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  {t('companion.hudJoinPrompt')}
                </button>
              ) : null}
              {activeInspection.id === 'inspect_relay_arch' &&
              nimboJoined &&
              !firstEcoCleared ? (
                teamCanFight ? (
                  <button
                    type="button"
                    data-testid="start-first-eco-combat-cta"
                    onClick={() => {
                      setActiveInspection(null);
                      setActiveCombatEncounter(FIRST_ECO_ENCOUNTER);
                    }}
                    className="btn-tactile btn-lime-cta px-4 py-2 text-xs font-bold cursor-pointer"
                  >
                    {t('combat.startEncounter')}
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="open-workshop-from-eco-cta"
                    onClick={() => {
                      setActiveInspection(null);
                      setWorkshopOpen(true);
                    }}
                    className="btn-tactile pill-option px-4 py-2 text-xs font-bold cursor-pointer"
                    title={t('workshop.combatBlockedNotice')}
                  >
                    {t('workshop.openWorkshopCta')}
                  </button>
                )
              ) : null}
              {activeInspection.id === 'inspect_perception_ring' && !pixelJoined ? (
                <button
                  type="button"
                  data-testid="awaken-pixel-cta"
                  onClick={() => {
                    onUpdateTeamRoster(
                      (prev) => recruitCompanion(prev, 'pixel', workshopState).roster
                    );
                    dispatchEvent({ kind: 'dialogue_flag', flag: 'flag_pixel_joined' });
                  }}
                  className="btn-tactile btn-lime-cta px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  {t('e22.pixel.joinPrompt')}
                </button>
              ) : null}
              {activeInspection.id === 'inspect_perception_ring' &&
              pixelJoined &&
              !bosqueEcoCleared ? (
                teamCanFight ? (
                  <button
                    type="button"
                    data-testid="start-espejismo-combat-cta"
                    onClick={() => {
                      setActiveInspection(null);
                      setActiveCombatEncounter(ECO_ESPEJISMO_DATOS);
                    }}
                    className="btn-tactile btn-lime-cta px-4 py-2 text-xs font-bold cursor-pointer"
                  >
                    {t('e22.combat.startEspejismo')}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveInspection(null);
                      setWorkshopOpen(true);
                    }}
                    className="btn-tactile pill-option px-4 py-2 text-xs font-bold cursor-pointer"
                  >
                    {t('workshop.openWorkshopCta')}
                  </button>
                )
              ) : null}
              {activeInspection.id === 'inspect_pattern_terminal' ? (
                <button
                  type="button"
                  data-testid="start-patron-minigame-cta"
                  onClick={() => {
                    setActiveInspection(null);
                    setPatronOpen(true);
                  }}
                  className="btn-tactile btn-lime-cta px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  {t('e22.minigame.patron.openButton')}
                </button>
              ) : null}
              {activeInspection.id === 'inspect_windmill_terrace' ||
              activeInspection.id.startsWith('inspect_workshop_') ? (
                <button
                  type="button"
                  data-testid="open-workshop-from-mill-cta"
                  onClick={() => {
                    setActiveInspection(null);
                    setWorkshopOpen(true);
                  }}
                  className="btn-tactile btn-lime-cta px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  {t('workshop.openFromMillCta')}
                </button>
              ) : null}
              {activeInspection.id === 'inspect_station_console' ? (
                <button
                  type="button"
                  data-testid="start-lluvia-minigame-cta"
                  onClick={() => {
                    setActiveInspection(null);
                    setLluviaOpen(true);
                  }}
                  className="btn-tactile btn-lime-cta px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  {t('companion.openMinigame')}
                </button>
              ) : null}
              {activeInspection.id.startsWith('inspect_monument_')
                ? (() => {
                    const dossier = getLocationDossier(activeInspection.zoneId);
                    const residentId = dossier.primaryEncounterId;
                    const alreadyRecruited = residentId
                      ? syncedRoster.recruitedIds.includes(residentId)
                      : true;
                    return (
                      <>
                        {residentId && !alreadyRecruited ? (
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateTeamRoster(
                                (prev) =>
                                  recruitCompanion(prev, residentId, workshopState).roster
                              );
                            }}
                            className="btn-tactile btn-lime-cta px-4 py-2 text-xs font-bold cursor-pointer"
                          >
                            {t('e24.atlas.recruitPrimary', {
                              name: t(getCompanionSpecies(residentId).nameKey),
                            })}
                          </button>
                        ) : null}
                        {residentId && dossier.minigameId ? (
                          <button
                            type="button"
                            onClick={() => {
                              const mgId = dossier.minigameId;
                              if (!mgId) return;
                              setActiveInspection(null);
                              setActivePrimaryMinigame({
                                agentId: residentId,
                                minigameId: mgId,
                              });
                            }}
                            className="btn-tactile pill-option px-4 py-2 text-xs font-bold cursor-pointer"
                          >
                            {t(`e23.minigames.${dossier.minigameId}.title`)}
                          </button>
                        ) : null}
                      </>
                    );
                  })()
                : null}
              <button
                type="button"
                onClick={() => setActiveInspection(null)}
                className="btn-tactile pill-option px-4 py-2 text-xs font-bold cursor-pointer"
              >
                {t('interaction.closeInspectCta')}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Collapsible Bottom Control & Interaction Dock (Minimal Soft Neumorphism, zero backdrop-blur over WebGL) */}
      {loadState === 'ready' ? (
        <section
          aria-label={t('techDemo3d.controlsAria')}
          className="pointer-events-none absolute bottom-3 left-3 right-3 z-20 flex flex-col items-center gap-2.5"
        >
          {/* Declarative NPCInstance Scene Bridges (sync 3D diegetic indicators + render integrated proximity interaction indicator) */}
          {activeZoneNpcs.map((npc) => (
            <NPCInstance
              key={npc.id}
              mode="scene-bridge"
              npcId={npc.id}
              sceneController={sceneController}
              isInProximity={
                activeTrigger?.kind === 'npc' && activeTrigger.npcId === npc.id
              }
              isModalOpen={anyModalOpen}
              onInteract={handleOpenNpcDialogue}
              t={t}
            />
          ))}

          {/* Context-sensitive E16 Portal / Inspection Prompt */}
          {activeTrigger && activeTrigger.kind !== 'npc' && !anyModalOpen ? (
            <div
              role="region"
              aria-live="polite"
              data-testid="interaction-prompt"
              data-trigger-id={activeTrigger.id}
              data-trigger-kind={activeTrigger.kind}
              className="pointer-events-auto world-hud-surface flex flex-wrap items-center justify-between gap-3 px-3.5 py-2 w-full max-w-lg"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="world-hud-inset inline-flex h-7 w-7 shrink-0 items-center justify-center font-display text-xs font-bold text-[var(--world-hud-gold)]">
                  {t('interaction.interactKeyBadge')}
                </span>
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--world-hud-ink-muted)]">
                    {activeTrigger.kind === 'portal'
                      ? t('interaction.portalBadge')
                      : t('interaction.inspectBadge')}
                  </span>
                  <p className="truncate text-xs sm:text-sm font-semibold text-[var(--world-hud-ink)]">
                    {t(activeTrigger.labelKey)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                data-testid="interact-cta"
                onClick={handleInteract}
                className="world-hud-btn-accent inline-flex h-8 items-center gap-1.5 px-3 text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                {activeTrigger.kind === 'portal' ? (
                  <Signpost className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>{t(activeTrigger.actionKey)}</span>
              </button>
            </div>
          ) : null}

          {safePointNotice ? (
            <div
              role="status"
              aria-live="polite"
              data-testid="safe-point-saved-banner"
              className="pointer-events-auto world-hud-surface px-3.5 py-1.5 text-xs font-semibold text-[var(--world-hud-emerald)] inline-flex items-center gap-2.5"
            >
              <span>{safePointNotice}</span>
              <button
                type="button"
                onClick={() => setSafePointNotice(null)}
                aria-label={t('interaction.closeInspectCta')}
                className="text-[var(--world-hud-ink-muted)] hover:text-[var(--world-hud-ink)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : null}

          {/* Minimalist Single-Row Player Action Bar (Core Gameplay Only) */}
          <div
            data-testid="player-action-bar"
            className="pointer-events-auto world-hud-surface w-fit max-w-[calc(100vw-24px)] px-1.5 py-1.5 flex items-center gap-1 overflow-x-auto"
          >
            <button
              type="button"
              data-testid="open-journal-dock-btn"
              onClick={() => {
                setActiveInspection(null);
                setCompanionSheetOpen(false);
                closeDialogue();
                setJournalOpen((prev) => !prev);
              }}
              className={`inline-flex h-9 items-center gap-1.5 px-3 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                journalOpen ? 'world-hud-btn world-hud-btn-active' : 'world-hud-btn-ghost'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t('narrative.ui.journalButton')}</span>
            </button>

            <button
              type="button"
              data-testid="open-companion-sheet-btn"
              onClick={() => {
                setActiveInspection(null);
                setJournalOpen(false);
                setWorkshopOpen(false);
                closeDialogue();
                setCompanionSheetOpen((prev) => !prev);
              }}
              className={`inline-flex h-9 items-center gap-1.5 px-3 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                companionSheetOpen
                  ? 'world-hud-btn world-hud-btn-active'
                  : 'world-hud-btn-ghost'
              }`}
            >
              <Cloud className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {syncedRoster.recruitedIds.length > 1
                  ? t('e22.team.hudButton', {
                      active: syncedRoster.activeTeamIds.length,
                    })
                  : t('companion.hudButton')}
              </span>
            </button>

            <button
              type="button"
              data-testid="open-workshop-btn"
              onClick={() => {
                setActiveInspection(null);
                setJournalOpen(false);
                setCompanionSheetOpen(false);
                closeDialogue();
                setWorkshopOpen((prev) => !prev);
              }}
              className={`inline-flex h-9 items-center gap-1.5 px-3 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                workshopOpen
                  ? 'world-hud-btn world-hud-btn-active'
                  : 'world-hud-btn-ghost'
              }`}
            >
              <Wrench className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t('workshop.hudButton')}</span>
            </button>

            <button
              type="button"
              data-testid="open-atlas-btn"
              onClick={() => {
                setActiveInspection(null);
                setJournalOpen(false);
                setCompanionSheetOpen(false);
                setWorkshopOpen(false);
                setCampaignOpen(false);
                closeDialogue();
                setAtlasOpen((prev) => !prev);
              }}
              className={`inline-flex h-9 items-center gap-1.5 px-3 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                atlasOpen ? 'world-hud-btn world-hud-btn-active' : 'world-hud-btn-accent'
              }`}
            >
              <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t('e24.atlas.hudButton')}</span>
              <span className="rounded-md bg-black/15 px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums">
                26
              </span>
            </button>

            <button
              type="button"
              data-testid="open-campaign-btn"
              onClick={() => {
                setActiveInspection(null);
                setJournalOpen(false);
                setCompanionSheetOpen(false);
                setWorkshopOpen(false);
                setAtlasOpen(false);
                closeDialogue();
                setCampaignOpen((prev) => !prev);
              }}
              className={`inline-flex h-9 items-center gap-1.5 px-3 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                campaignOpen
                  ? 'world-hud-btn world-hud-btn-active'
                  : 'world-hud-btn-ghost'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t('e25.ui.hudButton')}</span>
            </button>

            <span aria-hidden="true" className="mx-0.5 h-5 w-px shrink-0 bg-white/15" />

            <button
              type="button"
              data-testid="save-safe-point-btn"
              aria-label={t('interaction.saveSafePointCta')}
              title={t('interaction.saveSafePointCta')}
              onClick={() => void handleSaveSafePoint()}
              disabled={savingSafePoint || leakTesting || isTransitioning}
              className="world-hud-btn-ghost inline-flex h-9 items-center justify-center gap-1.5 px-2.5 text-xs font-semibold disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Save className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">
                {savingSafePoint ? t('interaction.savingSafePoint') : t('hud.saveShort')}
              </span>
            </button>
          </div>

          {/* Developer Mode Toolbar & Expandable QA/Tuning Panel (Hidden in Normal Play) */}
          {effectiveDeveloperMode ? (
            <div
              role="toolbar"
              aria-label={t('developerMode.toolbarAria')}
              data-testid="developer-mode-toolbar"
              className="pointer-events-auto world-hud-dev-bar w-full max-w-5xl"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 px-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--world-hud-gold)]">
                    <Terminal className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{t('developerMode.badge')}</span>
                  </span>

                  <button
                    type="button"
                    data-testid="toggle-dock"
                    onClick={() => setDockExpanded((prev) => !prev)}
                    className={`world-hud-btn inline-flex h-8 items-center gap-1.5 px-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      dockExpanded ? 'world-hud-btn-active' : ''
                    }`}
                  >
                    {dockExpanded ? (
                      <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>
                      {dockExpanded
                        ? t('techDemo3d.hideControls')
                        : t('techDemo3d.showControls')}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="toggle-camera-mode"
                    onClick={handleToggleCameraMode}
                    className={`world-hud-btn inline-flex h-8 items-center gap-1.5 px-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      cameraMode === 'follow' ? 'world-hud-btn-active' : ''
                    }`}
                  >
                    <Video className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {cameraMode === 'follow'
                        ? t('interaction.cameraFollowLabel')
                        : t('interaction.cameraOrbitLabel')}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleResetCamera}
                    className="world-hud-btn inline-flex h-8 items-center justify-center gap-1.5 px-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{t('techDemo3d.resetCameraCta')}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-[var(--world-hud-ink-muted)] hidden xl:inline mr-1">
                    {isTransitioning
                      ? t('sceneManager.switchingZone')
                      : cameraMode === 'follow'
                        ? t('interaction.controlsMoveHint')
                        : t('techDemo3d.cameraHint')}
                  </span>

                  <button
                    type="button"
                    data-testid="run-leak-stress-test"
                    onClick={() => void handleRunLeakTest()}
                    disabled={leakTesting || telemetry?.benchmarkState === 'running'}
                    className="world-hud-btn inline-flex h-8 items-center justify-center gap-1.5 px-2.5 text-xs font-semibold disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {leakTesting
                        ? t('sceneManager.leakTestRunning')
                        : t('sceneManager.leakTestCta')}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleRunBenchmark}
                    disabled={leakTesting || telemetry?.benchmarkState === 'running'}
                    className="world-hud-btn-accent inline-flex h-8 items-center justify-center gap-1.5 px-3 text-xs font-bold disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {telemetry?.benchmarkState === 'running'
                        ? t('techDemo3d.benchmarkRunning', {
                            pct: telemetry.benchmarkProgressPct,
                          })
                        : t('techDemo3d.runBenchmarkCta')}
                    </span>
                  </button>
                </div>
              </div>

              {dockExpanded ? (
                <div className="p-4 border-t world-hud-divider bg-[var(--panel-solid)]/92 rounded-b-[11px] grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-4 items-start max-h-[44vh] overflow-y-auto">
                  {/* Column 1: Lazy Zone Switcher, Quality Segmented Track & Palette */}
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--accent-gold)]">
                        <Compass className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>{t('sceneManager.zoneSectionLabel')}</span>
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {ALPHA_ZONE_IDS.map((zoneId) => {
                          const zoneEntry = getZoneManifest(zoneId);
                          const active = activeZoneId === zoneId;
                          return (
                            <button
                              key={zoneId}
                              type="button"
                              data-testid={`zone-btn-${zoneId}`}
                              aria-pressed={active}
                              disabled={leakTesting}
                              onClick={() => handleSelectZone(zoneId)}
                              className={`btn-tactile min-h-[38px] px-2 py-1.5 text-[11px] font-bold leading-tight text-center disabled:opacity-60 cursor-pointer ${
                                active ? 'pill-option pill-option-active' : 'pill-option'
                              }`}
                            >
                              <span className="line-clamp-2">{t(zoneEntry.nameKey)}</span>
                            </button>
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        data-testid="open-atlas-from-zones-btn"
                        onClick={() => {
                          setActiveInspection(null);
                          setJournalOpen(false);
                          setCompanionSheetOpen(false);
                          setWorkshopOpen(false);
                          setCampaignOpen(false);
                          closeDialogue();
                          setAtlasOpen(true);
                        }}
                        className="btn-tactile btn-lime-cta mt-1.5 w-full inline-flex min-h-[38px] items-center justify-center gap-2 px-3 py-1.5 text-xs font-bold cursor-pointer"
                      >
                        <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{t('e24.atlas.title')} · 26 (G)</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
                      <div className="space-y-1.5">
                        <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--accent-gold)]">
                          {t('techDemo3d.qualityLabel')}
                        </span>
                        <div className="segmented-track grid grid-cols-3 gap-1">
                          {QUALITIES.map((q) => {
                            const active = quality === q;
                            return (
                              <button
                                key={q}
                                type="button"
                                aria-pressed={active}
                                onClick={() => handleSelectQuality(q)}
                                className={`btn-tactile segmented-item min-h-[34px] px-2 py-1 text-xs font-bold cursor-pointer ${
                                  active ? 'segmented-item-active' : 'segmented-item-idle'
                                }`}
                              >
                                {t(`techDemo3d.qualities.${q}`)}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--accent-sky)]">
                          {t('settings.paletteSection')}
                        </span>
                        <div className="grid grid-cols-3 gap-1.5">
                          {PALETTES.map((p) => {
                            const active = palette === p;
                            return (
                              <button
                                key={p}
                                type="button"
                                aria-pressed={active}
                                onClick={() => onChangePalette(p)}
                                className={`btn-tactile min-h-[36px] px-2 py-1 text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                                  active
                                    ? 'pill-option pill-option-active'
                                    : 'pill-option'
                                }`}
                              >
                                <span
                                  aria-hidden="true"
                                  className="h-3 w-3 rounded-full shrink-0 border border-[var(--panel-border-strong)]"
                                  style={{ backgroundColor: PALETTE_SWATCH_SOLID[p] }}
                                />
                                <span className="truncate">
                                  {t(`settings.palettes.${p}`)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {activeZoneId === 'aldea_brisa_casa' ? (
                        <div
                          className="space-y-1.5"
                          data-testid="dev-interior-theme-picker"
                        >
                          <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--accent-gold)]">
                            <Home className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>{t('developerMode.interiorThemeLabel')}</span>
                          </span>
                          <div className="grid grid-cols-3 gap-1.5">
                            {INTERIOR_ARCHETYPE_IDS.map((archetypeId) => {
                              const active =
                                (telemetry?.interiorArchetype ?? interiorArchetype) ===
                                archetypeId;
                              return (
                                <button
                                  key={archetypeId}
                                  type="button"
                                  data-testid={`dev-interior-theme-${archetypeId}`}
                                  aria-pressed={active}
                                  onClick={() =>
                                    handleSelectInteriorArchetype(archetypeId)
                                  }
                                  className={`btn-tactile min-h-[34px] px-2 py-1 text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                                    active
                                      ? 'pill-option pill-option-active'
                                      : 'pill-option'
                                  }`}
                                >
                                  <span
                                    aria-hidden="true"
                                    className="h-2.5 w-2.5 rounded-full shrink-0 border border-[var(--panel-border-strong)]"
                                    style={{
                                      backgroundColor:
                                        COZY_INTERIOR_THEMES[archetypeId].swatchHex,
                                    }}
                                  />
                                  <span className="truncate">
                                    {t(`developerMode.interiorThemes.${archetypeId}`)}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : null}

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--accent-gold)]">
                            <Sun className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>{t('techDemo3d.solarCycleLabel')}</span>
                          </span>
                          <span className="text-[10px] font-bold tabular-nums text-[var(--ink-muted)]">
                            {formatTimeOfDay(liveTimeOfDayHours)} ·{' '}
                            {t(`weather.conditions.${liveWeatherCondition}`)}
                          </span>
                        </div>
                        <div className="grid grid-cols-[0.72fr_0.95fr_1.33fr] gap-1.5">
                          <button
                            type="button"
                            data-testid="solar-auto-btn"
                            aria-pressed={solarCycleMode === 'auto'}
                            onClick={() => {
                              handleUpdateAtmosphere({ timeCycleMode: 'auto' });
                              controllerRef.current?.setSolarCycleMode('auto');
                            }}
                            className={`btn-tactile min-h-[34px] px-2 py-1 text-[11px] font-bold cursor-pointer ${
                              solarCycleMode === 'auto'
                                ? 'pill-option pill-option-active'
                                : 'pill-option'
                            }`}
                          >
                            {t('techDemo3d.solarAuto')}
                          </button>
                          <button
                            type="button"
                            data-testid="solar-noon-btn"
                            aria-pressed={
                              solarCycleMode === 'manual' && solarPhase <= 0.12
                            }
                            onClick={() => {
                              handleUpdateAtmosphere({
                                timeCycleMode: 'fixed',
                                fixedTimeHour: 12,
                              });
                              controllerRef.current?.setSolarPhase(0);
                            }}
                            className={`btn-tactile min-h-[34px] px-2 py-1 text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${
                              solarCycleMode === 'manual' && solarPhase <= 0.12
                                ? 'pill-option pill-option-active'
                                : 'pill-option'
                            }`}
                          >
                            <Sun className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">{t('techDemo3d.solarNoon')}</span>
                          </button>
                          <button
                            type="button"
                            data-testid="solar-sunset-btn"
                            aria-pressed={
                              solarCycleMode === 'manual' && solarPhase >= 0.88
                            }
                            onClick={() => {
                              handleUpdateAtmosphere({
                                timeCycleMode: 'fixed',
                                fixedTimeHour: 18.2,
                              });
                              controllerRef.current?.setSolarPhase(1);
                            }}
                            className={`btn-tactile min-h-[34px] px-2 py-1 text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${
                              solarCycleMode === 'manual' && solarPhase >= 0.88
                                ? 'pill-option pill-option-active'
                                : 'pill-option'
                            }`}
                          >
                            <Sunset className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">
                              {t('techDemo3d.solarGoldenSunset')}
                            </span>
                          </button>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={Math.round(solarPhase * 100)}
                          data-testid="solar-phase-slider"
                          aria-label={t('techDemo3d.solarSliderAria')}
                          onChange={(event) => {
                            const pct = Number(event.target.value);
                            if (Number.isFinite(pct)) {
                              const nextPhase = pct / 100;
                              handleUpdateAtmosphere({
                                timeCycleMode: 'fixed',
                                fixedTimeHour: 12 + nextPhase * 6.2,
                              });
                              controllerRef.current?.setSolarPhase(nextPhase);
                            }
                          }}
                          className="w-full accent-[var(--accent-gold)] cursor-pointer"
                        />
                        <div className="grid grid-cols-4 gap-1 pt-1">
                          {VALID_WEATHER_MODES.map((mode) => {
                            const active = effectiveAtmosphere.weatherMode === mode;
                            return (
                              <button
                                key={mode}
                                type="button"
                                data-testid={`dock-weather-${mode}-btn`}
                                aria-pressed={active}
                                onClick={() =>
                                  handleUpdateAtmosphere({ weatherMode: mode })
                                }
                                className={`btn-tactile min-h-[30px] px-1.5 py-1 text-[10px] font-bold cursor-pointer truncate ${
                                  active
                                    ? 'pill-option pill-option-active'
                                    : 'pill-option'
                                }`}
                              >
                                {t(`weather.modes.${mode}`)}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Column 2: Real-Time WorldSceneManager Telemetry & Leak Verification */}
                  {telemetry ? (
                    <div className="space-y-2 lg:border-l lg:border-[var(--panel-divider)] lg:pl-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--accent-sky)]">
                          {t('techDemo3d.metricsHeading')}
                        </span>
                        <span
                          className={`rounded-lg px-2 py-0.5 text-[10px] font-bold uppercase ${
                            budgetCheck?.passed
                              ? 'glass-status-ok'
                              : 'glass-status-danger'
                          }`}
                        >
                          {telemetry.webglVersion} · {t('sceneManager.loadTimeMetric')}{' '}
                          {telemetry.lastZoneLoadMs} ms
                        </span>
                      </div>

                      <dl className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-xs tabular-nums">
                        <div className="glass-inset px-2.5 py-1.5">
                          <dt className="text-[10px] text-[var(--ink-muted)]">FPS</dt>
                          <dd
                            className="font-bold text-xs sm:text-sm text-[var(--accent-emerald-deep)] whitespace-nowrap"
                            data-testid="metric-fps"
                          >
                            {telemetry.fps > 0 ? telemetry.fps.toFixed(1) : '—'}
                          </dd>
                        </div>
                        {telemetry.fps >= 28.5 &&
                        telemetry.fps <= 31.5 &&
                        telemetry.p95FrameMs > 0 &&
                        telemetry.p95FrameMs <= 37 ? (
                          <div className="col-span-3 sm:col-span-6 rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 py-1 text-[10px] font-semibold text-amber-200">
                            {t('e29.fpsCap30Notice')}
                          </div>
                        ) : null}
                        <div className="glass-inset px-2.5 py-1.5">
                          <dt className="text-[10px] text-[var(--ink-muted)]">
                            {t('techDemo3d.metricP95')}
                          </dt>
                          <dd
                            className="font-bold text-xs sm:text-sm text-[var(--ink-primary)] whitespace-nowrap"
                            data-testid="metric-p95"
                          >
                            {telemetry.p95FrameMs > 0
                              ? `${telemetry.p95FrameMs.toFixed(1)} ms`
                              : '—'}
                          </dd>
                        </div>
                        <div className="glass-inset px-2.5 py-1.5">
                          <dt className="text-[10px] text-[var(--ink-muted)]">
                            {t('techDemo3d.metricDrawCalls')}
                          </dt>
                          <dd
                            className="font-bold text-xs sm:text-sm text-[var(--ink-primary)] whitespace-nowrap"
                            data-testid="metric-drawcalls"
                          >
                            {telemetry.drawCalls} / {E08_BUDGET_LIMITS.maxDrawCallsMedium}
                          </dd>
                        </div>
                        <div className="glass-inset px-2.5 py-1.5">
                          <dt className="text-[10px] text-[var(--ink-muted)]">
                            {t('techDemo3d.metricTriangles')}
                          </dt>
                          <dd
                            className="font-bold text-xs sm:text-sm text-[var(--ink-primary)]"
                            data-testid="metric-triangles"
                          >
                            {telemetry.activeTriangles.toLocaleString(locale)}
                          </dd>
                        </div>
                        <div className="glass-inset px-2.5 py-1.5">
                          <dt className="text-[10px] text-[var(--ink-muted)]">
                            {t('techDemo3d.metricGpuResources')}
                          </dt>
                          <dd
                            className="font-bold text-xs text-[var(--ink-primary)]"
                            data-testid="metric-gpu-resources"
                          >
                            {telemetry.gpuGeometries}G / {telemetry.gpuTextures}T
                          </dd>
                        </div>
                        <div className="glass-inset px-2.5 py-1.5">
                          <dt className="text-[10px] text-[var(--ink-muted)]">
                            {t('sceneManager.scopesMetric')}
                          </dt>
                          <dd
                            className="font-bold text-xs sm:text-sm text-[var(--accent-sky)] whitespace-nowrap"
                            data-testid="metric-scopes"
                          >
                            {telemetry.activeAssetScopes} · #{telemetry.transitionCount}
                          </dd>
                        </div>
                      </dl>

                      {telemetry.lastLeakTestReport ? (
                        <div
                          role="status"
                          aria-live="polite"
                          data-testid="leak-test-summary"
                          className={`px-3 py-1.5 text-[11px] tabular-nums ${
                            telemetry.lastLeakTestReport.evaluation.passed
                              ? 'glass-status-ok'
                              : 'glass-status-danger'
                          }`}
                        >
                          {telemetry.lastLeakTestReport.evaluation.passed
                            ? t('sceneManager.leakTestPass', {
                                transitions:
                                  telemetry.lastLeakTestReport.transitionsExecuted,
                                deltaGeo:
                                  telemetry.lastLeakTestReport.evaluation.deltaGeometries,
                                deltaTex:
                                  telemetry.lastLeakTestReport.evaluation.deltaTextures,
                                scopes:
                                  telemetry.lastLeakTestReport.evaluation
                                    .activeScopesAfter,
                              })
                            : t('sceneManager.leakTestFail', {
                                reasons:
                                  telemetry.lastLeakTestReport.evaluation.reasons.join(
                                    ' · '
                                  ),
                              })}
                        </div>
                      ) : null}

                      {telemetry.lastBenchmarkSummary ? (
                        <div
                          role="status"
                          aria-live="polite"
                          data-testid="benchmark-summary"
                          className="glass-status-ok px-3 py-1.5 text-[11px] tabular-nums"
                        >
                          <span className="font-bold text-[var(--accent-gold)]">
                            ✓ {t('techDemo3d.benchmarkDoneTitle')}:{' '}
                          </span>
                          <span>
                            {t('techDemo3d.benchmarkDoneStats', {
                              fps: telemetry.lastBenchmarkSummary.avgFps,
                              median: telemetry.lastBenchmarkSummary.medianFrameMs,
                              p95: telemetry.lastBenchmarkSummary.p95FrameMs,
                              samples: telemetry.lastBenchmarkSummary.sampleCount,
                            })}
                          </span>
                        </div>
                      ) : null}

                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[10px] text-[var(--ink-muted)]">
                        <span
                          className="truncate max-w-[320px]"
                          title={telemetry.rendererLabel}
                        >
                          GPU: {telemetry.rendererLabel}
                        </span>
                        <span>
                          {t('techDemo3d.metricMemory')}:{' '}
                          {telemetry.jsHeapUsedMb !== null
                            ? `${telemetry.jsHeapUsedMb} MB`
                            : t('techDemo3d.memoryUnavailable')}
                        </span>
                        {telemetry.isSoftwareWebGL ? (
                          <span className="font-semibold text-[var(--accent-gold)]">
                            {t('techDemo3d.softwareWebglNote')}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
