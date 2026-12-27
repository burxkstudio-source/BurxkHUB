import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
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

interface PersistedStore {
  projects: ProjectItem[];
  changelog: ChangelogEntry[];
  roadmap: RoadmapItem[];
  assistant: AssistantConfig;
  site: SiteOverrides;
  updatedAt: string;
  adminAuth?: AdminAuthRecord;
}

interface SessionRecord {
  createdAt: number;
  expiresAt: number;
}

const activeSessions = new Map<string, SessionRecord>();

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
  writeStore(reset);
  res.json(publicStorePayload(reset));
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BURXK server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
