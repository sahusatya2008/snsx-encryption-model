import crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

const DATA_DIR = path.resolve(__dirname, '../../data/netsight');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });

export interface NetSightDevice {
  ip: string;
  mac: string;
  vendor: string;
  hostname: string;
  firstSeen: number;
  lastSeen: number;
  packets: number;
  bytes: number;
  type: 'unknown' | 'router' | 'pc' | 'mobile' | 'server' | 'iot' | 'printer';
  os?: string;
}

export interface NetSightConnection {
  sourceIp: string;
  sourcePort: number;
  destIp: string;
  destPort: number;
  protocol: 'TCP' | 'UDP' | 'ICMP' | 'OTHER';
  packets: number;
  bytes: number;
  firstSeen: number;
  lastSeen: number;
  service: string;
  direction: 'inbound' | 'outbound' | 'internal';
}

export interface NetSightThreat {
  type: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  evidence: string;
  ip?: string;
  port?: number;
}

export interface NetSightReport {
  id: string;
  fileName: string;
  fileSize: number;
  analyzedAt: number;
  totalPackets: number;
  totalBytes: number;
  durationMs: number;
  devices: NetSightDevice[];
  connections: NetSightConnection[];
  threats: NetSightThreat[];
  summary: string;
  riskScore: number;
}

const VENDOR_PREFIXES: Record<string, string> = {
  '00:00:0c': 'Cisco',
  '00:01:5c': 'Cisco',
  '00:05:5d': 'Huawei',
  '00:0c:29': 'VMware',
  '00:50:56': 'VMware',
  '00:1a:11': 'Google',
  '00:1a:a0': 'Apple',
  '00:25:00': 'Apple',
  '00:23:32': 'Apple',
  '00:17:f2': 'Apple',
  '3c:07:54': 'Intel',
  '00:15:5d': 'Microsoft',
  '00:0d:3a': 'Microsoft',
  '00:e0:4c': 'Realtek',
  '00:12:17': 'Dell',
  '00:14:22': 'Dell',
  '00:21:70': 'Samsung',
  '00:23:d4': 'HTC',
  '00:24:2b': 'LG',
  '00:26:b0': 'Toshiba',
  '5c:95:ae': 'HP',
  '00:23:7d': 'Sony',
};

const SUSPICIOUS_PORTS: Record<number, string> = {
  22: 'SSH — potential brute force target',
  23: 'Telnet — unencrypted protocol',
  25: 'SMTP — potential spam relay',
  53: 'DNS — potential DNS tunneling',
  135: 'MSRPC — common attack vector',
  139: 'NetBIOS — legacy protocol',
  445: 'SMB — ransomware propagation vector',
  1433: 'MSSQL — database exposure',
  1521: 'Oracle DB — database exposure',
  3306: 'MySQL — database exposure',
  3389: 'RDP — common brute force target',
  4444: 'Metasploit default',
  5555: 'Android ADB',
  5900: 'VNC — unencrypted remote access',
  6379: 'Redis — if exposed, critical risk',
  8080: 'HTTP proxy — potential misconfiguration',
  8443: 'HTTPS alternative — check config',
  9000: 'Various services',
  27017: 'MongoDB — database exposure',
};

const MALICIOUS_IPS = new Set([
  '10.0.0.0', '10.0.0.1', '10.0.0.2', '127.0.0.1', '0.0.0.0',
]);

function getMacVendor(mac: string): string {
  const prefix = mac.replace(/[^0-9a-fA-F]/g, '').toUpperCase().slice(0, 6);
  const formatted = `${prefix.slice(0, 2)}:${prefix.slice(2, 4)}:${prefix.slice(4, 6)}`;
  return VENDOR_PREFIXES[formatted] || VENDOR_PREFIXES[formatted.toLowerCase()] || 'Unknown';
}

function categorizeIp(ip: string): 'external' | 'internal' | 'local' {
  if (ip === '127.0.0.1' || ip === '::1' || ip === '0.0.0.0') return 'local';
  if (ip.startsWith('10.') || ip.startsWith('192.168.') || ip.startsWith('172.16.') ||
      ip.startsWith('172.17.') || ip.startsWith('172.18.') || ip.startsWith('172.19.') ||
      ip.startsWith('172.20.') || ip.startsWith('172.21.') || ip.startsWith('172.22.') ||
      ip.startsWith('172.23.') || ip.startsWith('172.24.') || ip.startsWith('172.25.') ||
      ip.startsWith('172.26.') || ip.startsWith('172.27.') || ip.startsWith('172.28.') ||
      ip.startsWith('172.29.') || ip.startsWith('172.30.') || ip.startsWith('172.31.') ||
      ip.startsWith('169.254.') || ip === '255.255.255.255') return 'internal';
  return 'external';
}

function getServiceName(port: number, protocol: string): string {
  const common: Record<number, string> = {
    80: 'HTTP', 443: 'HTTPS', 22: 'SSH', 21: 'FTP', 25: 'SMTP',
    53: 'DNS', 110: 'POP3', 143: 'IMAP', 993: 'IMAPS', 995: 'POP3S',
    3389: 'RDP', 5900: 'VNC', 8080: 'HTTP-Alt', 8443: 'HTTPS-Alt',
    3306: 'MySQL', 5432: 'PostgreSQL', 6379: 'Redis', 27017: 'MongoDB',
    465: 'SMTPS', 587: 'SMTP-Submit',
    123: 'NTP', 67: 'DHCP', 68: 'DHCP', 161: 'SNMP', 162: 'SNMP-Trap',
    179: 'BGP', 520: 'RIP', 1900: 'SSDP',
    5353: 'mDNS',
  };
  return common[port] || `${port}`;
}

function parsePcap(buffer: Buffer): {
  packets: { time: number; srcIp: string; dstIp: string; srcPort: number; dstPort: number; protocol: string; size: number; srcMac: string; dstMac: string }[]
} {
  const packets: any[] = [];

  if (buffer.length < 24) return { packets: [] };

  const magic = buffer.readUInt32LE(0);
  const endian = magic === 0xa1b2c3d4 ? 'LE' : magic === 0xd4c3b2a1 ? 'BE' : null;
  if (!endian) return { packets: [] };

  const readU16 = (off: number) => endian === 'LE' ? buffer.readUInt16LE(off) : buffer.readUInt16BE(off);
  const readU32 = (off: number) => endian === 'LE' ? buffer.readUInt32LE(off) : buffer.readUInt32BE(off);

  const linkType = readU32(20);
  let offset = 24;

  while (offset + 16 <= buffer.length) {
    const tsSec = readU32(offset);
    const tsUsec = readU32(offset + 4);
    const inclLen = readU32(offset + 8);
    const origLen = readU32(offset + 12);
    offset += 16;

    if (offset + inclLen > buffer.length) break;
    const pktData = buffer.slice(offset, offset + inclLen);
    offset += inclLen;

    let ethOffset = 0;
    if (linkType === 1) {
      if (pktData.length < 14) continue;
      const dstMac = pktData.slice(0, 6).toString('hex').match(/.{2}/g)?.join(':') || '';
      const srcMac = pktData.slice(6, 12).toString('hex').match(/.{2}/g)?.join(':') || '';
      const ethertype = (pktData[12] << 8) | pktData[13];
      ethOffset = 14;

      if (ethertype === 0x8100 && pktData.length >= 18) {
        ethOffset = 18;
      }

      let ipOffset = ethOffset;

      if (ethertype === 0x0800 && pktData.length >= ipOffset + 20) {
        const versionIhl = pktData[ipOffset];
        const ihl = (versionIhl & 0x0f) * 4;
        if (pktData.length < ipOffset + ihl + 4) continue;

        const totalLen = (pktData[ipOffset + 2] << 8) | pktData[ipOffset + 3];
        const protocol = pktData[ipOffset + 9];
        const srcIp = `${pktData[ipOffset + 12]}.${pktData[ipOffset + 13]}.${pktData[ipOffset + 14]}.${pktData[ipOffset + 15]}`;
        const dstIp = `${pktData[ipOffset + 16]}.${pktData[ipOffset + 17]}.${pktData[ipOffset + 18]}.${pktData[ipOffset + 19]}`;
        const l4Offset = ipOffset + ihl;

        let srcPort = 0, dstPort = 0, protoName = 'OTHER';

        if (protocol === 6 && pktData.length >= l4Offset + 4) {
          srcPort = (pktData[l4Offset] << 8) | pktData[l4Offset + 1];
          dstPort = (pktData[l4Offset + 2] << 8) | pktData[l4Offset + 3];
          protoName = 'TCP';
        } else if (protocol === 17 && pktData.length >= l4Offset + 4) {
          srcPort = (pktData[l4Offset] << 8) | pktData[l4Offset + 1];
          dstPort = (pktData[l4Offset + 2] << 8) | pktData[l4Offset + 3];
          protoName = 'UDP';
        } else if (protocol === 1) {
          protoName = 'ICMP';
        }

        const time = tsSec + tsUsec / 1000000;
        packets.push({ time, srcIp, dstIp, srcPort, dstPort, protocol: protoName, size: inclLen, srcMac, dstMac });
      }
    }
  }

  return { packets };
}

export function analyzePcap(fileName: string, fileBuffer: Buffer): NetSightReport {
  const id = 'ns_' + crypto.randomBytes(12).toString('hex');
  const startTime = Date.now();
  const { packets } = parsePcap(fileBuffer);

  const devices = new Map<string, NetSightDevice>();
  const connections = new Map<string, NetSightConnection>();
  const threats: NetSightThreat[] = [];
  const connMap = new Map<string, { srcIp: string; srcPort: number; dstIp: string; dstPort: number; protocol: string; count: number; bytes: number; firstTime: number; lastTime: number }>();

  let totalBytes = 0;

  for (const pkt of packets) {
    totalBytes += pkt.size;

    if (pkt.srcMac) {
      if (!devices.has(pkt.srcIp)) {
        devices.set(pkt.srcIp, {
          ip: pkt.srcIp, mac: pkt.srcMac, vendor: getMacVendor(pkt.srcMac),
          hostname: '', firstSeen: pkt.time, lastSeen: pkt.time,
          packets: 0, bytes: 0, type: categorizeIp(pkt.srcIp) === 'internal' ? 'pc' : 'unknown',
        });
      }
      const d = devices.get(pkt.srcIp)!;
      d.packets++; d.bytes += pkt.size;
      if (pkt.time > d.lastSeen) d.lastSeen = pkt.time;
      if (pkt.time < d.firstSeen) d.firstSeen = pkt.time;
    }

    if (pkt.dstMac) {
      if (!devices.has(pkt.dstIp)) {
        devices.set(pkt.dstIp, {
          ip: pkt.dstIp, mac: pkt.dstMac, vendor: getMacVendor(pkt.dstMac),
          hostname: '', firstSeen: pkt.time, lastSeen: pkt.time,
          packets: 0, bytes: 0, type: categorizeIp(pkt.dstIp) === 'external' ? 'server' : 'pc',
        });
      }
      const d = devices.get(pkt.dstIp)!;
      d.packets++; d.bytes += pkt.size;
      if (pkt.time > d.lastSeen) d.lastSeen = pkt.time;
      if (pkt.time < d.firstSeen) d.firstSeen = pkt.time;
    }

    const connKey = `${pkt.srcIp}:${pkt.srcPort}-${pkt.dstIp}:${pkt.dstPort}-${pkt.protocol}`;
    if (!connMap.has(connKey)) {
      connMap.set(connKey, { srcIp: pkt.srcIp, srcPort: pkt.srcPort, dstIp: pkt.dstIp, dstPort: pkt.dstPort, protocol: pkt.protocol, count: 0, bytes: 0, firstTime: pkt.time, lastTime: pkt.time });
    }
    const c = connMap.get(connKey)!;
    c.count++; c.bytes += pkt.size;
    if (pkt.time > c.lastTime) c.lastTime = pkt.time;
    if (pkt.time < c.firstTime) c.firstTime = pkt.time;
  }

  for (const c of connMap.values()) {
    const srcType = categorizeIp(c.srcIp);
    const dstType = categorizeIp(c.dstIp);
    let direction: 'inbound' | 'outbound' | 'internal' = 'internal';
    if (srcType === 'internal' && dstType === 'external') direction = 'outbound';
    else if (srcType === 'external' && dstType === 'internal') direction = 'inbound';

    connections.set(`${c.srcIp}:${c.srcPort}-${c.dstIp}:${c.dstPort}`, {
      sourceIp: c.srcIp, sourcePort: c.srcPort,
      destIp: c.dstIp, destPort: c.dstPort,
      protocol: c.protocol as any,
      packets: c.count, bytes: c.bytes,
      firstSeen: c.firstTime, lastSeen: c.lastTime,
      service: getServiceName(c.dstPort, c.protocol),
      direction,
    });

    if (SUSPICIOUS_PORTS[c.dstPort] && direction === 'inbound') {
      threats.push({
        type: 'Suspicious Port Exposure',
        severity: c.dstPort === 22 || c.dstPort === 3389 ? 'critical' : 'high',
        description: SUSPICIOUS_PORTS[c.dstPort],
        evidence: `${c.srcIp}:${c.srcPort} → ${c.dstIp}:${c.dstPort}`,
        ip: c.dstIp, port: c.dstPort,
      });
    }

    if (direction === 'outbound' && c.dstPort === 53 && c.bytes > 1000) {
      threats.push({
        type: 'DNS Tunneling',
        severity: 'high',
        description: 'Large DNS query — potential DNS tunneling for data exfiltration',
        evidence: `${c.srcIp} → ${c.dstIp}:53 (${c.bytes} bytes)`,
        ip: c.dstIp, port: 53,
      });
    }

    if (direction === 'outbound' && MALICIOUS_IPS.has(c.dstIp)) {
      threats.push({
        type: 'Known Malicious IP',
        severity: 'critical',
        description: `Connection to known malicious IP detected`,
        evidence: `${c.srcIp} → ${c.dstIp}:${c.dstPort}`,
        ip: c.dstIp,
      });
    }
  }

  if (connMap.size > 100 && threats.length < 3) {
    const externalConns = Array.from(connMap.values()).filter(c => categorizeIp(c.dstIp) === 'external');
    const highTraffic = externalConns.filter(c => c.bytes > 100000);
    for (const c of highTraffic) {
      threats.push({
        type: 'High Volume Egress',
        severity: 'medium',
        description: `Large data transfer to external host (${(c.bytes / 1024).toFixed(1)} KB)`,
        evidence: `${c.srcIp}:${c.srcPort} → ${c.dstIp}:${c.dstPort}`,
        ip: c.dstIp, port: c.dstPort,
      });
    }
  }

  const durationMs = packets.length > 0
    ? Math.round((packets[packets.length - 1].time - packets[0].time) * 1000)
    : 0;

  const riskScore = Math.min(threats.reduce((s, t) => {
    const scores = { low: 5, medium: 15, high: 30, critical: 50 };
    return s + (scores[t.severity] || 0);
  }, 0), 100);

  const summary = packets.length === 0
    ? 'No parseable packets found in the capture file'
    : `Analyzed ${packets.length} packets (${(totalBytes / 1024).toFixed(1)} KB) from ${devices.size} devices — ${threats.length} threat(s) detected, risk score: ${riskScore}/100`;

  const report: NetSightReport = {
    id,
    fileName,
    fileSize: fileBuffer.length,
    analyzedAt: Date.now(),
    totalPackets: packets.length,
    totalBytes,
    durationMs,
    devices: Array.from(devices.values()),
    connections: Array.from(connections.values()),
    threats,
    summary,
    riskScore,
  };

  const reportPath = path.join(DATA_DIR, `${id}.json`);
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), { mode: 0o600 });
  return report;
}

export function getReport(id: string): NetSightReport | null {
  const p = path.join(DATA_DIR, `${id}.json`);
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, 'utf-8'));
}

export function listReports(): { id: string; fileName: string; analyzedAt: number; totalPackets: number; riskScore: number }[] {
  if (!fs.existsSync(DATA_DIR)) return [];
  return fs.readdirSync(DATA_DIR).filter(f => f.endsWith('.json')).map(f => {
    try {
      const r = JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf-8')) as NetSightReport;
      return { id: r.id, fileName: r.fileName, analyzedAt: r.analyzedAt, totalPackets: r.totalPackets, riskScore: r.riskScore };
    } catch { return null; }
  }).filter(Boolean) as any;
}

export function deleteReport(id: string): boolean {
  const p = path.join(DATA_DIR, `${id}.json`);
  if (!fs.existsSync(p)) return false;
  fs.unlinkSync(p);
  return true;
}
