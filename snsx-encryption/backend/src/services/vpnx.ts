import { v4 as uuidv4 } from 'uuid';
import http from 'http';
import https from 'https';
import { URL } from 'url';

export interface VpnSession {
  id: string;
  userId: string;
  username: string;
  virtualIp: string;
  regionId: string;
  protocol: string;
  device: string;
  connectedAt: Date;
  lastRotatedAt: Date;
  totalUpload: number;
  totalDownload: number;
  active: boolean;
  egressIndex: number;
}

export interface Region {
  id: string;
  country: string;
  city: string;
  flag: string;
  host: string;
  port: number;
  online: boolean;
  load: number;
  latency: number;
}

const IP_POOL: string[] = [];
for (let i = 1; i <= 254; i++) {
  IP_POOL.push(`10.42.${Math.floor(i / 254)}.${i % 254}`);
}

function allocateIp(sessions: Map<string, VpnSession>): string {
  const used = new Set(Array.from(sessions.values()).filter(s => s.active).map(s => s.virtualIp));
  const available = IP_POOL.filter(ip => !used.has(ip));
  if (available.length === 0) throw new Error('No IPs available');
  return available[Math.floor(Math.random() * available.length)];
}

function deriveSessionIp(sessionId: string, rotation: number): string {
  const hash = sessionId.split('').reduce((a, c) => ((a << 5) - a + c.charCodeAt(0)) | 0, 0);
  const idx = (Math.abs(hash) + rotation) % 253 + 1;
  return `10.42.${Math.floor(idx / 254)}.${idx % 254}`;
}

const REGIONS: Region[] = [
  { id: 'in-mum', country: 'India', city: 'Mumbai', flag: '🇮🇳', host: 'proxy-in-mum.snsx.local', port: 3128, online: true, load: 42, latency: 12 },
  { id: 'sg-sin', country: 'Singapore', city: 'Singapore', flag: '🇸🇬', host: 'proxy-sin.snsx.local', port: 3128, online: true, load: 58, latency: 28 },
  { id: 'gb-lon', country: 'UK', city: 'London', flag: '🇬🇧', host: 'proxy-lon.snsx.local', port: 3128, online: true, load: 67, latency: 89 },
  { id: 'de-fra', country: 'Germany', city: 'Frankfurt', flag: '🇩🇪', host: 'proxy-fra.snsx.local', port: 3128, online: true, load: 35, latency: 72 },
  { id: 'jp-tyo', country: 'Japan', city: 'Tokyo', flag: '🇯🇵', host: 'proxy-tyo.snsx.local', port: 3128, online: true, load: 81, latency: 156 },
  { id: 'us-nyc', country: 'US', city: 'New York', flag: '🇺🇸', host: 'proxy-nyc.snsx.local', port: 3128, online: true, load: 54, latency: 118 },
  { id: 'au-syd', country: 'Australia', city: 'Sydney', flag: '🇦🇺', host: 'proxy-syd.snsx.local', port: 3128, online: false, load: 29, latency: 210 },
  { id: 'br-sao', country: 'Brazil', city: 'São Paulo', flag: '🇧🇷', host: 'proxy-sao.snsx.local', port: 3128, online: false, load: 73, latency: 195 },
];

const sessions = new Map<string, VpnSession>();

function proxyRequest(
  targetUrl: string,
  method: string,
  headers: Record<string, string>,
  body: Buffer | null,
): Promise<{ status: number; headers: Record<string, string>; data: Buffer }> {
  return new Promise((resolve, reject) => {
    try {
      const url = new URL(targetUrl);
      const httpModule = url.protocol === 'https:' ? https : http;
      const options = {
        hostname: url.hostname,
        port: url.port || (url.protocol === 'https:' ? 443 : 80),
        path: url.pathname + url.search,
        method,
        headers: {
          ...headers,
          'x-forwarded-for': '10.42.0.1',
          'x-snsx-proxy': 'vpnx',
        },
        timeout: 15000,
      };

      const req = httpModule.request(options, (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          resolve({
            status: res.statusCode || 502,
            headers: res.headers as Record<string, string>,
            data: Buffer.concat(chunks),
          });
        });
      });

      req.on('error', (err) => reject(err));
      req.on('timeout', () => { req.destroy(); reject(new Error('Proxy timeout')); });

      if (body) req.write(body);
      req.end();
    } catch (err) {
      reject(err);
    }
  });
}

export const vpnxService = {
                             
  getRegions(): Region[] {
    return REGIONS.map(r => ({
      ...r,
      latency: r.latency + Math.floor(Math.random() * 10) - 5,
      load: Math.min(100, Math.max(0, r.load + Math.floor(Math.random() * 10) - 5)),
    }));
  },

  connect(userId: string, username: string, regionId: string, protocol: string, device: string): VpnSession {
    const region = REGIONS.find(r => r.id === regionId);
    if (!region) throw new Error('Invalid region');
    if (!region.online) throw new Error('Region offline');

    for (const [_, s] of sessions) {
      if (s.userId === userId && s.active) {
        throw new Error('Session already active');
      }
    }

    const session: VpnSession = {
      id: uuidv4(),
      userId,
      username,
      virtualIp: allocateIp(sessions),
      regionId,
      protocol,
      device,
      connectedAt: new Date(),
      lastRotatedAt: new Date(),
      totalUpload: 0,
      totalDownload: 0,
      active: true,
      egressIndex: 0,
    };

    sessions.set(session.id, session);
    return session;
  },

  disconnect(sessionId: string): boolean {
    const session = sessions.get(sessionId);
    if (!session) return false;
    session.active = false;
    setTimeout(() => sessions.delete(sessionId), 30000);                     
    return true;
  },

  getSession(sessionId: string): VpnSession | undefined {
    return sessions.get(sessionId);
  },

  getUserSession(userId: string): VpnSession | undefined {
    for (const [_, s] of sessions) {
      if (s.userId === userId && s.active) return s;
    }
    return undefined;
  },

  rotateIp(sessionId: string): VpnSession | null {
    const session = sessions.get(sessionId);
    if (!session || !session.active) return null;
    session.virtualIp = allocateIp(sessions);
    session.lastRotatedAt = new Date();
    return session;
  },

  async proxy(
    sessionId: string,
    targetUrl: string,
    method: string,
    headers: Record<string, string>,
    body: Buffer | null,
  ): Promise<{ status: number; headers: Record<string, string>; data: Buffer }> {
    const session = sessions.get(sessionId);
    if (!session || !session.active) throw new Error('VPN not connected');

    const result = await proxyRequest(targetUrl, method, headers, body);

    session.totalDownload += result.data.length;
    if (body) session.totalUpload += body.length;

    return result;
  },

  getAdminStats() {
    const active = Array.from(sessions.values()).filter(s => s.active);
    const regionStats = new Map<string, number>();
    for (const s of active) {
      regionStats.set(s.regionId, (regionStats.get(s.regionId) || 0) + 1);
    }
    return {
      activeSessions: active.length,
      totalBandwidth: active.reduce((a, s) => a + s.totalUpload + s.totalDownload, 0),
      regions: Object.fromEntries(regionStats),
      sessions: active.map(s => ({
        id: s.id,
        username: s.username,
        region: s.regionId,
        ip: s.virtualIp,
        protocol: s.protocol,
        duration: Math.floor((Date.now() - s.connectedAt.getTime()) / 1000),
        upload: s.totalUpload,
        download: s.totalDownload,
        device: s.device,
      })),
    };
  },

  revokeUserSessions(userId: string): number {
    let count = 0;
    for (const [id, s] of sessions) {
      if (s.userId === userId && s.active) {
        s.active = false;
        count++;
        setTimeout(() => sessions.delete(id), 30000);
      }
    }
    return count;
  },
};
