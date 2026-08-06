import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { analyzeCredentials, generateStrongPassword, batchCheck, BreachCheckResult } from '../services/breachwatch';

const router = Router();

router.post('/check', authenticate, (req: Request, res: Response) => {
  try {
    const { password, email } = req.body;
    if (!password) {
      res.status(400).json({ error: 'Password is required' });
      return;
    }

    const result = analyzeCredentials(password, email);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/batch', authenticate, (req: Request, res: Response) => {
  try {
    const { credentials } = req.body;
    if (!credentials || !Array.isArray(credentials)) {
      res.status(400).json({ error: 'Credentials array is required' });
      return;
    }

    const results = batchCheck(credentials);
    const compromised = results.filter(r => r.password.compromised);
    res.json({ results, totalCompromised: compromised.length });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/generate', authenticate, (req: Request, res: Response) => {
  try {
    const length = parseInt(req.query.length as string) || 24;
    const count = Math.min(parseInt(req.query.count as string) || 1, 10);

    const passwords = Array.from({ length: count }, () => generateStrongPassword(length));
    res.json({ passwords });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export { router as breachwatchRoutes };
