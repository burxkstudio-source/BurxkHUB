export type Language = 'tr' | 'en';

export type ProjectCategory = 'all' | 'game' | 'desktop' | 'ai';

export type CosmicThemeMode = 'deep-space' | 'supernova';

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
    label: { tr: 'BurakAI Optik', en: 'BurakAI Optics' },
    url: '/src/assets/images/project_burakai_ultra_1798364395977.jpg',
  },
] as const;

export const SOCIAL_LINKS = {
  instagram: 'https://www.instagram.com/burxkstudio/',
  instagramHandle: '@burxkstudio',
  github: 'https://github.com/burxkstudio-source',
  githubRepo: 'https://github.com/burxkstudio-source/Burxk-Customize',
  itch: 'https://burxk-studio.itch.io/thelastlesson',
  burakai: 'https://burakai.vercel.app',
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
    image: '/src/assets/images/project_burakai_ultra_1798364395977.jpg',
    imageAlt: {
      tr: 'BurakAI Pro Ultra koyu cam optik mercekler ve mavi-mor ışık kırılması görseli',
      en: 'BurakAI Pro Ultra layered dark optical glass lenses emitting cobalt blue and violet light',
    },
    fallbackGradient: 'from-blue-950/80 via-slate-950 to-violet-950/70',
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
        'Hem masaüstü hem mobil tarayıcılardan burakai.vercel.app üzerinden doğrudan açılır.',
        'Hız ve arayüz akıcılığı odaklı olarak düzenli iyileştirmeler alır.',
      ],
      en: [
        'Accessible directly from desktop and mobile browsers at burakai.vercel.app.',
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

export const COPY = {
  tr: {
    nav: {
      systemActive: 'Sistem Aktif',
      systemScanToast: 'Kozmik radar taraması tamamlandı.',
      projects: 'Projeler',
      lab: '3D Laboratuvar',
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
      },
      empty: 'Bu kategoride henüz proje bulunmuyor.',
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
      copiedHandle: '@burxkstudio panoya kopyalandı!',
      copiedSite: 'Site bağlantısı panoya kopyalandı!',
    },
    cosmic: {
      button: 'Kozmik Kontrol',
      title: 'Atmosfer Kontrolü',
      themeLabel: 'Tema Modu',
      deepSpace: 'Derin Uzay',
      supernova: 'Süpernova',
      starDensity: 'Yıldız Yoğunluğu',
      nebulaIntensity: 'Nebula Yoğunluğu',
      glowIntensity: 'Işık Parlaklığı',
      motionLabel: 'Yıldız Hareketi',
      motionOn: 'Açık',
      motionOff: 'Duraklatıldı',
      reset: 'Sıfırla',
      close: 'Kapat',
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
          subtitle: 'Oyun, Masaüstü ve Yapay Zekâ uydularıyla canlı 3D halka sistemi.',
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
      admin: 'Yönetim',
    },
  },
  en: {
    nav: {
      systemActive: 'System Active',
      systemScanToast: 'Cosmic radar scan completed.',
      projects: 'Projects',
      lab: '3D Visual Lab',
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
      },
      empty: 'No projects found in this category yet.',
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
      copiedHandle: '@burxkstudio copied to clipboard!',
      copiedSite: 'Site link copied to clipboard!',
    },
    cosmic: {
      button: 'Cosmic Control',
      title: 'Atmosphere Control',
      themeLabel: 'Theme Mode',
      deepSpace: 'Deep Space',
      supernova: 'Supernova',
      starDensity: 'Star Density',
      nebulaIntensity: 'Nebula Intensity',
      glowIntensity: 'Glow Brightness',
      motionLabel: 'Star Motion',
      motionOn: 'Active',
      motionOff: 'Paused',
      reset: 'Reset',
      close: 'Close',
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
          subtitle: 'Interactive 3D orbital system powered by Game, Desktop, and AI satellites.',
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
      admin: 'Admin',
    },
  },
} as const;
