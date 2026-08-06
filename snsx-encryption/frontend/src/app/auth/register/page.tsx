'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { Lock, User, Mail, AlertCircle, Loader2, Eye, EyeOff, ArrowLeft, Check, ArrowRight } from 'lucide-react';
import dynamic from 'next/dynamic';
import { registerUser } from '@/lib/api';

const ThreeBackground = dynamic(() => import('@/components/ui/ThreeBackground').then((m) => m.ThreeBackground), {
  ssr: false,
});
import { SNSXLogo } from '@/components/landing/SNSXLogo';

export default function RegisterPage() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const router = useRouter();
  const usernameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTimeout(() => usernameRef.current?.focus(), 400);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !email || !password) { setError('All fields required'); return; }
    if (username.length < 3) { setError('Username must be 3+ characters'); return; }
    if (password.length < 6) { setError('Password must be 6+ characters'); return; }
    if (password !== confirm) { setError('Passwords do not match'); return; }
    setError('');
    setBusy(true);
    try {
      await registerUser(username, email, password);
      setDone(true);
      setTimeout(() => router.push('/auth/login'), 2000);
    } catch (err: any) {
      setError(err.message || 'Registration failed');
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center p-6">
        <ThreeBackground />
        <motion.div
          className="glass-card p-10 max-w-sm text-center relative z-10"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: 'spring', stiffness: 300, damping: 20 }}
            className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/15 flex items-center justify-center mx-auto mb-5"
          >
            <Check size={28} className="text-emerald-400" />
          </motion.div>
          <h2 className="text-lg font-semibold text-white mb-2">Account Created</h2>
          <p className="text-sm text-gray-500">Redirecting to login...</p>
          <div className="mt-6 flex justify-center">
            <Loader2 size={18} className="animate-spin text-indigo-400" />
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] flex">
      <ThreeBackground />

      <Link
        href="/"
        className="fixed top-6 left-6 z-20 flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-300 transition-colors"
      >
        <ArrowLeft size={14} />
        Back
      </Link>

      {/* Left — Decorative panel */}
      <div className="hidden lg:flex w-1/2 relative overflow-hidden items-center justify-center bg-gradient-to-br from-violet-500/[0.02] via-transparent to-indigo-500/[0.02]">
        <div className="relative">
          <div className="orb" style={{
            width: '400px', height: '400px',
            background: 'radial-gradient(circle, rgba(124,92,252,0.08) 0%, transparent 60%)',
            top: '-20%', left: '-20%',
          }} />
          <div className="orb orb-fast" style={{
            width: '300px', height: '300px',
            background: 'radial-gradient(circle, rgba(79,108,247,0.06) 0%, transparent 60%)',
            bottom: '-10%', right: '-10%',
          }} />

          <motion.div
            className="relative z-10 text-center px-12"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="mx-auto mb-6 flex justify-center"><SNSXLogo size={56} /></div>
            <h2 className="text-3xl font-semibold text-white mb-3 tracking-tight">
              Join the Network
            </h2>
            <p className="text-sm text-gray-500 leading-relaxed max-w-sm mx-auto">
              Create your secure sovereign identity. Military-grade protection from day one.
            </p>
            <div className="mt-10 space-y-3 text-left max-w-xs mx-auto">
              {[
                'Access to SNSX Encryption Engine',
                'Secure file vault & sharing',
                'Real-time threat monitoring',
                'Multi-layer encryption tools',
              ].map((item, i) => (
                <motion.div
                  key={item}
                  className="flex items-center gap-3 text-xs text-gray-400"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.5 + i * 0.1 }}
                >
                  <div className="w-4 h-4 rounded-full bg-indigo-500/10 border border-indigo-500/15 flex items-center justify-center shrink-0">
                    <Check size={8} className="text-indigo-400" />
                  </div>
                  {item}
                </motion.div>
              ))}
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
              Create account
            </motion.h1>
            <motion.p
              className="text-sm text-gray-500"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.45, duration: 0.5 }}
            >
              Start with a free account. No credit card required.
            </motion.p>
          </div>

          <div className="glass-card p-8">
            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mb-4 flex items-center gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/15 text-red-400 text-xs"
                >
                  <AlertCircle size={14} /> {error}
                </motion.div>
              )}
            </AnimatePresence>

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
                  placeholder="Choose a username"
                />
              </div>

              <div>
                <label className="label">
                  <Mail size={13} /> Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="snsx-input w-full"
                  placeholder="your@email.com"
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
                    placeholder="6+ characters"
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

              <div>
                <label className="label">
                  <Lock size={13} /> Confirm Password
                </label>
                <input
                  type={showPw ? 'text' : 'password'}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className="snsx-input w-full"
                  placeholder="Repeat password"
                />
              </div>

              <button type="submit" disabled={busy} className="w-full snsx-button snsx-button-primary py-3 group">
                {busy ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 size={16} className="animate-spin" /> Creating account...
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    Create Account
                    <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
                  </span>
                )}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-[var(--border)] text-center">
              <p className="text-xs text-gray-500">
                Already have an account?{' '}
                <Link href="/auth/login" className="text-indigo-400 hover:text-indigo-300 transition-colors">
                  Sign in
                </Link>
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
