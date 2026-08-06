'use client';

import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { updateProfile, changePassword } from '@/lib/api';
import { User, Mail, Shield, AlertCircle, Check, Loader2, Eye, EyeOff, Key, Save } from 'lucide-react';
import { useRouter } from 'next/navigation';

export function AdminProfile() {
  const { user, refresh } = useAuth();
  const router = useRouter();
  const [username, setUsername] = useState(user?.username || '');
  const [email, setEmail] = useState(user?.email || '');

  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showPw, setShowPw] = useState(false);

  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPw, setSavingPw] = useState(false);

  if (!user) return null;

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileErr('');
    setProfileMsg('');
    if (!username || !email) { setProfileErr('All fields required'); return; }
    setSavingProfile(true);
    try {
      await updateProfile(username, email);
      await refresh();
      setProfileMsg('Profile updated');
    } catch (err: any) {
      setProfileErr(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwErr('');
    setPwMsg('');
    if (!currentPw || !newPw || !confirmPw) { setPwErr('All fields required'); return; }
    if (newPw.length < 6) { setPwErr('New password must be 6+ characters'); return; }
    if (newPw !== confirmPw) { setPwErr('Passwords do not match'); return; }
    setSavingPw(true);
    try {
      await changePassword(currentPw, newPw);
      setPwMsg('Password changed');
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
    } catch (err: any) {
      setPwErr(err.message);
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Profile Info */}
      <div className="snsx-card p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-indigo-500/30 to-cyan-500/30 flex items-center justify-center">
            <User size={24} className="text-indigo-400" />
          </div>
          <div>
            <h2 className="text-lg font-bold font-mono text-white">{user.username}</h2>
            <p className="text-xs font-mono text-gray-500">{user.email}</p>
          </div>
          <span className={`ml-auto px-2 py-1 rounded text-[10px] font-mono ${user.role === 'admin' ? 'bg-yellow-500/10 text-yellow-400' : 'bg-blue-500/10 text-blue-400'}`}>
            {user.role}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-4 text-xs font-mono">
          <div className="p-3 rounded-lg bg-white/[0.02] border border-[var(--snsx-border)]">
            <span className="text-gray-500">User ID</span>
            <p className="text-gray-300 mt-0.5 break-all text-[10px]">{user.id}</p>
          </div>
          <div className="p-3 rounded-lg bg-white/[0.02] border border-[var(--snsx-border)]">
            <span className="text-gray-500">Member Since</span>
            <p className="text-gray-300 mt-0.5">{new Date(user.createdAt).toLocaleDateString()}</p>
          </div>
        </div>
      </div>

      {/* Edit Profile */}
      <div className="snsx-card p-6">
        <h3 className="text-sm font-bold font-mono text-gray-300 mb-4 flex items-center gap-2">
          <Save size={14} className="text-indigo-400" /> Edit Profile
        </h3>

        {profileMsg && (
          <div className="mb-4 flex items-center gap-2 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-mono">
            <Check size={14} /> {profileMsg}
          </div>
        )}
        {profileErr && (
          <div className="mb-4 flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-mono">
            <AlertCircle size={14} /> {profileErr}
          </div>
        )}

        <form onSubmit={handleProfileUpdate} className="space-y-4">
          <div>
            <label className="flex items-center gap-2 text-xs font-mono text-gray-400 mb-2">
              <User size={12} /> Username
            </label>
            <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} className="snsx-input w-full" />
          </div>
          <div>
            <label className="flex items-center gap-2 text-xs font-mono text-gray-400 mb-2">
              <Mail size={12} /> Email
            </label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="snsx-input w-full" />
          </div>
          <button type="submit" disabled={savingProfile} className="snsx-button snsx-button-primary px-6">
            {savingProfile ? <span className="flex items-center gap-2"><Loader2 size={14} className="animate-spin" /> Saving...</span> : 'Save Changes'}
          </button>
        </form>
      </div>

      {/* Change Password */}
      <div className="snsx-card p-6">
        <h3 className="text-sm font-bold font-mono text-gray-300 mb-4 flex items-center gap-2">
          <Key size={14} className="text-indigo-400" /> Change Password
        </h3>

        {pwMsg && (
          <div className="mb-4 flex items-center gap-2 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-mono">
            <Check size={14} /> {pwMsg}
          </div>
        )}
        {pwErr && (
          <div className="mb-4 flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-mono">
            <AlertCircle size={14} /> {pwErr}
          </div>
        )}

        <form onSubmit={handlePasswordChange} className="space-y-4">
          <div>
            <label className="flex items-center gap-2 text-xs font-mono text-gray-400 mb-2">
              <Key size={12} /> Current Password
            </label>
            <input type="password" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} className="snsx-input w-full" />
          </div>
          <div className="relative">
            <label className="flex items-center gap-2 text-xs font-mono text-gray-400 mb-2">
              <Key size={12} /> New Password
            </label>
            <input type={showPw ? 'text' : 'password'} value={newPw} onChange={(e) => setNewPw(e.target.value)} className="snsx-input w-full pr-10" />
            <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-[38px] text-gray-500 hover:text-gray-300">
              {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          </div>
          <div>
            <label className="flex items-center gap-2 text-xs font-mono text-gray-400 mb-2">
              <Key size={12} /> Confirm New Password
            </label>
            <input type={showPw ? 'text' : 'password'} value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} className="snsx-input w-full" />
          </div>
          <button type="submit" disabled={savingPw} className="snsx-button bg-gradient-to-r from-yellow-600 to-orange-600 text-white px-6 py-2 rounded-lg font-mono text-xs hover:from-yellow-500 hover:to-orange-500 transition-all">
            {savingPw ? <span className="flex items-center gap-2"><Loader2 size={14} className="animate-spin" /> Changing...</span> : 'Change Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
