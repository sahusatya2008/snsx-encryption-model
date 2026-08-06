// Cloudflare Worker - proxies traffic to local SNSX server via tunnel
// Update tunnel URL: wrangler secret put TUNNEL_URL
// Or set env in wrangler.toml

const DEFAULT_TUNNEL = 'https://fort-minus-imagination-very.trycloudflare.com';

function proxyHeaders(request, tunnelUrl, isWebSocket) {
  const url = new URL(request.url);
  const headers = new Headers(request.headers);

  // Preserve the original Host so the frontend/backend see the real visitor host
  const originalHost = url.hostname + (url.port ? ':' + url.port : '');
  headers.set('X-Forwarded-Host', originalHost);
  headers.set('X-Forwarded-Proto', url.protocol.replace(':', ''));

  // Cloudflare appends its own CF-* headers automatically.
  // Don't set Host to tunnel hostname — it breaks frontend host checking.

  return headers;
}

async function handleRequest(request, tunnelUrl) {
  const url = new URL(request.url);
  const targetUrl = tunnelUrl + url.pathname + url.search;

  const proxyReq = new Request(targetUrl, {
    method: request.method,
    headers: proxyHeaders(request, tunnelUrl, false),
    body: ['GET', 'HEAD'].includes(request.method) ? null : request.body,
    redirect: 'manual',
  });

  let response;
  try {
    response = await fetch(proxyReq);
  } catch (err) {
    return new Response(`SNSX backend unavailable: ${err.message}`, { status: 502 });
  }

  const respHeaders = new Headers(response.headers);
  respHeaders.set('Access-Control-Allow-Origin', '*');

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: respHeaders,
  });
}

async function handleWebSocket(request, tunnelUrl) {
  const url = new URL(request.url);
  const targetUrl = tunnelUrl + url.pathname + url.search;

  const proxyReq = new Request(targetUrl, {
    method: 'GET',
    headers: proxyHeaders(request, tunnelUrl, true),
  });

  try {
    return await fetch(proxyReq);
  } catch (err) {
    return new Response(`WebSocket proxy error: ${err.message}`, { status: 502 });
  }
}

export default {
  async fetch(request, env) {
    const tunnelUrl = env.TUNNEL_URL || DEFAULT_TUNNEL;
    const upgrade = request.headers.get('Upgrade') || '';
    if (upgrade.toLowerCase() === 'websocket') {
      return handleWebSocket(request, tunnelUrl);
    }
    return handleRequest(request, tunnelUrl);
  },
};
