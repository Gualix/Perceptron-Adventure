/**
 * Lazy-loaded 3D Live NPC Studio Viewport (Floating Sky Island Stage).
 *
 * Placed under `src/components/world/` to respect architectural layer rules
 * (Admin UI never imports Three.js or `src/engine/*` directly) and keep
 * Three.js strictly at 0 KB in the cold entry bundle.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import type { CustomNpcDefinition } from '../../../packages/contracts/src/index';
import { customNpcToRuntimeNpcDef } from '../../core/npcStudio';
import type {
  NpcPortraitSceneController,
  NpcStudioCameraAngle,
} from '../../engine/npcPortraitScene';

export type { NpcStudioCameraAngle };

export interface NpcStudioViewport3DProps {
  readonly npc: CustomNpcDefinition;
  readonly reducedMotion?: boolean;
  readonly frameless?: boolean;
  readonly angle?: NpcStudioCameraAngle;
  readonly zoom?: number;
  readonly viewResetNonce?: number;
  readonly ariaLabel: string;
}

export function NpcStudioViewport3D({
  npc,
  reducedMotion = false,
  frameless = false,
  angle = 'front',
  zoom = 1,
  viewResetNonce = 0,
  ariaLabel,
}: NpcStudioViewport3DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<NpcPortraitSceneController | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  const runtimeNpc = useMemo(() => customNpcToRuntimeNpcDef(npc), [npc]);
  const initialNpcRef = useRef(runtimeNpc);
  const initialReducedRef = useRef(reducedMotion);
  const initialAngleRef = useRef(angle);
  const initialZoomRef = useRef(zoom);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let active = true;

    void import('../../engine/npcPortraitScene')
      .then(({ createNpcPortraitScene }) => {
        if (!active || !canvasRef.current) return;
        const controller = createNpcPortraitScene({
          canvas: canvasRef.current,
          npcDef: initialNpcRef.current,
          initialIndicatorState: 'none',
          reducedMotion: initialReducedRef.current,
          stageMode: 'studio',
          initialAngle: initialAngleRef.current,
          initialZoom: initialZoomRef.current,
        });
        controllerRef.current = controller;
        setLoadFailed(false);
      })
      .catch(() => {
        if (active) setLoadFailed(true);
      });

    return () => {
      active = false;
      controllerRef.current?.dispose();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    controllerRef.current?.setNpc(runtimeNpc, 'none');
  }, [runtimeNpc]);

  useEffect(() => {
    controllerRef.current?.setReducedMotion(reducedMotion);
  }, [reducedMotion]);

  useEffect(() => {
    controllerRef.current?.setCameraAngle(angle);
  }, [angle]);

  useEffect(() => {
    controllerRef.current?.setZoom(zoom);
  }, [zoom]);

  useEffect(() => {
    if (viewResetNonce > 0) {
      controllerRef.current?.resetView();
    }
  }, [viewResetNonce]);

  if (loadFailed) {
    return (
      <div
        role="img"
        aria-label={ariaLabel}
        className="flex h-full min-h-[320px] w-full items-center justify-center rounded-2xl text-xs font-semibold text-white/80"
      >
        {npc.name}
      </div>
    );
  }

  return (
    <div
      className={
        frameless
          ? 'relative h-full w-full cursor-grab active:cursor-grabbing'
          : 'relative h-[320px] w-full overflow-hidden rounded-2xl border border-[var(--panel-border-strong)] bg-gradient-to-b from-[#1a3a66]/80 via-[#152d52]/85 to-[#0e203b]/95 cursor-grab active:cursor-grabbing'
      }
    >
      <canvas
        ref={canvasRef}
        aria-label={ariaLabel}
        data-testid="npc-studio-3d-canvas"
        className="block h-full w-full touch-none"
      />
    </div>
  );
}
