import * as net from 'net';
import * as http from 'http';
import * as https from 'https';
import * as dns from 'dns';
import { URL } from 'url';

export interface ProxyEntry {
  host: string;
  port: number;
  type: 'http' | 'socks5';
  country?: string;
  latency: number;
  lastChecked: Date;
  alive: boolean;
  failCount: number;
}

interface ChainMetrics {
  totalChainedRequests: number;
  totalFailedChains: number;
  averageChainLatency: number;
  activeProxies: number;
  lastRotationTime: Date;
  rotationCount: number;
  currentExitIp: string;
  currentExitCountry: string;
  poolSize: number;
}

let proxyPool: ProxyEntry[] = [
                                                                                     
  { host: '45.155.68.129', port: 8133, type: 'socks5', country: 'NL', latency: 0, lastChecked: new Date(0), alive: false, failCount: 0 },
  { host: '198.49.68.81', port: 18348, type: 'socks5', country: 'US', latency: 0, lastChecked: new Date(0), alive: false, failCount: 0 },
  { host: '81.169.135.138', port: 1080, type: 'socks5', country: 'DE', latency: 0, lastChecked: new Date(0), alive: false, failCount: 0 },
  { host: '185.217.136.85', port: 1080, type: 'socks5', country: 'PL', latency: 0, lastChecked: new Date(0), alive: false, failCount: 0 },
  { host: '194.158.203.124', port: 1080, type: 'socks5', country: 'RU', latency: 0, lastChecked: new Date(0), alive: false, failCount: 0 },
  { host: '115.144.101.234', port: 10001, type: 'socks5', country: 'KR', latency: 0, lastChecked: new Date(0), alive: false, failCount: 0 },
  { host: '51.158.68.68', port: 8889, type: 'http', country: 'FR', latency: 0, lastChecked: new Date(0), alive: false, failCount: 0 },
  { host: '51.75.147.14', port: 3128, type: 'http', country: 'FR', latency: 0, lastChecked: new Date(0), alive: false, failCount: 0 },
  { host: '200.174.198.86', port: 3128, type: 'http', country: 'BR', latency: 0, lastChecked: new Date(0), alive: false, failCount: 0 },
  { host: '103.174.102.102', port: 80, type: 'http', country: 'BD', latency: 0, lastChecked: new Date(0), alive: false, failCount: 0 },
  { host: '190.7.153.34', port: 8080, type: 'http', country: 'AR', latency: 0, lastChecked: new Date(0), alive: false, failCount: 0 },
  { host: '45.185.92.218', port: 999, type: 'http', country: 'CO', latency: 0, lastChecked: new Date(0), alive: false, failCount: 0 },
  { host: '80.48.119.28', port: 8080, type: 'http', country: 'PL', latency: 0, lastChecked: new Date(0), alive: false, failCount: 0 },
  { host: '46.21.64.210', port: 3128, type: 'http', country: 'IE', latency: 0, lastChecked: new Date(0), alive: false, failCount: 0 },
  { host: '221.126.85.186', port: 3128, type: 'http', country: 'HK', latency: 0, lastChecked: new Date(0), alive: false, failCount: 0 },
  { host: '154.120.99.138', port: 80, type: 'http', country: 'ZM', latency: 0, lastChecked: new Date(0), alive: false, failCount: 0 },
  { host: '45.43.66.109', port: 8080, type: 'http', country: 'US', latency: 0, lastChecked: new Date(0), alive: false, failCount: 0 },
  { host: '8.219.97.248', port: 80, type: 'http', country: 'SG', latency: 0, lastChecked: new Date(0), alive: false, failCount: 0 },
  { host: '5.2.84.38', port: 8888, type: 'http', country: 'GB', latency: 0, lastChecked: new Date(0), alive: false, failCount: 0 },
  { host: '178.62.203.14', port: 3128, type: 'http', country: 'DE', latency: 0, lastChecked: new Date(0), alive: false, failCount: 0 },
  { host: '185.87.100.140', port: 8080, type: 'http', country: 'EE', latency: 0, lastChecked: new Date(0), alive: false, failCount: 0 },
  { host: '177.93.246.169', port: 8080, type: 'http', country: 'BR', latency: 0, lastChecked: new Date(0), alive: false, failCount: 0 },
  { host: '45.151.162.198', port: 8080, type: 'http', country: 'NL', latency: 0, lastChecked: new Date(0), alive: false, failCount: 0 },
  { host: '87.236.233.226', port: 3128, type: 'http', country: 'BG', latency: 0, lastChecked: new Date(0), alive: false, failCount: 0 },
];

let chainEnabled = false;
let rotationIntervalMs = 30000;
let rotationTimer: ReturnType<typeof setInterval> | null = null;
let currentExitIndex = 0;

const metrics: ChainMetrics = {
  totalChainedRequests: 0,
  totalFailedChains: 0,
  averageChainLatency: 0,
  activeProxies: 0,
  lastRotationTime: new Date(),
  rotationCount: 0,
  currentExitIp: 'direct',
  currentExitCountry: '--',
  poolSize: proxyPool.length,
};

const REMOTE_SOURCES = [
  'https://raw.githubusercontent.com/TheSpeedX/SOCKS-List/master/socks5.txt',
  'https://raw.githubusercontent.com/ShiftyTR/Proxy-List/master/socks5.txt',
  'https://api.proxyscrape.com/v2/?request=displayproxies&protocol=socks5&timeout=10000&country=all',
  'https://raw.githubusercontent.com/TheSpeedX/SOCKS-List/master/http.txt',
  'https://raw.githubusercontent.com/ShiftyTR/Proxy-List/master/http.txt',
  'https://api.proxyscrape.com/v2/?request=displayproxies&protocol=http&timeout=10000&country=all',
];

const COUNTRY_MAP: Record<string, string> = {
  'NL': 'Netherlands', 'US': 'United States', 'DE': 'Germany', 'PL': 'Poland',
  'RU': 'Russia', 'KR': 'South Korea', 'FR': 'France', 'BR': 'Brazil',
  'BD': 'Bangladesh', 'AR': 'Argentina', 'CO': 'Colombia', 'IE': 'Ireland',
  'HK': 'Hong Kong', 'ZM': 'Zambia', 'SG': 'Singapore', 'GB': 'United Kingdom',
  'EE': 'Estonia', 'BG': 'Bulgaria', 'IN': 'India', 'JP': 'Japan',
  'CA': 'Canada', 'AU': 'Australia', 'IT': 'Italy', 'ES': 'Spain',
  'SE': 'Sweden', 'NO': 'Norway', 'DK': 'Denmark', 'FI': 'Finland',
  'CH': 'Switzerland', 'AT': 'Austria', 'BE': 'Belgium', 'CZ': 'Czech Republic',
  'RO': 'Romania', 'HU': 'Hungary', 'PT': 'Portugal', 'GR': 'Greece',
  'UA': 'Ukraine', 'IL': 'Israel', 'TR': 'Turkey', 'ZA': 'South Africa',
  'MX': 'Mexico', 'CL': 'Chile', 'PE': 'Peru', 'TH': 'Thailand',
  'VN': 'Vietnam', 'ID': 'Indonesia', 'PH': 'Philippines', 'MY': 'Malaysia',
  'TW': 'Taiwan', 'NZ': 'New Zealand',
};

function log(msg: string) {
  console.log(`[VPNX-CHAIN] ${msg}`);
}

async function fetchProxiesFromSource(url: string): Promise<ProxyEntry[]> {
  return new Promise((resolve) => {
    const entries: ProxyEntry[] = [];
    try {
      const parsed = new URL(url);
      const mod = parsed.protocol === 'https:' ? https : http;
      const req = mod.get(url, { timeout: 15000 }, (res) => {
        let data = '';
        res.on('data', (c: Buffer) => data += c.toString());
        res.on('end', () => {
          const lines = data.split('\n').filter(l => l.trim());
          const type = url.includes('socks5') ? 'socks5' as const : 'http' as const;
          for (const line of lines) {
            const parts = line.trim().split(':');
            if (parts.length === 2) {
              const host = parts[0].trim();
              const port = parseInt(parts[1].trim());
              if (host && port > 0 && port < 65536) {
                entries.push({ host, port, type, country: '--', latency: 0, lastChecked: new Date(0), alive: false, failCount: 0 });
              }
            }
          }
          resolve(entries);
        });
        res.on('error', () => resolve(entries));
      });
      req.on('error', () => resolve(entries));
      req.end();
    } catch { resolve(entries); }
  });
}

async function refreshPool() {
  log('Refreshing proxy pool from remote sources...');
  const allEntries: ProxyEntry[] = [];
  for (const source of REMOTE_SOURCES) {
    try {
      const entries = await fetchProxiesFromSource(source);
      allEntries.push(...entries);
      log(`Fetched ${entries.length} proxies from ${source.split('/').slice(0, 3).join('/')}...`);
    } catch {}
  }

  const existing = new Map<string, ProxyEntry>();
  for (const p of proxyPool) {
    existing.set(`${p.host}:${p.port}:${p.type}`, p);
  }
  for (const p of allEntries) {
    const key = `${p.host}:${p.port}:${p.type}`;
    if (!existing.has(key)) {
      existing.set(key, p);
    }
  }
  proxyPool = Array.from(existing.values());
  metrics.poolSize = proxyPool.length;
  log(`Pool now has ${proxyPool.length} proxies`);
}

function testHttpProxy(entry: ProxyEntry): Promise<boolean> {
  return new Promise((resolve) => {
    const start = Date.now();
    const req = http.request({
      hostname: entry.host,
      port: entry.port,
      method: 'CONNECT',
      path: 'ifconfig.me:443',
      timeout: 8000,
    }, (res) => {
      const latency = Date.now() - start;
      entry.latency = latency;
      entry.lastChecked = new Date();
      entry.alive = true;
      entry.failCount = 0;
      res.socket?.end();
      resolve(true);
    });
    req.on('error', () => {
      entry.failCount++;
      if (entry.failCount > 3) entry.alive = false;
      resolve(false);
    });
    req.on('timeout', () => {
      req.destroy();
      entry.failCount++;
      if (entry.failCount > 3) entry.alive = false;
      resolve(false);
    });
    req.end();
  });
}

function testSocks5Proxy(entry: ProxyEntry): Promise<boolean> {
  return new Promise((resolve) => {
    const start = Date.now();
    const socket = new net.Socket();
    socket.setTimeout(8000);
    socket.connect(entry.port, entry.host, () => {
      const handshake = Buffer.from([0x05, 0x01, 0x00]);
      socket.write(handshake);
    });
    socket.on('data', (data) => {
      if (data.length >= 2 && data[0] === 0x05 && data[1] === 0x00) {
        const latency = Date.now() - start;
        entry.latency = latency;
        entry.lastChecked = new Date();
        entry.alive = true;
        entry.failCount = 0;
      } else {
        entry.failCount++;
        if (entry.failCount > 3) entry.alive = false;
      }
      socket.end();
      resolve(entry.alive);
    });
    socket.on('error', () => {
      entry.failCount++;
      if (entry.failCount > 3) entry.alive = false;
      resolve(false);
    });
    socket.on('timeout', () => {
      socket.destroy();
      entry.failCount++;
      if (entry.failCount > 3) entry.alive = false;
      resolve(false);
    });
  });
}

async function runHealthCheck() {
  log('Running proxy health checks...');
  const batch = proxyPool.slice(0, 50);
  const results = await Promise.allSettled(
    batch.map(p => p.type === 'http' ? testHttpProxy(p) : testSocks5Proxy(p))
  );
  const alive = proxyPool.filter(p => p.alive).length;
  metrics.activeProxies = alive;
  log(`Health check complete: ${alive}/${proxyPool.length} proxies alive`);
}

export function createChainSocket(
  targetHost: string,
  targetPort: number,
  preferredType?: 'http' | 'socks5',
): Promise<net.Socket | null> {
  if (!chainEnabled) {
    return new Promise((resolve) => {
      const direct = net.createConnection(targetPort, targetHost);
      direct.on('connect', () => resolve(direct));
      direct.on('error', () => resolve(null));
    });
  }

  const alive = proxyPool.filter(p => p.alive);
  if (alive.length === 0) {
    log('No alive proxies for chaining, falling back to direct');
    return new Promise((resolve) => {
      const direct = net.createConnection(targetPort, targetHost);
      direct.on('connect', () => resolve(direct));
      direct.on('error', () => resolve(null));
    });
  }

  const typed = preferredType ? alive.filter(p => p.type === preferredType) : [];
  const candidates = typed.length > 0 ? typed : alive;

  currentExitIndex = (currentExitIndex + 1) % candidates.length;
  const proxy = candidates[currentExitIndex];

  if (!proxy) {
    return new Promise((resolve) => {
      const direct = net.createConnection(targetPort, targetHost);
      direct.on('connect', () => resolve(direct));
      direct.on('error', () => resolve(null));
    });
  }

  metrics.currentExitIp = proxy.host;
  metrics.currentExitCountry = COUNTRY_MAP[proxy.country || ''] || proxy.country || 'Unknown';
  metrics.rotationCount++;
  metrics.lastRotationTime = new Date();

  if (proxy.type === 'http') {
    return httpChainSocket(proxy, targetHost, targetPort);
  }
  return socks5ChainSocket(proxy, targetHost, targetPort);
}

async function socks5ChainSocket(
  proxy: ProxyEntry,
  targetHost: string,
  targetPort: number,
): Promise<net.Socket | null> {
  return new Promise((resolve) => {
    log(`Chaining through SOCKS5 ${proxy.host}:${proxy.port} → ${targetHost}:${targetPort}`);
    metrics.totalChainedRequests++;

    const socket = new net.Socket();
    socket.setTimeout(15000);

    socket.connect(proxy.port, proxy.host, () => {
      socket.write(Buffer.from([0x05, 0x01, 0x00]));
    });

    let state = 0;

    socket.on('data', (data) => {
      try {
        if (state === 0) {
          if (data[0] !== 0x05 || data[1] !== 0x00) {
            socket.end(); resolve(null); return;
          }
          state = 1;
          const isDomain = !net.isIPv4(targetHost) && !net.isIPv6(targetHost);
          let req: Buffer;
          if (isDomain) {
            const domainBuf = Buffer.from(targetHost, 'utf8');
            req = Buffer.alloc(6 + domainBuf.length + 2);
            req[0] = 0x05; req[1] = 0x01; req[2] = 0x00; req[3] = 0x03;
            req[4] = domainBuf.length;
            domainBuf.copy(req, 5);
            req[5 + domainBuf.length] = (targetPort >> 8) & 0xFF;
            req[6 + domainBuf.length] = targetPort & 0xFF;
          } else if (net.isIPv4(targetHost)) {
            req = Buffer.alloc(10);
            req[0] = 0x05; req[1] = 0x01; req[2] = 0x00; req[3] = 0x01;
            const parts = targetHost.split('.').map(Number);
            req[4] = parts[0]; req[5] = parts[1]; req[6] = parts[2]; req[7] = parts[3];
            req[8] = (targetPort >> 8) & 0xFF; req[9] = targetPort & 0xFF;
          } else {
            req = Buffer.alloc(22);
            req[0] = 0x05; req[1] = 0x01; req[2] = 0x00; req[3] = 0x04;
            const parts = targetHost.split(':');
            for (let i = 0; i < 8; i++) {
              const val = parseInt(parts[i] || '0', 16);
              req[4 + i * 2] = (val >> 8) & 0xFF; req[5 + i * 2] = val & 0xFF;
            }
            req[20] = (targetPort >> 8) & 0xFF; req[21] = targetPort & 0xFF;
          }
          socket.write(req);
          state = 2;
        } else if (state === 2) {
          const responseLen = data[3] === 0x01 ? 10 : data[3] === 0x03 ? 7 + data[4] : data[3] === 0x04 ? 22 : 0;
          if (data.length < Math.max(responseLen, 5)) return;
          if (data[1] !== 0x00) { socket.end(); resolve(null); return; }
          if (data.length > responseLen) socket.unshift(data.slice(responseLen));
          resolve(socket);
        }
      } catch { socket.end(); resolve(null); }
    });

    socket.on('error', () => resolve(null));
    socket.on('timeout', () => { socket.destroy(); resolve(null); });
  });
}

async function httpChainSocket(
  proxy: ProxyEntry,
  targetHost: string,
  targetPort: number,
): Promise<net.Socket | null> {
  return new Promise((resolve) => {
    log(`Chaining through HTTP proxy ${proxy.host}:${proxy.port} → ${targetHost}:${targetPort}`);
    metrics.totalChainedRequests++;

    const socket = new net.Socket();
    socket.setTimeout(15000);

    socket.connect(proxy.port, proxy.host, () => {
      socket.write(`CONNECT ${targetHost}:${targetPort} HTTP/1.1\r\nHost: ${targetHost}:${targetPort}\r\n\r\n`);
    });

    let responded = false;
    socket.on('data', (data) => {
      if (responded) return;
      responded = true;
      if (data.toString('utf8').includes('200')) {
        resolve(socket);
      } else {
        socket.end(); resolve(null);
      }
    });

    socket.on('error', () => resolve(null));
    socket.on('timeout', () => { socket.destroy(); resolve(null); });
  });
}

export function enableChain() {
  chainEnabled = true;
  log('Proxy chaining enabled');
  runHealthCheck();
  if (!rotationTimer) {
    rotationTimer = setInterval(() => {
      if (chainEnabled) {
        runHealthCheck();
        refreshPool();
      }
    }, rotationIntervalMs);
  }
}

export function disableChain() {
  chainEnabled = false;
  log('Proxy chaining disabled');
  if (rotationTimer) {
    clearInterval(rotationTimer);
    rotationTimer = null;
  }
}

export function isChainEnabled(): boolean {
  return chainEnabled;
}

export function getCurrentChainProxy(): { host: string; port: number; type: string; country: string } | null {
  const alive = proxyPool.filter(p => p.alive);
  if (alive.length === 0) return null;
  const p = alive[currentExitIndex % alive.length];
  if (!p) return null;
  return {
    host: p.host,
    port: p.port,
    type: p.type,
    country: COUNTRY_MAP[p.country || ''] || p.country || 'Unknown',
  };
}

export function getChainMetrics(): ChainMetrics {
  const alive = proxyPool.filter(p => p.alive).length;
  metrics.activeProxies = alive;
  metrics.poolSize = proxyPool.length;
  return { ...metrics };
}

export function getProxyPool(): ProxyEntry[] {
  return proxyPool.map(p => ({ ...p }));
}

export function setRotationInterval(ms: number) {
  rotationIntervalMs = Math.max(5000, Math.min(ms, 300000));
  if (rotationTimer) {
    clearInterval(rotationTimer);
    rotationTimer = setInterval(() => {
      if (chainEnabled) {
        runHealthCheck();
        refreshPool();
      }
    }, rotationIntervalMs);
  }
}

export function getAvailableCountries(): { code: string; name: string; count: number }[] {
  const countryCount = new Map<string, number>();
  for (const p of proxyPool) {
    if (p.alive) {
      const c = p.country || '--';
      countryCount.set(c, (countryCount.get(c) || 0) + 1);
    }
  }
  return Array.from(countryCount.entries())
    .map(([code, count]) => ({
      code,
      name: COUNTRY_MAP[code] || code,
      count,
    }))
    .sort((a, b) => b.count - a.count);
}

(async () => {
  log('Initializing proxy chain service...');
  await refreshPool();
  await runHealthCheck();
  log(`Initial pool: ${proxyPool.filter(p => p.alive).length} alive proxies`);
})();
