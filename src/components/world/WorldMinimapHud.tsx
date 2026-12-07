import { useMemo } from 'react';
import { ChevronDown, ChevronUp, Compass, Navigation } from 'lucide-react';
import type { EvaluatedQuest } from '../../core/narrativeEngine';
import {
  buildWorldMinimapSnapshot,
  type MinimapFootprintShape,
  type MinimapLandmark,
} from '../../core/worldMinimap';
import type { WorldZoneId } from '../../core/worldManifest';

interface WorldMinimapHudProps {
  readonly zoneId: WorldZoneId;
  readonly playerX: number;
  readonly playerZ: number;
  readonly playerYaw: number;
  readonly trackedQuest: EvaluatedQuest | null;
  readonly expanded: boolean;
  readonly hidden: boolean;
  readonly onToggleExpanded: () => void;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

const LANDMARK_FILL: Readonly<Record<MinimapLandmark['kind'], string>> = {
  building: '#b37a58',
  windmill: '#2e7d75',
  water: '#3c8c94',
  beacon: '#d4b262',
  crystal: '#4ab5aa',
  furniture: '#8c694a',
};

function renderFootprint(
  shape: MinimapFootprintShape,
  key: string,
  fill: string,
  stroke?: string,
  strokeWidth?: number
) {
  if (shape.kind === 'circle') {
    return (
      <circle
        key={key}
        cx={shape.cx}
        cy={shape.cy}
        r={shape.r}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    );
  }
  return (
    <rect
      key={key}
      x={shape.x}
      y={shape.y}
      width={shape.width}
      height={shape.height}
      rx={1.5}
      fill={fill}
      stroke={stroke}
      strokeWidth={strokeWidth}
    />
  );
}

/**
 * Compact Stage E18 HUD Minimap & Cardinal Compass (Minimal Soft Neumorphism).
 * Pure SVG + semantic DOM backed by src/core/worldMinimap.ts (zero Three.js imports,
 * zero backdrop-filter over WebGL, zero pulsing dots).
 */
export function WorldMinimapHud({
  zoneId,
  playerX,
  playerZ,
  playerYaw,
  trackedQuest,
  expanded,
  hidden,
  onToggleExpanded,
  t,
}: WorldMinimapHudProps) {
  const snapshot = useMemo(
    () =>
      buildWorldMinimapSnapshot({
        zoneId,
        playerX,
        playerZ,
        playerYaw,
        trackedQuest,
      }),
    [playerX, playerYaw, playerZ, trackedQuest, zoneId]
  );

  if (hidden) {
    return null;
  }

  const playerCardinalLabel = t(`minimap.cardinals.${snapshot.player.cardinal}`);
  const guide = snapshot.objectiveGuide;
  const guideCardinalLabel = guide ? t(`minimap.cardinals.${guide.cardinal}`) : null;

  return (
    <aside
      aria-label={t('minimap.ariaLabel')}
      data-testid="world-minimap-hud"
      data-minimap-zone={zoneId}
      data-minimap-expanded={expanded ? 'true' : 'false'}
      data-compass-cardinal={snapshot.player.cardinal}
      className="pointer-events-auto absolute top-[72px] right-3 sm:right-4 z-20 w-[196px] sm:w-[210px] glass-panel"
    >
      {/* Compact Cardinal Compass Bar */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b glass-divider">
        <div className="flex items-center gap-1.5 min-w-0">
          <Compass
            className="h-3.5 w-3.5 shrink-0 text-[var(--accent-gold)]"
            aria-hidden="true"
          />
          <span
            data-testid="compass-heading"
            className="font-display text-xs font-bold text-[var(--ink-primary)] tabular-nums"
          >
            {playerCardinalLabel} · {snapshot.player.headingDegrees}°
          </span>
        </div>

        <button
          type="button"
          data-testid="toggle-minimap-btn"
          aria-expanded={expanded}
          onClick={onToggleExpanded}
          aria-label={expanded ? t('minimap.collapseAria') : t('minimap.expandAria')}
          className="btn-tactile pill-option inline-flex h-6 items-center gap-1 px-1.5 text-[10px] font-bold cursor-pointer"
        >
          <span>{t('minimap.toggleKey')}</span>
          {expanded ? (
            <ChevronUp className="h-3 w-3 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3 w-3 shrink-0" aria-hidden="true" />
          )}
        </button>
      </div>

      {expanded ? (
        <div className="p-2.5 space-y-2">
          {/* Vector Radar Surface */}
          <div className="glass-inset relative overflow-hidden p-1.5">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 text-[9px] font-bold tracking-wider text-[var(--accent-gold)]"
            >
              {t('minimap.cardinals.N')}
            </span>
            <svg
              viewBox="0 0 100 100"
              role="img"
              aria-label={t('minimap.mapAria')}
              data-testid="minimap-svg"
              className="block h-[144px] w-full"
            >
              {/* Subtle compass crosshair ticks */}
              <line
                x1="50"
                y1="6"
                x2="50"
                y2="94"
                stroke="currentColor"
                strokeOpacity="0.08"
                strokeWidth="0.6"
              />
              <line
                x1="6"
                y1="50"
                x2="94"
                y2="50"
                stroke="currentColor"
                strokeOpacity="0.08"
                strokeWidth="0.6"
              />

              {/* Walkable terrain / room footprints */}
              {snapshot.walkableShapes.map((shape, idx) =>
                renderFootprint(
                  shape,
                  `walk-${idx}`,
                  'rgba(104, 150, 96, 0.24)',
                  'rgba(138, 179, 128, 0.45)',
                  0.85
                )
              )}

              {/* Architectural landmarks */}
              {snapshot.landmarks.map((lm) =>
                renderFootprint(lm.shape, `lm-${lm.id}`, LANDMARK_FILL[lm.kind])
              )}

              {/* Dashed sightline from Mito to tracked objective or next-hop portal */}
              {guide ? (
                <line
                  x1={snapshot.player.x}
                  y1={snapshot.player.y}
                  x2={guide.x}
                  y2={guide.y}
                  stroke="#d4b262"
                  strokeOpacity="0.72"
                  strokeWidth="0.9"
                  strokeDasharray="2.2 1.8"
                />
              ) : null}

              {/* Interactive Triggers: Portals, Inspects, NPCs */}
              {snapshot.markers.map((marker) => {
                if (marker.kind === 'portal') {
                  return (
                    <g key={marker.id}>
                      <polygon
                        points={`${marker.x},${marker.y - 3.1} ${marker.x + 3.1},${marker.y} ${marker.x},${marker.y + 3.1} ${marker.x - 3.1},${marker.y}`}
                        fill="#d4b262"
                        stroke="#24313d"
                        strokeWidth="0.7"
                      />
                    </g>
                  );
                }
                if (marker.kind === 'npc') {
                  return (
                    <circle
                      key={marker.id}
                      cx={marker.x}
                      cy={marker.y}
                      r={2.8}
                      fill="#52b788"
                      stroke="#1d2b28"
                      strokeWidth="0.7"
                    />
                  );
                }
                return (
                  <circle
                    key={marker.id}
                    cx={marker.x}
                    cy={marker.y}
                    r={2.1}
                    fill="#4ab5aa"
                    stroke="#1b2d30"
                    strokeWidth="0.65"
                  />
                );
              })}

              {/* Highlighted Objective Target Ring (static, crisp, zero pulsing) */}
              {guide ? (
                <circle
                  data-testid="minimap-objective-ring"
                  cx={guide.x}
                  cy={guide.y}
                  r={5.1}
                  fill="none"
                  stroke="#e3c068"
                  strokeWidth="1.25"
                />
              ) : null}

              {/* Playable Mito Directional Arrow */}
              <g
                data-testid="minimap-player-arrow"
                transform={`translate(${snapshot.player.x}, ${snapshot.player.y}) rotate(${snapshot.player.headingDegrees})`}
              >
                <polygon
                  points="0,-4.4 3.1,3.2 0,1.4 -3.1,3.2"
                  fill="#f4f8fb"
                  stroke="#182430"
                  strokeWidth="0.9"
                />
              </g>
            </svg>
          </div>

          {/* Active Objective Bearing & Distance Readout */}
          {guide && guideCardinalLabel ? (
            <div
              data-testid="minimap-objective-guide"
              data-cross-zone={guide.isCrossZone ? 'true' : 'false'}
              className="glass-inset px-2.5 py-1.5 space-y-0.5"
            >
              <div className="flex items-center justify-between gap-1.5 text-[10px] font-bold">
                <span className="inline-flex items-center gap-1 text-[var(--accent-gold)] uppercase tracking-[0.08em]">
                  <Navigation className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>{guideCardinalLabel}</span>
                </span>
                <span className="text-[var(--ink-primary)] tabular-nums">
                  {t('minimap.distanceMeters', { meters: guide.distanceMeters })}
                </span>
              </div>
              <p className="truncate text-[10px] font-semibold text-[var(--ink-secondary)]">
                {guide.isCrossZone && guide.viaPortalLabelKey
                  ? t('minimap.viaPortal', { portal: t(guide.viaPortalLabelKey) })
                  : t(guide.labelKey)}
              </p>
            </div>
          ) : null}

          {/* Compact Symbol Key */}
          <div className="flex items-center justify-between gap-1.5 px-0.5 text-[9px] font-semibold text-[var(--ink-muted)]">
            <span className="inline-flex items-center gap-1">
              <span
                aria-hidden="true"
                className="inline-block h-2 w-2 rotate-45 bg-[#d4b262]"
              />
              <span>{t('minimap.legendPortal')}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                aria-hidden="true"
                className="inline-block h-2 w-2 rounded-full bg-[#52b788]"
              />
              <span>{t('minimap.legendNpc')}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                aria-hidden="true"
                className="inline-block h-2 w-2 rounded-full bg-[#4ab5aa]"
              />
              <span>{t('minimap.legendInspect')}</span>
            </span>
          </div>
        </div>
      ) : null}
    </aside>
  );
}
