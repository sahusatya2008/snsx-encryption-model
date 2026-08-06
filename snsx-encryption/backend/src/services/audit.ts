import fs from 'fs';
import path from 'path';

interface AuditEntry {
  timestamp: string;
  action: string;
  sessionId?: string;
  userId?: string;
  metadata: Record<string, any>;
}

export class AuditService {
  private entries: AuditEntry[] = [];
  private readonly maxEntries = 10000;
  private logPath: string;

  constructor() {
    this.logPath = path.resolve(__dirname, '../../logs');
    if (!fs.existsSync(this.logPath)) {
      fs.mkdirSync(this.logPath, { recursive: true });
    }
  }

  log(action: string, metadata: Record<string, any> = {}): void {
    const entry: AuditEntry = {
      timestamp: new Date().toISOString(),
      action,
      metadata,
    };
    
    this.entries.push(entry);

    try {
      const logFile = path.join(this.logPath, `audit-${new Date().toISOString().split('T')[0]}.log`);
      fs.appendFileSync(logFile, JSON.stringify(entry) + '\n');
    } catch (err) {
      console.error('[AuditService] Failed to write audit log:', err);
    }

    if (this.entries.length > this.maxEntries) {
      this.entries = this.entries.slice(-this.maxEntries / 2);
    }
  }

  getRecent(limit: number = 50): AuditEntry[] {
    return this.entries.slice(-limit);
  }

  getByAction(action: string): AuditEntry[] {
    return this.entries.filter(e => e.action === action);
  }
}
