import { useEffect, useState } from 'react';
import { Check, Coins, PackageOpen, Sparkles, X } from 'lucide-react';
import {
  RARITY_META,
  type CapsuleReward,
  type CosmeticItem,
} from '../data/cosmetics';
import type { Language } from '../data/content';
import { soundEngine } from '../utils/soundEngine';

interface CapsuleOpener3DProps {
  lang: Language;
  tier: 'standard' | 'elite';
  label: string;
  reward: CapsuleReward;
  onEquipNow?: (item: CosmeticItem) => void;
  onClose: () => void;
}

/**
 * Center-screen cracking 3D energy capsule opening animation:
 * 1. enter   (0-480ms): capsule flies into dimmed spotlight center
 * 2. charge  (480-1720ms): shakes, glows, fracture lines spread, pitch rises
 * 3. shatter (1720-2150ms): radial shockwave burst + flying coin/shard particles
 * 4. reveal  (2150ms+): coin count-up OR rare cosmetic / 3D object reveal
 */
export function CapsuleOpener3D({
  lang,
  tier,
  label,
  reward,
  onEquipNow,
  onClose,
}: CapsuleOpener3DProps) {
  const [phase, setPhase] = useState<'enter' | 'charge' | 'shatter' | 'reveal'>('enter');
  const [coinCount, setCoinCount] = useState(0);

  const isRareItem = reward.kind === 'item';
  const rewardRarity = reward.kind === 'item' ? reward.item.rarity : reward.rarity;
  const rMeta = RARITY_META[rewardRarity];
  const coreColor = tier === 'elite' ? '#f59e0b' : '#38bdf8';
  const glowColor = phase === 'reveal' || phase === 'shatter' ? rMeta.color : coreColor;

  useEffect(() => {
    const t1 = window.setTimeout(() => {
      setPhase('charge');
      soundEngine.playCapsuleCharge();
    }, 460);

    const t2 = window.setTimeout(() => {
      setPhase('shatter');
      soundEngine.playCapsuleShatter(reward.kind === 'item' || reward.rarity === 'mythic' || reward.rarity === 'epic');
    }, 1720);

    const t3 = window.setTimeout(() => {
      setPhase('reveal');
      if (reward.kind === 'item') {
        const audioRarity =
          reward.item.rarity === 'divine' || reward.item.rarity === 'premium'
            ? 'mythic'
            : reward.item.rarity;
        soundEngine.playReveal(audioRarity);
      } else {
        soundEngine.playCoin();
      }
    }, 2120);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [reward]);

  // Smooth coin count-up on reveal
  useEffect(() => {
    if (phase !== 'reveal' || reward.kind !== 'coins') return;
    const target = reward.amount;
    const start = performance.now();
    const dur = 680;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setCoinCount(Math.round(target * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, reward]);

  const particles = Array.from({ length: 18 }, (_, i) => {
    const ang = (i / 18) * Math.PI * 2 + (i % 3) * 0.14;
    const dist = 115 + (i % 4) * 44;
    return {
      tx: `${Math.round(Math.cos(ang) * dist)}px`,
      ty: `${Math.round(Math.sin(ang) * dist)}px`,
      delay: `${(i % 5) * 28}ms`,
    };
  });

  return (
    <div
      className="fixed inset-0 z-[110] flex flex-col items-center justify-center bg-[#030408]/92 backdrop-blur-xl px-5"
      role="dialog"
      aria-modal="true"
      aria-label={label}
    >
      {/* Ambient spotlight glow behind center */}
      <div
        className="pointer-events-none absolute h-[420px] w-[420px] rounded-full blur-[110px] transition-all duration-700"
        style={{
          backgroundColor: glowColor,
          opacity: phase === 'shatter' ? 0.55 : phase === 'reveal' ? 0.32 : 0.2,
          transform: `scale(${phase === 'shatter' ? 1.5 : 1})`,
        }}
      />

      {/* Capsule label header */}
      <div className="mb-8 text-center relative z-10">
        <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-slate-400">
          {label}
        </p>
        <p className="mt-1.5 text-sm text-slate-300">
          {phase === 'enter' && (lang === 'tr' ? 'Kapsül sahneye alınıyor...' : 'Summoning capsule...')}
          {phase === 'charge' && (lang === 'tr' ? 'Enerji çekirdeği kırılıyor!' : 'Energy core fracturing!')}
          {phase === 'shatter' && (lang === 'tr' ? 'AÇILDI!' : 'BREACHED!')}
          {phase === 'reveal' &&
            (reward.kind === 'coins'
              ? lang === 'tr'
                ? 'Kredi Ödülü Çıktı'
                : 'Credit Bundle Unlocked'
              : lang === 'tr'
                ? `Nadir Düşüş · ${rMeta.label.tr}`
                : `Rare Drop · ${rMeta.label.en}`)}
        </p>
      </div>

      {/* Center 3D Capsule Stage */}
      <div className="relative z-10 flex h-56 w-56 items-center justify-center">
        {/* Burst Shockwave Rings */}
        {(phase === 'shatter' || phase === 'reveal') && (
          <>
            <span
              className="animate-capsule-burst absolute left-1/2 top-1/2 h-28 w-28 rounded-full border-2"
              style={{ borderColor: glowColor, boxShadow: `0 0 38px ${glowColor}` }}
            />
            <span
              className="animate-capsule-burst absolute left-1/2 top-1/2 h-24 w-24 rounded-full border"
              style={{
                borderColor: '#ffffff',
                animationDelay: '90ms',
              }}
            />
          </>
        )}

        {/* Flying Coins / Crystal Shards */}
        {phase === 'shatter' &&
          particles.map((pt, idx) => (
            <span
              key={idx}
              className="animate-coin-shower pointer-events-none absolute left-1/2 top-1/2 flex h-5 w-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-[11px] font-bold shadow-lg"
              style={{
                ['--tx' as string]: pt.tx,
                ['--ty' as string]: pt.ty,
                animationDelay: pt.delay,
                backgroundColor: idx % 2 === 0 ? '#fbbf24' : glowColor,
                color: '#09090b',
              }}
            >
              ◈
            </span>
          ))}

        {/* The Faceted 3D Energy Capsule (Enter & Charge Phases) */}
        {(phase === 'enter' || phase === 'charge') && (
          <div
            className={`relative ${phase === 'enter' ? 'animate-capsule-in' : 'animate-capsule-shake'}`}
          >
            <svg width="176" height="176" viewBox="0 0 176 176" fill="none">
              <defs>
                <linearGradient id="capGrad" x1="20" y1="16" x2="156" y2="160" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor={tier === 'elite' ? '#fde047' : '#bae6fd'} />
                  <stop offset="50%" stopColor={coreColor} />
                  <stop offset="100%" stopColor={tier === 'elite' ? '#92400e' : '#4c1d95'} />
                </linearGradient>
              </defs>
              {/* Outer hexagonal energy shell */}
              <polygon
                points="88,12 152,48 152,128 88,164 24,128 24,48"
                fill="rgba(10,12,24,0.88)"
                stroke="url(#capGrad)"
                strokeWidth="3.5"
              />
              {/* 3D facet edges */}
              <polygon
                points="88,28 138,56 138,120 88,148 38,120 38,56"
                fill={`${coreColor}22`}
                stroke={`${coreColor}aa`}
                strokeWidth="1.5"
              />
              <line x1="88" y1="12" x2="88" y2="164" stroke={`${coreColor}88`} strokeWidth="1.5" />
              <line x1="24" y1="48" x2="152" y2="128" stroke={`${coreColor}55`} strokeWidth="1.2" />
              <line x1="152" y1="48" x2="24" y2="128" stroke={`${coreColor}55`} strokeWidth="1.2" />
              {/* Glowing core crystal */}
              <circle cx="88" cy="88" r={phase === 'charge' ? 24 : 16} fill={coreColor} opacity="0.88" />
              <circle cx="88" cy="88" r="10" fill="#ffffff" />

              {/* Spreading Fracture Cracks during charge */}
              {phase === 'charge' && (
                <g stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round">
                  <path d="M88 64 L76 44 L84 24" />
                  <path d="M88 112 L106 128 L96 150" />
                  <path d="M68 84 L46 72 L30 78" />
                  <path d="M110 90 L132 104 L148 92" />
                </g>
              )}
            </svg>
          </div>
        )}

        {/* Reveal Result Card */}
        {phase === 'reveal' && (
          <div
            className="animate-modal-enter relative flex w-full max-w-sm flex-col items-center rounded-2xl border p-6 text-center backdrop-blur-xl"
            style={{
              backgroundColor: 'rgba(9, 11, 20, 0.94)',
              borderColor: `${rMeta.color}99`,
              boxShadow: rMeta.glow,
            }}
          >
            {reward.kind === 'coins' ? (
              <>
                <div
                  className="mb-3 flex h-16 w-16 items-center justify-center rounded-full border-2"
                  style={{
                    borderColor: rMeta.color,
                    backgroundColor: `${rMeta.color}22`,
                  }}
                >
                  <Coins className="h-8 w-8" style={{ color: rMeta.color }} aria-hidden="true" />
                </div>
                <p className="font-mono text-xs uppercase tracking-widest" style={{ color: rMeta.color }}>
                  {rMeta.label[lang]}
                </p>
                <div className="mt-1.5 font-display text-5xl font-bold tabular-nums text-white">
                  +{coinCount}
                  <span className="ml-2 text-2xl text-amber-300">◈</span>
                </div>
                <p className="mt-2 text-xs text-slate-400">
                  {lang === 'tr' ? 'BXC bakiyene eklendi.' : 'Added directly to your BXC balance.'}
                </p>
              </>
            ) : (
              <>
                <div
                  className="mb-3 flex h-16 w-16 items-center justify-center rounded-full border-2"
                  style={{
                    borderColor: rMeta.color,
                    backgroundColor: `${rMeta.color}25`,
                    boxShadow: rMeta.glow,
                  }}
                >
                  <Sparkles className="h-8 w-8" style={{ color: rMeta.color }} aria-hidden="true" />
                </div>
                <p className="font-mono text-[11px] uppercase tracking-[0.2em]" style={{ color: rMeta.color }}>
                  {rMeta.label[lang]} ·{' '}
                  {reward.item.category === 'theme'
                    ? lang === 'tr'
                      ? 'Tema'
                      : 'Theme'
                    : reward.item.category === 'cursor'
                      ? lang === 'tr'
                        ? 'İmleç Skini'
                        : 'Cursor Skin'
                      : reward.item.category === 'trail'
                        ? lang === 'tr'
                          ? 'İmleç İzi'
                          : 'Cursor Trail'
                        : lang === 'tr'
                          ? 'Gizemli 3D Nesne'
                          : 'Mystery 3D Object'}
                </p>
                <h3 className="mt-2 font-display text-2xl font-bold text-white">
                  {reward.item.name[lang]}
                </h3>
                <p className="mt-1.5 text-xs text-slate-400">
                  {reward.item.description[lang]}
                </p>
              </>
            )}
          </div>
        )}
      </div>

      {/* Action Buttons after Reveal */}
      {phase === 'reveal' && (
        <div className="relative z-10 mt-10 flex flex-wrap items-center justify-center gap-3">
          {isRareItem && onEquipNow && (
            <button
              type="button"
              onClick={() => {
                onEquipNow(reward.item);
                onClose();
              }}
              className="keep-light inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold text-white shadow-lg transition hover:brightness-110 cursor-pointer"
              style={{
                background: `linear-gradient(135deg, ${rMeta.color}, var(--accent-a))`,
              }}
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>{lang === 'tr' ? 'Hemen Kuşan' : 'Equip Now'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[0.08] px-6 py-2.5 text-sm font-medium text-white transition hover:bg-white/[0.14] cursor-pointer"
          >
            {reward.kind === 'item' ? (
              <>
                <PackageOpen className="h-4 w-4" aria-hidden="true" />
                <span>{lang === 'tr' ? 'Envantere Koy' : 'Keep in Inventory'}</span>
              </>
            ) : (
              <>
                <X className="h-4 w-4" aria-hidden="true" />
                <span>{lang === 'tr' ? 'Tamam' : 'Done'}</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
