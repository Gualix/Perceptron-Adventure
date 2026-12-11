import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Compass,
  Download,
  Home,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { SUPPORTED_LOCALES, type LocaleCode } from '../core/i18n';
import type { ExtendedWorldZoneId } from '../core/territoryAtlas';
import type { AtmospherePreferences } from '../core/weatherSystem';
import type {
  AdminMetricsFilters,
  AdminMockRole,
  MetricsDateRange,
  MetricsLocaleFilter,
  MetricsVersionFilter,
} from '../core/adminMetrics';
import { demoAnalyticsService } from '../adapters/analyticsService';
import { resolveConfiguredApiBaseUrl } from '../adapters/authService';
import { RealAdminPanel } from '../components/admin/RealAdminPanel';
import { WorldGeneratorStudio } from '../components/admin/WorldGeneratorStudio';
import { NpcStudio } from '../components/admin/NpcStudio';

interface AdminMockScreenProps {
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

const ROLES: readonly AdminMockRole[] = [
  'analyst',
  'support',
  'editor',
  'admin',
] as const;

const RANGES: readonly MetricsDateRange[] = ['7d', '30d', '90d'] as const;
const VERSIONS: readonly MetricsVersionFilter[] = [
  'all',
  '0.5.0-e05',
  '0.4.0-e04',
] as const;

export function AdminMockScreen({
  locale,
  atmosphere,
  reducedMotion,
  onUpdateAtmosphere,
  onBack,
  onGoHome,
  onOpenAccount,
  onWalkTestZone,
  t,
}: AdminMockScreenProps) {
  const configuredApiBaseUrl = resolveConfiguredApiBaseUrl();
  const [adminView, setAdminView] = useState<
    'metrics' | 'world_generator' | 'npc_studio'
  >('metrics');

  const [role, setRole] = useState<AdminMockRole>('analyst');
  const [filters, setFilters] = useState<AdminMetricsFilters>({
    range: '30d',
    locale: 'all',
    version: 'all',
  });
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const metrics = useMemo(
    () => demoAnalyticsService.getDashboardSnapshot(filters),
    [filters]
  );

  if (configuredApiBaseUrl) {
    return (
      <RealAdminPanel
        apiBaseUrl={configuredApiBaseUrl}
        locale={locale}
        atmosphere={atmosphere}
        reducedMotion={reducedMotion}
        onUpdateAtmosphere={onUpdateAtmosphere}
        onBack={onBack}
        onGoHome={onGoHome}
        onOpenAccount={onOpenAccount}
        onWalkTestZone={onWalkTestZone}
        t={t}
      />
    );
  }

  const handleExportCsv = () => {
    const csv = demoAnalyticsService.exportCsvReport(filters, metrics);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `perceptron-demo-metrics-${filters.range}-${filters.locale}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setExportStatus(t('adminMock.exportSuccess'));
  };

  return (
    <div className="relative z-20 min-h-screen w-full bg-[var(--admin-bg)] text-[var(--ink-primary)]">
      {/* Top Bar (Theme-Aware Minimal Matte Admin Shell) */}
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
                data-testid="admin-home-btn"
                className="btn-tactile pill-option inline-flex items-center gap-2 min-h-[42px] px-3.5 py-2 text-xs sm:text-sm font-semibold text-[var(--ink-primary)] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t('common.backToHome')}</span>
              </button>
            ) : null}
            <span className="font-display text-sm sm:text-base font-bold text-[var(--ink-primary)] truncate">
              {t('adminMock.breadcrumb')}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="admin-toggle-world-gen-btn"
              onClick={() =>
                setAdminView((prev) =>
                  prev === 'world_generator' ? 'metrics' : 'world_generator'
                )
              }
              className={`btn-tactile inline-flex items-center gap-2 min-h-[42px] px-4 py-2 text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                adminView === 'world_generator'
                  ? 'pill-option pill-option-active'
                  : 'btn-lime-cta'
              }`}
            >
              {adminView === 'world_generator' ? (
                <>
                  <BarChart3 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t('adminMock.heading')}</span>
                </>
              ) : (
                <>
                  <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t('e28.tabLabel')}</span>
                </>
              )}
            </button>

            <button
              type="button"
              data-testid="admin-toggle-npc-studio-btn"
              onClick={() =>
                setAdminView((prev) => (prev === 'npc_studio' ? 'metrics' : 'npc_studio'))
              }
              className={`btn-tactile inline-flex items-center gap-2 min-h-[42px] px-4 py-2 text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                adminView === 'npc_studio'
                  ? 'pill-option pill-option-active'
                  : 'btn-lime-cta'
              }`}
            >
              {adminView === 'npc_studio' ? (
                <>
                  <BarChart3 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t('adminMock.heading')}</span>
                </>
              ) : (
                <>
                  <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t('e29.tabLabel')}</span>
                </>
              )}
            </button>

            {adminView === 'metrics' ? (
              <button
                type="button"
                onClick={handleExportCsv}
                className="btn-tactile pill-option inline-flex items-center gap-2 min-h-[42px] px-4 py-2 text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t('adminMock.exportCsvCta')}</span>
              </button>
            ) : null}
          </div>
        </div>
      </header>

      {/* Unmistakable Synthetic Demo Disclaimer */}
      <div className="bg-[var(--status-warn-bg)] border-b border-[var(--status-warn-border)] px-4 sm:px-6 py-2.5">
        <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <ShieldAlert
              className="h-4 w-4 shrink-0 text-[var(--accent-gold)] mt-0.5"
              aria-hidden="true"
            />
            <p className="text-xs sm:text-sm font-semibold text-[var(--status-warn-ink)]">
              {t('adminMock.demoBanner')}
            </p>
          </div>
          <span className="text-xs font-medium text-[var(--accent-gold)] tabular-nums whitespace-nowrap">
            {t('adminMock.lastUpdatedLabel', {
              timestamp: metrics.lastUpdatedUtc,
            })}
          </span>
        </div>
      </div>

      {/* Main Workspace: Sidebar Controls + Single-Elevation Data Sections */}
      {adminView === 'world_generator' ? (
        <WorldGeneratorStudio
          initialAtmosphere={atmosphere}
          onAtmosphereChange={onUpdateAtmosphere}
          reducedMotion={reducedMotion}
          onWalkTestZone={onWalkTestZone}
          onExit={() => setAdminView('metrics')}
          t={t}
        />
      ) : adminView === 'npc_studio' ? (
        <NpcStudio reducedMotion={reducedMotion} onWalkTestZone={onWalkTestZone} t={t} />
      ) : (
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-[270px_1fr] gap-6 items-start">
          {/* Sidebar: Role Preview & Live Filters */}
          <aside className="glass-panel glass-panel-solid p-5 space-y-5">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--accent-gold)]">
                {t('brand.title')}
              </p>
              <h1 className="mt-1 font-display text-lg font-bold text-[var(--ink-primary)]">
                {t('adminMock.heading')}
              </h1>
              <p className="mt-1 text-xs text-[var(--ink-muted)] leading-relaxed">
                {t('adminMock.subheading')}
              </p>
            </div>

            {/* Role Preview */}
            <div className="pt-4 border-t glass-divider space-y-2.5">
              <span className="block text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--accent-sky)]">
                {t('adminMock.roleSection')}
              </span>
              <div
                role="group"
                aria-label={t('adminMock.roleSection')}
                className="flex flex-col gap-1.5"
              >
                {ROLES.map((item) => {
                  const active = role === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setRole(item)}
                      className={`btn-tactile min-h-[40px] px-3.5 py-2 text-left text-xs font-semibold cursor-pointer ${
                        active ? 'pill-option pill-option-active' : 'pill-option'
                      }`}
                    >
                      {t(`adminMock.roles.${item}`)}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-[var(--ink-muted)] leading-relaxed pt-1">
                {t(`adminMock.rolePermissions.${role}`)}
              </p>
            </div>

            {/* Filters */}
            <div className="pt-4 border-t glass-divider space-y-3.5">
              <div>
                <span className="block text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--accent-sky)] mb-1.5">
                  {t('adminMock.filters.rangeLabel')}
                </span>
                <div
                  role="group"
                  aria-label={t('adminMock.filters.rangeLabel')}
                  className="segmented-track grid grid-cols-3 gap-1"
                >
                  {RANGES.map((r) => {
                    const active = filters.range === r;
                    return (
                      <button
                        key={r}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setFilters((prev) => ({ ...prev, range: r }))}
                        className={`btn-tactile segmented-item min-h-[36px] px-2 py-1 text-xs font-bold cursor-pointer ${
                          active ? 'segmented-item-active' : 'segmented-item-idle'
                        }`}
                      >
                        {t(`adminMock.filters.range${r}`)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-filter-locale"
                  className="block text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--accent-sky)] mb-1.5"
                >
                  {t('adminMock.filters.localeLabel')}
                </label>
                <select
                  id="admin-filter-locale"
                  value={filters.locale}
                  onChange={(event) =>
                    setFilters((prev) => ({
                      ...prev,
                      locale: event.target.value as MetricsLocaleFilter,
                    }))
                  }
                  className="glass-input w-full min-h-[42px] px-3 py-2 text-xs sm:text-sm font-medium"
                >
                  <option value="all">{t('adminMock.filters.allLocales')}</option>
                  {SUPPORTED_LOCALES.map((loc) => (
                    <option key={loc.code} value={loc.code}>
                      {loc.nativeName} ({loc.code.toUpperCase()})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="admin-filter-version"
                  className="block text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--accent-sky)] mb-1.5"
                >
                  {t('adminMock.filters.versionLabel')}
                </label>
                <select
                  id="admin-filter-version"
                  value={filters.version}
                  onChange={(event) =>
                    setFilters((prev) => ({
                      ...prev,
                      version: event.target.value as MetricsVersionFilter,
                    }))
                  }
                  className="glass-input w-full min-h-[42px] px-3 py-2 text-xs sm:text-sm font-medium"
                >
                  {VERSIONS.map((ver) => (
                    <option key={ver} value={ver}>
                      {ver === 'all' ? t('adminMock.filters.allVersions') : ver}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {exportStatus ? (
              <p
                role="status"
                aria-live="polite"
                className="text-xs font-semibold text-[var(--accent-emerald-deep)] pt-2 border-t glass-divider"
              >
                {exportStatus}
              </p>
            ) : null}
          </aside>

          {/* Main Analytical Content */}
          <main className="space-y-6 min-w-0">
            {/* KPI Strip */}
            <section
              aria-label={t('adminMock.heading')}
              className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4"
            >
              <div className="glass-panel glass-panel-solid p-4 sm:p-5">
                <p className="text-xs font-semibold text-[var(--ink-muted)]">
                  {t('adminMock.kpis.registered')}
                </p>
                <p
                  data-testid="kpi-registered"
                  className="mt-1.5 text-2xl font-bold text-[var(--ink-primary)] tabular-nums"
                >
                  {metrics.kpis.registeredPlayers.toLocaleString(locale)}
                </p>
                <p className="mt-1 text-xs text-[var(--accent-emerald-deep)]">
                  {t('adminMock.originServer')}
                </p>
              </div>

              <div className="glass-panel glass-panel-solid p-4 sm:p-5">
                <p className="text-xs font-semibold text-[var(--ink-muted)]">
                  {t('adminMock.kpis.active')}
                </p>
                <p
                  data-testid="kpi-active"
                  className="mt-1.5 text-2xl font-bold text-[var(--ink-primary)] tabular-nums"
                >
                  {metrics.kpis.activePlayers.toLocaleString(locale)}
                </p>
                <p className="mt-1 text-xs text-[var(--accent-emerald-deep)]">
                  {t('adminMock.originServer')}
                </p>
              </div>

              <div className="glass-panel glass-panel-solid p-4 sm:p-5">
                <p className="text-xs font-semibold text-[var(--ink-muted)]">
                  {t('adminMock.kpis.saves')}
                </p>
                <p className="mt-1.5 text-2xl font-bold text-[var(--ink-primary)] tabular-nums">
                  {metrics.kpis.savedGames.toLocaleString(locale)}
                </p>
                <p className="mt-1 text-xs text-[var(--accent-emerald-deep)]">
                  {t('adminMock.originServer')}
                </p>
              </div>

              <div className="glass-panel glass-panel-solid p-4 sm:p-5">
                <p className="text-xs font-semibold text-[var(--ink-muted)]">
                  {t('adminMock.kpis.avgSession')}
                </p>
                <p className="mt-1.5 text-2xl font-bold text-[var(--ink-primary)] tabular-nums">
                  {metrics.kpis.avgSessionMinutes} {t('adminMock.kpis.minutesUnit')}
                </p>
                <p className="mt-1 text-xs text-[var(--accent-gold)]">
                  {t('adminMock.originClient')}
                </p>
              </div>

              <div className="glass-panel glass-panel-solid p-4 sm:p-5">
                <p className="text-xs font-semibold text-[var(--ink-muted)]">
                  {t('adminMock.kpis.introRate')}
                </p>
                <p className="mt-1.5 text-2xl font-bold text-[var(--ink-primary)] tabular-nums">
                  {metrics.kpis.introCompletionPct}%
                </p>
                <p className="mt-1 text-xs text-[var(--accent-gold)]">
                  {t('adminMock.originClient')}
                </p>
              </div>

              <div className="glass-panel glass-panel-solid p-4 sm:p-5">
                <p className="text-xs font-semibold text-[var(--ink-muted)]">
                  {t('adminMock.kpis.errorRate')}
                </p>
                <p className="mt-1.5 text-2xl font-bold text-[var(--ink-primary)] tabular-nums">
                  {metrics.kpis.clientErrorRatePct}%
                </p>
                <p className="mt-1 text-xs text-[var(--accent-gold)]">
                  {t('adminMock.originClient')}
                </p>
              </div>
            </section>

            {/* Territory Progress */}
            <section className="glass-panel glass-panel-solid p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="font-display text-base sm:text-lg font-bold text-[var(--accent-sky)]">
                  {t('adminMock.sections.territoriesTitle')}
                </h2>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  {t('adminMock.sections.territoriesNote')}
                </p>
              </div>

              <div className="space-y-3.5">
                {metrics.territories.map((row) => (
                  <div key={row.id} className="space-y-1.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs sm:text-sm">
                      <span className="font-semibold text-[var(--ink-primary)]">
                        {t(row.territoryKey)}{' '}
                        <span className="font-normal text-[var(--ink-muted)]">
                          · {row.chaptersLabel}
                        </span>
                      </span>
                      <span className="font-semibold text-[var(--accent-gold)] tabular-nums">
                        {row.reachedPlayers.toLocaleString(locale)} ({row.completionPct}%)
                      </span>
                    </div>
                    <div className="glass-inset h-3 w-full rounded-full overflow-hidden p-0.5">
                      <div
                        className="h-full bg-[var(--accent-lime)] rounded-full"
                        style={{ width: `${row.completionPct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* 7 Canonical Primary Agents Table */}
            <section className="glass-panel glass-panel-solid p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="font-display text-base sm:text-lg font-bold text-[var(--accent-sky)]">
                  {t('adminMock.sections.agentsTitle')}
                </h2>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  {t('adminMock.sections.agentsNote')}
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b glass-divider text-[var(--ink-muted)]">
                      <th className="py-2.5 pr-3 font-semibold">
                        {t('adminMock.table.agent')}
                      </th>
                      <th className="py-2.5 px-3 font-semibold">
                        {t('adminMock.table.domain')}
                      </th>
                      <th className="py-2.5 px-3 font-semibold text-right">
                        {t('adminMock.table.usage')}
                      </th>
                      <th className="py-2.5 px-3 font-semibold text-right">
                        {t('adminMock.table.avgLevel')}
                      </th>
                      <th className="py-2.5 px-3 font-semibold text-right">
                        {t('adminMock.table.forms')}
                      </th>
                      <th className="py-2.5 pl-3 font-semibold text-right">
                        {t('adminMock.table.workshop')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--panel-divider)]">
                    {metrics.agents.map((agent) => (
                      <tr key={agent.id} className="hover:bg-[var(--hover-row-bg)]">
                        <td className="py-2.5 pr-3 font-bold text-[var(--ink-primary)]">
                          {agent.name}
                        </td>
                        <td className="py-2.5 px-3 text-[var(--ink-secondary)]">
                          {t(agent.domainKey)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold tabular-nums text-[var(--accent-emerald-deep)]">
                          {agent.activeUsagePct}%
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-[var(--ink-secondary)]">
                          {agent.avgLevel} / 30
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-[var(--ink-secondary)] whitespace-nowrap">
                          {agent.formCorePct}% / {agent.formSpecialistPct}% /{' '}
                          {agent.formMasterPct}%
                        </td>
                        <td className="py-2.5 pl-3 text-right tabular-nums text-[var(--ink-primary)]">
                          {agent.workshopSessions.toLocaleString(locale)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Synthetic Event Log */}
            <section className="glass-panel glass-panel-solid p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="font-display text-base sm:text-lg font-bold text-[var(--accent-sky)]">
                  {t('adminMock.sections.eventsTitle')}
                </h2>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  {t('adminMock.sections.eventsNote')}
                </p>
              </div>

              {metrics.events.length === 0 ? (
                <p className="py-6 text-sm text-[var(--ink-muted)]">
                  {t('adminMock.sections.emptyEvents')}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b glass-divider text-[var(--ink-muted)]">
                        <th className="py-2.5 pr-3 font-semibold">
                          {t('adminMock.table.eventType')}
                        </th>
                        <th className="py-2.5 px-3 font-semibold">
                          {t('adminMock.table.origin')}
                        </th>
                        <th className="py-2.5 px-3 font-semibold">
                          {t('adminMock.table.pseudoId')}
                        </th>
                        <th className="py-2.5 px-3 font-semibold">
                          {t('adminMock.table.localeVersion')}
                        </th>
                        <th className="py-2.5 pl-3 font-semibold text-right">
                          {t('adminMock.table.timestamp')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--panel-divider)]">
                      {metrics.events.map((evt) => (
                        <tr key={evt.uuid} className="hover:bg-[var(--hover-row-bg)]">
                          <td className="py-2.5 pr-3">
                            <span className="font-semibold text-[var(--ink-primary)] block">
                              {evt.eventType}
                            </span>
                            <span className="text-xs text-[var(--ink-muted)]">
                              {t(evt.detailKey)}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-xs font-semibold">
                            <span
                              className={
                                evt.source === 'server-verified'
                                  ? 'text-[var(--accent-emerald-deep)]'
                                  : 'text-[var(--accent-gold)]'
                              }
                            >
                              {evt.source === 'server-verified'
                                ? t('adminMock.originServer')
                                : t('adminMock.originClient')}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-xs text-[var(--accent-sky)] tabular-nums">
                            {evt.pseudoPlayerId}
                          </td>
                          <td className="py-2.5 px-3 text-xs text-[var(--ink-secondary)] tabular-nums whitespace-nowrap">
                            {evt.locale} · {evt.version}
                          </td>
                          <td className="py-2.5 pl-3 text-right text-xs text-[var(--ink-muted)] tabular-nums whitespace-nowrap">
                            {evt.timestampUtc}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </main>
        </div>
      )}
    </div>
  );
}
