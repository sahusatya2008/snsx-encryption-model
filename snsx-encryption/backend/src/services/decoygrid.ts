import crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

const DATA_DIR = path.resolve(__dirname, '../../data/decoygrid');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });

export interface Decoy {
  id: string;
  type: string;
  name: string;
  content: string;
  filename: string;
  tags: string[];
  createdAt: number;
  accessedAt: number | null;
  accessedBy: string | null;
  alertOnAccess: boolean;
  status: 'active' | 'triggered' | 'expired';
}

export interface DecoyDetection {
  id: string;
  decoyId: string;
  decoyName: string;
  accessedAt: number;
  source: string;
  ip: string;
  userAgent: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  notified: boolean;
}

function decoyPath(id: string): string {
  return path.join(DATA_DIR, `${id}.json`);
}

const ALERTS_PATH = path.join(DATA_DIR, 'alerts.json');

function loadDecoys(): Decoy[] {
  if (!fs.existsSync(DATA_DIR)) return [];
  return fs.readdirSync(DATA_DIR)
    .filter(f => f.endsWith('.json') && f !== 'alerts.json')
    .map(f => JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf-8')));
}

function saveDecoy(d: Decoy): void {
  fs.writeFileSync(decoyPath(d.id), JSON.stringify(d, null, 2), { mode: 0o600 });
}

function loadDetections(): DecoyDetection[] {
  if (!fs.existsSync(ALERTS_PATH)) return [];
  return JSON.parse(fs.readFileSync(ALERTS_PATH, 'utf-8'));
}

function saveDetections(detections: DecoyDetection[]): void {
  fs.writeFileSync(ALERTS_PATH, JSON.stringify(detections, null, 2), { mode: 0o600 });
}

const DECOY_TEMPLATES: Record<string, (name: string) => string> = {
  credentials: (name) => `# ${name} - Database Credentials
DB_HOST=db-${crypto.randomBytes(4).toString('hex')}.internal
DB_PORT=5432
DB_NAME=${name.toLowerCase().replace(/\s+/g, '_')}
DB_USER=admin_${crypto.randomBytes(4).toString('hex')}
DB_PASSWORD=${crypto.randomBytes(16).toString('hex')}
DB_SSL=true`,

  env: (name) => `# ${name} - Environment Configuration
NODE_ENV=production
API_KEY=${crypto.randomBytes(32).toString('hex')}
SECRET_KEY=${crypto.randomBytes(32).toString('hex')}
JWT_SECRET=${crypto.randomBytes(32).toString('hex')}
AWS_ACCESS_KEY_ID=AKIA${crypto.randomBytes(12).toString('hex').toUpperCase()}
AWS_SECRET_ACCESS_KEY=${crypto.randomBytes(24).toString('hex')}
STRIPE_SECRET_KEY=sk_live_${crypto.randomBytes(24).toString('hex')}
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/T${crypto.randomBytes(4).toString('hex')}/B${crypto.randomBytes(4).toString('hex')}/${crypto.randomBytes(16).toString('hex')}`,

  ssh: (name) => `# ${name} - SSH Private Key
-----BEGIN OPENSSH PRIVATE KEY-----
${crypto.randomBytes(256).toString('base64').match(/.{1,64}/g)?.join('\n')}
-----END OPENSSH PRIVATE KEY-----
# Host: bastion.${crypto.randomBytes(4).toString('hex')}.com
# User: deploy
# Port: ${String(10000 + Math.floor(Math.random() * 55000))}`,

  aws: (name) => `# ${name} - AWS Configuration
[default]
aws_access_key_id = AKIA${crypto.randomBytes(12).toString('hex').toUpperCase()}
aws_secret_access_key = ${crypto.randomBytes(24).toString('hex')}
region = us-east-1
output = json

# S3 Bucket: ${name.toLowerCase().replace(/\s+/g, '-')}-${crypto.randomBytes(4).toString('hex')}
# CloudFront Distribution: E${crypto.randomBytes(8).toString('hex').toUpperCase()}`,

  database: (name) => `-- ${name} - Production Database Dump
-- Host: ${crypto.randomBytes(4).toString('hex')}.rds.amazonaws.com
-- Database: ${name.toLowerCase().replace(/\s+/g, '_')}

CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  credit_card VARCHAR(255),
  ssn VARCHAR(255),
  created_at TIMESTAMP DEFAULT NOW()
);

INSERT INTO users (email, password_hash) VALUES
  ('admin@${crypto.randomBytes(4).toString('hex')}.com', '${crypto.randomBytes(32).toString('hex')}'),
  ('root@${crypto.randomBytes(4).toString('hex')}.com', '${crypto.randomBytes(32).toString('hex')}');`,

  token: (name) => `# ${name} - Access Tokens
GITHUB_TOKEN=ghp_${crypto.randomBytes(20).toString('hex')}
GITLAB_TOKEN=glpat-${crypto.randomBytes(12).toString('hex')}
DOCKER_TOKEN=dckr_pat_${crypto.randomBytes(16).toString('hex')}
NPM_TOKEN=npm_${crypto.randomBytes(16).toString('hex')}
HEROKU_API_KEY=${crypto.randomBytes(20).toString('hex')}`,

  config: (name) => `# ${name} - Application Config
[server]
host = 0.0.0.0
port = ${String(1000 + Math.floor(Math.random() * 8999))}
ssl_cert = /etc/ssl/${crypto.randomBytes(4).toString('hex')}/cert.pem
ssl_key = /etc/ssl/${crypto.randomBytes(4).toString('hex')}/key.pem
debug = true
admin_panel = /${crypto.randomBytes(4).toString('hex')}-admin
secret_endpoint = /api/${crypto.randomBytes(8).toString('hex')}/v2/internal`,

  wallet: (name) => `# ${name} - Crypto Wallet
# Wallet: ${crypto.randomBytes(4).toString('hex')}
# Created: ${new Date().toISOString()}

BTC Address: 1${crypto.randomBytes(15).toString('hex')}
BTC Private Key: L${crypto.randomBytes(30).toString('hex')}
ETH Address: 0x${crypto.randomBytes(20).toString('hex')}
ETH Private Key: 0x${crypto.randomBytes(32).toString('hex')}
Seed Phrase: ${crypto.randomBytes(8).toString('hex')} ${crypto.randomBytes(8).toString('hex')} ${crypto.randomBytes(8).toString('hex')} ${crypto.randomBytes(8).toString('hex')} ${crypto.randomBytes(8).toString('hex')} ${crypto.randomBytes(8).toString('hex')}`,
};

export function createDecoy(
  type: string,
  name: string,
  tags: string[] = [],
  alertOnAccess: boolean = true,
): Decoy | null {
  const template = DECOY_TEMPLATES[type];
  if (!template) return null;

  const decoy: Decoy = {
    id: 'decoy_' + crypto.randomBytes(12).toString('hex'),
    type,
    name,
    content: template(name),
    filename: `${name.toLowerCase().replace(/\s+/g, '-')}-${crypto.randomBytes(4).toString('hex')}.txt`,
    tags,
    createdAt: Date.now(),
    accessedAt: null,
    accessedBy: null,
    alertOnAccess,
    status: 'active',
  };

  saveDecoy(decoy);
  return decoy;
}

export function getDecoys(): Decoy[] {
  return loadDecoys().sort((a, b) => b.createdAt - a.createdAt);
}

export function getDecoy(id: string): Decoy | null {
  const p = decoyPath(id);
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, 'utf-8'));
}

export function simulateAccess(id: string, source: string, ip: string, userAgent: string): { decoy: Decoy; detection: DecoyDetection } | null {
  const decoy = getDecoy(id);
  if (!decoy) return null;

  decoy.accessedAt = Date.now();
  decoy.accessedBy = source;
  decoy.status = 'triggered';
  saveDecoy(decoy);

  const detection: DecoyDetection = {
    id: 'det_' + crypto.randomBytes(12).toString('hex'),
    decoyId: decoy.id,
    decoyName: decoy.name,
    accessedAt: Date.now(),
    source,
    ip,
    userAgent,
    severity: decoy.type === 'wallet' || decoy.type === 'credentials' ? 'critical' : 'high',
    notified: false,
  };

  const detections = loadDetections();
  detections.push(detection);
  saveDetections(detections);

  return { decoy, detection };
}

export function getDetections(): DecoyDetection[] {
  return loadDetections().sort((a, b) => b.accessedAt - a.accessedAt);
}

export function clearDetections(): void {
  saveDetections([]);
}

export function deleteDecoy(id: string): boolean {
  const p = decoyPath(id);
  if (!fs.existsSync(p)) return false;
  fs.unlinkSync(p);
  return true;
}

export function getDecoyTypes(): { id: string; name: string; description: string }[] {
  return [
    { id: 'credentials', name: 'Database Credentials', description: 'Fake DB login with realistic-looking passwords' },
    { id: 'env', name: 'Environment Variables', description: 'Comprehensive .env with API keys and secrets' },
    { id: 'ssh', name: 'SSH Private Key', description: 'Fake OpenSSH private key with host info' },
    { id: 'aws', name: 'AWS Credentials', description: 'AWS CLI config with access keys' },
    { id: 'database', name: 'Database Dump', description: 'SQL dump with fake user records' },
    { id: 'token', name: 'Access Tokens', description: 'GitHub, GitLab, Docker, NPM tokens' },
    { id: 'config', name: 'App Config', description: 'Server config with admin panel paths' },
    { id: 'wallet', name: 'Crypto Wallet', description: 'BTC/ETH addresses with private keys' },
  ];
}

export function getStats(): { totalDecoys: number; triggered: number; active: number; totalDetections: number; criticalAlerts: number } {
  const decoys = loadDecoys();
  const detections = loadDetections();
  return {
    totalDecoys: decoys.length,
    triggered: decoys.filter(d => d.status === 'triggered').length,
    active: decoys.filter(d => d.status === 'active').length,
    totalDetections: detections.length,
    criticalAlerts: detections.filter(d => d.severity === 'critical').length,
  };
}
