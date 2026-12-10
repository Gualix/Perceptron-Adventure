export type DioramaPalette = 'adventure' | 'dusk' | 'frost';
export type TextScale = 'normal' | 'large';
export type UiThemeMode = 'dark' | 'light';

export interface AppSettings {
  readonly reducedMotion: boolean;
  readonly highContrast: boolean;
  readonly textScale: TextScale;
  readonly uiTheme: UiThemeMode;
  readonly dioramaPalette: DioramaPalette;
  readonly masterVolume: number;
  readonly musicVolume: number;
  readonly sfxVolume: number;
  readonly audioMuted: boolean;
  readonly telemetryConsent: boolean;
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
    masterVolume: 75,
    musicVolume: 65,
    sfxVolume: 80,
    audioMuted: false,
    telemetryConsent: false,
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
    masterVolume: clampVolume(record.masterVolume, defaults.masterVolume),
    musicVolume: clampVolume(record.musicVolume, defaults.musicVolume),
    sfxVolume: clampVolume(record.sfxVolume, defaults.sfxVolume),
    audioMuted:
      typeof record.audioMuted === 'boolean' ? record.audioMuted : defaults.audioMuted,
    telemetryConsent:
      typeof record.telemetryConsent === 'boolean'
        ? record.telemetryConsent
        : defaults.telemetryConsent,
  };
}
