/**
 * Pure Workshop Engine — Stage E20 (PLAN_MAESTRO §10 & §11).
 *
 * Implements:
 * - Two stations: Training Station (gameplay activity & active play-time progress, zero real-hour waits)
 *   and Recovery Station (restores integrity & processing tokens without companion loss).
 * - Workshop Modules (unlockable & toggleable enhancements, max 2 equipped).
 * - Strict canonical invariant: an agent currently training CANNOT be in the active team or enter combat.
 * - Anti-softlock safeguard while Nimbo is solo: short initial training, activity progress without active agent,
 *   and zero-penalty early withdrawal.
 *
 * Zero React/Three.js/DOM dependencies.
 */

import {
  addActiveCompanion,
  awardCompanionXp,
  recoverCompanionAtSafePoint,
  type CompanionProgressState,
} from './companionState';
import type { PrimaryAgentSlug } from './saveMigrations';

export type WorkshopModuleId = 'mod_signal_amp' | 'mod_calm_core' | 'mod_quick_sync';

export const MAX_EQUIPPED_WORKSHOP_MODULES = 2;
export const BASE_TRAINING_REQUIRED_POINTS = 2;
export const BASE_TRAINING_REQUIRED_PLAY_SECONDS = 30;
export const BASE_TRAINING_XP_REWARD = 35;

export interface WorkshopModuleDef {
  readonly id: WorkshopModuleId;
  readonly nameKey: string;
  readonly descriptionKey: string;
  readonly requiredCompletedSessions: number;
}

export const WORKSHOP_MODULES: readonly WorkshopModuleDef[] = [
  {
    id: 'mod_signal_amp',
    nameKey: 'workshop.modules.signalAmp.name',
    descriptionKey: 'workshop.modules.signalAmp.description',
    requiredCompletedSessions: 0,
  },
  {
    id: 'mod_calm_core',
    nameKey: 'workshop.modules.calmCore.name',
    descriptionKey: 'workshop.modules.calmCore.description',
    requiredCompletedSessions: 0,
  },
  {
    id: 'mod_quick_sync',
    nameKey: 'workshop.modules.quickSync.name',
    descriptionKey: 'workshop.modules.quickSync.description',
    requiredCompletedSessions: 1,
  },
] as const;

const VALID_MODULE_IDS = new Set<WorkshopModuleId>(WORKSHOP_MODULES.map((m) => m.id));

export interface TrainingSessionSlot {
  readonly agentId: PrimaryAgentSlug;
  readonly progressPoints: number;
  readonly requiredPoints: number;
  readonly activePlaySeconds: number;
  readonly requiredPlaySeconds: number;
  readonly xpReward: number;
  readonly completed: boolean;
}

export interface WorkshopState {
  readonly trainingSlot: TrainingSessionSlot | null;
  readonly recoveryCount: number;
  readonly completedSessions: number;
  readonly equippedModuleIds: readonly WorkshopModuleId[];
}

export function createInitialWorkshopState(): WorkshopState {
  return {
    trainingSlot: null,
    recoveryCount: 0,
    completedSessions: 0,
    equippedModuleIds: ['mod_signal_amp'],
  };
}

export function isAgentTraining(
  workshop: WorkshopState,
  agentId: PrimaryAgentSlug
): boolean {
  return workshop.trainingSlot?.agentId === agentId;
}

export function canAgentEnterCombat(
  agentId: PrimaryAgentSlug,
  workshop: WorkshopState
): boolean {
  return !isAgentTraining(workshop, agentId);
}

/**
 * Enforces canonical invariant: an agent in training can NEVER remain in activeAgentIds.
 */
export function syncActiveTeamWithWorkshop(
  activeAgentIds: readonly PrimaryAgentSlug[],
  workshop: WorkshopState
): readonly PrimaryAgentSlug[] {
  const trainingId = workshop.trainingSlot?.agentId ?? null;
  if (!trainingId) {
    return activeAgentIds;
  }
  return activeAgentIds.filter((id) => id !== trainingId);
}

export function isModuleUnlocked(
  workshop: WorkshopState,
  moduleId: WorkshopModuleId
): boolean {
  const def = WORKSHOP_MODULES.find((m) => m.id === moduleId);
  if (!def) {
    return false;
  }
  return workshop.completedSessions >= def.requiredCompletedSessions;
}

export function hasEquippedModule(
  workshop: WorkshopState,
  moduleId: WorkshopModuleId
): boolean {
  return workshop.equippedModuleIds.includes(moduleId);
}

export function assignAgentToTraining(
  workshop: WorkshopState,
  activeAgentIds: readonly PrimaryAgentSlug[],
  agentId: PrimaryAgentSlug
): {
  readonly ok: boolean;
  readonly reason?: 'STATION_OCCUPIED';
  readonly workshop: WorkshopState;
  readonly activeAgentIds: readonly PrimaryAgentSlug[];
} {
  if (workshop.trainingSlot !== null) {
    return {
      ok: false,
      reason: 'STATION_OCCUPIED',
      workshop,
      activeAgentIds: syncActiveTeamWithWorkshop(activeAgentIds, workshop),
    };
  }

  const quickSync = hasEquippedModule(workshop, 'mod_quick_sync');
  const signalAmp = hasEquippedModule(workshop, 'mod_signal_amp');

  const requiredPoints = quickSync
    ? Math.max(1, BASE_TRAINING_REQUIRED_POINTS - 1)
    : BASE_TRAINING_REQUIRED_POINTS;
  const requiredPlaySeconds = quickSync
    ? Math.max(15, BASE_TRAINING_REQUIRED_PLAY_SECONDS - 10)
    : BASE_TRAINING_REQUIRED_PLAY_SECONDS;
  const xpReward = BASE_TRAINING_XP_REWARD + (signalAmp ? 10 : 0);

  const nextWorkshop: WorkshopState = {
    ...workshop,
    trainingSlot: {
      agentId,
      progressPoints: 0,
      requiredPoints,
      activePlaySeconds: 0,
      requiredPlaySeconds,
      xpReward,
      completed: false,
    },
  };

  return {
    ok: true,
    workshop: nextWorkshop,
    activeAgentIds: syncActiveTeamWithWorkshop(activeAgentIds, nextWorkshop),
  };
}

export function advanceWorkshopByActivity(
  workshop: WorkshopState,
  points = 1
): WorkshopState {
  const slot = workshop.trainingSlot;
  if (!slot || slot.completed) {
    return workshop;
  }
  const delta = Number.isFinite(points) ? Math.max(0, Math.floor(points)) : 0;
  if (delta === 0) {
    return workshop;
  }
  const nextPoints = Math.min(slot.requiredPoints, slot.progressPoints + delta);
  const completed =
    nextPoints >= slot.requiredPoints ||
    slot.activePlaySeconds >= slot.requiredPlaySeconds;

  return {
    ...workshop,
    trainingSlot: {
      ...slot,
      progressPoints: nextPoints,
      completed,
    },
  };
}

export function advanceWorkshopByPlaySeconds(
  workshop: WorkshopState,
  deltaSeconds: number
): WorkshopState {
  const slot = workshop.trainingSlot;
  if (!slot || slot.completed) {
    return workshop;
  }
  const delta = Number.isFinite(deltaSeconds) ? Math.max(0, deltaSeconds) : 0;
  if (delta === 0) {
    return workshop;
  }
  const nextSeconds = Math.min(
    slot.requiredPlaySeconds,
    Number((slot.activePlaySeconds + delta).toFixed(2))
  );
  const completed =
    nextSeconds >= slot.requiredPlaySeconds || slot.progressPoints >= slot.requiredPoints;

  return {
    ...workshop,
    trainingSlot: {
      ...slot,
      activePlaySeconds: nextSeconds,
      completed,
    },
  };
}

export function computeTrainingProgressPct(slot: TrainingSessionSlot | null): number {
  if (!slot) {
    return 0;
  }
  if (slot.completed) {
    return 100;
  }
  const byActivity = slot.progressPoints / Math.max(1, slot.requiredPoints);
  const byTime = slot.activePlaySeconds / Math.max(1, slot.requiredPlaySeconds);
  return Math.min(100, Math.round(Math.max(byActivity, byTime) * 100));
}

export function claimTrainingReward(
  workshop: WorkshopState,
  companion: CompanionProgressState,
  activeAgentIds: readonly PrimaryAgentSlug[]
): {
  readonly ok: boolean;
  readonly xpAwarded: number;
  readonly workshop: WorkshopState;
  readonly companion: CompanionProgressState;
  readonly activeAgentIds: readonly PrimaryAgentSlug[];
} {
  const slot = workshop.trainingSlot;
  if (!slot || !slot.completed || slot.agentId !== companion.id) {
    return {
      ok: false,
      xpAwarded: 0,
      workshop,
      companion,
      activeAgentIds,
    };
  }

  const leveled = awardCompanionXp(companion, slot.xpReward);
  const recovered = recoverCompanionAtSafePoint(leveled);
  const nextWorkshop: WorkshopState = {
    ...workshop,
    trainingSlot: null,
    completedSessions: workshop.completedSessions + 1,
  };

  return {
    ok: true,
    xpAwarded: slot.xpReward,
    workshop: nextWorkshop,
    companion: recovered,
    activeAgentIds: addActiveCompanion(activeAgentIds, companion.id),
  };
}

/**
 * Early withdrawal without penalty or companion loss (anti-softlock guarantee).
 */
export function cancelTrainingWithoutLoss(
  workshop: WorkshopState,
  activeAgentIds: readonly PrimaryAgentSlug[]
): {
  readonly workshop: WorkshopState;
  readonly activeAgentIds: readonly PrimaryAgentSlug[];
} {
  const slot = workshop.trainingSlot;
  if (!slot) {
    return { workshop, activeAgentIds };
  }
  return {
    workshop: {
      ...workshop,
      trainingSlot: null,
    },
    activeAgentIds: addActiveCompanion(activeAgentIds, slot.agentId),
  };
}

export function runRecoveryStation(
  workshop: WorkshopState,
  companion: CompanionProgressState
): {
  readonly workshop: WorkshopState;
  readonly companion: CompanionProgressState;
} {
  const baseRecovered = recoverCompanionAtSafePoint(companion);
  const calmCore = hasEquippedModule(workshop, 'mod_calm_core');
  const recovered: CompanionProgressState = {
    ...baseRecovered,
    currentIntegrity: baseRecovered.maxIntegrity,
    currentTokens: calmCore ? baseRecovered.maxTokens : baseRecovered.currentTokens,
  };

  return {
    workshop: {
      ...workshop,
      recoveryCount: workshop.recoveryCount + 1,
    },
    companion: recovered,
  };
}

export function toggleWorkshopModule(
  workshop: WorkshopState,
  moduleId: WorkshopModuleId
): WorkshopState {
  if (!VALID_MODULE_IDS.has(moduleId) || !isModuleUnlocked(workshop, moduleId)) {
    return workshop;
  }
  const already = workshop.equippedModuleIds.includes(moduleId);
  if (already) {
    return {
      ...workshop,
      equippedModuleIds: workshop.equippedModuleIds.filter((id) => id !== moduleId),
    };
  }
  const next = [...workshop.equippedModuleIds, moduleId].slice(
    -MAX_EQUIPPED_WORKSHOP_MODULES
  );
  return {
    ...workshop,
    equippedModuleIds: next,
  };
}

export function sanitizeWorkshopState(raw: unknown): WorkshopState {
  const base = createInitialWorkshopState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return base;
  }
  const obj = raw as Record<string, unknown>;
  const recoveryCount =
    typeof obj.recoveryCount === 'number' && Number.isFinite(obj.recoveryCount)
      ? Math.max(0, Math.floor(obj.recoveryCount))
      : 0;
  const completedSessions =
    typeof obj.completedSessions === 'number' && Number.isFinite(obj.completedSessions)
      ? Math.max(0, Math.floor(obj.completedSessions))
      : 0;

  const equippedModuleIds: WorkshopModuleId[] = [];
  if (Array.isArray(obj.equippedModuleIds)) {
    for (const entry of obj.equippedModuleIds) {
      if (
        typeof entry === 'string' &&
        VALID_MODULE_IDS.has(entry as WorkshopModuleId) &&
        !equippedModuleIds.includes(entry as WorkshopModuleId)
      ) {
        const def = WORKSHOP_MODULES.find((m) => m.id === entry);
        if (def && completedSessions >= def.requiredCompletedSessions) {
          equippedModuleIds.push(entry as WorkshopModuleId);
          if (equippedModuleIds.length >= MAX_EQUIPPED_WORKSHOP_MODULES) {
            break;
          }
        }
      }
    }
  } else {
    equippedModuleIds.push(...base.equippedModuleIds);
  }

  let trainingSlot: TrainingSessionSlot | null = null;
  if (
    obj.trainingSlot &&
    typeof obj.trainingSlot === 'object' &&
    !Array.isArray(obj.trainingSlot)
  ) {
    const rawSlot = obj.trainingSlot as Record<string, unknown>;
    const validAgents = new Set<PrimaryAgentSlug>([
      'nimbo',
      'pixel',
      'vector',
      'crono',
      'lumo',
      'nodo',
      'prisma',
    ]);
    if (
      typeof rawSlot.agentId === 'string' &&
      validAgents.has(rawSlot.agentId as PrimaryAgentSlug)
    ) {
      const slotAgentId = rawSlot.agentId as PrimaryAgentSlug;
      const requiredPoints =
        typeof rawSlot.requiredPoints === 'number' &&
        Number.isFinite(rawSlot.requiredPoints)
          ? Math.max(1, Math.min(10, Math.floor(rawSlot.requiredPoints)))
          : BASE_TRAINING_REQUIRED_POINTS;
      const progressPoints =
        typeof rawSlot.progressPoints === 'number' &&
        Number.isFinite(rawSlot.progressPoints)
          ? Math.max(0, Math.min(requiredPoints, Math.floor(rawSlot.progressPoints)))
          : 0;
      const requiredPlaySeconds =
        typeof rawSlot.requiredPlaySeconds === 'number' &&
        Number.isFinite(rawSlot.requiredPlaySeconds)
          ? Math.max(10, Math.min(300, Math.floor(rawSlot.requiredPlaySeconds)))
          : BASE_TRAINING_REQUIRED_PLAY_SECONDS;
      const activePlaySeconds =
        typeof rawSlot.activePlaySeconds === 'number' &&
        Number.isFinite(rawSlot.activePlaySeconds)
          ? Math.max(0, Math.min(requiredPlaySeconds, rawSlot.activePlaySeconds))
          : 0;
      const xpReward =
        typeof rawSlot.xpReward === 'number' && Number.isFinite(rawSlot.xpReward)
          ? Math.max(10, Math.min(200, Math.floor(rawSlot.xpReward)))
          : BASE_TRAINING_XP_REWARD;
      const completed =
        Boolean(rawSlot.completed) ||
        progressPoints >= requiredPoints ||
        activePlaySeconds >= requiredPlaySeconds;

      trainingSlot = {
        agentId: slotAgentId,
        progressPoints,
        requiredPoints,
        activePlaySeconds,
        requiredPlaySeconds,
        xpReward,
        completed,
      };
    }
  }

  return {
    trainingSlot,
    recoveryCount,
    completedSessions,
    equippedModuleIds,
  };
}
