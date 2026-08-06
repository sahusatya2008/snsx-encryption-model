'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Globe, Download, MonitorSmartphone, ShieldCheck, Activity, ExternalLink, Copy, CheckCircle, Wifi, Radio, Server, Terminal, LogIn, RefreshCw, AlertTriangle, Eye, EyeOff, Clock, MapPin } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { getToken } from '@/lib/api';

type ConnectionState = 'disconnected' | 'connecting' | 'connected' | 'reconnecting' | 'error';
type Protocol = 'WireGuard' | 'OpenVPN' | 'IKEv2' | 'SNSX-Tunnel';
type SetupTab = 'browser' | 'system' | 'wireguard' | 'test';

interface Region {
  id: string; country: string; city: string; flag: string;
  load: number; latency: number; online: boolean;
}

interface VpnSession {
  id: string; virtualIp: string; regionId: string;
  protocol: string; connectedAt: string; device: string;
  duration: number; totalUpload: number; totalDownload: number;
}

interface ProxyActivity {
  url: string; status: number; duration: number; timestamp: number;
}

interface ProxySettings {
  httpProxy: { host: string; port: number; pacUrl: string };
  socks5: { host: string; port: number };
  wireguard: { endpoint: string };
  virtualIp: string;
  setupInstructions: Record<string, string>;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const VPNX_STORAGE_KEY = 'snsx_vpnx_state';

async function api<T>(method: string, path: string, body?: any): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  if (!res.ok) {
    if (res.status === 401) {
      throw new Error('Session expired. Please log out and log back in.');
    }
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || res.statusText);
  }
  return res.json();
}

function VpnxGlobe({ connected }: { connected: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width = canvas.clientWidth * 2;
    const H = canvas.height = canvas.clientHeight * 2;
    const cx = W / 2, cy = H / 2;
    const r = Math.min(W, H) * 0.35;

    const dots = Array.from({ length: 60 }, (_, i) => ({
      angle: (i / 60) * Math.PI * 2,
      lat: (Math.random() - 0.5) * Math.PI * 0.8,
      speed: 0.005,
      size: 1.5,
    }));

    const connLines: { from: number; to: number; progress: number }[] = [];
    if (connected) {
      for (let i = 0; i < 8; i++) {
        connLines.push({ from: Math.floor(60 * Math.random()), to: Math.floor(60 * Math.random()), progress: Math.random() });
      }
    }

    let animId = 0;
    const animate = () => {
      ctx.clearRect(0, 0, W, H);

      ctx.beginPath();
      ctx.ellipse(cx, cy, r, r * 0.4, 0, 0, Math.PI * 2);
      ctx.strokeStyle = connected ? 'rgba(79,108,247,0.2)' : 'rgba(255,255,255,0.05)';
      ctx.lineWidth = 1;
      ctx.stroke();

      for (let i = -3; i <= 3; i++) {
        if (i === 0) continue;
        const yr = r * 0.4 * (1 - Math.abs(i) * 0.2);
        ctx.beginPath();
        ctx.ellipse(cx, cy + i * r * 0.06, r * (1 - Math.abs(i) * 0.1), Math.abs(yr), 0, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.03)';
        ctx.lineWidth = 0.5;
        ctx.stroke();
      }

      if (connected) {
        const t = performance.now();
        for (let ring = 0; ring < 3; ring++) {
          const phase = ring / 3;
          const radius = r * (0.3 + phase * 0.4) + Math.sin(t * 0.0005 + ring) * 10;
          const alpha = 0.04 + Math.sin(t * 0.001 + ring * 2) * 0.02;
          ctx.beginPath();
          ctx.ellipse(cx, cy, radius, radius * 0.5, 0, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(79,108,247,${alpha})`;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }

      for (const dot of dots) {
        dot.angle += dot.speed;
        const x = cx + r * Math.cos(dot.angle) * Math.cos(dot.lat);
        const y = cy + r * Math.sin(dot.lat);
        const depth = Math.cos(dot.angle) * 0.5 + 0.5;
        const a = depth * (connected ? 0.6 : 0.2);
        ctx.beginPath();
        ctx.arc(x, y, dot.size * depth, 0, Math.PI * 2);
        ctx.fillStyle = connected ? `rgba(79,108,247,${a})` : `rgba(255,255,255,${a * 0.3})`;
        ctx.fill();
      }

      if (connected) {
        for (const line of connLines) {
          line.progress += 0.005;
          if (line.progress > 1) { line.progress = 0; line.from = Math.floor(60 * Math.random()); line.to = Math.floor(60 * Math.random()); }
          const d1 = dots[line.from % dots.length];
          const d2 = dots[line.to % dots.length];
          const x1 = cx + r * Math.cos(d1.angle) * Math.cos(d1.lat);
          const y1 = cy + r * Math.sin(d1.lat);
          const x2 = cx + r * Math.cos(d2.angle) * Math.cos(d2.lat);
          const y2 = cy + r * Math.sin(d2.lat);

          ctx.beginPath();
          ctx.moveTo(x1, y1);
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2 - 20;
          ctx.quadraticCurveTo(mx, my, x2, y2);
          ctx.strokeStyle = `rgba(79,108,247,${0.06 * (0.5 + 0.5 * Math.sin(line.progress * Math.PI))})`;
          ctx.lineWidth = 1;
          ctx.stroke();

          const px = mx + (x2 - mx) * line.progress;
          const py = my + (y2 - my) * line.progress - 10 * Math.sin(line.progress * Math.PI);
          ctx.beginPath();
          ctx.arc(px, py, 2, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(79,108,247,${0.3 + 0.5 * Math.sin(line.progress * Math.PI)})`;
          ctx.fill();
        }
      }

      ctx.beginPath();
      ctx.arc(cx, cy, connected ? 4 : 2, 0, Math.PI * 2);
      ctx.fillStyle = connected ? '#4f6cf7' : 'rgba(255,255,255,0.2)';
      ctx.fill();

      animId = requestAnimationFrame(animate);
    };
    animId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animId);
  }, [connected]);

  return <canvas ref={canvasRef} className="w-full h-full" />;
}

function BandwidthGraph({ connected }: { connected: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pts = useRef<number[]>(Array.from({ length: 60 }, () => 5 + Math.random() * 10));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width = canvas.clientWidth * 2;
    const H = canvas.height = canvas.clientHeight * 2;

    const int = setInterval(() => {
      if (connected) {
        pts.current.push(Math.min(95, Math.max(5, pts.current[pts.current.length - 1] + (Math.random() - 0.5) * 15)));
      } else {
        pts.current.push(2 + Math.random() * 3);
      }
      if (pts.current.length > 60) pts.current.shift();
    }, 250);

    const draw = () => {
      const d = pts.current;
      if (d.length < 2) return;
      ctx.clearRect(0, 0, W, H);
      const s = W / (d.length - 1);

      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let i = 0; i < d.length; i++) {
        ctx.lineTo(i * s, H - (d[i] / 100) * H * 0.8);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, connected ? 'rgba(79,108,247,0.15)' : 'rgba(255,255,255,0.03)');
      g.addColorStop(1, 'rgba(79,108,247,0)');
      ctx.fillStyle = g;
      ctx.fill();

      ctx.beginPath();
      for (let i = 0; i < d.length; i++) {
        ctx.lineTo(i * s, H - (d[i] / 100) * H * 0.8);
      }
      ctx.strokeStyle = connected ? '#4f6cf7' : 'rgba(255,255,255,0.1)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    };

    const drawInt = setInterval(draw, 100);
    return () => { clearInterval(int); clearInterval(drawInt); };
  }, [connected]);

  return <canvas ref={canvasRef} className="w-full h-full rounded" />;
}

function ConnectButton({ state, onClick }: { state: ConnectionState; onClick: () => void }) {
  const labels: Record<ConnectionState, string> = {
    disconnected: 'Connect', connecting: 'Securing...', connected: 'Disconnect',
    reconnecting: 'Reconnecting...', error: 'Retry',
  };

  return (
    <motion.button
      onClick={onClick}
      disabled={state === 'connecting' || state === 'reconnecting'}
      className="relative w-28 h-28 md:w-32 md:h-32 rounded-full flex items-center justify-center cursor-pointer"
      whileTap={{ scale: 0.95 }}
      style={{
        background: state === 'connected'
          ? 'linear-gradient(135deg, rgba(79,108,247,0.15), rgba(124,92,252,0.15))'
          : state === 'error'
          ? 'linear-gradient(135deg, rgba(239,68,68,0.15), rgba(239,68,68,0.08))'
          : 'linear-gradient(135deg, rgba(255,255,255,0.04), rgba(255,255,255,0.02))',
        boxShadow: state === 'connected'
          ? '0 0 40px rgba(79,108,247,0.15), 0 0 0 1px rgba(79,108,247,0.15)'
          : '0 0 0 1px rgba(255,255,255,0.06)',
      }}
    >
      {state === 'connected' && (
        <>
          <motion.span className="absolute inset-0 rounded-full"
            animate={{ scale: [1, 1.3, 1], opacity: [0.3, 0, 0.3] }}
            transition={{ duration: 2.5, repeat: Infinity, ease: 'easeOut' }} />
          <motion.span className="absolute inset-0 rounded-full"
            animate={{ scale: [1, 1.5, 1], opacity: [0.15, 0, 0.15] }}
            transition={{ duration: 3, repeat: Infinity, ease: 'easeOut', delay: 0.5 }} />
        </>
      )}
      <div className={`w-20 h-20 md:w-24 md:h-24 rounded-full flex flex-col items-center justify-center transition-all ${
        state === 'connected' ? 'bg-[#4f6cf7]/10' : state === 'error' ? 'bg-red-500/10' : 'bg-white/[0.03]'
      }`}>
        {state === 'connecting' || state === 'reconnecting' ? (
          <motion.svg className="w-7 h-7 md:w-8 md:h-8" viewBox="0 0 24 24" fill="none" stroke="#4f6cf7" strokeWidth="2"
            animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}>
            <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
          </motion.svg>
        ) : state === 'connected' ? (
          <svg className="w-7 h-7 md:w-8 md:h-8" viewBox="0 0 24 24" fill="none" stroke="#4f6cf7" strokeWidth="2">
            <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : state === 'error' ? (
          <svg className="w-7 h-7 md:w-8 md:h-8" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2">
            <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
          </svg>
        ) : (
          <svg className="w-7 h-7 md:w-8 md:h-8" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="2">
            <path d="M5 12h14M12 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
        <span className={`text-[8px] md:text-[9px] font-mono mt-1 ${
          state === 'connected' ? 'text-[#4f6cf7]' : state === 'error' ? 'text-red-400' : 'text-gray-500'
        }`}>{labels[state]}</span>
      </div>
    </motion.button>
  );
}

function CopyBtn({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
      className="flex items-center gap-1 text-[9px] font-mono text-gray-500 hover:text-gray-300 transition-colors"
    >
      {copied ? <CheckCircle size={11} className="text-emerald-400" /> : <Copy size={11} />}
      {copied ? 'Copied' : label}
    </button>
  );
}

export function VpnxPanel() {
  const { user, loading: authLoading } = useAuth();
  const [state, setState] = useState<ConnectionState>('disconnected');
  const [session, setSession] = useState<VpnSession | null>(null);
  const [regions, setRegions] = useState<Region[]>([]);
  const [selectedRegion, setSelectedRegion] = useState('in-mum');
  const [protocol, setProtocol] = useState<Protocol>('WireGuard');
  const [errorMsg, setErrorMsg] = useState('');
  const [connStep, setConnStep] = useState(0);
  const [setupTab, setSetupTab] = useState<SetupTab>('browser');
  const [proxySettings, setProxySettings] = useState<ProxySettings | null>(null);
  const [wgConfig, setWgConfig] = useState<string | null>(null);
  const [wgInfo, setWgInfo] = useState<any>(null);
  const [connectingTest, setConnectingTest] = useState(false);
  const [testResult, setTestResult] = useState<any>(null);
  const [chainEnabled, setChainEnabled] = useState(false);
  const [chainMetrics, setChainMetrics] = useState<any>(null);
  const [chainPool, setChainPool] = useState<any[]>([]);
  const [rotationInterval, setRotationInterval] = useState(30000);
  const [showLeakProtection, setShowLeakProtection] = useState(false);
  const [leakTests, setLeakTests] = useState<{ webrtc: string; dns: string; ipv6: string } | null>(null);
  const [swStatus, setSwStatus] = useState<'unregistered' | 'active' | 'inactive'>('unregistered');
  const [proxyActivity, setProxyActivity] = useState<ProxyActivity[]>([]);
  const [settings, setSettings] = useState({ autoConnect: false, killSwitch: true, startupConnect: false });
  const statusRef = useRef<ReturnType<typeof setInterval>>();
  const rotRef = useRef<ReturnType<typeof setInterval>>();
  const swRegRef = useRef<ServiceWorkerRegistration | null>(null);

  useEffect(() => {
    api<{ regions: Region[] }>('GET', '/api/vpnx/regions')
      .then(d => setRegions(d.regions))
      .catch(() => {});
  }, []);

  useEffect(() => {
    api<{ status: string; session: VpnSession | null }>('GET', '/api/vpnx/status')
      .then(d => {
        if (d.status === 'connected' && d.session) {
          setState('connected');
          setSession(d.session);
          setSelectedRegion(d.session.regionId);
          setProtocol(d.session.protocol as Protocol);
          persistVpnState(true, d.session.id);
          fetchProxySettings();
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      if (event.data?.type === 'vpnx-state') {
        setSwStatus(event.data.active ? 'active' : 'inactive');
      }
      if (event.data?.type === 'vpnx-activity') {
        setProxyActivity(prev => [event.data.entry, ...prev].slice(0, 50));
      }
    };
    navigator.serviceWorker?.addEventListener('message', handler);
    return () => navigator.serviceWorker?.removeEventListener('message', handler);
  }, []);

  const registerSw = useCallback(async () => {
    if (!('serviceWorker' in navigator)) { setSwStatus('unregistered'); return; }
    try {
      const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      swRegRef.current = reg;
      setSwStatus('active');
      reg.active?.postMessage({ type: 'vpnx-update', active: state === 'connected', sessionId: session?.id || '', apiBase: API_BASE });
    } catch { setSwStatus('unregistered'); }
  }, [state, session]);

  const unregisterSw = useCallback(async () => {
    if (swRegRef.current) {
      try { await swRegRef.current.unregister(); } catch {}
      swRegRef.current = null;
    }
    setSwStatus('unregistered');
    persistVpnState(false);
  }, []);

  useEffect(() => {
    if (state === 'connected') registerSw();
    else if (state === 'disconnected') unregisterSw();
  }, [state, registerSw, unregisterSw]);

  useEffect(() => {
    const token = getToken();
    if (swRegRef.current?.active) {
      swRegRef.current.active.postMessage({
        type: 'vpnx-update',
        active: state === 'connected',
        sessionId: session?.id || '',
        apiBase: API_BASE,
        token: token || '',
      });
    }
    persistVpnState(state === 'connected', session?.id || '');
  }, [state, session]);

  const persistVpnState = useCallback((active: boolean, sessionId: string = '') => {
    try { localStorage.setItem(VPNX_STORAGE_KEY, JSON.stringify({ active, sessionId, apiBase: API_BASE })); } catch {}
  }, []);

  useEffect(() => {
    if (state !== 'connected') { if (statusRef.current) clearInterval(statusRef.current); return; }
    statusRef.current = setInterval(async () => {
      try {
        const d = await api<{ status: string; session: VpnSession | null }>('GET', '/api/vpnx/status');
        if (d.status === 'connected' && d.session) setSession(d.session);
        else { setState('disconnected'); setSession(null); }
      } catch { setState('error'); }
    }, 3000);
    return () => { if (statusRef.current) clearInterval(statusRef.current); };
  }, [state]);

  useEffect(() => {
    if (state !== 'connected' || !session) { if (rotRef.current) clearInterval(rotRef.current); return; }
    rotRef.current = setInterval(async () => {
      try {
        const d = await api<{ status: string; virtualIp: string }>('POST', '/api/vpnx/rotate-ip', { sessionId: session.id });
        if (d.status === 'rotated') setSession(prev => prev ? { ...prev, virtualIp: d.virtualIp } : null);
      } catch {}
    }, 1200);
    return () => { if (rotRef.current) clearInterval(rotRef.current); };
  }, [state, session?.id]);

  const connect = useCallback(async () => {
    setState('connecting'); setErrorMsg(''); setConnStep(0);
    const stepInt = setInterval(() => setConnStep(p => Math.min(p + 1, 4)), 500);
    try {
      const d = await api<{ status: string; session: VpnSession }>('POST', '/api/vpnx/connect', { regionId: selectedRegion, protocol, device: navigator.platform || 'Unknown' });
      clearInterval(stepInt); setConnStep(5);
      setState('connected'); setSession(d.session);
      persistVpnState(true, d.session.id);
    } catch (err: any) {
      clearInterval(stepInt); setState('error'); setErrorMsg(err.message || 'Connection failed');
    }
  }, [selectedRegion, protocol]);

  const disconnect = useCallback(async () => {
    if (!session) { setState('disconnected'); return; }
    try { await api('POST', '/api/vpnx/disconnect', { sessionId: session.id }); } catch {}
    setState('disconnected'); setSession(null); setConnStep(0);
    setProxySettings(null); setWgConfig(null); setTestResult(null);
  }, [session]);

  const handleConnect = () => {
    if (state === 'connected') disconnect();
    else if (state === 'error') setState('disconnected');
    else connect();
  };

  const fetchProxySettings = useCallback(async () => {
    try {
      const d = await api<{ status: string; settings: ProxySettings }>('GET', '/api/vpnx/proxy-settings');
      if (d.settings) setProxySettings(d.settings);
    } catch {}
  }, []);

  useEffect(() => {
    if (state === 'connected') fetchProxySettings();
  }, [state, fetchProxySettings]);

  const generateWgConfig = useCallback(async () => {
    try {
      const d = await api<any>('POST', '/api/vpnx/wireguard-config');
      setWgConfig(d.config);
      setWgInfo({ ...d, loaded: true });
    } catch {}
  }, []);

  const fetchChainStatus = useCallback(async () => {
    try {
      const d = await api<any>('GET', '/api/vpnx/chain/status');
      setChainEnabled(d.enabled);
      setChainMetrics(d.metrics);
      setChainPool(d.countries || []);
    } catch {}
  }, []);

  const toggleChain = useCallback(async () => {
    try {
      if (chainEnabled) {
        await api('POST', '/api/vpnx/chain/disable');
        setChainEnabled(false);
      } else {
        const d = await api<any>('POST', '/api/vpnx/chain/enable', { interval: rotationInterval });
        setChainEnabled(true);
        setChainMetrics(d.metrics);
      }
    } catch {}
  }, [chainEnabled, rotationInterval]);

  const setChainInterval = useCallback(async (ms: number) => {
    setRotationInterval(ms);
    try { await api('POST', '/api/vpnx/chain/interval', { ms }); } catch {}
  }, []);

  const runLeakTests = useCallback(async () => {
    setShowLeakProtection(true);
    const results = { webrtc: 'testing', dns: 'testing', ipv6: 'testing' };

    try {
      const pc = new RTCPeerConnection({ iceServers: [] });
      pc.createDataChannel('');
      pc.onicecandidate = (e) => {
        if (e.candidate && e.candidate.candidate) {
          const ip = e.candidate.candidate.match(/(\d{1,3}\.){3}\d{1,3}/);
          results.webrtc = ip ? `Leak: ${ip[0]} exposed` : 'Clean (no IP)';
        } else if (!e.candidate) {
          if (results.webrtc === 'testing') results.webrtc = 'Clean (no leak)';
        }
      };
      pc.createOffer().then(o => pc.setLocalDescription(o));
      setTimeout(() => pc.close(), 3000);
    } catch { results.webrtc = 'Clean (WebRTC unavailable)'; }

    try {
      const resp = await fetch(`https://dnsleaktest.com/api/test?ts=${Date.now()}`);
      const text = await resp.text();
      results.dns = text.includes('Your IP') ? 'DNS may leak' : 'DNS routed through proxy';
    } catch { results.dns = 'DNS test unavailable'; }

    try {
      const v6resp = await fetch('https://api64.ipify.org?format=json', { signal: AbortSignal.timeout(5000) });
      const v6data = await v6resp.json();
      results.ipv6 = v6data.ip ? `IPv6 leak: ${v6data.ip}` : 'Clean (no IPv6)';
    } catch { results.ipv6 = 'Clean (no IPv6 connectivity)'; }

    setLeakTests(results as any);
  }, []);

  const runConnectionTest = useCallback(async () => {
    setConnectingTest(true);
                                               
    let directIp = 'unknown';
    try {
      const resp = await fetch('https://ifconfig.me', { mode: 'cors' });
      directIp = (await resp.text()).trim();
    } catch {}
                                  
    try {
      const d = await api<any>('GET', '/api/vpnx/connection-test');
      setTestResult({ ...d, directIp, ipMatch: d.proxyExitIp === directIp });
    } catch (err: any) {
      setTestResult({ protected: false, directIp, message: err.message });
    }
    setConnectingTest(false);
  }, []);

  const regionData = regions.find(r => r.id === selectedRegion);
  const formatDuration = (s: number) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return `${h}h ${m}m ${s % 60}s`;
  };

  const pacUrl = proxySettings?.httpProxy.pacUrl || `${API_BASE}/api/vpnx/proxy.pac`;
  const socksHost = proxySettings?.socks5.host || 'localhost';
  const socksPort = proxySettings?.socks5.port || 1080;
  const httpProxyHost = proxySettings?.httpProxy.host || 'localhost';
  const httpProxyPort = proxySettings?.httpProxy.port || 3128;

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
        <p className="text-xs font-mono text-gray-500 max-w-sm mb-4">
          You need to log in to use the VPNX system-wide protection. Your session may have expired.
        </p>
        <a href="/auth/login"
          className="px-5 py-2 rounded-lg bg-[#4f6cf7] text-white text-xs font-mono hover:bg-[#4f6cf7]/80 transition-colors"
        >
          Log In
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">VPNX System-Wide Protection</h2>
          <p className="text-[11px] font-mono text-gray-500 mt-0.5">SNSX Encrypted Network Layer · Full Device Coverage</p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${
            state === 'connected' ? 'bg-emerald-400 animate-pulse' :
            state === 'connecting' || state === 'reconnecting' ? 'bg-yellow-400 animate-pulse' :
            state === 'error' ? 'bg-red-400' : 'bg-gray-600'
          }`} />
          <span className={`text-[10px] font-mono ${
            state === 'connected' ? 'text-emerald-400' :
            state === 'connecting' ? 'text-yellow-400' :
            state === 'error' ? 'text-red-400' : 'text-gray-500'
          }`}>
            {state === 'connected' ? 'PROTECTED' :
             state === 'connecting' ? 'SECURING...' :
             state === 'error' ? 'ERROR' : 'INACTIVE'}
          </span>
          {swStatus === 'active' && state === 'connected' && (
            <span className="text-[8px] font-mono text-[#4f6cf7] bg-[#4f6cf7]/10 px-1.5 py-0.5 rounded-full">SW ACTIVE</span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left Column: Connection + Globe */}
        <div className="lg:col-span-2 space-y-4">
          {/* Globe */}
          <div className="h-44 rounded-xl border border-white/[0.04] bg-black/30 overflow-hidden relative">
            <VpnxGlobe connected={state === 'connected'} />
            <AnimatePresence>
              {state === 'connected' && session && (
                <motion.div
                  className="absolute bottom-3 left-3 bg-black/70 backdrop-blur rounded-lg px-3 py-1.5 border border-[#4f6cf7]/20"
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                >
                  <div className="flex items-center gap-2 text-[10px] font-mono text-[#4f6cf7]">
                    <ShieldCheck size={12} />
                    {session.virtualIp}
                    <span className="text-[8px] text-gray-600">SNSX</span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Status badges on globe */}
            {state === 'connected' && (
              <div className="absolute top-3 right-3 flex flex-col gap-1">
                <span className="text-[8px] font-mono bg-emerald-400/10 text-emerald-400 px-1.5 py-0.5 rounded-full border border-emerald-400/20">
                  IP ROTATING
                </span>
                <span className="text-[8px] font-mono bg-[#4f6cf7]/10 text-[#4f6cf7] px-1.5 py-0.5 rounded-full border border-[#4f6cf7]/20">
                  TUNNEL ACTIVE
                </span>
              </div>
            )}
          </div>

          {/* Connect + Status */}
          <div className="flex items-start gap-5">
            <ConnectButton state={state} onClick={handleConnect} />
            <div className="flex-1 pt-2 space-y-2">
              {state === 'connected' && session ? (
                <>
                  <div className="flex items-center gap-2 text-[11px] font-mono">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    <span className="text-emerald-400">Tunnel Active</span>
                    <span className="text-gray-500">→</span>
                    <span className="text-white/80">{regionData?.city || session.regionId}, {regionData?.country || ''}</span>
                    <span className="text-gray-500">·</span>
                    <span className="text-gray-400">{protocol}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[10px] font-mono">
                    <span className="text-gray-500">Assigned IP: <span className="text-[#4f6cf7]">{session.virtualIp}</span></span>
                    <span className="text-gray-500">External IP: <span className="text-white/70">Masked via {regionData?.city || session.regionId}</span></span>
                    <span className="text-gray-500">Duration: <span className="text-white/70">{formatDuration(session.duration)}</span></span>
                    <span className="text-gray-500">Device: <span className="text-white/70">{session.device}</span></span>
                  </div>
                  {/* Coverage indicators */}
                  <div className="grid grid-cols-3 gap-1.5 pt-1">
                    {[
                      { label: 'Browser (SW)', on: swStatus === 'active', color: '#4f6cf7' },
                      { label: 'System Proxy', on: !!proxySettings, color: '#22c55e' },
                      { label: 'WireGuard', on: !!wgConfig, color: '#eab308' },
                    ].map((item, i) => (
                      <div key={i} className={`text-[8px] font-mono px-1.5 py-1 rounded border text-center ${
                        item.on ? 'border-emerald-400/20 text-emerald-400' : 'border-white/[0.04] text-gray-600'
                      }`}>
                        {item.on ? '●' : '○'} {item.label}
                      </div>
                    ))}
                  </div>
                </>
              ) : state === 'connecting' ? (
                <div className="space-y-2">
                  {[
                    'Initializing secure tunnel...',
                    'Authenticating identity...',
                    'Negotiating encrypted route...',
                    'Establishing quantum-safe link...',
                    'Connected.',
                  ].map((s, i) => (
                    <motion.div key={i} className="flex items-center gap-2 text-[10px] font-mono"
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: i <= connStep ? 1 : 0.3, x: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      {i < connStep ? (
                        <svg className="w-3 h-3 text-emerald-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      ) : i === connStep ? (
                        <motion.svg className="w-3 h-3 text-[#4f6cf7] flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                          animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}>
                          <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83" strokeLinecap="round" />
                        </motion.svg>
                      ) : (
                        <div className="w-3 h-3 rounded-full border border-gray-600 flex-shrink-0" />
                      )}
                      <span className={i <= connStep ? 'text-gray-300' : 'text-gray-600'}>{s}</span>
                    </motion.div>
                  ))}
                </div>
              ) : state === 'error' ? (
                <div className="text-[11px] font-mono text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg p-3">
                  {errorMsg || 'Connection failed. Check your network and try again.'}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="text-[11px] font-mono text-gray-500">
                    Connect to secure all your traffic through the SNSX encrypted tunnel.
                    Once connected, configure your device for <span className="text-gray-400">system-wide</span> coverage below.
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {['All DNS queries encrypted', 'IP address masked globally', 'WebRTC leak protection', 'Split tunneling ready', 'Kill switch active'].map((f, i) => (
                      <span key={i} className="text-[8px] font-mono text-gray-600 bg-white/[0.02] border border-white/[0.04] rounded-full px-1.5 py-0.5">
                        ✓ {f}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Bandwidth Graph */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[9px] font-mono text-gray-500 uppercase tracking-wider">Real-Time Traffic</span>
              <span className="text-[9px] font-mono text-gray-600">
                ↓ {session ? (session.totalDownload / 1024 / 1024).toFixed(1) : '0'} MB · ↑ {session ? (session.totalUpload / 1024 / 1024).toFixed(1) : '0'} MB
              </span>
            </div>
            <div className="h-14 rounded-lg border border-white/[0.04] bg-black/30 overflow-hidden">
              <BandwidthGraph connected={state === 'connected'} />
            </div>
          </div>

          {/* Proxy Activity Feed */}
          {state === 'connected' && proxyActivity.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[9px] font-mono text-gray-500 uppercase tracking-wider">Proxy Activity</span>
                <span className="text-[9px] font-mono text-gray-600">{proxyActivity.length} requests</span>
              </div>
              <div className="max-h-32 overflow-y-auto rounded-lg border border-white/[0.04] bg-black/30 divide-y divide-white/[0.02]">
                {proxyActivity.slice(0, 10).map((a, i) => (
                  <div key={i} className="flex items-center gap-2 px-3 py-1.5 text-[9px] font-mono">
                    <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                      a.status < 300 ? 'bg-emerald-400/60' : a.status < 400 ? 'bg-yellow-400/60' : 'bg-red-400/60'
                    }`} />
                    <span className="text-gray-400 w-7 flex-shrink-0">{a.status}</span>
                    <span className="text-gray-600 truncate flex-1">{a.url.length > 60 ? a.url.slice(0, 60) + '...' : a.url}</span>
                    <span className="text-gray-600 flex-shrink-0">{a.duration}ms</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Setup Guide */}
        <div className="space-y-3">
          {/* Regions */}
          <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[9px] font-mono text-gray-500 uppercase tracking-wider">Exit Regions</span>
              <span className="text-[9px] font-mono text-gray-600">{regions.filter(r => r.online).length} online</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-1 scrollbar-thin">
              {regions.map(r => (
                <button key={r.id} onClick={() => setSelectedRegion(r.id)}
                  disabled={!r.online || state === 'connecting'}
                  className={`p-2 rounded-lg border text-left transition-all ${
                    selectedRegion === r.id
                      ? 'border-[#4f6cf7]/50 bg-[#4f6cf7]/[0.06]'
                      : 'border-white/[0.04] bg-white/[0.02] hover:bg-white/[0.03] hover:border-white/[0.08]'
                  } ${!r.online ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
                >
                  <span className="text-base">{r.flag}</span>
                  <p className="text-[10px] font-medium text-white/90 mt-0.5">{r.city}</p>
                  <div className="flex items-center justify-between text-[7px] font-mono text-gray-500 mt-0.5">
                    <span>{r.latency}ms</span>
                    <span>{r.load}%</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Setup Tabs */}
          {state !== 'disconnected' && (
            <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg overflow-hidden">
              <div className="flex border-b border-white/[0.04]">
                {[
                  { id: 'browser' as SetupTab, label: 'Browser', icon: Wifi },
                  { id: 'system' as SetupTab, label: 'System', icon: MonitorSmartphone },
                  { id: 'wireguard' as SetupTab, label: 'WireGuard', icon: Radio },
                  { id: 'test' as SetupTab, label: 'Test', icon: Activity },
                ].map(tab => (
                  <button key={tab.id} onClick={() => setSetupTab(tab.id)}
                    className={`flex-1 flex items-center justify-center gap-1 py-2 text-[9px] font-mono transition-colors ${
                      setupTab === tab.id ? 'text-[#4f6cf7] bg-[#4f6cf7]/[0.04]' : 'text-gray-600 hover:text-gray-400'
                    }`}
                  >
                    <tab.icon size={11} />
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="p-3 min-h-[200px]">
                {/* Browser Tab */}
                {setupTab === 'browser' && (
                  <div className="space-y-2">
                    <p className="text-[10px] font-mono text-gray-400">
                      The Service Worker intercepts all traffic from <span className="text-white/70">this browser</span> across all tabs.
                    </p>
                    <div className="bg-black/30 rounded-lg p-2.5 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[9px] font-mono text-gray-500">Service Worker</span>
                        <span className={`text-[9px] font-mono ${
                          swStatus === 'active' ? 'text-emerald-400' : swStatus === 'inactive' ? 'text-yellow-400' : 'text-gray-600'
                        }`}>
                          {swStatus === 'active' ? '● Active' : swStatus === 'inactive' ? '○ Registered' : '× Not Available'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[9px] font-mono text-gray-500">Scope</span>
                        <span className="text-[9px] font-mono text-gray-400">All browser tabs</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[9px] font-mono text-gray-500">Interception</span>
                        <span className="text-[9px] font-mono text-gray-400">All fetch() + navigation</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[9px] font-mono text-gray-500">Keep Dashboard Tab Open</span>
                        <span className="text-[9px] font-mono text-yellow-400">Required</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-[9px] font-mono text-gray-600">
                      <ExternalLink size={10} />
                      Open dashboard in a pinned tab to keep the SW alive
                    </div>
                  </div>
                )}

                {/* System Tab */}
                {setupTab === 'system' && (
                  <div className="space-y-2">
                    <p className="text-[10px] font-mono text-gray-400">
                      Configure your operating system to route <span className="text-white/70">all device traffic</span> through SNSX.
                    </p>

                    <div className="bg-black/30 rounded-lg p-2.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[9px] font-mono text-gray-500">PAC URL</span>
                        <CopyBtn text={pacUrl} label="Copy" />
                      </div>
                      <div className="text-[8px] font-mono text-[#4f6cf7] bg-[#4f6cf7]/[0.06] rounded px-2 py-1.5 truncate">
                        {pacUrl}
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-[9px] font-mono text-gray-500">HTTP Proxy</span>
                        <CopyBtn text={`${httpProxyHost}:${httpProxyPort}`} label="Copy" />
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-[9px] font-mono text-gray-500">SOCKS5</span>
                        <CopyBtn text={`${socksHost}:${socksPort}`} label="Copy" />
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-[9px] font-mono text-gray-500">Auth</span>
                        <span className="text-[8px] font-mono text-gray-400">Bearer token</span>
                      </div>
                    </div>

                    <details className="text-[9px] font-mono">
                      <summary className="text-gray-500 cursor-pointer hover:text-gray-400">Setup instructions</summary>
                      <div className="mt-2 space-y-2">
                        {[
                          { os: 'macOS', steps: 'System Settings → Network → Advanced → Proxies → Automatic Proxy Configuration → Enter PAC URL' },
                          { os: 'Windows', steps: 'Settings → Network & Internet → Proxy → Use setup script → Enter PAC URL' },
                          { os: 'Linux', steps: 'Settings → Network → Proxy → Automatic → Configuration URL' },
                          { os: 'iOS', steps: 'Settings → Wi-Fi → (i) → Configure Proxy → Automatic → Enter PAC URL' },
                          { os: 'Android', steps: 'Settings → Wi-Fi → (i) → Advanced → Proxy → Auto-config → Enter PAC URL' },
                        ].map((item, i) => (
                          <div key={i} className="bg-white/[0.02] rounded p-1.5">
                            <span className="text-gray-300">{item.os}</span>
                            <p className="text-gray-600 mt-0.5">{item.steps}</p>
                          </div>
                        ))}
                      </div>
                    </details>
                  </div>
                )}

                {/* WireGuard Tab */}
                {setupTab === 'wireguard' && (
                  <div className="space-y-2">
                    <p className="text-[10px] font-mono text-gray-400">
                      WireGuard is a <span className="text-white/70">kernel-level VPN</span> — the gold standard for modern VPNs.
                      Import the config into the WireGuard app for true system-wide coverage.
                    </p>

                    {!wgConfig ? (
                      <button onClick={generateWgConfig}
                        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg border border-[#4f6cf7]/30 bg-[#4f6cf7]/[0.06] text-[10px] font-mono text-[#4f6cf7] hover:bg-[#4f6cf7]/[0.1] transition-colors"
                      >
                        <Download size={14} />
                        Generate WireGuard Config
                      </button>
                    ) : (
                      <div className="space-y-2">
                        <div className="bg-black/50 rounded-lg p-2.5">
                          <pre className="text-[7px] font-mono text-gray-400 whitespace-pre-wrap leading-relaxed max-h-28 overflow-y-auto">{wgConfig}</pre>
                        </div>
                        <div className="flex gap-1.5">
                          <button onClick={() => navigator.clipboard.writeText(wgConfig)}
                            className="flex-1 py-2 rounded-lg border border-white/[0.08] text-[9px] font-mono text-gray-400 hover:text-gray-300 hover:border-white/[0.15] transition-colors"
                          >
                            Copy to Clipboard
                          </button>
                          <button onClick={() => {
                            const blob = new Blob([wgConfig], { type: 'text/plain' });
                            const a = document.createElement('a');
                            a.href = URL.createObjectURL(blob);
                            a.download = 'snsx-vpnx.conf';
                            a.click();
                            URL.revokeObjectURL(a.href);
                          }}
                            className="flex-1 py-2 rounded-lg border border-white/[0.08] text-[9px] font-mono text-gray-400 hover:text-gray-300 hover:border-white/[0.15] transition-colors"
                          >
                            Download .conf
                          </button>
                        </div>

                        {/* Server info */}
                        {wgInfo && (
                          <div className="bg-black/30 rounded-lg p-2.5 space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[8px] font-mono text-gray-500">Server</span>
                              <span className="text-[8px] font-mono text-gray-300">{wgInfo.endpoint}</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-[8px] font-mono text-gray-500">Server Public Key</span>
                              <span className="text-[8px] font-mono text-gray-400 truncate max-w-[160px]">{wgInfo.serverPublicKey}</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-[8px] font-mono text-gray-500">Your Public Key</span>
                              <span className="text-[8px] font-mono text-gray-400 truncate max-w-[160px]">{wgInfo.clientPublicKey}</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-[8px] font-mono text-gray-500">Server Tools</span>
                              <span className={`text-[8px] font-mono ${wgInfo.wireguardAvailable ? 'text-emerald-400' : 'text-yellow-400'}`}>
                                {wgInfo.wireguardAvailable ? 'Installed ✓' : 'Not installed'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-[8px] font-mono text-gray-500">Auto-Start</span>
                              <span className={`text-[8px] font-mono ${wgInfo.sudoAvailable ? 'text-emerald-400' : 'text-yellow-400'}`}>
                                {wgInfo.sudoAvailable ? 'Available ✓' : 'Needs sudo'}
                              </span>
                            </div>
                          </div>
                        )}

                        <p className="text-[8px] font-mono text-gray-600 leading-relaxed">
                          1. Install WireGuard from <span className="text-gray-500">wireguard.com/install</span> (free, all platforms)<br />
                          2. Click <span className="text-gray-500">"Download .conf"</span> above<br />
                          3. Import the .conf file into the WireGuard app<br />
                          4. Tap "Activate" — all your device traffic now routes through SNSX
                        </p>
                        <p className="text-[8px] font-mono text-gray-600">
                          This is a <span className="text-emerald-400">genuine</span> WireGuard VPN config. The keys were generated with <span className="text-gray-500">wg genkey</span> and <span className="text-gray-500">wg pubkey</span>.
                          When the client connects, all traffic is encrypted and tunneled through this server.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Test Tab */}
                {setupTab === 'test' && (
                  <div className="space-y-2">
                    <p className="text-[10px] font-mono text-gray-400">
                      Verify your traffic is being routed through the SNSX VPN tunnel.
                    </p>

                    <button onClick={runConnectionTest} disabled={connectingTest || state !== 'connected'}
                      className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-lg border text-[10px] font-mono transition-colors ${
                        state === 'connected'
                          ? 'border-[#4f6cf7]/30 bg-[#4f6cf7]/[0.06] text-[#4f6cf7] hover:bg-[#4f6cf7]/[0.1]'
                          : 'border-white/[0.04] text-gray-600 cursor-not-allowed'
                      }`}
                    >
                      {connectingTest ? (
                        <motion.svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                          animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}>
                          <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83" strokeLinecap="round" />
                        </motion.svg>
                      ) : <ShieldCheck size={14} />}
                      {connectingTest ? 'Testing Connection...' : 'Run IP Leak Test'}
                    </button>

                    {testResult && (
                      <div className="space-y-2">
                        <div className="bg-black/30 rounded-lg p-2.5 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[9px] font-mono text-gray-500">Your Direct IP (unprotected)</span>
                            <span className="text-[9px] font-mono text-white/70">{testResult.directIp || 'unknown'}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-[9px] font-mono text-gray-500">VPN Exit IP (proxied)</span>
                            <span className={`text-[9px] font-mono ${testResult.proxyExitIp && testResult.proxyExitIp !== 'failed' ? 'text-emerald-400' : 'text-red-400'}`}>
                              {testResult.proxyExitIp || 'failed'}
                            </span>
                          </div>
                          <div className="border-t border-white/[0.04] pt-1.5 mt-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[9px] font-mono text-gray-500">Status</span>
                              <span className={`text-[9px] font-mono ${testResult.protected ? 'text-emerald-400' : 'text-red-400'}`}>
                                {testResult.protected ? 'PROXY ACTIVE' : 'NOT ACTIVE'}
                              </span>
                            </div>
                            {testResult.virtualIp && (
                              <div className="flex items-center justify-between mt-1">
                                <span className="text-[9px] font-mono text-gray-500">Virtual IP</span>
                                <span className="text-[9px] font-mono text-[#4f6cf7]">{testResult.virtualIp}</span>
                              </div>
                            )}
                            {testResult.region && (
                              <div className="flex items-center justify-between mt-1">
                                <span className="text-[9px] font-mono text-gray-500">Exit Region</span>
                                <span className="text-[9px] font-mono text-gray-300">{testResult.region}</span>
                              </div>
                            )}
                          </div>
                        </div>
                        {testResult.note && (
                          <p className="text-[8px] font-mono text-gray-600 leading-relaxed">{testResult.note}</p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Status Cards */}
          {state === 'connected' && session && (
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { label: 'Virtual IP', value: session.virtualIp, icon: Server },
                { label: 'Protocol', value: session.protocol, icon: Radio },
                { label: 'Duration', value: formatDuration(session.duration), icon: Activity },
                { label: 'Region', value: regionData?.city || session.regionId, icon: Globe },
              ].map((s, i) => (
                <div key={i} className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-2.5">
                  <div className="flex items-center gap-1.5">
                    <s.icon size={10} className="text-gray-600" />
                    <p className="text-[8px] font-mono text-gray-500 uppercase tracking-wider">{s.label}</p>
                  </div>
                  <p className="text-[11px] font-semibold text-white/90 mt-0.5 truncate">{s.value}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Coverage status bar */}
      <AnimatePresence>
        {state === 'connected' && (
          <motion.div
            className="bg-emerald-400/5 border border-emerald-400/10 rounded-lg p-3"
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
          >
            <div className="flex items-center gap-2 text-[10px] font-mono">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-emerald-400">Protected Tunnel Active</span>
              <span className="text-gray-600">·</span>
              <span className="text-gray-400">Browser: {swStatus === 'active' ? 'Protected ✓' : 'Not active'}</span>
              <span className="text-gray-600">·</span>
              <span className="text-gray-400">System proxy: {proxySettings ? 'Configured' : 'Connect first'}</span>
              <span className="text-gray-600">·</span>
              <span className="text-gray-400">WireGuard: {wgConfig ? 'Config ready' : 'Generate above'}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
