const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const WS_BASE = process.env.NEXT_PUBLIC_WS_URL || '';
const TOKEN_KEY = 'snsx_auth_token';

class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
    this.name = 'ApiError';
  }
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

export function isAuthenticated(): boolean {
  return !!getToken();
}

async function request<T>(method: string, path: string, body?: any): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const opts: RequestInit = { method, headers };
  if (body) opts.body = JSON.stringify(body);
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, opts);
  } catch {
    throw new ApiError(0, 'Backend server not running. Start it with: cd backend && npm run dev', 'NETWORK');
  }
  if (res.status === 401) {
    clearToken();
    if (typeof window !== 'undefined') window.location.href = '/auth/login';
    throw new ApiError(401, 'Session expired. Please log in again.', 'AUTH_EXPIRED');
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new ApiError(res.status, err.error || res.statusText, err.code);
  }
  return res.json();
}

export async function registerUser(username: string, email: string, password: string): Promise<any> {
  return request<any>('POST', '/api/auth/register', { username, email, password });
}

export async function loginUser(username: string, password: string, totpToken?: string): Promise<any> {
  const body: any = { username, password };
  if (totpToken) body.totpToken = totpToken;
  const result = await request<any>('POST', '/api/auth/login', body);
  if (result.status === 'needs_2fa') return result;
  if (result.token) setToken(result.token);
  return result;
}

export async function getMe(): Promise<any> {
  return request<any>('GET', '/api/auth/me');
}

export async function updateProfile(username: string, email: string): Promise<any> {
  return request<any>('PUT', '/api/auth/profile', { username, email });
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<any> {
  return request<any>('PUT', '/api/auth/password', { currentPassword, newPassword });
}

export async function logoutUser(): Promise<void> {
  try { await request<any>('POST', '/api/auth/logout'); } catch { /* ignore */ }
  clearToken();
}

export async function setup2FA(): Promise<any> {
  return request<any>('POST', '/api/auth/2fa/setup');
}

export async function verify2FA(secret: string, totpToken: string): Promise<any> {
  return request<any>('POST', '/api/auth/2fa/verify', { secret, totpToken });
}

export async function disable2FA(password: string, totpToken: string): Promise<any> {
  return request<any>('POST', '/api/auth/2fa/disable', { password, totpToken });
}

export async function get2FAStatus(): Promise<any> {
  return request<any>('GET', '/api/auth/2fa/status');
}

export async function getAdminStats(): Promise<any> {
  return request<any>('GET', '/api/admin/stats');
}

export async function getAdminUsers(): Promise<any> {
  return request<any>('GET', '/api/admin/users');
}

export async function getAdminUser(id: string): Promise<any> {
  return request<any>('GET', `/api/admin/users/${id}`);
}

export async function updateAdminUser(id: string, updates: any): Promise<any> {
  return request<any>('PUT', `/api/admin/users/${id}`, updates);
}

export async function deleteAdminUser(id: string): Promise<any> {
  return request<any>('DELETE', `/api/admin/users/${id}`);
}

export async function getAdminLogs(category?: string, limit = 100, offset = 0): Promise<any> {
  let path = `/api/admin/logs?limit=${limit}&offset=${offset}`;
  if (category) path += `&category=${category}`;
  return request<any>('GET', path);
}

async function uploadFile<T>(path: string, file: File, key: string): Promise<T> {
  const form = new FormData();
  form.append('file', file);
  form.append('key', key);
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, { method: 'POST', body: form });
  } catch {
    throw new ApiError(0, 'Backend server not running. Start it with: cd backend && npm run dev', 'NETWORK');
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new ApiError(res.status, err.error || res.statusText, err.code);
  }
  return res.json();
}

let engineInitialized = false;
let engineKey = '';

const payloadCache = new Map<string, any>();

export function isEngineInitialized(): boolean {
  return engineInitialized;
}

export async function initializeEngine(keyMaterial: string, config?: Record<string, any>): Promise<any> {
  const result = await request<any>('POST', '/api/encrypt/initialize', {
    keyMaterial: Buffer.from(keyMaterial).toString('hex'),
    config,
  });
  engineInitialized = true;
  engineKey = keyMaterial;
  return result;
}

export async function encryptText(data: string): Promise<any> {
  const result = await request<any>('POST', '/api/encrypt/encrypt', {
    data,
    key: Buffer.from(engineKey).toString('hex'),
  });
                                                           
  if (result?.encryptedPayload?.ciphertext) {
    const key = result.encryptedPayload.ciphertext.slice(0, 40);
    payloadCache.set(key, result.encryptedPayload);
  }
  return result;
}

export async function encryptFile(file: File): Promise<any> {
  const result = await uploadFile<any>('/api/encrypt/encrypt', file, engineKey);
  if (result?.encryptedPayload?.ciphertext) {
    const key = result.encryptedPayload.ciphertext.slice(0, 40);
    payloadCache.set(key, result.encryptedPayload);
  }
  return result;
}

export async function decryptText(ciphertext: string, encryptedPayload?: any): Promise<any> {
                                                         
  if (!encryptedPayload && ciphertext) {
    const cacheKey = ciphertext.replace(/\s/g, '').slice(0, 40);
    encryptedPayload = payloadCache.get(cacheKey) || null;
  }
  return request<any>('POST', '/api/encrypt/decrypt', {
    data: ciphertext,
    encryptedPayload,
    key: Buffer.from(engineKey).toString('hex'),
  });
}

export async function decryptFile(file: File): Promise<any> {
  return uploadFile<any>('/api/encrypt/decrypt', file, engineKey);
}

export async function hashData(data: string): Promise<any> {
  return request<any>('POST', '/api/encrypt/hash', { data });
}

export async function verifyHash(data: string, expectedHash: string): Promise<any> {
  return request<any>('POST', '/api/encrypt/verify', { data, expectedHash });
}

export async function getVaultItems(): Promise<any> {
  return request<any>('GET', '/api/vault/items');
}

export async function storeVaultItem(name: string, type: string, data: string, selfDestruct?: boolean, expiresIn?: number): Promise<any> {
  return request<any>('POST', '/api/vault/store', { name, type, data, selfDestruct, expiresIn });
}

export async function destroyVaultItem(id: string): Promise<any> {
  return request<any>('DELETE', `/api/vault/destroy/${id}`);
}

export async function shareVaultItem(id: string, expiresIn?: number): Promise<any> {
  return request<any>('POST', `/api/vault/share/${id}`, { expiresIn });
}

export async function getAdminMetrics(): Promise<any> {
  return request<any>('GET', '/api/admin/metrics');
}

export async function getAdminLayers(): Promise<any> {
  return request<any>('GET', '/api/admin/layers');
}

export async function getAdminConfig(): Promise<any> {
  return request<any>('GET', '/api/admin/config');
}

export async function getAdminAuditLog(limit?: number): Promise<any> {
  return request<any>('GET', `/api/admin/audit-log${limit ? `?limit=${limit}` : ''}`);
}

export async function getHealth(): Promise<any> {
  return request<any>('GET', '/api/health');
}

export async function getDeepHealth(): Promise<any> {
  return request<any>('GET', '/api/health/deep');
}

export async function generateKey(length: number = 32): Promise<string> {
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function secureShareEncrypt(file: File, password: string): Promise<any> {
  const form = new FormData();
  form.append('file', file);
  form.append('password', password);
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api/secure-share/encrypt`, { method: 'POST', body: form });
  } catch {
    throw new ApiError(0, 'Backend server not running. Start it with: cd backend && npm run dev', 'NETWORK');
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new ApiError(res.status, err.error || res.statusText, err.code);
  }
  return res.json();
}

export async function secureShareDecrypt(shareCode: string, password: string): Promise<any> {
  return request<any>('POST', '/api/secure-share/decrypt', { shareCode, password });
}

export function connectEntropyWebSocket(
  onData: (data: any) => void,
  onMetrics?: (metrics: any) => void,
  onError?: (err: any) => void,
): WebSocket {
  const ws = new WebSocket(`${WS_BASE}/ws/entropy`);

  ws.onopen = () => {
    ws.send(JSON.stringify({ type: 'subscribe_entropy', sessionId: 'frontend' }));
  };

  ws.onmessage = (event) => {
    try {
      const msg = JSON.parse(event.data);
      if (msg.type === 'entropy_data') onData(msg.data);
      else if (msg.type === 'metrics' && onMetrics) onMetrics(msg.data);
    } catch { /* ignore */ }
  };

  ws.onclose = () => {
    if (onError) onError(new Error('WebSocket closed'));
  };

  return ws;
}

export async function getComposerRecipes(): Promise<any> {
  return request<any>('POST', '/api/composer/recipes');
}

export async function composerEncrypt(recipe: any, keyMaterial: string, data: string, nonce?: number[]): Promise<any> {
  return request<any>('POST', '/api/composer/encrypt', {
    recipe,
    keyMaterial,
    data,
    nonce: nonce || new Array(32).fill(0),
  });
}

export async function composerDecrypt(recipe: any, keyMaterial: string, payload: any, nonce?: number[]): Promise<any> {
  return request<any>('POST', '/api/composer/decrypt', {
    recipe,
    keyMaterial,
    payload,
    nonce: nonce || new Array(32).fill(0),
  });
}

export async function healingEncrypt(data: string, dataFragments?: number, parityFragments?: number, fragmentSize?: number): Promise<any> {
  return request<any>('POST', '/api/self-healing/encrypt', {
    data,
    dataFragments: dataFragments || 8,
    parityFragments: parityFragments || 4,
    fragmentSize: fragmentSize || 4096,
  });
}

export async function healingDecrypt(payload: any): Promise<any> {
  return request<any>('POST', '/api/self-healing/decrypt', { payload });
}

export async function healingRepair(damagedData: string, originalSize: number, dataFragments: number, parityFragments: number, fragmentSize: number, healingMatrix: number[][], availableChunks: boolean[]): Promise<any> {
  return request<any>('POST', '/api/self-healing/repair', {
    damagedData,
    originalSize,
    dataFragments,
    parityFragments,
    fragmentSize,
    healingMatrix,
    availableChunks,
  });
}

export async function getBiometricChallenge(): Promise<any> {
  return request<any>('POST', '/api/biometric/challenge');
}

export async function biometricEnroll(profile: any): Promise<any> {
  return request<any>('POST', '/api/biometric/enroll', { profile });
}

export async function biometricDeriveKey(profile: any, key: string, salt: string): Promise<any> {
  return request<any>('POST', '/api/biometric/derive-key', { profile, key, salt });
}

export async function secMailCheckOAuth(): Promise<any> {
  return request<any>('GET', '/api/secmail/oauth/check');
}

export async function getSecMailAccounts(): Promise<any> {
  return request<any>('GET', '/api/secmail/accounts');
}

export async function getSecMailAccount(id: string): Promise<any> {
  return request<any>('GET', `/api/secmail/accounts/${id}`);
}

export async function secMailConnectImap(email: string, password: string, host: string, port: number): Promise<any> {
  return request<any>('POST', '/api/secmail/connect/imap', { email, password, host, port });
}

export async function secMailGetOAuthUrl(provider: string, redirectUri: string): Promise<any> {
  return request<any>('POST', '/api/secmail/connect/oauth-url', { provider, redirectUri });
}

export async function secMailConnectOAuth(email: string, provider: string, code: string, redirectUri: string): Promise<any> {
  return request<any>('POST', '/api/secmail/connect/oauth', { email, provider, code, redirectUri });
}

export async function secMailDisconnect(id: string): Promise<any> {
  return request<any>('POST', `/api/secmail/disconnect/${id}`);
}

export async function getSecMailEmails(accountId: string, page?: number, limit?: number): Promise<any> {
  let path = `/api/secmail/emails/${accountId}`;
  const params: string[] = [];
  if (page) params.push(`page=${page}`);
  if (limit) params.push(`limit=${limit}`);
  if (params.length) path += '?' + params.join('&');
  return request<any>('GET', path);
}

export async function secMailFetchEmails(accountId: string): Promise<any> {
  return request<any>('POST', `/api/secmail/fetch/${accountId}`);
}

export async function secMailAnalyze(accountId: string, emailId: string): Promise<any> {
  return request<any>('POST', `/api/secmail/analyze/${accountId}/${emailId}`);
}

export async function getSecMailSummary(): Promise<any> {
  return request<any>('GET', '/api/secmail/summary');
}

export async function biometricVerify(enrolledProfile: any, currentProfile: any, tolerance?: number): Promise<any> {
  return request<any>('POST', '/api/biometric/verify', {
    enrolledProfile,
    currentProfile,
    tolerance: tolerance || 15,
  });
}

export async function createTimeLockVault(params: { name: string; secret: string; numShares: number; threshold: number; heartbeatMinutes: number; expiresAfterMinutes: number }): Promise<any> {
  return request<any>('POST', '/api/timelock/vaults', params);
}

export async function getTimeLockVaults(): Promise<any> {
  return request<any>('GET', '/api/timelock/vaults');
}

export async function getTimeLockVault(id: string): Promise<any> {
  return request<any>('GET', `/api/timelock/vaults/${id}`);
}

export async function timeLockHeartbeat(id: string): Promise<any> {
  return request<any>('POST', `/api/timelock/vaults/${id}/heartbeat`);
}

export async function accessTimeLockVault(id: string, shares: { id: number; share: string }[]): Promise<any> {
  return request<any>('POST', `/api/timelock/vaults/${id}/access`, { shares });
}

export async function releaseTimeLockVault(id: string): Promise<any> {
  return request<any>('POST', `/api/timelock/vaults/${id}/release`);
}

export async function deleteTimeLockVault(id: string): Promise<any> {
  return request<any>('DELETE', `/api/timelock/vaults/${id}`);
}

export async function vulnForgeScan(url: string): Promise<any> {
  return request<any>('POST', '/api/vulnforge/scan', { url });
}

export async function vulnForgeReport(url: string): Promise<any> {
  return request<any>('POST', '/api/vulnforge/report', { url });
}

export async function vulnForgeHistory(): Promise<any> {
  return request<any>('GET', '/api/vulnforge/history');
}

export async function breachWatchCheck(password: string, email?: string): Promise<any> {
  return request<any>('POST', '/api/breachwatch/check', { password, email });
}

export async function breachWatchBatch(credentials: { password: string; email?: string }[]): Promise<any> {
  return request<any>('POST', '/api/breachwatch/batch', { credentials });
}

export async function breachWatchGenerate(length?: number, count?: number): Promise<any> {
  return request<any>('GET', `/api/breachwatch/generate?length=${length || 24}&count=${count || 1}`);
}

export async function cortexAnalyze(input: string): Promise<any> {
  return request<any>('POST', '/api/cortex/analyze', { input });
}

export async function ghostLinkCreate(message: string, expiresInMs?: number, maxAccess?: number): Promise<any> {
  return request<any>('POST', '/api/ghostlink/create', { message, expiresInMs, maxAccess });
}

export async function ghostLinkAccess(link: string): Promise<any> {
  return request<any>('POST', '/api/ghostlink/access', { link });
}

export async function ghostLinkStatus(link: string): Promise<any> {
  return request<any>('POST', '/api/ghostlink/status', { link });
}

export async function personaCreate(site: string, name?: string, username?: string, memo?: string, customPassword?: string, tags?: string[]): Promise<any> {
  return request<any>('POST', '/api/persona/create', { site, name, username, memo, customPassword, tags });
}

export async function personaList(tag?: string): Promise<any> {
  const path = tag ? `/api/persona/list?tag=${tag}` : '/api/persona/list';
  return request<any>('GET', path);
}

export async function personaGet(id: string, showPassword?: boolean): Promise<any> {
  return request<any>('GET', `/api/persona/${id}${showPassword ? '?password=true' : ''}`);
}

export async function personaUpdate(id: string, updates: any): Promise<any> {
  return request<any>('PUT', `/api/persona/${id}`, updates);
}

export async function personaDelete(id: string): Promise<any> {
  return request<any>('DELETE', `/api/persona/${id}`);
}

export async function personaSearch(q: string): Promise<any> {
  return request<any>('GET', `/api/persona/search?q=${q}`);
}

export async function membraneCreateWorkspace(name: string, policy?: any): Promise<any> {
  return request<any>('POST', '/api/membrane/workspaces', { name, policy });
}

export async function membraneListWorkspaces(): Promise<any> {
  return request<any>('GET', '/api/membrane/workspaces');
}

export async function membraneGetWorkspace(id: string): Promise<any> {
  return request<any>('GET', `/api/membrane/workspaces/${id}`);
}

export async function membraneDeleteWorkspace(id: string): Promise<any> {
  return request<any>('DELETE', `/api/membrane/workspaces/${id}`);
}

export async function netsightAnalyze(file: File): Promise<any> {
  const form = new FormData();
  form.append('pcap', file);
  const token = getToken();
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}/api/netsight/analyze`, { method: 'POST', headers, body: form });
  if (!res.ok) throw new Error((await res.json().catch(() => ({ error: res.statusText }))).error);
  return res.json();
}

export async function netsightListReports(): Promise<any> {
  return request<any>('GET', '/api/netsight/reports');
}

export async function netsightGetReport(id: string): Promise<any> {
  return request<any>('GET', `/api/netsight/reports/${id}`);
}

export async function netsightDeleteReport(id: string): Promise<any> {
  return request<any>('DELETE', `/api/netsight/reports/${id}`);
}

export async function clairvoyantAnalyze(credentials: any[]): Promise<any> {
  return request<any>('POST', '/api/clairvoyant/analyze', { credentials });
}

export async function clairvoyantListReports(): Promise<any> {
  return request<any>('GET', '/api/clairvoyant/reports');
}

export async function clairvoyantGetReport(id: string): Promise<any> {
  return request<any>('GET', `/api/clairvoyant/reports/${id}`);
}

export async function clairvoyantDeleteReport(id: string): Promise<any> {
  return request<any>('DELETE', `/api/clairvoyant/reports/${id}`);
}

export async function chaosKeyEncrypt(data: string, maxAccess?: number, expiresInMs?: number): Promise<any> {
  return request<any>('POST', '/api/chaoskey/encrypt', { data, maxAccess, expiresInMs });
}

export async function chaosKeyDecrypt(keyId: string, accessToken: string): Promise<any> {
  return request<any>('POST', '/api/chaoskey/decrypt', { keyId, accessToken });
}

export async function chaosKeyStatus(keyId: string): Promise<any> {
  return request<any>('GET', `/api/chaoskey/status/${keyId}`);
}
