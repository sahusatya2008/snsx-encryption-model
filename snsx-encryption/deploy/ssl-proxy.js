const https = require('https');
const http = require('http');
const net = require('net');
const fs = require('fs');

const SSL_DIR = '/Users/rolexsns/Documents/newhashproject/snsx-encryption/deploy/ssl';
const HTTP_PROXY = { host: '127.0.0.1', port: parseInt(process.env.PROXY_PORT || '8080') };
const HTTPS_PORT = parseInt(process.env.HTTPS_PORT || '443');

const cert = fs.readFileSync(`${SSL_DIR}/fullchain.pem`);
const key = fs.readFileSync(`${SSL_DIR}/privkey.pem`);

const server = https.createServer({ cert, key }, (req, res) => {
  const opts = {
    hostname: HTTP_PROXY.host,
    port: HTTP_PROXY.port,
    path: req.url,
    method: req.method,
    headers: { ...req.headers },
  };
  delete opts.headers['proxy-connection'];

  const proxyReq = http.request(opts, (proxyRes) => {
    res.writeHead(proxyRes.statusCode, proxyRes.headers);
    proxyRes.pipe(res);
  });

  proxyReq.on('error', (err) => {
    console.error(`[ssl-proxy] ${req.method} ${req.url}: ${err.message}`);
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'text/plain' });
      res.end(`Proxy error: ${err.message}`);
    }
  });

  req.pipe(proxyReq);
});

// WebSocket upgrade - tunnel directly to HTTP proxy
server.on('upgrade', (req, socket, head) => {
  const proxySocket = net.createConnection(HTTP_PROXY.port, HTTP_PROXY.host, () => {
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
    console.error(`[ssl-proxy] WS upgrade ${req.url}: ${err.message}`);
    socket.destroy();
  });

  socket.on('error', () => proxySocket.destroy());
});

server.listen(HTTPS_PORT, () => {
  console.log(`[ssl-proxy] HTTPS on port ${HTTPS_PORT} -> http://${HTTP_PROXY.host}:${HTTP_PROXY.port}`);
});
