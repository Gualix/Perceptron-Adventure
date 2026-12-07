import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Box } from 'lucide-react';
import type { AvatarAppearance } from '../../content/avatarCatalog';
import type {
  MitoStudioController,
  MitoStudioTelemetry,
} from '../../engine/mitoStudioScene';
import type {
  PreviewAngle,
  PreviewAnimationPose,
  PreviewZoom,
} from '../../core/avatar';

interface ProtagonistStudio3DProps {
  readonly name: string;
  readonly appearance: AvatarAppearance;
  readonly angle: PreviewAngle;
  readonly zoom: PreviewZoom;
  readonly pose?: PreviewAnimationPose;
  readonly reducedMotion?: boolean;
  readonly onTelemetryChange?: (telemetry: MitoStudioTelemetry | null) => void;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

/**
 * 100% Procedural Modular 3D Character Studio for Mito (Three.js lazy-loaded on demand).
 * No 2D toggle or GLB import controls — purely procedural low-poly geometry & PBR materials.
 */
export function ProtagonistStudio3D({
  name,
  appearance,
  angle,
  zoom,
  pose = 'idle',
  reducedMotion = false,
  onTelemetryChange,
  t,
}: ProtagonistStudio3DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<MitoStudioController | null>(null);
  const initialAppearanceRef = useRef(appearance);
  const initialAngleRef = useRef(angle);
  const initialZoomRef = useRef(zoom);
  const initialPoseRef = useRef(pose);
  const initialReducedRef = useRef(reducedMotion);

  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [contextLost, setContextLost] = useState(false);

  // Lazy-import Three.js procedural character studio on mount
  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    setLoadState('loading');
    void import('../../engine/mitoStudioScene')
      .then(({ createMitoStudio }) => {
        if (cancelled || !canvasRef.current) {
          return;
        }
        const controller = createMitoStudio({
          canvas: canvasRef.current,
          initialAppearance: initialAppearanceRef.current,
          initialAngle: initialAngleRef.current,
          initialZoom: initialZoomRef.current,
          initialPose: initialPoseRef.current,
          reducedMotion: initialReducedRef.current,
          onContextLostChange: (lost) => {
            if (!cancelled) {
              setContextLost(lost);
            }
          },
          onTelemetry: (snap) => {
            if (!cancelled) {
              onTelemetryChange?.(snap);
            }
          },
        });
        controllerRef.current = controller;
        onTelemetryChange?.(controller.getTelemetry());
        setLoadState('ready');
      })
      .catch(() => {
        if (!cancelled) {
          setLoadState('error');
          onTelemetryChange?.(null);
        }
      });

    return () => {
      cancelled = true;
      if (controllerRef.current) {
        controllerRef.current.dispose();
        controllerRef.current = null;
      }
    };
  }, [onTelemetryChange]);

  // Keep refs & live studio in sync without recreating WebGL context
  useEffect(() => {
    initialAppearanceRef.current = appearance;
    controllerRef.current?.updateAppearance(appearance);
  }, [appearance]);

  useEffect(() => {
    initialAngleRef.current = angle;
    initialZoomRef.current = zoom;
    controllerRef.current?.setViewPreset(angle, zoom);
  }, [angle, zoom]);

  useEffect(() => {
    initialPoseRef.current = pose;
    controllerRef.current?.setAnimationPose(pose);
  }, [pose]);

  useEffect(() => {
    initialReducedRef.current = reducedMotion;
    controllerRef.current?.setReducedMotion(reducedMotion);
  }, [reducedMotion]);

  return (
    <div
      className="space-y-2.5"
      data-testid="protagonist-studio-wrapper"
      data-studio-mode="3d"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--accent-gold)]">
          <Box className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{t('creator.studio3d.modeLabel3d')}</span>
        </span>
      </div>

      <div
        className="relative w-full h-[340px] sm:h-[370px] overflow-hidden rounded-2xl border border-[var(--panel-border-strong)] bg-gradient-to-b from-[#3d9be6] via-[#7cc9f7] to-[#cdeec4] elevation-0"
        data-testid="mito-studio-3d"
        data-studio-load-state={loadState}
      >
        {/* Isolated WebGL Canvas (zero backdrop-blur overlays) */}
        <canvas
          ref={canvasRef}
          data-testid="mito-studio-canvas"
          aria-label={t('creator.studio3d.canvasAria', { playerName: name })}
          className="block h-full w-full touch-none outline-none cursor-grab active:cursor-grabbing"
        />

        {/* Bottom theme-aware Neumorphic nameplate (zero backdrop-blur over WebGL) */}
        <div className="pointer-events-none absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
          <span className="glass-badge px-3 py-1 font-display text-xs font-bold text-[var(--ink-primary)]">
            {name}
          </span>
          <span className="glass-badge px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-sky)]">
            {t('creator.studio3d.dragHint')}
          </span>
        </div>

        {loadState === 'loading' ? (
          <div
            role="status"
            aria-live="polite"
            className="absolute inset-0 flex items-center justify-center bg-[var(--panel-solid)]/90 p-4 text-center"
          >
            <p className="glass-badge px-4 py-2.5 text-xs font-bold text-[var(--ink-primary)]">
              {t('creator.studio3d.loading')}
            </p>
          </div>
        ) : null}

        {loadState === 'error' ? (
          <div
            role="alert"
            className="absolute inset-0 flex items-center justify-center bg-[var(--panel-solid)]/95 p-5 text-center"
          >
            <div className="max-w-xs space-y-2">
              <AlertTriangle
                className="mx-auto h-6 w-6 text-[var(--accent-gold)]"
                aria-hidden="true"
              />
              <p className="text-xs font-bold text-[var(--ink-primary)]">
                {t('techDemo3d.errorTitle')}
              </p>
              <p className="text-[11px] text-[var(--ink-secondary)]">
                {t('techDemo3d.errorFallback')}
              </p>
            </div>
          </div>
        ) : null}

        {contextLost ? (
          <div
            role="alert"
            className="glass-status-danger elevation-3 absolute top-2.5 left-2.5 right-2.5 px-3 py-1.5 text-[11px] font-bold text-center"
          >
            {t('techDemo3d.contextLostNotice')}
          </div>
        ) : null}
      </div>
    </div>
  );
}
