import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Ban,
  Box,
  Check,
  CheckCircle2,
  Clock,
  Flag,
  Lock,
  LogIn,
  MousePointer2,
  Palette,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  UserCheck,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import {
  RARITY_META,
  getCosmeticById,
  type CosmeticCategory,
  type CosmeticItem,
} from '../data/cosmetics';
import type { Language } from '../data/content';
import type { VaultState } from '../utils/vaultStore';
import type {
  EnrichedTradeOffer,
  TradeUserSummary,
} from '../shared/tradeLogic';
import type { AuthUserProfile } from './ProfileModal';
import { DeveloperBadge, VerifiedBadgeSvg } from './ProfileModal';

interface TradeCenterProps {
  lang: Language;
  authUser: AuthUserProfile | null;
  authToken: string | null;
  vault: VaultState;
  onOpenProfile: () => void;
  onSyncVaultBeforeTrade: () => Promise<boolean>;
  onVaultAdoptedFromTrade: (rawVault: Record<string, unknown>) => void;
  onNotify: (msg: string) => void;
}

interface TradeStateResponse {
  me: TradeUserSummary;
  partners: TradeUserSummary[];
  offers: EnrichedTradeOffer[];
  blockedUserIds: string[];
  blockedUsers: Array<{ id: string; username: string }>;
}

type TradeSubTab = 'partners' | 'offers' | 'blocked';
type ItemCatFilter = 'all' | CosmeticCategory;

function catIcon(cat: CosmeticCategory) {
  if (cat === 'theme') return Palette;
  if (cat === 'cursor') return MousePointer2;
  if (cat === 'trail') return Wand2;
  return Box;
}

function formatShortDate(iso: string, lang: Language): string {
  try {
    return new Date(iso).toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function TradeItemChip({
  itemId,
  qty,
  lang,
}: {
  itemId: string;
  qty: number;
  lang: Language;
}) {
  const item = getCosmeticById(itemId);
  if (!item) {
    return (
      <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 text-[11px] text-slate-300">
        {itemId} ×{qty}
      </span>
    );
  }
  const rMeta = RARITY_META[item.rarity];
  const Icon = catIcon(item.category);
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium"
      style={{
        borderColor: `${rMeta.color}55`,
        background: `${rMeta.color}16`,
        color: '#f8fafc',
      }}
    >
      <Icon className="h-3 w-3 shrink-0" style={{ color: rMeta.color }} aria-hidden="true" />
      <span className="truncate max-w-[140px]">{item.name[lang]}</span>
      {qty > 1 && <span className="font-mono text-[10px] text-amber-300">×{qty}</span>}
    </span>
  );
}

export function TradeCenter({
  lang,
  authUser,
  authToken,
  onOpenProfile,
  onSyncVaultBeforeTrade,
  onVaultAdoptedFromTrade,
  onNotify,
}: TradeCenterProps) {
  const isTr = lang === 'tr';
  const [subTab, setSubTab] = useState<TradeSubTab>('partners');
  const [state, setState] = useState<TradeStateResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [onlyOpenTrades, setOnlyOpenTrades] = useState(false);
  const [onlyNearLevel, setOnlyNearLevel] = useState(false);

  // Side-by-side Trade Composer / Partner Profile Modal
  const [activePartner, setActivePartner] = useState<TradeUserSummary | null>(null);
  const [editingCounterOffer, setEditingCounterOffer] = useState<EnrichedTradeOffer | null>(null);
  const [mySelected, setMySelected] = useState<Record<string, number>>({});
  const [partnerSelected, setPartnerSelected] = useState<Record<string, number>>({});
  const [myCatFilter, setMyCatFilter] = useState<ItemCatFilter>('all');
  const [partnerCatFilter, setPartnerCatFilter] = useState<ItemCatFilter>('all');
  const [tradeNote, setTradeNote] = useState('');

  // Report modal state
  const [reportTarget, setReportTarget] = useState<{
    userId: string;
    username: string;
    tradeId?: string;
  } | null>(null);
  const [reportReason, setReportReason] = useState('unfair_spam');
  const [reportDetails, setReportDetails] = useState('');

  const authHeaders = useMemo(() => {
    const h: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'fetch',
    };
    if (authToken) h.Authorization = `Bearer ${authToken}`;
    return h;
  }, [authToken]);

  const loadTradeState = useCallback(
    async (syncFirst = false) => {
      if (!authUser) {
        setState(null);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        if (syncFirst) {
          await onSyncVaultBeforeTrade().catch(() => false);
        }
        const res = await fetch('/api/trade/state', {
          credentials: 'include',
          headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
        });
        const data = (await res.json().catch(() => ({}))) as TradeStateResponse & {
          error?: string;
        };
        if (!res.ok) {
          setError(data.error || (isTr ? 'Takas verisi yüklenemedi.' : 'Failed to load trade state.'));
          return;
        }
        setState(data);
      } catch {
        setError(isTr ? 'Sunucuya bağlanılamadı.' : 'Network error loading trade state.');
      } finally {
        setLoading(false);
      }
    },
    [authUser, authToken, isTr, onSyncVaultBeforeTrade]
  );

  useEffect(() => {
    void loadTradeState(true);
  }, [loadTradeState]);

  const handleToggleTradeStatus = async () => {
    if (!state) return;
    setBusy(true);
    try {
      const next = !state.me.tradeEnabled;
      const res = await fetch('/api/trade/settings', {
        method: 'PUT',
        credentials: 'include',
        headers: authHeaders,
        body: JSON.stringify({ tradeEnabled: next }),
      });
      const data = (await res.json().catch(() => ({}))) as { tradeEnabled?: boolean; error?: string };
      if (!res.ok) {
        onNotify(data.error || (isTr ? 'Durum güncellenemedi.' : 'Failed to update trade status.'));
        return;
      }
      setState((prev) =>
        prev ? { ...prev, me: { ...prev.me, tradeEnabled: Boolean(data.tradeEnabled) } } : prev
      );
      onNotify(
        data.tradeEnabled
          ? isTr
            ? '🟢 Takas durumun Açık olarak ayarlandı.'
            : '🟢 Trade status set to Open.'
          : isTr
            ? '🔴 Takas durumun Kapalı olarak ayarlandı.'
            : '🔴 Trade status set to Closed.'
      );
    } finally {
      setBusy(false);
    }
  };

  const openPartnerRoom = (partner: TradeUserSummary, counterOffer?: EnrichedTradeOffer) => {
    setActivePartner(partner);
    setEditingCounterOffer(counterOffer ?? null);
    if (counterOffer && state) {
      const amSender = counterOffer.senderId === state.me.id;
      setMySelected(amSender ? { ...counterOffer.senderItems } : { ...counterOffer.recipientItems });
      setPartnerSelected(
        amSender ? { ...counterOffer.recipientItems } : { ...counterOffer.senderItems }
      );
      setTradeNote(counterOffer.note || '');
    } else {
      setMySelected({});
      setPartnerSelected({});
      setTradeNote('');
    }
    setMyCatFilter('all');
    setPartnerCatFilter('all');
  };

  const toggleItemQty = (
    setter: React.Dispatch<React.SetStateAction<Record<string, number>>>,
    itemId: string,
    maxAvailable: number,
    delta: number
  ) => {
    setter((prev) => {
      const next = { ...prev };
      const cur = next[itemId] ?? 0;
      const target = Math.max(0, Math.min(maxAvailable, cur + delta));
      if (target <= 0) {
        delete next[itemId];
      } else {
        next[itemId] = target;
      }
      return next;
    });
  };

  const handleSendOrCounterOffer = async () => {
    if (!state || !activePartner) return;
    const myCount = Object.values(mySelected).reduce((a, b) => a + b, 0);
    const partnerCount = Object.values(partnerSelected).reduce((a, b) => a + b, 0);
    if (myCount === 0 || partnerCount === 0) {
      onNotify(
        isTr
          ? 'Her iki taraftan da en az 1 ürün seçmelisin.'
          : 'Select at least 1 item on both sides.'
      );
      return;
    }

    setBusy(true);
    try {
      await onSyncVaultBeforeTrade();
      if (editingCounterOffer) {
        const amSender = editingCounterOffer.senderId === state.me.id;
        const senderItems = amSender ? mySelected : partnerSelected;
        const recipientItems = amSender ? partnerSelected : mySelected;
        const res = await fetch(
          `/api/trade/offers/${encodeURIComponent(editingCounterOffer.id)}/counter`,
          {
            method: 'POST',
            credentials: 'include',
            headers: authHeaders,
            body: JSON.stringify({ senderItems, recipientItems, note: tradeNote }),
          }
        );
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          onNotify(data.error || (isTr ? 'Karşı teklif gönderilemedi.' : 'Counteroffer failed.'));
          return;
        }
        onNotify(isTr ? 'Karşı teklif gönderildi!' : 'Counteroffer sent!');
      } else {
        const res = await fetch('/api/trade/offers', {
          method: 'POST',
          credentials: 'include',
          headers: authHeaders,
          body: JSON.stringify({
            recipientId: activePartner.id,
            senderItems: mySelected,
            recipientItems: partnerSelected,
            note: tradeNote,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          onNotify(data.error || (isTr ? 'Takas teklifi gönderilemedi.' : 'Failed to send offer.'));
          return;
        }
        onNotify(
          isTr
            ? `@${activePartner.username} kullanıcısına takas teklifi gönderildi!`
            : `Trade offer sent to @${activePartner.username}!`
        );
      }
      setActivePartner(null);
      setEditingCounterOffer(null);
      setSubTab('offers');
      await loadTradeState(false);
    } finally {
      setBusy(false);
    }
  };

  const handleOfferAction = async (
    offer: EnrichedTradeOffer,
    action: 'accept' | 'confirm' | 'decline'
  ) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/trade/offers/${encodeURIComponent(offer.id)}/${action}`, {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders,
        body: JSON.stringify({}),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        executed?: boolean;
        myVault?: Record<string, unknown>;
        error?: string;
      };
      if (!res.ok) {
        onNotify(data.error || (isTr ? 'İşlem tamamlanamadı.' : 'Action failed.'));
        return;
      }

      if (action === 'accept') {
        onNotify(
          isTr
            ? 'Teklif kabul edildi! İşlemi tamamlamak için iki tarafın da Son Onayı vermesi gerekir.'
            : 'Terms accepted! Both parties must now give Final Confirmation.'
        );
      } else if (action === 'confirm') {
        if (data.executed && data.myVault) {
          onVaultAdoptedFromTrade(data.myVault);
          onNotify(
            isTr
              ? 'Takas başarıyla tamamlandı! Ürünler envanterlere aktarıldı.'
              : 'Trade completed atomically! Items swapped cleanly.'
          );
        } else {
          onNotify(
            isTr
              ? 'Son onayın kaydedildi. Karşı tarafın son onayı bekleniyor.'
              : 'Final confirmation saved. Waiting for partner confirmation.'
          );
        }
      } else {
        onNotify(isTr ? 'Takas sonlandırıldı.' : 'Trade closed.');
      }

      await loadTradeState(false);
    } finally {
      setBusy(false);
    }
  };

  const handleBlockUser = async (targetUserId: string, username: string, blocked: boolean) => {
    setBusy(true);
    try {
      const res = await fetch('/api/trade/block', {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders,
        body: JSON.stringify({ targetUserId, blocked }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        onNotify(data.error || (isTr ? 'Engelleme güncellenemedi.' : 'Block update failed.'));
        return;
      }
      if (blocked && activePartner?.id === targetUserId) {
        setActivePartner(null);
      }
      onNotify(
        blocked
          ? isTr
            ? `@${username} engellendi ve aktif takaslar iptal edildi.`
            : `@${username} blocked and active trades cancelled.`
          : isTr
            ? `@${username} engeli kaldırıldı.`
            : `Unblocked @${username}.`
      );
      await loadTradeState(false);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    setBusy(true);
    try {
      const res = await fetch('/api/trade/report', {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders,
        body: JSON.stringify({
          reportedUserId: reportTarget.userId,
          tradeId: reportTarget.tradeId,
          reason: reportReason,
          details: reportDetails,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        onNotify(data.error || (isTr ? 'Bildirim gönderilemedi.' : 'Failed to submit report.'));
        return;
      }
      onNotify(
        isTr
          ? `@${reportTarget.username} hakkında takas bildirimi kaydedildi.`
          : `Trade report submitted for @${reportTarget.username}.`
      );
      setReportTarget(null);
      setReportDetails('');
    } finally {
      setBusy(false);
    }
  };

  // Filtered partners list
  const filteredPartners = useMemo(() => {
    if (!state) return [];
    const q = search.trim().toLowerCase();
    return state.partners.filter((p) => {
      if (onlyOpenTrades && !p.tradeEnabled) return false;
      if (onlyNearLevel && p.levelDiff > 3) return false;
      if (!q) return true;
      return p.username.toLowerCase().includes(q);
    });
  }, [state, search, onlyOpenTrades, onlyNearLevel]);

  const activeOffersCount = useMemo(() => {
    if (!state) return 0;
    return state.offers.filter(
      (o) => o.status === 'pending' || o.status === 'countered' || o.status === 'awaiting_final'
    ).length;
  }, [state]);

  // Require Login Gate
  if (!authUser) {
    return (
      <div className="mx-auto max-w-2xl rounded-3xl border border-violet-400/30 bg-gradient-to-br from-[#0e0b1a]/95 via-[#090d1a]/95 to-[#0d111e]/95 p-8 text-center shadow-[0_24px_60px_rgba(124,58,237,0.2)]">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-violet-400/40 bg-violet-500/20 text-violet-200">
          <ArrowLeftRight className="h-7 w-7" aria-hidden="true" />
        </div>
        <h3 className="font-display text-2xl font-bold text-white">BURXK Trade</h3>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-300">
          {isTr
            ? 'Diğer BURXK kullanıcılarıyla seviyene göre eşleşmek, profilleri incelemek ve çift taraflı güvenli ürün takası yapmak için hesabına giriş yap.'
            : 'Sign in with your BURXK account to match with collectors near your level and securely swap themes, cursors, trails, and 3D objects.'}
        </p>
        <button
          type="button"
          onClick={onOpenProfile}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 via-blue-500 to-amber-400 px-6 py-3 text-sm font-bold text-zinc-950 transition hover:brightness-110 cursor-pointer"
        >
          <LogIn className="h-4 w-4" aria-hidden="true" />
          <span>{isTr ? 'Giriş Yap / Hesap Oluştur' : 'Sign In / Create Account'}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Profile & Trade Controls Bar */}
      <section className="relative overflow-hidden rounded-3xl border border-violet-400/30 bg-gradient-to-r from-violet-950/50 via-[#0b1020]/90 to-amber-950/30 p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl border border-amber-400/40 bg-gradient-to-br from-violet-600/40 via-blue-500/25 to-amber-500/30 font-display text-lg font-bold uppercase text-white">
              {authUser.username.slice(0, 2)}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-lg font-bold text-white sm:text-xl">
                  @{authUser.username}
                </h3>
                {authUser.verified && <VerifiedBadgeSvg className="h-4 w-4" />}
                {authUser.isDeveloper && <DeveloperBadge lang={lang} />}
                {state && (
                  <span className="rounded-full border border-violet-400/40 bg-violet-500/20 px-2.5 py-0.5 font-mono text-[11px] font-bold text-violet-200">
                    Lv. {state.me.level}
                  </span>
                )}
              </div>
              {state && (
                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
                  <span>
                    {isTr ? 'Koleksiyon:' : 'Collection:'}{' '}
                    <strong className="font-mono text-amber-300">
                      ◈ {state.me.collectionValue.toLocaleString()}
                    </strong>
                  </span>
                  <span>
                    {isTr ? 'Takaslık Ürün:' : 'Tradeable:'}{' '}
                    <strong className="font-mono text-sky-300">{state.me.tradeableCount}</strong>
                  </span>
                  <span>
                    {isTr ? 'Tamamlanan Takas:' : 'Completed:'}{' '}
                    <strong className="font-mono text-emerald-300">{state.me.completedTrades}</strong>
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Persistent Open / Closed Trade Toggle + Refresh */}
          <div className="flex flex-wrap items-center gap-2.5">
            {state && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleToggleTradeStatus()}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition cursor-pointer disabled:opacity-50 ${
                  state.me.tradeEnabled
                    ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                    : 'border-rose-400/45 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                }`}
              >
                <span aria-hidden="true">{state.me.tradeEnabled ? '🟢' : '🔴'}</span>
                <span>
                  {state.me.tradeEnabled
                    ? isTr
                      ? 'Takasa Açık'
                      : 'Trade Open'
                    : isTr
                      ? 'Takasa Kapalı'
                      : 'Trade Closed'}
                </span>
              </button>
            )}

            <button
              type="button"
              disabled={loading}
              onClick={() => void loadTradeState(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/[0.12] cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{isTr ? 'Yenile' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        {/* Trade Sub-navigation */}
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/[0.08] pt-4">
          <button
            type="button"
            onClick={() => setSubTab('partners')}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
              subTab === 'partners'
                ? 'border-violet-400/60 bg-violet-500/25 text-white'
                : 'border-white/10 bg-white/[0.04] text-slate-300 hover:text-white'
            }`}
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isTr
                ? `Eşleşen Kullanıcılar (${state?.partners.length ?? 0})`
                : `Matched Traders (${state?.partners.length ?? 0})`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('offers')}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
              subTab === 'offers'
                ? 'border-sky-400/60 bg-sky-500/25 text-white'
                : 'border-white/10 bg-white/[0.04] text-slate-300 hover:text-white'
            }`}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isTr
                ? `Takaslarım (${state?.offers.length ?? 0})`
                : `My Trades (${state?.offers.length ?? 0})`}
            </span>
            {activeOffersCount > 0 && (
              <span className="rounded-full bg-amber-400 px-1.5 py-0.5 font-mono text-[10px] font-bold text-zinc-950">
                {activeOffersCount}
              </span>
            )}
          </button>

          {state && state.blockedUsers.length > 0 && (
            <button
              type="button"
              onClick={() => setSubTab('blocked')}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                subTab === 'blocked'
                  ? 'border-rose-400/60 bg-rose-500/25 text-white'
                  : 'border-white/10 bg-white/[0.04] text-slate-300 hover:text-white'
              }`}
            >
              <Ban className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isTr
                  ? `Engellenenler (${state.blockedUsers.length})`
                  : `Blocked (${state.blockedUsers.length})`}
              </span>
            </button>
          )}
        </div>
      </section>

      {error && (
        <div className="rounded-2xl border border-rose-400/35 bg-rose-500/12 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* SUB-TAB 1: MATCHED PARTNERS */}
      {subTab === 'partners' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative min-w-[220px] flex-1 max-w-md">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                aria-hidden="true"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isTr ? 'Kullanıcı adı ara...' : 'Search username...'}
                className="w-full rounded-xl border border-white/12 bg-white/[0.04] py-2 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-violet-400/60 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setOnlyOpenTrades((v) => !v)}
                className={`rounded-xl border px-3 py-2 text-xs font-medium transition cursor-pointer ${
                  onlyOpenTrades
                    ? 'border-emerald-400/50 bg-emerald-500/18 text-emerald-200'
                    : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.08]'
                }`}
              >
                🟢 {isTr ? 'Yalnızca Takasa Açıklar' : 'Open Only'}
              </button>
              <button
                type="button"
                onClick={() => setOnlyNearLevel((v) => !v)}
                className={`rounded-xl border px-3 py-2 text-xs font-medium transition cursor-pointer ${
                  onlyNearLevel
                    ? 'border-violet-400/50 bg-violet-500/18 text-violet-200'
                    : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.08]'
                }`}
              >
                <Sparkles className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                {isTr ? 'Seviyeme Yakın (±3 Lv)' : 'Near My Level (±3 Lv)'}
              </button>
            </div>
          </div>

          {loading && !state ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.02] py-16 text-center text-sm text-slate-400">
              {isTr ? 'Eşleşmeler yükleniyor...' : 'Loading matched collectors...'}
            </div>
          ) : filteredPartners.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.02] px-6 py-14 text-center">
              <p className="font-display text-base font-semibold text-white">
                {isTr ? 'Eşleşen aktif kullanıcı bulunamadı' : 'No matching users found yet'}
              </p>
              <p className="mt-1.5 text-xs text-slate-400">
                {isTr
                  ? 'Filtreleri gevşetebilir veya diğer BURXK kullanıcıları kayıt olup koleksiyon kurdukça burada listelenir.'
                  : 'Adjust your filters or wait for other registered BURXK collectors to join.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredPartners.map((partner) => (
                <article
                  key={partner.id}
                  className="group flex flex-col justify-between rounded-2xl border border-violet-400/25 bg-gradient-to-b from-white/[0.045] to-black/30 p-5 transition duration-300 hover:-translate-y-0.5 hover:border-violet-400/55 hover:shadow-[0_14px_34px_rgba(124,58,237,0.18)]"
                >
                  <div>
                    {/* Header Row */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-blue-400/35 bg-gradient-to-br from-violet-600/30 to-sky-500/25 font-display text-sm font-bold uppercase text-white">
                          {partner.username.slice(0, 2)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h4 className="truncate font-display text-base font-bold text-white">
                              @{partner.username}
                            </h4>
                            {partner.verified && <VerifiedBadgeSvg className="h-4 w-4 shrink-0" />}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                            <span className="rounded-md border border-violet-400/35 bg-violet-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-violet-200">
                              Lv. {partner.level}
                            </span>
                            {partner.isDeveloper && <DeveloperBadge lang={lang} />}
                          </div>
                        </div>
                      </div>

                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-1 text-[10.5px] font-semibold whitespace-nowrap ${
                          partner.tradeEnabled
                            ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                            : 'border-rose-400/40 bg-rose-500/15 text-rose-200'
                        }`}
                      >
                        {partner.tradeEnabled
                          ? isTr
                            ? '🟢 Açık'
                            : '🟢 Open'
                          : isTr
                            ? '🔴 Kapalı'
                            : '🔴 Closed'}
                      </span>
                    </div>

                    {/* Compatibility Bar */}
                    <div className="mt-4 rounded-xl border border-white/[0.08] bg-black/35 p-3">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-400">
                          {isTr ? 'Seviye & Envanter Uyumu' : 'Match Compatibility'}
                        </span>
                        <span className="font-mono font-bold text-amber-300">
                          %{partner.matchScore}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-violet-500 via-sky-400 to-amber-400"
                          style={{ width: `${partner.matchScore}%` }}
                        />
                      </div>
                      <p className="mt-2 text-[11px] text-slate-400">
                        {partner.levelDiff === 0
                          ? isTr
                            ? 'Tam senin seviyende'
                            : 'Exact same level'
                          : isTr
                            ? `Seviye farkı: ±${partner.levelDiff}`
                            : `Level diff: ±${partner.levelDiff}`}
                        {partner.complementaryForMe > 0 &&
                          (isTr
                            ? ` · Sende olmayan ${partner.complementaryForMe} ürün`
                            : ` · ${partner.complementaryForMe} items you need`)}
                      </p>
                    </div>

                    {/* Collection Summary */}
                    <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-lg border border-white/[0.07] bg-white/[0.025] py-2">
                        <div className="font-mono text-xs font-bold text-amber-300">
                          ◈ {partner.collectionValue.toLocaleString()}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {isTr ? 'Değer' : 'Value'}
                        </div>
                      </div>
                      <div className="rounded-lg border border-white/[0.07] bg-white/[0.025] py-2">
                        <div className="font-mono text-xs font-bold text-sky-300">
                          {partner.tradeableCount}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {isTr ? 'Takaslık' : 'Tradeable'}
                        </div>
                      </div>
                      <div className="rounded-lg border border-white/[0.07] bg-white/[0.025] py-2">
                        <div className="font-mono text-xs font-bold text-emerald-300">
                          {partner.completedTrades}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {isTr ? 'Takas' : 'Trades'}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer Action */}
                  <div className="mt-4 flex items-center gap-2 border-t border-white/[0.08] pt-3">
                    <button
                      type="button"
                      onClick={() => openPartnerRoom(partner)}
                      className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition cursor-pointer ${
                        partner.tradeEnabled
                          ? 'bg-gradient-to-r from-violet-500 via-blue-500 to-amber-400 text-zinc-950 hover:brightness-110'
                          : 'border border-white/15 bg-white/[0.05] text-slate-200 hover:bg-white/[0.1]'
                      }`}
                    >
                      <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {partner.tradeEnabled
                          ? isTr
                            ? 'Profil & Takas Başlat'
                            : 'Inspect & Trade'
                          : isTr
                            ? 'Profili İncele (Kapalı)'
                            : 'Inspect Profile (Closed)'}
                      </span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: ACTIVE & COMPLETED TRADES LEDGER */}
      {subTab === 'offers' && (
        <div className="space-y-4">
          {!state || state.offers.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.02] px-6 py-14 text-center">
              <p className="font-display text-base font-semibold text-white">
                {isTr ? 'Henüz bir takas teklifi yok' : 'No trade offers yet'}
              </p>
              <p className="mt-1.5 text-xs text-slate-400">
                {isTr
                  ? 'Eşleşen Kullanıcılar sekmesinden bir koleksiyonerin profiline girerek ilk takasını başlatabilirsin.'
                  : 'Open any matched collector profile to propose your first trade.'}
              </p>
            </div>
          ) : (
            state.offers.map((offer) => {
              const amSender = offer.senderId === state.me.id;
              const partnerId = amSender ? offer.recipientId : offer.senderId;
              const partnerUsername = amSender ? offer.recipientUsername : offer.senderUsername;
              const partnerVerified = amSender ? offer.recipientVerified : offer.senderVerified;
              const partnerLevel = amSender ? offer.recipientLevel : offer.senderLevel;
              const myOffered = amSender ? offer.senderItems : offer.recipientItems;
              const theirOffered = amSender ? offer.recipientItems : offer.senderItems;
              const myConfirmed = amSender ? offer.senderConfirmed : offer.recipientConfirmed;
              const theirConfirmed = amSender ? offer.recipientConfirmed : offer.senderConfirmed;
              const isInitiator = offer.initiatorId === state.me.id;
              const isActive =
                offer.status === 'pending' ||
                offer.status === 'countered' ||
                offer.status === 'awaiting_final';
              const partnerObj = state.partners.find((p) => p.id === partnerId) ?? null;

              return (
                <article
                  key={offer.id}
                  className="rounded-2xl border border-white/12 bg-white/[0.03] p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-sm font-bold text-white">
                        @{partnerUsername}
                      </span>
                      {partnerVerified && <VerifiedBadgeSvg className="h-3.5 w-3.5" />}
                      <span className="rounded-md border border-violet-400/35 bg-violet-500/15 px-1.5 py-0.5 font-mono text-[10px] text-violet-200">
                        Lv. {partnerLevel}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {formatShortDate(offer.updatedAt, lang)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {offer.status === 'pending' && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/40 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-200">
                          <Clock className="h-3 w-3" />
                          {isInitiator
                            ? isTr
                              ? 'Yanıt Bekleniyor'
                              : 'Waiting Reply'
                            : isTr
                              ? 'Yeni Teklif'
                              : 'New Offer'}
                        </span>
                      )}
                      {offer.status === 'countered' && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-violet-400/45 bg-violet-500/18 px-2.5 py-1 text-[11px] font-semibold text-violet-200">
                          <ArrowLeftRight className="h-3 w-3" />
                          {isTr ? 'Karşı Teklif' : 'Counteroffer'}
                        </span>
                      )}
                      {offer.status === 'awaiting_final' && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-500/18 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
                          <ShieldAlert className="h-3 w-3" />
                          {isTr ? 'Son Onay Bekleniyor' : 'Final Confirmation'}
                        </span>
                      )}
                      {offer.status === 'completed' && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/50 bg-emerald-500/18 px-2.5 py-1 text-[11px] font-semibold text-emerald-200">
                          <CheckCircle2 className="h-3 w-3" />
                          {isTr ? 'Tamamlandı (Kalıcı)' : 'Completed (Final)'}
                        </span>
                      )}
                      {(offer.status === 'declined' || offer.status === 'cancelled') && (
                        <span className="rounded-full border border-white/15 bg-white/[0.05] px-2.5 py-1 text-[11px] text-slate-400">
                          {offer.status === 'declined'
                            ? isTr
                              ? 'Reddedildi'
                              : 'Declined'
                            : isTr
                              ? 'İptal Edildi'
                              : 'Cancelled'}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Two-sided Item Comparison */}
                  <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
                    <div className="rounded-xl border border-white/[0.08] bg-black/30 p-3.5">
                      <p className="mb-2 font-mono text-[10.5px] uppercase tracking-wider text-rose-200/80">
                        {isTr ? 'Senin Vereceklerin' : 'You Give'}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries(myOffered).map(([id, qty]) => (
                          <TradeItemChip key={id} itemId={id} qty={qty} lang={lang} />
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl border border-white/[0.08] bg-black/30 p-3.5">
                      <p className="mb-2 font-mono text-[10.5px] uppercase tracking-wider text-emerald-200/85">
                        {isTr ? `Alacakların (@${partnerUsername})` : `You Receive (@${partnerUsername})`}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries(theirOffered).map(([id, qty]) => (
                          <TradeItemChip key={id} itemId={id} qty={qty} lang={lang} />
                        ))}
                      </div>
                    </div>
                  </div>

                  {offer.note && (
                    <p className="mt-3 rounded-lg border border-white/[0.06] bg-black/25 px-3 py-2 text-xs italic text-slate-300">
                      “{offer.note}”
                    </p>
                  )}

                  {offer.status === 'awaiting_final' && (
                    <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-100">
                      <span>
                        {isTr ? 'Senin Onayın:' : 'Your Confirm:'}{' '}
                        <strong>{myConfirmed ? '✓' : '⏳'}</strong>
                      </span>
                      <span>·</span>
                      <span>
                        {isTr ? `@${partnerUsername} Onayı:` : `@${partnerUsername} Confirm:`}{' '}
                        <strong>{theirConfirmed ? '✓' : '⏳'}</strong>
                      </span>
                    </div>
                  )}

                  {/* Real Action Row */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {isActive &&
                        (offer.status === 'pending' || offer.status === 'countered') &&
                        !isInitiator && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleOfferAction(offer, 'accept')}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400 cursor-pointer disabled:opacity-50"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>{isTr ? 'Teklifi Kabul Et' : 'Accept Terms'}</span>
                          </button>
                        )}

                      {offer.status === 'awaiting_final' && !myConfirmed && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleOfferAction(offer, 'confirm')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-emerald-400 px-4 py-2 text-xs font-bold text-zinc-950 transition hover:brightness-110 cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>
                            {isTr ? 'Son Onayı Ver & Takası Tamamla' : 'Final Confirm & Execute Swap'}
                          </span>
                        </button>
                      )}

                      {isActive && partnerObj && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => openPartnerRoom(partnerObj, offer)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/40 bg-violet-500/15 px-3.5 py-2 text-xs font-semibold text-violet-100 transition hover:bg-violet-500/25 cursor-pointer disabled:opacity-50"
                        >
                          <ArrowLeftRight className="h-3.5 w-3.5" />
                          <span>{isTr ? 'Karşı Teklif' : 'Counteroffer'}</span>
                        </button>
                      )}

                      {isActive && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleOfferAction(offer, 'decline')}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/35 bg-rose-500/12 px-3.5 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/22 cursor-pointer disabled:opacity-50"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>
                            {isInitiator && offer.status !== 'awaiting_final'
                              ? isTr
                                ? 'İptal Et'
                                : 'Cancel'
                              : isTr
                                ? 'Reddet'
                                : 'Decline'}
                          </span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setReportTarget({
                            userId: partnerId,
                            username: partnerUsername,
                            tradeId: offer.id,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1.5 text-[11px] text-slate-300 transition hover:bg-white/[0.08] cursor-pointer"
                      >
                        <Flag className="h-3 w-3" />
                        <span>{isTr ? 'Bildir' : 'Report'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleBlockUser(partnerId, partnerUsername, true)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-400/25 px-2.5 py-1.5 text-[11px] text-rose-300 transition hover:bg-rose-500/15 cursor-pointer disabled:opacity-50"
                      >
                        <Ban className="h-3 w-3" />
                        <span>{isTr ? 'Engelle' : 'Block'}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* SUB-TAB 3: BLOCKED USERS */}
      {subTab === 'blocked' && state && (
        <div className="space-y-3">
          {state.blockedUsers.map((bu) => (
            <div
              key={bu.id}
              className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-3.5"
            >
              <span className="font-display text-sm font-bold text-white">@{bu.username}</span>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleBlockUser(bu.id, bu.username, false)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 cursor-pointer"
              >
                <UserCheck className="h-3.5 w-3.5" />
                <span>{isTr ? 'Engeli Kaldır' : 'Unblock'}</span>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* PARTNER PROFILE & SIDE-BY-SIDE INVENTORY TRADE MODAL */}
      {activePartner && state && (
        <div
          className="fixed inset-0 z-[105] flex items-center justify-center bg-black/80 p-3 sm:p-6 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label={`Trade with @${activePartner.username}`}
          onClick={() => setActivePartner(null)}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-violet-400/40 bg-[#080b15] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Partner Profile Header */}
            <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-gradient-to-r from-violet-950/60 via-[#0a0f1f] to-amber-950/35 px-5 py-4">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/40 bg-violet-500/25 font-display text-base font-bold uppercase text-white">
                  {activePartner.username.slice(0, 2)}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-lg font-bold text-white">
                      @{activePartner.username}
                    </h3>
                    {activePartner.verified && <VerifiedBadgeSvg className="h-4 w-4" />}
                    {activePartner.isDeveloper && <DeveloperBadge lang={lang} />}
                    <span className="rounded-md border border-violet-400/35 bg-violet-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-violet-200">
                      Lv. {activePartner.level}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                        activePartner.tradeEnabled
                          ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                          : 'border-rose-400/40 bg-rose-500/15 text-rose-200'
                      }`}
                    >
                      {activePartner.tradeEnabled
                        ? isTr
                          ? '🟢 Takasa Açık'
                          : '🟢 Trade Open'
                        : isTr
                          ? '🔴 Takasa Kapalı'
                          : '🔴 Trade Closed'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {isTr ? 'Koleksiyon Değeri:' : 'Collection Value:'}{' '}
                    <strong className="font-mono text-amber-300">
                      ◈ {activePartner.collectionValue.toLocaleString()}
                    </strong>{' '}
                    · {isTr ? 'Tamamlanan Takas:' : 'Trades:'}{' '}
                    <strong className="font-mono text-emerald-300">
                      {activePartner.completedTrades}
                    </strong>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setReportTarget({
                      userId: activePartner.id,
                      username: activePartner.username,
                      tradeId: editingCounterOffer?.id,
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-white/15 px-3 py-2 text-xs text-slate-300 transition hover:bg-white/10 cursor-pointer"
                >
                  <Flag className="h-3.5 w-3.5" />
                  <span>{isTr ? 'Şikayet Et' : 'Report'}</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleBlockUser(activePartner.id, activePartner.username, true)}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-400/35 bg-rose-500/12 px-3 py-2 text-xs text-rose-200 transition hover:bg-rose-500/25 cursor-pointer"
                >
                  <Ban className="h-3.5 w-3.5" />
                  <span>{isTr ? 'Engelle' : 'Block'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActivePartner(null)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-black/40 text-slate-300 transition hover:bg-white/15 hover:text-white cursor-pointer"
                  aria-label={isTr ? 'Kapat' : 'Close'}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </header>

            {/* Non-tradeable rule notice */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] bg-black/30 px-5 py-2 text-[11px] text-slate-400">
              <span>
                <Lock className="mr-1 inline h-3 w-3 text-amber-300" aria-hidden="true" />
                {isTr
                  ? 'BURXK Premium özel ürünleri, 7/7 parçacık ödülü ve başlangıç eşyaları takasa kapalıdır. Takas tamamlanmadan hiçbir ürün silinmez.'
                  : 'BURXK Premium exclusives, shard rewards, and starter defaults cannot be traded. No items leave inventory until final two-party confirmation.'}
              </span>
            </div>

            {/* Side-by-Side Dual Inventories */}
            <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-5 lg:grid-cols-2">
              {/* LEFT: MY TRADEABLE INVENTORY */}
              <InventoryPickerColumn
                title={isTr ? `Senin Envanterin (@${state.me.username})` : `Your Inventory (@${state.me.username})`}
                accentClass="border-violet-400/30 bg-violet-950/15"
                lang={lang}
                inventory={state.me.tradeableInventory}
                lockedItems={state.me.lockedItems}
                excludeTradeId={editingCounterOffer?.id}
                selected={mySelected}
                catFilter={myCatFilter}
                onCatChange={setMyCatFilter}
                onAdjust={(id, maxAvail, delta) => toggleItemQty(setMySelected, id, maxAvail, delta)}
                currentOfferQtyMap={
                  editingCounterOffer
                    ? editingCounterOffer.senderId === state.me.id
                      ? editingCounterOffer.senderItems
                      : editingCounterOffer.recipientItems
                    : undefined
                }
              />

              {/* RIGHT: PARTNER TRADEABLE INVENTORY */}
              <InventoryPickerColumn
                title={
                  isTr
                    ? `@${activePartner.username} Envanteri`
                    : `@${activePartner.username}'s Inventory`
                }
                accentClass="border-sky-400/30 bg-sky-950/15"
                lang={lang}
                inventory={activePartner.tradeableInventory}
                lockedItems={activePartner.lockedItems}
                excludeTradeId={editingCounterOffer?.id}
                selected={partnerSelected}
                catFilter={partnerCatFilter}
                onCatChange={setPartnerCatFilter}
                onAdjust={(id, maxAvail, delta) =>
                  toggleItemQty(setPartnerSelected, id, maxAvail, delta)
                }
                currentOfferQtyMap={
                  editingCounterOffer
                    ? editingCounterOffer.senderId === activePartner.id
                      ? editingCounterOffer.senderItems
                      : editingCounterOffer.recipientItems
                    : undefined
                }
              />
            </div>

            {/* Composer Summary Footer */}
            <footer className="border-t border-white/10 bg-black/50 px-5 py-4">
              <div className="mb-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
                  <span className="font-mono text-[10px] uppercase text-slate-400">
                    {isTr ? 'Teklif Ettiğin:' : 'Offering:'}
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {Object.keys(mySelected).length === 0 ? (
                      <span className="text-xs text-slate-500">
                        {isTr ? 'Sol taraftan ürün seç...' : 'Select items on left...'}
                      </span>
                    ) : (
                      Object.entries(mySelected).map(([id, qty]) => (
                        <TradeItemChip key={id} itemId={id} qty={qty} lang={lang} />
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
                  <span className="font-mono text-[10px] uppercase text-slate-400">
                    {isTr ? 'İstediğin:' : 'Requesting:'}
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {Object.keys(partnerSelected).length === 0 ? (
                      <span className="text-xs text-slate-500">
                        {isTr ? 'Sağ taraftan ürün seç...' : 'Select items on right...'}
                      </span>
                    ) : (
                      Object.entries(partnerSelected).map(([id, qty]) => (
                        <TradeItemChip key={id} itemId={id} qty={qty} lang={lang} />
                      ))
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  maxLength={180}
                  value={tradeNote}
                  onChange={(e) => setTradeNote(e.target.value)}
                  placeholder={isTr ? 'Takas notu (isteğe bağlı)...' : 'Trade note (optional)...'}
                  className="min-w-[200px] flex-1 rounded-xl border border-white/12 bg-black/40 px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
                />

                {!activePartner.tradeEnabled ? (
                  <span className="rounded-xl border border-rose-400/35 bg-rose-500/15 px-4 py-2.5 text-xs font-semibold text-rose-200">
                    {isTr
                      ? '🔴 Kullanıcının takası kapalı — teklif gönderilemez'
                      : '🔴 User closed trades — cannot send offer'}
                  </span>
                ) : !state.me.tradeEnabled ? (
                  <span className="rounded-xl border border-amber-400/35 bg-amber-500/15 px-4 py-2.5 text-xs font-semibold text-amber-200">
                    {isTr
                      ? 'Önce kendi takas durumunu Açık yapmalısın'
                      : 'Turn your Trade status Open first'}
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={
                      busy ||
                      Object.keys(mySelected).length === 0 ||
                      Object.keys(partnerSelected).length === 0
                    }
                    onClick={() => void handleSendOrCounterOffer()}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 via-blue-500 to-amber-400 px-6 py-2.5 text-xs font-bold text-zinc-950 transition hover:brightness-110 cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {editingCounterOffer
                        ? isTr
                          ? 'Karşı Teklifi Gönder'
                          : 'Send Counteroffer'
                        : isTr
                          ? 'Takas Teklifi Gönder'
                          : 'Send Trade Offer'}
                    </span>
                  </button>
                )}
              </div>
            </footer>
          </div>
        </div>
      )}

      {/* REPORT USER / TRADE MODAL */}
      {reportTarget && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          onClick={() => setReportTarget(null)}
        >
          <form
            onSubmit={handleSubmitReport}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-rose-400/35 bg-[#0b0e18] p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h4 className="font-display text-base font-bold text-white">
                {isTr ? `Takas Bildir · @${reportTarget.username}` : `Report · @${reportTarget.username}`}
              </h4>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                  {isTr ? 'Neden' : 'Reason'}
                </label>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-zinc-900 px-3 py-2 text-xs text-white outline-none focus:border-rose-400"
                >
                  <option value="unfair_spam">
                    {isTr ? 'Spam / Sahte Teklif' : 'Spam / Abusive Offer'}
                  </option>
                  <option value="harassment">
                    {isTr ? 'Uygunsuz Not / Taciz' : 'Inappropriate Note / Harassment'}
                  </option>
                  <option value="scam_attempt">
                    {isTr ? 'Dolandırıcılık Şüphesi' : 'Scam Attempt'}
                  </option>
                </select>
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                  {isTr ? 'Açıklama' : 'Details'}
                </label>
                <textarea
                  rows={3}
                  maxLength={600}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder={isTr ? 'Kısa açıklama yaz...' : 'Write brief details...'}
                  className="w-full rounded-xl border border-white/15 bg-black/40 p-3 text-xs text-white placeholder:text-slate-500 outline-none focus:border-rose-400"
                />
              </div>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="rounded-xl border border-white/15 px-4 py-2 text-xs text-slate-300 hover:bg-white/10 cursor-pointer"
              >
                {isTr ? 'Vazgeç' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white hover:bg-rose-400 cursor-pointer disabled:opacity-50"
              >
                {isTr ? 'Bildirimi Gönder' : 'Submit Report'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function InventoryPickerColumn({
  title,
  accentClass,
  lang,
  inventory,
  lockedItems,
  selected,
  catFilter,
  currentOfferQtyMap,
  onCatChange,
  onAdjust,
}: {
  title: string;
  accentClass: string;
  lang: Language;
  inventory: Record<string, number>;
  lockedItems: Record<string, number>;
  excludeTradeId?: string;
  selected: Record<string, number>;
  catFilter: ItemCatFilter;
  currentOfferQtyMap?: Record<string, number>;
  onCatChange: (cat: ItemCatFilter) => void;
  onAdjust: (id: string, maxAvail: number, delta: number) => void;
}) {
  const isTr = lang === 'tr';
  const items = useMemo(() => {
    const out: Array<{ item: CosmeticItem; owned: number; lockedOther: number; avail: number }> = [];
    for (const [id, owned] of Object.entries(inventory)) {
      const item = getCosmeticById(id);
      if (!item || owned <= 0) continue;
      if (catFilter !== 'all' && item.category !== catFilter) continue;
      const rawLocked = lockedItems[id] ?? 0;
      const thisOfferLocked = currentOfferQtyMap?.[id] ?? 0;
      const lockedOther = Math.max(0, rawLocked - thisOfferLocked);
      const avail = Math.max(0, owned - lockedOther);
      out.push({ item, owned, lockedOther, avail });
    }
    return out;
  }, [inventory, lockedItems, currentOfferQtyMap, catFilter]);

  const cats: Array<{ id: ItemCatFilter; label: string }> = [
    { id: 'all', label: isTr ? 'Tümü' : 'All' },
    { id: 'theme', label: isTr ? 'Tema' : 'Theme' },
    { id: 'cursor', label: isTr ? 'İmleç' : 'Cursor' },
    { id: 'trail', label: isTr ? 'İz' : 'Trail' },
    { id: 'object3d', label: isTr ? '3D' : '3D' },
  ];

  return (
    <section className={`flex flex-col rounded-2xl border p-4 ${accentClass}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-display text-sm font-bold text-white">{title}</h4>
        <div className="flex flex-wrap gap-1">
          {cats.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onCatChange(c.id)}
              className={`rounded-lg px-2 py-1 text-[10.5px] font-medium transition cursor-pointer ${
                catFilter === c.id
                  ? 'bg-white text-zinc-950'
                  : 'bg-black/35 text-slate-300 hover:text-white'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-xl border border-white/[0.06] bg-black/25 py-10 text-xs text-slate-500">
          {isTr ? 'Bu kategoride takas edilebilir ürün yok.' : 'No tradeable items in this category.'}
        </div>
      ) : (
        <div className="grid max-h-[340px] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
          {items.map(({ item, owned, lockedOther, avail }) => {
            const rMeta = RARITY_META[item.rarity];
            const qtySelected = selected[item.id] ?? 0;
            const Icon = catIcon(item.category);
            return (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-xl border bg-black/40 p-3 transition"
                style={{
                  borderColor: qtySelected > 0 ? '#f59e0b' : `${rMeta.color}44`,
                }}
              >
                <div>
                  <div className="flex items-center justify-between gap-1 text-[10px]">
                    <span className="inline-flex items-center gap-1 font-medium" style={{ color: rMeta.color }}>
                      <Icon className="h-3 w-3" aria-hidden="true" />
                      {rMeta.label[lang]}
                    </span>
                    <span className="font-mono text-slate-400">
                      {avail}/{owned}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs font-semibold text-white">{item.name[lang]}</p>
                  {lockedOther > 0 && (
                    <p className="mt-0.5 font-mono text-[10px] text-amber-300/80">
                      🔒 {lockedOther} {isTr ? 'başka takasta kilitli' : 'locked'}
                    </p>
                  )}
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-amber-300/90">◈ {item.basePrice}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={qtySelected <= 0}
                      onClick={() => onAdjust(item.id, avail, -1)}
                      className="h-6 w-6 rounded-md border border-white/15 bg-white/[0.06] text-xs font-bold text-white hover:bg-white/15 cursor-pointer disabled:opacity-30"
                    >
                      −
                    </button>
                    <span className="min-w-[18px] text-center font-mono text-xs font-bold text-amber-300">
                      {qtySelected}
                    </span>
                    <button
                      type="button"
                      disabled={qtySelected >= avail}
                      onClick={() => onAdjust(item.id, avail, 1)}
                      className="h-6 w-6 rounded-md border border-white/15 bg-white/[0.06] text-xs font-bold text-white hover:bg-white/15 cursor-pointer disabled:opacity-30"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
