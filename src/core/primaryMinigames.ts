/**
 * Pure Deterministic Minigames Engine for the 5 remaining Primary Agents — Stage E23.
 *
 * Covers:
 * - Vector: `laboratorio_trayectorias` (calculate thrust/angle to hit target distance)
 * - Crono: `siguiente_instante` (predict next term in deterministic time series)
 * - Lumo: `equilibrio_recursos` (balance load across 3 thermal/compute nodes)
 * - Nodo: `red_logica` (resolve logic gate AND/OR/XOR output)
 * - Prisma: `descenso_error` (choose gradient step minimizing residual error toward 0)
 *
 * Fully seeded, zero React/Three.js/DOM imports.
 */

import { nextSeededRoll } from './combatEngine';

export type E23MinigameId =
  | 'laboratorio_trayectorias'
  | 'siguiente_instante'
  | 'equilibrio_recursos'
  | 'red_logica'
  | 'descenso_error';

export const E23_MINIGAME_IDS: readonly E23MinigameId[] = [
  'laboratorio_trayectorias',
  'siguiente_instante',
  'equilibrio_recursos',
  'red_logica',
  'descenso_error',
] as const;

export interface PrimaryMinigameRound {
  readonly index: number;
  readonly promptDisplay: string;
  readonly options: readonly [string, string, string];
  readonly correctOptionIndex: 0 | 1 | 2;
}

export interface PrimaryMinigameSession {
  readonly minigameId: E23MinigameId;
  readonly seed: number;
  readonly totalRounds: number;
  readonly passThreshold: number;
  readonly currentIndex: number;
  readonly rounds: readonly PrimaryMinigameRound[];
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

function buildShuffledOptions(
  correct: string,
  wrongA: string,
  wrongB: string,
  shiftRoll: number
): {
  readonly options: readonly [string, string, string];
  readonly correctOptionIndex: 0 | 1 | 2;
} {
  const pos = (Math.floor(shiftRoll * 3) % 3) as 0 | 1 | 2;
  if (pos === 0) return { options: [correct, wrongA, wrongB], correctOptionIndex: 0 };
  if (pos === 1) return { options: [wrongA, correct, wrongB], correctOptionIndex: 1 };
  return { options: [wrongA, wrongB, correct], correctOptionIndex: 2 };
}

export function createPrimaryMinigameSession(
  minigameId: E23MinigameId,
  seed = 2301,
  totalRounds = 6
): PrimaryMinigameSession {
  const safeRounds = Math.max(4, Math.min(12, Math.floor(totalRounds)));
  let rng = Math.floor(seed) >>> 0 || 2301;
  const rounds: PrimaryMinigameRound[] = [];

  for (let i = 0; i < safeRounds; i += 1) {
    const r1 = nextSeededRoll(rng);
    const r2 = nextSeededRoll(r1.nextState);
    const r3 = nextSeededRoll(r2.nextState);
    rng = r3.nextState;

    if (minigameId === 'laboratorio_trayectorias') {
      const target = 20 + Math.floor(r1.value * 5) * 10; // 20..60
      const base = 5 + Math.floor(r2.value * 3) * 5; // 5..15
      const needed = target - base;
      const { options, correctOptionIndex } = buildShuffledOptions(
        `+${needed} m/s`,
        `+${needed + 10} m/s`,
        `+${Math.max(5, needed - 10)} m/s`,
        r3.value
      );
      rounds.push({
        index: i,
        promptDisplay: `Δx = ${target} m · v₀ = ${base} m/s → ?`,
        options,
        correctOptionIndex,
      });
    } else if (minigameId === 'siguiente_instante') {
      const start = 2 + Math.floor(r1.value * 6);
      const step = 2 + Math.floor(r2.value * 5);
      const seq = [start, start + step, start + step * 2, start + step * 3];
      const answer = start + step * 4;
      const { options, correctOptionIndex } = buildShuffledOptions(
        String(answer),
        String(answer + step),
        String(answer - 1),
        r3.value
      );
      rounds.push({
        index: i,
        promptDisplay: `${seq.join(' → ')} → ?`,
        options,
        correctOptionIndex,
      });
    } else if (minigameId === 'equilibrio_recursos') {
      const targetSum = 100;
      const nodeA = 25 + Math.floor(r1.value * 4) * 5;
      const nodeB = 25 + Math.floor(r2.value * 4) * 5;
      const nodeC = targetSum - nodeA - nodeB;
      const { options, correctOptionIndex } = buildShuffledOptions(
        `${nodeC}%`,
        `${nodeC + 10}%`,
        `${Math.max(5, nodeC - 10)}%`,
        r3.value
      );
      rounds.push({
        index: i,
        promptDisplay: `A:${nodeA}% · B:${nodeB}% · C:? = 100%`,
        options,
        correctOptionIndex,
      });
    } else if (minigameId === 'red_logica') {
      const a = r1.value < 0.5 ? 0 : 1;
      const b = r2.value < 0.5 ? 0 : 1;
      const gateIdx = i % 3;
      const gate = gateIdx === 0 ? 'AND' : gateIdx === 1 ? 'OR' : 'XOR';
      const out = gate === 'AND' ? a & b : gate === 'OR' ? a | b : a ^ b;
      const { options, correctOptionIndex } = buildShuffledOptions(
        `OUT = ${out}`,
        `OUT = ${out === 1 ? 0 : 1}`,
        'OUT = ERR',
        r3.value
      );
      rounds.push({
        index: i,
        promptDisplay: `${a} ${gate} ${b} → ?`,
        options,
        correctOptionIndex,
      });
    } else {
      // descenso_error (Prisma)
      const currentError = 12 + Math.floor(r1.value * 8) * 2;
      const optimalStep = Math.round(currentError / 2);
      const { options, correctOptionIndex } = buildShuffledOptions(
        `-${optimalStep} (→ ${currentError - optimalStep})`,
        `+${optimalStep} (→ ${currentError + optimalStep})`,
        `-1 (→ ${currentError - 1})`,
        r3.value
      );
      rounds.push({
        index: i,
        promptDisplay: `Loss = ${currentError}.0 → min(Loss)`,
        options,
        correctOptionIndex,
      });
    }
  }

  return {
    minigameId,
    seed: Math.floor(seed) >>> 0 || 2301,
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

export function submitPrimaryMinigameChoice(
  session: PrimaryMinigameSession,
  optionIndex: 0 | 1 | 2
): PrimaryMinigameSession {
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
