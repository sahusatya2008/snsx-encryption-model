'use client';

import { useEffect, useState } from 'react';

export function LoadingScreen() {
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState('Initializing SNSX Engine...');

  const phases = [
    { at: 10, text: 'Initializing SNSX Engine...' },
    { at: 25, text: 'Loading Entropy Pool...' },
    { at: 40, text: 'Initializing Encryption Layers...' },
    { at: 55, text: 'Calibrating Quantum Permutations...' },
    { at: 70, text: 'Establishing Secure Memory State...' },
    { at: 85, text: 'Armoring Cryptographic Pipeline...' },
    { at: 95, text: 'Finalizing Security Protocols...' },
  ];

  useEffect(() => {
    const interval = setInterval(() => {
      setProgress(prev => {
        const next = prev + Math.random() * 3 + 0.5;
        if (next >= 100) {
          clearInterval(interval);
          return 100;
        }
        return next;
      });
    }, 100);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const current = [...phases].reverse().find(p => progress >= p.at);
    if (current) setPhase(current.text);
  }, [progress]);

  return (
    <div className="fixed inset-0 bg-[var(--snsx-darker)] flex flex-col items-center justify-center z-50">
      <div className="relative mb-12">
        <div className="text-6xl font-bold font-mono">
          <span className="snsx-text-gradient">SNSX</span>
          <span className="text-white/30 ml-2">v1.0</span>
        </div>
        <div className="absolute -top-4 -right-4 w-3 h-3 bg-[var(--snsx-accent)] rounded-full animate-ping" />
      </div>

      <div className="w-72 space-y-4">
        <div className="h-1 bg-white/10 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400 rounded-full transition-all duration-300 ease-out"
            style={{ width: `${Math.min(progress, 100)}%` }}
          />
        </div>
        <p className="text-sm font-mono text-gray-400 text-center">{phase}</p>
        <p className="text-xs font-mono text-gray-600 text-center">
          {Math.round(progress)}%
        </p>
      </div>

      <div className="absolute bottom-8 left-1/2 -translate-x-1/2">
        <div className="flex gap-1">
          {Array.from({ length: 32 }).map((_, i) => (
            <div
              key={i}
              className="w-0.5 h-4 bg-gradient-to-t from-transparent to-indigo-500/30 animate-pulse"
              style={{ animationDelay: `${i * 50}ms`, opacity: progress > i * 3 ? 1 : 0.1 }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
