'use client';

import { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';

function Gauge({ value, label, color }: { value: number; label: string; color: string }) {
  const r = 28, circ = 2 * Math.PI * r;
  return (
    <div className="flex flex-col items-center">
      <svg width="72" height="72" viewBox="0 0 72 72">
        <circle cx="36" cy="36" r={r} fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth="5" />
        <motion.circle
          cx="36" cy="36" r={r}
          fill="none"
          stroke={color}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={circ}
          initial={{ strokeDashoffset: circ }}
          animate={{ strokeDashoffset: circ * (1 - value / 100) }}
          transition={{ duration: 1.5, ease: 'easeOut' }}
          transform="rotate(-90 36 36)"
        />
        <motion.text
          x="36" y="36" textAnchor="middle" dominantBaseline="central"
          fill="rgba(255,255,255,0.9)" fontSize="14" fontWeight="600"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1 }}
        >
          {Math.round(value)}%
        </motion.text>
      </svg>
      <span className="text-[9px] font-mono text-gray-500 mt-1 tracking-wider">{label}</span>
    </div>
  );
}

function Timeline() {
  const [events, setEvents] = useState<{ label: string; status: string; time: string }[]>([]);

  useEffect(() => {
    const labels = [
      'Credential scan', 'DDoS pattern', 'Zero-day probe',
      'DNS tunneling', 'Brute force', 'Data exfil attempt',
      'Privilege escalation', 'API abuse', 'C2 beacon',
    ];
    const statuses = ['blocked', 'analyzed', 'neutralized', 'contained'];
    const int = setInterval(() => {
      setEvents(prev => [
        { label: labels[Math.floor(Math.random() * labels.length)],
          status: statuses[Math.floor(Math.random() * statuses.length)],
          time: `${Math.floor(Math.random() * 59)}s ago`,
        },
        ...prev.slice(0, 7),
      ]);
    }, 1400);
    return () => clearInterval(int);
  }, []);

  const statusColor = (s: string) => {
    switch (s) {
      case 'neutralized': return '#22c55e';
      case 'contained': return '#4f6cf7';
      case 'blocked': return '#f97316';
      default: return '#6b7280';
    }
  };

  return (
    <div className="bg-black/30 rounded-lg border border-white/[0.03] p-3">
      <div className="text-[9px] font-mono text-gray-500 tracking-wider mb-2">AUTONOMOUS EVENTS</div>
      <div className="space-y-1.5 max-h-40 overflow-y-auto scrollbar-thin">
        {events.map((ev, i) => (
          <motion.div
            key={ev.label + i}
            className="flex items-center gap-2 text-[10px] font-mono"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3 }}
          >
            <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: statusColor(ev.status) }} />
            <span className="text-gray-300 flex-1 truncate">{ev.label}</span>
            <span className="text-[8px] uppercase tracking-wider" style={{ color: statusColor(ev.status) }}>{ev.status}</span>
            <span className="text-gray-600">{ev.time}</span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function RadarScan() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width = canvas.clientWidth * 2;
    const H = canvas.height = canvas.clientHeight * 2;
    const cx = W / 2, cy = H / 2, r = Math.min(W, H) * 0.4;

    dots: for (let i = 0; i < 20; i++) {
      // ... nah, I'll do it simpler
    }

    const start = performance.now();

    const animate = () => {
      const t = performance.now() - start;
      ctx.clearRect(0, 0, W, H);

      for (let i = 0; i < 3; i++) {
        const rr = r * (0.3 + i * 0.3);
        ctx.beginPath();
        ctx.arc(cx, cy, rr, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(79,108,247,${0.05 + i * 0.03})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy);
      ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r);
      ctx.strokeStyle = 'rgba(79,108,247,0.06)';
      ctx.lineWidth = 0.5;
      ctx.stroke();

      const angle = t * 0.0015;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, angle - 0.5, angle);
      ctx.closePath();
      ctx.fillStyle = 'rgba(79,108,247,0.04)';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r);
      ctx.strokeStyle = `rgba(79,108,247,0.25)`;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      for (let i = 0; i < 6; i++) {
        const ba = angle + i * 1.1 + Math.sin(t * 0.0005 + i) * 0.3;
        const bd = r * (0.25 + Math.sin(t * 0.0008 + i * 2) * 0.2 + 0.3);
        const bx = cx + Math.cos(ba) * bd;
        const by = cy + Math.sin(ba) * bd;
        const pulse = Math.sin(t * 0.004 - i * 1.5) * 0.5 + 0.5;

        ctx.beginPath();
        ctx.arc(bx, by, 2 + pulse * 3, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(79,108,247,${0.2 + pulse * 0.5})`;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(bx, by, 5 + pulse * 6, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(79,108,247,${0.05 + pulse * 0.1})`;
        ctx.fill();
      }

      ctx.beginPath();
      ctx.arc(cx, cy, 3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(79,108,247,0.5)';
      ctx.fill();

      animRef.current = requestAnimationFrame(animate);
    };

    animRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animRef.current);
  }, []);

  return <canvas ref={canvasRef} className="w-full h-full" />;
}

function SecurityLayers() {
  const layers = [
    { name: 'Network', status: 'secure', latency: '2ms' },
    { name: 'Application', status: 'secure', latency: '1ms' },
    { name: 'Data', status: 'secure', latency: '<1ms' },
    { name: 'Identity', status: 'monitoring', latency: '4ms' },
    { name: 'Hardware', status: 'secure', latency: '<1ms' },
  ];

  return (
    <div className="bg-black/30 rounded-lg border border-white/[0.03] p-3">
      <div className="text-[9px] font-mono text-gray-500 tracking-wider mb-2">SECURITY LAYERS</div>
      <div className="space-y-2">
        {layers.map((l, i) => (
          <motion.div
            key={l.name}
            className="flex items-center justify-between text-[10px] font-mono"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 * i }}
          >
            <div className="flex items-center gap-2">
              <span className={`w-1.5 h-1.5 rounded-full ${l.status === 'secure' ? 'bg-emerald-400' : 'bg-yellow-400'}`} />
              <span className="text-gray-400">{l.name}</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-gray-600">{l.latency}</span>
              <span className={`text-[8px] uppercase tracking-wider ${l.status === 'secure' ? 'text-emerald-400' : 'text-yellow-400'}`}>
                {l.status}
              </span>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function MetricCard({ value, label, color }: { value: string; label: string; color: string }) {
  return (
    <div className="bg-black/30 rounded-lg border border-white/[0.03] p-3 text-center">
      <motion.p
        className="text-lg font-semibold"
        style={{ color }}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8 }}
      >
        {value}
      </motion.p>
      <p className="text-[8px] font-mono text-gray-600 mt-0.5 tracking-wider uppercase">{label}</p>
    </div>
  );
}

export default function SocDashboardDemo() {
  const [metrics, setMetrics] = useState({
    threats: '247', blocked: '99.97%', nodes: '127', uptime: '99.997',
  });

  useEffect(() => {
    const int = setInterval(() => {
      setMetrics({
        threats: String(Math.floor(230 + Math.random() * 40)),
        blocked: (99.9 + Math.random() * 0.1).toFixed(2) + '%',
        nodes: '127',
        uptime: (99.99 + Math.random() * 0.009).toFixed(3),
      });
    }, 3000);
    return () => clearInterval(int);
  }, []);

  return (
    <div className="rounded-xl overflow-hidden border border-white/[0.06] shadow-2xl max-w-4xl mx-auto"
      style={{
        background: '#0d0f16',
        boxShadow: '0 20px 60px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.03)',
      }}
    >
      {/* Title bar */}
      <div className="flex items-center gap-2 px-4 h-9 border-b border-white/[0.04]" style={{ background: '#11131c' }}>
        <div className="flex items-center gap-1.5">
          <div className="w-2.5 h-2.5 rounded-full bg-[#ff5f57]" />
          <div className="w-2.5 h-2.5 rounded-full bg-[#febc2e]" />
          <div className="w-2.5 h-2.5 rounded-full bg-[#28c840]" />
        </div>
        <span className="text-[10px] font-mono text-gray-500 flex-1 text-center tracking-wide">
          security operations center — live
        </span>
        <div className="flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-[8px] font-mono text-gray-600">ONLINE</span>
        </div>
      </div>

      {/* Content */}
      <div className="p-4 md:p-5 space-y-5">
        {/* Metrics row */}
        <div className="grid grid-cols-4 gap-3">
          <MetricCard value={metrics.threats} label="Threats Blocked" color="#4f6cf7" />
          <MetricCard value={metrics.blocked} label="Block Rate" color="#22c55e" />
          <MetricCard value={metrics.nodes} label="Global Nodes" color="#7c5cfc" />
          <MetricCard value={metrics.uptime + '%'} label="Uptime" color="#4f6cf7" />
        </div>

        {/* Middle: Gauges + Radar + Timeline */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* Gauges */}
          <div className="md:col-span-3 flex items-center justify-around bg-black/30 rounded-lg border border-white/[0.03] p-3">
            <Gauge value={78} label="CPU" color="#4f6cf7" />
            <Gauge value={92} label="Memory" color="#7c5cfc" />
            <Gauge value={45} label="Network" color="#22c55e" />
          </div>

          {/* Radar */}
          <div className="md:col-span-5 bg-black/30 rounded-lg border border-white/[0.03] overflow-hidden" style={{ height: 180 }}>
            <RadarScan />
          </div>

          {/* Security Layers */}
          <div className="md:col-span-4">
            <SecurityLayers />
          </div>
        </div>

        {/* Timeline */}
        <Timeline />
      </div>
    </div>
  );
}
