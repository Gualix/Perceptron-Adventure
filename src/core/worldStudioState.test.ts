import assert from 'node:assert/strict';
import test from 'node:test';
import { getDefaultTerritoryBlueprint } from './worldGenerator';
import {
  appendReliefStampToBlueprint,
  applyCustomPalettePreset,
  applyReliefBrushPreset,
  canRedoBlueprintHistory,
  canUndoBlueprintHistory,
  clearReliefStampsFromBlueprint,
  createBlueprintHistory,
  DEFAULT_WORLD_STUDIO_LAYERS,
  LATAM_VILLAGE_PALETTES,
  MAX_WORLD_RELIEF_STAMPS,
  pushBlueprintHistory,
  redoBlueprintHistory,
  undoBlueprintHistory,
  updateCustomPaletteColor,
} from './worldStudioState';

test('World Studio history stack pushes, deduplicates, enforces max depth, and undoes/redoes cleanly', () => {
  const base = getDefaultTerritoryBlueprint('aldea_brisa_plaza');
  let history = createBlueprintHistory(base, 5);

  assert.equal(canUndoBlueprintHistory(history), false);
  assert.equal(canRedoBlueprintHistory(history), false);

  // Pushing an identical blueprint must be a no-op
  const samePush = pushBlueprintHistory(history, { ...base });
  assert.equal(samePush, history);

  for (let i = 1; i <= 7; i += 1) {
    history = pushBlueprintHistory(history, { ...base, seed: base.seed + i * 11 });
  }

  assert.equal(canUndoBlueprintHistory(history), true);
  assert.equal(history.past.length, 5);
  assert.equal(history.present.seed, base.seed + 77);
  assert.equal(history.past[0].seed, base.seed + 22);

  // Undo twice, then redo once
  history = undoBlueprintHistory(history);
  assert.equal(history.present.seed, base.seed + 66);
  assert.equal(canRedoBlueprintHistory(history), true);

  history = undoBlueprintHistory(history);
  assert.equal(history.present.seed, base.seed + 55);

  history = redoBlueprintHistory(history);
  assert.equal(history.present.seed, base.seed + 66);

  // Branching on a new edit clears the redo stack
  const branched = { ...history.present, seed: base.seed + 999 };
  history = pushBlueprintHistory(history, branched);
  assert.equal(canRedoBlueprintHistory(history), false);
  assert.equal(history.present.seed, branched.seed);
});

test('World Studio relief brushes (raise, lower, smooth, flatten) stay inside blueprint schema bounds', () => {
  const base = getDefaultTerritoryBlueprint('plaza_ciencia');

  const raised = applyReliefBrushPreset(base, 'raise', 8, 0.9);
  assert.ok(raised.elevation.amplitude >= base.elevation.amplitude);
  assert.ok(raised.elevation.amplitude <= 5.5);
  assert.ok(raised.elevation.terraceLevels >= 1 && raised.elevation.terraceLevels <= 4);

  const lowered = applyReliefBrushPreset(raised, 'lower', 8, 0.9);
  assert.ok(lowered.elevation.amplitude < raised.elevation.amplitude);
  assert.ok(lowered.elevation.amplitude >= 0.5);

  const smoothed = applyReliefBrushPreset(raised, 'smooth', 6, 0.7);
  assert.equal(smoothed.elevation.profile, 'gentle_rolling');
  assert.ok(smoothed.elevation.amplitude <= raised.elevation.amplitude);

  const flattened = applyReliefBrushPreset(raised, 'flatten', 6, 0.8);
  assert.equal(flattened.elevation.profile, 'gentle_rolling');
  assert.equal(flattened.elevation.terraceLevels, 1);
  assert.ok(flattened.elevation.amplitude >= 0.5 && flattened.elevation.amplitude <= 1.2);

  assert.deepEqual(DEFAULT_WORLD_STUDIO_LAYERS, {
    terrain: true,
    vegetation: true,
    structures: true,
    gameplay: true,
    atmosphere: true,
  });
});

test('World Studio direct 3D relief stamps cap at MAX_WORLD_RELIEF_STAMPS and reset cleanly', () => {
  const base = getDefaultTerritoryBlueprint('plaza_ciencia');
  let bp = base;

  for (let i = 0; i < MAX_WORLD_RELIEF_STAMPS + 10; i += 1) {
    bp = appendReliefStampToBlueprint(bp, {
      x: (i % 10) * 3 - 15,
      z: Math.floor(i / 10) * 3 - 10,
      radius: 4.5,
      mode: i % 2 === 0 ? 'raise' : 'lower',
      delta: i % 2 === 0 ? 1.1 : -1.1,
    });
  }

  assert.equal(bp.reliefStamps.length, MAX_WORLD_RELIEF_STAMPS);
  const cleared = clearReliefStampsFromBlueprint(bp);
  assert.equal(cleared.reliefStamps.length, 0);
  // Clearing when already empty is a no-op reference return
  assert.equal(clearReliefStampsFromBlueprint(cleared), cleared);
});

test('World Studio Latin American palette presets and custom hex overrides apply and reset cleanly', () => {
  const base = getDefaultTerritoryBlueprint('plaza_ciencia');
  assert.equal(LATAM_VILLAGE_PALETTES.length, 5);

  const cartagena = applyCustomPalettePreset(base, 'cartagena_caribe');
  assert.equal(cartagena.customPalette?.presetId, 'cartagena_caribe');
  assert.equal(cartagena.customPalette?.wallHex, '#f4e5b8');

  const edited = updateCustomPaletteColor(cartagena, 'roofHex', '#b8422b');
  assert.equal(edited.customPalette?.roofHex, '#b8422b');
  assert.equal(edited.customPalette?.presetId, 'custom');

  // Invalid hex color string is safely ignored
  const ignored = updateCustomPaletteColor(edited, 'roofHex', 'not-a-color');
  assert.equal(ignored, edited);

  const reset = applyCustomPalettePreset(edited, null);
  assert.equal(reset.customPalette, null);
});
