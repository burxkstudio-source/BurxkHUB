import { useEffect, useRef } from 'react';
import type { CosmicSettings } from '../data/content';

interface Star {
  x: number;
  y: number;
  radius: number;
  baseAlpha: number;
  twinkleSpeed: number;
  twinkleOffset: number;
  driftX: number;
  driftY: number;
  tintIndex: number;
  depth: number;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  life: number;
  maxLife: number;
  colorIdx: number;
}

interface BokehDust {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  colorIdx: number;
}

const THEME_PALETTES = {
  'deep-space': {
    bg: '#05060a',
    vignette: 'rgba(5, 6, 10,',
    stars: ['255, 255, 255', '226, 232, 240', '196, 181, 253', '165, 243, 252', '191, 219, 254'],
    bokeh: ['124, 58, 237', '37, 99, 235', '56, 189, 248'],
    halo: 'rgba(139, 92, 246, 0.14)',
    line: '167, 139, 250',
    cross: '56, 189, 248',
    tails: ['167, 139, 250', '56, 189, 248', '96, 165, 250'],
    nebulaA: 'radial-gradient(circle, rgba(124, 58, 237, 0.36) 0%, rgba(124, 58, 237, 0.09) 46%, transparent 72%)',
    nebulaB: 'radial-gradient(circle, rgba(37, 99, 235, 0.32) 0%, rgba(56, 189, 248, 0.09) 46%, transparent 74%)',
    nebulaC: 'radial-gradient(circle, rgba(109, 40, 217, 0.28) 0%, rgba(37, 99, 235, 0.14) 46%, transparent 75%)',
    grid: 'linear-gradient(rgba(124, 58, 237, 0.28) 1px, transparent 1px), linear-gradient(90deg, rgba(37, 99, 235, 0.28) 1px, transparent 1px)',
  },
  supernova: {
    bg: '#0a0505',
    vignette: 'rgba(10, 5, 5,',
    stars: ['255, 247, 237', '254, 215, 170', '252, 165, 165', '253, 186, 116', '254, 240, 138'],
    bokeh: ['220, 38, 38', '234, 88, 12', '245, 158, 11'],
    halo: 'rgba(251, 146, 60, 0.14)',
    line: '251, 146, 60',
    cross: '251, 191, 36',
    tails: ['248, 113, 113', '251, 146, 60', '253, 224, 71'],
    nebulaA: 'radial-gradient(circle, rgba(220, 38, 38, 0.36) 0%, rgba(234, 88, 12, 0.1) 46%, transparent 72%)',
    nebulaB: 'radial-gradient(circle, rgba(234, 88, 12, 0.32) 0%, rgba(245, 158, 11, 0.12) 46%, transparent 74%)',
    nebulaC: 'radial-gradient(circle, rgba(185, 28, 28, 0.28) 0%, rgba(251, 191, 36, 0.14) 46%, transparent 75%)',
    grid: 'linear-gradient(rgba(234, 88, 12, 0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(251, 191, 36, 0.26) 1px, transparent 1px)',
  },
  aurora: {
    bg: '#03090a',
    vignette: 'rgba(3, 9, 10,',
    stars: ['236, 253, 245', '167, 243, 208', '165, 243, 252', '110, 231, 183', '207, 250, 254'],
    bokeh: ['16, 185, 129', '6, 182, 212', '52, 211, 153'],
    halo: 'rgba(52, 211, 153, 0.14)',
    line: '52, 211, 153',
    cross: '34, 211, 238',
    tails: ['52, 211, 153', '34, 211, 238', '167, 243, 208'],
    nebulaA: 'radial-gradient(circle, rgba(16, 185, 129, 0.32) 0%, rgba(6, 182, 212, 0.09) 46%, transparent 72%)',
    nebulaB: 'radial-gradient(circle, rgba(6, 182, 212, 0.3) 0%, rgba(52, 211, 153, 0.09) 46%, transparent 74%)',
    nebulaC: 'radial-gradient(circle, rgba(5, 150, 105, 0.26) 0%, rgba(8, 145, 178, 0.12) 46%, transparent 75%)',
    grid: 'linear-gradient(rgba(16, 185, 129, 0.28) 1px, transparent 1px), linear-gradient(90deg, rgba(6, 182, 212, 0.25) 1px, transparent 1px)',
  },
  quartz: {
    bg: '#060910',
    vignette: 'rgba(6, 9, 16,',
    stars: ['248, 250, 252', '226, 232, 240', '186, 230, 253', '203, 213, 225', '224, 242, 254'],
    bokeh: ['148, 163, 184', '56, 189, 248', '203, 213, 225'],
    halo: 'rgba(186, 230, 253, 0.14)',
    line: '203, 213, 225',
    cross: '125, 211, 252',
    tails: ['226, 232, 240', '125, 211, 252', '148, 163, 184'],
    nebulaA: 'radial-gradient(circle, rgba(148, 163, 184, 0.26) 0%, rgba(56, 189, 248, 0.08) 46%, transparent 72%)',
    nebulaB: 'radial-gradient(circle, rgba(56, 189, 248, 0.24) 0%, rgba(226, 232, 240, 0.08) 46%, transparent 74%)',
    nebulaC: 'radial-gradient(circle, rgba(100, 116, 139, 0.24) 0%, rgba(125, 211, 252, 0.1) 46%, transparent 75%)',
    grid: 'linear-gradient(rgba(148, 163, 184, 0.26) 1px, transparent 1px), linear-gradient(90deg, rgba(125, 211, 252, 0.22) 1px, transparent 1px)',
  },
} as const;

function createStars(count: number, width: number, height: number): Star[] {
  return Array.from({ length: count }, () => {
    const depth = 0.2 + Math.random() * 0.8;
    return {
      x: Math.random() * width,
      y: Math.random() * height,
      radius: (0.45 + Math.random() * 1.25) * (0.58 + depth * 0.5),
      baseAlpha: 0.25 + Math.random() * 0.65,
      twinkleSpeed: 0.5 + Math.random() * 1.4,
      twinkleOffset: Math.random() * Math.PI * 2,
      driftX: (-0.08 - Math.random() * 0.16) * depth,
      driftY: (0.03 + Math.random() * 0.09) * depth,
      tintIndex: Math.floor(Math.random() * 5),
      depth,
    };
  });
}

function createBokeh(count: number, width: number, height: number): BokehDust[] {
  return Array.from({ length: count }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    r: 18 + Math.random() * 44,
    vx: (Math.random() - 0.5) * 0.16,
    vy: (Math.random() - 0.5) * 0.12 - 0.04,
    alpha: 0.026 + Math.random() * 0.036,
    colorIdx: Math.floor(Math.random() * 3),
  }));
}

function spawnMeteor(width: number, height: number): ShootingStar {
  const fromTop = Math.random() > 0.35;
  const x = fromTop ? width * (0.1 + Math.random() * 0.95) : width + 40;
  const y = fromTop ? -30 : Math.random() * height * 0.45;
  const speed = 520 + Math.random() * 320;
  const angle = Math.PI * (0.68 + Math.random() * 0.16);
  return {
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    length: 130 + Math.random() * 130,
    life: 0,
    maxLife: 0.9 + Math.random() * 0.5,
    colorIdx: Math.floor(Math.random() * 3),
  };
}

interface SpaceBackgroundProps {
  settings: CosmicSettings;
  warpSignal: number;
}

export function SpaceBackground({ settings, warpSignal }: SpaceBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const nebulaARef = useRef<HTMLDivElement | null>(null);
  const nebulaBRef = useRef<HTMLDivElement | null>(null);
  const nebulaCRef = useRef<HTMLDivElement | null>(null);

  const pointerRef = useRef({
    x: 0,
    y: 0,
    tx: 0,
    ty: 0,
    rawX: -9999,
    rawY: -9999,
    active: false,
  });
  const settingsRef = useRef(settings);
  const warpBoostRef = useRef(0);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  // External warp trigger (e.g. clicking "Projeleri Keşfet")
  useEffect(() => {
    if (warpSignal > 0) {
      warpBoostRef.current = 1;
    }
  }, [warpSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefersReduced = mediaQuery.matches;
    const onMediaChange = (e: MediaQueryListEvent) => {
      prefersReduced = e.matches;
    };
    mediaQuery.addEventListener('change', onMediaChange);

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const maxStars = 240;
    let stars = createStars(maxStars, width, height);
    let bokeh = createBokeh(16, width, height);
    let meteors: ShootingStar[] = [];
    // Meteor spawns roughly every 8-10 seconds (first arrives quickly around 3s so visitors enjoy it)
    let meteorCooldown = 3.2;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      stars = createStars(maxStars, width, height);
      bokeh = createBokeh(16, width, height);
    };

    resize();
    window.addEventListener('resize', resize);

    const handlePointerMove = (e: PointerEvent) => {
      pointerRef.current.tx = (e.clientX / width - 0.5) * 44;
      pointerRef.current.ty = (e.clientY / height - 0.5) * 44;
      pointerRef.current.rawX = e.clientX;
      pointerRef.current.rawY = e.clientY;
      pointerRef.current.active = e.pointerType === 'mouse';
    };
    const handlePointerLeave = () => {
      pointerRef.current.active = false;
    };
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave);

    // Detect fast scroll to engage Warp Speed automatically
    let lastScrollY = window.scrollY;
    let lastScrollTime = performance.now();
    const handleScroll = () => {
      const now = performance.now();
      const dt = Math.max(16, now - lastScrollTime);
      const speed = Math.abs(window.scrollY - lastScrollY) / dt; // px per ms
      lastScrollY = window.scrollY;
      lastScrollTime = now;
      if (speed > 1.35) {
        warpBoostRef.current = Math.min(1, Math.max(warpBoostRef.current, Math.min(1, speed / 2.6)));
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const render = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const current = settingsRef.current;
      const palette = THEME_PALETTES[current.themeMode] ?? THEME_PALETTES['deep-space'];
      const isAnimating = current.motionEnabled && !prefersReduced;
      const glowFactor = current.glowIntensity / 75;
      if (isAnimating) {
        elapsed += dt;
      }

      // Decay warp impulse cleanly (~0.55s)
      if (warpBoostRef.current > 0.005) {
        warpBoostRef.current = Math.max(0, warpBoostRef.current - dt * 1.85);
      } else {
        warpBoostRef.current = 0;
      }
      const warp = isAnimating ? warpBoostRef.current : 0;

      // Multi-layer smooth parallax easing (zero React re-renders)
      pointerRef.current.x += (pointerRef.current.tx - pointerRef.current.x) * 0.055;
      pointerRef.current.y += (pointerRef.current.ty - pointerRef.current.y) * 0.055;
      const pxGlobal = pointerRef.current.x;
      const pyGlobal = pointerRef.current.y;

      if (nebulaARef.current) {
        nebulaARef.current.style.transform = `translate3d(${(pxGlobal * 0.85).toFixed(1)}px, ${(pyGlobal * 0.85).toFixed(1)}px, 0)`;
      }
      if (nebulaBRef.current) {
        nebulaBRef.current.style.transform = `translate3d(${(-pxGlobal * 1.15).toFixed(1)}px, ${(-pyGlobal * 1.05).toFixed(1)}px, 0)`;
      }
      if (nebulaCRef.current) {
        nebulaCRef.current.style.transform = `translate3d(${(pxGlobal * 1.45).toFixed(1)}px, ${(pyGlobal * 1.25).toFixed(1)}px, 0)`;
      }

      ctx.clearRect(0, 0, width, height);

      const starPalette = palette.stars;
      const bokehColors = palette.bokeh;

      // 1. Drifting bokeh dust
      const nebulaBoost = current.nebulaIntensity / 100;
      if (nebulaBoost > 0.05) {
        for (const b of bokeh) {
          if (isAnimating) {
            b.x += b.vx * (dt * 24);
            b.y += b.vy * (dt * 24);
            if (b.x < -b.r) b.x = width + b.r;
            if (b.x > width + b.r) b.x = -b.r;
            if (b.y < -b.r) b.y = height + b.r;
          }
          const grad = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
          grad.addColorStop(
            0,
            `rgba(${bokehColors[b.colorIdx]}, ${(b.alpha * nebulaBoost * 1.45).toFixed(4)})`
          );
          grad.addColorStop(1, `rgba(${bokehColors[b.colorIdx]}, 0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 2. Stars with Multi-layer Parallax + Black Hole Cursor Gravity + Warp Streaks
      const visibleCount = Math.round((current.starDensity / 100) * maxStars);
      const mx = pointerRef.current.rawX;
      const my = pointerRef.current.rawY;
      const cursorActive = pointerRef.current.active && mx > -100 && glowFactor > 0.12;
      const cx = width / 2;
      const cy = height / 2;

      const nearestCandidates: Array<{ x: number; y: number; dist: number }> = [];

      for (let i = 0; i < visibleCount; i++) {
        const s = stars[i];
        if (isAnimating) {
          s.x += s.driftX * (dt * 28);
          s.y += s.driftY * (dt * 28);
          if (s.x < -14) s.x = width + 14;
          if (s.y > height + 14) s.y = -14;
        }

        const twinkle = isAnimating
          ? 0.62 + 0.38 * Math.sin(elapsed * s.twinkleSpeed + s.twinkleOffset)
          : 0.85;
        const alpha = s.baseAlpha * twinkle;

        // Multi-layer depth parallax
        let px = s.x + pxGlobal * s.depth * 1.15;
        let py = s.y + pyGlobal * s.depth * 1.15;

        // 1. Black Hole Cursor gravitational pull + slight orbital swirl
        if (cursorActive) {
          const dx = mx - px;
          const dy = my - py;
          const dist = Math.hypot(dx, dy);
          const pullRadius = 210;
          if (dist > 14 && dist < pullRadius) {
            const pull = Math.pow(1 - dist / pullRadius, 2) * 28 * s.depth;
            const nx = dx / dist;
            const ny = dy / dist;
            // Inward attraction + gentle orbital tangent curve
            px += (nx * pull - ny * pull * 0.42);
            py += (ny * pull + nx * pull * 0.42);
          }
          if (dist < 240) {
            nearestCandidates.push({ x: px, y: py, dist });
          }
        }

        const colorRgb = starPalette[s.tintIndex];

        // 2. Warp Speed radial streak rendering
        if (warp > 0.03) {
          const rx = px - cx;
          const ry = py - cy;
          const len = warp * (0.14 + s.depth * 0.22);
          const ex = px + rx * len;
          const ey = py + ry * len;

          const warpGrad = ctx.createLinearGradient(px, py, ex, ey);
          warpGrad.addColorStop(0, `rgba(${colorRgb}, ${(alpha * 0.2).toFixed(3)})`);
          warpGrad.addColorStop(1, `rgba(255, 255, 255, ${Math.min(1, alpha + warp * 0.4).toFixed(3)})`);

          ctx.strokeStyle = warpGrad;
          ctx.lineWidth = 0.8 + s.radius * 0.7;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(ex, ey);
          ctx.stroke();
        } else {
          ctx.fillStyle = `rgba(${colorRgb}, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(px, py, s.radius, 0, Math.PI * 2);
          ctx.fill();

          if (s.radius > 1.35 && alpha > 0.56) {
            ctx.strokeStyle = `rgba(${colorRgb}, ${(alpha * 0.24 * glowFactor).toFixed(3)})`;
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(px - s.radius * 3.2, py);
            ctx.lineTo(px + s.radius * 3.2, py);
            ctx.moveTo(px, py - s.radius * 3.2);
            ctx.lineTo(px, py + s.radius * 3.2);
            ctx.stroke();
          }
        }
      }

      // 12. Subtle Black Hole halo + exact nearest-4 Constellation lines
      if (cursorActive && warp < 0.25) {
        const bhGlow = ctx.createRadialGradient(mx, my, 2, mx, my, 52);
        bhGlow.addColorStop(0, palette.halo);
        bhGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = bhGlow;
        ctx.beginPath();
        ctx.arc(mx, my, 52, 0, Math.PI * 2);
        ctx.fill();

        const closest = nearestCandidates.sort((a, b) => a.dist - b.dist).slice(0, 4);
        const lineRgb = palette.line;
        const crossRgb = palette.cross;
        ctx.lineWidth = 0.85;

        for (let i = 0; i < closest.length; i++) {
          const a = closest[i];
          const fade = (1 - a.dist / 240) * 0.55 * glowFactor;
          ctx.strokeStyle = `rgba(${lineRgb}, ${fade.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(mx, my);
          ctx.lineTo(a.x, a.y);
          ctx.stroke();

          if (i < closest.length - 1) {
            const b = closest[i + 1];
            const dAB = Math.hypot(a.x - b.x, a.y - b.y);
            if (dAB < 175) {
              ctx.strokeStyle = `rgba(${crossRgb}, ${(fade * 0.55).toFixed(3)})`;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();
            }
          }
        }
      }

      // 8. Random shooting stars every 8-10 seconds
      if (isAnimating && current.starDensity > 10) {
        meteorCooldown -= dt;
        if (meteorCooldown <= 0 && meteors.length < 2) {
          meteors.push(spawnMeteor(width, height));
          meteorCooldown = 8 + Math.random() * 2;
        }

        const tailPalette = palette.tails;

        for (let i = meteors.length - 1; i >= 0; i--) {
          const m = meteors[i];
          m.life += dt;
          m.x += m.vx * dt;
          m.y += m.vy * dt;

          const t = m.life / m.maxLife;
          if (t >= 1) {
            meteors.splice(i, 1);
            continue;
          }

          const fade = Math.sin(t * Math.PI);
          const mag = Math.hypot(m.vx, m.vy);
          const tx = m.x - (m.vx / mag) * m.length;
          const ty = m.y - (m.vy / mag) * m.length;
          const tailRgb = tailPalette[m.colorIdx];

          const grad = ctx.createLinearGradient(m.x, m.y, tx, ty);
          grad.addColorStop(0, `rgba(255, 255, 255, ${(fade * 0.95).toFixed(3)})`);
          grad.addColorStop(0.28, `rgba(${tailRgb}, ${(fade * 0.72).toFixed(3)})`);
          grad.addColorStop(1, `rgba(${tailRgb}, 0)`);

          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.8;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(m.x, m.y);
          ctx.lineTo(tx, ty);
          ctx.stroke();

          ctx.fillStyle = `rgba(255, 255, 255, ${(fade * 0.95).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(m.x, m.y, 1.9, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener('scroll', handleScroll);
      mediaQuery.removeEventListener('change', onMediaChange);
    };
  }, []);

  const nebulaFactor = settings.nebulaIntensity / 100;
  const activePalette = THEME_PALETTES[settings.themeMode] ?? THEME_PALETTES['deep-space'];

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden transition-colors duration-700"
      style={{ backgroundColor: activePalette.bg }}
      aria-hidden="true"
    >
      {/* Parallax Nebula Cloud A */}
      <div
        ref={nebulaARef}
        className="absolute -top-[18%] -left-[12%] h-[64vw] w-[64vw] max-h-[860px] max-w-[860px] will-change-transform"
      >
        <div
          className={`h-full w-full rounded-full blur-[125px] transition-all duration-700 ${
            settings.motionEnabled ? 'animate-nebula-a' : ''
          }`}
          style={{
            background: activePalette.nebulaA,
            opacity: nebulaFactor * 0.95,
          }}
        />
      </div>

      {/* Parallax Nebula Cloud B */}
      <div
        ref={nebulaBRef}
        className="absolute top-[20%] -right-[14%] h-[60vw] w-[60vw] max-h-[820px] max-w-[820px] will-change-transform"
      >
        <div
          className={`h-full w-full rounded-full blur-[135px] transition-all duration-700 ${
            settings.motionEnabled ? 'animate-nebula-b' : ''
          }`}
          style={{
            background: activePalette.nebulaB,
            opacity: nebulaFactor * 0.9,
          }}
        />
      </div>

      {/* Parallax Nebula Cloud C */}
      <div
        ref={nebulaCRef}
        className="absolute -bottom-[24%] left-[22%] h-[54vw] w-[54vw] max-h-[700px] max-w-[700px] will-change-transform"
      >
        <div
          className={`h-full w-full rounded-full blur-[140px] transition-all duration-700 ${
            settings.motionEnabled ? 'animate-nebula-c' : ''
          }`}
          style={{
            background: activePalette.nebulaC,
            opacity: nebulaFactor * 0.78,
          }}
        />
      </div>

      {/* Scrolling 3D cosmic horizon grid at bottom */}
      <div
        className="absolute inset-x-0 bottom-[-140px] h-[360px] overflow-hidden transition-opacity duration-500"
        style={{ opacity: settings.motionEnabled ? 0.24 * nebulaFactor + 0.06 : 0.1 }}
      >
        <div
          className={`h-[200%] w-full ${settings.motionEnabled ? 'cosmic-grid-plane' : ''}`}
          style={{
            backgroundImage: activePalette.grid,
          }}
        />
      </div>

      {/* Optimized 60FPS Starfield Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      {/* Subtle Vignette */}
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(circle at 50% 35%, transparent 0%, ${activePalette.vignette} 0.36) 72%, ${activePalette.vignette} 0.8) 100%)`,
        }}
      />
    </div>
  );
}
