import { useEffect, useRef, useState } from 'react';
import { Crosshair, Heart, RotateCcw, Shield, Trophy, X } from 'lucide-react';
import { COPY, type Language } from '../data/content';
import { soundEngine } from '../utils/soundEngine';

const HIGH_SCORE_KEY = 'burxk_asteroid_highscore_v1';

interface AsteroidGameModalProps {
  open: boolean;
  lang: Language;
  onClose: () => void;
  onScoreReached: (score: number) => void;
}

export function AsteroidGameModal({
  open,
  lang,
  onClose,
  onScoreReached,
}: AsteroidGameModalProps) {
  const t = COPY[lang].game;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'over'>('ready');
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [wave, setWave] = useState(1);
  const [shieldActive, setShieldActive] = useState(false);
  const [newRecord, setNewRecord] = useState(false);
  const [highScore, setHighScore] = useState(() => {
    try {
      const saved = Number(window.localStorage.getItem(HIGH_SCORE_KEY) || '0');
      return Number.isFinite(saved) && saved >= 0 ? saved : 0;
    } catch {
      return 0;
    }
  });

  const keysRef = useRef<Record<string, boolean>>({});
  const touchRef = useRef({ left: false, right: false, thrust: false, fire: false });
  const phaseRef = useRef<'ready' | 'playing' | 'over'>('ready');
  const restartTriggerRef = useRef<() => void>(() => {});
  const onScoreReachedRef = useRef(onScoreReached);
  onScoreReachedRef.current = onScoreReached;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  // Lock page scroll while game modal is open so Space / Arrow keys / wheel cannot scroll the site
  useEffect(() => {
    if (!open) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    keysRef.current = {};
    touchRef.current = { left: false, right: false, thrust: false, fire: false };
    phaseRef.current = 'ready';
    setPhase('ready');
    setScore(0);
    setLives(3);
    setWave(1);
    setShieldActive(false);
    setNewRecord(false);

    const W = 680;
    const H = 400;
    canvas.width = W;
    canvas.height = H;

    interface Bullet {
      x: number;
      y: number;
      vx: number;
      vy: number;
      life: number;
    }
    interface Asteroid {
      x: number;
      y: number;
      vx: number;
      vy: number;
      r: number;
      angle: number;
      spin: number;
      verts: number[];
    }
    interface Particle {
      x: number;
      y: number;
      vx: number;
      vy: number;
      life: number;
      color: string;
    }
    interface Pickup {
      x: number;
      y: number;
      life: number;
    }

    let ship = { x: W / 2, y: H / 2, vx: 0, vy: 0, a: -Math.PI / 2, inv: 0, shield: 0 };
    let bullets: Bullet[] = [];
    let asteroids: Asteroid[] = [];
    let particles: Particle[] = [];
    let pickups: Pickup[] = [];
    let curScore = 0;
    let curLives = 3;
    let curWave = 1;
    let fireCd = 0;

    const makeAsteroid = (x?: number, y?: number, r = 28): Asteroid => {
      const edge = Math.floor(Math.random() * 4);
      const ax =
        x ??
        (edge === 0 ? 0 : edge === 1 ? W : Math.random() * W);
      const ay =
        y ??
        (edge === 2 ? 0 : edge === 3 ? H : Math.random() * H);
      const ang = Math.random() * Math.PI * 2;
      const spd = (42 + curWave * 9 + Math.random() * 40) * (r < 18 ? 1.4 : 1);
      const verts = Array.from({ length: 8 }, () => 0.78 + Math.random() * 0.35);
      return {
        x: ax,
        y: ay,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 2.1,
        verts,
      };
    };

    const spawnWave = (w: number) => {
      const count = 4 + Math.min(w, 7);
      for (let i = 0; i < count; i++) {
        let ast = makeAsteroid(undefined, undefined, 26 + Math.random() * 10);
        if (Math.hypot(ast.x - ship.x, ast.y - ship.y) < 110) {
          ast = makeAsteroid(0, Math.random() * H, 28);
        }
        asteroids.push(ast);
      }
    };

    const startGame = () => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      keysRef.current = {};
      ship = { x: W / 2, y: H / 2, vx: 0, vy: 0, a: -Math.PI / 2, inv: 1.8, shield: 0 };
      bullets = [];
      asteroids = [];
      particles = [];
      pickups = [];
      curScore = 0;
      curLives = 3;
      curWave = 1;
      setScore(0);
      setLives(3);
      setWave(1);
      setShieldActive(false);
      setNewRecord(false);
      phaseRef.current = 'playing';
      setPhase('playing');
      spawnWave(1);
    };
    restartTriggerRef.current = startGame;

    const isGameKey = (e: KeyboardEvent) =>
      e.code === 'Space' ||
      e.key === ' ' ||
      e.key === 'ArrowUp' ||
      e.key === 'ArrowDown' ||
      e.key === 'ArrowLeft' ||
      e.key === 'ArrowRight';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (isGameKey(e)) {
        e.preventDefault();
        e.stopPropagation();
      }
      const normKey = e.code === 'Space' ? ' ' : e.key.toLowerCase();
      keysRef.current[normKey] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (isGameKey(e)) {
        e.preventDefault();
        e.stopPropagation();
      }
      const normKey = e.code === 'Space' ? ' ' : e.key.toLowerCase();
      keysRef.current[normKey] = false;
    };
    const onWindowBlur = () => {
      keysRef.current = {};
      touchRef.current = { left: false, right: false, thrust: false, fire: false };
    };
    window.addEventListener('keydown', onKeyDown, { capture: true });
    window.addEventListener('keyup', onKeyUp, { capture: true });
    window.addEventListener('blur', onWindowBlur);

    const stars = Array.from({ length: 65 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 0.7 + Math.random() * 1.1,
      a: 0.25 + Math.random() * 0.55,
    }));

    const burst = (x: number, y: number, color: string, count = 10) => {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 40 + Math.random() * 110;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0.45 + Math.random() * 0.25,
          color,
        });
      }
    };

    let raf = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.04);
      last = now;

      ctx.fillStyle = '#05070e';
      ctx.fillRect(0, 0, W, H);

      for (const s of stars) {
        ctx.fillStyle = `rgba(226, 232, 240, ${s.a})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (phaseRef.current === 'playing') {
        const left = keysRef.current['arrowleft'] || keysRef.current['a'] || touchRef.current.left;
        const right = keysRef.current['arrowright'] || keysRef.current['d'] || touchRef.current.right;
        const thrust = keysRef.current['arrowup'] || keysRef.current['w'] || touchRef.current.thrust;
        const fire = keysRef.current[' '] || touchRef.current.fire;

        if (left) ship.a -= 3.8 * dt;
        if (right) ship.a += 3.8 * dt;
        if (thrust) {
          ship.vx += Math.cos(ship.a) * 260 * dt;
          ship.vy += Math.sin(ship.a) * 260 * dt;
          if (Math.random() < 0.65) {
            particles.push({
              x: ship.x - Math.cos(ship.a) * 14,
              y: ship.y - Math.sin(ship.a) * 14,
              vx: -Math.cos(ship.a) * 70 + (Math.random() - 0.5) * 35,
              vy: -Math.sin(ship.a) * 70 + (Math.random() - 0.5) * 35,
              life: 0.22,
              color: '#38bdf8',
            });
          }
        }
        ship.vx *= 0.988;
        ship.vy *= 0.988;
        ship.x = (ship.x + ship.vx * dt + W) % W;
        ship.y = (ship.y + ship.vy * dt + H) % H;
        if (ship.inv > 0) ship.inv -= dt;
        if (ship.shield > 0) {
          ship.shield = Math.max(0, ship.shield - dt);
          if (ship.shield === 0) setShieldActive(false);
        }

        fireCd -= dt;
        if (fire && fireCd <= 0) {
          fireCd = 0.2;
          bullets.push({
            x: ship.x + Math.cos(ship.a) * 16,
            y: ship.y + Math.sin(ship.a) * 16,
            vx: Math.cos(ship.a) * 460 + ship.vx * 0.2,
            vy: Math.sin(ship.a) * 460 + ship.vy * 0.2,
            life: 0.95,
          });
          soundEngine.playLaser();
        }

        // Bullets
        for (let i = bullets.length - 1; i >= 0; i--) {
          const b = bullets[i];
          b.x = (b.x + b.vx * dt + W) % W;
          b.y = (b.y + b.vy * dt + H) % H;
          b.life -= dt;
          if (b.life <= 0) bullets.splice(i, 1);
        }

        // Asteroids & collisions
        for (let i = asteroids.length - 1; i >= 0; i--) {
          const a = asteroids[i];
          a.x = (a.x + a.vx * dt + W) % W;
          a.y = (a.y + a.vy * dt + H) % H;
          a.angle += a.spin * dt;

          // Bullet hits
          let destroyed = false;
          for (let j = bullets.length - 1; j >= 0; j--) {
            const b = bullets[j];
            if (Math.hypot(b.x - a.x, b.y - a.y) < a.r + 3) {
              bullets.splice(j, 1);
              asteroids.splice(i, 1);
              destroyed = true;
              soundEngine.playExplosion();
              burst(a.x, a.y, '#a78bfa', 12);
              const pts = a.r > 22 ? 20 : a.r > 14 ? 35 : 50;
              curScore += pts;
              setScore(curScore);
              onScoreReachedRef.current(curScore);
              if (a.r > 16) {
                asteroids.push(makeAsteroid(a.x, a.y, a.r * 0.56));
                asteroids.push(makeAsteroid(a.x, a.y, a.r * 0.56));
              } else if (Math.random() < 0.22 && pickups.length < 2) {
                pickups.push({ x: a.x, y: a.y, life: 8 });
              }
              break;
            }
          }
          if (destroyed) continue;

          // Ship collision
          if (ship.inv <= 0 && Math.hypot(ship.x - a.x, ship.y - a.y) < a.r + 10) {
            if (ship.shield > 0) {
              ship.shield = 0;
              setShieldActive(false);
              ship.inv = 1.4;
              burst(ship.x, ship.y, '#38bdf8', 16);
              soundEngine.playExplosion();
            } else {
              curLives -= 1;
              setLives(curLives);
              soundEngine.playExplosion();
              burst(ship.x, ship.y, '#f87171', 18);
              ship.x = W / 2;
              ship.y = H / 2;
              ship.vx = 0;
              ship.vy = 0;
              ship.inv = 2.0;
              if (curLives <= 0) {
                setPhase('over');
                setHighScore((prev) => {
                  if (curScore > prev) {
                    setNewRecord(true);
                    try {
                      window.localStorage.setItem(HIGH_SCORE_KEY, String(curScore));
                    } catch {
                      // Ignore
                    }
                    return curScore;
                  }
                  return prev;
                });
              }
            }
          }
        }

        // Shield pickups
        for (let i = pickups.length - 1; i >= 0; i--) {
          const p = pickups[i];
          p.life -= dt;
          if (p.life <= 0) {
            pickups.splice(i, 1);
            continue;
          }
          if (Math.hypot(ship.x - p.x, ship.y - p.y) < 20) {
            pickups.splice(i, 1);
            ship.shield = 7;
            setShieldActive(true);
            soundEngine.playVote();
          }
        }

        // Next wave
        if (asteroids.length === 0) {
          curWave += 1;
          setWave(curWave);
          spawnWave(curWave);
        }
      }

      // Draw pickups
      for (const p of pickups) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.fill();
      }

      // Draw asteroids
      for (const a of asteroids) {
        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.rotate(a.angle);
        ctx.beginPath();
        a.verts.forEach((v, idx) => {
          const ang = (idx / a.verts.length) * Math.PI * 2;
          const px = Math.cos(ang) * a.r * v;
          const py = Math.sin(ang) * a.r * v;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.fillStyle = 'rgba(124, 58, 237, 0.14)';
        ctx.fill();
        ctx.strokeStyle = '#a78bfa';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }

      // Draw bullets
      ctx.fillStyle = '#e0f2fe';
      for (const b of bullets) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
        ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
      }
      ctx.globalAlpha = 1;

      // Draw ship
      if (phaseRef.current !== 'over') {
        ctx.save();
        ctx.translate(ship.x, ship.y);
        ctx.rotate(ship.a);
        const blink = ship.inv > 0 && Math.floor(ship.inv * 12) % 2 === 0;
        if (!blink) {
          ctx.beginPath();
          ctx.moveTo(15, 0);
          ctx.lineTo(-11, -9);
          ctx.lineTo(-7, 0);
          ctx.lineTo(-11, 9);
          ctx.closePath();
          ctx.fillStyle = '#e2e8f0';
          ctx.fill();
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
        if (ship.shield > 0) {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, 20, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown, { capture: true });
      window.removeEventListener('keyup', onKeyUp, { capture: true });
      window.removeEventListener('blur', onWindowBlur);
      keysRef.current = {};
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="animate-backdrop-fade fixed inset-0 z-[86] flex items-center justify-center overflow-hidden overscroll-contain bg-black/76 p-4 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.title}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-enter w-full max-w-2xl overflow-hidden rounded-2xl border border-white/15 bg-[#080b14]/95 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3">
          <div>
            <p className="font-mono text-[10px] tracking-[0.14em] text-cyan-300/90">
              {t.subtitle}
            </p>
            <h3 className="font-display text-lg font-bold text-white">{t.title}</h3>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3 font-mono text-xs text-slate-300 tabular-nums">
              <span>{t.score}: <strong className="text-white">{score}</strong></span>
              <span className="inline-flex items-center gap-1 text-amber-300">
                <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                {highScore}
              </span>
              <span className="inline-flex items-center gap-1 text-rose-300">
                <Heart className="h-3.5 w-3.5 fill-rose-400" aria-hidden="true" />
                {lives}
              </span>
              <span className="text-slate-400">{t.wave} {wave}</span>
              {shieldActive && (
                <span className="inline-flex items-center gap-1 text-cyan-300">
                  <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              )}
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
        </div>

        <div className="relative bg-[#05070e]">
          <canvas ref={canvasRef} className="block aspect-[17/10] w-full" />

          {phase === 'ready' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#05070e]/75 backdrop-blur-[2px]">
              <Crosshair className="mb-3 h-10 w-10 text-violet-300" aria-hidden="true" />
              <p className="mb-4 font-mono text-xs text-slate-300">{t.controlsHint}</p>
              <button
                type="button"
                onClick={() => restartTriggerRef.current()}
                className="rounded-xl bg-gradient-to-r from-[var(--accent-a)] to-[var(--accent-b)] px-6 py-2.5 text-sm font-semibold text-white shadow-lg transition hover:brightness-110 cursor-pointer"
              >
                {t.start}
              </button>
            </div>
          )}

          {phase === 'over' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#05070e]/82 backdrop-blur-sm">
              <h4 className="font-display text-2xl font-bold text-white">{t.gameOver}</h4>
              <p className="mt-1 font-mono text-sm text-cyan-300 tabular-nums">
                {t.score}: {score}
              </p>
              {newRecord && (
                <p className="mt-1 font-mono text-xs text-amber-300">{t.newRecord}</p>
              )}
              <button
                type="button"
                onClick={() => restartTriggerRef.current()}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[var(--accent-a)] to-[var(--accent-b)] px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>{t.restart}</span>
              </button>
            </div>
          )}
        </div>

        {/* Touch controls for mobile + hint */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] px-4 py-2.5">
          <span className="font-mono text-[10.5px] text-slate-400">{t.controlsHint}</span>
          <div className="flex items-center gap-1.5 sm:hidden">
            {(
              [
                ['left', '◀'],
                ['thrust', '▲'],
                ['right', '▶'],
                ['fire', 'FIRE'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onPointerDown={() => {
                  touchRef.current[key] = true;
                }}
                onPointerUp={() => {
                  touchRef.current[key] = false;
                }}
                onPointerLeave={() => {
                  touchRef.current[key] = false;
                }}
                className="rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1.5 font-mono text-xs text-white active:bg-white/20"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
