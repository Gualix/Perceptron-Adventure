import type { ScreenId } from './navigation';
import type { DioramaPalette } from './settings';
import {
  computeAudioBusGains,
  type AudioBusGains,
  type AudioVolumePreferences,
} from './spatialAudio';

export type MenuUiSoundKind = 'confirm' | 'navigate' | 'toggle' | 'back';

export type MenuOrchestrationScene =
  | 'splash_horizon'
  | 'menu_overture'
  | 'creator_atelier'
  | 'intro_chronicle'
  | 'subscreen_velvet'
  | 'silent_handoff';

export interface MenuOrchestralChord {
  readonly id: string;
  readonly bassHz: number;
  readonly padVoicesHz: readonly [number, number, number, number];
  readonly harpNotesHz: readonly number[];
  readonly crystalAccentHz: number;
}

export interface MenuAudioMixSnapshot {
  readonly screen: ScreenId;
  readonly scene: MenuOrchestrationScene;
  readonly active: boolean;
  readonly busGains: AudioBusGains;
  /** Low-band ridge wind gain (0..1) */
  readonly windRidgeGain: number;
  /** High-altitude airy whisper gain (0..1) */
  readonly windAirGain: number;
  /** Distant archipelago waterfall shimmer gain (0..1) */
  readonly waterfallMistGain: number;
  /** Warm orchestral string/horn pad gain (0..1) */
  readonly stringsPadGain: number;
  /** Warm cello/bass pedal anchor gain (0..1) */
  readonly bassPedalGain: number;
  /** Plucked harp / celesta melodic activity (0..1) */
  readonly harpMotifGain: number;
  /** High summit crystal shimmer overtone gain (0..1) */
  readonly crystalHaloGain: number;
  /** Master music lowpass cutoff Hz (opens on hero screens, softens on reading subscreens) */
  readonly musicFilterCutoffHz: number;
  /** Wind bandpass center offset multiplier from palette mood */
  readonly windBrightness: number;
  /** Harmonic progression step interval in seconds */
  readonly chordDurationSec: number;
  /** Average seconds between harp/celesta melodic phrase notes */
  readonly motifIntervalSec: number;
  /** Stereo wind gust modulation depth (0..1) */
  readonly gustModulationDepth: number;
}

/**
 * Serene Lydian/Major archipelago chord progression (D major / Lydian color):
 * Dmaj9 -> Aadd9 -> Bm9 -> Gmaj9
 * Calibrated for warm, airy orchestral pads without harsh upper harmonics.
 */
export const MENU_ORCHESTRAL_PROGRESSION: readonly MenuOrchestralChord[] = [
  {
    id: 'Dmaj9',
    bassHz: 73.42, // D2
    padVoicesHz: [146.83, 220.0, 277.18, 329.63], // D3, A3, C#4, E4
    harpNotesHz: [293.66, 369.99, 440.0, 554.37, 659.25, 739.99], // D4..F#5
    crystalAccentHz: 1174.66, // D6
  },
  {
    id: 'Aadd9',
    bassHz: 110.0, // A2
    padVoicesHz: [164.81, 220.0, 277.18, 392.0], // E3, A3, C#4, G4 (airy suspension)
    harpNotesHz: [329.63, 440.0, 493.88, 554.37, 659.25, 880.0], // E4..A5
    crystalAccentHz: 1318.51, // E6
  },
  {
    id: 'Bm9',
    bassHz: 123.47, // B2
    padVoicesHz: [146.83, 220.0, 277.18, 369.99], // D3, A3, C#4, F#4
    harpNotesHz: [293.66, 369.99, 440.0, 493.88, 554.37, 739.99], // D4..F#5
    crystalAccentHz: 1108.73, // C#6
  },
  {
    id: 'Gmaj9',
    bassHz: 98.0, // G2
    padVoicesHz: [146.83, 196.0, 246.94, 369.99], // D3, G3, B3, F#4
    harpNotesHz: [293.66, 392.0, 493.88, 587.33, 659.25, 739.99], // D4..F#5
    crystalAccentHz: 1479.98, // F#6
  },
] as const;

export function resolveMenuOrchestrationScene(screen: ScreenId): MenuOrchestrationScene {
  if (screen === 'tech-demo-3d' || screen === 'admin-mock') {
    return 'silent_handoff';
  }
  if (screen === 'splash') {
    return 'splash_horizon';
  }
  if (screen === 'menu') {
    return 'menu_overture';
  }
  if (screen === 'character-creator') {
    return 'creator_atelier';
  }
  if (screen === 'intro') {
    return 'intro_chronicle';
  }
  return 'subscreen_velvet';
}

export function isMenuAudioScreenActive(screen: ScreenId): boolean {
  return resolveMenuOrchestrationScene(screen) !== 'silent_handoff';
}

interface PaletteTimbreModifier {
  readonly cutoffMul: number;
  readonly windBrightness: number;
  readonly crystalMul: number;
  readonly bassMul: number;
}

const PALETTE_TIMBRE: Readonly<Record<DioramaPalette, PaletteTimbreModifier>> = {
  adventure: {
    cutoffMul: 1.0,
    windBrightness: 1.0,
    crystalMul: 1.0,
    bassMul: 1.0,
  },
  dusk: {
    cutoffMul: 0.82,
    windBrightness: 0.84,
    crystalMul: 0.78,
    bassMul: 1.16,
  },
  frost: {
    cutoffMul: 1.15,
    windBrightness: 1.24,
    crystalMul: 1.22,
    bassMul: 0.9,
  },
};

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export interface MenuAudioMixInput {
  readonly screen: ScreenId;
  readonly palette: DioramaPalette;
  readonly preferences: AudioVolumePreferences;
  readonly reducedMotion: boolean;
}

/**
 * Pure deterministic solver for menu adaptive orchestration & alpine wind layering.
 */
export function computeMenuAudioMix(input: MenuAudioMixInput): MenuAudioMixSnapshot {
  const scene = resolveMenuOrchestrationScene(input.screen);
  const busGains = computeAudioBusGains(input.preferences);
  const timbre = PALETTE_TIMBRE[input.palette];
  const motionDamp = input.reducedMotion ? 0.62 : 1.0;

  if (scene === 'silent_handoff') {
    return {
      screen: input.screen,
      scene,
      active: false,
      busGains,
      windRidgeGain: 0,
      windAirGain: 0,
      waterfallMistGain: 0,
      stringsPadGain: 0,
      bassPedalGain: 0,
      harpMotifGain: 0,
      crystalHaloGain: 0,
      musicFilterCutoffHz: 600,
      windBrightness: timbre.windBrightness,
      chordDurationSec: 8.5,
      motifIntervalSec: 2.8,
      gustModulationDepth: 0,
    };
  }

  let windRidge = 0.55;
  let windAir = 0.48;
  let waterfallMist = 0.34;
  let stringsPad = 0.72;
  let bassPedal = 0.55;
  let harpMotif = 0.62;
  let crystalHalo = 0.45;
  let baseCutoffHz = 1850;
  let chordDurationSec = 7.6;
  let motifIntervalSec = 1.65;
  let gustDepth = 0.72;

  switch (scene) {
    case 'splash_horizon':
      // Open sky anticipation: prominent ridge wind, subtle waterfall, held tonic strings & crystal halo
      windRidge = 0.78;
      windAir = 0.68;
      waterfallMist = 0.44;
      stringsPad = 0.52;
      bassPedal = 0.42;
      harpMotif = 0.28;
      crystalHalo = 0.64;
      baseCutoffHz = 1650;
      chordDurationSec = 9.2;
      motifIntervalSec = 2.65;
      gustDepth = 0.88;
      break;

    case 'menu_overture':
      // Full warm orchestral overture blooms with lyrical harp & balanced island breeze
      windRidge = 0.56;
      windAir = 0.46;
      waterfallMist = 0.36;
      stringsPad = 0.92;
      bassPedal = 0.78;
      harpMotif = 0.85;
      crystalHalo = 0.48;
      baseCutoffHz = 2180;
      chordDurationSec = 7.2;
      motifIntervalSec = 1.35;
      gustDepth = 0.7;
      break;

    case 'creator_atelier':
      // Intimate high-sky workshop: delicate plucked harp/woodwind shimmer + lighter airy breeze
      windRidge = 0.38;
      windAir = 0.58;
      waterfallMist = 0.28;
      stringsPad = 0.68;
      bassPedal = 0.48;
      harpMotif = 0.9;
      crystalHalo = 0.26;
      baseCutoffHz = 2040;
      chordDurationSec = 6.8;
      motifIntervalSec = 1.2;
      gustDepth = 0.56;
      break;

    case 'intro_chronicle':
      // Narrative swell: deeper warm cello/bass pedal + contemplative spacious chords
      windRidge = 0.48;
      windAir = 0.38;
      waterfallMist = 0.2;
      stringsPad = 0.88;
      bassPedal = 0.94;
      harpMotif = 0.48;
      crystalHalo = 0.56;
      baseCutoffHz = 1520;
      chordDurationSec = 8.4;
      motifIntervalSec = 2.05;
      gustDepth = 0.6;
      break;

    case 'subscreen_velvet':
      // Velvet focus mode: softened highs so reading Settings/Continue/Credits stays calm
      windRidge = 0.42;
      windAir = 0.28;
      waterfallMist = 0.18;
      stringsPad = 0.64;
      bassPedal = 0.56;
      harpMotif = 0.38;
      crystalHalo = 0.24;
      baseCutoffHz = 1040;
      chordDurationSec = 8.8;
      motifIntervalSec = 2.4;
      gustDepth = 0.45;
      break;
  }

  return {
    screen: input.screen,
    scene,
    active: true,
    busGains,
    windRidgeGain: clamp01(windRidge),
    windAirGain: clamp01(windAir * (input.reducedMotion ? 0.72 : 1)),
    waterfallMistGain: clamp01(waterfallMist),
    stringsPadGain: clamp01(stringsPad),
    bassPedalGain: clamp01(bassPedal * timbre.bassMul),
    harpMotifGain: clamp01(harpMotif * motionDamp),
    crystalHaloGain: clamp01(crystalHalo * timbre.crystalMul * motionDamp),
    musicFilterCutoffHz: Math.round(
      Math.max(720, Math.min(2800, baseCutoffHz * timbre.cutoffMul))
    ),
    windBrightness: timbre.windBrightness,
    chordDurationSec,
    motifIntervalSec: input.reducedMotion ? motifIntervalSec * 1.65 : motifIntervalSec,
    gustModulationDepth: input.reducedMotion ? gustDepth * 0.35 : gustDepth,
  };
}

export function getOrchestralChordAtStep(stepIndex: number): MenuOrchestralChord {
  const len = MENU_ORCHESTRAL_PROGRESSION.length;
  const normalized = ((Math.floor(stepIndex) % len) + len) % len;
  return MENU_ORCHESTRAL_PROGRESSION[normalized]!;
}

export type MenuHarmonicTransitionKind =
  | 'splash_to_menu_cadence'
  | 'menu_to_splash_release'
  | 'atelier_bloom'
  | 'velvet_settle'
  | 'silent_handoff'
  | 'steady';

export interface MenuHarmonicBridgeNote {
  readonly freqHz: number;
  readonly delaySec: number;
  readonly gainScale: number;
  readonly pan: number;
  readonly warmWoodwindTone: boolean;
}

export interface MenuHarmonicTransitionPlan {
  readonly fromScene: MenuOrchestrationScene;
  readonly toScene: MenuOrchestrationScene;
  readonly kind: MenuHarmonicTransitionKind;
  /** Optional transitional suspension chord voiced before resolving to targetChordStep. */
  readonly bridgeChordHz: readonly [number, number, number, number] | null;
  readonly bridgeBassHz: number | null;
  readonly bridgeHoldSec: number;
  /** Target progression index to resolve into (0 = Dmaj9 tonic overture). */
  readonly targetChordStep: number | null;
  /** Exponential time constants (seconds) for smooth voice-leading & crossfades. */
  readonly voiceLeadingTauSec: number;
  readonly stringsCrossfadeTauSec: number;
  readonly windCrossfadeTauSec: number;
  readonly filterCrossfadeTauSec: number;
  /** Upper fifth/ninth string aura swell gain (0..1) and hold duration. */
  readonly auraVoiceBoost: number;
  readonly auraBoostDurationSec: number;
  /** Staggered harp/celesta bridge phrase notes. */
  readonly arpeggioNotes: readonly MenuHarmonicBridgeNote[];
  /** Breathing time before automatic chord stepping resumes. */
  readonly nextChordDelaySec: number;
}

/**
 * Pure deterministic planner for harmonic transitions between menu scenes.
 * Specifically crafts a Lydian bridge cadence (Asus4/D suspension -> Dmaj9 resolution)
 * with an ascending stereo harp arpeggio and velvety string voice-leading crossfade
 * when moving from the Splash horizon into the Main Menu overture.
 */
export function computeMenuHarmonicTransition(
  fromScene: MenuOrchestrationScene,
  toScene: MenuOrchestrationScene,
  reducedMotion = false
): MenuHarmonicTransitionPlan {
  if (fromScene === toScene) {
    return {
      fromScene,
      toScene,
      kind: 'steady',
      bridgeChordHz: null,
      bridgeBassHz: null,
      bridgeHoldSec: 0,
      targetChordStep: null,
      voiceLeadingTauSec: 0.55,
      stringsCrossfadeTauSec: 0.62,
      windCrossfadeTauSec: 0.52,
      filterCrossfadeTauSec: 0.52,
      auraVoiceBoost: 0,
      auraBoostDurationSec: 0,
      arpeggioNotes: [],
      nextChordDelaySec: 0,
    };
  }

  if (toScene === 'silent_handoff') {
    return {
      fromScene,
      toScene,
      kind: 'silent_handoff',
      bridgeChordHz: null,
      bridgeBassHz: null,
      bridgeHoldSec: 0,
      targetChordStep: null,
      voiceLeadingTauSec: 0.35,
      stringsCrossfadeTauSec: 0.28,
      windCrossfadeTauSec: 0.28,
      filterCrossfadeTauSec: 0.28,
      auraVoiceBoost: 0,
      auraBoostDurationSec: 0,
      arpeggioNotes: [],
      nextChordDelaySec: 0,
    };
  }

  if (fromScene === 'splash_horizon' && toScene === 'menu_overture') {
    // Ascending D Lydian / Dmaj9 bridge arpeggio (D4 -> F#4 -> A4 -> C#5 -> E5)
    const arpeggioNotes: readonly MenuHarmonicBridgeNote[] = reducedMotion
      ? [
          {
            freqHz: 293.66, // D4
            delaySec: 0.14,
            gainScale: 0.52,
            pan: -0.22,
            warmWoodwindTone: false,
          },
          {
            freqHz: 440.0, // A4
            delaySec: 0.68,
            gainScale: 0.48,
            pan: 0.22,
            warmWoodwindTone: false,
          },
        ]
      : [
          {
            freqHz: 293.66, // D4
            delaySec: 0.08,
            gainScale: 0.64,
            pan: -0.44,
            warmWoodwindTone: false,
          },
          {
            freqHz: 369.99, // F#4
            delaySec: 0.32,
            gainScale: 0.68,
            pan: -0.2,
            warmWoodwindTone: false,
          },
          {
            freqHz: 440.0, // A4
            delaySec: 0.58,
            gainScale: 0.76,
            pan: 0.04,
            warmWoodwindTone: false,
          },
          {
            freqHz: 554.37, // C#5
            delaySec: 0.86,
            gainScale: 0.72,
            pan: 0.26,
            warmWoodwindTone: false,
          },
          {
            freqHz: 659.25, // E5 (luminous 9th resolution)
            delaySec: 1.18,
            gainScale: 0.82,
            pan: 0.42,
            warmWoodwindTone: false,
          },
        ];

    return {
      fromScene,
      toScene,
      kind: 'splash_to_menu_cadence',
      // Asus4 over D pedal -> resolves cleanly to Dmaj9 (step 0)
      bridgeChordHz: [146.83, 220.0, 293.66, 329.63],
      bridgeBassHz: 73.42,
      bridgeHoldSec: reducedMotion ? 1.35 : 1.05,
      targetChordStep: 0,
      voiceLeadingTauSec: reducedMotion ? 1.15 : 0.88,
      stringsCrossfadeTauSec: reducedMotion ? 1.45 : 1.18,
      windCrossfadeTauSec: 1.28,
      filterCrossfadeTauSec: 1.12,
      auraVoiceBoost: reducedMotion ? 0.42 : 0.86,
      auraBoostDurationSec: 2.8,
      arpeggioNotes,
      nextChordDelaySec: 8.2,
    };
  }

  if (fromScene === 'menu_overture' && toScene === 'splash_horizon') {
    const arpeggioNotes: readonly MenuHarmonicBridgeNote[] = reducedMotion
      ? []
      : [
          {
            freqHz: 659.25, // E5
            delaySec: 0.12,
            gainScale: 0.46,
            pan: 0.28,
            warmWoodwindTone: false,
          },
          {
            freqHz: 440.0, // A4
            delaySec: 0.54,
            gainScale: 0.42,
            pan: -0.24,
            warmWoodwindTone: false,
          },
        ];

    return {
      fromScene,
      toScene,
      kind: 'menu_to_splash_release',
      bridgeChordHz: null,
      bridgeBassHz: null,
      bridgeHoldSec: 0,
      targetChordStep: 0,
      voiceLeadingTauSec: 1.02,
      stringsCrossfadeTauSec: 1.22,
      windCrossfadeTauSec: 1.14,
      filterCrossfadeTauSec: 1.05,
      auraVoiceBoost: 0.26,
      auraBoostDurationSec: 1.9,
      arpeggioNotes,
      nextChordDelaySec: 8.6,
    };
  }

  if (toScene === 'creator_atelier') {
    const arpeggioNotes: readonly MenuHarmonicBridgeNote[] = reducedMotion
      ? []
      : [
          {
            freqHz: 293.66, // D4
            delaySec: 0.1,
            gainScale: 0.54,
            pan: -0.26,
            warmWoodwindTone: true,
          },
          {
            freqHz: 440.0, // A4
            delaySec: 0.36,
            gainScale: 0.6,
            pan: 0.08,
            warmWoodwindTone: true,
          },
          {
            freqHz: 587.33, // D5
            delaySec: 0.64,
            gainScale: 0.56,
            pan: 0.34,
            warmWoodwindTone: false,
          },
        ];

    return {
      fromScene,
      toScene,
      kind: 'atelier_bloom',
      bridgeChordHz: null,
      bridgeBassHz: null,
      bridgeHoldSec: 0,
      targetChordStep: 3, // Gmaj9 open creative warmth
      voiceLeadingTauSec: 0.82,
      stringsCrossfadeTauSec: 0.96,
      windCrossfadeTauSec: 0.94,
      filterCrossfadeTauSec: 0.86,
      auraVoiceBoost: 0.38,
      auraBoostDurationSec: 2.0,
      arpeggioNotes,
      nextChordDelaySec: 7.4,
    };
  }

  // Velvet settle into subscreens or returning from subscreens into menu/intro
  return {
    fromScene,
    toScene,
    kind: 'velvet_settle',
    bridgeChordHz: null,
    bridgeBassHz: null,
    bridgeHoldSec: 0,
    targetChordStep: null,
    voiceLeadingTauSec: 0.78,
    stringsCrossfadeTauSec: 0.92,
    windCrossfadeTauSec: 0.88,
    filterCrossfadeTauSec: 0.82,
    auraVoiceBoost: toScene === 'menu_overture' ? 0.34 : 0.08,
    auraBoostDurationSec: 1.6,
    arpeggioNotes: [],
    nextChordDelaySec: 0,
  };
}
