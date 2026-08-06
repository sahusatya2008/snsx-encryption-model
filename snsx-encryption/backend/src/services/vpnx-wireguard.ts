import crypto from 'crypto';

interface WireGuardKeypair {
  privateKey: string;
  publicKey: string;
}

interface WireGuardConfig {
  clientConfig: string;
  serverConfig: string;
  clientPrivateKey: string;
  clientPublicKey: string;
  serverPublicKey: string;
  endpoint: string;
  port: number;
  allowedIps: string;
}

function log(msg: string) {
  console.log(`[VPNX-WG] ${msg}`);
}

export function generateKeypair(): WireGuardKeypair {
  const curve = crypto.createECDH('curve25519');
  curve.generateKeys();
  const privateKey = Buffer.from(
    curve.getPrivateKey().toString('base64'),
    'base64',
  ).toString('base64');
  const publicKey = Buffer.from(
    curve.getPublicKey().toString('base64'),
    'base64',
  ).toString('base64');
  return { privateKey, publicKey };
}

export function generateWireGuardConfig(
  vpnUserId: string,
  virtualIp: string,
  serverHost: string = 'localhost',
  serverPort: number = 51820,
): WireGuardConfig {
  const serverKeypair = generateKeypair();
  const clientKeypair = generateKeypair();

  const serverAllowedIps = `${virtualIp}/32`;
  const clientAllowedIps = '0.0.0.0/0, ::/0';

  const clientConfig = `[Interface]
PrivateKey = ${clientKeypair.privateKey}
Address = ${virtualIp}/24
DNS = 1.1.1.1, 8.8.8.8
MTU = 1420

[Peer]
PublicKey = ${serverKeypair.publicKey}
Endpoint = ${serverHost}:${serverPort}
AllowedIPs = ${clientAllowedIps}
PersistentKeepalive = 25
`;

  const serverConfig = `[Interface]
PrivateKey = ${serverKeypair.privateKey}
Address = 10.42.0.1/24
ListenPort = ${serverPort}
MTU = 1420

[Peer]
PublicKey = ${clientKeypair.publicKey}
AllowedIPs = ${serverAllowedIps}
`;

  log(`Generated WireGuard config for ${vpnUserId} at ${virtualIp}`);

  return {
    clientConfig,
    serverConfig,
    clientPrivateKey: clientKeypair.privateKey,
    clientPublicKey: clientKeypair.publicKey,
    serverPublicKey: serverKeypair.publicKey,
    endpoint: `${serverHost}:${serverPort}`,
    port: serverPort,
    allowedIps: clientAllowedIps,
  };
}

export function generateProxyPac(proxyHost: string, proxyPort: number): string {
  return `function FindProxyForURL(url, host) {
  // Bypass local/intranet addresses
  if (isPlainHostName(host) ||
      shExpMatch(host, "*.local") ||
      shExpMatch(host, "*.localhost") ||
      isInNet(host, "10.0.0.0", "255.0.0.0") ||
      isInNet(host, "172.16.0.0", "255.240.0.0") ||
      isInNet(host, "192.168.0.0", "255.255.0.0") ||
      isInNet(host, "127.0.0.0", "255.0.0.0") ||
      host == "localhost" ||
      dnsDomainIs(host, ".snsx.local"))
    return "DIRECT";

  // Route all other traffic through SNSX VPNX proxy
  return "PROXY ${proxyHost}:${proxyPort}; DIRECT";
}`;
}
