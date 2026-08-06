'use client';

import { Suspense } from 'react';
import { SecureSharePanel } from '@/components/secure-share/SecureSharePanel';

function SecureShareContent() {
  return <SecureSharePanel />;
}

export default function SecureSharePage() {
  return (
    <div className="min-h-screen bg-[var(--bg)] py-8 px-4">
      <Suspense fallback={<div className="text-center text-[var(--text-secondary)]">Loading...</div>}>
        <SecureShareContent />
      </Suspense>
    </div>
  );
}
