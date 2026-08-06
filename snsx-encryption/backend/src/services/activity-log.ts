import fs from 'fs';
import path from 'path';
import { storageCrypt } from './crypt';

export interface AuthLogEntry {
  id: string;
  timestamp: string;
  category: 'auth' | 'admin';
  action: string;
  userId: string;
  username: string;
  ip?: string;
  details: Record<string, any>;
}

export interface CryptoLogEntry {
  id: string;
  timestamp: string;
  category: 'crypto';
  action: string;
  details: Record<string, any>;
}

type LogEntry = AuthLogEntry | CryptoLogEntry;

class ActivityLogService {
  private logs: LogEntry[] = [];
  private readonly maxEntries = 50000;
  private logPath: string;
  private logFile: string;

  constructor() {
    this.logPath = path.resolve(__dirname, '../../data/logs');
    this.logFile = path.join(this.logPath, 'activity.json.enc');
    if (!fs.existsSync(this.logPath)) {
      fs.mkdirSync(this.logPath, { recursive: true });
    }
    try { fs.chmodSync(this.logPath, 0o700); } catch {}
    this.load();
  }

  private generateId(): string {
    return `log-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  private load(): void {
    if (!fs.existsSync(this.logFile)) return;
    try {
      const encrypted = fs.readFileSync(this.logFile);
      const decrypted = storageCrypt.decrypt(encrypted);
      const data = JSON.parse(decrypted.toString('utf-8'));
      storageCrypt.secureWipe(decrypted);
      if (Array.isArray(data)) this.logs = data.slice(-this.maxEntries);
    } catch { /* ignore corrupt log file */ }
  }

  private save(): void {
    try {
      const sliced = this.logs.slice(-this.maxEntries);
      const json = JSON.stringify(sliced);
      const buf = Buffer.from(json, 'utf-8');
      const encrypted = storageCrypt.encrypt(buf);
      storageCrypt.secureWipe(buf);
      fs.writeFileSync(this.logFile, encrypted, { mode: 0o600 });
    } catch (err) {
      console.error('[ActivityLog] Failed to persist:', err);
    }
  }

  logAuth(action: string, userId: string, username: string, details: Record<string, any> = {}, ip?: string): void {
    const entry: AuthLogEntry = {
      id: this.generateId(),
      timestamp: new Date().toISOString(),
      category: 'auth',
      action,
      userId,
      username,
      ip,
      details,
    };
    this.logs.push(entry);
    if (this.logs.length > this.maxEntries) {
      this.logs = this.logs.slice(-this.maxEntries / 2);
    }
    this.save();
  }

  logAdmin(action: string, userId: string, username: string, details: Record<string, any> = {}): void {
    const entry: AuthLogEntry = {
      id: this.generateId(),
      timestamp: new Date().toISOString(),
      category: 'admin',
      action,
      userId,
      username,
      details,
    };
    this.logs.push(entry);
    if (this.logs.length > this.maxEntries) {
      this.logs = this.logs.slice(-this.maxEntries / 2);
    }
    this.save();
  }

  logCrypto(action: string, details: Record<string, any> = {}): void {
    const entry: CryptoLogEntry = {
      id: this.generateId(),
      timestamp: new Date().toISOString(),
      category: 'crypto',
      action,
      details,
    };
    this.logs.push(entry);
    if (this.logs.length > this.maxEntries) {
      this.logs = this.logs.slice(-this.maxEntries / 2);
    }
    this.save();
  }

  getLogs(category?: 'auth' | 'admin' | 'crypto', limit = 100, offset = 0): { logs: LogEntry[]; total: number } {
    let filtered = this.logs;
    if (category) filtered = filtered.filter(l => l.category === category);
    const total = filtered.length;
    const sliced = filtered.reverse().slice(offset, offset + limit);
    return { logs: sliced, total };
  }

  getLogsByUser(userId: string, limit = 50): AuthLogEntry[] {
    return this.logs.filter(l => (l as AuthLogEntry).userId === userId).reverse().slice(0, limit) as AuthLogEntry[];
  }

  getStats() {
    const total = this.logs.length;
    const authCount = this.logs.filter(l => l.category === 'auth').length;
    const adminCount = this.logs.filter(l => l.category === 'admin').length;
    const cryptoCount = this.logs.filter(l => l.category === 'crypto').length;
    return { total, auth: authCount, admin: adminCount, crypto: cryptoCount };
  }
}

export const activityLog = new ActivityLogService();
