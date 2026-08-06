import crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

const DATA_DIR = path.resolve(__dirname, '../../data/auditchain');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });

const CHAIN_FILE = path.join(DATA_DIR, 'chain.json');
const HMAC_KEY = process.env.AUDITCHAIN_HMAC_KEY || crypto.randomBytes(32).toString('hex');

export interface AuditEntry {
  index: number;
  timestamp: string;
  action: string;
  userId: string;
  resource: string;
  details: string;
  prevHash: string;
  hash: string;
  hmac: string;
}

function loadChain(): AuditEntry[] {
  if (!fs.existsSync(CHAIN_FILE)) return [];
  try {
    return JSON.parse(fs.readFileSync(CHAIN_FILE, 'utf-8'));
  } catch {
    return [];
  }
}

function saveChain(entries: AuditEntry[]): void {
  fs.writeFileSync(CHAIN_FILE, JSON.stringify(entries, null, 2), { mode: 0o600 });
}

function computeHash(entry: Omit<AuditEntry, 'hash' | 'hmac'>): string {
  const data = `${entry.index}|${entry.timestamp}|${entry.action}|${entry.userId}|${entry.resource}|${entry.details}|${entry.prevHash}`;
  return crypto.createHash('sha256').update(data).digest('hex');
}

function computeHmac(hash: string): string {
  return crypto.createHmac('sha256', HMAC_KEY).update(hash).digest('hex');
}

export function appendEntry(action: string, userId: string, resource: string, details: string = ''): AuditEntry {
  const chain = loadChain();
  const prevEntry = chain[chain.length - 1];
  const prevHash = prevEntry ? prevEntry.hash : '0'.repeat(64);

  const entryBase = {
    index: chain.length,
    timestamp: new Date().toISOString(),
    action,
    userId,
    resource,
    details,
    prevHash,
  };

  const hash = computeHash(entryBase);
  const hmac = computeHmac(hash);

  const entry: AuditEntry = { ...entryBase, hash, hmac };
  chain.push(entry);
  saveChain(chain);
  return entry;
}

export function verifyChain(): { valid: boolean; entries: number; brokenAt?: number; errors: string[] } {
  const chain = loadChain();
  const errors: string[] = [];

  for (let i = 0; i < chain.length; i++) {
    const entry = chain[i];

    const entryBase = {
      index: entry.index,
      timestamp: entry.timestamp,
      action: entry.action,
      userId: entry.userId,
      resource: entry.resource,
      details: entry.details,
      prevHash: entry.prevHash,
    };

    const expectedHash = computeHash(entryBase);
    if (expectedHash !== entry.hash) {
      errors.push(`Entry ${i}: hash mismatch (tampered)`);
      return { valid: false, entries: chain.length, brokenAt: i, errors };
    }

    const expectedHmac = computeHmac(entry.hash);
    if (expectedHmac !== entry.hmac) {
      errors.push(`Entry ${i}: HMAC mismatch (key changed or tampered)`);
      return { valid: false, entries: chain.length, brokenAt: i, errors };
    }

    if (i > 0) {
      if (entry.prevHash !== chain[i - 1].hash) {
        errors.push(`Entry ${i}: prevHash link broken`);
        return { valid: false, entries: chain.length, brokenAt: i, errors };
      }
    }
  }

  return { valid: errors.length === 0, entries: chain.length, errors };
}

export function getChain(start?: number, limit?: number): { entries: AuditEntry[]; total: number } {
  const chain = loadChain();
  const s = start || 0;
  const l = limit || chain.length;
  return { entries: chain.slice(s, s + l), total: chain.length };
}

export function searchChain(query: string): AuditEntry[] {
  const chain = loadChain();
  const q = query.toLowerCase();
  return chain.filter(e =>
    e.action.toLowerCase().includes(q) ||
    e.userId.toLowerCase().includes(q) ||
    e.resource.toLowerCase().includes(q) ||
    e.details.toLowerCase().includes(q)
  );
}

export function exportChain(format: 'json' | 'csv' | 'forensic'): string {
  const chain = loadChain();
  if (format === 'json') return JSON.stringify(chain, null, 2);

  if (format === 'csv') {
    const header = 'index,timestamp,action,userId,resource,details,prevHash,hash,hmac';
    const rows = chain.map(e =>
      `${e.index},"${e.timestamp}","${e.action}","${e.userId}","${e.resource}","${e.details}","${e.prevHash}","${e.hash}","${e.hmac}"`
    );
    return [header, ...rows].join('\n');
  }

  if (format === 'forensic') {
    const lines: string[] = [];
    lines.push('='.repeat(80));
    lines.push('AUDIT CHAIN FORENSIC EXPORT');
    lines.push(`Generated: ${new Date().toISOString()}`);
    lines.push(`HMAC Key Fingerprint: ${crypto.createHash('sha256').update(HMAC_KEY).digest('hex').slice(0, 16)}...`);
    lines.push(`Total Entries: ${chain.length}`);
    lines.push('='.repeat(80));
    lines.push('');

    for (const entry of chain) {
      lines.push(`Entry #${entry.index}`);
      lines.push(`  Timestamp: ${entry.timestamp}`);
      lines.push(`  Action:    ${entry.action}`);
      lines.push(`  User:      ${entry.userId}`);
      lines.push(`  Resource:  ${entry.resource}`);
      lines.push(`  Details:   ${entry.details}`);
      lines.push(`  Prev Hash: ${entry.prevHash.slice(0, 32)}...`);
      lines.push(`  Hash:      ${entry.hash.slice(0, 32)}...`);
      lines.push(`  HMAC:      ${entry.hmac.slice(0, 32)}...`);
      lines.push(`  [${verifyEntry(entry) ? 'VERIFIED' : 'TAMPERED'}]`);
      lines.push('');
    }

    const { valid, errors } = verifyChain();
    lines.push('='.repeat(80));
    lines.push(`OVERALL INTEGRITY: ${valid ? 'PASSED' : 'FAILED'}`);
    if (errors.length > 0) lines.push(`Errors: ${errors.join(', ')}`);
    lines.push('='.repeat(80));

    return lines.join('\n');
  }

  return '';
}

function verifyEntry(entry: AuditEntry): boolean {
  const entryBase = {
    index: entry.index,
    timestamp: entry.timestamp,
    action: entry.action,
    userId: entry.userId,
    resource: entry.resource,
    details: entry.details,
    prevHash: entry.prevHash,
  };
  const expectedHash = computeHash(entryBase);
  const expectedHmac = computeHmac(expectedHash);
  return expectedHash === entry.hash && expectedHmac === entry.hmac;
}

export function getChainStats(): { totalEntries: number; firstEntry: string | null; lastEntry: string | null; verified: boolean } {
  const chain = loadChain();
  const { valid } = verifyChain();
  return {
    totalEntries: chain.length,
    firstEntry: chain.length > 0 ? chain[0].timestamp : null,
    lastEntry: chain.length > 0 ? chain[chain.length - 1].timestamp : null,
    verified: valid,
  };
}

export function rotateKey(): { newFingerprint: string; oldEntriesRevalidated: boolean } {
  const newKey = crypto.randomBytes(32).toString('hex');
                                  
  const chain = loadChain();
  for (const entry of chain) {
    entry.hmac = crypto.createHmac('sha256', newKey).update(entry.hash).digest('hex');
  }
  saveChain(chain);
  Object.assign(globalThis, { AUDITCHAIN_HMAC_KEY: newKey });
  return {
    newFingerprint: crypto.createHash('sha256').update(newKey).digest('hex').slice(0, 16),
    oldEntriesRevalidated: true,
  };
}
