'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Shield, CheckCircle, XCircle, Loader2 } from 'lucide-react';

const OAUTH_CODE_KEY = 'snsx_oauth_code';
const OAUTH_PROVIDER_KEY = 'snsx_oauth_provider';

function CallbackContent() {
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<'processing' | 'success' | 'error'>('processing');
  const [message, setMessage] = useState('Completing OAuth authorization...');

  useEffect(() => {
    const code = searchParams.get('code');
    const error = searchParams.get('error');

    if (error) {
      setStatus('error');
      setMessage(`Authorization denied: ${error}`);
      return;
    }

    if (!code) {
      setStatus('error');
      setMessage('No authorization code received from Google.');
      return;
    }

    localStorage.setItem(OAUTH_CODE_KEY, code);

    if (window.opener && !window.opener.closed) {
      try {
        window.opener.postMessage(
          { type: 'oauth-code', code, provider: localStorage.getItem(OAUTH_PROVIDER_KEY) || 'gmail' },
          window.location.origin,
        );
      } catch {}
    }

    setStatus('success');
    setMessage('Authorization successful! You may close this window and return to the SecMail tab.');

    if (window.opener) {
      setTimeout(() => window.close(), 3000);
    }
  }, [searchParams]);

  return (
    <div className="min-h-screen bg-[var(--snsx-darker)] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white/[0.02] border border-white/[0.06] rounded-xl p-8 text-center">
        <div className="w-16 h-16 rounded-full mx-auto mb-4 flex items-center justify-center
          bg-white/[0.03] border border-white/[0.06]"
        >
          {status === 'processing' ? (
            <Loader2 size={28} className="text-[#4f6cf7] animate-spin" />
          ) : status === 'success' ? (
            <CheckCircle size={28} className="text-emerald-400" />
          ) : (
            <XCircle size={28} className="text-red-400" />
          )}
        </div>

        <h2 className="text-lg font-semibold text-white/90 mb-2">
          {status === 'processing' ? 'Authorizing...' :
           status === 'success' ? 'Authorization Complete' : 'Authorization Failed'}
        </h2>

        <p className="text-sm font-mono text-gray-400 mb-6">{message}</p>

        {status === 'success' && (
          <div className="flex items-center justify-center gap-2 text-[10px] font-mono text-emerald-400 bg-emerald-500/5 border border-emerald-500/10 rounded-lg p-3">
            <Shield size={14} />
            SNSX SecMail is now linked to your Gmail account
          </div>
        )}

        {status === 'success' && window.opener && (
          <p className="text-[10px] font-mono text-gray-600 mt-4">
            This window will close automatically in 3 seconds...
          </p>
        )}

        {!window.opener && status === 'success' && (
          <a href="/dashboard"
            className="inline-block mt-4 px-5 py-2 rounded-lg bg-[#4f6cf7] text-white text-xs font-mono hover:bg-[#4f6cf7]/80 transition-colors"
          >
            Return to Dashboard
          </a>
        )}
      </div>
    </div>
  );
}

export default function SecMailCallbackPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[var(--snsx-darker)] flex items-center justify-center p-6">
        <Loader2 size={28} className="text-[#4f6cf7] animate-spin" />
      </div>
    }>
      <CallbackContent />
    </Suspense>
  );
}
