import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, FastForward, Home, Pause, Play } from 'lucide-react';
import {
  clampIntroIndex,
  getNextIntroIndex,
  getPreviousIntroIndex,
  INTRO_SEGMENTS,
} from '../core/intro';
import { IntroSceneArtwork } from '../components/intro/IntroSceneArtwork';
import {
  ParchmentPanel,
  StoneHeader,
  TactileButton,
} from '../components/ui/TactileFrame';

interface IntroScreenProps {
  readonly reducedMotion: boolean;
  readonly onComplete: () => void;
  readonly onSkip: () => void;
  readonly onBack: () => void;
  readonly onGoHome?: () => void;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

export function IntroScreen({
  reducedMotion,
  onComplete,
  onSkip,
  onBack,
  onGoHome,
  t,
}: IntroScreenProps) {
  const [segmentIndex, setSegmentIndex] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(!reducedMotion);

  const segment = INTRO_SEGMENTS[segmentIndex];
  const isLast = segmentIndex === INTRO_SEGMENTS.length - 1;
  const effectiveAutoPlaying = !reducedMotion && isAutoPlaying;

  useEffect(() => {
    if (!effectiveAutoPlaying) {
      return;
    }
    const timer = window.setTimeout(() => {
      const next = getNextIntroIndex(segmentIndex);
      if (next === null) {
        setIsAutoPlaying(false);
      } else {
        setSegmentIndex(next);
      }
    }, segment.durationMs);

    return () => window.clearTimeout(timer);
  }, [effectiveAutoPlaying, segmentIndex, segment.durationMs]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        const next = getNextIntroIndex(segmentIndex);
        if (next === null) {
          onComplete();
        } else {
          setSegmentIndex(next);
        }
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setSegmentIndex((prev) => getPreviousIntroIndex(prev));
      } else if (
        event.key === ' ' &&
        !(document.activeElement instanceof HTMLButtonElement)
      ) {
        event.preventDefault();
        setIsAutoPlaying((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [segmentIndex, onComplete]);

  const handleNext = () => {
    const next = getNextIntroIndex(segmentIndex);
    if (next === null) {
      onComplete();
    } else {
      setSegmentIndex(next);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col justify-center p-4 sm:p-6 lg:p-8">
      <main className="mx-auto w-full max-w-4xl">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <TactileButton variant="stone" onClick={onBack}>
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t('common.backToMenu')}</span>
            </TactileButton>
            {onGoHome ? (
              <TactileButton
                variant="stone"
                onClick={onGoHome}
                aria-label={t('common.backToHomeAria')}
                data-testid="intro-home-btn"
              >
                <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t('common.backToHome')}</span>
              </TactileButton>
            ) : null}
          </div>

          <TactileButton variant="wood" onClick={onSkip}>
            <FastForward className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t('intro.skipCta')}</span>
          </TactileButton>
        </div>

        <StoneHeader
          kicker={t('brand.archipelago')}
          title={t('intro.heading')}
          subtitle={t('intro.stepCounter', {
            current: segmentIndex + 1,
            total: INTRO_SEGMENTS.length,
          })}
        />

        <ParchmentPanel frame="gold" className="mt-3">
          <div className="p-4 sm:p-6 space-y-5">
            {/* Illustrated Low Poly SVG Panel */}
            <div className="glass-inset p-1 overflow-hidden">
              <div className="rounded-xl overflow-hidden">
                <IntroSceneArtwork sceneId={segment.id} ariaLabel={t(segment.titleKey)} />
              </div>
            </div>

            {/* Segment Progress Buttons */}
            <div
              role="group"
              aria-label={t('intro.heading')}
              className="grid grid-cols-5 gap-2"
            >
              {INTRO_SEGMENTS.map((item, idx) => {
                const isCurrent = idx === segmentIndex;
                const isPast = idx < segmentIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={isCurrent ? 'step' : undefined}
                    aria-label={t(item.titleKey)}
                    onClick={() => setSegmentIndex(clampIntroIndex(idx))}
                    className={`btn-tactile h-3 rounded-full transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-[var(--accent-lime)]'
                        : isPast
                          ? 'bg-[var(--accent-sky)]'
                          : 'bg-[var(--progress-track-bg)] border border-[var(--panel-border)]'
                    }`}
                  />
                );
              })}
            </div>

            {/* High-Contrast Narrative Chronicle Plate (Inspired by Image 3 & 4) */}
            <section aria-live="polite" className="glass-subcard p-4 sm:p-5 space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-lg sm:text-xl font-bold text-[var(--accent-sky)]">
                  {t(segment.titleKey)}
                </h2>
                <span className="text-xs font-bold uppercase tracking-[0.1em] text-[var(--accent-gold)]">
                  {t(segment.captionKey)}
                </span>
              </div>
              <p className="text-base sm:text-lg leading-relaxed text-[var(--ink-primary)]">
                {t(segment.subtitleKey)}
              </p>
            </section>

            {/* Controls Row */}
            <div className="pt-4 border-t glass-divider flex flex-wrap items-center justify-between gap-3">
              <TactileButton
                variant="parchment"
                onClick={() => setIsAutoPlaying((prev) => !prev)}
                className="text-xs sm:text-sm px-4 py-2"
              >
                {effectiveAutoPlaying ? (
                  <Pause className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {effectiveAutoPlaying ? t('intro.autoPlayOn') : t('intro.autoPlayOff')}
                </span>
              </TactileButton>

              <div className="flex flex-wrap items-center gap-2.5">
                <TactileButton
                  variant="wood"
                  disabled={segmentIndex === 0}
                  onClick={() => setSegmentIndex((prev) => getPreviousIntroIndex(prev))}
                >
                  <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t('intro.previousCta')}</span>
                </TactileButton>

                <TactileButton variant="primary" onClick={handleNext} data-start="true">
                  <span>{isLast ? t('intro.finishCta') : t('intro.nextCta')}</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </TactileButton>
              </div>
            </div>

            <p className="text-xs text-[var(--ink-muted)]">{t('intro.keyboardHint')}</p>
          </div>
        </ParchmentPanel>
      </main>
    </div>
  );
}
