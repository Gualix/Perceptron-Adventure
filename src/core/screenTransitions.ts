import type { ScreenId } from './navigation';
import type { DioramaPalette } from './settings';

export type ScreenTransitionKind = 'instant' | 'menu-crossfade' | 'world-veil';
export type ScreenTransitionDirection = 'to-world' | 'from-world' | 'menu';
export type ScreenTransitionPhase = 'idle' | 'covering' | 'revealing';

export interface ScreenTransitionCurveProfile {
  readonly kind: ScreenTransitionKind;
  readonly direction: ScreenTransitionDirection;
  readonly coverMs: number;
  readonly revealMs: number;
  readonly totalMs: number;
  readonly coverEasing: string;
  readonly revealEasing: string;
  readonly backdropCrossfadeMs: number;
  readonly backdropCrossfadeEasing: string;
}

/**
 * Calibrated cubic-bezier interpolation curves shared across menu fades,
 * illustrated backdrop crossfades, and the cinematic 3D world veil (~450 ms).
 */
export const TRANSITION_CURVES = {
  /** Smooth acceleration into full veil opacity before swapping WebGL scenes */
  veilCover: 'cubic-bezier(0.4, 0, 0.2, 1)',
  /** Exponential deceleration for crisp, weightless reveal after scene swap */
  veilReveal: 'cubic-bezier(0.16, 1, 0.3, 1)',
  /** Balanced organic deceleration for menu-to-menu stage and backdrop crossfades */
  menuCrossfade: 'cubic-bezier(0.22, 1, 0.36, 1)',
  /** Gentle exit curve for discreet floating notices */
  toastExit: 'cubic-bezier(0.4, 0, 1, 1)',
  /** Linear fallback when reduced motion is active */
  instant: 'linear',
} as const;

export const WORLD_VEIL_COVER_MS = 200;
export const WORLD_VEIL_REVEAL_MS = 250;
export const WORLD_VEIL_TOTAL_MS = WORLD_VEIL_COVER_MS + WORLD_VEIL_REVEAL_MS;
export const MENU_STAGE_REVEAL_MS = 360;
export const BACKDROP_CROSSFADE_MS = 620;

export function isWorldBoundaryTransition(from: ScreenId, to: ScreenId): boolean {
  return (from === 'tech-demo-3d') !== (to === 'tech-demo-3d');
}

export function resolveScreenTransition(
  from: ScreenId,
  to: ScreenId,
  reducedMotion: boolean
): ScreenTransitionCurveProfile {
  const direction: ScreenTransitionDirection =
    to === 'tech-demo-3d' && from !== 'tech-demo-3d'
      ? 'to-world'
      : from === 'tech-demo-3d' && to !== 'tech-demo-3d'
        ? 'from-world'
        : 'menu';

  if (from === to || reducedMotion) {
    return {
      kind: 'instant',
      direction,
      coverMs: 0,
      revealMs: 0,
      totalMs: 0,
      coverEasing: TRANSITION_CURVES.instant,
      revealEasing: TRANSITION_CURVES.instant,
      backdropCrossfadeMs: 0,
      backdropCrossfadeEasing: TRANSITION_CURVES.instant,
    };
  }

  if (isWorldBoundaryTransition(from, to)) {
    return {
      kind: 'world-veil',
      direction,
      coverMs: WORLD_VEIL_COVER_MS,
      revealMs: WORLD_VEIL_REVEAL_MS,
      totalMs: WORLD_VEIL_TOTAL_MS,
      coverEasing: TRANSITION_CURVES.veilCover,
      revealEasing: TRANSITION_CURVES.veilReveal,
      backdropCrossfadeMs: BACKDROP_CROSSFADE_MS,
      backdropCrossfadeEasing: TRANSITION_CURVES.menuCrossfade,
    };
  }

  return {
    kind: 'menu-crossfade',
    direction: 'menu',
    coverMs: 0,
    revealMs: MENU_STAGE_REVEAL_MS,
    totalMs: MENU_STAGE_REVEAL_MS,
    coverEasing: TRANSITION_CURVES.veilCover,
    revealEasing: TRANSITION_CURVES.veilReveal,
    backdropCrossfadeMs: BACKDROP_CROSSFADE_MS,
    backdropCrossfadeEasing: TRANSITION_CURVES.menuCrossfade,
  };
}

/**
 * Returns a soft, palette-harmonized atmospheric radial veil for the Menu <-> 3D World
 * dissolve, avoiding harsh black cuts while preserving visual continuity with the sky.
 */
export function getAtmosphericVeilGradient(
  palette: DioramaPalette,
  direction: ScreenTransitionDirection
): string {
  const enteringWorld = direction === 'to-world';
  if (palette === 'dusk') {
    return enteringWorld
      ? 'radial-gradient(ellipse 84% 72% at 50% 44%, rgba(62, 44, 68, 0.94) 0%, rgba(28, 28, 52, 0.97) 56%, rgba(12, 18, 36, 0.99) 100%)'
      : 'radial-gradient(ellipse 82% 70% at 50% 48%, rgba(44, 34, 58, 0.95) 0%, rgba(20, 24, 46, 0.98) 58%, rgba(10, 16, 32, 0.99) 100%)';
  }
  if (palette === 'frost') {
    return enteringWorld
      ? 'radial-gradient(ellipse 84% 72% at 50% 44%, rgba(34, 72, 112, 0.94) 0%, rgba(18, 42, 74, 0.97) 56%, rgba(10, 24, 46, 0.99) 100%)'
      : 'radial-gradient(ellipse 82% 70% at 50% 48%, rgba(26, 56, 92, 0.95) 0%, rgba(14, 34, 62, 0.98) 58%, rgba(8, 20, 40, 0.99) 100%)';
  }
  return enteringWorld
    ? 'radial-gradient(ellipse 84% 72% at 50% 44%, rgba(34, 68, 108, 0.94) 0%, rgba(16, 38, 70, 0.97) 56%, rgba(9, 22, 46, 0.99) 100%)'
    : 'radial-gradient(ellipse 82% 70% at 50% 48%, rgba(24, 54, 92, 0.95) 0%, rgba(13, 32, 62, 0.98) 58%, rgba(8, 20, 42, 0.99) 100%)';
}

function sampleCubicCoord(u: number, p1: number, p2: number): number {
  const inv = 1 - u;
  return 3 * inv * inv * u * p1 + 3 * inv * u * u * p2 + u * u * u;
}

function sampleCubicDerivative(u: number, p1: number, p2: number): number {
  const inv = 1 - u;
  return 3 * inv * inv * p1 + 6 * inv * u * (p2 - p1) + 3 * u * u * (1 - p2);
}

/**
 * Evaluates a standard CSS cubic-bezier(x1, y1, x2, y2) curve at normalized progress t in [0, 1].
 */
export function evaluateCubicBezier(
  t: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;

  let u = t;
  for (let i = 0; i < 8; i += 1) {
    const xErr = sampleCubicCoord(u, x1, x2) - t;
    if (Math.abs(xErr) < 1e-6) break;
    const dx = sampleCubicDerivative(u, x1, x2);
    if (Math.abs(dx) < 1e-6) break;
    u = Math.min(1, Math.max(0, u - xErr / dx));
  }

  // Bisection fallback for guaranteed precision near steep slopes
  let lo = 0;
  let hi = 1;
  if (Math.abs(sampleCubicCoord(u, x1, x2) - t) > 1e-4) {
    for (let i = 0; i < 16; i += 1) {
      u = (lo + hi) * 0.5;
      const x = sampleCubicCoord(u, x1, x2);
      if (x < t) lo = u;
      else hi = u;
    }
  }

  return sampleCubicCoord(u, y1, y2);
}
