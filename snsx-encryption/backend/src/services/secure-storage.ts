import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { storageCrypt } from './crypt';

const STORAGE_DIR = path.resolve(__dirname, '../../data/secure-shares');
const TTL_MS = 86_400_000;

interface ShareEntry {
  shareCode: string;
  filename: string;
  originalName: string;
  passwordHash: string;
  createdAt: number;
  downloaded: boolean;
  hmac: string;
}

export class SecureStorage {
  private entries: Map<string, ShareEntry> = new Map();

  constructor() {
    this.ensureDirectories();
    this.loadIndex();
    this.startCleanup();
  }

  private ensureDirectories(): void {
    if (!fs.existsSync(STORAGE_DIR)) {
      fs.mkdirSync(STORAGE_DIR, { recursive: true });
    }
    try { fs.chmodSync(STORAGE_DIR, 0o700); } catch {}
    const dataDir = path.resolve(__dirname, '../../data');
    if (fs.existsSync(dataDir)) {
      try { fs.chmodSync(dataDir, 0o700); } catch {}
    }
  }

  generateShareCode(): string {
    const raw = crypto.randomBytes(8).toString('base64url').replace(/[^a-zA-Z0-9]/g, '').slice(0, 10);
    return `snsx_share_${raw}`;
  }

  hashPassword(password: string): string {
    const salt = crypto.createHash('sha256').update('snsx-secure-share').digest('hex').slice(0, 16);
    return crypto.pbkdf2Sync(password, salt, 100000, 32, 'sha512').toString('hex');
  }

  store(shareCode: string, originalName: string, password: string, encryptedPayload: any): void {
    const payloadJson = JSON.stringify(encryptedPayload);
    const payloadBuffer = Buffer.from(payloadJson, 'utf-8');

    const encrypted = storageCrypt.encrypt(payloadBuffer);
    const hmac = storageCrypt.hmac(encrypted);

    const entry: ShareEntry = {
      shareCode,
      filename: `${shareCode}.enc`,
      originalName,
      passwordHash: this.hashPassword(password),
      createdAt: Date.now(),
      downloaded: false,
      hmac,
    };

    const payloadPath = path.join(STORAGE_DIR, entry.filename);
    fs.writeFileSync(payloadPath, encrypted, { mode: 0o600 });

    this.entries.set(shareCode, entry);
    this.saveEntry(entry);
    this.saveIndex();
  }

  retrieve(shareCode: string, password: string): { payload: any; originalName: string } | null {
    const entry = this.entries.get(shareCode);
    if (!entry) return null;
    if (entry.downloaded) return null;
    if (Date.now() - entry.createdAt > TTL_MS) {
      this.deleteEntry(shareCode);
      return null;
    }
    const pwHash = this.hashPassword(password);
    if (pwHash !== entry.passwordHash) return null;

    const payloadPath = path.join(STORAGE_DIR, entry.filename);
    if (!fs.existsSync(payloadPath)) {
      this.deleteEntry(shareCode);
      return null;
    }

    try {
      const encrypted = fs.readFileSync(payloadPath);

      if (!storageCrypt.verifyHmac(encrypted, entry.hmac)) {
        this.deleteEntry(shareCode);
        return null;
      }

      const decrypted = storageCrypt.decrypt(encrypted);
      const payload = JSON.parse(decrypted.toString('utf-8'));
      storageCrypt.secureWipe(decrypted);
      return { payload, originalName: entry.originalName };
    } catch {
      this.deleteEntry(shareCode);
      return null;
    }
  }

  markDownloaded(shareCode: string): void {
    const entry = this.entries.get(shareCode);
    if (!entry) return;
    entry.downloaded = true;
    this.saveEntry(entry);
    this.saveIndex();
    setImmediate(() => this.deleteEntry(shareCode));
  }

  private deleteEntry(shareCode: string): void {
    const entry = this.entries.get(shareCode);
    if (!entry) return;
    this.entries.delete(shareCode);
    const payloadPath = path.join(STORAGE_DIR, entry.filename);
    storageCrypt.secureDelete(payloadPath);
    const metaPath = path.join(STORAGE_DIR, `${shareCode}.json`);
    if (fs.existsSync(metaPath)) fs.unlinkSync(metaPath);
    this.saveIndex();
  }

  private saveEntry(entry: ShareEntry): void {
                                                                             
    const safeEntry = { ...entry };
    const metaPath = path.join(STORAGE_DIR, `${entry.shareCode}.json`);
    fs.writeFileSync(metaPath, JSON.stringify(safeEntry, null, 2), { mode: 0o600 });
  }

  private saveIndex(): void {
    const encryptedIndexPath = path.join(STORAGE_DIR, 'index');
    const index: Record<string, ShareEntry> = {};
    for (const [code, entry] of this.entries) index[code] = entry;
    const json = JSON.stringify(index);
    const encrypted = storageCrypt.encrypt(Buffer.from(json, 'utf-8'));
    fs.writeFileSync(encryptedIndexPath, encrypted, { mode: 0o600 });
  }

  private loadIndex(): void {
    const indexPath = path.join(STORAGE_DIR, 'index');
    if (!fs.existsSync(indexPath)) return;
    try {
      const encrypted = fs.readFileSync(indexPath);
      const decrypted = storageCrypt.decrypt(encrypted);
      const data = JSON.parse(decrypted.toString('utf-8'));
      storageCrypt.secureWipe(decrypted);
      for (const [code, entry] of Object.entries(data)) {
        const e = entry as any;
        if (e.downloaded || Date.now() - e.createdAt > TTL_MS) {
          this.deleteEntry(code);
          continue;
        }
        this.entries.set(code, e as ShareEntry);
      }
    } catch { /* ignore corrupt index */ }
  }

  private startCleanup(): void {
    setInterval(() => {
      const now = Date.now();
      for (const [code, entry] of this.entries) {
        if (entry.downloaded || now - entry.createdAt > TTL_MS) {
          this.deleteEntry(code);
        }
      }
                                       
      try {
        const files = fs.readdirSync(STORAGE_DIR);
        for (const file of files) {
          if (file.endsWith('.enc') && !file.startsWith('.')) {
            const shareCode = file.replace('.enc', '');
            if (!this.entries.has(shareCode)) {
              storageCrypt.secureDelete(path.join(STORAGE_DIR, file));
            }
          }
        }
      } catch {}
    }, 300_000);
  }
}

export const secureStorage = new SecureStorage();
