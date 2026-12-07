/**
 * Pure portability, dependency, license, and static safety audit rules for E06
 * (PLAN_MAESTRO_PERCEPTRON.md §10, §13). Contains zero Node/DOM imports so it can
 * be unit-tested deterministically and reused by CLI/CI workflows.
 */

export const FORBIDDEN_RUNTIME_PACKAGES: readonly string[] = [
  '@google/genai',
  '@google/generative-ai',
  'firebase',
  'firebase-admin',
  '@google-cloud/firestore',
  'express',
  'dotenv',
  'motion',
] as const;

export const ALLOWED_PERMISSIVE_LICENSES: ReadonlySet<string> = new Set([
  'MIT',
  'ISC',
  'Apache-2.0',
  'BSD-2-Clause',
  'BSD-3-Clause',
  '0BSD',
  'CC0-1.0',
]);

export interface PackageManifestInput {
  readonly name?: string;
  readonly version?: string;
  readonly packageManager?: string;
  readonly dependencies?: Readonly<Record<string, string>>;
  readonly devDependencies?: Readonly<Record<string, string>>;
}

export interface InstalledDependencyLicense {
  readonly name: string;
  readonly version: string;
  readonly license: string | null;
}

export interface SourceFileSample {
  readonly path: string;
  readonly content: string;
}

export interface AuditFinding {
  readonly code:
    | 'FORBIDDEN_PACKAGE'
    | 'DEV_ONLY_IN_RUNTIME_DEPS'
    | 'DISALLOWED_LICENSE'
    | 'UNSAFE_SOURCE_PATTERN'
    | 'REQUIRED_SECRET_ENV'
    | 'CLIENT_EXPOSED_SECRET_ENV'
    | 'MISSING_PACKAGE_MANAGER';
  readonly target: string;
  readonly message: string;
}

export interface ExportAuditReport {
  readonly passed: boolean;
  readonly checkedDependencies: number;
  readonly checkedFiles: number;
  readonly findings: readonly AuditFinding[];
}

interface UnsafePatternRule {
  readonly label: string;
  readonly regex: RegExp;
  readonly excludePathSuffix?: string;
}

const DEV_ONLY_PACKAGES: readonly string[] = ['@electric-sql/pglite'] as const;

const CLIENT_EXPOSED_SECRET_ENV_REGEX =
  /\bVITE_[A-Z0-9_]*(?:PASSWORD|PASS|SECRET|TOKEN|PRIVATE_KEY|DATABASE_URL|DB_URL|API_KEY)\b/i;

const UNSAFE_SOURCE_PATTERNS: readonly UnsafePatternRule[] = [
  { label: 'Google/Gemini SDK import', regex: /@google\/genai|@google\/generative-ai/ },
  { label: 'Firebase SDK import', regex: /from\s+['"]firebase(?:\/|['"])/ },
  {
    label: 'Raw HTML sink',
    regex: /\b(?:dangerouslySetInnerHTML|innerHTML|outerHTML|document\.write)\b/,
  },
  { label: 'Dynamic code evaluation', regex: /\beval\s*\(|new\s+Function\s*\(/ },
  {
    label: 'Password input outside real E10 API auth component',
    regex: /type\s*=\s*['"]password['"]/,
    excludePathSuffix: 'components/auth/RealAccountPanel.tsx',
  },
  {
    label: 'Sensitive credential/session persistence in localStorage',
    regex: /localStorage\.setItem\s*\([^)]*(?:password|session|csrf|token)/i,
  },
  {
    label: 'Hardcoded Google/OpenAI key pattern',
    regex: /\b(?:AIza[0-9A-Za-z\-_]{20,}|sk-[0-9A-Za-z]{20,})\b/,
  },
  { label: 'Forbidden runtime GEMINI_API_KEY lookup', regex: /\bGEMINI_API_KEY\b/ },
  {
    label: 'Client-exposed secret/password in VITE_* env var',
    regex: CLIENT_EXPOSED_SECRET_ENV_REGEX,
  },
];

export function auditPackageManifest(
  manifest: PackageManifestInput
): readonly AuditFinding[] {
  const findings: AuditFinding[] = [];
  const runtimePackages = Object.keys(manifest.dependencies ?? {});
  const allPackages = [
    ...runtimePackages,
    ...Object.keys(manifest.devDependencies ?? {}),
  ];

  for (const pkg of allPackages) {
    if (FORBIDDEN_RUNTIME_PACKAGES.includes(pkg)) {
      findings.push({
        code: 'FORBIDDEN_PACKAGE',
        target: pkg,
        message: `Package "${pkg}" is forbidden in the exported PERCEPTRON frontend baseline.`,
      });
    }
  }

  for (const pkg of runtimePackages) {
    if (DEV_ONLY_PACKAGES.includes(pkg)) {
      findings.push({
        code: 'DEV_ONLY_IN_RUNTIME_DEPS',
        target: pkg,
        message: `Package "${pkg}" must be placed in devDependencies (dev/test only, never production runtime).`,
      });
    }
  }

  if (!manifest.packageManager || !manifest.packageManager.startsWith('pnpm@')) {
    findings.push({
      code: 'MISSING_PACKAGE_MANAGER',
      target: 'package.json#packageManager',
      message: 'package.json must declare pnpm as the approved packageManager (ADR-001).',
    });
  }

  return findings;
}

export function auditDependencyLicenses(
  installed: readonly InstalledDependencyLicense[]
): readonly AuditFinding[] {
  const findings: AuditFinding[] = [];
  for (const dep of installed) {
    if (!dep.license || !ALLOWED_PERMISSIVE_LICENSES.has(dep.license)) {
      findings.push({
        code: 'DISALLOWED_LICENSE',
        target: `${dep.name}@${dep.version}`,
        message: `License "${dep.license ?? 'UNKNOWN'}" is not in the approved permissive allowlist.`,
      });
    }
  }
  return findings;
}

export function auditSourceFiles(
  files: readonly SourceFileSample[]
): readonly AuditFinding[] {
  const findings: AuditFinding[] = [];
  for (const file of files) {
    // Skip rule definition and test files that legitimately mention pattern names
    if (file.path.endsWith('auditRules.ts') || file.path.endsWith('.test.ts')) {
      continue;
    }
    const normalizedPath = file.path.replace(/\\/g, '/');
    for (const rule of UNSAFE_SOURCE_PATTERNS) {
      if (rule.excludePathSuffix && normalizedPath.endsWith(rule.excludePathSuffix)) {
        continue;
      }
      if (rule.regex.test(file.content)) {
        findings.push({
          code: 'UNSAFE_SOURCE_PATTERN',
          target: file.path,
          message: `Matched disallowed pattern: ${rule.label}.`,
        });
      }
    }
  }
  return findings;
}

export function auditEnvExample(envExampleContent: string): readonly AuditFinding[] {
  const findings: AuditFinding[] = [];
  const lines = envExampleContent.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const varName = line.split('=')[0]?.trim() ?? '';
    if (/^(GEMINI_API_KEY|FIREBASE_|GOOGLE_APPLICATION_CREDENTIALS)=/i.test(line)) {
      findings.push({
        code: 'REQUIRED_SECRET_ENV',
        target: '.env.example',
        message: `Exported .env.example must not require external vendor secret "${varName}".`,
      });
    }
    if (CLIENT_EXPOSED_SECRET_ENV_REGEX.test(varName)) {
      findings.push({
        code: 'CLIENT_EXPOSED_SECRET_ENV',
        target: `.env.example#${varName}`,
        message: `Variable "${varName}" must never expose passwords, credentials, or secrets via VITE_* prefix.`,
      });
    }
  }
  return findings;
}

export function runFullExportAudit(input: {
  readonly manifest: PackageManifestInput;
  readonly installedLicenses: readonly InstalledDependencyLicense[];
  readonly sourceFiles: readonly SourceFileSample[];
  readonly envExampleContent: string;
}): ExportAuditReport {
  const findings: AuditFinding[] = [
    ...auditPackageManifest(input.manifest),
    ...auditDependencyLicenses(input.installedLicenses),
    ...auditSourceFiles(input.sourceFiles),
    ...auditEnvExample(input.envExampleContent),
  ];

  return {
    passed: findings.length === 0,
    checkedDependencies: input.installedLicenses.length,
    checkedFiles: input.sourceFiles.length,
    findings,
  };
}
