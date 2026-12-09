import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, CloudRain, RotateCcw, ShieldAlert, X } from 'lucide-react';
import {
  classifyCurrentPacket,
  createLluviaSession,
  type LluviaDeDatosSession,
  type LluviaDecision,
} from '../../core/lluviaDeDatos';

interface LluviaDeDatosOverlayProps {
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

export function LluviaDeDatosOverlay({
  seed = 1907,
  reducedMotion,
  onComplete,
  onClose,
  t,
}: LluviaDeDatosOverlayProps) {
  const [runSeed, setRunSeed] = useState(seed);
  const [session, setSession] = useState<LluviaDeDatosSession>(() =>
    createLluviaSession(seed, 10)
  );

  const handleDecision = useCallback(
    (decision: LluviaDecision) => {
      setSession((prev) => {
        if (prev.status !== 'playing') {
          return prev;
        }
        const next = classifyCurrentPacket(prev, decision);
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
      if (event.code === 'KeyA' || event.key === 'ArrowLeft') {
        event.preventDefault();
        handleDecision('accept');
      } else if (event.code === 'KeyD' || event.key === 'ArrowRight') {
        event.preventDefault();
        handleDecision('filter');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDecision, session.status]);

  const currentPacket = session.packets[session.currentIndex] ?? null;

  const handleRetry = () => {
    const nextSeed = runSeed + 17;
    setRunSeed(nextSeed);
    setSession(createLluviaSession(nextSeed, 10));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={t('minigame.lluvia.title')}
    >
      <div className="w-full max-w-2xl rounded-3xl border border-slate-200 bg-[#f6f8fb] p-6 text-slate-800 shadow-[0_28px_72px_rgba(15,23,42,0.42)]">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3.5">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-100 text-sky-700">
              <CloudRain className="h-6 w-6" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {t('minigame.lluvia.title')}
              </h2>
              <p className="text-xs text-slate-600">{t('minigame.lluvia.subtitle')}</p>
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
              {t('minigame.lluvia.roundProgress', {
                current: Math.min(session.currentIndex + 1, session.totalRounds),
                total: session.totalRounds,
              })}
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-sky-500 transition-all"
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
            <div className="text-lg font-bold text-sky-700">{session.streak}</div>
          </div>
        </div>

        {/* Active packet stage or summary */}
        {session.status === 'playing' && currentPacket ? (
          <div className="mt-5">
            <div className="grid grid-cols-3 gap-3 rounded-2xl border border-slate-200 bg-white p-5">
              {[0, 1, 2].map((laneIdx) => {
                const isHere = currentPacket.lane === laneIdx;
                const isSignal = currentPacket.kind === 'signal';
                return (
                  <div
                    key={laneIdx}
                    className={`flex min-h-[120px] flex-col items-center justify-center rounded-2xl border p-3 text-center ${
                      isHere
                        ? isSignal
                          ? 'border-sky-300 bg-sky-50 shadow-sm'
                          : 'border-violet-300 bg-violet-50 shadow-sm'
                        : 'border-dashed border-slate-200 bg-slate-50/70'
                    } ${!reducedMotion && isHere ? 'transition-transform duration-150 scale-[1.02]' : ''}`}
                  >
                    {isHere ? (
                      <>
                        {isSignal ? (
                          <CheckCircle2 className="h-7 w-7 text-sky-600" />
                        ) : (
                          <ShieldAlert className="h-7 w-7 text-violet-600" />
                        )}
                        <span
                          className={`mt-2 rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide ${
                            isSignal
                              ? 'bg-sky-200 text-sky-900'
                              : 'bg-violet-200 text-violet-900'
                          }`}
                        >
                          {isSignal
                            ? t('minigame.lluvia.signalTag')
                            : t('minigame.lluvia.noiseTag')}
                        </span>
                        <span className="mt-1.5 text-xs font-semibold text-slate-800">
                          {t(currentPacket.labelKey)}
                        </span>
                      </>
                    ) : (
                      <span className="text-xs text-slate-300">···</span>
                    )}
                  </div>
                );
              })}
            </div>

            {session.lastOutcome && (
              <p
                className={`mt-3 text-center text-xs font-semibold ${
                  session.lastOutcome === 'correct'
                    ? 'text-emerald-700'
                    : 'text-amber-700'
                }`}
              >
                {session.lastOutcome === 'correct'
                  ? t('minigame.lluvia.feedbackCorrect')
                  : t('minigame.lluvia.feedbackWrong')}
              </p>
            )}

            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleDecision('accept')}
                className="rounded-2xl bg-sky-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-sky-700"
              >
                {t('minigame.lluvia.acceptButton')}
              </button>
              <button
                type="button"
                onClick={() => handleDecision('filter')}
                className="rounded-2xl bg-violet-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-violet-700"
              >
                {t('minigame.lluvia.filterButton')}
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 text-center">
            <p className="text-sm font-semibold text-slate-900">
              {session.passed
                ? t('minigame.lluvia.completedPassed', { xp: session.xpReward })
                : t('minigame.lluvia.completedRetry', { xp: session.xpReward })}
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
