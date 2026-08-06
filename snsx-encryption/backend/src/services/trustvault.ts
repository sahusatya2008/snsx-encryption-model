import crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

const DATA_DIR = path.resolve(__dirname, '../../data/trustvault');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });

export interface KeyEntry {
  id: string;
  name: string;
  algorithm: string;
  keySize: number;
  publicKey: string;       
  privateKey: string;                                   
  iv: string;       
  authTag: string;       
  fingerprint: string;
  purpose: string;
  tags: string[];
  parentId: string | null;
  depth: number;
  index: number;
  createdAt: number;
  expiresAt: number | null;
  revoked: boolean;
  revokedAt: number | null;
}

export interface KeyVault {
  id: string;
  name: string;
  description: string;
  keys: KeyEntry[];
  createdAt: number;
  updatedAt: number;
}

const MASTER_KEY_PATH = path.join(DATA_DIR, '.master_key');
const MASTER_KEY = process.env.TRUSTVAULT_MASTER_KEY || (() => {
  if (fs.existsSync(MASTER_KEY_PATH)) {
    return fs.readFileSync(MASTER_KEY_PATH, 'utf-8').trim();
  }
  const key = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(MASTER_KEY_PATH, key, { mode: 0o600 });
  return key;
})();
const KEY_VAULTS: Map<string, KeyVault> = new Map();

function vaultPath(id: string): string {
  return path.join(DATA_DIR, `vault_${id}.json`);
}

function loadAllVaults(): string[] {
  if (!fs.existsSync(DATA_DIR)) return [];
  return fs.readdirSync(DATA_DIR)
    .filter(f => f.startsWith('vault_') && f.endsWith('.json'))
    .map(f => f.replace('vault_', '').replace('.json', ''));
}

function loadVault(id: string): KeyVault | null {
  if (KEY_VAULTS.has(id)) return KEY_VAULTS.get(id)!;
  const p = vaultPath(id);
  if (!fs.existsSync(p)) return null;
  const vault = JSON.parse(fs.readFileSync(p, 'utf-8'));
  KEY_VAULTS.set(id, vault);
  return vault;
}

function saveVault(v: KeyVault): void {
  fs.writeFileSync(vaultPath(v.id), JSON.stringify(v, null, 2), { mode: 0o600 });
  KEY_VAULTS.set(v.id, v);
}

function encryptPrivateKey(key: Buffer): { encrypted: string; iv: string; authTag: string } {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', Buffer.from(MASTER_KEY, 'hex'), iv);
  const enc = Buffer.concat([cipher.update(key), cipher.final()]);
  return {
    encrypted: enc.toString('hex'),
    iv: iv.toString('hex'),
    authTag: cipher.getAuthTag().toString('hex'),
  };
}

function decryptPrivateKey(encrypted: string, iv: string, authTag: string): Buffer {
  const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(MASTER_KEY, 'hex'), Buffer.from(iv, 'hex'));
  decipher.setAuthTag(Buffer.from(authTag, 'hex'));
  return Buffer.concat([decipher.update(Buffer.from(encrypted, 'hex')), decipher.final()]);
}

function computeFingerprint(key: Buffer): string {
  return crypto.createHash('sha256').update(key).digest('hex').slice(0, 16);
}

export function createVault(name: string, description: string = ''): KeyVault {
  const vault: KeyVault = {
    id: 'vault_' + crypto.randomBytes(12).toString('hex'),
    name,
    description,
    keys: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  saveVault(vault);
  return vault;
}

export function getVaults(): { id: string; name: string; keyCount: number; createdAt: number }[] {
  return loadAllVaults().map(id => {
    const v = loadVault(id)!;
    return { id: v.id, name: v.name, keyCount: v.keys.length, createdAt: v.createdAt };
  });
}

export function getVaultById(id: string): KeyVault | null {
  return loadVault(id);
}

export function deleteVault(id: string): boolean {
  const p = vaultPath(id);
  if (!fs.existsSync(p)) return false;
  KEY_VAULTS.delete(id);
  fs.unlinkSync(p);
  return true;
}

export function generateKey(
  vaultId: string,
  name: string,
  algorithm: string = 'aes-256-gcm',
  keySize: number = 32,
  purpose: string = 'encryption',
  tags: string[] = [],
  parentId: string | null = null,
): KeyEntry | null {
  const vault = loadVault(vaultId);
  if (!vault) return null;

  const keyMaterial = crypto.randomBytes(keySize);
  const parent = parentId ? vault.keys.find(k => k.id === parentId) : null;

  const generatedKey = crypto.createSecretKey(keyMaterial);
  const publicKey = algorithm === 'ed25519' || algorithm === 'rsa'
    ? keyMaterial.toString('hex')
    : keyMaterial.toString('hex');

  const enc = encryptPrivateKey(keyMaterial);

  const entry: KeyEntry = {
    id: 'key_' + crypto.randomBytes(12).toString('hex'),
    name,
    algorithm,
    keySize,
    publicKey,
    privateKey: enc.encrypted,
    iv: enc.iv,
    authTag: enc.authTag,
    fingerprint: computeFingerprint(keyMaterial),
    purpose,
    tags,
    parentId,
    depth: parent ? parent.depth + 1 : 0,
    index: vault.keys.length,
    createdAt: Date.now(),
    expiresAt: null,
    revoked: false,
    revokedAt: null,
  };

  vault.keys.push(entry);
  vault.updatedAt = Date.now();
  saveVault(vault);
  return entry;
}

export function getKey(vaultId: string, keyId: string): KeyEntry | null {
  const vault = loadVault(vaultId);
  if (!vault) return null;
  return vault.keys.find(k => k.id === keyId) || null;
}

export function revealPrivateKey(vaultId: string, keyId: string): { key: string; entry: KeyEntry } | null {
  const vault = loadVault(vaultId);
  if (!vault) return null;
  const entry = vault.keys.find(k => k.id === keyId);
  if (!entry) return null;
  if (entry.revoked) return null;

  try {
    const key = decryptPrivateKey(entry.privateKey, entry.iv, entry.authTag);
    return { key: key.toString('hex'), entry };
  } catch {
    return null;
  }
}

export function revokeKey(vaultId: string, keyId: string): boolean {
  const vault = loadVault(vaultId);
  if (!vault) return false;
  const entry = vault.keys.find(k => k.id === keyId);
  if (!entry) return false;
  entry.revoked = true;
  entry.revokedAt = Date.now();
  saveVault(vault);
  return true;
}

export function rotateKey(vaultId: string, keyId: string): KeyEntry | null {
  const vault = loadVault(vaultId);
  if (!vault) return null;
  const oldEntry = vault.keys.find(k => k.id === keyId);
  if (!oldEntry) return null;

  revokeKey(vaultId, keyId);
  return generateKey(
    vaultId,
    oldEntry.name + ' (rotated)',
    oldEntry.algorithm,
    oldEntry.keySize,
    oldEntry.purpose,
    oldEntry.tags,
    oldEntry.parentId,
  );
}

export function deriveChildKey(vaultId: string, parentId: string, index: number): KeyEntry | null {
  const vault = loadVault(vaultId);
  if (!vault) return null;
  const parent = vault.keys.find(k => k.id === parentId);
  if (!parent) return null;

  const parentKey = decryptPrivateKey(parent.privateKey, parent.iv, parent.authTag);

  const h = crypto.createHmac('sha512', parentKey).update(Buffer.from([index])).digest();
  const childKey = h.subarray(0, parent.keySize);

  const enc = encryptPrivateKey(childKey);

  const entry: KeyEntry = {
    id: 'key_' + crypto.randomBytes(12).toString('hex'),
    name: `${parent.name}/${index}`,
    algorithm: parent.algorithm,
    keySize: parent.keySize,
    publicKey: childKey.toString('hex'),
    privateKey: enc.encrypted,
    iv: enc.iv,
    authTag: enc.authTag,
    fingerprint: computeFingerprint(childKey),
    purpose: parent.purpose,
    tags: [...parent.tags],
    parentId,
    depth: parent.depth + 1,
    index,
    createdAt: Date.now(),
    expiresAt: null,
    revoked: false,
    revokedAt: null,
  };

  vault.keys.push(entry);
  vault.updatedAt = Date.now();
  saveVault(vault);
  return entry;
}

export function socialRecoverySplit(secret: Buffer, totalShares: number, threshold: number): { shares: { index: number; value: string }[]; id: string } {
  if (threshold > totalShares) throw new Error('Threshold cannot exceed total shares');
  if (totalShares > 255) throw new Error('Max 255 shares');

  const prime = BigInt('0x' + 'f'.repeat(64));
  const secretBig = BigInt('0x' + secret.toString('hex'));

  const coefficients: bigint[] = [secretBig];
  for (let i = 1; i < threshold; i++) {
    coefficients.push(BigInt('0x' + crypto.randomBytes(32).toString('hex')) % prime);
  }

  const shares: { index: number; value: string }[] = [];
  for (let x = 1; x <= totalShares; x++) {
    let result = BigInt(0);
    for (let i = 0; i < threshold; i++) {
      result = (result + coefficients[i] * BigInt(x) ** BigInt(i)) % prime;
    }
    shares.push({ index: x, value: result.toString(16).padStart(64, '0') });
  }

  return { shares, id: 'recovery_' + crypto.randomBytes(8).toString('hex') };
}

export function socialRecoveryCombine(shares: { index: number; value: string }[], threshold: number): Buffer {
  const prime = BigInt('0x' + 'f'.repeat(64));

  let secret = BigInt(0);
  for (let i = 0; i < threshold; i++) {
    let numerator = BigInt(1);
    let denominator = BigInt(1);
    for (let j = 0; j < threshold; j++) {
      if (i === j) continue;
      numerator = (numerator * BigInt(-shares[j].index)) % prime;
      denominator = (denominator * BigInt(shares[i].index - shares[j].index)) % prime;
    }
    const lagrange = (numerator * modInverse(denominator, prime)) % prime;
    secret = (secret + BigInt('0x' + shares[i].value) * lagrange) % prime;
  }

  const hex = secret.toString(16).padStart(64, '0');
  return Buffer.from(hex, 'hex');
}

function modInverse(a: bigint, m: bigint): bigint {
  let [old_r, r] = [a, m];
  let [old_s, s] = [BigInt(1), BigInt(0)];
  while (r !== BigInt(0)) {
    const q = old_r / r;
    [old_r, r] = [r, old_r - q * r];
    [old_s, s] = [s, old_s - q * s];
  }
  return ((old_s % m) + m) % m;
}

export function getVaultStats(vaultId: string): { totalKeys: number; activeKeys: number; revokedKeys: number; algorithms: Record<string, number> } | null {
  const vault = loadVault(vaultId);
  if (!vault) return null;

  const algorithms: Record<string, number> = {};
  let active = 0;
  let revoked = 0;

  for (const key of vault.keys) {
    algorithms[key.algorithm] = (algorithms[key.algorithm] || 0) + 1;
    if (key.revoked) revoked++;
    else active++;
  }

  return { totalKeys: vault.keys.length, activeKeys: active, revokedKeys: revoked, algorithms };
}

export function exportKeyBackup(vaultId: string): string | null {
  const vault = loadVault(vaultId);
  if (!vault) return null;

  const backup = {
    version: 1,
    exportedAt: new Date().toISOString(),
    vault: {
      id: vault.id,
      name: vault.name,
      keys: vault.keys.map(k => ({
        id: k.id,
        name: k.name,
        algorithm: k.algorithm,
        fingerprint: k.fingerprint,
        purpose: k.purpose,
        depth: k.depth,
        revoked: k.revoked,
      })),
    },
  };

  return JSON.stringify(backup, null, 2);
}
