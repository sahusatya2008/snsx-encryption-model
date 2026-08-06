'use client';

import { AuthProvider } from '@/context/AuthContext';

export function AuthProviderClient({ children }: { children: React.ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>;
}
