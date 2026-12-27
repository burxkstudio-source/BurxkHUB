import { useEffect, useRef, useState } from 'react';
import type { CursorSkinId } from '../data/cosmetics';

interface CustomCursorProps {
  skin: CursorSkinId;
}

/**
 * 60 FPS GPU-transformed desktop custom cursor overlay (12 designs).
 * Automatically disabled on touch devices (pointer: coarse) and when skin === 'system'.
 */
export function CustomCursor({ skin }: CustomCursorProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const rotRef = useRef<HTMLDivElement | null>(null);
  const [finePointer, setFinePointer] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(pointer: fine)');
    const sync = () => setFinePointer(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const active = finePointer && skin !== 'system';

  useEffect(() => {
    const root = document.documentElement;
    if (active) {
      root.classList.add('burxk-custom-cursor');
    } else {
      root.classList.remove('burxk-custom-cursor');
    }
    return () => {
      root.classList.remove('burxk-custom-cursor');
    };
  }, [active]);

  useEffect(() => {
    if (!active) return;

    let lastX = window.innerWidth / 2;
    let lastY = window.innerHeight / 2;
    let targetX = lastX;
    let targetY = lastY;
    let angleDeg = 0;
    let raf = 0;

    const updateCoords = (clientX: number, clientY: number) => {
      targetX = clientX;
      targetY = clientY;
      setVisible(true);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      updateCoords(e.clientX, e.clientY);
    };
    const onMouseMove = (e: MouseEvent) => {
      updateCoords(e.clientX, e.clientY);
    };

    const onDown = () => setPressed(true);
    const onUp = () => setPressed(false);
    const onLeave = () => setVisible(false);

    const tick = () => {
      const dx = targetX - lastX;
      const dy = targetY - lastY;
      lastX += dx * 0.42;
      lastY += dy * 0.42;

      if (Math.hypot(dx, dy) > 0.7) {
        angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
      }

      if (wrapRef.current) {
        wrapRef.current.style.transform = `translate3d(${targetX.toFixed(1)}px, ${targetY.toFixed(1)}px, 0)`;
      }
      if (rotRef.current) {
        rotRef.current.style.transform = `rotate(${angleDeg.toFixed(1)}deg)`;
      }

      raf = requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    window.addEventListener('pointerleave', onLeave);
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointerleave', onLeave);
    };
  }, [active]);

  if (!active) return null;

  return (
    <div
      ref={wrapRef}
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-[120] will-change-transform"
      style={{ opacity: visible ? 1 : 0, transition: 'opacity 140ms ease' }}
    >
      {skin === 'laser-crosshair' && (
        <div
          className="relative transition-transform duration-100"
          style={{ transform: `translate(-50%, -50%) scale(${pressed ? 0.78 : 1})` }}
        >
          <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
            <circle cx="14" cy="14" r="7" stroke="#38bdf8" strokeWidth="1.2" opacity="0.85" />
            <line x1="14" y1="1" x2="14" y2="7" stroke="#38bdf8" strokeWidth="1.4" />
            <line x1="14" y1="21" x2="14" y2="27" stroke="#38bdf8" strokeWidth="1.4" />
            <line x1="1" y1="14" x2="7" y2="14" stroke="#38bdf8" strokeWidth="1.4" />
            <line x1="21" y1="14" x2="27" y2="14" stroke="#38bdf8" strokeWidth="1.4" />
            <circle cx="14" cy="14" r="2" fill="#e0f2fe" />
          </svg>
        </div>
      )}

      {skin === 'plasma-ring' && (
        <div
          className="relative transition-transform duration-150"
          style={{ transform: `translate(-50%, -50%) scale(${pressed ? 1.55 : 1})` }}
        >
          <div
            className="h-7 w-7 rounded-full border-2 border-indigo-400/90"
            style={{
              boxShadow: '0 0 14px rgba(129, 140, 248, 0.8), inset 0 0 10px rgba(192, 132, 252, 0.45)',
            }}
          />
          <div className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" />
        </div>
      )}

      {skin === 'cyber-square' && (
        <div
          className="relative transition-transform duration-120"
          style={{ transform: `translate(-50%, -50%) scale(${pressed ? 0.82 : 1})` }}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path d="M2 8V2H8M16 2H22V8M22 16V22H16M8 22H2V16" stroke="#38bdf8" strokeWidth="1.6" />
            <rect x="10.5" y="10.5" width="3" height="3" fill="#e2e8f0" />
          </svg>
        </div>
      )}

      {skin === 'blade-tip' && (
        <div
          className="relative"
          style={{ transform: `translate(-30%, -18%) scale(${pressed ? 0.86 : 1})` }}
        >
          <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
            <path
              d="M3 2L18 9L11 11.5L9 19L3 2Z"
              fill="#e2e8f0"
              stroke="#6366f1"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      )}

      {skin === 'radar-sweep' && (
        <div
          className="relative transition-transform duration-150"
          style={{ transform: `translate(-50%, -50%) scale(${pressed ? 1.2 : 1})` }}
        >
          <div
            className="flex h-8 w-8 items-center justify-center rounded-full border border-emerald-400/75"
            style={{
              background:
                'conic-gradient(from 0deg, rgba(16,185,129,0.52) 0deg, rgba(16,185,129,0) 90deg)',
              animation: 'theme-mini-spin 1.8s linear infinite',
            }}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-200" />
          </div>
        </div>
      )}

      {skin === 'starship' && (
        <div
          className="relative"
          style={{ transform: `translate(-50%, -50%) scale(${pressed ? 0.86 : 1})` }}
        >
          <div ref={rotRef} className="will-change-transform">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 2L19 20L12 16L5 20L12 2Z"
                fill="rgba(168,85,247,0.85)"
                stroke="#38bdf8"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <circle cx="12" cy="12" r="1.7" fill="#fff" />
            </svg>
          </div>
        </div>
      )}

      {skin === 'golden-compass' && (
        <div
          className="relative"
          style={{ transform: `translate(-50%, -50%) scale(${pressed ? 0.88 : 1})` }}
        >
          <div ref={rotRef} className="will-change-transform">
            <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
              <circle cx="14" cy="14" r="11" stroke="#eab308" strokeWidth="1" opacity="0.65" />
              <path d="M14 2L17 14L14 12L11 14L14 2Z" fill="#fef08a" stroke="#ca8a04" strokeWidth="0.9" />
              <path d="M14 26L11 14L14 16L17 14L14 26Z" fill="#a16207" opacity="0.8" />
              <circle cx="14" cy="14" r="1.8" fill="#fff" />
            </svg>
          </div>
        </div>
      )}

      {skin === 'quantum-prism' && (
        <div
          className="relative"
          style={{ transform: `translate(-50%, -50%) scale(${pressed ? 0.8 : 1})` }}
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
            style={{ animation: 'theme-mini-spin 4s linear infinite' }}
          >
            <polygon
              points="14,2 26,14 14,26 2,14"
              fill="rgba(236,72,153,0.18)"
              stroke="#ec4899"
              strokeWidth="1.5"
            />
            <polygon
              points="14,7 21,14 14,21 7,14"
              fill="rgba(34,211,238,0.22)"
              stroke="#22d3ee"
              strokeWidth="1.2"
            />
          </svg>
          <div className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" />
        </div>
      )}

      {skin === 'atom-orbit' && (
        <div
          className="relative"
          style={{ transform: `translate(-50%, -50%) scale(${pressed ? 1.15 : 1})` }}
        >
          <svg
            width="30"
            height="30"
            viewBox="0 0 30 30"
            fill="none"
            style={{ animation: 'theme-mini-spin 3.4s linear infinite' }}
          >
            <ellipse cx="15" cy="15" rx="12" ry="4.5" stroke="#22d3ee" strokeWidth="1.1" />
            <ellipse cx="15" cy="15" rx="12" ry="4.5" stroke="#a78bfa" strokeWidth="1.1" transform="rotate(60 15 15)" />
            <ellipse cx="15" cy="15" rx="12" ry="4.5" stroke="#67e8f9" strokeWidth="1.1" transform="rotate(120 15 15)" />
            <circle cx="15" cy="15" r="2.2" fill="#fff" />
          </svg>
        </div>
      )}

      {skin === 'star-core' && (
        <div
          className="relative transition-transform duration-150"
          style={{ transform: `translate(-50%, -50%) scale(${pressed ? 1.35 : 1})` }}
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
            style={{ animation: 'theme-mini-spin 6s linear infinite' }}
          >
            <path
              d="M14 1L16.5 11.5L27 14L16.5 16.5L14 27L11.5 16.5L1 14L11.5 11.5L14 1Z"
              fill="#fef08a"
              stroke="#fbbf24"
              strokeWidth="1"
              style={{ filter: 'drop-shadow(0 0 8px rgba(251,191,36,0.9))' }}
            />
          </svg>
        </div>
      )}

      {skin === 'black-hole-core' && (
        <div
          className="relative"
          style={{ transform: `translate(-50%, -50%) scale(${pressed ? 1.25 : 1})` }}
        >
          <div
            className="flex h-8 w-8 items-center justify-center rounded-full border border-amber-400/90"
            style={{
              background: 'radial-gradient(circle, #000 32%, rgba(245,158,11,0.55) 68%, transparent 100%)',
              boxShadow: '0 0 18px rgba(245, 158, 11, 0.85)',
              animation: 'theme-mini-spin 2.2s linear infinite',
            }}
          >
            <span className="h-3 w-3 rounded-full bg-black ring-1 ring-amber-200" />
            <span className="absolute -top-0.5 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-amber-200" />
          </div>
        </div>
      )}

      {skin === 'clean-dot' && (
        <div
          className="relative transition-transform duration-120"
          style={{ transform: `translate(-50%, -50%) scale(${pressed ? 0.72 : 1})` }}
        >
          <div className="flex h-6 w-6 items-center justify-center rounded-full border border-slate-300/75 bg-white/10">
            <span className="h-2 w-2 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)]" />
          </div>
        </div>
      )}

      {skin === 'emerald-reticle' && (
        <div
          className="relative transition-transform duration-120"
          style={{ transform: `translate(-50%, -50%) scale(${pressed ? 0.82 : 1})` }}
        >
          <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
            <circle cx="14" cy="14" r="9" stroke="#10b981" strokeWidth="1.5" strokeDasharray="6 4" />
            <line x1="14" y1="2" x2="14" y2="8" stroke="#6ee7b7" strokeWidth="1.5" />
            <line x1="14" y1="20" x2="14" y2="26" stroke="#6ee7b7" strokeWidth="1.5" />
            <line x1="2" y1="14" x2="8" y2="14" stroke="#6ee7b7" strokeWidth="1.5" />
            <line x1="20" y1="14" x2="26" y2="14" stroke="#6ee7b7" strokeWidth="1.5" />
            <circle cx="14" cy="14" r="2" fill="#ecfdf5" />
          </svg>
        </div>
      )}

      {skin === 'solar-chevron' && (
        <div
          className="relative"
          style={{ transform: `translate(-50%, -50%) scale(${pressed ? 0.84 : 1})` }}
        >
          <div ref={rotRef} className="will-change-transform">
            <svg width="26" height="26" viewBox="0 0 26 26" fill="none">
              <path d="M13 2L23 20L13 15L3 20L13 2Z" fill="rgba(249,115,22,0.85)" stroke="#fde047" strokeWidth="1.5" strokeLinejoin="round" />
              <path d="M13 8L18 17L13 14.5L8 17L13 8Z" fill="#fef08a" opacity="0.8" />
            </svg>
          </div>
        </div>
      )}

      {skin === 'burxk-crown' && (
        <div
          className="relative transition-transform duration-120"
          style={{ transform: `translate(-50%, -50%) scale(${pressed ? 1.25 : 1})` }}
        >
          <svg
            width="32"
            height="32"
            viewBox="0 0 32 32"
            fill="none"
            style={{ filter: 'drop-shadow(0 0 10px rgba(251,191,36,0.9))' }}
          >
            <circle cx="16" cy="16" r="13" stroke="#e879f9" strokeWidth="1" opacity="0.65" strokeDasharray="4 4" style={{ transformOrigin: 'center', animation: 'theme-mini-spin 4s linear infinite' }} />
            <path
              d="M8 21L6.5 11.5L12 15.5L16 8.5L20 15.5L25.5 11.5L24 21H8Z"
              fill="rgba(251,191,36,0.92)"
              stroke="#fef3c7"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <circle cx="16" cy="16" r="1.8" fill="#e879f9" />
          </svg>
        </div>
      )}
    </div>
  );
}
