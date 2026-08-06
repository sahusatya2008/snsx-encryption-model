'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { Lock, Unlock, Loader2, Key, Shield, AlertTriangle, CheckCircle, Copy, Cpu, Settings, Zap, Layers, RefreshCw } from 'lucide-react';
import { initializeEngine, encryptText, decryptText, isEngineInitialized, generateKey } from '@/lib/api';

interface EncryptionPanelProps {
  mode: 'encrypt' | 'decrypt';
}

interface EncConfig {
  layerCount: number;
  permutationRounds: number;
  entropyAmplification: number;
  fragmentSize: number;
}

const DEFAULT_CONFIG: EncConfig = {
  layerCount: 10,
  permutationRounds: 32,
  entropyAmplification: 12,
  fragmentSize: 4096,
};

export function EncryptionPanel({ mode }: EncryptionPanelProps) {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [key, setKey] = useState('');
  const [processing, setProcessing] = useState(false);
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [statusMsg, setStatusMsg] = useState('');
  const [engineMode, setEngineMode] = useState<string | null>(null);
  const [initError, setInitError] = useState<string | null>(null);
  const [showConfig, setShowConfig] = useState(false);
  const [config, setConfig] = useState<EncConfig>(DEFAULT_CONFIG);
  const [lastResult, setLastResult] = useState<any>(null);
  const initTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (initTimer.current) clearTimeout(initTimer.current);
    setInitError(null);
    if (!key || key.length < 8) return;
    initTimer.current = setTimeout(async () => {
      try {
        const result = await initializeEngine(key, {
          layerCount: config.layerCount,
          permutationRounds: config.permutationRounds,
          entropyAmplification: config.entropyAmplification,
          fragmentSize: config.fragmentSize,
        });
        setEngineMode(result.engineMode);
        setInitError(null);
      } catch (err: any) {
        setInitError(err.message);
        setEngineMode(null);
      }
    }, 500);
    return () => { if (initTimer.current) clearTimeout(initTimer.current); };
  }, [key, config]);

  const handleGenerateKey = useCallback(async () => {
    const hex = await generateKey(32);
    setKey(hex);
  }, []);

  const handleProcess = useCallback(async () => {
    if (!input || !key) {
      setStatus('error');
      setStatusMsg('Input data and key material required');
      return;
    }

    setProcessing(true);
    setStatus('idle');
    setOutput('');

    try {
      if (!isEngineInitialized()) {
        await initializeEngine(key, config);
      }

      let result: any;
      if (mode === 'encrypt') {
        result = await encryptText(input);
        setLastResult(result);
        const hex = result.encryptedPayload?.ciphertext || '';
        const engineTag = result.engineMode === 'rust-native' ? ' [Rust]' : ' [JS]';
        const displayed = hex.length > 512 ? hex.substring(0, 512) + `\n... [${hex.length / 2} bytes total]` : hex;
        setOutput(displayed);
        const layerInfo = `Layers: ${result.layers || config.layerCount}`;
        setStatusMsg(`Encrypted${engineTag} | ${result.originalSize}B → ${result.encryptedSize}B | ${layerInfo}`);
      } else {
        result = await decryptText(input);
        setLastResult(result);
        const raw = result.data;
        let decoded = raw;
        if (result.engineMode === 'rust-native') {
          const bytes = new Uint8Array(raw.match(/.{1,2}/g)?.map((b: string) => parseInt(b, 16)) || []);
          decoded = new TextDecoder().decode(bytes);
        }
        const engineTag = result.engineMode === 'rust-native' ? ' [Rust]' : ' [JS]';
        setOutput(decoded);
        setStatusMsg(`Decrypted${engineTag} | ${result.originalSize}B`);
      }
      setStatus('success');
    } catch (err: any) {
      setStatus('error');
      setStatusMsg(err.message || 'Processing failed');
      setLastResult(null);
    } finally {
      setProcessing(false);
    }
  }, [input, key, mode, config]);

  const copyOutput = () => {
    navigator.clipboard.writeText(output);
  };

  const keyStrength = (k: string): { label: string; color: string; score: number } => {
    if (!k || k.length < 8) return { label: 'Too Short', color: 'text-red-400', score: 0 };
    let score = 0;
    if (k.length >= 16) score += 30;
    else if (k.length >= 12) score += 20;
    else if (k.length >= 8) score += 10;
    if (/[a-z]/.test(k)) score += 15;
    if (/[A-Z]/.test(k)) score += 15;
    if (/[0-9]/.test(k)) score += 15;
    if (/[^a-zA-Z0-9]/.test(k)) score += 25;
    if (k.length >= 32) score += 20;
    const clamped = Math.min(100, score);
    if (clamped >= 80) return { label: 'Very Strong', color: 'text-emerald-400', score: clamped };
    if (clamped >= 60) return { label: 'Strong', color: 'text-cyan-400', score: clamped };
    if (clamped >= 40) return { label: 'Moderate', color: 'text-yellow-400', score: clamped };
    return { label: 'Weak', color: 'text-orange-400', score: clamped };
  };

  const ks = keyStrength(key);

  return (
    <div className="snsx-card p-6">
      <div className="flex items-center gap-3 mb-6">
        <div className={`p-2 rounded-lg ${mode === 'encrypt' ? 'bg-indigo-500/10' : 'bg-cyan-500/10'}`}>
          {mode === 'encrypt' ? <Lock size={20} className="text-indigo-400" /> : <Unlock size={20} className="text-cyan-400" />}
        </div>
        <div className="flex-1">
          <h2 className="text-lg font-bold font-mono text-white">
            {mode === 'encrypt' ? 'Encryption' : 'Decryption'} Engine
          </h2>
          <p className="text-xs font-mono text-gray-500 flex items-center gap-1">
            <Cpu size={10} />
            {engineMode ? `Engine: ${engineMode}` : 'Enter key to initialize'}
            {engineMode && <span className="text-gray-600"> &middot; {config.layerCount} Layers &middot; {config.permutationRounds} Rounds</span>}
          </p>
        </div>
        <button
          onClick={() => setShowConfig(!showConfig)}
          className={`p-2 rounded-lg transition-colors ${showConfig ? 'bg-indigo-500/20 text-indigo-400' : 'hover:bg-white/5 text-gray-500'}`}
          title="Encryption Settings"
        >
          <Settings size={16} />
        </button>
      </div>

      {showConfig && (
        <div className="mb-4 p-4 rounded-lg bg-white/[0.03] border border-[var(--snsx-border)] space-y-3">
          <h3 className="text-xs font-mono text-gray-400 flex items-center gap-1"><Zap size={12} /> Encryption Parameters</h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-mono text-gray-500">Layers: {config.layerCount}</label>
              <input type="range" min="1" max="10" value={config.layerCount}
                onChange={(e) => setConfig(c => ({ ...c, layerCount: parseInt(e.target.value) }))}
                className="w-full accent-indigo-500" />
            </div>
            <div>
              <label className="text-[10px] font-mono text-gray-500">Rounds: {config.permutationRounds}</label>
              <input type="range" min="4" max="64" value={config.permutationRounds}
                onChange={(e) => setConfig(c => ({ ...c, permutationRounds: parseInt(e.target.value) }))}
                className="w-full accent-cyan-500" />
            </div>
            <div>
              <label className="text-[10px] font-mono text-gray-500">Entropy Amp: {config.entropyAmplification}x</label>
              <input type="range" min="1" max="20" value={config.entropyAmplification}
                onChange={(e) => setConfig(c => ({ ...c, entropyAmplification: parseInt(e.target.value) }))}
                className="w-full accent-emerald-500" />
            </div>
            <div>
              <label className="text-[10px] font-mono text-gray-500">Fragment: {config.fragmentSize}B</label>
              <select value={config.fragmentSize}
                onChange={(e) => setConfig(c => ({ ...c, fragmentSize: parseInt(e.target.value) }))}
                className="snsx-input text-xs mt-1">
                <option value={1024}>1 KB</option>
                <option value={4096}>4 KB</option>
                <option value={16384}>16 KB</option>
                <option value={65536}>64 KB</option>
              </select>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-4">
        <div>
          <label className="flex items-center gap-2 text-xs font-mono text-gray-400 mb-2">
            <Key size={12} />
            Key Material
          </label>
          <div className="flex gap-2">
            <input
              type="password"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder="Enter SNSX encryption key (min 8 chars)..."
              className="snsx-input flex-1"
            />
            <button onClick={handleGenerateKey} className="snsx-button-ghost text-xs px-2" title="Generate random key">
              <RefreshCw size={14} />
            </button>
          </div>
          {initError && <p className="text-xs font-mono text-red-400 mt-1">{initError}</p>}
          {key.length >= 8 && (
            <div className="flex items-center gap-2 mt-1">
              <div className="flex-1 h-1 bg-white/10 rounded-full overflow-hidden">
                <div className={`h-full rounded-full transition-all duration-300 ${
                  ks.score >= 80 ? 'bg-emerald-400' : ks.score >= 60 ? 'bg-cyan-400' : ks.score >= 40 ? 'bg-yellow-400' : 'bg-orange-400'
                }`} style={{ width: `${ks.score}%` }} />
              </div>
              <span className={`text-[10px] font-mono ${ks.color}`}>{ks.label}</span>
            </div>
          )}
        </div>

        <div>
          <label className="flex items-center gap-2 text-xs font-mono text-gray-400 mb-2">
            <Shield size={12} />
            {mode === 'encrypt' ? 'Plaintext Data' : 'Ciphertext Data'}
          </label>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={mode === 'encrypt' ? 'Enter data to encrypt...' : 'Paste hex ciphertext to decrypt...'}
            rows={4}
            className="snsx-input w-full resize-none font-mono text-sm"
          />
        </div>

        <button
          onClick={handleProcess}
          disabled={processing || !input || !key || key.length < 8}
          className={`w-full snsx-button ${
            mode === 'encrypt' ? 'snsx-button-primary' : 'snsx-button-accent'
          }`}
        >
          {processing ? (
            <span className="flex items-center justify-center gap-2">
              <Loader2 size={16} className="animate-spin" />
              Processing {config.layerCount}-Layer SNSX...
            </span>
          ) : (
            <span className="flex items-center justify-center gap-2">
              {mode === 'encrypt' ? <Lock size={16} /> : <Unlock size={16} />}
              {mode === 'encrypt' ? 'Execute Encryption' : 'Execute Decryption'}
            </span>
          )}
        </button>

        {lastResult && mode === 'encrypt' && (
          <div className="p-2 rounded bg-white/[0.02] border border-[var(--snsx-border)]">
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10px] font-mono text-gray-500">
              <span>Engine: <span className="text-gray-300">{lastResult.engineMode}</span></span>
              <span>Layers: <span className="text-gray-300">{lastResult.layers}</span></span>
              <span>Fragments: <span className="text-gray-300">{lastResult.fragmentCount}</span></span>
              <span>Size: <span className="text-gray-300">{lastResult.originalSize}B → {lastResult.encryptedSize}B</span></span>
              <span>Op: <span className="text-gray-300">{lastResult.operationId?.slice(0, 8)}</span></span>
            </div>
          </div>
        )}

        {output && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-mono text-gray-400">
                {mode === 'encrypt' ? 'Ciphertext (hex)' : 'Decrypted Output'}
              </label>
              <button onClick={copyOutput} className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-300">
                <Copy size={12} /> Copy
              </button>
            </div>
            <div className="snsx-input w-full min-h-[60px] max-h-[200px] overflow-y-auto break-all font-mono text-xs text-gray-300 whitespace-pre-wrap">
              {output}
            </div>
          </div>
        )}

        {status !== 'idle' && (
          <div className={`flex items-center gap-2 p-3 rounded-lg text-sm font-mono ${
            status === 'success' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'
          }`}>
            {status === 'success' ? <CheckCircle size={16} /> : <AlertTriangle size={16} />}
            {statusMsg}
          </div>
        )}
      </div>
    </div>
  );
}
