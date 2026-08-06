'use client';

import { useRouter } from 'next/navigation';
import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { SNSXLogo } from './SNSXLogo';

const links = [
  { label: 'Platform', href: '#platform' },
  { label: 'Demo', href: '#demo' },
  { label: 'Features', href: '#features' },
  { label: 'Trust', href: '#trust' },
  { label: 'Pricing', href: '#pricing' },
];

function useActiveSection(): string {
  const [active, setActive] = useState('#platform');
  useEffect(() => {
    const ids = links.map(l => l.href.slice(1));
    const observer = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          setActive('#' + e.target.id);
        }
      }
    }, { rootMargin: '-40% 0px -55% 0px' });
    ids.forEach(id => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);
  return active;
}

export default function NavBar() {
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const active = useActiveSection();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 80);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleNav = useCallback((e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    const id = href.slice(1);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  return (
    <motion.header
      className="fixed top-0 left-0 right-0 z-50 flex justify-center pt-3 md:pt-4 pointer-events-none"
      initial={{ y: -40, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.8, delay: 1.2, ease: [0.25, 0.46, 0.45, 0.94] }}
    >
      <motion.nav
        className="pointer-events-auto flex items-center px-3 md:px-5 h-12 md:h-14 gap-1 md:gap-3"
        style={{
          background: scrolled
            ? 'rgba(11,13,21,0.75)'
            : 'rgba(11,13,21,0.4)',
          backdropFilter: 'blur(24px) saturate(1.4)',
          WebkitBackdropFilter: 'blur(24px) saturate(1.4)',
          borderRadius: '999px',
          border: '1px solid rgba(255,255,255,0.06)',
          boxShadow: scrolled
            ? '0 8px 32px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.04)'
            : '0 4px 20px rgba(0,0,0,0.2), inset 0 1px 0 rgba(255,255,255,0.03)',
        }}
      >
        <button onClick={() => router.push('/')} className="group pr-1 md:pr-3 flex items-center">
          <SNSXLogo size={24} />
        </button>

        <div className="w-px h-5 bg-white/[0.06] mx-1 md:mx-2" />

        <div className="hidden md:flex items-center gap-0.5">
          {links.map((link) => {
            const isActive = active === link.href;
            return (
              <a
                key={link.label}
                href={link.href}
                onClick={(e) => handleNav(e, link.href)}
                className="relative px-3 py-1.5 text-[12px] transition-all rounded-full"
                style={{
                  color: isActive ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.4)',
                }}
              >
                {isActive && (
                  <motion.span
                    layoutId="navPill"
                    className="absolute inset-0 rounded-full"
                    style={{
                      background: 'rgba(79,108,247,0.12)',
                      border: '1px solid rgba(79,108,247,0.15)',
                    }}
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  />
                )}
                <span className="relative z-10">{link.label}</span>
              </a>
            );
          })}
        </div>

        <div className="w-px h-5 bg-white/[0.06] mx-1 md:mx-2" />

        <div className="flex items-center gap-1.5 md:gap-2">
          <button onClick={() => router.push('/auth/login')}
            className="group px-3 md:px-4 py-1.5 text-[12px] text-gray-400 hover:text-white transition-colors rounded-full hover:bg-white/[0.04]">
            <span className="inline-flex items-center gap-1">
              Login
              <svg className="arrow-forward w-3 h-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 8h10" /><path d="M9 4l4 4-4 4" />
              </svg>
            </span>
          </button>
          <button onClick={() => router.push('/auth/register')}
            className="group px-3 md:px-4 py-1.5 text-[12px] font-medium text-white rounded-full transition-all active:scale-[0.97]"
            style={{
              background: 'linear-gradient(135deg, #4f6cf7, #7c5cfc)',
              boxShadow: '0 2px 12px rgba(79,108,247,0.25)',
            }}>
            <span className="inline-flex items-center gap-1">
              Register
              <svg className="arrow-diagonal w-3 h-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 13L13 3" /><path d="M5 3h8v8" />
              </svg>
            </span>
          </button>
        </div>
      </motion.nav>
    </motion.header>
  );
}
