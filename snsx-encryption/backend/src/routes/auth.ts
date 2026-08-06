import { Router } from 'express';
import { userService } from '../services/users';
import { activityLog } from '../services/activity-log';
import { authenticate } from '../middleware/auth';
import jwt from 'jsonwebtoken';

const router = Router();

const JWT_SECRET = process.env.JWT_SECRET || 'snsx-jwt-secret-change-in-production-32chars';

router.post('/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;
    if (!username || !email || !password) {
      return res.status(400).json({ error: 'Username, email, and password required', code: 'AUTH_010' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be 6+ characters', code: 'AUTH_011' });
    }
    if (username.length < 3) {
      return res.status(400).json({ error: 'Username must be 3+ characters', code: 'AUTH_012' });
    }
    const user = await userService.createUser(username, email, password);
    activityLog.logAuth('register', user.id, user.username, { email }, req.ip);
    res.status(201).json({ status: 'created', user });
  } catch (err: any) {
    if (err.message.includes('already exists')) {
      return res.status(409).json({ error: err.message, code: 'AUTH_013' });
    }
    console.error('[Auth] Register error:', err);
    res.status(500).json({ error: 'Registration failed', code: 'AUTH_014' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { username, password, totpToken } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password required', code: 'AUTH_015' });
    }

    const userData = userService.getUserByUsername(username);
    if (!userData) {
      activityLog.logAuth('login_failed', 'unknown', username, {}, req.ip);
      return res.status(401).json({ error: 'Invalid credentials', code: 'AUTH_016' });
    }

    if (userService.hasTotpEnabled(userData.id)) {
                                                       
      const pwOk = await userService.verifyPassword(userData.id, password);
      if (!pwOk) {
        activityLog.logAuth('login_failed', userData.id, username, {}, req.ip);
        return res.status(401).json({ error: 'Invalid credentials', code: 'AUTH_016' });
      }
      if (!totpToken) {
                                                                
        const tempToken = jwt.sign(
          { id: userData.id, username: userData.username, purpose: '2fa' },
          JWT_SECRET,
          { expiresIn: '5m' }
        );
        return res.json({ status: 'needs_2fa', tempToken, message: 'TOTP code required' });
      }
                    
      const secret = userService.getTotpSecret(userData.id);
      if (!secret || !userService.verifyTotp(totpToken, secret)) {
        activityLog.logAuth('login_failed', userData.id, username, { reason: 'invalid_totp' }, req.ip);
        return res.status(401).json({ error: 'Invalid TOTP code', code: 'AUTH_023' });
      }
    }

    const result = await userService.authenticate(username, password);
    if (!result) {
      activityLog.logAuth('login_failed', 'unknown', username, {}, req.ip);
      return res.status(401).json({ error: 'Invalid credentials', code: 'AUTH_016' });
    }
    activityLog.logAuth('login', result.user.id, result.user.username, {}, req.ip);
    res.json({ status: 'authenticated', user: result.user, token: result.token });
  } catch (err) {
    console.error('[Auth] Login error:', err);
    res.status(500).json({ error: 'Login failed', code: 'AUTH_017' });
  }
});

router.get('/me', authenticate, (req, res) => {
  const user = userService.getUser(req.user!.id);
  if (!user) return res.status(404).json({ error: 'User not found', code: 'AUTH_018' });
  res.json({ user });
});

router.put('/profile', authenticate, async (req, res) => {
  try {
    const { username, email } = req.body;
    const updated = userService.updateUser(req.user!.id, { username, email });
    if (!updated) return res.status(404).json({ error: 'User not found', code: 'AUTH_018' });
    activityLog.logAuth('profile_update', req.user!.id, req.user!.username, { username, email }, req.ip);
    res.json({ status: 'updated', user: updated });
  } catch (err: any) {
    if (err.message.includes('already exists')) {
      return res.status(409).json({ error: err.message, code: 'AUTH_013' });
    }
    res.status(500).json({ error: 'Update failed', code: 'AUTH_019' });
  }
});

router.put('/password', authenticate, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current and new password required', code: 'AUTH_020' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be 6+ characters', code: 'AUTH_011' });
    }
    const user = userService.getUser(req.user!.id);
    if (!user) return res.status(404).json({ error: 'User not found', code: 'AUTH_018' });
    const auth = await userService.authenticate(user.username, currentPassword);
    if (!auth) {
      return res.status(401).json({ error: 'Current password is incorrect', code: 'AUTH_021' });
    }
    await userService.changePassword(req.user!.id, newPassword);
    activityLog.logAuth('password_change', req.user!.id, req.user!.username, {}, req.ip);
    res.json({ status: 'updated' });
  } catch (err) {
    res.status(500).json({ error: 'Password change failed', code: 'AUTH_022' });
  }
});

router.post('/2fa/setup', authenticate, async (req, res) => {
  try {
    const user = userService.getUser(req.user!.id);
    if (!user) return res.status(404).json({ error: 'User not found', code: 'AUTH_018' });
    if (userService.hasTotpEnabled(user.id)) {
      return res.status(400).json({ error: '2FA already enabled', code: 'AUTH_024' });
    }
    const secret = userService.generateTotpSecret();
    const qrDataUrl = await userService.generateTotpQr(user.username, secret);
    activityLog.logAuth('2fa_setup_initiated', user.id, user.username, {}, req.ip);
    res.json({ status: 'ready', secret, qr: qrDataUrl, username: user.username });
  } catch (err) {
    console.error('[Auth] 2FA setup error:', err);
    res.status(500).json({ error: '2FA setup failed', code: 'AUTH_025' });
  }
});

router.post('/2fa/verify', authenticate, async (req, res) => {
  try {
    const { secret, totpToken } = req.body;
    if (!secret || !totpToken) {
      return res.status(400).json({ error: 'Secret and TOTP token required', code: 'AUTH_026' });
    }
    const ok = userService.verifyTotp(totpToken, secret);
    if (!ok) {
      return res.status(400).json({ error: 'Invalid TOTP code. Check that your authenticator app time is synced.', code: 'AUTH_027' });
    }
    userService.enableTotp(req.user!.id, secret);
    activityLog.logAuth('2fa_enabled', req.user!.id, req.user!.username, {}, req.ip);
    res.json({ status: '2fa_enabled', message: 'Two-factor authentication is now active' });
  } catch (err) {
    res.status(500).json({ error: '2FA verification failed', code: 'AUTH_028' });
  }
});

router.post('/2fa/disable', authenticate, async (req, res) => {
  try {
    const { password, totpToken } = req.body;
    if (!password) {
      return res.status(400).json({ error: 'Password required', code: 'AUTH_020' });
    }
    const user = userService.getUser(req.user!.id);
    if (!user) return res.status(404).json({ error: 'User not found', code: 'AUTH_018' });
    const auth = await userService.authenticate(user.username, password);
    if (!auth) {
      return res.status(401).json({ error: 'Password is incorrect', code: 'AUTH_021' });
    }
    if (userService.hasTotpEnabled(user.id)) {
      if (!totpToken) {
        return res.status(400).json({ error: 'TOTP code required to disable 2FA', code: 'AUTH_029' });
      }
      const secret = userService.getTotpSecret(user.id);
      if (!secret || !userService.verifyTotp(totpToken, secret)) {
        return res.status(401).json({ error: 'Invalid TOTP code', code: 'AUTH_023' });
      }
    }
    userService.disableTotp(req.user!.id);
    activityLog.logAuth('2fa_disabled', req.user!.id, req.user!.username, {}, req.ip);
    res.json({ status: '2fa_disabled', message: 'Two-factor authentication has been disabled' });
  } catch (err) {
    res.status(500).json({ error: '2FA disable failed', code: 'AUTH_030' });
  }
});

router.get('/2fa/status', authenticate, (req, res) => {
  const enabled = userService.hasTotpEnabled(req.user!.id);
  res.json({ enabled });
});

router.post('/login/2fa', async (req, res) => {
  try {
    const { tempToken, totpToken } = req.body;
    if (!tempToken || !totpToken) {
      return res.status(400).json({ error: 'Temp token and TOTP code required', code: 'AUTH_031' });
    }
    let payload: any;
    try {
      payload = jwt.verify(tempToken, JWT_SECRET);
    } catch {
      return res.status(401).json({ error: 'Temp token expired or invalid', code: 'AUTH_032' });
    }
    if (payload.purpose !== '2fa') {
      return res.status(401).json({ error: 'Invalid token purpose', code: 'AUTH_033' });
    }
    const secret = userService.getTotpSecret(payload.id);
    if (!secret || !userService.verifyTotp(totpToken, secret)) {
      activityLog.logAuth('login_failed', payload.id, payload.username, { reason: 'invalid_totp' }, req.ip);
      return res.status(401).json({ error: 'Invalid TOTP code', code: 'AUTH_023' });
    }
    const user = userService.getUser(payload.id);
    if (!user) return res.status(404).json({ error: 'User not found', code: 'AUTH_018' });
    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: '24h' }
    );
    activityLog.logAuth('login', user.id, user.username, { via: '2fa' }, req.ip);
    res.json({ status: 'authenticated', user, token });
  } catch (err) {
    res.status(500).json({ error: '2FA login failed', code: 'AUTH_034' });
  }
});

router.post('/challenge', (req, res) => {
  const challenge = Array.from({ length: 32 }, () =>
    Math.floor(Math.random() * 256).toString(16).padStart(2, '0')
  ).join('');
  res.json({ challenge, type: 'snsx-auth-challenge', expiresIn: 300 });
});

router.post('/logout', (req, res) => {
  res.json({ status: 'session_terminated' });
});

export { router as authRoutes };
