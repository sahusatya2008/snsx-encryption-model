import crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

const DATA_DIR = path.resolve(__dirname, '../../data/clairvoyant');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });

export interface ClairvoyantCredential {
  site: string;
  username: string;
  passwordAge: number;
  passwordStrength: 'weak' | 'moderate' | 'strong' | 'maximum';
  has2FA: boolean;
  lastChanged: number;
  lastBreachCheck: number;
  breachFound: boolean;
  previousBreaches: number;
  loginAttempts: number;
  suspiciousActivity: boolean;
}

export interface ClairvoyantPrediction {
  site: string;
  username: string;
  riskScore: number;
  riskLevel: 'safe' | 'low' | 'medium' | 'high' | 'critical';
  timeToCompromise: string;
  primaryFactors: string[];
  recommendation: string;
}

export interface ClairvoyantReport {
  id: string;
  analyzedAt: number;
  overallScore: number;
  overallHealth: 'excellent' | 'good' | 'fair' | 'poor' | 'critical';
  totalAccounts: number;
  criticalAccounts: number;
  highRiskAccounts: number;
  predictions: ClairvoyantPrediction[];
  trends: {
    averagePasswordAge: number;
    accountsWith2FA: number;
    breachedAccounts: number;
    weakPasswords: number;
  };
  recommendations: string[];
}

const RISK_WEIGHTS = {
  passwordAge: { veryOld: 30, old: 20, moderate: 10, recent: 0 },
  passwordStrength: { weak: 25, moderate: 10, strong: 5, maximum: 0 },
  has2FA: { no: 20, yes: 0 },
  breachHistory: { breached: 35, clean: 0 },
  previousBreaches: { many: 20, some: 10, none: 0 },
  suspiciousActivity: { yes: 25, no: 0 },
  domainRisk: { high: 15, medium: 8, low: 0 },
};

const HIGH_RISK_DOMAINS = new Set([
  'yahoo.com', 'adobe.com', 'linkedin.com', 'facebook.com',
  'dropbox.com', 'lastpass.com', 'myspace.com', 'tumblr.com',
  'zynga.com', 'canva.com', 'mozilla.org', 'pastebin.com',
]);

const MEDIUM_RISK_DOMAINS = new Set([
  'gmail.com', 'outlook.com', 'hotmail.com', 'aol.com',
  'ebay.com', 'amazon.com', 'paypal.com', 'instagram.com',
  'twitter.com', 'reddit.com', 'discord.com', 'spotify.com',
]);

function getDomainRisk(site: string): 'high' | 'medium' | 'low' {
  const domain = site.toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
  const parts = domain.split('.').slice(-2).join('.');
  if (HIGH_RISK_DOMAINS.has(parts) || HIGH_RISK_DOMAINS.has(domain)) return 'high';
  if (MEDIUM_RISK_DOMAINS.has(parts) || MEDIUM_RISK_DOMAINS.has(domain)) return 'medium';
  return 'low';
}

function getPasswordStrength(password: string): 'weak' | 'moderate' | 'strong' | 'maximum' {
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (password.length >= 20) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[a-z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  if (score <= 3) return 'weak';
  if (score <= 5) return 'moderate';
  if (score <= 7) return 'strong';
  return 'maximum';
}

function getPasswordAgeRisk(days: number): 'veryOld' | 'old' | 'moderate' | 'recent' {
  if (days > 730) return 'veryOld';
  if (days > 365) return 'old';
  if (days > 90) return 'moderate';
  return 'recent';
}

export function analyzeCredentials(credentials: ClairvoyantCredential[]): ClairvoyantReport {
  const id = 'cl_' + crypto.randomBytes(12).toString('hex');
  const predictions: ClairvoyantPrediction[] = [];

  let totalScore = 0;
  let criticalCount = 0;
  let highCount = 0;
  let totalAge = 0;
  let with2FA = 0;
  let breached = 0;
  let weakPasswords = 0;

  for (const cred of credentials) {
    const ageRisk = getPasswordAgeRisk(cred.passwordAge);
    const strength = cred.passwordStrength === 'weak' ? 'weak' : getPasswordStrength('placeholder');
    const domainRisk = getDomainRisk(cred.site);

    let riskScore = 0;
    const factors: string[] = [];

    riskScore += (RISK_WEIGHTS.passwordAge as any)[ageRisk] || 0;
    if (ageRisk !== 'recent') factors.push(`Password ${ageRisk} (${cred.passwordAge} days since change)`);

    riskScore += (RISK_WEIGHTS.passwordStrength as any)[cred.passwordStrength] || 0;
    if (cred.passwordStrength === 'weak') factors.push('Weak password complexity');
    else if (cred.passwordStrength === 'moderate') factors.push('Moderate password complexity');

    riskScore += cred.has2FA ? 0 : RISK_WEIGHTS.has2FA.no;
    if (!cred.has2FA) factors.push('No two-factor authentication enabled');

    riskScore += cred.breachFound ? RISK_WEIGHTS.breachHistory.breached : 0;
    if (cred.breachFound) {
      factors.push('Credential found in known breach');
      breached++;
    }

    riskScore += cred.previousBreaches > 2 ? RISK_WEIGHTS.previousBreaches.many : cred.previousBreaches > 0 ? RISK_WEIGHTS.previousBreaches.some : 0;
    if (cred.previousBreaches > 0) factors.push(`Previously breached ${cred.previousBreaches} time(s)`);

    riskScore += cred.suspiciousActivity ? RISK_WEIGHTS.suspiciousActivity.yes : 0;
    if (cred.suspiciousActivity) factors.push('Recent suspicious login activity detected');

    riskScore += (RISK_WEIGHTS.domainRisk as any)[domainRisk] || 0;
    if (domainRisk === 'high') factors.push(`${cred.site} has history of major breaches`);
    else if (domainRisk === 'medium') factors.push(`${cred.site} has moderate breach history`);

    riskScore = Math.min(riskScore, 100);

    let riskLevel: ClairvoyantPrediction['riskLevel'];
    if (riskScore >= 80) { riskLevel = 'critical'; criticalCount++; }
    else if (riskScore >= 50) { riskLevel = 'high'; highCount++; }
    else if (riskScore >= 25) riskLevel = 'medium';
    else if (riskScore >= 10) riskLevel = 'low';
    else riskLevel = 'safe';

    let timeToCompromise: string;
    if (riskScore >= 80) timeToCompromise = 'Imminent (days to weeks)';
    else if (riskScore >= 50) timeToCompromise = 'Soon (weeks to months)';
    else if (riskScore >= 25) timeToCompromise = 'Moderate (months to 1 year)';
    else timeToCompromise = 'Unlikely (> 1 year)';

    let recommendation: string;
    if (riskLevel === 'critical') recommendation = 'Change password immediately, enable 2FA, review recent activity';
    else if (riskLevel === 'high') recommendation = 'Change password soon, consider enabling 2FA';
    else if (riskLevel === 'medium') recommendation = 'Update password within 30 days';
    else recommendation = 'No action needed — maintain current security';

    totalScore += riskScore;
    totalAge += cred.passwordAge;
    if (cred.has2FA) with2FA++;
    if (cred.passwordStrength === 'weak') weakPasswords++;

    predictions.push({
      site: cred.site,
      username: cred.username,
      riskScore,
      riskLevel,
      timeToCompromise,
      primaryFactors: factors,
      recommendation,
    });
  }

  const overall = credentials.length > 0 ? totalScore / credentials.length : 0;
  let overallHealth: ClairvoyantReport['overallHealth'];
  if (overall >= 70) overallHealth = 'critical';
  else if (overall >= 45) overallHealth = 'poor';
  else if (overall >= 25) overallHealth = 'fair';
  else if (overall >= 10) overallHealth = 'good';
  else overallHealth = 'excellent';

  const recommendations: string[] = [];
  if (criticalCount > 0) recommendations.push(`Immediately secure ${criticalCount} critically at-risk account(s)`);
  if (highCount > 0) recommendations.push(`Prioritize securing ${highCount} high-risk account(s) within 7 days`);
  if (weakPasswords > 0) recommendations.push(`Update ${weakPasswords} weak password(s) to strong ones`);
  if (credentials.length - with2FA > 0) recommendations.push(`Enable 2FA on ${credentials.length - with2FA} account(s) without it`);
  if (totalAge / Math.max(credentials.length, 1) > 365) recommendations.push('Most passwords are over 1 year old — consider a full credential rotation');
  if (breached > 0) recommendations.push(`${breached} credential(s) found in breaches — change them immediately`);
  recommendations.push('Run this analysis monthly to stay ahead of threats');

  const report: ClairvoyantReport = {
    id,
    analyzedAt: Date.now(),
    overallScore: Math.round(overall),
    overallHealth,
    totalAccounts: credentials.length,
    criticalAccounts: criticalCount,
    highRiskAccounts: highCount,
    predictions: predictions.sort((a, b) => b.riskScore - a.riskScore),
    trends: {
      averagePasswordAge: Math.round(totalAge / Math.max(credentials.length, 1)),
      accountsWith2FA: with2FA,
      breachedAccounts: breached,
      weakPasswords,
    },
    recommendations,
  };

  const reportPath = path.join(DATA_DIR, `${id}.json`);
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), { mode: 0o600 });
  return report;
}

export function getReport(id: string): ClairvoyantReport | null {
  const p = path.join(DATA_DIR, `${id}.json`);
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, 'utf-8'));
}

export function listReports(): { id: string; analyzedAt: number; overallHealth: string; totalAccounts: number; criticalAccounts: number }[] {
  if (!fs.existsSync(DATA_DIR)) return [];
  return fs.readdirSync(DATA_DIR).filter(f => f.endsWith('.json')).map(f => {
    try {
      const r = JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf-8')) as ClairvoyantReport;
      return { id: r.id, analyzedAt: r.analyzedAt, overallHealth: r.overallHealth, totalAccounts: r.totalAccounts, criticalAccounts: r.criticalAccounts };
    } catch { return null; }
  }).filter(Boolean) as any;
}

export function deleteReport(id: string): boolean {
  const p = path.join(DATA_DIR, `${id}.json`);
  if (!fs.existsSync(p)) return false;
  fs.unlinkSync(p);
  return true;
}
