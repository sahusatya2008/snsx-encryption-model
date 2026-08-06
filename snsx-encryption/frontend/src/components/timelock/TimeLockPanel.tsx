'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Clock, Shield, Key, Users, Heart, Eye, EyeOff,
  Plus, Trash2, AlertTriangle, CheckCircle, Copy, RefreshCw,
} from 'lucide-react';
import {
  createTimeLockVault, getTimeLockVaults, timeLockHeartbeat,
  accessTimeLockVault, deleteTimeLockVault,
} from '@/lib/api';

export function TimeLockPanel() {
  const [tab, setTab] = useState<'create' | 'vaults'>('vaults');
  const [name, setName] = useState('');
  const [secret, setSecret] = useState('');
  const [numShares, setNumShares] = useState(5);
  const [threshold, setThreshold] = useState(3);
  const [heartbeatMinutes, setHeartbeatMinutes] = useState(30);
  const [expiresMinutes, setExpiresMinutes] = useState(525600);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [vaults, setVaults] = useState<any[]>([]);
  const [createdShares, setCreatedShares] = useState<any[] | null>(null);
  const [selectedVault, setSelectedVault] = useState<any>(null);
  const [showSecret, setShowSecret] = useState(false);

  useEffect(() => { loadVaults(); }, []);

  const loadVaults = async () => {
    try {
      const res = await getTimeLockVaults();
      setVaults(res.vaults || []);
    } catch { /* ignore */ }
  };

  const handleCreate = async () => {
    if (!name || !secret) { setError('Name and secret are required'); return; }
    setLoading(true); setError(''); setSuccess(''); setCreatedShares(null);
    try {
      const res = await createTimeLockVault({
        name, secret, numShares, threshold, heartbeatMinutes, expiresAfterMinutes: expiresMinutes,
      });
      setCreatedShares(res.shares);
      setSuccess(`Vault "${name}" created! Save these shares — they cannot be recovered.`);
      await loadVaults();
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  };

  const handleHeartbeat = async (id: string) => {
    try {
      const res = await timeLockHeartbeat(id);
      await loadVaults();
    } catch { /* ignore */ }
  };

  const handleAccess = async (vault: any) => {
    if (!vault.shares || vault.shares.length < vault.threshold) {
      setError('Insufficient shares to access this vault');
      return;
    }
    setLoading(true); setError('');
    try {
      const res = await accessTimeLockVault(vault.id, vault.shares);
      setSelectedVault({ ...vault, revealed: res.secret });
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  };

  const handleDelete = async (id: string) => {
    try { await deleteTimeLockVault(id); await loadVaults(); }
    catch { /* ignore */ }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setSuccess('Copied to clipboard');
    setTimeout(() => setSuccess(''), 2000);
  };

  const formatTimeLeft = (vault: any) => {
    const now = Date.now();
    const sinceHb = now - vault.lastHeartbeat;
    const untilExpire = vault.expiresAt - now;
    if (vault.status === 'released' || vault.status === 'claimed') return 'Released/Claimed';
    if (sinceHb > vault.heartbeatInterval) return '⚠️ Heartbeat MISSED';
    const minsLeft = Math.round((vault.heartbeatInterval - sinceHb) / 60000);
    return `❤️ ${minsLeft}m remaining`;
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">SNSX TimeLock Vault</h2>
          <p className="text-[11px] font-mono text-gray-500 mt-0.5">
            Shamir Secret Sharing + Dead Man's Switch — encrypted digital inheritance
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Clock size={16} className="text-amber-400" />
          <span className="text-[10px] font-mono text-amber-400">Threshold Cryptography</span>
        </div>
      </div>

      <div className="flex gap-1.5">
        {(['vaults', 'create'] as const).map(t => (
          <button key={t} onClick={() => { setTab(t); setError(''); setSuccess(''); }}
            className={`flex-1 py-2.5 rounded-lg text-[10px] font-mono border transition-colors flex items-center justify-center gap-1.5 ${
              tab === t
                ? 'border-amber-500/50 bg-amber-500/[0.06] text-amber-400'
                : 'border-white/[0.06] text-gray-500 hover:text-gray-400'
            }`}
          >
            {t === 'vaults' ? <Key size={12} /> : <Plus size={12} />}
            {t === 'vaults' ? 'My Vaults' : 'Create Vault'}
          </button>
        ))}
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 flex items-start gap-2">
          <AlertTriangle size={14} className="text-red-400 mt-0.5 shrink-0" />
          <p className="text-[10px] font-mono text-red-400">{error}</p>
        </div>
      )}

      {success && (
        <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-3 flex items-start gap-2">
          <CheckCircle size={14} className="text-emerald-400 mt-0.5 shrink-0" />
          <p className="text-[10px] font-mono text-emerald-400">{success}</p>
        </div>
      )}

      {tab === 'create' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-4">
            <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
              <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-3">Vault Configuration</h3>
              <div className="space-y-3">
                <div>
                  <label className="text-[8px] font-mono text-gray-500 uppercase">Vault Name</label>
                  <input value={name} onChange={e => setName(e.target.value)}
                    placeholder="e.g., My Crypto Wallet Keys"
                    className="w-full mt-1 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 placeholder-gray-600 focus:outline-none focus:border-amber-500/50"
                  />
                </div>
                <div>
                  <label className="text-[8px] font-mono text-gray-500 uppercase">Secret Data</label>
                  <textarea value={secret} onChange={e => setSecret(e.target.value)}
                    placeholder="The secret you want to protect (passwords, crypto keys, will...)"
                    className="w-full mt-1 h-20 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 placeholder-gray-600 focus:outline-none focus:border-amber-500/50 resize-none"
                  />
                </div>
              </div>
            </div>

            <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
              <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-3">Shamir's Secret Sharing</h3>
              <div className="space-y-3">
                <div>
                  <label className="text-[8px] font-mono text-gray-500">Total Shares (N)</label>
                  <input type="number" min={2} max={255} value={numShares} onChange={e => setNumShares(Math.max(2, parseInt(e.target.value) || 5))}
                    className="w-full mt-1 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 focus:outline-none focus:border-amber-500/50"
                  />
                  <p className="text-[7px] font-mono text-gray-600 mt-1">Number of shares to split the key into</p>
                </div>
                <div>
                  <label className="text-[8px] font-mono text-gray-500">Threshold (M) — Required to Unlock</label>
                  <input type="number" min={2} max={numShares} value={threshold} onChange={e => setThreshold(Math.max(2, Math.min(numShares, parseInt(e.target.value) || 3)))}
                    className="w-full mt-1 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 focus:outline-none focus:border-amber-500/50"
                  />
                  <p className="text-[7px] font-mono text-gray-600 mt-1">Minimum shares needed to reconstruct (M-of-N)</p>
                </div>
              </div>
            </div>

            <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
              <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-3">Dead Man's Switch</h3>
              <div className="space-y-3">
                <div>
                  <label className="text-[8px] font-mono text-gray-500">Heartbeat Interval (minutes)</label>
                  <input type="number" min={1} value={heartbeatMinutes} onChange={e => setHeartbeatMinutes(parseInt(e.target.value) || 30)}
                    className="w-full mt-1 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 focus:outline-none focus:border-amber-500/50"
                  />
                  <p className="text-[7px] font-mono text-gray-600 mt-1">How often you must check in to keep the vault sealed</p>
                </div>
                <div>
                  <label className="text-[8px] font-mono text-gray-500">Auto-Release After (minutes)</label>
                  <div className="flex items-center gap-2">
                    <input type="number" min={1} value={expiresMinutes} onChange={e => setExpiresMinutes(parseInt(e.target.value) || 525600)}
                      className="flex-1 mt-1 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 focus:outline-none focus:border-amber-500/50"
                    />
                    <span className="text-[8px] font-mono text-gray-500 mt-1">({Math.round(expiresMinutes / 1440)} days)</span>
                  </div>
                  <p className="text-[7px] font-mono text-gray-600 mt-1">If you miss heartbeats beyond this time, the vault auto-opens</p>
                </div>
              </div>
            </div>

            <button onClick={handleCreate} disabled={loading}
              className="w-full py-3 rounded-lg border border-amber-500/30 bg-amber-500/[0.06] text-[10px] font-mono text-amber-400 hover:bg-amber-500/[0.1] transition-colors disabled:opacity-40 flex items-center justify-center gap-2"
            >
              {loading ? (
                <><motion.svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                  animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}>
                  <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83" strokeLinecap="round" />
                </motion.svg> Creating Vault...</>
              ) : (<><Shield size={14} /> Create TimeLock Vault</>)}
            </button>
          </div>

          <div className="space-y-4">
            {createdShares ? (
              <div className="bg-amber-500/5 border border-amber-500/20 rounded-lg p-4">
                <h3 className="text-[9px] font-mono text-amber-400 uppercase tracking-wider mb-3">⚠️ Key Shares — SAVE THESE</h3>
                <p className="text-[8px] font-mono text-gray-400 mb-3">
                  These shares can reconstruct your secret. Distribute them to your heirs.
                  The vault requires {threshold} of {numShares} shares to unlock.
                </p>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {createdShares.map((s: any) => (
                    <div key={s.id} className="bg-white/[0.03] border border-white/[0.06] rounded p-2 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-[9px] font-mono text-amber-400">Share #{s.id}</span>
                        <span className="text-[7px] font-mono text-gray-500 truncate max-w-[180px]">{s.share.slice(0, 32)}...</span>
                      </div>
                      <button onClick={() => copyToClipboard(JSON.stringify({ id: s.id, share: s.share }))}
                        className="text-gray-500 hover:text-amber-400">
                        <Copy size={12} />
                      </button>
                    </div>
                  ))}
                </div>
                <button onClick={() => copyToClipboard(JSON.stringify({ vaultId: createdShares[0]?.vaultId, shares: createdShares }))}
                  className="w-full mt-3 py-2 rounded border border-amber-500/30 text-[9px] font-mono text-amber-400 hover:bg-amber-500/[0.06] flex items-center justify-center gap-1"
                >
                  <Copy size={12} /> Copy All Shares
                </button>
              </div>
            ) : (
              <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
                <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-3">How It Works</h3>
                <div className="space-y-2 text-[9px] font-mono text-gray-400">
                  <div className="flex items-start gap-2">
                    <span className="text-amber-400 mt-0.5">1.</span>
                    <span>Your secret is encrypted with AES-256-GCM</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-amber-400 mt-0.5">2.</span>
                    <span>The encryption key is split via Shamir's Secret Sharing over GF(2⁸)</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-amber-400 mt-0.5">3.</span>
                    <span>M of N shares required to reconstruct — no single point of failure</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-amber-400 mt-0.5">4.</span>
                    <span>You send periodic "heartbeats" to keep the vault sealed</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-amber-400 mt-0.5">5.</span>
                    <span>If heartbeats stop + timer expires → vault auto-releases to heirs</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'vaults' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-[9px] font-mono text-gray-500">{vaults.length} vault(s)</p>
            <button onClick={loadVaults} className="text-gray-500 hover:text-gray-300"><RefreshCw size={14} /></button>
          </div>

          {vaults.length === 0 ? (
            <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-8 text-center">
              <Key size={32} className="mx-auto text-gray-600 mb-3" />
              <p className="text-[11px] font-mono text-gray-500">No vaults yet. Create one to protect your digital legacy.</p>
            </div>
          ) : (
            vaults.map((v: any) => (
              <div key={v.id} className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Shield size={14} className={v.status === 'active' ? 'text-emerald-400' : 'text-red-400'} />
                    <span className="text-[11px] font-mono text-white/90">{v.name}</span>
                    <span className={`text-[8px] font-mono px-1.5 py-0.5 rounded ${
                      v.status === 'active' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'
                    }`}>{v.status}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[8px] font-mono text-gray-500">{v.numShares}s/{v.threshold}t</span>
                    <button onClick={() => handleHeartbeat(v.id)} className="text-gray-500 hover:text-emerald-400" title="Send Heartbeat">
                      <Heart size={12} />
                    </button>
                    <button onClick={() => handleDelete(v.id)} className="text-gray-500 hover:text-red-400">
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
                <div className="text-[8px] font-mono text-gray-500">
                  <span>{formatTimeLeft(v)}</span>
                  <span className="ml-3">Created {new Date(v.createdAt).toLocaleDateString()}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
