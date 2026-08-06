'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const tabs = [
  { id: 'composer', label: 'Layer Composer' },
  { id: 'healing', label: 'Self-Healing' },
  { id: 'biometric', label: 'Bio-Key' },
];

const layers = [
  { name: 'XOR Obfuscation', color: '#4f6cf7', rounds: 3, icon: '⊕' },
  { name: 'ChaCha20', color: '#7c5cfc', rounds: 8, icon: '⟳' },
  { name: 'AES-256', color: '#28c840', rounds: 14, icon: '▣' },
  { name: 'Poly1305 MAC', color: '#f97316', rounds: 1, icon: '◎' },
  { name: 'SHA-3 Digest', color: '#ef4444', rounds: 24, icon: '#⃣' },
];

function ComposerDemo() {
  const [activeLayers, setActiveLayers] = useState([true, true, true, true, true]);
  const [animPhase, setAnimPhase] = useState(0);
  const [currentLayer, setCurrentLayer] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const int = setInterval(() => {
      setAnimPhase(p => (p + 1) % 60);
      setCurrentLayer(p => (p + 1) % layers.length);
    }, 800);
    intervalRef.current = int;
    return () => clearInterval(int);
  }, []);

  const toggleLayer = (i: number) => {
    setActiveLayers(prev => prev.map((v, j) => j === i ? !v : v));
  };

  return (
    <div className="space-y-4">
      {/* Pipeline visualization */}
      <div className="relative bg-black/30 rounded-lg border border-white/[0.03] p-3 overflow-hidden">
        <div className="flex items-center gap-1 mb-3">
          <span className="text-[9px] font-mono text-gray-500 tracking-wider uppercase">Encryption Pipeline</span>
          <span className="ml-auto flex items-center gap-1">
            <span className="w-1 h-1 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-[8px] font-mono text-gray-600">{activeLayers.filter(Boolean).length} layers active</span>
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {layers.map((layer, i) => (
            <motion.button
              key={i}
              onClick={() => toggleLayer(i)}
              className="relative flex-1 py-2.5 rounded-md text-[9px] font-mono tracking-wider transition-all cursor-pointer"
              style={{
                background: activeLayers[i] ? `${layer.color}15` : 'rgba(255,255,255,0.02)',
                border: `1px solid ${activeLayers[i] ? `${layer.color}30` : 'rgba(255,255,255,0.04)'}`,
                color: activeLayers[i] ? layer.color : 'rgba(255,255,255,0.2)',
                opacity: activeLayers[i] ? 1 : 0.4,
              }}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <div className="text-[11px] mb-0.5">{layer.icon}</div>
              <div>{activeLayers[i] ? layer.name : '✕'}</div>
              {activeLayers[i] && currentLayer === i && (
                <motion.div
                  className="absolute inset-0 rounded-md"
                  initial={{ opacity: 0.3 }}
                  animate={{ opacity: 0 }}
                  transition={{ duration: 0.8 }}
                  style={{ background: `${layer.color}20` }}
                />
              )}
            </motion.button>
          ))}
        </div>
        {/* Flow arrows */}
        <div className="flex items-center justify-between mt-2 px-1">
          <span className="text-[7px] font-mono text-gray-700">INPUT</span>
          {activeLayers.filter(Boolean).length > 1 && (
            <motion.div
              className="flex items-center gap-0.5"
              animate={{ opacity: [0.3, 1, 0.3] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            >
              {Array.from({ length: 3 }).map((_, i) => (
                <span key={i} className="text-[6px]" style={{ color: '#4f6cf7' }}>▶</span>
              ))}
            </motion.div>
          )}
          <span className="text-[7px] font-mono" style={{ color: '#28c840' }}>ENCRYPTED</span>
        </div>
      </div>

      {/* Recipe info */}
      <div className="grid grid-cols-2 gap-2">
        <div className="p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.03]">
          <p className="text-[9px] font-mono text-gray-500 mb-1">Selected Recipe</p>
          <p className="text-xs font-medium text-white/90">Maximum Security</p>
          <div className="flex items-center gap-2 mt-1.5 text-[8px] font-mono text-gray-600">
            <span>{activeLayers.filter(Boolean).length} layers</span>
            <span>·</span>
            <span>256-bit keys</span>
          </div>
        </div>
        <div className="p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.03]">
          <p className="text-[9px] font-mono text-gray-500 mb-1">Performance</p>
          <p className="text-xs font-medium text-white/90">1.8 GB/s</p>
          <motion.div
            className="h-0.5 rounded-full mt-1.5"
            style={{
              background: 'linear-gradient(90deg, #4f6cf7, #28c840)',
              width: `${60 + Math.sin(animPhase * 0.5) * 20}%`,
            }}
          />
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
          <span className="text-[#4f6cf7] font-medium">Layer Composer</span> lets you build custom encryption recipes by chaining cryptographic primitives. Toggle layers on/off, reorder them, and configure per-layer parameters — all visually. Enterprise-grade encryption tailored to your exact threat model.
        </p>
      </motion.div>
    </div>
  );
}

function HealingDemo() {
  const [fragments, setFragments] = useState(() =>
    Array.from({ length: 8 }, (_, i) => ({
      id: i,
      type: i < 5 ? 'data' as const : 'parity' as const,
      damaged: false,
      animDelay: i * 0.15,
    }))
  );
  const [phase, setPhase] = useState<'idle' | 'damaging' | 'repairing' | 'healed'>('idle');
  const [pulse, setPulse] = useState(0);

  useEffect(() => {
    const pInt = setInterval(() => setPulse(p => (p + 1) % 100), 60);
    return () => clearInterval(pInt);
  }, []);

  const startDemo = useCallback(() => {
    if (phase !== 'idle') return;
    setPhase('damaging');
    setTimeout(() => {
      setFragments(prev => prev.map((f, i) => i === 2 || i === 4 ? { ...f, damaged: true } : f));
      setTimeout(() => setPhase('repairing'), 600);
      setTimeout(() => {
        setFragments(prev => prev.map(f => ({ ...f, damaged: false })));
        setPhase('healed');
        setTimeout(() => setPhase('idle'), 2000);
      }, 1800);
    }, 400);
  }, [phase]);

  return (
    <div className="space-y-4">
      {/* Fragment grid */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-[9px] font-mono text-gray-500 tracking-wider uppercase">Ciphertext Fragments</span>
          <span className="flex items-center gap-1.5">
            <span className="text-[8px] font-mono text-gray-600">
              {fragments.filter(f => !f.damaged).length}/{fragments.length} intact
            </span>
            {phase === 'healed' && (
              <motion.span
                className="text-[8px] font-mono text-emerald-400"
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1 }}
              >
                ✓ REPAIRED
              </motion.span>
            )}
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {fragments.map((f, i) => (
            <motion.div
              key={f.id}
              className="relative p-2 rounded-md text-center overflow-hidden"
              style={{
                background: f.damaged
                  ? 'rgba(239,68,68,0.1)'
                  : f.type === 'data'
                    ? 'rgba(79,108,247,0.08)'
                    : 'rgba(40,200,64,0.08)',
                border: f.damaged
                  ? '1px solid rgba(239,68,68,0.3)'
                  : f.type === 'data'
                    ? '1px solid rgba(79,108,247,0.15)'
                    : '1px solid rgba(40,200,64,0.15)',
              }}
              animate={f.damaged ? {
                x: [0, -2, 2, -1, 1, 0],
                transition: { duration: 0.3 },
              } : phase === 'repairing' && {
                scale: [1, 1.1, 1],
                transition: { delay: f.animDelay, duration: 0.4 },
              }}
            >
              <div className="text-[9px] font-mono" style={{
                color: f.damaged ? '#ef4444' : f.type === 'data' ? '#4f6cf7' : '#28c840',
              }}>
                {f.damaged ? '✕' : f.type === 'data' ? '◈' : '◆'}
              </div>
              <div className="text-[7px] font-mono text-gray-600 mt-0.5">
                {f.type === 'data' ? `D${i + 1}` : `P${i - 4}`}
              </div>
              {f.damaged && (
                <motion.div
                  className="absolute inset-0 rounded-md"
                  initial={{ opacity: 0.4 }}
                  animate={{ opacity: [0.4, 0.1, 0.4] }}
                  transition={{ duration: 0.8, repeat: Infinity }}
                  style={{ background: 'rgba(239,68,68,0.1)' }}
                />
              )}
            </motion.div>
          ))}
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-2">
        <motion.button
          onClick={startDemo}
          className="flex-1 py-2 rounded-lg text-[10px] font-mono font-medium transition-all active:scale-[0.97]"
          style={{
            background: phase === 'idle'
              ? 'linear-gradient(135deg, #4f6cf7, #7c5cfc)'
              : phase === 'healed'
                ? 'rgba(40,200,64,0.15)'
                : 'rgba(255,255,255,0.04)',
            color: phase === 'idle' ? '#fff' : phase === 'healed' ? '#28c840' : 'rgba(255,255,255,0.3)',
            border: phase !== 'idle' ? '1px solid rgba(255,255,255,0.04)' : 'none',
          }}
          whileHover={phase === 'idle' ? { scale: 1.02 } : {}}
          whileTap={phase === 'idle' ? { scale: 0.98 } : {}}
        >
          {phase === 'idle' ? '▶ Simulate Damage & Repair' : phase === 'damaging' ? '⚠ Damaging...' : phase === 'repairing' ? '⟳ Reconstructing...' : '✓ Fully Repaired'}
        </motion.button>
      </div>

      {/* Stats + explanation */}
      <div className="grid grid-cols-3 gap-2">
        <div className="p-2 rounded-lg bg-white/[0.02] border border-white/[0.03] text-center">
          <p className="text-[10px] font-medium" style={{ color: '#4f6cf7' }}>5</p>
          <p className="text-[7px] font-mono text-gray-600 mt-0.5">Data Frags</p>
        </div>
        <div className="p-2 rounded-lg bg-white/[0.02] border border-white/[0.03] text-center">
          <p className="text-[10px] font-medium" style={{ color: '#28c840' }}>3</p>
          <p className="text-[7px] font-mono text-gray-600 mt-0.5">Parity Frags</p>
        </div>
        <div className="p-2 rounded-lg bg-white/[0.02] border border-white/[0.03] text-center">
          <p className="text-[10px] font-medium" style={{ color: '#f97316' }}>37.5%</p>
          <p className="text-[7px] font-mono text-gray-600 mt-0.5">Loss Tolerance</p>
        </div>
      </div>

      <motion.div
        className="p-2.5 rounded-lg border border-white/[0.04]"
        style={{ background: 'rgba(40,200,64,0.03)' }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
      >
        <p className="text-[10px] text-gray-400 leading-relaxed">
          <span className="text-emerald-400 font-medium">Self-Healing Ciphertext</span> uses Reed-Solomon erasure coding to create redundant parity fragments. Even if 37% of the ciphertext is corrupted or lost, the original data is fully recoverable — no backup needed, no re-encryption required.
        </p>
      </motion.div>
    </div>
  );
}

function BiometricDemo() {
  const [dots, setDots] = useState<{ x: number; y: number; t: number }[]>([]);
  const [score, setScore] = useState(0);
  const [phase, setPhase] = useState<'idle' | 'capturing' | 'matched' | 'mismatched'>('idle');
  const [keystrokes, setKeystrokes] = useState<{ dwell: number; flight: number }[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (phase !== 'capturing') return;
    const int = setInterval(() => {
      const dwell = 40 + Math.random() * 60;
      const flight = 20 + Math.random() * 40;
      setKeystrokes(prev => [...prev, { dwell, flight }].slice(-10));
      if (Math.random() > 0.6) {
        setDots(prev => [...prev, {
          x: 10 + Math.random() * 80,
          y: 10 + Math.random() * 80,
          t: Date.now(),
        }].slice(-30));
      }
    }, 300);
    return () => clearInterval(int);
  }, [phase]);

  const startCapture = useCallback(() => {
    if (phase !== 'idle') return;
    setPhase('capturing');
    setKeystrokes([]);
    setDots([]);
    setTimeout(() => {
      const matchScore = 75 + Math.random() * 20;
      setScore(matchScore);
      setPhase(matchScore > 80 ? 'matched' : 'mismatched');
      setTimeout(() => setPhase('idle'), 2500);
    }, 3000);
  }, [phase]);

  const avgDwell = keystrokes.length
    ? (keystrokes.reduce((a, b) => a + b.dwell, 0) / keystrokes.length).toFixed(0)
    : '—';
  const avgFlight = keystrokes.length
    ? (keystrokes.reduce((a, b) => a + b.flight, 0) / keystrokes.length).toFixed(0)
    : '—';

  return (
    <div className="space-y-4">
      {/* Keystroke visualization */}
      <div
        ref={containerRef}
        className="relative h-28 bg-black/30 rounded-lg border border-white/[0.03] overflow-hidden"
      >
        {/* Grid lines */}
        <svg className="absolute inset-0 w-full h-full">
          <defs>
            <pattern id="bioGrid" width="12" height="12" patternUnits="userSpaceOnUse">
              <path d="M 12 0 L 0 0 0 12" fill="none" stroke="rgba(255,255,255,0.02)" strokeWidth="0.3" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#bioGrid)" />
        </svg>

        {/* Dwell bars */}
        <div className="absolute inset-0 flex items-end gap-[2px] p-2">
          {keystrokes.map((k, i) => (
            <motion.div
              key={i}
              className="flex-1 rounded-t-sm"
              initial={{ height: 0 }}
              animate={{ height: `${k.dwell / 2}%` }}
              transition={{ duration: 0.3 }}
              style={{
                background: `linear-gradient(to top, rgba(124,92,252,0.3), rgba(79,108,247,0.6))`,
                opacity: 0.7 + (i / keystrokes.length) * 0.3,
              }}
            />
          ))}
        </div>

        {/* Mouse dots */}
        <AnimatePresence>
          {dots.map((d, i) => (
            <motion.div
              key={d.t}
              className="absolute w-1 h-1 rounded-full"
              style={{
                left: `${d.x}%`,
                top: `${d.y}%`,
                background: '#7c5cfc',
                boxShadow: '0 0 4px #7c5cfc80',
              }}
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 0.6, scale: 1 }}
              exit={{ opacity: 0, scale: 0 }}
              transition={{ duration: 0.4 }}
            />
          ))}
        </AnimatePresence>

        {/* Phase overlay */}
        {phase === 'matched' && (
          <motion.div
            className="absolute inset-0 flex items-center justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            style={{ background: 'rgba(40,200,64,0.05)' }}
          >
            <motion.span
              className="text-lg font-semibold"
              style={{ color: '#28c840' }}
              initial={{ scale: 0.5 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 300 }}
            >
              ✓ IDENTITY VERIFIED
            </motion.span>
          </motion.div>
        )}
        {phase === 'mismatched' && (
          <motion.div
            className="absolute inset-0 flex items-center justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            style={{ background: 'rgba(239,68,68,0.05)' }}
          >
            <motion.span
              className="text-lg font-semibold"
              style={{ color: '#ef4444' }}
              initial={{ scale: 0.5 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 300 }}
            >
              ✕ NO MATCH
            </motion.span>
          </motion.div>
        )}
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-2">
        <div className="p-2 rounded-lg bg-white/[0.02] border border-white/[0.03] text-center">
          <p className="text-[10px] font-medium text-white/90">{avgDwell}ms</p>
          <p className="text-[7px] font-mono text-gray-600 mt-0.5">Avg Dwell</p>
        </div>
        <div className="p-2 rounded-lg bg-white/[0.02] border border-white/[0.03] text-center">
          <p className="text-[10px] font-medium text-white/90">{avgFlight}ms</p>
          <p className="text-[7px] font-mono text-gray-600 mt-0.5">Avg Flight</p>
        </div>
        <div className="p-2 rounded-lg bg-white/[0.02] border border-white/[0.03] text-center">
          <p className="text-[10px] font-medium" style={{
            color: score > 80 ? '#28c840' : score > 60 ? '#f97316' : '#ef4444',
          }}>
            {score > 0 ? `${score.toFixed(0)}%` : '—'}
          </p>
          <p className="text-[7px] font-mono text-gray-600 mt-0.5">Match Score</p>
        </div>
      </div>

      {/* Action */}
      <motion.button
        onClick={startCapture}
        className="w-full py-2 rounded-lg text-[10px] font-mono font-medium transition-all active:scale-[0.97]"
        style={{
          background: phase === 'idle'
            ? 'linear-gradient(135deg, #7c5cfc, #4f6cf7)'
            : phase === 'matched'
              ? 'rgba(40,200,64,0.15)'
              : phase === 'mismatched'
                ? 'rgba(239,68,68,0.1)'
                : 'rgba(255,255,255,0.04)',
          color: phase === 'idle' ? '#fff' : phase === 'matched' ? '#28c840' : phase === 'mismatched' ? '#ef4444' : 'rgba(255,255,255,0.3)',
        }}
        whileHover={phase === 'idle' ? { scale: 1.02 } : {}}
        whileTap={phase === 'idle' ? { scale: 0.98 } : {}}
      >
        {phase === 'idle' ? '▶ Capture Typing Pattern' :
         phase === 'capturing' ? '⟳ Analyzing keystroke rhythm...' :
         phase === 'matched' ? `✓ Verified — ${score.toFixed(0)}% match` :
         `✕ No match — ${score.toFixed(0)}% similarity`}
      </motion.button>

      {/* Explanation */}
      <motion.div
        className="p-2.5 rounded-lg border border-white/[0.04]"
        style={{ background: 'rgba(124,92,252,0.03)' }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
      >
        <p className="text-[10px] text-gray-400 leading-relaxed">
          <span className="text-[#7c5cfc] font-medium">Bio-Key Derivation</span> extracts entropy from your unique typing rhythm — dwell time (key hold duration) and flight time (gap between keys) — combined with mouse movement patterns. This behavioral fingerprint generates a 256-bit key that exists only when you type. No stored secret. No hardware token. Just you.
        </p>
      </motion.div>
    </div>
  );
}

const tabContent = {
  composer: ComposerDemo,
  healing: HealingDemo,
  biometric: BiometricDemo,
};

export default function NewFeatureDemo() {
  const [active, setActive] = useState('composer');
  const [hasInteracted, setHasInteracted] = useState(false);

  return (
    <div>
      {/* Section header inline — follows existing pattern */}
      <motion.div
        className="max-w-2xl mx-auto text-center mb-12 md:mb-16"
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.7, ease: [0.25, 0.46, 0.45, 0.94] }}
      >
        <span className="inline-block text-[11px] font-mono tracking-[0.15em] text-[#4f6cf7] mb-4 uppercase">
          NEXT-GEN CRYPTO
        </span>
        <h2 className="text-2xl md:text-4xl font-semibold tracking-tight text-white mb-4 leading-tight">
          Encryption features <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#4f6cf7] to-[#7c5cfc]">nobody else has.</span>
        </h2>
        <p className="text-sm md:text-base text-gray-400 leading-relaxed">
          Three revolutionary cryptographic primitives — composable encryption pipelines, self-repairing ciphertext, and biometric key derivation. Available exclusively in SNSX.
        </p>
      </motion.div>

      {/* Mac-style window */}
      <motion.div
        className="rounded-xl overflow-hidden border border-white/[0.06] shadow-2xl max-w-lg mx-auto"
        style={{
          background: '#0d0f16',
          boxShadow: '0 20px 60px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.03), 0 0 80px rgba(79,108,247,0.04)',
        }}
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.8, delay: 0.2, ease: [0.25, 0.46, 0.45, 0.94] }}
      >
        {/* Title bar */}
        <div className="flex items-center gap-2 px-4 h-9 border-b border-white/[0.04]" style={{ background: '#11131c' }}>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-[#ff5f57]" />
            <div className="w-2.5 h-2.5 rounded-full bg-[#febc2e]" />
            <div className="w-2.5 h-2.5 rounded-full bg-[#28c840]" />
          </div>
          <span className="text-[10px] font-mono text-gray-500 flex-1 text-center tracking-wide">
            snsx — advanced features
          </span>
          <div className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-[8px] font-mono text-gray-600">DEMO</span>
          </div>
        </div>

        {/* Tab bar */}
        <div className="flex border-b border-white/[0.04]" style={{ background: '#0a0c14' }}>
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => { setActive(tab.id); setHasInteracted(true); }}
              className="flex-1 py-2.5 text-[10px] font-mono tracking-wider transition-all relative"
              style={{
                color: active === tab.id ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.25)',
              }}
            >
              {tab.label}
              {active === tab.id && (
                <motion.div
                  layoutId="featureTabLine"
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
      </motion.div>

      {/* Bottom stat row */}
      <motion.div
        className="grid grid-cols-3 gap-4 md:gap-8 max-w-2xl mx-auto mt-10"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ delay: 0.4, duration: 0.6 }}
      >
        {[
          { value: '5', label: 'Encryption Layers' },
          { value: '37%', label: 'Loss Tolerance' },
          { value: '256-bit', label: 'Biometric Key' },
        ].map((s, i) => (
          <motion.div key={i} className="text-center"
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.5 + i * 0.1 }}
          >
            <p className="text-lg md:text-2xl font-semibold bg-gradient-to-r from-[#4f6cf7] to-[#7c5cfc] bg-clip-text text-transparent">{s.value}</p>
            <p className="text-[10px] font-mono text-gray-500 mt-1 tracking-wider uppercase">{s.label}</p>
          </motion.div>
        ))}
      </motion.div>
    </div>
  );
}
