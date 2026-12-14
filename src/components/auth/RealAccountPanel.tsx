import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  FolderOpen,
  Info,
  KeyRound,
  LogOut,
  MailCheck,
  Shield,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import type { AuthCapabilitiesResponse } from '../../../packages/contracts/src/index';
import { isAdminStaffRole } from '../../core/adminAccess';
import type { LocaleCode } from '../../core/i18n';
import {
  createApiAuthService,
  type ApiAuthService,
  type AuthFlowKind,
  type MfaSetupPayload,
  type RealAuthUser,
} from '../../adapters/authService';
import { clearPrivateLocalCache } from '../../adapters/saveRepository';
import { TactileButton } from '../ui/TactileFrame';

const USERNAME_PATTERN = /^[a-zA-Z0-9._-]{3,32}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface RealAccountPanelProps {
  readonly apiBaseUrl: string;
  readonly locale: LocaleCode;
  readonly initialTab?: AuthFlowKind;
  readonly initialRecoveryToken?: string | null;
  readonly initialVerifyEmailToken?: string | null;
  readonly onSessionChanged?: (user: RealAuthUser | null) => void;
  readonly onOpenCreator?: () => void;
  readonly onStartAdventure?: () => void;
  readonly onOpenContinue?: () => void;
  readonly onOpenAdmin?: () => void;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

function GoogleMark() {
  return (
    <svg
      className="h-4 w-4 shrink-0"
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.29 14.29A7.2 7.2 0 0 1 4.91 12c0-.79.14-1.56.38-2.29V6.62H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l4-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.62l4 3.09c.94-2.84 3.59-4.94 6.71-4.94Z"
      />
    </svg>
  );
}

/**
 * Real Account, Google OAuth 2.0, Password Recovery, Email Verification & TOTP MFA panel.
 * Communicates with Fastify `/api/v1/auth/*` via HttpOnly session cookies and in-memory CSRF.
 */
export function RealAccountPanel({
  apiBaseUrl,
  locale,
  initialTab,
  initialRecoveryToken,
  initialVerifyEmailToken,
  onSessionChanged,
  onOpenCreator,
  onStartAdventure,
  onOpenContinue,
  onOpenAdmin,
  t,
}: RealAccountPanelProps) {
  const authApi = useMemo(() => createApiAuthService(apiBaseUrl), [apiBaseUrl]);
  const [activeTab, setActiveTab] = useState<AuthFlowKind>(
    initialRecoveryToken ? 'recovery' : (initialTab ?? 'login')
  );
  const [capabilities, setCapabilities] = useState<AuthCapabilitiesResponse | null>(null);
  const [user, setUser] = useState<RealAuthUser | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryToken, setRecoveryToken] = useState(initialRecoveryToken ?? '');
  const [recoveryMode, setRecoveryMode] = useState<'request' | 'confirm'>(
    initialRecoveryToken ? 'confirm' : 'request'
  );
  const [devPreviewToken, setDevPreviewToken] = useState<string | null>(null);
  const [verifyEmailTokenInput, setVerifyEmailTokenInput] = useState(
    initialVerifyEmailToken ?? ''
  );
  const [devVerifyToken, setDevVerifyToken] = useState<string | null>(null);
  const [mfaSetup, setMfaSetup] = useState<MfaSetupPayload | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const popupRef = useRef<Window | null>(null);
  const popupPollRef = useRef<number | null>(null);
  const onSessionChangedRef = useRef(onSessionChanged);
  useEffect(() => {
    onSessionChangedRef.current = onSessionChanged;
  }, [onSessionChanged]);

  const syncUserState = (nextUser: RealAuthUser | null) => {
    setUser(nextUser);
    onSessionChangedRef.current?.(nextUser);
  };

  useEffect(() => {
    let active = true;
    void (async () => {
      if (initialVerifyEmailToken) {
        const verifyRes = await authApi.verifyEmail(initialVerifyEmailToken);
        if (active) {
          if (verifyRes.ok) {
            setStatusMessage(t('accountReal.emailVerifiedSuccess'));
          } else {
            setErrorMessage(verifyRes.errorMessage ?? 'Verification failed.');
          }
        }
      }
      const [capRes, sessionRes] = await Promise.all([
        authApi.getCapabilities(),
        authApi.getSession(),
      ]);
      if (active && capRes.ok && capRes.data) {
        setCapabilities(capRes.data);
      }
      if (active && sessionRes.ok && sessionRes.data) {
        setUser(sessionRes.data);
        onSessionChangedRef.current?.(sessionRes.data);
      }
    })();
    return () => {
      active = false;
    };
  }, [authApi, initialVerifyEmailToken, t]);

  // Listen for OAuth popup completion messages with strict origin + window source validation
  useEffect(() => {
    const clearPopupWatcher = () => {
      if (popupPollRef.current !== null) {
        window.clearInterval(popupPollRef.current);
        popupPollRef.current = null;
      }
    };

    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) {
        return;
      }
      if (popupRef.current && event.source !== popupRef.current) {
        return;
      }
      const payload = event.data as {
        type?: string;
        message?: string;
      } | null;
      if (!payload || typeof payload !== 'object') {
        return;
      }

      if (payload.type === 'OAUTH_AUTH_SUCCESS') {
        clearPopupWatcher();
        popupRef.current = null;
        setGoogleBusy(false);
        setErrorMessage(null);
        void authApi.getSession().then((res) => {
          if (res.ok && res.data) {
            syncUserState(res.data);
            setStatusMessage(
              t('accountReal.googleSuccess', { username: res.data.username })
            );
          }
        });
      } else if (payload.type === 'OAUTH_AUTH_ERROR') {
        clearPopupWatcher();
        popupRef.current = null;
        setGoogleBusy(false);
        setErrorMessage(payload.message ?? 'Google authentication failed.');
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      clearPopupWatcher();
    };
  }, [authApi, t]);

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setGoogleBusy(true);

    // Open blank popup synchronously inside the user gesture to avoid popup blockers
    const popup = window.open(
      'about:blank',
      'perceptron_google_oauth',
      'width=560,height=680,menubar=no,toolbar=no,status=no'
    );
    if (!popup) {
      setGoogleBusy(false);
      setErrorMessage(t('accountReal.googlePopupBlocked'));
      return;
    }
    popupRef.current = popup;

    const res = await authApi.getGoogleAuthUrl();
    if (!res.ok || !res.data || !res.data.configured || !res.data.url) {
      popup.close();
      popupRef.current = null;
      setGoogleBusy(false);
      setErrorMessage(
        res.data?.configured === false
          ? t('accountReal.googleNotConfigured')
          : (res.errorMessage ?? t('accountReal.googleNotConfigured'))
      );
      return;
    }

    popup.location.href = res.data.url;

    if (popupPollRef.current !== null) {
      window.clearInterval(popupPollRef.current);
    }
    popupPollRef.current = window.setInterval(() => {
      if (!popupRef.current || popupRef.current.closed) {
        if (popupPollRef.current !== null) {
          window.clearInterval(popupPollRef.current);
          popupPollRef.current = null;
        }
        popupRef.current = null;
        setGoogleBusy(false);
        // Re-check session in case the popup completed and closed before postMessage
        void authApi.getSession().then((sessionRes) => {
          if (sessionRes.ok && sessionRes.data) {
            syncUserState(sessionRes.data);
            setStatusMessage(
              t('accountReal.googleSuccess', { username: sessionRes.data.username })
            );
          }
        });
      }
    }, 500);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    setDevPreviewToken(null);

    try {
      if (activeTab === 'login') {
        const res = await authApi.login({ username: username.trim(), password });
        if (!res.ok || !res.data) {
          setErrorMessage(res.errorMessage ?? 'Invalid credentials.');
          return;
        }
        syncUserState(res.data);
        setPassword('');
        setStatusMessage(t('accountReal.loginSuccess', { username: res.data.username }));
      } else if (activeTab === 'register') {
        const trimmedUsername = username.trim();
        const trimmedEmail = recoveryEmail.trim();
        if (!USERNAME_PATTERN.test(trimmedUsername)) {
          setErrorMessage(t('accountReal.validationUsername'));
          return;
        }
        if (!EMAIL_PATTERN.test(trimmedEmail)) {
          setErrorMessage(t('accountReal.validationEmail'));
          return;
        }
        if (password.length < 12 || password.length > 128) {
          setErrorMessage(t('accountReal.validationPasswordLength'));
          return;
        }
        if (password !== confirmPassword) {
          setErrorMessage(t('accountReal.passwordMismatch'));
          return;
        }
        const res = await authApi.register({
          username: trimmedUsername,
          password,
          recoveryEmail: trimmedEmail,
          locale,
        });
        if (!res.ok || !res.data) {
          setErrorMessage(
            res.errorCode === 'ACCOUNT_CONFLICT'
              ? t('accountReal.validationConflict')
              : (res.errorMessage ?? 'Registration failed.')
          );
          return;
        }
        syncUserState(res.data);
        setPassword('');
        setConfirmPassword('');
        setStatusMessage(
          t('accountReal.registerSuccess', { username: res.data.username })
        );
      } else if (recoveryMode === 'confirm') {
        if (password !== confirmPassword) {
          setErrorMessage(t('accountReal.passwordMismatch'));
          return;
        }
        const res = await authApi.confirmRecovery(recoveryToken.trim(), password);
        if (!res.ok) {
          setErrorMessage(res.errorMessage ?? 'Invalid or expired recovery token.');
          return;
        }
        setPassword('');
        setConfirmPassword('');
        setRecoveryToken('');
        setRecoveryMode('request');
        setActiveTab('login');
        setStatusMessage(t('accountReal.recoveryDone'));
      } else {
        const res = await authApi.requestRecovery((recoveryEmail || username).trim());
        if (!res.ok) {
          setErrorMessage(res.errorMessage ?? 'Unable to process recovery request.');
          return;
        }
        if (res.data?.devPreviewToken) {
          setDevPreviewToken(res.data.devPreviewToken);
        }
        setStatusMessage(t('accountReal.recoverySent'));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    setBusy(true);
    setErrorMessage(null);
    const res = await authApi.logout();
    if (res.ok) {
      await clearPrivateLocalCache();
      syncUserState(null);
      setMfaSetup(null);
      setDevVerifyToken(null);
      setStatusMessage(t('accountReal.logoutSuccess'));
    } else {
      setErrorMessage(res.errorMessage ?? 'Logout failed.');
    }
    setBusy(false);
  };

  const handleRequestEmailVerification = async () => {
    setBusy(true);
    setErrorMessage(null);
    setDevVerifyToken(null);
    const res = await authApi.requestEmailVerification();
    setBusy(false);
    if (res.ok && res.data) {
      if (res.data.devPreviewToken) {
        setDevVerifyToken(res.data.devPreviewToken);
      }
      setStatusMessage(res.data.message);
    } else {
      setErrorMessage(res.errorMessage ?? 'Unable to request email verification.');
    }
  };

  const handleConfirmEmailVerification = async (explicitToken?: string) => {
    const token = (explicitToken ?? verifyEmailTokenInput).trim();
    if (!token) {
      return;
    }
    setBusy(true);
    setErrorMessage(null);
    const res = await authApi.verifyEmail(token);
    if (!res.ok) {
      setBusy(false);
      setErrorMessage(res.errorMessage ?? 'Invalid or expired verification token.');
      return;
    }
    const refreshed = await authApi.getSession();
    setBusy(false);
    if (refreshed.ok && refreshed.data) {
      syncUserState(refreshed.data);
    }
    setVerifyEmailTokenInput('');
    setDevVerifyToken(null);
    setStatusMessage(t('accountReal.emailVerifiedSuccess'));
  };

  const handleSetupMfa = async () => {
    setBusy(true);
    setErrorMessage(null);
    const res = await authApi.setupMfa();
    setBusy(false);
    if (res.ok && res.data) {
      setMfaSetup(res.data);
      setStatusMessage(t('accountReal.mfaSetupSuccess'));
    } else {
      setErrorMessage(res.errorMessage ?? 'Unable to initialize TOTP MFA.');
    }
  };

  const handleVerifyMfa = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setErrorMessage(null);
    const res = await authApi.verifyMfa(mfaCode);
    setBusy(false);
    if (res.ok && res.data) {
      syncUserState(res.data);
      setMfaCode('');
      setStatusMessage(t('accountReal.mfaVerifySuccess'));
    } else {
      setErrorMessage(res.errorMessage ?? 'Invalid MFA code.');
    }
  };

  if (user) {
    const providers = user.authProviders ?? ['password'];
    const providerLabels = providers
      .map((p) =>
        p === 'google'
          ? t('accountReal.providerGoogle')
          : t('accountReal.providerPassword')
      )
      .join(' · ');

    return (
      <div className="space-y-5">
        <div className="glass-status-ok p-4 flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <p className="text-sm font-bold text-[var(--ink-primary)] flex items-center gap-2">
              <ShieldCheck
                className="h-4 w-4 shrink-0 text-[var(--accent-emerald-deep)]"
                aria-hidden="true"
              />
              <span className="truncate">{user.username}</span>
              <span className="font-mono text-xs text-[var(--accent-sky)]">
                ({user.role})
              </span>
            </p>
            <p className="text-xs text-[var(--ink-secondary)]">
              {t('accountReal.providersLabel')}:{' '}
              <strong className="text-[var(--ink-primary)]">{providerLabels}</strong>
            </p>
            <p className="text-xs text-[var(--ink-secondary)]">
              {t('accountReal.emailStatusLabel')}:{' '}
              <span className="font-semibold text-[var(--ink-primary)]">
                {user.email ?? t('accountReal.emailMissing')}
              </span>{' '}
              (
              {user.recoveryEmailVerified
                ? t('accountReal.emailVerified')
                : t('accountReal.emailUnverified')}
              ) · MFA:{' '}
              {user.mfaEnabled
                ? user.mfaVerified
                  ? t('accountReal.mfaStatusVerified')
                  : t('accountReal.mfaStatusPending')
                : t('accountReal.mfaStatusOff')}
            </p>
          </div>
          <TactileButton
            variant="stone"
            onClick={handleLogout}
            disabled={busy}
            className="whitespace-nowrap shrink-0"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t('accountReal.logoutCta')}</span>
          </TactileButton>
        </div>

        {/* Post-Login Cozy Adventure Hub */}
        {onOpenCreator || onStartAdventure || onOpenContinue || onOpenAdmin ? (
          <div className="glass-subcard p-4 space-y-3" data-testid="post-login-hub">
            <div className="space-y-0.5">
              <p className="text-xs sm:text-sm font-bold text-[var(--ink-primary)]">
                {t('accountReal.hubTitle')}
              </p>
              <p className="text-xs text-[var(--ink-muted)]">
                {t('accountReal.hubSubtitle', {
                  name: user.profile.protagonistName || 'Mito',
                })}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {onStartAdventure ? (
                <TactileButton
                  type="button"
                  variant="primary"
                  onClick={onStartAdventure}
                  data-testid="hub-start-adventure-btn"
                  className="w-full justify-center"
                >
                  <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t('accountReal.hubStartAdventure')}</span>
                </TactileButton>
              ) : null}
              {onOpenContinue ? (
                <TactileButton
                  type="button"
                  variant="wood"
                  onClick={onOpenContinue}
                  data-testid="hub-continue-btn"
                  className="w-full justify-center"
                >
                  <FolderOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t('accountReal.hubContinue')}</span>
                </TactileButton>
              ) : null}
              {onOpenCreator ? (
                <TactileButton
                  type="button"
                  variant="stone"
                  onClick={onOpenCreator}
                  data-testid="hub-creator-btn"
                  className="w-full justify-center"
                >
                  <UserRound className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t('accountReal.hubCustomizeCharacter')}</span>
                </TactileButton>
              ) : null}
              {onOpenAdmin && isAdminStaffRole(user.role) ? (
                <TactileButton
                  type="button"
                  variant="stone"
                  onClick={onOpenAdmin}
                  data-testid="hub-admin-btn"
                  className="w-full justify-center"
                >
                  <Shield className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t('accountReal.hubAdminPanel')}</span>
                </TactileButton>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Email verification flow for unverified accounts (also verifies ADMIN_EMAIL) */}
        {user.email && !user.recoveryEmailVerified ? (
          <div className="glass-subcard p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs sm:text-sm font-bold text-[var(--ink-primary)] flex items-center gap-2">
                <MailCheck
                  className="h-4 w-4 shrink-0 text-[var(--accent-gold)]"
                  aria-hidden="true"
                />
                <span>
                  {t('accountReal.emailStatusLabel')}: {user.email}
                </span>
              </p>
              <TactileButton
                variant="wood"
                onClick={handleRequestEmailVerification}
                disabled={busy}
                className="text-xs whitespace-nowrap"
              >
                <span>{t('accountReal.verifyEmailCta')}</span>
              </TactileButton>
            </div>

            {devVerifyToken ? (
              <div className="glass-status-warn p-3 space-y-2 text-xs">
                <p className="font-bold text-[var(--ink-primary)]">
                  {t('accountReal.devPreviewTitle')}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <code className="break-all font-mono text-[11px] text-[var(--accent-sky)]">
                    {devVerifyToken}
                  </code>
                  <TactileButton
                    variant="primary"
                    onClick={() => void handleConfirmEmailVerification(devVerifyToken)}
                    disabled={busy}
                    className="text-xs px-3 py-1.5 whitespace-nowrap"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{t('accountReal.devPreviewVerifyNow')}</span>
                  </TactileButton>
                </div>
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2 items-center">
              <input
                type="text"
                value={verifyEmailTokenInput}
                onChange={(e) => setVerifyEmailTokenInput(e.target.value)}
                placeholder={t('accountReal.verifyEmailTokenPlaceholder')}
                className="glass-input flex-1 min-w-[200px] min-h-[40px] px-3 py-2 text-xs font-mono"
              />
              <TactileButton
                variant="primary"
                onClick={() => void handleConfirmEmailVerification()}
                disabled={busy || verifyEmailTokenInput.trim().length < 16}
                className="text-xs whitespace-nowrap"
              >
                <span>{t('accountReal.verifyEmailConfirmCta')}</span>
              </TactileButton>
            </div>
          </div>
        ) : null}

        {/* TOTP MFA Section */}
        <div className="space-y-3 border-t glass-divider pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-[var(--ink-primary)] flex items-center gap-2">
                <KeyRound
                  className="h-4 w-4 shrink-0 text-[var(--accent-sky)]"
                  aria-hidden="true"
                />
                <span>{t('accountReal.mfaHeading')}</span>
              </p>
              <p className="text-xs text-[var(--ink-muted)]">
                {t('accountReal.mfaHint')}
              </p>
            </div>
            <TactileButton
              variant="wood"
              onClick={handleSetupMfa}
              disabled={busy}
              className="whitespace-nowrap shrink-0"
            >
              <span>{t('accountReal.mfaSetupCta')}</span>
            </TactileButton>
          </div>

          {mfaSetup ? (
            <div className="glass-subcard p-4 space-y-2 text-xs">
              <p className="font-bold text-[var(--ink-primary)]">
                {t('accountReal.mfaManualSecret')}:{' '}
                <code className="text-[var(--accent-gold)] font-mono">
                  {mfaSetup.manualSecret}
                </code>
              </p>
              <p className="break-all text-[var(--ink-muted)]">
                URI TOTP: <code className="font-mono">{mfaSetup.otpauthUri}</code>
              </p>
              <p className="font-semibold text-[var(--ink-primary)]">
                {t('accountReal.mfaBackupCodesTitle')}
              </p>
              <div className="grid grid-cols-2 gap-1 font-mono text-[var(--accent-sky)] tabular-nums">
                {mfaSetup.recoveryCodes.map((code) => (
                  <span key={code}>{code}</span>
                ))}
              </div>
            </div>
          ) : null}

          <form onSubmit={handleVerifyMfa} className="flex flex-wrap gap-2 items-end">
            <div className="flex-1 min-w-[200px]">
              <label
                htmlFor="e10-mfa-code"
                className="block text-xs font-bold uppercase tracking-[0.08em] text-[var(--accent-sky)] mb-1.5"
              >
                {t('accountReal.mfaCodeLabel')}
              </label>
              <input
                id="e10-mfa-code"
                type="text"
                autoComplete="one-time-code"
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                className="glass-input w-full min-h-[44px] px-3.5 py-2 text-sm font-semibold tabular-nums"
              />
            </div>
            <TactileButton
              type="submit"
              variant="primary"
              disabled={busy || mfaCode.trim().length < 6}
              className="whitespace-nowrap"
            >
              <span>{t('accountReal.mfaVerifyCta')}</span>
            </TactileButton>
          </form>
        </div>

        {errorMessage ? (
          <p
            role="alert"
            className="text-xs sm:text-sm font-bold text-[var(--accent-terracotta)]"
          >
            {errorMessage}
          </p>
        ) : null}
        {statusMessage ? (
          <p
            role="status"
            aria-live="polite"
            className="text-xs sm:text-sm font-semibold text-[var(--accent-emerald-deep)]"
          >
            {statusMessage}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="glass-status-ok p-3.5 text-xs font-semibold">
        {t('accountReal.connectedBanner')}
      </div>

      {/* Google OAuth 2.0 Primary Sign-In */}
      <div className="space-y-2.5">
        <TactileButton
          type="button"
          variant="stone"
          onClick={() => void handleGoogleSignIn()}
          disabled={
            busy ||
            googleBusy ||
            (capabilities !== null && !capabilities.googleOAuthConfigured)
          }
          data-testid="google-oauth-btn"
          className="w-full justify-center"
        >
          <GoogleMark />
          <span>
            {googleBusy ? t('accountReal.googleOpening') : t('accountReal.googleCta')}
          </span>
        </TactileButton>

        {capabilities && !capabilities.googleOAuthConfigured ? (
          <p
            data-testid="google-oauth-status-hint"
            className="flex items-start gap-2 rounded-xl border border-[var(--panel-divider)] bg-[var(--surface-glass-subtle)] px-3 py-2 text-[11px] leading-relaxed text-[var(--ink-muted)]"
          >
            <Info
              className="h-3.5 w-3.5 mt-0.5 shrink-0 text-[var(--accent-sky)]"
              aria-hidden="true"
            />
            <span>{t('accountReal.googleLocalFallbackHint')}</span>
          </p>
        ) : null}

        <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
          <span className="h-px flex-1 bg-[var(--panel-divider)]" />
          <span>{t('accountReal.orDivider')}</span>
          <span className="h-px flex-1 bg-[var(--panel-divider)]" />
        </div>
      </div>

      <div role="tablist" className="segmented-track grid grid-cols-3 gap-1">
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
              className={`btn-tactile segmented-item min-h-[40px] px-3 py-2 text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap ${
                selected ? 'segmented-item-active' : 'segmented-item-idle'
              }`}
            >
              {t(`accountReal.tabs.${tab}`)}
            </button>
          );
        })}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {activeTab === 'login' ? (
          <div>
            <label
              htmlFor="e10-username"
              className="block text-xs font-bold uppercase tracking-[0.1em] text-[var(--accent-sky)] mb-1.5"
            >
              {t('accountReal.loginIdentifierLabel')}
            </label>
            <input
              id="e10-username"
              type="text"
              required
              autoComplete="username"
              value={username}
              placeholder={t('accountReal.loginIdentifierPlaceholder')}
              onChange={(e) => setUsername(e.target.value)}
              className="glass-input w-full min-h-[46px] px-4 py-2.5 text-sm font-medium"
            />
          </div>
        ) : null}

        {activeTab === 'register' ? (
          <>
            <div>
              <label
                htmlFor="e10-register-username"
                className="block text-xs font-bold uppercase tracking-[0.1em] text-[var(--accent-sky)] mb-1.5"
              >
                {t('accountReal.usernameLabel')}
              </label>
              <input
                id="e10-register-username"
                type="text"
                required
                autoComplete="username"
                value={username}
                placeholder={t('accountReal.usernamePlaceholder')}
                onChange={(e) => setUsername(e.target.value)}
                className="glass-input w-full min-h-[46px] px-4 py-2.5 text-sm font-medium"
              />
            </div>

            <div>
              <label
                htmlFor="e10-recovery-email"
                className="block text-xs font-bold uppercase tracking-[0.1em] text-[var(--accent-sky)] mb-1.5"
              >
                {t('accountReal.recoveryEmailLabel')}
              </label>
              <input
                id="e10-recovery-email"
                type="email"
                required
                autoComplete="email"
                value={recoveryEmail}
                placeholder={t('accountReal.recoveryEmailPlaceholder')}
                onChange={(e) => setRecoveryEmail(e.target.value)}
                className="glass-input w-full min-h-[46px] px-4 py-2.5 text-sm font-medium"
              />
            </div>
          </>
        ) : null}

        {activeTab === 'recovery' ? (
          <>
            {capabilities && !capabilities.mailConfigured ? (
              <p
                data-testid="mail-status-hint"
                className="flex items-start gap-2 rounded-xl border border-[var(--panel-divider)] bg-[var(--surface-glass-subtle)] px-3 py-2 text-[11px] leading-relaxed text-[var(--ink-muted)]"
              >
                <Info
                  className="h-3.5 w-3.5 mt-0.5 shrink-0 text-[var(--accent-gold)]"
                  aria-hidden="true"
                />
                <span>
                  {capabilities.mailMode === 'dev-preview'
                    ? t('accountReal.mailDevPreviewHint')
                    : t('accountReal.mailUnconfiguredHint')}
                </span>
              </p>
            ) : null}
            {recoveryMode === 'request' ? (
              <div>
                <label
                  htmlFor="e10-recovery-identifier"
                  className="block text-xs font-bold uppercase tracking-[0.1em] text-[var(--accent-sky)] mb-1.5"
                >
                  {t('accountReal.recoveryIdentifierLabel')}
                </label>
                <input
                  id="e10-recovery-identifier"
                  type="text"
                  required
                  value={recoveryEmail}
                  placeholder={t('accountReal.loginIdentifierPlaceholder')}
                  onChange={(e) => setRecoveryEmail(e.target.value)}
                  className="glass-input w-full min-h-[46px] px-4 py-2.5 text-sm font-medium"
                />
              </div>
            ) : (
              <div>
                <label
                  htmlFor="e10-recovery-token"
                  className="block text-xs font-bold uppercase tracking-[0.1em] text-[var(--accent-sky)] mb-1.5"
                >
                  {t('accountReal.recoveryTokenLabel')}
                </label>
                <input
                  id="e10-recovery-token"
                  type="text"
                  required
                  value={recoveryToken}
                  placeholder={t('accountReal.recoveryTokenPlaceholder')}
                  onChange={(e) => setRecoveryToken(e.target.value)}
                  className="glass-input w-full min-h-[46px] px-4 py-2.5 text-sm font-mono"
                />
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() =>
                  setRecoveryMode((prev) => (prev === 'request' ? 'confirm' : 'request'))
                }
                className="text-xs font-semibold text-[var(--accent-sky)] underline underline-offset-2 cursor-pointer"
              >
                {recoveryMode === 'request'
                  ? t('accountReal.haveTokenToggle')
                  : t('accountReal.needTokenToggle')}
              </button>
            </div>
          </>
        ) : null}

        {activeTab !== 'recovery' || recoveryMode === 'confirm' ? (
          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="e10-password"
                  className="block text-xs font-bold uppercase tracking-[0.1em] text-[var(--accent-sky)]"
                >
                  {activeTab === 'login'
                    ? t('accountReal.passwordLabel')
                    : activeTab === 'register'
                      ? t('accountReal.registerPasswordLabel')
                      : t('accountReal.newPasswordLabel')}
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                >
                  {showPassword ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t('accountReal.hidePassword')}</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t('accountReal.showPassword')}</span>
                    </>
                  )}
                </button>
              </div>
              <input
                id="e10-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete={activeTab === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="glass-input w-full min-h-[46px] px-4 py-2.5 text-sm font-medium"
              />
            </div>

            {activeTab === 'register' ||
            (activeTab === 'recovery' && recoveryMode === 'confirm') ? (
              <div>
                <label
                  htmlFor="e10-confirm-password"
                  className="block text-xs font-bold uppercase tracking-[0.1em] text-[var(--accent-sky)] mb-1.5"
                >
                  {t('accountReal.confirmPasswordLabel')}
                </label>
                <input
                  id="e10-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="glass-input w-full min-h-[46px] px-4 py-2.5 text-sm font-medium"
                />
                <p className="mt-1.5 text-[11px] text-[var(--ink-muted)]">
                  {t('accountReal.passwordPolicyHint')}
                </p>
              </div>
            ) : null}
          </div>
        ) : null}

        {devPreviewToken ? (
          <div className="glass-status-warn p-3.5 space-y-2 text-xs">
            <p className="font-bold text-[var(--ink-primary)]">
              {t('accountReal.devPreviewTitle')}
            </p>
            <code className="block break-all font-mono text-[11px] text-[var(--accent-sky)]">
              {devPreviewToken}
            </code>
            <TactileButton
              type="button"
              variant="wood"
              onClick={() => {
                setRecoveryToken(devPreviewToken);
                setRecoveryMode('confirm');
                setDevPreviewToken(null);
              }}
              className="text-xs px-3 py-1.5"
            >
              <span>{t('accountReal.devPreviewUseToken')}</span>
            </TactileButton>
          </div>
        ) : null}

        {errorMessage ? (
          <p
            role="alert"
            className="text-xs sm:text-sm font-bold text-[var(--accent-terracotta)]"
          >
            {errorMessage}
          </p>
        ) : null}

        <TactileButton type="submit" variant="primary" disabled={busy} className="w-full">
          <span>
            {activeTab === 'login'
              ? t('accountReal.submitLogin')
              : activeTab === 'register'
                ? t('accountReal.submitRegister')
                : recoveryMode === 'confirm'
                  ? t('accountReal.submitRecoveryConfirm')
                  : t('accountReal.submitRecoveryRequest')}
          </span>
        </TactileButton>

        {statusMessage ? (
          <p
            role="status"
            aria-live="polite"
            className="text-xs sm:text-sm font-semibold text-[var(--accent-emerald-deep)]"
          >
            {statusMessage}
          </p>
        ) : null}
      </form>
    </div>
  );
}

export interface InlineAdminLoginFormProps {
  readonly authService: ApiAuthService;
  readonly onAuthenticated: () => Promise<string | null>;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

/**
 * Reusable real-API password login form for the Admin Panel gate.
 * Kept inside RealAccountPanel.tsx so all password inputs stay strictly centralized
 * in the audited E10 auth module.
 */
export function InlineAdminLoginForm({
  authService,
  onAuthenticated,
  t,
}: InlineAdminLoginFormProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      return;
    }
    setBusy(true);
    setErrorMessage(null);
    const loginRes = await authService.login({
      username: trimmedUser,
      password,
    });
    if (!loginRes.ok || !loginRes.data) {
      setBusy(false);
      setErrorMessage(loginRes.errorMessage ?? t('adminReal.gates.networkBody'));
      return;
    }
    const postLoginError = await onAuthenticated();
    setBusy(false);
    if (postLoginError) {
      setErrorMessage(postLoginError);
      return;
    }
    setPassword('');
    setErrorMessage(null);
  };

  return (
    <form
      onSubmit={(event) => void handleSubmit(event)}
      className="border-t glass-divider pt-4 space-y-3.5"
    >
      <span className="block text-xs font-bold uppercase tracking-[0.08em] text-[var(--accent-sky)]">
        {t('adminReal.loginInline.title')}
      </span>
      <div className="space-y-1">
        <label
          htmlFor="admin-inline-login-user"
          className="block text-xs font-semibold text-[var(--ink-muted)]"
        >
          {t('adminReal.loginInline.usernameLabel')}
        </label>
        <input
          id="admin-inline-login-user"
          type="text"
          required
          autoComplete="username"
          placeholder={t('adminReal.loginInline.usernamePlaceholder')}
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          className="glass-input w-full min-h-[42px] px-3 py-2 text-sm"
        />
      </div>
      <div className="space-y-1">
        <label
          htmlFor="admin-inline-login-password"
          className="block text-xs font-semibold text-[var(--ink-muted)]"
        >
          {t('adminReal.loginInline.passwordLabel')}
        </label>
        <input
          id="admin-inline-login-password"
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="glass-input w-full min-h-[42px] px-3 py-2 text-sm"
        />
      </div>
      {errorMessage ? (
        <p
          role="alert"
          className="text-xs font-bold text-[var(--accent-terracotta)] leading-relaxed"
        >
          {errorMessage}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={busy || username.trim().length === 0 || password.length === 0}
        className="btn-tactile btn-lime-cta w-full min-h-[44px] px-4 py-2 text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-60"
      >
        {busy
          ? t('adminReal.loginInline.submittingCta')
          : t('adminReal.loginInline.submitCta')}
      </button>
    </form>
  );
}
