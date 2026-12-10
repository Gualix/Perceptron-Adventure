import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createParticlePerformanceState,
  estimateEffectiveFps,
  stepParticlePerformanceState,
  TIER_DENSITY_MULTIPLIER,
} from './particlePerformance';

test('particlePerformance resolves safe initial tiers for desktop, mobile, software WebGL, and reducedMotion', () => {
  const desktop = createParticlePerformanceState();
  assert.equal(desktop.tier, 'high');
  assert.equal(desktop.densityScale, 1.0);

  const mobile = createParticlePerformanceState({ isMobileViewport: true });
  assert.equal(mobile.tier, 'balanced');
  assert.equal(mobile.densityScale, TIER_DENSITY_MULTIPLIER.balanced);
  assert.ok(mobile.maxDpr <= 1.5);

  const swgl = createParticlePerformanceState({ isSoftwareWebGL: true });
  assert.equal(swgl.tier, 'performance');
  assert.ok(swgl.densityScale <= 0.5);

  const reduced = createParticlePerformanceState({ reducedMotion: true });
  assert.equal(reduced.tier, 'minimal');
  assert.equal(reduced.densityScale, TIER_DENSITY_MULTIPLIER.minimal);
});

test('particlePerformance smoothly downgrades on sustained low FPS and upgrades after recovery hysteresis', () => {
  let state = createParticlePerformanceState();

  // Single tab-switch spike (> 250ms) must be ignored without false downgrade
  state = stepParticlePerformanceState(state, 900);
  assert.equal(state.tier, 'high');

  // Sustained ~28 FPS (35ms frames) for ~2 seconds downgrades smoothly
  for (let i = 0; i < 65; i += 1) {
    state = stepParticlePerformanceState(state, 35);
  }
  assert.ok(
    state.tier === 'balanced' || state.tier === 'performance',
    `Expected downgrade under 35ms frames, got ${state.tier}`
  );
  assert.ok(state.densityScale < 0.9, 'Density scale must ease downward');
  assert.ok(estimateEffectiveFps(state) <= 34);

  // Sustained smooth 60 FPS (16ms frames) for several seconds recovers upward cleanly
  for (let i = 0; i < 420; i += 1) {
    state = stepParticlePerformanceState(state, 16);
  }
  assert.equal(state.tier, 'high');
  assert.ok(state.densityScale > 0.92);
  assert.ok(estimateEffectiveFps(state) >= 58);
});

test('particlePerformance enforces mobile and software WebGL ceiling even at 60 FPS', () => {
  let mobileState = createParticlePerformanceState({ isMobileViewport: true });
  for (let i = 0; i < 300; i += 1) {
    mobileState = stepParticlePerformanceState(mobileState, 16, {
      isMobileViewport: true,
    });
  }
  assert.equal(mobileState.tier, 'balanced');

  let swglState = createParticlePerformanceState({ isSoftwareWebGL: true });
  for (let i = 0; i < 300; i += 1) {
    swglState = stepParticlePerformanceState(swglState, 16, { isSoftwareWebGL: true });
  }
  assert.equal(swglState.tier, 'performance');
});
