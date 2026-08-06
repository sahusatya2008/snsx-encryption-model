import { URL } from 'url';

export interface CortexAnalysis {
  inputType: 'email' | 'url' | 'log' | 'code' | 'text';
  summary: string;
  severity: 'safe' | 'suspicious' | 'malicious' | 'informational';
  threats: CortexThreat[];
  score: number;
  recommendations: string[];
}

export interface CortexThreat {
  type: string;
  description: string;
  severity: 'info' | 'low' | 'medium' | 'high' | 'critical';
  evidence: string;
  category: string;
}

type InputType = 'email' | 'url' | 'log' | 'code' | 'text';

function detectInputType(input: string): InputType {
  const lines = input.split('\n').length;

  if (input.match(/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/m) ||
      (input.includes('From:') && input.includes('Subject:') && input.includes('To:'))) {
    return 'email';
  }

  if (input.match(/^https?:\/\//) || input.match(/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/)) {
    const hasHttp = input.includes('http://') || input.includes('https://');
    const isSingleLine = lines <= 3;
    if (hasHttp || isSingleLine) return 'url';
  }

  if (input.includes('ERROR') || input.includes('WARN') || input.includes('INFO') ||
      input.includes('traceback') || input.includes('at ') || input.includes('Exception') ||
      input.match(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/)) {
    return 'log';
  }

  if (input.includes('function ') || input.includes('def ') || input.includes('import ') ||
      input.includes('const ') || input.includes('let ') || input.includes('var ') ||
      input.includes('#include') || input.includes('public class') ||
      input.includes('SELECT ') || input.includes('<?php')) {
    return 'code';
  }

  return 'text';
}

function analyzeEmail(input: string): { threats: CortexThreat[]; summary: string; severity: CortexAnalysis['severity'] } {
  const threats: CortexThreat[] = [];
  const lower = input.toLowerCase();

  const urls = input.match(/https?:\/\/[^\s<>"']+/g) || [];
  for (const url of urls) {
    const urlLower = url.toLowerCase();
    const suspiciousPatterns = ['login', 'verify', 'confirm', 'account', 'update', 'secure',
      'signin', 'password', 'credential', 'bank', 'paypal', 'amazon', 'apple'];
    const redirectPatterns = ['redirect', 'url=', 'link=', 'goto=', 'return='];

    if (suspiciousPatterns.some(p => urlLower.includes(p)) && !urlLower.includes('//' + urlLower.split('/')[2]?.split('@')[0])) {
      threats.push({
        type: 'Suspicious URL', description: 'URL contains security-related keywords that may indicate phishing',
        severity: 'high', evidence: url, category: 'phishing',
      });
    }

    if (redirectPatterns.some(p => urlLower.includes(p))) {
      threats.push({
        type: 'Open Redirect', description: 'URL contains an open redirect parameter',
        severity: 'medium', evidence: url, category: 'phishing',
      });
    }

    const matches = urlLower.match(/https?:\/\/([^\/]+)/);
    if (matches) {
      const domain = matches[1];
      const knownGood = ['google.com', 'microsoft.com', 'apple.com', 'amazon.com', 'paypal.com',
        'facebook.com', 'twitter.com', 'linkedin.com', 'dropbox.com', 'github.com'];
      const isKnownDomain = knownGood.some(gd => domain === gd || domain.endsWith('.' + gd));
      if (!isKnownDomain && suspiciousPatterns.some(p => urlLower.includes(p))) {
        threats.push({
          type: 'Domain Mismatch', description: 'URL points to an unusual domain for the claimed service',
          severity: 'high', evidence: domain, category: 'phishing',
        });
      }
    }
  }

  if (lower.includes('urgent') && lower.includes('action required')) {
    threats.push({
      type: 'Urgency Pressure', description: 'Email uses urgency tactics to rush the recipient',
      severity: 'medium', evidence: 'Contains "urgent" and "action required"', category: 'social-engineering',
    });
  }

  const spoofedPhrases = ['dear customer', 'dear user', 'dear valued member', 'verify your account',
    'confirm your identity', 'unusual activity', 'security alert', 'account suspended', 'limited access'];
  for (const phrase of spoofedPhrases) {
    if (lower.includes(phrase)) {
      threats.push({
        type: 'Generic Greeting', description: `Email uses generic greeting "${phrase}" typical of phishing`,
        severity: 'medium', evidence: phrase, category: 'social-engineering',
      });
      break;
    }
  }

  const grammarErrors = input.match(/\b(we has|you was|they is|it don't|your [a-z]+ing)\b/gi);
  if (grammarErrors && grammarErrors.length > 0) {
    threats.push({
      type: 'Grammar Anomalies', description: 'Poor grammar/spelling often indicates phishing',
      severity: 'low', evidence: grammarErrors.slice(0, 3).join(', '), category: 'social-engineering',
    });
  }

  if (lower.includes('attachment') || lower.includes('invoice') || lower.includes('receipt') ||
      lower.includes('document') || lower.includes('fax') || lower.includes('scan')) {
    threats.push({
      type: 'Attachment Warning', description: 'Email mentions attachments — verify before opening',
      severity: 'low', evidence: 'Reference to attachments/invoices', category: 'malware',
    });
  }

  const summ = threats.length === 0 ? 'Email appears legitimate' :
    `Email analysis found ${threats.length} potential threat(s)`;
  const sev: CortexAnalysis['severity'] = threats.some(t => t.severity === 'high' || t.severity === 'critical') ? 'malicious' :
    threats.length > 0 ? 'suspicious' : 'safe';

  return { threats, summary: summ, severity: sev };
}

function analyzeURL(input: string): { threats: CortexThreat[]; summary: string; severity: CortexAnalysis['severity'] } {
  const threats: CortexThreat[] = [];
  const url = input.toLowerCase().trim();
  const parsed = url.match(/https?:\/\//) ? url : 'https://' + url;

  const urlObj = url.match(/https?:\/\/([^\/]+)/);
  const domain = urlObj ? urlObj[1] : url;

  const suspiciousTLDs = ['.tk', '.ml', '.ga', '.cf', '.gq', '.xyz', '.top', '.work', '.date', '.men',
    '.loan', '.download', '.review', '.party', '.racing', '.accountant', '.bid'];

  for (const tld of suspiciousTLDs) {
    if (domain.endsWith(tld)) {
      threats.push({
        type: 'Suspicious TLD', description: `Domain uses ${tld} TLD commonly used by malicious sites`,
        severity: 'high', evidence: domain, category: 'malicious-domain',
      });
      break;
    }
  }

  const ipMatch = url.match(/\b(\d{1,3}\.){3}\d{1,3}\b/);
  if (ipMatch) {
    threats.push({
      type: 'IP-based URL', description: 'URL uses raw IP instead of domain name (evasion tactic)',
      severity: 'high', evidence: ipMatch[0], category: 'evasion',
    });
  }

  const dashCount = (domain.match(/-/g) || []).length;
  if (dashCount >= 3) {
    threats.push({
      type: 'Excessive Hyphens', description: 'Unusual number of hyphens in domain (typosquatting pattern)',
      severity: 'medium', evidence: domain, category: 'typosquatting',
    });
  }

  const suspiciousKeywords = ['login', 'signin', 'verify', 'secure', 'account', 'confirm',
    'update', 'banking', 'password', 'credential', 'paypal', 'apple', 'amazon', 'google'];
  const matchedKeywords = suspiciousKeywords.filter(k => {
    const regex = new RegExp(`[.-]${k}[.-]|^${k}[.-]|[.-]${k}$`, 'i');
    return regex.test(domain);
  });
  if (matchedKeywords.length > 0) {
    threats.push({
      type: 'Brand Impersonation', description: `Domain contains keywords (${matchedKeywords.join(', ')}) suggesting brand impersonation`,
      severity: 'high', evidence: domain, category: 'phishing',
    });
  }

  const encodedChars = (url.match(/%[0-9a-f]{2}/gi) || []).length;
  if (encodedChars > 10) {
    threats.push({
      type: 'Heavy URL Encoding', description: 'Excessive URL encoding used to obfuscate the destination',
      severity: 'medium', evidence: `${encodedChars} encoded characters`, category: 'evasion',
    });
  }

  const pathSuspicious = ['/wp-admin', '/admin/', '/login.php', '/backup/', '/config/',
    '.env', 'phpinfo'];
  for (const p of pathSuspicious) {
    if (parsed.includes(p)) {
      threats.push({
        type: 'Sensitive Path', description: `URL targets sensitive path: ${p}`,
        severity: 'medium', evidence: p, category: 'attack-surface',
      });
      break;
    }
  }

  if (domain.length > 50) {
    threats.push({
      type: 'Long Domain', description: 'Domain is unusually long (obfuscation technique)',
      severity: 'low', evidence: `${domain.length} characters`, category: 'evasion',
    });
  }

  const summ = threats.filter(t => t.severity === 'high' || t.severity === 'critical').length > 0
    ? `⚠️ Suspicious URL detected: ${threats.length} threat(s) found`
    : threats.length > 0
    ? `URL has ${threats.length} minor concern(s)`
    : 'URL appears safe';
  const sev: CortexAnalysis['severity'] = threats.some(t => t.severity === 'critical') ? 'malicious' :
    threats.some(t => t.severity === 'high') ? 'suspicious' :
    threats.length > 0 ? 'suspicious' : 'safe';

  return { threats, summary: summ, severity: sev };
}

function analyzeLog(input: string): { threats: CortexThreat[]; summary: string; severity: CortexAnalysis['severity'] } {
  const threats: CortexThreat[] = [];
  const lines = input.split('\n');

  const errorCount = lines.filter(l => /error|exception|traceback|fatal|critical/i.test(l)).length;
  const warnCount = lines.filter(l => /warn(ing)?/i.test(l)).length;
  const failCount = lines.filter(l => /fail(ed|ure)?|denied|rejected|invalid/i.test(l)).length;

  const authFailures = lines.filter(l => /failed login|invalid (password|credential)|authentication failed|403|401/i.test(l)).length;
  if (authFailures > 3) {
    threats.push({
      type: 'Authentication Failures', description: `${authFailures}+ authentication failures detected — possible brute force attack`,
      severity: 'high', evidence: `${authFailures} auth failures`, category: 'auth-attack',
    });
  }

  const sqlErrors = lines.filter(l => /sql syntax|mysql_error|ora-\d+|postgresql.*error|unclosed quotation/i.test(l)).length;
  if (sqlErrors > 0) {
    threats.push({
      type: 'SQL Errors', description: `${sqlErrors} SQL error(s) — possible SQL injection attempt`,
      severity: 'high', evidence: `${sqlErrors} SQL errors`, category: 'injection',
    });
  }

  const ipAccess = lines.filter(l => /\b(\d{1,3}\.){3}\d{1,3}\b/.test(l)).length;
  const uniqueIPs = new Set(lines.map(l => { const m = l.match(/\b(\d{1,3}\.){3}\d{1,3}\b/); return m?.[0]; }).filter(Boolean));

  const pathTraversal = lines.filter(l => /\.\.\/|\.\.\\|%2e%2e%2f|%2e%2e\\/i.test(l)).length;
  if (pathTraversal > 0) {
    threats.push({
      type: 'Path Traversal Attempt', description: `${pathTraversal} path traversal attempt(s) detected`,
      severity: 'high', evidence: `${pathTraversal} traversal attempts`, category: 'web-attack',
    });
  }

  if (errorCount > 5) {
    threats.push({
      type: 'High Error Rate', description: `${errorCount} error(s) in log segment`,
      severity: 'medium', evidence: `${errorCount} errors`, category: 'system-health',
    });
  }

  const summ = threats.length === 0
    ? `Log analysis: ${errorCount} errors, ${warnCount} warnings, ${failCount} failures`
    : `${threats.length} issue(s) detected in log`;
  const sev: CortexAnalysis['severity'] = threats.some(t => t.severity === 'high' || t.severity === 'critical') ? 'malicious' :
    threats.length > 0 ? 'suspicious' : 'informational';

  return { threats, summary: summ, severity: sev };
}

function analyzeCode(input: string): { threats: CortexThreat[]; summary: string; severity: CortexAnalysis['severity'] } {
  const threats: CortexThreat[] = [];

  const dangerousPatterns: { pattern: RegExp; name: string; severity: CortexThreat['severity']; description: string }[] = [
    { pattern: /eval\s*\(/, name: 'eval() Usage', severity: 'critical', description: 'eval() executes arbitrary code — remote code execution risk' },
    { pattern: /exec\s*\(/, name: 'exec() Usage', severity: 'high', description: 'exec() can execute arbitrary system commands' },
    { pattern: /system\s*\(/, name: 'system() Call', severity: 'high', description: 'system() executes shell commands' },
    { pattern: /shell_exec/, name: 'shell_exec()', severity: 'high', description: 'shell_exec executes commands via shell' },
    { pattern: /innerHTML\s*=/, name: 'innerHTML Assignment', severity: 'high', description: 'Direct innerHTML assignment enables XSS' },
    { pattern: /document\.write\s*\(/, name: 'document.write()', severity: 'medium', description: 'document.write() can introduce XSS' },
    { pattern: /SQL\s*=\s*["'].*\+/, name: 'String Concatenation in SQL', severity: 'critical', description: 'SQL query string concatenation enables SQL injection' },
    { pattern: /passwd|password|secret|api[_-]?key/i, name: 'Hardcoded Credentials', severity: 'critical', description: 'Possible hardcoded credentials in source code' },
    { pattern: /SELECT\s+.*\bFROM\b/i, name: 'Raw SQL Query', severity: 'high', description: 'Raw SQL in code — use parameterized queries' },
    { pattern: /new\s+Buffer\s*\(\s*[^)]+\)/, name: 'Unsafe Buffer', severity: 'medium', description: 'Buffer with non-Buffer argument can be unsafe' },
    { pattern: /\.toString\(\s*\)/, name: 'Potential XSS via toString', severity: 'low', description: 'Unsafe string conversion may enable XSS' },
  ];

  for (const { pattern, name, severity, description } of dangerousPatterns) {
    if (pattern.test(input)) {
      threats.push({
        type: name,
        description,
        severity,
        evidence: `Matched pattern: ${pattern.source}`,
        category: 'code-vulnerability',
      });
    }
  }

  if (!/<meta[^>]*charset/i.test(input) && !/<meta[^>]*http-equiv/i.test(input) &&
      input.includes('<html') && input.includes('<head')) {
    threats.push({
      type: 'Missing CSP/Charset', description: 'HTML document missing charset or CSP meta tags',
      severity: 'medium', evidence: 'No Content-Security-Policy or charset declarations', category: 'code-quality',
    });
  }

  const hasUnvalidatedInput = input.match(/req\.(query|body|params)/) && !input.match(/validator|sanitize|escape|DOMPurify|helmet/);
  if (hasUnvalidatedInput) {
    threats.push({
      type: 'Unvalidated Input', description: 'Request parameters used without validation/sanitization',
      severity: 'high', evidence: 'req.query/body/params without sanitization', category: 'code-vulnerability',
    });
  }

  const summ = threats.length === 0
    ? 'No obvious security vulnerabilities detected in code'
    : `Code analysis found ${threats.length} potential security issue(s)`;
  const sev: CortexAnalysis['severity'] = threats.some(t => t.severity === 'critical') ? 'malicious' :
    threats.some(t => t.severity === 'high') ? 'suspicious' : 'informational';

  return { threats, summary: summ, severity: sev };
}

function analyzeText(input: string): { threats: CortexThreat[]; summary: string; severity: CortexAnalysis['severity'] } {
  const threats: CortexThreat[] = [];
  const lower = input.toLowerCase();

  const pwPatterns = /(password|passwd|pwd|secret)\s*[:=]\s*\S+/gi;
  const pwMatches = input.match(pwPatterns);
  if (pwMatches) {
    threats.push({
      type: 'Credential Exposure', description: 'Possible password/secret exposed in text',
      severity: 'critical', evidence: pwMatches.slice(0, 2).join(', '), category: 'data-leak',
    });
  }

  const apiKeyPatterns = /(?:api[_-]?key|apikey|token|bearer)\s*[:=]\s*['"]?[A-Za-z0-9_-]{16,}/gi;
  const keyMatches = input.match(apiKeyPatterns);
  if (keyMatches) {
    threats.push({
      type: 'API Key Leak', description: 'API key or token may be exposed',
      severity: 'critical', evidence: keyMatches.slice(0, 2).join(', '), category: 'data-leak',
    });
  }

  const ccPattern = /\b(?:\d{4}[-\s]?){3}\d{4}\b/g;
  const ccMatches = input.match(ccPattern);
  if (ccMatches) {
    threats.push({
      type: 'Credit Card Number', description: 'Possible credit card number detected',
      severity: 'critical', evidence: ccMatches[0].replace(/\d(?=\d{4})/g, '*'), category: 'pii-leak',
    });
  }

  const ssnPattern = /\b\d{3}-\d{2}-\d{4}\b/g;
  const ssnMatches = input.match(ssnPattern);
  if (ssnMatches) {
    threats.push({
      type: 'Social Security Number', description: 'Possible SSN detected',
      severity: 'critical', evidence: '***-**-****', category: 'pii-leak',
    });
  }

  const ipPattern = /\b(\d{1,3}\.){3}\d{1,3}\b/g;
  const ipMatches = input.match(ipPattern);
  if (ipMatches) {
    const privateIPs = ipMatches.filter(ip => ip.startsWith('10.') || ip.startsWith('192.168.') ||
      (ip.startsWith('172.') && parseInt(ip.split('.')[1]) >= 16 && parseInt(ip.split('.')[1]) <= 31));
    if (privateIPs.length > 0) {
      threats.push({
        type: 'IP Address Disclosure', description: 'Private/internal IP addresses exposed',
        severity: 'high', evidence: privateIPs[0], category: 'network-leak',
      });
    }
  }

  const urlCount = (input.match(/https?:\/\/[^\s<>"']+/g) || []).length;
  if (urlCount > 5) {
    threats.push({
      type: 'Multiple URLs', description: `Text contains ${urlCount} URLs — verify all are legitimate`,
      severity: 'info', evidence: `${urlCount} URLs found`, category: 'general',
    });
  }

  const summ = threats.length === 0 ? 'No sensitive data or threats detected in text' :
    `Warning: ${threats.length} potential data leak(s) detected`;
  const sev: CortexAnalysis['severity'] = threats.some(t => t.severity === 'critical') ? 'malicious' :
    threats.some(t => t.severity === 'high') ? 'suspicious' : 'informational';

  return { threats, summary: summ, severity: sev };
}

export function analyze(input: string): CortexAnalysis {
  const inputType = detectInputType(input);

  let result: { threats: CortexThreat[]; summary: string; severity: CortexAnalysis['severity'] };

  switch (inputType) {
    case 'email':
      result = analyzeEmail(input);
      break;
    case 'url':
      result = analyzeURL(input);
      break;
    case 'log':
      result = analyzeLog(input);
      break;
    case 'code':
      result = analyzeCode(input);
      break;
    default:
      result = analyzeText(input);
      break;
  }

  const scoreMap: Record<string, number> = { info: 0, low: 10, medium: 25, high: 50, critical: 80 };
  const score = result.threats.reduce((acc, t) => {
    const maxSev = t.severity === 'critical' ? 80 : t.severity === 'high' ? 50 : t.severity === 'medium' ? 25 : t.severity === 'low' ? 10 : 0;
    return acc + maxSev;
  }, 0);

  const recommendations: string[] = [];
  if (result.severity === 'malicious' || result.severity === 'suspicious') {
    recommendations.push('Do not interact with any links or attachments in this content.');
    recommendations.push('Report this to your security team if found in a work context.');
    if (inputType === 'email') {
      recommendations.push('Mark the email as phishing in your email client.');
      recommendations.push('Check the full email headers to verify the origin.');
    }
    if (inputType === 'code') {
      recommendations.push('Review and fix identified vulnerabilities before deploying.');
      recommendations.push('Use static analysis tools (SAST) for comprehensive scanning.');
    }
    if (inputType === 'url') {
      recommendations.push('Do not visit this URL unless you are absolutely sure of its legitimacy.');
    }
  } else {
    recommendations.push('No immediate action required.');
  }

  const typeLabels: Record<InputType, string> = {
    email: 'Email Security Analysis',
    url: 'URL Security Analysis',
    log: 'Log File Analysis',
    code: 'Source Code Security Review',
    text: 'Text Security Analysis',
  };

  return {
    inputType,
    summary: `[${typeLabels[inputType]}] ${result.summary}`,
    severity: result.severity,
    threats: result.threats,
    score: Math.min(score, 100),
    recommendations,
  };
}
