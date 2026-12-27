import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  Award,
  Bot,
  Command,
  Eye,
  Gamepad2,
  Globe,
  Lock,
  PackageOpen,
  Palette,
  Radar,
  Rocket,
  Search,
  Sparkles,
  Swords,
  Terminal,
  User,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  COPY,
  type CosmicThemeMode,
  type Language,
  type ProjectItem,
} from '../data/content';
import {
  ALL_ACHIEVEMENTS,
  type AchievementId,
  type AchievementState,
} from '../utils/achievements';

interface PaletteItem {
  id: string;
  group: 'projects' | 'actions' | 'themes';
  label: string;
  hint?: string;
  icon: typeof Command;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  initialTab?: 'commands' | 'achievements';
  lang: Language;
  projects: ProjectItem[];
  themeMode: CosmicThemeMode;
  ambientEnabled: boolean;
  hudVisible: boolean;
  achievements: AchievementState;
  onClose: () => void;
  onSelectProject: (project: ProjectItem) => void;
  onSetTheme: (theme: CosmicThemeMode) => void;
  onToggleLang: () => void;
  onTriggerWarp: () => void;
  onTriggerScan: () => void;
  onToggleAmbient: () => void;
  onToggleHud: () => void;
  onToggleZen: () => void;
  onOpenTerminal: () => void;
  onOpenGame: () => void;
  onOpenAssistant: () => void;
  onOpenAdmin: () => void;
  onOpenVault: (tab?: 'capsules' | 'inventory' | 'market' | 'trade') => void;
  onOpenArena: () => void;
  onOpenProfile: () => void;
}

export function CommandPalette({
  open,
  initialTab = 'commands',
  lang,
  projects,
  themeMode,
  ambientEnabled,
  hudVisible,
  achievements,
  onClose,
  onSelectProject,
  onSetTheme,
  onToggleLang,
  onTriggerWarp,
  onTriggerScan,
  onToggleAmbient,
  onToggleHud,
  onToggleZen,
  onOpenTerminal,
  onOpenGame,
  onOpenAssistant,
  onOpenAdmin,
  onOpenVault,
  onOpenArena,
  onOpenProfile,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [tab, setTab] = useState<'commands' | 'achievements'>(initialTab);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const t = COPY[lang];

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTab(initialTab);
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open, initialTab]);

  const items = useMemo<PaletteItem[]>(() => {
    const projectItems: PaletteItem[] = projects.map((p) => ({
      id: `proj-${p.id}`,
      group: 'projects',
      label: p.title,
      hint: `${p.categoryLabel[lang]} · ${p.version}`,
      icon: p.category === 'game' ? Gamepad2 : p.category === 'ai' ? Bot : Sparkles,
      run: () => {
        onClose();
        onSelectProject(p);
      },
    }));

    const actionItems: PaletteItem[] = [
      {
        id: 'act-warp',
        group: 'actions',
        label: lang === 'tr' ? 'Warp Hızı (Işık Hızı Geçişi)' : 'Trigger Warp Speed Jump',
        hint: 'WARP',
        icon: Zap,
        run: () => {
          onClose();
          onTriggerWarp();
        },
      },
      {
        id: 'act-scan',
        group: 'actions',
        label: lang === 'tr' ? 'Kozmik Radar Taraması' : 'Run Cosmic Radar Scan',
        hint: 'SCAN',
        icon: Radar,
        run: () => {
          onClose();
          onTriggerScan();
        },
      },
      {
        id: 'act-terminal',
        group: 'actions',
        label: t.terminal.title,
        hint: 'Ctrl+`',
        icon: Terminal,
        run: () => {
          onClose();
          onOpenTerminal();
        },
      },
      {
        id: 'act-game',
        group: 'actions',
        label: t.game.title,
        hint: 'ARCADE',
        icon: Rocket,
        run: () => {
          onClose();
          onOpenGame();
        },
      },
      {
        id: 'act-assistant',
        group: 'actions',
        label: t.assistant.openButton,
        hint: 'AI',
        icon: Bot,
        run: () => {
          onClose();
          onOpenAssistant();
        },
      },
      {
        id: 'act-lang',
        group: 'actions',
        label: lang === 'tr' ? 'Dili İngilizceye Çevir (EN)' : 'Switch Language to Turkish (TR)',
        hint: lang.toUpperCase(),
        icon: Globe,
        run: () => {
          onToggleLang();
          onClose();
        },
      },
      {
        id: 'act-sound',
        group: 'actions',
        label: ambientEnabled
          ? lang === 'tr'
            ? 'Uzay Ambiyansını Kapat'
            : 'Mute Space Ambience'
          : lang === 'tr'
          ? 'Uzay Ambiyansını Aç'
          : 'Enable Space Ambience',
        hint: ambientEnabled ? t.hud.on : t.hud.off,
        icon: ambientEnabled ? Volume2 : VolumeX,
        run: () => {
          onToggleAmbient();
          onClose();
        },
      },
      {
        id: 'act-hud',
        group: 'actions',
        label: hudVisible
          ? lang === 'tr'
            ? 'FPS HUD Gizle'
            : 'Hide FPS HUD'
          : lang === 'tr'
          ? 'FPS HUD Göster'
          : 'Show FPS HUD',
        hint: 'FPS',
        icon: Activity,
        run: () => {
          onToggleHud();
          onClose();
        },
      },
      {
        id: 'act-zen',
        group: 'actions',
        label: t.cosmic.zenLabel,
        hint: 'ZEN',
        icon: Eye,
        run: () => {
          onClose();
          onToggleZen();
        },
      },
      {
        id: 'act-vault',
        group: 'actions',
        label: lang === 'tr' ? 'Kozmik Kapsül & Pazar (◈ BXC)' : 'Cosmic Capsule & Market (◈ BXC)',
        hint: 'MARKET',
        icon: PackageOpen,
        run: () => {
          onClose();
          onOpenVault('capsules');
        },
      },
      {
        id: 'act-trade',
        group: 'actions',
        label: lang === 'tr' ? 'BURXK Trade (Kullanıcılar Arası Takas)' : 'BURXK Trade (Player Trading)',
        hint: 'TRADE',
        icon: ArrowLeftRight,
        run: () => {
          onClose();
          onOpenVault('trade');
        },
      },
      {
        id: 'act-arena',
        group: 'actions',
        label: lang === 'tr' ? 'BURXK Arena (3D Çok Oyunculu PvP & AFK)' : 'BURXK Arena (3D Multiplayer PvP)',
        hint: 'ARENA',
        icon: Swords,
        run: () => {
          onClose();
          onOpenArena();
        },
      },
      {
        id: 'act-profile',
        group: 'actions',
        label: lang === 'tr' ? 'BURXK Hesap & Profil' : 'BURXK Account & Profile',
        hint: 'PROFILE',
        icon: User,
        run: () => {
          onClose();
          onOpenProfile();
        },
      },
      {
        id: 'act-admin',
        group: 'actions',
        label: t.footer.admin,
        hint: 'Ctrl+Shift+A',
        icon: Lock,
        run: () => {
          onClose();
          onOpenAdmin();
        },
      },
    ];

    const themeItems: PaletteItem[] = [
      {
        id: 'theme-deep-space',
        group: 'themes',
        label: `${t.cosmic.themes['deep-space']} (${lang === 'tr' ? 'Varsayılan' : 'Default'})`,
        hint: themeMode === 'deep-space' ? '●' : 'deep-space',
        icon: Palette,
        run: () => {
          onSetTheme('deep-space');
          onClose();
        },
      },
      {
        id: 'theme-open-market',
        group: 'themes',
        label: lang === 'tr' ? 'Özel Temalar İçin Pazaryeri (24 Tema)' : 'Open Marketplace for 24 Themes',
        hint: 'MARKET',
        icon: PackageOpen,
        run: () => {
          onClose();
          onOpenVault('market');
        },
      },
    ];

    return [...actionItems, ...projectItems, ...themeItems];
  }, [
    projects,
    lang,
    t,
    themeMode,
    ambientEnabled,
    hudVisible,
    onClose,
    onSelectProject,
    onSetTheme,
    onToggleLang,
    onTriggerWarp,
    onTriggerScan,
    onToggleAmbient,
    onToggleHud,
    onToggleZen,
    onOpenTerminal,
    onOpenGame,
    onOpenAssistant,
    onOpenAdmin,
    onOpenVault,
    onOpenArena,
    onOpenProfile,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase(lang === 'tr' ? 'tr' : 'en');
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLocaleLowerCase(lang === 'tr' ? 'tr' : 'en').includes(q) ||
        (item.hint ?? '').toLocaleLowerCase(lang === 'tr' ? 'tr' : 'en').includes(q)
    );
  }, [items, query, lang]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open || tab !== 'commands') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].run();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, tab, filtered, activeIndex]);

  if (!open) return null;

  const badgeIconMap: Record<AchievementId, typeof Award> = {
    warp: Zap,
    radar: Radar,
    terminal: Terminal,
    pilot: Rocket,
    theme: Palette,
    assistant: Bot,
  };

  return (
    <div
      className="animate-backdrop-fade fixed inset-0 z-[85] flex items-start justify-center bg-black/68 px-4 pt-[10vh] backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.palette.trigger}
    >
      <div
        className="animate-modal-enter w-full max-w-xl overflow-hidden rounded-2xl border border-white/14 bg-[#0a0d16]/95 shadow-2xl backdrop-blur-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar with tabs */}
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-2.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTab('commands')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                tab === 'commands'
                  ? 'bg-white/12 text-white'
                  : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-200'
              }`}
            >
              <Command className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.palette.tabs.commands}</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('achievements')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                tab === 'achievements'
                  ? 'bg-white/12 text-white'
                  : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-200'
              }`}
            >
              <Award className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              <span>{t.palette.tabs.achievements}</span>
              <span className="font-mono text-[10px] text-amber-200/90 tabular-nums">
                {achievements.unlocked.length}/{ALL_ACHIEVEMENTS.length}
              </span>
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.modal.close}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {tab === 'commands' ? (
          <>
            <div className="flex items-center gap-2.5 border-b border-white/[0.08] px-4 py-3">
              <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.palette.placeholder}
                className="w-full bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
              />
            </div>

            <div className="max-h-[340px] overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-400">{t.palette.empty}</p>
              ) : (
                filtered.map((item, idx) => {
                  const Icon = item.icon;
                  const active = idx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={item.run}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                        active
                          ? 'bg-white/12 text-white'
                          : 'text-slate-300 hover:bg-white/[0.06]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            active ? 'text-[var(--accent-c)]' : 'text-slate-400'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="truncate font-medium">{item.label}</span>
                      </span>
                      {item.hint && (
                        <span className="shrink-0 font-mono text-[10px] text-slate-400">
                          {item.hint}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>

            <div className="border-t border-white/[0.08] px-4 py-2 font-mono text-[10px] text-slate-500">
              {t.palette.hint}
            </div>
          </>
        ) : (
          <div className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="font-display text-sm font-semibold text-white">
                {t.achievements.title}
              </p>
              <span className="font-mono text-[11px] text-amber-300/90 tabular-nums">
                {t.achievements.progress
                  .replace('{done}', String(achievements.unlocked.length))
                  .replace('{total}', String(ALL_ACHIEVEMENTS.length))}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08] mb-4">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${(achievements.unlocked.length / ALL_ACHIEVEMENTS.length) * 100}%`,
                  background: 'var(--laser-gradient)',
                }}
              />
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {ALL_ACHIEVEMENTS.map((id) => {
                const unlocked = achievements.unlocked.includes(id);
                const Icon = badgeIconMap[id];
                const meta = t.achievements.items[id];
                return (
                  <div
                    key={id}
                    className={`flex items-start gap-3 rounded-xl border p-3 transition-colors ${
                      unlocked
                        ? 'border-amber-400/35 bg-amber-500/10'
                        : 'border-white/[0.07] bg-white/[0.02] opacity-65'
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        unlocked
                          ? 'bg-amber-400/20 text-amber-200'
                          : 'bg-white/[0.06] text-slate-500'
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white flex items-center gap-1.5">
                        <span className="truncate">{meta.title}</span>
                        {!unlocked && (
                          <span className="font-mono text-[9px] text-slate-500">
                            {t.achievements.locked}
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                        {meta.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
