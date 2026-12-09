import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { LOCALE_CATALOGS } from '../content/locales';
import type { LocaleCode, TranslationCatalog } from './i18n';

const ROOT_DIR = process.cwd();
const LOCALES: readonly LocaleCode[] = ['es', 'en', 'pt-BR', 'ja', 'hi'];

function flattenCatalog(node: TranslationCatalog, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(node)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') {
      out[fullKey] = value;
    } else if (value && typeof value === 'object') {
      Object.assign(out, flattenCatalog(value as TranslationCatalog, fullKey));
    }
  }
  return out;
}

function extractTokens(text: string): readonly string[] {
  const matches = text.match(/\{[a-zA-Z0-9_]+\}/g) ?? [];
  return [...new Set(matches)].sort();
}

test('E26 5-locale hardening audit: 100% key parity, zero placeholders, and matching interpolation tokens', () => {
  const flattened = Object.fromEntries(
    LOCALES.map((loc) => [loc, flattenCatalog(LOCALE_CATALOGS[loc])])
  ) as Record<LocaleCode, Record<string, string>>;

  const baseKeys = Object.keys(flattened.es).sort();
  assert.ok(
    baseKeys.length > 500,
    `Expected > 500 total i18n keys, got ${baseKeys.length}`
  );

  const forbiddenPlaceholder = /\b(TODO|FIXME|TBD|LOREM IPSUM)\b/;
  const staleStageCopy =
    /\b(E05|E08\s*\/\s*E18|etapa E18|stage E18|Prototipo E05|Prototype E05)\b/i;

  for (const locale of LOCALES) {
    const keys = Object.keys(flattened[locale]).sort();
    assert.deepEqual(keys, baseKeys, `Key mismatch in locale ${locale}`);

    for (const key of baseKeys) {
      const value = flattened[locale][key];
      assert.ok(value.trim().length > 0, `Empty translation for ${locale}:${key}`);
      assert.ok(
        !forbiddenPlaceholder.test(value),
        `Forbidden placeholder in ${locale}:${key}: "${value}"`
      );
      assert.ok(
        !staleStageCopy.test(value),
        `Stale pre-release stage copy in ${locale}:${key}: "${value}"`
      );
      assert.deepEqual(
        extractTokens(value),
        extractTokens(flattened.es[key]),
        `Interpolation token mismatch in ${locale}:${key}`
      );
    }
  }
});

test('E26 accessibility audit: all world interactive modals declare role="dialog" and aria-modal="true"', () => {
  const modalsDir = path.join(ROOT_DIR, 'src', 'components', 'world');
  const modalFiles = [
    'CampaignChronicleModal.tsx',
    'CombatEncounterOverlay.tsx',
    'CompanionSheetModal.tsx',
    'LluviaDeDatosOverlay.tsx',
    'NarrativeHudOverlay.tsx',
    'PatronPerdidoOverlay.tsx',
    'PrimaryMinigameOverlay.tsx',
    'WorkshopModal.tsx',
    'WorldAtlasModal.tsx',
  ];

  for (const file of modalFiles) {
    const content = fs.readFileSync(path.join(modalsDir, file), 'utf8');
    assert.ok(content.includes('role="dialog"'), `${file} missing role="dialog"`);
    assert.ok(content.includes('aria-modal="true"'), `${file} missing aria-modal="true"`);
    assert.ok(
      content.includes('aria-label=') || content.includes('aria-labelledby='),
      `${file} missing aria-label or aria-labelledby`
    );
  }
});

test('E26 Nginx & k6 hardening audit: CSP and security headers preserved in every serving location', () => {
  const nginxConf = fs.readFileSync(
    path.join(ROOT_DIR, 'infra', 'docker', 'nginx.conf'),
    'utf8'
  );

  const requiredHeaders = [
    'Content-Security-Policy',
    'X-Content-Type-Options',
    'X-Frame-Options',
    'Referrer-Policy',
    'Cross-Origin-Opener-Policy',
    'Cross-Origin-Resource-Policy',
  ];

  for (const header of requiredHeaders) {
    const count = nginxConf.split(header).length - 1;
    assert.ok(
      count >= 2,
      `Expected ${header} in both / and /assets/ locations of nginx.conf (found ${count})`
    );
  }

  const k6Script = fs.readFileSync(
    path.join(ROOT_DIR, 'infra', 'load', 'k6-staging.js'),
    'utf8'
  );
  assert.ok(k6Script.includes('TARGET_URL'), 'k6 script must require TARGET_URL');
  assert.ok(
    k6Script.includes('p(95)<300'),
    'k6 script must enforce p95 < 300ms threshold'
  );
  assert.ok(k6Script.includes('rate<0.01'), 'k6 script must enforce < 1% error rate');
});
