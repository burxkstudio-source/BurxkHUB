import {
  CHANGELOG_ENTRIES,
  COPY,
  DEFAULT_ROADMAP,
  PROJECTS,
  SOCIAL_LINKS,
  type AssistantConfig,
  type ChangelogEntry,
  type Language,
  type ProjectItem,
  type RoadmapItem,
  type RoadmapStatus,
  type SiteOverrides,
  type StorePayload,
} from '../data/content.ts';

export interface KVNamespaceLike {
  get(key: string, type?: 'text' | 'json'): Promise<unknown>;
  put(key: string, value: string): Promise<void>;
}

export interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results?: T[] }>;
  run(): Promise<{ success?: boolean }>;
}

export interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatementLike;
  batch?<T = unknown>(statements: D1PreparedStatementLike[]): Promise<T[]>;
}

export interface UserPublicProfile {
  id: string;
  username: string;
  verified: boolean;
  isDeveloper: boolean;
  vault: Record<string, unknown> | null;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface CfEnv {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  ADMIN_PASSWORD?: string;
  ADMIN_SESSION_SECRET?: string;
  BURXK_KV?: KVNamespaceLike;
  BURXK_DB?: D1DatabaseLike;
}

export interface PagesContext<Params extends Record<string, string | string[]> = Record<string, string | string[]>> {
  request: Request;
  env: CfEnv;
  params: Params;
}

export interface AdminAuthEdgeRecord {
  salt: string;
  hash: string;
  iterations: number;
  updatedAt: string;
}

export interface EdgeStore extends StorePayload {
  adminAuth?: AdminAuthEdgeRecord;
}

const KV_STORE_KEY = 'burxk_store_v1';
const KV_SESSION_SECRET_KEY = 'burxk_session_secret_v1';
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const PBKDF2_ITERATIONS = 100_000;

let memorySessionSecret: string | null = null;

export function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...(extraHeaders ?? {}),
    },
  });
}

export function buildDefaultEdgeStore(): EdgeStore {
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

function normalizeEdgeStore(parsed: Partial<EdgeStore> | null | undefined): EdgeStore {
  const fallback = buildDefaultEdgeStore();
  if (!parsed || typeof parsed !== 'object') return fallback;

  const projects = (Array.isArray(parsed.projects) ? parsed.projects : fallback.projects).map((p) => {
    if (p.id !== 'burakai-pro-ultra') return p;
    const isOldUrl = !p.primaryUrl || p.primaryUrl.includes('burakai.vercel.app');
    const isOldImg = !p.image || p.image.includes('project_burakai_ultra_1798364395977');
    return {
      ...p,
      primaryUrl: isOldUrl ? 'https://burakai.pages.dev' : p.primaryUrl,
      image: isOldImg ? '/src/assets/images/project_burakai_white_1798829917808.jpg' : p.image,
      imageAlt: isOldImg
        ? {
            tr: 'BurakAI Pro Ultra beyaz stüdyo temalı kristal cam optik mercekler ve mavi-mor ışık kırılması görseli',
            en: 'BurakAI Pro Ultra minimalist white-themed crystal optical glass lenses refracting cobalt blue and lavender light',
          }
        : p.imageAlt,
      fallbackGradient: isOldImg ? 'from-white via-slate-100 to-blue-100' : p.fallbackGradient,
      notes: {
        tr: p.notes.tr.map((n) => n.replaceAll('burakai.vercel.app', 'burakai.pages.dev')),
        en: p.notes.en.map((n) => n.replaceAll('burakai.vercel.app', 'burakai.pages.dev')),
      },
    };
  });

  const changelog = (Array.isArray(parsed.changelog) ? parsed.changelog : fallback.changelog).map((c) => {
    if (c.projectUrl && c.projectUrl.includes('burakai.vercel.app')) {
      return { ...c, projectUrl: 'https://burakai.pages.dev' };
    }
    return c;
  });

  return {
    projects,
    changelog,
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
    updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    adminAuth: parsed.adminAuth,
  };
}

export async function readEdgeStore(env: CfEnv): Promise<EdgeStore> {
  if (!env.BURXK_KV) {
    return buildDefaultEdgeStore();
  }
  try {
    const stored = (await env.BURXK_KV.get(KV_STORE_KEY, 'json')) as Partial<EdgeStore> | null;
    return normalizeEdgeStore(stored);
  } catch {
    return buildDefaultEdgeStore();
  }
}

export async function writeEdgeStore(env: CfEnv, store: EdgeStore): Promise<void> {
  store.updatedAt = new Date().toISOString();
  if (!env.BURXK_KV) return;
  await env.BURXK_KV.put(KV_STORE_KEY, JSON.stringify(store));
}

export function publicStorePayload(store: EdgeStore): StorePayload {
  return {
    projects: store.projects,
    changelog: store.changelog,
    roadmap: store.roadmap,
    assistant: store.assistant,
    site: store.site,
    updatedAt: store.updatedAt,
  };
}

export function buildAssistantSystemPrompt(store: EdgeStore, lang: Language): string {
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

export function clampString(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  return raw.trim().slice(0, maxLen);
}

export function sanitizeSafeUrl(raw: unknown, fallback = '#'): string {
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

export function validateProjectInput(raw: unknown, existingId?: string): ProjectItem | null {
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

export function validateChangelogInput(raw: unknown): ChangelogEntry | null {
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

export function validateRoadmapInput(raw: unknown): RoadmapItem | null {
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

export function mergeSiteOverrides(
  current: SiteOverrides,
  incoming: Record<string, unknown>
): SiteOverrides {
  const heroTitle = incoming.heroTitle as Record<string, unknown> | undefined;
  const heroSubtitle = incoming.heroSubtitle as Record<string, unknown> | undefined;
  const aboutTitle = incoming.aboutTitle as Record<string, unknown> | undefined;
  const aboutDescription = incoming.aboutDescription as Record<string, unknown> | undefined;
  const studioNotice = incoming.studioNotice as Record<string, unknown> | undefined;

  return {
    heroTitle: {
      tr: clampString(heroTitle?.tr, 180, current.heroTitle.tr),
      en: clampString(heroTitle?.en, 180, current.heroTitle.en),
    },
    heroSubtitle: {
      tr: clampString(heroSubtitle?.tr, 420, current.heroSubtitle.tr),
      en: clampString(heroSubtitle?.en, 420, current.heroSubtitle.en),
    },
    aboutTitle: {
      tr: clampString(aboutTitle?.tr, 180, current.aboutTitle.tr),
      en: clampString(aboutTitle?.en, 180, current.aboutTitle.en),
    },
    aboutDescription: {
      tr: clampString(aboutDescription?.tr, 800, current.aboutDescription.tr),
      en: clampString(aboutDescription?.en, 800, current.aboutDescription.en),
    },
    studioNotice: {
      tr: clampString(studioNotice?.tr, 240, ''),
      en: clampString(studioNotice?.en, 240, ''),
    },
  };
}

export function mergeAssistantConfig(
  current: AssistantConfig,
  incoming: Record<string, unknown>
): AssistantConfig {
  const greeting = incoming.greeting as Record<string, unknown> | undefined;
  return {
    name: clampString(incoming.name, 60, current.name),
    greeting: {
      tr: clampString(greeting?.tr, 500, current.greeting.tr),
      en: clampString(greeting?.en, 500, current.greeting.en),
    },
    extraInstructions: clampString(
      incoming.extraInstructions,
      2000,
      current.extraInstructions
    ),
  };
}

// --- WEB CRYPTO AUTH HELPERS (Cloudflare Workers Compatible) ---

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function fromHex(hex: string): Uint8Array {
  const clean = hex.length % 2 === 0 ? hex : '';
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function toBase64Url(input: Uint8Array | string): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(b64u: string): Uint8Array | null {
  try {
    const padded = b64u.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64u.length + 3) % 4);
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

function constantTimeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  const maxLen = Math.max(a.length, b.length, 1);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (a[i % a.length] ?? 0) ^ (b[i % b.length] ?? 0);
  }
  return diff === 0;
}

function constantTimeEqualStrings(a: string, b: string): boolean {
  const enc = new TextEncoder();
  return constantTimeEqualBytes(enc.encode(a), enc.encode(b));
}

export async function hashPasswordEdge(
  password: string,
  saltHex?: string,
  iterations = PBKDF2_ITERATIONS
): Promise<AdminAuthEdgeRecord> {
  const saltBytes = saltHex
    ? fromHex(saltHex)
    : crypto.getRandomValues(new Uint8Array(16));
  const actualSaltHex = saltHex ?? toHex(saltBytes);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return {
    salt: actualSaltHex,
    hash: toHex(new Uint8Array(bits)),
    iterations,
    updatedAt: new Date().toISOString(),
  };
}

export function isEdgeSetupRequired(store: EdgeStore, env: CfEnv): boolean {
  if (typeof env.ADMIN_PASSWORD === 'string' && env.ADMIN_PASSWORD.length > 0) {
    return false;
  }
  return !store.adminAuth?.hash;
}

export async function verifyPasswordEdge(
  password: string,
  store: EdgeStore,
  env: CfEnv
): Promise<boolean> {
  if (typeof env.ADMIN_PASSWORD === 'string' && env.ADMIN_PASSWORD.length > 0) {
    return constantTimeEqualStrings(password, env.ADMIN_PASSWORD);
  }
  if (!store.adminAuth?.salt || !store.adminAuth?.hash) {
    return false;
  }
  const iterations = store.adminAuth.iterations || PBKDF2_ITERATIONS;
  const candidate = await hashPasswordEdge(password, store.adminAuth.salt, iterations);
  return constantTimeEqualStrings(candidate.hash, store.adminAuth.hash);
}

async function getSessionSecret(env: CfEnv): Promise<string> {
  if (typeof env.ADMIN_SESSION_SECRET === 'string' && env.ADMIN_SESSION_SECRET.length >= 16) {
    return env.ADMIN_SESSION_SECRET;
  }
  if (env.BURXK_KV) {
    try {
      const existing = await env.BURXK_KV.get(KV_SESSION_SECRET_KEY, 'text');
      if (typeof existing === 'string' && existing.length >= 32) {
        return existing;
      }
      const generated = toHex(crypto.getRandomValues(new Uint8Array(32)));
      await env.BURXK_KV.put(KV_SESSION_SECRET_KEY, generated);
      return generated;
    } catch {
      // fall through to runtime random secret
    }
  }
  if (!memorySessionSecret) {
    memorySessionSecret = toHex(crypto.getRandomValues(new Uint8Array(32)));
  }
  return memorySessionSecret;
}

async function signHmacSha256(secret: string, message: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return new Uint8Array(sig);
}

export async function createEdgeSessionToken(env: CfEnv): Promise<string> {
  const secret = await getSessionSecret(env);
  const now = Date.now();
  const payload = JSON.stringify({
    role: 'admin',
    iat: now,
    exp: now + SESSION_TTL_MS,
    jti: toHex(crypto.getRandomValues(new Uint8Array(12))),
  });
  const payloadB64 = toBase64Url(payload);
  const sig = await signHmacSha256(secret, payloadB64);
  return `${payloadB64}.${toBase64Url(sig)}`;
}

export function extractEdgeBearerToken(request: Request): string | null {
  const header = request.headers.get('authorization');
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

export async function verifyEdgeSessionToken(token: string | null, env: CfEnv): Promise<boolean> {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return false;

  const sigBytes = fromBase64Url(sigB64);
  const payloadBytes = fromBase64Url(payloadB64);
  if (!sigBytes || !payloadBytes) return false;

  const secret = await getSessionSecret(env);
  const expectedSig = await signHmacSha256(secret, payloadB64);
  if (!constantTimeEqualBytes(sigBytes, expectedSig)) return false;

  try {
    const parsed = JSON.parse(new TextDecoder().decode(payloadBytes)) as {
      exp?: number;
      role?: string;
    };
    if (parsed.role === 'user') return false;
    return typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

// --- USER ACCOUNT HELPERS (Cloudflare D1 Compatible) ---

const USER_SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 365 * 10; // 10 years (stays logged in until logout)
export const USER_SESSION_COOKIE_NAME = 'burxk_session';
export const USER_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 365 * 10;
const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function isRequestHttps(request: Request): boolean {
  const forwarded = request.headers.get('x-forwarded-proto');
  if (forwarded && forwarded.split(',')[0].trim().toLowerCase() === 'https') return true;
  try {
    return new URL(request.url).protocol === 'https:';
  } catch {
    return false;
  }
}

export function extractCookieToken(request: Request, name = USER_SESSION_COOKIE_NAME): string | null {
  const header = request.headers.get('cookie');
  if (!header) return null;
  const pairs = header.split(';');
  for (const part of pairs) {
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

export function buildUserSessionCookie(token: string, request: Request): string {
  const secure = isRequestHttps(request) ? '; Secure' : '';
  return `${USER_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${USER_SESSION_MAX_AGE_SECONDS}; HttpOnly; SameSite=None; Partitioned${secure}`;
}

export function clearUserSessionCookie(request: Request): string {
  const secure = isRequestHttps(request) ? '; Secure' : '';
  return `${USER_SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=None; Partitioned${secure}`;
}

export function isTrustedCookieMutation(request: Request): boolean {
  const xrw = request.headers.get('x-requested-with');
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  if (origin && host) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (originHost === host.toLowerCase()) return true;
    } catch {
      return false;
    }
  }
  return xrw === 'fetch' || xrw === 'XMLHttpRequest';
}

export function extractVaultBxc(vaultJsonOrObj: string | Record<string, unknown> | null | undefined): number {
  let obj: Record<string, unknown> | null = null;
  if (typeof vaultJsonOrObj === 'string') {
    try {
      const parsed = JSON.parse(vaultJsonOrObj);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        obj = parsed as Record<string, unknown>;
      }
    } catch {
      obj = null;
    }
  } else if (vaultJsonOrObj && typeof vaultJsonOrObj === 'object' && !Array.isArray(vaultJsonOrObj)) {
    obj = vaultJsonOrObj;
  }
  const raw = obj?.bxc;
  return typeof raw === 'number' && Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : 44;
}

export function applyAdminBxcUpdate(
  existingVault: string | Record<string, unknown> | null | undefined,
  mode: 'set' | 'add',
  amount: number
): Record<string, unknown> {
  let base: Record<string, unknown> = {};
  if (typeof existingVault === 'string') {
    try {
      const parsed = JSON.parse(existingVault);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        base = { ...(parsed as Record<string, unknown>) };
      }
    } catch {
      base = {};
    }
  } else if (existingVault && typeof existingVault === 'object' && !Array.isArray(existingVault)) {
    base = { ...existingVault };
  }
  const currentBxc = extractVaultBxc(base);
  const safeAmt = Math.trunc(amount);
  const nextBxc = Math.min(9_999_999, Math.max(0, mode === 'set' ? safeAmt : currentBxc + safeAmt));
  return {
    ...base,
    version: 2,
    bxc: nextBxc,
    updatedAt: Date.now(),
  };
}

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return toHex(new Uint8Array(digest));
}

export function generateRecoveryCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let raw = '';
  for (let i = 0; i < 16; i++) {
    raw += RECOVERY_ALPHABET[bytes[i] % RECOVERY_ALPHABET.length];
  }
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}`;
}

export function normalizeRecoveryCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
}

export function normalizeUsername(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, 24);
}

export function isValidUsername(username: string): boolean {
  return /^[a-zA-Z0-9_.-]{3,24}$/.test(username);
}

export function constantTimeEqualHex(a: string, b: string): boolean {
  return constantTimeEqualStrings(a, b);
}

export async function createUserSessionToken(
  userId: string,
  username: string,
  env: CfEnv
): Promise<string> {
  const secret = await getSessionSecret(env);
  const now = Date.now();
  const payload = JSON.stringify({
    role: 'user',
    sub: userId,
    username,
    iat: now,
    exp: now + USER_SESSION_TTL_MS,
    jti: toHex(crypto.getRandomValues(new Uint8Array(12))),
  });
  const payloadB64 = toBase64Url(payload);
  const sig = await signHmacSha256(secret, payloadB64);
  return `${payloadB64}.${toBase64Url(sig)}`;
}

export async function verifyUserSessionToken(
  token: string | null,
  env: CfEnv
): Promise<{ userId: string; username: string } | null> {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const sigBytes = fromBase64Url(sigB64);
  const payloadBytes = fromBase64Url(payloadB64);
  if (!sigBytes || !payloadBytes) return null;

  const secret = await getSessionSecret(env);
  const expectedSig = await signHmacSha256(secret, payloadB64);
  if (!constantTimeEqualBytes(sigBytes, expectedSig)) return null;

  try {
    const parsed = JSON.parse(new TextDecoder().decode(payloadBytes)) as {
      role?: string;
      sub?: string;
      username?: string;
      exp?: number;
    };
    if (
      parsed.role !== 'user' ||
      typeof parsed.sub !== 'string' ||
      typeof parsed.username !== 'string' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }
    return { userId: parsed.sub, username: parsed.username };
  } catch {
    return null;
  }
}

export function sanitizeVaultJson(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  try {
    const str = JSON.stringify(raw);
    if (str.length > 65_000) return null;
    return JSON.parse(str) as Record<string, unknown>;
  } catch {
    return null;
  }
}
