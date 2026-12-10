import { ArrowLeft, Home } from 'lucide-react';
import { SEVEN_DOMAINS_EMBLEM } from '../content/prototypeData';
import {
  ParchmentPanel,
  RedRaizEmblem,
  StoneHeader,
  TactileButton,
} from '../components/ui/TactileFrame';

interface CreditsScreenProps {
  readonly onBack: () => void;
  readonly onGoHome?: () => void;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

export function CreditsScreen({ onBack, onGoHome, t }: CreditsScreenProps) {
  return (
    <div className="min-h-screen w-full flex flex-col justify-center p-4 sm:p-8 lg:p-10">
      <main className="mx-auto w-full max-w-3xl">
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
                data-testid="credits-home-btn"
              >
                <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t('common.backToHome')}</span>
              </TactileButton>
            ) : null}
          </div>
          <span className="glass-badge px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)]">
            {t('common.provisionalMarker')}
          </span>
        </div>

        <StoneHeader
          kicker={t('brand.archipelago')}
          title={t('credits.heading')}
          subtitle={t('credits.subheading')}
        />

        <ParchmentPanel frame="gold" className="mt-3">
          <div className="p-5 sm:p-7 space-y-4">
            <section
              aria-labelledby="credits-project-heading"
              className="glass-subcard p-4 sm:p-5 flex flex-col sm:flex-row items-start gap-4"
            >
              <RedRaizEmblem size={60} className="shrink-0" />
              <div>
                <h2
                  id="credits-project-heading"
                  className="font-display text-lg font-bold text-[var(--accent-sky)]"
                >
                  {t('credits.projectSection')}
                </h2>
                <p className="mt-1.5 text-sm sm:text-base leading-relaxed text-[var(--ink-secondary)]">
                  {t('credits.projectBody')}
                </p>
                <p className="mt-2.5 text-xs font-bold text-[var(--accent-gold)]">
                  {SEVEN_DOMAINS_EMBLEM.map((d) => `${d.numeral} ${d.agentName}`).join(
                    ' · '
                  )}
                </p>
              </div>
            </section>

            <section
              aria-labelledby="credits-canon-heading"
              className="glass-subcard p-4 sm:p-5"
            >
              <h2
                id="credits-canon-heading"
                className="font-display text-lg font-bold text-[var(--accent-sky)]"
              >
                {t('credits.canonSection')}
              </h2>
              <ul className="mt-2 space-y-1.5 text-sm text-[var(--ink-secondary)] list-disc pl-5">
                <li>{t('credits.canonItems.narrative')}</li>
                <li>{t('credits.canonItems.art')}</li>
                <li>{t('credits.canonItems.plan')}</li>
              </ul>
            </section>

            <section
              aria-labelledby="credits-scope-heading"
              className="glass-subcard p-4 sm:p-5"
            >
              <h2
                id="credits-scope-heading"
                className="font-display text-lg font-bold text-[var(--accent-sky)]"
              >
                {t('credits.prototypeSection')}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
                {t('credits.prototypeBody')}
              </p>
            </section>

            <section
              aria-labelledby="credits-i18n-heading"
              className="glass-subcard p-4 sm:p-5"
            >
              <h2
                id="credits-i18n-heading"
                className="font-display text-lg font-bold text-[var(--accent-sky)]"
              >
                {t('credits.i18nSection')}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
                {t('credits.i18nBody')}
              </p>
            </section>
          </div>
        </ParchmentPanel>
      </main>
    </div>
  );
}
