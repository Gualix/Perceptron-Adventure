/**
 * Pure Team Roster, Isolation & Synergy Engine — Stage E22 (PLAN_MAESTRO §10 & §11).
 *
 * Enforces canonical invariants:
 * - Strict isolation of progression state per companion.
 * - Maximum 3 active companions simultaneously (rejects 4th active).
 * - Zero duplicate entries in recruited or active lists.
 * - Any agent currently training in the Workshop is excluded from activeTeamIds.
 * - Evaluates active domain combinations (synergies), starting with "Claridad Visual" (Nimbo + Pixel).
 */

import {
  COMPANION_CATALOG,
  MAX_ACTIVE_COMPANIONS,
  type CompanionDomain,
} from './companionCatalog';
import {
  createInitialCompanionState,
  sanitizeCompanionState,
  type CompanionProgressState,
} from './companionState';
import type { PrimaryAgentSlug } from './saveMigrations';
import { isAgentTraining, type WorkshopState } from './workshopEngine';

export type TeamSynergyId =
  'claridad_visual' | 'impulso_predictivo' | 'circuito_razonado' | 'sintesis_aprendizaje';

export interface TeamSynergyDef {
  readonly id: TeamSynergyId;
  readonly nameKey: string;
  readonly descriptionKey: string;
  readonly requiredDomains: readonly CompanionDomain[];
  readonly bonusStartTokens: number;
  readonly pierceDamageMultiplier: number;
}

export const TEAM_SYNERGY_CATALOG: readonly TeamSynergyDef[] = [
  {
    id: 'claridad_visual',
    nameKey: 'e22.synergies.claridadVisual.name',
    descriptionKey: 'e22.synergies.claridadVisual.description',
    requiredDomains: ['information', 'perception'],
    bonusStartTokens: 1,
    pierceDamageMultiplier: 1.15,
  },
  {
    id: 'impulso_predictivo',
    nameKey: 'e23.synergies.impulsoPredictivo.name',
    descriptionKey: 'e23.synergies.impulsoPredictivo.description',
    requiredDomains: ['action', 'memory'],
    bonusStartTokens: 1,
    pierceDamageMultiplier: 1.15,
  },
  {
    id: 'circuito_razonado',
    nameKey: 'e23.synergies.circuitoRazonado.name',
    descriptionKey: 'e23.synergies.circuitoRazonado.description',
    requiredDomains: ['energy', 'reasoning'],
    bonusStartTokens: 1,
    pierceDamageMultiplier: 1.15,
  },
  {
    id: 'sintesis_aprendizaje',
    nameKey: 'e23.synergies.sintesisAprendizaje.name',
    descriptionKey: 'e23.synergies.sintesisAprendizaje.description',
    requiredDomains: ['learning', 'information'],
    bonusStartTokens: 1,
    pierceDamageMultiplier: 1.2,
  },
] as const;

export interface TeamRosterState {
  readonly recruitedIds: readonly PrimaryAgentSlug[];
  readonly activeTeamIds: readonly PrimaryAgentSlug[];
  readonly companions: Readonly<
    Partial<Record<PrimaryAgentSlug, CompanionProgressState>>
  >;
}

export type TeamMutationReason =
  'TEAM_FULL' | 'ALREADY_ACTIVE' | 'NOT_RECRUITED' | 'AGENT_TRAINING' | 'UNKNOWN_AGENT';

const VALID_SLUGS = new Set<PrimaryAgentSlug>([
  'nimbo',
  'pixel',
  'vector',
  'crono',
  'lumo',
  'nodo',
  'prisma',
]);

export function createInitialTeamRoster(
  initialNimbo?: CompanionProgressState
): TeamRosterState {
  const nimbo = initialNimbo
    ? sanitizeCompanionState(initialNimbo, 'nimbo')
    : createInitialCompanionState('nimbo');
  return {
    recruitedIds: ['nimbo'],
    activeTeamIds: ['nimbo'],
    companions: {
      nimbo,
    },
  };
}

export function getCompanionFromRoster(
  roster: TeamRosterState,
  id: PrimaryAgentSlug
): CompanionProgressState {
  return roster.companions[id] ?? createInitialCompanionState(id);
}

export function getActiveCompanions(
  roster: TeamRosterState
): readonly CompanionProgressState[] {
  return roster.activeTeamIds.map((id) => getCompanionFromRoster(roster, id));
}

export function syncTeamRosterWithWorkshop(
  roster: TeamRosterState,
  workshop?: WorkshopState | null
): TeamRosterState {
  const dedupRecruited: PrimaryAgentSlug[] = [];
  for (const id of roster.recruitedIds) {
    if (VALID_SLUGS.has(id) && !dedupRecruited.includes(id)) {
      dedupRecruited.push(id);
    }
  }

  const dedupActive: PrimaryAgentSlug[] = [];
  for (const id of roster.activeTeamIds) {
    if (
      dedupRecruited.includes(id) &&
      !dedupActive.includes(id) &&
      (!workshop || !isAgentTraining(workshop, id)) &&
      dedupActive.length < MAX_ACTIVE_COMPANIONS
    ) {
      dedupActive.push(id);
    }
  }

  const companions: Partial<Record<PrimaryAgentSlug, CompanionProgressState>> = {
    ...roster.companions,
  };
  for (const id of dedupRecruited) {
    if (!companions[id]) {
      companions[id] = createInitialCompanionState(id);
    }
  }

  return {
    recruitedIds: dedupRecruited,
    activeTeamIds: dedupActive,
    companions,
  };
}

export function recruitCompanion(
  roster: TeamRosterState,
  agentId: PrimaryAgentSlug,
  workshop?: WorkshopState | null
): {
  readonly ok: boolean;
  readonly alreadyRecruited: boolean;
  readonly roster: TeamRosterState;
} {
  if (!VALID_SLUGS.has(agentId)) {
    return { ok: false, alreadyRecruited: false, roster };
  }
  const alreadyRecruited = roster.recruitedIds.includes(agentId);
  const recruitedIds = alreadyRecruited
    ? roster.recruitedIds
    : [...roster.recruitedIds, agentId];

  const companions: Partial<Record<PrimaryAgentSlug, CompanionProgressState>> = {
    ...roster.companions,
    [agentId]: roster.companions[agentId] ?? createInitialCompanionState(agentId),
  };

  let activeTeamIds = roster.activeTeamIds;
  const canAutoActivate =
    !activeTeamIds.includes(agentId) &&
    activeTeamIds.length < MAX_ACTIVE_COMPANIONS &&
    (!workshop || !isAgentTraining(workshop, agentId));
  if (canAutoActivate) {
    activeTeamIds = [...activeTeamIds, agentId];
  }

  return {
    ok: true,
    alreadyRecruited,
    roster: syncTeamRosterWithWorkshop(
      { recruitedIds, activeTeamIds, companions },
      workshop
    ),
  };
}

export function activateCompanion(
  roster: TeamRosterState,
  agentId: PrimaryAgentSlug,
  workshop?: WorkshopState | null
): {
  readonly ok: boolean;
  readonly reason?: TeamMutationReason;
  readonly roster: TeamRosterState;
} {
  if (!VALID_SLUGS.has(agentId)) {
    return { ok: false, reason: 'UNKNOWN_AGENT', roster };
  }
  if (!roster.recruitedIds.includes(agentId)) {
    return { ok: false, reason: 'NOT_RECRUITED', roster };
  }
  if (workshop && isAgentTraining(workshop, agentId)) {
    return { ok: false, reason: 'AGENT_TRAINING', roster };
  }
  if (roster.activeTeamIds.includes(agentId)) {
    return { ok: false, reason: 'ALREADY_ACTIVE', roster };
  }
  if (roster.activeTeamIds.length >= MAX_ACTIVE_COMPANIONS) {
    return { ok: false, reason: 'TEAM_FULL', roster };
  }

  return {
    ok: true,
    roster: syncTeamRosterWithWorkshop(
      {
        ...roster,
        activeTeamIds: [...roster.activeTeamIds, agentId],
      },
      workshop
    ),
  };
}

export function deactivateCompanion(
  roster: TeamRosterState,
  agentId: PrimaryAgentSlug
): TeamRosterState {
  if (!roster.activeTeamIds.includes(agentId)) {
    return roster;
  }
  return {
    ...roster,
    activeTeamIds: roster.activeTeamIds.filter((id) => id !== agentId),
  };
}

/**
 * Updates one companion's state in strict isolation (never mutates sibling companions).
 */
export function updateCompanionInRoster(
  roster: TeamRosterState,
  updated: CompanionProgressState
): TeamRosterState {
  const recruitedIds = roster.recruitedIds.includes(updated.id)
    ? roster.recruitedIds
    : [...roster.recruitedIds, updated.id];
  return {
    ...roster,
    recruitedIds,
    companions: {
      ...roster.companions,
      [updated.id]: updated,
    },
  };
}

export function evaluateTeamSynergies(
  activeTeamIds: readonly PrimaryAgentSlug[]
): readonly TeamSynergyDef[] {
  const activeDomains = new Set<CompanionDomain>();
  for (const id of activeTeamIds) {
    const species = COMPANION_CATALOG[id];
    if (species) {
      activeDomains.add(species.domain);
    }
  }
  return TEAM_SYNERGY_CATALOG.filter((syn) =>
    syn.requiredDomains.every((dom) => activeDomains.has(dom))
  );
}

/**
 * Backward-compatible migrator from E19–E21 (single nimboState) into E22 TeamRosterState.
 */
export function sanitizeTeamRoster(
  raw: unknown,
  fallbackNimbo?: CompanionProgressState,
  workshop?: WorkshopState | null
): TeamRosterState {
  const base = createInitialTeamRoster(fallbackNimbo);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return syncTeamRosterWithWorkshop(base, workshop);
  }
  const obj = raw as Record<string, unknown>;

  const recruitedIds: PrimaryAgentSlug[] = [];
  if (Array.isArray(obj.recruitedIds)) {
    for (const entry of obj.recruitedIds) {
      if (
        typeof entry === 'string' &&
        VALID_SLUGS.has(entry as PrimaryAgentSlug) &&
        !recruitedIds.includes(entry as PrimaryAgentSlug)
      ) {
        recruitedIds.push(entry as PrimaryAgentSlug);
      }
    }
  }
  if (recruitedIds.length === 0) {
    recruitedIds.push('nimbo');
  }

  const companions: Partial<Record<PrimaryAgentSlug, CompanionProgressState>> = {};
  const rawCompanions =
    obj.companions && typeof obj.companions === 'object' && !Array.isArray(obj.companions)
      ? (obj.companions as Record<string, unknown>)
      : {};

  for (const id of recruitedIds) {
    const rawComp = rawCompanions[id];
    if (rawComp) {
      companions[id] = sanitizeCompanionState(rawComp, id);
    } else if (id === 'nimbo' && fallbackNimbo) {
      companions[id] = sanitizeCompanionState(fallbackNimbo, 'nimbo');
    } else {
      companions[id] = createInitialCompanionState(id);
    }
  }

  const activeTeamIds: PrimaryAgentSlug[] = [];
  if (Array.isArray(obj.activeTeamIds)) {
    for (const entry of obj.activeTeamIds) {
      if (
        typeof entry === 'string' &&
        recruitedIds.includes(entry as PrimaryAgentSlug) &&
        !activeTeamIds.includes(entry as PrimaryAgentSlug) &&
        activeTeamIds.length < MAX_ACTIVE_COMPANIONS
      ) {
        activeTeamIds.push(entry as PrimaryAgentSlug);
      }
    }
  } else {
    activeTeamIds.push(...recruitedIds.slice(0, MAX_ACTIVE_COMPANIONS));
  }

  return syncTeamRosterWithWorkshop(
    { recruitedIds, activeTeamIds, companions },
    workshop
  );
}
