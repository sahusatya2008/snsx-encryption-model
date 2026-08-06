'use client';

import { useState, useEffect } from 'react';
import { Hash, CheckCircle, AlertTriangle, Loader2, Copy, FileText } from 'lucide-react';
import { hashData, verifyHash, initializeEngine, isEngineInitialized } from '@/lib/api';

export function HashTool() {
  const [tab, setTab] = useState<'hash' | 'verify'>('hash');
  const [input, setInput] = useState('');
  const [hashOutput, setHashOutput] = useState('');
  const [verifyInput, setVerifyInput] = useState('');
  const [verifyHashInput, setVerifyHashInput] = useState('');
  const [verifyResult, setVerifyResult] = useState<boolean | null>(null);
  const [processing, setProcessing] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [localInit, setLocalInit] = useState(false);

  useEffect(() => {
    if (!isEngineInitialized()) {
      initializeEngine('SNSX_HASH_DEFAULT_KEY_2024', {
        layerCount: 10, fragmentSize: 4096, permutationRounds: 32, entropyAmplification: 12,
      }).then(() => setLocalInit(true)).catch(() => setLocalInit(true));
    } else {
      setLocalInit(true);
    }
  }, []);

  const handleHash = async () => {
    if (!input) return;
    setProcessing(true);
    setStatusMsg('');
    try {
      const result = await hashData(input);
      setHashOutput(result.hash || '');
      setStatusMsg(`Hashed | ${result.algorithm || 'SNSX-HASH'} | ${result.engineMode || ''} | ${result.length}-char digest`);
    } catch (err: any) {
      setStatusMsg(err.message);
    } finally {
      setProcessing(false);
    }
  };

  const handleVerify = async () => {
    if (!verifyInput || !verifyHashInput) return;
    setProcessing(true);
    setVerifyResult(null);
    setStatusMsg('');
    try {
      const result = await verifyHash(verifyInput, verifyHashInput);
      const valid = result.verified === true;
      setVerifyResult(valid);
      setStatusMsg(valid ? 'Hash verified successfully ✓' : 'Hash does not match ✗');
    } catch (err: any) {
      setStatusMsg(err.message);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="snsx-card p-6">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-2 rounded-lg bg-emerald-500/10">
          <Hash size={20} className="text-emerald-400" />
        </div>
        <div>
          <h2 className="text-lg font-bold font-mono text-white">Hash & Verify</h2>
          <p className="text-xs font-mono text-gray-500">SNSX cryptographic hashing engine</p>
        </div>
      </div>

      <div className="flex gap-1 mb-4 p-1 rounded-lg bg-white/[0.03] border border-[var(--snsx-border)]">
        <button
          onClick={() => setTab('hash')}
          className={`flex-1 px-3 py-1.5 rounded text-xs font-mono transition-colors ${tab === 'hash' ? 'bg-emerald-500/20 text-emerald-400' : 'text-gray-500 hover:text-gray-300'}`}
        >
          <span className="flex items-center justify-center gap-1"><FileText size={12} /> Hash</span>
        </button>
        <button
          onClick={() => setTab('verify')}
          className={`flex-1 px-3 py-1.5 rounded text-xs font-mono transition-colors ${tab === 'verify' ? 'bg-emerald-500/20 text-emerald-400' : 'text-gray-500 hover:text-gray-300'}`}
        >
          <span className="flex items-center justify-center gap-1"><CheckCircle size={12} /> Verify</span>
        </button>
      </div>

      {tab === 'hash' ? (
        <div className="space-y-4">
          <div>
            <label className="text-xs font-mono text-gray-400 mb-2 block">Input Data</label>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Enter data to hash..."
              rows={3}
              className="snsx-input w-full resize-none font-mono text-sm"
            />
          </div>
          <button
            onClick={handleHash}
            disabled={processing || !input}
            className="w-full snsx-button snsx-button-primary"
          >
            {processing ? (
              <span className="flex items-center justify-center gap-2"><Loader2 size={16} className="animate-spin" /> Hashing...</span>
            ) : (
              <span className="flex items-center justify-center gap-2"><Hash size={16} /> Generate Hash</span>
            )}
          </button>
          {hashOutput && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-mono text-gray-400">Hash Output</label>
                <button onClick={() => navigator.clipboard.writeText(hashOutput)} className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-300">
                  <Copy size={12} /> Copy
                </button>
              </div>
              <div className="snsx-input w-full min-h-[40px] break-all font-mono text-xs text-gray-300 p-3">
                {hashOutput}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div>
            <label className="text-xs font-mono text-gray-400 mb-2 block">Original Data</label>
            <textarea
              value={verifyInput}
              onChange={(e) => setVerifyInput(e.target.value)}
              placeholder="Enter original data..."
              rows={2}
              className="snsx-input w-full resize-none font-mono text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-mono text-gray-400 mb-2 block">Expected Hash</label>
            <input
              type="text"
              value={verifyHashInput}
              onChange={(e) => setVerifyHashInput(e.target.value)}
              placeholder="Paste hash to verify..."
              className="snsx-input w-full font-mono text-sm"
            />
          </div>
          <button
            onClick={handleVerify}
            disabled={processing || !verifyInput || !verifyHashInput}
            className="w-full snsx-button snsx-button-accent"
          >
            {processing ? (
              <span className="flex items-center justify-center gap-2"><Loader2 size={16} className="animate-spin" /> Verifying...</span>
            ) : (
              <span className="flex items-center justify-center gap-2"><CheckCircle size={16} /> Verify Hash</span>
            )}
          </button>
          {verifyResult !== null && (
            <div className={`flex items-center gap-2 p-3 rounded-lg text-sm font-mono ${
              verifyResult ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'
            }`}>
              {verifyResult ? <CheckCircle size={16} /> : <AlertTriangle size={16} />}
              {verifyResult ? 'Hash matches' : 'Hash does not match'}
            </div>
          )}
        </div>
      )}
      {statusMsg && tab === 'hash' && (
        <div className="mt-3 text-xs font-mono text-gray-500">{statusMsg}</div>
      )}
      {tab === 'verify' && statusMsg && !verifyResult && (
        <div className="mt-3 text-xs font-mono text-gray-500">{statusMsg}</div>
      )}
    </div>
  );
}
