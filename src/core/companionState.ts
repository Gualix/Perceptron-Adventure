/**
 * Pure Companion Progress & Team State Helpers — Stage E19.
 * Enforces canonical invariants: max 3 active companions, no duplicates,
 * level clamped 1..30, tokens >= 0, integrity 0..maxIntegrity.
 */

import {
  getCompanionSpecies,
  MAX_ACTIVE_COMPANIONS,
  MAX_COMPANION_LEVEL,
  type CompanionForm,
} from './companionCatalog';
import type { PrimaryAgentSlug } from './saveMigrations';

export interface CompanionProgressState {
  readonly id: PrimaryAgentSlug;
  readonly level: number;
  readonly xp: number;
  readonly form: CompanionForm;
  readonly currentIntegrity: number;
  readonly maxIntegrity: number;
  readonly currentTokens: number;
  readonly maxTokens: number;
  readonly bestLluviaScore: number;
}

export function computeMaxIntegrity(id: PrimaryAgentSlug, level: number): number {
  const species = getCompanionSpecies(id);
  const clampedLevel = Math.max(1, Math.min(MAX_COMPANION_LEVEL, Math.floor(level)));
  return species.baseIntegrity + (clampedLevel - 1) * species.integrityPerLevel;
}

export function xpRequiredForNextLevel(level: number): number {
  const clamped = Math.max(1, Math.min(MAX_COMPANION_LEVEL, Math.floor(level)));
  return 50 + (clamped - 1) * 25;
}

export function createInitialCompanionState(
  id: PrimaryAgentSlug = 'nimbo'
): CompanionProgressState {
  const species = getCompanionSpecies(id);
  const maxIntegrity = computeMaxIntegrity(id, 1);
  return {
    id: species.id,
    level: 1,
    xp: 0,
    form: 1,
    currentIntegrity: maxIntegrity,
    maxIntegrity,
    currentTokens: Math.max(0, Math.min(species.maxTokens, species.initialTokens)),
    maxTokens: species.maxTokens,
    bestLluviaScore: 0,
  };
}

export function sanitizeCompanionState(
  raw: unknown,
  fallbackId: PrimaryAgentSlug = 'nimbo'
): CompanionProgressState {
  const base = createInitialCompanionState(fallbackId);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return base;
  }
  const obj = raw as Record<string, unknown>;
  const id: PrimaryAgentSlug = obj.id === 'nimbo' ? 'nimbo' : fallbackId;
  const species = getCompanionSpecies(id);
  const rawLevel =
    typeof obj.level === 'number' && Number.isFinite(obj.level)
      ? Math.floor(obj.level)
      : 1;
  const level = Math.max(1, Math.min(MAX_COMPANION_LEVEL, rawLevel));
  const rawXp =
    typeof obj.xp === 'number' && Number.isFinite(obj.xp) ? Math.floor(obj.xp) : 0;
  const xp = Math.max(0, rawXp);
  const form: CompanionForm =
    obj.form === 1 || obj.form === 2 || obj.form === 3 ? obj.form : 1;
  const maxIntegrity = computeMaxIntegrity(id, level);
  const rawIntegrity =
    typeof obj.currentIntegrity === 'number' && Number.isFinite(obj.currentIntegrity)
      ? Math.floor(obj.currentIntegrity)
      : maxIntegrity;
  const currentIntegrity = Math.max(0, Math.min(maxIntegrity, rawIntegrity));
  const rawTokens =
    typeof obj.currentTokens === 'number' && Number.isFinite(obj.currentTokens)
      ? Math.floor(obj.currentTokens)
      : species.initialTokens;
  const currentTokens = Math.max(0, Math.min(species.maxTokens, rawTokens));
  const rawBest =
    typeof obj.bestLluviaScore === 'number' && Number.isFinite(obj.bestLluviaScore)
      ? Math.floor(obj.bestLluviaScore)
      : 0;

  return {
    id,
    level,
    xp,
    form,
    currentIntegrity,
    maxIntegrity,
    currentTokens,
    maxTokens: species.maxTokens,
    bestLluviaScore: Math.max(0, rawBest),
  };
}

export function awardCompanionXp(
  state: CompanionProgressState,
  gainedXp: number
): CompanionProgressState {
  const delta = Number.isFinite(gainedXp) ? Math.max(0, Math.floor(gainedXp)) : 0;
  if (delta === 0) {
    return state;
  }

  let level = state.level;
  let xp = state.xp + delta;

  while (level < MAX_COMPANION_LEVEL) {
    const needed = xpRequiredForNextLevel(level);
    if (xp < needed) {
      break;
    }
    xp -= needed;
    level += 1;
  }

  if (level >= MAX_COMPANION_LEVEL) {
    level = MAX_COMPANION_LEVEL;
  }

  const maxIntegrity = computeMaxIntegrity(state.id, level);
  const leveledUp = level > state.level;
  return {
    ...state,
    level,
    xp,
    maxIntegrity,
    currentIntegrity: leveledUp
      ? maxIntegrity
      : Math.min(maxIntegrity, state.currentIntegrity),
  };
}

export function recoverCompanionAtSafePoint(
  state: CompanionProgressState
): CompanionProgressState {
  const species = getCompanionSpecies(state.id);
  return {
    ...state,
    currentIntegrity: state.maxIntegrity,
    currentTokens: Math.max(
      state.currentTokens,
      Math.min(state.maxTokens, species.initialTokens)
    ),
  };
}

export function addActiveCompanion(
  activeIds: readonly PrimaryAgentSlug[],
  candidate: PrimaryAgentSlug
): readonly PrimaryAgentSlug[] {
  const deduped: PrimaryAgentSlug[] = [];
  for (const existing of activeIds) {
    if (!deduped.includes(existing) && deduped.length < MAX_ACTIVE_COMPANIONS) {
      deduped.push(existing);
    }
  }
  if (!deduped.includes(candidate) && deduped.length < MAX_ACTIVE_COMPANIONS) {
    deduped.push(candidate);
  }
  return deduped;
}
