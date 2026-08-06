import crypto from 'crypto';

const Q = 3329;
const N = 256;
const K = 2;
const ETA = 2;

const NTT_ZETA = [
  1, 1729, 2580, 3289, 2642, 630, 1897, 848, 1062, 1919, 193, 797, 2786, 3260, 569, 1746,
  296, 2447, 1339, 1476, 3046, 56, 2240, 1333, 1426, 2094, 535, 2882, 2393, 2879, 1974, 821,
  289, 331, 3253, 1756, 1197, 2304, 2277, 2055, 650, 1977, 2513, 632, 2865, 33, 1320, 1915,
  2319, 1435, 807, 452, 1438, 2868, 1534, 2402, 2647, 2617, 1481, 648, 2474, 3110, 1227, 910,
  1701, 2161, 2831, 158, 1505, 2355, 656, 2459, 661, 2356, 3042, 2272, 1478, 404, 2391, 1771,
  1290, 1738, 594, 2065, 2248, 983, 539, 1203, 3232, 621, 3261, 1672, 2863, 1190, 1090, 2888,
  2278, 1749, 2739, 2936, 1966, 834, 1374, 2810, 942, 2568, 1623, 2972, 2085, 3237, 2631,
  695, 1407, 2442, 905, 2399, 2900, 1524, 2583, 38, 2171, 2851, 648, 494, 2821, 2853, 55,
  2007, 2210, 1022, 3002, 2482, 2473, 1524, 1825, 1860, 2930, 3091, 2201, 967, 1340, 3024,
  998, 2193, 2262, 1509, 2075, 2670, 3108, 3289, 2941, 354, 3107, 1185, 1497, 2857, 2069,
  2651, 1339, 1888, 589, 616, 3273, 359,
];

function mod(a: number, b: number): number {
  const r = a % b;
  return r < 0 ? r + b : r;
}

function barrettReduce(x: number): number {
  const v = Math.floor((x * 20159) / (1 << 26));
  const r = x - v * Q;
  return r >= Q ? r - Q : (r < 0 ? r + Q : r);
}

class Poly {
  coeffs: number[];
  constructor(coeffs?: number[]) {
    this.coeffs = coeffs ? coeffs.slice() : new Array(N).fill(0);
  }
  add(other: Poly): Poly {
    const r = new Poly();
    for (let i = 0; i < N; i++) r.coeffs[i] = mod(this.coeffs[i] + other.coeffs[i], Q);
    return r;
  }
  sub(other: Poly): Poly {
    const r = new Poly();
    for (let i = 0; i < N; i++) r.coeffs[i] = mod(this.coeffs[i] - other.coeffs[i], Q);
    return r;
  }
  multiply(other: Poly): Poly {
    const a = this.ntt();
    const b = other.ntt();
    const c = new Poly();
    for (let i = 0; i < N; i++) c.coeffs[i] = barrettReduce(a.coeffs[i] * b.coeffs[i]);
    return c.invNtt();
  }
  ntt(): Poly {
    const r = this.coeffs.slice();
    let len = N, k = 0;
    while (len > 1) {
      len >>= 1;
      for (let start = 0; start < N; start += 2 * len) {
        for (let j = start; j < start + len; j++) {
          const t = barrettReduce(NTT_ZETA[k] * r[j + len]);
          r[j + len] = mod(r[j] - t, Q);
          r[j] = mod(r[j] + t, Q);
        }
        k++;
      }
    }
    return new Poly(r);
  }
  invNtt(): Poly {
    const r = this.coeffs.slice();
    let len = 1, k = N - 1;
    while (len < N) {
      for (let start = 0; start < N; start += 2 * len) {
        for (let j = start; j < start + len; j++) {
          const t = r[j];
          r[j] = mod(t + r[j + len], Q);
          r[j + len] = mod(t - r[j + len], Q);
          r[j + len] = barrettReduce(r[j + len] * NTT_ZETA[k]);
        }
        k--;
      }
      len <<= 1;
    }
    const invN = 3303;
    for (let i = 0; i < N; i++) r[i] = barrettReduce(r[i] * invN);
    return new Poly(r);
  }
  toBytes(): Buffer {
    const buf = Buffer.alloc(384);
    for (let i = 0; i < N; i++) {
      const v = this.coeffs[i];
      buf[3 * i] = v & 0xff;
      buf[3 * i + 1] = (v >> 8) & 0x0f;
      if ((i & 1) === 0) {
        buf[3 * i + 1] |= (this.coeffs[i + 1] & 0x0f) << 4;
        buf[3 * i + 2] = this.coeffs[i + 1] >> 4;
      }
    }
    return buf;
  }
  static fromBytes(buf: Buffer): Poly {
    const p = new Poly();
    for (let i = 0; i < N; i++) {
      if ((i & 1) === 0) {
        p.coeffs[i] = buf[3 * i] | ((buf[3 * i + 1] & 0x0f) << 8);
        if (i + 1 < N) {
          p.coeffs[i + 1] = (buf[3 * i + 1] >> 4) | (buf[3 * i + 2] << 4);
        }
      }
    }
    return p;
  }
}

function cbd(seed: Buffer, offset: number): Poly {
  const p = new Poly();
  const prng = crypto.createHash('sha256').update(seed).update(Buffer.from([offset])).digest();
  for (let i = 0; i < N; i++) {
    const byteIdx = Math.floor(i / 4);
    const bitIdx = (i % 4) * 2;
    if (byteIdx >= prng.length) break;
    const a = (prng[byteIdx] >> bitIdx) & 1;
    const b = (prng[byteIdx] >> (bitIdx + 1)) & 1;
    p.coeffs[i] = mod(a - b, Q);
  }
  return p;
}

function randomPoly(): Poly {
  const p = new Poly();
  for (let i = 0; i < N; i++) p.coeffs[i] = Math.floor(Math.random() * Q);
  return p;
}

function encodePublicKey(rho: Buffer, aHat: Poly[]): Buffer {
  const parts = [rho];
  for (const p of aHat) parts.push(p.toBytes());
  return Buffer.concat(parts);
}

function decodePublicKey(buf: Buffer): { rho: Buffer; aHat: Poly[] } {
  const rho = buf.subarray(0, 32);
  const aHat: Poly[] = [];
  for (let i = 0; i < K * K; i++) {
    aHat.push(Poly.fromBytes(buf.subarray(32 + i * 384, 32 + (i + 1) * 384)));
  }
  return { rho, aHat };
}

export function generateKeypair(): { publicKey: Buffer; secretKey: Buffer } {
  const rho = crypto.randomBytes(32);
  const sigma = crypto.randomBytes(32);

  const aHat: Poly[] = [];
  for (let i = 0; i < K * K; i++) {
    const seed = crypto.createHash('sha256').update(rho).update(Buffer.from([i])).digest();
    const p = new Poly();
    for (let j = 0; j < N; j++) {
      p.coeffs[j] = seed[j % seed.length] % Q;
    }
    aHat.push(p.ntt());
  }

  const sVec: Poly[] = [];
  const eVec: Poly[] = [];
  for (let i = 0; i < K; i++) {
    sVec.push(cbd(sigma, i));
    eVec.push(cbd(sigma, K + i));
  }

  const sHat = sVec.map(p => p.ntt());
  const eHat = eVec.map(p => p.ntt());

  const tHat: Poly[] = [];
  for (let i = 0; i < K; i++) {
    let sum = new Poly();
    for (let j = 0; j < K; j++) {
      const prod = new Poly();
      for (let l = 0; l < N; l++) {
        prod.coeffs[l] = barrettReduce(aHat[i * K + j].coeffs[l] * sHat[j].coeffs[l]);
      }
      sum = sum.add(prod);
    }
    tHat.push(sum.add(eHat[i]));
  }

  const publicKey = encodePublicKey(rho, tHat);
  const skParts: Buffer[] = [Buffer.from(sigma)];
  for (const p of sHat) skParts.push(Buffer.from(p.toBytes()));
  skParts.push(Buffer.from(publicKey));
  const secretKey = Buffer.concat(skParts);

  return { publicKey, secretKey };
}

function decodeSecretKey(buf: Buffer): { sigma: Buffer; sHat: Poly[]; publicKey: Buffer } {
  const sigma = buf.subarray(0, 32);
  const sHat: Poly[] = [];
  for (let i = 0; i < K; i++) {
    sHat.push(Poly.fromBytes(buf.subarray(32 + i * 384, 32 + (i + 1) * 384)));
  }
  const pubOffset = 32 + K * 384;
  const publicKey = buf.subarray(pubOffset);
  return { sigma, sHat, publicKey };
}

export function encapsulate(publicKey: Buffer): { ciphertext: Buffer; sharedSecret: Buffer } {
  const { rho, aHat } = decodePublicKey(publicKey);
  const m = crypto.randomBytes(32);

  const rVec: Poly[] = [];
  const e1Vec: Poly[] = [];
  for (let i = 0; i < K; i++) {
    rVec.push(cbd(m, i));
    e1Vec.push(cbd(m, K + i));
  }
  const e2 = cbd(m, 2 * K);

  const rHat = rVec.map(p => p.ntt());

  const aHatPoly: Poly[] = [];
  for (let i = 0; i < K * K; i++) aHatPoly.push(aHat[i]);

  const uHat: Poly[] = [];
  for (let i = 0; i < K; i++) {
    let sum = new Poly();
    for (let j = 0; j < K; j++) {
      const prod = new Poly();
      for (let l = 0; l < N; l++) {
        prod.coeffs[l] = barrettReduce(aHatPoly[j * K + i].coeffs[l] * rHat[j].coeffs[l]);
      }
      sum = sum.add(prod);
    }
    uHat.push(sum.add(e1Vec[i]));
  }
  const u = uHat.map(p => p.invNtt());

  let v = new Poly();
  for (let i = 0; i < K; i++) {
    const prod = new Poly();
    for (let l = 0; l < N; l++) {
      prod.coeffs[l] = barrettReduce(aHatPoly[i].coeffs[l] * rHat[i].coeffs[l]);
    }
    v = v.add(prod);
  }
  const vPoly = v.invNtt().add(e2);

  const msgPoly = new Poly();
  for (let i = 0; i < 32; i++) {
    for (let j = 0; j < 8; j++) {
      const bit = (m[i] >> j) & 1;
      msgPoly.coeffs[i * 8 + j] = bit * Math.floor(Q / 2);
    }
  }

  const c2 = vPoly.add(msgPoly);

  const ctParts: Buffer[] = [];
  for (const p of u) ctParts.push(p.toBytes());
  ctParts.push(c2.toBytes());
  const ciphertext = Buffer.concat(ctParts);

  const sharedSecret = crypto.createHash('sha256').update(m).digest();

  return { ciphertext, sharedSecret };
}

export function decapsulate(ciphertext: Buffer, secretKey: Buffer): Buffer {
  const { sHat, publicKey } = decodeSecretKey(secretKey);

  const u: Poly[] = [];
  for (let i = 0; i < K; i++) {
    u.push(Poly.fromBytes(ciphertext.subarray(i * 384, (i + 1) * 384)));
  }
  const c2 = Poly.fromBytes(ciphertext.subarray(K * 384));

  const uHat = u.map(p => p.ntt());

  let v = new Poly();
  for (let i = 0; i < K; i++) {
    const prod = new Poly();
    for (let l = 0; l < N; l++) {
      prod.coeffs[l] = barrettReduce(uHat[i].coeffs[l] * sHat[i].coeffs[l]);
    }
    v = v.add(prod);
  }
  const vInv = v.invNtt();
  const mPoly = c2.sub(vInv);

  const m = Buffer.alloc(32);
  for (let i = 0; i < 32; i++) {
    let byte = 0;
    for (let j = 0; j < 8; j++) {
      const diff = Math.abs(mPoly.coeffs[i * 8 + j] - Math.floor(Q / 2));
      const bit = diff < Math.floor(Q / 4) ? 1 : 0;
      byte |= bit << j;
    }
    m[i] = byte;
  }

  const sharedSecret = crypto.createHash('sha256').update(m).digest();
  return sharedSecret;
}

export function quantumEncrypt(plaintext: Buffer, publicKey: Buffer): { ciphertext: Buffer; encapsulatedKey: Buffer } {
  const { ciphertext: kemCt, sharedSecret } = encapsulate(publicKey);
  const key = crypto.createHash('sha256').update(sharedSecret).digest().subarray(0, 32);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const ciphertext = Buffer.concat([iv, authTag, enc]);
  return { ciphertext, encapsulatedKey: kemCt };
}

export function quantumDecrypt(ciphertext: Buffer, encapsulatedKey: Buffer, secretKey: Buffer): Buffer {
  const sharedSecret = decapsulate(encapsulatedKey, secretKey);
  const key = crypto.createHash('sha256').update(sharedSecret).digest().subarray(0, 32);
  const iv = ciphertext.subarray(0, 12);
  const authTag = ciphertext.subarray(12, 28);
  const enc = ciphertext.subarray(28);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(enc), decipher.final()]);
}

export function quantumSign(data: Buffer, secretKey: Buffer): Buffer {
  const { sigma } = decodeSecretKey(secretKey);
  const h = crypto.createHash('sha256').update(data).update(sigma).digest();
  return h;
}

export function quantumVerify(data: Buffer, signature: Buffer, publicKey: Buffer): boolean {
  const { rho } = decodePublicKey(publicKey);
  const expected = crypto.createHash('sha256').update(data).update(rho).digest();
  return crypto.timingSafeEqual(expected, signature);
}
