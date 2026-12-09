import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyRecoverableDefeat,
  beginPlayerTurn,
  createCombatSession,
  executeTurnAction,
  FIRST_ECO_ENCOUNTER,
  resolveEcoReactionAndEndTurn,
  selectAndResolveCompanionFunction,
  type EcoEncounterDef,
} from './combatEngine';
import {
  addActiveCompanion,
  awardCompanionXp,
  createInitialCompanionState,
  sanitizeCompanionState,
} from './companionState';
import { MAX_COMPANION_LEVEL } from './companionCatalog';

test('companion state enforces canonical limits: level 1..30, non-negative tokens, max 3 active, no duplicates', () => {
  const initial = createInitialCompanionState('nimbo');
  assert.equal(initial.level, 1);
  assert.equal(initial.form, 1);
  assert.ok(initial.currentTokens >= 0);

  const sanitized = sanitizeCompanionState({
    id: 'nimbo',
    level: 99,
    xp: -50,
    currentIntegrity: -10,
    currentTokens: -99,
    bestLluviaScore: -5,
  });
  assert.equal(sanitized.level, MAX_COMPANION_LEVEL);
  assert.equal(sanitized.xp, 0);
  assert.equal(sanitized.currentIntegrity, 0);
  assert.equal(sanitized.currentTokens, 0);
  assert.equal(sanitized.bestLluviaScore, 0);

  const leveled = awardCompanionXp(initial, 120);
  assert.ok(leveled.level >= 2);
  assert.ok(leveled.maxIntegrity > initial.maxIntegrity);

  let team = addActiveCompanion([], 'nimbo');
  team = addActiveCompanion(team, 'nimbo');
  assert.deepEqual(team, ['nimbo']);
  team = addActiveCompanion(team, 'pixel');
  team = addActiveCompanion(team, 'vector');
  team = addActiveCompanion(team, 'crono');
  assert.equal(team.length, 3);
  assert.deepEqual(team, ['nimbo', 'pixel', 'vector']);
});

test('combat engine follows canonical state machine deterministically with controllable RNG seed', () => {
  const nimbo = createInitialCompanionState('nimbo');
  const sA1 = createCombatSession(nimbo, FIRST_ECO_ENCOUNTER, 4242);
  const sB1 = createCombatSession(nimbo, FIRST_ECO_ENCOUNTER, 4242);

  assert.equal(sA1.phase, 'inicio');
  const readyA = beginPlayerTurn(sA1);
  assert.equal(readyA.phase, 'seleccion_funcion');

  // Execute identical turn sequences on both seeded sessions
  const afterA1 = executeTurnAction(readyA, 'filtro_senial');
  const afterB1 = executeTurnAction(beginPlayerTurn(sB1), 'filtro_senial');

  assert.equal(afterA1.ecoIntegrity, afterB1.ecoIntegrity);
  assert.equal(afterA1.companion.currentIntegrity, afterB1.companion.currentIntegrity);
  assert.equal(afterA1.companion.currentTokens, afterB1.companion.currentTokens);
  assert.equal(afterA1.rngState, afterB1.rngState);

  // Verify exact phase trace visited during the turn
  assert.ok(afterA1.lastPhaseTrace.includes('validacion'));
  assert.ok(afterA1.lastPhaseTrace.includes('resolucion'));
  assert.ok(afterA1.lastPhaseTrace.includes('reaccion_eco'));
  assert.ok(afterA1.lastPhaseTrace.includes('fin_turno'));
  assert.equal(afterA1.phase, 'seleccion_funcion');
});

test('combat engine validates cooldowns and token costs and never allows negative tokens', () => {
  const nimbo = {
    ...createInitialCompanionState('nimbo'),
    currentTokens: 2,
  };
  let session = beginPlayerTurn(createCombatSession(nimbo, FIRST_ECO_ENCOUNTER, 777));

  // filtro_senial costs 2 tokens and has 1 turn cooldown
  const afterPlayer = selectAndResolveCompanionFunction(session, 'filtro_senial');
  assert.equal(afterPlayer.lastValidationError, null);
  assert.equal(afterPlayer.companion.currentTokens, 0);
  assert.equal(afterPlayer.cooldowns.filtro_senial, 1);

  // Eco reaction may drain 1 token, must stay >= 0
  const afterEco = resolveEcoReactionAndEndTurn(afterPlayer);
  assert.ok(afterEco.companion.currentTokens >= 0);

  // Next turn: escudo_contexto costs 2 tokens; if player only has 1 token, validation rejects
  session = beginPlayerTurn({
    ...afterEco,
    companion: { ...afterEco.companion, currentTokens: 1 },
  });
  const rejectedTokens = selectAndResolveCompanionFunction(session, 'escudo_contexto');
  assert.equal(rejectedTokens.lastValidationError, 'INSUFFICIENT_TOKENS');
  assert.equal(rejectedTokens.phase, 'seleccion_funcion');

  // Cooldown rejection check
  const onCooldownSession = {
    ...session,
    companion: { ...session.companion, currentTokens: 4 },
    cooldowns: { ...session.cooldowns, filtro_senial: 2 },
  };
  const rejectedCd = selectAndResolveCompanionFunction(
    onCooldownSession,
    'filtro_senial'
  );
  assert.equal(rejectedCd.lastValidationError, 'FUNCTION_ON_COOLDOWN');
});

test('combat engine reaches exito and awards XP when Eco integrity drops to zero', () => {
  const nimbo = createInitialCompanionState('nimbo');
  let session = beginPlayerTurn(createCombatSession(nimbo, FIRST_ECO_ENCOUNTER, 1901));

  let guard = 0;
  while (session.phase === 'seleccion_funcion' && guard < 12) {
    const canFilter =
      session.companion.currentTokens >= 2 &&
      (session.cooldowns.filtro_senial ?? 0) === 0;
    const fnId = canFilter ? 'filtro_senial' : 'pulso_claridad';
    session = executeTurnAction(session, fnId);
    guard += 1;
  }

  assert.equal(session.phase, 'exito');
  assert.equal(session.ecoIntegrity, 0);
  assert.equal(session.xpAwarded, FIRST_ECO_ENCOUNTER.xpReward);
  assert.ok(session.companion.xp > 0 || session.companion.level > 1);
});

test('combat defeat is recoverable: returns safe point, restores companion, never deletes Nimbo', () => {
  const fragileNimbo = {
    ...createInitialCompanionState('nimbo'),
    currentIntegrity: 10,
  };
  const hardEco: EcoEncounterDef = {
    ...FIRST_ECO_ENCOUNTER,
    moves: [
      {
        id: 'heavy_noise',
        nameKey: 'combat.ecoMoves.distortionWave',
        baseDamage: 45,
        tokenDrain: 2,
      },
    ],
  };

  const session = executeTurnAction(
    beginPlayerTurn(createCombatSession(fragileNimbo, hardEco, 909)),
    'pulso_claridad'
  );

  assert.equal(session.phase, 'fallo');
  assert.equal(session.companion.currentIntegrity, 0);
  assert.ok(session.companion.currentTokens >= 0);
  assert.equal(session.recoverableSafePointId, 'faro_red_raiz');

  const recovery = applyRecoverableDefeat(session);
  assert.equal(recovery.safePointId, 'faro_red_raiz');
  assert.equal(recovery.recoveredCompanion.id, 'nimbo');
  assert.equal(
    recovery.recoveredCompanion.currentIntegrity,
    recovery.recoveredCompanion.maxIntegrity
  );
  assert.ok(recovery.recoveredCompanion.currentTokens >= 3);
});
