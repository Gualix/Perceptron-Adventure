import assert from 'node:assert/strict';
import test from 'node:test';
import { CAMPAIGN_ACTS, CAMPAIGN_CHAPTERS } from './campaignCatalog';
import {
  canCompleteCampaignChapter,
  completeCampaignChapter,
  evaluateCampaignState,
  getActiveChapterForEncounter,
  validateCampaignIntegrity,
} from './campaignEngine';
import {
  createCombatSession,
  ENCOUNTER_ASTER_THRESHOLD,
  ENCOUNTER_IVO_DUEL,
  ENCOUNTER_NEXO_CORE,
  executeTurnAction,
} from './combatEngine';
import { createInitialCompanionState } from './companionState';
import type { StoryFlagMap } from './narrativeEngine';

test('E25 campaign catalog defines exactly 42 sequential chapters across 5 acts and all 26 canonical locations', () => {
  const errors = validateCampaignIntegrity();
  assert.deepEqual(errors, []);
  assert.equal(CAMPAIGN_ACTS.length, 5);
  assert.equal(CAMPAIGN_CHAPTERS.length, 42);

  // Verify presence of canonical arcs: Ivo, Darío, Aster, NEXO, and all 7 Primaries
  const allCast = new Set(CAMPAIGN_CHAPTERS.flatMap((c) => c.cast));
  for (const member of [
    'mito',
    'alma',
    'elara',
    'ivo',
    'dario_log',
    'aster',
    'nexo',
    'nimbo',
    'pixel',
    'vector',
    'crono',
    'lumo',
    'nodo',
    'prisma',
  ] as const) {
    assert.ok(allCast.has(member), `Missing canonical cast member: ${member}`);
  }
});

test('E25 campaign plays sequentially from Chapter 1 to Chapter 42 with Distributed Symphony ending and preserves open mysteries', () => {
  let flags: StoryFlagMap = {};

  // Cannot skip directly to chapter 2
  assert.equal(canCompleteCampaignChapter('ch_02', flags), false);
  assert.equal(canCompleteCampaignChapter('ch_01', flags), true);

  for (let i = 0; i < 40; i += 1) {
    const ch = CAMPAIGN_CHAPTERS[i];
    flags = completeCampaignChapter(flags, ch.id);
    assert.equal(flags[ch.flagKey], true, `Expected ${ch.id} to complete`);
  }

  // Chapter 41 requires an explicit coordination ending choice
  const unchanged = completeCampaignChapter(flags, 'ch_41');
  assert.equal(unchanged.campaign_ch_41_done, undefined);

  flags = completeCampaignChapter(flags, 'ch_41', 'distributed_symphony');
  assert.equal(flags.campaign_ch_41_done, true);

  flags = completeCampaignChapter(flags, 'ch_42');
  const finalState = evaluateCampaignState(flags);
  assert.equal(finalState.completedCount, 42);
  assert.equal(finalState.percentComplete, 100);
  assert.equal(finalState.isCampaignComplete, true);
  assert.equal(finalState.chosenEnding, 'distributed_symphony');
  assert.equal(finalState.openMysteries.agentOriginRemainsOpen, true);
  assert.equal(finalState.openMysteries.asterFateRemainsOpen, true);
  assert.equal(finalState.openMysteries.canonicalPrimaryCount, 7);
});

test('E25 campaign supports Equilibrium Pact ending and tracks active sync encounters', () => {
  let flags: StoryFlagMap = {};
  for (let i = 0; i < 13; i += 1) {
    flags = completeCampaignChapter(flags, CAMPAIGN_CHAPTERS[i].id);
  }
  const ivoCh = getActiveChapterForEncounter('encounter_ivo_duel', flags);
  assert.equal(ivoCh?.id, 'ch_14');

  for (let i = 13; i < 40; i += 1) {
    flags = completeCampaignChapter(flags, CAMPAIGN_CHAPTERS[i].id);
  }
  flags = completeCampaignChapter(flags, 'ch_41', 'equilibrium_pact');
  flags = completeCampaignChapter(flags, 'ch_42');
  const finalState = evaluateCampaignState(flags);
  assert.equal(finalState.chosenEnding, 'equilibrium_pact');
  assert.equal(finalState.isCampaignComplete, true);
});

test('E25 all 3 canonical synchronization encounters (Ivo, Aster, NEXO) run deterministically in combatEngine', () => {
  const nimbo = { ...createInitialCompanionState('nimbo'), level: 22, form: 3 as const };
  const pixel = { ...createInitialCompanionState('pixel'), level: 22, form: 3 as const };
  const prisma = {
    ...createInitialCompanionState('prisma'),
    level: 22,
    form: 3 as const,
  };

  for (const encounter of [
    ENCOUNTER_IVO_DUEL,
    ENCOUNTER_ASTER_THRESHOLD,
    ENCOUNTER_NEXO_CORE,
  ]) {
    let session = createCombatSession(nimbo, encounter, 4242, [nimbo, pixel, prisma]);
    assert.equal(session.encounter.id, encounter.id);
    const fnId = session.functions[0].id;
    session = executeTurnAction(session, fnId);
    assert.ok(
      session.ecoIntegrity < session.ecoMaxIntegrity || session.phase === 'exito',
      `Encounter ${encounter.id} should progress cleanly on first turn`
    );
  }
});
