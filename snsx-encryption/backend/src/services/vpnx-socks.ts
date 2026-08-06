import * as net from 'net';
import * as tls from 'tls';
import { userService } from './users';
import { createChainSocket, isChainEnabled, getCurrentChainProxy } from './vpnx-proxy-chain';

const SOCKS5_VER = 0x05;
const CMD_CONNECT = 0x01;
const ATYP_IPV4 = 0x01;
const ATYP_DOMAIN = 0x03;
const ATYP_IPV6 = 0x04;
const AUTH_NONE = 0x00;
const AUTH_USERPASS = 0x02;
const REP_SUCCESS = 0x00;
const REP_GENERAL_FAILURE = 0x01;
const REP_CONNECTION_REFUSED = 0x05;
const REP_HOST_UNREACHABLE = 0x04;
const REP_TTL_EXPIRED = 0x06;
const REP_CMD_NOT_SUPPORTED = 0x07;

interface ProxyMetrics {
  totalBytesIn: number;
  totalBytesOut: number;
  totalConnections: number;
  currentConnections: number;
  startTime: Date;
}

const metrics: ProxyMetrics = {
  totalBytesIn: 0,
  totalBytesOut: 0,
  totalConnections: 0,
  currentConnections: 0,
  startTime: new Date(),
};

function log(msg: string) {
  console.log(`[VPNX-SOCKS5] ${msg}`);
}

function readNBytes(socket: net.Socket, n: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    if (n === 0) { resolve(Buffer.alloc(0)); return; }
    const buf = Buffer.alloc(n);
    let offset = 0;
    const onData = (chunk: Buffer) => {
      const copyLen = Math.min(chunk.length, n - offset);
      chunk.copy(buf, offset, 0, copyLen);
      offset += copyLen;
      if (offset >= n) {
        cleanup();
        resolve(buf);
      }
    };
    const onError = (err: Error) => { cleanup(); reject(err); };
    const onClose = () => { cleanup(); reject(new Error('Connection closed')); };
    const cleanup = () => {
      socket.removeListener('data', onData);
      socket.removeListener('error', onError);
      socket.removeListener('close', onClose);
    };
    socket.on('data', onData);
    socket.on('error', onError);
    socket.on('close', onClose);
    if (socket.readableLength >= n) {
      const chunk = socket.read(n);
      if (chunk) {
        cleanup();
        resolve(chunk);
      }
    }
  });
}

function validateToken(token: string): { id: string; username: string; role: string } | null {
  return userService.verifyToken(token);
}

async function socks5Handshake(client: net.Socket): Promise<string | null> {
  try {
    const greeting = await readNBytes(client, 2);
    if (greeting[0] !== SOCKS5_VER) {
      log(`Invalid SOCKS version: ${greeting[0]}`);
      client.end();
      return null;
    }
    const nMethods = greeting[1];
    const methods = await readNBytes(client, nMethods);

    const supportsUserpass = methods.includes(AUTH_USERPASS);
    const supportsNone = methods.includes(AUTH_NONE);

    if (!supportsUserpass) {
      client.write(Buffer.from([SOCKS5_VER, 0xFF]));
      client.end();
      log('Client does not support username/password auth');
      return null;
    }

    client.write(Buffer.from([SOCKS5_VER, AUTH_USERPASS]));

    const authHeader = await readNBytes(client, 2);
    if (authHeader[0] !== 0x01) {
      client.write(Buffer.from([0x01, 0x01]));
      client.end();
      return null;
    }
    const unameLen = authHeader[1];
    const unameBuf = await readNBytes(client, unameLen);
    const token = unameBuf.toString('utf8');
    const passLenBuf = await readNBytes(client, 1);
    const passwordLen = passLenBuf[0];
    if (passwordLen > 0) {
      await readNBytes(client, passwordLen);
    }

    const user = validateToken(token);
    if (!user) {
      client.write(Buffer.from([0x01, 0x01]));
      log('Auth failed: invalid token');
      return null;
    }

    client.write(Buffer.from([0x01, 0x00]));
    log(`Auth OK: ${user.username}`);
    return user.id;
  } catch (err) {
    log(`Handshake error: ${(err as Error).message}`);
    client.end();
    return null;
  }
}

async function socks5Request(client: net.Socket): Promise<{ targetHost: string; targetPort: number } | null> {
  try {
    const header = await readNBytes(client, 4);
    if (header[0] !== SOCKS5_VER || header[1] !== CMD_CONNECT) {
      const response = Buffer.alloc(10);
      response[0] = SOCKS5_VER;
      response[1] = header[1] !== CMD_CONNECT ? REP_CMD_NOT_SUPPORTED : REP_GENERAL_FAILURE;
      response[2] = 0x00;
      response[3] = ATYP_IPV4;
      for (let i = 4; i < 10; i++) response[i] = 0x00;
      client.write(response);
      client.end();
      log(`Unsupported command: ${header[1]}`);
      return null;
    }

    const atyp = header[3];
    let targetHost = '';
    let targetPort = 0;

    if (atyp === ATYP_IPV4) {
      const addr = await readNBytes(client, 4);
      targetHost = `${addr[0]}.${addr[1]}.${addr[2]}.${addr[3]}`;
    } else if (atyp === ATYP_DOMAIN) {
      const domainLen = await readNBytes(client, 1);
      const domain = await readNBytes(client, domainLen[0]);
      targetHost = domain.toString('utf8');
    } else if (atyp === ATYP_IPV6) {
      const addr = await readNBytes(client, 16);
      const parts: string[] = [];
      for (let i = 0; i < 16; i += 2) {
        parts.push(((addr[i] << 8) | addr[i + 1]).toString(16));
      }
      targetHost = parts.join(':');
    } else {
      client.write(Buffer.from([SOCKS5_VER, REP_GENERAL_FAILURE, 0x00, ATYP_IPV4, 0, 0, 0, 0, 0, 0]));
      client.end();
      log(`Unknown address type: ${atyp}`);
      return null;
    }

    const portBuf = await readNBytes(client, 2);
    targetPort = (portBuf[0] << 8) | portBuf[1];

    return { targetHost, targetPort };
  } catch (err) {
    log(`Request error: ${(err as Error).message}`);
    client.end();
    return null;
  }
}

function sendSocks5Reply(client: net.Socket, rep: number, bindHost: string, bindPort: number) {
  const response = Buffer.alloc(10);
  response[0] = SOCKS5_VER;
  response[1] = rep;
  response[2] = 0x00;
  response[3] = ATYP_IPV4;
  const parts = bindHost.split('.').map(Number);
  for (let i = 0; i < 4; i++) {
    response[4 + i] = parts[i] || 0;
  }
  response[8] = (bindPort >> 8) & 0xFF;
  response[9] = bindPort & 0xFF;
  client.write(response);
}

async function relayData(client: net.Socket, target: net.Socket) {
  return new Promise<void>((resolve) => {
    let closed = false;
    const closeBoth = () => {
      if (closed) return;
      closed = true;
      client.end();
      target.end();
      resolve();
    };

    client.on('data', (data) => {
      if (closed) return;
      metrics.totalBytesIn += data.length;
      target.write(data);
    });

    target.on('data', (data) => {
      if (closed) return;
      metrics.totalBytesOut += data.length;
      client.write(data);
    });

    client.on('close', closeBoth);
    target.on('close', closeBoth);
    client.on('error', closeBoth);
    target.on('error', closeBoth);
  });
}

async function handleClient(client: net.Socket) {
  metrics.totalConnections++;
  metrics.currentConnections++;

  log(`Client connected from ${client.remoteAddress}:${client.remotePort}`);

  let cleaned = false;

  try {
    const userId = await socks5Handshake(client);
    if (!userId) { cleaned = true; metrics.currentConnections--; return; }

    const addr = await socks5Request(client);
    if (!addr) { cleaned = true; metrics.currentConnections--; return; }

    log(`Connecting to ${addr.targetHost}:${addr.targetPort}${isChainEnabled() ? ' (chained)' : ''}`);

    if (isChainEnabled()) {
      const chained = await createChainSocket(addr.targetHost, addr.targetPort, 'socks5');
      if (chained) {
        log(`Chained to ${addr.targetHost}:${addr.targetPort}`);
        sendSocks5Reply(client, REP_SUCCESS, '0.0.0.0', 0);
        cleaned = true;
        await relayData(client, chained);
        metrics.currentConnections--;
        return;
      }
      log('Chain failed, falling back to direct');
    }

    const target = new net.Socket();
    const connected = await new Promise<boolean>((resolve) => {
      const t = setTimeout(() => { target.destroy(); resolve(false); }, 10000);
      target.connect(addr.targetPort, addr.targetHost, () => {
        clearTimeout(t);
        resolve(true);
      });
      target.on('error', () => { clearTimeout(t); resolve(false); });
      target.on('close', () => { clearTimeout(t); resolve(false); });
    });

    if (!connected) {
      log(`Connection to ${addr.targetHost}:${addr.targetPort} failed`);
      sendSocks5Reply(client, REP_CONNECTION_REFUSED, '0.0.0.0', 0);
      cleaned = true;
      metrics.currentConnections--;
      return;
    }

    log(`Connected to ${addr.targetHost}:${addr.targetPort}`);
    sendSocks5Reply(client, REP_SUCCESS, '0.0.0.0', 0);
    cleaned = true;
    await relayData(client, target);
  } catch (err) {
    log(`Client handler error: ${(err as Error).message}`);
  } finally {
    if (!cleaned) metrics.currentConnections--;
    try { client.end(); } catch {}
  }
}

export function startSocks5Proxy(port: number = 1080): net.Server {
  const server = net.createServer(handleClient);

  server.on('error', (err) => {
    log(`Server error: ${err.message}`);
  });

  server.listen(port, '0.0.0.0', () => {
    log(`SOCKS5 proxy listening on 0.0.0.0:${port}`);
  });

  return server;
}

export function getSocks5Metrics(): ProxyMetrics {
  return { ...metrics };
}
