import crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

const DATA_DIR = path.resolve(__dirname, '../../data/knox');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });

const MASTER_KEY = process.env.KNOX_MASTER_KEY || crypto.randomBytes(32).toString('hex');

export interface KnoxLayer {
  id: string;
  name: string;
  description: string;
  encryptedData: string;       
  iv: string;       
  authTag: string;       
  salt: string;       
  isDecoy: boolean;
  createdAt: number;
}

export interface KnoxVault {
  id: string;
  name: string;
  description: string;
  layers: KnoxLayer[];
  createdAt: number;
  updatedAt: number;
}

function vaultPath(id: string): string {
  return path.join(DATA_DIR, `${id}.json`);
}

function loadVault(id: string): KnoxVault | null {
  const p = vaultPath(id);
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, 'utf-8'));
}

function saveVault(v: KnoxVault): void {
  fs.writeFileSync(vaultPath(v.id), JSON.stringify(v, null, 2), { mode: 0o600 });
}

function deriveKey(passphrase: string, salt: string): Buffer {
  return crypto.pbkdf2Sync(passphrase, Buffer.from(salt, 'hex'), 600000, 32, 'sha512');
}

export function createVault(name: string, description: string): KnoxVault {
  const vault: KnoxVault = {
    id: 'knox_' + crypto.randomBytes(12).toString('hex'),
    name,
    description,
    layers: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  saveVault(vault);
  return vault;
}

export function addLayer(
  vaultId: string,
  passphrase: string,
  data: string,
  layerName: string,
  description: string,
  isDecoy: boolean,
): KnoxLayer | null {
  const vault = loadVault(vaultId);
  if (!vault) return null;

  const salt = crypto.randomBytes(32).toString('hex');
  const key = deriveKey(passphrase, salt);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(Buffer.from(data, 'utf-8')), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const layer: KnoxLayer = {
    id: 'layer_' + crypto.randomBytes(8).toString('hex'),
    name: layerName,
    description,
    encryptedData: enc.toString('hex'),
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
    salt,
    isDecoy,
    createdAt: Date.now(),
  };

  vault.layers.push(layer);
  vault.updatedAt = Date.now();
  saveVault(vault);
  return layer;
}

export function revealLayer(vaultId: string, passphrase: string, layerId: string): { data: string; layer: KnoxLayer } | null {
  const vault = loadVault(vaultId);
  if (!vault) return null;

  const layer = vault.layers.find(l => l.id === layerId);
  if (!layer) return null;

  try {
    const key = deriveKey(passphrase, layer.salt);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(layer.iv, 'hex'));
    decipher.setAuthTag(Buffer.from(layer.authTag, 'hex'));
    const data = Buffer.concat([decipher.update(Buffer.from(layer.encryptedData, 'hex')), decipher.final()]);
    return { data: data.toString('utf-8'), layer };
  } catch {
    return null;
  }
}

export function findCorrectLayer(vaultId: string, passphrase: string): { data: string; layer: KnoxLayer } | null {
  const vault = loadVault(vaultId);
  if (!vault) return null;

  for (const layer of vault.layers) {
    try {
      const key = deriveKey(passphrase, layer.salt);
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(layer.iv, 'hex'));
      decipher.setAuthTag(Buffer.from(layer.authTag, 'hex'));
      const data = Buffer.concat([decipher.update(Buffer.from(layer.encryptedData, 'hex')), decipher.final()]);
      return { data: data.toString('utf-8'), layer };
    } catch {
      continue;
    }
  }
  return null;
}

export function getVault(vaultId: string): KnoxVault | null {
  return loadVault(vaultId);
}

export function listVaults(): KnoxVault[] {
  if (!fs.existsSync(DATA_DIR)) return [];
  return fs.readdirSync(DATA_DIR)
    .filter(f => f.endsWith('.json'))
    .map(f => JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf-8')))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function deleteVault(vaultId: string): boolean {
  const p = vaultPath(vaultId);
  if (!fs.existsSync(p)) return false;
                
  const stat = fs.statSync(p);
  const wipeBuf = Buffer.alloc(4096, 0);
  const fd = fs.openSync(p, 'w');
  for (let i = 0; i < Math.ceil(stat.size / 4096); i++) {
    fs.writeSync(fd, wipeBuf, 0, 4096);
  }
  fs.closeSync(fd);
  fs.unlinkSync(p);
  return true;
}

export function generateDecoyData(template: string): string {
  const templates: Record<string, string> = {
    credentials: `admin:${crypto.randomBytes(8).toString('hex')}\nroot:${crypto.randomBytes(8).toString('hex')}\ndb_user:${crypto.randomBytes(8).toString('hex')}`,
    apikeys: `API_KEY=${crypto.randomBytes(16).toString('hex')}\nSECRET_KEY=${crypto.randomBytes(32).toString('hex')}\nJWT_SECRET=${crypto.randomBytes(16).toString('hex')}`,
    database: `host: db-${crypto.randomBytes(4).toString('hex')}.internal\nport: 3306\ndatabase: ${crypto.randomBytes(4).toString('hex')}\npassword: ${crypto.randomBytes(12).toString('hex')}`,
    config: `[server]\nbind = 0.0.0.0:443\nssl_key = /etc/${crypto.randomBytes(4).toString('hex')}/key.pem\nssl_cert = /etc/${crypto.randomBytes(4).toString('hex')}/cert.pem\ndebug = true`,
    wallet: `address: 0x${crypto.randomBytes(20).toString('hex')}\nprivate_key: 0x${crypto.randomBytes(32).toString('hex')}\nseed_phrase: ${crypto.randomBytes(16).toString('hex')}`,
    bitcoin: `wallet: 1${crypto.randomBytes(15).toString('hex')}\nkey: L${crypto.randomBytes(30).toString('hex')}\npincode: ${String(Math.floor(100000 + Math.random() * 900000))}`,
  };
  return templates[template] || templates.credentials;
}
