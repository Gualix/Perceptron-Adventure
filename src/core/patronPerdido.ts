/**
 * Pure Deterministic Minigame Engine: "Patrón perdido" (Pixel — Perception — Stage E22).
 *
 * Each round displays a 3x3 geometric perception grid with one missing cell (`null`)
 * and 3 candidate glyph options (`0 | 1 | 2`). Fully seeded, zero DOM/React/Three.js imports.
 */

import { nextSeededRoll } from './combatEngine';

export type PatternGlyph = 'triangle' | 'square' | 'diamond';

export interface PatronRound {
  readonly index: number;
  readonly grid: readonly (PatternGlyph | null)[];
  readonly missingIndex: number;
  readonly options: readonly [PatternGlyph, PatternGlyph, PatternGlyph];
  readonly correctOptionIndex: 0 | 1 | 2;
}

export interface PatronPerdidoSession {
  readonly seed: number;
  readonly totalRounds: number;
  readonly passThreshold: number;
  readonly currentIndex: number;
  readonly rounds: readonly PatronRound[];
  readonly score: number;
  readonly streak: number;
  readonly maxStreak: number;
  readonly correctCount: number;
  readonly mistakes: number;
  readonly lastOutcome: 'correct' | 'wrong' | null;
  readonly status: 'playing' | 'completed';
  readonly passed: boolean;
  readonly xpReward: number;
}

const GLYPHS: readonly PatternGlyph[] = ['triangle', 'square', 'diamond'] as const;

/**
 * Generates deterministic Latin-square-like 3x3 perception patterns so every round
 * has a clear, logical, deducible missing glyph.
 */
export function createPatronSession(seed = 2204, totalRounds = 6): PatronPerdidoSession {
  const safeRounds = Math.max(4, Math.min(12, Math.floor(totalRounds)));
  let rng = Math.floor(seed) >>> 0 || 2204;
  const rounds: PatronRound[] = [];

  for (let i = 0; i < safeRounds; i += 1) {
    const rShift = nextSeededRoll(rng);
    const rRowDir = nextSeededRoll(rShift.nextState);
    const rMissing = nextSeededRoll(rRowDir.nextState);
    const rOptShift = nextSeededRoll(rMissing.nextState);
    rng = rOptShift.nextState;

    const baseShift = Math.floor(rShift.value * 3) % 3;
    const step = rRowDir.value < 0.5 ? 1 : 2;
    const missingIndex = Math.floor(rMissing.value * 9) % 9;

    const fullGrid: PatternGlyph[] = [];
    for (let cell = 0; cell < 9; cell += 1) {
      const row = Math.floor(cell / 3);
      const col = cell % 3;
      const glyphIdx = (baseShift + row * step + col) % 3;
      fullGrid.push(GLYPHS[glyphIdx] ?? 'triangle');
    }

    const answer = fullGrid[missingIndex] ?? 'triangle';
    const grid: (PatternGlyph | null)[] = fullGrid.map((g, idx) =>
      idx === missingIndex ? null : g
    );

    const optShift = Math.floor(rOptShift.value * 3) % 3;
    const options: [PatternGlyph, PatternGlyph, PatternGlyph] = [
      GLYPHS[optShift % 3] ?? 'triangle',
      GLYPHS[(optShift + 1) % 3] ?? 'square',
      GLYPHS[(optShift + 2) % 3] ?? 'diamond',
    ];
    const correctOptionIndex = options.indexOf(answer) as 0 | 1 | 2;

    rounds.push({
      index: i,
      grid,
      missingIndex,
      options,
      correctOptionIndex,
    });
  }

  return {
    seed: Math.floor(seed) >>> 0 || 2204,
    totalRounds: safeRounds,
    passThreshold: Math.ceil(safeRounds * 0.65),
    currentIndex: 0,
    rounds,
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

export function submitPatronChoice(
  session: PatronPerdidoSession,
  optionIndex: 0 | 1 | 2
): PatronPerdidoSession {
  if (session.status !== 'playing') {
    return session;
  }
  const round = session.rounds[session.currentIndex];
  if (!round) {
    return session;
  }

  const isCorrect = optionIndex === round.correctOptionIndex;
  const nextStreak = isCorrect ? session.streak + 1 : 0;
  const nextMaxStreak = Math.max(session.maxStreak, nextStreak);
  const nextScore = isCorrect ? session.score + 15 + nextStreak * 3 : session.score;
  const nextCorrect = isCorrect ? session.correctCount + 1 : session.correctCount;
  const nextMistakes = isCorrect ? session.mistakes : session.mistakes + 1;
  const nextIndex = session.currentIndex + 1;
  const completed = nextIndex >= session.totalRounds;
  const passed = completed && nextCorrect >= session.passThreshold;
  const xpReward = completed ? (passed ? 30 + nextMaxStreak * 3 : 12) : 0;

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
