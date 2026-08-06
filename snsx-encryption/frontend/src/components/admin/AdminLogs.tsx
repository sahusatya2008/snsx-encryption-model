'use client';

import { useState, useEffect } from 'react';
import { getAdminLogs } from '@/lib/api';
import { Activity, Shield, User, Lock, Search, ChevronDown, ChevronUp, Loader2, AlertCircle, Filter } from 'lucide-react';

const CATEGORIES = [
  { value: '', label: 'All Activities', icon: Activity },
  { value: 'auth', label: 'Auth', icon: User },
  { value: 'admin', label: 'Admin', icon: Shield },
  { value: 'crypto', label: 'Crypto (Anonymous)', icon: Lock },
];

export function AdminLogs() {
  const [logs, setLogs] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [category, setCategory] = useState('');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const fetchLogs = () => {
    setLoading(true);
    getAdminLogs(category || undefined, 200, 0)
      .then((r) => { setLogs(r.logs); setTotal(r.total); })
      .catch(() => setError('Failed to load logs'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchLogs(); }, [category]);

  const toggleExpand = (id: string) => {
    const next = new Set(expanded);
    if (next.has(id)) next.delete(id); else next.add(id);
    setExpanded(next);
  };

  const getCategoryStyle = (cat: string) => {
    switch (cat) {
      case 'auth': return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
      case 'admin': return 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20';
      case 'crypto': return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
      default: return 'bg-gray-500/10 text-gray-400 border-gray-500/20';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity size={20} className="text-indigo-400" />
          <h2 className="text-lg font-bold font-mono text-white">Activity Logs</h2>
          <span className="text-xs font-mono text-gray-500">({total} entries)</span>
        </div>
        <div className="flex gap-1">
          {CATEGORIES.map((c) => (
            <button
              key={c.value}
              onClick={() => setCategory(c.value)}
              className={`flex items-center gap-1 px-3 py-1.5 rounded text-[10px] font-mono border transition-colors ${
                category === c.value
                  ? 'bg-indigo-500/20 text-indigo-400 border-indigo-500/30'
                  : 'bg-white/[0.02] text-gray-500 border-[var(--snsx-border)] hover:text-gray-300'
              }`}
            >
              <c.icon size={10} /> {c.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-mono">
          <AlertCircle size={14} /> {error}
        </div>
      )}

      {loading ? (
        <div className="snsx-card p-8 text-center">
          <Loader2 size={24} className="animate-spin text-indigo-400 mx-auto" />
        </div>
      ) : (
        <div className="space-y-2">
          {logs.map((log) => (
            <div
              key={log.id}
              className="snsx-card overflow-hidden cursor-pointer hover:bg-white/[0.02] transition-colors"
              onClick={() => toggleExpand(log.id)}
            >
              <div className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-mono border ${getCategoryStyle(log.category)}`}>
                    {log.category}
                  </span>
                  <span className="text-xs font-mono text-gray-300 truncate">{log.action}</span>
                  {'username' in log && log.username && (
                    <span className="text-[10px] font-mono text-gray-500 truncate">by {log.username}</span>
                  )}
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-[10px] font-mono text-gray-600">{new Date(log.timestamp).toLocaleString()}</span>
                  {expanded.has(log.id) ? <ChevronUp size={14} className="text-gray-500" /> : <ChevronDown size={14} className="text-gray-500" />}
                </div>
              </div>

              {expanded.has(log.id) && (
                <div className="px-4 pb-4 border-t border-[var(--snsx-border)] pt-3">
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-[10px] font-mono">
                    <div>
                      <span className="text-gray-500">ID</span>
                      <p className="text-gray-300 mt-0.5 break-all">{log.id}</p>
                    </div>
                    <div>
                      <span className="text-gray-500">Timestamp</span>
                      <p className="text-gray-300 mt-0.5">{new Date(log.timestamp).toISOString()}</p>
                    </div>
                    <div>
                      <span className="text-gray-500">Category</span>
                      <p className="text-gray-300 mt-0.5">{log.category}</p>
                    </div>
                    <div>
                      <span className="text-gray-500">Action</span>
                      <p className="text-gray-300 mt-0.5">{log.action}</p>
                    </div>
                    {'userId' in log && (
                      <div>
                        <span className="text-gray-500">User ID</span>
                        <p className="text-gray-300 mt-0.5">{log.userId}</p>
                      </div>
                    )}
                    {'ip' in log && log.ip && (
                      <div>
                        <span className="text-gray-500">IP</span>
                        <p className="text-gray-300 mt-0.5">{log.ip}</p>
                      </div>
                    )}
                  </div>

                  {/* Details */}
                  <div className="mt-3">
                    <span className="text-gray-500 text-[10px] font-mono">Details</span>
                    <pre className="mt-1 p-2 rounded bg-black/30 text-[10px] font-mono text-gray-400 overflow-x-auto max-h-40">
                      {JSON.stringify(log.details, null, 2)}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          ))}

          {logs.length === 0 && (
            <div className="snsx-card p-8 text-center">
              <p className="text-sm font-mono text-gray-500">No log entries found</p>
            </div>
          )}
        </div>
      )}

      {/* Privacy info */}
      <div className="p-3 rounded-lg bg-gradient-to-r from-emerald-500/5 to-transparent border border-emerald-500/10">
        <p className="text-[10px] font-mono text-emerald-400 flex items-center gap-1">
          <Lock size={10} /> Crypto operation logs contain NO user identity information. Encrypt/decrypt/share actions cannot be linked to any user — even by administrators.
        </p>
      </div>
    </div>
  );
}
