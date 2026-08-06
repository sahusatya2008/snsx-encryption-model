'use client';

import { ReactNode } from 'react';

export default function MacWindow({
  title,
  children,
  className = '',
  accent = '#4f6cf7',
}: {
  title: string;
  children: ReactNode;
  className?: string;
  accent?: string;
}) {
  return (
    <div
      className={`rounded-xl overflow-hidden border border-white/[0.06] shadow-2xl ${className}`}
      style={{
        background: '#0d0f16',
        boxShadow: `0 20px 60px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.03), 0 0 40px ${accent}08`,
      }}
    >
      {/* Title bar */}
      <div
        className="flex items-center gap-2 px-4 h-9 border-b border-white/[0.04]"
        style={{ background: '#11131c' }}
      >
        <div className="flex items-center gap-1.5">
          <div className="w-2.5 h-2.5 rounded-full bg-[#ff5f57]" />
          <div className="w-2.5 h-2.5 rounded-full bg-[#febc2e]" />
          <div className="w-2.5 h-2.5 rounded-full bg-[#28c840]" />
        </div>
        <span className="text-[10px] font-mono text-gray-500 flex-1 text-center tracking-wide">
          {title}
        </span>
        <div className="w-12" />
      </div>

      {/* Content */}
      <div className="p-5 md:p-6">
        {children}
      </div>
    </div>
  );
}
