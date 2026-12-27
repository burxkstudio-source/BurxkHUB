import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeftRight,
  Check,
  CloudUpload,
  Code2,
  Copy,
  KeyRound,
  LogIn,
  LogOut,
  ShieldCheck,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import type { Language } from '../data/content';
import { COSMETIC_ITEMS, DATA_SHARDS } from '../data/cosmetics';
import type { VaultState } from '../utils/vaultStore';

export interface AuthUserProfile {
  id: string;
  username: string;
  verified: boolean;
  isDeveloper: boolean;
  vault: Record<string, unknown> | null;
  createdAt: string;
  lastLoginAt: string | null;
}

interface ProfileModalProps {
  open: boolean;
  lang: Language;
  vault: VaultState;
  authUser: AuthUserProfile | null;
  authToken: string | null;
  deviceToken: string;
  onAuthSuccess: (token: string, user: AuthUserProfile, mergeVault?: boolean) => void;
  onLogout: () => void;
  onSyncNow: () => Promise<boolean>;
  onOpenTrade?: () => void;
  onClose: () => void;
}

type AuthTab = 'login' | 'register' | 'recover';

export function VerifiedBadgeSvg({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-label="Verified">
      <circle cx="12" cy="12" r="10" fill="#38bdf8" />
      <path
        d="M8.5 12.4l2.3 2.3 4.8-5.1"
        fill="none"
        stroke="#04111d"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function DeveloperBadge({ lang }: { lang: Language }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-violet-400/45 bg-violet-500/20 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-violet-200">
      <Code2 className="h-3 w-3 text-cyan-300" />
      <span>{lang === 'tr' ? 'Developer' : 'Developer'}</span>
    </span>
  );
}

export function ProfileModal({
  open,
  lang,
  vault,
  authUser,
  authToken,
  deviceToken,
  onAuthSuccess,
  onLogout,
  onSyncNow,
  onOpenTrade,
  onClose,
}: ProfileModalProps) {
  const [tab, setTab] = useState<AuthTab>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [recoveryInput, setRecoveryInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [tradeEnabled, setTradeEnabled] = useState<boolean>(true);
  const [tradeToggleBusy, setTradeToggleBusy] = useState(false);

  // Shown exactly once after registration
  const [newRecoveryCode, setNewRecoveryCode] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [confirmedSaved, setConfirmedSaved] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setInfo(null);
  }, [open, tab]);

  useEffect(() => {
    if (!open || !authUser) return;
    let cancelled = false;
    fetch('/api/trade/state', {
      credentials: 'include',
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { me?: { tradeEnabled?: boolean } } | null) => {
        if (!cancelled && typeof data?.me?.tradeEnabled === 'boolean') {
          setTradeEnabled(data.me.tradeEnabled);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, authUser, authToken]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !newRecoveryCode) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, newRecoveryCode, onClose]);

  if (!open) return null;

  const ownedCount = Object.keys(vault.inventory).filter((id) => (vault.inventory[id] ?? 0) > 0).length;

  const handleCopyRecovery = async () => {
    if (!newRecoveryCode) return;
    try {
      await navigator.clipboard.writeText(newRecoveryCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setCopiedCode(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setSubmitting(true);

    try {
      if (tab === 'register') {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' },
          body: JSON.stringify({
            username: username.trim(),
            password,
            deviceToken,
            vault,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          token?: string;
          user?: AuthUserProfile;
          recoveryCode?: string;
          error?: string;
        };
        if (!res.ok || !data.token || !data.user || !data.recoveryCode) {
          setError(
            data.error ||
              (lang === 'tr' ? 'Kayıt oluşturulamadı.' : 'Could not create account.')
          );
          return;
        }
        setNewRecoveryCode(data.recoveryCode);
        setConfirmedSaved(false);
        setCopiedCode(false);
        onAuthSuccess(data.token, data.user, false);
        setPassword('');
      } else if (tab === 'login') {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' },
          body: JSON.stringify({
            username: username.trim(),
            password,
            deviceToken,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          token?: string;
          user?: AuthUserProfile;
          error?: string;
          code?: string;
        };
        if (!res.ok || !data.token || !data.user) {
          if (data.code === 'DEVICE_UNRECOGNIZED') {
            setError(
              lang === 'tr'
                ? 'Bu cihaz bu hesap için tanımlı değil. Lütfen "Eski Hesabı Getir" sekmesinden 16 haneli kurtarma kodunu kullan.'
                : 'Unrecognized device. Please switch to "Recover Account" and enter your 16-character recovery code.'
            );
            setTab('recover');
          } else {
            setError(
              data.error ||
                (lang === 'tr' ? 'Kullanıcı adı veya şifre hatalı.' : 'Invalid username or password.')
            );
          }
          return;
        }
        onAuthSuccess(data.token, data.user, true);
        setPassword('');
      } else {
        const res = await fetch('/api/auth/recover', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' },
          body: JSON.stringify({
            username: username.trim(),
            password,
            recoveryCode: recoveryInput.trim(),
            deviceToken,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          token?: string;
          user?: AuthUserProfile;
          error?: string;
        };
        if (!res.ok || !data.token || !data.user) {
          setError(
            data.error ||
              (lang === 'tr'
                ? 'Kurtarma kodu, kullanıcı adı veya şifre doğrulanamadı.'
                : 'Invalid username, password, or 16-character recovery code.')
          );
          return;
        }
        onAuthSuccess(data.token, data.user, true);
        setPassword('');
        setRecoveryInput('');
      }
    } catch {
      setError(
        lang === 'tr'
          ? 'Sunucuya bağlanılamadı. Lütfen tekrar dene.'
          : 'Network error. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleManualSync = async () => {
    setSyncing(true);
    setInfo(null);
    setError(null);
    const ok = await onSyncNow();
    setSyncing(false);
    if (ok) {
      setInfo(lang === 'tr' ? 'Envanter ve BXC buluta kaydedildi!' : 'Vault & BXC synced to cloud!');
    } else {
      setError(lang === 'tr' ? 'Senkronizasyon başarısız oldu.' : 'Cloud sync failed.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'tr' ? 'BURXK Profil' : 'BURXK Profile'}
    >
      <div
        className="absolute inset-0 bg-[#020308]/80 backdrop-blur-md"
        onClick={() => !newRecoveryCode && onClose()}
      />

      <div className="glass-surface relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-white/12 bg-[#070914]/95 shadow-[0_32px_90px_rgba(0,0,0,0.85)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-500/15 text-cyan-200">
              <User className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-white">
                {lang === 'tr' ? 'BURXK Hesap & Profil' : 'BURXK Account & Profile'}
              </h2>
              <p className="font-mono text-[10px] text-slate-400">
                {lang === 'tr' ? 'Cihaz korumalı · E-posta gerekmez' : 'Device-bound · No email required'}
              </p>
            </div>
          </div>
          {!newRecoveryCode && (
            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'tr' ? 'Kapat' : 'Close'}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="p-5">
          {/* ONE-TIME 16-CHAR RECOVERY CODE DISPLAY */}
          {newRecoveryCode ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-amber-400/45 bg-amber-500/12 p-4 text-center">
                <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-amber-400/20 text-amber-300">
                  <KeyRound className="h-5 w-5" />
                </div>
                <h3 className="font-display text-base font-bold text-white">
                  {lang === 'tr'
                    ? '16 Haneli Kurtarma Kodun'
                    : 'Your 16-Character Recovery Code'}
                </h3>
                <p className="mt-1 text-xs text-amber-100/85">
                  {lang === 'tr'
                    ? 'Bu kod yalnızca bir kez gösterilir! Başka bir cihazdan giriş yaparken bu kodu kullanacaksın. Güvenli bir yere kaydet.'
                    : 'This code is shown only once! You will need it to authorize this account on any new device. Save it somewhere safe.'}
                </p>

                <div className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-amber-300/40 bg-black/50 px-3 py-3 font-mono text-base font-bold tracking-widest text-amber-200 select-all">
                  {newRecoveryCode}
                </div>

                <button
                  type="button"
                  onClick={handleCopyRecovery}
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-amber-300"
                >
                  {copiedCode ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copiedCode
                    ? lang === 'tr'
                      ? 'Kopyalandı!'
                      : 'Copied!'
                    : lang === 'tr'
                    ? 'Kodu Kopyala'
                    : 'Copy Code'}
                </button>
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={confirmedSaved}
                  onChange={(e) => setConfirmedSaved(e.target.checked)}
                  className="h-4 w-4 rounded accent-cyan-400"
                />
                <span>
                  {lang === 'tr'
                    ? 'Kurtarma kodumu güvenli bir yere kaydettim.'
                    : 'I have saved my recovery code in a safe place.'}
                </span>
              </label>

              <button
                type="button"
                disabled={!confirmedSaved}
                onClick={() => setNewRecoveryCode(null)}
                className="w-full rounded-xl bg-white py-2.5 text-xs font-bold text-slate-950 transition hover:bg-cyan-100 disabled:cursor-not-allowed disabled:opacity-35"
              >
                {lang === 'tr' ? 'Profilime Geç' : 'Continue to Profile'}
              </button>
            </div>
          ) : authUser ? (
            /* AUTHENTICATED PROFILE VIEW */
            <div className="space-y-4">
              <div className="flex items-center gap-3.5 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-violet-400/35 bg-gradient-to-br from-violet-600/35 to-cyan-500/30 font-display text-lg font-bold text-white uppercase">
                  {authUser.username.slice(0, 2)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate font-display text-lg font-bold text-white">
                      @{authUser.username}
                    </span>
                    {authUser.verified && <VerifiedBadgeSvg className="h-4.5 w-4.5 shrink-0" />}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    {authUser.verified && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-sky-200">
                        <ShieldCheck className="h-3 w-3" />
                        {lang === 'tr' ? 'Mavi Tik' : 'Verified'}
                      </span>
                    )}
                    {authUser.isDeveloper && <DeveloperBadge lang={lang} />}
                    {!authUser.verified && !authUser.isDeveloper && (
                      <span className="font-mono text-[10px] text-slate-400">
                        {lang === 'tr' ? 'Kozmik Kaşif' : 'Cosmic Explorer'}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                  <div className="font-mono text-sm font-bold text-amber-300">
                    ◈ {vault.bxc.toLocaleString()}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-400">BXC</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                  <div className="font-mono text-sm font-bold text-cyan-300">
                    {vault.shardsFound.length}/{DATA_SHARDS.length}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                    {lang === 'tr' ? 'Parçacık' : 'Shards'}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                  <div className="font-mono text-sm font-bold text-violet-300">
                    {ownedCount}/{COSMETIC_ITEMS.length}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                    {lang === 'tr' ? 'Eşya' : 'Items'}
                  </div>
                </div>
              </div>

              {/* Trade Status Toggle on User Profile */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-black/30 px-4 py-3">
                <div>
                  <p className="text-xs font-semibold text-white">
                    {lang === 'tr' ? 'BURXK Trade Durumu' : 'BURXK Trade Status'}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {tradeEnabled
                      ? lang === 'tr'
                        ? '🟢 Takasa Açık — Teklif alabilirsin'
                        : '🟢 Open — Can receive offers'
                      : lang === 'tr'
                        ? '🔴 Takasa Kapalı — Teklif engellenir'
                        : '🔴 Closed — Offers disabled'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={tradeToggleBusy}
                    onClick={async () => {
                      setTradeToggleBusy(true);
                      try {
                        const next = !tradeEnabled;
                        const res = await fetch('/api/trade/settings', {
                          method: 'PUT',
                          credentials: 'include',
                          headers: {
                            'Content-Type': 'application/json',
                            'X-Requested-With': 'fetch',
                            ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
                          },
                          body: JSON.stringify({ tradeEnabled: next }),
                        });
                        if (res.ok) {
                          setTradeEnabled(next);
                        }
                      } finally {
                        setTradeToggleBusy(false);
                      }
                    }}
                    className={`rounded-xl border px-3 py-1.5 text-[11px] font-bold transition cursor-pointer disabled:opacity-50 ${
                      tradeEnabled
                        ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                        : 'border-rose-400/45 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                    }`}
                  >
                    {tradeEnabled ? (lang === 'tr' ? 'Kapat' : 'Close') : lang === 'tr' ? 'Aç' : 'Open'}
                  </button>
                  {onOpenTrade && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenTrade();
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-violet-400/45 bg-violet-500/20 px-3 py-1.5 text-[11px] font-bold text-violet-100 hover:bg-violet-500/30 cursor-pointer"
                    >
                      <ArrowLeftRight className="h-3 w-3" />
                      <span>Trade</span>
                    </button>
                  )}
                </div>
              </div>

              {info && (
                <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/12 px-3 py-2 text-xs text-emerald-200">
                  {info}
                </div>
              )}
              {error && (
                <div className="rounded-xl border border-rose-400/35 bg-rose-500/12 px-3 py-2 text-xs text-rose-200">
                  {error}
                </div>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={syncing}
                  onClick={handleManualSync}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-cyan-400/35 bg-cyan-500/15 py-2.5 text-xs font-bold text-cyan-100 transition hover:bg-cyan-500/25 disabled:opacity-50"
                >
                  <CloudUpload className="h-4 w-4" />
                  {syncing
                    ? lang === 'tr'
                      ? 'Eşitleniyor...'
                      : 'Syncing...'
                    : lang === 'tr'
                    ? 'Buluta Eşitle'
                    : 'Sync to Cloud'}
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-rose-500/20 hover:text-rose-200"
                >
                  <LogOut className="h-4 w-4" />
                  {lang === 'tr' ? 'Çıkış' : 'Logout'}
                </button>
              </div>
            </div>
          ) : (
            /* LOGIN / REGISTER / RECOVER TABS */
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-1 rounded-xl border border-white/10 bg-black/35 p-1">
                {(
                  [
                    { id: 'login' as const, icon: LogIn, label: lang === 'tr' ? 'Giriş' : 'Login' },
                    { id: 'register' as const, icon: UserPlus, label: lang === 'tr' ? 'Kayıt Ol' : 'Register' },
                    { id: 'recover' as const, icon: KeyRound, label: lang === 'tr' ? 'Eski Hesap' : 'Recover' },
                  ]
                ).map(({ id, icon: Icon, label }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTab(id)}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-[11px] font-semibold transition ${
                      tab === id
                        ? 'bg-violet-500/25 text-white shadow-[0_0_16px_rgba(124,58,237,0.3)]'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              <form onSubmit={handleSubmit} className="space-y-3">
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-slate-400">
                    {lang === 'tr' ? 'Kullanıcı Adı' : 'Username'}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={24}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="burxk_pilot"
                    autoComplete="username"
                    className="w-full rounded-xl border border-white/12 bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-slate-400">
                    {lang === 'tr' ? 'Şifre' : 'Password'}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    maxLength={128}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    autoComplete={tab === 'register' ? 'new-password' : 'current-password'}
                    className="w-full rounded-xl border border-white/12 bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
                  />
                </div>

                {tab === 'recover' && (
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-amber-300">
                      {lang === 'tr'
                        ? '16 Haneli Kurtarma Kodu'
                        : '16-Character Recovery Code'}
                    </label>
                    <input
                      type="text"
                      required
                      value={recoveryInput}
                      onChange={(e) => setRecoveryInput(e.target.value.toUpperCase())}
                      placeholder="XXXX-XXXX-XXXX-XXXX"
                      className="w-full rounded-xl border border-amber-400/35 bg-black/40 px-3.5 py-2.5 font-mono text-sm tracking-wider text-amber-200 placeholder:text-slate-500 focus:border-amber-300 focus:outline-none"
                    />
                  </div>
                )}

                {error && (
                  <div className="rounded-xl border border-rose-400/35 bg-rose-500/12 px-3 py-2 text-xs text-rose-200">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 py-2.5 text-xs font-bold text-white shadow-[0_8px_24px_rgba(124,58,237,0.35)] transition hover:brightness-110 disabled:opacity-50"
                >
                  {submitting
                    ? lang === 'tr'
                      ? 'İşleniyor...'
                      : 'Please wait...'
                    : tab === 'register'
                    ? lang === 'tr'
                      ? 'Hesap Oluştur & Kurtarma Kodu Al'
                      : 'Create Account & Get Recovery Code'
                    : tab === 'recover'
                    ? lang === 'tr'
                      ? 'Bu Cihazı Yetkilendir ve Getir'
                      : 'Authorize Device & Recover'
                    : lang === 'tr'
                    ? 'Giriş Yap'
                    : 'Sign In'}
                </button>
              </form>

              <p className="text-center font-mono text-[10px] leading-relaxed text-slate-500">
                {tab === 'register'
                  ? lang === 'tr'
                    ? 'E-posta istenmez. Kayıt sonrası 16 haneli tek seferlik kurtarma kodun oluşturulur.'
                    : 'No email required. A one-time 16-character recovery code is generated upon signup.'
                  : tab === 'recover'
                  ? lang === 'tr'
                    ? 'Yeni cihazdan giriş için şifre ve 16 haneli kurtarma kodu birlikte doğrulanır.'
                    : 'Password and 16-character recovery code are both verified to authorize a new device.'
                  : lang === 'tr'
                  ? 'Başka bir cihazdan geliyorsan "Eski Hesap" sekmesini kullan.'
                  : 'Switching devices? Use the "Recover" tab with your 16-char code.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
