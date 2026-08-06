'use client';

import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';

interface Session {
  id: string; username: string; region: string; ip: string;
  protocol: string; connected: string; duration: number;
  upload: number; download: number; device: string;
}

interface Server {
  id: string; region: string; city: string; load: number;
  users: number; uptime: number; status: 'healthy' | 'degraded' | 'offline';
}

const initialSessions: Session[] = [
  { id: '1', username: 'alex@co.io', region: 'in-mum', ip: '10.42.1.12', protocol: 'WireGuard', connected: '12m ago', duration: 1842, upload: 142.3, download: 1892.1, device: 'MacBook Pro' },
  { id: '2', username: 'jane@tech.com', region: 'sg-sin', ip: '10.42.2.45', protocol: 'SNSX-Tunnel', connected: '45m ago', duration: 8703, upload: 567.8, download: 4102.5, device: 'iPhone 15' },
  { id: '3', username: 'bob@sys.io', region: 'gb-lon', ip: '10.42.3.78', protocol: 'OpenVPN', connected: '2h ago', duration: 12401, upload: 234.1, download: 980.3, device: 'Windows PC' },
  { id: '4', username: 'sarah@data.co', region: 'de-fra', ip: '10.42.4.34', protocol: 'WireGuard', connected: '5m ago', duration: 342, upload: 45.6, download: 234.8, device: 'Linux Server' },
  { id: '5', username: 'mike@cloud.io', region: 'us-nyc', ip: '10.42.5.90', protocol: 'IKEv2', connected: '30m ago', duration: 5601, upload: 890.2, download: 3401.9, device: 'MacBook Air' },
];

const servers: Server[] = [
  { id: 'in-mum', region: 'India', city: 'Mumbai', load: 42, users: 128, uptime: 99.97, status: 'healthy' },
  { id: 'sg-sin', region: 'Singapore', city: 'Singapore', load: 58, users: 94, uptime: 99.99, status: 'healthy' },
  { id: 'gb-lon', region: 'UK', city: 'London', load: 67, users: 203, uptime: 99.95, status: 'healthy' },
  { id: 'de-fra', region: 'Germany', city: 'Frankfurt', load: 35, users: 67, uptime: 99.88, status: 'healthy' },
  { id: 'jp-tyo', region: 'Japan', city: 'Tokyo', load: 81, users: 156, uptime: 97.20, status: 'degraded' },
  { id: 'us-nyc', region: 'US', city: 'New York', load: 54, users: 312, uptime: 99.93, status: 'healthy' },
];

function formatDuration(s: number) {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h}h ${m}m`;
}

export function AdminVpn() {
  const [sessions, setSessions] = useState(initialSessions);
  const [totalTraffic, setTotalTraffic] = useState({ up: 0, down: 0 });
  const totalUsers = sessions.length;
  const totalBandwidth = sessions.reduce((a, s) => a + s.download + s.upload, 0);

  useEffect(() => {
    const int = setInterval(() => {
      setSessions(prev => prev.map(s => ({
        ...s,
        upload: +(s.upload + Math.random() * 2).toFixed(1),
        download: +(s.download + Math.random() * 5).toFixed(1),
        duration: s.duration + 60,
      })));
      setTotalTraffic(prev => ({
        up: +(prev.up + Math.random() * 0.5).toFixed(1),
        down: +(prev.down + Math.random() * 2).toFixed(1),
      }));
    }, 5000);
    return () => clearInterval(int);
  }, []);

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Active Sessions', value: String(totalUsers), color: '#4f6cf7' },
          { label: 'Bandwidth', value: `${totalBandwidth.toFixed(0)} MB`, color: '#7c5cfc' },
          { label: 'Servers Online', value: `${servers.filter(s => s.status !== 'offline').length}/${servers.length}`, color: '#22c55e' },
          { label: 'Avg Load', value: `${Math.round(servers.reduce((a, s) => a + s.load, 0) / servers.length)}%`, color: '#eab308' },
        ].map((stat, i) => (
          <motion.div key={i} className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
          >
            <p className="text-[10px] font-mono text-gray-500 tracking-wider uppercase">{stat.label}</p>
            <p className="text-xl font-semibold mt-1" style={{ color: stat.color }}>{stat.value}</p>
          </motion.div>
        ))}
      </div>

      {/* Server health */}
      <div>
        <h3 className="text-[11px] font-mono text-gray-400 tracking-wider uppercase mb-3">Server Health</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {servers.map((srv, i) => (
            <motion.div key={srv.id}
              className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-3"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-white/80">{srv.city}, {srv.region}</span>
                <span className={`text-[8px] font-mono px-1.5 py-0.5 rounded-full ${
                  srv.status === 'healthy' ? 'bg-emerald-400/10 text-emerald-400' :
                  srv.status === 'degraded' ? 'bg-yellow-400/10 text-yellow-400' :
                  'bg-red-400/10 text-red-400'
                }`}>{srv.status}</span>
              </div>
              <div className="space-y-1 text-[9px] font-mono text-gray-500">
                <div className="flex justify-between"><span>Load</span><span style={{ color: srv.load > 75 ? '#ef4444' : srv.load > 50 ? '#eab308' : '#22c55e' }}>{srv.load}%</span></div>
                <div className="flex justify-between"><span>Users</span><span>{srv.users}</span></div>
                <div className="flex justify-between"><span>Uptime</span><span>{srv.uptime}%</span></div>
              </div>
              {/* Load bar */}
              <div className="mt-2 h-1 rounded-full bg-white/[0.04] overflow-hidden">
                <div className="h-full rounded-full transition-all" style={{
                  width: `${srv.load}%`,
                  background: srv.load > 75 ? '#ef4444' : srv.load > 50 ? '#eab308' : '#4f6cf7',
                }} />
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Active sessions */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-[11px] font-mono text-gray-400 tracking-wider uppercase">Active Sessions</h3>
          <div className="flex items-center gap-2 text-[9px] font-mono text-gray-600">
            <span>↓ {(sessions.reduce((a, s) => a + s.download, 0)).toFixed(0)} MB</span>
            <span>↑ {(sessions.reduce((a, s) => a + s.upload, 0)).toFixed(0)} MB</span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[11px] font-mono">
            <thead>
              <tr className="text-gray-600 border-b border-white/[0.04]">
                <th className="text-left py-2 pr-3 font-normal">User</th>
                <th className="text-left py-2 pr-3 font-normal">Region</th>
                <th className="text-left py-2 pr-3 font-normal">IP</th>
                <th className="text-left py-2 pr-3 font-normal">Protocol</th>
                <th className="text-left py-2 pr-3 font-normal">Duration</th>
                <th className="text-right py-2 pr-3 font-normal">Download</th>
                <th className="text-right py-2 font-normal">Upload</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => (
                <tr key={s.id} className="border-b border-white/[0.02] hover:bg-white/[0.01] transition-colors">
                  <td className="py-2 pr-3 text-gray-300">{s.username}</td>
                  <td className="py-2 pr-3 text-gray-400">{s.region}</td>
                  <td className="py-2 pr-3 text-gray-400">{s.ip}</td>
                  <td className="py-2 pr-3">
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-white/[0.04] text-gray-400">{s.protocol}</span>
                  </td>
                  <td className="py-2 pr-3 text-gray-400">{formatDuration(s.duration)}</td>
                  <td className="py-2 pr-3 text-right text-gray-400">{(s.download / 1024).toFixed(1)} GB</td>
                  <td className="py-2 text-right text-gray-400">{(s.upload / 1024).toFixed(1)} GB</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between mt-3 text-[9px] font-mono text-gray-600">
          <span>Live traffic: ↓ {totalTraffic.down.toFixed(1)} Mbps · ↑ {totalTraffic.up.toFixed(1)} Mbps</span>
          <button className="text-[#4f6cf7] hover:underline">Refresh</button>
        </div>
      </div>
    </div>
  );
}
