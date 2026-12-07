import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_BACKDROP_SEED,
  createSeededRng,
  generateArchipelagoBlueprint,
  getBackdropColorProfile,
} from './proceduralBackdrop';
import { VALID_PALETTES, VALID_UI_THEMES } from './settings';

test('seeded PRNG and procedural archipelago generator are deterministic and vary by seed', () => {
  const rngA = createSeededRng(12345);
  const rngB = createSeededRng(12345);
  for (let i = 0; i < 8; i += 1) {
    assert.equal(rngA(), rngB());
  }

  const world1 = generateArchipelagoBlueprint(DEFAULT_BACKDROP_SEED);
  const world2 = generateArchipelagoBlueprint(DEFAULT_BACKDROP_SEED);
  assert.deepEqual(world1, world2);

  const worldAlt = generateArchipelagoBlueprint(99881);
  assert.notDeepEqual(world1.stars[0], worldAlt.stars[0]);

  assert.equal(world1.stars.length, 48);
  assert.equal(world1.clouds.length, 11);
  for (const cloud of world1.clouds) {
    assert.ok(
      cloud.y >= 0.05 && cloud.y <= 0.35,
      `Cloud must stay in upper sky band (got y=${cloud.y})`
    );
  }
  assert.equal(world1.distantIslets.length, 4);
  assert.equal(world1.cottages.length, 4);
  assert.equal(world1.windmills.length, 2);
  assert.ok(world1.trees.length >= 12);
  assert.ok(world1.motes.length >= 20);
  assert.ok(world1.heroCenter.x > 0.5 && world1.heroCenter.x < 0.8);
});

test('all 6 palette x UI theme backdrop profiles define distinct dark and light skies', () => {
  for (const palette of VALID_PALETTES) {
    const darkColors = getBackdropColorProfile(palette, 'dark');
    const lightColors = getBackdropColorProfile(palette, 'light');

    assert.notEqual(darkColors.skyTop, lightColors.skyTop);
    assert.ok(darkColors.starOpacity > lightColors.starOpacity);

    for (const theme of VALID_UI_THEMES) {
      const profile = getBackdropColorProfile(palette, theme);
      assert.ok(profile.skyTop.startsWith('#'));
      assert.ok(profile.grassMid.startsWith('#'));
      assert.ok(profile.crystalBright.startsWith('#'));
      assert.equal(profile.treePalette.length, 3);
      assert.equal(profile.roofPalette.length, 3);
      assert.equal(
        profile.sunGlow,
        'rgba(0, 0, 0, 0)',
        `Strict Minimal Soft Neumorphism forbids decorative sun glow (${palette}/${theme})`
      );
      assert.equal(
        profile.crystalGlow,
        'rgba(0, 0, 0, 0)',
        `Strict Minimal Soft Neumorphism forbids decorative crystal glow (${palette}/${theme})`
      );
    }
  }
});
