import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { createChannel, accessChannel, getChannelStatus, destroyChannel, cleanExpired } from '../services/ghostlink';

const router = Router();

router.post('/create', authenticate, (req: Request, res: Response) => {
  try {
    const { message, expiresInMs, maxAccess } = req.body;
    if (!message) {
      res.status(400).json({ error: 'Message is required' });
      return;
    }
    const result = createChannel({ message, expiresInMs: expiresInMs || 3600000, maxAccess: maxAccess || 1 });
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/access', authenticate, (req: Request, res: Response) => {
  try {
    const { link } = req.body;
    if (!link) {
      res.status(400).json({ error: 'Link is required' });
      return;
    }
    const result = accessChannel(link);
    if (!result) {
      res.status(404).json({ error: 'Channel not found, expired, or already accessed' });
      return;
    }
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/status', authenticate, (req: Request, res: Response) => {
  try {
    const { link } = req.body;
    if (!link) {
      res.status(400).json({ error: 'Link is required' });
      return;
    }
    const result = getChannelStatus(link);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/:link', authenticate, (req: Request, res: Response) => {
  try {
    const result = destroyChannel(req.params.link);
    res.json({ destroyed: result });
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

export { router as ghostlinkRoutes };
