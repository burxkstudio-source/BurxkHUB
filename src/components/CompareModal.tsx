import { ArrowUpRight, GitCompareArrows, X } from 'lucide-react';
import { COPY, type Language, type ProjectItem } from '../data/content';

interface CompareModalProps {
  open: boolean;
  lang: Language;
  projects: ProjectItem[];
  onClose: () => void;
  onRemove: (id: string) => void;
}

export function CompareModal({
  open,
  lang,
  projects,
  onClose,
  onRemove,
}: CompareModalProps) {
  const t = COPY[lang].compare;
  if (!open) return null;

  return (
    <div
      className="animate-backdrop-fade fixed inset-0 z-[84] flex items-center justify-center bg-black/74 p-4 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.title}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-enter flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/14 bg-[#090c15]/95 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <GitCompareArrows className="h-5 w-5 text-[var(--accent-c)]" aria-hidden="true" />
            <div>
              <h3 className="font-display text-lg font-bold text-white">{t.title}</h3>
              <p className="text-xs text-slate-400">{t.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-6">
          {projects.length < 2 ? (
            <p className="py-12 text-center text-sm text-slate-400">{t.needTwo}</p>
          ) : (
            <div
              className={`grid gap-5 ${
                projects.length === 2 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 md:grid-cols-3'
              }`}
            >
              {projects.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-col rounded-2xl border border-white/10 bg-white/[0.03] overflow-hidden"
                >
                  <div className="relative h-32 w-full bg-[#060811]">
                    <img
                      src={p.image}
                      alt={p.imageAlt[lang]}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#090c15] via-transparent to-transparent" />
                    <button
                      type="button"
                      onClick={() => onRemove(p.id)}
                      aria-label={t.close}
                      className="absolute top-2 right-2 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-black/55 text-slate-200 backdrop-blur-md hover:bg-rose-500/40 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <h4 className="absolute bottom-2.5 left-4 font-display text-base font-bold text-white">
                      {p.title}
                    </h4>
                  </div>

                  <div className="flex flex-1 flex-col gap-4 p-4 text-xs">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-lg border border-white/[0.07] bg-white/[0.02] p-2.5">
                        <p className="font-mono text-[10px] text-slate-500">{t.category}</p>
                        <p className="mt-0.5 font-medium text-slate-100">{p.categoryLabel[lang]}</p>
                      </div>
                      <div className="rounded-lg border border-white/[0.07] bg-white/[0.02] p-2.5">
                        <p className="font-mono text-[10px] text-slate-500">{t.version}</p>
                        <p className="mt-0.5 font-mono text-slate-100">{p.version}</p>
                      </div>
                    </div>

                    <div>
                      <p className="mb-1.5 font-mono text-[10px] text-slate-500">{t.status}</p>
                      <p className="leading-relaxed text-slate-300">{p.versionStatus[lang]}</p>
                    </div>

                    <div>
                      <p className="mb-2 font-mono text-[10px] text-slate-500">{t.specs}</p>
                      <dl className="space-y-1.5">
                        {p.specs.map((spec) => (
                          <div
                            key={spec.label.tr}
                            className="flex items-center justify-between gap-2 border-b border-white/[0.05] pb-1"
                          >
                            <dt className="text-slate-400">{spec.label[lang]}</dt>
                            <dd className="font-mono text-slate-100 text-right">{spec.value[lang]}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>

                    {p.features?.[lang]?.length ? (
                      <div>
                        <p className="mb-1.5 font-mono text-[10px] text-slate-500">{t.highlights}</p>
                        <ul className="space-y-1 text-slate-300">
                          {p.features[lang].slice(0, 4).map((f) => (
                            <li key={f} className="leading-snug">• {f}</li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    <a
                      href={p.primaryUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-auto inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[var(--accent-a)] to-[var(--accent-b)] px-3 text-xs font-semibold text-white transition hover:brightness-110"
                    >
                      <span>{t.openProject}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
