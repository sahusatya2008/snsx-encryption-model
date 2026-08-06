import crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

const DATA_DIR = path.resolve(__dirname, '../../data/membrane');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });

export interface WorkspacePolicy {
  allowNetwork: boolean;
  allowedPaths: string[];
  maxFileSize: number;
  allowExec: boolean;
  allowedExtensions: string[];
  auditLevel: 'all' | 'changes' | 'minimal';
}

export interface WorkspaceFile {
  id: string;
  name: string;
  mime: string;
  size: number;
  encryptedPath: string;
  iv: string;
  authTag: string;
  uploadedAt: number;
  checksum: string;
}

export interface AuditEntry {
  timestamp: number;
  action: string;
  detail: string;
  status: 'allowed' | 'blocked';
}

export interface Workspace {
  id: string;
  name: string;
  ownerId: string;
  policy: WorkspacePolicy;
  files: WorkspaceFile[];
  auditLog: AuditEntry[];
  createdAt: number;
  lastActivity: number;
  encrypted: boolean;
}

function wsPath(id: string): string {
  return path.join(DATA_DIR, `${id}.json`);
}

function loadWorkspace(id: string): Workspace | null {
  const p = wsPath(id);
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, 'utf-8'));
}

function saveWorkspace(ws: Workspace): void {
  fs.writeFileSync(wsPath(ws.id), JSON.stringify(ws, null, 2), { mode: 0o600 });
}

function audit(ws: Workspace, action: string, detail: string, status: 'allowed' | 'blocked'): void {
  ws.auditLog.push({ timestamp: Date.now(), action, detail, status });
  ws.lastActivity = Date.now();
  if (ws.auditLog.length > 1000) ws.auditLog = ws.auditLog.slice(-500);
  saveWorkspace(ws);
}

export function createWorkspace(params: {
  name: string;
  ownerId: string;
  policy?: Partial<WorkspacePolicy>;
}): Workspace {
  const id = 'mem_' + crypto.randomBytes(12).toString('hex');
  const ws: Workspace = {
    id,
    name: params.name,
    ownerId: params.ownerId,
    policy: {
      allowNetwork: params.policy?.allowNetwork ?? false,
      allowedPaths: params.policy?.allowedPaths || [],
      maxFileSize: params.policy?.maxFileSize || 10 * 1024 * 1024,
      allowExec: params.policy?.allowExec ?? false,
      allowedExtensions: params.policy?.allowedExtensions || ['*'],
      auditLevel: params.policy?.auditLevel || 'all',
    },
    files: [],
    auditLog: [],
    createdAt: Date.now(),
    lastActivity: Date.now(),
    encrypted: true,
  };

  audit(ws, 'workspace.created', `Workspace "${params.name}" created`, 'allowed');
  return ws;
}

export function getWorkspace(id: string): Workspace | null {
  return loadWorkspace(id);
}

export function listWorkspaces(ownerId: string): Workspace[] {
  if (!fs.existsSync(DATA_DIR)) return [];
  const files = fs.readdirSync(DATA_DIR).filter(f => f.endsWith('.json'));
  const workspaces: Workspace[] = [];
  for (const f of files) {
    try {
      const ws = JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf-8')) as Workspace;
      if (ws.ownerId === ownerId) workspaces.push(ws);
    } catch { continue; }
  }
  return workspaces.sort((a, b) => b.lastActivity - a.lastActivity);
}

export function uploadToWorkspace(wsId: string, fileName: string, fileBuffer: Buffer, mime: string): { file: WorkspaceFile | null; blocked: boolean; reason?: string } {
  const ws = loadWorkspace(wsId);
  if (!ws) return { file: null, blocked: false, reason: 'Workspace not found' };

  if (fileBuffer.length > ws.policy.maxFileSize) {
    audit(ws, 'file.upload.blocked', `File "${fileName}" exceeds max size (${fileBuffer.length} > ${ws.policy.maxFileSize})`, 'blocked');
    return { file: null, blocked: true, reason: `File exceeds max size of ${ws.policy.maxFileSize} bytes` };
  }

  const ext = path.extname(fileName).toLowerCase();
  if (!ws.policy.allowedExtensions.includes('*') && !ws.policy.allowedExtensions.includes(ext)) {
    audit(ws, 'file.upload.blocked', `File "${fileName}" extension "${ext}" not allowed`, 'blocked');
    return { file: null, blocked: true, reason: `Extension "${ext}" is not allowed in this workspace` };
  }

  const fileId = 'f_' + crypto.randomBytes(8).toString('hex');
  const encKey = crypto.createHash('sha256').update(wsId).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', encKey, iv);
  const enc = Buffer.concat([cipher.update(fileBuffer), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const encDir = path.join(DATA_DIR, 'files');
  if (!fs.existsSync(encDir)) fs.mkdirSync(encDir, { recursive: true, mode: 0o700 });
  const encPath = path.join(encDir, fileId);

  fs.writeFileSync(encPath, enc, { mode: 0o600 });
  fs.writeFileSync(encPath + '.tag', authTag, { mode: 0o600 });

  const file: WorkspaceFile = {
    id: fileId,
    name: fileName,
    mime,
    size: fileBuffer.length,
    encryptedPath: encPath,
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
    uploadedAt: Date.now(),
    checksum: crypto.createHash('sha256').update(fileBuffer).digest('hex').slice(0, 16),
  };

  ws.files.push(file);
  audit(ws, 'file.uploaded', `File "${fileName}" (${fileBuffer.length} bytes) uploaded`, 'allowed');
  saveWorkspace(ws);

  return { file, blocked: false };
}

export function readFileFromWorkspace(wsId: string, fileId: string): { buffer: Buffer | null; blocked: boolean; reason?: string } {
  const ws = loadWorkspace(wsId);
  if (!ws) return { buffer: null, blocked: false, reason: 'Workspace not found' };

  const file = ws.files.find(f => f.id === fileId);
  if (!file) return { buffer: null, blocked: false, reason: 'File not found' };

  if (!fs.existsSync(file.encryptedPath)) return { buffer: null, blocked: false, reason: 'File data missing' };

  const encKey = crypto.createHash('sha256').update(wsId).digest();
  try {
    const enc = fs.readFileSync(file.encryptedPath);
    const authTag = Buffer.from(file.authTag, 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', encKey, Buffer.from(file.iv, 'hex'));
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(enc), decipher.final()]);

    audit(ws, 'file.read', `File "${file.name}" read`, 'allowed');
    saveWorkspace(ws);

    return { buffer: decrypted, blocked: false };
  } catch {
    return { buffer: null, blocked: false, reason: 'Decryption failed' };
  }
}

export function deleteFileFromWorkspace(wsId: string, fileId: string): boolean {
  const ws = loadWorkspace(wsId);
  if (!ws) return false;

  const idx = ws.files.findIndex(f => f.id === fileId);
  if (idx === -1) return false;

  const file = ws.files[idx];
  try { fs.unlinkSync(file.encryptedPath); } catch {}
  try { fs.unlinkSync(file.encryptedPath + '.tag'); } catch {}

  ws.files.splice(idx, 1);
  audit(ws, 'file.deleted', `File "${file.name}" deleted`, 'allowed');
  saveWorkspace(ws);
  return true;
}

export function updateWorkspacePolicy(wsId: string, policy: Partial<WorkspacePolicy>): Workspace | null {
  const ws = loadWorkspace(wsId);
  if (!ws) return null;
  Object.assign(ws.policy, policy);
  audit(ws, 'policy.updated', 'Workspace policy updated', 'allowed');
  saveWorkspace(ws);
  return ws;
}

export function destroyWorkspace(wsId: string): boolean {
  const ws = loadWorkspace(wsId);
  if (!ws) return false;

  for (const file of ws.files) {
    try { fs.unlinkSync(file.encryptedPath); } catch {}
    try { fs.unlinkSync(file.encryptedPath + '.tag'); } catch {}
  }

  const p = wsPath(wsId);
  const size = fs.statSync(p).size;
  const zeros = Buffer.alloc(Math.min(size, 4096));
  const fd = fs.openSync(p, 'w');
  for (let written = 0; written < size; written += zeros.length) {
    fs.writeSync(fd, zeros, 0, Math.min(zeros.length, size - written), written);
  }
  fs.closeSync(fd);
  fs.unlinkSync(p);
  return true;
}

export function checkFilePolicy(wsId: string, fileName: string, action: 'read' | 'write' | 'execute'): { allowed: boolean; reason?: string } {
  const ws = loadWorkspace(wsId);
  if (!ws) return { allowed: false, reason: 'Workspace not found' };

  const ext = path.extname(fileName).toLowerCase();

  if (action === 'execute' && !ws.policy.allowExec) {
    return { allowed: false, reason: 'Execution is disabled in this workspace' };
  }

  if (action === 'read' && ws.policy.allowedPaths.length > 0) {
    const allowed = ws.policy.allowedPaths.some(p => fileName.startsWith(p));
    if (!allowed) return { allowed: false, reason: 'File path not in allowed paths' };
  }

  return { allowed: true };
}
