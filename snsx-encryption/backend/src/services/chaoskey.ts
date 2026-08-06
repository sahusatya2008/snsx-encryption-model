import crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

const DATA_DIR = path.resolve(__dirname, '../../data/chaoskey');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });

const MASTER_KEY = process.env.CHAOSKEY_MASTER_KEY || crypto.randomBytes(32).toString('hex');

interface ChaosKeyEntry {
  keyId: string;
  accessToken: string;
  encryptedDataKey: string;
  iv: string;
  ciphertext: string;
  authTag: string;
  dataKeyIv: string;
  dataKeyAuthTag: string;
  createdAt: number;
  accessed: boolean;
  accessCount: number;
  maxAccess: number;
  expiresAt: number;
  size: number;
}

function keyPath(keyId: string): string {
  return path.join(DATA_DIR, `${keyId}.json`);
}

function loadEntry(keyId: string): ChaosKeyEntry | null {
  const p = keyPath(keyId);
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, 'utf-8'));
}

function saveEntry(entry: ChaosKeyEntry): void {
  fs.writeFileSync(keyPath(entry.keyId), JSON.stringify(entry), { mode: 0o600 });
}

function wipeFile(p: string): void {
  try {
    const size = fs.statSync(p).size;
    const zeros = Buffer.alloc(Math.min(size, 4096));
    const fd = fs.openSync(p, 'w');
    for (let written = 0; written < size; written += zeros.length) {
      fs.writeSync(fd, zeros, 0, Math.min(zeros.length, size - written), written);
    }
    fs.closeSync(fd);
    fs.unlinkSync(p);
  } catch { try { fs.unlinkSync(p); } catch {} }
}

function generateAccessToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function encryptWithChaosKey(data: string, maxAccess: number = 1, expiresInMs: number = 86400000): {
  keyId: string;
  accessToken: string;
  ciphertext: string;
} {
  const keyId = 'ck_' + crypto.randomBytes(12).toString('hex');
  const dataKey = crypto.randomBytes(32);
  const dataKeyIv = crypto.randomBytes(12);
  const accessToken = generateAccessToken();
  const accessTokenHash = crypto.createHash('sha256').update(accessToken).digest();

  const cipher = crypto.createCipheriv('aes-256-gcm', dataKey, dataKeyIv);
  const enc = Buffer.concat([cipher.update(Buffer.from(data, 'utf-8')), cipher.final()]);
  const dataAuthTag = cipher.getAuthTag();

  const masterKeyBuf = Buffer.from(MASTER_KEY, 'hex');
  const keyIv = crypto.randomBytes(12);
  const keyCipher = crypto.createCipheriv('aes-256-gcm', masterKeyBuf, keyIv);
  const encDataKey = Buffer.concat([keyCipher.update(dataKey), keyCipher.final()]);
  const keyAuthTag = keyCipher.getAuthTag();

  const entry: ChaosKeyEntry = {
    keyId,
    accessToken: accessTokenHash.toString('hex'),
    encryptedDataKey: encDataKey.toString('hex'),
    iv: keyIv.toString('hex'),
    ciphertext: enc.toString('hex'),
    authTag: dataAuthTag.toString('hex'),
    dataKeyIv: dataKeyIv.toString('hex'),
    dataKeyAuthTag: keyAuthTag.toString('hex'),
    createdAt: Date.now(),
    accessed: false,
    accessCount: 0,
    maxAccess,
    expiresAt: Date.now() + expiresInMs,
    size: Buffer.byteLength(data, 'utf-8'),
  };

  saveEntry(entry);

  return { keyId, accessToken, ciphertext: enc.toString('hex') };
}

export function decryptWithChaosKey(keyId: string, accessToken: string): {
  data: string;
  remainingAccess: number;
} | null {
  const entry = loadEntry(keyId);
  if (!entry) return null;

  if (Date.now() > entry.expiresAt) {
    wipeFile(keyPath(keyId));
    return null;
  }

  if (entry.accessCount >= entry.maxAccess) {
    return null;
  }

  const tokenHash = crypto.createHash('sha256').update(accessToken).digest('hex');
  if (tokenHash !== entry.accessToken) return null;

  const masterKeyBuf = Buffer.from(MASTER_KEY, 'hex');
  try {
    const keyDecipher = crypto.createDecipheriv('aes-256-gcm', masterKeyBuf, Buffer.from(entry.iv, 'hex'));
    keyDecipher.setAuthTag(Buffer.from(entry.dataKeyAuthTag, 'hex'));
    const dataKey = Buffer.concat([
      keyDecipher.update(Buffer.from(entry.encryptedDataKey, 'hex')),
      keyDecipher.final(),
    ]);

    const dataDecipher = crypto.createDecipheriv('aes-256-gcm', dataKey, Buffer.from(entry.dataKeyIv, 'hex'));
    dataDecipher.setAuthTag(Buffer.from(entry.authTag, 'hex'));
    const plaintext = Buffer.concat([
      dataDecipher.update(Buffer.from(entry.ciphertext, 'hex')),
      dataDecipher.final(),
    ]);

    entry.accessCount++;
    entry.accessed = true;

    if (entry.accessCount >= entry.maxAccess) {
      wipeFile(keyPath(keyId));
    } else {
      saveEntry(entry);
    }

    const remaining = entry.maxAccess - entry.accessCount;
    return { data: plaintext.toString('utf-8'), remainingAccess: remaining };
  } catch {
    return null;
  }
}

export function getKeyStatus(keyId: string): { exists: boolean; accessed: boolean; remainingAccess: number } | null {
  const entry = loadEntry(keyId);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    wipeFile(keyPath(keyId));
    return { exists: false, accessed: false, remainingAccess: 0 };
  }
  return {
    exists: true,
    accessed: entry.accessed,
    remainingAccess: entry.maxAccess - entry.accessCount,
  };
}

export function revokeKey(keyId: string): boolean {
  const p = keyPath(keyId);
  if (!fs.existsSync(p)) return false;
  wipeFile(p);
  return true;
}

export function cleanExpired(): number {
  let cleaned = 0;
  if (!fs.existsSync(DATA_DIR)) return 0;
  for (const f of fs.readdirSync(DATA_DIR)) {
    if (!f.endsWith('.json')) continue;
    try {
      const entry = JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf-8')) as ChaosKeyEntry;
      if (Date.now() > entry.expiresAt || entry.accessCount >= entry.maxAccess) {
        wipeFile(path.join(DATA_DIR, f));
        cleaned++;
      }
    } catch { continue; }
  }
  return cleaned;
}
