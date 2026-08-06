import { Router, Request, Response } from 'express';
import { scanDomain, compareDomains } from '../services/watchtower';

const scanCache = new Map<string, { result: any; timestamp: number }>();
const CACHE_TTL = 300000;

export default function watchTowerRoutes(): Router {
  const router = Router();

  router.post('/scan', async (req: Request, res: Response) => {
    try {
      const { domain } = req.body;
      if (!domain) return res.status(400).json({ error: 'domain required' });

      const cleanDomain = domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '').trim().toLowerCase();

      const cached = scanCache.get(cleanDomain);
      if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
        return res.json(cached.result);
      }

      const result = await scanDomain(cleanDomain);
      scanCache.set(cleanDomain, { result, timestamp: Date.now() });
      res.json(result);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.post('/compare', (req: Request, res: Response) => {
    try {
      const { domain1, domain2 } = req.body;
      if (!domain1 || !domain2) return res.status(400).json({ error: 'domain1 and domain2 required' });

      const result = compareDomains(domain1, domain2);
      res.json(result);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.get('/cache/clear', (req: Request, res: Response) => {
    scanCache.clear();
    res.json({ cleared: true });
  });

  router.get('/status', (req: Request, res: Response) => {
    res.json({ status: 'ok', cachedScans: scanCache.size });
  });

  return router;
}
