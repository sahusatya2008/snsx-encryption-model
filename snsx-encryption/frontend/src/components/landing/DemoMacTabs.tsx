'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const tabs = [
  { id: 'network', label: 'Network Flow' },
  { id: 'threats', label: 'Threat Map' },
  { id: 'encryption', label: 'Encryption' },
];

function NetworkFlowTab() {
  const bars = useRef(
    Array.from({ length: 30 }, () => ({ h: 20 + Math.random() * 60, v: 0 }))
  ).current;

  const [nodes, setNodes] = useState(() =>
    Array.from({ length: 6 }, (_, i) => ({
      id: i,
      x: 15 + Math.random() * 70,
      y: 15 + Math.random() * 70,
      active: false,
    }))
  );

  const [flows, setFlows] = useState<{ from: number; to: number; progress: number }[]>([]);

  useEffect(() => {
                    
    const barInt = setInterval(() => {
      for (const b of bars) {
        b.v = (b.v + 0.02) % 1;
      }
    }, 40);

    const nodeInt = setInterval(() => {
      setNodes(prev => prev.map(n => ({ ...n, active: Math.random() > 0.7 })));
    }, 800);

    const flowInt = setInterval(() => {
      setFlows(prev => {
        const updated = prev.map(f => ({ ...f, progress: f.progress + 0.04 }));
        if (Math.random() > 0.5) {
          const from = Math.floor(Math.random() * 6);
          let to = Math.floor(Math.random() * 6);
          if (to === from) to = (from + 1) % 6;
          updated.push({ from, to, progress: 0 });
        }
        return updated.filter(f => f.progress < 1);
      });
    }, 120);

    return () => { clearInterval(barInt); clearInterval(nodeInt); clearInterval(flowInt); };
  }, [bars]);

  return (
    <div className="space-y-5">
      {/* Topology */}
      <div className="relative h-40 bg-black/30 rounded-lg border border-white/[0.03] overflow-hidden">
        <svg viewBox="0 0 100 100" className="w-full h-full">
          {nodes.map((n, i) => (
            <g key={i}>
              {nodes.map((m, j) => {
                if (j <= i) return null;
                const dx = m.x - n.x, dy = m.y - n.y;
                const len = Math.sqrt(dx * dx + dy * dy);
                return (
                  <line key={`${i}-${j}`}
                    x1={n.x} y1={n.y} x2={m.x} y2={m.y}
                    stroke="rgba(79,108,247,0.08)"
                    strokeWidth="0.3"
                  />
                );
              })}
            </g>
          ))}
          {/* Flow packets */}
          {flows.map((f, i) => {
            const from = nodes[f.from];
            const to = nodes[f.to];
            const x = from.x + (to.x - from.x) * f.progress;
            const y = from.y + (to.y - from.y) * f.progress;
            return (
              <circle key={i} cx={x} cy={y} r="1" fill="#4f6cf7" opacity={0.8}>
                <animate attributeName="opacity" values="0.8;0.2;0.8" dur="0.6s" repeatCount="indefinite" />
              </circle>
            );
          })}
          {nodes.map((n, i) => (
            <g key={i}>
              <circle cx={n.x} cy={n.y} r="4"
                fill={n.active ? '#4f6cf7' : '#1a1d2e'}
                stroke="#4f6cf7" strokeWidth="0.5"
                opacity={n.active ? 1 : 0.5}
              />
              {n.active && (
                <circle cx={n.x} cy={n.y} r="6" fill="none" stroke="#4f6cf7" strokeWidth="0.3" opacity={0.4}>
                  <animate attributeName="r" from="4" to="10" dur="1s" repeatCount="indefinite" />
                  <animate attributeName="opacity" from="0.6" to="0" dur="1s" repeatCount="indefinite" />
                </circle>
              )}
            </g>
          ))}
        </svg>
        <div className="absolute bottom-2 left-2 text-[8px] font-mono text-gray-600">● 6 nodes · {flows.length} active</div>
      </div>

      {/* Traffic bars */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-mono text-gray-500 tracking-wider uppercase">Traffic Analysis</span>
          <span className="text-[10px] font-mono text-emerald-400">● 2.4 Gbps</span>
        </div>
        <div className="flex items-end gap-[3px] h-16">
          {bars.map((b, i) => (
            <motion.div
              key={i}
              className="flex-1 rounded-t-sm"
              style={{
                background: `linear-gradient(to top, rgba(79,108,247,0.3), rgba(124,92,252,0.6))`,
              }}
              animate={{
                height: `${b.h * (0.5 + Math.sin(b.v * Math.PI * 2) * 0.5 + 0.3)}%`,
              }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
            />
          ))}
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Throughput', value: '2.4 Gbps' },
          { label: 'Latency', value: '<1ms' },
          { label: 'Packets', value: '14.2K/s' },
        ].map((s, i) => (
          <div key={i} className="p-2 rounded-lg bg-white/[0.02] border border-white/[0.03] text-center">
            <p className="text-[11px] font-medium text-white/80">{s.value}</p>
            <p className="text-[8px] font-mono text-gray-600 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function ThreatMapTab() {
  const [events, setEvents] = useState<{ x: number; y: number; sev: string; label: string }[]>([]);

  useEffect(() => {
    const int = setInterval(() => {
      const sevs = ['low', 'medium', 'high', 'critical'];
      const sev = sevs[Math.floor(Math.random() * sevs.length)];
      const labels: Record<string, string> = {
        low: 'Port scan', medium: 'Phishing', high: 'Ransomware', critical: 'Zero-day',
      };
      setEvents(prev => [...prev, {
        x: Math.random() * 100,
        y: Math.random() * 100,
        sev,
        label: labels[sev],
      }].slice(-20));
    }, 900);
    return () => clearInterval(int);
  }, []);

  const sevColor = (s: string) => {
    switch (s) {
      case 'critical': return '#ef4444';
      case 'high': return '#f97316';
      case 'medium': return '#eab308';
      default: return '#6b7280';
    }
  };

  return (
    <div className="space-y-4">
      <div className="relative h-52 bg-black/30 rounded-lg border border-white/[0.03] overflow-hidden">
        {/* Grid */}
        <svg viewBox="0 0 100 100" className="w-full h-full">
          <defs>
            <pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse">
              <path d="M 10 0 L 0 0 0 10" fill="none" stroke="rgba(255,255,255,0.02)" strokeWidth="0.3" />
            </pattern>
          </defs>
          <rect width="100" height="100" fill="url(#grid)" />
        </svg>

        {/* Event dots */}
        <AnimatePresence>
          {events.map((ev, i) => (
            <motion.div
              key={`${ev.x}-${ev.y}-${i}`}
              className="absolute"
              style={{ left: `${ev.x}%`, top: `${ev.y}%` }}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ opacity: 0, scale: 0 }}
              transition={{ duration: 0.4 }}
            >
              <div className="relative">
                <div className="w-2 h-2 rounded-full" style={{
                  background: sevColor(ev.sev),
                  boxShadow: `0 0 6px ${sevColor(ev.sev)}60`,
                }} />
                <div className="absolute -top-4 left-3 whitespace-nowrap bg-[#0d0f16]/90 px-1.5 py-0.5 rounded text-[7px] font-mono border border-white/[0.06]"
                  style={{ color: sevColor(ev.sev) }}>
                  {ev.label}
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Region labels */}
        <div className="absolute bottom-2 left-2 text-[7px] font-mono text-gray-700">
          APAC · EU · NA · SA · AFR
        </div>
        <div className="absolute top-2 right-2 flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />
          <span className="text-[8px] font-mono text-gray-500">LIVE</span>
        </div>
      </div>

      {/* Event log */}
      <div className="space-y-1 max-h-24 overflow-y-auto">
        {events.slice(-6).reverse().map((ev, i) => (
          <div key={i} className="flex items-center gap-2 text-[10px] font-mono">
            <span className="w-1 h-1 rounded-full" style={{ background: sevColor(ev.sev) }} />
            <span style={{ color: sevColor(ev.sev) }} className="uppercase text-[8px]">{ev.sev}</span>
            <span className="text-gray-400">{ev.label}</span>
            <span className="text-gray-600 ml-auto">{Math.floor(Math.random() * 60)}s ago</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function hexByte() { return Math.random().toString(16).padStart(2, '0').slice(0, 2); }
function hexRow(len = 8) { return Array.from({ length: len }, () => hexByte()).join(' '); }

function EncryptionTab() {
  const [data, setData] = useState({
    input1: hexRow(), input2: hexRow(),
    output1: hexRow(), output2: hexRow(),
    key: hexRow(4), speed: '2.4',
  });
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const int = setInterval(() => {
      setData({
        input1: hexRow(), input2: hexRow(),
        output1: hexRow(), output2: hexRow(),
        key: hexRow(4), speed: (Math.random() * 10 + 1).toFixed(1),
      });
    }, 1200);
    const pInt = setInterval(() => setProgress(p => (p + 0.02) % 1), 50);
    return () => { clearInterval(int); clearInterval(pInt); };
  }, []);

  return (
    <div className="space-y-4">
      {/* Input */}
      <div>
        <div className="flex items-center gap-2 mb-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-[#4f6cf7]" />
          <span className="text-[10px] font-mono text-[#4f6cf7] tracking-wider">INPUT</span>
        </div>
        <div className="font-mono text-[10px] text-gray-500 space-y-1 bg-black/30 rounded-lg p-2.5 border border-white/[0.03]">
          <p className="tracking-wide">0x{data.input1}</p>
          <p className="tracking-wide">0x{data.input2}</p>
        </div>
      </div>

      {/* Engine */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-[10px] font-mono text-emerald-400 tracking-wider">AES-256-GCM</span>
          </div>
          <span className="text-[9px] font-mono text-gray-600">0x{data.key}...</span>
        </div>
        <div className="h-1 rounded-full bg-white/[0.04] overflow-hidden mb-2">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-[#4f6cf7] to-[#28c840]"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
        <div className="flex justify-between text-[9px] font-mono text-gray-600">
          <span>14 rounds</span>
          <span>{data.speed} GB/s</span>
          <span>{Math.round(progress * 100)}%</span>
        </div>
      </div>

      {/* Output */}
      <div>
        <div className="flex items-center gap-2 mb-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          <span className="text-[10px] font-mono text-emerald-400 tracking-wider">ENCRYPTED</span>
        </div>
        <div className="font-mono text-[10px] text-emerald-400/70 space-y-1 bg-black/30 rounded-lg p-2.5 border border-white/[0.03]">
          <p className="tracking-wide">0x{data.output1}</p>
          <p className="tracking-wide">0x{data.output2}</p>
        </div>
      </div>
    </div>
  );
}

const tabContent = {
  network: NetworkFlowTab,
  threats: ThreatMapTab,
  encryption: EncryptionTab,
};

export default function DemoMacTabs() {
  const [active, setActive] = useState('network');

  return (
    <div className="rounded-xl overflow-hidden border border-white/[0.06] shadow-2xl max-w-lg mx-auto"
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
          demo — live systems
        </span>
        <div className="flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-[8px] font-mono text-gray-600">ACTIVE</span>
        </div>
      </div>

      {/* Tab bar */}
      <div className="flex border-b border-white/[0.04] bg-[#0a0c14]">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActive(tab.id)}
            className="flex-1 py-2 text-[10px] font-mono tracking-wider transition-all relative"
            style={{
              color: active === tab.id ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.25)',
            }}
          >
            {tab.label}
            {active === tab.id && (
              <motion.div
                layoutId="tabLine"
                className="absolute bottom-0 left-2 right-2 h-0.5 rounded-full"
                style={{ background: 'linear-gradient(90deg, #4f6cf7, #7c5cfc)' }}
                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              />
            )}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="p-4 md:p-5">
        <AnimatePresence mode="wait">
          <motion.div
            key={active}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
          >
            {(() => {
              const Comp = tabContent[active as keyof typeof tabContent];
              return <Comp />;
            })()}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
