import type { CosmicThemeMode, Language } from './content';

export type Rarity = 'common' | 'rare' | 'epic' | 'mythic' | 'divine' | 'premium';
export type CosmeticCategory = 'theme' | 'cursor' | 'trail' | 'object3d';

export const RARITY_ORDER: Record<Rarity, number> = {
  common: 0,
  rare: 1,
  epic: 2,
  mythic: 3,
  divine: 4,
  premium: 5,
};

export type BgEngineId =
  | 'starfield'
  | 'snow'
  | 'paper-dots'
  | 'steel-brushed'
  | 'forest-mist'
  | 'aurora-curtains'
  | 'caustics'
  | 'petals'
  | 'dunes'
  | 'blueprint'
  | 'neon-rain'
  | 'matrix-rain'
  | 'synthwave-grid'
  | 'crt-scanlines'
  | 'lightning'
  | 'biolum'
  | 'embers'
  | 'eclipse'
  | 'obsidian'
  | 'stained-glass'
  | 'shatter'
  | 'silk'
  | 'islamic-arabesque'
  | 'sovereign-halo'
  | 'jade-waves'
  | 'coral-bloom';

export type SurfaceStyleId =
  | 'glass'
  | 'paper'
  | 'crt'
  | 'blueprint'
  | 'obsidian'
  | 'steel'
  | 'frost'
  | 'gold-filigree';

export type CursorSkinId =
  | 'system'
  | 'laser-crosshair'
  | 'plasma-ring'
  | 'starship'
  | 'quantum-prism'
  | 'black-hole-core'
  | 'atom-orbit'
  | 'blade-tip'
  | 'radar-sweep'
  | 'golden-compass'
  | 'cyber-square'
  | 'star-core'
  | 'clean-dot'
  | 'emerald-reticle'
  | 'solar-chevron'
  | 'burxk-crown';

export type TrailEffectId =
  | 'none'
  | 'stardust'
  | 'neon-ribbon'
  | 'cyber-pixel'
  | 'comet'
  | 'supernova-shock'
  | 'lightning-arc'
  | 'sakura-petals'
  | 'prism-shards'
  | 'energy-pulse'
  | 'frost-crystals'
  | 'gold-calligraphy'
  | 'ember-fire'
  | 'burxk-sovereign';

export type Object3DId =
  | 'tesseract'
  | 'octahedron-lantern'
  | 'icosahedron-core'
  | 'ring-satellite'
  | 'dna-helix'
  | 'plasma-torus'
  | 'prism-cluster'
  | 'singularity-bh'
  | 'astrolabe-time'
  | 'hyper-supernova'
  | 'burxk-monolith';

export interface CosmeticItem {
  id: string;
  category: CosmeticCategory;
  rarity: Rarity;
  name: Record<Language, string>;
  description: Record<Language, string>;
  basePrice: number;
  accent: string;
  secondaryAccent: string;
  /** Underlying mode value applied when equipped */
  value: CosmicThemeMode | CursorSkinId | TrailEffectId | Object3DId;
  /** If true, unlocked exclusively via 7/7 Data Shards */
  shardExclusive?: boolean;
  /** If true, only obtainable inside BURXK Premium 1500 BXC bundle (never sold standalone, no preview) */
  premiumExclusive?: boolean;
  /** If true, hourly market fluctuation does not alter basePrice */
  fixedPrice?: boolean;
  /** Default items owned by everyone */
  isDefault?: boolean;
  /** Theme transformation metadata */
  bgEngine?: BgEngineId;
  surfaceStyle?: SurfaceStyleId;
  isLight?: boolean;
  /** [bgDeep, bgMid, accentA, accentB] for lightweight CSS/SVG mini-previews */
  previewPalette?: [string, string, string, string];
  /** Mystery 3D Object cryptic hint shown BEFORE purchase (no visual preview!) */
  mysteryHint?: Record<Language, string>;
  /** Unlocked interaction label shown after purchase */
  interactionLabel?: Record<Language, string>;
}

export const RARITY_META: Record<
  Rarity,
  {
    label: Record<Language, string>;
    color: string;
    bgClass: string;
    borderClass: string;
    textClass: string;
    glow: string;
    dropWeightStandard: number;
    dropWeightElite: number;
    sellRatio: number;
  }
> = {
  common: {
    label: { tr: 'Sıradan', en: 'Common' },
    color: '#94a3b8',
    bgClass: 'bg-slate-500/12',
    borderClass: 'border-slate-400/30',
    textClass: 'text-slate-300',
    glow: '0 0 18px rgba(148, 163, 184, 0.28)',
    dropWeightStandard: 54,
    dropWeightElite: 16,
    sellRatio: 0.62,
  },
  rare: {
    label: { tr: 'Nadir', en: 'Rare' },
    color: '#38bdf8',
    bgClass: 'bg-sky-500/14',
    borderClass: 'border-sky-400/40',
    textClass: 'text-sky-300',
    glow: '0 0 22px rgba(56, 189, 248, 0.38)',
    dropWeightStandard: 30,
    dropWeightElite: 36,
    sellRatio: 0.68,
  },
  epic: {
    label: { tr: 'Destansı', en: 'Epic' },
    color: '#a855f7',
    bgClass: 'bg-purple-500/16',
    borderClass: 'border-purple-400/50',
    textClass: 'text-purple-300',
    glow: '0 0 26px rgba(168, 85, 247, 0.48)',
    dropWeightStandard: 13,
    dropWeightElite: 34,
    sellRatio: 0.72,
  },
  mythic: {
    label: { tr: 'Efsanevi', en: 'Mythic' },
    color: '#f97316',
    bgClass: 'bg-orange-500/18',
    borderClass: 'border-orange-400/65',
    textClass: 'text-orange-300',
    glow: '0 0 34px rgba(249, 115, 22, 0.65)',
    dropWeightStandard: 2,
    dropWeightElite: 10,
    sellRatio: 0.72,
  },
  divine: {
    label: { tr: 'Özel · Kutsal', en: 'Special · Divine' },
    color: '#d4af37',
    bgClass: 'bg-amber-100/20',
    borderClass: 'border-amber-300/75',
    textClass: 'text-amber-200',
    glow: '0 0 38px rgba(212, 175, 55, 0.7)',
    dropWeightStandard: 0,
    dropWeightElite: 0,
    sellRatio: 0.75,
  },
  premium: {
    label: { tr: 'BURXK Premium', en: 'BURXK Premium' },
    color: '#e879f9',
    bgClass: 'bg-fuchsia-500/18',
    borderClass: 'border-amber-300/70',
    textClass: 'text-amber-200',
    glow: '0 0 40px rgba(232, 121, 249, 0.65)',
    dropWeightStandard: 0,
    dropWeightElite: 0,
    sellRatio: 0,
  },
};

export const BURXK_PREMIUM_PRICE = 1500;
export const BURXK_PREMIUM_ITEM_IDS = [
  'theme-burxk-obsidian',
  'cursor-burxk-crown',
  'trail-burxk-sovereign',
  'obj-burxk-monolith',
] as const;

export const COSMETIC_ITEMS: CosmeticItem[] = [
  // =========================================================================
  // 1. DÖNÜŞTÜRÜCÜ TEMALAR (24 TEMA: 6 Sıradan · 6 Nadir · 7 Destansı · 5 Efsanevi)
  // =========================================================================

  // --- Common (6) ---
  {
    id: 'theme-deep-space',
    category: 'theme',
    rarity: 'common',
    name: { tr: 'Derin Uzay', en: 'Deep Space' },
    description: {
      tr: 'Mor nebula ve elektrik mavisi yıldız alanıyla varsayılan kozmik atmosfer.',
      en: 'Default cosmic atmosphere with violet nebula and electric blue starfield.',
    },
    basePrice: 0,
    accent: '#7c3aed',
    secondaryAccent: '#38bdf8',
    value: 'deep-space',
    isDefault: true,
    bgEngine: 'starfield',
    surfaceStyle: 'glass',
    previewPalette: ['#04040a', '#0c0a20', '#7c3aed', '#38bdf8'],
  },
  {
    id: 'theme-quartz',
    category: 'theme',
    rarity: 'common',
    name: { tr: 'Buzul Kuvars', en: 'Ice Quartz' },
    description: {
      tr: 'Soğuk buz camı paneller, kristal ışıklar ve gümüş-mavi parlama.',
      en: 'Chilled frosted glass surfaces with silver-blue crystal light.',
    },
    basePrice: 95,
    accent: '#38bdf8',
    secondaryAccent: '#cbd5e1',
    value: 'quartz',
    bgEngine: 'starfield',
    surfaceStyle: 'frost',
    previewPalette: ['#06101c', '#0e2438', '#94a3b8', '#7dd3fc'],
  },
  {
    id: 'theme-arctic-snow',
    category: 'theme',
    rarity: 'common',
    name: { tr: 'Arktik Kar', en: 'Arctic Snow' },
    description: {
      tr: 'Hafifçe savrulan kar taneleri ve donmuş buz tabakası arayüzü.',
      en: 'Drifting procedural snowfall paired with crisp frosted panels.',
    },
    basePrice: 110,
    accent: '#7dd3fc',
    secondaryAccent: '#e2e8f0',
    value: 'arctic-snow',
    bgEngine: 'snow',
    surfaceStyle: 'frost',
    previewPalette: ['#07131f', '#12293e', '#bae6fd', '#f8fafc'],
  },
  {
    id: 'theme-ink-paper',
    category: 'theme',
    rarity: 'common',
    name: { tr: 'Mürekkep & Kâğıt', en: 'Ink & Paper' },
    description: {
      tr: 'Açık krem mimari kâğıt, nokta ızgarası ve yüksek kontrastlı mürekkep tipografi.',
      en: 'Warm editorial light paper canvas with dot grid and sharp ink typography.',
    },
    basePrice: 120,
    accent: '#0f172a',
    secondaryAccent: '#d97706',
    value: 'ink-paper',
    bgEngine: 'paper-dots',
    surfaceStyle: 'paper',
    isLight: true,
    previewPalette: ['#f5f1e8', '#eae3d3', '#1e293b', '#b45309'],
  },
  {
    id: 'theme-night-steel',
    category: 'theme',
    rarity: 'common',
    name: { tr: 'Gece Çeliği', en: 'Night Steel' },
    description: {
      tr: 'Fırçalanmış grafit metal arka plan ve keskin endüstriyel çerçeveler.',
      en: 'Brushed graphite metal backdrop with sharp industrial steel frames.',
    },
    basePrice: 115,
    accent: '#64748b',
    secondaryAccent: '#38bdf8',
    value: 'night-steel',
    bgEngine: 'steel-brushed',
    surfaceStyle: 'steel',
    previewPalette: ['#0b0d11', '#1a1f28', '#94a3b8', '#38bdf8'],
  },
  {
    id: 'theme-mist-forest',
    category: 'theme',
    rarity: 'common',
    name: { tr: 'Sisli Orman', en: 'Mist Forest' },
    description: {
      tr: 'Yosun yeşili derin sis katmanları ve yavaşça süzülen spor ışıkları.',
      en: 'Layered moss-emerald mist silhouettes with floating twilight spores.',
    },
    basePrice: 125,
    accent: '#10b981',
    secondaryAccent: '#6ee7b7',
    value: 'mist-forest',
    bgEngine: 'forest-mist',
    surfaceStyle: 'glass',
    previewPalette: ['#040d0a', '#0c241b', '#10b981', '#6ee7b7'],
  },

  // --- Rare (6) ---
  {
    id: 'theme-supernova',
    category: 'theme',
    rarity: 'rare',
    name: { tr: 'Süpernova', en: 'Supernova' },
    description: {
      tr: 'Kızıl, turuncu ve altın kıvılcımlı canlı yıldız patlaması atmosferi.',
      en: 'Blazing crimson, amber, and molten orange star explosion.',
    },
    basePrice: 190,
    accent: '#ea580c',
    secondaryAccent: '#fbbf24',
    value: 'supernova',
    bgEngine: 'embers',
    surfaceStyle: 'glass',
    previewPalette: ['#0b0403', '#240b05', '#f97316', '#fbbf24'],
  },
  {
    id: 'theme-aurora',
    category: 'theme',
    rarity: 'rare',
    name: { tr: 'Aurora', en: 'Aurora' },
    description: {
      tr: 'Gökyüzünde dalgalanan zümrüt yeşili ve camgöbeği kutup ışıkları.',
      en: 'Flowing emerald and cyan polar aurora curtains across the sky.',
    },
    basePrice: 210,
    accent: '#10b981',
    secondaryAccent: '#22d3ee',
    value: 'aurora',
    bgEngine: 'aurora-curtains',
    surfaceStyle: 'frost',
    previewPalette: ['#020a0d', '#062026', '#10b981', '#22d3ee'],
  },
  {
    id: 'theme-underwater-caustics',
    category: 'theme',
    rarity: 'rare',
    name: { tr: 'Derin Deniz', en: 'Deep Sea' },
    description: {
      tr: 'Hareketli su altı ışık kırılmaları (caustics) ve yükselen kabarcıklar.',
      en: 'Rippling underwater caustic light beams and rising micro-bubbles.',
    },
    basePrice: 225,
    accent: '#06b6d4',
    secondaryAccent: '#38bdf8',
    value: 'underwater-caustics',
    bgEngine: 'caustics',
    surfaceStyle: 'glass',
    previewPalette: ['#020d17', '#062b42', '#06b6d4', '#7dd3fc'],
  },
  {
    id: 'theme-sakura-breeze',
    category: 'theme',
    rarity: 'rare',
    name: { tr: 'Sakura Esintisi', en: 'Sakura Breeze' },
    description: {
      tr: 'Alacakaranlık gökyüzünde rüzgârla savrulan pembe kiraz çiçeği yaprakları.',
      en: 'Soft dusk sky filled with gently drifting cherry blossom petals.',
    },
    basePrice: 230,
    accent: '#f472b6',
    secondaryAccent: '#fbcfe8',
    value: 'sakura-breeze',
    bgEngine: 'petals',
    surfaceStyle: 'glass',
    previewPalette: ['#120812', '#2b1024', '#f472b6', '#fde2e4'],
  },
  {
    id: 'theme-golden-desert',
    category: 'theme',
    rarity: 'rare',
    name: { tr: 'Altın Çöl', en: 'Golden Desert' },
    description: {
      tr: 'Hareketli kum tepesi siluetleri ve rüzgârda uçuşan sıcak altın tozlar.',
      en: 'Layered twilight dune silhouettes with drifting golden desert dust.',
    },
    basePrice: 220,
    accent: '#f59e0b',
    secondaryAccent: '#fb923c',
    value: 'golden-desert',
    bgEngine: 'dunes',
    surfaceStyle: 'obsidian',
    previewPalette: ['#140b05', '#2e180a', '#d97706', '#fde68a'],
  },
  {
    id: 'theme-blueprint-arch',
    category: 'theme',
    rarity: 'rare',
    name: { tr: 'Mimar Blueprint', en: 'Blueprint' },
    description: {
      tr: 'Teknik mühendislik ızgarası, ölçü çizgileri ve keskin şematik kartlar.',
      en: 'Drafting blueprint grid with technical axis ticks and crisp frames.',
    },
    basePrice: 240,
    accent: '#60a5fa',
    secondaryAccent: '#e0f2fe',
    value: 'blueprint-arch',
    bgEngine: 'blueprint',
    surfaceStyle: 'blueprint',
    previewPalette: ['#071b36', '#0d3263', '#60a5fa', '#e0f2fe'],
  },

  // --- Epic (7) ---
  {
    id: 'theme-cyber-neon',
    category: 'theme',
    rarity: 'epic',
    name: { tr: 'Siber Neon', en: 'Cyber Neon' },
    description: {
      tr: 'Eğik neon yağmur çizgileri ve elektrik mor-pembe gece atmosferi.',
      en: 'Slanted neon rain streaks under electric violet and magenta glow.',
    },
    basePrice: 360,
    accent: '#ec4899',
    secondaryAccent: '#22d3ee',
    value: 'cyber-neon',
    bgEngine: 'neon-rain',
    surfaceStyle: 'glass',
    previewPalette: ['#080312', '#1d0736', '#ec4899', '#22d3ee'],
  },
  {
    id: 'theme-quantum-matrix',
    category: 'theme',
    rarity: 'epic',
    name: { tr: 'Kuantum Matris', en: 'Quantum Matrix' },
    description: {
      tr: 'Ekrandan akan fosforlu yeşil veri sütunları ve keskin terminal panelleri.',
      en: 'Falling phosphor-green data columns paired with crisp dark panels.',
    },
    basePrice: 390,
    accent: '#22c55e',
    secondaryAccent: '#4ade80',
    value: 'quantum-matrix',
    bgEngine: 'matrix-rain',
    surfaceStyle: 'crt',
    previewPalette: ['#020804', '#062010', '#22c55e', '#86efac'],
  },
  {
    id: 'theme-synthwave-horizon',
    category: 'theme',
    rarity: 'epic',
    name: { tr: 'Synthwave Ufku', en: 'Synthwave Horizon' },
    description: {
      tr: 'Hareketli 3D perspektif lazer ızgarası ve çizgili retro gün batımı.',
      en: 'Moving 3D perspective neon grid crowned by a striped retro sun.',
    },
    basePrice: 410,
    accent: '#f43f5e',
    secondaryAccent: '#a855f7',
    value: 'synthwave-horizon',
    bgEngine: 'synthwave-grid',
    surfaceStyle: 'glass',
    previewPalette: ['#0b0318', '#2c0b3f', '#f43f5e', '#fbbf24'],
  },
  {
    id: 'theme-retro-crt',
    category: 'theme',
    rarity: 'epic',
    name: { tr: 'Retro CRT', en: 'Retro CRT' },
    description: {
      tr: 'Yatay tarama çizgileri, sıcak amber fosfor ve nostaljik monitör çerçevesi.',
      en: 'Warm amber phosphor scanlines with vintage CRT monitor aesthetics.',
    },
    basePrice: 375,
    accent: '#f59e0b',
    secondaryAccent: '#fde047',
    value: 'retro-crt',
    bgEngine: 'crt-scanlines',
    surfaceStyle: 'crt',
    previewPalette: ['#0b0702', '#221604', '#f59e0b', '#fef08a'],
  },
  {
    id: 'theme-storm-chamber',
    category: 'theme',
    rarity: 'epic',
    name: { tr: 'Fırtına Odası', en: 'Storm Chamber' },
    description: {
      tr: 'Koyu fırtına bulutları arasında beliren şimşek arkları ve yağmur.',
      en: 'Moody storm haze illuminated by sudden procedural lightning arcs.',
    },
    basePrice: 420,
    accent: '#60a5fa',
    secondaryAccent: '#c4b5fd',
    value: 'storm-chamber',
    bgEngine: 'lightning',
    surfaceStyle: 'steel',
    previewPalette: ['#050811', '#111b33', '#60a5fa', '#e0e7ff'],
  },
  {
    id: 'theme-bioluminescence',
    category: 'theme',
    rarity: 'epic',
    name: { tr: 'Biyolüminesans', en: 'Bioluminescence' },
    description: {
      tr: 'Abisal karanlıkta nefes alan parlak turkuaz-mor deniz canlısı sporları.',
      en: 'Breathing cyan and violet bioluminescent orbs drifting in deep abyss.',
    },
    basePrice: 400,
    accent: '#14b8a6',
    secondaryAccent: '#a78bfa',
    value: 'bioluminescence',
    bgEngine: 'biolum',
    surfaceStyle: 'glass',
    previewPalette: ['#02090c', '#07222b', '#2dd4bf', '#a78bfa'],
  },
  {
    id: 'theme-lava-rift',
    category: 'theme',
    rarity: 'epic',
    name: { tr: 'Lav Yarığı', en: 'Lava Rift' },
    description: {
      tr: 'Volkanik bazalt çatlaklarından yükselen kor parçaları ve sıcak parlama.',
      en: 'Rising molten embers glowing over jagged volcanic basalt fissures.',
    },
    basePrice: 430,
    accent: '#ef4444',
    secondaryAccent: '#f97316',
    value: 'lava-rift',
    bgEngine: 'embers',
    surfaceStyle: 'obsidian',
    previewPalette: ['#0c0303', '#290707', '#ef4444', '#fb923c'],
  },

  // --- Mythic (5) ---
  {
    id: 'theme-solar-eclipse',
    category: 'theme',
    rarity: 'mythic',
    name: { tr: 'Solar Tutulma', en: 'Solar Eclipse' },
    description: {
      tr: 'Karanlık tutulma diskinin ardında parlayan devasa kehribar taç halkası.',
      en: 'Eclipsed black core crowned by a rotating incandescent solar corona.',
    },
    basePrice: 680,
    accent: '#f59e0b',
    secondaryAccent: '#fb923c',
    value: 'solar-eclipse',
    bgEngine: 'eclipse',
    surfaceStyle: 'obsidian',
    previewPalette: ['#040303', '#1d1106', '#f59e0b', '#fef3c7'],
  },
  {
    id: 'theme-obsidian-gold',
    category: 'theme',
    rarity: 'mythic',
    name: { tr: 'Obsidyen Altın', en: 'Obsidian Gold' },
    description: {
      tr: '7/7 Veri Parçacığı ile açılan saf siyah ve 24 ayar altın prestij teması.',
      en: 'Pure obsidian and 24K gold prestige theme unlocked via 7/7 Data Shards.',
    },
    basePrice: 780,
    accent: '#eab308',
    secondaryAccent: '#fef08a',
    value: 'obsidian-gold',
    shardExclusive: true,
    bgEngine: 'obsidian',
    surfaceStyle: 'obsidian',
    previewPalette: ['#040404', '#171308', '#eab308', '#fef08a'],
  },
  {
    id: 'theme-cosmic-cathedral',
    category: 'theme',
    rarity: 'mythic',
    name: { tr: 'Kozmik Katedral', en: 'Cosmic Cathedral' },
    description: {
      tr: 'Yüksekten süzülen renkli vitray ışık huzmeleri ve kutsal geometri.',
      en: 'Cathedral-scale stained-glass light beams slicing through dark air.',
    },
    basePrice: 740,
    accent: '#c084fc',
    secondaryAccent: '#fbbf24',
    value: 'cosmic-cathedral',
    bgEngine: 'stained-glass',
    surfaceStyle: 'glass',
    previewPalette: ['#07040f', '#1c0f30', '#c084fc', '#fbbf24'],
  },
  {
    id: 'theme-shattered-reality',
    category: 'theme',
    rarity: 'mythic',
    name: { tr: 'Kırık Gerçeklik', en: 'Shattered Reality' },
    description: {
      tr: 'Havada süzülen prizma cam kırıkları ve ince kromatik kırılma hissi.',
      en: 'Suspended prismatic shards drifting with subtle chromatic refraction.',
    },
    basePrice: 790,
    accent: '#38bdf8',
    secondaryAccent: '#f472b6',
    value: 'shattered-reality',
    bgEngine: 'shatter',
    surfaceStyle: 'glass',
    previewPalette: ['#060512', '#17102b', '#38bdf8', '#f472b6'],
  },
  {
    id: 'theme-astral-silk',
    category: 'theme',
    rarity: 'mythic',
    name: { tr: 'Astral İpek', en: 'Astral Silk' },
    description: {
      tr: 'Akışkan ipek enerji kurdeleleri ve pırlanta gibi parlayan yıldızlar.',
      en: 'Silky luminous ribbons flowing gracefully among diamond starlight.',
    },
    basePrice: 820,
    accent: '#a78bfa',
    secondaryAccent: '#67e8f9',
    value: 'astral-silk',
    bgEngine: 'silk',
    surfaceStyle: 'frost',
    previewPalette: ['#050512', '#141236', '#a78bfa', '#67e8f9'],
  },
  // --- 6 NEW TRANSFORMATIVE THEMES ---
  {
    id: 'theme-desert-mirage',
    category: 'theme',
    rarity: 'rare',
    name: { tr: 'Altın Serap', en: 'Golden Mirage' },
    description: {
      tr: 'Sıcak amber kum tepeleri ve gün batımı serap ışığı.',
      en: 'Warm amber dunes swept by golden sunset mirage light.',
    },
    basePrice: 340,
    accent: '#f59e0b',
    secondaryAccent: '#fb923c',
    value: 'desert-mirage',
    bgEngine: 'dunes',
    surfaceStyle: 'glass',
    previewPalette: ['#180e06', '#3f220d', '#f59e0b', '#fcd34d'],
  },
  {
    id: 'theme-jade-palace',
    category: 'theme',
    rarity: 'rare',
    name: { tr: 'Yeşim Saray', en: 'Jade Palace' },
    description: {
      tr: 'Zümrüt-yeşim dalga katmanları ve huzurlu saray atmosferi.',
      en: 'Serene emerald-jade undulating waves and refined trim.',
    },
    basePrice: 390,
    accent: '#10b981',
    secondaryAccent: '#6ee7b7',
    value: 'jade-palace',
    bgEngine: 'jade-waves',
    surfaceStyle: 'frost',
    previewPalette: ['#041510', '#0a3326', '#10b981', '#a7f3d0'],
  },
  {
    id: 'theme-amethyst-cathedral',
    category: 'theme',
    rarity: 'epic',
    name: { tr: 'Ametist Kubbe', en: 'Amethyst Dome' },
    description: {
      tr: 'Mor vitray ışıkları ve yüksek kemerli geometrik yansımalar.',
      en: 'Deep violet stained-glass rays with vaulted geometric arcs.',
    },
    basePrice: 640,
    accent: '#c084fc',
    secondaryAccent: '#f472b6',
    value: 'amethyst-cathedral',
    bgEngine: 'stained-glass',
    surfaceStyle: 'glass',
    previewPalette: ['#11071f', '#2b114d', '#c084fc', '#f472b6'],
  },
  {
    id: 'theme-storm-tempest',
    category: 'theme',
    rarity: 'epic',
    name: { tr: 'Kozmik Fırtına', en: 'Cosmic Tempest' },
    description: {
      tr: 'Ani şimşek çakmaları ve elektrik yüklü koyu fırtına gökyüzü.',
      en: 'Sudden lightning arcs across a charged deep thunderhead.',
    },
    basePrice: 690,
    accent: '#38bdf8',
    secondaryAccent: '#818cf8',
    value: 'storm-tempest',
    bgEngine: 'lightning',
    surfaceStyle: 'steel',
    previewPalette: ['#040914', '#0f2342', '#38bdf8', '#e0f2fe'],
  },
  {
    id: 'theme-velvet-night',
    category: 'theme',
    rarity: 'mythic',
    name: { tr: 'Kadife Gece', en: 'Velvet Night' },
    description: {
      tr: 'Derin bordo-gece ipek dalgaları ve gül-altın parıltılar.',
      en: 'Deep crimson-velvet silk currents dusted in rose gold.',
    },
    basePrice: 920,
    accent: '#fb7185',
    secondaryAccent: '#fbbf24',
    value: 'velvet-night',
    bgEngine: 'silk',
    surfaceStyle: 'obsidian',
    previewPalette: ['#14050c', '#3b0c22', '#fb7185', '#fbbf24'],
  },
  {
    id: 'theme-coral-reef',
    category: 'theme',
    rarity: 'rare',
    name: { tr: 'Mercan Resifi', en: 'Coral Reef' },
    description: {
      tr: 'Ilık turkuaz su ve mercan renginde yükselen ışık kabarcıkları.',
      en: 'Warm turquoise waters with softly rising coral light blooms.',
    },
    basePrice: 410,
    accent: '#2dd4bf',
    secondaryAccent: '#fb7185',
    value: 'coral-reef',
    bgEngine: 'coral-bloom',
    surfaceStyle: 'glass',
    previewPalette: ['#041a1d', '#0b3c42', '#2dd4bf', '#fb7185'],
  },
  // --- SPECIAL SACRED THEME: NUR-U İLAHİ (1000 BXC FIXED) ---
  {
    id: 'theme-allah-nur',
    category: 'theme',
    rarity: 'divine',
    name: { tr: 'Nur-u İlahi', en: 'Divine Light (Nur)' },
    description: {
      tr: 'Beyaz ağırlıklı, altın işlemeli İslami Hilâl ve kubbe motifleri ile sahih hadis köşesi sunan özel kutsal tema.',
      en: 'Luminous ivory-white theme with gold Islamic crescent and dome arch filigree plus verified Prophetic Hadiths.',
    },
    basePrice: 1000,
    fixedPrice: true,
    accent: '#b8860b',
    secondaryAccent: '#e6c25b',
    value: 'allah-nur',
    bgEngine: 'islamic-arabesque',
    surfaceStyle: 'gold-filigree',
    isLight: true,
    previewPalette: ['#fcfaf4', '#f4ebd4', '#b8860b', '#d4af37'],
  },
  // --- BURXK PREMIUM EXCLUSIVE THEME (NO PREVIEW, NOT SOLD STANDALONE) ---
  {
    id: 'theme-burxk-obsidian',
    category: 'theme',
    rarity: 'premium',
    name: { tr: 'BURXK Hükümdarı', en: 'BURXK Sovereign' },
    description: {
      tr: 'Yalnızca BURXK Premium paketiyle açılan, pazarda satılmayan sıvı altın ve obsidyen atmosferi.',
      en: 'Exclusive liquid-gold obsidian atmosphere unlocked only in the BURXK Premium bundle.',
    },
    basePrice: 0,
    premiumExclusive: true,
    accent: '#fbbf24',
    secondaryAccent: '#e879f9',
    value: 'burxk-obsidian',
    bgEngine: 'sovereign-halo',
    surfaceStyle: 'obsidian',
    previewPalette: ['#040308', '#1b0f26', '#fbbf24', '#e879f9'],
  },

  // =========================================================================
  // 2. ÖZEL MOUSE İMLEÇ SKİNLERİ (12 TASARIM)
  // =========================================================================
  {
    id: 'cursor-system',
    category: 'cursor',
    rarity: 'common',
    name: { tr: 'Sistem Oku', en: 'System Arrow' },
    description: {
      tr: 'Tarayıcının klasik yüksek tepkili sistem imleci.',
      en: 'Classic crisp native browser pointer.',
    },
    basePrice: 0,
    accent: '#cbd5e1',
    secondaryAccent: '#64748b',
    value: 'system',
    isDefault: true,
  },
  {
    id: 'cursor-cyber-square',
    category: 'cursor',
    rarity: 'common',
    name: { tr: 'Siber Kare', en: 'Cyber Square' },
    description: {
      tr: 'Köşeli minimal HUD karesi ve merkez nokta hedefi.',
      en: 'Minimal chamfered HUD bracket with a sharp center dot.',
    },
    basePrice: 140,
    accent: '#94a3b8',
    secondaryAccent: '#38bdf8',
    value: 'cyber-square',
  },
  {
    id: 'cursor-blade-tip',
    category: 'cursor',
    rarity: 'common',
    name: { tr: 'Temiz İmleç', en: 'Clean Pointer' },
    description: {
      tr: 'Başlangıç parasıyla alınabilen sade, keskin ve akıcı metalik imleç.',
      en: 'Clean, razor-slim pointer crafted to match your 44 BXC starter balance.',
    },
    basePrice: 44,
    fixedPrice: true,
    accent: '#e2e8f0',
    secondaryAccent: '#38bdf8',
    value: 'blade-tip',
  },
  {
    id: 'cursor-laser-crosshair',
    category: 'cursor',
    rarity: 'rare',
    name: { tr: 'Lazer Nişangâh', en: 'Laser Crosshair' },
    description: {
      tr: 'İnce hedef çizgileri ve merkez lazer noktasıyla hassas nişan.',
      en: 'Precision tactical crosshair with a glowing center laser dot.',
    },
    basePrice: 170,
    accent: '#38bdf8',
    secondaryAccent: '#22d3ee',
    value: 'laser-crosshair',
  },
  {
    id: 'cursor-plasma-ring',
    category: 'cursor',
    rarity: 'rare',
    name: { tr: 'Plazma Halkası', en: 'Plasma Ring' },
    description: {
      tr: 'Tıklandığında akıcı şekilde genişleyen enerji halkası.',
      en: 'Fluid plasma halo that pulses wider on every click.',
    },
    basePrice: 195,
    accent: '#818cf8',
    secondaryAccent: '#c084fc',
    value: 'plasma-ring',
  },
  {
    id: 'cursor-radar-sweep',
    category: 'cursor',
    rarity: 'rare',
    name: { tr: 'Radar Süpürge', en: 'Radar Sweep' },
    description: {
      tr: 'İmleç etrafında sürekli dönen yeşil sonar tarama çizgisi.',
      en: 'Rotating emerald sonar beam sweeping around your cursor.',
    },
    basePrice: 215,
    accent: '#10b981',
    secondaryAccent: '#6ee7b7',
    value: 'radar-sweep',
  },
  {
    id: 'cursor-starship',
    category: 'cursor',
    rarity: 'epic',
    name: { tr: 'Uzay Gemisi', en: 'Starship Cursor' },
    description: {
      tr: 'Hareket yönüne göre akıcı biçimde dönen mikro uzay mekiği.',
      en: 'Micro starship that banks smoothly toward movement direction.',
    },
    basePrice: 320,
    accent: '#a855f7',
    secondaryAccent: '#38bdf8',
    value: 'starship',
  },
  {
    id: 'cursor-quantum-prism',
    category: 'cursor',
    rarity: 'epic',
    name: { tr: 'Kuantum Prizma', en: 'Quantum Prism' },
    description: {
      tr: 'Kendi ekseninde dönen neon geometrik elmas çekirdeği.',
      en: 'Spinning geometric prism diamond orbiting the pointer.',
    },
    basePrice: 360,
    accent: '#ec4899',
    secondaryAccent: '#22d3ee',
    value: 'quantum-prism',
  },
  {
    id: 'cursor-atom-orbit',
    category: 'cursor',
    rarity: 'epic',
    name: { tr: 'Atom Yörüngesi', en: 'Atom Orbit' },
    description: {
      tr: 'Çapraz eliptik yörüngelerde dönen üç elektronlu kuantum imleç.',
      en: 'Three tilted orbital rings with glowing circling electrons.',
    },
    basePrice: 390,
    accent: '#22d3ee',
    secondaryAccent: '#a78bfa',
    value: 'atom-orbit',
  },
  {
    id: 'cursor-golden-compass',
    category: 'cursor',
    rarity: 'mythic',
    name: { tr: 'Altın Pusula', en: 'Golden Compass' },
    description: {
      tr: 'Hareket yönüne kilitlenen 24 ayar altın göksel navigasyon ibresi.',
      en: '24K celestial brass compass needle rotating with pointer vector.',
    },
    basePrice: 610,
    accent: '#eab308',
    secondaryAccent: '#fef08a',
    value: 'golden-compass',
  },
  {
    id: 'cursor-star-core',
    category: 'cursor',
    rarity: 'mythic',
    name: { tr: 'Yıldız Çekirdeği', en: 'Star Core' },
    description: {
      tr: 'Nefes alan dört uçlu parlak süpernova yıldız tacı.',
      en: 'Pulsing four-point radiant starflare floating at the tip.',
    },
    basePrice: 640,
    accent: '#fbbf24',
    secondaryAccent: '#38bdf8',
    value: 'star-core',
  },
  {
    id: 'cursor-black-hole-core',
    category: 'cursor',
    rarity: 'mythic',
    name: { tr: 'Kara Delik Çekirdeği', en: 'Singularity Core' },
    description: {
      tr: 'Etrafında yörünge halkası ve parçacık dönen tekillik imleci.',
      en: 'Gravitational singularity with a live orbiting particle halo.',
    },
    basePrice: 820,
    accent: '#f59e0b',
    secondaryAccent: '#fb7185',
    value: 'black-hole-core',
  },
  {
    id: 'cursor-clean-dot',
    category: 'cursor',
    rarity: 'common',
    name: { tr: 'Minimal Nokta', en: 'Minimal Dot' },
    description: {
      tr: 'Yüksek odaklı beyaz merkez nokta ve yumuşak dış halka.',
      en: 'Minimal focus dot surrounded by a whisper-thin halo ring.',
    },
    basePrice: 120,
    accent: '#f8fafc',
    secondaryAccent: '#94a3b8',
    value: 'clean-dot',
  },
  {
    id: 'cursor-emerald-reticle',
    category: 'cursor',
    rarity: 'rare',
    name: { tr: 'Zümrüt Nişangâh', en: 'Emerald Reticle' },
    description: {
      tr: 'Keskin yeşim çentikli hedef imleci.',
      en: 'Crisp emerald notched tactical targeting reticle.',
    },
    basePrice: 260,
    accent: '#10b981',
    secondaryAccent: '#6ee7b7',
    value: 'emerald-reticle',
  },
  {
    id: 'cursor-solar-chevron',
    category: 'cursor',
    rarity: 'epic',
    name: { tr: 'Güneş Şevronu', en: 'Solar Chevron' },
    description: {
      tr: 'Yönüne dönen altın-turuncu çift kanatlı ok imleci.',
      en: 'Dynamic golden-orange twin-wing chevron that rotates with motion.',
    },
    basePrice: 480,
    accent: '#f97316',
    secondaryAccent: '#fde047',
    value: 'solar-chevron',
  },
  {
    id: 'cursor-burxk-crown',
    category: 'cursor',
    rarity: 'premium',
    name: { tr: 'BURXK Taç İmleci', en: 'BURXK Crown Cursor' },
    description: {
      tr: 'Yalnızca BURXK Premium paketi sahiplerine özel altın taç imleci.',
      en: 'Exclusive golden crown cursor reserved for BURXK Premium owners.',
    },
    basePrice: 0,
    premiumExclusive: true,
    accent: '#fbbf24',
    secondaryAccent: '#e879f9',
    value: 'burxk-crown',
  },

  // =========================================================================
  // 3. İMLEÇ İZLERİ & TIKLAMA EFEKTLERİ (10 EFEKT)
  // =========================================================================
  {
    id: 'trail-none',
    category: 'trail',
    rarity: 'common',
    name: { tr: 'İz Yok', en: 'No Trail' },
    description: {
      tr: 'Maksimum sadelik için tamamen temiz imleç hareketi.',
      en: 'Clean distraction-free pointer movement with zero particles.',
    },
    basePrice: 40,
    accent: '#64748b',
    secondaryAccent: '#94a3b8',
    value: 'none',
  },
  {
    id: 'trail-stardust',
    category: 'trail',
    rarity: 'common',
    name: { tr: 'Yıldız Tozu', en: 'Stardust Sparks' },
    description: {
      tr: 'İmlecin ardından süzülen ince yıldız kıvılcımları.',
      en: 'Delicate drifting stardust sparks behind cursor motion.',
    },
    basePrice: 0,
    accent: '#c4b5fd',
    secondaryAccent: '#7dd3fc',
    value: 'stardust',
    isDefault: true,
  },
  {
    id: 'trail-neon-ribbon',
    category: 'trail',
    rarity: 'rare',
    name: { tr: 'Neon Işık Şeridi', en: 'Neon Ribbon' },
    description: {
      tr: 'Fare hareketini akıcı ışık iziyle birleştiren neon çizgi.',
      en: 'Smooth glowing energy ribbon tracing every pointer arc.',
    },
    basePrice: 200,
    accent: '#22d3ee',
    secondaryAccent: '#818cf8',
    value: 'neon-ribbon',
  },
  {
    id: 'trail-cyber-pixel',
    category: 'trail',
    rarity: 'rare',
    name: { tr: 'Siber Piksel', en: 'Cyber Pixels' },
    description: {
      tr: 'Retro-fütüristik süzülen kare enerji pikselleri.',
      en: 'Floating retro-futuristic square holographic pixels.',
    },
    basePrice: 215,
    accent: '#34d399',
    secondaryAccent: '#22d3ee',
    value: 'cyber-pixel',
  },
  {
    id: 'trail-sakura-petals',
    category: 'trail',
    rarity: 'rare',
    name: { tr: 'Sakura Yaprakları', en: 'Sakura Petals' },
    description: {
      tr: 'İmleç geçtikçe yavaşça dönerek dökülen pembe çiçek yaprakları.',
      en: 'Soft cherry petals fluttering outward along your path.',
    },
    basePrice: 230,
    accent: '#f472b6',
    secondaryAccent: '#fbcfe8',
    value: 'sakura-petals',
  },
  {
    id: 'trail-comet',
    category: 'trail',
    rarity: 'epic',
    name: { tr: 'Kuyruklu Yıldız', en: 'Comet Tail' },
    description: {
      tr: 'Uzayan sıcak plazma kuyruğu ve parlayan toz bulutu.',
      en: 'Radiant tapered comet plume with luminous trailing embers.',
    },
    basePrice: 340,
    accent: '#a855f7',
    secondaryAccent: '#38bdf8',
    value: 'comet',
  },
  {
    id: 'trail-lightning-arc',
    category: 'trail',
    rarity: 'epic',
    name: { tr: 'Yıldırım Arkı', en: 'Lightning Arc' },
    description: {
      tr: 'Hızlı hareketlerde kırıklı elektrik arkları ve kıvılcımlar çakar.',
      en: 'Jagged crackling electric arcs sparked by fast cursor motion.',
    },
    basePrice: 380,
    accent: '#60a5fa',
    secondaryAccent: '#e0f2fe',
    value: 'lightning-arc',
  },
  {
    id: 'trail-prism-shards',
    category: 'trail',
    rarity: 'epic',
    name: { tr: 'Prizma Kırıkları', en: 'Prism Shards' },
    description: {
      tr: 'Gökkuşağı kırılmalı dönen minik kristal üçgen izi.',
      en: 'Rotating iridescent crystal triangles scattered behind motion.',
    },
    basePrice: 410,
    accent: '#c084fc',
    secondaryAccent: '#67e8f9',
    value: 'prism-shards',
  },
  {
    id: 'trail-energy-pulse',
    category: 'trail',
    rarity: 'mythic',
    name: { tr: 'Enerji Nabzı', en: 'Energy Pulse' },
    description: {
      tr: 'Her adımda genişleyen ince eş merkezli kuantum nabız halkaları.',
      en: 'Concentric holographic pulse rings rippling outward as you glide.',
    },
    basePrice: 600,
    accent: '#22d3ee',
    secondaryAccent: '#fbbf24',
    value: 'energy-pulse',
  },
  {
    id: 'trail-supernova-shock',
    category: 'trail',
    rarity: 'mythic',
    name: { tr: 'Süpernova Şok Dalgası', en: 'Supernova Shockwave' },
    description: {
      tr: 'Her tıklamada çift halkalı enerji şok dalgası ve kıvılcım saçar.',
      en: 'Double shockwave rings and radial starbursts on every click.',
    },
    basePrice: 780,
    accent: '#f59e0b',
    secondaryAccent: '#ef4444',
    value: 'supernova-shock',
  },
  {
    id: 'trail-frost-crystals',
    category: 'trail',
    rarity: 'rare',
    name: { tr: 'Buz Kristalleri', en: 'Frost Crystals' },
    description: {
      tr: 'İmleç arkasında parlayan ve yavaşça süzülen altıgen buz taneleri.',
      en: 'Delicate crystalline ice flakes shimmering behind your cursor.',
    },
    basePrice: 280,
    accent: '#7dd3fc',
    secondaryAccent: '#e0f2fe',
    value: 'frost-crystals',
  },
  {
    id: 'trail-gold-calligraphy',
    category: 'trail',
    rarity: 'divine',
    name: { tr: 'Altın Nur İzi', en: 'Golden Nur Ribbon' },
    description: {
      tr: 'Sıcak altın varak kıvılcımları ve yumuşak ipek şerit bırakır. Nur-u İlahi ile kusursuz uyum.',
      en: 'Luminous gold-leaf ribbon and delicate sunlit motes. Ideal with Divine Light.',
    },
    basePrice: 520,
    accent: '#d4af37',
    secondaryAccent: '#b8860b',
    value: 'gold-calligraphy',
  },
  {
    id: 'trail-ember-fire',
    category: 'trail',
    rarity: 'mythic',
    name: { tr: 'Alev Korları', en: 'Ember Fire' },
    description: {
      tr: 'Fareyi hareket ettirdikçe yükselen kızıl-turuncu kor ve kıvılcım izi.',
      en: 'Rising fiery orange-crimson embers trailing every pointer sweep.',
    },
    basePrice: 680,
    accent: '#f97316',
    secondaryAccent: '#ef4444',
    value: 'ember-fire',
  },
  {
    id: 'trail-burxk-sovereign',
    category: 'trail',
    rarity: 'premium',
    name: { tr: 'Kraliyet Altın İzi', en: 'Sovereign Gold Trail' },
    description: {
      tr: 'Yalnızca BURXK Premium paketinden çıkan altın elmas & prizma izi.',
      en: 'Exclusive BURXK Premium trail weaving gold diamonds and violet halos.',
    },
    basePrice: 0,
    premiumExclusive: true,
    accent: '#fbbf24',
    secondaryAccent: '#e879f9',
    value: 'burxk-sovereign',
  },

  // =========================================================================
  // 4. GİZEMLİ ETKİLEŞİMLİ 3D NESNELER (10 NESNE — ÖNİZLEMESİZ!)
  // =========================================================================
  {
    id: 'obj-tesseract',
    category: 'object3d',
    rarity: 'common',
    name: { tr: '4D Hiperküp', en: '4D Tesseract' },
    description: {
      tr: 'Klasik dört boyutlu tel çerçeve küp çekirdeği.',
      en: 'Classic four-dimensional wireframe hypercube projection.',
    },
    basePrice: 0,
    accent: '#7c3aed',
    secondaryAccent: '#38bdf8',
    value: 'tesseract',
    isDefault: true,
    mysteryHint: {
      tr: 'Sürükle ve tıkla: zaman ekseninde katlanır.',
      en: 'Drag & click: folds along its fourth axis.',
    },
    interactionLabel: { tr: 'Eksen Katlaması', en: 'Axis Fold' },
  },
  {
    id: 'obj-octahedron-lantern',
    category: 'object3d',
    rarity: 'common',
    name: { tr: 'Oktahedron Fener', en: 'Octahedron Lantern' },
    description: {
      tr: 'İç çekirdeği nefes alan sekiz yüzlü kristal fener.',
      en: 'Eight-faceted crystal lantern housing a breathing luminous core.',
    },
    basePrice: 130,
    accent: '#38bdf8',
    secondaryAccent: '#94a3b8',
    value: 'octahedron-lantern',
    mysteryHint: {
      tr: 'Üzerine tıkladığında içindeki uyuyan ateş uyanır.',
      en: 'Tap to awaken the dormant pulse trapped inside.',
    },
    interactionLabel: { tr: 'Nabız Patlaması', en: 'Core Pulse' },
  },
  {
    id: 'obj-icosahedron-core',
    category: 'object3d',
    rarity: 'rare',
    name: { tr: 'İkosahedron Çekirdek', en: 'Icosahedron Core' },
    description: {
      tr: 'Yirmi üçgen yüzlü enerji kafesi; tıklayınca parçaları genişler.',
      en: 'Twenty-face harmonic lattice that expands on impact.',
    },
    basePrice: 240,
    accent: '#10b981',
    secondaryAccent: '#22d3ee',
    value: 'icosahedron-core',
    mysteryHint: {
      tr: 'Hızlı tıklamalar kabuğun nefesini dışa patlatır.',
      en: 'Rapid clicks blow the geometric shell outward.',
    },
    interactionLabel: { tr: 'Kabuk Genişlemesi', en: 'Shell Expand' },
  },
  {
    id: 'obj-ring-satellite',
    category: 'object3d',
    rarity: 'rare',
    name: { tr: 'Halkalı Uydu', en: 'Ring Satellite' },
    description: {
      tr: 'Çift yörünge halkalı ve dönen uydulu minyatür gezegen sistemi.',
      en: 'Miniature ringed world orbited by responsive twin satellites.',
    },
    basePrice: 260,
    accent: '#818cf8',
    secondaryAccent: '#38bdf8',
    value: 'ring-satellite',
    mysteryHint: {
      tr: 'İmlecinle yaklaşınca uydular yön değiştirir.',
      en: 'Satellites shift orbital resonance around your cursor.',
    },
    interactionLabel: { tr: 'Yörünge Bükülmesi', en: 'Orbit Shift' },
  },
  {
    id: 'obj-dna-helix',
    category: 'object3d',
    rarity: 'rare',
    name: { tr: 'DNA Sarmalı', en: 'DNA Helix' },
    description: {
      tr: 'Çift sarmallı parlayan gen köprüsü; sürükleyince hızlanır.',
      en: 'Double-helix luminous lattice twisting with pointer velocity.',
    },
    basePrice: 280,
    accent: '#22d3ee',
    secondaryAccent: '#a855f7',
    value: 'dna-helix',
    mysteryHint: {
      tr: 'Sürükledikçe yaşam kodu sarmalı tersine dönerek kodlanır.',
      en: 'Drag sideways to reverse-spin the twin genetic strands.',
    },
    interactionLabel: { tr: 'Sarmal Tersinmesi', en: 'Helix Invert' },
  },
  {
    id: 'obj-plasma-torus',
    category: 'object3d',
    rarity: 'epic',
    name: { tr: 'Plazma Torusu', en: 'Plasma Torus' },
    description: {
      tr: 'Sürekli dönen halka plazma düğümü; dokunuşla dalga yayar.',
      en: 'High-energy magnetic torus knot pulsing with harmonic rings.',
    },
    basePrice: 420,
    accent: '#ec4899',
    secondaryAccent: '#a855f7',
    value: 'plasma-torus',
    mysteryHint: {
      tr: 'Enerji simidi dokunuşunda titreşip şekil değiştirir.',
      en: 'Ripples across its magnetic donut skin when struck.',
    },
    interactionLabel: { tr: 'Manyetik Rezonans', en: 'Field Resonance' },
  },
  {
    id: 'obj-prism-cluster',
    category: 'object3d',
    rarity: 'epic',
    name: { tr: 'Prizma Kümesi', en: 'Prism Cluster' },
    description: {
      tr: 'Birbirinin yörüngesinde süzülen çoklu kristal kırıkları.',
      en: 'Cluster of hovering crystal shards that scatter on click.',
    },
    basePrice: 460,
    accent: '#38bdf8',
    secondaryAccent: '#f472b6',
    value: 'prism-cluster',
    mysteryHint: {
      tr: 'Tıkla: kristaller dağılır, sonra mıknatıs gibi toplanır.',
      en: 'Click to shatter apart, then watch them snap back together.',
    },
    interactionLabel: { tr: 'Dağılma & Toplanma', en: 'Scatter & Snap' },
  },
  {
    id: 'obj-singularity-bh',
    category: 'object3d',
    rarity: 'mythic',
    name: { tr: 'Tekillik Kara Deliği', en: 'Singularity Core' },
    description: {
      tr: 'Canlı akresyon diskli ve ışık büken karanlık çekirdek.',
      en: 'Rotating black hole event horizon bending surrounding light.',
    },
    basePrice: 740,
    accent: '#f59e0b',
    secondaryAccent: '#ef4444',
    value: 'singularity-bh',
    mysteryHint: {
      tr: 'İmleci içine yaklaştırınca tüm ışık diski yutar.',
      en: 'Bring your cursor close to pull the entire accretion ring inward.',
    },
    interactionLabel: { tr: 'Yerçekimi Yutması', en: 'Gravity Well' },
  },
  {
    id: 'obj-astrolabe-time',
    category: 'object3d',
    rarity: 'mythic',
    name: { tr: 'Zaman Usturlabı', en: 'Time Astrolabe' },
    description: {
      tr: 'İç içe geçmiş dört altın halkalı göksel zaman makinesi.',
      en: 'Four nested brass gimbal rings measuring cosmic time.',
    },
    basePrice: 790,
    accent: '#eab308',
    secondaryAccent: '#fef08a',
    value: 'astrolabe-time',
    mysteryHint: {
      tr: 'Basılı tutup bıraktığında zaman hızlanıp geri sarar.',
      en: 'Click to bend gimbal tempo into brief time-dilation.',
    },
    interactionLabel: { tr: 'Zaman Bükülmesi', en: 'Time Dilation' },
  },
  {
    id: 'obj-hyper-supernova',
    category: 'object3d',
    rarity: 'mythic',
    name: { tr: 'Hiper-Süpernova', en: 'Hyper-Supernova' },
    description: {
      tr: 'Yüzlerce yıldız kıvılcımı fırlatan patlamaya hazır çekirdek.',
      en: 'Unstable luminous star core bursting with shockwave shells.',
    },
    basePrice: 860,
    accent: '#fbbf24',
    secondaryAccent: '#fb7185',
    value: 'hyper-supernova',
    mysteryHint: {
      tr: 'Üç kez üst üste dokunursan çekirdek süpernovaya geçer.',
      en: 'Three quick clicks trigger a full radial supernova burst.',
    },
    interactionLabel: { tr: 'Süpernova Patlaması', en: 'Nova Burst' },
  },
  {
    id: 'obj-burxk-monolith',
    category: 'object3d',
    rarity: 'premium',
    name: { tr: 'BURXK Ebedi Monolit', en: 'BURXK Sovereign Monolith' },
    description: {
      tr: 'Yalnızca BURXK Premium paketi sahiplerine özel altın halkalı ebedi monolit.',
      en: 'Exclusive golden-ringed eternal monolith reserved for BURXK Premium owners.',
    },
    basePrice: 0,
    premiumExclusive: true,
    accent: '#fbbf24',
    secondaryAccent: '#e879f9',
    value: 'burxk-monolith',
    mysteryHint: {
      tr: 'Pazarda satılmaz. Yalnızca BURXK Premium tacını taşıyanlar görebilir.',
      en: 'Not sold in market. Visible only to bearers of the BURXK Premium crown.',
    },
    interactionLabel: { tr: 'Hükümdar Rezonansı', en: 'Sovereign Resonance' },
  },
];

export interface DataShardDef {
  id: string;
  label: Record<Language, string>;
}

export const DATA_SHARDS: DataShardDef[] = [
  { id: 'shard-hero', label: { tr: 'Giriş Prizması', en: 'Hero Prism' } },
  { id: 'shard-projects', label: { tr: 'Projeler Vitrini', en: 'Project Showcase' } },
  { id: 'shard-lab', label: { tr: '3D Laboratuvar', en: '3D Visual Lab' } },
  { id: 'shard-roadmap', label: { tr: 'Yol Haritası', en: 'Roadmap' } },
  { id: 'shard-changelog', label: { tr: 'Geliştirme Günlüğü', en: 'Changelog' } },
  { id: 'shard-about', label: { tr: 'Stüdyo Hakkında', en: 'About Studio' } },
  { id: 'shard-terminal', label: { tr: 'Terminal Taraması', en: 'Terminal Scan' } },
];

export interface MissionDef {
  id: 'chat' | 'asteroid500' | 'vote';
  title: Record<Language, string>;
  description: Record<Language, string>;
  rewardBxc: number;
  rewardCapsules: number;
}

export const DAILY_MISSIONS: MissionDef[] = [
  {
    id: 'chat',
    title: { tr: 'Burxk Asistan ile sohbet et', en: 'Chat with Burxk Assistant' },
    description: {
      tr: 'Yerleşik asistanı açıp en az 1 soru sor.',
      en: 'Open the built-in assistant and send a message.',
    },
    rewardBxc: 15,
    rewardCapsules: 0,
  },
  {
    id: 'asteroid500',
    title: { tr: 'Asteroid oyununda 500 puan', en: 'Score 500 in Asteroid Hunter' },
    description: {
      tr: 'Mini arcade oyununda tek seferde 500+ puana ulaş.',
      en: 'Reach 500+ points in a single Asteroid Hunter run.',
    },
    rewardBxc: 25,
    rewardCapsules: 1,
  },
  {
    id: 'vote',
    title: { tr: 'Yol haritasında oy ver', en: 'Upvote a Roadmap item' },
    description: {
      tr: 'Gelecek planlarından bir özelliğe destek oyu ver.',
      en: 'Cast a vote on any upcoming feature in the roadmap.',
    },
    rewardBxc: 20,
    rewardCapsules: 0,
  },
];

export const CAPSULE_PRICES = {
  singularity: 340,
} as const;

export function getCosmeticById(id: string): CosmeticItem | undefined {
  return COSMETIC_ITEMS.find((item) => item.id === id);
}

export function getThemeMetaByMode(mode: CosmicThemeMode): CosmeticItem {
  return (
    COSMETIC_ITEMS.find((item) => item.category === 'theme' && item.value === mode) ??
    COSMETIC_ITEMS[0]
  );
}

/**
 * Deterministic hourly market price fluctuation (-15% to +22%) + 8-point series
 * Fixed-price signature items (e.g. 44 BXC Clean Mouse, 1000 BXC Nur-u İlahi) stay exact.
 */
export function getMarketQuote(
  item: CosmeticItem,
  nowMs = Date.now()
): { price: number; sellPrice: number; deltaPct: number; series: number[] } {
  if (item.basePrice <= 0) {
    return { price: 0, sellPrice: 0, deltaPct: 0, series: [0, 0, 0, 0, 0, 0, 0, 0] };
  }
  if (item.fixedPrice) {
    const sellRatio = RARITY_META[item.rarity].sellRatio;
    return {
      price: item.basePrice,
      sellPrice: Math.max(10, Math.round(item.basePrice * sellRatio)),
      deltaPct: 0,
      series: Array(8).fill(item.basePrice),
    };
  }
  const hourBucket = Math.floor(nowMs / 3_600_000);
  const hash = (seed: number) => {
    let x = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b);
    x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
    return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
  };
  let itemSeed = 0;
  for (let i = 0; i < item.id.length; i++) {
    itemSeed = (itemSeed * 31 + item.id.charCodeAt(i)) | 0;
  }

  const series: number[] = [];
  for (let offset = 7; offset >= 0; offset--) {
    const r = hash(itemSeed ^ ((hourBucket - offset) * 2654435761));
    const pct = -0.15 + r * 0.37;
    series.push(Math.max(40, Math.round(item.basePrice * (1 + pct))));
  }

  const currentPrice = series[series.length - 1];
  const deltaPct = Math.round(((currentPrice - item.basePrice) / item.basePrice) * 100);
  const sellRatio = RARITY_META[item.rarity].sellRatio;
  const sellPrice = Math.max(10, Math.round(currentPrice * sellRatio));

  return { price: currentPrice, sellPrice, deltaPct, series };
}

export type CapsuleReward =
  | { kind: 'coins'; amount: number; rarity: Rarity }
  | { kind: 'item'; item: CosmeticItem };

/**
 * Rebalanced slower progression capsule drop roll:
 * - Standard capsules: ~86% BXC coin bundle (12-65 BXC), ~14% cosmetic/3D object
 * - Elite (Singularity) capsules: ~78% BXC coin bundle (35-145 BXC), ~22% rare+ cosmetic/3D object
 * - Divine (Nur-u İlahi) and BURXK Premium exclusives NEVER drop from capsules.
 */
export function rollCapsuleReward(tier: 'standard' | 'elite'): CapsuleReward {
  const itemChance = tier === 'elite' ? 0.22 : 0.14;
  const isItemDrop = Math.random() < itemChance;

  if (!isItemDrop) {
    const r = Math.random();
    if (tier === 'elite') {
      if (r < 0.06) return { kind: 'coins', amount: 115 + Math.floor(Math.random() * 31), rarity: 'mythic' };
      if (r < 0.25) return { kind: 'coins', amount: 75 + Math.floor(Math.random() * 31), rarity: 'epic' };
      if (r < 0.65) return { kind: 'coins', amount: 50 + Math.floor(Math.random() * 21), rarity: 'rare' };
      return { kind: 'coins', amount: 35 + Math.floor(Math.random() * 16), rarity: 'common' };
    }
    if (r < 0.03) return { kind: 'coins', amount: 52 + Math.floor(Math.random() * 16), rarity: 'mythic' };
    if (r < 0.15) return { kind: 'coins', amount: 32 + Math.floor(Math.random() * 16), rarity: 'epic' };
    if (r < 0.48) return { kind: 'coins', amount: 20 + Math.floor(Math.random() * 11), rarity: 'rare' };
    return { kind: 'coins', amount: 12 + Math.floor(Math.random() * 8), rarity: 'common' };
  }

  const pool = COSMETIC_ITEMS.filter(
    (item) =>
      !item.shardExclusive &&
      !item.premiumExclusive &&
      !item.isDefault &&
      item.rarity !== 'divine' &&
      item.rarity !== 'premium'
  );
  const weights = {
    common: tier === 'elite' ? RARITY_META.common.dropWeightElite : RARITY_META.common.dropWeightStandard,
    rare: tier === 'elite' ? RARITY_META.rare.dropWeightElite : RARITY_META.rare.dropWeightStandard,
    epic: tier === 'elite' ? RARITY_META.epic.dropWeightElite : RARITY_META.epic.dropWeightStandard,
    mythic: tier === 'elite' ? RARITY_META.mythic.dropWeightElite : RARITY_META.mythic.dropWeightStandard,
  };

  const total = weights.common + weights.rare + weights.epic + weights.mythic;
  let roll = Math.random() * total;
  let chosenRarity: Rarity = 'rare';
  for (const r of ['common', 'rare', 'epic', 'mythic'] as Array<'common' | 'rare' | 'epic' | 'mythic'>) {
    roll -= weights[r];
    if (roll <= 0) {
      chosenRarity = r;
      break;
    }
  }

  const candidates = pool.filter((item) => item.rarity === chosenRarity);
  const chosen =
    candidates.length > 0
      ? candidates[Math.floor(Math.random() * candidates.length)]
      : pool[Math.floor(Math.random() * pool.length)];

  return { kind: 'item', item: chosen };
}
