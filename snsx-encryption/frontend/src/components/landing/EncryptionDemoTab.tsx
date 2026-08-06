'use client';

import { useState, useEffect, useRef } from 'react';
import MacWindow from './MacWindow';

function hexByte() {
  return Math.random().toString(16).padStart(2, '0').slice(0, 2);
}

function hexRow(len = 8) {
  return Array.from({ length: len }, () => hexByte()).join(' ');
}

export default function EncryptionDemoTab() {
  const [data, setData] = useState({
    input1: hexRow(),
    input2: hexRow(),
    output1: hexRow(),
    output2: hexRow(),
    key: hexRow(4),
    speed: '2.4',
    progress: 0,
  });
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setData({
        input1: hexRow(),
        input2: hexRow(),
        output1: hexRow(),
        output2: hexRow(),
        key: hexRow(4),
        speed: (Math.random() * 10 + 1).toFixed(1),
        progress: 0,
      });
    }, 1200);

    const progressInterval = setInterval(() => {
      setProgress((p) => {
        const next = p + 0.02;
        return next >= 1 ? 0 : next;
      });
    }, 50);

    return () => { clearInterval(interval); clearInterval(progressInterval); };
  }, []);

  return (
    <MacWindow title="encryption engine — live demo" accent="#28c840">
      <div className="space-y-5">
        {/* Input */}
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#4f6cf7]" />
            <span className="text-[11px] font-mono text-[#4f6cf7] tracking-wider">INPUT</span>
          </div>
          <div className="font-mono text-[11px] text-gray-500 space-y-1 bg-black/30 rounded-lg p-3 border border-white/[0.03]">
            <p className="tracking-wide">0x{data.input1}</p>
            <p className="tracking-wide">0x{data.input2}</p>
          </div>
        </div>

        {/* Arrow */}
        <div className="flex justify-center">
          <div className="w-8 h-[1px] bg-[#4f6cf7]/30 relative">
            <div className="absolute right-0 top-1/2 -translate-y-1/2 w-1.5 h-1.5 border-t border-r border-[#4f6cf7]/40 rotate-45" />
          </div>
        </div>

        {/* Engine */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-[11px] font-mono text-emerald-400 tracking-wider">AES-256-GCM ENGINE</span>
            </div>
            <span className="text-[10px] font-mono text-gray-600">Key: 0x{data.key}...</span>
          </div>

          {/* Progress */}
          <div className="h-1.5 rounded-full bg-white/[0.04] overflow-hidden mb-3">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#4f6cf7] to-[#28c840] transition-all duration-50"
              style={{ width: `${progress * 100}%` }}
            />
          </div>

          <div className="flex justify-between text-[10px] font-mono text-gray-600">
            <span>Rounds: 14</span>
            <span>Speed: {data.speed} GB/s</span>
            <span>{Math.round(progress * 100)}%</span>
          </div>
        </div>

        {/* Arrow */}
        <div className="flex justify-center">
          <div className="w-8 h-[1px] bg-emerald-400/30 relative">
            <div className="absolute right-0 top-1/2 -translate-y-1/2 w-1.5 h-1.5 border-t border-r border-emerald-400/40 rotate-45" />
          </div>
        </div>

        {/* Output */}
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <span className="text-[11px] font-mono text-emerald-400 tracking-wider">ENCRYPTED</span>
          </div>
          <div className="font-mono text-[11px] text-emerald-400/70 space-y-1 bg-black/30 rounded-lg p-3 border border-white/[0.03]">
            <p className="tracking-wide">0x{data.output1}</p>
            <p className="tracking-wide">0x{data.output2}</p>
          </div>
        </div>
      </div>
    </MacWindow>
  );
}
