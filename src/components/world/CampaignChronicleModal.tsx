import { useState } from 'react';
import { BookOpen, CheckCircle2, Compass, Lock, Sparkles, Swords, X } from 'lucide-react';
import {
  CAMPAIGN_ACTS,
  CAMPAIGN_CHAPTERS,
  type CampaignActNumber,
  type CampaignEncounterId,
  type CampaignEndingId,
} from '../../core/campaignCatalog';
import {
  canCompleteCampaignChapter,
  evaluateCampaignState,
  isCampaignChapterCompleted,
} from '../../core/campaignEngine';
import type { StoryFlagMap } from '../../core/narrativeEngine';
import { getLocationDossier } from '../../core/territoryAtlas';
import type { WorldZoneId } from '../../core/worldManifest';

interface CampaignChronicleModalProps {
  readonly storyFlags: StoryFlagMap;
  readonly currentZoneId: WorldZoneId;
  readonly onTravelToZone: (zoneId: WorldZoneId) => void;
  readonly onCompleteChapter: (
    chapterId: string,
    endingChoice?: CampaignEndingId
  ) => void;
  readonly onStartEncounter: (encounterId: CampaignEncounterId) => void;
  readonly onClose: () => void;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

export function CampaignChronicleModal({
  storyFlags,
  currentZoneId,
  onTravelToZone,
  onCompleteChapter,
  onStartEncounter,
  onClose,
  t,
}: CampaignChronicleModalProps) {
  const snapshot = evaluateCampaignState(storyFlags);
  const [selectedAct, setSelectedAct] = useState<CampaignActNumber>(snapshot.activeAct);

  const actChapters = CAMPAIGN_CHAPTERS.filter((ch) => ch.act === selectedAct);
  const activeChapter = snapshot.currentChapter;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={t('e25.ui.title')}
    >
      <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-slate-200 bg-[#f6f8fb] p-6 text-slate-800 shadow-[0_24px_64px_rgba(15,23,42,0.34)]">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700 shadow-inner">
              <BookOpen className="h-6 w-6" />
            </span>
            <div>
              <h2 className="text-xl font-bold text-slate-900">{t('e25.ui.title')}</h2>
              <p className="text-xs text-slate-600">{t('e25.ui.subtitle')}</p>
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

        {/* Progress bar */}
        <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
            <span>
              {t('e25.ui.progressLabel', {
                completed: snapshot.completedCount,
                total: snapshot.totalChapters,
              })}
            </span>
            <span className="text-indigo-700">{snapshot.percentComplete}%</span>
          </div>
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-300"
              style={{ width: `${snapshot.percentComplete}%` }}
            />
          </div>
        </div>

        {/* Epilogue completed banner */}
        {snapshot.isCampaignComplete && (
          <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/90 p-5 text-slate-800 shadow-sm">
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
              <Sparkles className="h-4 w-4 text-emerald-700" />
              <span>{t('e25.epilogue.bannerTitle')}</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-700">
              {snapshot.chosenEnding === 'distributed_symphony'
                ? t('e25.epilogue.endingDistributed')
                : t('e25.epilogue.endingPact')}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-slate-700">
              {t('e25.epilogue.darioFate')}
            </p>
            <div className="mt-3 rounded-xl border border-emerald-200/80 bg-white/80 p-3 text-[11px] text-slate-600">
              <strong className="font-semibold text-slate-800">
                {t('e25.epilogue.openMysteriesTitle')}:{' '}
              </strong>
              {t('e25.epilogue.openMysteriesBody')}
            </div>
          </div>
        )}

        {/* Active Chapter Spotlight */}
        {activeChapter && (
          <div className="mt-4 rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full bg-indigo-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-indigo-800">
                {t('e25.ui.activeChapterBadge', { number: activeChapter.number })}
              </span>
              <span className="text-xs font-medium text-slate-500">
                {t(getLocationDossier(activeChapter.zoneId).nameKey)}
              </span>
            </div>
            <h3 className="mt-2 text-lg font-bold text-slate-900">
              {t(activeChapter.titleKey)}
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">
              {t(activeChapter.summaryKey)}
            </p>

            {/* Cast chips */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {activeChapter.cast.map((member) => (
                <span
                  key={member}
                  className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-700"
                >
                  {t(`e25.cast.${member}`)}
                </span>
              ))}
            </div>

            {/* Action buttons */}
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              {currentZoneId !== activeChapter.zoneId && (
                <button
                  type="button"
                  onClick={() => {
                    onTravelToZone(activeChapter.zoneId);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-100"
                >
                  <Compass className="h-4 w-4 text-emerald-700" />
                  {t('e25.ui.travelToZone')}
                </button>
              )}

              {activeChapter.kind === 'sync_encounter' && activeChapter.encounterId && (
                <button
                  type="button"
                  onClick={() => {
                    onStartEncounter(activeChapter.encounterId!);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                >
                  <Swords className="h-4 w-4" />
                  {t('e25.ui.startEncounter')}
                </button>
              )}

              {activeChapter.kind === 'choice' && (
                <div className="flex w-full flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={() =>
                      onCompleteChapter(activeChapter.id, 'distributed_symphony')
                    }
                    className="flex-1 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
                  >
                    {t('e25.endings.distributedButton')}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onCompleteChapter(activeChapter.id, 'equilibrium_pact')
                    }
                    className="flex-1 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                  >
                    {t('e25.endings.pactButton')}
                  </button>
                </div>
              )}

              {activeChapter.kind !== 'sync_encounter' &&
                activeChapter.kind !== 'choice' && (
                  <button
                    type="button"
                    onClick={() => onCompleteChapter(activeChapter.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {activeChapter.kind === 'epilogue'
                      ? t('e25.ui.completeEpilogue')
                      : t('e25.ui.completeChapter')}
                  </button>
                )}
            </div>
          </div>
        )}

        {/* 5 Act Tabs */}
        <div className="mt-5 flex flex-wrap gap-2">
          {CAMPAIGN_ACTS.map((actDef) => {
            const isSelected = actDef.act === selectedAct;
            const actDoneCount = CAMPAIGN_CHAPTERS.filter(
              (ch) =>
                ch.act === actDef.act && isCampaignChapterCompleted(ch.id, storyFlags)
            ).length;
            const actTotal = actDef.endChapter - actDef.startChapter + 1;
            return (
              <button
                key={actDef.act}
                type="button"
                onClick={() => setSelectedAct(actDef.act)}
                className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                  isSelected
                    ? 'border-indigo-500 bg-indigo-600 text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div>{t(actDef.titleKey)}</div>
                <div
                  className={`text-[10px] ${isSelected ? 'text-indigo-100' : 'text-slate-500'}`}
                >
                  {actDoneCount}/{actTotal}
                </div>
              </button>
            );
          })}
        </div>

        {/* Chapter List for Selected Act */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {actChapters.map((ch) => {
            const done = isCampaignChapterCompleted(ch.id, storyFlags);
            const playable = canCompleteCampaignChapter(ch.id, storyFlags);
            const loc = getLocationDossier(ch.zoneId);
            return (
              <div
                key={ch.id}
                className={`rounded-2xl border p-3.5 transition ${
                  done
                    ? 'border-emerald-200 bg-emerald-50/50'
                    : playable
                      ? 'border-indigo-300 bg-white shadow-sm'
                      : 'border-slate-200 bg-slate-50/70 opacity-75'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-500">
                    #{String(ch.number).padStart(2, '0')} · {t(loc.nameKey)}
                  </span>
                  {done ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : playable ? (
                    <Sparkles className="h-4 w-4 text-indigo-600" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 text-slate-400" />
                  )}
                </div>
                <h4 className="mt-1 text-sm font-bold text-slate-900">
                  {t(ch.titleKey)}
                </h4>
                <p className="mt-0.5 text-xs text-slate-600">{t(ch.summaryKey)}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
