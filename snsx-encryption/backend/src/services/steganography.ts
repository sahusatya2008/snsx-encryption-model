import { PNG } from 'pngjs';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import sharp from 'sharp';

const MAGIC = Buffer.from([0x53, 0x4E, 0x53, 0x58]);          
const PBKDF2_ITER = 100_000;
const KEY_LEN = 32;
const SALT_LEN = 16;
const IV_LEN = 12;
const TAG_LEN = 16;
const LEN_FIELD = 4;                                          
const HEADER_BYTES = LEN_FIELD + MAGIC.length + SALT_LEN + IV_LEN + TAG_LEN;                     

const STEGO_DIR = path.resolve(__dirname, '../../data/stego');

function ensureDir() {
  if (!fs.existsSync(STEGO_DIR)) {
    fs.mkdirSync(STEGO_DIR, { recursive: true, mode: 0o700 });
  }
}

function deriveKey(password: string, salt: Buffer): Buffer {
  return crypto.pbkdf2Sync(password, salt, PBKDF2_ITER, KEY_LEN, 'sha512');
}

export interface EncodeResult {
  stegoBuffer: Buffer;
}

export interface DecodeResult {
  type: 'text' | 'file';
  text?: string;
  fileBuffer?: Buffer;
  fileName?: string;
}

export async function encodeImage(
  coverPath: string,
  payload: Buffer,
  payloadType: 'text' | 'file',
  password: string,
  fileName?: string
): Promise<EncodeResult> {
  ensureDir();

  const sharpImg = sharp(coverPath);
  const metadata = await sharpImg.metadata();
  const { data, info } = await sharpImg
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const width = info.width;
  const height = info.height;
  const pixels = data;                             

  const salt = crypto.randomBytes(SALT_LEN);
  const iv = crypto.randomBytes(IV_LEN);
  const key = deriveKey(password, salt);

  const typeByte = Buffer.from([payloadType === 'text' ? 0x01 : 0x02]);
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(payload.length);
  const plaintext = Buffer.concat([typeByte, lenBuf, payload]);

  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const packetCore = Buffer.concat([MAGIC, salt, iv, authTag, encrypted]);
  const totalLen = LEN_FIELD + packetCore.length;
  const lenField = Buffer.alloc(LEN_FIELD);
  lenField.writeUInt32BE(totalLen);
  const packet = Buffer.concat([lenField, packetCore]);

  const totalBits = packet.length * 8;
  const totalChannels = width * height * 4;        

  if (totalBits > totalChannels) {
    throw new Error(
      `Image too small. Need ${totalBits} bits (${Math.ceil(totalBits / 4)} pixels) but only have ${totalChannels} channels (${width * height} px).`
    );
  }

  for (let i = 0; i < totalBits; i++) {
    const byteIdx = Math.floor(i / 8);
    const bitIdx = i % 8;
    const bit = (packet[byteIdx] >> bitIdx) & 1;

    const channelIdx = i;                                     
    pixels[channelIdx] = (pixels[channelIdx] & 0xFE) | bit;
  }

  const png = new PNG({ width, height });
  png.data = Buffer.from(pixels);

  const stegoBuffer = PNG.sync.write(png);

  if (payloadType === 'file' && fileName) {
    const hash = crypto.createHash('sha256').update(stegoBuffer).digest('hex').slice(0, 16);
    const metaPath = path.join(STEGO_DIR, `${hash}.meta`);
    fs.writeFileSync(metaPath, JSON.stringify({ fileName, createdAt: Date.now() }), 'utf-8');
  }

  return { stegoBuffer };
}

export async function decodeImage(
  stegoPath: string,
  password: string
): Promise<DecodeResult> {
  ensureDir();

  const stegoFileBuffer = fs.readFileSync(stegoPath);
  const png = PNG.sync.read(stegoFileBuffer);
  const pixels = png.data;
  const width = png.width;
  const height = png.height;
  const totalChannels = width * height * 4;

  const maxPacketBytes = Math.floor(totalChannels / 8);
  const rawBuffer = Buffer.alloc(maxPacketBytes);
  for (let i = 0; i < maxPacketBytes * 8; i++) {
    const channelIdx = i;
    const byteIdx = Math.floor(i / 8);
    const bitIdx = i % 8;
    const bit = pixels[channelIdx] & 1;
    rawBuffer[byteIdx] = (rawBuffer[byteIdx] & ~(1 << bitIdx)) | (bit << bitIdx);
  }

  const totalLen = rawBuffer.readUInt32BE(0);
  if (totalLen < HEADER_BYTES || totalLen > maxPacketBytes) {
    throw new Error('No hidden data found in this image. The image may not contain SNSX-encoded data.');
  }

  const packetBuffer = rawBuffer.subarray(0, totalLen);

  const magic = packetBuffer.subarray(LEN_FIELD, LEN_FIELD + MAGIC.length);
  if (!magic.equals(MAGIC)) {
    throw new Error('No hidden data found in this image. The image may not contain SNSX-encoded data.');
  }

  const dataStart = LEN_FIELD + MAGIC.length;     
  const salt = packetBuffer.subarray(dataStart, dataStart + SALT_LEN);
  const iv = packetBuffer.subarray(dataStart + SALT_LEN, dataStart + SALT_LEN + IV_LEN);
  const authTag = packetBuffer.subarray(dataStart + SALT_LEN + IV_LEN, dataStart + SALT_LEN + IV_LEN + TAG_LEN);
  const encrypted = packetBuffer.subarray(HEADER_BYTES);                                 

  const key = deriveKey(password, salt);

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);

  let plaintext: Buffer;
  try {
    plaintext = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  } catch {
    throw new Error('Decryption failed. Wrong password or the data has been corrupted.');
  }

  const payloadType = plaintext[0];
  const payloadLen = plaintext.readUInt32BE(1);
  const payload = plaintext.subarray(5, 5 + payloadLen);

  try {
    const hash = crypto.createHash('sha256').update(stegoFileBuffer).digest('hex').slice(0, 16);
    const metaPath = path.join(STEGO_DIR, `${hash}.meta`);
    if (fs.existsSync(metaPath)) {
      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
      fs.unlinkSync(metaPath);
      if (payloadType === 0x02 && meta.fileName) {
        return { type: 'file', fileBuffer: payload, fileName: meta.fileName };
      }
    }
                                   
    try { fs.unlinkSync(stegoPath); } catch {}
  } catch {}

  if (payloadType === 0x01) {
    return { type: 'text', text: payload.toString('utf-8') };
  }

  return { type: 'file', fileBuffer: payload, fileName: 'hidden_file' };
}
