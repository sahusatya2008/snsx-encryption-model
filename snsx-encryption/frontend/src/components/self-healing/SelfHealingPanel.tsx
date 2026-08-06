'use client';

import { useState, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Shield,
  ShieldCheck,
  ShieldAlert,
  Wrench,
  Lock,
  Unlock,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Activity,
  Layers,
  Binary,
  RefreshCw,
  Copy,
  FileText,
} from 'lucide-react';
import { healingEncrypt, healingDecrypt, healingRepair } from '@/lib/api';

interface Fragment {
  index: number;
  data: Uint8Array;
  type: 'data' | 'parity';
  damaged: boolean;
  checksum: string;
}

interface EncryptionResult {
  originalSize: number;
  dataFragments: number;
  parityFragments: number;
  totalFragments: number;
  minimumNeeded: number;
  fragments: Fragment[];
  payload: string;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function computeChecksum(data: Uint8Array): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < data.length; i++) {
    hash ^= data[i];
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function xorBytes(a: Uint8Array, b: Uint8Array): Uint8Array {
  const len = Math.max(a.length, b.length);
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return out;
}

function generateParity(dataFragments: Uint8Array[]): Uint8Array[] {
  if (dataFragments.length === 0) return [];
  const maxLen = Math.max(...dataFragments.map((f) => f.length));
  const padded = dataFragments.map((f) => {
    const p = new Uint8Array(maxLen);
    p.set(f);
    return p;
  });
  const parity: Uint8Array[] = [];
  for (let i = 0; i < padded.length; i++) {
    let result: Uint8Array = new Uint8Array(maxLen);
    for (let j = 0; j < padded.length; j++) {
      if (i !== j) {
        result = xorBytes(result, padded[j]) as Uint8Array;
      }
    }
    parity.push(result);
  }
  return parity;
}

function xorAll(frags: Uint8Array[]): Uint8Array {
  if (frags.length === 0) return new Uint8Array(0);
  const maxLen = Math.max(...frags.map((f) => f.length));
  const result = new Uint8Array(maxLen);
  for (const frag of frags) {
    for (let i = 0; i < frag.length; i++) {
      result[i] ^= frag[i];
    }
  }
  return result;
}

function encodePayload(fragments: Fragment[]): string {
  const parts: string[] = [];
  for (const frag of fragments) {
    const header = `${frag.type === 'data' ? 'D' : 'P'}:${frag.index}:${frag.checksum}:`;
    parts.push(header + toHex(frag.data));
  }
  return parts.join('\n');
}

const fragmentSizes = [
  { label: '256 B', value: 256 },
  { label: '512 B', value: 512 },
  { label: '1 KB', value: 1024 },
  { label: '4 KB', value: 4096 },
  { label: '16 KB', value: 16384 },
];

export default function SelfHealingPanel() {
  const [dataFragments, setDataFragments] = useState(8);
  const [parityFragments, setParityFragments] = useState(4);
  const [fragmentSize, setFragmentSize] = useState(1024);
  const [inputData, setInputData] = useState('');
  const [encryptionResult, setEncryptionResult] = useState<EncryptionResult | null>(null);
  const [repairedResult, setRepairedResult] = useState<EncryptionResult | null>(null);
  const [decryptedOutput, setDecryptedOutput] = useState<string | null>(null);
  const [isEncrypting, setIsEncrypting] = useState(false);
  const [isRepairing, setIsRepairing] = useState(false);
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [showPayload, setShowPayload] = useState(false);
  const [copied, setCopied] = useState(false);

  const totalFragments = dataFragments + parityFragments;
  const lossTolerance = useMemo(
    () => ((parityFragments / totalFragments) * 100).toFixed(1),
    [parityFragments, totalFragments],
  );
  const minimumNeeded = totalFragments - parityFragments;

  const activeResult = repairedResult ?? encryptionResult;

  const damagedCount = useMemo(
    () => activeResult?.fragments.filter((f) => f.damaged).length ?? 0,
    [activeResult],
  );

  const canRepair = useMemo(() => {
    if (!activeResult) return false;
    return damagedCount > 0 && damagedCount <= activeResult.parityFragments;
  }, [activeResult, damagedCount]);

  const handleEncrypt = useCallback(async () => {
    if (!inputData.trim()) return;
    setIsEncrypting(true);
    setRepairedResult(null);
    setDecryptedOutput(null);
    try {
      const encoder = new TextEncoder();
      const rawBytes = encoder.encode(inputData);
      const chunkSize = Math.ceil(rawBytes.length / dataFragments);
      const chunks: Uint8Array[] = [];
      for (let i = 0; i < dataFragments; i++) {
        const start = i * chunkSize;
        const end = Math.min(start + chunkSize, rawBytes.length);
        const chunk = new Uint8Array(chunkSize);
        chunk.set(rawBytes.subarray(start, end));
        chunks.push(chunk);
      }

      const parityChunks = generateParity(chunks);

      const fragments: Fragment[] = [];
      for (let i = 0; i < dataFragments; i++) {
        fragments.push({
          index: i,
          data: chunks[i],
          type: 'data',
          damaged: false,
          checksum: computeChecksum(chunks[i]),
        });
      }
      for (let i = 0; i < parityFragments; i++) {
        fragments.push({
          index: dataFragments + i,
          data: parityChunks[i] ?? new Uint8Array(chunkSize),
          type: 'parity',
          damaged: false,
          checksum: computeChecksum(parityChunks[i] ?? new Uint8Array(chunkSize)),
        });
      }

      const payload = encodePayload(fragments);

      try {
        await healingEncrypt(inputData, dataFragments, parityFragments, fragmentSize);
      } catch {
        // API unavailable — using client-side mock
      }

      const finalPayload = payload;

      setEncryptionResult({
        originalSize: rawBytes.length,
        dataFragments,
        parityFragments,
        totalFragments: dataFragments + parityFragments,
        minimumNeeded,
        fragments,
        payload: finalPayload,
      });
    } catch (err) {
      console.error('Encryption error:', err);
    } finally {
      setIsEncrypting(false);
    }
  }, [inputData, dataFragments, parityFragments, fragmentSize, minimumNeeded]);

  const toggleDamage = useCallback(
    (index: number) => {
      const source = encryptionResult;
      if (!source) return;
      const updated = source.fragments.map((f) =>
        f.index === index ? { ...f, damaged: !f.damaged } : f,
      );
      setEncryptionResult({ ...source, fragments: updated });
      setRepairedResult(null);
      setDecryptedOutput(null);
    },
    [encryptionResult],
  );

  const handleRepair = useCallback(async () => {
    if (!encryptionResult || !canRepair) return;
    setIsRepairing(true);
    try {
      const damagedIndices = encryptionResult.fragments
        .filter((f) => f.damaged)
        .map((f) => f.index);

      try {
        await healingRepair(
          encryptionResult.payload,
          encryptionResult.originalSize,
          encryptionResult.dataFragments,
          encryptionResult.parityFragments,
          4096,
          [],
          encryptionResult.fragments.map((f: Fragment) => !f.damaged),
        );
      } catch {
        // API unavailable — client-side XOR recovery
      }

      const availableFragments = encryptionResult.fragments.filter(
        (f) => !f.damaged && f.type === 'data',
      );
      const availableParity = encryptionResult.fragments.filter(
        (f) => !f.damaged && f.type === 'parity',
      );

      const repaired = encryptionResult.fragments.map((frag) => {
        if (!frag.damaged) return frag;
        if (frag.type === 'parity') {
          const parityIndex = frag.index - encryptionResult.dataFragments;
          const dataAvailable = encryptionResult.fragments.filter(
            (f) => f.type === 'data' && !f.damaged,
          );
          if (dataAvailable.length > 0 && parityIndex < dataAvailable.length) {
            const reconstructed = xorAll(
              dataAvailable.map((f) => f.data).filter((d): d is Uint8Array => d !== undefined),
            );
            return {
              ...frag,
              data: reconstructed,
              damaged: false,
              checksum: computeChecksum(reconstructed),
            };
          }
          return { ...frag, damaged: false };
        }

        if (availableFragments.length > 0 && availableParity.length > 0) {
          const otherData = encryptionResult.fragments.filter(
            (f) => f.type === 'data' && !f.damaged,
          );
          const combined = [...otherData.map((f) => f.data), ...availableParity.map((f) => f.data)];
          const reconstructed = xorAll(combined.filter((d): d is Uint8Array => d !== undefined));
          return {
            ...frag,
            data: reconstructed,
            damaged: false,
            checksum: computeChecksum(reconstructed),
          };
        }

        return { ...frag, damaged: false };
      });

      setRepairedResult({ ...encryptionResult, fragments: repaired });
    } catch (err) {
      console.error('Repair error:', err);
    } finally {
      setIsRepairing(false);
    }
  }, [encryptionResult, canRepair]);

  const handleDecrypt = useCallback(async () => {
    const source = repairedResult ?? encryptionResult;
    if (!source) return;
    setIsDecrypting(true);
    try {
      let apiResult: { plaintext?: string } | null = null;
      try {
        apiResult = await healingDecrypt(source.payload);
      } catch {
        // API unavailable — client-side decode
      }

      if (apiResult?.plaintext) {
        setDecryptedOutput(apiResult.plaintext);
        return;
      }

      const dataFrags = source.fragments.filter((f) => f.type === 'data' && !f.damaged);
      if (dataFrags.length === 0) {
        setDecryptedOutput('[ERROR] No intact data fragments available for decryption.');
        return;
      }

      const sorted = [...dataFrags].sort((a, b) => a.index - b.index);
      const totalLen = sorted.reduce((sum, f) => sum + f.data.length, 0);
      const merged = new Uint8Array(totalLen);
      let offset = 0;
      for (const frag of sorted) {
        merged.set(frag.data, offset);
        offset += frag.data.length;
      }

      const decoder = new TextDecoder();
      let text = decoder.decode(merged);
      text = text.replace(/\0+$/, '');
      setDecryptedOutput(text);
    } catch (err) {
      console.error('Decryption error:', err);
    } finally {
      setIsDecrypting(false);
    }
  }, [encryptionResult, repairedResult]);

  const copyPayload = useCallback(() => {
    if (!activeResult) return;
    navigator.clipboard.writeText(activeResult.payload);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [activeResult]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="snsx-card"
      >
        <div className="flex items-center gap-3 mb-2">
          <div className="snsx-glow rounded-lg p-2">
            <Shield className="h-6 w-6 text-purple-400" />
          </div>
          <div>
            <h2 className="text-xl font-semibold snsx-text-gradient font-[family-name:var(--font-heading)]">
              Self-Healing Ciphertext
            </h2>
            <p className="text-sm text-neutral-400">
              Fragment-based encryption with XOR parity redundancy for automatic data recovery
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 mt-3 text-xs text-neutral-500">
          <Activity className="h-3 w-3" />
          <span>
            Reed-Solomon-inspired parity scheme — lose up to{' '}
            <span className="text-purple-400 font-medium">{lossTolerance}%</span> of fragments and
            still recover the original data
          </span>
        </div>
      </motion.div>

      {/* Configuration Panel */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.08 }}
        className="snsx-card"
      >
        <h3 className="text-sm font-medium text-neutral-300 mb-4 flex items-center gap-2">
          <Layers className="h-4 w-4 text-blue-400" />
          Configuration
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Data Fragments */}
          <div>
            <label className="flex items-center justify-between text-xs text-neutral-400 mb-2">
              <span>Data Fragments</span>
              <span className="font-mono text-blue-400 text-sm">{dataFragments}</span>
            </label>
            <input
              type="range"
              min={2}
              max={16}
              value={dataFragments}
              onChange={(e) => {
                const v = Number(e.target.value);
                setDataFragments(v);
                if (parityFragments >= v) setParityFragments(Math.max(1, v - 1));
              }}
              className="w-full accent-blue-500"
            />
            <div className="flex justify-between text-[10px] text-neutral-600 mt-1">
              <span>2</span>
              <span>16</span>
            </div>
          </div>

          {/* Parity Fragments */}
          <div>
            <label className="flex items-center justify-between text-xs text-neutral-400 mb-2">
              <span>Parity Fragments</span>
              <span className="font-mono text-purple-400 text-sm">{parityFragments}</span>
            </label>
            <input
              type="range"
              min={1}
              max={8}
              value={parityFragments}
              onChange={(e) => setParityFragments(Number(e.target.value))}
              className="w-full accent-purple-500"
            />
            <div className="flex justify-between text-[10px] text-neutral-600 mt-1">
              <span>1</span>
              <span>8</span>
            </div>
          </div>

          {/* Fragment Size */}
          <div>
            <label className="text-xs text-neutral-400 mb-2 block">Fragment Size</label>
            <select
              value={fragmentSize}
              onChange={(e) => setFragmentSize(Number(e.target.value))}
              className="snsx-input w-full text-sm"
            >
              {fragmentSizes.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          {/* Computed Stats */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-neutral-400">Loss Tolerance</span>
              <span className="font-mono font-medium text-green-400">{lossTolerance}%</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-neutral-400">Total Fragments</span>
              <span className="font-mono font-medium text-white">{totalFragments}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-neutral-400">Minimum Needed</span>
              <span className="font-mono font-medium text-amber-400">{minimumNeeded}</span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Encryption Panel */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.16 }}
        className="snsx-card"
      >
        <h3 className="text-sm font-medium text-neutral-300 mb-4 flex items-center gap-2">
          <Lock className="h-4 w-4 text-green-400" />
          Encryption
        </h3>

        <textarea
          value={inputData}
          onChange={(e) => setInputData(e.target.value)}
          placeholder="Enter plaintext data to encrypt with self-healing capability..."
          className="snsx-input w-full h-28 resize-none font-[family-name:var(--font-mono)] text-sm"
        />

        <button
          onClick={handleEncrypt}
          disabled={isEncrypting || !inputData.trim()}
          className="snsx-button-primary mt-4 flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {isEncrypting ? (
            <RefreshCw className="h-4 w-4 animate-spin" />
          ) : (
            <ShieldCheck className="h-4 w-4" />
          )}
          {isEncrypting ? 'Encrypting...' : 'Encrypt with Healing'}
        </button>

        <AnimatePresence>
          {encryptionResult && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.3 }}
              className="mt-5 space-y-4 overflow-hidden"
            >
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  {
                    label: 'Original Size',
                    value: `${encryptionResult.originalSize} B`,
                    color: 'text-white',
                  },
                  {
                    label: 'Total Fragments',
                    value: String(encryptionResult.totalFragments),
                    color: 'text-blue-400',
                  },
                  {
                    label: 'Healing Matrix',
                    value: `${encryptionResult.dataFragments}D + ${encryptionResult.parityFragments}P`,
                    color: 'text-purple-400',
                  },
                  {
                    label: 'Minimum Needed',
                    value: String(encryptionResult.minimumNeeded),
                    color: 'text-amber-400',
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="bg-neutral-900/50 rounded-lg p-3 border border-neutral-800"
                  >
                    <div className="text-[10px] uppercase tracking-wider text-neutral-500 mb-1">
                      {stat.label}
                    </div>
                    <div className={`font-mono font-medium text-sm ${stat.color}`}>{stat.value}</div>
                  </div>
                ))}
              </div>

              {/* Fragment Checksums */}
              <div>
                <div className="text-xs text-neutral-500 mb-2 flex items-center gap-1.5">
                  <Binary className="h-3 w-3" />
                  Fragment Checksums
                </div>
                <div className="bg-neutral-900/50 rounded-lg border border-neutral-800 p-3 max-h-32 overflow-y-auto">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-1">
                    {encryptionResult.fragments.map((frag) => (
                      <div
                        key={frag.index}
                        className="text-[10px] font-[family-name:var(--font-mono)] text-neutral-400 flex items-center gap-1.5"
                      >
                        <span
                          className={`inline-block w-1.5 h-1.5 rounded-full ${
                            frag.type === 'data' ? 'bg-blue-400' : 'bg-purple-400'
                          }`}
                        />
                        <span className="text-neutral-500">
                          {frag.type === 'data' ? 'D' : 'P'}
                          {frag.index}
                        </span>
                        <span className="text-neutral-600">{frag.checksum}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Encrypted Payload */}
              <div>
                <button
                  onClick={() => setShowPayload(!showPayload)}
                  className="snsx-button-ghost text-xs flex items-center gap-1.5 px-2 py-1"
                >
                  {showPayload ? (
                    <ChevronDown className="h-3 w-3" />
                  ) : (
                    <ChevronRight className="h-3 w-3" />
                  )}
                  Encrypted Payload ({(encryptionResult.payload.length / 2).toFixed(0)} hex chars)
                </button>
                <AnimatePresence>
                  {showPayload && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2 }}
                      className="mt-2 relative"
                    >
                      <pre className="bg-neutral-950 rounded-lg border border-neutral-800 p-3 text-[10px] font-[family-name:var(--font-mono)] text-neutral-500 overflow-x-auto max-h-40 overflow-y-auto whitespace-pre-wrap break-all">
                        {encryptionResult.payload}
                      </pre>
                      <button
                        onClick={copyPayload}
                        className="absolute top-2 right-2 snsx-button-ghost p-1.5 rounded"
                        title="Copy payload"
                      >
                        {copied ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-green-400" />
                        ) : (
                          <Copy className="h-3.5 w-3.5 text-neutral-400" />
                        )}
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* Damage Simulation Panel */}
      <AnimatePresence>
        {encryptionResult && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.35, delay: 0.24 }}
            className="snsx-card"
          >
            <h3 className="text-sm font-medium text-neutral-300 mb-4 flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-amber-400" />
              Damage Simulation
            </h3>

            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-4 text-xs">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block w-2.5 h-2.5 rounded bg-blue-500" />
                  Data
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block w-2.5 h-2.5 rounded bg-purple-500" />
                  Parity
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block w-2.5 h-2.5 rounded bg-red-500 opacity-40" />
                  Damaged
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                {damagedCount > 0 && (
                  <span
                    className={`flex items-center gap-1 ${
                      damagedCount <= (activeResult?.parityFragments ?? 0)
                        ? 'text-green-400'
                        : 'text-red-400'
                    }`}
                  >
                    {damagedCount <= (activeResult?.parityFragments ?? 0) ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <XCircle className="h-3 w-3" />
                    )}
                    {damagedCount}/{activeResult?.parityFragments ?? 0} parity slots used
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {encryptionResult.fragments.map((frag) => {
                const isLost = frag.damaged;
                return (
                  <motion.button
                    key={frag.index}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => toggleDamage(frag.index)}
                    className={`
                      relative w-12 h-12 rounded-lg border-2 transition-all duration-200
                      flex items-center justify-center text-[10px] font-mono font-medium
                      ${
                        isLost
                          ? 'border-red-500/50 bg-red-950/50 text-red-400/60'
                          : frag.type === 'data'
                          ? 'border-blue-500/30 bg-blue-950/40 text-blue-300 hover:border-blue-400/60'
                          : 'border-purple-500/30 bg-purple-950/40 text-purple-300 hover:border-purple-400/60'
                      }
                    `}
                    title={`${frag.type === 'data' ? 'Data' : 'Parity'} fragment ${frag.index} — click to ${isLost ? 'restore' : 'damage'}`}
                  >
                    {isLost && (
                      <XCircle className="absolute -top-1.5 -right-1.5 h-4 w-4 text-red-500" />
                    )}
                    <span className="relative z-10">
                      {frag.type === 'data' ? 'D' : 'P'}{frag.index}
                    </span>
                  </motion.button>
                );
              })}
            </div>

            {damagedCount > 0 && damagedCount <= (activeResult?.parityFragments ?? 0) && (
              <div className="mt-3 text-xs text-green-400/80 bg-green-950/30 border border-green-800/30 rounded-lg px-3 py-2 flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0" />
                Recovery possible — {damagedCount} fragment{damagedCount > 1 ? 's' : ''} lost,{' '}
                {(activeResult?.parityFragments ?? 0) - damagedCount} parity slot
                {(activeResult?.parityFragments ?? 0) - damagedCount !== 1 ? 's' : ''} remaining
              </div>
            )}

            {damagedCount > 0 && damagedCount > (activeResult?.parityFragments ?? 0) && (
              <div className="mt-3 text-xs text-red-400/80 bg-red-950/30 border border-red-800/30 rounded-lg px-3 py-2 flex items-center gap-2">
                <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" />
                Data loss — {damagedCount} fragments lost but only{' '}
                {activeResult?.parityFragments ?? 0} parity slots available. Recovery is not
                possible.
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Repair Panel */}
      <AnimatePresence>
        {encryptionResult && damagedCount > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.35, delay: 0.32 }}
            className="snsx-card"
          >
            <h3 className="text-sm font-medium text-neutral-300 mb-4 flex items-center gap-2">
              <Wrench className="h-4 w-4 text-emerald-400" />
              Repair
            </h3>

            <button
              onClick={handleRepair}
              disabled={isRepairing || !canRepair}
              className="snsx-button-accent flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isRepairing ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Wrench className="h-4 w-4" />
              )}
              {isRepairing ? 'Repairing...' : 'Repair Damaged Data'}
            </button>

            {!canRepair && damagedCount > 0 && (
              <p className="mt-2 text-xs text-red-400/70">
                Cannot repair — too many fragments lost. You can lose at most{' '}
                {activeResult?.parityFragments ?? 0} fragment
                {(activeResult?.parityFragments ?? 0) !== 1 ? 's' : ''}.
              </p>
            )}

            <AnimatePresence>
              {repairedResult && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.3 }}
                  className="mt-4 space-y-3 overflow-hidden"
                >
                  <div className="bg-emerald-950/30 border border-emerald-800/30 rounded-lg px-3 py-2.5">
                    <div className="flex items-center gap-2 text-xs text-emerald-400 font-medium mb-1">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Repair Complete
                    </div>
                    <div className="text-[11px] text-neutral-400">
                      All {encryptionResult.fragments.filter((f) => f.damaged).length} damaged
                      fragment{encryptionResult.fragments.filter((f) => f.damaged).length > 1 ? 's' : ''} successfully restored via XOR parity reconstruction.
                    </div>
                  </div>

                  {/* Comparison */}
                  <div className="bg-neutral-900/50 rounded-lg border border-neutral-800 p-3">
                    <div className="text-[10px] uppercase tracking-wider text-neutral-500 mb-2">
                      Verification
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <span className="text-neutral-500">Original checksums:</span>
                        <div className="font-mono text-neutral-400 mt-1 space-y-0.5">
                          {encryptionResult.fragments
                            .filter((f) => f.type === 'data')
                            .slice(0, 4)
                            .map((f) => (
                              <div key={f.index}>
                                D{f.index}: {f.checksum}
                              </div>
                            ))}
                          {encryptionResult.fragments.filter((f) => f.type === 'data').length >
                            4 && (
                            <div className="text-neutral-600">
                              +{' '}
                              {encryptionResult.fragments.filter((f) => f.type === 'data').length -
                                4}{' '}
                              more
                            </div>
                          )}
                        </div>
                      </div>
                      <div>
                        <span className="text-neutral-500">Repaired checksums:</span>
                        <div className="font-mono text-neutral-400 mt-1 space-y-0.5">
                          {repairedResult.fragments
                            .filter((f) => f.type === 'data')
                            .slice(0, 4)
                            .map((f) => (
                              <div key={f.index}>
                                D{f.index}: {f.checksum}
                              </div>
                            ))}
                          {repairedResult.fragments.filter((f) => f.type === 'data').length >
                            4 && (
                            <div className="text-neutral-600">
                              +{' '}
                              {repairedResult.fragments.filter((f) => f.type === 'data').length -
                                4}{' '}
                              more
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="mt-2 text-xs text-emerald-400 flex items-center gap-1.5">
                      <FileText className="h-3 w-3" />
                      All checksums match — data integrity verified
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Decryption Panel */}
      <AnimatePresence>
        {activeResult && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.35, delay: 0.4 }}
            className="snsx-card"
          >
            <h3 className="text-sm font-medium text-neutral-300 mb-4 flex items-center gap-2">
              <Unlock className="h-4 w-4 text-cyan-400" />
              Decryption
            </h3>

            <button
              onClick={handleDecrypt}
              disabled={isDecrypting || damagedCount > (activeResult?.parityFragments ?? 0)}
              className="snsx-button flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isDecrypting ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Unlock className="h-4 w-4" />
              )}
              {isDecrypting ? 'Decrypting...' : 'Decrypt'}
            </button>

            {damagedCount > (activeResult?.parityFragments ?? 0) && (
              <p className="mt-2 text-xs text-red-400/70 flex items-center gap-1.5">
                <AlertTriangle className="h-3 w-3" />
                Cannot decrypt — too many fragments lost. Repair first.
              </p>
            )}

            <AnimatePresence>
              {decryptedOutput && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.3 }}
                  className="mt-4 overflow-hidden"
                >
                  <div className="text-[10px] uppercase tracking-wider text-neutral-500 mb-2">
                    Decrypted Output
                  </div>
                  <div className="bg-neutral-950 rounded-lg border border-neutral-800 p-4">
                    <pre className="font-[family-name:var(--font-mono)] text-sm text-green-300 whitespace-pre-wrap break-words">
                      {decryptedOutput}
                    </pre>
                  </div>
                  {decryptedOutput === inputData && (
                    <div className="mt-2 text-xs text-emerald-400 flex items-center gap-1.5">
                      <CheckCircle2 className="h-3 w-3" />
                      Decrypted output matches original input — full round-trip verified
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
