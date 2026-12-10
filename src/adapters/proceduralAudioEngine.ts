import {
  computeAudioBusGains,
  computeSpatialAudioMix,
  type AudioListenerState,
  type AudioVolumePreferences,
  type PortalSoundEventKind,
  type SpatialAudioMixSnapshot,
} from '../core/spatialAudio';

export interface ProceduralAudioEngineOptions {
  readonly initialPreferences: AudioVolumePreferences;
  readonly reducedMotion?: boolean;
  readonly createAudioContext?: () => AudioContext | null;
}

export interface ProceduralAudioEngine {
  readonly isSupported: boolean;
  isUnlocked(): boolean;
  unlock(): void;
  setPreferences(prefs: AudioVolumePreferences): void;
  setReducedMotion(reducedMotion: boolean): void;
  updateSpatialListener(listener: AudioListenerState): SpatialAudioMixSnapshot;
  playEvent(kind: PortalSoundEventKind, pan?: number): void;
  setSuspended(suspended: boolean): void;
  getLastMix(): SpatialAudioMixSnapshot | null;
  dispose(): void;
}

const FOREST_CHIME_FREQS = [
  587.33, // D5
  659.25, // E5
  739.99, // F#5
  880.0, // A5
  987.77, // B5
  1108.73, // C#6
  1174.66, // D6
  1318.51, // E6
] as const;

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof globalThis === 'undefined') {
    return null;
  }
  const g = globalThis as typeof globalThis & {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

function createDefaultAudioContext(): AudioContext | null {
  const Ctor = getAudioContextCtor();
  if (!Ctor) {
    return null;
  }
  try {
    return new Ctor();
  } catch {
    return null;
  }
}

/**
 * Generates a smooth, deterministic pink-ish noise buffer (zero external audio files).
 */
function createPinkNoiseBuffer(ctx: AudioContext, durationSec = 4.0): AudioBuffer {
  const sampleRate = ctx.sampleRate || 44100;
  const length = Math.max(1024, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  let seed = 0x5f3759df;
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;

  for (let i = 0; i < length; i += 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const white = (seed / 0xffffffff) * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    const sample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
    b6 = white * 0.115926;
    // Gentle loop-boundary crossfade envelope over first/last 512 samples
    let edge = 1;
    if (i < 512) edge = i / 512;
    else if (i > length - 512) edge = (length - i) / 512;
    data[i] = sample * edge;
  }

  return buffer;
}

function createStereoPannerOrFallback(ctx: AudioContext): {
  readonly input: AudioNode;
  readonly output: AudioNode;
  readonly setPan: (pan: number, now: number) => void;
} {
  if (typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    return {
      input: panner,
      output: panner,
      setPan(pan: number, now: number) {
        const clamped = Math.max(-1, Math.min(1, pan));
        panner.pan.setTargetAtTime(clamped, now, 0.07);
      },
    };
  }
  const passthrough = ctx.createGain();
  return {
    input: passthrough,
    output: passthrough,
    setPan() {
      // Mono fallback when StereoPannerNode is unavailable
    },
  };
}

interface ActiveGraph {
  readonly ctx: AudioContext;
  readonly noiseBuffer: AudioBuffer;
  readonly masterGain: GainNode;
  readonly ambienceBus: GainNode;
  readonly sfxBus: GainNode;
  readonly echoSend: GainNode;

  // Zone ambience beds
  readonly villageBreezeGain: GainNode;
  readonly interiorWarmGain: GainNode;
  readonly forestFoliageGain: GainNode;
  readonly forestPulseGain: GainNode;
  readonly islandHeightsGain: GainNode;

  // Weather ambience beds (gentle light rain + warm muffled interior rain)
  readonly rainOutdoorGain: GainNode;
  readonly rainIndoorGain: GainNode;

  // Spatial portal continuous channels
  readonly abandonedWindGain: GainNode;
  readonly abandonedPanner: ReturnType<typeof createStereoPannerOrFallback>;
  readonly forestPortalGain: GainNode;
  readonly forestPortalPanner: ReturnType<typeof createStereoPannerOrFallback>;
  readonly villagePortalGain: GainNode;
  readonly villagePortalPanner: ReturnType<typeof createStereoPannerOrFallback>;

  readonly stoppables: AudioScheduledSourceNode[];
}

function buildAudioGraph(ctx: AudioContext): ActiveGraph {
  const now = ctx.currentTime;
  const noiseBuffer = createPinkNoiseBuffer(ctx, 4.0);
  const stoppables: AudioScheduledSourceNode[] = [];

  const createLoopingNoise = (rate = 1.0): AudioBufferSourceNode => {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    src.playbackRate.value = rate;
    src.start(now);
    stoppables.push(src);
    return src;
  };

  // Master safety compressor & output stage
  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0, now);

  if (typeof ctx.createDynamicsCompressor === 'function') {
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.setValueAtTime(-14, now);
    limiter.knee.setValueAtTime(18, now);
    limiter.ratio.setValueAtTime(4, now);
    limiter.attack.setValueAtTime(0.01, now);
    limiter.release.setValueAtTime(0.22, now);
    masterGain.connect(limiter);
    limiter.connect(ctx.destination);
  } else {
    masterGain.connect(ctx.destination);
  }

  const ambienceBus = ctx.createGain();
  ambienceBus.gain.setValueAtTime(0, now);
  ambienceBus.connect(masterGain);

  const sfxBus = ctx.createGain();
  sfxBus.gain.setValueAtTime(0, now);
  sfxBus.connect(masterGain);

  // Subtle damped stereo echo send for crystal chimes & ruined stone echoes
  const echoSend = ctx.createGain();
  echoSend.gain.setValueAtTime(0.32, now);
  if (typeof ctx.createDelay === 'function') {
    const delayL = ctx.createDelay(0.6);
    const delayR = ctx.createDelay(0.6);
    delayL.delayTime.setValueAtTime(0.175, now);
    delayR.delayTime.setValueAtTime(0.265, now);
    const echoFilter = ctx.createBiquadFilter();
    echoFilter.type = 'lowpass';
    echoFilter.frequency.setValueAtTime(2400, now);
    const echoFeedback = ctx.createGain();
    echoFeedback.gain.setValueAtTime(0.25, now);
    const echoPanL = createStereoPannerOrFallback(ctx);
    const echoPanR = createStereoPannerOrFallback(ctx);
    echoPanL.setPan(-0.55, now);
    echoPanR.setPan(0.55, now);

    echoSend.connect(echoFilter);
    echoFilter.connect(delayL);
    echoFilter.connect(delayR);
    delayL.connect(echoPanL.input);
    delayR.connect(echoPanR.input);
    echoPanL.output.connect(sfxBus);
    echoPanR.output.connect(sfxBus);
    delayL.connect(echoFeedback);
    echoFeedback.connect(delayR);
  } else {
    echoSend.connect(sfxBus);
  }

  // 1. Aldea Brisa open mountain village breeze (very gentle airy bed)
  const villageNoise = createLoopingNoise(0.95);
  const villageFilter = ctx.createBiquadFilter();
  villageFilter.type = 'bandpass';
  villageFilter.frequency.setValueAtTime(520, now);
  villageFilter.Q.setValueAtTime(0.65, now);
  const villageBreezeGain = ctx.createGain();
  villageBreezeGain.gain.setValueAtTime(0, now);
  villageNoise.connect(villageFilter);
  villageFilter.connect(villageBreezeGain);
  villageBreezeGain.connect(ambienceBus);

  // 2. Casa de Mito warm peaceful interior room hush
  const interiorNoise = createLoopingNoise(0.72);
  const interiorFilter = ctx.createBiquadFilter();
  interiorFilter.type = 'lowpass';
  interiorFilter.frequency.setValueAtTime(260, now);
  const interiorWarmGain = ctx.createGain();
  interiorWarmGain.gain.setValueAtTime(0, now);
  interiorNoise.connect(interiorFilter);
  interiorFilter.connect(interiorWarmGain);
  interiorWarmGain.connect(ambienceBus);

  // 3. Magical Forest Foliage Breeze (rustling leaves with slow organic breath)
  const foliageNoise = createLoopingNoise(1.12);
  const foliageFilter = ctx.createBiquadFilter();
  foliageFilter.type = 'bandpass';
  foliageFilter.frequency.setValueAtTime(1280, now);
  foliageFilter.Q.setValueAtTime(0.85, now);
  const foliageLfo = ctx.createOscillator();
  foliageLfo.type = 'sine';
  foliageLfo.frequency.setValueAtTime(0.11, now);
  const foliageLfoDepth = ctx.createGain();
  foliageLfoDepth.gain.setValueAtTime(280, now);
  foliageLfo.connect(foliageLfoDepth);
  foliageLfoDepth.connect(foliageFilter.frequency);
  foliageLfo.start(now);
  stoppables.push(foliageLfo);

  const forestFoliageGain = ctx.createGain();
  forestFoliageGain.gain.setValueAtTime(0, now);
  foliageNoise.connect(foliageFilter);
  foliageFilter.connect(forestFoliageGain);
  forestFoliageGain.connect(ambienceBus);

  // 4. Magical Forest Soft Harmonic Pulse (warm D-A-E fifth/ninth pad breathing gently)
  const forestPulseGain = ctx.createGain();
  forestPulseGain.gain.setValueAtTime(0, now);
  const pulseFilter = ctx.createBiquadFilter();
  pulseFilter.type = 'lowpass';
  pulseFilter.frequency.setValueAtTime(640, now);
  const pulseBreathGain = ctx.createGain();
  pulseBreathGain.gain.setValueAtTime(0.75, now);
  const pulseLfo = ctx.createOscillator();
  pulseLfo.type = 'sine';
  pulseLfo.frequency.setValueAtTime(0.17, now);
  const pulseLfoAmp = ctx.createGain();
  pulseLfoAmp.gain.setValueAtTime(0.22, now);
  pulseLfo.connect(pulseLfoAmp);
  pulseLfoAmp.connect(pulseBreathGain.gain);
  pulseLfo.start(now);
  stoppables.push(pulseLfo);

  const padVoices: readonly { freq: number; type: OscillatorType; level: number }[] = [
    { freq: 146.83, type: 'sine', level: 0.38 }, // D3
    { freq: 220.0, type: 'triangle', level: 0.22 }, // A3
    { freq: 329.63, type: 'sine', level: 0.18 }, // E4
  ];
  for (const voice of padVoices) {
    const osc = ctx.createOscillator();
    osc.type = voice.type;
    osc.frequency.setValueAtTime(voice.freq, now);
    const vGain = ctx.createGain();
    vGain.gain.setValueAtTime(voice.level, now);
    osc.connect(vGain);
    vGain.connect(pulseFilter);
    osc.start(now);
    stoppables.push(osc);
  }
  pulseFilter.connect(pulseBreathGain);
  pulseBreathGain.connect(forestPulseGain);
  forestPulseGain.connect(ambienceBus);

  // 5. Island Heights Breeze (for other sky territories)
  const heightsNoise = createLoopingNoise(1.06);
  const heightsFilter = ctx.createBiquadFilter();
  heightsFilter.type = 'bandpass';
  heightsFilter.frequency.setValueAtTime(740, now);
  heightsFilter.Q.setValueAtTime(0.9, now);
  const islandHeightsGain = ctx.createGain();
  islandHeightsGain.gain.setValueAtTime(0, now);
  heightsNoise.connect(heightsFilter);
  heightsFilter.connect(islandHeightsGain);
  islandHeightsGain.connect(ambienceBus);

  // 6. Abandoned Bridge Portal Spatial Channel — hollow eerie wind through broken stone
  const abandonedNoise = createLoopingNoise(0.84);
  const hollowFilterMain = ctx.createBiquadFilter();
  hollowFilterMain.type = 'bandpass';
  hollowFilterMain.frequency.setValueAtTime(235, now);
  hollowFilterMain.Q.setValueAtTime(5.4, now);
  const hollowFilterUpper = ctx.createBiquadFilter();
  hollowFilterUpper.type = 'bandpass';
  hollowFilterUpper.frequency.setValueAtTime(455, now);
  hollowFilterUpper.Q.setValueAtTime(6.2, now);
  const hollowUpperGain = ctx.createGain();
  hollowUpperGain.gain.setValueAtTime(0.38, now);

  const hollowLfo = ctx.createOscillator();
  hollowLfo.type = 'sine';
  hollowLfo.frequency.setValueAtTime(0.13, now);
  const hollowLfoDepth = ctx.createGain();
  hollowLfoDepth.gain.setValueAtTime(52, now);
  hollowLfo.connect(hollowLfoDepth);
  hollowLfoDepth.connect(hollowFilterMain.frequency);
  hollowLfo.start(now);
  stoppables.push(hollowLfo);

  const abandonedPanner = createStereoPannerOrFallback(ctx);
  const abandonedWindGain = ctx.createGain();
  abandonedWindGain.gain.setValueAtTime(0, now);

  abandonedNoise.connect(hollowFilterMain);
  abandonedNoise.connect(hollowFilterUpper);
  hollowFilterMain.connect(abandonedPanner.input);
  hollowFilterUpper.connect(hollowUpperGain);
  hollowUpperGain.connect(abandonedPanner.input);
  abandonedPanner.output.connect(abandonedWindGain);
  abandonedWindGain.connect(sfxBus);

  // 7. Forest Crystal Portal Spatial Channel — luminous crystal shimmer halo
  const forestPortalPanner = createStereoPannerOrFallback(ctx);
  const forestPortalGain = ctx.createGain();
  forestPortalGain.gain.setValueAtTime(0, now);
  const crystalOscA = ctx.createOscillator();
  crystalOscA.type = 'sine';
  crystalOscA.frequency.setValueAtTime(440.0, now); // A4
  const crystalOscB = ctx.createOscillator();
  crystalOscB.type = 'sine';
  crystalOscB.frequency.setValueAtTime(659.25, now); // E5
  const crystalMixA = ctx.createGain();
  crystalMixA.gain.setValueAtTime(0.5, now);
  const crystalMixB = ctx.createGain();
  crystalMixB.gain.setValueAtTime(0.32, now);
  crystalOscA.connect(crystalMixA);
  crystalOscB.connect(crystalMixB);
  crystalMixA.connect(forestPortalPanner.input);
  crystalMixB.connect(forestPortalPanner.input);
  forestPortalPanner.output.connect(forestPortalGain);
  forestPortalGain.connect(sfxBus);
  crystalOscA.start(now);
  crystalOscB.start(now);
  stoppables.push(crystalOscA, crystalOscB);

  // 8. Standard Village / Territory Portal Subtle Harmonic Hum
  const villagePortalPanner = createStereoPannerOrFallback(ctx);
  const villagePortalGain = ctx.createGain();
  villagePortalGain.gain.setValueAtTime(0, now);
  const villageOsc = ctx.createOscillator();
  villageOsc.type = 'sine';
  villageOsc.frequency.setValueAtTime(293.66, now); // D4
  villageOsc.connect(villagePortalPanner.input);
  villagePortalPanner.output.connect(villagePortalGain);
  villagePortalGain.connect(sfxBus);
  villageOsc.start(now);
  stoppables.push(villageOsc);

  // 9. Procedural Soft Light Rain Bed (dual-bandpass outdoor drizzle + warm roof hush indoors)
  const rainNoiseFine = createLoopingNoise(1.24);
  const rainFineFilter = ctx.createBiquadFilter();
  rainFineFilter.type = 'bandpass';
  rainFineFilter.frequency.setValueAtTime(1850, now);
  rainFineFilter.Q.setValueAtTime(0.75, now);

  const rainNoiseBody = createLoopingNoise(0.92);
  const rainBodyFilter = ctx.createBiquadFilter();
  rainBodyFilter.type = 'bandpass';
  rainBodyFilter.frequency.setValueAtTime(540, now);
  rainBodyFilter.Q.setValueAtTime(0.6, now);

  const rainGustLfo = ctx.createOscillator();
  rainGustLfo.type = 'sine';
  rainGustLfo.frequency.setValueAtTime(0.14, now);
  const rainGustDepth = ctx.createGain();
  rainGustDepth.gain.setValueAtTime(240, now);
  rainGustLfo.connect(rainGustDepth);
  rainGustDepth.connect(rainFineFilter.frequency);
  rainGustLfo.start(now);
  stoppables.push(rainGustLfo);

  const rainFineMix = ctx.createGain();
  rainFineMix.gain.setValueAtTime(0.65, now);
  const rainBodyMix = ctx.createGain();
  rainBodyMix.gain.setValueAtTime(0.5, now);

  const rainOutdoorGain = ctx.createGain();
  rainOutdoorGain.gain.setValueAtTime(0, now);

  rainNoiseFine.connect(rainFineFilter);
  rainFineFilter.connect(rainFineMix);
  rainFineMix.connect(rainOutdoorGain);
  rainNoiseBody.connect(rainBodyFilter);
  rainBodyFilter.connect(rainBodyMix);
  rainBodyMix.connect(rainOutdoorGain);
  rainOutdoorGain.connect(ambienceBus);

  const rainIndoorNoise = createLoopingNoise(0.82);
  const rainIndoorFilter = ctx.createBiquadFilter();
  rainIndoorFilter.type = 'lowpass';
  rainIndoorFilter.frequency.setValueAtTime(340, now);
  const rainIndoorGain = ctx.createGain();
  rainIndoorGain.gain.setValueAtTime(0, now);
  rainIndoorNoise.connect(rainIndoorFilter);
  rainIndoorFilter.connect(rainIndoorGain);
  rainIndoorGain.connect(ambienceBus);

  return {
    ctx,
    noiseBuffer,
    masterGain,
    ambienceBus,
    sfxBus,
    echoSend,
    villageBreezeGain,
    interiorWarmGain,
    forestFoliageGain,
    forestPulseGain,
    islandHeightsGain,
    rainOutdoorGain,
    rainIndoorGain,
    abandonedWindGain,
    abandonedPanner,
    forestPortalGain,
    forestPortalPanner,
    villagePortalGain,
    villagePortalPanner,
    stoppables,
  };
}

export function createProceduralAudioEngine(
  options: ProceduralAudioEngineOptions
): ProceduralAudioEngine {
  const createCtx = options.createAudioContext ?? createDefaultAudioContext;
  let prefs: AudioVolumePreferences = { ...options.initialPreferences };
  let reducedMotion = Boolean(options.reducedMotion);
  let graph: ActiveGraph | null = null;
  let disposed = false;
  let externallySuspended = false;
  let lastMix: SpatialAudioMixSnapshot | null = null;
  let lastListener: AudioListenerState | null = null;
  let stepCounter = 0;

  let nextRuinedCreakAt = 0;
  let nextForestChimeAt = 0;
  let nextRainDropletAt = 0;
  let schedulerTimer: ReturnType<typeof setInterval> | null = null;

  const isSupported =
    typeof options.createAudioContext === 'function' || getAudioContextCtor() !== null;

  const nextPseudoRandom = (): number => {
    stepCounter = (stepCounter + 1) % 9973;
    const x = Math.sin(stepCounter * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  };

  const applyBusGains = (active: ActiveGraph, now: number) => {
    const gains = computeAudioBusGains(prefs);
    const effectiveMaster = externallySuspended ? 0 : gains.master;
    active.masterGain.gain.setTargetAtTime(effectiveMaster, now, 0.08);
    active.ambienceBus.gain.setTargetAtTime(gains.ambience, now, 0.1);
    active.sfxBus.gain.setTargetAtTime(gains.sfx, now, 0.08);
  };

  const applyMixToGraph = (active: ActiveGraph, mix: SpatialAudioMixSnapshot) => {
    const now = active.ctx.currentTime;
    applyBusGains(active, now);

    // Calibrated quiet, musical levels so atmosphere enhances exploration without fatigue
    active.villageBreezeGain.gain.setTargetAtTime(
      mix.atmosphereWeights.villageBreeze * 0.15,
      now,
      0.24
    );
    active.interiorWarmGain.gain.setTargetAtTime(
      mix.atmosphereWeights.interiorWarm * 0.08,
      now,
      0.24
    );
    active.forestFoliageGain.gain.setTargetAtTime(
      mix.atmosphereWeights.forestMagic * 0.18,
      now,
      0.25
    );
    active.forestPulseGain.gain.setTargetAtTime(
      mix.atmosphereWeights.forestMagic * (reducedMotion ? 0.045 : 0.075),
      now,
      0.32
    );
    active.islandHeightsGain.gain.setTargetAtTime(
      mix.atmosphereWeights.islandHeights * 0.16,
      now,
      0.25
    );

    // Gentle procedural light rain (outdoor breeze drizzle vs cozy muffled interior hush)
    active.rainOutdoorGain.gain.setTargetAtTime(
      mix.weatherAudio.rainOutdoor * (reducedMotion ? 0.12 : 0.2),
      now,
      0.38
    );
    active.rainIndoorGain.gain.setTargetAtTime(
      mix.weatherAudio.rainIndoorMuffled * 0.14,
      now,
      0.38
    );

    // Spatial portal channels
    active.abandonedWindGain.gain.setTargetAtTime(
      mix.abandonedPortal.proximity * 0.34,
      now,
      0.16
    );
    active.abandonedPanner.setPan(mix.abandonedPortal.pan, now);

    active.forestPortalGain.gain.setTargetAtTime(
      mix.forestPortal.proximity * (reducedMotion ? 0.04 : 0.068),
      now,
      0.18
    );
    active.forestPortalPanner.setPan(mix.forestPortal.pan, now);

    active.villagePortalGain.gain.setTargetAtTime(
      mix.villagePortal.proximity * 0.04,
      now,
      0.18
    );
    active.villagePortalPanner.setPan(mix.villagePortal.pan, now);
  };

  /**
   * Muted dry stone snap / pebble crumble emanating from the ruined bridge portal.
   */
  const triggerRuinedPortalCreak = (
    active: ActiveGraph,
    intensity: number,
    pan: number
  ) => {
    const now = active.ctx.currentTime;
    const panner = createStereoPannerOrFallback(active.ctx);
    panner.setPan(pan, now);
    panner.output.connect(active.sfxBus);
    panner.output.connect(active.echoSend);

    // Short muted noise snap (dry cracked masonry / falling grit)
    const snap = active.ctx.createBufferSource();
    snap.buffer = active.noiseBuffer;
    const filter = active.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(680 + nextPseudoRandom() * 420, now);
    filter.Q.setValueAtTime(3.2, now);
    const env = active.ctx.createGain();
    const peak = Math.min(0.22, intensity * 0.18);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peak, now + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    snap.connect(filter);
    filter.connect(env);
    env.connect(panner.input);
    const offset = nextPseudoRandom() * 2.5;
    snap.start(now, offset, 0.075);

    // Subtle hollow stone resonance thump underneath
    const stone = active.ctx.createOscillator();
    stone.type = 'triangle';
    stone.frequency.setValueAtTime(112 + nextPseudoRandom() * 26, now);
    stone.frequency.exponentialRampToValueAtTime(64, now + 0.14);
    const stoneEnv = active.ctx.createGain();
    stoneEnv.gain.setValueAtTime(0.0001, now);
    stoneEnv.gain.linearRampToValueAtTime(peak * 0.55, now + 0.01);
    stoneEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    stone.connect(stoneEnv);
    stoneEnv.connect(panner.input);
    stone.start(now);
    stone.stop(now + 0.18);
  };

  /**
   * Soft crystalline pentatonic/Lydian chime for the magical forest & crystal portal.
   */
  const triggerForestCrystalChime = (
    active: ActiveGraph,
    intensity: number,
    pan: number,
    delayOffset = 0,
    forcedFreq?: number
  ) => {
    const start = active.ctx.currentTime + delayOffset;
    const freq =
      forcedFreq ??
      FOREST_CHIME_FREQS[Math.floor(nextPseudoRandom() * FOREST_CHIME_FREQS.length)];
    const panner = createStereoPannerOrFallback(active.ctx);
    panner.setPan(pan, start);
    panner.output.connect(active.sfxBus);
    panner.output.connect(active.echoSend);

    const decay = 1.45 + nextPseudoRandom() * 0.75;
    const peak = Math.min(0.16, intensity * 0.11);

    const fund = active.ctx.createOscillator();
    fund.type = 'sine';
    fund.frequency.setValueAtTime(freq, start);
    const fundEnv = active.ctx.createGain();
    fundEnv.gain.setValueAtTime(0.0001, start);
    fundEnv.gain.linearRampToValueAtTime(peak, start + 0.014);
    fundEnv.gain.exponentialRampToValueAtTime(0.0001, start + decay);
    fund.connect(fundEnv);
    fundEnv.connect(panner.input);
    fund.start(start);
    fund.stop(start + decay + 0.05);

    // Delicate crystalline bell overtone (~2.756x ratio)
    const overtone = active.ctx.createOscillator();
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2.756, start);
    const overEnv = active.ctx.createGain();
    overEnv.gain.setValueAtTime(0.0001, start);
    overEnv.gain.linearRampToValueAtTime(peak * 0.16, start + 0.01);
    overEnv.gain.exponentialRampToValueAtTime(0.0001, start + decay * 0.45);
    overtone.connect(overEnv);
    overEnv.connect(panner.input);
    overtone.start(start);
    overtone.stop(start + decay * 0.5);
  };

  const runAmbientSchedulerTick = () => {
    if (disposed || !graph || !lastMix || externallySuspended) {
      return;
    }
    if (lastMix.busGains.master <= 0.001 || lastMix.busGains.sfx <= 0.001) {
      return;
    }
    if (graph.ctx.state !== 'running') {
      return;
    }

    const now = graph.ctx.currentTime;

    // 1. Sporadic dry stone clicks & hollow creaks when near the abandoned bridge portal
    if (lastMix.abandonedPortal.proximity > 0.14 && now >= nextRuinedCreakAt) {
      triggerRuinedPortalCreak(
        graph,
        lastMix.abandonedPortal.proximity,
        lastMix.abandonedPortal.pan
      );
      const baseGap = reducedMotion ? 5.6 : 2.9;
      nextRuinedCreakAt = now + baseGap + nextPseudoRandom() * 2.6;
    }

    // 2. Organic crystalline chimes in the magical forest or near the forest crystal portal
    const forestChimeIntensity = Math.max(
      lastMix.forestPortal.proximity * 0.95,
      lastMix.atmosphereWeights.forestMagic * 0.58
    );
    if (forestChimeIntensity > 0.16 && now >= nextForestChimeAt) {
      const chimePan =
        lastMix.forestPortal.proximity > 0.2
          ? lastMix.forestPortal.pan
          : (nextPseudoRandom() * 2 - 1) * 0.65;
      triggerForestCrystalChime(graph, forestChimeIntensity, chimePan);
      // Occasional delicate grace note when right beside the forest portal
      if (
        !reducedMotion &&
        lastMix.forestPortal.proximity > 0.55 &&
        nextPseudoRandom() > 0.52
      ) {
        triggerForestCrystalChime(
          graph,
          forestChimeIntensity * 0.68,
          Math.max(-0.9, Math.min(0.9, chimePan + (nextPseudoRandom() - 0.5) * 0.35)),
          0.16
        );
      }
      const baseGap = reducedMotion ? 4.8 : 2.1;
      const densityScale = 1.25 - Math.min(0.6, forestChimeIntensity * 0.55);
      nextForestChimeAt = now + (baseGap + nextPseudoRandom() * 2.1) * densityScale;
    }

    // 3. Soft intermittent rain droplet accents when light rain is active outdoors
    if (
      !reducedMotion &&
      lastMix.weatherAudio.dropletChance > 0.15 &&
      now >= nextRainDropletAt
    ) {
      const dropPan = (nextPseudoRandom() * 2 - 1) * 0.78;
      const panner = createStereoPannerOrFallback(graph.ctx);
      panner.setPan(dropPan, now);
      panner.output.connect(graph.ambienceBus);
      const dropOsc = graph.ctx.createOscillator();
      dropOsc.type = 'sine';
      const baseFreq = 920 + nextPseudoRandom() * 680;
      dropOsc.frequency.setValueAtTime(baseFreq, now);
      dropOsc.frequency.exponentialRampToValueAtTime(baseFreq * 1.48, now + 0.045);
      const dropEnv = graph.ctx.createGain();
      const peak = 0.022 * lastMix.weatherAudio.dropletChance;
      dropEnv.gain.setValueAtTime(0.0001, now);
      dropEnv.gain.linearRampToValueAtTime(peak, now + 0.006);
      dropEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
      dropOsc.connect(dropEnv);
      dropEnv.connect(panner.input);
      dropOsc.start(now);
      dropOsc.stop(now + 0.075);

      nextRainDropletAt =
        now +
        (0.65 + nextPseudoRandom() * 1.4) *
          (1.2 - lastMix.weatherAudio.dropletChance * 0.45);
    }
  };

  const ensureGraph = (): ActiveGraph | null => {
    if (disposed) return null;
    if (graph) return graph;
    const ctx = createCtx();
    if (!ctx) return null;
    graph = buildAudioGraph(ctx);
    nextRuinedCreakAt = ctx.currentTime + 1.2;
    nextForestChimeAt = ctx.currentTime + 0.9;
    if (!schedulerTimer) {
      schedulerTimer = setInterval(runAmbientSchedulerTick, 350);
    }
    return graph;
  };

  const unlock = () => {
    if (disposed) return;
    const active = ensureGraph();
    if (!active) return;
    if (active.ctx.state === 'suspended' && !externallySuspended) {
      void active.ctx.resume().catch(() => undefined);
    }
    if (lastMix) {
      applyMixToGraph(active, lastMix);
    } else {
      applyBusGains(active, active.ctx.currentTime);
    }
  };

  const setPreferences = (nextPrefs: AudioVolumePreferences) => {
    prefs = { ...nextPrefs };
    if (lastListener) {
      lastMix = computeSpatialAudioMix(lastListener, prefs);
    }
    if (graph && !disposed) {
      if (lastMix) {
        applyMixToGraph(graph, lastMix);
      } else {
        applyBusGains(graph, graph.ctx.currentTime);
      }
    }
  };

  const setReducedMotion = (nextReducedMotion: boolean) => {
    reducedMotion = nextReducedMotion;
    if (graph && lastMix && !disposed) {
      applyMixToGraph(graph, lastMix);
    }
  };

  const updateSpatialListener = (
    listener: AudioListenerState
  ): SpatialAudioMixSnapshot => {
    lastListener = listener;
    const mix = computeSpatialAudioMix(listener, prefs);
    lastMix = mix;
    if (graph && !disposed) {
      applyMixToGraph(graph, mix);
    }
    return mix;
  };

  const playEvent = (kind: PortalSoundEventKind, pan = 0) => {
    if (disposed || externallySuspended) return;
    const gains = computeAudioBusGains(prefs);
    if (gains.master <= 0.001 || gains.sfx <= 0.001) return;

    const active = ensureGraph();
    if (!active) return;
    if (active.ctx.state === 'suspended') {
      void active.ctx.resume().catch(() => undefined);
    }
    const now = active.ctx.currentTime;
    applyBusGains(active, now);

    if (kind === 'inspect_abandoned_portal') {
      // Hollow broken stone knock + dry mechanism click + staggered falling stone dust echo
      const panner = createStereoPannerOrFallback(active.ctx);
      panner.setPan(pan, now);
      panner.output.connect(active.sfxBus);
      panner.output.connect(active.echoSend);

      const thud = active.ctx.createOscillator();
      thud.type = 'triangle';
      thud.frequency.setValueAtTime(132, now);
      thud.frequency.exponentialRampToValueAtTime(58, now + 0.22);
      const thudEnv = active.ctx.createGain();
      thudEnv.gain.setValueAtTime(0.0001, now);
      thudEnv.gain.linearRampToValueAtTime(0.24, now + 0.012);
      thudEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      thud.connect(thudEnv);
      thudEnv.connect(panner.input);
      thud.start(now);
      thud.stop(now + 0.3);

      // Dry muted broken-rune click + 3 faint crumbling grit echoes
      const taps = [0.0, 0.095, 0.17, 0.255] as const;
      taps.forEach((offsetSec, idx) => {
        const tap = active.ctx.createBufferSource();
        tap.buffer = active.noiseBuffer;
        const bp = active.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(980 - idx * 140, now + offsetSec);
        bp.Q.setValueAtTime(3.6, now + offsetSec);
        const env = active.ctx.createGain();
        const peak = idx === 0 ? 0.22 : 0.11 / idx;
        env.gain.setValueAtTime(0.0001, now + offsetSec);
        env.gain.linearRampToValueAtTime(peak, now + offsetSec + 0.006);
        env.gain.exponentialRampToValueAtTime(0.0001, now + offsetSec + 0.05);
        tap.connect(bp);
        bp.connect(env);
        env.connect(panner.input);
        tap.start(now + offsetSec, idx * 0.45, 0.065);
      });
      return;
    }

    if (kind === 'travel_forest_portal') {
      // Luminous crystalline arpeggio + airy magical shimmer sweep
      const notes = [587.33, 739.99, 880.0, 1174.66, 1479.98] as const;
      notes.forEach((freq, idx) => {
        const notePan = Math.max(-0.85, Math.min(0.85, pan + (idx - 2) * 0.18));
        triggerForestCrystalChime(active, 0.95 - idx * 0.08, notePan, idx * 0.055, freq);
      });

      const sweep = active.ctx.createBufferSource();
      sweep.buffer = active.noiseBuffer;
      const bp = active.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(680, now);
      bp.frequency.exponentialRampToValueAtTime(2600, now + 0.42);
      bp.Q.setValueAtTime(2.4, now);
      const env = active.ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.14, now + 0.1);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
      sweep.connect(bp);
      bp.connect(env);
      env.connect(active.sfxBus);
      env.connect(active.echoSend);
      sweep.start(now, 0.2, 0.52);
      return;
    }

    if (kind === 'travel_standard_portal') {
      // Warm village breeze & wooden-amber two-note chime (G4 -> D5)
      const notes = [392.0, 587.33] as const;
      notes.forEach((freq, idx) => {
        const t0 = now + idx * 0.085;
        const osc = active.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        const lp = active.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1400, t0);
        const env = active.ctx.createGain();
        env.gain.setValueAtTime(0.0001, t0);
        env.gain.linearRampToValueAtTime(0.13, t0 + 0.015);
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
        osc.connect(lp);
        lp.connect(env);
        env.connect(active.sfxBus);
        env.connect(active.echoSend);
        osc.start(t0);
        osc.stop(t0 + 0.45);
      });
      return;
    }

    // inspect_generic: gentle glass confirmation chime
    triggerForestCrystalChime(active, 0.72, pan, 0, 880.0);
  };

  const setSuspended = (suspended: boolean) => {
    externallySuspended = suspended;
    if (!graph || disposed) return;
    applyBusGains(graph, graph.ctx.currentTime);
    if (suspended && graph.ctx.state === 'running') {
      void graph.ctx.suspend().catch(() => undefined);
    } else if (!suspended && graph.ctx.state === 'suspended') {
      void graph.ctx.resume().catch(() => undefined);
    }
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    if (schedulerTimer) {
      clearInterval(schedulerTimer);
      schedulerTimer = null;
    }
    if (graph) {
      for (const src of graph.stoppables) {
        try {
          src.stop();
        } catch {
          // Already stopped
        }
        try {
          src.disconnect();
        } catch {
          // Ignore disconnect errors
        }
      }
      try {
        graph.masterGain.disconnect();
      } catch {
        // Ignore
      }
      if (typeof graph.ctx.close === 'function' && graph.ctx.state !== 'closed') {
        void graph.ctx.close().catch(() => undefined);
      }
      graph = null;
    }
  };

  return {
    isSupported,
    isUnlocked: () => Boolean(graph && graph.ctx.state === 'running'),
    unlock,
    setPreferences,
    setReducedMotion,
    updateSpatialListener,
    playEvent,
    setSuspended,
    getLastMix: () => lastMix,
    dispose,
  };
}
