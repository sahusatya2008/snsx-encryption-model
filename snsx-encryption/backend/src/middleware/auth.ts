import { Request, Response, NextFunction } from 'express';
import { userService } from '../services/users';

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        username: string;
        role: string;
      };
    }
  }
}

export function authenticate(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required', code: 'AUTH_003' });
    return;
  }
  const token = header.slice(7);
  const payload = userService.verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired token', code: 'AUTH_004' });
    return;
  }
  req.user = payload;
  next();
}

export function optionalAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice(7);
    const payload = userService.verifyToken(token);
    if (payload) req.user = payload;
  }
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({ error: 'Admin access required', code: 'AUTH_005' });
    return;
  }
  next();
}
