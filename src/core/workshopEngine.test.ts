import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialCompanionState } from './companionState';
import {
  advanceWorkshopByActivity,
  advanceWorkshopByPlaySeconds,
  assignAgentToTraining,
  cancelTrainingWithoutLoss,
  canAgentEnterCombat,
  claimTrainingReward,
  computeTrainingProgressPct,
  createInitialWorkshopState,
  isAgentTraining,
  isModuleUnlocked,
  runRecoveryStation,
  sanitizeWorkshopState,
  syncActiveTeamWithWorkshop,
  toggleWorkshopModule,
} from './workshopEngine';

test('E20 canonical invariant: training agent is removed from active team and blocked from combat', () => {
  const initialWorkshop = createInitialWorkshopState();
  const assigned = assignAgentToTraining(initialWorkshop, ['nimbo'], 'nimbo');

  assert.equal(assigned.ok, true);
  assert.equal(isAgentTraining(assigned.workshop, 'nimbo'), true);
  assert.equal(canAgentEnterCombat('nimbo', assigned.workshop), false);
  assert.deepEqual(assigned.activeAgentIds, []);

  // Sync guard must keep training agent out even if someone tries to re-add it
  assert.deepEqual(syncActiveTeamWithWorkshop(['nimbo', 'pixel'], assigned.workshop), [
    'pixel',
  ]);

  // Station occupied rejects second assignment
  const duplicate = assignAgentToTraining(assigned.workshop, ['pixel'], 'pixel');
  assert.equal(duplicate.ok, false);
  assert.equal(duplicate.reason, 'STATION_OCCUPIED');
});

test('E20 training advances purely via gameplay activities or active play-time and awards XP on claim', () => {
  const nimbo = createInitialCompanionState('nimbo');
  let workshop = createInitialWorkshopState(); // mod_signal_amp equipped (+10 XP -> 45 XP)
  const assigned = assignAgentToTraining(workshop, ['nimbo'], 'nimbo');
  workshop = assigned.workshop;
  const team = assigned.activeAgentIds;

  assert.equal(computeTrainingProgressPct(workshop.trainingSlot), 0);

  // Activity 1 (e.g. inspect / Lluvia de datos)
  workshop = advanceWorkshopByActivity(workshop, 1);
  assert.equal(workshop.trainingSlot?.completed, false);
  assert.equal(computeTrainingProgressPct(workshop.trainingSlot), 50);

  // Activity 2 completes training
  workshop = advanceWorkshopByActivity(workshop, 1);
  assert.equal(workshop.trainingSlot?.completed, true);
  assert.equal(computeTrainingProgressPct(workshop.trainingSlot), 100);

  // Claim reward returns Nimbo to active team with XP and full integrity
  const claimed = claimTrainingReward(workshop, nimbo, team);
  assert.equal(claimed.ok, true);
  assert.equal(claimed.xpAwarded, 45);
  assert.equal(claimed.workshop.completedSessions, 1);
  assert.equal(claimed.workshop.trainingSlot, null);
  assert.deepEqual(claimed.activeAgentIds, ['nimbo']);
  assert.ok(claimed.companion.xp > 0 || claimed.companion.level > 1);

  // mod_quick_sync is now unlocked after 1 completed session
  assert.equal(isModuleUnlocked(claimed.workshop, 'mod_quick_sync'), true);
});

test('E20 active play-time progression and zero-penalty early withdrawal prevent softlocks', () => {
  let workshop = createInitialWorkshopState();
  const assigned = assignAgentToTraining(workshop, ['nimbo'], 'nimbo');
  workshop = assigned.workshop;

  workshop = advanceWorkshopByPlaySeconds(workshop, 15);
  assert.equal(workshop.trainingSlot?.completed, false);
  assert.equal(computeTrainingProgressPct(workshop.trainingSlot), 50);

  // Withdraw early without losing Nimbo
  const cancelled = cancelTrainingWithoutLoss(workshop, assigned.activeAgentIds);
  assert.equal(cancelled.workshop.trainingSlot, null);
  assert.deepEqual(cancelled.activeAgentIds, ['nimbo']);
  assert.equal(canAgentEnterCombat('nimbo', cancelled.workshop), true);

  // Play-seconds completion path
  const assigned2 = assignAgentToTraining(
    cancelled.workshop,
    cancelled.activeAgentIds,
    'nimbo'
  );
  const finished = advanceWorkshopByPlaySeconds(assigned2.workshop, 30);
  assert.equal(finished.trainingSlot?.completed, true);
});

test('E20 recovery station and modules work cleanly and sanitize corrupt payloads', () => {
  const damagedNimbo = {
    ...createInitialCompanionState('nimbo'),
    currentIntegrity: 12,
    currentTokens: 0,
  };
  let workshop = createInitialWorkshopState();

  // Equip Calm Core alongside Signal Amp
  workshop = toggleWorkshopModule(workshop, 'mod_calm_core');
  assert.deepEqual(workshop.equippedModuleIds, ['mod_signal_amp', 'mod_calm_core']);

  const recovered = runRecoveryStation(workshop, damagedNimbo);
  assert.equal(recovered.companion.currentIntegrity, damagedNimbo.maxIntegrity);
  assert.equal(recovered.companion.currentTokens, damagedNimbo.maxTokens);
  assert.equal(recovered.workshop.recoveryCount, 1);

  // Locked module cannot be equipped before 1 completed session
  const lockedAttempt = toggleWorkshopModule(recovered.workshop, 'mod_quick_sync');
  assert.deepEqual(lockedAttempt.equippedModuleIds, ['mod_signal_amp', 'mod_calm_core']);

  // Sanitizer recovers corrupt data safely
  const sanitized = sanitizeWorkshopState({
    recoveryCount: -4,
    completedSessions: -2,
    equippedModuleIds: ['mod_quick_sync', 'invalid_mod', 'mod_signal_amp'],
    trainingSlot: {
      agentId: 'nimbo',
      progressPoints: 99,
      requiredPoints: 2,
      activePlaySeconds: -5,
      requiredPlaySeconds: 30,
    },
  });
  assert.equal(sanitized.recoveryCount, 0);
  assert.equal(sanitized.completedSessions, 0);
  assert.deepEqual(sanitized.equippedModuleIds, ['mod_signal_amp']);
  assert.equal(sanitized.trainingSlot?.completed, true);
});
