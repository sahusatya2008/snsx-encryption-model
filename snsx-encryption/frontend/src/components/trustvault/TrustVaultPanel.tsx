'use client';

import { useState, useEffect } from 'react';
import { Shield, Plus, Trash2, Key, RotateCw, Eye, EyeOff, Copy, Check, Share2, Download } from 'lucide-react';

const ALGORITHMS = [
  { id: 'aes-256-gcm', name: 'AES-256-GCM' },
  { id: 'aes-128-gcm', name: 'AES-128-GCM' },
  { id: 'chacha20-poly1305', name: 'ChaCha20-Poly1305' },
];

export function TrustVaultPanel() {
  const [vaults, setVaults] = useState<any[]>([]);
  const [selectedVault, setSelectedVault] = useState<any>(null);
  const [vaultName, setVaultName] = useState('');
  const [keyName, setKeyName] = useState('');
  const [keyAlgorithm, setKeyAlgorithm] = useState('aes-256-gcm');
  const [revealedKeys, setRevealedKeys] = useState<Record<string, string>>({});
  const [recoveryShares, setRecoveryShares] = useState<any>(null);
  const [recoverInput, setRecoverInput] = useState('');
  const [recoverResult, setRecoverResult] = useState('');
  const [loading, setLoading] = useState(false);

  const loadVaults = async () => {
    try {
      const r = await fetch('/api/trustvault/vaults');
      setVaults(await r.json());
    } catch {}
  };

  useEffect(() => { loadVaults(); }, []);

  const createVault = async () => {
    if (!vaultName) return;
    setLoading(true);
    try {
      const r = await fetch('/api/trustvault/vault', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: vaultName }),
      });
      await r.json();
      setVaultName('');
      await loadVaults();
    } catch {}
    setLoading(false);
  };

  const selectVault = async (id: string) => {
    try {
      const r = await fetch(`/api/trustvault/vault/${id}`);
      setSelectedVault(await r.json());
      setRevealedKeys({});
    } catch {}
  };

  const generateKey = async () => {
    if (!keyName || !selectedVault) return;
    setLoading(true);
    try {
      await fetch(`/api/trustvault/vault/${selectedVault.id}/key`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: keyName, algorithm: keyAlgorithm, keySize: keyAlgorithm.includes('256') ? 32 : 16, purpose: 'encryption' }),
      });
      setKeyName('');
      await selectVault(selectedVault.id);
    } catch {}
    setLoading(false);
  };

  const revealKey = async (keyId: string) => {
    if (!selectedVault) return;
    try {
      const r = await fetch(`/api/trustvault/vault/${selectedVault.id}/key/${keyId}/reveal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (r.ok) {
        const { key } = await r.json();
        setRevealedKeys(prev => ({ ...prev, [keyId]: key }));
      }
    } catch {}
  };

  const revokeKey = async (keyId: string) => {
    if (!selectedVault) return;
    try {
      await fetch(`/api/trustvault/vault/${selectedVault.id}/key/${keyId}/revoke`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      await selectVault(selectedVault.id);
    } catch {}
  };

  const rotateKey = async (keyId: string) => {
    if (!selectedVault) return;
    try {
      await fetch(`/api/trustvault/vault/${selectedVault.id}/key/${keyId}/rotate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      await selectVault(selectedVault.id);
    } catch {}
  };

  const socialSplit = async () => {
    try {
      const secret = crypto.getRandomValues(new Uint8Array(32));
      const hex = Array.from(secret).map(b => b.toString(16).padStart(2, '0')).join('');
      const r = await fetch('/api/trustvault/social-recovery/split', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret: hex, totalShares: 5, threshold: 3 }),
      });
      setRecoveryShares(await r.json());
    } catch {}
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 mb-6">
        <Shield className="text-blue-400" size={24} />
        <div>
          <h2 className="text-lg font-semibold text-white">TrustVault</h2>
          <p className="text-xs text-gray-500">Key Management Infrastructure — Generation, Rotation, Recovery</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Vault List */}
        <div className="snsx-card p-4">
          <h3 className="text-xs font-medium text-white mb-3">Key Vaults</h3>
          <div className="flex gap-1 mb-3">
            <input className="snsx-input flex-1 p-1.5 text-xs" value={vaultName} onChange={e => setVaultName(e.target.value)} placeholder="New vault..." onKeyDown={e => e.key === 'Enter' && createVault()} />
            <button onClick={createVault} className="snsx-button snsx-button-primary text-[10px] px-2 py-1"><Plus size={10} /></button>
          </div>
          <div className="space-y-1 max-h-80 overflow-y-auto">
            {vaults.map((v: any) => (
              <button key={v.id} onClick={() => selectVault(v.id)}
                className={`w-full text-left p-2 rounded text-xs ${selectedVault?.id === v.id ? 'bg-blue-500/10 border border-blue-500/30' : 'bg-gray-800/30 border border-gray-700/30'} text-gray-300 hover:bg-gray-700/30`}>
                {v.name}
                <span className="text-gray-600 ml-2">({v.keyCount} keys)</span>
              </button>
            ))}
            {vaults.length === 0 && <p className="text-xs text-gray-600">No vaults yet</p>}
          </div>
        </div>

        {/* Vault Content */}
        <div className="lg:col-span-3 space-y-4">
          {selectedVault ? (
            <>
              <div className="snsx-card p-4">
                <h3 className="text-sm font-medium text-white mb-2">{selectedVault.name}</h3>
                <p className="text-[10px] text-gray-500">{selectedVault.keys?.length || 0} keys</p>
              </div>

              {/* Generate Key */}
              <div className="snsx-card p-4">
                <h4 className="text-xs font-medium text-white mb-2">Generate Key</h4>
                <div className="flex gap-2">
                  <input className="snsx-input flex-1 p-1.5 text-xs" value={keyName} onChange={e => setKeyName(e.target.value)} placeholder="Key name..." />
                  <select className="snsx-input text-xs p-1.5" value={keyAlgorithm} onChange={e => setKeyAlgorithm(e.target.value)}>
                    {ALGORITHMS.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                  <button onClick={generateKey} disabled={loading} className="snsx-button snsx-button-primary text-xs px-3 py-1.5">
                    <Key size={12} /> Generate
                  </button>
                </div>
              </div>

              {/* Keys */}
              <div className="space-y-2">
                {selectedVault.keys?.map((k: any) => (
                  <div key={k.id} className={`snsx-card p-3 ${k.revoked ? 'opacity-50' : ''}`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Key size={12} className={k.revoked ? 'text-red-400' : 'text-blue-400'} />
                        <span className="text-xs text-white">{k.name}</span>
                        <span className="text-[9px] text-gray-600 bg-gray-800 px-1.5 py-0.5 rounded">{k.algorithm}</span>
                        {k.revoked && <span className="text-[9px] text-red-400 bg-red-500/10 px-1.5 py-0.5 rounded">REVOKED</span>}
                      </div>
                      <div className="flex items-center gap-1">
                        <button onClick={() => revealKey(k.id)} className="text-gray-500 hover:text-white" title="Reveal key">
                          {revealedKeys[k.id] ? <EyeOff size={10} /> : <Eye size={10} />}
                        </button>
                        <button onClick={() => rotateKey(k.id)} className="text-gray-500 hover:text-blue-400" title="Rotate">
                          <RotateCw size={10} />
                        </button>
                        <button onClick={() => revokeKey(k.id)} className="text-gray-500 hover:text-red-400" title="Revoke">
                          <Trash2 size={10} />
                        </button>
                      </div>
                    </div>
                    {revealedKeys[k.id] && (
                      <div className="mt-2 p-2 bg-blue-500/5 border border-blue-500/10 rounded text-[9px] font-mono text-blue-400 break-all">
                        {revealedKeys[k.id]}
                      </div>
                    )}
                    <div className="mt-1 text-[9px] text-gray-600 font-mono">FP: {k.fingerprint}</div>
                  </div>
                ))}
                {(!selectedVault.keys || selectedVault.keys.length === 0) && (
                  <p className="text-xs text-gray-500">No keys in this vault</p>
                )}
              </div>

              {/* Social Recovery */}
              <div className="snsx-card p-4">
                <h4 className="text-xs font-medium text-white mb-2">Social Recovery (3-of-5 Shamir's Secret Sharing)</h4>
                <div className="flex gap-2">
                  <button onClick={socialSplit} className="snsx-button snsx-button-primary text-xs px-3 py-1.5">
                    <Share2 size={12} /> Split Secret (5 Shares)
                  </button>
                </div>
                {recoveryShares && (
                  <div className="mt-2 space-y-1">
                    {recoveryShares.shares?.slice(0, 5).map((s: any, i: number) => (
                      <div key={i} className="p-1.5 bg-gray-800/30 rounded text-[9px] font-mono text-gray-400">
                        Share #{s.index}: {s.value.slice(0, 32)}...
                      </div>
                    ))}
                    <p className="text-[9px] text-gray-600 mt-1">Recovery ID: {recoveryShares.id}</p>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="snsx-card p-8 text-center text-gray-500">
              <Key size={24} className="mx-auto mb-2 opacity-30" />
              <p className="text-xs">Select or create a key vault</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
