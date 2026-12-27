import {
  extractCookieToken,
  extractEdgeBearerToken,
  isTrustedCookieMutation,
  jsonResponse,
  verifyUserSessionToken,
  type D1DatabaseLike,
  type PagesContext,
} from '../../../src/shared/cfBackend.ts';
import {
  ACTIVE_TRADE_STATUSES,
  applySwapToVault,
  computeLockedItemsForUser,
  computeTradeMatch,
  computeUserStatsFromVault,
  sanitizeItemSelection,
  validateAvailability,
  type EnrichedTradeOffer,
  type TradeRecord,
  type TradeStatus,
  type TradeUserSummary,
} from '../../../src/shared/tradeLogic.ts';

interface D1UserRow {
  id: string;
  username: string;
  verified: number;
  is_developer: number;
  vault_json: string | null;
  last_login_at: string | null;
}

interface D1TradeProfileRow {
  user_id: string;
  trade_enabled: number;
  completed_trades: number;
  updated_at: string;
}

interface D1TradeRow {
  id: string;
  sender_id: string;
  recipient_id: string;
  initiator_id: string;
  sender_items_json: string;
  recipient_items_json: string;
  sender_confirmed: number;
  recipient_confirmed: number;
  status: string;
  note: string;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

interface D1BlockRow {
  blocker_id: string;
  blocked_id: string;
}

let schemaReadyPromise: Promise<void> | null = null;

async function ensureTradeTables(db: D1DatabaseLike): Promise<void> {
  if (!schemaReadyPromise) {
    schemaReadyPromise = (async () => {
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS burxk_trade_profiles (
            user_id TEXT PRIMARY KEY,
            trade_enabled INTEGER NOT NULL DEFAULT 1,
            completed_trades INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL
          )`
        )
        .run();
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS burxk_trades (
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
          )`
        )
        .run();
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS burxk_trade_blocks (
            blocker_id TEXT NOT NULL,
            blocked_id TEXT NOT NULL,
            created_at TEXT NOT NULL,
            PRIMARY KEY (blocker_id, blocked_id)
          )`
        )
        .run();
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS burxk_trade_reports (
            id TEXT PRIMARY KEY,
            reporter_id TEXT NOT NULL,
            reported_user_id TEXT NOT NULL,
            trade_id TEXT,
            reason TEXT NOT NULL,
            details TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'open',
            created_at TEXT NOT NULL
          )`
        )
        .run();
    })().catch((err) => {
      schemaReadyPromise = null;
      throw err;
    });
  }
  await schemaReadyPromise;
}

function parseVaultObject(raw: string | null | undefined): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function parseItemsJson(raw: string | null | undefined): Record<string, number> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        out[k] = Math.floor(v);
      }
    }
    return out;
  } catch {
    return {};
  }
}

function toTradeRecord(row: D1TradeRow): TradeRecord {
  return {
    id: row.id,
    senderId: row.sender_id,
    recipientId: row.recipient_id,
    initiatorId: row.initiator_id,
    senderItems: parseItemsJson(row.sender_items_json),
    recipientItems: parseItemsJson(row.recipient_items_json),
    senderConfirmed: Boolean(row.sender_confirmed),
    recipientConfirmed: Boolean(row.recipient_confirmed),
    status: (row.status as TradeStatus) || 'pending',
    note: row.note || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    completedAt: row.completed_at,
  };
}

async function parseJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const parsed = await request.json();
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

async function getUserActiveTrades(db: D1DatabaseLike, userId: string): Promise<TradeRecord[]> {
  const res = await db
    .prepare(
      `SELECT * FROM burxk_trades
       WHERE (sender_id = ? OR recipient_id = ?)
         AND status IN ('pending', 'countered', 'awaiting_final')`
    )
    .bind(userId, userId)
    .all<D1TradeRow>();
  return (res.results ?? []).map(toTradeRecord);
}

async function isBlockedBetween(db: D1DatabaseLike, a: string, b: string): Promise<boolean> {
  const row = await db
    .prepare(
      `SELECT blocker_id FROM burxk_trade_blocks
       WHERE (blocker_id = ? AND blocked_id = ?)
          OR (blocker_id = ? AND blocked_id = ?)
       LIMIT 1`
    )
    .bind(a, b, b, a)
    .first<{ blocker_id: string }>();
  return Boolean(row);
}

async function getOrCreateProfile(
  db: D1DatabaseLike,
  userId: string
): Promise<{ tradeEnabled: boolean; completedTrades: number }> {
  const row = await db
    .prepare('SELECT user_id, trade_enabled, completed_trades FROM burxk_trade_profiles WHERE user_id = ? LIMIT 1')
    .bind(userId)
    .first<D1TradeProfileRow>();
  if (row) {
    return {
      tradeEnabled: Boolean(row.trade_enabled),
      completedTrades: Math.max(0, Number(row.completed_trades) || 0),
    };
  }
  const now = new Date().toISOString();
  await db
    .prepare(
      'INSERT OR IGNORE INTO burxk_trade_profiles (user_id, trade_enabled, completed_trades, updated_at) VALUES (?, 1, 0, ?)'
    )
    .bind(userId, now)
    .run();
  return { tradeEnabled: true, completedTrades: 0 };
}

export async function onRequest(
  context: PagesContext<{ route?: string[] | string }>
): Promise<Response> {
  const { request, env, params } = context;
  const method = request.method.toUpperCase();
  const segments = Array.isArray(params.route)
    ? params.route
    : typeof params.route === 'string' && params.route
      ? params.route.split('/').filter(Boolean)
      : [];
  const [head, tail, action] = segments;

  if (!env.BURXK_DB) {
    return jsonResponse({ error: 'BURXK_DB binding is required for BURXK Trade.' }, 503);
  }

  const bearerToken = extractEdgeBearerToken(request);
  const cookieToken = bearerToken ? null : extractCookieToken(request);
  const session = await verifyUserSessionToken(bearerToken || cookieToken, env);
  if (!session) {
    return jsonResponse({ error: 'Authentication required.' }, 401);
  }

  if (method !== 'GET' && cookieToken && !isTrustedCookieMutation(request)) {
    return jsonResponse({ error: 'Untrusted mutation origin.' }, 403);
  }

  await ensureTradeTables(env.BURXK_DB);
  const db = env.BURXK_DB;
  const myId = session.userId;

  // --- GET /api/trade/state ---
  if (method === 'GET' && head === 'state' && segments.length === 1) {
    const usersRes = await db
      .prepare('SELECT id, username, verified, is_developer, vault_json, last_login_at FROM burxk_users LIMIT 250')
      .all<D1UserRow>();
    const profilesRes = await db
      .prepare('SELECT user_id, trade_enabled, completed_trades, updated_at FROM burxk_trade_profiles')
      .all<D1TradeProfileRow>();
    const tradesRes = await db
      .prepare('SELECT * FROM burxk_trades ORDER BY updated_at DESC LIMIT 300')
      .all<D1TradeRow>();
    const blocksRes = await db
      .prepare('SELECT blocker_id, blocked_id FROM burxk_trade_blocks WHERE blocker_id = ? OR blocked_id = ?')
      .bind(myId, myId)
      .all<D1BlockRow>();

    const allUsers = usersRes.results ?? [];
    const meRow = allUsers.find((u) => u.id === myId);
    if (!meRow) {
      return jsonResponse({ error: 'User not found.' }, 404);
    }

    const profileMap = new Map<string, D1TradeProfileRow>();
    for (const p of profilesRes.results ?? []) profileMap.set(p.user_id, p);

    const allTrades = (tradesRes.results ?? []).map(toTradeRecord);
    const activeTrades = allTrades.filter((t) => ACTIVE_TRADE_STATUSES.has(t.status));

    const blockedByMe = new Set<string>();
    const hiddenBetween = new Set<string>();
    for (const b of blocksRes.results ?? []) {
      if (b.blocker_id === myId) {
        blockedByMe.add(b.blocked_id);
        hiddenBetween.add(b.blocked_id);
      } else if (b.blocked_id === myId) {
        hiddenBetween.add(b.blocker_id);
      }
    }

    const userLookup = new Map(allUsers.map((u) => [u.id, u]));

    const buildSummary = (u: D1UserRow) => {
      const prof = profileMap.get(u.id);
      const completedTrades = prof ? Math.max(0, Number(prof.completed_trades) || 0) : 0;
      const tradeEnabled = prof ? Boolean(prof.trade_enabled) : true;
      const vaultObj = parseVaultObject(u.vault_json);
      const stats = computeUserStatsFromVault(vaultObj, completedTrades);
      const lockedItems = computeLockedItemsForUser(u.id, activeTrades);
      return {
        row: u,
        tradeEnabled,
        completedTrades,
        stats,
        lockedItems,
      };
    };

    const meData = buildSummary(meRow);
    const meSummary: TradeUserSummary = {
      id: meRow.id,
      username: meRow.username,
      verified: Boolean(meRow.verified),
      isDeveloper: Boolean(meRow.is_developer),
      tradeEnabled: meData.tradeEnabled,
      level: meData.stats.level,
      collectionValue: meData.stats.collectionValue,
      totalItems: meData.stats.totalItems,
      tradeableCount: meData.stats.tradeableCount,
      completedTrades: meData.completedTrades,
      tradeableInventory: meData.stats.tradeableInventory,
      lockedItems: meData.lockedItems,
      categoryCounts: meData.stats.categoryCounts,
      topRarities: meData.stats.topRarities,
      matchScore: 100,
      levelDiff: 0,
      complementaryForMe: 0,
      complementaryForThem: 0,
      lastLoginAt: meRow.last_login_at,
    };

    const partners: TradeUserSummary[] = [];
    const summaryById = new Map<string, TradeUserSummary>([[myId, meSummary]]);

    for (const u of allUsers) {
      if (u.id === myId) continue;
      const d = buildSummary(u);
      const match = computeTradeMatch(
        {
          level: meSummary.level,
          collectionValue: meSummary.collectionValue,
          tradeableInventory: meSummary.tradeableInventory,
        },
        {
          level: d.stats.level,
          collectionValue: d.stats.collectionValue,
          tradeEnabled: d.tradeEnabled,
          tradeableInventory: d.stats.tradeableInventory,
        }
      );
      const summary: TradeUserSummary = {
        id: u.id,
        username: u.username,
        verified: Boolean(u.verified),
        isDeveloper: Boolean(u.is_developer),
        tradeEnabled: d.tradeEnabled,
        level: d.stats.level,
        collectionValue: d.stats.collectionValue,
        totalItems: d.stats.totalItems,
        tradeableCount: d.stats.tradeableCount,
        completedTrades: d.completedTrades,
        tradeableInventory: d.stats.tradeableInventory,
        lockedItems: d.lockedItems,
        categoryCounts: d.stats.categoryCounts,
        topRarities: d.stats.topRarities,
        ...match,
        lastLoginAt: u.last_login_at,
      };
      summaryById.set(u.id, summary);
      if (!hiddenBetween.has(u.id)) {
        partners.push(summary);
      }
    }

    partners.sort((a, b) => {
      if (a.tradeEnabled !== b.tradeEnabled) return a.tradeEnabled ? -1 : 1;
      return b.matchScore - a.matchScore || b.tradeableCount - a.tradeableCount;
    });

    const myOffers: EnrichedTradeOffer[] = allTrades
      .filter((tr) => tr.senderId === myId || tr.recipientId === myId)
      .map((tr) => {
        const s = summaryById.get(tr.senderId);
        const r = summaryById.get(tr.recipientId);
        return {
          ...tr,
          senderUsername: s?.username ?? userLookup.get(tr.senderId)?.username ?? 'unknown',
          senderVerified: s?.verified ?? false,
          senderIsDeveloper: s?.isDeveloper ?? false,
          senderLevel: s?.level ?? 1,
          recipientUsername: r?.username ?? userLookup.get(tr.recipientId)?.username ?? 'unknown',
          recipientVerified: r?.verified ?? false,
          recipientIsDeveloper: r?.isDeveloper ?? false,
          recipientLevel: r?.level ?? 1,
        };
      });

    const blockedUsers = Array.from(blockedByMe)
      .map((id) => ({ id, username: userLookup.get(id)?.username ?? 'user' }));

    return jsonResponse({
      me: meSummary,
      partners,
      offers: myOffers,
      blockedUserIds: Array.from(blockedByMe),
      blockedUsers,
    });
  }

  // --- PUT /api/trade/settings ---
  if (method === 'PUT' && head === 'settings' && segments.length === 1) {
    const body = await parseJsonBody(request);
    if (typeof body?.tradeEnabled !== 'boolean') {
      return jsonResponse({ error: 'tradeEnabled boolean is required.' }, 400);
    }
    await getOrCreateProfile(db, myId);
    const now = new Date().toISOString();
    await db
      .prepare('UPDATE burxk_trade_profiles SET trade_enabled = ?, updated_at = ? WHERE user_id = ?')
      .bind(body.tradeEnabled ? 1 : 0, now, myId)
      .run();
    return jsonResponse({ tradeEnabled: body.tradeEnabled });
  }

  // --- POST /api/trade/offers ---
  if (method === 'POST' && head === 'offers' && segments.length === 1) {
    const body = await parseJsonBody(request);
    const recipientId = typeof body?.recipientId === 'string' ? body.recipientId.trim() : '';
    const senderItems = sanitizeItemSelection(body?.senderItems);
    const recipientItems = sanitizeItemSelection(body?.recipientItems);
    const note = typeof body?.note === 'string' ? body.note.trim().slice(0, 180) : '';

    if (!recipientId || recipientId === myId || !senderItems || !recipientItems) {
      return jsonResponse({ error: 'Geçersiz takas teklifi verisi.' }, 400);
    }
    if (Object.keys(senderItems).length === 0 || Object.keys(recipientItems).length === 0) {
      return jsonResponse(
        { error: 'Her iki taraftan da en az 1 takas edilebilir ürün seçmelisin.' },
        400
      );
    }

    if (await isBlockedBetween(db, myId, recipientId)) {
      return jsonResponse({ error: 'Engelleme nedeniyle bu kullanıcıyla takas yapılamaz.' }, 403);
    }

    const senderRow = await db
      .prepare('SELECT id, username, verified, is_developer, vault_json, last_login_at FROM burxk_users WHERE id = ? LIMIT 1')
      .bind(myId)
      .first<D1UserRow>();
    const recipientRow = await db
      .prepare('SELECT id, username, verified, is_developer, vault_json, last_login_at FROM burxk_users WHERE id = ? LIMIT 1')
      .bind(recipientId)
      .first<D1UserRow>();

    if (!senderRow || !recipientRow) {
      return jsonResponse({ error: 'Kullanıcı bulunamadı.' }, 404);
    }

    const senderProfile = await getOrCreateProfile(db, myId);
    const recipientProfile = await getOrCreateProfile(db, recipientId);

    if (!senderProfile.tradeEnabled) {
      return jsonResponse({ error: 'Önce profilinden takas durumunu Açık yapmalısın.' }, 403);
    }
    if (!recipientProfile.tradeEnabled) {
      return jsonResponse({ error: 'Takası kapalı olan kullanıcılara teklif gönderilemez.' }, 403);
    }

    const senderStats = computeUserStatsFromVault(
      parseVaultObject(senderRow.vault_json),
      senderProfile.completedTrades
    );
    const recipientStats = computeUserStatsFromVault(
      parseVaultObject(recipientRow.vault_json),
      recipientProfile.completedTrades
    );

    const senderActive = await getUserActiveTrades(db, myId);
    const recipientActive = await getUserActiveTrades(db, recipientId);
    const senderLocked = computeLockedItemsForUser(myId, senderActive);
    const recipientLocked = computeLockedItemsForUser(recipientId, recipientActive);

    const sValid = validateAvailability(senderItems, senderStats.tradeableInventory, senderLocked);
    if (!sValid.ok) return jsonResponse({ error: sValid.error }, 400);

    const rValid = validateAvailability(recipientItems, recipientStats.tradeableInventory, recipientLocked);
    if (!rValid.ok) return jsonResponse({ error: rValid.error }, 400);

    const now = new Date().toISOString();
    const id = `tr_${crypto.randomUUID().replace(/-/g, '')}`;

    await db
      .prepare(
        `INSERT INTO burxk_trades
          (id, sender_id, recipient_id, initiator_id, sender_items_json, recipient_items_json,
           sender_confirmed, recipient_confirmed, status, note, created_at, updated_at, completed_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, 0, 'pending', ?, ?, ?, NULL)`
      )
      .bind(
        id,
        myId,
        recipientId,
        myId,
        JSON.stringify(senderItems),
        JSON.stringify(recipientItems),
        note,
        now,
        now
      )
      .run();

    return jsonResponse({ ok: true, tradeId: id }, 201);
  }

  // --- OFFER ACTIONS: /api/trade/offers/:id/(counter|accept|confirm|decline) ---
  if (method === 'POST' && head === 'offers' && tail && action && segments.length === 3) {
    const tradeRow = await db
      .prepare('SELECT * FROM burxk_trades WHERE id = ? LIMIT 1')
      .bind(tail)
      .first<D1TradeRow>();
    if (!tradeRow) {
      return jsonResponse({ error: 'Takas bulunamadı.' }, 404);
    }
    const trade = toTradeRecord(tradeRow);
    if (trade.senderId !== myId && trade.recipientId !== myId) {
      return jsonResponse({ error: 'Bu takasa erişim yetkin yok.' }, 403);
    }
    if (!ACTIVE_TRADE_STATUSES.has(trade.status)) {
      return jsonResponse({ error: 'Bu takas artık aktif değil.' }, 409);
    }

    const otherId = trade.senderId === myId ? trade.recipientId : trade.senderId;

    if (action === 'decline') {
      const nextStatus: TradeStatus =
        trade.initiatorId === myId && trade.status !== 'awaiting_final' ? 'cancelled' : 'declined';
      const now = new Date().toISOString();
      await db
        .prepare('UPDATE burxk_trades SET status = ?, updated_at = ? WHERE id = ? AND status = ?')
        .bind(nextStatus, now, trade.id, trade.status)
        .run();
      return jsonResponse({ ok: true, status: nextStatus });
    }

    if (await isBlockedBetween(db, myId, otherId)) {
      return jsonResponse({ error: 'Engelleme nedeniyle bu takasa devam edilemez.' }, 403);
    }

    if (action === 'counter') {
      const body = await parseJsonBody(request);
      const nextSenderItems = sanitizeItemSelection(body?.senderItems);
      const nextRecipientItems = sanitizeItemSelection(body?.recipientItems);
      const note = typeof body?.note === 'string' ? body.note.trim().slice(0, 180) : trade.note;
      if (
        !nextSenderItems ||
        !nextRecipientItems ||
        Object.keys(nextSenderItems).length === 0 ||
        Object.keys(nextRecipientItems).length === 0
      ) {
        return jsonResponse({ error: 'Karşı teklifte her iki tarafta da ürün olmalıdır.' }, 400);
      }

      const sRow = await db
        .prepare('SELECT id, vault_json FROM burxk_users WHERE id = ? LIMIT 1')
        .bind(trade.senderId)
        .first<D1UserRow>();
      const rRow = await db
        .prepare('SELECT id, vault_json FROM burxk_users WHERE id = ? LIMIT 1')
        .bind(trade.recipientId)
        .first<D1UserRow>();
      if (!sRow || !rRow) return jsonResponse({ error: 'Kullanıcı bulunamadı.' }, 404);

      const sProfile = await getOrCreateProfile(db, trade.senderId);
      const rProfile = await getOrCreateProfile(db, trade.recipientId);
      if (!sProfile.tradeEnabled || !rProfile.tradeEnabled) {
        return jsonResponse({ error: 'Taraflardan birinin takas özelliği kapalı.' }, 403);
      }

      const sStats = computeUserStatsFromVault(parseVaultObject(sRow.vault_json), sProfile.completedTrades);
      const rStats = computeUserStatsFromVault(parseVaultObject(rRow.vault_json), rProfile.completedTrades);
      const sActive = await getUserActiveTrades(db, trade.senderId);
      const rActive = await getUserActiveTrades(db, trade.recipientId);
      const sLocked = computeLockedItemsForUser(trade.senderId, sActive, trade.id);
      const rLocked = computeLockedItemsForUser(trade.recipientId, rActive, trade.id);

      const sv = validateAvailability(nextSenderItems, sStats.tradeableInventory, sLocked);
      if (!sv.ok) return jsonResponse({ error: sv.error }, 400);
      const rv = validateAvailability(nextRecipientItems, rStats.tradeableInventory, rLocked);
      if (!rv.ok) return jsonResponse({ error: rv.error }, 400);

      const now = new Date().toISOString();
      await db
        .prepare(
          `UPDATE burxk_trades
           SET initiator_id = ?, sender_items_json = ?, recipient_items_json = ?,
               sender_confirmed = 0, recipient_confirmed = 0, status = 'countered',
               note = ?, updated_at = ?
           WHERE id = ? AND updated_at = ?`
        )
        .bind(
          myId,
          JSON.stringify(nextSenderItems),
          JSON.stringify(nextRecipientItems),
          note,
          now,
          trade.id,
          trade.updatedAt
        )
        .run();
      return jsonResponse({ ok: true, status: 'countered' });
    }

    if (action === 'accept') {
      if (trade.status !== 'pending' && trade.status !== 'countered') {
        return jsonResponse({ error: 'Takas zaten onay aşamasında.' }, 409);
      }
      if (trade.initiatorId === myId) {
        return jsonResponse({ error: 'Kendi gönderdiğin teklifi karşı taraf kabul etmelidir.' }, 400);
      }
      const now = new Date().toISOString();
      await db
        .prepare(
          `UPDATE burxk_trades
           SET status = 'awaiting_final', sender_confirmed = 0, recipient_confirmed = 0, updated_at = ?
           WHERE id = ? AND updated_at = ?`
        )
        .bind(now, trade.id, trade.updatedAt)
        .run();
      return jsonResponse({ ok: true, status: 'awaiting_final' });
    }

    if (action === 'confirm') {
      if (trade.status !== 'awaiting_final') {
        return jsonResponse({ error: 'Son onay için önce teklifin kabul edilmesi gerekir.' }, 409);
      }
      const nextSenderConf = trade.senderId === myId ? true : trade.senderConfirmed;
      const nextRecipConf = trade.recipientId === myId ? true : trade.recipientConfirmed;
      const now = new Date().toISOString();

      if (!(nextSenderConf && nextRecipConf)) {
        await db
          .prepare(
            `UPDATE burxk_trades
             SET sender_confirmed = ?, recipient_confirmed = ?, updated_at = ?
             WHERE id = ? AND status = 'awaiting_final' AND updated_at = ?`
          )
          .bind(nextSenderConf ? 1 : 0, nextRecipConf ? 1 : 0, now, trade.id, trade.updatedAt)
          .run();
        return jsonResponse({ ok: true, executed: false, status: 'awaiting_final' });
      }

      // BOTH PARTIES CONFIRMED -> ATOMIC SERVER-SIDE INVENTORY SWAP
      const sRow = await db
        .prepare('SELECT id, vault_json FROM burxk_users WHERE id = ? LIMIT 1')
        .bind(trade.senderId)
        .first<D1UserRow>();
      const rRow = await db
        .prepare('SELECT id, vault_json FROM burxk_users WHERE id = ? LIMIT 1')
        .bind(trade.recipientId)
        .first<D1UserRow>();
      if (!sRow || !rRow) {
        return jsonResponse({ error: 'Kullanıcı hesabı bulunamadı.' }, 404);
      }

      const sProfile = await getOrCreateProfile(db, trade.senderId);
      const rProfile = await getOrCreateProfile(db, trade.recipientId);
      const sVaultObj = parseVaultObject(sRow.vault_json);
      const rVaultObj = parseVaultObject(rRow.vault_json);

      const sStats = computeUserStatsFromVault(sVaultObj, sProfile.completedTrades);
      const rStats = computeUserStatsFromVault(rVaultObj, rProfile.completedTrades);
      const sActive = await getUserActiveTrades(db, trade.senderId);
      const rActive = await getUserActiveTrades(db, trade.recipientId);
      const sLocked = computeLockedItemsForUser(trade.senderId, sActive, trade.id);
      const rLocked = computeLockedItemsForUser(trade.recipientId, rActive, trade.id);

      const sv = validateAvailability(trade.senderItems, sStats.tradeableInventory, sLocked);
      if (!sv.ok) return jsonResponse({ error: sv.error }, 409);
      const rv = validateAvailability(trade.recipientItems, rStats.tradeableInventory, rLocked);
      if (!rv.ok) return jsonResponse({ error: rv.error }, 409);

      const nextSenderVault = applySwapToVault(sVaultObj, trade.senderItems, trade.recipientItems);
      const nextRecipVault = applySwapToVault(rVaultObj, trade.recipientItems, trade.senderItems);

      const stmts = [
        db
          .prepare(
            `UPDATE burxk_trades
             SET sender_confirmed = 1, recipient_confirmed = 1, status = 'completed',
                 updated_at = ?, completed_at = ?
             WHERE id = ? AND status = 'awaiting_final' AND updated_at = ?`
          )
          .bind(now, now, trade.id, trade.updatedAt),
        db
          .prepare('UPDATE burxk_users SET vault_json = ?, updated_at = ? WHERE id = ?')
          .bind(JSON.stringify(nextSenderVault), now, trade.senderId),
        db
          .prepare('UPDATE burxk_users SET vault_json = ?, updated_at = ? WHERE id = ?')
          .bind(JSON.stringify(nextRecipVault), now, trade.recipientId),
        db
          .prepare(
            'UPDATE burxk_trade_profiles SET completed_trades = completed_trades + 1, updated_at = ? WHERE user_id IN (?, ?)'
          )
          .bind(now, trade.senderId, trade.recipientId),
      ];

      if (typeof db.batch === 'function') {
        await db.batch(stmts);
      } else {
        for (const s of stmts) await s.run();
      }

      return jsonResponse({
        ok: true,
        executed: true,
        status: 'completed',
        myVault: myId === trade.senderId ? nextSenderVault : nextRecipVault,
      });
    }

    return jsonResponse({ error: 'Unknown trade action.' }, 404);
  }

  // --- POST /api/trade/block ---
  if (method === 'POST' && head === 'block' && segments.length === 1) {
    const body = await parseJsonBody(request);
    const targetUserId = typeof body?.targetUserId === 'string' ? body.targetUserId.trim() : '';
    const blocked = Boolean(body?.blocked);
    if (!targetUserId || targetUserId === myId) {
      return jsonResponse({ error: 'Geçersiz kullanıcı.' }, 400);
    }
    const now = new Date().toISOString();
    if (blocked) {
      await db
        .prepare(
          'INSERT OR IGNORE INTO burxk_trade_blocks (blocker_id, blocked_id, created_at) VALUES (?, ?, ?)'
        )
        .bind(myId, targetUserId, now)
        .run();
      await db
        .prepare(
          `UPDATE burxk_trades
           SET status = 'cancelled', updated_at = ?
           WHERE ((sender_id = ? AND recipient_id = ?) OR (sender_id = ? AND recipient_id = ?))
             AND status IN ('pending', 'countered', 'awaiting_final')`
        )
        .bind(now, myId, targetUserId, targetUserId, myId)
        .run();
    } else {
      await db
        .prepare('DELETE FROM burxk_trade_blocks WHERE blocker_id = ? AND blocked_id = ?')
        .bind(myId, targetUserId)
        .run();
    }
    return jsonResponse({ ok: true, blocked });
  }

  // --- POST /api/trade/report ---
  if (method === 'POST' && head === 'report' && segments.length === 1) {
    const body = await parseJsonBody(request);
    const reportedUserId =
      typeof body?.reportedUserId === 'string' ? body.reportedUserId.trim() : '';
    const tradeId =
      typeof body?.tradeId === 'string' && body.tradeId.trim() ? body.tradeId.trim() : null;
    const reason = typeof body?.reason === 'string' ? body.reason.trim().slice(0, 80) : '';
    const details = typeof body?.details === 'string' ? body.details.trim().slice(0, 600) : '';

    if (!reportedUserId || reportedUserId === myId || !reason) {
      return jsonResponse({ error: 'Şikayet nedeni ve kullanıcı zorunludur.' }, 400);
    }
    const now = new Date().toISOString();
    const id = `rep_${crypto.randomUUID().replace(/-/g, '')}`;
    await db
      .prepare(
        `INSERT INTO burxk_trade_reports
          (id, reporter_id, reported_user_id, trade_id, reason, details, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 'open', ?)`
      )
      .bind(id, myId, reportedUserId, tradeId, reason, details, now)
      .run();
    return jsonResponse({ ok: true, reportId: id }, 201);
  }

  return jsonResponse({ error: 'Trade endpoint not found.' }, 404);
}
