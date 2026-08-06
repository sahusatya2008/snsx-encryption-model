import crypto from 'crypto';

interface SessionData {
  id: string;
  createdAt: number;
  expiresAt: number;
  metadata: Record<string, any>;
  entropyState?: Buffer;
  isEphemeral: boolean;
}

export class SessionManager {
  private sessions: Map<string, SessionData> = new Map();
  private readonly defaultTTL = 3600000;          

  createSession(metadata: Record<string, any> = {}, ttl?: number): SessionData {
    const id = `snsx_${crypto.randomBytes(32).toString('hex')}`;
    const session: SessionData = {
      id,
      createdAt: Date.now(),
      expiresAt: Date.now() + (ttl || this.defaultTTL),
      metadata,
      isEphemeral: true,
    };
    this.sessions.set(id, session);
    return session;
  }

  getSession(id: string): SessionData | undefined {
    const session = this.sessions.get(id);
    if (!session) return undefined;
    if (Date.now() > session.expiresAt) {
      this.sessions.delete(id);
      return undefined;
    }
    return session;
  }

  destroySession(id: string): void {
    const session = this.sessions.get(id);
    if (session) {
                                
      if (session.entropyState) {
        session.entropyState.fill(0);
      }
      this.sessions.delete(id);
    }
  }

  cleanupExpired(): number {
    const now = Date.now();
    let count = 0;
    for (const [id, session] of this.sessions) {
      if (now > session.expiresAt) {
        this.sessions.delete(id);
        count++;
      }
    }
    return count;
  }

  getActiveCount(): number {
    this.cleanupExpired();
    return this.sessions.size;
  }
}
