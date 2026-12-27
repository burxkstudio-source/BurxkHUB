import { useEffect, useRef, useState } from 'react';
import { Flame, Orbit, Pause, Play, RotateCcw, Sliders, X } from 'lucide-react';
import {
  COPY,
  COSMIC_PRESETS,
  DEFAULT_COSMIC_SETTINGS,
  type CosmicSettings,
  type Language,
} from '../data/content';

interface CosmicControlProps {
  lang: Language;
  settings: CosmicSettings;
  onChange: (next: CosmicSettings) => void;
}

export function CosmicControl({ lang, settings, onChange }: CosmicControlProps) {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const t = COPY[lang].cosmic;
  const isNova = settings.themeMode === 'supernova';

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={panelRef} className="fixed right-5 bottom-5 z-40 flex flex-col items-end gap-3">
      {open && (
        <div
          className="w-72 rounded-2xl border border-white/12 bg-[#0a0d16]/90 p-5 shadow-[0_24px_60px_rgba(0,0,0,0.65)] backdrop-blur-2xl animate-modal-enter"
          role="dialog"
          aria-label={t.title}
        >
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-white">{t.title}</h3>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t.close}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-white/[0.08] hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* 12. Theme Mode Toggle: Deep Space / Supernova */}
          <div className="mb-4">
            <span className="mb-1.5 block font-mono text-[10.5px] text-slate-400 uppercase">
              {t.themeLabel}
            </span>
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-white/[0.08] bg-white/[0.03] p-1">
              <button
                type="button"
                onClick={() => onChange({ ...settings, themeMode: 'deep-space' })}
                className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                  !isNova
                    ? 'bg-gradient-to-r from-violet-600/90 to-blue-600/90 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Orbit className="h-3 w-3" aria-hidden="true" />
                <span>{t.deepSpace}</span>
              </button>
              <button
                type="button"
                onClick={() => onChange({ ...settings, themeMode: 'supernova' })}
                className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                  isNova
                    ? 'bg-gradient-to-r from-red-600/90 to-amber-500/90 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Flame className="h-3 w-3" aria-hidden="true" />
                <span>{t.supernova}</span>
              </button>
            </div>
          </div>

          {/* Presets */}
          <div className="mb-5 grid grid-cols-3 gap-1 rounded-lg border border-white/[0.08] bg-white/[0.03] p-1">
            {COSMIC_PRESETS.map((preset) => {
              const isMatch =
                settings.starDensity === preset.settings.starDensity &&
                settings.nebulaIntensity === preset.settings.nebulaIntensity &&
                settings.glowIntensity === preset.settings.glowIntensity;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    onChange({
                      ...preset.settings,
                      motionEnabled: settings.motionEnabled,
                      themeMode: settings.themeMode,
                    })
                  }
                  className={`rounded-md px-2 py-1.5 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isMatch
                      ? isNova
                        ? 'bg-orange-600/85 text-white shadow-sm'
                        : 'bg-violet-600/85 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {preset.label[lang]}
                </button>
              );
            })}
          </div>

          {/* Sliders */}
          <div className="space-y-4">
            <label className="block">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-slate-300">{t.starDensity}</span>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {settings.starDensity}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={settings.starDensity}
                onChange={(e) =>
                  onChange({ ...settings, starDensity: Number(e.target.value) })
                }
                className="cosmic-slider"
              />
            </label>

            <label className="block">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-slate-300">{t.nebulaIntensity}</span>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {settings.nebulaIntensity}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={settings.nebulaIntensity}
                onChange={(e) =>
                  onChange({ ...settings, nebulaIntensity: Number(e.target.value) })
                }
                className="cosmic-slider"
              />
            </label>

            <label className="block">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-slate-300">{t.glowIntensity}</span>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {settings.glowIntensity}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={settings.glowIntensity}
                onChange={(e) =>
                  onChange({ ...settings, glowIntensity: Number(e.target.value) })
                }
                className="cosmic-slider"
              />
            </label>
          </div>

          {/* Motion Toggle + Reset */}
          <div className="mt-5 flex items-center justify-between gap-2 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              onClick={() =>
                onChange({ ...settings, motionEnabled: !settings.motionEnabled })
              }
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.09] cursor-pointer"
            >
              {settings.motionEnabled ? (
                <Pause className="h-3 w-3 text-violet-300" />
              ) : (
                <Play className="h-3 w-3 text-emerald-300" />
              )}
              <span>{settings.motionEnabled ? t.motionOn : t.motionOff}</span>
            </button>

            <button
              type="button"
              onClick={() => onChange({ ...DEFAULT_COSMIC_SETTINGS })}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span>{t.reset}</span>
            </button>
          </div>
        </div>
      )}

      {/* Floating trigger button */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className={`inline-flex h-10 items-center gap-2 rounded-full border px-4 text-xs font-medium backdrop-blur-xl transition-all duration-200 cursor-pointer shadow-[0_12px_32px_rgba(0,0,0,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
          open
            ? 'border-violet-400/50 bg-violet-600/30 text-white'
            : 'border-white/12 bg-[#0a0d16]/78 text-slate-200 hover:border-violet-400/40 hover:bg-[#101423]/90 hover:text-white'
        }`}
      >
        <Sliders className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
        <span className="whitespace-nowrap">{t.button}</span>
      </button>
    </div>
  );
}
