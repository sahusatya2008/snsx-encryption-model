import { execSync, spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import os from 'os';

const WG_DIR = '/opt/homebrew/etc/wireguard';
const SERVER_CONF = path.join(WG_DIR, 'snsx-server.conf');
const SERVER_KEY = path.join(WG_DIR, 'server.key');
const SERVER_PUB = path.join(WG_DIR, 'server.pub');

interface WgStatus {
  running: boolean;
  interface: string | null;
  publicKey: string;
  clients: number;
  transferRx: number;
  transferTx: number;
  error?: string;
}

function log(msg: string) {
  console.log(`[VPNX-WG-MGR] ${msg}`);
}

function isWgInstalled(): boolean {
  try {
    execSync('which wg', { stdio: 'ignore' });
    return true;
  } catch { return false; }
}

function isWgQuickInstalled(): boolean {
  try {
    execSync('which wg-quick', { stdio: 'ignore' });
    return true;
  } catch { return false; }
}

function hasSudo(): boolean {
  try {
    execSync('sudo -n true', { stdio: 'ignore' });
    return true;
  } catch { return false; }
}

function ensureDir() {
  if (!fs.existsSync(WG_DIR)) {
    fs.mkdirSync(WG_DIR, { recursive: true, mode: 0o700 });
  }
}

function getServerKeys(): { privateKey: string; publicKey: string } {
  ensureDir();
  let privateKey = '';
  let publicKey = '';
  try {
    if (fs.existsSync(SERVER_KEY)) {
      privateKey = fs.readFileSync(SERVER_KEY, 'utf8').trim();
      publicKey = fs.readFileSync(SERVER_PUB, 'utf8').trim();
    }
  } catch {}
  if (!privateKey) {
    privateKey = execSync('wg genkey', { encoding: 'utf8' }).trim();
    publicKey = execSync(`echo "${privateKey}" | wg pubkey`, { encoding: 'utf8' }).trim();
    try {
      fs.writeFileSync(SERVER_KEY, privateKey + '\n', { mode: 0o600 });
      fs.writeFileSync(SERVER_PUB, publicKey + '\n', { mode: 0o600 });
    } catch (e) {
      log(`Cannot write keys: ${(e as Error).message}`);
    }
  }
  return { privateKey, publicKey };
}

function getClientKeypair(clientId: string): { privateKey: string; publicKey: string } {
  ensureDir();
  const keyFile = path.join(WG_DIR, `${clientId}.key`);
  const pubFile = path.join(WG_DIR, `${clientId}.pub`);
  let privateKey = '';
  let publicKey = '';
  try {
    if (fs.existsSync(keyFile)) {
      privateKey = fs.readFileSync(keyFile, 'utf8').trim();
      publicKey = fs.readFileSync(pubFile, 'utf8').trim();
    }
  } catch {}
  if (!privateKey) {
    privateKey = execSync('wg genkey', { encoding: 'utf8' }).trim();
    publicKey = execSync(`echo "${privateKey}" | wg pubkey`, { encoding: 'utf8' }).trim();
    try {
      fs.writeFileSync(keyFile, privateKey + '\n', { mode: 0o600 });
      fs.writeFileSync(pubFile, publicKey + '\n', { mode: 0o600 });
    } catch (e) {
      log(`Cannot write client keys: ${(e as Error).message}`);
    }
  }
  return { privateKey, publicKey };
}

function getMacIp(): string {
  try {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
      const iface = interfaces[name];
      if (!iface) continue;
      for (const addr of iface) {
        if (addr.family === 'IPv4' && !addr.internal) {
          return addr.address;
        }
      }
    }
  } catch {}
  return '127.0.0.1';
}

function getMacGateway(): string {
  try {
    const out = execSync('route -n get default 2>/dev/null | grep gateway | awk \'{print $2}\'', { encoding: 'utf8' }).trim();
    return out;
  } catch { return ''; }
}

export function generateServerConfig(): string {
  const keys = getServerKeys();
  const ip = getMacIp();
  return `[Interface]
PrivateKey = ${keys.privateKey}
Address = 10.42.0.1/24
ListenPort = 51820
MTU = 1420
# SNSX VPNX Server
# Endpoint for clients: ${ip}:51820
`;
}

export function generateClientConfig(clientId: string, clientIp: string = '10.42.0.2'): string {
  const serverKeys = getServerKeys();
  const clientKeys = getClientKeypair(clientId);
  const serverIp = getMacIp();

  return `[Interface]
PrivateKey = ${clientKeys.privateKey}
Address = ${clientIp}/24
DNS = 1.1.1.1, 8.8.8.8
MTU = 1420

[Peer]
PublicKey = ${serverKeys.publicKey}
Endpoint = ${serverIp}:51820
AllowedIPs = 0.0.0.0/0, ::/0
PersistentKeepalive = 25
`;
}

export function writeServerConfig(): { success: boolean; config: string; error?: string } {
  try {
    ensureDir();
    const clientPub = getClientKeypair('client1').publicKey;
    const keys = getServerKeys();
    const ip = getMacIp();

    const config = `[Interface]
PrivateKey = ${keys.privateKey}
Address = 10.42.0.1/24
ListenPort = 51820
MTU = 1420

[Peer]
PublicKey = ${clientPub}
AllowedIPs = 10.42.0.2/32
`;
    fs.writeFileSync(SERVER_CONF, config, { mode: 0o600 });
    log(`Server config written to ${SERVER_CONF}`);
    return { success: true, config };
  } catch (e) {
    const msg = (e as Error).message;
    log(`Failed to write config: ${msg}`);
    return { success: false, config: '', error: msg };
  }
}

export function startWgServer(): { success: boolean; message: string } {
  if (!isWgInstalled()) {
    return { success: false, message: 'WireGuard tools not installed. Run: brew install wireguard-tools wireguard-go' };
  }
  if (!isWgQuickInstalled()) {
    return { success: false, message: 'wg-quick not found' };
  }
  if (!hasSudo()) {
    return { success: false, message: 'Admin access required. Run the backend with: sudo npm run dev' };
  }

  try {
    writeServerConfig();
    execSync(`sudo wg-quick up "${SERVER_CONF}" 2>&1`, { stdio: 'pipe' });
    log('WireGuard server started');

    const primaryIface = execSync('route -n get default 2>/dev/null | grep interface | awk \'{print $2}\'', { encoding: 'utf8' }).trim() || 'en0';
    const natRule = `nat on ${primaryIface} from 10.42.0.0/24 to any -> (${primaryIface})\n`;
    try {
      fs.writeFileSync('/tmp/snsx-nat.rules', natRule);
      execSync('sudo pfctl -f /tmp/snsx-nat.rules 2>/dev/null', { stdio: 'pipe' });
      execSync('sudo pfctl -e 2>/dev/null', { stdio: 'pipe' });
      log('NAT configured for WireGuard tunnel');
    } catch (e) {
      log(`NAT setup warning: ${(e as Error).message}`);
    }

    try {
      execSync('sudo sysctl -w net.inet.ip.forwarding=1 2>/dev/null', { stdio: 'pipe' });
    } catch {}

    return { success: true, message: 'WireGuard server started successfully' };
  } catch (e) {
    const msg = (e as Error).message;
    log(`Failed to start WireGuard: ${msg}`);
    return { success: false, message: msg };
  }
}

export function stopWgServer(): { success: boolean; message: string } {
  if (!isWgInstalled()) {
    return { success: false, message: 'WireGuard not installed' };
  }
  try {
    execSync(`sudo wg-quick down "${SERVER_CONF}" 2>&1`, { stdio: 'pipe' });
                  
    try { execSync('sudo pfctl -f /etc/pf.conf 2>/dev/null', { stdio: 'pipe' }); } catch {}
    try { execSync('sudo pfctl -d 2>/dev/null', { stdio: 'pipe' }); } catch {}
    log('WireGuard server stopped');
    return { success: true, message: 'WireGuard server stopped' };
  } catch (e) {
    return { success: false, message: (e as Error).message };
  }
}

export function getWgStatus(): WgStatus {
  const keys = getServerKeys();
  const status: WgStatus = {
    running: false,
    interface: null,
    publicKey: keys.publicKey,
    clients: 0,
    transferRx: 0,
    transferTx: 0,
  };

  if (!isWgInstalled()) {
    status.error = 'WireGuard not installed';
    return status;
  }

  try {
    const out = execSync('sudo wg show 2>/dev/null', { encoding: 'utf8' });
    if (out.includes('interface:')) {
      status.running = true;
      const lines = out.split('\n');
      for (const line of lines) {
        if (line.startsWith('interface:')) {
          status.interface = line.split(/\s+/)[1];
        }
        if (line.includes('peer:')) {
          status.clients++;
        }
        if (line.includes('transfer:')) {
          const match = line.match(/([\d.]+)\s*(KiB|MiB|GiB).*received.*([\d.]+)\s*(KiB|MiB|GiB).*sent/);
          if (match) {
            status.transferRx += parseFloat(match[1]);
            status.transferTx += parseFloat(match[3]);
          }
        }
      }
    }
  } catch {}

  return status;
}

export { getMacIp, getServerKeys, getClientKeypair, isWgInstalled, hasSudo };
