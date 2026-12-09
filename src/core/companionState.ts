/**
 * Pure Companion Progress, Certifications & Team State Helpers — Stages E19 & E21.
 *
 * Enforces canonical invariants:
 * - Levels strictly clamped 1..30.
 * - Certifications at 10->11 (Tier 1: Especialista) and 20->21 (Tier 2: Maestro).
 * - Pending XP accumulates without loss while awaiting certification; form stays capped until approved.
 * - Equipped functions strictly bounded to 3 / 4 / 5 by form.
 * - Max 3 active companions, no duplicates, tokens >= 0, integrity 0..maxIntegrity.
 */

import {
  COMPANION_CATALOG,
  EQUIPPED_FUNCTIONS_BY_FORM,
  getCompanionSpecies,
  getDefaultEquippedFunctionIds,
  getUnlockedFunctionsForCompanion,
  MAX_ACTIVE_COMPANIONS,
  MAX_COMPANION_LEVEL,
  type CertificationTier,
  type CompanionForm,
} from './companionCatalog';
import type { PrimaryAgentSlug } from './saveMigrations';

export interface CompanionProgressState {
  readonly id: PrimaryAgentSlug;
  readonly level: number;
  readonly xp: number;
  readonly pendingXp: number;
  readonly form: CompanionForm;
  readonly certificationsApproved: readonly CertificationTier[];
  readonly equippedFunctionIds: readonly string[];
  readonly currentIntegrity: number;
  readonly maxIntegrity: number;
  readonly currentTokens: number;
  readonly maxTokens: number;
  readonly bestLluviaScore: number;
}

export function getAllowedLevelCap(
  certificationsApproved: readonly CertificationTier[]
): number {
  if (certificationsApproved.includes(1) && certificationsApproved.includes(2)) {
    return MAX_COMPANION_LEVEL;
  }
  if (certificationsApproved.includes(1)) {
    return 20;
  }
  return 10;
}

export function getMaxFormForCertifications(
  certificationsApproved: readonly CertificationTier[]
): CompanionForm {
  if (certificationsApproved.includes(1) && certificationsApproved.includes(2)) {
    return 3;
  }
  if (certificationsApproved.includes(1)) {
    return 2;
  }
  return 1;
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
    pendingXp: 0,
    form: 1,
    certificationsApproved: [],
    equippedFunctionIds: getDefaultEquippedFunctionIds(species.id, 1, 1),
    currentIntegrity: maxIntegrity,
    maxIntegrity,
    currentTokens: Math.max(0, Math.min(species.maxTokens, species.initialTokens)),
    maxTokens: species.maxTokens,
    bestLluviaScore: 0,
  };
}

function sanitizeCertifications(raw: unknown): readonly CertificationTier[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const has1 = raw.includes(1);
  const has2 = has1 && raw.includes(2);
  if (has1 && has2) return [1, 2];
  if (has1) return [1];
  return [];
}

function sanitizeEquippedFunctionIds(
  id: PrimaryAgentSlug,
  level: number,
  form: CompanionForm,
  raw: unknown
): readonly string[] {
  const limit = EQUIPPED_FUNCTIONS_BY_FORM[form];
  const unlocked = getUnlockedFunctionsForCompanion(id, level, form);
  const unlockedSet = new Set(unlocked.map((fn) => fn.id));

  if (!Array.isArray(raw)) {
    return getDefaultEquippedFunctionIds(id, level, form);
  }

  const valid: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && unlockedSet.has(item) && !valid.includes(item)) {
      valid.push(item);
      if (valid.length >= limit) {
        break;
      }
    }
  }

  return valid.length > 0 ? valid : getDefaultEquippedFunctionIds(id, level, form);
}

/**
 * Retrocompatible sanitizer/migrator for E19/E20/E21 companion snapshots.
 */
export function sanitizeCompanionState(
  raw: unknown,
  fallbackId: PrimaryAgentSlug = 'nimbo'
): CompanionProgressState {
  const base = createInitialCompanionState(fallbackId);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return base;
  }
  const obj = raw as Record<string, unknown>;
  const id: PrimaryAgentSlug =
    typeof obj.id === 'string' && obj.id in COMPANION_CATALOG
      ? (obj.id as PrimaryAgentSlug)
      : fallbackId;
  const species = getCompanionSpecies(id);

  // Infer certifications if migrating a legacy pre-E21 snapshot that already had level > 10 or form > 1
  let certificationsApproved = sanitizeCertifications(obj.certificationsApproved);
  const rawLevel =
    typeof obj.level === 'number' && Number.isFinite(obj.level)
      ? Math.floor(obj.level)
      : 1;
  const rawForm: CompanionForm =
    obj.form === 1 || obj.form === 2 || obj.form === 3 ? obj.form : 1;

  if (obj.certificationsApproved === undefined) {
    if (rawLevel > 20 || rawForm === 3) {
      certificationsApproved = [1, 2];
    } else if (rawLevel > 10 || rawForm === 2) {
      certificationsApproved = [1];
    }
  }

  const allowedCap = getAllowedLevelCap(certificationsApproved);
  const maxForm = getMaxFormForCertifications(certificationsApproved);
  const level = Math.max(1, Math.min(allowedCap, rawLevel));
  const form: CompanionForm = Math.min(rawForm, maxForm) as CompanionForm;

  const rawXp =
    typeof obj.xp === 'number' && Number.isFinite(obj.xp) ? Math.floor(obj.xp) : 0;
  const xp = Math.max(0, rawXp);
  const rawPendingXp =
    typeof obj.pendingXp === 'number' && Number.isFinite(obj.pendingXp)
      ? Math.floor(obj.pendingXp)
      : 0;
  const pendingXp = Math.max(0, rawPendingXp);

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
  const equippedFunctionIds = sanitizeEquippedFunctionIds(
    id,
    level,
    form,
    obj.equippedFunctionIds
  );

  return {
    id,
    level,
    xp,
    pendingXp,
    form,
    certificationsApproved,
    equippedFunctionIds,
    currentIntegrity,
    maxIntegrity,
    currentTokens,
    maxTokens: species.maxTokens,
    bestLluviaScore: Math.max(0, rawBest),
  };
}

/**
 * Awards XP while strictly enforcing certification gates (10->11 and 20->21)
 * and level cap 30. Excess XP at a certification cap is preserved in `pendingXp` with zero loss.
 */
export function awardCompanionXp(
  state: CompanionProgressState,
  gainedXp: number
): CompanionProgressState {
  const delta = Number.isFinite(gainedXp) ? Math.max(0, Math.floor(gainedXp)) : 0;
  if (delta === 0) {
    return state;
  }

  const levelCap = getAllowedLevelCap(state.certificationsApproved);
  let level = Math.min(levelCap, state.level);
  let xp = state.xp + delta;
  let pendingXp = state.pendingXp;

  while (level < levelCap) {
    const needed = xpRequiredForNextLevel(level);
    if (xp < needed) {
      break;
    }
    xp -= needed;
    level += 1;
  }

  if (level >= levelCap) {
    if (levelCap < MAX_COMPANION_LEVEL) {
      // Preserve overflow XP without loss until certification is approved
      pendingXp += xp;
      xp = 0;
    } else {
      // Max canonical level 30 reached
      level = MAX_COMPANION_LEVEL;
      xp = 0;
      pendingXp = 0;
    }
  }

  const maxIntegrity = computeMaxIntegrity(state.id, level);
  const leveledUp = level > state.level;
  return {
    ...state,
    level,
    xp,
    pendingXp,
    maxIntegrity,
    currentIntegrity: leveledUp
      ? maxIntegrity
      : Math.min(maxIntegrity, state.currentIntegrity),
  };
}

/**
 * Returns which certification tier (1 or 2) is currently available to attempt, or null.
 */
export function getAvailableCertification(
  state: CompanionProgressState
): CertificationTier | null {
  if (state.level >= 10 && !state.certificationsApproved.includes(1)) {
    return 1;
  }
  if (
    state.level >= 20 &&
    state.certificationsApproved.includes(1) &&
    !state.certificationsApproved.includes(2)
  ) {
    return 2;
  }
  return null;
}

/**
 * Approves certification tier 1 (10->11, Núcleo -> Especialista, 4 slots) or
 * tier 2 (20->21, Especialista -> Maestro, 5 slots), releasing all accumulated pendingXp
 * and auto-equipping newly unlocked form functions up to the new slot cap.
 */
export function approveCertification(
  state: CompanionProgressState,
  tier: CertificationTier
): {
  readonly ok: boolean;
  readonly reason?: 'NOT_ELIGIBLE';
  readonly companion: CompanionProgressState;
} {
  const available = getAvailableCertification(state);
  if (available !== tier) {
    return {
      ok: false,
      reason: 'NOT_ELIGIBLE',
      companion: state,
    };
  }

  const nextCerts: readonly CertificationTier[] = tier === 1 ? [1] : [1, 2];
  const nextForm: CompanionForm = tier === 1 ? 2 : 3;
  const releasedPending = state.pendingXp;

  // Apply certification and immediately advance at least to level 11 / 21 if enough pending XP,
  // or award a certification milestone boost so the agent cleanly crosses the gate (10->11 / 20->21).
  const minGateXp = xpRequiredForNextLevel(state.level);
  const totalXpToApply = Math.max(releasedPending, minGateXp);

  const preAwardState: CompanionProgressState = {
    ...state,
    form: nextForm,
    certificationsApproved: nextCerts,
    pendingXp: 0,
  };

  const evolved = awardCompanionXp(preAwardState, totalXpToApply);

  // Auto-equip newly unlocked signature form functions first, then any remaining unlocked up to slotLimit (4 or 5)
  const slotLimit = EQUIPPED_FUNCTIONS_BY_FORM[evolved.form];
  const unlocked = getUnlockedFunctionsForCompanion(
    evolved.id,
    evolved.level,
    evolved.form
  );
  const prioritized = [
    ...unlocked.filter((fn) => fn.requiredForm === evolved.form),
    ...unlocked.filter((fn) => fn.requiredForm < evolved.form),
  ];
  const nextEquipped = [...evolved.equippedFunctionIds];
  for (const fn of prioritized) {
    if (nextEquipped.length >= slotLimit) {
      break;
    }
    if (!nextEquipped.includes(fn.id)) {
      nextEquipped.push(fn.id);
    }
  }

  return {
    ok: true,
    companion: {
      ...evolved,
      equippedFunctionIds: nextEquipped.slice(0, slotLimit),
      currentIntegrity: evolved.maxIntegrity,
    },
  };
}

/**
 * Toggles an unlocked function in/out of the companion's equipped loadout
 * while strictly enforcing [1 .. EQUIPPED_FUNCTIONS_BY_FORM[form]].
 */
export function toggleEquippedFunction(
  state: CompanionProgressState,
  functionId: string
): CompanionProgressState {
  const unlocked = getUnlockedFunctionsForCompanion(state.id, state.level, state.form);
  if (!unlocked.some((fn) => fn.id === functionId)) {
    return state;
  }

  const limit = EQUIPPED_FUNCTIONS_BY_FORM[state.form];
  const isEquipped = state.equippedFunctionIds.includes(functionId);

  if (isEquipped) {
    if (state.equippedFunctionIds.length <= 1) {
      return state;
    }
    return {
      ...state,
      equippedFunctionIds: state.equippedFunctionIds.filter((id) => id !== functionId),
    };
  }

  if (state.equippedFunctionIds.length >= limit) {
    return state;
  }

  return {
    ...state,
    equippedFunctionIds: [...state.equippedFunctionIds, functionId],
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
