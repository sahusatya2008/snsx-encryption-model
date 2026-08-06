import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import speakeasy from 'speakeasy';
import QRCode from 'qrcode';
import { storageCrypt } from './crypt';

const JWT_SECRET = process.env.JWT_SECRET || 'snsx-jwt-secret-change-in-production-32chars';
const DATA_DIR = path.resolve(__dirname, '../../data/users');
const USERS_FILE = path.join(DATA_DIR, 'users.json.enc');

export interface User {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
  role: 'admin' | 'user';
  createdAt: number;
  updatedAt: number;
  isActive: boolean;
  lastLogin?: number;
  totpSecret?: string;
  totpEnabled?: boolean;
}

interface UserStore {
  users: Record<string, User>;
}

class UserService {
  private store: UserStore = { users: {} };

  constructor() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    try { fs.chmodSync(DATA_DIR, 0o700); } catch {}
    this.load();
    this.seedAdmin();
  }

  private load(): void {
    if (!fs.existsSync(USERS_FILE)) return;
    try {
      const encrypted = fs.readFileSync(USERS_FILE);
      const decrypted = storageCrypt.decrypt(encrypted);
      this.store = JSON.parse(decrypted.toString('utf-8'));
      storageCrypt.secureWipe(decrypted);
    } catch { this.store = { users: {} }; }
  }

  private save(): void {
    const json = JSON.stringify(this.store);
    const buf = Buffer.from(json, 'utf-8');
    const encrypted = storageCrypt.encrypt(buf);
    storageCrypt.secureWipe(buf);
    fs.writeFileSync(USERS_FILE, encrypted, { mode: 0o600 });
  }

  private seedAdmin(): void {
    const existing = Object.values(this.store.users).find(u => u.role === 'admin');
    if (existing) return;
    const admin: User = {
      id: 'admin-001',
      username: 'admin',
      email: 'admin@snsx.local',
      passwordHash: bcrypt.hashSync('admin123', 10),
      role: 'admin',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      isActive: true,
    };
    this.store.users[admin.id] = admin;
    this.save();
    console.log('[Users] Default admin created (admin / admin123)');
  }

  async createUser(username: string, email: string, password: string, role: 'admin' | 'user' = 'user'): Promise<User> {
    const existing = Object.values(this.store.users).find(u => u.username === username || u.email === email);
    if (existing) throw new Error('Username or email already exists');
    const id = `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const user: User = {
      id,
      username,
      email,
      passwordHash: await bcrypt.hash(password, 10),
      role,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      isActive: true,
    };
    this.store.users[id] = user;
    this.save();
    const { passwordHash, ...safe } = user;
    return safe as User;
  }

  async authenticate(username: string, password: string): Promise<{ user: Omit<User, 'passwordHash'>; token: string } | null> {
    const user = Object.values(this.store.users).find(u => u.username === username && u.isActive);
    if (!user) return null;
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) return null;
    user.lastLogin = Date.now();
    user.updatedAt = Date.now();
    this.save();
    const token = jwt.sign({ id: user.id, username: user.username, role: user.role }, JWT_SECRET, { expiresIn: '24h' });
    const { passwordHash, ...safe } = user;
    return { user: safe as User, token };
  }

  verifyToken(token: string): { id: string; username: string; role: string } | null {
    try {
      return jwt.verify(token, JWT_SECRET) as any;
    } catch {
      return null;
    }
  }

  getUser(id: string): Omit<User, 'passwordHash'> | null {
    const user = this.store.users[id];
    if (!user) return null;
    const { passwordHash, ...safe } = user;
    return safe;
  }

  getUserByUsername(username: string): Omit<User, 'passwordHash'> | null {
    const user = Object.values(this.store.users).find(u => u.username === username);
    if (!user) return null;
    const { passwordHash, ...safe } = user;
    return safe;
  }

  listUsers(): Omit<User, 'passwordHash'>[] {
    return Object.values(this.store.users).map(u => {
      const { passwordHash, ...safe } = u;
      return safe;
    });
  }

  updateUser(id: string, updates: Partial<Pick<User, 'username' | 'email' | 'role' | 'isActive'>>): Omit<User, 'passwordHash'> | null {
    const user = this.store.users[id];
    if (!user) return null;
    if (updates.username !== undefined) user.username = updates.username;
    if (updates.email !== undefined) user.email = updates.email;
    if (updates.role !== undefined) user.role = updates.role;
    if (updates.isActive !== undefined) user.isActive = updates.isActive;
    user.updatedAt = Date.now();
    this.save();
    const { passwordHash, ...safe } = user;
    return safe;
  }

  async changePassword(id: string, newPassword: string): Promise<boolean> {
    const user = this.store.users[id];
    if (!user) return false;
    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.updatedAt = Date.now();
    this.save();
    return true;
  }

  deleteUser(id: string): boolean {
    if (this.store.users[id]?.role === 'admin') return false;
    delete this.store.users[id];
    this.save();
    return true;
  }

  async verifyPassword(id: string, password: string): Promise<boolean> {
    const user = this.store.users[id];
    if (!user) return false;
    return bcrypt.compare(password, user.passwordHash);
  }

  generateTotpSecret(): string {
    return speakeasy.generateSecret({ length: 20 }).base32;
  }

  async generateTotpQr(username: string, secret: string): Promise<string> {
    const uri = speakeasy.otpauthURL({
      secret,
      label: username,
      issuer: 'SNSX Encryption',
      encoding: 'base32',
    });
    return QRCode.toDataURL(uri);
  }

  verifyTotp(token: string, secret: string): boolean {
    try {
      return speakeasy.totp.verify({
        secret,
        token,
        encoding: 'base32',
        window: 1,
      });
    } catch {
      return false;
    }
  }

  enableTotp(id: string, secret: string): boolean {
    const user = this.store.users[id];
    if (!user) return false;
    user.totpSecret = secret;
    user.totpEnabled = true;
    user.updatedAt = Date.now();
    this.save();
    return true;
  }

  disableTotp(id: string): boolean {
    const user = this.store.users[id];
    if (!user) return false;
    user.totpSecret = undefined;
    user.totpEnabled = false;
    user.updatedAt = Date.now();
    this.save();
    return true;
  }

  hasTotpEnabled(id: string): boolean {
    return !!this.store.users[id]?.totpEnabled;
  }

  getTotpSecret(id: string): string | undefined {
    return this.store.users[id]?.totpSecret;
  }

  getStats() {
    const all = Object.values(this.store.users);
    return {
      total: all.length,
      active: all.filter(u => u.isActive).length,
      admins: all.filter(u => u.role === 'admin').length,
      users: all.filter(u => u.role === 'user').length,
    };
  }
}

export const userService = new UserService();
