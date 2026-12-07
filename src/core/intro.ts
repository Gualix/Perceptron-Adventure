export type IntroSceneId =
  | 'archipelago'
  | 'seven-domains'
  | 'storm-of-noise'
  | 'dario-expedition'
  | 'first-signal';

export interface IntroSegment {
  readonly id: IntroSceneId;
  readonly index: number;
  readonly titleKey: string;
  readonly subtitleKey: string;
  readonly captionKey: string;
  readonly durationMs: number;
}

export const INTRO_SEGMENTS: readonly IntroSegment[] = [
  {
    id: 'archipelago',
    index: 0,
    titleKey: 'intro.segments.archipelago.title',
    subtitleKey: 'intro.segments.archipelago.subtitle',
    captionKey: 'intro.segments.archipelago.caption',
    durationMs: 12000,
  },
  {
    id: 'seven-domains',
    index: 1,
    titleKey: 'intro.segments.sevenDomains.title',
    subtitleKey: 'intro.segments.sevenDomains.subtitle',
    captionKey: 'intro.segments.sevenDomains.caption',
    durationMs: 13000,
  },
  {
    id: 'storm-of-noise',
    index: 2,
    titleKey: 'intro.segments.stormOfNoise.title',
    subtitleKey: 'intro.segments.stormOfNoise.subtitle',
    captionKey: 'intro.segments.stormOfNoise.caption',
    durationMs: 13000,
  },
  {
    id: 'dario-expedition',
    index: 3,
    titleKey: 'intro.segments.darioExpedition.title',
    subtitleKey: 'intro.segments.darioExpedition.subtitle',
    captionKey: 'intro.segments.darioExpedition.caption',
    durationMs: 12000,
  },
  {
    id: 'first-signal',
    index: 4,
    titleKey: 'intro.segments.firstSignal.title',
    subtitleKey: 'intro.segments.firstSignal.subtitle',
    captionKey: 'intro.segments.firstSignal.caption',
    durationMs: 12000,
  },
] as const;

export function getNextIntroIndex(currentIndex: number): number | null {
  if (currentIndex + 1 >= INTRO_SEGMENTS.length) {
    return null;
  }
  return currentIndex + 1;
}

export function getPreviousIntroIndex(currentIndex: number): number {
  return Math.max(0, currentIndex - 1);
}

export function clampIntroIndex(index: number): number {
  return Math.min(INTRO_SEGMENTS.length - 1, Math.max(0, Math.floor(index)));
}
