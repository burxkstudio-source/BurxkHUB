import {
  COSMETIC_ITEMS,
  RARITY_ORDER,
  getCosmeticById,
  type CosmeticCategory,
} from '../data/cosmetics.ts';

export type TradeStatus =
  | 'pending'
  | 'countered'
  | 'awaiting_final'
  | 'completed'
  | 'declined'
  | 'cancelled';

export const ACTIVE_TRADE_STATUSES: ReadonlySet<TradeStatus> = new Set([
  'pending',
  'countered',
  'awaiting_final',
]);

export interface TradeRecord {
  id: string;
  senderId: string;
  recipientId: string;
  initiatorId: string;
  senderItems: Record<string, number>;
  recipientItems: Record<string, number>;
  senderConfirmed: boolean;
  recipientConfirmed: boolean;
  status: TradeStatus;
  note: string;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface TradeBlockRecord {
  blockerId: string;
  blockedId: string;
  createdAt: string;
}

export interface TradeReportRecord {
  id: string;
  reporterId: string;
  reportedUserId: string;
  tradeId: string | null;
  reason: string;
  details: string;
  status: 'open' | 'reviewed';
  createdAt: string;
}

export interface TradeUserSummary {
  id: string;
  username: string;
  verified: boolean;
  isDeveloper: boolean;
  tradeEnabled: boolean;
  level: number;
  collectionValue: number;
  totalItems: number;
  tradeableCount: number;
  completedTrades: number;
  tradeableInventory: Record<string, number>;
  lockedItems: Record<string, number>;
  categoryCounts: Record<CosmeticCategory, number>;
  topRarities: string[];
  matchScore: number;
  levelDiff: number;
  complementaryForMe: number;
  complementaryForThem: number;
  lastLoginAt: string | null;
}

export interface EnrichedTradeOffer extends TradeRecord {
  senderUsername: string;
  senderVerified: boolean;
  senderIsDeveloper: boolean;
  senderLevel: number;
  recipientUsername: string;
  recipientVerified: boolean;
  recipientIsDeveloper: boolean;
  recipientLevel: number;
}

const DEFAULT_EQUIPPED_BY_CAT: Record<CosmeticCategory, string> = {
  theme: 'theme-deep-space',
  cursor: 'cursor-system',
  trail: 'trail-stardust',
  object3d: 'obj-tesseract',
};

/**
 * Only non-default, non-Premium, non-ShardExclusive items can be traded.
 */
export function isItemTradeable(itemId: string): boolean {
  const item = getCosmeticById(itemId);
  if (!item) return false;
  if (item.isDefault) return false;
  if (item.premiumExclusive) return false;
  if (item.shardExclusive) return false;
  if (item.rarity === 'premium') return false;
  return true;
}

export function extractInventoryFromVault(
  vault: Record<string, unknown> | null | undefined
): Record<string, number> {
  const inv: Record<string, number> = {};
  if (!vault || typeof vault !== 'object') return inv;
  const rawInv = vault.inventory;
  if (!rawInv || typeof rawInv !== 'object' || Array.isArray(rawInv)) return inv;
  for (const [id, qty] of Object.entries(rawInv as Record<string, unknown>)) {
    if (getCosmeticById(id) && typeof qty === 'number' && Number.isFinite(qty) && qty > 0) {
      inv[id] = Math.min(99, Math.floor(qty));
    }
  }
  return inv;
}

export function computeUserStatsFromVault(
  vault: Record<string, unknown> | null | undefined,
  completedTrades: number
): {
  level: number;
  collectionValue: number;
  totalItems: number;
  tradeableCount: number;
  tradeableInventory: Record<string, number>;
  categoryCounts: Record<CosmeticCategory, number>;
  topRarities: string[];
} {
  const inv = extractInventoryFromVault(vault);
  const tradeableInventory: Record<string, number> = {};
  const categoryCounts: Record<CosmeticCategory, number> = {
    theme: 0,
    cursor: 0,
    trail: 0,
    object3d: 0,
  };
  let collectionValue = 0;
  let totalItems = 0;
  let tradeableCount = 0;
  const ownedRarities = new Set<string>();

  for (const [id, qty] of Object.entries(inv)) {
    const item = getCosmeticById(id);
    if (!item || qty <= 0) continue;
    totalItems += qty;
    collectionValue += Math.max(0, item.basePrice) * qty;
    categoryCounts[item.category] += qty;
    if (!item.isDefault) {
      ownedRarities.add(item.rarity);
    }
    if (isItemTradeable(id)) {
      tradeableInventory[id] = qty;
      tradeableCount += qty;
    }
  }

  const shardsArr = Array.isArray(vault?.shardsFound) ? vault.shardsFound.length : 0;
  const xp =
    Math.floor(collectionValue * 0.45) +
    Object.keys(inv).length * 40 +
    shardsArr * 60 +
    completedTrades * 140;
  const level = Math.max(1, Math.min(99, Math.floor(Math.sqrt(xp / 45)) + 1));

  const topRarities = Array.from(ownedRarities)
    .sort((a, b) => (RARITY_ORDER[b as keyof typeof RARITY_ORDER] ?? 0) - (RARITY_ORDER[a as keyof typeof RARITY_ORDER] ?? 0))
    .slice(0, 3);

  return {
    level,
    collectionValue,
    totalItems,
    tradeableCount,
    tradeableInventory,
    categoryCounts,
    topRarities,
  };
}

export function computeLockedItemsForUser(
  userId: string,
  trades: TradeRecord[],
  excludeTradeId?: string
): Record<string, number> {
  const locked: Record<string, number> = {};
  for (const tr of trades) {
    if (excludeTradeId && tr.id === excludeTradeId) continue;
    if (!ACTIVE_TRADE_STATUSES.has(tr.status)) continue;
    const map =
      tr.senderId === userId
        ? tr.senderItems
        : tr.recipientId === userId
          ? tr.recipientItems
          : null;
    if (!map) continue;
    for (const [itemId, qty] of Object.entries(map)) {
      if (qty > 0) {
        locked[itemId] = (locked[itemId] ?? 0) + qty;
      }
    }
  }
  return locked;
}

export function sanitizeItemSelection(raw: unknown): Record<string, number> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out: Record<string, number> = {};
  const entries = Object.entries(raw as Record<string, unknown>);
  if (entries.length > 8) return null;
  for (const [id, qtyRaw] of entries) {
    if (typeof qtyRaw !== 'number' || !Number.isFinite(qtyRaw) || qtyRaw <= 0) continue;
    if (!isItemTradeable(id)) return null;
    out[id] = Math.min(10, Math.floor(qtyRaw));
  }
  return out;
}

export function validateAvailability(
  selection: Record<string, number>,
  tradeableInventory: Record<string, number>,
  lockedItems: Record<string, number>
): { ok: boolean; error?: string } {
  for (const [id, qty] of Object.entries(selection)) {
    if (!isItemTradeable(id)) {
      return { ok: false, error: `Item "${id}" cannot be traded.` };
    }
    const owned = tradeableInventory[id] ?? 0;
    const locked = lockedItems[id] ?? 0;
    const available = Math.max(0, owned - locked);
    if (qty > available) {
      const item = getCosmeticById(id);
      const label = item?.name.tr ?? id;
      return {
        ok: false,
        error: `"${label}" için kullanılabilir adet yetersiz (Mevcut: ${available}, İstenen: ${qty}).`,
      };
    }
  }
  return { ok: true };
}

export function computeTradeMatch(
  me: {
    level: number;
    collectionValue: number;
    tradeableInventory: Record<string, number>;
  },
  other: {
    level: number;
    collectionValue: number;
    tradeEnabled: boolean;
    tradeableInventory: Record<string, number>;
  }
): {
  matchScore: number;
  levelDiff: number;
  complementaryForMe: number;
  complementaryForThem: number;
} {
  const levelDiff = Math.abs(me.level - other.level);
  const levelScore = Math.max(0, 40 - levelDiff * 7);

  const valMax = Math.max(200, me.collectionValue, other.collectionValue);
  const valDiffRatio = Math.abs(me.collectionValue - other.collectionValue) / valMax;
  const valueScore = Math.max(0, Math.round((1 - valDiffRatio) * 25));

  let complementaryForMe = 0;
  for (const [id, qty] of Object.entries(other.tradeableInventory)) {
    if (qty > 0 && !(me.tradeableInventory[id] > 0)) {
      complementaryForMe++;
    }
  }
  let complementaryForThem = 0;
  for (const [id, qty] of Object.entries(me.tradeableInventory)) {
    if (qty > 0 && !(other.tradeableInventory[id] > 0)) {
      complementaryForThem++;
    }
  }

  const swapPotential = Math.min(25, complementaryForMe * 5 + complementaryForThem * 3);
  const activeBonus = other.tradeEnabled ? 10 : -15;
  const matchScore = Math.max(5, Math.min(100, Math.round(levelScore + valueScore + swapPotential + activeBonus)));

  return {
    matchScore,
    levelDiff,
    complementaryForMe,
    complementaryForThem,
  };
}

/**
 * Applies an atomic swap to a vault object cleanly, ensuring defaults remain
 * and any equipped item whose count reaches 0 resets to that category's default.
 */
export function applySwapToVault(
  rawVault: Record<string, unknown> | null | undefined,
  outgoing: Record<string, number>,
  incoming: Record<string, number>
): Record<string, unknown> {
  const base =
    rawVault && typeof rawVault === 'object' && !Array.isArray(rawVault)
      ? { ...rawVault }
      : {};
  const nextInv: Record<string, number> = extractInventoryFromVault(base);
  for (const item of COSMETIC_ITEMS) {
    if (item.isDefault && !(nextInv[item.id] > 0)) {
      nextInv[item.id] = 1;
    }
  }

  for (const [id, qty] of Object.entries(outgoing)) {
    const current = nextInv[id] ?? 0;
    const rem = Math.max(0, current - qty);
    if (rem <= 0) {
      delete nextInv[id];
    } else {
      nextInv[id] = rem;
    }
  }

  for (const [id, qty] of Object.entries(incoming)) {
    nextInv[id] = Math.min(99, (nextInv[id] ?? 0) + qty);
  }

  const rawEquipped =
    base.equipped && typeof base.equipped === 'object' && !Array.isArray(base.equipped)
      ? { ...(base.equipped as Record<string, unknown>) }
      : {};

  for (const cat of ['theme', 'cursor', 'trail', 'object3d'] as CosmeticCategory[]) {
    const eqId = rawEquipped[cat];
    if (typeof eqId !== 'string' || !(nextInv[eqId] > 0)) {
      rawEquipped[cat] = DEFAULT_EQUIPPED_BY_CAT[cat];
    }
  }

  return {
    ...base,
    version: 2,
    bxc: typeof base.bxc === 'number' && Number.isFinite(base.bxc) ? base.bxc : 44,
    inventory: nextInv,
    equipped: rawEquipped,
    updatedAt: Date.now(),
  };
}
