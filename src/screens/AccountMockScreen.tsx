import { useState } from 'react';
import { ArrowLeft, Home, ShieldAlert } from 'lucide-react';
import type { LocaleCode } from '../core/i18n';
import {
  demoAuthService,
  resolveConfiguredApiBaseUrl,
  type AuthFlowKind,
  type RealAuthUser,
} from '../adapters/authService';
import { RealAccountPanel } from '../components/auth/RealAccountPanel';
import {
  ParchmentPanel,
  StoneHeader,
  TactileButton,
} from '../components/ui/TactileFrame';

interface AccountMockScreenProps {
  readonly locale: LocaleCode;
  readonly initialRecoveryToken?: string | null;
  readonly initialVerifyEmailToken?: string | null;
  readonly onSessionChanged?: (user: RealAuthUser | null) => void;
  readonly onOpenCreator?: () => void;
  readonly onStartAdventure?: () => void;
  readonly onOpenContinue?: () => void;
  readonly onOpenAdmin?: () => void;
  readonly onBack: () => void;
  readonly onGoHome?: () => void;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

export function AccountMockScreen({
  locale,
  initialRecoveryToken,
  initialVerifyEmailToken,
  onSessionChanged,
  onOpenCreator,
  onStartAdventure,
  onOpenContinue,
  onOpenAdmin,
  onBack,
  onGoHome,
  t,
}: AccountMockScreenProps) {
  const configuredApiUrl = resolveConfiguredApiBaseUrl();
  const [activeTab, setActiveTab] = useState<AuthFlowKind>('login');
  const [handleInput, setHandleInput] = useState('explorador_brisa');
  const [emailInput, setEmailInput] = useState('demo@ejemplo.invalido');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const result = demoAuthService.previewFlow({
      flow: activeTab,
      handle: handleInput,
      email: emailInput,
    });

    if (!result.ok) {
      setErrorMessage(t('accountMock.validationError'));
      setStatusMessage(null);
      return;
    }

    setErrorMessage(null);
    if (result.flow === 'login') {
      setStatusMessage(
        t('accountMock.demoResultLogin', { handle: result.normalizedHandle })
      );
    } else if (result.flow === 'register') {
      setStatusMessage(
        t('accountMock.demoResultRegister', { handle: result.normalizedHandle })
      );
    } else {
      setStatusMessage(t('accountMock.demoResultRecovery'));
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col justify-center p-4 sm:p-8 lg:p-10">
      <main className="mx-auto w-full max-w-2xl">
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
                data-testid="account-home-btn"
              >
                <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t('common.backToHome')}</span>
              </TactileButton>
            ) : null}
          </div>
          {!configuredApiUrl ? (
            <span className="glass-badge px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)]">
              {t('common.provisionalMarker')}
            </span>
          ) : null}
        </div>

        <StoneHeader
          kicker={t('brand.title')}
          title={t('accountMock.heading')}
          subtitle={t('accountMock.subheading')}
        />

        <ParchmentPanel frame="gold" className="mt-3">
          <div className="p-5 sm:p-7 space-y-5">
            {configuredApiUrl ? (
              <RealAccountPanel
                apiBaseUrl={configuredApiUrl}
                locale={locale}
                initialRecoveryToken={initialRecoveryToken}
                initialVerifyEmailToken={initialVerifyEmailToken}
                onSessionChanged={onSessionChanged}
                onOpenCreator={onOpenCreator}
                onStartAdventure={onStartAdventure}
                onOpenContinue={onOpenContinue}
                onOpenAdmin={onOpenAdmin}
                t={t}
              />
            ) : (
              <>
                {/* Explicit Non-Security DEMO Banner */}
                <div className="glass-status-warn p-4 flex items-start gap-3">
                  <ShieldAlert
                    className="h-5 w-5 shrink-0 text-[var(--accent-gold)] mt-0.5"
                    aria-hidden="true"
                  />
                  <p className="text-xs sm:text-sm font-medium leading-relaxed">
                    {t('accountMock.demoBanner')}
                  </p>
                </div>

                {/* Flow Tabs (Segmented Neumorphic Control) */}
                <div
                  role="tablist"
                  aria-label={t('accountMock.heading')}
                  className="segmented-track grid grid-cols-3 gap-1"
                >
                  {(['login', 'register', 'recovery'] as const).map((tab) => {
                    const selected = activeTab === tab;
                    return (
                      <button
                        key={tab}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => {
                          setActiveTab(tab);
                          setErrorMessage(null);
                          setStatusMessage(null);
                        }}
                        className={`btn-tactile segmented-item min-h-[40px] px-3 py-2 text-xs sm:text-sm font-bold cursor-pointer ${
                          selected ? 'segmented-item-active' : 'segmented-item-idle'
                        }`}
                      >
                        {t(`accountMock.tabs.${tab}`)}
                      </button>
                    );
                  })}
                </div>

                <form onSubmit={handleSubmit} noValidate className="space-y-4">
                  {activeTab !== 'recovery' ? (
                    <div>
                      <label
                        htmlFor="demo-account-handle"
                        className="block text-xs font-bold uppercase tracking-[0.1em] text-[var(--accent-sky)] mb-1.5"
                      >
                        {t('accountMock.handleLabel')}
                      </label>
                      <input
                        id="demo-account-handle"
                        type="text"
                        value={handleInput}
                        placeholder={t('accountMock.handlePlaceholder')}
                        onChange={(event) => {
                          setHandleInput(event.target.value);
                          setErrorMessage(null);
                        }}
                        className="glass-input w-full min-h-[46px] px-4 py-2.5 text-sm sm:text-base font-medium"
                      />
                    </div>
                  ) : null}

                  {activeTab !== 'login' ? (
                    <div>
                      <label
                        htmlFor="demo-account-email"
                        className="block text-xs font-bold uppercase tracking-[0.1em] text-[var(--accent-sky)] mb-1.5"
                      >
                        {t('accountMock.emailLabel')}
                      </label>
                      <input
                        id="demo-account-email"
                        type="email"
                        value={emailInput}
                        placeholder={t('accountMock.emailPlaceholder')}
                        onChange={(event) => setEmailInput(event.target.value)}
                        className="glass-input w-full min-h-[46px] px-4 py-2.5 text-sm sm:text-base font-medium"
                      />
                    </div>
                  ) : null}

                  <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                    {t('accountMock.passwordNotice')}
                  </p>

                  {errorMessage ? (
                    <p
                      role="alert"
                      className="text-xs sm:text-sm font-bold text-[var(--accent-terracotta)]"
                    >
                      {errorMessage}
                    </p>
                  ) : null}

                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <TactileButton type="submit" variant="primary" className="w-full">
                      <span>
                        {activeTab === 'login'
                          ? t('accountMock.submitLoginCta')
                          : activeTab === 'register'
                            ? t('accountMock.submitRegisterCta')
                            : t('accountMock.submitRecoveryCta')}
                      </span>
                    </TactileButton>
                  </div>

                  {statusMessage ? (
                    <div
                      role="status"
                      aria-live="polite"
                      className="glass-status-ok px-4 py-3 text-xs sm:text-sm font-semibold"
                    >
                      {statusMessage}
                    </div>
                  ) : null}
                </form>
              </>
            )}
          </div>
        </ParchmentPanel>
      </main>
    </div>
  );
}
