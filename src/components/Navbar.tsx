import { useEffect, useState } from 'react';
import { Award, Command, Globe, Menu, PackageOpen, Swords, User, X } from 'lucide-react';
import { COPY, SOCIAL_LINKS, type Language } from '../data/content';

export function InstagramIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

interface NavbarProps {
  lang: Language;
  onToggleLang: () => void;
  activeSection: string;
  onSystemScan: () => void;
  onOpenPalette: (tab?: 'commands' | 'achievements') => void;
  unlockedCount: number;
  totalBadges: number;
  bxc: number;
  onOpenVault: () => void;
  onOpenArena: () => void;
  onOpenProfile: () => void;
  userVerified?: boolean;
  userLoggedIn?: boolean;
}

export function Navbar({
  lang,
  onToggleLang,
  activeSection,
  onSystemScan,
  onOpenPalette,
  unlockedCount,
  totalBadges,
  bxc,
  onOpenVault,
  onOpenArena,
  onOpenProfile,
  userVerified = false,
  userLoggedIn = false,
}: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const t = COPY[lang].nav;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const navItems = [
    { id: 'projects', href: '#projects', label: t.projects },
    { id: 'lab', href: '#lab', label: t.lab },
    { id: 'roadmap', href: '#roadmap', label: t.roadmap },
    { id: 'changelog', href: '#changelog', label: t.changelog },
    { id: 'about', href: '#about', label: t.about },
  ];

  return (
    <header
      id="burxk-navbar"
      className={`fixed inset-x-0 top-0 z-40 transition-all duration-300 ${
        scrolled
          ? 'border-b border-white/[0.08] bg-[#05060a]/78 backdrop-blur-xl shadow-[0_12px_36px_rgba(0,0,0,0.45)]'
          : 'border-b border-transparent bg-[#05060a]/30 backdrop-blur-md'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 lg:gap-4 px-3 sm:px-5 lg:px-6">
        {/* Left: BURXK Logo + clickable blinking green System Active radar trigger */}
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <a
            href="#top"
            className="group font-display text-lg font-bold tracking-[0.06em] text-white transition-colors hover:text-violet-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/70 rounded-md"
          >
            BURXK
          </a>
          <button
            type="button"
            onClick={onSystemScan}
            title={lang === 'tr' ? 'Radar taraması başlat' : 'Trigger radar scan'}
            className="hidden xl:inline-flex items-center gap-1.5 border-l border-white/12 pl-2.5 font-mono text-[11px] font-medium text-emerald-300/90 transition-colors hover:text-emerald-200 active:scale-[0.97] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 rounded"
          >
            <span
              className="h-2 w-2 rounded-full bg-emerald-400 animate-status-blink"
              aria-hidden="true"
            />
            <span>{t.systemActive}</span>
          </button>
        </div>

        {/* Center: Clean typography navigation links */}
        <nav className="hidden lg:flex items-center gap-3 xl:gap-5 min-w-0" aria-label="Primary">
          {navItems.slice(0, 1).map((item) => {
            const isActive = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={item.href}
                className={`relative whitespace-nowrap shrink-0 py-1 text-xs xl:text-[13px] font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/70 rounded ${
                  isActive ? 'text-white' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
                <span
                  className={`absolute inset-x-0 -bottom-0.5 h-px bg-gradient-to-r from-violet-400 to-blue-400 transition-opacity duration-200 ${
                    isActive ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </a>
            );
          })}
          <button
            type="button"
            onClick={onOpenVault}
            className="relative whitespace-nowrap shrink-0 py-1 text-xs xl:text-[13px] font-semibold text-amber-300 transition-colors duration-200 hover:text-amber-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70 rounded"
          >
            {t.marketplace}
          </button>
          <button
            type="button"
            onClick={onOpenArena}
            className="relative inline-flex items-center gap-1 whitespace-nowrap shrink-0 py-1 text-xs xl:text-[13px] font-semibold text-cyan-300 transition-colors duration-200 hover:text-cyan-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70 rounded"
          >
            <Swords className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.arena}</span>
          </button>
          {navItems.slice(1).map((item) => {
            const isActive = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={item.href}
                className={`relative whitespace-nowrap shrink-0 py-1 text-xs xl:text-[13px] font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/70 rounded ${
                  isActive ? 'text-white' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
                <span
                  className={`absolute inset-x-0 -bottom-0.5 h-px bg-gradient-to-r from-violet-400 to-blue-400 transition-opacity duration-200 ${
                    isActive ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </a>
            );
          })}
        </nav>

        {/* Right: BXC Vault, Profile, Command Palette, Achievements, TR/EN Toggle & Instagram */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenVault}
            title={lang === 'tr' ? 'Kozmik Kapsül & Pazar' : 'Cosmic Capsule & Market'}
            aria-label={lang === 'tr' ? 'Kozmik Kapsül & Pazar' : 'Cosmic Capsule & Market'}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/12 px-2.5 font-mono text-[11px] font-semibold text-amber-200 transition-all hover:border-amber-300/60 hover:bg-amber-500/22 cursor-pointer tabular-nums shadow-[0_0_16px_rgba(245,158,11,0.16)]"
          >
            <PackageOpen className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            <span>◈ {bxc.toLocaleString()}</span>
          </button>

          <button
            type="button"
            onClick={onOpenProfile}
            title={lang === 'tr' ? 'BURXK Profil & Hesap' : 'BURXK Profile & Account'}
            aria-label={lang === 'tr' ? 'BURXK Profil & Hesap' : 'BURXK Profile & Account'}
            className={`relative inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-all cursor-pointer shrink-0 ${
              userLoggedIn
                ? 'border-cyan-400/45 bg-cyan-500/18 text-cyan-200 hover:bg-cyan-500/28'
                : 'border-white/15 bg-white/[0.06] text-slate-100 hover:border-white/30 hover:bg-white/[0.12] hover:text-white'
            }`}
          >
            <User className="h-4 w-4" aria-hidden="true" />
            {userVerified && (
              <span
                aria-hidden="true"
                className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border border-[#05060a] bg-sky-400"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => onOpenPalette('commands')}
            title="Ctrl+K"
            aria-label={COPY[lang].palette.trigger}
            className="hidden xl:inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 font-mono text-[11px] text-slate-300 transition-colors hover:border-white/25 hover:bg-white/[0.09] hover:text-white cursor-pointer"
          >
            <Command className="h-3.5 w-3.5 text-[var(--accent-c)]" aria-hidden="true" />
            <span>Ctrl+K</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenPalette('achievements')}
            title={COPY[lang].achievements.title}
            aria-label={COPY[lang].achievements.title}
            className="hidden sm:inline-flex h-9 items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2 font-mono text-[11px] text-amber-200 transition-colors hover:border-amber-400/40 hover:bg-amber-500/15 cursor-pointer tabular-nums"
          >
            <Award className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            <span>{unlockedCount}/{totalBadges}</span>
          </button>

          <button
            type="button"
            onClick={onToggleLang}
            aria-label={lang === 'tr' ? 'Switch language to English' : 'Dili Türkçeye çevir'}
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 font-mono text-xs font-medium text-slate-200 transition-all duration-200 hover:border-violet-400/45 hover:bg-white/[0.08] hover:text-white active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/70"
          >
            <Globe className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
            <span className={lang === 'tr' ? 'text-white font-semibold' : 'text-slate-500'}>
              TR
            </span>
            <span className="text-slate-600" aria-hidden="true">/</span>
            <span className={lang === 'en' ? 'text-white font-semibold' : 'text-slate-500'}>
              EN
            </span>
          </button>

          <a
            href={SOCIAL_LINKS.instagram}
            target="_blank"
            rel="noopener noreferrer"
            title={t.instagram}
            aria-label={t.instagram}
            className="keep-light hidden 2xl:inline-flex h-9 items-center gap-2 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-3 text-xs font-semibold text-white shadow-[0_0_20px_rgba(124,58,237,0.28)] transition-all duration-200 hover:from-violet-500 hover:to-blue-500 hover:shadow-[0_0_26px_rgba(124,58,237,0.42)] active:scale-[0.98] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
          >
            <InstagramIcon className="h-3.5 w-3.5" />
            <span>{t.instagram}</span>
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? t.menuClose : t.menuOpen}
            aria-expanded={mobileOpen}
            className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-200 transition-colors hover:bg-white/[0.09] hover:text-white cursor-pointer"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Dropdown Navigation */}
      {mobileOpen && (
        <div
          id="burxk-mobile-nav"
          className="lg:hidden border-t border-white/[0.08] bg-[#070910]/95 backdrop-blur-xl animate-backdrop-fade"
        >
          <nav className="mx-auto flex max-w-6xl flex-col gap-1 px-5 py-4" aria-label="Mobile">
            <div className="mb-2 flex items-center gap-2 font-mono text-[11px] text-emerald-300/90">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-status-blink" />
              <span>{t.systemActive}</span>
            </div>
            {navItems.map((item) => (
              <a
                key={item.id}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-white/[0.06] hover:text-white"
              >
                {item.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenVault();
              }}
              className="mt-1 inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-amber-400/35 bg-amber-500/15 px-4 font-mono text-xs font-semibold text-amber-200"
            >
              <PackageOpen className="h-4 w-4" />
              <span>
                {t.marketplace} · ◈ {bxc.toLocaleString()}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenArena();
              }}
              className="mt-1 inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-4 font-mono text-xs font-semibold text-cyan-200"
            >
              <Swords className="h-4 w-4" />
              <span>{t.arena}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenProfile();
              }}
              className="mt-1 inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-cyan-400/30 bg-cyan-500/12 px-4 text-xs font-semibold text-cyan-200"
            >
              <User className="h-4 w-4" />
              <span>{lang === 'tr' ? 'Profil & Hesap' : 'Profile & Account'}</span>
            </button>
            <a
              href={SOCIAL_LINKS.instagram}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMobileOpen(false)}
              className="keep-light mt-2 inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-4 text-sm font-semibold text-white"
            >
              <InstagramIcon className="h-4 w-4" />
              <span>{t.instagram}</span>
            </a>
          </nav>
        </div>
      )}
    </header>
  );
}
