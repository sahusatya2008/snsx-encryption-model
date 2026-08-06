'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Users, Activity, User, LogOut, LayoutDashboard,
  Settings, ArrowLeft, Menu, X, Loader2, Wifi, ChevronRight,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import { useAuth } from '@/context/AuthContext';

const ThreeBackground = dynamic(() => import('@/components/ui/ThreeBackground').then((m) => m.ThreeBackground), {
  ssr: false,
});
import { SNSXLogo } from '@/components/landing/SNSXLogo';
import { AdminDashboard } from '@/components/admin/AdminDashboard';
import { AdminUsers } from '@/components/admin/AdminUsers';
import { AdminLogs } from '@/components/admin/AdminLogs';
import { AdminProfile } from '@/components/admin/AdminProfile';
import { AdminVpn } from '@/components/admin/AdminVpn';

type AdminView = 'dashboard' | 'users' | 'logs' | 'profile' | 'vpn';

const navItems: { id: AdminView; label: string; icon: React.ComponentType<any> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'vpn', label: 'VPNX', icon: Wifi },
  { id: 'logs', label: 'Activity Logs', icon: Activity },
  { id: 'profile', label: 'Profile', icon: User },
];

const panelVariants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.2 } },
};

export default function AdminPage() {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const [view, setView] = useState<AdminView>('dashboard');

  useEffect(() => {
    if (!loading && (!user || user.role !== 'admin')) {
      router.push('/auth/login');
    }
  }, [user, loading, router]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center">
        <Loader2 size={32} className="animate-spin text-indigo-400" />
      </div>
    );
  }

  if (!user || user.role !== 'admin') return null;

  const renderPanel = () => {
    switch (view) {
      case 'dashboard': return <AdminDashboard />;
      case 'users': return <AdminUsers />;
      case 'vpn': return <AdminVpn />;
      case 'logs': return <AdminLogs />;
      case 'profile': return <AdminProfile />;
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)]">
      <ThreeBackground />

      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg)]/80 backdrop-blur-xl">
        <div className="h-px bg-gradient-to-r from-indigo-500/10 via-violet-500/10 to-transparent" />
        <div className="flex items-center justify-between px-6 h-16">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/dashboard')}
              className="p-2 rounded-xl hover:bg-white/[0.06] text-gray-500 hover:text-gray-300 transition-all"
            >
              <ArrowLeft size={18} />
            </button>
            <div className="w-px h-5 bg-gradient-to-b from-transparent via-[var(--border)] to-transparent" />
            <SNSXLogo size={28} />
            <div>
              <span className="text-sm font-semibold bg-gradient-to-r from-white to-white/70 bg-clip-text text-transparent">Admin</span>
              <span className="text-[10px] text-gray-600 ml-2 font-mono">Command Center</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-yellow-500/[0.06] border border-yellow-500/10 text-[11px] font-medium text-yellow-400/90">
              <span className="w-1.5 h-1.5 rounded-full bg-yellow-400 shadow-[0_0_6px_rgba(250,204,21,0.4)]" />
              {user.username}
            </div>
            <button
              onClick={logout}
              className="snsx-button snsx-button-danger px-3 py-1.5 text-xs font-mono group"
            >
              <LogOut size={12} className="transition-transform group-hover:-translate-x-0.5" />
              Logout
            </button>
          </div>
        </div>

        {/* Navigation tabs */}
        <nav className="flex px-6 gap-1 overflow-x-auto">
          {navItems.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setView(item.id)}
                className="group relative flex items-center gap-2 px-4 py-3 text-sm transition-all"
              >
                {active && (
                  <motion.div
                    layoutId="adminTabHighlight"
                    className="absolute inset-0 rounded-lg bg-gradient-to-r from-indigo-500/[0.06] to-violet-500/[0.03]"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  />
                )}
                <item.icon
                  size={15}
                  className="relative z-10"
                  style={{ color: active ? '#818cf8' : 'rgba(255,255,255,0.3)' }}
                />
                <span
                  className="relative z-10 text-sm tracking-tight"
                  style={{ color: active ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.4)' }}
                >
                  {item.label}
                </span>
                {active && (
                  <motion.div
                    layoutId="adminTabUnderline"
                    className="absolute bottom-0 left-3 right-3 h-0.5 rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 shadow-[0_0_8px_rgba(99,102,241,0.3)]"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  />
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Content */}
      <main className="relative z-10 p-6 lg:p-8 max-w-7xl mx-auto">
        <AnimatePresence mode="wait">
          <motion.div
            key={view}
            variants={panelVariants}
            initial="initial"
            animate="animate"
            exit="exit"
          >
            {renderPanel()}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--border)] bg-[var(--bg)]/60">
        <div className="h-px bg-gradient-to-r from-transparent via-indigo-500/10 to-transparent" />
        <div className="flex items-center justify-between px-6 py-2.5 max-w-7xl mx-auto text-[10px] text-gray-600">
          <span className="flex items-center gap-1.5">
            <SNSXLogo size={12} />
            SNSX Admin Panel
          </span>
          <span>SNSX Security Platform</span>
        </div>
      </footer>
    </div>
  );
}
