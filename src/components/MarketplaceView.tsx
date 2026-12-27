import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Box,
  Check,
  Clock,
  Coins,
  Crown,
  Eye,
  Lock,
  MousePointer2,
  Package,
  Palette,
  Search,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  BURXK_PREMIUM_ITEM_IDS,
  BURXK_PREMIUM_PRICE,
  CAPSULE_PRICES,
  COSMETIC_ITEMS,
  DAILY_MISSIONS,
  DATA_SHARDS,
  RARITY_META,
  RARITY_ORDER,
  getCosmeticById,
  getMarketQuote,
  type CosmeticCategory,
  type CosmeticItem,
  type Rarity,
} from '../data/cosmetics';
import type { CosmicThemeMode, Language } from '../data/content';
import {
  DAILY_CAPSULE_COOLDOWN_MS,
  type CapsuleType,
  type MissionId,
  type VaultState,
} from '../utils/vaultStore';
import { ThemeMiniPreview } from './ThemeMiniPreview';
import { ItemPreviewModal } from './ItemPreviewModal';
import { TradeCenter } from './TradeCenter';
import type { AuthUserProfile } from './ProfileModal';

type MarketTab = 'all' | CosmeticCategory | 'capsules' | 'inventory' | 'trade';
type SortMode = 'rarity' | 'price-asc' | 'price-desc';

interface MarketplaceViewProps {
  open: boolean;
  initialTab?: MarketTab;
  lang: Language;
  vault: VaultState;
  authUser: AuthUserProfile | null;
  authToken: string | null;
  onClose: () => void;
  onBuyItem: (item: CosmeticItem, price: number) => void;
  onBuyPremium: () => void;
  onSellItem: (item: CosmeticItem, sellPrice: number) => void;
  onEquipItem: (item: CosmeticItem) => void;
  onPreviewTheme: (themeMode: CosmicThemeMode) => void;
  onBuySingularityCapsule: () => void;
  onOpenCapsule: (type: CapsuleType) => void;
  onClaimMission: (missionId: MissionId) => void;
  onOpenProfile: () => void;
  onSyncVaultBeforeTrade: () => Promise<boolean>;
  onVaultAdoptedFromTrade: (rawVault: Record<string, unknown>) => void;
  onNotify: (msg: string) => void;
}

function formatCountdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function CursorPreviewSVG({ item }: { item: CosmeticItem }) {
  const v = item.value;
  return (
    <div
      className="flex h-full w-full items-center justify-center relative"
      style={{
        background: `radial-gradient(circle at center, ${item.accent}24 0%, #090b14 76%)`,
      }}
    >
      <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
        {v === 'system' && (
          <path d="M18 10L48 30L33 34L28 49L18 10Z" fill="#e2e8f0" stroke="#64748b" strokeWidth="2.5" strokeLinejoin="round" />
        )}
        {v === 'cyber-square' && (
          <>
            <path d="M14 24V14H24M40 14H50V24M50 40V50H40M24 50H14V40" stroke={item.accent} strokeWidth="3" />
            <rect x="28" y="28" width="8" height="8" fill={item.secondaryAccent} />
          </>
        )}
        {v === 'blade-tip' && (
          <path d="M14 10L50 28L32 34L26 54L14 10Z" fill="#e2e8f0" stroke={item.secondaryAccent} strokeWidth="2.5" strokeLinejoin="round" />
        )}
        {v === 'laser-crosshair' && (
          <>
            <circle cx="32" cy="32" r="16" stroke={item.accent} strokeWidth="2.5" />
            <line x1="32" y1="6" x2="32" y2="20" stroke={item.accent} strokeWidth="2.5" />
            <line x1="32" y1="44" x2="32" y2="58" stroke={item.accent} strokeWidth="2.5" />
            <line x1="6" y1="32" x2="20" y2="32" stroke={item.accent} strokeWidth="2.5" />
            <line x1="44" y1="32" x2="58" y2="32" stroke={item.accent} strokeWidth="2.5" />
            <circle cx="32" cy="32" r="4" fill="#fff" />
          </>
        )}
        {v === 'plasma-ring' && (
          <>
            <circle cx="32" cy="32" r="20" stroke={item.accent} strokeWidth="4" />
            <circle cx="32" cy="32" r="12" stroke={item.secondaryAccent} strokeWidth="1.8" opacity="0.6" />
            <circle cx="32" cy="32" r="4" fill="#fff" />
          </>
        )}
        {v === 'radar-sweep' && (
          <>
            <circle cx="32" cy="32" r="22" stroke={item.accent} strokeWidth="2" opacity="0.65" />
            <path d="M32 32 L32 10 A22 22 0 0 1 54 32 Z" fill={`${item.accent}55`} />
            <circle cx="32" cy="32" r="3.5" fill={item.secondaryAccent} />
          </>
        )}
        {v === 'starship' && (
          <path d="M32 8L49 52L32 42L15 52L32 8Z" fill={`${item.accent}cc`} stroke={item.secondaryAccent} strokeWidth="2.5" strokeLinejoin="round" />
        )}
        {v === 'quantum-prism' && (
          <>
            <polygon points="32,8 56,32 32,56 8,32" fill={`${item.accent}33`} stroke={item.accent} strokeWidth="2.5" />
            <polygon points="32,18 46,32 32,46 18,32" fill={`${item.secondaryAccent}33`} stroke={item.secondaryAccent} strokeWidth="2" />
            <circle cx="32" cy="32" r="3.5" fill="#fff" />
          </>
        )}
        {v === 'atom-orbit' && (
          <>
            <ellipse cx="32" cy="32" rx="22" ry="8" stroke={item.accent} strokeWidth="2" />
            <ellipse cx="32" cy="32" rx="22" ry="8" stroke={item.secondaryAccent} strokeWidth="2" transform="rotate(60 32 32)" />
            <ellipse cx="32" cy="32" rx="22" ry="8" stroke={item.accent} strokeWidth="2" transform="rotate(120 32 32)" />
            <circle cx="32" cy="32" r="4" fill="#fff" />
          </>
        )}
        {v === 'golden-compass' && (
          <>
            <circle cx="32" cy="32" r="22" stroke={item.accent} strokeWidth="2" opacity="0.65" />
            <path d="M32 8L38 32L32 28L26 32L32 8Z" fill={item.secondaryAccent} stroke={item.accent} strokeWidth="1.5" />
            <path d="M32 56L26 32L32 36L38 32L32 56Z" fill={`${item.accent}99`} />
          </>
        )}
        {v === 'star-core' && (
          <path d="M32 6L38 26L58 32L38 38L32 58L26 38L6 32L26 26L32 6Z" fill={item.accent} stroke={item.secondaryAccent} strokeWidth="1.8" />
        )}
        {v === 'black-hole-core' && (
          <>
            <circle cx="32" cy="32" r="20" stroke={item.accent} strokeWidth="3.5" />
            <circle cx="32" cy="32" r="10" fill="#000" stroke="#fef08a" strokeWidth="1.5" />
            <circle cx="32" cy="12" r="3" fill="#fef08a" />
          </>
        )}
        {v === 'clean-dot' && (
          <>
            <circle cx="32" cy="32" r="15" stroke={item.accent} strokeWidth="2" opacity="0.55" />
            <circle cx="32" cy="32" r="6" fill={item.accent} />
            <circle cx="32" cy="32" r="2.5" fill="#fff" />
          </>
        )}
        {v === 'emerald-reticle' && (
          <>
            <circle cx="32" cy="32" r="18" stroke={item.accent} strokeWidth="2.2" strokeDasharray="6 4" />
            <path d="M32 10V20M32 44V54M10 32H20M44 32H54" stroke={item.secondaryAccent} strokeWidth="2.4" />
            <rect x="29" y="29" width="6" height="6" transform="rotate(45 32 32)" fill={item.accent} />
          </>
        )}
        {v === 'solar-chevron' && (
          <>
            <path d="M32 10L50 48L32 39L14 48L32 10Z" fill={`${item.accent}44`} stroke={item.accent} strokeWidth="2.6" strokeLinejoin="round" />
            <path d="M32 22L40 40L32 36L24 40L32 22Z" fill={item.secondaryAccent} />
          </>
        )}
        {v === 'burxk-crown' && (
          <>
            <circle cx="32" cy="32" r="22" stroke={item.secondaryAccent} strokeWidth="1.8" opacity="0.6" />
            <path d="M14 44L17 22L26 32L32 16L38 32L47 22L50 44H14Z" fill={`${item.accent}dd`} stroke={item.secondaryAccent} strokeWidth="2" strokeLinejoin="round" />
          </>
        )}
      </svg>
    </div>
  );
}

function TrailPreviewSVG({ item }: { item: CosmeticItem }) {
  const v = item.value;
  return (
    <div
      className="flex h-full w-full items-center justify-center relative"
      style={{
        background: `radial-gradient(circle at 65% 45%, ${item.accent}22 0%, #090b14 78%)`,
      }}
    >
      <svg width="160" height="72" viewBox="0 0 160 72" fill="none">
        {v === 'none' && (
          <circle cx="80" cy="36" r="5" fill="#94a3b8" />
        )}
        {v === 'stardust' && (
          <>
            <circle cx="28" cy="48" r="2" fill={item.accent} opacity="0.4" />
            <circle cx="52" cy="42" r="3" fill={item.secondaryAccent} opacity="0.6" />
            <circle cx="78" cy="34" r="3.5" fill={item.accent} opacity="0.8" />
            <circle cx="106" cy="28" r="4" fill="#fff" />
            <circle cx="126" cy="24" r="2.5" fill={item.secondaryAccent} />
          </>
        )}
        {(v === 'neon-ribbon' || v === 'comet') && (
          <path d="M18 54 C52 52, 82 22, 140 20" stroke={item.accent} strokeWidth={v === 'comet' ? '7' : '4'} strokeLinecap="round" opacity="0.9" />
        )}
        {v === 'lightning-arc' && (
          <polyline points="18,52 46,38 66,48 94,24 114,34 142,18" stroke={item.accent} strokeWidth="3" strokeLinejoin="round" />
        )}
        {v === 'cyber-pixel' && (
          <>
            <rect x="26" y="42" width="8" height="8" fill={item.accent} opacity="0.45" />
            <rect x="56" y="34" width="9" height="9" fill={item.secondaryAccent} opacity="0.7" />
            <rect x="86" y="28" width="10" height="10" fill={item.accent} />
            <rect x="118" y="22" width="11" height="11" fill={item.secondaryAccent} />
          </>
        )}
        {v === 'sakura-petals' && (
          <>
            <ellipse cx="38" cy="46" rx="7" ry="4" fill={item.accent} transform="rotate(-25 38 46)" opacity="0.6" />
            <ellipse cx="74" cy="36" rx="8" ry="4.5" fill={item.secondaryAccent} transform="rotate(18 74 36)" opacity="0.8" />
            <ellipse cx="114" cy="26" rx="8.5" ry="4.5" fill={item.accent} transform="rotate(-12 114 26)" />
          </>
        )}
        {v === 'prism-shards' && (
          <>
            <polygon points="34,42 46,52 30,56" stroke={item.accent} strokeWidth="2" fill={`${item.accent}33`} />
            <polygon points="78,24 92,38 72,44" stroke={item.secondaryAccent} strokeWidth="2" fill={`${item.secondaryAccent}33`} />
            <polygon points="118,16 134,30 114,36" stroke={item.accent} strokeWidth="2" fill={`${item.accent}55`} />
          </>
        )}
        {v === 'energy-pulse' && (
          <>
            <circle cx="80" cy="36" r="10" stroke={item.accent} strokeWidth="2.2" />
            <circle cx="80" cy="36" r="20" stroke={item.secondaryAccent} strokeWidth="1.8" opacity="0.7" />
            <circle cx="80" cy="36" r="30" stroke={item.accent} strokeWidth="1.2" opacity="0.4" />
          </>
        )}
        {v === 'supernova-shock' && (
          <>
            <circle cx="80" cy="36" r="24" stroke={item.accent} strokeWidth="2.8" />
            <circle cx="80" cy="36" r="14" stroke={item.secondaryAccent} strokeWidth="2" />
            <circle cx="80" cy="36" r="5" fill="#fef08a" />
          </>
        )}
        {v === 'frost-crystals' && (
          <>
            <polygon points="36,36 42,24 48,36 42,48" stroke={item.accent} strokeWidth="2" fill={`${item.accent}30`} />
            <polygon points="72,36 80,20 88,36 80,52" stroke={item.secondaryAccent} strokeWidth="2" fill={`${item.secondaryAccent}35`} />
            <polygon points="112,36 118,24 124,36 118,48" stroke={item.accent} strokeWidth="2" fill={`${item.accent}30`} />
          </>
        )}
        {v === 'gold-calligraphy' && (
          <path d="M18 50 C48 14, 92 60, 142 18" stroke={item.accent} strokeWidth="5" strokeLinecap="round" opacity="0.95" />
        )}
        {v === 'ember-fire' && (
          <>
            <circle cx="34" cy="48" r="5" fill={item.accent} opacity="0.65" />
            <circle cx="62" cy="38" r="6.5" fill={item.secondaryAccent} opacity="0.82" />
            <circle cx="94" cy="30" r="8" fill={item.accent} />
            <circle cx="122" cy="22" r="5" fill="#fef08a" />
          </>
        )}
        {v === 'burxk-sovereign' && (
          <>
            <path d="M16 48 C56 16, 102 54, 144 20" stroke={item.accent} strokeWidth="4.5" strokeLinecap="round" />
            <circle cx="80" cy="36" r="14" stroke={item.secondaryAccent} strokeWidth="2" opacity="0.8" />
            <circle cx="136" cy="22" r="4" fill="#fef08a" />
          </>
        )}
      </svg>
    </div>
  );
}

export function MarketplaceView({
  open,
  initialTab = 'all',
  lang,
  vault,
  authUser,
  authToken,
  onClose,
  onBuyItem,
  onBuyPremium,
  onSellItem,
  onEquipItem,
  onPreviewTheme,
  onBuySingularityCapsule,
  onOpenCapsule,
  onClaimMission,
  onOpenProfile,
  onSyncVaultBeforeTrade,
  onVaultAdoptedFromTrade,
  onNotify,
}: MarketplaceViewProps) {
  const [tab, setTab] = useState<MarketTab>(initialTab);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortMode>('rarity');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<CosmeticItem | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  const nowMs = Date.now();
  const dailyLeftMs = Math.max(0, vault.lastDailyClaimAt + DAILY_CAPSULE_COOLDOWN_MS - nowMs);
  const dailyReady = dailyLeftMs === 0;

  const marketCatalog = useMemo(
    () => COSMETIC_ITEMS.filter((i) => !i.premiumExclusive),
    []
  );

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    const source = tab === 'inventory' ? COSMETIC_ITEMS : marketCatalog;
    const list = source.filter((item) => {
      if (tab === 'inventory' && !(vault.inventory[item.id] > 0)) return false;
      if (
        tab !== 'all' &&
        tab !== 'inventory' &&
        tab !== 'capsules' &&
        tab !== 'trade' &&
        item.category !== tab
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.name[lang].toLowerCase().includes(q) ||
        item.description[lang].toLowerCase().includes(q) ||
        RARITY_META[item.rarity].label[lang].toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sort === 'rarity') {
        const diff = RARITY_ORDER[a.rarity] - RARITY_ORDER[b.rarity];
        return diff !== 0 ? diff : a.basePrice - b.basePrice;
      }
      if (sort === 'price-asc') return a.basePrice - b.basePrice;
      return b.basePrice - a.basePrice;
    });
  }, [tab, query, sort, lang, vault.inventory, marketCatalog]);

  if (!open) return null;

  const countByCat = (cat: CosmeticCategory) =>
    marketCatalog.filter((i) => i.category === cat).length;

  const tabs: Array<{ id: MarketTab; label: string; icon: typeof Palette }> = [
    { id: 'all', label: lang === 'tr' ? `Tümü (${marketCatalog.length})` : `All (${marketCatalog.length})`, icon: Sparkles },
    { id: 'theme', label: lang === 'tr' ? `Temalar (${countByCat('theme')})` : `Themes (${countByCat('theme')})`, icon: Palette },
    { id: 'cursor', label: lang === 'tr' ? `İmleç Skinleri (${countByCat('cursor')})` : `Cursors (${countByCat('cursor')})`, icon: MousePointer2 },
    { id: 'trail', label: lang === 'tr' ? `İmleç İzleri (${countByCat('trail')})` : `Trails (${countByCat('trail')})`, icon: Wand2 },
    { id: 'object3d', label: lang === 'tr' ? `3D Nesneler (${countByCat('object3d')})` : `3D Objects (${countByCat('object3d')})`, icon: Box },
    { id: 'capsules', label: lang === 'tr' ? 'Kapsüller' : 'Capsules', icon: Package },
    { id: 'inventory', label: lang === 'tr' ? 'Envanterim' : 'Inventory', icon: Check },
    { id: 'trade', label: 'BURXK Trade', icon: ArrowLeftRight },
  ];

  const premiumItems = BURXK_PREMIUM_ITEM_IDS.map((id) => getCosmeticById(id)).filter(
    (x): x is CosmeticItem => Boolean(x)
  );
  const premiumOwned = Boolean(vault.premiumUnlocked);

  const categoryName = (cat: CosmeticCategory) => {
    if (cat === 'theme') return lang === 'tr' ? 'Tema' : 'Theme';
    if (cat === 'cursor') return lang === 'tr' ? 'İmleç' : 'Cursor';
    if (cat === 'trail') return lang === 'tr' ? 'İz' : 'Trail';
    return lang === 'tr' ? '3D Nesne' : '3D Object';
  };

  const totalCapsules = vault.capsules.welcome + vault.capsules.mission + vault.capsules.singularity + (dailyReady ? 1 : 0);

  return (
    <div
      className="fixed inset-0 z-[90] flex flex-col overflow-hidden bg-[#05060b]/96 backdrop-blur-2xl"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'tr' ? 'BURXK Kozmik Pazaryeri' : 'BURXK Cosmic Marketplace'}
    >
      {/* Top Bar */}
      <header className="shrink-0 border-b border-white/[0.08] bg-black/30 px-5 py-4 sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-white/[0.12] cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'tr' ? 'Siteye Dön' : 'Back'}</span>
            </button>
            <div>
              <h2 className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
                {lang === 'tr' ? 'Kozmik Pazaryeri' : 'Cosmic Marketplace'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setTab('capsules')}
              className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-500/12 px-3.5 py-2 text-xs font-medium text-sky-200 transition hover:bg-sky-500/20 cursor-pointer whitespace-nowrap"
            >
              <Package className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{totalCapsules}</span>
            </button>
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-amber-500/12 px-4 py-2 font-mono text-sm font-semibold tabular-nums text-amber-300">
              <span>◈</span>
              <span>{vault.bxc.toLocaleString()}</span>
              <span className="text-[11px] font-medium text-amber-200/70">BXC</span>
            </div>
          </div>
        </div>

        {/* Single-line filter tab rail */}
        <div className="mx-auto mt-4 flex max-w-7xl items-center gap-2 overflow-x-auto pb-1">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'border-white/40 bg-white text-zinc-950'
                    : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.09] hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Scrollable Marketplace Content */}
      <main className="flex-1 overflow-y-auto px-5 py-7 sm:px-8">
        <div className="mx-auto max-w-7xl">
          {/* BURXK Trade Tab */}
          {tab === 'trade' ? (
            <TradeCenter
              lang={lang}
              authUser={authUser}
              authToken={authToken}
              vault={vault}
              onOpenProfile={onOpenProfile}
              onSyncVaultBeforeTrade={onSyncVaultBeforeTrade}
              onVaultAdoptedFromTrade={onVaultAdoptedFromTrade}
              onNotify={onNotify}
            />
          ) : tab === 'capsules' ? (
            <div className="space-y-10">
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
                {/* Daily Free Capsule */}
                <article className="flex flex-col rounded-2xl border border-sky-400/25 bg-white/[0.03] p-5">
                  <div className="mb-4 flex h-32 items-center justify-center rounded-xl bg-sky-500/10">
                    <Package className="h-12 w-12 text-sky-300" aria-hidden="true" />
                  </div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-sky-300">
                    {lang === 'tr' ? 'Ücretsiz · 24 Saat' : 'Free · 24h'}
                  </p>
                  <h3 className="mt-1 font-display text-lg font-semibold text-white">
                    {lang === 'tr' ? 'Günlük Kozmik Kapsül' : 'Daily Cosmic Capsule'}
                  </h3>
                  <p className="mt-1.5 flex-1 text-xs text-slate-400">
                    {lang === 'tr'
                      ? 'Çoğunlukla BXC kredi çıkar, şanslıysan tema veya 3D nesne düşer.'
                      : 'Mostly drops BXC coins, with a rare chance of themes or 3D objects.'}
                  </p>
                  <button
                    type="button"
                    disabled={!dailyReady}
                    onClick={() => onOpenCapsule('daily')}
                    className={`mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition ${
                      dailyReady
                        ? 'bg-sky-500 text-slate-950 hover:bg-sky-400 cursor-pointer'
                        : 'border border-white/10 bg-white/[0.03] text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {dailyReady ? (
                      <span>{lang === 'tr' ? 'Hemen Aç' : 'Open Now'}</span>
                    ) : (
                      <>
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{formatCountdown(dailyLeftMs)}</span>
                      </>
                    )}
                  </button>
                </article>

                {/* Welcome Capsule */}
                <article className="flex flex-col rounded-2xl border border-violet-400/25 bg-white/[0.03] p-5">
                  <div className="mb-4 flex h-32 items-center justify-center rounded-xl bg-violet-500/10">
                    <Sparkles className="h-12 w-12 text-violet-300" aria-hidden="true" />
                  </div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-violet-300">
                    {lang === 'tr' ? `Sahip: ${vault.capsules.welcome}` : `Owned: ${vault.capsules.welcome}`}
                  </p>
                  <h3 className="mt-1 font-display text-lg font-semibold text-white">
                    {lang === 'tr' ? 'Hoş Geldin Kapsülü' : 'Welcome Capsule'}
                  </h3>
                  <p className="mt-1.5 flex-1 text-xs text-slate-400">
                    {lang === 'tr' ? 'Yeni gezginlere özel başlangıç enerji kapsülü.' : 'Starter energy capsule for new explorers.'}
                  </p>
                  <button
                    type="button"
                    disabled={vault.capsules.welcome <= 0}
                    onClick={() => onOpenCapsule('welcome')}
                    className={`mt-4 w-full rounded-xl py-2.5 text-xs font-semibold transition ${
                      vault.capsules.welcome > 0
                        ? 'bg-violet-500 text-white hover:bg-violet-400 cursor-pointer'
                        : 'border border-white/10 bg-white/[0.03] text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {vault.capsules.welcome > 0
                      ? lang === 'tr'
                        ? 'Kapsülü Kır'
                        : 'Crack Open'
                      : lang === 'tr'
                        ? 'Tükendi'
                        : 'Empty'}
                  </button>
                </article>

                {/* Mission Capsule */}
                <article className="flex flex-col rounded-2xl border border-emerald-400/25 bg-white/[0.03] p-5">
                  <div className="mb-4 flex h-32 items-center justify-center rounded-xl bg-emerald-500/10">
                    <Coins className="h-12 w-12 text-emerald-300" aria-hidden="true" />
                  </div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-emerald-300">
                    {lang === 'tr' ? `Sahip: ${vault.capsules.mission}` : `Owned: ${vault.capsules.mission}`}
                  </p>
                  <h3 className="mt-1 font-display text-lg font-semibold text-white">
                    {lang === 'tr' ? 'Görev Kapsülü' : 'Mission Capsule'}
                  </h3>
                  <p className="mt-1.5 flex-1 text-xs text-slate-400">
                    {lang === 'tr'
                      ? 'Günlük görevlerden ve gizli veri parçacıklarından kazanılır.'
                      : 'Earned from daily missions and hidden data shards.'}
                  </p>
                  <button
                    type="button"
                    disabled={vault.capsules.mission <= 0}
                    onClick={() => onOpenCapsule('mission')}
                    className={`mt-4 w-full rounded-xl py-2.5 text-xs font-semibold transition ${
                      vault.capsules.mission > 0
                        ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 cursor-pointer'
                        : 'border border-white/10 bg-white/[0.03] text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {vault.capsules.mission > 0
                      ? lang === 'tr'
                        ? 'Kapsülü Kır'
                        : 'Crack Open'
                      : lang === 'tr'
                        ? 'Görev Tamamla'
                        : 'Complete Missions'}
                  </button>
                </article>

                {/* Elite Singularity Capsule */}
                <article className="flex flex-col rounded-2xl border border-amber-400/40 bg-amber-500/[0.06] p-5">
                  <div className="mb-4 flex h-32 items-center justify-center rounded-xl bg-amber-500/15">
                    <Package className="h-12 w-12 text-amber-300" aria-hidden="true" />
                  </div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-amber-300">
                    {lang === 'tr' ? `Sahip: ${vault.capsules.singularity} · Elit` : `Owned: ${vault.capsules.singularity} · Elite`}
                  </p>
                  <h3 className="mt-1 font-display text-lg font-semibold text-white">
                    {lang === 'tr' ? 'Singularity Elit Kapsül' : 'Singularity Elite Capsule'}
                  </h3>
                  <p className="mt-1.5 flex-1 text-xs text-slate-300">
                    {lang === 'tr'
                      ? 'Daha yüksek BXC paketi ve daha yüksek Destansı/Efsanevi eşya ihtimali.'
                      : 'Larger BXC coin jackpots and boosted Epic/Mythic drop rate.'}
                  </p>
                  <div className="mt-4 flex flex-col gap-2">
                    {vault.capsules.singularity > 0 && (
                      <button
                        type="button"
                        onClick={() => onOpenCapsule('singularity')}
                        className="w-full rounded-xl bg-amber-400 py-2 text-xs font-bold text-zinc-950 transition hover:bg-amber-300 cursor-pointer"
                      >
                        {lang === 'tr' ? 'Kapsülü Kır' : 'Crack Open'}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={vault.bxc < CAPSULE_PRICES.singularity}
                      onClick={onBuySingularityCapsule}
                      className={`w-full rounded-xl border py-2 text-xs font-semibold tabular-nums transition ${
                        vault.bxc >= CAPSULE_PRICES.singularity
                          ? 'border-amber-400/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 cursor-pointer'
                          : 'border-white/10 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {lang === 'tr' ? 'Satın Al' : 'Buy'} · ◈ {CAPSULE_PRICES.singularity}
                    </button>
                  </div>
                </article>
              </div>

              {/* Daily Missions & 7 Data Shards */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <section className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-6">
                  <h3 className="font-display text-lg font-semibold text-white">
                    {lang === 'tr' ? 'Günlük Görevler' : 'Daily Missions'}
                  </h3>
                  <div className="mt-4 space-y-3">
                    {DAILY_MISSIONS.map((m) => {
                      const done = vault.missionsCompleted.includes(m.id);
                      const claimed = vault.missionsClaimed.includes(m.id);
                      return (
                        <div
                          key={m.id}
                          className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.06] bg-black/25 p-3.5"
                        >
                          <div>
                            <p className="text-sm font-medium text-white">{m.title[lang]}</p>
                            <p className="mt-0.5 text-xs text-slate-400">
                              +{m.rewardBxc} BXC · +{m.rewardCapsules} {lang === 'tr' ? 'Kapsül' : 'Capsule'}
                            </p>
                          </div>
                          {claimed ? (
                            <span className="text-xs font-medium text-emerald-300">
                              {lang === 'tr' ? 'Alındı' : 'Claimed'}
                            </span>
                          ) : done ? (
                            <button
                              type="button"
                              onClick={() => onClaimMission(m.id)}
                              className="rounded-full bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 cursor-pointer whitespace-nowrap"
                            >
                              {lang === 'tr' ? 'Ödülü Al' : 'Claim'}
                            </button>
                          ) : (
                            <span className="text-xs text-slate-500">
                              {lang === 'tr' ? 'Devam ediyor' : 'In progress'}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-6">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-lg font-semibold text-white">
                      {lang === 'tr' ? 'Gizli Veri Parçacıkları' : 'Hidden Data Shards'}
                    </h3>
                    <span className="font-mono text-sm font-semibold tabular-nums text-amber-300">
                      {vault.shardsFound.length} / {DATA_SHARDS.length}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-400">
                    {lang === 'tr'
                      ? 'Her parçacık +20 BXC verir. 7/7 parçacığı bularak Efsanevi Obsidyen Altın temasını ücretsiz aç.'
                      : 'Each shard grants +20 BXC. Find all 7/7 shards to unlock the Mythic Obsidian Gold theme.'}
                  </p>
                  <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {DATA_SHARDS.map((sh) => {
                      const found = vault.shardsFound.includes(sh.id);
                      return (
                        <div
                          key={sh.id}
                          className={`rounded-xl border px-3 py-2 text-xs ${
                            found
                              ? 'border-amber-400/40 bg-amber-500/10 text-amber-200'
                              : 'border-white/[0.07] bg-black/25 text-slate-500'
                          }`}
                        >
                          {found ? '✦ ' : '◇ '}
                          {sh.label[lang]}
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            </div>
          ) : (
            <>
              {/* Search & Sort Bar */}
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[220px] max-w-md">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={lang === 'tr' ? 'Tema, imleç veya 3D nesne ara...' : 'Search themes, cursors, or 3D objects...'}
                    className="w-full rounded-xl border border-white/10 bg-white/[0.04] py-2 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-white/30 focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">{lang === 'tr' ? 'Sırala:' : 'Sort:'}</span>
                  <select
                    value={sort}
                    onChange={(e) => setSort(e.target.value as SortMode)}
                    className="rounded-xl border border-white/12 bg-zinc-900 px-3 py-2 text-xs text-white focus:border-white/30 focus:outline-none cursor-pointer"
                  >
                    <option value="rarity">{lang === 'tr' ? 'Nadirlik (Sıradan → Özel · Kutsal)' : 'Rarity (Common → Divine)'}</option>
                    <option value="price-asc">{lang === 'tr' ? 'Fiyat (Artan)' : 'Price (Low → High)'}</option>
                    <option value="price-desc">{lang === 'tr' ? 'Fiyat (Azalan)' : 'Price (High → Low)'}</option>
                  </select>
                </div>
              </div>

              {/* BURXK Premium 1500 BXC Exclusive Bundle Hero Card (NO previews!) */}
              {tab === 'all' && !query.trim() && (
                <section
                  className="rarity-card-premium relative mb-7 overflow-hidden rounded-3xl border border-fuchsia-400/50 bg-[#0b0714] p-6 sm:p-7"
                >
                  <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                    <div className="max-w-2xl">
                      <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.2em] text-amber-300">
                        <Crown className="h-4 w-4 text-amber-300" aria-hidden="true" />
                        <span>{lang === 'tr' ? 'BURXK Özel Koleksiyon · Pazarda Satılmaz' : 'BURXK Exclusive Bundle · Not Sold Individually'}</span>
                      </div>
                      <h3 className="mt-2 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                        BURXK Premium
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                        {lang === 'tr'
                          ? 'Yalnızca bu paketle açılan 4 gizli ve ultra-nadir efekt. Önizleme yoktur — açıldığı anda tümü envanterine eklenir ve aktif edilir.'
                          : '4 hidden ultra-rare exclusives unlocked only via this bundle. No previews — unlocks and equips all 4 instantly.'}
                      </p>
                      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {premiumItems.map((pItem) => (
                          <div
                            key={pItem.id}
                            className="flex items-center gap-2 rounded-xl border border-amber-300/25 bg-black/40 px-3 py-2 text-xs text-amber-100"
                          >
                            <Lock className={`h-3.5 w-3.5 shrink-0 ${premiumOwned ? 'hidden' : 'text-fuchsia-300'}`} aria-hidden="true" />
                            <Check className={`h-3.5 w-3.5 shrink-0 ${premiumOwned ? 'text-emerald-300' : 'hidden'}`} aria-hidden="true" />
                            <span className="truncate font-medium">{pItem.name[lang]}</span>
                            <span className="ml-auto shrink-0 font-mono text-[10px] uppercase text-slate-400">
                              {categoryName(pItem.category)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-start gap-2.5 lg:items-end">
                      <div className="font-mono text-2xl font-bold tabular-nums text-amber-300">
                        ◈ {BURXK_PREMIUM_PRICE.toLocaleString()} <span className="text-sm text-amber-200/75">BXC</span>
                      </div>
                      {premiumOwned ? (
                        <span className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-5 py-2.5 text-sm font-semibold text-emerald-200">
                          <Check className="h-4 w-4" aria-hidden="true" />
                          <span>{lang === 'tr' ? 'BURXK Premium Sahibi' : 'BURXK Premium Owned'}</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={vault.bxc < BURXK_PREMIUM_PRICE}
                          onClick={onBuyPremium}
                          className={`inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold transition ${
                            vault.bxc >= BURXK_PREMIUM_PRICE
                              ? 'bg-gradient-to-r from-amber-300 via-yellow-400 to-fuchsia-400 text-zinc-950 hover:brightness-110 cursor-pointer shadow-lg shadow-amber-500/20'
                              : 'border border-white/15 bg-white/[0.05] text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          <Crown className="h-4 w-4" aria-hidden="true" />
                          <span>
                            {lang === 'tr'
                              ? `Paketi Aç · ${BURXK_PREMIUM_PRICE} BXC`
                              : `Unlock Bundle · ${BURXK_PREMIUM_PRICE} BXC`}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                </section>
              )}

              {/* Collectible 3-Col Grid */}
              {filteredItems.length === 0 ? (
                <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] py-16 text-center text-sm text-slate-400">
                  {lang === 'tr' ? 'Bu filtrede eşya bulunamadı.' : 'No items match this filter.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredItems.map((item) => {
                    const rMeta = RARITY_META[item.rarity as Rarity];
                    const ownedQty = vault.inventory[item.id] ?? 0;
                    const isOwned = ownedQty > 0;
                    const isEquipped = vault.equipped[item.category] === item.id;
                    const quote = getMarketQuote(item);
                    const isLockedShard = Boolean(item.shardExclusive && !isOwned);
                    const isMysteryObj = item.category === 'object3d' && !isOwned;
                    const isLockedPremium = Boolean(item.premiumExclusive && !isOwned);
                    const canOpenPreview = !isMysteryObj && !isLockedPremium;
                    const rarityVfxClass = item.rarity !== 'common' ? `rarity-card-${item.rarity}` : '';

                    return (
                      <article
                        key={item.id}
                        onMouseEnter={() => setHoveredId(item.id)}
                        onMouseLeave={() => setHoveredId((prev) => (prev === item.id ? null : prev))}
                        className={`group flex flex-col overflow-hidden rounded-2xl border bg-white/[0.028] transition-colors hover:bg-white/[0.048] ${rarityVfxClass}`}
                        style={{
                          borderColor: isEquipped ? `${rMeta.color}aa` : `${rMeta.color}48`,
                        }}
                      >
                        {/* Lead Visual Stage (~65% height) — clickable for live preview */}
                        <div
                          className={`relative h-44 w-full overflow-hidden border-b border-white/[0.06] ${
                            canOpenPreview ? 'cursor-pointer' : ''
                          }`}
                          onClick={canOpenPreview ? () => setPreviewItem(item) : undefined}
                          role={canOpenPreview ? 'button' : undefined}
                          tabIndex={canOpenPreview ? 0 : undefined}
                          onKeyDown={
                            canOpenPreview
                              ? (e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    setPreviewItem(item);
                                  }
                                }
                              : undefined
                          }
                          aria-label={canOpenPreview ? `${item.name[lang]} ${lang === 'tr' ? 'önizle' : 'preview'}` : undefined}
                        >
                          {item.category === 'theme' && (
                            <ThemeMiniPreview item={item} hovered={hoveredId === item.id} />
                          )}
                          {item.category === 'cursor' && <CursorPreviewSVG item={item} />}
                          {item.category === 'trail' && <TrailPreviewSVG item={item} />}
                          {item.category === 'object3d' && (
                            /* NO VISUAL PREVIEW BEFORE PURCHASE (Mystery Rule!) */
                            <div
                              className="flex h-full w-full flex-col items-center justify-center px-6 text-center relative"
                              style={{
                                background: isOwned
                                  ? `radial-gradient(circle at center, ${rMeta.color}36 0%, #090b14 78%)`
                                  : `radial-gradient(circle at center, ${rMeta.color}20 0%, #07080f 75%)`,
                              }}
                            >
                              {isMysteryObj ? (
                                <>
                                  <Lock className="mb-2 h-7 w-7 opacity-80" style={{ color: rMeta.color }} aria-hidden="true" />
                                  <p className="font-mono text-[11px] uppercase tracking-[0.2em]" style={{ color: rMeta.color }}>
                                    {lang === 'tr' ? 'Gizemli 3D Nesne' : 'Mystery 3D Object'}
                                  </p>
                                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                                    “{item.mysteryHint?.[lang]}”
                                  </p>
                                </>
                              ) : (
                                <>
                                  <Box className="mb-2 h-9 w-9" style={{ color: rMeta.color }} aria-hidden="true" />
                                  <p className="font-mono text-xs uppercase tracking-[0.16em] text-white">
                                    {item.interactionLabel?.[lang]}
                                  </p>
                                  <p className="mt-1 text-[11px] text-slate-400">
                                    {lang === 'tr' ? 'Hero ve 3D Labda aktif edilebilir' : 'Equippable in Hero & 3D Lab'}
                                  </p>
                                </>
                              )}
                            </div>
                          )}

                          {/* Live Preview Pill (clickable card hint for Themes, Cursors, Trails) */}
                          {canOpenPreview && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (item.category === 'theme') {
                                  onPreviewTheme(item.value as CosmicThemeMode);
                                } else {
                                  setPreviewItem(item);
                                }
                              }}
                              className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/65 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-md transition hover:bg-black/85 cursor-pointer"
                            >
                              <Eye className="h-3 w-3" aria-hidden="true" />
                              <span>
                                {item.category === 'theme'
                                  ? lang === 'tr'
                                    ? 'Canlı Önizle'
                                    : 'Live Preview'
                                  : lang === 'tr'
                                    ? 'Test Et'
                                    : 'Test Live'}
                              </span>
                            </button>
                          )}
                        </div>

                        {/* Unboxed Clean Card Metadata */}
                        <div className="flex flex-1 flex-col p-4">
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-medium tracking-wide" style={{ color: rMeta.color }}>
                              {categoryName(item.category)} · {rMeta.label[lang]}
                            </span>
                            {isEquipped && (
                              <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-300">
                                {lang === 'tr' ? 'Aktif' : 'Active'}
                              </span>
                            )}
                          </div>

                          <h3 className="mt-1.5 font-display text-base font-semibold text-white">
                            {item.name[lang]}
                          </h3>
                          <p className="mt-1 line-clamp-2 flex-1 text-xs leading-relaxed text-slate-400">
                            {isMysteryObj ? item.mysteryHint?.[lang] : item.description[lang]}
                          </p>

                          {/* Price + Action Row */}
                          <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
                            <span className="font-mono text-sm font-semibold tabular-nums text-amber-300">
                              {item.isDefault || item.basePrice === 0
                                ? lang === 'tr'
                                  ? 'Ücretsiz'
                                  : 'Free'
                                : isLockedShard
                                  ? '7/7 ✦'
                                  : `◈ ${quote.price}`}
                            </span>

                            <div className="flex items-center gap-2">
                              {isOwned && !item.isDefault && !isEquipped && (
                                <button
                                  type="button"
                                  onClick={() => onSellItem(item, quote.sellPrice)}
                                  className="rounded-lg border border-white/10 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 transition hover:bg-white/[0.08] cursor-pointer"
                                  title={lang === 'tr' ? `Sat: +${quote.sellPrice} BXC` : `Sell: +${quote.sellPrice} BXC`}
                                >
                                  +{quote.sellPrice}
                                </button>
                              )}

                              {isLockedShard ? (
                                <button
                                  type="button"
                                  onClick={() => setTab('capsules')}
                                  className="rounded-lg border border-amber-400/35 px-3 py-1.5 text-xs font-medium text-amber-200 transition hover:bg-amber-500/15 cursor-pointer"
                                >
                                  {lang === 'tr' ? 'Parçacıklar' : 'Shards'}
                                </button>
                              ) : isEquipped ? (
                                <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300">
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{lang === 'tr' ? 'Kuşanıldı' : 'Equipped'}</span>
                                </span>
                              ) : isOwned ? (
                                <button
                                  type="button"
                                  onClick={() => onEquipItem(item)}
                                  className="rounded-lg bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-slate-200 cursor-pointer"
                                >
                                  {lang === 'tr' ? 'Kuşan' : 'Equip'}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={vault.bxc < quote.price}
                                  onClick={() => onBuyItem(item, quote.price)}
                                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                                    vault.bxc >= quote.price
                                      ? 'bg-amber-400 text-zinc-950 hover:bg-amber-300 cursor-pointer'
                                      : 'border border-white/10 bg-white/[0.03] text-slate-500 cursor-not-allowed'
                                  }`}
                                >
                                  {lang === 'tr' ? 'Satın Al' : 'Buy'}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </main>

      <ItemPreviewModal
        item={previewItem}
        lang={lang}
        isOwned={previewItem ? (vault.inventory[previewItem.id] ?? 0) > 0 : false}
        isEquipped={previewItem ? vault.equipped[previewItem.category] === previewItem.id : false}
        bxc={vault.bxc}
        price={previewItem ? getMarketQuote(previewItem).price : 0}
        sellPrice={previewItem ? getMarketQuote(previewItem).sellPrice : 0}
        onClose={() => setPreviewItem(null)}
        onBuy={onBuyItem}
        onSell={onSellItem}
        onEquip={onEquipItem}
        onPreviewTheme={onPreviewTheme}
      />
    </div>
  );
}
