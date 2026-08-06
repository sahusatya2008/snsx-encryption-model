import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const KEY_DIR = path.resolve(__dirname, '../../data/keys');
const KEY_FILE = path.join(KEY_DIR, 'storage.key');
const KEY_SIZE = 32;           
const IV_SIZE = 16;               
const TAG_SIZE = 16;               
const KEY_BACKUP_FILE = path.join(KEY_DIR, 'storage.key.backup');

class StorageCrypt {
  private key: Buffer | null = null;

  constructor() {
    this.initKey();
  }

  private initKey(): void {
    if (!fs.existsSync(KEY_DIR)) {
      fs.mkdirSync(KEY_DIR, { recursive: true });
    }
    if (fs.existsSync(KEY_FILE)) {
      this.key = fs.readFileSync(KEY_FILE);
      if (this.key.length !== KEY_SIZE) {
        throw new Error(`Storage key corrupted: expected ${KEY_SIZE} bytes, got ${this.key.length}`);
      }
    } else {
      this.key = crypto.randomBytes(KEY_SIZE);
      fs.writeFileSync(KEY_FILE, this.key, { mode: 0o600 });
                   
      fs.writeFileSync(KEY_BACKUP_FILE, this.key, { mode: 0o600 });
      console.log('[StorageCrypt] AES-256 storage key generated');
    }
                           
    try {
      fs.chmodSync(KEY_FILE, 0o600);
      if (fs.existsSync(KEY_BACKUP_FILE)) fs.chmodSync(KEY_BACKUP_FILE, 0o600);
    } catch { /* best effort */ }
  }

  encrypt(plaintext: Buffer): Buffer {
    if (!this.key) throw new Error('Storage key not initialized');
    const iv = crypto.randomBytes(IV_SIZE);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.key, iv);
    const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const tag = cipher.getAuthTag();
                                                    
    return Buffer.concat([iv, tag, encrypted]);
  }

  encryptString(plaintext: string): string {
    return this.encrypt(Buffer.from(plaintext, 'utf-8')).toString('hex');
  }

  decrypt(data: Buffer): Buffer {
    if (!this.key) throw new Error('Storage key not initialized');
    if (data.length < IV_SIZE + TAG_SIZE) throw new Error('Corrupted encrypted data');
    const iv = data.subarray(0, IV_SIZE);
    const tag = data.subarray(IV_SIZE, IV_SIZE + TAG_SIZE);
    const ciphertext = data.subarray(IV_SIZE + TAG_SIZE);
    const decipher = crypto.createDecipheriv('aes-256-gcm', this.key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  }

  decryptString(hexData: string): string {
    return this.decrypt(Buffer.from(hexData, 'hex')).toString('utf-8');
  }

  hmac(data: Buffer): string {
    if (!this.key) throw new Error('Storage key not initialized');
    const hmacKey = crypto.createHash('sha256').update(this.key).digest();
    return crypto.createHmac('sha256', hmacKey).update(data).digest('hex');
  }

  verifyHmac(data: Buffer, expectedHmac: string): boolean {
    const computed = this.hmac(data);
    if (computed.length !== expectedHmac.length) return false;
    return crypto.timingSafeEqual(Buffer.from(computed), Buffer.from(expectedHmac));
  }

  secureWipe(buffer: Buffer): void {
    for (let i = 0; i < buffer.length; i++) {
      buffer[i] = 0;
    }
  }

  secureDelete(filePath: string, passes = 3): void {
    try {
      if (!fs.existsSync(filePath)) return;
      const stat = fs.statSync(filePath);
      const size = stat.size;
                                                  
      for (let pass = 0; pass < passes; pass++) {
        const randomData = crypto.randomBytes(size);
        const fd = fs.openSync(filePath, 'w');
        fs.writeSync(fd, randomData, 0, size, 0);
        fs.closeSync(fd);
        fs.fsyncSync(fd);
      }
                                   
      const zeros = Buffer.alloc(size);
      const fd = fs.openSync(filePath, 'w');
      fs.writeSync(fd, zeros, 0, size, 0);
      fs.closeSync(fd);
      fs.fsyncSync(fd);
               
      fs.unlinkSync(filePath);
    } catch (err) {
                                       
      try { fs.unlinkSync(filePath); } catch {}
    }
  }

  getKeyFingerprint(): string {
    if (!this.key) return 'uninitialized';
    return crypto.createHash('sha256').update(this.key).digest('hex').slice(0, 16);
  }
}

export const storageCrypt = new StorageCrypt();
