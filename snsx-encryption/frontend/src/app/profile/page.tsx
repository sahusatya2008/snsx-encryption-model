'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  User, Mail, Key, AlertCircle, Check, Loader2,
  Eye, EyeOff, Smartphone, QrCode, Copy, ChevronLeft, ArrowLeft,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import dynamic from 'next/dynamic';
import { updateProfile, changePassword, setup2FA, verify2FA, disable2FA, get2FAStatus } from '@/lib/api';

const ThreeBackground = dynamic(() => import('@/components/ui/ThreeBackground').then((m) => m.ThreeBackground), {
  ssr: false,
});
import { SNSXLogo } from '@/components/landing/SNSXLogo';

export default function ProfilePage() {
  const { user, loading, refresh } = useAuth();
  const router = useRouter();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  const [twoFAEnabled, setTwoFAEnabled] = useState(false);
  const [twoFALoading, setTwoFALoading] = useState(true);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [secretKey, setSecretKey] = useState('');
  const [totpToken, setTotpToken] = useState('');
  const [twoFAMsg, setTwoFAMsg] = useState('');
  const [twoFAErr, setTwoFAErr] = useState('');
  const [setupMode, setSetupMode] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [disablePw, setDisablePw] = useState('');
  const [disableTotp, setDisableTotp] = useState('');
  const [disabling, setDisabling] = useState(false);
  const [showDisableForm, setShowDisableForm] = useState(false);
  const [copyMsg, setCopyMsg] = useState('');

  useEffect(() => {
    if (!loading && !user) { router.push('/auth/login'); return; }
    if (user) {
      setUsername(user.username);
      setEmail(user.email);
      get2FAStatus().then(r => setTwoFAEnabled(r.enabled)).catch(() => {}).finally(() => setTwoFALoading(false));
    }
  }, [user, loading, router]);

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center">
        <Loader2 size={32} className="animate-spin text-indigo-400" />
      </div>
    );
  }

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileErr(''); setProfileMsg('');
    if (!username || !email) { setProfileErr('All fields required'); return; }
    setSavingProfile(true);
    try {
      await updateProfile(username, email);
      await refresh();
      setProfileMsg('Profile updated');
    } catch (err: any) { setProfileErr(err.message); }
    finally { setSavingProfile(false); }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwErr(''); setPwMsg('');
    if (!currentPw || !newPw || !confirmPw) { setPwErr('All fields required'); return; }
    if (newPw.length < 6) { setPwErr('New password must be 6+ characters'); return; }
    if (newPw !== confirmPw) { setPwErr('Passwords do not match'); return; }
    setSavingPw(true);
    try {
      await changePassword(currentPw, newPw);
      setPwMsg('Password changed');
      setCurrentPw(''); setNewPw(''); setConfirmPw('');
    } catch (err: any) { setPwErr(err.message); }
    finally { setSavingPw(false); }
  };

  const handle2FASetup = async () => {
    setTwoFAErr(''); setTwoFAMsg(''); setSetupMode(true);
    try {
      const result = await setup2FA();
      setQrDataUrl(result.qr);
      setSecretKey(result.secret);
    } catch (err: any) { setTwoFAErr(err.message); setSetupMode(false); }
  };

  const handle2FAVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!totpToken) { setTwoFAErr('Enter the 6-digit code'); return; }
    setVerifying(true);
    try {
      await verify2FA(secretKey, totpToken);
      setTwoFAMsg('Two-factor authentication is now active');
      setTwoFAEnabled(true);
      setSetupMode(false);
      setTotpToken('');
    } catch (err: any) { setTwoFAErr(err.message); }
    finally { setVerifying(false); }
  };

  const handle2FADisable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disablePw) { setTwoFAErr('Password required'); return; }
    if (!disableTotp) { setTwoFAErr('TOTP code required'); return; }
    setDisabling(true);
    try {
      await disable2FA(disablePw, disableTotp);
      setTwoFAMsg('Two-factor authentication disabled');
      setTwoFAEnabled(false);
      setShowDisableForm(false);
      setDisablePw(''); setDisableTotp('');
    } catch (err: any) { setTwoFAErr(err.message); }
    finally { setDisabling(false); }
  };

  const copySecret = () => {
    navigator.clipboard.writeText(secretKey);
    setCopyMsg('Copied!');
    setTimeout(() => setCopyMsg(''), 2000);
  };

  return (
    <div className="min-h-screen bg-[var(--bg)]">
      <ThreeBackground />

      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg)]/80 backdrop-blur-xl">
        <div className="flex items-center justify-between px-6 h-16">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/dashboard')}
              className="p-2 rounded-xl hover:bg-white/[0.04] text-gray-500 hover:text-gray-300 transition-colors"
            >
              <ArrowLeft size={18} />
            </button>
            <div className="w-px h-5 bg-[var(--border)]" />
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500/30 to-cyan-500/30 flex items-center justify-center border border-indigo-500/10">
              <User size={16} className="text-indigo-400" />
            </div>
            <div>
              <span className="text-sm font-semibold text-white">Profile</span>
              <span className="text-[10px] text-gray-600 ml-2 font-mono">Settings</span>
            </div>
          </div>
          <div className="badge badge-indigo text-[11px]">
            {user.role}
          </div>
        </div>
      </header>

      <div className="relative z-10 max-w-2xl mx-auto p-6 lg:p-8 space-y-6">
        {/* Profile Header Card */}
        <motion.div
          className="glass-card p-6"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="flex items-center gap-5">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500/20 to-cyan-500/20 flex items-center justify-center border border-indigo-500/10">
              <User size={28} className="text-indigo-400" />
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="text-lg font-semibold text-white">{user.username}</h1>
              <p className="text-sm text-gray-500">{user.email}</p>
              <div className="flex items-center gap-3 mt-2">
                <div className="badge" style={{
                  background: user.role === 'admin'
                    ? 'rgba(234,179,8,0.08)'
                    : 'rgba(79,108,247,0.08)',
                  border: user.role === 'admin'
                    ? '1px solid rgba(234,179,8,0.15)'
                    : '1px solid rgba(79,108,247,0.15)',
                  color: user.role === 'admin' ? '#fbbf24' : '#818cf8',
                }}>
                  {user.role}
                </div>
                <span className="text-[11px] text-gray-600">
                  Member since {new Date(user.createdAt).toLocaleDateString()}
                </span>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Edit Profile */}
        <motion.div
          className="glass-card p-6"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        >
          <h3 className="section-title mb-5">
            <User size={14} className="text-indigo-400" />
            Edit Profile
          </h3>
          <AnimatePresence>
            {profileMsg && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="mb-4 flex items-center gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/15 text-emerald-400 text-xs"
              >
                <Check size={14} /> {profileMsg}
              </motion.div>
            )}
            {profileErr && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="mb-4 flex items-center gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/15 text-red-400 text-xs"
              >
                <AlertCircle size={14} /> {profileErr}
              </motion.div>
            )}
          </AnimatePresence>
          <form onSubmit={handleProfileUpdate} className="space-y-4">
            <div>
              <label className="label"><User size={13} /> Username</label>
              <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} className="snsx-input w-full" />
            </div>
            <div>
              <label className="label"><Mail size={13} /> Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="snsx-input w-full" />
            </div>
            <div className="flex justify-end">
              <button type="submit" disabled={savingProfile} className="snsx-button snsx-button-primary group">
                {savingProfile ? (
                  <span className="flex items-center gap-2"><Loader2 size={14} className="animate-spin" /> Saving...</span>
                ) : (
                  <span className="flex items-center gap-2">
                    Save Changes
                    <svg className="arrow-forward w-3.5 h-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 8h10" /><path d="M9 4l4 4-4 4" />
                    </svg>
                  </span>
                )}
              </button>
            </div>
          </form>
        </motion.div>

        {/* Change Password */}
        <motion.div
          className="glass-card p-6"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        >
          <h3 className="section-title mb-5">
            <Key size={14} className="text-indigo-400" />
            Change Password
          </h3>
          <AnimatePresence>
            {pwMsg && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="mb-4 flex items-center gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/15 text-emerald-400 text-xs"
              >
                <Check size={14} /> {pwMsg}
              </motion.div>
            )}
            {pwErr && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="mb-4 flex items-center gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/15 text-red-400 text-xs"
              >
                <AlertCircle size={14} /> {pwErr}
              </motion.div>
            )}
          </AnimatePresence>
          <form onSubmit={handlePasswordChange} className="space-y-4">
            <div>
              <label className="label"><Key size={13} /> Current Password</label>
              <input type="password" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} className="snsx-input w-full" />
            </div>
            <div className="relative">
              <label className="label"><Key size={13} /> New Password</label>
              <input type={showPw ? 'text' : 'password'} value={newPw} onChange={(e) => setNewPw(e.target.value)} className="snsx-input w-full pr-10" />
              <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-[38px] text-gray-500 hover:text-gray-300 transition-colors">
                {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
            <div>
              <label className="label"><Key size={13} /> Confirm New Password</label>
              <input type={showPw ? 'text' : 'password'} value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} className="snsx-input w-full" />
            </div>
            <div className="flex justify-end">
              <button type="submit" disabled={savingPw} className="snsx-button px-6" style={{
                background: 'linear-gradient(135deg, #d97706, #ea580c)',
                color: '#fff',
                boxShadow: '0 2px 16px rgba(234,88,12,0.2)',
              }}>
                {savingPw ? (
                  <span className="flex items-center gap-2"><Loader2 size={14} className="animate-spin" /> Changing...</span>
                ) : 'Change Password'}
              </button>
            </div>
          </form>
        </motion.div>

        {/* Two-Factor Authentication */}
        <motion.div
          className="glass-card p-6"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        >
          <h3 className="section-title mb-5">
            <Smartphone size={14} className="text-indigo-400" />
            Two-Factor Authentication
          </h3>

          {twoFALoading ? (
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <Loader2 size={16} className="animate-spin text-indigo-400" />
              Loading status...
            </div>
          ) : twoFAEnabled ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/15 text-emerald-400 text-xs">
                <Check size={14} /> Two-factor authentication is active
              </div>

              {showDisableForm ? (
                <form onSubmit={handle2FADisable} className="space-y-3">
                  <div>
                    <label className="label"><Key size={13} /> Password</label>
                    <input type="password" value={disablePw} onChange={(e) => setDisablePw(e.target.value)} className="snsx-input w-full" />
                  </div>
                  <div>
                    <label className="label"><Smartphone size={13} /> Authenticator Code</label>
                    <input
                      type="text"
                      value={disableTotp}
                      onChange={(e) => setDisableTotp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      className="snsx-input w-full"
                      placeholder="000000"
                      maxLength={6}
                    />
                  </div>
                  <div className="flex gap-2 justify-end">
                    <button type="submit" disabled={disabling} className="snsx-button snsx-button-danger">
                      {disabling ? <Loader2 size={14} className="animate-spin" /> : 'Confirm Disable'}
                    </button>
                    <button type="button" onClick={() => setShowDisableForm(false)} className="snsx-button snsx-button-ghost">
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <button onClick={() => setShowDisableForm(true)} className="snsx-button snsx-button-danger group">
                  <span className="flex items-center gap-2">
                    Disable Two-Factor Auth
                    <svg className="arrow-forward w-3.5 h-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 8h10" /><path d="M9 4l4 4-4 4" />
                    </svg>
                  </span>
                </button>
              )}
            </div>
          ) : setupMode ? (
            <div className="space-y-5">
              <AnimatePresence>
                {(twoFAMsg || twoFAErr) && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className={`flex items-center gap-2 p-3 rounded-xl text-xs ${
                      twoFAMsg
                        ? 'bg-emerald-500/10 border border-emerald-500/15 text-emerald-400'
                        : 'bg-red-500/10 border border-red-500/15 text-red-400'
                    }`}
                  >
                    {twoFAMsg ? <Check size={14} /> : <AlertCircle size={14} />}
                    {twoFAMsg || twoFAErr}
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="flex justify-center">
                {qrDataUrl ? (
                  <div className="p-3 rounded-2xl bg-white/[0.02] border border-[var(--border)]">
                    <img src={qrDataUrl} alt="TOTP QR Code" className="w-48 h-48" />
                  </div>
                ) : (
                  <div className="w-48 h-48 rounded-2xl bg-white/[0.02] border border-[var(--border)] flex items-center justify-center">
                    <QrCode size={48} className="text-gray-600" />
                  </div>
                )}
              </div>

              <div>
                <label className="label"><Key size={13} /> Secret Key</label>
                <div className="flex gap-2">
                  <code className="flex-1 p-3 rounded-xl bg-black/30 border border-[var(--border)] text-xs font-mono text-cyan-300 break-all select-all">
                    {secretKey}
                  </code>
                  <button onClick={copySecret} className="p-3 rounded-xl bg-white/[0.03] border border-[var(--border)] text-gray-500 hover:text-indigo-400 hover:border-indigo-500/30 transition-all">
                    <Copy size={14} />
                  </button>
                </div>
                {copyMsg && <span className="text-[10px] text-emerald-400 mt-1.5 block">{copyMsg}</span>}
              </div>

              <p className="text-xs text-gray-500">
                Scan the QR code with Google Authenticator, Authy, or any TOTP app, then enter the 6-digit code below:
              </p>

              <form onSubmit={handle2FAVerify} className="space-y-3">
                <input
                  type="text"
                  value={totpToken}
                  onChange={(e) => setTotpToken(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="snsx-input w-full text-center text-lg tracking-[0.5em]"
                  placeholder="000000"
                  maxLength={6}
                />
                <button
                  type="submit"
                  disabled={verifying || totpToken.length !== 6}
                  className="w-full snsx-button snsx-button-primary py-3 group"
                >
                  {verifying ? (
                    <span className="flex items-center justify-center gap-2"><Loader2 size={16} className="animate-spin" /> Verifying...</span>
                  ) : (
                    <span className="flex items-center justify-center gap-2">
                      Verify & Enable
                      <svg className="arrow-forward w-4 h-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 8h10" /><path d="M9 4l4 4-4 4" />
                      </svg>
                    </span>
                  )}
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-4">
              <AnimatePresence>
                {(twoFAMsg || twoFAErr) && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className={`flex items-center gap-2 p-3 rounded-xl text-xs ${
                      twoFAMsg
                        ? 'bg-emerald-500/10 border border-emerald-500/15 text-emerald-400'
                        : 'bg-red-500/10 border border-red-500/15 text-red-400'
                    }`}
                  >
                    {twoFAMsg ? <Check size={14} /> : <AlertCircle size={14} />}
                    {twoFAMsg || twoFAErr}
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="flex items-start gap-3 p-4 rounded-xl bg-white/[0.02] border border-[var(--border)]">
                <div className="mt-0.5 shrink-0"><SNSXLogo size={18} /></div>
                <div className="text-xs text-gray-500 leading-relaxed">
                  <p>Add an extra layer of security to your account. After enabling, you&apos;ll need a 6-digit code from your authenticator app to log in.</p>
                </div>
              </div>
              <button onClick={handle2FASetup} className="snsx-button px-6" style={{
                background: 'linear-gradient(135deg, #4f6cf7, #06b6d4)',
                color: '#fff',
                boxShadow: '0 2px 16px rgba(79,108,247,0.2)',
              }}>
                <span className="flex items-center gap-2">
                  <QrCode size={16} /> Set Up Two-Factor Auth
                </span>
              </button>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
