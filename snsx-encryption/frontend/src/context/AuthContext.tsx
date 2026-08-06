'use client';

import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { getToken, setToken, clearToken, getMe, loginUser, logoutUser } from '@/lib/api';

export interface User {
  id: string;
  username: string;
  email: string;
  role: 'admin' | 'user';
  createdAt: number;
  updatedAt: number;
  isActive: boolean;
  lastLogin?: number;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<{ user: User } | { needs2fa: true; tempToken: string }>;
  loginWithTotp: (tempToken: string, totpCode: string) => Promise<User>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  login: async () => { throw new Error('not ready'); },
  loginWithTotp: async () => { throw new Error('not ready'); },
  logout: async () => {},
  refresh: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const token = getToken();
    if (!token) { setUser(null); setLoading(false); return; }
    try {
      const result = await getMe();
      setUser(result.user);
    } catch {
      clearToken();
      setUser(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const login = useCallback(async (username: string, password: string): Promise<any> => {
    const result = await loginUser(username, password);
    if (result.status === 'needs_2fa') {
      return { needs2fa: true as const, tempToken: result.tempToken };
    }
    setToken(result.token);
    setUser(result.user);
    return { user: result.user };
  }, []);

  const loginWithTotp = useCallback(async (tempToken: string, totpCode: string): Promise<User> => {
    const res = await fetch('/api/auth/login/2fa', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tempToken, totpToken: totpCode }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Invalid TOTP code' }));
      throw new Error(err.error);
    }
    const data = await res.json();
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    await logoutUser();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, loginWithTotp, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
