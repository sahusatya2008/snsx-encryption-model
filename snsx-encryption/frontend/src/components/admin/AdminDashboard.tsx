'use client';

import { useState, useEffect } from 'react';
import { getAdminStats } from '@/lib/api';
import { Users, Activity, Server, Shield, Cpu, HardDrive, Clock, Wifi } from 'lucide-react';

export function AdminDashboard() {
  const [stats, setStats] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getAdminStats()
      .then(setStats)
      .catch(() => setError('Failed to load stats'));
  }, []);

  if (error) {
    return (
      <div className="snsx-card p-8 text-center">
        <p className="text-sm font-mono text-red-400">{error}</p>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="snsx-card p-8 text-center">
        <div className="animate-pulse space-y-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-16 rounded-lg bg-white/[0.03]" />)}
        </div>
      </div>
    );
  }

  const cards = [
    { icon: Users, label: 'Total Users', value: stats.users.total, sub: `${stats.users.active} active &middot; ${stats.users.admins} admins`, color: 'text-blue-400' },
    { icon: Shield, label: 'Auth Events', value: stats.logs.auth, sub: `${stats.logs.admin} admin actions`, color: 'text-indigo-400' },
    { icon: Activity, label: 'Crypto Ops', value: stats.logs.crypto, sub: 'Anonymous (no user link)', color: 'text-emerald-400' },
    { icon: Server, label: 'Total Logs', value: stats.logs.total, sub: 'All system activities', color: 'text-cyan-400' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => (
          <div key={c.label} className="snsx-card p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-mono text-gray-500 mb-1">{c.label}</p>
                <p className={`text-2xl font-bold font-mono ${c.color}`}>{c.value}</p>
                <p className="text-[10px] font-mono text-gray-600 mt-1" dangerouslySetInnerHTML={{ __html: c.sub }} />
              </div>
              <c.icon size={24} className={`${c.color} opacity-50`} />
            </div>
          </div>
        ))}
      </div>

      {/* Server Status */}
      <div className="snsx-card p-6">
        <h3 className="text-sm font-bold font-mono text-gray-300 mb-4 flex items-center gap-2">
          <Server size={14} className="text-indigo-400" /> Server Status
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs font-mono">
          <div>
            <span className="text-gray-500">Node</span>
            <p className="text-gray-300 mt-0.5">{stats.server.nodeVersion}</p>
          </div>
          <div>
            <span className="text-gray-500">Uptime</span>
            <p className="text-gray-300 mt-0.5">{Math.floor(stats.server.uptime)}s</p>
          </div>
          <div>
            <span className="text-gray-500">Memory</span>
            <p className="text-gray-300 mt-0.5">{Math.round(stats.server.memory.rss / 1024 / 1024)} MB</p>
          </div>
          <div>
            <span className="text-gray-500">Timestamp</span>
            <p className="text-gray-300 mt-0.5">{new Date(stats.server.timestamp).toLocaleTimeString()}</p>
          </div>
        </div>
      </div>

      {/* Privacy Guarantee */}
      <div className="p-4 rounded-xl bg-gradient-to-r from-indigo-500/5 via-transparent to-emerald-500/5 border border-indigo-500/10">
        <h3 className="text-xs font-bold font-mono text-gray-400 mb-2 flex items-center gap-2">
          <Shield size={12} className="text-emerald-400" /> Privacy Architecture
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[10px] font-mono">
          <div className="p-2 rounded bg-white/[0.02]">
            <p className="text-emerald-400 font-bold mb-1">Auth Logs</p>
            <p className="text-gray-500">Tied to user identity — login, register, profile changes</p>
          </div>
          <div className="p-2 rounded bg-white/[0.02]">
            <p className="text-yellow-400 font-bold mb-1">Admin Logs</p>
            <p className="text-gray-500">Tied to admin who performed the action</p>
          </div>
          <div className="p-2 rounded bg-white/[0.02]">
            <p className="text-cyan-400 font-bold mb-1">Crypto Logs</p>
            <p className="text-gray-500">Completely anonymous — no user ID, no IP, no session. Encrypt/decrypt/share operations cannot be linked to any user.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
