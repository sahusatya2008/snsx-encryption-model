'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const tabs = [
  { id: 'overview', label: 'Security Overview' },
  { id: 'forensics', label: 'Audit Forensics' },
  { id: 'entropy', label: 'Entropy Viz' },
];

function OverviewTab() {
  const [metrics, setMetrics] = useState([
    { label: 'Threats Blocked', value: 14287, target: 14500, unit: '', color: '#4f6cf7' },
    { label: 'Active Sessions', value: 342, target: 350, unit: '', color: '#28c840' },
    { label: 'Avg Latency', value: 24, target: 30, unit: 'ms', color: '#f97316' },
    { label: 'Uptime', value: 99.997, target: 100, unit: '%', color: '#7c5cfc' },
  ]);
  const [events, setEvents] = useState<string[]>([]);
  const [threats, setThreats] = useState(0);

  useEffect(() => {
    const metricInt = setInterval(() => {
      setMetrics(prev => prev.map(m => ({
        ...m,
        value: m.value + (Math.random() - 0.5) * (m.target * 0.02),
      })));
    }, 2000);
    const eventInt = setInterval(() => {
      const msgs = [
        '🛡 Credential brute-force blocked — APAC edge',
        '⚠ Suspicious login attempt — user: admin@corp',
        '✓ TLS handshake complete — 4ms latency',
        '🔍 Deep packet inspection — no threats',
        '✓ Auto-remediation: patched CVE-2026-4412',
        '⚠ Rate limit triggered — 1.2K req/s from 10.0.0.45',
        '🛡 Ransomware signature matched — quarantined',
      ];
      setEvents(prev => [...prev, msgs[Math.floor(Math.random() * msgs.length)]].slice(-5));
    }, 2500);
    const threatInt = setInterval(() => {
      setThreats(t => t + (Math.random() > 0.6 ? 1 : 0));
    }, 3000);
    return () => { clearInterval(metricInt); clearInterval(eventInt); clearInterval(threatInt); };
  }, []);

  return (
    <div className="space-y-4">
      {/* Metrics row */}
      <div className="grid grid-cols-4 gap-2">
        {metrics.map((m, i) => (
          <motion.div key={i}
            className="p-2 rounded-lg text-center"
            style={{ background: `${m.color}06`, border: `1px solid ${m.color}12` }}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
          >
            <motion.p
              className="text-sm font-semibold tracking-tight"
              style={{ color: m.color }}
              animate={{ scale: [1, 1.03, 1] }}
              transition={{ duration: 1, repeat: Infinity, repeatDelay: 3 }}
            >
              {m.unit === '%' ? m.value.toFixed(3) : Math.round(m.value).toLocaleString()}{m.unit}
            </motion.p>
            <p className="text-[7px] font-mono text-gray-600 mt-0.5 truncate">{m.label}</p>
            <div className="mt-1 h-0.5 rounded-full bg-white/[0.04] overflow-hidden">
              <motion.div
                className="h-full rounded-full"
                style={{ background: m.color, width: `${Math.min((m.value / m.target) * 100, 100)}%` }}
                animate={{ width: `${Math.min((m.value / m.target) * 100, 100)}%` }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
              />
            </div>
          </motion.div>
        ))}
      </div>

      {/* Main content: half threat map, half event feed */}
      <div className="grid grid-cols-2 gap-3">
        {/* Radar / threat space */}
        <div className="relative h-28 bg-black/30 rounded-lg border border-white/[0.03] overflow-hidden">
          {/* Grid */}
          <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100">
            <defs>
              <pattern id="radarGrid" width="10" height="10" patternUnits="userSpaceOnUse">
                <path d="M 10 0 L 0 0 0 10" fill="none" stroke="rgba(255,255,255,0.02)" strokeWidth="0.3" />
              </pattern>
            </defs>
            <rect width="100" height="100" fill="url(#radarGrid)" />
          </svg>

          {/* Radar sweep */}
          <motion.div
            className="absolute top-1/2 left-1/2 w-20 h-20 -translate-x-1/2 -translate-y-1/2"
            style={{
              background: 'conic-gradient(from 0deg, rgba(79,108,247,0.08), transparent 40%, transparent 60%, rgba(79,108,247,0.08) 100%)',
              borderRadius: '50%',
            }}
            animate={{ rotate: 360 }}
            transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
          />

          {/* Threat dots */}
          {[
            { x: 25, y: 30, sev: 'high', label: 'Brute-force' },
            { x: 70, y: 25, sev: 'medium', label: 'Port scan' },
            { x: 55, y: 65, sev: 'critical', label: 'Ransomware' },
            { x: 80, y: 75, sev: 'low', label: 'Probe' },
            { x: 35, y: 72, sev: 'medium', label: 'Phishing' },
          ].map((dot, i) => {
            const sevColors = { low: '#6b7280', medium: '#eab308', high: '#f97316', critical: '#ef4444' };
            const c = sevColors[dot.sev as keyof typeof sevColors];
            return (
              <motion.div
                key={i}
                className="absolute"
                style={{ left: `${dot.x}%`, top: `${dot.y}%` }}
                animate={{ scale: [1, 1.3, 1], opacity: [0.6, 1, 0.6] }}
                transition={{ duration: 2, repeat: Infinity, delay: i * 0.3 }}
              >
                <div className="w-1.5 h-1.5 rounded-full" style={{ background: c, boxShadow: `0 0 6px ${c}80` }} />
              </motion.div>
            );
          })}

          <div className="absolute bottom-1.5 left-1.5 text-[6px] font-mono text-gray-700">
            5 threats · 2 critical
          </div>
        </div>

        {/* Event feed */}
        <div className="h-28 bg-black/30 rounded-lg border border-white/[0.03] p-2 overflow-hidden">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[7px] font-mono text-gray-600 tracking-wider uppercase">Live Events</span>
            <span className="text-[6px] font-mono" style={{ color: '#4f6cf7' }}>{events.length}</span>
          </div>
          <div className="space-y-0.5">
            <AnimatePresence>
              {events.map((ev, i) => (
                <motion.div
                  key={`${ev}-${i}`}
                  className="text-[6px] font-mono truncate"
                  style={{ color: ev.startsWith('🛡') ? '#28c840' : ev.startsWith('⚠') ? '#f97316' : 'rgba(255,255,255,0.5)' }}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  {ev}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Explanation */}
      <motion.div
        className="p-2.5 rounded-lg border border-white/[0.04]"
        style={{ background: 'rgba(79,108,247,0.03)' }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
      >
        <p className="text-[10px] text-gray-400 leading-relaxed">
          <span className="text-[#4f6cf7] font-medium">Command Center</span> aggregates real-time telemetry across your entire infrastructure. Live metrics, threat radar, and event feed give you instant situational awareness — from a single pane of glass.
        </p>
      </motion.div>
    </div>
  );
}

function ForensicsTab() {
  const [log, setLog] = useState<{ time: string; action: string; user: string; status: string }[]>([]);
  const [filter, setFilter] = useState<string | null>(null);

  const actions = [
    { action: 'Decrypt request — file: Q4_report.pdf', user: 'alice@corp', status: 'success' },
    { action: 'Key rotation — vault: primary-256', user: 'system', status: 'success' },
    { action: 'Access denied — path: /admin/users', user: 'bjones', status: 'denied' },
    { action: 'Share created — expires: 23:59', user: 'alice@corp', status: 'success' },
    { action: 'Login challenge — region: APAC', user: 'unknown', status: 'failed' },
    { action: 'Vault unlock — device: iPhone 17 Pro', user: 'alice@corp', status: 'success' },
    { action: 'Encryption policy change — layer: composer', user: 'admin', status: 'success' },
    { action: 'Brute-force detection — 12 attempts in 3s', user: '10.0.0.45', status: 'blocked' },
  ];

  useEffect(() => {
    const int = setInterval(() => {
      const entry = actions[Math.floor(Math.random() * actions.length)];
      const time = new Date().toISOString().slice(11, 19);
      setLog(prev => [...prev, { time, ...entry }].slice(-12));
    }, 1000);
    return () => clearInterval(int);
  }, []);

  const filtered = filter ? log.filter(e => e.status === filter) : log;

  const statusColors: Record<string, string> = {
    success: '#28c840',
    denied: '#ef4444',
    failed: '#ef4444',
    blocked: '#f97316',
  };

  return (
    <div className="space-y-4">
      {/* Filter chips */}
      <div className="flex items-center gap-1.5">
        {[
          { label: 'All', value: null },
          { label: 'Success', value: 'success' },
          { label: 'Denied', value: 'denied' },
          { label: 'Blocked', value: 'blocked' },
        ].map((f, i) => (
          <motion.button
            key={i}
            onClick={() => setFilter(f.value)}
            className="px-2 py-0.5 rounded text-[7px] font-mono transition-all"
            style={{
              background: filter === f.value ? 'rgba(79,108,247,0.12)' : 'rgba(255,255,255,0.03)',
              border: `1px solid ${filter === f.value ? 'rgba(79,108,247,0.2)' : 'rgba(255,255,255,0.04)'}`,
              color: filter === f.value ? '#4f6cf7' : 'rgba(255,255,255,0.4)',
            }}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            {f.label}
          </motion.button>
        ))}
        <div className="flex-1" />
        <span className="text-[6px] font-mono text-gray-700">{filtered.length} events</span>
      </div>

      {/* Log table */}
      <div className="bg-black/30 rounded-lg border border-white/[0.03] overflow-hidden">
        {/* Header */}
        <div className="flex items-center gap-2 px-2 py-1 border-b border-white/[0.03] text-[6px] font-mono text-gray-600">
          <span className="w-12">TIME</span>
          <span className="flex-1">ACTION</span>
          <span className="w-12">USER</span>
          <span className="w-10 text-right">STATUS</span>
        </div>

        {/* Rows */}
        <div className="h-32 overflow-y-auto">
          <AnimatePresence>
            {filtered.slice(-8).reverse().map((entry, i) => (
              <motion.div
                key={`${entry.time}-${i}`}
                className="flex items-center gap-2 px-2 py-0.5 border-b border-white/[0.01] text-[6px] font-mono"
                style={{ color: 'rgba(255,255,255,0.6)' }}
                initial={{ opacity: 0, x: -5 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2 }}
              >
                <span className="w-12 text-gray-600">{entry.time}</span>
                <span className="flex-1 truncate">{entry.action}</span>
                <span className="w-12 truncate text-gray-600">{entry.user}</span>
                <span className="w-10 text-right font-semibold" style={{ color: statusColors[entry.status] || '#6b7280' }}>
                  {entry.status}
                </span>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>

      {/* Explanation */}
      <motion.div
        className="p-2.5 rounded-lg border border-white/[0.04]"
        style={{ background: 'rgba(239,68,68,0.03)' }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
      >
        <p className="text-[10px] text-gray-400 leading-relaxed">
          <span className="text-red-400 font-medium">Audit Forensics</span> captures every cryptographic operation, access attempt, and policy change in a tamper-proof, immutable log. Each entry is timestamped, user-tagged, and cryptographically chained — enabling precise incident reconstruction and compliance reporting.
        </p>
      </motion.div>
    </div>
  );
}

function EntropyTab() {
  const [bars, setBars] = useState(() => Array.from({ length: 40 }, () => Math.random()));
  const [entropy, setEntropy] = useState(7.4);
  const [source, setSource] = useState('Hardware RNG');
  const [phase, setPhase] = useState<'idle' | 'collecting' | 'ready'>('idle');

  const startCollection = useCallback(() => {
    if (phase === 'collecting') return;
    setPhase('collecting');
    const int = setInterval(() => {
      setBars(prev => prev.map(() => Math.random()));
      setEntropy(e => Math.min(8, e + (Math.random() * 0.3)));
      setSource(['Hardware RNG', 'Network Jitter', 'Timing Drift', 'Thermal Noise', 'Quantum Flux'][Math.floor(Math.random() * 5)]);
    }, 300);
    setTimeout(() => {
      clearInterval(int);
      setPhase('ready');
    }, 3000);
    return () => clearInterval(int);
  }, [phase]);

  return (
    <div className="space-y-4">
      {/* Entropy visualization */}
      <div className="bg-black/30 rounded-lg border border-white/[0.03] p-3">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[9px] font-mono text-gray-500 tracking-wider uppercase">Entropy Pool</span>
          <div className="flex items-center gap-2">
            <motion.span
              className="text-[8px] font-mono"
              style={{ color: entropy > 6 ? '#28c840' : entropy > 4 ? '#f97316' : '#ef4444' }}
              animate={{ scale: [1, 1.05, 1] }}
              transition={{ duration: 1, repeat: Infinity }}
            >
              {entropy.toFixed(2)} bits/byte
            </motion.span>
            {phase === 'collecting' && (
              <motion.div
                className="w-3 h-3 rounded-full border-2 border-t-transparent"
                style={{ borderColor: '#4f6cf7', borderTopColor: 'transparent' }}
                animate={{ rotate: 360 }}
                transition={{ duration: 0.6, repeat: Infinity, ease: 'linear' }}
              />
            )}
          </div>
        </div>

        {/* Bar chart */}
        <div className="flex items-end gap-[2px] h-16 mb-2">
          {bars.map((b, i) => (
            <motion.div
              key={i}
              className="flex-1 rounded-t-sm"
              animate={{ height: `${b * 100}%` }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
              style={{
                background: `linear-gradient(to top, rgba(79,108,247,${0.3 + b * 0.5}), rgba(124,92,252,${0.3 + b * 0.5}))`,
                opacity: 0.5 + b * 0.5,
              }}
            />
          ))}
        </div>

        {/* Source indicator */}
        <div className="flex items-center justify-between text-[7px] font-mono">
          <span className="text-gray-600">Source: {source}</span>
          <span className="text-gray-700">{bars.filter(b => b > 0.5).length}/{bars.length} high-entropy</span>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-2">
        <motion.button
          onClick={startCollection}
          className="flex-1 py-2 rounded-lg text-[10px] font-mono font-medium transition-all active:scale-[0.97]"
          style={{
            background: phase === 'idle'
              ? 'linear-gradient(135deg, #4f6cf7, #7c5cfc)'
              : phase === 'collecting'
                ? 'rgba(255,255,255,0.04)'
                : 'rgba(40,200,64,0.1)',
            color: phase === 'idle' ? '#fff' : phase === 'collecting' ? 'rgba(255,255,255,0.3)' : '#28c840',
            border: phase !== 'idle' ? '1px solid rgba(255,255,255,0.04)' : 'none',
          }}
          whileHover={phase === 'idle' ? { scale: 1.02 } : {}}
          whileTap={phase === 'idle' ? { scale: 0.98 } : {}}
        >
          {phase === 'idle' ? '▶ Start Entropy Collection' :
           phase === 'collecting' ? `⟳ Sampling ${['Hardware', 'Network', 'Timing'][Math.floor(Math.random() * 3)]}...` :
           `✓ ${entropy.toFixed(1)} bits/byte — sufficient`}
        </motion.button>
        {phase === 'ready' && (
          <motion.button
            onClick={() => setPhase('idle')}
            className="px-3 py-2 rounded-lg text-[10px] font-mono text-gray-500"
            style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.04)' }}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            Reset
          </motion.button>
        )}
      </div>

      {/* Explanation */}
      <motion.div
        className="p-2.5 rounded-lg border border-white/[0.04]"
        style={{ background: 'rgba(79,108,247,0.03)' }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
      >
        <p className="text-[10px] text-gray-400 leading-relaxed">
          <span className="text-[#4f6cf7] font-medium">Entropy Visualizer</span> monitors the quality and quantity of entropy available for cryptographic operations. Real-time FIPS 140-3 compliant health tests ensure every random number is drawn from a properly conditioned entropy pool — with live visualization of bit distribution and source diversity.
        </p>
      </motion.div>
    </div>
  );
}

const tabContent = {
  overview: OverviewTab,
  forensics: ForensicsTab,
  entropy: EntropyTab,
};

export default function IPadDemo() {
  const [active, setActive] = useState('overview');

  return (
    <motion.div
      className="flex flex-col items-center"
      initial={{ opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true }}
      transition={{ duration: 0.6 }}
    >
      {/* Eyeline + Heading */}
      <motion.div
        className="text-center mb-10"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6 }}
      >
        <span className="inline-block text-[11px] font-mono tracking-[0.15em] text-[#4f6cf7] mb-3 uppercase">
          Command Center
        </span>
        <h2 className="text-2xl md:text-4xl font-semibold tracking-tight text-white mb-3 leading-tight">
          Full <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#4f6cf7] to-[#7c5cfc]">enterprise command</span> in your hands.
        </h2>
        <p className="text-sm text-gray-500 max-w-lg mx-auto">
          Complete infrastructure visibility, forensic auditing, and entropy monitoring — optimized for iPad with the full SNSX feature set.
        </p>
      </motion.div>

      {/* iPad frame */}
      <div
        className="relative"
        style={{
          width: 420,
          height: 560,
          perspective: 1200,
        }}
      >
        <motion.div
          className="absolute inset-0 rounded-[38px] overflow-hidden"
          style={{
            background: 'linear-gradient(150deg, #4a4a4e, #2c2c2e, #1c1c1e)',
            border: '2px solid #3a3a3c',
            boxShadow: `
              0 0 0 1px rgba(255,255,255,0.04),
              0 30px 80px rgba(0,0,0,0.6),
              0 0 60px rgba(79,108,247,0.03),
              inset 0 0 2px rgba(255,255,255,0.06)
            `,
          }}
          initial={{ rotateY: -8, rotateX: 4 }}
          whileInView={{ rotateY: 0, rotateX: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 1.2, delay: 0.4, ease: [0.25, 0.46, 0.45, 0.94] }}
        >
          {/* Screen */}
          <div
            className="absolute inset-[8px] rounded-[30px] overflow-hidden"
            style={{ background: '#0b0d15' }}
          >
            {/* Status bar - iPad style */}
            <div className="relative z-10 flex items-center justify-between px-6 h-6 text-[8px] font-semibold text-white/60"
              style={{ background: 'linear-gradient(180deg, rgba(11,13,21,0.95), transparent)' }}>
              <span>9:41</span>
              <div className="flex items-center gap-2">
                <svg width="14" height="8" viewBox="0 0 18 12" fill="none" stroke="currentColor" strokeWidth="1" opacity={0.6}>
                  <rect x="0.5" y="1.5" width="15" height="9" rx="1.5" />
                  <rect x="16" y="4" width="1.5" height="4" rx="0.5" />
                </svg>
                <svg width="16" height="8" viewBox="0 0 28 12" fill="none" opacity={0.6}>
                  <rect x="0.5" y="1.5" width="25" height="9" rx="1.5" fill="currentColor" opacity="0.3" />
                  <rect x="2" y="3" width="10" height="6" rx="1" fill="currentColor" />
                  <rect x="13.5" y="3" width="4" height="6" rx="0.5" fill="currentColor" opacity="0.5" />
                </svg>
              </div>
            </div>

            {/* Tab bar */}
            <div className="flex border-b border-white/[0.04]" style={{ background: '#0a0c14' }}>
              {tabs.map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActive(tab.id)}
                  className="flex-1 py-2 text-[9px] font-mono tracking-wider transition-all relative"
                  style={{
                    color: active === tab.id ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.25)',
                  }}
                >
                  {tab.label}
                  {active === tab.id && (
                    <motion.div
                      layoutId="ipadTabLine"
                      className="absolute bottom-0 left-2 right-2 h-0.5 rounded-full"
                      style={{ background: 'linear-gradient(90deg, #4f6cf7, #7c5cfc)' }}
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                    />
                  )}
                </button>
              ))}
            </div>

            {/* Content */}
            <div className="p-3" style={{ height: 'calc(100% - 72px)' }}>
              <AnimatePresence mode="wait">
                <motion.div
                  key={active}
                  className="h-full"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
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

          {/* iPad bezel top edge — camera dot */}
          <div className="absolute top-[8px] left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-[#1c1c1e] border border-[#3a3a3c]" />

          {/* Glass reflection */}
          <div
            className="absolute top-0 left-0 right-0 h-1/4 rounded-t-[38px] pointer-events-none"
            style={{
              background: 'linear-gradient(180deg, rgba(255,255,255,0.03) 0%, transparent 100%)',
            }}
          />
        </motion.div>
      </div>

      {/* Bottom stat badges */}
      <motion.div
        className="flex flex-wrap items-center justify-center gap-2 mt-6"
        initial={{ opacity: 0, y: 10 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ delay: 0.8, duration: 0.5 }}
      >
        {['Real-Time Monitoring', 'Immutable Audit', 'Entropy Health', 'Threat Radar'].map((badge, i) => (
          <div key={i}
            className="px-2 py-1 rounded-md text-[7px] font-mono tracking-wider"
            style={{
              background: 'rgba(79,108,247,0.06)',
              border: '1px solid rgba(79,108,247,0.12)',
              color: 'rgba(255,255,255,0.6)',
            }}
          >
            {badge}
          </div>
        ))}
      </motion.div>
    </motion.div>
  );
}
