import { useState } from 'react';
import type { Language } from '../data/content';

interface DataShardProps {
  id: string;
  collected: boolean;
  onCollect: (id: string) => void;
  lang: Language;
  className?: string;
}

export function DataShard({ id, collected, onCollect, lang, className = '' }: DataShardProps) {
  const [bursting, setBursting] = useState(false);

  if (collected && !bursting) return null;

  const handleClick = () => {
    if (bursting || collected) return;
    setBursting(true);
    onCollect(id);
    window.setTimeout(() => setBursting(false), 650);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={lang === 'tr' ? 'Gizli Veri Parçacığını Topla' : 'Collect Hidden Data Shard'}
      title={lang === 'tr' ? 'Gizli Veri Parçacığı · +75 BXC' : 'Hidden Data Shard · +75 BXC'}
      className={`group relative inline-flex h-8 w-8 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/80 ${
        bursting ? 'pointer-events-none scale-150 opacity-0' : 'opacity-65 hover:opacity-100'
      } transition-all duration-500 ${className}`}
    >
      <span
        aria-hidden="true"
        className="absolute inset-1 rounded-full bg-cyan-400/20 blur-md transition-all duration-300 group-hover:scale-125 group-hover:bg-cyan-300/40"
      />
      <span
        aria-hidden="true"
        className="animate-shard-float relative inline-flex items-center justify-center drop-shadow-[0_0_10px_rgba(56,189,248,0.85)]"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4">
          <defs>
            <linearGradient id={`shard-${id}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#67e8f9" />
              <stop offset="50%" stopColor="#c084fc" />
              <stop offset="100%" stopColor="#fde047" />
            </linearGradient>
          </defs>
          <polygon
            points="12,1.5 20,9.5 12,22.5 4,9.5"
            fill={`url(#shard-${id})`}
            stroke="rgba(255,255,255,0.85)"
            strokeWidth="1"
          />
          <polyline
            points="12,1.5 12,22.5"
            stroke="rgba(255,255,255,0.55)"
            strokeWidth="0.7"
            fill="none"
          />
          <polyline
            points="4,9.5 12,12 20,9.5"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="0.7"
            fill="none"
          />
        </svg>
      </span>
      {bursting && (
        <span
          aria-hidden="true"
          className="absolute inset-0 animate-ping rounded-full border border-cyan-300/90"
        />
      )}
    </button>
  );
}
