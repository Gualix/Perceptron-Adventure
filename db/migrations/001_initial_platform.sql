-- PERCEPTRON — Migration 001: Initial Platform Schema (Stage E09)
-- Conforms to PLAN_MAESTRO_PERCEPTRON.md §8 (Identity, Saves, Events, Admin Audit)
-- Idempotent PostgreSQL 16+ DDL; zero real credentials seeded.

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  checksum TEXT NOT NULL,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY,
  username_normalized TEXT NOT NULL UNIQUE,
  recovery_email_normalized TEXT UNIQUE,
  recovery_email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  role TEXT NOT NULL DEFAULT 'player'
    CHECK (role IN ('player', 'analyst', 'support', 'editor', 'admin')),
  mfa_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  protagonist_name TEXT NOT NULL CHECK (char_length(protagonist_name) BETWEEN 2 AND 60),
  appearance_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  intro_completed BOOLEAN NOT NULL DEFAULT FALSE,
  locale TEXT NOT NULL DEFAULT 'es'
    CHECK (locale IN ('es', 'en', 'pt-BR', 'ja', 'hi')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS player_settings (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  reduced_motion BOOLEAN NOT NULL DEFAULT FALSE,
  high_contrast BOOLEAN NOT NULL DEFAULT FALSE,
  text_scale TEXT NOT NULL DEFAULT 'normal' CHECK (text_scale IN ('normal', 'large')),
  diorama_palette TEXT NOT NULL DEFAULT 'adventure'
    CHECK (diorama_palette IN ('adventure', 'dusk', 'frost')),
  master_volume SMALLINT NOT NULL DEFAULT 80 CHECK (master_volume BETWEEN 0 AND 100),
  music_volume SMALLINT NOT NULL DEFAULT 70 CHECK (music_volume BETWEEN 0 AND 100),
  sfx_volume SMALLINT NOT NULL DEFAULT 80 CHECK (sfx_volume BETWEEN 0 AND 100),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS save_games (
  id UUID PRIMARY KEY,
  owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slot_number SMALLINT NOT NULL CHECK (slot_number BETWEEN 1 AND 3),
  schema_version INTEGER NOT NULL DEFAULT 1 CHECK (schema_version >= 1),
  content_version TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 0 CHECK (revision >= 0),
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT save_games_owner_slot_unique UNIQUE (owner_id, slot_number)
);

CREATE INDEX IF NOT EXISTS idx_save_games_owner_updated
  ON save_games (owner_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS save_revisions (
  id UUID PRIMARY KEY,
  save_game_id UUID NOT NULL REFERENCES save_games(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  revision INTEGER NOT NULL CHECK (revision >= 0),
  schema_version INTEGER NOT NULL CHECK (schema_version >= 1),
  content_version TEXT NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT save_revisions_save_rev_unique UNIQUE (save_game_id, revision)
);

CREATE TABLE IF NOT EXISTS game_sessions (
  id UUID PRIMARY KEY,
  pseudo_player_id TEXT NOT NULL,
  locale TEXT NOT NULL CHECK (locale IN ('es', 'en', 'pt-BR', 'ja', 'hi')),
  game_version TEXT NOT NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  active_seconds INTEGER NOT NULL DEFAULT 0 CHECK (active_seconds >= 0)
);

CREATE TABLE IF NOT EXISTS game_events (
  uuid UUID PRIMARY KEY,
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
  pseudo_player_id TEXT NOT NULL,
  schema_version INTEGER NOT NULL CHECK (schema_version >= 1),
  game_version TEXT NOT NULL,
  locale TEXT NOT NULL CHECK (locale IN ('es', 'en', 'pt-BR', 'ja', 'hi')),
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_game_events_received_type
  ON game_events (received_at DESC, event_type);

CREATE TABLE IF NOT EXISTS daily_metrics (
  metric_date DATE NOT NULL,
  locale TEXT NOT NULL CHECK (locale IN ('es', 'en', 'pt-BR', 'ja', 'hi')),
  game_version TEXT NOT NULL,
  registered_players INTEGER NOT NULL DEFAULT 0 CHECK (registered_players >= 0),
  active_players INTEGER NOT NULL DEFAULT 0 CHECK (active_players >= 0),
  saved_games INTEGER NOT NULL DEFAULT 0 CHECK (saved_games >= 0),
  client_errors INTEGER NOT NULL DEFAULT 0 CHECK (client_errors >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (metric_date, locale, game_version)
);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id UUID PRIMARY KEY,
  actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_role TEXT NOT NULL CHECK (actor_role IN ('analyst', 'support', 'editor', 'admin')),
  action TEXT NOT NULL,
  target_resource TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS canonical_agents (
  id TEXT PRIMARY KEY CHECK (
    id IN ('nimbo', 'pixel', 'vector', 'crono', 'lumo', 'nodo', 'prisma')
  ),
  display_name TEXT NOT NULL,
  domain_key TEXT NOT NULL,
  initial_encounter_key TEXT NOT NULL,
  minigame_key TEXT NOT NULL,
  slot_order SMALLINT NOT NULL UNIQUE CHECK (slot_order BETWEEN 1 AND 7)
);
