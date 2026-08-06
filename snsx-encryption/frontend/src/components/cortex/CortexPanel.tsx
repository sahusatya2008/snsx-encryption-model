'use client';

import { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Shield, AlertTriangle, CheckCircle, Send, Bot,
  Mail, Globe, FileText, Code, MessageSquare, Trash2,
} from 'lucide-react';
import { cortexAnalyze } from '@/lib/api';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  analysis?: any;
  timestamp: number;
}

export function CortexPanel() {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([{
    id: 'welcome',
    role: 'assistant',
    content: 'I am SNSX Cortex, your security analyst. Paste any email, URL, log file, source code, or text and I will analyze it for threats, vulnerabilities, and data leaks.',
    timestamp: Date.now(),
  }]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const detectBadge = (type: string) => {
    switch (type) {
      case 'email': return { icon: <Mail size={12} />, label: 'Email', color: 'text-blue-400 bg-blue-500/10' };
      case 'url': return { icon: <Globe size={12} />, label: 'URL', color: 'text-purple-400 bg-purple-500/10' };
      case 'log': return { icon: <FileText size={12} />, label: 'Log', color: 'text-yellow-400 bg-yellow-500/10' };
      case 'code': return { icon: <Code size={12} />, label: 'Code', color: 'text-emerald-400 bg-emerald-500/10' };
      default: return { icon: <MessageSquare size={12} />, label: 'Text', color: 'text-gray-400 bg-gray-500/10' };
    }
  };

  const severityBadge = (sev: string) => {
    switch (sev) {
      case 'malicious': return { label: 'MALICIOUS', color: 'text-red-400 bg-red-500/10 border-red-500/20' };
      case 'suspicious': return { label: 'SUSPICIOUS', color: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20' };
      case 'informational': return { label: 'INFO', color: 'text-blue-400 bg-blue-500/10 border-blue-500/20' };
      default: return { label: 'SAFE', color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' };
    }
  };

  const handleSubmit = async () => {
    if (!input.trim()) return;
    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      timestamp: Date.now(),
    };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);
    setError('');

    try {
      const res = await cortexAnalyze(input);
      const analysisText = formatAnalysis(res);
      const assistantMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: analysisText,
        analysis: res,
        timestamp: Date.now(),
      };
      setMessages(prev => [...prev, assistantMsg]);
    } catch (err: any) {
      setError(err.message);
    }
    setLoading(false);
  };

  const formatAnalysis = (res: any): string => {
    const lines: string[] = [];
    const badge = detectBadge(res.inputType);
    const sev = severityBadge(res.severity);

    lines.push(`[${badge.label}] ${res.summary}`);
    lines.push(`Severity: ${res.severity.toUpperCase()} (Score: ${res.score}/100)`);
    lines.push('');

    if (res.threats && res.threats.length > 0) {
      lines.push('Threats detected:');
      for (const t of res.threats) {
        lines.push(`  [${t.severity.toUpperCase()}] ${t.type}: ${t.description}`);
        lines.push(`    Evidence: ${t.evidence}`);
      }
      lines.push('');
    }

    if (res.recommendations && res.recommendations.length > 0) {
      lines.push('Recommendations:');
      for (const r of res.recommendations) {
        lines.push(`  → ${r}`);
      }
    }

    return lines.join('\n');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const clearChat = () => {
    setMessages([{
      id: 'welcome',
      role: 'assistant',
      content: 'I am SNSX Cortex, your security analyst. Paste any email, URL, log file, source code, or text and I will analyze it for threats, vulnerabilities, and data leaks.',
      timestamp: Date.now(),
    }]);
    setError('');
  };

  const renderAnalysis = (analysis: any) => {
    if (!analysis) return null;
    const sev = severityBadge(analysis.severity);
    const badge = detectBadge(analysis.inputType);

    return (
      <div className="space-y-2 mt-2">
        <div className="flex items-center gap-2">
          <span className={`text-[8px] font-mono px-1.5 py-0.5 rounded border ${sev.color}`}>{sev.label}</span>
          <span className={`text-[8px] font-mono px-1.5 py-0.5 rounded ${badge.color}`}>{badge.icon} {badge.label}</span>
          <span className="text-[7px] font-mono text-gray-500">Score: {analysis.score}/100</span>
        </div>

        {analysis.threats?.length > 0 && (
          <div className="space-y-1">
            {analysis.threats.map((t: any, i: number) => (
              <div key={i} className={`text-[8px] font-mono p-1.5 rounded ${
                t.severity === 'critical' || t.severity === 'high'
                  ? 'bg-red-500/5 border border-red-500/10'
                  : 'bg-yellow-500/5 border border-yellow-500/10'
              }`}>
                <span className={`font-semibold ${
                  t.severity === 'critical' ? 'text-red-400' :
                  t.severity === 'high' ? 'text-orange-400' :
                  t.severity === 'medium' ? 'text-yellow-400' : 'text-gray-400'
                }`}>[{t.severity.toUpperCase()}]</span>{' '}
                <span className="text-gray-300">{t.type}</span>
                <p className="text-gray-500 mt-0.5">{t.description}</p>
                <p className="text-gray-600 truncate">{t.evidence}</p>
              </div>
            ))}
          </div>
        )}

        {analysis.recommendations?.length > 0 && (
          <div className="bg-amber-500/5 border border-amber-500/10 rounded p-1.5">
            <p className="text-[7px] font-mono text-amber-400 uppercase mb-1">Recommendations</p>
            {analysis.recommendations.map((r: string, i: number) => (
              <p key={i} className="text-[7px] font-mono text-gray-400">→ {r}</p>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col h-[calc(100vh-220px)]">
      <div className="flex items-center justify-between mb-3 shrink-0">
        <div>
          <h2 className="text-lg font-semibold text-white">SNSX Cortex</h2>
          <p className="text-[11px] font-mono text-gray-500 mt-0.5">
            AI Security Analyst — analyze emails, URLs, logs, code & text
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Bot size={16} className="text-indigo-400" />
          <span className="text-[10px] font-mono text-indigo-400">Deterministic Analysis</span>
          <button onClick={clearChat} className="text-gray-500 hover:text-gray-300 ml-2">
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto space-y-3 mb-3 pr-1">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] rounded-lg p-3 ${
              msg.role === 'user'
                ? 'bg-indigo-500/10 border border-indigo-500/20'
                : 'bg-white/[0.02] border border-white/[0.06]'
            }`}>
              {msg.role === 'assistant' && (
                <div className="flex items-center gap-1.5 mb-1.5">
                  <Bot size={12} className="text-indigo-400" />
                  <span className="text-[8px] font-mono text-indigo-400">Cortex</span>
                  <span className="text-[6px] font-mono text-gray-600">{new Date(msg.timestamp).toLocaleTimeString()}</span>
                </div>
              )}
              {msg.role === 'user' && (
                <div className="flex items-center justify-end gap-1.5 mb-1.5">
                  <span className="text-[6px] font-mono text-gray-600">{new Date(msg.timestamp).toLocaleTimeString()}</span>
                  <span className="text-[8px] font-mono text-indigo-400">You</span>
                </div>
              )}

              {msg.id === 'welcome' ? (
                <p className="text-[10px] font-mono text-gray-400 whitespace-pre-wrap">{msg.content}</p>
              ) : msg.role === 'assistant' ? (
                <>
                  <p className="text-[10px] font-mono text-gray-300 whitespace-pre-wrap">{msg.content}</p>
                  {msg.analysis && renderAnalysis(msg.analysis)}
                </>
              ) : (
                <p className="text-[10px] font-mono text-gray-300 whitespace-pre-wrap">{msg.content}</p>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="bg-white/[0.02] border border-white/[0.06] rounded-lg p-3">
              <div className="flex items-center gap-2">
                <motion.svg className="w-4 h-4 text-indigo-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                  animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}>
                  <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83" strokeLinecap="round" />
                </motion.svg>
                <span className="text-[10px] font-mono text-gray-400">Analyzing...</span>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 flex items-start gap-2">
            <AlertTriangle size={14} className="text-red-400 mt-0.5 shrink-0" />
            <p className="text-[10px] font-mono text-red-400">{error}</p>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <div className="shrink-0 bg-white/[0.02] border border-white/[0.06] rounded-lg p-2">
        <div className="flex items-end gap-2">
          <textarea value={input} onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Paste an email, URL, log, code, or any security-related text..."
            className="flex-1 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 placeholder-gray-600 focus:outline-none focus:border-indigo-500/50 resize-none h-10 max-h-32"
            rows={1}
          />
          <button onClick={handleSubmit} disabled={loading || !input.trim()}
            className="px-4 py-2 rounded-lg border border-indigo-500/30 bg-indigo-500/[0.06] text-indigo-400 hover:bg-indigo-500/[0.1] transition-colors disabled:opacity-40 flex items-center gap-2 text-[10px] font-mono"
          >
            <Send size={14} />
          </button>
        </div>
        <p className="text-[7px] font-mono text-gray-600 mt-1.5 px-1">Auto-detects: emails, URLs, server logs, source code. Enter to send.</p>
      </div>
    </div>
  );
}
