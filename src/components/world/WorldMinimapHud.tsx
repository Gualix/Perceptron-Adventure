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
      className={`pointer-events-auto absolute top-[62px] right-3 sm:right-4 z-20 world-hud-surface ${
        expanded ? 'w-[156px] sm:w-[166px]' : 'w-fit'
      }`}
    >
      {/* Compact Cardinal Compass Bar */}
      <div
        className={`flex items-center justify-between gap-2 px-2.5 py-1.5 ${
          expanded ? 'border-b world-hud-divider' : ''
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <Compass
            className="h-3.5 w-3.5 shrink-0 text-[var(--world-hud-gold)]"
            aria-hidden="true"
          />
          <span
            data-testid="compass-heading"
            className="font-display text-[11px] font-bold text-[var(--world-hud-ink)] tabular-nums whitespace-nowrap"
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
          className="world-hud-btn-ghost inline-flex h-6 items-center gap-0.5 px-1.5 text-[10px] font-bold text-[var(--world-hud-ink-secondary)] cursor-pointer"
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
        <div className="p-2 space-y-1.5">
          {/* Compact Circular Radar Surface */}
          <div className="relative mx-auto h-[122px] w-[122px] overflow-hidden rounded-full border border-white/15 bg-[#071321]/55">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 text-[9px] font-bold tracking-wider text-[var(--world-hud-gold)]"
            >
              {t('minimap.cardinals.N')}
            </span>
            <svg
              viewBox="0 0 100 100"
              role="img"
              aria-label={t('minimap.mapAria')}
              data-testid="minimap-svg"
              className="block h-full w-full"
            >
              {/* Subtle compass crosshair ticks */}
              <line
                x1="50"
                y1="8"
                x2="50"
                y2="92"
                stroke="currentColor"
                strokeOpacity="0.1"
                strokeWidth="0.6"
              />
              <line
                x1="8"
                y1="50"
                x2="92"
                y2="50"
                stroke="currentColor"
                strokeOpacity="0.1"
                strokeWidth="0.6"
              />

              {/* Walkable terrain / room footprints */}
              {snapshot.walkableShapes.map((shape, idx) =>
                renderFootprint(
                  shape,
                  `walk-${idx}`,
                  'rgba(104, 150, 96, 0.28)',
                  'rgba(148, 194, 138, 0.5)',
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
                  stroke="#ecd082"
                  strokeOpacity="0.78"
                  strokeWidth="0.95"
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
                        fill="#e3c068"
                        stroke="#16222e"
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
                      stroke="#162520"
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
                    stroke="#14262a"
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
                  stroke="#f0d27a"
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
                  fill="#ffffff"
                  stroke="#101c28"
                  strokeWidth="0.9"
                />
              </g>
            </svg>
          </div>

          {/* Concise Objective Bearing & Distance Readout */}
          {guide && guideCardinalLabel ? (
            <div
              data-testid="minimap-objective-guide"
              data-cross-zone={guide.isCrossZone ? 'true' : 'false'}
              className="px-1 pt-0.5 space-y-0.5"
            >
              <div className="flex items-center justify-between gap-1.5 text-[10px] font-bold">
                <span className="inline-flex items-center gap-1 text-[var(--world-hud-gold)] uppercase tracking-[0.08em]">
                  <Navigation className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                  <span>{guideCardinalLabel}</span>
                </span>
                <span className="text-[var(--world-hud-ink)] tabular-nums">
                  {t('minimap.distanceMeters', { meters: guide.distanceMeters })}
                </span>
              </div>
              <p className="truncate text-[10px] font-medium text-[var(--world-hud-ink-secondary)]">
                {guide.isCrossZone && guide.viaPortalLabelKey
                  ? t('minimap.viaPortal', { portal: t(guide.viaPortalLabelKey) })
                  : t(guide.labelKey)}
              </p>
            </div>
          ) : null}
        </div>
      ) : null}
    </aside>
  );
}
