import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialNavigation,
  getNextFocusIndex,
  MAIN_MENU_ACTIONS,
  navigateBack,
  navigateToHome,
  navigateToScreen,
  resolveInitialScreen,
} from './navigation';
import {
  auditDependencyLicenses,
  auditEnvExample,
  auditPackageManifest,
  auditSourceFiles,
  runFullExportAudit,
} from './auditRules';
import { demoAuthService } from '../adapters/authService';
import { demoAnalyticsService } from '../adapters/analyticsService';
import { prototypeAssetLoader } from '../adapters/assetLoader';
import { clampVolume, createDefaultSettings, sanitizeSettings } from './settings';
import {
  extractTemplateTokens,
  flattenCatalogKeys,
  resolveLocale,
  SUPPORTED_LOCALES,
  translateKey,
} from './i18n';
import { LOCALE_CATALOGS } from '../content/locales';
import {
  DEFAULT_PROTAGONIST,
  FICTIONAL_SAVE_SLOTS,
  SEVEN_DOMAINS_EMBLEM,
} from '../content/prototypeData';
import {
  clampIntroIndex,
  getNextIntroIndex,
  getPreviousIntroIndex,
  INTRO_SEGMENTS,
} from './intro';
import {
  ACCESSORY_OPTIONS,
  CANONICAL_MITO_APPEARANCE,
  EYE_COLOR_OPTIONS,
  FOOTWEAR_OPTIONS,
  HAIR_COLOR_OPTIONS,
  HAIRSTYLE_OPTIONS,
  OUTFIT_OPTIONS,
  SKIN_TONE_OPTIONS,
} from '../content/avatarCatalog';
import {
  countGraphemes,
  createDefaultProtagonistProfile,
  createRandomizedAppearance,
  sanitizeAppearance,
  sanitizeProtagonistProfile,
  validateProtagonistName,
} from './avatar';
import {
  createSeedDemoSaveSlots,
  deleteDemoSaveSlot,
  extractProfileFromSaveSlot,
  sanitizeDemoSaveSlots,
  saveProfileToDemoSlot,
} from './saves';
import { computeFilteredAdminMetrics, serializeAdminMetricsCsv } from './adminMetrics';

test('navigation starts on splash by default and honors ?autostart=1 and ?screen=', () => {
  assert.equal(resolveInitialScreen(''), 'splash');
  assert.equal(resolveInitialScreen('?autostart=1'), 'menu');
  assert.equal(resolveInitialScreen('?screen=settings'), 'settings');
  assert.equal(resolveInitialScreen('?screen=intro'), 'intro');
  assert.equal(resolveInitialScreen('?screen=character-creator'), 'character-creator');
  assert.equal(resolveInitialScreen('?screen=account-mock'), 'account-mock');
  assert.equal(resolveInitialScreen('?screen=admin-mock'), 'admin-mock');
  assert.equal(resolveInitialScreen('?screen=unknown'), 'splash');
});

test('navigation transitions across all implemented screens and returns cleanly', () => {
  let nav = createInitialNavigation('');
  assert.equal(nav.current, 'splash');

  nav = navigateToScreen(nav, 'menu');
  assert.equal(nav.current, 'menu');
  assert.equal(nav.previous, 'splash');

  for (const action of MAIN_MENU_ACTIONS) {
    const opened = navigateToScreen(nav, action.targetScreen);
    assert.equal(opened.current, action.targetScreen);
    const returned = navigateBack(opened);
    assert.equal(returned.current, 'menu');
  }

  const fromNewAdventure = navigateToScreen(nav, 'new-adventure');
  const inIntro = navigateToScreen(fromNewAdventure, 'intro');
  assert.equal(inIntro.current, 'intro');
  assert.equal(navigateBack(inIntro).current, 'new-adventure');

  const inCreator = navigateToScreen(inIntro, 'character-creator');
  assert.equal(inCreator.current, 'character-creator');
  assert.equal(navigateBack(inCreator).current, 'new-adventure');

  const inAccountMock = navigateToScreen(nav, 'account-mock');
  assert.equal(inAccountMock.current, 'account-mock');
  assert.equal(navigateBack(inAccountMock).current, 'menu');

  const inAdminMock = navigateToScreen(nav, 'admin-mock');
  assert.equal(inAdminMock.current, 'admin-mock');
  assert.equal(navigateBack(inAdminMock).current, 'menu');

  const backToSplash = navigateBack(nav);
  assert.equal(backToSplash.current, 'splash');
  assert.equal(navigateBack(backToSplash).current, 'splash');

  // Splash shortcuts (settings gear, bottom-right Admin & Dev Mode) return cleanly to splash
  const splashNav = createInitialNavigation('');
  for (const shortcut of [
    'settings',
    'admin-mock',
    'tech-demo-3d',
    'account-mock',
  ] as const) {
    const openedFromSplash = navigateToScreen(splashNav, shortcut);
    assert.equal(openedFromSplash.current, shortcut);
    assert.equal(navigateBack(openedFromSplash).current, 'splash');
  }

  // Play-first direct start from main menu returns cleanly to menu
  const directIntro = navigateToScreen(nav, 'intro');
  assert.equal(navigateBack(directIntro).current, 'menu');
  const directCreator = navigateToScreen(nav, 'character-creator');
  assert.equal(navigateBack(directCreator).current, 'menu');

  // Direct return to home (splash) from any screen
  for (const screen of [
    'menu',
    'settings',
    'continue',
    'new-adventure',
    'intro',
    'character-creator',
    'credits',
    'account-mock',
    'admin-mock',
    'tech-demo-3d',
  ] as const) {
    const atScreen = navigateToScreen(nav, screen);
    const home = navigateToHome(atScreen);
    assert.equal(home.current, 'splash');
    assert.equal(home.previous, screen);
  }
  assert.equal(navigateToHome(splashNav), splashNav);
});

test('keyboard arrow focus cycling wraps cleanly across menu actions', () => {
  const count = MAIN_MENU_ACTIONS.length;
  assert.equal(count, 4);
  assert.equal(getNextFocusIndex(0, 'down', count), 1);
  assert.equal(getNextFocusIndex(3, 'down', count), 0);
  assert.equal(getNextFocusIndex(0, 'up', count), 3);
  assert.equal(getNextFocusIndex(2, 'home', count), 0);
  assert.equal(getNextFocusIndex(1, 'end', count), 3);
});

test('intro segments define 5 canonical scenes and clamp navigation indices', () => {
  assert.equal(INTRO_SEGMENTS.length, 5);
  assert.equal(getNextIntroIndex(0), 1);
  assert.equal(getNextIntroIndex(3), 4);
  assert.equal(getNextIntroIndex(4), null);
  assert.equal(getPreviousIntroIndex(0), 0);
  assert.equal(getPreviousIntroIndex(3), 2);
  assert.equal(clampIntroIndex(-5), 0);
  assert.equal(clampIntroIndex(99), 4);
  assert.equal(clampIntroIndex(2.8), 2);

  for (const segment of INTRO_SEGMENTS) {
    assert.ok(translateKey(LOCALE_CATALOGS, 'es', segment.titleKey).length > 0);
    assert.ok(translateKey(LOCALE_CATALOGS, 'es', segment.subtitleKey).length > 0);
    assert.ok(translateKey(LOCALE_CATALOGS, 'es', segment.captionKey).length > 0);
  }
});

test('protagonist name validation enforces Unicode grapheme length and rejects unsafe/personal input', () => {
  assert.equal(countGraphemes('Mito'), 4);
  assert.equal(countGraphemes('Sofía'), 5);
  assert.equal(countGraphemes('ミト'), 2);
  assert.equal(countGraphemes('मितो'), 2);

  const validLatin = validateProtagonistName('  Sofía  Val  ');
  assert.equal(validLatin.isValid, true);
  assert.equal(validLatin.normalized, 'Sofía Val');
  assert.equal(validLatin.errorCode, null);

  assert.equal(validateProtagonistName('ミト').isValid, true);
  assert.equal(validateProtagonistName('मितो').isValid, true);

  assert.equal(validateProtagonistName('').errorCode, 'empty');
  assert.equal(validateProtagonistName('   ').errorCode, 'empty');
  assert.equal(validateProtagonistName('M').errorCode, 'too-short');
  assert.equal(validateProtagonistName('A'.repeat(21)).errorCode, 'too-long');
  assert.equal(validateProtagonistName('<script>').errorCode, 'forbidden-characters');
  assert.equal(validateProtagonistName('Mito{1}').errorCode, 'forbidden-characters');
  assert.equal(validateProtagonistName('Mi\u0007to').errorCode, 'forbidden-characters');
  assert.equal(validateProtagonistName('mito@aldea.test').errorCode, 'personal-info');
  assert.equal(validateProtagonistName('https://aldea.test').errorCode, 'personal-info');
  assert.equal(validateProtagonistName('www.aldea.test').errorCode, 'personal-info');
});

test('avatar appearance and profile sanitizers preserve valid choices and recover corrupt payloads', () => {
  const validAppearance = sanitizeAppearance({
    hairstyle: 'braided-crown',
    hairColor: 'copper-rust',
    eyeColor: 'warm-amber',
    skinTone: 'rich-umber',
    outfit: 'hills-poncho',
    footwear: 'wind-sneakers',
    accessory: 'wind-goggles',
  });
  assert.equal(validAppearance.hairstyle, 'braided-crown');
  assert.equal(validAppearance.hairColor, 'copper-rust');
  assert.equal(validAppearance.skinTone, 'rich-umber');
  assert.equal(validAppearance.outfit, 'hills-poncho');
  assert.equal(validAppearance.footwear, 'wind-sneakers');
  assert.equal(validAppearance.accessory, 'wind-goggles');

  const recovered = sanitizeAppearance({
    hairstyle: 'invalid-style',
    outfit: 123,
  });
  assert.deepEqual(recovered, CANONICAL_MITO_APPEARANCE);

  const profile = sanitizeProtagonistProfile({
    name: 'Kira',
    appearance: validAppearance,
    isConfirmed: true,
    updatedAt: '2026-12-05T00:00:00.000Z',
  });
  assert.equal(profile.name, 'Kira');
  assert.equal(profile.isConfirmed, true);
  assert.equal(profile.appearance.hairstyle, 'braided-crown');

  const fallbackProfile = sanitizeProtagonistProfile({
    name: '<bad>',
    appearance: null,
  });
  const defaults = createDefaultProtagonistProfile();
  assert.equal(fallbackProfile.name, defaults.name);
  assert.deepEqual(fallbackProfile.appearance, defaults.appearance);

  for (const seed of [1, 7, 42, 999]) {
    const randomized = createRandomizedAppearance(seed);
    assert.ok(HAIRSTYLE_OPTIONS.some((o) => o.id === randomized.hairstyle));
    assert.ok(HAIR_COLOR_OPTIONS.some((o) => o.id === randomized.hairColor));
    assert.ok(EYE_COLOR_OPTIONS.some((o) => o.id === randomized.eyeColor));
    assert.ok(SKIN_TONE_OPTIONS.some((o) => o.id === randomized.skinTone));
    assert.ok(OUTFIT_OPTIONS.some((o) => o.id === randomized.outfit));
    assert.ok(FOOTWEAR_OPTIONS.some((o) => o.id === randomized.footwear));
    assert.ok(ACCESSORY_OPTIONS.some((o) => o.id === randomized.accessory));
  }
});

test('all five locales maintain 100% key parity, non-empty strings, and matching template tokens', () => {
  const esKeys = flattenCatalogKeys(LOCALE_CATALOGS.es);
  assert.ok(esKeys.length > 90, 'Spanish catalog should contain full E02 + E04 UI keys');

  for (const descriptor of SUPPORTED_LOCALES) {
    const locale = descriptor.code;
    const keys = flattenCatalogKeys(LOCALE_CATALOGS[locale]);
    assert.deepEqual(
      keys,
      esKeys,
      `Locale "${locale}" must match Spanish catalog keys exactly`
    );

    for (const key of esKeys) {
      const esValue = translateKey(LOCALE_CATALOGS, 'es', key);
      const localValue = translateKey(LOCALE_CATALOGS, locale, key);
      assert.ok(
        localValue.trim().length > 0,
        `Key "${key}" in locale "${locale}" must not be empty`
      );
      assert.deepEqual(
        extractTemplateTokens(localValue),
        extractTemplateTokens(esValue),
        `Interpolation tokens for "${key}" in "${locale}" must match "es"`
      );
    }
  }
});

test('i18n resolves language prefixes and interpolates protagonist name', () => {
  assert.equal(resolveLocale('es-CR'), 'es');
  assert.equal(resolveLocale('pt-PT'), 'pt-BR');
  assert.equal(resolveLocale('ja-JP'), 'ja');
  assert.equal(resolveLocale('hi-IN'), 'hi');
  assert.equal(resolveLocale('en-US'), 'en');
  assert.equal(resolveLocale('fr-FR'), 'es');

  const rendered = translateKey(LOCALE_CATALOGS, 'es', 'menu.descriptions.newAdventure', {
    playerName: DEFAULT_PROTAGONIST.name,
  });
  assert.ok(rendered.includes('Mito'));
});

test('settings sanitizer clamps volumes and restores safe defaults for invalid input', () => {
  const defaults = createDefaultSettings(true);
  assert.equal(defaults.reducedMotion, true);
  assert.equal(defaults.dioramaPalette, 'adventure');
  assert.equal(defaults.uiTheme, 'dark');
  assert.equal(defaults.developerMode, false);

  assert.equal(clampVolume(150, 50), 100);
  assert.equal(clampVolume(-10, 50), 0);
  assert.equal(clampVolume(Number.NaN, 50), 50);

  const sanitized = sanitizeSettings({
    reducedMotion: false,
    highContrast: true,
    textScale: 'large',
    uiTheme: 'light',
    dioramaPalette: 'frost',
    masterVolume: 120,
    musicVolume: -5,
    sfxVolume: 42.4,
    developerMode: true,
  });

  assert.equal(sanitized.reducedMotion, false);
  assert.equal(sanitized.highContrast, true);
  assert.equal(sanitized.textScale, 'large');
  assert.equal(sanitized.uiTheme, 'light');
  assert.equal(sanitized.dioramaPalette, 'frost');
  assert.equal(sanitized.masterVolume, 100);
  assert.equal(sanitized.musicVolume, 0);
  assert.equal(sanitized.sfxVolume, 42);
  assert.equal(sanitized.developerMode, true);

  const invalidTheme = sanitizeSettings({ uiTheme: 'neon', developerMode: 'yes' });
  assert.equal(invalidTheme.uiTheme, 'dark');
  assert.equal(invalidTheme.developerMode, false);
});

test('demo save slots support create, overwrite, load extraction, delete, and corrupt recovery', () => {
  const seeded = createSeedDemoSaveSlots();
  assert.equal(seeded.length, 3);
  assert.equal(seeded[0].isOccupied, true);
  assert.equal(seeded[1].isOccupied, false);
  assert.equal(seeded[2].isOccupied, false);

  const customProfile = {
    ...createDefaultProtagonistProfile(),
    name: 'Sofía',
    isConfirmed: true,
  };

  const savedSlot2 = saveProfileToDemoSlot(
    seeded,
    2,
    customProfile,
    true,
    '2026-12-05T19:00:00.000Z'
  );
  assert.equal(savedSlot2[1].isOccupied, true);
  assert.equal(savedSlot2[1].revision, 1);
  assert.equal(savedSlot2[1].payload?.protagonistName, 'Sofía');

  const overwrittenSlot2 = saveProfileToDemoSlot(
    savedSlot2,
    2,
    { ...customProfile, name: 'ミト' },
    true,
    '2026-12-05T19:05:00.000Z'
  );
  assert.equal(overwrittenSlot2[1].revision, 2);
  assert.equal(overwrittenSlot2[1].payload?.protagonistName, 'ミト');

  const extracted = extractProfileFromSaveSlot(overwrittenSlot2[1]);
  assert.ok(extracted);
  assert.equal(extracted.name, 'ミト');

  const deletedSlot2 = deleteDemoSaveSlot(overwrittenSlot2, 2);
  assert.equal(deletedSlot2[1].isOccupied, false);
  assert.equal(deletedSlot2[1].revision, 0);
  assert.equal(extractProfileFromSaveSlot(deletedSlot2[1]), null);

  const recovered = sanitizeDemoSaveSlots([
    { slotNumber: 1, isOccupied: true, payload: { protagonistName: '<bad>' } },
    { slotNumber: 99, isOccupied: true },
  ]);
  assert.equal(recovered.length, 3);
  assert.equal(recovered[0].payload?.protagonistName, 'Mito');
  assert.equal(recovered[1].isOccupied, false);
  assert.equal(recovered[2].isOccupied, false);
});

test('admin mock metrics filter deterministically, preserve 7 canonical Primaries, and mark CSV exports as synthetic demo', () => {
  const all30 = computeFilteredAdminMetrics({
    range: '30d',
    locale: 'all',
    version: 'all',
  });
  const ja7 = computeFilteredAdminMetrics({
    range: '7d',
    locale: 'ja',
    version: '0.5.0-e05',
  });

  assert.equal(all30.isSyntheticDemo, true);
  assert.equal(all30.agents.length, 7);
  assert.equal(all30.territories.length, 5);
  assert.ok(all30.kpis.registeredPlayers > ja7.kpis.registeredPlayers);
  assert.ok(all30.kpis.activePlayers <= all30.kpis.registeredPlayers);
  assert.ok(
    ja7.events.every((evt) => evt.locale === 'ja' && evt.version === '0.5.0-e05')
  );

  const csv = serializeAdminMetricsCsv(
    { range: '7d', locale: 'ja', version: '0.5.0-e05' },
    ja7
  );
  assert.ok(csv.includes('PERCEPTRON_DEMO_SYNTHETIC_REPORT'));
  assert.ok(csv.includes('primary_agent,nimbo'));
  assert.ok(csv.includes('primary_agent,prisma'));
});

test('prototype data respects canon invariants and flags provisional demo slots', () => {
  assert.equal(DEFAULT_PROTAGONIST.name, 'Mito');
  assert.equal(DEFAULT_PROTAGONIST.isCustomizationPending, false);
  assert.equal(SEVEN_DOMAINS_EMBLEM.length, 7);
  assert.equal(FICTIONAL_SAVE_SLOTS.length, 3);
  for (const slot of FICTIONAL_SAVE_SLOTS) {
    assert.equal(slot.isProvisionalDemo, true);
  }
});

test('E06 export audit rules catch forbidden dependencies, licenses, secrets, and accept clean baseline', () => {
  const cleanReport = runFullExportAudit({
    manifest: {
      name: 'perceptron-menu-prototype',
      version: '0.6.0-e06',
      packageManager: 'pnpm@9.15.4',
      dependencies: {
        react: '^19.0.1',
        'react-dom': '^19.0.1',
        'lucide-react': '^0.546.0',
      },
      devDependencies: { vite: '^8.3.0', typescript: '^7.0.2' },
    },
    installedLicenses: [
      { name: 'react', version: '19.3.1', license: 'MIT' },
      { name: 'lucide-react', version: '0.546.0', license: 'ISC' },
      { name: 'typescript', version: '7.0.2', license: 'Apache-2.0' },
    ],
    sourceFiles: [
      { path: 'src/App.tsx', content: 'export function App() { return null; }' },
    ],
    envExampleContent: 'VITE_DEFAULT_LOCALE=es\n',
  });
  assert.equal(cleanReport.passed, true);
  assert.equal(cleanReport.findings.length, 0);

  const manifestIssues = auditPackageManifest({
    dependencies: {
      '@google/genai': '^2.4.0',
      firebase: '^11.0.0',
      '@electric-sql/pglite': '^0.6.1',
    },
  });
  assert.ok(
    manifestIssues.some(
      (f) => f.code === 'FORBIDDEN_PACKAGE' && f.target === '@google/genai'
    )
  );
  assert.ok(
    manifestIssues.some(
      (f) => f.code === 'DEV_ONLY_IN_RUNTIME_DEPS' && f.target === '@electric-sql/pglite'
    )
  );
  assert.ok(manifestIssues.some((f) => f.code === 'MISSING_PACKAGE_MANAGER'));

  const licenseIssues = auditDependencyLicenses([
    { name: 'unknown-pkg', version: '1.0.0', license: 'GPL-3.0-only' },
  ]);
  assert.equal(licenseIssues.length, 1);
  assert.equal(licenseIssues[0].code, 'DISALLOWED_LICENSE');

  const sourceIssues = auditSourceFiles([
    {
      path: 'src/bad.tsx',
      content:
        '<input type="password" /> const k = process.env.GEMINI_API_KEY; const s = import.meta.env.VITE_DB_PASSWORD;',
    },
  ]);
  assert.equal(sourceIssues.length, 3);

  const envIssues = auditEnvExample(
    'GEMINI_API_KEY="MY_KEY"\nVITE_DB_PASSWORD=secret\nVITE_DEFAULT_LOCALE=es\n'
  );
  assert.equal(envIssues.length, 2);
  assert.ok(envIssues.some((f) => f.code === 'REQUIRED_SECRET_ENV'));
  assert.ok(envIssues.some((f) => f.code === 'CLIENT_EXPOSED_SECRET_ENV'));
});

test('E06 adapter boundaries expose explicit demo contracts without 3D runtime coupling', () => {
  assert.equal(demoAuthService.mode, 'demo-mock');
  const invalidAuth = demoAuthService.previewFlow({ flow: 'login', handle: 'ab' });
  assert.equal(invalidAuth.ok, false);
  assert.equal(invalidAuth.errorCode, 'INVALID_HANDLE');

  const validAuth = demoAuthService.previewFlow({
    flow: 'register',
    handle: '  mito_brisa  ',
    email: 'demo@ejemplo.invalido',
  });
  assert.equal(validAuth.ok, true);
  assert.equal(validAuth.isDemo, true);
  assert.equal(validAuth.normalizedHandle, 'mito_brisa');

  assert.equal(demoAnalyticsService.mode, 'demo-synthetic');
  const filters = {
    range: '30d' as const,
    locale: 'es' as const,
    version: 'all' as const,
  };
  const snap = demoAnalyticsService.getDashboardSnapshot(filters);
  assert.equal(snap.isSyntheticDemo, true);
  assert.equal(snap.agents.length, 7);
  const csv = demoAnalyticsService.exportCsvReport(filters, snap);
  assert.ok(csv.startsWith('# PERCEPTRON_DEMO_SYNTHETIC_REPORT'));

  assert.equal(prototypeAssetLoader.engine, 'three-procedural-lazy-webgl2');
  assert.equal(prototypeAssetLoader.supports3DRuntime, true);
  assert.equal(prototypeAssetLoader.getProceduralCatalog().length, 10);
  assert.equal(
    prototypeAssetLoader
      .getProceduralCatalog()
      .every((slot) => slot.source === 'procedural'),
    true
  );
  assert.equal(prototypeAssetLoader.getBudgetManifest().sceneEngineLoaded, false);
  assert.equal(
    prototypeAssetLoader.getBudgetManifest().coldTransferMaxBytes,
    2 * 1024 * 1024
  );
  assert.equal(resolveInitialScreen('?screen=tech-demo-3d'), 'tech-demo-3d');
});
