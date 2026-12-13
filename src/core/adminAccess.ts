/**
 * Pure domain rules for E13 Real Admin Panel RBAC & reporting
 * (PLAN_MAESTRO_PERCEPTRON.md §4, §8, §10).
 * Framework-agnostic: zero React, DOM, network, or 3D engine imports.
 */

import type {
  AdminMetricsOverviewResponse,
  AdminStaffRole,
  UserRole,
} from '../../packages/contracts/src/index';

export type AdminCapability =
  | 'view_metrics'
  | 'export_metrics'
  | 'view_accounts'
  | 'manage_account_status'
  | 'manage_account_roles'
  | 'view_audit_logs'
  | 'view_content_overview'
  | 'manage_world_generator'
  | 'manage_npcs'
  | 'manage_system_settings';

export type AdminSectionId =
  | 'metrics'
  | 'accounts'
  | 'content'
  | 'world_generator'
  | 'npc_studio'
  | 'settings'
  | 'audit';

export const ADMIN_STAFF_ROLES: readonly AdminStaffRole[] = [
  'analyst',
  'support',
  'editor',
  'admin',
] as const;

const ROLE_CAPABILITIES: Readonly<Record<UserRole, readonly AdminCapability[]>> = {
  player: [],
  analyst: ['view_metrics', 'export_metrics'],
  support: ['view_metrics', 'view_accounts', 'manage_account_status', 'view_audit_logs'],
  editor: [
    'view_metrics',
    'view_content_overview',
    'manage_world_generator',
    'manage_npcs',
    'manage_system_settings',
  ],
  admin: [
    'view_metrics',
    'export_metrics',
    'view_accounts',
    'manage_account_status',
    'manage_account_roles',
    'view_audit_logs',
    'view_content_overview',
    'manage_world_generator',
    'manage_npcs',
    'manage_system_settings',
  ],
};

export function isAdminStaffRole(role: UserRole): role is AdminStaffRole {
  return (
    role === 'analyst' || role === 'support' || role === 'editor' || role === 'admin'
  );
}

export function hasAdminCapability(role: UserRole, capability: AdminCapability): boolean {
  return ROLE_CAPABILITIES[role].includes(capability);
}

export function getAllowedAdminSections(role: UserRole): readonly AdminSectionId[] {
  const sections: AdminSectionId[] = [];
  if (hasAdminCapability(role, 'view_metrics')) {
    sections.push('metrics');
  }
  if (hasAdminCapability(role, 'view_accounts')) {
    sections.push('accounts');
  }
  if (hasAdminCapability(role, 'view_content_overview')) {
    sections.push('content');
  }
  if (hasAdminCapability(role, 'manage_world_generator')) {
    sections.push('world_generator');
  }
  if (hasAdminCapability(role, 'manage_npcs')) {
    sections.push('npc_studio');
  }
  if (hasAdminCapability(role, 'manage_system_settings')) {
    sections.push('settings');
  }
  if (hasAdminCapability(role, 'view_audit_logs')) {
    sections.push('audit');
  }
  return sections;
}

export function computeUtcDateWindow(
  range: '7d' | '30d' | '90d' | 'all',
  now: Date = new Date()
): { readonly from?: string; readonly to?: string } {
  if (range === 'all') {
    return {};
  }
  const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
  const endUtc = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  const startUtc = new Date(endUtc.getTime() - (days - 1) * 24 * 60 * 60 * 1000);
  return {
    from: startUtc.toISOString().slice(0, 10),
    to: endUtc.toISOString().slice(0, 10),
  };
}

/**
 * Escapes CSV cell values and neutralizes spreadsheet formula injection
 * (leading =, +, -, @, tab, or carriage return).
 */
export function escapeSafeCsvCell(value: string | number | boolean): string {
  const raw = String(value);
  const formulaSafe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(formulaSafe)) {
    return `"${formulaSafe.replace(/"/g, '""')}"`;
  }
  return formulaSafe;
}

export function serializeRealAdminMetricsCsv(
  overview: AdminMetricsOverviewResponse
): string {
  const lines: string[] = [
    [
      'metric_date',
      'locale',
      'game_version',
      'registered_players',
      'active_players',
      'saved_games',
      'client_errors',
      'server_verified_events',
      'client_reported_events',
      'completed_sessions',
      'total_active_seconds',
      'updated_at_utc',
    ].join(','),
  ];

  for (const row of overview.dailyMetrics) {
    lines.push(
      [
        row.metricDate,
        row.locale,
        row.gameVersion,
        row.registeredPlayers,
        row.activePlayers,
        row.savedGames,
        row.clientErrors,
        row.serverVerifiedEvents,
        row.clientReportedEvents,
        row.completedSessions,
        row.totalActiveSeconds,
        row.updatedAt,
      ]
        .map(escapeSafeCsvCell)
        .join(',')
    );
  }

  return `${lines.join('\n')}\n`;
}
