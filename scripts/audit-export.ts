import fs from 'node:fs';
import path from 'node:path';
import {
  runFullExportAudit,
  type InstalledDependencyLicense,
  type PackageManifestInput,
  type SourceFileSample,
} from '../src/core/auditRules';

const ROOT_DIR = process.cwd();

function collectFiles(dir: string, extensions: ReadonlySet<string>): SourceFileSample[] {
  const results: SourceFileSample[] = [];
  if (!fs.existsSync(dir)) {
    return results;
  }

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(fullPath, extensions));
    } else if (extensions.has(path.extname(entry.name))) {
      results.push({
        path: path.relative(ROOT_DIR, fullPath),
        content: fs.readFileSync(fullPath, 'utf8'),
      });
    }
  }
  return results;
}

function readInstalledLicenses(
  manifest: PackageManifestInput
): InstalledDependencyLicense[] {
  const directPackages = [
    ...Object.keys(manifest.dependencies ?? {}),
    ...Object.keys(manifest.devDependencies ?? {}),
  ].sort();

  return directPackages.map((name) => {
    const pkgPath = path.join(ROOT_DIR, 'node_modules', name, 'package.json');
    if (!fs.existsSync(pkgPath)) {
      return { name, version: 'missing', license: null };
    }
    const parsed = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as {
      version?: string;
      license?: string | { type?: string };
    };
    const rawLicense =
      typeof parsed.license === 'string'
        ? parsed.license
        : (parsed.license?.type ?? null);
    return {
      name,
      version: parsed.version ?? 'unknown',
      license: rawLicense,
    };
  });
}

function main(): void {
  const manifestPath = path.join(ROOT_DIR, 'package.json');
  const envExamplePath = path.join(ROOT_DIR, '.env.example');
  const indexHtmlPath = path.join(ROOT_DIR, 'index.html');

  const manifest = JSON.parse(
    fs.readFileSync(manifestPath, 'utf8')
  ) as PackageManifestInput;
  const envExampleContent = fs.existsSync(envExamplePath)
    ? fs.readFileSync(envExamplePath, 'utf8')
    : '';

  const installedLicenses = readInstalledLicenses(manifest);
  const sourceFiles = [
    ...collectFiles(path.join(ROOT_DIR, 'src'), new Set(['.ts', '.tsx', '.css'])),
    ...collectFiles(
      path.join(ROOT_DIR, 'packages', 'contracts', 'src'),
      new Set(['.ts'])
    ),
    ...collectFiles(path.join(ROOT_DIR, 'apps', 'api', 'src'), new Set(['.ts'])),
  ];

  if (fs.existsSync(indexHtmlPath)) {
    sourceFiles.push({
      path: 'index.html',
      content: fs.readFileSync(indexHtmlPath, 'utf8'),
    });
  }

  const report = runFullExportAudit({
    manifest,
    installedLicenses,
    sourceFiles,
    envExampleContent,
  });

  console.log('=== PERCEPTRON E06 EXPORT & PORTABILITY AUDIT ===');
  console.log(`Manifest version: ${manifest.version ?? 'unknown'}`);
  console.log(`Package manager:  ${manifest.packageManager ?? 'unspecified'}`);
  console.log(`Direct packages:  ${report.checkedDependencies}`);
  for (const dep of installedLicenses) {
    console.log(`  - ${dep.name}@${dep.version} (${dep.license ?? 'UNKNOWN'})`);
  }
  console.log(`Scanned files:    ${report.checkedFiles}`);
  console.log(`Findings:         ${report.findings.length}`);

  if (!report.passed) {
    for (const finding of report.findings) {
      console.error(`[FAIL] ${finding.code} (${finding.target}): ${finding.message}`);
    }
    process.exitCode = 1;
    return;
  }

  console.log('STATUS: PASS — Ready for standalone local execution and Git baseline.');
}

main();
