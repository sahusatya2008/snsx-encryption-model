'use client';

import { useState } from 'react';
import { Shield, Plus, Trash2, Send, Wifi, Copy, Check, Network } from 'lucide-react';

export function PhantomNetPanel() {
  const [circuits, setCircuits] = useState<any[]>([]);
  const [nodes, setNodes] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [activeCircuit, setActiveCircuit] = useState<string | null>(null);
  const [payload, setPayload] = useState('');
  const [routedData, setRoutedData] = useState('');
  const [receivedData, setReceivedData] = useState('');
  const [onionAddr, setOnionAddr] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const loadNodes = async () => {
    try {
      const r = await fetch('/api/phantomnet/nodes');
      setNodes(await r.json());
    } catch {}
  };

  const loadStats = async () => {
    try {
      const r = await fetch('/api/phantomnet/circuits/stats');
      setStats(await r.json());
    } catch {}
  };

  const loadCircuits = async () => {
    try {
      const r = await fetch('/api/phantomnet/circuits/stats');
      setStats(await r.json());
    } catch {}
  };

  const buildCircuit = async (hops: number = 3) => {
    setLoading(true);
    try {
      const r = await fetch('/api/phantomnet/circuit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hops }),
      });
      const circuit = await r.json();
      setCircuits(prev => [...prev, circuit]);
      setActiveCircuit(circuit.id);
      await loadStats();
    } catch {}
    setLoading(false);
  };

  const destroyCircuit = async (id: string) => {
    try {
      await fetch(`/api/phantomnet/circuit/${id}`, { method: 'DELETE' });
      setCircuits(prev => prev.filter(c => c.id !== id));
      if (activeCircuit === id) setActiveCircuit(null);
      await loadStats();
    } catch {}
  };

  const route = async () => {
    if (!activeCircuit || !payload) return;
    setLoading(true);
    try {
      const r = await fetch(`/api/phantomnet/route/${activeCircuit}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payload }),
      });
      const data = await r.json();
      setRoutedData(data.encryptedLayers?.slice(0, 128) + '...');
      setReceivedData('');

      const receiveR = await fetch(`/api/phantomnet/receive/${activeCircuit}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ encryptedLayers: data.encryptedLayers }),
      });
      if (receiveR.ok) {
        const recv = await receiveR.json();
        setReceivedData(recv.data);
      }
    } catch {}
    setLoading(false);
  };

  const genOnion = async () => {
    try {
      const r = await fetch('/api/phantomnet/onion-address');
      setOnionAddr(await r.json());
    } catch {}
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 mb-6">
        <Shield className="text-orange-400" size={24} />
        <div>
          <h2 className="text-lg font-semibold text-white">PhantomNet</h2>
          <p className="text-xs text-gray-500">Onion Routing Simulator — Multi-hop Layered Encryption</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="snsx-card p-3 text-center">
          <div className="text-lg font-bold text-white">{stats?.activeCircuits || 0}</div>
          <div className="text-[9px] text-gray-500 uppercase">Active Circuits</div>
        </div>
        <div className="snsx-card p-3 text-center">
          <div className="text-lg font-bold text-white">{stats?.averageHops || 0}</div>
          <div className="text-[9px] text-gray-500 uppercase">Avg Hops</div>
        </div>
        <div className="snsx-card p-3 text-center">
          <div className="text-lg font-bold text-white">{nodes.length || 5}</div>
          <div className="text-[9px] text-gray-500 uppercase">Directory Nodes</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Controls */}
        <div className="space-y-3">
          <div className="snsx-card p-4">
            <h3 className="text-xs font-medium text-white mb-2">Circuit Builder</h3>
            <div className="flex gap-1">
              <button onClick={() => buildCircuit(1)} disabled={loading} className="snsx-button snsx-button-primary text-[10px] px-2 py-1 flex-1">1 Hop</button>
              <button onClick={() => buildCircuit(2)} disabled={loading} className="snsx-button snsx-button-primary text-[10px] px-2 py-1 flex-1">2 Hop</button>
              <button onClick={() => buildCircuit(3)} disabled={loading} className="snsx-button snsx-button-primary text-[10px] px-2 py-1 flex-1">3 Hop</button>
            </div>
            <div className="mt-3 space-y-1 max-h-40 overflow-y-auto">
              {circuits.map(c => (
                <div key={c.id} className={`flex items-center justify-between p-1.5 rounded text-[10px] ${activeCircuit === c.id ? 'bg-orange-500/10 border border-orange-500/30' : 'bg-gray-800/30'}`}>
                  <span className="text-gray-400 font-mono">{c.id.slice(0, 16)}...</span>
                  <div className="flex items-center gap-1">
                    <span className="text-gray-600">{c.hopCount}h</span>
                    <button onClick={() => setActiveCircuit(c.id)} className="text-gray-500 hover:text-white"><Wifi size={10} /></button>
                    <button onClick={() => destroyCircuit(c.id)} className="text-gray-500 hover:text-red-400"><Trash2 size={10} /></button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="snsx-card p-4">
            <h3 className="text-xs font-medium text-white mb-2">Hidden Service</h3>
            <button onClick={genOnion} className="snsx-button snsx-button-primary text-[10px] px-3 py-1.5">
              <Network size={10} /> Generate .onion Address
            </button>
            {onionAddr && (
              <div className="mt-2 p-2 bg-orange-500/5 border border-orange-500/10 rounded text-[10px] font-mono text-orange-400">
                {onionAddr.onionAddress}
              </div>
            )}
          </div>

          <button onClick={loadNodes} className="text-[10px] text-gray-500 hover:text-white w-full text-left">Refresh Directory</button>
        </div>

        {/* Route */}
        <div className="lg:col-span-2 space-y-3">
          <div className="snsx-card p-4">
            <h3 className="text-xs font-medium text-white mb-2">Route Message</h3>
            <textarea className="snsx-input w-full p-2 text-xs h-24" value={payload} onChange={e => setPayload(e.target.value)} placeholder="Message to route through onion network..." />
            <button onClick={route} disabled={loading || !activeCircuit} className="snsx-button snsx-button-primary text-xs px-4 py-2 mt-2">
              <Send size={12} /> Route Through Circuit
            </button>
          </div>

          {routedData && (
            <div className="snsx-card p-4">
              <h4 className="text-[10px] text-gray-500 uppercase mb-1">Encrypted Layers</h4>
              <div className="p-2 bg-gray-800/30 rounded text-[9px] font-mono text-cyan-400 break-all max-h-16 overflow-y-auto">
                {routedData}
              </div>
            </div>
          )}

          {receivedData && (
            <div className="snsx-card p-4">
              <h4 className="text-[10px] text-gray-500 uppercase mb-1">Decrypted Output (after peeling all layers)</h4>
              <div className="p-2 bg-green-500/5 border border-green-500/10 rounded text-xs text-green-400">
                {receivedData}
              </div>
            </div>
          )}

          {/* Nodes */}
          <div className="snsx-card p-4">
            <h3 className="text-xs font-medium text-white mb-2">Directory Nodes</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
              {nodes.map((n: any) => (
                <div key={n.id} className="p-1.5 bg-gray-800/20 rounded text-[10px] font-mono text-gray-400">
                  {n.name} <span className="text-gray-600">@{n.address}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
