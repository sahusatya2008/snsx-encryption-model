import { Router, Request, Response } from 'express';
import {
  buildCircuit, destroyCircuit, onionRoute, receiveOnCircuit,
  createHiddenService, getHiddenServices, generateOnionAddress,
  getDirectoryNodes, getCircuitStats,
} from '../services/phantomnet';

export default function phantomNetRoutes(): Router {
  const router = Router();

  router.post('/circuit', (req: Request, res: Response) => {
    try {
      const hops = Math.min(Math.max(parseInt(req.body.hops) || 3, 1), 3);
      const circuit = buildCircuit(hops);
      res.json({
        id: circuit.id,
        nodes: circuit.nodes.map(n => ({ id: n.id, name: n.name, address: n.address })),
        hopCount: circuit.hopKeys.length,
        state: circuit.state,
        createdAt: circuit.createdAt,
      });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.delete('/circuit/:circuitId', (req: Request, res: Response) => {
    try {
      const ok = destroyCircuit(req.params.circuitId);
      if (!ok) return res.status(404).json({ error: 'Circuit not found' });
      res.json({ destroyed: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.post('/route/:circuitId', (req: Request, res: Response) => {
    try {
      const { payload } = req.body;
      if (!payload) return res.status(400).json({ error: 'payload required' });
      const result = onionRoute(req.params.circuitId, Buffer.from(payload, 'utf-8'));
      if (!result) return res.status(404).json({ error: 'Circuit not found or inactive' });
      res.json(result);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.post('/receive/:circuitId', (req: Request, res: Response) => {
    try {
      const { encryptedLayers } = req.body;
      if (!encryptedLayers) return res.status(400).json({ error: 'encryptedLayers required' });
      const data = receiveOnCircuit(req.params.circuitId, encryptedLayers);
      if (!data) return res.status(404).json({ error: 'Circuit not found or inactive' });
      res.json({ data: data.toString('utf-8') });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.post('/hidden-service', (req: Request, res: Response) => {
    try {
      const port = parseInt(req.body.port) || 80;
      const service = createHiddenService(port);
      res.json({
        id: service.id,
        onionAddress: service.onionAddress,
        port: service.port,
        createdAt: service.createdAt,
      });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/hidden-services', (req: Request, res: Response) => {
    try {
      const services = getHiddenServices();
      res.json(services.map(s => ({
        id: s.id, onionAddress: s.onionAddress, port: s.port, createdAt: s.createdAt,
      })));
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/onion-address', (req: Request, res: Response) => {
    try {
      const addr = generateOnionAddress();
      res.json(addr);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/nodes', (req: Request, res: Response) => {
    try {
      const nodes = getDirectoryNodes();
      res.json(nodes.map(n => ({ id: n.id, name: n.name, address: n.address })));
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/circuits/stats', (req: Request, res: Response) => {
    try {
      const stats = getCircuitStats();
      res.json(stats);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/status', (req: Request, res: Response) => {
    res.json({ status: 'ok', type: 'Onion Routing Simulator' });
  });

  return router;
}
