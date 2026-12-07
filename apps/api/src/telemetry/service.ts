import crypto from 'node:crypto';
import {
  DailyEventBreakdownSchema,
  DailyMetricRowSchema,
  EventBatchResponseSchema,
  TelemetryDailyResponseSchema,
  type ClientGameEventInput,
  type ContractLocaleCode,
  type DailyEventBreakdown,
  type DailyMetricRow,
  type EventBatchResponse,
  type GameEventType,
  type TelemetryDailyQuery,
  type TelemetryDailyResponse,
  type TelemetryPayloadValue,
} from '../../../../packages/contracts/src/index';
import type { DatabaseClient } from '../db/client';
import { validateTelemetryPayload } from './privacy';

export const TELEMETRY_RETENTION_POLICY = {
  rawEventsDays: 90,
  dailyAggregatesMonths: 24,
} as const;

interface PseudoSubjectRow extends Record<string, unknown> {
  pseudo_player_id: string;
}

interface DailyMetricDbRow extends Record<string, unknown> {
  metric_date: Date | string;
  locale: ContractLocaleCode;
  game_version: string;
  registered_players: number;
  active_players: number;
  saved_games: number;
  client_errors: number;
  server_verified_events: number;
  client_reported_events: number;
  completed_sessions: number;
  total_active_seconds: number;
  updated_at: Date | string;
}

interface DailyEventBreakdownDbRow extends Record<string, unknown> {
  metric_date: Date | string;
  locale: ContractLocaleCode;
  game_version: string;
  event_type: GameEventType;
  source: 'server-verified' | 'client-reported';
  event_count: number;
}

function toUtcDateString(value: Date | string): string {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  const str = String(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10);
  }
  return new Date(str).toISOString().slice(0, 10);
}

function toIsoTimestamp(value: Date | string): string {
  if (value instanceof Date) {
    return value.toISOString();
  }
  return new Date(value).toISOString();
}

/**
 * Generates a deterministic RFC-4122-shaped UUID from a server idempotency key
 * (using standard SHA-256 via Node crypto) so retried server events deduplicate cleanly.
 */
export function deterministicServerEventUuid(idempotencySeed: string): string {
  const hash = crypto.createHash('sha256').update(idempotencySeed, 'utf8').digest();
  const bytes = Uint8Array.from(hash.subarray(0, 16));
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x50;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Buffer.from(bytes).toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

export async function ensurePseudoPlayerId(
  tx: DatabaseClient,
  userId: string
): Promise<string> {
  const existing = await tx.query<PseudoSubjectRow>(
    'SELECT pseudo_player_id FROM telemetry_subjects WHERE user_id = $1',
    [userId]
  );
  if (existing.rows[0]?.pseudo_player_id) {
    return existing.rows[0].pseudo_player_id;
  }

  const candidateId = `ps_${crypto.randomUUID()}`;
  await tx.query(
    `INSERT INTO telemetry_subjects (user_id, pseudo_player_id)
     VALUES ($1, $2)
     ON CONFLICT (user_id) DO NOTHING`,
    [userId, candidateId]
  );

  const resolved = await tx.query<PseudoSubjectRow>(
    'SELECT pseudo_player_id FROM telemetry_subjects WHERE user_id = $1',
    [userId]
  );
  return resolved.rows[0]?.pseudo_player_id ?? candidateId;
}

export interface ServerVerifiedEventInput {
  readonly uuid?: string;
  readonly userId: string;
  readonly eventType: 'session_started' | 'session_ended' | 'save_synced';
  readonly locale: ContractLocaleCode;
  readonly gameVersion: string;
  readonly sessionId?: string;
  readonly isNewRegistration?: boolean;
  readonly payload?: Readonly<Record<string, TelemetryPayloadValue>>;
}

export async function recordServerVerifiedEvent(
  db: DatabaseClient,
  input: ServerVerifiedEventInput
): Promise<{ readonly inserted: boolean; readonly pseudoPlayerId: string }> {
  const eventUuid = input.uuid ?? crypto.randomUUID();
  const safePayload = input.payload ?? {};
  const payloadCheck = validateTelemetryPayload(safePayload);
  if (!payloadCheck.ok) {
    throw new Error(`Server telemetry payload rejected: ${payloadCheck.reason}`);
  }

  const metricDate = toUtcDateString(new Date());

  return db.transaction(async (tx) => {
    const pseudoPlayerId = await ensurePseudoPlayerId(tx, input.userId);
    let sessionRef: string | null = null;

    if (input.sessionId) {
      if (input.eventType === 'session_started') {
        await tx.query(
          `INSERT INTO game_sessions (id, pseudo_player_id, locale, game_version)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (id) DO NOTHING`,
          [input.sessionId, pseudoPlayerId, input.locale, input.gameVersion]
        );
        sessionRef = input.sessionId;
      } else {
        const ownedSession = await tx.query<{ id: string }>(
          'SELECT id FROM game_sessions WHERE id = $1 AND pseudo_player_id = $2',
          [input.sessionId, pseudoPlayerId]
        );
        if (ownedSession.rows.length > 0) {
          sessionRef = input.sessionId;
          if (input.eventType === 'session_ended') {
            await tx.query(
              `UPDATE game_sessions
               SET ended_at = COALESCE(ended_at, NOW()),
                   last_seen_at = NOW()
               WHERE id = $1 AND pseudo_player_id = $2`,
              [sessionRef, pseudoPlayerId]
            );
          }
        }
      }
    }

    const inserted = await tx.query<{ uuid: string }>(
      `INSERT INTO game_events (
         uuid,
         event_type,
         source,
         pseudo_player_id,
         schema_version,
         game_version,
         locale,
         session_id,
         payload
       )
       VALUES ($1, $2, 'server-verified', $3, 1, $4, $5, $6, $7::jsonb)
       ON CONFLICT (uuid) DO NOTHING
       RETURNING uuid`,
      [
        eventUuid,
        input.eventType,
        pseudoPlayerId,
        input.gameVersion,
        input.locale,
        sessionRef,
        JSON.stringify(safePayload),
      ]
    );

    if (inserted.rows.length === 0) {
      return { inserted: false, pseudoPlayerId };
    }

    const newSubjectForDay = await tx.query<{ pseudo_player_id: string }>(
      `INSERT INTO daily_metric_subjects (
         metric_date,
         locale,
         game_version,
         pseudo_player_id,
         source
       )
       VALUES ($1::date, $2, $3, $4, 'server-verified')
       ON CONFLICT (metric_date, locale, game_version, pseudo_player_id, source)
       DO NOTHING
       RETURNING pseudo_player_id`,
      [metricDate, input.locale, input.gameVersion, pseudoPlayerId]
    );

    const registeredInc = input.isNewRegistration ? 1 : 0;
    const activeInc = newSubjectForDay.rows.length > 0 ? 1 : 0;
    const savedGamesInc = input.eventType === 'save_synced' ? 1 : 0;
    const completedSessionsInc = input.eventType === 'session_ended' ? 1 : 0;

    await tx.query(
      `INSERT INTO daily_metrics (
         metric_date,
         locale,
         game_version,
         registered_players,
         active_players,
         saved_games,
         client_errors,
         server_verified_events,
         client_reported_events,
         completed_sessions,
         total_active_seconds,
         updated_at
       )
       VALUES ($1::date, $2, $3, $4, $5, $6, 0, 1, 0, $7, 0, NOW())
       ON CONFLICT (metric_date, locale, game_version)
       DO UPDATE SET
         registered_players = daily_metrics.registered_players + EXCLUDED.registered_players,
         active_players = daily_metrics.active_players + EXCLUDED.active_players,
         saved_games = daily_metrics.saved_games + EXCLUDED.saved_games,
         server_verified_events = daily_metrics.server_verified_events + 1,
         completed_sessions = daily_metrics.completed_sessions + EXCLUDED.completed_sessions,
         updated_at = NOW()`,
      [
        metricDate,
        input.locale,
        input.gameVersion,
        registeredInc,
        activeInc,
        savedGamesInc,
        completedSessionsInc,
      ]
    );

    await tx.query(
      `INSERT INTO daily_event_metrics (
         metric_date,
         locale,
         game_version,
         event_type,
         source,
         event_count,
         updated_at
       )
       VALUES ($1::date, $2, $3, $4, 'server-verified', 1, NOW())
       ON CONFLICT (metric_date, locale, game_version, event_type, source)
       DO UPDATE SET
         event_count = daily_event_metrics.event_count + 1,
         updated_at = NOW()`,
      [metricDate, input.locale, input.gameVersion, input.eventType]
    );

    return { inserted: true, pseudoPlayerId };
  });
}

export async function ingestClientEventBatch(
  db: DatabaseClient,
  userId: string,
  events: readonly ClientGameEventInput[]
): Promise<EventBatchResponse> {
  const metricDate = toUtcDateString(new Date());

  return db.transaction(async (tx) => {
    const pseudoPlayerId = await ensurePseudoPlayerId(tx, userId);

    let accepted = 0;
    let deduplicated = 0;
    let rejected = 0;

    for (const event of events) {
      const payloadCheck = validateTelemetryPayload(event.payload);
      if (!payloadCheck.ok) {
        rejected += 1;
        continue;
      }

      let verifiedSessionId: string | null = null;
      if (event.sessionId) {
        const ownedSession = await tx.query<{ id: string }>(
          'SELECT id FROM game_sessions WHERE id = $1 AND pseudo_player_id = $2',
          [event.sessionId, pseudoPlayerId]
        );
        if (ownedSession.rows.length > 0) {
          verifiedSessionId = event.sessionId;
        }
      }

      // Server unconditionally enforces source = 'client-reported' for client batches
      const inserted = await tx.query<{ uuid: string }>(
        `INSERT INTO game_events (
           uuid,
           event_type,
           source,
           pseudo_player_id,
           schema_version,
           game_version,
           locale,
           session_id,
           payload
         )
         VALUES ($1, $2, 'client-reported', $3, $4, $5, $6, $7, $8::jsonb)
         ON CONFLICT (uuid) DO NOTHING
         RETURNING uuid`,
        [
          event.uuid,
          event.eventType,
          pseudoPlayerId,
          event.schemaVersion,
          event.gameVersion,
          event.locale,
          verifiedSessionId,
          JSON.stringify(event.payload),
        ]
      );

      if (inserted.rows.length === 0) {
        deduplicated += 1;
        continue;
      }

      accepted += 1;

      await tx.query(
        `INSERT INTO daily_metric_subjects (
           metric_date,
           locale,
           game_version,
           pseudo_player_id,
           source
         )
         VALUES ($1::date, $2, $3, $4, 'client-reported')
         ON CONFLICT (metric_date, locale, game_version, pseudo_player_id, source)
         DO NOTHING`,
        [metricDate, event.locale, event.gameVersion, pseudoPlayerId]
      );

      const clientErrorInc = event.eventType === 'client_error' ? 1 : 0;
      const completedSessionInc = event.eventType === 'session_ended' ? 1 : 0;
      const activeSecondsInc =
        event.eventType === 'session_ended' && typeof event.activeSeconds === 'number'
          ? event.activeSeconds
          : 0;

      if (event.eventType === 'session_ended' && verifiedSessionId) {
        await tx.query(
          `UPDATE game_sessions
           SET ended_at = COALESCE(ended_at, NOW()),
               last_seen_at = NOW(),
               active_seconds = GREATEST(active_seconds, $1)
           WHERE id = $2 AND pseudo_player_id = $3`,
          [activeSecondsInc, verifiedSessionId, pseudoPlayerId]
        );
      }

      // Client batches NEVER increment active_players, registered_players, or saved_games
      await tx.query(
        `INSERT INTO daily_metrics (
           metric_date,
           locale,
           game_version,
           registered_players,
           active_players,
           saved_games,
           client_errors,
           server_verified_events,
           client_reported_events,
           completed_sessions,
           total_active_seconds,
           updated_at
         )
         VALUES ($1::date, $2, $3, 0, 0, 0, $4, 0, 1, $5, $6, NOW())
         ON CONFLICT (metric_date, locale, game_version)
         DO UPDATE SET
           client_errors = daily_metrics.client_errors + EXCLUDED.client_errors,
           client_reported_events = daily_metrics.client_reported_events + 1,
           completed_sessions = daily_metrics.completed_sessions + EXCLUDED.completed_sessions,
           total_active_seconds = daily_metrics.total_active_seconds + EXCLUDED.total_active_seconds,
           updated_at = NOW()`,
        [
          metricDate,
          event.locale,
          event.gameVersion,
          clientErrorInc,
          completedSessionInc,
          activeSecondsInc,
        ]
      );

      await tx.query(
        `INSERT INTO daily_event_metrics (
           metric_date,
           locale,
           game_version,
           event_type,
           source,
           event_count,
           updated_at
         )
         VALUES ($1::date, $2, $3, $4, 'client-reported', 1, NOW())
         ON CONFLICT (metric_date, locale, game_version, event_type, source)
         DO UPDATE SET
           event_count = daily_event_metrics.event_count + 1,
           updated_at = NOW()`,
        [metricDate, event.locale, event.gameVersion, event.eventType]
      );
    }

    return EventBatchResponseSchema.parse({
      accepted,
      deduplicated,
      rejected,
      serverTimestampUtc: new Date().toISOString(),
    });
  });
}

export async function queryDailyMetrics(
  db: DatabaseClient,
  filters: TelemetryDailyQuery
): Promise<TelemetryDailyResponse> {
  const metricConditions: string[] = [];
  const metricParams: unknown[] = [];

  if (filters.from) {
    metricParams.push(filters.from);
    metricConditions.push(`metric_date >= $${metricParams.length}::date`);
  }
  if (filters.to) {
    metricParams.push(filters.to);
    metricConditions.push(`metric_date <= $${metricParams.length}::date`);
  }
  if (filters.locale) {
    metricParams.push(filters.locale);
    metricConditions.push(`locale = $${metricParams.length}`);
  }
  if (filters.gameVersion) {
    metricParams.push(filters.gameVersion);
    metricConditions.push(`game_version = $${metricParams.length}`);
  }

  const metricWhere =
    metricConditions.length > 0 ? `WHERE ${metricConditions.join(' AND ')}` : '';

  const dailyRowsResult = await db.query<DailyMetricDbRow>(
    `SELECT
       metric_date,
       locale,
       game_version,
       registered_players,
       active_players,
       saved_games,
       client_errors,
       server_verified_events,
       client_reported_events,
       completed_sessions,
       total_active_seconds,
       updated_at
     FROM daily_metrics
     ${metricWhere}
     ORDER BY metric_date DESC, locale ASC, game_version ASC`,
    metricParams
  );

  const eventConditions = [...metricConditions];
  const eventParams = [...metricParams];
  if (filters.source) {
    eventParams.push(filters.source);
    eventConditions.push(`source = $${eventParams.length}`);
  }
  const eventWhere =
    eventConditions.length > 0 ? `WHERE ${eventConditions.join(' AND ')}` : '';

  const breakdownResult = await db.query<DailyEventBreakdownDbRow>(
    `SELECT
       metric_date,
       locale,
       game_version,
       event_type,
       source,
       event_count
     FROM daily_event_metrics
     ${eventWhere}
     ORDER BY metric_date DESC, source ASC, event_type ASC`,
    eventParams
  );

  const dailyMetrics: DailyMetricRow[] = dailyRowsResult.rows.map((row) =>
    DailyMetricRowSchema.parse({
      metricDate: toUtcDateString(row.metric_date),
      locale: row.locale,
      gameVersion: row.game_version,
      registeredPlayers: Number(row.registered_players),
      activePlayers: Number(row.active_players),
      savedGames: Number(row.saved_games),
      clientErrors: Number(row.client_errors),
      serverVerifiedEvents: Number(row.server_verified_events),
      clientReportedEvents: Number(row.client_reported_events),
      completedSessions: Number(row.completed_sessions),
      totalActiveSeconds: Number(row.total_active_seconds),
      updatedAt: toIsoTimestamp(row.updated_at),
    })
  );

  const eventBreakdown: DailyEventBreakdown[] = breakdownResult.rows.map((row) =>
    DailyEventBreakdownSchema.parse({
      metricDate: toUtcDateString(row.metric_date),
      locale: row.locale,
      gameVersion: row.game_version,
      eventType: row.event_type,
      source: row.source,
      eventCount: Number(row.event_count),
    })
  );

  const totals = dailyMetrics.reduce(
    (acc, row) => ({
      registeredPlayers: acc.registeredPlayers + row.registeredPlayers,
      activePlayers: acc.activePlayers + row.activePlayers,
      savedGames: acc.savedGames + row.savedGames,
      clientErrors: acc.clientErrors + row.clientErrors,
      serverVerifiedEvents:
        filters.source === 'client-reported'
          ? 0
          : acc.serverVerifiedEvents + row.serverVerifiedEvents,
      clientReportedEvents:
        filters.source === 'server-verified'
          ? 0
          : acc.clientReportedEvents + row.clientReportedEvents,
      completedSessions: acc.completedSessions + row.completedSessions,
      totalActiveSeconds: acc.totalActiveSeconds + row.totalActiveSeconds,
    }),
    {
      registeredPlayers: 0,
      activePlayers: 0,
      savedGames: 0,
      clientErrors: 0,
      serverVerifiedEvents: 0,
      clientReportedEvents: 0,
      completedSessions: 0,
      totalActiveSeconds: 0,
    }
  );

  return TelemetryDailyResponseSchema.parse({
    generatedAtUtc: new Date().toISOString(),
    activePlayerDefinition: 'distinct_pseudo_players_with_server_verified_activity',
    retentionPolicy: TELEMETRY_RETENTION_POLICY,
    totals,
    dailyMetrics,
    eventBreakdown,
  });
}
