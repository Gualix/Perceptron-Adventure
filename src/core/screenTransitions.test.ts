import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BACKDROP_CROSSFADE_MS,
  evaluateCubicBezier,
  getAtmosphericVeilGradient,
  isWorldBoundaryTransition,
  MENU_STAGE_REVEAL_MS,
  resolveScreenTransition,
  TRANSITION_CURVES,
  WORLD_VEIL_COVER_MS,
  WORLD_VEIL_REVEAL_MS,
  WORLD_VEIL_TOTAL_MS,
} from './screenTransitions';

test('World boundary transitions use cinematic ~450 ms atmospheric veil with calibrated cover/reveal curves', () => {
  assert.equal(isWorldBoundaryTransition('menu', 'tech-demo-3d'), true);
  assert.equal(isWorldBoundaryTransition('character-creator', 'tech-demo-3d'), true);
  assert.equal(isWorldBoundaryTransition('tech-demo-3d', 'menu'), true);
  assert.equal(isWorldBoundaryTransition('splash', 'menu'), false);
  assert.equal(isWorldBoundaryTransition('menu', 'character-creator'), false);

  const enterWorld = resolveScreenTransition('menu', 'tech-demo-3d', false);
  assert.equal(enterWorld.kind, 'world-veil');
  assert.equal(enterWorld.direction, 'to-world');
  assert.equal(enterWorld.coverMs, WORLD_VEIL_COVER_MS);
  assert.equal(enterWorld.revealMs, WORLD_VEIL_REVEAL_MS);
  assert.equal(enterWorld.totalMs, WORLD_VEIL_TOTAL_MS);
  assert.equal(enterWorld.totalMs, 450);
  assert.equal(enterWorld.coverEasing, TRANSITION_CURVES.veilCover);
  assert.equal(enterWorld.revealEasing, TRANSITION_CURVES.veilReveal);

  const exitWorld = resolveScreenTransition('tech-demo-3d', 'menu', false);
  assert.equal(exitWorld.kind, 'world-veil');
  assert.equal(exitWorld.direction, 'from-world');
  assert.equal(exitWorld.totalMs, 450);
});

test('Menu-to-menu transitions use calibrated crossfade curves without blocking veil cover', () => {
  const menuFade = resolveScreenTransition('splash', 'menu', false);
  assert.equal(menuFade.kind, 'menu-crossfade');
  assert.equal(menuFade.direction, 'menu');
  assert.equal(menuFade.coverMs, 0);
  assert.equal(menuFade.revealMs, MENU_STAGE_REVEAL_MS);
  assert.equal(menuFade.backdropCrossfadeMs, BACKDROP_CROSSFADE_MS);
  assert.equal(menuFade.backdropCrossfadeEasing, TRANSITION_CURVES.menuCrossfade);
});

test('Reduced motion or same-screen navigation bypasses fade choreography immediately', () => {
  const reduced = resolveScreenTransition('menu', 'tech-demo-3d', true);
  assert.equal(reduced.kind, 'instant');
  assert.equal(reduced.coverMs, 0);
  assert.equal(reduced.revealMs, 0);
  assert.equal(reduced.totalMs, 0);
  assert.equal(reduced.backdropCrossfadeMs, 0);

  const noop = resolveScreenTransition('menu', 'menu', false);
  assert.equal(noop.kind, 'instant');
  assert.equal(noop.totalMs, 0);
});

test('Atmospheric veil gradients adapt cleanly across all three palettes and directions', () => {
  const palettes = ['adventure', 'dusk', 'frost'] as const;
  for (const palette of palettes) {
    const enterGrad = getAtmosphericVeilGradient(palette, 'to-world');
    const exitGrad = getAtmosphericVeilGradient(palette, 'from-world');
    assert.ok(enterGrad.startsWith('radial-gradient('));
    assert.ok(exitGrad.startsWith('radial-gradient('));
    assert.notEqual(enterGrad, exitGrad);
  }
});

test('Calibrated cubic-bezier curves are strictly monotonic with fast initial response and smooth deceleration', () => {
  // Veil reveal curve: cubic-bezier(0.16, 1, 0.3, 1)
  let prevReveal = 0;
  for (let i = 1; i <= 20; i += 1) {
    const t = i / 20;
    const val = evaluateCubicBezier(t, 0.16, 1, 0.3, 1);
    assert.ok(val >= prevReveal, `Reveal curve must be monotonic at t=${t}`);
    assert.ok(val >= 0 && val <= 1.0001, `Reveal curve must stay within [0,1] at t=${t}`);
    prevReveal = val;
  }
  // At 25% elapsed time, exponential deceleration reveal should already have progressed > 65%
  const revealAtQuarter = evaluateCubicBezier(0.25, 0.16, 1, 0.3, 1);
  assert.ok(
    revealAtQuarter > 0.65,
    `Expected crisp reveal curve (>0.65), got ${revealAtQuarter}`
  );

  // Veil cover curve: cubic-bezier(0.4, 0, 0.2, 1)
  let prevCover = 0;
  for (let i = 1; i <= 20; i += 1) {
    const t = i / 20;
    const val = evaluateCubicBezier(t, 0.4, 0, 0.2, 1);
    assert.ok(val >= prevCover, `Cover curve must be monotonic at t=${t}`);
    prevCover = val;
  }
  const coverMid = evaluateCubicBezier(0.5, 0.4, 0, 0.2, 1);
  assert.ok(
    coverMid > 0.65 && coverMid < 0.9,
    `Expected smooth S-curve cover midpoint, got ${coverMid}`
  );
});
