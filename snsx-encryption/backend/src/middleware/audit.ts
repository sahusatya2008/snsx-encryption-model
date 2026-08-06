import { Request, Response, NextFunction } from 'express';

export function auditMiddleware(req: Request, res: Response, next: NextFunction) {
  const startTime = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    const auditEntry = {
      timestamp: new Date().toISOString(),
      method: req.method,
      path: req.path,
      status: res.statusCode,
      duration,
      sessionId: (req as any).snsxSession?.id || 'unknown',
      ip: req.ip,
      userAgent: req.headers['user-agent']?.substring(0, 100),
    };
    
    if (process.env.AUDIT_LOG_LEVEL === 'debug' || res.statusCode >= 400) {
      console.log(`[SNSX Audit] ${JSON.stringify(auditEntry)}`);
    }
  });
  
  next();
}
