import { useState, type CSSProperties, type ReactNode } from 'react';
import {
  Accessibility,
  ArrowLeft,
  Check,
  ChevronDown,
  CloudFog,
  CloudRain,
  Globe,
  Home,
  Leaf,
  Monitor,
  Moon,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Terminal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { LocaleCode } from '../core/i18n';
import type {
  AppSettings,
  DioramaPalette,
  TextScale,
  UiThemeMode,
} from '../core/settings';
import {
  VALID_PALETTES,
  VALID_TEXT_SCALES,
  VALID_TIME_CYCLE_MODES,
  VALID_UI_THEMES,
  VALID_WEATHER_MODES,
} from '../core/settings';
import {
  formatTimeOfDay,
  TIME_PRESET_HOURS,
  type TimePresetId,
} from '../core/weatherSystem';
import { LanguageSelector } from '../components/ui/LanguageSelector';
import { RedRaizEmblem } from '../components/ui/TactileFrame';
import sidebarArtAvifUrl from '../assets/images/backdrop_menu_turbines_hd.avif';
import sidebarArtUrl from '../assets/images/backdrop_menu_turbines_hd.jpg';

type SettingsTabId = 'general' | 'visual' | 'audio' | 'accessibility';

interface SettingsScreenProps {
  readonly locale: LocaleCode;
  readonly settings: AppSettings;
  readonly onChangeLocale: (locale: LocaleCode) => void;
  readonly onUpdateSettings: (patch: Partial<AppSettings>) => void;
  readonly onResetSettings: () => void;
  readonly onBack: () => void;
  readonly onGoHome?: () => void;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

const PALETTE_DOT_COLORS: Readonly<Record<DioramaPalette, string>> = {
  adventure: 'linear-gradient(135deg, #4ae0a6 0%, #2fb888 100%)',
  dusk: 'linear-gradient(135deg, #ff9948 0%, #e05a47 100%)',
  frost: 'linear-gradient(135deg, #92d8ff 0%, #4d90f0 100%)',
};

function ToggleSwitch({
  checked,
  ariaLabelledBy,
  testId,
  onToggle,
}: {
  readonly checked: boolean;
  readonly ariaLabelledBy: string;
  readonly testId?: string;
  readonly onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={ariaLabelledBy}
      data-testid={testId}
      onClick={onToggle}
      className="settings-switch shrink-0 cursor-pointer"
    >
      <span aria-hidden="true" className="settings-switch-thumb" />
    </button>
  );
}

function SettingsCard({
  id,
  icon,
  title,
  description,
  children,
  inlineContent = false,
}: {
  readonly id: string;
  readonly icon: ReactNode;
  readonly title: string;
  readonly description: string;
  readonly children: ReactNode;
  readonly inlineContent?: boolean;
}) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <section
      aria-labelledby={id}
      className="settings-card rounded-2xl px-4 py-3.5 sm:px-5 sm:py-4"
    >
      <div
        className={`flex flex-col gap-3 ${
          inlineContent && !collapsed
            ? 'lg:flex-row lg:items-center lg:justify-between'
            : ''
        }`}
      >
        <div
          className={`flex items-start justify-between gap-3 ${
            inlineContent && !collapsed ? 'lg:max-w-[235px] lg:shrink-0' : 'w-full'
          }`}
        >
          <div className="flex items-start gap-3 min-w-0">
            <span className="mt-0.5 shrink-0 text-[var(--settings-accent-gold)]">
              {icon}
            </span>
            <div className="min-w-0">
              <h2
                id={id}
                className="text-sm sm:text-[15px] font-bold leading-snug text-[var(--settings-ink)]"
              >
                {title}
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-[var(--settings-ink-muted)]">
                {description}
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-expanded={!collapsed}
            aria-label={title}
            onClick={() => setCollapsed((prev) => !prev)}
            className={`shrink-0 rounded-lg p-1 text-[var(--settings-ink-muted)] hover:text-[var(--settings-ink)] cursor-pointer transition-transform ${
              inlineContent ? 'lg:hidden' : ''
            }`}
          >
            <ChevronDown
              className={`h-4 w-4 transition-transform ${collapsed ? '-rotate-90' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>

        {!collapsed ? (
          <div
            className={
              inlineContent
                ? 'flex flex-1 items-center justify-between gap-3 lg:justify-end'
                : 'pt-1'
            }
          >
            <div className="w-full">{children}</div>
            {inlineContent ? (
              <button
                type="button"
                aria-expanded={!collapsed}
                aria-label={title}
                onClick={() => setCollapsed(true)}
                className="hidden lg:inline-flex shrink-0 self-start rounded-lg p-1 text-[var(--settings-ink-muted)] hover:text-[var(--settings-ink)] cursor-pointer"
              >
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}

function VolumeSliderRow({
  id,
  label,
  value,
  disabled = false,
  onChange,
}: {
  readonly id: string;
  readonly label: string;
  readonly value: number;
  readonly disabled?: boolean;
  readonly onChange: (next: number) => void;
}) {
  const sliderStyle = { '--slider-pct': `${value}%` } as CSSProperties;

  return (
    <div
      className={`grid grid-cols-[96px_1fr_44px] sm:grid-cols-[112px_1fr_48px] items-center gap-3 ${
        disabled ? 'opacity-50' : ''
      }`}
    >
      <label
        htmlFor={id}
        className="text-xs sm:text-sm font-semibold text-[var(--settings-ink)] truncate"
      >
        {label}
      </label>
      <input
        id={id}
        type="range"
        min={0}
        max={100}
        value={value}
        style={sliderStyle}
        onChange={(event) => onChange(Number(event.target.value))}
        className="settings-range w-full"
      />
      <span className="text-xs sm:text-sm font-bold text-[var(--settings-accent-sky)] tabular-nums text-right">
        {value}%
      </span>
    </div>
  );
}

export function SettingsScreen({
  locale,
  settings,
  onChangeLocale,
  onUpdateSettings,
  onResetSettings,
  onBack,
  onGoHome,
  t,
}: SettingsScreenProps) {
  const [activeTab, setActiveTab] = useState<SettingsTabId>('general');
  const [justSaved, setJustSaved] = useState(false);

  const paletteLabels: Record<DioramaPalette, string> = {
    adventure: t('settings.palettes.adventure'),
    dusk: t('settings.palettes.dusk'),
    frost: t('settings.palettes.frost'),
  };

  const textScaleLabels: Record<TextScale, string> = {
    normal: t('settings.textScaleNormal'),
    large: t('settings.textScaleLarge'),
  };

  const themeLabels: Record<UiThemeMode, string> = {
    dark: t('settings.themes.dark'),
    light: t('settings.themes.light'),
  };

  const tabs: readonly {
    readonly id: SettingsTabId;
    readonly label: string;
    readonly icon: typeof Settings;
  }[] = [
    { id: 'general', label: t('settingsUi.tabs.general'), icon: Settings },
    { id: 'visual', label: t('settingsUi.tabs.visual'), icon: Monitor },
    { id: 'audio', label: t('settingsUi.tabs.audio'), icon: Volume2 },
    {
      id: 'accessibility',
      label: t('settingsUi.tabs.accessibility'),
      icon: Accessibility,
    },
  ];

  // Quick atmosphere active states for the simplified General card
  const isQuickAuto =
    settings.timeCycleMode === 'auto' && settings.weatherMode === 'auto';
  const isQuickDay =
    settings.timeCycleMode === 'fixed' &&
    settings.weatherMode !== 'light_rain' &&
    settings.fixedTimeHour >= 7 &&
    settings.fixedTimeHour <= 17.5;
  const isQuickNight =
    settings.timeCycleMode === 'fixed' &&
    settings.weatherMode !== 'light_rain' &&
    (settings.fixedTimeHour < 7 || settings.fixedTimeHour > 17.5);
  const isQuickRain = settings.weatherMode === 'light_rain';

  const handleSaveAndClose = () => {
    setJustSaved(true);
    window.setTimeout(() => {
      onBack();
    }, 220);
  };

  const renderAppearanceControls = () => (
    <div className="flex flex-wrap items-center gap-2.5">
      {/* Dark / Light segmented toggle */}
      <div
        role="group"
        aria-label={t('settingsUi.cards.appearanceTitle')}
        className="inline-flex items-center rounded-full border border-[var(--settings-pill-border)] bg-[var(--settings-pill-bg)] p-1"
      >
        {VALID_UI_THEMES.map((mode) => {
          const active = settings.uiTheme === mode;
          const Icon = mode === 'dark' ? Moon : Sun;
          return (
            <button
              key={mode}
              type="button"
              data-testid={`theme-toggle-${mode}`}
              aria-pressed={active}
              onClick={() => onUpdateSettings({ uiTheme: mode })}
              className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                active
                  ? 'bg-[#f4f8ff] text-[#0e2038] shadow-sm'
                  : 'text-[var(--settings-ink-muted)] hover:text-[var(--settings-ink)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{themeLabels[mode]}</span>
            </button>
          );
        })}
      </div>

      <span
        aria-hidden="true"
        className="hidden sm:block h-6 w-px bg-[var(--settings-card-border)]"
      />

      {/* Palette orbs */}
      <div
        role="group"
        aria-label={t('settings.paletteSection')}
        className="flex flex-wrap items-center gap-2"
      >
        {VALID_PALETTES.map((paletteId) => {
          const active = settings.dioramaPalette === paletteId;
          return (
            <button
              key={paletteId}
              type="button"
              aria-pressed={active}
              onClick={() => onUpdateSettings({ dioramaPalette: paletteId })}
              className={`settings-pill min-h-[38px] px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                active ? 'settings-pill-active' : ''
              }`}
            >
              <span
                aria-hidden="true"
                className="h-3.5 w-3.5 rounded-full shrink-0"
                style={{ background: PALETTE_DOT_COLORS[paletteId] }}
              />
              <span>{paletteLabels[paletteId]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const renderQuickAtmosphereControls = () => (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid="settings-quick-auto"
          aria-pressed={isQuickAuto}
          onClick={() => onUpdateSettings({ timeCycleMode: 'auto', weatherMode: 'auto' })}
          className={`settings-pill min-h-[38px] px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
            isQuickAuto ? 'settings-pill-active' : ''
          }`}
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{t('settingsUi.quickAtmosphere.auto')}</span>
        </button>

        <button
          type="button"
          data-testid="settings-quick-day"
          aria-pressed={isQuickDay}
          onClick={() =>
            onUpdateSettings({
              timeCycleMode: 'fixed',
              fixedTimeHour: TIME_PRESET_HOURS.noon,
              weatherMode: 'clear',
            })
          }
          className={`settings-pill min-h-[38px] px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
            isQuickDay ? 'settings-pill-active' : ''
          }`}
        >
          <Sun className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{t('settingsUi.quickAtmosphere.day')}</span>
        </button>

        <button
          type="button"
          data-testid="settings-quick-night"
          aria-pressed={isQuickNight}
          onClick={() =>
            onUpdateSettings({
              timeCycleMode: 'fixed',
              fixedTimeHour: TIME_PRESET_HOURS.night,
              weatherMode: 'clear',
            })
          }
          className={`settings-pill min-h-[38px] px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
            isQuickNight ? 'settings-pill-active' : ''
          }`}
        >
          <Moon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{t('settingsUi.quickAtmosphere.night')}</span>
        </button>

        <button
          type="button"
          data-testid="settings-quick-rain"
          aria-pressed={isQuickRain}
          onClick={() => onUpdateSettings({ weatherMode: 'light_rain' })}
          className={`settings-pill min-h-[38px] px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
            isQuickRain ? 'settings-pill-active' : ''
          }`}
        >
          <CloudRain className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{t('settingsUi.quickAtmosphere.rain')}</span>
        </button>
      </div>

      <div className="flex items-center justify-between gap-3 pt-1 border-t border-[var(--settings-card-border)]">
        <span
          id="ambient-particles-label"
          className="text-xs font-medium text-[var(--settings-ink-muted)]"
        >
          {t('settingsUi.quickAtmosphere.particlesShort')}
        </span>
        <ToggleSwitch
          checked={settings.ambientParticlesEnabled}
          ariaLabelledBy="ambient-particles-label"
          testId="settings-ambient-particles-switch"
          onToggle={() =>
            onUpdateSettings({
              ambientParticlesEnabled: !settings.ambientParticlesEnabled,
            })
          }
        />
      </div>
    </div>
  );

  const renderAudioSliders = () => (
    <div className="space-y-2.5">
      <VolumeSliderRow
        id="master-volume"
        label={t('settingsUi.audioShort.master')}
        value={settings.masterVolume}
        disabled={settings.audioMuted}
        onChange={(masterVolume) => onUpdateSettings({ masterVolume })}
      />
      <VolumeSliderRow
        id="music-volume"
        label={t('settingsUi.audioShort.music')}
        value={settings.musicVolume}
        disabled={settings.audioMuted}
        onChange={(musicVolume) => onUpdateSettings({ musicVolume })}
      />
      <VolumeSliderRow
        id="sfx-volume"
        label={t('settingsUi.audioShort.sfx')}
        value={settings.sfxVolume}
        disabled={settings.audioMuted}
        onChange={(sfxVolume) => onUpdateSettings({ sfxVolume })}
      />
    </div>
  );

  const hourSliderPct = `${Math.round((settings.fixedTimeHour / 23.75) * 100)}%`;

  return (
    <div className="min-h-[100dvh] w-full flex flex-col justify-center px-3 py-4 sm:px-6 sm:py-6 lg:px-8">
      <main className="mx-auto w-full max-w-[1060px] space-y-4">
        {/* Top Bar: Back + Home (left) & Version Badge (right) */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              className="settings-top-pill inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 py-1.5 text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t('common.backToMenu')}</span>
            </button>
            {onGoHome ? (
              <button
                type="button"
                onClick={onGoHome}
                aria-label={t('common.backToHomeAria')}
                data-testid="settings-home-btn"
                className="settings-top-pill inline-flex min-h-[40px] items-center gap-2 rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-semibold cursor-pointer"
              >
                <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t('common.backToHome')}</span>
              </button>
            ) : null}
          </div>

          <span className="settings-top-pill inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] sm:text-xs font-semibold">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full bg-[#7be038] shadow-[0_0_8px_#7be038]"
            />
            <span>{t('common.provisionalMarker')}</span>
          </span>
        </div>

        {/* Clean Title Header directly over the backdrop */}
        <header className="flex items-center gap-3.5 px-1">
          <RedRaizEmblem
            size={54}
            className="shrink-0 drop-shadow-[0_6px_16px_rgba(4,14,34,0.48)]"
          />
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#f0cf72] drop-shadow-[0_2px_6px_rgba(4,12,28,0.7)]">
              {t('brand.title')}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold leading-tight text-white drop-shadow-[0_3px_12px_rgba(4,12,28,0.7)]">
              {t('settings.heading')}
            </h1>
            <p className="text-xs sm:text-sm text-[#e2eefb]/90 drop-shadow-[0_2px_8px_rgba(4,12,28,0.7)]">
              {t('settingsUi.subtitle')}
            </p>
          </div>
        </header>

        {/* Main 2-Column Frosted Glass Shell */}
        <div className="settings-shell rounded-[24px] p-3.5 sm:p-5">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[216px_minmax(0,1fr)]">
            {/* Left Sidebar: 4 Category Tabs + Illustrative Art Card */}
            <aside className="flex flex-col justify-between gap-4">
              <nav
                aria-label={t('settings.heading')}
                className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-1"
              >
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      data-testid={`settings-tab-${tab.id}`}
                      aria-pressed={active}
                      onClick={() => setActiveTab(tab.id)}
                      className={`min-h-[46px] rounded-xl px-3.5 py-2.5 text-left text-xs sm:text-sm font-semibold inline-flex items-center gap-2.5 cursor-pointer ${
                        active ? 'settings-sidebar-btn-active' : 'settings-sidebar-btn'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-[#f0cf72]' : 'opacity-80'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{tab.label}</span>
                    </button>
                  );
                })}
              </nav>

              {/* Vertical Archipelago Art Preview (reuses already loaded HD AVIF backdrop, 0 KB extra) */}
              <div className="hidden lg:block relative overflow-hidden rounded-2xl border border-[var(--settings-card-border)] flex-1 min-h-[220px]">
                <picture className="block h-full w-full">
                  <source type="image/avif" srcSet={sidebarArtAvifUrl} />
                  <img
                    src={sidebarArtUrl}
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
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08162c]/45 via-transparent to-transparent"
                />
              </div>
            </aside>

            {/* Right Panel: Compact Setting Cards + Footer Actions */}
            <div className="flex flex-col justify-between gap-3.5">
              <div className="space-y-3">
                {/* GENERAL TAB: All 4 essential cards compactly accessible at once */}
                {activeTab === 'general' ? (
                  <>
                    <SettingsCard
                      id="settings-lang-heading"
                      icon={<Globe className="h-4.5 w-4.5" aria-hidden="true" />}
                      title={t('settingsUi.cards.languageTitle')}
                      description={t('settingsUi.cards.languageDesc')}
                      inlineContent
                    >
                      <LanguageSelector
                        locale={locale}
                        onChange={onChangeLocale}
                        label={t('common.languageLabel')}
                        ariaLabel={t('common.languageAria')}
                        variant="full"
                      />
                    </SettingsCard>

                    <SettingsCard
                      id="settings-appearance-heading"
                      icon={<Monitor className="h-4.5 w-4.5" aria-hidden="true" />}
                      title={t('settingsUi.cards.appearanceTitle')}
                      description={t('settingsUi.cards.appearanceDesc')}
                      inlineContent
                    >
                      {renderAppearanceControls()}
                    </SettingsCard>

                    <SettingsCard
                      id="settings-atmosphere-heading"
                      icon={<Leaf className="h-4.5 w-4.5" aria-hidden="true" />}
                      title={t('settingsUi.cards.atmosphereTitle')}
                      description={t('settingsUi.cards.atmosphereDesc')}
                      inlineContent
                    >
                      {renderQuickAtmosphereControls()}
                    </SettingsCard>

                    <SettingsCard
                      id="settings-audio-heading"
                      icon={<Volume2 className="h-4.5 w-4.5" aria-hidden="true" />}
                      title={t('settingsUi.cards.audioTitle')}
                      description={t('settingsUi.cards.audioDesc')}
                      inlineContent
                    >
                      {renderAudioSliders()}
                    </SettingsCard>

                    <SettingsCard
                      id="settings-devmode-heading"
                      icon={<Terminal className="h-4.5 w-4.5" aria-hidden="true" />}
                      title={t('developerMode.title')}
                      description={t('developerMode.desc')}
                      inlineContent
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <span
                            id="developer-mode-label"
                            className="block text-xs sm:text-sm font-semibold text-[var(--settings-ink)]"
                          >
                            {t('developerMode.switchLabel')}
                          </span>
                          <span className="block text-[11px] text-[var(--settings-ink-muted)] mt-0.5">
                            {t('developerMode.shortcutHint')}
                          </span>
                        </div>
                        <ToggleSwitch
                          checked={settings.developerMode}
                          ariaLabelledBy="developer-mode-label"
                          testId="settings-developer-mode-switch"
                          onToggle={() =>
                            onUpdateSettings({
                              developerMode: !settings.developerMode,
                            })
                          }
                        />
                      </div>
                    </SettingsCard>
                  </>
                ) : null}

                {/* VISUAL TAB: Full Appearance + Detailed 24h Cycle & Weather */}
                {activeTab === 'visual' ? (
                  <>
                    <SettingsCard
                      id="settings-visual-appearance-heading"
                      icon={<Monitor className="h-4.5 w-4.5" aria-hidden="true" />}
                      title={t('settingsUi.cards.appearanceTitle')}
                      description={t('settingsUi.cards.appearanceDesc')}
                      inlineContent
                    >
                      {renderAppearanceControls()}
                    </SettingsCard>

                    <SettingsCard
                      id="settings-visual-atmosphere-heading"
                      icon={<Leaf className="h-4.5 w-4.5" aria-hidden="true" />}
                      title={t('settingsUi.cards.atmosphereTitle')}
                      description={t('weather.settingsDesc')}
                    >
                      <div className="space-y-4">
                        {/* Cycle Auto vs Fixed */}
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <span
                            id="time-cycle-label"
                            className="text-xs sm:text-sm font-semibold text-[var(--settings-ink)]"
                          >
                            {t('weather.timeCycleLabel')}
                          </span>
                          <div
                            role="group"
                            aria-labelledby="time-cycle-label"
                            className="inline-flex items-center gap-1.5"
                          >
                            {VALID_TIME_CYCLE_MODES.map((mode) => {
                              const active = settings.timeCycleMode === mode;
                              return (
                                <button
                                  key={mode}
                                  type="button"
                                  data-testid={`settings-time-mode-${mode}`}
                                  aria-pressed={active}
                                  onClick={() =>
                                    onUpdateSettings({ timeCycleMode: mode })
                                  }
                                  className={`settings-pill min-h-[36px] px-3.5 py-1 text-xs font-semibold cursor-pointer ${
                                    active ? 'settings-pill-active' : ''
                                  }`}
                                >
                                  {t(`weather.timeModes.${mode}`)}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Hour Slider & 4 Time Presets */}
                        <div className="space-y-2.5 pt-3 border-t border-[var(--settings-card-border)]">
                          <div className="grid grid-cols-[120px_1fr_54px] items-center gap-3">
                            <label
                              htmlFor="settings-fixed-hour"
                              className="text-xs sm:text-sm font-semibold text-[var(--settings-ink)]"
                            >
                              {t('weather.hourSliderLabel')}
                            </label>
                            <input
                              id="settings-fixed-hour"
                              data-testid="settings-hour-slider"
                              type="range"
                              min={0}
                              max={23.75}
                              step={0.25}
                              value={settings.fixedTimeHour}
                              style={{ '--slider-pct': hourSliderPct } as CSSProperties}
                              onChange={(event) =>
                                onUpdateSettings({
                                  timeCycleMode: 'fixed',
                                  fixedTimeHour: Number(event.target.value),
                                })
                              }
                              className="settings-range w-full"
                            />
                            <span className="text-xs sm:text-sm font-bold text-[var(--settings-accent-sky)] tabular-nums text-right">
                              {formatTimeOfDay(settings.fixedTimeHour)}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {(
                              [
                                { id: 'dawn', icon: Sunrise },
                                { id: 'noon', icon: Sun },
                                { id: 'dusk', icon: Sunset },
                                { id: 'night', icon: Moon },
                              ] as readonly {
                                readonly id: TimePresetId;
                                readonly icon: typeof Sun;
                              }[]
                            ).map(({ id, icon: Icon }) => {
                              const presetHour = TIME_PRESET_HOURS[id];
                              const active =
                                settings.timeCycleMode === 'fixed' &&
                                Math.abs(settings.fixedTimeHour - presetHour) < 0.35;
                              return (
                                <button
                                  key={id}
                                  type="button"
                                  data-testid={`settings-time-preset-${id}`}
                                  aria-pressed={active}
                                  onClick={() =>
                                    onUpdateSettings({
                                      timeCycleMode: 'fixed',
                                      fixedTimeHour: presetHour,
                                    })
                                  }
                                  className={`settings-pill min-h-[36px] px-3 py-1 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                                    active ? 'settings-pill-active' : ''
                                  }`}
                                >
                                  <Icon
                                    className="h-3.5 w-3.5 shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span>{t(`weather.presets.${id}`)}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Procedural Weather Modes */}
                        <div className="space-y-2 pt-3 border-t border-[var(--settings-card-border)]">
                          <span
                            id="weather-mode-label"
                            className="block text-xs sm:text-sm font-semibold text-[var(--settings-ink)]"
                          >
                            {t('weather.weatherModeLabel')}
                          </span>
                          <div
                            role="group"
                            aria-labelledby="weather-mode-label"
                            className="flex flex-wrap items-center gap-2"
                          >
                            {VALID_WEATHER_MODES.map((mode) => {
                              const active = settings.weatherMode === mode;
                              const Icon =
                                mode === 'light_rain'
                                  ? CloudRain
                                  : mode === 'mist'
                                    ? CloudFog
                                    : mode === 'clear'
                                      ? Sun
                                      : Sparkles;
                              return (
                                <button
                                  key={mode}
                                  type="button"
                                  data-testid={`settings-weather-${mode}`}
                                  aria-pressed={active}
                                  onClick={() => onUpdateSettings({ weatherMode: mode })}
                                  className={`settings-pill min-h-[36px] px-3.5 py-1 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                                    active ? 'settings-pill-active' : ''
                                  }`}
                                >
                                  <Icon
                                    className="h-3.5 w-3.5 shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span>{t(`weather.modes.${mode}`)}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Ambient Particles Toggle */}
                        <div className="flex items-center justify-between gap-3 pt-3 border-t border-[var(--settings-card-border)]">
                          <span
                            id="ambient-particles-visual-label"
                            className="text-xs sm:text-sm font-medium text-[var(--settings-ink)]"
                          >
                            {t('settingsUi.quickAtmosphere.particlesShort')}
                          </span>
                          <ToggleSwitch
                            checked={settings.ambientParticlesEnabled}
                            ariaLabelledBy="ambient-particles-visual-label"
                            testId="settings-ambient-particles-switch"
                            onToggle={() =>
                              onUpdateSettings({
                                ambientParticlesEnabled:
                                  !settings.ambientParticlesEnabled,
                              })
                            }
                          />
                        </div>
                      </div>
                    </SettingsCard>
                  </>
                ) : null}

                {/* AUDIO TAB: Mute Switch + 3 Volume Sliders */}
                {activeTab === 'audio' ? (
                  <SettingsCard
                    id="settings-audio-tab-heading"
                    icon={
                      settings.audioMuted ? (
                        <VolumeX className="h-4.5 w-4.5" aria-hidden="true" />
                      ) : (
                        <Volume2 className="h-4.5 w-4.5" aria-hidden="true" />
                      )
                    }
                    title={t('settingsUi.cards.audioTitle')}
                    description={t('settingsUi.cards.audioDesc')}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--settings-card-border)]">
                        <div>
                          <span
                            id="audio-muted-label"
                            className="block text-sm font-semibold text-[var(--settings-ink)]"
                          >
                            {t('settings.audioMutedLabel')}
                          </span>
                          <span className="block text-xs text-[var(--settings-ink-muted)] mt-0.5">
                            {t('settings.audioMutedDesc')}
                          </span>
                        </div>
                        <ToggleSwitch
                          checked={settings.audioMuted}
                          ariaLabelledBy="audio-muted-label"
                          testId="settings-audio-muted-switch"
                          onToggle={() =>
                            onUpdateSettings({ audioMuted: !settings.audioMuted })
                          }
                        />
                      </div>

                      {renderAudioSliders()}
                    </div>
                  </SettingsCard>
                ) : null}

                {/* ACCESSIBILITY TAB: Motion, High Contrast, Text Scale + Privacy */}
                {activeTab === 'accessibility' ? (
                  <>
                    <SettingsCard
                      id="settings-a11y-heading"
                      icon={<Accessibility className="h-4.5 w-4.5" aria-hidden="true" />}
                      title={t('settingsUi.cards.accessibilityTitle')}
                      description={t('settingsUi.cards.accessibilityDesc')}
                    >
                      <div className="space-y-3.5">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <span
                              id="reduced-motion-label"
                              className="block text-sm font-semibold text-[var(--settings-ink)]"
                            >
                              {t('settings.reducedMotionLabel')}
                            </span>
                            <span className="block text-xs text-[var(--settings-ink-muted)] mt-0.5">
                              {t('settings.reducedMotionDesc')}
                            </span>
                          </div>
                          <ToggleSwitch
                            checked={settings.reducedMotion}
                            ariaLabelledBy="reduced-motion-label"
                            onToggle={() =>
                              onUpdateSettings({
                                reducedMotion: !settings.reducedMotion,
                              })
                            }
                          />
                        </div>

                        <div className="flex items-center justify-between gap-3 pt-3 border-t border-[var(--settings-card-border)]">
                          <div>
                            <span
                              id="high-contrast-label"
                              className="block text-sm font-semibold text-[var(--settings-ink)]"
                            >
                              {t('settings.highContrastLabel')}
                            </span>
                            <span className="block text-xs text-[var(--settings-ink-muted)] mt-0.5">
                              {t('settings.highContrastDesc')}
                            </span>
                          </div>
                          <ToggleSwitch
                            checked={settings.highContrast}
                            ariaLabelledBy="high-contrast-label"
                            onToggle={() =>
                              onUpdateSettings({ highContrast: !settings.highContrast })
                            }
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--settings-card-border)]">
                          <span
                            id="text-scale-label"
                            className="text-sm font-semibold text-[var(--settings-ink)]"
                          >
                            {t('settings.textScaleLabel')}
                          </span>
                          <div
                            role="group"
                            aria-labelledby="text-scale-label"
                            className="inline-flex items-center gap-1.5"
                          >
                            {VALID_TEXT_SCALES.map((scale) => {
                              const active = settings.textScale === scale;
                              return (
                                <button
                                  key={scale}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() => onUpdateSettings({ textScale: scale })}
                                  className={`settings-pill min-h-[36px] px-4 py-1 text-xs font-semibold cursor-pointer ${
                                    active ? 'settings-pill-active' : ''
                                  }`}
                                >
                                  {textScaleLabels[scale]}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </SettingsCard>

                    <SettingsCard
                      id="settings-privacy-heading"
                      icon={<ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />}
                      title={t('settingsUi.cards.privacyTitle')}
                      description={t('settingsUi.cards.privacyDesc')}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="space-y-0.5">
                          <span
                            id="telemetry-consent-label"
                            className="block text-sm font-semibold text-[var(--settings-ink)]"
                          >
                            {t('settings.telemetryConsentLabel')}
                          </span>
                          <span className="block text-xs text-[var(--settings-ink-muted)]">
                            {t('settings.telemetryConsentNote')}
                          </span>
                        </div>
                        <ToggleSwitch
                          checked={settings.telemetryConsent}
                          ariaLabelledBy="telemetry-consent-label"
                          testId="telemetry-consent-switch"
                          onToggle={() =>
                            onUpdateSettings({
                              telemetryConsent: !settings.telemetryConsent,
                            })
                          }
                        />
                      </div>
                    </SettingsCard>
                  </>
                ) : null}
              </div>

              {/* Bottom Action Bar: Reset + Primary Save Changes */}
              <footer className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <span
                  aria-live="polite"
                  className="text-xs font-medium text-[var(--settings-accent-sky)]"
                >
                  {justSaved
                    ? t('settingsUi.actions.savedToast')
                    : t('settings.savedNotice')}
                </span>

                <div className="flex items-center gap-2.5 ml-auto">
                  <button
                    type="button"
                    data-testid="settings-reset-btn"
                    onClick={onResetSettings}
                    className="settings-pill inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t('settingsUi.actions.reset')}</span>
                  </button>

                  <button
                    type="button"
                    data-testid="settings-save-btn"
                    onClick={handleSaveAndClose}
                    className="settings-save-cta inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 py-2 text-xs sm:text-sm font-bold cursor-pointer"
                  >
                    <Check className="h-4 w-4 stroke-[2.6] shrink-0" aria-hidden="true" />
                    <span>{t('settingsUi.actions.save')}</span>
                  </button>
                </div>
              </footer>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
