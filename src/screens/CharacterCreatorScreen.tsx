import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Backpack,
  Check,
  ChevronDown,
  Dices,
  Eye,
  Footprints,
  Hand,
  History,
  Home,
  Lightbulb,
  Mouse,
  Palette,
  PartyPopper,
  Play,
  Repeat,
  RotateCcw,
  Save,
  Search,
  Shirt,
  Smile,
  Sparkles,
  Undo2,
  UserRound,
  Wind,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  areAppearancesEqual,
  countGraphemes,
  createAppearanceHistory,
  createRandomizedAppearance,
  CREATOR_DRAFT_SCHEMA_VERSION,
  CREATOR_STYLE_PRESETS,
  isCreatorDraftDifferentFromProfile,
  NAME_MAX_GRAPHEMES,
  NAME_MIN_GRAPHEMES,
  pushAppearanceHistory,
  undoAppearanceHistory,
  validateProtagonistName,
  type CreatorCategoryId,
  type CreatorDraft,
  type CreatorEmoteActionId,
  type NameValidationErrorCode,
  type PreviewAngle,
  type PreviewAnimationPose,
  type PreviewZoom,
  type ProtagonistProfile,
} from '../core/avatar';
import {
  clearCreatorDraft,
  loadCreatorDraft,
  saveCreatorDraft,
} from '../adapters/storage';
import {
  ACCESSORY_COLOR_OPTIONS,
  ACCESSORY_OPTIONS,
  BACK_GEAR_OPTIONS,
  CANONICAL_MITO_APPEARANCE,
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
} from '../content/avatarCatalog';
import { DEFAULT_PROTAGONIST } from '../content/prototypeData';
import { ProtagonistStudio3D } from '../components/avatar/ProtagonistStudio3D';
import { BodyProportionsControls } from '../components/avatar/BodyProportionsControls';
import {
  EyebrowThumbnail,
  FacialFeatureThumbnail,
  GearThumbnail,
  HairstyleThumbnail,
  OutfitThumbnail,
  PatternThumbnail,
} from '../components/avatar/CreatorOptionThumbnails';
import { RedRaizEmblem } from '../components/ui/TactileFrame';

interface CharacterCreatorScreenProps {
  readonly profile: ProtagonistProfile;
  readonly reducedMotion?: boolean;
  readonly onSaveProfile: (profile: ProtagonistProfile) => void;
  readonly onEnterWorld?: () => void;
  readonly onReplayIntro: () => void;
  readonly onBack: () => void;
  readonly onGoHome?: () => void;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

type DraftToastKind = 'saved' | 'restored' | 'discarded';

interface DraftToastState {
  readonly kind: DraftToastKind;
  readonly visible: boolean;
  readonly nonce: number;
}

const DRAFT_AUTOSAVE_DEBOUNCE_MS = 550;
const DRAFT_TOAST_SAVED_MS = 2400;
const DRAFT_TOAST_RESTORED_MS = 5200;
const DRAFT_TOAST_DISCARDED_MS = 2200;

const ANGLES: readonly PreviewAngle[] = ['front', 'threeQuarter', 'back'] as const;
const ZOOMS: readonly PreviewZoom[] = [1, 1.25, 1.5] as const;
const POSES: readonly PreviewAnimationPose[] = ['idle', 'walk', 'run'] as const;
const EMOTES: readonly CreatorEmoteActionId[] = [
  'wave',
  'celebrate',
  'think',
  'inspect',
  'jump',
] as const;

function getOptionLabel<TId extends string>(
  options: readonly { readonly id: TId; readonly labelKey: string }[],
  selectedId: TId,
  t: (key: string) => string
): string {
  const match = options.find((opt) => opt.id === selectedId);
  return match ? t(match.labelKey) : '';
}

function resolveInitialCreatorDraft(profile: ProtagonistProfile): CreatorDraft | null {
  const stored = loadCreatorDraft();
  if (!stored) return null;
  if (!isCreatorDraftDifferentFromProfile(stored, profile)) {
    clearCreatorDraft();
    return null;
  }
  return stored;
}

export function CharacterCreatorScreen({
  profile,
  reducedMotion = false,
  onSaveProfile,
  onEnterWorld,
  onReplayIntro,
  onBack,
  onGoHome,
  t,
}: CharacterCreatorScreenProps) {
  const [initialDraft] = useState<CreatorDraft | null>(() =>
    resolveInitialCreatorDraft(profile)
  );

  const [nameInput, setNameInput] = useState(() => initialDraft?.name ?? profile.name);
  const [appearanceHistory, setAppearanceHistory] = useState(() =>
    createAppearanceHistory(initialDraft?.appearance ?? profile.appearance)
  );
  const [angle, setAngle] = useState<PreviewAngle>('front');
  const [zoomIndex, setZoomIndex] = useState(0);
  const [pose, setPose] = useState<PreviewAnimationPose>('idle');
  const [actionTrigger, setActionTrigger] = useState<{
    readonly action: CreatorEmoteActionId;
    readonly nonce: number;
  } | null>(null);
  const [loopEmote, setLoopEmote] = useState(false);
  const [activeLoopAction, setActiveLoopAction] = useState<CreatorEmoteActionId | null>(
    null
  );
  const [lastEmoteAction, setLastEmoteAction] = useState<CreatorEmoteActionId>('wave');
  const [viewResetNonce, setViewResetNonce] = useState(0);
  const [activeCategory, setActiveCategory] = useState<CreatorCategoryId>(
    () => initialDraft?.activeCategory ?? 'faceHair'
  );
  const [randomCount, setRandomCount] = useState(1);
  const [touchedName, setTouchedName] = useState(false);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false);
  const [draftToast, setDraftToast] = useState<DraftToastState | null>(() =>
    initialDraft ? { kind: 'restored', visible: true, nonce: 1 } : null
  );
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const panelScrollRef = useRef<HTMLDivElement | null>(null);
  const actionsDockRef = useRef<HTMLDivElement | null>(null);
  const skipNextAutosaveRef = useRef(true);
  const confirmedOrDiscardedRef = useRef(false);
  const autosaveTimerRef = useRef<number | null>(null);
  const toastHideTimerRef = useRef<number | null>(null);

  const appearance = appearanceHistory.present;
  const canUndo = appearanceHistory.past.length > 0;

  // Reset right-panel scroll position smoothly whenever switching category tabs
  useEffect(() => {
    if (panelScrollRef.current) {
      panelScrollRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [activeCategory]);

  const scrollToCreatorSection = useCallback(
    (sectionId: string) => {
      const container = panelScrollRef.current;
      if (!container) return;
      const target = container.querySelector<HTMLElement>(
        `[data-creator-section="${sectionId}"]`
      );
      if (!target) return;
      const top = Math.max(0, target.offsetTop - 12);
      container.scrollTo({
        top,
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    },
    [reducedMotion]
  );

  const latestDraftSnapshotRef = useRef({
    nameInput,
    appearance,
    activeCategory,
    profile,
  });

  useEffect(() => {
    latestDraftSnapshotRef.current = {
      nameInput,
      appearance,
      activeCategory,
      profile,
    };
  }, [nameInput, appearance, activeCategory, profile]);

  const showDraftToast = useCallback((kind: DraftToastKind) => {
    if (toastHideTimerRef.current !== null) {
      window.clearTimeout(toastHideTimerRef.current);
      toastHideTimerRef.current = null;
    }
    setDraftToast((prev) => ({
      kind,
      visible: true,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
    const duration =
      kind === 'restored'
        ? DRAFT_TOAST_RESTORED_MS
        : kind === 'discarded'
          ? DRAFT_TOAST_DISCARDED_MS
          : DRAFT_TOAST_SAVED_MS;
    toastHideTimerRef.current = window.setTimeout(() => {
      toastHideTimerRef.current = null;
      setDraftToast((prev) => (prev ? { ...prev, visible: false } : null));
    }, duration);
  }, []);

  // Auto-dismiss initial restored-draft notification cleanly
  useEffect(() => {
    if (!initialDraft) return;
    toastHideTimerRef.current = window.setTimeout(() => {
      toastHideTimerRef.current = null;
      setDraftToast((prev) => (prev ? { ...prev, visible: false } : null));
    }, DRAFT_TOAST_RESTORED_MS);
    return () => {
      if (toastHideTimerRef.current !== null) {
        window.clearTimeout(toastHideTimerRef.current);
        toastHideTimerRef.current = null;
      }
    };
    // Run once for mount-time restored draft banner
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounced auto-save whenever name or appearance changes
  useEffect(() => {
    if (skipNextAutosaveRef.current) {
      skipNextAutosaveRef.current = false;
      return;
    }
    confirmedOrDiscardedRef.current = false;

    if (autosaveTimerRef.current !== null) {
      window.clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }

    autosaveTimerRef.current = window.setTimeout(() => {
      autosaveTimerRef.current = null;
      const snap = latestDraftSnapshotRef.current;
      if (
        isCreatorDraftDifferentFromProfile(
          { name: snap.nameInput, appearance: snap.appearance },
          snap.profile
        )
      ) {
        saveCreatorDraft({
          schemaVersion: CREATOR_DRAFT_SCHEMA_VERSION,
          name: snap.nameInput,
          appearance: snap.appearance,
          activeCategory: snap.activeCategory,
          updatedAt: new Date().toISOString(),
        });
        showDraftToast('saved');
      } else {
        clearCreatorDraft();
      }
    }, DRAFT_AUTOSAVE_DEBOUNCE_MS);

    return () => {
      if (autosaveTimerRef.current !== null) {
        window.clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }
    };
  }, [nameInput, appearance, showDraftToast]);

  // Silently keep stored draft category synced when a draft already differs from profile
  useEffect(() => {
    if (confirmedOrDiscardedRef.current) return;
    const snap = latestDraftSnapshotRef.current;
    if (
      isCreatorDraftDifferentFromProfile(
        { name: snap.nameInput, appearance: snap.appearance },
        snap.profile
      )
    ) {
      saveCreatorDraft({
        schemaVersion: CREATOR_DRAFT_SCHEMA_VERSION,
        name: snap.nameInput,
        appearance: snap.appearance,
        activeCategory,
        updatedAt: new Date().toISOString(),
      });
    }
  }, [activeCategory]);

  // Flush any pending unsaved draft if the user navigates away before debounce completes
  useEffect(() => {
    return () => {
      if (toastHideTimerRef.current !== null) {
        window.clearTimeout(toastHideTimerRef.current);
        toastHideTimerRef.current = null;
      }
      if (autosaveTimerRef.current !== null) {
        window.clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }
      if (confirmedOrDiscardedRef.current) return;
      const snap = latestDraftSnapshotRef.current;
      if (
        isCreatorDraftDifferentFromProfile(
          { name: snap.nameInput, appearance: snap.appearance },
          snap.profile
        )
      ) {
        saveCreatorDraft({
          schemaVersion: CREATOR_DRAFT_SCHEMA_VERSION,
          name: snap.nameInput,
          appearance: snap.appearance,
          activeCategory: snap.activeCategory,
          updatedAt: new Date().toISOString(),
        });
      }
    };
  }, []);

  const validation = validateProtagonistName(nameInput);
  const charCount = countGraphemes(nameInput.trim());

  const activeSkin = useMemo(
    () =>
      SKIN_TONE_OPTIONS.find((s) => s.id === appearance.skinTone) ?? SKIN_TONE_OPTIONS[1],
    [appearance.skinTone]
  );
  const activeHair = useMemo(
    () =>
      HAIR_COLOR_OPTIONS.find((h) => h.id === appearance.hairColor) ??
      HAIR_COLOR_OPTIONS[2],
    [appearance.hairColor]
  );
  const activeEye = useMemo(
    () =>
      EYE_COLOR_OPTIONS.find((e) => e.id === appearance.eyeColor) ?? EYE_COLOR_OPTIONS[0],
    [appearance.eyeColor]
  );
  const activeOutfitPalette = useMemo(
    () => resolveOutfitPalette(appearance.outfit, appearance.outfitColor),
    [appearance.outfit, appearance.outfitColor]
  );
  const activeAccessoryPalette = useMemo(
    () => resolveAccessoryPalette(appearance.accessoryColor),
    [appearance.accessoryColor]
  );

  const commitAppearance = useCallback((next: AvatarAppearance) => {
    setAppearanceHistory((prev) => pushAppearanceHistory(prev, next));
  }, []);

  const updateAppearance = useCallback(
    <K extends keyof AvatarAppearance>(key: K, value: AvatarAppearance[K]) => {
      setAppearanceHistory((prev) =>
        pushAppearanceHistory(prev, { ...prev.present, [key]: value })
      );
    },
    []
  );

  const handleUndo = useCallback(() => {
    setAppearanceHistory((prev) => undoAppearanceHistory(prev));
  }, []);

  // Keyboard shortcut Ctrl+Z / Cmd+Z for appearance undo when outside text fields
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.shiftKey) return;
      if (event.key.toLowerCase() !== 'z') return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (!canUndo) return;
      event.preventDefault();
      handleUndo();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canUndo, handleUndo]);

  // Dismiss stage poses & gestures popover on outside click or Escape
  useEffect(() => {
    if (!actionsMenuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (
        actionsDockRef.current &&
        event.target instanceof Node &&
        !actionsDockRef.current.contains(event.target)
      ) {
        setActionsMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActionsMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [actionsMenuOpen]);

  const getValidationMessage = (code: NameValidationErrorCode | null): string | null => {
    if (!code) return null;
    if (code === 'empty') return t('creator.validation.empty');
    if (code === 'too-short') {
      return t('creator.validation.tooShort', { min: NAME_MIN_GRAPHEMES });
    }
    if (code === 'too-long') {
      return t('creator.validation.tooLong', { max: NAME_MAX_GRAPHEMES });
    }
    if (code === 'forbidden-characters') {
      return t('creator.validation.forbiddenCharacters');
    }
    return t('creator.validation.personalInfo');
  };

  const handleDiscardDraft = useCallback(() => {
    if (autosaveTimerRef.current !== null) {
      window.clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    confirmedOrDiscardedRef.current = true;
    skipNextAutosaveRef.current = true;
    clearCreatorDraft();
    setNameInput(profile.name);
    setAppearanceHistory(createAppearanceHistory(profile.appearance));
    setTouchedName(false);
    showDraftToast('discarded');
  }, [profile.appearance, profile.name, showDraftToast]);

  const handleSaveAndContinue = () => {
    setTouchedName(true);
    if (!validation.isValid) {
      nameInputRef.current?.focus();
      return;
    }
    if (autosaveTimerRef.current !== null) {
      window.clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    confirmedOrDiscardedRef.current = true;
    skipNextAutosaveRef.current = true;
    clearCreatorDraft();
    const nextProfile: ProtagonistProfile = {
      schemaVersion: profile.schemaVersion,
      name: validation.normalized,
      appearance,
      isConfirmed: true,
      updatedAt: new Date().toISOString(),
    };
    onSaveProfile(nextProfile);
    setNameInput(validation.normalized);
    onEnterWorld?.();
  };

  const handleRandomize = () => {
    const nextSeed = randomCount + 1;
    setRandomCount(nextSeed);
    commitAppearance(createRandomizedAppearance(nextSeed * 13 + nameInput.length));
  };

  const handleResetMito = () => {
    setNameInput(DEFAULT_PROTAGONIST.name);
    commitAppearance({ ...CANONICAL_MITO_APPEARANCE });
    setTouchedName(false);
  };

  const handleResetCamera = () => {
    setAngle('front');
    setZoomIndex(0);
    setViewResetNonce((n) => n + 1);
  };

  const handleSelectPose = (nextPose: PreviewAnimationPose) => {
    setPose(nextPose);
    if (nextPose !== 'idle') {
      setActiveLoopAction(null);
    }
  };

  const handleTriggerEmote = (action: CreatorEmoteActionId) => {
    if (reducedMotion) return;
    setPose('idle');
    setLastEmoteAction(action);
    if (loopEmote) {
      setActiveLoopAction((prev) => (prev === action ? null : action));
      return;
    }
    setActiveLoopAction(null);
    setActionTrigger((prev) => ({
      action,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
  };

  const handleToggleEmoteLoop = () => {
    if (reducedMotion) return;
    setLoopEmote((prev) => {
      const next = !prev;
      if (next) {
        setPose('idle');
        setActiveLoopAction((current) => current ?? lastEmoteAction);
      } else {
        setActiveLoopAction(null);
      }
      return next;
    });
  };

  const renderSectionHeader = (
    title: string,
    activeLabel?: string,
    action?: React.ReactNode
  ) => (
    <div className="flex items-center gap-2.5">
      <div className="flex min-w-0 items-baseline gap-1.5">
        <span className="shrink-0 text-[11px] font-bold tracking-[0.12em] text-[#8bc2f5] uppercase">
          {title}
        </span>
        {activeLabel ? (
          <>
            <span aria-hidden="true" className="text-slate-400/75">
              ·
            </span>
            <span className="truncate text-xs font-medium text-slate-100/90">
              {activeLabel}
            </span>
          </>
        ) : null}
      </div>
      <span aria-hidden="true" className="h-px flex-1 bg-white/12" />
      {action}
    </div>
  );

  const renderSwatchRow = <TId extends string>(
    label: string,
    options: readonly SwatchOption<TId>[],
    selected: TId,
    onSelect: (id: TId) => void
  ) => {
    const activeLabel = getOptionLabel(options, selected, t);
    return (
      <div className="space-y-2.5">
        {renderSectionHeader(label, activeLabel)}
        <div
          role="group"
          aria-label={label}
          className="flex flex-wrap items-center gap-2.5"
        >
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
                className={`relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-transform hover:scale-110 ${
                  isSelected
                    ? 'scale-110 ring-2 ring-[#f3d46d] ring-offset-2 ring-offset-[#0a1a35]'
                    : 'ring-1 ring-white/30 hover:ring-white/65'
                }`}
                style={{
                  background: `radial-gradient(circle at 32% 30%, ${opt.primaryHex}, ${opt.shadeHex})`,
                }}
              >
                {isSelected ? <span className="sr-only">{optionLabel}</span> : null}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderActiveBadge = () => (
    <span
      aria-hidden="true"
      className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#8be030] text-[#0c2106] shadow-[0_2px_6px_rgba(0,0,0,0.4)] ring-2 ring-[#0c1d3a]"
    >
      <Check className="h-3 w-3 stroke-[3.2]" />
    </span>
  );

  const sidebarItems: readonly {
    readonly id: CreatorCategoryId;
    readonly label: string;
    readonly icon: React.ReactNode;
  }[] = [
    {
      id: 'faceHair',
      label: t('creator.tabs.faceHair'),
      icon: <Smile className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'clothing',
      label: t('creator.tabs.clothing'),
      icon: <Shirt className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'gear',
      label: t('creator.tabs.gear'),
      icon: <Backpack className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'finish',
      label: t('creator.tabs.finish'),
      icon: <Sparkles className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'colors',
      label: t('creatorStudio.tabColors'),
      icon: <Palette className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'view',
      label: t('creatorStudio.tabView'),
      icon: <Eye className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />,
    },
  ];

  const getEmoteIcon = (emote: CreatorEmoteActionId) => {
    if (emote === 'wave') return <Hand className="h-3.5 w-3.5" aria-hidden="true" />;
    if (emote === 'celebrate') {
      return <PartyPopper className="h-3.5 w-3.5" aria-hidden="true" />;
    }
    if (emote === 'think') {
      return <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />;
    }
    if (emote === 'inspect') return <Search className="h-3.5 w-3.5" aria-hidden="true" />;
    return <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />;
  };

  const errorMessage = touchedName ? getValidationMessage(validation.errorCode) : null;

  const activePreset = useMemo(
    () =>
      CREATOR_STYLE_PRESETS.find((preset) =>
        areAppearancesEqual(appearance, preset.appearance)
      ) ?? null,
    [appearance]
  );

  const subSectionLinks: readonly { readonly id: string; readonly label: string }[] =
    useMemo(() => {
      if (activeCategory === 'faceHair') {
        return [
          { id: 'hairstyle', label: t('creator.sections.hairstyle') },
          { id: 'hairColor', label: t('creator.sections.hairColor') },
          { id: 'proportions', label: t('creatorStudio.bodyProportionsTitle') },
          { id: 'eyebrowStyle', label: t('creator.sections.eyebrowStyle') },
          { id: 'facialFeature', label: t('creator.sections.facialFeature') },
          { id: 'eyeColor', label: t('creator.sections.eyeColor') },
          { id: 'skinTone', label: t('creator.sections.skinTone') },
        ];
      }
      if (activeCategory === 'clothing') {
        return [
          { id: 'outfit', label: t('creator.sections.outfit') },
          { id: 'outfitColor', label: t('creator.sections.outfitColor') },
          { id: 'outfitPattern', label: t('creator.sections.outfitPattern') },
          { id: 'pantsColor', label: t('creator.sections.pantsColor') },
          { id: 'footwear', label: t('creator.sections.footwear') },
        ];
      }
      if (activeCategory === 'gear') {
        return [
          { id: 'backGear', label: t('creator.sections.backGear') },
          { id: 'accessory', label: t('creator.sections.accessory') },
          { id: 'accessoryColor', label: t('creator.sections.accessoryColor') },
        ];
      }
      return [];
    }, [activeCategory, t]);

  return (
    <div className="relative z-10 flex min-h-[100dvh] w-full flex-col text-white">
      {/* Top Studio Header Bar */}
      <header className="creator-top-bar sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3.5 sm:gap-5">
          <div className="flex shrink-0 items-center gap-3">
            <RedRaizEmblem size={42} className="shrink-0" />
            <div className="hidden sm:block">
              <p className="text-[9.5px] font-bold tracking-[0.17em] text-[#f0c46c] uppercase">
                {t('brand.archipelago')}
              </p>
              <p className="font-display text-lg leading-none font-bold tracking-[0.12em] text-white">
                {t('brand.title')}
              </p>
              <p className="mt-0.5 text-[10.5px] text-slate-300/90">
                {t('brand.subtitle')}
              </p>
            </div>
          </div>

          <span aria-hidden="true" className="hidden h-9 w-px bg-[#f0c46c]/45 sm:block" />

          <div className="min-w-0">
            <h1 className="font-display truncate text-lg font-bold tracking-wide text-white sm:text-2xl">
              {t('creator.heading')}
            </h1>
            <p className="hidden truncate text-xs text-slate-300/90 md:block">
              {t('creatorStudio.subtitle')}
            </p>
          </div>
        </div>

        {/* Right Header Actions: Deshacer, Restablecer, Aleatorio, Guardar y continuar */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            disabled={!canUndo}
            onClick={handleUndo}
            aria-label={t('creatorStudio.undoAria')}
            data-testid="creator-undo-btn"
            className="creator-header-btn inline-flex min-h-[42px] shrink-0 cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
          >
            <Undo2 className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">{t('creatorStudio.undoButton')}</span>
          </button>

          <button
            type="button"
            onClick={handleResetMito}
            data-testid="creator-reset-btn"
            className="creator-header-btn inline-flex min-h-[42px] shrink-0 cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap sm:text-sm"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">{t('creator.resetMitoCta')}</span>
          </button>

          <button
            type="button"
            onClick={handleRandomize}
            data-testid="creator-randomize-btn"
            className="creator-header-btn inline-flex min-h-[42px] shrink-0 cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap sm:text-sm"
          >
            <Dices className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">{t('creator.randomizeCta')}</span>
          </button>

          <button
            type="button"
            onClick={handleSaveAndContinue}
            data-testid="creator-save-continue-btn"
            className="creator-save-cta inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold tracking-wide whitespace-nowrap sm:px-5 sm:text-sm"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>{t('creatorStudio.saveAndContinue')}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main 3-Column Studio Body */}
      <main className="mx-auto grid w-full max-w-[1600px] flex-1 grid-cols-1 gap-4 p-3 sm:p-5 lg:grid-cols-[194px_minmax(0,1fr)_448px] xl:grid-cols-[206px_minmax(0,1fr)_476px]">
        {/* Left Navigation Sidebar Rail (Single Source of Category Navigation) */}
        <aside className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2 lg:flex-col">
            <button
              type="button"
              onClick={onBack}
              data-testid="creator-back-btn"
              className="creator-header-btn inline-flex min-h-[44px] w-fit cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap lg:w-full lg:justify-center sm:text-sm"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>{t('creatorStudio.backToMenu')}</span>
            </button>
            {onGoHome ? (
              <button
                type="button"
                onClick={onGoHome}
                aria-label={t('common.backToHomeAria')}
                data-testid="creator-home-btn"
                className="creator-header-btn inline-flex min-h-[44px] w-fit cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap lg:w-full lg:justify-center sm:text-sm"
              >
                <Home className="h-4 w-4" aria-hidden="true" />
                <span>{t('common.backToHome')}</span>
              </button>
            ) : null}
          </div>

          <nav
            aria-label={t('creator.heading')}
            className="creator-rail-shell flex gap-2 overflow-x-auto rounded-2xl p-2 lg:flex-col lg:overflow-visible lg:p-2.5"
          >
            {sidebarItems.map((item) => {
              const isActive = activeCategory === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setActiveCategory(item.id)}
                  className={`flex min-h-[46px] shrink-0 cursor-pointer items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold whitespace-nowrap lg:w-full sm:text-sm ${
                    isActive ? 'creator-rail-btn-active' : 'creator-rail-btn'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Center 3D Floating Island Stage */}
        <section
          aria-label={t('creator.studio3d.modeLabel3d')}
          className="relative flex min-h-[440px] flex-col items-center justify-between overflow-hidden rounded-[24px] sm:min-h-[520px] lg:min-h-[calc(100dvh-116px)]"
        >
          {/* Real Procedural 3D Mito + Floating Sky Island Plinth */}
          <div className="absolute inset-0">
            <ProtagonistStudio3D
              frameless
              name={validation.isValid ? validation.normalized : DEFAULT_PROTAGONIST.name}
              appearance={appearance}
              angle={angle}
              zoom={ZOOMS[zoomIndex]}
              pose={pose}
              actionTrigger={actionTrigger}
              loopingAction={loopEmote && !reducedMotion ? activeLoopAction : null}
              viewResetNonce={viewResetNonce}
              reducedMotion={reducedMotion}
              t={t}
            />
          </div>

          {/* Left Floating Circular Zoom & Rotation Controls */}
          <div className="pointer-events-auto absolute top-4 left-3 z-20 flex flex-col gap-2 sm:top-5 sm:left-4">
            <button
              type="button"
              disabled={zoomIndex >= ZOOMS.length - 1}
              onClick={() => setZoomIndex((z) => Math.min(ZOOMS.length - 1, z + 1))}
              title={t('creatorStudio.zoomInAria')}
              aria-label={t('creatorStudio.zoomInAria')}
              className="creator-circle-btn flex h-10 w-10 cursor-pointer items-center justify-center rounded-full"
            >
              <ZoomIn className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={zoomIndex <= 0}
              onClick={() => setZoomIndex((z) => Math.max(0, z - 1))}
              title={t('creatorStudio.zoomOutAria')}
              aria-label={t('creatorStudio.zoomOutAria')}
              className="creator-circle-btn flex h-10 w-10 cursor-pointer items-center justify-center rounded-full"
            >
              <ZoomOut className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleResetCamera}
              title={t('creatorStudio.resetRotationAria')}
              aria-label={t('creatorStudio.resetRotationAria')}
              className="creator-circle-btn flex h-10 w-10 cursor-pointer items-center justify-center rounded-full"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Spacer keeping bottom controls cleanly below the floating island */}
          <div className="flex-1" />

          {/* Single Compact Bottom Stage Dock (Camera Angles + Collapsible Poses & Gestures Popover) */}
          <div
            ref={actionsDockRef}
            data-testid="creator-stage-dock"
            className="pointer-events-auto relative z-20 flex w-full max-w-full flex-col items-center gap-1.5 px-3 pb-3 sm:pb-4"
          >
            {actionsMenuOpen ? (
              <div
                data-testid="creator-actions-popover"
                role="region"
                aria-label={t('creatorStudio.actionsMenuAria')}
                className="creator-stage-pill mb-1 flex w-full max-w-[440px] flex-col gap-2.5 rounded-2xl p-3 shadow-[0_14px_34px_rgba(4,12,28,0.55)]"
              >
                {/* Pose Row */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10.5px] font-bold tracking-[0.12em] text-[#8bc2f5] uppercase">
                    {t('creatorStudio.viewPoseTitle')}
                  </span>
                  <div
                    role="group"
                    aria-label={t('creatorStudio.viewPoseTitle')}
                    className="inline-flex flex-wrap items-center gap-1"
                  >
                    {POSES.map((item) => {
                      const isActive = pose === item;
                      const Icon =
                        item === 'idle' ? Play : item === 'walk' ? Footprints : Wind;
                      return (
                        <button
                          key={item}
                          type="button"
                          aria-pressed={isActive}
                          onClick={() => handleSelectPose(item)}
                          className={`inline-flex min-h-[32px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                            isActive
                              ? 'creator-stage-seg-active'
                              : 'text-slate-200 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t(`creator.poses.${item}`)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div aria-hidden="true" className="h-px bg-white/12" />

                {/* Emotes & Loop Row */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-bold tracking-[0.12em] text-[#8bc2f5] uppercase">
                      {t('creatorStudio.emotesTitle')}
                    </span>
                    <button
                      type="button"
                      disabled={reducedMotion}
                      aria-pressed={loopEmote && !reducedMotion}
                      aria-label={t('creatorStudio.emoteLoopAria')}
                      onClick={handleToggleEmoteLoop}
                      data-testid="creator-emote-loop"
                      className={`inline-flex min-h-[28px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                        loopEmote && !reducedMotion
                          ? 'bg-[#f0c46c]/24 text-[#fbe09b] ring-1 ring-[#f0c46c]/65'
                          : 'bg-white/6 text-slate-300 hover:bg-white/12 hover:text-white'
                      }`}
                    >
                      <Repeat className="h-3 w-3" aria-hidden="true" />
                      <span>{t('creatorStudio.emoteLoopToggle')}</span>
                    </button>
                  </div>

                  <div
                    role="group"
                    aria-label={t('creatorStudio.emotesTitle')}
                    className="flex flex-wrap items-center gap-1.5"
                  >
                    {EMOTES.map((emoteId) => {
                      const isLoopingThis =
                        loopEmote && !reducedMotion && activeLoopAction === emoteId;
                      return (
                        <button
                          key={emoteId}
                          type="button"
                          disabled={reducedMotion}
                          aria-pressed={isLoopingThis}
                          onClick={() => handleTriggerEmote(emoteId)}
                          data-testid={`creator-emote-${emoteId}`}
                          className={`inline-flex min-h-[32px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                            isLoopingThis
                              ? 'creator-stage-seg-active'
                              : 'bg-white/6 text-slate-200 hover:bg-white/14 hover:text-white'
                          }`}
                        >
                          {getEmoteIcon(emoteId)}
                          <span>{t(`creatorStudio.emotes.${emoteId}`)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : null}

            {/* Unified Compact Single Bar: Camera Angles + Poses & Gestures Trigger */}
            <div className="creator-stage-pill inline-flex max-w-full flex-wrap items-center justify-center gap-1 rounded-full p-1">
              <div
                role="group"
                aria-label={t('creatorStudio.viewCameraTitle')}
                className="inline-flex items-center gap-1"
              >
                {ANGLES.map((item) => {
                  const isActive = angle === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setAngle(item)}
                      className={`min-h-[34px] shrink-0 cursor-pointer rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors sm:px-3.5 ${
                        isActive
                          ? 'creator-stage-seg-active'
                          : 'text-slate-200 hover:text-white'
                      }`}
                    >
                      {t(`creator.viewAngles.${item}`)}
                    </button>
                  );
                })}
              </div>

              <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-white/18" />

              <button
                type="button"
                aria-expanded={actionsMenuOpen}
                aria-label={t('creatorStudio.actionsMenuAria')}
                data-testid="creator-actions-toggle"
                onClick={() => setActionsMenuOpen((open) => !open)}
                className={`inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors ${
                  actionsMenuOpen
                    ? 'creator-stage-seg-active'
                    : 'text-slate-100 hover:bg-white/12 hover:text-white'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-[#f0c46c]" aria-hidden="true" />
                <span>{t('creatorStudio.actionsMenuButton')}</span>
                {pose !== 'idle' || (loopEmote && activeLoopAction) ? (
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-[#8be030]"
                  />
                ) : null}
                <ChevronDown
                  aria-hidden="true"
                  className={`h-3.5 w-3.5 transition-transform duration-150 ${
                    actionsMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>

            {/* Subtle interaction hint */}
            <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-white/85 drop-shadow-[0_1px_6px_rgba(4,14,34,0.8)]">
              <Mouse className="h-3 w-3" aria-hidden="true" />
              <span>{t('creatorStudio.dragAndZoomHint')}</span>
            </p>
          </div>
        </section>

        {/* Right Translucent Customization Panel (Pinned Compact Header + Fast Scroll Body) */}
        <section
          aria-label={t('creator.nameLabel')}
          className="creator-panel flex flex-col overflow-hidden rounded-[22px] lg:h-[calc(100dvh-116px)]"
        >
          {/* Pinned Compact Header: Explorer Name + Collapsible Quick Styles + Section Quick-Jump */}
          <div className="shrink-0 space-y-2.5 border-b border-white/10 px-4 pt-3.5 pb-3 sm:px-5">
            {/* Compact Single-Row Explorer Name Input */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="protagonist-name-input"
                  className="text-[11px] font-bold tracking-[0.14em] text-[#f0c46c] uppercase"
                >
                  {t('creator.nameLabel')}
                </label>
                <span className="text-[11px] font-medium tabular-nums text-slate-300/85">
                  {t('creatorStudio.charsCount', {
                    count: charCount,
                    max: NAME_MAX_GRAPHEMES,
                  })}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <input
                  ref={nameInputRef}
                  id="protagonist-name-input"
                  type="text"
                  value={nameInput}
                  onChange={(e) => {
                    setNameInput(e.target.value);
                    setTouchedName(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveAndContinue();
                    }
                  }}
                  maxLength={32}
                  title={t('creator.nameHint')}
                  placeholder={t('creatorStudio.namePlaceholder')}
                  aria-invalid={Boolean(errorMessage)}
                  className="creator-input min-h-[40px] w-full min-w-0 rounded-xl px-3 py-1.5 text-sm font-semibold"
                />
                <button
                  type="button"
                  onClick={() => {
                    setNameInput(DEFAULT_PROTAGONIST.name);
                    setTouchedName(false);
                  }}
                  className="creator-header-btn inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#f0c46c]" aria-hidden="true" />
                  <span>{t('creatorStudio.useMito')}</span>
                </button>
              </div>

              {errorMessage ? (
                <p
                  role="alert"
                  className="rounded-lg bg-red-950/65 px-3 py-1.5 text-xs font-semibold text-red-200 ring-1 ring-red-400/40"
                >
                  {errorMessage}
                </p>
              ) : null}
            </div>

            {/* Collapsible Quick Style Presets Drawer (Closed by Default to Maximize Visible Options) */}
            <div>
              <button
                type="button"
                aria-expanded={presetsOpen}
                aria-label={t('creatorStudio.presetsToggleAria')}
                data-testid="creator-presets-toggle"
                onClick={() => setPresetsOpen((open) => !open)}
                className={`flex min-h-[38px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                  presetsOpen ? 'creator-chip-active' : 'creator-chip-idle'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="shrink-0 text-[11px] font-bold tracking-[0.11em] text-[#8bc2f5] uppercase">
                    {t('creatorStudio.presetsTitle')}
                  </span>
                  {activePreset ? (
                    <>
                      <span aria-hidden="true" className="text-slate-400/75">
                        ·
                      </span>
                      <span className="truncate text-xs font-medium text-slate-100">
                        {t(activePreset.labelKey)}
                      </span>
                    </>
                  ) : null}
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className={`h-4 w-4 shrink-0 text-slate-200 transition-transform duration-150 ${
                    presetsOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {presetsOpen ? (
                <div
                  role="group"
                  aria-label={t('creatorStudio.presetsTitle')}
                  data-testid="creator-presets-drawer"
                  className="mt-2 grid grid-cols-2 gap-1.5"
                >
                  {CREATOR_STYLE_PRESETS.map((preset) => {
                    const isSelected = areAppearancesEqual(appearance, preset.appearance);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={isSelected}
                        data-testid={`creator-preset-${preset.id}`}
                        onClick={() => commitAppearance(preset.appearance)}
                        className={`flex min-h-[36px] cursor-pointer items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs font-semibold transition-colors ${
                          isSelected ? 'creator-chip-active' : 'creator-chip-idle'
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

            {/* Sub-Section Quick-Jump Navigation Strip for Multi-Section Tabs */}
            {subSectionLinks.length > 0 ? (
              <div
                role="navigation"
                aria-label={t('creatorStudio.sectionJumpAria')}
                className="-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pt-0.5 pb-0.5"
              >
                {subSectionLinks.map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    data-testid={`creator-jump-${sec.id}`}
                    onClick={() => scrollToCreatorSection(sec.id)}
                    className="shrink-0 cursor-pointer rounded-lg border border-white/12 bg-white/6 px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap text-slate-200 transition-colors hover:border-[#f0c46c]/55 hover:bg-white/12 hover:text-white"
                  >
                    {sec.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {/* Scrollable Dynamic Category Content (Starts Immediately Below Compact Header) */}
          <div
            ref={panelScrollRef}
            className="relative flex flex-1 flex-col gap-5 overflow-y-auto px-4 py-4 sm:px-5"
          >
            {activeCategory === 'faceHair' ? (
              <>
                {/* PEINADO Visual Thumbnail Cards */}
                <div data-creator-section="hairstyle" className="space-y-2.5">
                  {renderSectionHeader(
                    t('creator.sections.hairstyle'),
                    getOptionLabel(HAIRSTYLE_OPTIONS, appearance.hairstyle, t)
                  )}
                  <div
                    role="group"
                    aria-label={t('creator.sections.hairstyle')}
                    className="grid grid-cols-4 gap-2"
                  >
                    {HAIRSTYLE_OPTIONS.map((opt) => {
                      const isSelected = appearance.hairstyle === opt.id;
                      const label = t(opt.labelKey);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          title={label}
                          aria-label={label}
                          aria-pressed={isSelected}
                          onClick={() => updateAppearance('hairstyle', opt.id)}
                          className={`relative aspect-square cursor-pointer overflow-visible rounded-xl p-1 ${
                            isSelected
                              ? 'creator-thumb-card-active'
                              : 'creator-thumb-card'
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
                          {isSelected ? renderActiveBadge() : null}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* COLOR DE CABELLO Circular Swatches */}
                <div data-creator-section="hairColor">
                  {renderSwatchRow(
                    t('creator.sections.hairColor'),
                    HAIR_COLOR_OPTIONS,
                    appearance.hairColor,
                    (id) => updateAppearance('hairColor', id)
                  )}
                </div>

                {/* ALTURA Y COMPLEXIÓN (Estatura y silueta anatómica) */}
                <div data-creator-section="proportions" className="space-y-2.5">
                  {renderSectionHeader(
                    t('creatorStudio.bodyProportionsTitle'),
                    `${Math.round((appearance.bodyHeight ?? 1) * 100)}% · ${Math.round((appearance.bodyBuild ?? 1) * 100)}%`
                  )}
                  <BodyProportionsControls
                    bodyHeight={appearance.bodyHeight}
                    bodyBuild={appearance.bodyBuild}
                    bodySilhouette={appearance.bodySilhouette}
                    onChangeHeight={(h) => updateAppearance('bodyHeight', h)}
                    onChangeBuild={(b) => updateAppearance('bodyBuild', b)}
                    onChangeSilhouette={(s) => updateAppearance('bodySilhouette', s)}
                    testIdPrefix="creator-body"
                    t={t}
                  />
                </div>

                {/* FORMA DE ROSTRO (5 formas esculpidas) */}
                <div data-creator-section="faceShape" className="space-y-2.5">
                  {renderSectionHeader(
                    t('creatorStudio.faceShapeLabel'),
                    getOptionLabel(
                      FACE_SHAPE_OPTIONS,
                      appearance.faceShape ?? FACE_SHAPE_DEFAULT,
                      t
                    )
                  )}
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                    {FACE_SHAPE_OPTIONS.map((opt) => {
                      const isActive =
                        (appearance.faceShape ?? FACE_SHAPE_DEFAULT) === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={isActive}
                          data-testid={`creator-face-shape-${opt.id}`}
                          onClick={() => updateAppearance('faceShape', opt.id)}
                          className={`min-h-[34px] cursor-pointer rounded-xl px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                            isActive ? 'creator-chip-active' : 'creator-chip-idle'
                          }`}
                        >
                          {t(opt.labelKey)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* CEJAS Close-Up Visual Cards */}
                <div data-creator-section="eyebrowStyle" className="space-y-2.5">
                  {renderSectionHeader(
                    t('creator.sections.eyebrowStyle'),
                    getOptionLabel(EYEBROW_STYLE_OPTIONS, appearance.eyebrowStyle, t)
                  )}
                  <div
                    role="group"
                    aria-label={t('creator.sections.eyebrowStyle')}
                    className="grid grid-cols-4 gap-2"
                  >
                    {EYEBROW_STYLE_OPTIONS.map((opt) => {
                      const isSelected = appearance.eyebrowStyle === opt.id;
                      const label = t(opt.labelKey);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          title={label}
                          aria-label={label}
                          aria-pressed={isSelected}
                          onClick={() => updateAppearance('eyebrowStyle', opt.id)}
                          className={`relative aspect-[96/56] cursor-pointer overflow-visible rounded-xl p-1 ${
                            isSelected
                              ? 'creator-thumb-card-active'
                              : 'creator-thumb-card'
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
                          {isSelected ? renderActiveBadge() : null}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* RASGO FACIAL Unified Visual + Label Cards (Zero Redundant Chip Row) */}
                <div data-creator-section="facialFeature" className="space-y-2.5">
                  {renderSectionHeader(
                    t('creator.sections.facialFeature'),
                    getOptionLabel(FACIAL_FEATURE_OPTIONS, appearance.facialFeature, t)
                  )}

                  <div
                    role="group"
                    aria-label={t('creator.sections.facialFeature')}
                    className="grid grid-cols-3 gap-2"
                  >
                    {FACIAL_FEATURE_OPTIONS.map((opt) => {
                      const isSelected = appearance.facialFeature === opt.id;
                      const label = t(opt.labelKey);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          title={label}
                          aria-pressed={isSelected}
                          onClick={() => updateAppearance('facialFeature', opt.id)}
                          className={`relative flex cursor-pointer items-center gap-2 rounded-xl p-1.5 text-left ${
                            isSelected
                              ? 'creator-thumb-card-active text-[#0e2240]'
                              : 'creator-thumb-card text-[#162944]'
                          }`}
                        >
                          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg">
                            <FacialFeatureThumbnail
                              id={opt.id}
                              skinHex={activeSkin.primaryHex}
                              skinShadeHex={activeSkin.shadeHex}
                              hairHex={activeHair.primaryHex}
                              hairShadeHex={activeHair.shadeHex}
                              eyeHex={activeEye.primaryHex}
                            />
                          </div>
                          <span className="line-clamp-2 text-[11px] leading-tight font-bold">
                            {label}
                          </span>
                          {isSelected ? renderActiveBadge() : null}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* COLOR DE OJOS */}
                <div data-creator-section="eyeColor">
                  {renderSwatchRow(
                    t('creator.sections.eyeColor'),
                    EYE_COLOR_OPTIONS,
                    appearance.eyeColor,
                    (id) => updateAppearance('eyeColor', id)
                  )}
                </div>

                {/* TONO DE PIEL */}
                <div data-creator-section="skinTone">
                  {renderSwatchRow(
                    t('creator.sections.skinTone'),
                    SKIN_TONE_OPTIONS,
                    appearance.skinTone,
                    (id) => updateAppearance('skinTone', id)
                  )}
                </div>
              </>
            ) : null}

            {activeCategory === 'clothing' ? (
              <>
                <div data-creator-section="outfit" className="space-y-2.5">
                  {renderSectionHeader(
                    t('creator.sections.outfit'),
                    getOptionLabel(OUTFIT_OPTIONS, appearance.outfit, t)
                  )}
                  <div className="grid grid-cols-3 gap-2.5">
                    {OUTFIT_OPTIONS.map((opt) => {
                      const isSelected = appearance.outfit === opt.id;
                      const label = t(opt.labelKey);
                      const palette = resolveOutfitPalette(
                        opt.id,
                        appearance.outfitColor
                      );
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          title={label}
                          aria-pressed={isSelected}
                          onClick={() => updateAppearance('outfit', opt.id)}
                          className={`relative flex cursor-pointer flex-col items-center gap-1.5 rounded-xl px-1.5 py-2 text-center ${
                            isSelected
                              ? 'creator-thumb-card-active text-[#0e2240]'
                              : 'creator-thumb-card text-[#162944]'
                          }`}
                        >
                          <div className="h-14 w-14">
                            <OutfitThumbnail
                              id={opt.id}
                              primaryHex={palette.primaryHex}
                              shadeHex={palette.shadeHex}
                              accentHex={palette.accentHex}
                            />
                          </div>
                          <span className="line-clamp-2 text-[11px] leading-tight font-bold">
                            {label}
                          </span>
                          {isSelected ? renderActiveBadge() : null}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div data-creator-section="outfitColor">
                  {renderSwatchRow(
                    t('creator.sections.outfitColor'),
                    OUTFIT_COLOR_OPTIONS,
                    appearance.outfitColor,
                    (id) => updateAppearance('outfitColor', id)
                  )}
                </div>

                {/* PATRÓN DE TELA Procedural Matte Pattern Cards */}
                <div data-creator-section="outfitPattern" className="space-y-2.5">
                  {renderSectionHeader(
                    t('creator.sections.outfitPattern'),
                    getOptionLabel(OUTFIT_PATTERN_OPTIONS, appearance.outfitPattern, t),
                    appearance.outfitPattern !== 'solid' ? (
                      <button
                        type="button"
                        data-testid="creator-pattern-clear"
                        onClick={() => updateAppearance('outfitPattern', 'solid')}
                        className="shrink-0 cursor-pointer rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[10px] font-bold text-slate-100 transition hover:border-amber-300/60 hover:bg-amber-300/20"
                      >
                        {t('creator.options.outfitPatterns.solid')}
                      </button>
                    ) : null
                  )}
                  <div
                    role="group"
                    aria-label={t('creator.sections.outfitPattern')}
                    className="grid grid-cols-4 gap-2"
                  >
                    {OUTFIT_PATTERN_OPTIONS.map((opt) => {
                      const isSelected = appearance.outfitPattern === opt.id;
                      const label = t(opt.labelKey);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          title={label}
                          aria-label={label}
                          aria-pressed={isSelected}
                          data-testid={`creator-pattern-${opt.id}`}
                          onClick={() => updateAppearance('outfitPattern', opt.id)}
                          className={`relative flex cursor-pointer flex-col items-center gap-1 rounded-xl p-1.5 text-center ${
                            isSelected
                              ? 'creator-thumb-card-active text-[#0e2240]'
                              : 'creator-thumb-card text-[#162944]'
                          }`}
                        >
                          <div className="aspect-square w-full overflow-hidden rounded-lg">
                            <PatternThumbnail
                              id={opt.id}
                              primaryHex={activeOutfitPalette.primaryHex}
                              shadeHex={activeOutfitPalette.shadeHex}
                              accentHex={activeOutfitPalette.accentHex}
                            />
                          </div>
                          <span className="line-clamp-2 text-[10px] leading-tight font-bold">
                            {label}
                          </span>
                          {isSelected ? renderActiveBadge() : null}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div data-creator-section="pantsColor">
                  {renderSwatchRow(
                    t('creator.sections.pantsColor'),
                    PANTS_COLOR_OPTIONS,
                    appearance.pantsColor,
                    (id) => updateAppearance('pantsColor', id)
                  )}
                </div>

                <div data-creator-section="footwear" className="space-y-2.5">
                  {renderSectionHeader(
                    t('creator.sections.footwear'),
                    getOptionLabel(FOOTWEAR_OPTIONS, appearance.footwear, t)
                  )}
                  <div className="grid grid-cols-2 gap-2.5">
                    {FOOTWEAR_OPTIONS.map((opt) => {
                      const isSelected = appearance.footwear === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => updateAppearance('footwear', opt.id)}
                          className={`relative flex cursor-pointer items-center gap-2.5 rounded-xl p-2 text-left ${
                            isSelected
                              ? 'creator-thumb-card-active text-[#0e2240]'
                              : 'creator-thumb-card text-[#162944]'
                          }`}
                        >
                          <div className="h-11 w-11 shrink-0">
                            <GearThumbnail
                              kind="footwear"
                              id={opt.id}
                              primaryHex={opt.primaryHex}
                              shadeHex={opt.shadeHex}
                            />
                          </div>
                          <span className="text-xs leading-tight font-bold">
                            {t(opt.labelKey)}
                          </span>
                          {isSelected ? renderActiveBadge() : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : null}

            {activeCategory === 'gear' ? (
              <>
                <div data-creator-section="backGear" className="space-y-2.5">
                  {renderSectionHeader(
                    t('creator.sections.backGear'),
                    getOptionLabel(BACK_GEAR_OPTIONS, appearance.backGear, t)
                  )}
                  <div className="grid grid-cols-3 gap-2.5">
                    {BACK_GEAR_OPTIONS.map((opt) => {
                      const isSelected = appearance.backGear === opt.id;
                      const label = t(opt.labelKey);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          title={label}
                          aria-pressed={isSelected}
                          onClick={() => updateAppearance('backGear', opt.id)}
                          className={`relative flex cursor-pointer flex-col items-center gap-1.5 rounded-xl px-1.5 py-2 text-center ${
                            isSelected
                              ? 'creator-thumb-card-active text-[#0e2240]'
                              : 'creator-thumb-card text-[#162944]'
                          }`}
                        >
                          <div className="h-12 w-12">
                            <GearThumbnail
                              kind="backGear"
                              id={opt.id}
                              accessoryPalette={activeAccessoryPalette}
                            />
                          </div>
                          <span className="line-clamp-2 text-[11px] leading-tight font-bold">
                            {label}
                          </span>
                          {isSelected ? renderActiveBadge() : null}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div data-creator-section="accessory" className="space-y-2.5">
                  {renderSectionHeader(
                    t('creator.sections.accessory'),
                    getOptionLabel(ACCESSORY_OPTIONS, appearance.accessory, t)
                  )}
                  <div className="grid grid-cols-3 gap-2.5">
                    {ACCESSORY_OPTIONS.map((opt) => {
                      const isSelected = appearance.accessory === opt.id;
                      const label = t(opt.labelKey);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          title={label}
                          aria-pressed={isSelected}
                          onClick={() => updateAppearance('accessory', opt.id)}
                          className={`relative flex cursor-pointer flex-col items-center gap-1.5 rounded-xl px-1.5 py-2 text-center ${
                            isSelected
                              ? 'creator-thumb-card-active text-[#0e2240]'
                              : 'creator-thumb-card text-[#162944]'
                          }`}
                        >
                          <div className="h-12 w-12">
                            <GearThumbnail
                              kind="accessory"
                              id={opt.id}
                              accessoryPalette={activeAccessoryPalette}
                            />
                          </div>
                          <span className="line-clamp-2 text-[11px] leading-tight font-bold">
                            {label}
                          </span>
                          {isSelected ? renderActiveBadge() : null}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div data-creator-section="accessoryColor">
                  {renderSwatchRow(
                    t('creator.sections.accessoryColor'),
                    ACCESSORY_COLOR_OPTIONS,
                    appearance.accessoryColor,
                    (id) => updateAppearance('accessoryColor', id)
                  )}
                </div>
              </>
            ) : null}

            {activeCategory === 'finish' ? (
              <div className="space-y-2.5">
                {renderSectionHeader(
                  t('creator.sections.materialFinish'),
                  getOptionLabel(MATERIAL_FINISH_OPTIONS, appearance.materialFinish, t)
                )}
                <div className="grid grid-cols-2 gap-2.5">
                  {MATERIAL_FINISH_OPTIONS.map((opt) => {
                    const isSelected = appearance.materialFinish === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => updateAppearance('materialFinish', opt.id)}
                        className={`relative flex cursor-pointer items-center gap-3 rounded-xl p-2.5 text-left ${
                          isSelected
                            ? 'creator-thumb-card-active text-[#0e2240]'
                            : 'creator-thumb-card text-[#162944]'
                        }`}
                      >
                        <div className="h-12 w-12 shrink-0">
                          <GearThumbnail
                            kind="finish"
                            id={opt.id}
                            primaryHex={opt.primaryHex}
                            shadeHex={opt.shadeHex}
                          />
                        </div>
                        <span className="text-xs font-bold">{t(opt.labelKey)}</span>
                        {isSelected ? renderActiveBadge() : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {activeCategory === 'colors' ? (
              <>
                {renderSwatchRow(
                  t('creator.sections.hairColor'),
                  HAIR_COLOR_OPTIONS,
                  appearance.hairColor,
                  (id) => updateAppearance('hairColor', id)
                )}
                {renderSwatchRow(
                  t('creator.sections.eyeColor'),
                  EYE_COLOR_OPTIONS,
                  appearance.eyeColor,
                  (id) => updateAppearance('eyeColor', id)
                )}
                {renderSwatchRow(
                  t('creator.sections.skinTone'),
                  SKIN_TONE_OPTIONS,
                  appearance.skinTone,
                  (id) => updateAppearance('skinTone', id)
                )}
                {renderSwatchRow(
                  t('creator.sections.outfitColor'),
                  OUTFIT_COLOR_OPTIONS,
                  appearance.outfitColor,
                  (id) => updateAppearance('outfitColor', id)
                )}
                {renderSwatchRow(
                  t('creator.sections.pantsColor'),
                  PANTS_COLOR_OPTIONS,
                  appearance.pantsColor,
                  (id) => updateAppearance('pantsColor', id)
                )}
                {renderSwatchRow(
                  t('creator.sections.accessoryColor'),
                  ACCESSORY_COLOR_OPTIONS,
                  appearance.accessoryColor,
                  (id) => updateAppearance('accessoryColor', id)
                )}
              </>
            ) : null}

            {activeCategory === 'view' ? (
              <div className="space-y-4">
                <div className="space-y-2">
                  {renderSectionHeader(
                    t('creatorStudio.viewCameraTitle'),
                    t(`creator.viewAngles.${angle}`)
                  )}
                  <div className="flex flex-wrap gap-2">
                    {ANGLES.map((item) => (
                      <button
                        key={item}
                        type="button"
                        aria-pressed={angle === item}
                        onClick={() => setAngle(item)}
                        className={`min-h-[40px] cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap ${
                          angle === item ? 'creator-chip-active' : 'creator-chip-idle'
                        }`}
                      >
                        {t(`creator.viewAngles.${item}`)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  {renderSectionHeader(
                    t('creatorStudio.viewPoseTitle'),
                    t(`creator.poses.${pose}`)
                  )}
                  <div className="flex flex-wrap gap-2">
                    {POSES.map((item) => (
                      <button
                        key={item}
                        type="button"
                        aria-pressed={pose === item}
                        onClick={() => handleSelectPose(item)}
                        className={`min-h-[40px] cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap ${
                          pose === item ? 'creator-chip-active' : 'creator-chip-idle'
                        }`}
                      >
                        {t(`creator.poses.${item}`)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  {renderSectionHeader(
                    t('creatorStudio.viewZoomTitle'),
                    `${ZOOMS[zoomIndex]}x`
                  )}
                  <div className="flex flex-wrap gap-2">
                    {ZOOMS.map((z, idx) => (
                      <button
                        key={z}
                        type="button"
                        aria-pressed={zoomIndex === idx}
                        onClick={() => setZoomIndex(idx)}
                        className={`min-h-[40px] cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold tabular-nums whitespace-nowrap ${
                          zoomIndex === idx ? 'creator-chip-active' : 'creator-chip-idle'
                        }`}
                      >
                        {z}x
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  {renderSectionHeader(
                    t('creatorStudio.emotesTitle'),
                    loopEmote && !reducedMotion
                      ? t('creatorStudio.emoteLoopToggle')
                      : undefined
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    {EMOTES.map((emoteId) => {
                      const isLoopingThis =
                        loopEmote && !reducedMotion && activeLoopAction === emoteId;
                      return (
                        <button
                          key={emoteId}
                          type="button"
                          disabled={reducedMotion}
                          aria-pressed={isLoopingThis}
                          onClick={() => handleTriggerEmote(emoteId)}
                          className={`inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 ${
                            isLoopingThis ? 'creator-chip-active' : 'creator-chip-idle'
                          }`}
                        >
                          {getEmoteIcon(emoteId)}
                          <span>{t(`creatorStudio.emotes.${emoteId}`)}</span>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      disabled={reducedMotion}
                      aria-pressed={loopEmote && !reducedMotion}
                      aria-label={t('creatorStudio.emoteLoopAria')}
                      onClick={handleToggleEmoteLoop}
                      className={`inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 ${
                        loopEmote && !reducedMotion
                          ? 'creator-chip-active'
                          : 'creator-chip-idle'
                      }`}
                    >
                      <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t('creatorStudio.emoteLoopToggle')}</span>
                    </button>
                  </div>
                </div>

                <div className="border-t border-white/12 pt-3">
                  <button
                    type="button"
                    onClick={onReplayIntro}
                    className="creator-header-btn inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap"
                  >
                    <UserRound className="h-4 w-4 text-[#f0c46c]" aria-hidden="true" />
                    <span>{t('creator.replayIntroCta')}</span>
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </section>
      </main>

      {/* Discreet Bottom-Right Floating Draft Notification */}
      {draftToast ? (
        <div
          role="status"
          aria-live="polite"
          data-testid="creator-draft-toast"
          data-kind={draftToast.kind}
          className={`pointer-events-none fixed right-4 bottom-4 z-40 sm:right-6 sm:bottom-6 ${
            draftToast.visible
              ? 'creator-draft-toast-visible'
              : 'creator-draft-toast-hidden'
          }`}
        >
          <div
            className={`creator-draft-toast inline-flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-medium ${
              draftToast.visible ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
          >
            {draftToast.kind === 'saved' ? (
              <span
                aria-hidden="true"
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#67b33a]/25 text-[#9be450] ring-1 ring-[#9be450]/45"
              >
                <Check className="h-3 w-3 stroke-[2.8]" />
              </span>
            ) : draftToast.kind === 'restored' ? (
              <span
                aria-hidden="true"
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#f0c46c]/20 text-[#f0c46c] ring-1 ring-[#f0c46c]/45"
              >
                <History className="h-3 w-3" />
              </span>
            ) : (
              <span
                aria-hidden="true"
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-400/20 text-slate-200 ring-1 ring-slate-300/35"
              >
                <RotateCcw className="h-3 w-3" />
              </span>
            )}

            <span className="whitespace-nowrap text-slate-100">
              {draftToast.kind === 'saved'
                ? t('creatorStudio.draft.saved')
                : draftToast.kind === 'restored'
                  ? t('creatorStudio.draft.restored')
                  : t('creatorStudio.draft.discarded')}
            </span>

            {draftToast.kind === 'restored' ? (
              <button
                type="button"
                onClick={handleDiscardDraft}
                aria-label={t('creatorStudio.draft.discardAria')}
                data-testid="creator-draft-discard-btn"
                className="ml-1 cursor-pointer rounded-lg border border-[#f0c46c]/40 bg-[#f0c46c]/14 px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap text-[#f7d88b] transition-colors hover:border-[#f0c46c]/75 hover:bg-[#f0c46c]/24 hover:text-white"
              >
                {t('creatorStudio.draft.discardAction')}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
