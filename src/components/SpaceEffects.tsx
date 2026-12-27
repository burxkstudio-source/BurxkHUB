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

  const rippleStyles: Record<CosmicThemeMode, { border: string; shadow: string }> = {
    'deep-space': {
      border: 'rgba(139, 92, 246, 0.78)',
      shadow: '0 0 22px rgba(56, 189, 248, 0.45), inset 0 0 14px rgba(124, 58, 237, 0.35)',
    },
    supernova: {
      border: 'rgba(251, 146, 60, 0.78)',
      shadow: '0 0 22px rgba(220, 38, 38, 0.45), inset 0 0 14px rgba(251, 191, 36, 0.35)',
    },
    aurora: {
      border: 'rgba(52, 211, 153, 0.78)',
      shadow: '0 0 22px rgba(6, 182, 212, 0.45), inset 0 0 14px rgba(16, 185, 129, 0.35)',
    },
    quartz: {
      border: 'rgba(226, 232, 240, 0.75)',
      shadow: '0 0 22px rgba(125, 211, 252, 0.45), inset 0 0 14px rgba(226, 232, 240, 0.3)',
    },
  };
  const activeStyle = rippleStyles[themeMode] ?? rippleStyles['deep-space'];

  return (
    <div className="pointer-events-none fixed inset-0 z-[55] overflow-hidden" aria-hidden="true">
      {ripples.map((r) => (
        <span
          key={r.id}
          className="animate-quantum-ripple absolute h-12 w-12 rounded-full border-solid"
          style={{
            left: r.x,
            top: r.y,
            borderColor: activeStyle.border,
            boxShadow: activeStyle.shadow,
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

  const scanColors: Record<CosmicThemeMode, { beam: string; trail: string }> = {
    'deep-space': {
      beam: 'rgba(56, 189, 248, 0.85)',
      trail: 'linear-gradient(to top, rgba(56, 189, 248, 0.2), rgba(124, 58, 237, 0.05) 55%, transparent)',
    },
    supernova: {
      beam: 'rgba(251, 146, 60, 0.85)',
      trail: 'linear-gradient(to top, rgba(234, 88, 12, 0.22), rgba(220, 38, 38, 0.05) 55%, transparent)',
    },
    aurora: {
      beam: 'rgba(52, 211, 153, 0.85)',
      trail: 'linear-gradient(to top, rgba(16, 185, 129, 0.22), rgba(6, 182, 212, 0.05) 55%, transparent)',
    },
    quartz: {
      beam: 'rgba(224, 242, 254, 0.85)',
      trail: 'linear-gradient(to top, rgba(125, 211, 252, 0.2), rgba(226, 232, 240, 0.05) 55%, transparent)',
    },
  };
  const active = scanColors[themeMode] ?? scanColors['deep-space'];

  return (
    <div
      key={scanKey}
      className="pointer-events-none fixed inset-x-0 top-0 z-[58] overflow-hidden"
      aria-hidden="true"
    >
      <div className="animate-radar-scan relative h-24 w-full">
        <div className="absolute inset-0" style={{ background: active.trail }} />
        <div
          className="absolute inset-x-0 bottom-0 h-[1.5px]"
          style={{
            backgroundColor: active.beam,
            boxShadow: `0 0 18px ${active.beam}, 0 0 36px ${active.beam}`,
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

/* ============================================================
   NEW VISUAL 1: WARP BOOT SEQUENCE OVERLAY
   Brief skippable arrival pulse (~1.2s)
   ============================================================ */
export function WarpBootOverlay({
  visible,
  label,
  skipLabel,
  onDone,
}: {
  visible: boolean;
  label: string;
  skipLabel: string;
  onDone: () => void;
}) {
  useEffect(() => {
    if (!visible) return;
    const t = window.setTimeout(onDone, 1250);
    return () => window.clearTimeout(t);
  }, [visible, onDone]);

  if (!visible) return null;

  return (
    <div
      onClick={onDone}
      className="animate-boot-fade fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#04050a]/92 backdrop-blur-md cursor-pointer"
      role="status"
      aria-label={label}
    >
      <div className="relative flex h-28 w-28 items-center justify-center">
        <span
          className="animate-boot-ring absolute inset-0 rounded-full border"
          style={{ borderColor: 'rgba(var(--accent-a-rgb), 0.7)' }}
        />
        <span
          className="animate-boot-ring absolute inset-3 rounded-full border"
          style={{
            borderColor: 'rgba(var(--accent-b-rgb), 0.65)',
            animationDelay: '120ms',
          }}
        />
        <span className="font-display text-2xl font-bold tracking-[0.22em] text-white">
          BURXK
        </span>
      </div>
      <p className="mt-5 font-mono text-[11px] tracking-[0.28em] text-slate-300/90">
        {label}
      </p>
      <span className="mt-3 font-mono text-[10px] text-slate-500">
        {skipLabel}
      </span>
    </div>
  );
}

/* ============================================================
   NEW VISUAL 2: AURORA CURSOR SPOTLIGHT FIELD
   Wide soft ambient glow gliding beneath glass cards
   ============================================================ */
export function AuroraCursorField({ enabled }: { enabled: boolean }) {
  const glowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let tx = window.innerWidth * 0.5;
    let ty = window.innerHeight * 0.35;
    let cx = tx;
    let cy = ty;
    let raf = 0;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      tx = e.clientX;
      ty = e.clientY;
    };

    const tick = () => {
      cx += (tx - cx) * 0.08;
      cy += (ty - cy) * 0.08;
      if (glowRef.current) {
        glowRef.current.style.transform = `translate3d(${(cx - 260).toFixed(1)}px, ${(cy - 260).toFixed(1)}px, 0)`;
      }
      raf = requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-[1] overflow-hidden"
      aria-hidden="true"
    >
      <div
        ref={glowRef}
        className="h-[520px] w-[520px] rounded-full blur-[95px] opacity-30 will-change-transform transition-colors duration-700"
        style={{
          background:
            'radial-gradient(circle, rgba(var(--accent-a-rgb), 0.55) 0%, rgba(var(--accent-b-rgb), 0.25) 45%, transparent 72%)',
        }}
      />
    </div>
  );
}

/* ============================================================
   NEW VISUAL 3: MICRO STARDUST CURSOR TRAIL
   Subtle short-lived sparks following pointer movement (desktop)
   ============================================================ */
export function StardustTrailCanvas({
  enabled,
  themeMode,
}: {
  enabled: boolean;
  themeMode: CosmicThemeMode;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef(themeMode);

  useEffect(() => {
    themeRef.current = themeMode;
  }, [themeMode]);

  useEffect(() => {
    if (!enabled) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const paletteMap: Record<CosmicThemeMode, string[]> = {
      'deep-space': ['196, 181, 253', '125, 211, 252', '255, 255, 255'],
      supernova: ['254, 240, 138', '251, 146, 60', '248, 113, 113'],
      aurora: ['110, 231, 183', '103, 232, 249', '236, 253, 245'],
      quartz: ['248, 250, 252', '186, 230, 253', '203, 213, 225'],
    };

    interface Spark {
      x: number;
      y: number;
      vx: number;
      vy: number;
      life: number;
      maxLife: number;
      r: number;
      color: string;
    }

    const sparks: Spark[] = [];
    let lastX = -999;
    let lastY = -999;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const dist = Math.hypot(e.clientX - lastX, e.clientY - lastY);
      if (dist < 10) return;
      lastX = e.clientX;
      lastY = e.clientY;
      const colors = paletteMap[themeRef.current] ?? paletteMap['deep-space'];
      if (sparks.length < 48) {
        sparks.push({
          x: e.clientX + (Math.random() - 0.5) * 6,
          y: e.clientY + (Math.random() - 0.5) * 6,
          vx: (Math.random() - 0.5) * 24,
          vy: (Math.random() - 0.5) * 24 - 10,
          life: 0,
          maxLife: 0.42 + Math.random() * 0.25,
          r: 1.1 + Math.random() * 1.6,
          color: colors[Math.floor(Math.random() * colors.length)],
        });
      }
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const alpha = (1 - s.life / s.maxLife) * 0.72;
        ctx.fillStyle = `rgba(${s.color}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * (1 - s.life / (s.maxLife * 1.5)), 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-[54] h-full w-full"
      aria-hidden="true"
    />
  );
}

/* ============================================================
   NEW VISUAL 4: SECTION HORIZON GLOW DIVIDER
   Sleek luminous hairline with travelling energy pulse
   ============================================================ */
export function HorizonDivider() {
  return (
    <div
      className="relative mx-auto max-w-6xl px-5 sm:px-6 lg:px-8"
      aria-hidden="true"
    >
      <div className="relative h-px w-full overflow-hidden bg-gradient-to-r from-transparent via-white/12 to-transparent">
        <div
          className="animate-horizon-sweep absolute inset-y-0 left-0 w-1/4"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(var(--accent-a-rgb), 0.7) 40%, rgba(var(--accent-c-rgb), 0.95) 60%, transparent 100%)',
            boxShadow: '0 0 12px rgba(var(--accent-c-rgb), 0.6)',
          }}
        />
      </div>
    </div>
  );
}
