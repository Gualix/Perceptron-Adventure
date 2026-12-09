import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Compass,
  RotateCcw,
  Shuffle,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  createRandomizedAppearance,
  NAME_MAX_GRAPHEMES,
  NAME_MIN_GRAPHEMES,
  validateProtagonistName,
  type NameValidationErrorCode,
  type PreviewAngle,
  type PreviewAnimationPose,
  type PreviewZoom,
  type ProtagonistProfile,
} from '../core/avatar';
import {
  ACCESSORY_OPTIONS,
  BACK_GEAR_OPTIONS,
  CANONICAL_MITO_APPEARANCE,
  EYE_COLOR_OPTIONS,
  EYEBROW_STYLE_OPTIONS,
  FACIAL_FEATURE_OPTIONS,
  FOOTWEAR_OPTIONS,
  HAIR_COLOR_OPTIONS,
  HAIRSTYLE_OPTIONS,
  MATERIAL_FINISH_OPTIONS,
  OUTFIT_OPTIONS,
  PANTS_COLOR_OPTIONS,
  SKIN_TONE_OPTIONS,
  type AvatarAppearance,
  type StyleOption,
  type SwatchOption,
} from '../content/avatarCatalog';
import { DEFAULT_PROTAGONIST } from '../content/prototypeData';
import { ProtagonistStudio3D } from '../components/avatar/ProtagonistStudio3D';
import {
  ParchmentPanel,
  StoneHeader,
  TactileButton,
} from '../components/ui/TactileFrame';

interface CharacterCreatorScreenProps {
  readonly profile: ProtagonistProfile;
  readonly reducedMotion?: boolean;
  readonly onSaveProfile: (profile: ProtagonistProfile) => void;
  readonly onEnterWorld?: () => void;
  readonly onReplayIntro: () => void;
  readonly onBack: () => void;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

type CreatorTabId = 'faceHair' | 'clothing' | 'gear' | 'finish';

const ANGLES: readonly PreviewAngle[] = ['front', 'threeQuarter', 'back'] as const;
const ZOOMS: readonly PreviewZoom[] = [1, 1.25, 1.5] as const;
const POSES: readonly PreviewAnimationPose[] = ['idle', 'walk', 'run'] as const;
const TABS: readonly CreatorTabId[] = ['faceHair', 'clothing', 'gear', 'finish'] as const;

export function CharacterCreatorScreen({
  profile,
  reducedMotion = false,
  onSaveProfile,
  onEnterWorld,
  onReplayIntro,
  onBack,
  t,
}: CharacterCreatorScreenProps) {
  const [nameInput, setNameInput] = useState(profile.name);
  const [appearance, setAppearance] = useState<AvatarAppearance>(profile.appearance);
  const [angle, setAngle] = useState<PreviewAngle>('front');
  const [zoomIndex, setZoomIndex] = useState(0);
  const [pose, setPose] = useState<PreviewAnimationPose>('idle');
  const [activeTab, setActiveTab] = useState<CreatorTabId>('faceHair');
  const [randomCount, setRandomCount] = useState(1);
  const [justSaved, setJustSaved] = useState(false);
  const [touchedName, setTouchedName] = useState(false);

  const validation = validateProtagonistName(nameInput);

  const updateAppearance = <K extends keyof AvatarAppearance>(
    key: K,
    value: AvatarAppearance[K]
  ) => {
    setAppearance((prev) => ({ ...prev, [key]: value }));
    setJustSaved(false);
  };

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

  const handleConfirm = (event: React.FormEvent) => {
    event.preventDefault();
    setTouchedName(true);
    if (!validation.isValid) {
      return;
    }
    const nextProfile: ProtagonistProfile = {
      schemaVersion: profile.schemaVersion,
      name: validation.normalized,
      appearance,
      isConfirmed: true,
      updatedAt: new Date().toISOString(),
    };
    onSaveProfile(nextProfile);
    setNameInput(validation.normalized);
    setJustSaved(true);
  };

  const handleRandomize = () => {
    const nextSeed = randomCount + 1;
    setRandomCount(nextSeed);
    setAppearance(createRandomizedAppearance(nextSeed * 13 + nameInput.length));
    setJustSaved(false);
  };

  const handleResetMito = () => {
    setNameInput(DEFAULT_PROTAGONIST.name);
    setAppearance({ ...CANONICAL_MITO_APPEARANCE });
    setTouchedName(false);
    setJustSaved(false);
  };

  const renderStyleGroup = <TId extends string>(
    label: string,
    options: readonly StyleOption<TId>[],
    selected: TId,
    onSelect: (id: TId) => void
  ) => (
    <div>
      <span className="block text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--accent-sky)] mb-2">
        {label}
      </span>
      <div role="group" aria-label={label} className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const isSelected = opt.id === selected;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelect(opt.id)}
              className={`btn-tactile min-h-[40px] px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                isSelected ? 'pill-option pill-option-active' : 'pill-option'
              }`}
            >
              {t(opt.labelKey)}
            </button>
          );
        })}
      </div>
    </div>
  );

  const renderSwatchGroup = <TId extends string>(
    label: string,
    options: readonly SwatchOption<TId>[],
    selected: TId,
    onSelect: (id: TId) => void
  ) => (
    <div>
      <span className="block text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--accent-sky)] mb-2">
        {label}
      </span>
      <div role="group" aria-label={label} className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const isSelected = opt.id === selected;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelect(opt.id)}
              className={`btn-tactile min-h-[40px] px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer ${
                isSelected ? 'pill-option pill-option-active' : 'pill-option'
              }`}
            >
              <span
                aria-hidden="true"
                className="h-4 w-4 rounded-full shrink-0 border border-[var(--panel-border-strong)]"
                style={{ backgroundColor: opt.primaryHex }}
              />
              <span className="whitespace-nowrap">{t(opt.labelKey)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const errorMessage = touchedName ? getValidationMessage(validation.errorCode) : null;

  return (
    <div className="min-h-screen w-full flex flex-col justify-center p-4 sm:p-6 lg:p-8">
      <main className="mx-auto w-full max-w-5xl">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <TactileButton variant="stone" onClick={onBack}>
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t('common.backToMenu')}</span>
          </TactileButton>

          <TactileButton
            variant="stone"
            onClick={onReplayIntro}
            className="text-xs sm:text-sm px-4 py-2"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t('creator.replayIntroCta')}</span>
          </TactileButton>
        </div>

        <StoneHeader
          kicker={t('brand.archipelago')}
          title={t('creator.heading')}
          subtitle={t('creator.subheading')}
        />

        <ParchmentPanel frame="gold" className="mt-3">
          <form
            onSubmit={handleConfirm}
            noValidate
            className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-6 items-start"
          >
            {/* Left Column: 100% Procedural Modular 3D Studio, Camera & Animation Pose Controls */}
            <div className="space-y-3">
              <ProtagonistStudio3D
                name={
                  validation.isValid ? validation.normalized : DEFAULT_PROTAGONIST.name
                }
                appearance={appearance}
                angle={angle}
                zoom={ZOOMS[zoomIndex]}
                pose={pose}
                reducedMotion={reducedMotion}
                t={t}
              />

              {/* Controlled Angle Rotation */}
              <div
                role="group"
                aria-label={`${t('creator.viewAngles.front')} · ${t('creator.viewAngles.threeQuarter')} · ${t('creator.viewAngles.back')}`}
                className="segmented-track grid grid-cols-3 gap-1"
              >
                {ANGLES.map((item) => {
                  const active = angle === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setAngle(item)}
                      className={`btn-tactile segmented-item min-h-[36px] px-2 py-1 text-xs font-bold cursor-pointer ${
                        active ? 'segmented-item-active' : 'segmented-item-idle'
                      }`}
                    >
                      {t(`creator.viewAngles.${item}`)}
                    </button>
                  );
                })}
              </div>

              {/* Live Animation Pose Switcher (Idle / Walk / Run) */}
              <div
                role="group"
                aria-label={`${t('creator.poses.idle')} · ${t('creator.poses.walk')} · ${t('creator.poses.run')}`}
                className="segmented-track grid grid-cols-3 gap-1"
              >
                {POSES.map((item) => {
                  const active = pose === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      data-testid={`creator-pose-${item}`}
                      aria-pressed={active}
                      onClick={() => setPose(item)}
                      className={`btn-tactile segmented-item min-h-[36px] px-2 py-1 text-xs font-bold cursor-pointer ${
                        active ? 'segmented-item-active' : 'segmented-item-idle'
                      }`}
                    >
                      {t(`creator.poses.${item}`)}
                    </button>
                  );
                })}
              </div>

              {/* Controlled Zoom */}
              <div className="glass-subcard px-3.5 py-2 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--ink-secondary)] tabular-nums">
                  {t('creator.zoomLabel')}:{' '}
                  <span className="text-[var(--accent-gold)]">{ZOOMS[zoomIndex]}x</span>
                </span>
                <div className="inline-flex gap-1.5">
                  <button
                    type="button"
                    aria-label={`${t('creator.zoomLabel')} -`}
                    disabled={zoomIndex === 0}
                    onClick={() => setZoomIndex((z) => Math.max(0, z - 1))}
                    className="btn-tactile pill-option min-h-[34px] min-w-[34px] inline-flex items-center justify-center cursor-pointer"
                  >
                    <ZoomOut className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`${t('creator.zoomLabel')} +`}
                    disabled={zoomIndex === ZOOMS.length - 1}
                    onClick={() => setZoomIndex((z) => Math.min(ZOOMS.length - 1, z + 1))}
                    className="btn-tactile pill-option min-h-[34px] min-w-[34px] inline-flex items-center justify-center cursor-pointer"
                  >
                    <ZoomIn className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Randomize & Canonical Reset */}
              <div className="grid grid-cols-2 gap-2">
                <TactileButton
                  variant="wood"
                  onClick={handleRandomize}
                  className="text-xs px-3 py-2"
                >
                  <Shuffle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('creator.randomizeCta')}</span>
                </TactileButton>
                <TactileButton
                  variant="parchment"
                  onClick={handleResetMito}
                  className="text-xs px-3 py-2"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('creator.resetMitoCta')}</span>
                </TactileButton>
              </div>

              <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                {t('creator.previewNote')}
              </p>
            </div>

            {/* Right Column: Name Validation + Tabbed 12-Slot Customization Catalog */}
            <div className="space-y-4 min-w-0">
              {/* Unicode Explorer Name */}
              <div className="glass-subcard p-4 space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <label
                    htmlFor="protagonist-name-input"
                    className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--accent-gold)]"
                  >
                    {t('creator.nameLabel')}
                  </label>
                  <span className="text-xs font-semibold text-[var(--ink-muted)] tabular-nums">
                    {t('creator.graphemeCount', {
                      count: validation.graphemeCount,
                      max: NAME_MAX_GRAPHEMES,
                    })}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  <input
                    id="protagonist-name-input"
                    type="text"
                    value={nameInput}
                    maxLength={40}
                    aria-invalid={Boolean(errorMessage)}
                    aria-describedby="protagonist-name-hint protagonist-name-error"
                    onChange={(event) => {
                      setNameInput(event.target.value);
                      setTouchedName(true);
                      setJustSaved(false);
                    }}
                    className="glass-input flex-1 min-w-[200px] min-h-[46px] px-4 py-2 text-base font-semibold"
                  />
                  <TactileButton
                    variant="wood"
                    onClick={() => {
                      setNameInput(DEFAULT_PROTAGONIST.name);
                      setTouchedName(true);
                      setJustSaved(false);
                    }}
                    className="text-xs px-3.5 py-2"
                  >
                    <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{t('creator.useCanonicalName')}</span>
                  </TactileButton>
                </div>

                <p
                  id="protagonist-name-hint"
                  className="text-xs text-[var(--ink-muted)] leading-relaxed"
                >
                  {t('creator.nameHint')}
                </p>

                {errorMessage ? (
                  <p
                    id="protagonist-name-error"
                    role="alert"
                    className="text-xs sm:text-sm font-bold text-[var(--accent-terracotta)]"
                  >
                    {errorMessage}
                  </p>
                ) : (
                  <span id="protagonist-name-error" className="sr-only" />
                )}
              </div>

              {/* Category Tabs */}
              <div
                role="tablist"
                aria-label={t('creator.heading')}
                className="segmented-track grid grid-cols-2 sm:grid-cols-4 gap-1"
              >
                {TABS.map((tabId) => {
                  const active = activeTab === tabId;
                  return (
                    <button
                      key={tabId}
                      type="button"
                      role="tab"
                      data-testid={`creator-tab-${tabId}`}
                      aria-selected={active}
                      onClick={() => setActiveTab(tabId)}
                      className={`btn-tactile segmented-item min-h-[40px] px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                        active ? 'segmented-item-active' : 'segmented-item-idle'
                      }`}
                    >
                      {t(`creator.tabs.${tabId}`)}
                    </button>
                  );
                })}
              </div>

              {/* Tab Content */}
              <div role="tabpanel" className="space-y-4">
                {activeTab === 'faceHair' ? (
                  <>
                    {renderStyleGroup(
                      t('creator.sections.hairstyle'),
                      HAIRSTYLE_OPTIONS,
                      appearance.hairstyle,
                      (id) => updateAppearance('hairstyle', id)
                    )}
                    {renderSwatchGroup(
                      t('creator.sections.hairColor'),
                      HAIR_COLOR_OPTIONS,
                      appearance.hairColor,
                      (id) => updateAppearance('hairColor', id)
                    )}
                    {renderStyleGroup(
                      t('creator.sections.eyebrowStyle'),
                      EYEBROW_STYLE_OPTIONS,
                      appearance.eyebrowStyle,
                      (id) => updateAppearance('eyebrowStyle', id)
                    )}
                    {renderStyleGroup(
                      t('creator.sections.facialFeature'),
                      FACIAL_FEATURE_OPTIONS,
                      appearance.facialFeature,
                      (id) => updateAppearance('facialFeature', id)
                    )}
                    {renderSwatchGroup(
                      t('creator.sections.eyeColor'),
                      EYE_COLOR_OPTIONS,
                      appearance.eyeColor,
                      (id) => updateAppearance('eyeColor', id)
                    )}
                    {renderSwatchGroup(
                      t('creator.sections.skinTone'),
                      SKIN_TONE_OPTIONS,
                      appearance.skinTone,
                      (id) => updateAppearance('skinTone', id)
                    )}
                  </>
                ) : null}

                {activeTab === 'clothing' ? (
                  <>
                    {renderSwatchGroup(
                      t('creator.sections.outfit'),
                      OUTFIT_OPTIONS,
                      appearance.outfit,
                      (id) => updateAppearance('outfit', id)
                    )}
                    {renderSwatchGroup(
                      t('creator.sections.pantsColor'),
                      PANTS_COLOR_OPTIONS,
                      appearance.pantsColor,
                      (id) => updateAppearance('pantsColor', id)
                    )}
                    {renderSwatchGroup(
                      t('creator.sections.footwear'),
                      FOOTWEAR_OPTIONS,
                      appearance.footwear,
                      (id) => updateAppearance('footwear', id)
                    )}
                  </>
                ) : null}

                {activeTab === 'gear' ? (
                  <>
                    {renderStyleGroup(
                      t('creator.sections.backGear'),
                      BACK_GEAR_OPTIONS,
                      appearance.backGear,
                      (id) => updateAppearance('backGear', id)
                    )}
                    {renderStyleGroup(
                      t('creator.sections.accessory'),
                      ACCESSORY_OPTIONS,
                      appearance.accessory,
                      (id) => updateAppearance('accessory', id)
                    )}
                  </>
                ) : null}

                {activeTab === 'finish' ? (
                  <>
                    {renderSwatchGroup(
                      t('creator.sections.materialFinish'),
                      MATERIAL_FINISH_OPTIONS,
                      appearance.materialFinish,
                      (id) => updateAppearance('materialFinish', id)
                    )}
                  </>
                ) : null}
              </div>

              {/* Save / Confirm Footer */}
              <div className="pt-4 border-t glass-divider space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <TactileButton
                    type="submit"
                    variant="primary"
                    data-start="true"
                    className="w-full sm:w-auto min-h-[50px] px-7 text-sm sm:text-base"
                  >
                    <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t('creator.confirmCta')}</span>
                  </TactileButton>

                  {onEnterWorld ? (
                    <TactileButton
                      type="button"
                      variant="wood"
                      data-testid="creator-enter-world-btn"
                      onClick={onEnterWorld}
                      className="w-full sm:w-auto min-h-[50px] px-6 text-sm sm:text-base"
                    >
                      <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{t('menu.mockLinks.techDemo3d')}</span>
                    </TactileButton>
                  ) : null}
                </div>

                {justSaved ? (
                  <div
                    role="status"
                    aria-live="polite"
                    className="glass-status-ok px-4 py-3 text-xs sm:text-sm font-semibold"
                  >
                    ✓{' '}
                    {t('creator.confirmedBanner', {
                      playerName: validation.normalized,
                    })}
                  </div>
                ) : null}
              </div>
            </div>
          </form>
        </ParchmentPanel>
      </main>
    </div>
  );
}
