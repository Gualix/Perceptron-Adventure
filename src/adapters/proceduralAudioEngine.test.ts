import assert from 'node:assert/strict';
import test from 'node:test';
import { createProceduralAudioEngine } from './proceduralAudioEngine';

function createMockAudioContext() {
  let state: AudioContextState = 'suspended';
  let closed = false;
  let oscillatorsStarted = 0;
  let oscillatorsStopped = 0;
  let buffersStarted = 0;
  const gainTargets: { value: number }[] = [];

  const createParam = (initial = 0) => {
    let val = initial;
    return {
      get value() {
        return val;
      },
      set value(next: number) {
        val = next;
      },
      setValueAtTime(v: number) {
        val = v;
      },
      linearRampToValueAtTime(v: number) {
        val = v;
      },
      exponentialRampToValueAtTime(v: number) {
        val = v;
      },
      setTargetAtTime(v: number) {
        val = v;
        gainTargets.push({ value: v });
      },
    };
  };

  const baseNode = () => ({
    connect() {
      return undefined;
    },
    disconnect() {
      return undefined;
    },
  });

  const ctx = {
    sampleRate: 44100,
    currentTime: 1.0,
    get state() {
      return state;
    },
    destination: baseNode(),
    createBuffer(channels: number, length: number) {
      const channelData = new Float32Array(length);
      return {
        numberOfChannels: channels,
        length,
        getChannelData: () => channelData,
      };
    },
    createGain() {
      return { ...baseNode(), gain: createParam(1) };
    },
    createBiquadFilter() {
      return {
        ...baseNode(),
        type: 'lowpass',
        frequency: createParam(1000),
        Q: createParam(1),
      };
    },
    createStereoPanner() {
      return { ...baseNode(), pan: createParam(0) };
    },
    createDelay() {
      return { ...baseNode(), delayTime: createParam(0.2) };
    },
    createDynamicsCompressor() {
      return {
        ...baseNode(),
        threshold: createParam(-14),
        knee: createParam(18),
        ratio: createParam(4),
        attack: createParam(0.01),
        release: createParam(0.22),
      };
    },
    createOscillator() {
      return {
        ...baseNode(),
        type: 'sine',
        frequency: createParam(440),
        start() {
          oscillatorsStarted += 1;
        },
        stop() {
          oscillatorsStopped += 1;
        },
      };
    },
    createBufferSource() {
      return {
        ...baseNode(),
        buffer: null,
        loop: false,
        playbackRate: createParam(1),
        start() {
          buffersStarted += 1;
        },
        stop() {
          oscillatorsStopped += 1;
        },
      };
    },
    async resume() {
      state = 'running';
    },
    async suspend() {
      state = 'suspended';
    },
    async close() {
      state = 'closed';
      closed = true;
    },
  };

  return {
    ctx: ctx as unknown as AudioContext,
    stats: () => ({
      state,
      closed,
      oscillatorsStarted,
      oscillatorsStopped,
      buffersStarted,
      gainTargets,
    }),
  };
}

test('createProceduralAudioEngine lazily unlocks, updates spatial mix, fires differentiated portal SFX, and disposes cleanly', async () => {
  const mock = createMockAudioContext();
  const engine = createProceduralAudioEngine({
    initialPreferences: {
      masterVolume: 80,
      musicVolume: 70,
      sfxVolume: 85,
      muted: false,
    },
    createAudioContext: () => mock.ctx,
  });

  assert.equal(engine.isSupported, true);
  assert.equal(engine.isUnlocked(), false);

  // Updating spatial mix before unlock calculates pure mix without throwing
  const initialMix = engine.updateSpatialListener({
    zoneId: 'aldea_brisa_plaza',
    x: -2.0,
    z: 20.5,
    cameraYaw: 0,
  });
  assert.equal(initialMix.abandonedPortal.proximity, 1);
  assert.equal(mock.stats().oscillatorsStarted, 0);

  // Unlock constructs graph and resumes audio context
  engine.unlock();
  await Promise.resolve();
  assert.equal(engine.isUnlocked(), true);
  const afterUnlockOscs = mock.stats().oscillatorsStarted;
  assert.ok(
    afterUnlockOscs >= 6,
    'Continuous procedural graph should start its ambient/portal oscillators'
  );

  // Play abandoned bridge portal inspection SFX
  const beforeAbandonedBuffers = mock.stats().buffersStarted;
  engine.playEvent('inspect_abandoned_portal', -0.2);
  assert.ok(
    mock.stats().buffersStarted >= beforeAbandonedBuffers + 4,
    'Abandoned bridge inspection must layer dry stone clicks & grit taps'
  );

  // Play magical forest portal travel SFX
  const beforeForestOscs = mock.stats().oscillatorsStarted;
  engine.playEvent('travel_forest_portal', 0.15);
  assert.ok(
    mock.stats().oscillatorsStarted >= beforeForestOscs + 8,
    'Forest portal travel must synthesize ascending crystal bell arpeggio + harmonics'
  );

  // Rain audio bed reacts smoothly to outdoor drizzle vs muffled indoor roof rain
  const rainOutdoorMix = engine.updateSpatialListener({
    zoneId: 'aldea_brisa_plaza',
    x: 0,
    z: 0,
    cameraYaw: 0,
    rainIntensity: 0.9,
  });
  assert.ok(rainOutdoorMix.weatherAudio.rainOutdoor > 0.1);
  assert.equal(rainOutdoorMix.weatherAudio.rainIndoorMuffled, 0);

  const rainIndoorMix = engine.updateSpatialListener({
    zoneId: 'aldea_brisa_casa',
    x: 0,
    z: 0,
    cameraYaw: 0,
    rainIntensity: 0.9,
  });
  assert.equal(rainIndoorMix.weatherAudio.rainOutdoor, 0);
  assert.ok(rainIndoorMix.weatherAudio.rainIndoorMuffled > 0.05);

  // Muting zeroes master gain cleanly without disposing
  engine.setPreferences({
    masterVolume: 80,
    musicVolume: 70,
    sfxVolume: 85,
    muted: true,
  });
  assert.equal(engine.getLastMix()?.busGains.master, 0);

  // Disposal stops continuous sources and closes AudioContext deterministically
  engine.dispose();
  assert.equal(mock.stats().closed, true);
  assert.ok(mock.stats().oscillatorsStopped > 0);
});

test('createProceduralAudioEngine gracefully no-ops when AudioContext is unavailable', () => {
  const engine = createProceduralAudioEngine({
    initialPreferences: {
      masterVolume: 75,
      musicVolume: 65,
      sfxVolume: 80,
      muted: false,
    },
    createAudioContext: () => null,
  });

  engine.unlock();
  const mix = engine.updateSpatialListener({
    zoneId: 'bosque_datos',
    x: 0,
    z: 0,
    cameraYaw: 0,
  });
  assert.equal(mix.atmosphereProfile, 'forest_magic');
  engine.playEvent('travel_forest_portal');
  engine.setSuspended(true);
  engine.dispose();
});
