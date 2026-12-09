/**
 * Pure Deterministic Minigame Engine: "Lluvia de datos" (Nimbo — Stage E19).
 *
 * The player classifies falling data packets into clean signal ("accept") or
 * corrupted noise ("filter"). Fully seeded, zero DOM/React/Three.js imports.
 */

import { nextSeededRoll } from './combatEngine';

export type DataPacketKind = 'signal' | 'noise';
export type LluviaDecision = 'accept' | 'filter';
export type LluviaStatus = 'playing' | 'completed';

export interface DataPacket {
  readonly index: number;
  readonly kind: DataPacketKind;
  readonly lane: 0 | 1 | 2;
  readonly labelKey: string;
}

export interface LluviaDeDatosSession {
  readonly seed: number;
  readonly totalRounds: number;
  readonly passThreshold: number;
  readonly currentIndex: number;
  readonly packets: readonly DataPacket[];
  readonly score: number;
  readonly streak: number;
  readonly maxStreak: number;
  readonly correctCount: number;
  readonly mistakes: number;
  readonly lastOutcome: 'correct' | 'wrong' | null;
  readonly status: LluviaStatus;
  readonly passed: boolean;
  readonly xpReward: number;
}

const SIGNAL_LABEL_KEYS = [
  'minigame.lluvia.packets.signalTelemetry',
  'minigame.lluvia.packets.signalPulse',
  'minigame.lluvia.packets.signalArchive',
] as const;

const NOISE_LABEL_KEYS = [
  'minigame.lluvia.packets.noiseStatic',
  'minigame.lluvia.packets.noiseGlitch',
  'minigame.lluvia.packets.noiseEcho',
] as const;

export function createLluviaSession(seed = 1907, totalRounds = 10): LluviaDeDatosSession {
  const safeRounds = Math.max(4, Math.min(20, Math.floor(totalRounds)));
  let rng = Math.floor(seed) >>> 0 || 1907;
  const packets: DataPacket[] = [];

  for (let i = 0; i < safeRounds; i += 1) {
    const rKind = nextSeededRoll(rng);
    const rLane = nextSeededRoll(rKind.nextState);
    const rLabel = nextSeededRoll(rLane.nextState);
    rng = rLabel.nextState;

    const kind: DataPacketKind = rKind.value < 0.5 ? 'signal' : 'noise';
    const lane = (Math.floor(rLane.value * 3) % 3) as 0 | 1 | 2;
    const pool = kind === 'signal' ? SIGNAL_LABEL_KEYS : NOISE_LABEL_KEYS;
    const labelKey =
      pool[Math.floor(rLabel.value * pool.length) % pool.length] ?? pool[0];

    packets.push({
      index: i,
      kind,
      lane,
      labelKey,
    });
  }

  return {
    seed: Math.floor(seed) >>> 0 || 1907,
    totalRounds: safeRounds,
    passThreshold: Math.ceil(safeRounds * 0.6),
    currentIndex: 0,
    packets,
    score: 0,
    streak: 0,
    maxStreak: 0,
    correctCount: 0,
    mistakes: 0,
    lastOutcome: null,
    status: 'playing',
    passed: false,
    xpReward: 0,
  };
}

export function classifyCurrentPacket(
  session: LluviaDeDatosSession,
  decision: LluviaDecision
): LluviaDeDatosSession {
  if (session.status !== 'playing') {
    return session;
  }
  const packet = session.packets[session.currentIndex];
  if (!packet) {
    return session;
  }

  const isCorrect =
    (packet.kind === 'signal' && decision === 'accept') ||
    (packet.kind === 'noise' && decision === 'filter');

  const nextStreak = isCorrect ? session.streak + 1 : 0;
  const nextMaxStreak = Math.max(session.maxStreak, nextStreak);
  const nextScore = isCorrect
    ? session.score + 10 + Math.min(nextStreak, 5) * 2
    : session.score;
  const nextCorrect = isCorrect ? session.correctCount + 1 : session.correctCount;
  const nextMistakes = isCorrect ? session.mistakes : session.mistakes + 1;
  const nextIndex = session.currentIndex + 1;
  const completed = nextIndex >= session.totalRounds;
  const passed = completed && nextCorrect >= session.passThreshold;
  const xpReward = completed ? (passed ? 25 + nextMaxStreak * 2 : 10) : 0;

  return {
    ...session,
    currentIndex: nextIndex,
    score: nextScore,
    streak: nextStreak,
    maxStreak: nextMaxStreak,
    correctCount: nextCorrect,
    mistakes: nextMistakes,
    lastOutcome: isCorrect ? 'correct' : 'wrong',
    status: completed ? 'completed' : 'playing',
    passed,
    xpReward,
  };
}
