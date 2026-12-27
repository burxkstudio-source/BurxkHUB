import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { CosmicThemeMode } from '../data/content';

/* ============================================================
   6. KOZMİK İLERLEME ÇUBUĞU (Scroll Laser with Comet Tip)
   GPU scaleX progress bar pinned at top edge of viewport
   ============================================================ */
export function ScrollLaser() {
  const barRef = useRef<HTMLDivElement | null>(null);
  const tipRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let raf = 0;

    const update = () => {
      const doc = document.documentElement;
      const scrollTop = window.scrollY || doc.scrollTop;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const progress = Math.min(1, Math.max(0, scrollTop / maxScroll));

      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${progress.toFixed(4)})`;
      }
      if (tipRef.current) {
        tipRef.current.style.left = `${(progress * 100).toFixed(3)}%`;
        tipRef.current.style.opacity = progress > 0.005 ? '1' : '0';
      }
    };

    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        update();
      });
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[2px] overflow-visible bg-white/[0.03]"
      aria-hidden="true"
    >
      <div
        ref={barRef}
        className="h-full w-full origin-left will-change-transform"
        style={{
          background: 'var(--laser-gradient)',
          transform: 'scaleX(0)',
          boxShadow: '0 0 10px var(--laser-glow)',
        }}
      />
      <div
        ref={tipRef}
        className="absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-opacity duration-200"
        style={{
          left: '0%',
          opacity: 0,
          backgroundColor: 'var(--laser-tip)',
          boxShadow: '0 0 10px var(--laser-tip), 0 0 22px var(--laser-glow)',
        }}
      />
    </div>
  );
}

/* ============================================================
   3. TIKLAMA ŞOK DALGASI (Quantum Ripple)
   Global click energy ring in violet/blue or Supernova gold/crimson
   ============================================================ */
interface Ripple {
  id: number;
  x: number;
  y: number;
}

export function QuantumRippleLayer({ themeMode }: { themeMode: CosmicThemeMode }) {
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const idRef = useRef(0);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const handlePointerDown = (e: PointerEvent) => {
      // Limit simultaneous rings to keep rendering effortless
      const nextId = ++idRef.current;
      const x = e.clientX;
      const y = e.clientY;
      setRipples((prev) => [...prev.slice(-4), { id: nextId, x, y }]);
      window.setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== nextId));
      }, 760);
    };

    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    return () => window.removeEventListener('pointerdown', handlePointerDown);
  }, []);

  const borderColor =
    themeMode === 'supernova'
      ? 'rgba(251, 146, 60, 0.78)'
      : 'rgba(139, 92, 246, 0.78)';
  const shadowColor =
    themeMode === 'supernova'
      ? '0 0 22px rgba(220, 38, 38, 0.45), inset 0 0 14px rgba(251, 191, 36, 0.35)'
      : '0 0 22px rgba(56, 189, 248, 0.45), inset 0 0 14px rgba(124, 58, 237, 0.35)';

  return (
    <div className="pointer-events-none fixed inset-0 z-[55] overflow-hidden" aria-hidden="true">
      {ripples.map((r) => (
        <span
          key={r.id}
          className="animate-quantum-ripple absolute h-12 w-12 rounded-full border-solid"
          style={{
            left: r.x,
            top: r.y,
            borderColor,
            boxShadow: shadowColor,
          }}
        />
      ))}
    </div>
  );
}

/* ============================================================
   9. KOZMİK RADAR / SONAR TARAYICISI (System Scanline)
   Triggered when clicking the "Sistem Aktif" badge
   ============================================================ */
export function ScanlineOverlay({
  scanKey,
  themeMode,
}: {
  scanKey: number;
  themeMode: CosmicThemeMode;
}) {
  if (scanKey === 0) return null;

  const isNova = themeMode === 'supernova';
  const beamColor = isNova ? 'rgba(251, 146, 60, 0.85)' : 'rgba(56, 189, 248, 0.85)';
  const trailGrad = isNova
    ? 'linear-gradient(to top, rgba(234, 88, 12, 0.22), rgba(220, 38, 38, 0.05) 55%, transparent)'
    : 'linear-gradient(to top, rgba(56, 189, 248, 0.2), rgba(124, 58, 237, 0.05) 55%, transparent)';

  return (
    <div
      key={scanKey}
      className="pointer-events-none fixed inset-x-0 top-0 z-[58] overflow-hidden"
      aria-hidden="true"
    >
      <div className="animate-radar-scan relative h-24 w-full">
        <div className="absolute inset-0" style={{ background: trailGrad }} />
        <div
          className="absolute inset-x-0 bottom-0 h-[1.5px]"
          style={{
            backgroundColor: beamColor,
            boxShadow: `0 0 18px ${beamColor}, 0 0 36px ${beamColor}`,
          }}
        />
      </div>
    </div>
  );
}

/* ============================================================
   5. HOLOGRAM ŞİFRE ÇÖZÜLME YAZISI (Cyber Scramble)
   Scrambles through cosmic/matrix symbols once on reveal/lang change
   ============================================================ */
const SCRAMBLE_GLYPHS = '01▲◆◇✦✧◈╳/\\|+*#@$%';

interface ScrambleTextProps {
  text: string;
  className?: string;
  speed?: number; // ms per frame
}

export function ScrambleText({ text, className = '', speed = 28 }: ScrambleTextProps) {
  const [display, setDisplay] = useState(text);
  const elRef = useRef<HTMLSpanElement | null>(null);
  const hasPlayedRef = useRef(false);

  // Reset cleanly whenever target text changes (e.g. TR <-> EN toggle or Admin edit)
  useEffect(() => {
    hasPlayedRef.current = false;
    setDisplay(text);
  }, [text]);

  useEffect(() => {
    const el = elRef.current;
    if (!el) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setDisplay(text);
      return;
    }

    let timer = 0;

    const runScramble = () => {
      if (hasPlayedRef.current) return;
      hasPlayedRef.current = true;
      let iteration = 0;
      const step = Math.max(0.55, text.length / 26);

      timer = window.setInterval(() => {
        iteration += step;
        const resolved = Math.floor(iteration);
        if (resolved >= text.length) {
          setDisplay(text);
          window.clearInterval(timer);
          return;
        }
        const next = text
          .split('')
          .map((char, idx) => {
            if (char === ' ' || char === '\n' || char === '.' || char === ',' || char === '-') {
              return char;
            }
            if (idx < resolved) return char;
            return SCRAMBLE_GLYPHS[Math.floor(Math.random() * SCRAMBLE_GLYPHS.length)];
          })
          .join('');
        setDisplay(next);
      }, speed);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          runScramble();
          observer.disconnect();
        }
      },
      { threshold: 0.25 }
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      if (timer) window.clearInterval(timer);
    };
  }, [text, speed]);

  return (
    <span ref={elRef} className={className}>
      {display}
    </span>
  );
}

/* ============================================================
   4. MANYETİK BUTONLAR (Magnetic Button Wrapper)
   Subtle GPU translate3d attraction toward cursor (disabled on touch)
   ============================================================ */
interface MagneticWrapProps {
  children: ReactNode;
  strength?: number;
  className?: string;
}

export function MagneticWrap({
  children,
  strength = 0.26,
  className = '',
}: MagneticWrapProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);

  return (
    <div
      ref={wrapRef}
      className={`inline-flex transition-transform duration-200 ease-out will-change-transform ${className}`}
      onPointerMove={(e) => {
        if (e.pointerType !== 'mouse') return;
        const el = wrapRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
        const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
        el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      }}
      onPointerLeave={() => {
        if (wrapRef.current) {
          wrapRef.current.style.transform = 'translate3d(0, 0, 0)';
        }
      }}
    >
      {children}
    </div>
  );
}
