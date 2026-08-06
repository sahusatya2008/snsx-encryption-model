'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Shield, Lock, Unlock, Copy, AlertTriangle, CheckCircle, Key, Eye, EyeOff } from 'lucide-react';
import { chaosKeyEncrypt, chaosKeyDecrypt, chaosKeyStatus } from '@/lib/api';

export function ChaosKeyPanel() {
  const [tab, setTab] = useState<'encrypt' | 'decrypt'>('encrypt');
  const [data, setData] = useState('');
  const [maxAccess, setMaxAccess] = useState(1);
  const [expireHrs, setExpireHrs] = useState(24);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [encryptResult, setEncryptResult] = useState<any>(null);
  const [keyId, setKeyId] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [decryptResult, setDecryptResult] = useState<any>(null);
  const [copied, setCopied] = useState('');

  const handleEncrypt = async () => {
    if (!data.trim()) { setError('Enter data to encrypt'); return; }
    setLoading(true); setError(''); setEncryptResult(null);
    try {
      const res = await chaosKeyEncrypt(data, maxAccess, expireHrs * 3600000);
      setEncryptResult(res);
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  };

  const handleDecrypt = async () => {
    if (!keyId || !accessToken) { setError('keyId and accessToken are required'); return; }
    setLoading(true); setError(''); setDecryptResult(null);
    try {
      const res = await chaosKeyDecrypt(keyId, accessToken);
      setDecryptResult(res);
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  };

  const copyToClipboard = (label: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(''), 2000);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">SNSX ChaosKey</h2>
          <p className="text-[11px] font-mono text-gray-500 mt-0.5">
            One-time-use encryption keys — decrypt once, key self-destructs
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Key size={16} className="text-fuchsia-400" />
          <span className="text-[10px] font-mono text-fuchsia-400">Perfect Forward Secrecy</span>
        </div>
      </div>

      <div className="flex gap-1.5">
        {(['encrypt', 'decrypt'] as const).map(t => (
          <button key={t} onClick={() => { setTab(t); setError(''); setEncryptResult(null); setDecryptResult(null); }}
            className={`flex-1 py-2.5 rounded-lg text-[10px] font-mono border transition-colors flex items-center justify-center gap-1.5 ${
              tab === t
                ? 'border-fuchsia-500/50 bg-fuchsia-500/[0.06] text-fuchsia-400'
                : 'border-white/[0.06] text-gray-500 hover:text-gray-400'
            }`}
          >
            {t === 'encrypt' ? <Lock size={12} /> : <Unlock size={12} />}
            {t === 'encrypt' ? 'Encrypt with ChaosKey' : 'Decrypt & Destroy'}
          </button>
        ))}
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 flex items-start gap-2">
          <AlertTriangle size={14} className="text-red-400 mt-0.5 shrink-0" />
          <p className="text-[10px] font-mono text-red-400">{error}</p>
        </div>
      )}

      {tab === 'encrypt' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-4">
            <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
              <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-3">Data to Protect</h3>
              <textarea value={data} onChange={e => setData(e.target.value)}
                placeholder="Enter sensitive data — after decryption, the key vanishes..."
                className="w-full h-28 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 placeholder-gray-600 focus:outline-none focus:border-fuchsia-500/50 resize-none"
              />
            </div>

            <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
              <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-3">Key Settings</h3>
              <div className="space-y-3">
                <div>
                  <label className="text-[8px] font-mono text-gray-500">Max Decryptions Before Self-Destruct</label>
                  <input type="number" min={1} max={10} value={maxAccess} onChange={e => setMaxAccess(Math.max(1, Math.min(10, parseInt(e.target.value) || 1)))}
                    className="w-full mt-1 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 focus:outline-none focus:border-fuchsia-500/50"
                  />
                </div>
                <div>
                  <label className="text-[8px] font-mono text-gray-500">Key Expires After (hours)</label>
                  <input type="number" min={1} max={720} value={expireHrs} onChange={e => setExpireHrs(parseInt(e.target.value) || 24)}
                    className="w-full mt-1 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 focus:outline-none focus:border-fuchsia-500/50"
                  />
                </div>
              </div>
            </div>

            <button onClick={handleEncrypt} disabled={loading}
              className="w-full py-3 rounded-lg border border-fuchsia-500/30 bg-fuchsia-500/[0.06] text-[10px] font-mono text-fuchsia-400 hover:bg-fuchsia-500/[0.1] transition-colors disabled:opacity-40 flex items-center justify-center gap-2"
            >
              {loading ? (
                <><motion.svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                  animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}>
                  <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83" strokeLinecap="round" />
                </motion.svg> Encrypting...</>
              ) : (<><Lock size={14} /> Encrypt with ChaosKey</>)}
            </button>
          </div>

          <div className="space-y-4">
            {encryptResult && (
              <div className="bg-fuchsia-500/5 border border-fuchsia-500/20 rounded-lg p-4">
                <h3 className="text-[9px] font-mono text-fuchsia-400 uppercase tracking-wider mb-3">⚠️ Save These — Shown Once</h3>
                <p className="text-[8px] font-mono text-gray-400 mb-3">
                  The keyId and accessToken are required to decrypt. After decryption, the key is permanently destroyed.
                </p>
                <div className="space-y-2">
                  <div className="bg-white/[0.03] border border-white/[0.06] rounded p-2">
                    <p className="text-[7px] font-mono text-gray-500">Key ID</p>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 text-[9px] font-mono text-white/90 break-all">{encryptResult.keyId}</code>
                      <button onClick={() => copyToClipboard('keyId', encryptResult.keyId)}
                        className="text-gray-500 hover:text-fuchsia-400 shrink-0"><Copy size={12} /></button>
                    </div>
                    {copied === 'keyId' && <p className="text-[7px] font-mono text-emerald-400">Copied</p>}
                  </div>
                  <div className="bg-white/[0.03] border border-white/[0.06] rounded p-2">
                    <p className="text-[7px] font-mono text-gray-500">Access Token (keep secret!)</p>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 text-[9px] font-mono text-fuchsia-400 break-all">{encryptResult.accessToken}</code>
                      <button onClick={() => copyToClipboard('token', encryptResult.accessToken)}
                        className="text-gray-500 hover:text-fuchsia-400 shrink-0"><Copy size={12} /></button>
                    </div>
                    {copied === 'token' && <p className="text-[7px] font-mono text-emerald-400">Copied</p>}
                  </div>
                </div>
                <div className="mt-3 text-[7px] font-mono text-gray-600 space-y-1">
                  <p>✓ Data encrypted with AES-256-GCM</p>
                  <p>✓ Decryption key encrypted with master key</p>
                  <p>✓ After {maxAccess} decryption(s), data is unrecoverable</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'decrypt' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-4">
            <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
              <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-3">Decrypt & Destroy</h3>
              <div className="space-y-3">
                <div>
                  <label className="text-[8px] font-mono text-gray-500">Key ID</label>
                  <input value={keyId} onChange={e => setKeyId(e.target.value)}
                    placeholder="Enter the Key ID from encryption"
                    className="w-full mt-1 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 placeholder-gray-600 focus:outline-none focus:border-fuchsia-500/50"
                  />
                </div>
                <div>
                  <label className="text-[8px] font-mono text-gray-500">Access Token</label>
                  <input value={accessToken} onChange={e => setAccessToken(e.target.value)}
                    type="password"
                    placeholder="Enter the access token"
                    className="w-full mt-1 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 placeholder-gray-600 focus:outline-none focus:border-fuchsia-500/50"
                  />
                </div>
              </div>
            </div>

            <div className="bg-red-500/5 border border-red-500/10 rounded-lg p-3">
              <p className="text-[8px] font-mono text-red-400 flex items-start gap-1.5">
                <AlertTriangle size={12} className="mt-0.5 shrink-0" />
                WARNING: Decryption will permanently destroy the key. After this, the data cannot be decrypted again.
              </p>
            </div>

            <button onClick={handleDecrypt} disabled={loading}
              className="w-full py-3 rounded-lg border border-fuchsia-500/30 bg-fuchsia-500/[0.06] text-[10px] font-mono text-fuchsia-400 hover:bg-fuchsia-500/[0.1] transition-colors disabled:opacity-40 flex items-center justify-center gap-2"
            >
              {loading ? (
                <><motion.svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                  animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}>
                  <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83" strokeLinecap="round" />
                </motion.svg> Decrypting...</>
              ) : (<><Unlock size={14} /> Decrypt & Destroy Key</>)}
            </button>
          </div>

          <div className="space-y-4">
            {decryptResult && (
              <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-lg p-4">
                <h3 className="text-[9px] font-mono text-emerald-400 uppercase tracking-wider mb-3">Decrypted Data</h3>
                <div className="bg-white/[0.03] border border-white/[0.06] rounded-lg p-4">
                  <p className="text-[11px] font-mono text-white/90 whitespace-pre-wrap break-words">{decryptResult.data}</p>
                </div>
                <div className="mt-2 text-[8px] font-mono text-gray-500">
                  {decryptResult.remainingAccess > 0
                    ? `⚠️ ${decryptResult.remainingAccess} decryption(s) remaining before key self-destructs`
                    : 'The ChaosKey has been destroyed. Data cannot be decrypted again.'}
                </div>
              </div>
            )}

            <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
              <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-3">How ChaosKey Works</h3>
              <div className="space-y-2 text-[9px] font-mono text-gray-400">
                <div className="flex items-start gap-2"><span className="text-fuchsia-400">1.</span> Data encrypted with a random AES-256 key</div>
                <div className="flex items-start gap-2"><span className="text-fuchsia-400">2.</span> The data key is wrapped with a master key</div>
                <div className="flex items-start gap-2"><span className="text-fuchsia-400">3.</span> Access token authorizes decryption</div>
                <div className="flex items-start gap-2"><span className="text-fuchsia-400">4.</span> After decrypt, the wrapped key is wiped</div>
                <div className="flex items-start gap-2"><span className="text-fuchsia-400">5.</span> Ciphertext becomes permanently undecryptable</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
