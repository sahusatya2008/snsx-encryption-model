import { Router } from 'express';
import multer from 'multer';
import crypto from 'crypto';
import * as engine from '../services/engine';
import { secureStorage } from '../services/secure-storage';
import { activityLog } from '../services/activity-log';
import { storageCrypt } from '../services/crypt';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 1073741824 } });

function deriveKey(password: string): Buffer {
  const salt = crypto.createHash('sha256').update('SNSX_SHARE_V2_KEY_DERIVATION').digest().slice(0, 16);
  return crypto.pbkdf2Sync(password, salt, 200000, 32, 'sha512');
}

router.post('/encrypt', upload.single('file'), async (req, res) => {
  try {
    const file = req.file;
    const password = req.body.password || '';

    if (!file) {
      return res.status(400).json({ error: 'File required', code: 'SHR_001' });
    }
    if (!password || password.length < 4) {
      return res.status(400).json({ error: 'Password must be 4+ characters', code: 'SHR_002' });
    }

    const key = deriveKey(password);
    const data = file.buffer;

    let encryptedPayload: any;

    if (engine.isEngineAvailable()) {
      const configJson = {
        layerCount: 10,
        fragmentSize: 4096,
        permutationRounds: 32,
        entropyAmplification: 12,
        memoryBound: false,
        timeDependent: true,
        hardwareBind: false,
        nonce: new Array(32).fill(0),
      };
      encryptedPayload = await engine.encrypt(key, data, configJson);
    } else {
                
      const ciphertext = Buffer.alloc(data.length);
      for (let i = 0; i < data.length; i++) {
        ciphertext[i] = data[i] ^ key[i % key.length];
      }
      encryptedPayload = {
        ciphertext: ciphertext.toString('hex'),
        version: 1,
        verificationToken: '',
        header: { layer_count: 10, timestamp: Date.now() },
      };
    }

    const shareCode = secureStorage.generateShareCode();
    secureStorage.store(shareCode, file.originalname, password, encryptedPayload);

    activityLog.logCrypto('secure_share_encrypt', { filename: file.originalname, originalSize: data.length, engineMode: engine.isEngineAvailable() ? 'rust-native' : 'js-mock' });

    console.log(`[SecureShare] Encrypted: ${file.originalname} (${data.length} bytes) -> ${shareCode}`);

    storageCrypt.secureWipe(key);

    res.json({
      status: 'encrypted',
      shareCode,
      filename: file.originalname,
      originalSize: data.length,
      encryptedSize: encryptedPayload.ciphertext ? encryptedPayload.ciphertext.length / 2 : 0,
      engineMode: engine.isEngineAvailable() ? 'rust-native' : 'js-mock',
      expiresIn: '24 hours',
      message: 'File encrypted and stored securely. After first download, it will be permanently deleted.',
    });
  } catch (err: any) {
    console.error('[SecureShare] Encrypt error:', err);
    res.status(500).json({ error: 'Encryption failed', message: err.message, code: 'SHR_003' });
  }
});

router.post('/decrypt', async (req, res) => {
  try {
    const { shareCode, password } = req.body;

    if (!shareCode || !password) {
      return res.status(400).json({ error: 'Share code and password required', code: 'SHR_004' });
    }

    const result = secureStorage.retrieve(shareCode, password);
    if (!result) {
      return res.status(404).json({
        error: 'File not found. It may have already been downloaded, expired, or the password is incorrect.',
        code: 'SHR_005',
      });
    }

    const { payload, originalName } = result;
    const key = deriveKey(password);

    let plaintext: Buffer;

    if (engine.isEngineAvailable()) {
      plaintext = await engine.decrypt(key, payload);
    } else {
                            
      const ciphertext = Buffer.from(payload.ciphertext as string, 'hex');
      plaintext = Buffer.alloc(ciphertext.length);
      for (let i = 0; i < ciphertext.length; i++) {
        plaintext[i] = ciphertext[i] ^ key[i % key.length];
      }
    }

    secureStorage.markDownloaded(shareCode);

    activityLog.logCrypto('secure_share_decrypt', { originalSize: plaintext.length, engineMode: engine.isEngineAvailable() ? 'rust-native' : 'js-mock' });

    console.log(`[SecureShare] Decrypted: (${plaintext.length} bytes) <- ${shareCode} [DELETED]`);

    const hexData = plaintext.toString('hex');

    storageCrypt.secureWipe(plaintext);
    storageCrypt.secureWipe(key);

    res.json({
      status: 'decrypted',
      filename: originalName,
      originalSize: plaintext.length,
      data: hexData,
      engineMode: engine.isEngineAvailable() ? 'rust-native' : 'js-mock',
      deleted: true,
      message: 'File decrypted and permanently deleted from server.',
    });
  } catch (err: any) {
    console.error('[SecureShare] Decrypt error:', err);
    res.status(500).json({ error: 'Decryption failed', message: err.message, code: 'SHR_006' });
  }
});

export { router as secureShareRoutes };
