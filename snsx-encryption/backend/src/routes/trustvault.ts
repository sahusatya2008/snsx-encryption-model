import { Router, Request, Response } from 'express';
import {
  createVault, getVaults, getVaultById, deleteVault,
  generateKey, getKey, revealPrivateKey, revokeKey,
  rotateKey, deriveChildKey, socialRecoverySplit,
  socialRecoveryCombine, getVaultStats, exportKeyBackup,
} from '../services/trustvault';

export default function trustVaultRoutes(): Router {
  const router = Router();

  router.post('/vault', (req: Request, res: Response) => {
    try {
      const { name, description } = req.body;
      if (!name) return res.status(400).json({ error: 'name required' });
      res.json(createVault(name, description || ''));
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/vaults', (req: Request, res: Response) => {
    try { res.json(getVaults()); }
    catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/vault/:vaultId', (req: Request, res: Response) => {
    try {
      const vault = getVaultById(req.params.vaultId);
      if (!vault) return res.status(404).json({ error: 'Vault not found' });
      const safeKeys = vault.keys.map(k => ({
        id: k.id, name: k.name, algorithm: k.algorithm, keySize: k.keySize,
        fingerprint: k.fingerprint, purpose: k.purpose, tags: k.tags,
        depth: k.depth, parentId: k.parentId, createdAt: k.createdAt,
        expiresAt: k.expiresAt, revoked: k.revoked,
      }));
      res.json({ ...vault, keys: safeKeys });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.delete('/vault/:vaultId', (req: Request, res: Response) => {
    try {
      const ok = deleteVault(req.params.vaultId);
      if (!ok) return res.status(404).json({ error: 'Vault not found' });
      res.json({ deleted: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.post('/vault/:vaultId/key', (req: Request, res: Response) => {
    try {
      const { name, algorithm, keySize, purpose, tags, parentId } = req.body;
      if (!name) return res.status(400).json({ error: 'name required' });
      const key = generateKey(req.params.vaultId, name, algorithm, keySize, purpose, tags, parentId);
      if (!key) return res.status(404).json({ error: 'Vault not found' });
      res.json(key);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/vault/:vaultId/key/:keyId', (req: Request, res: Response) => {
    try {
      const key = getKey(req.params.vaultId, req.params.keyId);
      if (!key) return res.status(404).json({ error: 'Key not found' });
      res.json(key);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.post('/vault/:vaultId/key/:keyId/reveal', (req: Request, res: Response) => {
    try {
      const result = revealPrivateKey(req.params.vaultId, req.params.keyId);
      if (!result) return res.status(404).json({ error: 'Key not found or revoked' });
      res.json(result);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.post('/vault/:vaultId/key/:keyId/revoke', (req: Request, res: Response) => {
    try {
      const ok = revokeKey(req.params.vaultId, req.params.keyId);
      if (!ok) return res.status(404).json({ error: 'Key not found' });
      res.json({ revoked: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.post('/vault/:vaultId/key/:keyId/rotate', (req: Request, res: Response) => {
    try {
      const newKey = rotateKey(req.params.vaultId, req.params.keyId);
      if (!newKey) return res.status(404).json({ error: 'Key not found' });
      res.json(newKey);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.post('/vault/:vaultId/key/:keyId/derive', (req: Request, res: Response) => {
    try {
      const index = parseInt(req.body.index) || 0;
      const childKey = deriveChildKey(req.params.vaultId, req.params.keyId, index);
      if (!childKey) return res.status(404).json({ error: 'Parent key not found' });
      res.json(childKey);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.post('/social-recovery/split', (req: Request, res: Response) => {
    try {
      const { secret, totalShares, threshold } = req.body;
      if (!secret || !totalShares || !threshold) {
        return res.status(400).json({ error: 'secret, totalShares, and threshold required' });
      }
      const result = socialRecoverySplit(Buffer.from(secret, 'hex'), totalShares, threshold);
      res.json(result);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.post('/social-recovery/combine', (req: Request, res: Response) => {
    try {
      const { shares, threshold } = req.body;
      if (!shares || !threshold) return res.status(400).json({ error: 'shares and threshold required' });
      const secret = socialRecoveryCombine(shares, threshold);
      res.json({ secret: secret.toString('hex') });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/vault/:vaultId/stats', (req: Request, res: Response) => {
    try {
      const stats = getVaultStats(req.params.vaultId);
      if (!stats) return res.status(404).json({ error: 'Vault not found' });
      res.json(stats);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/vault/:vaultId/export', (req: Request, res: Response) => {
    try {
      const backup = exportKeyBackup(req.params.vaultId);
      if (!backup) return res.status(404).json({ error: 'Vault not found' });
      res.json(JSON.parse(backup));
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/status', (req: Request, res: Response) => {
    res.json({ status: 'ok', type: 'Key Management Infrastructure' });
  });

  return router;
}
