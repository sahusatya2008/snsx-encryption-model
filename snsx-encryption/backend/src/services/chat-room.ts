import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

function chatDataDir(): string {
  const candidates = [
    path.resolve(process.cwd(), 'data/chatrooms'),
    path.resolve(__dirname, '../../data/chatrooms'),
    path.resolve('/tmp', 'snsx-chatrooms'),
  ];
  for (const dir of candidates) {
    try {
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
      fs.accessSync(dir, fs.constants.W_OK);
      return dir;
    } catch {}
  }
  const fallback = path.resolve('/tmp', 'snsx-chatrooms');
  if (!fs.existsSync(fallback)) fs.mkdirSync(fallback, { recursive: true, mode: 0o700 });
  return fallback;
}

const CHAT_DATA_DIR = chatDataDir();

const MASTER_KEY = process.env.MASTER_KEY || process.env.DOCSIGN_MASTER_KEY || (() => {
  const p = path.join(CHAT_DATA_DIR, '.chat_master_key');
  try {
    if (fs.existsSync(p)) return fs.readFileSync(p, 'utf-8').trim();
    const k = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(p, k, { mode: 0o600 });
    return k;
  } catch {
    const k = crypto.randomBytes(32).toString('hex');
    console.warn('[CHAT] Could not persist master key, using in-memory key');
    return k;
  }
})();

interface ChatRoom {
  id: string;
  name: string;
  adminUserId: string;
  passwordHash: string;
  passwordIv: string;
  passwordTag: string;
  linkToken: string;
  maxParticipants: number;
  createdAt: number;
  active: boolean;
  expiresAt?: number;
}

interface ChatParticipant {
  roomId: string;
  userId: string;
  snsxId: string;
  username: string;
  joinedAt: number;
  lastActiveAt: number;
  deviceInfo: string;
  ip: string;
  userAgent: string;
  isBlocked: boolean;
  isAdmin: boolean;
}

interface ChatMessage {
  id: string;
  roomId: string;
  userId: string;
  snsxId: string;
  username: string;
  content: string;
  type: 'text' | 'system' | 'file_share' | 'screenshot_alert';
  timestamp: number;
  mentions: string[];
  fileRef?: {
    encryptedCode: string;
    accessLink: string;
    filename: string;
    fileCount: number;
  };
  encryptionIv: string;
  encryptionTag: string;
}

interface ChatActivity {
  id: string;
  roomId: string;
  type: 'join' | 'leave' | 'message' | 'file_share' | 'screenshot' | 'removed' | 'blocked' | 'created' | 'expired';
  userId: string;
  snsxId: string;
  username: string;
  timestamp: number;
  details: string;
  deviceInfo?: string;
  ip?: string;
}

interface SnsxIdRecord {
  userId: string;
  snsxId: string;
  username: string;
  createdAt: number;
}

const ADJECTIVES = [
  'Crypto', 'Neon', 'Quantum', 'Phantom', 'Cyber', 'Nova', 'Shadow', 'Solar',
  'Echo', 'Pixel', 'Fractal', 'Orbit', 'Lunar', 'Vector', 'Zenith', 'Nexus',
  'Cipher', 'Void', 'Flux', 'Drift', 'Bolt', 'Glitch', 'Hex', 'Jade',
  'Onyx', 'Ruby', 'Storm', 'Tide', 'Volt', 'Wave', 'Zero', 'Blaze'
];

const NOUNS = [
  'Falcon', 'Phoenix', 'Tiger', 'Eagle', 'Wolf', 'Hawk', 'Dragon', 'Fox',
  'Lynx', 'Panther', 'Raven', 'Viper', 'Aegis', 'Blade', 'Crest', 'Drift',
  'Edge', 'Forge', 'Grid', 'Hash', 'Kite', 'Lens', 'Node', 'Orbit',
  'Pulse', 'Root', 'Sage', 'Shard', 'Spark', 'Thorn', 'Trace', 'Vault'
];

function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;
}

function encryptBuffer(plaintext: Buffer): { encrypted: string; iv: string; authTag: string } {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-gcm', Buffer.from(MASTER_KEY, 'hex'), iv);
  const enc = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return { encrypted: enc.toString('hex'), iv: iv.toString('hex'), authTag: cipher.getAuthTag().toString('hex') };
}

function decryptBuffer(encrypted: string, iv: string, authTag: string): Buffer {
  const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(MASTER_KEY, 'hex'), Buffer.from(iv, 'hex'));
  decipher.setAuthTag(Buffer.from(authTag, 'hex'));
  return Buffer.concat([decipher.update(Buffer.from(encrypted, 'hex')), decipher.final()]);
}

function roomFilePath(roomId: string, kind: string): string {
  return path.join(CHAT_DATA_DIR, `${kind}_${sanitize(roomId)}.json`);
}

function sanitize(s: string): string {
  return s.replace(/[^a-zA-Z0-9_-]/g, '');
}

function loadJSON<T>(filePath: string, fallback: T): T {
  if (!fs.existsSync(filePath)) return fallback;
  try { return JSON.parse(fs.readFileSync(filePath, 'utf-8')); }
  catch { return fallback; }
}

function saveJSON(filePath: string, data: any): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), { mode: 0o600 });
}

function generateSnsxId(): string {
  const rand = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `SNSX-${rand.slice(0, 4)}-${rand.slice(4, 8)}`;
}

function generateUsername(): string {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const num = Math.floor(Math.random() * 99);
  return `${adj}${noun}_${num}`;
}

function generateLinkToken(): string {
  return crypto.randomBytes(24).toString('hex');
}

function ensureSnsxId(userId: string): { snsxId: string; username: string } {
  const snsxFilePath = path.join(CHAT_DATA_DIR, 'snsx_ids.json');
  const records: SnsxIdRecord[] = loadJSON(snsxFilePath, []);
  const existing = records.find(r => r.userId === userId);
  if (existing) return { snsxId: existing.snsxId, username: existing.username };
  let snsxId = generateSnsxId();
  while (records.some(r => r.snsxId === snsxId)) snsxId = generateSnsxId();
  let username = generateUsername();
  while (records.some(r => r.username === username)) username = generateUsername();
  const record: SnsxIdRecord = { userId, snsxId, username, createdAt: Date.now() };
  records.push(record);
  saveJSON(snsxFilePath, records);
  return { snsxId, username };
}

function getSnsxId(userId: string): { snsxId: string; username: string } | null {
  const snsxFilePath = path.join(CHAT_DATA_DIR, 'snsx_ids.json');
  const records: SnsxIdRecord[] = loadJSON(snsxFilePath, []);
  const existing = records.find(r => r.userId === userId);
  return existing ? { snsxId: existing.snsxId, username: existing.username } : null;
}

function parseDeviceInfo(req: any): string {
  const ua = req.headers?.['user-agent'] || 'unknown';
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const accept = req.headers?.['accept'] || '';
  const lang = req.headers?.['accept-language'] || '';
  const hash = crypto.createHash('sha256').update(`${ua}|${ip}|${accept}|${lang}`).digest('hex').slice(0, 12);
  let browser = 'unknown';
  let os = 'unknown';
  let device = 'desktop';
  if (ua.includes('Chrome')) browser = 'Chrome';
  else if (ua.includes('Firefox')) browser = 'Firefox';
  else if (ua.includes('Safari') && !ua.includes('Chrome')) browser = 'Safari';
  else if (ua.includes('Edge')) browser = 'Edge';
  if (ua.includes('Mac')) os = 'macOS';
  else if (ua.includes('Windows')) os = 'Windows';
  else if (ua.includes('Linux')) os = 'Linux';
  else if (ua.includes('Android')) { os = 'Android'; device = 'mobile'; }
  else if (ua.includes('iPhone') || ua.includes('iPad')) { os = 'iOS'; device = 'mobile'; }
  return `${browser} on ${os} (${device}) [${hash}]`;
}

function addActivity(roomId: string, activity: ChatActivity): void {
  const actPath = roomFilePath(roomId, 'activities');
  const activities: ChatActivity[] = loadJSON(actPath, []);
  activities.unshift(activity);
  saveJSON(actPath, activities);
}

function addMessage(room: ChatRoom, msg: ChatMessage): void {
  const msgPath = roomFilePath(room.id, 'messages');
  const messages: ChatMessage[] = loadJSON(msgPath, []);
  messages.push(msg);
  saveJSON(msgPath, messages);
}

function getRooms(): ChatRoom[] {
  const roomsFilePath = path.join(CHAT_DATA_DIR, 'rooms.json');
  return loadJSON<ChatRoom[]>(roomsFilePath, []);
}

function saveRooms(rooms: ChatRoom[]): void {
  const roomsFilePath = path.join(CHAT_DATA_DIR, 'rooms.json');
  saveJSON(roomsFilePath, rooms);
}

export function isRoomExpired(room: ChatRoom): boolean {
  if (!room.expiresAt) return false;
  return Date.now() > room.expiresAt;
}

export function deleteRoomFiles(roomId: string): void {
  const files = ['messages', 'participants', 'activities'];
  for (const kind of files) {
    const fp = roomFilePath(roomId, kind);
    try { if (fs.existsSync(fp)) fs.unlinkSync(fp); } catch {}
  }
}

export function purgeRoom(roomId: string): boolean {
  const rooms = getRooms();
  const idx = rooms.findIndex(r => r.id === roomId);
  if (idx === -1) return false;
  rooms.splice(idx, 1);
  saveRooms(rooms);

  deleteRoomFiles(roomId);

  return true;
}

export function cleanupExpiredRooms(): string[] {
  const rooms = getRooms();
  const expired: string[] = [];
  for (const room of rooms) {
    if (room.active && isRoomExpired(room)) {
      room.active = false;
      const id = room.id;
      addActivity(id, {
        id: generateId('act'),
        roomId: id,
        type: 'expired',
        userId: room.adminUserId,
        snsxId: '',
        username: '',
        timestamp: Date.now(),
        details: `Room expired and all data purged`,
      });
      purgeRoom(id);
      expired.push(room.name);
    }
  }
  if (expired.length > 0) {
    rooms.filter(r => r.active);
    saveRooms(rooms);
  }
  return expired;
}

const CLEANUP_INTERVAL = setInterval(cleanupExpiredRooms, 60000);

export function setRoomExpiry(roomId: string, adminUserId: string, expiresAt: number | null): boolean {
  const rooms = getRooms();
  const room = rooms.find(r => r.id === roomId);
  if (!room || room.adminUserId !== adminUserId) return false;
  room.expiresAt = expiresAt || undefined;
  saveRooms(rooms);
  return true;
}

export function createRoom(name: string, password: string, adminUserId: string, maxParticipants: number, expiresAt?: number): {
  room: ChatRoom; linkToken: string
} {
  const rooms = getRooms();
  const encPwd = encryptBuffer(Buffer.from(password, 'utf-8'));
  const linkToken = generateLinkToken();

  const room: ChatRoom = {
    id: generateId('room'),
    name,
    adminUserId,
    passwordHash: encPwd.encrypted,
    passwordIv: encPwd.iv,
    passwordTag: encPwd.authTag,
    linkToken,
    maxParticipants: Math.max(1, Math.min(maxParticipants, 500)),
    createdAt: Date.now(),
    active: true,
    ...(expiresAt ? { expiresAt } : {}),
  };

  rooms.push(room);
  saveRooms(rooms);

  const { snsxId, username } = ensureSnsxId(adminUserId);
  addActivity(room.id, {
    id: generateId('act'),
    roomId: room.id,
    type: 'created',
    userId: adminUserId,
    snsxId, username,
    timestamp: Date.now(),
    details: `Room "${name}" created with max ${maxParticipants} participants${expiresAt ? `, expires ${new Date(expiresAt).toISOString()}` : ''}`,
  });

  addParticipant(room.id, adminUserId, true, null as any);

  return { room, linkToken };
}

export function verifyRoomPassword(linkToken: string, password: string): { valid: boolean; room?: ChatRoom } {
  const rooms = getRooms();
  const room = rooms.find(r => r.linkToken === linkToken && r.active);
  if (!room) return { valid: false };
  if (isRoomExpired(room)) return { valid: false };
  try {
    const decrypted = decryptBuffer(room.passwordHash, room.passwordIv, room.passwordTag).toString('utf-8');
    return { valid: decrypted === password, room };
  } catch {
    return { valid: false };
  }
}

export function getRoomByLinkToken(linkToken: string): ChatRoom | null {
  const rooms = getRooms();
  const room = rooms.find(r => r.linkToken === linkToken && r.active);
  if (!room) return null;
  if (isRoomExpired(room)) return null;
  return room;
}

export function getRoomById(roomId: string): ChatRoom | null {
  const rooms = getRooms();
  const room = rooms.find(r => r.id === roomId && r.active);
  if (!room) return null;
  if (isRoomExpired(room)) return null;
  return room;
}

export function addParticipant(roomId: string, userId: string, isAdmin: boolean, req: any): {
  participant: ChatParticipant; snsxId: string; username: string
} {
  const partPath = roomFilePath(roomId, 'participants');
  const participants: ChatParticipant[] = loadJSON(partPath, []);
  const existing = participants.find(p => p.userId === userId && !p.isBlocked);
  if (existing) {
    existing.lastActiveAt = Date.now();
    saveJSON(partPath, participants);
    return { participant: existing, snsxId: existing.snsxId, username: existing.username };
  }

  const { snsxId, username } = ensureSnsxId(userId);
  const participant: ChatParticipant = {
    roomId,
    userId,
    snsxId,
    username,
    joinedAt: Date.now(),
    lastActiveAt: Date.now(),
    deviceInfo: req ? parseDeviceInfo(req) : 'unknown',
    ip: req?.ip || req?.socket?.remoteAddress || 'unknown',
    userAgent: req?.headers?.['user-agent'] || 'unknown',
    isBlocked: false,
    isAdmin,
  };

  participants.push(participant);
  saveJSON(partPath, participants);

  addActivity(roomId, {
    id: generateId('act'),
    roomId,
    type: 'join',
    userId,
    snsxId, username,
    timestamp: Date.now(),
    details: `${username} (${snsxId}) joined the room`,
    deviceInfo: participant.deviceInfo,
    ip: participant.ip,
  });

  return { participant, snsxId, username };
}

export function getParticipants(roomId: string): ChatParticipant[] {
  const partPath = roomFilePath(roomId, 'participants');
  return loadJSON(partPath, []).filter((p: ChatParticipant) => !p.isBlocked);
}

export function removeParticipant(roomId: string, targetUserId: string, adminUserId: string): boolean {
  const partPath = roomFilePath(roomId, 'participants');
  const participants: ChatParticipant[] = loadJSON(partPath, []);
  const idx = participants.findIndex(p => p.userId === targetUserId);
  if (idx === -1) return false;
  const p = participants[idx];
  const adminSnsx = getSnsxId(adminUserId);
  participants.splice(idx, 1);
  saveJSON(partPath, participants);

  addActivity(roomId, {
    id: generateId('act'),
    roomId,
    type: 'removed',
    userId: targetUserId,
    snsxId: p.snsxId,
    username: p.username,
    timestamp: Date.now(),
    details: `${p.username} (${p.snsxId}) removed by ${adminSnsx?.username || adminUserId}`,
  });

  return true;
}

export function blockParticipant(roomId: string, targetUserId: string, adminUserId: string): boolean {
  const partPath = roomFilePath(roomId, 'participants');
  const participants: ChatParticipant[] = loadJSON(partPath, []);
  const p = participants.find(p => p.userId === targetUserId);
  if (!p) return false;
  p.isBlocked = true;
  saveJSON(partPath, participants);

  const adminSnsx = getSnsxId(adminUserId);
  addActivity(roomId, {
    id: generateId('act'),
    roomId,
    type: 'blocked',
    userId: targetUserId,
    snsxId: p.snsxId,
    username: p.username,
    timestamp: Date.now(),
    details: `${p.username} (${p.snsxId}) blocked by ${adminSnsx?.username || adminUserId}`,
  });

  return true;
}

export function isUserBlocked(roomId: string, userId: string): boolean {
  const partPath = roomFilePath(roomId, 'participants');
  const participants: ChatParticipant[] = loadJSON(partPath, []);
  const p = participants.find(p => p.userId === userId);
  return p?.isBlocked || false;
}

export function sendMessage(
  roomId: string, userId: string, content: string,
  mentions: string[] = [],
  fileRef?: { encryptedCode: string; accessLink: string; filename: string; fileCount: number }
): ChatMessage | null {
  const room = getRoomById(roomId);
  if (!room) return null;
  const partPath = roomFilePath(roomId, 'participants');
  const participants: ChatParticipant[] = loadJSON(partPath, []);
  const sender = participants.find(p => p.userId === userId && !p.isBlocked);
  if (!sender) return null;

  const enc = encryptBuffer(Buffer.from(content, 'utf-8'));
  const msg: ChatMessage = {
    id: generateId('msg'),
    roomId,
    userId,
    snsxId: sender.snsxId,
    username: sender.username,
    content: enc.encrypted,
    type: fileRef ? 'file_share' : 'text',
    timestamp: Date.now(),
    mentions,
    encryptionIv: enc.iv,
    encryptionTag: enc.authTag,
    ...(fileRef ? { fileRef } : {}),
  };

  addMessage(room, msg);

  addActivity(roomId, {
    id: generateId('act'),
    roomId,
    type: fileRef ? 'file_share' : 'message',
    userId,
    snsxId: sender.snsxId,
    username: sender.username,
    timestamp: Date.now(),
    details: fileRef
      ? `Shared file: ${fileRef.filename} (${fileRef.fileCount} files)`
      : `Sent a message`,
  });

  sender.lastActiveAt = Date.now();
  saveJSON(partPath, participants);

  return msg;
}

export function decryptMessage(msg: ChatMessage): string {
  try {
    return decryptBuffer(msg.content, msg.encryptionIv, msg.encryptionTag).toString('utf-8');
  } catch {
    return '[decryption failed]';
  }
}

export function getMessages(roomId: string, limit: number = 100): { raw: ChatMessage[]; decrypted: { msg: ChatMessage; text: string }[] } {
  const msgPath = roomFilePath(roomId, 'messages');
  const messages: ChatMessage[] = loadJSON(msgPath, []);
  const sliced = messages.slice(-limit);
  return {
    raw: sliced,
    decrypted: sliced.map(msg => ({
      msg,
      text: decryptMessage(msg),
    })),
  };
}

export function reportScreenshot(roomId: string, userId: string, deviceInfo: string = 'unknown'): ChatMessage | null {
  const room = getRoomById(roomId);
  if (!room) return null;
  const partPath = roomFilePath(roomId, 'participants');
  const participants: ChatParticipant[] = loadJSON(partPath, []);
  const sender = participants.find(p => p.userId === userId);
  if (!sender) return null;

  const enc = encryptBuffer(Buffer.from(`📸 PrintScreen pressed by ${sender.username} (${sender.snsxId})`, 'utf-8'));
  const msg: ChatMessage = {
    id: generateId('msg'),
    roomId,
    userId,
    snsxId: sender.snsxId,
    username: sender.username,
    content: enc.encrypted,
    type: 'screenshot_alert',
    timestamp: Date.now(),
    mentions: [],
    encryptionIv: enc.iv,
    encryptionTag: enc.authTag,
  };

  addMessage(room, msg);

  addActivity(roomId, {
    id: generateId('act'),
    roomId,
    type: 'screenshot',
    userId,
    snsxId: sender.snsxId,
    username: sender.username,
    timestamp: Date.now(),
      details: `📸 PrintScreen key pressed. Device: ${deviceInfo}`,
    deviceInfo,
  });

  return msg;
}

export function getRoomActivity(roomId: string, limit: number = 100): ChatActivity[] {
  const actPath = roomFilePath(roomId, 'activities');
  const activities: ChatActivity[] = loadJSON(actPath, []);
  return activities.slice(0, limit);
}

export function getUserRooms(userId: string): { room: ChatRoom; participantCount: number }[] {
  const rooms = getRooms();
  const result: { room: ChatRoom; participantCount: number }[] = [];
  for (const room of rooms.filter(r => r.active)) {
    if (isRoomExpired(room)) continue;
    const partPath = roomFilePath(room.id, 'participants');
    const participants: ChatParticipant[] = loadJSON(partPath, []);
    const active = participants.filter(p => !p.isBlocked);
    if (active.some(p => p.userId === userId)) {
      result.push({ room, participantCount: active.length });
    }
  }
  return result;
}

export function getAvailableRooms(): { room: ChatRoom; participantCount: number }[] {
  const rooms = getRooms();
  return rooms.filter(r => r.active && !isRoomExpired(r)).map(room => {
    const partPath = roomFilePath(room.id, 'participants');
    const participants: ChatParticipant[] = loadJSON(partPath, []);
    return { room, participantCount: participants.filter(p => !p.isBlocked).length };
  });
}

export function deactivateRoom(roomId: string, adminUserId: string): boolean {
  const rooms = getRooms();
  const room = rooms.find(r => r.id === roomId);
  if (!room || room.adminUserId !== adminUserId) return false;
  room.active = false;
  saveRooms(rooms);
  return true;
}

export function getParticipantCount(roomId: string): number {
  const partPath = roomFilePath(roomId, 'participants');
  const participants: ChatParticipant[] = loadJSON(partPath, []);
  return participants.filter(p => !p.isBlocked).length;
}

export function isAdminOfRoom(roomId: string, userId: string): boolean {
  const rooms = getRooms();
  const room = rooms.find(r => r.id === roomId && r.active);
  return room?.adminUserId === userId || false;
}

export function getSnsxProfile(snsxIdOrUsername: string): SnsxIdRecord | null {
  const snsxFilePath = path.join(CHAT_DATA_DIR, 'snsx_ids.json');
  const records: SnsxIdRecord[] = loadJSON(snsxFilePath, []);
  return records.find(r => r.snsxId === snsxIdOrUsername || r.username === snsxIdOrUsername) || null;
}

export function getLanIP(): string {
  try {
    const os = require('os');
    const ifaces = os.networkInterfaces();
    for (const name of Object.keys(ifaces)) {
      for (const iface of ifaces[name] || []) {
        if (iface.family === 'IPv4' && !iface.internal) {
          return iface.address;
        }
      }
    }
  } catch {}
  return '127.0.0.1';
}

export { ChatRoom, ChatParticipant, ChatMessage, ChatActivity, SnsxIdRecord, parseDeviceInfo, getRooms, saveRooms };
