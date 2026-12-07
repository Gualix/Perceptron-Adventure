import type { LocaleCode } from './i18n';

export type MetricsDateRange = '7d' | '30d' | '90d';
export type MetricsLocaleFilter = 'all' | LocaleCode;
export type MetricsVersionFilter = 'all' | '0.5.0-e05' | '0.4.0-e04';
export type AdminMockRole = 'analyst' | 'support' | 'editor' | 'admin';

export interface AdminMetricsFilters {
  readonly range: MetricsDateRange;
  readonly locale: MetricsLocaleFilter;
  readonly version: MetricsVersionFilter;
}

export interface SyntheticKpiSummary {
  readonly registeredPlayers: number;
  readonly activePlayers: number;
  readonly savedGames: number;
  readonly avgSessionMinutes: number;
  readonly introCompletionPct: number;
  readonly clientErrorRatePct: number;
}

export interface TerritoryProgressRow {
  readonly id: string;
  readonly territoryKey: string;
  readonly chaptersLabel: string;
  readonly reachedPlayers: number;
  readonly completionPct: number;
}

export interface PrimaryAgentMetricRow {
  readonly id: string;
  readonly name: string;
  readonly domainKey: string;
  readonly activeUsagePct: number;
  readonly avgLevel: number;
  readonly formCorePct: number;
  readonly formSpecialistPct: number;
  readonly formMasterPct: number;
  readonly workshopSessions: number;
}

export interface SyntheticEventRecord {
  readonly uuid: string;
  readonly eventType:
    | 'session_started'
    | 'intro_completed'
    | 'character_created'
    | 'save_synced'
    | 'encounter_completed'
    | 'minigame_completed'
    | 'training_completed'
    | 'client_error';
  readonly source: 'server-verified' | 'client-reported';
  readonly pseudoPlayerId: string;
  readonly locale: LocaleCode;
  readonly version: '0.5.0-e05' | '0.4.0-e04';
  readonly timestampUtc: string;
  readonly detailKey: string;
}

export interface FilteredAdminMetrics {
  readonly isSyntheticDemo: true;
  readonly lastUpdatedUtc: string;
  readonly kpis: SyntheticKpiSummary;
  readonly territories: readonly TerritoryProgressRow[];
  readonly agents: readonly PrimaryAgentMetricRow[];
  readonly events: readonly SyntheticEventRecord[];
}

const RANGE_MULTIPLIERS: Readonly<Record<MetricsDateRange, number>> = {
  '7d': 0.32,
  '30d': 1.0,
  '90d': 2.45,
};

const LOCALE_SHARE: Readonly<Record<MetricsLocaleFilter, number>> = {
  all: 1.0,
  es: 0.38,
  en: 0.27,
  'pt-BR': 0.16,
  ja: 0.11,
  hi: 0.08,
};

const VERSION_SHARE: Readonly<Record<MetricsVersionFilter, number>> = {
  all: 1.0,
  '0.5.0-e05': 0.64,
  '0.4.0-e04': 0.36,
};

const BASE_TERRITORIES: readonly Omit<TerritoryProgressRow, 'reachedPlayers'>[] = [
  {
    id: 'breeze-territories',
    territoryKey: 'adminMock.territories.breeze',
    chaptersLabel: 'Cap. 1–8',
    completionPct: 86,
  },
  {
    id: 'central-lands',
    territoryKey: 'adminMock.territories.central',
    chaptersLabel: 'Cap. 9–17',
    completionPct: 61,
  },
  {
    id: 'celestial-range',
    territoryKey: 'adminMock.territories.celestial',
    chaptersLabel: 'Cap. 18–26',
    completionPct: 38,
  },
  {
    id: 'threshold-lands',
    territoryKey: 'adminMock.territories.threshold',
    chaptersLabel: 'Cap. 27–35',
    completionPct: 22,
  },
  {
    id: 'silence-lands',
    territoryKey: 'adminMock.territories.silence',
    chaptersLabel: 'Cap. 36–42',
    completionPct: 11,
  },
];

// Strictly the 7 canonical Primary Agents — never an 8th Primary.
const BASE_AGENTS: readonly Omit<PrimaryAgentMetricRow, 'workshopSessions'>[] = [
  {
    id: 'nimbo',
    name: 'Nimbo',
    domainKey: 'adminMock.domains.information',
    activeUsagePct: 92,
    avgLevel: 14,
    formCorePct: 34,
    formSpecialistPct: 48,
    formMasterPct: 18,
  },
  {
    id: 'pixel',
    name: 'Pixel',
    domainKey: 'adminMock.domains.perception',
    activeUsagePct: 74,
    avgLevel: 12,
    formCorePct: 44,
    formSpecialistPct: 42,
    formMasterPct: 14,
  },
  {
    id: 'vector',
    name: 'Vector',
    domainKey: 'adminMock.domains.action',
    activeUsagePct: 58,
    avgLevel: 11,
    formCorePct: 52,
    formSpecialistPct: 37,
    formMasterPct: 11,
  },
  {
    id: 'crono',
    name: 'Crono',
    domainKey: 'adminMock.domains.memory',
    activeUsagePct: 49,
    avgLevel: 10,
    formCorePct: 58,
    formSpecialistPct: 33,
    formMasterPct: 9,
  },
  {
    id: 'lumo',
    name: 'Lumo',
    domainKey: 'adminMock.domains.compute',
    activeUsagePct: 45,
    avgLevel: 9,
    formCorePct: 61,
    formSpecialistPct: 31,
    formMasterPct: 8,
  },
  {
    id: 'nodo',
    name: 'Nodo',
    domainKey: 'adminMock.domains.reasoning',
    activeUsagePct: 41,
    avgLevel: 9,
    formCorePct: 64,
    formSpecialistPct: 29,
    formMasterPct: 7,
  },
  {
    id: 'prisma',
    name: 'Prisma',
    domainKey: 'adminMock.domains.learning',
    activeUsagePct: 33,
    avgLevel: 8,
    formCorePct: 68,
    formSpecialistPct: 26,
    formMasterPct: 6,
  },
];

const SYNTHETIC_EVENTS: readonly SyntheticEventRecord[] = [
  {
    uuid: 'evt-demo-9f01',
    eventType: 'save_synced',
    source: 'server-verified',
    pseudoPlayerId: 'usr_demo_0142',
    locale: 'es',
    version: '0.5.0-e05',
    timestampUtc: '2026-12-05 18:12 UTC',
    detailKey: 'adminMock.events.saveSynced',
  },
  {
    uuid: 'evt-demo-9f02',
    eventType: 'character_created',
    source: 'server-verified',
    pseudoPlayerId: 'usr_demo_0189',
    locale: 'ja',
    version: '0.5.0-e05',
    timestampUtc: '2026-12-05 18:04 UTC',
    detailKey: 'adminMock.events.characterCreated',
  },
  {
    uuid: 'evt-demo-9f03',
    eventType: 'intro_completed',
    source: 'client-reported',
    pseudoPlayerId: 'usr_demo_0211',
    locale: 'pt-BR',
    version: '0.5.0-e05',
    timestampUtc: '2026-12-05 17:51 UTC',
    detailKey: 'adminMock.events.introCompleted',
  },
  {
    uuid: 'evt-demo-9f04',
    eventType: 'training_completed',
    source: 'server-verified',
    pseudoPlayerId: 'usr_demo_0094',
    locale: 'en',
    version: '0.4.0-e04',
    timestampUtc: '2026-12-05 17:38 UTC',
    detailKey: 'adminMock.events.trainingCompleted',
  },
  {
    uuid: 'evt-demo-9f05',
    eventType: 'minigame_completed',
    source: 'client-reported',
    pseudoPlayerId: 'usr_demo_0305',
    locale: 'hi',
    version: '0.5.0-e05',
    timestampUtc: '2026-12-05 17:22 UTC',
    detailKey: 'adminMock.events.minigameCompleted',
  },
  {
    uuid: 'evt-demo-9f06',
    eventType: 'encounter_completed',
    source: 'server-verified',
    pseudoPlayerId: 'usr_demo_0142',
    locale: 'es',
    version: '0.4.0-e04',
    timestampUtc: '2026-12-05 16:59 UTC',
    detailKey: 'adminMock.events.encounterCompleted',
  },
  {
    uuid: 'evt-demo-9f07',
    eventType: 'client_error',
    source: 'client-reported',
    pseudoPlayerId: 'usr_demo_0277',
    locale: 'en',
    version: '0.4.0-e04',
    timestampUtc: '2026-12-05 16:40 UTC',
    detailKey: 'adminMock.events.clientError',
  },
  {
    uuid: 'evt-demo-9f08',
    eventType: 'session_started',
    source: 'server-verified',
    pseudoPlayerId: 'usr_demo_0319',
    locale: 'ja',
    version: '0.5.0-e05',
    timestampUtc: '2026-12-05 16:15 UTC',
    detailKey: 'adminMock.events.sessionStarted',
  },
];

export function computeFilteredAdminMetrics(
  filters: AdminMetricsFilters
): FilteredAdminMetrics {
  const factor =
    RANGE_MULTIPLIERS[filters.range] *
    LOCALE_SHARE[filters.locale] *
    VERSION_SHARE[filters.version];

  const registeredPlayers = Math.max(12, Math.round(1480 * factor));
  const activePlayers = Math.max(
    8,
    Math.min(registeredPlayers, Math.round(registeredPlayers * 0.64))
  );
  const savedGames = Math.max(10, Math.round(registeredPlayers * 1.38));

  const versionBonus = filters.version === '0.5.0-e05' ? 3 : 0;
  const avgSessionMinutes = Math.round(
    28 + versionBonus + (filters.range === '90d' ? 4 : 0)
  );
  const introCompletionPct = filters.version === '0.5.0-e05' ? 84 : 78;
  const clientErrorRatePct =
    filters.version === '0.5.0-e05' ? 0.6 : filters.version === '0.4.0-e04' ? 1.4 : 0.9;

  const territories: TerritoryProgressRow[] = BASE_TERRITORIES.map((row) => ({
    ...row,
    reachedPlayers: Math.max(1, Math.round((activePlayers * row.completionPct) / 100)),
  }));

  const agents: PrimaryAgentMetricRow[] = BASE_AGENTS.map((agent, idx) => ({
    ...agent,
    workshopSessions: Math.max(
      4,
      Math.round(
        activePlayers * (0.48 - idx * 0.04) * (filters.range === '7d' ? 0.7 : 1.15)
      )
    ),
  }));

  const events = SYNTHETIC_EVENTS.filter((evt) => {
    if (filters.locale !== 'all' && evt.locale !== filters.locale) {
      return false;
    }
    if (filters.version !== 'all' && evt.version !== filters.version) {
      return false;
    }
    return true;
  });

  return {
    isSyntheticDemo: true,
    lastUpdatedUtc: '2026-12-05 18:30 UTC',
    kpis: {
      registeredPlayers,
      activePlayers,
      savedGames,
      avgSessionMinutes,
      introCompletionPct,
      clientErrorRatePct,
    },
    territories,
    agents,
    events,
  };
}

export function serializeAdminMetricsCsv(
  filters: AdminMetricsFilters,
  metrics: FilteredAdminMetrics
): string {
  const lines: string[] = [
    '# PERCEPTRON_DEMO_SYNTHETIC_REPORT (NO_REAL_PLAYER_DATA)',
    `# range=${filters.range},locale=${filters.locale},version=${filters.version},updated_utc=${metrics.lastUpdatedUtc}`,
    'section,id,metric_a,metric_b,metric_c',
    `kpi,registered_players,${metrics.kpis.registeredPlayers},server-verified,demo`,
    `kpi,active_players,${metrics.kpis.activePlayers},server-verified,demo`,
    `kpi,saved_games,${metrics.kpis.savedGames},server-verified,demo`,
    `kpi,avg_session_minutes,${metrics.kpis.avgSessionMinutes},client-reported,demo`,
    `kpi,intro_completion_pct,${metrics.kpis.introCompletionPct},client-reported,demo`,
    `kpi,client_error_rate_pct,${metrics.kpis.clientErrorRatePct},client-reported,demo`,
  ];

  for (const agent of metrics.agents) {
    lines.push(
      `primary_agent,${agent.id},usage_pct=${agent.activeUsagePct},avg_level=${agent.avgLevel},workshop_sessions=${agent.workshopSessions}`
    );
  }

  return lines.join('\n');
}
