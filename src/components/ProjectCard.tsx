import { useRef, useState, type MouseEvent } from 'react';
import {
  ArrowUpRight,
  Bot,
  Gamepad2,
  GitCompareArrows,
  Heart,
  Monitor,
  QrCode,
  SlidersHorizontal,
} from 'lucide-react';
import { COPY, type Language, type ProjectItem } from '../data/content';
import { ScrambleText } from './SpaceEffects';

interface ProjectCardProps {
  project: ProjectItem;
  lang: Language;
  glowStrength: number;
  index: number;
  isFavorite: boolean;
  isCompared: boolean;
  onInspect: (project: ProjectItem) => void;
  onToggleFavorite: (id: string) => void;
  onToggleCompare: (id: string) => void;
  onShare: (project: ProjectItem) => void;
}

function CategoryIcon({
  category,
  className,
}: {
  category: ProjectItem['category'];
  className?: string;
}) {
  if (category === 'game') return <Gamepad2 className={className} aria-hidden="true" />;
  if (category === 'desktop') return <Monitor className={className} aria-hidden="true" />;
  return <Bot className={className} aria-hidden="true" />;
}

export function ProjectCard({
  project,
  lang,
  glowStrength,
  index,
  isFavorite,
  isCompared,
  onInspect,
  onToggleFavorite,
  onToggleCompare,
  onShare,
}: ProjectCardProps) {
  const [imageError, setImageError] = useState(false);
  const glareRef = useRef<HTMLDivElement | null>(null);
  const mediaRef = useRef<HTMLDivElement | null>(null);
  const t = COPY[lang].projects;

  const handleMouseMove = (e: MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const nx = x / rect.width - 0.5;
    const ny = y / rect.height - 0.5;
    const angleDeg = (Math.atan2(ny, nx) * 180) / Math.PI + 180;
    e.currentTarget.style.setProperty('--mouse-x', `${x}px`);
    e.currentTarget.style.setProperty('--mouse-y', `${y}px`);
    e.currentTarget.style.setProperty('--mouse-angle', `${angleDeg.toFixed(1)}deg`);
    e.currentTarget.style.setProperty('--rx', `${(-ny * 6.5).toFixed(2)}deg`);
    e.currentTarget.style.setProperty('--ry', `${(nx * 6.5).toFixed(2)}deg`);

    // 3D specular glare sheen tracking pointer
    if (glareRef.current) {
      const gx = (x / rect.width) * 100;
      const gy = (y / rect.height) * 100;
      glareRef.current.style.opacity = '1';
      glareRef.current.style.background = `radial-gradient(280px circle at ${gx.toFixed(1)}% ${gy.toFixed(1)}%, rgba(255,255,255,0.16), transparent 65%)`;
    }

    // Inner artwork subtle parallax depth
    if (mediaRef.current) {
      mediaRef.current.style.transform = `translate3d(${(-nx * 9).toFixed(1)}px, ${(-ny * 7).toFixed(1)}px, 0) scale(1.06)`;
    }
  };

  const handleMouseLeave = (e: MouseEvent<HTMLElement>) => {
    e.currentTarget.style.setProperty('--rx', '0deg');
    e.currentTarget.style.setProperty('--ry', '0deg');
    if (glareRef.current) {
      glareRef.current.style.opacity = '0';
    }
    if (mediaRef.current) {
      mediaRef.current.style.transform = 'translate3d(0, 0, 0) scale(1)';
    }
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
      {/* Dynamic 3D Specular Glare Sheen */}
      <div
        ref={glareRef}
        className="pointer-events-none absolute inset-0 z-20 rounded-2xl opacity-0 transition-opacity duration-200 mix-blend-screen"
        aria-hidden="true"
      />

      {/* Visual Artwork Container with inner parallax */}
      <div className="dark-surface relative z-10 aspect-[16/10] w-full overflow-hidden border-b border-white/[0.06] bg-[#090c14]">
        <div
          ref={mediaRef}
          className="h-full w-full transition-transform duration-300 ease-out will-change-transform"
        >
          {!imageError ? (
            <img
              src={project.image}
              alt={project.imageAlt[lang]}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => setImageError(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div
              className={`flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-br ${project.fallbackGradient} px-6 text-center`}
            >
              <CategoryIcon category={project.category} className="h-10 w-10 text-violet-300/80" />
              <span className="font-display text-lg font-semibold text-white/90">
                {project.title}
              </span>
            </div>
          )}
        </div>

        {/* Contrast scrim */}
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080a12]/90 via-[#080a12]/25 to-transparent"
          aria-hidden="true"
        />

        {/* Quick action icons (Favorite, Compare, Share QR) */}
        <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onToggleFavorite(project.id)}
            title={isFavorite ? t.favoriteRemove : t.favoriteAdd}
            aria-label={isFavorite ? t.favoriteRemove : t.favoriteAdd}
            aria-pressed={isFavorite}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border backdrop-blur-md transition-all cursor-pointer ${
              isFavorite
                ? 'border-rose-400/50 bg-rose-500/25 text-rose-200 shadow-[0_0_12px_rgba(244,63,94,0.35)]'
                : 'border-white/12 bg-black/45 text-slate-300 hover:border-white/30 hover:bg-black/65 hover:text-white'
            }`}
          >
            <Heart
              className={`h-3.5 w-3.5 ${isFavorite ? 'fill-rose-400 text-rose-300' : ''}`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => onToggleCompare(project.id)}
            title={isCompared ? t.compareRemove : t.compareAdd}
            aria-label={isCompared ? t.compareRemove : t.compareAdd}
            aria-pressed={isCompared}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border backdrop-blur-md transition-all cursor-pointer ${
              isCompared
                ? 'border-cyan-400/60 bg-cyan-500/25 text-cyan-100 shadow-[0_0_12px_rgba(56,189,248,0.35)]'
                : 'border-white/12 bg-black/45 text-slate-300 hover:border-white/30 hover:bg-black/65 hover:text-white'
            }`}
          >
            <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onShare(project)}
            title={t.shareProject}
            aria-label={t.shareProject}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-black/45 text-slate-300 backdrop-blur-md transition-all hover:border-white/30 hover:bg-black/65 hover:text-white cursor-pointer"
          >
            <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Category label & version */}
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

        {project.highlightMetric && (
          <p className="mt-4 border-t border-white/[0.08] pt-3 font-mono text-xs leading-relaxed text-violet-200/95 tabular-nums">
            {project.highlightMetric[lang]}
          </p>
        )}

        <div className="mt-auto pt-6 flex flex-col sm:flex-row gap-2.5">
          <a
            href={project.primaryUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="keep-light inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[var(--accent-a)] to-[var(--accent-b)] px-4 text-xs font-semibold text-white transition-all duration-200 hover:brightness-110 hover:shadow-[0_0_20px_rgba(var(--accent-a-rgb),0.4)] active:scale-[0.985] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            <span>{project.primaryCta[lang]}</span>
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </a>

          <button
            type="button"
            onClick={() => onInspect(project)}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-4 text-xs font-medium text-slate-200 transition-all duration-200 hover:border-white/30 hover:bg-white/[0.09] hover:text-white active:scale-[0.985] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-200" aria-hidden="true" />
            <span>{project.secondaryCta[lang]}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
