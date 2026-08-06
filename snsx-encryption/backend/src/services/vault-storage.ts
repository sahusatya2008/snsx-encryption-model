import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { storageCrypt } from './crypt';

const VAULT_DIR = path.resolve(__dirname, '../../data/vault');
const TTL_CLEANUP_MS = 300_000;

interface VaultMeta {
  id: string;
  name: string;
  type: string;
  size: number;
  createdAt: number;
  expiresAt: number | null;
  accessCount: number;
  selfDestruct: boolean;
  hmac: string;
}

export class VaultStorage {
  private items: Map<string, VaultMeta> = new Map();

  constructor() {
    this.ensureDirectories();
    this.loadIndex();
    this.startCleanup();
  }

  private ensureDirectories(): void {
    if (!fs.existsSync(VAULT_DIR)) {
      fs.mkdirSync(VAULT_DIR, { recursive: true });
    }
    try { fs.chmodSync(VAULT_DIR, 0o700); } catch {}
  }

  store(id: string, name: string, type: string, data: any, selfDestruct: boolean, expiresIn: number | null): VaultMeta {
    const payloadJson = JSON.stringify(data);
    const payloadBuffer = Buffer.from(payloadJson, 'utf-8');
    const encrypted = storageCrypt.encrypt(payloadBuffer);
    const hmac = storageCrypt.hmac(encrypted);

    const vaultPath = path.join(VAULT_DIR, `${id}.vault`);
    fs.writeFileSync(vaultPath, encrypted, { mode: 0o600 });

    const meta: VaultMeta = {
      id,
      name: name || 'unnamed',
      type: type || 'unknown',
      size: Buffer.from(payloadJson).length,
      createdAt: Date.now(),
      expiresAt: expiresIn ? Date.now() + expiresIn * 1000 : null,
      accessCount: 0,
      selfDestruct: selfDestruct || false,
      hmac,
    };

    this.items.set(id, meta);
    this.saveMeta(meta);
    this.saveIndex();
    return meta;
  }

  retrieve(id: string): { meta: VaultMeta; payload: any } | null {
    const meta = this.items.get(id);
    if (!meta) return null;
    if (meta.expiresAt && Date.now() > meta.expiresAt) {
      this.destroy(id);
      return null;
    }

    const vaultPath = path.join(VAULT_DIR, `${id}.vault`);
    if (!fs.existsSync(vaultPath)) {
      this.destroy(id);
      return null;
    }

    try {
      const encrypted = fs.readFileSync(vaultPath);
      if (!storageCrypt.verifyHmac(encrypted, meta.hmac)) {
        this.destroy(id);
        return null;
      }

      const decrypted = storageCrypt.decrypt(encrypted);
      const payload = JSON.parse(decrypted.toString('utf-8'));
      storageCrypt.secureWipe(decrypted);

      meta.accessCount++;
      this.saveMeta(meta);
      this.saveIndex();

      if (meta.selfDestruct) {
        this.destroy(id);
      }

      return { meta, payload };
    } catch {
      this.destroy(id);
      return null;
    }
  }

  getMeta(id: string): VaultMeta | null {
    const meta = this.items.get(id);
    if (!meta) return null;
    if (meta.expiresAt && Date.now() > meta.expiresAt) {
      this.destroy(id);
      return null;
    }
    return { ...meta };
  }

  list(): { id: string; name: string; type: string; size: number; createdAt: number }[] {
    const now = Date.now();
    const result: { id: string; name: string; type: string; size: number; createdAt: number }[] = [];
    for (const [id, meta] of this.items) {
      if (meta.expiresAt && now > meta.expiresAt) {
        this.destroy(id);
        continue;
      }
      result.push({ id: meta.id, name: meta.name, type: meta.type, size: meta.size, createdAt: meta.createdAt });
    }
    return result;
  }

  destroy(id: string): boolean {
    const meta = this.items.get(id);
    if (!meta) return false;
    this.items.delete(id);
    const vaultPath = path.join(VAULT_DIR, `${id}.vault`);
    storageCrypt.secureDelete(vaultPath);
    const metaPath = path.join(VAULT_DIR, `${id}.meta`);
    if (fs.existsSync(metaPath)) fs.unlinkSync(metaPath);
    this.saveIndex();
    return true;
  }

  private saveMeta(meta: VaultMeta): void {
    const metaPath = path.join(VAULT_DIR, `${meta.id}.meta`);
    fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), { mode: 0o600 });
  }

  private saveIndex(): void {
    const indexPath = path.join(VAULT_DIR, 'index');
    const index: Record<string, VaultMeta> = {};
    for (const [id, meta] of this.items) index[id] = meta;
    const json = JSON.stringify(index);
    const encrypted = storageCrypt.encrypt(Buffer.from(json, 'utf-8'));
    fs.writeFileSync(indexPath, encrypted, { mode: 0o600 });
  }

  private loadIndex(): void {
    const indexPath = path.join(VAULT_DIR, 'index');
    if (!fs.existsSync(indexPath)) return;
    try {
      const encrypted = fs.readFileSync(indexPath);
      const decrypted = storageCrypt.decrypt(encrypted);
      const data = JSON.parse(decrypted.toString('utf-8'));
      storageCrypt.secureWipe(decrypted);
      const now = Date.now();
      for (const [id, meta] of Object.entries(data)) {
        const m = meta as any;
        if (m.expiresAt && now > m.expiresAt) {
          this.destroy(id);
          continue;
        }
        this.items.set(id, m as VaultMeta);
      }
    } catch { /* ignore corrupt index */ }
  }

  private startCleanup(): void {
    setInterval(() => {
      const now = Date.now();
      for (const [id, meta] of this.items) {
        if (meta.expiresAt && now > meta.expiresAt) {
          this.destroy(id);
        }
      }
                                    
      try {
        const files = fs.readdirSync(VAULT_DIR);
        for (const file of files) {
          if (file.endsWith('.vault') && !file.startsWith('.')) {
            const id = file.replace('.vault', '');
            if (!this.items.has(id)) {
              storageCrypt.secureDelete(path.join(VAULT_DIR, file));
            }
          }
        }
      } catch {}
    }, TTL_CLEANUP_MS);
  }
}

export const vaultStorage = new VaultStorage();
