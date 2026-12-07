import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {
  classifyAssetKind,
  COLD_TITLE_BUDGET_BYTES,
  evaluateBundleBudget,
  extractInitialAssetFilenamesFromHtml,
  LAZY_3D_BUDGET_BYTES,
  type BundleAssetMetric,
} from '../src/core/budget';

const DIST_DIR = path.join(process.cwd(), 'dist');
const DIST_ASSETS_DIR = path.join(DIST_DIR, 'assets');
const DIST_INDEX_HTML = path.join(DIST_DIR, 'index.html');

function formatKb(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function main(): void {
  if (!fs.existsSync(DIST_ASSETS_DIR) || !fs.existsSync(DIST_INDEX_HTML)) {
    console.error(
      '[FAIL] dist/index.html or dist/assets not found. Run `npm run build` first.'
    );
    process.exitCode = 1;
    return;
  }

  const indexHtml = fs.readFileSync(DIST_INDEX_HTML, 'utf8');
  const initialNames = extractInitialAssetFilenamesFromHtml(indexHtml);

  const initialAssets: BundleAssetMetric[] = [];
  const lazyAssets: BundleAssetMetric[] = [];

  for (const entry of fs.readdirSync(DIST_ASSETS_DIR, { withFileTypes: true })) {
    if (!entry.isFile()) {
      continue;
    }
    const kind = classifyAssetKind(entry.name);
    if (kind === 'other') {
      continue;
    }
    const fullPath = path.join(DIST_ASSETS_DIR, entry.name);
    const content = fs.readFileSync(fullPath);
    const gzipped = zlib.gzipSync(content, { level: 9 });
    const isInitialEntry = initialNames.has(entry.name);
    const metric: BundleAssetMetric = {
      file: `dist/assets/${entry.name}`,
      kind,
      rawBytes: content.byteLength,
      gzipBytes: gzipped.byteLength,
      isInitialEntry,
    };
    if (isInitialEntry) {
      initialAssets.push(metric);
    } else {
      lazyAssets.push(metric);
    }
  }

  const coldReport = evaluateBundleBudget(initialAssets, COLD_TITLE_BUDGET_BYTES);
  const allJsFiles = [...initialAssets, ...lazyAssets].filter((a) => a.kind === 'js');
  const babylonLeakFiles: string[] = [];
  const coldThreeLeakFiles: string[] = [];
  const gltfLoaderLeakFiles: string[] = [];

  for (const asset of allJsFiles) {
    const raw = fs.readFileSync(path.join(process.cwd(), asset.file), 'utf8');
    if (/Babylon\.js|@babylonjs\/core/i.test(raw)) {
      babylonLeakFiles.push(asset.file);
    }
    if (/GLTFLoader/i.test(raw)) {
      gltfLoaderLeakFiles.push(asset.file);
    }
    if (asset.isInitialEntry && /THREE\.WebGLRenderer|ACESFilmicToneMapping/i.test(raw)) {
      coldThreeLeakFiles.push(asset.file);
    }
  }

  console.log('=== PERCEPTRON E11.2 100% PROCEDURAL 3D & COLD BUNDLE BUDGET CHECK ===');
  console.log('Cold entry chunks (loaded on Splash / Auth / Main Menu):');
  for (const asset of coldReport.assets) {
    console.log(
      `  - ${asset.file} [${asset.kind}] raw=${formatKb(asset.rawBytes)} gzip=${formatKb(asset.gzipBytes)}`
    );
  }
  console.log(
    `Cold entry total gzip: ${formatKb(coldReport.totalGzipBytes)} / ${formatKb(coldReport.maxGzipBytes)} (${coldReport.utilizationPct}%)`
  );

  let lazyPassed = true;
  if (lazyAssets.length > 0) {
    const lazyReport = evaluateBundleBudget(lazyAssets, LAZY_3D_BUDGET_BYTES);
    console.log(
      'Lazy on-demand chunks (Three.js + ProceduralAssetManager, loaded only in 3D Diorama / Mito 3D Studio):'
    );
    for (const asset of lazyReport.assets) {
      console.log(
        `  - ${asset.file} [${asset.kind}] raw=${formatKb(asset.rawBytes)} gzip=${formatKb(asset.gzipBytes)}`
      );
    }
    console.log(
      `Lazy 3D total gzip: ${formatKb(lazyReport.totalGzipBytes)} / ${formatKb(lazyReport.maxGzipBytes)} (${lazyReport.utilizationPct}%)`
    );
    lazyPassed = lazyReport.passed;
  }

  if (babylonLeakFiles.length > 0) {
    console.error(
      `[FAIL] Retired Babylon.js engine detected in build output: ${babylonLeakFiles.join(', ')}`
    );
    process.exitCode = 1;
    return;
  }

  if (gltfLoaderLeakFiles.length > 0) {
    console.error(
      `[FAIL] Retired GLTFLoader detected in build output: ${gltfLoaderLeakFiles.join(', ')}`
    );
    process.exitCode = 1;
    return;
  }

  if (coldThreeLeakFiles.length > 0) {
    console.error(
      `[FAIL] Three.js engine leaked into cold entry bundle: ${coldThreeLeakFiles.join(', ')}`
    );
    process.exitCode = 1;
    return;
  }

  if (!coldReport.passed) {
    console.error('[FAIL] Cold title/menu transfer budget (< 2 MB gzip) exceeded!');
    process.exitCode = 1;
    return;
  }

  if (!lazyPassed) {
    console.error('[FAIL] Lazy 3D engine chunk budget (< 10 MB gzip) exceeded!');
    process.exitCode = 1;
    return;
  }

  if (coldReport.warning) {
    console.warn('[WARN] Cold bundle exceeded 75% of title budget.');
  }

  console.log(
    'STATUS: PASS — Cold title/access stays < 2 MB gzip, Babylon.js/GLTFLoader footprint is 0 KB, and Three.js is strictly isolated in lazy procedural chunks.'
  );
}

main();
