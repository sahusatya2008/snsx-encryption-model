import { Router, Request, Response } from 'express';
import multer from 'multer';
import { authenticate } from '../middleware/auth';
import {
  createWorkspace, getWorkspace, listWorkspaces, uploadToWorkspace,
  readFileFromWorkspace, deleteFileFromWorkspace, updateWorkspacePolicy,
  destroyWorkspace, checkFilePolicy,
} from '../services/membrane';
import * as path from 'path';

const router = Router();
const upload = multer({ dest: path.resolve(__dirname, '../../data/membrane/upload'), limits: { fileSize: 100 * 1024 * 1024 } });

router.post('/workspaces', authenticate, (req: Request, res: Response) => {
  try {
    const { name, policy } = req.body;
    if (!name) {
      res.status(400).json({ error: 'Workspace name is required' });
      return;
    }
    const ws = createWorkspace({ name, ownerId: req.user!.id, policy });
    res.json({ workspace: ws });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/workspaces', authenticate, (req: Request, res: Response) => {
  try {
    const workspaces = listWorkspaces(req.user!.id);
    res.json({ workspaces });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/workspaces/:id', authenticate, (req: Request, res: Response) => {
  try {
    const ws = getWorkspace(req.params.id);
    if (!ws || ws.ownerId !== req.user!.id) {
      res.status(404).json({ error: 'Workspace not found' });
      return;
    }
    res.json({ workspace: ws });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/workspaces/:id/upload', authenticate, upload.single('file'), (req: Request, res: Response) => {
  try {
    const ws = getWorkspace(req.params.id);
    if (!ws || ws.ownerId !== req.user!.id) {
      res.status(404).json({ error: 'Workspace not found' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'File is required' });
      return;
    }
    const result = uploadToWorkspace(req.params.id, req.file.originalname, require('fs').readFileSync(req.file.path), req.file.mimetype);
    try { require('fs').unlinkSync(req.file.path); } catch {}
    if (result.blocked) {
      res.status(403).json({ error: result.reason });
      return;
    }
    res.json({ file: result.file });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/workspaces/:wsId/files/:fileId', authenticate, (req: Request, res: Response) => {
  try {
    const ws = getWorkspace(req.params.wsId);
    if (!ws || ws.ownerId !== req.user!.id) {
      res.status(404).json({ error: 'Workspace not found' });
      return;
    }
    const result = readFileFromWorkspace(req.params.wsId, req.params.fileId);
    if (!result.buffer) {
      res.status(404).json({ error: result.reason || 'File not found' });
      return;
    }
    const file = ws.files.find(f => f.id === req.params.fileId);
    res.set('Content-Type', file?.mime || 'application/octet-stream');
    res.set('Content-Disposition', `attachment; filename="${file?.name || 'file'}"`);
    res.send(result.buffer);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/workspaces/:wsId/files/:fileId', authenticate, (req: Request, res: Response) => {
  try {
    const result = deleteFileFromWorkspace(req.params.wsId, req.params.fileId);
    res.json({ deleted: result });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/workspaces/:id/policy', authenticate, (req: Request, res: Response) => {
  try {
    const ws = updateWorkspacePolicy(req.params.id, req.body);
    if (!ws) {
      res.status(404).json({ error: 'Workspace not found' });
      return;
    }
    res.json({ workspace: ws });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/workspaces/:id', authenticate, (req: Request, res: Response) => {
  try {
    const result = destroyWorkspace(req.params.id);
    res.json({ destroyed: result });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export { router as membraneRoutes };
