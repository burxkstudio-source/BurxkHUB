export type Language = 'tr' | 'en';

export type ProjectCategory = 'all' | 'game' | 'desktop' | 'ai';

export type CosmicThemeMode =
  // Common (6)
  | 'deep-space'
  | 'quartz'
  | 'arctic-snow'
  | 'ink-paper'
  | 'night-steel'
  | 'mist-forest'
  // Rare (6)
  | 'supernova'
  | 'aurora'
  | 'underwater-caustics'
  | 'sakura-breeze'
  | 'golden-desert'
  | 'blueprint-arch'
  // Epic (7)
  | 'cyber-neon'
  | 'quantum-matrix'
  | 'synthwave-horizon'
  | 'retro-crt'
  | 'storm-chamber'
  | 'bioluminescence'
  | 'lava-rift'
  // Mythic (5)
  | 'solar-eclipse'
  | 'obsidian-gold'
  | 'cosmic-cathedral'
  | 'shattered-reality'
  | 'astral-silk'
  // Expanded Themes (6)
  | 'desert-mirage'
  | 'jade-palace'
  | 'amethyst-cathedral'
  | 'storm-tempest'
  | 'velvet-night'
  | 'coral-reef'
  // Special / Sacred (1)
  | 'allah-nur'
  // BURXK Premium Exclusive (1)
  | 'burxk-obsidian';

export type RoadmapStatus = 'planned' | 'in-progress' | 'soon' | 'shipped';

export interface RoadmapItem {
  id: string;
  title: Record<Language, string>;
  description: Record<Language, string>;
  category: Exclude<ProjectCategory, 'all'>;
  status: RoadmapStatus;
  votes: number;
}

export interface CosmicSettings {
  starDensity: number; // 0 to 100
  nebulaIntensity: number; // 0 to 100
  glowIntensity: number; // 0 to 100
  motionEnabled: boolean;
  themeMode: CosmicThemeMode;
}

export interface KeyControl {
  key: string;
  action: Record<Language, string>;
}

export interface ThemePack {
  id: string;
  name: Record<Language, string>;
  accent: string;
  gradient: string;
}

export interface SpecItem {
  label: Record<Language, string>;
  value: Record<Language, string>;
}

export interface ProjectItem {
  id: string;
  category: Exclude<ProjectCategory, 'all'>;
  categoryLabel: Record<Language, string>;
  title: string;
  version: string;
  tags: Record<Language, string[]>;
  shortDescription: Record<Language, string>;
  highlightMetric?: Record<Language, string>;
  image: string;
  imageAlt: Record<Language, string>;
  fallbackGradient: string;
  primaryUrl: string;
  primaryCta: Record<Language, string>;
  secondaryCta: Record<Language, string>;
  accentColor: string;
  specs: SpecItem[];
  versionStatus: Record<Language, string>;
  notes: Record<Language, string[]>;
  controls?: KeyControl[];
  themePacks?: ThemePack[];
  recoveryFile?: {
    filename: string;
    description: Record<Language, string>;
  };
  features?: Record<Language, string[]>;
}

export interface ChangelogEntry {
  id: string;
  version: string;
  project: string;
  projectUrl: string;
  statusColor: 'violet' | 'blue' | 'emerald';
  description: Record<Language, string>;
  tag: Record<Language, string>;
}

export interface AssistantConfig {
  name: string;
  greeting: Record<Language, string>;
  extraInstructions: string;
}

export interface SiteOverrides {
  heroTitle: Record<Language, string>;
  heroSubtitle: Record<Language, string>;
  aboutTitle: Record<Language, string>;
  aboutDescription: Record<Language, string>;
  studioNotice: Record<Language, string>;
}

export interface StorePayload {
  projects: ProjectItem[];
  changelog: ChangelogEntry[];
  roadmap: RoadmapItem[];
  assistant: AssistantConfig;
  site: SiteOverrides;
  updatedAt: string;
}

export const IMAGE_PRESETS = [
  {
    id: 'prism',
    label: { tr: 'Kozmik Prizma', en: 'Cosmic Prism' },
    url: '/src/assets/images/hero_cosmic_prism_1798364394803.jpg',
  },
  {
    id: 'last-lesson',
    label: { tr: 'The Last Lesson', en: 'The Last Lesson' },
    url: '/src/assets/images/project_last_lesson_1798364395470.jpg',
  },
  {
    id: 'customizing',
    label: { tr: 'Burxk Customizing', en: 'Burxk Customizing' },
    url: '/src/assets/images/project_burxk_customizing_1798364394838.jpg',
  },
  {
    id: 'burakai',
    label: { tr: 'BurakAI Optik (Beyaz)', en: 'BurakAI Optics (Light)' },
    url: '/src/assets/images/project_burakai_white_1798829917808.jpg',
  },
] as const;

export const SOCIAL_LINKS = {
  instagram: 'https://www.instagram.com/burxkstudio/',
  instagramHandle: '@burxkstudio',
  github: 'https://github.com/burxkstudio-source',
  githubRepo: 'https://github.com/burxkstudio-source/Burxk-Customize',
  itch: 'https://burxk-studio.itch.io/thelastlesson',
  burakai: 'https://burakai.pages.dev',
} as const;

export const HERO_IMAGE = '/src/assets/images/hero_cosmic_prism_1798364394803.jpg';

export const DEFAULT_COSMIC_SETTINGS: CosmicSettings = {
  starDensity: 65,
  nebulaIntensity: 60,
  glowIntensity: 75,
  motionEnabled: true,
  themeMode: 'deep-space',
};

export const COSMIC_PRESETS: Array<{
  id: 'calm' | 'balanced' | 'deep';
  label: Record<Language, string>;
  settings: Omit<CosmicSettings, 'themeMode'>;
}> = [
  {
    id: 'calm',
    label: { tr: 'Sakin', en: 'Calm' },
    settings: {
      starDensity: 30,
      nebulaIntensity: 32,
      glowIntensity: 45,
      motionEnabled: true,
    },
  },
  {
    id: 'balanced',
    label: { tr: 'Dengeli', en: 'Balanced' },
    settings: {
      starDensity: DEFAULT_COSMIC_SETTINGS.starDensity,
      nebulaIntensity: DEFAULT_COSMIC_SETTINGS.nebulaIntensity,
      glowIntensity: DEFAULT_COSMIC_SETTINGS.glowIntensity,
      motionEnabled: true,
    },
  },
  {
    id: 'deep',
    label: { tr: 'Derin Uzay', en: 'Deep Space' },
    settings: {
      starDensity: 100,
      nebulaIntensity: 92,
      glowIntensity: 100,
      motionEnabled: true,
    },
  },
];

export const PROJECTS: ProjectItem[] = [
  {
    id: 'the-last-lesson',
    category: 'game',
    categoryLabel: {
      tr: 'Oyun',
      en: 'Game',
    },
    title: 'The Last Lesson',
    version: 'v1.0',
    tags: {
      tr: ['v1.0', 'Survival', 'Windows · 1.5 GB'],
      en: ['v1.0', 'Survival', 'Windows · 1.5 GB'],
    },
    shortDescription: {
      tr: 'BURXK Studio tarafından geliştirilen atmosferik hayatta kalma oyunu. Etkileşim (F), yakın dövüş/fırlatma (E) ve karanlık ortam mekanikleriyle geliştirilmeye devam ediyor.',
      en: 'An atmospheric survival game developed by BURXK Studio. Built around interaction (F), melee/throwing (E), and tense dark-environment mechanics, with active updates underway.',
    },
    image: '/src/assets/images/project_last_lesson_1798364395470.jpg',
    imageAlt: {
      tr: 'The Last Lesson karanlık koridor, el feneri ışığı ve masa üzerindeki çekiç sahnesi',
      en: 'The Last Lesson dark hallway illuminated by a narrow flashlight beam with a hammer on a wooden desk',
    },
    fallbackGradient: 'from-slate-900 via-indigo-950/70 to-zinc-950',
    primaryUrl: SOCIAL_LINKS.itch,
    primaryCta: {
      tr: "itch.io'da İndir",
      en: 'Download on itch.io',
    },
    secondaryCta: {
      tr: 'Detayları İncele',
      en: 'View Details',
    },
    accentColor: '#818cf8',
    specs: [
      {
        label: { tr: 'Platform', en: 'Platform' },
        value: { tr: 'Windows', en: 'Windows' },
      },
      {
        label: { tr: 'Sürüm', en: 'Version' },
        value: { tr: 'v1.0 (Yayında)', en: 'v1.0 (Released)' },
      },
      {
        label: { tr: 'Tür', en: 'Genre' },
        value: { tr: 'Hayatta Kalma', en: 'Survival' },
      },
      {
        label: { tr: 'Boyut', en: 'Storage' },
        value: { tr: '1.5 GB', en: '1.5 GB' },
      },
    ],
    versionStatus: {
      tr: 'v1.0 yayında; v1.1 el feneri iyileştirmesi geliştiriliyor.',
      en: 'v1.0 is live; v1.1 flashlight refinement is currently in development.',
    },
    controls: [
      {
        key: 'F',
        action: { tr: 'Etkileşim', en: 'Interact' },
      },
      {
        key: 'E',
        action: { tr: 'Çekiç fırlatma', en: 'Throw hammer' },
      },
      {
        key: '1',
        action: { tr: 'El feneri', en: 'Flashlight' },
      },
    ],
    notes: {
      tr: [
        'Karanlık atmosfer ve dar görüş açılı el feneri üzerine kurulu ilk oynanabilir sürüm.',
        'v1.1 güncellemesinde el feneri ışık dağılımı ve karanlık sahne dengesi iyileştiriliyor.',
        'Güncel indirme paketi doğrudan itch.io sayfası üzerinden sunulmaktadır.',
      ],
      en: [
        'First playable release focused on dark atmosphere and narrow-beam flashlight tension.',
        'The upcoming v1.1 patch refines flashlight falloff and dark-scene visibility balance.',
        'The latest playable build is distributed directly via itch.io.',
      ],
    },
  },
  {
    id: 'burxk-customizing',
    category: 'desktop',
    categoryLabel: {
      tr: 'Masaüstü Yazılımı',
      en: 'Desktop Software',
    },
    title: 'Burxk Customizing',
    version: 'v3.0.1',
    tags: {
      tr: ['v3.0.1', 'Windows 10/11', '~45 MB RAM'],
      en: ['v3.0.1', 'Windows 10/11', '~45 MB RAM'],
    },
    shortDescription: {
      tr: 'Windows için sıfırdan tasarlanmış ultra hafif sistem kabuğu. Dinamik Notch, macOS tarzı Dock, özel Başlat menüsü, cam bildirim merkezi, kilit ekranı özelleştirme ve 3D duvar kağıtları.',
      en: 'An ultra-lightweight system shell crafted from scratch for Windows. Includes a Dynamic Notch, macOS-style Dock, custom Start menu, glass notification center, lock screen styling, and 3D wallpapers.',
    },
    highlightMetric: {
      tr: 'Yalnızca ~45 MB RAM tüketimi · Ek SDK gerektirmez (.NET Framework 4)',
      en: 'Only ~45 MB RAM usage · Zero extra SDK required (.NET Framework 4)',
    },
    image: '/src/assets/images/project_burxk_customizing_1798364394838.jpg',
    imageAlt: {
      tr: 'Burxk Customizing koyu cam dock, dinamik notch ve aurora 3D duvar kağıdı önizlemesi',
      en: 'Burxk Customizing dark glass dock, dynamic notch, and 3D aurora wallpaper showcase',
    },
    fallbackGradient: 'from-violet-950/80 via-slate-950 to-blue-950/70',
    primaryUrl: SOCIAL_LINKS.githubRepo,
    primaryCta: {
      tr: 'GitHub & Setup.exe',
      en: 'GitHub & Setup.exe',
    },
    secondaryCta: {
      tr: 'Detayları İncele',
      en: 'View Details',
    },
    accentColor: '#7c3aed',
    specs: [
      {
        label: { tr: 'Platform', en: 'Platform' },
        value: { tr: 'Windows 10/11', en: 'Windows 10/11' },
      },
      {
        label: { tr: 'Sürüm', en: 'Version' },
        value: { tr: 'v3.0.1', en: 'v3.0.1' },
      },
      {
        label: { tr: 'Bellek', en: 'Memory' },
        value: { tr: '~45 MB RAM', en: '~45 MB RAM' },
      },
      {
        label: { tr: 'Altyapı', en: 'Runtime' },
        value: { tr: '.NET Framework 4', en: '.NET Framework 4' },
      },
    ],
    versionStatus: {
      tr: 'v3.0.1 aktif — kurulum penceresi tıklama düzeltmesi yayınlandı.',
      en: 'v3.0.1 active — installer window click fix has been shipped.',
    },
    themePacks: [
      {
        id: 'aurora',
        name: { tr: 'Aurora', en: 'Aurora' },
        accent: '#8b5cf6',
        gradient: 'linear-gradient(135deg, #4c1d95 0%, #2563eb 55%, #06b6d4 100%)',
      },
      {
        id: 'pearl',
        name: { tr: 'İnci', en: 'Pearl' },
        accent: '#e2e8f0',
        gradient: 'linear-gradient(135deg, #f1f5f9 0%, #cbd5e1 55%, #94a3b8 100%)',
      },
      {
        id: 'obsidian',
        name: { tr: 'Obsidyen', en: 'Obsidian' },
        accent: '#64748b',
        gradient: 'linear-gradient(135deg, #020617 0%, #1e293b 60%, #334155 100%)',
      },
      {
        id: 'silk',
        name: { tr: 'İpek', en: 'Silk' },
        accent: '#f472b6',
        gradient: 'linear-gradient(135deg, #581c87 0%, #be185d 55%, #f9a8d4 100%)',
      },
      {
        id: 'desert',
        name: { tr: 'Çöl Akşamı', en: 'Desert Dusk' },
        accent: '#f59e0b',
        gradient: 'linear-gradient(135deg, #451a03 0%, #b45309 55%, #f59e0b 100%)',
      },
      {
        id: 'deep-water',
        name: { tr: 'Derin Su', en: 'Deep Water' },
        accent: '#38bdf8',
        gradient: 'linear-gradient(135deg, #082f49 0%, #0369a1 55%, #38bdf8 100%)',
      },
    ],
    features: {
      tr: [
        'Dinamik Notch ve akıcı dosya rafı',
        'Kopan damla efekti (liquid detach)',
        'Cam bildirim merkezi ve özel Başlat menüsü',
        'Kilit ekranı özelleştirme ve 3D duvar kağıtları',
      ],
      en: [
        'Dynamic Notch with integrated file shelf',
        'Detached droplet animation effect',
        'Glass notification center and custom Start menu',
        'Lock screen customization and 3D wallpapers',
      ],
    },
    recoveryFile: {
      filename: 'GOREV-CUBUGUNU-GERI-GETIR.bat',
      description: {
        tr: 'İhtiyaç halinde orijinal Windows görev çubuğunu tek tıkla geri getiren yerleşik kurtarma betiği pakete dahildir.',
        en: 'Includes a built-in one-click safety script that restores the default Windows taskbar whenever needed.',
      },
    },
    notes: {
      tr: [
        'Ek SDK veya ağır çalışma zamanı kurulumu gerektirmez (.NET Framework 4 ile çalışır).',
        'v3.0.1 ile kurulum penceresi tıklama davranışı düzeltildi; cam bildirimler ve 3D duvar kağıtları aktif.',
      ],
      en: [
        'No extra SDK or heavy runtime required (runs natively on .NET Framework 4).',
        'v3.0.1 resolves installer window click responsiveness; glass notifications and 3D wallpapers are active.',
      ],
    },
  },
  {
    id: 'burakai-pro-ultra',
    category: 'ai',
    categoryLabel: {
      tr: 'Yapay Zekâ',
      en: 'AI',
    },
    title: 'BurakAI Pro Ultra',
    version: 'Live',
    tags: {
      tr: ['Web App', 'AI Assistant', 'Online'],
      en: ['Web App', 'AI Assistant', 'Online'],
    },
    shortDescription: {
      tr: 'Hızlı erişim, akıcı arayüz ve günlük üretkenlik odaklı geliştirilen özel yapay zekâ asistan platformu.',
      en: 'A dedicated AI assistant platform designed for instant access, a fluid interface, and everyday productivity.',
    },
    image: '/src/assets/images/project_burakai_white_1798829917808.jpg',
    imageAlt: {
      tr: 'BurakAI Pro Ultra beyaz stüdyo temalı kristal cam optik mercekler ve mavi-mor ışık kırılması görseli',
      en: 'BurakAI Pro Ultra minimalist white-themed crystal optical glass lenses refracting cobalt blue and lavender light',
    },
    fallbackGradient: 'from-white via-slate-100 to-blue-100',
    primaryUrl: SOCIAL_LINKS.burakai,
    primaryCta: {
      tr: "BurakAI'yi Başlat",
      en: 'Launch BurakAI',
    },
    secondaryCta: {
      tr: 'Detayları İncele',
      en: 'View Details',
    },
    accentColor: '#3b82f6',
    specs: [
      {
        label: { tr: 'Platform', en: 'Platform' },
        value: { tr: 'Web Tarayıcı', en: 'Web Browser' },
      },
      {
        label: { tr: 'Durum', en: 'Status' },
        value: { tr: 'Çevrimiçi (Live)', en: 'Online (Live)' },
      },
      {
        label: { tr: 'Tür', en: 'Category' },
        value: { tr: 'Yapay Zekâ Asistanı', en: 'AI Assistant' },
      },
      {
        label: { tr: 'Kurulum', en: 'Setup' },
        value: { tr: 'Gerektirmez', en: 'Zero install' },
      },
    ],
    versionStatus: {
      tr: 'Web uygulaması aktif olarak yayında.',
      en: 'Web application is live and accessible online.',
    },
    features: {
      tr: [
        'Kurulum gerektirmeden tarayıcı tabanlı anında erişim',
        'Sadeleştirilmiş ve dikkat dağıtmayan konuşma deneyimi',
        'Günlük üretkenlik için sürekli güncellenen model altyapısı',
      ],
      en: [
        'Instant browser-based access with zero installation',
        'Streamlined, distraction-free conversation workflow',
        'Continuously updated model backbone for daily productivity',
      ],
    },
    notes: {
      tr: [
        'Hem masaüstü hem mobil tarayıcılardan burakai.pages.dev üzerinden doğrudan açılır.',
        'Hız ve arayüz akıcılığı odaklı olarak düzenli iyileştirmeler alır.',
      ],
      en: [
        'Accessible directly from desktop and mobile browsers at burakai.pages.dev.',
        'Receives ongoing refinements focused on response speed and interface fluidity.',
      ],
    },
  },
];

export const CHANGELOG_ENTRIES: ChangelogEntry[] = [
  {
    id: 'log-customizing-301',
    version: 'v3.0.1',
    project: 'Burxk Customizing',
    projectUrl: SOCIAL_LINKS.githubRepo,
    statusColor: 'violet',
    tag: { tr: 'Masaüstü', en: 'Desktop' },
    description: {
      tr: 'Kurulum penceresi tıklama düzeltmesi yayınlandı; cam bildirimler ve 3D duvar kağıtları aktif.',
      en: 'Setup window click fix released; glass notifications and 3D wallpapers are now active.',
    },
  },
  {
    id: 'log-last-lesson-10',
    version: 'v1.0',
    project: 'The Last Lesson',
    projectUrl: SOCIAL_LINKS.itch,
    statusColor: 'blue',
    tag: { tr: 'Oyun', en: 'Game' },
    description: {
      tr: 'İlk oynanabilir Windows sürümü itch.io üzerinde yayınlandı; v1.1 güncellemesi hazırlanıyor.',
      en: 'First playable Windows build released on itch.io; the v1.1 update is currently in progress.',
    },
  },
  {
    id: 'log-burakai-live',
    version: 'Live',
    project: 'BurakAI Pro Ultra',
    projectUrl: SOCIAL_LINKS.burakai,
    statusColor: 'emerald',
    tag: { tr: 'Yapay Zekâ', en: 'AI' },
    description: {
      tr: 'Web uygulaması yayınlandı.',
      en: 'Web application launched.',
    },
  },
];

export const DEFAULT_ROADMAP: RoadmapItem[] = [
  {
    id: 'rm-last-lesson-11',
    title: {
      tr: 'The Last Lesson v1.1',
      en: 'The Last Lesson v1.1',
    },
    description: {
      tr: 'El feneri ışık dağılımı, gölge dengesi ve karanlık koridor atmosfer iyileştirmeleri.',
      en: 'Refined flashlight falloff, shadow balance, and dark hallway atmospheric polish.',
    },
    category: 'game',
    status: 'in-progress',
    votes: 14,
  },
  {
    id: 'rm-customizing-widgets',
    title: {
      tr: 'Burxk Customizing Widget Sistemi',
      en: 'Burxk Customizing Widget System',
    },
    description: {
      tr: 'Dinamik Notch ve masaüstü için hafif sistem monitörü, müzik ve hızlı araç eklentileri.',
      en: 'Lightweight system monitor, media, and quick-utility plugins for the Dynamic Notch and desktop.',
    },
    category: 'desktop',
    status: 'planned',
    votes: 19,
  },
  {
    id: 'rm-burakai-voice',
    title: {
      tr: 'BurakAI Pro Ultra Sesli Mod',
      en: 'BurakAI Pro Ultra Voice Mode',
    },
    description: {
      tr: 'Tarayıcı içinde düşük gecikmeli sesli etkileşim ve hızlı komut kısayolları.',
      en: 'Low-latency in-browser voice interaction and quick command shortcuts.',
    },
    category: 'ai',
    status: 'soon',
    votes: 11,
  },
  {
    id: 'rm-burxk-hub-installer',
    title: {
      tr: 'BURXK Hub Masaüstü Yükleyici',
      en: 'BURXK Hub Desktop Launcher',
    },
    description: {
      tr: 'Tüm oyun ve Windows araçlarını tek pencereden takip edip güncelleyen hafif başlatıcı.',
      en: 'A lightweight launcher to track and update all BURXK games and Windows utilities in one place.',
    },
    category: 'desktop',
    status: 'planned',
    votes: 9,
  },
];

export const COPY = {
  tr: {
    nav: {
      systemActive: 'Sistem Aktif',
      systemScanToast: 'Kozmik radar taraması tamamlandı.',
      projects: 'Projeler',
      marketplace: 'Pazaryeri',
      arena: 'BURXK Arena',
      lab: '3D Laboratuvar',
      roadmap: 'Yol Haritası',
      changelog: 'Geliştirme Günlüğü',
      about: 'Hakkında',
      instagram: 'Instagram',
      menuOpen: 'Menüyü aç',
      menuClose: 'Menüyü kapat',
    },
    hero: {
      badge: 'BURXK ECOSYSTEM • OYUN, YAZILIM & YAPAY ZEKÂ',
      title: 'Bulamadığım Araçları ve Oyunları Sıfırdan İnşa Ediyorum.',
      subtitle:
        'Bağımsız oyun geliştirme, ultra hafif Windows sistem özelleştirmeleri ve yapay zekâ çözümleri tek bir merkezde.',
      exploreCta: 'Projeleri Keşfet',
      handleCta: '@burxkstudio',
      prismCaption: 'Üç odak alanı, tek merkez: Oyun · Masaüstü · Yapay Zekâ',
    },
    projects: {
      kicker: 'Seçili Çalışmalar',
      title: 'Projeler Vitrini',
      subtitle: 'Aktif geliştirilen ve yayında olan bağımsız BURXK ürünleri.',
      filters: {
        all: 'Tümü',
        game: 'Oyunlar',
        desktop: 'Masaüstü Yazılımı',
        ai: 'Yapay Zekâ',
        favorites: 'Favoriler',
      },
      searchPlaceholder: 'Proje, etiket veya teknoloji ara...',
      sortLabel: 'Sırala',
      sortOptions: {
        featured: 'Öne Çıkan',
        name: 'A → Z',
        latest: 'En Yeni',
        favorites: 'Favoriler',
      },
      resultCount: '{count} proje',
      favoriteAdd: 'Favorilere ekle',
      favoriteRemove: 'Favorilerden çıkar',
      compareAdd: 'Karşılaştır',
      compareRemove: 'Karşılaştırmadan çıkar',
      compareLimit: 'En fazla 3 proje karşılaştırılabilir.',
      shareProject: 'Paylaş / QR',
      empty: 'Bu filtreyle eşleşen proje bulunmuyor.',
      clearSearch: 'Filtreyi Temizle',
    },
    compare: {
      trayLabel: 'Karşılaştırma',
      openButton: 'Karşılaştır',
      clearButton: 'Temizle',
      title: 'Proje Karşılaştırma',
      subtitle: 'Seçili BURXK projelerinin teknik ve sürüm karşılaştırması.',
      needTwo: 'Karşılaştırmak için en az 2 proje seçin.',
      category: 'Kategori',
      version: 'Sürüm',
      status: 'Durum',
      specs: 'Teknik Özellikler',
      highlights: 'Öne Çıkanlar',
      openProject: 'Projeye Git',
      close: 'Kapat',
    },
    share: {
      title: 'Paylaş & QR Kod',
      subtitle: 'Bu bağlantıyı telefon kamerasıyla tarat veya tek tıkla kopyala.',
      qrHint: 'Doğrudan erişim QR kodu',
      copyDirectLink: 'Doğrudan Linki Kopyala',
      copyHandle: '@burxkstudio Kopyala',
      copiedLink: 'Doğrudan bağlantı panoya kopyalandı!',
      copiedHandle: '@burxkstudio panoya kopyalandı!',
      close: 'Kapat',
    },
    roadmap: {
      kicker: 'Gelecek Planları',
      title: 'Yol Haritası',
      subtitle: 'Sırada ne var? Özelliklere oy ver, önceliği birlikte belirleyelim.',
      voteLabel: 'Oy Ver',
      votedLabel: 'Oylandı',
      status: {
        planned: 'Planlandı',
        'in-progress': 'Geliştiriliyor',
        soon: 'Yakında',
        shipped: 'Yayınlandı',
      },
      voteError: 'Oy kaydedilemedi. Lütfen tekrar deneyin.',
    },
    modal: {
      close: 'Kapat',
      specs: 'Teknik Özellikler',
      status: 'Sürüm Durumu',
      controls: 'Oyun Kontrolleri',
      themePacks: '6 Tema Paketi',
      themePreviewHint: 'Önizlemek için bir temaya tıklayın',
      highlights: 'Öne Çıkan Özellikler',
      recoveryTitle: 'Görev Çubuğu Kurtarma Güvencesi',
      notes: 'Bilinen Notlar',
      shareButton: 'QR / Paylaş',
    },
    changelog: {
      kicker: 'Sürüm Zaman Çizelgesi',
      title: 'Geliştirme Günlüğü',
      subtitle: 'BURXK ekosistemindeki son güncellemeler ve yayın kayıtları.',
      openLink: 'İncele',
    },
    about: {
      kicker: 'Bağımsız Stüdyo',
      title: 'Fikirden Ürüne, Gereksiz Yükten Uzak.',
      description:
        'BURXK, gündelik ihtiyaçtan doğan araçları ve atmosfer odaklı oyunları doğrudan sıfırdan tasarlayan bağımsız bir geliştirici markasıdır. Hafif bellek ayak izi, temiz arayüz ve doğrudan kullanılabilirlik her projenin temelidir.',
      shareTitle: 'Tek Tıkla Paylaş',
      copyHandle: '@burxkstudio Kopyala',
      copySite: 'Site Bağlantısını Kopyala',
      shareQr: 'QR Kod Göster',
      copiedHandle: '@burxkstudio panoya kopyalandı!',
      copiedSite: 'Site bağlantısı panoya kopyalandı!',
    },
    cosmic: {
      button: 'Kozmik Kontrol',
      title: 'Atmosfer Kontrolü',
      themeLabel: 'Tema Modu',
      themes: {
        'deep-space': 'Derin Uzay',
        quartz: 'Buzul Kuvars',
        'arctic-snow': 'Arktik Kar',
        'ink-paper': 'Mürekkep & Kâğıt',
        'night-steel': 'Gece Çeliği',
        'mist-forest': 'Sisli Orman',
        supernova: 'Süpernova',
        aurora: 'Aurora',
        'underwater-caustics': 'Derin Deniz',
        'sakura-breeze': 'Sakura Esintisi',
        'golden-desert': 'Altın Çöl',
        'blueprint-arch': 'Mimar Blueprint',
        'cyber-neon': 'Siber Neon',
        'quantum-matrix': 'Kuantum Matris',
        'synthwave-horizon': 'Synthwave Ufku',
        'retro-crt': 'Retro CRT',
        'storm-chamber': 'Fırtına Odası',
        bioluminescence: 'Biyolüminesans',
        'lava-rift': 'Lav Yarığı',
        'solar-eclipse': 'Solar Tutulma',
        'obsidian-gold': 'Obsidyen Altın',
        'cosmic-cathedral': 'Kozmik Katedral',
        'shattered-reality': 'Kırık Gerçeklik',
        'astral-silk': 'Astral İpek',
        'desert-mirage': 'Altın Serap',
        'jade-palace': 'Yeşim Saray',
        'amethyst-cathedral': 'Ametist Kubbe',
        'storm-tempest': 'Kozmik Fırtına',
        'velvet-night': 'Kadife Gece',
        'coral-reef': 'Mercan Resifi',
        'allah-nur': 'Nur-u İlahi',
        'burxk-obsidian': 'BURXK Hükümdarı',
      },
      deepSpace: 'Derin Uzay',
      supernova: 'Süpernova',
      starDensity: 'Yıldız Yoğunluğu',
      nebulaIntensity: 'Nebula Yoğunluğu',
      glowIntensity: 'Işık Parlaklığı',
      motionLabel: 'Yıldız Hareketi',
      motionOn: 'Açık',
      motionOff: 'Duraklatıldı',
      audioTitle: 'Bilim Kurgu Ses Motoru',
      ambientLabel: 'Uzay Ambiyansı',
      sfxLabel: 'Arayüz Sesleri',
      volumeLabel: 'Ses Seviyesi',
      hudLabel: 'FPS & Telemetri HUD',
      zenLabel: 'Zen Uzay Modu',
      zenHint: 'Arayüzü gizle ve sadece uzayı izle',
      reset: 'Sıfırla',
      close: 'Kapat',
    },
    zen: {
      badge: 'Zen Uzay Modu aktif',
      exit: 'Arayüze Dön',
    },
    hud: {
      stars: 'Yıldız',
      theme: 'Tema',
      audio: 'Ses',
      on: 'Açık',
      off: 'Kapalı',
      close: 'HUD Kapat',
    },
    palette: {
      trigger: 'Komutlar',
      placeholder: 'Proje veya komut ara... (Ctrl+K)',
      empty: 'Eşleşen sonuç bulunamadı.',
      tabs: {
        commands: 'Komutlar',
        achievements: 'Başarımlar',
      },
      groups: {
        projects: 'Projeler',
        actions: 'Hızlı Eylemler',
        themes: 'Varsayılan Tema',
      },
      hint: '↑↓ Gezin · Enter Çalıştır · ESC Kapat',
    },
    terminal: {
      title: 'BURXK Komut Terminali',
      placeholder: 'Komut yaz (help)...',
      hint: 'İpucu: help, projects, market, warp, scan, game, achievements',
      close: 'Kapat',
      welcome: 'BURXK CLI v2.1 hazır. Kullanılabilir komutlar için "help" yazın.',
    },
    game: {
      title: 'Asteroid Avcısı',
      subtitle: 'BURXK Mini Arcade',
      start: 'Oyunu Başlat',
      restart: 'Tekrar Oyna',
      score: 'Skor',
      highScore: 'En Yüksek',
      lives: 'Can',
      wave: 'Dalga',
      shield: 'Kalkan',
      controlsHint: 'WASD / Oklar: Uç · Boşluk: Ateş Et',
      gameOver: 'Görev Sona Erdi',
      newRecord: 'Yeni Rekor!',
      close: 'Kapat',
    },
    achievements: {
      title: 'Kâşif Rozetleri',
      unlockedToast: 'Rozet Açıldı',
      progress: '{done} / {total} tamamlandı',
      locked: 'Kilitli',
      items: {
        warp: {
          title: 'Warp Gezgini',
          desc: 'Işık hızı geçişini (Warp) tetikle.',
        },
        radar: {
          title: 'Radar Operatörü',
          desc: 'Kozmik radar taramasını çalıştır.',
        },
        terminal: {
          title: 'Terminal Uzmanı',
          desc: 'BURXK Terminalinde bir komut çalıştır.',
        },
        pilot: {
          title: 'Asteroid Pilotu',
          desc: 'Asteroid Avcısı oyununda 100+ skor yap.',
        },
        theme: {
          title: 'Tema Kâşifi',
          desc: '4 farklı kozmik atmosferin tamamını keşfet.',
        },
        assistant: {
          title: 'Asistan Dostu',
          desc: 'Burxk Asistan ile ilk sohbetini başlat.',
        },
      },
    },
    boot: {
      label: 'BURXK ÇEKİRDEĞİ BAŞLATILIYOR',
      skip: 'Atla',
    },
    lab: {
      kicker: 'Etkileşimli 3D Sahne',
      title: 'Kozmik 3D Görsel Laboratuvar',
      subtitle: 'Sürükleyerek döndür, imlecinle yerçekimini bük ve gerçek zamanlı 3D dalgaları keşfet.',
      dragHint: 'Döndürmek için sürükle',
      hoverHint: 'İmleçle dalga oluştur',
      clickHint: 'Yörüngeye tıkla',
      items: [
        {
          id: 'tesseract',
          title: '4D Hiperküp Çekirdeği',
          subtitle: 'Gerçek zamanlı 4D→3D matris projeksiyonu ve derinlik katmanlı neon kenarlar.',
        },
        {
          id: 'orbital',
          title: 'Kozmik Yerçekimi Yörüngesi',
          subtitle: 'Oyun, Masaüstü ve Yapay Zekâ uydularıyla canlı 3D halka sistemi ve ışıldayan çekirdek diski.',
        },
        {
          id: 'wave',
          title: 'Holografik 3D Dalga Arazisi',
          subtitle: 'Harmonik sinüs dalgaları ve imlece tepki veren enerji dalgası matrisi.',
        },
      ],
    },
    assistant: {
      openButton: 'Burxk Asistan',
      onlineLabel: 'Yerleşik Yapay Zekâ',
      placeholder: 'BURXK projeleri hakkında bir şey sor...',
      send: 'Gönder',
      clear: 'Sohbeti temizle',
      close: 'Kapat',
      openBurakAI: "BurakAI Web'i Aç",
      thinking: 'Düşünüyor...',
      suggestions: [
        'The Last Lesson kontrolleri neler?',
        'Burxk Customizing kaç MB RAM kullanıyor?',
        'Hangi 6 tema paketi var?',
        'Hangi projeyi önce denemeliyim?',
      ],
      errorGeneric: 'Asistan şu anda yanıt veremedi. Lütfen tekrar deneyin.',
    },
    footer: {
      tagline: 'BURXK — Fikirden Ürüne Bağımsız Geliştirme Stüdyosu',
      copyLink: 'Bağlantıyı Kopyala',
      terminal: 'Terminal',
      game: 'Asteroid Oyunu',
      commandPalette: 'Komut Paleti',
      admin: 'Yönetim',
    },
  },
  en: {
    nav: {
      systemActive: 'System Active',
      systemScanToast: 'Cosmic radar scan completed.',
      projects: 'Projects',
      marketplace: 'Marketplace',
      arena: 'BURXK Arena',
      lab: '3D Visual Lab',
      roadmap: 'Roadmap',
      changelog: 'Changelog',
      about: 'About',
      instagram: 'Instagram',
      menuOpen: 'Open menu',
      menuClose: 'Close menu',
    },
    hero: {
      badge: 'BURXK ECOSYSTEM • GAMES, SOFTWARE & AI',
      title: 'Building the Tools and Games I Could Never Find.',
      subtitle:
        'Independent game development, ultra-lightweight Windows desktop customization, and AI solutions in one focused hub.',
      exploreCta: 'Explore Projects',
      handleCta: '@burxkstudio',
      prismCaption: 'Three disciplines, one hub: Games · Desktop · AI',
    },
    projects: {
      kicker: 'Featured Releases',
      title: 'Project Showcase',
      subtitle: 'Actively maintained and live independent products built under BURXK.',
      filters: {
        all: 'All',
        game: 'Games',
        desktop: 'Desktop Software',
        ai: 'AI',
        favorites: 'Favorites',
      },
      searchPlaceholder: 'Search projects, tags, or stack...',
      sortLabel: 'Sort',
      sortOptions: {
        featured: 'Featured',
        name: 'A → Z',
        latest: 'Latest',
        favorites: 'Favorites',
      },
      resultCount: '{count} projects',
      favoriteAdd: 'Add to favorites',
      favoriteRemove: 'Remove from favorites',
      compareAdd: 'Compare',
      compareRemove: 'Remove from compare',
      compareLimit: 'You can compare up to 3 projects at once.',
      shareProject: 'Share / QR',
      empty: 'No projects match your current filter.',
      clearSearch: 'Clear Filters',
    },
    compare: {
      trayLabel: 'Comparison',
      openButton: 'Compare',
      clearButton: 'Clear',
      title: 'Project Comparison',
      subtitle: 'Side-by-side technical and release overview of selected BURXK projects.',
      needTwo: 'Select at least 2 projects to compare.',
      category: 'Category',
      version: 'Version',
      status: 'Status',
      specs: 'Technical Specs',
      highlights: 'Highlights',
      openProject: 'Open Project',
      close: 'Close',
    },
    share: {
      title: 'Share & QR Code',
      subtitle: 'Scan with your phone camera or copy the direct link in one click.',
      qrHint: 'Direct access QR code',
      copyDirectLink: 'Copy Direct Link',
      copyHandle: 'Copy @burxkstudio',
      copiedLink: 'Direct link copied to clipboard!',
      copiedHandle: '@burxkstudio copied to clipboard!',
      close: 'Close',
    },
    roadmap: {
      kicker: 'What Is Next',
      title: 'Studio Roadmap',
      subtitle: 'Upvote upcoming features and help shape BURXK release priorities.',
      voteLabel: 'Upvote',
      votedLabel: 'Upvoted',
      status: {
        planned: 'Planned',
        'in-progress': 'In Progress',
        soon: 'Coming Soon',
        shipped: 'Shipped',
      },
      voteError: 'Could not save vote. Please try again.',
    },
    modal: {
      close: 'Close',
      specs: 'Technical Specs',
      status: 'Release Status',
      controls: 'Controls',
      themePacks: '6 Theme Packs',
      themePreviewHint: 'Select a theme to preview its accent',
      highlights: 'Key Highlights',
      recoveryTitle: 'Taskbar Recovery Safety',
      notes: 'Release Notes',
      shareButton: 'QR / Share',
    },
    changelog: {
      kicker: 'Release Timeline',
      title: 'Development Log',
      subtitle: 'Latest releases, patches, and milestones across the BURXK ecosystem.',
      openLink: 'Open',
    },
    about: {
      kicker: 'Independent Studio',
      title: 'From Idea to Product, Without the Bloat.',
      description:
        'BURXK is an independent developer brand crafting practical desktop tools and atmospheric games from the ground up. Low memory footprint, clean glass interfaces, and immediate utility guide every release.',
      shareTitle: 'Quick Share',
      copyHandle: 'Copy @burxkstudio',
      copySite: 'Copy Site Link',
      shareQr: 'Show QR Code',
      copiedHandle: '@burxkstudio copied to clipboard!',
      copiedSite: 'Site link copied to clipboard!',
    },
    cosmic: {
      button: 'Cosmic Control',
      title: 'Atmosphere Control',
      themeLabel: 'Theme Mode',
      themes: {
        'deep-space': 'Deep Space',
        quartz: 'Ice Quartz',
        'arctic-snow': 'Arctic Snow',
        'ink-paper': 'Ink & Paper',
        'night-steel': 'Night Steel',
        'mist-forest': 'Mist Forest',
        supernova: 'Supernova',
        aurora: 'Aurora',
        'underwater-caustics': 'Deep Sea',
        'sakura-breeze': 'Sakura Breeze',
        'golden-desert': 'Golden Desert',
        'blueprint-arch': 'Blueprint',
        'cyber-neon': 'Cyber Neon',
        'quantum-matrix': 'Quantum Matrix',
        'synthwave-horizon': 'Synthwave Horizon',
        'retro-crt': 'Retro CRT',
        'storm-chamber': 'Storm Chamber',
        bioluminescence: 'Bioluminescence',
        'lava-rift': 'Lava Rift',
        'solar-eclipse': 'Solar Eclipse',
        'obsidian-gold': 'Obsidian Gold',
        'cosmic-cathedral': 'Cosmic Cathedral',
        'shattered-reality': 'Shattered Reality',
        'astral-silk': 'Astral Silk',
        'desert-mirage': 'Golden Mirage',
        'jade-palace': 'Jade Palace',
        'amethyst-cathedral': 'Amethyst Dome',
        'storm-tempest': 'Cosmic Tempest',
        'velvet-night': 'Velvet Night',
        'coral-reef': 'Coral Reef',
        'allah-nur': 'Divine Light (Nur)',
        'burxk-obsidian': 'BURXK Sovereign',
      },
      deepSpace: 'Deep Space',
      supernova: 'Supernova',
      starDensity: 'Star Density',
      nebulaIntensity: 'Nebula Intensity',
      glowIntensity: 'Glow Brightness',
      motionLabel: 'Star Motion',
      motionOn: 'Active',
      motionOff: 'Paused',
      audioTitle: 'Sci-Fi Audio Engine',
      ambientLabel: 'Space Ambience',
      sfxLabel: 'UI Sound Effects',
      volumeLabel: 'Master Volume',
      hudLabel: 'FPS & Telemetry HUD',
      zenLabel: 'Zen Space Mode',
      zenHint: 'Hide interface and enjoy pure space',
      reset: 'Reset',
      close: 'Close',
    },
    zen: {
      badge: 'Zen Space Mode active',
      exit: 'Restore UI',
    },
    hud: {
      stars: 'Stars',
      theme: 'Theme',
      audio: 'Audio',
      on: 'On',
      off: 'Off',
      close: 'Hide HUD',
    },
    palette: {
      trigger: 'Commands',
      placeholder: 'Search projects or commands... (Ctrl+K)',
      empty: 'No matching results found.',
      tabs: {
        commands: 'Commands',
        achievements: 'Badges',
      },
      groups: {
        projects: 'Projects',
        actions: 'Quick Actions',
        themes: 'Default Theme',
      },
      hint: '↑↓ Navigate · Enter Run · ESC Close',
    },
    terminal: {
      title: 'BURXK Command Terminal',
      placeholder: 'Type a command (help)...',
      hint: 'Try: help, projects, market, warp, scan, game, achievements',
      close: 'Close',
      welcome: 'BURXK CLI v2.1 online. Type "help" for available commands.',
    },
    game: {
      title: 'Asteroid Hunter',
      subtitle: 'BURXK Mini Arcade',
      start: 'Start Game',
      restart: 'Play Again',
      score: 'Score',
      highScore: 'Best',
      lives: 'Lives',
      wave: 'Wave',
      shield: 'Shield',
      controlsHint: 'WASD / Arrows: Fly · Space: Fire',
      gameOver: 'Mission Over',
      newRecord: 'New Record!',
      close: 'Close',
    },
    achievements: {
      title: 'Explorer Badges',
      unlockedToast: 'Badge Unlocked',
      progress: '{done} / {total} unlocked',
      locked: 'Locked',
      items: {
        warp: {
          title: 'Warp Traveler',
          desc: 'Trigger a lightspeed warp jump.',
        },
        radar: {
          title: 'Radar Operator',
          desc: 'Run a cosmic radar scan.',
        },
        terminal: {
          title: 'Terminal Hacker',
          desc: 'Execute a command inside the BURXK Terminal.',
        },
        pilot: {
          title: 'Asteroid Pilot',
          desc: 'Score 100+ points in Asteroid Hunter.',
        },
        theme: {
          title: 'Theme Explorer',
          desc: 'Experience all 4 cosmic atmosphere themes.',
        },
        assistant: {
          title: 'AI Companion',
          desc: 'Start a conversation with Burxk Assistant.',
        },
      },
    },
    boot: {
      label: 'INITIALIZING BURXK CORE',
      skip: 'Skip',
    },
    lab: {
      kicker: 'Interactive 3D Stage',
      title: 'Cosmic 3D Visual Lab',
      subtitle: 'Drag to spin, bend gravity with your cursor, and trigger real-time 3D wave impulses.',
      dragHint: 'Drag to rotate',
      hoverHint: 'Hover to ripple',
      clickHint: 'Click an orbit node',
      items: [
        {
          id: 'tesseract',
          title: '4D Hypercube Core',
          subtitle: 'Live 4D→3D matrix projection with depth-sorted luminous edges.',
        },
        {
          id: 'orbital',
          title: 'Cosmic Gravity Ring',
          subtitle: 'Interactive 3D orbital system with a luminous accretion disk core.',
        },
        {
          id: 'wave',
          title: 'Holographic Wave Matrix',
          subtitle: 'Harmonic sine-wave terrain responding to cursor energy impulses.',
        },
      ],
    },
    assistant: {
      openButton: 'Burxk Assistant',
      onlineLabel: 'Built-in AI Helper',
      placeholder: 'Ask anything about BURXK projects...',
      send: 'Send',
      clear: 'Clear chat',
      close: 'Close',
      openBurakAI: 'Open BurakAI Web',
      thinking: 'Thinking...',
      suggestions: [
        'What are The Last Lesson controls?',
        'How much RAM does Burxk Customizing use?',
        'List the 6 theme packs',
        'Which project should I try first?',
      ],
      errorGeneric: 'The assistant could not respond right now. Please try again.',
    },
    footer: {
      tagline: 'BURXK — Independent Development Studio from Idea to Product',
      copyLink: 'Copy Link',
      terminal: 'Terminal',
      game: 'Asteroid Game',
      commandPalette: 'Command Palette',
      admin: 'Admin',
    },
  },
} as const;
