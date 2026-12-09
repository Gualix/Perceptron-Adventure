import { useCallback, useEffect, useState } from 'react';
import { Cpu, RotateCcw, X } from 'lucide-react';
import {
  createPrimaryMinigameSession,
  submitPrimaryMinigameChoice,
  type E23MinigameId,
  type PrimaryMinigameSession,
} from '../../core/primaryMinigames';

interface PrimaryMinigameOverlayProps {
  readonly minigameId: E23MinigameId;
  readonly seed?: number;
  readonly reducedMotion: boolean;
  readonly onComplete: (result: {
    readonly score: number;
    readonly passed: boolean;
    readonly xpReward: number;
  }) => void;
  readonly onClose: () => void;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

export function PrimaryMinigameOverlay({
  minigameId,
  seed = 2301,
  reducedMotion,
  onComplete,
  onClose,
  t,
}: PrimaryMinigameOverlayProps) {
  const [runSeed, setRunSeed] = useState(seed);
  const [session, setSession] = useState<PrimaryMinigameSession>(() =>
    createPrimaryMinigameSession(minigameId, seed, 6)
  );

  const handleChoice = useCallback(
    (optionIndex: 0 | 1 | 2) => {
      setSession((prev) => {
        if (prev.status !== 'playing') {
          return prev;
        }
        const next = submitPrimaryMinigameChoice(prev, optionIndex);
        if (next.status === 'completed') {
          onComplete({
            score: next.score,
            passed: next.passed,
            xpReward: next.xpReward,
          });
        }
        return next;
      });
    },
    [onComplete]
  );

  useEffect(() => {
    if (session.status !== 'playing') {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.key === '1') {
        event.preventDefault();
        handleChoice(0);
      } else if (event.key === '2') {
        event.preventDefault();
        handleChoice(1);
      } else if (event.key === '3') {
        event.preventDefault();
        handleChoice(2);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleChoice, session.status]);

  const currentRound = session.rounds[session.currentIndex] ?? null;

  const handleRetry = () => {
    const nextSeed = runSeed + 29;
    setRunSeed(nextSeed);
    setSession(createPrimaryMinigameSession(minigameId, nextSeed, 6));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={t(`e23.minigames.${minigameId}.title`)}
    >
      <div className="w-full max-w-xl rounded-3xl border border-slate-200 bg-[#f6f8fb] p-6 text-slate-800 shadow-[0_28px_72px_rgba(15,23,42,0.42)]">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3.5">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700">
              <Cpu className="h-6 w-6" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {t(`e23.minigames.${minigameId}.title`)}
              </h2>
              <p className="text-xs text-slate-600">
                {t(`e23.minigames.${minigameId}.subtitle`)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-100"
            aria-label={t('companion.close')}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scoreboard */}
        <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-2xl border border-slate-200 bg-white p-2.5">
            <div className="text-[11px] font-semibold text-slate-500">
              {t('e22.minigame.patron.roundProgress', {
                current: Math.min(session.currentIndex + 1, session.totalRounds),
                total: session.totalRounds,
              })}
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-indigo-500 transition-all"
                style={{
                  width: `${Math.round((session.currentIndex / session.totalRounds) * 100)}%`,
                }}
              />
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-2.5">
            <div className="text-[11px] font-semibold text-slate-500">
              {t('minigame.lluvia.scoreLabel')}
            </div>
            <div className="text-lg font-bold text-slate-900">{session.score}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-2.5">
            <div className="text-[11px] font-semibold text-slate-500">
              {t('minigame.lluvia.streakLabel')}
            </div>
            <div className="text-lg font-bold text-indigo-700">{session.streak}</div>
          </div>
        </div>

        {session.status === 'playing' && currentRound ? (
          <div className="mt-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-inner">
              <div className="font-mono text-xl font-bold tracking-tight text-slate-900">
                {currentRound.promptDisplay}
              </div>
            </div>

            {session.lastOutcome ? (
              <p
                className={`mt-3 text-center text-xs font-semibold ${
                  session.lastOutcome === 'correct'
                    ? 'text-emerald-700'
                    : 'text-amber-700'
                }`}
              >
                {session.lastOutcome === 'correct'
                  ? t('e22.minigame.patron.feedbackCorrect')
                  : t('e22.minigame.patron.feedbackWrong')}
              </p>
            ) : null}

            <div className="mt-4 grid grid-cols-3 gap-2.5">
              {currentRound.options.map((opt, idx) => (
                <button
                  key={`${opt}-${idx}`}
                  type="button"
                  onClick={() => handleChoice(idx as 0 | 1 | 2)}
                  className={`rounded-2xl border border-slate-200 bg-white px-3 py-3.5 text-sm font-bold text-slate-800 shadow-sm hover:border-indigo-400 hover:bg-indigo-50/70 ${
                    reducedMotion ? '' : 'transition active:scale-95'
                  }`}
                >
                  {idx + 1}. {opt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 text-center">
            <p className="text-sm font-semibold text-slate-900">
              {session.passed
                ? t('e22.minigame.patron.completedPassed', { xp: session.xpReward })
                : t('e22.minigame.patron.completedRetry', { xp: session.xpReward })}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                <RotateCcw className="h-4 w-4" />
                {t('minigame.lluvia.retryButton')}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                {t('minigame.lluvia.finishButton')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
