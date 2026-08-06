                                 

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

import { sessionMiddleware } from './middleware/session';
import { securityMiddleware } from './middleware/security';
import { auditMiddleware } from './middleware/audit';
import { encryptionRoutes } from './routes/encryption';
import { vaultRoutes } from './routes/vault';
import { adminRoutes } from './routes/admin';
import { authRoutes } from './routes/auth';
import { healthRoutes } from './routes/health';
import { secureShareRoutes } from './routes/secure-share';
import { vpnxRoutes } from './routes/vpnx';
import { composerRoutes } from './routes/composer';
import { selfHealingRoutes } from './routes/self-healing';
import { biometricRoutes } from './routes/biometric';
import { secmailRoutes } from './routes/secmail';
import { steganographyRoutes } from './routes/steganography';
import { timelockRoutes } from './routes/timelock';
import { vulnforgeRoutes } from './routes/vulnforge';
import { breachwatchRoutes } from './routes/breachwatch';
import { cortexRoutes } from './routes/cortex';
import { ghostlinkRoutes } from './routes/ghostlink';
import { personaRoutes } from './routes/persona';
import { membraneRoutes } from './routes/membrane';
import { netsightRoutes } from './routes/netsight';
import { clairvoyantRoutes } from './routes/clairvoyant';
import { chaoskeyRoutes } from './routes/chaoskey';
import quantumForgeRoutes from './routes/quantumforge';
import zeroProofRoutes from './routes/zeroproof';
import watchTowerRoutes from './routes/watchtower';
import auditChainRoutes from './routes/auditchain';
import knoxRoutes from './routes/knox';
import phantomNetRoutes from './routes/phantomnet';
import decoyGridRoutes from './routes/decoygrid';
import trustVaultRoutes from './routes/trustvault';
import docSignRoutes from './routes/docsign';
import chatRoutes from './routes/chat';
import { registerNotificationSocket } from './services/docsign-editor';
import { handleChatWebSocket } from './services/chat-socket';
import { startSocks5Proxy } from './services/vpnx-socks';
import { createHttpProxyServer } from './services/vpnx-http-proxy';
import { enableChain } from './services/vpnx-proxy-chain';
import { EntropyVisualizationService } from './services/entropy-visualization';

const PORT = parseInt(process.env.BACKEND_PORT || '8443');
const HOST = process.env.BACKEND_HOST || '0.0.0.0';

const app = express();
const httpServer = createServer(app);

app.disable('x-powered-by');

['data/users', 'data/logs', 'data/secure-shares', 'data/vault'].forEach(dir => {
  const fullDir = path.resolve(__dirname, '../', dir);
  if (fs.existsSync(fullDir)) {
    try { fs.chmodSync(fullDir, 0o700); } catch {}
    const files = fs.readdirSync(fullDir);
    for (const file of files) {
                                           
      if (file.endsWith('.json') && !file.endsWith('.json.enc')) {
        const fpath = path.join(fullDir, file);
        try {
          const fd = fs.openSync(fpath, 'r');
          const size = fs.fstatSync(fd).size;
          fs.closeSync(fd);
          const zeros = Buffer.alloc(Math.min(size, 1048576));
          const wfd = fs.openSync(fpath, 'w');
          for (let written = 0; written < size; written += zeros.length) {
            fs.writeSync(wfd, zeros, 0, Math.min(zeros.length, size - written), written);
          }
          fs.closeSync(wfd);
          fs.unlinkSync(fpath);
        } catch {
          try { fs.unlinkSync(fpath); } catch {}
        }
      }
    }
  }
});

const wss = new WebSocketServer({ noServer: true });
const chatWss = new WebSocketServer({ noServer: true });
chatWss.on('connection', (ws, req) => {
  handleChatWebSocket(ws, req);
});
const docsignWss = new WebSocketServer({ noServer: true });
docsignWss.on('connection', (ws, req) => {
  const url = new URL(req.url || '', `http://${req.headers.host || 'localhost'}`);
  const userId = url.searchParams.get('userId');
  if (!userId) { ws.close(4001, 'userId required'); return; }
  registerNotificationSocket(userId, ws);
  ws.send(JSON.stringify({ type: 'connected', userId }));
  ws.on('error', () => {});
});

httpServer.on('upgrade', (req, socket, head) => {
  const url = new URL(req.url || '', `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;
  if (pathname === '/ws/entropy') {
    wss.handleUpgrade(req, socket, head, (ws) => { wss.emit('connection', ws, req); });
  } else if (pathname === '/ws/chat') {
    chatWss.handleUpgrade(req, socket, head, (ws) => { chatWss.emit('connection', ws, req); });
  } else if (pathname === '/ws/docsign') {
    docsignWss.handleUpgrade(req, socket, head, (ws) => { docsignWss.emit('connection', ws, req); });
  } else {
    socket.destroy();
  }
});

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'wasm-unsafe-eval'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "blob:"],
      connectSrc: ["'self'", "ws:", "wss:"],
    },
  },
  crossOriginEmbedderPolicy: false,
  referrerPolicy: { policy: 'no-referrer' },
}));
app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:3000', credentials: true }));
app.use(compression({ level: 9 }));
app.use(express.json({ limit: '1mb' }));
app.use(express.raw({ type: 'application/octet-stream', limit: '1gb' }));

const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW || '900000'),
  max: parseInt(process.env.RATE_LIMIT_MAX || '100'),
  message: { error: 'Rate limit exceeded', code: 'RATE_LIMIT' },
});
app.use('/api/', limiter);

app.use(sessionMiddleware);
app.use(securityMiddleware);
app.use(auditMiddleware);

const entropyVisualizer = new EntropyVisualizationService(wss);

import * as engine from './services/engine';
if (engine.startEngine()) {
  console.log('[SNSX] Rust native encryption engine active');
} else {
  console.log('[SNSX] JS mock encryption engine active');
}

app.use('/api/auth', authRoutes);
app.use('/api/encrypt', encryptionRoutes);
app.use('/api/vault', vaultRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/health', healthRoutes);
app.use('/api/secure-share', secureShareRoutes);
app.use('/api/vpnx', vpnxRoutes);
app.use('/api/composer', composerRoutes);
app.use('/api/self-healing', selfHealingRoutes);
app.use('/api/biometric', biometricRoutes);
app.use('/api/secmail', secmailRoutes);
app.use('/api/steganography', steganographyRoutes);
app.use('/api/timelock', timelockRoutes);
app.use('/api/vulnforge', vulnforgeRoutes);
app.use('/api/breachwatch', breachwatchRoutes);
app.use('/api/cortex', cortexRoutes);
app.use('/api/ghostlink', ghostlinkRoutes);
app.use('/api/persona', personaRoutes);
app.use('/api/membrane', membraneRoutes);
app.use('/api/netsight', netsightRoutes);
app.use('/api/clairvoyant', clairvoyantRoutes);
app.use('/api/chaoskey', chaoskeyRoutes);
app.use('/api/quantumforge', quantumForgeRoutes());
app.use('/api/zeroproof', zeroProofRoutes());
app.use('/api/watchtower', watchTowerRoutes());
app.use('/api/auditchain', auditChainRoutes());
app.use('/api/knox', knoxRoutes());
app.use('/api/phantomnet', phantomNetRoutes());
app.use('/api/decoygrid', decoyGridRoutes());
app.use('/api/trustvault', trustVaultRoutes());
app.use('/api/docsign', docSignRoutes());
app.use('/api/chat', chatRoutes());

wss.on('connection', (ws, req) => {
  const clientAddr = req.socket?.remoteAddress || 'unknown';
  console.log(`[WS] Client connected from ${clientAddr}`);

  const pingInterval = setInterval(() => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.ping();
    }
  }, 30000);

  ws.on('message', async (data) => {
    try {
      const message = JSON.parse(data.toString());
      if (message.type === 'subscribe_entropy') {
        entropyVisualizer.subscribe(ws, message.sessionId);
        console.log(`[WS] Subscribed session ${message.sessionId}`);
      } else if (message.type === 'encryption_stream') {
        entropyVisualizer.broadcastEntropyData(message.data);
      }
    } catch (err) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'error', message: 'Invalid message format' }));
      }
    }
  });
  
  ws.on('close', (code, reason) => {
    entropyVisualizer.unsubscribe(ws);
    clearInterval(pingInterval);
    console.log(`[WS] Client disconnected: code=${code} reason=${reason ? reason.toString() : 'none'}`);
  });

  ws.on('error', (err) => {
    console.error(`[WS] Client error: ${err.message}`);
  });
});

app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('[SNSX Error]', err.message);
  res.status(500).json({
    error: 'Internal server error',
    code: 'SNSX_001',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined,
  });
});

httpServer.listen(PORT, HOST, () => {
  const socksPort = parseInt(process.env.VPNX_SOCKS5_PORT || '1080');
  const httpProxyPort = parseInt(process.env.VPNX_HTTP_PROXY_PORT || '3128');

  startSocks5Proxy(socksPort);
  const proxyServer = createHttpProxyServer();
  proxyServer.on('error', (err: NodeJS.ErrnoException) => {
    console.error(`[VPNX-HTTP] Failed to start HTTP proxy: ${err.message}`);
  });
  proxyServer.listen(httpProxyPort, '0.0.0.0', () => {
    console.log(`[VPNX] HTTP proxy listening on 0.0.0.0:${httpProxyPort}`);
  });

  enableChain();
  console.log(`[VPNX] Proxy chain enabled — IP rotation active`);

  console.log(`
╔══════════════════════════════════════════════════╗
║           SNSX Encryption Engine v1.0.0          ║
║     Next-Generation Cryptographic Infrastructure ║
╠══════════════════════════════════════════════════╣
║  Server:       https://${HOST}:${PORT}               ║
║  WebSocket:    wss://${HOST}:${PORT}/ws/entropy      ║
║  SOCKS5 Proxy: ${HOST}:${socksPort}                    ║
║  HTTP Proxy:   ${HOST}:${httpProxyPort}                  ║
║  WireGuard:    ${HOST}:${parseInt(process.env.VPNX_WG_PORT || '51820')}              ║
║  Status:       OPERATIONAL                        ║
║  Mode:         ${(process.env.NODE_ENV || 'development').padEnd(32)}║
╚══════════════════════════════════════════════════╝
  `);
});

export { app, httpServer, wss };
