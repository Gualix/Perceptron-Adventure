import { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Compass,
  MessageSquare,
  Pin,
  X,
} from 'lucide-react';
import type {
  ActiveDialogueSession,
  DialogueChoiceDef,
  DialogueNodeDef,
  EvaluatedQuest,
} from '../../core/narrativeEngine';
import { getZoneManifest } from '../../core/worldManifest';
import { NPCInstance } from '../diorama/NPCInstance';

type TranslateFn = (
  key: string,
  params?: Readonly<Record<string, string | number>>
) => string;

interface QuestHudTrackerProps {
  readonly trackedQuest: EvaluatedQuest | null;
  readonly activeCount?: number;
  readonly hidden: boolean;
  readonly onOpenJournal?: () => void;
  readonly t: TranslateFn;
}

export function QuestHudTracker({ trackedQuest, hidden, t }: QuestHudTrackerProps) {
  const [expanded, setExpanded] = useState(true);

  if (hidden) {
    return null;
  }

  const nextObjective =
    trackedQuest?.objectives.find((obj) => !obj.completed && obj.unlocked) ?? null;

  return (
    <aside
      aria-label={t('narrative.ui.trackerHeading')}
      data-testid="quest-hud-tracker"
      data-tracker-expanded={expanded ? 'true' : 'false'}
      className={`pointer-events-auto absolute top-[62px] left-3 sm:left-4 z-20 world-hud-surface transition-[width] duration-150 ${
        expanded ? 'w-[242px] sm:w-[264px]' : 'w-fit max-w-[242px] sm:max-w-[264px]'
      }`}
    >
      <button
        type="button"
        data-testid="toggle-objective-tracker-btn"
        aria-expanded={expanded}
        aria-label={
          expanded ? t('hud.collapseObjectiveAria') : t('hud.expandObjectiveAria')
        }
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left cursor-pointer rounded-[13px] hover:bg-white/[0.06] transition-colors"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <Compass
            className="h-3.5 w-3.5 shrink-0 text-[var(--world-hud-gold)]"
            aria-hidden="true"
          />
          <span
            data-testid="tracker-quest-title"
            className="truncate font-display text-xs font-bold tracking-wide text-[var(--world-hud-ink)]"
          >
            {trackedQuest
              ? t(trackedQuest.def.titleKey)
              : t('narrative.ui.trackerHeading')}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {trackedQuest ? (
            <span className="text-[11px] font-semibold text-[var(--world-hud-gold)] tabular-nums">
              {trackedQuest.completedCount}/{trackedQuest.totalCount}
            </span>
          ) : null}
          {expanded ? (
            <ChevronUp
              className="h-3.5 w-3.5 text-[var(--world-hud-ink-muted)]"
              aria-hidden="true"
            />
          ) : (
            <ChevronDown
              className="h-3.5 w-3.5 text-[var(--world-hud-ink-muted)]"
              aria-hidden="true"
            />
          )}
        </div>
      </button>

      {expanded ? (
        <div className="px-3 pb-2.5 pt-1.5 border-t world-hud-divider space-y-1">
          {trackedQuest && nextObjective ? (
            <>
              <p
                data-testid="tracker-objective-label"
                className="text-xs font-semibold text-[var(--world-hud-ink)] leading-snug"
              >
                {t(nextObjective.def.labelKey)}
              </p>
              <p className="text-[11px] text-[var(--world-hud-ink-secondary)] leading-snug">
                {t(getZoneManifest(nextObjective.def.zoneId).nameKey)} ·{' '}
                {t(nextObjective.def.hintKey)}
              </p>
            </>
          ) : (
            <p className="text-xs text-[var(--world-hud-ink-secondary)] leading-snug">
              {t('narrative.ui.trackerEmpty')}
            </p>
          )}
        </div>
      ) : null}
    </aside>
  );
}

interface DialogueModalProps {
  readonly session: ActiveDialogueSession;
  readonly node: DialogueNodeDef;
  readonly visibleChoices: readonly DialogueChoiceDef[];
  readonly protagonistName: string;
  readonly reducedMotion?: boolean;
  readonly onAdvance: (choiceId?: string) => void;
  readonly onClose: () => void;
  readonly t: TranslateFn;
}

export function DialogueModal({
  session,
  node,
  visibleChoices,
  protagonistName,
  reducedMotion = false,
  onAdvance,
  onClose,
  t,
}: DialogueModalProps) {
  const hasChoices = visibleChoices.length > 0;
  const isTerminal = !hasChoices && (node.nextNodeId ?? null) === null;

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.repeat) {
        return;
      }
      if (hasChoices) {
        const digit = Number.parseInt(event.key, 10);
        if (digit >= 1 && digit <= visibleChoices.length) {
          event.preventDefault();
          event.stopImmediatePropagation();
          onAdvance(visibleChoices[digit - 1].id);
        }
        return;
      }
      if (event.key === 'Enter' || event.code === 'Space') {
        event.preventDefault();
        event.stopImmediatePropagation();
        onAdvance();
      }
    };

    window.addEventListener('keydown', handleKey, { capture: true });
    return () => window.removeEventListener('keydown', handleKey, { capture: true });
  }, [hasChoices, onAdvance, visibleChoices]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dialogue-speaker-title"
      data-testid="dialogue-modal"
      data-npc-id={session.npcId}
      data-tree-id={session.treeId}
      data-node-id={node.id}
      className="pointer-events-none absolute inset-x-4 bottom-24 z-30 flex justify-center"
    >
      <div className="pointer-events-auto glass-modal glass-panel-gold w-full max-w-3xl p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row items-stretch gap-4 sm:gap-5">
          <div className="flex justify-center sm:block shrink-0">
            <NPCInstance
              mode="portrait"
              npcId={session.npcId}
              reducedMotion={reducedMotion}
              className="h-[148px] w-[124px] sm:h-[192px] sm:w-[148px]"
              t={t}
            />
          </div>

          <div className="flex-1 min-w-0 flex flex-col justify-between space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--accent-sky)]">
                  <MessageSquare className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('narrative.ui.npcBadge')}</span>
                </span>
                <h2
                  id="dialogue-speaker-title"
                  className="font-display text-base sm:text-lg font-bold text-[var(--ink-primary)] leading-tight"
                >
                  {t(node.speakerKey)}{' '}
                  <span className="text-xs font-medium text-[var(--ink-muted)]">
                    · {t(node.roleKey)}
                  </span>
                </h2>
              </div>

              <button
                type="button"
                data-testid="close-dialogue-btn"
                onClick={onClose}
                aria-label={t('narrative.ui.dialogueClose')}
                className="btn-tactile pill-option inline-flex h-9 w-9 shrink-0 items-center justify-center cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p
              data-testid="dialogue-body"
              className="text-sm sm:text-[15px] leading-relaxed text-[var(--ink-primary)]"
            >
              {t(node.textKey, { playerName: protagonistName })}
            </p>

            {hasChoices ? (
              <div className="space-y-2 pt-1">
                {visibleChoices.map((choice, index) => (
                  <button
                    key={choice.id}
                    type="button"
                    data-testid={`dialogue-choice-${choice.id}`}
                    onClick={() => onAdvance(choice.id)}
                    className="btn-tactile pill-option w-full min-h-[44px] px-4 py-2.5 text-left text-xs sm:text-sm font-semibold text-[var(--ink-primary)] flex items-center gap-2.5 cursor-pointer"
                  >
                    <span className="glass-inset inline-flex h-6 w-6 shrink-0 items-center justify-center font-display text-[11px] font-bold text-[var(--accent-gold)] tabular-nums">
                      {index + 1}
                    </span>
                    <span>{t(choice.labelKey)}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3 pt-1">
                <span className="text-[11px] text-[var(--ink-muted)]">
                  {t('narrative.ui.dialogueHint')}
                </span>
                <button
                  type="button"
                  data-testid="dialogue-continue-btn"
                  onClick={() => onAdvance()}
                  className="btn-tactile btn-lime-cta min-h-[40px] px-5 py-2 text-xs sm:text-sm font-bold cursor-pointer"
                >
                  {isTerminal
                    ? t('narrative.ui.dialogueClose')
                    : t('narrative.ui.dialogueContinue')}
                </button>
              </div>
            )}

            {hasChoices ? (
              <p className="text-[11px] text-[var(--ink-muted)]">
                {t('narrative.ui.dialogueHint')}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

interface QuestJournalModalProps {
  readonly quests: readonly EvaluatedQuest[];
  readonly trackedQuestId: string | null;
  readonly onTrackQuest: (questId: string) => void;
  readonly onClose: () => void;
  readonly t: TranslateFn;
}

export function QuestJournalModal({
  quests,
  trackedQuestId,
  onTrackQuest,
  onClose,
  t,
}: QuestJournalModalProps) {
  const activeQuests = quests.filter((q) => q.status === 'active');
  const completedQuests = quests.filter((q) => q.status === 'completed');

  const [tab, setTab] = useState<'active' | 'completed'>(() =>
    activeQuests.length > 0 ? 'active' : 'completed'
  );

  const visibleList = tab === 'active' ? activeQuests : completedQuests;
  const [selectedId, setSelectedId] = useState<string | null>(
    () => trackedQuestId ?? visibleList[0]?.def.id ?? null
  );

  const selectedQuest =
    visibleList.find((q) => q.def.id === selectedId) ?? visibleList[0] ?? null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quest-journal-title"
      data-testid="quest-journal-modal"
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[var(--app-bg)]/80"
    >
      <div className="glass-modal glass-panel-gold w-full max-w-3xl max-h-[82vh] flex flex-col overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b glass-divider">
          <div className="flex items-center gap-2.5">
            <BookOpen
              className="h-5 w-5 text-[var(--accent-gold)] shrink-0"
              aria-hidden="true"
            />
            <h2
              id="quest-journal-title"
              className="font-display text-base sm:text-lg font-bold text-[var(--ink-primary)]"
            >
              {t('narrative.ui.journalTitle')}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="segmented-track grid grid-cols-2 gap-1">
              <button
                type="button"
                data-testid="journal-tab-active"
                aria-pressed={tab === 'active'}
                onClick={() => {
                  setTab('active');
                  setSelectedId(activeQuests[0]?.def.id ?? null);
                }}
                className={`btn-tactile segmented-item min-h-[34px] px-3 py-1 text-xs font-bold cursor-pointer tabular-nums ${
                  tab === 'active' ? 'segmented-item-active' : 'segmented-item-idle'
                }`}
              >
                {t('narrative.ui.journalActiveTab')} ({activeQuests.length})
              </button>
              <button
                type="button"
                data-testid="journal-tab-completed"
                aria-pressed={tab === 'completed'}
                onClick={() => {
                  setTab('completed');
                  setSelectedId(completedQuests[0]?.def.id ?? null);
                }}
                className={`btn-tactile segmented-item min-h-[34px] px-3 py-1 text-xs font-bold cursor-pointer tabular-nums ${
                  tab === 'completed' ? 'segmented-item-active' : 'segmented-item-idle'
                }`}
              >
                {t('narrative.ui.journalCompletedTab')} ({completedQuests.length})
              </button>
            </div>

            <button
              type="button"
              data-testid="close-journal-btn"
              onClick={onClose}
              aria-label={t('common.close')}
              className="btn-tactile pill-option inline-flex h-9 w-9 items-center justify-center cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[248px_1fr] flex-1 min-h-0 overflow-y-auto">
          <div className="p-4 space-y-2 border-b md:border-b-0 md:border-r glass-divider">
            {visibleList.length === 0 ? (
              <p className="text-xs text-[var(--ink-secondary)] p-2">
                {tab === 'active'
                  ? t('narrative.ui.journalEmptyActive')
                  : t('narrative.ui.journalEmptyCompleted')}
              </p>
            ) : (
              visibleList.map((quest) => {
                const isSelected = selectedQuest?.def.id === quest.def.id;
                const isTracked = trackedQuestId === quest.def.id;
                return (
                  <button
                    key={quest.def.id}
                    type="button"
                    data-testid={`journal-item-${quest.def.id}`}
                    aria-pressed={isSelected}
                    onClick={() => setSelectedId(quest.def.id)}
                    className={`btn-tactile w-full min-h-[52px] p-3 text-left space-y-1 cursor-pointer ${
                      isSelected ? 'pill-option pill-option-active' : 'pill-option'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-[0.12em]">
                      <span
                        className={
                          quest.def.kind === 'main'
                            ? 'text-[var(--accent-gold)]'
                            : 'text-[var(--accent-sky)]'
                        }
                      >
                        {quest.def.kind === 'main'
                          ? t('narrative.ui.journalMainBadge')
                          : t('narrative.ui.journalSideBadge')}
                      </span>
                      <span className="text-[var(--ink-muted)] tabular-nums">
                        {quest.completedCount}/{quest.totalCount}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm font-bold text-[var(--ink-primary)] leading-snug">
                      {t(quest.def.titleKey)}
                    </p>
                    {isTracked && quest.status === 'active' ? (
                      <p className="text-[10px] font-semibold text-[var(--accent-emerald-deep)]">
                        {t('narrative.ui.journalTrackedLabel')}
                      </p>
                    ) : null}
                  </button>
                );
              })
            )}
          </div>

          <div className="p-5 space-y-4">
            {selectedQuest ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                      {selectedQuest.def.kind === 'main'
                        ? t('narrative.ui.journalMainBadge')
                        : t('narrative.ui.journalSideBadge')}{' '}
                      ·{' '}
                      {selectedQuest.status === 'completed'
                        ? t('narrative.ui.journalStatusCompleted')
                        : t('narrative.ui.journalStatusActive')}
                    </span>
                    <h3 className="font-display text-lg font-bold text-[var(--ink-primary)]">
                      {t(selectedQuest.def.titleKey)}
                    </h3>
                  </div>

                  {selectedQuest.status === 'active' ? (
                    <button
                      type="button"
                      data-testid="journal-track-btn"
                      onClick={() => onTrackQuest(selectedQuest.def.id)}
                      disabled={trackedQuestId === selectedQuest.def.id}
                      className="btn-tactile btn-lime-cta inline-flex min-h-[38px] items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold disabled:opacity-60 cursor-pointer"
                    >
                      <Pin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {trackedQuestId === selectedQuest.def.id
                          ? t('narrative.ui.journalTrackedLabel')
                          : t('narrative.ui.journalTrackCta')}
                      </span>
                    </button>
                  ) : null}
                </div>

                <p className="text-xs sm:text-sm leading-relaxed text-[var(--ink-secondary)]">
                  {t(selectedQuest.def.summaryKey)}
                </p>

                <div className="space-y-2">
                  <h4 className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                    {t('narrative.ui.journalObjectivesHeading')}
                  </h4>
                  <ul className="space-y-2">
                    {selectedQuest.objectives
                      .filter((obj) => obj.unlocked || obj.completed)
                      .map((obj) => (
                        <li
                          key={obj.def.id}
                          data-testid={`journal-objective-${obj.def.id}`}
                          data-completed={obj.completed ? 'true' : 'false'}
                          className="glass-inset p-3 flex items-start gap-2.5"
                        >
                          {obj.completed ? (
                            <CheckCircle2
                              className="h-4 w-4 mt-0.5 shrink-0 text-[var(--accent-emerald-deep)]"
                              aria-hidden="true"
                            />
                          ) : (
                            <Circle
                              className="h-4 w-4 mt-0.5 shrink-0 text-[var(--accent-gold)]"
                              aria-hidden="true"
                            />
                          )}
                          <div className="space-y-0.5 min-w-0">
                            <p
                              className={`text-xs sm:text-sm font-semibold leading-snug ${
                                obj.completed
                                  ? 'text-[var(--ink-muted)] line-through'
                                  : 'text-[var(--ink-primary)]'
                              }`}
                            >
                              {t(obj.def.labelKey)}
                            </p>
                            {!obj.completed ? (
                              <p className="text-[11px] text-[var(--ink-secondary)] leading-snug">
                                {t(getZoneManifest(obj.def.zoneId).nameKey)} ·{' '}
                                {t(obj.def.hintKey)}
                              </p>
                            ) : null}
                          </div>
                        </li>
                      ))}
                  </ul>
                </div>

                <div className="glass-inset p-3 space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--accent-gold)]">
                    {t('narrative.ui.journalRewardHeading')}
                  </p>
                  <p className="text-xs text-[var(--ink-primary)]">
                    {t(selectedQuest.def.rewardKey)}
                  </p>
                </div>
              </>
            ) : (
              <p className="text-xs sm:text-sm text-[var(--ink-secondary)]">
                {tab === 'active'
                  ? t('narrative.ui.journalEmptyActive')
                  : t('narrative.ui.journalEmptyCompleted')}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

interface NarrativeToastProps {
  readonly message: string | null;
  readonly onDismiss: () => void;
  readonly t: TranslateFn;
}

export function NarrativeToast({ message, onDismiss, t }: NarrativeToastProps) {
  if (!message) {
    return null;
  }
  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="narrative-toast"
      className="pointer-events-auto glass-panel glass-panel-gold absolute top-20 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 px-4 py-2 text-xs font-bold text-[var(--ink-primary)]"
    >
      <span>{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label={t('common.close')}
        className="text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
