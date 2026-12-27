import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import {
  CHANGELOG_ENTRIES,
  COPY,
  DEFAULT_ROADMAP,
  PROJECTS,
  SOCIAL_LINKS,
  type ChangelogEntry,
  type ProjectItem,
  type RoadmapItem,
  type RoadmapStatus,
} from './src/data/content.ts';
import {
  ACTIVE_TRADE_STATUSES,
  applySwapToVault,
  computeLockedItemsForUser,
  computeTradeMatch,
  computeUserStatsFromVault,
  extractInventoryFromVault,
  sanitizeItemSelection,
  validateAvailability,
  type EnrichedTradeOffer,
  type TradeBlockRecord,
  type TradeRecord,
  type TradeReportRecord,
  type TradeStatus,
  type TradeUserSummary,
} from './src/shared/tradeLogic.ts';
import {
  registerArenaExpress,
  type ArenaStoredProfile,
} from './src/shared/arenaExpress.ts';
import type { ArenaMatchHistoryItem } from './src/shared/arenaLogic.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');
const PORT = Number(process.env.PORT) || 3000;
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

interface AssistantConfig {
  name: string;
  greeting: { tr: string; en: string };
  extraInstructions: string;
}

interface SiteOverrides {
  heroTitle: { tr: string; en: string };
  heroSubtitle: { tr: string; en: string };
  aboutTitle: { tr: string; en: string };
  aboutDescription: { tr: string; en: string };
  studioNotice: { tr: string; en: string };
}

interface AdminAuthRecord {
  salt: string;
  hash: string;
  updatedAt: string;
}

interface StoredUser {
  id: string;
  username: string;
  passwordSalt: string;
  passwordHash: string;
  recoverySalt: string;
  recoveryHash: string;
  deviceHashes: string[];
  verified: boolean;
  isDeveloper: boolean;
  vault: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

interface TradeProfileNode {
  tradeEnabled: boolean;
  completedTrades: number;
  updatedAt: string;
}

interface PersistedStore {
  projects: ProjectItem[];
  changelog: ChangelogEntry[];
  roadmap: RoadmapItem[];
  assistant: AssistantConfig;
  site: SiteOverrides;
  updatedAt: string;
  adminAuth?: AdminAuthRecord;
  users?: StoredUser[];
  userSessions?: Record<string, UserSessionRecord>;
  tradeProfiles?: Record<string, TradeProfileNode>;
  trades?: TradeRecord[];
  tradeBlocks?: TradeBlockRecord[];
  tradeReports?: TradeReportRecord[];
  arenaProfiles?: Record<string, ArenaStoredProfile>;
  arenaExploreClaims?: Record<string, Record<string, number>>;
  arenaMatches?: ArenaMatchHistoryItem[];
}

interface SessionRecord {
  createdAt: number;
  expiresAt: number;
}

interface UserSessionRecord {
  userId: string;
  username: string;
  expiresAt: number;
}

const activeSessions = new Map<string, SessionRecord>();
const USER_SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 365 * 10; // 10 years (stays logged in until logout)
const USER_SESSION_COOKIE_NAME = 'burxk_session';
const USER_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 365 * 10;
const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function isReqHttps(req: Request): boolean {
  const fwd = req.headers['x-forwarded-proto'];
  const proto = Array.isArray(fwd) ? fwd[0] : fwd;
  if (typeof proto === 'string' && proto.split(',')[0].trim().toLowerCase() === 'https') return true;
  return req.secure;
}

function extractCookieTokenNode(req: Request, name = USER_SESSION_COOKIE_NAME): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      const val = part.slice(idx + 1).trim();
      try {
        return val ? decodeURIComponent(val) : null;
      } catch {
        return val || null;
      }
    }
  }
  return null;
}

function setUserSessionCookieNode(req: Request, res: Response, token: string): void {
  const secure = isReqHttps(req) ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${USER_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${USER_SESSION_MAX_AGE_SECONDS}; HttpOnly; SameSite=None; Partitioned${secure}`
  );
}

function clearUserSessionCookieNode(req: Request, res: Response): void {
  const secure = isReqHttps(req) ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${USER_SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=None; Partitioned${secure}`
  );
}

function isTrustedCookieMutationNode(req: Request): boolean {
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (typeof origin === 'string' && typeof host === 'string' && origin && host) {
    try {
      if (new URL(origin).host.toLowerCase() === host.toLowerCase()) return true;
    } catch {
      return false;
    }
  }
  const xrw = req.headers['x-requested-with'];
  return xrw === 'fetch' || xrw === 'XMLHttpRequest';
}

function extractVaultBxcNode(vault: Record<string, unknown> | null | undefined): number {
  const raw = vault?.bxc;
  return typeof raw === 'number' && Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : 44;
}

function sha256HexNode(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

function generateRecoveryCodeNode(): string {
  const bytes = crypto.randomBytes(16);
  let raw = '';
  for (let i = 0; i < 16; i++) {
    raw += RECOVERY_ALPHABET[bytes[i] % RECOVERY_ALPHABET.length];
  }
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}`;
}

function normalizeRecoveryCodeNode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
}

function toPublicUserNode(u: StoredUser) {
  return {
    id: u.id,
    username: u.username,
    verified: Boolean(u.verified),
    isDeveloper: Boolean(u.isDeveloper),
    vault: u.vault,
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt,
  };
}

function sanitizeVaultNode(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  try {
    const str = JSON.stringify(raw);
    if (str.length > 65_000) return null;
    return JSON.parse(str) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function createUserSessionTokenNode(store: PersistedStore, userId: string, username: string): string {
  const now = Date.now();
  const sessions: Record<string, UserSessionRecord> = { ...(store.userSessions ?? {}) };
  for (const [t, rec] of Object.entries(sessions)) {
    if (!rec || rec.expiresAt <= now) delete sessions[t];
  }
  const token = `usr_${crypto.randomBytes(32).toString('hex')}`;
  sessions[token] = { userId, username, expiresAt: now + USER_SESSION_TTL_MS };
  store.userSessions = sessions;
  return token;
}

function requireUser(req: Request, res: Response, next: NextFunction): void {
  const bearerToken = extractBearerToken(req);
  const cookieToken = bearerToken ? null : extractCookieTokenNode(req);
  const token = bearerToken || cookieToken;
  if (!token) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  const store = readStore();
  const sessions = store.userSessions ?? {};
  const session = sessions[token];
  if (!session || session.expiresAt <= Date.now()) {
    if (session) {
      delete sessions[token];
      store.userSessions = sessions;
      writeStore(store);
    }
    res.status(401).json({ error: 'Session expired' });
    return;
  }
  (req as Request & { userSession?: UserSessionRecord; usedCookieAuth?: boolean }).userSession = session;
  (req as Request & { usedCookieAuth?: boolean }).usedCookieAuth = Boolean(cookieToken);
  next();
}

function buildDefaultStore(): PersistedStore {
  return {
    projects: structuredClone(PROJECTS),
    changelog: structuredClone(CHANGELOG_ENTRIES),
    roadmap: structuredClone(DEFAULT_ROADMAP),
    assistant: {
      name: 'Burxk Asistan',
      greeting: {
        tr: 'Merhaba! Ben Burxk Asistan. Projeler, sürümler, kontroller veya BURXK ekosistemi hakkında her şeyi sorabilirsin.',
        en: "Hi! I'm Burxk Assistant. Ask me anything about projects, releases, controls, or the BURXK ecosystem.",
      },
      extraInstructions:
        'Kullanıcılara samimi, net, gereksiz dolgu yapmayan bir dille yanıt ver. Türkçe sorularda Türkçe, İngilizce sorularda İngilizce yanıtla.',
    },
    site: {
      heroTitle: {
        tr: COPY.tr.hero.title,
        en: COPY.en.hero.title,
      },
      heroSubtitle: {
        tr: COPY.tr.hero.subtitle,
        en: COPY.en.hero.subtitle,
      },
      aboutTitle: {
        tr: COPY.tr.about.title,
        en: COPY.en.about.title,
      },
      aboutDescription: {
        tr: COPY.tr.about.description,
        en: COPY.en.about.description,
      },
      studioNotice: {
        tr: '',
        en: '',
      },
    },
    updatedAt: new Date().toISOString(),
  };
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readStore(): PersistedStore {
  ensureDataDir();
  if (!fs.existsSync(STORE_PATH)) {
    const initial = buildDefaultStore();
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedStore>;
    const fallback = buildDefaultStore();
    return {
      projects: Array.isArray(parsed.projects) ? parsed.projects : fallback.projects,
      changelog: Array.isArray(parsed.changelog) ? parsed.changelog : fallback.changelog,
      roadmap: Array.isArray(parsed.roadmap) ? parsed.roadmap : fallback.roadmap,
      assistant:
        parsed.assistant && typeof parsed.assistant === 'object'
          ? {
              name:
                typeof parsed.assistant.name === 'string' && parsed.assistant.name.trim()
                  ? parsed.assistant.name.trim().slice(0, 60)
                  : fallback.assistant.name,
              greeting: {
                tr:
                  typeof parsed.assistant.greeting?.tr === 'string'
                    ? parsed.assistant.greeting.tr.slice(0, 500)
                    : fallback.assistant.greeting.tr,
                en:
                  typeof parsed.assistant.greeting?.en === 'string'
                    ? parsed.assistant.greeting.en.slice(0, 500)
                    : fallback.assistant.greeting.en,
              },
              extraInstructions:
                typeof parsed.assistant.extraInstructions === 'string'
                  ? parsed.assistant.extraInstructions.slice(0, 2000)
                  : fallback.assistant.extraInstructions,
            }
          : fallback.assistant,
      site:
        parsed.site && typeof parsed.site === 'object'
          ? {
              heroTitle: {
                tr:
                  typeof parsed.site.heroTitle?.tr === 'string'
                    ? parsed.site.heroTitle.tr.slice(0, 180)
                    : fallback.site.heroTitle.tr,
                en:
                  typeof parsed.site.heroTitle?.en === 'string'
                    ? parsed.site.heroTitle.en.slice(0, 180)
                    : fallback.site.heroTitle.en,
              },
              heroSubtitle: {
                tr:
                  typeof parsed.site.heroSubtitle?.tr === 'string'
                    ? parsed.site.heroSubtitle.tr.slice(0, 420)
                    : fallback.site.heroSubtitle.tr,
                en:
                  typeof parsed.site.heroSubtitle?.en === 'string'
                    ? parsed.site.heroSubtitle.en.slice(0, 420)
                    : fallback.site.heroSubtitle.en,
              },
              aboutTitle: {
                tr:
                  typeof parsed.site.aboutTitle?.tr === 'string'
                    ? parsed.site.aboutTitle.tr.slice(0, 180)
                    : fallback.site.aboutTitle.tr,
                en:
                  typeof parsed.site.aboutTitle?.en === 'string'
                    ? parsed.site.aboutTitle.en.slice(0, 180)
                    : fallback.site.aboutTitle.en,
              },
              aboutDescription: {
                tr:
                  typeof parsed.site.aboutDescription?.tr === 'string'
                    ? parsed.site.aboutDescription.tr.slice(0, 800)
                    : fallback.site.aboutDescription.tr,
                en:
                  typeof parsed.site.aboutDescription?.en === 'string'
                    ? parsed.site.aboutDescription.en.slice(0, 800)
                    : fallback.site.aboutDescription.en,
              },
              studioNotice: {
                tr:
                  typeof parsed.site.studioNotice?.tr === 'string'
                    ? parsed.site.studioNotice.tr.slice(0, 240)
                    : '',
                en:
                  typeof parsed.site.studioNotice?.en === 'string'
                    ? parsed.site.studioNotice.en.slice(0, 240)
                    : '',
              },
            }
          : fallback.site,
      updatedAt:
        typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      adminAuth: parsed.adminAuth,
      users: Array.isArray(parsed.users) ? parsed.users : [],
      userSessions:
        parsed.userSessions && typeof parsed.userSessions === 'object' ? parsed.userSessions : {},
      tradeProfiles:
        parsed.tradeProfiles && typeof parsed.tradeProfiles === 'object' ? parsed.tradeProfiles : {},
      trades: Array.isArray(parsed.trades) ? parsed.trades : [],
      tradeBlocks: Array.isArray(parsed.tradeBlocks) ? parsed.tradeBlocks : [],
      tradeReports: Array.isArray(parsed.tradeReports) ? parsed.tradeReports : [],
      arenaProfiles:
        parsed.arenaProfiles && typeof parsed.arenaProfiles === 'object' ? parsed.arenaProfiles : {},
      arenaExploreClaims:
        parsed.arenaExploreClaims && typeof parsed.arenaExploreClaims === 'object'
          ? parsed.arenaExploreClaims
          : {},
      arenaMatches: Array.isArray(parsed.arenaMatches) ? parsed.arenaMatches : [],
    };
  } catch {
    const initial = buildDefaultStore();
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
}

function writeStore(store: PersistedStore): void {
  ensureDataDir();
  store.updatedAt = new Date().toISOString();
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

function publicStorePayload(store: PersistedStore) {
  return {
    projects: store.projects,
    changelog: store.changelog,
    roadmap: store.roadmap,
    assistant: store.assistant,
    site: store.site,
    updatedAt: store.updatedAt,
  };
}

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash: derived };
}

function timingSafeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    // Compare dummy buffer to keep timing uniform
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyPassword(password: string, store: PersistedStore): boolean {
  const envPass = process.env.ADMIN_PASSWORD;
  if (typeof envPass === 'string' && envPass.length > 0) {
    return timingSafeEqualString(password, envPass);
  }
  if (!store.adminAuth?.salt || !store.adminAuth?.hash) {
    return false;
  }
  const candidate = hashPassword(password, store.adminAuth.salt).hash;
  return timingSafeEqualString(candidate, store.adminAuth.hash);
}

function isSetupRequired(store: PersistedStore): boolean {
  const envPass = process.env.ADMIN_PASSWORD;
  if (typeof envPass === 'string' && envPass.length > 0) return false;
  return !store.adminAuth?.hash;
}

function createSessionToken(): string {
  const now = Date.now();
  // Clean expired tokens lazily
  for (const [token, rec] of activeSessions.entries()) {
    if (rec.expiresAt <= now) {
      activeSessions.delete(token);
    }
  }
  const token = crypto.randomBytes(32).toString('hex');
  activeSessions.set(token, { createdAt: now, expiresAt: now + SESSION_TTL_MS });
  return token;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  const session = activeSessions.get(token);
  if (!session || session.expiresAt <= Date.now()) {
    activeSessions.delete(token);
    res.status(401).json({ error: 'Session expired' });
    return;
  }
  next();
}

function sanitizeSafeUrl(raw: unknown, fallback = '#'): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith('/') || trimmed.startsWith('#')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return fallback;
  }
  return fallback;
}

function clampString(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  return raw.trim().slice(0, maxLen);
}

function validateProjectInput(raw: unknown, existingId?: string): ProjectItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const title = clampString(obj.title, 100);
  if (!title) return null;

  const category =
    obj.category === 'game' || obj.category === 'desktop' || obj.category === 'ai'
      ? obj.category
      : 'desktop';

  const categoryDefaults = {
    game: { tr: 'Oyun', en: 'Game' },
    desktop: { tr: 'Masaüstü Yazılımı', en: 'Desktop Software' },
    ai: { tr: 'Yapay Zekâ', en: 'AI' },
  };

  const version = clampString(obj.version, 32, 'v1.0');
  const idBase =
    existingId ||
    clampString(obj.id, 64)
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-') ||
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') ||
    `project-${Date.now()}`;

  const shortTr = clampString(
    (obj.shortDescription as Record<string, unknown> | undefined)?.tr,
    600
  );
  const shortEn = clampString(
    (obj.shortDescription as Record<string, unknown> | undefined)?.en,
    600,
    shortTr
  );

  const rawTags = obj.tags as { tr?: unknown; en?: unknown } | undefined;
  const normalizeTags = (list: unknown): string[] =>
    Array.isArray(list)
      ? list
          .map((item) => clampString(item, 40))
          .filter(Boolean)
          .slice(0, 5)
      : [version];

  const tagsTr = normalizeTags(rawTags?.tr);
  const tagsEn = normalizeTags(rawTags?.en);

  const rawSpecs = Array.isArray(obj.specs) ? obj.specs : [];
  const specs = rawSpecs
    .map((s) => {
      const sp = s as Record<string, unknown>;
      const lbl = sp?.label as Record<string, unknown> | undefined;
      const val = sp?.value as Record<string, unknown> | undefined;
      const lTr = clampString(lbl?.tr, 40);
      const vTr = clampString(val?.tr, 60);
      if (!lTr || !vTr) return null;
      return {
        label: { tr: lTr, en: clampString(lbl?.en, 40, lTr) },
        value: { tr: vTr, en: clampString(val?.en, 60, vTr) },
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .slice(0, 6);

  const normalizeNotes = (list: unknown): string[] =>
    Array.isArray(list)
      ? list
          .map((n) => clampString(n, 260))
          .filter(Boolean)
          .slice(0, 8)
      : [];

  const rawNotes = obj.notes as { tr?: unknown; en?: unknown } | undefined;
  const rawFeatures = obj.features as { tr?: unknown; en?: unknown } | undefined;
  const rawControls = Array.isArray(obj.controls) ? obj.controls : undefined;
  const rawThemePacks = Array.isArray(obj.themePacks) ? obj.themePacks : undefined;
  const rawRecovery = obj.recoveryFile as Record<string, unknown> | undefined;

  const project: ProjectItem = {
    id: idBase,
    category,
    categoryLabel: categoryDefaults[category],
    title,
    version,
    tags: {
      tr: tagsTr.length ? tagsTr : [version],
      en: tagsEn.length ? tagsEn : tagsTr.length ? tagsTr : [version],
    },
    shortDescription: {
      tr: shortTr || shortEn || title,
      en: shortEn || shortTr || title,
    },
    image: sanitizeSafeUrl(
      obj.image,
      '/src/assets/images/hero_cosmic_prism_1798364394803.jpg'
    ),
    imageAlt: {
      tr: clampString((obj.imageAlt as Record<string, unknown> | undefined)?.tr, 160, title),
      en: clampString((obj.imageAlt as Record<string, unknown> | undefined)?.en, 160, title),
    },
    fallbackGradient:
      clampString(obj.fallbackGradient, 120) || 'from-violet-950/80 via-slate-950 to-blue-950/70',
    primaryUrl: sanitizeSafeUrl(obj.primaryUrl, SOCIAL_LINKS.instagram),
    primaryCta: {
      tr: clampString((obj.primaryCta as Record<string, unknown> | undefined)?.tr, 40, 'İncele'),
      en: clampString((obj.primaryCta as Record<string, unknown> | undefined)?.en, 40, 'Open'),
    },
    secondaryCta: {
      tr: clampString(
        (obj.secondaryCta as Record<string, unknown> | undefined)?.tr,
        40,
        'Detayları İncele'
      ),
      en: clampString(
        (obj.secondaryCta as Record<string, unknown> | undefined)?.en,
        40,
        'View Details'
      ),
    },
    accentColor: /^#[0-9a-fA-F]{6}$/.test(String(obj.accentColor || ''))
      ? String(obj.accentColor)
      : '#7c3aed',
    specs: specs.length
      ? specs
      : [
          { label: { tr: 'Sürüm', en: 'Version' }, value: { tr: version, en: version } },
          {
            label: { tr: 'Kategori', en: 'Category' },
            value: categoryDefaults[category],
          },
        ],
    versionStatus: {
      tr: clampString(
        (obj.versionStatus as Record<string, unknown> | undefined)?.tr,
        240,
        `${version} aktif olarak yayında.`
      ),
      en: clampString(
        (obj.versionStatus as Record<string, unknown> | undefined)?.en,
        240,
        `${version} is currently live.`
      ),
    },
    notes: {
      tr: normalizeNotes(rawNotes?.tr),
      en: normalizeNotes(rawNotes?.en),
    },
  };

  const metricTr = clampString(
    (obj.highlightMetric as Record<string, unknown> | undefined)?.tr,
    180
  );
  if (metricTr) {
    project.highlightMetric = {
      tr: metricTr,
      en: clampString(
        (obj.highlightMetric as Record<string, unknown> | undefined)?.en,
        180,
        metricTr
      ),
    };
  }

  const featuresTr = normalizeNotes(rawFeatures?.tr);
  if (featuresTr.length) {
    const featuresEn = normalizeNotes(rawFeatures?.en);
    project.features = {
      tr: featuresTr,
      en: featuresEn.length ? featuresEn : featuresTr,
    };
  }

  if (rawControls && rawControls.length) {
    project.controls = rawControls
      .map((c) => {
        const ctrl = c as Record<string, unknown>;
        const key = clampString(ctrl?.key, 12);
        const act = ctrl?.action as Record<string, unknown> | undefined;
        const aTr = clampString(act?.tr, 40);
        if (!key || !aTr) return null;
        return {
          key,
          action: { tr: aTr, en: clampString(act?.en, 40, aTr) },
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .slice(0, 8);
  }

  if (rawThemePacks && rawThemePacks.length) {
    project.themePacks = rawThemePacks
      .map((tp, idx) => {
        const pack = tp as Record<string, unknown>;
        const nameObj = pack?.name as Record<string, unknown> | undefined;
        const nTr = clampString(nameObj?.tr, 40);
        if (!nTr) return null;
        const accent = /^#[0-9a-fA-F]{6}$/.test(String(pack?.accent || ''))
          ? String(pack.accent)
          : '#7c3aed';
        const gradient =
          typeof pack?.gradient === 'string' && pack.gradient.startsWith('linear-gradient(')
            ? pack.gradient.slice(0, 140)
            : `linear-gradient(135deg, ${accent}, #2563eb)`;
        return {
          id: clampString(pack?.id, 32, `theme-${idx}`),
          name: { tr: nTr, en: clampString(nameObj?.en, 40, nTr) },
          accent,
          gradient,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .slice(0, 8);
  }

  if (rawRecovery && typeof rawRecovery.filename === 'string' && rawRecovery.filename.trim()) {
    const descObj = rawRecovery.description as Record<string, unknown> | undefined;
    project.recoveryFile = {
      filename: clampString(rawRecovery.filename, 100),
      description: {
        tr: clampString(descObj?.tr, 260),
        en: clampString(descObj?.en, 260),
      },
    };
  }

  return project;
}

function validateChangelogInput(raw: unknown): ChangelogEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const project = clampString(obj.project, 80);
  const version = clampString(obj.version, 24);
  const descObj = obj.description as Record<string, unknown> | undefined;
  const dTr = clampString(descObj?.tr, 320);
  if (!project || !version || !dTr) return null;
  const tagObj = obj.tag as Record<string, unknown> | undefined;
  const tTr = clampString(tagObj?.tr, 30, 'Güncelleme');
  const statusColor =
    obj.statusColor === 'violet' || obj.statusColor === 'blue' || obj.statusColor === 'emerald'
      ? obj.statusColor
      : 'violet';
  return {
    id: clampString(obj.id, 64) || `log-${Date.now()}`,
    version,
    project,
    projectUrl: sanitizeSafeUrl(obj.projectUrl, SOCIAL_LINKS.instagram),
    statusColor,
    tag: { tr: tTr, en: clampString(tagObj?.en, 30, tTr) },
    description: { tr: dTr, en: clampString(descObj?.en, 320, dTr) },
  };
}

function validateRoadmapInput(raw: unknown): RoadmapItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const titleObj = obj.title as Record<string, unknown> | undefined;
  const descObj = obj.description as Record<string, unknown> | undefined;
  const tTr = clampString(titleObj?.tr, 100);
  const dTr = clampString(descObj?.tr, 300);
  if (!tTr || !dTr) return null;
  const category =
    obj.category === 'game' || obj.category === 'desktop' || obj.category === 'ai'
      ? obj.category
      : 'desktop';
  const validStatuses: RoadmapStatus[] = ['planned', 'in-progress', 'soon', 'shipped'];
  const status: RoadmapStatus = validStatuses.includes(obj.status as RoadmapStatus)
    ? (obj.status as RoadmapStatus)
    : 'planned';
  const rawVotes = typeof obj.votes === 'number' && Number.isFinite(obj.votes) ? obj.votes : 0;
  return {
    id: clampString(obj.id, 64) || `rm-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    title: { tr: tTr, en: clampString(titleObj?.en, 100, tTr) },
    description: { tr: dTr, en: clampString(descObj?.en, 300, dTr) },
    category,
    status,
    votes: Math.max(0, Math.min(99999, Math.round(rawVotes))),
  };
}

// Shared Gemini client (initialized lazily when called so server boots cleanly)
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function buildAssistantSystemPrompt(store: PersistedStore, lang: 'tr' | 'en'): string {
  const projectLines = store.projects
    .map((p) => {
      const specsText = p.specs.map((s) => `${s.label.tr}: ${s.value.tr}`).join(', ');
      const controlsText = p.controls
        ? ` | Kontroller: ${p.controls.map((c) => `${c.key}=${c.action.tr}`).join(', ')}`
        : '';
      const themesText = p.themePacks
        ? ` | Tema Paketleri: ${p.themePacks.map((tp) => tp.name.tr).join(', ')}`
        : '';
      const recoveryText = p.recoveryFile ? ` | Kurtarma Betiği: ${p.recoveryFile.filename}` : '';
      return `- ${p.title} (${p.categoryLabel.tr}, ${p.version}): ${p.shortDescription.tr} | Bağlantı: ${p.primaryUrl} | Özellikler: ${specsText}${controlsText}${themesText}${recoveryText} | Durum: ${p.versionStatus.tr}`;
    })
    .join('\n');

  const logLines = store.changelog
    .map((c) => `- ${c.version} — ${c.project}: ${c.description.tr}`)
    .join('\n');

  const roadmapLines = store.roadmap
    .map((r) => `- ${r.title.tr} (${r.status}, ${r.votes} oy): ${r.description.tr}`)
    .join('\n');

  return [
    `Sen ${store.assistant.name}, BURXK bağımsız geliştirici ve oyun stüdyosu merkezinin yerleşik yapay zekâ asistanısın.`,
    `Arayüz dili tercihi: ${lang === 'en' ? 'English' : 'Türkçe'}. Kullanıcı hangi dilde yazarsa o dilde doğal, kısa ve yardımcı yanıt ver.`,
    `Asla uydurma özellik, sahte kullanıcı yorumu, gizli yönetici şifresi veya gerçek olmayan fiyat bilgisi paylaşma.`,
    `Asla yönetici paneli şifresi veya iç sistem ayrıntıları hakkında bilgi verme.`,
    `İşte BURXK'un güncel proje veritabanı:`,
    projectLines,
    `Geliştirme Günlüğü:`,
    logLines,
    `Yol Haritası:`,
    roadmapLines,
    `Resmi bağlantılar: Instagram ${SOCIAL_LINKS.instagram} (${SOCIAL_LINKS.instagramHandle}), GitHub ${SOCIAL_LINKS.github}, itch.io ${SOCIAL_LINKS.itch}, BurakAI ${SOCIAL_LINKS.burakai}.`,
    `Stüdyo açıklaması: ${store.site.aboutDescription.tr}`,
    store.assistant.extraInstructions ? `Ek talimatlar: ${store.assistant.extraInstructions}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

const app = express();
app.use(express.json({ limit: '1mb' }));

// Simple in-memory rate limit for admin login attempts
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function checkLoginRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 60_000 * 5 });
    return true;
  }
  if (entry.count >= 10) return false;
  entry.count += 1;
  return true;
}

// --- PUBLIC CONTENT ROUTE ---
app.get('/api/content', (_req, res) => {
  const store = readStore();
  res.json(publicStorePayload(store));
});

// --- ADMIN AUTH ROUTES ---
app.get('/api/admin/status', (req, res) => {
  const store = readStore();
  const token = extractBearerToken(req);
  const session = token ? activeSessions.get(token) : undefined;
  const authenticated = Boolean(session && session.expiresAt > Date.now());
  res.json({
    setupRequired: isSetupRequired(store),
    authenticated,
    envOverride: Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length > 0),
  });
});

app.post('/api/admin/setup', (req, res) => {
  const store = readStore();
  if (!isSetupRequired(store)) {
    res.status(409).json({ error: 'Admin password is already configured.' });
    return;
  }
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (password.length < 6 || password.length > 128) {
    res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
    return;
  }
  const { salt, hash } = hashPassword(password);
  store.adminAuth = {
    salt,
    hash,
    updatedAt: new Date().toISOString(),
  };
  writeStore(store);
  const token = createSessionToken();
  res.json({ token, setupRequired: false });
});

app.post('/api/admin/login', (req, res) => {
  const ip = req.ip || 'unknown';
  if (!checkLoginRateLimit(ip)) {
    res.status(429).json({ error: 'Too many attempts. Please wait a few minutes.' });
    return;
  }
  const store = readStore();
  if (isSetupRequired(store)) {
    res.status(409).json({ error: 'Initial admin setup required.', setupRequired: true });
    return;
  }
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!verifyPassword(password, store)) {
    res.status(401).json({ error: 'Invalid password.' });
    return;
  }
  const token = createSessionToken();
  res.json({ token });
});

app.post('/api/admin/logout', (req, res) => {
  const token = extractBearerToken(req);
  if (token) activeSessions.delete(token);
  res.json({ ok: true });
});

app.post('/api/admin/change-password', requireAdmin, (req, res) => {
  const store = readStore();
  if (process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length > 0) {
    res
      .status(400)
      .json({ error: 'Password is managed by ADMIN_PASSWORD environment variable.' });
    return;
  }
  const currentPassword =
    typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  if (!verifyPassword(currentPassword, store)) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }
  if (newPassword.length < 6 || newPassword.length > 128) {
    res.status(400).json({ error: 'New password must be between 6 and 128 characters.' });
    return;
  }
  const { salt, hash } = hashPassword(newPassword);
  store.adminAuth = { salt, hash, updatedAt: new Date().toISOString() };
  writeStore(store);
  res.json({ ok: true });
});

// --- PROTECTED ADMIN CRUD ROUTES ---
app.post('/api/admin/projects', requireAdmin, (req, res) => {
  const store = readStore();
  const project = validateProjectInput(req.body);
  if (!project) {
    res.status(400).json({ error: 'Invalid project payload.' });
    return;
  }
  // Ensure unique ID
  let uniqueId = project.id;
  let counter = 2;
  while (store.projects.some((p) => p.id === uniqueId)) {
    uniqueId = `${project.id}-${counter++}`;
  }
  project.id = uniqueId;
  store.projects.unshift(project);
  writeStore(store);
  res.status(201).json(publicStorePayload(store));
});

app.put('/api/admin/projects/:id', requireAdmin, (req, res) => {
  const store = readStore();
  const idx = store.projects.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  const updated = validateProjectInput(req.body, req.params.id);
  if (!updated) {
    res.status(400).json({ error: 'Invalid project payload.' });
    return;
  }
  store.projects[idx] = updated;
  writeStore(store);
  res.json(publicStorePayload(store));
});

app.delete('/api/admin/projects/:id', requireAdmin, (req, res) => {
  const store = readStore();
  const next = store.projects.filter((p) => p.id !== req.params.id);
  if (next.length === store.projects.length) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  store.projects = next;
  writeStore(store);
  res.json(publicStorePayload(store));
});

app.post('/api/admin/projects/reorder', requireAdmin, (req, res) => {
  const store = readStore();
  const order = Array.isArray(req.body?.ids) ? req.body.ids : null;
  if (!order) {
    res.status(400).json({ error: 'ids array required.' });
    return;
  }
  const byId = new Map(store.projects.map((p) => [p.id, p]));
  const reordered: ProjectItem[] = [];
  for (const id of order) {
    if (typeof id === 'string' && byId.has(id)) {
      reordered.push(byId.get(id)!);
      byId.delete(id);
    }
  }
  for (const remaining of byId.values()) {
    reordered.push(remaining);
  }
  store.projects = reordered;
  writeStore(store);
  res.json(publicStorePayload(store));
});

app.post('/api/admin/changelog', requireAdmin, (req, res) => {
  const store = readStore();
  const entry = validateChangelogInput(req.body);
  if (!entry) {
    res.status(400).json({ error: 'Invalid changelog payload.' });
    return;
  }
  store.changelog.unshift(entry);
  writeStore(store);
  res.status(201).json(publicStorePayload(store));
});

app.delete('/api/admin/changelog/:id', requireAdmin, (req, res) => {
  const store = readStore();
  const next = store.changelog.filter((c) => c.id !== req.params.id);
  if (next.length === store.changelog.length) {
    res.status(404).json({ error: 'Changelog entry not found.' });
    return;
  }
  store.changelog = next;
  writeStore(store);
  res.json(publicStorePayload(store));
});

// --- ROADMAP (PUBLIC VOTE + ADMIN CRUD) ---
app.post('/api/roadmap/vote', (req, res) => {
  const id = typeof req.body?.id === 'string' ? req.body.id.trim().slice(0, 64) : '';
  const direction = req.body?.direction === 'down' ? 'down' : 'up';
  if (!id) {
    res.status(400).json({ error: 'Roadmap item id is required.' });
    return;
  }
  const store = readStore();
  const idx = store.roadmap.findIndex((item) => item.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Roadmap item not found.' });
    return;
  }
  const current = store.roadmap[idx];
  const nextVotes = direction === 'down' ? Math.max(0, current.votes - 1) : Math.min(99999, current.votes + 1);
  store.roadmap[idx] = { ...current, votes: nextVotes };
  writeStore(store);
  res.json(publicStorePayload(store));
});

app.post('/api/admin/roadmap', requireAdmin, (req, res) => {
  const store = readStore();
  const item = validateRoadmapInput(req.body);
  if (!item) {
    res.status(400).json({ error: 'Invalid roadmap payload.' });
    return;
  }
  store.roadmap.unshift(item);
  writeStore(store);
  res.status(201).json(publicStorePayload(store));
});

app.put('/api/admin/roadmap/:id', requireAdmin, (req, res) => {
  const store = readStore();
  const idx = store.roadmap.findIndex((item) => item.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Roadmap item not found.' });
    return;
  }
  const existing = store.roadmap[idx];
  const merged = validateRoadmapInput({
    ...existing,
    ...(req.body && typeof req.body === 'object' ? req.body : {}),
    id: existing.id,
  });
  if (!merged) {
    res.status(400).json({ error: 'Invalid roadmap update.' });
    return;
  }
  store.roadmap[idx] = merged;
  writeStore(store);
  res.json(publicStorePayload(store));
});

app.delete('/api/admin/roadmap/:id', requireAdmin, (req, res) => {
  const store = readStore();
  const next = store.roadmap.filter((item) => item.id !== req.params.id);
  if (next.length === store.roadmap.length) {
    res.status(404).json({ error: 'Roadmap item not found.' });
    return;
  }
  store.roadmap = next;
  writeStore(store);
  res.json(publicStorePayload(store));
});

app.put('/api/admin/settings', requireAdmin, (req, res) => {
  const store = readStore();
  const { site, assistant } = req.body ?? {};
  if (site && typeof site === 'object') {
    store.site = {
      heroTitle: {
        tr: clampString(site.heroTitle?.tr, 180, store.site.heroTitle.tr),
        en: clampString(site.heroTitle?.en, 180, store.site.heroTitle.en),
      },
      heroSubtitle: {
        tr: clampString(site.heroSubtitle?.tr, 420, store.site.heroSubtitle.tr),
        en: clampString(site.heroSubtitle?.en, 420, store.site.heroSubtitle.en),
      },
      aboutTitle: {
        tr: clampString(site.aboutTitle?.tr, 180, store.site.aboutTitle.tr),
        en: clampString(site.aboutTitle?.en, 180, store.site.aboutTitle.en),
      },
      aboutDescription: {
        tr: clampString(site.aboutDescription?.tr, 800, store.site.aboutDescription.tr),
        en: clampString(site.aboutDescription?.en, 800, store.site.aboutDescription.en),
      },
      studioNotice: {
        tr: clampString(site.studioNotice?.tr, 240, ''),
        en: clampString(site.studioNotice?.en, 240, ''),
      },
    };
  }
  if (assistant && typeof assistant === 'object') {
    store.assistant = {
      name: clampString(assistant.name, 60, store.assistant.name),
      greeting: {
        tr: clampString(assistant.greeting?.tr, 500, store.assistant.greeting.tr),
        en: clampString(assistant.greeting?.en, 500, store.assistant.greeting.en),
      },
      extraInstructions: clampString(
        assistant.extraInstructions,
        2000,
        store.assistant.extraInstructions
      ),
    };
  }
  writeStore(store);
  res.json(publicStorePayload(store));
});

app.post('/api/admin/import', requireAdmin, (req, res) => {
  const store = readStore();
  const payload = req.body;
  if (!payload || typeof payload !== 'object') {
    res.status(400).json({ error: 'Invalid backup JSON.' });
    return;
  }
  if (Array.isArray(payload.projects)) {
    const validated = payload.projects
      .map((p: unknown) => validateProjectInput(p))
      .filter((p: ProjectItem | null): p is ProjectItem => p !== null);
    if (validated.length > 0) store.projects = validated;
  }
  if (Array.isArray(payload.changelog)) {
    const validated = payload.changelog
      .map((c: unknown) => validateChangelogInput(c))
      .filter((c: ChangelogEntry | null): c is ChangelogEntry => c !== null);
    store.changelog = validated;
  }
  if (Array.isArray(payload.roadmap)) {
    const validated = payload.roadmap
      .map((r: unknown) => validateRoadmapInput(r))
      .filter((r: RoadmapItem | null): r is RoadmapItem => r !== null);
    store.roadmap = validated;
  }
  if (payload.site && typeof payload.site === 'object') {
    store.site = {
      heroTitle: {
        tr: clampString(payload.site.heroTitle?.tr, 180, store.site.heroTitle.tr),
        en: clampString(payload.site.heroTitle?.en, 180, store.site.heroTitle.en),
      },
      heroSubtitle: {
        tr: clampString(payload.site.heroSubtitle?.tr, 420, store.site.heroSubtitle.tr),
        en: clampString(payload.site.heroSubtitle?.en, 420, store.site.heroSubtitle.en),
      },
      aboutTitle: {
        tr: clampString(payload.site.aboutTitle?.tr, 180, store.site.aboutTitle.tr),
        en: clampString(payload.site.aboutTitle?.en, 180, store.site.aboutTitle.en),
      },
      aboutDescription: {
        tr: clampString(payload.site.aboutDescription?.tr, 800, store.site.aboutDescription.tr),
        en: clampString(payload.site.aboutDescription?.en, 800, store.site.aboutDescription.en),
      },
      studioNotice: {
        tr: clampString(payload.site.studioNotice?.tr, 240, ''),
        en: clampString(payload.site.studioNotice?.en, 240, ''),
      },
    };
  }
  if (payload.assistant && typeof payload.assistant === 'object') {
    store.assistant = {
      name: clampString(payload.assistant.name, 60, store.assistant.name),
      greeting: {
        tr: clampString(payload.assistant.greeting?.tr, 500, store.assistant.greeting.tr),
        en: clampString(payload.assistant.greeting?.en, 500, store.assistant.greeting.en),
      },
      extraInstructions: clampString(
        payload.assistant.extraInstructions,
        2000,
        store.assistant.extraInstructions
      ),
    };
  }
  writeStore(store);
  res.json(publicStorePayload(store));
});

app.post('/api/admin/reset', requireAdmin, (_req, res) => {
  const existing = readStore();
  const reset = buildDefaultStore();
  reset.adminAuth = existing.adminAuth;
  reset.users = existing.users ?? [];
  reset.userSessions = existing.userSessions ?? {};
  reset.tradeProfiles = existing.tradeProfiles ?? {};
  reset.trades = existing.trades ?? [];
  reset.tradeBlocks = existing.tradeBlocks ?? [];
  reset.tradeReports = existing.tradeReports ?? [];
  reset.arenaProfiles = existing.arenaProfiles ?? {};
  reset.arenaExploreClaims = existing.arenaExploreClaims ?? {};
  reset.arenaMatches = existing.arenaMatches ?? [];
  writeStore(reset);
  res.json(publicStorePayload(reset));
});

// --- ADMIN USERS & BADGES (Mirrors Cloudflare D1 Endpoints) ---
app.get('/api/admin/users', requireAdmin, (_req, res) => {
  const store = readStore();
  const users = (store.users ?? [])
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((u) => ({
      id: u.id,
      username: u.username,
      verified: Boolean(u.verified),
      isDeveloper: Boolean(u.isDeveloper),
      bxc: extractVaultBxcNode(u.vault),
      createdAt: u.createdAt,
      lastLoginAt: u.lastLoginAt,
    }));
  res.json({ users });
});

app.put('/api/admin/users/:id/badges', requireAdmin, (req, res) => {
  const store = readStore();
  const list = store.users ?? [];
  const idx = list.findIndex((u) => u.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  const existing = list[idx];
  const nextVerified =
    typeof req.body?.verified === 'boolean' ? req.body.verified : existing.verified;
  const nextDeveloper =
    typeof req.body?.isDeveloper === 'boolean' ? req.body.isDeveloper : existing.isDeveloper;
  const updated: StoredUser = {
    ...existing,
    verified: nextVerified,
    isDeveloper: nextDeveloper,
    updatedAt: new Date().toISOString(),
  };
  list[idx] = updated;
  store.users = list;
  writeStore(store);
  res.json({
    user: {
      id: updated.id,
      username: updated.username,
      verified: updated.verified,
      isDeveloper: updated.isDeveloper,
      bxc: extractVaultBxcNode(updated.vault),
      createdAt: updated.createdAt,
      lastLoginAt: updated.lastLoginAt,
    },
  });
});

app.put('/api/admin/users/:id/bxc', requireAdmin, (req, res) => {
  const mode = req.body?.mode === 'add' ? 'add' : 'set';
  const amount = typeof req.body?.amount === 'number' && Number.isFinite(req.body.amount) ? req.body.amount : NaN;
  if (!Number.isFinite(amount) || (mode === 'set' && amount < 0) || Math.abs(amount) > 9_999_999) {
    res.status(400).json({ error: 'Invalid BXC amount.' });
    return;
  }
  const store = readStore();
  const list = store.users ?? [];
  const idx = list.findIndex((u) => u.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  const existing = list[idx];
  const baseVault =
    existing.vault && typeof existing.vault === 'object' && !Array.isArray(existing.vault)
      ? { ...existing.vault }
      : {};
  const currentBxc = extractVaultBxcNode(baseVault);
  const safeAmt = Math.trunc(amount);
  const nextBxc = Math.min(9_999_999, Math.max(0, mode === 'set' ? safeAmt : currentBxc + safeAmt));
  const updatedVault: Record<string, unknown> = {
    ...baseVault,
    version: 2,
    bxc: nextBxc,
    updatedAt: Date.now(),
  };
  const updated: StoredUser = {
    ...existing,
    vault: updatedVault,
    updatedAt: new Date().toISOString(),
  };
  list[idx] = updated;
  store.users = list;
  writeStore(store);
  res.json({
    user: {
      id: updated.id,
      username: updated.username,
      verified: updated.verified,
      isDeveloper: updated.isDeveloper,
      bxc: nextBxc,
      createdAt: updated.createdAt,
      lastLoginAt: updated.lastLoginAt,
    },
  });
});

// --- USER AUTH & DEVICE RECOVERY (Mirrors Cloudflare D1 Endpoints) ---
app.post('/api/auth/register', (req, res) => {
  const username = typeof req.body?.username === 'string' ? req.body.username.trim().slice(0, 24) : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const deviceToken = typeof req.body?.deviceToken === 'string' ? req.body.deviceToken.trim() : '';

  if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(username)) {
    res.status(400).json({ error: 'Username must be 3-24 characters (letters, numbers, _, ., -).' });
    return;
  }
  if (password.length < 6 || password.length > 128) {
    res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
    return;
  }
  if (deviceToken.length < 16 || deviceToken.length > 256) {
    res.status(400).json({ error: 'Valid device token is required.' });
    return;
  }

  const store = readStore();
  const users = store.users ?? [];
  if (users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
    res.status(409).json({ error: 'Username is already taken.' });
    return;
  }

  const recoveryCode = generateRecoveryCodeNode();
  const recoveryCompact = normalizeRecoveryCodeNode(recoveryCode);
  const passRec = hashPassword(password);
  const codeRec = hashPassword(recoveryCompact);
  const now = new Date().toISOString();
  const newUser: StoredUser = {
    id: `u_${crypto.randomBytes(12).toString('hex')}`,
    username,
    passwordSalt: passRec.salt,
    passwordHash: passRec.hash,
    recoverySalt: codeRec.salt,
    recoveryHash: codeRec.hash,
    deviceHashes: [sha256HexNode(deviceToken)],
    verified: false,
    isDeveloper: false,
    vault: sanitizeVaultNode(req.body?.vault),
    createdAt: now,
    updatedAt: now,
    lastLoginAt: now,
  };

  store.users = [newUser, ...users];
  const token = createUserSessionTokenNode(store, newUser.id, newUser.username);
  writeStore(store);
  setUserSessionCookieNode(req, res, token);
  res.status(201).json({ token, user: toPublicUserNode(newUser), recoveryCode });
});

app.post('/api/auth/login', (req, res) => {
  const ip = req.ip || 'unknown';
  if (!checkLoginRateLimit(`user:${ip}`)) {
    res.status(429).json({ error: 'Too many attempts. Please wait a few minutes.' });
    return;
  }
  const username = typeof req.body?.username === 'string' ? req.body.username.trim().slice(0, 24) : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const deviceToken = typeof req.body?.deviceToken === 'string' ? req.body.deviceToken.trim() : '';

  if (!username || !password || deviceToken.length < 16) {
    res.status(400).json({ error: 'Username, password, and device token are required.' });
    return;
  }

  const store = readStore();
  const users = store.users ?? [];
  const idx = users.findIndex((u) => u.username.toLowerCase() === username.toLowerCase());
  if (idx === -1) {
    res.status(401).json({ error: 'Invalid username or password.' });
    return;
  }

  const user = users[idx];
  const candidatePass = hashPassword(password, user.passwordSalt).hash;
  if (!timingSafeEqualString(candidatePass, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid username or password.' });
    return;
  }

  const deviceHash = sha256HexNode(deviceToken);
  if (!user.deviceHashes.includes(deviceHash)) {
    res.status(403).json({
      error:
        'This device is not authorized for this account. Use your 16-character recovery code in "Recover Account".',
      code: 'DEVICE_UNRECOGNIZED',
    });
    return;
  }

  const now = new Date().toISOString();
  users[idx] = { ...user, lastLoginAt: now, updatedAt: now };
  store.users = users;
  const token = createUserSessionTokenNode(store, user.id, user.username);
  writeStore(store);
  setUserSessionCookieNode(req, res, token);
  res.json({ token, user: toPublicUserNode(users[idx]) });
});

app.post('/api/auth/recover', (req, res) => {
  const ip = req.ip || 'unknown';
  if (!checkLoginRateLimit(`recover:${ip}`)) {
    res.status(429).json({ error: 'Too many attempts. Please wait a few minutes.' });
    return;
  }
  const username = typeof req.body?.username === 'string' ? req.body.username.trim().slice(0, 24) : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const recoveryCompact = normalizeRecoveryCodeNode(req.body?.recoveryCode);
  const deviceToken = typeof req.body?.deviceToken === 'string' ? req.body.deviceToken.trim() : '';

  if (!username || !password || recoveryCompact.length !== 16 || deviceToken.length < 16) {
    res.status(400).json({
      error: 'Username, password, 16-character recovery code, and device token are required.',
    });
    return;
  }

  const store = readStore();
  const users = store.users ?? [];
  const idx = users.findIndex((u) => u.username.toLowerCase() === username.toLowerCase());
  if (idx === -1) {
    res.status(401).json({ error: 'Invalid credentials or recovery code.' });
    return;
  }

  const user = users[idx];
  const candidatePass = hashPassword(password, user.passwordSalt).hash;
  const candidateRec = hashPassword(recoveryCompact, user.recoverySalt).hash;
  if (
    !timingSafeEqualString(candidatePass, user.passwordHash) ||
    !timingSafeEqualString(candidateRec, user.recoveryHash)
  ) {
    res.status(401).json({ error: 'Invalid credentials or recovery code.' });
    return;
  }

  const deviceHash = sha256HexNode(deviceToken);
  const nextDevices = user.deviceHashes.includes(deviceHash)
    ? user.deviceHashes
    : [...user.deviceHashes.slice(-9), deviceHash];
  const now = new Date().toISOString();
  users[idx] = { ...user, deviceHashes: nextDevices, lastLoginAt: now, updatedAt: now };
  store.users = users;
  const token = createUserSessionTokenNode(store, user.id, user.username);
  writeStore(store);
  setUserSessionCookieNode(req, res, token);
  res.json({ token, user: toPublicUserNode(users[idx]) });
});

app.post('/api/auth/logout', (req, res) => {
  const token = extractBearerToken(req) || extractCookieTokenNode(req);
  if (token) {
    const store = readStore();
    if (store.userSessions && store.userSessions[token]) {
      delete store.userSessions[token];
      writeStore(store);
    }
  }
  clearUserSessionCookieNode(req, res);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireUser, (req, res) => {
  const session = (req as Request & { userSession?: UserSessionRecord }).userSession!;
  const store = readStore();
  const user = (store.users ?? []).find((u) => u.id === session.userId);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  res.json({ user: toPublicUserNode(user) });
});

app.put('/api/auth/sync', requireUser, (req, res) => {
  const r = req as Request & { userSession?: UserSessionRecord; usedCookieAuth?: boolean };
  if (r.usedCookieAuth && !isTrustedCookieMutationNode(req)) {
    res.status(403).json({ error: 'Untrusted mutation origin.' });
    return;
  }
  const session = r.userSession!;
  const vaultSanitized = sanitizeVaultNode(req.body?.vault);
  if (!vaultSanitized) {
    res.status(400).json({ error: 'Invalid vault payload.' });
    return;
  }
  const store = readStore();
  const users = store.users ?? [];
  const idx = users.findIndex((u) => u.id === session.userId);
  if (idx === -1) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  const existing = users[idx];
  const existingUpdatedAt =
    typeof existing.vault?.updatedAt === 'number' ? existing.vault.updatedAt : 0;
  const incomingUpdatedAt =
    typeof vaultSanitized.updatedAt === 'number' ? vaultSanitized.updatedAt : 0;
  const existingArenaCreditAt =
    typeof existing.vault?.arenaLastCreditAt === 'number' ? existing.vault.arenaLastCreditAt : 0;
  const incomingArenaCreditAt =
    typeof vaultSanitized.arenaLastCreditAt === 'number' ? vaultSanitized.arenaLastCreditAt : 0;

  // If backend vault is newer (or has newer server-side Arena BXC rewards), preserve server truth
  if (existing.vault && (existingUpdatedAt > incomingUpdatedAt || existingArenaCreditAt > incomingArenaCreditAt)) {
    res.json({ user: toPublicUserNode(existing) });
    return;
  }

  // Enforce active trade item lock protection
  const activeTrades = (store.trades ?? []).filter((t) => ACTIVE_TRADE_STATUSES.has(t.status));
  const locked = computeLockedItemsForUser(session.userId, activeTrades);
  const incomingInv = extractInventoryFromVault(vaultSanitized);
  for (const [lockedItemId, lockedQty] of Object.entries(locked)) {
    if ((incomingInv[lockedItemId] ?? 0) < lockedQty) {
      res.status(409).json({
        error: 'Aktif takasta kilitli olan ürün sayısı azaltılamaz.',
        user: toPublicUserNode(existing),
      });
      return;
    }
  }

  users[idx] = { ...existing, vault: vaultSanitized, updatedAt: new Date().toISOString() };
  store.users = users;
  writeStore(store);
  res.json({ user: toPublicUserNode(users[idx]) });
});

// --- BURXK TRADE SYSTEM (Mirrors Cloudflare D1 Endpoints) ---
function getTradeProfileNode(store: PersistedStore, userId: string): TradeProfileNode {
  const map = store.tradeProfiles ?? {};
  const found = map[userId];
  if (found) return found;
  return { tradeEnabled: true, completedTrades: 0, updatedAt: new Date().toISOString() };
}

function isBlockedBetweenNode(store: PersistedStore, a: string, b: string): boolean {
  return (store.tradeBlocks ?? []).some(
    (blk) =>
      (blk.blockerId === a && blk.blockedId === b) ||
      (blk.blockerId === b && blk.blockedId === a)
  );
}

app.get('/api/trade/state', requireUser, (req, res) => {
  const session = (req as Request & { userSession?: UserSessionRecord }).userSession!;
  const store = readStore();
  const myId = session.userId;
  const allUsers = store.users ?? [];
  const meUser = allUsers.find((u) => u.id === myId);
  if (!meUser) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const allTrades = (store.trades ?? []).slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const activeTrades = allTrades.filter((t) => ACTIVE_TRADE_STATUSES.has(t.status));
  const blocks = store.tradeBlocks ?? [];

  const blockedByMe = new Set<string>();
  const hiddenBetween = new Set<string>();
  for (const b of blocks) {
    if (b.blockerId === myId) {
      blockedByMe.add(b.blockedId);
      hiddenBetween.add(b.blockedId);
    } else if (b.blockedId === myId) {
      hiddenBetween.add(b.blockerId);
    }
  }

  const buildSummary = (u: StoredUser) => {
    const prof = getTradeProfileNode(store, u.id);
    const stats = computeUserStatsFromVault(u.vault, prof.completedTrades);
    const lockedItems = computeLockedItemsForUser(u.id, activeTrades);
    return { prof, stats, lockedItems };
  };

  const meData = buildSummary(meUser);
  const meSummary: TradeUserSummary = {
    id: meUser.id,
    username: meUser.username,
    verified: Boolean(meUser.verified),
    isDeveloper: Boolean(meUser.isDeveloper),
    tradeEnabled: meData.prof.tradeEnabled,
    level: meData.stats.level,
    collectionValue: meData.stats.collectionValue,
    totalItems: meData.stats.totalItems,
    tradeableCount: meData.stats.tradeableCount,
    completedTrades: meData.prof.completedTrades,
    tradeableInventory: meData.stats.tradeableInventory,
    lockedItems: meData.lockedItems,
    categoryCounts: meData.stats.categoryCounts,
    topRarities: meData.stats.topRarities,
    matchScore: 100,
    levelDiff: 0,
    complementaryForMe: 0,
    complementaryForThem: 0,
    lastLoginAt: meUser.lastLoginAt,
  };

  const partners: TradeUserSummary[] = [];
  const summaryById = new Map<string, TradeUserSummary>([[myId, meSummary]]);
  const userLookup = new Map(allUsers.map((u) => [u.id, u]));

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
        tradeEnabled: d.prof.tradeEnabled,
        tradeableInventory: d.stats.tradeableInventory,
      }
    );
    const summary: TradeUserSummary = {
      id: u.id,
      username: u.username,
      verified: Boolean(u.verified),
      isDeveloper: Boolean(u.isDeveloper),
      tradeEnabled: d.prof.tradeEnabled,
      level: d.stats.level,
      collectionValue: d.stats.collectionValue,
      totalItems: d.stats.totalItems,
      tradeableCount: d.stats.tradeableCount,
      completedTrades: d.prof.completedTrades,
      tradeableInventory: d.stats.tradeableInventory,
      lockedItems: d.lockedItems,
      categoryCounts: d.stats.categoryCounts,
      topRarities: d.stats.topRarities,
      ...match,
      lastLoginAt: u.lastLoginAt,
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

  const blockedUsers = Array.from(blockedByMe).map((id) => ({
    id,
    username: userLookup.get(id)?.username ?? 'user',
  }));

  res.json({
    me: meSummary,
    partners,
    offers: myOffers,
    blockedUserIds: Array.from(blockedByMe),
    blockedUsers,
  });
});

app.put('/api/trade/settings', requireUser, (req, res) => {
  const r = req as Request & { userSession?: UserSessionRecord; usedCookieAuth?: boolean };
  if (r.usedCookieAuth && !isTrustedCookieMutationNode(req)) {
    res.status(403).json({ error: 'Untrusted mutation origin.' });
    return;
  }
  if (typeof req.body?.tradeEnabled !== 'boolean') {
    res.status(400).json({ error: 'tradeEnabled boolean is required.' });
    return;
  }
  const store = readStore();
  const map = { ...(store.tradeProfiles ?? {}) };
  const existing = getTradeProfileNode(store, r.userSession!.userId);
  map[r.userSession!.userId] = {
    ...existing,
    tradeEnabled: req.body.tradeEnabled,
    updatedAt: new Date().toISOString(),
  };
  store.tradeProfiles = map;
  writeStore(store);
  res.json({ tradeEnabled: req.body.tradeEnabled });
});

app.post('/api/trade/offers', requireUser, (req, res) => {
  const r = req as Request & { userSession?: UserSessionRecord; usedCookieAuth?: boolean };
  if (r.usedCookieAuth && !isTrustedCookieMutationNode(req)) {
    res.status(403).json({ error: 'Untrusted mutation origin.' });
    return;
  }
  const myId = r.userSession!.userId;
  const recipientId = typeof req.body?.recipientId === 'string' ? req.body.recipientId.trim() : '';
  const senderItems = sanitizeItemSelection(req.body?.senderItems);
  const recipientItems = sanitizeItemSelection(req.body?.recipientItems);
  const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 180) : '';

  if (!recipientId || recipientId === myId || !senderItems || !recipientItems) {
    res.status(400).json({ error: 'Geçersiz takas teklifi verisi.' });
    return;
  }
  if (Object.keys(senderItems).length === 0 || Object.keys(recipientItems).length === 0) {
    res.status(400).json({ error: 'Her iki taraftan da en az 1 takas edilebilir ürün seçmelisin.' });
    return;
  }

  const store = readStore();
  if (isBlockedBetweenNode(store, myId, recipientId)) {
    res.status(403).json({ error: 'Engelleme nedeniyle bu kullanıcıyla takas yapılamaz.' });
    return;
  }

  const users = store.users ?? [];
  const senderUser = users.find((u) => u.id === myId);
  const recipientUser = users.find((u) => u.id === recipientId);
  if (!senderUser || !recipientUser) {
    res.status(404).json({ error: 'Kullanıcı bulunamadı.' });
    return;
  }

  const sProf = getTradeProfileNode(store, myId);
  const rProf = getTradeProfileNode(store, recipientId);
  if (!sProf.tradeEnabled) {
    res.status(403).json({ error: 'Önce profilinden takas durumunu Açık yapmalısın.' });
    return;
  }
  if (!rProf.tradeEnabled) {
    res.status(403).json({ error: 'Takası kapalı olan kullanıcılara teklif gönderilemez.' });
    return;
  }

  const activeTrades = (store.trades ?? []).filter((t) => ACTIVE_TRADE_STATUSES.has(t.status));
  const sStats = computeUserStatsFromVault(senderUser.vault, sProf.completedTrades);
  const rStats = computeUserStatsFromVault(recipientUser.vault, rProf.completedTrades);
  const sLocked = computeLockedItemsForUser(myId, activeTrades);
  const rLocked = computeLockedItemsForUser(recipientId, activeTrades);

  const sv = validateAvailability(senderItems, sStats.tradeableInventory, sLocked);
  if (!sv.ok) {
    res.status(400).json({ error: sv.error });
    return;
  }
  const rv = validateAvailability(recipientItems, rStats.tradeableInventory, rLocked);
  if (!rv.ok) {
    res.status(400).json({ error: rv.error });
    return;
  }

  const now = new Date().toISOString();
  const trade: TradeRecord = {
    id: `tr_${crypto.randomBytes(12).toString('hex')}`,
    senderId: myId,
    recipientId,
    initiatorId: myId,
    senderItems,
    recipientItems,
    senderConfirmed: false,
    recipientConfirmed: false,
    status: 'pending',
    note,
    createdAt: now,
    updatedAt: now,
    completedAt: null,
  };
  store.trades = [trade, ...(store.trades ?? [])];
  writeStore(store);
  res.status(201).json({ ok: true, tradeId: trade.id });
});

app.post('/api/trade/offers/:id/:action', requireUser, (req, res) => {
  const r = req as Request & { userSession?: UserSessionRecord; usedCookieAuth?: boolean };
  if (r.usedCookieAuth && !isTrustedCookieMutationNode(req)) {
    res.status(403).json({ error: 'Untrusted mutation origin.' });
    return;
  }
  const myId = r.userSession!.userId;
  const tradeId = req.params.id;
  const action = req.params.action;

  const store = readStore();
  const trades = [...(store.trades ?? [])];
  const idx = trades.findIndex((t) => t.id === tradeId);
  if (idx === -1) {
    res.status(404).json({ error: 'Takas bulunamadı.' });
    return;
  }

  const trade = trades[idx];
  if (trade.senderId !== myId && trade.recipientId !== myId) {
    res.status(403).json({ error: 'Bu takasa erişim yetkin yok.' });
    return;
  }
  if (!ACTIVE_TRADE_STATUSES.has(trade.status)) {
    res.status(409).json({ error: 'Bu takas artık aktif değil.' });
    return;
  }

  const otherId = trade.senderId === myId ? trade.recipientId : trade.senderId;

  if (action === 'decline') {
    const nextStatus: TradeStatus =
      trade.initiatorId === myId && trade.status !== 'awaiting_final' ? 'cancelled' : 'declined';
    trades[idx] = { ...trade, status: nextStatus, updatedAt: new Date().toISOString() };
    store.trades = trades;
    writeStore(store);
    res.json({ ok: true, status: nextStatus });
    return;
  }

  if (isBlockedBetweenNode(store, myId, otherId)) {
    res.status(403).json({ error: 'Engelleme nedeniyle bu takasa devam edilemez.' });
    return;
  }

  const users = [...(store.users ?? [])];
  const sIdx = users.findIndex((u) => u.id === trade.senderId);
  const rIdx = users.findIndex((u) => u.id === trade.recipientId);
  if (sIdx === -1 || rIdx === -1) {
    res.status(404).json({ error: 'Kullanıcı hesabı bulunamadı.' });
    return;
  }

  const sProf = getTradeProfileNode(store, trade.senderId);
  const rProf = getTradeProfileNode(store, trade.recipientId);

  if (action === 'counter') {
    const nextSenderItems = sanitizeItemSelection(req.body?.senderItems);
    const nextRecipientItems = sanitizeItemSelection(req.body?.recipientItems);
    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 180) : trade.note;
    if (
      !nextSenderItems ||
      !nextRecipientItems ||
      Object.keys(nextSenderItems).length === 0 ||
      Object.keys(nextRecipientItems).length === 0
    ) {
      res.status(400).json({ error: 'Karşı teklifte her iki tarafta da ürün olmalıdır.' });
      return;
    }
    if (!sProf.tradeEnabled || !rProf.tradeEnabled) {
      res.status(403).json({ error: 'Taraflardan birinin takas özelliği kapalı.' });
      return;
    }

    const activeTrades = trades.filter((t) => ACTIVE_TRADE_STATUSES.has(t.status));
    const sStats = computeUserStatsFromVault(users[sIdx].vault, sProf.completedTrades);
    const rStats = computeUserStatsFromVault(users[rIdx].vault, rProf.completedTrades);
    const sLocked = computeLockedItemsForUser(trade.senderId, activeTrades, trade.id);
    const rLocked = computeLockedItemsForUser(trade.recipientId, activeTrades, trade.id);

    const sv = validateAvailability(nextSenderItems, sStats.tradeableInventory, sLocked);
    if (!sv.ok) {
      res.status(400).json({ error: sv.error });
      return;
    }
    const rv = validateAvailability(nextRecipientItems, rStats.tradeableInventory, rLocked);
    if (!rv.ok) {
      res.status(400).json({ error: rv.error });
      return;
    }

    trades[idx] = {
      ...trade,
      initiatorId: myId,
      senderItems: nextSenderItems,
      recipientItems: nextRecipientItems,
      senderConfirmed: false,
      recipientConfirmed: false,
      status: 'countered',
      note,
      updatedAt: new Date().toISOString(),
    };
    store.trades = trades;
    writeStore(store);
    res.json({ ok: true, status: 'countered' });
    return;
  }

  if (action === 'accept') {
    if (trade.status !== 'pending' && trade.status !== 'countered') {
      res.status(409).json({ error: 'Takas zaten onay aşamasında.' });
      return;
    }
    if (trade.initiatorId === myId) {
      res.status(400).json({ error: 'Kendi gönderdiğin teklifi karşı taraf kabul etmelidir.' });
      return;
    }
    trades[idx] = {
      ...trade,
      status: 'awaiting_final',
      senderConfirmed: false,
      recipientConfirmed: false,
      updatedAt: new Date().toISOString(),
    };
    store.trades = trades;
    writeStore(store);
    res.json({ ok: true, status: 'awaiting_final' });
    return;
  }

  if (action === 'confirm') {
    if (trade.status !== 'awaiting_final') {
      res.status(409).json({ error: 'Son onay için önce teklifin kabul edilmesi gerekir.' });
      return;
    }
    const nextSenderConf = trade.senderId === myId ? true : trade.senderConfirmed;
    const nextRecipConf = trade.recipientId === myId ? true : trade.recipientConfirmed;
    const now = new Date().toISOString();

    if (!(nextSenderConf && nextRecipConf)) {
      trades[idx] = {
        ...trade,
        senderConfirmed: nextSenderConf,
        recipientConfirmed: nextRecipConf,
        updatedAt: now,
      };
      store.trades = trades;
      writeStore(store);
      res.json({ ok: true, executed: false, status: 'awaiting_final' });
      return;
    }

    // BOTH CONFIRMED -> ATOMIC SERVER SWAP
    const activeTrades = trades.filter((t) => ACTIVE_TRADE_STATUSES.has(t.status));
    const sStats = computeUserStatsFromVault(users[sIdx].vault, sProf.completedTrades);
    const rStats = computeUserStatsFromVault(users[rIdx].vault, rProf.completedTrades);
    const sLocked = computeLockedItemsForUser(trade.senderId, activeTrades, trade.id);
    const rLocked = computeLockedItemsForUser(trade.recipientId, activeTrades, trade.id);

    const sv = validateAvailability(trade.senderItems, sStats.tradeableInventory, sLocked);
    if (!sv.ok) {
      res.status(409).json({ error: sv.error });
      return;
    }
    const rv = validateAvailability(trade.recipientItems, rStats.tradeableInventory, rLocked);
    if (!rv.ok) {
      res.status(409).json({ error: rv.error });
      return;
    }

    const nextSenderVault = applySwapToVault(users[sIdx].vault, trade.senderItems, trade.recipientItems);
    const nextRecipVault = applySwapToVault(users[rIdx].vault, trade.recipientItems, trade.senderItems);

    users[sIdx] = { ...users[sIdx], vault: nextSenderVault, updatedAt: now };
    users[rIdx] = { ...users[rIdx], vault: nextRecipVault, updatedAt: now };
    trades[idx] = {
      ...trade,
      senderConfirmed: true,
      recipientConfirmed: true,
      status: 'completed',
      updatedAt: now,
      completedAt: now,
    };

    const profiles = { ...(store.tradeProfiles ?? {}) };
    profiles[trade.senderId] = {
      ...sProf,
      completedTrades: sProf.completedTrades + 1,
      updatedAt: now,
    };
    profiles[trade.recipientId] = {
      ...rProf,
      completedTrades: rProf.completedTrades + 1,
      updatedAt: now,
    };

    store.users = users;
    store.trades = trades;
    store.tradeProfiles = profiles;
    writeStore(store);

    res.json({
      ok: true,
      executed: true,
      status: 'completed',
      myVault: myId === trade.senderId ? nextSenderVault : nextRecipVault,
    });
    return;
  }

  res.status(404).json({ error: 'Unknown trade action.' });
});

app.post('/api/trade/block', requireUser, (req, res) => {
  const r = req as Request & { userSession?: UserSessionRecord; usedCookieAuth?: boolean };
  if (r.usedCookieAuth && !isTrustedCookieMutationNode(req)) {
    res.status(403).json({ error: 'Untrusted mutation origin.' });
    return;
  }
  const myId = r.userSession!.userId;
  const targetUserId = typeof req.body?.targetUserId === 'string' ? req.body.targetUserId.trim() : '';
  const blocked = Boolean(req.body?.blocked);
  if (!targetUserId || targetUserId === myId) {
    res.status(400).json({ error: 'Geçersiz kullanıcı.' });
    return;
  }

  const store = readStore();
  let blocks = [...(store.tradeBlocks ?? [])];
  const now = new Date().toISOString();

  if (blocked) {
    if (!blocks.some((b) => b.blockerId === myId && b.blockedId === targetUserId)) {
      blocks.push({ blockerId: myId, blockedId: targetUserId, createdAt: now });
    }
    store.trades = (store.trades ?? []).map((tr) =>
      ((tr.senderId === myId && tr.recipientId === targetUserId) ||
        (tr.senderId === targetUserId && tr.recipientId === myId)) &&
      ACTIVE_TRADE_STATUSES.has(tr.status)
        ? { ...tr, status: 'cancelled', updatedAt: now }
        : tr
    );
  } else {
    blocks = blocks.filter((b) => !(b.blockerId === myId && b.blockedId === targetUserId));
  }

  store.tradeBlocks = blocks;
  writeStore(store);
  res.json({ ok: true, blocked });
});

app.post('/api/trade/report', requireUser, (req, res) => {
  const r = req as Request & { userSession?: UserSessionRecord; usedCookieAuth?: boolean };
  if (r.usedCookieAuth && !isTrustedCookieMutationNode(req)) {
    res.status(403).json({ error: 'Untrusted mutation origin.' });
    return;
  }
  const myId = r.userSession!.userId;
  const reportedUserId =
    typeof req.body?.reportedUserId === 'string' ? req.body.reportedUserId.trim() : '';
  const tradeId =
    typeof req.body?.tradeId === 'string' && req.body.tradeId.trim() ? req.body.tradeId.trim() : null;
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 80) : '';
  const details = typeof req.body?.details === 'string' ? req.body.details.trim().slice(0, 600) : '';

  if (!reportedUserId || reportedUserId === myId || !reason) {
    res.status(400).json({ error: 'Şikayet nedeni ve kullanıcı zorunludur.' });
    return;
  }

  const store = readStore();
  const report: TradeReportRecord = {
    id: `rep_${crypto.randomBytes(10).toString('hex')}`,
    reporterId: myId,
    reportedUserId,
    tradeId,
    reason,
    details,
    status: 'open',
    createdAt: new Date().toISOString(),
  };
  store.tradeReports = [report, ...(store.tradeReports ?? [])];
  writeStore(store);
  res.status(201).json({ ok: true, reportId: report.id });
});

// --- BURXK ASISTAN (GEMINI SERVER-SIDE) ---
app.post('/api/assistant', async (req, res) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'API key is not configured. Please check Settings > Secrets.',
      code: 'KEY_MISSING',
    });
    return;
  }

  const rawMessages = Array.isArray(req.body?.messages) ? req.body.messages : [];
  const lang: 'tr' | 'en' = req.body?.lang === 'en' ? 'en' : 'tr';

  interface ChatTurn {
    role: 'user' | 'assistant';
    text: string;
  }

  const cleanHistory: ChatTurn[] = [];
  for (const m of rawMessages.slice(-14)) {
    const msg = m as { role?: unknown; text?: unknown };
    const role: 'user' | 'assistant' = msg?.role === 'assistant' ? 'assistant' : 'user';
    const text = typeof msg?.text === 'string' ? msg.text.trim().slice(0, 1800) : '';
    if (text) {
      cleanHistory.push({ role, text });
    }
  }

  if (cleanHistory.length === 0 || cleanHistory[cleanHistory.length - 1].role !== 'user') {
    res.status(400).json({ error: 'A user message is required.' });
    return;
  }

  const store = readStore();
  const systemInstruction = buildAssistantSystemPrompt(store, lang);

  const formattedInput = cleanHistory.map((m: ChatTurn) =>
    m.role === 'user'
      ? { type: 'user_input' as const, content: [{ type: 'text' as const, text: m.text }] }
      : { type: 'model_output' as const, content: [{ type: 'text' as const, text: m.text }] }
  );

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: formattedInput,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      res.status(502).json({ error: 'Empty response from assistant model.' });
      return;
    }

    res.json({ reply });
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status;
    if (status === 403 || status === 401) {
      res.status(status).json({
        error: 'Gemini API authentication failed. Please check your key in Settings > Secrets.',
        code: 'AUTH_ERROR',
      });
      return;
    }
    if (status === 429) {
      res.status(429).json({
        error: 'Assistant quota temporarily reached. Please try again shortly.',
        code: 'RATE_LIMIT',
      });
      return;
    }
    res.status(502).json({
      error: 'Assistant service could not respond right now. Please try again.',
      code: 'UPSTREAM_ERROR',
    });
  }
});

const arenaEngine = registerArenaExpress<PersistedStore>({
  app,
  readStore,
  writeStore,
  requireUser,
  isTrustedCookieMutation: isTrustedCookieMutationNode,
  extractBearerToken,
  extractCookieToken: extractCookieTokenNode,
  toPublicUser: (u) => toPublicUserNode(u as StoredUser),
});

// --- VITE DEV MIDDLEWARE / PRODUCTION STATIC ---
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);
  arenaEngine.attachWebSocket(httpServer);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`BURXK server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
