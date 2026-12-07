import { useEffect, useMemo, useRef, useState } from 'react';
import { Compass, MessageSquare, Sparkles } from 'lucide-react';
import { ALDEA_BRISA_NARRATIVE_CATALOG } from '../../content/narrativeCatalog';
import {
  findNpcDef,
  type NpcDef,
  type NpcIndicatorState,
} from '../../core/narrativeEngine';
import type { NpcPortraitSceneController } from '../../engine/npcPortraitScene';
import type { WorldSceneManagerController } from '../../engine/sceneManager';
import { useOptionalNarrative } from '../world/NarrativeContext';

type TranslateFn = (
  key: string,
  params?: Readonly<Record<string, string | number>>
) => string;

interface BaseNpcInstanceProps {
  readonly npcId: string;
  readonly indicatorOverride?: NpcIndicatorState;
  readonly t: TranslateFn;
}

export interface SceneBridgeNpcInstanceProps extends BaseNpcInstanceProps {
  readonly mode: 'scene-bridge';
  readonly sceneController: WorldSceneManagerController | null;
  readonly isInProximity: boolean;
  readonly isModalOpen: boolean;
  readonly onInteract: (npcId: string) => void;
}

export interface PortraitNpcInstanceProps extends BaseNpcInstanceProps {
  readonly mode: 'portrait';
  readonly reducedMotion?: boolean;
  readonly className?: string;
}

export type NPCInstanceProps = SceneBridgeNpcInstanceProps | PortraitNpcInstanceProps;

function getIndicatorMeta(
  indicatorState: NpcIndicatorState,
  t: TranslateFn
): {
  readonly label: string;
  readonly accentClass: string;
} | null {
  switch (indicatorState) {
    case 'quest_objective':
      return {
        label: t('narrative.ui.indicatorQuestObjective'),
        accentClass: 'text-[var(--accent-gold)]',
      };
    case 'quest_available':
      return {
        label: t('narrative.ui.indicatorQuestAvailable'),
        accentClass: 'text-[var(--accent-emerald-deep)]',
      };
    case 'dialogue':
      return {
        label: t('narrative.ui.indicatorDialogue'),
        accentClass: 'text-[var(--accent-sky)]',
      };
    case 'none':
      return null;
  }
}

function IndicatorGlyph({
  indicatorState,
  className,
}: {
  readonly indicatorState: NpcIndicatorState;
  readonly className?: string;
}) {
  if (indicatorState === 'quest_objective') {
    return <Compass className={className} aria-hidden="true" />;
  }
  if (indicatorState === 'quest_available') {
    return <Sparkles className={className} aria-hidden="true" />;
  }
  return <MessageSquare className={className} aria-hidden="true" />;
}

function NpcSceneBridge({
  npcDef,
  indicatorState,
  sceneController,
  isInProximity,
  isModalOpen,
  onInteract,
  t,
}: {
  readonly npcDef: NpcDef;
  readonly indicatorState: NpcIndicatorState;
  readonly sceneController: WorldSceneManagerController | null;
  readonly isInProximity: boolean;
  readonly isModalOpen: boolean;
  readonly onInteract: (npcId: string) => void;
  readonly t: TranslateFn;
}) {
  // Declaratively keep the in-world procedural NPC rig's diegetic indicator synchronized
  useEffect(() => {
    sceneController?.setNpcIndicator(npcDef.id, indicatorState);
  }, [indicatorState, npcDef.id, sceneController]);

  if (!isInProximity || isModalOpen) {
    return null;
  }

  const indicatorMeta = getIndicatorMeta(indicatorState, t);

  return (
    <div
      role="region"
      aria-live="polite"
      data-testid="interaction-prompt"
      data-npc-instance="scene-bridge"
      data-npc-id={npcDef.id}
      data-trigger-id={`npc_${npcDef.id}`}
      data-trigger-kind="npc"
      data-indicator-state={indicatorState}
      className="pointer-events-auto glass-panel glass-panel-gold flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 w-full max-w-xl"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="glass-inset inline-flex h-8 w-8 shrink-0 items-center justify-center font-display text-xs font-bold text-[var(--accent-gold)]">
          {t('interaction.interactKeyBadge')}
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em]">
            <span className="text-[var(--ink-muted)]">{t('narrative.ui.npcBadge')}</span>
            {indicatorMeta ? (
              <>
                <span className="text-[var(--ink-muted)]" aria-hidden="true">
                  ·
                </span>
                <span
                  data-testid="npc-indicator-badge"
                  className={`inline-flex items-center gap-1 ${indicatorMeta.accentClass}`}
                >
                  <IndicatorGlyph
                    indicatorState={indicatorState}
                    className="h-3 w-3 shrink-0"
                  />
                  <span>{indicatorMeta.label}</span>
                </span>
              </>
            ) : null}
          </div>
          <p className="truncate text-xs sm:text-sm font-bold text-[var(--ink-primary)]">
            {t(npcDef.nameKey)}{' '}
            <span className="text-[11px] font-medium text-[var(--ink-secondary)]">
              · {t(npcDef.roleKey)}
            </span>
          </p>
        </div>
      </div>

      <button
        type="button"
        data-testid="interact-cta"
        onClick={() => onInteract(npcDef.id)}
        className="btn-tactile btn-lime-cta inline-flex min-h-[38px] items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold cursor-pointer"
      >
        <IndicatorGlyph
          indicatorState={indicatorState}
          className="h-3.5 w-3.5 shrink-0"
        />
        <span>{t(npcDef.triggerActionKey)}</span>
      </button>
    </div>
  );
}

function NpcPortraitViewer({
  npcDef,
  indicatorState,
  reducedMotion,
  className,
  t,
}: {
  readonly npcDef: NpcDef;
  readonly indicatorState: NpcIndicatorState;
  readonly reducedMotion: boolean;
  readonly className?: string;
  readonly t: TranslateFn;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<NpcPortraitSceneController | null>(null);
  const initialNpcRef = useRef(npcDef);
  const initialIndicatorRef = useRef(indicatorState);
  const initialReducedRef = useRef(reducedMotion);

  const [status, setStatus] = useState<'loading' | 'ready' | 'fallback'>('loading');
  const [contextLost, setContextLost] = useState(false);

  // Lazy-import the 3D portrait engine only when rendered (0 KB Three.js in cold bundle)
  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    void import('../../engine/npcPortraitScene')
      .then(({ createNpcPortraitScene }) => {
        if (cancelled || !canvasRef.current) {
          return;
        }
        const controller = createNpcPortraitScene({
          canvas: canvasRef.current,
          npcDef: initialNpcRef.current,
          initialIndicatorState: initialIndicatorRef.current,
          reducedMotion: initialReducedRef.current,
          onContextLostChange: (lost) => {
            if (!cancelled) {
              setContextLost(lost);
            }
          },
        });
        controllerRef.current = controller;
        setStatus('ready');
      })
      .catch(() => {
        if (!cancelled) {
          setStatus('fallback');
        }
      });

    return () => {
      cancelled = true;
      if (controllerRef.current) {
        controllerRef.current.dispose();
        controllerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    controllerRef.current?.setNpc(npcDef, indicatorState);
  }, [indicatorState, npcDef]);

  useEffect(() => {
    controllerRef.current?.setIndicatorState(indicatorState);
  }, [indicatorState]);

  useEffect(() => {
    controllerRef.current?.setReducedMotion(reducedMotion);
  }, [reducedMotion]);

  const npcName = t(npcDef.nameKey);
  const indicatorMeta = getIndicatorMeta(indicatorState, t);

  return (
    <div
      data-testid="npc-portrait-viewer"
      data-npc-instance="portrait"
      data-npc-id={npcDef.id}
      data-indicator-state={indicatorState}
      data-portrait-status={contextLost ? 'fallback' : status}
      className={`glass-inset relative flex flex-col items-center justify-between overflow-hidden rounded-2xl ${
        className ?? 'h-[164px] w-[124px] sm:h-[188px] sm:w-[144px]'
      }`}
    >
      <canvas
        ref={canvasRef}
        data-testid="npc-portrait-canvas"
        aria-label={t('narrative.ui.portraitAria', { name: npcName })}
        className={`block h-full w-full ${
          status === 'fallback' || contextLost ? 'opacity-0' : 'opacity-100'
        }`}
      />

      {status === 'loading' ? (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-2 text-center"
        >
          <span className="text-[10px] font-semibold text-[var(--ink-muted)] leading-snug">
            {t('narrative.ui.portraitLoading')}
          </span>
        </div>
      ) : null}

      {status === 'fallback' || contextLost ? (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-3 text-center">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--panel-border-strong)] font-display text-lg font-bold text-white"
            style={{ backgroundColor: npcDef.palette.tunicHex }}
            aria-hidden="true"
          >
            {npcName.slice(0, 1).toUpperCase()}
          </div>
          <span className="text-xs font-bold text-[var(--ink-primary)]">{npcName}</span>
        </div>
      ) : null}

      {indicatorMeta ? (
        <div
          data-testid="npc-portrait-indicator"
          className="pointer-events-none absolute inset-x-1.5 bottom-1.5 glass-badge px-2 py-0.5 flex items-center justify-center gap-1 text-[10px] font-bold"
        >
          <IndicatorGlyph
            indicatorState={indicatorState}
            className={`h-3 w-3 shrink-0 ${indicatorMeta.accentClass}`}
          />
          <span className={`truncate ${indicatorMeta.accentClass}`}>
            {indicatorMeta.label}
          </span>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Dual-mode NPCInstance component for Alma & Elara (Stage E17).
 *
 * - `mode="scene-bridge"`: Synchronizes the procedural Low Poly NPC rig inside the active
 *   3D WorldSceneManager with centralized narrative state and renders the integrated
 *   proximity interaction indicator when Mito is near the NPC.
 * - `mode="portrait"`: Lazily mounts an isolated matte Low Poly 3D portrait scene reusing
 *   the exact same procedural rig, idle breathing animation, and diegetic status indicator
 *   (strictly zero Three.js imports in the cold bundle).
 */
export function NPCInstance(props: NPCInstanceProps) {
  const narrative = useOptionalNarrative();
  const catalog = narrative?.catalog ?? ALDEA_BRISA_NARRATIVE_CATALOG;

  const npcDef = useMemo(() => findNpcDef(catalog, props.npcId), [catalog, props.npcId]);

  if (!npcDef) {
    return null;
  }

  const indicatorState: NpcIndicatorState =
    props.indicatorOverride ?? narrative?.npcIndicators[npcDef.id] ?? 'dialogue';

  if (props.mode === 'scene-bridge') {
    return (
      <NpcSceneBridge
        npcDef={npcDef}
        indicatorState={indicatorState}
        sceneController={props.sceneController}
        isInProximity={props.isInProximity}
        isModalOpen={props.isModalOpen}
        onInteract={props.onInteract}
        t={props.t}
      />
    );
  }

  return (
    <NpcPortraitViewer
      npcDef={npcDef}
      indicatorState={indicatorState}
      reducedMotion={props.reducedMotion ?? false}
      className={props.className}
      t={props.t}
    />
  );
}
