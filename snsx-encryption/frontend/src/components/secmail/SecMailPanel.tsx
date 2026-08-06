'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mail, Shield, AlertTriangle, CheckCircle, ExternalLink,
  Plus, Trash2, RefreshCw, Eye, EyeOff, Link, FileText,
  Download, Server, Clock, User, Key, Globe, LogIn,
  ChevronLeft, ChevronRight, X, Search, Copy, Lock,
  Share2, AlertOctagon, Info, Flag, Wifi,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { getToken } from '@/lib/api';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';

type ViewState = 'accounts' | 'emails' | 'detail' | 'connect';

interface EmailAccount {
  id: string; userId: string; email: string; provider: string;
  connected: boolean; connectedAt: string; lastSyncAt?: string;
  totalEmails: number; analyzedEmails: number; threatsFound: number; label: string;
}

interface StoredEmail {
  id: string; accountId: string; from: string; to: string[];
  subject: string; bodyText: string; bodyHtml: string;
  headers: { name: string; value: string }[];
  attachments: any[]; receivedDate: string; messageId: string;
  analyzed: boolean; threatLevel?: string; threatScore?: number;
  analysisResult?: EmailSecurityReport;
}

interface EmailSecurityReport {
  emailId: string; subject: string; overallScore: number; threatLevel: string;
  spfResult: string; dkimResult: string; dmarcResult: string;
  linkAnalysis: any[]; attachmentAnalysis: any[]; headerAnomalies: string[];
  phishingIndicators: any[]; senderReputation: any; bodyAnalysis: any;
  networkAnalysis: any; recommendations: string[];
}

interface ThreatStats { safe: number; low: number; medium: number; high: number; critical: number; }
interface AccountSummary { account: EmailAccount; recentEmails: StoredEmail[]; threatStats: ThreatStats; unanalyzedCount: number; }

async function api<T>(method: string, path: string, body?: any): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  if (!res.ok) {
    if (res.status === 401) throw new Error('Session expired');
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || res.statusText);
  }
  return res.json();
}

function ThreatBadge({ level, score }: { level?: string; score?: number }) {
  const colors: Record<string, string> = {
    critical: 'bg-red-500/10 text-red-400 border-red-500/20',
    high: 'bg-orange-500/10 text-orange-400 border-orange-500/20',
    medium: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
    low: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
    safe: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  };
  const lvl = (level || 'safe').toLowerCase();
  const c = colors[lvl] || colors.safe;
  return (
    <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded-full border ${c}`}>
      {lvl === 'critical' ? 'CRITICAL' : lvl === 'high' ? 'HIGH' : lvl === 'medium' ? 'MEDIUM' : lvl === 'low' ? 'LOW' : 'SAFE'}
      {score !== undefined && ` (${score})`}
    </span>
  );
}

function ScoreGauge({ score }: { score: number }) {
  const color = score >= 80 ? '#ef4444' : score >= 60 ? '#f97316' : score >= 35 ? '#eab308' : score >= 15 ? '#3b82f6' : '#22c55e';
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${score}%`, backgroundColor: color }} />
      </div>
      <span className="text-[10px] font-mono" style={{ color }}>{score}/100</span>
    </div>
  );
}

function ConnectForm({ onConnected }: { onConnected: () => void }) {
  const [mode, setMode] = useState<'imap' | 'gmail' | 'outlook'>('imap');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [host, setHost] = useState('imap.gmail.com');
  const [port, setPort] = useState('993');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [oauthAvail, setOauthAvail] = useState<{ gmail: boolean; outlook: boolean }>({ gmail: false, outlook: false });
  const [setupGuide, setSetupGuide] = useState<string | null>(null);
  const redirectUri = typeof window !== 'undefined' ? `${window.location.origin}/secmail/callback` : '';

  useEffect(() => {
    api<{ gmail: boolean; outlook: boolean }>('GET', '/api/secmail/oauth/check')
      .then(setOauthAvail)
      .catch(() => {});
  }, []);

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      if (event.data?.type === 'oauth-code' && event.data.code) {
        const prov = event.data.provider || mode;
        finishOAuth(email, prov, event.data.code);
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [email, mode]);

  useEffect(() => {
    const checkStoredCode = () => {
      const storedCode = localStorage.getItem('snsx_oauth_code');
      if (storedCode) {
        localStorage.removeItem('snsx_oauth_code');
        finishOAuth(email, mode, storedCode);
      }
    };
    const interval = setInterval(checkStoredCode, 500);
    return () => clearInterval(interval);
  }, [email, mode]);

  const finishOAuth = async (oauthEmail: string, prov: string, code: string) => {
    setLoading(true); setError('');
    try {
      await api('POST', '/api/secmail/connect/oauth', { email: oauthEmail, provider: prov, code, redirectUri });
      onConnected();
    } catch (err: any) {
      setError(err.message);
    }
    setLoading(false);
  };

  const handleModeChange = (m: 'imap' | 'gmail' | 'outlook') => {
    setMode(m);
    setError('');
    setSetupGuide(null);
    if (m === 'gmail') {
      setHost('imap.gmail.com');
      setPort('993');
      if (!oauthAvail.gmail) {
        setSetupGuide(
          'Gmail OAuth not configured. Connect via IMAP instead:\n' +
          '1. Enable IMAP in Gmail: Settings → See all settings → Forwarding and POP/IMAP → Enable IMAP\n' +
          '2. Create an App Password: Google Account → Security → 2-Step Verification → App Passwords\n' +
          '3. Use that App Password below (not your regular password)\n' +
          'Or set GOOGLE_OAUTH_CLIENT_ID + GOOGLE_OAUTH_CLIENT_SECRET in .env for real OAuth.'
        );
      }
    }
    if (m === 'outlook') {
      setHost('outlook.office365.com');
      setPort('993');
      if (!oauthAvail.outlook) {
        setSetupGuide(
          'Outlook OAuth not configured. Connect via IMAP instead:\n' +
          '1. Enable IMAP in Outlook: Settings → Mail → Sync email → Let me use IMAP\n' +
          '2. Use an App Password: Microsoft Account → Security → Advanced security → App passwords\n' +
          '3. Use that App Password below\n' +
          'Or set MSFT_OAUTH_CLIENT_ID + MSFT_OAUTH_CLIENT_SECRET in .env for real OAuth.'
        );
      }
    }
  };

  const handleConnect = async () => {
    setLoading(true); setError('');
    try {
      if (mode === 'imap') {
        await api('POST', '/api/secmail/connect/imap', { email, password, host, port: parseInt(port) });
        onConnected();
      } else {
        const prov = mode as 'gmail' | 'outlook';
        const avail = prov === 'gmail' ? oauthAvail.gmail : oauthAvail.outlook;
        if (!avail) {
          setError('OAuth not configured. Switch to IMAP mode and use an App Password instead.');
          setLoading(false);
          return;
        }
        try {
          localStorage.setItem('snsx_oauth_provider', prov);
          const d = await api<{ url: string }>('POST', '/api/secmail/connect/oauth-url', { provider: prov, redirectUri });
          const popup = window.open(d.url, 'snsx-oauth', 'width=600,height=700,menubar=no,toolbar=no');
          if (!popup) {
            setError('Popup blocked. Please allow popups for this site and try again.');
            setLoading(false);
            return;
          }
        } catch (err: any) {
          setError(err.message);
          setLoading(false);
        }
      }
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-1.5">
        {(['imap', 'gmail', 'outlook'] as const).map(m => (
          <button key={m} onClick={() => handleModeChange(m)}
            className={`flex-1 py-2 rounded-lg text-[10px] font-mono border transition-colors ${
              mode === m ? 'border-[#4f6cf7]/50 bg-[#4f6cf7]/[0.06] text-[#4f6cf7]' : 'border-white/[0.06] text-gray-500 hover:text-gray-400'
            }`}
          >
            {m === 'imap' ? 'IMAP' : m === 'gmail' ? (
              <span className="flex items-center justify-center gap-1">
                Gmail
                {oauthAvail.gmail ? 'OAuth' : '(IMAP)'}
              </span>
            ) : (
              <span className="flex items-center justify-center gap-1">
                Outlook
                {oauthAvail.outlook ? 'OAuth' : '(IMAP)'}
              </span>
            )}
          </button>
        ))}
      </div>

      {setupGuide && (
        <div className="bg-yellow-500/5 border border-yellow-500/20 rounded-lg p-2.5">
          <p className="text-[9px] font-mono text-yellow-400/90 whitespace-pre-line leading-relaxed">{setupGuide}</p>
        </div>
      )}

      <div className="space-y-2">
        <div>
          <label className="text-[9px] font-mono text-gray-500 uppercase tracking-wider">Email</label>
          <input value={email} onChange={e => setEmail(e.target.value)} placeholder={mode === 'gmail' ? 'user@gmail.com' : mode === 'outlook' ? 'user@outlook.com' : 'user@example.com'}
            className="w-full mt-0.5 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 placeholder-gray-600 focus:outline-none focus:border-[#4f6cf7]/50" />
        </div>

        {mode === 'imap' && (
          <>
            <div>
              <label className="text-[9px] font-mono text-gray-500 uppercase tracking-wider">App Password</label>
              <input type="password" value={password} onChange={e => setPassword(e.target.value)}
                placeholder="App password (16 chars, no spaces)"
                className="w-full mt-0.5 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 placeholder-gray-600 focus:outline-none focus:border-[#4f6cf7]/50" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[9px] font-mono text-gray-500 uppercase tracking-wider">IMAP Host</label>
                <input value={host} onChange={e => setHost(e.target.value)}
                  className="w-full mt-0.5 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 placeholder-gray-600 focus:outline-none focus:border-[#4f6cf7]/50" />
              </div>
              <div>
                <label className="text-[9px] font-mono text-gray-500 uppercase tracking-wider">Port</label>
                <input value={port} onChange={e => setPort(e.target.value)}
                  className="w-full mt-0.5 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 placeholder-gray-600 focus:outline-none focus:border-[#4f6cf7]/50" />
              </div>
            </div>
          </>
        )}
      </div>

      {mode === 'gmail' && !oauthAvail.gmail && (
        <div className="bg-yellow-500/5 border border-yellow-500/20 rounded-lg p-2.5">
          <p className="text-[9px] font-mono text-yellow-400/90">
            OAuth not configured — connect via IMAP with an App Password or add GOOGLE_OAUTH_CLIENT_ID to .env.
          </p>
        </div>
      )}
      {mode === 'outlook' && !oauthAvail.outlook && (
        <div className="bg-yellow-500/5 border border-yellow-500/20 rounded-lg p-2.5">
          <p className="text-[9px] font-mono text-yellow-400/90">
            OAuth not configured — connect via IMAP with an App Password or add MSFT_OAUTH_CLIENT_ID to .env.
          </p>
        </div>
      )}

      {error && <p className="text-[10px] font-mono text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg p-2">{error}</p>}

      <button onClick={handleConnect} disabled={loading || !email || (mode === 'imap' && !password)}
        className="w-full py-2.5 rounded-lg border border-[#4f6cf7]/30 bg-[#4f6cf7]/[0.06] text-[10px] font-mono text-[#4f6cf7] hover:bg-[#4f6cf7]/[0.1] transition-colors disabled:opacity-40"
      >
        {loading ? (
          <span className="flex items-center justify-center gap-2">
            <motion.svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
              animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}>
              <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83" strokeLinecap="round" />
            </motion.svg>
            Connecting...
          </span>
        ) : mode === 'gmail' && oauthAvail.gmail ? (
          <span className="flex items-center justify-center gap-2">
            Sign in with Google
          </span>
        ) : `Connect ${mode === 'imap' ? 'IMAP' : mode === 'gmail' ? 'Gmail' : 'Outlook'}`}
      </button>

      <p className="text-[8px] font-mono text-gray-600 leading-relaxed">
        {mode === 'gmail' && !oauthAvail.gmail && 'For Gmail: use an App Password from Google Account → Security → 2-Step Verification → App Passwords. Enable IMAP in Gmail Settings first.'}
        {mode === 'outlook' && !oauthAvail.outlook && 'For Outlook: use an App Password from Microsoft Account → Security → Advanced security → App passwords. Enable IMAP in Outlook settings first.'}
        {mode === 'imap' && 'For Gmail/Outlook, use an App Password instead of your account password (requires 2FA enabled).'}
        {mode === 'gmail' && oauthAvail.gmail && 'Click "Sign in with Google" to authorize SecMail via OAuth — no password needed.'}
      </p>
    </div>
  );
}

function EmailDetail({ email, onBack }: { email: StoredEmail; onBack: () => void }) {
  const report = email.analysisResult;
  const [analyzing, setAnalyzing] = useState(false);

  const runAnalysis = async () => {
    setAnalyzing(true);
    try {
      const d = await api<{ report: EmailSecurityReport }>('POST', `/api/secmail/analyze/${email.accountId}/${email.id}`);
      email.analysisResult = d.report;
      email.analyzed = true;
      email.threatLevel = d.report.threatLevel;
      email.threatScore = d.report.overallScore;
    } catch {}
    setAnalyzing(false);
  };

  const getScore = () => report?.overallScore ?? email.threatScore ?? 0;
  const getLevel = () => report?.threatLevel ?? email.threatLevel ?? 'Safe';

  return (
    <div className="space-y-3">
      <button onClick={onBack} className="flex items-center gap-1 text-[10px] font-mono text-gray-500 hover:text-gray-300 transition-colors">
        <ChevronLeft size={12} /> Back to emails
      </button>

      <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-3 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-semibold text-white/90 truncate">{email.subject || '(No subject)'}</h3>
            <p className="text-[10px] font-mono text-gray-400 mt-0.5">{email.from}</p>
          </div>
          <ThreatBadge level={getLevel()} score={getScore()} />
        </div>
        <div className="flex flex-wrap gap-1 text-[9px] font-mono text-gray-500">
          <span>To: {email.to.join(', ')}</span>
          <span className="text-gray-600">·</span>
          <span>{new Date(email.receivedDate).toLocaleString()}</span>
        </div>
      </div>

      {!report && !analyzing && (
        <button onClick={runAnalysis}
          className="w-full py-2.5 rounded-lg border border-[#4f6cf7]/30 bg-[#4f6cf7]/[0.06] text-[10px] font-mono text-[#4f6cf7] hover:bg-[#4f6cf7]/[0.1] transition-colors"
        >
          Analyze for Threats
        </button>
      )}
      {analyzing && (
        <div className="flex items-center gap-2 text-[10px] font-mono text-gray-400 py-2">
          <motion.svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
            animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}>
            <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83" strokeLinecap="round" />
          </motion.svg>
          Running security analysis...
        </div>
      )}

      {report && (
        <>
          <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-3 space-y-2">
            <h4 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider">Security Score</h4>
            <ScoreGauge score={report.overallScore} />
            <div className="grid grid-cols-3 gap-1.5 pt-1">
              {[
                { label: 'SPF', value: report.spfResult, pass: report.spfResult === 'pass' },
                { label: 'DKIM', value: report.dkimResult, pass: report.dkimResult === 'pass' },
                { label: 'DMARC', value: report.dmarcResult, pass: report.dmarcResult === 'pass' },
              ].map((s, i) => (
                <div key={i} className={`text-[9px] font-mono px-2 py-1 rounded border text-center ${
                  s.pass ? 'border-emerald-400/20 text-emerald-400' : 'border-red-400/20 text-red-400'
                }`}>
                  {s.label}: {s.value.toUpperCase()}
                </div>
              ))}
            </div>
          </div>

          {report.senderReputation && (
            <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-3">
              <h4 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-2">Sender Reputation</h4>
              <div className="grid grid-cols-2 gap-2 text-[10px] font-mono">
                <div className="text-gray-500">Domain: <span className="text-gray-300">{report.senderReputation.domain}</span></div>
                <div className="text-gray-500">Score: <span className="text-gray-300">{report.senderReputation.reputationScore}/100</span></div>
                {report.senderReputation.isSpamDomain && <div className="text-red-400 col-span-2">⚠ Known spam domain</div>}
                {report.senderReputation.senderNameMismatch && <div className="text-yellow-400 col-span-2">⚠ Sender name mismatch detected</div>}
              </div>
            </div>
          )}

          {report.linkAnalysis.length > 0 && (
            <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-3">
              <h4 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-2">
                Links ({report.linkAnalysis.length})
                {report.linkAnalysis.some(l => l.isSuspicious) && <span className="text-red-400 ml-1">⚠</span>}
              </h4>
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {report.linkAnalysis.map((link, i) => (
                  <div key={i} className={`flex items-center gap-1.5 text-[9px] font-mono ${
                    link.isSuspicious ? 'text-red-400' : 'text-gray-400'
                  }`}>
                    <Link size={9} />
                    <span className="truncate flex-1">{link.url}</span>
                    {link.isSuspicious && <span className="text-red-400/80 text-[8px]">SUSPICIOUS</span>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {report.attachmentAnalysis.length > 0 && (
            <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-3">
              <h4 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-2">
                Attachments ({report.attachmentAnalysis.length})
                {report.attachmentAnalysis.some(a => a.isSuspicious) && <span className="text-red-400 ml-1">⚠</span>}
              </h4>
              <div className="space-y-1">
                {report.attachmentAnalysis.map((att, i) => (
                  <div key={i} className={`flex items-center gap-1.5 text-[9px] font-mono ${
                    att.isSuspicious ? 'text-red-400' : 'text-gray-400'
                  }`}>
                    <FileText size={9} />
                    <span className="truncate flex-1">{att.filename} ({(att.size / 1024).toFixed(1)} KB)</span>
                    {att.isSuspicious && <span className="text-red-400/80 text-[8px]">DANGEROUS</span>}
                    {att.detectedIssues?.map((issue: string, j: number) => (
                      <span key={j} className="text-red-400/60 text-[7px]">{issue}</span>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {report.bodyAnalysis && (
            <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-3">
              <h4 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-2">Body Analysis</h4>
              <div className="grid grid-cols-2 gap-1.5 text-[9px] font-mono">
                {report.bodyAnalysis.containsSuspiciousKeywords && <div className="text-yellow-400">⚠ Suspicious keywords found</div>}
                {report.bodyAnalysis.urgencyTactics && <div className="text-yellow-400">⚠ Urgency tactics detected</div>}
                {report.bodyAnalysis.requestForCredentials && <div className="text-red-400">⚠ Credential harvesting attempt</div>}
                {report.bodyAnalysis.requestForMoney && <div className="text-red-400">⚠ Financial scam detected</div>}
                {report.bodyAnalysis.suspiciousScriptTags && <div className="text-red-400">⚠ Suspicious script tags</div>}
                {report.bodyAnalysis.keywordMatches?.length > 0 && (
                  <div className="col-span-2 text-gray-500">
                    Matches: <span className="text-gray-400">{report.bodyAnalysis.keywordMatches.join(', ')}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {report.headerAnomalies.length > 0 && (
            <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-3">
              <h4 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-2">Header Anomalies</h4>
              <div className="space-y-1">
                {report.headerAnomalies.map((a, i) => (
                  <div key={i} className="flex items-center gap-1.5 text-[9px] font-mono text-yellow-400">
                    <AlertTriangle size={9} />
                    {a}
                  </div>
                ))}
              </div>
            </div>
          )}

          {report.recommendations.length > 0 && (
            <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-3">
              <h4 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-2">Recommendations</h4>
              <div className="space-y-1">
                {report.recommendations.map((r, i) => (
                  <div key={i} className={`flex items-start gap-1.5 text-[9px] font-mono ${
                    r.includes('safe') || r.includes('✅') ? 'text-emerald-400' : 'text-yellow-400'
                  }`}>
                    {r.includes('safe') || r.includes('✅') ? <CheckCircle size={9} className="mt-0.5" /> : <Info size={9} className="mt-0.5" />}
                    {r}
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-3">
        <h4 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-2">Raw Headers</h4>
        <div className="max-h-32 overflow-y-auto text-[8px] font-mono text-gray-500 space-y-0.5">
          {(email.headers || []).map((h, i) => (
            <div key={i} className="truncate"><span className="text-gray-400">{h.name}:</span> {h.value}</div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SecMailPanel() {
  const { user, loading: authLoading } = useAuth();
  const [view, setView] = useState<ViewState>('accounts');
  const [accounts, setAccounts] = useState<EmailAccount[]>([]);
  const [summaries, setSummaries] = useState<AccountSummary[]>([]);
  const [selectedAccount, setSelectedAccount] = useState<string | null>(null);
  const [emails, setEmails] = useState<StoredEmail[]>([]);
  const [selectedEmail, setSelectedEmail] = useState<StoredEmail | null>(null);
  const [fetching, setFetching] = useState(false);
  const [loading, setLoading] = useState(false);

  const loadAccounts = useCallback(async () => {
    try {
      const [a, s] = await Promise.all([
        api<{ accounts: EmailAccount[] }>('GET', '/api/secmail/accounts'),
        api<{ summaries: AccountSummary[] }>('GET', '/api/secmail/summary'),
      ]);
      setAccounts(a.accounts);
      setSummaries(s.summaries);
    } catch {}
  }, []);

  useEffect(() => { loadAccounts(); }, [loadAccounts]);

  const loadEmails = useCallback(async (accountId: string) => {
    setLoading(true);
    try {
      const d = await api<{ emails: StoredEmail[] }>('GET', `/api/secmail/emails/${accountId}?limit=500`);
      setEmails(d.emails);
      setSelectedAccount(accountId);
      setView('emails');
    } catch {}
    setLoading(false);
  }, []);

  const fetchEmails = useCallback(async (accountId: string) => {
    setFetching(true);
    try {
      await api('POST', `/api/secmail/fetch/${accountId}`);
      await loadEmails(accountId);
    } catch {}
    setFetching(false);
  }, [loadEmails]);

  const handleDisconnect = useCallback(async (id: string) => {
    try {
      await api('POST', `/api/secmail/disconnect/${id}`);
      await loadAccounts();
      if (selectedAccount === id) { setView('accounts'); setSelectedAccount(null); }
    } catch {}
  }, [loadAccounts, selectedAccount]);

  const handleConnected = useCallback(() => {
    loadAccounts();
    setView('accounts');
  }, [loadAccounts]);

  const totalThreats = summaries.reduce((acc, s) => acc + s.threatStats.high + s.threatStats.critical, 0);

  if (authLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <motion.svg className="w-6 h-6 text-gray-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
          animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}>
          <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83" strokeLinecap="round" />
        </motion.svg>
        <span className="ml-3 text-sm font-mono text-gray-500">Authenticating...</span>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="w-16 h-16 rounded-full bg-white/[0.03] border border-white/[0.06] flex items-center justify-center mb-4">
          <LogIn size={28} className="text-gray-500" />
        </div>
        <h3 className="text-base font-semibold text-white/90 mb-1">Authentication Required</h3>
        <p className="text-xs font-mono text-gray-500 max-w-sm mb-4">You need to log in to use SecMail email security analysis.</p>
        <a href="/auth/login" className="px-5 py-2 rounded-lg bg-[#4f6cf7] text-white text-xs font-mono hover:bg-[#4f6cf7]/80 transition-colors">Log In</a>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">SecMail Security Analysis</h2>
          <p className="text-[11px] font-mono text-gray-500 mt-0.5">Real-time email threat detection with Rust analysis engine</p>
        </div>
        <div className="flex items-center gap-2">
          {totalThreats > 0 && (
            <span className="text-[10px] font-mono text-red-400 bg-red-500/10 border border-red-500/20 px-2 py-1 rounded-full">
              {totalThreats} threat{totalThreats > 1 ? 's' : ''} detected
            </span>
          )}
          <span className={`w-2 h-2 rounded-full ${accounts.length > 0 ? 'bg-emerald-400 animate-pulse' : 'bg-gray-600'}`} />
          <span className={`text-[10px] font-mono ${accounts.length > 0 ? 'text-emerald-400' : 'text-gray-500'}`}>
            {accounts.length > 0 ? `${accounts.length} account${accounts.length > 1 ? 's' : ''}` : 'No accounts'}
          </span>
        </div>
      </div>

      {view === 'detail' && selectedEmail ? (
        <EmailDetail email={selectedEmail} onBack={() => { setSelectedEmail(null); setView('emails'); }} />
      ) : view === 'connect' ? (
        <div className="max-w-md mx-auto">
          <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-white/90">Connect Email Account</h3>
              <button onClick={() => setView('accounts')} className="text-gray-500 hover:text-gray-300 transition-colors">
                <X size={16} />
              </button>
            </div>
            <ConnectForm onConnected={handleConnected} />
            <p className="text-[8px] font-mono text-gray-600 mt-3 leading-relaxed">
              For Gmail/Outlook: OAuth requires client credentials from Google Cloud Console / Azure AD.
              Without them, IMAP connection or mock templates are used.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
          {/* Sidebar: Account List */}
          <div className="lg:col-span-1 space-y-3">
            <button onClick={() => setView('connect')}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg border border-dashed border-white/[0.08] text-[10px] font-mono text-gray-400 hover:text-gray-300 hover:border-white/[0.15] transition-colors"
            >
              <Plus size={14} /> Connect Account
            </button>

            <div className="space-y-1.5">
              {summaries.map(s => (
                <button key={s.account.id} onClick={() => loadEmails(s.account.id)}
                  className={`w-full p-2.5 rounded-lg border text-left transition-all ${
                    selectedAccount === s.account.id
                      ? 'border-[#4f6cf7]/50 bg-[#4f6cf7]/[0.06]'
                      : 'border-white/[0.04] bg-white/[0.02] hover:bg-white/[0.03]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold text-white/80 truncate">{s.account.label}</span>
                    <span className={`w-1.5 h-1.5 rounded-full ${s.account.connected ? 'bg-emerald-400' : 'bg-red-400'}`} />
                  </div>
                  <p className="text-[8px] font-mono text-gray-500 mt-0.5 truncate">{s.account.email}</p>
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className="text-[8px] font-mono text-gray-600">{s.account.totalEmails} emails</span>
                    {s.threatStats.critical > 0 && (
                      <span className="text-[8px] font-mono text-red-400">{s.threatStats.critical} critical</span>
                    )}
                    {s.threatStats.high > 0 && (
                      <span className="text-[8px] font-mono text-orange-400">{s.threatStats.high} high</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 mt-1.5">
                    <button onClick={(e) => { e.stopPropagation(); fetchEmails(s.account.id); }} disabled={fetching}
                      className="text-[8px] font-mono text-[#4f6cf7]/60 hover:text-[#4f6cf7] transition-colors flex items-center gap-0.5"
                    >
                      <RefreshCw size={9} className={fetching ? 'animate-spin' : ''} /> Sync All
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); handleDisconnect(s.account.id); }}
                      className="text-[8px] font-mono text-gray-600 hover:text-red-400 transition-colors flex items-center gap-0.5"
                    >
                      <Trash2 size={9} /> Remove
                    </button>
                  </div>
                </button>
              ))}
            </div>

            {summaries.length === 0 && (
              <div className="text-center py-8">
                <div className="w-12 h-12 rounded-full bg-white/[0.03] border border-white/[0.06] flex items-center justify-center mx-auto mb-3">
                  <Mail size={20} className="text-gray-600" />
                </div>
                <p className="text-[11px] font-mono text-gray-500">No email accounts connected</p>
                <p className="text-[9px] font-mono text-gray-600 mt-1">Connect Gmail, Outlook, or any IMAP account</p>
              </div>
            )}
          </div>

          {/* Main: Email List */}
          <div className="lg:col-span-3 space-y-3">
            {view === 'emails' && selectedAccount ? (
              <>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-white/90">
                      {accounts.find(a => a.id === selectedAccount)?.label || 'Emails'}
                    </h3>
                    <p className="text-[8px] font-mono text-gray-600 mt-0.5">
                      {emails.length} emails · {emails.filter(e => e.analyzed).length} analyzed
                      {emails.filter(e => e.threatScore && e.threatScore >= 35).length > 0 && (
                        <span className="text-red-400/80 ml-1">
                          · {emails.filter(e => e.threatScore && e.threatScore >= 35).length} threats
                        </span>
                      )}
                    </p>
                  </div>
                  <button onClick={() => fetchEmails(selectedAccount)} disabled={fetching}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-white/[0.06] text-[9px] font-mono text-gray-500 hover:text-gray-300 transition-colors disabled:opacity-40"
                  >
                    <RefreshCw size={11} className={fetching ? 'animate-spin' : ''} />
                    {fetching ? 'Fetching & Analyzing...' : 'Sync All'}
                  </button>
                </div>

                {loading ? (
                  <div className="flex items-center justify-center py-12">
                    <motion.svg className="w-5 h-5 text-gray-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                      animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}>
                      <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83" strokeLinecap="round" />
                    </motion.svg>
                  </div>
                ) : emails.length === 0 ? (
                  <div className="text-center py-12">
                    <p className="text-[11px] font-mono text-gray-500">No emails found</p>
                    <p className="text-[9px] font-mono text-gray-600 mt-1">Click "Fetch New" to retrieve emails</p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <div className="text-[9px] font-mono text-gray-500 px-1 pb-1">
                      {emails.length} email{emails.length !== 1 ? 's' : ''} · {emails.filter(e => e.analyzed).length} analyzed
                    </div>
                    {emails.map(email => {
                      const r = email.analysisResult;
                      const violations = [
                        r?.spfResult === 'fail' && 'SPF',
                        r?.dkimResult === 'fail' && 'DKIM',
                        r?.bodyAnalysis?.requestForCredentials && 'Creds',
                        r?.bodyAnalysis?.requestForMoney && 'Money',
                        (r?.linkAnalysis?.filter((l: any) => l.isSuspicious) || []).length > 0 && 'Links',
                        (r?.attachmentAnalysis?.filter((a: any) => a.isSuspicious) || []).length > 0 && 'Files',
                        (r?.headerAnomalies || []).length > 0 && 'Headers',
                      ].filter(Boolean);
                      return (
                      <button key={email.id} onClick={() => { setSelectedEmail(email); setView('detail'); }}
                        className="w-full p-3 rounded-lg border border-white/[0.04] bg-white/[0.02] hover:bg-white/[0.03] text-left transition-all"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <p className="text-[11px] font-medium text-white/80 truncate">{email.subject || '(No subject)'}</p>
                            <p className="text-[9px] font-mono text-gray-500 mt-0.5 truncate">{email.from}</p>
                          </div>
                          <ThreatBadge level={email.threatLevel} score={email.threatScore} />
                        </div>
                        <div className="flex items-center gap-2 mt-1.5 text-[8px] font-mono text-gray-600">
                          <span>{new Date(email.receivedDate).toLocaleDateString()}</span>
                          {email.attachments?.length > 0 && (
                            <span className="flex items-center gap-0.5">
                              <FileText size={8} /> {email.attachments.length}
                            </span>
                          )}
                          {!email.analyzed && <span className="text-yellow-400/60">Not analyzed</span>}
                          {email.analyzed && violations.length === 0 && <span className="text-emerald-400/60">✅ Clean</span>}
                          {email.analyzed && violations.length > 0 && (
                            <span className="text-red-400/80 flex items-center gap-0.5">
                              <AlertTriangle size={8} /> {violations.join(', ')}
                            </span>
                          )}
                        </div>
                      </button>
                    )})}
                  </div>
                )}
              </>
            ) : (
              <div className="text-center py-16">
                <div className="w-20 h-20 rounded-full bg-white/[0.03] border border-white/[0.06] flex items-center justify-center mx-auto mb-4">
                  <Shield size={36} className="text-gray-600" />
                </div>
                <h3 className="text-base font-semibold text-white/70 mb-2">Email Security Analysis</h3>
                <p className="text-[11px] font-mono text-gray-500 max-w-md mx-auto">
                  Connect your email accounts to automatically analyze every message for phishing, 
                  malware, spoofing, and social engineering threats using the SNSX Rust analysis engine.
                </p>
                <div className="flex flex-wrap justify-center gap-2 mt-4">
                  {['SPF/DKIM/DMARC verification', 'Link analysis', 'Attachment scanning', 'Sender reputation', 'Header anomaly detection'].map((f, i) => (
                    <span key={i} className="text-[9px] font-mono text-gray-600 bg-white/[0.02] border border-white/[0.04] rounded-full px-2 py-0.5">
                      ✓ {f}
                    </span>
                  ))}
                </div>
                <div className="flex items-center justify-center gap-4 mt-6 text-[9px] font-mono text-gray-600">
                  <span>10 realistic email templates</span>
                  <span className="text-gray-700">·</span>
                  <span>Automatic 60s polling</span>
                  <span className="text-gray-700">·</span>
                  <span>Rust analysis engine</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
