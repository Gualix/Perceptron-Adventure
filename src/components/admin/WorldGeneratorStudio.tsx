import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Download,
  Mountain,
  Play,
  RotateCcw,
  Save,
  Shuffle,
  Trees,
  Upload,
  Waves,
} from 'lucide-react';
import { WorldMapBlueprintSchema } from '../../../packages/contracts/src/index';
import {
  loadAllPublishedWorldMaps,
  removeWorldMapBlueprint,
  saveWorldMapBlueprint,
} from '../../adapters/worldMapRepository';
import {
  TERRITORY_LOCATION_DOSSIERS,
  type ExtendedWorldZoneId,
} from '../../core/territoryAtlas';
import {
  getDefaultTerritoryBlueprint,
  getEffectiveZoneBlueprint,
  setRuntimeZoneBlueprintOverride,
  WORLD_GENERATOR_PRESETS,
  type WorldBiomeKind,
  type WorldElevationProfile,
  type WorldFenceStyle,
  type WorldMapBlueprint,
  type WorldRiverMode,
  type WorldSizeTier,
  type WorldTopologyKind,
  type WorldTreeDensity,
} from '../../core/worldGenerator';
import { WorldBlueprintViewport3D } from '../world/WorldBlueprintViewport3D';

interface WorldGeneratorStudioProps {
  readonly apiBaseUrl?: string;
  readonly onWalkTestZone?: (zoneId: ExtendedWorldZoneId) => void;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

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

const TREE_DENSITIES: readonly WorldTreeDensity[] = ['sparse', 'balanced', 'lush'];

const FENCE_STYLES: readonly WorldFenceStyle[] = [
  'none',
  'wood_pasture',
  'stone_low_wall',
  'mixed',
];

export function WorldGeneratorStudio({
  apiBaseUrl,
  onWalkTestZone,
  t,
}: WorldGeneratorStudioProps) {
  const editableLocations = useMemo(
    () => TERRITORY_LOCATION_DOSSIERS.filter((d) => !d.handcrafted),
    []
  );

  const [selectedZoneId, setSelectedZoneId] =
    useState<ExtendedWorldZoneId>('plaza_ciencia');
  const [blueprint, setBlueprint] = useState<WorldMapBlueprint>(() =>
    getEffectiveZoneBlueprint('plaza_ciencia')
  );
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    void loadAllPublishedWorldMaps(apiBaseUrl).then(() => {
      setBlueprint(getEffectiveZoneBlueprint(selectedZoneId));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiBaseUrl]);

  const handleSelectTargetZone = (nextZoneId: ExtendedWorldZoneId) => {
    setSelectedZoneId(nextZoneId);
    setBlueprint(getEffectiveZoneBlueprint(nextZoneId));
    setStatusMsg(null);
    setErrorMsg(null);
  };

  const updateBlueprint = (patch: Partial<WorldMapBlueprint>) => {
    setBlueprint((prev) => ({
      ...prev,
      ...patch,
      id: selectedZoneId,
      targetZoneId: selectedZoneId,
    }));
  };

  const handleRandomizeSeed = () => {
    const nextSeed = Math.floor(1000 + Math.random() * 899_999);
    updateBlueprint({ seed: nextSeed });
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
        reason: `Admin World Generator update (${normalized.topology}, ${normalized.sizeTier})`,
      });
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
      setBlueprint(base);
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
        setBlueprint({
          ...parsed.data,
          id: selectedZoneId,
          targetZoneId: selectedZoneId,
        });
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
    await saveWorldMapBlueprint(normalized, { apiBaseUrl });
    onWalkTestZone?.(selectedZoneId);
  };

  return (
    <section
      data-testid="world-generator-studio"
      className="glass-panel glass-panel-solid p-5 sm:p-6 space-y-5"
    >
      {/* Studio Header & Primary Actions */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b glass-divider pb-4">
        <div>
          <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--accent-gold)]">
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('e28.tabLabel')}</span>
          </div>
          <h2 className="mt-1 font-display text-lg sm:text-xl font-bold text-[var(--ink-primary)]">
            {t('e28.studioTitle')}
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-[var(--ink-secondary)]">
            {t('e28.studioSubtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="world-gen-publish-btn"
            disabled={saving}
            onClick={() => void handleSaveAndPublish()}
            className="btn-tactile btn-lime-cta inline-flex min-h-[40px] items-center gap-2 px-4 py-2 text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t('e28.actions.publish')}</span>
          </button>

          {onWalkTestZone ? (
            <button
              type="button"
              data-testid="world-gen-walktest-btn"
              onClick={() => void handleWalkTest()}
              className="btn-tactile pill-option inline-flex min-h-[40px] items-center gap-2 px-3.5 py-2 text-xs font-bold text-[var(--accent-sky)] cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t('e28.actions.walkTestMito')}</span>
            </button>
          ) : null}

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleRestoreDefault()}
            className="btn-tactile pill-option inline-flex min-h-[40px] items-center gap-1.5 px-3 py-2 text-xs font-semibold cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t('e28.actions.resetDefault')}</span>
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="btn-tactile pill-option inline-flex min-h-[40px] items-center gap-1.5 px-3 py-2 text-xs font-semibold cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t('e28.actions.exportJson')}</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="btn-tactile pill-option inline-flex min-h-[40px] items-center gap-1.5 px-3 py-2 text-xs font-semibold cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t('e28.actions.importJson')}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportJsonFile}
            className="hidden"
          />
        </div>
      </div>

      {statusMsg ? (
        <div role="status" className="glass-status-ok px-4 py-2.5 text-xs font-semibold">
          ✓ {statusMsg}
        </div>
      ) : null}
      {errorMsg ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-800"
        >
          {errorMsg}
        </div>
      ) : null}

      {/* Target Atlas Location, Seed & Quick Templates */}
      <div className="glass-subcard p-4 grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
        <label className="md:col-span-4 block space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-sky)]">
            {t('e28.targetZoneLabel')}
          </span>
          <select
            data-testid="world-gen-target-select"
            value={selectedZoneId}
            onChange={(e) =>
              handleSelectTargetZone(e.target.value as ExtendedWorldZoneId)
            }
            className="glass-input w-full min-h-[40px] px-3 py-2 text-xs font-semibold"
          >
            {editableLocations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {t(loc.nameKey)} ({loc.id})
              </option>
            ))}
          </select>
        </label>

        <div className="md:col-span-3 flex items-end gap-2">
          <label className="flex-1 block space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-sky)]">
              {t('e28.seedLabel')}
            </span>
            <input
              type="number"
              min={1}
              max={999999999}
              value={blueprint.seed}
              onChange={(e) =>
                updateBlueprint({
                  seed: Math.max(1, Math.min(999_999_999, Number(e.target.value) || 1)),
                })
              }
              className="glass-input w-full min-h-[40px] px-3 py-2 text-xs font-mono"
            />
          </label>
          <button
            type="button"
            onClick={handleRandomizeSeed}
            title={t('e28.randomizeSeed')}
            className="btn-tactile pill-option min-h-[40px] px-3 py-2 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="md:col-span-5 space-y-1">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--accent-gold)]">
            {t('e28.presetsLabel')}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {WORLD_GENERATOR_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setBlueprint((prev) => preset.apply(prev))}
                className="btn-tactile pill-option min-h-[36px] px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
              >
                {t(preset.labelKey)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live 3D Preview + Parameter Controls Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left/Top: Interactive 3D Viewport */}
        <div className="xl:col-span-7">
          <WorldBlueprintViewport3D blueprint={blueprint} t={t} />
        </div>

        {/* Right: Parametric Controls */}
        <div className="xl:col-span-5 space-y-4 max-h-[620px] overflow-y-auto pr-1">
          {/* 1. Topology, Size & Biome */}
          <div className="glass-subcard p-4 space-y-3">
            <h3 className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--accent-sky)]">
              <Mountain className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('e28.sections.topologyScale')}</span>
            </h3>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-[var(--ink-secondary)]">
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
                      className={`btn-tactile min-h-[36px] px-2.5 py-1.5 text-left text-[11px] font-bold cursor-pointer ${
                        active ? 'pill-option pill-option-active' : 'pill-option'
                      }`}
                    >
                      {t(`e28.topologies.${topo}`)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                  {t('e28.sizeLabel')}
                </span>
                <select
                  value={blueprint.sizeTier}
                  onChange={(e) =>
                    updateBlueprint({ sizeTier: e.target.value as WorldSizeTier })
                  }
                  className="glass-input w-full min-h-[38px] px-2.5 py-1.5 text-xs font-semibold"
                >
                  {SIZE_TIERS.map((s) => (
                    <option key={s} value={s}>
                      {t(`e28.sizes.${s}`)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                  {t('e28.biomeLabel')}
                </span>
                <select
                  value={blueprint.biome}
                  onChange={(e) =>
                    updateBlueprint({ biome: e.target.value as WorldBiomeKind })
                  }
                  className="glass-input w-full min-h-[38px] px-2.5 py-1.5 text-xs font-semibold"
                >
                  {BIOMES.map((b) => (
                    <option key={b} value={b}>
                      {t(`e28.biomes.${b}`)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {/* 2. Elevations, Terraces & Rivers */}
          <div className="glass-subcard p-4 space-y-3">
            <h3 className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--accent-sky)]">
              <Waves className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('e28.sections.elevationWater')}</span>
            </h3>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[var(--ink-secondary)]">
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
                className="glass-input w-full min-h-[38px] px-2.5 py-1.5 text-xs font-semibold"
              >
                {ELEVATION_PROFILES.map((ep) => (
                  <option key={ep} value={ep}>
                    {t(`e28.elevationProfiles.${ep}`)}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="flex justify-between text-xs font-semibold">
                  <span>{t('e28.amplitudeLabel')}</span>
                  <span className="text-[var(--accent-gold)] tabular-nums">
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
                  className="w-full accent-emerald-600"
                />
              </label>

              <label className="block space-y-1">
                <span className="flex justify-between text-xs font-semibold">
                  <span>{t('e28.terracesLabel')}</span>
                  <span className="text-[var(--accent-gold)] tabular-nums">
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
                  className="w-full accent-emerald-600"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[var(--ink-secondary)]">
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
                className="glass-input w-full min-h-[38px] px-2.5 py-1.5 text-xs font-semibold"
              >
                {RIVER_MODES.map((rm) => (
                  <option key={rm} value={rm}>
                    {t(`e28.riverModes.${rm}`)}
                  </option>
                ))}
              </select>
            </label>

            {blueprint.river.mode !== 'none' ? (
              <div className="space-y-2 pt-1">
                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="flex justify-between text-xs font-semibold">
                      <span>{t('e28.riverWidthLabel')}</span>
                      <span className="tabular-nums">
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
                      className="w-full accent-sky-600"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="flex justify-between text-xs font-semibold">
                      <span>{t('e28.bridgesLabel')}</span>
                      <span className="tabular-nums">{blueprint.river.bridges}</span>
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
                      className="w-full accent-sky-600"
                    />
                  </label>
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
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
                    className="h-4 w-4 accent-sky-600"
                  />
                  <span>{t('e28.waterfallLabel')}</span>
                </label>
              </div>
            ) : null}
          </div>

          {/* 3. Procedural Assets: Houses, Workshop, Trees, Fences & Animals */}
          <div className="glass-subcard p-4 space-y-3">
            <h3 className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--accent-sky)]">
              <Trees className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('e28.sections.proceduralAssets')}</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <label className="block space-y-1">
                <span className="flex justify-between text-xs font-semibold">
                  <span>{t('e28.housesLabel')}</span>
                  <span className="text-[var(--accent-gold)] tabular-nums">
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
                  className="w-full accent-emerald-600"
                />
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer pt-2">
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
                  className="h-4 w-4 accent-emerald-600"
                />
                <span>{t('e28.workshopLabel')}</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                  {t('e28.treesLabel')}
                </span>
                <select
                  value={blueprint.assets.treeDensity}
                  onChange={(e) =>
                    updateBlueprint({
                      assets: {
                        ...blueprint.assets,
                        treeDensity: e.target.value as WorldTreeDensity,
                      },
                    })
                  }
                  className="glass-input w-full min-h-[38px] px-2.5 py-1.5 text-xs font-semibold"
                >
                  {TREE_DENSITIES.map((td) => (
                    <option key={td} value={td}>
                      {t(`e28.treeDensities.${td}`)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[var(--ink-secondary)]">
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
                  className="glass-input w-full min-h-[38px] px-2.5 py-1.5 text-xs font-semibold"
                >
                  {FENCE_STYLES.map((fs) => (
                    <option key={fs} value={fs}>
                      {t(`e28.fenceStyles.${fs}`)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {blueprint.assets.fenceStyle !== 'none' ? (
              <label className="block space-y-1">
                <span className="flex justify-between text-xs font-semibold">
                  <span>{t('e28.enclosuresLabel')}</span>
                  <span className="tabular-nums">{blueprint.assets.fenceEnclosures}</span>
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
                  className="w-full accent-amber-600"
                />
              </label>
            ) : null}

            <div className="grid grid-cols-3 gap-2.5 pt-1">
              <label className="block space-y-1">
                <span className="flex justify-between text-[11px] font-semibold">
                  <span>{t('e28.cowsLabel')}</span>
                  <span className="tabular-nums">{blueprint.assets.animals.cows}</span>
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
                  className="w-full accent-emerald-600"
                />
              </label>

              <label className="block space-y-1">
                <span className="flex justify-between text-[11px] font-semibold">
                  <span>{t('e28.sheepLabel')}</span>
                  <span className="tabular-nums">{blueprint.assets.animals.sheep}</span>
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
                  className="w-full accent-emerald-600"
                />
              </label>

              <label className="block space-y-1">
                <span className="flex justify-between text-[11px] font-semibold">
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
                  className="w-full accent-emerald-600"
                />
              </label>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
