import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { encryptWithChaosKey, decryptWithChaosKey, getKeyStatus, revokeKey, cleanExpired } from '../services/chaoskey';

const router = Router();

router.post('/encrypt', authenticate, (req: Request, res: Response) => {
  try {
    const { data, maxAccess, expiresInMs } = req.body;
    if (!data) {
      res.status(400).json({ error: 'Data is required' });
      return;
    }
    const result = encryptWithChaosKey(data, maxAccess || 1, expiresInMs || 86400000);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/decrypt', authenticate, (req: Request, res: Response) => {
  try {
    const { keyId, accessToken } = req.body;
    if (!keyId || !accessToken) {
      res.status(400).json({ error: 'keyId and accessToken are required' });
      return;
    }
    const result = decryptWithChaosKey(keyId, accessToken);
    if (!result) {
      res.status(404).json({ error: 'Key not found, expired, or already used' });
      return;
    }
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/status/:keyId', authenticate, (req: Request, res: Response) => {
  try {
    const result = getKeyStatus(req.params.keyId);
    if (!result) {
      res.status(404).json({ error: 'Key not found' });
      return;
    }
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/:keyId', authenticate, (req: Request, res: Response) => {
  try {
    const result = revokeKey(req.params.keyId);
    res.json({ revoked: result });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/clean', authenticate, (req: Request, res: Response) => {
  try {
    const count = cleanExpired();
    res.json({ cleaned: count });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export { router as chaoskeyRoutes };
