-- Cloudflare D1 Schema for BURXK Arena (3D Multiplayer PvP, AFK Sanctuary, Exploration & Match Ledger)
-- Run with: npx wrangler d1 execute burxk-db --file=./migrations/0003_burxk_arena.sql

CREATE TABLE IF NOT EXISTS burxk_arena_profiles (
  user_id TEXT PRIMARY KEY,
  pvp_enabled INTEGER NOT NULL DEFAULT 1,
  score INTEGER NOT NULL DEFAULT 0,
  wins INTEGER NOT NULL DEFAULT 0,
  losses INTEGER NOT NULL DEFAULT 0,
  draws INTEGER NOT NULL DEFAULT 0,
  explorations INTEGER NOT NULL DEFAULT 0,
  afk_day TEXT NOT NULL DEFAULT '',
  afk_bxc_today INTEGER NOT NULL DEFAULT 0,
  afk_claims_since_verify INTEGER NOT NULL DEFAULT 0,
  afk_challenge_code TEXT,
  afk_challenge_expires_at TEXT,
  last_afk_claim_at INTEGER NOT NULL DEFAULT 0,
  pair_rewards_json TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS burxk_arena_presence (
  user_id TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  level INTEGER NOT NULL DEFAULT 1,
  x REAL NOT NULL DEFAULT 0,
  y REAL NOT NULL DEFAULT 0,
  z REAL NOT NULL DEFAULT 14,
  yaw REAL NOT NULL DEFAULT 0,
  speed REAL NOT NULL DEFAULT 0,
  zone TEXT NOT NULL DEFAULT 'hub',
  status TEXT NOT NULL DEFAULT 'idle',
  pvp_enabled INTEGER NOT NULL DEFAULT 1,
  duel_id TEXT,
  last_seen_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_arena_presence_last_seen ON burxk_arena_presence(last_seen_at);

CREATE TABLE IF NOT EXISTS burxk_arena_explore_claims (
  user_id TEXT NOT NULL,
  node_id TEXT NOT NULL,
  last_claimed_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, node_id)
);

CREATE TABLE IF NOT EXISTS burxk_arena_invites (
  id TEXT PRIMARY KEY,
  sender_id TEXT NOT NULL,
  recipient_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  duel_id TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_arena_invites_recipient ON burxk_arena_invites(recipient_id, status);

CREATE TABLE IF NOT EXISTS burxk_arena_duels (
  id TEXT PRIMARY KEY,
  p1_id TEXT NOT NULL,
  p2_id TEXT NOT NULL,
  p1_hp INTEGER NOT NULL DEFAULT 100,
  p2_hp INTEGER NOT NULL DEFAULT 100,
  p1_x REAL NOT NULL DEFAULT -18,
  p1_z REAL NOT NULL DEFAULT 260,
  p1_yaw REAL NOT NULL DEFAULT 1.57,
  p2_x REAL NOT NULL DEFAULT 18,
  p2_z REAL NOT NULL DEFAULT 260,
  p2_yaw REAL NOT NULL DEFAULT -1.57,
  p1_shield_until INTEGER NOT NULL DEFAULT 0,
  p2_shield_until INTEGER NOT NULL DEFAULT 0,
  p1_last_shot_at INTEGER NOT NULL DEFAULT 0,
  p2_last_shot_at INTEGER NOT NULL DEFAULT 0,
  p1_last_nova_at INTEGER NOT NULL DEFAULT 0,
  p2_last_nova_at INTEGER NOT NULL DEFAULT 0,
  p1_last_shield_at INTEGER NOT NULL DEFAULT 0,
  p2_last_shield_at INTEGER NOT NULL DEFAULT 0,
  p1_hits INTEGER NOT NULL DEFAULT 0,
  p2_hits INTEGER NOT NULL DEFAULT 0,
  events_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'active',
  winner_id TEXT,
  reward_bxc INTEGER NOT NULL DEFAULT 0,
  reward_note TEXT NOT NULL DEFAULT '',
  started_at INTEGER NOT NULL,
  ends_at INTEGER NOT NULL,
  ended_at INTEGER
);

CREATE TABLE IF NOT EXISTS burxk_arena_matches (
  id TEXT PRIMARY KEY,
  p1_id TEXT NOT NULL,
  p1_username TEXT NOT NULL,
  p2_id TEXT NOT NULL,
  p2_username TEXT NOT NULL,
  winner_id TEXT,
  winner_username TEXT,
  is_draw INTEGER NOT NULL DEFAULT 0,
  p1_hp INTEGER NOT NULL,
  p2_hp INTEGER NOT NULL,
  reward_bxc INTEGER NOT NULL DEFAULT 0,
  reward_note TEXT NOT NULL DEFAULT '',
  duration_sec INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_arena_matches_created ON burxk_arena_matches(created_at DESC);
