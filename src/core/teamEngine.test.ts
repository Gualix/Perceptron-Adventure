import test from 'node:test';
import assert from 'node:assert/strict';
import {
  beginPlayerTurn,
  createCombatSession,
  ECO_ESPEJISMO_DATOS,
  executeTurnAction,
  switchCombatCompanion,
} from './combatEngine';
import { awardCompanionXp, createInitialCompanionState } from './companionState';
import {
  activateCompanion,
  createInitialTeamRoster,
  deactivateCompanion,
  evaluateTeamSynergies,
  getCompanionFromRoster,
  recruitCompanion,
  sanitizeTeamRoster,
  syncTeamRosterWithWorkshop,
  updateCompanionInRoster,
} from './teamEngine';
import { assignAgentToTraining, createInitialWorkshopState } from './workshopEngine';

test('E22 team engine enforces strict max 3 active, zero duplicates, and per-companion isolation', () => {
  let roster = createInitialTeamRoster();
  assert.deepEqual(roster.recruitedIds, ['nimbo']);
  assert.deepEqual(roster.activeTeamIds, ['nimbo']);

  // Recruit Pixel -> auto-activated as 2nd member
  const rPixel = recruitCompanion(roster, 'pixel');
  assert.equal(rPixel.ok, true);
  assert.equal(rPixel.alreadyRecruited, false);
  roster = rPixel.roster;
  assert.deepEqual(roster.activeTeamIds, ['nimbo', 'pixel']);

  // Duplicate recruitment is idempotent and never duplicates active slots
  const dupPixel = recruitCompanion(roster, 'pixel');
  assert.equal(dupPixel.alreadyRecruited, true);
  assert.deepEqual(dupPixel.roster.activeTeamIds, ['nimbo', 'pixel']);

  // Duplicate activation rejected
  const dupAct = activateCompanion(roster, 'pixel');
  assert.equal(dupAct.ok, false);
  assert.equal(dupAct.reason, 'ALREADY_ACTIVE');

  // Add 3rd and attempt 4th active -> 4th MUST be rejected (TEAM_FULL)
  roster = recruitCompanion(roster, 'vector').roster;
  assert.deepEqual(roster.activeTeamIds, ['nimbo', 'pixel', 'vector']);
  roster = recruitCompanion(roster, 'crono').roster;
  assert.equal(roster.recruitedIds.includes('crono'), true);
  assert.equal(roster.activeTeamIds.length, 3);
  assert.equal(roster.activeTeamIds.includes('crono'), false);

  const fourthAttempt = activateCompanion(roster, 'crono');
  assert.equal(fourthAttempt.ok, false);
  assert.equal(fourthAttempt.reason, 'TEAM_FULL');

  // Isolation check: leveling Pixel must NOT alter Nimbo's XP or level
  const pixelLeveled = awardCompanionXp(getCompanionFromRoster(roster, 'pixel'), 200);
  roster = updateCompanionInRoster(roster, pixelLeveled);
  assert.ok(getCompanionFromRoster(roster, 'pixel').level > 1);
  assert.equal(getCompanionFromRoster(roster, 'nimbo').level, 1);
  assert.equal(getCompanionFromRoster(roster, 'nimbo').xp, 0);
});

test('E22 Workshop training excludes only the training agent while teammate stays active', () => {
  let roster = recruitCompanion(createInitialTeamRoster(), 'pixel').roster;
  const workshop0 = createInitialWorkshopState();
  const assigned = assignAgentToTraining(workshop0, roster.activeTeamIds, 'pixel');
  const synced = syncTeamRosterWithWorkshop(roster, assigned.workshop);

  assert.deepEqual(synced.activeTeamIds, ['nimbo']);
  const blocked = activateCompanion(synced, 'pixel', assigned.workshop);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'AGENT_TRAINING');

  roster = deactivateCompanion(synced, 'nimbo');
  assert.deepEqual(roster.activeTeamIds, []);
});

test('E22 Nimbo + Pixel activate Claridad Visual synergy, combat relay, and team XP', () => {
  const nimbo = createInitialCompanionState('nimbo');
  const pixel = createInitialCompanionState('pixel');
  const synergies = evaluateTeamSynergies(['nimbo', 'pixel']);
  assert.equal(synergies.length, 1);
  assert.equal(synergies[0].id, 'claridad_visual');

  let session = beginPlayerTurn(
    createCombatSession(nimbo, ECO_ESPEJISMO_DATOS, 2209, [nimbo, pixel])
  );
  // Bonus +1 starting token from Claridad Visual (3 + 1 = 4)
  assert.equal(session.companion.currentTokens, 4);
  assert.equal(session.activeSynergies.length, 1);

  // Switch active companion to Pixel mid-combat
  session = switchCombatCompanion(session, 'pixel');
  assert.equal(session.companion.id, 'pixel');

  // Fight to victory -> both Nimbo & Pixel gain encounter XP
  let guard = 0;
  while (session.phase === 'seleccion_funcion' && guard < 15) {
    const canPierce =
      session.companion.currentTokens >= 2 &&
      (session.cooldowns.enfoque_patron ?? 0) === 0;
    const fnId = canPierce ? 'enfoque_patron' : 'destello_optico';
    session = executeTurnAction(session, fnId);
    guard += 1;
  }
  assert.equal(session.phase, 'exito');
  assert.equal(session.team.length, 2);
  assert.ok(session.team[0].xp > 0 || session.team[0].level > 1);
  assert.ok(session.team[1].xp > 0 || session.team[1].level > 1);
});

test('E22 sanitizeTeamRoster migrates legacy E19-E21 nimboState and strips duplicates/4th active', () => {
  const legacyNimbo = awardCompanionXp(createInitialCompanionState('nimbo'), 90);
  const migrated = sanitizeTeamRoster(undefined, legacyNimbo);
  assert.deepEqual(migrated.recruitedIds, ['nimbo']);
  assert.equal(getCompanionFromRoster(migrated, 'nimbo').level, legacyNimbo.level);

  const sanitized = sanitizeTeamRoster({
    recruitedIds: ['nimbo', 'pixel', 'pixel', 'vector', 'crono'],
    activeTeamIds: ['nimbo', 'pixel', 'pixel', 'vector', 'crono'],
    companions: {},
  });
  assert.deepEqual(sanitized.recruitedIds, ['nimbo', 'pixel', 'vector', 'crono']);
  assert.deepEqual(sanitized.activeTeamIds, ['nimbo', 'pixel', 'vector']);
});
