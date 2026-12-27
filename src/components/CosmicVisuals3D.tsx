import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Move3d, Radio, Waves } from 'lucide-react';
import {
  COPY,
  type CosmicThemeMode,
  type Language,
  type ProjectItem,
} from '../data/content';
import { ScrambleText } from './SpaceEffects';

/* ============================================================
   1. INTERACTIVE 4D -> 3D QUANTUM TESSERACT HYPERCUBE
   Real-time 4D rotation (XW, YZ, ZW planes) + perspective projection
   ============================================================ */
interface TesseractProps {
  className?: string;
  motionEnabled: boolean;
  compact?: boolean;
  themeMode?: CosmicThemeMode;
}

export function Tesseract3DCanvas({
  className = '',
  motionEnabled,
  compact = false,
  themeMode = 'deep-space',
}: TesseractProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef(themeMode);
  const dragRef = useRef({
    active: false,
    lastX: 0,
    lastY: 0,
    rotX: 0.45,
    rotY: 0.6,
    vx: 0,
    vy: 0,
  });

  useEffect(() => {
    themeRef.current = themeMode;
  }, [themeMode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const vertices4D: Array<[number, number, number, number]> = [];
    for (let i = 0; i < 16; i++) {
      vertices4D.push([
        i & 1 ? 1 : -1,
        i & 2 ? 1 : -1,
        i & 4 ? 1 : -1,
        i & 8 ? 1 : -1,
      ]);
    }

    const edges: Array<[number, number]> = [];
    for (let i = 0; i < 16; i++) {
      for (let j = i + 1; j < 16; j++) {
        const xor = i ^ j;
        if (xor && (xor & (xor - 1)) === 0) {
          edges.push([i, j]);
        }
      }
    }

    const orbiters = Array.from({ length: 28 }, (_, idx) => ({
      angle: (idx / 28) * Math.PI * 2,
      radius: 1.55 + Math.random() * 0.55,
      tilt: (Math.random() - 0.5) * Math.PI,
      speed: 0.45 + Math.random() * 0.55,
      size: 1.2 + Math.random() * 1.4,
    }));

    let width = 360;
    let height = 280;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(120, rect.width);
      height = Math.max(120, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let rafId = 0;
    let t = 0;
    let last = performance.now();

    const draw = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const isNova = themeRef.current === 'supernova';

      if (motionEnabled) {
        t += dt;
        if (!dragRef.current.active) {
          dragRef.current.rotY += (0.34 + dragRef.current.vx) * dt;
          dragRef.current.rotX += (0.14 + dragRef.current.vy) * dt;
          dragRef.current.vx *= 0.94;
          dragRef.current.vy *= 0.94;
        }
      }

      ctx.clearRect(0, 0, width, height);
      const cx = width / 2;
      const cy = height / 2;
      const scale = Math.min(width, height) * (compact ? 0.34 : 0.36);

      const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, scale * 1.9);
      halo.addColorStop(
        0,
        isNova ? 'rgba(234, 88, 12, 0.34)' : 'rgba(124, 58, 237, 0.32)'
      );
      halo.addColorStop(
        0.45,
        isNova ? 'rgba(220, 38, 38, 0.16)' : 'rgba(37, 99, 235, 0.14)'
      );
      halo.addColorStop(1, 'rgba(5, 6, 10, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, scale * 1.9, 0, Math.PI * 2);
      ctx.fill();

      const aXW = t * 0.62;
      const aZW = t * 0.41;
      const rX = dragRef.current.rotX;
      const rY = dragRef.current.rotY;

      const cosXW = Math.cos(aXW);
      const sinXW = Math.sin(aXW);
      const cosZW = Math.cos(aZW);
      const sinZW = Math.sin(aZW);
      const cosRX = Math.cos(rX);
      const sinRX = Math.sin(rX);
      const cosRY = Math.cos(rY);
      const sinRY = Math.sin(rY);

      const projected = vertices4D.map(([vx, vy, vz, vw]) => {
        const x1 = vx * cosXW - vw * sinXW;
        const w1 = vx * sinXW + vw * cosXW;
        const z1 = vz * cosZW - w1 * sinZW;
        const w2 = vz * sinZW + w1 * cosZW;

        const d4 = 2.9;
        const p4 = 1 / (d4 - w2);
        const x3 = x1 * p4 * 1.95;
        const y3 = vy * p4 * 1.95;
        const z3 = z1 * p4 * 1.95;

        const xRot = x3 * cosRY + z3 * sinRY;
        const zRot = -x3 * sinRY + z3 * cosRY;
        const yRot = y3 * cosRX - zRot * sinRX;
        const zFinal = y3 * sinRX + zRot * cosRX;

        const d3 = 3.6;
        const p3 = d3 / (d3 - zFinal);
        return {
          x: cx + xRot * scale * p3,
          y: cy + yRot * scale * p3,
          z: zFinal,
          w: w2,
          p: p3,
        };
      });

      for (const orb of orbiters) {
        const ang = orb.angle + t * orb.speed;
        const ox = Math.cos(ang) * orb.radius;
        const oz = Math.sin(ang) * orb.radius;
        const oy = Math.sin(ang * 2 + orb.tilt) * 0.45;
        const p3 = 3.6 / (3.6 - oz);
        const px = cx + ox * scale * 0.72 * p3;
        const py = cy + oy * scale * 0.72 * p3;
        const alpha = Math.max(0.12, Math.min(0.85, (oz + 2) / 3.8));
        ctx.fillStyle = isNova
          ? `rgba(${oz > 0 ? '251, 191, 36' : '248, 113, 113'}, ${alpha.toFixed(3)})`
          : `rgba(${oz > 0 ? '167, 139, 250' : '56, 189, 248'}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, orb.size * p3, 0, Math.PI * 2);
        ctx.fill();
      }

      const sortedEdges = edges
        .map(([a, b]) => ({
          a: projected[a],
          b: projected[b],
          depth: (projected[a].z + projected[b].z) / 2,
          wAvg: (projected[a].w + projected[b].w) / 2,
        }))
        .sort((e1, e2) => e1.depth - e2.depth);

      ctx.lineCap = 'round';
      for (const e of sortedEdges) {
        const norm = Math.max(0.2, Math.min(1, (e.depth + 1.6) / 3.2));
        const grad = ctx.createLinearGradient(e.a.x, e.a.y, e.b.x, e.b.y);
        if (isNova) {
          if (e.wAvg > 0) {
            grad.addColorStop(0, `rgba(251, 191, 36, ${(0.28 + norm * 0.7).toFixed(3)})`);
            grad.addColorStop(1, `rgba(249, 115, 22, ${(0.22 + norm * 0.7).toFixed(3)})`);
          } else {
            grad.addColorStop(0, `rgba(220, 38, 38, ${(0.24 + norm * 0.65).toFixed(3)})`);
            grad.addColorStop(1, `rgba(234, 88, 12, ${(0.2 + norm * 0.62).toFixed(3)})`);
          }
        } else if (e.wAvg > 0) {
          grad.addColorStop(0, `rgba(167, 139, 250, ${(0.25 + norm * 0.72).toFixed(3)})`);
          grad.addColorStop(1, `rgba(56, 189, 248, ${(0.2 + norm * 0.7).toFixed(3)})`);
        } else {
          grad.addColorStop(0, `rgba(124, 58, 237, ${(0.22 + norm * 0.65).toFixed(3)})`);
          grad.addColorStop(1, `rgba(37, 99, 235, ${(0.2 + norm * 0.62).toFixed(3)})`);
        }
        ctx.strokeStyle = grad;
        ctx.lineWidth = 0.8 + norm * 1.45;
        ctx.beginPath();
        ctx.moveTo(e.a.x, e.a.y);
        ctx.lineTo(e.b.x, e.b.y);
        ctx.stroke();
      }

      for (const pt of projected) {
        const norm = Math.max(0.2, Math.min(1, (pt.z + 1.6) / 3.2));
        ctx.fillStyle = isNova
          ? `rgba(254, 243, 199, ${(0.42 + norm * 0.58).toFixed(3)})`
          : `rgba(224, 242, 254, ${(0.4 + norm * 0.6).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 1.4 + norm * 2.1, 0, Math.PI * 2);
        ctx.fill();

        const glow = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, 9 * norm);
        glow.addColorStop(
          0,
          isNova
            ? `rgba(251, 146, 60, ${(norm * 0.6).toFixed(3)})`
            : `rgba(167, 139, 250, ${(norm * 0.55).toFixed(3)})`
        );
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 9 * norm, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [motionEnabled, compact]);

  return (
    <canvas
      ref={canvasRef}
      className={`h-full w-full touch-none cursor-grab active:cursor-grabbing ${className}`}
      onPointerDown={(e) => {
        dragRef.current.active = true;
        dragRef.current.lastX = e.clientX;
        dragRef.current.lastY = e.clientY;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!dragRef.current.active) return;
        const dx = e.clientX - dragRef.current.lastX;
        const dy = e.clientY - dragRef.current.lastY;
        dragRef.current.lastX = e.clientX;
        dragRef.current.lastY = e.clientY;
        dragRef.current.rotY += dx * 0.01;
        dragRef.current.rotX += dy * 0.01;
        dragRef.current.vx = dx * 0.14;
        dragRef.current.vy = dy * 0.14;
      }}
      onPointerUp={(e) => {
        dragRef.current.active = false;
        e.currentTarget.releasePointerCapture(e.pointerId);
      }}
      onPointerCancel={() => {
        dragRef.current.active = false;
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

    const ringParticles = Array.from({ length: 130 }, () => ({
      angle: Math.random() * Math.PI * 2,
      radius: 0.85 + Math.random() * 0.58,
      speed: (0.28 + Math.random() * 0.25) * (Math.random() > 0.2 ? 1 : 0.7),
      size: 0.7 + Math.random() * 1.4,
      slot: Math.random() > 0.45 ? 0 : 1,
    }));

    let width = 360;
    let height = 280;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(120, rect.width);
      height = Math.max(120, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let rafId = 0;
    let t = 0;
    let last = performance.now();

    const drawRingHalf = (
      cx: number,
      cy: number,
      rx: number,
      tilt: number,
      rot: number,
      front: boolean,
      isNova: boolean
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(
        0,
        0,
        rx,
        rx * Math.abs(Math.sin(tilt)),
        0,
        front ? 0 : Math.PI,
        front ? Math.PI : Math.PI * 2
      );
      ctx.strokeStyle = isNova
        ? front
          ? 'rgba(251, 146, 60, 0.6)'
          : 'rgba(248, 113, 113, 0.26)'
        : front
        ? 'rgba(139, 92, 246, 0.55)'
        : 'rgba(56, 189, 248, 0.24)';
      ctx.lineWidth = front ? 1.5 : 1;
      ctx.stroke();
      ctx.restore();
    };

    const draw = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (motionEnabled) t += dt;
      const isNova = themeRef.current === 'supernova';

      ctx.clearRect(0, 0, width, height);
      const cx = width / 2;
      const cy = height / 2;
      const baseR = Math.min(width, height) * 0.22;
      const tilt = pointerRef.current.tiltX;
      const rot = pointerRef.current.tiltY * 0.25 - 0.22;

      const satDefs = [
        {
          label: projects[0]?.title ?? 'Games',
          color: isNova ? '#fb7185' : '#818cf8',
          orbit: 1.0,
          speed: 0.55,
          phase: 0.4,
          project: projects[0],
        },
        {
          label: projects[1]?.title ?? 'Desktop',
          color: isNova ? '#fb923c' : '#a78bfa',
          orbit: 1.24,
          speed: 0.39,
          phase: 2.5,
          project: projects[1],
        },
        {
          label: projects[2]?.title ?? 'AI',
          color: isNova ? '#fbbf24' : '#38bdf8',
          orbit: 1.44,
          speed: 0.31,
          phase: 4.6,
          project: projects[2],
        },
      ];

      const satPositions = satDefs.map((sat) => {
        const ang = sat.phase + t * sat.speed;
        const rx = baseR * sat.orbit * 1.45;
        const ry = rx * Math.abs(Math.sin(tilt));
        const localX = Math.cos(ang) * rx;
        const localY = Math.sin(ang) * ry;
        const cosR = Math.cos(rot);
        const sinR = Math.sin(rot);
        return {
          ...sat,
          x: cx + localX * cosR - localY * sinR,
          y: cy + localX * sinR + localY * cosR,
          depth: Math.sin(ang),
        };
      });

      nodePositionsRef.current = satPositions.map((s) => ({
        x: s.x,
        y: s.y,
        r: 18,
        project: s.project,
      }));

      for (const s of satDefs) {
        drawRingHalf(cx, cy, baseR * s.orbit * 1.45, tilt, rot, false, isNova);
      }

      for (const p of ringParticles) {
        const ang = p.angle + t * p.speed;
        if (Math.sin(ang) >= 0) continue;
        const rx = baseR * p.radius * 1.45;
        const ry = rx * Math.abs(Math.sin(tilt));
        const lx = Math.cos(ang) * rx;
        const ly = Math.sin(ang) * ry;
        const px = cx + lx * Math.cos(rot) - ly * Math.sin(rot);
        const py = cy + lx * Math.sin(rot) + ly * Math.cos(rot);
        const rgb = isNova
          ? p.slot === 0
            ? '251, 146, 60'
            : '248, 113, 113'
          : p.slot === 0
          ? '167, 139, 250'
          : '56, 189, 248';
        ctx.fillStyle = `rgba(${rgb}, 0.28)`;
        ctx.beginPath();
        ctx.arc(px, py, p.size * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const s of satPositions.filter((item) => item.depth < 0)) {
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      const coreGlow = ctx.createRadialGradient(cx, cy, 4, cx, cy, baseR * 1.85);
      coreGlow.addColorStop(
        0,
        isNova ? 'rgba(251, 146, 60, 0.78)' : 'rgba(167, 139, 250, 0.72)'
      );
      coreGlow.addColorStop(
        0.32,
        isNova ? 'rgba(220, 38, 38, 0.36)' : 'rgba(124, 58, 237, 0.32)'
      );
      coreGlow.addColorStop(
        0.65,
        isNova ? 'rgba(153, 27, 27, 0.16)' : 'rgba(37, 99, 235, 0.14)'
      );
      coreGlow.addColorStop(1, 'rgba(5, 6, 10, 0)');
      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * 1.85, 0, Math.PI * 2);
      ctx.fill();

      const sphereGrad = ctx.createRadialGradient(
        cx - baseR * 0.28,
        cy - baseR * 0.28,
        baseR * 0.1,
        cx,
        cy,
        baseR * 0.82
      );
      if (isNova) {
        sphereGrad.addColorStop(0, '#fef08a');
        sphereGrad.addColorStop(0.28, '#ea580c');
        sphereGrad.addColorStop(0.7, '#450a0a');
        sphereGrad.addColorStop(1, '#090303');
      } else {
        sphereGrad.addColorStop(0, '#e0e7ff');
        sphereGrad.addColorStop(0.28, '#7c3aed');
        sphereGrad.addColorStop(0.7, '#1e1b4b');
        sphereGrad.addColorStop(1, '#03050a');
      }
      ctx.fillStyle = sphereGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * 0.82, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isNova
        ? 'rgba(251, 146, 60, 0.5)'
        : 'rgba(167, 139, 250, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * 0.82, 0, Math.PI * 2);
      ctx.stroke();

      for (const s of satDefs) {
        drawRingHalf(cx, cy, baseR * s.orbit * 1.45, tilt, rot, true, isNova);
      }

      for (const p of ringParticles) {
        const ang = p.angle + t * p.speed;
        if (Math.sin(ang) < 0) continue;
        const rx = baseR * p.radius * 1.45;
        const ry = rx * Math.abs(Math.sin(tilt));
        const lx = Math.cos(ang) * rx;
        const ly = Math.sin(ang) * ry;
        const px = cx + lx * Math.cos(rot) - ly * Math.sin(rot);
        const py = cy + lx * Math.sin(rot) + ly * Math.cos(rot);
        const rgb = isNova
          ? p.slot === 0
            ? '251, 191, 36'
            : '249, 115, 22'
          : p.slot === 0
          ? '167, 139, 250'
          : '56, 189, 248';
        ctx.fillStyle = `rgba(${rgb}, 0.72)`;
        ctx.beginPath();
        ctx.arc(px, py, p.size * 1.1, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const s of satPositions.filter((item) => item.depth >= 0)) {
        const isHovered = pointerRef.current.hoverId === (s.project?.id ?? '');
        const rad = isHovered ? 7.5 : 6;
        const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, rad * 3.2);
        g.addColorStop(0, `${s.color}cc`);
        g.addColorStop(1, `${s.color}00`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(s.x, s.y, rad * 3.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(s.x, s.y, rad, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = '500 10.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(226, 232, 240, 0.92)';
        const shortLabel = s.label.length > 15 ? `${s.label.slice(0, 14)}…` : s.label;
        ctx.fillText(shortLabel, s.x, s.y - 13);
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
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
        const hit = nodePositionsRef.current.find(
          (n) => Math.hypot(n.x - px, n.y - py) < n.r
        );
        pointerRef.current.hoverId = hit?.project?.id ?? '';
      }}
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        const hit = nodePositionsRef.current.find(
          (n) => Math.hypot(n.x - px, n.y - py) < n.r + 6
        );
        if (hit?.project) {
          onSelectProject(hit.project);
        }
      }}
    />
  );
}

/* ============================================================
   3. INTERACTIVE HOLOGRAPHIC 3D WAVE MATRIX
   ============================================================ */
interface HoloWaveProps {
  motionEnabled: boolean;
  themeMode?: CosmicThemeMode;
}

export function HoloWave3DCanvas({
  motionEnabled,
  themeMode = 'deep-space',
}: HoloWaveProps) {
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

    const cols = 20;
    const rows = 14;
    let width = 360;
    let height = 280;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(120, rect.width);
      height = Math.max(120, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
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
      const isNova = themeRef.current === 'supernova';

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
          const distCursor = Math.hypot(
            c / (cols - 1) - pointerRef.current.nx,
            depthNorm - pointerRef.current.ny
          );
          const cursorWave = pointerRef.current.active
            ? Math.sin(distCursor * 18 - t * 8) * Math.exp(-distCursor * 4.5) * 26
            : 0;
          const clickRipple =
            pointerRef.current.pulse > 0
              ? Math.sin(
                  Math.hypot(
                    c / (cols - 1) - pointerRef.current.px,
                    depthNorm - pointerRef.current.py
                  ) *
                    22 -
                    (1 - pointerRef.current.pulse) * 14
                ) *
                pointerRef.current.pulse *
                32
              : 0;

          const waveH =
            Math.sin(c * 0.52 + t * 1.9) * Math.cos(r * 0.45 - t * 1.4) * 18 +
            Math.sin((c + r) * 0.35 - t * 2.2) * 8 +
            cursorWave +
            clickRipple;

          const x = cx + xNorm * width * 1.02 * persp;
          const y = baseY - waveH * persp * 0.72;
          rowArr.push({ x, y, h: waveH, depth: depthNorm });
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
        const hueGrad = ctx.createLinearGradient(0, horizonY, width, height);
        if (isNova) {
          hueGrad.addColorStop(0, `rgba(220, 38, 38, ${(0.14 + depth * 0.54).toFixed(3)})`);
          hueGrad.addColorStop(0.5, `rgba(249, 115, 22, ${(0.18 + depth * 0.62).toFixed(3)})`);
          hueGrad.addColorStop(1, `rgba(251, 191, 36, ${(0.14 + depth * 0.54).toFixed(3)})`);
        } else {
          hueGrad.addColorStop(0, `rgba(124, 58, 237, ${(0.12 + depth * 0.52).toFixed(3)})`);
          hueGrad.addColorStop(0.5, `rgba(96, 165, 250, ${(0.16 + depth * 0.62).toFixed(3)})`);
          hueGrad.addColorStop(1, `rgba(56, 189, 248, ${(0.12 + depth * 0.52).toFixed(3)})`);
        }
        ctx.strokeStyle = hueGrad;
        ctx.lineWidth = 0.7 + depth * 0.9;
        ctx.stroke();
      }

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const pt = grid[r][c];
          const heightNorm = Math.max(0, Math.min(1, (pt.h + 24) / 48));
          const rad = (0.9 + heightNorm * 1.7) * (0.5 + pt.depth * 0.65);
          ctx.fillStyle = isNova
            ? heightNorm > 0.62
              ? `rgba(254, 240, 138, ${(0.48 + pt.depth * 0.48).toFixed(3)})`
              : `rgba(251, 146, 60, ${(0.24 + pt.depth * 0.55).toFixed(3)})`
            : heightNorm > 0.62
            ? `rgba(196, 241, 255, ${(0.45 + pt.depth * 0.5).toFixed(3)})`
            : `rgba(167, 139, 250, ${(0.22 + pt.depth * 0.55).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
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
   ============================================================ */
interface CosmicLabSectionProps {
  lang: Language;
  motionEnabled: boolean;
  glowStrength: number;
  themeMode: CosmicThemeMode;
  projects: ProjectItem[];
  onSelectProject: (project: ProjectItem) => void;
}

export function CosmicLabSection({
  lang,
  motionEnabled,
  glowStrength,
  themeMode,
  projects,
  onSelectProject,
}: CosmicLabSectionProps) {
  const t = COPY[lang].lab;
  const [activeSpotlight, setActiveSpotlight] = useState<string | null>(null);
  const isNova = themeMode === 'supernova';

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
    <section
      id="lab"
      className="mx-auto max-w-6xl px-5 py-20 sm:px-6 sm:py-24 lg:px-8"
    >
      <div className="mb-10">
        <p
          className={`mb-2 font-mono text-xs font-medium tracking-[0.12em] ${
            isNova ? 'text-amber-300/90' : 'text-cyan-300/90'
          }`}
        >
          {t.kicker}
        </p>
        <h2 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
          <ScrambleText text={t.title} />
        </h2>
        <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-slate-400 sm:text-[15px]">
          {t.subtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* 3D Showpiece 1: 4D Tesseract */}
        <article
          onMouseMove={handleMove}
          onMouseEnter={() => setActiveSpotlight('tesseract')}
          onMouseLeave={() => setActiveSpotlight(null)}
          style={{ ['--glow-strength' as string]: glowStrength }}
          className="glass-spotlight flex flex-col rounded-2xl overflow-hidden"
        >
          <div className="relative z-10 h-64 w-full bg-[#060811]/70 border-b border-white/[0.06]">
            <Tesseract3DCanvas
              motionEnabled={motionEnabled}
              compact
              themeMode={themeMode}
            />
            <span className="pointer-events-none absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/45 px-2.5 py-1 font-mono text-[10px] text-slate-300 backdrop-blur-md">
              <Move3d
                className={`h-3 w-3 ${isNova ? 'text-amber-300' : 'text-violet-300'}`}
                aria-hidden="true"
              />
              <span>{t.dragHint}</span>
            </span>
          </div>
          <div className="relative z-10 p-5">
            <h3 className="font-display text-lg font-semibold text-white">
              {t.items[0].title}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              {t.items[0].subtitle}
            </p>
          </div>
          {activeSpotlight === 'tesseract' && (
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-px"
              style={{
                background: 'linear-gradient(90deg, transparent, var(--accent-a), transparent)',
              }}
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
          <div className="relative z-10 h-64 w-full bg-[#060811]/70 border-b border-white/[0.06]">
            <OrbitalGravity3DCanvas
              motionEnabled={motionEnabled}
              projects={projects}
              onSelectProject={onSelectProject}
              themeMode={themeMode}
            />
            <span className="pointer-events-none absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/45 px-2.5 py-1 font-mono text-[10px] text-slate-300 backdrop-blur-md">
              <Radio
                className={`h-3 w-3 ${isNova ? 'text-orange-300' : 'text-cyan-300'}`}
                aria-hidden="true"
              />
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
              style={{
                background: 'linear-gradient(90deg, transparent, var(--accent-c), transparent)',
              }}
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
          <div className="relative z-10 h-64 w-full bg-[#060811]/70 border-b border-white/[0.06]">
            <HoloWave3DCanvas motionEnabled={motionEnabled} themeMode={themeMode} />
            <span className="pointer-events-none absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/45 px-2.5 py-1 font-mono text-[10px] text-slate-300 backdrop-blur-md">
              <Waves
                className={`h-3 w-3 ${isNova ? 'text-red-300' : 'text-blue-300'}`}
                aria-hidden="true"
              />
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
              style={{
                background: 'linear-gradient(90deg, transparent, var(--accent-b), transparent)',
              }}
            />
          )}
        </article>
      </div>
    </section>
  );
}
