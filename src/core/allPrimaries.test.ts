import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_PRIMARY_AGENT_IDS,
  COMPANION_CATALOG,
  EQUIPPED_FUNCTIONS_BY_FORM,
  MAX_COMPANION_LEVEL,
  TOTAL_CANONICAL_FORMS,
} from './companionCatalog';
import {
  approveCertification,
  awardCompanionXp,
  createInitialCompanionState,
} from './companionState';
import {
  applyRecoverableDefeat,
  beginPlayerTurn,
  createCombatSession,
  ECO_ESPEJISMO_DATOS,
  executeTurnAction,
  FIRST_ECO_ENCOUNTER,
  switchCombatCompanion,
} from './combatEngine';
import {
  createPrimaryMinigameSession,
  E23_MINIGAME_IDS,
  submitPrimaryMinigameChoice,
} from './primaryMinigames';
import {
  activateCompanion,
  createInitialTeamRoster,
  evaluateTeamSynergies,
  getCompanionFromRoster,
  recruitCompanion,
} from './teamEngine';

test('E23 Gate: all 7 Primaries (21 forms, 42 functions) validate individually across levels 1..30, certifications, and combat', () => {
  assert.equal(ALL_PRIMARY_AGENT_IDS.length, 7);
  assert.equal(ALL_PRIMARY_AGENT_IDS.length * 3, TOTAL_CANONICAL_FORMS);

  const uniqueDomains = new Set<string>();
  const uniqueMinigames = new Set<string>();

  for (const agentId of ALL_PRIMARY_AGENT_IDS) {
    const species = COMPANION_CATALOG[agentId];
    assert.ok(species, `Missing species for ${agentId}`);
    uniqueDomains.add(species.domain);
    uniqueMinigames.add(species.minigameId);
    assert.equal(species.functions.length, 6, `${agentId} must define 6 functions`);

    // Level 1 -> 10 -> Cert 1 (Form 2, 4 slots) -> 20 -> Cert 2 (Form 3, 5 slots) -> 30
    let comp = createInitialCompanionState(agentId);
    assert.equal(comp.form, 1);
    assert.equal(comp.equippedFunctionIds.length, EQUIPPED_FUNCTIONS_BY_FORM[1]);

    comp = awardCompanionXp(comp, 4000);
    assert.equal(comp.level, 10);
    assert.ok(comp.pendingXp > 0);

    const c1 = approveCertification(comp, 1);
    assert.equal(c1.ok, true);
    comp = c1.companion;
    assert.equal(comp.form, 2);
    assert.equal(comp.equippedFunctionIds.length, EQUIPPED_FUNCTIONS_BY_FORM[2]);

    comp = awardCompanionXp(comp, 12000);
    assert.equal(comp.level, 20);
    const c2 = approveCertification(comp, 2);
    assert.equal(c2.ok, true);
    comp = c2.companion;
    assert.equal(comp.form, 3);
    assert.equal(comp.equippedFunctionIds.length, EQUIPPED_FUNCTIONS_BY_FORM[3]);

    comp = awardCompanionXp(comp, 50000);
    assert.equal(comp.level, MAX_COMPANION_LEVEL);

    // Individual combat win validation (Form 1 fresh companion)
    let session = beginPlayerTurn(
      createCombatSession(createInitialCompanionState(agentId), FIRST_ECO_ENCOUNTER, 2300)
    );
    const freeFn = species.functions[0].id;
    const pierceFn = species.functions[1].id;
    let guard = 0;
    while (session.phase === 'seleccion_funcion' && guard < 14) {
      const usePierce =
        session.companion.currentTokens >= 2 && (session.cooldowns[pierceFn] ?? 0) === 0;
      session = executeTurnAction(session, usePierce ? pierceFn : freeFn);
      guard += 1;
    }
    assert.equal(session.phase, 'exito', `${agentId} must be able to win solo combat`);
  }

  assert.equal(uniqueDomains.size, 7);
  assert.equal(uniqueMinigames.size, 7);
});

test('E23 all 5 new deterministic minigames generate reproducible rounds and award XP cleanly', () => {
  for (const minigameId of E23_MINIGAME_IDS) {
    const a = createPrimaryMinigameSession(minigameId, 2309, 6);
    const b = createPrimaryMinigameSession(minigameId, 2309, 6);
    assert.deepEqual(a.rounds, b.rounds);

    let session = a;
    for (const round of session.rounds) {
      session = submitPrimaryMinigameChoice(session, round.correctOptionIndex);
    }
    assert.equal(session.status, 'completed');
    assert.equal(session.passed, true);
    assert.equal(session.correctCount, 6);
    assert.ok(session.score > 100);
    assert.ok(session.xpReward >= 30);
  }
});

test('E23 multi-Primary teams validate synergies, 3-agent combat relay, and strict max-3 active cap', () => {
  // Recruit all 7 Primaries -> active team must remain capped at 3
  let roster = createInitialTeamRoster();
  for (const id of ALL_PRIMARY_AGENT_IDS) {
    roster = recruitCompanion(roster, id).roster;
  }
  assert.equal(roster.recruitedIds.length, 7);
  assert.equal(roster.activeTeamIds.length, 3);
  assert.equal(activateCompanion(roster, 'prisma').ok, false);

  // Verify synergies across domain pairs
  assert.equal(evaluateTeamSynergies(['vector', 'crono'])[0]?.id, 'impulso_predictivo');
  assert.equal(evaluateTeamSynergies(['lumo', 'nodo'])[0]?.id, 'circuito_razonado');
  assert.equal(evaluateTeamSynergies(['prisma', 'nimbo'])[0]?.id, 'sintesis_aprendizaje');

  // 3-agent team combat with relays + recoverable defeat check
  const trio = [
    getCompanionFromRoster(roster, 'vector'),
    getCompanionFromRoster(roster, 'crono'),
    getCompanionFromRoster(roster, 'prisma'),
  ];
  let session = beginPlayerTurn(
    createCombatSession(trio[0], ECO_ESPEJISMO_DATOS, 2315, trio)
  );
  assert.equal(session.team.length, 3);
  assert.ok(session.activeSynergies.some((s) => s.id === 'impulso_predictivo'));

  session = switchCombatCompanion(session, 'crono');
  assert.equal(session.companion.id, 'crono');
  session = switchCombatCompanion(session, 'prisma');
  assert.equal(session.companion.id, 'prisma');

  const defeatRecovery = applyRecoverableDefeat(session);
  assert.equal(defeatRecovery.recoveredTeam.length, 3);
});
