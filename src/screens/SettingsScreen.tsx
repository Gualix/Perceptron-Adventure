import {
  ArrowLeft,
  CloudFog,
  CloudRain,
  Globe,
  Home,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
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
import {
  ParchmentPanel,
  StoneHeader,
  TactileButton,
} from '../components/ui/TactileFrame';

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

const PALETTE_ORB_GRADIENTS: Readonly<Record<DioramaPalette, string>> = {
  adventure: 'linear-gradient(135deg, #52d97b 0%, #3aa7f0 100%)',
  dusk: 'linear-gradient(135deg, #ff9948 0%, #e05a47 100%)',
  frost: 'linear-gradient(135deg, #9be7ff 0%, #5c8df6 100%)',
};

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

  return (
    <div className="min-h-screen w-full flex flex-col justify-center p-4 sm:p-6 lg:p-8">
      <main className="mx-auto w-full max-w-3xl">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <TactileButton variant="stone" onClick={onBack}>
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t('common.backToMenu')}</span>
            </TactileButton>
            {onGoHome ? (
              <TactileButton
                variant="stone"
                onClick={onGoHome}
                aria-label={t('common.backToHomeAria')}
                data-testid="settings-home-btn"
              >
                <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t('common.backToHome')}</span>
              </TactileButton>
            ) : null}
          </div>
          <span className="glass-badge px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)]">
            {t('common.provisionalMarker')}
          </span>
        </div>

        <StoneHeader
          kicker={t('brand.title')}
          title={t('settings.heading')}
          subtitle={t('settings.subheading')}
        />

        <ParchmentPanel frame="gold" className="mt-3">
          <div className="p-5 sm:p-7 space-y-6">
            {/* Dark & Light Neumorphic Theme Selector */}
            <section
              aria-labelledby="settings-theme-heading"
              className="glass-subcard p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2
                    id="settings-theme-heading"
                    className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--accent-gold)]"
                  >
                    {t('settings.themeSection')}
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed">
                    {t('settings.themeDesc')}
                  </p>
                </div>

                <div
                  role="group"
                  aria-labelledby="settings-theme-heading"
                  className="segmented-track inline-grid grid-cols-2 gap-1.5 min-w-[230px] shrink-0"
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
                        className={`btn-tactile segmented-item min-h-[42px] px-3.5 py-2 text-xs font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer ${
                          active ? 'segmented-item-active' : 'segmented-item-idle'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{themeLabels[mode]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Language Section (Exclusive Home of Language Selection) */}
            <section
              aria-labelledby="settings-lang-heading"
              className="glass-subcard p-4 sm:p-5 space-y-3"
            >
              <div className="flex items-center gap-2">
                <Globe
                  className="h-4 w-4 text-[var(--accent-gold)] shrink-0"
                  aria-hidden="true"
                />
                <h2
                  id="settings-lang-heading"
                  className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--accent-gold)]"
                >
                  {t('settings.languageSection')}
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed">
                {t('settings.languageHelp')}
              </p>
              <LanguageSelector
                locale={locale}
                onChange={onChangeLocale}
                label={t('common.languageLabel')}
                ariaLabel={t('common.languageAria')}
                variant="full"
              />
            </section>

            {/* Procedural Backdrop Atmosphere / Palette Preview */}
            <section aria-labelledby="settings-palette-heading" className="space-y-3">
              <div>
                <h2
                  id="settings-palette-heading"
                  className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--accent-sky)]"
                >
                  {t('settings.paletteSection')}
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-[var(--ink-muted)]">
                  {t('settings.paletteDesc')}
                </p>
              </div>
              <div
                role="group"
                aria-labelledby="settings-palette-heading"
                className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
              >
                {VALID_PALETTES.map((paletteId) => {
                  const active = settings.dioramaPalette === paletteId;
                  return (
                    <button
                      key={paletteId}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdateSettings({ dioramaPalette: paletteId })}
                      className={`btn-tactile min-h-[48px] px-4 py-2.5 text-sm font-bold inline-flex items-center gap-3 cursor-pointer ${
                        active ? 'pill-option pill-option-active' : 'pill-option'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="h-5 w-5 rounded-full shrink-0 border border-[var(--panel-border-strong)]"
                        style={{ background: PALETTE_ORB_GRADIENTS[paletteId] }}
                      />
                      <span>{paletteLabels[paletteId]}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 3D Dynamic Weather, 24h Day/Night Cycle & Ambient Particles */}
            <section
              aria-labelledby="settings-weather-heading"
              className="pt-5 border-t glass-divider space-y-4"
            >
              <div>
                <h2
                  id="settings-weather-heading"
                  className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--accent-sky)]"
                >
                  {t('weather.settingsSection')}
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-[var(--ink-muted)] leading-relaxed">
                  {t('weather.settingsDesc')}
                </p>
              </div>

              {/* 24h Cycle vs Fixed Hour */}
              <div className="glass-subcard p-3.5 sm:p-4 space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span
                      id="time-cycle-label"
                      className="block text-sm font-semibold text-[var(--ink-primary)]"
                    >
                      {t('weather.timeCycleLabel')}
                    </span>
                    <span className="block text-xs text-[var(--ink-muted)] mt-0.5">
                      {t('weather.timeCycleDesc')}
                    </span>
                  </div>
                  <div
                    role="group"
                    aria-labelledby="time-cycle-label"
                    className="segmented-track inline-grid grid-cols-2 gap-1 min-w-[230px] shrink-0"
                  >
                    {VALID_TIME_CYCLE_MODES.map((mode) => {
                      const active = settings.timeCycleMode === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          data-testid={`settings-time-mode-${mode}`}
                          aria-pressed={active}
                          onClick={() => onUpdateSettings({ timeCycleMode: mode })}
                          className={`btn-tactile segmented-item min-h-[38px] px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                            active ? 'segmented-item-active' : 'segmented-item-idle'
                          }`}
                        >
                          {t(`weather.timeModes.${mode}`)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Hour Scrubber & Quick Presets */}
                <div className="space-y-2.5 pt-2 border-t glass-divider">
                  <div className="grid grid-cols-[1fr_auto] sm:grid-cols-[180px_1fr_64px] items-center gap-2 sm:gap-4">
                    <label
                      htmlFor="settings-fixed-hour"
                      className="text-sm font-semibold text-[var(--ink-primary)]"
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
                      onChange={(event) =>
                        onUpdateSettings({
                          timeCycleMode: 'fixed',
                          fixedTimeHour: Number(event.target.value),
                        })
                      }
                      className="tactile-range w-full col-span-2 sm:col-span-1"
                    />
                    <span className="text-sm font-semibold text-[var(--accent-sky)] tabular-nums text-right row-start-1 col-start-2 sm:row-start-auto sm:col-start-auto">
                      {formatTimeOfDay(settings.fixedTimeHour)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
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
                          className={`btn-tactile min-h-[40px] px-3 py-1.5 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                            active ? 'pill-option pill-option-active' : 'pill-option'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{t(`weather.presets.${id}`)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Procedural Weather Selector */}
              <div className="glass-subcard p-3.5 sm:p-4 space-y-3">
                <div>
                  <span
                    id="weather-mode-label"
                    className="block text-sm font-semibold text-[var(--ink-primary)]"
                  >
                    {t('weather.weatherModeLabel')}
                  </span>
                  <span className="block text-xs text-[var(--ink-muted)] mt-0.5">
                    {t('weather.weatherModeDesc')}
                  </span>
                </div>
                <div
                  role="group"
                  aria-labelledby="weather-mode-label"
                  className="grid grid-cols-2 sm:grid-cols-4 gap-2"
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
                        className={`btn-tactile min-h-[42px] px-3 py-2 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                          active ? 'pill-option pill-option-active' : 'pill-option'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{t(`weather.modes.${mode}`)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Forest Fireflies & Plaza Suspended Dust Toggle */}
              <div className="glass-subcard p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span
                    id="ambient-particles-label"
                    className="block text-sm font-semibold text-[var(--ink-primary)]"
                  >
                    {t('weather.particlesLabel')}
                  </span>
                  <span className="block text-xs text-[var(--ink-muted)] mt-0.5">
                    {t('weather.particlesHint')}
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  data-testid="settings-ambient-particles-switch"
                  aria-checked={settings.ambientParticlesEnabled}
                  aria-labelledby="ambient-particles-label"
                  onClick={() =>
                    onUpdateSettings({
                      ambientParticlesEnabled: !settings.ambientParticlesEnabled,
                    })
                  }
                  className={`btn-tactile min-w-[120px] min-h-[42px] px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                    settings.ambientParticlesEnabled ? 'btn-lime-cta' : 'pill-option'
                  }`}
                >
                  {settings.ambientParticlesEnabled
                    ? t('common.enabled')
                    : t('common.disabled')}
                </button>
              </div>
            </section>

            {/* Accessibility Section */}
            <section
              aria-labelledby="settings-a11y-heading"
              className="pt-5 border-t glass-divider space-y-4"
            >
              <h2
                id="settings-a11y-heading"
                className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--accent-sky)]"
              >
                {t('settings.accessibilitySection')}
              </h2>

              {/* Reduce Motion Switch */}
              <div className="glass-subcard p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span
                    id="reduced-motion-label"
                    className="block text-sm font-semibold text-[var(--ink-primary)]"
                  >
                    {t('settings.reducedMotionLabel')}
                  </span>
                  <span className="block text-xs text-[var(--ink-muted)] mt-0.5">
                    {t('settings.reducedMotionDesc')}
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.reducedMotion}
                  aria-labelledby="reduced-motion-label"
                  onClick={() =>
                    onUpdateSettings({ reducedMotion: !settings.reducedMotion })
                  }
                  className={`btn-tactile min-w-[120px] min-h-[42px] px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                    settings.reducedMotion ? 'btn-lime-cta' : 'pill-option'
                  }`}
                >
                  {settings.reducedMotion ? t('common.enabled') : t('common.disabled')}
                </button>
              </div>

              {/* High Contrast Switch */}
              <div className="glass-subcard p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span
                    id="high-contrast-label"
                    className="block text-sm font-semibold text-[var(--ink-primary)]"
                  >
                    {t('settings.highContrastLabel')}
                  </span>
                  <span className="block text-xs text-[var(--ink-muted)] mt-0.5">
                    {t('settings.highContrastDesc')}
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.highContrast}
                  aria-labelledby="high-contrast-label"
                  onClick={() =>
                    onUpdateSettings({ highContrast: !settings.highContrast })
                  }
                  className={`btn-tactile min-w-[120px] min-h-[42px] px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                    settings.highContrast ? 'btn-lime-cta' : 'pill-option'
                  }`}
                >
                  {settings.highContrast ? t('common.enabled') : t('common.disabled')}
                </button>
              </div>

              {/* Text Scale Segmented Control */}
              <div className="glass-subcard p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span
                  id="text-scale-label"
                  className="block text-sm font-semibold text-[var(--ink-primary)]"
                >
                  {t('settings.textScaleLabel')}
                </span>
                <div
                  role="group"
                  aria-labelledby="text-scale-label"
                  className="segmented-track inline-grid grid-cols-2 gap-1 min-w-[200px]"
                >
                  {VALID_TEXT_SCALES.map((scale) => {
                    const active = settings.textScale === scale;
                    return (
                      <button
                        key={scale}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onUpdateSettings({ textScale: scale })}
                        className={`btn-tactile segmented-item min-h-[38px] px-4 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                          active ? 'segmented-item-active' : 'segmented-item-idle'
                        }`}
                      >
                        {textScaleLabels[scale]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Spatial Procedural Audio Controls */}
            <section
              aria-labelledby="settings-audio-heading"
              className="pt-5 border-t glass-divider space-y-3"
            >
              <div>
                <h2
                  id="settings-audio-heading"
                  className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--accent-sky)]"
                >
                  {t('settings.audioSection')}
                </h2>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">
                  {t('settings.audioPendingNote')}
                </p>
              </div>

              <div className="glass-subcard p-4 space-y-3.5">
                <label className="flex items-start gap-3 pb-3 border-b glass-divider cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.audioMuted}
                    onChange={(event) =>
                      onUpdateSettings({ audioMuted: event.target.checked })
                    }
                    className="mt-0.5 h-5 w-5 rounded border-[var(--border-strong)] accent-[var(--accent-sky)] cursor-pointer shrink-0"
                  />
                  <span>
                    <span className="block text-sm font-semibold text-[var(--ink-primary)]">
                      {t('settings.audioMutedLabel')}
                    </span>
                    <span className="block text-xs text-[var(--ink-muted)] mt-0.5">
                      {t('settings.audioMutedDesc')}
                    </span>
                  </span>
                </label>

                {(
                  [
                    {
                      id: 'master-volume',
                      key: 'masterVolume' as const,
                      label: t('settings.masterVolume'),
                      value: settings.masterVolume,
                    },
                    {
                      id: 'music-volume',
                      key: 'musicVolume' as const,
                      label: t('settings.musicVolume'),
                      value: settings.musicVolume,
                    },
                    {
                      id: 'sfx-volume',
                      key: 'sfxVolume' as const,
                      label: t('settings.sfxVolume'),
                      value: settings.sfxVolume,
                    },
                  ] as const
                ).map((slider) => (
                  <div
                    key={slider.id}
                    className="grid grid-cols-[1fr_auto] sm:grid-cols-[180px_1fr_52px] items-center gap-2 sm:gap-4"
                  >
                    <label
                      htmlFor={slider.id}
                      className="text-sm font-semibold text-[var(--ink-primary)]"
                    >
                      {slider.label}
                    </label>
                    <input
                      id={slider.id}
                      type="range"
                      min={0}
                      max={100}
                      value={slider.value}
                      onChange={(event) =>
                        onUpdateSettings({
                          [slider.key]: Number(event.target.value),
                        })
                      }
                      className="tactile-range w-full col-span-2 sm:col-span-1"
                    />
                    <span className="text-sm font-semibold text-[var(--accent-sky)] tabular-nums text-right row-start-1 col-start-2 sm:row-start-auto sm:col-start-auto">
                      {slider.value}%
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {/* E12 Privacy & Opt-In Telemetry Section */}
            <section
              aria-labelledby="settings-privacy-heading"
              className="pt-5 border-t glass-divider space-y-3"
            >
              <div className="flex items-center gap-2">
                <ShieldCheck
                  className="h-4 w-4 text-[var(--accent-sky)] shrink-0"
                  aria-hidden="true"
                />
                <h2
                  id="settings-privacy-heading"
                  className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--accent-sky)]"
                >
                  {t('settings.privacySection')}
                </h2>
              </div>

              <div className="glass-subcard p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <span
                    id="telemetry-consent-label"
                    className="block text-sm font-semibold text-[var(--ink-primary)]"
                  >
                    {t('settings.telemetryConsentLabel')}
                  </span>
                  <span className="block text-xs text-[var(--ink-muted)] leading-relaxed">
                    {t('settings.telemetryConsentDesc')}
                  </span>
                  <span className="block text-[11px] font-medium text-[var(--ink-secondary)]">
                    {t('settings.telemetryConsentNote')}
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  data-testid="telemetry-consent-switch"
                  aria-checked={settings.telemetryConsent}
                  aria-labelledby="telemetry-consent-label"
                  onClick={() =>
                    onUpdateSettings({ telemetryConsent: !settings.telemetryConsent })
                  }
                  className={`btn-tactile min-w-[120px] min-h-[42px] px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                    settings.telemetryConsent ? 'btn-lime-cta' : 'pill-option'
                  }`}
                >
                  {settings.telemetryConsent ? t('common.enabled') : t('common.disabled')}
                </button>
              </div>
            </section>

            {/* Footer Controls */}
            <div className="pt-5 border-t glass-divider flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[var(--accent-emerald-deep)] font-medium">
                {t('settings.savedNotice')}
              </span>
              <TactileButton variant="wood" onClick={onResetSettings}>
                <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t('settings.resetDefaults')}</span>
              </TactileButton>
            </div>
          </div>
        </ParchmentPanel>
      </main>
    </div>
  );
}
