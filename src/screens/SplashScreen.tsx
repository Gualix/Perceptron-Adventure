import { useEffect, useRef, useState } from 'react';
import {
  Box,
  ChevronUp,
  Code2,
  Play,
  Settings,
  ShieldCheck,
  UserRound,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { RedRaizEmblem } from '../components/ui/TactileFrame';

interface SplashScreenProps {
  readonly audioMuted: boolean;
  readonly onToggleAudioMuted: () => void;
  readonly onEnterMenu: () => void;
  readonly onOpenSettings: () => void;
  readonly onOpenAdmin: () => void;
  readonly onOpenTechDemo: () => void;
  readonly onOpenAccount: () => void;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

export function SplashScreen({
  audioMuted,
  onToggleAudioMuted,
  onEnterMenu,
  onOpenSettings,
  onOpenAdmin,
  onOpenTechDemo,
  onOpenAccount,
  t,
}: SplashScreenProps) {
  const [devMenuOpen, setDevMenuOpen] = useState(false);
  const devContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && devMenuOpen) {
        event.preventDefault();
        setDevMenuOpen(false);
        return;
      }
      if (event.key === 'Enter' || event.key === ' ') {
        const target = event.target as HTMLElement | null;
        if (target?.closest('button, a, input, select, [role="menu"]')) {
          return;
        }
        event.preventDefault();
        onEnterMenu();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [devMenuOpen, onEnterMenu]);

  useEffect(() => {
    if (!devMenuOpen) {
      return;
    }
    const handlePointerDown = (event: MouseEvent) => {
      if (
        devContainerRef.current &&
        !devContainerRef.current.contains(event.target as Node)
      ) {
        setDevMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handlePointerDown);
    return () => window.removeEventListener('mousedown', handlePointerDown);
  }, [devMenuOpen]);

  return (
    <main
      className="relative z-10 flex min-h-[100dvh] w-full flex-col justify-between p-4 sm:p-7"
      aria-label={t('brand.title')}
    >
      {/* Top Bar: Minimal Brand Mark (left) + Discreet Sound & Settings Controls (right) */}
      <header className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3.5 sm:gap-4">
          <RedRaizEmblem
            size={48}
            className="shrink-0 drop-shadow-[0_4px_14px_rgba(4,14,34,0.52)]"
          />
          <span aria-hidden="true" className="h-8 w-px bg-white/45 sm:h-9" />
          <h1 className="font-display splash-brand-shadow text-xl font-bold tracking-[0.15em] text-white sm:text-2xl md:text-[27px]">
            {t('brand.title')}
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleAudioMuted}
            aria-pressed={!audioMuted}
            aria-label={audioMuted ? t('audio.menuUnmuteAria') : t('audio.menuMuteAria')}
            title={audioMuted ? t('audio.soundMuted') : t('audio.soundOn')}
            data-testid="splash-audio-toggle-btn"
            className="splash-gear-btn flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-[15px] sm:h-[52px] sm:w-[52px]"
          >
            {audioMuted ? (
              <VolumeX
                className="h-5.5 w-5.5 stroke-[2.2] opacity-80"
                aria-hidden="true"
              />
            ) : (
              <Volume2 className="h-5.5 w-5.5 stroke-[2.2]" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={t('splash.settingsAria')}
            data-testid="splash-settings-btn"
            className="splash-gear-btn flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-[15px] sm:h-[52px] sm:w-[52px]"
          >
            <Settings className="h-6 w-6 stroke-[2.2]" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Bottom Area: Single Center Start Pill + Discreet Bottom-Right Admin & Dev Controls */}
      <footer className="relative flex w-full flex-col items-center gap-4 pb-1 sm:pb-4">
        <button
          type="button"
          data-start="true"
          onClick={onEnterMenu}
          className="splash-start-cta inline-flex min-h-[54px] min-w-[232px] cursor-pointer items-center justify-center gap-3 rounded-full px-10 py-3.5 text-lg font-bold tracking-wide sm:min-h-[58px] sm:min-w-[264px] sm:px-12 sm:text-[21px]"
        >
          <Play className="h-5 w-5 fill-current stroke-[2.2]" aria-hidden="true" />
          <span>{t('splash.startCta')}</span>
        </button>

        {/* Bottom-right corner: Discreet Admin & Dev Mode shortcuts */}
        <div
          ref={devContainerRef}
          className="relative flex w-full items-center justify-end gap-2 sm:pointer-events-auto sm:absolute sm:right-0 sm:bottom-1 sm:w-auto"
        >
          {devMenuOpen ? (
            <div
              role="menu"
              aria-label={t('splash.devMenuAria')}
              data-testid="splash-dev-popover"
              className="splash-dev-popover absolute right-0 bottom-[calc(100%+10px)] z-30 flex min-w-[172px] flex-col gap-1 rounded-2xl p-1.5"
            >
              <button
                type="button"
                role="menuitem"
                data-testid="splash-dev-demo3d-btn"
                onClick={() => {
                  setDevMenuOpen(false);
                  onOpenTechDemo();
                }}
                className="flex min-h-[42px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-3.5 py-2 text-left text-xs font-semibold text-[color:var(--menu-row-ink)] transition-colors hover:bg-white/10"
              >
                <Box className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>{t('splash.devDemo3d')}</span>
              </button>
              <button
                type="button"
                role="menuitem"
                data-testid="splash-dev-account-btn"
                onClick={() => {
                  setDevMenuOpen(false);
                  onOpenAccount();
                }}
                className="flex min-h-[42px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-3.5 py-2 text-left text-xs font-semibold text-[color:var(--menu-row-ink)] transition-colors hover:bg-white/10"
              >
                <UserRound className="h-4 w-4 text-sky-400" aria-hidden="true" />
                <span>{t('splash.devAccount')}</span>
              </button>
            </div>
          ) : null}

          <button
            type="button"
            data-testid="splash-admin-btn"
            onClick={onOpenAdmin}
            className="splash-corner-btn inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold tracking-wide"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            <span>{t('splash.adminShort')}</span>
          </button>

          <button
            type="button"
            data-testid="splash-dev-toggle-btn"
            aria-expanded={devMenuOpen}
            aria-haspopup="menu"
            onClick={() => setDevMenuOpen((open) => !open)}
            className="splash-corner-btn inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold tracking-wide"
          >
            <Code2 className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
            <span>{t('splash.devModeShort')}</span>
            <ChevronUp
              className={`h-3.5 w-3.5 transition-transform ${devMenuOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </footer>
    </main>
  );
}
