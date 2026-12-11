-- PERCEPTRON — Migration 007: Admin Custom NPC Definitions (NPC Studio)
-- Stores created and modified NPC definitions assigned to zones and story chapters.
-- Strictly idempotent PostgreSQL 16+ DDL.

CREATE TABLE IF NOT EXISTS npc_definitions (
  npc_id VARCHAR(64) PRIMARY KEY,
  zone_id VARCHAR(64) NOT NULL,
  story_chapter VARCHAR(64) NOT NULL DEFAULT 'prologo',
  definition_json JSONB NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
  updated_by UUID NULL REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_npc_definitions_zone
  ON npc_definitions (zone_id);

CREATE INDEX IF NOT EXISTS idx_npc_definitions_chapter
  ON npc_definitions (story_chapter);
