const http = require('http');
const net = require('net');

const BACKEND = { host: '127.0.0.1', port: parseInt(process.env.BACKEND_PORT || '8446') };
const FRONTEND = { host: '127.0.0.1', port: 3000 };
const PROXY_PORT = parseInt(process.env.PROXY_PORT || '8080');

const server = http.createServer((req, res) => {
  const isApi = req.url.startsWith('/api/') || req.url.startsWith('/ws/');
  const target = isApi ? BACKEND : FRONTEND;

  const opts = {
    hostname: target.host,
    port: target.port,
    path: req.url,
    method: req.method,
    headers: { ...req.headers },
  };

  // Strip absolute path when forwarding through the proxy
  delete opts.headers['proxy-connection'];

  const proxyReq = http.request(opts, (proxyRes) => {
    res.writeHead(proxyRes.statusCode, proxyRes.headers);
    proxyRes.pipe(res);
  });

  proxyReq.on('error', (err) => {
    console.error(`[proxy] ${req.method} ${req.url}: ${err.message}`);
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'text/plain' });
      res.end(`Proxy error: ${err.message}`);
    }
  });

  req.pipe(proxyReq);
});

// Handle WebSocket upgrades
server.on('upgrade', (req, socket, head) => {
  const isWs = req.url.startsWith('/ws/');
  const target = isWs ? BACKEND : FRONTEND;

  const proxySocket = net.createConnection(target.port, target.host, () => {
    proxySocket.write(
      `${req.method} ${req.url} HTTP/1.1\r\n` +
      Object.entries(req.headers).map(([k, v]) => `${k}: ${v}`).join('\r\n') +
      '\r\n\r\n'
    );
    if (head && head.length > 0) proxySocket.write(head);
    proxySocket.pipe(socket);
    socket.pipe(proxySocket);
  });

  proxySocket.on('error', (err) => {
    console.error(`[proxy] WS upgrade ${req.url}: ${err.message}`);
    socket.destroy();
  });

  socket.on('error', () => proxySocket.destroy());
});

server.listen(PROXY_PORT, () => {
  console.log(`[proxy] Listening on port ${PROXY_PORT}`);
  console.log(`[proxy]   /api/* -> http://${BACKEND.host}:${BACKEND.port}`);
  console.log(`[proxy]   /ws/*  -> http://${BACKEND.host}:${BACKEND.port} (WS upgrade)`);
  console.log(`[proxy]   /*     -> http://${FRONTEND.host}:${FRONTEND.port}`);
});
