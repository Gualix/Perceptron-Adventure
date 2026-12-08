export type SolarCycleMode = 'auto' | 'manual';

export interface SolarCycleState {
  readonly mode: SolarCycleMode;
  /** Normalized solar transition phase in [0, 1]: 0 = sunny noon, 1 = golden sunset. */
  readonly phase: number;
  /** Internal smooth oscillator clock (seconds) for seamless auto <-> manual handoff. */
  readonly cycleClockSec: number;
  /** Full round-trip noon -> golden sunset -> noon duration in seconds. */
  readonly cycleDurationSec: number;
}

export interface SolarLightingSample {
  /** Normalized solar phase in [0, 1] (0 = sunny noon, 1 = golden sunset). */
  readonly phase: number;
  /** Smooth S-curve golden-hour blend factor in [0, 1]. */
  readonly goldenFactor: number;
  /** Sun elevation angle above the horizon in degrees (64 deg noon -> 16 deg golden sunset). */
  readonly sunElevationDeg: number;
  /** Sun azimuth angle in radians sweeping from SE toward WSW. */
  readonly sunAzimuthRad: number;
  /** Unit vector pointing toward the sun [x, y, z]. */
  readonly sunDirection: readonly [number, number, number];
  /** World-space directional light position [x, y, z] sized for crisp shadow coverage. */
  readonly sunPosition: readonly [number, number, number];
  /** World-space counter-fill rim light position [x, y, z] opposite the sun. */
  readonly rimPosition: readonly [number, number, number];
  /** Multiplier applied to base directional sun intensity. */
  readonly sunIntensityFactor: number;
  /** Multiplier applied to base hemisphere fill intensity. */
  readonly hemiIntensityFactor: number;
  /** Target rim light intensity (rises during golden sunset to separate silhouettes). */
  readonly rimIntensity: number;
  /** Warm amber shift for directional sunlight in [0, 1]. */
  readonly sunWarmth: number;
  /** Golden horizon sky/fog shift in [0, 1]. */
  readonly skyWarmth: number;
}

export const DEFAULT_SOLAR_CYCLE_DURATION_SEC = 76;

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function smoothstep01(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

function phaseToClockSec(phase: number, durationSec: number): number {
  const clamped = clamp01(phase);
  // Inverse of phase = 0.5 - 0.5 * cos(2 * PI * clock / duration) on [0, duration/2]
  const angle = Math.acos(Math.max(-1, Math.min(1, 1 - clamped * 2)));
  return (angle / (Math.PI * 2)) * durationSec;
}

export function createInitialSolarCycleState(
  mode: SolarCycleMode = 'auto',
  initialPhase = 0.14,
  cycleDurationSec = DEFAULT_SOLAR_CYCLE_DURATION_SEC
): SolarCycleState {
  const phase = clamp01(initialPhase);
  const safeDuration = Math.max(10, cycleDurationSec);
  return {
    mode,
    phase,
    cycleClockSec: phaseToClockSec(phase, safeDuration),
    cycleDurationSec: safeDuration,
  };
}

export function stepSolarCycleState(
  state: SolarCycleState,
  dtSec: number,
  reducedMotion: boolean
): SolarCycleState {
  if (state.mode !== 'auto' || reducedMotion || dtSec <= 0) {
    return state;
  }
  const safeDt = Math.min(0.25, dtSec);
  const nextClock = (state.cycleClockSec + safeDt) % state.cycleDurationSec;
  const angle = (nextClock / state.cycleDurationSec) * Math.PI * 2;
  const nextPhase = clamp01(0.5 - 0.5 * Math.cos(angle));
  return {
    ...state,
    phase: nextPhase,
    cycleClockSec: nextClock,
  };
}

export function setSolarCycleManualPhase(
  state: SolarCycleState,
  phase: number
): SolarCycleState {
  const clamped = clamp01(phase);
  return {
    ...state,
    mode: 'manual',
    phase: clamped,
    cycleClockSec: phaseToClockSec(clamped, state.cycleDurationSec),
  };
}

export function setSolarCycleMode(
  state: SolarCycleState,
  mode: SolarCycleMode
): SolarCycleState {
  if (state.mode === mode) {
    return state;
  }
  return {
    ...state,
    mode,
    cycleClockSec: phaseToClockSec(state.phase, state.cycleDurationSec),
  };
}

/**
 * Pure deterministic solar rig evaluator. Sweeps smoothly from sunny noon (high elevation,
 * bright crisp light) to golden sunset (low raking amber angle that sculpts Low Poly grass
 * micro-relief, 3D turf mounds, and beveled flagstones with long warm shadows).
 */
export function evaluateSolarLighting(phase: number): SolarLightingSample {
  const clampedPhase = clamp01(phase);
  const goldenFactor = smoothstep01(clampedPhase);

  // Noon: 64° crisp overhead-angled sunlight -> Golden sunset: 16° dramatic raking light
  const sunElevationDeg = 64 - goldenFactor * 48;
  const elRad = (sunElevationDeg * Math.PI) / 180;

  // Azimuth sweeps smoothly from East-Southeast (0.64 rad) toward West-Southwest (2.12 rad)
  const sunAzimuthRad = 0.64 + clampedPhase * 1.48;
  const horiz = Math.cos(elRad);
  const dx = Math.cos(sunAzimuthRad) * horiz;
  const dy = Math.sin(elRad);
  const dz = Math.sin(sunAzimuthRad) * horiz;

  // Keep directional light radius at 36 m so the shadow frustum stays crisp around Aldea Brisa
  const sunRadius = 36;
  const sunPosition: readonly [number, number, number] = [
    dx * sunRadius,
    dy * sunRadius,
    dz * sunRadius,
  ];
  const rimPosition: readonly [number, number, number] = [
    -dx * 22,
    Math.max(8.5, 13.5 - goldenFactor * 3.5),
    -dz * 22,
  ];

  // Intensity stays luminous across the arc with a rich golden boost at ~0.65 and warm finish at 1.0
  const sunIntensityFactor =
    1.08 - goldenFactor * 0.06 + Math.sin(goldenFactor * Math.PI) * 0.08;
  const hemiIntensityFactor = 1.04 - goldenFactor * 0.16;
  const rimIntensity = 0.24 + goldenFactor * 0.24;

  // Warmth builds progressively into golden sunset
  const sunWarmth = Math.pow(goldenFactor, 1.15);
  const skyWarmth = Math.pow(goldenFactor, 1.25);

  return {
    phase: clampedPhase,
    goldenFactor,
    sunElevationDeg,
    sunAzimuthRad,
    sunDirection: [dx, dy, dz],
    sunPosition,
    rimPosition,
    sunIntensityFactor,
    hemiIntensityFactor,
    rimIntensity,
    sunWarmth,
    skyWarmth,
  };
}
