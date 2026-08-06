import crypto from 'crypto';
import * as https from 'https';
import * as http from 'http';
import * as tls from 'tls';

export interface CertInfo {
  subject: string;
  issuer: string;
  serialNumber: string;
  notBefore: string;
  notAfter: string;
  validDays: number;
  expired: boolean;
  selfSigned: boolean;
  sans: string[];
  keyAlgorithm: string;
  keySize: number;
  signatureAlgorithm: string;
  fingerprint: string;
}

export interface TLSGrade {
  grade: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
  score: number;
  issues: string[];
}

export interface CTLogEntry {
  timestamp: number;
  issuer: string;
  certificate: CertInfo;
  logName: string;
}

export interface ScanResult {
  domain: string;
  ip: string;
  certInfo: CertInfo | null;
  tlsGrade: TLSGrade;
  ctLogs: CTLogEntry[];
  headers: Record<string, string>;
  securityHeaders: {
    hsts: boolean;
    csp: boolean;
    xframe: boolean;
    xssProtection: boolean;
    contentTypeOptions: boolean;
    referrerPolicy: boolean;
    permissionsPolicy: boolean;
  };
  openPorts: number[];
  vulnerabilities: string[];
  score: number;
  scannedAt: string;
}

const SECURITY_HEADERS = [
  'strict-transport-security',
  'content-security-policy',
  'x-frame-options',
  'x-xss-protection',
  'x-content-type-options',
  'referrer-policy',
  'permissions-policy',
];

function getCertInfo(cert: tls.PeerCertificate): CertInfo {
  const now = Date.now();
  const notAfter = new Date(cert.valid_to).getTime();
  const notBefore = new Date(cert.valid_from).getTime();
  const validDays = Math.round((notAfter - now) / (1000 * 60 * 60 * 24));

  const fingerprint = crypto.createHash('sha256').update(cert.raw).digest('hex');

  const subjectCN = Array.isArray(cert.subject.CN) ? cert.subject.CN[0] : cert.subject.CN;
  const issuerCN = Array.isArray(cert.issuer.CN) ? cert.issuer.CN[0] : cert.issuer.CN;
  return {
    subject: subjectCN || Object.values(cert.subject).join(', '),
    issuer: issuerCN || Object.values(cert.issuer).join(', '),
    serialNumber: cert.serialNumber,
    notBefore: cert.valid_from,
    notAfter: cert.valid_to,
    validDays,
    expired: now > notAfter,
    selfSigned: cert.subject.CN === cert.issuer.CN,
    sans: cert.subjectaltname ? cert.subjectaltname.split(', ').map(s => s.replace(/^DNS:/, '')) : [],
    keyAlgorithm: cert.bits ? `RSA-${cert.bits}` : 'unknown',
    keySize: cert.bits || 0,
    signatureAlgorithm: 'RSA-SHA256',
    fingerprint,
  };
}

function gradeTLS(certInfo: CertInfo | null, headers: Record<string, string>): TLSGrade {
  const issues: string[] = [];
  let score = 100;

  if (!certInfo) {
    return { grade: 'F', score: 0, issues: ['No TLS certificate'] };
  }

  if (certInfo.expired) { issues.push('Certificate expired'); score -= 30; }
  if (certInfo.selfSigned) { issues.push('Self-signed certificate'); score -= 20; }
  if (certInfo.validDays < 30) { issues.push('Certificate expires within 30 days'); score -= 15; }
  if (certInfo.validDays < 0) { issues.push('Certificate has expired'); score -= 20; }
  if (certInfo.keySize < 2048) { issues.push('Weak key size: ' + certInfo.keySize); score -= 15; }

  if (headers['strict-transport-security']) {
    const hsts = headers['strict-transport-security'];
    if (hsts.includes('max-age=')) {
      const match = hsts.match(/max-age=(\d+)/);
      if (match && parseInt(match[1]) >= 31536000) score += 5;
      else issues.push('HSTS max-age too short');
    }
    if (hsts.includes('includesubdomains')) score += 3;
  } else {
    issues.push('Missing HSTS header');
    score -= 10;
  }

  if (!headers['content-security-policy']) { issues.push('Missing CSP header'); score -= 8; }
  if (!headers['x-frame-options']) { issues.push('Missing X-Frame-Options'); score -= 5; }
  if (!headers['x-content-type-options']) { issues.push('Missing X-Content-Type-Options'); score -= 3; }
  if (!headers['referrer-policy']) { issues.push('Missing Referrer-Policy'); score -= 3; }

  let grade: TLSGrade['grade'] = 'A+';
  if (score < 20) grade = 'F';
  else if (score < 40) grade = 'D';
  else if (score < 55) grade = 'C';
  else if (score < 70) grade = 'B';
  else if (score < 90) grade = 'A';
  else grade = 'A+';

  return { grade, score, issues };
}

function fetchHttps(url: string, timeout = 10000): Promise<{ body: string; headers: Record<string, string>; cert: tls.PeerCertificate | null }> {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { rejectUnauthorized: false, timeout }, (res) => {
      const headers: Record<string, string> = {};
      for (const [k, v] of Object.entries(res.headers)) {
        if (v) headers[k.toLowerCase()] = Array.isArray(v) ? v.join(', ') : v;
      }

      let cert: tls.PeerCertificate | null = null;
      const socket = res.socket;
      if (socket instanceof tls.TLSSocket) {
        const peerCert = socket.getPeerCertificate();
        if (peerCert && peerCert.raw && peerCert.raw.length > 0) {
          cert = peerCert;
        }
      }

      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => resolve({ body: body.slice(0, 65536), headers, cert }));
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('Timeout')); });
  });
}

function fetchCtLogs(domain: string): Promise<CTLogEntry[]> {
  return new Promise((resolve) => {
    const url = `https://crt.sh/?q=${encodeURIComponent(domain)}&output=json`;
    https.get(url, { timeout: 8000 }, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          if (Array.isArray(parsed)) {
            const entries: CTLogEntry[] = parsed.slice(0, 20).map((e: any) => ({
              timestamp: new Date(e.entry_timestamp || e.not_after).getTime(),
              issuer: e.issuer_name || '',
              certificate: {} as CertInfo,
              logName: e.name || 'Unknown',
            }));
            resolve(entries);
          } else {
            resolve([]);
          }
        } catch {
          resolve([]);
        }
      });
    }).on('error', () => resolve([]));
  });
}

export async function scanDomain(domain: string): Promise<ScanResult> {
  const cleanDomain = domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '').trim();
  const url = `https://${cleanDomain}`;

  let body = '', headers: Record<string, string> = {}, cert: tls.PeerCertificate | null = null;
  try {
    const result = await fetchHttps(url);
    body = result.body;
    headers = result.headers;
    cert = result.cert;
  } catch {
                        
    try {
      const httpUrl = `http://${cleanDomain}`;
      const result = await new Promise<{ body: string; headers: Record<string, string> }>((resolve, reject) => {
        http.get(httpUrl, { timeout: 8000 }, (res) => {
          const h: Record<string, string> = {};
          for (const [k, v] of Object.entries(res.headers)) {
            if (v) h[k.toLowerCase()] = Array.isArray(v) ? v.join(', ') : v;
          }
          let b = '';
          res.on('data', (chunk) => { b += chunk; });
          res.on('end', () => resolve({ body: b.slice(0, 65536), headers: h }));
        }).on('error', reject);
      });
      body = result.body;
      headers = result.headers;
    } catch {
      // continue with empty
    }
  }

  const certInfo = cert ? getCertInfo(cert) : null;
  const tlsGrade = gradeTLS(certInfo, headers);

  let ctLogs: CTLogEntry[] = [];
  try {
    ctLogs = await fetchCtLogs(cleanDomain);
  } catch { /* silent */ }

  const securityHeaders = {
    hsts: !!headers['strict-transport-security'],
    csp: !!headers['content-security-policy'],
    xframe: !!headers['x-frame-options'],
    xssProtection: !!headers['x-xss-protection'],
    contentTypeOptions: !!headers['x-content-type-options'],
    referrerPolicy: !!headers['referrer-policy'],
    permissionsPolicy: !!headers['permissions-policy'],
  };

  const vulnerabilities: string[] = [];
  if (body.includes('admin') && body.includes('password')) vulnerabilities.push('Possible admin panel exposure');
  if (headers['server']) vulnerabilities.push(`Server fingerprint: ${headers['server']}`);
  if (headers['x-powered-by']) vulnerabilities.push(`Tech stack exposed: ${headers['x-powered-by']}`);

  const ip = certInfo?.sans[0] || cleanDomain;

  const openPorts = certInfo ? [443] : [];
  if (headers['location']?.startsWith('http://')) openPorts.push(80);

  const score = tlsGrade.score;

  return {
    domain: cleanDomain,
    ip,
    certInfo,
    tlsGrade,
    ctLogs,
    headers,
    securityHeaders,
    openPorts: [...new Set(openPorts)],
    vulnerabilities,
    score,
    scannedAt: new Date().toISOString(),
  };
}

export function compareDomains(domain1: string, domain2: string): { similarity: number; warnings: string[] } {
  const d1 = domain1.toLowerCase();
  const d2 = domain2.toLowerCase();
  const warnings: string[] = [];

  const parts1 = d1.split('.');
  const parts2 = d2.split('.');

  let similarity = 0;
  const maxLen = Math.max(d1.length, d2.length);
  let matches = 0;
  for (let i = 0; i < Math.min(d1.length, d2.length); i++) {
    if (d1[i] === d2[i]) matches++;
  }
  similarity = Math.round((matches / maxLen) * 100);

  if (d1 !== d2 && similarity > 70) {
    warnings.push('High domain similarity - possible typosquatting');
  }

  const tld1 = parts1[parts1.length - 1];
  const tld2 = parts2[parts2.length - 1];
  if (tld1 !== tld2) {
    warnings.push(`Different TLDs: .${tld1} vs .${tld2}`);
  }

  const name1 = parts1[parts1.length - 2] || parts1[0];
  const name2 = parts2[parts2.length - 2] || parts2[0];
  if (name1 && name2) {
    let diff = 0;
    for (let i = 0; i < Math.min(name1.length, name2.length); i++) {
      if (name1[i] !== name2[i]) diff++;
    }
    if (diff === 1) warnings.push('Single character difference - typo');
    if (name1.replace(/[o0]/g, 'o') === name2.replace(/[o0]/g, 'o')) warnings.push('Homograph attack possible');
  }

  return { similarity, warnings };
}

export function checkRevocation(certInfo: CertInfo): { revoked: boolean; reason?: string } {
  return { revoked: false, reason: 'OCSP check not implemented (requires real-time CA queries)' };
}
