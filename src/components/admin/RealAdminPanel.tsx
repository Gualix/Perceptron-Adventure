import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Download,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  Users,
  BarChart3,
  BookOpen,
  ClipboardList,
  Compass,
  Database,
  Home,
  KeyRound,
  Sliders,
} from 'lucide-react';
import type {
  AdminAccountsResponse,
  AdminAccountSummary,
  AdminAuditLogsResponse,
  AdminContentOverviewResponse,
  AdminMetricsOverviewResponse,
  AdminStaffRole,
  AdminSystemSettingsPayload,
  AdminSystemSettingsRecord,
  HealthResponse,
  UserRole,
} from '../../../packages/contracts/src/index';
import { createApiAdminService } from '../../adapters/adminService';
import {
  createApiAuthService,
  type MfaSetupPayload,
  type RealAuthUser,
} from '../../adapters/authService';
import {
  computeUtcDateWindow,
  getAllowedAdminSections,
  hasAdminCapability,
  isAdminStaffRole,
  type AdminSectionId,
} from '../../core/adminAccess';
import { SUPPORTED_LOCALES, type LocaleCode } from '../../core/i18n';
import type { ExtendedWorldZoneId } from '../../core/territoryAtlas';
import type { AtmospherePreferences } from '../../core/weatherSystem';
import { InlineAdminLoginForm } from '../auth/RealAccountPanel';
import { WorldGeneratorStudio } from './WorldGeneratorStudio';
import { NpcStudio } from './NpcStudio';

interface RealAdminPanelProps {
  readonly apiBaseUrl: string;
  readonly locale: LocaleCode;
  readonly atmosphere?: AtmospherePreferences;
  readonly reducedMotion?: boolean;
  readonly onUpdateAtmosphere?: (patch: Partial<AtmospherePreferences>) => void;
  readonly onBack: () => void;
  readonly onGoHome?: () => void;
  readonly onOpenAccount?: () => void;
  readonly onWalkTestZone?: (zoneId: ExtendedWorldZoneId) => void;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

type DateWindow = '7d' | '30d' | '90d' | 'all';
type SourceFilter = 'all' | 'server-verified' | 'client-reported';
type GateState =
  | 'loading'
  | 'ready'
  | 'unauthenticated'
  | 'forbidden'
  | 'mfa_required'
  | 'network_error';

interface PendingAccountAction {
  readonly account: AdminAccountSummary;
  readonly kind: 'status' | 'role';
  readonly nextIsActive?: boolean;
  readonly nextRole?: UserRole;
}

const DATE_WINDOWS: readonly DateWindow[] = ['7d', '30d', '90d', 'all'] as const;
const ALL_USER_ROLES: readonly UserRole[] = [
  'player',
  'analyst',
  'support',
  'editor',
  'admin',
] as const;

export function RealAdminPanel({
  apiBaseUrl,
  locale,
  atmosphere,
  reducedMotion,
  onUpdateAtmosphere,
  onBack,
  onGoHome,
  onOpenAccount,
  onWalkTestZone,
  t,
}: RealAdminPanelProps) {
  const adminService = useMemo(() => createApiAdminService(apiBaseUrl), [apiBaseUrl]);
  const authService = useMemo(() => createApiAuthService(apiBaseUrl), [apiBaseUrl]);

  const [gateState, setGateState] = useState<GateState>('loading');
  const [serverHealth, setServerHealth] = useState<HealthResponse | null>(null);
  const [actor, setActor] = useState<RealAuthUser | null>(null);
  const [activeTab, setActiveTab] = useState<AdminSectionId>('metrics');

  // Inline MFA gate state
  const [inlineMfaSetup, setInlineMfaSetup] = useState<MfaSetupPayload | null>(null);
  const [inlineMfaCode, setInlineMfaCode] = useState('');
  const [inlineMfaBusy, setInlineMfaBusy] = useState(false);
  const [inlineMfaError, setInlineMfaError] = useState<string | null>(null);

  // Metrics filters & payload
  const [dateWindow, setDateWindow] = useState<DateWindow>('30d');
  const [localeFilter, setLocaleFilter] = useState<LocaleCode | 'all'>('all');
  const [versionFilter, setVersionFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [metricsOverview, setMetricsOverview] =
    useState<AdminMetricsOverviewResponse | null>(null);

  // Accounts filters & payload
  const [accountSearch, setAccountSearch] = useState('');
  const [accountRoleFilter, setAccountRoleFilter] = useState<UserRole | 'all'>('all');
  const [accountsData, setAccountsData] = useState<AdminAccountsResponse | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAccountAction | null>(null);
  const [actionReason, setActionReason] = useState('');
  const [isSubmittingMutation, setIsSubmittingMutation] = useState(false);

  // Canonical content payload
  const [contentData, setContentData] = useState<AdminContentOverviewResponse | null>(
    null
  );

  // Global server settings payload
  const [serverSettingsRecord, setServerSettingsRecord] =
    useState<AdminSystemSettingsRecord | null>(null);
  const [settingsDraft, setSettingsDraft] = useState<AdminSystemSettingsPayload>({
    defaultDioramaPalette: 'adventure',
    defaultWorldWeather: 'sunny',
    allowNewRegistrations: true,
    worldAnnouncement: '',
  });
  const [settingsReason, setSettingsReason] = useState('');
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  // Audit logs filters & payload
  const [auditRoleFilter, setAuditRoleFilter] = useState<AdminStaffRole | 'all'>('all');
  const [auditData, setAuditData] = useState<AdminAuditLogsResponse | null>(null);

  // Feedback banners
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [authCheckNonce, setAuthCheckNonce] = useState(0);
  const [dataReloadNonce, setDataReloadNonce] = useState(0);

  const allowedSections = useMemo(
    () => (actor ? getAllowedAdminSections(actor.role) : []),
    [actor]
  );

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const sessionRes = await adminService.getSession();
      if (cancelled) {
        return;
      }
      if (!sessionRes.ok || !sessionRes.data) {
        setGateState(sessionRes.status === 0 ? 'network_error' : 'unauthenticated');
        return;
      }

      const user = sessionRes.data;
      setActor(user);

      if (!isAdminStaffRole(user.role)) {
        setGateState('forbidden');
        return;
      }

      if (!user.mfaEnabled || !user.mfaVerified) {
        setGateState('mfa_required');
        return;
      }

      const guardRes = await adminService.checkAdminGuard();
      if (cancelled) {
        return;
      }
      if (!guardRes.ok) {
        if (guardRes.status === 0) {
          setGateState('network_error');
        } else if (guardRes.errorCode === 'MFA_REQUIRED') {
          setGateState('mfa_required');
        } else if (guardRes.status === 401) {
          setGateState('unauthenticated');
        } else {
          setGateState('forbidden');
        }
        return;
      }

      const sections = getAllowedAdminSections(user.role);
      setActiveTab((prev) =>
        sections.includes(prev) ? prev : (sections[0] ?? 'metrics')
      );
      const healthRes = await adminService.getHealth();
      if (!cancelled && healthRes.ok && healthRes.data) {
        setServerHealth(healthRes.data);
      }
      if (!cancelled) {
        setGateState('ready');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [adminService, authCheckNonce]);

  const triggerVerifyAccess = useCallback(() => {
    setGateState('loading');
    setErrorMessage(null);
    setAuthCheckNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (gateState !== 'ready') {
      return;
    }

    let cancelled = false;
    void (async () => {
      if (activeTab === 'metrics') {
        const windowBounds = computeUtcDateWindow(dateWindow);
        const res = await adminService.getMetrics({
          from: windowBounds.from,
          to: windowBounds.to,
          locale: localeFilter === 'all' ? undefined : localeFilter,
          gameVersion: versionFilter === 'all' ? undefined : versionFilter,
          source: sourceFilter === 'all' ? undefined : sourceFilter,
        });
        if (cancelled) {
          return;
        }
        setBusy(false);
        if (!res.ok || !res.data) {
          setErrorMessage(res.errorMessage ?? t('adminReal.gates.networkBody'));
          return;
        }
        setErrorMessage(null);
        setMetricsOverview(res.data);
      } else if (activeTab === 'accounts') {
        const res = await adminService.getAccounts({
          search: accountSearch.trim() || undefined,
          role: accountRoleFilter === 'all' ? undefined : accountRoleFilter,
          limit: 50,
          offset: 0,
        });
        if (cancelled) {
          return;
        }
        setBusy(false);
        if (!res.ok || !res.data) {
          setErrorMessage(res.errorMessage ?? t('adminReal.gates.networkBody'));
          return;
        }
        setErrorMessage(null);
        setAccountsData(res.data);
      } else if (activeTab === 'content') {
        const res = await adminService.getContentOverview();
        if (cancelled) {
          return;
        }
        setBusy(false);
        if (!res.ok || !res.data) {
          setErrorMessage(res.errorMessage ?? t('adminReal.gates.networkBody'));
          return;
        }
        setErrorMessage(null);
        setContentData(res.data);
      } else if (activeTab === 'settings') {
        const res = await adminService.getGlobalSettings();
        if (cancelled) {
          return;
        }
        setBusy(false);
        if (!res.ok || !res.data) {
          setErrorMessage(res.errorMessage ?? t('adminReal.gates.networkBody'));
          return;
        }
        setErrorMessage(null);
        setServerSettingsRecord(res.data.settings);
        setSettingsDraft(res.data.settings.value);
      } else if (activeTab === 'audit') {
        const res = await adminService.getAuditLogs({
          actorRole: auditRoleFilter === 'all' ? undefined : auditRoleFilter,
          limit: 50,
          offset: 0,
        });
        if (cancelled) {
          return;
        }
        setBusy(false);
        if (!res.ok || !res.data) {
          setErrorMessage(res.errorMessage ?? t('adminReal.gates.networkBody'));
          return;
        }
        setErrorMessage(null);
        setAuditData(res.data);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    accountRoleFilter,
    accountSearch,
    activeTab,
    adminService,
    auditRoleFilter,
    dataReloadNonce,
    dateWindow,
    gateState,
    localeFilter,
    sourceFilter,
    t,
    versionFilter,
  ]);

  const handleExport = async (format: 'csv' | 'json') => {
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    const windowBounds = computeUtcDateWindow(dateWindow);
    const res = await adminService.exportMetrics({
      from: windowBounds.from,
      to: windowBounds.to,
      locale: localeFilter === 'all' ? undefined : localeFilter,
      gameVersion: versionFilter === 'all' ? undefined : versionFilter,
      source: sourceFilter === 'all' ? undefined : sourceFilter,
      format,
    });
    setBusy(false);
    if (!res.ok || !res.data) {
      setErrorMessage(res.errorMessage ?? t('adminReal.gates.networkBody'));
      return;
    }
    const blob = new Blob([res.data.content], { type: res.data.contentType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = res.data.filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setStatusMessage(t('adminReal.exportSuccess', { format: format.toUpperCase() }));
  };

  const handleSubmitAccountMutation = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!pendingAction) {
      return;
    }
    const trimmedReason = actionReason.trim();
    if (trimmedReason.length < 8) {
      setErrorMessage(t('adminReal.accountActions.reasonLabel'));
      return;
    }

    setIsSubmittingMutation(true);
    setErrorMessage(null);
    setStatusMessage(null);

    const res =
      pendingAction.kind === 'role' && pendingAction.nextRole
        ? await adminService.updateAccountRole(pendingAction.account.id, {
            role: pendingAction.nextRole,
            reason: trimmedReason,
          })
        : await adminService.updateAccountStatus(pendingAction.account.id, {
            isActive: Boolean(pendingAction.nextIsActive),
            reason: trimmedReason,
          });

    setIsSubmittingMutation(false);
    if (!res.ok || !res.data) {
      setErrorMessage(res.errorMessage ?? t('adminReal.gates.networkBody'));
      return;
    }

    setStatusMessage(
      t('adminReal.accountActions.updatedSuccess', {
        username: res.data.account.username,
        revoked: res.data.sessionsRevoked,
      })
    );
    setPendingAction(null);
    setActionReason('');
    setBusy(true);
    setDataReloadNonce((n) => n + 1);
  };

  const handleRefreshCurrent = () => {
    setStatusMessage(null);
    setBusy(true);
    setDataReloadNonce((n) => n + 1);
  };

  const handleInlineSetupMfa = async () => {
    setInlineMfaBusy(true);
    setInlineMfaError(null);
    const res = await authService.setupMfa();
    setInlineMfaBusy(false);
    if (res.ok && res.data) {
      setInlineMfaSetup(res.data);
    } else {
      setInlineMfaError(res.errorMessage ?? 'Unable to initialize TOTP MFA.');
    }
  };

  const handleInlineAdminAuthenticated = useCallback(async (): Promise<string | null> => {
    const verifySession = await adminService.getSession();
    if (!verifySession.ok || !verifySession.data) {
      if (verifySession.status === 401) {
        return t('adminReal.loginInline.cookieBlockedError');
      }
      return verifySession.errorMessage ?? t('adminReal.gates.networkBody');
    }
    triggerVerifyAccess();
    return null;
  }, [adminService, t, triggerVerifyAccess]);

  const handleInlineVerifyMfa = async (event: React.FormEvent) => {
    event.preventDefault();
    setInlineMfaBusy(true);
    setInlineMfaError(null);
    const res = await authService.verifyMfa(inlineMfaCode.trim());
    setInlineMfaBusy(false);
    if (res.ok && res.data) {
      setInlineMfaCode('');
      setInlineMfaSetup(null);
      triggerVerifyAccess();
    } else {
      setInlineMfaError(res.errorMessage ?? 'Invalid MFA code.');
    }
  };

  const handleSaveGlobalSettings = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedReason = settingsReason.trim();
    if (trimmedReason.length < 8) {
      setErrorMessage(t('adminReal.settings.reasonLabel'));
      return;
    }
    setIsSavingSettings(true);
    setErrorMessage(null);
    setStatusMessage(null);
    const res = await adminService.updateGlobalSettings({
      settings: settingsDraft,
      reason: trimmedReason,
    });
    setIsSavingSettings(false);
    if (!res.ok || !res.data) {
      setErrorMessage(res.errorMessage ?? t('adminReal.gates.networkBody'));
      return;
    }
    setServerSettingsRecord(res.data.record);
    setSettingsDraft(res.data.record.value);
    setSettingsReason('');
    setStatusMessage(
      t('adminReal.settings.savedSuccess', { rev: res.data.record.revision })
    );
  };

  const canExport = actor ? hasAdminCapability(actor.role, 'export_metrics') : false;
  const canManageRoles = actor
    ? hasAdminCapability(actor.role, 'manage_account_roles')
    : false;
  const canManageStatus = actor
    ? hasAdminCapability(actor.role, 'manage_account_status')
    : false;

  const renderGateCard = (title: string, body: string) => (
    <main className="mx-auto max-w-xl px-4 py-12">
      <div className="glass-panel glass-panel-solid p-6 sm:p-8 space-y-5">
        <div className="flex items-start gap-3">
          <ShieldOff
            className="h-6 w-6 shrink-0 text-[var(--accent-gold)] mt-0.5"
            aria-hidden="true"
          />
          <div className="space-y-1.5">
            <h1 className="font-display text-lg sm:text-xl font-bold text-[var(--ink-primary)]">
              {title}
            </h1>
            <p className="text-sm text-[var(--ink-muted)] leading-relaxed">{body}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3 pt-2">
          {onOpenAccount ? (
            <button
              type="button"
              onClick={onOpenAccount}
              className="btn-tactile btn-lime-cta min-h-[42px] px-4 py-2 text-xs sm:text-sm font-bold cursor-pointer"
            >
              {t('adminReal.openAccountCta')}
            </button>
          ) : null}
          <button
            type="button"
            onClick={triggerVerifyAccess}
            className="btn-tactile pill-option min-h-[42px] px-4 py-2 text-xs sm:text-sm font-semibold text-[var(--ink-primary)] cursor-pointer"
          >
            {t('adminReal.refreshCta')}
          </button>
        </div>
      </div>
    </main>
  );

  const dbEngineDisplay = serverHealth
    ? serverHealth.database.engine === 'postgresql'
      ? t('adminReal.runtime.storageRemote')
      : serverHealth.database.storageMode === 'persistent-disk'
        ? t('adminReal.runtime.storageDisk')
        : t('adminReal.runtime.storageMemory')
    : null;

  return (
    <div className="relative z-20 min-h-screen w-full bg-[var(--admin-bg)] text-[var(--ink-primary)]">
      <header className="md:sticky md:top-0 z-30 bg-[var(--admin-header-bg)] border-b glass-divider px-4 sm:px-6 py-3.5 elevation-0">
        <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="btn-tactile pill-option inline-flex items-center gap-2 min-h-[42px] px-3.5 py-2 text-xs sm:text-sm font-semibold text-[var(--ink-primary)] cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t('common.backToMenu')}</span>
            </button>
            {onGoHome ? (
              <button
                type="button"
                onClick={onGoHome}
                aria-label={t('common.backToHomeAria')}
                data-testid="real-admin-home-btn"
                className="btn-tactile pill-option inline-flex items-center gap-2 min-h-[42px] px-3.5 py-2 text-xs sm:text-sm font-semibold text-[var(--ink-primary)] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t('common.backToHome')}</span>
              </button>
            ) : null}
            <span className="font-display text-sm sm:text-base font-bold text-[var(--ink-primary)] truncate">
              {t('adminReal.breadcrumb')}
            </span>
          </div>

          {gateState === 'ready' ? (
            <div className="flex flex-wrap items-center gap-2">
              {serverHealth && dbEngineDisplay ? (
                <div
                  data-testid="admin-db-engine-indicator"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-1)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)]"
                >
                  <Database
                    className="h-3.5 w-3.5 shrink-0 text-[var(--accent-sky)]"
                    aria-hidden="true"
                  />
                  <span>
                    {t('adminReal.runtime.engineLabel')}: {dbEngineDisplay}
                  </span>
                  <span className="text-[var(--ink-muted)]">
                    ·{' '}
                    {t('adminReal.runtime.migrationsCount', {
                      count: serverHealth.database.appliedMigrations,
                    })}
                  </span>
                </div>
              ) : null}
              <button
                type="button"
                onClick={handleRefreshCurrent}
                disabled={busy}
                className="btn-tactile pill-option inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 text-xs font-semibold text-[var(--ink-primary)] cursor-pointer disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 shrink-0 ${busy ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{t('adminReal.refreshCta')}</span>
              </button>
              {canExport && activeTab === 'metrics' ? (
                <>
                  <button
                    type="button"
                    onClick={() => void handleExport('csv')}
                    disabled={busy}
                    className="btn-tactile btn-lime-cta inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{t('adminReal.exportCsvCta')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleExport('json')}
                    disabled={busy}
                    className="btn-tactile pill-option inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 text-xs font-semibold text-[var(--ink-primary)] cursor-pointer disabled:opacity-60"
                  >
                    <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{t('adminReal.exportJsonCta')}</span>
                  </button>
                </>
              ) : null}
            </div>
          ) : null}
        </div>
      </header>

      {gateState === 'loading' ? (
        <main className="mx-auto max-w-xl px-4 py-12">
          <div className="glass-panel glass-panel-solid p-6 text-sm text-[var(--ink-muted)]">
            {t('adminReal.gates.loading')}
          </div>
        </main>
      ) : null}

      {gateState === 'unauthenticated' ? (
        <main className="mx-auto max-w-xl px-4 py-12">
          <div className="glass-panel glass-panel-solid p-6 sm:p-8 space-y-5">
            <div className="flex items-start gap-3">
              <ShieldOff
                className="h-6 w-6 shrink-0 text-[var(--accent-gold)] mt-0.5"
                aria-hidden="true"
              />
              <div className="space-y-1.5">
                <h1 className="font-display text-lg sm:text-xl font-bold text-[var(--ink-primary)]">
                  {t('adminReal.gates.unauthenticatedTitle')}
                </h1>
                <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
                  {t('adminReal.loginInline.description')}
                </p>
              </div>
            </div>

            <InlineAdminLoginForm
              authService={authService}
              onAuthenticated={handleInlineAdminAuthenticated}
              t={t}
            />

            <div className="flex flex-wrap gap-3 pt-2 border-t glass-divider">
              {onOpenAccount ? (
                <button
                  type="button"
                  onClick={onOpenAccount}
                  className="btn-tactile pill-option min-h-[40px] px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  {t('adminReal.openAccountCta')}
                </button>
              ) : null}
              <button
                type="button"
                onClick={triggerVerifyAccess}
                className="btn-tactile pill-option min-h-[40px] px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                {t('adminReal.refreshCta')}
              </button>
            </div>
          </div>
        </main>
      ) : null}

      {gateState === 'forbidden'
        ? renderGateCard(
            t('adminReal.gates.forbiddenTitle'),
            t('adminReal.gates.forbiddenBody')
          )
        : null}

      {gateState === 'mfa_required' ? (
        <main className="mx-auto max-w-xl px-4 py-12">
          <div className="glass-panel glass-panel-solid p-6 sm:p-8 space-y-5">
            <div className="flex items-start gap-3">
              <KeyRound
                className="h-6 w-6 shrink-0 text-[var(--accent-gold)] mt-0.5"
                aria-hidden="true"
              />
              <div className="space-y-1.5">
                <h1 className="font-display text-lg sm:text-xl font-bold text-[var(--ink-primary)]">
                  {t('adminReal.gates.mfaTitle')}
                </h1>
                <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
                  {t('adminReal.mfaInline.description')}
                </p>
              </div>
            </div>

            <div className="border-t glass-divider pt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--accent-sky)]">
                  {t('adminReal.mfaInline.title')}
                </span>
                <button
                  type="button"
                  onClick={() => void handleInlineSetupMfa()}
                  disabled={inlineMfaBusy}
                  className="btn-tactile pill-option min-h-[38px] px-3.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  {t('adminReal.mfaInline.setupCta')}
                </button>
              </div>

              {inlineMfaSetup ? (
                <div className="glass-subcard p-3.5 space-y-2 text-xs">
                  <p className="font-bold text-[var(--ink-primary)]">
                    {t('accountReal.mfaManualSecret')}:{' '}
                    <code className="font-mono text-[var(--accent-gold)]">
                      {inlineMfaSetup.manualSecret}
                    </code>
                  </p>
                  <p className="break-all text-[var(--ink-muted)]">
                    URI: <code className="font-mono">{inlineMfaSetup.otpauthUri}</code>
                  </p>
                  <div className="grid grid-cols-2 gap-1 font-mono text-[var(--accent-sky)] tabular-nums">
                    {inlineMfaSetup.recoveryCodes.map((code) => (
                      <span key={code}>{code}</span>
                    ))}
                  </div>
                </div>
              ) : null}

              <form
                onSubmit={(event) => void handleInlineVerifyMfa(event)}
                className="flex flex-wrap gap-2 items-end"
              >
                <div className="flex-1 min-w-[200px]">
                  <label
                    htmlFor="admin-inline-mfa-code"
                    className="block text-xs font-semibold text-[var(--ink-muted)] mb-1"
                  >
                    {t('adminReal.mfaInline.codeLabel')}
                  </label>
                  <input
                    id="admin-inline-mfa-code"
                    type="text"
                    required
                    autoComplete="one-time-code"
                    value={inlineMfaCode}
                    onChange={(event) => setInlineMfaCode(event.target.value)}
                    className="glass-input w-full min-h-[42px] px-3 py-2 text-sm font-semibold tabular-nums"
                  />
                </div>
                <button
                  type="submit"
                  disabled={inlineMfaBusy || inlineMfaCode.trim().length < 6}
                  className="btn-tactile btn-lime-cta min-h-[42px] px-4 py-2 text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  {t('adminReal.mfaInline.verifyCta')}
                </button>
              </form>

              {inlineMfaError ? (
                <p
                  role="alert"
                  className="text-xs font-bold text-[var(--accent-terracotta)]"
                >
                  {inlineMfaError}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-3 pt-2 border-t glass-divider">
              {onOpenAccount ? (
                <button
                  type="button"
                  onClick={onOpenAccount}
                  className="btn-tactile pill-option min-h-[40px] px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  {t('adminReal.openAccountCta')}
                </button>
              ) : null}
            </div>
          </div>
        </main>
      ) : null}

      {gateState === 'network_error'
        ? renderGateCard(
            t('adminReal.gates.networkTitle'),
            t('adminReal.gates.networkBody')
          )
        : null}

      {gateState === 'ready' && actor ? (
        <>
          <div className="bg-[var(--status-ok-bg)] border-b border-[var(--status-ok-border)] px-4 sm:px-6 py-2.5">
            <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <ShieldCheck
                  className="h-4 w-4 shrink-0 text-[var(--accent-emerald-deep)] mt-0.5"
                  aria-hidden="true"
                />
                <p className="text-xs sm:text-sm font-semibold text-[var(--status-ok-ink)]">
                  {t('adminReal.liveBanner', {
                    username: actor.username,
                    role: actor.role,
                  })}
                </p>
              </div>
              <span className="text-xs font-semibold text-[var(--accent-emerald-deep)] whitespace-nowrap">
                {t('adminReal.mfaVerifiedBadge')}
              </span>
            </div>
          </div>

          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-[270px_1fr] gap-6 items-start">
            {/* Sidebar Navigation & Scoped Filters */}
            <aside className="glass-panel glass-panel-solid p-5 space-y-5">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--accent-gold)]">
                  {t('brand.title')}
                </p>
                <h1 className="mt-1 font-display text-lg font-bold text-[var(--ink-primary)]">
                  {t('adminReal.heading')}
                </h1>
                <p className="mt-1 text-xs text-[var(--ink-muted)] leading-relaxed">
                  {t('adminReal.subheading')}
                </p>
              </div>

              <nav
                aria-label={t('adminReal.heading')}
                className="pt-4 border-t glass-divider flex flex-col gap-1.5"
              >
                {allowedSections.map((sectionId) => {
                  const active = activeTab === sectionId;
                  const Icon =
                    sectionId === 'metrics'
                      ? BarChart3
                      : sectionId === 'accounts'
                        ? Users
                        : sectionId === 'content'
                          ? BookOpen
                          : sectionId === 'world_generator'
                            ? Compass
                            : sectionId === 'npc_studio'
                              ? Users
                              : sectionId === 'settings'
                                ? Sliders
                                : ClipboardList;
                  const tabTitle =
                    sectionId === 'world_generator'
                      ? t('e28.tabLabel')
                      : sectionId === 'npc_studio'
                        ? t('e29.tabLabel')
                        : t(`adminReal.tabs.${sectionId}`);
                  return (
                    <button
                      key={sectionId}
                      type="button"
                      aria-current={active ? 'page' : undefined}
                      onClick={() => {
                        setActiveTab(sectionId);
                        setStatusMessage(null);
                        setErrorMessage(null);
                      }}
                      className={`btn-tactile min-h-[42px] px-3.5 py-2 text-left text-xs font-semibold inline-flex items-center gap-2.5 cursor-pointer ${
                        active ? 'pill-option pill-option-active' : 'pill-option'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{tabTitle}</span>
                    </button>
                  );
                })}
              </nav>

              {activeTab === 'metrics' ? (
                <div className="pt-4 border-t glass-divider space-y-3.5">
                  <div>
                    <span className="block text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--accent-sky)] mb-1.5">
                      {t('adminReal.filters.rangeLabel')}
                    </span>
                    <div
                      role="group"
                      aria-label={t('adminReal.filters.rangeLabel')}
                      className="segmented-track grid grid-cols-2 gap-1"
                    >
                      {DATE_WINDOWS.map((win) => {
                        const active = dateWindow === win;
                        const labelKey =
                          win === 'all'
                            ? 'adminReal.filters.rangeAll'
                            : `adminReal.filters.range${win}`;
                        return (
                          <button
                            key={win}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setDateWindow(win)}
                            className={`btn-tactile segmented-item min-h-[34px] px-2 py-1 text-xs font-bold cursor-pointer ${
                              active ? 'segmented-item-active' : 'segmented-item-idle'
                            }`}
                          >
                            {t(labelKey)}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="real-admin-locale"
                      className="block text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--accent-sky)] mb-1.5"
                    >
                      {t('adminReal.filters.localeLabel')}
                    </label>
                    <select
                      id="real-admin-locale"
                      value={localeFilter}
                      onChange={(event) =>
                        setLocaleFilter(event.target.value as LocaleCode | 'all')
                      }
                      className="glass-input w-full min-h-[40px] px-3 py-2 text-xs font-medium"
                    >
                      <option value="all">{t('adminReal.filters.allLocales')}</option>
                      {SUPPORTED_LOCALES.map((loc) => (
                        <option key={loc.code} value={loc.code}>
                          {loc.nativeName} ({loc.code.toUpperCase()})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="real-admin-version"
                      className="block text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--accent-sky)] mb-1.5"
                    >
                      {t('adminReal.filters.versionLabel')}
                    </label>
                    <select
                      id="real-admin-version"
                      value={versionFilter}
                      onChange={(event) => setVersionFilter(event.target.value)}
                      className="glass-input w-full min-h-[40px] px-3 py-2 text-xs font-medium"
                    >
                      <option value="all">{t('adminReal.filters.allVersions')}</option>
                      {(metricsOverview?.availableVersions ?? []).map((ver) => (
                        <option key={ver} value={ver}>
                          {ver}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="real-admin-source"
                      className="block text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--accent-sky)] mb-1.5"
                    >
                      {t('adminReal.filters.sourceLabel')}
                    </label>
                    <select
                      id="real-admin-source"
                      value={sourceFilter}
                      onChange={(event) =>
                        setSourceFilter(event.target.value as SourceFilter)
                      }
                      className="glass-input w-full min-h-[40px] px-3 py-2 text-xs font-medium"
                    >
                      <option value="all">{t('adminReal.filters.allSources')}</option>
                      <option value="server-verified">
                        {t('adminReal.filters.sourceServer')}
                      </option>
                      <option value="client-reported">
                        {t('adminReal.filters.sourceClient')}
                      </option>
                    </select>
                  </div>
                </div>
              ) : null}

              {statusMessage ? (
                <p
                  role="status"
                  aria-live="polite"
                  className="text-xs font-semibold text-[var(--accent-emerald-deep)] pt-2 border-t glass-divider"
                >
                  {statusMessage}
                </p>
              ) : null}
              {errorMessage ? (
                <p
                  role="alert"
                  className="text-xs font-semibold text-[var(--accent-gold)] pt-2 border-t glass-divider"
                >
                  {errorMessage}
                </p>
              ) : null}
            </aside>

            {/* Main Panel Workspace */}
            <main className="space-y-6 min-w-0">
              {activeTab === 'metrics' && metricsOverview ? (
                <>
                  <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                    <div className="glass-panel glass-panel-solid p-4">
                      <p className="text-xs font-semibold text-[var(--ink-muted)]">
                        {t('adminReal.kpis.totalAccounts')}
                      </p>
                      <p className="mt-1.5 text-2xl font-bold text-[var(--ink-primary)] tabular-nums">
                        {metricsOverview.platformTotals.totalRegisteredAccounts.toLocaleString(
                          locale
                        )}
                      </p>
                      <p className="mt-1 text-xs text-[var(--accent-emerald-deep)]">
                        {t('adminReal.filters.sourceServer')}
                      </p>
                    </div>

                    <div className="glass-panel glass-panel-solid p-4">
                      <p className="text-xs font-semibold text-[var(--ink-muted)]">
                        {t('adminReal.kpis.activeAccounts')}
                      </p>
                      <p className="mt-1.5 text-2xl font-bold text-[var(--ink-primary)] tabular-nums">
                        {metricsOverview.platformTotals.activeAccounts.toLocaleString(
                          locale
                        )}
                      </p>
                      <p className="mt-1 text-xs text-[var(--accent-emerald-deep)]">
                        {t('adminReal.kpis.mfaStaff')}:{' '}
                        {metricsOverview.platformTotals.mfaEnabledStaff}
                      </p>
                    </div>

                    <div className="glass-panel glass-panel-solid p-4">
                      <p className="text-xs font-semibold text-[var(--ink-muted)]">
                        {t('adminReal.kpis.totalSaves')}
                      </p>
                      <p className="mt-1.5 text-2xl font-bold text-[var(--ink-primary)] tabular-nums">
                        {metricsOverview.platformTotals.totalSavedGames.toLocaleString(
                          locale
                        )}
                      </p>
                      <p className="mt-1 text-xs text-[var(--accent-emerald-deep)]">
                        {t('adminReal.filters.sourceServer')}
                      </p>
                    </div>

                    <div className="glass-panel glass-panel-solid p-4">
                      <p className="text-xs font-semibold text-[var(--ink-muted)]">
                        {t('adminReal.kpis.activePlayersPeriod')}
                      </p>
                      <p className="mt-1.5 text-2xl font-bold text-[var(--ink-primary)] tabular-nums">
                        {metricsOverview.telemetryTotals.activePlayers.toLocaleString(
                          locale
                        )}
                      </p>
                      <p className="mt-1 text-xs text-[var(--ink-muted)]">
                        {t('adminReal.kpis.serverEvents')}:{' '}
                        {metricsOverview.telemetryTotals.serverVerifiedEvents} ·{' '}
                        {t('adminReal.kpis.clientEvents')}:{' '}
                        {metricsOverview.telemetryTotals.clientReportedEvents}
                      </p>
                    </div>
                  </section>

                  {/* Daily Metrics Table */}
                  <section className="glass-panel glass-panel-solid p-5 sm:p-6 space-y-4">
                    <div>
                      <h2 className="font-display text-base sm:text-lg font-bold text-[var(--accent-sky)]">
                        {t('adminReal.sections.dailyTitle')}
                      </h2>
                      <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                        {t('adminReal.sections.dailyNote')} ·{' '}
                        {t('adminReal.kpis.activePlayerNote')}
                      </p>
                    </div>

                    {metricsOverview.dailyMetrics.length === 0 ? (
                      <p className="py-4 text-sm text-[var(--ink-muted)]">
                        {t('adminReal.empty.daily')}
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs sm:text-sm">
                          <thead>
                            <tr className="border-b glass-divider text-[var(--ink-muted)]">
                              <th className="py-2.5 pr-3 font-semibold">
                                {t('adminReal.table.date')}
                              </th>
                              <th className="py-2.5 px-3 font-semibold">
                                {t('adminReal.table.locale')}
                              </th>
                              <th className="py-2.5 px-3 font-semibold">
                                {t('adminReal.table.version')}
                              </th>
                              <th className="py-2.5 px-3 font-semibold text-right">
                                {t('adminReal.table.activePlayers')}
                              </th>
                              <th className="py-2.5 px-3 font-semibold text-right">
                                {t('adminReal.table.savedGames')}
                              </th>
                              <th className="py-2.5 px-3 font-semibold text-right">
                                {t('adminReal.table.serverEvents')}
                              </th>
                              <th className="py-2.5 px-3 font-semibold text-right">
                                {t('adminReal.table.clientEvents')}
                              </th>
                              <th className="py-2.5 pl-3 font-semibold text-right">
                                {t('adminReal.table.errors')}
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--panel-divider)]">
                            {metricsOverview.dailyMetrics.map((row) => (
                              <tr
                                key={`${row.metricDate}-${row.locale}-${row.gameVersion}`}
                                className="hover:bg-[var(--hover-row-bg)]"
                              >
                                <td className="py-2.5 pr-3 font-mono text-xs tabular-nums">
                                  {row.metricDate}
                                </td>
                                <td className="py-2.5 px-3">{row.locale}</td>
                                <td className="py-2.5 px-3 font-mono text-xs">
                                  {row.gameVersion}
                                </td>
                                <td className="py-2.5 px-3 text-right tabular-nums font-semibold">
                                  {row.activePlayers}
                                </td>
                                <td className="py-2.5 px-3 text-right tabular-nums">
                                  {row.savedGames}
                                </td>
                                <td className="py-2.5 px-3 text-right tabular-nums text-[var(--accent-emerald-deep)] font-semibold">
                                  {row.serverVerifiedEvents}
                                </td>
                                <td className="py-2.5 px-3 text-right tabular-nums text-[var(--accent-gold)] font-semibold">
                                  {row.clientReportedEvents}
                                </td>
                                <td className="py-2.5 pl-3 text-right tabular-nums">
                                  {row.clientErrors}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>

                  {/* Territory Progress */}
                  <section className="glass-panel glass-panel-solid p-5 sm:p-6 space-y-4">
                    <div>
                      <h2 className="font-display text-base sm:text-lg font-bold text-[var(--accent-sky)]">
                        {t('adminReal.sections.territoriesTitle')}
                      </h2>
                      <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                        {t('adminReal.sections.territoriesNote')}
                      </p>
                    </div>
                    {metricsOverview.territoryProgress.length === 0 ? (
                      <p className="py-4 text-sm text-[var(--ink-muted)]">
                        {t('adminReal.empty.territories')}
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs sm:text-sm">
                          <thead>
                            <tr className="border-b glass-divider text-[var(--ink-muted)]">
                              <th className="py-2.5 pr-3 font-semibold">
                                {t('adminReal.table.region')}
                              </th>
                              <th className="py-2.5 px-3 font-semibold text-right">
                                {t('adminReal.table.saves')}
                              </th>
                              <th className="py-2.5 px-3 font-semibold text-right">
                                {t('adminReal.table.accounts')}
                              </th>
                              <th className="py-2.5 pl-3 font-semibold text-right">
                                {t('adminReal.table.introDone')}
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--panel-divider)]">
                            {metricsOverview.territoryProgress.map((row) => (
                              <tr
                                key={row.regionId}
                                className="hover:bg-[var(--hover-row-bg)]"
                              >
                                <td className="py-2.5 pr-3 font-semibold">
                                  {row.regionId}
                                </td>
                                <td className="py-2.5 px-3 text-right tabular-nums">
                                  {row.saveCount}
                                </td>
                                <td className="py-2.5 px-3 text-right tabular-nums">
                                  {row.distinctAccounts}
                                </td>
                                <td className="py-2.5 pl-3 text-right tabular-nums">
                                  {row.introCompletedSaves}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>

                  {/* 7 Primaries Usage */}
                  <section className="glass-panel glass-panel-solid p-5 sm:p-6 space-y-4">
                    <div>
                      <h2 className="font-display text-base sm:text-lg font-bold text-[var(--accent-sky)]">
                        {t('adminReal.sections.agentsTitle')}
                      </h2>
                      <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                        {t('adminReal.sections.agentsNote')}
                      </p>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs sm:text-sm">
                        <thead>
                          <tr className="border-b glass-divider text-[var(--ink-muted)]">
                            <th className="py-2.5 pr-3 font-semibold">
                              {t('adminReal.table.agent')}
                            </th>
                            <th className="py-2.5 px-3 font-semibold">
                              {t('adminReal.table.domain')}
                            </th>
                            <th className="py-2.5 px-3 font-semibold text-right">
                              {t('adminReal.table.activeSaves')}
                            </th>
                            <th className="py-2.5 px-3 font-semibold text-right">
                              {t('adminReal.table.recruited')}
                            </th>
                            <th className="py-2.5 px-3 font-semibold text-right">
                              {t('adminReal.table.evolved')}
                            </th>
                            <th className="py-2.5 pl-3 font-semibold text-right">
                              {t('adminReal.table.workshop')}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--panel-divider)]">
                          {metricsOverview.agentUsage.map((agent) => (
                            <tr
                              key={agent.agentId}
                              className="hover:bg-[var(--hover-row-bg)]"
                            >
                              <td className="py-2.5 pr-3 font-bold">
                                {agent.displayName}
                              </td>
                              <td className="py-2.5 px-3 text-[var(--ink-secondary)]">
                                {t(agent.domainKey)}
                              </td>
                              <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-[var(--accent-emerald-deep)]">
                                {agent.activeSaveCount}
                              </td>
                              <td className="py-2.5 px-3 text-right tabular-nums">
                                {agent.recruitedEvents}
                              </td>
                              <td className="py-2.5 px-3 text-right tabular-nums">
                                {agent.evolvedEvents}
                              </td>
                              <td className="py-2.5 pl-3 text-right tabular-nums">
                                {agent.workshopEvents}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </>
              ) : null}

              {activeTab === 'accounts' ? (
                <section className="glass-panel glass-panel-solid p-5 sm:p-6 space-y-4">
                  <div>
                    <h2 className="font-display text-base sm:text-lg font-bold text-[var(--accent-sky)]">
                      {t('adminReal.sections.accountsTitle')}
                    </h2>
                    <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                      {t('adminReal.sections.accountsNote')}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <input
                      type="search"
                      value={accountSearch}
                      onChange={(event) => setAccountSearch(event.target.value)}
                      placeholder={t('adminReal.filters.searchPlaceholder')}
                      className="glass-input flex-1 min-w-[200px] min-h-[40px] px-3 py-2 text-xs sm:text-sm"
                    />
                    <select
                      value={accountRoleFilter}
                      onChange={(event) =>
                        setAccountRoleFilter(event.target.value as UserRole | 'all')
                      }
                      aria-label={t('adminReal.table.role')}
                      className="glass-input min-h-[40px] px-3 py-2 text-xs sm:text-sm"
                    >
                      <option value="all">{t('adminReal.filters.allRoles')}</option>
                      {ALL_USER_ROLES.map((roleOpt) => (
                        <option key={roleOpt} value={roleOpt}>
                          {roleOpt}
                        </option>
                      ))}
                    </select>
                  </div>

                  {pendingAction ? (
                    <form
                      onSubmit={(event) => void handleSubmitAccountMutation(event)}
                      className="glass-subcard p-4 space-y-3"
                    >
                      <p className="text-xs sm:text-sm font-bold text-[var(--ink-primary)]">
                        {pendingAction.account.username} ·{' '}
                        {pendingAction.kind === 'role'
                          ? `${t('adminReal.accountActions.changeRoleCta')} → ${pendingAction.nextRole}`
                          : pendingAction.nextIsActive
                            ? t('adminReal.accountActions.reactivateCta')
                            : t('adminReal.accountActions.suspendCta')}
                      </p>
                      <div className="space-y-1.5">
                        <label
                          htmlFor="admin-audit-reason"
                          className="block text-xs font-semibold text-[var(--ink-muted)]"
                        >
                          {t('adminReal.accountActions.reasonLabel')}
                        </label>
                        <input
                          id="admin-audit-reason"
                          type="text"
                          required
                          minLength={8}
                          maxLength={200}
                          value={actionReason}
                          onChange={(event) => setActionReason(event.target.value)}
                          placeholder={t('adminReal.accountActions.reasonPlaceholder')}
                          className="glass-input w-full min-h-[40px] px-3 py-2 text-xs sm:text-sm"
                        />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="submit"
                          disabled={isSubmittingMutation}
                          className="btn-tactile btn-lime-cta min-h-[38px] px-4 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-60"
                        >
                          {t('adminReal.accountActions.confirmCta')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPendingAction(null);
                            setActionReason('');
                          }}
                          className="btn-tactile pill-option min-h-[38px] px-4 py-1.5 text-xs font-semibold cursor-pointer"
                        >
                          {t('adminReal.accountActions.cancelCta')}
                        </button>
                      </div>
                    </form>
                  ) : null}

                  {!accountsData || accountsData.accounts.length === 0 ? (
                    <p className="py-4 text-sm text-[var(--ink-muted)]">
                      {t('adminReal.empty.accounts')}
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs sm:text-sm">
                        <thead>
                          <tr className="border-b glass-divider text-[var(--ink-muted)]">
                            <th className="py-2.5 pr-3 font-semibold">
                              {t('adminReal.table.username')}
                            </th>
                            <th className="py-2.5 px-3 font-semibold">
                              {t('adminReal.table.role')}
                            </th>
                            <th className="py-2.5 px-3 font-semibold">
                              {t('adminReal.table.status')}
                            </th>
                            <th className="py-2.5 px-3 font-semibold">
                              {t('adminReal.table.mfa')}
                            </th>
                            <th className="py-2.5 px-3 font-semibold text-right">
                              {t('adminReal.table.slots')}
                            </th>
                            <th className="py-2.5 pl-3 font-semibold text-right">
                              {t('adminReal.table.actions')}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--panel-divider)]">
                          {accountsData.accounts.map((acc) => {
                            const isSelf = acc.id === actor.id;
                            const supportBlocked =
                              actor.role === 'support' && acc.role !== 'player';
                            return (
                              <tr key={acc.id} className="hover:bg-[var(--hover-row-bg)]">
                                <td className="py-2.5 pr-3 font-semibold">
                                  {acc.username}
                                  <span className="block text-[11px] text-[var(--ink-muted)] font-normal">
                                    {acc.locale}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 font-mono text-xs">
                                  {acc.role}
                                </td>
                                <td className="py-2.5 px-3">
                                  <span
                                    className={
                                      acc.isActive
                                        ? 'text-[var(--accent-emerald-deep)] font-semibold'
                                        : 'text-[var(--accent-gold)] font-semibold'
                                    }
                                  >
                                    {acc.isActive
                                      ? t('adminReal.status.active')
                                      : t('adminReal.status.suspended')}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-xs">
                                  {acc.mfaEnabled
                                    ? t('adminReal.status.mfaOn')
                                    : t('adminReal.status.mfaOff')}
                                </td>
                                <td className="py-2.5 px-3 text-right tabular-nums">
                                  {acc.saveSlotCount} / 3
                                </td>
                                <td className="py-2.5 pl-3 text-right">
                                  {isSelf ? (
                                    <span className="text-[11px] text-[var(--ink-muted)]">
                                      {t('adminReal.accountActions.selfProtected')}
                                    </span>
                                  ) : supportBlocked ? (
                                    <span className="text-[11px] text-[var(--ink-muted)]">
                                      {t('adminReal.accountActions.supportPlayerOnly')}
                                    </span>
                                  ) : (
                                    <div className="inline-flex flex-wrap justify-end gap-1.5">
                                      {canManageStatus ? (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setPendingAction({
                                              account: acc,
                                              kind: 'status',
                                              nextIsActive: !acc.isActive,
                                            });
                                            setActionReason('');
                                          }}
                                          className="btn-tactile pill-option min-h-[32px] px-2.5 py-1 text-xs font-semibold cursor-pointer"
                                        >
                                          {acc.isActive
                                            ? t('adminReal.accountActions.suspendCta')
                                            : t('adminReal.accountActions.reactivateCta')}
                                        </button>
                                      ) : null}
                                      {canManageRoles ? (
                                        <select
                                          aria-label={`${t('adminReal.accountActions.changeRoleCta')} ${acc.username}`}
                                          value={acc.role}
                                          onChange={(event) => {
                                            const nextRole = event.target
                                              .value as UserRole;
                                            if (nextRole === acc.role) {
                                              return;
                                            }
                                            setPendingAction({
                                              account: acc,
                                              kind: 'role',
                                              nextRole,
                                            });
                                            setActionReason('');
                                          }}
                                          className="glass-input min-h-[32px] px-2 py-1 text-xs"
                                        >
                                          {ALL_USER_ROLES.map((roleOpt) => (
                                            <option key={roleOpt} value={roleOpt}>
                                              {roleOpt}
                                            </option>
                                          ))}
                                        </select>
                                      ) : null}
                                    </div>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              ) : null}

              {activeTab === 'content' && contentData ? (
                <div className="space-y-6">
                  <section className="glass-panel glass-panel-solid p-5 sm:p-6 space-y-4">
                    <div>
                      <h2 className="font-display text-base sm:text-lg font-bold text-[var(--accent-sky)]">
                        {t('adminReal.sections.contentTitle')}
                      </h2>
                      <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                        {t('adminReal.sections.contentNote')}
                      </p>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs sm:text-sm">
                        <thead>
                          <tr className="border-b glass-divider text-[var(--ink-muted)]">
                            <th className="py-2.5 pr-3 font-semibold">#</th>
                            <th className="py-2.5 px-3 font-semibold">
                              {t('adminReal.table.agent')}
                            </th>
                            <th className="py-2.5 px-3 font-semibold">
                              {t('adminReal.table.domain')}
                            </th>
                            <th className="py-2.5 pl-3 font-semibold">ID</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--panel-divider)]">
                          {contentData.canonicalAgents.map((agent) => (
                            <tr key={agent.id} className="hover:bg-[var(--hover-row-bg)]">
                              <td className="py-2.5 pr-3 tabular-nums">
                                {agent.slotOrder}
                              </td>
                              <td className="py-2.5 px-3 font-bold">
                                {agent.displayName}
                              </td>
                              <td className="py-2.5 px-3 text-[var(--ink-secondary)]">
                                {t(agent.domainKey)}
                              </td>
                              <td className="py-2.5 pl-3 font-mono text-xs text-[var(--ink-muted)]">
                                {agent.id}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <section className="glass-panel glass-panel-solid p-5 space-y-3">
                      <h3 className="font-display text-sm font-bold text-[var(--accent-sky)]">
                        {t('adminReal.sections.versionsTitle')}
                      </h3>
                      {contentData.contentVersions.length === 0 ? (
                        <p className="text-xs text-[var(--ink-muted)]">
                          {t('adminReal.empty.versions')}
                        </p>
                      ) : (
                        <ul className="divide-y divide-[var(--panel-divider)] text-xs">
                          {contentData.contentVersions.map((item) => (
                            <li
                              key={item.contentVersion}
                              className="py-2 flex items-center justify-between"
                            >
                              <span className="font-mono">{item.contentVersion}</span>
                              <span className="font-semibold tabular-nums">
                                {item.saveCount}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>

                    <section className="glass-panel glass-panel-solid p-5 space-y-3">
                      <h3 className="font-display text-sm font-bold text-[var(--accent-sky)]">
                        {t('adminReal.sections.localesTitle')}
                      </h3>
                      <ul className="divide-y divide-[var(--panel-divider)] text-xs">
                        {contentData.localeDistribution.map((item) => (
                          <li
                            key={item.locale}
                            className="py-2 flex items-center justify-between"
                          >
                            <span className="font-semibold">{item.locale}</span>
                            <span className="tabular-nums">{item.profileCount}</span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  </div>
                </div>
              ) : null}

              {activeTab === 'world_generator' ? (
                <WorldGeneratorStudio
                  apiBaseUrl={apiBaseUrl}
                  initialAtmosphere={atmosphere}
                  onAtmosphereChange={onUpdateAtmosphere}
                  reducedMotion={reducedMotion}
                  onWalkTestZone={onWalkTestZone}
                  onExit={() => setActiveTab('metrics')}
                  t={t}
                />
              ) : null}

              {activeTab === 'npc_studio' ? (
                <NpcStudio
                  apiBaseUrl={apiBaseUrl}
                  reducedMotion={reducedMotion}
                  onWalkTestZone={onWalkTestZone}
                  t={t}
                />
              ) : null}

              {activeTab === 'settings' ? (
                <section className="glass-panel glass-panel-solid p-5 sm:p-6 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="font-display text-base sm:text-lg font-bold text-[var(--accent-sky)]">
                        {t('adminReal.settings.title')}
                      </h2>
                      <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                        {t('adminReal.settings.subtitle')}
                      </p>
                    </div>
                    {serverSettingsRecord ? (
                      <span className="text-xs font-mono font-semibold text-[var(--accent-emerald-deep)] tabular-nums">
                        {t('adminReal.settings.revisionLabel', {
                          rev: serverSettingsRecord.revision,
                        })}
                      </span>
                    ) : null}
                  </div>

                  <form
                    onSubmit={(event) => void handleSaveGlobalSettings(event)}
                    className="space-y-4 max-w-2xl"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="admin-settings-palette"
                          className="block text-xs font-bold uppercase tracking-[0.08em] text-[var(--accent-sky)] mb-1.5"
                        >
                          {t('adminReal.settings.defaultPaletteLabel')}
                        </label>
                        <select
                          id="admin-settings-palette"
                          value={settingsDraft.defaultDioramaPalette}
                          onChange={(event) =>
                            setSettingsDraft((prev) => ({
                              ...prev,
                              defaultDioramaPalette: event.target.value as
                                'adventure' | 'dusk' | 'frost',
                            }))
                          }
                          className="glass-input w-full min-h-[42px] px-3 py-2 text-xs sm:text-sm"
                        >
                          <option value="adventure">Adventure</option>
                          <option value="dusk">Dusk</option>
                          <option value="frost">Frost</option>
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="admin-settings-weather"
                          className="block text-xs font-bold uppercase tracking-[0.08em] text-[var(--accent-sky)] mb-1.5"
                        >
                          {t('adminReal.settings.defaultWeatherLabel')}
                        </label>
                        <select
                          id="admin-settings-weather"
                          value={settingsDraft.defaultWorldWeather}
                          onChange={(event) =>
                            setSettingsDraft((prev) => ({
                              ...prev,
                              defaultWorldWeather: event.target.value as
                                'sunny' | 'cloudy' | 'rainy' | 'misty',
                            }))
                          }
                          className="glass-input w-full min-h-[42px] px-3 py-2 text-xs sm:text-sm"
                        >
                          <option value="sunny">Sunny</option>
                          <option value="cloudy">Cloudy</option>
                          <option value="rainy">Rainy</option>
                          <option value="misty">Misty</option>
                        </select>
                      </div>
                    </div>

                    <label className="flex items-start gap-3 glass-subcard p-3.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settingsDraft.allowNewRegistrations}
                        onChange={(event) =>
                          setSettingsDraft((prev) => ({
                            ...prev,
                            allowNewRegistrations: event.target.checked,
                          }))
                        }
                        className="mt-1 h-4 w-4 accent-[var(--accent-emerald-deep)]"
                      />
                      <span className="space-y-0.5">
                        <span className="block text-xs sm:text-sm font-bold text-[var(--ink-primary)]">
                          {t('adminReal.settings.allowRegistrationsLabel')}
                        </span>
                        <span className="block text-xs text-[var(--ink-muted)]">
                          {t('adminReal.settings.allowRegistrationsHint')}
                        </span>
                      </span>
                    </label>

                    <div>
                      <label
                        htmlFor="admin-settings-announcement"
                        className="block text-xs font-bold uppercase tracking-[0.08em] text-[var(--accent-sky)] mb-1.5"
                      >
                        {t('adminReal.settings.announcementLabel')}
                      </label>
                      <input
                        id="admin-settings-announcement"
                        type="text"
                        maxLength={240}
                        value={settingsDraft.worldAnnouncement}
                        onChange={(event) =>
                          setSettingsDraft((prev) => ({
                            ...prev,
                            worldAnnouncement: event.target.value,
                          }))
                        }
                        placeholder={t('adminReal.settings.announcementPlaceholder')}
                        className="glass-input w-full min-h-[42px] px-3 py-2 text-xs sm:text-sm"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="admin-settings-reason"
                        className="block text-xs font-bold uppercase tracking-[0.08em] text-[var(--accent-sky)] mb-1.5"
                      >
                        {t('adminReal.settings.reasonLabel')}
                      </label>
                      <input
                        id="admin-settings-reason"
                        type="text"
                        required
                        minLength={8}
                        maxLength={200}
                        value={settingsReason}
                        onChange={(event) => setSettingsReason(event.target.value)}
                        placeholder={t('adminReal.settings.reasonPlaceholder')}
                        className="glass-input w-full min-h-[42px] px-3 py-2 text-xs sm:text-sm"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isSavingSettings}
                      className="btn-tactile btn-lime-cta min-h-[42px] px-5 py-2 text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-60"
                    >
                      {isSavingSettings
                        ? t('adminReal.settings.savingCta')
                        : t('adminReal.settings.saveCta')}
                    </button>
                  </form>
                </section>
              ) : null}

              {activeTab === 'audit' ? (
                <section className="glass-panel glass-panel-solid p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-base sm:text-lg font-bold text-[var(--accent-sky)]">
                        {t('adminReal.sections.auditTitle')}
                      </h2>
                      <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                        {t('adminReal.sections.auditNote')}
                      </p>
                    </div>
                    <select
                      value={auditRoleFilter}
                      onChange={(event) =>
                        setAuditRoleFilter(event.target.value as AdminStaffRole | 'all')
                      }
                      aria-label={t('adminReal.table.role')}
                      className="glass-input min-h-[38px] px-3 py-1.5 text-xs"
                    >
                      <option value="all">{t('adminReal.filters.allRoles')}</option>
                      <option value="analyst">analyst</option>
                      <option value="support">support</option>
                      <option value="editor">editor</option>
                      <option value="admin">admin</option>
                    </select>
                  </div>

                  {!auditData || auditData.entries.length === 0 ? (
                    <p className="py-4 text-sm text-[var(--ink-muted)]">
                      {t('adminReal.empty.audit')}
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs sm:text-sm">
                        <thead>
                          <tr className="border-b glass-divider text-[var(--ink-muted)]">
                            <th className="py-2.5 pr-3 font-semibold">
                              {t('adminReal.table.timestamp')}
                            </th>
                            <th className="py-2.5 px-3 font-semibold">
                              {t('adminReal.table.actor')}
                            </th>
                            <th className="py-2.5 px-3 font-semibold">
                              {t('adminReal.table.action')}
                            </th>
                            <th className="py-2.5 pl-3 font-semibold">
                              {t('adminReal.table.resource')}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--panel-divider)]">
                          {auditData.entries.map((entry) => (
                            <tr key={entry.id} className="hover:bg-[var(--hover-row-bg)]">
                              <td className="py-2.5 pr-3 font-mono text-xs tabular-nums whitespace-nowrap">
                                {entry.createdAtUtc.slice(0, 19).replace('T', ' ')}
                              </td>
                              <td className="py-2.5 px-3">
                                <span className="font-semibold">
                                  {entry.actorUsername ?? '—'}
                                </span>{' '}
                                <span className="text-[11px] text-[var(--ink-muted)]">
                                  ({entry.actorRole})
                                </span>
                              </td>
                              <td className="py-2.5 px-3 font-mono text-xs text-[var(--accent-sky)]">
                                {entry.action}
                              </td>
                              <td className="py-2.5 pl-3 font-mono text-xs text-[var(--ink-secondary)]">
                                {entry.targetResource}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              ) : null}
            </main>
          </div>
        </>
      ) : null}
    </div>
  );
}
