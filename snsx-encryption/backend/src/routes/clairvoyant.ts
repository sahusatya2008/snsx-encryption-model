import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { analyzeCredentials, getReport, listReports, deleteReport, ClairvoyantCredential } from '../services/clairvoyant';

const router = Router();

router.post('/analyze', authenticate, (req: Request, res: Response) => {
  try {
    const { credentials } = req.body;
    if (!credentials || !Array.isArray(credentials) || credentials.length === 0) {
      res.status(400).json({ error: 'Credentials array is required (min 1 entry)' });
      return;
    }
    const report = analyzeCredentials(credentials as ClairvoyantCredential[]);
    res.json(report);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/reports', authenticate, (req: Request, res: Response) => {
  try {
    const reports = listReports();
    res.json({ reports });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/reports/:id', authenticate, (req: Request, res: Response) => {
  try {
    const report = getReport(req.params.id);
    if (!report) {
      res.status(404).json({ error: 'Report not found' });
      return;
    }
    res.json(report);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/reports/:id', authenticate, (req: Request, res: Response) => {
  try {
    const result = deleteReport(req.params.id);
    res.json({ deleted: result });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export { router as clairvoyantRoutes };
