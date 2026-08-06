'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Shield, Plus, Trash2, FileText, Download, Lock, Globe, AlertTriangle, CheckCircle, Server, Eye, EyeOff } from 'lucide-react';
import { membraneCreateWorkspace, membraneListWorkspaces, membraneGetWorkspace, membraneDeleteWorkspace } from '@/lib/api';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
import { getToken } from '@/lib/api';

export function MembranePanel() {
  const [tab, setTab] = useState<'list' | 'create'>('list');
  const [wsName, setWsName] = useState('');
  const [allowNetwork, setAllowNetwork] = useState(false);
  const [allowExec, setAllowExec] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [workspaces, setWorkspaces] = useState<any[]>([]);
  const [selectedWs, setSelectedWs] = useState<any>(null);
  const [showAudit, setShowAudit] = useState(false);

  useEffect(() => { loadWorkspaces(); }, []);

  const loadWorkspaces = async () => {
    try {
      const res = await membraneListWorkspaces();
      setWorkspaces(res.workspaces || []);
    } catch { /* ignore */ }
  };

  const handleCreate = async () => {
    if (!wsName) { setError('Workspace name is required'); return; }
    setLoading(true); setError('');
    try {
      const policy = { allowNetwork, allowExec, maxFileSize: 10 * 1024 * 1024, allowedExtensions: ['*'], auditLevel: 'all' as const };
      await membraneCreateWorkspace(wsName, policy);
      setWsName('');
      await loadWorkspaces();
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  };

  const handleSelect = async (id: string) => {
    try {
      const res = await membraneGetWorkspace(id);
      setSelectedWs(res.workspace);
    } catch { setSelectedWs(null); }
  };

  const handleDelete = async (id: string) => {
    try { await membraneDeleteWorkspace(id); await loadWorkspaces(); if (selectedWs?.id === id) setSelectedWs(null); }
    catch { /* ignore */ }
  };

  const handleFileUpload = async (wsId: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    const token = getToken();
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    try {
      const res = await fetch(`${API_BASE}/api/membrane/workspaces/${wsId}/upload`, { method: 'POST', headers, body: form });
      if (!res.ok) throw new Error((await res.json()).error);
      handleSelect(wsId);
    } catch (err: any) { setError(err.message); }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">SNSX Membrane</h2>
          <p className="text-[11px] font-mono text-gray-500 mt-0.5">
            Encrypted sandboxed workspaces with file policies and full audit trails
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Shield size={16} className="text-teal-400" />
          <span className="text-[10px] font-mono text-teal-400">Encrypted Sandbox</span>
        </div>
      </div>

      <div className="flex gap-1.5">
        {(['list', 'create'] as const).map(t => (
          <button key={t} onClick={() => { setTab(t); setError(''); setSelectedWs(null); }}
            className={`flex-1 py-2.5 rounded-lg text-[10px] font-mono border transition-colors flex items-center justify-center gap-1.5 ${
              tab === t
                ? 'border-teal-500/50 bg-teal-500/[0.06] text-teal-400'
                : 'border-white/[0.06] text-gray-500 hover:text-gray-400'
            }`}
          >
            {t === 'list' ? <Server size={12} /> : <Plus size={12} />}
            {t === 'list' ? 'Workspaces' : 'Create Workspace'}
          </button>
        ))}
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 flex items-start gap-2">
          <AlertTriangle size={14} className="text-red-400 mt-0.5 shrink-0" />
          <p className="text-[10px] font-mono text-red-400">{error}</p>
        </div>
      )}

      {tab === 'create' && (
        <div className="max-w-lg mx-auto space-y-4">
          <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
            <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-3">New Workspace</h3>
            <div className="space-y-3">
              <input value={wsName} onChange={e => setWsName(e.target.value)}
                placeholder="Workspace name"
                className="w-full px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 placeholder-gray-600 focus:outline-none focus:border-teal-500/50"
              />
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={allowNetwork} onChange={e => setAllowNetwork(e.target.checked)}
                  className="rounded bg-white/[0.03] border border-white/[0.08] text-teal-500 focus:ring-teal-500" />
                <span className="text-[10px] font-mono text-gray-400">Allow network access</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={allowExec} onChange={e => setAllowExec(e.target.checked)}
                  className="rounded bg-white/[0.03] border border-white/[0.08] text-teal-500 focus:ring-teal-500" />
                <span className="text-[10px] font-mono text-gray-400">Allow file execution</span>
              </label>
            </div>
          </div>
          <button onClick={handleCreate} disabled={loading}
            className="w-full py-3 rounded-lg border border-teal-500/30 bg-teal-500/[0.06] text-[10px] font-mono text-teal-400 hover:bg-teal-500/[0.1] transition-colors disabled:opacity-40 flex items-center justify-center gap-2"
          >
            {loading ? (
              <><motion.svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}>
                <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83" strokeLinecap="round" />
              </motion.svg> Creating...</>
            ) : (<><Plus size={14} /> Create Workspace</>)}
          </button>
        </div>
      )}

      {tab === 'list' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-3">
            <p className="text-[9px] font-mono text-gray-500">{workspaces.length} workspace(s)</p>
            {workspaces.length === 0 ? (
              <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-8 text-center">
                <Server size={32} className="mx-auto text-gray-600 mb-3" />
                <p className="text-[11px] font-mono text-gray-500">No workspaces yet</p>
              </div>
            ) : (
              workspaces.map((ws: any) => (
                <div key={ws.id} onClick={() => handleSelect(ws.id)}
                  className={`bg-white/[0.02] border rounded-lg p-3 cursor-pointer transition-colors ${
                    selectedWs?.id === ws.id ? 'border-teal-500/30' : 'border-white/[0.04] hover:border-white/[0.08]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Lock size={14} className={ws.encrypted ? 'text-emerald-400' : 'text-gray-500'} />
                      <span className="text-[11px] font-mono text-white/90">{ws.name}</span>
                    </div>
                    <button onClick={e => { e.stopPropagation(); handleDelete(ws.id); }}
                      className="text-gray-500 hover:text-red-400"><Trash2 size={12} /></button>
                  </div>
                  <div className="flex items-center gap-3 mt-1 text-[8px] font-mono text-gray-600">
                    <span>{ws.files?.length || 0} files</span>
                    <span>{ws.auditLog?.length || 0} audit entries</span>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="space-y-4">
            {selectedWs ? (
              <>
                <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
                  <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-3">{selectedWs.name}</h3>
                  <div className="space-y-1 text-[8px] font-mono text-gray-500">
                    <p>Encrypted: {selectedWs.encrypted ? 'Yes' : 'No'}</p>
                    <p>Network: {selectedWs.policy?.allowNetwork ? 'Allowed' : 'Blocked'}</p>
                    <p>Execution: {selectedWs.policy?.allowExec ? 'Allowed' : 'Blocked'}</p>
                    <p>Max file size: {((selectedWs.policy?.maxFileSize || 0) / 1024 / 1024).toFixed(1)} MB</p>
                  </div>
                </div>

                <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider">Files ({selectedWs.files?.length || 0})</h3>
                  </div>
                  <div className="space-y-1">
                    {selectedWs.files?.map((f: any) => (
                      <div key={f.id} className="flex items-center justify-between p-2 rounded bg-white/[0.02]">
                        <div className="flex items-center gap-2">
                          <FileText size={12} className="text-gray-500" />
                          <span className="text-[9px] font-mono text-gray-300">{f.name}</span>
                          <span className="text-[7px] font-mono text-gray-600">({(f.size / 1024).toFixed(1)} KB)</span>
                        </div>
                        <a href={`${API_BASE}/api/membrane/workspaces/${selectedWs.id}/files/${f.id}`}
                          className="text-gray-500 hover:text-teal-400" target="_blank" rel="noopener noreferrer">
                          <Download size={12} />
                        </a>
                      </div>
                    ))}
                    {(!selectedWs.files || selectedWs.files.length === 0) && (
                      <p className="text-[9px] font-mono text-gray-600 text-center py-4">No files uploaded yet</p>
                    )}
                  </div>
                  <div className="mt-3">
                    <label className="block w-full py-2 rounded border border-dashed border-white/[0.08] text-[9px] font-mono text-gray-500 text-center cursor-pointer hover:border-white/[0.15]">
                      Upload File to Workspace
                      <input type="file" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) handleFileUpload(selectedWs.id, f); }} />
                    </label>
                  </div>
                </div>

                <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider">Audit Log</h3>
                    <button onClick={() => setShowAudit(!showAudit)} className="text-gray-500 hover:text-gray-300">
                      {showAudit ? <EyeOff size={12} /> : <Eye size={12} />}
                    </button>
                  </div>
                  {showAudit && (
                    <div className="max-h-40 overflow-y-auto space-y-1">
                      {selectedWs.auditLog?.slice().reverse().map((entry: any, i: number) => (
                        <div key={i} className="flex items-start gap-2 text-[7px] font-mono">
                          <span className={`${entry.status === 'blocked' ? 'text-red-400' : 'text-emerald-400'} shrink-0`}>
                            {entry.status === 'blocked' ? '✗' : '✓'}
                          </span>
                          <span className="text-gray-600">{new Date(entry.timestamp).toLocaleTimeString()}</span>
                          <span className="text-gray-400">{entry.action}</span>
                          <span className="text-gray-600 truncate">{entry.detail}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-8 text-center">
                <Shield size={32} className="mx-auto text-gray-600 mb-3" />
                <p className="text-[11px] font-mono text-gray-500">Select a workspace to view its contents and policies</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
