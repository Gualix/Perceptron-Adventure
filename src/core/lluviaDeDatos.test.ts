import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyCurrentPacket, createLluviaSession } from './lluviaDeDatos';

test('Lluvia de datos generates deterministic packet streams for the same seed', () => {
  const a = createLluviaSession(2026, 10);
  const b = createLluviaSession(2026, 10);

  assert.deepEqual(a.packets, b.packets);
  assert.equal(a.totalRounds, 10);
  assert.equal(a.passThreshold, 6);
  assert.equal(a.status, 'playing');
});

test('Lluvia de datos scores correct classifications, tracks streaks, and awards calibration XP', () => {
  let session = createLluviaSession(1907, 8);

  for (const packet of session.packets) {
    const decision = packet.kind === 'signal' ? 'accept' : 'filter';
    session = classifyCurrentPacket(session, decision);
  }

  assert.equal(session.status, 'completed');
  assert.equal(session.passed, true);
  assert.equal(session.correctCount, 8);
  assert.equal(session.mistakes, 0);
  assert.equal(session.maxStreak, 8);
  assert.ok(session.score > 100);
  assert.ok(session.xpReward >= 25);

  // Extra calls after completion are no-ops
  const frozen = classifyCurrentPacket(session, 'accept');
  assert.deepEqual(frozen, session);
});

test('Lluvia de datos handles wrong classifications without crashing and still completes cleanly', () => {
  let session = createLluviaSession(1907, 6);

  for (const packet of session.packets) {
    const wrongDecision = packet.kind === 'signal' ? 'filter' : 'accept';
    session = classifyCurrentPacket(session, wrongDecision);
  }

  assert.equal(session.status, 'completed');
  assert.equal(session.passed, false);
  assert.equal(session.correctCount, 0);
  assert.equal(session.mistakes, 6);
  assert.equal(session.score, 0);
  assert.equal(session.xpReward, 10);
});
