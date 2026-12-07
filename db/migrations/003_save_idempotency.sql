-- PERCEPTRON — Migration 003: Idempotent Save Writes & Revision Tracking (Stage E11)
-- Conforms to PLAN_MAESTRO_PERCEPTRON.md §8 (Atomic save writes, expected revision, idempotency)

ALTER TABLE save_games
  ADD COLUMN IF NOT EXISTS last_idempotency_key TEXT;

ALTER TABLE save_revisions
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT;
