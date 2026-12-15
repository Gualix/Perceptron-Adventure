import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createParticlePerformanceState,
  stepParticlePerformanceState,
} from '../../core/particlePerformance';
import type { DioramaPalette, UiThemeMode } from '../../core/settings';
import splashArtAvifUrl from '../../assets/images/backdrop_splash_turbines_hd.avif';
import splashArtUrl from '../../assets/images/backdrop_splash_turbines_hd.jpg';
import menuArtAvifUrl from '../../assets/images/backdrop_menu_turbines_hd.avif';
import menuArtUrl from '../../assets/images/backdrop_menu_turbines_hd.jpg';
import creatorSkyArtAvifUrl from '../../assets/images/backdrop_creator_turbines_hd.avif';
import creatorSkyArtUrl from '../../assets/images/backdrop_creator_turbines_hd.jpg';

export type ArchipelagoBackdropLayoutMode = 'splash' | 'menu' | 'subscreen' | 'creator';

interface WindTurbineSpec {
  readonly id: string;
  readonly cx: number;
  readonly cy: number;
  readonly bladeLength: number;
  readonly hubRadius: number;
  readonly durationSec: number;
  readonly initialAngleDeg: number;
  readonly tiltX?: number;
  readonly opacity?: number;
}

const SPLASH_TURBINES: readonly WindTurbineSpec[] = [
  {
    id: 'splash-left',
    cx: 449.7,
    cy: 375.9,
    bladeLength: 52,
    hubRadius: 4.4,
    durationSec: 11.4,
    initialAngleDeg: 18,
    tiltX: 0.88,
    opacity: 0.9,
  },
  {
    id: 'splash-mid-back',
    cx: 581.0,
    cy: 312.4,
    bladeLength: 40,
    hubRadius: 3.6,
    durationSec: 13.6,
    initialAngleDeg: 74,
    tiltX: 0.88,
    opacity: 0.82,
  },
  {
    id: 'splash-mid-front',
    cx: 661.3,
    cy: 381.3,
    bladeLength: 72,
    hubRadius: 5.8,
    durationSec: 9.6,
    initialAngleDeg: -22,
    tiltX: 0.9,
    opacity: 0.96,
  },
  {
    id: 'splash-right',
    cx: 1120.2,
    cy: 360.4,
    bladeLength: 50,
    hubRadius: 4.2,
    durationSec: 12.2,
    initialAngleDeg: 45,
    tiltX: 0.88,
    opacity: 0.88,
  },
] as const;

const MENU_TURBINES: readonly WindTurbineSpec[] = [
  {
    id: 'menu-left',
    cx: 511.6,
    cy: 419.1,
    bladeLength: 60,
    hubRadius: 4.8,
    durationSec: 11.8,
    initialAngleDeg: 28,
    tiltX: 0.88,
    opacity: 0.9,
  },
  {
    id: 'menu-front',
    cx: 688.0,
    cy: 503.9,
    bladeLength: 90,
    hubRadius: 6.8,
    durationSec: 9.2,
    initialAngleDeg: -14,
    tiltX: 0.92,
    opacity: 0.97,
  },
  {
    id: 'menu-mid-high',
    cx: 720.6,
    cy: 340.6,
    bladeLength: 80,
    hubRadius: 6.2,
    durationSec: 10.6,
    initialAngleDeg: 52,
    tiltX: 0.9,
    opacity: 0.94,
  },
  {
    id: 'menu-right',
    cx: 1138.3,
    cy: 322.2,
    bladeLength: 54,
    hubRadius: 4.4,
    durationSec: 13.0,
    initialAngleDeg: 95,
    tiltX: 0.88,
    opacity: 0.86,
  },
] as const;

const CREATOR_TURBINES: readonly WindTurbineSpec[] = [
  {
    id: 'creator-top-right',
    cx: 1343.1,
    cy: 176.0,
    bladeLength: 86,
    hubRadius: 6.8,
    durationSec: 10.4,
    initialAngleDeg: 12,
    tiltX: 0.9,
    opacity: 0.95,
  },
] as const;

function WindTurbineBladesLayer({
  layerId,
  turbines,
  visible,
  reducedMotion,
  fadeClass,
}: {
  readonly layerId: string;
  readonly turbines: readonly WindTurbineSpec[];
  readonly visible: boolean;
  readonly reducedMotion: boolean;
  readonly fadeClass: string;
}) {
  const litGradId = `turbine-blade-lit-${layerId}`;
  const shadeGradId = `turbine-blade-shade-${layerId}`;
  const capGradId = `turbine-cap-soft-${layerId}`;
  const shadowId = `turbine-soft-shadow-${layerId}`;

  return (
    <svg
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full select-none ${fadeClass} ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <defs>
        <linearGradient id={litGradId} x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stopColor="#d9ebf7" />
          <stop offset="45%" stopColor="#edf5fb" />
          <stop offset="100%" stopColor="#f5f9fd" />
        </linearGradient>
        <linearGradient id={shadeGradId} x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stopColor="#9eb8d2" />
          <stop offset="55%" stopColor="#b8cfe4" />
          <stop offset="100%" stopColor="#cfdfee" />
        </linearGradient>
        <radialGradient id={capGradId} cx="42%" cy="38%" r="60%">
          <stop offset="0%" stopColor="#e8ffff" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#6ce8f7" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#35bfd9" stopOpacity="0" />
        </radialGradient>
        <filter id={shadowId} x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow
            dx="0.8"
            dy="1.4"
            stdDeviation="1.4"
            floodColor="#143254"
            floodOpacity="0.22"
          />
        </filter>
      </defs>
      {turbines.map((turbine) => {
        const len = turbine.bladeLength;
        const halfBase = len * 0.082;
        const tipWidth = len * 0.018;
        const midY = -len * 0.38;
        const tilt = turbine.tiltX ?? 0.9;
        const layerOpacity = turbine.opacity ?? 0.94;

        return (
          <g
            key={turbine.id}
            transform={`translate(${turbine.cx} ${turbine.cy}) scale(${tilt} 1)`}
            opacity={layerOpacity}
          >
            {/* Rotating 3-blade Low Poly rotor integrated with scene lighting */}
            <g transform={`rotate(${turbine.initialAngleDeg})`}>
              <g
                filter={`url(#${shadowId})`}
                className={reducedMotion ? '' : 'turbine-rotor-spin'}
                style={
                  reducedMotion
                    ? undefined
                    : { animationDuration: `${turbine.durationSec}s` }
                }
              >
                {[0, 120, 240].map((angle) => (
                  <g key={angle} transform={`rotate(${angle})`}>
                    {/* Lit Low Poly facet */}
                    <polygon
                      points={`0,${-turbine.hubRadius * 0.45} ${-halfBase},${midY} ${-tipWidth},${-len} 0,${-len}`}
                      fill={`url(#${litGradId})`}
                    />
                    {/* Shaded Low Poly facet */}
                    <polygon
                      points={`0,${-turbine.hubRadius * 0.45} 0,${-len} ${tipWidth},${-len} ${halfBase * 0.9},${midY}`}
                      fill={`url(#${shadeGradId})`}
                    />
                  </g>
                ))}
              </g>
            </g>

            {/* Seamless soft core cap blending with the painted turquoise nacelle (zero hard white ring) */}
            <circle
              cx="0"
              cy="0"
              r={turbine.hubRadius * 0.95}
              fill={`url(#${capGradId})`}
            />
          </g>
        );
      })}
    </svg>
  );
}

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

  // Progressive on-demand layer mounting: on initial Splash entry we only download the
  // single active backdrop (~211 KB AVIF) instead of competing with all 3 2K backdrops.
  const [warmedLayers, setWarmedLayers] = useState<{
    readonly splash: boolean;
    readonly menu: boolean;
    readonly creator: boolean;
  }>(() => ({
    splash: layoutMode === 'splash',
    menu: layoutMode === 'menu' || layoutMode === 'subscreen',
    creator: layoutMode === 'creator',
  }));

  const mountSplash = warmedLayers.splash || layoutMode === 'splash';
  const mountMenu =
    warmedLayers.menu || layoutMode === 'menu' || layoutMode === 'subscreen';
  const mountCreator = warmedLayers.creator || layoutMode === 'creator';

  const warmMenuLayerOnIdle = useCallback(() => {
    if (typeof window === 'undefined') {
      return;
    }
    const enableMenu = () => {
      setWarmedLayers((prev) => (prev.menu ? prev : { ...prev, menu: true }));
    };
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(enableMenu, { timeout: 1500 });
    } else {
      globalThis.setTimeout(enableMenu, 650);
    }
  }, []);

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

  // Smooth pointer-reactive parallax on the illustrated archipelago layers (zero over-scaling blur)
  useEffect(() => {
    const layer = parallaxLayerRef.current;
    if (!layer) return;

    if (reducedMotion) {
      layer.style.transform = 'none';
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
      targetX = -nx * 10;
      targetY = -ny * 6;
    };

    const onPointerLeave = () => {
      targetX = 0;
      targetY = 0;
    };

    const tick = () => {
      if (!document.hidden) {
        currentX += (targetX - currentX) * 0.065;
        currentY += (targetY - currentY) * 0.065;
        layer.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0px)`;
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

  const isSplashVisible = layoutMode === 'splash';
  const isMenuVisible = layoutMode === 'menu' || layoutMode === 'subscreen';
  const isCreatorVisible = layoutMode === 'creator';

  return (
    <div
      role="img"
      aria-label={ariaLabel}
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-gradient-to-b from-[#0b2d63] via-[#1b5a9e] to-[#5ea4d6]"
    >
      {/* Smoothly crossfaded 2K AVIF/JPEG archipelago backdrops + active-only SVG wind turbines */}
      <div
        ref={parallaxLayerRef}
        aria-hidden="true"
        className={`absolute ${reducedMotion ? 'inset-0' : '-inset-[12px]'} ${gradeClass} ${
          reducedMotion ? '' : 'backdrop-grade-layer'
        }`}
      >
        {mountSplash ? (
          <>
            <picture
              className={`absolute inset-0 block h-full w-full ${fadeClass} ${
                isSplashVisible ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <source type="image/avif" srcSet={splashArtAvifUrl} />
              <img
                src={splashArtUrl}
                alt=""
                aria-hidden="true"
                draggable={false}
                decoding="async"
                fetchPriority="high"
                referrerPolicy="no-referrer"
                onLoad={warmMenuLayerOnIdle}
                className="backdrop-crisp-img h-full w-full select-none object-cover object-center"
              />
            </picture>
            {isSplashVisible ? (
              <WindTurbineBladesLayer
                layerId="splash"
                turbines={SPLASH_TURBINES}
                visible={isSplashVisible}
                reducedMotion={reducedMotion}
                fadeClass={fadeClass}
              />
            ) : null}
          </>
        ) : null}

        {mountMenu ? (
          <>
            <picture
              className={`absolute inset-0 block h-full w-full ${fadeClass} ${
                isMenuVisible ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <source type="image/avif" srcSet={menuArtAvifUrl} />
              <img
                src={menuArtUrl}
                alt=""
                aria-hidden="true"
                draggable={false}
                decoding="async"
                fetchPriority={isMenuVisible ? 'high' : 'low'}
                referrerPolicy="no-referrer"
                className="backdrop-crisp-img h-full w-full select-none object-cover object-center"
              />
            </picture>
            {isMenuVisible ? (
              <WindTurbineBladesLayer
                layerId="menu"
                turbines={MENU_TURBINES}
                visible={isMenuVisible}
                reducedMotion={reducedMotion}
                fadeClass={fadeClass}
              />
            ) : null}
          </>
        ) : null}

        {mountCreator ? (
          <>
            <picture
              className={`absolute inset-0 block h-full w-full ${fadeClass} ${
                isCreatorVisible ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <source type="image/avif" srcSet={creatorSkyArtAvifUrl} />
              <img
                src={creatorSkyArtUrl}
                alt=""
                aria-hidden="true"
                draggable={false}
                decoding="async"
                fetchPriority={isCreatorVisible ? 'high' : 'low'}
                referrerPolicy="no-referrer"
                className="backdrop-crisp-img h-full w-full select-none object-cover object-center"
              />
            </picture>
            {isCreatorVisible ? (
              <WindTurbineBladesLayer
                layerId="creator"
                turbines={CREATOR_TURBINES}
                visible={isCreatorVisible}
                reducedMotion={reducedMotion}
                fadeClass={fadeClass}
              />
            ) : null}
          </>
        ) : null}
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
        className={`absolute inset-0 bg-gradient-to-r from-[#071836]/38 via-[#071836]/12 to-transparent ${fadeClass} ${
          layoutMode === 'menu' ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Smoothly fading readability scrim on reading subscreens */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 bg-gradient-to-b from-[#07142a]/36 via-[#07142a]/20 to-[#07142a]/40 ${fadeClass} ${
          layoutMode === 'subscreen' ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
