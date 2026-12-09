/**
 * Pure Deterministic Turn-Based Combat Engine — Stage E19 (PLAN_MAESTRO §11).
 *
 * Canonical state machine:
 *   inicio -> seleccion_funcion -> validacion -> resolucion -> reaccion_eco -> fin_turno -> exito | fallo
 *
 * Zero React/Three.js/DOM dependencies. Fully reproducible via controllable RNG seed.
 * Defeat is always recoverable: returns player to safe point and never deletes companions.
 */

import { resolveEquippedFunctions, type CompanionFunctionDef } from './companionCatalog';
import {
  awardCompanionXp,
  recoverCompanionAtSafePoint,
  type CompanionProgressState,
} from './companionState';
import type { PrimaryAgentSlug } from './saveMigrations';
import { evaluateTeamSynergies, type TeamSynergyDef } from './teamEngine';

export type CombatPhase =
  | 'inicio'
  | 'seleccion_funcion'
  | 'validacion'
  | 'resolucion'
  | 'reaccion_eco'
  | 'fin_turno'
  | 'exito'
  | 'fallo';

export type CombatValidationErrorCode =
  'INVALID_PHASE' | 'UNKNOWN_FUNCTION' | 'INSUFFICIENT_TOKENS' | 'FUNCTION_ON_COOLDOWN';

export interface EcoMoveDef {
  readonly id: string;
  readonly nameKey: string;
  readonly baseDamage: number;
  readonly tokenDrain: number;
}

export interface EcoEncounterDef {
  readonly id: string;
  readonly nameKey: string;
  readonly subtitleKey: string;
  readonly maxIntegrity: number;
  readonly xpReward: number;
  readonly safePointOnDefeat: string;
  readonly moves: readonly EcoMoveDef[];
}

export const FIRST_ECO_ENCOUNTER: EcoEncounterDef = {
  id: 'eco_ruido_cristal',
  nameKey: 'combat.encounters.ecoRuido.name',
  subtitleKey: 'combat.encounters.ecoRuido.subtitle',
  maxIntegrity: 96,
  xpReward: 40,
  safePointOnDefeat: 'faro_red_raiz',
  moves: [
    {
      id: 'eco_pulso_estatico',
      nameKey: 'combat.ecoMoves.staticPulse',
      baseDamage: 14,
      tokenDrain: 0,
    },
    {
      id: 'eco_eco_distorsion',
      nameKey: 'combat.ecoMoves.distortionWave',
      baseDamage: 19,
      tokenDrain: 1,
    },
  ],
};

export const ECO_ESPEJISMO_DATOS: EcoEncounterDef = {
  id: 'eco_espejismo_datos',
  nameKey: 'e22.combat.ecoEspejismo.name',
  subtitleKey: 'e22.combat.ecoEspejismo.subtitle',
  maxIntegrity: 128,
  xpReward: 55,
  safePointOnDefeat: 'bosque_datos_entrada',
  moves: [
    {
      id: 'eco_espejismo_reflejo',
      nameKey: 'e22.combat.ecoMoves.mirrorGlare',
      baseDamage: 16,
      tokenDrain: 0,
    },
    {
      id: 'eco_espejismo_fractura',
      nameKey: 'e22.combat.ecoMoves.patternFracture',
      baseDamage: 22,
      tokenDrain: 1,
    },
  ],
};

export const ENCOUNTER_IVO_DUEL: EcoEncounterDef = {
  id: 'encounter_ivo_duel',
  nameKey: 'e25.encounters.ivoDuel.name',
  subtitleKey: 'e25.encounters.ivoDuel.subtitle',
  maxIntegrity: 145,
  xpReward: 70,
  safePointOnDefeat: 'puente_vectores_entrada',
  moves: [
    {
      id: 'ivo_pulso_tactico',
      nameKey: 'e25.encounters.moves.tacticalPulse',
      baseDamage: 16,
      tokenDrain: 0,
    },
    {
      id: 'ivo_sobrecarga_vectorial',
      nameKey: 'e25.encounters.moves.vectorOverload',
      baseDamage: 21,
      tokenDrain: 1,
    },
  ],
};

export const ENCOUNTER_ASTER_THRESHOLD: EcoEncounterDef = {
  id: 'encounter_aster_threshold',
  nameKey: 'e25.encounters.asterThreshold.name',
  subtitleKey: 'e25.encounters.asterThreshold.subtitle',
  maxIntegrity: 180,
  xpReward: 95,
  safePointOnDefeat: 'torre_resonancia_entrada',
  moves: [
    {
      id: 'aster_armonico_control',
      nameKey: 'e25.encounters.moves.controlHarmonic',
      baseDamage: 18,
      tokenDrain: 1,
    },
    {
      id: 'aster_barrera_protocolo',
      nameKey: 'e25.encounters.moves.protocolBarrier',
      baseDamage: 24,
      tokenDrain: 1,
    },
  ],
};

export const ENCOUNTER_NEXO_CORE: EcoEncounterDef = {
  id: 'encounter_nexo_core',
  nameKey: 'e25.encounters.nexoCore.name',
  subtitleKey: 'e25.encounters.nexoCore.subtitle',
  maxIntegrity: 220,
  xpReward: 140,
  safePointOnDefeat: 'nucleo_origen_entrada',
  moves: [
    {
      id: 'nexo_cascada_ruido',
      nameKey: 'e25.encounters.moves.noiseCascade',
      baseDamage: 20,
      tokenDrain: 1,
    },
    {
      id: 'nexo_desfase_global',
      nameKey: 'e25.encounters.moves.globalDesync',
      baseDamage: 26,
      tokenDrain: 1,
    },
  ],
};

export interface CombatLogEntry {
  readonly turn: number;
  readonly phase: CombatPhase;
  readonly actor: 'system' | 'companion' | 'eco';
  readonly messageKey: string;
  readonly params?: Readonly<Record<string, string | number>>;
}

export interface CombatSessionState {
  readonly encounter: EcoEncounterDef;
  readonly phase: CombatPhase;
  readonly turnNumber: number;
  readonly rngState: number;
  readonly initialSeed: number;
  readonly companion: CompanionProgressState;
  readonly team: readonly CompanionProgressState[];
  readonly activeIndex: number;
  readonly activeSynergies: readonly TeamSynergyDef[];
  readonly functions: readonly CompanionFunctionDef[];
  readonly cooldowns: Readonly<Record<string, number>>;
  readonly activeShieldRatio: number;
  readonly ecoIntegrity: number;
  readonly ecoMaxIntegrity: number;
  readonly lastValidationError: CombatValidationErrorCode | null;
  readonly lastPhaseTrace: readonly CombatPhase[];
  readonly log: readonly CombatLogEntry[];
  readonly recoverableSafePointId: string | null;
  readonly xpAwarded: number;
}

export interface ValidationOutcome {
  readonly valid: boolean;
  readonly errorCode: CombatValidationErrorCode | null;
  readonly fn: CompanionFunctionDef | null;
}

/**
 * Deterministic LCG step (Numerical Recipes constants) for reproducible combat rolls.
 */
export function nextSeededRoll(rngState: number): {
  readonly nextState: number;
  readonly value: number;
} {
  const nextState = (Math.imul(rngState >>> 0, 1664525) + 1013904223) >>> 0;
  return {
    nextState,
    value: nextState / 0x100000000,
  };
}

export function createCombatSession(
  companion: CompanionProgressState,
  encounter: EcoEncounterDef = FIRST_ECO_ENCOUNTER,
  seed = 1901,
  teamCompanions?: readonly CompanionProgressState[]
): CombatSessionState {
  const normalizedSeed = Math.floor(seed) >>> 0 || 1901;
  const rawTeam =
    teamCompanions && teamCompanions.length > 0 ? teamCompanions : [companion];
  const activeSynergies = evaluateTeamSynergies(rawTeam.map((c) => c.id));
  const bonusStartTokens = activeSynergies.reduce(
    (sum, s) => sum + s.bonusStartTokens,
    0
  );

  const normalizedTeam: CompanionProgressState[] = rawTeam.map((member) => ({
    ...member,
    currentIntegrity: Math.max(1, Math.min(member.maxIntegrity, member.currentIntegrity)),
    currentTokens: Math.max(
      0,
      Math.min(member.maxTokens, member.currentTokens + bonusStartTokens)
    ),
  }));

  const activeIndex = Math.max(
    0,
    normalizedTeam.findIndex((m) => m.id === companion.id)
  );
  const combatCompanion = normalizedTeam[activeIndex] ?? normalizedTeam[0];

  const functions = resolveEquippedFunctions(
    combatCompanion.id,
    combatCompanion.level,
    combatCompanion.form,
    combatCompanion.equippedFunctionIds
  );
  const cooldowns: Record<string, number> = {};
  for (const fn of functions) {
    cooldowns[fn.id] = 0;
  }

  return {
    encounter,
    phase: 'inicio',
    turnNumber: 1,
    rngState: normalizedSeed,
    initialSeed: normalizedSeed,
    companion: combatCompanion,
    team: normalizedTeam,
    activeIndex,
    activeSynergies,
    functions,
    cooldowns,
    activeShieldRatio: 0,
    ecoIntegrity: encounter.maxIntegrity,
    ecoMaxIntegrity: encounter.maxIntegrity,
    lastValidationError: null,
    lastPhaseTrace: ['inicio'],
    log: [
      {
        turn: 1,
        phase: 'inicio',
        actor: 'system',
        messageKey: 'combat.log.encounterStart',
      },
    ],
    recoverableSafePointId: null,
    xpAwarded: 0,
  };
}

export function switchCombatCompanion(
  session: CombatSessionState,
  targetId: PrimaryAgentSlug
): CombatSessionState {
  if (session.phase !== 'seleccion_funcion') {
    return session;
  }
  const nextIndex = session.team.findIndex(
    (m) => m.id === targetId && m.currentIntegrity > 0
  );
  if (nextIndex < 0 || nextIndex === session.activeIndex) {
    return session;
  }
  const nextCompanion = session.team[nextIndex];
  const nextFunctions = resolveEquippedFunctions(
    nextCompanion.id,
    nextCompanion.level,
    nextCompanion.form,
    nextCompanion.equippedFunctionIds
  );
  const nextCooldowns: Record<string, number> = {};
  for (const fn of nextFunctions) {
    nextCooldowns[fn.id] = session.cooldowns[fn.id] ?? 0;
  }

  return {
    ...session,
    companion: nextCompanion,
    activeIndex: nextIndex,
    functions: nextFunctions,
    cooldowns: nextCooldowns,
    lastValidationError: null,
    log: [
      ...session.log,
      {
        turn: session.turnNumber,
        phase: 'seleccion_funcion',
        actor: 'system',
        messageKey: 'e22.combat.log.relaySwitch',
      },
    ],
  };
}

export function beginPlayerTurn(session: CombatSessionState): CombatSessionState {
  if (session.phase !== 'inicio' && session.phase !== 'fin_turno') {
    return session;
  }
  return {
    ...session,
    phase: 'seleccion_funcion',
    lastValidationError: null,
    lastPhaseTrace: [...session.lastPhaseTrace, 'seleccion_funcion'],
  };
}

export function validateFunctionSelection(
  session: CombatSessionState,
  functionId: string
): ValidationOutcome {
  if (session.phase !== 'seleccion_funcion') {
    return { valid: false, errorCode: 'INVALID_PHASE', fn: null };
  }
  const fn = session.functions.find((entry) => entry.id === functionId) ?? null;
  if (!fn) {
    return { valid: false, errorCode: 'UNKNOWN_FUNCTION', fn: null };
  }
  const remainingCooldown = session.cooldowns[fn.id] ?? 0;
  if (remainingCooldown > 0) {
    return { valid: false, errorCode: 'FUNCTION_ON_COOLDOWN', fn };
  }
  if (session.companion.currentTokens < fn.tokenCost) {
    return { valid: false, errorCode: 'INSUFFICIENT_TOKENS', fn };
  }
  return { valid: true, errorCode: null, fn };
}

export function selectAndResolveCompanionFunction(
  session: CombatSessionState,
  functionId: string
): CombatSessionState {
  const trace: CombatPhase[] = [session.phase, 'validacion'];
  const validation = validateFunctionSelection(session, functionId);
  if (!validation.valid || !validation.fn) {
    return {
      ...session,
      phase: session.phase === 'seleccion_funcion' ? 'seleccion_funcion' : session.phase,
      lastValidationError: validation.errorCode,
      lastPhaseTrace: trace,
    };
  }

  const fn = validation.fn;
  trace.push('resolucion');

  // Seeded minor variance (-1, 0, +1, +2) for deterministic richness
  const roll = nextSeededRoll(session.rngState);
  const variance = Math.floor(roll.value * 4) - 1;

  // Processing tokens: strictly clamped to [0, maxTokens]
  const tokensAfterCost = Math.max(0, session.companion.currentTokens - fn.tokenCost);
  const tokensAfterGain = Math.min(
    session.companion.maxTokens,
    tokensAfterCost + fn.tokenGain
  );

  let nextEcoIntegrity = session.ecoIntegrity;
  let nextCompanionIntegrity = session.companion.currentIntegrity;
  let nextShieldRatio = session.activeShieldRatio;
  const newLogEntries: CombatLogEntry[] = [];

  if (fn.baseDamage > 0) {
    const levelBonus = (session.companion.level - 1) * 2;
    const pierceMult =
      fn.kind === 'attack_pierce'
        ? session.activeSynergies.reduce(
            (mult, syn) => mult * syn.pierceDamageMultiplier,
            1
          )
        : 1;
    const damage = Math.max(
      1,
      Math.round((fn.baseDamage + levelBonus + variance) * pierceMult)
    );
    nextEcoIntegrity = Math.max(0, session.ecoIntegrity - damage);
    newLogEntries.push({
      turn: session.turnNumber,
      phase: 'resolucion',
      actor: 'companion',
      messageKey:
        fn.tokenGain > 0
          ? 'combat.log.companionAttackCharge'
          : 'combat.log.companionAttack',
      params: {
        damage,
        tokens: fn.tokenGain,
      },
    });
  }

  if (fn.healAmount > 0 || fn.shieldRatio > 0) {
    const heal = Math.min(
      session.companion.maxIntegrity - nextCompanionIntegrity,
      fn.healAmount
    );
    nextCompanionIntegrity = Math.min(
      session.companion.maxIntegrity,
      nextCompanionIntegrity + fn.healAmount
    );
    nextShieldRatio = Math.max(nextShieldRatio, fn.shieldRatio);
    newLogEntries.push({
      turn: session.turnNumber,
      phase: 'resolucion',
      actor: 'companion',
      messageKey: 'combat.log.companionShieldHeal',
      params: {
        heal,
        shieldPct: Math.round(nextShieldRatio * 100),
      },
    });
  }

  const nextCooldowns: Record<string, number> = { ...session.cooldowns };
  if (fn.cooldownTurns > 0) {
    nextCooldowns[fn.id] = fn.cooldownTurns;
  }

  let updatedCompanion: CompanionProgressState = {
    ...session.companion,
    currentIntegrity: nextCompanionIntegrity,
    currentTokens: tokensAfterGain,
  };
  let updatedTeam = session.team.map((member, idx) =>
    idx === session.activeIndex ? updatedCompanion : member
  );

  if (nextEcoIntegrity <= 0) {
    trace.push('exito');
    updatedTeam = updatedTeam.map((member) =>
      awardCompanionXp(member, session.encounter.xpReward)
    );
    updatedCompanion = updatedTeam[session.activeIndex] ?? updatedCompanion;
    newLogEntries.push({
      turn: session.turnNumber,
      phase: 'exito',
      actor: 'system',
      messageKey: 'combat.log.victory',
      params: { xp: session.encounter.xpReward },
    });
    return {
      ...session,
      phase: 'exito',
      rngState: roll.nextState,
      companion: updatedCompanion,
      team: updatedTeam,
      cooldowns: nextCooldowns,
      activeShieldRatio: 0,
      ecoIntegrity: 0,
      lastValidationError: null,
      lastPhaseTrace: trace,
      log: [...session.log, ...newLogEntries],
      xpAwarded: session.encounter.xpReward,
    };
  }

  trace.push('reaccion_eco');
  return {
    ...session,
    phase: 'reaccion_eco',
    rngState: roll.nextState,
    companion: updatedCompanion,
    team: updatedTeam,
    cooldowns: nextCooldowns,
    activeShieldRatio: nextShieldRatio,
    ecoIntegrity: nextEcoIntegrity,
    lastValidationError: null,
    lastPhaseTrace: trace,
    log: [...session.log, ...newLogEntries],
  };
}

export function resolveEcoReactionAndEndTurn(
  session: CombatSessionState
): CombatSessionState {
  if (session.phase !== 'reaccion_eco') {
    return session;
  }

  const trace: CombatPhase[] = [...session.lastPhaseTrace];
  const moveRoll = nextSeededRoll(session.rngState);
  const dmgRoll = nextSeededRoll(moveRoll.nextState);

  const moves = session.encounter.moves;
  const chosenMove =
    moves[Math.floor(moveRoll.value * moves.length) % moves.length] ?? moves[0];

  const variance = Math.floor(dmgRoll.value * 3) - 1;
  const rawDamage = Math.max(1, chosenMove.baseDamage + variance);
  const mitigatedDamage = Math.max(
    1,
    Math.round(rawDamage * (1 - session.activeShieldRatio))
  );

  const nextCompanionIntegrity = Math.max(
    0,
    session.companion.currentIntegrity - mitigatedDamage
  );
  // Tokens can NEVER go negative
  const tokensAfterDrain = Math.max(
    0,
    session.companion.currentTokens - chosenMove.tokenDrain
  );

  const newEntries: CombatLogEntry[] = [
    {
      turn: session.turnNumber,
      phase: 'reaccion_eco',
      actor: 'eco',
      messageKey:
        chosenMove.tokenDrain > 0 ? 'combat.log.ecoAttackDrain' : 'combat.log.ecoAttack',
      params: {
        damage: mitigatedDamage,
        drain: chosenMove.tokenDrain,
      },
    },
  ];

  if (nextCompanionIntegrity <= 0) {
    const koCompanion: CompanionProgressState = {
      ...session.companion,
      currentIntegrity: 0,
      currentTokens: tokensAfterDrain,
    };
    const teamAfterKo = session.team.map((m, idx) =>
      idx === session.activeIndex ? koCompanion : m
    );
    const healthyBackupIdx = teamAfterKo.findIndex((m) => m.currentIntegrity > 0);

    if (healthyBackupIdx >= 0) {
      const backup = teamAfterKo[healthyBackupIdx];
      const backupFunctions = resolveEquippedFunctions(
        backup.id,
        backup.level,
        backup.form,
        backup.equippedFunctionIds
      );
      const nextCooldowns: Record<string, number> = {};
      for (const fn of backupFunctions) {
        nextCooldowns[fn.id] = Math.max(0, (session.cooldowns[fn.id] ?? 0) - 1);
      }
      trace.push('fin_turno');
      newEntries.push({
        turn: session.turnNumber,
        phase: 'fin_turno',
        actor: 'system',
        messageKey: 'e22.combat.log.relaySwitch',
      });
      return {
        ...session,
        phase: 'fin_turno',
        turnNumber: session.turnNumber + 1,
        rngState: dmgRoll.nextState,
        companion: backup,
        team: teamAfterKo,
        activeIndex: healthyBackupIdx,
        functions: backupFunctions,
        cooldowns: nextCooldowns,
        activeShieldRatio: 0,
        lastPhaseTrace: trace,
        log: [...session.log, ...newEntries],
      };
    }

    trace.push('fallo');
    newEntries.push({
      turn: session.turnNumber,
      phase: 'fallo',
      actor: 'system',
      messageKey: 'combat.log.recoverableDefeat',
    });
    return {
      ...session,
      phase: 'fallo',
      rngState: dmgRoll.nextState,
      companion: koCompanion,
      team: teamAfterKo,
      activeShieldRatio: 0,
      lastPhaseTrace: trace,
      log: [...session.log, ...newEntries],
      recoverableSafePointId: session.encounter.safePointOnDefeat,
    };
  }

  // End of turn: decrement cooldowns (>= 0), grant +1 passive processing token up to maxTokens
  trace.push('fin_turno');
  const nextCooldowns: Record<string, number> = {};
  for (const [id, turns] of Object.entries(session.cooldowns)) {
    nextCooldowns[id] = Math.max(0, turns - 1);
  }
  const nextTokens = Math.min(session.companion.maxTokens, tokensAfterDrain + 1);
  const nextActiveCompanion: CompanionProgressState = {
    ...session.companion,
    currentIntegrity: nextCompanionIntegrity,
    currentTokens: nextTokens,
  };
  const nextTeam = session.team.map((m, idx) =>
    idx === session.activeIndex ? nextActiveCompanion : m
  );

  return {
    ...session,
    phase: 'fin_turno',
    turnNumber: session.turnNumber + 1,
    rngState: dmgRoll.nextState,
    companion: nextActiveCompanion,
    team: nextTeam,
    cooldowns: nextCooldowns,
    activeShieldRatio: 0,
    lastPhaseTrace: trace,
    log: [...session.log, ...newEntries],
  };
}

/**
 * Convenience deterministic turn driver:
 * ensures seleccion_funcion -> validacion -> resolucion -> (reaccion_eco -> fin_turno -> seleccion_funcion).
 */
export function executeTurnAction(
  session: CombatSessionState,
  functionId: string
): CombatSessionState {
  const ready =
    session.phase === 'inicio' || session.phase === 'fin_turno'
      ? beginPlayerTurn(session)
      : session;

  const afterPlayer = selectAndResolveCompanionFunction(ready, functionId);
  if (afterPlayer.lastValidationError || afterPlayer.phase === 'exito') {
    return afterPlayer;
  }

  const afterEco = resolveEcoReactionAndEndTurn(afterPlayer);
  if (afterEco.phase === 'fallo') {
    return afterEco;
  }
  return beginPlayerTurn(afterEco);
}

/**
 * Recoverable defeat helper: restores companion integrity & tokens and returns safe point,
 * guaranteeing companions are NEVER deleted.
 */
export function applyRecoverableDefeat(session: CombatSessionState): {
  readonly safePointId: string;
  readonly recoveredCompanion: CompanionProgressState;
  readonly recoveredTeam: readonly CompanionProgressState[];
} {
  const recoveredTeam = session.team.map((member) => recoverCompanionAtSafePoint(member));
  return {
    safePointId: session.recoverableSafePointId ?? session.encounter.safePointOnDefeat,
    recoveredCompanion:
      recoveredTeam[session.activeIndex] ??
      recoverCompanionAtSafePoint(session.companion),
    recoveredTeam,
  };
}
