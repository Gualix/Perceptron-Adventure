import assert from 'node:assert/strict';
import test from 'node:test';
import { LOCALE_CATALOGS } from '../content/locales';
import {
  ACCESSORY_COLOR_OPTIONS,
  ACCESSORY_OPTIONS,
  BACK_GEAR_OPTIONS,
  CANONICAL_MITO_APPEARANCE,
  EYEBROW_STYLE_OPTIONS,
  EYE_COLOR_OPTIONS,
  FACIAL_FEATURE_OPTIONS,
  FOOTWEAR_OPTIONS,
  HAIR_COLOR_OPTIONS,
  HAIRSTYLE_OPTIONS,
  MATERIAL_FINISH_OPTIONS,
  OUTFIT_COLOR_OPTIONS,
  OUTFIT_OPTIONS,
  OUTFIT_PATTERN_OPTIONS,
  PANTS_COLOR_OPTIONS,
  resolveAccessoryPalette,
  resolveOutfitPalette,
  SKIN_TONE_OPTIONS,
} from '../content/avatarCatalog';
import { migrateSaveSnapshot } from './saveMigrations';
import {
  APPEARANCE_HISTORY_LIMIT,
  areAppearancesEqual,
  clampBodyBuild,
  clampBodyHeight,
  createAppearanceHistory,
  createDefaultProtagonistProfile,
  CREATOR_DRAFT_SCHEMA_VERSION,
  CREATOR_STYLE_PRESETS,
  isCreatorDraftDifferentFromProfile,
  pushAppearanceHistory,
  sanitizeAppearance,
  sanitizeCreatorCategory,
  sanitizeCreatorDraft,
  undoAppearanceHistory,
} from './avatar';
import { SUPPORTED_LOCALES, translateKey } from './i18n';

const REQUIRED_CREATOR_KEYS: readonly {
  readonly key: string;
  readonly params?: Readonly<Record<string, string | number>>;
}[] = [
  { key: 'brand.archipelago' },
  { key: 'brand.title' },
  { key: 'brand.subtitle' },
  { key: 'creator.heading' },
  { key: 'creator.resetMitoCta' },
  { key: 'creator.randomizeCta' },
  { key: 'creator.nameLabel' },
  { key: 'creator.nameHint' },
  { key: 'creator.replayIntroCta' },
  { key: 'creator.tabs.faceHair' },
  { key: 'creator.tabs.clothing' },
  { key: 'creator.tabs.gear' },
  { key: 'creator.tabs.finish' },
  { key: 'creator.viewAngles.front' },
  { key: 'creator.viewAngles.threeQuarter' },
  { key: 'creator.viewAngles.back' },
  { key: 'creator.poses.idle' },
  { key: 'creator.poses.walk' },
  { key: 'creator.poses.run' },
  { key: 'creator.sections.hairstyle' },
  { key: 'creator.sections.hairColor' },
  { key: 'creator.sections.eyebrowStyle' },
  { key: 'creator.sections.facialFeature' },
  { key: 'creator.sections.eyeColor' },
  { key: 'creator.sections.skinTone' },
  { key: 'creator.sections.outfit' },
  { key: 'creator.sections.outfitColor' },
  { key: 'creator.sections.outfitPattern' },
  { key: 'creator.sections.pantsColor' },
  { key: 'creator.sections.footwear' },
  { key: 'creator.sections.backGear' },
  { key: 'creator.sections.accessory' },
  { key: 'creator.sections.accessoryColor' },
  { key: 'creator.sections.materialFinish' },
  { key: 'creator.studio3d.modeLabel3d' },
  { key: 'creator.studio3d.loading' },
  { key: 'creator.studio3d.canvasAria', params: { playerName: 'Mito' } },
  { key: 'creator.validation.empty' },
  { key: 'creator.validation.tooShort', params: { min: 2 } },
  { key: 'creator.validation.tooLong', params: { max: 20 } },
  { key: 'creator.validation.forbiddenCharacters' },
  { key: 'creator.validation.personalInfo' },
  { key: 'creatorStudio.subtitle' },
  { key: 'creatorStudio.saveAndContinue' },
  { key: 'creatorStudio.backToMenu' },
  { key: 'creatorStudio.useMito' },
  { key: 'creatorStudio.namePlaceholder' },
  { key: 'creatorStudio.charsCount', params: { count: 4, max: 20 } },
  { key: 'creatorStudio.dragAndZoomHint' },
  { key: 'creatorStudio.zoomInAria' },
  { key: 'creatorStudio.zoomOutAria' },
  { key: 'creatorStudio.resetRotationAria' },
  { key: 'creatorStudio.undoButton' },
  { key: 'creatorStudio.undoAria' },
  { key: 'creatorStudio.tabColors' },
  { key: 'creatorStudio.tabView' },
  { key: 'creatorStudio.viewCameraTitle' },
  { key: 'creatorStudio.viewPoseTitle' },
  { key: 'creatorStudio.viewZoomTitle' },
  { key: 'creatorStudio.presetsTitle' },
  { key: 'creatorStudio.presetsToggleAria' },
  { key: 'creatorStudio.sectionJumpAria' },
  { key: 'creatorStudio.presets.breezeClassic' },
  { key: 'creatorStudio.presets.windGuardian' },
  { key: 'creatorStudio.presets.dawnChronicler' },
  { key: 'creatorStudio.presets.workshopScout' },
  { key: 'creatorStudio.presets.windPilot' },
  { key: 'creatorStudio.presets.crystalScholar' },
  { key: 'creatorStudio.presets.hillsRanger' },
  { key: 'creatorStudio.presets.horizonNomad' },
  { key: 'creatorStudio.emotesTitle' },
  { key: 'creatorStudio.emoteLoopToggle' },
  { key: 'creatorStudio.emoteLoopAria' },
  { key: 'creatorStudio.emotes.wave' },
  { key: 'creatorStudio.emotes.celebrate' },
  { key: 'creatorStudio.emotes.think' },
  { key: 'creatorStudio.emotes.inspect' },
  { key: 'creatorStudio.emotes.jump' },
  { key: 'creatorStudio.draft.saved' },
  { key: 'creatorStudio.draft.restored' },
  { key: 'creatorStudio.draft.discardAction' },
  { key: 'creatorStudio.draft.discardAria' },
  { key: 'creatorStudio.draft.discarded' },
  { key: 'creatorStudio.actionsMenuButton' },
  { key: 'creatorStudio.actionsMenuAria' },
  { key: 'creatorStudio.bodyProportionsTitle' },
  { key: 'creatorStudio.bodyHeightLabel' },
  { key: 'creatorStudio.bodyBuildLabel' },
  { key: 'creatorStudio.npcGearTab' },
  { key: 'creatorStudio.bodyPresets.short' },
  { key: 'creatorStudio.bodyPresets.medium' },
  { key: 'creatorStudio.bodyPresets.tall' },
  { key: 'creatorStudio.bodyPresets.veryTall' },
  { key: 'creatorStudio.bodyPresets.slender' },
  { key: 'creatorStudio.bodyPresets.standard' },
  { key: 'creatorStudio.bodyPresets.sturdy' },
  { key: 'creatorStudio.bodyPresets.broad' },
];

test('All Character Creator i18n keys resolve cleanly without raw keys or uninterpolated braces across all 5 locales', () => {
  for (const descriptor of SUPPORTED_LOCALES) {
    const locale = descriptor.code;
    const isolatedCatalog = {
      es: LOCALE_CATALOGS[locale],
      en: LOCALE_CATALOGS[locale],
      'pt-BR': LOCALE_CATALOGS[locale],
      ja: LOCALE_CATALOGS[locale],
      hi: LOCALE_CATALOGS[locale],
    };
    for (const entry of REQUIRED_CREATOR_KEYS) {
      const value = translateKey(isolatedCatalog, locale, entry.key, entry.params);
      assert.notEqual(
        value,
        entry.key,
        `Missing translation for "${entry.key}" in locale "${locale}"`
      );
      assert.ok(
        value.trim().length > 0,
        `Empty translation for "${entry.key}" in locale "${locale}"`
      );
      assert.equal(
        /\{\{?\w+\}?\}/.test(value),
        false,
        `Uninterpolated placeholder in "${entry.key}" (${locale}): "${value}"`
      );
    }
  }
});

test('Appearance undo history deduplicates unchanged commits, enforces cap, and steps back deterministically', () => {
  let history = createAppearanceHistory(CANONICAL_MITO_APPEARANCE);
  assert.equal(history.past.length, 0);

  // Pushing identical appearance must be a no-op
  history = pushAppearanceHistory(history, { ...CANONICAL_MITO_APPEARANCE });
  assert.equal(history.past.length, 0);

  // Push distinct edits
  const step1 = { ...CANONICAL_MITO_APPEARANCE, hairstyle: 'high-ponytail' as const };
  const step2 = { ...step1, hairColor: 'copper-rust' as const };
  history = pushAppearanceHistory(history, step1);
  history = pushAppearanceHistory(history, step2);
  assert.equal(history.past.length, 2);
  assert.equal(history.present.hairColor, 'copper-rust');

  // Undo back to step1, then back to canonical
  history = undoAppearanceHistory(history);
  assert.equal(areAppearancesEqual(history.present, step1), true);
  assert.equal(history.past.length, 1);

  history = undoAppearanceHistory(history);
  assert.equal(areAppearancesEqual(history.present, CANONICAL_MITO_APPEARANCE), true);
  assert.equal(history.past.length, 0);

  // Undo on empty past stays safe
  const unchanged = undoAppearanceHistory(history);
  assert.equal(areAppearancesEqual(unchanged.present, CANONICAL_MITO_APPEARANCE), true);

  // Verify history stack cap
  let capped = createAppearanceHistory(CANONICAL_MITO_APPEARANCE);
  for (let i = 0; i < APPEARANCE_HISTORY_LIMIT + 8; i += 1) {
    const next =
      i % 2 === 0
        ? CREATOR_STYLE_PRESETS[1]!.appearance
        : CREATOR_STYLE_PRESETS[2]!.appearance;
    capped = pushAppearanceHistory(capped, next);
  }
  assert.equal(capped.past.length, APPEARANCE_HISTORY_LIMIT);
});

test('Curated creator style presets are valid canonical appearances with distinct silhouettes', () => {
  assert.equal(CREATOR_STYLE_PRESETS.length, 8);
  for (const preset of CREATOR_STYLE_PRESETS) {
    const sanitized = sanitizeAppearance(preset.appearance);
    assert.equal(
      areAppearancesEqual(sanitized, preset.appearance),
      true,
      `Preset "${preset.id}" must contain only valid catalog IDs`
    );
  }
  // Ensure every preset is distinct from every other preset
  for (let i = 0; i < CREATOR_STYLE_PRESETS.length; i += 1) {
    for (let j = i + 1; j < CREATOR_STYLE_PRESETS.length; j += 1) {
      assert.equal(
        areAppearancesEqual(
          CREATOR_STYLE_PRESETS[i]!.appearance,
          CREATOR_STYLE_PRESETS[j]!.appearance
        ),
        false,
        `Presets "${CREATOR_STYLE_PRESETS[i]!.id}" and "${CREATOR_STYLE_PRESETS[j]!.id}" must differ`
      );
    }
  }
});

test('Expanded creator catalog counts, outfit dye resolution, and full 5-locale option key coverage', () => {
  assert.equal(HAIRSTYLE_OPTIONS.length, 17);
  assert.equal(HAIR_COLOR_OPTIONS.length, 12);
  assert.equal(OUTFIT_OPTIONS.length, 12);
  assert.equal(OUTFIT_COLOR_OPTIONS.length, 9);
  assert.equal(OUTFIT_PATTERN_OPTIONS.length, 8);
  assert.equal(PANTS_COLOR_OPTIONS.length, 8);
  assert.equal(BACK_GEAR_OPTIONS.length, 7);
  assert.equal(FOOTWEAR_OPTIONS.length, 10);
  assert.equal(ACCESSORY_OPTIONS.length, 10);
  assert.equal(ACCESSORY_COLOR_OPTIONS.length, 8);
  assert.equal(MATERIAL_FINISH_OPTIONS.length, 7);

  // Backward compatibility: missing outfitColor, outfitPattern, and accessoryColor default cleanly
  const legacySanitized = sanitizeAppearance({
    hairstyle: 'layered-wolf',
    outfit: 'ranger-parka',
  });
  assert.equal(legacySanitized.outfitColor, 'default');
  assert.equal(legacySanitized.outfitPattern, 'solid');
  assert.equal(legacySanitized.accessoryColor, 'default');
  assert.equal(legacySanitized.hairstyle, 'layered-wolf');
  assert.equal(legacySanitized.outfit, 'ranger-parka');

  // Invalid dye, pattern, accessoryColor, and materialFinish fall back cleanly
  const invalidValues = sanitizeAppearance({
    outfitColor: 'neon-plasma' as never,
    outfitPattern: 'hologram-glitch' as never,
    accessoryColor: 'chrome-mirror' as never,
    materialFinish: 'glossy-plastic' as never,
  });
  assert.equal(invalidValues.outfitColor, 'default');
  assert.equal(invalidValues.outfitPattern, 'solid');
  assert.equal(invalidValues.accessoryColor, 'default');
  assert.equal(invalidValues.materialFinish, 'matte-cloth');

  // areAppearancesEqual detects outfitColor, outfitPattern, and accessoryColor differences
  assert.equal(
    areAppearancesEqual(CANONICAL_MITO_APPEARANCE, {
      ...CANONICAL_MITO_APPEARANCE,
      outfitColor: 'cobalt-sky',
    }),
    false
  );
  assert.equal(
    areAppearancesEqual(CANONICAL_MITO_APPEARANCE, {
      ...CANONICAL_MITO_APPEARANCE,
      outfitPattern: 'grid-tartan',
    }),
    false
  );
  assert.equal(
    areAppearancesEqual(CANONICAL_MITO_APPEARANCE, {
      ...CANONICAL_MITO_APPEARANCE,
      accessoryColor: 'brass-gold',
    }),
    false
  );

  // resolveAccessoryPalette marks default vs custom palettes cleanly
  const defaultAcc = resolveAccessoryPalette('default');
  assert.equal(defaultAcc.isCustom, false);
  const brassAcc = resolveAccessoryPalette('brass-gold');
  assert.equal(brassAcc.isCustom, true);
  assert.ok(brassAcc.primaryHex.startsWith('#') && brassAcc.accentHex.startsWith('#'));

  // migrateSaveSnapshot preserves outfitPattern & accessoryColor across save snapshots
  const migrated = migrateSaveSnapshot(
    {
      protagonistName: 'Mito',
      appearance: {
        ...CANONICAL_MITO_APPEARANCE,
        outfitPattern: 'chevron-trail',
        accessoryColor: 'cobalt-wind',
        materialFinish: 'mountain-wool',
      },
    },
    2
  );
  assert.equal(migrated.ok, true);
  assert.equal(migrated.snapshot?.appearance.outfitPattern, 'chevron-trail');
  assert.equal(migrated.snapshot?.appearance.accessoryColor, 'cobalt-wind');
  assert.equal(migrated.snapshot?.appearance.materialFinish, 'mountain-wool');

  const legacyMigrated = migrateSaveSnapshot(
    {
      protagonistName: 'Mito',
      appearance: {
        hairstyle: 'classic-breeze',
        outfit: 'breeze-tunic',
      },
    },
    1
  );
  assert.equal(legacyMigrated.ok, true);
  assert.equal(legacyMigrated.snapshot?.appearance.outfitPattern, 'solid');
  assert.equal(legacyMigrated.snapshot?.appearance.accessoryColor, 'default');

  // resolveOutfitPalette returns outfit defaults for 'default' and overrides for dyes
  for (const outfit of OUTFIT_OPTIONS) {
    const base = resolveOutfitPalette(outfit.id, 'default');
    assert.equal(base.primaryHex, outfit.primaryHex);
    assert.equal(base.shadeHex, outfit.shadeHex);
    assert.equal(base.accentHex, outfit.accentHex);

    const dyed = resolveOutfitPalette(outfit.id, 'ember-crimson');
    const dyeEntry = OUTFIT_COLOR_OPTIONS.find((item) => item.id === 'ember-crimson');
    assert.ok(dyeEntry);
    assert.equal(dyed.primaryHex, dyeEntry.primaryHex);
    assert.equal(dyed.shadeHex, dyeEntry.shadeHex);
    assert.equal(dyed.accentHex, dyeEntry.accentHex);
  }

  // Every single catalog option labelKey must resolve in all 5 locales without falling back
  const allOptionKeys = [
    ...HAIRSTYLE_OPTIONS,
    ...HAIR_COLOR_OPTIONS,
    ...EYEBROW_STYLE_OPTIONS,
    ...FACIAL_FEATURE_OPTIONS,
    ...EYE_COLOR_OPTIONS,
    ...SKIN_TONE_OPTIONS,
    ...OUTFIT_OPTIONS,
    ...OUTFIT_COLOR_OPTIONS,
    ...OUTFIT_PATTERN_OPTIONS,
    ...PANTS_COLOR_OPTIONS,
    ...BACK_GEAR_OPTIONS,
    ...FOOTWEAR_OPTIONS,
    ...ACCESSORY_OPTIONS,
    ...ACCESSORY_COLOR_OPTIONS,
    ...MATERIAL_FINISH_OPTIONS,
    ...CREATOR_STYLE_PRESETS,
  ].map((item) => item.labelKey);

  for (const descriptor of SUPPORTED_LOCALES) {
    const locale = descriptor.code;
    const isolatedCatalog = {
      es: LOCALE_CATALOGS[locale],
      en: LOCALE_CATALOGS[locale],
      'pt-BR': LOCALE_CATALOGS[locale],
      ja: LOCALE_CATALOGS[locale],
      hi: LOCALE_CATALOGS[locale],
    };
    for (const key of allOptionKeys) {
      const resolved = translateKey(isolatedCatalog, locale, key);
      assert.notEqual(
        resolved,
        key,
        `Missing catalog translation for "${key}" in "${locale}"`
      );
      assert.ok(
        resolved.trim().length > 0,
        `Empty catalog translation for "${key}" in "${locale}"`
      );
    }
  }
});

test('Creator draft sanitization strips invalid data, falls back cleanly, and detects real changes vs profile', () => {
  assert.equal(sanitizeCreatorDraft(null), null);
  assert.equal(sanitizeCreatorDraft('corrupted'), null);
  assert.equal(sanitizeCreatorDraft({}), null);

  assert.equal(sanitizeCreatorCategory('gear'), 'gear');
  assert.equal(sanitizeCreatorCategory('unknown-tab'), 'faceHair');

  const sanitized = sanitizeCreatorDraft({
    name: '  Lira\u0007  ',
    appearance: {
      hairstyle: 'high-ponytail',
      hairColor: 'not-a-real-color',
    },
    activeCategory: 'colors',
    updatedAt: '2026-12-10T12:00:00.000Z',
  });

  assert.ok(sanitized);
  assert.equal(sanitized.schemaVersion, CREATOR_DRAFT_SCHEMA_VERSION);
  assert.equal(sanitized.name, '  Lira  ');
  assert.equal(sanitized.appearance.hairstyle, 'high-ponytail');
  assert.equal(sanitized.appearance.hairColor, CANONICAL_MITO_APPEARANCE.hairColor);
  assert.equal(sanitized.activeCategory, 'colors');

  const profile = createDefaultProtagonistProfile();
  assert.equal(
    isCreatorDraftDifferentFromProfile(
      { name: '  Mito ', appearance: { ...CANONICAL_MITO_APPEARANCE } },
      profile
    ),
    false
  );
  assert.equal(
    isCreatorDraftDifferentFromProfile(
      { name: 'Lira', appearance: { ...CANONICAL_MITO_APPEARANCE } },
      profile
    ),
    true
  );
  assert.equal(
    isCreatorDraftDifferentFromProfile(
      {
        name: profile.name,
        appearance: { ...CANONICAL_MITO_APPEARANCE, outfit: 'guardian-coat' },
      },
      profile
    ),
    true
  );
});

test('Anatomical bodyHeight and bodyBuild clamp safely, affect equality, and roundtrip through save migrations', () => {
  assert.equal(clampBodyHeight(undefined), 1);
  assert.equal(clampBodyHeight(0.4), 0.8);
  assert.equal(clampBodyHeight(1.6), 1.24);
  assert.equal(clampBodyHeight(1.184), 1.18);

  assert.equal(clampBodyBuild(undefined), 1);
  assert.equal(clampBodyBuild(0.2), 0.78);
  assert.equal(clampBodyBuild(1.9), 1.28);
  assert.equal(clampBodyBuild(0.866), 0.87);

  const sanitized = sanitizeAppearance({
    ...CANONICAL_MITO_APPEARANCE,
    bodyHeight: 1.5,
    bodyBuild: 0.5,
  });
  assert.equal(sanitized.bodyHeight, 1.24);
  assert.equal(sanitized.bodyBuild, 0.78);

  // Legacy appearance without height/build defaults cleanly to 1.0
  const legacy = sanitizeAppearance({
    hairstyle: 'classic-breeze',
    outfit: 'breeze-tunic',
  });
  assert.equal(legacy.bodyHeight, 1);
  assert.equal(legacy.bodyBuild, 1);

  assert.equal(
    areAppearancesEqual(CANONICAL_MITO_APPEARANCE, {
      ...CANONICAL_MITO_APPEARANCE,
      bodyHeight: 1.18,
    }),
    false
  );
  assert.equal(
    areAppearancesEqual(CANONICAL_MITO_APPEARANCE, {
      ...CANONICAL_MITO_APPEARANCE,
      bodyBuild: 1.22,
    }),
    false
  );

  const migrated = migrateSaveSnapshot(
    {
      protagonistName: 'Mito',
      appearance: {
        ...CANONICAL_MITO_APPEARANCE,
        bodyHeight: 1.22,
        bodyBuild: 0.84,
      },
    },
    2
  );
  assert.equal(migrated.ok, true);
  assert.equal(migrated.snapshot?.appearance.bodyHeight, '1.22');
  assert.equal(migrated.snapshot?.appearance.bodyBuild, '0.84');
  const restoredAppearance = sanitizeAppearance(migrated.snapshot?.appearance);
  assert.equal(restoredAppearance.bodyHeight, 1.22);
  assert.equal(restoredAppearance.bodyBuild, 0.84);
});
