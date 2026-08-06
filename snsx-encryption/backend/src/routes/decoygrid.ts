import { Router, Request, Response } from 'express';
import {
  createDecoy, getDecoys, getDecoy, simulateAccess,
  getDetections, clearDetections, deleteDecoy,
  getDecoyTypes, getStats,
} from '../services/decoygrid';

export default function decoyGridRoutes(): Router {
  const router = Router();

  router.post('/decoy', (req: Request, res: Response) => {
    try {
      const { type, name, tags, alertOnAccess } = req.body;
      if (!type || !name) return res.status(400).json({ error: 'type and name required' });
      const decoy = createDecoy(type, name, tags || [], alertOnAccess !== false);
      if (!decoy) return res.status(400).json({ error: 'Invalid decoy type. Use: ' + getDecoyTypes().map(t => t.id).join(', ') });
      res.json(decoy);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/decoys', (req: Request, res: Response) => {
    try { res.json(getDecoys()); }
    catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/decoy/:id', (req: Request, res: Response) => {
    try {
      const decoy = getDecoy(req.params.id);
      if (!decoy) return res.status(404).json({ error: 'Decoy not found' });
      res.json(decoy);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.post('/decoy/:id/access', (req: Request, res: Response) => {
    try {
      const { source, ip, userAgent } = req.body;
      const result = simulateAccess(req.params.id, source || 'unknown', ip || '0.0.0.0', userAgent || 'unknown');
      if (!result) return res.status(404).json({ error: 'Decoy not found' });
      res.json(result);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/detections', (req: Request, res: Response) => {
    try { res.json(getDetections()); }
    catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.delete('/detections', (req: Request, res: Response) => {
    try { clearDetections(); res.json({ cleared: true }); }
    catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.delete('/decoy/:id', (req: Request, res: Response) => {
    try {
      const ok = deleteDecoy(req.params.id);
      if (!ok) return res.status(404).json({ error: 'Decoy not found' });
      res.json({ deleted: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/types', (req: Request, res: Response) => {
    try { res.json(getDecoyTypes()); }
    catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/stats', (req: Request, res: Response) => {
    try { res.json(getStats()); }
    catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/status', (req: Request, res: Response) => {
    res.json({ status: 'ok', type: 'Deception Grid' });
  });

  return router;
}
