import { Cloud, Play, Shield, Sparkles, X, Zap } from 'lucide-react';
import {
  getCompanionSpecies,
  getEquippedFunctionsForCompanion,
} from '../../core/companionCatalog';
import {
  xpRequiredForNextLevel,
  type CompanionProgressState,
} from '../../core/companionState';

interface CompanionSheetModalProps {
  readonly companion: CompanionProgressState;
  readonly isFollowing: boolean;
  readonly onOpenLluvia: () => void;
  readonly onClose: () => void;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

export function CompanionSheetModal({
  companion,
  isFollowing,
  onOpenLluvia,
  onClose,
  t,
}: CompanionSheetModalProps) {
  const species = getCompanionSpecies(companion.id);
  const functions = getEquippedFunctionsForCompanion(companion.id, companion.form);
  const nextLevelXp = xpRequiredForNextLevel(companion.level);
  const integrityPct = Math.round(
    (companion.currentIntegrity / Math.max(1, companion.maxIntegrity)) * 100
  );
  const xpPct = Math.min(
    100,
    Math.round((companion.xp / Math.max(1, nextLevelXp)) * 100)
  );

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={t('companion.sheetTitle')}
    >
      <div className="w-full max-w-2xl rounded-3xl border border-slate-200/90 bg-[#f6f8fb] p-6 text-slate-800 shadow-[0_24px_60px_rgba(15,23,42,0.28)]">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-100 text-sky-700 shadow-inner">
              <Cloud className="h-8 w-8" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-slate-900">{t(species.nameKey)}</h2>
                <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-800">
                  {t('companion.formLabel', { form: companion.form })}
                </span>
                <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                  {t('companion.levelLabel', { level: companion.level })}
                </span>
              </div>
              <p className="mt-0.5 text-sm text-slate-600">{t(species.titleKey)}</p>
              <p className="mt-1 text-xs font-medium text-emerald-700">
                {isFollowing
                  ? t('companion.followingStatus')
                  : t('companion.waitingStatus')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-100"
            aria-label={t('companion.close')}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-600">
          {t(species.descriptionKey)}
        </p>

        {/* Core stats grid */}
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>{t('companion.integrityLabel')}</span>
              <span className="text-slate-800">
                {companion.currentIntegrity} / {companion.maxIntegrity}
              </span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${integrityPct}%` }}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>{t('companion.tokensLabel')}</span>
              <span className="text-sky-700">
                {companion.currentTokens} / {companion.maxTokens}
              </span>
            </div>
            <div className="mt-2 flex gap-1">
              {Array.from({ length: companion.maxTokens }).map((_, idx) => (
                <span
                  key={idx}
                  className={`h-2.5 flex-1 rounded-full ${
                    idx < companion.currentTokens ? 'bg-sky-500' : 'bg-slate-200'
                  }`}
                />
              ))}
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500">
              {t('companion.tokensHint')}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>{t('companion.domainLabel')}</span>
              <span className="text-indigo-700">{t(species.domainKey)}</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-600">
              <span>
                {t('companion.xpLabel', { xp: companion.xp, next: nextLevelXp })}
              </span>
              <span>{xpPct}%</span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-indigo-500 transition-all"
                style={{ width: `${xpPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Equipped functions */}
        <div className="mt-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {t('companion.equippedFunctions')}
          </h3>
          <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
            {functions.map((fn) => (
              <div
                key={fn.id}
                className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm"
              >
                <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                  {fn.kind === 'defense_heal' ? (
                    <Shield className="h-4 w-4 text-emerald-600" />
                  ) : fn.kind === 'attack_pierce' ? (
                    <Zap className="h-4 w-4 text-amber-600" />
                  ) : (
                    <Sparkles className="h-4 w-4 text-sky-600" />
                  )}
                  <span>{t(fn.nameKey)}</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {t(fn.descriptionKey)}
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                  <span className="rounded-md bg-sky-50 px-2 py-0.5 text-sky-700">
                    {fn.tokenCost > 0
                      ? t('companion.costTokens', { cost: fn.tokenCost })
                      : t('companion.freeCost')}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-600">
                    {fn.cooldownTurns > 0
                      ? t('companion.cooldownTurns', { turns: fn.cooldownTurns })
                      : t('companion.noCooldown')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer actions */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
          <span className="text-xs font-medium text-slate-600">
            {t('companion.bestScore', { score: companion.bestLluviaScore })}
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenLluvia}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700"
            >
              <Play className="h-4 w-4" />
              {t('companion.openMinigame')}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              {t('companion.close')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
