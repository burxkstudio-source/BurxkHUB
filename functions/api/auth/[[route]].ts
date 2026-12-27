import {
  buildUserSessionCookie,
  clearUserSessionCookie,
  constantTimeEqualHex,
  createUserSessionToken,
  extractCookieToken,
  extractEdgeBearerToken,
  generateRecoveryCode,
  hashPasswordEdge,
  isTrustedCookieMutation,
  isValidUsername,
  jsonResponse,
  normalizeRecoveryCode,
  normalizeUsername,
  sanitizeVaultJson,
  sha256Hex,
  verifyUserSessionToken,
  type PagesContext,
  type UserPublicProfile,
} from '../../../src/shared/cfBackend.ts';
import {
  computeLockedItemsForUser,
  extractInventoryFromVault,
  type TradeRecord,
  type TradeStatus,
} from '../../../src/shared/tradeLogic.ts';

interface D1UserRow {
  id: string;
  username: string;
  password_hash: string;
  password_salt: string;
  password_iterations: number;
  recovery_hash: string;
  recovery_salt: string;
  recovery_iterations: number;
  device_hashes: string;
  verified: number;
  is_developer: number;
  vault_json: string | null;
  created_at: string;
  updated_at: string;
  last_login_at: string | null;
}

function toPublicProfile(row: D1UserRow): UserPublicProfile {
  let vault: Record<string, unknown> | null = null;
  if (row.vault_json) {
    try {
      const parsed = JSON.parse(row.vault_json);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        vault = parsed as Record<string, unknown>;
      }
    } catch {
      vault = null;
    }
  }
  return {
    id: row.id,
    username: row.username,
    verified: Boolean(row.verified),
    isDeveloper: Boolean(row.is_developer),
    vault,
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at,
  };
}

function parseDeviceHashes(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string' && x.length >= 32)
      : [];
  } catch {
    return [];
  }
}

async function parseJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const parsed = await request.json();
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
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

  const [head] = segments;

  if (!env.BURXK_DB) {
    return jsonResponse(
      {
        error:
          'BURXK_DB (Cloudflare D1) binding is not configured yet. Please bind BURXK_DB and apply migrations/0001_burxk_users.sql.',
        code: 'D1_MISSING',
      },
      503
    );
  }

  // --- POST /api/auth/register ---
  if (method === 'POST' && head === 'register' && segments.length === 1) {
    const body = await parseJsonBody(request);
    const username = normalizeUsername(body?.username);
    const password = typeof body?.password === 'string' ? body.password : '';
    const deviceToken = typeof body?.deviceToken === 'string' ? body.deviceToken.trim() : '';

    if (!isValidUsername(username)) {
      return jsonResponse(
        { error: 'Username must be 3-24 characters (letters, numbers, _, ., -).' },
        400
      );
    }
    if (password.length < 6 || password.length > 128) {
      return jsonResponse({ error: 'Password must be between 6 and 128 characters.' }, 400);
    }
    if (deviceToken.length < 16 || deviceToken.length > 256) {
      return jsonResponse({ error: 'Valid device token is required.' }, 400);
    }

    const existing = await env.BURXK_DB.prepare(
      'SELECT id FROM burxk_users WHERE username = ? COLLATE NOCASE LIMIT 1'
    )
      .bind(username)
      .first<{ id: string }>();

    if (existing) {
      return jsonResponse({ error: 'Username is already taken.' }, 409);
    }

    const recoveryCode = generateRecoveryCode();
    const recoveryCompact = normalizeRecoveryCode(recoveryCode);
    const passHash = await hashPasswordEdge(password);
    const recHash = await hashPasswordEdge(recoveryCompact);
    const deviceHash = await sha256Hex(deviceToken);
    const now = new Date().toISOString();
    const id = `u_${crypto.randomUUID().replace(/-/g, '')}`;
    const vaultSanitized = sanitizeVaultJson(body?.vault);
    const vaultJson = vaultSanitized ? JSON.stringify(vaultSanitized) : null;

    await env.BURXK_DB.prepare(
      `INSERT INTO burxk_users
        (id, username, password_hash, password_salt, password_iterations,
         recovery_hash, recovery_salt, recovery_iterations,
         device_hashes, verified, is_developer, vault_json, created_at, updated_at, last_login_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?)`
    )
      .bind(
        id,
        username,
        passHash.hash,
        passHash.salt,
        passHash.iterations,
        recHash.hash,
        recHash.salt,
        recHash.iterations,
        JSON.stringify([deviceHash]),
        vaultJson,
        now,
        now,
        now
      )
      .run();

    const token = await createUserSessionToken(id, username, env);
    const user: UserPublicProfile = {
      id,
      username,
      verified: false,
      isDeveloper: false,
      vault: vaultSanitized,
      createdAt: now,
      lastLoginAt: now,
    };

    return jsonResponse(
      { token, user, recoveryCode },
      201,
      { 'Set-Cookie': buildUserSessionCookie(token, request) }
    );
  }

  // --- POST /api/auth/login ---
  if (method === 'POST' && head === 'login' && segments.length === 1) {
    const body = await parseJsonBody(request);
    const username = normalizeUsername(body?.username);
    const password = typeof body?.password === 'string' ? body.password : '';
    const deviceToken = typeof body?.deviceToken === 'string' ? body.deviceToken.trim() : '';

    if (!username || !password || deviceToken.length < 16) {
      return jsonResponse({ error: 'Username, password, and device token are required.' }, 400);
    }

    const row = await env.BURXK_DB.prepare(
      'SELECT * FROM burxk_users WHERE username = ? COLLATE NOCASE LIMIT 1'
    )
      .bind(username)
      .first<D1UserRow>();

    if (!row) {
      return jsonResponse({ error: 'Invalid username or password.' }, 401);
    }

    const candidatePass = await hashPasswordEdge(
      password,
      row.password_salt,
      row.password_iterations || 100_000
    );
    if (!constantTimeEqualHex(candidatePass.hash, row.password_hash)) {
      return jsonResponse({ error: 'Invalid username or password.' }, 401);
    }

    const deviceHash = await sha256Hex(deviceToken);
    const knownDevices = parseDeviceHashes(row.device_hashes);
    if (!knownDevices.includes(deviceHash)) {
      return jsonResponse(
        {
          error:
            'This device is not authorized for this account. Use your 16-character recovery code in "Recover Account".',
          code: 'DEVICE_UNRECOGNIZED',
        },
        403
      );
    }

    const now = new Date().toISOString();
    await env.BURXK_DB.prepare(
      'UPDATE burxk_users SET last_login_at = ?, updated_at = ? WHERE id = ?'
    )
      .bind(now, now, row.id)
      .run();

    const token = await createUserSessionToken(row.id, row.username, env);
    return jsonResponse(
      {
        token,
        user: toPublicProfile({ ...row, last_login_at: now }),
      },
      200,
      { 'Set-Cookie': buildUserSessionCookie(token, request) }
    );
  }

  // --- POST /api/auth/recover ---
  if (method === 'POST' && head === 'recover' && segments.length === 1) {
    const body = await parseJsonBody(request);
    const username = normalizeUsername(body?.username);
    const password = typeof body?.password === 'string' ? body.password : '';
    const recoveryCompact = normalizeRecoveryCode(body?.recoveryCode);
    const deviceToken = typeof body?.deviceToken === 'string' ? body.deviceToken.trim() : '';

    if (!username || !password || recoveryCompact.length !== 16 || deviceToken.length < 16) {
      return jsonResponse(
        { error: 'Username, password, 16-character recovery code, and device token are required.' },
        400
      );
    }

    const row = await env.BURXK_DB.prepare(
      'SELECT * FROM burxk_users WHERE username = ? COLLATE NOCASE LIMIT 1'
    )
      .bind(username)
      .first<D1UserRow>();

    if (!row) {
      return jsonResponse({ error: 'Invalid credentials or recovery code.' }, 401);
    }

    const candidatePass = await hashPasswordEdge(
      password,
      row.password_salt,
      row.password_iterations || 100_000
    );
    const candidateRec = await hashPasswordEdge(
      recoveryCompact,
      row.recovery_salt,
      row.recovery_iterations || 100_000
    );

    if (
      !constantTimeEqualHex(candidatePass.hash, row.password_hash) ||
      !constantTimeEqualHex(candidateRec.hash, row.recovery_hash)
    ) {
      return jsonResponse({ error: 'Invalid credentials or recovery code.' }, 401);
    }

    const deviceHash = await sha256Hex(deviceToken);
    const knownDevices = parseDeviceHashes(row.device_hashes);
    const nextDevices = knownDevices.includes(deviceHash)
      ? knownDevices
      : [...knownDevices.slice(-9), deviceHash];

    const now = new Date().toISOString();
    await env.BURXK_DB.prepare(
      'UPDATE burxk_users SET device_hashes = ?, last_login_at = ?, updated_at = ? WHERE id = ?'
    )
      .bind(JSON.stringify(nextDevices), now, now, row.id)
      .run();

    const token = await createUserSessionToken(row.id, row.username, env);
    return jsonResponse(
      {
        token,
        user: toPublicProfile({ ...row, last_login_at: now }),
      },
      200,
      { 'Set-Cookie': buildUserSessionCookie(token, request) }
    );
  }

  // --- POST /api/auth/logout ---
  if (method === 'POST' && head === 'logout' && segments.length === 1) {
    return jsonResponse(
      { ok: true },
      200,
      { 'Set-Cookie': clearUserSessionCookie(request) }
    );
  }

  // --- Authenticated routes (accept Bearer header OR HttpOnly burxk_session cookie) ---
  const bearerToken = extractEdgeBearerToken(request);
  const cookieToken = bearerToken ? null : extractCookieToken(request);
  const session = await verifyUserSessionToken(bearerToken || cookieToken, env);
  if (!session) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  // --- GET /api/auth/me ---
  if (method === 'GET' && head === 'me' && segments.length === 1) {
    const row = await env.BURXK_DB.prepare('SELECT * FROM burxk_users WHERE id = ? LIMIT 1')
      .bind(session.userId)
      .first<D1UserRow>();
    if (!row) return jsonResponse({ error: 'User not found.' }, 404);
    return jsonResponse({ user: toPublicProfile(row) });
  }

  // --- PUT /api/auth/sync ---
  if (method === 'PUT' && head === 'sync' && segments.length === 1) {
    if (cookieToken && !isTrustedCookieMutation(request)) {
      return jsonResponse({ error: 'Untrusted mutation origin.' }, 403);
    }
    const body = await parseJsonBody(request);
    const vaultSanitized = sanitizeVaultJson(body?.vault);
    if (!vaultSanitized) {
      return jsonResponse({ error: 'Invalid vault payload.' }, 400);
    }
    const existingRow = await env.BURXK_DB.prepare('SELECT * FROM burxk_users WHERE id = ? LIMIT 1')
      .bind(session.userId)
      .first<D1UserRow>();
    if (!existingRow) return jsonResponse({ error: 'User not found.' }, 404);

    if (existingRow.vault_json) {
      try {
        const existingVault = JSON.parse(existingRow.vault_json) as Record<string, unknown>;
        const existingTs = typeof existingVault.updatedAt === 'number' ? existingVault.updatedAt : 0;
        const incomingTs = typeof vaultSanitized.updatedAt === 'number' ? vaultSanitized.updatedAt : 0;
        const existingArenaAt =
          typeof existingVault.arenaLastCreditAt === 'number' ? existingVault.arenaLastCreditAt : 0;
        const incomingArenaAt =
          typeof vaultSanitized.arenaLastCreditAt === 'number' ? vaultSanitized.arenaLastCreditAt : 0;
        if (existingTs > incomingTs || existingArenaAt > incomingArenaAt) {
          return jsonResponse({ user: toPublicProfile(existingRow) });
        }
      } catch {
        // Ignore parse error on legacy vault
      }
    }

    try {
      const activeRes = await env.BURXK_DB.prepare(
        `SELECT id, sender_id, recipient_id, initiator_id, sender_items_json, recipient_items_json,
                sender_confirmed, recipient_confirmed, status, note, created_at, updated_at, completed_at
         FROM burxk_trades
         WHERE (sender_id = ? OR recipient_id = ?)
           AND status IN ('pending', 'countered', 'awaiting_final')`
      )
        .bind(session.userId, session.userId)
        .all<{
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
        }>();
      const mappedTrades: TradeRecord[] = (activeRes.results ?? []).map((t) => ({
        id: t.id,
        senderId: t.sender_id,
        recipientId: t.recipient_id,
        initiatorId: t.initiator_id,
        senderItems: JSON.parse(t.sender_items_json || '{}') as Record<string, number>,
        recipientItems: JSON.parse(t.recipient_items_json || '{}') as Record<string, number>,
        senderConfirmed: Boolean(t.sender_confirmed),
        recipientConfirmed: Boolean(t.recipient_confirmed),
        status: t.status as TradeStatus,
        note: t.note || '',
        createdAt: t.created_at,
        updatedAt: t.updated_at,
        completedAt: t.completed_at,
      }));
      const locked = computeLockedItemsForUser(session.userId, mappedTrades);
      const incomingInv = extractInventoryFromVault(vaultSanitized);
      for (const [lockedItemId, lockedQty] of Object.entries(locked)) {
        if ((incomingInv[lockedItemId] ?? 0) < lockedQty) {
          return jsonResponse(
            {
              error: 'Aktif takasta kilitli olan ürün sayısı azaltılamaz.',
              user: toPublicProfile(existingRow),
            },
            409
          );
        }
      }
    } catch {
      // Trade table may not be initialized before first trade use
    }

    const now = new Date().toISOString();
    await env.BURXK_DB.prepare(
      'UPDATE burxk_users SET vault_json = ?, updated_at = ? WHERE id = ?'
    )
      .bind(JSON.stringify(vaultSanitized), now, session.userId)
      .run();

    const row = await env.BURXK_DB.prepare('SELECT * FROM burxk_users WHERE id = ? LIMIT 1')
      .bind(session.userId)
      .first<D1UserRow>();
    if (!row) return jsonResponse({ error: 'User not found.' }, 404);
    return jsonResponse({ user: toPublicProfile(row) });
  }

  return jsonResponse({ error: 'Auth endpoint not found.' }, 404);
}
