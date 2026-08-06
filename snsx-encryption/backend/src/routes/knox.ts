import { Router, Request, Response } from 'express';
import {
  createVault, addLayer, revealLayer, findCorrectLayer,
  getVault, listVaults, deleteVault, generateDecoyData,
} from '../services/knox';

export default function knoxRoutes(): Router {
  const router = Router();

  router.post('/vault', (req: Request, res: Response) => {
    try {
      const { name, description } = req.body;
      if (!name) return res.status(400).json({ error: 'name required' });
      const vault = createVault(name, description || '');
      res.json(vault);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.post('/vault/:vaultId/layer', (req: Request, res: Response) => {
    try {
      const { passphrase, data, layerName, description, isDecoy } = req.body;
      if (!passphrase || !data) return res.status(400).json({ error: 'passphrase and data required' });
      const layer = addLayer(req.params.vaultId, passphrase, data, layerName || '', description || '', !!isDecoy);
      if (!layer) return res.status(404).json({ error: 'Vault not found' });
      res.json(layer);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.post('/vault/:vaultId/reveal/:layerId', (req: Request, res: Response) => {
    try {
      const { passphrase } = req.body;
      if (!passphrase) return res.status(400).json({ error: 'passphrase required' });
      const result = revealLayer(req.params.vaultId, passphrase, req.params.layerId);
      if (!result) return res.status(401).json({ error: 'Wrong passphrase or layer not found' });
      res.json(result);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.post('/vault/:vaultId/find', (req: Request, res: Response) => {
    try {
      const { passphrase } = req.body;
      if (!passphrase) return res.status(400).json({ error: 'passphrase required' });
      const result = findCorrectLayer(req.params.vaultId, passphrase);
      if (!result) return res.status(401).json({ error: 'No layer matches this passphrase' });
      res.json(result);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/vault/:vaultId', (req: Request, res: Response) => {
    try {
      const vault = getVault(req.params.vaultId);
      if (!vault) return res.status(404).json({ error: 'Vault not found' });
      const safeLayers = vault.layers.map(l => ({ id: l.id, name: l.name, description: l.description, isDecoy: l.isDecoy, createdAt: l.createdAt }));
      res.json({ ...vault, layers: safeLayers });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/vaults', (req: Request, res: Response) => {
    try { res.json(listVaults()); }
    catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.delete('/vault/:vaultId', (req: Request, res: Response) => {
    try {
      const ok = deleteVault(req.params.vaultId);
      if (!ok) return res.status(404).json({ error: 'Vault not found' });
      res.json({ deleted: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/decoy-data/:template', (req: Request, res: Response) => {
    try {
      const data = generateDecoyData(req.params.template);
      res.json({ template: req.params.template, data });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/status', (req: Request, res: Response) => {
    res.json({ status: 'ok', type: 'Plausible Deniability Vault' });
  });

  return router;
}
