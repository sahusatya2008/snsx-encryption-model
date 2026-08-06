import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import {
  createVault,
  sendHeartbeat,
  getVaultInfo,
  accessVault,
  releaseVault,
  listVaults,
  checkExpiredVaults,
  destroyVault,
} from '../services/timelock';

const router = Router();

router.post('/vaults', authenticate, (req: Request, res: Response) => {
  try {
    const { name, secret, numShares, threshold, heartbeatMinutes, expiresAfterMinutes, recipients } = req.body;
    if (!secret || !name) {
      res.status(400).json({ error: 'Secret and name are required' });
      return;
    }

    const result = createVault({
      name,
      secret,
      ownerId: req.user!.id,
      ownerHint: req.user!.username,
      numShares: numShares || 5,
      threshold: threshold || 3,
      heartbeatMinutes: heartbeatMinutes || 30,
      expiresAfterMinutes: expiresAfterMinutes || 525600,
      recipients: recipients || [],
    });

    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/vaults/:id/heartbeat', authenticate, (req: Request, res: Response) => {
  try {
    const result = sendHeartbeat(req.params.id);
    if (!result) {
      res.status(404).json({ error: 'Vault not found' });
      return;
    }
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/vaults', authenticate, (req: Request, res: Response) => {
  try {
    const vaults = listVaults(req.user!.id);
    res.json({ vaults });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/vaults/:id', authenticate, (req: Request, res: Response) => {
  try {
    const vault = getVaultInfo(req.params.id);
    if (!vault || vault.ownerId !== req.user!.id) {
      res.status(404).json({ error: 'Vault not found' });
      return;
    }
    res.json({ vault });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/vaults/:id/access', authenticate, (req: Request, res: Response) => {
  try {
    const { shares } = req.body;
    if (!shares || !Array.isArray(shares)) {
      res.status(400).json({ error: 'Shares array is required' });
      return;
    }
    const result = accessVault(req.params.id, shares);
    if (!result) {
      res.status(403).json({ error: 'Cannot access vault — heartbeat still active or insufficient shares' });
      return;
    }
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/vaults/:id/release', authenticate, (req: Request, res: Response) => {
  try {
    const result = releaseVault(req.params.id);
    if (!result) {
      res.status(403).json({ error: 'Vault heartbeat still active or already claimed' });
      return;
    }
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/vaults/:id', authenticate, (req: Request, res: Response) => {
  try {
    const vault = getVaultInfo(req.params.id);
    if (!vault || vault.ownerId !== req.user!.id) {
      res.status(404).json({ error: 'Vault not found' });
      return;
    }
    destroyVault(req.params.id);
    res.json({ status: 'destroyed' });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/check-expired', authenticate, (req: Request, res: Response) => {
  try {
    const result = checkExpiredVaults();
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export { router as timelockRoutes };
