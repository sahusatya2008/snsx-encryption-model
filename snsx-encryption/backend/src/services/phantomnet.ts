import crypto from 'crypto';

const CELL_SIZE = 512;
const MAX_HOPS = 3;
const KEY_SIZE = 32;

export interface OnionNode {
  id: string;
  name: string;
  address: string;
  publicKey: Buffer;
}

export interface OnionCircuit {
  id: string;
  nodes: OnionNode[];
  hopKeys: Buffer[][];                                          
  createdAt: number;
  state: 'building' | 'established' | 'destroyed';
}

export interface HiddenService {
  id: string;
  onionAddress: string;
  privateKey: Buffer;
  publicKey: Buffer;
  port: number;
  createdAt: number;
}

const circuits = new Map<string, OnionCircuit>();
const hiddenServices = new Map<string, HiddenService>();
const directoryNodes: OnionNode[] = [];

function generateNodeId(): string {
  return 'node_' + crypto.randomBytes(8).toString('hex');
}

export function createDirectoryNode(name: string, address: string): OnionNode {
  const node: OnionNode = {
    id: generateNodeId(),
    name,
    address,
    publicKey: crypto.randomBytes(32),
  };
  directoryNodes.push(node);
  return node;
}

export function getDirectoryNodes(): OnionNode[] {
  if (directoryNodes.length === 0) {
    for (let i = 0; i < 5; i++) {
      createDirectoryNode(
        `relay-${i}-${crypto.randomBytes(4).toString('hex')}`,
        `${String(10 + Math.floor(Math.random() * 240))}.${String(Math.floor(Math.random() * 256))}.${String(Math.floor(Math.random() * 256))}.${String(Math.floor(Math.random() * 256))}:${String(9000 + Math.floor(Math.random() * 1000))}`,
      );
    }
  }
  return directoryNodes;
}

function deriveHopKey(sharedSecret: Buffer, direction: number): Buffer {
  const h = crypto.createHash('sha256');
  h.update(sharedSecret);
  h.update(Buffer.from([direction]));
  return h.digest();
}

function buildCircuitLayer(data: Buffer, key: Buffer): Buffer {
  const cipher = crypto.createCipheriv('aes-256-ctr', key, Buffer.alloc(16, 0));
  return Buffer.concat([cipher.update(data), cipher.final()]);
}

function peelCircuitLayer(data: Buffer, key: Buffer): Buffer {
  const decipher = crypto.createDecipheriv('aes-256-ctr', key, Buffer.alloc(16, 0));
  return Buffer.concat([decipher.update(data), decipher.final()]);
}

export function buildCircuit(hops: number = MAX_HOPS): OnionCircuit {
  const nodes = getDirectoryNodes();
  const selectedNodes: OnionNode[] = [];
  const used = new Set<number>();

  const actualHops = Math.min(hops, nodes.length, 3);
  if (actualHops < 1) throw new Error('Not enough directory nodes');

  while (selectedNodes.length < actualHops) {
    const idx = Math.floor(Math.random() * nodes.length);
    if (!used.has(idx)) {
      used.add(idx);
      selectedNodes.push(nodes[idx]);
    }
  }

  const hopKeys: Buffer[][] = [];
  for (let i = 0; i < actualHops; i++) {
    const sharedSecret = crypto.randomBytes(KEY_SIZE);
    hopKeys.push([
      deriveHopKey(sharedSecret, 0),
      deriveHopKey(sharedSecret, 1),
    ]);
  }

  const circuit: OnionCircuit = {
    id: 'circ_' + crypto.randomBytes(12).toString('hex'),
    nodes: selectedNodes,
    hopKeys,
    createdAt: Date.now(),
    state: 'established',
  };

  circuits.set(circuit.id, circuit);
  return circuit;
}

export function destroyCircuit(circuitId: string): boolean {
  const circuit = circuits.get(circuitId);
  if (!circuit) return false;
                  
  for (const keys of circuit.hopKeys) {
    for (let i = 0; i < keys.length; i++) {
      keys[i].fill(0);
    }
  }
  circuit.state = 'destroyed';
  circuits.delete(circuitId);
  return true;
}

export function onionRoute(circuitId: string, payload: Buffer): { encryptedLayers: string; usedHops: number } | null {
  const circuit = circuits.get(circuitId);
  if (!circuit || circuit.state !== 'established') return null;

  let data = payload;
  if (data.length > CELL_SIZE - 32) {
    data = data.subarray(0, CELL_SIZE - 32);
  }

  const cell = Buffer.alloc(CELL_SIZE, 0);
  data.copy(cell, 0);
  cell[CELL_SIZE - 1] = 0x01;              

  let encrypted: Buffer = cell;
  for (let i = circuit.hopKeys.length - 1; i >= 0; i--) {
    encrypted = Buffer.from(buildCircuitLayer(encrypted, circuit.hopKeys[i][0]));
  }

  return { encryptedLayers: encrypted.toString('hex'), usedHops: circuit.hopKeys.length };
}

export function receiveOnCircuit(circuitId: string, encryptedLayers: string): Buffer | null {
  const circuit = circuits.get(circuitId);
  if (!circuit || circuit.state !== 'established') return null;

  let data = Buffer.from(encryptedLayers, 'hex');

  for (let i = 0; i < circuit.hopKeys.length; i++) {
    data = Buffer.from(peelCircuitLayer(data, circuit.hopKeys[i][1]));
  }

  const endIdx = data.indexOf(0x01, CELL_SIZE - 64);
  return endIdx >= 0 ? data.subarray(0, endIdx) : data.subarray(0, CELL_SIZE - 32);
}

export function createHiddenService(port: number = 80): HiddenService {
  const keyPair = crypto.generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'der' },
    privateKeyEncoding: { type: 'pkcs8', format: 'der' },
  });

  const pubKeyHash = crypto.createHash('sha256').update(keyPair.publicKey).digest();
  const onionAddress = pubKeyHash.toString('hex').slice(0, 16) + '.onion';

  const service: HiddenService = {
    id: 'hs_' + crypto.randomBytes(8).toString('hex'),
    onionAddress,
    privateKey: keyPair.privateKey,
    publicKey: keyPair.publicKey,
    port,
    createdAt: Date.now(),
  };

  hiddenServices.set(service.id, service);
  return service;
}

export function getHiddenServices(): HiddenService[] {
  return Array.from(hiddenServices.values());
}

export function generateOnionAddress(): { onionAddress: string; privateKey: string; publicKey: string } {
  const keyPair = crypto.generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'der' },
    privateKeyEncoding: { type: 'pkcs8', format: 'der' },
  });
  const pubKeyHash = crypto.createHash('sha256').update(keyPair.publicKey).digest();
  return {
    onionAddress: pubKeyHash.toString('hex').slice(0, 16) + '.onion',
    privateKey: keyPair.privateKey.toString('hex'),
    publicKey: keyPair.publicKey.toString('hex'),
  };
}

export function getCircuitStats(): { totalCircuits: number; activeCircuits: number; averageHops: number } {
  let active = 0;
  let totalHops = 0;
  for (const c of circuits.values()) {
    if (c.state === 'established') active++;
    if (c.state === 'established' || c.state === 'building') totalHops += c.hopKeys.length;
  }
  return {
    totalCircuits: circuits.size,
    activeCircuits: active,
    averageHops: active > 0 ? Math.round(totalHops / active) : 0,
  };
}
