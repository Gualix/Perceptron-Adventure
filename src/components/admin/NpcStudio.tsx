import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Backpack,
  BookOpen,
  Check,
  ChevronDown,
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
  ACCESSORY_COLOR_OPTIONS,
  ACCESSORY_OPTIONS,
  BACK_GEAR_OPTIONS,
  EYE_COLOR_OPTIONS,
  EYEBROW_STYLE_OPTIONS,
  FACE_SHAPE_DEFAULT,
  FACE_SHAPE_OPTIONS,
  FACIAL_FEATURE_OPTIONS,
  FOOTWEAR_OPTIONS,
  HAIR_COLOR_OPTIONS,
  HAIRSTYLE_OPTIONS,
  MATERIAL_FINISH_OPTIONS,
  OUTFIT_COLOR_OPTIONS,
  OUTFIT_OPTIONS,
  OUTFIT_PATTERN_OPTIONS,
  PANTS_COLOR_OPTIONS,
  resolveAccessoryPalette,
  resolveOutfitPalette,
  SKIN_TONE_OPTIONS,
  type AvatarAppearance,
  type SwatchOption,
} from '../../content/avatarCatalog';
import { areAppearancesEqual, CREATOR_STYLE_PRESETS } from '../../core/avatar';
import {
  canonicalNpcToCustomDefinition,
  createBlankCustomNpc,
  NPC_PERSONALITIES,
  NPC_PRESET_TRAITS,
  NPC_STORY_CHAPTERS,
  randomizeCustomNpcAppearance,
  resolveNpcModularAppearance,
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
import { BodyProportionsControls } from '../avatar/BodyProportionsControls';
import {
  EyebrowThumbnail,
  FacialFeatureThumbnail,
  GearThumbnail,
  HairstyleThumbnail,
  OutfitThumbnail,
  PatternThumbnail,
} from '../avatar/CreatorOptionThumbnails';
import { RedRaizEmblem } from '../ui/TactileFrame';
import {
  NpcStudioViewport3D,
  type NpcStudioCameraAngle,
} from '../world/NpcStudioViewport3D';
import creatorSkyAvifUrl from '../../assets/images/backdrop_creator_turbines_hd.avif';
import creatorSkyUrl from '../../assets/images/backdrop_creator_turbines_hd.jpg';

export interface NpcStudioProps {
  readonly apiBaseUrl?: string | null;
  readonly reducedMotion?: boolean;
  readonly onWalkTestZone?: (zoneId: ExtendedWorldZoneId) => void;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

type StudioCategoryId = 'library' | 'identity' | 'faceHair' | 'outfit' | 'gear' | 'story';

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

function getOptionLabel<TId extends string>(
  options: readonly { readonly id: TId; readonly labelKey: string }[],
  selectedId: TId,
  t: (key: string) => string
): string {
  const match = options.find((opt) => opt.id === selectedId);
  return match ? t(match.labelKey) : '';
}

function ModularSwatchRow<TId extends string>({
  label,
  options,
  selected,
  onSelect,
  t,
}: {
  readonly label: string;
  readonly options: readonly SwatchOption<TId>[];
  readonly selected: TId;
  readonly onSelect: (id: TId) => void;
  readonly t: (key: string) => string;
}) {
  const activeLabel = getOptionLabel(options, selected, t);
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <span className="shrink-0 text-[11px] font-bold uppercase tracking-[0.12em] text-[#8bc2f5]">
          {label}
        </span>
        {activeLabel ? (
          <span className="truncate text-xs font-medium text-slate-200">
            · {activeLabel}
          </span>
        ) : null}
        <span aria-hidden="true" className="h-px flex-1 bg-white/12" />
      </div>
      <div role="group" aria-label={label} className="flex flex-wrap items-center gap-2">
        {options.map((opt) => {
          const isSelected = opt.id === selected;
          const optionLabel = t(opt.labelKey);
          return (
            <button
              key={opt.id}
              type="button"
              title={optionLabel}
              aria-label={optionLabel}
              aria-pressed={isSelected}
              onClick={() => onSelect(opt.id)}
              className={`h-8 w-8 cursor-pointer rounded-full transition-transform hover:scale-110 ${
                isSelected
                  ? 'scale-110 ring-2 ring-[#f3d46d] ring-offset-2 ring-offset-[#122646]'
                  : 'ring-1 ring-white/30 hover:ring-white/65'
              }`}
              style={{
                background: `radial-gradient(circle at 32% 30%, ${opt.primaryHex}, ${opt.shadeHex})`,
              }}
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
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const modularAppearance = useMemo<AvatarAppearance>(
    () => resolveNpcModularAppearance(draft.palette),
    [draft.palette]
  );

  const activeSkin = useMemo(
    () =>
      SKIN_TONE_OPTIONS.find((s) => s.id === modularAppearance.skinTone) ??
      SKIN_TONE_OPTIONS[1],
    [modularAppearance.skinTone]
  );
  const activeHair = useMemo(
    () =>
      HAIR_COLOR_OPTIONS.find((h) => h.id === modularAppearance.hairColor) ??
      HAIR_COLOR_OPTIONS[2],
    [modularAppearance.hairColor]
  );
  const activeEye = useMemo(
    () =>
      EYE_COLOR_OPTIONS.find((e) => e.id === modularAppearance.eyeColor) ??
      EYE_COLOR_OPTIONS[0],
    [modularAppearance.eyeColor]
  );
  const activeOutfitPalette = useMemo(
    () => resolveOutfitPalette(modularAppearance.outfit, modularAppearance.outfitColor),
    [modularAppearance.outfit, modularAppearance.outfitColor]
  );
  const activeAccessoryPalette = useMemo(
    () => resolveAccessoryPalette(modularAppearance.accessoryColor),
    [modularAppearance.accessoryColor]
  );

  const updateModularAppearance = (patch: Partial<AvatarAppearance>) => {
    setDraft((prev) => {
      const base = resolveNpcModularAppearance(prev.palette);
      const merged = { ...base, ...patch };
      const bodyHeight = merged.bodyHeight ?? prev.palette.bodyScale.height;
      const bodyBuild = merged.bodyBuild ?? prev.palette.bodyScale.width;
      const next = {
        ...merged,
        bodyHeight,
        bodyBuild,
      };
      const skin =
        SKIN_TONE_OPTIONS.find((s) => s.id === next.skinTone) ?? SKIN_TONE_OPTIONS[1];
      const hair =
        HAIR_COLOR_OPTIONS.find((h) => h.id === next.hairColor) ?? HAIR_COLOR_OPTIONS[2];
      const outfitPal = resolveOutfitPalette(next.outfit, next.outfitColor);
      const foot =
        FOOTWEAR_OPTIONS.find((f) => f.id === next.footwear) ?? FOOTWEAR_OPTIONS[0];
      return {
        ...prev,
        palette: {
          ...prev.palette,
          skinHex: skin.primaryHex,
          hairHex: hair.primaryHex,
          tunicHex: outfitPal.primaryHex,
          accentHex: outfitPal.accentHex,
          bootHex: foot.primaryHex,
          bodyScale: {
            height: bodyHeight,
            width: bodyBuild,
          },
          modularAppearance: next,
        },
      };
    });
  };

  const updateBodyScale = (height: number, width: number) => {
    setDraft((prev) => ({
      ...prev,
      palette: {
        ...prev.palette,
        bodyScale: { height, width },
        ...(prev.palette.modularAppearance
          ? {
              modularAppearance: {
                ...prev.palette.modularAppearance,
                bodyHeight: height,
                bodyBuild: width,
              },
            }
          : {}),
      },
    }));
  };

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
      id: 'gear',
      label: t('creatorStudio.npcGearTab'),
      icon: <Backpack className="h-4 w-4 shrink-0" aria-hidden="true" />,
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
      <picture className="pointer-events-none absolute inset-0 block h-full w-full">
        <source type="image/avif" srcSet={creatorSkyAvifUrl} />
        <img
          src={creatorSkyUrl}
          alt=""
          aria-hidden="true"
          draggable={false}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover object-center select-none"
        />
      </picture>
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

            {/* CATEGORY 3: FACE, HAIR & ANATOMICAL PROPORTIONS (Full Modular Parity) */}
            {activeCategory === 'faceHair' ? (
              <div className="space-y-5">
                {/* Collapsible Quick Style Presets */}
                <div>
                  <button
                    type="button"
                    aria-expanded={presetsOpen}
                    onClick={() => setPresetsOpen((open) => !open)}
                    className={`flex min-h-[38px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                      presetsOpen ? 'creator-chip-active' : 'creator-chip-idle'
                    }`}
                  >
                    <span className="text-[11px] font-bold tracking-[0.11em] text-[#8bc2f5] uppercase">
                      {t('creatorStudio.presetsTitle')}
                    </span>
                    <ChevronDown
                      aria-hidden="true"
                      className={`h-4 w-4 shrink-0 text-slate-200 transition-transform ${
                        presetsOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {presetsOpen ? (
                    <div className="mt-2 grid grid-cols-2 gap-1.5">
                      {CREATOR_STYLE_PRESETS.map((preset) => {
                        const active =
                          Boolean(draft.palette.modularAppearance) &&
                          areAppearancesEqual(modularAppearance, preset.appearance);
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                              updateModularAppearance({
                                ...preset.appearance,
                                bodyHeight: draft.palette.bodyScale.height,
                                bodyBuild: draft.palette.bodyScale.width,
                              })
                            }
                            className={`flex min-h-[34px] cursor-pointer items-center gap-2 rounded-xl px-2.5 py-1 text-left text-xs font-semibold ${
                              active ? 'creator-chip-active' : 'creator-chip-idle'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/40"
                              style={{ backgroundColor: preset.accentHex }}
                            />
                            <span className="truncate">{t(preset.labelKey)}</span>
                          </button>
                        );
                      })}
                    </div>
                  ) : null}
                </div>

                {/* 14 Modular Hairstyles with 2-Layer Depth Thumbnails */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <span className="shrink-0 text-[11px] font-bold uppercase tracking-[0.12em] text-[#8bc2f5]">
                      {t('creator.sections.hairstyle')}
                    </span>
                    <span className="truncate text-xs font-medium text-slate-200">
                      ·{' '}
                      {getOptionLabel(HAIRSTYLE_OPTIONS, modularAppearance.hairstyle, t)}
                    </span>
                    <span aria-hidden="true" className="h-px flex-1 bg-white/12" />
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {HAIRSTYLE_OPTIONS.map((opt) => {
                      const active = modularAppearance.hairstyle === opt.id;
                      const label = t(opt.labelKey);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          title={label}
                          aria-label={label}
                          aria-pressed={active}
                          data-testid={`npc-hairstyle-${opt.id}`}
                          onClick={() => updateModularAppearance({ hairstyle: opt.id })}
                          className={`relative aspect-square cursor-pointer overflow-visible rounded-xl p-1 ${
                            active ? 'creator-thumb-card-active' : 'creator-thumb-card'
                          }`}
                        >
                          <div className="h-full w-full overflow-hidden rounded-lg">
                            <HairstyleThumbnail
                              id={opt.id}
                              skinHex={activeSkin.primaryHex}
                              skinShadeHex={activeSkin.shadeHex}
                              hairHex={activeHair.primaryHex}
                              hairShadeHex={activeHair.shadeHex}
                              eyeHex={activeEye.primaryHex}
                            />
                          </div>
                          {active ? (
                            <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#8be030] text-[#0c2106] shadow ring-2 ring-[#0c1d3a]">
                              <Check
                                className="h-3 w-3 stroke-[3.2]"
                                aria-hidden="true"
                              />
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Hair Colors */}
                <ModularSwatchRow
                  label={t('creator.sections.hairColor')}
                  options={HAIR_COLOR_OPTIONS}
                  selected={modularAppearance.hairColor}
                  onSelect={(hairColor) => updateModularAppearance({ hairColor })}
                  t={t}
                />

                {/* Improved Anatomical Height & Build (más alto / más gordo o flaco) */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="shrink-0 text-[11px] font-bold uppercase tracking-[0.12em] text-[#8bc2f5]">
                      {t('creatorStudio.bodyProportionsTitle')}
                    </span>
                    <span aria-hidden="true" className="h-px flex-1 bg-white/12" />
                  </div>
                  <BodyProportionsControls
                    bodyHeight={draft.palette.bodyScale.height}
                    bodyBuild={draft.palette.bodyScale.width}
                    bodySilhouette={modularAppearance.bodySilhouette}
                    onChangeHeight={(h) =>
                      updateBodyScale(h, draft.palette.bodyScale.width)
                    }
                    onChangeBuild={(w) =>
                      updateBodyScale(draft.palette.bodyScale.height, w)
                    }
                    onChangeSilhouette={(s) =>
                      updateModularAppearance({ bodySilhouette: s })
                    }
                    testIdPrefix="npc-body"
                    t={t}
                  />
                </div>

                {/* Face Shape (5 sculpted shapes) */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="shrink-0 text-[11px] font-bold uppercase tracking-[0.12em] text-[#8bc2f5]">
                      {t('creatorStudio.faceShapeLabel')}
                    </span>
                    <span aria-hidden="true" className="h-px flex-1 bg-white/12" />
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                    {FACE_SHAPE_OPTIONS.map((opt) => {
                      const isActive =
                        (modularAppearance.faceShape ?? FACE_SHAPE_DEFAULT) === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={isActive}
                          data-testid={`npc-face-shape-${opt.id}`}
                          onClick={() => updateModularAppearance({ faceShape: opt.id })}
                          className={`min-h-[32px] cursor-pointer rounded-xl px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                            isActive ? 'creator-chip-active' : 'creator-chip-idle'
                          }`}
                        >
                          {t(opt.labelKey)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Eyebrows */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="shrink-0 text-[11px] font-bold uppercase tracking-[0.12em] text-[#8bc2f5]">
                      {t('creator.sections.eyebrowStyle')}
                    </span>
                    <span className="truncate text-xs font-medium text-slate-200">
                      ·{' '}
                      {getOptionLabel(
                        EYEBROW_STYLE_OPTIONS,
                        modularAppearance.eyebrowStyle,
                        t
                      )}
                    </span>
                    <span aria-hidden="true" className="h-px flex-1 bg-white/12" />
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {EYEBROW_STYLE_OPTIONS.map((opt) => {
                      const active = modularAppearance.eyebrowStyle === opt.id;
                      const label = t(opt.labelKey);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          title={label}
                          aria-label={label}
                          aria-pressed={active}
                          onClick={() =>
                            updateModularAppearance({ eyebrowStyle: opt.id })
                          }
                          className={`relative aspect-[96/56] cursor-pointer overflow-visible rounded-xl p-1 ${
                            active ? 'creator-thumb-card-active' : 'creator-thumb-card'
                          }`}
                        >
                          <div className="h-full w-full overflow-hidden rounded-lg">
                            <EyebrowThumbnail
                              id={opt.id}
                              skinHex={activeSkin.primaryHex}
                              skinShadeHex={activeSkin.shadeHex}
                              hairShadeHex={activeHair.shadeHex}
                              eyeHex={activeEye.primaryHex}
                            />
                          </div>
                          {active ? (
                            <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#8be030] text-[#0c2106] shadow ring-2 ring-[#0c1d3a]">
                              <Check
                                className="h-3 w-3 stroke-[3.2]"
                                aria-hidden="true"
                              />
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Facial Features */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="shrink-0 text-[11px] font-bold uppercase tracking-[0.12em] text-[#8bc2f5]">
                      {t('creator.sections.facialFeature')}
                    </span>
                    <span className="truncate text-xs font-medium text-slate-200">
                      ·{' '}
                      {getOptionLabel(
                        FACIAL_FEATURE_OPTIONS,
                        modularAppearance.facialFeature,
                        t
                      )}
                    </span>
                    <span aria-hidden="true" className="h-px flex-1 bg-white/12" />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {FACIAL_FEATURE_OPTIONS.map((opt) => {
                      const active = modularAppearance.facialFeature === opt.id;
                      const label = t(opt.labelKey);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          title={label}
                          aria-pressed={active}
                          onClick={() =>
                            updateModularAppearance({ facialFeature: opt.id })
                          }
                          className={`relative flex cursor-pointer items-center gap-2 rounded-xl p-1.5 text-left ${
                            active
                              ? 'creator-thumb-card-active text-[#0e2240]'
                              : 'creator-thumb-card text-[#162944]'
                          }`}
                        >
                          <div className="h-9 w-9 shrink-0 overflow-hidden rounded-lg">
                            <FacialFeatureThumbnail
                              id={opt.id}
                              skinHex={activeSkin.primaryHex}
                              skinShadeHex={activeSkin.shadeHex}
                              hairHex={activeHair.primaryHex}
                              hairShadeHex={activeHair.shadeHex}
                              eyeHex={activeEye.primaryHex}
                            />
                          </div>
                          <span className="line-clamp-2 text-[10.5px] leading-tight font-bold">
                            {label}
                          </span>
                          {active ? (
                            <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#8be030] text-[#0c2106] shadow ring-2 ring-[#0c1d3a]">
                              <Check
                                className="h-3 w-3 stroke-[3.2]"
                                aria-hidden="true"
                              />
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Eye Color & Skin Tone */}
                <ModularSwatchRow
                  label={t('creator.sections.eyeColor')}
                  options={EYE_COLOR_OPTIONS}
                  selected={modularAppearance.eyeColor}
                  onSelect={(eyeColor) => updateModularAppearance({ eyeColor })}
                  t={t}
                />
                <ModularSwatchRow
                  label={t('creator.sections.skinTone')}
                  options={SKIN_TONE_OPTIONS}
                  selected={modularAppearance.skinTone}
                  onSelect={(skinTone) => updateModularAppearance({ skinTone })}
                  t={t}
                />
              </div>
            ) : null}

            {/* CATEGORY 4: CLOTHING, PATTERNS, PANTS & FOOTWEAR (Full Modular Parity) */}
            {activeCategory === 'outfit' ? (
              <div className="space-y-5">
                {/* 12 Modular Outfits */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <span className="shrink-0 text-[11px] font-bold uppercase tracking-[0.12em] text-[#8bc2f5]">
                      {t('creator.sections.outfit')}
                    </span>
                    <span className="truncate text-xs font-medium text-slate-200">
                      · {getOptionLabel(OUTFIT_OPTIONS, modularAppearance.outfit, t)}
                    </span>
                    <span aria-hidden="true" className="h-px flex-1 bg-white/12" />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {OUTFIT_OPTIONS.map((opt) => {
                      const active = modularAppearance.outfit === opt.id;
                      const label = t(opt.labelKey);
                      const palette = resolveOutfitPalette(
                        opt.id,
                        modularAppearance.outfitColor
                      );
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          title={label}
                          aria-pressed={active}
                          data-testid={`npc-outfit-${opt.id}`}
                          onClick={() => updateModularAppearance({ outfit: opt.id })}
                          className={`relative flex cursor-pointer flex-col items-center gap-1 rounded-xl px-1.5 py-2 text-center ${
                            active
                              ? 'creator-thumb-card-active text-[#0e2240]'
                              : 'creator-thumb-card text-[#162944]'
                          }`}
                        >
                          <div className="h-12 w-12">
                            <OutfitThumbnail
                              id={opt.id}
                              primaryHex={palette.primaryHex}
                              shadeHex={palette.shadeHex}
                              accentHex={palette.accentHex}
                            />
                          </div>
                          <span className="line-clamp-2 text-[10.5px] leading-tight font-bold">
                            {label}
                          </span>
                          {active ? (
                            <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#8be030] text-[#0c2106] shadow ring-2 ring-[#0c1d3a]">
                              <Check
                                className="h-3 w-3 stroke-[3.2]"
                                aria-hidden="true"
                              />
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Outfit Dye */}
                <ModularSwatchRow
                  label={t('creator.sections.outfitColor')}
                  options={OUTFIT_COLOR_OPTIONS}
                  selected={modularAppearance.outfitColor}
                  onSelect={(outfitColor) => updateModularAppearance({ outfitColor })}
                  t={t}
                />

                {/* 8 Fabric Patterns */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="shrink-0 text-[11px] font-bold uppercase tracking-[0.12em] text-[#8bc2f5]">
                      {t('creator.sections.outfitPattern')}
                    </span>
                    <span className="truncate text-xs font-medium text-slate-200">
                      ·{' '}
                      {getOptionLabel(
                        OUTFIT_PATTERN_OPTIONS,
                        modularAppearance.outfitPattern,
                        t
                      )}
                    </span>
                    <span aria-hidden="true" className="h-px flex-1 bg-white/12" />
                    {modularAppearance.outfitPattern !== 'solid' ? (
                      <button
                        type="button"
                        onClick={() =>
                          updateModularAppearance({ outfitPattern: 'solid' })
                        }
                        className="shrink-0 cursor-pointer rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[10px] font-bold text-slate-100 transition hover:border-amber-300/60 hover:bg-amber-300/20"
                      >
                        {t('creator.options.outfitPatterns.solid')}
                      </button>
                    ) : null}
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {OUTFIT_PATTERN_OPTIONS.map((opt) => {
                      const active = modularAppearance.outfitPattern === opt.id;
                      const label = t(opt.labelKey);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          title={label}
                          aria-pressed={active}
                          onClick={() =>
                            updateModularAppearance({ outfitPattern: opt.id })
                          }
                          className={`relative flex cursor-pointer flex-col items-center gap-1 rounded-xl p-1.5 text-center ${
                            active
                              ? 'creator-thumb-card-active text-[#0e2240]'
                              : 'creator-thumb-card text-[#162944]'
                          }`}
                        >
                          <div className="h-9 w-9 overflow-hidden rounded-lg">
                            <PatternThumbnail
                              id={opt.id}
                              primaryHex={activeOutfitPalette.primaryHex}
                              shadeHex={activeOutfitPalette.shadeHex}
                              accentHex={activeOutfitPalette.accentHex}
                            />
                          </div>
                          <span className="line-clamp-1 text-[10px] font-bold">
                            {label}
                          </span>
                          {active ? (
                            <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#8be030] text-[#0c2106] shadow ring-2 ring-[#0c1d3a]">
                              <Check
                                className="h-3 w-3 stroke-[3.2]"
                                aria-hidden="true"
                              />
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Pants Color */}
                <ModularSwatchRow
                  label={t('creator.sections.pantsColor')}
                  options={PANTS_COLOR_OPTIONS}
                  selected={modularAppearance.pantsColor}
                  onSelect={(pantsColor) => updateModularAppearance({ pantsColor })}
                  t={t}
                />

                {/* 6 Footwear */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="shrink-0 text-[11px] font-bold uppercase tracking-[0.12em] text-[#8bc2f5]">
                      {t('creator.sections.footwear')}
                    </span>
                    <span className="truncate text-xs font-medium text-slate-200">
                      · {getOptionLabel(FOOTWEAR_OPTIONS, modularAppearance.footwear, t)}
                    </span>
                    <span aria-hidden="true" className="h-px flex-1 bg-white/12" />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {FOOTWEAR_OPTIONS.map((opt) => {
                      const active = modularAppearance.footwear === opt.id;
                      const label = t(opt.labelKey);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          title={label}
                          aria-pressed={active}
                          onClick={() => updateModularAppearance({ footwear: opt.id })}
                          className={`relative flex cursor-pointer flex-col items-center gap-1 rounded-xl p-2 text-center ${
                            active
                              ? 'creator-thumb-card-active text-[#0e2240]'
                              : 'creator-thumb-card text-[#162944]'
                          }`}
                        >
                          <div className="h-11 w-11">
                            <GearThumbnail
                              kind="footwear"
                              id={opt.id}
                              primaryHex={opt.primaryHex}
                              shadeHex={opt.shadeHex}
                            />
                          </div>
                          <span className="line-clamp-2 text-[10.5px] leading-tight font-bold">
                            {label}
                          </span>
                          {active ? (
                            <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#8be030] text-[#0c2106] shadow ring-2 ring-[#0c1d3a]">
                              <Check
                                className="h-3 w-3 stroke-[3.2]"
                                aria-hidden="true"
                              />
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : null}

            {/* CATEGORY 5: GEAR, ACCESSORIES & MATERIAL FINISH */}
            {activeCategory === 'gear' ? (
              <div className="space-y-5">
                {/* 7 Back Gear */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="shrink-0 text-[11px] font-bold uppercase tracking-[0.12em] text-[#8bc2f5]">
                      {t('creator.sections.backGear')}
                    </span>
                    <span className="truncate text-xs font-medium text-slate-200">
                      · {getOptionLabel(BACK_GEAR_OPTIONS, modularAppearance.backGear, t)}
                    </span>
                    <span aria-hidden="true" className="h-px flex-1 bg-white/12" />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {BACK_GEAR_OPTIONS.map((opt) => {
                      const active = modularAppearance.backGear === opt.id;
                      const label = t(opt.labelKey);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          title={label}
                          aria-pressed={active}
                          onClick={() => updateModularAppearance({ backGear: opt.id })}
                          className={`relative flex cursor-pointer flex-col items-center gap-1 rounded-xl p-2 text-center ${
                            active
                              ? 'creator-thumb-card-active text-[#0e2240]'
                              : 'creator-thumb-card text-[#162944]'
                          }`}
                        >
                          <div className="h-11 w-11">
                            <GearThumbnail
                              kind="backGear"
                              id={opt.id}
                              accessoryPalette={activeAccessoryPalette}
                            />
                          </div>
                          <span className="line-clamp-2 text-[10.5px] leading-tight font-bold">
                            {label}
                          </span>
                          {active ? (
                            <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#8be030] text-[#0c2106] shadow ring-2 ring-[#0c1d3a]">
                              <Check
                                className="h-3 w-3 stroke-[3.2]"
                                aria-hidden="true"
                              />
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 10 Accessories */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="shrink-0 text-[11px] font-bold uppercase tracking-[0.12em] text-[#8bc2f5]">
                      {t('creator.sections.accessory')}
                    </span>
                    <span className="truncate text-xs font-medium text-slate-200">
                      ·{' '}
                      {getOptionLabel(ACCESSORY_OPTIONS, modularAppearance.accessory, t)}
                    </span>
                    <span aria-hidden="true" className="h-px flex-1 bg-white/12" />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {ACCESSORY_OPTIONS.map((opt) => {
                      const active = modularAppearance.accessory === opt.id;
                      const label = t(opt.labelKey);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          title={label}
                          aria-pressed={active}
                          onClick={() => updateModularAppearance({ accessory: opt.id })}
                          className={`relative flex cursor-pointer flex-col items-center gap-1 rounded-xl p-2 text-center ${
                            active
                              ? 'creator-thumb-card-active text-[#0e2240]'
                              : 'creator-thumb-card text-[#162944]'
                          }`}
                        >
                          <div className="h-11 w-11">
                            <GearThumbnail
                              kind="accessory"
                              id={opt.id}
                              accessoryPalette={activeAccessoryPalette}
                            />
                          </div>
                          <span className="line-clamp-2 text-[10.5px] leading-tight font-bold">
                            {label}
                          </span>
                          {active ? (
                            <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#8be030] text-[#0c2106] shadow ring-2 ring-[#0c1d3a]">
                              <Check
                                className="h-3 w-3 stroke-[3.2]"
                                aria-hidden="true"
                              />
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Accessory Color */}
                <ModularSwatchRow
                  label={t('creator.sections.accessoryColor')}
                  options={ACCESSORY_COLOR_OPTIONS}
                  selected={modularAppearance.accessoryColor}
                  onSelect={(accessoryColor) =>
                    updateModularAppearance({ accessoryColor })
                  }
                  t={t}
                />

                {/* 7 Material Finishes */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="shrink-0 text-[11px] font-bold uppercase tracking-[0.12em] text-[#8bc2f5]">
                      {t('creator.sections.materialFinish')}
                    </span>
                    <span aria-hidden="true" className="h-px flex-1 bg-white/12" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {MATERIAL_FINISH_OPTIONS.map((opt) => {
                      const active = modularAppearance.materialFinish === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            updateModularAppearance({ materialFinish: opt.id })
                          }
                          className={`min-h-[38px] cursor-pointer rounded-xl px-3 py-1.5 text-left text-xs font-semibold ${
                            active ? 'creator-chip-active' : 'creator-chip-idle'
                          }`}
                        >
                          {t(opt.labelKey)}
                        </button>
                      );
                    })}
                  </div>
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
