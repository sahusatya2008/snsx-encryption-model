'use client';

import { useState, useEffect } from 'react';
import { Shield, FileText, CheckCircle, XCircle, Search, Download, RefreshCw, RotateCcw } from 'lucide-react';

export function AuditChainPanel() {
  const [entries, setEntries] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [verifyResult, setVerifyResult] = useState<any>(null);
  const [action, setAction] = useState('');
  const [userId, setUserId] = useState('');
  const [resource, setResource] = useState('');
  const [details, setDetails] = useState('');
  const [searchQ, setSearchQ] = useState('');
  const [searchResults, setSearchResults] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(false);

  const loadStats = async () => {
    try {
      const r = await fetch('/api/auditchain/stats');
      setStats(await r.json());
    } catch {}
  };

  const loadEntries = async () => {
    try {
      const r = await fetch('/api/auditchain/chain');
      const data = await r.json();
      setEntries(data.entries || []);
    } catch {}
  };

  useEffect(() => { loadStats(); loadEntries(); }, []);

  const append = async () => {
    if (!action || !userId || !resource) return;
    setLoading(true);
    try {
      await fetch('/api/auditchain/append', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, userId, resource, details }),
      });
      setAction(''); setUserId(''); setResource(''); setDetails('');
      await loadEntries();
      await loadStats();
    } catch {}
    setLoading(false);
  };

  const verify = async () => {
    try {
      const r = await fetch('/api/auditchain/verify');
      setVerifyResult(await r.json());
    } catch {}
  };

  const search = async () => {
    if (!searchQ) return;
    try {
      const r = await fetch(`/api/auditchain/search?q=${encodeURIComponent(searchQ)}`);
      const data = await r.json();
      setSearchResults(data.results || []);
    } catch {}
  };

  const exportChain = async (format: string) => {
    try {
      const r = await fetch(`/api/auditchain/export?format=${format}`);
      const data = format === 'json' ? JSON.stringify(await r.json(), null, 2) : await r.text();
      const blob = new Blob([data], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `auditchain.${format}`; a.click();
      URL.revokeObjectURL(url);
    } catch {}
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 mb-6">
        <Shield className="text-amber-400" size={24} />
        <div>
          <h2 className="text-lg font-semibold text-white">AuditChain</h2>
          <p className="text-xs text-gray-500">Tamper-Proof Audit Log — HMAC-SHA256 Hash Chain</p>
        </div>
      </div>

      {/* Stats + Verify */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="snsx-card p-3">
          <span className="text-[10px] text-gray-500 uppercase">Entries</span>
          <div className="text-lg font-bold text-white">{stats?.totalEntries || 0}</div>
        </div>
        <div className="snsx-card p-3">
          <span className="text-[10px] text-gray-500 uppercase">Integrity</span>
          <div className="flex items-center gap-1 mt-1">
            {stats?.verified ? <CheckCircle size={14} className="text-green-400" /> : stats ? <XCircle size={14} className="text-red-400" /> : null}
            <span className={stats?.verified ? 'text-green-400' : stats ? 'text-red-400' : 'text-gray-500'}>
              {stats?.verified ? 'Verified' : stats ? 'Tampered' : '—'}
            </span>
          </div>
        </div>
        <div className="snsx-card p-3">
          <span className="text-[10px] text-gray-500 uppercase">First Entry</span>
          <div className="text-[10px] text-gray-400 mt-1">{stats?.firstEntry ? new Date(stats.firstEntry).toLocaleDateString() : '—'}</div>
        </div>
        <div className="snsx-card p-3">
          <span className="text-[10px] text-gray-500 uppercase">Latest</span>
          <div className="text-[10px] text-gray-400 mt-1">{stats?.lastEntry ? new Date(stats.lastEntry).toLocaleDateString() : '—'}</div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button onClick={verify} className="snsx-button text-xs px-3 py-1.5 border border-amber-500/30 text-amber-400 hover:bg-amber-500/10">
          <CheckCircle size={10} /> Verify Integrity
        </button>
        <button onClick={() => exportChain('json')} className="snsx-button text-xs px-3 py-1.5 border border-gray-600 text-gray-400 hover:bg-gray-700/30">
          <Download size={10} /> Export JSON
        </button>
        <button onClick={() => exportChain('forensic')} className="snsx-button text-xs px-3 py-1.5 border border-gray-600 text-gray-400 hover:bg-gray-700/30">
          <FileText size={10} /> Forensic Report
        </button>
      </div>

      {verifyResult && (
        <div className={`p-3 rounded text-xs ${verifyResult.valid ? 'bg-green-500/10 border border-green-500/20 text-green-400' : 'bg-red-500/10 border border-red-500/20 text-red-400'}`}>
          {verifyResult.valid ? 'Chain verified: no tampering detected' : `Chain BROKEN at entry ${verifyResult.brokenAt}: ${verifyResult.errors?.join(', ')}`}
        </div>
      )}

      {/* Append Entry */}
      <div className="snsx-card p-5">
        <h3 className="text-sm font-medium text-white mb-3">Append Entry</h3>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <input className="snsx-input p-2 text-xs" value={action} onChange={e => setAction(e.target.value)} placeholder="Action" />
          <input className="snsx-input p-2 text-xs" value={userId} onChange={e => setUserId(e.target.value)} placeholder="User ID" />
          <input className="snsx-input p-2 text-xs" value={resource} onChange={e => setResource(e.target.value)} placeholder="Resource" />
          <input className="snsx-input p-2 text-xs" value={details} onChange={e => setDetails(e.target.value)} placeholder="Details" />
        </div>
        <button onClick={append} disabled={loading} className="snsx-button snsx-button-primary text-xs px-4 py-2 mt-2">
          <FileText size={12} /> Append
        </button>
      </div>

      {/* Search */}
      <div className="snsx-card p-5">
        <h3 className="text-sm font-medium text-white mb-3">Search</h3>
        <div className="flex gap-2">
          <input className="snsx-input flex-1 p-2 text-xs" value={searchQ} onChange={e => setSearchQ(e.target.value)} placeholder="Search action, user, resource..." onKeyDown={e => e.key === 'Enter' && search()} />
          <button onClick={search} className="snsx-button snsx-button-primary text-xs px-3 py-1.5"><Search size={10} /> Search</button>
        </div>
        {searchResults && (
          <div className="mt-2 space-y-1 max-h-40 overflow-y-auto">
            {searchResults.length === 0 && <p className="text-xs text-gray-500">No results</p>}
            {searchResults.map((e: any, i: number) => (
              <div key={i} className="p-2 bg-gray-800/30 rounded text-[10px] font-mono text-gray-400">
                <span className="text-gray-500">#{e.index}</span> {e.action} → {e.resource} by {e.userId}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Entries */}
      <div className="snsx-card p-5">
        <h3 className="text-sm font-medium text-white mb-3">Recent Entries</h3>
        <div className="space-y-1 max-h-80 overflow-y-auto">
          {entries.map((e: any, i: number) => (
            <div key={i} className="p-2 bg-gray-800/20 rounded text-[10px] font-mono">
              <span className="text-gray-500">#{e.index}</span>{' '}
              <span className="text-cyan-400">{e.action}</span>{' '}
              <span className="text-gray-400">→</span>{' '}
              <span className="text-white">{e.resource}</span>{' '}
              <span className="text-gray-600">by {e.userId}</span>
              <span className="text-gray-700 ml-2">{new Date(e.timestamp).toLocaleString()}</span>
            </div>
          ))}
          {entries.length === 0 && <p className="text-xs text-gray-500">No entries yet</p>}
        </div>
      </div>
    </div>
  );
}
