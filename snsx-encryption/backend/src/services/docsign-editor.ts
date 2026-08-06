import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';

const DATA_DIR = path.resolve(__dirname, '../../data/docsign');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });

export interface UserDocument {
  id: string;
  userId: string;
  name: string;
  content: string;
  plainPreview: string;
  createdAt: number;
  updatedAt: number;
  signed: boolean;
  signedAt?: string;
  signatureHex?: string;
  documentHash?: string;
  keyId?: string;
  keyFingerprint?: string;
  status: 'draft' | 'signed' | 'exported';
  exportedAt?: number;
  exportId?: string;
  allowPdfDownload?: boolean;
}

export interface DocumentTracking {
  id: string;
  documentId: string;
  userId: string;
  action: 'created' | 'signed' | 'exported' | 'viewed' | 'pdf_opened' | 'verified';
  timestamp: number;
  ip: string;
  userAgent: string;
  deviceFingerprint: string;
  details?: string;
}

export interface ExportedDocument {
  id: string;
  documentId: string;
  userId: string;
  passwordHash: string;
  passwordIv: string;
  passwordTag: string;
  encryptedData: string;
  dataIv: string;
  dataTag: string;
  trackingId: string;
  exportedAt: number;
  filename: string;
}

function userDocsPath(): string { return path.join(DATA_DIR, 'user_documents.json'); }
function trackingPath(): string { return path.join(DATA_DIR, 'tracking.json'); }
function exportsPath(): string { return path.join(DATA_DIR, 'exports.json'); }

function loadJSON<T>(filePath: string, fallback: T): T {
  if (!fs.existsSync(filePath)) return fallback;
  try { return JSON.parse(fs.readFileSync(filePath, 'utf-8')); }
  catch { return fallback; }
}

function saveJSON(filePath: string, data: any): void {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), { mode: 0o600 });
}

function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;
}

function deviceFingerprint(req: any): string {
  const ua = req.headers?.['user-agent'] || 'unknown';
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const accept = req.headers?.['accept'] || '';
  const lang = req.headers?.['accept-language'] || '';
  const hash = crypto.createHash('sha256').update(`${ua}|${ip}|${accept}|${lang}`).digest('hex').slice(0, 16);
  return hash;
}

const MASTER_KEY_PATH = path.join(DATA_DIR, '.master_key');
const MASTER_KEY = process.env.DOCSIGN_MASTER_KEY || (() => {
  if (fs.existsSync(MASTER_KEY_PATH)) {
    return fs.readFileSync(MASTER_KEY_PATH, 'utf-8').trim();
  }
  const key = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(MASTER_KEY_PATH, key, { mode: 0o600 });
  return key;
})();

const IDENTITY_KEY_PATH = path.join(DATA_DIR, '.identity_key');
const FALLBACK_IDENTITY_KEY_PATH = path.join(DATA_DIR, '.identity_key_v3');
let IDENTITY_KEY = process.env.DOCSIGN_IDENTITY_KEY || '';
if (!IDENTITY_KEY) {
  for (const keyPath of [FALLBACK_IDENTITY_KEY_PATH, IDENTITY_KEY_PATH]) {
    if (fs.existsSync(keyPath)) {
      try {
        IDENTITY_KEY = fs.readFileSync(keyPath, 'utf-8').trim();
        if (IDENTITY_KEY) break;
      } catch { continue; }
    }
  }
  if (!IDENTITY_KEY) {
    IDENTITY_KEY = crypto.randomBytes(64).toString('hex');
    fs.writeFileSync(FALLBACK_IDENTITY_KEY_PATH, IDENTITY_KEY, { mode: 0o600 });
  }
}

function identityHMACKey(): string {
  return MASTER_KEY;
}

function computeIdentityHMAC(docId: string, userId: string, exportedAt: number, documentHash: string, nonce: string, key: string): string {
  const hmac = crypto.createHmac('sha512', key);
  hmac.update(`SNSXv3:${docId}:${userId}:${exportedAt}:${documentHash}:${nonce}`);
  return hmac.digest('hex');
}

function computeIdentityHMAC_v2(docId: string, userId: string, exportedAt: number, key: string): string {
  const hmac = crypto.createHmac('sha512', key);
  hmac.update(`${docId}:${userId}:${exportedAt}`);
  return `SNSXv2:${hmac.digest('hex')}`;
}

function generateIdentityToken(docId: string, userId: string, exportedAt: number, documentHash: string): string {
  const nonce = crypto.randomBytes(16).toString('hex');
  const sig = computeIdentityHMAC(docId, userId, exportedAt, documentHash, nonce, identityHMACKey());
  return `SNSXv3:${sig}:${nonce}`;
}

function tryVerifyIdentityToken(docId: string, userId: string, exportedAt: number, documentHash: string, token: string, key: string): boolean {
  if (!token) return false;
                          
  if (token.startsWith('SNSXv2:')) {
    const expected = computeIdentityHMAC_v2(docId, userId, exportedAt, key);
    try { return crypto.timingSafeEqual(Buffer.from(token), Buffer.from(expected)); } catch { return false; }
  }
                  
  const parts = token.split(':');
  if (parts.length < 3 || parts[0] !== 'SNSXv3') return false;
  const sig = parts[1];
  const nonce = parts[2];
  const computed = computeIdentityHMAC(docId, userId, exportedAt, documentHash, nonce, key);
  try { return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(computed)); } catch { return false; }
}

function verifyIdentityToken(docId: string, userId: string, exportedAt: number, documentHash: string, token: string): boolean {
                                                                            
  if (tryVerifyIdentityToken(docId, userId, exportedAt, documentHash, token, identityHMACKey())) return true;
                                                                                    
  if (IDENTITY_KEY && IDENTITY_KEY !== identityHMACKey()) {
    if (tryVerifyIdentityToken(docId, userId, exportedAt, documentHash, token, IDENTITY_KEY)) return true;
  }
  return false;
}

function encryptBuffer(plaintext: Buffer): { encrypted: string; iv: string; authTag: string } {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-gcm', Buffer.from(MASTER_KEY, 'hex'), iv);
  const enc = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return { encrypted: enc.toString('hex'), iv: iv.toString('hex'), authTag: cipher.getAuthTag().toString('hex') };
}

function decryptBuffer(encrypted: string, iv: string, authTag: string): Buffer {
  const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(MASTER_KEY, 'hex'), Buffer.from(iv, 'hex'));
  decipher.setAuthTag(Buffer.from(authTag, 'hex'));
  return Buffer.concat([decipher.update(Buffer.from(encrypted, 'hex')), decipher.final()]);
}

function encryptPassword(password: string): { hash: string; iv: string; tag: string } {
  const result = encryptBuffer(Buffer.from(password, 'utf-8'));
  return { hash: result.encrypted, iv: result.iv, tag: result.authTag };
}

function verifyPassword(password: string, hash: string, iv: string, tag: string): boolean {
  try {
    const decrypted = decryptBuffer(hash, iv, tag).toString('utf-8');
    return decrypted === password;
  } catch { return false; }
}

export function createDocument(userId: string, name: string, content: string): UserDocument {
  const doc: UserDocument = {
    id: generateId('sndoc'),
    userId,
    name,
    content,
    plainPreview: content.replace(/<[^>]+>/g, '').slice(0, 200),
    createdAt: Date.now(),
    updatedAt: Date.now(),
    signed: false,
    status: 'draft',
  };
  const docs = loadJSON<UserDocument[]>(userDocsPath(), []);
  docs.push(doc);
  saveJSON(userDocsPath(), docs);
  return doc;
}

export function getDocuments(userId: string): UserDocument[] {
  return loadJSON<UserDocument[]>(userDocsPath(), [])
    .filter(d => d.userId === userId)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getDocument(docId: string, userId: string): UserDocument | null {
  const docs = loadJSON<UserDocument[]>(userDocsPath(), []);
  return docs.find(d => d.id === docId && d.userId === userId) || null;
}

export function updateDocument(docId: string, userId: string, updates: Partial<Pick<UserDocument, 'name' | 'content'>>): UserDocument | null {
  const docs = loadJSON<UserDocument[]>(userDocsPath(), []);
  const idx = docs.findIndex(d => d.id === docId && d.userId === userId);
  if (idx < 0) return null;
  if (updates.name !== undefined) docs[idx].name = updates.name;
  if (updates.content !== undefined) {
    docs[idx].content = updates.content;
    docs[idx].plainPreview = updates.content.replace(/<[^>]+>/g, '').slice(0, 200);
  }
  docs[idx].updatedAt = Date.now();
  saveJSON(userDocsPath(), docs);
  return docs[idx];
}

export function deleteDocument(docId: string, userId: string): boolean {
  const docs = loadJSON<UserDocument[]>(userDocsPath(), []);
  const idx = docs.findIndex(d => d.id === docId && d.userId === userId);
  if (idx < 0) return false;
  docs.splice(idx, 1);
  saveJSON(userDocsPath(), docs);
  return true;
}

export function signUserDocument(docId: string, userId: string, keyId: string): { doc: UserDocument; signature: string; documentHash: string } | null {
  const docs = loadJSON<UserDocument[]>(userDocsPath(), []);
  const idx = docs.findIndex(d => d.id === docId && d.userId === userId);
  if (idx < 0) return null;

  const actualKeys = loadJSON<any[]>(path.join(DATA_DIR, 'keys.json'), []);
  const keyRecord = actualKeys.find((k: any) => k.id === keyId);
  if (!keyRecord) return null;

  const docContent = docs[idx].content;
  const docHash = crypto.createHash('sha256').update(docContent, 'utf-8').digest();
  const docBuf = Buffer.from(docContent, 'utf-8');

  const iv = Buffer.from(keyRecord.iv, 'hex');
  const authTag = Buffer.from(keyRecord.authTag, 'hex');
  const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(MASTER_KEY, 'hex'), iv);
  decipher.setAuthTag(authTag);
  const privateKeyDer = Buffer.concat([decipher.update(Buffer.from(keyRecord.privateKey, 'hex')), decipher.final()]);

  const privateKey = crypto.createPrivateKey({ key: privateKeyDer, format: 'der', type: 'pkcs8' });
  const signature = crypto.sign(null, docBuf, privateKey);

  docs[idx].signed = true;
  docs[idx].signedAt = new Date().toISOString();
  docs[idx].signatureHex = signature.toString('hex');
  docs[idx].documentHash = docHash.toString('hex');
  docs[idx].keyId = keyRecord.id;
  docs[idx].keyFingerprint = keyRecord.fingerprint;
  docs[idx].status = 'signed';
  docs[idx].updatedAt = Date.now();
  saveJSON(userDocsPath(), docs);

  return {
    doc: docs[idx],
    signature: signature.toString('hex'),
    documentHash: docHash.toString('hex'),
  };
}

function wrapDocumentHTML(doc: UserDocument, identityToken?: string): string {
  const date = new Date(doc.createdAt).toLocaleDateString('en-US', { year:'numeric', month:'long', day:'numeric' });
  const signedDate = doc.signedAt ? new Date(doc.signedAt).toLocaleString('en-US', { year:'numeric', month:'long', day:'numeric', hour:'2-digit', minute:'2-digit' }) : '';
  const hashShort = doc.documentHash ? `${doc.documentHash.slice(0, 16)}...${doc.documentHash.slice(-16)}` : '';
  const statusBadge = doc.signed
    ? '<span style="display:inline-flex;align-items:center;gap:6px;background:#059673;color:#fff;font-size:10px;font-weight:600;padding:4px 10px;border-radius:4px;letter-spacing:0.5px;text-transform:uppercase;">✓ Digitally Signed &amp; Certified</span>'
    : '<span style="display:inline-flex;align-items:center;gap:6px;background:#6b7280;color:#fff;font-size:10px;font-weight:600;padding:4px 10px;border-radius:4px;letter-spacing:0.5px;text-transform:uppercase;">● Draft — Not Signed</span>';

  const signatureBlockHTML = `<div class="signature-block">
    <div class="sig-title">✧ Digital Signature Certificate</div>
    ${doc.signed
      ? `<div class="sig-stamp">✓ Signed &amp; Sealed — ${signedDate}</div>
         <div class="sig-details">
           <div><span class="label">Signed At</span><br><span class="value">${signedDate}</span></div>
           <div><span class="label">Ed25519 Key Fingerprint</span><br><span class="value">${doc.keyFingerprint || '—'}</span></div>
           <div><span class="label">Document ID</span><br><span class="value" style="font-size:9px">${doc.id.slice(0, 24)}…</span></div>
           <div style="grid-column:1/3"><span class="label">Document Hash (SHA-256)</span><br><span class="value" style="font-size:9px">${hashShort}</span></div>
         </div>
         <div class="sig-verification">✓ This document was digitally signed using Ed25519 asymmetric cryptography. Any modification invalidates the signature. Verify at your SNSX dashboard.</div>`
      : `<div class="sig-stamp faded">○ Not Signed</div>
         <div style="font-size:11px;color:#6b7280;">This document has not been digitally signed and may not be authenticated.</div>`}
  </div>`;

  const contentWithSig = doc.content.includes('<!--SIGNATURE_BLOCK-->')
    ? doc.content.replace(
        /<div[^>]*contenteditable="false"[^>]*>[\s\S]*?<!--SIGNATURE_BLOCK-->[\s\S]*?<\/div>/,
        signatureBlockHTML
      ).replace('<!--SIGNATURE_BLOCK-->', signatureBlockHTML)
    : doc.content + signatureBlockHTML;

  const snsxBadge = identityToken
    ? `<div style="margin-top:24px;padding:16px 40px;background:linear-gradient(135deg,#0f172a 0%,#1e1b4b 100%);border-top:3px solid #4f46e5;">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <div style="display:flex;align-items:center;gap:10px;">
            <span style="font-size:18px;color:#818cf8;">◈</span>
            <div>
              <div style="font-size:11px;font-weight:700;color:#e0e7ff;letter-spacing:1px;text-transform:uppercase;">SNSX Certified Document</div>
              <div style="font-size:8px;color:#6b7280;margin-top:1px;">Protected by AES-256-GCM · Ed25519 · SNSX Identity v2</div>
            </div>
          </div>
          <div style="font-size:8px;color:#4f46e5;font-family:'Courier New',monospace;text-align:right;">
            <div style="font-weight:700;letter-spacing:0.5px;">SNSX-ID</div>
            <div style="color:#3730a3;">${identityToken.slice(0, 12)}…</div>
          </div>
        </div>
       </div>`
    : '';

  return `<!DOCTYPE html>
<html>
<head>${identityToken ? `<!-- SNSX-ID:${identityToken} -->` : ''}
${identityToken ? `<meta name="snsx-identity" content="${identityToken}">` : ''}
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>${doc.name} — SNSX DocSign</title>
<style>
  @page { size: A4; margin: 0; }
  * { margin: 0; padding: 0; box-sizing: border-box; -webkit-user-select: none !important; -moz-user-select: none !important; -ms-user-select: none !important; user-select: none !important; -webkit-touch-callout: none !important; }
  body { font-family: 'Segoe UI', 'Helvetica Neue', Arial, sans-serif; background: #f3f4f6; color: #1f2937; line-height: 1.6; }
  .page { max-width: 210mm; margin: 0 auto; background: #fff; min-height: 297mm; box-shadow: 0 4px 24px rgba(0,0,0,0.08); position: relative; overflow: hidden; }
  .header { padding: 32px 40px 24px; border-bottom: 3px solid #4f46e5; display: flex; justify-content: space-between; align-items: flex-start; }
  .header-left h1 { font-size: 20px; font-weight: 700; color: #111827; margin: 0 0 4px; }
  .header-left .subtitle { font-size: 11px; color: #6b7280; }
  .header-right { text-align: right; }
  .header-right .doc-id { font-size: 10px; color: #9ca3af; font-family: 'Courier New', monospace; }
  .badge-row { display: flex; gap: 8px; margin-top: 8px; justify-content: flex-end; }
  .content { padding: 32px 40px; min-height: 400px; font-size: 12.5px; }
  .content h1, .content h2, .content h3 { margin: 20px 0 8px; color: #111827; }
  .content h1 { font-size: 22px; }
  .content h2 { font-size: 18px; }
  .content h3 { font-size: 15px; }
  .content p { margin: 0 0 10px; }
  .content ul, .content ol { margin: 0 0 10px 20px; }
  .content li { margin-bottom: 4px; }
  .content pre { background: #f3f4f6; padding: 12px; border-radius: 6px; font-size: 11px; overflow-x: auto; margin: 0 0 10px; font-family: 'Courier New', monospace; }
  .content blockquote { border-left: 3px solid #4f46e5; padding: 8px 16px; margin: 0 0 10px; color: #4b5563; background: #f9fafb; border-radius: 0 6px 6px 0; }
  .content img { max-width: 100%; border-radius: 6px; margin: 8px 0; }
  .signature-block { margin-top: 40px; padding: 24px 40px; background: linear-gradient(135deg, #eef2ff 0%, #f5f3ff 100%); border-top: 2px solid #c7d2fe; }
  .signature-block .sig-title { font-size: 13px; font-weight: 700; color: #4338ca; margin-bottom: 12px; display: flex; align-items: center; gap: 8px; }
  .signature-block .sig-stamp { display: inline-flex; align-items: center; gap: 8px; background: #059669; color: #fff; font-size: 11px; font-weight: 600; padding: 6px 14px; border-radius: 6px; margin-bottom: 12px; }
  .signature-block .sig-stamp.faded { background: #9ca3af; }
  .sig-details { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 24px; font-size: 10.5px; color: #4b5563; }
  .sig-details .label { color: #6b7280; }
  .sig-details .value { color: #1f2937; font-family: 'Courier New', monospace; word-break: break-all; }
  .sig-verification { margin-top: 12px; padding: 10px 14px; background: #fff; border: 1px solid #c7d2fe; border-radius: 6px; font-size: 10px; color: #4b5563; display: flex; align-items: center; gap: 8px; }
  .watermark { position: fixed; top: 0; left: 0; right: 0; bottom: 0; display: flex; align-items: center; justify-content: center; pointer-events: none; z-index: 9999; }
  .watermark span { font-size: 48px; font-weight: 900; color: rgba(79,70,229,0.04); white-space: nowrap; letter-spacing: 16px; user-select: none; transform: rotate(-30deg); }
  .secure-overlay { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: repeating-linear-gradient(0deg, transparent, transparent 40px, rgba(79,70,229,0.008) 40px, rgba(79,70,229,0.008) 41px); pointer-events: none; z-index: 9998; }
  .footer { padding: 16px 40px; border-top: 1px solid #e5e7eb; display: flex; justify-content: space-between; align-items: center; font-size: 9px; color: #9ca3af; }
  .footer .snsx { color: #4f46e5; font-weight: 600; }
  @media print { body { background: #fff; } .page { box-shadow: none; } .no-print { display: none !important; } }
</style>
<script>
document.addEventListener('contextmenu', function(e) { e.preventDefault(); return false; });
document.addEventListener('copy', function(e) { e.preventDefault(); return false; });
document.addEventListener('cut', function(e) { e.preventDefault(); return false; });
document.addEventListener('paste', function(e) { e.preventDefault(); return false; });
document.addEventListener('keydown', function(e) {
  if (e.ctrlKey || e.metaKey) {
    if ([67,86,88,80,83,65,67,80].includes(e.keyCode)) { e.preventDefault(); return false; }
  }
  if (e.key === 'PrintScreen' || (e.ctrlKey && e.key === 'p') || (e.metaKey && e.key === 'p')) { e.preventDefault(); return false; }
});
document.addEventListener('selectstart', function(e) { e.preventDefault(); return false; });
</script>
</head>
<body>
<div class="secure-overlay no-print"></div>
<div class="watermark no-print"><span>${doc.signed ? 'SIGNED • CERTIFIED • CONFIDENTIAL' : 'DRAFT • CONFIDENTIAL'}</span></div>
<div class="page">
  <div class="header">
    <div class="header-left">
      <h1>${doc.name}</h1>
      <div class="subtitle">Created ${date} · ID ${doc.id.slice(0, 24)}</div>
    </div>
    <div class="header-right">
      <div class="doc-id">${doc.id}</div>
      <div class="badge-row">${statusBadge}</div>
    </div>
  </div>
  <div class="content">
    ${contentWithSig}
  </div>
  ${snsxBadge}
  <div class="footer">
    <span>Generated by <span class="snsx">SNSX DocSign</span> Engine v1.0 — Secure Document System</span>
    <span>Page 1 of 1 · ${date}</span>
  </div>
</div>
</body>
</html>`;
}

export function exportDocument(docId: string, userId: string, password: string | null, req: any): { exportId: string; filename: string; encryptedPackage: string; trackingId: string } | null {
  const docs = loadJSON<UserDocument[]>(userDocsPath(), []);
  const doc = docs.find(d => d.id === docId && d.userId === userId);
  if (!doc) return null;

  const trackingId = generateId('trk');
  const exportId = generateId('exp');
  const exportedAt = Date.now();

  const contentHash = crypto.createHash('sha256').update(doc.content, 'utf-8').digest('hex');
  const identityToken = generateIdentityToken(doc.id, userId, exportedAt, contentHash);
  const styledContent = wrapDocumentHTML(doc, identityToken);

  const exportData = JSON.stringify({
    version: 3,
    documentId: doc.id,
    documentName: doc.name,
    content: doc.content,
    contentHash,
    styledContent,
    signed: doc.signed,
    signedAt: doc.signedAt,
    signatureHex: doc.signatureHex,
    documentHash: doc.documentHash,
    keyFingerprint: doc.keyFingerprint,
    keyId: doc.keyId,
    exportedAt,
    trackingId,
    originUserId: userId,
    identityToken,
  });

  const encrypted = encryptBuffer(Buffer.from(exportData, 'utf-8'));

  let passwordHash = '', passwordIv = '', passwordTag = '';
  if (password) {
    const pwEnc = encryptPassword(password);
    passwordHash = pwEnc.hash;
    passwordIv = pwEnc.iv;
    passwordTag = pwEnc.tag;
  }

  const exported: ExportedDocument = {
    id: exportId,
    documentId: doc.id,
    userId,
    passwordHash, passwordIv, passwordTag,
    encryptedData: encrypted.encrypted,
    dataIv: encrypted.iv,
    dataTag: encrypted.authTag,
    trackingId,
    exportedAt,
    filename: `${doc.name.replace(/[^a-zA-Z0-9_\- ]/g, '')}_snsx.snsxdoc`,
  };

  const exports = loadJSON<ExportedDocument[]>(exportsPath(), []);
  exports.push(exported);
  saveJSON(exportsPath(), exports);

  doc.status = 'exported';
  doc.exportedAt = exportedAt;
  doc.exportId = exportId;
  saveJSON(userDocsPath(), docs);

  addTracking(doc.id, userId, 'exported', req, `Exported as ${exported.filename}`);

  let selfContainedPackage: string;
  if (password) {
    selfContainedPackage = `${encrypted.iv}:${encrypted.authTag}:${passwordHash}:${passwordIv}:${passwordTag}:${encrypted.encrypted}`;
  } else {
    selfContainedPackage = `${encrypted.iv}:${encrypted.authTag}:${encrypted.encrypted}`;
  }

  return {
    exportId,
    filename: exported.filename,
    encryptedPackage: selfContainedPackage,
    trackingId,
  };
}

export function uploadAndDecrypt(packageStr: string, password: string | null, req: any): { document: any; trackingId: string; identityVerified: boolean } | null {
  try {
    const parts = packageStr.split(':');
    if (parts.length < 3) return null;

    const iv = parts[0];
    const authTag = parts[1];

    let ciphertext: string;
    let pwHash = '', pwIv = '', pwTag = '';

    if (parts.length >= 6) {
      pwHash = parts[2];
      pwIv = parts[3];
      pwTag = parts[4];
      ciphertext = parts.slice(5).join(':');
    } else {
      ciphertext = parts.slice(2).join(':');
    }

    if (pwHash) {
      if (!password) return null;
      if (!verifyPassword(password, pwHash, pwIv, pwTag)) return null;
    }

    const decrypted = decryptBuffer(ciphertext, iv, authTag);
    const data = JSON.parse(decrypted.toString('utf-8'));

    let identityVerified = false;
    if (data.identityToken && data.documentId && data.originUserId && data.exportedAt) {
      const contentHash = data.contentHash || data.documentHash || '';
      identityVerified = verifyIdentityToken(data.documentId, data.originUserId, data.exportedAt, contentHash, data.identityToken);
    }

    addTracking(data.documentId || 'unknown', data.originUserId || 'unknown', 'pdf_opened', req, `Document decrypted and viewed (SNSX identity: ${identityVerified ? 'verified' : 'unverified'})`);

    if (data.originUserId && data.documentName) {
      notifyUserDocumentViewed(
        data.originUserId,
        data.documentName,
        req?.ip || req?.socket?.remoteAddress || 'unknown',
        Date.now(),
      );
    }

    return { document: data, trackingId: data.trackingId || '', identityVerified };
  } catch { return null; }
}

export function addTracking(documentId: string, userId: string, action: DocumentTracking['action'], req: any, details?: string): DocumentTracking {
  const trackings = loadJSON<DocumentTracking[]>(trackingPath(), []);
  const entry: DocumentTracking = {
    id: generateId('trk'),
    documentId,
    userId,
    action,
    timestamp: Date.now(),
    ip: req?.ip || req?.socket?.remoteAddress || 'unknown',
    userAgent: req?.headers?.['user-agent'] || 'unknown',
    deviceFingerprint: deviceFingerprint(req || {}),
    details,
  };
  trackings.push(entry);
  saveJSON(trackingPath(), trackings);
  return entry;
}

export function getDocumentTracking(documentId: string, userId: string): DocumentTracking[] {
  const trackings = loadJSON<DocumentTracking[]>(trackingPath(), []);
  return trackings.filter(t => t.documentId === documentId && t.userId === userId).sort((a, b) => b.timestamp - a.timestamp);
}

export function getUserTracking(userId: string): DocumentTracking[] {
  const trackings = loadJSON<DocumentTracking[]>(trackingPath(), []);
  return trackings.filter(t => t.userId === userId).sort((a, b) => b.timestamp - a.timestamp);
}

export function getExportedDocument(exportId: string, userId: string): ExportedDocument | null {
  const exports = loadJSON<ExportedDocument[]>(exportsPath(), []);
  return exports.find(e => e.id === exportId && e.userId === userId) || null;
}

export function getUserStats(userId: string): { totalDocuments: number; signedDocuments: number; exportedDocuments: number; totalViews: number; lastActivity: string | null } {
  const docs = loadJSON<UserDocument[]>(userDocsPath(), []).filter(d => d.userId === userId);
  const trackings = loadJSON<DocumentTracking[]>(trackingPath(), []).filter(t => t.userId === userId);
  return {
    totalDocuments: docs.length,
    signedDocuments: docs.filter(d => d.signed).length,
    exportedDocuments: docs.filter(d => d.status === 'exported').length,
    totalViews: trackings.filter(t => t.action === 'pdf_opened').length,
    lastActivity: trackings.length > 0 ? new Date(trackings[trackings.length - 1].timestamp).toISOString() : null,
  };
}

export function getDocumentStats(docId: string, userId: string): { document: UserDocument | null; tracking: DocumentTracking[]; opens: number; lastOpen: string | null } {
  const doc = getDocument(docId, userId);
  const tracking = getDocumentTracking(docId, userId);
  const opens = tracking.filter(t => t.action === 'pdf_opened').length;
  const lastOpenEntry = tracking.find(t => t.action === 'pdf_opened');
  return {
    document: doc,
    tracking,
    opens,
    lastOpen: lastOpenEntry ? new Date(lastOpenEntry.timestamp).toISOString() : null,
  };
}

function stripHTML(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<p[^>]*>/gi, '')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<h[1-6][^>]*>/gi, '')
    .replace(/<\/h[1-6]>/gi, '\n\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<\/li>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function generateDocumentPDF(doc: UserDocument, identityToken?: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const pdfDoc = new PDFDocument({ margin: 50, size: 'A4', info: { Title: doc.name, Author: 'SNSX DocSign' } });
      const buffers: Buffer[] = [];
      pdfDoc.on('data', (chunk: Buffer) => buffers.push(chunk));
      pdfDoc.on('end', () => resolve(Buffer.concat(buffers)));
      pdfDoc.on('error', reject);

      pdfDoc.rect(0, 0, pdfDoc.page.width, 90).fill('#1e1b4b');
      pdfDoc.fillColor('#ffffff').fontSize(18).font('Helvetica-Bold').text(doc.name, 50, 25, { width: 400 });
      pdfDoc.fontSize(8).font('Helvetica').fillColor('#818cf8')
        .text(`Created ${new Date(doc.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })} · ${doc.id.slice(0, 24)}`, 50, 52);
      pdfDoc.fontSize(7).fillColor('#6366f1').text(`ID: ${doc.id}`, 50, 68);

      if (doc.signed) {
        pdfDoc.fontSize(8).font('Helvetica-Bold').fillColor('#059669')
          .text('✓ DIGITALLY SIGNED & CERTIFIED', 400, 25, { width: 150, align: 'right' });
      } else {
        pdfDoc.fontSize(8).font('Helvetica-Bold').fillColor('#6b7280')
          .text('● DRAFT — NOT SIGNED', 400, 25, { width: 150, align: 'right' });
      }

      const signedDateFormatted = doc.signedAt ? new Date(doc.signedAt).toLocaleString('en-US', { year:'numeric', month:'long', day:'numeric', hour:'2-digit', minute:'2-digit' }) : '';
      const hashShort = doc.documentHash ? `${doc.documentHash.slice(0, 16)}…${doc.documentHash.slice(-16)}` : '';

      const professionalSigText = doc.signed
        ? `\n\n── DIGITAL SIGNATURE CERTIFICATE ──\n✓ Signed & Sealed — ${signedDateFormatted}\nKey Fingerprint: ${doc.keyFingerprint || '—'}\nDocument Hash: ${hashShort}\nThis document was digitally signed using Ed25519 asymmetric cryptography.\n`
        : `\n\n── DIGITAL SIGNATURE CERTIFICATE ──\n○ NOT SIGNED\nThis document has not been digitally signed.\n`;

      const contentPrepared = doc.content
        .replace(/<div[^>]*contenteditable="false"[^>]*>[\s\S]*?<!--SIGNATURE_BLOCK-->[\s\S]*?<\/div>/gi, professionalSigText)
        .replace('<!--SIGNATURE_BLOCK-->', professionalSigText);

      const contentY = 120;
      const text = stripHTML(contentPrepared);
      pdfDoc.fontSize(10).font('Helvetica').fillColor('#1f2937')
        .text(text, 50, contentY, { width: 495, align: 'left', lineGap: 4 });

      if (identityToken) {
        const badgeY = pdfDoc.y + 20;
        pdfDoc.rect(50, badgeY, 495, 55).fill('#0f172a');
        pdfDoc.fillColor('#818cf8').fontSize(14).text('◈', 65, badgeY + 10);
        pdfDoc.fillColor('#e0e7ff').fontSize(9).font('Helvetica-Bold')
          .text('SNSX CERTIFIED DOCUMENT', 85, badgeY + 12);
        pdfDoc.fillColor('#6b7280').fontSize(6).font('Helvetica')
          .text('Protected by AES-256-GCM · Ed25519 · SNSX Identity v3', 85, badgeY + 26);
        pdfDoc.fillColor('#4f46e5').fontSize(6).font('Courier')
          .text(`SNSX-ID: ${identityToken.slice(0, 20)}…`, 450, badgeY + 12, { width: 80, align: 'right' });
      }

      pdfDoc.rect(0, pdfDoc.page.height - 30, pdfDoc.page.width, 30).fill('#1e1b4b');
      pdfDoc.fillColor('#6b7280').fontSize(7).font('Helvetica')
        .text('Generated by SNSX DocSign Engine v1.0 — Secure Document System', 50, pdfDoc.page.height - 22, { width: 400 });
      pdfDoc.text(`Page 1 of 1 · ${new Date(doc.createdAt).toLocaleDateString()}`, 400, pdfDoc.page.height - 22, { width: 150, align: 'right' });

      pdfDoc.end();
    } catch (err) { reject(err); }
  });
}

const SECURE_EXPORTS_PATH = path.join(DATA_DIR, 'secure_exports.json');

function loadSecureExports(): any[] {
  return loadJSON<any[]>(SECURE_EXPORTS_PATH, []);
}

function saveSecureExports(data: any[]): void {
  saveJSON(SECURE_EXPORTS_PATH, data);
}

function encryptWithUserPassword(plaintext: string, password: string): { encrypted: string; salt: string; iv: string; authTag: string } {
  const salt = crypto.randomBytes(32);
  const key = crypto.pbkdf2Sync(password, salt, 100000, 32, 'sha512');
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(plaintext, 'utf-8'), cipher.final()]);
  return {
    encrypted: enc.toString('hex'),
    salt: salt.toString('hex'),
    iv: iv.toString('hex'),
    authTag: cipher.getAuthTag().toString('hex'),
  };
}

function decryptWithUserPassword(encryptedData: string, password: string): string {
  const prefix = 'snsxpdf:v1:';
  if (!encryptedData.startsWith(prefix)) throw new Error('Invalid format');
  const parts = encryptedData.slice(prefix.length).split(':');
  if (parts.length !== 4) throw new Error('Invalid encrypted data');
  const [iv, authTag, salt, ciphertext] = parts;
  const key = crypto.pbkdf2Sync(password, Buffer.from(salt, 'hex'), 100000, 32, 'sha512');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'hex'));
  decipher.setAuthTag(Buffer.from(authTag, 'hex'));
  return Buffer.concat([decipher.update(Buffer.from(ciphertext, 'hex')), decipher.final()]).toString('utf-8');
}

export function exportSecurePDF(docId: string, userId: string, password: string, req: any): { encryptedData: string; snsxHash: string; filename: string } | null {
  const docs = loadJSON<UserDocument[]>(userDocsPath(), []);
  const doc = docs.find(d => d.id === docId && d.userId === userId);
  if (!doc) return null;

  const exportedAt = Date.now();
  const contentHash = crypto.createHash('sha256').update(doc.content, 'utf-8').digest('hex');
  const identityToken = generateIdentityToken(doc.id, userId, exportedAt, contentHash);

  const exportData = JSON.stringify({
    version: 1,
    documentId: doc.id,
    documentName: doc.name,
    content: doc.content,
    signed: doc.signed,
    signedAt: doc.signedAt,
    signatureHex: doc.signatureHex,
    documentHash: doc.documentHash,
    keyFingerprint: doc.keyFingerprint,
    keyId: doc.keyId,
    exportedAt,
    originUserId: userId,
    identityToken,
  });

  const { encrypted, salt, iv, authTag } = encryptWithUserPassword(exportData, password);
  const encryptedData = `snsxpdf:v1:${iv}:${authTag}:${salt}:${encrypted}`;
  const snsxHash = crypto.createHash('sha256').update(encryptedData).digest('hex');

  const records = loadSecureExports();
  records.push({
    snsxHash,
    documentId: doc.id,
    userId,
    documentName: doc.name,
    encryptedData,
    content: doc.content,
    signed: doc.signed,
    signatureHex: doc.signatureHex,
    keyFingerprint: doc.keyFingerprint,
    documentHash: doc.documentHash,
    identityToken,
    exportedAt,
  });
  saveSecureExports(records);

  addTracking(doc.id, userId, 'exported', req, `Secure PDF exported — SNSX Hash: ${snsxHash.slice(0, 12)}…`);

  doc.status = 'exported';
  doc.exportedAt = exportedAt;
  saveJSON(userDocsPath(), docs);

  return {
    encryptedData,
    snsxHash,
    filename: `${doc.name.replace(/[^a-zA-Z0-9_\- ]/g, '')}_snsxsecured.snsxpdf`,
  };
}

export function decryptSecurePDFFile(encryptedData: string, password: string, req: any): { document: any; identityVerified: boolean } | null {
  try {
    const decrypted = decryptWithUserPassword(encryptedData, password);
    const data = JSON.parse(decrypted);
    let identityVerified = false;
    if (data.identityToken && data.documentId && data.originUserId && data.exportedAt) {
      identityVerified = verifyIdentityToken(data.documentId, data.originUserId, data.exportedAt, data.documentHash || '', data.identityToken);
    }
    addTracking(data.documentId || 'unknown', data.originUserId || 'unknown', 'pdf_opened', req,
      `Secure PDF decrypted via file upload (identity: ${identityVerified ? 'verified' : 'unverified'})`);
    if (data.originUserId && data.documentName) {
      notifyUserDocumentViewed(data.originUserId, data.documentName, req?.ip || 'unknown', Date.now());
    }
    return { document: data, identityVerified };
  } catch { return null; }
}

export function getSecureDocumentByHash(snsxHash: string, req: any): { document: any; identityVerified: boolean } | null {
  const records = loadSecureExports();
  const record = records.find((r: any) => r.snsxHash === snsxHash);
  if (!record) return null;
  let identityVerified = false;
  if (record.identityToken && record.documentId && record.userId && record.exportedAt) {
    identityVerified = verifyIdentityToken(record.documentId, record.userId, record.exportedAt, record.documentHash || '', record.identityToken);
  }
  addTracking(record.documentId, record.userId, 'pdf_opened', req,
    `Document viewed via SNSX Hash (identity: ${identityVerified ? 'verified' : 'unverified'})`);
  if (record.userId && record.documentName) {
    notifyUserDocumentViewed(record.userId, record.documentName, req?.ip || 'unknown', Date.now());
  }
  return {
    document: {
      version: 1,
      documentId: record.documentId,
      documentName: record.documentName,
      content: record.content,
      signed: record.signed,
      signatureHex: record.signatureHex,
      keyFingerprint: record.keyFingerprint,
      documentHash: record.documentHash,
      identityToken: record.identityToken,
      exportedAt: record.exportedAt,
      originUserId: record.userId,
    },
    identityVerified,
  };
}

export function togglePdfDownloadPermission(docId: string, userId: string, enabled: boolean): boolean {
  const docs = loadJSON<UserDocument[]>(userDocsPath(), []);
  const idx = docs.findIndex(d => d.id === docId && d.userId === userId);
  if (idx < 0) return false;
  docs[idx].allowPdfDownload = enabled;
  docs[idx].updatedAt = Date.now();
  saveJSON(userDocsPath(), docs);
  return true;
}

export function canDownloadPDF(docId: string): boolean {
  const docs = loadJSON<UserDocument[]>(userDocsPath(), []);
  const doc = docs.find(d => d.id === docId);
  return doc?.allowPdfDownload === true;
}

export function getAnyDocument(docId: string): UserDocument | null {
  const docs = loadJSON<UserDocument[]>(userDocsPath(), []);
  return docs.find(d => d.id === docId) || null;
}

export function parseDeviceInfo(userAgent: string): { browser: string; os: string; device: string } {
  let browser = 'Unknown Browser', os = 'Unknown OS', device = 'Desktop';
  if (/Edg\/\d+/i.test(userAgent)) browser = 'Edge';
  else if (/Firefox\/\d+/i.test(userAgent)) browser = 'Firefox';
  else if (/Chrome\/\d+/i.test(userAgent)) browser = 'Chrome';
  else if (/Safari\/\d+/i.test(userAgent)) browser = 'Safari';
  else if (/OPR\/\d+/i.test(userAgent)) browser = 'Opera';
  if (/Windows NT 10/i.test(userAgent)) os = 'Windows 10';
  else if (/Windows NT 11/i.test(userAgent)) os = 'Windows 11';
  else if (/Mac OS X (\d+[._]\d+)/i.test(userAgent)) os = `macOS ${userAgent.match(/Mac OS X (\d+[._]\d+)/i)![1].replace('_', '.')}`;
  else if (/Mac OS X/i.test(userAgent)) os = 'macOS';
  else if (/Linux.*Android/i.test(userAgent)) os = 'Android';
  else if (/Linux/i.test(userAgent)) os = 'Linux';
  else if (/iOS|iPhone|iPad/i.test(userAgent)) os = 'iOS';
  if (/Mobile|Android|iPhone|iPod/i.test(userAgent)) device = 'Mobile';
  else if (/iPad|Tablet/i.test(userAgent)) device = 'Tablet';
  return { browser, os, device };
}

export function getAllUserActivities(userId: string): any[] {
  const docs = loadJSON<UserDocument[]>(userDocsPath(), []).filter(d => d.userId === userId);
  const docIds = new Set(docs.map(d => d.id));
  const allTracking = loadJSON<DocumentTracking[]>(trackingPath(), [])
    .filter(t => docIds.has(t.documentId))
    .sort((a, b) => b.timestamp - a.timestamp)
    .map(t => {
      const doc = docs.find(d => d.id === t.documentId);
      const deviceInfo = parseDeviceInfo(t.userAgent);
      return {
        ...t,
        documentName: doc?.name || 'Unknown',
        deviceInfo,
        timestampISO: new Date(t.timestamp).toISOString(),
      };
    });
  return allTracking;
}

const userNotificationSockets = new Map<string, Set<any>>();

export function registerNotificationSocket(userId: string, ws: any): void {
  if (!userNotificationSockets.has(userId)) {
    userNotificationSockets.set(userId, new Set());
  }
  userNotificationSockets.get(userId)!.add(ws);
  ws.on('close', () => {
    const sockets = userNotificationSockets.get(userId);
    if (sockets) {
      sockets.delete(ws);
      if (sockets.size === 0) userNotificationSockets.delete(userId);
    }
  });
}

export function notifyUserDocumentViewed(ownerUserId: string, documentName: string, viewerIp: string, timestamp: number): void {
  const sockets = userNotificationSockets.get(ownerUserId);
  if (!sockets || sockets.size === 0) return;
  const notification = JSON.stringify({
    type: 'document_viewed',
    documentName,
    viewerIp,
    timestamp,
    message: `Your document "${documentName}" was viewed from IP ${viewerIp} at ${new Date(timestamp).toLocaleString()}`,
  });
  for (const ws of sockets) {
    try { if (ws.readyState === 1) ws.send(notification); } catch { /* ignore */ }
  }
}

export function getUserNotificationSockets(): Map<string, Set<any>> {
  return userNotificationSockets;
}

export function hasUserNotificationSocket(userId: string): boolean {
  return userNotificationSockets.has(userId) && userNotificationSockets.get(userId)!.size > 0;
}
