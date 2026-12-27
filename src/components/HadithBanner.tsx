import { useEffect, useState } from 'react';
import { ChevronRight, Pause, Play } from 'lucide-react';
import type { Language } from '../data/content';
import { AUTHENTIC_HADITHS } from '../data/hadiths';

interface HadithBannerProps {
  lang: Language;
  visible: boolean;
}

/**
 * Graceful, serene authentic Hadith showcase card rendered ONLY
 * when the white-and-gold "Nur-u İlahi" theme is active.
 */
export function HadithBanner({ lang, visible }: HadithBannerProps) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!visible || paused) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % AUTHENTIC_HADITHS.length);
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [visible, paused]);

  if (!visible) return null;

  const current = AUTHENTIC_HADITHS[index];

  return (
    <div className="mx-auto max-w-4xl px-5 pt-20 sm:px-6 lg:px-8 relative z-20">
      <div
        className="relative overflow-hidden rounded-2xl border px-5 py-4 sm:px-7 sm:py-5 backdrop-blur-md transition-all"
        style={{
          background: 'linear-gradient(135deg, rgba(255,253,247,0.96) 0%, rgba(248,240,218,0.92) 100%)',
          borderColor: 'rgba(184, 134, 11, 0.45)',
          boxShadow: 'inset 0 0 0 1px rgba(212,175,55,0.22), 0 14px 36px -18px rgba(139,105,20,0.28)',
        }}
      >
        {/* Subtle Islamic Crescent Moon (Hilâl) & arch watermark */}
        <svg
          className="pointer-events-none absolute -right-4 -top-4 h-28 w-28 opacity-20"
          viewBox="0 0 120 120"
          aria-hidden="true"
        >
          <path
            d="M72 22 A36 36 0 1 0 96 86 A29 29 0 1 1 72 22 Z"
            fill="#b8860b"
          />
        </svg>

        <div className="relative z-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8b6914]">
              <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M15.5 3.5a8.5 8.5 0 1 0 5 15.2A7 7 0 1 1 15.5 3.5Z" fill="#8b6914" />
              </svg>
              <span>{lang === 'tr' ? 'Hadis-i Şerif' : 'Prophetic Hadith'}</span>
              <span className="opacity-50">·</span>
              <span className="font-medium tracking-[0.08em] opacity-80">{current.topic[lang]}</span>
            </div>
            <p className="mt-1.5 font-display text-sm font-medium leading-relaxed text-[#20190f] sm:text-base">
              “{current.text[lang]}”
            </p>
            <p className="mt-1 font-mono text-[11px] text-[#7a6235]">
              — {current.source[lang]}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-center">
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? (lang === 'tr' ? 'Devam et' : 'Resume') : (lang === 'tr' ? 'Duraklat' : 'Pause')}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#b8860b]/35 bg-white/70 text-[#8b6914] transition hover:bg-amber-50 cursor-pointer"
            >
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setIndex((prev) => (prev + 1) % AUTHENTIC_HADITHS.length)}
              aria-label={lang === 'tr' ? 'Sonraki hadis' : 'Next hadith'}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#b8860b]/35 bg-white/70 px-2.5 text-[11px] font-semibold text-[#8b6914] transition hover:bg-amber-50 cursor-pointer"
            >
              <span>{index + 1}/{AUTHENTIC_HADITHS.length}</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
