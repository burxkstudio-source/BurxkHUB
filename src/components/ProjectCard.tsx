import { useState, type MouseEvent } from 'react';
import { ArrowUpRight, Bot, Gamepad2, Monitor, SlidersHorizontal } from 'lucide-react';
import type { Language, ProjectItem } from '../data/content';
import { ScrambleText } from './SpaceEffects';

interface ProjectCardProps {
  project: ProjectItem;
  lang: Language;
  glowStrength: number;
  index: number;
  onInspect: (project: ProjectItem) => void;
}

function CategoryIcon({ category, className }: { category: ProjectItem['category']; className?: string }) {
  if (category === 'game') return <Gamepad2 className={className} aria-hidden="true" />;
  if (category === 'desktop') return <Monitor className={className} aria-hidden="true" />;
  return <Bot className={className} aria-hidden="true" />;
}

export function ProjectCard({
  project,
  lang,
  glowStrength,
  index,
  onInspect,
}: ProjectCardProps) {
  const [imageError, setImageError] = useState(false);

  const handleMouseMove = (e: MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const nx = x / rect.width - 0.5;
    const ny = y / rect.height - 0.5;
    // 7. Compute cursor angle for Prismatic Edge Glow refraction
    const angleDeg = (Math.atan2(ny, nx) * 180) / Math.PI + 180;
    e.currentTarget.style.setProperty('--mouse-x', `${x}px`);
    e.currentTarget.style.setProperty('--mouse-y', `${y}px`);
    e.currentTarget.style.setProperty('--mouse-angle', `${angleDeg.toFixed(1)}deg`);
    e.currentTarget.style.setProperty('--rx', `${(-ny * 6.5).toFixed(2)}deg`);
    e.currentTarget.style.setProperty('--ry', `${(nx * 6.5).toFixed(2)}deg`);
  };

  const handleMouseLeave = (e: MouseEvent<HTMLElement>) => {
    e.currentTarget.style.setProperty('--rx', '0deg');
    e.currentTarget.style.setProperty('--ry', '0deg');
  };

  return (
    <article
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        ['--glow-strength' as string]: glowStrength,
        animationDelay: `${index * 65}ms`,
      }}
      className="glass-spotlight card-3d animate-card-enter group flex h-full flex-col rounded-2xl"
    >
      {/* Visual Artwork Container */}
      <div className="relative z-10 aspect-[16/10] w-full overflow-hidden border-b border-white/[0.06] bg-[#090c14]">
        {!imageError ? (
          <img
            src={project.image}
            alt={project.imageAlt[lang]}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setImageError(true)}
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.045]"
          />
        ) : (
          <div
            className={`flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-br ${project.fallbackGradient} px-6 text-center`}
          >
            <CategoryIcon category={project.category} className="h-10 w-10 text-violet-300/80" />
            <span className="font-display text-lg font-semibold text-white/90">{project.title}</span>
          </div>
        )}

        {/* Measured contrast scrim at bottom of artwork */}
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080a12]/90 via-[#080a12]/25 to-transparent"
          aria-hidden="true"
        />

        {/* Subtle category label anchored softly in bottom-left */}
        <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-slate-200/95">
            <CategoryIcon category={project.category} className="h-3.5 w-3.5 text-violet-300" />
            <span>{project.categoryLabel[lang]}</span>
          </span>
          <span className="font-mono text-[11px] font-medium text-slate-300/90 tabular-nums">
            {project.version}
          </span>
        </div>
      </div>

      {/* Card Content */}
      <div className="relative z-10 flex flex-1 flex-col p-6">
        {/* Clean unboxed monospace metadata with typographic separators */}
        <div className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11.5px] text-slate-400 tabular-nums">
          {project.tags[lang].map((tag, idx) => (
            <span key={tag} className="inline-flex items-center gap-2">
              {idx > 0 && (
                <span className="text-slate-600" aria-hidden="true">
                  |
                </span>
              )}
              <span>{tag}</span>
            </span>
          ))}
        </div>

        <h3 className="font-display text-xl font-semibold tracking-tight text-white">
          <ScrambleText text={project.title} speed={26} />
        </h3>

        <p className="mt-2.5 text-[14.5px] leading-relaxed text-slate-300/90">
          {project.shortDescription[lang]}
        </p>

        {/* Highlight metric for Burxk Customizing */}
        {project.highlightMetric && (
          <p className="mt-4 border-t border-white/[0.08] pt-3 font-mono text-xs leading-relaxed text-violet-200/95 tabular-nums">
            {project.highlightMetric[lang]}
          </p>
        )}

        {/* Action Row pinned to bottom for equal height alignment */}
        <div className="mt-auto pt-6 flex flex-col sm:flex-row gap-2.5">
          <a
            href={project.primaryUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600/95 to-blue-600/95 px-4 text-xs font-semibold text-white transition-all duration-200 hover:from-violet-500 hover:to-blue-500 hover:shadow-[0_0_20px_rgba(124,58,237,0.35)] active:scale-[0.985] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
          >
            <span>{project.primaryCta[lang]}</span>
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </a>

          <button
            type="button"
            onClick={() => onInspect(project)}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-4 text-xs font-medium text-slate-200 transition-all duration-200 hover:border-violet-400/45 hover:bg-white/[0.09] hover:text-white active:scale-[0.985] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
            <span>{project.secondaryCta[lang]}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
