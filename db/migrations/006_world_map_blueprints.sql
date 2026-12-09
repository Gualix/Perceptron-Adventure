-- PERCEPTRON — Migration 006: Admin Procedural World Map Blueprints (Stage E28)
-- Stores published non-circular procedural map blueprints for territory overrides and custom worlds.
-- Strictly idempotent PostgreSQL 16+ DDL.

CREATE TABLE IF NOT EXISTS world_map_blueprints (
  map_id VARCHAR(64) PRIMARY KEY,
  target_zone_id VARCHAR(64) NULL,
  blueprint_json JSONB NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
  updated_by UUID NULL REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_world_map_blueprints_target_zone
  ON world_map_blueprints (target_zone_id)
  WHERE target_zone_id IS NOT NULL;
