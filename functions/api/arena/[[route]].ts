import {
  extractCookieToken,
  extractEdgeBearerToken,
  isTrustedCookieMutation,
  jsonResponse,
  verifyUserSessionToken,
  type D1DatabaseLike,
  type PagesContext,
} from '../../../src/shared/cfBackend.ts';
import { computeUserStatsFromVault } from '../../../src/shared/tradeLogic.ts';
import {
  AFK_CHALLENGE_EVERY_CLAIMS,
  AFK_DAILY_LIMIT_BXC,
  AFK_INTERVAL_MS,
  AFK_REWARD_BXC,
  ARENA_CHALLENGE_GLYPHS,
  checkPairRewardEligibility,
  clampWorldPosition,
  computeArenaLevel,
  creditBxcToVault,
  DUEL_ARENA_CENTER,
  EXPLORE_COOLDOWN_MS,
  EXPLORE_NODES,
  EXPLORE_REWARD_BXC,
  EXPLORE_REWARD_SCORE,
  extractVaultBxcSafe,
  getArenaWeapon,
  getTodayUtcKey,
  INVITE_TTL_MS,
  isInsideAfkZone,
  PRESENCE_TTL_MS,
  PVP_DURATION_MS,
  PVP_MAX_HP,
  PVP_WIN_REWARD_BXC,
  PVP_WIN_SCORE,
  resolveWeaponShotDamage,
  resolveZoneAt,
  type ArenaCombatEvent,
  type ArenaDuelView,
  type ArenaInviteView,
  type ArenaMatchHistoryItem,
  type ArenaPlayerStatus,
  type ArenaPresenceView,
  type ArenaProfileSummary,
  type ArenaZoneId,
  type PairRewardEntry,
} from '../../../src/shared/arenaLogic.ts';

interface D1UserRow {
  id: string;
  username: string;
  vault_json: string | null;
}

interface D1ArenaProfileRow {
  user_id: string;
  pvp_enabled: number;
  score: number;
  wins: number;
  losses: number;
  draws: number;
  explorations: number;
  afk_day: string;
  afk_bxc_today: number;
  afk_claims_since_verify: number;
  afk_challenge_code: string | null;
  afk_challenge_expires_at: string | null;
  last_afk_claim_at: number;
  pair_rewards_json: string;
  updated_at: string;
}

interface D1ArenaPresenceRow {
  user_id: string;
  username: string;
  level: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  zone: string;
  status: string;
  pvp_enabled: number;
  duel_id: string | null;
  last_seen_at: number;
}

interface D1ArenaDuelRow {
  id: string;
  p1_id: string;
  p2_id: string;
  p1_hp: number;
  p2_hp: number;
  p1_x: number;
  p1_z: number;
  p1_yaw: number;
  p2_x: number;
  p2_z: number;
  p2_yaw: number;
  p1_shield_until: number;
  p2_shield_until: number;
  p1_last_shot_at: number;
  p2_last_shot_at: number;
  p1_last_nova_at: number;
  p2_last_nova_at: number;
  p1_last_shield_at: number;
  p2_last_shield_at: number;
  p1_hits: number;
  p2_hits: number;
  events_json: string;
  status: string;
  winner_id: string | null;
  reward_bxc: number;
  reward_note: string;
  started_at: number;
  ends_at: number;
  ended_at: number | null;
}

let arenaSchemaReady: Promise<void> | null = null;

async function ensureArenaTables(db: D1DatabaseLike): Promise<void> {
  if (!arenaSchemaReady) {
    arenaSchemaReady = (async () => {
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS burxk_arena_profiles (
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
          )`
        )
        .run();
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS burxk_arena_presence (
            user_id TEXT PRIMARY KEY,
            username TEXT NOT NULL,
            level INTEGER NOT NULL DEFAULT 1,
            x REAL NOT NULL DEFAULT 0,
            y REAL NOT NULL DEFAULT 0,
            z REAL NOT NULL DEFAULT 18,
            yaw REAL NOT NULL DEFAULT 0,
            speed REAL NOT NULL DEFAULT 0,
            zone TEXT NOT NULL DEFAULT 'hub',
            status TEXT NOT NULL DEFAULT 'idle',
            pvp_enabled INTEGER NOT NULL DEFAULT 1,
            duel_id TEXT,
            last_seen_at INTEGER NOT NULL
          )`
        )
        .run();
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS burxk_arena_explore_claims (
            user_id TEXT NOT NULL,
            node_id TEXT NOT NULL,
            last_claimed_at INTEGER NOT NULL,
            PRIMARY KEY (user_id, node_id)
          )`
        )
        .run();
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS burxk_arena_invites (
            id TEXT PRIMARY KEY,
            sender_id TEXT NOT NULL,
            recipient_id TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending',
            duel_id TEXT,
            created_at INTEGER NOT NULL,
            expires_at INTEGER NOT NULL
          )`
        )
        .run();
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS burxk_arena_duels (
            id TEXT PRIMARY KEY,
            p1_id TEXT NOT NULL,
            p2_id TEXT NOT NULL,
            p1_hp INTEGER NOT NULL DEFAULT 100,
            p2_hp INTEGER NOT NULL DEFAULT 100,
            p1_x REAL NOT NULL DEFAULT -16,
            p1_z REAL NOT NULL DEFAULT 260,
            p1_yaw REAL NOT NULL DEFAULT 1.57,
            p2_x REAL NOT NULL DEFAULT 16,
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
          )`
        )
        .run();
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS burxk_arena_matches (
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
          )`
        )
        .run();
    })().catch((err) => {
      arenaSchemaReady = null;
      throw err;
    });
  }
  await arenaSchemaReady;
}

function parseVaultObject(raw: string | null | undefined): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw);
    return p && typeof p === 'object' && !Array.isArray(p) ? (p as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function randomId(prefix: string): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex}`;
}

async function getOrInitD1Profile(
  db: D1DatabaseLike,
  userId: string
): Promise<D1ArenaProfileRow> {
  const today = getTodayUtcKey();
  const row = await db
    .prepare('SELECT * FROM burxk_arena_profiles WHERE user_id = ? LIMIT 1')
    .bind(userId)
    .first<D1ArenaProfileRow>();
  if (!row) {
    const nowIso = new Date().toISOString();
    const fresh: D1ArenaProfileRow = {
      user_id: userId,
      pvp_enabled: 1,
      score: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      explorations: 0,
      afk_day: today,
      afk_bxc_today: 0,
      afk_claims_since_verify: 0,
      afk_challenge_code: null,
      afk_challenge_expires_at: null,
      last_afk_claim_at: 0,
      pair_rewards_json: '{}',
      updated_at: nowIso,
    };
    await db
      .prepare(
        `INSERT OR IGNORE INTO burxk_arena_profiles
          (user_id, pvp_enabled, score, wins, losses, draws, explorations, afk_day, afk_bxc_today, afk_claims_since_verify, afk_challenge_code, afk_challenge_expires_at, last_afk_claim_at, pair_rewards_json, updated_at)
         VALUES (?, 1, 0, 0, 0, 0, 0, ?, 0, 0, NULL, NULL, 0, '{}', ?)`
      )
      .bind(userId, today, nowIso)
      .run();
    return fresh;
  }
  if (row.afk_day !== today) {
    const nowIso = new Date().toISOString();
    await db
      .prepare(
        `UPDATE burxk_arena_profiles
         SET afk_day = ?, afk_bxc_today = 0, afk_claims_since_verify = 0, afk_challenge_code = NULL, afk_challenge_expires_at = NULL, updated_at = ?
         WHERE user_id = ?`
      )
      .bind(today, nowIso, userId)
      .run();
    return {
      ...row,
      afk_day: today,
      afk_bxc_today: 0,
      afk_claims_since_verify: 0,
      afk_challenge_code: null,
      afk_challenge_expires_at: null,
    };
  }
  return row;
}

function buildD1ProfileSummary(user: D1UserRow, row: D1ArenaProfileRow): ArenaProfileSummary {
  const vault = parseVaultObject(user.vault_json);
  const vaultStats = computeUserStatsFromVault(vault, 0);
  const level = computeArenaLevel(row.score, vaultStats.level);
  const expMs = row.afk_challenge_expires_at ? Number(row.afk_challenge_expires_at) : 0;
  const challengeActive = row.afk_challenge_code && expMs > Date.now() ? row.afk_challenge_code : null;
  return {
    userId: user.id,
    username: user.username,
    pvpEnabled: Boolean(row.pvp_enabled),
    score: row.score,
    level,
    wins: row.wins,
    losses: row.losses,
    draws: row.draws,
    explorations: row.explorations,
    afkBxcToday: row.afk_bxc_today,
    afkDailyLimit: AFK_DAILY_LIMIT_BXC,
    afkChallengeCode: challengeActive,
    lastAfkClaimAt: row.last_afk_claim_at,
  };
}

function mapPresenceRow(row: D1ArenaPresenceRow): ArenaPresenceView {
  return {
    userId: row.user_id,
    username: row.username,
    level: row.level,
    x: row.x,
    y: row.y,
    z: row.z,
    yaw: row.yaw,
    speed: row.speed,
    zone: (row.zone as ArenaZoneId) || 'hub',
    status: (row.status as ArenaPlayerStatus) || 'idle',
    pvpEnabled: Boolean(row.pvp_enabled),
    duelId: row.duel_id,
    lastSeenAt: row.last_seen_at,
  };
}

async function mapDuelView(db: D1DatabaseLike, row: D1ArenaDuelRow): Promise<ArenaDuelView> {
  const uRes = await db
    .prepare('SELECT id, username FROM burxk_users WHERE id IN (?, ?)')
    .bind(row.p1_id, row.p2_id)
    .all<{ id: string; username: string }>();
  const names = new Map((uRes.results ?? []).map((u) => [u.id, u.username]));
  let events: ArenaCombatEvent[] = [];
  try {
    const parsed = JSON.parse(row.events_json || '[]');
    if (Array.isArray(parsed)) events = parsed;
  } catch {
    events = [];
  }
  return {
    id: row.id,
    p1Id: row.p1_id,
    p1Username: names.get(row.p1_id) ?? 'Player1',
    p2Id: row.p2_id,
    p2Username: names.get(row.p2_id) ?? 'Player2',
    p1Hp: row.p1_hp,
    p2Hp: row.p2_hp,
    p1X: row.p1_x,
    p1Z: row.p1_z,
    p1Yaw: row.p1_yaw,
    p2X: row.p2_x,
    p2Z: row.p2_z,
    p2Yaw: row.p2_yaw,
    p1ShieldUntil: row.p1_shield_until,
    p2ShieldUntil: row.p2_shield_until,
    p1LastShotAt: row.p1_last_shot_at,
    p2LastShotAt: row.p2_last_shot_at,
    p1LastNovaAt: row.p1_last_nova_at,
    p2LastNovaAt: row.p2_last_nova_at,
    p1LastShieldAt: row.p1_last_shield_at,
    p2LastShieldAt: row.p2_last_shield_at,
    p1Hits: row.p1_hits,
    p2Hits: row.p2_hits,
    events,
    status: row.status === 'finished' ? 'finished' : 'active',
    winnerId: row.winner_id,
    rewardBxc: row.reward_bxc,
    rewardNote: row.reward_note,
    startedAt: row.started_at,
    endsAt: row.ends_at,
    endedAt: row.ended_at,
  };
}

async function finalizeD1Duel(
  db: D1DatabaseLike,
  row: D1ArenaDuelRow,
  now: number
): Promise<{ duel: ArenaDuelView; winnerVault: Record<string, unknown> | null; match: ArenaMatchHistoryItem }> {
  let winnerId: string | null = null;
  if (row.p1_hp > row.p2_hp) winnerId = row.p1_id;
  else if (row.p2_hp > row.p1_hp) winnerId = row.p2_id;
  const isDraw = winnerId === null;

  const p1User = await db
    .prepare('SELECT id, username, vault_json FROM burxk_users WHERE id = ? LIMIT 1')
    .bind(row.p1_id)
    .first<D1UserRow>();
  const p2User = await db
    .prepare('SELECT id, username, vault_json FROM burxk_users WHERE id = ? LIMIT 1')
    .bind(row.p2_id)
    .first<D1UserRow>();
  const p1Prof = await getOrInitD1Profile(db, row.p1_id);
  const p2Prof = await getOrInitD1Profile(db, row.p2_id);

  let rewardBxc = 0;
  let rewardNote = isDraw ? 'draw' : 'no_reward';
  let winnerVault: Record<string, unknown> | null = null;

  const p1Pairs = JSON.parse(p1Prof.pair_rewards_json || '{}') as Record<string, PairRewardEntry>;
  const p2Pairs = JSON.parse(p2Prof.pair_rewards_json || '{}') as Record<string, PairRewardEntry>;

  let nextP1Score = p1Prof.score;
  let nextP2Score = p2Prof.score;
  let nextP1Wins = p1Prof.wins;
  let nextP2Wins = p2Prof.wins;
  let nextP1Losses = p1Prof.losses;
  let nextP2Losses = p2Prof.losses;
  let nextP1Draws = p1Prof.draws;
  let nextP2Draws = p2Prof.draws;
  let nextP1Pairs = p1Pairs;
  let nextP2Pairs = p2Pairs;

  if (!isDraw && winnerId) {
    const winnerPairs = winnerId === row.p1_id ? p1Pairs : p2Pairs;
    const elig = checkPairRewardEligibility(
      winnerPairs,
      row.p1_id,
      row.p2_id,
      now,
      row.started_at,
      row.p1_hits + row.p2_hits
    );
    rewardNote = elig.reason;
    if (elig.eligible) {
      rewardBxc = PVP_WIN_REWARD_BXC;
      const wRow = winnerId === row.p1_id ? p1User : p2User;
      if (wRow) {
        winnerVault = creditBxcToVault(parseVaultObject(wRow.vault_json), rewardBxc);
      }
    }
    if (winnerId === row.p1_id) {
      nextP1Wins += 1;
      nextP1Score += PVP_WIN_SCORE;
      nextP1Pairs = elig.nextPairMap;
      nextP2Losses += 1;
    } else {
      nextP2Wins += 1;
      nextP2Score += PVP_WIN_SCORE;
      nextP2Pairs = elig.nextPairMap;
      nextP1Losses += 1;
    }
  } else {
    nextP1Draws += 1;
    nextP2Draws += 1;
  }

  const nowIso = new Date(now).toISOString();
  const p1Name = p1User?.username ?? 'Player1';
  const p2Name = p2User?.username ?? 'Player2';
  const wName = winnerId === row.p1_id ? p1Name : winnerId === row.p2_id ? p2Name : null;
  const durationSec = Math.max(1, Math.round((now - row.started_at) / 1000));

  const statements = [
    db
      .prepare(
        `UPDATE burxk_arena_duels SET status = 'finished', winner_id = ?, reward_bxc = ?, reward_note = ?, ended_at = ? WHERE id = ? AND status = 'active'`
      )
      .bind(winnerId, rewardBxc, rewardNote, now, row.id),
    db
      .prepare(
        `UPDATE burxk_arena_profiles SET score = ?, wins = ?, losses = ?, draws = ?, pair_rewards_json = ?, updated_at = ? WHERE user_id = ?`
      )
      .bind(nextP1Score, nextP1Wins, nextP1Losses, nextP1Draws, JSON.stringify(nextP1Pairs), nowIso, row.p1_id),
    db
      .prepare(
        `UPDATE burxk_arena_profiles SET score = ?, wins = ?, losses = ?, draws = ?, pair_rewards_json = ?, updated_at = ? WHERE user_id = ?`
      )
      .bind(nextP2Score, nextP2Wins, nextP2Losses, nextP2Draws, JSON.stringify(nextP2Pairs), nowIso, row.p2_id),
    db
      .prepare(
        `UPDATE burxk_arena_presence SET duel_id = NULL, zone = 'hub', status = 'idle', x = -10, z = 18 WHERE user_id = ?`
      )
      .bind(row.p1_id),
    db
      .prepare(
        `UPDATE burxk_arena_presence SET duel_id = NULL, zone = 'hub', status = 'idle', x = 10, z = 18 WHERE user_id = ?`
      )
      .bind(row.p2_id),
    db
      .prepare(
        `INSERT OR IGNORE INTO burxk_arena_matches (id, p1_id, p1_username, p2_id, p2_username, winner_id, winner_username, is_draw, p1_hp, p2_hp, reward_bxc, reward_note, duration_sec, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        row.id,
        row.p1_id,
        p1Name,
        row.p2_id,
        p2Name,
        winnerId,
        wName,
        isDraw ? 1 : 0,
        row.p1_hp,
        row.p2_hp,
        rewardBxc,
        rewardNote,
        durationSec,
        nowIso
      ),
  ];

  if (winnerId && winnerVault) {
    statements.push(
      db
        .prepare('UPDATE burxk_users SET vault_json = ?, updated_at = ? WHERE id = ?')
        .bind(JSON.stringify(winnerVault), nowIso, winnerId)
    );
  }

  if (typeof db.batch === 'function') {
    await db.batch(statements);
  } else {
    for (const s of statements) await s.run();
  }

  const finishedRow: D1ArenaDuelRow = {
    ...row,
    status: 'finished',
    winner_id: winnerId,
    reward_bxc: rewardBxc,
    reward_note: rewardNote,
    ended_at: now,
  };
  const duelView = await mapDuelView(db, finishedRow);
  const match: ArenaMatchHistoryItem = {
    id: row.id,
    p1Id: row.p1_id,
    p1Username: p1Name,
    p2Id: row.p2_id,
    p2Username: p2Name,
    winnerId,
    winnerUsername: wName,
    isDraw,
    p1Hp: row.p1_hp,
    p2Hp: row.p2_hp,
    rewardBxc,
    rewardNote,
    durationSec,
    createdAt: nowIso,
  };
  return { duel: duelView, winnerVault, match };
}

export async function onRequest(
  context: PagesContext<{ route?: string | string[] }>
): Promise<Response> {
  const { request, env, params } = context;
  if (!env.BURXK_DB) {
    return jsonResponse({ error: 'D1 database (BURXK_DB) is not bound.' }, 503);
  }
  await ensureArenaTables(env.BURXK_DB);

  const method = request.method.toUpperCase();
  const rawRoute = params?.route;
  const segments = Array.isArray(rawRoute)
    ? rawRoute
    : typeof rawRoute === 'string' && rawRoute
      ? rawRoute.split('/').filter(Boolean)
      : [];
  const head = segments[0] ?? '';

  const bearerToken = extractEdgeBearerToken(request);
  const cookieToken = bearerToken ? null : extractCookieToken(request);
  const session = await verifyUserSessionToken(bearerToken || cookieToken, env);
  const now = Date.now();
  const cutoff = now - PRESENCE_TTL_MS;

  // --- GET /api/arena/state ---
  if (method === 'GET' && head === 'state') {
    await env.BURXK_DB.prepare('DELETE FROM burxk_arena_presence WHERE last_seen_at < ?')
      .bind(cutoff)
      .run();

    const presRes = await env.BURXK_DB.prepare(
      'SELECT * FROM burxk_arena_presence WHERE last_seen_at >= ? ORDER BY last_seen_at DESC LIMIT 60'
    )
      .bind(cutoff)
      .all<D1ArenaPresenceRow>();
    const players = (presRes.results ?? []).map(mapPresenceRow);

    const matchRes = await env.BURXK_DB.prepare(
      'SELECT * FROM burxk_arena_matches ORDER BY created_at DESC LIMIT 15'
    ).all<{
      id: string;
      p1_id: string;
      p1_username: string;
      p2_id: string;
      p2_username: string;
      winner_id: string | null;
      winner_username: string | null;
      is_draw: number;
      p1_hp: number;
      p2_hp: number;
      reward_bxc: number;
      reward_note: string;
      duration_sec: number;
      created_at: string;
    }>();
    const recentMatches: ArenaMatchHistoryItem[] = (matchRes.results ?? []).map((m) => ({
      id: m.id,
      p1Id: m.p1_id,
      p1Username: m.p1_username,
      p2Id: m.p2_id,
      p2Username: m.p2_username,
      winnerId: m.winner_id,
      winnerUsername: m.winner_username,
      isDraw: Boolean(m.is_draw),
      p1Hp: m.p1_hp,
      p2Hp: m.p2_hp,
      rewardBxc: m.reward_bxc,
      rewardNote: m.reward_note,
      durationSec: m.duration_sec,
      createdAt: m.created_at,
    }));

    if (!session) {
      return jsonResponse({
        authenticated: false,
        wsAvailable: false,
        players,
        onlineCount: players.length,
        recentMatches,
        profile: null,
        exploreCooldowns: {},
        pendingInvites: [],
        activeDuel: null,
      });
    }

    const user = await env.BURXK_DB.prepare('SELECT id, username, vault_json FROM burxk_users WHERE id = ? LIMIT 1')
      .bind(session.userId)
      .first<D1UserRow>();
    if (!user) return jsonResponse({ error: 'User not found.' }, 404);

    const prof = await getOrInitD1Profile(env.BURXK_DB, user.id);
    const claimsRes = await env.BURXK_DB.prepare(
      'SELECT node_id, last_claimed_at FROM burxk_arena_explore_claims WHERE user_id = ?'
    )
      .bind(user.id)
      .all<{ node_id: string; last_claimed_at: number }>();
    const exploreCooldowns: Record<string, number> = {};
    for (const c of claimsRes.results ?? []) {
      exploreCooldowns[c.node_id] = c.last_claimed_at;
    }

    const invRes = await env.BURXK_DB.prepare(
      `SELECT * FROM burxk_arena_invites WHERE status = 'pending' AND expires_at > ? AND (recipient_id = ? OR sender_id = ?)`
    )
      .bind(now, user.id, user.id)
      .all<{
        id: string;
        sender_id: string;
        recipient_id: string;
        status: string;
        duel_id: string | null;
        created_at: number;
        expires_at: number;
      }>();

    const pendingInvites: ArenaInviteView[] = [];
    for (const iv of invRes.results ?? []) {
      const sU = await env.BURXK_DB.prepare('SELECT username FROM burxk_users WHERE id = ? LIMIT 1')
        .bind(iv.sender_id)
        .first<{ username: string }>();
      const rU = await env.BURXK_DB.prepare('SELECT username FROM burxk_users WHERE id = ? LIMIT 1')
        .bind(iv.recipient_id)
        .first<{ username: string }>();
      const sProf = await getOrInitD1Profile(env.BURXK_DB, iv.sender_id);
      pendingInvites.push({
        id: iv.id,
        senderId: iv.sender_id,
        senderUsername: sU?.username ?? 'Player',
        senderLevel: computeArenaLevel(sProf.score, 1),
        recipientId: iv.recipient_id,
        recipientUsername: rU?.username ?? 'Player',
        status: 'pending',
        duelId: iv.duel_id,
        createdAt: iv.created_at,
        expiresAt: iv.expires_at,
      });
    }

    const duelRow = await env.BURXK_DB.prepare(
      `SELECT * FROM burxk_arena_duels WHERE status = 'active' AND (p1_id = ? OR p2_id = ?) LIMIT 1`
    )
      .bind(user.id, user.id)
      .first<D1ArenaDuelRow>();

    let activeDuel: ArenaDuelView | null = null;
    if (duelRow) {
      if (now >= duelRow.ends_at) {
        await finalizeD1Duel(env.BURXK_DB, duelRow, now);
      } else {
        activeDuel = await mapDuelView(env.BURXK_DB, duelRow);
      }
    }

    return jsonResponse({
      authenticated: true,
      wsAvailable: false,
      bxc: extractVaultBxcSafe(parseVaultObject(user.vault_json)),
      players,
      onlineCount: players.length,
      recentMatches,
      profile: buildD1ProfileSummary(user, prof),
      exploreCooldowns,
      pendingInvites,
      activeDuel,
    });
  }

  // --- Authenticated routes ---
  if (!session) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  if (method === 'GET' && head === 'balance') {
    const user = await env.BURXK_DB.prepare('SELECT id, username, vault_json FROM burxk_users WHERE id = ? LIMIT 1')
      .bind(session.userId)
      .first<D1UserRow>();
    if (!user) return jsonResponse({ error: 'User not found.' }, 404);
    const prof = await getOrInitD1Profile(env.BURXK_DB, user.id);
    const summary = buildD1ProfileSummary(user, prof);
    return jsonResponse({
      userId: user.id,
      username: user.username,
      bxc: extractVaultBxcSafe(parseVaultObject(user.vault_json)),
      level: summary.level,
      arena: summary,
    });
  }

  // Reject untrusted cookie mutations on POST/PUT
  if ((method === 'POST' || method === 'PUT') && cookieToken && !isTrustedCookieMutation(request)) {
    return jsonResponse({ error: 'Untrusted mutation origin.' }, 403);
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const user = await env.BURXK_DB.prepare('SELECT id, username, vault_json FROM burxk_users WHERE id = ? LIMIT 1')
    .bind(session.userId)
    .first<D1UserRow>();
  if (!user) return jsonResponse({ error: 'User not found.' }, 404);
  const prof = await getOrInitD1Profile(env.BURXK_DB, user.id);

  async function upsertPresence(rawX: unknown, rawZ: unknown, rawYaw: unknown, rawSpeed: unknown) {
    const prev = await env.BURXK_DB!.prepare('SELECT * FROM burxk_arena_presence WHERE user_id = ? LIMIT 1')
      .bind(user!.id)
      .first<D1ArenaPresenceRow>();
    const activeDuel = await env.BURXK_DB!.prepare(
      `SELECT * FROM burxk_arena_duels WHERE status = 'active' AND (p1_id = ? OR p2_id = ?) LIMIT 1`
    )
      .bind(user!.id, user!.id)
      .first<D1ArenaDuelRow>();

    let nx = typeof rawX === 'number' && Number.isFinite(rawX) ? rawX : prev?.x ?? 0;
    let nz = typeof rawZ === 'number' && Number.isFinite(rawZ) ? rawZ : prev?.z ?? 18;
    const yaw = typeof rawYaw === 'number' && Number.isFinite(rawYaw) ? rawYaw : prev?.yaw ?? 0;
    const speed =
      typeof rawSpeed === 'number' && Number.isFinite(rawSpeed)
        ? Math.max(0, Math.min(35, rawSpeed))
        : 0;

    if (prev && Boolean(prev.duel_id) === Boolean(activeDuel)) {
      const dtSec = Math.max(0.05, (now - prev.last_seen_at) / 1000);
      const maxDist = Math.max(12, dtSec * 34 + 6);
      const dist = Math.hypot(nx - prev.x, nz - prev.z);
      if (dist > maxDist && dist > 0.001) {
        const sc = maxDist / dist;
        nx = prev.x + (nx - prev.x) * sc;
        nz = prev.z + (nz - prev.z) * sc;
      }
    }

    const clamped = clampWorldPosition(nx, nz, Boolean(activeDuel));
    const zone = resolveZoneAt(clamped.x, clamped.z, Boolean(activeDuel));
    const level = buildD1ProfileSummary(user!, prof).level;
    const status: ArenaPlayerStatus = activeDuel
      ? 'in_duel'
      : zone === 'explore'
        ? 'exploring'
        : 'idle';

    await env.BURXK_DB!.prepare(
      `INSERT INTO burxk_arena_presence
         (user_id, username, level, x, y, z, yaw, speed, zone, status, pvp_enabled, duel_id, last_seen_at)
       VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         username = excluded.username,
         level = excluded.level,
         x = excluded.x,
         z = excluded.z,
         yaw = excluded.yaw,
         speed = excluded.speed,
         zone = excluded.zone,
         status = excluded.status,
         pvp_enabled = excluded.pvp_enabled,
         duel_id = excluded.duel_id,
         last_seen_at = excluded.last_seen_at`
    )
      .bind(
        user!.id,
        user!.username,
        level,
        clamped.x,
        clamped.z,
        yaw,
        speed,
        zone,
        status,
        prof.pvp_enabled,
        activeDuel?.id ?? null,
        now
      )
      .run();

    if (activeDuel) {
      if (activeDuel.p1_id === user!.id) {
        await env.BURXK_DB!.prepare(
          'UPDATE burxk_arena_duels SET p1_x = ?, p1_z = ?, p1_yaw = ? WHERE id = ?'
        )
          .bind(clamped.x, clamped.z, yaw, activeDuel.id)
          .run();
      } else {
        await env.BURXK_DB!.prepare(
          'UPDATE burxk_arena_duels SET p2_x = ?, p2_z = ?, p2_yaw = ? WHERE id = ?'
        )
          .bind(clamped.x, clamped.z, yaw, activeDuel.id)
          .run();
      }
    }

    return {
      me: {
        userId: user!.id,
        username: user!.username,
        level,
        x: clamped.x,
        y: 0,
        z: clamped.z,
        yaw,
        speed,
        zone,
        status,
        pvpEnabled: Boolean(prof.pvp_enabled),
        duelId: activeDuel?.id ?? null,
        lastSeenAt: now,
      } as ArenaPresenceView,
      activeDuel,
    };
  }

  // --- POST /api/arena/heartbeat ---
  if (method === 'POST' && head === 'heartbeat') {
    const { me, activeDuel } = await upsertPresence(body?.x, body?.z, body?.yaw, body?.speed);
    const presRes = await env.BURXK_DB.prepare(
      'SELECT * FROM burxk_arena_presence WHERE last_seen_at >= ? ORDER BY last_seen_at DESC LIMIT 60'
    )
      .bind(cutoff)
      .all<D1ArenaPresenceRow>();
    const players = (presRes.results ?? []).map(mapPresenceRow);
    let duelView: ArenaDuelView | null = null;
    if (activeDuel) {
      if (now >= activeDuel.ends_at) {
        const fin = await finalizeD1Duel(env.BURXK_DB, activeDuel, now);
        duelView = fin.duel;
      } else {
        duelView = await mapDuelView(env.BURXK_DB, activeDuel);
      }
    }
    return jsonResponse({
      me,
      players,
      onlineCount: players.length,
      activeDuel: duelView,
      bxc: extractVaultBxcSafe(parseVaultObject(user.vault_json)),
    });
  }

  // --- PUT /api/arena/settings ---
  if (method === 'PUT' && head === 'settings') {
    const nextPvp = body?.pvpEnabled ? 1 : 0;
    const nowIso = new Date(now).toISOString();
    await env.BURXK_DB.prepare('UPDATE burxk_arena_profiles SET pvp_enabled = ?, updated_at = ? WHERE user_id = ?')
      .bind(nextPvp, nowIso, user.id)
      .run();
    await env.BURXK_DB.prepare('UPDATE burxk_arena_presence SET pvp_enabled = ? WHERE user_id = ?')
      .bind(nextPvp, user.id)
      .run();
    return jsonResponse({
      ok: true,
      pvpEnabled: Boolean(nextPvp),
      profile: buildD1ProfileSummary(user, { ...prof, pvp_enabled: nextPvp }),
    });
  }

  // --- POST /api/arena/afk-verify ---
  if (method === 'POST' && head === 'afk-verify') {
    const code = typeof body?.code === 'string' ? body.code.trim().toUpperCase() : '';
    if (!prof.afk_challenge_code || prof.afk_challenge_code !== code) {
      return jsonResponse({ error: 'Doğrulama sembolü eşleşmedi.' }, 400);
    }
    const nowIso = new Date(now).toISOString();
    await env.BURXK_DB.prepare(
      `UPDATE burxk_arena_profiles
       SET afk_challenge_code = NULL, afk_challenge_expires_at = NULL, afk_claims_since_verify = 0, updated_at = ?
       WHERE user_id = ?`
    )
      .bind(nowIso, user.id)
      .run();
    return jsonResponse({
      ok: true,
      profile: buildD1ProfileSummary(user, {
        ...prof,
        afk_challenge_code: null,
        afk_challenge_expires_at: null,
        afk_claims_since_verify: 0,
      }),
    });
  }

  // --- POST /api/arena/afk-claim ---
  if (method === 'POST' && head === 'afk-claim') {
    const { me } = await upsertPresence(body?.x, body?.z, body?.yaw, body?.speed);
    if (me.duelId || !isInsideAfkZone(me.x, me.z)) {
      return jsonResponse({ error: 'AFK ödülü için AFK bölgesinde beklemelisin.' }, 400);
    }
    const expMs = prof.afk_challenge_expires_at ? Number(prof.afk_challenge_expires_at) : 0;
    if (prof.afk_challenge_code && expMs > now) {
      return jsonResponse(
        {
          error: 'Bot koruması: devam etmek için doğrulama sembolünü seç.',
          code: 'BOT_CHECK',
          challengeCode: prof.afk_challenge_code,
        },
        403
      );
    }
    if (now - prof.last_afk_claim_at < AFK_INTERVAL_MS - 350) {
      return jsonResponse(
        {
          error: 'AFK ödül aralığı henüz dolmadı.',
          nextAt: prof.last_afk_claim_at + AFK_INTERVAL_MS,
        },
        429
      );
    }
    if (prof.afk_bxc_today >= AFK_DAILY_LIMIT_BXC) {
      return jsonResponse(
        {
          error: `Günlük AFK kazanç limitine ulaştın (${AFK_DAILY_LIMIT_BXC} BXC).`,
          code: 'DAILY_LIMIT',
        },
        429
      );
    }

    const credit = Math.min(AFK_REWARD_BXC, AFK_DAILY_LIMIT_BXC - prof.afk_bxc_today);
    const nextVault = creditBxcToVault(parseVaultObject(user.vault_json), credit);
    const nextClaims = prof.afk_claims_since_verify + 1;
    let nextChallengeCode: string | null = null;
    let nextChallengeExp: string | null = null;
    if (nextClaims >= AFK_CHALLENGE_EVERY_CLAIMS) {
      const idx = crypto.getRandomValues(new Uint8Array(1))[0] % ARENA_CHALLENGE_GLYPHS.length;
      nextChallengeCode = ARENA_CHALLENGE_GLYPHS[idx].code;
      nextChallengeExp = String(now + 300_000);
    }
    const nowIso = new Date(now).toISOString();
    const nextToday = prof.afk_bxc_today + credit;

    await env.BURXK_DB.prepare('UPDATE burxk_users SET vault_json = ?, updated_at = ? WHERE id = ?')
      .bind(JSON.stringify(nextVault), nowIso, user.id)
      .run();
    await env.BURXK_DB.prepare(
      `UPDATE burxk_arena_profiles
       SET afk_bxc_today = ?, last_afk_claim_at = ?, afk_claims_since_verify = ?, afk_challenge_code = ?, afk_challenge_expires_at = ?, updated_at = ?
       WHERE user_id = ?`
    )
      .bind(nextToday, now, nextClaims, nextChallengeCode, nextChallengeExp, nowIso, user.id)
      .run();

    const updatedProf: D1ArenaProfileRow = {
      ...prof,
      afk_bxc_today: nextToday,
      last_afk_claim_at: now,
      afk_claims_since_verify: nextClaims,
      afk_challenge_code: nextChallengeCode,
      afk_challenge_expires_at: nextChallengeExp,
    };

    return jsonResponse({
      ok: true,
      credited: credit,
      bxc: extractVaultBxcSafe(nextVault),
      myVault: nextVault,
      profile: buildD1ProfileSummary({ ...user, vault_json: JSON.stringify(nextVault) }, updatedProf),
    });
  }

  // --- POST /api/arena/explore-claim ---
  if (method === 'POST' && head === 'explore-claim') {
    const nodeId = typeof body?.nodeId === 'string' ? body.nodeId.trim() : '';
    const node = EXPLORE_NODES.find((n) => n.id === nodeId);
    if (!node) return jsonResponse({ error: 'Keşif noktası bulunamadı.' }, 404);

    const { me } = await upsertPresence(body?.x, body?.z, body?.yaw, body?.speed);
    if (Math.hypot(me.x - node.x, me.z - node.z) > node.radius + 3.5) {
      return jsonResponse({ error: 'Keşif noktasının içine yaklaşmalısın.' }, 400);
    }

    const prev = await env.BURXK_DB.prepare(
      'SELECT last_claimed_at FROM burxk_arena_explore_claims WHERE user_id = ? AND node_id = ? LIMIT 1'
    )
      .bind(user.id, node.id)
      .first<{ last_claimed_at: number }>();

    if (prev && now - prev.last_claimed_at < EXPLORE_COOLDOWN_MS) {
      return jsonResponse(
        {
          error: 'Bu keşif noktası henüz yeniden aktifleşmedi.',
          cooldownUntil: prev.last_claimed_at + EXPLORE_COOLDOWN_MS,
        },
        429
      );
    }

    const nextVault = creditBxcToVault(parseVaultObject(user.vault_json), EXPLORE_REWARD_BXC);
    const nowIso = new Date(now).toISOString();
    const nextScore = prof.score + EXPLORE_REWARD_SCORE;
    const nextExp = prof.explorations + 1;

    await env.BURXK_DB.prepare('UPDATE burxk_users SET vault_json = ?, updated_at = ? WHERE id = ?')
      .bind(JSON.stringify(nextVault), nowIso, user.id)
      .run();
    await env.BURXK_DB.prepare(
      'UPDATE burxk_arena_profiles SET score = ?, explorations = ?, updated_at = ? WHERE user_id = ?'
    )
      .bind(nextScore, nextExp, nowIso, user.id)
      .run();
    await env.BURXK_DB.prepare(
      `INSERT INTO burxk_arena_explore_claims (user_id, node_id, last_claimed_at)
       VALUES (?, ?, ?)
       ON CONFLICT(user_id, node_id) DO UPDATE SET last_claimed_at = excluded.last_claimed_at`
    )
      .bind(user.id, node.id, now)
      .run();

    const claimsRes = await env.BURXK_DB.prepare(
      'SELECT node_id, last_claimed_at FROM burxk_arena_explore_claims WHERE user_id = ?'
    )
      .bind(user.id)
      .all<{ node_id: string; last_claimed_at: number }>();
    const exploreCooldowns: Record<string, number> = {};
    for (const c of claimsRes.results ?? []) {
      exploreCooldowns[c.node_id] = c.last_claimed_at;
    }

    return jsonResponse({
      ok: true,
      nodeId: node.id,
      credited: EXPLORE_REWARD_BXC,
      scoreAdded: EXPLORE_REWARD_SCORE,
      cooldownUntil: now + EXPLORE_COOLDOWN_MS,
      bxc: extractVaultBxcSafe(nextVault),
      myVault: nextVault,
      exploreCooldowns,
      profile: buildD1ProfileSummary(
        { ...user, vault_json: JSON.stringify(nextVault) },
        { ...prof, score: nextScore, explorations: nextExp }
      ),
    });
  }

  // --- POST /api/arena/duel/invite ---
  if (method === 'POST' && head === 'duel' && segments[1] === 'invite') {
    const targetUserId = typeof body?.targetUserId === 'string' ? body.targetUserId.trim() : '';
    if (!targetUserId || targetUserId === user.id) {
      return jsonResponse({ error: 'Geçersiz rakip seçimi.' }, 400);
    }
    const targetPres = await env.BURXK_DB.prepare(
      'SELECT * FROM burxk_arena_presence WHERE user_id = ? AND last_seen_at >= ? LIMIT 1'
    )
      .bind(targetUserId, cutoff)
      .first<D1ArenaPresenceRow>();
    if (!targetPres) {
      return jsonResponse({ error: 'Oyuncu şu anda 3D Arena içinde çevrim içi değil.' }, 409);
    }
    const tProf = await getOrInitD1Profile(env.BURXK_DB, targetUserId);
    if (!tProf.pvp_enabled) {
      return jsonResponse({ error: 'Bu oyuncu PvP davetlerini kapatmış.' }, 403);
    }
    if (targetPres.duel_id) {
      return jsonResponse({ error: 'Rakip şu anda başka bir düelloda.' }, 409);
    }
    const myDuel = await env.BURXK_DB.prepare(
      `SELECT id FROM burxk_arena_duels WHERE status = 'active' AND (p1_id = ? OR p2_id = ?) LIMIT 1`
    )
      .bind(user.id, user.id)
      .first<{ id: string }>();
    if (myDuel) return jsonResponse({ error: 'Zaten aktif bir düellodasın.' }, 409);

    const dup = await env.BURXK_DB.prepare(
      `SELECT id FROM burxk_arena_invites WHERE status = 'pending' AND expires_at > ? AND ((sender_id = ? AND recipient_id = ?) OR (sender_id = ? AND recipient_id = ?)) LIMIT 1`
    )
      .bind(now, user.id, targetUserId, targetUserId, user.id)
      .first<{ id: string }>();
    if (dup) return jsonResponse({ error: 'Zaten bekleyen bir düello daveti var.' }, 409);

    const invId = randomId('inv');
    const exp = now + INVITE_TTL_MS;
    await env.BURXK_DB.prepare(
      `INSERT INTO burxk_arena_invites (id, sender_id, recipient_id, status, duel_id, created_at, expires_at)
       VALUES (?, ?, ?, 'pending', NULL, ?, ?)`
    )
      .bind(invId, user.id, targetUserId, now, exp)
      .run();

    const invite: ArenaInviteView = {
      id: invId,
      senderId: user.id,
      senderUsername: user.username,
      senderLevel: buildD1ProfileSummary(user, prof).level,
      recipientId: targetUserId,
      recipientUsername: targetPres.username,
      status: 'pending',
      duelId: null,
      createdAt: now,
      expiresAt: exp,
    };
    return jsonResponse({ ok: true, invite }, 201);
  }

  // --- POST /api/arena/duel/respond ---
  if (method === 'POST' && head === 'duel' && segments[1] === 'respond') {
    const inviteId = typeof body?.inviteId === 'string' ? body.inviteId.trim() : '';
    const accept = Boolean(body?.accept);
    const inv = await env.BURXK_DB.prepare(
      `SELECT * FROM burxk_arena_invites WHERE id = ? AND status = 'pending' AND expires_at > ? LIMIT 1`
    )
      .bind(inviteId, now)
      .first<{
        id: string;
        sender_id: string;
        recipient_id: string;
      }>();
    if (!inv) return jsonResponse({ error: 'Düello daveti bulunamadı veya süresi doldu.' }, 404);
    if (inv.recipient_id !== user.id && inv.sender_id !== user.id) {
      return jsonResponse({ error: 'Bu davet üzerinde yetkin yok.' }, 403);
    }
    if (!accept) {
      await env.BURXK_DB.prepare(`UPDATE burxk_arena_invites SET status = 'declined' WHERE id = ?`)
        .bind(inviteId)
        .run();
      return jsonResponse({ ok: true, accepted: false });
    }
    if (inv.recipient_id !== user.id) {
      return jsonResponse({ error: 'Daveti yalnızca davet edilen oyuncu kabul edebilir.' }, 400);
    }

    const duelId = randomId('duel');
    await env.BURXK_DB.prepare(
      `INSERT INTO burxk_arena_duels
        (id, p1_id, p2_id, p1_hp, p2_hp, p1_x, p1_z, p1_yaw, p2_x, p2_z, p2_yaw, started_at, ends_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        duelId,
        inv.sender_id,
        inv.recipient_id,
        PVP_MAX_HP,
        PVP_MAX_HP,
        DUEL_ARENA_CENTER.x - 16,
        DUEL_ARENA_CENTER.z,
        Math.PI / 2,
        DUEL_ARENA_CENTER.x + 16,
        DUEL_ARENA_CENTER.z,
        -Math.PI / 2,
        now,
        now + PVP_DURATION_MS
      )
      .run();
    await env.BURXK_DB.prepare(
      `UPDATE burxk_arena_invites SET status = 'accepted', duel_id = ? WHERE id = ?`
    )
      .bind(duelId, inviteId)
      .run();
    await env.BURXK_DB.prepare(
      `UPDATE burxk_arena_presence SET duel_id = ?, zone = 'duel', status = 'in_duel', x = ?, z = ? WHERE user_id = ?`
    )
      .bind(duelId, DUEL_ARENA_CENTER.x - 16, DUEL_ARENA_CENTER.z, inv.sender_id)
      .run();
    await env.BURXK_DB.prepare(
      `UPDATE burxk_arena_presence SET duel_id = ?, zone = 'duel', status = 'in_duel', x = ?, z = ? WHERE user_id = ?`
    )
      .bind(duelId, DUEL_ARENA_CENTER.x + 16, DUEL_ARENA_CENTER.z, inv.recipient_id)
      .run();

    const row = await env.BURXK_DB.prepare('SELECT * FROM burxk_arena_duels WHERE id = ? LIMIT 1')
      .bind(duelId)
      .first<D1ArenaDuelRow>();
    const duel = row ? await mapDuelView(env.BURXK_DB, row) : null;
    return jsonResponse({ ok: true, accepted: true, duel });
  }

  // --- POST /api/arena/duel/action ---
  if (method === 'POST' && head === 'duel' && segments[1] === 'action') {
    const kind = body?.kind;
    if (kind !== 'bolt' && kind !== 'nova' && kind !== 'shield') {
      return jsonResponse({ error: 'Geçersiz düello hamlesi.' }, 400);
    }
    const duelRow = await env.BURXK_DB.prepare(
      `SELECT * FROM burxk_arena_duels WHERE status = 'active' AND (p1_id = ? OR p2_id = ?) LIMIT 1`
    )
      .bind(user.id, user.id)
      .first<D1ArenaDuelRow>();
    if (!duelRow) return jsonResponse({ error: 'Aktif bir 1v1 düelloda değilsin.' }, 400);
    if (now >= duelRow.ends_at) {
      const fin = await finalizeD1Duel(env.BURXK_DB, duelRow, now);
      return jsonResponse({
        ok: true,
        finished: true,
        duel: fin.duel,
        myVault: fin.duel.winnerId === user.id ? fin.winnerVault : null,
      });
    }

    const isP1 = duelRow.p1_id === user.id;
    const myX = isP1 ? duelRow.p1_x : duelRow.p2_x;
    const myZ = isP1 ? duelRow.p1_z : duelRow.p2_z;
    const opX = isP1 ? duelRow.p2_x : duelRow.p1_x;
    const opZ = isP1 ? duelRow.p2_z : duelRow.p1_z;
    const opId = isP1 ? duelRow.p2_id : duelRow.p1_id;
    const opShieldActive = (isP1 ? duelRow.p2_shield_until : duelRow.p1_shield_until) > now;

    let events: ArenaCombatEvent[] = [];
    try {
      events = JSON.parse(duelRow.events_json || '[]');
    } catch {
      events = [];
    }

    const next = { ...duelRow };

    if (kind === 'shield') {
      const last = isP1 ? next.p1_last_shield_at : next.p2_last_shield_at;
      if (now - last < 4500) return jsonResponse({ error: 'Kalkan bekleme süresinde.' }, 429);
      if (isP1) {
        next.p1_last_shield_at = now;
        next.p1_shield_until = now + 1800;
      } else {
        next.p2_last_shield_at = now;
        next.p2_shield_until = now + 1800;
      }
      events.push({
        id: randomId('ev'),
        kind: 'shield',
        actorId: user.id,
        x: myX,
        y: 1.2,
        z: myZ,
        color: '#38bdf8',
        at: now,
      });
    } else if (kind === 'nova') {
      const last = isP1 ? next.p1_last_nova_at : next.p2_last_nova_at;
      if (now - last < 3200) return jsonResponse({ error: 'Arc Nova bekleme süresinde.' }, 429);
      if (isP1) next.p1_last_nova_at = now;
      else next.p2_last_nova_at = now;
      events.push({
        id: randomId('ev'),
        kind: 'nova',
        actorId: user.id,
        x: myX,
        y: 0.4,
        z: myZ,
        color: '#c084fc',
        at: now,
      });
      if (Math.hypot(opX - myX, opZ - myZ) <= 9.5) {
        const dmg = opShieldActive ? 7 : 24;
        if (isP1) {
          next.p2_hp = Math.max(0, next.p2_hp - dmg);
          next.p1_hits += 1;
        } else {
          next.p1_hp = Math.max(0, next.p1_hp - dmg);
          next.p2_hits += 1;
        }
        events.push({
          id: randomId('ev'),
          kind: 'hit',
          actorId: user.id,
          targetId: opId,
          x: opX,
          y: 1.3,
          z: opZ,
          damage: dmg,
          color: '#fbbf24',
          at: now,
        });
      }
    } else {
      const weapon = getArenaWeapon(body?.weaponId);
      const last = isP1 ? next.p1_last_shot_at : next.p2_last_shot_at;
      if (now - last < weapon.cooldownMs) {
        return jsonResponse({ error: `${weapon.name.tr} bekleme süresinde.` }, 429);
      }
      if (isP1) next.p1_last_shot_at = now;
      else next.p2_last_shot_at = now;

      let dx = typeof body?.dx === 'number' && Number.isFinite(body.dx) ? body.dx : Math.sin(isP1 ? next.p1_yaw : next.p2_yaw);
      let dz = typeof body?.dz === 'number' && Number.isFinite(body.dz) ? body.dz : Math.cos(isP1 ? next.p1_yaw : next.p2_yaw);
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;

      const resolved = resolveWeaponShotDamage({
        weapon,
        myX,
        myZ,
        dx,
        dz,
        opX,
        opZ,
        opShieldActive,
      });

      for (const ray of resolved.rays) {
        events.push({
          id: randomId('ev'),
          kind: 'bolt',
          weaponId: weapon.id,
          actorId: user.id,
          x: myX,
          y: 1.25,
          z: myZ,
          dx: ray.dx,
          dz: ray.dz,
          color: weapon.color,
          at: now,
        });
      }

      if (resolved.totalDamage > 0) {
        if (isP1) {
          next.p2_hp = Math.max(0, next.p2_hp - resolved.totalDamage);
          next.p1_hits += resolved.hitCount;
        } else {
          next.p1_hp = Math.max(0, next.p1_hp - resolved.totalDamage);
          next.p2_hits += resolved.hitCount;
        }
        events.push({
          id: randomId('ev'),
          kind: 'hit',
          weaponId: weapon.id,
          actorId: user.id,
          targetId: opId,
          x: opX,
          y: 1.35,
          z: opZ,
          damage: resolved.totalDamage,
          color: weapon.color,
          at: now,
        });
      }
    }

    next.events_json = JSON.stringify(events.slice(-14));
    await env.BURXK_DB.prepare(
      `UPDATE burxk_arena_duels
       SET p1_hp = ?, p2_hp = ?, p1_shield_until = ?, p2_shield_until = ?,
           p1_last_shot_at = ?, p2_last_shot_at = ?, p1_last_nova_at = ?, p2_last_nova_at = ?,
           p1_last_shield_at = ?, p2_last_shield_at = ?, p1_hits = ?, p2_hits = ?, events_json = ?
       WHERE id = ?`
    )
      .bind(
        next.p1_hp,
        next.p2_hp,
        next.p1_shield_until,
        next.p2_shield_until,
        next.p1_last_shot_at,
        next.p2_last_shot_at,
        next.p1_last_nova_at,
        next.p2_last_nova_at,
        next.p1_last_shield_at,
        next.p2_last_shield_at,
        next.p1_hits,
        next.p2_hits,
        next.events_json,
        next.id
      )
      .run();

    if (next.p1_hp <= 0 || next.p2_hp <= 0) {
      const fin = await finalizeD1Duel(env.BURXK_DB, next, now);
      return jsonResponse({
        ok: true,
        finished: true,
        duel: fin.duel,
        myVault: fin.duel.winnerId === user.id ? fin.winnerVault : null,
      });
    }

    return jsonResponse({
      ok: true,
      finished: false,
      duel: await mapDuelView(env.BURXK_DB, next),
    });
  }

  return jsonResponse({ error: 'Arena endpoint not found.' }, 404);
}
