import {
  COSMETIC_ITEMS,
  getCosmeticById,
  type CosmeticCategory,
  type CursorSkinId,
  type Object3DId,
  type TrailEffectId,
} from '../data/cosmetics';
import type { CosmicThemeMode } from '../data/content';

export type CapsuleType = 'welcome' | 'daily' | 'mission' | 'singularity';
export type MissionId = 'chat' | 'asteroid500' | 'vote';

export interface VaultState {
  version: 2;
  bxc: number;
  /** Item ID -> quantity owned (legacy atm-* IDs preserved safely so nothing is lost) */
  inventory: Record<string, number>;
  capsules: {
    welcome: number;
    mission: number;
    singularity: number;
  };
  lastDailyClaimAt: number; // ms epoch
  equipped: {
    theme: string;
    cursor: string;
    trail: string;
    object3d: string;
    /** Preserved from v1 migrations so nothing is dropped */
    atmosphere?: string;
  };
  shardsFound: string[];
  /** YYYY-MM-DD of current mission day */
  missionDay: string;
  missionsCompleted: MissionId[];
  missionsClaimed: MissionId[];
  /** True once the 1500 BXC BURXK Premium bundle has been purchased */
  premiumUnlocked?: boolean;
  updatedAt: number;
}

const VAULT_STORAGE_KEY = 'burxk_vault_state_v1';
export const DAILY_CAPSULE_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export function getTodayKey(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
    d.getUTCDate()
  ).padStart(2, '0')}`;
}

export function createInitialVault(): VaultState {
  const defaultInv: Record<string, number> = {};
  for (const item of COSMETIC_ITEMS) {
    if (item.isDefault) {
      defaultInv[item.id] = 1;
    }
  }
  return {
    version: 2,
    bxc: 44,
    inventory: defaultInv,
    capsules: {
      welcome: 0,
      mission: 0,
      singularity: 0,
    },
    lastDailyClaimAt: 0,
    equipped: {
      theme: 'theme-deep-space',
      cursor: 'cursor-system',
      trail: 'trail-stardust',
      object3d: 'obj-tesseract',
    },
    shardsFound: [],
    missionDay: getTodayKey(),
    missionsCompleted: [],
    missionsClaimed: [],
    updatedAt: Date.now(),
  };
}

/**
 * Lossless v1 -> v2 migration:
 * - Preserves BXC balance, capsules, shards, missions, timestamps, and owned items.
 * - Preserves legacy `atm-*` inventory keys without dropping them.
 * - Adds default `equipped.object3d = 'obj-tesseract'` if missing.
 */
export function normalizeVault(raw: unknown): VaultState {
  const base = createInitialVault();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as {
    version?: number;
    bxc?: unknown;
    inventory?: unknown;
    capsules?: { welcome?: unknown; mission?: unknown; singularity?: unknown };
    lastDailyClaimAt?: unknown;
    equipped?: {
      theme?: unknown;
      cursor?: unknown;
      trail?: unknown;
      object3d?: unknown;
      atmosphere?: unknown;
    };
    shardsFound?: unknown;
    missionDay?: unknown;
    missionsCompleted?: unknown;
    missionsClaimed?: unknown;
    premiumUnlocked?: unknown;
    updatedAt?: unknown;
  };

  const inv: Record<string, number> = { ...base.inventory };
  if (obj.inventory && typeof obj.inventory === 'object') {
    for (const [key, val] of Object.entries(obj.inventory as Record<string, unknown>)) {
      const validLegacy = key.startsWith('atm-');
      if ((getCosmeticById(key) || validLegacy) && typeof val === 'number' && Number.isFinite(val) && val > 0) {
        inv[key] = Math.min(99, Math.floor(val));
      }
    }
  }

  // Ensure previously equipped theme (e.g. legacy v1 user with quartz) stays owned
  if (typeof obj.equipped?.theme === 'string' && getCosmeticById(obj.equipped.theme) && !inv[obj.equipped.theme]) {
    inv[obj.equipped.theme] = 1;
  }

  const today = getTodayKey();
  const sameDay = obj.missionDay === today;
  const validMissions: MissionId[] = ['chat', 'asteroid500', 'vote'];

  return {
    version: 2,
    bxc:
      typeof obj.bxc === 'number' && Number.isFinite(obj.bxc) && obj.bxc >= 0
        ? Math.min(9_999_999, Math.floor(obj.bxc))
        : base.bxc,
    inventory: inv,
    capsules: {
      welcome:
        typeof obj.capsules?.welcome === 'number' && Number.isFinite(obj.capsules.welcome) && obj.capsules.welcome >= 0
          ? Math.min(999, Math.floor(obj.capsules.welcome))
          : 0,
      mission:
        typeof obj.capsules?.mission === 'number' && Number.isFinite(obj.capsules.mission) && obj.capsules.mission >= 0
          ? Math.min(999, Math.floor(obj.capsules.mission))
          : 0,
      singularity:
        typeof obj.capsules?.singularity === 'number' &&
        Number.isFinite(obj.capsules.singularity) &&
        obj.capsules.singularity >= 0
          ? Math.min(999, Math.floor(obj.capsules.singularity))
          : 0,
    },
    lastDailyClaimAt:
      typeof obj.lastDailyClaimAt === 'number' && Number.isFinite(obj.lastDailyClaimAt)
        ? obj.lastDailyClaimAt
        : 0,
    equipped: {
      theme:
        typeof obj.equipped?.theme === 'string' && inv[obj.equipped.theme]
          ? obj.equipped.theme
          : base.equipped.theme,
      cursor:
        typeof obj.equipped?.cursor === 'string' && inv[obj.equipped.cursor]
          ? obj.equipped.cursor
          : base.equipped.cursor,
      trail:
        typeof obj.equipped?.trail === 'string' && inv[obj.equipped.trail]
          ? obj.equipped.trail
          : base.equipped.trail,
      object3d:
        typeof obj.equipped?.object3d === 'string' && inv[obj.equipped.object3d]
          ? obj.equipped.object3d
          : base.equipped.object3d,
      ...(typeof obj.equipped?.atmosphere === 'string' ? { atmosphere: obj.equipped.atmosphere } : {}),
    },
    shardsFound: Array.isArray(obj.shardsFound)
      ? Array.from(new Set(obj.shardsFound.filter((s): s is string => typeof s === 'string')))
      : [],
    missionDay: today,
    missionsCompleted:
      sameDay && Array.isArray(obj.missionsCompleted)
        ? Array.from(
            new Set(
              obj.missionsCompleted.filter((m): m is MissionId => validMissions.includes(m as MissionId))
            )
          )
        : [],
    missionsClaimed:
      sameDay && Array.isArray(obj.missionsClaimed)
        ? Array.from(
            new Set(
              obj.missionsClaimed.filter((m): m is MissionId => validMissions.includes(m as MissionId))
            )
          )
        : [],
    premiumUnlocked: Boolean(
      obj.premiumUnlocked ||
        (inv['theme-burxk-obsidian'] && inv['obj-burxk-monolith'])
    ),
    updatedAt:
      typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
        ? obj.updatedAt
        : Date.now(),
  };
}

export function loadVault(): VaultState {
  try {
    const raw = window.localStorage.getItem(VAULT_STORAGE_KEY);
    if (!raw) return createInitialVault();
    return normalizeVault(JSON.parse(raw));
  } catch {
    return createInitialVault();
  }
}

export function saveVault(state: VaultState): void {
  try {
    window.localStorage.setItem(
      VAULT_STORAGE_KEY,
      JSON.stringify({ ...state, version: 2, updatedAt: Date.now() })
    );
  } catch {
    // Ignore storage failures
  }
}

export function getEquippedValues(state: VaultState): {
  themeMode: CosmicThemeMode;
  cursorSkin: CursorSkinId;
  trailEffect: TrailEffectId;
  object3d: Object3DId;
} {
  const themeItem = getCosmeticById(state.equipped.theme);
  const cursorItem = getCosmeticById(state.equipped.cursor);
  const trailItem = getCosmeticById(state.equipped.trail);
  const objItem = getCosmeticById(state.equipped.object3d);

  return {
    themeMode: (themeItem?.value as CosmicThemeMode) ?? 'deep-space',
    cursorSkin: (cursorItem?.value as CursorSkinId) ?? 'system',
    trailEffect: (trailItem?.value as TrailEffectId) ?? 'stardust',
    object3d: (objItem?.value as Object3DId) ?? 'tesseract',
  };
}

export function equipVaultItem(state: VaultState, itemId: string): VaultState {
  const item = getCosmeticById(itemId);
  if (!item || !(state.inventory[itemId] > 0)) return state;
  const cat: CosmeticCategory = item.category;
  return {
    ...state,
    equipped: {
      ...state.equipped,
      [cat]: itemId,
    },
    updatedAt: Date.now(),
  };
}

export function addInventoryItem(state: VaultState, itemId: string): VaultState {
  const prevQty = state.inventory[itemId] ?? 0;
  return {
    ...state,
    inventory: {
      ...state.inventory,
      [itemId]: Math.min(99, prevQty + 1),
    },
    updatedAt: Date.now(),
  };
}

export function removeInventoryItem(state: VaultState, itemId: string): VaultState {
  const item = getCosmeticById(itemId);
  if (!item) return state;
  const qty = state.inventory[itemId] ?? 0;
  if (qty <= 0) return state;
  const isEquipped = state.equipped[item.category] === itemId;
  if (qty === 1 && (item.isDefault || isEquipped)) return state;

  const nextInv = { ...state.inventory };
  if (qty <= 1) {
    delete nextInv[itemId];
  } else {
    nextInv[itemId] = qty - 1;
  }
  return {
    ...state,
    inventory: nextInv,
    updatedAt: Date.now(),
  };
}
