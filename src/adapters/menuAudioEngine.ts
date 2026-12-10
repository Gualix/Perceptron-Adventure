/**
 * Advanced Procedural Menu Audio Engine for PERCEPTRON.
 *
 * 100% Web Audio API synthesis (zero external MP3/OGG files, 0 KB media payload):
 * - Dual-band alpine wind (deep ridge gusts + airy high-altitude whisper) with
 *   organic slow-breathing LFOs and gentle stereo drift
 * - Distant floating-island waterfall mist shimmer
 * - Soft synthesized orchestral ensemble (4-voice warm detuned string/horn pads
 *   + cello bass pedal) gliding smoothly through a Lydian archipelago progression
 * - Adaptive plucked harp / celesta melodic motifs & crystalline summit harmonics
 *   routed through a damped stereo delay send
 * - Tactile procedural UI micro-SFX for navigation, confirmation, and toggles
 * - Clean auto-suspend handoff when entering the 3D world or hiding the browser tab
 */

import {
  computeMenuAudioMix,
  computeMenuHarmonicTransition,
  getOrchestralChordAtStep,
  type MenuAudioMixSnapshot,
  type MenuHarmonicTransitionPlan,
  type MenuUiSoundKind,
} from '../core/menuAudio';
import type { ScreenId } from '../core/navigation';
import type { DioramaPalette } from '../core/settings';
import type { AudioVolumePreferences } from '../core/spatialAudio';

export interface MenuAudioEngineOptions {
  readonly initialScreen: ScreenId;
  readonly initialPalette: DioramaPalette;
  readonly initialPreferences: AudioVolumePreferences;
  readonly reducedMotion?: boolean;
  readonly createAudioContext?: () => AudioContext | null;
}

export interface MenuAudioEngine {
  readonly isSupported: boolean;
  isUnlocked(): boolean;
  unlock(): void;
  setSceneState(screen: ScreenId, palette: DioramaPalette): MenuAudioMixSnapshot;
  setPreferences(prefs: AudioVolumePreferences): MenuAudioMixSnapshot;
  setReducedMotion(reducedMotion: boolean): MenuAudioMixSnapshot;
  playUiSound(kind: MenuUiSoundKind): void;
  setTabHidden(hidden: boolean): void;
  getLastMix(): MenuAudioMixSnapshot;
  dispose(): void;
}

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
 * Deterministic silky pink-noise buffer with smooth loop crossfade (zero external audio).
 */
function createSeamlessWindNoiseBuffer(
  ctx: AudioContext,
  durationSec = 5.0
): AudioBuffer {
  const sampleRate = ctx.sampleRate || 44100;
  const length = Math.max(2048, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  let seed = 0x9e3779b9;
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;

  for (let i = 0; i < length; i += 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const white = (seed / 0xffffffff) * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    const sample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.042;
    b6 = white * 0.115926;

    let edge = 1;
    if (i < 1024) edge = i / 1024;
    else if (i > length - 1024) edge = (length - i) / 1024;
    data[i] = sample * edge;
  }

  return buffer;
}

function createStereoPanner(ctx: AudioContext): {
  readonly input: AudioNode;
  readonly output: AudioNode;
  readonly panParam: AudioParam | null;
  readonly setPan: (pan: number, now: number) => void;
} {
  if (typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    return {
      input: panner,
      output: panner,
      panParam: panner.pan,
      setPan(pan: number, now: number) {
        panner.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), now, 0.09);
      },
    };
  }
  const passthrough = ctx.createGain();
  return {
    input: passthrough,
    output: passthrough,
    panParam: null,
    setPan() {
      // Mono fallback
    },
  };
}

interface PadVoicePair {
  readonly oscA: OscillatorNode;
  readonly oscB: OscillatorNode;
}

interface ActiveMenuGraph {
  readonly ctx: AudioContext;
  readonly noiseBuffer: AudioBuffer;
  readonly masterGain: GainNode;
  readonly ambienceBus: GainNode;
  readonly sfxBus: GainNode;
  readonly musicFilter: BiquadFilterNode;
  readonly reverbSend: GainNode;

  // Multi-layer alpine wind + waterfall
  readonly windRidgeFilter: BiquadFilterNode;
  readonly windRidgeGain: GainNode;
  readonly windRidgeLfoDepth: GainNode;
  readonly windAirFilter: BiquadFilterNode;
  readonly windAirGain: GainNode;
  readonly windAirLfoDepth: GainNode;
  readonly waterfallGain: GainNode;

  // Adaptive soft orchestral ensemble
  readonly stringsPadGain: GainNode;
  readonly stringsAuraGain: GainNode;
  readonly stringsAuraOscA: OscillatorNode;
  readonly stringsAuraOscB: OscillatorNode;
  readonly bassPedalGain: GainNode;
  readonly bassOsc: OscillatorNode;
  readonly padVoices: readonly PadVoicePair[];
  readonly crystalHaloGain: GainNode;
  readonly crystalOscA: OscillatorNode;
  readonly crystalOscB: OscillatorNode;

  readonly stoppables: AudioScheduledSourceNode[];
}

function buildMenuAudioGraph(ctx: AudioContext): ActiveMenuGraph {
  const now = ctx.currentTime;
  const noiseBuffer = createSeamlessWindNoiseBuffer(ctx, 5.0);
  const stoppables: AudioScheduledSourceNode[] = [];

  const createLoopingNoise = (rate: number): AudioBufferSourceNode => {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    src.playbackRate.value = rate;
    src.start(now);
    stoppables.push(src);
    return src;
  };

  // Master limiter + output
  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0, now);

  if (typeof ctx.createDynamicsCompressor === 'function') {
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.setValueAtTime(-15, now);
    limiter.knee.setValueAtTime(20, now);
    limiter.ratio.setValueAtTime(3.5, now);
    limiter.attack.setValueAtTime(0.012, now);
    limiter.release.setValueAtTime(0.24, now);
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

  // Adaptive musical tone filter ("velvet focus" on reading subscreens)
  const musicFilter = ctx.createBiquadFilter();
  musicFilter.type = 'lowpass';
  musicFilter.frequency.setValueAtTime(1850, now);
  musicFilter.Q.setValueAtTime(0.55, now);
  musicFilter.connect(ambienceBus);

  // Lush damped stereo echo/reverb send for harp motifs, crystal accents & soft strings
  const reverbSend = ctx.createGain();
  reverbSend.gain.setValueAtTime(0.36, now);
  if (typeof ctx.createDelay === 'function') {
    const delayL = ctx.createDelay(0.9);
    const delayR = ctx.createDelay(0.9);
    delayL.delayTime.setValueAtTime(0.26, now);
    delayR.delayTime.setValueAtTime(0.39, now);

    const dampFilter = ctx.createBiquadFilter();
    dampFilter.type = 'lowpass';
    dampFilter.frequency.setValueAtTime(1950, now);

    const feedbackL = ctx.createGain();
    feedbackL.gain.setValueAtTime(0.32, now);
    const feedbackR = ctx.createGain();
    feedbackR.gain.setValueAtTime(0.28, now);

    const panL = createStereoPanner(ctx);
    const panR = createStereoPanner(ctx);
    panL.setPan(-0.62, now);
    panR.setPan(0.62, now);

    reverbSend.connect(dampFilter);
    dampFilter.connect(delayL);
    dampFilter.connect(delayR);
    delayL.connect(panL.input);
    delayR.connect(panR.input);
    panL.output.connect(musicFilter);
    panR.output.connect(musicFilter);
    delayL.connect(feedbackL);
    feedbackL.connect(delayR);
    delayR.connect(feedbackR);
    feedbackR.connect(delayL);
  } else {
    reverbSend.connect(musicFilter);
  }

  // 1. Deep Ridge Wind Layer (warm sweeping mountain gusts 240..460 Hz)
  const windRidgeNoise = createLoopingNoise(0.84);
  const windRidgeFilter = ctx.createBiquadFilter();
  windRidgeFilter.type = 'bandpass';
  windRidgeFilter.frequency.setValueAtTime(340, now);
  windRidgeFilter.Q.setValueAtTime(1.15, now);

  const windRidgeLfo = ctx.createOscillator();
  windRidgeLfo.type = 'sine';
  windRidgeLfo.frequency.setValueAtTime(0.085, now);
  const windRidgeLfoDepth = ctx.createGain();
  windRidgeLfoDepth.gain.setValueAtTime(115, now);
  windRidgeLfo.connect(windRidgeLfoDepth);
  windRidgeLfoDepth.connect(windRidgeFilter.frequency);
  windRidgeLfo.start(now);
  stoppables.push(windRidgeLfo);

  const windRidgePanner = createStereoPanner(ctx);
  if (windRidgePanner.panParam) {
    const panLfo = ctx.createOscillator();
    panLfo.type = 'sine';
    panLfo.frequency.setValueAtTime(0.055, now);
    const panDepth = ctx.createGain();
    panDepth.gain.setValueAtTime(0.36, now);
    panLfo.connect(panDepth);
    panDepth.connect(windRidgePanner.panParam);
    panLfo.start(now);
    stoppables.push(panLfo);
  }

  const windRidgeGain = ctx.createGain();
  windRidgeGain.gain.setValueAtTime(0, now);
  windRidgeNoise.connect(windRidgeFilter);
  windRidgeFilter.connect(windRidgePanner.input);
  windRidgePanner.output.connect(windRidgeGain);
  windRidgeGain.connect(ambienceBus);

  // 2. High-Altitude Airy Whisper (silky cloud-sea breeze 980..1700 Hz)
  const windAirNoise = createLoopingNoise(1.18);
  const windAirFilter = ctx.createBiquadFilter();
  windAirFilter.type = 'bandpass';
  windAirFilter.frequency.setValueAtTime(1260, now);
  windAirFilter.Q.setValueAtTime(0.9, now);

  const windAirLfo = ctx.createOscillator();
  windAirLfo.type = 'sine';
  windAirLfo.frequency.setValueAtTime(0.125, now);
  const windAirLfoDepth = ctx.createGain();
  windAirLfoDepth.gain.setValueAtTime(290, now);
  windAirLfo.connect(windAirLfoDepth);
  windAirLfoDepth.connect(windAirFilter.frequency);
  windAirLfo.start(now);
  stoppables.push(windAirLfo);

  const windAirPanner = createStereoPanner(ctx);
  windAirPanner.setPan(0.22, now);
  const windAirGain = ctx.createGain();
  windAirGain.gain.setValueAtTime(0, now);
  windAirNoise.connect(windAirFilter);
  windAirFilter.connect(windAirPanner.input);
  windAirPanner.output.connect(windAirGain);
  windAirGain.connect(ambienceBus);

  // 3. Distant Floating-Island Waterfall Shimmer
  const waterfallNoise = createLoopingNoise(1.04);
  const waterfallFilter = ctx.createBiquadFilter();
  waterfallFilter.type = 'bandpass';
  waterfallFilter.frequency.setValueAtTime(690, now);
  waterfallFilter.Q.setValueAtTime(0.55, now);
  const waterfallGain = ctx.createGain();
  waterfallGain.gain.setValueAtTime(0, now);
  waterfallNoise.connect(waterfallFilter);
  waterfallFilter.connect(waterfallGain);
  waterfallGain.connect(ambienceBus);

  // 4. Warm Synthesized Orchestral Strings Ensemble (4 voices x dual gently detuned oscillators)
  const initialChord = getOrchestralChordAtStep(0);
  const stringsPadGain = ctx.createGain();
  stringsPadGain.gain.setValueAtTime(0, now);

  const stringsBreathGain = ctx.createGain();
  stringsBreathGain.gain.setValueAtTime(0.82, now);
  const stringsBreathLfo = ctx.createOscillator();
  stringsBreathLfo.type = 'sine';
  stringsBreathLfo.frequency.setValueAtTime(0.14, now);
  const stringsBreathAmp = ctx.createGain();
  stringsBreathAmp.gain.setValueAtTime(0.14, now);
  stringsBreathLfo.connect(stringsBreathAmp);
  stringsBreathAmp.connect(stringsBreathGain.gain);
  stringsBreathLfo.start(now);
  stoppables.push(stringsBreathLfo);

  const stringsWarmthFilter = ctx.createBiquadFilter();
  stringsWarmthFilter.type = 'lowpass';
  stringsWarmthFilter.frequency.setValueAtTime(1180, now);
  stringsWarmthFilter.Q.setValueAtTime(0.6, now);

  const voicePans = [-0.46, -0.16, 0.18, 0.48] as const;
  const voiceLevels = [0.28, 0.25, 0.22, 0.2] as const;
  const padVoices: PadVoicePair[] = [];

  for (let i = 0; i < initialChord.padVoicesHz.length; i += 1) {
    const freq = initialChord.padVoicesHz[i]!;
    const panner = createStereoPanner(ctx);
    panner.setPan(voicePans[i]!, now);

    const oscA = ctx.createOscillator();
    oscA.type = 'triangle';
    oscA.frequency.setValueAtTime(freq * 0.997, now);

    const oscB = ctx.createOscillator();
    oscB.type = 'sine';
    oscB.frequency.setValueAtTime(freq * 1.003, now);

    const vGainA = ctx.createGain();
    vGainA.gain.setValueAtTime(voiceLevels[i]! * 0.56, now);
    const vGainB = ctx.createGain();
    vGainB.gain.setValueAtTime(voiceLevels[i]! * 0.68, now);

    oscA.connect(vGainA);
    oscB.connect(vGainB);
    vGainA.connect(panner.input);
    vGainB.connect(panner.input);
    panner.output.connect(stringsWarmthFilter);

    oscA.start(now);
    oscB.start(now);
    stoppables.push(oscA, oscB);
    padVoices.push({ oscA, oscB });
  }

  stringsWarmthFilter.connect(stringsBreathGain);
  stringsBreathGain.connect(stringsPadGain);
  stringsPadGain.connect(musicFilter);
  stringsPadGain.connect(reverbSend);

  // 4b. Upper String Shimmer Aura (warm D5/E5 fifth-ninth overtone swell for harmonic bridges)
  const stringsAuraOscA = ctx.createOscillator();
  stringsAuraOscA.type = 'sine';
  stringsAuraOscA.frequency.setValueAtTime(587.33, now); // D5
  const stringsAuraOscB = ctx.createOscillator();
  stringsAuraOscB.type = 'triangle';
  stringsAuraOscB.frequency.setValueAtTime(659.25, now); // E5

  const auraFilter = ctx.createBiquadFilter();
  auraFilter.type = 'lowpass';
  auraFilter.frequency.setValueAtTime(1420, now);
  auraFilter.Q.setValueAtTime(0.45, now);

  const auraMixA = ctx.createGain();
  auraMixA.gain.setValueAtTime(0.55, now);
  const auraMixB = ctx.createGain();
  auraMixB.gain.setValueAtTime(0.32, now);

  const stringsAuraGain = ctx.createGain();
  stringsAuraGain.gain.setValueAtTime(0, now);

  stringsAuraOscA.connect(auraMixA);
  stringsAuraOscB.connect(auraMixB);
  auraMixA.connect(auraFilter);
  auraMixB.connect(auraFilter);
  auraFilter.connect(stringsAuraGain);
  stringsAuraGain.connect(musicFilter);
  stringsAuraGain.connect(reverbSend);
  stringsAuraOscA.start(now);
  stringsAuraOscB.start(now);
  stoppables.push(stringsAuraOscA, stringsAuraOscB);

  // 5. Warm Cello / Horn Low Bass Pedal
  const bassOsc = ctx.createOscillator();
  bassOsc.type = 'triangle';
  bassOsc.frequency.setValueAtTime(initialChord.bassHz, now);
  const bassFilter = ctx.createBiquadFilter();
  bassFilter.type = 'lowpass';
  bassFilter.frequency.setValueAtTime(240, now);
  const bassPedalGain = ctx.createGain();
  bassPedalGain.gain.setValueAtTime(0, now);
  bassOsc.connect(bassFilter);
  bassFilter.connect(bassPedalGain);
  bassPedalGain.connect(musicFilter);
  bassOsc.start(now);
  stoppables.push(bassOsc);

  // 6. Summit Crystal Shimmer Halo (airy fifth overtone floating gently above the islands)
  const crystalOscA = ctx.createOscillator();
  crystalOscA.type = 'sine';
  crystalOscA.frequency.setValueAtTime(587.33, now); // D5
  const crystalOscB = ctx.createOscillator();
  crystalOscB.type = 'sine';
  crystalOscB.frequency.setValueAtTime(880.0, now); // A5

  const crystalMixA = ctx.createGain();
  crystalMixA.gain.setValueAtTime(0.45, now);
  const crystalMixB = ctx.createGain();
  crystalMixB.gain.setValueAtTime(0.32, now);

  const crystalBreathGain = ctx.createGain();
  crystalBreathGain.gain.setValueAtTime(0.65, now);
  const crystalLfo = ctx.createOscillator();
  crystalLfo.type = 'sine';
  crystalLfo.frequency.setValueAtTime(0.22, now);
  const crystalLfoAmp = ctx.createGain();
  crystalLfoAmp.gain.setValueAtTime(0.28, now);
  crystalLfo.connect(crystalLfoAmp);
  crystalLfoAmp.connect(crystalBreathGain.gain);
  crystalLfo.start(now);
  stoppables.push(crystalLfo);

  const crystalHaloGain = ctx.createGain();
  crystalHaloGain.gain.setValueAtTime(0, now);
  crystalOscA.connect(crystalMixA);
  crystalOscB.connect(crystalMixB);
  crystalMixA.connect(crystalBreathGain);
  crystalMixB.connect(crystalBreathGain);
  crystalBreathGain.connect(crystalHaloGain);
  crystalHaloGain.connect(musicFilter);
  crystalHaloGain.connect(reverbSend);
  crystalOscA.start(now);
  crystalOscB.start(now);
  stoppables.push(crystalOscA, crystalOscB);

  return {
    ctx,
    noiseBuffer,
    masterGain,
    ambienceBus,
    sfxBus,
    musicFilter,
    reverbSend,
    windRidgeFilter,
    windRidgeGain,
    windRidgeLfoDepth,
    windAirFilter,
    windAirGain,
    windAirLfoDepth,
    waterfallGain,
    stringsPadGain,
    stringsAuraGain,
    stringsAuraOscA,
    stringsAuraOscB,
    bassPedalGain,
    bassOsc,
    padVoices,
    crystalHaloGain,
    crystalOscA,
    crystalOscB,
    stoppables,
  };
}

export function createMenuAudioEngine(options: MenuAudioEngineOptions): MenuAudioEngine {
  const createCtx = options.createAudioContext ?? createDefaultAudioContext;
  let screen: ScreenId = options.initialScreen;
  let palette: DioramaPalette = options.initialPalette;
  let prefs: AudioVolumePreferences = { ...options.initialPreferences };
  let reducedMotion = Boolean(options.reducedMotion);
  let tabHidden = false;
  let disposed = false;
  let graph: ActiveMenuGraph | null = null;
  let schedulerTimer: ReturnType<typeof setInterval> | null = null;

  let chordStep = 0;
  let motifCursor = 0;
  let nextChordAt = 0;
  let nextMotifAt = 0;
  let pendingResolutionAt = 0;
  let pendingResolutionStep: number | null = null;
  let pendingResolutionTau = 0.85;
  let auraReleaseAt = 0;
  let prngStep = 17;

  let lastMix: MenuAudioMixSnapshot = computeMenuAudioMix({
    screen,
    palette,
    preferences: prefs,
    reducedMotion,
  });

  const isSupported =
    typeof options.createAudioContext === 'function' || getAudioContextCtor() !== null;

  const nextRandom = (): number => {
    prngStep = (prngStep + 1) % 9973;
    const x = Math.sin(prngStep * 19.317 + 41.173) * 43758.5453;
    return x - Math.floor(x);
  };

  const recomputeMix = (): MenuAudioMixSnapshot => {
    lastMix = computeMenuAudioMix({
      screen,
      palette,
      preferences: prefs,
      reducedMotion,
    });
    return lastMix;
  };

  const applyMixToGraph = (
    active: ActiveMenuGraph,
    mix: MenuAudioMixSnapshot,
    transition?: MenuHarmonicTransitionPlan
  ) => {
    const now = active.ctx.currentTime;
    const shouldSilence = tabHidden || !mix.active;
    const effectiveMaster = shouldSilence ? 0 : mix.busGains.master;
    const filterTau = transition?.filterCrossfadeTauSec ?? 0.48;
    const windTau = transition?.windCrossfadeTauSec ?? 0.5;
    const stringsTau = transition?.stringsCrossfadeTauSec ?? 0.62;

    active.masterGain.gain.setTargetAtTime(effectiveMaster, now, 0.16);
    active.ambienceBus.gain.setTargetAtTime(mix.busGains.ambience, now, 0.18);
    active.sfxBus.gain.setTargetAtTime(mix.busGains.sfx, now, 0.08);
    active.musicFilter.frequency.setTargetAtTime(mix.musicFilterCutoffHz, now, filterTau);

    // Sculpted alpine wind & distant waterfall levels (warm, fatigue-free calibration)
    active.windRidgeFilter.frequency.setTargetAtTime(
      320 * mix.windBrightness,
      now,
      windTau
    );
    active.windAirFilter.frequency.setTargetAtTime(
      1240 * mix.windBrightness,
      now,
      windTau
    );
    active.windRidgeLfoDepth.gain.setTargetAtTime(
      120 * mix.gustModulationDepth,
      now,
      windTau * 0.85
    );
    active.windAirLfoDepth.gain.setTargetAtTime(
      280 * mix.gustModulationDepth,
      now,
      windTau * 0.85
    );

    active.windRidgeGain.gain.setTargetAtTime(mix.windRidgeGain * 0.18, now, windTau);
    active.windAirGain.gain.setTargetAtTime(mix.windAirGain * 0.095, now, windTau);
    active.waterfallGain.gain.setTargetAtTime(
      mix.waterfallMistGain * 0.075,
      now,
      windTau * 1.05
    );

    // Orchestral strings, cello pedal, upper shimmer aura & summit crystal halo
    active.stringsPadGain.gain.setTargetAtTime(
      mix.stringsPadGain * 0.165,
      now,
      stringsTau
    );
    active.bassPedalGain.gain.setTargetAtTime(
      mix.bassPedalGain * 0.115,
      now,
      stringsTau * 1.05
    );
    active.crystalHaloGain.gain.setTargetAtTime(
      mix.crystalHaloGain * 0.036,
      now,
      stringsTau * 0.92
    );

    const baseAuraLevel =
      mix.scene === 'menu_overture'
        ? 0.022
        : mix.scene === 'splash_horizon'
          ? 0.015
          : 0.008;
    if (transition && transition.auraVoiceBoost > 0.05 && !shouldSilence) {
      const peakAura = baseAuraLevel + transition.auraVoiceBoost * 0.044;
      active.stringsAuraGain.gain.setTargetAtTime(peakAura, now, 0.42);
      auraReleaseAt = now + transition.auraBoostDurationSec;
    } else if (shouldSilence) {
      active.stringsAuraGain.gain.setTargetAtTime(0, now, 0.2);
      auraReleaseAt = 0;
    } else if (auraReleaseAt <= now) {
      active.stringsAuraGain.gain.setTargetAtTime(baseAuraLevel, now, stringsTau);
    }

    if (shouldSilence && active.ctx.state === 'running') {
      void active.ctx.suspend().catch(() => undefined);
    } else if (!shouldSilence && active.ctx.state === 'suspended') {
      void active.ctx.resume().catch(() => undefined);
    }
  };

  const applyCustomVoicingToGraph = (
    active: ActiveMenuGraph,
    padVoicesHz: readonly [number, number, number, number],
    bassHz: number,
    voiceTauSec: number
  ) => {
    const now = active.ctx.currentTime;
    active.bassOsc.frequency.setTargetAtTime(bassHz, now, voiceTauSec * 0.92);
    for (let i = 0; i < active.padVoices.length; i += 1) {
      const voice = active.padVoices[i]!;
      const targetHz = padVoicesHz[i] ?? padVoicesHz[0];
      voice.oscA.frequency.setTargetAtTime(targetHz * 0.997, now, voiceTauSec);
      voice.oscB.frequency.setTargetAtTime(targetHz * 1.003, now, voiceTauSec);
    }
    // Glide upper string aura fifth/ninth gracefully toward the bridge color
    active.stringsAuraOscA.frequency.setTargetAtTime(
      padVoicesHz[0] * 4,
      now,
      voiceTauSec * 1.05
    );
    active.stringsAuraOscB.frequency.setTargetAtTime(
      padVoicesHz[3] * 2,
      now,
      voiceTauSec * 1.05
    );
  };

  const applyChordToGraph = (
    active: ActiveMenuGraph,
    stepIdx: number,
    voiceTauSec = 0.56
  ) => {
    const now = active.ctx.currentTime;
    const chord = getOrchestralChordAtStep(stepIdx);

    applyCustomVoicingToGraph(active, chord.padVoicesHz, chord.bassHz, voiceTauSec);
    active.crystalOscA.frequency.setTargetAtTime(
      chord.crystalAccentHz * 0.5,
      now,
      voiceTauSec * 1.08
    );
    active.crystalOscB.frequency.setTargetAtTime(
      chord.crystalAccentHz * 0.75,
      now,
      voiceTauSec * 1.08
    );
  };

  /**
   * Expressive plucked orchestral harp / celesta voice routed through the stereo echo send.
   */
  const triggerHarpCelestaNote = (
    active: ActiveMenuGraph,
    freqHz: number,
    gainScale: number,
    pan: number,
    delayOffsetSec = 0,
    warmWoodwindTone = false
  ) => {
    const start = active.ctx.currentTime + delayOffsetSec;
    const panner = createStereoPanner(active.ctx);
    panner.setPan(pan, start);
    panner.output.connect(active.musicFilter);
    panner.output.connect(active.reverbSend);

    const decay = warmWoodwindTone ? 1.15 : 1.85;
    const peak = Math.min(0.11, gainScale * (warmWoodwindTone ? 0.085 : 0.078));

    const fundamental = active.ctx.createOscillator();
    fundamental.type = warmWoodwindTone ? 'triangle' : 'sine';
    fundamental.frequency.setValueAtTime(freqHz, start);

    const env = active.ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(peak, start + 0.018);
    env.gain.exponentialRampToValueAtTime(0.0001, start + decay);

    fundamental.connect(env);
    env.connect(panner.input);
    fundamental.start(start);
    fundamental.stop(start + decay + 0.06);

    // Subtle harmonic shimmer (octave for harp, soft fifth/bell overtone for celesta)
    const harmonic = active.ctx.createOscillator();
    harmonic.type = 'sine';
    harmonic.frequency.setValueAtTime(freqHz * (warmWoodwindTone ? 2.0 : 2.004), start);
    const harmEnv = active.ctx.createGain();
    harmEnv.gain.setValueAtTime(0.0001, start);
    harmEnv.gain.linearRampToValueAtTime(peak * 0.24, start + 0.012);
    harmEnv.gain.exponentialRampToValueAtTime(0.0001, start + decay * 0.45);
    harmonic.connect(harmEnv);
    harmEnv.connect(panner.input);
    harmonic.start(start);
    harmonic.stop(start + decay * 0.5);
  };

  const runMusicalSchedulerTick = () => {
    if (disposed || !graph || tabHidden || !lastMix.active) {
      return;
    }
    if (lastMix.busGains.master <= 0.001 || lastMix.busGains.ambience <= 0.001) {
      return;
    }
    if (graph.ctx.state !== 'running') {
      return;
    }

    const now = graph.ctx.currentTime;

    // 0a. Settle upper string aura swell back to its warm resting bed after bridge cadence
    if (auraReleaseAt > 0 && now >= auraReleaseAt) {
      const restAura =
        lastMix.scene === 'menu_overture'
          ? 0.022
          : lastMix.scene === 'splash_horizon'
            ? 0.015
            : 0.008;
      graph.stringsAuraGain.gain.setTargetAtTime(restAura, now, 0.95);
      auraReleaseAt = 0;
    }

    // 0b. Complete pending harmonic bridge suspension -> target tonic chord resolution
    if (pendingResolutionStep !== null && now >= pendingResolutionAt) {
      chordStep = pendingResolutionStep;
      pendingResolutionStep = null;
      applyChordToGraph(graph, chordStep, pendingResolutionTau);
    }

    // 1. Advance orchestral chord progression smoothly
    if (pendingResolutionStep === null && now >= nextChordAt) {
      chordStep = (chordStep + 1) % 4;
      applyChordToGraph(graph, chordStep, 0.68);
      nextChordAt = now + lastMix.chordDurationSec;
    }

    // 2. Schedule gentle adaptive harp / celesta melodic motif notes
    if (lastMix.harpMotifGain > 0.14 && now >= nextMotifAt) {
      const chord = getOrchestralChordAtStep(chordStep);
      const pattern = [0, 2, 4, 3, 5, 2, 1, 4] as const;
      const noteIdx = pattern[motifCursor % pattern.length]! % chord.harpNotesHz.length;
      const noteFreq = chord.harpNotesHz[noteIdx]!;
      motifCursor += 1;

      const warmAtelier = lastMix.scene === 'creator_atelier';
      const pan = (nextRandom() * 2 - 1) * 0.58;
      triggerHarpCelestaNote(graph, noteFreq, lastMix.harpMotifGain, pan, 0, warmAtelier);

      // On the main overture or creator workshop, occasionally add a gentle answering grace note
      if (
        !reducedMotion &&
        (lastMix.scene === 'menu_overture' || lastMix.scene === 'creator_atelier') &&
        nextRandom() > 0.56
      ) {
        const answerIdx = (noteIdx + 2) % chord.harpNotesHz.length;
        const answerFreq = chord.harpNotesHz[answerIdx]!;
        triggerHarpCelestaNote(
          graph,
          answerFreq,
          lastMix.harpMotifGain * 0.65,
          Math.max(-0.75, Math.min(0.75, -pan * 0.7)),
          0.32,
          warmAtelier
        );
      }

      const jitter = 0.75 + nextRandom() * 0.55;
      nextMotifAt = now + lastMix.motifIntervalSec * jitter;
    }
  };

  const executeHarmonicTransition = (
    active: ActiveMenuGraph,
    plan: MenuHarmonicTransitionPlan,
    mix: MenuAudioMixSnapshot
  ) => {
    const now = active.ctx.currentTime;
    const canPlayNotes =
      !tabHidden &&
      mix.active &&
      mix.busGains.master > 0.001 &&
      mix.busGains.ambience > 0.001 &&
      active.ctx.state === 'running';

    if (plan.bridgeChordHz && plan.bridgeBassHz !== null) {
      applyCustomVoicingToGraph(
        active,
        plan.bridgeChordHz,
        plan.bridgeBassHz,
        plan.voiceLeadingTauSec
      );
      if (plan.targetChordStep !== null) {
        pendingResolutionStep = plan.targetChordStep;
        pendingResolutionAt = now + plan.bridgeHoldSec;
        pendingResolutionTau = plan.voiceLeadingTauSec * 1.05;
      }
    } else if (plan.targetChordStep !== null) {
      pendingResolutionStep = null;
      chordStep = plan.targetChordStep;
      applyChordToGraph(active, chordStep, plan.voiceLeadingTauSec);
    }

    if (plan.nextChordDelaySec > 0) {
      nextChordAt = now + plan.nextChordDelaySec;
    }

    if (canPlayNotes && plan.arpeggioNotes.length > 0) {
      let latestNoteSec = 0;
      for (const note of plan.arpeggioNotes) {
        triggerHarpCelestaNote(
          active,
          note.freqHz,
          note.gainScale,
          note.pan,
          note.delaySec,
          note.warmWoodwindTone
        );
        if (note.delaySec > latestNoteSec) {
          latestNoteSec = note.delaySec;
        }
      }
      // Give the bridge arpeggio room to ring before regular motif notes resume
      nextMotifAt = Math.max(nextMotifAt, now + latestNoteSec + 1.35);
    }
  };

  const ensureGraph = (): ActiveMenuGraph | null => {
    if (disposed) return null;
    if (graph) return graph;
    const ctx = createCtx();
    if (!ctx) return null;
    graph = buildMenuAudioGraph(ctx);
    chordStep = 0;
    applyChordToGraph(graph, chordStep, 0.56);
    nextChordAt = ctx.currentTime + lastMix.chordDurationSec;
    nextMotifAt = ctx.currentTime + 1.1;
    if (!schedulerTimer) {
      schedulerTimer = setInterval(runMusicalSchedulerTick, 240);
    }
    return graph;
  };

  const unlock = () => {
    if (disposed) return;
    const active = ensureGraph();
    if (!active) return;
    applyMixToGraph(active, lastMix);
  };

  const setSceneState = (
    nextScreen: ScreenId,
    nextPalette: DioramaPalette
  ): MenuAudioMixSnapshot => {
    const previousScene = lastMix.scene;
    screen = nextScreen;
    palette = nextPalette;
    const mix = recomputeMix();
    const transitionPlan = computeMenuHarmonicTransition(
      previousScene,
      mix.scene,
      reducedMotion
    );
    if (graph && !disposed) {
      applyMixToGraph(graph, mix, transitionPlan);
      if (transitionPlan.kind !== 'steady' && transitionPlan.kind !== 'silent_handoff') {
        executeHarmonicTransition(graph, transitionPlan, mix);
      }
    }
    return mix;
  };

  const setPreferences = (nextPrefs: AudioVolumePreferences): MenuAudioMixSnapshot => {
    prefs = { ...nextPrefs };
    const mix = recomputeMix();
    if (graph && !disposed) {
      applyMixToGraph(graph, mix);
    }
    return mix;
  };

  const setReducedMotion = (nextReducedMotion: boolean): MenuAudioMixSnapshot => {
    reducedMotion = nextReducedMotion;
    const mix = recomputeMix();
    if (graph && !disposed) {
      applyMixToGraph(graph, mix);
    }
    return mix;
  };

  const playUiSound = (kind: MenuUiSoundKind) => {
    if (disposed || tabHidden || !lastMix.active) return;
    if (lastMix.busGains.master <= 0.001 || lastMix.busGains.sfx <= 0.001) return;

    const active = ensureGraph();
    if (!active) return;
    if (active.ctx.state === 'suspended') {
      void active.ctx.resume().catch(() => undefined);
    }
    const now = active.ctx.currentTime;
    applyMixToGraph(active, lastMix);

    const sequence =
      kind === 'confirm'
        ? [587.33, 880.0] // D5 -> A5 uplifting fifth
        : kind === 'back'
          ? [523.25, 392.0] // C5 -> G4 gentle step down
          : kind === 'toggle'
            ? [659.25] // E5 crisp chime
            : [440.0, 554.37]; // A4 -> C#5 warm step

    sequence.forEach((freq, idx) => {
      const t0 = now + idx * 0.055;
      const osc = active.ctx.createOscillator();
      osc.type = kind === 'back' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t0);

      const lp = active.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2100, t0);

      const env = active.ctx.createGain();
      const peak = kind === 'confirm' ? 0.095 : 0.068;
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(peak, t0 + 0.01);
      env.gain.exponentialRampToValueAtTime(
        0.0001,
        t0 + (kind === 'confirm' ? 0.34 : 0.22)
      );

      osc.connect(lp);
      lp.connect(env);
      env.connect(active.sfxBus);
      env.connect(active.reverbSend);
      osc.start(t0);
      osc.stop(t0 + 0.38);
    });
  };

  const setTabHidden = (hidden: boolean) => {
    tabHidden = hidden;
    if (graph && !disposed) {
      applyMixToGraph(graph, lastMix);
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
    setSceneState,
    setPreferences,
    setReducedMotion,
    playUiSound,
    setTabHidden,
    getLastMix: () => lastMix,
    dispose,
  };
}
