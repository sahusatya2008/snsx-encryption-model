import { Router } from 'express';
import { authenticate, requireAdmin } from '../middleware/auth';
import { userService } from '../services/users';
import { activityLog } from '../services/activity-log';

const router = Router();

router.use(authenticate, requireAdmin);

router.get('/stats', (req, res) => {
  const userStats = userService.getStats();
  const logStats = activityLog.getStats();
  res.json({
    users: userStats,
    logs: logStats,
    server: {
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      cpu: process.cpuUsage(),
      nodeVersion: process.version,
      timestamp: Date.now(),
    },
  });
});

router.get('/users', (req, res) => {
  const users = userService.listUsers();
  res.json({ users, total: users.length });
});

router.get('/users/:id', (req, res) => {
  const user = userService.getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found', code: 'ADM_001' });
  res.json({ user });
});

router.put('/users/:id', (req, res) => {
  const { username, email, role, isActive } = req.body;
                       
  if (req.user!.id === req.params.id && role === 'user') {
    return res.status(400).json({ error: 'Cannot demote yourself', code: 'ADM_002' });
  }
  const updated = userService.updateUser(req.params.id, { username, email, role, isActive });
  if (!updated) return res.status(404).json({ error: 'User not found', code: 'ADM_001' });
  activityLog.logAdmin('user_update', req.user!.id, req.user!.username, { targetId: req.params.id, updates: { username, email, role, isActive } });
  res.json({ status: 'updated', user: updated });
});

router.delete('/users/:id', (req, res) => {
  if (req.user!.id === req.params.id) {
    return res.status(400).json({ error: 'Cannot delete yourself', code: 'ADM_003' });
  }
  const deleted = userService.deleteUser(req.params.id);
  if (!deleted) return res.status(404).json({ error: 'User not found or is admin', code: 'ADM_001' });
  activityLog.logAdmin('user_delete', req.user!.id, req.user!.username, { targetId: req.params.id });
  res.json({ status: 'deleted' });
});

router.get('/logs', (req, res) => {
  const category = req.query.category as string | undefined;
  const limit = Math.min(parseInt(req.query.limit as string) || 100, 1000);
  const offset = parseInt(req.query.offset as string) || 0;
  const validCategory = category === 'auth' || category === 'admin' || category === 'crypto' ? category : undefined;
  const result = activityLog.getLogs(validCategory, limit, offset);
  res.json(result);
});

router.get('/logs/user/:userId', (req, res) => {
  const logs = activityLog.getLogsByUser(req.params.userId);
  res.json({ logs, total: logs.length });
});

router.get('/metrics', (req, res) => {
  const now = Date.now();
  res.json({
    totalEncryptions: 0,
    totalDecryptions: 0,
    totalFilesProcessed: 0,
    engineUptime: process.uptime() * 1000,
    startTime: now - process.uptime() * 1000,
    uptimeHuman: formatUptime(process.uptime() * 1000),
    memory: process.memoryUsage(),
    cpu: process.cpuUsage(),
    version: '1.0.0',
  });
});

router.get('/layers', (req, res) => {
  res.json({
    layers: [
      { id: 0, name: 'Symbolic Transformation', status: 'active', strength: 256 },
      { id: 1, name: 'Dynamic Encoding', status: 'active', strength: 512 },
      { id: 2, name: 'Recursive Permutation', status: 'active', strength: 'N!' },
      { id: 3, name: 'Data Fragmentation', status: 'active', strength: 'variable' },
      { id: 4, name: 'Entropy Reshaping', status: 'active', strength: 'amplified' },
      { id: 5, name: 'Matrix Mutation', status: 'active', strength: 'R*C' },
      { id: 6, name: 'Bit Displacement', status: 'active', strength: 8 },
      { id: 7, name: 'Memory State Obfuscation', status: 'active', strength: 'dynamic' },
      { id: 8, name: 'Context-Dependent Scrambling', status: 'active', strength: 'adaptive' },
      { id: 9, name: 'Recursive State-Lock', status: 'active', strength: 'infinite' },
    ],
    totalLayers: 10,
    pipelineStatus: 'operational',
  });
});

router.get('/config', (req, res) => {
  res.json({
    engineVersion: '1.0.0',
    maxFileSize: 1073741824,
    supportedTypes: ['text', 'image', 'video', 'pdf', 'document', 'binary', 'archive', 'source'],
    layersEnabled: 10,
    offlineMode: true,
    hardwareBinding: false,
    distributedStorage: false,
    memoryWiping: true,
    ephemeralSessions: true,
  });
});

function formatUptime(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  return `${days}d ${hours % 24}h ${minutes % 60}m ${seconds % 60}s`;
}

export { router as adminRoutes };
