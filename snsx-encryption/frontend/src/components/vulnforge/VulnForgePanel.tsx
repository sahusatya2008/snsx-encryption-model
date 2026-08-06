'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Shield, AlertTriangle, CheckCircle, Search, FileText,
  Globe, Lock, Server, Code, ExternalLink, Download,
} from 'lucide-react';
import { vulnForgeScan, vulnForgeReport } from '@/lib/api';

export function VulnForgePanel() {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<any>(null);
  const [report, setReport] = useState<string | null>(null);

  const handleScan = async () => {
    if (!url.trim()) { setError('Enter a URL to scan'); return; }
    setLoading(true); setError(''); setResult(null); setReport(null);
    try {
      const res = await vulnForgeScan(url);
      setResult(res);
    } catch (err: any) {
      setError(err.message);
    }
    setLoading(false);
  };

  const handleReport = async () => {
    if (!url.trim()) { setError('Enter a URL'); return; }
    setLoading(true); setError('');
    try {
      const res = await vulnForgeReport(url);
      setReport(res.report);
      if (res.score !== undefined && !result) {
        setResult({ score: res.score, severity: res.severity });
      }
    } catch (err: any) {
      setError(err.message);
    }
    setLoading(false);
  };

  const downloadReport = () => {
    if (!report) return;
    const blob = new Blob([report], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `vulnforge_report_${Date.now()}.txt`;
    a.click();
  };

  const severityColor = (sev: string) => {
    switch (sev) {
      case 'critical': return 'text-red-400 bg-red-500/10 border-red-500/20';
      case 'high': return 'text-orange-400 bg-orange-500/10 border-orange-500/20';
      case 'medium': return 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20';
      case 'low': return 'text-blue-400 bg-blue-500/10 border-blue-500/20';
      default: return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20';
    }
  };

  const statusIcon = (status: string) => {
    switch (status) {
      case 'pass': return <CheckCircle size={12} className="text-emerald-400" />;
      case 'warn': return <AlertTriangle size={12} className="text-yellow-400" />;
      case 'fail': return <AlertTriangle size={12} className="text-red-400" />;
      default: return <span className="w-3 h-3 rounded-full bg-gray-500 inline-block" />;
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">SNSX VulnForge</h2>
          <p className="text-[11px] font-mono text-gray-500 mt-0.5">
            Automated web security scanner — OWASP Top 10, SSL, headers, & more
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Shield size={16} className="text-orange-400" />
          <span className="text-[10px] font-mono text-orange-400">Zero External Cost</span>
        </div>
      </div>

      <div className="flex gap-2">
        <div className="flex-1 relative">
          <Globe size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input value={url} onChange={e => setUrl(e.target.value)}
            placeholder="https://example.com"
            className="w-full pl-8 pr-3 py-2.5 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 placeholder-gray-600 focus:outline-none focus:border-orange-500/50"
            onKeyDown={e => e.key === 'Enter' && handleScan()}
          />
        </div>
        <button onClick={handleScan} disabled={loading}
          className="px-4 py-2.5 rounded-lg border border-orange-500/30 bg-orange-500/[0.06] text-[10px] font-mono text-orange-400 hover:bg-orange-500/[0.1] transition-colors disabled:opacity-40 flex items-center gap-2"
        >
          {loading ? (
            <motion.svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
              animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}>
              <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83" strokeLinecap="round" />
            </motion.svg>
          ) : (<><Search size={14} /> Scan</>)}
        </button>
        <button onClick={handleReport} disabled={loading}
          className="px-4 py-2.5 rounded-lg border border-white/[0.08] bg-white/[0.02] text-[10px] font-mono text-gray-400 hover:text-gray-200 transition-colors disabled:opacity-40 flex items-center gap-2"
        >
          <FileText size={14} /> Report
        </button>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 flex items-start gap-2">
          <AlertTriangle size={14} className="text-red-400 mt-0.5 shrink-0" />
          <p className="text-[10px] font-mono text-red-400">{error}</p>
        </div>
      )}

      {result && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider">Scan Results</h3>
                <div className={`px-2 py-0.5 rounded text-[9px] font-mono border ${severityColor(result.severity)}`}>
                  Score: {result.score}/100 — {result.severity.toUpperCase()}
                </div>
              </div>

              <p className="text-[9px] font-mono text-gray-400 mb-4">{result.summary}</p>

              <div className="space-y-1.5 max-h-80 overflow-y-auto">
                {result.checks?.map((check: any, i: number) => (
                  <div key={i} className="flex items-start gap-2 p-2 rounded hover:bg-white/[0.02]">
                    <span className="mt-0.5">{statusIcon(check.status)}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono text-white/80">{check.name}</span>
                        {check.status === 'fail' && (
                          <span className={`text-[7px] font-mono px-1 py-0.5 rounded ${
                            check.severity === 'critical' ? 'bg-red-500/10 text-red-400' :
                            check.severity === 'high' ? 'bg-orange-500/10 text-orange-400' :
                            'bg-yellow-500/10 text-yellow-400'
                          }`}>{check.severity}</span>
                        )}
                      </div>
                      <p className="text-[8px] font-mono text-gray-500 truncate">{check.detail}</p>
                      {check.recommendation && (
                        <p className="text-[7px] font-mono text-orange-400/80 mt-0.5">→ {check.recommendation}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-3 pt-3 border-t border-white/[0.04] flex items-center gap-4 text-[8px] font-mono text-gray-500">
                <span>✓ {result.checks?.filter((c: any) => c.status === 'pass').length} passed</span>
                <span>⚠ {result.checks?.filter((c: any) => c.status === 'warn').length} warnings</span>
                <span>✗ {result.checks?.filter((c: any) => c.status === 'fail').length} issues</span>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
              <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-3">Summary</h3>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[8px] font-mono text-gray-500">Target</span>
                  <span className="text-[9px] font-mono text-white/70 truncate max-w-[120px]">{result.url}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[8px] font-mono text-gray-500">Severity</span>
                  <span className={`text-[9px] font-mono ${result.severity === 'safe' ? 'text-emerald-400' : 'text-orange-400'}`}>{result.severity}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[8px] font-mono text-gray-500">Score</span>
                  <span className="text-[9px] font-mono text-white/70">{result.score}/100</span>
                </div>
              </div>
            </div>

            <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
              <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-3">Checks Performed</h3>
              <div className="space-y-1 text-[8px] font-mono text-gray-500">
                <div className="flex items-center gap-2"><Server size={10} /> Security Headers (8)</div>
                <div className="flex items-center gap-2"><Lock size={10} /> SSL/TLS Certificate</div>
                <div className="flex items-center gap-2"><Code size={10} /> SQL Injection Test</div>
                <div className="flex items-center gap-2"><Code size={10} /> XSS Test</div>
                <div className="flex items-center gap-2"><FileText size={10} /> Sensitive Path Discovery</div>
                <div className="flex items-center gap-2"><AlertTriangle size={10} /> Directory Traversal</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {report && (
        <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider">Text Report</h3>
            <button onClick={downloadReport} className="text-gray-500 hover:text-gray-300 flex items-center gap-1 text-[9px] font-mono">
              <Download size={12} /> Download
            </button>
          </div>
          <pre className="text-[8px] font-mono text-gray-400 whitespace-pre-wrap max-h-60 overflow-y-auto">{report}</pre>
        </div>
      )}

      {!result && !error && (
        <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-8 text-center">
          <Search size={32} className="mx-auto text-gray-600 mb-3" />
          <p className="text-[11px] font-mono text-gray-500">Enter a URL and click Scan to test for vulnerabilities</p>
          <p className="text-[8px] font-mono text-gray-600 mt-2">Tests: OWASP Top 10 • Security Headers • SSL/TLS • SQLi • XSS • Directory Traversal</p>
        </div>
      )}
    </div>
  );
}
