/**
 * Pure Data-Driven Narrative, Branching Dialogue & Quest Progression Engine
 * (Stage E17 — Narrativa y misiones, PLAN_MAESTRO_PERCEPTRON.md §10 & §11).
 *
 * Strictly framework-agnostic: zero Three.js, React, DOM, or network imports.
 * Adding a new quest or dialogue requires ONLY declarative catalog entries —
 * zero changes to the 3D scene manager or UI components.
 */

import type { AvatarAppearance } from '../content/avatarCatalog';
import type { WorldZoneId } from './worldManifest';

export type StoryFlagMap = Readonly<Record<string, boolean>>;

export interface FlagCondition {
  readonly flag: string;
  readonly equals: boolean;
}

export type QuestKind = 'main' | 'side';
export type QuestStatus = 'locked' | 'active' | 'completed';

export type QuestObjectiveEvent =
  | { readonly kind: 'inspect'; readonly triggerId: string }
  | { readonly kind: 'talk_npc'; readonly npcId: string }
  | { readonly kind: 'dialogue_flag'; readonly flag: string }
  | { readonly kind: 'visit_zone'; readonly zoneId: WorldZoneId };

export interface QuestObjectiveDef {
  readonly id: string;
  readonly labelKey: string;
  readonly hintKey: string;
  readonly zoneId: WorldZoneId;
  readonly targetNpcId?: string;
  readonly event: QuestObjectiveEvent;
  readonly completionFlag: string;
  readonly requiresFlags?: readonly FlagCondition[];
}

export interface QuestDef {
  readonly id: string;
  readonly kind: QuestKind;
  readonly titleKey: string;
  readonly summaryKey: string;
  readonly rewardKey: string;
  readonly giverNpcId?: string;
  readonly unlockWhen: readonly FlagCondition[];
  readonly completionFlag: string;
  readonly objectives: readonly QuestObjectiveDef[];
}

export interface DialogueChoiceDef {
  readonly id: string;
  readonly labelKey: string;
  readonly nextNodeId: string | null;
  readonly requiresFlags?: readonly FlagCondition[];
  readonly setFlags?: readonly string[];
}

export interface DialogueNodeDef {
  readonly id: string;
  readonly speakerKey: string;
  readonly roleKey: string;
  readonly textKey: string;
  readonly nextNodeId?: string | null;
  readonly setFlags?: readonly string[];
  readonly choices?: readonly DialogueChoiceDef[];
}

export interface DialogueTreeDef {
  readonly id: string;
  readonly npcId: string;
  readonly priority: number;
  readonly conditions: readonly FlagCondition[];
  readonly startNodeId: string;
  readonly nodes: Readonly<Record<string, DialogueNodeDef>>;
}

export type NpcHairStyle = 'bun' | 'bob' | 'short_silver_crop' | 'braid' | 'spiky';
export type NpcOutfitStyle = 'artisan_tunic' | 'cardigan_blouse' | 'coat' | 'vest';
export type NpcEyewearStyle = 'none' | 'half_rim_glasses' | 'round_glasses';
export type NpcEarringStyle = 'none' | 'gold_hoops' | 'studs';
export type NpcPersonalityId =
  'warm_artisan' | 'wise_scholar' | 'energetic_scout' | 'calm_guardian';

export interface NpcPaletteDef {
  readonly skinHex: string;
  readonly hairHex: string;
  readonly hairHighlightHex?: string;
  readonly tunicHex: string;
  readonly accentHex: string;
  readonly trimHex: string;
  readonly bootHex: string;
  readonly hairStyle: NpcHairStyle;
  readonly outfitStyle?: NpcOutfitStyle;
  readonly eyewear?: NpcEyewearStyle;
  readonly earrings?: NpcEarringStyle;
  readonly bodyScale?: { readonly height: number; readonly width: number };
  readonly personality?: NpcPersonalityId;
  readonly propKind: 'lantern_charm' | 'archivist_tablet' | 'none';
  readonly modularAppearance?: AvatarAppearance;
}

export interface NpcDef {
  readonly id: string;
  readonly nameKey: string;
  readonly roleKey: string;
  readonly zoneId: WorldZoneId;
  readonly position: readonly [number, number];
  readonly yawRadians: number;
  readonly colliderRadius: number;
  readonly interactRadius: number;
  readonly triggerLabelKey: string;
  readonly triggerActionKey: string;
  readonly palette: NpcPaletteDef;
}

export interface NarrativeCatalog {
  readonly version: string;
  readonly npcs: readonly NpcDef[];
  readonly dialogues: readonly DialogueTreeDef[];
  readonly quests: readonly QuestDef[];
}

export interface EvaluatedObjective {
  readonly def: QuestObjectiveDef;
  readonly completed: boolean;
  readonly unlocked: boolean;
}

export interface EvaluatedQuest {
  readonly def: QuestDef;
  readonly status: QuestStatus;
  readonly objectives: readonly EvaluatedObjective[];
  readonly currentObjective: EvaluatedObjective | null;
  readonly completedCount: number;
  readonly totalCount: number;
}

export type NpcIndicatorState =
  'quest_objective' | 'quest_available' | 'dialogue' | 'none';

export interface ActiveDialogueSession {
  readonly treeId: string;
  readonly npcId: string;
  readonly currentNodeId: string;
}

export interface NarrativeDispatchResult {
  readonly flags: StoryFlagMap;
  readonly changed: boolean;
  readonly newlyStartedQuestIds: readonly string[];
  readonly newlyCompletedObjectiveIds: readonly string[];
  readonly newlyCompletedQuestIds: readonly string[];
}

export interface DialogueStepResult {
  readonly session: ActiveDialogueSession | null;
  readonly node: DialogueNodeDef | null;
  readonly visibleChoices: readonly DialogueChoiceDef[];
  readonly flags: StoryFlagMap;
  readonly changed: boolean;
  readonly newlyStartedQuestIds: readonly string[];
  readonly newlyCompletedObjectiveIds: readonly string[];
  readonly newlyCompletedQuestIds: readonly string[];
}

export function sanitizeStoryFlagsMap(raw: unknown): StoryFlagMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const clean: Record<string, boolean> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (key.length > 0 && key.length <= 64 && typeof value === 'boolean') {
      clean[key] = value;
    }
  }
  return clean;
}

export function evaluateConditions(
  flags: StoryFlagMap,
  conditions: readonly FlagCondition[] | undefined
): boolean {
  if (!conditions || conditions.length === 0) {
    return true;
  }
  for (const cond of conditions) {
    const actual = Boolean(flags[cond.flag]);
    if (actual !== cond.equals) {
      return false;
    }
  }
  return true;
}

export function applyStoryFlags(
  flags: StoryFlagMap,
  flagsToSet: readonly string[] | undefined
): StoryFlagMap {
  if (!flagsToSet || flagsToSet.length === 0) {
    return flags;
  }
  let changed = false;
  for (const flag of flagsToSet) {
    if (flag.length > 0 && flag.length <= 64 && flags[flag] !== true) {
      changed = true;
      break;
    }
  }
  if (!changed) {
    return flags;
  }
  const next: Record<string, boolean> = { ...flags };
  for (const flag of flagsToSet) {
    if (flag.length > 0 && flag.length <= 64) {
      next[flag] = true;
    }
  }
  return next;
}

export function evaluateQuests(
  catalog: NarrativeCatalog,
  flags: StoryFlagMap
): readonly EvaluatedQuest[] {
  return catalog.quests.map((quest) => {
    const unlocked = evaluateConditions(flags, quest.unlockWhen);
    const objectives: EvaluatedObjective[] = quest.objectives.map((obj) => {
      const objCompleted = Boolean(flags[obj.completionFlag]);
      const objUnlocked = unlocked && evaluateConditions(flags, obj.requiresFlags);
      return {
        def: obj,
        completed: objCompleted,
        unlocked: objUnlocked,
      };
    });

    const completedCount = objectives.filter((o) => o.completed).length;
    const totalCount = objectives.length;
    const allObjectivesDone = totalCount > 0 && completedCount === totalCount;
    const isCompleted =
      Boolean(flags[quest.completionFlag]) || (unlocked && allObjectivesDone);

    const status: QuestStatus = isCompleted
      ? 'completed'
      : unlocked
        ? 'active'
        : 'locked';

    const currentObjective =
      status === 'active'
        ? (objectives.find((o) => !o.completed && o.unlocked) ??
          objectives.find((o) => !o.completed) ??
          null)
        : null;

    return {
      def: quest,
      status,
      objectives,
      currentObjective,
      completedCount,
      totalCount,
    };
  });
}

export function resolveTrackedQuest(
  evaluatedQuests: readonly EvaluatedQuest[],
  preferredQuestId?: string | null
): EvaluatedQuest | null {
  if (preferredQuestId) {
    const exact = evaluatedQuests.find(
      (q) => q.def.id === preferredQuestId && q.status === 'active'
    );
    if (exact) {
      return exact;
    }
  }
  return (
    evaluatedQuests.find((q) => q.status === 'active' && q.def.kind === 'main') ??
    evaluatedQuests.find((q) => q.status === 'active') ??
    null
  );
}

function eventMatchesObjective(
  event: QuestObjectiveEvent,
  objectiveEvent: QuestObjectiveEvent
): boolean {
  if (event.kind !== objectiveEvent.kind) {
    return false;
  }
  switch (event.kind) {
    case 'inspect':
      return (
        objectiveEvent.kind === 'inspect' && event.triggerId === objectiveEvent.triggerId
      );
    case 'talk_npc':
      return objectiveEvent.kind === 'talk_npc' && event.npcId === objectiveEvent.npcId;
    case 'dialogue_flag':
      return (
        objectiveEvent.kind === 'dialogue_flag' && event.flag === objectiveEvent.flag
      );
    case 'visit_zone':
      return (
        objectiveEvent.kind === 'visit_zone' && event.zoneId === objectiveEvent.zoneId
      );
  }
}

function findNewlyStartedQuestIds(
  catalog: NarrativeCatalog,
  beforeFlags: StoryFlagMap,
  afterFlags: StoryFlagMap
): readonly string[] {
  const started: string[] = [];
  for (const quest of catalog.quests) {
    const wasUnlocked = evaluateConditions(beforeFlags, quest.unlockWhen);
    const isUnlocked = evaluateConditions(afterFlags, quest.unlockWhen);
    if (!wasUnlocked && isUnlocked && afterFlags[quest.completionFlag] !== true) {
      started.push(quest.id);
    }
  }
  return started;
}

/**
 * Pure, idempotent quest progression dispatcher.
 * Applies matching objective completion flags for all currently unlocked objectives,
 * reconciles dialogue_flag objectives already satisfied by flags, and auto-completes
 * any active quest whose objectives are all finished.
 */
export function dispatchNarrativeEvent(
  catalog: NarrativeCatalog,
  initialFlags: StoryFlagMap,
  event: QuestObjectiveEvent | null
): NarrativeDispatchResult {
  let flags = initialFlags;
  const newlyCompletedObjectiveIds: string[] = [];
  const newlyCompletedQuestIds: string[] = [];

  for (let pass = 0; pass < 4; pass += 1) {
    let passMutated = false;

    for (const quest of catalog.quests) {
      if (!evaluateConditions(flags, quest.unlockWhen)) {
        continue;
      }

      for (const obj of quest.objectives) {
        if (flags[obj.completionFlag] === true) {
          continue;
        }
        if (!evaluateConditions(flags, obj.requiresFlags)) {
          continue;
        }

        const matchedByEvent = event !== null && eventMatchesObjective(event, obj.event);
        const matchedByFlag =
          obj.event.kind === 'dialogue_flag' && flags[obj.event.flag] === true;

        if (matchedByEvent || matchedByFlag) {
          flags = applyStoryFlags(flags, [obj.completionFlag]);
          newlyCompletedObjectiveIds.push(obj.id);
          passMutated = true;
        }
      }

      if (
        flags[quest.completionFlag] !== true &&
        quest.objectives.length > 0 &&
        quest.objectives.every((obj) => flags[obj.completionFlag] === true)
      ) {
        flags = applyStoryFlags(flags, [quest.completionFlag]);
        newlyCompletedQuestIds.push(quest.id);
        passMutated = true;
      }
    }

    if (!passMutated) {
      break;
    }
  }

  return {
    flags,
    changed: flags !== initialFlags,
    newlyStartedQuestIds: findNewlyStartedQuestIds(catalog, initialFlags, flags),
    newlyCompletedObjectiveIds,
    newlyCompletedQuestIds,
  };
}

export function selectNpcDialogueTree(
  catalog: NarrativeCatalog,
  npcId: string,
  flags: StoryFlagMap
): DialogueTreeDef | null {
  const candidates = catalog.dialogues
    .filter((tree) => tree.npcId === npcId && evaluateConditions(flags, tree.conditions))
    .sort((a, b) => b.priority - a.priority);
  return candidates[0] ?? null;
}

function resolveVisibleChoices(
  node: DialogueNodeDef,
  flags: StoryFlagMap
): readonly DialogueChoiceDef[] {
  if (!node.choices || node.choices.length === 0) {
    return [];
  }
  return node.choices.filter((choice) => evaluateConditions(flags, choice.requiresFlags));
}

export function startDialogueSession(
  catalog: NarrativeCatalog,
  npcId: string,
  initialFlags: StoryFlagMap
): DialogueStepResult | null {
  const tree = selectNpcDialogueTree(catalog, npcId, initialFlags);
  if (!tree) {
    return null;
  }
  const startNode = tree.nodes[tree.startNodeId];
  if (!startNode) {
    return null;
  }

  let flags = applyStoryFlags(initialFlags, startNode.setFlags);
  const talkedRes = dispatchNarrativeEvent(catalog, flags, {
    kind: 'talk_npc',
    npcId,
  });
  flags = talkedRes.flags;

  return {
    session: {
      treeId: tree.id,
      npcId,
      currentNodeId: startNode.id,
    },
    node: startNode,
    visibleChoices: resolveVisibleChoices(startNode, flags),
    flags,
    changed: flags !== initialFlags,
    newlyStartedQuestIds: findNewlyStartedQuestIds(catalog, initialFlags, flags),
    newlyCompletedObjectiveIds: talkedRes.newlyCompletedObjectiveIds,
    newlyCompletedQuestIds: talkedRes.newlyCompletedQuestIds,
  };
}

export function advanceDialogueSession(
  catalog: NarrativeCatalog,
  session: ActiveDialogueSession,
  initialFlags: StoryFlagMap,
  choiceId?: string
): DialogueStepResult {
  const tree = catalog.dialogues.find((d) => d.id === session.treeId);
  if (!tree) {
    return {
      session: null,
      node: null,
      visibleChoices: [],
      flags: initialFlags,
      changed: false,
      newlyStartedQuestIds: [],
      newlyCompletedObjectiveIds: [],
      newlyCompletedQuestIds: [],
    };
  }

  const currentNode = tree.nodes[session.currentNodeId];
  if (!currentNode) {
    return {
      session: null,
      node: null,
      visibleChoices: [],
      flags: initialFlags,
      changed: false,
      newlyStartedQuestIds: [],
      newlyCompletedObjectiveIds: [],
      newlyCompletedQuestIds: [],
    };
  }

  let flags = initialFlags;
  let nextNodeId: string | null = currentNode.nextNodeId ?? null;

  const visibleChoices = resolveVisibleChoices(currentNode, flags);
  if (visibleChoices.length > 0) {
    const picked = choiceId
      ? visibleChoices.find((c) => c.id === choiceId)
      : visibleChoices[0];
    if (!picked) {
      return {
        session,
        node: currentNode,
        visibleChoices,
        flags,
        changed: false,
        newlyStartedQuestIds: [],
        newlyCompletedObjectiveIds: [],
        newlyCompletedQuestIds: [],
      };
    }
    flags = applyStoryFlags(flags, picked.setFlags);
    nextNodeId = picked.nextNodeId;
  }

  const nextNode = nextNodeId ? (tree.nodes[nextNodeId] ?? null) : null;
  if (nextNode) {
    flags = applyStoryFlags(flags, nextNode.setFlags);
  }

  // Reconcile any dialogue_flag objectives unlocked or satisfied by this dialogue step
  const reconciled = dispatchNarrativeEvent(catalog, flags, null);
  flags = reconciled.flags;
  const newlyStartedQuestIds = findNewlyStartedQuestIds(catalog, initialFlags, flags);

  if (!nextNode) {
    return {
      session: null,
      node: null,
      visibleChoices: [],
      flags,
      changed: flags !== initialFlags,
      newlyStartedQuestIds,
      newlyCompletedObjectiveIds: reconciled.newlyCompletedObjectiveIds,
      newlyCompletedQuestIds: reconciled.newlyCompletedQuestIds,
    };
  }

  return {
    session: {
      treeId: tree.id,
      npcId: session.npcId,
      currentNodeId: nextNode.id,
    },
    node: nextNode,
    visibleChoices: resolveVisibleChoices(nextNode, flags),
    flags,
    changed: flags !== initialFlags,
    newlyStartedQuestIds,
    newlyCompletedObjectiveIds: reconciled.newlyCompletedObjectiveIds,
    newlyCompletedQuestIds: reconciled.newlyCompletedQuestIds,
  };
}

export function computeNpcIndicatorState(
  catalog: NarrativeCatalog,
  npcId: string,
  flags: StoryFlagMap
): NpcIndicatorState {
  const evaluated = evaluateQuests(catalog, flags);

  // 1. Does any active quest have a current unlocked objective targeting this NPC?
  for (const quest of evaluated) {
    if (quest.status !== 'active') {
      continue;
    }
    for (const obj of quest.objectives) {
      if (obj.completed || !obj.unlocked) {
        continue;
      }
      if (
        obj.def.targetNpcId === npcId ||
        (obj.def.event.kind === 'talk_npc' && obj.def.event.npcId === npcId)
      ) {
        return 'quest_objective';
      }
    }
  }

  // 2. Does this NPC have a locked quest whose unlock flag is set inside their active dialogue?
  const tree = selectNpcDialogueTree(catalog, npcId, flags);
  if (tree) {
    const flagsOfferedByTree = new Set<string>();
    for (const node of Object.values(tree.nodes)) {
      node.setFlags?.forEach((f) => flagsOfferedByTree.add(f));
      node.choices?.forEach((c) => {
        if (evaluateConditions(flags, c.requiresFlags)) {
          c.setFlags?.forEach((f) => flagsOfferedByTree.add(f));
        }
      });
    }
    for (const quest of evaluated) {
      if (quest.status !== 'locked' || quest.def.giverNpcId !== npcId) {
        continue;
      }
      const unlocksViaNpc = quest.def.unlockWhen.some(
        (cond) => cond.equals && flagsOfferedByTree.has(cond.flag)
      );
      if (unlocksViaNpc) {
        return 'quest_available';
      }
    }
    return 'dialogue';
  }

  return 'none';
}

export function validateNarrativeCatalog(catalog: NarrativeCatalog): {
  readonly ok: boolean;
  readonly errors: readonly string[];
} {
  const errors: string[] = [];
  const npcIds = new Set<string>();
  const dialogueIds = new Set<string>();
  const questIds = new Set<string>();

  for (const npc of catalog.npcs) {
    if (npcIds.has(npc.id)) {
      errors.push(`Duplicate NPC id: ${npc.id}`);
    }
    npcIds.add(npc.id);
  }

  for (const tree of catalog.dialogues) {
    if (dialogueIds.has(tree.id)) {
      errors.push(`Duplicate dialogue tree id: ${tree.id}`);
    }
    dialogueIds.add(tree.id);
    if (!npcIds.has(tree.npcId)) {
      errors.push(`Dialogue ${tree.id} references unknown NPC ${tree.npcId}`);
    }
    if (!tree.nodes[tree.startNodeId]) {
      errors.push(`Dialogue ${tree.id} missing startNodeId ${tree.startNodeId}`);
    }
    for (const [nodeId, node] of Object.entries(tree.nodes)) {
      if (node.id !== nodeId) {
        errors.push(
          `Dialogue ${tree.id} node key ${nodeId} mismatches node.id ${node.id}`
        );
      }
      if (node.nextNodeId && !tree.nodes[node.nextNodeId]) {
        errors.push(
          `Dialogue ${tree.id}:${nodeId} references missing nextNodeId ${node.nextNodeId}`
        );
      }
      for (const choice of node.choices ?? []) {
        if (choice.nextNodeId && !tree.nodes[choice.nextNodeId]) {
          errors.push(
            `Dialogue ${tree.id}:${nodeId} choice ${choice.id} references missing node ${choice.nextNodeId}`
          );
        }
      }
    }
  }

  for (const quest of catalog.quests) {
    if (questIds.has(quest.id)) {
      errors.push(`Duplicate quest id: ${quest.id}`);
    }
    questIds.add(quest.id);
    if (quest.objectives.length === 0) {
      errors.push(`Quest ${quest.id} must define at least one objective`);
    }
    if (quest.giverNpcId && !npcIds.has(quest.giverNpcId)) {
      errors.push(`Quest ${quest.id} references unknown giverNpcId ${quest.giverNpcId}`);
    }
    const objIds = new Set<string>();
    for (const obj of quest.objectives) {
      if (objIds.has(obj.id)) {
        errors.push(`Quest ${quest.id} has duplicate objective id ${obj.id}`);
      }
      objIds.add(obj.id);
      if (obj.targetNpcId && !npcIds.has(obj.targetNpcId)) {
        errors.push(
          `Quest ${quest.id}:${obj.id} references unknown targetNpcId ${obj.targetNpcId}`
        );
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors,
  };
}

export interface NarrativeNotification {
  readonly id: number;
  readonly kind: 'quest_started' | 'quest_completed' | 'objective_completed';
  readonly questId: string;
  readonly titleKey: string;
  readonly objectiveId?: string;
  readonly labelKey?: string;
}

export interface NarrativeActiveObjective {
  readonly questId: string;
  readonly questKind: QuestKind;
  readonly questTitleKey: string;
  readonly objective: EvaluatedObjective;
}

export interface NarrativeState {
  readonly flags: StoryFlagMap;
  readonly trackedQuestId: string | null;
  readonly activeDialogue: DialogueStepResult | null;
  readonly notification: NarrativeNotification | null;
  readonly notificationSeq: number;
}

export interface NarrativeSnapshot {
  readonly state: NarrativeState;
  readonly evaluatedQuests: readonly EvaluatedQuest[];
  readonly activeQuests: readonly EvaluatedQuest[];
  readonly completedQuests: readonly EvaluatedQuest[];
  readonly trackedQuest: EvaluatedQuest | null;
  readonly activeObjectives: readonly NarrativeActiveObjective[];
  readonly npcIndicators: Readonly<Record<string, NpcIndicatorState>>;
  readonly activeQuestCount: number;
  readonly completedQuestCount: number;
}

export type NarrativeAction =
  | {
      readonly type: 'HYDRATE';
      readonly flags: StoryFlagMap;
      readonly trackedQuestId?: string | null;
    }
  | { readonly type: 'RESET' }
  | { readonly type: 'DISPATCH_EVENT'; readonly event: QuestObjectiveEvent }
  | { readonly type: 'START_DIALOGUE'; readonly npcId: string }
  | { readonly type: 'ADVANCE_DIALOGUE'; readonly choiceId?: string }
  | { readonly type: 'CLOSE_DIALOGUE' }
  | { readonly type: 'SET_TRACKED_QUEST'; readonly questId: string | null }
  | { readonly type: 'DISMISS_NOTIFICATION' };

export function findNpcDef(catalog: NarrativeCatalog, npcId: string): NpcDef | null {
  return catalog.npcs.find((npc) => npc.id === npcId) ?? null;
}

function buildOutcomeNotification(
  catalog: NarrativeCatalog,
  currentSeq: number,
  outcome: Pick<
    NarrativeDispatchResult,
    'newlyStartedQuestIds' | 'newlyCompletedObjectiveIds' | 'newlyCompletedQuestIds'
  >
): NarrativeNotification | null {
  if (outcome.newlyCompletedQuestIds.length > 0) {
    const quest = catalog.quests.find((q) => q.id === outcome.newlyCompletedQuestIds[0]);
    if (quest) {
      return {
        id: currentSeq + 1,
        kind: 'quest_completed',
        questId: quest.id,
        titleKey: quest.titleKey,
      };
    }
  }
  if (outcome.newlyStartedQuestIds.length > 0) {
    const quest = catalog.quests.find((q) => q.id === outcome.newlyStartedQuestIds[0]);
    if (quest) {
      return {
        id: currentSeq + 1,
        kind: 'quest_started',
        questId: quest.id,
        titleKey: quest.titleKey,
      };
    }
  }
  if (outcome.newlyCompletedObjectiveIds.length > 0) {
    const targetObjId = outcome.newlyCompletedObjectiveIds[0];
    for (const quest of catalog.quests) {
      const obj = quest.objectives.find((o) => o.id === targetObjId);
      if (obj) {
        return {
          id: currentSeq + 1,
          kind: 'objective_completed',
          questId: quest.id,
          titleKey: quest.titleKey,
          objectiveId: obj.id,
          labelKey: obj.labelKey,
        };
      }
    }
  }
  return null;
}

function resolveNextTrackedId(
  catalog: NarrativeCatalog,
  flags: StoryFlagMap,
  preferredQuestId: string | null
): string | null {
  const evaluated = evaluateQuests(catalog, flags);
  return resolveTrackedQuest(evaluated, preferredQuestId)?.def.id ?? null;
}

export function createInitialNarrativeState(
  catalog: NarrativeCatalog,
  initialFlags: StoryFlagMap = {},
  preferredTrackedQuestId: string | null = null
): NarrativeState {
  const cleanFlags = sanitizeStoryFlagsMap(initialFlags);
  return {
    flags: cleanFlags,
    trackedQuestId: resolveNextTrackedId(catalog, cleanFlags, preferredTrackedQuestId),
    activeDialogue: null,
    notification: null,
    notificationSeq: 0,
  };
}

/**
 * Pure centralized reducer for the data-driven Aldea Brisa quest & dialogue engine.
 * Handles world events, branching NPC dialogues, tracked quest selection, save hydration,
 * and reset deterministically with zero side effects.
 */
export function reduceNarrativeState(
  catalog: NarrativeCatalog,
  state: NarrativeState,
  action: NarrativeAction
): NarrativeState {
  switch (action.type) {
    case 'RESET':
      return createInitialNarrativeState(catalog);

    case 'HYDRATE': {
      const cleanFlags = sanitizeStoryFlagsMap(action.flags);
      const preferred =
        action.trackedQuestId !== undefined
          ? action.trackedQuestId
          : state.trackedQuestId;
      return {
        flags: cleanFlags,
        trackedQuestId: resolveNextTrackedId(catalog, cleanFlags, preferred),
        activeDialogue: null,
        notification: null,
        notificationSeq: state.notificationSeq,
      };
    }

    case 'DISPATCH_EVENT': {
      const outcome = dispatchNarrativeEvent(catalog, state.flags, action.event);
      if (!outcome.changed) {
        return state;
      }
      const nextNotification = buildOutcomeNotification(
        catalog,
        state.notificationSeq,
        outcome
      );
      return {
        ...state,
        flags: outcome.flags,
        trackedQuestId: resolveNextTrackedId(
          catalog,
          outcome.flags,
          state.trackedQuestId
        ),
        notification: nextNotification ?? state.notification,
        notificationSeq: nextNotification ? nextNotification.id : state.notificationSeq,
      };
    }

    case 'START_DIALOGUE': {
      const started = startDialogueSession(catalog, action.npcId, state.flags);
      if (!started) {
        return state;
      }
      const nextNotification = started.changed
        ? buildOutcomeNotification(catalog, state.notificationSeq, started)
        : null;
      return {
        ...state,
        flags: started.flags,
        trackedQuestId: started.changed
          ? resolveNextTrackedId(catalog, started.flags, state.trackedQuestId)
          : state.trackedQuestId,
        activeDialogue: started.session && started.node ? started : null,
        notification: nextNotification ?? state.notification,
        notificationSeq: nextNotification ? nextNotification.id : state.notificationSeq,
      };
    }

    case 'ADVANCE_DIALOGUE': {
      if (!state.activeDialogue?.session) {
        return state;
      }
      const advanced = advanceDialogueSession(
        catalog,
        state.activeDialogue.session,
        state.flags,
        action.choiceId
      );
      const nextNotification = advanced.changed
        ? buildOutcomeNotification(catalog, state.notificationSeq, advanced)
        : null;
      return {
        ...state,
        flags: advanced.flags,
        trackedQuestId: advanced.changed
          ? resolveNextTrackedId(catalog, advanced.flags, state.trackedQuestId)
          : state.trackedQuestId,
        activeDialogue: advanced.session && advanced.node ? advanced : null,
        notification: nextNotification ?? state.notification,
        notificationSeq: nextNotification ? nextNotification.id : state.notificationSeq,
      };
    }

    case 'CLOSE_DIALOGUE':
      if (!state.activeDialogue) {
        return state;
      }
      return {
        ...state,
        activeDialogue: null,
      };

    case 'SET_TRACKED_QUEST': {
      const nextTrackedId = resolveNextTrackedId(catalog, state.flags, action.questId);
      if (nextTrackedId === state.trackedQuestId) {
        return state;
      }
      return {
        ...state,
        trackedQuestId: nextTrackedId,
      };
    }

    case 'DISMISS_NOTIFICATION':
      if (!state.notification) {
        return state;
      }
      return {
        ...state,
        notification: null,
      };
  }
}

export function selectNarrativeSnapshot(
  catalog: NarrativeCatalog,
  state: NarrativeState
): NarrativeSnapshot {
  const evaluatedQuests = evaluateQuests(catalog, state.flags);
  const activeQuests = evaluatedQuests.filter((q) => q.status === 'active');
  const completedQuests = evaluatedQuests.filter((q) => q.status === 'completed');
  const trackedQuest = resolveTrackedQuest(evaluatedQuests, state.trackedQuestId);

  const orderedActiveQuests = [...activeQuests].sort((a, b) => {
    if (trackedQuest) {
      if (a.def.id === trackedQuest.def.id) return -1;
      if (b.def.id === trackedQuest.def.id) return 1;
    }
    if (a.def.kind !== b.def.kind) {
      return a.def.kind === 'main' ? -1 : 1;
    }
    return 0;
  });

  const activeObjectives: NarrativeActiveObjective[] = [];
  for (const quest of orderedActiveQuests) {
    for (const objective of quest.objectives) {
      if (objective.unlocked && !objective.completed) {
        activeObjectives.push({
          questId: quest.def.id,
          questKind: quest.def.kind,
          questTitleKey: quest.def.titleKey,
          objective,
        });
      }
    }
  }

  const npcIndicators: Record<string, NpcIndicatorState> = {};
  for (const npc of catalog.npcs) {
    npcIndicators[npc.id] = computeNpcIndicatorState(catalog, npc.id, state.flags);
  }

  return {
    state,
    evaluatedQuests,
    activeQuests,
    completedQuests,
    trackedQuest,
    activeObjectives,
    npcIndicators,
    activeQuestCount: activeQuests.length,
    completedQuestCount: completedQuests.length,
  };
}
