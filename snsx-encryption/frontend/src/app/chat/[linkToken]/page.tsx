'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  Lock, Users, LogIn, ChevronLeft, Shield, AlertTriangle, MessageCircle,
  Clock, User, Key, ExternalLink,
} from 'lucide-react';
import { getToken, setToken } from '@/lib/api';

export default function ChatRoomLinkPage() {
  const params = useParams();
  const router = useRouter();
  const linkToken = params?.linkToken as string;
  const [roomInfo, setRoomInfo] = useState<{ id: string; name: string; maxParticipants: number; participantCount: number; expiresAt: number | null } | null>(null);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [joining, setJoining] = useState(false);
  const [loading, setLoading] = useState(true);
  const [passwordVerified, setPasswordVerified] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);

  useEffect(() => {
    setIsLoggedIn(!!getToken());
  }, []);

  useEffect(() => {
    if (!linkToken) return;
    const savedPw = sessionStorage.getItem('chat_password');
    const savedToken = sessionStorage.getItem('chat_linkToken');
    if (savedPw && savedToken === linkToken) {
      setPassword(savedPw);
      sessionStorage.removeItem('chat_password');
      sessionStorage.removeItem('chat_linkToken');
    }
    fetch(`/api/chat/link/${linkToken}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data) setRoomInfo(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [linkToken]);

  const doJoin = useCallback(async () => {
    setJoining(true);
    setError('');
    try {
      const token = getToken();
      const uid = token ? JSON.parse(atob(token.split('.')[1])).id : '';
      const r = await fetch('/api/chat/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ linkToken, password, userId: uid }),
      });
      if (!r.ok) { const e = await r.json(); throw new Error(e.error); }
      const data = await r.json();
      sessionStorage.setItem('chat_auto_join', JSON.stringify({
        linkToken, password, roomId: data.roomId, roomName: data.name,
      }));
      router.push('/dashboard');
    } catch (e: any) {
      setError(e.message);
      setJoining(false);
    }
  }, [linkToken, password, router]);

  const handleVerifyPassword = async () => {
    if (!password) return;
    setError('');
    setJoining(true);
    try {
      const r = await fetch('/api/chat/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ linkToken, password, userId: 'verify_only' }),
      });
      if (!r.ok) {
        if (r.status === 403) throw new Error('Invalid password or room is full');
        throw new Error('Room not found');
      }
      setPasswordVerified(true);
      if (isLoggedIn) {
        await doJoin();
      } else {
        setShowLogin(true);
        setJoining(false);
      }
    } catch (e: any) {
      setError(e.message);
      setJoining(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginUser || !loginPass) { setError('All fields required'); return; }
    setError('');
    setLoginBusy(true);
    try {
      const r = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: loginUser, password: loginPass }),
      });
      if (!r.ok) { const err = await r.json(); throw new Error(err.error || 'Login failed'); }
      const data = await r.json();
      if (data.token) setToken(data.token);
      setIsLoggedIn(true);
      setShowLogin(false);
      await doJoin();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoginBusy(false);
    }
  };

  const handleRegisterRedirect = () => {
    sessionStorage.setItem('chat_linkToken', linkToken);
    sessionStorage.setItem('chat_password', password);
    router.push(`/auth/register?redirect=/chat/${linkToken}`);
  };

  const isExpired = roomInfo?.expiresAt ? Date.now() > roomInfo.expiresAt : false;
  const isFull = roomInfo ? roomInfo.participantCount >= roomInfo.maxParticipants : false;

  const ErrorPopup = () => error ? (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => { setError(''); setJoining(false); setLoginBusy(false); }}>
      <div className="bg-[var(--bg)] border border-red-500/30 rounded-xl p-6 max-w-sm mx-4 shadow-2xl" onClick={e => e.stopPropagation()}>
        <AlertTriangle size={40} className="mx-auto mb-3 text-red-400" />
        <h3 className="text-lg font-semibold text-center mb-2">Access Denied</h3>
        <p className="text-sm text-[var(--text-secondary)] text-center mb-4">{error}</p>
        <button onClick={() => { setError(''); setJoining(false); setLoginBusy(false); }}
          className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 font-medium transition-colors">
          Try Again
        </button>
      </div>
    </div>
  ) : null;

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center">
        <MessageCircle className="animate-pulse text-indigo-400" size={48} />
      </div>
    );
  }

  if (!roomInfo || isExpired) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center p-4">
        <div className="text-center max-w-sm">
          {isExpired ? (
            <>
              <Clock className="mx-auto mb-4 text-red-400" size={48} />
              <h2 className="text-xl font-bold mb-2">Room Has Expired</h2>
              <p className="text-[var(--text-secondary)]">This chat room has expired and all data has been permanently deleted. It cannot be recovered.</p>
            </>
          ) : (
            <>
              <AlertTriangle className="mx-auto mb-4 text-red-400" size={48} />
              <h2 className="text-xl font-bold mb-2">Room Not Found</h2>
              <p className="text-[var(--text-secondary)]">This chat room does not exist or is no longer active.</p>
            </>
          )}
          <a href="/dashboard" className="mt-6 inline-flex items-center gap-1 text-sm text-indigo-400 hover:text-indigo-300">
            <ChevronLeft size={14} /> Go to Dashboard
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center p-4">
      <div className="max-w-sm w-full">
        <div className="text-center mb-8">
          <MessageCircle className="mx-auto mb-4 text-indigo-400" size={48} />
          <h1 className="text-2xl font-bold mb-2">{roomInfo.name}</h1>
          <p className="text-sm text-[var(--text-secondary)] flex items-center justify-center gap-2">
            <Shield size={14} className="text-green-400" />
            SNSX Encrypted Chat Room
          </p>
          <div className="flex items-center justify-center gap-4 mt-3 text-xs text-[var(--text-secondary)]">
            <span className="flex items-center gap-1"><Users size={12} /> {roomInfo.participantCount}/{roomInfo.maxParticipants}</span>
            {roomInfo.expiresAt && (
              <span className="flex items-center gap-1"><Clock size={12} /> Expires {new Date(roomInfo.expiresAt).toLocaleDateString()}</span>
            )}
          </div>
        </div>

        <ErrorPopup />
      {isFull ? (
          <div className="p-4 rounded-xl border border-red-500/30 bg-red-500/10 text-center">
            <AlertTriangle size={24} className="mx-auto mb-2 text-red-400" />
            <p className="text-red-400 font-medium">Room is full</p>
            <p className="text-sm text-[var(--text-secondary)] mt-1">Maximum participants reached.</p>
          </div>
        ) : showLogin ? (
          <div className="p-6 rounded-xl border border-[var(--border)] bg-[var(--glass-bg)] backdrop-blur-xl space-y-4">
            <ErrorPopup />
            <h3 className="text-lg font-semibold flex items-center gap-2"><User size={18} /> Login Required</h3>
            <p className="text-sm text-[var(--text-secondary)]">
              Password verified! Login with your SNSX account to join the room.
            </p>
            <form onSubmit={handleLogin} className="space-y-3">
              <input value={loginUser} onChange={e => setLoginUser(e.target.value)} placeholder="Username"
                className="w-full px-3 py-2 rounded-lg bg-black/30 border border-[var(--border)] text-sm focus:outline-none focus:border-indigo-500" />
              <input value={loginPass} onChange={e => setLoginPass(e.target.value)} type="password" placeholder="Password"
                className="w-full px-3 py-2 rounded-lg bg-black/30 border border-[var(--border)] text-sm focus:outline-none focus:border-indigo-500" />
              <button type="submit" disabled={!loginUser || !loginPass || loginBusy}
                className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 font-medium transition-colors flex items-center justify-center gap-2">
                {loginBusy ? 'Logging in...' : <><LogIn size={16} /> Login & Join Room</>}
              </button>
            </form>
            <div className="text-center text-xs text-[var(--text-secondary)]">
              Don't have an account?{' '}
              <button onClick={handleRegisterRedirect} className="text-indigo-400 hover:text-indigo-300 underline">
                Register here
              </button>
            </div>
          </div>
        ) : (
          <div className="p-6 rounded-xl border border-[var(--border)] bg-[var(--glass-bg)] backdrop-blur-xl space-y-4">
            <ErrorPopup />
            <h3 className="text-lg font-semibold flex items-center gap-2"><Lock size={18} /> Enter Password</h3>
            <p className="text-sm text-[var(--text-secondary)]">This room is password-protected. Enter the password to continue.</p>
            <input value={password} onChange={e => setPassword(e.target.value)} type="password"
              placeholder="Room password" onKeyDown={e => e.key === 'Enter' && handleVerifyPassword()}
              className="w-full px-3 py-2 rounded-lg bg-black/30 border border-[var(--border)] text-sm focus:outline-none focus:border-indigo-500" />
            <button onClick={handleVerifyPassword} disabled={!password || joining}
              className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 font-medium transition-colors flex items-center justify-center gap-2">
              {joining ? 'Verifying...' : <><Key size={16} /> Verify Password</>}
            </button>
          </div>
        )}

        <div className="text-center mt-4">
          <a href="/dashboard" className="text-sm text-[var(--text-secondary)] hover:text-indigo-400 transition-colors inline-flex items-center gap-1">
            <ChevronLeft size={14} /> Go to Dashboard
          </a>
        </div>
      </div>
    </div>
  );
}
