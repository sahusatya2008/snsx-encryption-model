'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { getToken } from '@/lib/api';
import {
  Shield, Pen, CheckCircle, XCircle, Copy, Check,
  FileText, Key, Plus, Trash2, Search, Download,
  AlertCircle, ArrowLeft, Save, FileSignature, Upload,
  Bold, Italic, Underline, List, AlignLeft, AlignCenter,
  AlignRight, Type, Printer, Eye, Clock, Monitor,
  Globe, Lock, Unlock, ExternalLink, FileDown, History,
  Maximize2, Minimize2, FileUp, ShieldAlert,
} from 'lucide-react';

type PanelView = 'list' | 'editor' | 'detail' | 'upload' | 'viewer' | 'activities';

export function DocSignPanel() {
  const [view, setView] = useState<PanelView>('list');
  const [keys, setKeys] = useState<any[]>([]);
  const [docs, setDocs] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [userStats, setUserStats] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [currentDoc, setCurrentDoc] = useState<any>(null);
  const [docName, setDocName] = useState('');
  const [editorContent, setEditorContent] = useState('');
  const editorRef = useRef<HTMLDivElement>(null);

  const [keyName, setKeyName] = useState('');
  const [selectedKeyId, setSelectedKeyId] = useState('');

  const [detailDoc, setDetailDoc] = useState<any>(null);
  const [trackingData, setTrackingData] = useState<any>(null);

  const [uploadMethod, setUploadMethod] = useState<'paste' | 'file'>('file');
  const [uploadPackage, setUploadPackage] = useState('');
  const [uploadPassword, setUploadPassword] = useState('');
  const [verifyResult, setVerifyResult] = useState<any>(null);
  const [viewerHTML, setViewerHTML] = useState('');

  const viewerRef = useRef<HTMLIFrameElement>(null);

  const [copied, setCopied] = useState('');
  const [saving, setSaving] = useState(false);

  const [showSecureExport, setShowSecureExport] = useState(false);
  const [securePassword, setSecurePassword] = useState('');
  const [securePasswordConfirm, setSecurePasswordConfirm] = useState('');
  const [lastExportHash, setLastExportHash] = useState('');
  const [lastExportFilename, setLastExportFilename] = useState('');
  const [exportingSecure, setExportingSecure] = useState(false);

  const [decryptMode, setDecryptMode] = useState<'file' | 'hash'>('file');
  const [hashInput, setHashInput] = useState('');

  const [activities, setActivities] = useState<any[]>([]);
  const [loadingActivities, setLoadingActivities] = useState(false);

  const [pdfAllowed, setPdfAllowed] = useState(false);

  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const notifWsRef = useRef<WebSocket | null>(null);
  const notifSoundRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) return;
    let userId = '';
    try { userId = JSON.parse(atob(token.split('.')[1])).id; } catch { return; }
    const wsUrl = `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws/docsign?userId=${userId}`;
    const ws = new WebSocket(wsUrl);
    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data);
        if (msg.type === 'document_viewed') {
          setNotifications(prev => [{ ...msg, id: Date.now() }, ...prev.slice(0, 19)]);
          if (notifSoundRef.current) notifSoundRef.current.play().catch(() => {});
        }
      } catch { /* ignore */ }
    };
    ws.onerror = () => {};
    ws.onclose = () => {};
    notifWsRef.current = ws;
    return () => { ws.close(); };
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && !notifSoundRef.current) {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      notifSoundRef.current = {
        play: () => {
          try {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.frequency.value = 880;
            osc.type = 'sine';
            gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.15);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.15);
          } catch {}
        },
      } as HTMLAudioElement;
    }
  }, []);

  useEffect(() => {
    if (!showNotifications) return;
    const handler = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.snsx-notif-dropdown') && !target.closest('.snsx-notif-btn')) {
        setShowNotifications(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showNotifications]);

  const authHeaders = (): Record<string, string> => {
    const token = getToken();
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) h['Authorization'] = `Bearer ${token}`;
    return h;
  };

  const copy = (label: string, val: string) => {
    navigator.clipboard.writeText(val);
    setCopied(label);
    setTimeout(() => setCopied(''), 2000);
  };

  const showError = (msg: string) => { setError(msg); setSuccessMsg(''); setTimeout(() => setError(''), 5000); };
  const showSuccess = (msg: string) => { setSuccessMsg(msg); setError(''); setTimeout(() => setSuccessMsg(''), 4000); };

  const authFetch = (url: string, opts?: RequestInit) => fetch(url, { ...opts, headers: { ...authHeaders(), ...opts?.headers } });

  const loadAll = useCallback(async () => {
    try {
      const [kR, dR, sR, uR] = await Promise.all([
        fetch('/api/docsign/keys'),
        authFetch('/api/docsign/documents'),
        fetch('/api/docsign/stats'),
        authFetch('/api/docsign/user-stats'),
      ]);
      if (kR.ok) setKeys(await kR.json());
      if (dR.ok) setDocs(await dR.json());
      if (sR.ok) setStats(await sR.json());
      if (uR.ok) setUserStats(await uR.json());
    } catch { showError('Cannot connect to backend'); }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  const generateKey = async () => {
    if (!keyName) { showError('Enter a key name first'); return; }
    setLoading(true);
    try {
      const r = await fetch('/api/docsign/keys', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: keyName }),
      });
      if (r.ok) { setKeyName(''); showSuccess(`Key "${keyName}" generated`); await loadAll(); }
      else { const e = await r.json(); showError(e.error || 'Failed'); }
    } catch { showError('Cannot connect'); }
    setLoading(false);
  };

  const saveDocument = async () => {
    if (!docName) { showError('Enter a document name'); return; }
    const content = editorRef.current?.innerHTML || '';
    if (!content || content === '<p>Start writing your document...</p>') { showError('Document content is empty'); return; }
    setSaving(true);
    try {
      const method = currentDoc ? 'PUT' : 'POST';
      const url = currentDoc ? `/api/docsign/documents/${currentDoc.id}` : '/api/docsign/documents';
      const r = await authFetch(url, {
        method,
        body: JSON.stringify({ name: docName, content }),
      });
      if (r.ok) {
        showSuccess(currentDoc ? 'Document updated' : 'Document created');
        await loadAll();
        setView('list');
      } else { const e = await r.json(); showError(e.error || 'Save failed'); }
    } catch { showError('Cannot connect'); }
    setSaving(false);
  };

  const editDocument = async (doc: any) => {
    setCurrentDoc(doc);
    setDocName(doc.name);
    setEditorContent(doc.content);
    setView('editor');
  };

  const newDocument = () => {
    setCurrentDoc(null);
    setDocName('');
    setEditorContent('');
    setView('editor');
  };

  const confirmDelete = async (docId: string) => {
    if (!confirm('Delete this document permanently?')) return;
    try {
      const r = await authFetch(`/api/docsign/documents/${docId}`, { method: 'DELETE' });
      if (r.ok) { showSuccess('Document deleted'); await loadAll(); }
      else showError('Delete failed');
    } catch { showError('Cannot connect'); }
  };

  const signCurrentDoc = async () => {
    if (!currentDoc) return;
    if (!selectedKeyId) { showError('Select a signing key'); return; }
    setLoading(true);
    try {
      const r = await authFetch(`/api/docsign/documents/${currentDoc.id}/sign`, {
        method: 'POST',
        body: JSON.stringify({ keyId: selectedKeyId }),
      });
      if (r.ok) {
        const data = await r.json();
        showSuccess('Document signed successfully');
        setCurrentDoc(data.doc);
        await loadAll();
      } else { const e = await r.json(); showError(e.error || 'Signing failed'); }
    } catch { showError('Cannot connect'); }
    setLoading(false);
  };

  const triggerDownload = (content: string | Blob, filename: string, mime?: string) => {
    const blob = typeof content === 'string' ? new Blob([content], { type: mime || 'application/octet-stream' }) : content;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const exportPDF = async (docId: string, docName: string) => {
    try {
      const r = await authFetch(`/api/docsign/documents/${docId}/export-pdf`, { method: 'POST' });
      if (!r.ok) { showError('PDF export failed'); return; }
      const blob = await r.blob();
      triggerDownload(blob, `${docName.replace(/[^a-zA-Z0-9_\- ]/g, '')}.pdf`);
      showSuccess('PDF downloaded');
    } catch { showError('Cannot connect'); }
  };

  const exportDoc = async (docId: string) => {
    const pw = prompt('Set a password for the exported document (leave empty for no password):');
    if (pw === null) return;
    setLoading(true);
    try {
      const r = await authFetch(`/api/docsign/documents/${docId}/export`, {
        method: 'POST',
        body: JSON.stringify({ password: pw || null }),
      });
      if (r.ok) {
        const data = await r.json();
        triggerDownload(data.encryptedPackage, data.filename);
        showSuccess(`Downloaded as "${data.filename}"`);
        await loadAll();
      } else { const e = await r.json(); showError(e.error || 'Export failed'); }
    } catch { showError('Cannot connect'); }
    setLoading(false);
  };

  const viewTracking = async (doc: any) => {
    setLoading(true);
    try {
      const [r, pR] = await Promise.all([
        authFetch(`/api/docsign/documents/${doc.id}/tracking`),
        authFetch(`/api/docsign/documents/${doc.id}/can-download-pdf`),
      ]);
      if (r.ok) {
        setDetailDoc(doc);
        setTrackingData(await r.json());
        if (pR.ok) { const pData = await pR.json(); setPdfAllowed(pData.allowed); }
        setView('detail');
      } else showError('Failed to load tracking');
    } catch { showError('Cannot connect'); }
    setLoading(false);
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      const text = await file.text();
      setUploadPackage(text);
      setUploadMethod('file');
      showSuccess(`Loaded "${file.name}" (${(text.length / 1024).toFixed(1)} KB)`);
    } catch { showError('Failed to read file'); }
    setLoading(false);
  };

  const runVerify = async () => {
    if (!uploadPackage) { showError('Select a .snsxpdf file or paste encrypted data'); return; }
    if (!uploadPassword) { showError('Password is required to decrypt'); return; }
    setLoading(true);
    try {
      const r = await fetch('/api/docsign/decrypt-secure-file', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ encryptedData: uploadPackage.trim(), password: uploadPassword }),
      });
      if (r.ok) {
        const data = await r.json();
        setVerifyResult(data);
        if (data.document?.content) {
          const styledHTML = wrapInPreviewHTML(data.document.content, data.document);
          setViewerHTML(styledHTML);
        } else if (data.document?.styledContent) {
          setViewerHTML(data.document.styledContent);
        }
                                        
        const pR = await fetch(`/api/docsign/documents/${data.document.documentId}/can-download-pdf`);
        if (pR.ok) { const pData = await pR.json(); setPdfAllowed(pData.allowed); }
        else setPdfAllowed(false);
        showSuccess('Document decrypted successfully');
      } else { const e = await r.json(); showError(e.error || 'Decryption failed'); }
    } catch { showError('Cannot connect'); }
    setLoading(false);
  };

  const openSecureViewer = () => {
    if (viewerHTML) setView('viewer');
  };

  const wordCountRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (view === 'editor' && editorRef.current) {
      editorRef.current.innerHTML = editorContent || '<p>Start writing your document...</p>';
    }
  }, [view]);

  const updateWordCount = () => {
    if (wordCountRef.current && editorRef.current) {
      const text = editorRef.current.innerText || '';
      const words = text.trim() ? text.trim().split(/\s+/).length : 0;
      wordCountRef.current.textContent = String(words);
    }
  };

  const execCmd = (cmd: string, val?: string) => {
    document.execCommand(cmd, false, val || undefined);
    if (editorRef.current) editorRef.current.focus();
    updateWordCount();
  };
  const insertSignaturePlaceholder = () => {
    execCmd('insertHTML', '<div contenteditable="false" style="border:2px dashed #6366f1;padding:16px;margin:16px 0;border-radius:8px;text-align:center;background:#f5f3ff;"><!--SIGNATURE_BLOCK--><span style="font-size:16px;">✧</span> <span style="font-weight:600;color:#4338ca;font-size:13px;">Digital Signature Block</span><br><span style="color:#6b7280;font-size:10px;">Placeholder: signature certificate will appear here when exported</span></div>');
  };

  const showSecureExportModal = () => {
    if (!currentDoc) return;
    setSecurePassword('');
    setSecurePasswordConfirm('');
    setLastExportHash('');
    setLastExportFilename('');
    setShowSecureExport(true);
  };

  const doSecureExport = async () => {
    if (!currentDoc) return;
    if (!securePassword) { showError('Password is required'); return; }
    if (securePassword !== securePasswordConfirm) { showError('Passwords do not match'); return; }
    if (securePassword.length < 4) { showError('Password must be at least 4 characters'); return; }
    setExportingSecure(true);
    try {
      const r = await authFetch(`/api/docsign/documents/${currentDoc.id}/export-secure`, {
        method: 'POST',
        body: JSON.stringify({ password: securePassword }),
      });
      if (r.ok) {
        const data = await r.json();
        setLastExportHash(data.snsxHash);
        setLastExportFilename(data.filename);
        triggerDownload(data.encryptedData, data.filename);
        showSuccess(`"${data.filename}" downloaded`);
        await loadAll();
      } else { const e = await r.json(); showError(e.error || 'Secure export failed'); }
    } catch { showError('Cannot connect'); }
    setExportingSecure(false);
  };

  const decryptByHash = async () => {
    if (!hashInput.trim()) { showError('Enter an SNSX hash'); return; }
    setLoading(true);
    try {
      const r = await fetch(`/api/docsign/secure-document/${hashInput.trim()}`, {
        headers: { ...authHeaders() },
      });
      if (r.ok) {
        const data = await r.json();
        setVerifyResult(data);
        if (data.document?.content) {
          const styledHTML = wrapInPreviewHTML(data.document.content, data.document);
          setViewerHTML(styledHTML);
        }
                                        
        const pR = await fetch(`/api/docsign/documents/${data.document.documentId}/can-download-pdf`);
        if (pR.ok) { const pData = await pR.json(); setPdfAllowed(pData.allowed); }
        else setPdfAllowed(false);
        showSuccess('Document loaded via SNSX hash');
      } else { const e = await r.json(); showError(e.error || 'Document not found'); }
    } catch { showError('Cannot connect'); }
    setLoading(false);
  };

  const loadActivities = async () => {
    setLoadingActivities(true);
    try {
      const r = await authFetch('/api/docsign/activities');
      if (r.ok) setActivities(await r.json());
      else showError('Failed to load activities');
    } catch { showError('Cannot connect'); }
    setLoadingActivities(false);
  };

  const togglePdfPermission = async (docId: string, enabled: boolean) => {
    try {
      const r = await authFetch(`/api/docsign/documents/${docId}/pdf-permission`, {
        method: 'PUT',
        body: JSON.stringify({ enabled }),
      });
      if (r.ok) {
        const data = await r.json();
        setPdfAllowed(data.allowPdfDownload);
        showSuccess(enabled ? 'PDF download enabled' : 'PDF download disabled');
      } else { showError('Failed to update permission'); }
    } catch { showError('Cannot connect'); }
  };

  const downloadNormalPDF = async (docId: string, docName: string) => {
    try {
      const r = await authFetch(`/api/docsign/documents/${docId}/export-pdf`, { method: 'POST' });
      if (!r.ok) { showError('PDF download failed'); return; }
      const blob = await r.blob();
      triggerDownload(blob, `${docName.replace(/[^a-zA-Z0-9_\- ]/g, '')}.pdf`);
      showSuccess('PDF downloaded');
    } catch { showError('Cannot connect'); }
  };

  const wrapInPreviewHTML = (content: string, doc: any): string => {
    const date = doc.exportedAt ? new Date(doc.exportedAt).toLocaleDateString('en-US', { year:'numeric', month:'long', day:'numeric' }) : '';
    const signedDate = doc.signedAt ? new Date(doc.signedAt).toLocaleString('en-US', { year:'numeric', month:'long', day:'numeric', hour:'2-digit', minute:'2-digit' }) : '';
    const hashShort = doc.documentHash ? `${doc.documentHash.slice(0, 16)}…${doc.documentHash.slice(-16)}` : '';
    const idShort = doc.documentId ? `${doc.documentId.slice(0, 24)}…` : '';

    const statusBadge = doc.signed
      ? '<span style="display:inline-flex;align-items:center;gap:6px;background:#059673;color:#fff;font-size:10px;font-weight:600;padding:4px 10px;border-radius:4px;letter-spacing:0.5px;text-transform:uppercase;">✓ Digitally Signed &amp; Certified</span>'
      : '<span style="display:inline-flex;align-items:center;gap:6px;background:#6b7280;color:#fff;font-size:10px;font-weight:600;padding:4px 10px;border-radius:4px;letter-spacing:0.5px;text-transform:uppercase;">● Draft — Not Signed</span>';

    const signatureBlockHTML = `<div class="signature-block">
      <div class="sig-header">
        <span class="sig-icon">◈</span>
        <span class="sig-title">Digital Signature Certificate</span>
      </div>
      ${doc.signed
        ? `<div class="sig-seal">
             <div class="sig-seal-badge">✓ SIGNED &amp; SEALED</div>
             <div class="sig-seal-date">${signedDate}</div>
           </div>
           <div class="sig-details">
             <div class="sig-row">
               <span class="sig-label">Signed At</span>
               <span class="sig-value">${signedDate}</span>
             </div>
             <div class="sig-row">
               <span class="sig-label">Ed25519 Key Fingerprint</span>
               <span class="sig-value mono">${doc.keyFingerprint || '—'}</span>
             </div>
             <div class="sig-row">
               <span class="sig-label">Document ID</span>
               <span class="sig-value mono small">${idShort}</span>
             </div>
             <div class="sig-row sig-row-full">
               <span class="sig-label">Document Hash (SHA-256)</span>
               <span class="sig-value mono small">${hashShort || '—'}</span>
             </div>
             ${doc.signatureHex ? `<div class="sig-row sig-row-full">
               <span class="sig-label">Ed25519 Digital Signature</span>
               <span class="sig-value mono tiny">${doc.signatureHex.slice(0, 64)}…</span>
             </div>` : ''}
           </div>
           <div class="sig-footer">
             <span class="sig-check">✓</span> This document was digitally signed using <strong>Ed25519 asymmetric cryptography</strong>. Any modification after signing invalidates the signature. Verify authenticity at your SNSX dashboard.
           </div>`
        : `<div class="sig-unsigned">
             <div class="sig-stamp-unsigned">○ NOT SIGNED</div>
             <p style="font-size:12px;color:#6b7280;margin-top:8px;line-height:1.5;">This document has not been digitally signed and may not be authenticated. The author has not applied a cryptographic signature.</p>
           </div>`
      }
    </div>`;

    const contentWithSig = content.includes('<!--SIGNATURE_BLOCK-->')
      ? content.replace(/<div[^>]*contenteditable="false"[^>]*>[\s\S]*?<!--SIGNATURE_BLOCK-->[\s\S]*?<\/div>/gi, signatureBlockHTML)
          .replace('<!--SIGNATURE_BLOCK-->', signatureBlockHTML)
      : content + signatureBlockHTML;

    const snsxBadge = doc.identityToken
      ? `<div class="snsx-badge">
          <div class="snsx-badge-inner">
            <span class="snsx-icon">◈</span>
            <div>
              <div class="snsx-title">SNSX Certified Document</div>
              <div class="snsx-subtitle">Protected by AES-256-GCM · Ed25519 · SNSX Identity v3</div>
            </div>
          </div>
          <div class="snsx-id-block">
            <div class="snsx-id-label">SNSX-ID</div>
            <div class="snsx-id-value">${doc.identityToken.slice(0, 16)}…</div>
          </div>
        </div>`
      : '';

    return `<!DOCTYPE html>
<html>
<head>${doc.identityToken ? `\n<meta name="snsx-identity" content="${doc.identityToken}">` : ''}
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>${doc.documentName || 'Document'} — SNSX DocSign</title>
<style>
  @page { size: A4; margin: 0; }
  * { margin:0; padding:0; box-sizing:border-box; -webkit-user-select:none !important; -moz-user-select:none !important; -ms-user-select:none !important; user-select:none !important; -webkit-touch-callout:none !important; }
  body { font-family:'Segoe UI','Helvetica Neue',Arial,sans-serif; background:#f3f4f6; color:#1f2937; line-height:1.6; }
  .page { max-width:210mm; margin:0 auto; background:#fff; min-height:297mm; box-shadow:0 4px 24px rgba(0,0,0,0.08); position:relative; overflow:hidden; }
  .header { padding:32px 40px 24px; border-bottom:3px solid #4f46e5; display:flex; justify-content:space-between; align-items:flex-start; }
  .header-left h1 { font-size:20px; font-weight:700; color:#111827; margin:0 0 4px; }
  .header-left .subtitle { font-size:11px; color:#6b7280; }
  .header-right { text-align:right; }
  .content { padding:32px 40px; min-height:400px; font-size:12.5px; }
  .content h1,.content h2,.content h3 { margin:20px 0 8px; color:#111827; }
  .content h1 { font-size:22px; }
  .content h2 { font-size:18px; }
  .content h3 { font-size:15px; }
  .content p { margin:0 0 10px; }
  .content ul,.content ol { margin:0 0 10px 20px; }
  .content li { margin-bottom:4px; }
  .content pre { background:#f3f4f6; padding:12px; border-radius:6px; font-size:11px; overflow-x:auto; margin:0 0 10px; font-family:'Courier New',monospace; }
  .content blockquote { border-left:3px solid #4f46e5; padding:8px 16px; margin:0 0 10px; color:#4b5563; background:#f9fafb; border-radius:0 6px 6px 0; }
  .content img { max-width:100%; border-radius:6px; margin:8px 0; }
  /* Signature Certificate Block */
  .signature-block { margin-top:40px; padding:28px 36px; background:linear-gradient(135deg,#eef2ff 0%,#f5f3ff 100%); border-top:2px solid #c7d2fe; border-radius:0 0 8px 8px; }
  .sig-header { display:flex; align-items:center; gap:10px; margin-bottom:16px; }
  .sig-icon { font-size:20px; color:#4338ca; }
  .sig-title { font-size:14px; font-weight:700; color:#4338ca; letter-spacing:0.3px; }
  .sig-seal { display:flex; align-items:center; gap:12px; margin-bottom:16px; }
  .sig-seal-badge { display:inline-flex; align-items:center; gap:6px; background:#059669; color:#fff; font-size:11px; font-weight:700; padding:6px 14px; border-radius:6px; letter-spacing:0.5px; }
  .sig-seal-date { font-size:11px; color:#4b5563; }
  .sig-details { display:grid; grid-template-columns:1fr 1fr; gap:8px 24px; font-size:11px; color:#4b5563; }
  .sig-row { display:flex; flex-direction:column; gap:1px; }
  .sig-row-full { grid-column:1/3; }
  .sig-label { font-size:9px; color:#6b7280; text-transform:uppercase; letter-spacing:0.3px; }
  .sig-value { font-size:11px; color:#1f2937; }
  .sig-value.mono { font-family:'Courier New',monospace; }
  .sig-value.small { font-size:10px; }
  .sig-value.tiny { font-size:8px; word-break:break-all; }
  .sig-footer { margin-top:16px; padding:10px 14px; background:#fff; border:1px solid #c7d2fe; border-radius:6px; font-size:10px; color:#4b5563; display:flex; align-items:center; gap:8px; }
  .sig-check { display:inline-flex; align-items:center; justify-content:center; width:18px; height:18px; background:#059669; color:#fff; border-radius:50%; font-size:10px; font-weight:700; flex-shrink:0; }
  .sig-unsigned { text-align:center; padding:16px; }
  .sig-stamp-unsigned { display:inline-block; background:#9ca3af; color:#fff; font-size:12px; font-weight:700; padding:6px 20px; border-radius:6px; letter-spacing:0.5px; }
  /* SNSX Badge */
  .snsx-badge { margin:24px 40px 0; padding:16px 20px; background:linear-gradient(135deg,#0f172a 0%,#1e1b4b 100%); border-top:3px solid #4f46e5; border-radius:0 0 8px 8px; display:flex; align-items:center; justify-content:space-between; }
  .snsx-badge-inner { display:flex; align-items:center; gap:10px; }
  .snsx-icon { font-size:18px; color:#818cf8; }
  .snsx-title { font-size:11px; font-weight:700; color:#e0e7ff; letter-spacing:1px; text-transform:uppercase; }
  .snsx-subtitle { font-size:8px; color:#6b7280; margin-top:1px; }
  .snsx-id-block { text-align:right; }
  .snsx-id-label { font-size:8px; color:#4f46e5; font-weight:700; letter-spacing:0.5px; }
  .snsx-id-value { font-size:8px; color:#3730a3; font-family:'Courier New',monospace; }
  /* Footer */
  .footer { padding:16px 40px; border-top:1px solid #e5e7eb; display:flex; justify-content:space-between; align-items:center; font-size:9px; color:#9ca3af; }
  .footer strong { color:#6b7280; }
  /* Anti-screenshot watermark */
  .watermark { position:fixed; top:0; left:0; right:0; bottom:0; display:flex; align-items:center; justify-content:center; pointer-events:none; z-index:9999; }
  .watermark span { font-size:48px; font-weight:900; color:rgba(79,70,229,0.04); white-space:nowrap; letter-spacing:16px; transform:rotate(-30deg); }
  .secure-overlay { position:fixed; top:0; left:0; right:0; bottom:0; background:repeating-linear-gradient(0deg,transparent,transparent 40px,rgba(79,70,229,0.008) 40px,rgba(79,70,229,0.008) 41px); pointer-events:none; z-index:9998; }
  @media print { body { background:#fff; } .page { box-shadow:none; } }
</style>
<script>
document.addEventListener('contextmenu',function(e){e.preventDefault();return false;});
document.addEventListener('copy',function(e){e.preventDefault();return false;});
document.addEventListener('cut',function(e){e.preventDefault();return false;});
document.addEventListener('paste',function(e){e.preventDefault();return false;});
document.addEventListener('keydown',function(e){
  if(e.ctrlKey||e.metaKey){if([67,86,88,80,83,65].includes(e.keyCode)){e.preventDefault();return false;}}
  if(e.key==='PrintScreen'||(e.ctrlKey&&e.key==='p')||(e.metaKey&&e.key==='p')){e.preventDefault();return false;}
});
document.addEventListener('selectstart',function(e){e.preventDefault();return false;});
</script>
</head>
<body>
<div class="secure-overlay"></div>
<div class="watermark"><span>${doc.signed ? 'SIGNED • CERTIFIED • CONFIDENTIAL' : 'DRAFT • CONFIDENTIAL'}</span></div>
<div class="page">
  <div class="header">
    <div class="header-left">
      <h1>${doc.documentName || 'Untitled Document'}</h1>
      <div class="subtitle">SNSX Secure Document · ${date} · ID: ${idShort}</div>
    </div>
    <div class="header-right">${statusBadge}</div>
  </div>
  <div class="content">${contentWithSig}</div>
  ${snsxBadge}
  <div class="footer">
    <span>Decrypted via <strong>SNSX DocSign</strong> Secure Viewer v1.0</span>
    <span>${date}</span>
  </div>
</div>
</body>
</html>`;
  };

  if (view === 'editor') {
    return (
      <div className="space-y-4">
        {error && (
          <div className="p-3 rounded text-xs bg-red-500/10 border border-red-500/20 text-red-400 flex items-center gap-2">
            <XCircle size={14} /> {error}
          </div>
        )}
        {successMsg && (
          <div className="p-3 rounded text-xs bg-green-500/10 border border-green-500/20 text-green-400 flex items-center gap-2">
            <CheckCircle size={14} /> {successMsg}
          </div>
        )}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => setView('list')} className="text-gray-500 hover:text-white"><ArrowLeft size={18} /></button>
            <Pen className="text-blue-400" size={22} />
            <h2 className="text-lg font-semibold text-white">{currentDoc ? 'Edit Document' : 'New Document'}</h2>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setView('list')} className="snsx-button text-[11px] px-3 py-1.5 bg-gray-700/30 text-gray-300 hover:bg-gray-700/50">Cancel</button>
            <button onClick={saveDocument} disabled={saving} className="snsx-button snsx-button-primary text-[11px] px-3 py-1.5">
              <Save size={12} /> {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>

        {/* Document Name */}
        <input className="snsx-input w-full p-2 text-sm" value={docName} onChange={e => setDocName(e.target.value)} placeholder="Document name..." />

        {/* Formatting Toolbar */}
        <div className="flex flex-wrap items-center gap-1 p-2 bg-gray-800/40 border border-gray-700/40 rounded-t-lg">
          <button onClick={() => execCmd('bold')} className="toolbar-btn" title="Bold"><Bold size={14} /></button>
          <button onClick={() => execCmd('italic')} className="toolbar-btn" title="Italic"><Italic size={14} /></button>
          <button onClick={() => execCmd('underline')} className="toolbar-btn" title="Underline"><Underline size={14} /></button>
          <span className="w-px h-4 bg-gray-700 mx-1" />
          <button onClick={() => execCmd('insertUnorderedList')} className="toolbar-btn" title="List"><List size={14} /></button>
          <button onClick={() => execCmd('justifyLeft')} className="toolbar-btn" title="Align Left"><AlignLeft size={14} /></button>
          <button onClick={() => execCmd('justifyCenter')} className="toolbar-btn" title="Align Center"><AlignCenter size={14} /></button>
          <button onClick={() => execCmd('justifyRight')} className="toolbar-btn" title="Align Right"><AlignRight size={14} /></button>
          <span className="w-px h-4 bg-gray-700 mx-1" />
          <select onChange={e => execCmd('fontSize', e.target.value)} className="bg-gray-800 text-xs text-gray-300 border border-gray-700 rounded px-1 py-0.5" title="Font Size">
            <option value="3">Normal</option><option value="4">Large</option><option value="5">X-Large</option><option value="1">Small</option>
          </select>
          <select onChange={e => execCmd('formatBlock', e.target.value)} className="bg-gray-800 text-xs text-gray-300 border border-gray-700 rounded px-1 py-0.5" title="Block">
            <option value="<p>">Paragraph</option><option value="<h1>">Heading 1</option>
            <option value="<h2>">Heading 2</option><option value="<h3>">Heading 3</option>
            <option value="<pre>">Code Block</option>
          </select>
          <span className="w-px h-4 bg-gray-700 mx-1" />
          <button onClick={insertSignaturePlaceholder} className="toolbar-btn text-indigo-400 hover:text-indigo-300" title="Insert Signature Block">
            <FileSignature size={14} />
            <span className="text-[9px] ml-1">Sign Block</span>
          </button>
        </div>

        {/* Editor - Professional Paper Layout */}
        <div className="border border-gray-700/40 rounded-lg overflow-hidden bg-gray-800/20">
          <div className="bg-gray-800/60 px-4 py-2 text-[10px] text-gray-500 flex items-center justify-between border-b border-gray-700/40">
            <div className="flex items-center gap-3">
              <span className="text-gray-400 font-medium">{docName || 'Untitled Document'}</span>
              {currentDoc?.signed && <span className="text-[9px] bg-green-500/10 text-green-400 px-1.5 py-0.5 rounded">Signed</span>}
            </div>
            <span className="font-mono text-[9px]">{currentDoc?.id ? currentDoc.id.slice(0, 16)+'…' : 'New Document'}</span>
          </div>
          <div className="flex justify-center p-6 bg-gray-900/80" style={{background: 'linear-gradient(135deg, #111827 0%, #0f172a 100%)'}}>
            <div className="bg-white rounded shadow-lg" style={{width: '210mm', minHeight: '297mm', padding: '28mm 25mm'}}>
              <div
                ref={editorRef}
                className="w-full min-h-[241mm] text-sm text-gray-800 leading-relaxed focus:outline-none"
                style={{fontFamily: '"Segoe UI", "Helvetica Neue", Arial, sans-serif', fontSize: '12.5px', lineHeight: '1.7'}}
                contentEditable
                suppressContentEditableWarning
                onInput={updateWordCount}
              />
            </div>
          </div>
          <div className="bg-gray-800/40 px-4 py-1.5 text-[9px] text-gray-600 flex items-center justify-between border-t border-gray-700/40">
            <span>SNSX DocSign Editor</span>
            <span>Words: <span ref={wordCountRef}>0</span></span>
          </div>
        </div>

        {/* Signing Section */}
        <div className="snsx-card p-4">
          <h3 className="text-sm font-medium text-white mb-2 flex items-center gap-2">
            <FileSignature size={14} className="text-indigo-400" />
            Sign this Document
            {currentDoc?.signed && <span className="text-[10px] text-green-400 bg-green-500/10 px-2 py-0.5 rounded">Signed</span>}
          </h3>
          <div className="flex items-center gap-2">
            <select
              value={selectedKeyId}
              onChange={e => setSelectedKeyId(e.target.value)}
              className="snsx-input flex-1 p-1.5 text-xs"
            >
              <option value="">— Select signing key —</option>
              {keys.map((k: any) => (
                <option key={k.id} value={k.id}>{k.name} (FP: {k.fingerprint})</option>
              ))}
            </select>
            <button onClick={signCurrentDoc} disabled={loading || !selectedKeyId || !currentDoc || currentDoc?.signed}
              className="snsx-button snsx-button-primary text-[11px] px-3 py-1.5">
              <FileSignature size={12} /> Sign
            </button>
            <button onClick={showSecureExportModal} disabled={loading || !currentDoc}
              className="snsx-button text-[11px] px-3 py-1.5 bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30 border border-emerald-600/30">
              <Lock size={12} /> Secure Export
            </button>
          </div>
        </div>

        {/* ─── Secure Export Modal ─── */}
        {showSecureExport && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={() => setShowSecureExport(false)}>
            <div className="bg-gray-900 border border-gray-700 rounded-xl p-6 w-full max-w-md shadow-2xl" onClick={e => e.stopPropagation()}>
              <div className="flex items-center gap-2 mb-4">
                <Lock size={18} className="text-emerald-400" />
                <h3 className="text-base font-semibold text-white">Secure Export</h3>
              </div>

              {lastExportHash ? (
                <div className="space-y-3">
                  <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-center">
                    <CheckCircle size={24} className="mx-auto mb-2 text-emerald-400" />
                    <p className="text-xs text-emerald-400 font-medium">Secure file exported successfully!</p>
                    <p className="text-[9px] text-gray-500 mt-1">Downloaded as <strong className="text-gray-300">{lastExportFilename}</strong></p>
                  </div>
                  <div className="p-3 bg-gray-800/40 rounded-lg">
                    <label className="text-[9px] text-gray-500 uppercase block mb-1">SNSX Document Hash (share to allow viewing)</label>
                    <div className="flex items-center gap-1">
                      <input readOnly value={lastExportHash} className="snsx-input w-full p-1.5 text-[10px] font-mono bg-gray-800" />
                      <button onClick={() => { copy('hash', lastExportHash); }} className="p-1.5 text-gray-500 hover:text-white">
                        {copied === 'hash' ? <Check size={14} /> : <Copy size={14} />}
                      </button>
                    </div>
                    <p className="text-[8px] text-gray-600 mt-1">Anyone with this hash can view the document. Share it to grant access.</p>
                  </div>
                  <button onClick={() => setShowSecureExport(false)} className="snsx-button snsx-button-primary text-xs px-4 py-2 w-full justify-center">
                    Done
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-[11px] text-gray-400">Set a password to encrypt the document. This file will be <strong className="text-gray-200">AES-256-GCM</strong> encrypted and can only be decrypted through the SNSX system.</p>
                  <div>
                    <label className="text-[10px] text-gray-500 uppercase">Password *</label>
                    <input type="password" value={securePassword} onChange={e => setSecurePassword(e.target.value)}
                      className="snsx-input w-full p-1.5 text-xs mt-0.5" placeholder="Enter encryption password" />
                  </div>
                  <div>
                    <label className="text-[10px] text-gray-500 uppercase">Confirm Password *</label>
                    <input type="password" value={securePasswordConfirm} onChange={e => setSecurePasswordConfirm(e.target.value)}
                      className="snsx-input w-full p-1.5 text-xs mt-0.5" placeholder="Confirm password" />
                  </div>
                  <div className="flex gap-2 pt-1">
                    <button onClick={() => setShowSecureExport(false)} className="snsx-button text-xs px-4 py-2 flex-1 bg-gray-700/30 text-gray-300 hover:bg-gray-700/50">
                      Cancel
                    </button>
                    <button onClick={doSecureExport} disabled={exportingSecure}
                      className="snsx-button snsx-button-primary text-xs px-4 py-2 flex-1 justify-center">
                      {exportingSecure ? <span className="flex items-center gap-2"><Clock size={12} className="animate-spin" /> Exporting...</span> : 'Export Secure PDF'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (view === 'detail' && detailDoc) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <button onClick={() => setView('list')} className="text-gray-500 hover:text-white"><ArrowLeft size={18} /></button>
          <Eye className="text-blue-400" size={22} />
          <h2 className="text-lg font-semibold text-white">{detailDoc.name}</h2>
          <span className={`text-[10px] px-2 py-0.5 rounded ${detailDoc.status === 'exported' ? 'bg-emerald-500/10 text-emerald-400' : detailDoc.signed ? 'bg-indigo-500/10 text-indigo-400' : 'bg-gray-500/10 text-gray-400'}`}>
            {detailDoc.status}
          </span>
        </div>

        {/* Document Info */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="snsx-card p-3"><div className="text-lg font-bold text-white">{trackingData?.opens || 0}</div><div className="text-[9px] text-gray-500 uppercase">PDF Opens</div></div>
          <div className="snsx-card p-3"><div className="text-lg font-bold text-white">{trackingData?.tracking?.length || 0}</div><div className="text-[9px] text-gray-500 uppercase">Total Events</div></div>
          <div className="snsx-card p-3"><div className="text-sm text-gray-400">{detailDoc.createdAt ? new Date(detailDoc.createdAt).toLocaleDateString() : '—'}</div><div className="text-[9px] text-gray-500 uppercase">Created</div></div>
          <div className="snsx-card p-3"><div className="text-sm text-gray-400">{trackingData?.lastOpen ? new Date(trackingData.lastOpen).toLocaleString() : 'Never'}</div><div className="text-[9px] text-gray-500 uppercase">Last Opened</div></div>
        </div>

        {/* Content Preview */}
        <div className="snsx-card p-4">
          <h3 className="text-sm font-medium text-white mb-2">Document Preview</h3>
          <div className="p-3 bg-gray-900/50 rounded text-xs text-gray-400 max-h-40 overflow-y-auto" dangerouslySetInnerHTML={{ __html: detailDoc.content }} />
        </div>

        {/* Signature Info */}
        {detailDoc.signed && (
          <div className="snsx-card p-4">
            <h3 className="text-sm font-medium text-white mb-2 flex items-center gap-2"><CheckCircle size={14} className="text-green-400" /> Signature Details</h3>
            <div className="space-y-1 text-xs text-gray-400">
              <div className="flex justify-between"><span>Signed At:</span><span className="text-gray-300">{detailDoc.signedAt}</span></div>
              <div className="flex justify-between"><span>Key Fingerprint:</span><span className="text-gray-300 font-mono">{detailDoc.keyFingerprint}</span></div>
              <div className="flex justify-between"><span>Document Hash:</span><span className="text-gray-300 font-mono text-[10px]">{detailDoc.documentHash}</span></div>
            </div>
          </div>
        )}

        {/* PDF Download Permission */}
        <div className="snsx-card p-4">
          <h3 className="text-sm font-medium text-white mb-2 flex items-center gap-2"><Printer size={14} className="text-indigo-400" /> PDF Download Permission</h3>
          <div className="flex items-center justify-between">
            <div className="text-[10px] text-gray-400">Allow anyone who decrypts this document to download a standard PDF copy.</div>
            <button
              onClick={() => togglePdfPermission(detailDoc.id, !pdfAllowed)}
              className={`relative w-10 h-5 rounded-full transition-colors ${pdfAllowed ? 'bg-emerald-500' : 'bg-gray-700'}`}
            >
              <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all ${pdfAllowed ? 'left-5' : 'left-0.5'}`} />
            </button>
          </div>
        </div>

        {/* Activity Timeline */}
        <div className="snsx-card p-4">
          <h3 className="text-sm font-medium text-white mb-3 flex items-center gap-2"><History size={14} className="text-blue-400" /> Activity Timeline</h3>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {trackingData?.tracking?.length > 0 ? trackingData.tracking.map((t: any) => (
              <div key={t.id} className="flex items-start gap-3 p-2 bg-gray-800/20 rounded">
                <div className={`p-1.5 rounded-full ${t.action === 'pdf_opened' ? 'bg-red-500/10' : t.action === 'signed' ? 'bg-green-500/10' : t.action === 'exported' ? 'bg-blue-500/10' : 'bg-gray-500/10'}`}>
                  {t.action === 'pdf_opened' ? <Eye size={10} className="text-red-400" /> :
                   t.action === 'signed' ? <CheckCircle size={10} className="text-green-400" /> :
                   t.action === 'exported' ? <Download size={10} className="text-blue-400" /> :
                   <Clock size={10} className="text-gray-400" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between">
                    <span className="text-xs text-white capitalize">{t.action.replace('_', ' ')}</span>
                    <span className="text-[9px] text-gray-600">{new Date(t.timestamp).toLocaleString()}</span>
                  </div>
                  <div className="text-[9px] text-gray-600 truncate mt-0.5">
                    {t.userAgent.slice(0, 80)} | IP: {t.ip} | FP: {t.deviceFingerprint}
                  </div>
                  {t.details && <div className="text-[9px] text-gray-500 mt-0.5">{t.details}</div>}
                </div>
              </div>
            )) : <p className="text-xs text-gray-600">No activity recorded yet</p>}
          </div>
        </div>

        <button onClick={() => setView('list')} className="snsx-button text-xs px-4 py-2 bg-gray-700/30 text-gray-300 hover:bg-gray-700/50">
          <ArrowLeft size={12} /> Back to Documents
        </button>
      </div>
    );
  }

  if (view === 'upload') {
    return (
      <div className="space-y-4 max-w-4xl">
        <div className="flex items-center gap-3">
          <button onClick={() => setView('list')} className="text-gray-500 hover:text-white"><ArrowLeft size={18} /></button>
          <Upload className="text-blue-400" size={22} />
          <h2 className="text-lg font-semibold text-white">Open & Decrypt Document</h2>
        </div>

        {/* Upload Section */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          <div className="lg:col-span-2 snsx-card p-4">
            {/* Tab switcher */}
            <div className="flex mb-3 bg-gray-800/40 rounded-lg p-0.5">
              <button onClick={() => setDecryptMode('file')}
                className={`flex-1 text-[10px] py-1.5 rounded-md font-medium transition-colors ${decryptMode === 'file' ? 'bg-gray-700 text-white' : 'text-gray-500 hover:text-gray-300'}`}>
                <FileUp size={12} className="inline mr-1" />Upload File
              </button>
              <button onClick={() => setDecryptMode('hash')}
                className={`flex-1 text-[10px] py-1.5 rounded-md font-medium transition-colors ${decryptMode === 'hash' ? 'bg-gray-700 text-white' : 'text-gray-500 hover:text-gray-300'}`}>
                <Search size={12} className="inline mr-1" />SNSX Hash
              </button>
            </div>

            {decryptMode === 'file' ? (
              <div className="space-y-3">
                <h3 className="text-sm font-medium text-white flex items-center gap-2">
                  <Lock size={14} className="text-blue-400" /> Decrypt .snsxpdf File
                </h3>
                <div className="border-2 border-dashed border-gray-700/40 rounded-lg p-6 text-center hover:border-blue-500/40 transition-colors">
                  <input type="file" accept=".snsxpdf,.snsxdoc,.txt" onChange={handleFileSelect} className="hidden" id="snsxdoc-upload" />
                  <label htmlFor="snsxdoc-upload" className="cursor-pointer block">
                    <FileUp size={32} className="mx-auto mb-2 text-gray-600" />
                    <p className="text-xs text-gray-500">Drop your <strong className="text-gray-400">.snsxpdf</strong> file here or click to browse</p>
                    <p className="text-[9px] text-gray-700 mt-1">Encrypted SNSX Secure Document format</p>
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-px flex-1 bg-gray-700/40" />
                  <span className="text-[9px] text-gray-600">OR PASTE</span>
                  <span className="h-px flex-1 bg-gray-700/40" />
                </div>
                <textarea
                  className="snsx-input w-full p-2 text-xs font-mono h-20"
                  value={uploadPackage}
                  onChange={e => { setUploadPackage(e.target.value); setUploadMethod('paste'); }}
                  placeholder="Paste encrypted data (snsxpdf:v1:...)"
                />
                <div>
                  <label className="text-[10px] text-gray-500 uppercase flex items-center gap-1">
                    <Lock size={10} /> Document Password <span className="text-red-400">*</span>
                  </label>
                  <input
                    className="snsx-input w-full p-1.5 text-xs mt-1"
                    value={uploadPassword}
                    onChange={e => setUploadPassword(e.target.value)}
                    placeholder="Enter decryption password..."
                    type="password"
                  />
                </div>
                <button onClick={runVerify} disabled={loading || !uploadPackage || !uploadPassword}
                  className="snsx-button snsx-button-primary text-xs px-4 py-2 w-full justify-center">
                  {loading ? <span className="flex items-center gap-2"><Clock size={12} className="animate-spin" /> Decrypting...</span>
                    : <span className="flex items-center gap-2"><Unlock size={12} /> Decrypt & Open</span>}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <h3 className="text-sm font-medium text-white flex items-center gap-2">
                  <Search size={14} className="text-purple-400" /> View by SNSX Hash
                </h3>
                <p className="text-[10px] text-gray-500">Enter the unique SNSX document hash to view the document. No password needed.</p>
                <div>
                  <label className="text-[10px] text-gray-500 uppercase">SNSX Document Hash</label>
                  <input
                    className="snsx-input w-full p-1.5 text-xs font-mono mt-0.5"
                    value={hashInput}
                    onChange={e => setHashInput(e.target.value)}
                    placeholder="Enter SNSX hash (64 hex characters)..."
                  />
                </div>
                <button onClick={decryptByHash} disabled={loading || !hashInput.trim()}
                  className="snsx-button snsx-button-primary text-xs px-4 py-2 w-full justify-center">
                  {loading ? <span className="flex items-center gap-2"><Clock size={12} className="animate-spin" /> Loading...</span>
                    : <span className="flex items-center gap-2"><Eye size={12} /> View Document</span>}
                </button>
              </div>
            )}
          </div>

          {/* Preview Section */}
          <div className="lg:col-span-3">
            {verifyResult?.document ? (
              <div className="snsx-card p-0 overflow-hidden">
                {/* Toolbar */}
                <div className="flex items-center justify-between px-3 py-2 bg-gray-800/60 border-b border-gray-700/40">
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle size={13} className="text-green-400 shrink-0" />
                    <span className="text-xs text-white truncate">{verifyResult.document.documentName}</span>
                    {verifyResult.document.signed && (
                      <span className="text-[9px] bg-indigo-500/10 text-indigo-400 px-1.5 py-0.5 rounded shrink-0">Signed</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {pdfAllowed ? (
                      <button onClick={() => downloadNormalPDF(verifyResult.document.documentId, verifyResult.document.documentName)}
                        className="p-1.5 text-gray-500 hover:text-indigo-400" title="Download PDF (authorized)">
                        <Printer size={11} />
                      </button>
                    ) : (
                      <span className="p-1.5 text-gray-600 cursor-not-allowed" title="PDF download not allowed by document author">
                        <Printer size={11} />
                      </span>
                    )}
                    <button onClick={() => {
                      const printWin = window.open('', '_blank');
                      if (printWin) { printWin.document.write(viewerHTML); printWin.document.close(); printWin.print(); }
                      else showError('Pop-up blocked');
                    }} className="p-1.5 text-gray-500 hover:text-indigo-400" title="Print">
                      <Printer size={11} />
                    </button>
                    <button onClick={openSecureViewer}
                      className="p-1.5 text-gray-500 hover:text-green-400" title="Open Secure Viewer">
                      <Maximize2 size={11} />
                    </button>
                  </div>
                </div>
                {/* Iframe PDF-like Preview — full A4 height */}
                <div className="bg-gray-900/80 flex justify-center p-4" style={{ minHeight: 400 }}>
                  <div className="bg-white rounded shadow-lg overflow-hidden" style={{ width: '100%', maxWidth: 800 }}>
                    <iframe
                      ref={viewerRef}
                      srcDoc={viewerHTML}
                      className="w-full border-0"
                      style={{ height: 1200, pointerEvents: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}
                      title="Document Preview"
                      sandbox="allow-scripts"
                    />
                  </div>
                </div>
                {/* Document Security & Signature Details — Bottom Section */}
                <div className="border-t border-gray-700/40">
                  {/* SNSX Identity */}
                  <div className={`px-3 py-2 flex items-center gap-2 ${verifyResult.identityVerified ? 'bg-emerald-500/5' : 'bg-red-500/5'}`}>
                    {verifyResult.identityVerified ? (
                      <>
                        <Shield size={12} className="text-emerald-400 shrink-0" />
                        <span className="text-[10px] text-emerald-400 font-medium">SNSX Identity Verified</span>
                        <span className="text-[8px] text-emerald-600/60 ml-auto">Genuine SNSX DocSign document</span>
                      </>
                    ) : (
                      <>
                        <AlertCircle size={12} className="text-red-400 shrink-0" />
                        <span className="text-[10px] text-red-400 font-medium">SNSX Identity Unverified</span>
                        <span className="text-[8px] text-red-600/60 ml-auto">Document may not be authentic</span>
                      </>
                    )}
                  </div>
                  {/* Signature Details */}
                  {verifyResult.document.signed && (
                    <div className="px-3 py-2 bg-indigo-500/5 border-t border-indigo-500/10">
                      <div className="flex items-center gap-2 text-[10px] text-indigo-400 mb-1.5">
                        <Lock size={11} /> <span className="font-semibold">Ed25519 Digital Signature</span>
                      </div>
                      <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-[9px]">
                        <div><span className="text-gray-600">Signed At</span><br /><span className="text-gray-300">{verifyResult.document.signedAt}</span></div>
                        <div><span className="text-gray-600">Key FP</span><br /><span className="text-gray-300 font-mono">{verifyResult.document.keyFingerprint}</span></div>
                        <div className="col-span-2"><span className="text-gray-600">SHA-256 Hash</span><br /><span className="text-gray-300 font-mono break-all text-[8px]">{verifyResult.document.documentHash}</span></div>
                      </div>
                    </div>
                  )}
                  {!verifyResult.document.signed && (
                    <div className="px-3 py-2 bg-gray-800/30 border-t border-gray-700/40">
                      <div className="flex items-center gap-2 text-[10px] text-gray-500">
                        <AlertCircle size={10} /> This document has not been digitally signed
                      </div>
                    </div>
                  )}
                  {/* Tracking ID */}
                  {verifyResult.trackingId && (
                    <div className="px-3 py-1 bg-gray-800/20 border-t border-gray-700/30 text-[8px] text-gray-600 font-mono">
                      Tracking: {verifyResult.trackingId}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="snsx-card p-8 text-center">
                <ShieldAlert size={40} className="mx-auto mb-3 text-gray-700" />
                <h3 className="text-sm font-medium text-gray-500 mb-1">No Document Loaded</h3>
                <p className="text-[10px] text-gray-700 max-w-xs mx-auto">
                  Upload a <strong>.snsxdoc</strong> file or paste the encrypted package hex, then click <strong>Decrypt &amp; Open</strong>.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Anti-screenshot overlay for tab switching */}
        {verifyResult?.document && (
          <style>{`
            .snsx-docsign-viewer-frame ::selection { background: transparent !important; }
            .snsx-docsign-viewer-frame { -webkit-touch-callout: none; }
          `}</style>
        )}
      </div>
    );
  }

  if (view === 'activities') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => setView('list')} className="text-gray-500 hover:text-white"><ArrowLeft size={18} /></button>
            <History className="text-blue-400" size={22} />
            <h2 className="text-lg font-semibold text-white">Activity Dashboard</h2>
            <span className="text-[10px] text-gray-500">({activities.length} events)</span>
          </div>
          <button onClick={loadActivities} disabled={loadingActivities}
            className="snsx-button text-[10px] px-2 py-1.5 bg-gray-700/30 text-gray-300 hover:bg-gray-700/50">
            <Clock size={10} /> Refresh
          </button>
        </div>

        {error && (
          <div className="p-3 rounded text-xs bg-red-500/10 border border-red-500/20 text-red-400 flex items-center gap-2">
            <XCircle size={14} /> {error}
          </div>
        )}

        {/* Stats cards */}
        <div className="grid grid-cols-4 gap-3">
          <div className="snsx-card p-3 text-center">
            <div className="text-lg font-bold text-white">{activities.filter(a => a.action === 'created').length}</div>
            <div className="text-[9px] text-gray-500 uppercase">Created</div>
          </div>
          <div className="snsx-card p-3 text-center">
            <div className="text-lg font-bold text-white">{activities.filter(a => a.action === 'signed').length}</div>
            <div className="text-[9px] text-gray-500 uppercase">Signed</div>
          </div>
          <div className="snsx-card p-3 text-center">
            <div className="text-lg font-bold text-white">{activities.filter(a => a.action === 'exported').length}</div>
            <div className="text-[9px] text-gray-500 uppercase">Exported</div>
          </div>
          <div className="snsx-card p-3 text-center">
            <div className="text-lg font-bold text-white">{activities.filter(a => a.action === 'pdf_opened' || a.action === 'viewed').length}</div>
            <div className="text-[9px] text-gray-500 uppercase">Views</div>
          </div>
        </div>

        {/* Activity feed */}
        <div className="snsx-card p-0 overflow-hidden">
          <div className="px-4 py-2 bg-gray-800/40 border-b border-gray-700/40 flex items-center justify-between">
            <span className="text-[10px] text-gray-500 uppercase font-semibold">All Events</span>
            <span className="text-[9px] text-gray-600">{activities.length > 0 ? `Latest: ${new Date(activities[0].timestamp).toLocaleString()}` : ''}</span>
          </div>
          {loadingActivities ? (
            <div className="p-8 text-center text-xs text-gray-600"><Clock size={16} className="inline animate-spin mr-2" />Loading...</div>
          ) : activities.length > 0 ? (
            <div className="max-h-[600px] overflow-y-auto">
              {activities.map((a: any) => {
                const actionColors: Record<string, string> = {
                  created: 'bg-blue-500/10 text-blue-400',
                  signed: 'bg-green-500/10 text-green-400',
                  exported: 'bg-emerald-500/10 text-emerald-400',
                  pdf_opened: 'bg-red-500/10 text-red-400',
                  viewed: 'bg-red-500/10 text-red-400',
                };
                const actionIcons: Record<string, any> = {
                  created: <Plus size={10} />,
                  signed: <CheckCircle size={10} />,
                  exported: <Download size={10} />,
                  pdf_opened: <Eye size={10} />,
                  viewed: <Eye size={10} />,
                };
                return (
                  <div key={a.id} className="px-4 py-2.5 border-b border-gray-800/60 hover:bg-gray-800/20">
                    <div className="flex items-start gap-3">
                      <div className={`p-1.5 rounded-full ${actionColors[a.action] || 'bg-gray-500/10 text-gray-400'} shrink-0 mt-0.5`}>
                        {actionIcons[a.action] || <Clock size={10} />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-white font-medium capitalize">{a.documentName || 'Unknown Document'}</span>
                            <span className={`text-[9px] px-1.5 py-0.5 rounded ${actionColors[a.action] || 'bg-gray-500/10 text-gray-400'}`}>
                              {a.action.replace(/_/g, ' ')}
                            </span>
                          </div>
                          <span className="text-[9px] text-gray-600 shrink-0 ml-2">{new Date(a.timestamp).toLocaleString()}</span>
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-[9px] text-gray-600">
                          {a.deviceInfo && (
                            <>
                              <span className="flex items-center gap-1"><Monitor size={8} />{a.deviceInfo.browser} on {a.deviceInfo.os}</span>
                              <span className="flex items-center gap-1"><Globe size={8} />{a.deviceInfo.device}</span>
                            </>
                          )}
                          <span>IP: {a.ip}</span>
                          <span className="font-mono">FP: {a.deviceFingerprint}</span>
                        </div>
                        {a.details && <div className="text-[9px] text-gray-500 mt-0.5">{a.details}</div>}
                        {a.userAgent && a.userAgent !== 'unknown' && (
                          <div className="text-[8px] text-gray-700 mt-0.5 truncate" title={a.userAgent}>
                            UA: {a.userAgent.slice(0, 80)}…
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-8 text-center">
              <History size={24} className="mx-auto mb-2 text-gray-700" />
              <p className="text-xs text-gray-600">No activity recorded yet</p>
              <p className="text-[9px] text-gray-700 mt-1">Activities will appear as you create, sign, export, and share documents.</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (view === 'viewer' && viewerHTML) {
    return (
      <div
        className="fixed inset-0 z-50 bg-black flex flex-col"
        onContextMenu={e => e.preventDefault()}
        onCopy={e => e.preventDefault()}
        onCut={e => e.preventDefault()}
        onPaste={e => e.preventDefault()}
        onKeyDown={e => {
          if ((e.ctrlKey || e.metaKey) && [67, 86, 88, 80, 83, 65].includes(e.keyCode)) e.preventDefault();
          if (e.key === 'PrintScreen' || e.key === 'F12') e.preventDefault();
          if (e.key === 'Escape') setView('upload');
        }}
        tabIndex={0}
        ref={el => el?.focus()}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between px-4 py-2 bg-gray-900 border-b border-gray-800">
          <div className="flex items-center gap-2 text-xs text-white">
            <Lock size={12} className="text-green-400" /> Secure Document Viewer
            <span className="text-gray-600">— Encrypted in-transit, decrypted in-memory</span>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setView('upload')}
              className="snsx-button text-[10px] px-2 py-1 bg-gray-800 text-gray-400 hover:text-white">
              <Minimize2 size={10} /> Exit Viewer
            </button>
          </div>
        </div>

        {/* Document page with anti-screenshot */}
        <div className="flex-1 flex justify-center p-6 overflow-auto" style={{ background: 'radial-gradient(ellipse at center, #1e1b4b 0%, #0f172a 50%, #000000 100%)' }}>
          <div className="relative" style={{ width: 800, maxWidth: '100%' }}>
            {/* Anti-screenshot overlay pattern */}
            <div className="absolute inset-0 pointer-events-none z-10" style={{
              background: 'repeating-linear-gradient(0deg, transparent, transparent 30px, rgba(99,102,241,0.015) 30px, rgba(99,102,241,0.015) 31px), repeating-linear-gradient(90deg, transparent, transparent 30px, rgba(99,102,241,0.015) 30px, rgba(99,102,241,0.015) 31px)',
            }} />
            {/* Dynamic watermark */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10 overflow-hidden select-none" style={{ userSelect: 'none' }}>
              <div className="text-[40px] font-black text-indigo-500/5 whitespace-nowrap select-none" style={{ transform: 'rotate(-25deg)', letterSpacing: '20px', userSelect: 'none' }}>
                SNSX SECURE • CONFIDENTIAL
              </div>
            </div>
            {/* The document */}
            <div className="bg-white rounded shadow-2xl overflow-hidden relative" style={{ minHeight: 500 }}>
              <iframe
                srcDoc={viewerHTML}
                className="w-full border-0"
                style={{ height: 'calc(100vh - 140px)', minHeight: 500, pointerEvents: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}
                title="Secure Document"
                sandbox="allow-same-origin"
              />
            </div>
          </div>
        </div>

        {/* Footer notice */}
        <div className="px-4 py-1.5 bg-gray-900/80 border-t border-gray-800 text-[8px] text-gray-700 flex items-center justify-between select-none">
          <span>This document is protected. Screenshots, printing, and copying are disabled.</span>
          <span>SNSX DocSign Secure Viewer v1.0</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Shield className="text-blue-400" size={24} />
          <div>
            <h2 className="text-lg font-semibold text-white">DocSign</h2>
            <p className="text-xs text-gray-500">Document Creation, Signing &#38; Secure PDF Tracking</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => { setVerifyResult(null); setViewerHTML(''); setUploadPackage(''); setUploadPassword(''); setHashInput(''); setPdfAllowed(false); setView('upload'); }} className="snsx-button text-[10px] px-2 py-1.5 bg-gray-700/30 text-gray-300 hover:bg-gray-700/50 border border-gray-700/40">
            <Upload size={10} /> Open Document
          </button>
          <button onClick={newDocument} className="snsx-button snsx-button-primary text-[10px] px-2 py-1.5">
            <Plus size={10} /> New Document
          </button>
          <button onClick={() => { loadActivities(); setView('activities'); }} className="snsx-button text-[10px] px-2 py-1.5 bg-indigo-600/20 text-indigo-400 hover:bg-indigo-600/30 border border-indigo-600/30">
            <History size={10} /> Activities
          </button>
          <div className="relative snsx-notif-dropdown">
            <button onClick={() => setShowNotifications(!showNotifications)} className="snsx-notif-btn snsx-button text-[10px] px-2 py-1.5 bg-gray-700/30 text-gray-300 hover:bg-gray-700/50 border border-gray-700/40 relative">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
              {notifications.length > 0 && (
                <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-red-500 rounded-full text-[7px] font-bold text-white flex items-center justify-center">
                  {notifications.length > 9 ? '9+' : notifications.length}
                </span>
              )}
            </button>
            {showNotifications && (
              <div className="absolute right-0 top-full mt-1 w-72 bg-gray-900 border border-gray-700 rounded-lg shadow-xl z-50 max-h-60 overflow-y-auto">
                <div className="px-3 py-2 text-[10px] text-gray-500 font-semibold border-b border-gray-700">REAL-TIME NOTIFICATIONS</div>
                {notifications.length === 0 ? (
                  <div className="px-3 py-4 text-center text-[10px] text-gray-600">No notifications yet</div>
                ) : notifications.map((n: any) => (
                  <div key={n.id} className="px-3 py-2 border-b border-gray-800 hover:bg-gray-800/40">
                    <div className="text-[10px] text-yellow-400 font-medium">{n.documentName}</div>
                    <div className="text-[8px] text-gray-500 mt-0.5">Viewed from {n.viewerIp}</div>
                    <div className="text-[7px] text-gray-700">{new Date(n.timestamp).toLocaleString()}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded text-xs bg-red-500/10 border border-red-500/20 text-red-400 flex items-center gap-2">
          <XCircle size={14} /> {error}
        </div>
      )}
      {successMsg && (
        <div className="p-3 rounded text-xs bg-green-500/10 border border-green-500/20 text-green-400 flex items-center gap-2">
          <CheckCircle size={14} /> {successMsg}
        </div>
      )}

      {/* User Stats */}
      <div className="grid grid-cols-4 gap-3">
        <div className="snsx-card p-3 text-center">
          <div className="text-lg font-bold text-white">{userStats?.totalDocuments || 0}</div>
          <div className="text-[9px] text-gray-500 uppercase">Documents</div>
        </div>
        <div className="snsx-card p-3 text-center">
          <div className="text-lg font-bold text-white">{userStats?.signedDocuments || 0}</div>
          <div className="text-[9px] text-gray-500 uppercase">Signed</div>
        </div>
        <div className="snsx-card p-3 text-center">
          <div className="text-lg font-bold text-white">{userStats?.exportedDocuments || 0}</div>
          <div className="text-[9px] text-gray-500 uppercase">Exported</div>
        </div>
        <div className="snsx-card p-3 text-center">
          <div className="text-lg font-bold text-white">{userStats?.totalViews || 0}</div>
          <div className="text-[9px] text-gray-500 uppercase">PDF Opens</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left: Keys */}
        <div className="snsx-card p-4">
          <h3 className="text-sm font-medium text-white mb-3 flex items-center gap-2"><Key size={14} /> Signing Keys</h3>
          <div className="flex gap-1 mb-3">
            <input className="snsx-input flex-1 p-1.5 text-xs" value={keyName} onChange={e => setKeyName(e.target.value)} placeholder="New key name..." onKeyDown={e => e.key === 'Enter' && generateKey()} />
            <button onClick={generateKey} disabled={loading} className="snsx-button snsx-button-primary text-[10px] px-2 py-1"><Plus size={10} /> Generate</button>
          </div>
          <div className="space-y-1 max-h-60 overflow-y-auto">
            {keys.map((k: any) => (
              <div key={k.id} className={`p-2 rounded text-xs cursor-pointer ${selectedKeyId === k.id ? 'bg-blue-500/10 border border-blue-500/30' : 'bg-gray-800/30 border border-gray-700/30'} hover:bg-gray-700/30`} onClick={() => setSelectedKeyId(k.id)}>
                <div className="flex items-center justify-between">
                  <span className="text-white">{k.name}</span>
                  <button onClick={(e) => { e.stopPropagation(); copy('fp', k.fingerprint); }} className="text-gray-500 hover:text-white">
                    {copied === 'fp' ? <Check size={10} /> : <Copy size={10} />}
                  </button>
                </div>
                <div className="text-[9px] text-gray-600 font-mono">FP: {k.fingerprint} | Created: {new Date(k.createdAt).toLocaleDateString()}</div>
              </div>
            ))}
            {keys.length === 0 && <p className="text-xs text-gray-600">No keys yet</p>}
          </div>
        </div>

        {/* Middle & Right: Documents */}
        <div className="lg:col-span-2 snsx-card p-4">
          <h3 className="text-sm font-medium text-white mb-3 flex items-center gap-2">
            <FileText size={14} /> My Documents
            <span className="text-[10px] text-gray-500">({docs.length})</span>
          </h3>
          <div className="space-y-2 max-h-[500px] overflow-y-auto">
            {docs.map((d: any) => (
              <div key={d.id} className="p-3 bg-gray-800/20 rounded hover:bg-gray-800/30 transition-colors">
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <FileText size={13} className="text-blue-400 shrink-0" />
                      <span className="text-sm text-white truncate">{d.name}</span>
                      {d.signed && <span className="text-[9px] bg-green-500/10 text-green-400 px-1.5 py-0.5 rounded shrink-0">Signed</span>}
                      {d.status === 'exported' && <span className="text-[9px] bg-emerald-500/10 text-emerald-400 px-1.5 py-0.5 rounded shrink-0">Exported</span>}
                    </div>
                    <p className="text-[10px] text-gray-600 mt-1 truncate">{d.plainPreview}</p>
                    <div className="flex items-center gap-3 mt-1">
                      <span className="text-[9px] text-gray-600">{new Date(d.updatedAt).toLocaleString()}</span>
                      {d.keyFingerprint && <span className="text-[9px] text-gray-600 font-mono">FP: {d.keyFingerprint}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 ml-2 shrink-0">
                    <button onClick={() => editDocument(d)} className="p-1.5 text-gray-500 hover:text-blue-400" title="Edit"><Pen size={12} /></button>
                    <button onClick={() => viewTracking(d)} className="p-1.5 text-gray-500 hover:text-indigo-400" title="Tracking"><Eye size={12} /></button>
                    <button onClick={() => confirmDelete(d.id)} className="p-1.5 text-gray-500 hover:text-red-400" title="Delete"><Trash2 size={12} /></button>
                  </div>
                </div>
              </div>
            ))}
            {docs.length === 0 && (
              <div className="text-center py-8">
                <FileText size={32} className="text-gray-700 mx-auto mb-2" />
                <p className="text-xs text-gray-600">No documents yet</p>
                <button onClick={newDocument} className="mt-2 snsx-button snsx-button-primary text-[10px] px-3 py-1.5">
                  <Plus size={10} /> Create your first document
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <style>{`
        .toolbar-btn { display:inline-flex; align-items:center; justify-content:center; width:28px; height:26px; border-radius:4px; color:#9ca3af; transition:all 0.15s; }
        .toolbar-btn:hover { background:#1f2937; color:#e5e7eb; }
      `}</style>
    </div>
  );
}
