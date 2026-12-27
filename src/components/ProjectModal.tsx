import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Bot,
  Check,
  Gamepad2,
  Monitor,
  QrCode,
  ShieldCheck,
  X,
} from 'lucide-react';
import { COPY, type Language, type ProjectItem } from '../data/content';

interface ProjectModalProps {
  project: ProjectItem | null;
  lang: Language;
  onClose: () => void;
  onShare?: (project: ProjectItem) => void;
}

export function ProjectModal({ project, lang, onClose, onShare }: ProjectModalProps) {
  const [imageError, setImageError] = useState(false);
  const [selectedThemeId, setSelectedThemeId] = useState<string>('aurora');
  const t = COPY[lang].modal;

  useEffect(() => {
    setImageError(false);
    if (project?.themePacks?.[0]) {
      setSelectedThemeId(project.themePacks[0].id);
    }
  }, [project]);

  useEffect(() => {
    if (!project) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [project, onClose]);

  if (!project) return null;

  const activeTheme = project.themePacks?.find((pack) => pack.id === selectedThemeId);
  const dynamicAccent = activeTheme?.accent ?? project.accentColor;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 animate-backdrop-fade"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-project-title"
    >
      {/* Dimmed frosted backdrop */}
      <button
        type="button"
        onClick={onClose}
        aria-label={t.close}
        className="absolute inset-0 bg-[#020308]/80 backdrop-blur-md cursor-default"
      />

      {/* Modal Card */}
      <div
        className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#0a0d16]/92 shadow-[0_32px_90px_rgba(0,0,0,0.75)] backdrop-blur-2xl animate-modal-enter"
        style={{
          boxShadow: `0 32px 90px rgba(0,0,0,0.78), 0 0 0 1px ${dynamicAccent}33, 0 0 48px ${dynamicAccent}1c`,
        }}
      >
        {/* Top Accent Hairline */}
        <div
          className="h-[2px] w-full shrink-0 transition-colors duration-300"
          style={{
            background: activeTheme
              ? activeTheme.gradient
              : `linear-gradient(90deg, ${project.accentColor}, #2563eb)`,
          }}
        />

        {/* Scrollable Content */}
        <div className="overflow-y-auto">
          {/* Header Visual */}
          <div className="relative h-52 sm:h-60 w-full overflow-hidden border-b border-white/[0.08] bg-[#070911]">
            {!imageError ? (
              <img
                src={project.image}
                alt={project.imageAlt[lang]}
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div
                className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${project.fallbackGradient}`}
              >
                {project.category === 'game' ? (
                  <Gamepad2 className="h-12 w-12 text-violet-300/80" />
                ) : project.category === 'desktop' ? (
                  <Monitor className="h-12 w-12 text-violet-300/80" />
                ) : (
                  <Bot className="h-12 w-12 text-violet-300/80" />
                )}
              </div>
            )}

            <div className="absolute inset-0 bg-gradient-to-t from-[#0a0d16] via-[#0a0d16]/35 to-black/30" />

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              className="absolute top-4 right-4 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-black/55 text-slate-200 backdrop-blur-md transition-colors hover:bg-black/80 hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="absolute bottom-4 left-6 right-6">
              <div className="mb-1.5 flex items-center gap-2 font-mono text-xs text-slate-300/95 tabular-nums">
                <span>{project.categoryLabel[lang]}</span>
                <span className="text-slate-500" aria-hidden="true">·</span>
                <span>{project.version}</span>
              </div>
              <h2
                id="modal-project-title"
                className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white"
              >
                {project.title}
              </h2>
            </div>
          </div>

          <div className="space-y-7 p-6 sm:p-7">
            <p className="text-[15px] leading-relaxed text-slate-300">
              {project.shortDescription[lang]}
            </p>

            {/* Technical Specs Grid */}
            <section>
              <h3 className="mb-3 font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">
                {t.specs}
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {project.specs.map((spec) => (
                  <div
                    key={spec.label.en}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.025] px-3.5 py-3"
                  >
                    <div className="text-[11px] text-slate-400">{spec.label[lang]}</div>
                    <div className="mt-1 font-mono text-xs font-medium text-white tabular-nums">
                      {spec.value[lang]}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Version Status */}
            <section className="border-t border-white/[0.08] pt-5">
              <h3 className="mb-2 font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">
                {t.status}
              </h3>
              <p className="text-sm text-slate-200">{project.versionStatus[lang]}</p>
            </section>

            {/* Game Controls (The Last Lesson) */}
            {project.controls && (
              <section className="border-t border-white/[0.08] pt-5">
                <h3 className="mb-3 font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">
                  {t.controls}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {project.controls.map((ctrl) => (
                    <div
                      key={ctrl.key}
                      className="flex items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2.5"
                    >
                      <kbd className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-white/20 bg-white/[0.08] font-mono text-sm font-semibold text-white shadow-[0_2px_0_rgba(255,255,255,0.12)]">
                        {ctrl.key}
                      </kbd>
                      <span className="text-sm text-slate-200">{ctrl.action[lang]}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* 6 Theme Packs Interactive Preview (Burxk Customizing) */}
            {project.themePacks && (
              <section className="border-t border-white/[0.08] pt-5">
                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">
                    {t.themePacks}
                  </h3>
                  <span className="text-xs text-slate-500">{t.themePreviewHint}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {project.themePacks.map((pack) => {
                    const isSelected = pack.id === selectedThemeId;
                    return (
                      <button
                        key={pack.id}
                        type="button"
                        onClick={() => setSelectedThemeId(pack.id)}
                        className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-all duration-200 cursor-pointer ${
                          isSelected
                            ? 'border-white/30 bg-white/[0.08] text-white'
                            : 'border-white/[0.08] bg-white/[0.025] text-slate-300 hover:border-white/20 hover:bg-white/[0.05]'
                        }`}
                      >
                        <span
                          className="h-6 w-6 shrink-0 rounded-full ring-1 ring-white/25"
                          style={{ background: pack.gradient }}
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1 truncate text-xs font-medium">
                          {pack.name[lang]}
                        </span>
                        {isSelected && (
                          <Check className="h-3.5 w-3.5 shrink-0 text-white" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Highlights / Features */}
            {project.features && (
              <section className="border-t border-white/[0.08] pt-5">
                <h3 className="mb-3 font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">
                  {t.highlights}
                </h3>
                <ul className="space-y-2 text-sm text-slate-300">
                  {project.features[lang].map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5">
                      <span
                        className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: dynamicAccent }}
                        aria-hidden="true"
                      />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Taskbar Recovery Safety Script */}
            {project.recoveryFile && (
              <section className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-4">
                <div className="flex items-start gap-3">
                  <ShieldCheck
                    className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-emerald-200">
                      {t.recoveryTitle}
                    </h3>
                    <p className="mt-1 font-mono text-xs text-emerald-300/95 break-all">
                      {project.recoveryFile.filename}
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-emerald-100/80">
                      {project.recoveryFile.description[lang]}
                    </p>
                  </div>
                </div>
              </section>
            )}

            {/* Known Notes */}
            <section className="border-t border-white/[0.08] pt-5">
              <h3 className="mb-3 font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">
                {t.notes}
              </h3>
              <ul className="space-y-2 text-sm leading-relaxed text-slate-300/95">
                {project.notes[lang].map((note) => (
                  <li key={note} className="flex items-start gap-2.5">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-slate-500" aria-hidden="true" />
                    <span>{note}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>

        {/* Sticky Modal Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] bg-[#080a12]/95 px-6 py-4 backdrop-blur-xl">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-white/12 bg-white/[0.03] px-4 text-xs font-medium text-slate-300 transition-colors hover:bg-white/[0.08] hover:text-white cursor-pointer"
            >
              {t.close}
            </button>
            {onShare && (
              <button
                type="button"
                onClick={() => onShare(project)}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3.5 text-xs font-medium text-slate-200 transition-colors hover:border-white/30 hover:bg-white/[0.09] hover:text-white cursor-pointer"
              >
                <QrCode className="h-3.5 w-3.5 text-[var(--accent-c)]" aria-hidden="true" />
                <span>{t.shareButton}</span>
              </button>
            )}
          </div>

          <a
            href={project.primaryUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[var(--accent-a)] to-[var(--accent-b)] px-5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(var(--accent-a-rgb),0.3)] transition-all hover:brightness-110"
          >
            <span>{project.primaryCta[lang]}</span>
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
