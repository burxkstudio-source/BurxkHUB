import { useEffect, useRef } from 'react';
import type { CosmicSettings } from '../data/content';
import { getThemeMetaByMode, type BgEngineId } from '../data/cosmetics';

interface SpaceBackgroundProps {
  settings: CosmicSettings;
  warpSignal: number;
  bgEngine?: BgEngineId;
}

function hexToRgb(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '124, 58, 237';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `${r}, ${g}, ${b}`;
}

interface Star {
  x: number;
  y: number;
  size: number;
  depth: number;
  speed: number;
  phase: number;
  vx: number;
  vy: number;
  char?: string;
}

interface Meteor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  life: number;
  maxLife: number;
}

interface Bolt {
  pts: Array<{ x: number; y: number }>;
  life: number;
}

export function SpaceBackground({
  settings,
  warpSignal,
  bgEngine,
}: SpaceBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const settingsRef = useRef(settings);
  const warpRef = useRef(0);
  const pointerRef = useRef({ x: -9999, y: -9999, nx: 0, ny: 0, active: false });

  const themeMeta = getThemeMetaByMode(settings.themeMode);
  const activeEngine: BgEngineId = bgEngine ?? themeMeta.bgEngine ?? 'starfield';
  const engineRef = useRef<BgEngineId>(activeEngine);
  const paletteRef = useRef(themeMeta.previewPalette ?? ['#05060a', '#0c0a20', '#7c3aed', '#38bdf8']);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    engineRef.current = activeEngine;
    paletteRef.current = themeMeta.previewPalette ?? ['#05060a', '#0c0a20', '#7c3aed', '#38bdf8'];
  }, [activeEngine, themeMeta.previewPalette]);

  useEffect(() => {
    if (warpSignal > 0) {
      warpRef.current = 1.0;
    }
  }, [warpSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let particles: Star[] = [];
    let meteors: Meteor[] = [];
    let bolts: Bolt[] = [];
    let nextMeteorAt = performance.now() + 7000;
    let nextBoltAt = performance.now() + 2600;
    let scrollBoost = 0;
    let lastScrollY = window.scrollY;

    const MATRIX_CHARS = '01▲◆◇✦◈アイウエオカキクケコ∑πΩλ';

    const seed = () => {
      const density = Math.max(0.35, settingsRef.current.starDensity / 70);
      const count = Math.floor(Math.min(220, 105 * density));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        size: 0.8 + Math.random() * 2.2,
        depth: 0.25 + Math.random() * 0.75,
        speed: 0.35 + Math.random() * 0.95,
        phase: Math.random() * Math.PI * 2,
        vx: (Math.random() - 0.5) * 0.35,
        vy: 0.2 + Math.random() * 0.5,
        char: MATRIX_CHARS[Math.floor(Math.random() * MATRIX_CHARS.length)],
      }));
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
    };

    resize();

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      pointerRef.current = {
        x: e.clientX,
        y: e.clientY,
        nx: e.clientX / Math.max(1, width) - 0.5,
        ny: e.clientY / Math.max(1, height) - 0.5,
        active: true,
      };
    };

    const onLeave = () => {
      pointerRef.current.active = false;
    };

    const onScroll = () => {
      const delta = Math.abs(window.scrollY - lastScrollY);
      lastScrollY = window.scrollY;
      if (delta > 36) {
        scrollBoost = Math.min(0.65, scrollBoost + delta / 460);
      }
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerleave', onLeave);
    window.addEventListener('scroll', onScroll, { passive: true });

    let raf = 0;
    let last = performance.now();
    let t = 0;

    const spawnLightning = () => {
      const sx = width * (0.15 + Math.random() * 0.7);
      const pts: Array<{ x: number; y: number }> = [{ x: sx, y: 0 }];
      let cx = sx;
      let cy = 0;
      while (cy < height * (0.55 + Math.random() * 0.35)) {
        cx += (Math.random() - 0.5) * 90;
        cy += 38 + Math.random() * 54;
        pts.push({ x: cx, y: cy });
      }
      bolts.push({ pts, life: 0.42 });
    };

    const draw = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const s = settingsRef.current;
      const engine = engineRef.current;
      const [bgDeep, bgMid, accA, accB] = paletteRef.current;
      const rgbA = hexToRgb(accA);
      const rgbB = hexToRgb(accB);
      const motion = s.motionEnabled ? 1 : 0;
      t += dt * motion;
      warpRef.current = Math.max(0, warpRef.current - dt * 0.88);
      scrollBoost = Math.max(0, scrollBoost - dt * 1.4);
      const warp = Math.min(1, warpRef.current + scrollBoost);
      const nebulaAlpha = (s.nebulaIntensity / 100) * 0.45;
      const p = pointerRef.current;

      // 1. Base Backdrop Gradient
      const bgGrad = ctx.createLinearGradient(0, 0, width * 0.4, height);
      bgGrad.addColorStop(0, bgDeep);
      bgGrad.addColorStop(0.55, bgMid);
      bgGrad.addColorStop(1, bgDeep);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. Engine-Specific Atmospheric Layers
      if (engine === 'paper-dots') {
        const spacing = 26;
        ctx.fillStyle = 'rgba(24, 24, 27, 0.14)';
        for (let x = spacing / 2; x < width; x += spacing) {
          for (let y = spacing / 2; y < height; y += spacing) {
            const dx = p.active ? x - p.x : 9999;
            const dy = p.active ? y - p.y : 9999;
            const dist = Math.hypot(dx, dy);
            const r = dist < 120 ? 1.85 : 1.05;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        // Subtle editorial warm vignette
        const wash = ctx.createRadialGradient(
          width * 0.82,
          height * 0.14,
          10,
          width * 0.82,
          height * 0.14,
          Math.max(width, height) * 0.6
        );
        wash.addColorStop(0, 'rgba(217, 119, 6, 0.08)');
        wash.addColorStop(1, 'rgba(244, 239, 228, 0)');
        ctx.fillStyle = wash;
        ctx.fillRect(0, 0, width, height);
      } else if (engine === 'blueprint') {
        const step = 36;
        ctx.strokeStyle = 'rgba(147, 197, 253, 0.11)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 0; x < width; x += step) {
          ctx.moveTo(x + 0.5, 0);
          ctx.lineTo(x + 0.5, height);
        }
        for (let y = 0; y < height; y += step) {
          ctx.moveTo(0, y + 0.5);
          ctx.lineTo(width, y + 0.5);
        }
        ctx.stroke();

        // Major grid lines
        ctx.strokeStyle = 'rgba(191, 219, 254, 0.2)';
        ctx.beginPath();
        for (let x = 0; x < width; x += step * 4) {
          ctx.moveTo(x + 0.5, 0);
          ctx.lineTo(x + 0.5, height);
        }
        for (let y = 0; y < height; y += step * 4) {
          ctx.moveTo(0, y + 0.5);
          ctx.lineTo(width, y + 0.5);
        }
        ctx.stroke();

        // Moving radar sweep cross
        if (p.active) {
          ctx.strokeStyle = 'rgba(224, 242, 254, 0.24)';
          ctx.setLineDash([4, 6]);
          ctx.beginPath();
          ctx.moveTo(p.x, 0);
          ctx.lineTo(p.x, height);
          ctx.moveTo(0, p.y);
          ctx.lineTo(width, p.y);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      } else if (engine === 'steel-brushed') {
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.032)';
        ctx.lineWidth = 1;
        for (let y = 0; y < height; y += 4) {
          ctx.beginPath();
          ctx.moveTo(0, y + Math.sin(y * 0.1 + t * 0.1) * 0.5);
          ctx.lineTo(width, y);
          ctx.stroke();
        }
        const sheen = ctx.createRadialGradient(
          width * (0.5 + p.nx * 0.35),
          height * (0.3 + p.ny * 0.3),
          10,
          width * 0.5,
          height * 0.35,
          width * 0.65
        );
        sheen.addColorStop(0, `rgba(${rgbB}, 0.14)`);
        sheen.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = sheen;
        ctx.fillRect(0, 0, width, height);
      } else if (engine === 'aurora-curtains' || engine === 'silk') {
        const bands = engine === 'silk' ? 5 : 4;
        for (let b = 0; b < bands; b++) {
          ctx.beginPath();
          const baseY = height * (0.18 + b * 0.16);
          ctx.moveTo(0, baseY);
          for (let x = 0; x <= width; x += 44) {
            const wave =
              Math.sin(x * 0.0045 + t * (0.45 + b * 0.12) + b * 1.4) * (54 + b * 14) +
              Math.cos(x * 0.002 + t * 0.25) * 28;
            ctx.lineTo(x, baseY + wave + p.ny * 35 * (b + 1) * 0.25);
          }
          ctx.lineTo(width, baseY + 190);
          ctx.lineTo(0, baseY + 190);
          ctx.closePath();
          const g = ctx.createLinearGradient(0, baseY - 60, 0, baseY + 180);
          const color = b % 2 === 0 ? rgbA : rgbB;
          g.addColorStop(0, `rgba(${color}, 0)`);
          g.addColorStop(0.45, `rgba(${color}, ${(nebulaAlpha * (engine === 'silk' ? 0.42 : 0.5)).toFixed(3)})`);
          g.addColorStop(1, `rgba(${color}, 0)`);
          ctx.fillStyle = g;
          ctx.fill();
        }
      } else if (engine === 'synthwave-grid') {
        const horizon = height * 0.58;
        // Retro striped sun
        const sunR = Math.min(width, height) * 0.16;
        const sunY = horizon - sunR * 0.35;
        const sunGrad = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
        sunGrad.addColorStop(0, '#fef08a');
        sunGrad.addColorStop(0.55, '#fb7185');
        sunGrad.addColorStop(1, '#9333ea');
        ctx.save();
        ctx.beginPath();
        ctx.arc(width / 2, sunY, sunR, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = sunGrad;
        ctx.fillRect(width / 2 - sunR, sunY - sunR, sunR * 2, sunR * 2);
        ctx.fillStyle = bgMid;
        for (let i = 0; i < 6; i++) {
          ctx.fillRect(width / 2 - sunR, sunY + sunR * (0.05 + i * 0.16), sunR * 2, 3 + i * 2);
        }
        ctx.restore();

        // Moving 3D perspective floor grid
        ctx.strokeStyle = `rgba(${rgbA}, 0.32)`;
        ctx.lineWidth = 1;
        const scroll = (t * 0.85) % 1;
        for (let i = 0; i < 14; i++) {
          const z = (i + scroll) / 14;
          const y = horizon + z * z * (height - horizon);
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(width, y);
          ctx.stroke();
        }
        ctx.strokeStyle = `rgba(${rgbB}, 0.25)`;
        for (let c = -10; c <= 10; c++) {
          ctx.beginPath();
          ctx.moveTo(width / 2 + c * 18, horizon);
          ctx.lineTo(width / 2 + c * 185, height);
          ctx.stroke();
        }
      } else if (engine === 'islamic-arabesque') {
        // Luminous white-ivory backdrop with serene antique-gold Islamic Crescent (Hilâl) & dome arch filigree
        const softWash = ctx.createRadialGradient(
          width * 0.5,
          height * 0.36,
          20,
          width * 0.5,
          height * 0.45,
          Math.max(width, height) * 0.72
        );
        softWash.addColorStop(0, 'rgba(255, 253, 245, 0.96)');
        softWash.addColorStop(0.55, 'rgba(249, 241, 222, 0.56)');
        softWash.addColorStop(1, 'rgba(212, 175, 55, 0.14)');
        ctx.fillStyle = softWash;
        ctx.fillRect(0, 0, width, height);

        const drawCrescent = (cx: number, cy: number, r: number, tilt: number, alpha: number, fill = false) => {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(tilt);
          const innerOffsetX = r * 0.36;
          const innerOffsetY = -r * 0.08;
          const innerR = r * 0.82;
          // True crescent path via evenodd fill/stroke (no overlapping polygons or stars)
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.moveTo(innerOffsetX + innerR, innerOffsetY);
          ctx.arc(innerOffsetX, innerOffsetY, innerR, 0, Math.PI * 2, true);
          if (fill) {
            ctx.fillStyle = `rgba(184, 134, 11, ${alpha.toFixed(3)})`;
            ctx.fill('evenodd');
          } else {
            ctx.strokeStyle = `rgba(184, 134, 11, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 1.1;
            ctx.stroke();
          }
          ctx.restore();
        };

        const drawMihrabArch = (ax: number, ay: number, aw: number, ah: number, alpha: number) => {
          ctx.save();
          ctx.strokeStyle = `rgba(184, 134, 11, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 0.95;
          ctx.beginPath();
          ctx.moveTo(ax - aw * 0.5, ay + ah * 0.5);
          ctx.lineTo(ax - aw * 0.5, ay - ah * 0.08);
          ctx.quadraticCurveTo(ax - aw * 0.48, ay - ah * 0.38, ax, ay - ah * 0.55);
          ctx.quadraticCurveTo(ax + aw * 0.48, ay - ah * 0.38, ax + aw * 0.5, ay - ah * 0.08);
          ctx.lineTo(ax + aw * 0.5, ay + ah * 0.5);
          ctx.stroke();
          ctx.restore();
        };

        // Soft repeating dome arches & delicate floating crescents across canvas
        const colW = 190;
        const rowH = 190;
        for (let x = colW * 0.5; x < width + colW; x += colW) {
          for (let y = rowH * 0.5; y < height + rowH; y += rowH) {
            const distP = p.active ? Math.hypot(x - p.x, y - p.y) : 9999;
            const pulse = distP < 220 ? 0.24 : 0.1 + Math.sin(t * 0.5 + (x + y) * 0.008) * 0.025;
            drawMihrabArch(x, y, 108, 128, pulse * 0.85);
            drawCrescent(x, y - 6, 17, -0.35 + Math.sin(t * 0.35 + x * 0.01) * 0.06, pulse * 1.15, true);
          }
        }

        // Grand serene centerpiece Islamic arch & golden crescent moon
        const cxm = width * 0.5 + p.nx * 16;
        const cym = height * 0.46 + p.ny * 10;
        const archW = Math.min(width, height) * 0.62;
        const archH = Math.min(width, height) * 0.72;
        drawMihrabArch(cxm, cym + 24, archW, archH, 0.2);
        drawMihrabArch(cxm, cym + 24, archW * 0.88, archH * 0.88, 0.14);

        const moonR = Math.min(width, height) * 0.16;
        const glow = ctx.createRadialGradient(cxm, cym - 14, moonR * 0.2, cxm, cym - 14, moonR * 2.1);
        glow.addColorStop(0, 'rgba(212, 175, 55, 0.2)');
        glow.addColorStop(1, 'rgba(212, 175, 55, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cxm, cym - 14, moonR * 2.1, 0, Math.PI * 2);
        ctx.fill();
        drawCrescent(cxm, cym - 14, moonR, -0.32, 0.22, true);

        // Soft drifting golden light motes
        for (let i = 0; i < 24; i++) {
          const mx = ((i * 97 + t * (10 + (i % 5) * 4)) % (width + 40)) - 20;
          const my = (i * 67 + Math.sin(t * 0.7 + i) * 28 + height) % height;
          ctx.fillStyle = `rgba(212, 175, 55, ${(0.18 + (i % 4) * 0.08).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(mx, my, 1.4 + (i % 3) * 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (engine === 'sovereign-halo') {
        const cxm = width * 0.5 + p.nx * 24;
        const cym = height * 0.46 + p.ny * 18;
        const rad = Math.min(width, height) * 0.44;
        const halo = ctx.createRadialGradient(cxm, cym, 20, cxm, cym, rad * 1.45);
        halo.addColorStop(0, 'rgba(251, 191, 36, 0.22)');
        halo.addColorStop(0.45, 'rgba(232, 121, 249, 0.12)');
        halo.addColorStop(1, 'rgba(4, 3, 8, 0)');
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, width, height);

        for (let rIdx = 0; rIdx < 3; rIdx++) {
          ctx.save();
          ctx.translate(cxm, cym);
          ctx.rotate(t * (0.08 + rIdx * 0.04) * (rIdx % 2 === 0 ? 1 : -1));
          ctx.strokeStyle =
            rIdx % 2 === 0 ? 'rgba(251, 191, 36, 0.26)' : 'rgba(232, 121, 249, 0.2)';
          ctx.lineWidth = rIdx === 1 ? 1.5 : 1;
          ctx.setLineDash(rIdx === 1 ? [12, 10] : []);
          ctx.beginPath();
          ctx.ellipse(0, 0, rad * (0.48 + rIdx * 0.24), rad * (0.28 + rIdx * 0.15), rIdx * 0.35, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        ctx.setLineDash([]);
      } else if (engine === 'jade-waves') {
        for (let l = 0; l < 5; l++) {
          ctx.beginPath();
          const baseY = height * (0.32 + l * 0.14);
          ctx.moveTo(0, height);
          for (let x = 0; x <= width; x += 32) {
            const wave = Math.sin(x * 0.005 + t * (0.5 + l * 0.1) + l * 1.2) * (28 + l * 6);
            ctx.lineTo(x, baseY + wave);
          }
          ctx.lineTo(width, height);
          ctx.closePath();
          ctx.fillStyle = `rgba(${l % 2 === 0 ? rgbA : rgbB}, ${(0.055 + l * 0.028).toFixed(3)})`;
          ctx.fill();
        }
      } else if (engine === 'coral-bloom') {
        for (let i = 0; i < 12; i++) {
          const bx = ((i * 157) % width) + Math.sin(t * 0.4 + i) * 28;
          const by = height - ((t * (18 + (i % 4) * 6) + i * 95) % (height + 160)) + 80;
          const br = 24 + (i % 4) * 18;
          const bg = ctx.createRadialGradient(bx, by, 2, bx, by, br);
          bg.addColorStop(0, `rgba(${i % 2 === 0 ? rgbA : rgbB}, 0.22)`);
          bg.addColorStop(1, `rgba(${i % 2 === 0 ? rgbA : rgbB}, 0)`);
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (engine === 'dunes' || engine === 'forest-mist') {
        const layers = 4;
        for (let l = 0; l < layers; l++) {
          ctx.beginPath();
          const base = height * (0.62 + l * 0.095);
          ctx.moveTo(0, height);
          for (let x = 0; x <= width; x += 36) {
            const h =
              Math.sin(x * (0.0032 + l * 0.001) + l * 2.1 + t * 0.06 * (l + 1)) * (42 - l * 5) +
              Math.cos(x * 0.0065 - l) * 18;
            ctx.lineTo(x, base + h + p.nx * l * 10);
          }
          ctx.lineTo(width, height);
          ctx.closePath();
          ctx.fillStyle = `rgba(${l % 2 === 0 ? rgbA : rgbB}, ${(0.07 + l * 0.045).toFixed(3)})`;
          ctx.fill();
        }
      } else if (engine === 'caustics') {
        for (let i = 0; i < 7; i++) {
          const rx = ((i * 0.19 + Math.sin(t * 0.28 + i) * 0.06) % 1) * width;
          ctx.beginPath();
          ctx.moveTo(rx - 40, 0);
          ctx.lineTo(rx + 60, 0);
          ctx.lineTo(rx + 180, height);
          ctx.lineTo(rx - 140, height);
          ctx.closePath();
          const cg = ctx.createLinearGradient(0, 0, 0, height);
          cg.addColorStop(0, `rgba(${rgbB}, ${(0.11 * nebulaAlpha + 0.04).toFixed(3)})`);
          cg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = cg;
          ctx.fill();
        }
      } else if (engine === 'eclipse') {
        const cx = width * 0.5 - p.nx * 28;
        const cy = height * 0.44 - p.ny * 20;
        const r = Math.min(width, height) * 0.18;
        const corona = ctx.createRadialGradient(cx, cy, r * 0.85, cx, cy, r * 2.8);
        corona.addColorStop(0, `rgba(${rgbB}, 0.65)`);
        corona.addColorStop(0.28, `rgba(${rgbA}, 0.32)`);
        corona.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = corona;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 2.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#030202';
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(${rgbB}, 0.72)`;
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (engine === 'stained-glass') {
        const beams = 6;
        for (let i = 0; i < beams; i++) {
          const ang = -0.35 + i * 0.14 + Math.sin(t * 0.25 + i) * 0.03;
          ctx.save();
          ctx.translate(width * (0.15 + i * 0.14), -20);
          ctx.rotate(ang);
          const bg = ctx.createLinearGradient(0, 0, 0, height * 1.1);
          const c = i % 2 === 0 ? rgbA : rgbB;
          bg.addColorStop(0, `rgba(${c}, 0.22)`);
          bg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = bg;
          ctx.fillRect(-38, 0, 76, height * 1.15);
          ctx.restore();
        }
      } else {
        // Ambient radial nebula glow clouds for space/obsidian/crt/shatter/biolum/etc.
        const g1 = ctx.createRadialGradient(
          width * 0.22 - p.nx * 36,
          height * 0.24 - p.ny * 26,
          10,
          width * 0.22,
          height * 0.24,
          Math.max(width, height) * 0.45
        );
        g1.addColorStop(0, `rgba(${rgbA}, ${(nebulaAlpha * 0.85).toFixed(3)})`);
        g1.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g1;
        ctx.fillRect(0, 0, width, height);

        const g2 = ctx.createRadialGradient(
          width * 0.78 - p.nx * 44,
          height * 0.68 - p.ny * 30,
          10,
          width * 0.78,
          height * 0.68,
          Math.max(width, height) * 0.48
        );
        g2.addColorStop(0, `rgba(${rgbB}, ${(nebulaAlpha * 0.75).toFixed(3)})`);
        g2.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g2;
        ctx.fillRect(0, 0, width, height);
      }

      // 3. CRT Scanlines overlay when engine is retro-crt or matrix-rain
      if (engine === 'crt-scanlines') {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
        for (let y = 0; y < height; y += 3) {
          ctx.fillRect(0, y, width, 1);
        }
      }

      // 4. Particles (stars, rain, matrix chars, petals, snow, embers, shards, bubbles)
      const isLightBg = engine === 'paper-dots' || engine === 'islamic-arabesque';
      if (!isLightBg) {
        const cx = width / 2;
        const cy = height / 2;

        if (engine === 'matrix-rain') {
          ctx.font = '600 13px "JetBrains Mono", monospace';
        }

        const nearPts: Array<{ x: number; y: number }> = [];

        for (let i = 0; i < particles.length; i++) {
          const st = particles[i];
          if (motion) {
            if (engine === 'neon-rain' || engine === 'lightning') {
              st.y += (320 + st.depth * 360) * dt;
              st.x -= 65 * dt;
            } else if (engine === 'matrix-rain') {
              st.y += (72 + st.depth * 110) * dt;
            } else if (engine === 'snow' || engine === 'petals') {
              st.y += (24 + st.depth * 42) * dt;
              st.x += Math.sin(t * 1.1 + st.phase) * 24 * dt + 12 * dt;
            } else if (engine === 'embers' || engine === 'caustics' || engine === 'biolum') {
              st.y -= (22 + st.depth * 48) * dt;
              st.x += Math.sin(t * 1.5 + st.phase) * 18 * dt;
            } else if (warp > 0.05) {
              const dx = st.x - cx;
              const dy = st.y - cy;
              st.x += dx * warp * dt * 3.8;
              st.y += dy * warp * dt * 3.8;
            } else {
              st.x += (st.vx - p.nx * st.depth * 12) * dt * 8;
              st.y += (st.vy * 0.25 - p.ny * st.depth * 8) * dt * 8;
            }

            if (st.x < -30) st.x = width + 25;
            if (st.x > width + 30) st.x = -25;
            if (st.y < -30) st.y = height + 25;
            if (st.y > height + 30) st.y = -25;
          }

          // Subtle black-hole cursor pull for space engines
          let drawX = st.x;
          let drawY = st.y;
          if (p.active && (engine === 'starfield' || engine === 'obsidian' || engine === 'eclipse')) {
            const dx = p.x - st.x;
            const dy = p.y - st.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 150 && dist > 6) {
              const pull = (1 - dist / 150) * 16 * st.depth;
              drawX += (dx / dist) * pull;
              drawY += (dy / dist) * pull;
              if (nearPts.length < 4) nearPts.push({ x: drawX, y: drawY });
            }
          }

          const twinkle = 0.45 + Math.sin(t * (1.8 + st.speed) + st.phase) * 0.35;
          const color = i % 3 === 0 ? rgbA : i % 3 === 1 ? rgbB : '241, 245, 249';

          if (engine === 'neon-rain' || engine === 'lightning') {
            ctx.strokeStyle = `rgba(${i % 2 === 0 ? rgbA : rgbB}, ${(0.22 + st.depth * 0.42).toFixed(3)})`;
            ctx.lineWidth = 1 + st.depth * 0.6;
            ctx.beginPath();
            ctx.moveTo(drawX, drawY);
            ctx.lineTo(drawX + 6, drawY - 22 - st.depth * 18);
            ctx.stroke();
          } else if (engine === 'matrix-rain') {
            ctx.fillStyle = `rgba(${rgbA}, ${(0.18 + st.depth * 0.56).toFixed(3)})`;
            ctx.fillText(st.char ?? '1', drawX, drawY);
          } else if (engine === 'petals') {
            ctx.save();
            ctx.translate(drawX, drawY);
            ctx.rotate(t * 1.4 + st.phase);
            ctx.fillStyle = `rgba(${i % 2 === 0 ? rgbA : rgbB}, ${(0.35 + twinkle * 0.45).toFixed(3)})`;
            ctx.beginPath();
            ctx.ellipse(0, 0, st.size * 2.2, st.size * 1.15, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          } else if (engine === 'shatter') {
            ctx.save();
            ctx.translate(drawX, drawY);
            ctx.rotate(t * 0.45 + st.phase);
            const sz = st.size * 3.8;
            ctx.strokeStyle = `rgba(${color}, ${(0.24 + st.depth * 0.32).toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(0, -sz);
            ctx.lineTo(sz * 0.8, sz * 0.5);
            ctx.lineTo(-sz * 0.7, sz * 0.75);
            ctx.closePath();
            ctx.stroke();
            ctx.restore();
          } else if (engine === 'caustics') {
            ctx.strokeStyle = `rgba(${rgbB}, ${(0.2 + st.depth * 0.32).toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(drawX, drawY, st.size * 2.1, 0, Math.PI * 2);
            ctx.stroke();
          } else if (warp > 0.08) {
            const dx = st.x - cx;
            const dy = st.y - cy;
            const dist = Math.max(1, Math.hypot(dx, dy));
            const streak = warp * 58 * st.depth;
            ctx.strokeStyle = `rgba(${color}, ${(0.38 + warp * 0.5).toFixed(3)})`;
            ctx.lineWidth = 0.8 + st.depth * 1.1;
            ctx.beginPath();
            ctx.moveTo(drawX, drawY);
            ctx.lineTo(drawX - (dx / dist) * streak, drawY - (dy / dist) * streak);
            ctx.stroke();
          } else {
            ctx.fillStyle = `rgba(${color}, ${(twinkle * (0.45 + st.depth * 0.5)).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(drawX, drawY, st.size * (engine === 'biolum' ? 2.1 : 1), 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Constellation lines near cursor
        if (nearPts.length > 0 && p.active) {
          ctx.lineWidth = 0.8;
          for (const pt of nearPts) {
            ctx.strokeStyle = `rgba(${rgbB}, 0.28)`;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(pt.x, pt.y);
            ctx.stroke();
          }
        }
      }

      // 5. Lightning bolts for Storm Chamber
      if (engine === 'lightning' && motion) {
        if (now > nextBoltAt) {
          spawnLightning();
          nextBoltAt = now + 2200 + Math.random() * 3600;
        }
        for (let i = bolts.length - 1; i >= 0; i--) {
          const b = bolts[i];
          b.life -= dt;
          if (b.life <= 0) {
            bolts.splice(i, 1);
            continue;
          }
          ctx.strokeStyle = `rgba(224, 231, 255, ${(b.life / 0.42).toFixed(3)})`;
          ctx.lineWidth = 2.2;
          ctx.shadowBlur = 18;
          ctx.shadowColor = `rgba(${rgbA}, 0.9)`;
          ctx.beginPath();
          b.pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
          ctx.stroke();
          ctx.shadowBlur = 0;
        }
      }

      // 6. Occasional shooting meteor
      if (motion && !isLightBg && engine !== 'matrix-rain' && engine !== 'neon-rain') {
        if (now > nextMeteorAt) {
          meteors.push({
            x: Math.random() * width * 0.85,
            y: -20,
            vx: 520 + Math.random() * 240,
            vy: 260 + Math.random() * 140,
            len: 120 + Math.random() * 80,
            life: 0,
            maxLife: 0.95,
          });
          nextMeteorAt = now + 8000 + Math.random() * 5000;
        }
        for (let i = meteors.length - 1; i >= 0; i--) {
          const m = meteors[i];
          m.life += dt;
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          if (m.life >= m.maxLife) {
            meteors.splice(i, 1);
            continue;
          }
          const a = (1 - m.life / m.maxLife) * 0.85;
          const grad = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * 0.14, m.y - m.vy * 0.14);
          grad.addColorStop(0, `rgba(255,255,255,${a.toFixed(3)})`);
          grad.addColorStop(1, `rgba(${rgbB},0)`);
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(m.x, m.y);
          ctx.lineTo(m.x - m.vx * 0.14, m.y - m.vy * 0.14);
          ctx.stroke();
        }
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
      aria-hidden="true"
    />
  );
}
