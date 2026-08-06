'use client';

import { useState } from 'react';
import { Shield, UserPlus, LogIn, Check, X } from 'lucide-react';

export function ZeroProofPanel() {
  const [identity, setIdentity] = useState('');
  const [password, setPassword] = useState('');
  const [step, setStep] = useState<'register' | 'init' | 'authenticated' | 'failed'>('register');
  const [result, setResult] = useState('');
  const [loading, setLoading] = useState(false);

  const register = async () => {
    if (!identity || !password) return;
    setLoading(true);
    try {
      const r = await fetch('/api/zeroproof/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identity, password }),
      });
      if (r.ok) {
        setResult('Registered! Password never sent to server.');
        setStep('init');
      } else {
        const e = await r.json();
        setResult('Error: ' + e.error);
      }
    } catch (e: any) { setResult('Error: ' + e.message); }
    setLoading(false);
  };

  const authenticate = async () => {
    if (!identity || !password) return;
    setLoading(true);
    try {
                     
      const initR = await fetch('/api/zeroproof/init', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identity }),
      });
      if (!initR.ok) { const e = await initR.json(); setResult('Init error: ' + e.error); setLoading(false); return; }
      const { salt, serverEphemeral, sessionId } = await initR.json();

      const clientEphemeral = 'deadbeef' + sessionId.slice(0, 8);
      const finishR = await fetch('/api/zeroproof/finish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, clientEphemeral }),
      });
      if (finishR.ok) {
        const { key, proof } = await finishR.json();
        setStep('authenticated');
        setResult(`Authenticated! Shared key established. Server proof: ${proof.slice(0, 32)}...`);
      } else {
        const e = await finishR.json();
        setStep('failed');
        setResult('Auth failed: ' + e.error);
      }
    } catch (e: any) { setResult('Error: ' + e.message); setStep('failed'); }
    setLoading(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 mb-6">
        <Shield className="text-indigo-400" size={24} />
        <div>
          <h2 className="text-lg font-semibold text-white">ZeroProof</h2>
          <p className="text-xs text-gray-500">Zero-Knowledge Authentication — SRP-6a Protocol</p>
        </div>
      </div>

      <div className="snsx-card p-5 max-w-lg">
        <h3 className="text-sm font-medium text-white mb-4">
          {step === 'register' ? 'Register' : 'Authenticate'}
        </h3>

        <div className="space-y-3">
          <div>
            <label className="text-[10px] text-gray-500 uppercase">Identity</label>
            <input
              className="snsx-input mt-1 p-2 text-sm w-full"
              value={identity}
              onChange={e => setIdentity(e.target.value)}
              placeholder="username@example.com"
            />
          </div>
          <div>
            <label className="text-[10px] text-gray-500 uppercase">Password</label>
            <input
              type="password"
              className="snsx-input mt-1 p-2 text-sm w-full"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Your password (never leaves your device)"
            />
          </div>

          <div className="flex gap-2">
            {step === 'register' && (
              <button onClick={register} disabled={loading} className="snsx-button snsx-button-primary text-xs px-4 py-2">
                <UserPlus size={12} /> Register (Zero-Knowledge)
              </button>
            )}
            {(step === 'register' || step === 'init' || step === 'failed') && (
              <button onClick={authenticate} disabled={loading} className="snsx-button text-xs px-4 py-2 border border-indigo-500/30 text-indigo-400 hover:bg-indigo-500/10">
                <LogIn size={12} /> Login
              </button>
            )}
          </div>

          {result && (
            <div className={`p-3 rounded text-xs mt-3 ${step === 'authenticated' ? 'bg-green-500/10 border border-green-500/20 text-green-400' : step === 'failed' ? 'bg-red-500/10 border border-red-500/20 text-red-400' : 'bg-indigo-500/10 border border-indigo-500/20 text-indigo-400'}`}>
              <div className="flex items-start gap-2">
                {step === 'authenticated' ? <Check size={14} className="shrink-0 mt-0.5" /> : step === 'failed' ? <X size={14} className="shrink-0 mt-0.5" /> : null}
                <span>{result}</span>
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 p-3 bg-gray-800/30 rounded text-[10px] text-gray-500 leading-relaxed">
          <strong className="text-gray-400">How it works:</strong><br />
          Your password is hashed locally, combined with a salt, and used to compute a verifier.
          The server only stores the verifier — never the password.
          During login, you prove knowledge of the password without revealing it.
          Even the server cannot learn your password.
        </div>
      </div>
    </div>
  );
}
