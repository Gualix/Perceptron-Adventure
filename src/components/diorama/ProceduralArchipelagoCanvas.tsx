import { useEffect, useRef } from 'react';
import {
  createParticlePerformanceState,
  stepParticlePerformanceState,
} from '../../core/particlePerformance';
import type { DioramaPalette, UiThemeMode } from '../../core/settings';
import splashArtUrl from '../../assets/images/backdrop_splash_turbines_1796919162086.jpg';
import menuArtUrl from '../../assets/images/backdrop_menu_turbines_1796919162851.jpg';
import creatorSkyArtUrl from '../../assets/images/backdrop_creator_turbines_1796919159555.jpg';

export type ArchipelagoBackdropLayoutMode = 'splash' | 'menu' | 'subscreen' | 'creator';

export interface ProceduralArchipelagoCanvasProps {
  readonly palette: DioramaPalette;
  readonly uiTheme: UiThemeMode;
  readonly reducedMotion: boolean;
  readonly ambientParticlesEnabled?: boolean;
  readonly ariaLabel: string;
  readonly layoutMode?: ArchipelagoBackdropLayoutMode;
}

interface FloatingMote {
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
  phase: number;
  pulseSpeed: number;
  alpha: number;
  tone: 'sun' | 'crystal' | 'mist';
}

interface SkyBird {
  x: number;
  y: number;
  speed: number;
  wingspan: number;
  flapSpeed: number;
  phase: number;
  opacity: number;
}

function createSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function buildAtmosphericPool(count: number): FloatingMote[] {
  const rand = createSeededRandom(491823);
  const motes: FloatingMote[] = [];
  for (let i = 0; i < count; i += 1) {
    const roll = rand();
    const tone: FloatingMote['tone'] =
      roll < 0.56 ? 'sun' : roll < 0.86 ? 'crystal' : 'mist';
    motes.push({
      x: rand(),
      y: rand(),
      radius:
        tone === 'mist'
          ? 18 + rand() * 32
          : tone === 'crystal'
            ? 1.2 + rand() * 2.1
            : 1.0 + rand() * 1.9,
      vx: (rand() - 0.35) * (tone === 'mist' ? 0.0065 : 0.011),
      vy: tone === 'mist' ? -(0.001 + rand() * 0.002) : -(0.008 + rand() * 0.016),
      phase: rand() * Math.PI * 2,
      pulseSpeed: 0.7 + rand() * 1.4,
      alpha:
        tone === 'mist'
          ? 0.035 + rand() * 0.04
          : tone === 'crystal'
            ? 0.28 + rand() * 0.36
            : 0.22 + rand() * 0.34,
      tone,
    });
  }
  return motes;
}

function buildDistantBirds(): SkyBird[] {
  return [
    {
      x: 0.64,
      y: 0.16,
      speed: 0.0072,
      wingspan: 6.5,
      flapSpeed: 3.1,
      phase: 0.4,
      opacity: 0.26,
    },
    {
      x: 0.71,
      y: 0.19,
      speed: 0.0061,
      wingspan: 5.2,
      flapSpeed: 3.5,
      phase: 2.1,
      opacity: 0.2,
    },
    {
      x: 0.58,
      y: 0.22,
      speed: 0.0054,
      wingspan: 4.5,
      flapSpeed: 2.9,
      phase: 4.2,
      opacity: 0.17,
    },
  ];
}

function getPaletteGradeClass(palette: DioramaPalette): string {
  if (palette === 'dusk') return 'backdrop-grade-dusk';
  if (palette === 'frost') return 'backdrop-grade-frost';
  return 'backdrop-grade-adventure';
}

function getMoteColors(palette: DioramaPalette): {
  sun: string;
  crystal: string;
  mist: string;
  bird: string;
} {
  if (palette === 'dusk') {
    return {
      sun: '255, 222, 168',
      crystal: '144, 232, 255',
      mist: '246, 206, 178',
      bird: '28, 34, 62',
    };
  }
  if (palette === 'frost') {
    return {
      sun: '228, 245, 255',
      crystal: '164, 244, 255',
      mist: '220, 240, 255',
      bird: '26, 48, 78',
    };
  }
  return {
    sun: '255, 244, 206',
    crystal: '126, 236, 255',
    mist: '234, 246, 255',
    bird: '22, 46, 82',
  };
}

/**
 * Illustrated Low Poly Archipelago Backdrop with Smooth Crossfade, Pointer Parallax,
 * and Rolling-FPS Adaptive 2D Atmospheric Particles + Subtle High-Sky Birds.
 */
export function ProceduralArchipelagoCanvas({
  palette,
  reducedMotion,
  ambientParticlesEnabled = true,
  ariaLabel,
  layoutMode = 'splash',
}: ProceduralArchipelagoCanvasProps) {
  const parallaxLayerRef = useRef<HTMLDivElement | null>(null);
  const particleCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const latestPropsRef = useRef({
    palette,
    reducedMotion,
    ambientParticlesEnabled,
    layoutMode,
  });

  useEffect(() => {
    latestPropsRef.current = {
      palette,
      reducedMotion,
      ambientParticlesEnabled,
      layoutMode,
    };
  }, [ambientParticlesEnabled, layoutMode, palette, reducedMotion]);

  // Smooth pointer-reactive parallax on the illustrated archipelago layers
  useEffect(() => {
    const layer = parallaxLayerRef.current;
    if (!layer) return;

    if (reducedMotion) {
      layer.style.transform = 'translate3d(0px, 0px, 0px) scale(1.035)';
      return;
    }

    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let rafId = 0;

    const onPointerMove = (event: PointerEvent) => {
      const nx = event.clientX / Math.max(1, window.innerWidth) - 0.5;
      const ny = event.clientY / Math.max(1, window.innerHeight) - 0.5;
      targetX = -nx * 16;
      targetY = -ny * 10;
    };

    const onPointerLeave = () => {
      targetX = 0;
      targetY = 0;
    };

    const tick = () => {
      if (!document.hidden) {
        currentX += (targetX - currentX) * 0.065;
        currentY += (targetY - currentY) * 0.065;
        layer.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0px) scale(1.035)`;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [reducedMotion]);

  // Lightweight 2D atmospheric particle + subtle distant bird overlay with rolling-FPS auto-scaling
  useEffect(() => {
    const canvas = particleCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const maxPoolCount = 62;
    const motes = buildAtmosphericPool(maxPoolCount);
    const birds = buildDistantBirds();

    let perfState = createParticlePerformanceState({
      isMobileViewport: window.innerWidth < 768,
      reducedMotion: latestPropsRef.current.reducedMotion,
    });
    let appliedDpr = 1;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let rafId = 0;
    let lastTs = performance.now();

    const syncCanvasSize = (dprCap: number) => {
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      const nextDpr = Math.min(window.devicePixelRatio || 1, dprCap);
      if (
        canvas.width !== Math.round(width * nextDpr) ||
        canvas.height !== Math.round(height * nextDpr) ||
        Math.abs(appliedDpr - nextDpr) > 0.05
      ) {
        appliedDpr = nextDpr;
        canvas.width = Math.round(width * appliedDpr);
        canvas.height = Math.round(height * appliedDpr);
        ctx.setTransform(appliedDpr, 0, 0, appliedDpr, 0, 0);
      }
    };

    const handleResize = () => {
      syncCanvasSize(perfState.maxDpr);
    };

    syncCanvasSize(perfState.maxDpr);
    window.addEventListener('resize', handleResize);

    const renderFrame = (now: number) => {
      rafId = window.requestAnimationFrame(renderFrame);

      const props = latestPropsRef.current;
      if (document.hidden) {
        lastTs = now;
        return;
      }

      const rawDeltaMs = now - lastTs;
      lastTs = now;
      const dtSec = Math.min(0.05, Math.max(0.001, rawDeltaMs / 1000));

      if (!props.ambientParticlesEnabled || props.reducedMotion) {
        ctx.clearRect(0, 0, width, height);
        return;
      }

      const nextPerf = stepParticlePerformanceState(perfState, rawDeltaMs, {
        isMobileViewport: width < 768,
        reducedMotion: props.reducedMotion,
      });
      if (Math.abs(nextPerf.maxDpr - perfState.maxDpr) > 0.05) {
        syncCanvasSize(nextPerf.maxDpr);
      }
      perfState = nextPerf;

      ctx.clearRect(0, 0, width, height);

      const colors = getMoteColors(props.palette);
      const timeSec = now * 0.001;
      const modeDensity =
        props.layoutMode === 'creator'
          ? 0.6
          : props.layoutMode === 'subscreen'
            ? 0.55
            : 1.0;
      const activeMotes = Math.max(
        10,
        Math.round(maxPoolCount * perfState.densityScale * modeDensity)
      );

      for (let i = 0; i < activeMotes; i += 1) {
        const m = motes[i]!;
        m.x += (m.vx + Math.sin(timeSec * 0.45 + m.phase) * 0.0025) * dtSec;
        m.y += m.vy * dtSec;

        if (m.y < -0.05) {
          m.y = 1.05;
          m.x = (m.x + 0.37) % 1;
        }
        if (m.x < -0.05) m.x = 1.05;
        if (m.x > 1.05) m.x = -0.05;

        const px = m.x * width;
        const py = m.y * height;
        const twinkle = 0.62 + 0.38 * Math.sin(timeSec * m.pulseSpeed + m.phase);
        const alpha = m.alpha * twinkle;

        if (m.tone === 'mist') {
          const grad = ctx.createRadialGradient(px, py, 0, px, py, m.radius);
          grad.addColorStop(0, `rgba(${colors.mist}, ${alpha.toFixed(3)})`);
          grad.addColorStop(1, `rgba(${colors.mist}, 0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(px, py, m.radius, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const rgb = m.tone === 'crystal' ? colors.crystal : colors.sun;
          ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(px, py, m.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Ultra-subtle animated high-sky birds only on splash/menu when FPS tier allows
      if (
        (props.layoutMode === 'splash' || props.layoutMode === 'menu') &&
        perfState.tier !== 'minimal'
      ) {
        const visibleBirds = perfState.tier === 'performance' ? 1 : birds.length;
        ctx.lineCap = 'round';
        ctx.lineWidth = 1.15;
        for (let i = 0; i < visibleBirds; i += 1) {
          const b = birds[i]!;
          b.x += b.speed * dtSec;
          if (b.x > 1.08) {
            b.x = -0.08;
          }
          const bx = b.x * width;
          const by = b.y * height + Math.sin(timeSec * 0.9 + b.phase) * 4.5;
          const flap = Math.sin(timeSec * b.flapSpeed + b.phase) * 0.45;
          const wingY = -Math.abs(flap) * b.wingspan * 0.52 + flap * 1.4;

          ctx.strokeStyle = `rgba(${colors.bird}, ${b.opacity.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(bx - b.wingspan, by + wingY);
          ctx.quadraticCurveTo(bx - b.wingspan * 0.42, by - 2.1, bx, by);
          ctx.quadraticCurveTo(
            bx + b.wingspan * 0.42,
            by - 2.1,
            bx + b.wingspan,
            by + wingY
          );
          ctx.stroke();
        }
      }
    };

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  const gradeClass = getPaletteGradeClass(palette);
  const fadeClass = reducedMotion ? '' : 'backdrop-crossfade-layer';

  return (
    <div
      role="img"
      aria-label={ariaLabel}
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#0b234d]"
    >
      {/* Smoothly crossfaded illustrated archipelago backdrops with subtle pointer parallax */}
      <div
        ref={parallaxLayerRef}
        aria-hidden="true"
        className={`absolute -inset-[22px] will-change-transform ${gradeClass} ${
          reducedMotion ? '' : 'backdrop-grade-layer'
        }`}
        style={{ transform: 'translate3d(0px, 0px, 0px) scale(1.035)' }}
      >
        <img
          src={splashArtUrl}
          alt=""
          aria-hidden="true"
          draggable={false}
          referrerPolicy="no-referrer"
          className={`absolute inset-0 h-full w-full select-none object-cover object-center ${fadeClass} ${
            layoutMode === 'splash' ? 'opacity-100' : 'opacity-0'
          }`}
        />
        <img
          src={menuArtUrl}
          alt=""
          aria-hidden="true"
          draggable={false}
          referrerPolicy="no-referrer"
          className={`absolute inset-0 h-full w-full select-none object-cover object-center ${fadeClass} ${
            layoutMode === 'menu' || layoutMode === 'subscreen'
              ? 'opacity-100'
              : 'opacity-0'
          }`}
        />
        <img
          src={creatorSkyArtUrl}
          alt=""
          aria-hidden="true"
          draggable={false}
          referrerPolicy="no-referrer"
          className={`absolute inset-0 h-full w-full select-none object-cover object-center ${fadeClass} ${
            layoutMode === 'creator' ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </div>

      {/* FPS-adaptive 2D atmospheric particles & subtle distant sky birds */}
      <canvas
        ref={particleCanvasRef}
        aria-hidden="true"
        className="absolute inset-0 block h-full w-full"
      />

      {/* Subtle atmospheric left vignette on Main Menu so frosted glass stays legible */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 bg-gradient-to-r from-[#071836]/42 via-[#071836]/14 to-transparent ${fadeClass} ${
          layoutMode === 'menu' ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Smoothly fading readability scrim on reading subscreens */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 bg-gradient-to-b from-[#07142a]/50 via-[#07142a]/32 to-[#07142a]/56 ${fadeClass} ${
          layoutMode === 'subscreen' ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
