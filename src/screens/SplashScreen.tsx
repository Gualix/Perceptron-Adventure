import { useEffect } from 'react';
import { ArrowRight, Compass } from 'lucide-react';
import {
  ParchmentPanel,
  TactileButton,
  TitleLockup,
} from '../components/ui/TactileFrame';

interface SplashScreenProps {
  readonly onEnterMenu: () => void;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

export function SplashScreen({ onEnterMenu, t }: SplashScreenProps) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' && event.key !== ' ') {
        return;
      }
      const active = document.activeElement;
      if (active instanceof HTMLButtonElement && active.dataset.start !== 'true') {
        return;
      }
      event.preventDefault();
      onEnterMenu();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onEnterMenu]);

  return (
    <div className="min-h-screen w-full flex flex-col justify-between p-4 sm:p-8 lg:p-10">
      {/* Top quiet Neumorphic corner markers */}
      <div className="flex items-center justify-between gap-4">
        <p className="glass-badge px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-[var(--accent-gold)] border-[var(--panel-border-gold)]">
          {t('brand.archipelago')}
        </p>
        <p className="glass-badge px-3.5 py-1.5 text-xs font-semibold text-[var(--ink-primary)]">
          {t('prototype.originVillage')}
        </p>
      </div>

      {/* Main focal presentation card anchored left so procedural Aldea Brisa shines across right */}
      <main className="my-auto py-6 max-w-xl w-full">
        <TitleLockup title={t('brand.title')} subtitle={t('brand.subtitle')} />

        <ParchmentPanel frame="gold" className="mt-6">
          <div className="p-6 sm:p-7 space-y-5">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--accent-gold)]">
              <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t('prototype.originVillage')}</span>
            </div>

            <div className="glass-inset p-4 sm:p-5">
              <p className="text-sm sm:text-base leading-relaxed text-[var(--ink-secondary)]">
                {t('splash.premise')}
              </p>
            </div>

            <div className="space-y-3 pt-1">
              <TactileButton
                variant="primary"
                data-start="true"
                onClick={onEnterMenu}
                className="w-full min-h-[54px] text-base sm:text-lg px-6 py-3.5"
              >
                <span>{t('splash.enterCta')}</span>
                <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
              </TactileButton>

              <p className="text-center text-xs text-[var(--ink-muted)]">
                {t('splash.scopeNote')}
              </p>
            </div>
          </div>
        </ParchmentPanel>
      </main>

      {/* Subtle Neumorphic keyboard hint in bottom safe margin */}
      <footer className="pt-2">
        <p className="glass-badge inline-block px-3.5 py-1.5 text-xs sm:text-sm font-medium text-[var(--ink-secondary)]">
          {t('splash.keyboardHint')}
        </p>
      </footer>
    </div>
  );
}
