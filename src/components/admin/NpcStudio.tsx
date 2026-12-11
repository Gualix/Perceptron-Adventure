import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Dices,
  Download,
  Play,
  Plus,
  RotateCcw,
  Save,
  Search,
  Shirt,
  Smile,
  Sparkles,
  Trash2,
  Upload,
  UserRound,
  Users,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  AdminNpcRecord,
  CustomNpcDefinition,
  CustomNpcStoryChapter,
} from '../../../packages/contracts/src/index';
import { ALDEA_BRISA_NARRATIVE_CATALOG } from '../../content/narrativeCatalog';
import {
  canonicalNpcToCustomDefinition,
  createBlankCustomNpc,
  NPC_CLOTH_SWATCHES,
  NPC_EARRING_STYLES,
  NPC_EYEWEAR_STYLES,
  NPC_HAIR_STYLES,
  NPC_HAIR_SWATCHES,
  NPC_OUTFIT_STYLES,
  NPC_PERSONALITIES,
  NPC_PRESET_TRAITS,
  NPC_PROP_KINDS,
  NPC_SKIN_SWATCHES,
  NPC_STORY_CHAPTERS,
  randomizeCustomNpcAppearance,
  sanitizeNpcIdSlug,
} from '../../core/npcStudio';
import { ALL_WORLD_ZONE_IDS, type ExtendedWorldZoneId } from '../../core/territoryAtlas';
import { getZoneManifest, type WorldZoneId } from '../../core/worldManifest';
import {
  deleteCustomNpc,
  exportCustomNpcsJson,
  importCustomNpcsJson,
  loadAllCustomNpcs,
  saveCustomNpc,
} from '../../adapters/npcRepository';
import { RedRaizEmblem } from '../ui/TactileFrame';
import {
  NpcStudioViewport3D,
  type NpcStudioCameraAngle,
} from '../world/NpcStudioViewport3D';
import {
  NpcEyewearThumbnail,
  NpcHairThumbnail,
  NpcOutfitThumbnail,
  NpcPropThumbnail,
} from './NpcOptionThumbnails';
import creatorSkyUrl from '../../assets/images/backdrop_creator_turbines_hd.jpg';

export interface NpcStudioProps {
  readonly apiBaseUrl?: string | null;
  readonly reducedMotion?: boolean;
  readonly onWalkTestZone?: (zoneId: ExtendedWorldZoneId) => void;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

type StudioCategoryId = 'library' | 'identity' | 'faceHair' | 'outfit' | 'story';

interface StudioListEntry {
  readonly id: string;
  readonly definition: CustomNpcDefinition;
  readonly isCanonical: boolean;
  readonly persisted: boolean;
  readonly revision: number;
}

const CAMERA_ANGLES: readonly NpcStudioCameraAngle[] = [
  'front',
  'threeQuarter',
  'back',
] as const;
const ZOOM_STEPS: readonly number[] = [0.85, 1.0, 1.25, 1.5] as const;

function ColorSwatchRow({
  label,
  value,
  swatches,
  onChange,
}: {
  readonly label: string;
  readonly value: string;
  readonly swatches: readonly string[];
  readonly onChange: (hex: string) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-300">
          {label}
        </span>
        <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] font-mono text-sky-300">
          <span>{value}</span>
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent"
          />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {swatches.map((hex) => {
          const active = value.toLowerCase() === hex.toLowerCase();
          return (
            <button
              key={hex}
              type="button"
              aria-label={`${label} ${hex}`}
              aria-pressed={active}
              onClick={() => onChange(hex)}
              className={`h-8 w-8 rounded-full cursor-pointer transition-transform hover:scale-110 ${
                active
                  ? 'ring-2 ring-[#f0cf65] ring-offset-2 ring-offset-[#122646] scale-105'
                  : 'ring-1 ring-white/30'
              }`}
              style={{ backgroundColor: hex }}
            />
          );
        })}
      </div>
    </div>
  );
}

export function NpcStudio({
  apiBaseUrl,
  reducedMotion = false,
  onWalkTestZone,
  t,
}: NpcStudioProps) {
  const [savedRecords, setSavedRecords] = useState<readonly AdminNpcRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>(
    ALDEA_BRISA_NARRATIVE_CATALOG.npcs[0]?.id ?? 'npc_alma'
  );
  const [draft, setDraft] = useState<CustomNpcDefinition>(() => {
    const first = ALDEA_BRISA_NARRATIVE_CATALOG.npcs[0]!;
    return canonicalNpcToCustomDefinition(
      first,
      t(first.nameKey),
      t(first.roleKey),
      '¡Hola, {{playerName}}!'
    );
  });
  const [activeCategory, setActiveCategory] = useState<StudioCategoryId>('faceHair');
  const [angle, setAngle] = useState<NpcStudioCameraAngle>('front');
  const [zoomIndex, setZoomIndex] = useState<number>(1);
  const [viewResetNonce, setViewResetNonce] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [newTraitInput, setNewTraitInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const canonicalIds = useMemo(
    () => new Set(ALDEA_BRISA_NARRATIVE_CATALOG.npcs.map((n) => n.id)),
    []
  );

  const allZoneIds = ALL_WORLD_ZONE_IDS;

  useEffect(() => {
    let active = true;
    void loadAllCustomNpcs(apiBaseUrl).then((records) => {
      if (!active) return;
      setSavedRecords(records);
      const match = records.find((r) => r.npcId === selectedId);
      if (match) {
        setDraft(match.definition);
      }
    });
    return () => {
      active = false;
    };
  }, [apiBaseUrl, selectedId]);

  const entries = useMemo<readonly StudioListEntry[]>(() => {
    const savedById = new Map(savedRecords.map((r) => [r.npcId, r]));
    const list: StudioListEntry[] = [];

    for (const canonical of ALDEA_BRISA_NARRATIVE_CATALOG.npcs) {
      const override = savedById.get(canonical.id);
      const def = override
        ? override.definition
        : canonicalNpcToCustomDefinition(
            canonical,
            t(canonical.nameKey),
            t(canonical.roleKey),
            '¡Hola, {{playerName}}!'
          );
      list.push({
        id: canonical.id,
        definition: def,
        isCanonical: true,
        persisted: Boolean(override),
        revision: override?.revision ?? 1,
      });
    }

    for (const rec of savedRecords) {
      if (canonicalIds.has(rec.npcId)) continue;
      list.push({
        id: rec.npcId,
        definition: rec.definition,
        isCanonical: false,
        persisted: true,
        revision: rec.revision,
      });
    }

    return list;
  }, [canonicalIds, savedRecords, t]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (entry) =>
        entry.definition.name.toLowerCase().includes(q) ||
        entry.definition.role.toLowerCase().includes(q) ||
        entry.definition.zoneId.toLowerCase().includes(q) ||
        entry.id.toLowerCase().includes(q)
    );
  }, [entries, searchQuery]);

  const handleSelectEntry = (entry: StudioListEntry) => {
    setSelectedId(entry.id);
    setDraft(entry.definition);
    setStatusMessage(null);
    setErrorMessage(null);
  };

  const handleCreateNew = () => {
    const fresh = createBlankCustomNpc(Date.now(), 'aldea_brisa_plaza');
    setSelectedId(fresh.id);
    setDraft(fresh);
    setActiveCategory('faceHair');
    setStatusMessage(null);
    setErrorMessage(null);
  };

  const handleDuplicate = () => {
    const suffix = Math.floor(1000 + Math.random() * 8999);
    const copyId = `${sanitizeNpcIdSlug(draft.name).slice(0, 40)}_${suffix}`;
    const copy: CustomNpcDefinition = {
      ...draft,
      id: copyId,
      name: `${draft.name} II`,
      isCanonicalOverride: false,
      position: [
        Math.max(-35, Math.min(35, Number((draft.position[0] + 1.4).toFixed(2)))),
        draft.position[1],
      ],
    };
    setSelectedId(copy.id);
    setDraft(copy);
    setStatusMessage(null);
    setErrorMessage(null);
  };

  const handleRandomize = () => {
    setDraft((prev) => randomizeCustomNpcAppearance(prev, Date.now()));
  };

  const handleSave = async () => {
    setIsSaving(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const normalizedId = canonicalIds.has(draft.id)
        ? draft.id
        : sanitizeNpcIdSlug(draft.id || draft.name);
      const toSave: CustomNpcDefinition = {
        ...draft,
        id: normalizedId,
        isCanonicalOverride: canonicalIds.has(normalizedId),
      };
      const result = await saveCustomNpc(toSave, {
        apiBaseUrl,
        reason: `Admin NPC studio update: ${toSave.name}`,
      });
      const updated = await loadAllCustomNpcs(apiBaseUrl);
      setSavedRecords(updated);
      setSelectedId(result.record.npcId);
      setDraft(result.record.definition);
      setStatusMessage(
        result.persistedToServer
          ? `${t('e29.savedServerBadge')} (rev ${result.record.revision})`
          : `${t('e29.savedLocalBadge')} (rev ${result.record.revision})`
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteOrRestore = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    const isCanon = canonicalIds.has(draft.id);
    await deleteCustomNpc(draft.id, { apiBaseUrl });
    const updated = await loadAllCustomNpcs(apiBaseUrl);
    setSavedRecords(updated);

    if (isCanon) {
      const base = ALDEA_BRISA_NARRATIVE_CATALOG.npcs.find((n) => n.id === draft.id)!;
      setDraft(
        canonicalNpcToCustomDefinition(
          base,
          t(base.nameKey),
          t(base.roleKey),
          '¡Hola, {{playerName}}!'
        )
      );
      setStatusMessage(t('e29.restoredNotice'));
    } else {
      const fallback = ALDEA_BRISA_NARRATIVE_CATALOG.npcs[0]!;
      setSelectedId(fallback.id);
      setDraft(
        canonicalNpcToCustomDefinition(
          fallback,
          t(fallback.nameKey),
          t(fallback.roleKey),
          '¡Hola, {{playerName}}!'
        )
      );
      setStatusMessage(t('e29.deletedNotice'));
    }
  };

  const handleExportJson = () => {
    const json = exportCustomNpcsJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `perceptron-npcs-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = await importCustomNpcsJson(text, apiBaseUrl);
    if (res.error) {
      setErrorMessage(t('e29.importError'));
    } else {
      const updated = await loadAllCustomNpcs(apiBaseUrl);
      setSavedRecords(updated);
      setStatusMessage(t('e29.importedNotice', { count: res.importedCount }));
    }
    event.target.value = '';
  };

  const toggleTrait = (trait: string) => {
    setDraft((prev) => {
      const exists = prev.traits.includes(trait);
      if (exists) {
        return { ...prev, traits: prev.traits.filter((tr) => tr !== trait) };
      }
      if (prev.traits.length >= 6) return prev;
      return { ...prev, traits: [...prev.traits, trait] };
    });
  };

  const addCustomTrait = () => {
    const cleaned = newTraitInput.trim().slice(0, 32);
    if (!cleaned || draft.traits.includes(cleaned) || draft.traits.length >= 6) return;
    setDraft((prev) => ({ ...prev, traits: [...prev.traits, cleaned] }));
    setNewTraitInput('');
  };

  const updateChoice = (
    idx: number,
    patch: Partial<{ label: string; reply: string; setFlag?: string }>
  ) => {
    setDraft((prev) => {
      const nextChoices = prev.dialogue.choices.map((c, i) =>
        i === idx ? { ...c, ...patch } : c
      );
      return {
        ...prev,
        dialogue: { ...prev.dialogue, choices: nextChoices },
      };
    });
  };

  const addDialogueChoice = () => {
    if (draft.dialogue.choices.length >= 3) return;
    setDraft((prev) => ({
      ...prev,
      dialogue: {
        ...prev.dialogue,
        choices: [
          ...prev.dialogue.choices,
          {
            id: `choice_${prev.dialogue.choices.length + 1}`,
            label: '¿Qué sabes de esta zona?',
            reply: 'Cada rincón guarda pistas sobre la Tormenta de Ruido.',
          },
        ],
      },
    }));
  };

  const removeDialogueChoice = (idx: number) => {
    setDraft((prev) => ({
      ...prev,
      dialogue: {
        ...prev.dialogue,
        choices: prev.dialogue.choices.filter((_, i) => i !== idx),
      },
    }));
  };

  const isSelectedCanonical = canonicalIds.has(draft.id);
  const selectedSavedRecord = savedRecords.find((r) => r.npcId === draft.id);

  const getZoneLabel = (zoneId: string): string => {
    try {
      const manifest = getZoneManifest(zoneId as WorldZoneId);
      return `${t(manifest.nameKey)} (${zoneId})`;
    } catch {
      return zoneId;
    }
  };

  const sidebarItems: readonly {
    readonly id: StudioCategoryId;
    readonly label: string;
    readonly icon: React.ReactNode;
  }[] = [
    {
      id: 'library',
      label: `${t('e29.tabs.library')} (${entries.length})`,
      icon: <Users className="h-4 w-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'identity',
      label: t('e29.tabs.identity'),
      icon: <UserRound className="h-4 w-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'faceHair',
      label: t('e29.tabs.faceHair'),
      icon: <Smile className="h-4 w-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'outfit',
      label: t('e29.tabs.outfit'),
      icon: <Shirt className="h-4 w-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'story',
      label: t('e29.tabs.story'),
      icon: <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />,
    },
  ];

  return (
    <div
      data-testid="npc-studio-root"
      className="relative flex min-h-[calc(100dvh-76px)] w-full flex-col overflow-hidden"
    >
      {/* 2K Archipelago Sky Backdrop matching Character Creator */}
      <img
        src={creatorSkyUrl}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center select-none"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#081934]/45 via-transparent to-[#081934]/55"
      />

      {/* Top Studio Header Bar (creator-topbar-shell) */}
      <header className="creator-topbar-shell relative z-20 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-3 min-w-0">
          <RedRaizEmblem size={40} className="shrink-0" />
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-xl font-bold text-white leading-tight truncate">
              {t('e29.title')}
            </h2>
            <p className="hidden md:block text-xs text-slate-300/90 truncate">
              {t('e29.subtitle')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="npc-studio-new-btn"
            onClick={handleCreateNew}
            className="creator-header-btn inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap sm:text-sm"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t('e29.newNpcBtn')}</span>
          </button>

          <button
            type="button"
            onClick={handleDuplicate}
            className="creator-header-btn inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap sm:text-sm"
          >
            <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{t('e29.duplicateBtn')}</span>
          </button>

          <button
            type="button"
            data-testid="npc-studio-randomize-btn"
            onClick={handleRandomize}
            className="creator-header-btn inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap sm:text-sm"
          >
            <Dices className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{t('e29.randomizeBtn')}</span>
          </button>

          {onWalkTestZone ? (
            <button
              type="button"
              data-testid="npc-studio-walktest-btn"
              onClick={() => {
                void handleSave().then(() => {
                  onWalkTestZone(draft.zoneId as ExtendedWorldZoneId);
                });
              }}
              className="creator-header-btn inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-sky-200 whitespace-nowrap sm:text-sm"
            >
              <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t('e29.walkTestBtn')}</span>
            </button>
          ) : null}

          <button
            type="button"
            data-testid="npc-studio-save-btn"
            disabled={isSaving}
            onClick={() => void handleSave()}
            className="creator-save-cta inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold tracking-wide whitespace-nowrap sm:px-5 sm:text-sm"
          >
            <Save className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{isSaving ? t('e29.savingBtn') : t('e29.saveBtn')}</span>
          </button>
        </div>
      </header>

      {/* Main 3-Column Studio Body (identical rhythm to CharacterCreatorScreen) */}
      <div className="relative z-10 mx-auto grid w-full max-w-[1600px] flex-1 grid-cols-1 gap-4 p-3 sm:p-5 lg:grid-cols-[202px_minmax(0,1fr)_452px] xl:grid-cols-[212px_minmax(0,1fr)_472px]">
        {/* Left Navigation Sidebar Rail */}
        <aside className="flex flex-col gap-3">
          <nav
            aria-label={t('e29.title')}
            className="creator-rail-shell flex gap-2 overflow-x-auto rounded-2xl p-2 lg:flex-col lg:overflow-visible lg:p-2.5"
          >
            {sidebarItems.map((item) => {
              const isActive = activeCategory === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`npc-editor-tab-${item.id}`}
                  aria-pressed={isActive}
                  onClick={() => setActiveCategory(item.id)}
                  className={`flex min-h-[46px] shrink-0 cursor-pointer items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold whitespace-nowrap lg:w-full sm:text-sm ${
                    isActive ? 'creator-rail-btn-active' : 'creator-rail-btn'
                  }`}
                >
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Quick JSON Backup + Delete/Restore on Left Rail */}
          <div className="creator-rail-shell hidden lg:flex flex-col gap-2 rounded-2xl p-2.5">
            <button
              type="button"
              onClick={handleExportJson}
              className="creator-rail-btn flex min-h-[38px] w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t('e29.exportJsonBtn')}</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="creator-rail-btn flex min-h-[38px] w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold"
            >
              <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t('e29.importJsonBtn')}</span>
            </button>
            {!isSelectedCanonical || selectedSavedRecord ? (
              <button
                type="button"
                data-testid="npc-studio-delete-btn"
                onClick={() => void handleDeleteOrRestore()}
                className="creator-rail-btn flex min-h-[38px] w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold text-rose-300"
              >
                {isSelectedCanonical ? (
                  <>
                    <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{t('e29.restoreCanonicalBtn')}</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{t('e29.deleteBtn')}</span>
                  </>
                )}
              </button>
            ) : null}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => void handleImportFile(e)}
          />
        </aside>

        {/* Center Frameless 3D Floating Island Stage */}
        <section
          aria-label={draft.name}
          className="relative flex min-h-[420px] flex-col items-center justify-between overflow-hidden rounded-[24px] sm:min-h-[500px] lg:min-h-[calc(100dvh-165px)]"
        >
          <div className="absolute inset-0">
            <NpcStudioViewport3D
              frameless
              npc={draft}
              angle={angle}
              zoom={ZOOM_STEPS[zoomIndex]}
              viewResetNonce={viewResetNonce}
              reducedMotion={reducedMotion}
              ariaLabel={draft.name}
            />
          </div>

          {/* Floating Status / Error Toast */}
          <div className="pointer-events-none relative z-10 flex w-full items-start justify-between p-3">
            {/* Left Floating Zoom & Reset Controls */}
            <div className="pointer-events-auto flex flex-col gap-2">
              <button
                type="button"
                aria-label={t('creatorStudio.zoomInAria')}
                onClick={() =>
                  setZoomIndex((i) => Math.min(ZOOM_STEPS.length - 1, i + 1))
                }
                className="creator-header-btn flex h-10 w-10 cursor-pointer items-center justify-center rounded-full"
              >
                <ZoomIn className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={t('creatorStudio.zoomOutAria')}
                onClick={() => setZoomIndex((i) => Math.max(0, i - 1))}
                className="creator-header-btn flex h-10 w-10 cursor-pointer items-center justify-center rounded-full"
              >
                <ZoomOut className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={t('creatorStudio.resetRotationAria')}
                onClick={() => {
                  setAngle('front');
                  setZoomIndex(1);
                  setViewResetNonce((n) => n + 1);
                }}
                className="creator-header-btn flex h-10 w-10 cursor-pointer items-center justify-center rounded-full"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Center/Right Live Status Pill */}
            <div className="pointer-events-auto flex flex-col items-end gap-1.5">
              {statusMessage ? (
                <span
                  role="status"
                  data-testid="npc-studio-status"
                  className="rounded-full border border-emerald-400/50 bg-[#0d2824]/90 px-3.5 py-1.5 text-xs font-bold text-emerald-300 shadow-lg"
                >
                  {statusMessage}
                </span>
              ) : null}
              {errorMessage ? (
                <span
                  role="alert"
                  className="rounded-full border border-rose-400/50 bg-[#2b1018]/90 px-3.5 py-1.5 text-xs font-bold text-rose-300 shadow-lg"
                >
                  {errorMessage}
                </span>
              ) : null}
            </div>
          </div>

          {/* Bottom Floating Camera Angle Pills & Hint */}
          <div className="relative z-10 flex flex-col items-center gap-2 pb-3 px-3">
            <div className="creator-rail-shell inline-flex flex-wrap items-center gap-1.5 rounded-full px-2 py-1.5">
              {CAMERA_ANGLES.map((camAngle) => {
                const active = angle === camAngle;
                return (
                  <button
                    key={camAngle}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setAngle(camAngle)}
                    className={`min-h-[34px] cursor-pointer rounded-full px-3.5 py-1 text-xs font-bold transition-colors ${
                      active
                        ? 'bg-white text-[#0d213d] shadow'
                        : 'text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    {t(`e29.camera.${camAngle}`)}
                  </button>
                );
              })}
              <span aria-hidden="true" className="h-4 w-px bg-white/20 mx-1" />
              <span className="px-2 text-[11px] font-semibold text-sky-200">
                {draft.name} · {draft.zoneId}
              </span>
            </div>
            <p className="text-[11px] font-medium text-white/85 drop-shadow-[0_1px_4px_rgba(4,12,28,0.85)]">
              {t('creatorStudio.dragAndZoomHint')}
            </p>
          </div>
        </section>

        {/* Right Frosted Glass Panel (creator-panel-shell) */}
        <aside className="creator-panel-shell flex flex-col overflow-hidden rounded-[24px] lg:max-h-[calc(100dvh-165px)]">
          {/* Pinned Top Name & Active NPC Selector */}
          <div className="border-b border-white/12 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="npc-name-header-input"
                className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#f0cf65]"
              >
                {t('e29.fields.name')}
              </label>
              <span className="text-[11px] font-mono text-slate-300/80">
                {draft.name.length} / 60
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="npc-name-header-input"
                type="text"
                maxLength={60}
                data-testid="npc-input-name"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="flex-1 rounded-xl border border-white/20 bg-[#0a1b34]/85 px-3.5 py-2 text-sm font-bold text-white focus:border-[#f0cf65] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCreateNew}
                className="creator-header-btn inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#f0cf65]" aria-hidden="true" />
                <span>{t('e29.newNpcBtn')}</span>
              </button>
            </div>
          </div>

          {/* Scrollable Category Content */}
          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {/* CATEGORY 1: LIBRARY */}
            {activeCategory === 'library' ? (
              <div className="space-y-3">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t('e29.searchPlaceholder')}
                    className="w-full rounded-xl border border-white/20 bg-[#0a1b34]/80 pl-9 pr-3 py-2 text-xs text-white"
                  />
                </div>

                <div className="space-y-2">
                  {filteredEntries.map((entry) => {
                    const active = entry.id === selectedId;
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        data-testid={`npc-list-item-${entry.id}`}
                        onClick={() => handleSelectEntry(entry)}
                        className={`w-full rounded-xl p-3 text-left transition-colors cursor-pointer border ${
                          active
                            ? 'border-[#f0cf65] bg-[#1e4376]/75'
                            : 'border-white/15 bg-[#0c1f3a]/70 hover:bg-[#132c52]/80'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-white truncate">
                            {entry.definition.name}
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              entry.isCanonical
                                ? 'bg-amber-400/20 text-amber-200'
                                : 'bg-sky-400/20 text-sky-200'
                            }`}
                          >
                            {entry.isCanonical
                              ? t('e29.canonicalBadge')
                              : t('e29.customBadge')}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-300 truncate">
                          {entry.definition.role}
                        </p>
                        <p className="mt-1 text-[11px] font-medium text-sky-300 truncate">
                          {entry.definition.zoneId} ·{' '}
                          {t(`e29.chapters.${entry.definition.storyChapter}`)}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {/* CATEGORY 2: IDENTITY & PERSONALITY */}
            {activeCategory === 'identity' ? (
              <div className="space-y-4">
                <label className="space-y-1.5 block">
                  <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-300">
                    {t('e29.fields.role')}
                  </span>
                  <input
                    type="text"
                    maxLength={80}
                    data-testid="npc-input-role"
                    value={draft.role}
                    onChange={(e) => setDraft({ ...draft, role: e.target.value })}
                    className="w-full rounded-xl border border-white/20 bg-[#0a1b34]/80 px-3 py-2 text-sm text-white"
                  />
                </label>

                <div className="space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-300 block">
                    {t('e29.fields.personality')}
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {NPC_PERSONALITIES.map((pId) => {
                      const active = draft.personality === pId;
                      return (
                        <button
                          key={pId}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setDraft({ ...draft, personality: pId })}
                          className={`min-h-[44px] rounded-xl px-3 py-2 text-xs font-bold inline-flex items-center gap-2 cursor-pointer ${
                            active ? 'creator-chip-active' : 'creator-chip-idle'
                          }`}
                        >
                          <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">
                            {t(`e29.personalities.${pId}`)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-300 block">
                    {t('e29.fields.traits')}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {NPC_PRESET_TRAITS.map((trait) => {
                      const selected = draft.traits.includes(trait);
                      return (
                        <button
                          key={trait}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => toggleTrait(trait)}
                          className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer ${
                            selected ? 'creator-chip-active' : 'creator-chip-idle'
                          }`}
                        >
                          #{trait}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={32}
                      value={newTraitInput}
                      onChange={(e) => setNewTraitInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addCustomTrait();
                        }
                      }}
                      placeholder={t('e29.fields.addTraitPlaceholder')}
                      className="flex-1 rounded-xl border border-white/20 bg-[#0a1b34]/80 px-3 py-1.5 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={addCustomTrait}
                      className="creator-header-btn rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>

                <label className="space-y-1.5 block">
                  <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-300">
                    {t('e29.fields.bio')}
                  </span>
                  <textarea
                    rows={3}
                    maxLength={400}
                    value={draft.bio}
                    onChange={(e) => setDraft({ ...draft, bio: e.target.value })}
                    className="w-full rounded-xl border border-white/20 bg-[#0a1b34]/80 px-3 py-2 text-xs sm:text-sm text-white"
                  />
                </label>
              </div>
            ) : null}

            {/* CATEGORY 3: FACE & HAIR (Visual Thumbnail Cards + Swatches) */}
            {activeCategory === 'faceHair' ? (
              <div className="space-y-5">
                {/* Hairstyles Thumbnail Grid */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-300">
                      {t('e29.fields.hairStyle')}
                    </span>
                    <span className="text-xs font-semibold text-sky-200">
                      {t(`e29.hairStyles.${draft.palette.hairStyle}`)}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    {NPC_HAIR_STYLES.map((style) => {
                      const active = draft.palette.hairStyle === style;
                      return (
                        <button
                          key={style}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            setDraft({
                              ...draft,
                              palette: { ...draft.palette, hairStyle: style },
                            })
                          }
                          className={`relative flex flex-col items-center justify-center gap-1 rounded-2xl p-2.5 cursor-pointer ${
                            active ? 'creator-thumb-card-active' : 'creator-thumb-card'
                          }`}
                        >
                          {active ? (
                            <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#7fd62b] text-[#0c2108] shadow">
                              <Check
                                className="h-3.5 w-3.5 stroke-[3]"
                                aria-hidden="true"
                              />
                            </span>
                          ) : null}
                          <NpcHairThumbnail hairStyle={style} palette={draft.palette} />
                          <span className="text-[10.5px] font-bold text-[#14253e] leading-tight text-center">
                            {t(`e29.hairStyles.${style}`)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <ColorSwatchRow
                  label={t('e29.fields.hairHex')}
                  value={draft.palette.hairHex}
                  swatches={NPC_HAIR_SWATCHES}
                  onChange={(hairHex) =>
                    setDraft({ ...draft, palette: { ...draft.palette, hairHex } })
                  }
                />

                <ColorSwatchRow
                  label={t('e29.fields.skinHex')}
                  value={draft.palette.skinHex}
                  swatches={NPC_SKIN_SWATCHES}
                  onChange={(skinHex) =>
                    setDraft({ ...draft, palette: { ...draft.palette, skinHex } })
                  }
                />

                {/* Eyewear Thumbnail Grid */}
                <div className="space-y-2 pt-2 border-t border-white/10">
                  <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-300 block">
                    {t('e29.fields.eyewear')}
                  </span>
                  <div className="grid grid-cols-3 gap-2.5">
                    {NPC_EYEWEAR_STYLES.map((style) => {
                      const active = draft.palette.eyewear === style;
                      return (
                        <button
                          key={style}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            setDraft({
                              ...draft,
                              palette: { ...draft.palette, eyewear: style },
                            })
                          }
                          className={`relative flex flex-col items-center justify-center gap-1 rounded-2xl p-2 cursor-pointer ${
                            active ? 'creator-thumb-card-active' : 'creator-thumb-card'
                          }`}
                        >
                          {active ? (
                            <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#7fd62b] text-[#0c2108] shadow">
                              <Check
                                className="h-3.5 w-3.5 stroke-[3]"
                                aria-hidden="true"
                              />
                            </span>
                          ) : null}
                          <NpcEyewearThumbnail eyewear={style} palette={draft.palette} />
                          <span className="text-[10.5px] font-bold text-[#14253e] leading-tight text-center">
                            {t(`e29.eyewearStyles.${style}`)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Earrings Chips */}
                <div className="space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-300 block">
                    {t('e29.fields.earrings')}
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {NPC_EARRING_STYLES.map((style) => {
                      const active = draft.palette.earrings === style;
                      return (
                        <button
                          key={style}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            setDraft({
                              ...draft,
                              palette: { ...draft.palette, earrings: style },
                            })
                          }
                          className={`min-h-[38px] rounded-xl px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                            active ? 'creator-chip-active' : 'creator-chip-idle'
                          }`}
                        >
                          {t(`e29.earringStyles.${style}`)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : null}

            {/* CATEGORY 4: OUTFIT, PROPS, PROPORTIONS & CLOTHING COLORS */}
            {activeCategory === 'outfit' ? (
              <div className="space-y-5">
                {/* Outfits Thumbnail Grid */}
                <div className="space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-300 block">
                    {t('e29.fields.outfitStyle')}
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {NPC_OUTFIT_STYLES.map((style) => {
                      const active = draft.palette.outfitStyle === style;
                      return (
                        <button
                          key={style}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            setDraft({
                              ...draft,
                              palette: { ...draft.palette, outfitStyle: style },
                            })
                          }
                          className={`relative flex flex-col items-center justify-center gap-1 rounded-2xl p-2.5 cursor-pointer ${
                            active ? 'creator-thumb-card-active' : 'creator-thumb-card'
                          }`}
                        >
                          {active ? (
                            <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#7fd62b] text-[#0c2108] shadow">
                              <Check
                                className="h-3.5 w-3.5 stroke-[3]"
                                aria-hidden="true"
                              />
                            </span>
                          ) : null}
                          <NpcOutfitThumbnail
                            outfitStyle={style}
                            palette={draft.palette}
                          />
                          <span className="text-[11px] font-bold text-[#14253e] text-center">
                            {t(`e29.outfitStyles.${style}`)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Props Thumbnail Grid */}
                <div className="space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-300 block">
                    {t('e29.fields.propKind')}
                  </span>
                  <div className="grid grid-cols-3 gap-2.5">
                    {NPC_PROP_KINDS.map((prop) => {
                      const active = draft.palette.propKind === prop;
                      return (
                        <button
                          key={prop}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            setDraft({
                              ...draft,
                              palette: { ...draft.palette, propKind: prop },
                            })
                          }
                          className={`relative flex flex-col items-center justify-center gap-1 rounded-2xl p-2 cursor-pointer ${
                            active ? 'creator-thumb-card-active' : 'creator-thumb-card'
                          }`}
                        >
                          {active ? (
                            <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#7fd62b] text-[#0c2108] shadow">
                              <Check
                                className="h-3.5 w-3.5 stroke-[3]"
                                aria-hidden="true"
                              />
                            </span>
                          ) : null}
                          <NpcPropThumbnail propKind={prop} palette={draft.palette} />
                          <span className="text-[10.5px] font-bold text-[#14253e] text-center leading-tight">
                            {t(`e29.propKinds.${prop}`)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Proportions */}
                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/10">
                  <label className="space-y-1 block">
                    <div className="flex justify-between text-xs font-semibold text-slate-200">
                      <span>{t('e29.fields.heightScale')}</span>
                      <span className="tabular-nums text-sky-300">
                        {Math.round(draft.palette.bodyScale.height * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.82}
                      max={1.18}
                      step={0.01}
                      value={draft.palette.bodyScale.height}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          palette: {
                            ...draft.palette,
                            bodyScale: {
                              ...draft.palette.bodyScale,
                              height: Number(e.target.value),
                            },
                          },
                        })
                      }
                      className="settings-range w-full"
                    />
                  </label>

                  <label className="space-y-1 block">
                    <div className="flex justify-between text-xs font-semibold text-slate-200">
                      <span>{t('e29.fields.widthScale')}</span>
                      <span className="tabular-nums text-sky-300">
                        {Math.round(draft.palette.bodyScale.width * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.85}
                      max={1.16}
                      step={0.01}
                      value={draft.palette.bodyScale.width}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          palette: {
                            ...draft.palette,
                            bodyScale: {
                              ...draft.palette.bodyScale,
                              width: Number(e.target.value),
                            },
                          },
                        })
                      }
                      className="settings-range w-full"
                    />
                  </label>
                </div>

                {/* Clothing Color Swatches */}
                <div className="space-y-4 pt-2 border-t border-white/10">
                  <ColorSwatchRow
                    label={t('e29.fields.tunicHex')}
                    value={draft.palette.tunicHex}
                    swatches={NPC_CLOTH_SWATCHES}
                    onChange={(tunicHex) =>
                      setDraft({ ...draft, palette: { ...draft.palette, tunicHex } })
                    }
                  />
                  <ColorSwatchRow
                    label={t('e29.fields.accentHex')}
                    value={draft.palette.accentHex}
                    swatches={NPC_CLOTH_SWATCHES}
                    onChange={(accentHex) =>
                      setDraft({ ...draft, palette: { ...draft.palette, accentHex } })
                    }
                  />
                  <ColorSwatchRow
                    label={t('e29.fields.trimHex')}
                    value={draft.palette.trimHex}
                    swatches={NPC_CLOTH_SWATCHES}
                    onChange={(trimHex) =>
                      setDraft({ ...draft, palette: { ...draft.palette, trimHex } })
                    }
                  />
                  <ColorSwatchRow
                    label={t('e29.fields.bootHex')}
                    value={draft.palette.bootHex}
                    swatches={NPC_HAIR_SWATCHES}
                    onChange={(bootHex) =>
                      setDraft({ ...draft, palette: { ...draft.palette, bootHex } })
                    }
                  />
                </div>
              </div>
            ) : null}

            {/* CATEGORY 5: STORY ASSIGNMENT & DIALOGUES */}
            {activeCategory === 'story' ? (
              <div className="space-y-4">
                <label className="space-y-1.5 block">
                  <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-300">
                    {t('e29.fields.zoneId')}
                  </span>
                  <select
                    data-testid="npc-select-zone"
                    value={draft.zoneId}
                    onChange={(e) => setDraft({ ...draft, zoneId: e.target.value })}
                    className="w-full rounded-xl border border-white/20 bg-[#0a1b34]/90 px-3 py-2 text-xs text-white"
                  >
                    {allZoneIds.map((zId) => (
                      <option key={zId} value={zId}>
                        {getZoneLabel(zId)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1.5 block">
                  <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-300">
                    {t('e29.fields.storyChapter')}
                  </span>
                  <select
                    data-testid="npc-select-chapter"
                    value={draft.storyChapter}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        storyChapter: e.target.value as CustomNpcStoryChapter,
                      })
                    }
                    className="w-full rounded-xl border border-white/20 bg-[#0a1b34]/90 px-3 py-2 text-xs text-white"
                  >
                    {NPC_STORY_CHAPTERS.map((ch) => (
                      <option key={ch} value={ch}>
                        {t(`e29.chapters.${ch}`)}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="grid grid-cols-3 gap-2">
                  <label className="space-y-1 block">
                    <span className="text-[10.5px] font-bold text-slate-300">
                      {t('e29.fields.posX')}
                    </span>
                    <input
                      type="number"
                      step={0.25}
                      min={-40}
                      max={40}
                      value={draft.position[0]}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          position: [Number(e.target.value) || 0, draft.position[1]],
                        })
                      }
                      className="w-full rounded-xl border border-white/20 bg-[#0a1b34]/85 px-2.5 py-1.5 text-xs text-white tabular-nums"
                    />
                  </label>

                  <label className="space-y-1 block">
                    <span className="text-[10.5px] font-bold text-slate-300">
                      {t('e29.fields.posZ')}
                    </span>
                    <input
                      type="number"
                      step={0.25}
                      min={-40}
                      max={40}
                      value={draft.position[1]}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          position: [draft.position[0], Number(e.target.value) || 0],
                        })
                      }
                      className="w-full rounded-xl border border-white/20 bg-[#0a1b34]/85 px-2.5 py-1.5 text-xs text-white tabular-nums"
                    />
                  </label>

                  <label className="space-y-1 block">
                    <span className="text-[10.5px] font-bold text-slate-300">
                      {t('e29.fields.yawDegrees')}
                    </span>
                    <input
                      type="number"
                      step={5}
                      min={-180}
                      max={180}
                      value={draft.yawDegrees}
                      onChange={(e) =>
                        setDraft({ ...draft, yawDegrees: Number(e.target.value) || 0 })
                      }
                      className="w-full rounded-xl border border-white/20 bg-[#0a1b34]/85 px-2.5 py-1.5 text-xs text-white tabular-nums"
                    />
                  </label>
                </div>

                <label className="space-y-1.5 block">
                  <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-300">
                    {t('e29.fields.greeting')}
                  </span>
                  <textarea
                    rows={2}
                    maxLength={420}
                    data-testid="npc-input-greeting"
                    value={draft.dialogue.greeting}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        dialogue: { ...draft.dialogue, greeting: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-white/20 bg-[#0a1b34]/85 px-3 py-2 text-xs text-white"
                  />
                </label>

                <div className="space-y-2.5 pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-300">
                      {t('e29.fields.dialogueChoices')}
                    </span>
                    {draft.dialogue.choices.length < 3 ? (
                      <button
                        type="button"
                        onClick={addDialogueChoice}
                        className="creator-header-btn inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" />
                        <span>{t('e29.fields.addChoiceBtn')}</span>
                      </button>
                    ) : null}
                  </div>

                  {draft.dialogue.choices.map((choice, idx) => (
                    <div
                      key={choice.id}
                      className="rounded-xl border border-white/15 bg-[#0a1b34]/70 p-2.5 space-y-2"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          maxLength={120}
                          value={choice.label}
                          placeholder={t('e29.fields.choiceQuestion')}
                          onChange={(e) => updateChoice(idx, { label: e.target.value })}
                          className="flex-1 rounded-lg border border-white/15 bg-[#07152a]/90 px-2.5 py-1.5 text-xs text-white"
                        />
                        <button
                          type="button"
                          onClick={() => removeDialogueChoice(idx)}
                          className="p-1 text-rose-400 hover:text-rose-300 cursor-pointer"
                          aria-label={t('e29.deleteBtn')}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        maxLength={420}
                        value={choice.reply}
                        placeholder={t('e29.fields.choiceReply')}
                        onChange={(e) => updateChoice(idx, { reply: e.target.value })}
                        className="w-full rounded-lg border border-white/15 bg-[#07152a]/90 px-2.5 py-1.5 text-xs text-white"
                      />
                    </div>
                  ))}
                </div>

                <label className="space-y-1 block">
                  <span className="text-[11px] font-bold text-slate-300">
                    {t('e29.fields.setFlagOnTalk')}
                  </span>
                  <input
                    type="text"
                    maxLength={64}
                    value={draft.dialogue.setFlagOnTalk ?? ''}
                    onChange={(e) => {
                      const cleaned = e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9_]/g, '');
                      setDraft({
                        ...draft,
                        dialogue: {
                          ...draft.dialogue,
                          setFlagOnTalk: cleaned.length >= 3 ? cleaned : undefined,
                        },
                      });
                    }}
                    placeholder="flag_conocio_npc"
                    className="w-full rounded-xl border border-white/20 bg-[#0a1b34]/85 px-3 py-1.5 text-xs font-mono text-white"
                  />
                </label>
              </div>
            ) : null}
          </div>
        </aside>
      </div>
    </div>
  );
}
