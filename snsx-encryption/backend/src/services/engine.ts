import { spawn, ChildProcess } from 'child_process';
import path from 'path';

let engineProcess: ChildProcess | null = null;
let engineAvailable = false;
let pendingRequests: Map<string, { resolve: (v: any) => void; reject: (e: any) => void }> = new Map();
let requestIdCounter = 0;
let buffer = '';

function getEnginePath(): string | null {
                           
  const candidates = [
    path.join(__dirname, '..', '..', '..', 'engine', 'target', 'release', 'snsx-engine'),
    path.join(__dirname, '..', '..', '..', 'engine', 'target', 'debug', 'snsx-engine'),
  ];

  for (const p of candidates) {
    try {
      require('fs').accessSync(p, require('fs').constants.X_OK);
      return p;
    } catch { }
  }

  try {
    const which = require('child_process').execSync('which snsx-engine 2>/dev/null', { encoding: 'utf8' }).trim();
    if (which) return which;
  } catch { }

  return null;
}

export function isEngineAvailable(): boolean {
  return engineAvailable;
}

export function startEngine(): boolean {
  const enginePath = getEnginePath();
  if (!enginePath) {
    console.log('[SNSX Engine] Rust engine binary not found — using JS mock');
    return false;
  }

  try {
    engineProcess = spawn(enginePath, [], {
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    engineProcess.stdout?.on('data', (data: Buffer) => {
      buffer += data.toString();
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        if (!line.trim()) continue;
        let response: any;
        try {
          response = JSON.parse(line);
        } catch {
          console.error(`[SNSX Engine] Failed to parse engine output: ${line.substring(0, 200)}`);
          continue;
        }
        const id = response._id;
        if (id !== undefined && pendingRequests.has(id)) {
          const { resolve } = pendingRequests.get(id)!;
          pendingRequests.delete(id);
          resolve(response);
        } else if (response.error) {
          console.error(`[SNSX Engine] Unmatched error: ${response.error}${id ? ` (id=${id})` : ''}`);
        }
      }
    });

    engineProcess.stderr?.on('data', (data: Buffer) => {
      console.error(`[SNSX Engine] ${data.toString().trim()}`);
    });

    engineProcess.on('exit', (code) => {
      console.log(`[SNSX Engine] process exited with code ${code}`);
      engineAvailable = false;
      engineProcess = null;
                                    
      for (const [id, { reject }] of pendingRequests) {
        reject(new Error('Engine process exited'));
        pendingRequests.delete(id);
      }
    });

    engineAvailable = true;
    console.log(`[SNSX Engine] Started (binary: ${enginePath})`);
    return true;
  } catch (err: any) {
    console.error(`[SNSX Engine] Failed to start: ${err.message}`);
    return false;
  }
}

function sendRequest(cmd: string, params: Record<string, any>, timeoutMs?: number): Promise<any> {
  return new Promise((resolve, reject) => {
    if (!engineProcess || !engineAvailable) {
      reject(new Error('Engine not available'));
      return;
    }

    const id = String(++requestIdCounter);
    const request = { ...params, _id: id };

    pendingRequests.set(id, { resolve, reject });
    engineProcess.stdin!.write(JSON.stringify(request) + '\n');

    const timeout = timeoutMs ?? 30000;
    setTimeout(() => {
      if (pendingRequests.has(id)) {
        pendingRequests.delete(id);
        reject(new Error('Request timeout'));
      }
    }, timeout);
  });
}

function convertVecU8ToHex(val: any): any {
  if (Array.isArray(val) && val.length > 0 && typeof val[0] === 'number') {
    return Buffer.from(val).toString('hex');
  }
  return val;
}

function convertPayloadFields(obj: any): any {
  if (!obj || typeof obj !== 'object') return obj;
  const result: any = Array.isArray(obj) ? [] : {};
  for (const [key, val] of Object.entries(obj)) {
    if (Array.isArray(val) && val.length > 0 && typeof val[0] === 'number') {
      result[key] = Buffer.from(val as number[]).toString('hex');
    } else if (typeof val === 'object' && val !== null) {
      result[key] = convertPayloadFields(val);
    } else {
      result[key] = val;
    }
  }
  return result;
}

export async function encrypt(key: Buffer, data: Buffer, config: any): Promise<any> {
  const configJson: any = {};

  if (config) {
    configJson.layerCount = config.layerCount ?? 10;
    configJson.fragmentSize = config.fragmentSize ?? 4096;
    configJson.permutationRounds = config.permutationRounds ?? 32;
    configJson.entropyAmplification = config.entropyAmplification ?? 12;
    configJson.memoryBound = config.memoryBound ?? false;
    configJson.timeDependent = config.timeDependent ?? true;
    configJson.hardwareBind = config.hardwareBind ?? false;
    configJson.nonce = config.nonce ?? new Array(32).fill(0);
  }

  const response = await sendRequest('encrypt', {
    cmd: 'encrypt',
    key: key.toString('hex'),
    data: data.toString('hex'),
    config: configJson,
  });

  if (response.error) {
    throw new Error(response.error);
  }

  return convertPayloadFields(response);
}

function convertHexToVecU8(obj: any): any {
  if (!obj || typeof obj !== 'object') return obj;
  if (typeof obj === 'string' && /^[0-9a-fA-F]+$/.test(obj) && obj.length % 2 === 0) {
    return obj;
  }
  const result: any = Array.isArray(obj) ? [] : {};
  for (const [key, val] of Object.entries(obj)) {
                                                                 
    if (typeof val === 'string' && /^[0-9a-fA-F]+$/.test(val) && val.length % 2 === 0) {
      result[key] = Array.from(Buffer.from(val, 'hex'));
    } else if (typeof val === 'object' && val !== null) {
      result[key] = convertHexToVecU8(val);
    } else {
      result[key] = val;
    }
  }
  return result;
}

export async function decrypt(key: Buffer, payload: any): Promise<Buffer> {
                                                                        
  const rustPayload = convertHexToVecU8(payload);

  const response = await sendRequest('decrypt', {
    cmd: 'decrypt',
    key: key.toString('hex'),
    payload: JSON.stringify(rustPayload),
    config: {
      layerCount: payload.header?.layer_count ?? 10,
      fragmentSize: 4096,
      permutationRounds: 32,
      entropyAmplification: 12,
      memoryBound: false,
      timeDependent: true,
      hardwareBind: false,
      nonce: new Array(32).fill(0),
    },
  });

  if (response.error) {
    throw new Error(response.error);
  }

  return Buffer.from(response.plaintext as string, 'hex');
}

export async function getEntropyStatus(timeoutMs?: number): Promise<any> {
  const response = await sendRequest('entropy_status', {
    cmd: 'entropy_status',
    amplification: 12,
  }, timeoutMs);

  if (response.error) {
    throw new Error(response.error);
  }

  if (response.randomBytes) {
    const buf = Buffer.from(response.randomBytes as string, 'hex');
    response.randomValues = Array.from(buf).map(b => b / 255.0);
  }

  return response;
}

export async function hashData(key: Buffer, data: Buffer): Promise<any> {
  const response = await sendRequest('hash', {
    cmd: 'hash',
    key: key.toString('hex'),
    data: data.toString('hex'),
  });

  if (response.error) {
    throw new Error(response.error);
  }

  return response;
}

export async function verifyData(key: Buffer, data: Buffer, expectedHash: string): Promise<any> {
  const response = await sendRequest('verify', {
    cmd: 'verify',
    key: key.toString('hex'),
    data: data.toString('hex'),
    expectedHash,
  });

  if (response.error) {
    throw new Error(response.error);
  }

  return response;
}

export function sendEngineRequest(cmd: string, params: Record<string, any> = {}): Promise<any> {
  return sendRequest(cmd, params);
}

export function stopEngine(): void {
  if (engineProcess) {
    engineProcess.kill();
    engineProcess = null;
    engineAvailable = false;
  }
}
