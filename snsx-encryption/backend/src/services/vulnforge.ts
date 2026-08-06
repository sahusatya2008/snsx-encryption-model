import http from 'http';
import https from 'https';
import { URL } from 'url';

export interface VulnScanResult {
  url: string;
  timestamp: number;
  score: number;
  severity: 'safe' | 'low' | 'medium' | 'high' | 'critical';
  checks: VulnCheck[];
  summary: string;
}

interface VulnCheck {
  name: string;
  status: 'pass' | 'warn' | 'fail' | 'info';
  severity: 'info' | 'low' | 'medium' | 'high' | 'critical';
  detail: string;
  recommendation?: string;
}

const TIMEOUT = 15000;
const COMMON_PATHS = [
  '.env', '.git/config', 'robots.txt', 'sitemap.xml',
  'admin', 'wp-admin', 'administrator', 'backup', 'config',
  '.htaccess', 'crossdomain.xml', 'phpinfo.php', 'info.php',
  'api/swagger.json', 'api/docs', 'graphql', '.well-known/security.txt',
];

const SECURITY_HEADERS = [
  { name: 'Strict-Transport-Security', desc: 'HTTP Strict Transport Security (HSTS)' },
  { name: 'Content-Security-Policy', desc: 'Content Security Policy (CSP)' },
  { name: 'X-Frame-Options', desc: 'Clickjacking protection' },
  { name: 'X-Content-Type-Options', desc: 'MIME-type sniffing protection' },
  { name: 'X-XSS-Protection', desc: 'Cross-site scripting filter' },
  { name: 'Referrer-Policy', desc: 'Referrer information control' },
  { name: 'Permissions-Policy', desc: 'Feature permissions control' },
  { name: 'Access-Control-Allow-Origin', desc: 'CORS policy' },
];

function fetchUrl(targetUrl: string): Promise<{ status: number; headers: Record<string, string>; body: string }> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(targetUrl);
    const mod = parsed.protocol === 'https:' ? https : http;
    const req = mod.get(targetUrl, {
      timeout: TIMEOUT,
      rejectUnauthorized: false,
      headers: {
        'User-Agent': 'SNSX-VulnForge/1.0 Security Scanner',
        Accept: '*/*',
      },
    }, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('end', () => {
        const headers: Record<string, string> = {};
        for (const [k, v] of Object.entries(res.headers)) {
          if (v) headers[k.toLowerCase()] = Array.isArray(v) ? v.join(', ') : v;
        }
        resolve({
          status: res.statusCode || 0,
          headers,
          body: Buffer.concat(chunks).toString('utf-8').slice(0, 100000),
        });
      });
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('Timeout')); });
  });
}

function checkHeaders(response: { headers: Record<string, string> }): VulnCheck[] {
  const checks: VulnCheck[] = [];
  for (const h of SECURITY_HEADERS) {
    const val = response.headers[h.name.toLowerCase()];
    if (h.name === 'Access-Control-Allow-Origin') {
      if (!val) {
        checks.push({ name: 'CORS Header', status: 'info', severity: 'info', detail: 'No CORS header set (default same-origin)', recommendation: 'Set if cross-origin requests are needed.' });
      } else if (val === '*') {
        checks.push({ name: 'CORS Wildcard', status: 'fail', severity: 'medium', detail: 'CORS allows all origins (*)', recommendation: 'Restrict CORS to specific origins.' });
      } else {
        checks.push({ name: 'CORS Policy', status: 'pass', severity: 'info', detail: `CORS restricted to: ${val}` });
      }
      continue;
    }
    if (h.name === 'X-XSS-Protection') {
      if (!val) {
        checks.push({ name: 'XSS Protection', status: 'warn', severity: 'low', detail: 'X-XSS-Protection header missing (deprecated but still useful)', recommendation: 'Use Content-Security-Policy instead.' });
      } else {
        checks.push({ name: 'XSS Protection', status: 'pass', severity: 'info', detail: `X-XSS-Protection: ${val}` });
      }
      continue;
    }
    if (val) {
      checks.push({ name: h.name, status: 'pass', severity: 'info', detail: `${h.desc}: ${val}` });
    } else {
      checks.push({ name: h.name, status: 'fail', severity: 'medium', detail: `${h.desc} header missing`, recommendation: `Add the ${h.name} header to your responses.` });
    }
  }
  return checks;
}

function checkSSL(targetUrl: string): Promise<VulnCheck> {
  return new Promise((resolve) => {
    const parsed = new URL(targetUrl);
    if (parsed.protocol !== 'https:') {
      resolve({ name: 'SSL/TLS', status: 'fail', severity: 'high', detail: 'Connection is not using HTTPS', recommendation: 'Enable HTTPS with a valid SSL certificate.' });
      return;
    }
    const req = https.get(targetUrl, {
      timeout: TIMEOUT,
      rejectUnauthorized: false,
    }, (res) => {
      const cert = (res.socket as any)?.getPeerCertificate?.();
      if (cert) {
        const issuedTo = cert.subject?.CN || 'Unknown';
        const issuer = cert.issuer?.CN || 'Unknown';
        const validFrom = new Date(cert.valid_from);
        const validTo = new Date(cert.valid_to);
        const now = new Date();
        const daysLeft = Math.floor((validTo.getTime() - now.getTime()) / 86400000);
        if (daysLeft < 0) {
          resolve({ name: 'SSL/TLS', status: 'fail', severity: 'high', detail: `SSL certificate expired on ${validTo.toDateString()}`, recommendation: 'Renew the SSL certificate immediately.' });
        } else if (daysLeft < 30) {
          resolve({ name: 'SSL/TLS', status: 'warn', severity: 'medium', detail: `SSL certificate expires in ${daysLeft} days (${validTo.toDateString()})`, recommendation: 'Renew the SSL certificate soon.' });
        } else {
          resolve({ name: 'SSL/TLS', status: 'pass', severity: 'info', detail: `Valid SSL certificate from ${issuer}, expires ${validTo.toDateString()} (${daysLeft} days)` });
        }
      } else {
        resolve({ name: 'SSL/TLS', status: 'info', severity: 'info', detail: 'Could not retrieve certificate details' });
      }
      res.resume();
    });
    req.on('error', () => {
      resolve({ name: 'SSL/TLS', status: 'fail', severity: 'high', detail: 'SSL/TLS handshake failed', recommendation: 'Check SSL configuration.' });
    });
    req.on('timeout', () => { req.destroy(); resolve({ name: 'SSL/TLS', status: 'warn', severity: 'low', detail: 'SSL check timed out' }); });
  });
}

async function checkVulnerabilities(url: string, body: string, headers: Record<string, string>): Promise<VulnCheck[]> {
  const checks: VulnCheck[] = [];
  const server = headers['server'] || '';

  if (server) {
    checks.push({ name: 'Server Fingerprint', status: 'info', severity: 'info', detail: `Server: ${server}`, recommendation: 'Consider hiding server version headers.' });
  }

  const xPoweredBy = headers['x-powered-by'] || '';
  if (xPoweredBy) {
    checks.push({ name: 'Tech Fingerprint', status: 'warn', severity: 'low', detail: `X-Powered-By: ${xPoweredBy}`, recommendation: 'Remove X-Powered-By header to obscure tech stack.' });
  }

  const emailPattern = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
  const emails = body.match(emailPattern);
  if (emails) {
    const uniqueEmails = [...new Set(emails)].filter(e => !e.includes('example.com'));
    if (uniqueEmails.length > 0) {
      checks.push({ name: 'Email Disclosure', status: 'warn', severity: 'low', detail: `Found ${uniqueEmails.length} email address(es) in response`, recommendation: 'Remove exposed email addresses from client-facing output.' });
    }
  }

  if (body.toLowerCase().includes('sql syntax') || body.toLowerCase().includes('mysql_fetch') ||
      body.toLowerCase().includes('ora-') || body.toLowerCase().includes('postgresql')) {
    checks.push({ name: 'DB Error Disclosure', status: 'fail', severity: 'high', detail: 'Database error messages exposed', recommendation: 'Disable detailed error reporting in production.' });
  }

  if (body.includes('laravel_') || body.includes('symfony') || body.includes('wp-content')) {
    checks.push({ name: 'CMS Detection', status: 'info', severity: 'info', detail: 'Detected known CMS footprints' });
  }

  return checks;
}

async function checkCommonPaths(baseUrl: string): Promise<VulnCheck> {
  const exposed: string[] = [];
  const foundContent: string[] = [];

  const results = await Promise.allSettled(
    COMMON_PATHS.map(async (p) => {
      const fullUrl = baseUrl.replace(/\/+$/, '') + '/' + p;
      try {
        const res = await fetchUrl(fullUrl);
        if (res.status && res.status < 400) {
          exposed.push(p);
          if (res.body.length < 2000) foundContent.push(`${p}: ${res.body.slice(0, 200).trim()}`);
        }
      } catch { /* ignore */ }
    })
  );

  if (exposed.length === 0) {
    return { name: 'Sensitive Paths', status: 'pass', severity: 'info', detail: 'No common sensitive paths exposed' };
  }

  const criticalPaths = ['.env', '.git/config', 'config', 'backup', 'phpinfo.php'];
  const critical = exposed.filter(p => criticalPaths.includes(p));
  const severity: 'high' | 'medium' | 'low' = critical.length > 0 ? 'high' : exposed.length > 3 ? 'medium' : 'low';
  const detail = `Exposed: ${exposed.join(', ')}${foundContent.length > 0 ? ' — Content: ' + foundContent.join(' | ') : ''}`;

  return {
    name: 'Sensitive Paths',
    status: 'fail',
    severity,
    detail,
    recommendation: critical.length > 0
      ? 'Immediately secure exposed critical files (.env, .git, etc.)'
      : 'Review and restrict access to discovered paths.',
  };
}

async function testSQLInjection(baseUrl: string): Promise<VulnCheck> {
  const payloads = ["'", "''", "1' OR '1'='1", "1\" OR \"1\"=\"1", "' UNION SELECT 1--", "'; DROP TABLE users--"];
  const parsed = new URL(baseUrl);
  const testUrl = baseUrl + (parsed.search ? '&' : '?') + 'snsxtest=1';
  const testUrl2 = testUrl.replace(/=1$/, "=1'");

  for (const payload of payloads) {
    try {
      const testUrl = baseUrl + (baseUrl.includes('?') ? '&' : '?') + `test=${encodeURIComponent(payload)}`;
      const res = await fetchUrl(testUrl);
      const body = res.body.toLowerCase();
      if (body.includes('sql') || body.includes('mysql') || body.includes('syntax error') ||
          body.includes('ora-') || body.includes('unclosed quotation') || body.includes('odbc')) {
        return {
          name: 'SQL Injection',
          status: 'fail',
          severity: 'critical',
          detail: `Potential SQL injection detected with payload: ${payload}`,
          recommendation: 'Use parameterized queries / prepared statements immediately.',
        };
      }
    } catch { continue; }
  }

  return { name: 'SQL Injection', status: 'pass', severity: 'info', detail: 'No obvious SQL injection vectors detected' };
}

async function testXSS(baseUrl: string): Promise<VulnCheck> {
  const payload = '<script>alert("SNSX-TEST-XSS")</script>';
  try {
    const testUrl = baseUrl + (baseUrl.includes('?') ? '&' : '?') + `q=${encodeURIComponent(payload)}`;
    const res = await fetchUrl(testUrl);
    if (res.body.includes(payload)) {
      return {
        name: 'Cross-Site Scripting (XSS)',
        status: 'fail',
        severity: 'critical',
        detail: 'Reflected XSS detected — input is echoed unsanitized',
        recommendation: 'Escape all user input, use Content-Security-Policy, sanitize outputs.',
      };
    }
  } catch { /* ignore */ }
  return { name: 'Cross-Site Scripting (XSS)', status: 'pass', severity: 'info', detail: 'No obvious reflected XSS detected' };
}

async function testDirectoryTraversal(baseUrl: string): Promise<VulnCheck> {
  const payload = '../../../etc/passwd';
  try {
    const testUrl = baseUrl + (baseUrl.includes('?') ? '&' : '?') + `file=${encodeURIComponent(payload)}`;
    const res = await fetchUrl(testUrl);
    if (res.body.includes('root:') && res.body.includes(':0:0:')) {
      return {
        name: 'Directory Traversal',
        status: 'fail',
        severity: 'critical',
        detail: 'Directory traversal vulnerability detected — /etc/passwd accessible',
        recommendation: 'Validate and sanitize file path inputs, use a allowlist approach.',
      };
    }
  } catch { /* ignore */ }
  return { name: 'Directory Traversal', status: 'pass', severity: 'info', detail: 'No obvious path traversal detected' };
}

export async function scanUrl(targetUrl: string): Promise<VulnScanResult> {
  let normalizedUrl = targetUrl.trim();
  if (!normalizedUrl.startsWith('http://') && !normalizedUrl.startsWith('https://')) {
    normalizedUrl = 'https://' + normalizedUrl;
  }

  const allChecks: VulnCheck[] = [];

  let response: { status: number; headers: Record<string, string>; body: string } | null = null;
  try {
    response = await fetchUrl(normalizedUrl);
    allChecks.push({
      name: 'Server Response',
      status: 'pass',
      severity: 'info',
      detail: `HTTP ${response.status} — Server is reachable`,
    });
  } catch (err: any) {
    return {
      url: normalizedUrl,
      timestamp: Date.now(),
      score: 0,
      severity: 'high',
      checks: [{ name: 'Connection', status: 'fail', severity: 'high', detail: `Cannot reach server: ${err.message}`, recommendation: 'Verify the URL is correct and the server is running.' }],
      summary: `Unable to connect to ${normalizedUrl}`,
    };
  }

  allChecks.push(...checkHeaders(response));
  allChecks.push(await checkSSL(normalizedUrl));
  allChecks.push(...await checkVulnerabilities(normalizedUrl, response.body, response.headers));
  allChecks.push(await checkCommonPaths(normalizedUrl));
  allChecks.push(await testSQLInjection(normalizedUrl));
  allChecks.push(await testXSS(normalizedUrl));
  allChecks.push(await testDirectoryTraversal(normalizedUrl));

  const scores: Record<string, number> = { info: 0, low: 5, medium: 15, high: 30, critical: 50 };
  const totalScore = allChecks.reduce((acc, c) => acc + (c.status === 'fail' ? (scores[c.severity] || 0) : 0), 0);

  let overallSeverity: VulnScanResult['severity'] = 'safe';
  if (totalScore >= 100) overallSeverity = 'critical';
  else if (totalScore >= 50) overallSeverity = 'high';
  else if (totalScore >= 20) overallSeverity = 'medium';
  else if (totalScore >= 5) overallSeverity = 'low';

  const passCount = allChecks.filter(c => c.status === 'pass').length;
  const failCount = allChecks.filter(c => c.status === 'fail').length;
  const warnCount = allChecks.filter(c => c.status === 'warn').length;

  const summary = `Scanned ${normalizedUrl}: ${passCount} passed, ${warnCount} warnings, ${failCount} issues found (score: ${totalScore}/100)`;

  return {
    url: normalizedUrl,
    timestamp: Date.now(),
    score: Math.min(totalScore, 100),
    severity: overallSeverity,
    checks: allChecks,
    summary,
  };
}

export function generateReport(result: VulnScanResult): string {
  const lines: string[] = [];
  lines.push('╔══════════════════════════════════════════════╗');
  lines.push('║        SNSX VulnForge Security Report       ║');
  lines.push('╚══════════════════════════════════════════════╝');
  lines.push('');
  lines.push(`Target:     ${result.url}`);
  lines.push(`Timestamp:  ${new Date(result.timestamp).toISOString()}`);
  lines.push(`Score:      ${result.score}/100 — ${result.severity.toUpperCase()}`);
  lines.push(`Summary:    ${result.summary}`);
  lines.push('');
  lines.push('─'.repeat(60));
  lines.push('');

  const bySeverity: Record<string, VulnCheck[]> = { critical: [], high: [], medium: [], low: [], info: [] };
  for (const c of result.checks) {
    if (c.status === 'fail' || c.status === 'warn') {
      (bySeverity[c.severity] || bySeverity.info).push(c);
    }
  }

  for (const severity of ['critical', 'high', 'medium', 'low', 'info'] as const) {
    if (bySeverity[severity].length > 0) {
      lines.push(`  [${severity.toUpperCase()}] FINDINGS:`);
      for (const c of bySeverity[severity]) {
        lines.push(`    ${c.status === 'fail' ? '✗' : '⚠'} ${c.name}: ${c.detail}`);
        if (c.recommendation) lines.push(`      → Fix: ${c.recommendation}`);
      }
      lines.push('');
    }
  }

  lines.push('─'.repeat(60));
  lines.push('All checks:');
  for (const c of result.checks) {
    const icon = c.status === 'pass' ? '✓' : c.status === 'warn' ? '⚠' : c.status === 'fail' ? '✗' : 'i';
    lines.push(`  ${icon} ${c.name}: ${c.detail}`);
  }

  lines.push('');
  lines.push('Report generated by SNSX VulnForge v1.0');
  return lines.join('\n');
}
