import crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

const DATA_DIR = path.resolve(__dirname, '../../data/docsign');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });

export interface SigningKey {
  id: string;
  name: string;
  publicKey: string;       
  privateKey: string;                   
  iv: string;
  authTag: string;
  fingerprint: string;
  createdAt: number;
}

export interface SignedDocument {
  id: string;
  name: string;
  documentHash: string;              
  signedAt: string;
  signature: string;       
  keyId: string;
  keyFingerprint: string;
  data: string;                                                     
  verified: boolean;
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

function keysPath(): string {
  return path.join(DATA_DIR, 'keys.json');
}

function docsPath(): string {
  return path.join(DATA_DIR, 'documents.json');
}

function loadKeys(): SigningKey[] {
  if (!fs.existsSync(keysPath())) return [];
  return JSON.parse(fs.readFileSync(keysPath(), 'utf-8'));
}

function saveKeys(keys: SigningKey[]): void {
  fs.writeFileSync(keysPath(), JSON.stringify(keys, null, 2), { mode: 0o600 });
}

function loadDocuments(): SignedDocument[] {
  if (!fs.existsSync(docsPath())) return [];
  return JSON.parse(fs.readFileSync(docsPath(), 'utf-8'));
}

function saveDocuments(docs: SignedDocument[]): void {
  fs.writeFileSync(docsPath(), JSON.stringify(docs, null, 2), { mode: 0o600 });
}

function encryptPrivateKey(key: Buffer): { encrypted: string; iv: string; authTag: string } {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', Buffer.from(MASTER_KEY, 'hex'), iv);
  const enc = Buffer.concat([cipher.update(key), cipher.final()]);
  return { encrypted: enc.toString('hex'), iv: iv.toString('hex'), authTag: cipher.getAuthTag().toString('hex') };
}

function decryptPrivateKey(encrypted: string, iv: string, authTag: string): Buffer {
  const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(MASTER_KEY, 'hex'), Buffer.from(iv, 'hex'));
  decipher.setAuthTag(Buffer.from(authTag, 'hex'));
  return Buffer.concat([decipher.update(Buffer.from(encrypted, 'hex')), decipher.final()]);
}

export function generateSigningKey(name: string): SigningKey {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'der' },
    privateKeyEncoding: { type: 'pkcs8', format: 'der' },
  });

  const enc = encryptPrivateKey(privateKey);
  const fingerprint = crypto.createHash('sha256').update(publicKey).digest('hex').slice(0, 16);

  const key: SigningKey = {
    id: 'dsk_' + crypto.randomBytes(12).toString('hex'),
    name,
    publicKey: publicKey.toString('hex'),
    privateKey: enc.encrypted,
    iv: enc.iv,
    authTag: enc.authTag,
    fingerprint,
    createdAt: Date.now(),
  };

  const keys = loadKeys();
  keys.push(key);
  saveKeys(keys);
  return key;
}

export function getSigningKeys(): SigningKey[] {
  return loadKeys().map(k => ({
    ...k,
    privateKey: '[ENCRYPTED]',
  }));
}

export function signDocument(keyId: string, document: string, name?: string): SignedDocument | null {
  const keys = loadKeys();
  const keyRecord = keys.find(k => k.id === keyId);
  if (!keyRecord) return null;

  const privateKeyDer = decryptPrivateKey(keyRecord.privateKey, keyRecord.iv, keyRecord.authTag);

  const docHash = crypto.createHash('sha256').update(document, 'utf-8').digest();
  const docBuf = Buffer.from(document, 'utf-8');

  const privateKey = crypto.createPrivateKey({ key: privateKeyDer, format: 'der', type: 'pkcs8' });
  const signature = crypto.sign(null, docBuf, privateKey);

  const signedDoc: SignedDocument = {
    id: 'doc_' + crypto.randomBytes(12).toString('hex'),
    name: name || `Document_${Date.now()}`,
    documentHash: docHash.toString('hex'),
    signedAt: new Date().toISOString(),
    signature: signature.toString('hex'),
    keyId: keyRecord.id,
    keyFingerprint: keyRecord.fingerprint,
    data: document,
    verified: true,
  };

  const docs = loadDocuments();
  docs.push(signedDoc);
  saveDocuments(docs);
  return signedDoc;
}

export function verifyDocument(document: string, signature: string, publicKeyHex: string): boolean {
  try {
    const docHash = crypto.createHash('sha256').update(document, 'utf-8').digest();
    const docBuf = Buffer.from(document, 'utf-8');
    const publicKeyDer = Buffer.from(publicKeyHex, 'hex');
    const publicKey = crypto.createPublicKey({ key: publicKeyDer, format: 'der', type: 'spki' });
    const sigBuf = Buffer.from(signature, 'hex');
    return crypto.verify(null, docBuf, publicKey, sigBuf);
  } catch {
    return false;
  }
}

export function verifyDocumentById(docId: string): { valid: boolean; signedDoc?: SignedDocument } | null {
  const docs = loadDocuments();
  const doc = docs.find(d => d.id === docId);
  if (!doc) return null;

  const keys = loadKeys();
  const keyRecord = keys.find(k => k.id === doc.keyId);
  if (!keyRecord) return { valid: false, signedDoc: doc };

  const valid = verifyDocument(doc.data, doc.signature, keyRecord.publicKey);
  return { valid, signedDoc: doc };
}

export function getDocuments(): SignedDocument[] {
  return loadDocuments().reverse();
}

export function deleteDocument(docId: string): boolean {
  const docs = loadDocuments();
  const idx = docs.findIndex(d => d.id === docId);
  if (idx < 0) return false;
  docs.splice(idx, 1);
  saveDocuments(docs);
  return true;
}

export function signBulk(keyId: string, documents: { name: string; content: string }[]): SignedDocument[] {
  const results: SignedDocument[] = [];
  for (const doc of documents) {
    const signed = signDocument(keyId, doc.content, doc.name);
    if (signed) results.push(signed);
  }
  return results;
}

export function generateVerificationQR(signedDoc: SignedDocument): { qrData: string; url: string } {
  const payload = JSON.stringify({
    v: 1,
    id: signedDoc.id,
    h: signedDoc.documentHash,
    s: signedDoc.signature,
    kf: signedDoc.keyFingerprint,
  });
  return {
    qrData: payload,
    url: `/api/docsign/verify/${signedDoc.id}`,
  };
}

export function getStats(): { totalKeys: number; totalDocuments: number; lastSigned: string | null } {
  const keys = loadKeys();
  const docs = loadDocuments();
  return {
    totalKeys: keys.length,
    totalDocuments: docs.length,
    lastSigned: docs.length > 0 ? docs[docs.length - 1].signedAt : null,
  };
}
