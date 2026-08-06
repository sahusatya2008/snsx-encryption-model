import { Router, Request, Response } from 'express';
import { generateKeypair, encapsulate, decapsulate, quantumEncrypt, quantumDecrypt } from '../services/quantumforge';

export default function quantumForgeRoutes(): Router {
  const router = Router();

  router.post('/keypair', (req: Request, res: Response) => {
    try {
      const { publicKey, secretKey } = generateKeypair();
      res.json({ publicKey: publicKey.toString('hex'), secretKey: secretKey.toString('hex') });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.post('/encapsulate', (req: Request, res: Response) => {
    try {
      const { publicKey } = req.body;
      const { ciphertext, sharedSecret } = encapsulate(Buffer.from(publicKey, 'hex'));
      res.json({ ciphertext: ciphertext.toString('hex'), sharedSecret: sharedSecret.toString('hex') });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.post('/decapsulate', (req: Request, res: Response) => {
    try {
      const { ciphertext, secretKey } = req.body;
      const sharedSecret = decapsulate(Buffer.from(ciphertext, 'hex'), Buffer.from(secretKey, 'hex'));
      res.json({ sharedSecret: sharedSecret.toString('hex') });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.post('/encrypt', (req: Request, res: Response) => {
    try {
      const { plaintext, publicKey } = req.body;
      const { ciphertext, encapsulatedKey } = quantumEncrypt(
        Buffer.from(plaintext, 'utf-8'),
        Buffer.from(publicKey, 'hex'),
      );
      res.json({ ciphertext: ciphertext.toString('hex'), encapsulatedKey: encapsulatedKey.toString('hex') });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.post('/decrypt', (req: Request, res: Response) => {
    try {
      const { ciphertext, encapsulatedKey, secretKey } = req.body;
      const plaintext = quantumDecrypt(
        Buffer.from(ciphertext, 'hex'),
        Buffer.from(encapsulatedKey, 'hex'),
        Buffer.from(secretKey, 'hex'),
      );
      res.json({ plaintext: plaintext.toString('utf-8') });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  router.get('/status', (req: Request, res: Response) => {
    res.json({ status: 'ok', algorithm: 'Module-LWE KEM (Kyber-512)', securityLevel: 'post-quantum' });
  });

  return router;
}
