'use client';

import { useState } from 'react';
import { Shield, Key, Lock, Unlock, RefreshCw, Copy, Check } from 'lucide-react';

type KeyPair = { publicKey: string; secretKey: string };

export function QuantumForgePanel() {
  const [keypair, setKeypair] = useState<KeyPair | null>(null);
  const [publicKey, setPublicKey] = useState('');
  const [secretKey, setSecretKey] = useState('');
  const [plaintext, setPlaintext] = useState('');
  const [ciphertext, setCiphertext] = useState('');
  const [encapsulatedKey, setEncapsulatedKey] = useState('');
  const [decrypted, setDecrypted] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState('');

  const copy = (label: string, val: string) => {
    navigator.clipboard.writeText(val);
    setCopied(label);
    setTimeout(() => setCopied(''), 2000);
  };

  const genKeypair = async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/quantumforge/keypair', { method: 'POST' });
      const data = await r.json();
      setKeypair(data);
      setPublicKey(data.publicKey);
      setSecretKey(data.secretKey);
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  const encrypt = async () => {
    if (!publicKey || !plaintext) return;
    setLoading(true);
    try {
      const r = await fetch('/api/quantumforge/encrypt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plaintext, publicKey }),
      });
      const data = await r.json();
      setCiphertext(data.ciphertext);
      setEncapsulatedKey(data.encapsulatedKey);
      setDecrypted('');
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  const decrypt = async () => {
    if (!ciphertext || !encapsulatedKey || !secretKey) return;
    setLoading(true);
    try {
      const r = await fetch('/api/quantumforge/decrypt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ciphertext, encapsulatedKey, secretKey }),
      });
      const data = await r.json();
      setDecrypted(data.plaintext);
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 mb-6">
        <Shield className="text-cyan-400" size={24} />
        <div>
          <h2 className="text-lg font-semibold text-white">QuantumForge</h2>
          <p className="text-xs text-gray-500">Post-Quantum Cryptography — Module-LWE KEM</p>
        </div>
      </div>

      {/* Key Generation */}
      <div className="snsx-card p-5">
        <h3 className="text-sm font-medium text-white mb-3 flex items-center gap-2"><Key size={14} /> Key Generation</h3>
        <button onClick={genKeypair} disabled={loading} className="snsx-button snsx-button-primary text-xs px-4 py-2">
          <RefreshCw size={12} className={loading ? 'animate-spin' : ''} /> Generate Quantum Keypair
        </button>
        {keypair && (
          <div className="mt-3 space-y-2">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-gray-500 uppercase">Public Key (384 bytes)</span>
                <button onClick={() => copy('pub', keypair.publicKey)} className="text-gray-500 hover:text-white">
                  {copied === 'pub' ? <Check size={12} /> : <Copy size={12} />}
                </button>
              </div>
              <div className="snsx-input mt-1 p-2 text-[10px] break-all font-mono text-cyan-400 max-h-20 overflow-y-auto">
                {keypair.publicKey.slice(0, 96)}...
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-gray-500 uppercase">Secret Key</span>
                <button onClick={() => copy('sec', keypair.secretKey)} className="text-gray-500 hover:text-white">
                  {copied === 'sec' ? <Check size={12} /> : <Copy size={12} />}
                </button>
              </div>
              <div className="snsx-input mt-1 p-2 text-[10px] break-all font-mono text-amber-400 max-h-20 overflow-y-auto">
                {keypair.secretKey.slice(0, 96)}...
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Hybrid Encrypt */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="snsx-card p-5">
          <h3 className="text-sm font-medium text-white mb-3 flex items-center gap-2"><Lock size={14} /> Hybrid Encrypt</h3>
          <div className="space-y-2">
            <div>
              <label className="text-[10px] text-gray-500 uppercase">Public Key (hex)</label>
              <textarea className="snsx-input mt-1 p-2 text-[10px] font-mono w-full h-16" value={publicKey} onChange={e => setPublicKey(e.target.value)} />
            </div>
            <div>
              <label className="text-[10px] text-gray-500 uppercase">Plaintext</label>
              <textarea className="snsx-input mt-1 p-2 text-xs w-full h-20" value={plaintext} onChange={e => setPlaintext(e.target.value)} />
            </div>
            <button onClick={encrypt} disabled={loading || !publicKey || !plaintext} className="snsx-button snsx-button-primary text-xs px-4 py-2 w-full">
              <Lock size={12} /> Encrypt
            </button>
            {ciphertext && (
              <div className="p-2 bg-cyan-500/5 rounded border border-cyan-500/10">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-gray-500">Ciphertext</span>
                  <button onClick={() => copy('ct', ciphertext)} className="text-gray-500 hover:text-white">
                    {copied === 'ct' ? <Check size={12} /> : <Copy size={12} />}
                  </button>
                </div>
                <p className="text-[10px] font-mono text-cyan-400 break-all mt-1">{ciphertext.slice(0, 64)}...</p>
              </div>
            )}
          </div>
        </div>

        <div className="snsx-card p-5">
          <h3 className="text-sm font-medium text-white mb-3 flex items-center gap-2"><Unlock size={14} /> Hybrid Decrypt</h3>
          <div className="space-y-2">
            <div>
              <label className="text-[10px] text-gray-500 uppercase">Ciphertext (hex)</label>
              <textarea className="snsx-input mt-1 p-2 text-[10px] font-mono w-full h-12" value={ciphertext} onChange={e => setCiphertext(e.target.value)} />
            </div>
            <div>
              <label className="text-[10px] text-gray-500 uppercase">Encapsulated Key</label>
              <textarea className="snsx-input mt-1 p-2 text-[10px] font-mono w-full h-12" value={encapsulatedKey} onChange={e => setEncapsulatedKey(e.target.value)} />
            </div>
            <div>
              <label className="text-[10px] text-gray-500 uppercase">Secret Key</label>
              <textarea className="snsx-input mt-1 p-2 text-[10px] font-mono w-full h-12" value={secretKey} onChange={e => setSecretKey(e.target.value)} />
            </div>
            <button onClick={decrypt} disabled={loading || !ciphertext || !secretKey} className="snsx-button snsx-button-primary text-xs px-4 py-2 w-full">
              <Unlock size={12} /> Decrypt
            </button>
            {decrypted && (
              <div className="p-2 bg-green-500/5 rounded border border-green-500/10">
                <span className="text-[10px] text-gray-500">Recovered:</span>
                <p className="text-xs text-green-400 mt-1">{decrypted}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
