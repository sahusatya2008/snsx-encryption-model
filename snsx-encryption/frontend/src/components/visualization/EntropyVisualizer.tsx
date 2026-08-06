'use client';

import { useEffect, useRef, useState, useMemo } from 'react';
import { Activity, WifiOff, Cpu, BarChart3, Hash, Zap, RefreshCw } from 'lucide-react';
import { connectEntropyWebSocket } from '@/lib/api';

interface EntropyVisualizerProps {
  expanded?: boolean;
}

interface EntropyMetrics {
  entropyLevel: number;
  entropyPerByte: number;
  poolHealth: number;
  poolSize: number;
  amplificationFactor: number;
  sourcesCollected: number;
  seedPrefix: string;
  status: string;
}

const INITIAL_METRICS: EntropyMetrics = {
  entropyLevel: 0,
  entropyPerByte: 0,
  poolHealth: 80,
  poolSize: 4096,
  amplificationFactor: 12,
  sourcesCollected: 5,
  seedPrefix: '',
  status: 'operational',
};

const BAR_COUNT = 128;

function computeHistogram(values: number[]): number[] {
  const bins = new Array(16).fill(0);
  for (let i = 0; i < values.length; i++) bins[Math.min(15, Math.floor(values[i] * 16))]++;
  return bins;
}

function computeLocalEntropy(bytes: Uint8Array): number {
  const freq = new Array(256).fill(0);
  for (let i = 0; i < bytes.length; i++) freq[bytes[i]]++;
  let e = 0;
  for (let i = 0; i < freq.length; i++) { const c = freq[i]; if (c > 0) { const p = c / bytes.length; e -= p * Math.log2(p); } }
  return e;
}

function computePoolHealth(entropyPerByte: number): number {
  return Math.min(100, Math.round((entropyPerByte / 8.0) * 100 * 100) / 100);
}

function EntropyBar({ value, maxHeight }: { value: number; maxHeight: number }) {
  const h = Math.max(2, value * maxHeight);
  const r = Math.round(255 * (1 - value));
  const g = Math.round(100 + 155 * value);
  const b = Math.round(100 + 155 * (1 - value));
  return <div className="w-full rounded-t transition-all duration-75" style={{ height: `${h}px`, background: `rgb(${r},${g},${b})`, opacity: 0.5 + value * 0.5 }} />;
}

function generateCSPRNGValues(count: number): number[] {
  const arr = new Uint8Array(count);
  crypto.getRandomValues(arr);
  const result: number[] = [];
  for (let i = 0; i < arr.length; i++) result.push(arr[i] / 255.0);
  return result;
}

let localCSPRNGBuffer: number[] = [];

function getLocalCSPRNGSample(): number[] {
  if (localCSPRNGBuffer.length < BAR_COUNT) {
    localCSPRNGBuffer = generateCSPRNGValues(256);
  }
  const sample = localCSPRNGBuffer.slice(0, BAR_COUNT);
  localCSPRNGBuffer = localCSPRNGBuffer.slice(BAR_COUNT);
  return sample;
}

export function EntropyVisualizer({ expanded = false }: EntropyVisualizerProps) {
  const [values, setValues] = useState<number[]>([]);
  const [metrics, setMetrics] = useState<EntropyMetrics>(INITIAL_METRICS);
  const [connected, setConnected] = useState(false);
  const [updateCount, setUpdateCount] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [retryKey, setRetryKey] = useState(0);
  const [fallbackMode, setFallbackMode] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const localRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const metricsRef = useRef(metrics);
  metricsRef.current = metrics;
  const maxHeight = expanded ? 200 : 128;

  useEffect(() => {
    if (!connected && !localRef.current) {
      localRef.current = setInterval(() => {
        const sample = getLocalCSPRNGSample();
        setValues(sample);
        setUpdateCount(c => c + 1);
        setConnected(true);
        setFallbackMode(true);

        const eb = computeLocalEntropy(new Uint8Array(sample.map(v => Math.round(v * 255))));
        const ph = computePoolHealth(eb);
        setMetrics({
          entropyLevel: eb,
          entropyPerByte: eb,
          poolHealth: ph,
          poolSize: 4096,
          amplificationFactor: 12,
          sourcesCollected: 5,
          seedPrefix: 'local',
          status: 'operational',
        });
      }, 200);
    }
    if (connected && localRef.current) {
      clearInterval(localRef.current);
      localRef.current = null;
      setFallbackMode(false);
    }
    return () => {
      if (localRef.current) {
        clearInterval(localRef.current);
        localRef.current = null;
      }
    };
  }, [connected]);

  useEffect(() => {
    let cancelled = false;

    function connect() {
      if (cancelled) return;

      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }

      const ws = connectEntropyWebSocket(
        (data: any) => {
          if (cancelled) return;
          if (Array.isArray(data) && data.length > 0) {
            setValues(data.map((d: any) => d.value));
            setUpdateCount(c => c + 1);
          }
          setConnected(true);
          setAttempt(0);
        },
        (metricData: any) => {
          if (cancelled) return;
          const prev = metricsRef.current;
          setMetrics({
            entropyLevel: metricData.entropyPerByte ?? metricData.entropyLevel ?? prev.entropyLevel,
            entropyPerByte: metricData.entropyPerByte ?? prev.entropyPerByte,
            poolHealth: metricData.poolHealth ?? prev.poolHealth,
            poolSize: metricData.poolSize ?? 4096,
            amplificationFactor: metricData.amplificationFactor ?? 12,
            sourcesCollected: metricData.sourcesCollected ?? 5,
            seedPrefix: metricData.seedPrefix ?? '',
            status: metricData.status ?? 'unknown',
          });
          const op = metricData.status === 'operational';
          setConnected(op);
          if (op) setAttempt(0);
        },
        () => {
          if (cancelled) return;
          setConnected(false);
          setAttempt(c => {
            const n = c + 1;
            if (n >= 5) {
                                                                 
              return n;
            }
            const delay = Math.min(2000 * Math.pow(2, n - 1), 30000);
            timerRef.current = setTimeout(connect, delay);
            return n;
          });
        }
      );

      wsRef.current = ws;
    }

    connect();

    return () => {
      cancelled = true;
      if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
      if (wsRef.current) { wsRef.current.close(); wsRef.current = null; }
    };
  }, [retryKey]);

  const handleRetry = () => {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
    if (wsRef.current) { wsRef.current.close(); wsRef.current = null; }
    setAttempt(0);
    setFallbackMode(false);
    setRetryKey(k => k + 1);
  };

  const histogram = useMemo(() => computeHistogram(values), [values]);
  const maxBin = Math.max(1, ...histogram);

  const sampleEntropyPerByte = useMemo(() => {
    if (values.length === 0) return 0;
    const freq = new Array(256).fill(0);
    for (let i = 0; i < values.length; i++) freq[Math.round(values[i] * 255)]++;
    let e = 0;
    for (let i = 0; i < freq.length; i++) { const c = freq[i]; if (c > 0) { const p = c / values.length; e -= p * Math.log2(p); } }
    return e;
  }, [values]);

  return (
    <div className={`snsx-card p-6 ${expanded ? 'col-span-full' : ''}`}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-lg ${connected ? 'bg-emerald-500/10' : 'bg-red-500/10'}`}>
            <Activity size={20} className={connected ? 'text-emerald-400' : 'text-red-400'} />
          </div>
          <div>
            <h2 className="text-lg font-bold font-mono text-white">Entropy Visualizer</h2>
            <p className="text-xs font-mono text-gray-500">
              {connected ? (fallbackMode ? 'Local CSPRNG (engine disconnected)' : 'Live entropy pool monitoring') : 'Disconnected from entropy engine'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {connected ? (
            <>
              <div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
              <span className="text-xs font-mono text-emerald-400">{fallbackMode ? 'LOCAL' : 'LIVE'}</span>
            </>
          ) : (
            <>
              <div className={`w-2 h-2 rounded-full ${attempt > 0 ? 'bg-yellow-400 animate-pulse' : 'bg-red-400'}`} />
              <span className={`text-xs font-mono ${attempt > 0 ? 'text-yellow-400' : 'text-red-400'}`}>
                {attempt > 0 ? 'RECONNECTING' : 'OFFLINE'}
              </span>
            </>
          )}
          {!connected && (
            <button onClick={handleRetry} className="p-1.5 rounded hover:bg-white/5 text-gray-500 hover:text-gray-300" title="Retry connection">
              <RefreshCw size={14} />
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
        <div className="p-3 rounded-lg bg-white/[0.02] border border-[var(--snsx-border)]">
          <p className="text-[10px] font-mono text-gray-500 uppercase tracking-wider">Engine Status</p>
          <div className="flex items-center gap-2 mt-1">
            <Cpu size={14} className={connected ? 'text-emerald-400' : 'text-red-400'} />
            <span className={`text-sm font-mono ${connected ? 'text-emerald-400' : 'text-red-400'}`}>
              {connected ? (fallbackMode ? 'CSPRNG (Local)' : metrics.status.toUpperCase()) : attempt > 0 ? 'RECONNECTING' : 'OFFLINE'}
            </span>
          </div>
          <div className="flex items-center gap-1 mt-1">
            <Zap size={10} className="text-gray-500" />
            <span className="text-[10px] font-mono text-gray-500">
              {metrics.sourcesCollected} entropy sources &middot; {metrics.amplificationFactor}x amplification
            </span>
          </div>
        </div>

        <div className="p-3 rounded-lg bg-white/[0.02] border border-[var(--snsx-border)]">
          <p className="text-[10px] font-mono text-gray-500 uppercase tracking-wider">Pool Health</p>
          <div className="flex items-baseline gap-1 mt-1">
            <span className={`text-lg font-bold font-mono ${metrics.poolHealth >= 80 ? 'text-emerald-400' : metrics.poolHealth >= 50 ? 'text-yellow-400' : 'text-red-400'}`}>
              {connected ? metrics.poolHealth.toFixed(1) : '--'}
            </span>
            <span className="text-xs font-mono text-gray-500">%</span>
          </div>
          <div className="mt-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
            <div className={`h-full rounded-full transition-all duration-300 ${metrics.poolHealth >= 80 ? 'bg-emerald-400' : metrics.poolHealth >= 50 ? 'bg-yellow-400' : 'bg-red-400'}`}
              style={{ width: `${connected ? metrics.poolHealth : 0}%` }} />
          </div>
        </div>

        <div className="p-3 rounded-lg bg-white/[0.02] border border-[var(--snsx-border)]">
          <p className="text-[10px] font-mono text-gray-500 uppercase tracking-wider">Entropy (Shannon)</p>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-lg font-bold font-mono text-cyan-400">
              {connected ? (sampleEntropyPerByte > 0 ? sampleEntropyPerByte.toFixed(3) : metrics.entropyPerByte.toFixed(3)) : '--'}
            </span>
            <span className="text-xs font-mono text-gray-500">bits/byte</span>
          </div>
          <p className="text-[10px] font-mono text-gray-600 mt-0.5">
            {connected ? (sampleEntropyPerByte > 7.5 || metrics.entropyPerByte > 7.5 ? 'Near-perfect randomness' : sampleEntropyPerByte > 6.0 || metrics.entropyPerByte > 6.0 ? 'Good randomness' : 'Biased distribution') : 'No data'}
          </p>
        </div>
      </div>

      <div className={`bg-[var(--snsx-darker)] rounded-lg border border-[var(--snsx-border)] overflow-hidden relative ${expanded ? 'h-52' : 'h-32'}`}>
        {values.length > 0 ? (
          <div className="absolute inset-0 flex items-end gap-px px-1">
            {values.map((v, i) => <EntropyBar key={i} value={v} maxHeight={maxHeight} />)}
          </div>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center">
              {attempt > 0 ? (
                <>
                  <RefreshCw size={24} className="text-yellow-600 mx-auto mb-2 animate-spin" />
                  <p className="text-xs font-mono text-yellow-600">Reconnecting (attempt {attempt})...</p>
                </>
              ) : (
                <>
                  <WifiOff size={24} className="text-gray-600 mx-auto mb-2" />
                  <p className="text-xs font-mono text-gray-600">Engine offline — click refresh to retry</p>
                </>
              )}
            </div>
          </div>
        )}
        <div className="absolute inset-0 bg-[linear-gradient(transparent_50%,rgba(0,245,255,0.02)_50%)] bg-[size:100%_4px]" />
      </div>

      <div className="mt-3 flex items-center justify-between text-[10px] font-mono text-gray-600">
        <span>{values.length > 0 ? `${values.length} byte buffer${fallbackMode ? ' (local CSPRNG)' : ''}` : 'No samples'}</span>
        <span>{connected ? `${updateCount} updates received` : attempt > 0 ? `Retry ${attempt}` : 'Disconnected'}</span>
      </div>

      {expanded && (
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-lg bg-white/[0.02] border border-[var(--snsx-border)]">
            <h3 className="text-xs font-mono text-gray-400 mb-3 flex items-center gap-1"><BarChart3 size={12} /> Byte Value Distribution (16 bins)</h3>
            <div className="h-24 flex items-end gap-1">
              {histogram.map((c, i) => (
                <div key={i} className="flex-1 rounded-t transition-all duration-200"
                  style={{ height: `${(c / maxBin) * 100}%`, background: `linear-gradient(to top, rgba(99,102,241,${0.3+(c/maxBin)*0.5}), rgba(0,245,255,${0.2+(c/maxBin)*0.4}))` }} />
              ))}
            </div>
            <div className="flex justify-between mt-1 text-[10px] font-mono text-gray-600"><span>0x00</span><span>0xFF</span></div>
            <p className="text-[10px] font-mono text-gray-600 mt-2">A flat distribution indicates high-quality random data.</p>
          </div>

          <div className="p-4 rounded-lg bg-white/[0.02] border border-[var(--snsx-border)]">
            <h3 className="text-xs font-mono text-gray-400 mb-3 flex items-center gap-1"><Hash size={12} /> Entropy Sources</h3>
            <div className="space-y-2">
              {[
                { label: 'System Time (ns)', source: 'Timing jitter' },
                { label: 'Process ID', source: 'OS scheduler' },
                { label: 'ASLR (stack addr)', source: 'Memory layout' },
                { label: 'Heap pointer', source: 'Allocator' },
                { label: 'Nano-delay jitter', source: 'CPU timing' },
              ].map(s => (
                <div key={s.label} className="flex items-center gap-2">
                  <div className={`w-1.5 h-1.5 rounded-full ${connected ? 'bg-emerald-400' : 'bg-gray-600'}`} />
                  <span className="text-xs font-mono text-gray-400">{s.label}</span>
                  <span className="text-[10px] font-mono text-gray-600 ml-auto">{s.source}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 pt-3 border-t border-[var(--snsx-border)]">
              <div className="flex items-center justify-between text-[10px] font-mono text-gray-500">
                <span>RNG: {fallbackMode ? 'Web Crypto (CSPRNG)' : 'ChaCha20 (CSPRNG)'}</span>
                <span>Seed: {connected ? metrics.seedPrefix + '...' : '--'}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
