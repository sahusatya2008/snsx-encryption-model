import { Router, Request, Response } from 'express';
import multer from 'multer';
import { authenticate } from '../middleware/auth';
import { analyzePcap, getReport, listReports, deleteReport } from '../services/netsight';
import * as fs from 'fs';
import * as path from 'path';

const router = Router();
const upload = multer({ dest: path.resolve(__dirname, '../../data/netsight/upload'), limits: { fileSize: 200 * 1024 * 1024 } });

router.post('/analyze', authenticate, upload.single('pcap'), (req: Request, res: Response) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'PCAP file is required' });
      return;
    }
    const buffer = fs.readFileSync(req.file.path);
    try { fs.unlinkSync(req.file.path); } catch {}
    const report = analyzePcap(req.file.originalname, buffer);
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

export { router as netsightRoutes };
