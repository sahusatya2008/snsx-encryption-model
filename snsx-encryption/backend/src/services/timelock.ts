import crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

const DATA_DIR = path.resolve(__dirname, '../../data/timelock');
const MASTER_KEY = process.env.TIMELOCK_MASTER_KEY || crypto.randomBytes(32).toString('hex');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });

const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x = (x << 1) ^ (x & 0x80 ? 0x11d : 0);
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
})();

function gfAdd(a: number, b: number) { return a ^ b; }

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return EXP[LOG[a] + LOG[b]];
}

function gfDiv(a: number, b: number): number {
  if (b === 0) throw new Error('Division by zero');
  if (a === 0) return 0;
  return EXP[(LOG[a] - LOG[b] + 255) % 255];
}

function evalPoly(coeffs: number[], x: number): number {
  let result = coeffs[coeffs.length - 1];
  for (let i = coeffs.length - 2; i >= 0; i--) {
    result = gfAdd(gfMul(result, x), coeffs[i]);
  }
  return result;
}

function lagrangeZero(points: { x: number; y: number }[]): number {
  let result = 0;
  for (let i = 0; i < points.length; i++) {
    let num = 1;
    let den = 1;
    for (let j = 0; j < points.length; j++) {
      if (i === j) continue;
      num = gfMul(num, points[j].x);
      den = gfMul(den, gfAdd(points[j].x, points[i].x));
    }
    result = gfAdd(result, gfMul(points[i].y, gfDiv(num, den)));
  }
  return result;
}

export function createShares(secret: Buffer, numShares: number, threshold: number): { id: number; data: Buffer }[] {
  if (threshold < 2) throw new Error('Threshold must be >= 2');
  if (numShares < threshold) throw new Error('numShares must be >= threshold');
  if (secret.length === 0) throw new Error('Secret cannot be empty');
  if (threshold > 255) throw new Error('Threshold must be <= 255');

  const shares: { x: number; data: number[] }[] = [];
  for (let i = 0; i < numShares; i++) shares.push({ x: i + 1, data: [] });

  for (let byteIdx = 0; byteIdx < secret.length; byteIdx++) {
    const coeffs: number[] = [secret[byteIdx]];
    for (let i = 1; i < threshold; i++) coeffs.push(crypto.randomInt(256));
    for (let sIdx = 0; sIdx < numShares; sIdx++) {
      shares[sIdx].data.push(evalPoly(coeffs, shares[sIdx].x));
    }
  }

  return shares.map((s, i) => ({ id: i + 1, data: Buffer.from(s.data) }));
}

export function recoverSecret(shareData: { id: number; data: Buffer }[], threshold: number): Buffer {
  if (shareData.length < threshold) throw new Error(`Need at least ${threshold} shares, got ${shareData.length}`);
  const bytes: number[] = [];
  for (let byteIdx = 0; byteIdx < shareData[0].data.length; byteIdx++) {
    const pts = shareData.map(s => ({ x: s.id, y: s.data[byteIdx] }));
    bytes.push(lagrangeZero(pts));
  }
  return Buffer.from(bytes);
}

export interface VaultConfig {
  id: string;
  name: string;
  encryptedSecret: string;
  encryptedKeyShares: { id: number; encryptedData: string }[];
  numShares: number;
  threshold: number;
  heartbeatInterval: number;
  lastHeartbeat: number;
  createdAt: number;
  expiresAt: number;
  status: 'active' | 'released' | 'claimed';
  ownerId: string;
  ownerHint: string;
}

function encryptBuffer(plaintext: Buffer, key: Buffer): { ciphertext: string; iv: string; authTag: string } {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    ciphertext: enc.toString('hex'),
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
  };
}

function decryptBuffer(encrypted: string, iv: string, authTag: string, key: Buffer): Buffer {
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'hex'));
  decipher.setAuthTag(Buffer.from(authTag, 'hex'));
  return Buffer.concat([decipher.update(Buffer.from(encrypted, 'hex')), decipher.final()]);
}

function encryptString(plaintext: string, keyHex: string): string {
  const key = Buffer.from(keyHex, 'hex');
  const { ciphertext, iv, authTag } = encryptBuffer(Buffer.from(plaintext, 'utf-8'), key);
  return `${iv}:${authTag}:${ciphertext}`;
}

function decryptString(encrypted: string, keyHex: string): string {
  const parts = encrypted.split(':');
  if (parts.length !== 3) throw new Error('Invalid encrypted format');
  const [iv, authTag, ciphertext] = parts;
  const key = Buffer.from(keyHex, 'hex');
  return decryptBuffer(ciphertext, iv, authTag, key).toString('utf-8');
}

function vaultPath(id: string): string {
  return path.join(DATA_DIR, `${id}.json`);
}

function loadVault(id: string): VaultConfig | null {
  const p = vaultPath(id);
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, 'utf-8'));
}

function saveVault(vault: VaultConfig): void {
  fs.writeFileSync(vaultPath(vault.id), JSON.stringify(vault, null, 2), { mode: 0o600 });
}

export function createVault(params: {
  name: string;
  secret: string;
  ownerId: string;
  ownerHint: string;
  numShares: number;
  threshold: number;
  heartbeatMinutes: number;
  expiresAfterMinutes: number;
  recipients: { id: string; label: string }[];
}): { id: string; shares: { id: number; share: string }[] } {
  const id = 'tl_' + crypto.randomBytes(16).toString('hex');
  const wrappingKey = crypto.randomBytes(32);
  const enc = encryptBuffer(Buffer.from(params.secret, 'utf-8'), wrappingKey);
  const encryptedSecret = `${enc.iv}:${enc.authTag}:${enc.ciphertext}`;

  const shareCount = params.numShares || 5;
  const threshold = params.threshold || 3;
  const keyShares = createShares(wrappingKey, shareCount, threshold);

  const masterKeyBuf = Buffer.from(MASTER_KEY, 'hex');
  const encryptedKeyShares = keyShares.map(ks => {
    const encShare = encryptBuffer(ks.data, masterKeyBuf);
    return { id: ks.id, encryptedData: `${encShare.iv}:${encShare.authTag}:${encShare.ciphertext}` };
  });

  const now = Date.now();
  const vault: VaultConfig = {
    id,
    name: params.name,
    encryptedSecret,
    encryptedKeyShares,
    numShares: shareCount,
    threshold,
    heartbeatInterval: params.heartbeatMinutes * 60 * 1000,
    lastHeartbeat: now,
    createdAt: now,
    expiresAt: now + params.expiresAfterMinutes * 60 * 1000,
    status: 'active',
    ownerId: params.ownerId,
    ownerHint: params.ownerHint,
  };

  saveVault(vault);

  return {
    id,
    shares: keyShares.map((ks, i) => ({
      id: ks.id,
      share: ks.data.toString('hex'),
    })),
  };
}

export function sendHeartbeat(vaultId: string): { status: string; remainingMs: number } | null {
  const vault = loadVault(vaultId);
  if (!vault) return null;
  if (vault.status !== 'active') return { status: vault.status, remainingMs: 0 };

  vault.lastHeartbeat = Date.now();
  saveVault(vault);

  const remainingMs = vault.expiresAt - vault.lastHeartbeat;
  return { status: 'active', remainingMs };
}

export function getVaultInfo(vaultId: string): VaultConfig | null {
  return loadVault(vaultId);
}

export function accessVault(vaultId: string, shares: { id: number; share: string }[]): { secret: string; name: string } | null {
  const vault = loadVault(vaultId);
  if (!vault) return null;
  if (vault.status === 'released' || vault.status === 'claimed') {
    const now = Date.now();
    if (vault.status !== 'released' && now < vault.expiresAt) {
      if (now - vault.lastHeartbeat < vault.heartbeatInterval) {
        return null;
      }
    }
  }

  if (shares.length < vault.threshold) return null;

  const masterKeyBuf = Buffer.from(MASTER_KEY, 'hex');
  const decryptedShares: { id: number; data: Buffer }[] = [];

  for (const userShare of shares) {
    const encShare = vault.encryptedKeyShares.find(eks => eks.id === userShare.id);
    if (!encShare) continue;
    const parts = encShare.encryptedData.split(':');
    if (parts.length !== 3) continue;
    const [iv, authTag, ciphertext] = parts;
    try {
      const data = decryptBuffer(ciphertext, iv, authTag, masterKeyBuf);
      decryptedShares.push({ id: userShare.id, data });
    } catch { continue; }
  }

  if (decryptedShares.length < vault.threshold) return null;

  const wrappingKey = recoverSecret(decryptedShares, vault.threshold);

  const encParts = vault.encryptedSecret.split(':');
  if (encParts.length !== 3) throw new Error('Invalid encrypted secret format');
  const secret = decryptBuffer(encParts[2], encParts[0], encParts[1], wrappingKey).toString('utf-8');

  vault.status = 'claimed';
  saveVault(vault);

  return { secret, name: vault.name };
}

export function releaseVault(vaultId: string): { secret: string; name: string } | null {
  const vault = loadVault(vaultId);
  if (!vault) return null;
  if (vault.status === 'claimed') return null;

  const now = Date.now();
  if (now - vault.lastHeartbeat < vault.heartbeatInterval && now < vault.expiresAt) return null;

  vault.status = 'released';
  saveVault(vault);

  const masterKeyBuf = Buffer.from(MASTER_KEY, 'hex');
  const decryptedShares: { id: number; data: Buffer }[] = [];

  for (const encShare of vault.encryptedKeyShares) {
    const parts = encShare.encryptedData.split(':');
    if (parts.length !== 3) continue;
    const [iv, authTag, ciphertext] = parts;
    try {
      const data = decryptBuffer(ciphertext, iv, authTag, masterKeyBuf);
      decryptedShares.push({ id: encShare.id, data });
    } catch { continue; }
  }

  if (decryptedShares.length < vault.threshold) return null;

  const wrappingKey = recoverSecret(decryptedShares, vault.threshold);

  const encParts = vault.encryptedSecret.split(':');
  if (encParts.length !== 3) return null;
  const secret = decryptBuffer(encParts[2], encParts[0], encParts[1], wrappingKey).toString('utf-8');

  return { secret, name: vault.name };
}

export function listVaults(ownerId?: string): VaultConfig[] {
  if (!fs.existsSync(DATA_DIR)) return [];
  const files = fs.readdirSync(DATA_DIR).filter(f => f.endsWith('.json'));
  const vaults: VaultConfig[] = [];
  for (const f of files) {
    try {
      const v = JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf-8'));
      if (!ownerId || v.ownerId === ownerId) vaults.push(v);
    } catch { continue; }
  }
  return vaults;
}

export function checkExpiredVaults(): { released: string[] } {
  const vaults = listVaults();
  const released: string[] = [];
  for (const v of vaults) {
    if (v.status !== 'active') continue;
    const now = Date.now();
    const sinceLastHb = now - v.lastHeartbeat;
    if (sinceLastHb > v.heartbeatInterval && now > v.expiresAt) {
      try {
        releaseVault(v.id);
        released.push(v.id);
      } catch { continue; }
    }
  }
  return { released };
}

export function destroyVault(vaultId: string): boolean {
  const p = vaultPath(vaultId);
  if (!fs.existsSync(p)) return false;
  const size = fs.statSync(p).size;
  const zeros = Buffer.alloc(Math.min(size, 4096));
  const fd = fs.openSync(p, 'w');
  for (let written = 0; written < size; written += zeros.length) {
    fs.writeSync(fd, zeros, 0, Math.min(zeros.length, size - written), written);
  }
  fs.closeSync(fd);
  fs.unlinkSync(p);
  return true;
}
