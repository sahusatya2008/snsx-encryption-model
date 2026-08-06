'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Ghost, Send, Copy, CheckCircle, AlertTriangle, Link as LinkIcon, Trash2, Eye } from 'lucide-react';
import { ghostLinkCreate, ghostLinkAccess, ghostLinkStatus } from '@/lib/api';

export function GhostLinkPanel() {
  const [tab, setTab] = useState<'create' | 'access'>('create');
  const [message, setMessage] = useState('');
  const [maxAccess, setMaxAccess] = useState(1);
  const [expireHrs, setExpireHrs] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<any>(null);
  const [accessLink, setAccessLink] = useState('');
  const [accessResult, setAccessResult] = useState<any>(null);
  const [copied, setCopied] = useState(false);

  const handleCreate = async () => {
    if (!message.trim()) { setError('Enter a message'); return; }
    setLoading(true); setError(''); setResult(null);
    try {
      const res = await ghostLinkCreate(message, expireHrs * 3600000, maxAccess);
      setResult(res);
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  };

  const handleAccess = async () => {
    if (!accessLink.trim()) { setError('Enter a GhostLink'); return; }
    setLoading(true); setError(''); setAccessResult(null);
    try {
      const res = await ghostLinkAccess(accessLink.trim());
      setAccessResult(res);
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  };

  const copyLink = (link: string) => {
    navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">SNSX GhostLink</h2>
          <p className="text-[11px] font-mono text-gray-500 mt-0.5">
            Ephemeral secure channels — messages that self-destruct after reading
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Ghost size={16} className="text-purple-400" />
          <span className="text-[10px] font-mono text-purple-400">Zero Metadata Stored</span>
        </div>
      </div>

      <div className="flex gap-1.5">
        {(['create', 'access'] as const).map(t => (
          <button key={t} onClick={() => { setTab(t); setError(''); setResult(null); setAccessResult(null); }}
            className={`flex-1 py-2.5 rounded-lg text-[10px] font-mono border transition-colors flex items-center justify-center gap-1.5 ${
              tab === t
                ? 'border-purple-500/50 bg-purple-500/[0.06] text-purple-400'
                : 'border-white/[0.06] text-gray-500 hover:text-gray-400'
            }`}
          >
            {t === 'create' ? <Send size={12} /> : <Eye size={12} />}
            {t === 'create' ? 'Create GhostLink' : 'Access GhostLink'}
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
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-4">
            <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
              <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-3">Secret Message</h3>
              <textarea value={message} onChange={e => setMessage(e.target.value)}
                placeholder="Type the message that will self-destruct..."
                className="w-full h-28 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 placeholder-gray-600 focus:outline-none focus:border-purple-500/50 resize-none"
              />
            </div>

            <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
              <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-3">Destruct Settings</h3>
              <div className="space-y-3">
                <div>
                  <label className="text-[8px] font-mono text-gray-500">Max Reads</label>
                  <input type="number" min={1} max={10} value={maxAccess} onChange={e => setMaxAccess(Math.max(1, Math.min(10, parseInt(e.target.value) || 1)))}
                    className="w-full mt-1 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 focus:outline-none focus:border-purple-500/50"
                  />
                </div>
                <div>
                  <label className="text-[8px] font-mono text-gray-500">Expires After (hours)</label>
                  <input type="number" min={0.1} max={168} value={expireHrs} onChange={e => setExpireHrs(parseFloat(e.target.value) || 1)}
                    className="w-full mt-1 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 focus:outline-none focus:border-purple-500/50"
                  />
                </div>
              </div>
            </div>

            <button onClick={handleCreate} disabled={loading}
              className="w-full py-3 rounded-lg border border-purple-500/30 bg-purple-500/[0.06] text-[10px] font-mono text-purple-400 hover:bg-purple-500/[0.1] transition-colors disabled:opacity-40 flex items-center justify-center gap-2"
            >
              {loading ? (
                <><motion.svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                  animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}>
                  <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83" strokeLinecap="round" />
                </motion.svg> Creating...</>
              ) : (<><Ghost size={14} /> Create GhostLink</>)}
            </button>
          </div>

          <div className="space-y-4">
            {result && (
              <div className="bg-purple-500/5 border border-purple-500/20 rounded-lg p-4">
                <h3 className="text-[9px] font-mono text-purple-400 uppercase tracking-wider mb-3">GhostLink Created</h3>
                <div className="bg-white/[0.03] border border-white/[0.06] rounded p-3 mb-3">
                  <p className="text-[8px] font-mono text-gray-500 mb-1">Share this link (it will self-destruct):</p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 text-[10px] font-mono text-white/90 break-all bg-white/[0.03] p-2 rounded border border-white/[0.06]">
                      {result.link}
                    </code>
                    <button onClick={() => copyLink(result.link)}
                      className="p-2 rounded bg-white/[0.06] text-gray-400 hover:text-purple-400">
                      <Copy size={14} />
                    </button>
                  </div>
                  {copied && <p className="text-[8px] font-mono text-emerald-400 mt-1">Copied!</p>}
                </div>
                <div className="text-[8px] font-mono text-gray-500 space-y-1">
                  <p>Max reads: {maxAccess}</p>
                  <p>Expires: {new Date(Date.now() + expireHrs * 3600000).toLocaleString()}</p>
                  <p className="text-purple-400/80">After expiration or max reads, the data is permanently wiped.</p>
                </div>
              </div>
            )}

            <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
              <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-3">How GhostLink Works</h3>
              <div className="space-y-2 text-[9px] font-mono text-gray-400">
                <div className="flex items-start gap-2"><span className="text-purple-400">1.</span> Your message is encrypted with AES-256-GCM</div>
                <div className="flex items-start gap-2"><span className="text-purple-400">2.</span> A unique one-time link is generated</div>
                <div className="flex items-start gap-2"><span className="text-purple-400">3.</span> The server stores only the encrypted ciphertext</div>
                <div className="flex items-start gap-2"><span className="text-purple-400">4.</span> After reading, the ciphertext is permanently wiped</div>
                <div className="flex items-start gap-2"><span className="text-purple-400">5.</span> No logs, no copies, no metadata retained</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'access' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-4">
            <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
              <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-3">Enter GhostLink</h3>
              <div className="flex gap-2">
                <input value={accessLink} onChange={e => setAccessLink(e.target.value)}
                  placeholder="Paste the full GhostLink here..."
                  className="flex-1 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 placeholder-gray-600 focus:outline-none focus:border-purple-500/50"
                />
                <button onClick={handleAccess} disabled={loading}
                  className="px-4 py-2 rounded-lg border border-purple-500/30 bg-purple-500/[0.06] text-[10px] font-mono text-purple-400 hover:bg-purple-500/[0.1] disabled:opacity-40 flex items-center gap-2"
                >
                  {loading ? <motion.svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                    animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}>
                    <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83" strokeLinecap="round" />
                  </motion.svg> : <><Eye size={14} /> Open</>}
                </button>
              </div>
              <p className="text-[7px] font-mono text-gray-600 mt-2">WARNING: Opening will decrypt the message. After the set limit, it self-destructs.</p>
            </div>
          </div>

          <div className="space-y-4">
            {accessResult && (
              <div className="bg-purple-500/5 border border-purple-500/20 rounded-lg p-4">
                <h3 className="text-[9px] font-mono text-purple-400 uppercase tracking-wider mb-3">Decrypted Message</h3>
                <div className="bg-white/[0.03] border border-white/[0.06] rounded-lg p-4">
                  <p className="text-[11px] font-mono text-white/90 whitespace-pre-wrap break-words">
                    {accessResult.message}
                  </p>
                </div>
                <div className="mt-2 text-[8px] font-mono text-gray-500">
                  <span>{accessResult.remainingAccess > 0 ? `⚠️ ${accessResult.remainingAccess} read(s) remaining` : 'This message has self-destructed'}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
