import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeMenuAudioMix,
  computeMenuHarmonicTransition,
  getOrchestralChordAtStep,
  isMenuAudioScreenActive,
  MENU_ORCHESTRAL_PROGRESSION,
  resolveMenuOrchestrationScene,
} from './menuAudio';

const BASE_PREFS = {
  masterVolume: 80,
  musicVolume: 70,
  sfxVolume: 85,
  muted: false,
} as const;

test('menuAudio maps every screen to its adaptive orchestral scene and silences 3D handoff', () => {
  assert.equal(resolveMenuOrchestrationScene('splash'), 'splash_horizon');
  assert.equal(resolveMenuOrchestrationScene('menu'), 'menu_overture');
  assert.equal(resolveMenuOrchestrationScene('character-creator'), 'creator_atelier');
  assert.equal(resolveMenuOrchestrationScene('intro'), 'intro_chronicle');
  assert.equal(resolveMenuOrchestrationScene('settings'), 'subscreen_velvet');
  assert.equal(resolveMenuOrchestrationScene('continue'), 'subscreen_velvet');
  assert.equal(resolveMenuOrchestrationScene('credits'), 'subscreen_velvet');
  assert.equal(resolveMenuOrchestrationScene('tech-demo-3d'), 'silent_handoff');
  assert.equal(resolveMenuOrchestrationScene('admin-mock'), 'silent_handoff');

  assert.equal(isMenuAudioScreenActive('splash'), true);
  assert.equal(isMenuAudioScreenActive('menu'), true);
  assert.equal(isMenuAudioScreenActive('tech-demo-3d'), false);
  assert.equal(isMenuAudioScreenActive('admin-mock'), false);
});

test('computeMenuAudioMix evolves wind, strings, harp, and filter cutoff naturally across screens', () => {
  const splashMix = computeMenuAudioMix({
    screen: 'splash',
    palette: 'adventure',
    preferences: BASE_PREFS,
    reducedMotion: false,
  });
  const menuMix = computeMenuAudioMix({
    screen: 'menu',
    palette: 'adventure',
    preferences: BASE_PREFS,
    reducedMotion: false,
  });
  const creatorMix = computeMenuAudioMix({
    screen: 'character-creator',
    palette: 'adventure',
    preferences: BASE_PREFS,
    reducedMotion: false,
  });
  const settingsMix = computeMenuAudioMix({
    screen: 'settings',
    palette: 'adventure',
    preferences: BASE_PREFS,
    reducedMotion: false,
  });
  const worldHandoff = computeMenuAudioMix({
    screen: 'tech-demo-3d',
    palette: 'adventure',
    preferences: BASE_PREFS,
    reducedMotion: false,
  });

  // Splash emphasizes alpine wind & crystal shimmer; Menu blooms strings & harp overture
  assert.ok(splashMix.windRidgeGain > menuMix.windRidgeGain);
  assert.ok(menuMix.stringsPadGain > splashMix.stringsPadGain);
  assert.ok(menuMix.harpMotifGain > splashMix.harpMotifGain);

  // Creator atelier highlights nimble plucked motif with lighter ridge wind
  assert.ok(creatorMix.harpMotifGain >= menuMix.harpMotifGain);
  assert.ok(creatorMix.windRidgeGain < splashMix.windRidgeGain);

  // Settings applies velvet lowpass filter for relaxed reading
  assert.ok(settingsMix.musicFilterCutoffHz < menuMix.musicFilterCutoffHz);

  // Entering 3D world zeroes all menu audio beds cleanly
  assert.equal(worldHandoff.active, false);
  assert.equal(worldHandoff.stringsPadGain, 0);
  assert.equal(worldHandoff.windRidgeGain, 0);
});

test('computeMenuAudioMix adapts timbre to palette and softens motion under reducedMotion', () => {
  const duskMix = computeMenuAudioMix({
    screen: 'menu',
    palette: 'dusk',
    preferences: BASE_PREFS,
    reducedMotion: false,
  });
  const frostMix = computeMenuAudioMix({
    screen: 'menu',
    palette: 'frost',
    preferences: BASE_PREFS,
    reducedMotion: false,
  });
  const reducedMix = computeMenuAudioMix({
    screen: 'menu',
    palette: 'adventure',
    preferences: BASE_PREFS,
    reducedMotion: true,
  });
  const normalMix = computeMenuAudioMix({
    screen: 'menu',
    palette: 'adventure',
    preferences: BASE_PREFS,
    reducedMotion: false,
  });

  assert.ok(frostMix.windBrightness > duskMix.windBrightness);
  assert.ok(frostMix.musicFilterCutoffHz > duskMix.musicFilterCutoffHz);
  assert.ok(duskMix.bassPedalGain > frostMix.bassPedalGain);

  assert.ok(reducedMix.gustModulationDepth < normalMix.gustModulationDepth);
  assert.ok(reducedMix.motifIntervalSec > normalMix.motifIntervalSec);
  assert.ok(reducedMix.harpMotifGain < normalMix.harpMotifGain);
});

test('getOrchestralChordAtStep wraps deterministically across all Lydian chords', () => {
  assert.equal(MENU_ORCHESTRAL_PROGRESSION.length, 4);
  assert.equal(getOrchestralChordAtStep(0).id, 'Dmaj9');
  assert.equal(getOrchestralChordAtStep(4).id, 'Dmaj9');
  assert.equal(getOrchestralChordAtStep(-1).id, 'Gmaj9');
  for (let i = 0; i < 4; i += 1) {
    const chord = getOrchestralChordAtStep(i);
    assert.equal(chord.padVoicesHz.length, 4);
    assert.ok(chord.harpNotesHz.length >= 5);
  }
});

test('computeMenuHarmonicTransition crafts Lydian harp-arpeggio bridge cadence from Splash to Main Menu', () => {
  const bridge = computeMenuHarmonicTransition('splash_horizon', 'menu_overture', false);
  assert.equal(bridge.kind, 'splash_to_menu_cadence');
  assert.ok(bridge.bridgeChordHz !== null);
  assert.equal(bridge.bridgeChordHz.length, 4);
  assert.equal(bridge.targetChordStep, 0);
  assert.ok(bridge.stringsCrossfadeTauSec >= 1.0);
  assert.ok(bridge.windCrossfadeTauSec >= 1.1);
  assert.ok(bridge.auraVoiceBoost > 0.7);
  assert.equal(bridge.arpeggioNotes.length, 5);
  // Ascending frequencies and progressive stereo sweep
  for (let i = 1; i < bridge.arpeggioNotes.length; i += 1) {
    assert.ok(bridge.arpeggioNotes[i]!.freqHz > bridge.arpeggioNotes[i - 1]!.freqHz);
    assert.ok(bridge.arpeggioNotes[i]!.delaySec > bridge.arpeggioNotes[i - 1]!.delaySec);
    assert.ok(bridge.arpeggioNotes[i]!.pan > bridge.arpeggioNotes[i - 1]!.pan);
  }

  // Reduced motion keeps a calm, slower 2-note harmonic bridge
  const reducedBridge = computeMenuHarmonicTransition(
    'splash_horizon',
    'menu_overture',
    true
  );
  assert.equal(reducedBridge.kind, 'splash_to_menu_cadence');
  assert.equal(reducedBridge.arpeggioNotes.length, 2);
  assert.ok(reducedBridge.stringsCrossfadeTauSec > bridge.stringsCrossfadeTauSec);
  assert.ok(reducedBridge.auraVoiceBoost < bridge.auraVoiceBoost);

  // Complementary transitions
  assert.equal(
    computeMenuHarmonicTransition('menu_overture', 'splash_horizon', false).kind,
    'menu_to_splash_release'
  );
  assert.equal(
    computeMenuHarmonicTransition('menu_overture', 'creator_atelier', false).kind,
    'atelier_bloom'
  );
  assert.equal(
    computeMenuHarmonicTransition('menu_overture', 'subscreen_velvet', false).kind,
    'velvet_settle'
  );
  assert.equal(
    computeMenuHarmonicTransition('menu_overture', 'silent_handoff', false).kind,
    'silent_handoff'
  );
  assert.equal(
    computeMenuHarmonicTransition('menu_overture', 'menu_overture', false).kind,
    'steady'
  );
});
