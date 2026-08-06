'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { useDropzone } from 'react-dropzone';
import {
  Upload, File, X, Check, AlertCircle, Shield, Download, Key, Lock, Unlock,
  Copy, Share2, Clock, Trash2, Hash, Loader2, RefreshCw, ExternalLink,
} from 'lucide-react';
import { secureShareEncrypt, secureShareDecrypt } from '@/lib/api';
import { useSearchParams } from 'next/navigation';

type Mode = 'encrypt' | 'decrypt';

export function SecureSharePanel() {
  const searchParams = useSearchParams();
  const initialCode = searchParams?.get('code') || '';
  const [mode, setMode] = useState<Mode>(initialCode ? 'decrypt' : 'encrypt');

  const [encPassword, setEncPassword] = useState('');
  const [encFile, setEncFile] = useState<File | null>(null);
  const [encrypting, setEncrypting] = useState(false);
  const [shareCode, setShareCode] = useState('');
  const [encResult, setEncResult] = useState<any>(null);

  const [decPassword, setDecPassword] = useState('');
  const [decShareCode, setDecShareCode] = useState(initialCode);
  const [decrypting, setDecrypting] = useState(false);
  const [decResult, setDecResult] = useState<any>(null);
  const [decBytes, setDecBytes] = useState<ArrayBuffer | null>(null);

  const [error, setError] = useState('');

  const onDrop = useCallback((accepted: File[]) => {
    if (accepted.length > 0) {
      setEncFile(accepted[0]);
      setError('');
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: false,
    maxSize: 1073741824,
  });

  const handleEncrypt = async () => {
    if (!encFile) { setError('Select a file to encrypt'); return; }
    if (!encPassword || encPassword.length < 4) { setError('Password must be 4+ characters'); return; }
    setError('');
    setEncrypting(true);
    setShareCode('');
    setEncResult(null);
    try {
      const result = await secureShareEncrypt(encFile, encPassword);
      setShareCode(result.shareCode);
      setEncResult(result);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setEncrypting(false);
    }
  };

  const handleDecrypt = async () => {
    if (!decShareCode) { setError('Enter the share code'); return; }
    if (!decPassword || decPassword.length < 4) { setError('Password must be 4+ characters'); return; }
    setError('');
    setDecrypting(true);
    setDecResult(null);
    setDecBytes(null);
    try {
      const result = await secureShareDecrypt(decShareCode, decPassword);
      const hex = result.data || '';
      const raw = hex.match(/.{1,2}/g)?.map((b: string) => parseInt(b, 16)) || [];
      const buf = new Uint8Array(raw).buffer.slice(0) as ArrayBuffer;
      setDecBytes(buf);
      setDecResult(result);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setDecrypting(false);
    }
  };

  const downloadDecrypted = () => {
    if (!decBytes || !decResult) return;
    const blob = new Blob([decBytes], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = decResult.filename || 'decrypted_file';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const copyShareCode = () => {
    navigator.clipboard.writeText(shareCode);
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="snsx-card p-8 max-w-2xl mx-auto">
      <div className="flex items-center gap-4 mb-6">
        <div className="p-3 rounded-xl bg-gradient-to-br from-indigo-500/20 to-cyan-500/20 border border-indigo-500/20">
          <Share2 size={24} className="text-indigo-400" />
        </div>
        <div>
          <h1 className="text-xl font-bold font-mono text-white">Secure Share</h1>
          <p className="text-xs font-mono text-gray-500">
            10-layer SNSX encrypted one-time file sharing
          </p>
        </div>
      </div>

      {/* Mode Toggle */}
      <div className="flex gap-1 mb-6 p-1 rounded-lg bg-white/[0.03] border border-[var(--snsx-border)]">
        <button
          onClick={() => { setMode('encrypt'); setError(''); setEncResult(null); setShareCode(''); }}
          className={`flex-1 px-4 py-2 rounded text-sm font-mono transition-colors ${
            mode === 'encrypt' ? 'bg-indigo-500/20 text-indigo-400 shadow-sm' : 'text-gray-500 hover:text-gray-300'
          }`}
        >
          <span className="flex items-center justify-center gap-2"><Lock size={14} /> Encrypt File</span>
        </button>
        <button
          onClick={() => { setMode('decrypt'); setError(''); setDecResult(null); setDecBytes(null); }}
          className={`flex-1 px-4 py-2 rounded text-sm font-mono transition-colors ${
            mode === 'decrypt' ? 'bg-emerald-500/20 text-emerald-400 shadow-sm' : 'text-gray-500 hover:text-gray-300'
          }`}
        >
          <span className="flex items-center justify-center gap-2"><Unlock size={14} /> Decrypt File</span>
        </button>
      </div>

      {error && (
        <div className="mb-4 flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-mono">
          <AlertCircle size={14} /> {error}
        </div>
      )}

      {mode === 'encrypt' ? (
        <div className="space-y-5">
          {/* Encrypt: File Drop */}
          <div>
            <label className="text-xs font-mono text-gray-400 mb-2 block">File to Share</label>
            <div
              {...getRootProps()}
              className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all ${
                isDragActive
                  ? 'border-indigo-400 bg-indigo-500/5'
                  : 'border-[var(--snsx-border)] hover:border-indigo-500/50'
              }`}
            >
              <input {...getInputProps()} />
              {encFile ? (
                <div className="flex items-center justify-center gap-3">
                  <File size={20} className="text-indigo-400" />
                  <div className="text-left">
                    <p className="text-sm font-mono text-gray-300">{encFile.name}</p>
                    <p className="text-xs font-mono text-gray-600">{formatSize(encFile.size)}</p>
                  </div>
                  <button onClick={(e) => { e.stopPropagation(); setEncFile(null); }} className="p-1 hover:bg-red-500/10 rounded">
                    <X size={14} className="text-gray-500 hover:text-red-400" />
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <Upload size={32} className="text-gray-600" />
                  <p className="text-sm font-mono text-gray-400">Drop file here or click to browse</p>
                  <p className="text-xs font-mono text-gray-600">Max 1GB &middot; Any file type</p>
                </div>
              )}
            </div>
          </div>

          {/* Encrypt: Password */}
          <div>
            <label className="flex items-center gap-2 text-xs font-mono text-gray-400 mb-2">
              <Key size={12} /> Encryption Password
            </label>
            <input
              type="password"
              value={encPassword}
              onChange={(e) => setEncPassword(e.target.value)}
              placeholder="Password (share this with the recipient)"
              className="snsx-input w-full"
            />
          </div>

          {/* Encrypt: Submit */}
          <button
            onClick={handleEncrypt}
            disabled={encrypting || !encFile}
            className="w-full snsx-button snsx-button-primary py-3"
          >
            {encrypting ? (
              <span className="flex items-center justify-center gap-2"><Loader2 size={16} className="animate-spin" /> Encrypting with 10 layers...</span>
            ) : (
              <span className="flex items-center justify-center gap-2"><Lock size={16} /> Encrypt & Generate Share Code</span>
            )}
          </button>

          {/* Encrypt: Result */}
          {shareCode && encResult && (
            <div className="p-5 rounded-xl bg-gradient-to-br from-indigo-500/10 to-cyan-500/5 border border-indigo-500/20 space-y-4">
              <div className="flex items-center gap-2">
                <Check size={16} className="text-emerald-400" />
                <span className="text-sm font-mono text-emerald-400">File encrypted successfully!</span>
              </div>

              <div>
                <label className="text-xs font-mono text-gray-500 mb-1.5 block">Share Code (send this to the recipient)</label>
                <div className="flex gap-2">
                  <div className="flex-1 p-3 rounded-lg bg-white/[0.05] border border-[var(--snsx-border)] font-mono text-sm text-cyan-300 break-all select-all">
                    {shareCode}
                  </div>
                  <button onClick={copyShareCode} className="p-3 rounded-lg bg-white/[0.05] border border-[var(--snsx-border)] hover:bg-indigo-500/10 text-gray-400 hover:text-indigo-400 transition-colors">
                    <Copy size={16} />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs font-mono">
                <div className="p-2 rounded bg-white/[0.02]">
                  <span className="text-gray-500">File</span>
                  <p className="text-gray-300">{encResult.filename}</p>
                </div>
                <div className="p-2 rounded bg-white/[0.02]">
                  <span className="text-gray-500">Size</span>
                  <p className="text-gray-300">{formatSize(encResult.originalSize)}</p>
                </div>
                <div className="p-2 rounded bg-white/[0.02]">
                  <span className="text-gray-500">Engine</span>
                  <p className="text-indigo-300">{encResult.engineMode}</p>
                </div>
                <div className="p-2 rounded bg-white/[0.02]">
                  <span className="text-gray-500">Expires</span>
                  <p className="text-yellow-400">{encResult.expiresIn}</p>
                </div>
              </div>

              <div className="flex items-center gap-2 p-3 rounded-lg bg-yellow-500/5 border border-yellow-500/20 text-yellow-400 text-xs font-mono">
                <Trash2 size={12} />
                <span>{encResult.message}</span>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Decrypt: Share Code */}
          <div>
            <label className="flex items-center gap-2 text-xs font-mono text-gray-400 mb-2">
              <Hash size={12} /> Share Code
            </label>
            <input
              type="text"
              value={decShareCode}
              onChange={(e) => setDecShareCode(e.target.value)}
              placeholder="Paste the share code (e.g. snsx_share_abc12345)"
              className="snsx-input w-full font-mono text-sm"
            />
          </div>

          {/* Decrypt: Password */}
          <div>
            <label className="flex items-center gap-2 text-xs font-mono text-gray-400 mb-2">
              <Key size={12} /> Decryption Password
            </label>
            <input
              type="password"
              value={decPassword}
              onChange={(e) => setDecPassword(e.target.value)}
              placeholder="Password provided by the sender"
              className="snsx-input w-full"
            />
          </div>

          {/* Decrypt: Submit */}
          <button
            onClick={handleDecrypt}
            disabled={decrypting || !decShareCode || !decPassword}
            className="w-full snsx-button snsx-button-accent py-3"
          >
            {decrypting ? (
              <span className="flex items-center justify-center gap-2"><Loader2 size={16} className="animate-spin" /> Decrypting...</span>
            ) : (
              <span className="flex items-center justify-center gap-2"><Unlock size={16} /> Decrypt & Download File</span>
            )}
          </button>

          {/* Decrypt: Result */}
          {decResult && decBytes && (
            <div className="p-5 rounded-xl bg-gradient-to-br from-emerald-500/10 to-cyan-500/5 border border-emerald-500/20 space-y-4">
              <div className="flex items-center gap-2">
                <Check size={16} className="text-emerald-400" />
                <span className="text-sm font-mono text-emerald-400">File decrypted successfully!</span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs font-mono">
                <div className="p-2 rounded bg-white/[0.02]">
                  <span className="text-gray-500">File</span>
                  <p className="text-gray-300">{decResult.filename}</p>
                </div>
                <div className="p-2 rounded bg-white/[0.02]">
                  <span className="text-gray-500">Size</span>
                  <p className="text-gray-300">{formatSize(decResult.originalSize)}</p>
                </div>
                <div className="p-2 rounded bg-white/[0.02]">
                  <span className="text-gray-500">Engine</span>
                  <p className="text-emerald-300">{decResult.engineMode}</p>
                </div>
                <div className="p-2 rounded bg-white/[0.02]">
                  <span className="text-gray-500">Status</span>
                  <p className="text-red-400">DELETED</p>
                </div>
              </div>

              <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/20 text-emerald-400 text-xs font-mono">
                <Trash2 size={12} />
                <span>{decResult.message}</span>
              </div>

              <button onClick={downloadDecrypted} className="w-full snsx-button bg-gradient-to-r from-emerald-600 to-emerald-500 text-white py-3 rounded-lg font-mono text-sm hover:from-emerald-500 hover:to-emerald-400 transition-all">
                <span className="flex items-center justify-center gap-2"><Download size={16} /> Download {decResult.filename}</span>
              </button>
            </div>
          )}

          {/* Info box */}
          <div className="flex items-start gap-3 p-4 rounded-lg bg-white/[0.02] border border-[var(--snsx-border)]">
            <Shield size={16} className="text-gray-500 mt-0.5 shrink-0" />
            <div className="text-xs font-mono text-gray-500 space-y-1">
              <p><span className="text-gray-400">How it works:</span> The encrypted file is stored on the server for 24 hours. After you decrypt and download it, the file is <span className="text-red-400">permanently deleted</span> from the server. This code can only be used once.</p>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="mt-6 pt-4 border-t border-[var(--snsx-border)] flex items-center justify-between text-[10px] font-mono text-gray-600">
        <span className="flex items-center gap-1"><Shield size={10} /> 10-layer SNSX encryption</span>
        <span className="flex items-center gap-1"><Clock size={10} /> Auto-deletes after download or 24h</span>
      </div>
    </div>
  );
}
