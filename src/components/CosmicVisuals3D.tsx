import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Move3d, Radio, Sparkles, Waves } from 'lucide-react';
import {
  COPY,
  type CosmicThemeMode,
  type Language,
  type ProjectItem,
} from '../data/content';
import { getThemeMetaByMode, type Object3DId } from '../data/cosmetics';
import { ScrambleText } from './SpaceEffects';

function hexToRgbTuple(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '124, 58, 237';
  return `${parseInt(clean.slice(0, 2), 16)}, ${parseInt(clean.slice(2, 4), 16)}, ${parseInt(clean.slice(4, 6), 16)}`;
}

function getDynamicPalette(themeMode: CosmicThemeMode) {
  const meta = getThemeMetaByMode(themeMode);
  const [bgDeep, bgMid, accentA, accentB] = meta.previewPalette ?? [
    '#05060a',
    '#0c0a20',
    meta.accent,
    meta.secondaryAccent,
  ];
  const rgbA = hexToRgbTuple(accentA);
  const rgbB = hexToRgbTuple(accentB);
  const isLight = Boolean(meta.isLight);
  return {
    bgDeep,
    bgMid,
    accentA,
    accentB,
    rgbA,
    rgbB,
    isLight,
    haloA: `rgba(${rgbA}, 0.34)`,
    haloB: `rgba(${rgbB}, 0.14)`,
    nodeDot: isLight ? '24, 24, 27' : '240, 249, 255',
    ringFront: `rgba(${rgbA}, 0.62)`,
    ringBack: `rgba(${rgbB}, 0.28)`,
    satColors: [accentA, accentB, isLight ? '#b45309' : '#c084fc'] as [string, string, string],
  };
}

/* ============================================================
   1. INTERACTIVE 3D OBJECT ENGINE (10 DISTINCT MYSTERY OBJECTS)
   Supports drag-to-spin, hover-gravity, and click-triggered physics bursts.
   Used in BOTH Hero AND 3D Lab!
   ============================================================ */
interface TesseractProps {
  className?: string;
  motionEnabled: boolean;
  compact?: boolean;
  themeMode?: CosmicThemeMode;
  object3d?: Object3DId;
  forceDarkBg?: boolean;
}

export function Tesseract3DCanvas({
  className = '',
  motionEnabled,
  compact = false,
  themeMode = 'deep-space',
  object3d = 'tesseract',
  forceDarkBg = false,
}: TesseractProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef(themeMode);
  const objRef = useRef<Object3DId>(object3d);
  const stateRef = useRef({
    active: false,
    hover: false,
    lastX: 0,
    lastY: 0,
    rotX: 0.42,
    rotY: 0.62,
    vx: 0,
    vy: 0,
    pulse: 0,
    spinDir: 1,
    novaCount: 0,
    novaBurst: 0,
  });

  useEffect(() => {
    themeRef.current = themeMode;
  }, [themeMode]);

  useEffect(() => {
    objRef.current = object3d;
    stateRef.current.pulse = 0.85;
  }, [object3d]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Tesseract vertices & edges
    const verts4D: Array<[number, number, number, number]> = [];
    for (let i = 0; i < 16; i++) {
      verts4D.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1, i & 8 ? 1 : -1]);
    }
    const tessEdges: Array<[number, number]> = [];
    for (let i = 0; i < 16; i++) {
      for (let j = i + 1; j < 16; j++) {
        const xor = i ^ j;
        if (xor && (xor & (xor - 1)) === 0) tessEdges.push([i, j]);
      }
    }

    // Icosahedron vertices (golden ratio)
    const phi = (1 + Math.sqrt(5)) / 2;
    const rawIco: Array<[number, number, number]> = [
      [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
      [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
      [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1],
    ];
    const icoVerts = rawIco.map(([x, y, z]) => {
      const m = Math.hypot(x, y, z);
      return [x / m, y / m, z / m] as [number, number, number];
    });
    const icoEdges: Array<[number, number]> = [];
    for (let i = 0; i < icoVerts.length; i++) {
      for (let j = i + 1; j < icoVerts.length; j++) {
        const d = Math.hypot(
          icoVerts[i][0] - icoVerts[j][0],
          icoVerts[i][1] - icoVerts[j][1],
          icoVerts[i][2] - icoVerts[j][2]
        );
        if (d < 1.15) icoEdges.push([i, j]);
      }
    }

    // Octahedron
    const octVerts: Array<[number, number, number]> = [
      [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
    ];
    const octEdges: Array<[number, number]> = [
      [0, 2], [0, 3], [0, 4], [0, 5],
      [1, 2], [1, 3], [1, 4], [1, 5],
      [2, 4], [4, 3], [3, 5], [5, 2],
    ];

    // Prism cluster shards
    const shards = Array.from({ length: 14 }, (_, i) => ({
      angle: (i / 14) * Math.PI * 2,
      elev: (Math.random() - 0.5) * 1.15,
      dist: 0.72 + Math.random() * 0.52,
      sz: 12 + Math.random() * 14,
      speed: 0.4 + Math.random() * 0.65,
    }));

    // Supernova sparks
    const sparks = Array.from({ length: 90 }, () => ({
      ang: Math.random() * Math.PI * 2,
      elev: (Math.random() - 0.5) * Math.PI,
      r: 0.4 + Math.random() * 0.9,
      spd: 0.4 + Math.random() * 0.85,
      sz: 1.2 + Math.random() * 2.1,
    }));

    let width = 360;
    let height = 280;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const nextW = Math.max(120, Math.round(rect.width));
      const nextH = Math.max(120, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.floor(nextW * dpr);
      const targetH = Math.floor(nextH * dpr);
      if (canvas.width === targetW && canvas.height === targetH && width === nextW && height === nextH) {
        return;
      }
      width = nextW;
      height = nextH;
      canvas.width = targetW;
      canvas.height = targetH;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    let resizeRaf = 0;
    const ro = new ResizeObserver(() => {
      if (resizeRaf) window.cancelAnimationFrame(resizeRaf);
      resizeRaf = window.requestAnimationFrame(resize);
    });
    ro.observe(canvas);

    const proj3D = (x: number, y: number, z: number, cx: number, cy: number, scale: number, rX: number, rY: number) => {
      const cosY = Math.cos(rY);
      const sinY = Math.sin(rY);
      const cosX = Math.cos(rX);
      const sinX = Math.sin(rX);
      const x1 = x * cosY + z * sinY;
      const z1 = -x * sinY + z * cosY;
      const y2 = y * cosX - z1 * sinX;
      const z2 = y * sinX + z1 * cosX;
      const p = 3.5 / (3.5 - z2);
      return { x: cx + x1 * scale * p, y: cy + y2 * scale * p, z: z2, p };
    };

    let raf = 0;
    let t = 0;
    let last = performance.now();

    const draw = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const pal = getDynamicPalette(themeRef.current);
      const st = stateRef.current;
      const mode = objRef.current;

      if (motionEnabled) {
        const timeBoost = mode === 'astrolabe-time' ? 1 + st.pulse * 2.8 : 1;
        t += dt * st.spinDir * timeBoost;
        st.pulse = Math.max(0, st.pulse - dt * 1.15);
        st.novaBurst = Math.max(0, st.novaBurst - dt * 0.65);
        if (!st.active) {
          st.rotY += (0.36 * st.spinDir + st.vx) * dt;
          st.rotX += (0.14 + st.vy) * dt;
          st.vx *= 0.94;
          st.vy *= 0.94;
        }
      }

      ctx.clearRect(0, 0, width, height);
      const cx = width / 2;
      const cy = height / 2;
      const scale = Math.min(width, height) * (compact ? 0.34 : 0.38);

      // Ambient halo
      const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, scale * (1.85 + st.pulse * 0.45));
      halo.addColorStop(0, pal.haloA);
      halo.addColorStop(0.5, pal.haloB);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, scale * 2.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineCap = 'round';

      if (mode === 'tesseract') {
        const aXW = t * 0.65 + st.pulse * 1.1;
        const aZW = t * 0.42;
        const pts = verts4D.map(([vx, vy, vz, vw]) => {
          const x1 = vx * Math.cos(aXW) - vw * Math.sin(aXW);
          const w1 = vx * Math.sin(aXW) + vw * Math.cos(aXW);
          const z1 = vz * Math.cos(aZW) - w1 * Math.sin(aZW);
          const w2 = vz * Math.sin(aZW) + w1 * Math.cos(aZW);
          const p4 = 1.9 / (2.9 - w2);
          return proj3D(x1 * p4, vy * p4, z1 * p4, cx, cy, scale, st.rotX, st.rotY);
        });
        for (const [a, b] of tessEdges) {
          const norm = Math.max(0.2, Math.min(1, (pts[a].z + pts[b].z + 3) / 6));
          ctx.strokeStyle = norm > 0.52 ? `rgba(${pal.rgbA}, ${(0.3 + norm * 0.65).toFixed(3)})` : `rgba(${pal.rgbB}, ${(0.25 + norm * 0.55).toFixed(3)})`;
          ctx.lineWidth = 0.8 + norm * 1.5;
          ctx.beginPath();
          ctx.moveTo(pts[a].x, pts[a].y);
          ctx.lineTo(pts[b].x, pts[b].y);
          ctx.stroke();
        }
        for (const pt of pts) {
          const dotRgb = forceDarkBg || !pal.isLight ? '240, 249, 255' : '24, 24, 27';
          ctx.fillStyle = `rgba(${dotRgb}, 0.9)`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 1.8 * pt.p, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (mode === 'octahedron-lantern') {
        const exp = 1 + Math.sin(t * 2) * 0.08 + st.pulse * 0.25;
        const pts = octVerts.map(([x, y, z]) => proj3D(x * exp * 1.15, y * exp * 1.35, z * exp * 1.15, cx, cy, scale, st.rotX, st.rotY));
        // Inner breathing core fire
        const core = ctx.createRadialGradient(cx, cy, 2, cx, cy, scale * (0.55 + st.pulse * 0.45));
        core.addColorStop(0, '#ffffff');
        core.addColorStop(0.45, `rgba(${pal.rgbB}, 0.9)`);
        core.addColorStop(1, `rgba(${pal.rgbA}, 0)`);
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(cx, cy, scale * (0.55 + st.pulse * 0.45), 0, Math.PI * 2);
        ctx.fill();

        for (const [a, b] of octEdges) {
          ctx.strokeStyle = `rgba(${pal.rgbA}, 0.86)`;
          ctx.lineWidth = 1.9;
          ctx.beginPath();
          ctx.moveTo(pts[a].x, pts[a].y);
          ctx.lineTo(pts[b].x, pts[b].y);
          ctx.stroke();
        }
        for (const pt of pts) {
          ctx.fillStyle = pal.accentB;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (mode === 'icosahedron-core') {
        const shell = 1 + st.pulse * 0.55;
        const pts = icoVerts.map(([x, y, z]) => proj3D(x * shell * 1.12, y * shell * 1.12, z * shell * 1.12, cx, cy, scale, st.rotX, st.rotY));
        for (const [a, b] of icoEdges) {
          const depth = (pts[a].z + pts[b].z) * 0.5;
          const alpha = Math.max(0.22, Math.min(0.95, (depth + 1.5) / 3));
          ctx.strokeStyle = `rgba(${depth > 0 ? pal.rgbA : pal.rgbB}, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 1 + alpha * 1.2;
          ctx.beginPath();
          ctx.moveTo(pts[a].x, pts[a].y);
          ctx.lineTo(pts[b].x, pts[b].y);
          ctx.stroke();
        }
        // Inner counter-rotating octahedron
        const inner = octVerts.map(([x, y, z]) => proj3D(x * 0.58, y * 0.58, z * 0.58, cx, cy, scale, -st.rotX * 1.4, -st.rotY * 1.5));
        for (const [a, b] of octEdges) {
          ctx.strokeStyle = `rgba(${pal.rgbB}, 0.72)`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(inner[a].x, inner[a].y);
          ctx.lineTo(inner[b].x, inner[b].y);
          ctx.stroke();
        }
      } else if (mode === 'ring-satellite') {
        const planetR = scale * 0.54;
        const pg = ctx.createRadialGradient(cx - planetR * 0.3, cy - planetR * 0.3, 4, cx, cy, planetR);
        pg.addColorStop(0, '#ffffff');
        pg.addColorStop(0.35, pal.accentA);
        pg.addColorStop(1, '#0b1120');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(cx, cy, planetR, 0, Math.PI * 2);
        ctx.fill();

        const rings = [1.18, 1.52];
        rings.forEach((mul, idx) => {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate((idx === 0 ? 0.32 : -0.45) + st.rotY * 0.25);
          ctx.strokeStyle = idx === 0 ? pal.ringFront : pal.ringBack;
          ctx.lineWidth = idx === 0 ? 2.1 : 1.4;
          ctx.beginPath();
          ctx.ellipse(0, 0, scale * mul, scale * mul * 0.32, 0, 0, Math.PI * 2);
          ctx.stroke();
          // Orbiting moon
          const ma = t * (idx === 0 ? 1.4 : -1.05) + st.pulse * 2;
          const mx = Math.cos(ma) * scale * mul;
          const my = Math.sin(ma) * scale * mul * 0.32;
          ctx.fillStyle = idx === 0 ? '#ffffff' : pal.accentB;
          ctx.beginPath();
          ctx.arc(mx, my, idx === 0 ? 5.5 : 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
      } else if (mode === 'dna-helix') {
        const rungs = 16;
        for (let i = 0; i < rungs; i++) {
          const y = (i / (rungs - 1) - 0.5) * 2.1;
          const ang = i * 0.52 + t * 1.45 + st.rotY * 1.1;
          const p1 = proj3D(Math.cos(ang) * 0.65, y, Math.sin(ang) * 0.65, cx, cy, scale, st.rotX * 0.45, 0);
          const p2 = proj3D(-Math.cos(ang) * 0.65, y, -Math.sin(ang) * 0.65, cx, cy, scale, st.rotX * 0.45, 0);
          ctx.strokeStyle = `rgba(${pal.nodeDot}, 0.28)`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();

          ctx.fillStyle = `rgba(${pal.rgbA}, 0.92)`;
          ctx.beginPath();
          ctx.arc(p1.x, p1.y, 4.2 * p1.p, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = `rgba(${pal.rgbB}, 0.92)`;
          ctx.beginPath();
          ctx.arc(p2.x, p2.y, 4.2 * p2.p, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (mode === 'plasma-torus') {
        const segs = 28;
        const R = 0.88;
        const r = 0.34 + st.pulse * 0.14;
        for (let i = 0; i < segs; i++) {
          const u = (i / segs) * Math.PI * 2;
          ctx.beginPath();
          for (let j = 0; j <= 16; j++) {
            const v = (j / 16) * Math.PI * 2;
            const wave = Math.sin(u * 4 + t * 3.5) * 0.08 * (1 + st.pulse * 2);
            const x = (R + (r + wave) * Math.cos(v)) * Math.cos(u);
            const y = (r + wave) * Math.sin(v);
            const z = (R + (r + wave) * Math.cos(v)) * Math.sin(u);
            const pt = proj3D(x, y, z, cx, cy, scale, st.rotX, st.rotY);
            if (j === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          }
          ctx.strokeStyle = i % 2 === 0 ? `rgba(${pal.rgbA}, 0.65)` : `rgba(${pal.rgbB}, 0.55)`;
          ctx.lineWidth = 1.25;
          ctx.stroke();
        }
      } else if (mode === 'prism-cluster') {
        const scatter = st.pulse * 0.95;
        for (let i = 0; i < shards.length; i++) {
          const sh = shards[i];
          const a = sh.angle + t * sh.speed;
          const dist = sh.dist + scatter;
          const pt = proj3D(Math.cos(a) * dist, sh.elev * (1 + scatter * 0.6), Math.sin(a) * dist, cx, cy, scale, st.rotX, st.rotY);
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(t * 0.9 + i);
          const s = sh.sz * pt.p * 0.72;
          ctx.fillStyle = `rgba(${i % 2 === 0 ? pal.rgbA : pal.rgbB}, 0.34)`;
          ctx.strokeStyle = `rgba(${i % 2 === 0 ? pal.rgbA : pal.rgbB}, 0.92)`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.lineTo(s * 0.65, 0);
          ctx.lineTo(0, s);
          ctx.lineTo(-s * 0.65, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      } else if (mode === 'singularity-bh') {
        const pull = st.hover ? 0.78 : 1;
        // Swirling accretion disk rings
        for (let r = 0; r < 6; r++) {
          const rad = scale * (0.62 + r * 0.16) * pull;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(t * (0.35 - r * 0.04) + 0.18);
          ctx.strokeStyle = r < 2 ? '#fef08a' : r < 4 ? pal.accentA : pal.accentB;
          ctx.globalAlpha = Math.max(0.22, 0.85 - r * 0.11);
          ctx.lineWidth = r < 2 ? 2.4 : 1.3;
          ctx.beginPath();
          ctx.ellipse(0, 0, rad, rad * 0.28, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        ctx.globalAlpha = 1;
        // Event horizon void
        const vr = scale * 0.48;
        ctx.fillStyle = '#020203';
        ctx.beginPath();
        ctx.arc(cx, cy, vr, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (mode === 'astrolabe-time') {
        const radii = [1.22, 0.98, 0.74, 0.5];
        radii.forEach((mul, idx) => {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(t * (idx % 2 === 0 ? 0.6 : -0.85) * (1 + idx * 0.18) + st.rotY * 0.35);
          ctx.strokeStyle = idx % 2 === 0 ? '#eab308' : '#fef08a';
          ctx.lineWidth = idx === 0 ? 2 : 1.4;
          ctx.beginPath();
          ctx.ellipse(0, 0, scale * mul, scale * mul * (0.32 + idx * 0.18), idx * 0.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.arc(cx, cy, 6 + st.pulse * 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (objRef.current === 'burxk-monolith') {
        // Exclusive BURXK Sovereign Monolith: tall obsidian-gold obelisk + orbiting violet-gold royal halos
        const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, scale * (0.95 + st.pulse * 0.3));
        glow.addColorStop(0, 'rgba(251, 191, 36, 0.35)');
        glow.addColorStop(0.5, 'rgba(232, 121, 249, 0.16)');
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, scale * (0.95 + st.pulse * 0.3), 0, Math.PI * 2);
        ctx.fill();

        // Dual inclined royal halo rings
        for (let rIdx = 0; rIdx < 2; rIdx++) {
          ctx.beginPath();
          const ringR = 1.05 + rIdx * 0.32 + st.pulse * 0.18;
          for (let i = 0; i <= 48; i++) {
            const a = (i / 48) * Math.PI * 2 + t * (rIdx === 0 ? 1.0 : -0.7);
            const x = Math.cos(a) * ringR;
            const z = Math.sin(a) * ringR;
            const y = Math.sin(a * 2 + t) * 0.14 * (rIdx === 0 ? 1 : -1);
            const pt = proj3D(x, y, z, cx, cy, scale, st.rotX + (rIdx === 0 ? 0.5 : -0.45), st.rotY);
            if (i === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          }
          ctx.strokeStyle = rIdx === 0 ? '#fbbf24' : '#e879f9';
          ctx.lineWidth = rIdx === 0 ? 2 : 1.4;
          ctx.stroke();
        }

        // Tall obelisk prism vertices
        const top = [0, -1.25, 0];
        const bot = [0, 1.25, 0];
        const ring = [
          [0.34, -0.5, 0.34],
          [-0.34, -0.5, 0.34],
          [-0.34, -0.5, -0.34],
          [0.34, -0.5, -0.34],
          [0.44, 0.6, 0.44],
          [-0.44, 0.6, 0.44],
          [-0.44, 0.6, -0.44],
          [0.44, 0.6, -0.44],
        ];
        const pTop = proj3D(top[0], top[1], top[2], cx, cy, scale, st.rotX, st.rotY);
        const pBot = proj3D(bot[0], bot[1], bot[2], cx, cy, scale, st.rotX, st.rotY);
        const pRing = ring.map((v) => proj3D(v[0], v[1], v[2], cx, cy, scale, st.rotX, st.rotY));

        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          const next = (i + 1) % 4;
          ctx.moveTo(pTop.x, pTop.y);
          ctx.lineTo(pRing[i].x, pRing[i].y);
          ctx.moveTo(pRing[i].x, pRing[i].y);
          ctx.lineTo(pRing[next].x, pRing[next].y);
          ctx.moveTo(pRing[i].x, pRing[i].y);
          ctx.lineTo(pRing[i + 4].x, pRing[i + 4].y);
          ctx.moveTo(pRing[i + 4].x, pRing[i + 4].y);
          ctx.lineTo(pRing[next + 4].x, pRing[next + 4].y);
          ctx.moveTo(pRing[i + 4].x, pRing[i + 4].y);
          ctx.lineTo(pBot.x, pBot.y);
        }
        ctx.stroke();

        // Core sovereign gem
        ctx.fillStyle = st.pulse > 0.2 ? '#ffffff' : '#fbbf24';
        ctx.beginPath();
        ctx.arc(cx, cy, 6 + st.pulse * 6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // hyper-supernova
        const burst = 1 + st.novaBurst * 1.4 + st.pulse * 0.35;
        const core = ctx.createRadialGradient(cx, cy, 2, cx, cy, scale * 0.52 * burst);
        core.addColorStop(0, '#ffffff');
        core.addColorStop(0.4, '#fbbf24');
        core.addColorStop(1, 'rgba(244,63,94,0)');
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(cx, cy, scale * 0.52 * burst, 0, Math.PI * 2);
        ctx.fill();

        for (let i = 0; i < sparks.length; i++) {
          const sp = sparks[i];
          const a = sp.ang + t * sp.spd * 0.65;
          const dist = sp.r * burst * (0.75 + Math.sin(t * 2 + i) * 0.18);
          const x = Math.cos(a) * Math.cos(sp.elev) * dist;
          const y = Math.sin(sp.elev) * dist;
          const z = Math.sin(a) * Math.cos(sp.elev) * dist;
          const pt = proj3D(x, y, z, cx, cy, scale, st.rotX, st.rotY);
          ctx.fillStyle = i % 3 === 0 ? '#fef08a' : i % 3 === 1 ? pal.accentA : pal.accentB;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, sp.sz * pt.p, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      ro.disconnect();
    };
  }, [motionEnabled, compact, forceDarkBg]);

  return (
    <canvas
      ref={canvasRef}
      className={`h-full w-full touch-none cursor-grab active:cursor-grabbing ${className}`}
      onPointerEnter={() => {
        stateRef.current.hover = true;
      }}
      onPointerLeave={() => {
        stateRef.current.hover = false;
      }}
      onPointerDown={(e) => {
        stateRef.current.active = true;
        stateRef.current.lastX = e.clientX;
        stateRef.current.lastY = e.clientY;
        stateRef.current.pulse = 1;
        if (objRef.current === 'dna-helix') {
          stateRef.current.spinDir *= -1;
        }
        if (objRef.current === 'hyper-supernova') {
          stateRef.current.novaCount += 1;
          if (stateRef.current.novaCount >= 3) {
            stateRef.current.novaBurst = 1.1;
            stateRef.current.novaCount = 0;
          }
        }
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!stateRef.current.active) return;
        const dx = e.clientX - stateRef.current.lastX;
        const dy = e.clientY - stateRef.current.lastY;
        stateRef.current.lastX = e.clientX;
        stateRef.current.lastY = e.clientY;
        stateRef.current.rotY += dx * 0.012;
        stateRef.current.rotX += dy * 0.012;
        stateRef.current.vx = dx * 0.14;
        stateRef.current.vy = dy * 0.14;
      }}
      onPointerUp={(e) => {
        stateRef.current.active = false;
        e.currentTarget.releasePointerCapture(e.pointerId);
      }}
      onPointerCancel={() => {
        stateRef.current.active = false;
      }}
    />
  );
}

/* ============================================================
   2. INTERACTIVE 3D COSMIC GRAVITY RING & ORBITAL SATELLITES
   ============================================================ */
interface OrbitalProps {
  motionEnabled: boolean;
  projects: ProjectItem[];
  onSelectProject: (project: ProjectItem) => void;
  themeMode?: CosmicThemeMode;
}

export function OrbitalGravity3DCanvas({
  motionEnabled,
  projects,
  onSelectProject,
  themeMode = 'deep-space',
}: OrbitalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef(themeMode);
  const pointerRef = useRef({ tiltX: 0.42, tiltY: 0, hoverId: '' });
  const nodePositionsRef = useRef<Array<{ x: number; y: number; r: number; project?: ProjectItem }>>([]);

  useEffect(() => {
    themeRef.current = themeMode;
  }, [themeMode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const ringParticles = Array.from({ length: 110 }, () => ({
      angle: Math.random() * Math.PI * 2,
      radius: 0.85 + Math.random() * 0.58,
      speed: 0.28 + Math.random() * 0.25,
      size: 0.7 + Math.random() * 1.4,
      slot: Math.random() > 0.45 ? 0 : 1,
    }));

    let width = 360;
    let height = 280;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const nextW = Math.max(120, Math.round(rect.width));
      const nextH = Math.max(120, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.floor(nextW * dpr);
      const targetH = Math.floor(nextH * dpr);
      if (canvas.width === targetW && canvas.height === targetH && width === nextW && height === nextH) {
        return;
      }
      width = nextW;
      height = nextH;
      canvas.width = targetW;
      canvas.height = targetH;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    let resizeRaf = 0;
    const ro = new ResizeObserver(() => {
      if (resizeRaf) window.cancelAnimationFrame(resizeRaf);
      resizeRaf = window.requestAnimationFrame(resize);
    });
    ro.observe(canvas);

    let rafId = 0;
    let t = 0;
    let last = performance.now();

    const draw = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (motionEnabled) t += dt;
      const pal = getDynamicPalette(themeRef.current);

      ctx.clearRect(0, 0, width, height);
      const cx = width / 2;
      const cy = height / 2;
      const baseR = Math.min(width, height) * 0.22;
      const tilt = pointerRef.current.tiltX;
      const rot = pointerRef.current.tiltY * 0.25 - 0.22;

      const satDefs = projects.slice(0, 3).map((project, i) => ({
        label: project.title,
        color: pal.satColors[i % 3],
        orbit: 1 + i * 0.24,
        speed: 0.54 - i * 0.12,
        phase: 0.4 + i * 2.1,
        project,
      }));

      const satPositions = satDefs.map((sat) => {
        const ang = sat.phase + t * sat.speed;
        const rx = baseR * sat.orbit * 1.45;
        const ry = rx * Math.abs(Math.sin(tilt));
        const lx = Math.cos(ang) * rx;
        const ly = Math.sin(ang) * ry;
        return {
          ...sat,
          x: cx + lx * Math.cos(rot) - ly * Math.sin(rot),
          y: cy + lx * Math.sin(rot) + ly * Math.cos(rot),
          depth: Math.sin(ang),
        };
      });

      nodePositionsRef.current = satPositions.map((s) => ({
        x: s.x,
        y: s.y,
        r: 18,
        project: s.project,
      }));

      // Orbits
      for (const s of satDefs) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.strokeStyle = pal.ringFront;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.ellipse(0, 0, baseR * s.orbit * 1.45, baseR * s.orbit * 1.45 * Math.abs(Math.sin(tilt)), 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Ring dust
      for (const p of ringParticles) {
        const ang = p.angle + t * p.speed;
        const rx = baseR * p.radius * 1.45;
        const ry = rx * Math.abs(Math.sin(tilt));
        const lx = Math.cos(ang) * rx;
        const ly = Math.sin(ang) * ry;
        const px = cx + lx * Math.cos(rot) - ly * Math.sin(rot);
        const py = cy + lx * Math.sin(rot) + ly * Math.cos(rot);
        ctx.fillStyle = `rgba(${p.slot === 0 ? pal.rgbA : pal.rgbB}, 0.52)`;
        ctx.beginPath();
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // Core sphere
      const sg = ctx.createRadialGradient(cx - baseR * 0.25, cy - baseR * 0.25, 3, cx, cy, baseR * 0.82);
      sg.addColorStop(0, '#ffffff');
      sg.addColorStop(0.32, pal.accentA);
      sg.addColorStop(1, pal.bgDeep);
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * 0.82, 0, Math.PI * 2);
      ctx.fill();

      // Satellites
      for (const s of satPositions) {
        const rad = pointerRef.current.hoverId === s.project.id ? 7.5 : 5.8;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, rad, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = '500 10.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = pal.isLight ? 'rgba(24,24,27,0.9)' : 'rgba(226,232,240,0.92)';
        const label = s.label.length > 15 ? `${s.label.slice(0, 14)}…` : s.label;
        ctx.fillText(label, s.x, s.y - 12);
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      ro.disconnect();
    };
  }, [motionEnabled, projects]);

  return (
    <canvas
      ref={canvasRef}
      className="h-full w-full cursor-pointer"
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        pointerRef.current.tiltX = 0.25 + (ny + 0.5) * 0.65;
        pointerRef.current.tiltY = nx * 1.4;
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        const hit = nodePositionsRef.current.find((n) => Math.hypot(n.x - px, n.y - py) < n.r);
        pointerRef.current.hoverId = hit?.project?.id ?? '';
      }}
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        const hit = nodePositionsRef.current.find((n) => Math.hypot(n.x - px, n.y - py) < n.r + 6);
        if (hit?.project) onSelectProject(hit.project);
      }}
    />
  );
}

/* ============================================================
   3. INTERACTIVE HOLOGRAPHIC 3D WAVE MATRIX
   ============================================================ */
export function HoloWave3DCanvas({
  motionEnabled,
  themeMode = 'deep-space',
}: {
  motionEnabled: boolean;
  themeMode?: CosmicThemeMode;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef(themeMode);
  const pointerRef = useRef({ nx: 0.5, ny: 0.5, active: false, pulse: 0, px: 0.5, py: 0.5 });

  useEffect(() => {
    themeRef.current = themeMode;
  }, [themeMode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cols = 18;
    const rows = 13;
    let width = 360;
    let height = 280;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const nextW = Math.max(120, Math.round(rect.width));
      const nextH = Math.max(120, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.floor(nextW * dpr);
      const targetH = Math.floor(nextH * dpr);
      if (canvas.width === targetW && canvas.height === targetH && width === nextW && height === nextH) {
        return;
      }
      width = nextW;
      height = nextH;
      canvas.width = targetW;
      canvas.height = targetH;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    let resizeRaf = 0;
    const ro = new ResizeObserver(() => {
      if (resizeRaf) window.cancelAnimationFrame(resizeRaf);
      resizeRaf = window.requestAnimationFrame(resize);
    });
    ro.observe(canvas);

    let rafId = 0;
    let t = 0;
    let last = performance.now();

    const draw = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (motionEnabled) {
        t += dt;
        pointerRef.current.pulse = Math.max(0, pointerRef.current.pulse - dt * 1.4);
      }
      const pal = getDynamicPalette(themeRef.current);

      ctx.clearRect(0, 0, width, height);
      const cx = width / 2;
      const horizonY = height * 0.24;

      const grid: Array<Array<{ x: number; y: number; h: number; depth: number }>> = [];
      for (let r = 0; r < rows; r++) {
        const rowArr: Array<{ x: number; y: number; h: number; depth: number }> = [];
        const depthNorm = r / (rows - 1);
        const persp = 0.36 + depthNorm * 1.05;
        const baseY = horizonY + depthNorm * depthNorm * (height * 0.68) + depthNorm * 16;

        for (let c = 0; c < cols; c++) {
          const xNorm = c / (cols - 1) - 0.5;
          const distCursor = Math.hypot(c / (cols - 1) - pointerRef.current.nx, depthNorm - pointerRef.current.ny);
          const cursorWave = pointerRef.current.active
            ? Math.sin(distCursor * 18 - t * 8) * Math.exp(-distCursor * 4.5) * 26
            : 0;
          const clickRipple =
            pointerRef.current.pulse > 0
              ? Math.sin(Math.hypot(c / (cols - 1) - pointerRef.current.px, depthNorm - pointerRef.current.py) * 22 - (1 - pointerRef.current.pulse) * 14) *
                pointerRef.current.pulse *
                30
              : 0;

          const waveH =
            Math.sin(c * 0.52 + t * 1.9) * Math.cos(r * 0.45 - t * 1.4) * 18 +
            Math.sin((c + r) * 0.35 - t * 2.2) * 8 +
            cursorWave +
            clickRipple;

          rowArr.push({
            x: cx + xNorm * width * 1.02 * persp,
            y: baseY - waveH * persp * 0.72,
            h: waveH,
            depth: depthNorm,
          });
        }
        grid.push(rowArr);
      }

      for (let r = 0; r < rows; r++) {
        const depth = r / (rows - 1);
        ctx.beginPath();
        for (let c = 0; c < cols; c++) {
          const pt = grid[r][c];
          if (c === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        const g = ctx.createLinearGradient(0, horizonY, width, height);
        g.addColorStop(0, `rgba(${pal.rgbA}, ${(0.14 + depth * 0.55).toFixed(3)})`);
        g.addColorStop(1, `rgba(${pal.rgbB}, ${(0.14 + depth * 0.55).toFixed(3)})`);
        ctx.strokeStyle = g;
        ctx.lineWidth = 0.75 + depth * 0.9;
        ctx.stroke();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      ro.disconnect();
    };
  }, [motionEnabled]);

  return (
    <canvas
      ref={canvasRef}
      className="h-full w-full cursor-crosshair"
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        pointerRef.current.nx = (e.clientX - rect.left) / rect.width;
        pointerRef.current.ny = (e.clientY - rect.top) / rect.height;
        pointerRef.current.active = true;
      }}
      onPointerLeave={() => {
        pointerRef.current.active = false;
      }}
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        pointerRef.current.px = (e.clientX - rect.left) / rect.width;
        pointerRef.current.py = (e.clientY - rect.top) / rect.height;
        pointerRef.current.pulse = 1;
      }}
    />
  );
}

/* ============================================================
   3D VISUAL LAB SECTION WRAPPER
   Shows the EQUIPPED 3D Mystery Object in Card 1!
   ============================================================ */
interface CosmicLabSectionProps {
  lang: Language;
  motionEnabled: boolean;
  glowStrength: number;
  themeMode: CosmicThemeMode;
  object3d?: Object3DId;
  object3dName?: string;
  object3dInteraction?: string;
  projects: ProjectItem[];
  onSelectProject: (project: ProjectItem) => void;
  onOpenMarketplace?: () => void;
}

export function CosmicLabSection({
  lang,
  motionEnabled,
  glowStrength,
  themeMode,
  object3d = 'tesseract',
  object3dName,
  object3dInteraction,
  projects,
  onSelectProject,
  onOpenMarketplace,
}: CosmicLabSectionProps) {
  const t = COPY[lang].lab;
  const [activeSpotlight, setActiveSpotlight] = useState<string | null>(null);
  const isLightTheme = Boolean(getThemeMetaByMode(themeMode).isLight);
  const stageClass = isLightTheme
    ? 'relative z-10 h-64 w-full border-b border-stone-900/12 bg-[#f3ecdc]/85'
    : 'relative z-10 h-64 w-full border-b border-white/[0.06] bg-black/30';
  const badgeClass = isLightTheme
    ? 'pointer-events-none absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full border border-stone-900/15 bg-white/88 px-2.5 py-1 font-mono text-[10px] text-stone-800 backdrop-blur-md shadow-sm'
    : 'pointer-events-none absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/50 px-2.5 py-1 font-mono text-[10px] text-slate-200 backdrop-blur-md';

  const handleMove = (e: MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const angleDeg =
      (Math.atan2(y / rect.height - 0.5, x / rect.width - 0.5) * 180) / Math.PI + 180;
    e.currentTarget.style.setProperty('--mouse-x', `${x}px`);
    e.currentTarget.style.setProperty('--mouse-y', `${y}px`);
    e.currentTarget.style.setProperty('--mouse-angle', `${angleDeg.toFixed(1)}deg`);
  };

  return (
    <section id="lab" className="mx-auto max-w-6xl px-5 py-20 sm:px-6 sm:py-24 lg:px-8">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 font-mono text-xs font-medium tracking-[0.12em]" style={{ color: 'var(--accent-c)' }}>
            {t.kicker}
          </p>
          <h2 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            <ScrambleText text={t.title} />
          </h2>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-slate-400 sm:text-[15px]">
            {t.subtitle}
          </p>
        </div>
        {onOpenMarketplace && (
          <button
            type="button"
            onClick={onOpenMarketplace}
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/[0.1] cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--accent-c)' }} aria-hidden="true" />
            <span>{lang === 'tr' ? '3D Nesne Değiştir' : 'Swap 3D Object'}</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* 3D Showpiece 1: Equipped Mystery 3D Object */}
        <article
          onMouseMove={handleMove}
          onMouseEnter={() => setActiveSpotlight('tesseract')}
          onMouseLeave={() => setActiveSpotlight(null)}
          style={{ ['--glow-strength' as string]: glowStrength }}
          className="glass-spotlight flex flex-col rounded-2xl overflow-hidden"
        >
          <div className={stageClass}>
            <Tesseract3DCanvas
              motionEnabled={motionEnabled}
              compact
              themeMode={themeMode}
              object3d={object3d}
            />
            <span className={badgeClass}>
              <Move3d className="h-3 w-3" style={{ color: 'var(--accent-c)' }} aria-hidden="true" />
              <span>{object3dInteraction ?? t.dragHint}</span>
            </span>
          </div>
          <div className="relative z-10 p-5">
            <h3 className="font-display text-lg font-semibold text-white">
              {object3dName ?? t.items[0].title}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              {t.items[0].subtitle}
            </p>
          </div>
          {activeSpotlight === 'tesseract' && (
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-px"
              style={{ background: 'linear-gradient(90deg, transparent, var(--accent-a), transparent)' }}
            />
          )}
        </article>

        {/* 3D Showpiece 2: Cosmic Gravity Ring */}
        <article
          onMouseMove={handleMove}
          onMouseEnter={() => setActiveSpotlight('orbital')}
          onMouseLeave={() => setActiveSpotlight(null)}
          style={{ ['--glow-strength' as string]: glowStrength }}
          className="glass-spotlight flex flex-col rounded-2xl overflow-hidden"
        >
          <div className={stageClass}>
            <OrbitalGravity3DCanvas
              motionEnabled={motionEnabled}
              projects={projects}
              onSelectProject={onSelectProject}
              themeMode={themeMode}
            />
            <span className={badgeClass}>
              <Radio className="h-3 w-3" style={{ color: 'var(--accent-a)' }} aria-hidden="true" />
              <span>{t.clickHint}</span>
            </span>
          </div>
          <div className="relative z-10 p-5">
            <h3 className="font-display text-lg font-semibold text-white">
              {t.items[1].title}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              {t.items[1].subtitle}
            </p>
          </div>
          {activeSpotlight === 'orbital' && (
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-px"
              style={{ background: 'linear-gradient(90deg, transparent, var(--accent-c), transparent)' }}
            />
          )}
        </article>

        {/* 3D Showpiece 3: Holographic 3D Wave Matrix */}
        <article
          onMouseMove={handleMove}
          onMouseEnter={() => setActiveSpotlight('wave')}
          onMouseLeave={() => setActiveSpotlight(null)}
          style={{ ['--glow-strength' as string]: glowStrength }}
          className="glass-spotlight flex flex-col rounded-2xl overflow-hidden"
        >
          <div className={stageClass}>
            <HoloWave3DCanvas motionEnabled={motionEnabled} themeMode={themeMode} />
            <span className={badgeClass}>
              <Waves className="h-3 w-3" style={{ color: 'var(--accent-b)' }} aria-hidden="true" />
              <span>{t.hoverHint}</span>
            </span>
          </div>
          <div className="relative z-10 p-5">
            <h3 className="font-display text-lg font-semibold text-white">
              {t.items[2].title}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              {t.items[2].subtitle}
            </p>
          </div>
          {activeSpotlight === 'wave' && (
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-px"
              style={{ background: 'linear-gradient(90deg, transparent, var(--accent-b), transparent)' }}
            />
          )}
        </article>
      </div>
    </section>
  );
}
