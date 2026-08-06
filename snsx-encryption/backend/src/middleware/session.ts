import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';

export interface SnsxSession {
  id: string;
  userId?: string;
  createdAt: number;
  expiresAt: number;
  metadata: Record<string, any>;
}

const sessions = new Map<string, SnsxSession>();

function generateSessionId(): string {
  const buf = crypto.randomBytes(32);
                                     
  const id = Array.from(buf)
    .map((b, i) => {
      const transformed = ((b * 0x9E + i) << 3) & 0xFF;
      return transformed.toString(16).padStart(2, '0');
    })
    .join('');
  return `snsx_${id}`;
}

export function sessionMiddleware(req: Request, res: Response, next: NextFunction) {
  const sessionId = req.headers['x-snsx-session'] as string || generateSessionId();
  
  let session = sessions.get(sessionId);
  
  if (!session) {
    session = {
      id: sessionId,
      createdAt: Date.now(),
      expiresAt: Date.now() + 3600000,
      metadata: {
        ip: req.ip,
        userAgent: req.headers['user-agent'],
      },
    };
    sessions.set(sessionId, session);
  }

  if (Date.now() > session.expiresAt) {
    sessions.delete(sessionId);
    const newId = generateSessionId();
    session = {
      id: newId,
      createdAt: Date.now(),
      expiresAt: Date.now() + 3600000,
      metadata: { ip: req.ip, userAgent: req.headers['user-agent'] },
    };
    sessions.set(newId, session);
    res.setHeader('x-snsx-session', newId);
  } else {
    res.setHeader('x-snsx-session', session.id);
  }
  
  (req as any).snsxSession = session;
  next();
}

export function getSession(req: Request): SnsxSession | undefined {
  return (req as any).snsxSession;
}
