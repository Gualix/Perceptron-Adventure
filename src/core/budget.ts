/**
 * Pure transfer budget evaluator aligned with PLAN_MAESTRO_PERCEPTRON.md §6:
 * - Cold title/menu initial transfer (without 3D scene): strictly < 2 MB gzip
 * - Lazy on-demand 3D engine chunks: strictly < 10 MB gzip (first-zone budget 10–20 MB)
 */

export const COLD_TITLE_BUDGET_BYTES = 2 * 1024 * 1024;
export const LAZY_3D_BUDGET_BYTES = 10 * 1024 * 1024;
export const COLD_TITLE_WARNING_RATIO = 0.75;

export interface BundleAssetMetric {
  readonly file: string;
  readonly kind: 'js' | 'css' | 'other';
  readonly rawBytes: number;
  readonly gzipBytes: number;
  readonly isInitialEntry?: boolean;
}

export interface BundleBudgetReport {
  readonly passed: boolean;
  readonly warning: boolean;
  readonly totalRawBytes: number;
  readonly totalGzipBytes: number;
  readonly maxGzipBytes: number;
  readonly utilizationPct: number;
  readonly assets: readonly BundleAssetMetric[];
}

export function classifyAssetKind(fileName: string): 'js' | 'css' | 'other' {
  if (fileName.endsWith('.js') || fileName.endsWith('.mjs')) {
    return 'js';
  }
  if (fileName.endsWith('.css')) {
    return 'css';
  }
  return 'other';
}

export function extractInitialAssetFilenamesFromHtml(html: string): ReadonlySet<string> {
  const names = new Set<string>();
  const regex = /(?:src|href)=["']\/?assets\/([^"'?#]+)["']/g;
  let match: RegExpExecArray | null = regex.exec(html);
  while (match !== null) {
    names.add(match[1]);
    match = regex.exec(html);
  }
  return names;
}

export function evaluateBundleBudget(
  assets: readonly BundleAssetMetric[],
  maxGzipBytes: number = COLD_TITLE_BUDGET_BYTES
): BundleBudgetReport {
  const safeMax = Math.max(1, Math.floor(maxGzipBytes));
  let totalRawBytes = 0;
  let totalGzipBytes = 0;

  for (const asset of assets) {
    totalRawBytes += Math.max(0, asset.rawBytes);
    totalGzipBytes += Math.max(0, asset.gzipBytes);
  }

  const ratio = totalGzipBytes / safeMax;
  return {
    passed: totalGzipBytes <= safeMax && assets.length > 0,
    warning: ratio >= COLD_TITLE_WARNING_RATIO && totalGzipBytes <= safeMax,
    totalRawBytes,
    totalGzipBytes,
    maxGzipBytes: safeMax,
    utilizationPct: Number((ratio * 100).toFixed(2)),
    assets,
  };
}
