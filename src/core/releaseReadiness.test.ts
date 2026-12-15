import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT_DIR = process.cwd();

const SHELL_SCRIPTS = [
  'infra/backup/pg-backup.sh',
  'infra/backup/pg-restore-verify.sh',
  'infra/monitoring/health-monitor.sh',
  'infra/ops/rollback-linode.sh',
] as const;

const REQUIRED_RELEASE_FILES = [
  'infra/nginx/Caddyfile.prod',
  'infra/nginx/certbot-host.conf',
  'infra/backup/cron.example',
  '.github/workflows/rollback.yml',
  'docs/operations/E26-hardening-report.md',
  'docs/operations/E27-launch-and-beta-runbook.md',
] as const;

test('E27 all operational shell scripts exist, pass bash -n syntax check, and contain zero hardcoded secrets', () => {
  const secretLeakPattern = /(ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|BEGIN PRIVATE KEY)/;

  for (const relPath of SHELL_SCRIPTS) {
    const absPath = path.join(ROOT_DIR, relPath);
    assert.ok(fs.existsSync(absPath), `Missing operational script: ${relPath}`);
    const content = fs.readFileSync(absPath, 'utf8');
    assert.ok(
      content.includes('set -euo pipefail'),
      `${relPath} must use strict bash mode`
    );
    assert.ok(
      !secretLeakPattern.test(content),
      `Hardcoded secret detected in ${relPath}`
    );

    // Syntax check with bash -n
    execFileSync('bash', ['-n', absPath], { stdio: 'pipe' });
  }
});

test('E27 TLS configs, rollback workflow, and launch runbook satisfy release readiness invariants', () => {
  for (const relPath of REQUIRED_RELEASE_FILES) {
    const absPath = path.join(ROOT_DIR, relPath);
    assert.ok(fs.existsSync(absPath), `Missing release file: ${relPath}`);
  }

  const caddyfile = fs.readFileSync(
    path.join(ROOT_DIR, 'infra/nginx/Caddyfile.prod'),
    'utf8'
  );
  assert.ok(caddyfile.includes('Strict-Transport-Security'), 'Caddyfile must set HSTS');
  assert.ok(
    caddyfile.includes('reverse_proxy web:8080') ||
      caddyfile.includes('reverse_proxy 127.0.0.1:8080'),
    'Caddyfile must reverse_proxy to web:8080 (containerized) or 127.0.0.1:8080'
  );

  const rollbackWorkflow = fs.readFileSync(
    path.join(ROOT_DIR, '.github/workflows/rollback.yml'),
    'utf8'
  );
  assert.ok(rollbackWorkflow.includes('workflow_dispatch'));
  assert.ok(rollbackWorkflow.includes('ROLLBACK'));
  assert.ok(rollbackWorkflow.includes('infra/ops/rollback-linode.sh'));

  const runbook = fs.readFileSync(
    path.join(ROOT_DIR, 'docs/operations/E27-launch-and-beta-runbook.md'),
    'utf8'
  );
  assert.ok(runbook.includes('Go / No-Go'));
  assert.ok(runbook.includes('pg-restore-verify.sh'));
});
