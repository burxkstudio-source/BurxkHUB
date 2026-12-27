import { useEffect, useState } from 'react';
import { Activity, X } from 'lucide-react';
import { COPY, type CosmicThemeMode, type Language } from '../data/content';

interface FpsHudProps {
  visible: boolean;
  lang: Language;
  starDensity: number;
  themeMode: CosmicThemeMode;
  audioActive: boolean;
  onClose: () => void;
}

export function FpsHud({
  visible,
  lang,
  starDensity,
  themeMode,
  audioActive,
  onClose,
}: FpsHudProps) {
  const t = COPY[lang];
  const [fps, setFps] = useState(60);
  const [history, setHistory] = useState<number[]>(() => Array(20).fill(60));

  useEffect(() => {
    if (!visible) return;
    let raf = 0;
    let frames = 0;
    let lastStamp = performance.now();

    const tick = (now: number) => {
      frames += 1;
      const elapsed = now - lastStamp;
      if (elapsed >= 500) {
        const measured = Math.min(144, Math.max(1, Math.round((frames * 1000) / elapsed)));
        setFps(measured);
        setHistory((prev) => [...prev.slice(1), measured]);
        frames = 0;
        lastStamp = now;
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [visible]);

  if (!visible) return null;

  const activeStars = Math.round((starDensity / 100) * 240);
  const maxVal = Math.max(60, ...history);
  const points = history
    .map((val, i) => {
      const x = (i / (history.length - 1)) * 72;
      const y = 22 - (val / maxVal) * 20;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div
      className="fixed top-20 right-4 z-[52] flex items-center gap-3 rounded-xl border border-white/12 bg-[#070a13]/80 px-3.5 py-2 font-mono text-[11px] text-slate-200 backdrop-blur-xl shadow-lg"
      role="status"
      aria-live="off"
    >
      <Activity className="h-3.5 w-3.5 text-[var(--accent-c)] shrink-0" aria-hidden="true" />
      <div className="flex items-center gap-2.5">
        <span className="font-semibold text-white tabular-nums">{fps} FPS</span>
        <svg width="72" height="24" viewBox="0 0 72 24" className="hidden sm:block" aria-hidden="true">
          <polyline
            fill="none"
            stroke="var(--accent-c)"
            strokeWidth="1.5"
            strokeLinejoin="round"
            points={points}
          />
        </svg>
        <span className="text-slate-600 hidden md:inline">|</span>
        <span className="text-slate-400 hidden md:inline tabular-nums">
          {t.hud.stars}: <strong className="text-slate-200">{activeStars}</strong>
        </span>
        <span className="text-slate-600 hidden lg:inline">|</span>
        <span className="text-slate-400 hidden lg:inline">
          {t.cosmic.themes[themeMode]}
        </span>
        <span className="text-slate-600 hidden md:inline">|</span>
        <span className={audioActive ? 'text-emerald-300 hidden md:inline' : 'text-slate-500 hidden md:inline'}>
          {t.hud.audio}: {audioActive ? t.hud.on : t.hud.off}
        </span>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label={t.hud.close}
        className="ml-1 inline-flex h-5 w-5 items-center justify-center rounded text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
      >
        <X className="h-3 w-3" aria-hidden="true" />
      </button>
    </div>
  );
}
