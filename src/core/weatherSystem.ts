/**
 * Pure Procedural Weather & 24-Hour Day/Night Atmosphere Core for PERCEPTRON.
 *
 * Framework-agnostic (0 Three.js, 0 React, 0 DOM):
 * - Continuous 24-hour diurnal cycle (dawn -> day -> golden dusk -> starry moonlight)
 *   with seamless fixed-hour pinning and smooth sun/moon directional handover.
 * - Automatic dynamic weather state machine (`clear` <-> `mist` <-> `light_rain`)
 *   with smooth crossfading and manual overrides.
 * - Contextual particle weight evaluation for forest fireflies and sunlit plaza dust motes.
 * - Indoor rain suppression + muffled interior rain audio weighting.
 */

import type { WorldZoneId } from './worldManifest';

export type TimeCycleMode = 'auto' | 'fixed';
export type WeatherMode = 'auto' | 'clear' | 'mist' | 'light_rain';
export type WeatherCondition = 'clear' | 'mist' | 'light_rain';
export type DiurnalPeriod = 'dawn' | 'day' | 'dusk' | 'night';
export type TimePresetId = 'dawn' | 'noon' | 'dusk' | 'night';

export const VALID_TIME_CYCLE_MODES: readonly TimeCycleMode[] = [
  'auto',
  'fixed',
] as const;

export const VALID_WEATHER_MODES: readonly WeatherMode[] = [
  'auto',
  'clear',
  'mist',
  'light_rain',
] as const;

export const VALID_WEATHER_CONDITIONS: readonly WeatherCondition[] = [
  'clear',
  'mist',
  'light_rain',
] as const;

export const TIME_PRESET_HOURS: Readonly<Record<TimePresetId, number>> = {
  dawn: 6.5,
  noon: 13.0,
  dusk: 18.5,
  night: 22.5,
};

/** Default real-time duration (seconds) for one complete 24-hour in-game cycle. */
export const DEFAULT_DAY_DURATION_SEC = 216; // 9s per in-game hour

export interface AtmospherePreferences {
  readonly timeCycleMode: TimeCycleMode;
  readonly fixedTimeHour: number;
  readonly weatherMode: WeatherMode;
  readonly ambientParticlesEnabled: boolean;
}

export const DEFAULT_ATMOSPHERE_PREFERENCES: AtmospherePreferences = {
  timeCycleMode: 'auto',
  fixedTimeHour: 15.25,
  weatherMode: 'auto',
  ambientParticlesEnabled: true,
};

export interface WeatherSimulationState {
  readonly timeCycleMode: TimeCycleMode;
  readonly timeOfDayHours: number;
  readonly fixedTimeHour: number;
  readonly dayDurationSec: number;
  readonly weatherMode: WeatherMode;
  readonly activeCondition: WeatherCondition;
  readonly targetCondition: WeatherCondition;
  readonly conditionElapsedSec: number;
  readonly conditionDurationSec: number;
  /** Smooth 0..1 atmospheric mist / haze thickness. */
  readonly fogFactor: number;
  /** Smooth 0..1 light rainfall intensity. */
  readonly rainFactor: number;
  /** Smooth 0..1 ambient wind factor (elevated softly during mist & rain). */
  readonly windStrength: number;
  /** Deterministic PRNG state for automatic weather cycle cadence. */
  readonly rngState: number;
}

export interface RGBTuple {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

export interface DiurnalLightingSample {
  readonly timeOfDayHours: number;
  readonly formattedTime: string;
  readonly period: DiurnalPeriod;
  readonly isNight: boolean;
  readonly daylightFactor: number;
  readonly nightFactor: number;
  readonly dawnFactor: number;
  readonly duskFactor: number;
  readonly goldenFactor: number;
  readonly starFactor: number;
  readonly lightDirection: readonly [number, number, number];
  readonly lightPosition: readonly [number, number, number];
  readonly rimPosition: readonly [number, number, number];
  readonly bouncePosition: readonly [number, number, number];
  readonly sunIntensityFactor: number;
  readonly hemiIntensityFactor: number;
  readonly rimIntensity: number;
  readonly bounceIntensity: number;
  readonly skyTop: RGBTuple;
  readonly skyMid: RGBTuple;
  readonly skyBottom: RGBTuple;
  readonly fogColor: RGBTuple;
  readonly sunColor: RGBTuple;
  readonly hemiSky: RGBTuple;
  readonly hemiGround: RGBTuple;
  readonly rimColor: RGBTuple;
  readonly bounceColor: RGBTuple;
  readonly sunGlow: RGBTuple;
}

export interface ZoneAtmosphereContextWeights {
  readonly isIndoor: boolean;
  readonly fireflyBaseWeight: number;
  readonly plazaDustBaseWeight: number;
  readonly rainAllowed: boolean;
}

export interface AtmosphereEvaluation {
  readonly diurnal: DiurnalLightingSample;
  readonly condition: WeatherCondition;
  readonly targetCondition: WeatherCondition;
  readonly fogFactor: number;
  readonly fogDensity: number;
  readonly rainFactor: number;
  readonly visualRainFactor: number;
  readonly windStrength: number;
  readonly cloudDarkenFactor: number;
  readonly fireflyIntensity: number;
  readonly plazaDustIntensity: number;
  readonly rainAudioLevel: number;
  readonly isIndoor: boolean;
  readonly skyTop: RGBTuple;
  readonly skyMid: RGBTuple;
  readonly skyBottom: RGBTuple;
  readonly fogColor: RGBTuple;
  readonly sunColor: RGBTuple;
  readonly hemiSky: RGBTuple;
  readonly hemiGround: RGBTuple;
  readonly rimColor: RGBTuple;
  readonly bounceColor: RGBTuple;
  readonly sunGlow: RGBTuple;
  readonly sunIntensityFactor: number;
  readonly hemiIntensityFactor: number;
  readonly rimIntensity: number;
  readonly bounceIntensity: number;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function hexToRgb(hex: string): RGBTuple {
  const clean = hex.replace('#', '');
  const intVal = Number.parseInt(clean, 16);
  return {
    r: ((intVal >> 16) & 255) / 255,
    g: ((intVal >> 8) & 255) / 255,
    b: (intVal & 255) / 255,
  };
}

function lerpRgb(a: RGBTuple, b: RGBTuple, t: number): RGBTuple {
  const k = clamp01(t);
  return {
    r: lerp(a.r, b.r, k),
    g: lerp(a.g, b.g, k),
    b: lerp(a.b, b.b, k),
  };
}

export function wrapTimeOfDayHours(hours: number): number {
  if (!Number.isFinite(hours)) return 13.5;
  const wrapped = ((hours % 24) + 24) % 24;
  return wrapped >= 24 ? 0 : wrapped;
}

export function clampTimeHour(value: unknown, fallback = 13.5): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  const wrapped = wrapTimeOfDayHours(value);
  return Number(wrapped.toFixed(2));
}

export function formatTimeOfDay(hours: number): string {
  const wrapped = wrapTimeOfDayHours(hours);
  const totalMinutes = Math.floor(wrapped * 60 + 0.0001) % (24 * 60);
  const hh = Math.floor(totalMinutes / 60);
  const mm = totalMinutes % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function classifyDiurnalPeriod(hours: number): DiurnalPeriod {
  const h = wrapTimeOfDayHours(hours);
  if (h >= 5.25 && h < 8.0) return 'dawn';
  if (h >= 8.0 && h < 17.0) return 'day';
  if (h >= 17.0 && h < 20.25) return 'dusk';
  return 'night';
}

function nextLcg(seed: number): { readonly nextSeed: number; readonly unit: number } {
  const nextSeed = (Math.imul(seed >>> 0, 1664525) + 1013904223) >>> 0;
  return { nextSeed, unit: nextSeed / 0xffffffff };
}

function targetFactorsForCondition(condition: WeatherCondition): {
  readonly fog: number;
  readonly rain: number;
  readonly wind: number;
} {
  if (condition === 'mist') {
    return { fog: 0.78, rain: 0.0, wind: 0.34 };
  }
  if (condition === 'light_rain') {
    return { fog: 0.62, rain: 0.86, wind: 0.68 };
  }
  return { fog: 0.0, rain: 0.0, wind: 0.16 };
}

function pickNextAutoCondition(
  current: WeatherCondition,
  rngState: number
): {
  readonly condition: WeatherCondition;
  readonly durationSec: number;
  readonly rngState: number;
} {
  const r1 = nextLcg(rngState);
  const r2 = nextLcg(r1.nextSeed);

  let next: WeatherCondition;
  if (current === 'clear') {
    next = r1.unit < 0.62 ? 'mist' : 'light_rain';
  } else if (current === 'mist') {
    next = r1.unit < 0.56 ? 'light_rain' : 'clear';
  } else {
    next = r1.unit < 0.68 ? 'clear' : 'mist';
  }

  // Natural dwell times: clear lasts slightly longer than light rain
  const baseDur = next === 'clear' ? 56 : next === 'mist' ? 42 : 46;
  const durationSec = Number((baseDur + r2.unit * 26).toFixed(1));
  return { condition: next, durationSec, rngState: r2.nextSeed };
}

export function createInitialWeatherState(
  prefs: Partial<AtmospherePreferences> = {},
  seed = 0x2468ace1,
  dayDurationSec = DEFAULT_DAY_DURATION_SEC
): WeatherSimulationState {
  const merged: AtmospherePreferences = {
    ...DEFAULT_ATMOSPHERE_PREFERENCES,
    ...prefs,
  };
  const initialHour = wrapTimeOfDayHours(merged.fixedTimeHour);
  const initialCondition: WeatherCondition =
    merged.weatherMode === 'auto' ? 'clear' : merged.weatherMode;
  const targets = targetFactorsForCondition(initialCondition);

  return {
    timeCycleMode: merged.timeCycleMode,
    timeOfDayHours: initialHour,
    fixedTimeHour: initialHour,
    dayDurationSec: Math.max(24, dayDurationSec),
    weatherMode: merged.weatherMode,
    activeCondition: initialCondition,
    targetCondition: initialCondition,
    conditionElapsedSec: 0,
    conditionDurationSec: initialCondition === 'clear' ? 54 : 44,
    fogFactor: targets.fog,
    rainFactor: targets.rain,
    windStrength: targets.wind,
    rngState: seed >>> 0,
  };
}

export function applyAtmospherePreferences(
  state: WeatherSimulationState,
  patch: Partial<AtmospherePreferences>,
  snapTransition = false
): WeatherSimulationState {
  const nextTimeMode = patch.timeCycleMode ?? state.timeCycleMode;
  const nextFixedHour =
    patch.fixedTimeHour !== undefined
      ? wrapTimeOfDayHours(patch.fixedTimeHour)
      : state.fixedTimeHour;
  const nextTimeOfDay =
    nextTimeMode === 'fixed'
      ? nextFixedHour
      : patch.fixedTimeHour !== undefined && state.timeCycleMode === 'fixed'
        ? nextFixedHour
        : state.timeOfDayHours;

  const nextWeatherMode = patch.weatherMode ?? state.weatherMode;
  const nextTarget: WeatherCondition =
    nextWeatherMode === 'auto' ? state.targetCondition : nextWeatherMode;
  const targets = targetFactorsForCondition(nextTarget);

  return {
    ...state,
    timeCycleMode: nextTimeMode,
    fixedTimeHour: nextFixedHour,
    timeOfDayHours: nextTimeOfDay,
    weatherMode: nextWeatherMode,
    targetCondition: nextTarget,
    activeCondition: snapTransition ? nextTarget : state.activeCondition,
    conditionElapsedSec:
      nextWeatherMode !== state.weatherMode ? 0 : state.conditionElapsedSec,
    fogFactor: snapTransition ? targets.fog : state.fogFactor,
    rainFactor: snapTransition ? targets.rain : state.rainFactor,
    windStrength: snapTransition ? targets.wind : state.windStrength,
  };
}

export function stepWeatherState(
  state: WeatherSimulationState,
  dtSeconds: number,
  reducedMotion: boolean
): WeatherSimulationState {
  const dt = clamp(dtSeconds, 0, 0.25);

  let nextTimeOfDay = state.timeOfDayHours;
  if (state.timeCycleMode === 'fixed') {
    nextTimeOfDay = state.fixedTimeHour;
  } else if (!reducedMotion && dt > 0) {
    nextTimeOfDay = wrapTimeOfDayHours(
      state.timeOfDayHours + (dt / state.dayDurationSec) * 24
    );
  }

  let targetCondition = state.targetCondition;
  let conditionElapsedSec = state.conditionElapsedSec;
  let conditionDurationSec = state.conditionDurationSec;
  let rngState = state.rngState;

  if (state.weatherMode === 'auto') {
    if (!reducedMotion && dt > 0) {
      conditionElapsedSec += dt;
      if (conditionElapsedSec >= conditionDurationSec) {
        const picked = pickNextAutoCondition(targetCondition, rngState);
        targetCondition = picked.condition;
        conditionDurationSec = picked.durationSec;
        conditionElapsedSec = 0;
        rngState = picked.rngState;
      }
    }
  } else {
    targetCondition = state.weatherMode;
  }

  const targets = targetFactorsForCondition(targetCondition);

  // Smooth exponential transition (~5-7s full crossfade in normal motion; immediate snap on reducedMotion manual selection)
  const blendAlpha =
    reducedMotion && state.weatherMode !== 'auto'
      ? 1
      : dt <= 0
        ? 0
        : 1 - Math.exp(-dt * 0.42);

  const fogFactor = lerp(state.fogFactor, targets.fog, blendAlpha);
  const rainFactor = lerp(state.rainFactor, targets.rain, blendAlpha);
  const windStrength = lerp(state.windStrength, targets.wind, blendAlpha);

  const activeCondition: WeatherCondition =
    rainFactor > 0.34 ? 'light_rain' : fogFactor > 0.32 ? 'mist' : 'clear';

  return {
    ...state,
    timeOfDayHours: nextTimeOfDay,
    targetCondition,
    activeCondition,
    conditionElapsedSec,
    conditionDurationSec,
    fogFactor,
    rainFactor,
    windStrength,
    rngState,
  };
}

// Keyframe palette anchors across the 24-hour cycle (matte Low Poly harmonized)
interface DiurnalKeyframe {
  readonly hour: number;
  readonly skyTop: RGBTuple;
  readonly skyMid: RGBTuple;
  readonly skyBottom: RGBTuple;
  readonly fogColor: RGBTuple;
  readonly sunColor: RGBTuple;
  readonly hemiSky: RGBTuple;
  readonly hemiGround: RGBTuple;
  readonly rimColor: RGBTuple;
  readonly bounceColor: RGBTuple;
  readonly sunGlow: RGBTuple;
  readonly sunIntensityFactor: number;
  readonly hemiIntensityFactor: number;
  readonly rimIntensity: number;
  readonly bounceIntensity: number;
  readonly starFactor: number;
}

const DIURNAL_KEYFRAMES: readonly DiurnalKeyframe[] = [
  {
    hour: 0.0, // Midnight — serene moonlit indigo with soft lavender ground fill
    skyTop: hexToRgb('#10192b'),
    skyMid: hexToRgb('#1d2d47'),
    skyBottom: hexToRgb('#2d4160'),
    fogColor: hexToRgb('#22334d'),
    sunColor: hexToRgb('#b6cdf0'),
    hemiSky: hexToRgb('#5e7aa8'),
    hemiGround: hexToRgb('#24263b'),
    rimColor: hexToRgb('#6c8ec4'),
    bounceColor: hexToRgb('#5e739e'),
    sunGlow: hexToRgb('#cadcf5'),
    sunIntensityFactor: 0.44,
    hemiIntensityFactor: 0.62,
    rimIntensity: 0.34,
    bounceIntensity: 0.16,
    starFactor: 1.0,
  },
  {
    hour: 4.5, // Pre-dawn cool horizon
    skyTop: hexToRgb('#17233b'),
    skyMid: hexToRgb('#2c3c59'),
    skyBottom: hexToRgb('#50546e'),
    fogColor: hexToRgb('#3a445d'),
    sunColor: hexToRgb('#c8d4eb'),
    hemiSky: hexToRgb('#6f84ab'),
    hemiGround: hexToRgb('#2e2f45'),
    rimColor: hexToRgb('#8096bd'),
    bounceColor: hexToRgb('#6e7fa6'),
    sunGlow: hexToRgb('#d6c6d4'),
    sunIntensityFactor: 0.42,
    hemiIntensityFactor: 0.64,
    rimIntensity: 0.3,
    bounceIntensity: 0.18,
    starFactor: 0.72,
  },
  {
    hour: 6.5, // Dawn — rose apricot low sun with plum-lavender shadows & warm amber cloud bounce
    skyTop: hexToRgb('#3e5a85'),
    skyMid: hexToRgb('#ba847b'),
    skyBottom: hexToRgb('#f2b988'),
    fogColor: hexToRgb('#d9b198'),
    sunColor: hexToRgb('#ffc98e'),
    hemiSky: hexToRgb('#ebd5c0'),
    hemiGround: hexToRgb('#6d515e'),
    rimColor: hexToRgb('#eda97e'),
    bounceColor: hexToRgb('#f79e62'),
    sunGlow: hexToRgb('#ffd396'),
    sunIntensityFactor: 0.92,
    hemiIntensityFactor: 0.88,
    rimIntensity: 0.34,
    bounceIntensity: 0.42,
    starFactor: 0.1,
  },
  {
    hour: 9.0, // Crisp golden Cozy morning — honey-cream sun, ochre-amber bounce & lavender shadows
    skyTop: hexToRgb('#4d8ed0'),
    skyMid: hexToRgb('#9cc9ee'),
    skyBottom: hexToRgb('#f7e6c9'),
    fogColor: hexToRgb('#e8e4da'),
    sunColor: hexToRgb('#ffe6a6'),
    hemiSky: hexToRgb('#dcecff'),
    hemiGround: hexToRgb('#988189'),
    rimColor: hexToRgb('#f5b87a'),
    bounceColor: hexToRgb('#f6a85c'),
    sunGlow: hexToRgb('#ffe59e'),
    sunIntensityFactor: 1.16,
    hemiIntensityFactor: 1.08,
    rimIntensity: 0.33,
    bounceIntensity: 0.46,
    starFactor: 0.0,
  },
  {
    hour: 13.0, // Warm Cozy midday — rich honey-gold sun, grazing amber facade bounce & soft lavender shadows
    skyTop: hexToRgb('#4b8ad0'),
    skyMid: hexToRgb('#9ac7ee'),
    skyBottom: hexToRgb('#f7e5c6'),
    fogColor: hexToRgb('#eae6dc'),
    sunColor: hexToRgb('#ffe29e'),
    hemiSky: hexToRgb('#dfeeff'),
    hemiGround: hexToRgb('#9a828a'),
    rimColor: hexToRgb('#f7b97c'),
    bounceColor: hexToRgb('#f5a658'),
    sunGlow: hexToRgb('#ffe49a'),
    sunIntensityFactor: 1.2,
    hemiIntensityFactor: 1.1,
    rimIntensity: 0.32,
    bounceIntensity: 0.48,
    starFactor: 0.0,
  },
  {
    hour: 16.5, // Cozy honey-gold afternoon — deep golden beams & warm ochre-amber facade glow
    skyTop: hexToRgb('#4f80b8'),
    skyMid: hexToRgb('#b6bed4'),
    skyBottom: hexToRgb('#f7d8b0'),
    fogColor: hexToRgb('#ecd6be'),
    sunColor: hexToRgb('#ffd17d'),
    hemiSky: hexToRgb('#ece0d6'),
    hemiGround: hexToRgb('#9c7f85'),
    rimColor: hexToRgb('#f7ad68'),
    bounceColor: hexToRgb('#f79c4c'),
    sunGlow: hexToRgb('#ffd788'),
    sunIntensityFactor: 1.16,
    hemiIntensityFactor: 1.05,
    rimIntensity: 0.36,
    bounceIntensity: 0.52,
    starFactor: 0.0,
  },
  {
    hour: 18.5, // Golden sunset — deep amber reflection & mauve-plum shadow fill
    skyTop: hexToRgb('#39507d'),
    skyMid: hexToRgb('#c4806e'),
    skyBottom: hexToRgb('#f6ab6c'),
    fogColor: hexToRgb('#dfa37c'),
    sunColor: hexToRgb('#ffa958'),
    hemiSky: hexToRgb('#eeb68a'),
    hemiGround: hexToRgb('#734f5c'),
    rimColor: hexToRgb('#f59c64'),
    bounceColor: hexToRgb('#ff8f48'),
    sunGlow: hexToRgb('#ffc372'),
    sunIntensityFactor: 0.95,
    hemiIntensityFactor: 0.88,
    rimIntensity: 0.38,
    bounceIntensity: 0.5,
    starFactor: 0.14,
  },
  {
    hour: 20.25, // Blue-hour twilight
    skyTop: hexToRgb('#1a2744'),
    skyMid: hexToRgb('#39466a'),
    skyBottom: hexToRgb('#695d78'),
    fogColor: hexToRgb('#444b66'),
    sunColor: hexToRgb('#c2b8d9'),
    hemiSky: hexToRgb('#7887ad'),
    hemiGround: hexToRgb('#333048'),
    rimColor: hexToRgb('#8a98c7'),
    bounceColor: hexToRgb('#7c76a3'),
    sunGlow: hexToRgb('#cfbdd6'),
    sunIntensityFactor: 0.48,
    hemiIntensityFactor: 0.68,
    rimIntensity: 0.36,
    bounceIntensity: 0.21,
    starFactor: 0.78,
  },
  {
    hour: 22.0, // Clear starlit night
    skyTop: hexToRgb('#111b2e'),
    skyMid: hexToRgb('#1f304c'),
    skyBottom: hexToRgb('#304463'),
    fogColor: hexToRgb('#243550'),
    sunColor: hexToRgb('#b8cff2'),
    hemiSky: hexToRgb('#607da8'),
    hemiGround: hexToRgb('#25273d'),
    rimColor: hexToRgb('#6e90c7'),
    bounceColor: hexToRgb('#6075a1'),
    sunGlow: hexToRgb('#cddff7'),
    sunIntensityFactor: 0.45,
    hemiIntensityFactor: 0.63,
    rimIntensity: 0.35,
    bounceIntensity: 0.17,
    starFactor: 0.98,
  },
  {
    hour: 24.0, // Seamless wrap to midnight
    skyTop: hexToRgb('#10192b'),
    skyMid: hexToRgb('#1d2d47'),
    skyBottom: hexToRgb('#2d4160'),
    fogColor: hexToRgb('#22334d'),
    sunColor: hexToRgb('#b6cdf0'),
    hemiSky: hexToRgb('#5e7aa8'),
    hemiGround: hexToRgb('#24263b'),
    rimColor: hexToRgb('#6c8ec4'),
    bounceColor: hexToRgb('#5e739e'),
    sunGlow: hexToRgb('#cadcf5'),
    sunIntensityFactor: 0.44,
    hemiIntensityFactor: 0.62,
    rimIntensity: 0.34,
    bounceIntensity: 0.16,
    starFactor: 1.0,
  },
];

// Atmospheric weather tint targets (pastel Cozy haze — never cold slate grey)
const MIST_SKY_TOP = hexToRgb('#7c99ba');
const MIST_SKY_MID = hexToRgb('#b3c7db');
const MIST_SKY_BOTTOM = hexToRgb('#eae5dc');
const MIST_FOG = hexToRgb('#dfdcd5');

const MIST_NIGHT_SKY_TOP = hexToRgb('#1c2a3d');
const MIST_NIGHT_SKY_MID = hexToRgb('#2d3f54');
const MIST_NIGHT_SKY_BOTTOM = hexToRgb('#3d5166');
const MIST_NIGHT_FOG = hexToRgb('#314459');

const RAIN_SKY_TOP = hexToRgb('#5a728c');
const RAIN_SKY_MID = hexToRgb('#869bb0');
const RAIN_SKY_BOTTOM = hexToRgb('#bcc6cf');
const RAIN_FOG = hexToRgb('#aebbc6');
const RAIN_SUN = hexToRgb('#d8e2ec');

const RAIN_NIGHT_SKY_TOP = hexToRgb('#131d2b');
const RAIN_NIGHT_SKY_MID = hexToRgb('#1f2d3e');
const RAIN_NIGHT_SKY_BOTTOM = hexToRgb('#2c3c4f');
const RAIN_NIGHT_FOG = hexToRgb('#243344');

export function evaluateDiurnalLighting(hours: number): DiurnalLightingSample {
  const h = wrapTimeOfDayHours(hours);

  // Locate surrounding keyframes
  let prev = DIURNAL_KEYFRAMES[0]!;
  let next = DIURNAL_KEYFRAMES[DIURNAL_KEYFRAMES.length - 1]!;
  for (let i = 0; i < DIURNAL_KEYFRAMES.length - 1; i += 1) {
    const a = DIURNAL_KEYFRAMES[i]!;
    const b = DIURNAL_KEYFRAMES[i + 1]!;
    if (h >= a.hour && h <= b.hour) {
      prev = a;
      next = b;
      break;
    }
  }
  const span = Math.max(0.0001, next.hour - prev.hour);
  const rawT = clamp01((h - prev.hour) / span);
  const t = rawT * rawT * (3 - 2 * rawT); // smoothstep C1 continuity

  // Sun arc active between 05:30 and 19:45; Moon arc active overnight (19:45 -> 05:30)
  const isNight = h < 5.5 || h >= 19.75;
  const daylightFactor = smoothstep(5.2, 7.6, h) * (1 - smoothstep(18.0, 20.1, h));
  const nightFactor = clamp01(1 - daylightFactor);
  const dawnFactor = smoothstep(4.8, 6.4, h) * (1 - smoothstep(6.6, 8.6, h));
  const duskFactor = smoothstep(16.8, 18.5, h) * (1 - smoothstep(18.7, 20.4, h));
  const goldenFactor = clamp01(Math.max(dawnFactor * 0.9, duskFactor));

  let elevationDeg: number;
  let azimuthDeg: number;
  if (!isNight) {
    // Cozy afternoon-kissed European-village sun arc (~15° -> ~42.5° -> ~15°) so honey-gold beams rake across vertical facades & eaves
    const dayArc = clamp01((h - 5.5) / (19.75 - 5.5));
    elevationDeg = 15 + Math.sin(dayArc * Math.PI) * 27.5;
    azimuthDeg = lerp(74, -68, dayArc);
  } else {
    // Moon rises calmly at 19:45, arches overhead around 00:40, sets gently at 05:30
    const nightHour = h >= 19.75 ? h - 19.75 : h + (24 - 19.75);
    const nightArc = clamp01(nightHour / 9.75);
    elevationDeg = 18 + Math.sin(nightArc * Math.PI) * 38; // 18° -> 56° -> 18°
    azimuthDeg = lerp(58, -54, nightArc);
  }

  const elevRad = (elevationDeg * Math.PI) / 180;
  const azimRad = (azimuthDeg * Math.PI) / 180;

  const dirX = Math.cos(elevRad) * Math.sin(azimRad);
  const dirY = Math.sin(elevRad);
  const dirZ = Math.cos(elevRad) * Math.cos(azimRad);

  const radius = 36;
  const rimRadius = 26;

  return {
    timeOfDayHours: h,
    formattedTime: formatTimeOfDay(h),
    period: classifyDiurnalPeriod(h),
    isNight,
    daylightFactor,
    nightFactor,
    dawnFactor,
    duskFactor,
    goldenFactor,
    starFactor: lerp(prev.starFactor, next.starFactor, t),
    lightDirection: [dirX, dirY, dirZ],
    lightPosition: [dirX * radius, Math.max(8.5, dirY * radius), dirZ * radius],
    rimPosition: [-dirX * rimRadius, lerp(12.0, 8.2, goldenFactor), -dirZ * rimRadius],
    bouncePosition: [-dirX * 23, -8.6, -dirZ * 23],
    sunIntensityFactor: lerp(prev.sunIntensityFactor, next.sunIntensityFactor, t),
    hemiIntensityFactor: lerp(prev.hemiIntensityFactor, next.hemiIntensityFactor, t),
    rimIntensity: lerp(prev.rimIntensity, next.rimIntensity, t),
    bounceIntensity: lerp(prev.bounceIntensity, next.bounceIntensity, t),
    skyTop: lerpRgb(prev.skyTop, next.skyTop, t),
    skyMid: lerpRgb(prev.skyMid, next.skyMid, t),
    skyBottom: lerpRgb(prev.skyBottom, next.skyBottom, t),
    fogColor: lerpRgb(prev.fogColor, next.fogColor, t),
    sunColor: lerpRgb(prev.sunColor, next.sunColor, t),
    hemiSky: lerpRgb(prev.hemiSky, next.hemiSky, t),
    hemiGround: lerpRgb(prev.hemiGround, next.hemiGround, t),
    rimColor: lerpRgb(prev.rimColor, next.rimColor, t),
    bounceColor: lerpRgb(prev.bounceColor, next.bounceColor, t),
    sunGlow: lerpRgb(prev.sunGlow, next.sunGlow, t),
  };
}

export function resolveZoneAtmosphereWeights(options: {
  readonly zoneId?: WorldZoneId;
  readonly biome?: string;
}): ZoneAtmosphereContextWeights {
  if (options.zoneId === 'aldea_brisa_casa') {
    return {
      isIndoor: true,
      fireflyBaseWeight: 0,
      plazaDustBaseWeight: 0.42, // Subtle warm interior sunbeam motes only
      rainAllowed: false,
    };
  }
  if (options.zoneId === 'bosque_datos') {
    return {
      isIndoor: false,
      fireflyBaseWeight: 1.0,
      plazaDustBaseWeight: 0.22,
      rainAllowed: true,
    };
  }
  if (options.zoneId === 'sendero_cristales') {
    return {
      isIndoor: false,
      fireflyBaseWeight: 0.88,
      plazaDustBaseWeight: 0.34,
      rainAllowed: true,
    };
  }
  if (options.zoneId === 'aldea_brisa_plaza') {
    return {
      isIndoor: false,
      fireflyBaseWeight: 0.46, // Gentle fireflies near river & village trees at night
      plazaDustBaseWeight: 1.0, // Primary sunlit plaza dust motes
      rainAllowed: true,
    };
  }

  // World Studio biomes or other exterior territories
  if (options.biome === 'fractal_garden' || options.biome === 'synaptic_isle') {
    return {
      isIndoor: false,
      fireflyBaseWeight: 0.95,
      plazaDustBaseWeight: 0.55,
      rainAllowed: true,
    };
  }
  if (options.biome === 'breeze_plaza') {
    return {
      isIndoor: false,
      fireflyBaseWeight: 0.65,
      plazaDustBaseWeight: 0.95,
      rainAllowed: true,
    };
  }
  return {
    isIndoor: false,
    fireflyBaseWeight: 0.62,
    plazaDustBaseWeight: 0.72,
    rainAllowed: true,
  };
}

export function evaluateWorldAtmosphere(
  state: WeatherSimulationState,
  options: {
    readonly zoneId?: WorldZoneId;
    readonly biome?: string;
    readonly ambientParticlesEnabled: boolean;
    readonly baseFogDensity?: number;
  }
): AtmosphereEvaluation {
  const diurnal = evaluateDiurnalLighting(state.timeOfDayHours);
  const zoneWeights = resolveZoneAtmosphereWeights(options);

  const fogFactor = clamp01(state.fogFactor);
  const rainFactor = clamp01(state.rainFactor);
  const visualRainFactor = zoneWeights.rainAllowed ? rainFactor : 0;
  const windStrength = clamp01(state.windStrength);

  // Weather sky & fog tinting respects day/night luminance
  const mistTop = lerpRgb(MIST_SKY_TOP, MIST_NIGHT_SKY_TOP, diurnal.nightFactor);
  const mistMid = lerpRgb(MIST_SKY_MID, MIST_NIGHT_SKY_MID, diurnal.nightFactor);
  const mistBot = lerpRgb(MIST_SKY_BOTTOM, MIST_NIGHT_SKY_BOTTOM, diurnal.nightFactor);
  const mistFog = lerpRgb(MIST_FOG, MIST_NIGHT_FOG, diurnal.nightFactor);

  const rainTop = lerpRgb(RAIN_SKY_TOP, RAIN_NIGHT_SKY_TOP, diurnal.nightFactor);
  const rainMid = lerpRgb(RAIN_SKY_MID, RAIN_NIGHT_SKY_MID, diurnal.nightFactor);
  const rainBot = lerpRgb(RAIN_SKY_BOTTOM, RAIN_NIGHT_SKY_BOTTOM, diurnal.nightFactor);
  const rainFog = lerpRgb(RAIN_FOG, RAIN_NIGHT_FOG, diurnal.nightFactor);

  let skyTop = lerpRgb(diurnal.skyTop, mistTop, fogFactor * 0.52);
  let skyMid = lerpRgb(diurnal.skyMid, mistMid, fogFactor * 0.58);
  let skyBottom = lerpRgb(diurnal.skyBottom, mistBot, fogFactor * 0.64);
  let fogColor = lerpRgb(diurnal.fogColor, mistFog, fogFactor * 0.7);

  skyTop = lerpRgb(skyTop, rainTop, rainFactor * 0.66);
  skyMid = lerpRgb(skyMid, rainMid, rainFactor * 0.64);
  skyBottom = lerpRgb(skyBottom, rainBot, rainFactor * 0.58);
  fogColor = lerpRgb(fogColor, rainFog, rainFactor * 0.62);

  const sunColor = lerpRgb(
    diurnal.sunColor,
    RAIN_SUN,
    rainFactor * 0.45 + fogFactor * 0.16
  );
  const hemiSky = lerpRgb(diurnal.hemiSky, mistMid, fogFactor * 0.35 + rainFactor * 0.38);
  const hemiGround = lerpRgb(diurnal.hemiGround, rainFog, rainFactor * 0.22);
  const rimColor = lerpRgb(diurnal.rimColor, mistBot, fogFactor * 0.28);
  const bounceColor = lerpRgb(
    diurnal.bounceColor,
    mistBot,
    clamp01(fogFactor * 0.32 + rainFactor * 0.42)
  );
  const sunGlow = lerpRgb(
    diurnal.sunGlow,
    mistBot,
    clamp01(fogFactor * 0.5 + rainFactor * 0.65)
  );

  // Soften direct sunlight contrast slightly during mist & light rain while keeping scene readable
  const overcastDamp = 1 - fogFactor * 0.16 - rainFactor * 0.32;
  const sunIntensityFactor = Math.max(0.24, diurnal.sunIntensityFactor * overcastDamp);
  const hemiIntensityFactor =
    diurnal.hemiIntensityFactor * (1 + fogFactor * 0.08 - rainFactor * 0.06);
  const rimIntensity = diurnal.rimIntensity * (1 - rainFactor * 0.25);
  const bounceIntensity = diurnal.bounceIntensity * (1 - rainFactor * 0.32);

  // Exponential fog density: luminous clear horizon -> pastel valley mist -> soft rain veil
  // Kept gentle enough so distant 95-125 m 3D alpine peaks never flatten into solid grey triangles
  const baseFog = options.baseFogDensity ?? 0.0024;
  const mistBoost = fogFactor * 0.0046;
  const rainFogBoost = rainFactor * 0.0034;
  const fogDensity = zoneWeights.isIndoor ? baseFog : baseFog + mistBoost + rainFogBoost;

  // Forest fireflies bloom gently at dusk & night, dampened during heavy rain
  const twilightBloom = clamp01(
    diurnal.nightFactor * 0.92 + diurnal.duskFactor * 0.85 + diurnal.dawnFactor * 0.48
  );
  // In magical forest zones keep a subtle fairy-glade baseline even in late afternoon shade
  const forestDayBaseline = zoneWeights.fireflyBaseWeight >= 0.85 ? 0.24 : 0.0;
  const rawFirefly =
    zoneWeights.fireflyBaseWeight *
    Math.max(forestDayBaseline, twilightBloom) *
    (1 - rainFactor * 0.68);
  const fireflyIntensity = options.ambientParticlesEnabled ? clamp01(rawFirefly) : 0;

  // Plaza dust motes float lazily in sunlight & golden hour, settling when rain falls or deep night arrives
  const sunlitDustWindow = clamp01(
    diurnal.daylightFactor * 0.82 + diurnal.goldenFactor * 0.95
  );
  const rawDust =
    zoneWeights.plazaDustBaseWeight *
    Math.max(0.14, sunlitDustWindow) *
    (1 - rainFactor * 0.88) *
    (1 - diurnal.nightFactor * 0.62);
  const plazaDustIntensity = options.ambientParticlesEnabled ? clamp01(rawDust) : 0;

  const cloudDarkenFactor = clamp01(fogFactor * 0.22 + rainFactor * 0.54);

  return {
    diurnal,
    condition: state.activeCondition,
    targetCondition: state.targetCondition,
    fogFactor,
    fogDensity,
    rainFactor,
    visualRainFactor,
    windStrength,
    cloudDarkenFactor,
    fireflyIntensity,
    plazaDustIntensity,
    rainAudioLevel: rainFactor,
    isIndoor: zoneWeights.isIndoor,
    skyTop,
    skyMid,
    skyBottom,
    fogColor,
    sunColor,
    hemiSky,
    hemiGround,
    rimColor,
    bounceColor,
    sunGlow,
    sunIntensityFactor,
    hemiIntensityFactor,
    rimIntensity,
    bounceIntensity,
  };
}
