import { useState, type MouseEvent } from 'react';
import { ArrowBigUp, Bot, Gamepad2, Monitor } from 'lucide-react';
import {
  COPY,
  type Language,
  type RoadmapItem,
  type RoadmapStatus,
} from '../data/content';
import { ScrambleText } from './SpaceEffects';

interface RoadmapSectionProps {
  items: RoadmapItem[];
  votedIds: string[];
  lang: Language;
  glowStrength: number;
  onVote: (id: string) => void;
}

const STATUS_DOT: Record<RoadmapStatus, string> = {
  planned: 'bg-slate-400',
  'in-progress': 'bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)]',
  soon: 'bg-violet-400 shadow-[0_0_8px_rgba(167,139,250,0.8)]',
  shipped: 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]',
};

function CategoryIcon({ category }: { category: RoadmapItem['category'] }) {
  if (category === 'game') return <Gamepad2 className="h-3.5 w-3.5 text-indigo-300" aria-hidden="true" />;
  if (category === 'desktop') return <Monitor className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />;
  return <Bot className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />;
}

export function RoadmapSection({
  items,
  votedIds,
  lang,
  glowStrength,
  onVote,
}: RoadmapSectionProps) {
  const t = COPY[lang].roadmap;
  const [pendingId, setPendingId] = useState<string | null>(null);

  if (!items.length) return null;

  const handleMove = (e: MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const angleDeg =
      (Math.atan2(y / rect.height - 0.5, x / rect.width - 0.5) * 180) / Math.PI + 180;
    e.currentTarget.style.setProperty('--mouse-x', `${x}px`);
    e.currentTarget.style.setProperty('--mouse-y', `${y}px`);
    e.currentTarget.style.setProperty('--mouse-angle', `${angleDeg.toFixed(1)}deg`);
  };

  return (
    <section
      id="roadmap"
      className="mx-auto max-w-6xl px-5 py-20 sm:px-6 sm:py-24 lg:px-8"
    >
      <div className="mb-10">
        <p className="mb-2 font-mono text-xs font-medium tracking-[0.12em] text-violet-300/90">
          {t.kicker}
        </p>
        <h2 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
          <ScrambleText text={t.title} />
        </h2>
        <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-slate-400 sm:text-[15px]">
          {t.subtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {items.map((item) => {
          const voted = votedIds.includes(item.id);
          return (
            <article
              key={item.id}
              onMouseMove={handleMove}
              style={{ ['--glow-strength' as string]: glowStrength }}
              className="glass-spotlight flex items-start justify-between gap-4 rounded-2xl p-5"
            >
              <div className="relative z-10 min-w-0 flex-1">
                <div className="mb-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <span className={`h-2 w-2 rounded-full ${STATUS_DOT[item.status]}`} />
                    <span className="text-slate-200">{t.status[item.status]}</span>
                  </span>
                  <span className="text-slate-600" aria-hidden="true">|</span>
                  <span className="inline-flex items-center gap-1">
                    <CategoryIcon category={item.category} />
                    <span className="capitalize">{item.category}</span>
                  </span>
                </div>

                <h3 className="font-display text-lg font-semibold text-white">
                  {item.title[lang]}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-300/85">
                  {item.description[lang]}
                </p>
              </div>

              <button
                type="button"
                disabled={pendingId === item.id}
                onClick={async () => {
                  setPendingId(item.id);
                  try {
                    await onVote(item.id);
                  } finally {
                    setPendingId(null);
                  }
                }}
                aria-pressed={voted}
                className={`relative z-10 flex w-14 shrink-0 flex-col items-center justify-center rounded-xl border py-2.5 transition-all cursor-pointer active:scale-95 ${
                  voted
                    ? 'border-[var(--accent-c)]/60 bg-white/12 text-white shadow-[0_0_16px_rgba(var(--accent-c-rgb),0.28)]'
                    : 'border-white/12 bg-white/[0.04] text-slate-300 hover:border-white/30 hover:bg-white/[0.09] hover:text-white'
                }`}
                title={voted ? t.votedLabel : t.voteLabel}
              >
                <ArrowBigUp
                  className={`h-5 w-5 transition-transform ${voted ? 'fill-current text-[var(--accent-c)] -translate-y-0.5' : ''}`}
                  aria-hidden="true"
                />
                <span className="mt-0.5 font-mono text-xs font-semibold tabular-nums">
                  {item.votes}
                </span>
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
