import { Request, Response, NextFunction } from 'express';

export function securityMiddleware(req: Request, res: Response, next: NextFunction) {
                           
  res.setHeader('X-SNSX-Engine', '1.0.0');
  res.setHeader('X-SNSX-Security-Protocol', 'quantum-resistant');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  res.setHeader('X-SNSX-Memory-Mode', 'ephemeral');

  if (req.method === 'POST' && req.path.includes('/encrypt')) {
    if (!req.is('application/octet-stream') && !req.is('application/json') && !req.is('multipart/form-data')) {
      return res.status(415).json({ error: 'Unsupported Media Type', code: 'SNSX_SEC_001' });
    }
  }
  
  next();
}
