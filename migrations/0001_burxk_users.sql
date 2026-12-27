-- Cloudflare D1 Schema for BURXK Accounts, Device Binding, Badges & Cloud Vault Sync
-- Run with: npx wrangler d1 execute burxk-db --file=./migrations/0001_burxk_users.sql

CREATE TABLE IF NOT EXISTS burxk_users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  password_iterations INTEGER NOT NULL DEFAULT 100000,
  recovery_hash TEXT NOT NULL,
  recovery_salt TEXT NOT NULL,
  recovery_iterations INTEGER NOT NULL DEFAULT 100000,
  device_hashes TEXT NOT NULL DEFAULT '[]',
  verified INTEGER NOT NULL DEFAULT 0,
  is_developer INTEGER NOT NULL DEFAULT 0,
  vault_json TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  last_login_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_burxk_users_username ON burxk_users(username);
