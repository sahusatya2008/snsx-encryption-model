'use client';

import { useState, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  Image, FileText, Lock, Unlock, Download, Eye, EyeOff,
  Upload, Shield, AlertTriangle, CheckCircle, X, Key,
} from 'lucide-react';
import { getToken } from '@/lib/api';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';

async function apiForm<T>(method: string, path: string, form: FormData): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${path}`, { method, headers, body: form });
  if (!res.ok) {
    if (res.status === 401) throw new Error('Session expired');
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || res.statusText);
  }
  return res.json();
}

type Mode = 'encode' | 'decode';

export function StegoPanel() {
  const [mode, setMode] = useState<Mode>('encode');
  const [payloadType, setPayloadType] = useState<'text' | 'file'>('text');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [payloadFile, setPayloadFile] = useState<File | null>(null);
  const [textPayload, setTextPayload] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{
    imageBase64?: string;
    text?: string;
    fileBase64?: string;
    fileName?: string;
    type?: string;
  } | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [stegoPreview, setStegoPreview] = useState<string | null>(null);
  const coverRef = useRef<HTMLInputElement>(null);
  const payloadRef = useRef<HTMLInputElement>(null);

  const handleCoverDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
      setCoverFile(file);
      setCoverPreview(URL.createObjectURL(file));
      setResult(null);
      setStegoPreview(null);
    }
  };

  const handleCoverSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setCoverFile(file);
      setCoverPreview(URL.createObjectURL(file));
      setResult(null);
      setStegoPreview(null);
    }
  };

  const handleEncode = async () => {
    if (!coverFile) { setError('Select a cover image'); return; }
    if (!password || password.length < 4) { setError('Password must be at least 4 characters'); return; }
    if (payloadType === 'text' && !textPayload.trim()) { setError('Enter text to hide'); return; }
    if (payloadType === 'file' && !payloadFile) { setError('Select a file to hide'); return; }

    setLoading(true); setError(''); setResult(null); setStegoPreview(null);
    try {
      const form = new FormData();
      form.append('image', coverFile);
      form.append('password', password);
      if (payloadType === 'text') {
        form.append('text', textPayload);
      } else {
        form.append('payloadFile', payloadFile!);
      }
      const res = await apiForm<{ status: string; imageBase64: string; originalName: string }>('POST', '/api/steganography/encode', form);
      setResult(res);
      setStegoPreview(`data:image/png;base64,${res.imageBase64}`);
    } catch (err: any) {
      setError(err.message);
    }
    setLoading(false);
  };

  const handleDecode = async () => {
    if (!coverFile) { setError('Select a stego image'); return; }
    if (!password || password.length < 4) { setError('Password must be at least 4 characters'); return; }

    setLoading(true); setError(''); setResult(null); setStegoPreview(null);
    try {
      const form = new FormData();
      form.append('image', coverFile);
      form.append('password', password);
      const res = await apiForm<{ status: string; type: string; text?: string; fileBase64?: string; fileName?: string }>('POST', '/api/steganography/decode', form);
      setResult(res);
    } catch (err: any) {
      setError(err.message);
    }
    setLoading(false);
  };

  const downloadFile = (base64: string, fileName: string, mime: string) => {
    const a = document.createElement('a');
    a.href = `data:${mime};base64,${base64}`;
    a.download = fileName;
    a.click();
  };

  const clearAll = () => {
    setCoverFile(null); setCoverPreview(null); setPayloadFile(null);
    setTextPayload(''); setPassword(''); setResult(null); setStegoPreview(null);
    setError(''); setShowPassword(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">SNSX Steganography</h2>
          <p className="text-[11px] font-mono text-gray-500 mt-0.5">
            AES-256-GCM encrypted data hidden inside images — undetectable and secure
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Shield size={16} className="text-emerald-400" />
          <span className="text-[10px] font-mono text-emerald-400">Military-Grade</span>
        </div>
      </div>

      <div className="flex gap-1.5">
        {(['encode', 'decode'] as const).map(m => (
          <button key={m} onClick={() => { setMode(m); clearAll(); }}
            className={`flex-1 py-2.5 rounded-lg text-[10px] font-mono border transition-colors flex items-center justify-center gap-1.5 ${
              mode === m
                ? 'border-[#4f6cf7]/50 bg-[#4f6cf7]/[0.06] text-[#4f6cf7]'
                : 'border-white/[0.06] text-gray-500 hover:text-gray-400'
            }`}
          >
            {m === 'encode' ? <Lock size={12} /> : <Unlock size={12} />}
            {m === 'encode' ? 'Hide Data in Image' : 'Extract Hidden Data'}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Left: Input */}
        <div className="space-y-4">
          <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
            <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-3">
              {mode === 'encode' ? '1. Select Cover Image' : '1. Select Stego Image'}
            </h3>

            {coverPreview ? (
              <div className="relative">
                <img src={coverPreview} alt="Cover" className="w-full rounded-lg border border-white/[0.06] max-h-48 object-contain bg-black/20" />
                <button onClick={() => { setCoverFile(null); setCoverPreview(null); setStegoPreview(null); }}
                  className="absolute top-1 right-1 p-1 rounded bg-black/60 text-gray-400 hover:text-white">
                  <X size={12} />
                </button>
              </div>
            ) : (
              <div
                onDragOver={e => e.preventDefault()}
                onDrop={handleCoverDrop}
                onClick={() => coverRef.current?.click()}
                className="border-2 border-dashed border-white/[0.08] rounded-lg p-6 text-center cursor-pointer hover:border-white/[0.15] transition-colors"
              >
                <Image size={24} className="mx-auto text-gray-600 mb-2" />
                <p className="text-[10px] font-mono text-gray-500">Drop an image here or click to browse</p>
                <p className="text-[8px] font-mono text-gray-600 mt-1">PNG, GIF, JPEG, BMP, TIFF</p>
                <input ref={coverRef} type="file" accept="image/*" onChange={handleCoverSelect} className="hidden" />
              </div>
            )}
          </div>

          {mode === 'encode' && (
            <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
              <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-3">2. Data to Hide</h3>
              <div className="flex gap-1.5 mb-3">
                {(['text', 'file'] as const).map(t => (
                  <button key={t} onClick={() => setPayloadType(t)}
                    className={`flex-1 py-1.5 rounded text-[9px] font-mono border ${
                      payloadType === t
                        ? 'border-[#4f6cf7]/30 bg-[#4f6cf7]/[0.06] text-[#4f6cf7]'
                        : 'border-white/[0.06] text-gray-500'
                    }`}
                  >
                    {t === 'text' ? 'Text Message' : 'File'}
                  </button>
                ))}
              </div>
              {payloadType === 'text' ? (
                <textarea value={textPayload} onChange={e => setTextPayload(e.target.value)}
                  placeholder="Enter the secret message to hide inside the image..."
                  className="w-full h-24 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 placeholder-gray-600 focus:outline-none focus:border-[#4f6cf7]/50 resize-none"
                />
              ) : (
                <div onClick={() => payloadRef.current?.click()}
                  className="border-2 border-dashed border-white/[0.08] rounded-lg p-4 text-center cursor-pointer hover:border-white/[0.15] transition-colors"
                >
                  {payloadFile ? (
                    <div className="flex items-center justify-center gap-2">
                      <FileText size={14} className="text-[#4f6cf7]" />
                      <span className="text-[10px] font-mono text-gray-300">{payloadFile.name} ({(payloadFile.size / 1024).toFixed(1)} KB)</span>
                      <button onClick={e => { e.stopPropagation(); setPayloadFile(null); }} className="text-gray-500 hover:text-red-400"><X size={12} /></button>
                    </div>
                  ) : (
                    <>
                      <FileText size={20} className="mx-auto text-gray-600 mb-1" />
                      <p className="text-[9px] font-mono text-gray-500">Click to select a file to hide</p>
                    </>
                  )}
                  <input ref={payloadRef} type="file" onChange={e => setPayloadFile(e.target.files?.[0] || null)} className="hidden" />
                </div>
              )}
            </div>
          )}

          <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
            <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-3">
              {mode === 'encode' ? '3. Encryption Password' : '2. Decryption Password'}
            </h3>
            <div className="relative">
              <input type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)}
                placeholder="Enter password (min 4 chars)"
                className="w-full px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 placeholder-gray-600 focus:outline-none focus:border-[#4f6cf7]/50 pr-8"
              />
              <button onClick={() => setShowPassword(!showPassword)} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300">
                {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
            <p className="text-[8px] font-mono text-gray-600 mt-1.5">PBKDF2-SHA512 (100,000 iterations) → AES-256-GCM</p>
          </div>

          <button onClick={mode === 'encode' ? handleEncode : handleDecode} disabled={loading}
            className="w-full py-3 rounded-lg border border-[#4f6cf7]/30 bg-[#4f6cf7]/[0.06] text-[10px] font-mono text-[#4f6cf7] hover:bg-[#4f6cf7]/[0.1] transition-colors disabled:opacity-40 flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <motion.svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                  animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}>
                  <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83" strokeLinecap="round" />
                </motion.svg>
                {mode === 'encode' ? 'Encoding & Encrypting...' : 'Decrypting & Extracting...'}
              </>
            ) : (
              <>{mode === 'encode' ? <Lock size={14} /> : <Unlock size={14} />}
                {mode === 'encode' ? 'Encode & Hide Data in Image' : 'Decode & Extract Hidden Data'}</>
            )}
          </button>
        </div>

        {/* Right: Output / Result */}
        <div className="space-y-4">
          <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
            <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-3">Output</h3>

            {error && (
              <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 flex items-start gap-2 mb-3">
                <AlertTriangle size={14} className="text-red-400 mt-0.5 shrink-0" />
                <p className="text-[10px] font-mono text-red-400">{error}</p>
              </div>
            )}

            {!result && !error && (
              <div className="text-center py-8">
                <div className="w-16 h-16 rounded-full bg-white/[0.03] border border-white/[0.06] flex items-center justify-center mx-auto mb-3">
                  {mode === 'encode' ? <Lock size={24} className="text-gray-600" /> : <Unlock size={24} className="text-gray-600" />}
                </div>
                <p className="text-[11px] font-mono text-gray-500">
                  {mode === 'encode'
                    ? 'Upload an image, enter your secret data and password, then encode.'
                    : 'Upload a stego image and enter the password to extract hidden data.'}
                </p>
              </div>
            )}

            {mode === 'encode' && stegoPreview && result && 'imageBase64' in result && (
              <div className="space-y-3">
                <div className="relative">
                  <img src={stegoPreview} alt="Stego output" className="w-full rounded-lg border border-emerald-500/20 max-h-48 object-contain bg-black/20" />
                  <div className="absolute top-1 left-1 bg-emerald-500/80 text-white text-[8px] font-mono px-1.5 py-0.5 rounded">Stego Image</div>
                </div>
                <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-lg p-2.5 flex items-start gap-2">
                  <CheckCircle size={14} className="text-emerald-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[10px] font-mono text-emerald-400">Data hidden successfully!</p>
                    <p className="text-[8px] font-mono text-gray-500 mt-0.5">The image looks normal. Share it with your recipient along with the password.</p>
                  </div>
                </div>
                <button onClick={() => downloadFile(result.imageBase64!, 'stego_image.png', 'image/png')}
                  className="w-full py-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/[0.06] text-[10px] font-mono text-emerald-400 hover:bg-emerald-500/[0.1] transition-colors flex items-center justify-center gap-2"
                >
                  <Download size={14} /> Download Stego Image
                </button>
              </div>
            )}

            {mode === 'decode' && result && result.type === 'text' && result.text && (
              <div className="space-y-3">
                <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-lg p-2.5 flex items-start gap-2">
                  <CheckCircle size={14} className="text-emerald-400 mt-0.5 shrink-0" />
                  <span className="text-[10px] font-mono text-emerald-400">Hidden text extracted successfully!</span>
                </div>
                <div className="bg-white/[0.03] border border-white/[0.06] rounded-lg p-3">
                  <p className="text-[8px] font-mono text-gray-500 uppercase mb-1">Extracted Message</p>
                  <p className="text-[11px] font-mono text-white/90 whitespace-pre-wrap break-words">{result.text}</p>
                </div>
              </div>
            )}

            {mode === 'decode' && result && result.type === 'file' && result.fileBase64 && (
              <div className="space-y-3">
                <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-lg p-2.5 flex items-start gap-2">
                  <CheckCircle size={14} className="text-emerald-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[10px] font-mono text-emerald-400">Hidden file extracted successfully!</p>
                    <p className="text-[8px] font-mono text-gray-500 mt-0.5">The file has been removed from the server after extraction.</p>
                  </div>
                </div>
                <button onClick={() => downloadFile(result.fileBase64!, result.fileName || 'hidden_file', 'application/octet-stream')}
                  className="w-full py-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/[0.06] text-[10px] font-mono text-emerald-400 hover:bg-emerald-500/[0.1] transition-colors flex items-center justify-center gap-2"
                >
                  <Download size={14} /> Download Extracted File
                </button>
              </div>
            )}
          </div>

          {/* Algorithm info card */}
          <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-3">
            <h4 className="text-[8px] font-mono text-gray-500 uppercase tracking-wider mb-2">Security Architecture</h4>
            <div className="space-y-1 text-[8px] font-mono">
              <div className="flex items-center gap-2 text-gray-500">
                <span className="w-2 h-2 rounded-full bg-emerald-500/60" />
                PBKDF2-SHA512 (100,000 iterations) for key derivation
              </div>
              <div className="flex items-center gap-2 text-gray-500">
                <span className="w-2 h-2 rounded-full bg-emerald-500/60" />
                AES-256-GCM authenticated encryption
              </div>
              <div className="flex items-center gap-2 text-gray-500">
                <span className="w-2 h-2 rounded-full bg-emerald-500/60" />
                1-bit LSB embedding across RGBA channels
              </div>
              <div className="flex items-center gap-2 text-gray-500">
                <span className="w-2 h-2 rounded-full bg-emerald-500/60" />
                PNG lossless output — visually identical
              </div>
              <div className="flex items-center gap-2 text-gray-500">
                <span className="w-2 h-2 rounded-full bg-emerald-500/60" />
                Auto-deletion of extracted files after decryption
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
