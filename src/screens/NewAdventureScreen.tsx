import {
  ArrowLeft,
  Compass,
  FolderOpen,
  Lock,
  Play,
  RotateCcw,
  Sliders,
} from 'lucide-react';
import type { ProtagonistProfile } from '../core/avatar';
import { PENDING_NEW_ADVENTURE_MODULES } from '../content/prototypeData';
import { ProtagonistPortrait } from '../components/ui/ProtagonistPortrait';
import {
  ParchmentPanel,
  StoneHeader,
  TactileButton,
} from '../components/ui/TactileFrame';

interface NewAdventureScreenProps {
  readonly profile: ProtagonistProfile;
  readonly introCompleted: boolean;
  readonly onStartIntro: () => void;
  readonly onOpenCreator: () => void;
  readonly onOpenDemoSaves: () => void;
  readonly onEnterWorld: () => void;
  readonly onBack: () => void;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

export function NewAdventureScreen({
  profile,
  introCompleted,
  onStartIntro,
  onOpenCreator,
  onOpenDemoSaves,
  onEnterWorld,
  onBack,
  t,
}: NewAdventureScreenProps) {
  return (
    <div className="min-h-screen w-full flex flex-col justify-center p-4 sm:p-8 lg:p-10">
      <main className="mx-auto w-full max-w-3xl">
        <div className="mb-3 flex items-center justify-between gap-4">
          <TactileButton variant="stone" onClick={onBack}>
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t('common.backToMenu')}</span>
          </TactileButton>
          <span className="glass-badge px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)]">
            {t('common.provisionalMarker')}
          </span>
        </div>

        <StoneHeader
          kicker={t('brand.archipelago')}
          title={t('newAdventure.heading')}
          subtitle={t('newAdventure.subheading')}
        />

        <ParchmentPanel frame="gold" className="mt-3">
          <div className="p-5 sm:p-7 space-y-6">
            {/* Configured Protagonist Summary */}
            <section
              aria-labelledby="protagonist-heading"
              className="glass-subcard p-4 sm:p-5"
            >
              <div className="flex flex-col sm:flex-row items-start gap-5">
                <ProtagonistPortrait
                  name={profile.name}
                  appearance={profile.appearance}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                    <h2
                      id="protagonist-heading"
                      className="font-display text-xl sm:text-2xl font-bold text-[var(--ink-primary)]"
                    >
                      {profile.name}
                    </h2>
                    <span className="text-xs font-semibold text-[var(--accent-sky)]">
                      {t('newAdventure.protagonistHeading')} ·{' '}
                      {t('prototype.protagonistRole')}
                    </span>
                  </div>
                  <p className="mt-2 text-sm sm:text-base leading-relaxed text-[var(--ink-secondary)]">
                    {t('newAdventure.protagonistBio', {
                      playerName: profile.name,
                    })}
                  </p>
                  <p className="mt-2 text-xs font-semibold text-[var(--accent-emerald-deep)]">
                    {profile.isConfirmed
                      ? t('newAdventure.profileSavedTag')
                      : t('newAdventure.profileDefaultTag')}
                  </p>

                  {/* Interactive Actions: Intro (Start/Replay), Modular 3D Creator & Saves */}
                  <div className="mt-4 flex flex-wrap gap-2.5">
                    <TactileButton
                      variant="primary"
                      onClick={onStartIntro}
                      data-start="true"
                    >
                      {introCompleted ? (
                        <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                      ) : (
                        <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>
                        {introCompleted
                          ? t('newAdventure.replayIntroCta')
                          : t('newAdventure.startIntroCta')}
                      </span>
                    </TactileButton>

                    <TactileButton variant="wood" onClick={onOpenCreator}>
                      <Sliders className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{t('newAdventure.customizeCta')}</span>
                    </TactileButton>

                    <TactileButton variant="parchment" onClick={onOpenDemoSaves}>
                      <FolderOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{t('newAdventure.demoSavesCta')}</span>
                    </TactileButton>

                    <TactileButton
                      variant="wood"
                      data-testid="enter-world-3d"
                      onClick={onEnterWorld}
                    >
                      <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{t('interaction.enterWorldCta')}</span>
                    </TactileButton>
                  </div>
                </div>
              </div>
            </section>

            {/* Chapter I Preview */}
            <section
              aria-labelledby="chapter-preview-heading"
              className="glass-subcard p-4 sm:p-5 space-y-1.5"
            >
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--accent-gold)]">
                {t('newAdventure.chapterPreviewHeading')}
              </p>
              <h2
                id="chapter-preview-heading"
                className="font-display text-lg font-bold text-[var(--accent-sky)]"
              >
                {t('newAdventure.chapterPreviewTitle')}
              </h2>
              <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                {t('newAdventure.chapterPreviewBody')}
              </p>
            </section>

            {/* Remaining Pending Modules */}
            <section
              aria-labelledby="pending-modules-heading"
              className="pt-5 border-t glass-divider space-y-4"
            >
              <div>
                <h2
                  id="pending-modules-heading"
                  className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--accent-sky)]"
                >
                  {t('newAdventure.pendingHeading')}
                </h2>
                <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                  {t('newAdventure.pendingSummary')}
                </p>
              </div>

              <ul className="glass-inset divide-y divide-[var(--panel-divider)] px-4">
                {PENDING_NEW_ADVENTURE_MODULES.map((mod) => (
                  <li
                    key={mod.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1.5"
                  >
                    <div>
                      <span className="font-semibold text-sm text-[var(--ink-primary)]">
                        {t(mod.titleKey)}
                      </span>
                      <p className="text-xs sm:text-sm text-[var(--ink-muted)] mt-0.5">
                        {t(mod.detailKey, {
                          playerName: profile.name,
                        })}
                      </p>
                    </div>
                    <span className="text-xs font-bold text-[var(--accent-gold)] whitespace-nowrap shrink-0">
                      {t('common.pendingLabel')} ·{' '}
                      {t('common.stageTag', { stage: mod.stageCode })}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <TactileButton variant="stone" disabled={true}>
                  <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t('common.pendingLabel')} · E08 / E18</span>
                </TactileButton>
                <p className="text-xs text-[var(--ink-muted)] max-w-md">
                  {t('newAdventure.startBlockedNote')}
                </p>
              </div>
            </section>
          </div>
        </ParchmentPanel>
      </main>
    </div>
  );
}
