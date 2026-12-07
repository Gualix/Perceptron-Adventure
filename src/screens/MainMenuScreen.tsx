import { useRef } from 'react';
import {
  BookOpen,
  Box,
  Compass,
  FolderOpen,
  LayoutDashboard,
  RotateCcw,
  SlidersHorizontal,
  UserCheck,
} from 'lucide-react';
import type { MenuActionId, ScreenId } from '../core/navigation';
import { getNextFocusIndex, MAIN_MENU_ACTIONS } from '../core/navigation';
import { ParchmentPanel, TitleLockup } from '../components/ui/TactileFrame';

interface MainMenuScreenProps {
  readonly protagonistName: string;
  readonly onNavigate: (screen: ScreenId) => void;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

const ACTION_ICONS: Readonly<Record<MenuActionId, typeof Compass>> = {
  'new-adventure': Compass,
  continue: FolderOpen,
  settings: SlidersHorizontal,
  credits: BookOpen,
};

export function MainMenuScreen({ protagonistName, onNavigate, t }: MainMenuScreenProps) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleMenuKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    let direction: 'up' | 'down' | 'home' | 'end' | null = null;
    if (event.key === 'ArrowDown') direction = 'down';
    else if (event.key === 'ArrowUp') direction = 'up';
    else if (event.key === 'Home') direction = 'home';
    else if (event.key === 'End') direction = 'end';

    if (!direction) {
      return;
    }
    event.preventDefault();
    const nextIndex = getNextFocusIndex(index, direction, MAIN_MENU_ACTIONS.length);
    buttonRefs.current[nextIndex]?.focus();
  };

  return (
    <div className="min-h-screen w-full flex flex-col justify-between p-4 sm:p-8 lg:p-10">
      {/* Top safe brand lockup (language selection lives exclusively in Settings) */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <TitleLockup
          kicker={t('brand.archipelago')}
          title={t('brand.title')}
          subtitle={t('brand.subtitle')}
          compact={true}
        />
      </div>

      {/* Floating Neumorphic command panel anchored left so procedural Aldea Brisa stays bright and legible */}
      <main className="my-auto py-5 max-w-[480px] w-full">
        <ParchmentPanel frame="gold">
          <div className="p-5 sm:p-6 space-y-5">
            {/* Concise premise strip */}
            <div className="glass-inset px-4 py-3.5">
              <p className="text-xs sm:text-sm leading-relaxed text-[var(--ink-secondary)]">
                {t('menu.premiseShort')}
              </p>
            </div>

            {/* Primary & Secondary Menu Actions */}
            <nav aria-label={t('menu.navAria')} className="flex flex-col gap-3">
              {MAIN_MENU_ACTIONS.map((action, index) => {
                const Icon = ACTION_ICONS[action.id];
                const isPrimary = Boolean(action.isPrimary);

                return (
                  <button
                    key={action.id}
                    ref={(el) => {
                      buttonRefs.current[index] = el;
                    }}
                    type="button"
                    data-start={isPrimary ? 'true' : undefined}
                    onClick={() => onNavigate(action.targetScreen)}
                    onKeyDown={(event) => handleMenuKeyDown(event, index)}
                    className={`btn-tactile w-full min-h-[60px] px-4 py-3 text-left flex items-center gap-3.5 cursor-pointer ${
                      isPrimary ? 'btn-lime-cta' : 'pill-option'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        isPrimary
                          ? 'bg-[rgba(10,36,5,0.14)] text-[var(--accent-lime-ink)]'
                          : 'bg-[var(--pill-icon-well)] text-[var(--accent-sky)]'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block text-base font-bold tracking-wide leading-tight ${
                          isPrimary
                            ? 'text-[var(--accent-lime-ink)]'
                            : 'text-[var(--ink-primary)]'
                        }`}
                      >
                        {t(action.labelKey)}
                      </span>
                      <span
                        className={`mt-0.5 block text-xs leading-snug ${
                          isPrimary
                            ? 'text-[var(--accent-lime-subink)] font-medium'
                            : 'text-[var(--ink-muted)]'
                        }`}
                      >
                        {t(action.descriptionKey, {
                          playerName: protagonistName,
                        })}
                      </span>
                    </span>
                  </button>
                );
              })}
            </nav>

            {/* Quick Exploration & Prototype Modules */}
            <div className="pt-4 border-t glass-divider space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--accent-gold)]">
                {t('prototype.originVillage')}
              </p>

              <button
                type="button"
                onClick={() => onNavigate('tech-demo-3d')}
                className="btn-tactile pill-option w-full min-h-[46px] px-4 py-2.5 flex items-center justify-between gap-2 text-sm font-semibold text-[var(--ink-primary)] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Box
                    className="h-4 w-4 text-[var(--accent-sky)] shrink-0"
                    aria-hidden="true"
                  />
                  <span>{t('menu.mockLinks.techDemo3d')}</span>
                </span>
                <span className="text-xs font-bold text-[var(--accent-gold)]">3D</span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate('account-mock')}
                  className="btn-tactile pill-option min-h-[44px] px-3 py-2 flex items-center justify-center gap-2 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
                >
                  <UserCheck
                    className="h-3.5 w-3.5 text-[var(--accent-sky)] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">{t('menu.mockLinks.accountMock')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('admin-mock')}
                  className="btn-tactile pill-option min-h-[44px] px-3 py-2 flex items-center justify-center gap-2 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
                >
                  <LayoutDashboard
                    className="h-3.5 w-3.5 text-[var(--accent-sky)] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">{t('menu.mockLinks.adminMock')}</span>
                </button>
              </div>

              <div className="pt-1 flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                <span className="truncate">{t('common.provisionalMarker')}</span>
                <button
                  type="button"
                  onClick={() => onNavigate('splash')}
                  className="btn-tactile inline-flex items-center gap-1.5 font-semibold text-[var(--accent-sky)] hover:text-[var(--ink-primary)] cursor-pointer min-h-[36px] px-2 shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('common.returnToSplash')}</span>
                </button>
              </div>
            </div>
          </div>
        </ParchmentPanel>
      </main>

      {/* Bottom safe keyboard hint */}
      <footer className="pt-2">
        <p className="glass-badge inline-block px-3.5 py-1.5 text-xs sm:text-sm font-medium text-[var(--ink-secondary)]">
          {t('menu.keyboardHint')}
        </p>
      </footer>
    </div>
  );
}
