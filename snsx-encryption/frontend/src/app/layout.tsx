import type { Metadata } from 'next';
import '@/styles/globals.css';
import { AuthProviderClient } from '@/components/auth/AuthProviderClient';

export const metadata: Metadata = {
  title: 'SNSX Encryption | Next-Generation Cryptographic Infrastructure',
  description: 'SNSX Encryption - Proprietary multi-layered cryptographic engine with quantum-inspired permutation architecture. Military-grade sovereign encryption platform.',
  keywords: ['encryption', 'cryptography', 'security', 'SNSX', 'quantum-resistant', 'military-grade'],
  openGraph: {
    title: 'SNSX Encryption Engine v1.0',
    description: 'Next-Generation Sovereign Cryptographic Infrastructure',
    type: 'website',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[var(--snsx-darker)] antialiased">
        <AuthProviderClient>
          {children}
        </AuthProviderClient>
      </body>
    </html>
  );
}
