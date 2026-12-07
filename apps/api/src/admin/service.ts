import crypto from 'node:crypto';
import {
  AdminAccountMutationResponseSchema,
  AdminAccountsResponseSchema,
  AdminAccountSummarySchema,
  AdminAgentUsageRowSchema,
  AdminAuditLogEntrySchema,
  AdminAuditLogsResponseSchema,
  AdminContentOverviewResponseSchema,
  AdminMetricsOverviewResponseSchema,
  AdminTerritoryProgressRowSchema,
  CanonicalAgentSchema,
  type AdminAccountMutationResponse,
  type AdminAccountsQuery,
  type AdminAccountsResponse,
  type AdminAccountSummary,
  type AdminAuditLogsQuery,
  type AdminAuditLogsResponse,
  type AdminContentOverviewResponse,
  type AdminMetricsOverviewResponse,
  type AdminMetricsQuery,
  type AdminStaffRole,
  type CanonicalAgentContract,
  type ContractLocaleCode,
  type PrimaryAgentId,
  type UserRole,
} from '../../../../packages/contracts/src/index';
import type { DatabaseClient } from '../db/client';
import { queryDailyMetrics } from '../telemetry/service';

export class AdminDomainError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export interface WriteAuditLogInput {
  readonly actorUserId: string;
  readonly actorRole: AdminStaffRole;
  readonly action: string;
  readonly targetResource: string;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

export async function writeAdminAuditLog(
  db: DatabaseClient,
  input: WriteAuditLogInput
): Promise<string> {
  const id = crypto.randomUUID();
  await db.query(
    `INSERT INTO admin_audit_logs (
       id,
       actor_user_id,
       actor_role,
       action,
       target_resource,
       metadata
     )
     VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
    [
      id,
      input.actorUserId,
      input.actorRole,
      input.action,
      input.targetResource,
      JSON.stringify(input.metadata ?? {}),
    ]
  );
  return id;
}

function toIsoTimestamp(value: Date | string): string {
  if (value instanceof Date) {
    return value.toISOString();
  }
  return new Date(value).toISOString();
}

function escapeLikePattern(raw: string): string {
  return raw.replace(/[\\%_]/g, '\\$&');
}

function escapeCsvCell(value: string | number | boolean): string {
  const raw = String(value);
  const formulaSafe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(formulaSafe)) {
    return `"${formulaSafe.replace(/"/g, '""')}"`;
  }
  return formulaSafe;
}

interface PlatformTotalsRow extends Record<string, unknown> {
  total_registered_accounts: number;
  active_accounts: number;
  mfa_enabled_staff: number;
}

interface CountRow extends Record<string, unknown> {
  count: number;
}

interface VersionRow extends Record<string, unknown> {
  game_version: string;
}

interface TerritoryRow extends Record<string, unknown> {
  region_id: string;
  save_count: number;
  distinct_accounts: number;
  intro_completed_saves: number;
}

interface CanonicalAgentRow extends Record<string, unknown> {
  id: PrimaryAgentId;
  display_name: string;
  domain_key: string;
  initial_encounter_key: string;
  minigame_key: string;
  slot_order: number;
}

interface AgentActiveSaveRow extends Record<string, unknown> {
  agent_id: PrimaryAgentId;
  active_save_count: number;
}

interface AgentEventRow extends Record<string, unknown> {
  agent_id: PrimaryAgentId;
  recruited_events: number;
  evolved_events: number;
  workshop_events: number;
}

export async function getAdminMetricsOverview(
  db: DatabaseClient,
  actorRole: AdminStaffRole,
  filters: AdminMetricsQuery
): Promise<AdminMetricsOverviewResponse> {
  const dailyTelemetry = await queryDailyMetrics(db, filters);

  const [platformTotalsResult, saveTotalsResult, versionsResult] = await Promise.all([
    db.query<PlatformTotalsRow>(
      `SELECT
         COUNT(*)::int AS total_registered_accounts,
         COUNT(*) FILTER (WHERE is_active)::int AS active_accounts,
         COUNT(*) FILTER (
           WHERE mfa_enabled AND role IN ('analyst', 'support', 'editor', 'admin')
         )::int AS mfa_enabled_staff
       FROM users`
    ),
    db.query<CountRow>('SELECT COUNT(*)::int AS count FROM save_games'),
    db.query<VersionRow>(
      `SELECT DISTINCT game_version
       FROM daily_metrics
       ORDER BY game_version DESC`
    ),
  ]);

  // Save-based territory and active agent projections (parameterized filters)
  const saveConditions: string[] = [];
  const saveParams: unknown[] = [];
  if (filters.from) {
    saveParams.push(filters.from);
    saveConditions.push(`sg.updated_at::date >= $${saveParams.length}::date`);
  }
  if (filters.to) {
    saveParams.push(filters.to);
    saveConditions.push(`sg.updated_at::date <= $${saveParams.length}::date`);
  }
  if (filters.locale) {
    saveParams.push(filters.locale);
    saveConditions.push(`p.locale = $${saveParams.length}`);
  }
  const saveWhere =
    saveConditions.length > 0 ? `WHERE ${saveConditions.join(' AND ')}` : '';

  const [territoryResult, agentsResult, activeSavesResult] = await Promise.all([
    db.query<TerritoryRow>(
      `SELECT
         COALESCE(NULLIF(sg.payload->>'regionId', ''), 'unknown') AS region_id,
         COUNT(*)::int AS save_count,
         COUNT(DISTINCT sg.owner_id)::int AS distinct_accounts,
         COUNT(*) FILTER (
           WHERE (sg.payload->>'introCompleted')::boolean = TRUE
         )::int AS intro_completed_saves
       FROM save_games sg
       JOIN profiles p ON p.user_id = sg.owner_id
       ${saveWhere}
       GROUP BY 1
       ORDER BY save_count DESC, region_id ASC`,
      saveParams
    ),
    db.query<CanonicalAgentRow>(
      `SELECT id, display_name, domain_key, initial_encounter_key, minigame_key, slot_order
       FROM canonical_agents
       ORDER BY slot_order ASC`
    ),
    db.query<AgentActiveSaveRow>(
      `SELECT
         elem.agent_id,
         COUNT(DISTINCT sg.id)::int AS active_save_count
       FROM save_games sg
       JOIN profiles p ON p.user_id = sg.owner_id
       CROSS JOIN LATERAL jsonb_array_elements_text(
         COALESCE(sg.payload->'activeAgentIds', '[]'::jsonb)
       ) AS elem(agent_id)
       ${saveWhere}
       GROUP BY elem.agent_id`,
      saveParams
    ),
  ]);

  const eventConditions: string[] = [
    `event_type IN ('agent_recruited', 'agent_evolved', 'training_completed')`,
    `payload ? 'agentId'`,
  ];
  const eventParams: unknown[] = [];
  if (filters.from) {
    eventParams.push(filters.from);
    eventConditions.push(`received_at::date >= $${eventParams.length}::date`);
  }
  if (filters.to) {
    eventParams.push(filters.to);
    eventConditions.push(`received_at::date <= $${eventParams.length}::date`);
  }
  if (filters.locale) {
    eventParams.push(filters.locale);
    eventConditions.push(`locale = $${eventParams.length}`);
  }
  if (filters.gameVersion) {
    eventParams.push(filters.gameVersion);
    eventConditions.push(`game_version = $${eventParams.length}`);
  }
  if (filters.source) {
    eventParams.push(filters.source);
    eventConditions.push(`source = $${eventParams.length}`);
  }

  const agentEventsResult = await db.query<AgentEventRow>(
    `SELECT
       payload->>'agentId' AS agent_id,
       COUNT(*) FILTER (WHERE event_type = 'agent_recruited')::int AS recruited_events,
       COUNT(*) FILTER (WHERE event_type = 'agent_evolved')::int AS evolved_events,
       COUNT(*) FILTER (WHERE event_type = 'training_completed')::int AS workshop_events
     FROM game_events
     WHERE ${eventConditions.join(' AND ')}
     GROUP BY payload->>'agentId'`,
    eventParams
  );

  const activeSavesByAgent = new Map<string, number>();
  for (const row of activeSavesResult.rows) {
    activeSavesByAgent.set(row.agent_id, Number(row.active_save_count));
  }

  const eventsByAgent = new Map<
    string,
    { recruited: number; evolved: number; workshop: number }
  >();
  for (const row of agentEventsResult.rows) {
    eventsByAgent.set(row.agent_id, {
      recruited: Number(row.recruited_events),
      evolved: Number(row.evolved_events),
      workshop: Number(row.workshop_events),
    });
  }

  const platformRow = platformTotalsResult.rows[0];
  const saveTotalsRow = saveTotalsResult.rows[0];

  const territoryProgress = territoryResult.rows.map((row) =>
    AdminTerritoryProgressRowSchema.parse({
      regionId: row.region_id,
      saveCount: Number(row.save_count),
      distinctAccounts: Number(row.distinct_accounts),
      introCompletedSaves: Number(row.intro_completed_saves),
    })
  );

  const agentUsage = agentsResult.rows.map((agent) => {
    const counts = eventsByAgent.get(agent.id) ?? {
      recruited: 0,
      evolved: 0,
      workshop: 0,
    };
    return AdminAgentUsageRowSchema.parse({
      agentId: agent.id,
      displayName: agent.display_name,
      domainKey: agent.domain_key,
      activeSaveCount: activeSavesByAgent.get(agent.id) ?? 0,
      recruitedEvents: counts.recruited,
      evolvedEvents: counts.evolved,
      workshopEvents: counts.workshop,
    });
  });

  return AdminMetricsOverviewResponseSchema.parse({
    generatedAtUtc: dailyTelemetry.generatedAtUtc,
    actorRole,
    activePlayerDefinition: dailyTelemetry.activePlayerDefinition,
    retentionPolicy: dailyTelemetry.retentionPolicy,
    platformTotals: {
      totalRegisteredAccounts: Number(platformRow?.total_registered_accounts ?? 0),
      activeAccounts: Number(platformRow?.active_accounts ?? 0),
      totalSavedGames: Number(saveTotalsRow?.count ?? 0),
      mfaEnabledStaff: Number(platformRow?.mfa_enabled_staff ?? 0),
    },
    telemetryTotals: dailyTelemetry.totals,
    availableVersions: versionsResult.rows.map((row) => row.game_version),
    dailyMetrics: dailyTelemetry.dailyMetrics,
    eventBreakdown: dailyTelemetry.eventBreakdown,
    territoryProgress,
    agentUsage,
  });
}

export function serializeAdminMetricsExportCsv(
  overview: AdminMetricsOverviewResponse
): string {
  const header = [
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
  ].join(',');

  const lines: string[] = [header];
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
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return `${lines.join('\n')}\n`;
}

interface AuditLogDbRow extends Record<string, unknown> {
  id: string;
  actor_user_id: string | null;
  actor_username: string | null;
  actor_role: AdminStaffRole;
  action: string;
  target_resource: string;
  metadata: Record<string, unknown> | null;
  created_at: Date | string;
}

export async function queryAdminAuditLogs(
  db: DatabaseClient,
  filters: AdminAuditLogsQuery
): Promise<AdminAuditLogsResponse> {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (filters.action) {
    params.push(filters.action);
    conditions.push(`a.action = $${params.length}`);
  }
  if (filters.actorRole) {
    params.push(filters.actorRole);
    conditions.push(`a.actor_role = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const countResult = await db.query<CountRow>(
    `SELECT COUNT(*)::int AS count
     FROM admin_audit_logs a
     ${whereClause}`,
    params
  );

  const listParams = [...params, filters.limit, filters.offset];
  const limitParamIdx = params.length + 1;
  const offsetParamIdx = params.length + 2;

  const rowsResult = await db.query<AuditLogDbRow>(
    `SELECT
       a.id,
       a.actor_user_id,
       u.username_normalized AS actor_username,
       a.actor_role,
       a.action,
       a.target_resource,
       a.metadata,
       a.created_at
     FROM admin_audit_logs a
     LEFT JOIN users u ON u.id = a.actor_user_id
     ${whereClause}
     ORDER BY a.created_at DESC, a.id DESC
     LIMIT $${limitParamIdx} OFFSET $${offsetParamIdx}`,
    listParams
  );

  const entries = rowsResult.rows.map((row) =>
    AdminAuditLogEntrySchema.parse({
      id: row.id,
      actorUserId: row.actor_user_id,
      actorUsername: row.actor_username,
      actorRole: row.actor_role,
      action: row.action,
      targetResource: row.target_resource,
      metadata:
        row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
          ? row.metadata
          : {},
      createdAtUtc: toIsoTimestamp(row.created_at),
    })
  );

  return AdminAuditLogsResponseSchema.parse({
    generatedAtUtc: new Date().toISOString(),
    totalCount: Number(countResult.rows[0]?.count ?? 0),
    limit: filters.limit,
    offset: filters.offset,
    entries,
  });
}

interface AccountSummaryDbRow extends Record<string, unknown> {
  id: string;
  username_normalized: string;
  role: UserRole;
  is_active: boolean;
  mfa_enabled: boolean;
  recovery_email_verified: boolean;
  locale: ContractLocaleCode;
  save_slot_count: number;
  created_at: Date | string;
  updated_at: Date | string;
}

function mapAccountRow(row: AccountSummaryDbRow): AdminAccountSummary {
  return AdminAccountSummarySchema.parse({
    id: row.id,
    username: row.username_normalized,
    role: row.role,
    isActive: Boolean(row.is_active),
    mfaEnabled: Boolean(row.mfa_enabled),
    recoveryEmailVerified: Boolean(row.recovery_email_verified),
    locale: row.locale,
    saveSlotCount: Number(row.save_slot_count),
    createdAtUtc: toIsoTimestamp(row.created_at),
    updatedAtUtc: toIsoTimestamp(row.updated_at),
  });
}

async function selectAccountSummaryById(
  tx: DatabaseClient,
  userId: string
): Promise<AdminAccountSummary | null> {
  const result = await tx.query<AccountSummaryDbRow>(
    `SELECT
       u.id,
       u.username_normalized,
       u.role,
       u.is_active,
       u.mfa_enabled,
       u.recovery_email_verified,
       COALESCE(p.locale, 'es') AS locale,
       (SELECT COUNT(*)::int FROM save_games sg WHERE sg.owner_id = u.id) AS save_slot_count,
       u.created_at,
       u.updated_at
     FROM users u
     LEFT JOIN profiles p ON p.user_id = u.id
     WHERE u.id = $1`,
    [userId]
  );
  const row = result.rows[0];
  return row ? mapAccountRow(row) : null;
}

export async function queryAdminAccounts(
  db: DatabaseClient,
  filters: AdminAccountsQuery
): Promise<AdminAccountsResponse> {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (filters.search && filters.search.length > 0) {
    params.push(`%${escapeLikePattern(filters.search.toLowerCase())}%`);
    conditions.push(`u.username_normalized ILIKE $${params.length} ESCAPE '\\'`);
  }
  if (filters.role) {
    params.push(filters.role);
    conditions.push(`u.role = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const countResult = await db.query<CountRow>(
    `SELECT COUNT(*)::int AS count
     FROM users u
     ${whereClause}`,
    params
  );

  const listParams = [...params, filters.limit, filters.offset];
  const limitParamIdx = params.length + 1;
  const offsetParamIdx = params.length + 2;

  const rowsResult = await db.query<AccountSummaryDbRow>(
    `SELECT
       u.id,
       u.username_normalized,
       u.role,
       u.is_active,
       u.mfa_enabled,
       u.recovery_email_verified,
       COALESCE(p.locale, 'es') AS locale,
       (SELECT COUNT(*)::int FROM save_games sg WHERE sg.owner_id = u.id) AS save_slot_count,
       u.created_at,
       u.updated_at
     FROM users u
     LEFT JOIN profiles p ON p.user_id = u.id
     ${whereClause}
     ORDER BY u.created_at DESC, u.username_normalized ASC
     LIMIT $${limitParamIdx} OFFSET $${offsetParamIdx}`,
    listParams
  );

  return AdminAccountsResponseSchema.parse({
    generatedAtUtc: new Date().toISOString(),
    totalCount: Number(countResult.rows[0]?.count ?? 0),
    limit: filters.limit,
    offset: filters.offset,
    accounts: rowsResult.rows.map(mapAccountRow),
  });
}

interface LockedUserRow extends Record<string, unknown> {
  id: string;
  username_normalized: string;
  role: UserRole;
  is_active: boolean;
}

export async function updateAdminAccountRole(
  db: DatabaseClient,
  input: {
    readonly actorUserId: string;
    readonly actorRole: AdminStaffRole;
    readonly targetUserId: string;
    readonly nextRole: UserRole;
    readonly reason: string;
  }
): Promise<AdminAccountMutationResponse> {
  if (input.actorRole !== 'admin') {
    throw new AdminDomainError(
      403,
      'FORBIDDEN',
      'Only administrators may modify account roles.'
    );
  }
  if (input.actorUserId === input.targetUserId) {
    throw new AdminDomainError(
      400,
      'SELF_ACTION_FORBIDDEN',
      'Administrators cannot modify their own role.'
    );
  }

  return db.transaction(async (tx) => {
    const existingResult = await tx.query<LockedUserRow>(
      `SELECT id, username_normalized, role, is_active
       FROM users
       WHERE id = $1
       FOR UPDATE`,
      [input.targetUserId]
    );
    const existing = existingResult.rows[0];
    if (!existing) {
      throw new AdminDomainError(404, 'NOT_FOUND', 'Target account was not found.');
    }

    let sessionsRevoked = 0;
    if (existing.role !== input.nextRole) {
      await tx.query(
        `UPDATE users
         SET role = $2, updated_at = NOW()
         WHERE id = $1`,
        [input.targetUserId, input.nextRole]
      );
      const revoked = await tx.query<{ id: string }>(
        `UPDATE auth_sessions
         SET revoked_at = NOW()
         WHERE user_id = $1 AND revoked_at IS NULL
         RETURNING id`,
        [input.targetUserId]
      );
      sessionsRevoked = revoked.rows.length;
    }

    await writeAdminAuditLog(tx, {
      actorUserId: input.actorUserId,
      actorRole: input.actorRole,
      action: 'account_role_updated',
      targetResource: `users:${input.targetUserId}`,
      metadata: {
        previousRole: existing.role,
        nextRole: input.nextRole,
        sessionsRevoked,
        reason: input.reason,
      },
    });

    const updated = await selectAccountSummaryById(tx, input.targetUserId);
    if (!updated) {
      throw new AdminDomainError(404, 'NOT_FOUND', 'Target account was not found.');
    }

    return AdminAccountMutationResponseSchema.parse({
      ok: true,
      account: updated,
      sessionsRevoked,
    });
  });
}

export async function updateAdminAccountStatus(
  db: DatabaseClient,
  input: {
    readonly actorUserId: string;
    readonly actorRole: AdminStaffRole;
    readonly targetUserId: string;
    readonly isActive: boolean;
    readonly reason: string;
  }
): Promise<AdminAccountMutationResponse> {
  if (input.actorRole !== 'admin' && input.actorRole !== 'support') {
    throw new AdminDomainError(
      403,
      'FORBIDDEN',
      'Support or administrator role is required to change account status.'
    );
  }
  if (input.actorUserId === input.targetUserId) {
    throw new AdminDomainError(
      400,
      'SELF_ACTION_FORBIDDEN',
      'Staff members cannot deactivate or change their own account status.'
    );
  }

  return db.transaction(async (tx) => {
    const existingResult = await tx.query<LockedUserRow>(
      `SELECT id, username_normalized, role, is_active
       FROM users
       WHERE id = $1
       FOR UPDATE`,
      [input.targetUserId]
    );
    const existing = existingResult.rows[0];
    if (!existing) {
      throw new AdminDomainError(404, 'NOT_FOUND', 'Target account was not found.');
    }

    // Least privilege: support may only suspend/reactivate player accounts
    if (input.actorRole === 'support' && existing.role !== 'player') {
      throw new AdminDomainError(
        403,
        'FORBIDDEN',
        'Support accounts may only change status for player accounts.'
      );
    }

    let sessionsRevoked = 0;
    if (Boolean(existing.is_active) !== input.isActive) {
      await tx.query(
        `UPDATE users
         SET is_active = $2, updated_at = NOW()
         WHERE id = $1`,
        [input.targetUserId, input.isActive]
      );
      if (!input.isActive) {
        const revoked = await tx.query<{ id: string }>(
          `UPDATE auth_sessions
           SET revoked_at = NOW()
           WHERE user_id = $1 AND revoked_at IS NULL
           RETURNING id`,
          [input.targetUserId]
        );
        sessionsRevoked = revoked.rows.length;
      }
    }

    await writeAdminAuditLog(tx, {
      actorUserId: input.actorUserId,
      actorRole: input.actorRole,
      action: 'account_status_updated',
      targetResource: `users:${input.targetUserId}`,
      metadata: {
        previousIsActive: Boolean(existing.is_active),
        nextIsActive: input.isActive,
        targetRole: existing.role,
        sessionsRevoked,
        reason: input.reason,
      },
    });

    const updated = await selectAccountSummaryById(tx, input.targetUserId);
    if (!updated) {
      throw new AdminDomainError(404, 'NOT_FOUND', 'Target account was not found.');
    }

    return AdminAccountMutationResponseSchema.parse({
      ok: true,
      account: updated,
      sessionsRevoked,
    });
  });
}

interface ContentVersionDbRow extends Record<string, unknown> {
  content_version: string;
  save_count: number;
}

interface LocaleDistributionDbRow extends Record<string, unknown> {
  locale: ContractLocaleCode;
  profile_count: number;
}

export async function getAdminContentOverview(
  db: DatabaseClient
): Promise<AdminContentOverviewResponse> {
  const [agentsResult, versionsResult, localesResult] = await Promise.all([
    db.query<CanonicalAgentRow>(
      `SELECT id, display_name, domain_key, initial_encounter_key, minigame_key, slot_order
       FROM canonical_agents
       ORDER BY slot_order ASC`
    ),
    db.query<ContentVersionDbRow>(
      `SELECT content_version, COUNT(*)::int AS save_count
       FROM save_games
       GROUP BY content_version
       ORDER BY save_count DESC, content_version DESC`
    ),
    db.query<LocaleDistributionDbRow>(
      `SELECT locale, COUNT(*)::int AS profile_count
       FROM profiles
       GROUP BY locale
       ORDER BY profile_count DESC, locale ASC`
    ),
  ]);

  const canonicalAgents: CanonicalAgentContract[] = agentsResult.rows.map((row) =>
    CanonicalAgentSchema.parse({
      id: row.id,
      displayName: row.display_name,
      domainKey: row.domain_key,
      initialEncounterKey: row.initial_encounter_key,
      minigameKey: row.minigame_key,
      slotOrder: Number(row.slot_order),
    })
  );

  return AdminContentOverviewResponseSchema.parse({
    generatedAtUtc: new Date().toISOString(),
    canonicalAgents,
    supportedLocales: ['es', 'en', 'pt-BR', 'ja', 'hi'],
    contentVersions: versionsResult.rows.map((row) => ({
      contentVersion: row.content_version,
      saveCount: Number(row.save_count),
    })),
    localeDistribution: localesResult.rows.map((row) => ({
      locale: row.locale,
      profileCount: Number(row.profile_count),
    })),
  });
}
