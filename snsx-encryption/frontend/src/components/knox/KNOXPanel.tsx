'use client';

import { useState } from 'react';
import { Shield, Plus, Eye, EyeOff, Trash2, Copy, Check, Lock } from 'lucide-react';

export function KNOXPanel() {
  const [vaults, setVaults] = useState<any[]>([]);
  const [selectedVault, setSelectedVault] = useState<any>(null);
  const [vaultName, setVaultName] = useState('');
  const [passphrase, setPassphrase] = useState('');
  const [layerData, setLayerData] = useState('');
  const [layerName, setLayerName] = useState('');
  const [isDecoy, setIsDecoy] = useState(false);
  const [revealed, setRevealed] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const loadVaults = async () => {
    try {
      const r = await fetch('/api/knox/vaults');
      setVaults(await r.json());
    } catch {}
  };

  const createVault = async () => {
    if (!vaultName) return;
    setLoading(true);
    try {
      const r = await fetch('/api/knox/vault', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: vaultName }),
      });
      const vault = await r.json();
      setVaults(prev => [...prev, vault]);
      setVaultName('');
    } catch {}
    setLoading(false);
  };

  const selectVault = async (id: string) => {
    try {
      const r = await fetch(`/api/knox/vault/${id}`);
      const vault = await r.json();
      setSelectedVault(vault);
      setRevealed({});
    } catch {}
  };

  const addLayer = async () => {
    if (!passphrase || !layerData || !selectedVault) return;
    setLoading(true);
    try {
      const r = await fetch(`/api/knox/vault/${selectedVault.id}/layer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passphrase, data: layerData, layerName, description: '', isDecoy }),
      });
      if (r.ok) {
        setLayerData('');
        setLayerName('');
        await selectVault(selectedVault.id);
      }
    } catch {}
    setLoading(false);
  };

  const findLayer = async () => {
    if (!passphrase || !selectedVault) return;
    setLoading(true);
    try {
      const r = await fetch(`/api/knox/vault/${selectedVault.id}/find`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passphrase }),
      });
      if (r.ok) {
        const { data, layer } = await r.json();
        setRevealed(prev => ({ ...prev, [layer.id]: data }));
      }
    } catch {}
    setLoading(false);
  };

  const revealLayer = async (layerId: string) => {
    if (!passphrase || !selectedVault) return;
    try {
      const r = await fetch(`/api/knox/vault/${selectedVault.id}/reveal/${layerId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passphrase }),
      });
      if (r.ok) {
        const { data } = await r.json();
        setRevealed(prev => ({ ...prev, [layerId]: data }));
      }
    } catch {}
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 mb-6">
        <Shield className="text-purple-400" size={24} />
        <div>
          <h2 className="text-lg font-semibold text-white">KNOX</h2>
          <p className="text-xs text-gray-500">Plausible Deniability Vault — Multiple Passphrases, Different Realities</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Vault List */}
        <div className="snsx-card p-4">
          <h3 className="text-xs font-medium text-white mb-3">Vaults</h3>
          <div className="flex gap-1 mb-3">
            <input className="snsx-input flex-1 p-1.5 text-xs" value={vaultName} onChange={e => setVaultName(e.target.value)} placeholder="New vault..." onKeyDown={e => e.key === 'Enter' && createVault()} />
            <button onClick={createVault} className="snsx-button snsx-button-primary text-[10px] px-2 py-1"><Plus size={10} /></button>
          </div>
          <button onClick={loadVaults} className="text-[10px] text-gray-500 hover:text-white mb-2">Refresh</button>
          <div className="space-y-1 max-h-60 overflow-y-auto">
            {vaults.map((v: any) => (
              <button key={v.id} onClick={() => selectVault(v.id)}
                className={`w-full text-left p-2 rounded text-xs ${selectedVault?.id === v.id ? 'bg-purple-500/10 border border-purple-500/30' : 'bg-gray-800/30 border border-gray-700/30'} text-gray-300 hover:bg-gray-700/30`}>
                {v.name}
                <span className="text-gray-600 ml-2">({v.layers?.length || 0} layers)</span>
              </button>
            ))}
          </div>
        </div>

        {/* Vault Detail */}
        <div className="lg:col-span-2 space-y-4">
          {selectedVault ? (
            <>
              <div className="snsx-card p-4">
                <h3 className="text-sm font-medium text-white mb-2">{selectedVault.name}</h3>
                <p className="text-[10px] text-gray-500">{selectedVault.layers?.length || 0} layers · Created {new Date(selectedVault.createdAt).toLocaleDateString()}</p>
              </div>

              {/* Passphrase */}
              <div className="snsx-card p-4">
                <h4 className="text-xs font-medium text-white mb-2">Passphrase</h4>
                <div className="flex gap-2">
                  <input type="password" className="snsx-input flex-1 p-2 text-xs" value={passphrase} onChange={e => setPassphrase(e.target.value)} placeholder="Enter passphrase..." />
                  <button onClick={findLayer} disabled={loading} className="snsx-button snsx-button-primary text-xs px-3 py-1.5">
                    <Eye size={12} /> Unlock
                  </button>
                </div>
              </div>

              {/* Add Layer */}
              <div className="snsx-card p-4">
                <h4 className="text-xs font-medium text-white mb-2">Add Layer</h4>
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <input className="snsx-input flex-1 p-1.5 text-xs" value={layerName} onChange={e => setLayerName(e.target.value)} placeholder="Layer name..." />
                    <label className="flex items-center gap-1.5 text-[10px] text-gray-500 cursor-pointer">
                      <input type="checkbox" checked={isDecoy} onChange={e => setIsDecoy(e.target.checked)} className="accent-purple-500" />
                      Decoy
                    </label>
                  </div>
                  <textarea className="snsx-input w-full p-2 text-xs h-20" value={layerData} onChange={e => setLayerData(e.target.value)} placeholder="Secret data for this layer..." />
                  <button onClick={addLayer} disabled={loading} className="snsx-button snsx-button-primary text-xs px-3 py-1.5">
                    <Plus size={12} /> Add Layer
                  </button>
                </div>
              </div>

              {/* Layers */}
              <div className="space-y-2">
                {selectedVault.layers?.map((layer: any) => (
                  <div key={layer.id} className="snsx-card p-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Lock size={12} className={layer.isDecoy ? 'text-gray-600' : 'text-purple-400'} />
                        <span className="text-xs text-white">{layer.name}</span>
                        {layer.isDecoy && <span className="text-[9px] text-gray-600 bg-gray-800 px-1.5 py-0.5 rounded">DECOY</span>}
                      </div>
                      <button onClick={() => revealLayer(layer.id)} className="text-[10px] text-gray-500 hover:text-white flex items-center gap-1">
                        {revealed[layer.id] ? <EyeOff size={10} /> : <Eye size={10} />}
                        {revealed[layer.id] ? 'Hide' : 'Reveal'}
                      </button>
                    </div>
                    {revealed[layer.id] && (
                      <div className="mt-2 p-2 bg-green-500/5 border border-green-500/10 rounded text-xs text-green-400 font-mono whitespace-pre-wrap max-h-32 overflow-y-auto">
                        {revealed[layer.id]}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="snsx-card p-8 text-center text-gray-500">
              <Lock size={24} className="mx-auto mb-2 opacity-30" />
              <p className="text-xs">Select or create a vault</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
