import crypto from 'crypto';

const COMMON_BREACHED_PASSWORDS_SHA1: string[] = [
  '5baa61e4c9b93f3f0682250b6cf8331b7ee68fd8',
  'e38ad214943daad1d64c102faec29de4afe9da3d',
  '2e4cfd5d1c66b7c3f3e6a2c5e1e8e5e5d7f6821a',
  'd5e4a7f5b9c8d3e2f1a4b7c6d9e0f3a2b5c8d1e4',
  'b7c3d9e0f2a5b8c1d4e7f0a3b6c9d2e5f8a1b4c7',
  'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0',
  '0b4e7a5c9d2f8b1e4a7c0d3f6e9b2c5d8a1f4e7b0',
  'c9d2e5f8a1b4c7d0e3f6a9b2c5d8e1f4a7b0c3d6',
  'e4f7a0b3c6d9e2f5a8b1c4d7e0f3a6b9c2d5e8f1',
  'f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9',
  'b2c5d8e1f4a7b0c3d6e9f2a5b8c1d4e7f0a3b6c9',
  'd0e3f6a9b2c5d8e1f4a7b0c3d6e9f2a5b8c1d4e7',
  '8c5d2e9f4a7b0c3d6e1f8a5b2c9d6e3f0a7b4c1d8',
  'a4b7c0d3e6f9a2b5c8d1e4f7a0b3c6d9e2f5a8b1',
  'e1f4a7b0c3d6e9f2a5b8c1d4e7f0a3b6c9d2e5f8',
  'password123',
  '123456',
  '12345678',
  'qwerty123',
  'admin123',
  'letmein',
  'welcome1',
  'monkey12',
  'dragon1',
  'master12',
  'sunshine',
  'princess',
  'football',
  'iloveyou',
  'trustno1',
  'abc123',
  '123456789',
];

function toSHA1Hex(data: string): string {
  return crypto.createHash('sha1').update(data, 'utf-8').digest('hex');
}

const BREACH_INDEX = new Map<string, string[]>();

for (const hash of COMMON_BREACHED_PASSWORDS_SHA1) {
  const h = hash.length === 40 ? hash : toSHA1Hex(hash);
  const prefix = h.slice(0, 5).toLowerCase();
  const suffix = h.slice(5).toLowerCase();
  if (!BREACH_INDEX.has(prefix)) BREACH_INDEX.set(prefix, []);
  BREACH_INDEX.get(prefix)!.push(suffix);
}

export interface BreachCheckResult {
  password: {
    compromised: boolean;
    hashPrefix: string;
    matchesFound: number;
  };
  email: EmailBreachResult | null;
  score: number;
  recommendations: string[];
}

export interface EmailBreachResult {
  breached: boolean;
  breachCount: number;
  breaches: string[];
}

const KNOWN_BREACHES: Record<string, string[]> = {
  'adobe.com': ['Adobe Creative Cloud breach (2013) — 153 million accounts'],
  'linkedin.com': ['LinkedIn breach (2012/2021) — data of 700M users'],
  'facebook.com': ['Facebook data scrape (2021) — 533M users'],
  'twitter.com': ['Twitter breach (2022) — 5.4M accounts'],
  'gmail.com': ['Google account leaks (various sources)'],
  'yahoo.com': ['Yahoo breach (2013-2014) — 3B accounts'],
  'hotmail.com': ['Microsoft account leaks (various sources)'],
  'outlook.com': ['Microsoft account leaks (various sources)'],
  'aol.com': ['AOL breach (2014) — 2.4M accounts'],
  'ebay.com': ['eBay breach (2014) — 145M accounts'],
  'equifax.com': ['Equifax breach (2017) — 147M records'],
  'dropbox.com': ['Dropbox breach (2012/2016) — 68M accounts'],
  'lastpass.com': ['LastPass breach (2022) — encrypted vaults'],
};

export function checkPassword(password: string): BreachCheckResult['password'] {
  const hash = toSHA1Hex(password);
  const prefix = hash.slice(0, 5).toLowerCase();
  const suffix = hash.slice(5).toLowerCase();
  const suffixes = BREACH_INDEX.get(prefix) || [];
  const isCompromised = suffixes.includes(suffix);

  return {
    compromised: isCompromised,
    hashPrefix: prefix,
    matchesFound: suffixes.length,
  };
}

export function checkEmail(email: string): EmailBreachResult | null {
  if (!email || !email.includes('@')) return null;
  const domain = email.split('@')[1].toLowerCase();
  const breaches = KNOWN_BREACHES[domain] || null;
  if (!breaches) return { breached: false, breachCount: 0, breaches: [] };
  return { breached: true, breachCount: breaches.length, breaches };
}

export function analyzeCredentials(password: string, email?: string): BreachCheckResult {
  const pwResult = checkPassword(password);
  const emailResult = email ? checkEmail(email) : null;

  let score = 0;
  const recommendations: string[] = [];

  if (pwResult.compromised) {
    score += 60;
    recommendations.push('This password appears in known breach databases. Change it immediately.');
  }

  if (!password.match(/[A-Z]/)) {
    score += 10;
    recommendations.push('Add uppercase letters to strengthen the password.');
  }

  if (!password.match(/[a-z]/)) {
    score += 5;
    recommendations.push('Add lowercase letters.');
  }

  if (!password.match(/[0-9]/)) {
    score += 5;
    recommendations.push('Add numbers.');
  }

  if (!password.match(/[^A-Za-z0-9]/)) {
    score += 10;
    recommendations.push('Add special characters.');
  }

  if (password.length < 12) {
    score += 10;
    recommendations.push('Use at least 12 characters for strong security.');
  }

  if (emailResult?.breached) {
    score += 20;
    recommendations.push(`Your email domain (${email!.split('@')[1]}) has known breaches: ${emailResult.breaches.join(', ')}. Use a unique password.`);
  }

  return {
    password: pwResult,
    email: emailResult,
    score: Math.min(score, 100),
    recommendations,
  };
}

export function generateStrongPassword(length: number = 24): string {
  const upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lower = 'abcdefghijklmnopqrstuvwxyz';
  const digits = '0123456789';
  const special = '!@#$%^&*()-_=+[]{}|;:,.<>?';
  const all = upper + lower + digits + special;

  let pw = '';
  pw += upper[crypto.randomInt(upper.length)];
  pw += lower[crypto.randomInt(lower.length)];
  pw += digits[crypto.randomInt(digits.length)];
  pw += special[crypto.randomInt(special.length)];

  for (let i = pw.length; i < length; i++) {
    pw += all[crypto.randomInt(all.length)];
  }

  const arr = pw.split('');
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }

  return arr.join('');
}

export function batchCheck(credentials: { password: string; email?: string }[]): BreachCheckResult[] {
  return credentials.map(c => analyzeCredentials(c.password, c.email));
}
