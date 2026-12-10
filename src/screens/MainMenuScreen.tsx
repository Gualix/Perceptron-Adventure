import { useEffect, useRef } from 'react';
import {
  ArrowRight,
  BookOpen,
  Folder,
  Home,
  Play,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getNextFocusIndex, type ScreenId } from '../core/navigation';
import { RedRaizEmblem } from '../components/ui/TactileFrame';

interface MainMenuScreenProps {
  readonly protagonistName: string;
  readonly audioMuted: boolean;
  readonly onToggleAudioMuted: () => void;
  readonly onStartPlay: () => void;
  readonly onGoHome: () => void;
  readonly onNavigate: (screen: ScreenId) => void;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

export function MainMenuScreen({
  protagonistName,
  audioMuted,
  onToggleAudioMuted,
  onStartPlay,
  onGoHome,
  onNavigate,
  t,
}: MainMenuScreenProps) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    buttonRefs.current[0]?.focus();
  }, []);

  const handleMenuKeyDown = (event: React.KeyboardEvent, index: number) => {
    let direction: 'up' | 'down' | 'home' | 'end' | null = null;
    if (event.key === 'ArrowDown') direction = 'down';
    if (event.key === 'ArrowUp') direction = 'up';
    if (event.key === 'Home') direction = 'home';
    if (event.key === 'End') direction = 'end';

    if (direction) {
      event.preventDefault();
      const nextIndex = getNextFocusIndex(index, direction, 4);
      buttonRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <main
      className="relative z-10 flex min-h-[100dvh] w-full items-end justify-center p-4 sm:p-6 md:items-stretch md:justify-start md:p-6 lg:p-8"
      aria-label={t('menu.title')}
    >
      <section className="menu-frosted-panel flex w-full max-w-[420px] flex-col justify-between gap-5 rounded-[26px] px-5 py-6 sm:px-7 sm:py-7 md:min-h-[calc(100dvh-3rem)] md:w-[402px] md:max-w-[424px] md:rounded-[28px] md:px-7 md:py-9 lg:min-h-[calc(100dvh-4rem)] lg:w-[422px] lg:px-8">
        {/* Top Brand + Concise Premise */}
        <div className="flex flex-col gap-4.5">
          <header className="menu-stagger-1 flex items-center gap-3.5 sm:gap-4">
            <button
              type="button"
              onClick={onGoHome}
              aria-label={t('menu.backToSplashAria')}
              className="shrink-0 cursor-pointer rounded-2xl transition-transform hover:scale-105 focus-visible:outline-none"
            >
              <RedRaizEmblem size={56} />
            </button>

            <div className="min-w-0">
              <p className="truncate text-[10.5px] font-bold tracking-[0.17em] text-[color:var(--menu-kicker-ink)] uppercase sm:text-[11px]">
                {t('brand.kicker')}
              </p>
              <h1 className="font-display mt-0.5 text-[28px] leading-none font-bold tracking-[0.12em] text-[color:var(--menu-title-ink)] sm:text-[34px]">
                {t('brand.title')}
              </h1>
              <p className="mt-1.5 text-xs font-medium text-[color:var(--menu-subtitle-ink)] sm:text-[14px]">
                {t('brand.subtitle')}
              </p>
            </div>
          </header>

          {/* Fine Gold-Crystal Diamond Divider */}
          <div className="menu-stagger-2 gold-diamond-divider my-0.5" aria-hidden="true">
            <span className="menu-diamond-gem h-2 w-2 rotate-45 border border-[#f2c970] bg-[#9beeff]/30" />
          </div>

          {/* Short Story Premise Box */}
          <div className="menu-stagger-2 menu-premise-box rounded-[18px] px-4.5 py-3.5 text-[12.5px] leading-[1.6] sm:px-5 sm:py-4 sm:text-[13.5px]">
            <p>{t('menu.premiseBrief', { playerName: protagonistName })}</p>
          </div>
        </div>

        {/* Clean Single-Line Play-First Action Stack */}
        <nav
          aria-label={t('menu.title')}
          className="menu-stagger-3 flex flex-col gap-3 sm:gap-3.5"
        >
          <button
            ref={(el) => {
              buttonRefs.current[0] = el;
            }}
            type="button"
            data-start="true"
            data-testid="menu-start-play-btn"
            onClick={onStartPlay}
            onKeyDown={(e) => handleMenuKeyDown(e, 0)}
            className="menu-cta-primary flex min-h-[56px] w-full cursor-pointer items-center justify-between gap-3 rounded-[18px] px-5 py-3.5 text-left sm:min-h-[60px]"
          >
            <span className="flex items-center gap-3.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#d6f57d]/60 bg-black/15">
                <Play className="ml-0.5 h-4 w-4 text-[#d6f87a]" aria-hidden="true" />
              </span>
              <span className="text-[17px] font-bold tracking-wide text-white sm:text-[19px]">
                {t('menu.startPlayCta')}
              </span>
            </span>
            <ArrowRight className="h-5 w-5 shrink-0 text-white/95" aria-hidden="true" />
          </button>

          <button
            ref={(el) => {
              buttonRefs.current[1] = el;
            }}
            type="button"
            data-testid="menu-continue-btn"
            onClick={() => onNavigate('continue')}
            onKeyDown={(e) => handleMenuKeyDown(e, 1)}
            className="menu-cta-secondary flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-3 rounded-[18px] px-5 py-3 text-left sm:min-h-[56px]"
          >
            <span className="flex items-center gap-3.5">
              <Folder
                className="h-5 w-5 shrink-0 text-[color:var(--menu-row-icon)]"
                aria-hidden="true"
              />
              <span className="text-[15.5px] font-semibold tracking-wide sm:text-[17px]">
                {t('menu.actions.continue')}
              </span>
            </span>
            <ArrowRight
              className="h-4.5 w-4.5 shrink-0 text-[color:var(--menu-row-icon)]"
              aria-hidden="true"
            />
          </button>

          <button
            ref={(el) => {
              buttonRefs.current[2] = el;
            }}
            type="button"
            data-testid="menu-settings-btn"
            onClick={() => onNavigate('settings')}
            onKeyDown={(e) => handleMenuKeyDown(e, 2)}
            className="menu-cta-secondary flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-3 rounded-[18px] px-5 py-3 text-left sm:min-h-[56px]"
          >
            <span className="flex items-center gap-3.5">
              <SlidersHorizontal
                className="h-5 w-5 shrink-0 text-[color:var(--menu-row-icon)]"
                aria-hidden="true"
              />
              <span className="text-[15.5px] font-semibold tracking-wide sm:text-[17px]">
                {t('menu.actions.settings')}
              </span>
            </span>
            <ArrowRight
              className="h-4.5 w-4.5 shrink-0 text-[color:var(--menu-row-icon)]"
              aria-hidden="true"
            />
          </button>
        </nav>

        {/* Quiet Footer: Home & Credits Links (left) + Discreet Sound Toggle (right) */}
        <footer className="menu-stagger-4 flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              data-testid="menu-home-btn"
              onClick={onGoHome}
              aria-label={t('common.backToHomeAria')}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl px-2 py-2 text-sm font-medium text-[color:var(--menu-credits-ink)] transition-colors hover:text-[color:var(--menu-credits-hover)]"
            >
              <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="underline decoration-current/45 underline-offset-4">
                {t('common.backToHome')}
              </span>
            </button>

            <span aria-hidden="true" className="h-3.5 w-px bg-current opacity-20" />

            <button
              ref={(el) => {
                buttonRefs.current[3] = el;
              }}
              type="button"
              data-testid="menu-credits-btn"
              onClick={() => onNavigate('credits')}
              onKeyDown={(e) => handleMenuKeyDown(e, 3)}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl px-2 py-2 text-sm font-medium text-[color:var(--menu-credits-ink)] transition-colors hover:text-[color:var(--menu-credits-hover)]"
            >
              <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="underline decoration-current/45 underline-offset-4">
                {t('menu.actions.credits')}
              </span>
            </button>
          </div>

          <button
            type="button"
            data-testid="menu-audio-toggle-btn"
            aria-pressed={!audioMuted}
            aria-label={audioMuted ? t('audio.menuUnmuteAria') : t('audio.menuMuteAria')}
            onClick={onToggleAudioMuted}
            className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium whitespace-nowrap text-[color:var(--menu-credits-ink)] transition-colors hover:text-[color:var(--menu-credits-hover)]"
          >
            {audioMuted ? (
              <VolumeX className="h-4 w-4 shrink-0 opacity-75" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{audioMuted ? t('audio.soundMuted') : t('audio.soundOn')}</span>
          </button>
        </footer>
      </section>
    </main>
  );
}
