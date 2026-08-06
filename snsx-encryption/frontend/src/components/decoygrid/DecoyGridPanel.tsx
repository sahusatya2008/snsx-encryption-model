'use client';

import { useState, useEffect } from 'react';
import { Shield, Plus, Trash2, AlertTriangle, Copy, Check, Eye, EyeOff, Activity } from 'lucide-react';

const DECOY_TYPES = [
  { id: 'credentials', name: 'Database Credentials', description: 'Fake DB login' },
  { id: 'env', name: 'Environment Variables', description: 'API keys & secrets' },
  { id: 'ssh', name: 'SSH Private Key', description: 'Fake OpenSSH key' },
  { id: 'aws', name: 'AWS Credentials', description: 'AWS access keys' },
  { id: 'database', name: 'Database Dump', description: 'SQL with fake records' },
  { id: 'token', name: 'Access Tokens', description: 'GitHub/GitLab tokens' },
  { id: 'config', name: 'App Config', description: 'Server config with paths' },
  { id: 'wallet', name: 'Crypto Wallet', description: 'BTC/ETH keys' },
];

export function DecoyGridPanel() {
  const [decoys, setDecoys] = useState<any[]>([]);
  const [detections, setDetections] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [selectedType, setSelectedType] = useState('credentials');
  const [decoyName, setDecoyName] = useState('');
  const [showContent, setShowContent] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(false);

  const loadAll = async () => {
    try {
      const [dR, detR, sR] = await Promise.all([
        fetch('/api/decoygrid/decoys'),
        fetch('/api/decoygrid/detections'),
        fetch('/api/decoygrid/stats'),
      ]);
      setDecoys(await dR.json());
      setDetections(await detR.json());
      setStats(await sR.json());
    } catch {}
  };

  useEffect(() => { loadAll(); }, []);

  const createDecoy = async () => {
    if (!decoyName) return;
    setLoading(true);
    try {
      const r = await fetch('/api/decoygrid/decoy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: selectedType, name: decoyName }),
      });
      if (r.ok) {
        setDecoyName('');
        await loadAll();
      }
    } catch {}
    setLoading(false);
  };

  const deleteDecoy = async (id: string) => {
    try {
      await fetch(`/api/decoygrid/decoy/${id}`, { method: 'DELETE' });
      await loadAll();
    } catch {}
  };

  const simulateAccess = async (id: string) => {
    try {
      await fetch(`/api/decoygrid/decoy/${id}/access`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source: 'attacker@external', ip: '10.0.0.' + Math.floor(Math.random() * 255), userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }),
      });
      await loadAll();
    } catch {}
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 mb-6">
        <Shield className="text-red-400" size={24} />
        <div>
          <h2 className="text-lg font-semibold text-white">DecoyGrid</h2>
          <p className="text-xs text-gray-500">Deception Grid — Active Defense with Fake Credentials</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-3">
        <div className="snsx-card p-3 text-center">
          <div className="text-lg font-bold text-white">{stats?.totalDecoys || 0}</div>
          <div className="text-[9px] text-gray-500 uppercase">Total Decoys</div>
        </div>
        <div className="snsx-card p-3 text-center">
          <div className="text-lg font-bold text-green-400">{stats?.active || 0}</div>
          <div className="text-[9px] text-gray-500 uppercase">Active</div>
        </div>
        <div className="snsx-card p-3 text-center">
          <div className="text-lg font-bold text-red-400">{stats?.triggered || 0}</div>
          <div className="text-[9px] text-gray-500 uppercase">Triggered</div>
        </div>
        <div className="snsx-card p-3 text-center">
          <div className="text-lg font-bold text-amber-400">{stats?.totalDetections || 0}</div>
          <div className="text-[9px] text-gray-500 uppercase">Detections</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Create Decoy */}
        <div className="snsx-card p-4">
          <h3 className="text-sm font-medium text-white mb-3">Create Decoy</h3>
          <div className="space-y-2">
            <div>
              <label className="text-[10px] text-gray-500 uppercase">Type</label>
              <select className="snsx-input w-full p-2 text-xs mt-1" value={selectedType} onChange={e => setSelectedType(e.target.value)}>
                {DECOY_TYPES.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-[10px] text-gray-500 uppercase">Name</label>
              <input className="snsx-input w-full p-2 text-xs mt-1" value={decoyName} onChange={e => setDecoyName(e.target.value)} placeholder="production-db-creds" />
            </div>
            <button onClick={createDecoy} disabled={loading} className="snsx-button snsx-button-primary text-xs px-4 py-2">
              <Plus size={12} /> Create Decoy
            </button>
          </div>
        </div>

        {/* Decoys */}
        <div className="snsx-card p-4">
          <h3 className="text-sm font-medium text-white mb-3">Active Decoys</h3>
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {decoys.map(d => (
              <div key={d.id} className="p-2 bg-gray-800/20 rounded">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={`w-1.5 h-1.5 rounded-full ${d.status === 'active' ? 'bg-green-400' : 'bg-red-400'}`} />
                    <span className="text-xs text-white">{d.name}</span>
                    <span className="text-[9px] text-gray-600 bg-gray-800 px-1 py-0.5 rounded">{d.type}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => setShowContent(prev => ({ ...prev, [d.id]: !prev[d.id] }))} className="text-gray-500 hover:text-white">
                      {showContent[d.id] ? <EyeOff size={10} /> : <Eye size={10} />}
                    </button>
                    <button onClick={() => simulateAccess(d.id)} className="text-amber-500 hover:text-amber-400" title="Simulate access">
                      <Activity size={10} />
                    </button>
                    <button onClick={() => deleteDecoy(d.id)} className="text-gray-500 hover:text-red-400"><Trash2 size={10} /></button>
                  </div>
                </div>
                {showContent[d.id] && (
                  <div className="mt-1 p-2 bg-gray-900/50 rounded text-[9px] font-mono text-gray-400 whitespace-pre-wrap max-h-24 overflow-y-auto">
                    {d.content}
                  </div>
                )}
                {d.accessedAt && (
                  <div className="mt-1 text-[9px] text-red-400">Triggered {new Date(d.accessedAt).toLocaleString()}</div>
                )}
              </div>
            ))}
            {decoys.length === 0 && <p className="text-xs text-gray-500">No decoys yet</p>}
          </div>
        </div>
      </div>

      {/* Detections */}
      {detections.length > 0 && (
        <div className="snsx-card p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-white">Detections ({detections.length})</h3>
            <button onClick={() => fetch('/api/decoygrid/detections', { method: 'DELETE' }).then(loadAll)} className="text-[10px] text-gray-500 hover:text-red-400">Clear</button>
          </div>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {detections.map(d => (
              <div key={d.id} className={`p-2 rounded text-[10px] ${d.severity === 'critical' ? 'bg-red-500/10 border border-red-500/20' : 'bg-yellow-500/10 border border-yellow-500/20'}`}>
                <div className="flex items-center gap-2">
                  <AlertTriangle size={10} className={d.severity === 'critical' ? 'text-red-400' : 'text-yellow-400'} />
                  <span className="text-white">{d.decoyName}</span>
                  <span className="text-gray-500">accessed by</span>
                  <span className="text-cyan-400">{d.source}</span>
                  <span className="text-gray-600">{d.ip}</span>
                </div>
                <div className="text-gray-600 mt-0.5">{new Date(d.accessedAt).toLocaleString()}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
