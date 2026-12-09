import { useState } from 'react';
import { Cloud, RotateCcw, Shield, Sparkles, Zap } from 'lucide-react';
import {
  applyRecoverableDefeat,
  beginPlayerTurn,
  createCombatSession,
  executeTurnAction,
  FIRST_ECO_ENCOUNTER,
  validateFunctionSelection,
  type CombatSessionState,
} from '../../core/combatEngine';
import type { CompanionProgressState } from '../../core/companionState';

interface CombatEncounterOverlayProps {
  readonly companion: CompanionProgressState;
  readonly seed?: number;
  readonly onVictory: (updatedCompanion: CompanionProgressState) => void;
  readonly onRecoverableDefeat: (
    recoveredCompanion: CompanionProgressState,
    safePointId: string
  ) => void;
  readonly onRetreat: (currentCompanion: CompanionProgressState) => void;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

export function CombatEncounterOverlay({
  companion,
  seed = 1901,
  onVictory,
  onRecoverableDefeat,
  onRetreat,
  t,
}: CombatEncounterOverlayProps) {
  const [session, setSession] = useState<CombatSessionState>(() =>
    beginPlayerTurn(createCombatSession(companion, FIRST_ECO_ENCOUNTER, seed))
  );

  const nimboPct = Math.round(
    (session.companion.currentIntegrity / Math.max(1, session.companion.maxIntegrity)) *
      100
  );
  const ecoPct = Math.round(
    (session.ecoIntegrity / Math.max(1, session.ecoMaxIntegrity)) * 100
  );
  const recentLog = session.log.slice(-4);

  const handleSelectFunction = (functionId: string) => {
    setSession((prev) => executeTurnAction(prev, functionId));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={t('combat.title')}
    >
      <div className="w-full max-w-3xl rounded-3xl border border-slate-200 bg-[#f6f8fb] p-6 text-slate-800 shadow-[0_28px_72px_rgba(15,23,42,0.42)]">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3.5">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {t('combat.title')} · {t(session.encounter.nameKey)}
            </h2>
            <p className="text-xs text-slate-500">{t(session.encounter.subtitleKey)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="rounded-full bg-slate-200 px-3 py-1 text-slate-700">
              {t('combat.turnLabel', { turn: session.turnNumber })}
            </span>
            <span className="rounded-full bg-indigo-100 px-3 py-1 text-indigo-800">
              {t(`combat.phases.${session.phase}`)}
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-500">
              {t('combat.seedLabel', { seed: session.initialSeed })}
            </span>
          </div>
        </div>

        {/* Combatants */}
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {/* Nimbo Card */}
          <div className="rounded-2xl border border-sky-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
                  <Cloud className="h-5 w-5" />
                </span>
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    {t('companion.nimbo.name')}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {t('companion.levelLabel', { level: session.companion.level })} ·{' '}
                    {t('companion.formLabel', { form: session.companion.form })}
                  </div>
                </div>
              </div>
              {session.activeShieldRatio > 0 && (
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                  {t('combat.shieldActive', {
                    pct: Math.round(session.activeShieldRatio * 100),
                  })}
                </span>
              )}
            </div>

            <div className="mt-3">
              <div className="flex justify-between text-xs font-semibold text-slate-600">
                <span>{t('companion.integrityLabel')}</span>
                <span>
                  {session.companion.currentIntegrity} / {session.companion.maxIntegrity}
                </span>
              </div>
              <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${nimboPct}%` }}
                />
              </div>
            </div>

            <div className="mt-3">
              <div className="flex justify-between text-xs font-semibold text-slate-600">
                <span>{t('companion.tokensLabel')}</span>
                <span className="text-sky-700">
                  {session.companion.currentTokens} / {session.companion.maxTokens}
                </span>
              </div>
              <div className="mt-1.5 flex gap-1">
                {Array.from({ length: session.companion.maxTokens }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-2.5 flex-1 rounded-full ${
                      idx < session.companion.currentTokens
                        ? 'bg-sky-500'
                        : 'bg-slate-200'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Eco Card */}
          <div className="rounded-2xl border border-violet-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-bold text-violet-950">
                  {t(session.encounter.nameKey)}
                </div>
                <div className="text-[11px] text-violet-700">
                  {t(session.encounter.subtitleKey)}
                </div>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
                <Zap className="h-5 w-5" />
              </span>
            </div>

            <div className="mt-4">
              <div className="flex justify-between text-xs font-semibold text-slate-600">
                <span>{t('companion.integrityLabel')}</span>
                <span>
                  {session.ecoIntegrity} / {session.ecoMaxIntegrity}
                </span>
              </div>
              <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-violet-600 transition-all"
                  style={{ width: `${ecoPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Turn log */}
        <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-3.5">
          <ul className="space-y-1.5 text-xs text-slate-700">
            {recentLog.map((entry, idx) => (
              <li key={`${entry.turn}-${idx}`} className="flex items-start gap-2">
                <span className="mt-0.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-sky-500" />
                <span>{t(entry.messageKey, entry.params)}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Phase-driven action area */}
        {session.phase === 'exito' ? (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
            <p className="text-sm font-semibold text-emerald-900">
              {t('combat.victoryNotice', { xp: session.xpAwarded })}
            </p>
            <button
              type="button"
              onClick={() => onVictory(session.companion)}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
            >
              {t('combat.continueExploration')}
            </button>
          </div>
        ) : session.phase === 'fallo' ? (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <p className="max-w-xl text-sm font-medium text-amber-950">
              {t('combat.defeatNotice')}
            </p>
            <button
              type="button"
              onClick={() => {
                const recovery = applyRecoverableDefeat(session);
                onRecoverableDefeat(recovery.recoveredCompanion, recovery.safePointId);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-amber-700"
            >
              <RotateCcw className="h-4 w-4" />
              {t('combat.recoverAtSafePoint')}
            </button>
          </div>
        ) : (
          <div className="mt-5">
            <div className="grid gap-2.5 sm:grid-cols-3">
              {session.functions.map((fn) => {
                const validation = validateFunctionSelection(session, fn.id);
                const cooldownLeft = session.cooldowns[fn.id] ?? 0;
                const statusLabel =
                  cooldownLeft > 0
                    ? t('combat.onCooldown', { turns: cooldownLeft })
                    : !validation.valid && validation.errorCode === 'INSUFFICIENT_TOKENS'
                      ? t('combat.notEnoughTokens')
                      : t('combat.ready');

                return (
                  <button
                    key={fn.id}
                    type="button"
                    disabled={!validation.valid}
                    onClick={() => handleSelectFunction(fn.id)}
                    className={`rounded-2xl border p-3.5 text-left transition ${
                      validation.valid
                        ? 'border-sky-200 bg-white shadow-sm hover:border-sky-400 hover:bg-sky-50/50'
                        : 'cursor-not-allowed border-slate-200 bg-slate-100 opacity-65'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                        {fn.kind === 'defense_heal' ? (
                          <Shield className="h-4 w-4 text-emerald-600" />
                        ) : fn.kind === 'attack_pierce' ? (
                          <Zap className="h-4 w-4 text-amber-600" />
                        ) : (
                          <Sparkles className="h-4 w-4 text-sky-600" />
                        )}
                        {t(fn.nameKey)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-snug text-slate-600">
                      {t(fn.descriptionKey)}
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1 text-[11px] font-semibold">
                      <span className="rounded bg-sky-50 px-2 py-0.5 text-sky-700">
                        {fn.tokenCost > 0
                          ? t('companion.costTokens', { cost: fn.tokenCost })
                          : t('companion.freeCost')}
                      </span>
                      <span
                        className={
                          validation.valid ? 'text-emerald-700' : 'text-amber-700'
                        }
                      >
                        {statusLabel}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => onRetreat(session.companion)}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
              >
                {t('combat.retreatSafe')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
