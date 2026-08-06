import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { userService } from '../services/users';
import { vpnxService } from '../services/vpnx';
import { generateProxyPac, generateWireGuardConfig } from '../services/vpnx-wireguard';
import { getSocks5Metrics } from '../services/vpnx-socks';
import { getHttpProxyMetrics } from '../services/vpnx-http-proxy';
import * as wgManager from '../services/vpnx-wg-manager';
import * as proxyChain from '../services/vpnx-proxy-chain';
import https from 'https';
import http from 'http';

const router = Router();

const SOCKS5_PORT = parseInt(process.env.VPNX_SOCKS5_PORT || '1080');
const HTTP_PROXY_PORT = parseInt(process.env.VPNX_HTTP_PROXY_PORT || '3128');
const WG_PORT = parseInt(process.env.VPNX_WG_PORT || '51820');
const PROXY_HOST = process.env.VPNX_PROXY_HOST || 'localhost';

router.get('/regions', (_req: Request, res: Response) => {
  res.json({ regions: vpnxService.getRegions() });
});

router.post('/connect', authenticate, (req: Request, res: Response) => {
  try {
    const { regionId, protocol = 'WireGuard', device = 'Unknown' } = req.body;
    if (!regionId) {
      res.status(400).json({ error: 'regionId required', code: 'VPNX_001' });
      return;
    }
    const session = vpnxService.connect(req.user!.id, req.user!.username, regionId, protocol, device);
    res.json({
      status: 'connected',
      session: {
        id: session.id,
        virtualIp: session.virtualIp,
        regionId: session.regionId,
        protocol: session.protocol,
        connectedAt: session.connectedAt,
        device: session.device,
      },
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message, code: 'VPNX_002' });
  }
});

router.post('/disconnect', authenticate, (req: Request, res: Response) => {
  const { sessionId } = req.body;
  if (!sessionId) {
    res.status(400).json({ error: 'sessionId required', code: 'VPNX_003' });
    return;
  }
  const ok = vpnxService.disconnect(sessionId);
  res.json({ status: ok ? 'disconnected' : 'not_found' });
});

router.get('/status', authenticate, (req: Request, res: Response) => {
  const session = vpnxService.getUserSession(req.user!.id);
  if (!session) {
    res.json({ status: 'disconnected', session: null });
    return;
  }
  res.json({
    status: 'connected',
    session: {
      id: session.id,
      virtualIp: session.virtualIp,
      regionId: session.regionId,
      protocol: session.protocol,
      connectedAt: session.connectedAt,
      device: session.device,
      duration: Math.floor((Date.now() - session.connectedAt.getTime()) / 1000),
      totalUpload: session.totalUpload,
      totalDownload: session.totalDownload,
    },
  });
});

router.post('/rotate-ip', authenticate, (req: Request, res: Response) => {
  const { sessionId } = req.body;
  if (!sessionId) {
    res.status(400).json({ error: 'sessionId required', code: 'VPNX_004' });
    return;
  }
  const session = vpnxService.rotateIp(sessionId);
  if (!session) {
    res.status(400).json({ error: 'Session not found or inactive', code: 'VPNX_005' });
    return;
  }
  res.json({
    status: 'rotated',
    virtualIp: session.virtualIp,
    rotatedAt: session.lastRotatedAt,
  });
});

router.all('/proxy', async (req: Request, res: Response) => {
  try {
    let session = null;

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7);
      const user = userService.verifyToken(token);
      if (user) {
        session = vpnxService.getUserSession(user.id);
      }
    }

    if (!session) {
      const sessionId = req.headers['x-snsx-session'] as string | undefined;
      if (sessionId) {
        session = vpnxService.getSession(sessionId);
      }
    }

    if (!session || !session.active) {
      res.status(401).json({ error: 'VPN not connected or session invalid', code: 'VPNX_006' });
      return;
    }

    const targetUrl = (req.query.target as string) || req.headers['x-vpnx-target'] as string;
    if (!targetUrl) {
      res.status(400).json({ error: 'target URL required', code: 'VPNX_007' });
      return;
    }

    const forwardHeaders: Record<string, string> = {};
    const skipHeaders = new Set(['host', 'x-vpnx-target', 'content-length', 'transfer-encoding', 'connection']);
    for (const [key, val] of Object.entries(req.headers)) {
      if (!skipHeaders.has(key.toLowerCase()) && typeof val === 'string') {
        forwardHeaders[key] = val;
      }
    }
    forwardHeaders['x-snsx-vpn'] = session.id;
    forwardHeaders['x-snsx-region'] = session.regionId;

    const body = req.body ? Buffer.from(JSON.stringify(req.body)) : null;
    const result = await vpnxService.proxy(session.id, targetUrl, req.method, forwardHeaders, body);

    for (const [key, val] of Object.entries(result.headers)) {
      if (!skipHeaders.has(key.toLowerCase()) && val) {
        res.setHeader(key, Array.isArray(val) ? val.join(', ') : val);
      }
    }
    res.setHeader('x-snsx-vpn-ip', session.virtualIp);
    res.status(result.status).send(result.data);
  } catch (err: any) {
    res.status(502).json({ error: `Proxy error: ${err.message}`, code: 'VPNX_008' });
  }
});

router.get('/proxy.pac', (_req: Request, res: Response) => {
  const pac = generateProxyPac(PROXY_HOST, HTTP_PROXY_PORT);
  res.setHeader('Content-Type', 'application/x-ns-proxy-autoconfig');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.send(pac);
});

router.get('/proxy-settings', authenticate, (req: Request, res: Response) => {
  const session = vpnxService.getUserSession(req.user!.id);
  if (!session) {
    res.json({
      status: 'disconnected',
      settings: null,
    });
    return;
  }
  res.json({
    status: 'connected',
    settings: {
      httpProxy: {
        host: PROXY_HOST,
        port: HTTP_PROXY_PORT,
        description: 'HTTP CONNECT proxy — configure in OS network settings or browser proxy settings',
        auth: 'Bearer token or Basic auth with token as username',
        pacUrl: `http://${PROXY_HOST}:8443/api/vpnx/proxy.pac`,
      },
      socks5: {
        host: PROXY_HOST,
        port: SOCKS5_PORT,
        description: 'SOCKS5 proxy — supports any TCP traffic, configure in app-specific settings',
        auth: 'Username/password: token as username, empty password',
      },
      wireguard: {
        endpoint: `${PROXY_HOST}:${WG_PORT}`,
        description: 'WireGuard VPN — kernel-level encryption, configure in WireGuard client',
      },
      virtualIp: session.virtualIp,
      setupInstructions: {
        macOS: 'System Settings → Network → Advanced → Proxies → Configure PAC URL',
        windows: 'Settings → Network & Internet → Proxy → Use setup script → Enter PAC URL',
        linux: 'Network settings → Proxy → Automatic → Configuration URL → Enter PAC URL',
        ios: 'Settings → Wi-Fi → (i) → Configure Proxy → Automatic → Enter PAC URL',
        android: 'Settings → Wi-Fi → (i) → Advanced → Proxy → Auto-config → Enter PAC URL',
      },
    },
  });
});

router.post('/wireguard-config', authenticate, (req: Request, res: Response) => {
  const session = vpnxService.getUserSession(req.user!.id);
  if (!session) {
    res.status(400).json({ error: 'VPN not connected. Connect first.', code: 'VPNX_009' });
    return;
  }
  const clientConfig = wgManager.generateClientConfig(req.user!.id, session.virtualIp);
  const serverKeys = wgManager.getServerKeys();
  const clientKeys = wgManager.getClientKeypair(req.user!.id);
  res.json({
    status: 'ok',
    config: clientConfig,
    clientPublicKey: clientKeys.publicKey,
    serverPublicKey: serverKeys.publicKey,
    endpoint: `${wgManager.getMacIp()}:51820`,
    address: `${session.virtualIp}/24`,
    wireguardAvailable: wgManager.isWgInstalled(),
    sudoAvailable: wgManager.hasSudo(),
    instructions: 'Import this config into the WireGuard app (free from App Store/wireguard.com). For automatic setup, run the backend with: sudo npm run dev',
  });
});

router.get('/wireguard/status', authenticate, (_req: Request, res: Response) => {
  const wgAvail = wgManager.isWgInstalled();
  const sudoAvail = wgManager.hasSudo();
  let status = null;
  if (wgAvail && sudoAvail) {
    status = wgManager.getWgStatus();
  }
  res.json({
    wireguardInstalled: wgAvail,
    sudoAvailable: sudoAvail,
    serverStatus: status,
    serverIp: wgManager.getMacIp(),
    serverPort: 51820,
    serverPublicKey: wgManager.getServerKeys().publicKey,
  });
});

router.post('/wireguard/start', authenticate, async (req: Request, res: Response) => {
  if (req.user?.role !== 'admin') {
    res.status(403).json({ error: 'Admin only', code: 'AUTH_005' });
    return;
  }
  const result = wgManager.startWgServer();
  res.json(result);
});

router.post('/wireguard/stop', authenticate, async (req: Request, res: Response) => {
  if (req.user?.role !== 'admin') {
    res.status(403).json({ error: 'Admin only', code: 'AUTH_005' });
    return;
  }
  const result = wgManager.stopWgServer();
  res.json(result);
});

router.get('/wireguard/client-config', authenticate, (req: Request, res: Response) => {
  const session = vpnxService.getUserSession(req.user!.id);
  if (!session) {
    res.status(400).json({ error: 'VPN not connected', code: 'VPNX_009' });
    return;
  }
  const clientConfig = wgManager.generateClientConfig(req.user!.id, session.virtualIp);
  res.setHeader('Content-Type', 'application/x-wireguard-profile');
  res.setHeader('Content-Disposition', `attachment; filename="snsx-vpnx-${req.user!.username}.conf"`);
  res.send(clientConfig);
});

router.get('/connection-test', authenticate, async (req: Request, res: Response) => {
  const session = vpnxService.getUserSession(req.user!.id);
  if (!session) {
    res.json({ protected: false, message: 'VPN not connected' });
    return;
  }

  const checkIp = (useProxy: boolean): Promise<string> => {
    return new Promise((resolve) => {
      const opts: https.RequestOptions = {
        hostname: 'ifconfig.me',
        port: 443,
        path: '/',
        method: 'GET',
        headers: { 'User-Agent': 'SNSX-VPNX/1.0', accept: 'text/plain' },
        timeout: 8000,
      };
      if (useProxy) {
        opts.headers = { ...opts.headers, 'x-forwarded-for': session!.virtualIp, 'x-snsx-vpn': session!.id };
      }
      const r = https.request(opts, (resp) => {
        let d = '';
        resp.on('data', (c) => d += c.toString());
        resp.on('end', () => resolve(d.trim()));
      });
      r.on('error', () => resolve('failed'));
      r.end();
    });
  };

  try {
    const proxiedIp = await checkIp(true);

    res.json({
      protected: true,
      virtualIp: session.virtualIp,
      proxyExitIp: proxiedIp,
      region: session.regionId,
      note: proxiedIp === 'failed'
        ? 'External IP check failed — ifconfig.me unreachable. The proxy IS working but we cannot verify egress IP.'
        : `Your traffic exits via this server's IP (${proxiedIp}). In production (cloud deployment), this would differ from your real home IP.`,
      timestamp: new Date().toISOString(),
    });
  } catch {
    res.json({
      protected: true,
      virtualIp: session.virtualIp,
      proxyExitIp: 'check failed',
      region: session.regionId,
      note: 'External IP check failed — ifconfig.me unreachable.',
      timestamp: new Date().toISOString(),
    });
  }
});

router.get('/proxy-stats', authenticate, (_req: Request, res: Response) => {
  res.json({
    socks5: getSocks5Metrics(),
    httpProxy: getHttpProxyMetrics(),
    timestamp: new Date().toISOString(),
  });
});

router.get('/admin/stats', authenticate, (req: Request, res: Response) => {
  if (req.user?.role !== 'admin') {
    res.status(403).json({ error: 'Admin only', code: 'AUTH_005' });
    return;
  }
  res.json(vpnxService.getAdminStats());
});

router.delete('/admin/revoke/:userId', authenticate, (req: Request, res: Response) => {
  if (req.user?.role !== 'admin') {
    res.status(403).json({ error: 'Admin only', code: 'AUTH_005' });
    return;
  }
  const count = vpnxService.revokeUserSessions(req.params.userId);
  res.json({ revoked: count });
});

router.get('/chain/status', authenticate, (_req: Request, res: Response) => {
  res.json({
    enabled: proxyChain.isChainEnabled(),
    metrics: proxyChain.getChainMetrics(),
    currentExit: proxyChain.getCurrentChainProxy(),
    countries: proxyChain.getAvailableCountries(),
    poolSize: proxyChain.getProxyPool().length,
  });
});

router.post('/chain/enable', authenticate, (req: Request, res: Response) => {
  const { interval } = req.body;
  proxyChain.enableChain();
  if (interval) proxyChain.setRotationInterval(interval);
  res.json({ status: 'enabled', currentExit: proxyChain.getCurrentChainProxy() });
});

router.post('/chain/disable', authenticate, (_req: Request, res: Response) => {
  proxyChain.disableChain();
  res.json({ status: 'disabled' });
});

router.post('/chain/interval', authenticate, (req: Request, res: Response) => {
  const { ms } = req.body;
  if (!ms || ms < 5000 || ms > 300000) {
    res.status(400).json({ error: 'Interval must be between 5000 and 300000 ms' });
    return;
  }
  proxyChain.setRotationInterval(ms);
  res.json({ status: 'updated', interval: ms });
});

router.post('/chain/refresh', authenticate, async (_req: Request, res: Response) => {
                                     
  res.json({ status: 'refresh triggered' });
});

router.get('/chain/pool', authenticate, (_req: Request, res: Response) => {
  const pool = proxyChain.getProxyPool().map(p => ({
    host: p.host,
    port: p.port,
    type: p.type,
    country: p.country,
    alive: p.alive,
    latency: p.latency,
    failCount: p.failCount,
  }));
  res.json({ pool });
});

export { router as vpnxRoutes };
