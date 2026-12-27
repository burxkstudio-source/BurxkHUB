import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Eye,
  Flame,
  Music,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  Sparkles,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import {
  COPY,
  COSMIC_PRESETS,
  DEFAULT_COSMIC_SETTINGS,
  type CosmicSettings,
  type CosmicThemeMode,
  type Language,
} from '../data/content';
import type { AudioSettings } from '../utils/soundEngine';

interface CosmicControlProps {
  lang: Language;
  settings: CosmicSettings;
  audioSettings: AudioSettings;
  hudVisible: boolean;
  onChange: (next: CosmicSettings) => void;
  onAudioChange: (next: AudioSettings) => void;
  onToggleHud: () => void;
  onEnterZen: () => void;
}

const THEME_OPTIONS: Array<{
  id: CosmicThemeMode;
  icon: typeof Orbit;
  activeClass: string;
}> = [
  {
    id: 'deep-space',
    icon: Orbit,
    activeClass: 'bg-gradient-to-r from-violet-600/90 to-blue-600/90 text-white shadow-sm',
  },
  {
    id: 'supernova',
    icon: Flame,
    activeClass: 'bg-gradient-to-r from-red-600/90 to-amber-500/90 text-white shadow-sm',
  },
  {
    id: 'aurora',
    icon: Wind,
    activeClass: 'bg-gradient-to-r from-emerald-600/90 to-cyan-500/90 text-white shadow-sm',
  },
  {
    id: 'quartz',
    icon: Sparkles,
    activeClass: 'bg-gradient-to-r from-slate-500/90 to-sky-500/90 text-white shadow-sm',
  },
];

export function CosmicControl({
  lang,
  settings,
  audioSettings,
  hudVisible,
  onChange,
  onAudioChange,
  onToggleHud,
  onEnterZen,
}: CosmicControlProps) {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const t = COPY[lang].cosmic;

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
          className="max-h-[78vh] w-80 overflow-y-auto rounded-2xl border border-white/12 bg-[#0a0d16]/92 p-5 shadow-[0_24px_60px_rgba(0,0,0,0.65)] backdrop-blur-2xl animate-modal-enter"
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

          {/* 4-Theme Selector Grid */}
          <div className="mb-4">
            <span className="mb-1.5 block font-mono text-[10.5px] text-slate-400 uppercase">
              {t.themeLabel}
            </span>
            <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] p-1">
              {THEME_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = settings.themeMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChange({ ...settings, themeMode: opt.id })}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                      active ? opt.activeClass : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">{t.themes[opt.id]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Presets */}
          <div className="mb-4 grid grid-cols-3 gap-1 rounded-lg border border-white/[0.08] bg-white/[0.03] p-1">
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
                      ? 'bg-[var(--accent-a)] text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {preset.label[lang]}
                </button>
              );
            })}
          </div>

          {/* Atmosphere Sliders */}
          <div className="space-y-3.5">
            <label className="block">
              <div className="mb-1 flex items-center justify-between text-xs">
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
              <div className="mb-1 flex items-center justify-between text-xs">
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
              <div className="mb-1 flex items-center justify-between text-xs">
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

          {/* Procedural Sci-Fi Audio Controls */}
          <div className="mt-4 border-t border-white/[0.08] pt-4 space-y-3">
            <span className="block font-mono text-[10.5px] text-slate-400 uppercase">
              {t.audioTitle}
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onAudioChange({
                    ...audioSettings,
                    ambientEnabled: !audioSettings.ambientEnabled,
                  })
                }
                className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border px-2 text-[11px] font-medium transition-colors cursor-pointer ${
                  audioSettings.ambientEnabled
                    ? 'border-emerald-400/45 bg-emerald-500/20 text-emerald-100'
                    : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                }`}
              >
                <Music className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="truncate">{t.ambientLabel}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onAudioChange({
                    ...audioSettings,
                    sfxEnabled: !audioSettings.sfxEnabled,
                  })
                }
                className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border px-2 text-[11px] font-medium transition-colors cursor-pointer ${
                  audioSettings.sfxEnabled
                    ? 'border-cyan-400/45 bg-cyan-500/20 text-cyan-100'
                    : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                }`}
              >
                {audioSettings.sfxEnabled ? (
                  <Volume2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-3 w-3 shrink-0" aria-hidden="true" />
                )}
                <span className="truncate">{t.sfxLabel}</span>
              </button>
            </div>

            <label className="block">
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="text-slate-300">{t.volumeLabel}</span>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {Math.round(audioSettings.volume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(audioSettings.volume * 100)}
                onChange={(e) =>
                  onAudioChange({
                    ...audioSettings,
                    volume: Number(e.target.value) / 100,
                  })
                }
                className="cosmic-slider"
              />
            </label>
          </div>

          {/* FPS HUD & Zen Space Mode */}
          <div className="mt-4 grid grid-cols-2 gap-1.5 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              onClick={onToggleHud}
              className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border px-2 text-[11px] font-medium transition-colors cursor-pointer ${
                hudVisible
                  ? 'border-[var(--accent-c)]/50 bg-white/12 text-white'
                  : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
              }`}
            >
              <Activity className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">FPS HUD</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onEnterZen();
              }}
              title={t.zenHint}
              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2 text-[11px] font-medium text-slate-300 transition-colors hover:border-white/30 hover:bg-white/[0.1] hover:text-white cursor-pointer"
            >
              <Eye className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{t.zenLabel}</span>
            </button>
          </div>

          {/* Motion Toggle + Reset */}
          <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/[0.08] pt-4">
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
        className={`inline-flex h-10 items-center gap-2 rounded-full border px-4 text-xs font-medium backdrop-blur-xl transition-all duration-200 cursor-pointer shadow-[0_12px_32px_rgba(0,0,0,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
          open
            ? 'border-white/30 bg-[var(--accent-a)]/35 text-white'
            : 'border-white/12 bg-[#0a0d16]/78 text-slate-200 hover:border-white/30 hover:bg-[#101423]/90 hover:text-white'
        }`}
      >
        <Sliders className="h-3.5 w-3.5 text-[var(--accent-c)]" aria-hidden="true" />
        <span className="whitespace-nowrap">{t.button}</span>
      </button>
    </div>
  );
}
