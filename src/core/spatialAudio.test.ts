import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyTriggerSoundEvent,
  computeAudioBusGains,
  computeProximityFalloff,
  computeSpatialAudioMix,
  computeStereoPan,
  normalizeAudioSlider,
  resolveZoneAtmosphereProfile,
  SPATIAL_AUDIO_EMITTERS,
} from './spatialAudio';

test('normalizeAudioSlider and computeAudioBusGains respect mute, bounds, and perceptual curve', () => {
  assert.equal(normalizeAudioSlider(0), 0);
  assert.equal(normalizeAudioSlider(-25), 0);
  assert.equal(normalizeAudioSlider(100), 1);
  assert.equal(normalizeAudioSlider(150), 1);
  const mid = normalizeAudioSlider(50);
  assert.ok(mid > 0.25 && mid < 0.45, `Expected perceptual mid-curve, got ${mid}`);

  const muted = computeAudioBusGains({
    masterVolume: 80,
    musicVolume: 70,
    sfxVolume: 90,
    muted: true,
  });
  assert.deepEqual(muted, { master: 0, ambience: 0, sfx: 0 });

  const active = computeAudioBusGains({
    masterVolume: 75,
    musicVolume: 65,
    sfxVolume: 80,
    muted: false,
  });
  assert.ok(active.master > 0.5 && active.master < 0.75);
  assert.ok(active.sfx > active.ambience);
});

test('computeProximityFalloff and computeStereoPan produce smooth distance decay and camera-relative stereo', () => {
  assert.equal(computeProximityFalloff(0, 2.5, 12), 1);
  assert.equal(computeProximityFalloff(2.5, 2.5, 12), 1);
  assert.equal(computeProximityFalloff(12, 2.5, 12), 0);
  assert.equal(computeProximityFalloff(20, 2.5, 12), 0);

  const nearMid = computeProximityFalloff(5, 2.5, 12);
  const farMid = computeProximityFalloff(9.5, 2.5, 12);
  assert.ok(nearMid > farMid && farMid > 0 && nearMid < 1);

  // Camera yaw = 0 faces North (-Z), so +X is right (+pan) and -X is left (-pan)
  const rightPan = computeStereoPan(0, 0, 0, 6, 0);
  const leftPan = computeStereoPan(0, 0, 0, -6, 0);
  const frontPan = computeStereoPan(0, 0, 0, 0, -6);
  assert.ok(rightPan > 0.7, `Expected right pan > 0.7, got ${rightPan}`);
  assert.ok(leftPan < -0.7, `Expected left pan < -0.7, got ${leftPan}`);
  assert.ok(Math.abs(frontPan) < 1e-6, `Expected centered pan, got ${frontPan}`);

  // When camera rotates 90 deg CCW (yaw = PI/2, facing West -X), -Z is right (+pan)
  const rotatedRightPan = computeStereoPan(0, 0, Math.PI / 2, 0, -6);
  assert.ok(
    rotatedRightPan > 0.7,
    `Expected rotated right pan > 0.7, got ${rotatedRightPan}`
  );
});

test('computeSpatialAudioMix clearly differentiates abandoned bridge ruin vs forest portal in Aldea Brisa and forest zones', () => {
  const prefs = {
    masterVolume: 75,
    musicVolume: 65,
    sfxVolume: 80,
    muted: false,
  };

  // Standing beside the abandoned bridge portal (-2.0, 20.0)
  const atBridge = computeSpatialAudioMix(
    { zoneId: 'aldea_brisa_plaza', x: -2.0, z: 20.0, cameraYaw: 0 },
    prefs
  );
  assert.equal(atBridge.atmosphereProfile, 'village_breeze');
  assert.equal(atBridge.abandonedPortal.activeEmitterId, 'bridge_abandoned_science');
  assert.equal(atBridge.abandonedPortal.proximity, 1);
  assert.equal(atBridge.forestPortal.proximity, 0);
  assert.ok(
    atBridge.atmosphereWeights.villageBreeze < 0.6,
    'Village breeze should subtly duck near the eerie abandoned bridge portal'
  );

  // Standing beside the NW forest crystal portal (-9.6, -13.2)
  const atForestPortal = computeSpatialAudioMix(
    { zoneId: 'aldea_brisa_plaza', x: -9.6, z: -13.2, cameraYaw: 0 },
    prefs
  );
  assert.equal(atForestPortal.forestPortal.activeEmitterId, 'forest_to_sendero');
  assert.equal(atForestPortal.forestPortal.proximity, 1);
  assert.equal(atForestPortal.abandonedPortal.proximity, 0);
  assert.ok(
    atForestPortal.atmosphereWeights.forestMagic > 0.45,
    'Approaching the forest portal in Aldea Brisa should bloom magical forest atmosphere'
  );

  // Inside Bosque de Datos
  const inBosque = computeSpatialAudioMix(
    { zoneId: 'bosque_datos', x: 0, z: 0, cameraYaw: 0 },
    prefs
  );
  assert.equal(inBosque.atmosphereProfile, 'forest_magic');
  assert.equal(inBosque.atmosphereWeights.forestMagic, 1);
  assert.equal(inBosque.atmosphereWeights.villageBreeze, 0);
  assert.equal(inBosque.abandonedPortal.proximity, 0);

  // Inside Casa de Mito
  const inCasa = computeSpatialAudioMix(
    { zoneId: 'aldea_brisa_casa', x: 0, z: 0, cameraYaw: 0 },
    prefs
  );
  assert.equal(inCasa.atmosphereProfile, 'interior_warm');
  assert.equal(inCasa.atmosphereWeights.interiorWarm, 1);
  assert.equal(resolveZoneAtmosphereProfile('plaza_ciencia'), 'island_heights');
});

test('classifyTriggerSoundEvent maps abandoned portal inspection and forest portal travel distinctly', () => {
  assert.equal(
    classifyTriggerSoundEvent({
      id: 'inspect_islet_lookout',
      kind: 'inspect',
      zoneId: 'aldea_brisa_plaza',
    }),
    'inspect_abandoned_portal'
  );
  assert.equal(
    classifyTriggerSoundEvent({
      id: 'portal_plaza_to_sendero',
      kind: 'portal',
      zoneId: 'aldea_brisa_plaza',
      targetZoneId: 'sendero_cristales',
    }),
    'travel_forest_portal'
  );
  assert.equal(
    classifyTriggerSoundEvent({
      id: 'portal_bosque_to_sendero',
      kind: 'portal',
      zoneId: 'bosque_datos',
      targetZoneId: 'sendero_cristales',
    }),
    'travel_forest_portal'
  );
  assert.equal(
    classifyTriggerSoundEvent({
      id: 'portal_plaza_to_casa',
      kind: 'portal',
      zoneId: 'aldea_brisa_plaza',
      targetZoneId: 'aldea_brisa_casa',
    }),
    'travel_standard_portal'
  );
  assert.equal(
    classifyTriggerSoundEvent({
      id: 'inspect_plaza_beacon',
      kind: 'inspect',
      zoneId: 'aldea_brisa_plaza',
    }),
    'inspect_generic'
  );
  assert.ok(SPATIAL_AUDIO_EMITTERS.length >= 8);
});
