'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Shield, AlertTriangle, CheckCircle, Key, Copy, Eye, EyeOff,
  RefreshCw, Mail, User, Lock,
} from 'lucide-react';
import { breachWatchCheck, breachWatchGenerate } from '@/lib/api';

export function BreachWatchPanel() {
  const [tab, setTab] = useState<'check' | 'generate'>('check');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<any>(null);
  const [generatedPasswords, setGeneratedPasswords] = useState<string[]>([]);
  const [pwLength, setPwLength] = useState(24);

  const handleCheck = async () => {
    if (!password) { setError('Enter a password to check'); return; }
    setLoading(true); setError(''); setResult(null);
    try {
      const res = await breachWatchCheck(password, email || undefined);
      setResult(res);
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  };

  const handleGenerate = async () => {
    setLoading(true); setError('');
    try {
      const res = await breachWatchGenerate(pwLength, 5);
      setGeneratedPasswords(res.passwords || []);
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">SNSX BreachWatch</h2>
          <p className="text-[11px] font-mono text-gray-500 mt-0.5">
            Credential breach detection & strong password generator
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Shield size={16} className="text-rose-400" />
          <span className="text-[10px] font-mono text-rose-400">Zero-Knowledge Check</span>
        </div>
      </div>

      <div className="flex gap-1.5">
        {(['check', 'generate'] as const).map(t => (
          <button key={t} onClick={() => { setTab(t); setError(''); setResult(null); }}
            className={`flex-1 py-2.5 rounded-lg text-[10px] font-mono border transition-colors flex items-center justify-center gap-1.5 ${
              tab === t
                ? 'border-rose-500/50 bg-rose-500/[0.06] text-rose-400'
                : 'border-white/[0.06] text-gray-500 hover:text-gray-400'
            }`}
          >
            {t === 'check' ? <Shield size={12} /> : <Key size={12} />}
            {t === 'check' ? 'Check Password' : 'Generate Passwords'}
          </button>
        ))}
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 flex items-start gap-2">
          <AlertTriangle size={14} className="text-red-400 mt-0.5 shrink-0" />
          <p className="text-[10px] font-mono text-red-400">{error}</p>
        </div>
      )}

      {tab === 'check' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-4">
            <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
              <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-3">Credential Check</h3>
              <div className="space-y-3">
                <div>
                  <label className="text-[8px] font-mono text-gray-500 uppercase">Password</label>
                  <div className="relative mt-1">
                    <input type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)}
                      placeholder="Enter password to check"
                      className="w-full px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 placeholder-gray-600 focus:outline-none focus:border-rose-500/50 pr-8"
                    />
                    <button onClick={() => setShowPassword(!showPassword)} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300">
                      {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="text-[8px] font-mono text-gray-500 uppercase">Email (optional)</label>
                  <div className="relative mt-1">
                    <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                    <input value={email} onChange={e => setEmail(e.target.value)}
                      placeholder="user@example.com"
                      className="w-full pl-8 pr-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 placeholder-gray-600 focus:outline-none focus:border-rose-500/50"
                    />
                  </div>
                </div>
              </div>
            </div>

            <button onClick={handleCheck} disabled={loading}
              className="w-full py-3 rounded-lg border border-rose-500/30 bg-rose-500/[0.06] text-[10px] font-mono text-rose-400 hover:bg-rose-500/[0.1] transition-colors disabled:opacity-40 flex items-center justify-center gap-2"
            >
              {loading ? (
                <><motion.svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                  animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}>
                  <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83" strokeLinecap="round" />
                </motion.svg> Checking...</>
              ) : (<><Shield size={14} /> Check for Breaches</>)}
            </button>

            <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-3">
              <h4 className="text-[7px] font-mono text-gray-500 uppercase tracking-wider mb-2">Privacy</h4>
              <p className="text-[7px] font-mono text-gray-600">
                Your password is never sent over the network. Only a partial SHA-1 hash prefix is checked locally.
                Full password never leaves your browser.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {result ? (
              <>
                <div className={`rounded-lg p-4 border ${result.password.compromised ? 'bg-red-500/10 border-red-500/20' : 'bg-emerald-500/10 border-emerald-500/20'}`}>
                  <div className="flex items-start gap-3">
                    {result.password.compromised ? (
                      <AlertTriangle size={20} className="text-red-400 mt-0.5 shrink-0" />
                    ) : (
                      <CheckCircle size={20} className="text-emerald-400 mt-0.5 shrink-0" />
                    )}
                    <div>
                      <p className={`text-[11px] font-mono ${result.password.compromised ? 'text-red-400' : 'text-emerald-400'}`}>
                        {result.password.compromised
                          ? '⚠️ This password has been BREACHED!'
                          : '✓ Password not found in known breaches'}
                      </p>
                      <p className="text-[8px] font-mono text-gray-500 mt-1">SHA-1 prefix: {result.password.hashPrefix} (matched {result.password.matchesFound} entries)</p>
                      <p className="text-[8px] font-mono text-gray-500">Compromise score: {result.score}/100</p>
                    </div>
                  </div>
                </div>

                {result.email?.breached && (
                  <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3">
                    <div className="flex items-start gap-2">
                      <Mail size={14} className="text-red-400 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-[10px] font-mono text-red-400">Email domain breaches detected</p>
                        <p className="text-[8px] font-mono text-gray-500">{result.email.breaches?.join(', ')}</p>
                      </div>
                    </div>
                  </div>
                )}

                {result.recommendations?.length > 0 && (
                  <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
                    <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-2">Recommendations</h3>
                    <ul className="space-y-1">
                      {result.recommendations.map((r: string, i: number) => (
                        <li key={i} className="text-[8px] font-mono text-gray-400 flex items-start gap-1.5">
                          <span className="text-rose-400">→</span> {r}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-3">
                  <h4 className="text-[7px] font-mono text-gray-500 uppercase tracking-wider mb-2">What This Means</h4>
                  <p className="text-[7px] font-mono text-gray-600">
                    {result.password.compromised
                      ? 'This password appears in known data breaches. Anyone with access to the breach database can try it against your accounts. Change it immediately and do not reuse it elsewhere.'
                      : 'Your password was not found in the breach database checked. However, always use unique, complex passwords for each account.'}
                  </p>
                </div>
              </>
            ) : (
              <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-8 text-center">
                <Key size={32} className="mx-auto text-gray-600 mb-3" />
                <p className="text-[11px] font-mono text-gray-500">Enter a password to check if it has been compromised</p>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'generate' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-4">
            <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
              <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-3">Password Generator</h3>
              <div className="space-y-3">
                <div>
                  <label className="text-[8px] font-mono text-gray-500 uppercase">Length</label>
                  <input type="number" min={8} max={128} value={pwLength} onChange={e => setPwLength(Math.max(8, parseInt(e.target.value) || 24))}
                    className="w-full mt-1 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 focus:outline-none focus:border-rose-500/50"
                  />
                </div>
                <button onClick={handleGenerate} disabled={loading}
                  className="w-full py-3 rounded-lg border border-rose-500/30 bg-rose-500/[0.06] text-[10px] font-mono text-rose-400 hover:bg-rose-500/[0.1] transition-colors disabled:opacity-40 flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <><motion.svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                      animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}>
                      <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83" strokeLinecap="round" />
                    </motion.svg> Generating...</>
                  ) : (<><RefreshCw size={14} /> Generate Strong Passwords</>)}
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {generatedPasswords.length > 0 ? (
              <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
                <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-3">Generated Passwords</h3>
                <div className="space-y-2">
                  {generatedPasswords.map((pw, i) => (
                    <div key={i} className="bg-white/[0.03] border border-white/[0.06] rounded p-2.5 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Lock size={12} className="text-emerald-400" />
                        <span className="text-[10px] font-mono text-white/90">{pw}</span>
                      </div>
                      <button onClick={() => copyToClipboard(pw)}
                        className="text-gray-500 hover:text-emerald-400">
                        <Copy size={12} />
                      </button>
                    </div>
                  ))}
                </div>
                <p className="text-[7px] font-mono text-gray-600 mt-3">
                  Password strength: {pwLength >= 32 ? 'Maximum' : pwLength >= 20 ? 'Very Strong' : pwLength >= 14 ? 'Strong' : 'Moderate'}
                </p>
              </div>
            ) : (
              <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-8 text-center">
                <Key size={32} className="mx-auto text-gray-600 mb-3" />
                <p className="text-[11px] font-mono text-gray-500">Generate cryptographically strong random passwords</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
