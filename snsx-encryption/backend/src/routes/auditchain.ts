import { Router, Request, Response } from 'express';
import {
  appendEntry,
  verifyChain,
  getChain,
  searchChain,
  exportChain,
  getChainStats,
  rotateKey,
} from '../services/auditchain';

export default function auditChainRoutes(): Router {
  const router = Router();

  router.post('/append', (req: Request, res: Response) => {
    try {
      const { action, userId, resource, details } = req.body;
      if (!action || !userId || !resource) {
        return res.status(400).json({ error: 'action, userId, and resource required' });
      }
      const entry = appendEntry(action, userId, resource, details || '');
      res.json(entry);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.get('/verify', (req: Request, res: Response) => {
    try {
      const result = verifyChain();
      res.json(result);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.get('/chain', (req: Request, res: Response) => {
    try {
      const start = parseInt(req.query.start as string) || 0;
      const limit = parseInt(req.query.limit as string) || 50;
      const result = getChain(start, limit);
      res.json(result);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.get('/search', (req: Request, res: Response) => {
    try {
      const q = req.query.q as string;
      if (!q) return res.status(400).json({ error: 'query param q required' });
      const results = searchChain(q);
      res.json({ results, count: results.length });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.get('/export', (req: Request, res: Response) => {
    try {
      const format = (req.query.format as string) || 'json';
      if (!['json', 'csv', 'forensic'].includes(format)) {
        return res.status(400).json({ error: 'format must be json, csv, or forensic' });
      }
      const data = exportChain(format as 'json' | 'csv' | 'forensic');
      if (format === 'json') res.json(JSON.parse(data));
      else res.type('text/plain').send(data);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.get('/stats', (req: Request, res: Response) => {
    try {
      const stats = getChainStats();
      res.json(stats);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.post('/rotate-key', (req: Request, res: Response) => {
    try {
      const result = rotateKey();
      res.json(result);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.get('/status', (req: Request, res: Response) => {
    res.json({ status: 'ok', type: 'HMAC-SHA256 hash chain' });
  });

  return router;
}
