import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import {
  ArrowDown,
  ArrowUpRight,
  Bot,
  Box,
  Command,
  Copy,
  Eye,
  Gamepad2,
  GitCompareArrows,
  Heart,
  Image as ImageIcon,
  Link2,
  Lock,
  QrCode,
  Rocket,
  Search,
  ShoppingBag,
  Terminal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CHANGELOG_ENTRIES,
  COPY,
  DEFAULT_COSMIC_SETTINGS,
  DEFAULT_ROADMAP,
  HERO_IMAGE,
  PROJECTS,
  SOCIAL_LINKS,
  type CosmicSettings,
  type CosmicThemeMode,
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
import { CommandPalette } from './components/CommandPalette';
import { BurxkTerminal } from './components/BurxkTerminal';
import { AsteroidGameModal } from './components/AsteroidGameModal';
import { ShareModal } from './components/ShareModal';
import { CompareModal } from './components/CompareModal';
import { RoadmapSection } from './components/RoadmapSection';
import { FpsHud } from './components/FpsHud';
import { CustomCursor } from './components/CustomCursor';
import { DataShard } from './components/DataShard';
import { MarketplaceView } from './components/MarketplaceView';
import { CapsuleOpener3D } from './components/CapsuleOpener3D';
import { ProfileModal, type AuthUserProfile } from './components/ProfileModal';
import { BurxkArenaModal } from './components/BurxkArenaModal';
import { HadithBanner } from './components/HadithBanner';
import {
  AuroraCursorField,
  HorizonDivider,
  MagneticWrap,
  QuantumRippleLayer,
  ScanlineOverlay,
  ScrambleText,
  ScrollLaser,
  StardustTrailCanvas,
  WarpBootOverlay,
} from './components/SpaceEffects';
import { Toast } from './components/Toast';
import {
  loadAudioSettings,
  saveAudioSettings,
  soundEngine,
  type AudioSettings,
} from './utils/soundEngine';
import {
  ALL_ACHIEVEMENTS,
  loadAchievements,
  recordThemeVisit,
  unlockAchievement,
  type AchievementId,
  type AchievementState,
} from './utils/achievements';
import {
  BURXK_PREMIUM_ITEM_IDS,
  BURXK_PREMIUM_PRICE,
  CAPSULE_PRICES,
  COSMETIC_ITEMS,
  DAILY_MISSIONS,
  DATA_SHARDS,
  getCosmeticById,
  getMarketQuote,
  getThemeMetaByMode,
  rollCapsuleReward,
  type CapsuleReward,
  type CosmeticCategory,
  type CosmeticItem,
} from './data/cosmetics';
import {
  DAILY_CAPSULE_COOLDOWN_MS,
  addInventoryItem,
  equipVaultItem,
  getEquippedValues,
  loadVault,
  normalizeVault,
  removeInventoryItem,
  saveVault,
  type CapsuleType,
  type MissionId,
  type VaultState,
} from './utils/vaultStore';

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

type CategoryFilter = ProjectCategory | 'favorites';
type SortMode = 'featured' | 'name' | 'latest' | 'favorites';
type MarketViewTab = 'all' | CosmeticCategory | 'capsules' | 'inventory' | 'trade';

const STORAGE_LANG_KEY = 'burxk_lang';
const STORAGE_COSMIC_KEY = 'burxk_cosmic_settings';
const STORAGE_FAV_KEY = 'burxk_favorites_v1';
const STORAGE_VOTED_KEY = 'burxk_roadmap_votes_v1';
const STORAGE_DEVICE_TOKEN_KEY = 'burxk_device_token_v1';

function getOrCreateDeviceToken(): string {
  try {
    const existing = localStorage.getItem(STORAGE_DEVICE_TOKEN_KEY);
    if (existing && existing.length >= 24) return existing;
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    const token = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(STORAGE_DEVICE_TOKEN_KEY, token);
    return token;
  } catch {
    return `dev_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  }
}

const FALLBACK_STORE: StorePayload = {
  projects: PROJECTS,
  changelog: CHANGELOG_ENTRIES,
  roadmap: DEFAULT_ROADMAP,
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
      const validThemes = COSMETIC_ITEMS.filter((i) => i.category === 'theme').map(
        (i) => i.value as CosmicThemeMode
      );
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
        themeMode: validThemes.includes(parsed.themeMode as CosmicThemeMode)
          ? (parsed.themeMode as CosmicThemeMode)
          : DEFAULT_COSMIC_SETTINGS.themeMode,
      };
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_COSMIC_SETTINGS;
}

function loadStringArray(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

async function copyTextSafely(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // fall through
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
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(loadAudioSettings);
  const [achievements, setAchievements] = useState<AchievementState>(loadAchievements);
  const [vault, setVault] = useState<VaultState>(loadVault);
  const [marketplaceOpen, setMarketplaceOpen] = useState(false);
  const [arenaOpen, setArenaOpen] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return window.location.hash === '#arena' || params.get('embed') === 'arena';
    } catch {
      return false;
    }
  });
  const [marketplaceTab, setMarketplaceTab] = useState<MarketViewTab>('all');
  const [previewThemeId, setPreviewThemeId] = useState<CosmicThemeMode | null>(null);
  const [previewSecondsLeft, setPreviewSecondsLeft] = useState(0);
  const [capsuleLaunch, setCapsuleLaunch] = useState<{
    tier: 'standard' | 'elite';
    label: string;
    reward: CapsuleReward;
  } | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUserProfile | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [deviceToken] = useState<string>(() => getOrCreateDeviceToken());
  const [store, setStore] = useState<StorePayload>(FALLBACK_STORE);

  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('featured');
  const [favorites, setFavorites] = useState<string[]>(() => loadStringArray(STORAGE_FAV_KEY));
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [votedIds, setVotedIds] = useState<string[]>(() => loadStringArray(STORAGE_VOTED_KEY));

  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);
  const [shareTarget, setShareTarget] = useState<{ title: string; url: string } | null>(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const [adminOpen, setAdminOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteTab, setPaletteTab] = useState<'commands' | 'achievements'>('commands');
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [gameOpen, setGameOpen] = useState(false);
  const [hudVisible, setHudVisible] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [bootVisible, setBootVisible] = useState(() => {
    try {
      return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  });

  const [heroMode, setHeroMode] = useState<'3d' | 'image'>('3d');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<string>('projects');
  const [heroImageError, setHeroImageError] = useState(false);
  const [warpSignal, setWarpSignal] = useState(0);
  const [scanKey, setScanKey] = useState(0);
  const [changelogProgress, setChangelogProgress] = useState(0.2);

  const toastTimerRef = useRef<number | null>(null);
  const changelogRef = useRef<HTMLDivElement | null>(null);
  const deepLinkHandledRef = useRef(false);
  const skipNextCloudSyncRef = useRef(false);
  const syncTimerRef = useRef<number | null>(null);

  const t = COPY[lang];
  const equipped = useMemo(() => getEquippedValues(vault), [vault]);
  const effectiveThemeMode: CosmicThemeMode = previewThemeId ?? equipped.themeMode;
  const activeThemeMeta = useMemo(
    () => getThemeMetaByMode(effectiveThemeMode),
    [effectiveThemeMode]
  );
  const activeObject3dMeta = useMemo(
    () =>
      getCosmeticById(`obj-${equipped.object3d}`) ??
      COSMETIC_ITEMS.find((i) => i.category === 'object3d' && i.value === equipped.object3d),
    [equipped.object3d]
  );
  const previewThemeMeta = useMemo(
    () => (previewThemeId ? getThemeMetaByMode(previewThemeId) : null),
    [previewThemeId]
  );
  const glowStrength = cosmicSettings.glowIntensity / 75;
  const heroTitleStyle = useMemo(
    () =>
      activeThemeMeta.isLight
        ? {
            backgroundImage: `linear-gradient(110deg, #0f172a 0%, #1e293b 48%, ${activeThemeMeta.accent} 100%)`,
          }
        : {
            backgroundImage: `linear-gradient(110deg, #f8fafc 0%, ${activeThemeMeta.secondaryAccent} 50%, ${activeThemeMeta.accent} 100%)`,
          },
    [activeThemeMeta]
  );

  // Sync active theme & surface style onto document root so portals/scrollbars follow too
  useEffect(() => {
    document.documentElement.dataset.cosmicTheme = effectiveThemeMode;
    document.documentElement.dataset.surface = activeThemeMeta.surfaceStyle ?? 'glass';
  }, [effectiveThemeMode, activeThemeMeta.surfaceStyle]);

  // 10-second full-site live theme preview countdown
  useEffect(() => {
    if (!previewThemeId) return;
    const timer = window.setInterval(() => {
      setPreviewSecondsLeft((prev) => {
        if (prev <= 1) {
          setPreviewThemeId(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [previewThemeId]);

  const showToast = useCallback((message: string) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToastMessage(message);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  }, []);

  const triggerUnlock = useCallback(
    (id: AchievementId) => {
      setAchievements((prev) => {
        const res = unlockAchievement(prev, id);
        if (res.newlyUnlocked) {
          soundEngine.playAchievement();
          const meta = COPY[lang].achievements.items[id];
          showToast(`${COPY[lang].achievements.unlockedToast}: ${meta.title}`);
        }
        return res.state;
      });
    },
    [lang, showToast]
  );

  // Persist vault state locally
  useEffect(() => {
    saveVault(vault);
  }, [vault]);

  const handleCompleteMission = useCallback(
    (missionId: MissionId) => {
      setVault((prev) => {
        if (prev.missionsCompleted.includes(missionId)) return prev;
        soundEngine.playAchievement();
        showToast(
          lang === 'tr'
            ? 'Görev tamamlandı! Ödülünü Pazaryeri → Kapsüller sekmesinden alabilirsin.'
            : 'Mission complete! Claim your reward in Marketplace → Capsules.'
        );
        return {
          ...prev,
          missionsCompleted: [...prev.missionsCompleted, missionId],
          updatedAt: Date.now(),
        };
      });
    },
    [lang, showToast]
  );

  const handleCollectShard = useCallback(
    (shardId: string): boolean => {
      let foundNew = false;
      setVault((prev) => {
        if (prev.shardsFound.includes(shardId)) return prev;
        foundNew = true;
        const nextShards = [...prev.shardsFound, shardId];
        let next: VaultState = {
          ...prev,
          bxc: prev.bxc + 20,
          shardsFound: nextShards,
          updatedAt: Date.now(),
        };

        if (nextShards.length >= DATA_SHARDS.length && !next.inventory['theme-obsidian-gold']) {
          next = addInventoryItem(next, 'theme-obsidian-gold');
          soundEngine.playReveal('mythic');
          showToast(
            lang === 'tr'
              ? '7/7 Veri Parçacığı! Efsanevi "Obsidyen Altın" teması açıldı!'
              : '7/7 Data Shards! Mythic "Obsidian Gold" theme unlocked!'
          );
        } else {
          soundEngine.playCrystal();
          showToast(
            lang === 'tr'
              ? `Veri Parçacığı (${nextShards.length}/${DATA_SHARDS.length}) · +20 BXC!`
              : `Data Shard (${nextShards.length}/${DATA_SHARDS.length}) · +20 BXC!`
          );
        }
        return next;
      });
      return foundNew;
    },
    [lang, showToast]
  );

  const handleEquipItem = useCallback(
    (item: CosmeticItem) => {
      setVault((prev) => equipVaultItem(prev, item.id));
      if (item.category === 'theme') {
        setPreviewThemeId(null);
        setPreviewSecondsLeft(0);
        const mode = item.value as CosmicThemeMode;
        setCosmicSettings((prev) => ({ ...prev, themeMode: mode }));
        setAchievements((prev) => {
          const res = recordThemeVisit(prev, mode);
          if (res.newlyUnlocked) {
            soundEngine.playAchievement();
            const meta = COPY[lang].achievements.items.theme;
            showToast(`${COPY[lang].achievements.unlockedToast}: ${meta.title}`);
          }
          return res.state;
        });
      }
      soundEngine.playClick();
      showToast(
        lang === 'tr'
          ? `${item.name.tr} kuşanıldı!`
          : `Equipped ${item.name.en}!`
      );
    },
    [lang, showToast]
  );

  const handleOpenMarketplace = useCallback((tab: MarketViewTab | 'market' = 'all') => {
    soundEngine.playModal();
    setPreviewThemeId(null);
    setPreviewSecondsLeft(0);
    setMarketplaceTab(tab === 'market' ? 'all' : tab);
    setMarketplaceOpen(true);
  }, []);

  const handleOpenArena = useCallback(() => {
    soundEngine.playWarp();
    setMarketplaceOpen(false);
    setPaletteOpen(false);
    setTerminalOpen(false);
    setArenaOpen(true);
  }, []);

  const handleBuyItem = useCallback(
    (item: CosmeticItem, price: number) => {
      if ((vault.inventory[item.id] ?? 0) > 0) {
        handleEquipItem(item);
        return;
      }
      if (vault.bxc < price) {
        showToast(
          lang === 'tr'
            ? `Yetersiz bakiye! ${price.toLocaleString()} BXC gerekli.`
            : `Insufficient balance! ${price.toLocaleString()} BXC needed.`
        );
        return;
      }
      setVault((prev) => {
        if (prev.bxc < price) return prev;
        let next = addInventoryItem({ ...prev, bxc: prev.bxc - price }, item.id);
        next = equipVaultItem(next, item.id);
        return next;
      });
      if (item.category === 'theme') {
        setPreviewThemeId(null);
        setPreviewSecondsLeft(0);
        setCosmicSettings((prev) => ({ ...prev, themeMode: item.value as CosmicThemeMode }));
        setAchievements((prev) => {
          const res = recordThemeVisit(prev, item.value as CosmicThemeMode);
          return res.state;
        });
      }
      soundEngine.playCoin();
      if (item.category === 'object3d') {
        showToast(
          lang === 'tr'
            ? `Gizem çözüldü: "${item.name.tr}" Hero ve 3D Lab'da aktif!`
            : `Mystery unlocked: "${item.name.en}" is now active in Hero & 3D Lab!`
        );
      } else {
        showToast(
          lang === 'tr'
            ? `${item.name.tr} satın alındı ve kuşanıldı (-◈${price.toLocaleString()})`
            : `Purchased & equipped ${item.name.en} (-◈${price.toLocaleString()})`
        );
      }
    },
    [vault.bxc, vault.inventory, handleEquipItem, lang, showToast]
  );

  const handleBuyPremium = useCallback(() => {
    if (vault.premiumUnlocked) return;
    if (vault.bxc < BURXK_PREMIUM_PRICE) {
      showToast(
        lang === 'tr'
          ? `BURXK Premium için ${BURXK_PREMIUM_PRICE.toLocaleString()} BXC gerekli.`
          : `${BURXK_PREMIUM_PRICE.toLocaleString()} BXC required for BURXK Premium.`
      );
      return;
    }
    setVault((prev) => {
      if (prev.premiumUnlocked || prev.bxc < BURXK_PREMIUM_PRICE) return prev;
      let next: VaultState = {
        ...prev,
        bxc: prev.bxc - BURXK_PREMIUM_PRICE,
        premiumUnlocked: true,
        updatedAt: Date.now(),
      };
      for (const id of BURXK_PREMIUM_ITEM_IDS) {
        next = addInventoryItem(next, id);
        next = equipVaultItem(next, id);
      }
      return next;
    });
    setPreviewThemeId(null);
    setPreviewSecondsLeft(0);
    setCosmicSettings((prev) => ({ ...prev, themeMode: 'burxk-obsidian' }));
    soundEngine.playReveal('mythic');
    showToast(
      lang === 'tr'
        ? 'BURXK Premium açıldı! 4 özel efekt envanterine eklendi ve kuşanıldı!'
        : 'BURXK Premium unlocked! All 4 exclusives added and equipped!'
    );
  }, [vault.bxc, vault.premiumUnlocked, lang, showToast]);

  const handleSellItem = useCallback(
    (item: CosmeticItem, sellPrice: number) => {
      const qty = vault.inventory[item.id] ?? 0;
      if (qty <= 0 || item.isDefault) return;
      setVault((prev) => {
        const currentQty = prev.inventory[item.id] ?? 0;
        if (currentQty <= 0) return prev;
        const next = removeInventoryItem(prev, item.id);
        return {
          ...next,
          bxc: next.bxc + sellPrice,
          updatedAt: Date.now(),
        };
      });
      if (item.category === 'theme' && equipped.themeMode === item.value) {
        setCosmicSettings((prev) => ({ ...prev, themeMode: 'deep-space' }));
      }
      soundEngine.playCoin();
      showToast(
        lang === 'tr'
          ? `${item.name.tr} satıldı (+◈${sellPrice.toLocaleString()})`
          : `Sold ${item.name.en} (+◈${sellPrice.toLocaleString()})`
      );
    },
    [vault.inventory, equipped.themeMode, lang, showToast]
  );

  const handlePreviewTheme = useCallback(
    (themeMode: CosmicThemeMode) => {
      const meta = getThemeMetaByMode(themeMode);
      soundEngine.playClick();
      setMarketplaceOpen(false);
      setPreviewThemeId(themeMode);
      setPreviewSecondsLeft(10);
      showToast(
        lang === 'tr'
          ? `${meta.name.tr} 10 saniye canlı önizlemede!`
          : `Previewing ${meta.name.en} live for 10 seconds!`
      );
    },
    [lang, showToast]
  );

  const handleBuyPreviewedTheme = useCallback(() => {
    if (!previewThemeId) return;
    const item = getThemeMetaByMode(previewThemeId);
    const quote = getMarketQuote(item);
    if ((vault.inventory[item.id] ?? 0) > 0) {
      handleEquipItem(item);
      return;
    }
    if (vault.bxc < quote.price) {
      setPreviewThemeId(null);
      setPreviewSecondsLeft(0);
      setMarketplaceTab('theme');
      setMarketplaceOpen(true);
      showToast(
        lang === 'tr'
          ? `Yetersiz bakiye! ${quote.price.toLocaleString()} BXC gerekli.`
          : `Insufficient balance! ${quote.price.toLocaleString()} BXC needed.`
      );
      return;
    }
    handleBuyItem(item, quote.price);
  }, [previewThemeId, vault.bxc, vault.inventory, handleBuyItem, handleEquipItem, lang, showToast]);

  const handleBuySingularityCapsule = useCallback(() => {
    const price = CAPSULE_PRICES.singularity;
    if (vault.bxc < price) {
      showToast(
        lang === 'tr'
          ? `Yetersiz bakiye! ${price} BXC gerekli.`
          : `Insufficient balance! ${price} BXC needed.`
      );
      return;
    }
    setVault((prev) =>
      prev.bxc < price
        ? prev
        : {
            ...prev,
            bxc: prev.bxc - price,
            capsules: {
              ...prev.capsules,
              singularity: prev.capsules.singularity + 1,
            },
            updatedAt: Date.now(),
          }
    );
    soundEngine.playCoin();
    showToast(
      lang === 'tr'
        ? '1x Galaktik Elit Kapsül envantere eklendi!'
        : '1x Galactic Elite Capsule added!'
    );
  }, [vault.bxc, lang, showToast]);

  const handleOpenCapsule = useCallback(
    (type: CapsuleType) => {
      const now = Date.now();
      if (type === 'daily') {
        const last = vault.lastDailyClaimAt ?? 0;
        if (now - last < DAILY_CAPSULE_COOLDOWN_MS) {
          showToast(
            lang === 'tr'
              ? 'Günlük kapsül henüz hazır değil.'
              : 'Daily capsule is not ready yet.'
          );
          return;
        }
      } else if (vault.capsules[type] <= 0) {
        showToast(
          lang === 'tr'
            ? 'Bu kapsülden kalmadı.'
            : 'No capsules of this type left.'
        );
        return;
      }

      const tier: 'standard' | 'elite' = type === 'singularity' ? 'elite' : 'standard';
      const reward = rollCapsuleReward(tier);
      const labelMap: Record<CapsuleType, Record<Language, string>> = {
        welcome: { tr: 'Hoş Geldin Kapsülü', en: 'Welcome Capsule' },
        daily: { tr: 'Günlük Kozmik Kapsül', en: 'Daily Cosmic Capsule' },
        mission: { tr: 'Görev & Keşif Kapsülü', en: 'Mission & Shard Capsule' },
        singularity: { tr: 'Galaktik Elit Kapsül', en: 'Galactic Elite Capsule' },
      };

      setVault((prev) => {
        let next: VaultState = {
          ...prev,
          lastDailyClaimAt: type === 'daily' ? now : prev.lastDailyClaimAt,
          capsules:
            type === 'daily'
              ? prev.capsules
              : {
                  ...prev.capsules,
                  [type]: Math.max(0, prev.capsules[type] - 1),
                },
          updatedAt: now,
        };
        if (reward.kind === 'coins') {
          next = { ...next, bxc: next.bxc + reward.amount };
        } else {
          next = addInventoryItem(next, reward.item.id);
        }
        return next;
      });

      setCapsuleLaunch({
        tier,
        label: labelMap[type][lang],
        reward,
      });
    },
    [vault.lastDailyClaimAt, vault.capsules, lang, showToast]
  );

  const handleClaimMission = useCallback(
    (missionId: MissionId) => {
      const def = DAILY_MISSIONS.find((m) => m.id === missionId);
      if (!def) return;
      if (
        !vault.missionsCompleted.includes(missionId) ||
        vault.missionsClaimed.includes(missionId)
      ) {
        return;
      }
      setVault((prev) => ({
        ...prev,
        bxc: prev.bxc + def.rewardBxc,
        capsules: {
          ...prev.capsules,
          mission: prev.capsules.mission + def.rewardCapsules,
        },
        missionsClaimed: [...prev.missionsClaimed, missionId],
        updatedAt: Date.now(),
      }));
      soundEngine.playCoin();
      showToast(
        lang === 'tr'
          ? `Görev ödülü: +◈${def.rewardBxc} & +${def.rewardCapsules} Kapsül!`
          : `Mission reward: +◈${def.rewardBxc} & +${def.rewardCapsules} Capsule!`
      );
    },
    [vault.missionsCompleted, vault.missionsClaimed, lang, showToast]
  );

  const handleAuthSuccess = useCallback(
    (token: string, user: AuthUserProfile, mergeVault = true) => {
      setAuthToken(token);
      setAuthUser(user);
      if (mergeVault && user.vault) {
        const cloudVault = normalizeVault(user.vault);
        setVault((local) => {
          if (cloudVault.updatedAt >= local.updatedAt) {
            skipNextCloudSyncRef.current = true;
            return cloudVault;
          }
          return local;
        });
      }
      soundEngine.playAchievement();
      showToast(
        lang === 'tr' ? `Hoş geldin, @${user.username}!` : `Welcome back, @${user.username}!`
      );
    },
    [lang, showToast]
  );

  // Restore permanent HttpOnly cookie session on page load until explicit logout
  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/me', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { user?: AuthUserProfile } | null) => {
        if (cancelled || !data?.user) return;
        setAuthUser(data.user);
        if (data.user.vault) {
          const cloudVault = normalizeVault(data.user.vault);
          setVault((local) => {
            if (cloudVault.updatedAt >= local.updatedAt) {
              skipNextCloudSyncRef.current = true;
              return cloudVault;
            }
            return local;
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const handleLogout = useCallback(() => {
    fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'X-Requested-With': 'fetch',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
    }).catch(() => {});
    setAuthToken(null);
    setAuthUser(null);
    showToast(lang === 'tr' ? 'Hesaptan çıkış yapıldı.' : 'Signed out.');
  }, [authToken, lang, showToast]);

  const handleSyncVaultCloud = useCallback(async (): Promise<boolean> => {
    if (!authUser && !authToken) return false;
    try {
      const res = await fetch('/api/auth/sync', {
        method: 'PUT',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'fetch',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({ vault }),
      });
      if (!res.ok) return false;
      const data = (await res.json()) as { user?: AuthUserProfile };
      if (data.user) setAuthUser(data.user);
      return true;
    } catch {
      return false;
    }
  }, [authUser, authToken, vault]);

  const handleVaultAdoptedFromTrade = useCallback((rawVault: Record<string, unknown>) => {
    skipNextCloudSyncRef.current = true;
    const normalized = normalizeVault(rawVault);
    setVault(normalized);
    const nextEquipped = getEquippedValues(normalized);
    setCosmicSettings((prev) =>
      prev.themeMode === nextEquipped.themeMode
        ? prev
        : { ...prev, themeMode: nextEquipped.themeMode }
    );
  }, []);

  // Automatically sync vault changes to cloud (debounced) so trade inventory stays fresh
  useEffect(() => {
    if (!authUser && !authToken) return;
    if (skipNextCloudSyncRef.current) {
      skipNextCloudSyncRef.current = false;
      return;
    }
    if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(() => {
      void handleSyncVaultCloud();
    }, 1200);
    return () => {
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    };
  }, [vault, authUser, authToken, handleSyncVaultCloud]);

  // Sync audio engine settings & unlock on first user interaction
  useEffect(() => {
    soundEngine.configure(audioSettings);
    saveAudioSettings(audioSettings);
  }, [audioSettings]);

  useEffect(() => {
    const unlockOnce = () => {
      soundEngine.unlock();
      window.removeEventListener('pointerdown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    return () => window.removeEventListener('pointerdown', unlockOnce);
  }, []);

  // Fetch dynamic projects / changelog / roadmap / studio overrides from backend
  useEffect(() => {
    fetch('/api/content')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: StorePayload | null) => {
        if (data && Array.isArray(data.projects)) {
          setStore({
            ...data,
            roadmap: Array.isArray(data.roadmap) ? data.roadmap : DEFAULT_ROADMAP,
          });
        }
      })
      .catch(() => {
        // Keep bundled fallback silently if backend unavailable
      });
  }, []);

  // Deep-link auto-open (#project=<id>)
  useEffect(() => {
    if (deepLinkHandledRef.current) return;
    const match = window.location.hash.match(/^#project=([a-zA-Z0-9_-]+)$/);
    if (!match) return;
    const found = store.projects.find((p) => p.id === match[1]);
    if (found) {
      deepLinkHandledRef.current = true;
      setSelectedProject(found);
    }
  }, [store.projects]);

  // Global keyboard shortcuts (Ctrl+K, Ctrl+`, Ctrl+Shift+A, Escape for Zen)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setAdminOpen(true);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteTab('commands');
        setPaletteOpen((prev) => !prev);
        soundEngine.playModal();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === '`' || e.code === 'Backquote')) {
        e.preventDefault();
        setTerminalOpen((prev) => !prev);
        soundEngine.playModal();
        return;
      }
      if (e.key === 'Escape' && zenMode) {
        setZenMode(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zenMode]);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(STORAGE_LANG_KEY, lang);
    } catch {
      // ignore
    }
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_COSMIC_KEY, JSON.stringify(cosmicSettings));
    } catch {
      // ignore
    }
  }, [cosmicSettings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FAV_KEY, JSON.stringify(favorites));
    } catch {
      // ignore
    }
  }, [favorites]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_VOTED_KEY, JSON.stringify(votedIds));
    } catch {
      // ignore
    }
  }, [votedIds]);

  // Observe visible sections for active navbar underline
  useEffect(() => {
    const sectionIds = ['projects', 'lab', 'roadmap', 'changelog', 'about'];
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

  // Scroll-driven glowing progress rail inside Changelog section
  useEffect(() => {
    const updateRail = () => {
      const el = changelogRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const prog = (vh * 0.65 - rect.top) / Math.max(1, rect.height);
      setChangelogProgress(Math.max(0.08, Math.min(1, prog)));
    };
    updateRail();
    window.addEventListener('scroll', updateRail, { passive: true });
    window.addEventListener('resize', updateRail);
    return () => {
      window.removeEventListener('scroll', updateRail);
      window.removeEventListener('resize', updateRail);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleCopy = useCallback(
    async (value: string, successText: string) => {
      soundEngine.playClick();
      const ok = await copyTextSafely(value);
      if (ok) {
        showToast(successText);
      }
    },
    [showToast]
  );

  const handleCosmicChange = useCallback(
    (next: CosmicSettings) => {
      const themeChanged = next.themeMode !== cosmicSettings.themeMode;
      setCosmicSettings(next);
      if (themeChanged) {
        soundEngine.playClick();
        setAchievements((prev) => {
          const res = recordThemeVisit(prev, next.themeMode);
          if (res.newlyUnlocked) {
            soundEngine.playAchievement();
            const meta = COPY[lang].achievements.items.theme;
            showToast(`${COPY[lang].achievements.unlockedToast}: ${meta.title}`);
          }
          return res.state;
        });
      }
    },
    [cosmicSettings.themeMode, lang, showToast]
  );

  const handleSetTheme = useCallback(
    (theme: CosmicThemeMode) => {
      if (theme !== 'deep-space') {
        handleOpenMarketplace('theme');
        return;
      }
      setPreviewThemeId(null);
      setPreviewSecondsLeft(0);
      setVault((prev) => equipVaultItem(prev, 'theme-deep-space'));
      handleCosmicChange({ ...cosmicSettings, themeMode: 'deep-space' });
    },
    [cosmicSettings, handleCosmicChange, handleOpenMarketplace]
  );

  const handleToggleLang = useCallback(() => {
    soundEngine.playClick();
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
    soundEngine.playScan();
    setScanKey((prev) => prev + 1);
    showToast(COPY[lang].nav.systemScanToast);
    triggerUnlock('radar');
  }, [lang, showToast, triggerUnlock]);

  const handleWarpExplore = useCallback(() => {
    soundEngine.playWarp();
    setWarpSignal((prev) => prev + 1);
    triggerUnlock('warp');
  }, [triggerUnlock]);

  const handleToggleFavorite = useCallback((id: string) => {
    soundEngine.playClick();
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  const handleToggleCompare = useCallback(
    (id: string) => {
      soundEngine.playClick();
      setCompareIds((prev) => {
        if (prev.includes(id)) return prev.filter((item) => item !== id);
        if (prev.length >= 3) {
          showToast(COPY[lang].projects.compareLimit);
          return prev;
        }
        return [...prev, id];
      });
    },
    [lang, showToast]
  );

  const handleShareProject = useCallback((project: ProjectItem) => {
    soundEngine.playModal();
    const base = window.location.href.split('#')[0];
    setShareTarget({
      title: project.title,
      url: `${base}#project=${project.id}`,
    });
  }, []);

  const handleShareHub = useCallback(() => {
    soundEngine.playModal();
    const base = window.location.href.split('#')[0];
    setShareTarget({
      title: 'BURXK Hub',
      url: base,
    });
  }, []);

  const handleRoadmapVote = useCallback(
    async (id: string) => {
      const alreadyVoted = votedIds.includes(id);
      const direction: 'up' | 'down' = alreadyVoted ? 'down' : 'up';
      soundEngine.playVote();
      if (direction === 'up') {
        handleCompleteMission('vote');
      }

      // Optimistic update
      const prevVoted = votedIds;
      const prevRoadmap = store.roadmap;
      setVotedIds((curr) =>
        alreadyVoted ? curr.filter((x) => x !== id) : [...curr, id]
      );
      setStore((curr) => ({
        ...curr,
        roadmap: curr.roadmap.map((item) =>
          item.id === id
            ? {
                ...item,
                votes:
                  direction === 'up'
                    ? item.votes + 1
                    : Math.max(0, item.votes - 1),
              }
            : item
        ),
      }));

      try {
        const res = await fetch('/api/roadmap/vote', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, direction }),
        });
        if (!res.ok) throw new Error('vote failed');
        const updated = (await res.json()) as StorePayload;
        setStore(updated);
      } catch {
        setVotedIds(prevVoted);
        setStore((curr) => ({ ...curr, roadmap: prevRoadmap }));
        showToast(COPY[lang].roadmap.voteError);
      }
    },
    [votedIds, store.roadmap, lang, showToast, handleCompleteMission]
  );

  const handleToggleAmbient = useCallback((enable?: boolean) => {
    setAudioSettings((prev) => ({
      ...prev,
      ambientEnabled: typeof enable === 'boolean' ? enable : !prev.ambientEnabled,
    }));
  }, []);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase(lang === 'tr' ? 'tr' : 'en');
    let list = store.projects.filter((p) => {
      if (activeCategory === 'favorites' && !favorites.includes(p.id)) return false;
      if (
        activeCategory !== 'all' &&
        activeCategory !== 'favorites' &&
        p.category !== activeCategory
      ) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        p.title,
        p.version,
        p.categoryLabel[lang],
        p.shortDescription[lang],
        ...p.tags[lang],
      ]
        .join(' ')
        .toLocaleLowerCase(lang === 'tr' ? 'tr' : 'en');
      return haystack.includes(q);
    });

    if (sortMode === 'name') {
      list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortMode === 'latest') {
      list = [...list].sort((a, b) => b.version.localeCompare(a.version));
    } else if (sortMode === 'favorites') {
      list = [...list].sort(
        (a, b) => Number(favorites.includes(b.id)) - Number(favorites.includes(a.id))
      );
    }
    return list;
  }, [activeCategory, store.projects, searchQuery, sortMode, favorites, lang]);

  const comparedProjects = useMemo(
    () =>
      compareIds
        .map((id) => store.projects.find((p) => p.id === id))
        .filter((p): p is ProjectItem => Boolean(p)),
    [compareIds, store.projects]
  );

  const filterTabs: Array<{ id: CategoryFilter; label: string; count: number }> = [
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
    {
      id: 'favorites',
      label: t.projects.filters.favorites,
      count: favorites.length,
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
      data-cosmic-theme={effectiveThemeMode}
      data-surface={activeThemeMeta.surfaceStyle ?? 'glass'}
      className={`relative min-h-screen transition-colors duration-700 ${
        activeThemeMeta.isLight ? 'text-slate-900' : 'text-slate-100'
      }`}
      style={{ backgroundColor: 'var(--cosmic-bg)' }}
    >
      {/* 10-Second Full-Site Live Theme Preview Bar */}
      {previewThemeId && previewThemeMeta && !marketplaceOpen && (
        <div className="fixed top-20 left-1/2 z-[80] flex -translate-x-1/2 flex-wrap items-center justify-center gap-3 rounded-2xl border border-amber-400/45 bg-[#090d18]/92 px-4 py-2.5 text-xs text-slate-100 shadow-2xl backdrop-blur-xl animate-toast-in keep-light">
          <Eye className="h-4 w-4 text-amber-300 shrink-0" aria-hidden="true" />
          <span className="font-medium">
            {lang === 'tr' ? 'Canlı Önizleme:' : 'Live Preview:'}{' '}
            <strong className="text-white">{previewThemeMeta.name[lang]}</strong>
            <span className="ml-2 font-mono text-amber-300 tabular-nums">
              {previewSecondsLeft}s
            </span>
          </span>
          {(vault.inventory[previewThemeMeta.id] ?? 0) === 0 ? (
            <button
              type="button"
              onClick={handleBuyPreviewedTheme}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-1.5 font-semibold text-white transition hover:brightness-110 cursor-pointer"
            >
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {lang === 'tr' ? 'Satın Al' : 'Buy'} · ◈
                {getMarketQuote(previewThemeMeta).price.toLocaleString()}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleEquipItem(previewThemeMeta)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 font-semibold text-white transition hover:brightness-110 cursor-pointer"
            >
              <span>{lang === 'tr' ? 'Kuşan' : 'Equip'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setPreviewThemeId(null);
              setPreviewSecondsLeft(0);
            }}
            className="rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1.5 font-medium text-slate-200 transition hover:bg-white/[0.12] cursor-pointer"
          >
            {lang === 'tr' ? 'Vazgeç' : 'Cancel'}
          </button>
        </div>
      )}

      {/* Arrival Warp Boot Sequence */}
      <WarpBootOverlay
        visible={bootVisible}
        label={t.boot.label}
        skipLabel={t.boot.skip}
        onDone={() => setBootVisible(false)}
      />

      {/* Scroll Laser Progress Bar with Comet Tip */}
      <ScrollLaser />

      {/* Aurora Cursor Ambient Field */}
      <AuroraCursorField enabled={cosmicSettings.motionEnabled} />

      {/* Custom Desktop Cursor Overlay (auto-disabled on touch) */}
      <CustomCursor skin={equipped.cursorSkin} />

      {/* Stardust / Custom Cursor Trail Canvas (10 effects) */}
      <StardustTrailCanvas
        enabled={cosmicSettings.motionEnabled}
        themeMode={effectiveThemeMode}
        trailMode={equipped.trailEffect}
      />

      {/* Quantum Click Ripple Layer (supports Supernova double-ring) */}
      <QuantumRippleLayer
        themeMode={effectiveThemeMode}
        supernovaShock={equipped.trailEffect === 'supernova-shock'}
      />

      {/* Holographic System Radar Scanline */}
      <ScanlineOverlay scanKey={scanKey} themeMode={effectiveThemeMode} />

      {/* Animated 24-Theme Deep Space & Procedural Engine Canvas */}
      <SpaceBackground
        settings={{ ...cosmicSettings, themeMode: effectiveThemeMode }}
        warpSignal={warpSignal}
        bgEngine={activeThemeMeta.bgEngine}
      />

      {/* Toggleable FPS & Telemetry HUD */}
      <FpsHud
        visible={hudVisible}
        lang={lang}
        starDensity={cosmicSettings.starDensity}
        themeMode={effectiveThemeMode}
        audioActive={audioSettings.ambientEnabled || audioSettings.sfxEnabled}
        onClose={() => setHudVisible(false)}
      />

      {/* Zen Space Mode Restore Pill */}
      {zenMode && (
        <div className="fixed bottom-6 left-1/2 z-[75] flex -translate-x-1/2 items-center gap-3 rounded-full border border-white/15 bg-[#070a14]/82 px-5 py-2.5 text-xs text-slate-200 shadow-2xl backdrop-blur-xl animate-toast-in">
          <span>{t.zen.badge}</span>
          <button
            type="button"
            onClick={() => setZenMode(false)}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 font-semibold text-white transition hover:bg-white/25 cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.zen.exit}</span>
          </button>
        </div>
      )}

      {/* Main UI Layer (smoothly hides during Zen Space Mode) */}
      <div className={`zen-ui-layer ${zenMode ? 'zen-hidden' : ''}`}>
        {/* Fixed Glass Navbar */}
        <Navbar
          lang={lang}
          onToggleLang={handleToggleLang}
          activeSection={activeSection}
          onSystemScan={handleSystemScan}
          onOpenPalette={(tab = 'commands') => {
            soundEngine.playModal();
            setPaletteTab(tab);
            setPaletteOpen(true);
          }}
          unlockedCount={achievements.unlocked.length}
          totalBadges={ALL_ACHIEVEMENTS.length}
          bxc={vault.bxc}
          onOpenVault={() => handleOpenMarketplace('all')}
          onOpenArena={handleOpenArena}
          onOpenProfile={() => {
            soundEngine.playModal();
            setProfileOpen(true);
          }}
          userVerified={Boolean(authUser?.verified)}
          userLoggedIn={Boolean(authUser)}
        />

        <main id="burxk-main" className="relative z-10">
          {studioNotice && (
            <div className="mx-auto max-w-6xl px-5 pt-20 sm:px-6 lg:px-8">
              <div className="rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-center font-mono text-xs text-slate-100 backdrop-blur-xl">
                {studioNotice}
              </div>
            </div>
          )}

          {/* Authenticated rotating Hadith showcase (visible only on Nur-u İlahi theme) */}
          <HadithBanner lang={lang} visible={effectiveThemeMode === 'allah-nur'} />

          {/* 1. HERO SECTION */}
          <section
            className={`mx-auto max-w-6xl px-5 pb-20 sm:px-6 sm:pb-24 lg:px-8 lg:pb-28 ${
              studioNotice || effectiveThemeMode === 'allah-nur'
                ? 'pt-10 sm:pt-12 lg:pt-14'
                : 'pt-28 sm:pt-36 lg:pt-40'
            }`}
          >
            <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="flex flex-col justify-center lg:col-span-7">
                <p className="mb-5 font-mono text-[11.5px] font-medium tracking-[0.14em] text-slate-300/90">
                  {t.hero.badge}
                </p>

                <h1
                  style={heroTitleStyle}
                  className="font-display text-4xl font-bold leading-[1.08] tracking-[-0.025em] sm:text-5xl lg:text-[3.45rem] text-balance bg-clip-text text-transparent animate-shimmer-text"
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
                      className="keep-light inline-flex h-12 items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold text-white transition-all duration-200 active:scale-[0.98] whitespace-nowrap"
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
                      onClick={() => {
                        soundEngine.playModal();
                        setAssistantOpen(true);
                      }}
                      className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/18 bg-white/[0.06] px-5 text-sm font-medium text-white backdrop-blur-xl transition-all duration-200 hover:border-white/35 hover:bg-white/[0.12] active:scale-[0.98] whitespace-nowrap cursor-pointer"
                    >
                      <Bot className="h-4 w-4 text-[var(--accent-c)]" aria-hidden="true" />
                      <span>{store.assistant.name}</span>
                    </button>
                  </MagneticWrap>

                  <MagneticWrap strength={0.2}>
                    <a
                      href={SOCIAL_LINKS.instagram}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/14 bg-white/[0.04] px-5 text-sm font-medium text-slate-100 backdrop-blur-xl transition-all duration-200 hover:border-white/30 hover:bg-white/[0.08] active:scale-[0.98] whitespace-nowrap"
                    >
                      <InstagramIcon className="h-4 w-4 text-slate-200" />
                      <span>{t.hero.handleCta}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    </a>
                  </MagneticWrap>
                </div>
              </div>

              <div className="lg:col-span-5 flex">
                <div
                  onMouseMove={handleSpotlightMove}
                  style={{ ['--glow-strength' as string]: glowStrength }}
                  className="dark-surface glass-spotlight animate-float-slow relative flex min-h-[300px] w-full flex-col overflow-hidden rounded-2xl lg:min-h-[390px]"
                >
                  <div className="absolute top-3.5 right-3.5 z-20 inline-flex items-center gap-1 rounded-lg border border-white/12 bg-black/50 p-1 backdrop-blur-md">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setHeroMode('3d');
                      }}
                      className={`inline-flex h-7 items-center gap-1 rounded-md px-2 font-mono text-[10.5px] transition-colors cursor-pointer ${
                        heroMode === '3d'
                          ? 'bg-[var(--accent-a)] text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Box className="h-3 w-3" aria-hidden="true" />
                      <span>3D</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setHeroMode('image');
                      }}
                      className={`inline-flex h-7 items-center gap-1 rounded-md px-2 font-mono text-[10.5px] transition-colors cursor-pointer ${
                        heroMode === 'image'
                          ? 'bg-[var(--accent-a)] text-white'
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
                        themeMode={effectiveThemeMode}
                        object3d={equipped.object3d}
                        forceDarkBg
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

                  <div className="pointer-events-none absolute inset-x-5 bottom-4 z-10 flex items-center justify-between gap-3 pr-8">
                    <span className="font-mono text-[11px] text-slate-200/90 truncate">
                      {heroMode === '3d'
                        ? activeObject3dMeta
                          ? `${activeObject3dMeta.name[lang]} · ${t.lab.dragHint}`
                          : t.lab.dragHint
                        : t.hero.prismCaption}
                    </span>
                  </div>
                  <DataShard
                    id="shard-hero"
                    collected={vault.shardsFound.includes('shard-hero')}
                    onCollect={handleCollectShard}
                    lang={lang}
                    className="absolute right-3 bottom-3 z-20"
                  />
                </div>
              </div>
            </div>
          </section>

          <HorizonDivider />

          {/* 2. PROJECTS SHOWCASE WITH LIVE SEARCH, SORT, FAVORITES & COMPARE */}
          <section
            id="projects"
            className="mx-auto max-w-6xl px-5 py-20 sm:px-6 sm:py-24 lg:px-8"
          >
            <div className="mb-8 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="mb-2 font-mono text-xs font-medium tracking-[0.1em] text-violet-300/90">
                  {t.projects.kicker}
                </p>
                <h2 className="flex items-center gap-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  <ScrambleText text={t.projects.title} />
                  <DataShard
                    id="shard-projects"
                    collected={vault.shardsFound.includes('shard-projects')}
                    onCollect={handleCollectShard}
                    lang={lang}
                  />
                </h2>
                <p className="mt-2.5 max-w-lg text-sm leading-relaxed text-slate-400 sm:text-[15px]">
                  {t.projects.subtitle}
                </p>
              </div>

              {/* Search + Sort Bar */}
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 sm:w-56 sm:flex-none">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.projects.searchPlaceholder}
                    className="h-9 w-full rounded-xl border border-white/10 bg-white/[0.04] pr-8 pl-9 text-xs text-white placeholder:text-slate-500 backdrop-blur-xl transition focus:border-white/30 focus:bg-white/[0.07] focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label={t.projects.clearSearch}
                      className="absolute top-1/2 right-2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <select
                  aria-label={t.projects.sortLabel}
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as SortMode)}
                  className="h-9 rounded-xl border border-white/10 bg-[#0b0f1b]/90 px-3 font-mono text-[11px] text-slate-200 backdrop-blur-xl focus:border-white/30 focus:outline-none cursor-pointer"
                >
                  <option value="featured">{t.projects.sortOptions.featured}</option>
                  <option value="name">{t.projects.sortOptions.name}</option>
                  <option value="latest">{t.projects.sortOptions.latest}</option>
                  <option value="favorites">{t.projects.sortOptions.favorites}</option>
                </select>
              </div>
            </div>

            {/* Category Filter Tabs */}
            <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label={t.projects.title}
                className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] p-1.5 backdrop-blur-xl"
              >
                {filterTabs.map((tab) => {
                  const isActive = activeCategory === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => {
                        soundEngine.playClick();
                        setActiveCategory(tab.id);
                      }}
                      className={`inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-xs font-medium transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'keep-light bg-gradient-to-r from-[var(--accent-a)] to-[var(--accent-b)] text-white shadow-sm'
                          : 'text-slate-400 hover:bg-white/[0.06] hover:text-slate-100'
                      }`}
                    >
                      {tab.id === 'favorites' && (
                        <Heart className="h-3.5 w-3.5 text-rose-300" aria-hidden="true" />
                      )}
                      <span>{tab.label}</span>
                      <span
                        className={`font-mono text-[10.5px] tabular-nums ${
                          isActive ? 'text-white/90' : 'text-slate-500'
                        }`}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {t.projects.resultCount.replace('{count}', String(filteredProjects.length))}
              </span>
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
                    isFavorite={favorites.includes(project.id)}
                    isCompared={compareIds.includes(project.id)}
                    onInspect={(p) => {
                      soundEngine.playModal();
                      setSelectedProject(p);
                    }}
                    onToggleFavorite={handleToggleFavorite}
                    onToggleCompare={handleToggleCompare}
                    onShare={handleShareProject}
                  />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-12 text-center">
                <p className="text-sm text-slate-400">{t.projects.empty}</p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveCategory('all');
                  }}
                  className="rounded-lg border border-white/15 bg-white/[0.06] px-4 py-1.5 text-xs font-medium text-white hover:bg-white/[0.12] cursor-pointer"
                >
                  {t.projects.clearSearch}
                </button>
              </div>
            )}
          </section>

          <HorizonDivider />

          {/* 3. INTERACTIVE 3D COSMIC VISUAL LAB */}
          <div className="relative">
            <CosmicLabSection
              lang={lang}
              motionEnabled={cosmicSettings.motionEnabled}
              glowStrength={glowStrength}
              themeMode={effectiveThemeMode}
              object3d={equipped.object3d}
              object3dName={activeObject3dMeta?.name[lang]}
              object3dInteraction={activeObject3dMeta?.interactionLabel?.[lang]}
              projects={store.projects}
              onSelectProject={(p) => {
                soundEngine.playModal();
                setSelectedProject(p);
              }}
              onOpenMarketplace={() => handleOpenMarketplace('object3d')}
            />
            <DataShard
              id="shard-lab"
              collected={vault.shardsFound.includes('shard-lab')}
              onCollect={handleCollectShard}
              lang={lang}
              className="absolute right-8 bottom-8 z-20"
            />
          </div>

          <HorizonDivider />

          {/* 4. SERVER-SYNCED STUDIO ROADMAP */}
          <div className="relative">
            <RoadmapSection
              items={store.roadmap ?? DEFAULT_ROADMAP}
              votedIds={votedIds}
              lang={lang}
              glowStrength={glowStrength}
              onVote={handleRoadmapVote}
            />
            <DataShard
              id="shard-roadmap"
              collected={vault.shardsFound.includes('shard-roadmap')}
              onCollect={handleCollectShard}
              lang={lang}
              className="absolute top-12 right-8 z-20"
            />
          </div>

          <HorizonDivider />

          {/* 5. SCROLL-DRIVEN CHANGELOG TIMELINE */}
          <section
            id="changelog"
            className="mx-auto max-w-6xl px-5 py-20 sm:px-6 sm:py-24 lg:px-8"
          >
            <div className="mb-12">
              <p className="mb-2 font-mono text-xs font-medium tracking-[0.1em] text-blue-300/90">
                {t.changelog.kicker}
              </p>
              <h2 className="flex items-center gap-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                <ScrambleText text={t.changelog.title} />
                <DataShard
                  id="shard-changelog"
                  collected={vault.shardsFound.includes('shard-changelog')}
                  onCollect={handleCollectShard}
                  lang={lang}
                />
              </h2>
              <p className="mt-2.5 max-w-lg text-sm leading-relaxed text-slate-400 sm:text-[15px]">
                {t.changelog.subtitle}
              </p>
            </div>

            <div ref={changelogRef} className="relative space-y-5 pl-7 sm:pl-9">
              {/* Background Track */}
              <div
                className="absolute top-3 bottom-3 left-[7px] w-[2px] bg-white/[0.08] sm:left-[9px] overflow-hidden rounded-full"
                aria-hidden="true"
              >
                <div
                  className="h-full w-full origin-top transition-transform duration-150 ease-out"
                  style={{
                    transform: `scaleY(${changelogProgress.toFixed(3)})`,
                    background:
                      'linear-gradient(to bottom, var(--accent-a), var(--accent-b), var(--accent-c))',
                    boxShadow: '0 0 12px rgba(var(--accent-c-rgb), 0.75)',
                  }}
                />
              </div>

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
                        <span className="text-slate-600" aria-hidden="true">·</span>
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
                      className="inline-flex h-9 items-center gap-1.5 self-start rounded-lg border border-white/10 bg-white/[0.03] px-3.5 text-xs font-medium text-slate-200 transition-colors hover:border-white/30 hover:bg-white/[0.08] hover:text-white whitespace-nowrap shrink-0 sm:self-center"
                    >
                      <span>{t.changelog.openLink}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    </a>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <HorizonDivider />

          {/* 6. ABOUT & QUICK SHARE (with QR Code) */}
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
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.05] px-5 text-xs font-semibold text-white transition-all hover:border-white/30 hover:bg-white/[0.1] whitespace-nowrap cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
                      <span>{t.about.copyHandle}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(window.location.href.split('#')[0], t.about.copiedSite)
                      }
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.03] px-5 text-xs font-medium text-slate-200 transition-all hover:border-white/30 hover:bg-white/[0.08] hover:text-white whitespace-nowrap cursor-pointer"
                    >
                      <Link2 className="h-3.5 w-3.5 text-blue-300" aria-hidden="true" />
                      <span>{t.about.copySite}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleShareHub}
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.03] px-5 text-xs font-medium text-slate-200 transition-all hover:border-white/30 hover:bg-white/[0.08] hover:text-white whitespace-nowrap cursor-pointer"
                    >
                      <QrCode className="h-3.5 w-3.5 text-[var(--accent-c)]" aria-hidden="true" />
                      <span>{t.about.shareQr}</span>
                    </button>
                  </div>
                </div>
              </div>
              <DataShard
                id="shard-about"
                collected={vault.shardsFound.includes('shard-about')}
                onCollect={handleCollectShard}
                lang={lang}
                className="absolute left-5 bottom-4 z-20"
              />
            </div>
          </section>
        </main>

        {/* 7. FOOTER */}
        <footer id="burxk-footer" className="relative z-10 border-t border-white/[0.08] bg-[#05060a]/75 backdrop-blur-xl">
          <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
            <div className="space-y-1">
              <p className="font-display text-sm font-semibold text-white">
                {t.footer.tagline}
              </p>
              <p className="font-mono text-xs text-slate-500">
                {SOCIAL_LINKS.instagramHandle} · © {new Date().getFullYear()} BURXK
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playModal();
                  setPaletteTab('commands');
                  setPaletteOpen(true);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-slate-300 transition-colors hover:border-white/30 hover:bg-white/[0.07] hover:text-white cursor-pointer"
              >
                <Command className="h-3.5 w-3.5 text-[var(--accent-c)]" aria-hidden="true" />
                <span>{t.footer.commandPalette}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playModal();
                  setTerminalOpen(true);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-slate-300 transition-colors hover:border-white/30 hover:bg-white/[0.07] hover:text-white cursor-pointer"
              >
                <Terminal className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                <span>{t.footer.terminal}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playModal();
                  setGameOpen(true);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-slate-300 transition-colors hover:border-white/30 hover:bg-white/[0.07] hover:text-white cursor-pointer"
              >
                <Rocket className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                <span>{t.footer.game}</span>
              </button>

              <a
                href={SOCIAL_LINKS.instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-slate-300 transition-colors hover:border-white/30 hover:bg-white/[0.07] hover:text-white"
              >
                <InstagramIcon className="h-3.5 w-3.5 text-violet-300" />
                <span>Instagram</span>
              </a>

              <a
                href={SOCIAL_LINKS.github}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-slate-300 transition-colors hover:border-white/30 hover:bg-white/[0.07] hover:text-white"
              >
                <GitHubIcon className="h-3.5 w-3.5 text-slate-200" />
                <span>GitHub</span>
              </a>

              <a
                href={SOCIAL_LINKS.itch}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs font-medium text-slate-300 transition-colors hover:border-white/30 hover:bg-white/[0.07] hover:text-white"
              >
                <Gamepad2 className="h-3.5 w-3.5 text-blue-300" aria-hidden="true" />
                <span>itch.io</span>
              </a>

              <button
                type="button"
                onClick={() => handleToggleAmbient()}
                aria-label={t.cosmic.ambientLabel}
                title={t.cosmic.ambientLabel}
                className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                  audioSettings.ambientEnabled
                    ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                    : 'border-white/10 bg-white/[0.03] text-slate-400 hover:bg-white/[0.07] hover:text-white'
                }`}
              >
                {audioSettings.ambientEnabled ? (
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setAdminOpen(true)}
                aria-label={t.footer.admin}
                title={t.footer.admin}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.02] text-slate-500 transition-colors hover:border-white/30 hover:bg-white/[0.07] hover:text-white cursor-pointer"
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </footer>

        {/* Floating Compare Tray when 1+ projects selected */}
        {compareIds.length > 0 && (
          <div className="fixed bottom-20 left-1/2 z-[45] flex -translate-x-1/2 items-center gap-3 rounded-2xl border border-white/15 bg-[#090d18]/92 px-4 py-2.5 text-xs shadow-2xl backdrop-blur-xl animate-modal-enter">
            <GitCompareArrows className="h-4 w-4 text-[var(--accent-c)] shrink-0" aria-hidden="true" />
            <span className="font-mono text-slate-200 tabular-nums">
              {t.compare.trayLabel} ({compareIds.length}/3)
            </span>
            <button
              type="button"
              disabled={compareIds.length < 2}
              onClick={() => {
                soundEngine.playModal();
                setCompareOpen(true);
              }}
              className="rounded-lg bg-gradient-to-r from-[var(--accent-a)] to-[var(--accent-b)] px-3 py-1.5 font-semibold text-white transition hover:brightness-110 disabled:opacity-40 cursor-pointer"
            >
              {t.compare.openButton}
            </button>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              {t.compare.clearButton}
            </button>
          </div>
        )}

        {/* Interactive Atmosphere Control Popover */}
        <CosmicControl
          lang={lang}
          settings={{ ...cosmicSettings, themeMode: effectiveThemeMode }}
          audioSettings={audioSettings}
          hudVisible={hudVisible}
          onChange={handleCosmicChange}
          onAudioChange={setAudioSettings}
          onToggleHud={() => setHudVisible((v) => !v)}
          onEnterZen={() => setZenMode(true)}
          onOpenMarketplace={() => handleOpenMarketplace('theme')}
        />
      </div>

      {/* Interactive Project Detail Modal */}
      <ProjectModal
        project={selectedProject}
        lang={lang}
        onClose={() => setSelectedProject(null)}
        onShare={handleShareProject}
      />

      {/* Side-by-side Project Comparison Modal */}
      <CompareModal
        open={compareOpen}
        lang={lang}
        projects={comparedProjects}
        onClose={() => setCompareOpen(false)}
        onRemove={(id) => setCompareIds((prev) => prev.filter((x) => x !== id))}
      />

      {/* QR Code & Direct Link Share Modal */}
      <ShareModal
        open={Boolean(shareTarget)}
        lang={lang}
        title={shareTarget?.title ?? 'BURXK'}
        url={shareTarget?.url ?? window.location.href}
        onClose={() => setShareTarget(null)}
        onCopied={showToast}
      />

      {/* Ctrl+K Command Palette & Explorer Achievements */}
      <CommandPalette
        open={paletteOpen}
        initialTab={paletteTab}
        lang={lang}
        projects={store.projects}
        themeMode={effectiveThemeMode}
        ambientEnabled={audioSettings.ambientEnabled}
        hudVisible={hudVisible}
        achievements={achievements}
        onClose={() => setPaletteOpen(false)}
        onSelectProject={(p) => setSelectedProject(p)}
        onSetTheme={handleSetTheme}
        onToggleLang={handleToggleLang}
        onTriggerWarp={handleWarpExplore}
        onTriggerScan={handleSystemScan}
        onToggleAmbient={() => handleToggleAmbient()}
        onToggleHud={() => setHudVisible((v) => !v)}
        onToggleZen={() => setZenMode((v) => !v)}
        onOpenTerminal={() => setTerminalOpen(true)}
        onOpenGame={() => setGameOpen(true)}
        onOpenAssistant={() => setAssistantOpen(true)}
        onOpenAdmin={() => setAdminOpen(true)}
        onOpenVault={handleOpenMarketplace}
        onOpenArena={handleOpenArena}
        onOpenProfile={() => setProfileOpen(true)}
      />

      {/* Ctrl+` BURXK Command Terminal */}
      <BurxkTerminal
        open={terminalOpen}
        lang={lang}
        projects={store.projects}
        achievements={achievements}
        onClose={() => setTerminalOpen(false)}
        onCommandExecuted={() => triggerUnlock('terminal')}
        onOpenProject={(p) => setSelectedProject(p)}
        onSetTheme={handleSetTheme}
        onSetLang={(next) => setLang(next)}
        onTriggerWarp={handleWarpExplore}
        onTriggerScan={handleSystemScan}
        onToggleAmbient={handleToggleAmbient}
        onToggleZen={() => setZenMode((v) => !v)}
        onToggleHud={() => setHudVisible((v) => !v)}
        onOpenGame={() => setGameOpen(true)}
        onOpenAdmin={() => setAdminOpen(true)}
        onAskAssistant={(prompt) => {
          setPendingPrompt(prompt);
          setAssistantOpen(true);
        }}
        onOpenVault={handleOpenMarketplace}
        onOpenArena={handleOpenArena}
        onOpenProfile={() => setProfileOpen(true)}
        onTerminalScanShard={() => handleCollectShard('shard-terminal')}
        bxc={vault.bxc}
        shardsFoundCount={vault.shardsFound.length}
      />

      {/* Asteroid Hunter Mini Arcade */}
      <AsteroidGameModal
        open={gameOpen}
        lang={lang}
        onClose={() => setGameOpen(false)}
        onScoreReached={(score) => {
          if (score >= 100) triggerUnlock('pilot');
          if (score >= 500) handleCompleteMission('asteroid500');
        }}
      />

      {/* Built-in Burxk Asistan Drawer */}
      <BurxkAssistant
        lang={lang}
        config={store.assistant}
        open={assistantOpen}
        onOpenChange={setAssistantOpen}
        pendingPrompt={pendingPrompt}
        onPromptConsumed={() => setPendingPrompt(null)}
        onFirstChat={() => {
          triggerUnlock('assistant');
          handleCompleteMission('chat');
        }}
      />

      {/* Full-Screen Marketplace, Capsules, Inventory, Themes & BURXK Trade */}
      <MarketplaceView
        open={marketplaceOpen}
        initialTab={marketplaceTab}
        lang={lang}
        vault={vault}
        authUser={authUser}
        authToken={authToken}
        onClose={() => setMarketplaceOpen(false)}
        onBuyItem={handleBuyItem}
        onBuyPremium={handleBuyPremium}
        onSellItem={handleSellItem}
        onEquipItem={handleEquipItem}
        onPreviewTheme={handlePreviewTheme}
        onBuySingularityCapsule={handleBuySingularityCapsule}
        onOpenCapsule={handleOpenCapsule}
        onClaimMission={handleClaimMission}
        onOpenProfile={() => setProfileOpen(true)}
        onSyncVaultBeforeTrade={handleSyncVaultCloud}
        onVaultAdoptedFromTrade={handleVaultAdoptedFromTrade}
        onNotify={showToast}
      />

      {/* Center-Screen Cracking 3D Energy Capsule Animation */}
      {capsuleLaunch && (
        <CapsuleOpener3D
          lang={lang}
          tier={capsuleLaunch.tier}
          label={capsuleLaunch.label}
          reward={capsuleLaunch.reward}
          onEquipNow={(item) => {
            handleEquipItem(item);
            setCapsuleLaunch(null);
          }}
          onClose={() => setCapsuleLaunch(null)}
        />
      )}

      {/* Account & Profile Modal (D1 + 16-char Recovery Code) */}
      <ProfileModal
        open={profileOpen}
        lang={lang}
        vault={vault}
        authUser={authUser}
        authToken={authToken}
        deviceToken={deviceToken}
        onAuthSuccess={handleAuthSuccess}
        onLogout={handleLogout}
        onSyncNow={handleSyncVaultCloud}
        onOpenTrade={() => {
          setProfileOpen(false);
          handleOpenMarketplace('trade');
        }}
        onClose={() => setProfileOpen(false)}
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

      {/* Full-Screen 3D Multiplayer BURXK Arena */}
      <BurxkArenaModal
        open={arenaOpen}
        lang={lang}
        authUser={authUser}
        authToken={authToken}
        bxc={vault.bxc}
        onClose={() => setArenaOpen(false)}
        onOpenProfile={() => {
          setArenaOpen(false);
          setProfileOpen(true);
        }}
        onVaultAdoptedFromArena={handleVaultAdoptedFromTrade}
        onNotify={showToast}
      />

      {/* Floating Clipboard / Status Toast */}
      <Toast message={toastMessage} />
    </div>
  );
}
