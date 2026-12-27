import type { Language } from '../data/content.ts';

export type ArenaZoneId = 'hub' | 'afk' | 'explore' | 'duel';
export type ArenaPlayerStatus = 'idle' | 'exploring' | 'in_duel';

export const WORLD_RADIUS = 108;
export const DUEL_ARENA_CENTER = { x: 0, z: 260 } as const;
export const DUEL_ARENA_RADIUS = 30;

export const AFK_INTERVAL_MS = 5000;
export const AFK_REWARD_BXC = 2;
export const AFK_DAILY_LIMIT_BXC = 120;
export const AFK_CHALLENGE_EVERY_CLAIMS = 10;

export const EXPLORE_REWARD_BXC = 1;
export const EXPLORE_REWARD_SCORE = 15;
export const EXPLORE_COOLDOWN_MS = 180_000; // 3 minutes

export const PVP_WIN_REWARD_BXC = 50;
export const PVP_WIN_SCORE = 100;
export const PVP_DURATION_MS = 75_000;
export const PVP_MAX_HP = 100;
export const PVP_PAIR_DAILY_REWARD_CAP = 2;
export const PVP_PAIR_COOLDOWN_MS = 90_000;
export const PVP_MIN_MATCH_MS = 6_000;
export const PVP_MIN_TOTAL_HITS = 2;

export const PRESENCE_TTL_MS = 22_000;
export const INVITE_TTL_MS = 35_000;

export interface AfkZoneDef {
  id: string;
  name: Record<Language, string>;
  x: number;
  z: number;
  radius: number;
  accent: string;
}

export const AFK_ZONES: AfkZoneDef[] = [
  {
    id: 'afk-horizon',
    name: { tr: 'Kuzey Ufuk AFK Terası', en: 'North Horizon AFK Lounge' },
    x: -40,
    z: -34,
    radius: 14.5,
    accent: '#f59e0b',
  },
  {
    id: 'afk-reactor',
    name: { tr: 'Güney Reaktör AFK Meydanı', en: 'South Reactor AFK Plaza' },
    x: 40,
    z: 34,
    radius: 14.5,
    accent: '#fbbf24',
  },
];

export interface ExploreNodeDef {
  id: string;
  name: Record<Language, string>;
  subtitle: Record<Language, string>;
  x: number;
  z: number;
  radius: number;
  accent: string;
  kind: 'spire' | 'relay' | 'cryo' | 'arch' | 'hangar' | 'monolith';
}

export const EXPLORE_NODES: ExploreNodeDef[] = [
  {
    id: 'node-spire',
    name: { tr: 'Kuantum Sinyal Kulesi', en: 'Quantum Signal Spire' },
    subtitle: { tr: 'Yüksek atmosferik röle tepesi', en: 'High atmospheric relay spire' },
    x: 0,
    z: -72,
    radius: 11,
    accent: '#38bdf8',
    kind: 'spire',
  },
  {
    id: 'node-relay',
    name: { tr: 'Siber Röle Köprüsü', en: 'Cyber Relay Viaduct' },
    subtitle: { tr: 'Batı yağmur kanalı gözlem platformu', en: 'West rain canal observation deck' },
    x: -70,
    z: 10,
    radius: 11,
    accent: '#818cf8',
    kind: 'relay',
  },
  {
    id: 'node-cryo',
    name: { tr: 'Kriyo Reaktör Havuzu', en: 'Cryo Reactor Basin' },
    subtitle: { tr: 'Doğu soğutma türbini kompleksi', en: 'East cooling turbine complex' },
    x: 70,
    z: -14,
    radius: 11,
    accent: '#22d3ee',
    kind: 'cryo',
  },
  {
    id: 'node-arch',
    name: { tr: 'Takımyıldız Kemeri', en: 'Constellation Arch' },
    subtitle: { tr: 'Güneybatı kozmik geçit kemeri', en: 'Southwest cosmic gateway arch' },
    x: -26,
    z: 68,
    radius: 11,
    accent: '#c084fc',
    kind: 'arch',
  },
  {
    id: 'node-hangar',
    name: { tr: 'Sıfır-G Hangar Rıhtımı', en: 'Zero-G Hangar Berth' },
    subtitle: { tr: 'Güneydoğu önleyici gemi iskelesi', en: 'Southeast interceptor dock' },
    x: 58,
    z: -62,
    radius: 11,
    accent: '#34d399',
    kind: 'hangar',
  },
  {
    id: 'node-monolith',
    name: { tr: 'Merkez Anıt Platosu', en: 'Central Monolith Terrace' },
    subtitle: { tr: 'BURXK kurucu veri taşı', en: 'BURXK founder data monolith' },
    x: -60,
    z: -60,
    radius: 11,
    accent: '#f472b6',
    kind: 'monolith',
  },
];

export const ARENA_CHALLENGE_GLYPHS = [
  { code: 'SOLARIS', label: { tr: 'Güneş Mührü', en: 'Solar Seal' } },
  { code: 'KUVARS', label: { tr: 'Kuvars Kristali', en: 'Quartz Crystal' } },
  { code: 'NEBULA', label: { tr: 'Nebula Halkası', en: 'Nebula Ring' } },
  { code: 'KUANTUM', label: { tr: 'Kuantum Prizması', en: 'Quantum Prism' } },
] as const;

export type ArenaWeaponId = 'pulse-rifle' | 'scatter-blaster' | 'rail-lance' | 'vortex-orb';

export interface ArenaWeaponDef {
  id: ArenaWeaponId;
  slot: number;
  name: Record<Language, string>;
  role: Record<Language, string>;
  color: string;
  cooldownMs: number;
  range: number;
  damage: number;
  shieldDamage: number;
  hitRadius: number;
  pellets: number;
  spreadRad: number;
  projectileSpeed: number;
}

export const ARENA_WEAPONS: ArenaWeaponDef[] = [
  {
    id: 'pulse-rifle',
    slot: 1,
    name: { tr: 'Kuantum Nabız Tüfeği', en: 'Quantum Pulse Rifle' },
    role: { tr: 'Hızlı seri plazma atışı', en: 'Rapid precision plasma fire' },
    color: '#22d3ee',
    cooldownMs: 340,
    range: 40,
    damage: 17,
    shieldDamage: 5,
    hitRadius: 2.35,
    pellets: 1,
    spreadRad: 0,
    projectileSpeed: 64,
  },
  {
    id: 'scatter-blaster',
    slot: 2,
    name: { tr: 'Süpernova Saçıcı', en: 'Nova Scatter Cannon' },
    role: { tr: 'Yakın menzil 3’lü enerji yayı', en: 'Close-range triple arc spread' },
    color: '#f59e0b',
    cooldownMs: 680,
    range: 19,
    damage: 9,
    shieldDamage: 3,
    hitRadius: 2.1,
    pellets: 3,
    spreadRad: 0.16,
    projectileSpeed: 54,
  },
  {
    id: 'rail-lance',
    slot: 3,
    name: { tr: 'Hiper-Ray Mızrağı', en: 'Hyper-Rail Lance' },
    role: { tr: 'Uzun menzil delici kalkan kırıcı', en: 'Long-range shield-piercing rail' },
    color: '#c084fc',
    cooldownMs: 1120,
    range: 54,
    damage: 30,
    shieldDamage: 11,
    hitRadius: 1.95,
    pellets: 1,
    spreadRad: 0,
    projectileSpeed: 105,
  },
  {
    id: 'vortex-orb',
    slot: 4,
    name: { tr: 'Plazma Girdap Topu', en: 'Vortex Orb Launcher' },
    role: { tr: 'Geniş alan etkili girdap küresi', en: 'Wide blast energy sphere' },
    color: '#34d399',
    cooldownMs: 860,
    range: 32,
    damage: 22,
    shieldDamage: 8,
    hitRadius: 3.4,
    pellets: 1,
    spreadRad: 0,
    projectileSpeed: 42,
  },
];

export function getArenaWeapon(raw: unknown): ArenaWeaponDef {
  return ARENA_WEAPONS.find((w) => w.id === raw) ?? ARENA_WEAPONS[0];
}

export interface ArenaPresenceView {
  userId: string;
  username: string;
  level: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  zone: ArenaZoneId;
  status: ArenaPlayerStatus;
  pvpEnabled: boolean;
  weaponId?: ArenaWeaponId;
  duelId: string | null;
  lastSeenAt: number;
}

export interface ArenaProfileSummary {
  userId: string;
  username: string;
  pvpEnabled: boolean;
  score: number;
  level: number;
  wins: number;
  losses: number;
  draws: number;
  explorations: number;
  afkBxcToday: number;
  afkDailyLimit: number;
  afkChallengeCode: string | null;
  lastAfkClaimAt: number;
}

export interface ArenaInviteView {
  id: string;
  senderId: string;
  senderUsername: string;
  senderLevel: number;
  recipientId: string;
  recipientUsername: string;
  status: 'pending' | 'accepted' | 'declined' | 'expired';
  duelId: string | null;
  createdAt: number;
  expiresAt: number;
}

export interface ArenaCombatEvent {
  id: string;
  kind: 'bolt' | 'nova' | 'shield' | 'hit';
  weaponId?: ArenaWeaponId;
  actorId: string;
  x: number;
  y: number;
  z: number;
  dx?: number;
  dz?: number;
  targetId?: string;
  damage?: number;
  color: string;
  at: number;
}

export interface ArenaDuelView {
  id: string;
  p1Id: string;
  p1Username: string;
  p2Id: string;
  p2Username: string;
  p1Hp: number;
  p2Hp: number;
  p1X: number;
  p1Z: number;
  p1Yaw: number;
  p2X: number;
  p2Z: number;
  p2Yaw: number;
  p1ShieldUntil: number;
  p2ShieldUntil: number;
  p1LastShotAt: number;
  p2LastShotAt: number;
  p1LastNovaAt: number;
  p2LastNovaAt: number;
  p1LastShieldAt: number;
  p2LastShieldAt: number;
  p1Hits: number;
  p2Hits: number;
  events: ArenaCombatEvent[];
  status: 'active' | 'finished';
  winnerId: string | null;
  rewardBxc: number;
  rewardNote: string;
  startedAt: number;
  endsAt: number;
  endedAt: number | null;
}

export interface ArenaMatchHistoryItem {
  id: string;
  p1Id: string;
  p1Username: string;
  p2Id: string;
  p2Username: string;
  winnerId: string | null;
  winnerUsername: string | null;
  isDraw: boolean;
  p1Hp: number;
  p2Hp: number;
  rewardBxc: number;
  rewardNote: string;
  durationSec: number;
  createdAt: string;
}

export interface PairRewardEntry {
  day: string;
  count: number;
  lastRewardAt: number;
}

export function getTodayUtcKey(now = Date.now()): string {
  const d = new Date(now);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
    d.getUTCDate()
  ).padStart(2, '0')}`;
}

export function computeArenaLevel(score: number, vaultLevel = 1): number {
  const xpLevel = Math.max(1, 1 + Math.floor(Math.max(0, score) / 120));
  return Math.max(xpLevel, vaultLevel);
}

export function isInsideAfkZone(x: number, z: number): AfkZoneDef | null {
  for (const zone of AFK_ZONES) {
    const dx = x - zone.x;
    const dz = z - zone.z;
    if (dx * dx + dz * dz <= zone.radius * zone.radius) {
      return zone;
    }
  }
  return null;
}

export function findNearbyExploreNode(x: number, z: number): ExploreNodeDef | null {
  for (const node of EXPLORE_NODES) {
    const dx = x - node.x;
    const dz = z - node.z;
    if (dx * dx + dz * dz <= node.radius * node.radius) {
      return node;
    }
  }
  return null;
}

export function resolveZoneAt(x: number, z: number, inDuel: boolean): ArenaZoneId {
  if (inDuel) return 'duel';
  if (isInsideAfkZone(x, z)) return 'afk';
  if (findNearbyExploreNode(x, z)) return 'explore';
  return 'hub';
}

export function clampWorldPosition(
  x: number,
  z: number,
  inDuel: boolean
): { x: number; z: number } {
  if (inDuel) {
    const dx = x - DUEL_ARENA_CENTER.x;
    const dz = z - DUEL_ARENA_CENTER.z;
    const dist = Math.hypot(dx, dz);
    if (dist > DUEL_ARENA_RADIUS - 1.5 && dist > 0.0001) {
      const s = (DUEL_ARENA_RADIUS - 1.5) / dist;
      return {
        x: DUEL_ARENA_CENTER.x + dx * s,
        z: DUEL_ARENA_CENTER.z + dz * s,
      };
    }
    return { x, z };
  }

  const dist = Math.hypot(x, z);
  if (dist > WORLD_RADIUS && dist > 0.0001) {
    const s = WORLD_RADIUS / dist;
    return { x: x * s, z: z * s };
  }
  return { x, z };
}

export function buildPairKey(a: string, b: string): string {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

export function extractVaultBxcSafe(rawVault: Record<string, unknown> | null | undefined): number {
  const v = rawVault?.bxc;
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 44;
}

export function creditBxcToVault(
  existingVault: Record<string, unknown> | null | undefined,
  deltaBxc: number
): Record<string, unknown> {
  const base =
    existingVault && typeof existingVault === 'object' && !Array.isArray(existingVault)
      ? { ...existingVault }
      : { version: 2, bxc: 44 };
  const currentBxc = extractVaultBxcSafe(base);
  const nextBxc = Math.min(9_999_999, Math.max(0, currentBxc + Math.max(0, Math.floor(deltaBxc))));
  const now = Date.now();
  return {
    ...base,
    version: 2,
    bxc: nextBxc,
    arenaLastCreditAt: now,
    updatedAt: now,
  };
}

export function checkPairRewardEligibility(
  pairMap: Record<string, PairRewardEntry> | undefined,
  p1Id: string,
  p2Id: string,
  now: number,
  matchStartedAt: number,
  totalHits: number
): { eligible: boolean; reason: string; nextPairMap: Record<string, PairRewardEntry> } {
  const today = getTodayUtcKey(now);
  const map: Record<string, PairRewardEntry> = { ...(pairMap ?? {}) };
  // Prune stale days cleanly
  for (const [k, entry] of Object.entries(map)) {
    if (!entry || entry.day !== today) delete map[k];
  }

  if (now - matchStartedAt < PVP_MIN_MATCH_MS || totalHits < PVP_MIN_TOTAL_HITS) {
    return { eligible: false, reason: 'insufficient_combat', nextPairMap: map };
  }

  const key = buildPairKey(p1Id, p2Id);
  const prev = map[key];
  if (prev && prev.day === today) {
    if (prev.count >= PVP_PAIR_DAILY_REWARD_CAP) {
      return { eligible: false, reason: 'pair_daily_cap', nextPairMap: map };
    }
    if (now - prev.lastRewardAt < PVP_PAIR_COOLDOWN_MS) {
      return { eligible: false, reason: 'pair_cooldown', nextPairMap: map };
    }
  }

  map[key] = {
    day: today,
    count: (prev?.count ?? 0) + 1,
    lastRewardAt: now,
  };
  return { eligible: true, reason: 'verified_victory', nextPairMap: map };
}

export function resolveWeaponShotDamage(params: {
  weapon: ArenaWeaponDef;
  myX: number;
  myZ: number;
  dx: number;
  dz: number;
  opX: number;
  opZ: number;
  opShieldActive: boolean;
}): { totalDamage: number; hitCount: number; rays: Array<{ dx: number; dz: number }> } {
  const { weapon, myX, myZ, dx, dz, opX, opZ, opShieldActive } = params;
  const toOpX = opX - myX;
  const toOpZ = opZ - myZ;
  const rays: Array<{ dx: number; dz: number }> = [];
  let totalDamage = 0;
  let hitCount = 0;

  for (let i = 0; i < weapon.pellets; i++) {
    const offset =
      weapon.pellets <= 1
        ? 0
        : (i - (weapon.pellets - 1) / 2) * weapon.spreadRad;
    const cos = Math.cos(offset);
    const sin = Math.sin(offset);
    const rdx = dx * cos - dz * sin;
    const rdz = dx * sin + dz * cos;
    rays.push({ dx: rdx, dz: rdz });

    const proj = toOpX * rdx + toOpZ * rdz;
    if (proj >= 0 && proj <= weapon.range) {
      const perp = Math.abs(toOpX * rdz - toOpZ * rdx);
      if (perp <= weapon.hitRadius) {
        totalDamage += opShieldActive ? weapon.shieldDamage : weapon.damage;
        hitCount += 1;
      }
    }
  }

  return { totalDamage, hitCount, rays };
}

