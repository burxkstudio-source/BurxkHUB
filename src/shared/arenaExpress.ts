import crypto from 'node:crypto';
import type { Express, NextFunction, Request, Response } from 'express';
import type { Server as HttpServer } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import { computeUserStatsFromVault } from './tradeLogic.ts';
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
  type ArenaPresenceView,
  type ArenaProfileSummary,
  type ArenaWeaponId,
  type PairRewardEntry,
} from './arenaLogic.ts';

export interface ArenaStoredProfile {
  pvpEnabled: boolean;
  score: number;
  wins: number;
  losses: number;
  draws: number;
  explorations: number;
  afkDay: string;
  afkBxcToday: number;
  afkClaimsSinceVerify: number;
  afkChallengeCode: string | null;
  afkChallengeExpiresAt: number;
  lastAfkClaimAt: number;
  pairRewards: Record<string, PairRewardEntry>;
  updatedAt: string;
}

export interface ArenaUserLike {
  id: string;
  username: string;
  verified: boolean;
  isDeveloper: boolean;
  vault: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

export interface ArenaPersistedSlice {
  users?: ArenaUserLike[];
  userSessions?: Record<string, { userId: string; username: string; expiresAt: number }>;
  arenaProfiles?: Record<string, ArenaStoredProfile>;
  arenaExploreClaims?: Record<string, Record<string, number>>; // userId -> nodeId -> ts
  arenaMatches?: ArenaMatchHistoryItem[];
}

export interface ArenaExpressDeps<TStore extends ArenaPersistedSlice> {
  app: Express;
  readStore: () => TStore;
  writeStore: (store: TStore) => void;
  requireUser: (req: Request, res: Response, next: NextFunction) => void;
  isTrustedCookieMutation: (req: Request) => boolean;
  extractBearerToken: (req: Request) => string | null;
  extractCookieToken: (req: Request) => string | null;
  toPublicUser: (u: ArenaUserLike) => unknown;
}

function defaultProfile(): ArenaStoredProfile {
  return {
    pvpEnabled: true,
    score: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    explorations: 0,
    afkDay: getTodayUtcKey(),
    afkBxcToday: 0,
    afkClaimsSinceVerify: 0,
    afkChallengeCode: null,
    afkChallengeExpiresAt: 0,
    lastAfkClaimAt: 0,
    pairRewards: {},
    updatedAt: new Date().toISOString(),
  };
}

export function registerArenaExpress<TStore extends ArenaPersistedSlice>(
  deps: ArenaExpressDeps<TStore>
): { attachWebSocket: (httpServer: HttpServer) => void } {
  const {
    app,
    readStore,
    writeStore,
    requireUser,
    isTrustedCookieMutation,
    extractBearerToken,
    extractCookieToken,
    toPublicUser,
  } = deps;

  // Live ephemeral state for 20Hz WebSocket & HTTP presence
  const livePresence = new Map<string, ArenaPresenceView>();
  const liveInvites = new Map<string, ArenaInviteView>();
  const liveDuels = new Map<string, ArenaDuelView>();
  const wsSocketsByUser = new Map<string, Set<WebSocket>>();

  function getOrInitProfile(store: TStore, userId: string): ArenaStoredProfile {
    const existing = store.arenaProfiles?.[userId];
    const today = getTodayUtcKey();
    if (!existing) {
      return defaultProfile();
    }
    if (existing.afkDay !== today) {
      return {
        ...existing,
        afkDay: today,
        afkBxcToday: 0,
        afkClaimsSinceVerify: 0,
        afkChallengeCode: null,
        afkChallengeExpiresAt: 0,
      };
    }
    return existing;
  }

  function saveProfile(store: TStore, userId: string, prof: ArenaStoredProfile): void {
    store.arenaProfiles = {
      ...(store.arenaProfiles ?? {}),
      [userId]: { ...prof, updatedAt: new Date().toISOString() },
    };
  }

  function getUserLevel(user: ArenaUserLike, prof: ArenaStoredProfile): number {
    const vaultStats = computeUserStatsFromVault(user.vault, 0);
    return computeArenaLevel(prof.score, vaultStats.level);
  }

  function buildProfileSummary(user: ArenaUserLike, prof: ArenaStoredProfile): ArenaProfileSummary {
    const now = Date.now();
    const challengeActive =
      prof.afkChallengeCode && prof.afkChallengeExpiresAt > now ? prof.afkChallengeCode : null;
    return {
      userId: user.id,
      username: user.username,
      pvpEnabled: prof.pvpEnabled,
      score: prof.score,
      level: getUserLevel(user, prof),
      wins: prof.wins,
      losses: prof.losses,
      draws: prof.draws,
      explorations: prof.explorations,
      afkBxcToday: prof.afkBxcToday,
      afkDailyLimit: AFK_DAILY_LIMIT_BXC,
      afkChallengeCode: challengeActive,
      lastAfkClaimAt: prof.lastAfkClaimAt,
    };
  }

  function sendWsToUser(userId: string, payload: unknown): void {
    const set = wsSocketsByUser.get(userId);
    if (!set || set.size === 0) return;
    const msg = JSON.stringify(payload);
    for (const ws of set) {
      if (ws.readyState === 1) {
        ws.send(msg);
      }
    }
  }

  function broadcastWs(payload: unknown): void {
    if (wsSocketsByUser.size === 0) return;
    const msg = JSON.stringify(payload);
    for (const set of wsSocketsByUser.values()) {
      for (const ws of set) {
        if (ws.readyState === 1) {
          ws.send(msg);
        }
      }
    }
  }

  function cleanupEphemeral(now = Date.now()): void {
    for (const [uid, p] of livePresence.entries()) {
      if (now - p.lastSeenAt > PRESENCE_TTL_MS) {
        livePresence.delete(uid);
      }
    }
    for (const [invId, inv] of liveInvites.entries()) {
      if (inv.status === 'pending' && now > inv.expiresAt) {
        liveInvites.set(invId, { ...inv, status: 'expired' });
      }
      if (inv.status !== 'pending' && now - inv.createdAt > 120_000) {
        liveInvites.delete(invId);
      }
    }
    // Check timed-out active duels
    for (const duel of liveDuels.values()) {
      if (duel.status === 'active' && now >= duel.endsAt) {
        finalizeDuel(duel, now);
      }
      if (duel.status === 'finished' && duel.endedAt && now - duel.endedAt > 60_000) {
        liveDuels.delete(duel.id);
      }
    }
  }

  function finalizeDuel(duel: ArenaDuelView, now = Date.now()): ArenaDuelView {
    if (duel.status === 'finished') return duel;

    const store = readStore();
    const users = [...(store.users ?? [])];
    const p1Idx = users.findIndex((u) => u.id === duel.p1Id);
    const p2Idx = users.findIndex((u) => u.id === duel.p2Id);

    let winnerId: string | null = null;
    if (duel.p1Hp > duel.p2Hp) winnerId = duel.p1Id;
    else if (duel.p2Hp > duel.p1Hp) winnerId = duel.p2Id;
    const isDraw = winnerId === null;

    const p1Prof = getOrInitProfile(store, duel.p1Id);
    const p2Prof = getOrInitProfile(store, duel.p2Id);

    let rewardBxc = 0;
    let rewardNote = isDraw ? 'draw' : 'no_reward';
    let winnerVault: Record<string, unknown> | null = null;

    if (!isDraw && winnerId) {
      const winnerProf = winnerId === duel.p1Id ? p1Prof : p2Prof;
      const eligibility = checkPairRewardEligibility(
        winnerProf.pairRewards,
        duel.p1Id,
        duel.p2Id,
        now,
        duel.startedAt,
        duel.p1Hits + duel.p2Hits
      );
      rewardNote = eligibility.reason;

      if (eligibility.eligible) {
        rewardBxc = PVP_WIN_REWARD_BXC;
        const wIdx = winnerId === duel.p1Id ? p1Idx : p2Idx;
        if (wIdx !== -1) {
          winnerVault = creditBxcToVault(users[wIdx].vault, rewardBxc);
          users[wIdx] = {
            ...users[wIdx],
            vault: winnerVault,
            updatedAt: new Date(now).toISOString(),
          };
        }
      }

      if (winnerId === duel.p1Id) {
        p1Prof.wins += 1;
        p1Prof.score += PVP_WIN_SCORE;
        p1Prof.pairRewards = eligibility.nextPairMap;
        p2Prof.losses += 1;
      } else {
        p2Prof.wins += 1;
        p2Prof.score += PVP_WIN_SCORE;
        p2Prof.pairRewards = eligibility.nextPairMap;
        p1Prof.losses += 1;
      }
    } else {
      p1Prof.draws += 1;
      p2Prof.draws += 1;
    }

    saveProfile(store, duel.p1Id, p1Prof);
    saveProfile(store, duel.p2Id, p2Prof);

    const winnerUsername =
      winnerId === duel.p1Id ? duel.p1Username : winnerId === duel.p2Id ? duel.p2Username : null;

    const historyRow: ArenaMatchHistoryItem = {
      id: duel.id,
      p1Id: duel.p1Id,
      p1Username: duel.p1Username,
      p2Id: duel.p2Id,
      p2Username: duel.p2Username,
      winnerId,
      winnerUsername,
      isDraw,
      p1Hp: duel.p1Hp,
      p2Hp: duel.p2Hp,
      rewardBxc,
      rewardNote,
      durationSec: Math.max(1, Math.round((now - duel.startedAt) / 1000)),
      createdAt: new Date(now).toISOString(),
    };

    store.users = users;
    store.arenaMatches = [historyRow, ...(store.arenaMatches ?? [])].slice(0, 60);
    writeStore(store);

    const finished: ArenaDuelView = {
      ...duel,
      status: 'finished',
      winnerId,
      rewardBxc,
      rewardNote,
      endedAt: now,
    };
    liveDuels.set(duel.id, finished);

    // Return duelists back to hub coordinates
    const p1Pres = livePresence.get(duel.p1Id);
    if (p1Pres) {
      livePresence.set(duel.p1Id, {
        ...p1Pres,
        x: -10,
        z: 18,
        zone: 'hub',
        status: 'idle',
        duelId: null,
        lastSeenAt: now,
      });
    }
    const p2Pres = livePresence.get(duel.p2Id);
    if (p2Pres) {
      livePresence.set(duel.p2Id, {
        ...p2Pres,
        x: 10,
        z: 18,
        zone: 'hub',
        status: 'idle',
        duelId: null,
        lastSeenAt: now,
      });
    }

    sendWsToUser(duel.p1Id, {
      type: 'duel:ended',
      duel: finished,
      match: historyRow,
      myVault: winnerId === duel.p1Id ? winnerVault : null,
    });
    sendWsToUser(duel.p2Id, {
      type: 'duel:ended',
      duel: finished,
      match: historyRow,
      myVault: winnerId === duel.p2Id ? winnerVault : null,
    });

    return finished;
  }

  function processMove(
    user: ArenaUserLike,
    prof: ArenaStoredProfile,
    rawX: unknown,
    rawZ: unknown,
    rawYaw: unknown,
    rawSpeed: unknown,
    rawWeaponId?: unknown
  ): ArenaPresenceView {
    const now = Date.now();
    const prev = livePresence.get(user.id);
    const activeDuel =
      prev?.duelId && liveDuels.get(prev.duelId)?.status === 'active'
        ? liveDuels.get(prev.duelId)!
        : null;

    let nx = typeof rawX === 'number' && Number.isFinite(rawX) ? rawX : prev?.x ?? 0;
    let nz = typeof rawZ === 'number' && Number.isFinite(rawZ) ? rawZ : prev?.z ?? 18;
    const yaw = typeof rawYaw === 'number' && Number.isFinite(rawYaw) ? rawYaw : prev?.yaw ?? 0;
    const speed =
      typeof rawSpeed === 'number' && Number.isFinite(rawSpeed)
        ? Math.max(0, Math.min(35, rawSpeed))
        : 0;
    const weaponId: ArenaWeaponId = rawWeaponId ? getArenaWeapon(rawWeaponId).id : prev?.weaponId ?? 'pulse-rifle';

    // Anti-teleport speed check (allow transition on duel join/exit)
    if (prev && Boolean(prev.duelId) === Boolean(activeDuel)) {
      const dtSec = Math.max(0.05, (now - prev.lastSeenAt) / 1000);
      const maxDist = Math.max(12, dtSec * 34 + 6);
      const dist = Math.hypot(nx - prev.x, nz - prev.z);
      if (dist > maxDist && dist > 0.001) {
        const scale = maxDist / dist;
        nx = prev.x + (nx - prev.x) * scale;
        nz = prev.z + (nz - prev.z) * scale;
      }
    }

    const clamped = clampWorldPosition(nx, nz, Boolean(activeDuel));
    const zone = resolveZoneAt(clamped.x, clamped.z, Boolean(activeDuel));

    const view: ArenaPresenceView = {
      userId: user.id,
      username: user.username,
      level: getUserLevel(user, prof),
      x: clamped.x,
      y: 0,
      z: clamped.z,
      yaw,
      speed,
      zone,
      status: activeDuel ? 'in_duel' : zone === 'explore' ? 'exploring' : 'idle',
      pvpEnabled: prof.pvpEnabled,
      weaponId,
      duelId: activeDuel?.id ?? null,
      lastSeenAt: now,
    };
    livePresence.set(user.id, view);

    if (activeDuel) {
      if (activeDuel.p1Id === user.id) {
        activeDuel.p1X = clamped.x;
        activeDuel.p1Z = clamped.z;
        activeDuel.p1Yaw = yaw;
      } else if (activeDuel.p2Id === user.id) {
        activeDuel.p2X = clamped.x;
        activeDuel.p2Z = clamped.z;
        activeDuel.p2Yaw = yaw;
      }
    }

    return view;
  }

  function processDuelAction(
    userId: string,
    kind: 'bolt' | 'nova' | 'shield',
    dxRaw?: unknown,
    dzRaw?: unknown,
    weaponIdRaw?: unknown
  ): { ok: boolean; error?: string; duel?: ArenaDuelView; finished?: boolean } {
    const now = Date.now();
    const pres = livePresence.get(userId);
    if (!pres?.duelId) {
      return { ok: false, error: 'Aktif bir 1v1 düelloda değilsin.' };
    }
    const duel = liveDuels.get(pres.duelId);
    if (!duel || duel.status !== 'active') {
      return { ok: false, error: 'Düello sona ermiş.' };
    }
    if (now >= duel.endsAt) {
      const fin = finalizeDuel(duel, now);
      return { ok: true, duel: fin, finished: true };
    }

    const isP1 = duel.p1Id === userId;
    const isP2 = duel.p2Id === userId;
    if (!isP1 && !isP2) return { ok: false, error: 'Bu düellonun katılımcısı değilsin.' };

    const myX = isP1 ? duel.p1X : duel.p2X;
    const myZ = isP1 ? duel.p1Z : duel.p2Z;
    const opX = isP1 ? duel.p2X : duel.p1X;
    const opZ = isP1 ? duel.p2Z : duel.p1Z;
    const opId = isP1 ? duel.p2Id : duel.p1Id;
    const opShieldActive = (isP1 ? duel.p2ShieldUntil : duel.p1ShieldUntil) > now;

    if (kind === 'shield') {
      const last = isP1 ? duel.p1LastShieldAt : duel.p2LastShieldAt;
      if (now - last < 4500) return { ok: false, error: 'Kalkan bekleme süresinde.' };
      if (isP1) {
        duel.p1LastShieldAt = now;
        duel.p1ShieldUntil = now + 1800;
      } else {
        duel.p2LastShieldAt = now;
        duel.p2ShieldUntil = now + 1800;
      }
      duel.events = [
        ...duel.events.slice(-14),
        {
          id: `ev_${crypto.randomBytes(4).toString('hex')}`,
          kind: 'shield',
          actorId: userId,
          x: myX,
          y: 1.2,
          z: myZ,
          color: '#38bdf8',
          at: now,
        },
      ];
    } else if (kind === 'nova') {
      const last = isP1 ? duel.p1LastNovaAt : duel.p2LastNovaAt;
      if (now - last < 3200) return { ok: false, error: 'Arc Nova bekleme süresinde.' };
      if (isP1) duel.p1LastNovaAt = now;
      else duel.p2LastNovaAt = now;

      duel.events = [
        ...duel.events.slice(-14),
        {
          id: `ev_${crypto.randomBytes(4).toString('hex')}`,
          kind: 'nova',
          actorId: userId,
          x: myX,
          y: 0.4,
          z: myZ,
          color: '#c084fc',
          at: now,
        },
      ];

      const dist = Math.hypot(opX - myX, opZ - myZ);
      if (dist <= 9.5) {
        const dmg = opShieldActive ? 7 : 24;
        if (isP1) {
          duel.p2Hp = Math.max(0, duel.p2Hp - dmg);
          duel.p1Hits += 1;
        } else {
          duel.p1Hp = Math.max(0, duel.p1Hp - dmg);
          duel.p2Hits += 1;
        }
        duel.events.push({
          id: `ev_${crypto.randomBytes(4).toString('hex')}`,
          kind: 'hit',
          actorId: userId,
          targetId: opId,
          x: opX,
          y: 1.3,
          z: opZ,
          damage: dmg,
          color: '#fbbf24',
          at: now,
        });
      }
    } else if (kind === 'bolt') {
      const weapon = getArenaWeapon(weaponIdRaw ?? pres.weaponId);
      const last = isP1 ? duel.p1LastShotAt : duel.p2LastShotAt;
      if (now - last < weapon.cooldownMs) {
        return { ok: false, error: `${weapon.name.tr} bekleme süresinde.` };
      }
      if (isP1) duel.p1LastShotAt = now;
      else duel.p2LastShotAt = now;

      let dx = typeof dxRaw === 'number' && Number.isFinite(dxRaw) ? dxRaw : Math.sin(isP1 ? duel.p1Yaw : duel.p2Yaw);
      let dz = typeof dzRaw === 'number' && Number.isFinite(dzRaw) ? dzRaw : Math.cos(isP1 ? duel.p1Yaw : duel.p2Yaw);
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

      const shotEvents: ArenaCombatEvent[] = resolved.rays.map((ray) => ({
        id: `ev_${crypto.randomBytes(4).toString('hex')}`,
        kind: 'bolt',
        weaponId: weapon.id,
        actorId: userId,
        x: myX,
        y: 1.25,
        z: myZ,
        dx: ray.dx,
        dz: ray.dz,
        color: weapon.color,
        at: now,
      }));
      duel.events = [...duel.events, ...shotEvents].slice(-16);

      if (resolved.totalDamage > 0) {
        if (isP1) {
          duel.p2Hp = Math.max(0, duel.p2Hp - resolved.totalDamage);
          duel.p1Hits += resolved.hitCount;
        } else {
          duel.p1Hp = Math.max(0, duel.p1Hp - resolved.totalDamage);
          duel.p2Hits += resolved.hitCount;
        }
        duel.events.push({
          id: `ev_${crypto.randomBytes(4).toString('hex')}`,
          kind: 'hit',
          weaponId: weapon.id,
          actorId: userId,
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

    if (duel.p1Hp <= 0 || duel.p2Hp <= 0) {
      const fin = finalizeDuel(duel, now);
      return { ok: true, duel: fin, finished: true };
    }

    sendWsToUser(duel.p1Id, { type: 'duel:update', duel });
    sendWsToUser(duel.p2Id, { type: 'duel:update', duel });
    return { ok: true, duel, finished: false };
  }

  // --- REST API ENDPOINTS ---

  // Public + authenticated arena state (also supports guests exploring safely)
  app.get('/api/arena/state', (req, res) => {
    cleanupEphemeral();
    const store = readStore();
    const token = extractBearerToken(req) || extractCookieToken(req);
    const session = token ? store.userSessions?.[token] : undefined;
    const validUser =
      session && session.expiresAt > Date.now()
        ? (store.users ?? []).find((u) => u.id === session.userId) ?? null
        : null;

    const players = Array.from(livePresence.values());
    const recentMatches = (store.arenaMatches ?? []).slice(0, 15);

    if (!validUser) {
      res.json({
        authenticated: false,
        wsAvailable: true,
        players,
        onlineCount: players.length,
        recentMatches,
        profile: null,
        exploreCooldowns: {},
        pendingInvites: [],
        activeDuel: null,
      });
      return;
    }

    const prof = getOrInitProfile(store, validUser.id);
    const pres = livePresence.get(validUser.id);
    const pendingInvites = Array.from(liveInvites.values()).filter(
      (i) => i.status === 'pending' && (i.recipientId === validUser.id || i.senderId === validUser.id)
    );
    const activeDuel =
      pres?.duelId && liveDuels.get(pres.duelId)?.status === 'active'
        ? liveDuels.get(pres.duelId)!
        : null;

    res.json({
      authenticated: true,
      wsAvailable: true,
      bxc: extractVaultBxcSafe(validUser.vault),
      players,
      onlineCount: players.length,
      recentMatches,
      profile: buildProfileSummary(validUser, prof),
      exploreCooldowns: store.arenaExploreClaims?.[validUser.id] ?? {},
      pendingInvites,
      activeDuel,
    });
  });

  // Embed-ready wallet & BXC balance endpoint for external sites integrating BURXK Hub
  app.get('/api/arena/balance', requireUser, (req, res) => {
    const session = (req as Request & { userSession?: { userId: string } }).userSession!;
    const store = readStore();
    const user = (store.users ?? []).find((u) => u.id === session.userId);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const prof = getOrInitProfile(store, user.id);
    res.json({
      userId: user.id,
      username: user.username,
      bxc: extractVaultBxcSafe(user.vault),
      level: getUserLevel(user, prof),
      arena: buildProfileSummary(user, prof),
    });
  });

  app.post('/api/arena/heartbeat', requireUser, (req, res) => {
    const r = req as Request & { userSession?: { userId: string }; usedCookieAuth?: boolean };
    if (r.usedCookieAuth && !isTrustedCookieMutation(req)) {
      res.status(403).json({ error: 'Untrusted mutation origin.' });
      return;
    }
    cleanupEphemeral();
    const store = readStore();
    const user = (store.users ?? []).find((u) => u.id === r.userSession!.userId);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const prof = getOrInitProfile(store, user.id);
    const view = processMove(
      user,
      prof,
      req.body?.x,
      req.body?.z,
      req.body?.yaw,
      req.body?.speed,
      req.body?.weaponId
    );
    const players = Array.from(livePresence.values());
    const pendingInvites = Array.from(liveInvites.values()).filter(
      (i) => i.status === 'pending' && (i.recipientId === user.id || i.senderId === user.id)
    );
    const activeDuel =
      view.duelId && liveDuels.get(view.duelId)?.status === 'active'
        ? liveDuels.get(view.duelId)!
        : null;

    res.json({
      me: view,
      players,
      onlineCount: players.length,
      pendingInvites,
      activeDuel,
      bxc: extractVaultBxcSafe(user.vault),
    });
  });

  app.put('/api/arena/settings', requireUser, (req, res) => {
    const r = req as Request & { userSession?: { userId: string }; usedCookieAuth?: boolean };
    if (r.usedCookieAuth && !isTrustedCookieMutation(req)) {
      res.status(403).json({ error: 'Untrusted mutation origin.' });
      return;
    }
    const store = readStore();
    const user = (store.users ?? []).find((u) => u.id === r.userSession!.userId);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const prof = getOrInitProfile(store, user.id);
    prof.pvpEnabled = Boolean(req.body?.pvpEnabled);
    saveProfile(store, user.id, prof);
    writeStore(store);

    const pres = livePresence.get(user.id);
    if (pres) {
      livePresence.set(user.id, { ...pres, pvpEnabled: prof.pvpEnabled });
    }
    res.json({ ok: true, pvpEnabled: prof.pvpEnabled, profile: buildProfileSummary(user, prof) });
  });

  app.post('/api/arena/afk-verify', requireUser, (req, res) => {
    const r = req as Request & { userSession?: { userId: string }; usedCookieAuth?: boolean };
    if (r.usedCookieAuth && !isTrustedCookieMutation(req)) {
      res.status(403).json({ error: 'Untrusted mutation origin.' });
      return;
    }
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    const store = readStore();
    const user = (store.users ?? []).find((u) => u.id === r.userSession!.userId);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const prof = getOrInitProfile(store, user.id);
    if (!prof.afkChallengeCode || prof.afkChallengeCode !== code) {
      res.status(400).json({ error: 'Doğrulama sembolü eşleşmedi.' });
      return;
    }
    prof.afkChallengeCode = null;
    prof.afkChallengeExpiresAt = 0;
    prof.afkClaimsSinceVerify = 0;
    saveProfile(store, user.id, prof);
    writeStore(store);
    res.json({ ok: true, profile: buildProfileSummary(user, prof) });
  });

  app.post('/api/arena/afk-claim', requireUser, (req, res) => {
    const r = req as Request & { userSession?: { userId: string }; usedCookieAuth?: boolean };
    if (r.usedCookieAuth && !isTrustedCookieMutation(req)) {
      res.status(403).json({ error: 'Untrusted mutation origin.' });
      return;
    }
    const now = Date.now();
    const store = readStore();
    const users = [...(store.users ?? [])];
    const uIdx = users.findIndex((u) => u.id === r.userSession!.userId);
    if (uIdx === -1) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const user = users[uIdx];
    const prof = getOrInitProfile(store, user.id);
    const view = processMove(user, prof, req.body?.x, req.body?.z, req.body?.yaw, req.body?.speed);

    if (view.duelId || !isInsideAfkZone(view.x, view.z)) {
      res.status(400).json({ error: 'AFK ödülü için AFK bölgesinde beklemelisin.' });
      return;
    }
    if (prof.afkChallengeCode && prof.afkChallengeExpiresAt > now) {
      res.status(403).json({
        error: 'Bot koruması: devam etmek için doğrulama sembolünü seç.',
        code: 'BOT_CHECK',
        challengeCode: prof.afkChallengeCode,
      });
      return;
    }
    if (now - prof.lastAfkClaimAt < AFK_INTERVAL_MS - 350) {
      res.status(429).json({
        error: 'AFK ödül aralığı henüz dolmadı.',
        nextAt: prof.lastAfkClaimAt + AFK_INTERVAL_MS,
      });
      return;
    }
    if (prof.afkBxcToday >= AFK_DAILY_LIMIT_BXC) {
      res.status(429).json({
        error: `Günlük AFK kazanç limitine ulaştın (${AFK_DAILY_LIMIT_BXC} BXC).`,
        code: 'DAILY_LIMIT',
      });
      return;
    }

    const credit = Math.min(AFK_REWARD_BXC, AFK_DAILY_LIMIT_BXC - prof.afkBxcToday);
    const nextVault = creditBxcToVault(user.vault, credit);
    users[uIdx] = { ...user, vault: nextVault, updatedAt: new Date(now).toISOString() };

    prof.afkBxcToday += credit;
    prof.lastAfkClaimAt = now;
    prof.afkClaimsSinceVerify += 1;
    if (prof.afkClaimsSinceVerify >= AFK_CHALLENGE_EVERY_CLAIMS) {
      const pick =
        ARENA_CHALLENGE_GLYPHS[crypto.randomInt(0, ARENA_CHALLENGE_GLYPHS.length)];
      prof.afkChallengeCode = pick.code;
      prof.afkChallengeExpiresAt = now + 300_000;
    }

    store.users = users;
    saveProfile(store, user.id, prof);
    writeStore(store);

    res.json({
      ok: true,
      credited: credit,
      bxc: extractVaultBxcSafe(nextVault),
      myVault: nextVault,
      profile: buildProfileSummary(users[uIdx], prof),
    });
  });

  app.post('/api/arena/explore-claim', requireUser, (req, res) => {
    const r = req as Request & { userSession?: { userId: string }; usedCookieAuth?: boolean };
    if (r.usedCookieAuth && !isTrustedCookieMutation(req)) {
      res.status(403).json({ error: 'Untrusted mutation origin.' });
      return;
    }
    const nodeId = typeof req.body?.nodeId === 'string' ? req.body.nodeId.trim() : '';
    const node = EXPLORE_NODES.find((n) => n.id === nodeId);
    if (!node) {
      res.status(404).json({ error: 'Keşif noktası bulunamadı.' });
      return;
    }

    const now = Date.now();
    const store = readStore();
    const users = [...(store.users ?? [])];
    const uIdx = users.findIndex((u) => u.id === r.userSession!.userId);
    if (uIdx === -1) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const user = users[uIdx];
    const prof = getOrInitProfile(store, user.id);
    const view = processMove(user, prof, req.body?.x, req.body?.z, req.body?.yaw, req.body?.speed);

    const dist = Math.hypot(view.x - node.x, view.z - node.z);
    if (dist > node.radius + 3.5) {
      res.status(400).json({ error: 'Keşif noktasının içine yaklaşmalısın.' });
      return;
    }

    const claimsByUser = { ...(store.arenaExploreClaims ?? {}) };
    const userNodes = { ...(claimsByUser[user.id] ?? {}) };
    const prevClaimAt = userNodes[node.id] ?? 0;
    if (now - prevClaimAt < EXPLORE_COOLDOWN_MS) {
      res.status(429).json({
        error: 'Bu keşif noktası henüz yeniden aktifleşmedi.',
        cooldownUntil: prevClaimAt + EXPLORE_COOLDOWN_MS,
      });
      return;
    }

    const nextVault = creditBxcToVault(user.vault, EXPLORE_REWARD_BXC);
    users[uIdx] = { ...user, vault: nextVault, updatedAt: new Date(now).toISOString() };
    prof.score += EXPLORE_REWARD_SCORE;
    prof.explorations += 1;
    userNodes[node.id] = now;
    claimsByUser[user.id] = userNodes;

    store.users = users;
    store.arenaExploreClaims = claimsByUser;
    saveProfile(store, user.id, prof);
    writeStore(store);

    res.json({
      ok: true,
      nodeId: node.id,
      credited: EXPLORE_REWARD_BXC,
      scoreAdded: EXPLORE_REWARD_SCORE,
      cooldownUntil: now + EXPLORE_COOLDOWN_MS,
      bxc: extractVaultBxcSafe(nextVault),
      myVault: nextVault,
      exploreCooldowns: userNodes,
      profile: buildProfileSummary(users[uIdx], prof),
    });
  });

  app.post('/api/arena/duel/invite', requireUser, (req, res) => {
    const r = req as Request & { userSession?: { userId: string }; usedCookieAuth?: boolean };
    if (r.usedCookieAuth && !isTrustedCookieMutation(req)) {
      res.status(403).json({ error: 'Untrusted mutation origin.' });
      return;
    }
    cleanupEphemeral();
    const myId = r.userSession!.userId;
    const targetUserId = typeof req.body?.targetUserId === 'string' ? req.body.targetUserId.trim() : '';
    if (!targetUserId || targetUserId === myId) {
      res.status(400).json({ error: 'Geçersiz rakip seçimi.' });
      return;
    }

    const store = readStore();
    const me = (store.users ?? []).find((u) => u.id === myId);
    const target = (store.users ?? []).find((u) => u.id === targetUserId);
    if (!me || !target) {
      res.status(404).json({ error: 'Oyuncu bulunamadı.' });
      return;
    }

    const targetPres = livePresence.get(targetUserId);
    if (!targetPres || Date.now() - targetPres.lastSeenAt > PRESENCE_TTL_MS) {
      res.status(409).json({ error: 'Oyuncu şu anda 3D Arena içinde çevrim içi değil.' });
      return;
    }
    const targetProf = getOrInitProfile(store, targetUserId);
    if (!targetProf.pvpEnabled) {
      res.status(403).json({ error: 'Bu oyuncu PvP davetlerini kapatmış.' });
      return;
    }

    const myPres = livePresence.get(myId);
    if (myPres?.duelId || targetPres.duelId) {
      res.status(409).json({ error: 'Oyunculardan biri şu anda başka bir düelloda.' });
      return;
    }

    const alreadyPending = Array.from(liveInvites.values()).some(
      (i) =>
        i.status === 'pending' &&
        ((i.senderId === myId && i.recipientId === targetUserId) ||
          (i.senderId === targetUserId && i.recipientId === myId))
    );
    if (alreadyPending) {
      res.status(409).json({ error: 'Zaten bekleyen bir düello daveti var.' });
      return;
    }

    const myProf = getOrInitProfile(store, myId);
    const now = Date.now();
    const invite: ArenaInviteView = {
      id: `inv_${crypto.randomBytes(8).toString('hex')}`,
      senderId: myId,
      senderUsername: me.username,
      senderLevel: getUserLevel(me, myProf),
      recipientId: targetUserId,
      recipientUsername: target.username,
      status: 'pending',
      duelId: null,
      createdAt: now,
      expiresAt: now + INVITE_TTL_MS,
    };
    liveInvites.set(invite.id, invite);
    sendWsToUser(targetUserId, { type: 'invite:received', invite });
    res.status(201).json({ ok: true, invite });
  });

  app.post('/api/arena/duel/respond', requireUser, (req, res) => {
    const r = req as Request & { userSession?: { userId: string }; usedCookieAuth?: boolean };
    if (r.usedCookieAuth && !isTrustedCookieMutation(req)) {
      res.status(403).json({ error: 'Untrusted mutation origin.' });
      return;
    }
    cleanupEphemeral();
    const myId = r.userSession!.userId;
    const inviteId = typeof req.body?.inviteId === 'string' ? req.body.inviteId.trim() : '';
    const accept = Boolean(req.body?.accept);

    const invite = liveInvites.get(inviteId);
    if (!invite || invite.status !== 'pending') {
      res.status(404).json({ error: 'Düello daveti bulunamadı veya süresi doldu.' });
      return;
    }
    if (invite.recipientId !== myId && invite.senderId !== myId) {
      res.status(403).json({ error: 'Bu davet üzerinde yetkin yok.' });
      return;
    }
    if (!accept) {
      liveInvites.set(invite.id, { ...invite, status: 'declined' });
      sendWsToUser(invite.senderId, { type: 'invite:declined', inviteId: invite.id });
      res.json({ ok: true, accepted: false });
      return;
    }
    if (invite.recipientId !== myId) {
      res.status(400).json({ error: 'Daveti yalnızca davet edilen oyuncu kabul edebilir.' });
      return;
    }

    const p1Pres = livePresence.get(invite.senderId);
    const p2Pres = livePresence.get(invite.recipientId);
    if (p1Pres?.duelId || p2Pres?.duelId) {
      res.status(409).json({ error: 'Oyunculardan biri zaten başka bir düelloda.' });
      return;
    }

    const now = Date.now();
    const duelId = `duel_${crypto.randomBytes(8).toString('hex')}`;
    const duel: ArenaDuelView = {
      id: duelId,
      p1Id: invite.senderId,
      p1Username: invite.senderUsername,
      p2Id: invite.recipientId,
      p2Username: invite.recipientUsername,
      p1Hp: PVP_MAX_HP,
      p2Hp: PVP_MAX_HP,
      p1X: DUEL_ARENA_CENTER.x - 16,
      p1Z: DUEL_ARENA_CENTER.z,
      p1Yaw: Math.PI / 2,
      p2X: DUEL_ARENA_CENTER.x + 16,
      p2Z: DUEL_ARENA_CENTER.z,
      p2Yaw: -Math.PI / 2,
      p1ShieldUntil: 0,
      p2ShieldUntil: 0,
      p1LastShotAt: 0,
      p2LastShotAt: 0,
      p1LastNovaAt: 0,
      p2LastNovaAt: 0,
      p1LastShieldAt: 0,
      p2LastShieldAt: 0,
      p1Hits: 0,
      p2Hits: 0,
      events: [],
      status: 'active',
      winnerId: null,
      rewardBxc: 0,
      rewardNote: '',
      startedAt: now,
      endsAt: now + PVP_DURATION_MS,
      endedAt: null,
    };

    liveDuels.set(duelId, duel);
    liveInvites.set(invite.id, { ...invite, status: 'accepted', duelId });

    if (p1Pres) {
      livePresence.set(invite.senderId, {
        ...p1Pres,
        x: duel.p1X,
        z: duel.p1Z,
        yaw: duel.p1Yaw,
        zone: 'duel',
        status: 'in_duel',
        duelId,
        lastSeenAt: now,
      });
    }
    if (p2Pres) {
      livePresence.set(invite.recipientId, {
        ...p2Pres,
        x: duel.p2X,
        z: duel.p2Z,
        yaw: duel.p2Yaw,
        zone: 'duel',
        status: 'in_duel',
        duelId,
        lastSeenAt: now,
      });
    }

    sendWsToUser(duel.p1Id, { type: 'duel:started', duel });
    sendWsToUser(duel.p2Id, { type: 'duel:started', duel });
    res.json({ ok: true, accepted: true, duel });
  });

  app.post('/api/arena/duel/action', requireUser, (req, res) => {
    const r = req as Request & { userSession?: { userId: string }; usedCookieAuth?: boolean };
    if (r.usedCookieAuth && !isTrustedCookieMutation(req)) {
      res.status(403).json({ error: 'Untrusted mutation origin.' });
      return;
    }
    const kindRaw = req.body?.kind;
    if (kindRaw !== 'bolt' && kindRaw !== 'nova' && kindRaw !== 'shield') {
      res.status(400).json({ error: 'Geçersiz düello hamlesi.' });
      return;
    }
    const result = processDuelAction(
      r.userSession!.userId,
      kindRaw,
      req.body?.dx,
      req.body?.dz,
      req.body?.weaponId
    );
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  // --- WEBSOCKET REAL-TIME MULTIPLAYER SERVER ---
  function attachWebSocket(httpServer: HttpServer): void {
    const wss = new WebSocketServer({ noServer: true });

    httpServer.on('upgrade', (request, socket, head) => {
      const reqUrl = request.url || '';
      if (!reqUrl.startsWith('/ws/arena')) return;

      const parsedUrl = new URL(reqUrl, 'http://localhost');
      const queryToken = parsedUrl.searchParams.get('token');
      const fakeReq = { headers: request.headers } as unknown as Request;
      const cookieToken = extractCookieToken(fakeReq);
      const token = queryToken || cookieToken;

      const store = readStore();
      const session = token ? store.userSessions?.[token] : undefined;
      if (!session || session.expiresAt <= Date.now()) {
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
        socket.destroy();
        return;
      }

      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, session.userId);
      });
    });

    wss.on('connection', (ws: WebSocket, userId: string) => {
      if (!wsSocketsByUser.has(userId)) {
        wsSocketsByUser.set(userId, new Set());
      }
      wsSocketsByUser.get(userId)!.add(ws);

      const store = readStore();
      const user = (store.users ?? []).find((u) => u.id === userId);
      if (user) {
        const prof = getOrInitProfile(store, userId);
        processMove(user, prof, 0, 18, 0, 0);
        ws.send(
          JSON.stringify({
            type: 'world:state',
            players: Array.from(livePresence.values()),
          })
        );
      }

      ws.on('message', (raw) => {
        try {
          const msg = JSON.parse(String(raw)) as {
            type?: string;
            x?: number;
            z?: number;
            yaw?: number;
            speed?: number;
            weaponId?: ArenaWeaponId;
            kind?: 'bolt' | 'nova' | 'shield';
            dx?: number;
            dz?: number;
          };
          if (msg.type === 'move') {
            const st = readStore();
            const u = (st.users ?? []).find((item) => item.id === userId);
            if (!u) return;
            const prof = getOrInitProfile(st, userId);
            processMove(u, prof, msg.x, msg.z, msg.yaw, msg.speed, msg.weaponId);
          } else if (
            msg.type === 'duel:action' &&
            (msg.kind === 'bolt' || msg.kind === 'nova' || msg.kind === 'shield')
          ) {
            processDuelAction(userId, msg.kind, msg.dx, msg.dz, msg.weaponId);
          }
        } catch {
          // Ignore malformed WS frames
        }
      });

      ws.on('close', () => {
        const set = wsSocketsByUser.get(userId);
        if (set) {
          set.delete(ws);
          if (set.size === 0) {
            wsSocketsByUser.delete(userId);
          }
        }
      });
    });

    // Periodic 10Hz real-time world & duel snapshot broadcast
    setInterval(() => {
      cleanupEphemeral();
      if (wsSocketsByUser.size === 0) return;
      broadcastWs({
        type: 'world:state',
        players: Array.from(livePresence.values()),
      });
      for (const duel of liveDuels.values()) {
        if (duel.status === 'active') {
          sendWsToUser(duel.p1Id, { type: 'duel:update', duel });
          sendWsToUser(duel.p2Id, { type: 'duel:update', duel });
        }
      }
    }, 100);
  }

  return { attachWebSocket };
}

export function createArenaRandomId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}
