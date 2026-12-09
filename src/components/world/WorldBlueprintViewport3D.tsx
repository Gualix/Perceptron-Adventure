import { useEffect, useRef, useState } from 'react';
import { Compass, RotateCcw } from 'lucide-react';
import type { RenderQualityPreset } from '../../core/engineBenchmark';
import type { DioramaPalette } from '../../core/settings';
import type { WorldMapBlueprint } from '../../core/worldGenerator';
import type {
  BlueprintPreviewController,
  BlueprintPreviewTelemetry,
} from '../../engine/worldBlueprintPreviewScene';

interface WorldBlueprintViewport3DProps {
  readonly blueprint: WorldMapBlueprint;
  readonly reducedMotion?: boolean;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

const PALETTES: readonly DioramaPalette[] = ['adventure', 'dusk', 'frost'] as const;
const QUALITIES: readonly RenderQualityPreset[] = ['low', 'medium', 'high'] as const;

/**
 * Lazy-loaded 3D viewport for previewing procedural `WorldMapBlueprint` maps.
 * Dynamically imports `worldBlueprintPreviewScene` inside `useEffect` so 0 KB
 * of Three.js enters the cold bundle.
 */
export function WorldBlueprintViewport3D({
  blueprint,
  reducedMotion = false,
  t,
}: WorldBlueprintViewport3DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<BlueprintPreviewController | null>(null);
  const initialBlueprintRef = useRef(blueprint);
  const initialReducedRef = useRef(reducedMotion);

  const [ready, setReady] = useState(false);
  const [palette, setPalette] = useState<DioramaPalette>('adventure');
  const [quality, setQuality] = useState<RenderQualityPreset>('medium');
  const [telemetry, setTelemetry] = useState<BlueprintPreviewTelemetry | null>(null);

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
          initialPalette: 'adventure',
          initialQuality: 'medium',
          reducedMotion: initialReducedRef.current,
          onTelemetry: (next) => {
            if (!cancelled) {
              setTelemetry(next);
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

  const handleSelectPalette = (next: DioramaPalette) => {
    setPalette(next);
    controllerRef.current?.setPalette(next);
  };

  const handleSelectQuality = (next: RenderQualityPreset) => {
    setQuality(next);
    controllerRef.current?.setQuality(next);
  };

  return (
    <div className="glass-subcard overflow-hidden flex flex-col">
      {/* Top Viewport Toolbar */}
      <div className="px-3.5 py-2.5 border-b glass-divider flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-emerald-700 dark:text-emerald-300">
            <Compass className="h-3 w-3" aria-hidden="true" />
            {telemetry
              ? t('e28.telemetry.dimensions', {
                  spanX: telemetry.approxSpanX,
                  spanZ: telemetry.approxSpanZ,
                })
              : '...'}
          </span>
          {telemetry ? (
            <>
              <span
                className={`rounded-full px-2.5 py-0.5 tabular-nums ${
                  telemetry.withinDrawCallBudget
                    ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                    : 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                }`}
              >
                {t('e28.telemetry.drawCalls', { dc: telemetry.drawCalls })}
              </span>
              <span className="rounded-full bg-slate-500/10 px-2.5 py-0.5 text-[var(--ink-secondary)] tabular-nums">
                {t('e28.telemetry.triangles', {
                  tris: telemetry.triangles.toLocaleString(),
                })}
              </span>
              <span className="rounded-full bg-slate-500/10 px-2.5 py-0.5 text-[var(--ink-secondary)] tabular-nums">
                {t('e28.telemetry.instances', { count: telemetry.instanceCount })}
              </span>
            </>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="segmented-track inline-flex gap-0.5 p-0.5">
            {PALETTES.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => handleSelectPalette(p)}
                className={`btn-tactile segmented-item px-2 py-0.5 text-[10px] font-bold uppercase cursor-pointer ${
                  palette === p ? 'segmented-item-active' : 'segmented-item-idle'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
          <div className="segmented-track inline-flex gap-0.5 p-0.5">
            {QUALITIES.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => handleSelectQuality(q)}
                className={`btn-tactile segmented-item px-2 py-0.5 text-[10px] font-bold uppercase cursor-pointer ${
                  quality === q ? 'segmented-item-active' : 'segmented-item-idle'
                }`}
              >
                {q}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => controllerRef.current?.resetCamera()}
            className="btn-tactile pill-option inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>{t('e28.actions.resetCamera')}</span>
          </button>
        </div>
      </div>

      {/* 3D WebGL2 Canvas */}
      <div className="relative h-[360px] sm:h-[430px] w-full bg-slate-900/10">
        <canvas
          ref={canvasRef}
          data-testid="world-generator-3d-canvas"
          className="h-full w-full block cursor-grab active:cursor-grabbing"
        />
        {!ready ? (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-900/35 backdrop-blur-xs text-xs font-bold text-white">
            {t('e28.telemetry.loading3d')}
          </div>
        ) : null}
      </div>

      <div className="px-3.5 py-2 border-t glass-divider text-[11px] text-[var(--ink-muted)]">
        {t('e28.telemetry.orbitHint')}
      </div>
    </div>
  );
}
