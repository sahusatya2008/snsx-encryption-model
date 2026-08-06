import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { analyze } from '../services/cortex';

const router = Router();

router.post('/analyze', authenticate, (req: Request, res: Response) => {
  try {
    const { input } = req.body;
    if (!input || typeof input !== 'string') {
      res.status(400).json({ error: 'Text input is required' });
      return;
    }

    const result = analyze(input);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export { router as cortexRoutes };
