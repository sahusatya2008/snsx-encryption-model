'use client';

import { useState, useEffect, useRef, useId } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import dynamic from 'next/dynamic';
import { SNSXLogo } from '@/components/landing/SNSXLogo';

const ThreeBackground = dynamic(() => import('@/components/ui/ThreeBackground').then((m) => m.ThreeBackground), {
  ssr: false,
});
import { EncryptionPanel } from '@/components/encryption/EncryptionPanel';
import { HashTool } from '@/components/encryption/HashTool';
import { EntropyVisualizer } from '@/components/visualization/EntropyVisualizer';
import { FileDropZone } from '@/components/encryption/FileDropZone';
import { VaultPanel } from '@/components/vault/VaultPanel';
import { AdminPanel } from '@/components/admin/AdminPanel';
import { SecureSharePanel } from '@/components/secure-share/SecureSharePanel';
import { VpnxPanel } from '@/components/vpnx/VpnxPanel';
import LayerComposer from '@/components/composer/LayerComposer';
import SelfHealingPanel from '@/components/self-healing/SelfHealingPanel';
import BiometricPanel from '@/components/biometric/BiometricPanel';
import { SecMailPanel } from '@/components/secmail/SecMailPanel';
import { StegoPanel } from '@/components/steganography/StegoPanel';
import { TimeLockPanel } from '@/components/timelock/TimeLockPanel';
import { VulnForgePanel } from '@/components/vulnforge/VulnForgePanel';
import { BreachWatchPanel } from '@/components/breachwatch/BreachWatchPanel';
import { CortexPanel } from '@/components/cortex/CortexPanel';
import { GhostLinkPanel } from '@/components/ghostlink/GhostLinkPanel';
import { PersonaPanel } from '@/components/persona/PersonaPanel';
import { MembranePanel } from '@/components/membrane/MembranePanel';
import { NetSightPanel } from '@/components/netsight/NetSightPanel';
import { ClairvoyantPanel } from '@/components/clairvoyant/ClairvoyantPanel';
import { ChaosKeyPanel } from '@/components/chaoskey/ChaosKeyPanel';
import { QuantumForgePanel } from '@/components/quantumforge/QuantumForgePanel';
import { ZeroProofPanel } from '@/components/zeroproof/ZeroProofPanel';
import { WatchTowerPanel } from '@/components/watchtower/WatchTowerPanel';
import { AuditChainPanel } from '@/components/auditchain/AuditChainPanel';
import { KNOXPanel } from '@/components/knox/KNOXPanel';
import { PhantomNetPanel } from '@/components/phantomnet/PhantomNetPanel';
import { DecoyGridPanel } from '@/components/decoygrid/DecoyGridPanel';
import { TrustVaultPanel } from '@/components/trustvault/TrustVaultPanel';
import { ZeroTracePanel } from '@/components/zerotrace/ZeroTracePanel';
import { DocSignPanel } from '@/components/docsign/DocSignPanel';
import { ChatPanel } from '@/components/chatroom/ChatPanel';
import {
  Lock, Database, Activity, Key, Cpu, Wifi, Share2,
  LogIn, User as UserIcon, Shield as ShieldIcon, Layers,
  HeartHandshake, Fingerprint, Mail, Eye, Clock, Search,
  UserCheck, Bot, ChevronLeft, ChevronRight, Settings,
  Ghost, User, Server, TrendingUp, Wifi as WifiIcon,
  FileText, Network, AlertTriangle, Monitor, Scan, Pen,
  MessageCircle,
} from 'lucide-react';
import { getHealth, isAuthenticated } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

type PanelView =
  | 'encrypt' | 'secure-share' | 'vpnx' | 'vault' | 'admin'
  | 'visualizer' | 'composer' | 'self-healing' | 'biometric'
  | 'secmail' | 'steganography' | 'timelock' | 'vulnforge'
  | 'breachwatch' | 'cortex' | 'ghostlink' | 'persona'
  | 'membrane' | 'netsight' | 'clairvoyant' | 'chaoskey'
  | 'quantumforge' | 'zeroproof' | 'watchtower' | 'auditchain'
  | 'knox' | 'phantomnet' | 'decoygrid' | 'trustvault'
  | 'zerotrace' | 'docsign' | 'chatroom';

interface NavItem {
  id: PanelView;
  label: string;
  icon: React.ComponentType<any>;
  description: string;
}

const navItems: NavItem[] = [
  { id: 'encrypt', label: 'SNSX Engine', icon: Lock, description: 'Encryption/Decryption' },
  { id: 'secure-share', label: 'Secure Share', icon: Share2, description: 'One-Time File Sharing' },
  { id: 'vpnx', label: 'VPNX', icon: Wifi, description: 'Secure Network Layer' },
  { id: 'composer', label: 'Layer Composer', icon: Layers, description: 'Custom Encryption Recipes' },
  { id: 'self-healing', label: 'Self-Healing', icon: HeartHandshake, description: 'Repairable Ciphertext' },
  { id: 'biometric', label: 'Bio-Key', icon: Fingerprint, description: 'Biometric Key Derivation' },
  { id: 'secmail', label: 'SecMail', icon: Mail, description: 'Email Security Analysis' },
  { id: 'steganography', label: 'Steganography', icon: Eye, description: 'Hide Data in Images' },
  { id: 'timelock', label: 'TimeLock', icon: Clock, description: "Dead Man's Switch Vault" },
  { id: 'vulnforge', label: 'VulnForge', icon: Search, description: 'Web Security Scanner' },
  { id: 'breachwatch', label: 'BreachWatch', icon: UserCheck, description: 'Credential Monitor' },
  { id: 'cortex', label: 'Cortex', icon: Bot, description: 'Security AI Analyst' },
  { id: 'ghostlink', label: 'GhostLink', icon: Ghost, description: 'Ephemeral Secure Channels' },
  { id: 'persona', label: 'Persona', icon: User, description: 'Identity Compartments' },
  { id: 'membrane', label: 'Membrane', icon: Server, description: 'Encrypted Sandbox' },
  { id: 'netsight', label: 'NetSight', icon: WifiIcon, description: 'Network Forensics' },
  { id: 'clairvoyant', label: 'Clairvoyant', icon: TrendingUp, description: 'Predictive Security' },
  { id: 'chaoskey', label: 'ChaosKey', icon: Key, description: 'One-Time Crypto Keys' },
  { id: 'quantumforge', label: 'QuantumForge', icon: Cpu, description: 'Post-Quantum Crypto' },
  { id: 'zeroproof', label: 'ZeroProof', icon: Fingerprint, description: 'Zero-Knowledge Auth' },
  { id: 'watchtower', label: 'WatchTower', icon: Monitor, description: 'Certificate Intelligence' },
  { id: 'auditchain', label: 'AuditChain', icon: FileText, description: 'Tamper-Proof Audit Log' },
  { id: 'knox', label: 'KNOX', icon: Lock, description: 'Plausible Deniability' },
  { id: 'phantomnet', label: 'PhantomNet', icon: Network, description: 'Onion Routing' },
  { id: 'decoygrid', label: 'DecoyGrid', icon: AlertTriangle, description: 'Deception Grid' },
  { id: 'trustvault', label: 'TrustVault', icon: Key, description: 'Key Management' },
  { id: 'zerotrace', label: 'ZeroTrace', icon: Activity, description: 'Privacy Scanner' },
  { id: 'docsign', label: 'DocSign', icon: Pen, description: 'Document Signing' },
  { id: 'chatroom', label: 'Chat Room', icon: MessageCircle, description: 'Encrypted Chat Rooms' },
  { id: 'vault', label: 'Secure Vault', icon: Database, description: 'Stored Items' },
  { id: 'visualizer', label: 'Entropy Lab', icon: Activity, description: 'Live Visualization' },
  { id: 'admin', label: 'Command Center', icon: Settings, description: 'Administration' },
];

const panelVariants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.2 } },
};

export function EncryptionDashboard() {
  const [activePanel, setActivePanel] = useState<PanelView>('encrypt');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [engineMode, setEngineMode] = useState<string | null>(null);
  const sessionId = useId().replace(/:/g, '').slice(0, 8);
  const { user, logout } = useAuth();
  const router = useRouter();
  const mainRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    getHealth()
      .then((h) => setEngineMode(h.engineMode || 'unknown'))
      .catch(() => setEngineMode('offline'));
  }, []);

  useEffect(() => {
    if (mainRef.current) mainRef.current.scrollTop = 0;
  }, [activePanel]);

  const renderPanel = () => {
    switch (activePanel) {
      case 'encrypt':
        return (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-6">
              <EncryptionPanel mode="encrypt" />
              <FileDropZone />
              <HashTool />
            </div>
            <div className="space-y-6">
              <EncryptionPanel mode="decrypt" />
              <EntropyVisualizer />
            </div>
          </div>
        );
      case 'secure-share': return <SecureSharePanel />;
      case 'vpnx': return <VpnxPanel />;
      case 'vault': return <VaultPanel />;
      case 'visualizer': return (
        <div className="space-y-6">
          <EntropyVisualizer expanded />
        </div>
      );
      case 'composer': return <LayerComposer />;
      case 'self-healing': return <SelfHealingPanel />;
      case 'biometric': return <BiometricPanel />;
      case 'secmail': return <SecMailPanel />;
      case 'steganography': return <StegoPanel />;
      case 'timelock': return <TimeLockPanel />;
      case 'vulnforge': return <VulnForgePanel />;
      case 'breachwatch': return <BreachWatchPanel />;
      case 'cortex': return <CortexPanel />;
      case 'ghostlink': return <GhostLinkPanel />;
      case 'persona': return <PersonaPanel />;
      case 'membrane': return <MembranePanel />;
      case 'netsight': return <NetSightPanel />;
      case 'clairvoyant': return <ClairvoyantPanel />;
      case 'chaoskey': return <ChaosKeyPanel />;
      case 'quantumforge': return <QuantumForgePanel />;
      case 'zeroproof': return <ZeroProofPanel />;
      case 'watchtower': return <WatchTowerPanel />;
      case 'auditchain': return <AuditChainPanel />;
      case 'knox': return <KNOXPanel />;
      case 'phantomnet': return <PhantomNetPanel />;
      case 'decoygrid': return <DecoyGridPanel />;
      case 'trustvault': return <TrustVaultPanel />;
      case 'zerotrace': return <ZeroTracePanel />;
      case 'docsign': return <DocSignPanel />;
      case 'chatroom': return <ChatPanel />;
      case 'admin': return <AdminPanel />;
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] flex">
      <ThreeBackground />

      {/* ─── Sidebar ─── */}
      <motion.aside
        className="relative z-30 flex flex-col border-r border-[var(--border)] bg-[var(--glass-bg)] backdrop-blur-2xl"
        animate={{ width: sidebarOpen ? 232 : 64 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      >
        {/* Logo */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-[var(--border)] shrink-0 bg-gradient-to-r from-indigo-500/[0.03] to-transparent">
          <motion.div
            className="flex items-center gap-3 overflow-hidden"
            animate={{ opacity: sidebarOpen ? 1 : 0 }}
          >
            <SNSXLogo size={28} />
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold whitespace-nowrap bg-gradient-to-r from-white to-white/70 bg-clip-text text-transparent">
                SNSX
              </span>
              <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/10 leading-none">
                PRO
              </span>
            </div>
          </motion.div>
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-1.5 rounded-lg hover:bg-white/[0.06] text-gray-500 hover:text-gray-300 transition-colors shrink-0"
          >
            {sidebarOpen ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
          </button>
        </div>

        {/* Accent line below logo */}
        <div className="h-px bg-gradient-to-r from-indigo-500/20 via-transparent to-transparent" />

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5 scrollbar-thin">
          {navItems.map((item) => {
            const active = activePanel === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActivePanel(item.id)}
                className="group relative w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all"
              >
                {active && (
                  <motion.div
                    layoutId="navHighlight"
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-indigo-500/[0.08] to-violet-500/[0.04] border border-indigo-500/10"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  />
                )}
                <item.icon
                  size={18}
                  className="relative z-10 shrink-0"
                  style={{ color: active ? '#818cf8' : 'rgba(255,255,255,0.25)' }}
                />
                <AnimatePresence>
                  {sidebarOpen && (
                    <motion.div
                      className="relative z-10 flex flex-col items-start overflow-hidden"
                      initial={{ opacity: 0, width: 0 }}
                      animate={{ opacity: 1, width: 'auto' }}
                      exit={{ opacity: 0, width: 0 }}
                    >
                      <span
                        className="text-[13px] font-medium whitespace-nowrap"
                        style={{ color: active ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.35)' }}
                      >
                        {item.label}
                      </span>
                      <span className="text-[9px] text-gray-600 whitespace-nowrap">
                        {item.description}
                      </span>
                    </motion.div>
                  )}
                </AnimatePresence>
                {active && sidebarOpen && (
                  <div className="relative z-10 ml-auto w-1 h-1 rounded-full bg-indigo-400 shadow-[0_0_6px_rgba(99,102,241,0.5)]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom user area */}
        <div className="border-t border-[var(--border)] p-3 bg-gradient-to-b from-transparent to-indigo-500/[0.02]">
          <AnimatePresence>
            {sidebarOpen && user && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex items-center gap-2 px-2 py-1.5"
              >
                <div className="w-6 h-6 rounded-full bg-gradient-to-br from-indigo-500/30 to-cyan-500/30 flex items-center justify-center border border-indigo-500/10 shadow-[0_0_8px_rgba(99,102,241,0.15)]">
                  <UserIcon size={12} className="text-indigo-400" />
                </div>
                <span className="text-xs text-gray-400 truncate">{user.username}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.aside>

      {/* ─── Main content ─── */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--bg)]/80 backdrop-blur-xl">
          <div className="flex items-center justify-between px-6 h-16">
            <div className="flex items-center gap-3">
              <div className="relative">
                <motion.span
                  className="text-sm font-semibold text-white"
                  key={activePanel}
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                >
                  {navItems.find((n) => n.id === activePanel)?.label || 'SNSX Engine'}
                </motion.span>
                <motion.div
                  className="absolute -inset-x-2 -inset-y-1 rounded-lg bg-indigo-500/[0.04] -z-10"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.1 }}
                />
              </div>
              <span className="text-[10px] text-gray-600 font-mono hidden sm:inline">
                / {navItems.find((n) => n.id === activePanel)?.description || ''}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {/* Engine status */}
              <motion.div
                className="flex items-center gap-2 px-3 py-1.5 rounded-full"
                style={{
                  background: engineMode === 'rust-native'
                    ? 'linear-gradient(135deg, rgba(16,185,129,0.08), rgba(16,185,129,0.02))'
                    : 'linear-gradient(135deg, rgba(234,179,8,0.08), rgba(234,179,8,0.02))',
                  border: engineMode === 'rust-native'
                    ? '1px solid rgba(16,185,129,0.2)'
                    : '1px solid rgba(234,179,8,0.2)',
                  boxShadow: engineMode === 'rust-native'
                    ? '0 0 12px rgba(16,185,129,0.06)'
                    : '0 0 12px rgba(234,179,8,0.06)',
                }}
                whileHover={{ scale: 1.02 }}
              >
                <motion.div
                  className="w-1.5 h-1.5 rounded-full"
                  style={{
                    background: engineMode === 'rust-native' ? '#34d399' : '#fbbf24',
                    boxShadow: engineMode === 'rust-native'
                      ? '0 0 6px rgba(52,211,153,0.6)'
                      : '0 0 6px rgba(251,191,36,0.6)',
                  }}
                  animate={{ opacity: [1, 0.4, 1] }}
                  transition={{ duration: 2, repeat: Infinity }}
                />
                <span
                  className="text-[11px] font-medium"
                  style={{
                    color: engineMode === 'rust-native' ? '#34d399' : '#fbbf24',
                  }}
                >
                  {engineMode === 'rust-native' ? 'Rust Engine' : engineMode === 'js-mock' ? 'JS Engine' : 'Connecting...'}
                </span>
              </motion.div>

              {/* User actions */}
              {user ? (
                <div className="flex items-center gap-1.5">
                  {user.role === 'admin' && (
                    <button
                      onClick={() => router.push('/admin')}
                      className="snsx-button px-3 py-1.5 text-[11px] badge-yellow"
                    >
                      <ShieldIcon size={12} /> Admin
                    </button>
                  )}
                  <button
                    onClick={() => router.push('/profile')}
                    className="snsx-button px-3 py-1.5 text-[11px] badge-indigo"
                  >
                    <UserIcon size={12} /> Profile
                  </button>
                  <button
                    onClick={() => logout().then(() => router.push('/auth/login'))}
                    className="snsx-button px-3 py-1.5 text-[11px] badge-red group"
                  >
                    <LogIn size={12} className="rotate-180 transition-transform group-hover:-translate-x-0.5" />
                    Logout
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => router.push('/auth/login')}
                    className="snsx-button snsx-button-ghost px-4 py-1.5 text-[11px]"
                  >
                    <LogIn size={12} /> Login
                  </button>
                  <button
                    onClick={() => router.push('/auth/register')}
                    className="snsx-button snsx-button-primary px-4 py-1.5 text-[11px]"
                  >
                    Register
                    <svg className="arrow-diagonal w-3 h-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 13L13 3" /><path d="M5 3h8v8" />
                    </svg>
                  </button>
                </div>
              )}

              {/* Session */}
              <div className="hidden md:flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.02] border border-[var(--border)] text-[10px] text-gray-600 font-mono">
                <Key size={11} />
                <span>{sessionId}</span>
              </div>
            </div>
          </div>
        </header>

        {/* Content */}
        <main ref={mainRef} className="flex-1 overflow-y-auto p-6 lg:p-8 max-w-7xl mx-auto w-full">
          <AnimatePresence mode="wait">
            <motion.div
              key={activePanel}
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
        <footer className="border-t border-[var(--border)] bg-[var(--bg)]/60 backdrop-blur-xl">
          <div className="h-px bg-gradient-to-r from-transparent via-indigo-500/10 to-transparent" />
          <div className="flex items-center justify-between px-6 py-2.5 text-[10px] text-gray-600">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5">
                <SNSXLogo size={12} />
                SNSX Engine v1.0.0
              </span>
              <span className="hidden sm:inline text-gray-700">|</span>
              <span className="hidden sm:inline">10-Layer Encryption Active</span>
            </div>
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5">
                <motion.div
                  className="w-1.5 h-1.5 rounded-full"
                  style={{
                    background: engineMode ? '#34d399' : '#fbbf24',
                    boxShadow: engineMode ? '0 0 6px rgba(52,211,153,0.4)' : '0 0 6px rgba(251,191,36,0.4)',
                  }}
                  animate={{ opacity: [1, 0.4, 1] }}
                  transition={{ duration: 2, repeat: Infinity }}
                />
                {engineMode ? 'Online' : 'Connecting...'}
              </span>
              <span className="hidden sm:inline">Session: {sessionId}</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
