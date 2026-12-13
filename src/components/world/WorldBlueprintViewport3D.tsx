import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Grid2x2,
  Home,
  Minus,
  MousePointer2,
  Move,
  Plus,
  RotateCw,
  Square,
} from 'lucide-react';
import type { RenderQualityPreset } from '../../core/engineBenchmark';
import type { DioramaPalette } from '../../core/settings';
import type { AtmospherePreferences } from '../../core/weatherSystem';
import type {
  WorldMapBlueprint,
  WorldReliefStamp,
  WorldReliefStampMode,
} from '../../core/worldGenerator';
import type {
  WorldStudioCameraMode,
  WorldStudioLayerVisibility,
  WorldStudioNavMode,
  WorldStudioTerrainInspection,
} from '../../core/worldStudioState';
import type {
  BlueprintPreviewController,
  BlueprintPreviewTelemetry,
  CameraAxisProjection2D,
  WorldStudioInteriorPreviewConfig,
} from '../../engine/worldBlueprintPreviewScene';

export type { BlueprintPreviewTelemetry, WorldStudioInteriorPreviewConfig };

interface WorldBlueprintViewport3DProps {
  readonly blueprint: WorldMapBlueprint;
  readonly palette: DioramaPalette;
  readonly atmosphere?: AtmospherePreferences;
  readonly quality: RenderQualityPreset;
  readonly layers: WorldStudioLayerVisibility;
  readonly gridVisible: boolean;
  readonly onToggleGrid: () => void;
  readonly reticleVisible: boolean;
  readonly reticleRadiusMeters: number;
  readonly sculptEnabled?: boolean;
  readonly sculptBrushMode?: WorldReliefStampMode;
  readonly sculptBrushRadius?: number;
  readonly sculptBrushIntensity?: number;
  readonly onSculptStamp?: (stamp: WorldReliefStamp) => void;
  readonly interiorPreview?: WorldStudioInteriorPreviewConfig;
  readonly reducedMotion?: boolean;
  readonly onTelemetry?: (telemetry: BlueprintPreviewTelemetry) => void;
  readonly onInspectPoint?: (point: WorldStudioTerrainInspection | null) => void;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

const DEFAULT_AXES: CameraAxisProjection2D = {
  x: { dx: -0.78, dy: 0.44, z: 0.42 },
  y: { dx: 0, dy: -0.92, z: 0.35 },
  z: { dx: 0.78, dy: 0.44, z: 0.42 },
};

const CAMERA_MODES: readonly WorldStudioCameraMode[] = [
  'perspective',
  'orthographic',
  'top',
] as const;

/**
 * Lazy-loaded 3D viewport for PERCEPTRON World Studio.
 * Dynamically imports `worldBlueprintPreviewScene` inside `useEffect` so 0 KB
 * of Three.js enters the cold bundle.
 */
export function WorldBlueprintViewport3D({
  blueprint,
  palette,
  atmosphere,
  quality,
  layers,
  gridVisible,
  onToggleGrid,
  reticleVisible,
  reticleRadiusMeters,
  sculptEnabled = false,
  sculptBrushMode = 'raise',
  sculptBrushRadius = 4.8,
  sculptBrushIntensity = 0.55,
  onSculptStamp,
  interiorPreview,
  reducedMotion = false,
  onTelemetry,
  onInspectPoint,
  t,
}: WorldBlueprintViewport3DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<BlueprintPreviewController | null>(null);

  const initialBlueprintRef = useRef(blueprint);
  const initialPaletteRef = useRef(palette);
  const initialAtmosphereRef = useRef(atmosphere);
  const initialQualityRef = useRef(quality);
  const initialLayersRef = useRef(layers);
  const initialGridRef = useRef(gridVisible);
  const initialReticleVisibleRef = useRef(reticleVisible);
  const initialReticleRadiusRef = useRef(reticleRadiusMeters);
  const initialSculptConfigRef = useRef({
    enabled: sculptEnabled,
    mode: sculptBrushMode,
    radiusMeters: sculptBrushRadius,
    intensity: sculptBrushIntensity,
  });
  const initialInteriorPreviewRef = useRef(interiorPreview);
  const initialReducedRef = useRef(reducedMotion);
  const onTelemetryRef = useRef(onTelemetry);
  const onInspectPointRef = useRef(onInspectPoint);
  const onSculptStampRef = useRef(onSculptStamp);

  useEffect(() => {
    onTelemetryRef.current = onTelemetry;
    onInspectPointRef.current = onInspectPoint;
    onSculptStampRef.current = onSculptStamp;
  }, [onTelemetry, onInspectPoint, onSculptStamp]);

  const [ready, setReady] = useState(false);
  const [cameraMode, setCameraMode] = useState<WorldStudioCameraMode>('perspective');
  const [navMode, setNavMode] = useState<WorldStudioNavMode>('select');
  const [cameraAxes, setCameraAxes] = useState<CameraAxisProjection2D>(DEFAULT_AXES);
  const [hoverPoint, setHoverPoint] = useState<WorldStudioTerrainInspection | null>(null);

  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    void import('../../engine/worldBlueprintPreviewScene').then(
      ({ createBlueprintPreviewScene }) => {
        if (cancelled || !canvasRef.current) {
          return;
        }
        const ctrl = createBlueprintPreviewScene({
          canvas: canvasRef.current,
          initialBlueprint: initialBlueprintRef.current,
          initialPalette: initialPaletteRef.current,
          initialAtmosphere: initialAtmosphereRef.current,
          initialQuality: initialQualityRef.current,
          initialLayers: initialLayersRef.current,
          initialGridVisible: initialGridRef.current,
          initialCameraMode: 'perspective',
          initialReticleVisible: initialReticleVisibleRef.current,
          initialReticleRadius: initialReticleRadiusRef.current,
          initialSculptConfig: initialSculptConfigRef.current,
          initialInteriorPreview: initialInteriorPreviewRef.current,
          reducedMotion: initialReducedRef.current,
          onTelemetry: (next) => {
            if (!cancelled) {
              onTelemetryRef.current?.(next);
            }
          },
          onCameraAxes: (axes) => {
            if (!cancelled) {
              setCameraAxes(axes);
            }
          },
          onInspectPoint: (pt) => {
            if (!cancelled) {
              setHoverPoint(pt);
              onInspectPointRef.current?.(pt);
            }
          },
          onSculptStamp: (stamp) => {
            if (!cancelled) {
              onSculptStampRef.current?.(stamp);
            }
          },
        });
        controllerRef.current = ctrl;
        setReady(true);
      }
    );

    return () => {
      cancelled = true;
      controllerRef.current?.dispose();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    controllerRef.current?.setBlueprint(blueprint);
  }, [blueprint]);

  useEffect(() => {
    controllerRef.current?.setPalette(palette);
  }, [palette]);

  useEffect(() => {
    if (atmosphere) {
      controllerRef.current?.setAtmospherePreferences(atmosphere, false);
    }
  }, [atmosphere]);

  useEffect(() => {
    controllerRef.current?.setQuality(quality);
  }, [quality]);

  useEffect(() => {
    controllerRef.current?.setLayers(layers);
  }, [layers]);

  useEffect(() => {
    controllerRef.current?.setGridVisible(gridVisible);
  }, [gridVisible]);

  useEffect(() => {
    controllerRef.current?.setReticleConfig(reticleVisible, reticleRadiusMeters);
  }, [reticleVisible, reticleRadiusMeters]);

  useEffect(() => {
    controllerRef.current?.setSculptConfig({
      enabled: sculptEnabled,
      mode: sculptBrushMode,
      radiusMeters: sculptBrushRadius,
      intensity: sculptBrushIntensity,
    });
  }, [sculptEnabled, sculptBrushMode, sculptBrushRadius, sculptBrushIntensity]);

  useEffect(() => {
    if (interiorPreview) {
      controllerRef.current?.setInteriorPreview(interiorPreview);
    }
  }, [interiorPreview]);

  const handleCameraModeChange = (nextMode: WorldStudioCameraMode) => {
    setCameraMode(nextMode);
    controllerRef.current?.setCameraMode(nextMode);
  };

  const handleNavModeChange = (nextNav: WorldStudioNavMode) => {
    setNavMode(nextNav);
    controllerRef.current?.setNavMode(nextNav);
  };

  // Sort 3D gizmo axes back-to-front so depth overlap feels crisp
  const gizmoCenter = 36;
  const axisScale = 23;
  const axisList = [
    {
      key: 'X',
      color: '#e6a566',
      dx: cameraAxes.x.dx,
      dy: cameraAxes.x.dy,
      z: cameraAxes.x.z,
    },
    {
      key: 'Y',
      color: '#f1f5f9',
      dx: cameraAxes.y.dx,
      dy: cameraAxes.y.dy,
      z: cameraAxes.y.z,
    },
    {
      key: 'Z',
      color: '#b8d7f0',
      dx: cameraAxes.z.dx,
      dy: cameraAxes.z.dy,
      z: cameraAxes.z.z,
    },
  ].sort((a, b) => a.z - b.z);

  const cursorClass =
    navMode === 'pan'
      ? 'cursor-move'
      : navMode === 'rotate'
        ? 'cursor-grab active:cursor-grabbing'
        : 'cursor-crosshair';

  return (
    <div className="relative h-full min-h-[380px] w-full rounded-xl overflow-hidden border border-[#283d54] bg-[#6e98b6] select-none">
      {/* Dedicated WebGL2 Canvas */}
      <canvas
        ref={canvasRef}
        data-testid="world-generator-3d-canvas"
        className={`h-full w-full block ${cursorClass}`}
      />

      {!ready ? (
        <div className="absolute inset-0 flex items-center justify-center bg-[#101c28]/85 text-xs font-semibold text-slate-200">
          {t('e28.telemetry.loading3d')}
        </div>
      ) : null}

      {/* Top-Left Camera Projection Dropdown + Active Sculpt Brush Hint */}
      <div className="absolute top-3 left-3 right-24 z-10 flex flex-wrap items-center gap-2 pointer-events-none">
        <div className="relative inline-flex items-center pointer-events-auto">
          <select
            aria-label={t('e28.studio.cameraModeLabel')}
            data-testid="world-gen-camera-mode"
            value={cameraMode}
            onChange={(e) =>
              handleCameraModeChange(e.target.value as WorldStudioCameraMode)
            }
            className="appearance-none rounded-lg border border-[#314a63] bg-[#182738]/95 pl-3 pr-8 py-1.5 text-xs font-semibold text-slate-100 shadow-md cursor-pointer hover:bg-[#1e3147] focus:outline-none focus:border-[#5b86b0]"
          >
            {CAMERA_MODES.map((mode) => (
              <option key={mode} value={mode} className="bg-[#162434] text-slate-100">
                {t(`e28.studio.cameraModes.${mode}`)}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-slate-300"
            aria-hidden="true"
          />
        </div>

        {interiorPreview?.enabled ? (
          <div
            data-testid="world-gen-interior-badge"
            className="rounded-lg border border-amber-400/40 bg-[#2b1f15]/92 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 shadow-md"
          >
            {t('worldStudioInterior.interiorMode')} ·{' '}
            {t(`developerMode.interiorThemes.${interiorPreview.archetype}`)}
            {interiorPreview.followBiome !== false
              ? ` · ${t(`e28.biomes.${interiorPreview.biome ?? blueprint.biome}`)}`
              : ''}{' '}
            · <span className="tabular-nums">#{interiorPreview.seed}</span>
          </div>
        ) : sculptEnabled && navMode === 'select' ? (
          <div
            data-testid="world-gen-sculpt-hint"
            className="rounded-lg border border-[#3d6488] bg-[#142334]/92 px-2.5 py-1.5 text-[11px] font-semibold text-[#bde0fe] shadow-md"
          >
            {t('e28.studio.sculpt.viewportHint', {
              brush: t(`e28.studio.brushes.${sculptBrushMode}`),
            })}
          </div>
        ) : null}
      </div>

      {/* Top-Right Live Rotating 3D Axis Gizmo (X / Y / Z) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-2.5 right-3 z-10 h-[72px] w-[72px]"
      >
        <svg viewBox="0 0 72 72" className="h-full w-full drop-shadow-sm">
          {axisList.map((axis) => {
            const x2 = gizmoCenter + axis.dx * axisScale;
            const y2 = gizmoCenter + axis.dy * axisScale;
            const lx = gizmoCenter + axis.dx * (axisScale + 9);
            const ly = gizmoCenter + axis.dy * (axisScale + 9);
            return (
              <g key={axis.key}>
                <line
                  x1={gizmoCenter}
                  y1={gizmoCenter}
                  x2={x2}
                  y2={y2}
                  stroke={axis.color}
                  strokeWidth={2}
                  strokeLinecap="round"
                />
                <text
                  x={lx}
                  y={ly + 3}
                  textAnchor="middle"
                  fill={axis.color}
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="ui-sans-serif, system-ui, sans-serif"
                >
                  {axis.key}
                </text>
              </g>
            );
          })}
          <circle cx={gizmoCenter} cy={gizmoCenter} r={2.5} fill="#f8fafc" />
        </svg>
      </div>

      {/* Subtle Terrain Inspection Coordinates Pill (Bottom-Left) */}
      {hoverPoint && !interiorPreview?.enabled ? (
        <div className="pointer-events-none absolute bottom-16 sm:bottom-4 left-3 z-10 rounded-lg border border-[#2c435a] bg-[#142231]/92 px-2.5 py-1 text-[11px] font-medium text-slate-200 tabular-nums shadow-md">
          X {hoverPoint.x.toFixed(1)} · Y {hoverPoint.y.toFixed(2)} m · Z{' '}
          {hoverPoint.z.toFixed(1)} ·{' '}
          <span className="text-[#8fc8f2]">
            {t(`e28.studio.surfaces.${hoverPoint.surface}`)}
          </span>
        </div>
      ) : null}

      {/* Bottom Floating Dark Camera & Grid Dock */}
      <div
        role="toolbar"
        aria-label={t('e28.studio.viewportDockLabel')}
        className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-10 inline-flex items-center gap-1 rounded-xl border border-[#2d445c] bg-[#162434]/95 px-2 py-1.5 shadow-xl"
      >
        <button
          type="button"
          title={t('e28.studio.dock.select')}
          aria-pressed={navMode === 'select'}
          onClick={() => handleNavModeChange('select')}
          className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors cursor-pointer ${
            navMode === 'select'
              ? 'bg-[#3b6082] text-white'
              : 'text-slate-200 hover:bg-[#23374d]'
          }`}
        >
          <MousePointer2 className="h-4 w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          title={t('e28.studio.dock.pan')}
          aria-pressed={navMode === 'pan'}
          onClick={() => handleNavModeChange('pan')}
          className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors cursor-pointer ${
            navMode === 'pan'
              ? 'bg-[#3b6082] text-white'
              : 'text-slate-200 hover:bg-[#23374d]'
          }`}
        >
          <Move className="h-4 w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          title={t('e28.studio.dock.rotate')}
          aria-pressed={navMode === 'rotate'}
          onClick={() => handleNavModeChange('rotate')}
          className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors cursor-pointer ${
            navMode === 'rotate'
              ? 'bg-[#3b6082] text-white'
              : 'text-slate-200 hover:bg-[#23374d]'
          }`}
        >
          <RotateCw className="h-4 w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          title={t('e28.studio.dock.frame')}
          onClick={() => controllerRef.current?.frameAll()}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-200 hover:bg-[#23374d] transition-colors cursor-pointer"
        >
          <Square className="h-4 w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          data-testid="world-gen-grid-btn"
          title={t('e28.studio.dock.toggleGrid')}
          aria-pressed={gridVisible}
          onClick={onToggleGrid}
          className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors cursor-pointer ${
            gridVisible ? 'bg-[#3b6082] text-white' : 'text-slate-200 hover:bg-[#23374d]'
          }`}
        >
          <Grid2x2 className="h-4 w-4" aria-hidden="true" />
        </button>

        <span className="mx-0.5 h-4 w-px bg-[#2b4057]" aria-hidden="true" />

        <button
          type="button"
          title={t('e28.studio.dock.zoomOut')}
          onClick={() => controllerRef.current?.zoomBy(1.2)}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-200 hover:bg-[#23374d] transition-colors cursor-pointer"
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          title={t('e28.studio.dock.zoomIn')}
          onClick={() => controllerRef.current?.zoomBy(0.82)}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-200 hover:bg-[#23374d] transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          title={t('e28.actions.resetCamera')}
          onClick={() => controllerRef.current?.resetCamera()}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-200 hover:bg-[#23374d] transition-colors cursor-pointer"
        >
          <Home className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
