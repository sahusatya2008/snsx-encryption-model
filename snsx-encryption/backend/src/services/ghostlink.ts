import crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

const DATA_DIR = path.resolve(__dirname, '../../data/ghostlink');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });

interface GhostChannel {
  id: string;
  encryptedPayload: string;
  iv: string;
  authTag: string;
  keyHint: string;
  createdAt: number;
  expiresAt: number;
  maxAccess: number;
  accessCount: number;
  type: 'message' | 'file';
  fileName?: string;
  fileMime?: string;
}

function channelPath(id: string): string {
  return path.join(DATA_DIR, `${id}.json`);
}

function loadChannel(id: string): GhostChannel | null {
  const p = channelPath(id);
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, 'utf-8'));
}

function saveChannel(ch: GhostChannel): void {
  fs.writeFileSync(channelPath(ch.id), JSON.stringify(ch), { mode: 0o600 });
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

export function createChannel(params: {
  message?: string;
  fileBuffer?: Buffer;
  fileName?: string;
  fileMime?: string;
  expiresInMs?: number;
  maxAccess?: number;
}): { link: string; channelId: string; key: string } {
  const channelId = crypto.randomBytes(16).toString('hex');
  const key = crypto.randomBytes(32).toString('hex');
  const keyBuffer = Buffer.from(key, 'hex');
  const iv = crypto.randomBytes(12);

  let plaintext: Buffer;
  let type: 'message' | 'file';
  if (params.fileBuffer) {
    plaintext = params.fileBuffer;
    type = 'file';
  } else {
    plaintext = Buffer.from(params.message || '', 'utf-8');
    type = 'message';
  }

  const cipher = crypto.createCipheriv('aes-256-gcm', keyBuffer, iv);
  const enc = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const keyHash = crypto.createHash('sha256').update(key).digest('hex').slice(0, 8);

  const channel: GhostChannel = {
    id: channelId,
    encryptedPayload: enc.toString('hex'),
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
    keyHint: keyHash,
    createdAt: Date.now(),
    expiresAt: Date.now() + (params.expiresInMs || 3600000),
    maxAccess: params.maxAccess || 1,
    accessCount: 0,
    type,
    fileName: params.fileName,
    fileMime: params.fileMime,
  };

  saveChannel(channel);

  return {
    link: `${channelId}.${key}`,
    channelId,
    key,
  };
}

export function accessChannel(link: string): {
  message?: string;
  fileBuffer?: Buffer;
  fileName?: string;
  fileMime?: string;
  remainingAccess: number;
} | null {
  const parts = link.split('.');
  if (parts.length < 2) return null;
  const channelId = parts[0];
  const key = parts.slice(1).join('.');

  const channel = loadChannel(channelId);
  if (!channel) return null;
  if (Date.now() > channel.expiresAt) {
    wipeFile(channelPath(channelId));
    return null;
  }
  if (channel.accessCount >= channel.maxAccess) {
    return null;
  }

  const keyHash = crypto.createHash('sha256').update(key).digest('hex').slice(0, 8);
  if (keyHash !== channel.keyHint) return null;

  const keyBuffer = Buffer.from(key, 'hex');
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', keyBuffer, Buffer.from(channel.iv, 'hex'));
    decipher.setAuthTag(Buffer.from(channel.authTag, 'hex'));
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(channel.encryptedPayload, 'hex')),
      decipher.final(),
    ]);

    channel.accessCount++;
    saveChannel(channel);

    if (channel.accessCount >= channel.maxAccess) {
      wipeFile(channelPath(channelId));
    }

    const remaining = channel.maxAccess - channel.accessCount;

    if (channel.type === 'file') {
      return { fileBuffer: plaintext, fileName: channel.fileName, fileMime: channel.fileMime, remainingAccess: remaining };
    }
    return { message: plaintext.toString('utf-8'), remainingAccess: remaining };
  } catch {
    return null;
  }
}

export function getChannelStatus(link: string): { exists: boolean; remainingAccess?: number } {
  const parts = link.split('.');
  if (parts.length < 2) return { exists: false };
  const channelId = parts[0];
  const channel = loadChannel(channelId);
  if (!channel) return { exists: false };
  if (Date.now() > channel.expiresAt) {
    wipeFile(channelPath(channelId));
    return { exists: false };
  }
  return { exists: true, remainingAccess: channel.maxAccess - channel.accessCount };
}

export function destroyChannel(link: string): boolean {
  const parts = link.split('.');
  if (parts.length < 2) return false;
  const p = channelPath(parts[0]);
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
      const ch = JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf-8')) as GhostChannel;
      if (Date.now() > ch.expiresAt || ch.accessCount >= ch.maxAccess) {
        wipeFile(path.join(DATA_DIR, f));
        cleaned++;
      }
    } catch { continue; }
  }
  return cleaned;
}
