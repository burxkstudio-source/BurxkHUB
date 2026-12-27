import { useEffect, useRef, useState } from 'react';
import type { CosmeticItem } from '../data/cosmetics';

interface ThemeMiniPreviewProps {
  item: CosmeticItem;
  hovered: boolean;
}

/**
 * 60 FPS Smart Theme Mini-Preview:
 * - Static crisp CSS/SVG scene at rest.
 * - Activates lightweight CSS animations ONLY while visible (IntersectionObserver) or hovered.
 * - Respects prefers-reduced-motion automatically.
 */
export function ThemeMiniPreview({ item, hovered }: ThemeMiniPreviewProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        setVisible(entries.some((e) => e.isIntersecting));
      },
      { rootMargin: '60px', threshold: 0.1 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const [bgDeep, bgMid, accA, accB] = item.previewPalette ?? [
    '#05060a',
    '#111126',
    item.accent,
    item.secondaryAccent,
  ];
  const engine = item.bgEngine ?? 'starfield';
  const live = visible || hovered;

  return (
    <div
      ref={ref}
      className="relative h-full w-full overflow-hidden select-none"
      style={{
        background: `linear-gradient(145deg, ${bgDeep} 0%, ${bgMid} 58%, ${bgDeep} 100%)`,
      }}
    >
      {/* Paper Dots */}
      {engine === 'paper-dots' && (
        <div
          className="absolute inset-0 opacity-65"
          style={{
            backgroundImage: 'radial-gradient(rgba(24,24,27,0.28) 1.2px, transparent 1.2px)',
            backgroundSize: '14px 14px',
          }}
        />
      )}

      {/* Blueprint Grid */}
      {engine === 'blueprint' && (
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              'linear-gradient(rgba(147,197,253,0.26) 1px, transparent 1px), linear-gradient(90deg, rgba(147,197,253,0.26) 1px, transparent 1px)',
            backgroundSize: '18px 18px',
            animation: live ? 'theme-mini-grid 5s linear infinite' : 'none',
          }}
        />
      )}

      {/* Synthwave Grid + Striped Sun */}
      {engine === 'synthwave-grid' && (
        <>
          <div
            className="absolute left-1/2 top-[34%] h-14 w-14 -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              background: 'linear-gradient(180deg, #fef08a 0%, #fb7185 55%, #9333ea 100%)',
              boxShadow: '0 0 24px rgba(244,63,94,0.55)',
            }}
          />
          <div
            className="absolute inset-x-0 bottom-0 h-[48%]"
            style={{
              backgroundImage:
                `linear-gradient(${accA}66 1px, transparent 1px), linear-gradient(90deg, ${accB}55 1px, transparent 1px)`,
              backgroundSize: '18px 12px',
              transform: 'perspective(120px) rotateX(56deg)',
              transformOrigin: 'bottom center',
              animation: live ? 'theme-mini-grid 1.6s linear infinite' : 'none',
            }}
          />
        </>
      )}

      {/* Aurora / Silk Flowing Ribbons */}
      {(engine === 'aurora-curtains' || engine === 'silk') && (
        <>
          <div
            className="absolute -left-6 top-3 h-16 w-[135%] rounded-full blur-md opacity-70"
            style={{
              background: `linear-gradient(90deg, transparent, ${accA}, ${accB}, transparent)`,
              transform: 'rotate(-8deg)',
              animation: live ? 'theme-mini-drift 4.5s ease-in-out infinite' : 'none',
            }}
          />
          <div
            className="absolute -left-6 bottom-5 h-12 w-[130%] rounded-full blur-md opacity-55"
            style={{
              background: `linear-gradient(90deg, transparent, ${accB}, ${accA}, transparent)`,
              transform: 'rotate(7deg)',
              animation: live ? 'theme-mini-drift 5.5s ease-in-out infinite reverse' : 'none',
            }}
          />
        </>
      )}

      {/* Solar Eclipse Ring */}
      {engine === 'eclipse' && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            className="relative flex h-16 w-16 items-center justify-center rounded-full"
            style={{
              boxShadow: `0 0 28px ${accA}, 0 0 54px ${accB}88`,
              animation: live ? 'theme-mini-spin 14s linear infinite' : 'none',
            }}
          >
            <div className="h-14 w-14 rounded-full bg-[#040303] ring-2 ring-amber-300/80" />
          </div>
        </div>
      )}

      {/* Matrix / Neon Rain Columns */}
      {(engine === 'matrix-rain' || engine === 'neon-rain' || engine === 'lightning') && (
        <div className="absolute inset-0 flex justify-around px-3 overflow-hidden">
          {[0, 1, 2, 3, 4, 5, 6].map((col) => (
            <span
              key={col}
              className="block w-[2px] rounded-full opacity-75"
              style={{
                height: `${28 + (col % 3) * 18}%`,
                background: `linear-gradient(180deg, transparent, ${col % 2 === 0 ? accA : accB})`,
                animation: live
                  ? `theme-mini-fall ${1.2 + (col % 4) * 0.35}s linear ${col * 0.18}s infinite`
                  : 'none',
                transform: 'translateY(10%)',
              }}
            />
          ))}
        </div>
      )}

      {/* CRT Scanlines */}
      {engine === 'crt-scanlines' && (
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.42) 0px, rgba(0,0,0,0.42) 1px, transparent 1px, transparent 3px)',
          }}
        />
      )}

      {/* Dunes / Forest Mist Layers */}
      {(engine === 'dunes' || engine === 'forest-mist') && (
        <svg className="absolute inset-x-0 bottom-0 h-[62%] w-full" viewBox="0 0 240 80" preserveAspectRatio="none">
          <path d="M0 36 Q65 10 130 34 T240 28 L240 80 L0 80 Z" fill={`${accA}44`} />
          <path d="M0 54 Q75 30 155 52 T240 46 L240 80 L0 80 Z" fill={`${accB}55`} />
        </svg>
      )}

      {/* Stained Glass Beams */}
      {engine === 'stained-glass' && (
        <div className="absolute inset-0 flex justify-center gap-3 -skew-x-12 opacity-65">
          {[accA, accB, '#38bdf8', accA].map((c, idx) => (
            <div
              key={idx}
              className="h-full w-6 blur-[3px]"
              style={{
                background: `linear-gradient(180deg, ${c}, transparent)`,
                animation: live ? `theme-mini-drift ${3.8 + idx * 0.4}s ease-in-out infinite` : 'none',
              }}
            />
          ))}
        </div>
      )}

      {/* Shatter Shards */}
      {engine === 'shatter' && (
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 240 120">
          <polygon points="40,20 72,38 48,68" fill={`${accA}44`} stroke={accA} strokeWidth="1" />
          <polygon points="150,18 190,46 158,76" fill={`${accB}44`} stroke={accB} strokeWidth="1" />
          <polygon points="98,58 134,74 102,108" fill={`${accA}33`} stroke={accB} strokeWidth="1" />
        </svg>
      )}

      {/* Sacred White & Gold Islamic Crescent (Hilâl) & Dome Arch (Nur-u İlahi) */}
      {engine === 'islamic-arabesque' && (
        <div className="absolute inset-0 flex items-center justify-center">
          <svg
            className="h-28 w-28 opacity-95"
            viewBox="0 0 120 120"
            style={{ animation: live ? 'theme-mini-drift 4.5s ease-in-out infinite' : 'none' }}
          >
            {/* Delicate golden Islamic dome arch */}
            <path
              d="M22 104 V58 Q24 28 60 12 Q96 28 98 58 V104"
              fill="none"
              stroke="#b8860b"
              strokeWidth="1.6"
              opacity="0.7"
            />
            <path
              d="M30 104 V60 Q32 34 60 20 Q88 34 90 60 V104"
              fill="rgba(212,175,55,0.08)"
              stroke="#d4af37"
              strokeWidth="1"
              opacity="0.65"
            />
            {/* Unmistakable Golden Crescent Moon (Hilâl) */}
            <path
              d="M66 36 A26 26 0 1 0 84 82 A21 21 0 1 1 66 36 Z"
              fill="#b8860b"
              stroke="#d4af37"
              strokeWidth="1.2"
            />
          </svg>
        </div>
      )}

      {/* Sovereign Halo (BURXK Premium) */}
      {engine === 'sovereign-halo' && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            className="h-20 w-20 rounded-full border border-amber-300/60"
            style={{
              boxShadow: '0 0 28px rgba(251,191,36,0.45), 0 0 42px rgba(232,121,249,0.28)',
              animation: live ? 'theme-mini-spin 10s linear infinite' : 'none',
            }}
          />
        </div>
      )}

      {/* Subtle Floating Orbs / Stars / Petals / Embers / Snow / Jade / Coral */}
      {['starfield', 'snow', 'petals', 'embers', 'obsidian', 'caustics', 'biolum', 'steel-brushed', 'jade-waves', 'coral-bloom'].includes(engine) && (
        <div className="absolute inset-0">
          <div
            className="absolute -left-6 -top-6 h-24 w-24 rounded-full blur-2xl opacity-55"
            style={{ backgroundColor: accA }}
          />
          <div
            className="absolute -bottom-8 -right-6 h-28 w-28 rounded-full blur-2xl opacity-45"
            style={{ backgroundColor: accB }}
          />
          {[
            { l: '18%', t: '24%', s: 4 },
            { l: '42%', t: '62%', s: 3 },
            { l: '68%', t: '30%', s: 5 },
            { l: '82%', t: '72%', s: 3 },
            { l: '28%', t: '78%', s: 4 },
          ].map((dot, idx) => (
            <span
              key={idx}
              className="absolute rounded-full"
              style={{
                left: dot.l,
                top: dot.t,
                width: dot.s,
                height: dot.s,
                backgroundColor: idx % 2 === 0 ? accA : accB,
                boxShadow: `0 0 8px ${idx % 2 === 0 ? accA : accB}`,
                animation: live
                  ? `theme-mini-drift ${2.8 + idx * 0.45}s ease-in-out infinite`
                  : 'none',
              }}
            />
          ))}
        </div>
      )}

      {/* Mini UI Card Representation inside Preview */}
      <div
        className="absolute bottom-2.5 right-2.5 flex items-center gap-1.5 rounded-md border px-2 py-1 backdrop-blur-sm"
        style={{
          borderColor: item.isLight ? 'rgba(24,24,27,0.18)' : 'rgba(255,255,255,0.18)',
          backgroundColor: item.isLight ? 'rgba(255,252,245,0.82)' : 'rgba(0,0,0,0.42)',
        }}
      >
        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: accA }} />
        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: accB }} />
        <span
          className="h-1.5 w-6 rounded-full opacity-75"
          style={{ backgroundColor: item.isLight ? '#18181b' : '#f1f5f9' }}
        />
      </div>
    </div>
  );
}
