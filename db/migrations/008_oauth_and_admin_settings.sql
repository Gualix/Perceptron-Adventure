-- PERCEPTRON — Migration 008: Google OAuth Identities & Persistent Admin System Settings
-- Idempotent PostgreSQL 16+ DDL; zero credentials seeded.

CREATE TABLE IF NOT EXISTS auth_oauth_identities (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('google')),
  provider_subject TEXT NOT NULL,
  email_normalized TEXT NOT NULL,
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  display_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT auth_oauth_provider_subject_unique UNIQUE (provider, provider_subject)
);

CREATE INDEX IF NOT EXISTS idx_auth_oauth_identities_user
  ON auth_oauth_identities (user_id);

CREATE INDEX IF NOT EXISTS idx_auth_oauth_identities_email
  ON auth_oauth_identities (provider, email_normalized);

CREATE TABLE IF NOT EXISTS admin_system_settings (
  setting_key TEXT PRIMARY KEY
    CHECK (setting_key ~ '^[a-z0-9_]{3,64}$'),
  value_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
  updated_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
