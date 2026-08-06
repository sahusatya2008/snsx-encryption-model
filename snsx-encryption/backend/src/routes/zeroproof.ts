import { Router, Request, Response } from 'express';
import { generateSalt, computeVerifier, serverInit, serverFinish } from '../services/zeroproof';

export default function zeroProofRoutes(): Router {
  const router = Router();

  const users = new Map<string, { salt: string; verifier: string; password: string }>();
  const sessions = new Map<string, { b: string; identity: string; salt: string; B: string }>();

  router.post('/register', (req: Request, res: Response) => {
    try {
      const { identity, password } = req.body;
      if (!identity || !password) return res.status(400).json({ error: 'identity and password required' });
      if (users.has(identity)) return res.status(409).json({ error: 'User already registered' });

      const salt = generateSalt();
      const verifier = computeVerifier(identity, password, salt);
      users.set(identity, { salt, verifier, password });
      res.json({ salt, identity });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.post('/init', (req: Request, res: Response) => {
    try {
      const { identity } = req.body;
      const user = users.get(identity);
      if (!user) return res.status(404).json({ error: 'User not found' });

      const { serverEphemeral, serverSession } = serverInit(user.salt, user.verifier);
      const sessionId = 'sess_' + require('crypto').randomBytes(8).toString('hex');
      sessions.set(sessionId, { b: serverSession, identity, salt: user.salt, B: serverEphemeral });

      res.json({ salt: user.salt, serverEphemeral, sessionId });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.post('/finish', (req: Request, res: Response) => {
    try {
      const { sessionId, clientEphemeral } = req.body;
      const session = sessions.get(sessionId);
      if (!session) return res.status(404).json({ error: 'Session not found' });

      const user = users.get(session.identity);
      if (!user) return res.status(404).json({ error: 'User not found' });

      const result = serverFinish(
        session.identity,
        user.password,
        session.salt,
        session.B,
        session.b,
        clientEphemeral,
      );

      if (!result) return res.status(401).json({ error: 'Authentication failed' });

      sessions.delete(sessionId);
      res.json({ key: result.key, proof: result.proof, identity: session.identity });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.get('/status', (req: Request, res: Response) => {
    res.json({ status: 'ok', protocol: 'SRP-6a', registeredUsers: users.size });
  });

  return router;
}
