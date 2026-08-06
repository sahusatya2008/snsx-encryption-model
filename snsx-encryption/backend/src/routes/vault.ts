import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { vaultStorage } from '../services/vault-storage';
import { storageCrypt } from '../services/crypt';

const router = Router();

router.get('/items', (req, res) => {
  const items = vaultStorage.list();
  res.json({ items, count: items.length });
});

router.post('/store', (req, res) => {
  const { name, type, data, selfDestruct, expiresIn } = req.body;

  if (!data) {
    return res.status(400).json({ error: 'Data required', code: 'VAULT_001' });
  }

  const id = uuidv4();
  const meta = vaultStorage.store(id, name, type, data, selfDestruct, expiresIn || null);

  res.json({
    status: 'stored',
    id: meta.id,
    name: meta.name,
    size: meta.size,
    selfDestruct: meta.selfDestruct,
  });
});

router.get('/retrieve/:id', (req, res) => {
  const result = vaultStorage.retrieve(req.params.id);

  if (!result) {
    return res.status(404).json({ error: 'Item not found', code: 'VAULT_002' });
  }

  res.json({
    id: result.meta.id,
    name: result.meta.name,
    type: result.meta.type,
    size: result.meta.size,
    accessCount: result.meta.accessCount,
    data: result.payload,
  });
});

router.get('/meta/:id', (req, res) => {
  const meta = vaultStorage.getMeta(req.params.id);
  if (!meta) {
    return res.status(404).json({ error: 'Item not found', code: 'VAULT_002' });
  }
  res.json({
    id: meta.id,
    name: meta.name,
    type: meta.type,
    size: meta.size,
    createdAt: meta.createdAt,
    expiresAt: meta.expiresAt,
    accessCount: meta.accessCount,
    selfDestruct: meta.selfDestruct,
  });
});

router.delete('/destroy/:id', (req, res) => {
  const destroyed = vaultStorage.destroy(req.params.id);
  if (!destroyed) {
    return res.status(404).json({ error: 'Item not found', code: 'VAULT_002' });
  }
  res.json({ status: 'destroyed', id: req.params.id });
});

router.post('/share/:id', (req, res) => {
  const meta = vaultStorage.getMeta(req.params.id);
  if (!meta) {
    return res.status(404).json({ error: 'Item not found', code: 'VAULT_002' });
  }

  const shareToken = uuidv4().replace(/-/g, '').substring(0, 16);
  const expiresIn = req.body.expiresIn || 3600;

  res.json({
    shareToken: `snsx_share_${shareToken}`,
    expiresIn,
    url: `/api/vault/shared/${shareToken}`,
  });
});

export { router as vaultRoutes };
