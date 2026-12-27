import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import {
  ArrowDown,
  ArrowUpRight,
  Bot,
  Box,
  Copy,
  Gamepad2,
  Image as ImageIcon,
  Link2,
  Lock,
} from 'lucide-react';
import {
  CHANGELOG_ENTRIES,
  COPY,
  DEFAULT_COSMIC_SETTINGS,
  HERO_IMAGE,
  PROJECTS,
  SOCIAL_LINKS,
  type CosmicSettings,
  type Language,
  type ProjectCategory,
  type ProjectItem,
  type StorePayload,
} from './data/content';
import { SpaceBackground } from './components/SpaceBackground';
import { InstagramIcon, Navbar } from './components/Navbar';
import { ProjectCard } from './components/ProjectCard';
import { ProjectModal } from './components/ProjectModal';
import { CosmicControl } from './components/CosmicControl';
import { CosmicLabSection, Tesseract3DCanvas } from './components/CosmicVisuals3D';
import { BurxkAssistant } from './components/BurxkAssistant';
import { AdminPanel } from './components/AdminPanel';
import {
  MagneticWrap,
  QuantumRippleLayer,
  ScanlineOverlay,
  ScrambleText,
  ScrollLaser,
} from './components/SpaceEffects';
import { Toast } from './components/Toast';

function GitHubIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.55 0-.27-.01-1.17-.02-2.13-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.76 2.69 1.25 3.35.96.1-.74.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.18-3.09-.12-.29-.51-1.46.11-3.04 0 0 .97-.31 3.17 1.18a10.9 10.9 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.62 1.58.23 2.75.11 3.04.74.81 1.18 1.83 1.18 3.09 0 4.41-2.69 5.38-5.26 5.67.41.36.78 1.06.78 2.14 0 1.54-.01 2.79-.01 3.17 0 .31.21.67.8.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );
}

const STORAGE_LANG_KEY = 'burxk_lang';
const STORAGE_COSMIC_KEY = 'burxk_cosmic_settings';

const FALLBACK_STORE: StorePayload = {
  projects: PROJECTS,
  changelog: CHANGELOG_ENTRIES,
  assistant: {
    name: 'Burxk Asistan',
    greeting: {
      tr: 'Merhaba! Ben Burxk Asistan. Projeler, sürümler, kontroller veya BURXK ekosistemi hakkında her şeyi sorabilirsin.',
      en: "Hi! I'm Burxk Assistant. Ask me anything about projects, releases, controls, or the BURXK ecosystem.",
    },
    extraInstructions: '',
  },
  site: {
    heroTitle: { tr: COPY.tr.hero.title, en: COPY.en.hero.title },
    heroSubtitle: { tr: COPY.tr.hero.subtitle, en: COPY.en.hero.subtitle },
    aboutTitle: { tr: COPY.tr.about.title, en: COPY.en.about.title },
    aboutDescription: { tr: COPY.tr.about.description, en: COPY.en.about.description },
    studioNotice: { tr: '', en: '' },
  },
  updatedAt: new Date().toISOString(),
};

function loadInitialLang(): Language {
  try {
    const saved = localStorage.getItem(STORAGE_LANG_KEY);
    if (saved === 'en' || saved === 'tr') return saved;
  } catch {
    // ignore storage errors
  }
  return 'tr';
}

function loadInitialCosmic(): CosmicSettings {
  try {
    const saved = localStorage.getItem(STORAGE_COSMIC_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<CosmicSettings>;
      return {
        starDensity:
          typeof parsed.starDensity === 'number'
            ? Math.min(100, Math.max(0, parsed.starDensity))
            : DEFAULT_COSMIC_SETTINGS.starDensity,
        nebulaIntensity:
          typeof parsed.nebulaIntensity === 'number'
            ? Math.min(100, Math.max(0, parsed.nebulaIntensity))
            : DEFAULT_COSMIC_SETTINGS.nebulaIntensity,
        glowIntensity:
          typeof parsed.glowIntensity === 'number'
            ? Math.min(100, Math.max(0, parsed.glowIntensity))
            : DEFAULT_COSMIC_SETTINGS.glowIntensity,
        motionEnabled:
          typeof parsed.motionEnabled === 'boolean'
            ? parsed.motionEnabled
            : DEFAULT_COSMIC_SETTINGS.motionEnabled,
        themeMode:
          parsed.themeMode === 'supernova' || parsed.themeMode === 'deep-space'
            ? parsed.themeMode
            : DEFAULT_COSMIC_SETTINGS.themeMode,
      };
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_COSMIC_SETTINGS;
}

async function copyTextSafely(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // fall through to textarea fallback
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export default function App() {
  const [lang, setLang] = useState<Language>(loadInitialLang);
  const [cosmicSettings, setCosmicSettings] = useState<CosmicSettings>(loadInitialCosmic);
  const [store, setStore] = useState<StorePayload>(FALLBACK_STORE);
  const [activeCategory, setActiveCategory] = useState<ProjectCategory>('all');
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [heroMode, setHeroMode] = useState<'3d' | 'image'>('3d');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<string>('projects');
  const [heroImageError, setHeroImageError] = useState(false);
  const [warpSignal, setWarpSignal] = useState(0);
  const [scanKey, setScanKey] = useState(0);

  const toastTimerRef = useRef<number | null>(null);
  const t = COPY[lang];
  const glowStrength = cosmicSettings.glowIntensity / 75;
  const isNova = cosmicSettings.themeMode === 'supernova';

  // Fetch dynamic projects / changelog / studio overrides from backend
  useEffect(() => {
    fetch('/api/content')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: StorePayload | null) => {
        if (data && Array.isArray(data.projects)) {
          setStore(data);
        }
      })
      .catch(() => {
        // Keep bundled fallback silently if backend unavailable
      });
  }, []);

  // Subtle keyboard shortcut to open Admin Panel (Ctrl+Shift+A)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setAdminOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(STORAGE_LANG_KEY, lang);
    } catch {
      // ignore storage errors
    }
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_COSMIC_KEY, JSON.stringify(cosmicSettings));
    } catch {
      // ignore storage errors
    }
  }, [cosmicSettings]);

  // Observe visible sections for active navbar underline
  useEffect(() => {
    const sectionIds = ['projects', 'lab', 'changelog', 'about'];
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveSection(visible[0].target.id);
        }
      },
      { rootMargin: '-25% 0px -55% 0px', threshold: [0.1, 0.35, 0.6] }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback((message: string) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToastMessage(message);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  }, []);

  const handleCopy = useCallback(
    async (value: string, successText: string) => {
      const ok = await copyTextSafely(value);
      if (ok) {
        showToast(successText);
      }
    },
    [showToast]
  );

  const handleToggleLang = useCallback(() => {
    setLang((prev) => (prev === 'tr' ? 'en' : 'tr'));
  }, []);

  const handleSpotlightMove = (e: MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const angleDeg =
      (Math.atan2(y / rect.height - 0.5, x / rect.width - 0.5) * 180) / Math.PI + 180;
    e.currentTarget.style.setProperty('--mouse-x', `${x}px`);
    e.currentTarget.style.setProperty('--mouse-y', `${y}px`);
    e.currentTarget.style.setProperty('--mouse-angle', `${angleDeg.toFixed(1)}deg`);
  };

  const handleSystemScan = useCallback(() => {
    setScanKey((prev) => prev + 1);
    showToast(COPY[lang].nav.systemScanToast);
  }, [lang, showToast]);

  const handleWarpExplore = useCallback(() => {
    setWarpSignal((prev) => prev + 1);
  }, []);

  const filteredProjects = useMemo(() => {
    if (activeCategory === 'all') return store.projects;
    return store.projects.filter((p) => p.category === activeCategory);
  }, [activeCategory, store.projects]);

  const filterTabs: Array<{ id: ProjectCategory; label: string; count: number }> = [
    { id: 'all', label: t.projects.filters.all, count: store.projects.length },
    {
      id: 'game',
      label: t.projects.filters.game,
      count: store.projects.filter((p) => p.category === 'game').length,
    },
    {
      id: 'desktop',
      label: t.projects.filters.desktop,
      count: store.projects.filter((p) => p.category === 'desktop').length,
    },
    {
      id: 'ai',
      label: t.projects.filters.ai,
      count: store.projects.filter((p) => p.category === 'ai').length,
    },
  ];

  const getTimelineAccent = (color: 'violet' | 'blue' | 'emerald') => {
    if (color === 'violet') return 'bg-violet-400 shadow-[0_0_12px_rgba(167,139,250,0.65)]';
    if (color === 'blue') return 'bg-blue-400 shadow-[0_0_12px_rgba(96,165,250,0.65)]';
    return 'bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.65)]';
  };

  const getVersionTextClass = (color: 'violet' | 'blue' | 'emerald') => {
    if (color === 'violet') return 'text-violet-300';
    if (color === 'blue') return 'text-blue-300';
    return 'text-emerald-300';
  };

  const studioNotice = store.site.studioNotice[lang]?.trim();

  return (
    <div
      id="top"
      data-cosmic-theme={cosmicSettings.themeMode}
      className="relative min-h-screen text-slate-100 transition-colors duration-700"
      style={{ backgroundColor: 'var(--cosmic-bg)' }}
    >
      {/* 6. Scroll Laser Progress Bar with Comet Tip */}
      <ScrollLaser />

      {/* 3. Quantum Click Ripple Layer */}
      <QuantumRippleLayer themeMode={cosmicSettings.themeMode} />

      {/* 9. Holographic System Radar Scanline */}
      <ScanlineOverlay scanKey={scanKey} themeMode={cosmicSettings.themeMode} />

      {/* Enhanced Animated Deep Space / Supernova Canvas */}
      <SpaceBackground settings={cosmicSettings} warpSignal={warpSignal} />

      {/* Fixed Glass Navbar */}
      <Navbar
        lang={lang}
        onToggleLang={handleToggleLang}
        activeSection={activeSection}
        onSystemScan={handleSystemScan}
      />

      <main className="relative z-10">
        {/* Optional Admin-Controlled Studio Notice */}
        {studioNotice && (
          <div className="mx-auto max-w-6xl px-5 pt-20 sm:px-6 lg:px-8">
            <div className="rounded-xl border border-violet-400/25 bg-violet-600/12 px-4 py-2.5 text-center font-mono text-xs text-violet-100 backdrop-blur-xl">
              {studioNotice}
            </div>
          </div>
        )}

        {/* 1. HERO SECTION */}
        <section
          className={`mx-auto max-w-6xl px-5 pb-20 sm:px-6 sm:pb-24 lg:px-8 lg:pb-28 ${
            studioNotice ? 'pt-10 sm:pt-14 lg:pt-16' : 'pt-28 sm:pt-36 lg:pt-40'
          }`}
        >
          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left Typographic Column */}
            <div className="flex flex-col justify-center lg:col-span-7">
              <p className="mb-5 font-mono text-[11.5px] font-medium tracking-[0.14em] text-violet-300/95">
                {t.hero.badge}
              </p>

              <h1
                className={`font-display text-4xl font-bold leading-[1.08] tracking-[-0.025em] sm:text-5xl lg:text-[3.45rem] text-balance bg-clip-text text-transparent animate-shimmer-text ${
                  isNova
                    ? 'bg-gradient-to-r from-amber-50 via-orange-200 to-red-300'
                    : 'bg-gradient-to-r from-white via-violet-100 to-blue-200'
                }`}
              >
                <ScrambleText text={store.site.heroTitle[lang] || t.hero.title} speed={22} />
              </h1>

              <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-300/90 sm:text-[17px]">
                {store.site.heroSubtitle[lang] || t.hero.subtitle}
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-3.5">
                <MagneticWrap>
                  <a
                    href="#projects"
                    onClick={handleWarpExplore}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold text-white transition-all duration-200 active:scale-[0.98] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
                    style={{
                      background:
                        'linear-gradient(120deg, var(--accent-a) 0%, var(--accent-b) 100%)',
                      boxShadow: '0 0 28px rgba(var(--accent-a-rgb), 0.38)',
                    }}
                  >
                    <span>{t.hero.exploreCta}</span>
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  </a>
                </MagneticWrap>

                <MagneticWrap>
                  <button
                    type="button"
                    onClick={() => setAssistantOpen(true)}
                    className={`inline-flex h-12 items-center justify-center gap-2 rounded-xl border px-5 text-sm font-medium backdrop-blur-xl transition-all duration-200 active:scale-[0.98] whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${
                      isNova
                        ? 'border-amber-400/35 bg-amber-500/[0.1] text-amber-100 hover:border-amber-300/60 hover:bg-amber-500/[0.18] focus-visible:ring-amber-400'
                        : 'border-cyan-400/30 bg-cyan-500/[0.08] text-cyan-100 hover:border-cyan-300/55 hover:bg-cyan-500/[0.16] focus-visible:ring-cyan-400'
                    }`}
                  >
                    <Bot
                      className={`h-4 w-4 ${isNova ? 'text-amber-300' : 'text-cyan-300'}`}
                      aria-hidden="true"
                    />
                    <span>{store.assistant.name}</span>
                  </button>
                </MagneticWrap>

                <MagneticWrap strength={0.2}>
                  <a
                    href={SOCIAL_LINKS.instagram}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/14 bg-white/[0.04] px-5 text-sm font-medium text-slate-100 backdrop-blur-xl transition-all duration-200 hover:border-white/30 hover:bg-white/[0.08] active:scale-[0.98] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
                  >
                    <InstagramIcon
                      className={`h-4 w-4 ${isNova ? 'text-orange-300' : 'text-violet-300'}`}
                    />
                    <span>{t.hero.handleCta}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  </a>
                </MagneticWrap>
              </div>
            </div>

            {/* Right Interactive 3D / Artwork Showcase */}
            <div className="lg:col-span-5 flex">
              <div
                onMouseMove={handleSpotlightMove}
                style={{ ['--glow-strength' as string]: glowStrength }}
                className="glass-spotlight animate-float-slow relative flex min-h-[300px] w-full flex-col overflow-hidden rounded-2xl lg:min-h-[390px]"
              >
                {/* Toggle between Live 3D Tesseract & Render */}
                <div className="absolute top-3.5 right-3.5 z-20 inline-flex items-center gap-1 rounded-lg border border-white/12 bg-black/50 p-1 backdrop-blur-md">
                  <button
                    type="button"
                    onClick={() => setHeroMode('3d')}
                    className={`inline-flex h-7 items-center gap-1 rounded-md px-2 font-mono text-[10.5px] transition-colors cursor-pointer ${
                      heroMode === '3d'
                        ? 'bg-violet-600/85 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Box className="h-3 w-3" aria-hidden="true" />
                    <span>3D</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHeroMode('image')}
                    className={`inline-flex h-7 items-center gap-1 rounded-md px-2 font-mono text-[10.5px] transition-colors cursor-pointer ${
                      heroMode === 'image'
                        ? 'bg-violet-600/85 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <ImageIcon className="h-3 w-3" aria-hidden="true" />
                    <span>{lang === 'tr' ? 'Görsel' : 'Art'}</span>
                  </button>
                </div>

                {heroMode === '3d' ? (
                  <div className="relative z-10 h-full w-full flex-1 bg-gradient-to-b from-[#070914]/90 via-[#05060a]/80 to-[#060812]">
                    <Tesseract3DCanvas
                      motionEnabled={cosmicSettings.motionEnabled}
                      themeMode={cosmicSettings.themeMode}
                    />
                  </div>
                ) : !heroImageError ? (
                  <img
                    src={HERO_IMAGE}
                    alt="BURXK deep space glass prism monolith"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImageError(true)}
                    className="h-full w-full object-cover object-center transition-transform duration-700 ease-out hover:scale-[1.03]"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-violet-950/70 via-[#070912] to-blue-950/60">
                    <span className="font-display text-3xl font-bold tracking-[0.2em] text-white/80">
                      BURXK
                    </span>
                  </div>
                )}

                <div
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#05060a]/92 to-transparent"
                  aria-hidden="true"
                />

                <div className="pointer-events-none absolute inset-x-5 bottom-4 z-10 flex items-center justify-between gap-3">
                  <span className="font-mono text-[11px] text-slate-200/90">
                    {heroMode === '3d' ? t.lab.dragHint : t.hero.prismCaption}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Subtle Horizontal Hairline Divider */}
        <div className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8" aria-hidden="true">
          <div className="h-px w-full bg-gradient-to-r from-transparent via-white/[0.12] to-transparent" />
        </div>

        {/* 2. PROJECTS SHOWCASE */}
        <section
          id="projects"
          className="mx-auto max-w-6xl px-5 py-20 sm:px-6 sm:py-24 lg:px-8"
        >
          <div className="mb-10 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="mb-2 font-mono text-xs font-medium tracking-[0.1em] text-violet-300/90">
                {t.projects.kicker}
              </p>
              <h2 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                <ScrambleText text={t.projects.title} />
              </h2>
              <p className="mt-2.5 max-w-lg text-sm leading-relaxed text-slate-400 sm:text-[15px]">
                {t.projects.subtitle}
              </p>
            </div>

            {/* Category Filter Tabs */}
            <div
              role="tablist"
              aria-label={t.projects.title}
              className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] p-1.5 backdrop-blur-xl self-start md:self-auto"
            >
              {filterTabs.map((tab) => {
                const isActive = activeCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveCategory(tab.id)}
                    className={`inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-xs font-medium transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
                      isActive
                        ? 'bg-gradient-to-r from-violet-600/90 to-blue-600/90 text-white shadow-[0_4px_16px_rgba(124,58,237,0.3)]'
                        : 'text-slate-400 hover:bg-white/[0.06] hover:text-slate-100'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`font-mono text-[10.5px] tabular-nums ${
                        isActive ? 'text-violet-100/90' : 'text-slate-500'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {filteredProjects.length > 0 ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 items-stretch">
              {filteredProjects.map((project, index) => (
                <ProjectCard
                  key={`${activeCategory}-${project.id}`}
                  project={project}
                  lang={lang}
                  glowStrength={glowStrength}
                  index={index}
                  onInspect={setSelectedProject}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-12 text-center text-sm text-slate-400">
              {t.projects.empty}
            </div>
          )}
        </section>

        {/* Subtle Horizontal Hairline Divider */}
        <div className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8" aria-hidden="true">
          <div className="h-px w-full bg-gradient-to-r from-transparent via-white/[0.12] to-transparent" />
        </div>

        {/* 3. INTERACTIVE 3D COSMIC VISUAL LAB */}
        <CosmicLabSection
          lang={lang}
          motionEnabled={cosmicSettings.motionEnabled}
          glowStrength={glowStrength}
          themeMode={cosmicSettings.themeMode}
          projects={store.projects}
          onSelectProject={setSelectedProject}
        />

        {/* Subtle Horizontal Hairline Divider */}
        <div className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8" aria-hidden="true">
          <div className="h-px w-full bg-gradient-to-r from-transparent via-white/[0.12] to-transparent" />
        </div>

        {/* 4. DEVELOPMENT LOG / CHANGELOG */}
        <section
          id="changelog"
          className="mx-auto max-w-6xl px-5 py-20 sm:px-6 sm:py-24 lg:px-8"
        >
          <div className="mb-12">
            <p className="mb-2 font-mono text-xs font-medium tracking-[0.1em] text-blue-300/90">
              {t.changelog.kicker}
            </p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
              <ScrambleText text={t.changelog.title} />
            </h2>
            <p className="mt-2.5 max-w-lg text-sm leading-relaxed text-slate-400 sm:text-[15px]">
              {t.changelog.subtitle}
            </p>
          </div>

          <div className="relative space-y-5 pl-7 sm:pl-9">
            <div
              className="absolute top-3 bottom-3 left-[7px] w-px bg-gradient-to-b from-violet-500/60 via-blue-500/40 to-emerald-500/40 sm:left-[9px]"
              aria-hidden="true"
            />

            {store.changelog.map((entry) => (
              <article
                key={entry.id}
                onMouseMove={handleSpotlightMove}
                style={{ ['--glow-strength' as string]: glowStrength }}
                className="glass-spotlight relative rounded-2xl p-5 sm:p-6"
              >
                <span
                  className={`absolute top-7 -left-[25px] h-2.5 w-2.5 rounded-full sm:-left-[31px] ${getTimelineAccent(
                    entry.statusColor
                  )}`}
                  aria-hidden="true"
                />

                <div className="relative z-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs tabular-nums">
                      <span className={`font-semibold ${getVersionTextClass(entry.statusColor)}`}>
                        {entry.version}
                      </span>
                      <span className="text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-400">{entry.tag[lang]}</span>
                    </div>

                    <p className="text-sm leading-relaxed text-slate-300 sm:text-[15px]">
                      <strong className="font-semibold text-white">{entry.project}:</strong>{' '}
                      {entry.description[lang]}
                    </p>
                  </div>

                  <a
                    href={entry.projectUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 self-start rounded-lg border border-white/10 bg-white/[0.03] px-3.5 text-xs font-medium text-slate-200 transition-colors hover:border-violet-400/40 hover:bg-white/[0.08] hover:text-white whitespace-nowrap shrink-0 sm:self-center"
                  >
                    <span>{t.changelog.openLink}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Subtle Horizontal Hairline Divider */}
        <div className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8" aria-hidden="true">
          <div className="h-px w-full bg-gradient-to-r from-transparent via-white/[0.12] to-transparent" />
        </div>

        {/* 5. ABOUT & QUICK SHARE */}
        <section
          id="about"
          className="mx-auto max-w-6xl px-5 py-20 sm:px-6 sm:py-24 lg:px-8"
        >
          <div
            onMouseMove={handleSpotlightMove}
            style={{ ['--glow-strength' as string]: glowStrength }}
            className="glass-spotlight rounded-2xl p-7 sm:p-10 lg:p-12"
          >
            <div className="relative z-10 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7">
                <p className="mb-2 font-mono text-xs font-medium tracking-[0.1em] text-violet-300/90">
                  {t.about.kicker}
                </p>
                <h2 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl text-balance">
                  <ScrambleText text={store.site.aboutTitle[lang] || t.about.title} />
                </h2>
                <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-[15.5px]">
                  {store.site.aboutDescription[lang] || t.about.description}
                </p>
              </div>

              <div className="lg:col-span-5 flex flex-col gap-3 lg:items-end">
                <p className="font-mono text-xs text-slate-400">{t.about.shareTitle}</p>
                <div className="flex w-full flex-col gap-2.5 sm:flex-row lg:w-auto lg:flex-col">
                  <button
                    type="button"
                    onClick={() => handleCopy(SOCIAL_LINKS.instagramHandle, t.about.copiedHandle)}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.05] px-5 text-xs font-semibold text-white transition-all duration-200 hover:border-violet-400/50 hover:bg-white/[0.1] active:scale-[0.985] whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
                  >
                    <Copy className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
                    <span>{t.about.copyHandle}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopy(window.location.href, t.about.copiedSite)}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.03] px-5 text-xs font-medium text-slate-200 transition-all duration-200 hover:border-blue-400/50 hover:bg-white/[0.08] hover:text-white active:scale-[0.985] whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                  >
                    <Link2 className="h-3.5 w-3.5 text-blue-300" aria-hidden="true" />
                    <span>{t.about.copySite}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 6. FOOTER */}
      <footer className="relative z-10 border-t border-white/[0.08] bg-[#05060a]/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <div className="space-y-1">
            <p className="font-display text-sm font-semibold text-white">
              {t.footer.tagline}
            </p>
            <p className="font-mono text-xs text-slate-500">
              {SOCIAL_LINKS.instagramHandle} · © {new Date().getFullYear()} BURXK
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={SOCIAL_LINKS.instagram}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-slate-300 transition-colors hover:border-violet-400/40 hover:bg-white/[0.07] hover:text-white"
            >
              <InstagramIcon className="h-3.5 w-3.5 text-violet-300" />
              <span>Instagram</span>
            </a>

            <a
              href={SOCIAL_LINKS.github}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-slate-300 transition-colors hover:border-violet-400/40 hover:bg-white/[0.07] hover:text-white"
            >
              <GitHubIcon className="h-3.5 w-3.5 text-slate-200" />
              <span>GitHub</span>
            </a>

            <a
              href={SOCIAL_LINKS.itch}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-slate-300 transition-colors hover:border-blue-400/40 hover:bg-white/[0.07] hover:text-white"
            >
              <Gamepad2 className="h-3.5 w-3.5 text-blue-300" aria-hidden="true" />
              <span>itch.io</span>
            </a>

            <a
              href={SOCIAL_LINKS.burakai}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-slate-300 transition-colors hover:border-emerald-400/40 hover:bg-white/[0.07] hover:text-white"
            >
              <Bot className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
              <span>BurakAI</span>
            </a>

            <button
              type="button"
              onClick={() => handleCopy(window.location.href, t.about.copiedSite)}
              aria-label={t.footer.copyLink}
              title={t.footer.copyLink}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-300 transition-colors hover:border-violet-400/40 hover:bg-white/[0.07] hover:text-white cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setAdminOpen(true)}
              aria-label={t.footer.admin}
              title={t.footer.admin}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.02] text-slate-500 transition-colors hover:border-violet-400/40 hover:bg-white/[0.07] hover:text-violet-200 cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </footer>

      {/* Interactive Project Detail Modal */}
      <ProjectModal
        project={selectedProject}
        lang={lang}
        onClose={() => setSelectedProject(null)}
      />

      {/* Built-in Burxk Asistan Drawer */}
      <BurxkAssistant
        lang={lang}
        config={store.assistant}
        open={assistantOpen}
        onOpenChange={setAssistantOpen}
      />

      {/* Protected Admin Panel Modal */}
      <AdminPanel
        open={adminOpen}
        lang={lang}
        store={store}
        onClose={() => setAdminOpen(false)}
        onStoreUpdate={setStore}
        onNotify={showToast}
      />

      {/* Interactive Atmosphere Control Popover */}
      <CosmicControl
        lang={lang}
        settings={cosmicSettings}
        onChange={setCosmicSettings}
      />

      {/* Floating Clipboard / Status Toast */}
      <Toast message={toastMessage} />
    </div>
  );
}
