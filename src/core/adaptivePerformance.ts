import { QUALITY_PRESETS, type RenderQualityPreset } from './engineBenchmark';

export type AdaptivePerformanceTier = 0 | 1 | 2 | 3;

export interface AdaptivePerformanceConfig {
  readonly preset: RenderQualityPreset;
  readonly devicePixelRatio: number;
  readonly isSoftwareWebGL: boolean;
}

export interface AdaptivePerformanceState {
  readonly tier: AdaptivePerformanceTier;
  readonly emaFrameMs: number;
  readonly downgradeHoldSec: number;
  readonly upgradeHoldSec: number;
  readonly sampleCount: number;
  readonly frameCounter: number;
}

export interface AdaptivePerformanceResolution {
  readonly tier: AdaptivePerformanceTier;
  readonly effectivePixelRatio: number;
  readonly shadowUpdateStride: 1 | 2;
  readonly shadowMapSize: number;
  readonly particleScale: number;
}

const EMA_ALPHA = 0.12;
const MAX_VALID_FRAME_MS = 250;
const DOWNGRADE_HOLD_SEC = 1.8;
const UPGRADE_HOLD_SEC = 3.5;
const UPGRADE_EMA_THRESHOLD_MS = 13.5;

const DOWNGRADE_THRESHOLDS_MS: Readonly<Record<0 | 1 | 2, number>> = {
  0: 18.5,
  1: 19.5,
  2: 22.0,
};

export function createAdaptivePerformanceState(): AdaptivePerformanceState {
  return {
    tier: 0,
    emaFrameMs: 16.0,
    downgradeHoldSec: 0,
    upgradeHoldSec: 0,
    sampleCount: 0,
    frameCounter: 0,
  };
}

/**
 * Advances the deterministic adaptive performance governor by one rendered frame.
 * Pure function (0 DOM / WebGL dependencies) with spike rejection and hysteresis
 * so integrated GPUs stay pinned above 60 FPS without oscillating quality tiers.
 */
export function stepAdaptivePerformanceState(
  state: AdaptivePerformanceState,
  frameDeltaMs: number,
  isSoftwareWebGL: boolean
): AdaptivePerformanceState {
  const nextFrameCounter = state.frameCounter + 1;

  if (isSoftwareWebGL) {
    return {
      ...state,
      tier: 0,
      downgradeHoldSec: 0,
      upgradeHoldSec: 0,
      frameCounter: nextFrameCounter,
    };
  }

  // Reject invalid frames and long pauses (tab switch, zone compilation, debugger break)
  if (
    !Number.isFinite(frameDeltaMs) ||
    frameDeltaMs <= 0 ||
    frameDeltaMs > MAX_VALID_FRAME_MS
  ) {
    return {
      ...state,
      frameCounter: nextFrameCounter,
    };
  }

  const dtSec = Math.min(0.1, frameDeltaMs / 1000);
  const nextSampleCount = state.sampleCount + 1;
  const nextEma =
    state.sampleCount === 0
      ? frameDeltaMs
      : state.emaFrameMs * (1 - EMA_ALPHA) + frameDeltaMs * EMA_ALPHA;

  let nextTier: AdaptivePerformanceTier = state.tier;
  let nextDowngradeHold = state.downgradeHoldSec;
  let nextUpgradeHold = state.upgradeHoldSec;

  if (nextTier < 3) {
    const threshold = DOWNGRADE_THRESHOLDS_MS[nextTier as 0 | 1 | 2];
    if (nextEma > threshold) {
      nextDowngradeHold += dtSec;
      nextUpgradeHold = 0;
      if (nextDowngradeHold >= DOWNGRADE_HOLD_SEC) {
        nextTier = (nextTier + 1) as AdaptivePerformanceTier;
        nextDowngradeHold = 0;
      }
    } else {
      nextDowngradeHold = Math.max(0, nextDowngradeHold - dtSec * 1.5);
    }
  } else {
    nextDowngradeHold = 0;
  }

  if (nextTier > 0 && nextEma < UPGRADE_EMA_THRESHOLD_MS) {
    nextUpgradeHold += dtSec;
    if (nextUpgradeHold >= UPGRADE_HOLD_SEC) {
      nextTier = (nextTier - 1) as AdaptivePerformanceTier;
      nextUpgradeHold = 0;
    }
  } else if (nextTier > 0 && nextEma >= UPGRADE_EMA_THRESHOLD_MS + 1.2) {
    nextUpgradeHold = Math.max(0, nextUpgradeHold - dtSec * 1.5);
  }

  return {
    tier: nextTier,
    emaFrameMs: Number(nextEma.toFixed(3)),
    downgradeHoldSec: Number(nextDowngradeHold.toFixed(3)),
    upgradeHoldSec: Number(nextUpgradeHold.toFixed(3)),
    sampleCount: nextSampleCount,
    frameCounter: nextFrameCounter,
  };
}

/**
 * Resolves effective DPR, shadow update cadence, shadow map resolution, and particle density
 * from the active quality preset + adaptive tier without mutating the user's saved preset.
 */
export function resolveAdaptivePerformance(
  state: AdaptivePerformanceState,
  config: AdaptivePerformanceConfig
): AdaptivePerformanceResolution {
  const presetCfg = QUALITY_PRESETS[config.preset];
  const rawDpr = Math.max(1, config.devicePixelRatio || 1);

  if (config.isSoftwareWebGL) {
    return {
      tier: 0,
      effectivePixelRatio: 1,
      shadowUpdateStride: 1,
      shadowMapSize: 0,
      particleScale: 0.45,
    };
  }

  const presetBaseDpr =
    config.preset === 'high'
      ? Math.min(rawDpr, 2)
      : config.preset === 'medium'
        ? Math.min(rawDpr, 1.5)
        : Math.min(rawDpr, 1) / Math.max(1, presetCfg.hardwareScaling);

  let dprCap = presetBaseDpr;
  let shadowUpdateStride: 1 | 2 = 1;
  let shadowMapSize = presetCfg.enableShadows ? presetCfg.shadowMapSize : 0;
  let particleScale = 1.0;

  if (state.tier === 1) {
    dprCap = Math.min(presetBaseDpr, config.preset === 'high' ? 1.25 : 1.1);
  } else if (state.tier === 2) {
    dprCap = Math.min(presetBaseDpr, 0.95);
    shadowUpdateStride = 2;
  } else if (state.tier === 3) {
    dprCap = Math.min(presetBaseDpr, 0.85);
    shadowUpdateStride = 2;
    if (shadowMapSize > 1024) {
      shadowMapSize = 1024;
    }
    particleScale = 0.65;
  }

  return {
    tier: state.tier,
    effectivePixelRatio: Number(Math.max(0.7, dprCap).toFixed(3)),
    shadowUpdateStride,
    shadowMapSize,
    particleScale,
  };
}

/**
 * Determines whether the directional shadow map should be re-rendered on the current frame.
 */
export function shouldUpdateShadowMap(
  frameCounter: number,
  stride: 1 | 2,
  forceDirty: boolean
): boolean {
  if (forceDirty || stride <= 1) {
    return true;
  }
  return frameCounter % stride === 0;
}
