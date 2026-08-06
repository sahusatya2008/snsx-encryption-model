'use client';

import { useState, useEffect, useCallback } from 'react';
import { Settings, Shield, Activity, Users, HardDrive, RefreshCw, Lock, Eye, BarChart3, Loader2, Cpu } from 'lucide-react';
import { getAdminMetrics, getAdminLayers, getAdminConfig, getHealth, getDeepHealth } from '@/lib/api';

export function AdminPanel() {
  const [metrics, setMetrics] = useState<any>(null);
  const [layers, setLayers] = useState<any>(null);
  const [config, setConfig] = useState<any>(null);
  const [health, setHealth] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [m, l, c, h] = await Promise.all([
        getAdminMetrics(),
        getAdminLayers(),
        getAdminConfig(),
        getHealth(),
      ]);
      setMetrics(m);
      setLayers(l);
      setConfig(c);
      setHealth(h);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
    const interval = setInterval(fetchAll, 5000);
    return () => clearInterval(interval);
  }, [fetchAll]);

  const formatUptime = (seconds: number) => {
    const d = Math.floor(seconds / 86400);
    const h = Math.floor((seconds % 86400) / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    return `${d}d ${h}h ${m}m ${s}s`;
  };

  if (loading) {
    return (
      <div className="snsx-card p-12 flex items-center justify-center">
        <Loader2 size={24} className="animate-spin text-gray-500" />
      </div>
    );
  }

  const opsValue = metrics?.totalEncryptions + metrics?.totalDecryptions || 0;
  const memUsage = metrics?.memory?.heapUsed ? (metrics.memory.heapUsed / 1024 / 1024).toFixed(0) : 'N/A';
  const cpuUser = metrics?.cpu?.user ? (metrics.cpu.user / 1000000).toFixed(1) : 'N/A';
  const uptime = metrics?.uptimeHuman || (health?.uptime ? formatUptime(health.uptime) : 'N/A');

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-red-500/10">
            <Settings size={20} className="text-red-400" />
          </div>
          <div>
            <h2 className="text-lg font-bold font-mono text-white">Command Center</h2>
            <p className="text-xs font-mono text-gray-500">SNSX Engine Administration</p>
          </div>
        </div>
        <button onClick={fetchAll} className="snsx-button-ghost text-sm flex items-center gap-2">
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-500/10 text-red-400 text-sm font-mono border border-red-500/20">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Operations', value: opsValue.toLocaleString(), icon: Activity, color: 'text-indigo-400' },
          { label: 'Uptime', value: uptime, icon: Cpu, color: 'text-cyan-400' },
          { label: 'Memory Usage', value: `${memUsage} MB`, icon: HardDrive, color: 'text-emerald-400' },
          { label: 'CPU Time', value: `${cpuUser}s`, icon: BarChart3, color: 'text-yellow-400' },
        ].map((stat) => (
          <div key={stat.label} className="snsx-card p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-mono text-gray-500">{stat.label}</span>
              <stat.icon size={16} className={stat.color} />
            </div>
            <p className={`text-2xl font-bold font-mono ${stat.color}`}>{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="snsx-card p-6">
          <h3 className="text-sm font-mono text-gray-400 mb-4 flex items-center gap-2">
            <Shield size={14} /> Engine Status
          </h3>
          <div className="space-y-3">
            {[
              { label: 'Engine Version', value: health?.engine || 'N/A' },
              { label: 'Encryption Layers', value: `${health?.layers || config?.layersEnabled || 10}/10 Active` },
              { label: 'Engine Mode', value: config?.offlineMode ? 'Offline' : 'Online' },
              { label: 'Memory Wiping', value: config?.memoryWiping ? 'Enabled' : 'Disabled' },
              { label: 'Hardware Binding', value: config?.hardwareBinding ? 'Active' : 'Inactive' },
              { label: 'Distributed Storage', value: config?.distributedStorage ? 'Available' : 'Not configured' },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between py-1">
                <span className="text-xs font-mono text-gray-400">{item.label}</span>
                <div className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  <span className="text-xs font-mono text-emerald-400">{item.value}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="snsx-card p-6">
          <h3 className="text-sm font-mono text-gray-400 mb-4 flex items-center gap-2">
            <Lock size={14} /> Encryption Layers
          </h3>
          <div className="space-y-2">
            {(layers?.layers || []).map((layer: any) => (
              <div key={layer.id} className="flex items-center justify-between py-1.5 px-2 rounded bg-white/[0.02]">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-gray-500 w-6">L{layer.id + 1}</span>
                  <span className="text-xs font-mono text-gray-300">{layer.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-gray-600">{layer.status}</span>
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
