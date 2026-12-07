-- PERCEPTRON — Migration 005: Real Admin Panel Indexes (Stage E13)
-- Optimizes audited admin queries on admin_audit_logs and sanitized account lookup on users.
-- Strictly idempotent PostgreSQL 16+ DDL.

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_action
  ON admin_audit_logs (created_at DESC, action);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_actor_created
  ON admin_audit_logs (actor_user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_role_created
  ON admin_audit_logs (actor_role, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_users_role_active_created
  ON users (role, is_active, created_at DESC);
