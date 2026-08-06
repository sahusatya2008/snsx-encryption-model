'use client';

import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';

interface Pt3 { x: number; y: number; z: number; }
interface Star { x: number; y: number; size: number; speed: number; a: number; }

function torusKnot(t: number, p: number, q: number, R: number, r: number): Pt3 {
  const ct = Math.cos(q * t), st = Math.sin(q * t);
  return {
    x: (R + r * ct) * Math.cos(p * t),
    y: (R + r * ct) * Math.sin(p * t),
    z: r * st,
  };
}

function rotX(v: Pt3, a: number): Pt3 {
  const c = Math.cos(a), s = Math.sin(a);
  return { x: v.x, y: v.y * c - v.z * s, z: v.y * s + v.z * c };
}
function rotY(v: Pt3, a: number): Pt3 {
  const c = Math.cos(a), s = Math.sin(a);
  return { x: v.x * c + v.z * s, y: v.y, z: -v.x * s + v.z * c };
}
function rotZ(v: Pt3, a: number): Pt3 {
  const c = Math.cos(a), s = Math.sin(a);
  return { x: v.x * c - v.y * s, y: v.x * s + v.y * c, z: v.z };
}
function project(v: Pt3, fov: number, W: number, H: number) {
  const s = fov / (fov + v.z);
  return { sx: v.x * s + W / 2, sy: -v.y * s + H / 2 };
}

const PK = 3, QK = 2, RM = 80, Rm = 35, FOV = 400, TL = 200, NSTEP = 800;

export default function SplashScreen({ onComplete }: { onComplete: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = window.innerWidth, H = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio, 2);
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.scale(dpr, dpr);

    const knot: Pt3[] = [];
    for (let i = 0; i < NSTEP; i++) knot.push(torusKnot((i / NSTEP) * Math.PI * 2, PK, QK, RM, Rm));

    const stars: Star[] = Array.from({ length: 80 }, () => ({
      x: Math.random() * W, y: Math.random() * H, size: 0.3 + Math.random() * 1.2, speed: 0.1 + Math.random() * 0.3, a: 0.1 + Math.random() * 0.4,
    }));

    const start = performance.now(), dur = 5200;

    const animate = () => {
      const el = performance.now() - start;
      const t = Math.min(el / dur, 1);
      if (t >= 1) return;

      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#050508';
      ctx.fillRect(0, 0, W, H);

      const fi = Math.min(t * 3, 1);
      const fo = Math.max(0, Math.min((t - 0.78) / 0.22, 1));
      const al = fi * (1 - fo);
      if (al < 0.005) { animRef.current = requestAnimationFrame(animate); return; }

      const ang = t * Math.PI * 4;
      const ax = Math.sin(ang * 0.3) * 0.8 + 0.3, ay = ang * 0.6, az = Math.sin(ang * 0.2) * 0.2;
      const hi = Math.floor(((t * 1.3) % 1) * NSTEP);

      const trail: { sx: number; sy: number; a: number }[] = [];
      for (let i = 0; i < TL; i++) {
        const idx = (hi - i + NSTEP) % NSTEP;
        let p = knot[idx];
        p = rotX(p, ax); p = rotY(p, ay); p = rotZ(p, az);
        const pr = project(p, FOV, W, H);
        trail.push({ sx: pr.sx, sy: pr.sy, a: 1 - i / TL });
      }

      for (const s of stars) {
        s.y += s.speed * (t < 0.5 ? t * 2 : (1 - t) * 2);
        if (s.y > H) { s.y = 0; s.x = Math.random() * W; }
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(150,170,255,${s.a * al * 0.6})`;
        ctx.fill();
      }

      for (let i = 1; i < trail.length; i++) {
        const p0 = trail[i - 1], p1 = trail[i];
        const a = p1.a * al;
        if (a < 0.01) continue;
        const hue = 220 + p1.a * 40, w = 1.5 + p1.a * 4;

        ctx.beginPath();
        ctx.moveTo(p0.sx, p0.sy);
        ctx.lineTo(p1.sx, p1.sy);
        ctx.strokeStyle = `hsla(${hue},80%,55%,${a * 0.85})`;
        ctx.lineWidth = w;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(p0.sx, p0.sy);
        ctx.lineTo(p1.sx, p1.sy);
        ctx.strokeStyle = `hsla(${hue},90%,65%,${a * 0.12})`;
        ctx.lineWidth = w + 8;
        ctx.stroke();
      }

      const h = trail[trail.length - 1];
      const grd = ctx.createRadialGradient(h.sx, h.sy, 0, h.sx, h.sy, 30);
      grd.addColorStop(0, `rgba(200,220,255,${al * 0.95})`);
      grd.addColorStop(0.25, `rgba(120,140,255,${al * 0.5})`);
      grd.addColorStop(0.5, `rgba(79,108,247,${al * 0.2})`);
      grd.addColorStop(1, 'rgba(79,108,247,0)');
      ctx.beginPath();
      ctx.arc(h.sx, h.sy, 30, 0, Math.PI * 2);
      ctx.fillStyle = grd;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(h.sx, h.sy, 3, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${al * 0.95})`;
      ctx.fill();

      animRef.current = requestAnimationFrame(animate);
    };

    animRef.current = requestAnimationFrame(animate);
    const timeout = setTimeout(onComplete, dur + 200);
    return () => { cancelAnimationFrame(animRef.current); clearTimeout(timeout); };
  }, [onComplete]);

  return (
    <motion.div
      className="fixed inset-0 z-[200] bg-[#050508]"
      exit={{ opacity: 0 }}
      transition={{ duration: 0.8, ease: 'easeInOut' }}
    >
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </motion.div>
  );
}
