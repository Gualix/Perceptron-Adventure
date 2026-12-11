import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useReducer,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { ALDEA_BRISA_NARRATIVE_CATALOG } from '../../content/narrativeCatalog';
import {
  buildEffectiveNarrativeCatalog,
  getRuntimeCustomNpcRevision,
  subscribeRuntimeCustomNpcs,
} from '../../core/npcStudio';
import {
  createInitialNarrativeState,
  reduceNarrativeState,
  selectNarrativeSnapshot,
  type DialogueStepResult,
  type EvaluatedQuest,
  type NarrativeActiveObjective,
  type NarrativeCatalog,
  type NarrativeNotification,
  type NarrativeState,
  type NpcIndicatorState,
  type QuestObjectiveEvent,
  type StoryFlagMap,
} from '../../core/narrativeEngine';

export interface NarrativeContextValue {
  readonly catalog: NarrativeCatalog;
  readonly state: NarrativeState;
  readonly storyFlags: StoryFlagMap;
  readonly trackedQuestId: string | null;
  readonly activeDialogue: DialogueStepResult | null;
  readonly notification: NarrativeNotification | null;
  readonly evaluatedQuests: readonly EvaluatedQuest[];
  readonly activeQuests: readonly EvaluatedQuest[];
  readonly completedQuests: readonly EvaluatedQuest[];
  readonly trackedQuest: EvaluatedQuest | null;
  readonly activeObjectives: readonly NarrativeActiveObjective[];
  readonly npcIndicators: Readonly<Record<string, NpcIndicatorState>>;
  readonly activeQuestCount: number;
  readonly completedQuestCount: number;
  readonly hydrate: (flags: StoryFlagMap, trackedQuestId?: string | null) => void;
  readonly reset: () => void;
  readonly dispatchEvent: (event: QuestObjectiveEvent) => void;
  readonly startDialogue: (npcId: string) => void;
  readonly advanceDialogue: (choiceId?: string) => void;
  readonly closeDialogue: () => void;
  readonly setTrackedQuest: (questId: string | null) => void;
  readonly dismissNotification: () => void;
}

const NarrativeContext = createContext<NarrativeContextValue | null>(null);

interface NarrativeProviderProps {
  readonly catalog?: NarrativeCatalog;
  readonly initialFlags?: StoryFlagMap;
  readonly initialTrackedQuestId?: string | null;
  readonly children: ReactNode;
}

export function NarrativeProvider({
  catalog = ALDEA_BRISA_NARRATIVE_CATALOG,
  initialFlags,
  initialTrackedQuestId = null,
  children,
}: NarrativeProviderProps) {
  const customNpcRevision = useSyncExternalStore(
    subscribeRuntimeCustomNpcs,
    getRuntimeCustomNpcRevision,
    getRuntimeCustomNpcRevision
  );

  const effectiveCatalog = useMemo(() => {
    void customNpcRevision;
    return buildEffectiveNarrativeCatalog(catalog);
  }, [catalog, customNpcRevision]);

  const [state, dispatch] = useReducer(
    (current: NarrativeState, action: Parameters<typeof reduceNarrativeState>[2]) =>
      reduceNarrativeState(effectiveCatalog, current, action),
    undefined,
    () =>
      createInitialNarrativeState(
        effectiveCatalog,
        initialFlags ?? {},
        initialTrackedQuestId
      )
  );

  const snapshot = useMemo(
    () => selectNarrativeSnapshot(effectiveCatalog, state),
    [effectiveCatalog, state]
  );

  const hydrate = useCallback((flags: StoryFlagMap, trackedQuestId?: string | null) => {
    dispatch({ type: 'HYDRATE', flags, trackedQuestId });
  }, []);

  const reset = useCallback(() => {
    dispatch({ type: 'RESET' });
  }, []);

  const dispatchEvent = useCallback((event: QuestObjectiveEvent) => {
    dispatch({ type: 'DISPATCH_EVENT', event });
  }, []);

  const startDialogue = useCallback((npcId: string) => {
    dispatch({ type: 'START_DIALOGUE', npcId });
  }, []);

  const advanceDialogue = useCallback((choiceId?: string) => {
    dispatch({ type: 'ADVANCE_DIALOGUE', choiceId });
  }, []);

  const closeDialogue = useCallback(() => {
    dispatch({ type: 'CLOSE_DIALOGUE' });
  }, []);

  const setTrackedQuest = useCallback((questId: string | null) => {
    dispatch({ type: 'SET_TRACKED_QUEST', questId });
  }, []);

  const dismissNotification = useCallback(() => {
    dispatch({ type: 'DISMISS_NOTIFICATION' });
  }, []);

  const value = useMemo<NarrativeContextValue>(
    () => ({
      catalog: effectiveCatalog,
      state,
      storyFlags: state.flags,
      trackedQuestId: snapshot.trackedQuest?.def.id ?? state.trackedQuestId,
      activeDialogue: state.activeDialogue,
      notification: state.notification,
      evaluatedQuests: snapshot.evaluatedQuests,
      activeQuests: snapshot.activeQuests,
      completedQuests: snapshot.completedQuests,
      trackedQuest: snapshot.trackedQuest,
      activeObjectives: snapshot.activeObjectives,
      npcIndicators: snapshot.npcIndicators,
      activeQuestCount: snapshot.activeQuestCount,
      completedQuestCount: snapshot.completedQuestCount,
      hydrate,
      reset,
      dispatchEvent,
      startDialogue,
      advanceDialogue,
      closeDialogue,
      setTrackedQuest,
      dismissNotification,
    }),
    [
      advanceDialogue,
      closeDialogue,
      dismissNotification,
      dispatchEvent,
      effectiveCatalog,
      hydrate,
      reset,
      setTrackedQuest,
      snapshot,
      startDialogue,
      state,
    ]
  );

  return <NarrativeContext.Provider value={value}>{children}</NarrativeContext.Provider>;
}

export function useNarrative(): NarrativeContextValue {
  const ctx = useContext(NarrativeContext);
  if (!ctx) {
    throw new Error('useNarrative must be used inside a NarrativeProvider');
  }
  return ctx;
}

export function useOptionalNarrative(): NarrativeContextValue | null {
  return useContext(NarrativeContext);
}
