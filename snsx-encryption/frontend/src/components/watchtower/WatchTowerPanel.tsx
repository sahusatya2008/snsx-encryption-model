'use client';

import { useState } from 'react';
import { Shield, Search, AlertTriangle, CheckCircle, XCircle, ExternalLink, Copy, Check } from 'lucide-react';

export function WatchTowerPanel() {
  const [domain, setDomain] = useState('');
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');

  const scan = async () => {
    if (!domain) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const r = await fetch('/api/watchtower/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain }),
      });
      if (!r.ok) { const e = await r.json(); setError(e.error); setLoading(false); return; }
      const data = await r.json();
      setResult(data);
    } catch (e: any) { setError(e.message); }
    setLoading(false);
  };

  const gradeColors: Record<string, string> = {
    'A+': 'text-green-400 bg-green-500/10 border-green-500/30',
    'A': 'text-green-400 bg-green-500/10 border-green-500/30',
    'B': 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30',
    'C': 'text-orange-400 bg-orange-500/10 border-orange-500/30',
    'D': 'text-red-400 bg-red-500/10 border-red-500/30',
    'F': 'text-red-500 bg-red-500/20 border-red-500/40',
  };

  const copy = (label: string, val: string) => {
    navigator.clipboard.writeText(val);
    setCopied(label);
    setTimeout(() => setCopied(''), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 mb-6">
        <Shield className="text-emerald-400" size={24} />
        <div>
          <h2 className="text-lg font-semibold text-white">WatchTower</h2>
          <p className="text-xs text-gray-500">Certificate Intelligence & TLS Security Scanner</p>
        </div>
      </div>

      <div className="snsx-card p-5">
        <div className="flex gap-2">
          <input
            className="snsx-input flex-1 p-2 text-sm"
            value={domain}
            onChange={e => setDomain(e.target.value)}
            placeholder="example.com"
            onKeyDown={e => e.key === 'Enter' && scan()}
          />
          <button onClick={scan} disabled={loading} className="snsx-button snsx-button-primary text-xs px-4 py-2">
            <Search size={12} className={loading ? 'animate-spin' : ''} /> Scan
          </button>
        </div>
        {error && <p className="text-xs text-red-400 mt-2">{error}</p>}
      </div>

      {result && (
        <>
          {/* Grade */}
          <div className="snsx-card p-5">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] text-gray-500 uppercase">TLS Grade</span>
                <div className={`inline-block mt-1 px-3 py-1 rounded border text-lg font-bold ${gradeColors[result.tlsGrade?.grade] || 'text-gray-400'}`}>
                  {result.tlsGrade?.grade || 'N/A'}
                </div>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-gray-500 uppercase">Score</span>
                <div className="text-2xl font-bold text-white">{result.score || 0}/100</div>
              </div>
            </div>
            {result.tlsGrade?.issues?.length > 0 && (
              <div className="mt-3 space-y-1">
                <span className="text-[10px] text-gray-500 uppercase">Issues</span>
                {result.tlsGrade.issues.map((issue: string, i: number) => (
                  <div key={i} className="flex items-center gap-2 text-[11px] text-red-400">
                    <AlertTriangle size={10} /> {issue}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Certificate Info */}
          {result.certInfo && (
            <div className="snsx-card p-5">
              <h3 className="text-sm font-medium text-white mb-3">Certificate</h3>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div><span className="text-gray-500">Subject:</span> <span className="text-white">{result.certInfo.subject}</span></div>
                <div><span className="text-gray-500">Issuer:</span> <span className="text-white">{result.certInfo.issuer}</span></div>
                <div><span className="text-gray-500">Valid:</span> <span className={result.certInfo.expired ? 'text-red-400' : 'text-green-400'}>{result.certInfo.validDays} days</span></div>
                <div><span className="text-gray-500">Algorithm:</span> <span className="text-white">{result.certInfo.keyAlgorithm} ({result.certInfo.keySize} bit)</span></div>
                <div className="col-span-2"><span className="text-gray-500">Fingerprint:</span> <span className="text-[10px] font-mono text-cyan-400">{result.certInfo.fingerprint.slice(0, 48)}...</span></div>
              </div>
            </div>
          )}

          {/* Security Headers */}
          <div className="snsx-card p-5">
            <h3 className="text-sm font-medium text-white mb-3">Security Headers</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {Object.entries(result.securityHeaders || {}).map(([key, val]) => (
                <div key={key} className={`p-2 rounded text-xs flex items-center gap-1.5 ${val ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'}`}>
                  {val ? <CheckCircle size={10} /> : <XCircle size={10} />}
                  {key.replace(/([A-Z])/g, ' $1').trim()}
                </div>
              ))}
            </div>
          </div>

          {/* Vulnerabilities */}
          {result.vulnerabilities?.length > 0 && (
            <div className="snsx-card p-5">
              <h3 className="text-sm font-medium text-white mb-3">Vulnerabilities</h3>
              {result.vulnerabilities.map((v: string, i: number) => (
                <div key={i} className="flex items-center gap-2 text-xs text-yellow-400 mb-1">
                  <AlertTriangle size={10} /> {v}
                </div>
              ))}
            </div>
          )}

          {/* CT Logs */}
          {result.ctLogs?.length > 0 && (
            <div className="snsx-card p-5">
              <h3 className="text-sm font-medium text-white mb-3">Certificate Transparency Logs ({result.ctLogs.length})</h3>
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {result.ctLogs.map((log: any, i: number) => (
                  <div key={i} className="text-[10px] text-gray-500 font-mono">
                    [{new Date(log.timestamp).toLocaleDateString()}] {log.issuer?.slice(0, 60)}...
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
