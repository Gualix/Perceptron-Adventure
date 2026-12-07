-- PERCEPTRON — Migration 004: Initial Telemetry, Pseudonymous Subjects & Daily Aggregates (Stage E12)
-- Conforms to PLAN_MAESTRO_PERCEPTRON.md §8 & §10 (Telemetry, Privacy by Design, Deduplication, Daily Metrics)
-- Idempotent PostgreSQL 16+ DDL; zero PII stored in game_events or daily_metrics.

CREATE TABLE IF NOT EXISTS telemetry_subjects (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  pseudo_player_id TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE player_settings
  ADD COLUMN IF NOT EXISTS telemetry_consent BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE game_sessions
  ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_game_sessions_pseudo_started
  ON game_sessions (pseudo_player_id, started_at DESC);

ALTER TABLE game_events
  ADD COLUMN IF NOT EXISTS session_id UUID REFERENCES game_sessions(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_game_events_source_received
  ON game_events (source, received_at DESC);

CREATE INDEX IF NOT EXISTS idx_game_events_pseudo_received
  ON game_events (pseudo_player_id, received_at DESC);

ALTER TABLE daily_metrics
  ADD COLUMN IF NOT EXISTS server_verified_events INTEGER NOT NULL DEFAULT 0 CHECK (server_verified_events >= 0);

ALTER TABLE daily_metrics
  ADD COLUMN IF NOT EXISTS client_reported_events INTEGER NOT NULL DEFAULT 0 CHECK (client_reported_events >= 0);

ALTER TABLE daily_metrics
  ADD COLUMN IF NOT EXISTS completed_sessions INTEGER NOT NULL DEFAULT 0 CHECK (completed_sessions >= 0);

ALTER TABLE daily_metrics
  ADD COLUMN IF NOT EXISTS total_active_seconds INTEGER NOT NULL DEFAULT 0 CHECK (total_active_seconds >= 0);

CREATE TABLE IF NOT EXISTS daily_metric_subjects (
  metric_date DATE NOT NULL,
  locale TEXT NOT NULL CHECK (locale IN ('es', 'en', 'pt-BR', 'ja', 'hi')),
  game_version TEXT NOT NULL,
  pseudo_player_id TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('server-verified', 'client-reported')),
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (metric_date, locale, game_version, pseudo_player_id, source)
);

CREATE TABLE IF NOT EXISTS daily_event_metrics (
  metric_date DATE NOT NULL,
  locale TEXT NOT NULL CHECK (locale IN ('es', 'en', 'pt-BR', 'ja', 'hi')),
  game_version TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (
    event_type IN (
      'session_started',
      'session_ended',
      'intro_completed',
      'character_created',
      'save_synced',
      'quest_completed',
      'region_entered',
      'agent_recruited',
      'agent_evolved',
      'encounter_completed',
      'minigame_completed',
      'training_completed',
      'client_error'
    )
  ),
  source TEXT NOT NULL CHECK (source IN ('server-verified', 'client-reported')),
  event_count INTEGER NOT NULL DEFAULT 0 CHECK (event_count >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (metric_date, locale, game_version, event_type, source)
);

CREATE INDEX IF NOT EXISTS idx_daily_event_metrics_date_source
  ON daily_event_metrics (metric_date DESC, source, event_type);
