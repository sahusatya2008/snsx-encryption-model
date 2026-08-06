'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { Lock, User, AlertCircle, Loader2, Eye, EyeOff, Smartphone, ArrowLeft } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useAuth } from '@/context/AuthContext';

const ThreeBackground = dynamic(() => import('@/components/ui/ThreeBackground').then((m) => m.ThreeBackground), {
  ssr: false,
});
import { SNSXLogo } from '@/components/landing/SNSXLogo';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [redirect, setRedirect] = useState('');

  const [needs2FA, setNeeds2FA] = useState(false);
  const [tempToken, setTempToken] = useState('');
  const [totpCode, setTotpCode] = useState('');

  const { login, loginWithTotp } = useAuth();
  const router = useRouter();
  const usernameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTimeout(() => usernameRef.current?.focus(), 400);
    const params = new URLSearchParams(window.location.search);
    const r = params.get('redirect');
    if (r) setRedirect(r);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) { setError('All fields required'); return; }
    setError('');
    setBusy(true);
    try {
      const result = await login(username, password);
      if (result && 'needs2fa' in result && result.needs2fa) {
        setNeeds2FA(true);
        setTempToken(result.tempToken);
        setBusy(false);
        return;
      }
      router.push(redirect || '/dashboard');
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      if (!needs2FA) setBusy(false);
    }
  };

  const handleTotpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (totpCode.length !== 6) { setError('Enter the 6-digit code'); return; }
    setError('');
    setBusy(true);
    try {
      await loginWithTotp(tempToken, totpCode);
      router.push(redirect || '/dashboard');
    } catch (err: any) {
      setError(err.message || 'Invalid code');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] flex">
      <ThreeBackground />

      {/* Back link */}
      <Link
        href="/"
        className="fixed top-6 left-6 z-20 flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-300 transition-colors"
      >
        <ArrowLeft size={14} />
        Back
      </Link>

      {/* Left — Decorative panel */}
      <div className="hidden lg:flex w-1/2 relative overflow-hidden items-center justify-center bg-gradient-to-br from-indigo-500/[0.02] via-transparent to-violet-500/[0.02]">
        <div className="relative">
          {/* Glow orbs */}
          <div className="orb" style={{
            width: '400px', height: '400px',
            background: 'radial-gradient(circle, rgba(79,108,247,0.08) 0%, transparent 60%)',
            top: '-20%', right: '-20%',
          }} />
          <div className="orb orb-fast" style={{
            width: '300px', height: '300px',
            background: 'radial-gradient(circle, rgba(124,92,252,0.06) 0%, transparent 60%)',
            bottom: '-10%', left: '-10%',
          }} />

          <motion.div
            className="relative z-10 text-center px-12"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="mx-auto mb-6 flex justify-center"><SNSXLogo size={56} /></div>
            <h2 className="text-3xl font-semibold text-white mb-3 tracking-tight">
              SNSX Engine v1.0
            </h2>
            <p className="text-sm text-gray-500 leading-relaxed max-w-sm mx-auto">
              Proprietary multi-layered cryptographic infrastructure with quantum-inspired
              permutation architecture. Your data, your rules.
            </p>
            <div className="mt-8 flex items-center justify-center gap-6 text-[11px] text-gray-600">
              <span className="flex items-center gap-1.5">
                <div className="w-1 h-1 rounded-full bg-emerald-400/50" />
                AES-256-GCM
              </span>
              <span className="flex items-center gap-1.5">
                <div className="w-1 h-1 rounded-full bg-indigo-400/50" />
                Zero-Trust
              </span>
              <span className="flex items-center gap-1.5">
                <div className="w-1 h-1 rounded-full bg-violet-400/50" />
                Quantum-Ready
              </span>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Right — Form */}
      <div className="flex-1 flex items-center justify-center p-6">
        <motion.div
          className="w-full max-w-sm"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="text-center mb-8">
            <motion.h1
              className="text-2xl font-semibold text-white mb-1.5"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35, duration: 0.5 }}
            >
              {needs2FA ? 'Two-Factor Auth' : 'Welcome back'}
            </motion.h1>
            <motion.p
              className="text-sm text-gray-500"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.45, duration: 0.5 }}
            >
              {needs2FA ? 'Enter the code from your authenticator app' : 'Sign in to your SNSX account'}
            </motion.p>
          </div>

          <AnimatePresence mode="wait">
            {needs2FA ? (
                                    
              <motion.div
                key="2fa"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3 }}
              >
                <div className="glass-card p-8">
                  {error && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="mb-4 flex items-center gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/15 text-red-400 text-xs"
                    >
                      <AlertCircle size={14} /> {error}
                    </motion.div>
                  )}

                  <form onSubmit={handleTotpSubmit} className="space-y-5">
                    <div className="flex justify-center mb-2">
                      <motion.div
                        className="p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/15"
                        animate={{ scale: [1, 1.05, 1] }}
                        transition={{ duration: 2, repeat: Infinity }}
                      >
                        <Smartphone size={36} className="text-indigo-400" />
                      </motion.div>
                    </div>

                    <div>
                      <label className="label">
                        <Smartphone size={13} /> Authentication Code
                      </label>
                      <input
                        type="text"
                        value={totpCode}
                        onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        className="snsx-input w-full text-center text-lg tracking-[0.5em]"
                        placeholder="000000"
                        maxLength={6}
                        autoFocus
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={busy || totpCode.length !== 6}
                      className="w-full snsx-button snsx-button-primary py-3"
                    >
                      {busy ? (
                        <span className="flex items-center justify-center gap-2">
                          <Loader2 size={16} className="animate-spin" /> Verifying...
                        </span>
                      ) : (
                        <span className="flex items-center justify-center gap-2">
                          Verify & Sign In
                          <svg className="arrow-forward w-4 h-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M3 8h10" /><path d="M9 4l4 4-4 4" />
                          </svg>
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => { setNeeds2FA(false); setTotpCode(''); setTempToken(''); }}
                      className="w-full text-xs text-gray-500 hover:text-gray-300 transition-colors"
                    >
                      &larr; Back to login
                    </button>
                  </form>
                </div>
              </motion.div>
            ) : (
                                         
              <motion.div
                key="password"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.3 }}
              >
                <div className="glass-card p-8">
                  {error && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="mb-4 flex items-center gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/15 text-red-400 text-xs"
                    >
                      <AlertCircle size={14} /> {error}
                    </motion.div>
                  )}

                  <form onSubmit={handleSubmit} className="space-y-5">
                    <div>
                      <label className="label">
                        <User size={13} /> Username
                      </label>
                      <input
                        ref={usernameRef}
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        className="snsx-input w-full"
                        placeholder="Enter your username"
                      />
                    </div>

                    <div>
                      <label className="label">
                        <Lock size={13} /> Password
                      </label>
                      <div className="relative">
                        <input
                          type={showPw ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="snsx-input w-full pr-10"
                          placeholder="Enter your password"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPw(!showPw)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 transition-colors"
                        >
                          {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full snsx-button snsx-button-primary py-3 group"
                    >
                      {busy ? (
                        <span className="flex items-center justify-center gap-2">
                          <Loader2 size={16} className="animate-spin" /> Signing in...
                        </span>
                      ) : (
                        <span className="flex items-center justify-center gap-2">
                          Sign In
                          <svg className="arrow-forward w-4 h-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M3 8h10" /><path d="M9 4l4 4-4 4" />
                          </svg>
                        </span>
                      )}
                    </button>
                  </form>

                  <div className="mt-6 pt-5 border-t border-[var(--border)] text-center">
                    <p className="text-xs text-gray-500">
                      Don&apos;t have an account?{' '}
                      <Link href="/auth/register" className="text-indigo-400 hover:text-indigo-300 transition-colors">
                        Register
                      </Link>
                    </p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
}
