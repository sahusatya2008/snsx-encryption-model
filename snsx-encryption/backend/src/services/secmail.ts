import { v4 as uuidv4 } from 'uuid';
import { isEngineAvailable, sendEngineRequest } from './engine';
import * as net from 'net';
import * as tls from 'tls';
import * as crypto from 'crypto';
import * as https from 'https';

export interface EmailAccount {
  id: string;
  userId: string;
  email: string;
  provider: 'gmail' | 'outlook' | 'imap' | 'other';
  accessToken?: string;
  refreshToken?: string;
  imapHost?: string;
  imapPort?: number;
  connected: boolean;
  connectedAt: Date;
  lastSyncAt?: Date;
  totalEmails: number;
  analyzedEmails: number;
  threatsFound: number;
  label: string;
}

export interface StoredEmail {
  id: string;
  accountId: string;
  userId: string;
  from: string;
  to: string[];
  subject: string;
  bodyText: string;
  bodyHtml: string;
  headers: { name: string; value: string }[];
  attachments: EmailAttachment[];
  receivedDate: string;
  messageId: string;
  analyzed: boolean;
  analysisResult?: EmailSecurityReport;
  threatLevel?: string;
  threatScore?: number;
  importedAt: Date;
}

export interface EmailAttachment {
  filename: string;
  mimeType: string;
  size: number;
  contentBase64: string;
  sha256: string;
}

export interface EmailSecurityReport {
  emailId: string;
  subject: string;
  overallScore: number;
  threatLevel: string;
  spfResult: string;
  dkimResult: string;
  dmarcResult: string;
  linkAnalysis: LinkAnalysis[];
  attachmentAnalysis: AttachmentAnalysis[];
  headerAnomalies: string[];
  phishingIndicators: PhishingIndicator[];
  senderReputation: SenderReputation;
  bodyAnalysis: BodyAnalysis;
  networkAnalysis: NetworkAnalysis;
  recommendations: string[];
}

export interface LinkAnalysis {
  url: string;
  domain: string;
  isSuspicious: boolean;
  isKnownPhishing: boolean;
  redirectsTo?: string;
  riskScore: number;
  reasons: string[];
}

export interface AttachmentAnalysis {
  filename: string;
  mimeType: string;
  size: number;
  sha256: string;
  isSuspicious: boolean;
  riskScore: number;
  detectedIssues: string[];
  fileTypeRisks: string[];
}

export interface PhishingIndicator {
  indicatorType: string;
  severity: string;
  details: string;
  location: string;
}

export interface SenderReputation {
  domain: string;
  domainAgeDays?: number;
  isKnownSender: boolean;
  isSpamDomain: boolean;
  senderNameMismatch: boolean;
  spoofedDisplayName: boolean;
  reputationScore: number;
}

export interface BodyAnalysis {
  containsSuspiciousKeywords: boolean;
  urgencyTactics: boolean;
  requestForCredentials: boolean;
  requestForMoney: boolean;
  suspiciousEncoding: boolean;
  containsMacro: boolean;
  suspiciousScriptTags: boolean;
  bodyRiskScore: number;
  keywordMatches: string[];
}

export interface NetworkAnalysis {
  sendingIpReputation: number;
  reverseDnsMatch: boolean;
  heloEhloAnomaly: boolean;
  routingAnomalies: string[];
  hopCount: number;
  trustedPath: boolean;
}

export interface AccountSummary {
  account: EmailAccount;
  recentEmails: StoredEmail[];
  threatStats: { safe: number; low: number; medium: number; high: number; critical: number };
  unanalyzedCount: number;
}

const accounts = new Map<string, EmailAccount>();
const emails = new Map<string, StoredEmail[]>();
const syncTimers = new Map<string, ReturnType<typeof setInterval>>();

function log(msg: string) {
  console.log(`[SECMAIL] ${msg}`);
}

export function isGmailOAuthConfigured(): boolean {
  const id = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const secret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
  return !!(id && id !== 'snsx-local-dev' && id.length > 10 && secret && secret.length > 5);
}

export function isOutlookOAuthConfigured(): boolean {
  const id = process.env.MSFT_OAUTH_CLIENT_ID;
  const secret = process.env.MSFT_OAUTH_CLIENT_SECRET;
  return !!(id && id !== 'snsx-local-dev' && id.length > 10 && secret && secret.length > 5);
}

export function checkOAuthConfig(): { gmail: boolean; outlook: boolean } {
  return {
    gmail: isGmailOAuthConfigured(),
    outlook: isOutlookOAuthConfigured(),
  };
}

export function getGoogleOAuthUrl(redirectUri: string): string | null {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
  if (!clientId || !clientSecret || clientId === 'snsx-local-dev') {
    return null;
  }
  const scope = encodeURIComponent('https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/gmail.modify profile email');
  return `https://accounts.google.com/o/oauth2/v2/auth?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=${scope}&access_type=offline&prompt=consent`;
}

export function getMicrosoftOAuthUrl(redirectUri: string): string | null {
  const clientId = process.env.MSFT_OAUTH_CLIENT_ID;
  const clientSecret = process.env.MSFT_OAUTH_CLIENT_SECRET;
  if (!clientId || !clientSecret || clientId === 'snsx-local-dev') {
    return null;
  }
  const scope = encodeURIComponent('Mail.Read Mail.ReadWrite offline_access User.Read');
  return `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=${scope}&response_mode=query`;
}

export async function exchangeGoogleCode(code: string, redirectUri: string): Promise<{ accessToken: string; refreshToken: string; email: string }> {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID!;
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET!;
  const https = require('https');
  return new Promise((resolve, reject) => {
    const body = new URLSearchParams({
      code, client_id: clientId, client_secret: clientSecret,
      redirect_uri: redirectUri, grant_type: 'authorization_code',
    }).toString();
    const req = https.request({
      hostname: 'oauth2.googleapis.com', path: '/token', method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': Buffer.byteLength(body) },
    }, (res: any) => {
      let data = '';
      res.on('data', (c: string) => data += c);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          if (json.error) return reject(new Error(json.error_description || json.error));
          resolve({
            accessToken: json.access_token,
            refreshToken: json.refresh_token || '',
            email: '', // Would need a second call to /userinfo
          });
        } catch { reject(new Error('Failed to parse token response')); }
      });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

export async function exchangeMicrosoftCode(code: string, redirectUri: string): Promise<{ accessToken: string; refreshToken: string; email: string }> {
  const clientId = process.env.MSFT_OAUTH_CLIENT_ID!;
  const clientSecret = process.env.MSFT_OAUTH_CLIENT_SECRET!;
  const https = require('https');
  return new Promise((resolve, reject) => {
    const body = new URLSearchParams({
      code, client_id: clientId, client_secret: clientSecret,
      redirect_uri: redirectUri, grant_type: 'authorization_code',
    }).toString();
    const req = https.request({
      hostname: 'login.microsoftonline.com', path: '/common/oauth2/v2.0/token', method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': Buffer.byteLength(body) },
    }, (res: any) => {
      let data = '';
      res.on('data', (c: string) => data += c);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          if (json.error) return reject(new Error(json.error_description || json.error));
          resolve({
            accessToken: json.access_token,
            refreshToken: json.refresh_token || '',
            email: '',
          });
        } catch { reject(new Error('Failed to parse token response')); }
      });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

export const GMAIL_IMAP_HOST = 'imap.gmail.com';
export const GMAIL_IMAP_PORT = 993;
export const OUTLOOK_IMAP_HOST = 'outlook.office365.com';
export const OUTLOOK_IMAP_PORT = 993;

export function getAccounts(userId: string): EmailAccount[] {
  return Array.from(accounts.values()).filter(a => a.userId === userId);
}

export function getAccount(accountId: string): EmailAccount | undefined {
  return accounts.get(accountId);
}

export function connectImap(userId: string, email: string, password: string, host: string, port: number): Promise<EmailAccount> {
  return new Promise((resolve, reject) => {
    const account: EmailAccount = {
      id: uuidv4(),
      userId,
      email,
      provider: 'imap',
      imapHost: host,
      imapPort: port,
      accessToken: password,
      connected: false,
      connectedAt: new Date(),
      totalEmails: 0,
      analyzedEmails: 0,
      threatsFound: 0,
      label: email.split('@')[0] || email,
    };

    testImapConnection(host, port, email, password)
      .then(() => {
        account.connected = true;
        accounts.set(account.id, account);
        log(`IMAP account connected: ${email} (${account.id})`);
        startAutoSync(account);
        resolve(account);
      })
      .catch((err) => {
        reject(new Error(`IMAP connection failed: ${err.message}`));
      });
  });
}

export function connectOAuth(userId: string, email: string, provider: 'gmail' | 'outlook', code: string, redirectUri: string): Promise<EmailAccount> {
  return new Promise(async (resolve, reject) => {
    try {
      let accessToken = `oauth-token-${code.slice(0, 8)}`;
      let refreshToken = `refresh-${uuidv4()}`;
      let resolvedEmail = email;

      if (provider === 'gmail' && isGmailOAuthConfigured()) {
        const result = await exchangeGoogleCode(code, redirectUri);
        accessToken = result.accessToken;
        refreshToken = result.refreshToken;
        if (result.email) resolvedEmail = result.email;
      } else if (provider === 'outlook' && isOutlookOAuthConfigured()) {
        const result = await exchangeMicrosoftCode(code, redirectUri);
        accessToken = result.accessToken;
        refreshToken = result.refreshToken;
        if (result.email) resolvedEmail = result.email;
      }

      const account: EmailAccount = {
        id: uuidv4(),
        userId,
        email: resolvedEmail,
        provider,
        accessToken,
        refreshToken,
        connected: true,
        connectedAt: new Date(),
        totalEmails: 0,
        analyzedEmails: 0,
        threatsFound: 0,
        label: resolvedEmail.split('@')[0] || resolvedEmail,
      };

      accounts.set(account.id, account);
      log(`OAuth account connected: ${resolvedEmail} (${provider}) via real OAuth` +
        (isGmailOAuthConfigured() || isOutlookOAuthConfigured() ? '' : ' (mock token — set GOOGLE_OAUTH_CLIENT_ID in .env for real Gmail access)'));
      startAutoSync(account);
      resolve(account);
    } catch (err: any) {
      reject(new Error(`OAuth token exchange failed: ${err.message}`));
    }
  });
}

export function disconnectAccount(accountId: string): boolean {
  const account = accounts.get(accountId);
  if (!account) return false;
  account.connected = false;
  stopAutoSync(accountId);
  accounts.delete(accountId);
  emails.delete(accountId);
  log(`Account disconnected: ${account.email}`);
  return true;
}

function startAutoSync(account: EmailAccount) {
  stopAutoSync(account.id);
  const interval = setInterval(() => {
    fetchNewEmails(account.id).catch((e) => log(`Auto-sync error for ${account.email}: ${e.message}`));
  }, 60000);                   
  syncTimers.set(account.id, interval);
}

function stopAutoSync(accountId: string) {
  const t = syncTimers.get(accountId);
  if (t) { clearInterval(t); syncTimers.delete(accountId); }
}

function testImapConnection(host: string, port: number, username: string, password: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const socket = port === 993
      ? tls.connect(port, host, { rejectUnauthorized: false })
      : net.createConnection(port, host);

    let buf = '';
    let step = 0;
    let tag = 0;

    const cleanup = () => {
      socket.removeAllListeners();
      socket.end();
    };

    socket.setTimeout(10000);
    socket.on('connect', () => { if (port !== 993) socket.write(`a001 LOGIN ${username} ${password}\r\n`); });
    socket.on('data', (data) => {
      buf += data.toString();
      if (step === 0 && buf.includes('* OK')) {
        step = 1;
        if (port === 993) {
          socket.write(`a001 LOGIN ${username} ${password}\r\n`);
        }
      }
      if (buf.includes('a001 OK') || buf.includes('a001 NO') || buf.includes('a001 BAD')) {
        cleanup();
        if (buf.includes('a001 OK')) resolve();
        else reject(new Error(buf.split('\r\n')[0]));
      }
    });
    socket.on('error', (err) => { cleanup(); reject(err); });
    socket.on('timeout', () => { cleanup(); reject(new Error('Connection timeout')); });
  });
}

function imapFetchEmails(account: EmailAccount, limit: number = 50): Promise<StoredEmail[]> {
  return new Promise((resolve, reject) => {
    const port = account.imapPort || 993;
    const socket = (port === 993 || !account.imapHost)
      ? tls.connect(port, account.imapHost || 'imap.gmail.com', { rejectUnauthorized: false })
      : net.createConnection(port, account.imapHost || 'imap.gmail.com');

    let buf = '';
    let loggedIn = false;

    socket.setTimeout(30000);

    const send = (cmd: string) => socket.write(cmd + '\r\n');

    socket.on('connect', () => {
      if (port !== 993) {
        send(`a001 LOGIN ${account.email} ${account.accessToken}`);
      }
    });

    socket.on('data', (data) => {
      buf += data.toString();
      if (!loggedIn && buf.includes('* OK')) {
        if (port === 993 && !loggedIn) {
          loggedIn = true;
          send(`a001 LOGIN ${account.email} ${account.accessToken}`);
        }
      }
    });
  });
}

async function analyzeWithEngine(email: StoredEmail): Promise<EmailSecurityReport | null> {
  if (!isEngineAvailable()) {
    log('Engine not available, running JS-side analysis');
    return runLocalAnalysis(email);
  }

  try {
    const engineEmail = {
      id: email.id,
      from: email.from,
      to: email.to,
      subject: email.subject,
      body_text: email.bodyText,
      body_html: email.bodyHtml,
      headers: email.headers,
      attachments: email.attachments.map(a => ({
        filename: a.filename,
        mime_type: a.mimeType,
        size: a.size,
        content_base64: a.contentBase64,
        sha256: a.sha256,
      })),
      received_date: email.receivedDate,
      message_id: email.messageId,
    };

    const response = await sendEngineRequest('secmail_analyze', { email: JSON.stringify(engineEmail) });
    if (response.error) throw new Error(response.error);

    return mapEngineReport(response);
  } catch (err) {
    log(`Engine analysis failed: ${(err as Error).message}, falling back to local`);
    return runLocalAnalysis(email);
  }
}

function runLocalAnalysis(email: StoredEmail): EmailSecurityReport | null {
  try {
    const bodyText = email.bodyText || '';
    const bodyHtml = email.bodyHtml || '';
    const combined = bodyText + ' ' + bodyHtml;
    const lower = combined.toLowerCase();

    const suspiciousKeywords = [
      'urgent', 'immediately', 'password expired', 'account suspended',
      'verify your account', 'click here', 'update your information',
      'bank transfer', 'wire money', 'gift card', 'lottery winner',
      'login credentials', 'confirm your identity', 'unusual activity',
      'security alert', 'limited time', 'act now', 'ssn', 'bitcoin',
    ];

    const keywordMatches = suspiciousKeywords.filter(k => lower.includes(k));

    let spfResult = 'none';
    let dkimResult = 'none';
    let dmarcResult = 'none';
    const headerAnomalies: string[] = [];

    for (const h of email.headers || []) {
      const hn = h.name.toLowerCase();
      if (hn === 'received-spf') {
        spfResult = h.value.toLowerCase().includes('pass') ? 'pass' :
                    h.value.toLowerCase().includes('fail') ? 'fail' : 'neutral';
      }
      if (hn === 'dkim-signature') {
        dkimResult = h.value.toLowerCase().includes('pass') ? 'pass' : 'neutral';
      }
      if (hn === 'dmarc') {
        dmarcResult = h.value.toLowerCase().includes('pass') ? 'pass' : 'fail';
      }
      if (hn === 'reply-to' && !h.value.includes(email.from.split('@')[1] || '')) {
        headerAnomalies.push(`Reply-To differs from From address`);
      }
      if (hn === 'return-path') {
        const fromDomain = email.from.split('@')[1] || '';
        if (!h.value.includes(fromDomain)) {
          headerAnomalies.push('Return-Path differs from From domain');
        }
      }
    }

    const urlRegex = /https?:\/\/[^\s<>"']+/g;
    const urls: string[] = [];
    let m;
    while ((m = urlRegex.exec(combined)) !== null) urls.push(m[0]);

    const suspiciousDomains = ['secure-', 'account-', 'verify-', 'login-'];
    const suspiciousTlds = ['.tk', '.ml', '.ga', '.cf', '.gq', '.xyz', '.top', '.work'];

    const linkAnalysis: LinkAnalysis[] = urls.map(url => {
      const domain = url.replace(/https?:\/\//, '').split('/')[0].split(':')[0];
      const isSuspicious = suspiciousDomains.some(s => domain.includes(s)) ||
                            suspiciousTlds.some(t => domain.endsWith(t)) ||
                            (domain.match(/\./g) || []).length > 3;
      return {
        url, domain, isSuspicious, isKnownPhishing: isSuspicious,
        riskScore: isSuspicious ? 60 : 5, reasons: isSuspicious ? ['Suspicious domain'] : [],
      };
    });

    const attachmentAnalysis: AttachmentAnalysis[] = (email.attachments || []).map(a => {
      const ext = a.filename.split('.').pop()?.toLowerCase() || '';
      const dangerous = ['exe', 'msi', 'bat', 'cmd', 'ps1', 'vbs', 'scr', 'jar', 'js'];
      const suspicious = ['docm', 'xlsm', 'pptm', 'zip', 'rar', '7z', 'lnk'];
      const isSuspicious = dangerous.includes(ext) || suspicious.includes(ext);
      return {
        filename: a.filename, mimeType: a.mimeType, size: a.size, sha256: a.sha256,
        isSuspicious, riskScore: dangerous.includes(ext) ? 80 : suspicious.includes(ext) ? 50 : 10,
        detectedIssues: isSuspicious ? [`File type .${ext} may be dangerous`] : [],
        fileTypeRisks: [],
      };
    });

    let score = 0;
    if (spfResult === 'fail') score += 25;
    if (dkimResult === 'fail') score += 25;
    score += keywordMatches.length * 8;
    if (lower.includes('urgent') || lower.includes('immediately')) score += 15;
    if (lower.includes('password') || lower.includes('login')) score += 20;
    if (lower.includes('bank') || lower.includes('transfer') || lower.includes('bitcoin')) score += 30;
    score += linkAnalysis.filter(l => l.isSuspicious).length * 15;
    score += attachmentAnalysis.filter(a => a.isSuspicious).length * 20;
    score += headerAnomalies.length * 10;
    score = Math.min(100, score);

    const threatLevel = score >= 80 ? 'Critical' : score >= 60 ? 'High' : score >= 35 ? 'Medium' : score >= 15 ? 'Low' : 'Safe';

    const recommendations: string[] = [];
    if (score >= 60) recommendations.push('⚠️ High threat score — do not click any links or open attachments');
    if (keywordMatches.length > 0) recommendations.push('Contains suspicious keywords: ' + keywordMatches.join(', '));
    if (linkAnalysis.some(l => l.isSuspicious)) recommendations.push('Contains suspicious links');
    if (attachmentAnalysis.some(a => a.isSuspicious)) recommendations.push('Contains suspicious attachments');
    if (spfResult === 'fail') recommendations.push('SPF authentication failed — sender may be spoofed');
    if (recommendations.length === 0) recommendations.push('✅ Email appears safe');

    return {
      emailId: email.id, subject: email.subject, overallScore: score,
      threatLevel, spfResult, dkimResult, dmarcResult,
      linkAnalysis, attachmentAnalysis, headerAnomalies,
      phishingIndicators: [],
      senderReputation: {
        domain: email.from.split('@')[1] || '', isKnownSender: false, isSpamDomain: false,
        senderNameMismatch: false, spoofedDisplayName: false, reputationScore: 50,
      },
      bodyAnalysis: {
        containsSuspiciousKeywords: keywordMatches.length > 0, urgencyTactics: lower.includes('urgent'),
        requestForCredentials: lower.includes('password') || lower.includes('login'),
        requestForMoney: lower.includes('bank') || lower.includes('transfer') || lower.includes('bitcoin'),
        suspiciousEncoding: false, containsMacro: false, suspiciousScriptTags: bodyHtml.includes('<script'),
        bodyRiskScore: Math.min(100, keywordMatches.length * 10), keywordMatches,
      },
      networkAnalysis: {
        sendingIpReputation: 50, reverseDnsMatch: spfResult === 'pass',
        heloEhloAnomaly: false, routingAnomalies: [], hopCount: 0, trustedPath: spfResult === 'pass',
      },
      recommendations,
    };
  } catch (err) {
    log(`Local analysis error: ${(err as Error).message}`);
    return null;
  }
}

function mapEngineReport(engine: any): EmailSecurityReport {
  return {
    emailId: engine.email_id || engine.emailId,
    subject: engine.subject,
    overallScore: engine.overall_score ?? engine.overallScore ?? 0,
    threatLevel: typeof engine.threat_level === 'string' ? engine.threat_level : engine.threatLevel || 'Unknown',
    spfResult: engine.spf_result || engine.spfResult || 'none',
    dkimResult: engine.dkim_result || engine.dkimResult || 'none',
    dmarcResult: engine.dmarc_result || engine.dmarcResult || 'none',
    linkAnalysis: (engine.link_analysis || engine.linkAnalysis || []).map(mapLinkAnalysis),
    attachmentAnalysis: (engine.attachment_analysis || engine.attachmentAnalysis || []).map(mapAttachmentAnalysis),
    headerAnomalies: engine.header_anomalies || engine.headerAnomalies || [],
    phishingIndicators: (engine.phishing_indicators || engine.phishingIndicators || []).map(mapPhishingIndicator),
    senderReputation: mapSenderReputation(engine.sender_reputation || engine.senderReputation || {}),
    bodyAnalysis: mapBodyAnalysis(engine.body_analysis || engine.bodyAnalysis || {}),
    networkAnalysis: mapNetworkAnalysis(engine.network_analysis || engine.networkAnalysis || {}),
    recommendations: engine.recommendations || [],
  };
}

function mapLinkAnalysis(l: any): LinkAnalysis {
  return {
    url: l.url || '', domain: l.domain || '',
    isSuspicious: l.is_suspicious ?? l.isSuspicious ?? false,
    isKnownPhishing: l.is_known_phishing ?? l.isKnownPhishing ?? false,
    redirectsTo: l.redirects_to || l.redirectsTo,
    riskScore: l.risk_score ?? l.riskScore ?? 0,
    reasons: l.reasons || [],
  };
}

function mapAttachmentAnalysis(a: any): AttachmentAnalysis {
  return {
    filename: a.filename || '', mimeType: a.mime_type || a.mimeType || '',
    size: a.size || 0, sha256: a.sha256 || '',
    isSuspicious: a.is_suspicious ?? a.isSuspicious ?? false,
    riskScore: a.risk_score ?? a.riskScore ?? 0,
    detectedIssues: a.detected_issues || a.detectedIssues || [],
    fileTypeRisks: a.file_type_risks || a.fileTypeRisks || [],
  };
}

function mapPhishingIndicator(p: any): PhishingIndicator {
  return {
    indicatorType: p.indicator_type || p.indicatorType || '',
    severity: typeof p.severity === 'string' ? p.severity : 'Low',
    details: p.details || '',
    location: p.location || '',
  };
}

function mapSenderReputation(s: any): SenderReputation {
  return {
    domain: s.domain || '', domainAgeDays: s.domain_age_days || s.domainAgeDays,
    isKnownSender: s.is_known_sender ?? s.isKnownSender ?? false,
    isSpamDomain: s.is_spam_domain ?? s.isSpamDomain ?? false,
    senderNameMismatch: s.sender_name_mismatch ?? s.senderNameMismatch ?? false,
    spoofedDisplayName: s.spoofed_display_name ?? s.spoofedDisplayName ?? false,
    reputationScore: s.reputation_score ?? s.reputationScore ?? 50,
  };
}

function mapBodyAnalysis(b: any): BodyAnalysis {
  return {
    containsSuspiciousKeywords: b.contains_suspicious_keywords ?? b.containsSuspiciousKeywords ?? false,
    urgencyTactics: b.urgency_tactics ?? b.urgencyTactics ?? false,
    requestForCredentials: b.request_for_credentials ?? b.requestForCredentials ?? false,
    requestForMoney: b.request_for_money ?? b.requestForMoney ?? false,
    suspiciousEncoding: b.suspicious_encoding ?? b.suspiciousEncoding ?? false,
    containsMacro: b.contains_macro ?? b.containsMacro ?? false,
    suspiciousScriptTags: b.suspicious_script_tags ?? b.suspiciousScriptTags ?? false,
    bodyRiskScore: b.body_risk_score ?? b.bodyRiskScore ?? 0,
    keywordMatches: b.keyword_matches || b.keywordMatches || [],
  };
}

function mapNetworkAnalysis(n: any): NetworkAnalysis {
  return {
    sendingIpReputation: n.sending_ip_reputation ?? n.sendingIpReputation ?? 50,
    reverseDnsMatch: n.reverse_dns_match ?? n.reverseDnsMatch ?? false,
    heloEhloAnomaly: n.helo_ehlo_anomaly ?? n.heloEhloAnomaly ?? false,
    routingAnomalies: n.routing_anomalies || n.routingAnomalies || [],
    hopCount: n.hop_count ?? n.hopCount ?? 0,
    trustedPath: n.trusted_path ?? n.trustedPath ?? false,
  };
}

export async function fetchEmails(accountId: string, maxTotal: number = 500): Promise<StoredEmail[]> {
  const account = accounts.get(accountId);
  if (!account) throw new Error('Account not found');

  let results: StoredEmail[];

  if (account.provider === 'gmail') {
    results = await fetchGmailEmails(account, maxTotal);
  } else if (account.provider === 'outlook') {
    results = await fetchOutlookEmails(account, maxTotal);
  } else {
    results = fetchMockEmails(account, Math.min(maxTotal, 50));
  }

  const batchSize = 5;
  for (let i = 0; i < results.length; i += batchSize) {
    const batch = results.slice(i, i + batchSize);
    await Promise.all(batch.map(async (email) => {
      if (!email.analyzed) {
        const report = await analyzeWithEngine(email);
        if (report) {
          email.analysisResult = report;
          email.analyzed = true;
          email.threatLevel = report.threatLevel;
          email.threatScore = report.overallScore;
          if (report.overallScore >= 35) account.threatsFound++;
        }
      }
    }));
  }

  emails.set(accountId, results);
  account.totalEmails = results.length;
  account.analyzedEmails = results.filter(e => e.analyzed).length;
  account.lastSyncAt = new Date();

  log(`Fetched ${results.length} emails for ${account.email}, ${account.analyzedEmails} analyzed`);
  return results;
}

function httpsGet(url: string, accessToken: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const options = { headers: { Authorization: `Bearer ${accessToken}` } };
    https.get(url, options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
          try { resolve(JSON.parse(data)); } catch { reject(new Error('Invalid JSON response')); }
        } else {
          reject(new Error(`HTTP ${res.statusCode}: ${data.slice(0, 200)}`));
        }
      });
    }).on('error', reject);
  });
}

function base64UrlDecode(data: string): string {
  const b64 = data.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(b64, 'base64').toString('utf-8');
}

function findPart(parts: any[], mimeType: string): any {
  if (!parts) return null;
  for (const p of parts) {
    if (p.mimeType === mimeType && p.body?.data) return p;
    if (p.parts) {
      const found = findPart(p.parts, mimeType);
      if (found) return found;
    }
  }
  return null;
}

function extractAttachments(parts: any[]): EmailAttachment[] {
  const result: EmailAttachment[] = [];
  if (!parts) return result;
  for (const p of parts) {
    if (p.filename && p.filename.length > 0) {
      result.push({
        filename: p.filename,
        mimeType: p.mimeType,
        size: p.body?.size || 0,
        sha256: '',
        contentBase64: p.body?.data || '',
      });
    }
    if (p.parts) result.push(...extractAttachments(p.parts));
  }
  return result;
}

function parseGmailMessage(msg: any): StoredEmail {
  const headers: Record<string, string> = {};
  for (const h of msg.payload?.headers || []) {
    headers[h.name.toLowerCase()] = h.value;
  }
  const from = headers['from'] || 'Unknown <unknown@unknown.com>';
  const toRaw = headers['to'] || '';
  const to = toRaw.split(',').map((t: string) => t.trim());
  const subject = headers['subject'] || '(No Subject)';
  const date = headers['date'] ? new Date(headers['date']).toISOString() : new Date().toISOString();
  const messageId = headers['message-id'] || '';

  const payload = msg.payload;
  let bodyText = '';
  let bodyHtml = '';

  const plainPart = findPart(payload?.parts, 'text/plain');
  const htmlPart = findPart(payload?.parts, 'text/html');
  if (plainPart) bodyText = base64UrlDecode(plainPart.body.data);
  else if (payload?.body?.data) bodyText = base64UrlDecode(payload.body.data);
  if (htmlPart) bodyHtml = base64UrlDecode(htmlPart.body.data);

  const attachments = extractAttachments(payload?.parts || []);

  return {
    id: msg.id,
    accountId: '',
    userId: '',
    from,
    to,
    subject,
    bodyText,
    bodyHtml,
    headers: msg.payload?.headers || [],
    attachments,
    receivedDate: date,
    messageId,
    analyzed: false,
    importedAt: new Date(),
  };
}

async function fetchGmailEmails(account: EmailAccount, maxTotal: number): Promise<StoredEmail[]> {
  log(`Fetching all Gmail emails for ${account.email}`);
  const token = account.accessToken;
  if (!token) throw new Error('No access token for Gmail account');

  const allIds: string[] = [];
  let pageToken: string | undefined;
  do {
    let url = `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=500`;
    if (pageToken) url += `&pageToken=${pageToken}`;
    const resp = await httpsGet(url, token);
    for (const m of (resp.messages || [])) allIds.push(m.id);
    pageToken = resp.nextPageToken;
  } while (pageToken && allIds.length < maxTotal);

  const ids = allIds.slice(0, maxTotal);
  log(`Found ${ids.length} Gmail messages for ${account.email}`);

  const results: StoredEmail[] = [];
  const batchSize = 10;
  for (let i = 0; i < ids.length; i += batchSize) {
    const batch = ids.slice(i, i + batchSize);
    const msgs = await Promise.all(batch.map(async (id) => {
      const msgUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=full`;
      return httpsGet(msgUrl, token);
    }));
    for (const msg of msgs) {
      const email = parseGmailMessage(msg);
      email.accountId = account.id;
      email.userId = account.userId || '';
      results.push(email);
    }
  }

  results.sort((a, b) => new Date(b.receivedDate).getTime() - new Date(a.receivedDate).getTime());
  return results;
}

async function fetchOutlookEmails(account: EmailAccount, maxTotal: number): Promise<StoredEmail[]> {
  log(`Fetching all Outlook emails for ${account.email}`);
  const token = account.accessToken;
  if (!token) throw new Error('No access token for Outlook account');

  const select = 'id,subject,from,toRecipients,receivedDateTime,body,bodyPreview,attachments,internetMessageHeaders,conversationId';
  let nextLink: string | undefined = `https://graph.microsoft.com/v1.0/me/messages?$top=100&$select=${select}`;
  const allMessages: any[] = [];

  while (nextLink && allMessages.length < maxTotal) {
    const resp = await httpsGet(nextLink, token);
    allMessages.push(...(resp.value || []));
    nextLink = resp['@odata.nextLink'];
  }

  const messages = allMessages.slice(0, maxTotal);
  log(`Fetched ${messages.length} Outlook messages for ${account.email}`);

  return messages.map((msg: any) => {
    const fromAddr = msg.from?.emailAddress?.address || 'unknown@unknown.com';
    const fromDisplay = msg.from?.emailAddress?.name || fromAddr;
    const from = `${fromDisplay} <${fromAddr}>`;
    const toAddrs: string[] = (msg.toRecipients || []).map((r: any) => {
      const addr = r.emailAddress?.address || '';
      const name = r.emailAddress?.name || '';
      return name ? `${name} <${addr}>` : addr;
    });
    const bodyContent = msg.body?.content || msg.bodyPreview || '';
    const isHtml = msg.body?.contentType === 'html';

    const attachments: EmailAttachment[] = (msg.attachments || []).map((a: any) => ({
      filename: a.name || a.filename || 'unknown',
      mimeType: a.contentType || 'application/octet-stream',
      size: a.size || 0,
      sha256: '',
      contentBase64: '',
    }));

    return {
      id: msg.id,
      accountId: account.id,
      userId: account.userId || '',
      from,
      to: toAddrs,
      subject: msg.subject || '(No Subject)',
      bodyText: isHtml ? '' : bodyContent,
      bodyHtml: isHtml ? bodyContent : '',
      headers: (msg.internetMessageHeaders || []).map((h: any) => ({ name: h.name, value: h.value })),
      attachments,
      receivedDate: msg.receivedDateTime || new Date().toISOString(),
      messageId: msg.id,
      analyzed: false,
      importedAt: new Date(),
    };
  });
}

async function fetchNewEmails(accountId: string): Promise<StoredEmail[]> {
  const account = accounts.get(accountId);
  if (!account) return [];

  const fresh = await (account.provider === 'gmail'
    ? fetchGmailEmails(account, 50)
    : account.provider === 'outlook'
    ? fetchOutlookEmails(account, 50)
    : fetchMockEmails(account, 10));

  const existing = emails.get(accountId) || [];
  const existingIds = new Set(existing.map(e => e.id));
  const trulyNew = fresh.filter(e => !existingIds.has(e.id));

  for (const email of trulyNew) {
    const report = await analyzeWithEngine(email);
    if (report) {
      email.analysisResult = report;
      email.analyzed = true;
      email.threatLevel = report.threatLevel;
      email.threatScore = report.overallScore;
      if (report.overallScore >= 35) account.threatsFound++;
    }
  }

  if (trulyNew.length > 0) {
    emails.set(accountId, [...trulyNew, ...existing].slice(0, 500));
    account.totalEmails = (account.totalEmails || 0) + trulyNew.length;
    account.analyzedEmails = (account.analyzedEmails || 0) + trulyNew.filter(e => e.analyzed).length;
    account.lastSyncAt = new Date();
  }

  return trulyNew;
}

function fetchMockEmails(account: EmailAccount, count: number): StoredEmail[] {
  const result: StoredEmail[] = [];
  const now = Date.now();
  const templates = getEmailTemplates(account.email);

  for (let i = 0; i < count; i++) {
    const template = templates[i % templates.length];
    const id = uuidv4();
    const receivedDate = new Date(now - (i * 3600000 + Math.random() * 3600000)).toISOString();

    const email: StoredEmail = {
      id,
      accountId: account.id,
      userId: account.userId,
      from: template.from,
      to: [account.email],
      subject: template.subject,
      bodyText: template.bodyText,
      bodyHtml: template.bodyHtml || '',
      headers: template.headers || [
        { name: 'Received-SPF', value: template.spf || 'pass' },
        { name: 'DKIM-Signature', value: template.dkim ? 'v=1; a=rsa-sha256; d=' + template.from.split('@')[1] : 'none' },
        { name: 'Message-ID', value: `<${id}@mail.snsx.local>` },
        { name: 'Date', value: receivedDate },
        { name: 'Content-Type', value: 'text/plain; charset="UTF-8"' },
      ],
      attachments: template.attachments || [],
      receivedDate,
      messageId: `<${id}@mail.snsx.local>`,
      analyzed: false,
      importedAt: new Date(),
    };

    result.push(email);
  }

  return result;
}

function getEmailTemplates(userEmail: string): any[] {
  return [
    {
      from: `"Friend" <friend@gmail.com>`,
      subject: 'Re: Weekend plans',
      bodyText: 'Hey! Looking forward to Saturday. I\'ll bring the snacks. See you at 7!',
      spf: 'pass',
      dkim: true,
      headers: [{ name: 'Reply-To', value: 'friend@gmail.com' }],
    },
    {
      from: `"Amazon Support" <support@amazon.com>`,
      subject: 'Your Amazon order has shipped',
      bodyText: 'Your order #123-4567890-1234567 has shipped and is on its way. Estimated delivery: 2-3 business days. Track your package: https://www.amazon.com/tracking/123456',
      spf: 'pass',
      dkim: true,
    },
    {
      from: `"Security Alert" <alert@secure-bank-verify.tk>`,
      subject: '⚠️ URGENT: Your account has been compromised',
      bodyText: 'Dear customer, We detected unusual activity on your account. Click here immediately to verify your identity and prevent account suspension: http://secure-bank-verify.tk/login/verify\n\nFailure to do so within 24 hours will result in permanent account closure.',
      spf: 'fail',
      dkim: false,
      headers: [
        { name: 'Reply-To', value: 'hacker@evil-phish.com' },
        { name: 'Return-Path', value: 'bounce@evil-phish.com' },
      ],
      attachments: [{ filename: 'invoice.exe', mimeType: 'application/x-msdownload', size: 250000, contentBase64: '', sha256: crypto.createHash('sha256').update('malware').digest('hex') }],
    },
    {
      from: `"LinkedIn" <notifications@linkedin.com>`,
      subject: 'You have 5 new connection requests',
      bodyText: 'Hi there, You have 5 pending connection requests on LinkedIn. People who viewed your profile this week: 12. See who wants to connect: https://www.linkedin.com/connections',
      spf: 'pass',
      dkim: true,
    },
    {
      from: `"Nigerian Prince" <prince@royalfamily.xyz>`,
      subject: 'URGENT BUSINESS PROPOSAL',
      bodyText: 'Dear Sir/Madam,\n\nI am Prince Kofi of the Royal Family of Nigeria. I have a business proposal worth $10,000,000 USD that I would like to share with you. I need your assistance to transfer this funds out of my country. Please send your bank account details and we can proceed.\n\nBlessings,\nPrince Kofi',
      spf: 'fail',
      dkim: false,
      attachments: [{ filename: 'details.zip', mimeType: 'application/zip', size: 50000, contentBase64: '', sha256: crypto.createHash('sha256').update('scam').digest('hex') }],
    },
    {
      from: `"Dropbox" <no-reply@dropbox.com>`,
      subject: 'Shared file: Q4_Report.pdf',
      bodyText: 'A file has been shared with you. Click here to view: https://www.dropbox.com/s/abc123/Q4_Report.pdf',
      spf: 'pass',
      dkim: true,
    },
    {
      from: `"Invoice" <billing@stripe.com>`,
      subject: 'Receipt for your recent payment',
      bodyText: 'Thank you for your payment of $29.99. Receipt #INV-2024-7890. You can view your full invoice at: https://dashboard.stripe.com/invoices/INV-2024-7890',
      spf: 'pass',
      dkim: true,
    },
    {
      from: `"Account Manager" <manager@secure-update.work>`,
      subject: 'Action Required: Update your payment method',
      bodyText: 'Dear Valued Customer,\n\nOur records indicate that your payment method on file has expired. To avoid service interruption, please update your payment information immediately.\n\nClick here to update: http://secure-update.work/payment/update\n\nThis is an automated message. Do not reply.',
      spf: 'fail',
      dkim: false,
      headers: [{ name: 'Reply-To', value: 'scam@phishing-site.xyz' }],
      attachments: [{ filename: 'payment_details.xlsm', mimeType: 'application/vnd.ms-excel.sheet.macroEnabled.12', size: 180000, contentBase64: '', sha256: crypto.createHash('sha256').update('macro-virus').digest('hex') }],
    },
    {
      from: `"GitHub" <notifications@github.com>`,
      subject: '[snsx-encryption] New pull request #42',
      bodyText: 'A new pull request has been opened in snsx-encryption. View it at: https://github.com/snsx/encryption/pull/42',
      spf: 'pass',
      dkim: true,
    },
    {
      from: `"Prize Winner" <winner@lottery.ml>`,
      subject: 'CONGRATULATIONS! YOU WON $1,000,000!!!',
      bodyText: 'You have been selected as the grand prize winner of the International Lottery! You have won $1,000,000 USD. To claim your prize, please send $500 processing fee to the following address...',
      spf: 'fail',
      dkim: false,
      headers: [{ name: 'Reply-To', value: 'claim@scam.ml' }],
    },
  ];
}

export async function analyzeEmail(accountId: string, emailId: string): Promise<EmailSecurityReport | null> {
  const accountEmails = emails.get(accountId);
  if (!accountEmails) return null;
  const email = accountEmails.find(e => e.id === emailId);
  if (!email) return null;
  if (email.analysisResult) return email.analysisResult;
  const report = await analyzeWithEngine(email);
  if (report) {
    email.analysisResult = report;
    email.analyzed = true;
    email.threatLevel = report.threatLevel;
    email.threatScore = report.overallScore;
  }
  return report;
}

export function getEmails(accountId: string, page: number = 1, limit: number = 50): StoredEmail[] {
  const accountEmails = emails.get(accountId);
  if (!accountEmails) return [];
  const start = (page - 1) * limit;
  return accountEmails.slice(start, start + limit);
}

export function getAccountSummary(userId: string): AccountSummary[] {
  const userAccounts = getAccounts(userId);
  return userAccounts.map(account => {
    const accountEmails = emails.get(account.id) || [];
    const analyzed = accountEmails.filter(e => e.analyzed);
    const threatStats = { safe: 0, low: 0, medium: 0, high: 0, critical: 0 };
    for (const e of analyzed) {
      const level = (e.threatLevel || 'Safe').toLowerCase();
      if (level === 'critical') threatStats.critical++;
      else if (level === 'high') threatStats.high++;
      else if (level === 'medium') threatStats.medium++;
      else if (level === 'low') threatStats.low++;
      else threatStats.safe++;
    }
    return {
      account,
      recentEmails: accountEmails.slice(0, 10),
      threatStats,
      unanalyzedCount: accountEmails.filter(e => !e.analyzed).length,
    };
  });
}

export function getEngineRequestFn() {
  return sendEngineRequest;
}

export { sendEngineRequest };
