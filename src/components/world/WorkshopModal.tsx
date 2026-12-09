import { useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  HeartPulse,
  Lock,
  Play,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { getCompanionSpecies } from '../../core/companionCatalog';
import type { PrimaryAgentSlug } from '../../core/saveMigrations';
import { getCompanionFromRoster, type TeamRosterState } from '../../core/teamEngine';
import {
  BASE_TRAINING_XP_REWARD,
  computeTrainingProgressPct,
  hasEquippedModule,
  isModuleUnlocked,
  WORKSHOP_MODULES,
  type WorkshopModuleId,
  type WorkshopState,
} from '../../core/workshopEngine';

interface WorkshopModalProps {
  readonly workshop: WorkshopState;
  readonly roster: TeamRosterState;
  readonly nimboJoined: boolean;
  readonly onAssignTraining: (agentId: PrimaryAgentSlug) => void;
  readonly onClaimTraining: () => void;
  readonly onWithdrawTraining: () => void;
  readonly onRunRecovery: (agentId: PrimaryAgentSlug) => void;
  readonly onToggleModule: (moduleId: WorkshopModuleId) => void;
  readonly onOpenLluvia: () => void;
  readonly onClose: () => void;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

export function WorkshopModal({
  workshop,
  roster,
  nimboJoined,
  onAssignTraining,
  onClaimTraining,
  onWithdrawTraining,
  onRunRecovery,
  onToggleModule,
  onOpenLluvia,
  onClose,
  t,
}: WorkshopModalProps) {
  const [selectedAgentId, setSelectedAgentId] = useState<PrimaryAgentSlug>(
    workshop.trainingSlot?.agentId ?? roster.recruitedIds[0] ?? 'nimbo'
  );
  const [recoveredFeedback, setRecoveredFeedback] = useState(false);

  const effectiveAgentId = roster.recruitedIds.includes(selectedAgentId)
    ? selectedAgentId
    : (roster.recruitedIds[0] ?? 'nimbo');
  const selectedComp = getCompanionFromRoster(roster, effectiveAgentId);
  const selectedSpecies = getCompanionSpecies(effectiveAgentId);

  const slot = workshop.trainingSlot;
  const slotSpecies = slot ? getCompanionSpecies(slot.agentId) : null;
  const progressPct = computeTrainingProgressPct(slot);
  const previewXp =
    BASE_TRAINING_XP_REWARD + (hasEquippedModule(workshop, 'mod_signal_amp') ? 10 : 0);
  const integrityPct = Math.round(
    (selectedComp.currentIntegrity / Math.max(1, selectedComp.maxIntegrity)) * 100
  );
  const canAssignSelected = effectiveAgentId === 'pixel' || nimboJoined;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={t('workshop.title')}
    >
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-slate-200 bg-[#f6f8fb] p-6 text-slate-800 shadow-[0_24px_64px_rgba(15,23,42,0.34)]">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-800 shadow-inner">
              <Wrench className="h-6 w-6" />
            </span>
            <div>
              <h2 className="text-xl font-bold text-slate-900">{t('workshop.title')}</h2>
              <p className="text-xs text-slate-600">{t('workshop.subtitle')}</p>
              <div className="mt-1.5 flex flex-wrap gap-2 text-[11px] font-semibold text-slate-600">
                <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5">
                  {t('workshop.completedSessions', {
                    count: workshop.completedSessions,
                  })}
                </span>
                <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5">
                  {t('workshop.recoveryCount', { count: workshop.recoveryCount })}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-100"
            aria-label={t('workshop.close')}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Agent selector when multiple Primaries are recruited */}
        {roster.recruitedIds.length > 1 ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-600">
              {t('e22.team.selectAgentLabel')}:
            </span>
            {roster.recruitedIds.map((agentId) => {
              const sp = getCompanionSpecies(agentId);
              const isSelected = agentId === effectiveAgentId;
              return (
                <button
                  key={agentId}
                  type="button"
                  onClick={() => {
                    setSelectedAgentId(agentId);
                    setRecoveredFeedback(false);
                  }}
                  className={`rounded-xl border px-3 py-1 text-xs font-bold transition ${
                    isSelected
                      ? 'border-amber-400 bg-amber-100 text-amber-950'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-amber-300'
                  }`}
                >
                  {t(sp.nameKey)}
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Active training banner */}
        {slot ? (
          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-900">
            {t('workshop.trainingBanner')}
          </div>
        ) : null}

        {/* Two stations grid */}
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {/* Station 1: Training */}
          <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Sparkles className="h-4 w-4 text-sky-600" />
                  {t('workshop.trainingStation.title')}
                </h3>
                {slot ? (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      slot.completed
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {slot.completed
                      ? t('workshop.trainingStation.readyBadge')
                      : t('workshop.trainingStation.activeBadge')}
                  </span>
                ) : null}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                {t('workshop.trainingStation.subtitle')}
              </p>

              {slot && slotSpecies ? (
                <div className="mt-3.5 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                    <span>{t(slotSpecies.nameKey)}</span>
                    <span>{progressPct}%</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full transition-all ${
                        slot.completed ? 'bg-emerald-500' : 'bg-sky-500'
                      }`}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap justify-between gap-1 text-[11px] text-slate-600">
                    <span>
                      {t('workshop.trainingStation.progressActivities', {
                        done: slot.progressPoints,
                        total: slot.requiredPoints,
                      })}
                    </span>
                    <span>
                      {t('workshop.trainingStation.progressPlayTime', {
                        done: Math.floor(slot.activePlaySeconds),
                        total: slot.requiredPlaySeconds,
                      })}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                  {canAssignSelected
                    ? t('workshop.trainingStation.idleHint')
                    : t('workshop.trainingStation.needNimboHint')}
                </p>
              )}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {!slot ? (
                <button
                  type="button"
                  disabled={!canAssignSelected}
                  onClick={() => onAssignTraining(effectiveAgentId)}
                  className={`w-full rounded-xl px-4 py-2 text-xs font-bold transition ${
                    canAssignSelected
                      ? 'bg-sky-600 text-white shadow-sm hover:bg-sky-700'
                      : 'cursor-not-allowed bg-slate-200 text-slate-500'
                  }`}
                >
                  {t(selectedSpecies.nameKey)} ·{' '}
                  {t('workshop.trainingStation.assignButton', { xp: previewXp })}
                </button>
              ) : slot.completed ? (
                <button
                  type="button"
                  onClick={onClaimTraining}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {t('workshop.trainingStation.claimButton', { xp: slot.xpReward })}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onOpenLluvia}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-sky-700"
                  >
                    <Play className="h-3.5 w-3.5" />
                    {t('workshop.trainingStation.playLluviaCta')}
                  </button>
                  <button
                    type="button"
                    onClick={onWithdrawTraining}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                  >
                    {t('workshop.trainingStation.withdrawButton')}
                  </button>
                </>
              )}
            </div>
          </section>

          {/* Station 2: Recovery */}
          <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <HeartPulse className="h-4 w-4 text-emerald-600" />
                {t('workshop.recoveryStation.title')} ({t(selectedSpecies.nameKey)})
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                {t('workshop.recoveryStation.subtitle')}
              </p>

              <div className="mt-3.5 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-700">
                    <span>{t('companion.integrityLabel')}</span>
                    <span>
                      {selectedComp.currentIntegrity} / {selectedComp.maxIntegrity}
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{ width: `${integrityPct}%` }}
                    />
                  </div>
                </div>
                <div className="flex justify-between text-xs font-semibold text-slate-700">
                  <span>{t('companion.tokensLabel')}</span>
                  <span className="text-sky-700">
                    {selectedComp.currentTokens} / {selectedComp.maxTokens}
                  </span>
                </div>
              </div>

              {recoveredFeedback ? (
                <p className="mt-2.5 text-xs font-semibold text-emerald-700">
                  {t('workshop.recoveryStation.recoveredNotice')}
                </p>
              ) : null}
            </div>

            <div className="mt-4">
              <button
                type="button"
                onClick={() => {
                  onRunRecovery(effectiveAgentId);
                  setRecoveredFeedback(true);
                }}
                className="w-full rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
              >
                {t('workshop.recoveryStation.recoverButton')}
              </button>
            </div>
          </section>
        </div>

        {/* Modules section */}
        <section className="mt-5">
          <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Cpu className="h-4 w-4 text-indigo-600" />
            {t('workshop.modulesSection.title')}
          </h3>
          <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
            {WORKSHOP_MODULES.map((mod) => {
              const unlocked = isModuleUnlocked(workshop, mod.id);
              const equipped = hasEquippedModule(workshop, mod.id);
              return (
                <button
                  key={mod.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onToggleModule(mod.id)}
                  className={`flex flex-col justify-between rounded-2xl border p-3.5 text-left transition ${
                    !unlocked
                      ? 'cursor-not-allowed border-slate-200 bg-slate-100 opacity-65'
                      : equipped
                        ? 'border-indigo-300 bg-indigo-50/70 shadow-sm'
                        : 'border-slate-200 bg-white hover:border-indigo-300'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        {t(mod.nameKey)}
                      </span>
                      {!unlocked ? <Lock className="h-3.5 w-3.5 text-slate-400" /> : null}
                    </div>
                    <p className="mt-1 text-xs leading-snug text-slate-600">
                      {t(mod.descriptionKey)}
                    </p>
                  </div>
                  <span
                    className={`mt-3 inline-block self-start rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      !unlocked
                        ? 'bg-slate-200 text-slate-600'
                        : equipped
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {!unlocked
                      ? t('workshop.modulesSection.locked', {
                          sessions: mod.requiredCompletedSessions,
                        })
                      : equipped
                        ? t('workshop.modulesSection.equipped')
                        : t('workshop.modulesSection.available')}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
