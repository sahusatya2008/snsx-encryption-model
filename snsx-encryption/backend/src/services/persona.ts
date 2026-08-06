import crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

const DATA_DIR = path.resolve(__dirname, '../../data/persona');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });

export interface Persona {
  id: string;
  site: string;
  name: string;
  emailAlias: string;
  encryptedPassword: string;
  iv: string;
  authTag: string;
  username: string;
  memo: string;
  createdAt: number;
  lastUsed: number;
  breached: boolean;
  breachCount: number;
  tags: string[];
}

const MASTER_KEY = process.env.PERSONA_MASTER_KEY || crypto.randomBytes(32).toString('hex');

function personaPath(id: string): string {
  return path.join(DATA_DIR, `${id}.json`);
}

function loadPersona(id: string): Persona | null {
  const p = personaPath(id);
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, 'utf-8'));
}

function savePersona(p: Persona): void {
  fs.writeFileSync(personaPath(p.id), JSON.stringify(p, null, 2), { mode: 0o600 });
}

function encryptPassword(password: string): { encrypted: string; iv: string; authTag: string } {
  const key = Buffer.from(MASTER_KEY, 'hex');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(Buffer.from(password, 'utf-8')), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return { encrypted: enc.toString('hex'), iv: iv.toString('hex'), authTag: authTag.toString('hex') };
}

function decryptPassword(encrypted: string, iv: string, authTag: string): string {
  const key = Buffer.from(MASTER_KEY, 'hex');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'hex'));
  decipher.setAuthTag(Buffer.from(authTag, 'hex'));
  return Buffer.concat([
    decipher.update(Buffer.from(encrypted, 'hex')),
    decipher.final(),
  ]).toString('utf-8');
}

function generatePassword(length: number = 24): string {
  const upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lower = 'abcdefghijklmnopqrstuvwxyz';
  const digits = '0123456789';
  const special = '!@#$%^&*()-_=+[]{}|;:,.<>?';
  const all = upper + lower + digits + special;
  let pw = '';
  pw += upper[crypto.randomInt(upper.length)];
  pw += lower[crypto.randomInt(lower.length)];
  pw += digits[crypto.randomInt(digits.length)];
  pw += special[crypto.randomInt(special.length)];
  for (let i = pw.length; i < length; i++) pw += all[crypto.randomInt(all.length)];
  return pw.split('').sort(() => crypto.randomInt(3) - 1).join('');
}

export function createPersona(params: {
  site: string;
  name?: string;
  username?: string;
  memo?: string;
  customPassword?: string;
  tags?: string[];
}): Persona & { password: string } {
  const id = 'per_' + crypto.randomBytes(12).toString('hex');
  const alias = `p${crypto.randomBytes(4).toString('hex')}@snsx.id`;
  const password = params.customPassword || generatePassword();
  const enc = encryptPassword(password);

  const persona: Persona = {
    id,
    site: params.site.toLowerCase().replace(/^https?:\/\//, ''),
    name: params.name || params.site,
    emailAlias: alias,
    encryptedPassword: enc.encrypted,
    iv: enc.iv,
    authTag: enc.authTag,
    username: params.username || alias,
    memo: params.memo || '',
    createdAt: Date.now(),
    lastUsed: Date.now(),
    breached: false,
    breachCount: 0,
    tags: params.tags || [],
  };

  savePersona(persona);
  return { ...persona, password }; // return plaintext password only on create
}

export function getPersona(id: string): Persona | null {
  return loadPersona(id);
}

export function getPersonaWithPassword(id: string): (Persona & { password: string }) | null {
  const p = loadPersona(id);
  if (!p) return null;
  const password = decryptPassword(p.encryptedPassword, p.iv, p.authTag);
  return { ...p, password };
}

export function listPersonas(tag?: string): Persona[] {
  if (!fs.existsSync(DATA_DIR)) return [];
  const files = fs.readdirSync(DATA_DIR).filter(f => f.endsWith('.json'));
  const personas: Persona[] = [];
  for (const f of files) {
    try {
      const p = JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf-8')) as Persona;
      if (!tag || p.tags.includes(tag)) personas.push(p);
    } catch { continue; }
  }
  return personas.sort((a, b) => b.lastUsed - a.lastUsed);
}

export function updatePersona(id: string, updates: Partial<{ name: string; username: string; memo: string; tags: string[]; breached: boolean; breachCount: number }>): Persona | null {
  const p = loadPersona(id);
  if (!p) return null;
  if (updates.name !== undefined) p.name = updates.name;
  if (updates.username !== undefined) p.username = updates.username;
  if (updates.memo !== undefined) p.memo = updates.memo;
  if (updates.tags !== undefined) p.tags = updates.tags;
  if (updates.breached !== undefined) p.breached = updates.breached;
  if (updates.breachCount !== undefined) p.breachCount = updates.breachCount;
  p.lastUsed = Date.now();
  savePersona(p);
  return p;
}

export function deletePersona(id: string): boolean {
  const p = personaPath(id);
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

export function searchPersonas(query: string): Persona[] {
  const q = query.toLowerCase();
  return listPersonas().filter(p =>
    p.site.toLowerCase().includes(q) ||
    p.name.toLowerCase().includes(q) ||
    p.emailAlias.toLowerCase().includes(q) ||
    p.username.toLowerCase().includes(q) ||
    p.memo.toLowerCase().includes(q) ||
    p.tags.some(t => t.toLowerCase().includes(q))
  );
}
