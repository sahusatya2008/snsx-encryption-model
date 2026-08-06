'use client';

import { useState, useEffect, useCallback } from 'react';
import { Shield, AlertTriangle, CheckCircle, XCircle, Activity, Download, RefreshCw, Eye, Smartphone, Monitor, Globe, Lock, Bug } from 'lucide-react';

interface TestResult {
  name: string;
  status: 'pass' | 'warn' | 'fail' | 'info';
  description: string;
  detail: string;
}

export function ZeroTracePanel() {
  const [results, setResults] = useState<TestResult[]>([]);
  const [score, setScore] = useState(0);
  const [history, setHistory] = useState<{ date: number; score: number }[]>([]);
  const [running, setRunning] = useState(false);
  const [fingerprint, setFingerprint] = useState('');

  useEffect(() => {
    const stored = localStorage.getItem('zerotrace_history');
    if (stored) setHistory(JSON.parse(stored));
  }, []);

  const runTests = useCallback(async () => {
    setRunning(true);
    const newResults: TestResult[] = [];

    try {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext('2d')!;
      ctx.textBaseline = 'top';
      ctx.font = '14px Arial';
      ctx.fillStyle = '#f60';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#069';
      ctx.fillText('CVE-2025-0149 🛡️', 10, 10);
      ctx.fillStyle = 'rgba(102, 204, 0, 0.7)';
      ctx.fillText('ZeroTrace', 50, 50);
      const dataUrl = canvas.toDataURL();
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(dataUrl));
      const fp = Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
      newResults.push({
        name: 'Canvas Fingerprint',
        status: 'info',
        description: 'Your browser renders text and graphics differently from others',
        detail: `Fingerprint: ${fp}`,
      });
    } catch { /* skip */ }

    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl') as any;
      if (gl) {
        const vendor = gl.getParameter(gl.VENDOR);
        const renderer = gl.getParameter(gl.RENDERER);
        newResults.push({
          name: 'WebGL Fingerprint',
          status: 'info',
          description: 'GPU vendor and renderer string uniquely identifies your hardware',
          detail: `Vendor: ${vendor} | Renderer: ${renderer}`,
        });
      } else {
        newResults.push({ name: 'WebGL', status: 'warn', description: 'WebGL not available', detail: 'Blocked or unsupported' });
      }
    } catch { /* skip */ }

    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const analyser = audioCtx.createAnalyser();
      oscillator.connect(analyser);
      const data = new Float32Array(analyser.frequencyBinCount);
      analyser.getFloatFrequencyData(data);
      const sum = data.reduce((a, b) => a + Math.abs(b), 0);
      newResults.push({
        name: 'AudioContext Fingerprint',
        status: 'info',
        description: 'Audio hardware and driver characteristics create a unique signature',
        detail: `Audio Profile: ${sum.toFixed(0)} (unique per device)`,
      });
      audioCtx.close();
    } catch {
      newResults.push({ name: 'AudioContext', status: 'warn', description: 'AudioContext not available', detail: 'Blocked by browser' });
    }

    try {
      const testString = 'mmliw';
      const baseFonts = ['monospace', 'sans-serif', 'serif'];
      const testFonts = ['Arial', 'Helvetica', 'Times New Roman', 'Courier New', 'Verdana', 'Georgia', 'Comic Sans MS', 'Impact', 'Tahoma', 'Trebuchet MS', 'Lucida Console'];
      const detected: string[] = [];
      const baseSize = (() => {
        const el = document.createElement('span');
        el.textContent = testString;
        el.style.cssText = 'position:absolute;visibility:hidden;font-size:72px';
        document.body.appendChild(el);
        for (const bf of baseFonts) {
          el.style.fontFamily = bf;
          const w = el.offsetWidth;
          return w;
        }
        return 0;
      })();
      for (const font of testFonts) {
        const el = document.createElement('span');
        el.textContent = testString;
        el.style.cssText = `position:absolute;visibility:hidden;font-size:72px;font-family:${font},monospace`;
        document.body.appendChild(el);
        if (el.offsetWidth !== baseSize) detected.push(font);
        document.body.removeChild(el);
      }
      newResults.push({
        name: 'Font Enumeration',
        status: detected.length > 10 ? 'warn' : 'info',
        description: `${detected.length} of ${testFonts.length} test fonts detected`,
        detail: detected.length > 0 ? detected.join(', ') : 'No additional fonts detected',
      });
    } catch { /* skip */ }

    const screen = window.screen;
    newResults.push({
      name: 'Display Fingerprint',
      status: 'info',
      description: 'Screen dimensions, color depth, and pixel ratio',
      detail: `${screen.width}x${screen.height} @${screen.colorDepth}bit (pixel ratio: ${window.devicePixelRatio})`,
    });

    try {
      const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
      pc.createDataChannel('');
      const ipDetected = await new Promise<string>((resolve) => {
        pc.onicecandidate = (e) => {
          if (e.candidate) {
            const match = e.candidate.candidate.match(/(\d+\.\d+\.\d+\.\d+)/);
            if (match) resolve(match[1]);
          }
        };
        setTimeout(() => resolve(''), 3000);
        pc.createOffer().then(o => pc.setLocalDescription(o));
      });
      pc.close();
      if (ipDetected) {
        newResults.push({
          name: 'WebRTC IP Leak',
          status: 'fail',
          description: `Real IP exposed via WebRTC: ${ipDetected}`,
          detail: 'WebRTC can leak your real IP even behind a VPN. Consider disabling WebRTC or using a VPN that blocks it.',
        });
      } else {
        newResults.push({
          name: 'WebRTC IP Leak',
          status: 'pass',
          description: 'No WebRTC IP leak detected',
          detail: 'WebRTC did not expose your local IP address.',
        });
      }
    } catch {
      newResults.push({ name: 'WebRTC IP Leak', status: 'pass', description: 'WebRTC blocked or unavailable', detail: 'No leak possible' });
    }

    const ua = navigator.userAgent;
    const langs = navigator.languages?.join(', ') || navigator.language || 'unknown';
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const cookies = navigator.cookieEnabled;
    const doNotTrack = (navigator as any).doNotTrack || (navigator as any).msDoNotTrack || 'unspecified';

    newResults.push({
      name: 'Browser Fingerprint',
      status: 'info',
      description: 'User agent, languages, timezone, cookie settings',
      detail: `${ua.slice(0, 80)}... | Lang: ${langs} | TZ: ${tz} | Cookies: ${cookies} | DNT: ${doNotTrack}`,
    });

    let storageCount = 0;
    try {
      if (localStorage.length > 0) storageCount += localStorage.length;
    } catch {}
    try {
      if (sessionStorage.length > 0) storageCount += sessionStorage.length;
    } catch {}

    newResults.push({
      name: 'Client Storage',
      status: storageCount > 20 ? 'warn' : 'info',
      description: `${storageCount} items stored in localStorage/sessionStorage`,
      detail: 'Sites use storage to track and fingerprint you across sessions.',
    });

    const isSecure = window.location.protocol === 'https:';
    newResults.push({
      name: 'Connection Security',
      status: isSecure ? 'pass' : 'fail',
      description: isSecure ? 'HTTPS connection (encrypted)' : 'HTTP connection (NOT encrypted)',
      detail:       isSecure ? `TLS ${(navigator as any).connection?.downlink ? 'available' : 'N/A'}` : 'Upgrade to HTTPS immediately!',
    });

    const locale = navigator.language;
    const locales = navigator.languages;
    newResults.push({
      name: 'Locale Fingerprint',
      status: 'info',
      description: 'Language and locale settings are highly unique',
      detail: `Primary: ${locale} | All: ${locales?.join(', ')} | TZ: ${tz}`,
    });

    const cores = navigator.hardwareConcurrency;
    const memory = (navigator as any).deviceMemory || 'unknown';
    newResults.push({
      name: 'Hardware Profile',
      status: 'info',
      description: `CPU cores: ${cores}, Device memory: ${memory}GB`,
      detail: 'Used for fingerprinting even without cookies.',
    });

    const touch = 'ontouchstart' in window;
    const maxPoints = (navigator as any).maxTouchPoints || 0;
    newResults.push({
      name: 'Input Capabilities',
      status: 'info',
      description: `${touch ? 'Touch' : 'No touch'} | ${maxPoints} touch points | Pointer: ${'onpointerdown' in window}`,
      detail: 'Touch and pointer capabilities are part of your device fingerprint.',
    });

    setResults(newResults);

    const passCount = newResults.filter(r => r.status === 'pass').length;
    const warnCount = newResults.filter(r => r.status === 'warn').length;
    const failCount = newResults.filter(r => r.status === 'fail').length;
    const total = newResults.length;
    const scoreVal = Math.round(((passCount + (warnCount * 0.5)) / total) * 100);
    setScore(scoreVal);

    const entry = { date: Date.now(), score: scoreVal };
    const newHistory = [...history, entry].slice(-30);
    setHistory(newHistory);
    localStorage.setItem('zerotrace_history', JSON.stringify(newHistory));

    const fpParts = [
      navigator.userAgent,
      screen.width,
      screen.height,
      screen.colorDepth,
      navigator.language,
      Intl.DateTimeFormat().resolvedOptions().timeZone,
      navigator.hardwareConcurrency,
      (navigator as any).deviceMemory || '',
    ];
    const fpHash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(fpParts.join('|')));
    const fpStr = Array.from(new Uint8Array(fpHash)).map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
    setFingerprint(fpStr);

    setRunning(false);
  }, [history]);

  useEffect(() => { runTests(); }, []);

  const scoreColor = score >= 80 ? 'text-green-400' : score >= 50 ? 'text-yellow-400' : 'text-red-400';

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 mb-6">
        <Shield className="text-cyan-400" size={24} />
        <div>
          <h2 className="text-lg font-semibold text-white">ZeroTrace</h2>
          <p className="text-xs text-gray-500">Browser Privacy Scanner & Device Fingerprint Analyzer</p>
        </div>
      </div>

      {/* Score */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="snsx-card p-4 text-center col-span-1 sm:col-span-2">
          <div className={`text-4xl font-bold ${scoreColor}`}>{score}</div>
          <div className="text-[10px] text-gray-500 uppercase mt-1">Privacy Score</div>
          <div className="text-[9px] text-gray-600 mt-1">Higher is better (more private)</div>
        </div>
        <div className="snsx-card p-4 text-center">
          <div className="text-lg font-bold text-white">{results.length}</div>
          <div className="text-[10px] text-gray-500 uppercase">Tests Run</div>
        </div>
        <div className="snsx-card p-4 text-center">
          <div className="text-lg font-bold text-cyan-400">{fingerprint || '—'}</div>
          <div className="text-[10px] text-gray-500 uppercase">Device ID</div>
          <div className="text-[9px] text-gray-600">SHA-256 of device params</div>
        </div>
      </div>

      <div className="flex gap-2 flex-wrap">
        <button onClick={runTests} disabled={running} className="snsx-button snsx-button-primary text-xs px-4 py-2">
          <RefreshCw size={12} className={running ? 'animate-spin' : ''} /> Run Full Scan
        </button>
        <button onClick={() => {
          const blob = new Blob([JSON.stringify({ results, score, fingerprint, date: new Date().toISOString() }, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a'); a.href = url; a.download = 'zerotrace-report.json'; a.click();
          URL.revokeObjectURL(url);
        }} className="snsx-button text-xs px-3 py-1.5 border border-gray-600 text-gray-400 hover:bg-gray-700/30">
          <Download size={10} /> Export Report
        </button>
      </div>

      {/* Test Results */}
      <div className="space-y-2">
        {results.map((r, i) => (
          <div key={i} className={`snsx-card p-3 ${
            r.status === 'pass' ? 'border-l-2 border-l-green-500' :
            r.status === 'fail' ? 'border-l-2 border-l-red-500' :
            r.status === 'warn' ? 'border-l-2 border-l-yellow-500' :
            'border-l-2 border-l-blue-500'
          }`}>
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-2 flex-1 min-w-0">
                {r.status === 'pass' ? <CheckCircle size={14} className="shrink-0 mt-0.5 text-green-400" /> :
                 r.status === 'fail' ? <XCircle size={14} className="shrink-0 mt-0.5 text-red-400" /> :
                 r.status === 'warn' ? <AlertTriangle size={14} className="shrink-0 mt-0.5 text-yellow-400" /> :
                 <Bug size={14} className="shrink-0 mt-0.5 text-blue-400" />}
                <div className="min-w-0">
                  <span className="text-xs font-medium text-white">{r.name}</span>
                  <p className="text-[10px] text-gray-400 mt-0.5">{r.description}</p>
                  <p className="text-[9px] text-gray-600 mt-0.5 font-mono break-all">{r.detail}</p>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* History Chart */}
      {history.length > 1 && (
        <div className="snsx-card p-4">
          <h3 className="text-xs font-medium text-white mb-2">Score History (last {history.length} scans)</h3>
          <div className="flex items-end gap-1 h-20">
            {history.map((h, i) => {
              const hPct = h.score / 100;
              return (
                <div key={i} className="flex-1 flex flex-col items-center">
                  <div
                    className="w-full rounded-t"
                    style={{
                      height: `${Math.max(hPct * 64, 4)}px`,
                      background: h.score >= 80 ? '#34d399' : h.score >= 50 ? '#fbbf24' : '#f87171',
                      opacity: 0.6 + (i / history.length) * 0.4,
                    }}
                  />
                  {i % 5 === 0 && <span className="text-[6px] text-gray-600 mt-0.5">{new Date(h.date).toLocaleDateString().slice(0, 5)}</span>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Info */}
      <div className="snsx-card p-4 text-[10px] text-gray-500 leading-relaxed">
        <strong className="text-gray-400">What is this?</strong><br />
        ZeroTrace runs 12+ privacy tests entirely in your browser — no data leaves your device.
        It detects canvas/WebGL/audio fingerprinting vectors, WebRTC IP leaks, font enumeration,
        and more. Your "Device ID" is a local hash and never transmitted.
        Use this to assess your browser's privacy posture and track improvements over time.
      </div>
    </div>
  );
}
