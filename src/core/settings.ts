import {
  clampTimeHour,
  DEFAULT_ATMOSPHERE_PREFERENCES,
  VALID_TIME_CYCLE_MODES,
  VALID_WEATHER_MODES,
  type TimeCycleMode,
  type WeatherMode,
} from './weatherSystem';

export type DioramaPalette = 'adventure' | 'dusk' | 'frost';
export type TextScale = 'normal' | 'large';
export type UiThemeMode = 'dark' | 'light';

export type { TimeCycleMode, WeatherMode };
export { VALID_TIME_CYCLE_MODES, VALID_WEATHER_MODES };

export interface AppSettings {
  readonly reducedMotion: boolean;
  readonly highContrast: boolean;
  readonly textScale: TextScale;
  readonly uiTheme: UiThemeMode;
  readonly dioramaPalette: DioramaPalette;
  readonly timeCycleMode: TimeCycleMode;
  readonly fixedTimeHour: number;
  readonly weatherMode: WeatherMode;
  readonly ambientParticlesEnabled: boolean;
  readonly masterVolume: number;
  readonly musicVolume: number;
  readonly sfxVolume: number;
  readonly audioMuted: boolean;
  readonly telemetryConsent: boolean;
  readonly developerMode: boolean;
}

export const VALID_PALETTES: readonly DioramaPalette[] = [
  'adventure',
  'dusk',
  'frost',
] as const;

export const VALID_TEXT_SCALES: readonly TextScale[] = ['normal', 'large'] as const;

export const VALID_UI_THEMES: readonly UiThemeMode[] = ['dark', 'light'] as const;

export function createDefaultSettings(prefersReducedMotion = false): AppSettings {
  return {
    reducedMotion: prefersReducedMotion,
    highContrast: false,
    textScale: 'normal',
    uiTheme: 'dark',
    dioramaPalette: 'adventure',
    timeCycleMode: DEFAULT_ATMOSPHERE_PREFERENCES.timeCycleMode,
    fixedTimeHour: DEFAULT_ATMOSPHERE_PREFERENCES.fixedTimeHour,
    weatherMode: DEFAULT_ATMOSPHERE_PREFERENCES.weatherMode,
    ambientParticlesEnabled: DEFAULT_ATMOSPHERE_PREFERENCES.ambientParticlesEnabled,
    masterVolume: 75,
    musicVolume: 65,
    sfxVolume: 80,
    audioMuted: false,
    telemetryConsent: false,
    developerMode: false,
  };
}

export function clampVolume(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(100, Math.max(0, Math.round(value)));
}

export function sanitizeSettings(
  raw: unknown,
  prefersReducedMotion = false
): AppSettings {
  const defaults = createDefaultSettings(prefersReducedMotion);
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }
  const record = raw as Record<string, unknown>;

  const dioramaPalette: DioramaPalette =
    record.dioramaPalette === 'adventure' ||
    record.dioramaPalette === 'dusk' ||
    record.dioramaPalette === 'frost'
      ? record.dioramaPalette
      : defaults.dioramaPalette;

  const textScale: TextScale =
    record.textScale === 'normal' || record.textScale === 'large'
      ? record.textScale
      : defaults.textScale;

  const uiTheme: UiThemeMode =
    record.uiTheme === 'dark' || record.uiTheme === 'light'
      ? record.uiTheme
      : defaults.uiTheme;

  const timeCycleMode: TimeCycleMode =
    record.timeCycleMode === 'auto' || record.timeCycleMode === 'fixed'
      ? record.timeCycleMode
      : defaults.timeCycleMode;

  const weatherMode: WeatherMode =
    record.weatherMode === 'auto' ||
    record.weatherMode === 'clear' ||
    record.weatherMode === 'mist' ||
    record.weatherMode === 'light_rain'
      ? record.weatherMode
      : defaults.weatherMode;

  return {
    reducedMotion:
      typeof record.reducedMotion === 'boolean'
        ? record.reducedMotion
        : defaults.reducedMotion,
    highContrast:
      typeof record.highContrast === 'boolean'
        ? record.highContrast
        : defaults.highContrast,
    textScale,
    uiTheme,
    dioramaPalette,
    timeCycleMode,
    fixedTimeHour: clampTimeHour(record.fixedTimeHour, defaults.fixedTimeHour),
    weatherMode,
    ambientParticlesEnabled:
      typeof record.ambientParticlesEnabled === 'boolean'
        ? record.ambientParticlesEnabled
        : defaults.ambientParticlesEnabled,
    masterVolume: clampVolume(record.masterVolume, defaults.masterVolume),
    musicVolume: clampVolume(record.musicVolume, defaults.musicVolume),
    sfxVolume: clampVolume(record.sfxVolume, defaults.sfxVolume),
    audioMuted:
      typeof record.audioMuted === 'boolean' ? record.audioMuted : defaults.audioMuted,
    telemetryConsent:
      typeof record.telemetryConsent === 'boolean'
        ? record.telemetryConsent
        : defaults.telemetryConsent,
    developerMode:
      typeof record.developerMode === 'boolean'
        ? record.developerMode
        : defaults.developerMode,
  };
}
