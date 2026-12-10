import assert from 'node:assert/strict';
import test from 'node:test';
import { createMenuAudioEngine } from './menuAudioEngine';

function createMockAudioContext() {
  let state: AudioContextState = 'suspended';
  let closed = false;
  let oscillatorsStarted = 0;
  let sourcesStopped = 0;
  let buffersStarted = 0;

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
    currentTime: 2.0,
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
      return { ...baseNode(), delayTime: createParam(0.25) };
    },
    createDynamicsCompressor() {
      return {
        ...baseNode(),
        threshold: createParam(-15),
        knee: createParam(20),
        ratio: createParam(3.5),
        attack: createParam(0.012),
        release: createParam(0.24),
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
          sourcesStopped += 1;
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
          sourcesStopped += 1;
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
      sourcesStopped,
      buffersStarted,
    }),
  };
}

test('createMenuAudioEngine lazily builds wind + orchestral graph, adapts by screen, suspends on 3D handoff, and disposes cleanly', async () => {
  const mock = createMockAudioContext();
  const engine = createMenuAudioEngine({
    initialScreen: 'splash',
    initialPalette: 'adventure',
    initialPreferences: {
      masterVolume: 75,
      musicVolume: 65,
      sfxVolume: 80,
      muted: false,
    },
    createAudioContext: () => mock.ctx,
  });

  assert.equal(engine.isSupported, true);
  assert.equal(engine.isUnlocked(), false);
  assert.equal(mock.stats().oscillatorsStarted, 0);

  // Unlock constructs continuous alpine wind + 4-voice orchestral string ensemble + bass + crystal halo
  engine.unlock();
  await Promise.resolve();
  assert.equal(engine.isUnlocked(), true);
  assert.ok(
    mock.stats().buffersStarted >= 3,
    'Wind ridge, high air, and waterfall noise beds must start'
  );
  assert.ok(
    mock.stats().oscillatorsStarted >= 12,
    'Orchestral pads, bass, crystal halo, and organic LFOs must start'
  );

  // Transition to Main Menu overture
  const menuMix = engine.setSceneState('menu', 'adventure');
  assert.equal(menuMix.scene, 'menu_overture');
  assert.equal(menuMix.active, true);

  // UI confirm micro-SFX synthesizes two-note harmonic chime
  const beforeSfxOscs = mock.stats().oscillatorsStarted;
  engine.playUiSound('confirm');
  assert.equal(mock.stats().oscillatorsStarted, beforeSfxOscs + 2);

  // Entering 3D world suspends menu audio cleanly so spatial 3D audio has exclusive focus
  const handoffMix = engine.setSceneState('tech-demo-3d', 'adventure');
  await Promise.resolve();
  assert.equal(handoffMix.active, false);
  assert.equal(mock.stats().state, 'suspended');

  // Returning to menu resumes cleanly
  engine.setSceneState('character-creator', 'frost');
  await Promise.resolve();
  assert.equal(mock.stats().state, 'running');

  // Tab hidden suspends audio immediately
  engine.setTabHidden(true);
  await Promise.resolve();
  assert.equal(mock.stats().state, 'suspended');

  engine.dispose();
  assert.equal(mock.stats().closed, true);
  assert.ok(mock.stats().sourcesStopped > 0);
});

test('createMenuAudioEngine gracefully no-ops when AudioContext is unavailable', () => {
  const engine = createMenuAudioEngine({
    initialScreen: 'splash',
    initialPalette: 'dusk',
    initialPreferences: {
      masterVolume: 75,
      musicVolume: 65,
      sfxVolume: 80,
      muted: false,
    },
    createAudioContext: () => null,
  });

  engine.unlock();
  const mix = engine.setSceneState('menu', 'dusk');
  assert.equal(mix.scene, 'menu_overture');
  engine.playUiSound('navigate');
  engine.setTabHidden(true);
  engine.dispose();
});
