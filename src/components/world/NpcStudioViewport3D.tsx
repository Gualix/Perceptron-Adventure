/**
 * Lazy-loaded 3D Live NPC Preview Viewport for the Admin NPC Studio.
 *
 * Placed under `src/components/world/` to respect architectural layer rules
 * (Admin UI never imports Three.js or `src/engine/*` directly) and keep
 * Three.js strictly at 0 KB in the cold entry bundle.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import type { CustomNpcDefinition } from '../../../packages/contracts/src/index';
import { customNpcToRuntimeNpcDef } from '../../core/npcStudio';
import type { NpcPortraitSceneController } from '../../engine/npcPortraitScene';

export interface NpcStudioViewport3DProps {
  readonly npc: CustomNpcDefinition;
  readonly reducedMotion?: boolean;
  readonly ariaLabel: string;
}

export function NpcStudioViewport3D({
  npc,
  reducedMotion = false,
  ariaLabel,
}: NpcStudioViewport3DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<NpcPortraitSceneController | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  const runtimeNpc = useMemo(() => customNpcToRuntimeNpcDef(npc), [npc]);
  const initialNpcRef = useRef(runtimeNpc);
  const initialReducedRef = useRef(reducedMotion);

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

  if (loadFailed) {
    return (
      <div
        role="img"
        aria-label={ariaLabel}
        className="flex h-[260px] w-full items-center justify-center rounded-2xl border border-[var(--panel-border-strong)] bg-[var(--panel-inset)] text-xs text-[var(--ink-muted)]"
      >
        {npc.name}
      </div>
    );
  }

  return (
    <div className="relative h-[280px] w-full overflow-hidden rounded-2xl border border-[var(--panel-border-strong)] bg-gradient-to-b from-[#1a3a66]/80 via-[#152d52]/85 to-[#0e203b]/95">
      <canvas
        ref={canvasRef}
        aria-label={ariaLabel}
        data-testid="npc-studio-3d-canvas"
        className="block h-full w-full"
      />
    </div>
  );
}
