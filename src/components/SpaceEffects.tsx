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

export function QuantumRippleLayer({
  themeMode,
  supernovaShock = false,
}: {
  themeMode: CosmicThemeMode;
  supernovaShock?: boolean;
}) {
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const idRef = useRef(0);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const handlePointerDown = (e: PointerEvent) => {
      const nextId = ++idRef.current;
      const x = e.clientX;
      const y = e.clientY;
      setRipples((prev) => [...prev.slice(-4), { id: nextId, x, y }]);
      window.setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== nextId));
      }, 780);
    };

    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    return () => window.removeEventListener('pointerdown', handlePointerDown);
  }, []);

  const borderColor = supernovaShock
    ? 'rgba(251, 146, 60, 0.92)'
    : 'rgba(var(--accent-a-rgb), 0.8)';
  const shadowStyle = supernovaShock
    ? '0 0 26px rgba(239, 68, 68, 0.55), inset 0 0 16px rgba(251, 191, 36, 0.4)'
    : '0 0 22px rgba(var(--accent-c-rgb), 0.46), inset 0 0 14px rgba(var(--accent-a-rgb), 0.34)';

  return (
    <div className="pointer-events-none fixed inset-0 z-[55] overflow-hidden" aria-hidden="true">
      {ripples.map((r) => (
        <span key={r.id}>
          <span
            className="animate-quantum-ripple absolute h-12 w-12 rounded-full border-solid"
            style={{
              left: r.x,
              top: r.y,
              borderColor,
              boxShadow: shadowStyle,
            }}
          />
          {supernovaShock && (
            <span
              className="animate-quantum-ripple absolute h-20 w-20 rounded-full border-solid"
              style={{
                left: r.x,
                top: r.y,
                borderColor: 'rgba(254, 240, 138, 0.85)',
                boxShadow: '0 0 36px rgba(245, 158, 11, 0.7)',
                animationDuration: '880ms',
              }}
            />
          )}
        </span>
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

  void themeMode;
  return (
    <div
      key={scanKey}
      className="pointer-events-none fixed inset-x-0 top-0 z-[58] overflow-hidden"
      aria-hidden="true"
    >
      <div className="animate-radar-scan relative h-24 w-full">
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(to top, rgba(var(--accent-c-rgb), 0.22), rgba(var(--accent-a-rgb), 0.06) 55%, transparent)',
          }}
        />
        <div
          className="absolute inset-x-0 bottom-0 h-[1.5px]"
          style={{
            backgroundColor: 'var(--accent-c)',
            boxShadow: '0 0 18px var(--accent-c), 0 0 36px var(--accent-a)',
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
  trailMode = 'stardust',
}: {
  enabled: boolean;
  themeMode: CosmicThemeMode;
  trailMode?:
    | 'none'
    | 'stardust'
    | 'neon-ribbon'
    | 'cyber-pixel'
    | 'comet'
    | 'supernova-shock'
    | 'lightning-arc'
    | 'sakura-petals'
    | 'prism-shards'
    | 'energy-pulse'
    | 'frost-crystals'
    | 'gold-calligraphy'
    | 'ember-fire'
    | 'burxk-sovereign';
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef(themeMode);
  const modeRef = useRef(trailMode);

  useEffect(() => {
    themeRef.current = themeMode;
  }, [themeMode]);

  useEffect(() => {
    modeRef.current = trailMode;
  }, [trailMode]);

  useEffect(() => {
    if (!enabled || trailMode === 'none') return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cachedColors: string[] = ['124, 58, 237', '56, 189, 248', '37, 99, 235'];
    let lastColorRead = 0;
    const getAccentColors = (now: number): string[] => {
      if (now - lastColorRead < 250) return cachedColors;
      lastColorRead = now;
      if (themeRef.current === 'allah-nur') {
        cachedColors = ['184, 134, 11', '212, 175, 55', '139, 105, 20'];
        return cachedColors;
      }
      if (themeRef.current === 'ink-paper') {
        cachedColors = ['24, 24, 27', '180, 83, 9', '82, 82, 91'];
        return cachedColors;
      }
      const cs = getComputedStyle(document.documentElement);
      const a = cs.getPropertyValue('--accent-a-rgb').trim() || '124, 58, 237';
      const b = cs.getPropertyValue('--accent-b-rgb').trim() || '37, 99, 235';
      const c = cs.getPropertyValue('--accent-c-rgb').trim() || '56, 189, 248';
      cachedColors = [a, c, b];
      return cachedColors;
    };

    interface Spark {
      x: number;
      y: number;
      vx: number;
      vy: number;
      life: number;
      maxLife: number;
      r: number;
      rot: number;
      color: string;
      kind: 'dot' | 'square' | 'petal' | 'shard' | 'ring' | 'flake' | 'diamond' | 'ember';
    }
    interface RibbonPt {
      x: number;
      y: number;
      life: number;
    }

    const sparks: Spark[] = [];
    const ribbon: RibbonPt[] = [];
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

    const handleCoords = (clientX: number, clientY: number) => {
      const mode = modeRef.current;
      const now = performance.now();
      const colors = getAccentColors(now);

      if (
        mode === 'neon-ribbon' ||
        mode === 'comet' ||
        mode === 'lightning-arc' ||
        mode === 'gold-calligraphy' ||
        mode === 'burxk-sovereign'
      ) {
        ribbon.push({
          x: clientX,
          y: clientY,
          life: mode === 'lightning-arc' ? 0.24 : mode === 'gold-calligraphy' ? 0.56 : 0.45,
        });
        if (ribbon.length > 28) ribbon.shift();
      }

      const dist = Math.hypot(clientX - lastX, clientY - lastY);
      const minDist =
        mode === 'comet' || mode === 'ember-fire' || mode === 'burxk-sovereign'
          ? 5
          : mode === 'energy-pulse'
            ? 24
            : 8;
      if (dist < minDist) return;
      lastX = clientX;
      lastY = clientY;

      if (mode === 'energy-pulse') {
        if (sparks.length < 30) {
          sparks.push({
            x: clientX,
            y: clientY,
            vx: 0,
            vy: 0,
            life: 0,
            maxLife: 0.62,
            r: 8,
            rot: 0,
            color: colors[1],
            kind: 'ring',
          });
        }
        return;
      }

      if (mode === 'frost-crystals') {
        if (sparks.length < 72) {
          sparks.push({
            x: clientX + (Math.random() - 0.5) * 12,
            y: clientY + (Math.random() - 0.5) * 12,
            vx: (Math.random() - 0.5) * 26,
            vy: 18 + Math.random() * 24,
            life: 0,
            maxLife: 0.85,
            r: 4.5 + Math.random() * 2,
            rot: Math.random() * Math.PI,
            color: Math.random() > 0.35 ? '125, 211, 252' : '224, 242, 254',
            kind: 'flake',
          });
        }
        return;
      }

      if (mode === 'ember-fire') {
        for (let k = 0; k < 2; k++) {
          if (sparks.length >= 88) break;
          sparks.push({
            x: clientX + (Math.random() - 0.5) * 10,
            y: clientY + (Math.random() - 0.5) * 6,
            vx: (Math.random() - 0.5) * 34,
            vy: -42 - Math.random() * 52,
            life: 0,
            maxLife: 0.62 + Math.random() * 0.25,
            r: 2.6 + Math.random() * 2.2,
            rot: 0,
            color: Math.random() > 0.45 ? '249, 115, 22' : Math.random() > 0.5 ? '253, 224, 71' : '239, 68, 68',
            kind: 'ember',
          });
        }
        return;
      }

      if (mode === 'burxk-sovereign') {
        for (let k = 0; k < 2; k++) {
          if (sparks.length >= 84) break;
          sparks.push({
            x: clientX + (Math.random() - 0.5) * 10,
            y: clientY + (Math.random() - 0.5) * 10,
            vx: (Math.random() - 0.5) * 38,
            vy: (Math.random() - 0.5) * 38 - 10,
            life: 0,
            maxLife: 0.72,
            r: 4.2 + Math.random() * 1.8,
            rot: Math.random() * Math.PI,
            color: k % 2 === 0 ? '251, 191, 36' : '232, 121, 249',
            kind: 'diamond',
          });
        }
        return;
      }

      if (mode === 'gold-calligraphy') {
        if (sparks.length < 68) {
          sparks.push({
            x: clientX + (Math.random() - 0.5) * 8,
            y: clientY + (Math.random() - 0.5) * 8,
            vx: (Math.random() - 0.5) * 20,
            vy: -14 + (Math.random() - 0.5) * 16,
            life: 0,
            maxLife: 0.78,
            r: 3.2 + Math.random() * 1.5,
            rot: Math.random() * Math.PI,
            color: Math.random() > 0.4 ? '212, 175, 55' : '184, 134, 11',
            kind: 'diamond',
          });
        }
        return;
      }

      if (
        mode === 'stardust' ||
        mode === 'cyber-pixel' ||
        mode === 'comet' ||
        mode === 'supernova-shock' ||
        mode === 'sakura-petals' ||
        mode === 'prism-shards'
      ) {
        const count = mode === 'comet' || mode === 'stardust' ? 2 : 1;
        for (let k = 0; k < count; k++) {
          if (sparks.length >= 76) break;
          const color =
            mode === 'sakura-petals'
              ? Math.random() > 0.4
                ? '244, 114, 182'
                : '251, 207, 232'
              : colors[Math.floor(Math.random() * colors.length)];
          sparks.push({
            x: clientX + (Math.random() - 0.5) * 9,
            y: clientY + (Math.random() - 0.5) * 9,
            vx: (Math.random() - 0.5) * (mode === 'sakura-petals' ? 42 : 30),
            vy: mode === 'sakura-petals' ? 26 + Math.random() * 24 : (Math.random() - 0.5) * 26 - 12,
            life: 0,
            maxLife: mode === 'sakura-petals' ? 0.95 : mode === 'prism-shards' ? 0.72 : 0.58,
            r:
              mode === 'cyber-pixel'
                ? 4.0
                : mode === 'prism-shards'
                  ? 5.2
                  : mode === 'sakura-petals'
                    ? 4.8
                    : 2.2 + Math.random() * 1.8,
            rot: Math.random() * Math.PI * 2,
            color,
            kind:
              mode === 'cyber-pixel'
                ? 'square'
                : mode === 'sakura-petals'
                  ? 'petal'
                  : mode === 'prism-shards'
                    ? 'shard'
                    : 'dot',
          });
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      handleCoords(e.clientX, e.clientY);
    };
    const onMouseMove = (e: MouseEvent) => {
      handleCoords(e.clientX, e.clientY);
    };

    const onDown = (e: PointerEvent) => {
      const m = modeRef.current;
      if (m !== 'supernova-shock' && m !== 'burxk-sovereign' && m !== 'ember-fire') return;
      const colors =
        m === 'burxk-sovereign'
          ? ['251, 191, 36', '232, 121, 249', '253, 230, 138']
          : ['251, 191, 36', '249, 115, 22', '239, 68, 68'];
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2 + Math.random() * 0.25;
        const spd = 85 + Math.random() * 105;
        if (sparks.length < 110) {
          sparks.push({
            x: e.clientX,
            y: e.clientY,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            life: 0,
            maxLife: 0.55 + Math.random() * 0.22,
            r: m === 'burxk-sovereign' ? 4.4 : 2.6 + Math.random() * 1.6,
            rot: ang,
            color: colors[i % colors.length],
            kind: m === 'burxk-sovereign' ? 'diamond' : 'dot',
          });
        }
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      const colors = getAccentColors(now);
      const mode = modeRef.current;

      for (let i = ribbon.length - 1; i >= 0; i--) {
        ribbon[i].life -= dt;
        if (ribbon[i].life <= 0) ribbon.splice(i, 1);
      }

      if (ribbon.length >= 2) {
        if (mode === 'lightning-arc') {
          ctx.strokeStyle = 'rgba(147, 197, 253, 0.9)';
          ctx.shadowBlur = 12;
          ctx.shadowColor = 'rgba(96, 165, 250, 0.9)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ribbon.forEach((pt, idx) => {
            const jx = pt.x + (idx === ribbon.length - 1 ? 0 : (Math.random() - 0.5) * 14);
            const jy = pt.y + (idx === ribbon.length - 1 ? 0 : (Math.random() - 0.5) * 14);
            if (idx === 0) ctx.moveTo(jx, jy);
            else ctx.lineTo(jx, jy);
          });
          ctx.stroke();
          ctx.shadowBlur = 0;
        } else {
          for (let i = 1; i < ribbon.length; i++) {
            const p0 = ribbon[i - 1];
            const p1 = ribbon[i];
            const ratio = i / ribbon.length;
            const alpha = Math.max(0, p1.life / 0.45) * ratio * 0.8;
            const strokeCol =
              mode === 'gold-calligraphy'
                ? '212, 175, 55'
                : mode === 'burxk-sovereign'
                  ? i % 2 === 0
                    ? '251, 191, 36'
                    : '232, 121, 249'
                  : mode === 'comet' && ratio > 0.7
                    ? '255,255,255'
                    : colors[1];
            ctx.strokeStyle = `rgba(${strokeCol}, ${alpha.toFixed(3)})`;
            ctx.lineWidth = (mode === 'comet' ? 5.8 : mode === 'gold-calligraphy' ? 3.8 : 3.4) * ratio;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
          }
        }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rot += dt * 4.2;
        const progress = s.life / s.maxLife;
        const alpha = (1 - progress) * 0.9;

        if (s.kind === 'ring') {
          ctx.strokeStyle = `rgba(${s.color}, ${(alpha * 0.8).toFixed(3)})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r + progress * 34, 0, Math.PI * 2);
          ctx.stroke();
        } else if (s.kind === 'square') {
          ctx.fillStyle = `rgba(${s.color}, ${alpha.toFixed(3)})`;
          const size = s.r * (1 - progress * 0.65);
          ctx.fillRect(s.x - size / 2, s.y - size / 2, size, size);
        } else if (s.kind === 'petal') {
          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.rotate(s.rot);
          ctx.fillStyle = `rgba(${s.color}, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, s.r * 1.4, s.r * 0.72, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (s.kind === 'shard') {
          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.rotate(s.rot);
          ctx.strokeStyle = `rgba(${s.color}, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(0, -s.r);
          ctx.lineTo(s.r * 0.8, s.r * 0.65);
          ctx.lineTo(-s.r * 0.8, s.r * 0.65);
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
        } else if (s.kind === 'flake') {
          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.rotate(s.rot * 0.4);
          ctx.strokeStyle = `rgba(${s.color}, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 1.25;
          for (let a = 0; a < 3; a++) {
            ctx.beginPath();
            ctx.moveTo(-s.r, 0);
            ctx.lineTo(s.r, 0);
            ctx.stroke();
            ctx.rotate(Math.PI / 3);
          }
          ctx.restore();
        } else if (s.kind === 'diamond') {
          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.rotate(s.rot * 0.5);
          const sz = s.r * (1 - progress * 0.5);
          ctx.fillStyle = `rgba(${s.color}, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(0, -sz);
          ctx.lineTo(sz * 0.72, 0);
          ctx.lineTo(0, sz);
          ctx.lineTo(-sz * 0.72, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else if (s.kind === 'ember') {
          ctx.fillStyle = `rgba(${s.color}, ${alpha.toFixed(3)})`;
          ctx.shadowBlur = 8;
          ctx.shadowColor = `rgba(${s.color}, 0.75)`;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r * (1 - progress * 0.6), 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        } else {
          ctx.fillStyle = `rgba(${s.color}, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r * (1 - progress * 0.55), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [enabled, trailMode]);

  if (!enabled || trailMode === 'none') return null;

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-[115] h-full w-full"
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
      <div className="relative h-px w-full overflow-hidden bg-gradient-to-r from-transparent via-[var(--card-border)] to-transparent">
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
