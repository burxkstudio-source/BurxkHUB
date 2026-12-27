-- Cloudflare D1 Schema for BURXK Trade System (Profiles, Atomic Trades, Blocks & Reports)
-- Run with: npx wrangler d1 execute burxk-db --file=./migrations/0002_burxk_trade.sql

CREATE TABLE IF NOT EXISTS burxk_trade_profiles (
  user_id TEXT PRIMARY KEY,
  trade_enabled INTEGER NOT NULL DEFAULT 1,
  completed_trades INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS burxk_trades (
  id TEXT PRIMARY KEY,
  sender_id TEXT NOT NULL,
  recipient_id TEXT NOT NULL,
  initiator_id TEXT NOT NULL,
  sender_items_json TEXT NOT NULL,
  recipient_items_json TEXT NOT NULL,
  sender_confirmed INTEGER NOT NULL DEFAULT 0,
  recipient_confirmed INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  completed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_burxk_trades_sender ON burxk_trades(sender_id);
CREATE INDEX IF NOT EXISTS idx_burxk_trades_recipient ON burxk_trades(recipient_id);
CREATE INDEX IF NOT EXISTS idx_burxk_trades_status ON burxk_trades(status);

CREATE TABLE IF NOT EXISTS burxk_trade_blocks (
  blocker_id TEXT NOT NULL,
  blocked_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (blocker_id, blocked_id)
);

CREATE TABLE IF NOT EXISTS burxk_trade_reports (
  id TEXT PRIMARY KEY,
  reporter_id TEXT NOT NULL,
  reported_user_id TEXT NOT NULL,
  trade_id TEXT,
  reason TEXT NOT NULL,
  details TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL
);
