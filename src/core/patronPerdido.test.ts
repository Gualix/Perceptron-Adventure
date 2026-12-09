import test from 'node:test';
import assert from 'node:assert/strict';
import { createPatronSession, submitPatronChoice } from './patronPerdido';

test('E22 Patrón perdido generates deterministic 3x3 rounds for the same seed', () => {
  const a = createPatronSession(2204, 6);
  const b = createPatronSession(2204, 6);

  assert.deepEqual(a.rounds, b.rounds);
  assert.equal(a.totalRounds, 6);
  assert.equal(a.passThreshold, 4);
  for (const round of a.rounds) {
    assert.equal(round.grid.length, 9);
    assert.equal(round.grid[round.missingIndex], null);
    assert.equal(round.options.length, 3);
  }
});

test('E22 Patrón perdido scores correct answers, tracks streaks, and awards XP', () => {
  let session = createPatronSession(2204, 6);
  for (const round of session.rounds) {
    session = submitPatronChoice(session, round.correctOptionIndex);
  }
  assert.equal(session.status, 'completed');
  assert.equal(session.passed, true);
  assert.equal(session.correctCount, 6);
  assert.equal(session.mistakes, 0);
  assert.equal(session.maxStreak, 6);
  assert.ok(session.score > 100);
  assert.ok(session.xpReward >= 30);

  // Post-completion calls are no-ops
  assert.deepEqual(submitPatronChoice(session, 0), session);
});

test('E22 Patrón perdido handles wrong choices gracefully without blocking retry', () => {
  let session = createPatronSession(2204, 6);
  for (const round of session.rounds) {
    const wrong = ((round.correctOptionIndex + 1) % 3) as 0 | 1 | 2;
    session = submitPatronChoice(session, wrong);
  }
  assert.equal(session.status, 'completed');
  assert.equal(session.passed, false);
  assert.equal(session.correctCount, 0);
  assert.equal(session.mistakes, 6);
  assert.equal(session.xpReward, 12);
});
