import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EQUIPPED_FUNCTIONS_BY_FORM,
  MAX_COMPANION_LEVEL,
  resolveEquippedFunctions,
} from './companionCatalog';
import {
  approveCertification,
  awardCompanionXp,
  createInitialCompanionState,
  getAvailableCertification,
  sanitizeCompanionState,
  toggleEquippedFunction,
} from './companionState';
import { createCombatSession, FIRST_ECO_ENCOUNTER } from './combatEngine';

test('E21 certification gates (10->11 and 20->21) cap level/form and preserve pendingXp with zero loss', () => {
  let nimbo = createInitialCompanionState('nimbo');
  assert.equal(nimbo.level, 1);
  assert.equal(nimbo.form, 1);
  assert.equal(nimbo.equippedFunctionIds.length, 3);
  assert.equal(getAvailableCertification(nimbo), null);

  // Award huge XP before Certification 1: must cap at level 10, Form 1, and store overflow in pendingXp
  nimbo = awardCompanionXp(nimbo, 5000);
  assert.equal(nimbo.level, 10);
  assert.equal(nimbo.form, 1);
  assert.ok(
    nimbo.pendingXp > 1000,
    'Overflow XP must accumulate in pendingXp without loss'
  );
  assert.equal(getAvailableCertification(nimbo), 1);

  // Cannot skip directly to Tier 2
  const skipAttempt = approveCertification(nimbo, 2);
  assert.equal(skipAttempt.ok, false);

  // Approve Tier 1 (Núcleo -> Especialista): releases pendingXp, evolves to Form 2, caps at 20 until Tier 2
  const cert1 = approveCertification(nimbo, 1);
  assert.equal(cert1.ok, true);
  nimbo = cert1.companion;
  assert.equal(nimbo.form, 2);
  assert.ok(nimbo.level >= 11 && nimbo.level <= 20);
  assert.equal(nimbo.equippedFunctionIds.length, EQUIPPED_FUNCTIONS_BY_FORM[2]);
  assert.ok(nimbo.equippedFunctionIds.includes('cascada_datos'));

  // Push to level 20 + overflow pendingXp
  nimbo = awardCompanionXp(nimbo, 12000);
  assert.equal(nimbo.level, 20);
  assert.equal(nimbo.form, 2);
  assert.ok(nimbo.pendingXp > 0);
  assert.equal(getAvailableCertification(nimbo), 2);

  // Approve Tier 2 (Especialista -> Maestro): releases pendingXp, evolves to Form 3, unlocks 5th slot
  const cert2 = approveCertification(nimbo, 2);
  assert.equal(cert2.ok, true);
  nimbo = cert2.companion;
  assert.equal(nimbo.form, 3);
  assert.ok(nimbo.level >= 21 && nimbo.level <= MAX_COMPANION_LEVEL);
  assert.equal(nimbo.equippedFunctionIds.length, EQUIPPED_FUNCTIONS_BY_FORM[3]);
  assert.ok(nimbo.equippedFunctionIds.includes('horizonte_cristal'));

  // Push beyond level 30: strictly clamped at 30
  nimbo = awardCompanionXp(nimbo, 50000);
  assert.equal(nimbo.level, MAX_COMPANION_LEVEL);
  assert.equal(nimbo.xp, 0);
  assert.equal(nimbo.pendingXp, 0);
});

test('E21 equipped function loadout enforces 3/4/5 caps and integrates into combat sessions', () => {
  // Reach level 5 to unlock eco_resonante while still in Form 1 (3-slot cap)
  let nimbo = awardCompanionXp(createInitialCompanionState('nimbo'), 450);
  assert.ok(nimbo.level >= 5 && nimbo.level <= 10);
  assert.equal(nimbo.form, 1);

  // Trying to equip a 4th function in Form 1 is rejected until one is unequipped
  const blocked4th = toggleEquippedFunction(nimbo, 'eco_resonante');
  assert.equal(blocked4th.equippedFunctionIds.length, 3);
  assert.equal(blocked4th.equippedFunctionIds.includes('eco_resonante'), false);

  // Unequip filtro_senial and equip eco_resonante
  nimbo = toggleEquippedFunction(nimbo, 'filtro_senial');
  assert.equal(nimbo.equippedFunctionIds.length, 2);
  nimbo = toggleEquippedFunction(nimbo, 'eco_resonante');
  assert.equal(nimbo.equippedFunctionIds.length, 3);
  assert.equal(nimbo.equippedFunctionIds.includes('eco_resonante'), true);

  // Cannot equip locked Form 2/3 functions in Form 1
  const lockedAttempt = toggleEquippedFunction(nimbo, 'cascada_datos');
  assert.equal(lockedAttempt.equippedFunctionIds.includes('cascada_datos'), false);

  // Combat session uses the customized loadout directly
  const session = createCombatSession(nimbo, FIRST_ECO_ENCOUNTER, 2101);
  assert.deepEqual(
    session.functions.map((f) => f.id),
    resolveEquippedFunctions(
      nimbo.id,
      nimbo.level,
      nimbo.form,
      nimbo.equippedFunctionIds
    ).map((f) => f.id)
  );
  assert.equal(
    session.functions.some((f) => f.id === 'eco_resonante'),
    true
  );
});

test('E21 backward-compatible migration upgrades E19/E20 snapshots and repairs invalid form/cert states', () => {
  // Legacy E19 snapshot (missing pendingXp, certificationsApproved, equippedFunctionIds)
  const legacyE19 = sanitizeCompanionState({
    id: 'nimbo',
    level: 4,
    xp: 30,
    form: 1,
    currentIntegrity: 75,
    maxIntegrity: 100,
    currentTokens: 3,
    maxTokens: 6,
    bestLluviaScore: 140,
  });
  assert.equal(legacyE19.level, 4);
  assert.equal(legacyE19.pendingXp, 0);
  assert.deepEqual(legacyE19.certificationsApproved, []);
  assert.equal(legacyE19.equippedFunctionIds.length, 3);

  // Corrupt snapshot claiming Form 3 & level 25 with empty certifications must be clamped safely
  const repaired = sanitizeCompanionState({
    id: 'nimbo',
    level: 25,
    form: 3,
    certificationsApproved: [],
    pendingXp: -40,
    equippedFunctionIds: ['pulso_claridad', 'horizonte_cristal', 'invalid_id'],
  });
  assert.equal(repaired.level, 10);
  assert.equal(repaired.form, 1);
  assert.equal(repaired.pendingXp, 0);
  assert.deepEqual(repaired.equippedFunctionIds, ['pulso_claridad']);
});
