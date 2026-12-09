import { useState } from 'react';
import {
  Award,
  Cloud,
  Eye,
  Lock,
  Play,
  Shield,
  Sparkles,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  COMPANION_FORM_META,
  EQUIPPED_FUNCTIONS_BY_FORM,
  getCompanionSpecies,
  type CertificationTier,
} from '../../core/companionCatalog';
import {
  getAvailableCertification,
  xpRequiredForNextLevel,
} from '../../core/companionState';
import type { E23MinigameId } from '../../core/primaryMinigames';
import type { PrimaryAgentSlug } from '../../core/saveMigrations';
import {
  evaluateTeamSynergies,
  getCompanionFromRoster,
  type TeamRosterState,
} from '../../core/teamEngine';
import { isAgentTraining, type WorkshopState } from '../../core/workshopEngine';

interface CompanionSheetModalProps {
  readonly roster: TeamRosterState;
  readonly workshop: WorkshopState;
  readonly nimboJoined: boolean;
  readonly pixelJoined: boolean;
  readonly onToggleActive: (agentId: PrimaryAgentSlug) => void;
  readonly onApproveCertification: (
    agentId: PrimaryAgentSlug,
    tier: CertificationTier
  ) => void;
  readonly onToggleFunction: (agentId: PrimaryAgentSlug, functionId: string) => void;
  readonly onOpenLluvia: () => void;
  readonly onOpenPatron: () => void;
  readonly onOpenPrimaryMinigame: (
    agentId: PrimaryAgentSlug,
    minigameId: E23MinigameId
  ) => void;
  readonly onClose: () => void;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

export function CompanionSheetModal({
  roster,
  workshop,
  nimboJoined,
  pixelJoined,
  onToggleActive,
  onApproveCertification,
  onToggleFunction,
  onOpenLluvia,
  onOpenPatron,
  onOpenPrimaryMinigame,
  onClose,
  t,
}: CompanionSheetModalProps) {
  const [selectedId, setSelectedId] = useState<PrimaryAgentSlug>(
    roster.recruitedIds[0] ?? 'nimbo'
  );
  const effectiveId = roster.recruitedIds.includes(selectedId)
    ? selectedId
    : (roster.recruitedIds[0] ?? 'nimbo');

  const companion = getCompanionFromRoster(roster, effectiveId);
  const species = getCompanionSpecies(companion.id);
  const formMeta = COMPANION_FORM_META[companion.form];
  const formName = t(formMeta.nameKey);
  const maxSlots = EQUIPPED_FUNCTIONS_BY_FORM[companion.form];
  const nextLevelXp = xpRequiredForNextLevel(companion.level);
  const integrityPct = Math.round(
    (companion.currentIntegrity / Math.max(1, companion.maxIntegrity)) * 100
  );
  const xpPct = Math.min(
    100,
    Math.round((companion.xp / Math.max(1, nextLevelXp)) * 100)
  );
  const availableCert = getAvailableCertification(companion);
  const targetFormMeta =
    availableCert === 1
      ? COMPANION_FORM_META[2]
      : availableCert === 2
        ? COMPANION_FORM_META[3]
        : null;

  const synergies = evaluateTeamSynergies(roster.activeTeamIds);
  const isTraining = isAgentTraining(workshop, companion.id);
  const isActiveInTeam = roster.activeTeamIds.includes(companion.id);
  const isFollowing =
    !isTraining &&
    isActiveInTeam &&
    (companion.id === 'nimbo' ? nimboJoined : pixelJoined);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={t('companion.sheetTitle')}
    >
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-slate-200/90 bg-[#f6f8fb] p-6 text-slate-800 shadow-[0_24px_60px_rgba(15,23,42,0.28)]">
        {/* Top Roster Switcher & Active Team Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-200 px-3 py-1 text-xs font-bold text-slate-700">
              <Users className="h-3.5 w-3.5" />
              {t('e22.team.rosterHeader', { active: roster.activeTeamIds.length })}
            </span>
            {roster.recruitedIds.map((agentId) => {
              const sp = getCompanionSpecies(agentId);
              const active = roster.activeTeamIds.includes(agentId);
              const training = isAgentTraining(workshop, agentId);
              const selected = agentId === companion.id;
              return (
                <button
                  key={agentId}
                  type="button"
                  onClick={() => setSelectedId(agentId)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                    selected
                      ? 'border-sky-400 bg-sky-100 text-sky-900 shadow-sm'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300'
                  }`}
                >
                  {agentId === 'pixel' ? (
                    <Eye className="h-3.5 w-3.5 text-teal-600" />
                  ) : (
                    <Cloud className="h-3.5 w-3.5 text-sky-600" />
                  )}
                  <span>{t(sp.nameKey)}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      training
                        ? 'bg-amber-100 text-amber-800'
                        : active
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {training
                      ? t('e22.team.trainingBadge')
                      : active
                        ? t('e22.team.activeBadge')
                        : t('e22.team.reserveBadge')}
                  </span>
                </button>
              );
            })}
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

        {/* Active Synergies Banner */}
        {synergies.length > 0 ? (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs text-teal-950">
            <Sparkles className="h-4 w-4 text-teal-700" />
            <span className="font-bold">{t('e22.team.synergyActiveLabel')}:</span>
            {synergies.map((syn) => (
              <span key={syn.id} className="font-medium">
                <strong>{t(syn.nameKey)}</strong> — {t(syn.descriptionKey)}
              </span>
            ))}
          </div>
        ) : null}

        {/* Selected Companion Header */}
        <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className={`flex h-14 w-14 items-center justify-center rounded-2xl shadow-inner ${
                companion.id === 'pixel'
                  ? 'bg-teal-100 text-teal-700'
                  : 'bg-sky-100 text-sky-700'
              }`}
            >
              {companion.id === 'pixel' ? (
                <Eye className="h-8 w-8" />
              ) : (
                <Cloud className="h-8 w-8" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-slate-900">{t(species.nameKey)}</h2>
                <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-800">
                  {t('companion.formLabel', { form: companion.form })} · {formName}
                </span>
                <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                  {t('progression.levelCapBadge', { level: companion.level })}
                </span>
              </div>
              <p className="mt-0.5 text-sm text-slate-600">{t(species.titleKey)}</p>
              <p className="mt-1 text-xs font-medium text-emerald-700">
                {isTraining
                  ? t('e22.team.trainingBadge')
                  : isFollowing
                    ? t('companion.followingStatus')
                    : t('companion.waitingStatus')}
              </p>
            </div>
          </div>

          {!isTraining ? (
            <button
              type="button"
              onClick={() => onToggleActive(companion.id)}
              className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                isActiveInTeam
                  ? 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                  : 'border-emerald-300 bg-emerald-600 text-white hover:bg-emerald-700'
              }`}
            >
              {isActiveInTeam
                ? t('e22.team.deactivateAction')
                : t('e22.team.activateAction')}
            </button>
          ) : null}
        </div>

        {/* Certification / Evolution Gate Banner (10->11 or 20->21) */}
        {availableCert && targetFormMeta ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4">
            <div className="max-w-xl">
              <div className="flex items-center gap-1.5 text-sm font-bold text-amber-950">
                <Award className="h-4 w-4 text-amber-700" />
                <span>
                  {t('progression.certificationReadyTitle', {
                    form: t(targetFormMeta.nameKey),
                  })}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-amber-900">
                {t('progression.certificationReadyBody', {
                  form: t(targetFormMeta.nameKey),
                  slots: targetFormMeta.equippedSlots,
                })}
              </p>
            </div>
            <button
              type="button"
              data-testid="approve-certification-btn"
              onClick={() => onApproveCertification(companion.id, availableCert)}
              className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-amber-700"
            >
              {t('progression.approveCertButton')}
            </button>
          </div>
        ) : null}

        <p className="mt-3 text-sm leading-relaxed text-slate-600">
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
            {companion.pendingXp > 0 ? (
              <p className="mt-1.5 text-[11px] font-semibold text-amber-700">
                {t('progression.pendingXpBadge', { xp: companion.pendingXp })}
              </p>
            ) : null}
          </div>
        </div>

        {/* Equipped & Unlockable Functions (3 / 4 / 5 by form) */}
        <div className="mt-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {t('progression.loadoutHeader', {
              equipped: companion.equippedFunctionIds.length,
              max: maxSlots,
              form: formName,
            })}
          </h3>
          <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
            {species.functions.map((fn) => {
              const unlocked =
                companion.level >= fn.unlockLevel && companion.form >= fn.requiredForm;
              const isEquipped = companion.equippedFunctionIds.includes(fn.id);
              const reqFormName = t(COMPANION_FORM_META[fn.requiredForm].nameKey);

              return (
                <button
                  key={fn.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onToggleFunction(companion.id, fn.id)}
                  className={`flex flex-col justify-between rounded-2xl border p-3.5 text-left transition ${
                    !unlocked
                      ? 'cursor-not-allowed border-slate-200 bg-slate-100 opacity-65'
                      : isEquipped
                        ? 'border-sky-300 bg-sky-50/70 shadow-sm'
                        : 'border-slate-200 bg-white hover:border-sky-300'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1.5 text-sm font-bold text-slate-900">
                      <span className="flex items-center gap-1.5">
                        {fn.kind === 'defense_heal' ? (
                          <Shield className="h-4 w-4 text-emerald-600" />
                        ) : fn.kind === 'attack_pierce' ? (
                          <Zap className="h-4 w-4 text-amber-600" />
                        ) : (
                          <Sparkles className="h-4 w-4 text-sky-600" />
                        )}
                        <span>{t(fn.nameKey)}</span>
                      </span>
                      {!unlocked ? <Lock className="h-3.5 w-3.5 text-slate-400" /> : null}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      {t(fn.descriptionKey)}
                    </p>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-semibold">
                    <span className="rounded-md bg-sky-50 px-2 py-0.5 text-sky-700">
                      {fn.tokenCost > 0
                        ? t('companion.costTokens', { cost: fn.tokenCost })
                        : t('companion.freeCost')}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 ${
                        !unlocked
                          ? 'bg-slate-200 text-slate-600'
                          : isEquipped
                            ? 'bg-sky-600 text-white'
                            : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {!unlocked
                        ? t('progression.lockedRequirement', {
                            level: fn.unlockLevel,
                            form: reqFormName,
                          })
                        : isEquipped
                          ? t('progression.equippedTag')
                          : t('progression.equipAction')}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer actions */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
          <span className="text-xs font-medium text-slate-600">
            {t('companion.bestScore', { score: companion.bestLluviaScore })}
          </span>
          <div className="flex items-center gap-2.5">
            {companion.id === 'nimbo' ? (
              <button
                type="button"
                onClick={onOpenLluvia}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700"
              >
                <Play className="h-4 w-4" />
                {t('companion.openMinigame')}
              </button>
            ) : companion.id === 'pixel' ? (
              <button
                type="button"
                onClick={onOpenPatron}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700"
              >
                <Play className="h-4 w-4" />
                {t('e22.minigame.patron.openButton')}
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  onOpenPrimaryMinigame(companion.id, species.minigameId as E23MinigameId)
                }
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
              >
                <Play className="h-4 w-4" />
                {t(species.minigameNameKey)}
              </button>
            )}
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
