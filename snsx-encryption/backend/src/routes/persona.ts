import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import {
  createPersona, getPersona, getPersonaWithPassword, listPersonas,
  updatePersona, deletePersona, searchPersonas,
} from '../services/persona';

const router = Router();

router.post('/create', authenticate, (req: Request, res: Response) => {
  try {
    const { site, name, username, memo, customPassword, tags } = req.body;
    if (!site) {
      res.status(400).json({ error: 'Site is required' });
      return;
    }
    const persona = createPersona({ site, name, username, memo, customPassword, tags });
    res.json(persona);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/list', authenticate, (req: Request, res: Response) => {
  try {
    const tag = req.query.tag as string | undefined;
    const personas = listPersonas(tag);
    res.json({ personas });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/search', authenticate, (req: Request, res: Response) => {
  try {
    const q = req.query.q as string;
    if (!q) {
      res.status(400).json({ error: 'Search query is required' });
      return;
    }
    const personas = searchPersonas(q);
    res.json({ personas });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/:id', authenticate, (req: Request, res: Response) => {
  try {
    const showPassword = req.query.password === 'true';
    const persona = showPassword ? getPersonaWithPassword(req.params.id) : getPersona(req.params.id);
    if (!persona) {
      res.status(404).json({ error: 'Persona not found' });
      return;
    }
    res.json({ persona });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/:id', authenticate, (req: Request, res: Response) => {
  try {
    const { name, username, memo, tags, breached, breachCount } = req.body;
    const persona = updatePersona(req.params.id, { name, username, memo, tags, breached, breachCount });
    if (!persona) {
      res.status(404).json({ error: 'Persona not found' });
      return;
    }
    res.json({ persona });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/:id', authenticate, (req: Request, res: Response) => {
  try {
    const result = deletePersona(req.params.id);
    res.json({ deleted: result });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export { router as personaRoutes };
