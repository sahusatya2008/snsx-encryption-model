'use client';

import { useCallback, useState, useRef } from 'react';
import { useDropzone } from 'react-dropzone';
import { File, X, Check, AlertCircle, Shield, Download, Key, Eye, Lock, Unlock, RefreshCw } from 'lucide-react';
import { initializeEngine, encryptFile } from '@/lib/api';

function generateKey(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()';
  let key = '';
  const arr = new Uint8Array(16);
  crypto.getRandomValues(arr);
  for (let i = 0; i < arr.length; i++) key += chars[arr[i] % chars.length];
  return key;
}

type Mode = 'encrypt' | 'decrypt';

interface FileItem {
  name: string;
  size: number;
  type: string;
  status: 'pending' | 'processing' | 'encrypted' | 'decrypted' | 'error';
  id: string;
  result?: any;
  error?: string;
  decryptedBuf?: ArrayBuffer;
  decryptedMime?: string;
}

function detectMime(bytes: Uint8Array): string {
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) return 'application/pdf';
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) return 'image/png';
  if (bytes[0] === 0xFF && bytes[1] === 0xD8) return 'image/jpeg';
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return 'image/gif';
  if (bytes[0] === 0x50 && bytes[1] === 0x4B) return 'application/zip';                     
  if (bytes[0] === 0x7B || bytes[0] === 0x5B) return 'application/json';
  return 'application/octet-stream';
}

export function FileDropZone() {
  const [mode, setMode] = useState<Mode>('encrypt');
  const [files, setFiles] = useState<FileItem[]>([]);
  const [encKey, setEncKey] = useState('');
  const [initError, setInitError] = useState<string | null>(null);
  const rawFiles = useRef<Map<string, File>>(new Map());

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const newFiles: FileItem[] = acceptedFiles.map((f) => {
      const id = Math.random().toString(36).slice(2);
      rawFiles.current.set(id, f);
      return {
        name: f.name,
        size: f.size,
        type: f.type || 'application/octet-stream',
        status: 'pending' as const,
        id,
      };
    });
    setFiles((prev) => [...prev, ...newFiles]);
    setInitError(null);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: false,
    accept: mode === 'decrypt' ? { 'application/octet-stream': ['.snsx'] } : undefined,
  });

  const removeFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
    rawFiles.current.delete(id);
  };

  const processEncrypt = async (id: string) => {
    let key = encKey;
    if (!key || key.length < 1) {
      key = generateKey();
      setEncKey(key);
    }

    setFiles((prev) =>
      prev.map((f) => (f.id === id ? { ...f, status: 'processing' as const } : f))
    );

    try {
      await initializeEngine(encKey);
      const file = rawFiles.current.get(id);
      if (!file) throw new Error('File not found');

      const result = await encryptFile(file);

      setFiles((prev) =>
        prev.map((f) =>
          f.id === id
            ? { ...f, status: 'encrypted' as const, result }
            : f
        )
      );
    } catch (err: any) {
      setFiles((prev) =>
        prev.map((f) =>
          f.id === id
            ? { ...f, status: 'error' as const, error: err.message }
            : f
        )
      );
    }
  };

  async function decryptHex(ciphertextHex: string): Promise<any> {
    const { decryptText } = await import('@/lib/api');
    return decryptText(ciphertextHex);
  }

  const processDecrypt = async (id: string) => {
    if (!encKey || encKey.length < 1) {
      setFiles((prev) =>
        prev.map((f) => (f.id === id ? { ...f, status: 'error' as const, error: 'Enter or generate a key first' } : f))
      );
      return;
    }

    setFiles((prev) =>
      prev.map((f) => (f.id === id ? { ...f, status: 'processing' as const } : f))
    );

    try {
      await initializeEngine(encKey);
      const file = rawFiles.current.get(id);
      if (!file) throw new Error('File not found');

      const buf = await file.arrayBuffer();
      const ciphertextHex = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');

      const result = await decryptHex(ciphertextHex);

      const decryptedHex = result.data || '';
      const rawBytes = decryptedHex.match(/.{1,2}/g)?.map((b: string) => parseInt(b, 16)) || [];
      const decryptedBytes = new Uint8Array(rawBytes);
      const mime = detectMime(decryptedBytes);

      setFiles((prev) =>
        prev.map((f) =>
          f.id === id
            ? {
                ...f,
                status: 'decrypted' as const,
                decryptedBuf: decryptedBytes.buffer.slice(0) as ArrayBuffer,
                decryptedMime: mime,
                result,
              }
            : f
        )
      );
    } catch (err: any) {
      setFiles((prev) =>
        prev.map((f) =>
          f.id === id
            ? { ...f, status: 'error' as const, error: err.message }
            : f
        )
      );
    }
  };

  const downloadDecrypted = (item: FileItem) => {
    if (!item.decryptedBuf) return;
    const mime = item.decryptedMime || 'application/octet-stream';
    const blob = new Blob([item.decryptedBuf], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;

    const origName = item.name.replace(/\.snsx$/i, '');
    const ext = mime === 'application/pdf' ? '.pdf'
      : mime === 'image/png' ? '.png'
      : mime === 'image/jpeg' ? '.jpg'
      : mime === 'image/gif' ? '.gif'
      : mime === 'application/json' ? '.json'
      : '';
    a.download = ext ? `${origName}${ext}` : item.name.replace(/\.snsx$/i, '_decrypted');

    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const downloadEncrypted = (item: FileItem) => {
    if (!item.result?.encryptedPayload?.ciphertext) return;
    const hex = item.result.encryptedPayload.ciphertext;
    const bytes = new Uint8Array(hex.match(/.{1,2}/g)?.map((b: string) => parseInt(b, 16)) || []);
    const blob = new Blob([bytes], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${item.name}.snsx`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="snsx-card p-6">
      <div className="flex items-center gap-3 mb-4">
        <div className="p-2 rounded-lg bg-violet-500/10">
          <Shield size={20} className="text-violet-400" />
        </div>
        <div>
          <h2 className="text-lg font-bold font-mono text-white">File Encryption</h2>
          <p className="text-xs font-mono text-gray-500">Drag & drop files for SNSX processing</p>
        </div>
      </div>

      {/* Mode toggle */}
      <div className="flex gap-1 mb-4 p-1 rounded-lg bg-white/[0.03] border border-[var(--snsx-border)]">
        <button
          onClick={() => setMode('encrypt')}
          className={`flex-1 px-3 py-1.5 rounded text-xs font-mono transition-colors ${
            mode === 'encrypt' ? 'bg-violet-500/20 text-violet-400' : 'text-gray-500 hover:text-gray-300'
          }`}
        >
          <span className="flex items-center justify-center gap-1"><Lock size={12} /> Encrypt</span>
        </button>
        <button
          onClick={() => setMode('decrypt')}
          className={`flex-1 px-3 py-1.5 rounded text-xs font-mono transition-colors ${
            mode === 'decrypt' ? 'bg-emerald-500/20 text-emerald-400' : 'text-gray-500 hover:text-gray-300'
          }`}
        >
          <span className="flex items-center justify-center gap-1"><Unlock size={12} /> Decrypt</span>
        </button>
      </div>

      <div className="mb-4">
        <label className="flex items-center gap-2 text-xs font-mono text-gray-400 mb-2">
          <Key size={12} />
          {mode === 'encrypt' ? 'Encryption Key' : 'Decryption Key'}
        </label>
        <div className="flex gap-2">
          <input
            type="password"
            value={encKey}
            onChange={(e) => setEncKey(e.target.value)}
            placeholder={mode === 'encrypt' ? 'Auto-generated if empty' : 'Enter the key used for encryption'}
            className="snsx-input flex-1"
          />
          <button
            onClick={() => setEncKey(generateKey())}
            className="snsx-button-ghost text-xs px-2 py-1 shrink-0"
            title="Generate random key"
          >
            <RefreshCw size={14} />
          </button>
        </div>
        {initError && <p className="text-xs font-mono text-red-400 mt-1">{initError}</p>}
        {encKey.length > 0 && encKey.length < 8 && (
          <p className="text-xs font-mono text-yellow-500 mt-1">Short keys are weak — use the generate button for strong keys</p>
        )}
      </div>

      <div
        {...getRootProps()}
        className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-300 ${
          isDragActive
            ? 'border-[var(--snsx-accent)] bg-[var(--snsx-accent)]/5'
            : 'border-[var(--snsx-border)] hover:border-indigo-500/50 hover:bg-white/[0.02]'
        }`}
      >
        <input {...getInputProps()} />
        <div className="flex flex-col items-center gap-3">
          {mode === 'encrypt' ? (
            <>
              <Lock size={40} className="text-gray-600" />
              <div>
                <p className="text-sm font-mono text-gray-400">
                  {isDragActive ? 'Release to encrypt with SNSX Engine' : 'Drop files here or click to browse'}
                </p>
                <p className="text-xs font-mono text-gray-600 mt-1">
                  Any file type supported &middot; Max 1GB
                </p>
              </div>
            </>
          ) : (
            <>
              <Unlock size={40} className="text-gray-600" />
              <div>
                <p className="text-sm font-mono text-gray-400">
                  {isDragActive ? 'Release to decrypt with SNSX Engine' : 'Drop .snsx file here or click to browse'}
                </p>
                <p className="text-xs font-mono text-gray-600 mt-1">
                  Previously encrypted SNSX files &middot; Same key required
                </p>
              </div>
            </>
          )}
        </div>
      </div>

      {files.length > 0 && (
        <div className="mt-4 space-y-2">
          {files.map((file) => (
            <div key={file.id}>
              <div className="flex items-center justify-between p-3 rounded-lg bg-white/[0.03] border border-[var(--snsx-border)]">
                <div className="flex items-center gap-3 min-w-0">
                  <File size={16} className="text-gray-500 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-mono text-gray-300 truncate">{file.name}</p>
                    <p className="text-xs font-mono text-gray-600">{formatSize(file.size)}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {file.status === 'pending' && mode === 'encrypt' && (
                    <button
                      onClick={() => processEncrypt(file.id)}
                      className="snsx-button-primary text-xs px-3 py-1.5"
                    >
                      Encrypt
                    </button>
                  )}
                  {file.status === 'pending' && mode === 'decrypt' && (
                    <button
                      onClick={() => processDecrypt(file.id)}
                      className="snsx-button-accent text-xs px-3 py-1.5"
                    >
                      Decrypt
                    </button>
                  )}
                  {file.status === 'processing' && (
                    <div className="flex items-center gap-2 px-3 py-1.5">
                      <div className="w-4 h-4 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                      <span className="text-xs font-mono text-indigo-400">Processing...</span>
                    </div>
                  )}
                  {file.status === 'encrypted' && (
                    <div className="flex items-center gap-1 px-3 py-1.5 text-emerald-400">
                      <Check size={14} />
                      <span className="text-xs font-mono">Encrypted</span>
                      <button
                        onClick={() => downloadEncrypted(file)}
                        className="ml-1 p-1 hover:bg-emerald-500/20 rounded"
                        title="Download .snsx"
                      >
                        <Download size={12} />
                      </button>
                    </div>
                  )}
                  {file.status === 'decrypted' && (
                    <div className="flex items-center gap-1 px-3 py-1.5 text-emerald-400">
                      <Check size={14} />
                      <span className="text-xs font-mono">Decrypted</span>
                      <button
                        onClick={() => downloadDecrypted(file)}
                        className="ml-1 p-1 hover:bg-emerald-500/20 rounded"
                        title="Download original file"
                      >
                        <Download size={12} />
                      </button>
                    </div>
                  )}
                  {file.status === 'error' && (
                    <div className="flex items-center gap-1 px-3 py-1.5 text-red-400">
                      <AlertCircle size={14} />
                      <span className="text-xs font-mono">{file.error?.slice(0, 50)}</span>
                    </div>
                  )}
                  <button
                    onClick={() => removeFile(file.id)}
                    className="p-1 hover:bg-red-500/10 rounded"
                  >
                    <X size={14} className="text-gray-500 hover:text-red-400" />
                  </button>
                </div>
              </div>

              {/* PDF Viewer — show decrypted PDF inline */}
              {file.status === 'decrypted' && file.decryptedMime === 'application/pdf' && file.decryptedBuf && (
                <div className="mt-2 rounded-lg overflow-hidden border border-[var(--snsx-border)]">
                  <div className="flex items-center gap-2 px-3 py-2 bg-white/[0.03] border-b border-[var(--snsx-border)]">
                    <Eye size={14} className="text-emerald-400" />
                    <span className="text-xs font-mono text-gray-400">Decrypted PDF Preview</span>
                    <button
                      onClick={() => downloadDecrypted(file)}
                      className="ml-auto flex items-center gap-1 text-xs font-mono text-emerald-400 hover:text-emerald-300"
                    >
                      <Download size={12} /> Download PDF
                    </button>
                  </div>
                  <iframe
                    src={URL.createObjectURL(new Blob([file.decryptedBuf], { type: 'application/pdf' }))}
                    className="w-full h-[500px] bg-white rounded-b-lg"
                    title="Decrypted PDF"
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
