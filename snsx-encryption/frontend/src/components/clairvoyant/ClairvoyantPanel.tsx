'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Shield, AlertTriangle, CheckCircle, Eye, TrendingUp, Plus, Trash2, Copy } from 'lucide-react';
import { clairvoyantAnalyze } from '@/lib/api';

export function ClairvoyantPanel() {
  const [accounts, setAccounts] = useState<{ site: string; username: string; passwordAge: number; has2FA: boolean; breachFound: boolean }[]>([
    { site: '', username: '', passwordAge: 365, has2FA: false, breachFound: false },
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<any>(null);
  const [showPredictions, setShowPredictions] = useState(false);

  const addAccount = () => {
    setAccounts([...accounts, { site: '', username: '', passwordAge: 365, has2FA: false, breachFound: false }]);
  };

  const removeAccount = (i: number) => {
    if (accounts.length <= 1) return;
    setAccounts(accounts.filter((_, idx) => idx !== i));
  };

  const updateAccount = (i: number, field: string, value: any) => {
    const updated = [...accounts];
    (updated[i] as any)[field] = value;
    setAccounts(updated);
  };

  const handleAnalyze = async () => {
    const valid = accounts.filter(a => a.site && a.username);
    if (valid.length === 0) { setError('Add at least one account with site and username'); return; }
    setLoading(true); setError(''); setResult(null);
    try {
      const res = await clairvoyantAnalyze(valid);
      setResult(res);
      setShowPredictions(true);
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  };

  const riskBadge = (level: string) => {
    switch (level) {
      case 'critical': return 'text-red-400 bg-red-500/10 border-red-500/20';
      case 'high': return 'text-orange-400 bg-orange-500/10 border-orange-500/20';
      case 'medium': return 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20';
      case 'low': return 'text-blue-400 bg-blue-500/10 border-blue-500/20';
      default: return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20';
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">SNSX Clairvoyant</h2>
          <p className="text-[11px] font-mono text-gray-500 mt-0.5">
            Predictive threat analysis — forecasts which accounts will be compromised next
          </p>
        </div>
        <div className="flex items-center gap-2">
          <TrendingUp size={16} className="text-violet-400" />
          <span className="text-[10px] font-mono text-violet-400">Predictive Analytics</span>
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 flex items-start gap-2">
          <AlertTriangle size={14} className="text-red-400 mt-0.5 shrink-0" />
          <p className="text-[10px] font-mono text-red-400">{error}</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="space-y-4">
          <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider">Your Accounts</h3>
              <button onClick={addAccount} className="text-gray-500 hover:text-violet-400"><Plus size={14} /></button>
            </div>
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {accounts.map((acc, i) => (
                <div key={i} className="bg-white/[0.03] border border-white/[0.06] rounded p-3">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[8px] font-mono text-gray-500">Account #{i + 1}</span>
                    {accounts.length > 1 && (
                      <button onClick={() => removeAccount(i)} className="text-gray-600 hover:text-red-400"><Trash2 size={10} /></button>
                    )}
                  </div>
                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <input value={acc.site} onChange={e => updateAccount(i, 'site', e.target.value)}
                        placeholder="Site (e.g., github.com)"
                        className="flex-1 px-2 py-1.5 rounded bg-white/[0.03] border border-white/[0.08] text-[9px] font-mono text-white/90 placeholder-gray-600 focus:outline-none focus:border-violet-500/50"
                      />
                      <input value={acc.username} onChange={e => updateAccount(i, 'username', e.target.value)}
                        placeholder="Username"
                        className="flex-1 px-2 py-1.5 rounded bg-white/[0.03] border border-white/[0.08] text-[9px] font-mono text-white/90 placeholder-gray-600 focus:outline-none focus:border-violet-500/50"
                      />
                    </div>
                    <div className="flex gap-2 items-center text-[8px] font-mono">
                      <label className="text-gray-500">Password age (days):</label>
                      <input type="number" min={0} max={9999} value={acc.passwordAge} onChange={e => updateAccount(i, 'passwordAge', parseInt(e.target.value) || 0)}
                        className="w-16 px-1.5 py-1 rounded bg-white/[0.03] border border-white/[0.08] text-[9px] font-mono text-white/90 focus:outline-none focus:border-violet-500/50"
                      />
                      <label className="flex items-center gap-1 ml-2">
                        <input type="checkbox" checked={acc.has2FA} onChange={e => updateAccount(i, 'has2FA', e.target.checked)} className="rounded bg-white/[0.03] border-white/[0.08] text-violet-500" />
                        2FA
                      </label>
                      <label className="flex items-center gap-1">
                        <input type="checkbox" checked={acc.breachFound} onChange={e => updateAccount(i, 'breachFound', e.target.checked)} className="rounded bg-white/[0.03] border-white/[0.08] text-red-500" />
                        Breached
                      </label>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button onClick={handleAnalyze} disabled={loading}
            className="w-full py-3 rounded-lg border border-violet-500/30 bg-violet-500/[0.06] text-[10px] font-mono text-violet-400 hover:bg-violet-500/[0.1] transition-colors disabled:opacity-40 flex items-center justify-center gap-2"
          >
            {loading ? (
              <><motion.svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}>
                <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83" strokeLinecap="round" />
              </motion.svg> Predicting...</>
            ) : (<><TrendingUp size={14} /> Predict Compromise Risk</>)}
          </button>
        </div>

        <div className="space-y-4">
          {result && (
            <>
              <div className={`rounded-lg p-4 border ${
                result.overallHealth === 'critical' || result.overallHealth === 'poor'
                  ? 'bg-red-500/10 border-red-500/20'
                  : result.overallHealth === 'fair'
                  ? 'bg-yellow-500/10 border-yellow-500/20'
                  : 'bg-emerald-500/10 border-emerald-500/20'
              }`}>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-[9px] font-mono uppercase tracking-wider">Overall Health</h3>
                  <span className={`text-[11px] font-mono px-2 py-0.5 rounded ${
                    result.overallHealth === 'critical' ? 'text-red-400' :
                    result.overallHealth === 'poor' ? 'text-orange-400' :
                    result.overallHealth === 'fair' ? 'text-yellow-400' :
                    result.overallHealth === 'good' ? 'text-emerald-400' : 'text-emerald-400'
                  }`}>{result.overallHealth.toUpperCase()}</span>
                </div>
                <p className="text-[8px] font-mono text-gray-400">Score: {result.overallScore}/100</p>
                <div className="grid grid-cols-4 gap-2 mt-3">
                  <div className="text-center"><p className="text-[7px] font-mono text-gray-500">Accounts</p><p className="text-[11px] font-mono text-white/90">{result.totalAccounts}</p></div>
                  <div className="text-center"><p className="text-[7px] font-mono text-gray-500">Critical</p><p className="text-[11px] font-mono text-red-400">{result.criticalAccounts}</p></div>
                  <div className="text-center"><p className="text-[7px] font-mono text-gray-500">High Risk</p><p className="text-[11px] font-mono text-orange-400">{result.highRiskAccounts}</p></div>
                  <div className="text-center"><p className="text-[7px] font-mono text-gray-500">Breached</p><p className="text-[11px] font-mono text-red-400">{result.trends?.breachedAccounts}</p></div>
                </div>
              </div>

              <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
                <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-2">Predictions (highest risk first)</h3>
                <div className="space-y-1.5 max-h-60 overflow-y-auto">
                  {result.predictions?.map((p: any, i: number) => (
                    <div key={i} className={`p-2 rounded border ${
                      p.riskLevel === 'critical' ? 'border-red-500/20 bg-red-500/[0.03]' :
                      p.riskLevel === 'high' ? 'border-orange-500/20 bg-orange-500/[0.03]' :
                      'border-white/[0.06]'
                    }`}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-[9px] font-mono text-white/90">{p.site}</span>
                          <span className="text-[7px] font-mono text-gray-500">{p.username}</span>
                        </div>
                        <span className={`text-[8px] font-mono px-1.5 py-0.5 rounded border ${riskBadge(p.riskLevel)}`}>
                          {p.riskScore} — {p.riskLevel}
                        </span>
                      </div>
                      <p className="text-[8px] font-mono text-gray-500 mt-1">{p.timeToCompromise}</p>
                      <p className="text-[7px] font-mono text-violet-400/80 mt-0.5">→ {p.recommendation}</p>
                      {p.primaryFactors?.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {p.primaryFactors.map((f: string, j: number) => (
                            <span key={j} className="text-[6px] font-mono text-gray-600 px-1 py-0.5 rounded bg-white/[0.03]">{f}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {result.recommendations?.length > 0 && (
                <div className="bg-amber-500/5 border border-amber-500/10 rounded-lg p-4">
                  <h3 className="text-[9px] font-mono text-amber-400 uppercase tracking-wider mb-2">Recommendations</h3>
                  <ul className="space-y-1">
                    {result.recommendations.map((r: string, i: number) => (
                      <li key={i} className="text-[8px] font-mono text-gray-400 flex items-start gap-1.5">
                        <span className="text-amber-400">→</span> {r}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
