import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { scanUrl, generateReport, VulnScanResult } from '../services/vulnforge';

const router = Router();

const scanCache = new Map<string, { result: VulnScanResult; timestamp: number }>();
const CACHE_TTL = 5 * 60 * 1000;

router.post('/scan', authenticate, async (req: Request, res: Response) => {
  try {
    const { url } = req.body;
    if (!url) {
      res.status(400).json({ error: 'URL is required' });
      return;
    }

    const cached = scanCache.get(url.trim().toLowerCase());
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      res.json(cached.result);
      return;
    }

    const result = await scanUrl(url);
    scanCache.set(url.trim().toLowerCase(), { result, timestamp: Date.now() });
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/report', authenticate, async (req: Request, res: Response) => {
  try {
    const { url } = req.body;
    if (!url) {
      res.status(400).json({ error: 'URL is required' });
      return;
    }

    const cached = scanCache.get(url.trim().toLowerCase());
    const result = cached?.result || await scanUrl(url);

    if (!cached) {
      scanCache.set(url.trim().toLowerCase(), { result, timestamp: Date.now() });
    }

    const report = generateReport(result);
    res.json({ report, score: result.score, severity: result.severity });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/history', authenticate, (req: Request, res: Response) => {
  const history = Array.from(scanCache.entries()).map(([url, entry]) => ({
    url,
    score: entry.result.score,
    severity: entry.result.severity,
    scannedAt: new Date(entry.timestamp).toISOString(),
    summary: entry.result.summary,
  }));
  res.json({ history });
});

export { router as vulnforgeRoutes };
