import * as http from 'http';
import * as https from 'https';
import * as net from 'net';
import * as url from 'url';
import { userService } from './users';
import { createChainSocket, isChainEnabled } from './vpnx-proxy-chain';

interface HttpProxyMetrics {
  totalRequests: number;
  totalBytesIn: number;
  totalBytesOut: number;
  currentConnections: number;
  startTime: Date;
}

const metrics: HttpProxyMetrics = {
  totalRequests: 0,
  totalBytesIn: 0,
  totalBytesOut: 0,
  currentConnections: 0,
  startTime: new Date(),
};

function log(msg: string) {
  console.log(`[VPNX-HTTP] ${msg}`);
}

function parseProxyAuth(header: string): string | null {
  if (!header || !header.startsWith('Basic ')) return null;
  try {
    const decoded = Buffer.from(header.slice(6), 'base64').toString('utf8');
    const colon = decoded.indexOf(':');
    if (colon === -1) return null;
    return decoded.slice(0, colon);
  } catch {
    return null;
  }
}

function requireAuth(req: http.IncomingMessage, res: http.ServerResponse): { id: string; username: string; role: string } | null {
  const authHeader = req.headers['proxy-authorization'] || req.headers['authorization'] || '';
  let token: string | null = null;

  if (typeof authHeader === 'string') {
    if (authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7);
    } else if (authHeader.startsWith('Basic ')) {
      token = parseProxyAuth(authHeader);
    }
  }

  if (!token) {
    res.writeHead(407, {
      'Proxy-Authenticate': 'Basic realm="SNSX VPNX Proxy"',
      'Content-Type': 'application/json',
    });
    res.end(JSON.stringify({ error: 'Proxy authentication required' }));
    return null;
  }

  const user = userService.verifyToken(token);
  if (!user) {
    res.writeHead(407, {
      'Proxy-Authenticate': 'Basic realm="SNSX VPNX Proxy"',
      'Content-Type': 'application/json',
    });
    res.end(JSON.stringify({ error: 'Invalid or expired token' }));
    return null;
  }

  return user;
}

export function createHttpProxyServer(): http.Server {
  const server = http.createServer((req, res) => {
    metrics.totalRequests++;
    metrics.currentConnections++;

    const user = requireAuth(req, res);
    if (!user) {
      metrics.currentConnections--;
      return;
    }

    const reqUrl = req.url || '';
    const parsed = url.parse(reqUrl);
    const hostname = parsed.hostname || req.headers['host'] || '';
    const port = parsed.port || (reqUrl.startsWith('https') ? '443' : '80');

    log(`HTTP proxy request: ${req.method} ${reqUrl} (user: ${user.username})${isChainEnabled() ? ' [chained]' : ''}`);

    const forwardHeaders: Record<string, string | string[]> = {
      ...req.headers,
      'x-forwarded-for': '10.42.0.1',
      'x-snsx-proxy': 'vpnx-http',
      'x-snsx-user': user.username,
    };
    delete forwardHeaders['proxy-authorization'];
    delete forwardHeaders['proxy-connection'];

    const doForward = async () => {
      if (isChainEnabled()) {
        const chainSocket = await createChainSocket(
          typeof hostname === 'string' ? hostname : hostname[0],
          parseInt(typeof port === 'string' ? port : port[0]),
          'socks5'
        );
        if (chainSocket) {
          const bodyChunks: Buffer[] = [];
          req.on('data', (c: Buffer) => bodyChunks.push(c));
          req.on('end', () => {
            const body = Buffer.concat(bodyChunks);
            const requestLine = `${req.method} ${parsed.path || '/'} HTTP/${req.httpVersion}\r\n`;
            let headerLines = requestLine;
            for (const [k, v] of Object.entries(forwardHeaders)) {
              if (k === 'host') continue;
              headerLines += `${k}: ${Array.isArray(v) ? v.join(', ') : v}\r\n`;
            }
            if (!(forwardHeaders as any)['host']) {
              headerLines += `host: ${hostname}\r\n`;
            }
            headerLines += `content-length: ${body.length}\r\n\r\n`;

            chainSocket.write(Buffer.concat([Buffer.from(headerLines), body]));
          });

          let responseData = Buffer.alloc(0);
          chainSocket.on('data', (data: Buffer) => {
            responseData = Buffer.concat([responseData, data]);
          });
          chainSocket.on('end', () => {
            const headerEnd = responseData.indexOf('\r\n\r\n');
            if (headerEnd !== -1) {
              const headerStr = responseData.slice(0, headerEnd).toString('utf8');
              const body = responseData.slice(headerEnd + 4);
              const statusMatch = headerStr.match(/HTTP\/\d\.\d (\d+)/);
              const status = statusMatch ? parseInt(statusMatch[1]) : 200;

              const respHeaders: Record<string, string> = {};
              for (const line of headerStr.split('\r\n').slice(1)) {
                const colon = line.indexOf(':');
                if (colon > 0) {
                  respHeaders[line.slice(0, colon).trim().toLowerCase()] = line.slice(colon + 1).trim();
                }
              }

              res.writeHead(status, respHeaders);
              res.end(body);
            } else {
              res.writeHead(502);
              res.end('Bad response from upstream');
            }
            metrics.currentConnections--;
          });
          chainSocket.on('error', () => {
            try { res.writeHead(502); res.end('Chain error'); } catch {}
            metrics.currentConnections--;
          });
          return;
        }
        log('HTTP chain failed, falling back to direct');
      }

      const options: https.RequestOptions = {
        hostname: typeof hostname === 'string' ? hostname : hostname[0],
        port: parseInt(typeof port === 'string' ? port : port[0]),
        path: parsed.path || '/',
        method: req.method,
        headers: forwardHeaders,
      };

      const proxyReq = https.request(options, (proxyRes) => {
        res.writeHead(proxyRes.statusCode || 200, proxyRes.headers);
        proxyRes.pipe(res);
        proxyRes.on('data', (chunk) => { metrics.totalBytesOut += chunk.length; });
      });

      req.pipe(proxyReq);
      req.on('data', (chunk) => { metrics.totalBytesIn += chunk.length; });
      req.on('error', () => { try { res.end(); } catch {} });
      proxyReq.on('error', () => {
        try { res.writeHead(502, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Proxy upstream error' })); } catch {}
      });
    };

    doForward();
    res.on('close', () => { metrics.currentConnections--; });
  });

  server.on('connect', (req, clientSocket, head) => {
    metrics.totalRequests++;
    metrics.currentConnections++;

    const user = requireAuth(req, clientSocket as any);
    if (!user) {
      metrics.currentConnections--;
      clientSocket.end();
      return;
    }

    const [hostname, portStr] = (req.url || '').split(':');
    const targetPort = parseInt(portStr || '443');

    log(`CONNECT tunnel: ${hostname}:${targetPort} (user: ${user.username})${isChainEnabled() ? ' [chained]' : ''}`);

    (async () => {
      if (isChainEnabled()) {
        const chained = await createChainSocket(hostname, targetPort, 'http');
        if (chained) {
          clientSocket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
          chained.pipe(clientSocket);
          clientSocket.pipe(chained);

          const onData = (data: Buffer) => { metrics.totalBytesIn += data.length; };
          const onTData = (data: Buffer) => { metrics.totalBytesOut += data.length; };
          clientSocket.on('data', onData);
          chained.on('data', onTData);

          const cleanup = () => {
            clientSocket.removeListener('data', onData);
            chained.removeListener('data', onTData);
            metrics.currentConnections--;
          };
          clientSocket.on('close', cleanup);
          chained.on('close', cleanup);
          return;
        }
        log('Chain failed, falling back to direct');
      }

      const targetSocket = net.connect(targetPort, hostname, () => {
        clientSocket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
        targetSocket.pipe(clientSocket);
        clientSocket.pipe(targetSocket);

        const onData = (data: Buffer) => {
          metrics.totalBytesIn += data.length;
        };
        const onTData = (data: Buffer) => {
          metrics.totalBytesOut += data.length;
        };
        clientSocket.on('data', onData);
        targetSocket.on('data', onTData);

        const cleanup = () => {
          clientSocket.removeListener('data', onData);
          targetSocket.removeListener('data', onTData);
          metrics.currentConnections--;
        };
        clientSocket.on('close', cleanup);
        targetSocket.on('close', cleanup);
      });

      targetSocket.on('error', () => {
        clientSocket.end('HTTP/1.1 502 Bad Gateway\r\n\r\n');
        metrics.currentConnections--;
      });

      clientSocket.on('error', () => {
        targetSocket.end();
        metrics.currentConnections--;
      });
    })();
  });

  return server;
}

export function getHttpProxyMetrics() {
  return { ...metrics };
}
