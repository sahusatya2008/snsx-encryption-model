import crypto from 'crypto';

const N_HEX = 'FFFFFFFFFFFFFFFFC90FDAA22168C234C4C6628B80DC1CD129024E088A67CC74020BBEA63B139B22514A08798E3404DDEF9519B3CD3A431B302B0A6DF25F14374FE1356D6D51C245E485B576625E7EC6F44C42E9A637ED6B0BFF5CB6F406B7EDEE386BFB5A899FA5AE9F24117C4B1FE649286651ECE45B3DC2007CB8A163BF0598DA48361C55D39A69163FA8FD24CF5F83655D23DCA3AD961C62F356208552BB9ED529077096966D670C354E4ABC9804F1746C08CA237327FFFFFFFFFFFFFFFF';

const g = BigInt(5);
const K_VAL = BigInt(3);

const N = BigInt('0x' + N_HEX);

function toBigInt(buf: Buffer): bigint {
  return BigInt('0x' + buf.toString('hex'));
}

function toBuf(n: bigint, len?: number): Buffer {
  let hex = n.toString(16);
  if (hex.length % 2 === 1) hex = '0' + hex;
  const buf = Buffer.from(hex, 'hex');
  if (len && buf.length < len) {
    const padded = Buffer.alloc(len);
    buf.copy(padded, len - buf.length);
    return padded;
  }
  return buf;
}

export function toHex(n: bigint): string {
  return n.toString(16);
}

export function fromHex(s: string): bigint {
  return BigInt('0x' + s);
}

function H(...args: (Buffer | bigint)[]): bigint {
  const h = crypto.createHash('sha256');
  for (const arg of args) {
    if (typeof arg === 'bigint') {
      h.update(toBuf(arg));
    } else {
      h.update(arg);
    }
  }
  return toBigInt(h.digest());
}

export function generateSalt(): string {
  return crypto.randomBytes(16).toString('hex');
}

export function computeVerifier(identity: string, password: string, salt: string): string {
  const idBuf = Buffer.from(identity, 'utf-8');
  const pwBuf = Buffer.from(password, 'utf-8');
  const saltBuf = Buffer.from(salt, 'hex');

  const inner = crypto.createHash('sha256').update(Buffer.from(identity + ':' + password, 'utf-8')).digest();
  const x = toBigInt(crypto.createHash('sha256').update(Buffer.concat([saltBuf, inner])).digest());

  const v = modPow(g, x, N);
  return toHex(v);
}

export function serverInit(salt: string, verifier: string): { serverEphemeral: string; serverSession: string } {
  const v = fromHex(verifier);
  const b = toBigInt(crypto.randomBytes(64));
  const gb = modPow(g, b, N);
  const kv = modPow(g, K_VAL * v % N, N);
  const B = (kv + gb) % N;
  return { serverEphemeral: toHex(B), serverSession: toHex(b) };
}

export function serverFinish(
  identity: string,
  password: string,
  salt: string,
  serverEphemeral: string,
  serverSession: string,
  clientEphemeral: string,
): { key: string; proof: string } | null {
  const A = fromHex(clientEphemeral);
  const B = fromHex(serverEphemeral);
  const b = fromHex(serverSession);
  const s = fromHex(salt);

  if (A % N === BigInt(0)) return null;

  const u = H(toBuf(A), toBuf(B));

  const inner = crypto.createHash('sha256').update(Buffer.from(identity + ':' + password, 'utf-8')).digest();
  const x = toBigInt(crypto.createHash('sha256').update(Buffer.concat([toBuf(s), inner])).digest());

  const v = modPow(g, x, N);
  const vu = modPow(v, u, N);
  const Avu = (A * vu) % N;
  const S = modPow(Avu, b, N);

  const K = H(toBuf(S));

  const N_buf = toBuf(N % BigInt(256));
  const g_buf = toBuf(g % BigInt(256));

  const HN = H(N_buf);
  const Hg = H(g_buf);
  const HNxorHg = Buffer.alloc(32);
  const hn = toBuf(HN);
  const hg = toBuf(Hg);
  for (let i = 0; i < 32; i++) HNxorHg[i] = hn[i] ^ hg[i];

  const M1 = H(HNxorHg, H(Buffer.from(identity, 'utf-8')), toBuf(s), toBuf(A), toBuf(B), toBuf(K));
  const M2 = H(toBuf(A), toBuf(M1), toBuf(K));

  return { key: toHex(K), proof: toHex(M2) };
}

function modPow(base: bigint, exp: bigint, mod: bigint): bigint {
  if (mod === BigInt(1)) return BigInt(0);
  let result = BigInt(1);
  base = base % mod;
  let e = exp;
  while (e > BigInt(0)) {
    if (e & BigInt(1)) result = (result * base) % mod;
    e >>= BigInt(1);
    base = (base * base) % mod;
  }
  return result;
}

export function clientProof(
  identity: string,
  password: string,
  salt: string,
  serverEphemeral: string,
  clientEphemeral: string,
  clientSecret: string,
): { key: string; proof: string } {
  const A = fromHex(clientEphemeral);
  const B = fromHex(serverEphemeral);
  const a = fromHex(clientSecret);
  const s = fromHex(salt);

  const u = H(toBuf(A), toBuf(B));

  const inner = crypto.createHash('sha256').update(Buffer.from(identity + ':' + password, 'utf-8')).digest();
  const x = toBigInt(crypto.createHash('sha256').update(Buffer.concat([toBuf(s), inner])).digest());

  const v = modPow(g, x, N);
  const vu = modPow(v, u, N);
  const B_kv = (B - K_VAL * v % N + N) % N;
  const S = modPow(B_kv, a + u * x, N);

  const K = H(toBuf(S));

  const N_buf = toBuf(N % BigInt(256));
  const g_buf = toBuf(g % BigInt(256));

  const HN = H(N_buf);
  const Hg = H(g_buf);
  const HNxorHg = Buffer.alloc(32);
  const hn = toBuf(HN);
  const hg = toBuf(Hg);
  for (let i = 0; i < 32; i++) HNxorHg[i] = hn[i] ^ hg[i];

  const M1 = H(HNxorHg, H(Buffer.from(identity, 'utf-8')), toBuf(s), toBuf(A), toBuf(B), toBuf(K));

  return { key: toHex(K), proof: toHex(M1) };
}

export function verifyServerProof(key: string, clientProof: string, serverProof: string): boolean {
  const K = fromHex(key);
  const M1 = fromHex(clientProof);
  const expected = H(toBuf(fromHex(clientProof)), toBuf(K));
  return toHex(expected) === serverProof;
}
