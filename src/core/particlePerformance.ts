/**
 * Pure Rolling-FPS Adaptive Particle Density & Performance Governor.
 *
 * Shared cleanly between the 2D Archipelago backdrop canvas and the 3D floating
 * islands weather/ambient particle system so both maintain smooth frame pacing
 * across desktop GPUs, mobile devices, and software WebGL without visual popping.
 */

export type ParticleDensityTier = 'high' | 'balanced' | 'performance' | 'minimal';

export interface ParticlePerformanceConfig {
  readonly isMobileViewport?: boolean;
  readonly isSoftwareWebGL?: boolean;
  readonly reducedMotion?: boolean;
}

export interface ParticlePerformanceState {
  readonly tier: ParticleDensityTier;
  /** Rolling exponentially-smoothed frame delta in milliseconds. */
  readonly emaFrameMs: number;
  /** Smoothed current density multiplier (0.25..1.0) lerped toward tier target. */
  readonly densityScale: number;
  /** Recommended canvas pixel-ratio cap for the current tier. */
  readonly maxDpr: number;
  /** Consecutive milliseconds spent outside the current tier thresholds. */
  readonly downgradePressureMs: number;
  readonly upgradePressureMs: number;
  readonly sampleCount: number;
}

export const TIER_DENSITY_MULTIPLIER: Readonly<Record<ParticleDensityTier, number>> = {
  high: 1.0,
  balanced: 0.75,
  performance: 0.48,
  minimal: 0.25,
};

export const TIER_MAX_DPR: Readonly<Record<ParticleDensityTier, number>> = {
  high: 1.75,
  balanced: 1.5,
  performance: 1.25,
  minimal: 1.0,
};

const TIER_ORDER: readonly ParticleDensityTier[] = [
  'high',
  'balanced',
  'performance',
  'minimal',
];

/**
 * Hysteresis thresholds (ms per frame):
 * - Downgrade quickly if average frame time exceeds threshold (~44 FPS -> balanced, ~33 FPS -> performance, ~24 FPS -> minimal)
 * - Upgrade conservatively only when sustained smooth headroom is confirmed
 */
const DOWNGRADE_MS: Readonly<Record<ParticleDensityTier, number>> = {
  high: 22.5, // < ~44 FPS
  balanced: 30.0, // < ~33 FPS
  performance: 42.0, // < ~24 FPS
  minimal: Number.POSITIVE_INFINITY,
};

const UPGRADE_MS: Readonly<Record<ParticleDensityTier, number>> = {
  high: 0,
  balanced: 17.8, // > ~56 FPS
  performance: 21.5, // > ~46 FPS
  minimal: 28.0, // > ~35 FPS
};

const DOWNGRADE_HOLD_MS = 850;
const UPGRADE_HOLD_MS = 2600;

export function resolveInitialParticleTier(
  config: ParticlePerformanceConfig = {}
): ParticleDensityTier {
  if (config.reducedMotion) {
    return 'minimal';
  }
  if (config.isSoftwareWebGL) {
    return 'performance';
  }
  if (config.isMobileViewport) {
    return 'balanced';
  }
  return 'high';
}

export function createParticlePerformanceState(
  config: ParticlePerformanceConfig = {}
): ParticlePerformanceState {
  const tier = resolveInitialParticleTier(config);
  return {
    tier,
    emaFrameMs: 16.67,
    densityScale: TIER_DENSITY_MULTIPLIER[tier],
    maxDpr: TIER_MAX_DPR[tier],
    downgradePressureMs: 0,
    upgradePressureMs: 0,
    sampleCount: 0,
  };
}

/**
 * Advances the rolling frame-time governor by one frame delta (in milliseconds).
 * Ignores huge tab-switch spikes (> 250ms) so waking a background tab never triggers
 * a false downgrade.
 */
export function stepParticlePerformanceState(
  state: ParticlePerformanceState,
  rawFrameDeltaMs: number,
  config: ParticlePerformanceConfig = {}
): ParticlePerformanceState {
  if (config.reducedMotion) {
    return {
      ...state,
      tier: 'minimal',
      densityScale: TIER_DENSITY_MULTIPLIER.minimal,
      maxDpr: TIER_MAX_DPR.minimal,
      downgradePressureMs: 0,
      upgradePressureMs: 0,
    };
  }

  if (
    !Number.isFinite(rawFrameDeltaMs) ||
    rawFrameDeltaMs <= 0 ||
    rawFrameDeltaMs > 250
  ) {
    return state;
  }

  const clampedDelta = Math.max(4, Math.min(120, rawFrameDeltaMs));
  const alpha = state.sampleCount < 10 ? 0.24 : 0.085;
  const emaFrameMs = state.emaFrameMs + (clampedDelta - state.emaFrameMs) * alpha;

  const maxAllowedTierIndex = config.isSoftwareWebGL
    ? 2 // cap at 'performance'
    : config.isMobileViewport
      ? 1 // cap at 'balanced' on mobile viewports for thermal/battery headroom
      : 0; // 'high'

  let tierIdx = Math.max(maxAllowedTierIndex, TIER_ORDER.indexOf(state.tier));
  let downgradePressureMs = state.downgradePressureMs;
  let upgradePressureMs = state.upgradePressureMs;

  const currentTier = TIER_ORDER[tierIdx]!;
  if (emaFrameMs > DOWNGRADE_MS[currentTier] && tierIdx < TIER_ORDER.length - 1) {
    downgradePressureMs += clampedDelta;
    upgradePressureMs = Math.max(0, upgradePressureMs - clampedDelta * 2);
    if (downgradePressureMs >= DOWNGRADE_HOLD_MS) {
      tierIdx += 1;
      downgradePressureMs = 0;
      upgradePressureMs = 0;
    }
  } else if (emaFrameMs < UPGRADE_MS[currentTier] && tierIdx > maxAllowedTierIndex) {
    upgradePressureMs += clampedDelta;
    downgradePressureMs = Math.max(0, downgradePressureMs - clampedDelta * 2);
    if (upgradePressureMs >= UPGRADE_HOLD_MS) {
      tierIdx -= 1;
      upgradePressureMs = 0;
      downgradePressureMs = 0;
    }
  } else {
    downgradePressureMs = Math.max(0, downgradePressureMs - clampedDelta * 0.75);
    upgradePressureMs = Math.max(0, upgradePressureMs - clampedDelta * 0.75);
  }

  const nextTier = TIER_ORDER[tierIdx]!;
  const targetScale = TIER_DENSITY_MULTIPLIER[nextTier];
  // Smoothly lerp density scale so particle counts ease gracefully without sudden pops
  const blend = 1 - Math.exp(-clampedDelta * 0.0045);
  const densityScale =
    Math.abs(targetScale - state.densityScale) < 0.004
      ? targetScale
      : state.densityScale + (targetScale - state.densityScale) * blend;

  return {
    tier: nextTier,
    emaFrameMs,
    densityScale: Math.max(0.2, Math.min(1, densityScale)),
    maxDpr: TIER_MAX_DPR[nextTier],
    downgradePressureMs,
    upgradePressureMs,
    sampleCount: state.sampleCount + 1,
  };
}

export function estimateEffectiveFps(state: ParticlePerformanceState): number {
  if (state.emaFrameMs <= 0.1) return 60;
  return Math.max(1, Math.min(144, Math.round(1000 / state.emaFrameMs)));
}
