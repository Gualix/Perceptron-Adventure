import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Box,
  ChevronDown,
  Clock,
  CloudFog,
  CloudRain,
  Download,
  Home,
  Layers,
  Minus,
  Moon,
  Mountain,
  MousePointer2,
  PaintBucket,
  Play,
  Redo2,
  RotateCcw,
  Route,
  Save,
  Shuffle,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Target,
  Trash2,
  Trees,
  Undo2,
  Upload,
  Waves,
} from 'lucide-react';
import {
  WorldMapBlueprintSchema,
  type WorldInteriorKit,
  type WorldInteriorModuleOverrides,
  type WorldInteriorToggleOverride,
} from '../../../packages/contracts/src/index';
import {
  listWorldMapDraftIds,
  loadAllPublishedWorldMaps,
  loadWorldMapDraft,
  removeWorldMapBlueprint,
  saveWorldMapBlueprint,
  saveWorldMapDraft,
} from '../../adapters/worldMapRepository';
import {
  DEFAULT_INTERIOR_MODULE_OVERRIDES,
  DEFAULT_INTERIOR_VARIANT_SEED,
  getBiomeInteriorSwatches,
  hasCustomInteriorModuleOverrides,
  INTERIOR_ARCHETYPE_IDS,
  INTERIOR_BOOKCASE_CURIO_SETS,
  INTERIOR_HEADBOARD_STYLES,
  INTERIOR_HEARTH_STORAGE_STYLES,
  INTERIOR_RUG_MOTIF_VARIANTS,
  INTERIOR_TABLE_CENTERPIECES,
  normalizeWorldInteriorKit,
  resolveCozyInteriorVariant,
  type InteriorArchetypeId,
} from '../../core/cozyInteriorThemes';
import type { RenderQualityPreset } from '../../core/engineBenchmark';
import type { DioramaPalette } from '../../core/settings';
import {
  DEFAULT_ATMOSPHERE_PREFERENCES,
  formatTimeOfDay,
  TIME_PRESET_HOURS,
  VALID_TIME_CYCLE_MODES,
  VALID_WEATHER_MODES,
  type AtmospherePreferences,
  type TimePresetId,
} from '../../core/weatherSystem';
import {
  TERRITORY_LOCATION_DOSSIERS,
  type ExtendedWorldZoneId,
} from '../../core/territoryAtlas';
import {
  computeSafeSpawnForBlueprint,
  getDefaultTerritoryBlueprint,
  getEffectiveZoneBlueprint,
  setRuntimeZoneBlueprintOverride,
  WORLD_GENERATOR_PRESETS,
  type WorldBiomeKind,
  type WorldElevationProfile,
  type WorldFenceStyle,
  type WorldHouseVariety,
  type WorldMapBlueprint,
  type WorldPathStyle,
  type WorldReliefStamp,
  type WorldRiverMode,
  type WorldRockDensity,
  type WorldSizeTier,
  type WorldTopologyKind,
  type WorldTreeDensity,
  type WorldVillagePropsDensity,
} from '../../core/worldGenerator';
import {
  appendReliefStampToBlueprint,
  applyCustomPalettePreset,
  applyReliefBrushPreset,
  canRedoBlueprintHistory,
  canUndoBlueprintHistory,
  clearReliefStampsFromBlueprint,
  createBlueprintHistory,
  DEFAULT_WORLD_STUDIO_LAYERS,
  LATAM_VILLAGE_PALETTES,
  MAX_WORLD_RELIEF_STAMPS,
  pushBlueprintHistory,
  redoBlueprintHistory,
  undoBlueprintHistory,
  updateCustomPaletteColor,
  type WorldBlueprintHistory,
  type WorldStudioLayerVisibility,
  type WorldStudioReliefAction,
  type WorldStudioTerrainInspection,
  type WorldStudioToolId,
} from '../../core/worldStudioState';
import {
  WorldBlueprintViewport3D,
  type BlueprintPreviewTelemetry,
  type WorldStudioInteriorPreviewConfig,
} from '../world/WorldBlueprintViewport3D';

interface WorldGeneratorStudioProps {
  readonly apiBaseUrl?: string;
  readonly initialAtmosphere?: AtmospherePreferences;
  readonly onAtmosphereChange?: (patch: Partial<AtmospherePreferences>) => void;
  readonly reducedMotion?: boolean;
  readonly onWalkTestZone?: (zoneId: ExtendedWorldZoneId) => void;
  readonly onExit?: () => void;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

type CustomPaletteColorField =
  | 'wallHex'
  | 'zocaloHex'
  | 'roofHex'
  | 'timberHex'
  | 'stoneHex'
  | 'foliagePrimaryHex'
  | 'waterHex';

const CUSTOM_PALETTE_FIELDS: readonly CustomPaletteColorField[] = [
  'wallHex',
  'zocaloHex',
  'roofHex',
  'timberHex',
  'stoneHex',
  'foliagePrimaryHex',
  'waterHex',
];

const FALLBACK_PALETTE_HEX: Readonly<Record<CustomPaletteColorField, string>> = {
  wallHex: '#f2ebdc',
  zocaloHex: '#b9583c',
  roofHex: '#b85134',
  timberHex: '#633e25',
  stoneHex: '#7d8289',
  foliagePrimaryHex: '#3f8e4a',
  waterHex: '#39a0b2',
};

const TOPOLOGIES: readonly WorldTopologyKind[] = [
  'organic_archipelago',
  'elongated_valley',
  'crescent_bay',
  'twin_peninsula',
  'terraced_highlands',
  'canyon_corridor',
];

const SIZE_TIERS: readonly WorldSizeTier[] = [
  'compact',
  'standard',
  'large',
  'expansive',
];

const BIOMES: readonly WorldBiomeKind[] = [
  'breeze_plaza',
  'vector_peaks',
  'glacial_valley',
  'thermo_forge',
  'synaptic_isle',
  'fractal_garden',
  'silence_citadel',
];

const BIOME_SWATCHES: Readonly<Record<WorldBiomeKind, string>> = {
  breeze_plaza: '#5ba653',
  vector_peaks: '#b88352',
  glacial_valley: '#b7d0e0',
  thermo_forge: '#8c5642',
  synaptic_isle: '#526685',
  fractal_garden: '#489688',
  silence_citadel: '#575d69',
};

const ELEVATION_PROFILES: readonly WorldElevationProfile[] = [
  'stepped_plateaus',
  'gentle_rolling',
  'ridge_and_basin',
  'highland_amphitheater',
];

const RIVER_MODES: readonly WorldRiverMode[] = [
  'none',
  'meandering_stream',
  'twin_forks',
  'central_pond_outlet',
];

const PATH_STYLES: readonly WorldPathStyle[] = [
  'curbed',
  'cobble',
  'dirt',
  'mossy_cobble',
];
const TREE_DENSITIES: readonly WorldTreeDensity[] = ['sparse', 'balanced', 'lush'];
const ROCK_DENSITIES: readonly WorldRockDensity[] = ['sparse', 'balanced', 'abundant'];
const HOUSE_VARIETIES: readonly WorldHouseVariety[] = ['classic', 'mixed', 'highland'];
const VILLAGE_PROPS_DENSITIES: readonly WorldVillagePropsDensity[] = [
  'minimal',
  'cozy',
  'bustling',
];
const FENCE_STYLES: readonly WorldFenceStyle[] = [
  'none',
  'wood_pasture',
  'stone_low_wall',
  'mixed',
];
const PALETTES: readonly DioramaPalette[] = ['adventure', 'dusk', 'frost'];
const QUALITIES: readonly RenderQualityPreset[] = ['low', 'medium', 'high'];

interface ToolItemSpec {
  readonly id: WorldStudioToolId;
  readonly icon: typeof MousePointer2;
}

const STUDIO_TOOLS: readonly ToolItemSpec[] = [
  { id: 'select', icon: MousePointer2 },
  { id: 'terrain', icon: Layers },
  { id: 'heights', icon: Mountain },
  { id: 'paint', icon: PaintBucket },
  { id: 'atmosphere', icon: CloudRain },
  { id: 'water', icon: Waves },
  { id: 'paths', icon: Route },
  { id: 'vegetation', icon: Trees },
  { id: 'buildings', icon: Home },
  { id: 'objects', icon: Box },
  { id: 'gameplay', icon: Target },
];

const STUDIO_LAYERS: readonly (keyof WorldStudioLayerVisibility)[] = [
  'terrain',
  'vegetation',
  'structures',
  'gameplay',
  'atmosphere',
];

const TIME_PRESET_ITEMS: readonly {
  readonly id: TimePresetId;
  readonly icon: typeof Sun;
}[] = [
  { id: 'dawn', icon: Sunrise },
  { id: 'noon', icon: Sun },
  { id: 'dusk', icon: Sunset },
  { id: 'night', icon: Moon },
];

const RELIEF_ACTIONS: readonly {
  readonly id: WorldStudioReliefAction;
  readonly symbol: 'up' | 'down' | 'wave' | 'flat';
}[] = [
  { id: 'raise', symbol: 'up' },
  { id: 'lower', symbol: 'down' },
  { id: 'smooth', symbol: 'wave' },
  { id: 'flatten', symbol: 'flat' },
];

function resolveInitialZoneBlueprint(zoneId: ExtendedWorldZoneId): {
  readonly blueprint: WorldMapBlueprint;
  readonly hasDraft: boolean;
} {
  const draft = loadWorldMapDraft(zoneId);
  if (draft) {
    return {
      blueprint: {
        ...draft.blueprint,
        id: zoneId,
        targetZoneId: zoneId,
      },
      hasDraft: true,
    };
  }
  return {
    blueprint: getEffectiveZoneBlueprint(zoneId),
    hasDraft: false,
  };
}

export function WorldGeneratorStudio({
  apiBaseUrl,
  initialAtmosphere,
  onAtmosphereChange,
  reducedMotion = false,
  onWalkTestZone,
  onExit,
  t,
}: WorldGeneratorStudioProps) {
  const editableLocations = useMemo(
    () => TERRITORY_LOCATION_DOSSIERS.filter((d) => !d.handcrafted),
    []
  );

  const [selectedZoneId, setSelectedZoneId] =
    useState<ExtendedWorldZoneId>('plaza_ciencia');
  const [history, setHistory] = useState<WorldBlueprintHistory>(() =>
    createBlueprintHistory(resolveInitialZoneBlueprint('plaza_ciencia').blueprint)
  );
  const [draftZoneIds, setDraftZoneIds] = useState<readonly string[]>(() =>
    listWorldMapDraftIds()
  );
  const [activeTool, setActiveTool] = useState<WorldStudioToolId>('terrain');
  const [activeReliefAction, setActiveReliefAction] =
    useState<WorldStudioReliefAction>('raise');
  const [brushSize, setBrushSize] = useState<number>(5);
  const [brushIntensity, setBrushIntensity] = useState<number>(0.55);

  const [layers, setLayers] = useState<WorldStudioLayerVisibility>(
    DEFAULT_WORLD_STUDIO_LAYERS
  );
  const [interiorViewEnabled, setInteriorViewEnabled] = useState<boolean>(false);
  const [gridVisible, setGridVisible] = useState<boolean>(false);
  const [palette, setPalette] = useState<DioramaPalette>('adventure');
  const [atmosphere, setAtmosphere] = useState<AtmospherePreferences>(
    () => initialAtmosphere ?? DEFAULT_ATMOSPHERE_PREFERENCES
  );
  const [quality, setQuality] = useState<RenderQualityPreset>('medium');
  const [telemetry, setTelemetry] = useState<BlueprintPreviewTelemetry | null>(null);
  const [inspectedPoint, setInspectedPoint] =
    useState<WorldStudioTerrainInspection | null>(null);

  const updateAtmosphere = useCallback(
    (patch: Partial<AtmospherePreferences>) => {
      setAtmosphere((prev) => ({ ...prev, ...patch }));
      onAtmosphereChange?.(patch);
    },
    [onAtmosphereChange]
  );

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const blueprint = history.present;
  const canUndo = canUndoBlueprintHistory(history);
  const canRedo = canRedoBlueprintHistory(history);
  const hasSavedDraft = draftZoneIds.includes(selectedZoneId);

  useEffect(() => {
    void loadAllPublishedWorldMaps(apiBaseUrl).then(() => {
      const resolved = resolveInitialZoneBlueprint(selectedZoneId);
      setHistory(createBlueprintHistory(resolved.blueprint));
      setDraftZoneIds(listWorldMapDraftIds());
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiBaseUrl]);

  const commitBlueprint = useCallback(
    (updater: (prev: WorldMapBlueprint) => WorldMapBlueprint) => {
      setHistory((prev) => {
        const nextRaw = updater(prev.present);
        const normalized: WorldMapBlueprint = {
          ...nextRaw,
          id: selectedZoneId,
          targetZoneId: selectedZoneId,
        };
        return pushBlueprintHistory(prev, normalized);
      });
    },
    [selectedZoneId]
  );

  const updateBlueprint = useCallback(
    (patch: Partial<WorldMapBlueprint>) => {
      commitBlueprint((prev) => ({
        ...prev,
        ...patch,
      }));
    },
    [commitBlueprint]
  );

  const activeInteriorKit = useMemo(
    () => normalizeWorldInteriorKit(blueprint.interiorKit, blueprint.seed),
    [blueprint.interiorKit, blueprint.seed]
  );

  const effectiveInteriorBiome = activeInteriorKit.followBiome ? blueprint.biome : null;

  const resolvedSeedInteriorVariant = useMemo(
    () =>
      resolveCozyInteriorVariant(
        activeInteriorKit.archetype,
        activeInteriorKit.seed,
        null,
        effectiveInteriorBiome
      ),
    [activeInteriorKit.archetype, activeInteriorKit.seed, effectiveInteriorBiome]
  );

  const interiorSwatches = useMemo(
    () => getBiomeInteriorSwatches(activeInteriorKit.archetype, effectiveInteriorBiome),
    [activeInteriorKit.archetype, effectiveInteriorBiome]
  );

  const hasCustomInteriorModules = useMemo(
    () => hasCustomInteriorModuleOverrides(activeInteriorKit.modules),
    [activeInteriorKit.modules]
  );

  const interiorPreview = useMemo<WorldStudioInteriorPreviewConfig>(
    () => ({
      enabled: interiorViewEnabled,
      archetype: activeInteriorKit.archetype,
      seed: activeInteriorKit.seed,
      followBiome: activeInteriorKit.followBiome,
      biome: effectiveInteriorBiome,
      modules: activeInteriorKit.modules,
    }),
    [interiorViewEnabled, activeInteriorKit, effectiveInteriorBiome]
  );

  const updateInteriorKit = useCallback(
    (updater: (prev: WorldInteriorKit) => WorldInteriorKit, enablePreview = true) => {
      commitBlueprint((prevBp) => {
        const currentKit = normalizeWorldInteriorKit(prevBp.interiorKit, prevBp.seed);
        return {
          ...prevBp,
          interiorKit: updater(currentKit),
        };
      });
      if (enablePreview) {
        setInteriorViewEnabled(true);
      }
    },
    [commitBlueprint]
  );

  const updateInteriorModule = useCallback(
    <K extends keyof WorldInteriorModuleOverrides>(
      key: K,
      value: WorldInteriorModuleOverrides[K]
    ) => {
      updateInteriorKit((prev) => ({
        ...prev,
        modules: {
          ...prev.modules,
          [key]: value,
        },
      }));
    },
    [updateInteriorKit]
  );

  const handleUndo = useCallback(() => {
    setHistory((prev) => undoBlueprintHistory(prev));
  }, []);

  const handleRedo = useCallback(() => {
    setHistory((prev) => redoBlueprintHistory(prev));
  }, []);

  // Keyboard shortcuts: Ctrl/Cmd+Z Undo, Ctrl/Cmd+Y Redo, Escape to exit fullscreen studio
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && onExit) {
        const tag = (event.target as HTMLElement | null)?.tagName;
        if (tag !== 'INPUT' && tag !== 'SELECT' && tag !== 'TEXTAREA') {
          event.preventDefault();
          onExit();
        }
        return;
      }
      if (!(event.ctrlKey || event.metaKey)) return;
      const key = event.key.toLowerCase();
      if (key === 'z' && !event.shiftKey) {
        event.preventDefault();
        handleUndo();
      } else if (key === 'y' || (key === 'z' && event.shiftKey)) {
        event.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, onExit]);

  const handleSelectTargetZone = (nextZoneId: ExtendedWorldZoneId) => {
    setSelectedZoneId(nextZoneId);
    const resolved = resolveInitialZoneBlueprint(nextZoneId);
    setHistory(createBlueprintHistory(resolved.blueprint));
    setDraftZoneIds(listWorldMapDraftIds());
    setStatusMsg(null);
    setErrorMsg(null);
  };

  const handleRandomizeSeed = () => {
    const nextSeed = Math.floor(1000 + Math.random() * 899_999);
    updateBlueprint({ seed: nextSeed });
  };

  const handleSelectReliefBrush = (action: WorldStudioReliefAction) => {
    setActiveReliefAction(action);
  };

  const handleApplyGlobalReliefAction = (action: WorldStudioReliefAction) => {
    setActiveReliefAction(action);
    commitBlueprint((prev) =>
      applyReliefBrushPreset(prev, action, brushSize, brushIntensity)
    );
  };

  const handleSculptStamp = useCallback(
    (stamp: WorldReliefStamp) => {
      commitBlueprint((prev) => appendReliefStampToBlueprint(prev, stamp));
    },
    [commitBlueprint]
  );

  const handleClearReliefStamps = () => {
    commitBlueprint((prev) => clearReliefStampsFromBlueprint(prev));
  };

  const handleSaveDraft = () => {
    setErrorMsg(null);
    const normalized: WorldMapBlueprint = {
      ...blueprint,
      id: selectedZoneId,
      targetZoneId: selectedZoneId,
    };
    saveWorldMapDraft(normalized);
    setDraftZoneIds(listWorldMapDraftIds());
    setStatusMsg(t('e28.studio.status.draftSaved'));
  };

  const handleSaveAndPublish = async () => {
    setSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const normalized: WorldMapBlueprint = {
        ...blueprint,
        id: selectedZoneId,
        targetZoneId: selectedZoneId,
      };
      const res = await saveWorldMapBlueprint(normalized, {
        apiBaseUrl,
        reason: `World Studio publish (${normalized.topology}, ${normalized.sizeTier})`,
      });
      setDraftZoneIds(listWorldMapDraftIds());
      setStatusMsg(
        res.persistedToServer
          ? t('e28.status.savedServer', { rev: res.record.revision })
          : t('e28.status.savedLocal', { rev: res.record.revision })
      );
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreDefault = async () => {
    setSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      await removeWorldMapBlueprint(selectedZoneId, { apiBaseUrl });
      const base = getDefaultTerritoryBlueprint(selectedZoneId);
      setHistory((prev) => pushBlueprintHistory(prev, base));
      setDraftZoneIds(listWorldMapDraftIds());
      setStatusMsg(t('e28.status.restoredDefault'));
    } finally {
      setSaving(false);
    }
  };

  const handleExportJson = () => {
    const payload = JSON.stringify(blueprint, null, 2);
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `perceptron-world-${selectedZoneId}-${blueprint.topology}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleImportJsonFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const raw = JSON.parse(String(reader.result ?? '{}')) as unknown;
        const parsed = WorldMapBlueprintSchema.safeParse(raw);
        if (!parsed.success) {
          setErrorMsg(t('e28.status.importInvalid'));
          return;
        }
        commitBlueprint(() => ({
          ...parsed.data,
          id: selectedZoneId,
          targetZoneId: selectedZoneId,
        }));
        setErrorMsg(null);
        setStatusMsg(t('e28.status.importedOk'));
      } catch {
        setErrorMsg(t('e28.status.importInvalid'));
      }
    };
    reader.readAsText(file);
  };

  const handleWalkTest = async () => {
    const normalized: WorldMapBlueprint = {
      ...blueprint,
      id: selectedZoneId,
      targetZoneId: selectedZoneId,
    };
    setRuntimeZoneBlueprintOverride(selectedZoneId, normalized);
    saveWorldMapDraft(normalized);
    setDraftZoneIds(listWorldMapDraftIds());
    onWalkTestZone?.(selectedZoneId);
  };

  const toggleLayer = (layerKey: keyof WorldStudioLayerVisibility) => {
    setLayers((prev) => ({
      ...prev,
      [layerKey]: !prev[layerKey],
    }));
  };

  const safeSpawn = useMemo(() => computeSafeSpawnForBlueprint(blueprint), [blueprint]);

  const sculptEnabled = activeTool === 'terrain' || activeTool === 'heights';
  const reliefStampCount = blueprint.reliefStamps?.length ?? 0;

  const reticleVisible =
    activeTool === 'terrain' ||
    activeTool === 'heights' ||
    activeTool === 'paint' ||
    activeTool === 'select';
  const reticleRadiusMeters = 1.6 + brushSize * 0.65;

  const isOptimalPerf = telemetry ? telemetry.withinDrawCallBudget : true;

  return (
    <section
      data-testid="world-generator-studio"
      className="fixed inset-0 z-50 h-dvh w-screen bg-[#0f1a26] text-slate-100 flex flex-col overflow-hidden"
    >
      {/* Hidden JSON File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json"
        onChange={handleImportJsonFile}
        className="hidden"
      />

      {/* TOP STUDIO HEADER BAR */}
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-[#23364a] bg-[#172535] px-4 py-2.5">
        {/* Exit + Brand Title */}
        <div className="flex items-center gap-3.5 min-w-0">
          {onExit ? (
            <button
              type="button"
              data-testid="world-gen-exit-btn"
              onClick={onExit}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#324a62] bg-[#101c28] hover:bg-[#1e3147] px-3 text-xs font-semibold text-slate-200 cursor-pointer transition-colors shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('e28.studio.actions.exit')}</span>
            </button>
          ) : null}

          <div className="leading-tight shrink-0">
            <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
              {t('brand.title')}
            </div>
            <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-50">
              {t('e28.studio.brandSubtitle')}
            </h2>
          </div>

          {/* Target Location Dropdown */}
          <div className="relative inline-flex items-center">
            <select
              aria-label={t('e28.targetZoneLabel')}
              data-testid="world-gen-target-select"
              value={selectedZoneId}
              onChange={(e) =>
                handleSelectTargetZone(e.target.value as ExtendedWorldZoneId)
              }
              className="appearance-none min-w-[190px] sm:min-w-[230px] rounded-lg border border-[#31485f] bg-[#101c28] pl-3.5 pr-9 py-2 text-xs sm:text-sm font-semibold text-slate-100 cursor-pointer hover:border-[#4b6c8c] focus:outline-none focus:border-[#6393bf]"
            >
              {editableLocations.map((loc) => (
                <option key={loc.id} value={loc.id} className="bg-[#121f2d]">
                  {t(loc.nameKey)}
                  {draftZoneIds.includes(loc.id) ? ' •' : ''}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2.5 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
          </div>

          {hasSavedDraft ? (
            <span className="hidden md:inline-flex items-center rounded-md border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
              {t('e28.studio.draftBadge')}
            </span>
          ) : null}
        </div>

        {/* Center Undo / Redo + Right Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 mr-1">
            <button
              type="button"
              data-testid="world-gen-undo-btn"
              disabled={!canUndo}
              onClick={handleUndo}
              title={t('e28.studio.actions.undo')}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-transparent text-slate-200 hover:bg-[#23364b] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <Undo2 className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              data-testid="world-gen-redo-btn"
              disabled={!canRedo}
              onClick={handleRedo}
              title={t('e28.studio.actions.redo')}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-transparent text-slate-200 hover:bg-[#23364b] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <Redo2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {onWalkTestZone ? (
            <button
              type="button"
              data-testid="world-gen-walktest-btn"
              onClick={() => void handleWalkTest()}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#324a62] bg-[#22354a] hover:bg-[#2b425b] px-3.5 text-xs font-semibold text-slate-100 cursor-pointer transition-colors"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('e28.studio.actions.test')}</span>
            </button>
          ) : null}

          <button
            type="button"
            data-testid="world-gen-save-draft-btn"
            onClick={handleSaveDraft}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#324a62] bg-[#22354a] hover:bg-[#2b425b] px-3.5 text-xs font-semibold text-slate-100 cursor-pointer transition-colors"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('e28.studio.actions.saveDraft')}</span>
          </button>

          <button
            type="button"
            data-testid="world-gen-publish-btn"
            disabled={saving}
            onClick={() => void handleSaveAndPublish()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#85c358] hover:bg-[#93cf68] px-4 text-xs font-bold text-[#0e1f0c] shadow-sm cursor-pointer disabled:opacity-60 transition-colors"
          >
            <span>{t('e28.studio.actions.publishMap')}</span>
          </button>
        </div>
      </header>

      {/* Inline Feedback Strip (only when status/error active) */}
      {statusMsg || errorMsg ? (
        <div
          role={errorMsg ? 'alert' : 'status'}
          className={`px-4 py-2 text-xs font-semibold border-b border-[#23364a] flex items-center justify-between ${
            errorMsg
              ? 'bg-rose-950/70 text-rose-200'
              : 'bg-emerald-950/60 text-emerald-200'
          }`}
        >
          <span>{errorMsg ?? `✓ ${statusMsg}`}</span>
          <button
            type="button"
            onClick={() => {
              setStatusMsg(null);
              setErrorMsg(null);
            }}
            className="text-[11px] underline opacity-80 hover:opacity-100 cursor-pointer"
          >
            {t('common.close')}
          </button>
        </div>
      ) : null}

      {/* MAIN 3-COLUMN STUDIO WORKSPACE (FILLS 100% REMAINING VIEWPORT HEIGHT) */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[192px_1fr_296px] gap-3 p-3 bg-[#0f1a26] overflow-y-auto lg:overflow-hidden">
        {/* LEFT COLUMN: HERRAMIENTAS RAIL */}
        <aside
          aria-label={t('e28.studio.toolsHeading')}
          className="rounded-xl border border-[#23364a] bg-[#162434] p-2.5 flex flex-col gap-1.5 lg:min-h-0 lg:overflow-y-auto"
        >
          <div className="px-2 pt-0.5 pb-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-300">
            {t('e28.studio.toolsHeading')}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-1 gap-1.5">
            {STUDIO_TOOLS.map(({ id, icon: Icon }) => {
              const active = activeTool === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`world-gen-tool-${id}`}
                  aria-pressed={active}
                  onClick={() => setActiveTool(id)}
                  className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-[#5a84ab] bg-[#3b6082] text-white shadow-sm'
                      : 'border-[#253a4f] bg-[#1b2c3e] text-slate-200 hover:bg-[#23374d]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 opacity-90" aria-hidden="true" />
                  <span className="truncate">{t(`e28.studio.tools.${id}`)}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* CENTER COLUMN: 3D INTERACTIVE VIEWPORT */}
        <main className="min-w-0 min-h-[380px] lg:min-h-0 h-full">
          <WorldBlueprintViewport3D
            blueprint={blueprint}
            palette={palette}
            atmosphere={atmosphere}
            quality={quality}
            layers={layers}
            gridVisible={gridVisible}
            onToggleGrid={() => setGridVisible((prev) => !prev)}
            reticleVisible={reticleVisible}
            reticleRadiusMeters={reticleRadiusMeters}
            sculptEnabled={sculptEnabled}
            sculptBrushMode={activeReliefAction}
            sculptBrushRadius={reticleRadiusMeters}
            sculptBrushIntensity={brushIntensity}
            onSculptStamp={handleSculptStamp}
            interiorPreview={interiorPreview}
            reducedMotion={reducedMotion}
            onTelemetry={setTelemetry}
            onInspectPoint={setInspectedPoint}
            t={t}
          />
        </main>

        {/* RIGHT COLUMN: CONTEXTUAL INSPECTOR + LIVE LAYERS */}
        <aside className="rounded-xl border border-[#23364a] bg-[#162434] p-3 flex flex-col justify-between gap-3 lg:min-h-0 lg:overflow-hidden">
          {/* Upper Contextual Tool Controls */}
          <div className="flex-1 min-h-0 space-y-3.5 overflow-y-auto pr-1">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-slate-100">
                {t(`e28.studio.tools.${activeTool}`)}
              </h3>
              <span className="text-[10px] font-mono text-slate-400">
                #{blueprint.seed}
              </span>
            </div>

            {/* TOOL: SELECT (Presets, Seed, Inspection, Import/Export) */}
            {activeTool === 'select' ? (
              <div className="space-y-3.5">
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-semibold text-slate-300">
                    {t('e28.seedLabel')}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={999999999}
                      value={blueprint.seed}
                      onChange={(e) =>
                        updateBlueprint({
                          seed: Math.max(
                            1,
                            Math.min(999_999_999, Number(e.target.value) || 1)
                          ),
                        })
                      }
                      className="w-full rounded-lg border border-[#2f455c] bg-[#101c28] px-2.5 py-1.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-[#5b86b0]"
                    />
                    <button
                      type="button"
                      onClick={handleRandomizeSeed}
                      title={t('e28.randomizeSeed')}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#304860] bg-[#1e3145] hover:bg-[#28405a] text-slate-100 cursor-pointer"
                    >
                      <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-[11px] font-semibold text-slate-300">
                    {t('e28.presetsLabel')}
                  </span>
                  <div className="grid grid-cols-1 gap-1.5">
                    {WORLD_GENERATOR_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => commitBlueprint((prev) => preset.apply(prev))}
                        className="rounded-lg border border-[#2b4057] bg-[#1b2c3e] hover:bg-[#263c54] px-2.5 py-2 text-left text-xs font-semibold text-slate-100 cursor-pointer transition-colors"
                      >
                        {t(preset.labelKey)}
                      </button>
                    ))}
                  </div>
                </div>

                {inspectedPoint ? (
                  <div className="rounded-lg border border-[#283f56] bg-[#101c28] p-2.5 text-[11px] text-slate-300 space-y-1 tabular-nums">
                    <div className="font-semibold text-slate-100">
                      {t('e28.studio.inspector.cursorTitle')}
                    </div>
                    <div>
                      X: {inspectedPoint.x} m · Z: {inspectedPoint.z} m
                    </div>
                    <div>
                      Y: {inspectedPoint.y} m ·{' '}
                      {t(`e28.studio.surfaces.${inspectedPoint.surface}`)}
                    </div>
                  </div>
                ) : null}

                <div className="pt-2 border-t border-[#23364a] grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2c435a] bg-[#1b2c3e] hover:bg-[#253b52] px-2.5 py-2 text-[11px] font-semibold text-slate-200 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('e28.actions.exportJson')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2c435a] bg-[#1b2c3e] hover:bg-[#253b52] px-2.5 py-2 text-[11px] font-semibold text-slate-200 cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('e28.actions.importJson')}</span>
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleRestoreDefault()}
                    className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#3a4a5c] bg-[#182738] hover:bg-[#25364a] px-2.5 py-2 text-[11px] font-semibold text-slate-300 cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('e28.actions.resetDefault')}</span>
                  </button>
                </div>
              </div>
            ) : null}

            {/* TOOL: TERRAIN (2x2 Relief Brushes + Sliders + Topology & Scale) */}
            {activeTool === 'terrain' ? (
              <div className="space-y-3.5">
                <div className="space-y-2">
                  <span className="block text-[11px] font-semibold text-slate-300">
                    {t('e28.studio.inspector.brushesHeading')}
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {RELIEF_ACTIONS.map((item) => {
                      const active = activeReliefAction === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          data-testid={`world-gen-brush-${item.id}`}
                          aria-pressed={active}
                          onClick={() => handleSelectReliefBrush(item.id)}
                          className={`flex flex-col items-center justify-center gap-1.5 rounded-lg border py-3 px-2 text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'border-[#5a84ab] bg-[#3b6082] text-white'
                              : 'border-[#2b4057] bg-[#213447] text-slate-200 hover:bg-[#2a4158]'
                          }`}
                        >
                          {item.symbol === 'up' ? (
                            <ArrowUp className="h-4 w-4" aria-hidden="true" />
                          ) : item.symbol === 'down' ? (
                            <ArrowDown className="h-4 w-4" aria-hidden="true" />
                          ) : item.symbol === 'wave' ? (
                            <Waves className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Minus className="h-4 w-4" aria-hidden="true" />
                          )}
                          <span>{t(`e28.studio.brushes.${item.id}`)}</span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="rounded-lg border border-[#263c52] bg-[#101c28] px-2.5 py-2 text-[11px] leading-snug text-slate-300">
                    {t('e28.studio.sculpt.panelTip')}
                  </p>
                </div>

                {/* Brush Size & Intensity Sliders */}
                <label className="block space-y-1.5">
                  <span className="flex justify-between text-[11px] font-semibold text-slate-300">
                    <span>{t('e28.studio.inspector.brushSize')}</span>
                    <span className="tabular-nums text-slate-200">
                      {reticleRadiusMeters.toFixed(1)} m
                    </span>
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    step={1}
                    value={brushSize}
                    onChange={(e) => setBrushSize(Number(e.target.value))}
                    className="w-full accent-[#5d93c4] cursor-pointer"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="flex justify-between text-[11px] font-semibold text-slate-300">
                    <span>{t('e28.studio.inspector.brushIntensity')}</span>
                    <span className="tabular-nums text-slate-200">
                      {Math.round(brushIntensity * 100)}%
                    </span>
                  </span>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={brushIntensity}
                    onChange={(e) => setBrushIntensity(Number(e.target.value))}
                    className="w-full accent-[#5d93c4] cursor-pointer"
                  />
                </label>

                {/* Sculpt Stamp Counter + Global Pulse / Clear Relief */}
                <div className="flex items-center justify-between gap-2 rounded-lg border border-[#263c52] bg-[#101c28] px-2.5 py-2 text-[11px]">
                  <span className="text-slate-300 tabular-nums">
                    {t('e28.studio.sculpt.stampCount', {
                      count: reliefStampCount,
                      max: MAX_WORLD_RELIEF_STAMPS,
                    })}
                  </span>
                  {reliefStampCount > 0 ? (
                    <button
                      type="button"
                      data-testid="world-gen-clear-relief-btn"
                      onClick={handleClearReliefStamps}
                      className="inline-flex items-center gap-1 rounded-md border border-rose-400/35 bg-rose-500/15 hover:bg-rose-500/25 px-2 py-1 text-[11px] font-semibold text-rose-200 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      <span>{t('e28.studio.sculpt.clearRelief')}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleApplyGlobalReliefAction(activeReliefAction)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#34516e] bg-[#1c3045] hover:bg-[#26405b] px-2 py-1 text-[11px] font-semibold text-slate-200 cursor-pointer"
                    >
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      <span>{t('e28.studio.sculpt.applyGlobal')}</span>
                    </button>
                  )}
                </div>

                {/* Topology & Map Scale */}
                <div className="pt-2 border-t border-[#23364a] space-y-2.5">
                  <span className="block text-[11px] font-semibold text-slate-300">
                    {t('e28.topologyLabel')}
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {TOPOLOGIES.map((topo) => {
                      const active = blueprint.topology === topo;
                      return (
                        <button
                          key={topo}
                          type="button"
                          data-testid={`topo-${topo}`}
                          onClick={() => updateBlueprint({ topology: topo })}
                          className={`rounded-lg border px-2 py-1.5 text-left text-[11px] font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'border-[#5a84ab] bg-[#3b6082] text-white'
                              : 'border-[#293e54] bg-[#1b2c3e] text-slate-200 hover:bg-[#23374d]'
                          }`}
                        >
                          {t(`e28.topologies.${topo}`)}
                        </button>
                      );
                    })}
                  </div>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-slate-300">
                      {t('e28.sizeLabel')}
                    </span>
                    <select
                      value={blueprint.sizeTier}
                      onChange={(e) =>
                        updateBlueprint({ sizeTier: e.target.value as WorldSizeTier })
                      }
                      className="w-full rounded-lg border border-[#2f455c] bg-[#101c28] px-2.5 py-1.5 text-xs font-semibold text-slate-100"
                    >
                      {SIZE_TIERS.map((s) => (
                        <option key={s} value={s} className="bg-[#121f2d]">
                          {t(`e28.sizes.${s}`)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
            ) : null}

            {/* TOOL: HEIGHTS (Elevation Profile, Vertical Amplitude, Terraces) */}
            {activeTool === 'heights' ? (
              <div className="space-y-3.5">
                <label className="block space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-300">
                    {t('e28.elevationProfileLabel')}
                  </span>
                  <select
                    value={blueprint.elevation.profile}
                    onChange={(e) =>
                      updateBlueprint({
                        elevation: {
                          ...blueprint.elevation,
                          profile: e.target.value as WorldElevationProfile,
                        },
                      })
                    }
                    className="w-full rounded-lg border border-[#2f455c] bg-[#101c28] px-2.5 py-2 text-xs font-semibold text-slate-100"
                  >
                    {ELEVATION_PROFILES.map((ep) => (
                      <option key={ep} value={ep} className="bg-[#121f2d]">
                        {t(`e28.elevationProfiles.${ep}`)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="flex justify-between text-[11px] font-semibold text-slate-300">
                    <span>{t('e28.amplitudeLabel')}</span>
                    <span className="tabular-nums text-[#8fc8f2]">
                      {blueprint.elevation.amplitude.toFixed(1)} m
                    </span>
                  </span>
                  <input
                    type="range"
                    min={0.5}
                    max={5.5}
                    step={0.2}
                    value={blueprint.elevation.amplitude}
                    onChange={(e) =>
                      updateBlueprint({
                        elevation: {
                          ...blueprint.elevation,
                          amplitude: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full accent-[#5d93c4] cursor-pointer"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="flex justify-between text-[11px] font-semibold text-slate-300">
                    <span>{t('e28.terracesLabel')}</span>
                    <span className="tabular-nums text-[#8fc8f2]">
                      {blueprint.elevation.terraceLevels}
                    </span>
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={4}
                    step={1}
                    value={blueprint.elevation.terraceLevels}
                    onChange={(e) =>
                      updateBlueprint({
                        elevation: {
                          ...blueprint.elevation,
                          terraceLevels: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full accent-[#5d93c4] cursor-pointer"
                  />
                </label>

                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  {RELIEF_ACTIONS.map((item) => {
                    const active = activeReliefAction === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleApplyGlobalReliefAction(item.id)}
                        className={`rounded-lg border py-2 px-2 text-[11px] font-semibold cursor-pointer transition-colors ${
                          active
                            ? 'border-[#5a84ab] bg-[#3b6082] text-white'
                            : 'border-[#2b4057] bg-[#1e3145] hover:bg-[#2a425b] text-slate-100'
                        }`}
                      >
                        {t(`e28.studio.brushes.${item.id}`)}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {/* TOOL: ATMOSPHERE (24h Day/Night Cycle, Dynamic Weather, Fireflies & Plaza Dust) */}
            {activeTool === 'atmosphere' ? (
              <div className="space-y-3.5" data-testid="world-gen-atmosphere-panel">
                <div className="rounded-lg border border-[#283f56] bg-[#101c28] p-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="inline-flex items-center gap-2 text-slate-200 font-semibold tabular-nums">
                    <Clock className="h-3.5 w-3.5 text-[#8fc8f2]" aria-hidden="true" />
                    <span>
                      {telemetry?.formattedTime ??
                        formatTimeOfDay(atmosphere.fixedTimeHour)}
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-[#9bd0ff]">
                    {t(
                      `weather.conditions.${telemetry?.weatherCondition ?? (atmosphere.weatherMode === 'auto' ? 'clear' : atmosphere.weatherMode)}`
                    )}
                  </span>
                </div>

                {/* 24h Day/Night Cycle Mode */}
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-semibold text-slate-300">
                    {t('weather.timeCycleLabel')}
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {VALID_TIME_CYCLE_MODES.map((mode) => {
                      const active = atmosphere.timeCycleMode === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          data-testid={`studio-time-mode-${mode}`}
                          aria-pressed={active}
                          onClick={() => updateAtmosphere({ timeCycleMode: mode })}
                          className={`rounded-lg border px-2.5 py-2 text-[11px] font-semibold cursor-pointer transition-colors ${
                            active
                              ? 'border-[#5a84ab] bg-[#3b6082] text-white'
                              : 'border-[#293e54] bg-[#1b2c3e] text-slate-200 hover:bg-[#23374d]'
                          }`}
                        >
                          {t(`weather.timeModes.${mode}`)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Hour Scrubber + Quick Time Presets */}
                <div className="space-y-2">
                  <label className="block space-y-1.5">
                    <span className="flex justify-between text-[11px] font-semibold text-slate-300">
                      <span>{t('weather.hourSliderLabel')}</span>
                      <span className="tabular-nums text-[#8fc8f2]">
                        {formatTimeOfDay(
                          atmosphere.timeCycleMode === 'fixed'
                            ? atmosphere.fixedTimeHour
                            : (telemetry?.timeOfDayHours ?? atmosphere.fixedTimeHour)
                        )}
                      </span>
                    </span>
                    <input
                      type="range"
                      data-testid="studio-hour-slider"
                      min={0}
                      max={23.75}
                      step={0.25}
                      value={
                        atmosphere.timeCycleMode === 'fixed'
                          ? atmosphere.fixedTimeHour
                          : (telemetry?.timeOfDayHours ?? atmosphere.fixedTimeHour)
                      }
                      onChange={(e) =>
                        updateAtmosphere({
                          timeCycleMode: 'fixed',
                          fixedTimeHour: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#5d93c4] cursor-pointer"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-1.5">
                    {TIME_PRESET_ITEMS.map(({ id, icon: PresetIcon }) => {
                      const presetHour = TIME_PRESET_HOURS[id];
                      const active =
                        atmosphere.timeCycleMode === 'fixed' &&
                        Math.abs(atmosphere.fixedTimeHour - presetHour) < 0.35;
                      return (
                        <button
                          key={id}
                          type="button"
                          data-testid={`studio-time-preset-${id}`}
                          aria-pressed={active}
                          onClick={() =>
                            updateAtmosphere({
                              timeCycleMode: 'fixed',
                              fixedTimeHour: presetHour,
                            })
                          }
                          className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-semibold cursor-pointer transition-colors ${
                            active
                              ? 'border-[#5a84ab] bg-[#3b6082] text-white'
                              : 'border-[#293e54] bg-[#1b2c3e] text-slate-200 hover:bg-[#23374d]'
                          }`}
                        >
                          <PresetIcon
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{t(`weather.presets.${id}`)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Procedural Weather Selector */}
                <div className="pt-2 border-t border-[#23364a] space-y-2">
                  <span className="block text-[11px] font-semibold text-slate-300">
                    {t('weather.weatherModeLabel')}
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {VALID_WEATHER_MODES.map((mode) => {
                      const active = atmosphere.weatherMode === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          data-testid={`studio-weather-${mode}`}
                          aria-pressed={active}
                          onClick={() => updateAtmosphere({ weatherMode: mode })}
                          className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-[11px] font-semibold cursor-pointer transition-colors ${
                            active
                              ? 'border-[#5a84ab] bg-[#3b6082] text-white'
                              : 'border-[#293e54] bg-[#1b2c3e] text-slate-200 hover:bg-[#23374d]'
                          }`}
                        >
                          {mode === 'light_rain' ? (
                            <CloudRain
                              className="h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                          ) : mode === 'mist' ? (
                            <CloudFog
                              className="h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                          ) : mode === 'clear' ? (
                            <Sun className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          ) : (
                            <Sparkles
                              className="h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                          )}
                          <span>{t(`weather.modes.${mode}`)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Ambient Particles (Forest Fireflies + Plaza Dust) */}
                <div className="pt-2 border-t border-[#23364a] space-y-2">
                  <button
                    type="button"
                    role="switch"
                    data-testid="studio-ambient-particles-switch"
                    aria-checked={atmosphere.ambientParticlesEnabled}
                    onClick={() =>
                      updateAtmosphere({
                        ambientParticlesEnabled: !atmosphere.ambientParticlesEnabled,
                      })
                    }
                    className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs font-semibold cursor-pointer transition-colors ${
                      atmosphere.ambientParticlesEnabled
                        ? 'border-[#5a84ab] bg-[#2a4966] text-white'
                        : 'border-[#293e54] bg-[#1b2c3e] text-slate-300'
                    }`}
                  >
                    <span className="truncate">{t('weather.particlesLabel')}</span>
                    <span className="text-[10px] uppercase tracking-wider shrink-0">
                      {atmosphere.ambientParticlesEnabled
                        ? t('common.enabled')
                        : t('common.disabled')}
                    </span>
                  </button>
                  <p className="text-[11px] leading-relaxed text-slate-400">
                    {t('weather.particlesHint')}
                  </p>
                </div>
              </div>
            ) : null}

            {/* TOOL: PAINT (Latin American Palettes, Custom Material Swatches, Biome, Lighting, Quality) */}
            {activeTool === 'paint' ? (
              <div className="space-y-3.5">
                {/* Curated Latin American Village Palettes */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="block text-[11px] font-semibold text-slate-300">
                      {t('e28.studio.latamPalettes.heading')}
                    </span>
                    {blueprint.customPalette ? (
                      <button
                        type="button"
                        data-testid="world-gen-reset-palette-btn"
                        onClick={() =>
                          commitBlueprint((prev) => applyCustomPalettePreset(prev, null))
                        }
                        className="text-[10px] font-semibold text-[#8fc8f2] hover:underline cursor-pointer"
                      >
                        {t('e28.studio.latamPalettes.resetBiome')}
                      </button>
                    ) : null}
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {LATAM_VILLAGE_PALETTES.map((preset) => {
                      const active = blueprint.customPalette?.presetId === preset.id;
                      const swatches = [
                        preset.wallHex,
                        preset.zocaloHex,
                        preset.roofHex,
                        preset.timberHex,
                        preset.foliagePrimaryHex,
                      ];
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          data-testid={`world-gen-latam-palette-${preset.id}`}
                          aria-pressed={active}
                          onClick={() =>
                            commitBlueprint((prev) =>
                              applyCustomPalettePreset(prev, preset.id)
                            )
                          }
                          className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-semibold cursor-pointer transition-colors ${
                            active
                              ? 'border-[#5a84ab] bg-[#3b6082] text-white'
                              : 'border-[#293e54] bg-[#1b2c3e] text-slate-200 hover:bg-[#23374d]'
                          }`}
                        >
                          <span className="truncate">{t(preset.labelKey)}</span>
                          <span
                            className="inline-flex items-center gap-0.5 shrink-0"
                            aria-hidden="true"
                          >
                            {swatches.map((hex, idx) => (
                              <span
                                key={`${preset.id}-${idx}`}
                                className="h-3.5 w-3.5 rounded-sm border border-black/35"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live Architectural & Natural Color Pickers */}
                <div className="pt-2 border-t border-[#23364a] space-y-2">
                  <span className="block text-[11px] font-semibold text-slate-300">
                    {t('e28.studio.latamPalettes.customColorsHeading')}
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {CUSTOM_PALETTE_FIELDS.map((field) => {
                      const value =
                        blueprint.customPalette?.[field] ?? FALLBACK_PALETTE_HEX[field];
                      return (
                        <label
                          key={field}
                          className="flex items-center justify-between gap-1.5 rounded-lg border border-[#293e54] bg-[#101c28] px-2 py-1.5 text-[11px] font-medium text-slate-200 cursor-pointer hover:border-[#416080]"
                        >
                          <span className="truncate">
                            {t(`e28.studio.latamPalettes.fields.${field}`)}
                          </span>
                          <input
                            type="color"
                            aria-label={t(`e28.studio.latamPalettes.fields.${field}`)}
                            value={value}
                            onChange={(e) =>
                              commitBlueprint((prev) =>
                                updateCustomPaletteColor(prev, field, e.target.value)
                              )
                            }
                            className="h-5 w-7 shrink-0 rounded border border-slate-600 bg-transparent cursor-pointer"
                          />
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Biome Base Surface */}
                <div className="pt-2 border-t border-[#23364a] space-y-1.5">
                  <span className="block text-[11px] font-semibold text-slate-300">
                    {t('e28.biomeLabel')}
                  </span>
                  <div className="grid grid-cols-1 gap-1.5">
                    {BIOMES.map((b) => {
                      const active = blueprint.biome === b;
                      return (
                        <button
                          key={b}
                          type="button"
                          onClick={() => updateBlueprint({ biome: b })}
                          className={`flex items-center gap-2.5 rounded-lg border px-2.5 py-1.5 text-left text-xs font-semibold cursor-pointer transition-colors ${
                            active
                              ? 'border-[#5a84ab] bg-[#3b6082] text-white'
                              : 'border-[#293e54] bg-[#1b2c3e] text-slate-200 hover:bg-[#23374d]'
                          }`}
                        >
                          <span
                            className="h-3.5 w-3.5 rounded-full shrink-0 border border-white/30"
                            style={{ backgroundColor: BIOME_SWATCHES[b] }}
                            aria-hidden="true"
                          />
                          <span className="truncate">{t(`e28.biomes.${b}`)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-2 border-t border-[#23364a] space-y-2">
                  <span className="block text-[11px] font-semibold text-slate-300">
                    {t('e28.studio.inspector.atmosphereLabel')}
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {PALETTES.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPalette(p)}
                        className={`rounded-lg border py-1.5 text-[11px] font-semibold cursor-pointer ${
                          palette === p
                            ? 'border-[#5a84ab] bg-[#3b6082] text-white'
                            : 'border-[#293e54] bg-[#1b2c3e] text-slate-300 hover:bg-[#23374d]'
                        }`}
                      >
                        {t(`e28.studio.palettes.${p}`)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-[11px] font-semibold text-slate-300">
                    {t('e28.studio.inspector.qualityLabel')}
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {QUALITIES.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setQuality(q)}
                        className={`rounded-lg border py-1.5 text-[11px] font-semibold cursor-pointer ${
                          quality === q
                            ? 'border-[#5a84ab] bg-[#3b6082] text-white'
                            : 'border-[#293e54] bg-[#1b2c3e] text-slate-300 hover:bg-[#23374d]'
                        }`}
                      >
                        {t(`e28.studio.qualities.${q}`)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}

            {/* TOOL: WATER (River Mode, Width, Bridges, Waterfall) */}
            {activeTool === 'water' ? (
              <div className="space-y-3.5">
                <label className="block space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-300">
                    {t('e28.riverModeLabel')}
                  </span>
                  <select
                    value={blueprint.river.mode}
                    onChange={(e) =>
                      updateBlueprint({
                        river: {
                          ...blueprint.river,
                          mode: e.target.value as WorldRiverMode,
                        },
                      })
                    }
                    className="w-full rounded-lg border border-[#2f455c] bg-[#101c28] px-2.5 py-2 text-xs font-semibold text-slate-100"
                  >
                    {RIVER_MODES.map((rm) => (
                      <option key={rm} value={rm} className="bg-[#121f2d]">
                        {t(`e28.riverModes.${rm}`)}
                      </option>
                    ))}
                  </select>
                </label>

                {blueprint.river.mode !== 'none' ? (
                  <>
                    <label className="block space-y-1.5">
                      <span className="flex justify-between text-[11px] font-semibold text-slate-300">
                        <span>{t('e28.riverWidthLabel')}</span>
                        <span className="tabular-nums text-[#8fc8f2]">
                          {blueprint.river.width.toFixed(1)} m
                        </span>
                      </span>
                      <input
                        type="range"
                        min={1.8}
                        max={4.2}
                        step={0.2}
                        value={blueprint.river.width}
                        onChange={(e) =>
                          updateBlueprint({
                            river: {
                              ...blueprint.river,
                              width: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full accent-[#5d93c4] cursor-pointer"
                      />
                    </label>

                    <label className="block space-y-1.5">
                      <span className="flex justify-between text-[11px] font-semibold text-slate-300">
                        <span>{t('e28.bridgesLabel')}</span>
                        <span className="tabular-nums text-[#8fc8f2]">
                          {blueprint.river.bridges}
                        </span>
                      </span>
                      <input
                        type="range"
                        min={1}
                        max={2}
                        step={1}
                        value={blueprint.river.bridges}
                        onChange={(e) =>
                          updateBlueprint({
                            river: {
                              ...blueprint.river,
                              bridges: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full accent-[#5d93c4] cursor-pointer"
                      />
                    </label>

                    <label className="flex items-center gap-2.5 rounded-lg border border-[#293e54] bg-[#1b2c3e] px-3 py-2 text-xs font-semibold text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={blueprint.river.waterfall}
                        onChange={(e) =>
                          updateBlueprint({
                            river: {
                              ...blueprint.river,
                              waterfall: e.target.checked,
                            },
                          })
                        }
                        className="h-4 w-4 accent-[#5d93c4]"
                      />
                      <span>{t('e28.waterfallLabel')}</span>
                    </label>
                  </>
                ) : null}
              </div>
            ) : null}

            {/* TOOL: PATHS (Path Style & Width) */}
            {activeTool === 'paths' ? (
              <div className="space-y-3.5">
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-semibold text-slate-300">
                    {t('e28.studio.inspector.pathStyleLabel')}
                  </span>
                  <div className="grid grid-cols-1 gap-1.5">
                    {PATH_STYLES.map((style) => {
                      const active = (blueprint.paths?.style ?? 'cobble') === style;
                      return (
                        <button
                          key={style}
                          type="button"
                          onClick={() =>
                            updateBlueprint({
                              paths: {
                                style,
                                width: blueprint.paths?.width ?? 1.45,
                              },
                            })
                          }
                          className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold cursor-pointer ${
                            active
                              ? 'border-[#5a84ab] bg-[#3b6082] text-white'
                              : 'border-[#293e54] bg-[#1b2c3e] text-slate-200 hover:bg-[#23374d]'
                          }`}
                        >
                          {t(`e28.studio.pathStyles.${style}`)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="block space-y-1.5">
                  <span className="flex justify-between text-[11px] font-semibold text-slate-300">
                    <span>{t('e28.studio.inspector.pathWidthLabel')}</span>
                    <span className="tabular-nums text-[#8fc8f2]">
                      {(blueprint.paths?.width ?? 1.45).toFixed(2)} m
                    </span>
                  </span>
                  <input
                    type="range"
                    min={1.0}
                    max={2.4}
                    step={0.1}
                    value={blueprint.paths?.width ?? 1.45}
                    onChange={(e) =>
                      updateBlueprint({
                        paths: {
                          style: blueprint.paths?.style ?? 'cobble',
                          width: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full accent-[#5d93c4] cursor-pointer"
                  />
                </label>
              </div>
            ) : null}

            {/* TOOL: VEGETATION (Trees & Rocks Density) */}
            {activeTool === 'vegetation' ? (
              <div className="space-y-3.5">
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-semibold text-slate-300">
                    {t('e28.treesLabel')}
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {TREE_DENSITIES.map((td) => (
                      <button
                        key={td}
                        type="button"
                        onClick={() =>
                          updateBlueprint({
                            assets: { ...blueprint.assets, treeDensity: td },
                          })
                        }
                        className={`rounded-lg border py-2 px-1 text-[11px] font-semibold cursor-pointer ${
                          blueprint.assets.treeDensity === td
                            ? 'border-[#5a84ab] bg-[#3b6082] text-white'
                            : 'border-[#293e54] bg-[#1b2c3e] text-slate-200 hover:bg-[#23374d]'
                        }`}
                      >
                        {t(`e28.treeDensities.${td}`)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-[11px] font-semibold text-slate-300">
                    {t('e28.studio.inspector.rockDensityLabel')}
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {ROCK_DENSITIES.map((rd) => (
                      <button
                        key={rd}
                        type="button"
                        onClick={() =>
                          updateBlueprint({
                            assets: { ...blueprint.assets, rockDensity: rd },
                          })
                        }
                        className={`rounded-lg border py-2 px-1 text-[11px] font-semibold cursor-pointer ${
                          (blueprint.assets.rockDensity ?? 'balanced') === rd
                            ? 'border-[#5a84ab] bg-[#3b6082] text-white'
                            : 'border-[#293e54] bg-[#1b2c3e] text-slate-200 hover:bg-[#23374d]'
                        }`}
                      >
                        {t(`e28.studio.rockDensities.${rd}`)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}

            {/* TOOL: BUILDINGS (Houses Count, Architecture Variety, Workshop) */}
            {activeTool === 'buildings' ? (
              <div className="space-y-3.5">
                <label className="block space-y-1.5">
                  <span className="flex justify-between text-[11px] font-semibold text-slate-300">
                    <span>{t('e28.housesLabel')}</span>
                    <span className="tabular-nums text-[#8fc8f2]">
                      {blueprint.assets.housesCount}
                    </span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={12}
                    step={1}
                    value={blueprint.assets.housesCount}
                    onChange={(e) =>
                      updateBlueprint({
                        assets: {
                          ...blueprint.assets,
                          housesCount: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full accent-[#5d93c4] cursor-pointer"
                  />
                </label>

                <div className="space-y-1.5">
                  <span className="block text-[11px] font-semibold text-slate-300">
                    {t('e28.studio.inspector.houseVarietyLabel')}
                  </span>
                  <div className="grid grid-cols-1 gap-1.5">
                    {HOUSE_VARIETIES.map((hv) => (
                      <button
                        key={hv}
                        type="button"
                        onClick={() =>
                          updateBlueprint({
                            assets: { ...blueprint.assets, houseVariety: hv },
                          })
                        }
                        className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold cursor-pointer ${
                          (blueprint.assets.houseVariety ?? 'mixed') === hv
                            ? 'border-[#5a84ab] bg-[#3b6082] text-white'
                            : 'border-[#293e54] bg-[#1b2c3e] text-slate-200 hover:bg-[#23374d]'
                        }`}
                      >
                        {t(`e28.studio.houseVarieties.${hv}`)}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center gap-2.5 rounded-lg border border-[#293e54] bg-[#1b2c3e] px-3 py-2 text-xs font-semibold text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={blueprint.assets.includeWorkshop}
                    onChange={(e) =>
                      updateBlueprint({
                        assets: {
                          ...blueprint.assets,
                          includeWorkshop: e.target.checked,
                        },
                      })
                    }
                    className="h-4 w-4 accent-[#5d93c4]"
                  />
                  <span>{t('e28.workshopLabel')}</span>
                </label>

                {/* Cozy Low Poly Modular Interior Kit (Seed + Biome + Module Overrides) */}
                <div className="pt-3 border-t border-[#23364a] space-y-3">
                  <span className="block text-[11px] font-bold uppercase tracking-[0.08em] text-amber-200">
                    {t('worldStudioInterior.sectionTitle')}
                  </span>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      data-testid="world-gen-view-exterior-btn"
                      aria-pressed={!interiorViewEnabled}
                      onClick={() => setInteriorViewEnabled(false)}
                      className={`rounded-lg border py-1.5 text-xs font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#5a84ab] ${
                        !interiorViewEnabled
                          ? 'border-[#5a84ab] bg-[#3b6082] text-white'
                          : 'border-[#293e54] bg-[#1b2c3e] text-slate-200 hover:bg-[#23374d]'
                      }`}
                    >
                      {t('worldStudioInterior.exteriorMode')}
                    </button>
                    <button
                      type="button"
                      data-testid="world-gen-view-interior-btn"
                      aria-pressed={interiorViewEnabled}
                      onClick={() => setInteriorViewEnabled(true)}
                      className={`rounded-lg border py-1.5 text-xs font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-400/70 ${
                        interiorViewEnabled
                          ? 'border-amber-400/70 bg-amber-600/80 text-white'
                          : 'border-[#293e54] bg-[#1b2c3e] text-slate-200 hover:bg-[#23374d]'
                      }`}
                    >
                      {t('worldStudioInterior.interiorMode')}
                    </button>
                  </div>

                  {/* Biome Synchronization + 4-Swatch Live Palette Preview */}
                  <div className="space-y-1.5 border-t border-[#23364a]/70 pt-2.5">
                    <label className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-200 cursor-pointer">
                      <span className="truncate">
                        {t('worldStudioInterior.followBiomeLabel')}
                      </span>
                      <input
                        type="checkbox"
                        data-testid="world-gen-interior-follow-biome"
                        checked={activeInteriorKit.followBiome}
                        onChange={(e) =>
                          updateInteriorKit((prev) => ({
                            ...prev,
                            followBiome: e.target.checked,
                          }))
                        }
                        className="h-3.5 w-3.5 rounded border-[#35516d] bg-[#101c28] accent-amber-500 cursor-pointer"
                      />
                    </label>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[10px] font-medium text-slate-400">
                        {activeInteriorKit.followBiome
                          ? t(`e28.biomes.${blueprint.biome}`)
                          : t('worldStudioInterior.fixedPaletteLabel')}
                      </span>
                      <div
                        data-testid="world-gen-interior-biome-swatches"
                        className="flex items-center gap-1"
                      >
                        {(
                          [
                            ['wood', interiorSwatches.wood, 'swatchWood'],
                            ['plaster', interiorSwatches.plaster, 'swatchPlaster'],
                            ['stone', interiorSwatches.stone, 'swatchStone'],
                            ['textile', interiorSwatches.textile, 'swatchTextile'],
                          ] as const
                        ).map(([swatchId, hex, labelKey]) => (
                          <span
                            key={swatchId}
                            title={`${t(`worldStudioInterior.${labelKey}`)}: ${hex}`}
                            aria-label={`${t(`worldStudioInterior.${labelKey}`)} ${hex}`}
                            className="h-3.5 w-5 rounded-sm border border-white/20"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* 5 Building Archetypes */}
                  <div className="space-y-1.5 border-t border-[#23364a]/70 pt-2.5">
                    <span className="block text-[11px] font-semibold text-slate-300">
                      {t('worldStudioInterior.archetypeLabel')}
                    </span>
                    <div className="grid grid-cols-2 gap-1">
                      {INTERIOR_ARCHETYPE_IDS.map((arch: InteriorArchetypeId) => {
                        const active = activeInteriorKit.archetype === arch;
                        return (
                          <button
                            key={arch}
                            type="button"
                            data-testid={`world-gen-interior-arch-${arch}`}
                            aria-pressed={active}
                            onClick={() =>
                              updateInteriorKit((prev) => ({
                                ...prev,
                                archetype: arch,
                              }))
                            }
                            className={`rounded-lg border px-2 py-1.5 text-left text-[11px] font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-400/70 ${
                              active
                                ? 'border-amber-400/70 bg-amber-600/75 text-white'
                                : 'border-[#293e54] bg-[#1b2c3e] text-slate-200 hover:bg-[#23374d]'
                            }`}
                          >
                            {t(`developerMode.interiorThemes.${arch}`)}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Variant Seed + Randomize + Sync With Map Seed */}
                  <div className="space-y-1.5 border-t border-[#23364a]/70 pt-2.5">
                    <span className="block text-[11px] font-semibold text-slate-300">
                      {t('worldStudioInterior.seedLabel')}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        max={99999}
                        data-testid="world-gen-interior-seed-input"
                        value={activeInteriorKit.seed}
                        onChange={(e) => {
                          const parsed = Math.max(
                            1,
                            Math.min(
                              99999,
                              Number(e.target.value) || DEFAULT_INTERIOR_VARIANT_SEED
                            )
                          );
                          updateInteriorKit((prev) => ({
                            ...prev,
                            seed: parsed,
                          }));
                        }}
                        className="w-full rounded-lg border border-[#2f455c] bg-[#101c28] px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-100 focus:outline-none focus:border-amber-400/70"
                      />
                      <button
                        type="button"
                        data-testid="world-gen-interior-seed-random-btn"
                        title={t('worldStudioInterior.randomizeSeed')}
                        aria-label={t('worldStudioInterior.randomizeSeed')}
                        onClick={() =>
                          updateInteriorKit((prev) => ({
                            ...prev,
                            seed: ((prev.seed * 73 + 19) % 9000) + 100,
                          }))
                        }
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#304860] bg-[#1e3145] hover:bg-[#28405a] text-slate-100 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-400/70"
                      >
                        <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        data-testid="world-gen-interior-seed-sync-btn"
                        title={t('worldStudioInterior.syncMapSeed')}
                        aria-label={t('worldStudioInterior.syncMapSeed')}
                        onClick={() =>
                          updateInteriorKit((prev) => ({
                            ...prev,
                            seed: Math.max(
                              1,
                              Math.min(99999, Math.floor(blueprint.seed))
                            ),
                          }))
                        }
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#304860] bg-[#1e3145] hover:bg-[#28405a] text-slate-100 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-400/70"
                      >
                        <Target className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* 5 Furniture Module Overrides */}
                  <div className="space-y-2 border-t border-[#23364a]/70 pt-2.5">
                    <span className="block text-[11px] font-semibold text-slate-300">
                      {t('worldStudioInterior.modulesTitle')}
                    </span>
                    {(
                      [
                        ['headboardStyle', INTERIOR_HEADBOARD_STYLES],
                        ['hearthStorageStyle', INTERIOR_HEARTH_STORAGE_STYLES],
                        ['bookcaseCurioSet', INTERIOR_BOOKCASE_CURIO_SETS],
                        ['tableCenterpiece', INTERIOR_TABLE_CENTERPIECES],
                        ['rugMotifVariant', INTERIOR_RUG_MOTIF_VARIANTS],
                      ] as const
                    ).map(([modKey, options]) => {
                      const currentVal = activeInteriorKit.modules[modKey];
                      const resolvedAuto = resolvedSeedInteriorVariant[modKey];
                      return (
                        <label key={modKey} className="block space-y-1">
                          <span className="block text-[10px] font-semibold text-slate-400">
                            {t(`worldStudioInterior.modules.${modKey}`)}
                          </span>
                          <select
                            data-testid={`world-gen-interior-mod-${modKey}`}
                            value={currentVal}
                            onChange={(e) =>
                              updateInteriorModule(
                                modKey,
                                e.target
                                  .value as WorldInteriorModuleOverrides[typeof modKey]
                              )
                            }
                            className="w-full rounded-lg border border-[#2f455c] bg-[#101c28] px-2 py-1.5 text-[11px] font-medium text-slate-100 focus:outline-none focus:border-amber-400/70"
                          >
                            <option value="auto" className="bg-[#162434] text-slate-100">
                              {t('worldStudioInterior.autoLabel')} (
                              {t(`worldStudioInterior.options.${resolvedAuto}`)})
                            </option>
                            {options.map((opt) => (
                              <option
                                key={opt}
                                value={opt}
                                className="bg-[#162434] text-slate-100"
                              >
                                {t(`worldStudioInterior.options.${opt}`)}
                              </option>
                            ))}
                          </select>
                        </label>
                      );
                    })}
                  </div>

                  {/* 4 Accent & Textile Tri-State Toggles */}
                  <div className="space-y-2 border-t border-[#23364a]/70 pt-2.5">
                    <span className="block text-[11px] font-semibold text-slate-300">
                      {t('worldStudioInterior.accentsTitle')}
                    </span>
                    {(
                      [
                        'hasMacrameHangingPlant',
                        'hasMantelRunner',
                        'hasBookcaseBanner',
                        'hasCushionedChairs',
                      ] as const
                    ).map((toggleKey) => {
                      const currentVal = activeInteriorKit.modules[toggleKey];
                      const resolvedBool = resolvedSeedInteriorVariant[toggleKey];
                      const choices: readonly WorldInteriorToggleOverride[] = [
                        'auto',
                        'on',
                        'off',
                      ];
                      return (
                        <div
                          key={toggleKey}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="truncate text-[10px] font-semibold text-slate-300">
                            {t(`worldStudioInterior.modules.${toggleKey}`)}
                          </span>
                          <div className="inline-flex shrink-0 rounded-md border border-[#293e54] bg-[#101c28] p-0.5">
                            {choices.map((choice) => {
                              const active = currentVal === choice;
                              const label =
                                choice === 'auto'
                                  ? `${t('worldStudioInterior.autoLabel')}·${
                                      resolvedBool
                                        ? t('worldStudioInterior.toggleOn')
                                        : t('worldStudioInterior.toggleOff')
                                    }`
                                  : choice === 'on'
                                    ? t('worldStudioInterior.toggleOn')
                                    : t('worldStudioInterior.toggleOff');
                              return (
                                <button
                                  key={choice}
                                  type="button"
                                  data-testid={`world-gen-interior-toggle-${toggleKey}-${choice}`}
                                  aria-pressed={active}
                                  onClick={() => updateInteriorModule(toggleKey, choice)}
                                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-400/70 ${
                                    active
                                      ? 'bg-amber-600/80 text-white'
                                      : 'text-slate-400 hover:text-slate-100'
                                  }`}
                                >
                                  {label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Reset Overrides to Seed */}
                  <button
                    type="button"
                    data-testid="world-gen-interior-reset-modules-btn"
                    disabled={!hasCustomInteriorModules}
                    onClick={() =>
                      updateInteriorKit((prev) => ({
                        ...prev,
                        modules: { ...DEFAULT_INTERIOR_MODULE_OVERRIDES },
                      }))
                    }
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#304860] bg-[#1b2c3e] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 transition-colors hover:bg-[#243950] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-400/70"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('worldStudioInterior.resetModules')}</span>
                  </button>

                  <p className="text-[10px] leading-snug text-slate-400">
                    {t('worldStudioInterior.lightsHint')}
                  </p>
                </div>
              </div>
            ) : null}

            {/* TOOL: OBJECTS (Village Props, Fences, Animals) */}
            {activeTool === 'objects' ? (
              <div className="space-y-3.5">
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-semibold text-slate-300">
                    {t('e28.studio.inspector.villagePropsLabel')}
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {VILLAGE_PROPS_DENSITIES.map((vp) => (
                      <button
                        key={vp}
                        type="button"
                        onClick={() =>
                          updateBlueprint({
                            assets: { ...blueprint.assets, villageProps: vp },
                          })
                        }
                        className={`rounded-lg border py-1.5 text-[11px] font-semibold cursor-pointer ${
                          (blueprint.assets.villageProps ?? 'cozy') === vp
                            ? 'border-[#5a84ab] bg-[#3b6082] text-white'
                            : 'border-[#293e54] bg-[#1b2c3e] text-slate-200 hover:bg-[#23374d]'
                        }`}
                      >
                        {t(`e28.studio.villageProps.${vp}`)}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-300">
                    {t('e28.fenceStyleLabel')}
                  </span>
                  <select
                    value={blueprint.assets.fenceStyle}
                    onChange={(e) =>
                      updateBlueprint({
                        assets: {
                          ...blueprint.assets,
                          fenceStyle: e.target.value as WorldFenceStyle,
                        },
                      })
                    }
                    className="w-full rounded-lg border border-[#2f455c] bg-[#101c28] px-2.5 py-1.5 text-xs font-semibold text-slate-100"
                  >
                    {FENCE_STYLES.map((fs) => (
                      <option key={fs} value={fs} className="bg-[#121f2d]">
                        {t(`e28.fenceStyles.${fs}`)}
                      </option>
                    ))}
                  </select>
                </label>

                {blueprint.assets.fenceStyle !== 'none' ? (
                  <label className="block space-y-1">
                    <span className="flex justify-between text-[11px] font-semibold text-slate-300">
                      <span>{t('e28.enclosuresLabel')}</span>
                      <span className="tabular-nums text-[#8fc8f2]">
                        {blueprint.assets.fenceEnclosures}
                      </span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={4}
                      step={1}
                      value={blueprint.assets.fenceEnclosures}
                      onChange={(e) =>
                        updateBlueprint({
                          assets: {
                            ...blueprint.assets,
                            fenceEnclosures: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-[#5d93c4] cursor-pointer"
                    />
                  </label>
                ) : null}

                <div className="pt-2 border-t border-[#23364a] space-y-2">
                  <label className="block space-y-1">
                    <span className="flex justify-between text-[11px] font-semibold text-slate-300">
                      <span>{t('e28.cowsLabel')}</span>
                      <span className="tabular-nums">
                        {blueprint.assets.animals.cows}
                      </span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={10}
                      step={1}
                      value={blueprint.assets.animals.cows}
                      onChange={(e) =>
                        updateBlueprint({
                          assets: {
                            ...blueprint.assets,
                            animals: {
                              ...blueprint.assets.animals,
                              cows: Number(e.target.value),
                            },
                          },
                        })
                      }
                      className="w-full accent-[#5d93c4] cursor-pointer"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="flex justify-between text-[11px] font-semibold text-slate-300">
                      <span>{t('e28.sheepLabel')}</span>
                      <span className="tabular-nums">
                        {blueprint.assets.animals.sheep}
                      </span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={12}
                      step={1}
                      value={blueprint.assets.animals.sheep}
                      onChange={(e) =>
                        updateBlueprint({
                          assets: {
                            ...blueprint.assets,
                            animals: {
                              ...blueprint.assets.animals,
                              sheep: Number(e.target.value),
                            },
                          },
                        })
                      }
                      className="w-full accent-[#5d93c4] cursor-pointer"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="flex justify-between text-[11px] font-semibold text-slate-300">
                      <span>{t('e28.chickensLabel')}</span>
                      <span className="tabular-nums">
                        {blueprint.assets.animals.chickens}
                      </span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={14}
                      step={1}
                      value={blueprint.assets.animals.chickens}
                      onChange={(e) =>
                        updateBlueprint({
                          assets: {
                            ...blueprint.assets,
                            animals: {
                              ...blueprint.assets.animals,
                              chickens: Number(e.target.value),
                            },
                          },
                        })
                      }
                      className="w-full accent-[#5d93c4] cursor-pointer"
                    />
                  </label>
                </div>
              </div>
            ) : null}

            {/* TOOL: GAMEPLAY (Spawn Point, Portals, Walk-Test Readiness) */}
            {activeTool === 'gameplay' ? (
              <div className="space-y-3">
                <div className="rounded-lg border border-[#283f56] bg-[#101c28] p-3 space-y-1.5 text-xs">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#8fc8f2]">
                    {t('e28.studio.gameplay.spawnHeading')}
                  </div>
                  <div className="font-mono text-[11px] text-slate-200 tabular-nums">
                    X: {safeSpawn.x} m · Y: {safeSpawn.y.toFixed(2)} m · Z: {safeSpawn.z}{' '}
                    m
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    {t('e28.studio.gameplay.spawnHint')}
                  </p>
                </div>

                <div className="rounded-lg border border-[#283f56] bg-[#101c28] p-3 space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-300">
                      {t('e28.studio.gameplay.portalsLabel')}
                    </span>
                    <span className="font-bold text-slate-100">2</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-300">
                      {t('e28.studio.gameplay.instancesLabel')}
                    </span>
                    <span className="font-bold text-slate-100 tabular-nums">
                      {telemetry?.instanceCount ?? '—'}
                    </span>
                  </div>
                </div>

                {onWalkTestZone ? (
                  <button
                    type="button"
                    onClick={() => void handleWalkTest()}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#3b6082] hover:bg-[#49759d] py-2.5 px-3 text-xs font-bold text-white cursor-pointer transition-colors"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('e28.actions.walkTestMito')}</span>
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* LOWER FIXED PANEL: LIVE CAPAS (LAYERS) */}
          <div className="shrink-0 pt-3 border-t border-[#23364a] space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-300">
              {t('e28.studio.layersHeading')}
            </div>

            <div className="space-y-1">
              {STUDIO_LAYERS.map((layerKey) => {
                const visible = layers[layerKey];
                return (
                  <button
                    key={layerKey}
                    type="button"
                    data-testid={`world-gen-layer-${layerKey}`}
                    aria-pressed={visible}
                    onClick={() => toggleLayer(layerKey)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-xs font-medium text-slate-200 hover:bg-[#1e3145] cursor-pointer transition-colors"
                  >
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded-full border transition-colors ${
                        visible
                          ? 'border-slate-200 bg-transparent'
                          : 'border-slate-500 bg-transparent opacity-50'
                      }`}
                      aria-hidden="true"
                    >
                      {visible ? (
                        <span className="h-2 w-2 rounded-full bg-slate-100" />
                      ) : null}
                    </span>
                    <span className={visible ? 'text-slate-100' : 'text-slate-400'}>
                      {t(`e28.studio.layers.${layerKey}`)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>

      {/* BOTTOM STATUS BAR */}
      <footer className="shrink-0 flex flex-wrap items-center justify-between gap-3 border-t border-[#23364a] bg-[#101b27] px-4 py-2 text-xs text-slate-300 tabular-nums">
        <div className="inline-flex items-center gap-2 font-medium">
          <span
            className={`h-2.5 w-2.5 rounded-full shrink-0 ${
              isOptimalPerf ? 'bg-[#7ec259]' : 'bg-amber-400'
            }`}
            aria-hidden="true"
          />
          <span className={isOptimalPerf ? 'text-slate-200' : 'text-amber-300'}>
            {isOptimalPerf
              ? t('e28.studio.statusBar.optimalPerf')
              : t('e28.studio.statusBar.highLoad')}
          </span>
        </div>

        <span>
          {telemetry
            ? `${Math.round(telemetry.approxSpanX)} × ${Math.round(telemetry.approxSpanZ)} m`
            : '—'}
        </span>

        <span>
          {telemetry
            ? t('e28.telemetry.drawCalls', { dc: telemetry.drawCalls })
            : t('e28.telemetry.drawCalls', { dc: 0 })}
        </span>

        <span>{t('e28.studio.statusBar.fps', { fps: telemetry?.fps ?? 60 })}</span>

        <button
          type="button"
          onClick={() => setGridVisible((prev) => !prev)}
          className={`cursor-pointer transition-colors ${
            gridVisible
              ? 'text-[#9bd0ff] font-semibold'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {t('e28.studio.statusBar.grid')}
        </button>
      </footer>
    </section>
  );
}
