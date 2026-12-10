import assert from 'node:assert/strict';
import test from 'node:test';
import { createDefaultSettings, sanitizeSettings } from './settings';
import { computeSpatialAudioMix } from './spatialAudio';
import {
  applyAtmospherePreferences,
  clampTimeHour,
  createInitialWeatherState,
  DEFAULT_ATMOSPHERE_PREFERENCES,
  evaluateDiurnalLighting,
  evaluateWorldAtmosphere,
  formatTimeOfDay,
  resolveZoneAtmosphereWeights,
  stepWeatherState,
  TIME_PRESET_HOURS,
} from './weatherSystem';

test('24h diurnal lighting transitions smoothly across dawn, day, dusk, and moonlit night', () => {
  const dawn = evaluateDiurnalLighting(TIME_PRESET_HOURS.dawn);
  const noon = evaluateDiurnalLighting(TIME_PRESET_HOURS.noon);
  const dusk = evaluateDiurnalLighting(TIME_PRESET_HOURS.dusk);
  const night = evaluateDiurnalLighting(TIME_PRESET_HOURS.night);

  assert.equal(dawn.period, 'dawn');
  assert.equal(noon.period, 'day');
  assert.equal(dusk.period, 'dusk');
  assert.equal(night.period, 'night');

  // Noon has strongest daylight and zero stars; night has stars and moonlit key light
  assert.ok(noon.daylightFactor > 0.95);
  assert.equal(noon.starFactor, 0);
  assert.ok(noon.sunIntensityFactor > night.sunIntensityFactor);

  assert.ok(night.starFactor > 0.6, 'Night sky must reveal subtle procedural stars');
  assert.ok(night.daylightFactor < 0.05);
  assert.ok(
    night.sunIntensityFactor >= 0.3,
    'Night must remain clearly readable via moonlight'
  );

  // Hour wrapping and formatting
  assert.equal(clampTimeHour(-2), 22);
  assert.equal(clampTimeHour(26.5), 2.5);
  assert.equal(formatTimeOfDay(6.5), '06:30');
  assert.equal(formatTimeOfDay(22.25), '22:15');
  assert.equal(formatTimeOfDay(24), '00:00');
});

test('Weather state machine supports continuous 24h auto cycle, automatic weather transitions, manual overrides, and reducedMotion', () => {
  let state = createInitialWeatherState(DEFAULT_ATMOSPHERE_PREFERENCES);
  assert.equal(state.timeCycleMode, 'auto');
  assert.equal(state.weatherMode, 'auto');

  // Advance continuous 24h cycle and automatic weather schedule
  const startHour = state.timeOfDayHours;
  for (let i = 0; i < 40; i += 1) {
    state = stepWeatherState(state, 1.5, false);
  }
  assert.notEqual(
    state.timeOfDayHours,
    startHour,
    'Auto time cycle must advance smoothly over 24h'
  );

  // Manual light_rain override ramps rainFactor toward 1 smoothly
  let rainy = applyAtmospherePreferences(state, {
    timeCycleMode: 'fixed',
    fixedTimeHour: 21.5,
    weatherMode: 'light_rain',
    ambientParticlesEnabled: true,
  });
  for (let i = 0; i < 20; i += 1) {
    rainy = stepWeatherState(rainy, 0.5, false);
  }
  assert.equal(rainy.timeOfDayHours, 21.5);
  assert.equal(rainy.targetCondition, 'light_rain');
  assert.ok(
    rainy.rainFactor > 0.65 && rainy.rainFactor <= 0.85,
    `Expected gentle light rainFactor in (0.65, 0.85] (got ${rainy.rainFactor})`
  );
  assert.ok(rainy.fogFactor > 0.45);

  // reducedMotion pauses clock drift and snaps weather transitions without jitter
  const reduced = stepWeatherState(
    applyAtmospherePreferences(rainy, {
      timeCycleMode: 'auto',
      weatherMode: 'mist',
    }),
    5.0,
    true
  );
  assert.equal(reduced.timeOfDayHours, rainy.timeOfDayHours);
  assert.equal(reduced.rainFactor, 0);
  assert.ok(reduced.fogFactor > 0.7);
});

test('World atmosphere suppresses rain/particles indoors and weights forest fireflies vs plaza dust by zone and time', () => {
  const forestWeights = resolveZoneAtmosphereWeights({ zoneId: 'bosque_datos' });
  const plazaWeights = resolveZoneAtmosphereWeights({ zoneId: 'aldea_brisa_plaza' });
  const indoorWeights = resolveZoneAtmosphereWeights({ zoneId: 'aldea_brisa_casa' });

  assert.ok(
    forestWeights.fireflyBaseWeight > plazaWeights.fireflyBaseWeight,
    'Forest zones must favor fireflies over village plaza'
  );
  assert.ok(
    plazaWeights.plazaDustBaseWeight > forestWeights.plazaDustBaseWeight,
    'Plaza zones must favor sunlit suspended dust motes'
  );
  assert.equal(indoorWeights.isIndoor, true);
  assert.equal(indoorWeights.fireflyBaseWeight, 0);
  assert.ok(
    indoorWeights.plazaDustBaseWeight > 0 &&
      indoorWeights.plazaDustBaseWeight < plazaWeights.plazaDustBaseWeight,
    'Indoor room keeps only subtle sunbeam motes compared to open plaza'
  );
  assert.equal(indoorWeights.rainAllowed, false);

  // Clear night in forest -> high firefly intensity, low plaza dust
  const nightForestState = stepWeatherState(
    createInitialWeatherState({
      timeCycleMode: 'fixed',
      fixedTimeHour: 22.0,
      weatherMode: 'clear',
      ambientParticlesEnabled: true,
    }),
    1.0,
    true
  );
  const nightForest = evaluateWorldAtmosphere(nightForestState, {
    zoneId: 'bosque_datos',
    ambientParticlesEnabled: true,
  });
  assert.ok(
    nightForest.fireflyIntensity > 0.7,
    `Forest night fireflies must bloom (got ${nightForest.fireflyIntensity})`
  );
  assert.ok(nightForest.plazaDustIntensity < 0.12);

  // Sunny midday in plaza -> visible plaza dust motes, zero fireflies
  const noonPlazaState = stepWeatherState(
    createInitialWeatherState({
      timeCycleMode: 'fixed',
      fixedTimeHour: 13.0,
      weatherMode: 'clear',
      ambientParticlesEnabled: true,
    }),
    1.0,
    true
  );
  const noonPlaza = evaluateWorldAtmosphere(noonPlazaState, {
    zoneId: 'aldea_brisa_plaza',
    ambientParticlesEnabled: true,
  });
  assert.ok(
    noonPlaza.plazaDustIntensity > 0.5,
    `Sunny plaza must have suspended dust motes (got ${noonPlaza.plazaDustIntensity})`
  );
  assert.equal(noonPlaza.fireflyIntensity, 0);

  // Disabling ambientParticlesEnabled zeroes both particle channels cleanly
  const disabledParticles = evaluateWorldAtmosphere(nightForestState, {
    zoneId: 'bosque_datos',
    ambientParticlesEnabled: false,
  });
  assert.equal(disabledParticles.fireflyIntensity, 0);
  assert.equal(disabledParticles.plazaDustIntensity, 0);

  // Indoor zone suppresses exterior rain visuals & fireflies while keeping rainAudioLevel for muffled roof audio
  const rainyIndoorState = stepWeatherState(
    createInitialWeatherState({
      timeCycleMode: 'fixed',
      fixedTimeHour: 15.0,
      weatherMode: 'light_rain',
      ambientParticlesEnabled: true,
    }),
    1.0,
    true
  );
  const indoorRain = evaluateWorldAtmosphere(rainyIndoorState, {
    zoneId: 'aldea_brisa_casa',
    ambientParticlesEnabled: true,
  });
  assert.equal(indoorRain.visualRainFactor, 0);
  assert.equal(indoorRain.fireflyIntensity, 0);
  assert.ok(indoorRain.rainAudioLevel > 0.65);
});

test('Settings sanitization validates weather fields and spatialAudio mixes outdoor vs muffled indoor rain cleanly', () => {
  const defaults = createDefaultSettings(false);
  assert.equal(defaults.timeCycleMode, 'auto');
  assert.equal(defaults.weatherMode, 'auto');
  assert.equal(defaults.ambientParticlesEnabled, true);

  const sanitized = sanitizeSettings(
    {
      timeCycleMode: 'fixed',
      fixedTimeHour: 19.25,
      weatherMode: 'light_rain',
      ambientParticlesEnabled: false,
    },
    false
  );
  assert.equal(sanitized.timeCycleMode, 'fixed');
  assert.equal(sanitized.fixedTimeHour, 19.25);
  assert.equal(sanitized.weatherMode, 'light_rain');
  assert.equal(sanitized.ambientParticlesEnabled, false);

  const fallback = sanitizeSettings(
    {
      timeCycleMode: 'invalid_mode',
      fixedTimeHour: Number.NaN,
      weatherMode: 'blizzard',
      ambientParticlesEnabled: 'yes',
    },
    false
  );
  assert.equal(fallback.timeCycleMode, defaults.timeCycleMode);
  assert.equal(fallback.weatherMode, defaults.weatherMode);
  assert.equal(fallback.ambientParticlesEnabled, true);

  // Spatial audio rain mix: outdoor drizzle vs muffled indoor roof rain
  const prefs = { masterVolume: 80, musicVolume: 70, sfxVolume: 80, muted: false };
  const outdoorMix = computeSpatialAudioMix(
    { zoneId: 'aldea_brisa_plaza', x: 0, z: 0, cameraYaw: 0, rainIntensity: 1 },
    prefs
  );
  const indoorMix = computeSpatialAudioMix(
    { zoneId: 'aldea_brisa_casa', x: 0, z: 0, cameraYaw: 0, rainIntensity: 1 },
    prefs
  );
  assert.ok(outdoorMix.weatherAudio.rainOutdoor > 0.15);
  assert.equal(outdoorMix.weatherAudio.rainIndoorMuffled, 0);
  assert.ok(outdoorMix.weatherAudio.dropletChance > 0);
  assert.equal(indoorMix.weatherAudio.rainOutdoor, 0);
  assert.ok(indoorMix.weatherAudio.rainIndoorMuffled > 0.1);
});
