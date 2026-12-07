import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyAssetKind,
  COLD_TITLE_BUDGET_BYTES,
  evaluateBundleBudget,
  extractInitialAssetFilenamesFromHtml,
} from './budget';
import {
  computeFrameTimeStats,
  detectSoftwareRendererString,
  evaluateSceneBudgetCompliance,
  getDioramaIslandHeight,
  QUALITY_PRESETS,
} from './engineBenchmark';

test('bundle budget classifies JS/CSS assets, parses index.html entry chunks, and enforces 2 MB cold budget', () => {
  assert.equal(classifyAssetKind('index-abc.js'), 'js');
  assert.equal(classifyAssetKind('chunk.mjs'), 'js');
  assert.equal(classifyAssetKind('styles-123.css'), 'css');
  assert.equal(classifyAssetKind('poster.png'), 'other');

  const html = `
    <script type="module" crossorigin src="/assets/index-AAA.js"></script>
    <link rel="stylesheet" crossorigin href="/assets/index-BBB.css">
  `;
  const entries = extractInitialAssetFilenamesFromHtml(html);
  assert.equal(entries.has('index-AAA.js'), true);
  assert.equal(entries.has('index-BBB.css'), true);
  assert.equal(entries.has('dioramaBenchmark-ZZZ.js'), false);

  const okReport = evaluateBundleBudget([
    { file: 'dist/assets/index.js', kind: 'js', rawBytes: 920_000, gzipBytes: 185_000 },
    { file: 'dist/assets/index.css', kind: 'css', rawBytes: 47_000, gzipBytes: 9_000 },
  ]);
  assert.equal(okReport.passed, true);
  assert.equal(okReport.warning, false);
  assert.equal(okReport.totalGzipBytes, 194_000);
  assert.ok(okReport.utilizationPct < 15);

  const warnReport = evaluateBundleBudget(
    [
      {
        file: 'dist/assets/index.js',
        kind: 'js',
        rawBytes: 4_000_000,
        gzipBytes: 1_700_000,
      },
    ],
    COLD_TITLE_BUDGET_BYTES
  );
  assert.equal(warnReport.passed, true);
  assert.equal(warnReport.warning, true);

  const overBudgetReport = evaluateBundleBudget(
    [
      {
        file: 'dist/assets/heavy.js',
        kind: 'js',
        rawBytes: 9_000_000,
        gzipBytes: 2_300_000,
      },
    ],
    COLD_TITLE_BUDGET_BYTES
  );
  assert.equal(overBudgetReport.passed, false);

  const emptyReport = evaluateBundleBudget([]);
  assert.equal(emptyReport.passed, false);
});

test('E08 engine benchmark rules compute median/p95 frame times, detect software WebGL, and verify scene budgets', () => {
  const stats = computeFrameTimeStats([
    16, 16.5, 17, 16.2, 16.8, 32, 16.1, 16.4, 16.6, 16.9,
  ]);
  assert.equal(stats.sampleCount, 10);
  assert.ok(stats.medianFrameMs >= 16 && stats.medianFrameMs <= 17);
  assert.equal(stats.p95FrameMs, 32);
  assert.equal(stats.meetsMin30FpsTarget, true);
  assert.equal(stats.meets60FpsTarget, false);

  const emptyStats = computeFrameTimeStats([-5, Number.NaN, 0]);
  assert.equal(emptyStats.sampleCount, 0);
  assert.equal(emptyStats.avgFps, 0);

  assert.equal(
    detectSoftwareRendererString('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device))'),
    true
  );
  assert.equal(
    detectSoftwareRendererString('ANGLE (Apple, Apple M2 Pro, OpenGL 4.1)'),
    false
  );

  assert.equal(
    evaluateSceneBudgetCompliance({ drawCalls: 42, activeTriangles: 28_500 }).passed,
    true
  );
  assert.equal(
    evaluateSceneBudgetCompliance({ drawCalls: 165, activeTriangles: 28_500 }).passed,
    false
  );
  assert.equal(
    evaluateSceneBudgetCompliance({ drawCalls: 40, activeTriangles: 350_000 }).passed,
    false
  );

  assert.ok(QUALITY_PRESETS.low.treeInstances < QUALITY_PRESETS.medium.treeInstances);
  assert.ok(QUALITY_PRESETS.medium.treeInstances < QUALITY_PRESETS.high.treeInstances);
  assert.equal(QUALITY_PRESETS.low.enableShadows, false);

  const hCenter = getDioramaIslandHeight(0, 0);
  const hRim = getDioramaIslandHeight(21, 0);
  assert.ok(hCenter > hRim);
  assert.equal(getDioramaIslandHeight(30, 30), -6);
});
