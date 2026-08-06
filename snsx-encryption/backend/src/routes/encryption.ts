import { Router } from 'express';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';
import * as engine from '../services/engine';
import { activityLog } from '../services/activity-log';
import { storageCrypt } from '../services/crypt';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 1073741824 } });

interface EngineState {
  config: any;
  initialized: boolean;
  keyMaterial?: Buffer;
  nonce?: Buffer;
}

let engineState: EngineState = { config: null, initialized: false };

interface CachedPayload {
  ciphertext: Buffer;
  expiresAt: number;
  hmac: string;
}
const payloadCache = new Map<string, CachedPayload>();
const CACHE_TTL = 600_000;                                                         

function getCacheKey(ciphertextHex: string): string {
  return crypto.createHash('sha256').update(ciphertextHex).digest('hex').slice(0, 32);
}

function cacheEncryptedPayload(ciphertextHex: string, payload: any): void {
  const key = getCacheKey(ciphertextHex);
  const payloadJson = Buffer.from(JSON.stringify(payload), 'utf-8');
  const encrypted = storageCrypt.encrypt(payloadJson);
  const hmac = storageCrypt.hmac(encrypted);
  payloadCache.set(key, { ciphertext: encrypted, expiresAt: Date.now() + CACHE_TTL, hmac });
  storageCrypt.secureWipe(payloadJson);
}

function getCachedPayload(ciphertextHex: string): any | null {
  const key = getCacheKey(ciphertextHex);
  const entry = payloadCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
                          
    storageCrypt.secureWipe(entry.ciphertext);
    payloadCache.delete(key);
    return null;
  }
                    
  if (!storageCrypt.verifyHmac(entry.ciphertext, entry.hmac)) {
    storageCrypt.secureWipe(entry.ciphertext);
    payloadCache.delete(key);
    return null;
  }
  try {
    const decrypted = storageCrypt.decrypt(entry.ciphertext);
    const payload = JSON.parse(decrypted.toString('utf-8'));
    storageCrypt.secureWipe(decrypted);
    return payload;
  } catch {
    storageCrypt.secureWipe(entry.ciphertext);
    payloadCache.delete(key);
    return null;
  }
}

setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of payloadCache) {
    if (now > entry.expiresAt) {
      storageCrypt.secureWipe(entry.ciphertext);
      payloadCache.delete(key);
    }
  }
}, 120_000);

router.post('/initialize', (req, res) => {
  const { keyMaterial, config } = req.body;

  if (!keyMaterial) {
    return res.status(400).json({ error: 'Key material required', code: 'ENC_001' });
  }

  const nonceHex = config?.nonce;
  engineState = {
    config: config || {
      layerCount: 10,
      fragmentSize: 4096,
      permutationRounds: 32,
      entropyAmplification: 12,
    },
    initialized: true,
    keyMaterial: Buffer.from(keyMaterial, 'hex'),
    nonce: nonceHex ? Buffer.from(nonceHex, 'hex') : undefined,
  };

  res.json({
    status: 'initialized',
    engineVersion: '1.0.0',
    sessionId: uuidv4(),
    layers: engineState.config.layerCount,
    engineMode: engine.isEngineAvailable() ? 'rust-native' : 'js-mock',
  });
});

router.post('/encrypt', upload.single('file'), async (req, res) => {
  if (!engineState.initialized) {
    return res.status(400).json({ error: 'Engine not initialized', code: 'ENC_002' });
  }

  try {
    const data = req.file ? req.file.buffer : Buffer.from(req.body.data || '', 'utf-8');
    const filename = req.file ? req.file.originalname : 'text_input';

    let ciphertext: Buffer;
    let engineMode: string;

    let encryptedPayload: any;
    let rawCiphertext: Buffer;

    if (engine.isEngineAvailable() && engineState.keyMaterial) {
      const configJson = {
        ...engineState.config,
        nonce: engineState.nonce ? Array.from(engineState.nonce) : new Array(32).fill(0),
      };
      encryptedPayload = await engine.encrypt(engineState.keyMaterial, data, configJson);
      rawCiphertext = Buffer.from(encryptedPayload.ciphertext as string, 'hex');
      engineMode = 'rust-native';
    } else {
                                                                
      rawCiphertext = Buffer.alloc(data.length);
      for (let i = 0; i < data.length; i++) {
        const k = engineState.keyMaterial![i % engineState.keyMaterial!.length];
        rawCiphertext[i] = (data[i]! ^ k!) & 0xFF;
      }
      encryptedPayload = {
        ciphertext: rawCiphertext.toString('hex'),
        version: 1,
        verificationToken: '',
      };
      engineMode = 'js-mock';
    }

    const operationId = uuidv4();

    if (rawCiphertext && encryptedPayload) {
      cacheEncryptedPayload(rawCiphertext.toString('hex'), encryptedPayload);
    }

    if (engineMode !== 'js-mock') {

      if (data) {
        const wiped = Buffer.alloc(data.length);
        wiped.fill(0);
      }
    }

    res.json({
      status: 'encrypted',
      operationId,
      filename,
      originalSize: data.length,
      encryptedSize: rawCiphertext.length,
      layers: engineState.config.layerCount,
      fragmentCount: Math.ceil(rawCiphertext.length / (engineState.config.fragmentSize || 4096)),
      timestamp: Date.now(),
      engineMode,
      encryptedPayload,
    });

    activityLog.logCrypto('encrypt', { filename, originalSize: data.length, encryptedSize: rawCiphertext.length, layers: engineState.config.layerCount, engineMode });
    console.log(`[SNSX] Encrypt: ${filename} (${data.length} bytes) -> op=${operationId} [${engineMode}]`);
  } catch (err: any) {
    console.error('[SNSX] Encrypt error:', err);
    res.status(500).json({ error: 'Encryption failed', message: err.message, code: 'ENC_003' });
  }
});

router.post('/decrypt', upload.single('file'), async (req, res) => {
  if (!engineState.initialized) {
    return res.status(400).json({ error: 'Engine not initialized', code: 'ENC_002' });
  }

  try {
    const rawHex = req.body.data || req.body.ciphertext || '';
    const data = req.file ? req.file.buffer : Buffer.from(rawHex, 'hex');
    let encryptedPayload = req.body.encryptedPayload || null;
    if (typeof encryptedPayload === 'string') {
      try { encryptedPayload = JSON.parse(encryptedPayload); } catch { encryptedPayload = null; }
    }

    if (!encryptedPayload && rawHex) {
      encryptedPayload = getCachedPayload(rawHex);
    }

    let plaintext: Buffer;
    let engineMode: string;

    if (engine.isEngineAvailable() && engineState.keyMaterial && encryptedPayload) {
      plaintext = await engine.decrypt(engineState.keyMaterial, encryptedPayload);
      engineMode = 'rust-native';
    } else {
                              
      plaintext = Buffer.alloc(data.length);
      for (let i = 0; i < data.length; i++) {
        const k = engineState.keyMaterial![i % engineState.keyMaterial!.length];
        plaintext[i] = (data[i]! ^ k!) & 0xFF;
      }
      engineMode = 'js-mock';
    }

    const operationId = uuidv4();

    const responseData = engineMode === 'rust-native' ? plaintext.toString('hex') : plaintext.toString('utf-8');

    activityLog.logCrypto('decrypt', { originalSize: plaintext.length, layers: engineState.config.layerCount, engineMode });
    res.json({
      status: 'decrypted',
      operationId,
      originalSize: plaintext.length,
      data: responseData,
      layers: engineState.config.layerCount,
      timestamp: Date.now(),
      engineMode,
    });

    storageCrypt.secureWipe(plaintext);
  } catch (err: any) {
    console.error('[SNSX] Decrypt error:', err);
    res.status(500).json({ error: 'Decryption failed', message: err.message, code: 'ENC_004' });
  }
});

router.post('/hash', async (req, res) => {
  const { data } = req.body;

  if (!data) {
    return res.status(400).json({ error: 'Data required', code: 'ENC_005' });
  }

  try {
                                                                      
    if (!engineState.initialized || !engineState.keyMaterial) {
      const defaultKey = Buffer.from('SNSX_HASH_DEFAULT_KEY_2024', 'utf-8').toString('hex');
      engineState = {
        config: engineState.config || { layerCount: 10, fragmentSize: 4096, permutationRounds: 32, entropyAmplification: 12 },
        initialized: true,
        keyMaterial: Buffer.from(defaultKey, 'hex'),
      };
    }

    let result: any;

    if (engine.isEngineAvailable() && engineState.keyMaterial) {
      result = await engine.hashData(engineState.keyMaterial, Buffer.from(data, 'utf-8'));
    } else {
                                                         
      const hashBytes = crypto.createHash('sha256').update(data).digest('hex');
      result = { hash: `snsx_${hashBytes}`, algorithm: 'SNSX-HASH-256', length: 64 };
    }

    res.json({
      ...result,
      timestamp: Date.now(),
      engineMode: engine.isEngineAvailable() ? 'rust-native' : 'js-mock',
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Hash failed', message: err.message, code: 'ENC_007' });
  }
});

router.post('/verify', async (req, res) => {
  const { data, expectedHash } = req.body;

  if (!data || !expectedHash) {
    return res.status(400).json({ error: 'Data and hash required', code: 'ENC_006' });
  }

  try {
                                                                      
    if (!engineState.initialized || !engineState.keyMaterial) {
      const defaultKey = Buffer.from('SNSX_HASH_DEFAULT_KEY_2024', 'utf-8').toString('hex');
      engineState = {
        config: engineState.config || { layerCount: 10, fragmentSize: 4096, permutationRounds: 32, entropyAmplification: 12 },
        initialized: true,
        keyMaterial: Buffer.from(defaultKey, 'hex'),
      };
    }

    let result: any;

    if (engine.isEngineAvailable() && engineState.keyMaterial) {
      result = await engine.verifyData(engineState.keyMaterial, Buffer.from(data, 'utf-8'), expectedHash);
    } else {
                         
      const computedHash = crypto.createHash('sha256').update(data).digest('hex');
      result = { verified: `snsx_${computedHash}` === expectedHash, algorithm: 'SNSX-HASH-256' };
    }

    res.json({
      ...result,
      timestamp: Date.now(),
      engineMode: engine.isEngineAvailable() ? 'rust-native' : 'js-mock',
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Verification failed', message: err.message, code: 'ENC_008' });
  }
});

export { router as encryptionRoutes };
