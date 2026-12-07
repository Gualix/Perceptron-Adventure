/**
 * Pure E08 3D technical benchmark rules, quality presets, and frame-time statistics
 * (PLAN_MAESTRO_PERCEPTRON.md §6 and §10). Zero Babylon/DOM/React imports.
 */

import type { AssetSourceMode, LodTier } from './assetRegistry';

export type RenderQualityPreset = 'low' | 'medium' | 'high';

export interface QualityPresetConfig {
  readonly id: RenderQualityPreset;
  readonly hardwareScaling: number;
  readonly treeInstances: number;
  readonly bushInstances: number;
  readonly rockInstances: number;
  readonly flowerInstances: number;
  readonly pebbleInstances: number;
  readonly cloudInstances: number;
  readonly moteInstances: number;
  readonly lodMediumDistance: number;
  readonly lodLowDistance: number;
  readonly enableShadows: boolean;
  readonly shadowMapSize: number;
  readonly waterAnimated: boolean;
}

export const QUALITY_PRESETS: Readonly<Record<RenderQualityPreset, QualityPresetConfig>> =
  {
    low: {
      id: 'low',
      hardwareScaling: 1.35,
      treeInstances: 24,
      bushInstances: 28,
      rockInstances: 18,
      flowerInstances: 32,
      pebbleInstances: 24,
      cloudInstances: 6,
      moteInstances: 16,
      lodMediumDistance: 22,
      lodLowDistance: 36,
      enableShadows: false,
      shadowMapSize: 0,
      waterAnimated: false,
    },
    medium: {
      id: 'medium',
      hardwareScaling: 1.0,
      treeInstances: 54,
      bushInstances: 72,
      rockInstances: 36,
      flowerInstances: 68,
      pebbleInstances: 48,
      cloudInstances: 10,
      moteInstances: 36,
      lodMediumDistance: 35,
      lodLowDistance: 54,
      enableShadows: true,
      shadowMapSize: 1024,
      waterAnimated: true,
    },
    high: {
      id: 'high',
      hardwareScaling: 0.85,
      treeInstances: 92,
      bushInstances: 120,
      rockInstances: 58,
      flowerInstances: 112,
      pebbleInstances: 72,
      cloudInstances: 14,
      moteInstances: 60,
      lodMediumDistance: 38,
      lodLowDistance: 64,
      enableShadows: true,
      shadowMapSize: 2048,
      waterAnimated: true,
    },
  };

export interface FrameTimeStats {
  readonly sampleCount: number;
  readonly avgFrameMs: number;
  readonly medianFrameMs: number;
  readonly p95FrameMs: number;
  readonly avgFps: number;
  readonly meetsMin30FpsTarget: boolean;
  readonly meets60FpsTarget: boolean;
}

export interface SceneTelemetrySnapshot {
  readonly quality: RenderQualityPreset;
  readonly rendererLabel: string;
  readonly isSoftwareWebGL: boolean;
  readonly webglVersion: string;
  readonly proceduralReady: boolean;
  readonly assetBuildMs: number;
  readonly assetSource: AssetSourceMode;
  readonly activeLodLevel: LodTier;
  readonly activeTriangles: number;
  readonly drawCalls: number;
  readonly totalMeshes: number;
  readonly totalInstances: number;
  readonly gpuGeometries: number;
  readonly gpuTextures: number;
  readonly jsHeapUsedMb: number | null;
  readonly fps: number;
  readonly medianFrameMs: number;
  readonly p95FrameMs: number;
  readonly benchmarkState: 'idle' | 'running' | 'completed';
  readonly benchmarkProgressPct: number;
  readonly lastBenchmarkSummary: FrameTimeStats | null;
}

export const E08_BUDGET_LIMITS = {
  maxDrawCallsMedium: 150,
  maxTrianglesMedium: 300_000,
  targetP95FrameMsMin: 33.3,
  targetP95FrameMsIdeal: 16.7,
} as const;

export function detectSoftwareRendererString(rendererInfo: string): boolean {
  return /(swiftshader|llvmpipe|software|mesa offscreen|microsoft basic render)/i.test(
    rendererInfo
  );
}

export function computePercentile(
  sortedAsc: readonly number[],
  percentile: number
): number {
  if (sortedAsc.length === 0) {
    return 0;
  }
  const clamped = Math.max(0, Math.min(1, percentile));
  const index = Math.min(
    sortedAsc.length - 1,
    Math.max(0, Math.ceil(clamped * sortedAsc.length) - 1)
  );
  return sortedAsc[index];
}

export function computeFrameTimeStats(frameDeltasMs: readonly number[]): FrameTimeStats {
  const valid = frameDeltasMs.filter((v) => Number.isFinite(v) && v > 0 && v < 2000);
  if (valid.length === 0) {
    return {
      sampleCount: 0,
      avgFrameMs: 0,
      medianFrameMs: 0,
      p95FrameMs: 0,
      avgFps: 0,
      meetsMin30FpsTarget: false,
      meets60FpsTarget: false,
    };
  }

  const sorted = [...valid].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const avgFrameMs = sum / sorted.length;
  const medianFrameMs = computePercentile(sorted, 0.5);
  const p95FrameMs = computePercentile(sorted, 0.95);
  const avgFps = avgFrameMs > 0 ? 1000 / avgFrameMs : 0;

  return {
    sampleCount: sorted.length,
    avgFrameMs: Number(avgFrameMs.toFixed(2)),
    medianFrameMs: Number(medianFrameMs.toFixed(2)),
    p95FrameMs: Number(p95FrameMs.toFixed(2)),
    avgFps: Number(avgFps.toFixed(1)),
    meetsMin30FpsTarget: p95FrameMs <= E08_BUDGET_LIMITS.targetP95FrameMsMin,
    meets60FpsTarget: p95FrameMs <= E08_BUDGET_LIMITS.targetP95FrameMsIdeal,
  };
}

export function evaluateSceneBudgetCompliance(input: {
  readonly drawCalls: number;
  readonly activeTriangles: number;
}): {
  readonly drawCallsWithinBudget: boolean;
  readonly trianglesWithinBudget: boolean;
  readonly passed: boolean;
} {
  const drawCallsWithinBudget =
    input.drawCalls >= 0 && input.drawCalls < E08_BUDGET_LIMITS.maxDrawCallsMedium;
  const trianglesWithinBudget =
    input.activeTriangles >= 0 &&
    input.activeTriangles <= E08_BUDGET_LIMITS.maxTrianglesMedium;
  return {
    drawCallsWithinBudget,
    trianglesWithinBudget,
    passed: drawCallsWithinBudget && trianglesWithinBudget,
  };
}

/**
 * Deterministic height function for the Aldea Brisa floating island plateau
 * so procedural props and instanced foliage sit flush on the faceted terrain.
 */
export function getDioramaIslandHeight(x: number, z: number): number {
  const distSq = x * x + z * z;
  const radius = Math.sqrt(distSq);
  if (radius > 24) {
    return -6;
  }
  const hillNorth = 2.6 * Math.exp(-((x + 6) * (x + 6) + (z - 7) * (z - 7)) / 42);
  const hillEast = 1.9 * Math.exp(-((x - 8) * (x - 8) + (z + 4) * (z + 4)) / 36);
  const pondDip = -1.15 * Math.exp(-((x - 5.5) * (x - 5.5) + (z - 5.5) * (z - 5.5)) / 14);
  const gentleRoll = 0.28 * Math.sin(x * 0.25) * Math.cos(z * 0.25);
  const edgeTaper = Math.max(0, 1 - Math.pow(radius / 22.5, 4));
  return Number(
    ((0.6 + hillNorth + hillEast + pondDip + gentleRoll) * edgeTaper).toFixed(3)
  );
}
