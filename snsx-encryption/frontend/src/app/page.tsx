'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import dynamic from 'next/dynamic';
import { motion, AnimatePresence, useScroll, useTransform, useSpring } from 'framer-motion';
import { useRouter } from 'next/navigation';
import NavBar from '@/components/landing/NavBar';
import MacWindow from '@/components/landing/MacWindow';
import DemoMacTabs from '@/components/landing/DemoMacTabs';
import NewFeatureDemo from '@/components/landing/NewFeatureDemo';
import IPhoneProDemo from '@/components/landing/IPhoneProDemo';
import AndroidProDemo from '@/components/landing/AndroidProDemo';
import IPadDemo from '@/components/landing/IPadDemo';
import WindowsLaptopDemo from '@/components/landing/WindowsLaptopDemo';
import MultiDeviceComm from '@/components/landing/MultiDeviceComm';
import SocDashboardDemo from '@/components/landing/SocDashboardDemo';
import { SNSXLogo } from '@/components/landing/SNSXLogo';
import SplashScreen from '@/components/landing/SplashScreen';

const CyberUniverse = dynamic(() => import('@/components/universe/CyberUniverse'), {
  ssr: false,
  loading: () => null,
});

function ProgressDots() {
  const { scrollYProgress } = useScroll();
  const sections = [
    { id: 'platform', label: 'Platform' },
    { id: 'demo', label: 'Demo' },
    { id: 'operations', label: 'SOC' },
    { id: 'watch', label: 'Chronometer' },
    { id: 'helix', label: 'Helix' },
    { id: 'aeon', label: 'Aeon' },
    { id: 'features', label: 'Features' },
    { id: 'pricing', label: 'Pricing' },
    { id: 'cipher', label: 'Cipher' },
  ];

  const activeIndex = useTransform(scrollYProgress, [0, 0.09, 0.17, 0.25, 0.33, 0.41, 0.49, 0.56, 0.68, 1], [0, 0, 1, 2, 3, 4, 5, 6, 7, 8]);
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    const unsub = activeIndex.on('change', (v) => setCurrent(Math.round(v)));
    return () => unsub();
  }, [activeIndex]);

  return (
    <motion.nav
      className="fixed right-5 md:right-8 top-1/2 -translate-y-1/2 z-50 flex flex-col gap-3"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 2.2, duration: 0.8 }}
    >
      {sections.map((s, i) => {
        const isActive = current === i;
        return (
          <a key={s.id} href={`#${s.id}`}
            onClick={(e) => { e.preventDefault(); document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth' }); }}
            className="group flex items-center gap-3 justify-end"
          >
            <span className="text-[9px] font-mono tracking-wider text-white/15 group-hover:text-white/35 transition-all duration-300 opacity-0 group-hover:opacity-100 translate-x-1 group-hover:translate-x-0">
              {s.label}
            </span>
            <div className="relative w-2 h-2 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full transition-all duration-500"
                style={{
                  background: isActive ? 'rgba(129,140,248,0.4)' : 'rgba(255,255,255,0.1)',
                  transform: isActive ? 'scale(1)' : 'scale(0.6)',
                }}
              />
              <div className="w-1 h-1 rounded-full transition-all duration-500"
                style={{
                  background: isActive ? '#818cf8' : 'rgba(255,255,255,0.15)',
                }}
              />
              {isActive && (
                <motion.div className="absolute -inset-1.5 rounded-full border border-indigo-400/20"
                  animate={{ scale: [1, 1.2, 1], opacity: [0.4, 0, 0.4] }}
                  transition={{ duration: 3, repeat: Infinity }}
                />
              )}
            </div>
          </a>
        );
      })}
    </motion.nav>
  );
}

function Glow({ colors }: { colors?: [string, string] }) {
  const [c1, c2] = colors || ['rgba(79,108,247,0.06)', 'rgba(124,92,252,0.04)'];
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      <div className="orb" style={{
        width: '50vw', height: '50vw',
        background: `radial-gradient(circle, ${c1} 0%, transparent 60%)`,
        top: '-10%', right: '-10%',
      }} />
      <div className="orb orb-fast" style={{
        width: '40vw', height: '40vw',
        background: `radial-gradient(circle, ${c2} 0%, transparent 60%)`,
        bottom: '-10%', left: '-10%',
      }} />
    </div>
  );
}

function ProductParallax({ children, speed = 0.12 }: { children: React.ReactNode; speed?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const rawY = useTransform(scrollYProgress, [0, 1], [speed * 160, -speed * 160]);
  const y = useSpring(rawY, { stiffness: 120, damping: 30 });

  return (
    <div ref={ref} className="relative">
      <motion.div style={{ y }}>
        {children}
      </motion.div>
    </div>
  );
}

const container = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.08, delayChildren: 0.1 },
  },
};

const word = {
  hidden: { opacity: 0, y: 40, filter: 'blur(8px)' },
  show: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { duration: 0.7, ease: [0.16, 1, 0.3, 1] },
  },
};

const fadeIn = {
  hidden: { opacity: 0, y: 20 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] },
  },
};

const scaleIn = {
  hidden: { opacity: 0, scale: 0.92 },
  show: {
    opacity: 1,
    scale: 1,
    transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] },
  },
};

const cardUp = {
  hidden: { opacity: 0, y: 30 },
  show: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, delay: i * 0.04, ease: [0.16, 1, 0.3, 1] },
  }),
};

function HeroSection() {
  return (
    <section className="relative h-dvh w-full overflow-hidden">
      <CyberUniverse />
    </section>
  );
}

function PlatformSection() {
  const threats = [
    { label: 'Zero-day attempt', severity: 'high' },
    { label: 'Ransomware variant', severity: 'critical' },
    { label: 'Phishing cluster', severity: 'medium' },
    { label: 'Port reconnaissance', severity: 'low' },
  ];
  const metrics = [
    { label: 'Detection accuracy', pct: 99.7 },
    { label: 'Response time', pct: 94 },
    { label: 'False positive rate', pct: 99.92 },
    { label: 'Coverage', pct: 100 },
  ];

  return (
    <section id="platform" className="relative bg-[#05070d] overflow-hidden">
      <Glow />
      <div className="relative z-10 px-6 py-36 md:py-48 max-w-6xl mx-auto">
        <motion.div
          variants={container}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: '-120px' }}
          className="mb-20 md:mb-28 text-center max-w-3xl mx-auto"
        >
          <motion.p variants={word} className="inline-flex items-center gap-2.5 text-[11px] font-mono tracking-[0.18em] text-indigo-400/50 uppercase mb-5">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400/60 dot-pulse" />
            See threats before they see you
          </motion.p>
          <motion.h2 variants={word} className="text-4xl md:text-6xl lg:text-7xl font-semibold tracking-tight leading-[1.05] mb-6">
            <span className="text-gradient-aurora text-glow-indigo">Continuous behavioral</span>
            <br />
            <span className="text-white">analysis</span>
          </motion.h2>
          <motion.p variants={word} className="text-base md:text-lg text-gray-400/70 leading-relaxed max-w-lg mx-auto">
            Anomalies are detected, correlated, and neutralized in real-time across your entire infrastructure.
          </motion.p>
        </motion.div>

        <ProductParallax speed={0.08}>
          <MacWindow title="threat intelligence — live feed" className="max-w-4xl mx-auto">
            <div className="grid grid-cols-2 gap-8">
              <motion.div
                variants={container}
                initial="hidden"
                whileInView="show"
                viewport={{ once: true }}
              >
                <div className="flex items-center justify-between mb-4">
                  <span className="text-[10px] font-mono tracking-widest text-gray-500 uppercase">Active events</span>
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-mono text-emerald-400/60">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400/80 animate-pulse" />
                    4 monitoring
                  </span>
                </div>
                <div className="space-y-1">
                  {threats.map((t, i) => (
                    <motion.div
                      key={i}
                      variants={fadeIn}
                      className="flex items-center justify-between p-3 rounded-lg bg-white/[0.015] border border-white/[0.03] hover:bg-white/[0.025] transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <span className={`w-1.5 h-1.5 rounded-full ${t.severity === 'critical' ? 'bg-red-400/70' : t.severity === 'high' ? 'bg-orange-400/70' : t.severity === 'medium' ? 'bg-yellow-400/70' : 'bg-gray-500/70'}`} />
                        <p className="text-xs text-white/80">{t.label}</p>
                      </div>
                      <span className="text-[10px] text-emerald-400/50 group-hover:text-emerald-400/80 transition-colors">Neutralized</span>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
              <motion.div
                variants={container}
                initial="hidden"
                whileInView="show"
                viewport={{ once: true }}
              >
                <div className="flex items-center justify-between mb-4">
                  <span className="text-[10px] font-mono tracking-widest text-gray-500 uppercase">Analytics</span>
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-mono text-indigo-400/60">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-400/80 animate-pulse" />
                    Processing
                  </span>
                </div>
                <div className="space-y-5">
                  {metrics.map((m, i) => (
                    <div key={i} className="space-y-1.5">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-gray-400">{m.label}</span>
                        <span className="text-white/70">{m.pct}%</span>
                      </div>
                      <div className="h-1 rounded-full bg-white/[0.03] overflow-hidden">
                        <motion.div
                          className="h-full rounded-full bg-gradient-to-r from-indigo-500/50 to-violet-500/50"
                          initial={{ width: 0 }}
                          whileInView={{ width: `${m.pct}%` }}
                          viewport={{ once: true }}
                          transition={{ delay: 0.3 + i * 0.12, duration: 1.5, ease: 'easeOut' }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            </div>
          </MacWindow>
        </ProductParallax>
      </div>
    </section>
  );
}

function DemoSegment() {
  return (
    <section id="demo" className="relative bg-[#05070d] overflow-hidden">
      <div className="relative z-10 px-6 py-36 md:py-48 max-w-6xl mx-auto">
        <motion.div
          variants={container}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: '-120px' }}
          className="mb-20 md:mb-28 text-center max-w-3xl mx-auto"
        >
          <motion.p variants={word} className="inline-flex items-center gap-2.5 text-[11px] font-mono tracking-[0.18em] text-indigo-400/50 uppercase mb-5">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400/60 dot-pulse" />
            Live systems demo
          </motion.p>
          <motion.h2 variants={word} className="text-4xl md:text-6xl lg:text-7xl font-semibold tracking-tight leading-[1.05] mb-6">
            <span className="text-white">Three angles.</span>
            <br />
            <span className="text-gradient-cyber text-glow-indigo">One platform.</span>
          </motion.h2>
          <motion.p variants={word} className="text-base md:text-lg text-gray-400/70 leading-relaxed max-w-lg mx-auto">
            Network analysis, threat mapping, and AES-256 encryption — running simultaneously in isolated sandbox windows.
          </motion.p>
        </motion.div>

        <ProductParallax speed={0.06}>
          <DemoMacTabs />
        </ProductParallax>

        <div className="grid grid-cols-3 gap-12 max-w-md mx-auto mt-16">
          {[{ v: '3', l: 'Live Tabs' }, { v: '14', l: 'Encryption Rounds' }, { v: '2.4 Gbps', l: 'Analysis Throughput' }].map((s, i) => (
            <motion.div
              key={s.l}
              className="text-center"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.3 + i * 0.12, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            >
              <motion.p
                className="text-xl md:text-2xl font-semibold text-gradient-aurora"
                initial={{ scale: 0.8 }}
                whileInView={{ scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: 0.4 + i * 0.12, duration: 0.5, type: 'spring', stiffness: 200 }}
              >
                {s.v}
              </motion.p>
              <p className="text-[10px] font-mono tracking-widest text-gray-500 mt-1.5 uppercase">{s.l}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

function NewFeatureSection() {
  return (
    <section id="advanced" className="relative bg-[#05070d] overflow-hidden">
      <Glow colors={['rgba(6,182,212,0.05)', 'rgba(99,102,241,0.03)']} />
      <div className="relative z-10 px-6 py-36 md:py-48 max-w-6xl mx-auto">
        <NewFeatureDemo />
      </div>
    </section>
  );
}

function SocSection() {
  return (
    <section id="operations" className="relative bg-[#05070d] overflow-hidden">
      <div className="relative z-10 px-6 py-36 md:py-48 max-w-6xl mx-auto">
        <motion.div
          variants={container}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: '-120px' }}
          className="mb-20 md:mb-28 text-center max-w-3xl mx-auto"
        >
          <motion.p variants={word} className="inline-flex items-center gap-2.5 text-[11px] font-mono tracking-[0.18em] text-indigo-400/50 uppercase mb-5">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400/60 dot-pulse" />
            Autonomous operations
          </motion.p>
          <motion.h2 variants={word} className="text-4xl md:text-6xl lg:text-7xl font-semibold tracking-tight leading-[1.05] mb-6">
            <span className="text-white">Every threat,</span>
            <br />
            <span className="text-gradient-indigo text-glow-indigo">visualized.</span>
          </motion.h2>
          <motion.p variants={word} className="text-base md:text-lg text-gray-400/70 leading-relaxed max-w-lg mx-auto">
            Detected, analyzed, and neutralized in real-time. A live window into autonomous response — no human hands required.
          </motion.p>
        </motion.div>

        <ProductParallax speed={0.05}>
          <SocDashboardDemo />
        </ProductParallax>
      </div>
    </section>
  );
}

function useIndianTime() {
  const [time, setTime] = useState({ h: 0, m: 0, s: 0 });
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const utc = now.getTime() + now.getTimezoneOffset() * 60000;
      const ist = new Date(utc + 5.5 * 3600000);
      setTime({ h: ist.getHours(), m: ist.getMinutes(), s: ist.getSeconds() });
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return time;
}

function WatchSection() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const { h, m, s } = useIndianTime();

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end end'],
  });

  const phase = useTransform(scrollYProgress, [0, 0.2, 0.4, 0.6, 0.8, 1], [0, 1, 2, 3, 4, 5]);
  const [currentPhase, setCurrentPhase] = useState(0);
  useEffect(() => phase.on('change', (v) => setCurrentPhase(Math.floor(v))), [phase]);

  const CX = 160, CY = 160, RAD = 140;
  const totalTicks = 60;

  const tickData = Array.from({ length: totalTicks }, (_, i) => {
    const angle = (i * 6 - 90) * (Math.PI / 180);
    const isMajor = i % 5 === 0;
    const innerR = isMajor ? 105 : 112;
    const outerR = 115;
    return {
      x1: CX + innerR * Math.cos(angle), y1: CY + innerR * Math.sin(angle),
      x2: CX + outerR * Math.cos(angle), y2: CY + outerR * Math.sin(angle),
      isMajor,
    };
  });

  const hourPositions = Array.from({ length: 12 }, (_, i) => {
    const angle = (i * 30 - 90) * (Math.PI / 180);
    const r = 88;
    return { x: CX + r * Math.cos(angle), y: CY + r * Math.sin(angle), label: i === 0 ? '12' : String(i) };
  });

  const secondAngle = s * 6;
  const minuteAngle = m * 6 + s * 0.1;
  const hourAngle = (h % 12) * 30 + m * 0.5;

  const phases = [
    {
      title: 'Time is the battlefield.',
      subtitle: 'Every millisecond between detection and response determines the outcome. The SNSX chronometer governs all.',
      tag: 'Phase 01 — Awakening',
    },
    {
      title: 'Every microsecond counts.',
      subtitle: 'Sixty ticks per second. Sixty layers of verification. Precision engineered into the fabric of time itself.',
      tag: 'Phase 02 — Calibration',
    },
    {
      title: 'Core initialized.',
      subtitle: 'SNSX cryptographic engine online. Quantum-resistant keys rotating. Chronometer locked to atomic reference.',
      tag: 'Phase 03 — Synchronization',
    },
    {
      title: 'Radar lock — threats mapped.',
      subtitle: 'Continuous perimeter sweep active. Anomaly detection scanning across all layers. Zero blind spots.',
      tag: 'Phase 04 — Surveillance',
    },
    {
      title: 'Synchronized & armed.',
      subtitle: '10-layer encryption active. Real-time threat neutralization. Your infrastructure, protected in perpetuity.',
      tag: 'Phase 05 — Fortified',
    },
  ];

  const tickCount = useTransform(scrollYProgress, [0.15, 0.35], [0, totalTicks]);
  const [visibleTicks, setVisibleTicks] = useState(0);
  useEffect(() => {
    const unsub = tickCount.on('change', setVisibleTicks);
    return () => unsub();
  }, [tickCount]);

  const labelCount = useTransform(scrollYProgress, [0.25, 0.4], [0, 12]);
  const [visibleLabels, setVisibleLabels] = useState(0);
  useEffect(() => {
    const unsub = labelCount.on('change', (v) => setVisibleLabels(Math.floor(v)));
    return () => unsub();
  }, [labelCount]);

  const handsOpacity = useTransform(scrollYProgress, [0.3, 0.4], [0, 1]);

  const radarOpacity = useTransform(scrollYProgress, [0.5, 0.65], [0, 1]);
  const radarRotate = useTransform(scrollYProgress, [0.5, 1], [0, 720]);
  const springRadar = useSpring(radarRotate, { stiffness: 40, damping: 15 });

  const glowScale = useTransform(scrollYProgress, [0, 0.15, 0.5, 1], [0.6, 1, 1.05, 1.1]);
  const springGlow = useSpring(glowScale, { stiffness: 80, damping: 20 });

  const centerOpacity = useTransform(scrollYProgress, [0.3, 0.45], [0, 1]);

  const statsOpacity = useTransform(scrollYProgress, [0.8, 0.95], [0, 1]);
  const statsY = useTransform(scrollYProgress, [0.8, 0.95], [30, 0]);

  const showStats = useTransform(scrollYProgress, [0.8, 1], [0, 1]);
  const [statsVisible, setStatsVisible] = useState(false);
  useEffect(() => {
    const unsub = showStats.on('change', (v) => { if (v > 0.5) setStatsVisible(true); });
    return () => unsub();
  }, [showStats]);

  const phaseName = useTransform(scrollYProgress, [0, 0.2, 0.4, 0.6, 0.8, 1], [
    'Awakening', 'Awakening', 'Calibration', 'Synchronization', 'Surveillance', 'Fortified',
  ]);
  const phaseSub = useTransform(scrollYProgress, [0, 0.2, 0.4, 0.6, 0.8, 1], [
    'Initializing chronometer...',
    'Initializing chronometer...',
    'Calibrating tick precision...',
    'Synchronizing crypto core...',
    'Activating radar sweep...',
    'System fortified.',
  ]);

  const barWidth = useTransform(scrollYProgress, [0, 1], ['0%', '100%']);

  const contentX = useTransform(scrollYProgress, [0, 0.2, 0.4, 0.6, 0.8], [60, 0, 0, 0, 0]);
  const contentOpacity = useTransform(scrollYProgress, [0, 0.15], [0, 1]);

  return (
    <section id="watch" ref={sectionRef} className="relative bg-[#05070d]" style={{ height: '500vh' }}>
      <Glow colors={['rgba(99,102,241,0.04)', 'rgba(124,92,252,0.02)']} />

      <div ref={stickyRef} className="sticky top-0 h-screen flex items-center overflow-hidden">
        <div className="relative z-10 w-full max-w-7xl mx-auto px-6 lg:px-12 grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20 items-center">

          {/* ─── TEXT CONTENT ─── */}
          <motion.div
            className="order-2 lg:order-1"
            style={{ x: contentX, opacity: contentOpacity }}
          >
            {/* Phase tag + live IST */}
            <motion.div className="flex items-center gap-3 mb-6">
              <motion.span
                key={currentPhase}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-[10px] font-mono tracking-[0.2em] text-indigo-400/50 uppercase"
              >
                {phases[Math.min(currentPhase, 4)].tag}
              </motion.span>
              <div className="flex-1 max-w-[120px] h-px bg-gradient-to-r from-indigo-500/20 to-transparent" />
              <motion.span
                className="text-[11px] font-mono text-white/30"
                style={{ opacity: useTransform(scrollYProgress, [0.35, 0.5], [0, 1]) }}
              >
                {String(h).padStart(2, '0')}:{String(m).padStart(2, '0')}:{String(s).padStart(2, '0')} IST
              </motion.span>
            </motion.div>

            {/* Phase title */}
            <AnimatePresence mode="wait">
              <motion.h2
                key={currentPhase}
                className="text-3xl md:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.08] mb-5"
                initial={{ opacity: 0, y: 20, filter: 'blur(4px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: -20, filter: 'blur(4px)' }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              >
                <span className="text-white">{phases[Math.min(currentPhase, 4)].title.split('.')[0]}.</span>
                <br />
                <span className="text-gradient-indigo text-glow-indigo">{phases[Math.min(currentPhase, 4)].title.split('.')[1] || ''}</span>
              </motion.h2>
            </AnimatePresence>

            {/* Phase subtitle */}
            <AnimatePresence mode="wait">
              <motion.p
                key={currentPhase}
                className="text-sm md:text-base text-gray-400/70 leading-relaxed max-w-md"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.4, delay: 0.15 }}
              >
                {phases[Math.min(currentPhase, 4)].subtitle}
              </motion.p>
            </AnimatePresence>

            {/* Progress bar */}
            <div className="mt-10 flex items-center gap-3">
              <div className="h-px flex-1 max-w-[200px] bg-white/[0.04] rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 rounded-full"
                  style={{ width: barWidth }}
                />
              </div>
              <motion.span className="text-[10px] font-mono text-gray-600">
                {phaseName}
              </motion.span>
            </div>

            {/* Stats — visible in final phase */}
            {statsVisible && (
              <motion.div
                className="grid grid-cols-2 gap-3 mt-10 max-w-sm"
                style={{ opacity: statsOpacity, y: statsY }}
              >
                {[
                  { value: '<1ns', label: 'Precision' },
                  { value: '10K/s', label: 'Throughput' },
                  { value: '99.999%', label: 'Accuracy' },
                  { value: '∞', label: 'Uptime' },
                ].map((s) => (
                  <div key={s.label} className="p-3 rounded-xl bg-white/[0.015] border border-white/[0.04]">
                    <p className="text-sm font-semibold text-gradient-aurora">{s.value}</p>
                    <p className="text-[8px] font-mono tracking-widest text-gray-600 uppercase mt-0.5">{s.label}</p>
                  </div>
                ))}
              </motion.div>
            )}
          </motion.div>

          {/* ─── WATCH ─── */}
          <motion.div
            className="order-1 lg:order-2 flex justify-center lg:justify-end"
            style={{ scale: springGlow }}
          >
            <div className="relative">
              <div className="absolute inset-0 rounded-full"
                style={{
                  background: 'radial-gradient(circle at 50% 50%, rgba(99,102,241,0.15) 0%, transparent 60%)',
                  transform: 'scale(1.2)',
                }}
              />
              <div className="absolute inset-0 rounded-full"
                style={{
                  background: 'radial-gradient(circle at 50% 50%, rgba(99,102,241,0.05) 0%, transparent 50%)',
                  transform: 'scale(1.45)',
                }}
              />

              <motion.svg
                width="340"
                height="340"
                viewBox="0 0 320 320"
                className="relative z-10 drop-shadow-2xl"
              >
                <defs>
                  <radialGradient id="wf" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#0d0f1a" />
                    <stop offset="80%" stopColor="#090b14" />
                    <stop offset="100%" stopColor="#060810" />
                  </radialGradient>
                  <linearGradient id="rg" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#4f6cf7" />
                    <stop offset="50%" stopColor="#7c5cfc" />
                    <stop offset="100%" stopColor="#4f6cf7" />
                  </linearGradient>
                  <filter id="glow">
                    <feGaussianBlur stdDeviation="2" result="b" />
                    <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
                  </filter>
                </defs>

                {/* Outer bezel */}
                <motion.circle cx="160" cy="160" r={RAD} fill="#0d0f1a" stroke="#1a1d30" strokeWidth="1.5"
                  initial={{ scale: 0 }}
                  style={{ scale: useTransform(scrollYProgress, [0, 0.12], [0, 1]) }}
                />
                <circle cx="160" cy="160" r={RAD - 3} fill="none" stroke="url(#rg)" strokeWidth="1" opacity="0.3" />

                <circle cx="160" cy="160" r={118} fill="none" stroke="#151829" strokeWidth="1" />

                {/* Tick marks */}
                {tickData.map((t, i) => (
                  <motion.line key={i}
                    x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2}
                    stroke={t.isMajor ? '#818cf8' : '#1e2238'}
                    strokeWidth={t.isMajor ? 1.5 : 0.8} strokeLinecap="round"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: i < visibleTicks ? (t.isMajor ? 0.6 : 0.4) : 0 }}
                    transition={{ duration: 0.05 }}
                  />
                ))}

                {/* Hour labels */}
                {hourPositions.map((h, i) => (
                  <motion.text key={i}
                    x={h.x} y={h.y} textAnchor="middle" dominantBaseline="central"
                    fill="rgba(255,255,255,0.15)" fontSize="10" fontFamily="monospace" fontWeight="500"
                    initial={{ opacity: 0, scale: 0 }}
                    animate={{ opacity: i < visibleLabels ? 0.15 : 0, scale: i < visibleLabels ? 1 : 0 }}
                    transition={{ duration: 0.2 }}
                  >{h.label}</motion.text>
                ))}

                {/* Inner rings */}
                <motion.circle cx="160" cy="160" r={72} fill="none" stroke="#151829" strokeWidth="0.5"
                  initial={{ opacity: 0 }}
                  style={{ opacity: useTransform(scrollYProgress, [0.3, 0.4], [0, 1]) }}
                />
                <circle cx="160" cy="160" r={70} fill="none" stroke="#151829" strokeWidth="0.5" />

                {/* Center core */}
                <motion.g style={{ opacity: centerOpacity }}>
                  <circle cx="160" cy="160" r={28} fill="#0d0f1a" stroke="#1a1d30" strokeWidth="0.8" />
                  <circle cx="160" cy="160" r={26} fill="none" stroke="url(#rg)" strokeWidth="0.5" opacity="0.4" />
                  <text x="160" y="153" textAnchor="middle" dominantBaseline="central"
                    fill="#818cf8" fontSize="8" fontFamily="monospace" fontWeight="600" letterSpacing="3" filter="url(#glow)">SNSX</text>
                  <text x="160" y="167" textAnchor="middle" dominantBaseline="central"
                    fill="rgba(255,255,255,0.12)" fontSize="5" fontFamily="monospace" letterSpacing="2">SECURITY</text>
                </motion.g>

                {/* Second hand — live IST tick */}
                <motion.g style={{ opacity: handsOpacity }}>
                  <g transform={`rotate(${secondAngle}, 160, 160)`}>
                    <line x1="160" y1="190" x2="160" y2="52" stroke="#4f6cf7" strokeWidth="0.8" strokeLinecap="round" filter="url(#glow)" />
                    <circle cx="160" cy="160" r="2" fill="#4f6cf7" filter="url(#glow)" />
                    <circle cx="160" cy="50" r="3" fill="#4f6cf7" opacity="0.6" filter="url(#glow)" />
                  </g>
                </motion.g>

                {/* Minute hand */}
                <motion.g style={{ opacity: handsOpacity }}>
                  <g transform={`rotate(${minuteAngle}, 160, 160)`}>
                    <line x1="160" y1="180" x2="160" y2="70" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5" strokeLinecap="round" />
                  </g>
                </motion.g>

                {/* Hour hand */}
                <motion.g style={{ opacity: handsOpacity }}>
                  <g transform={`rotate(${hourAngle}, 160, 160)`}>
                    <line x1="160" y1="175" x2="160" y2="95" stroke="rgba(255,255,255,0.2)" strokeWidth="2" strokeLinecap="round" />
                  </g>
                </motion.g>

                {/* Radar sweep */}
                <motion.g style={{ opacity: radarOpacity, rotate: springRadar, originX: '160px', originY: '160px' }}>
                  <circle cx="160" cy="160" r={82} fill="none" stroke="rgba(99,102,241,0.06)" strokeWidth="0.5" />
                  <path d="M 160 160 L 160 78 A 82 82 0 0 1 242 160 Z" fill="url(#wf)" opacity="0.1" />
                </motion.g>

                {/* Pulse rings */}
                {[0, 1, 2].map((i) => (
                  <motion.circle key={i}
                    cx="160" cy="160" r={RAD + 8 + i * 12}
                    fill="none" stroke="rgba(99,102,241,0.04)" strokeWidth="0.5"
                    style={{
                      opacity: useTransform(scrollYProgress, [0.45 + i * 0.05, 0.55 + i * 0.05], [0, 0.04]),
                      scale: useTransform(scrollYProgress, [0.4 + i * 0.05, 0.7 + i * 0.05], [0.8, 1.05]),
                    }}
                  />
                ))}
              </motion.svg>
            </div>
          </motion.div>
        </div>

        {/* Bottom-left indicator */}
        <div className="absolute bottom-8 left-8 flex items-center gap-3 z-20">
          <div className="w-20 h-px bg-white/[0.03] rounded-full overflow-hidden">
            <motion.div className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 rounded-full" style={{ width: barWidth }} />
          </div>
          <motion.span className="text-[9px] font-mono text-gray-600">{phaseSub}</motion.span>
        </div>
      </div>
    </section>
  );
}

function CipherFlowSection() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end end'],
  });

  const phase = useTransform(scrollYProgress, [0, 0.25, 0.5, 0.75, 1], [0, 1, 2, 3, 4]);
  const [currentPhase, setCurrentPhase] = useState(0);
  useEffect(() => phase.on('change', (v) => setCurrentPhase(Math.floor(v))), [phase]);

  const flowSpeed = useTransform(scrollYProgress, [0, 0.5, 1], [0.5, 1.5, 0.8]);
  const waveAmp = useTransform(scrollYProgress, [0, 0.5, 1], [60, 200, 120]);
  const waveFreq = useTransform(scrollYProgress, [0, 0.5, 1], [1, 5, 3]);

  const [speed, setSpeed] = useState(0.5);
  const [amp, setAmp] = useState(60);
  const [freq, setFreq] = useState(1);
  useEffect(() => { const u1 = flowSpeed.on('change', setSpeed); const u2 = waveAmp.on('change', setAmp); const u3 = waveFreq.on('change', setFreq); return () => { u1(); u2(); u3(); }; }, [flowSpeed, waveAmp, waveFreq]);

  const phases = [
    { tag: 'Entropy Stream', title: 'Chaos.', subtitle: 'Raw data. Unstructured. Unencrypted. A billion packets flowing through the void — vulnerable.', color: [255, 100, 80] },
    { tag: 'Wave Formation', title: 'Order.', subtitle: 'Encryption algorithms impose structure. Chaotic streams align into coherent wave functions.', color: [150, 120, 255] },
    { tag: 'Cipher Lattice', title: 'Structure.', subtitle: 'Quantum-resistant lattice patterns emerge. Every packet locked in an immutable cryptographic mesh.', color: [80, 180, 255] },
    { tag: 'Flow Secured', title: 'Serenity.', subtitle: 'All traffic encrypted. All threats neutralized. The stream flows forever — protected.', color: [50, 255, 180] },
  ];

  const barWidth = useTransform(scrollYProgress, [0, 1], ['0%', '100%']);
  const contentOpacity = useTransform(scrollYProgress, [0, 0.12], [0, 1]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    let t = 0;

    const PARTICLE_COUNT = 300;
    const particles = Array.from({ length: PARTICLE_COUNT }, (_, i) => ({
      x: Math.random() * 1200,
      y: Math.random() * 900,
      size: 2 + Math.random() * 4.5,
      speedOffset: 0.4 + Math.random() * 0.6,
      phaseOff: Math.random() * Math.PI * 2,
      trail: [] as { x: number; y: number }[],
      maxTrail: 12 + Math.floor(Math.random() * 8),
    }));

    const resize = () => {
      canvas.width = canvas.offsetWidth * devicePixelRatio;
      canvas.height = canvas.offsetHeight * devicePixelRatio;
      ctx.scale(devicePixelRatio, devicePixelRatio);
    };
    resize();
    window.addEventListener('resize', resize);

    const render = () => {
      t += 0.008;
      const W = canvas.offsetWidth;
      const H = canvas.offsetHeight;
      ctx.clearRect(0, 0, W, H);

      const freqVal = freq;
      const ampVal = amp;
      const speedVal = speed;

      particles.forEach((p) => {
        const wave = Math.sin(t * speedVal * p.speedOffset + p.x * 0.006 * freqVal + p.phaseOff) * ampVal;
        const wave2 = Math.cos(t * speedVal * 0.5 * p.speedOffset + p.x * 0.003 * freqVal + p.phaseOff) * ampVal * 0.5;
        const xOffset = Math.sin(t * speedVal * 0.3 * p.speedOffset + p.y * 0.004 * freqVal) * ampVal * 0.3;

        p.x += 0.8 * speedVal * p.speedOffset + xOffset * 0.02;
        p.y = p.y * 0.98 + (H * 0.5 + wave + wave2) * 0.02;

        if (p.x > W + 20) { p.x = -20; p.y = Math.random() * H; p.trail = []; }

        const ph = currentPhase;
        const [r, g, b] = phases[Math.min(ph, 3)].color;
        const alpha = 0.15 + 0.35 * (p.size / 3);

        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > p.maxTrail) p.trail.shift();

        for (let i = 0; i < p.trail.length - 1; i++) {
          const ta = (i / p.trail.length) * alpha * 0.4;
          ctx.beginPath();
          ctx.moveTo(p.trail[i].x, p.trail[i].y);
          ctx.lineTo(p.trail[i + 1].x, p.trail[i + 1].y);
          ctx.strokeStyle = `rgba(${r},${g},${b},${ta})`;
          ctx.lineWidth = p.size * 0.5;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${r},${g},${b},${alpha})`;
        ctx.fill();

        if (p.size > 2.5) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 2.5, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${r},${g},${b},${alpha * 0.15})`;
          ctx.fill();
        }
      });

      for (let i = 0; i < particles.length; i += 3) {
        for (let j = i + 1; j < particles.length; j += 3) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 150) {
            const [r, g, b] = phases[Math.min(currentPhase, 3)].color;
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.strokeStyle = `rgba(${r},${g},${b},${0.06 * (1 - dist / 150)})`;
            ctx.lineWidth = 0.6;
            ctx.stroke();
          }
        }
      }

      animId = requestAnimationFrame(render);
    };
    render();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [currentPhase, freq, amp, speed]);

  return (
    <section id="cipher" ref={sectionRef} className="relative bg-[#05070d]" style={{ height: '400vh' }}>
      <div className="sticky top-0 h-screen overflow-hidden">
        {/* Canvas layer */}
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full opacity-80"
          style={{ filter: 'blur(0.3px)' }}
        />

        {/* Gradient overlays for edges */}
        <div className="absolute inset-0 pointer-events-none"
          style={{
            background: 'linear-gradient(to bottom, rgba(5,7,13,0.6) 0%, transparent 20%, transparent 80%, rgba(5,7,13,0.6) 100%), linear-gradient(to right, rgba(5,7,13,0.4) 0%, transparent 20%, transparent 80%, rgba(5,7,13,0.4) 100%)',
          }}
        />

        {/* Text content */}
        <div className="relative z-10 w-full max-w-6xl mx-auto px-6 lg:px-12 h-full flex items-center">
          <motion.div
            className="max-w-xl"
            style={{ opacity: contentOpacity }}
          >
            <motion.div className="flex items-center gap-3 mb-6">
              <motion.span
                key={currentPhase}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-[10px] font-mono tracking-[0.2em] text-indigo-400/50 uppercase"
              >
                {phases[Math.min(currentPhase, 3)].tag}
              </motion.span>
              <div className="flex-1 max-w-[80px] h-px bg-gradient-to-r from-indigo-500/20 to-transparent" />
            </motion.div>

            <AnimatePresence mode="wait">
              <motion.h2
                key={currentPhase}
                className="text-4xl md:text-6xl lg:text-7xl font-semibold tracking-tight leading-[1.05] mb-5"
                initial={{ opacity: 0, y: 20, filter: 'blur(4px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: -20, filter: 'blur(4px)' }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              >
                <span className="text-white">{phases[Math.min(currentPhase, 3)].title}</span>
              </motion.h2>
            </AnimatePresence>

            <AnimatePresence mode="wait">
              <motion.p
                key={currentPhase}
                className="text-sm md:text-base text-gray-400/70 leading-relaxed max-w-md"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.4, delay: 0.15 }}
              >
                {phases[Math.min(currentPhase, 3)].subtitle}
              </motion.p>
            </AnimatePresence>

            <div className="mt-10 flex items-center gap-3">
              <div className="h-px flex-1 max-w-[200px] bg-white/[0.04] rounded-full overflow-hidden">
                <motion.div className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 rounded-full" style={{ width: barWidth }} />
              </div>
              <motion.span className="text-[10px] font-mono text-gray-600">
                {['Chaos', 'Waves', 'Lattice', 'Secure'][Math.min(currentPhase, 3)]}
              </motion.span>
            </div>
          </motion.div>
        </div>

        {/* Bottom-right particle count */}
        <div className="absolute bottom-8 right-8 text-[9px] font-mono text-gray-700 z-20">
          300 encrypted streams &bull; gigabit throughput
        </div>
      </div>
    </section>
  );
}

function HelixGenesisSection() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end end'],
  });

  const phase = useTransform(scrollYProgress, [0, 0.25, 0.5, 0.75, 1], [0, 1, 2, 3, 4]);
  const [currentPhase, setCurrentPhase] = useState(0);
  useEffect(() => phase.on('change', (v) => setCurrentPhase(Math.floor(v))), [phase]);

  const HELIX_STRANDS = 80;
  const HELIX_PAIRS = 40;

  const phases = [
    { tag: 'Phase 01 — Seed', title: 'A single strand.', subtitle: 'The origin of all encryption — one isolated sequence of data, waiting to be woven.', color: [255, 120, 80] },
    { tag: 'Phase 02 — Replication', title: 'Double helix forms.', subtitle: 'Complementary strands intertwine. Symmetry becomes strength — two become unbreakable.', color: [180, 100, 255] },
    { tag: 'Phase 03 — Ligation', title: 'Bonds forged.', subtitle: 'Cross-bridges lock into place. Every connection encrypted. The helix hardens into an immutable chain.', color: [80, 180, 255] },
    { tag: 'Phase 04 — Immortal', title: 'Eternal cipher.', subtitle: 'The genetic code of security. Self-replicating, self-healing, infinite in its complexity.', color: [50, 255, 180] },
  ];

  const barWidth = useTransform(scrollYProgress, [0, 1], ['0%', '100%']);
  const contentOpacity = useTransform(scrollYProgress, [0, 0.1], [0, 1]);
  const contentX = useTransform(scrollYProgress, [0, 0.15, 0.4], [40, 0, 0]);
  const grow = useTransform(scrollYProgress, [0, 0.8], [0.3, 1]);
  const [growth, setGrowth] = useState(0.3);
  useEffect(() => { const u = grow.on('change', setGrowth); return () => u(); }, [grow]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    let time = 0;

    const strandCount = HELIX_STRANDS;
    const basePairs = HELIX_PAIRS;

    const resize = () => {
      canvas.width = canvas.offsetWidth * devicePixelRatio;
      canvas.height = canvas.offsetHeight * devicePixelRatio;
      ctx.scale(devicePixelRatio, devicePixelRatio);
    };
    resize();
    window.addEventListener('resize', resize);

    const render = () => {
      time += 0.006;
      const W = canvas.offsetWidth;
      const H = canvas.offsetHeight;
      ctx.clearRect(0, 0, W, H);

      const cx = W * 0.5;
      const cy = H * 0.5;
      const radius = Math.min(W, H) * 0.38;
      const g = Math.min(1, Math.max(0.3, growth));
      const amp = radius * g;
      const [r, gC, b] = phases[Math.min(currentPhase, 3)].color;

      for (let side = 0; side < 2; side++) {
        for (let i = 0; i < strandCount; i++) {
          const t = (i / strandCount) * Math.PI * 2 * 3 * g + time;
          const yOff = (i / strandCount - 0.5) * 2 * (H * 0.5 * g);
          const xOff = Math.cos(t + side * Math.PI) * amp;
          const zOff = Math.sin(t + side * Math.PI) * 0.5;
          const size = (1 + (zOff + 0.5) * 0.8) * (3 + g * 3);
          const alpha = 0.2 + (zOff + 0.4) * 0.5;

          const px = cx + xOff;
          const py = cy + yOff;

          ctx.beginPath();
          ctx.arc(px, py, size, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${r},${gC},${b},${alpha})`;
          ctx.fill();

          if (size > 2) {
            ctx.beginPath();
            ctx.arc(px, py, size * 2.2, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${r},${gC},${b},${alpha * 0.1})`;
            ctx.fill();
          }
        }
      }

      for (let i = 0; i < basePairs * g; i++) {
        const bridgeIdx = Math.floor(i / g);
        const t = (bridgeIdx / basePairs) * Math.PI * 2 * 3 * g + time;
        const yOff = (bridgeIdx / basePairs - 0.5) * 2 * (H * 0.5 * g);

        const x1 = cx + Math.cos(t) * amp;
        const x2 = cx + Math.cos(t + Math.PI) * amp;
        const y = cy + yOff;

        const bridgeAlpha = 0.06 + 0.12 * Math.sin(t * 2) * g;

        ctx.beginPath();
        ctx.moveTo(x1, y);
        ctx.lineTo(x2, y);
        ctx.strokeStyle = `rgba(${r},${gC},${b},${bridgeAlpha})`;
        ctx.lineWidth = 1.2 + g * 1.5;
        ctx.stroke();

        if (i % 2 === 0) {
          ctx.beginPath();
          ctx.arc((x1 + x2) / 2, y, 2 + g, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${r},${gC},${b},${bridgeAlpha * 2})`;
          ctx.fill();
        }
      }

      for (let i = 0; i < 24; i++) {
        const angle = (i / 24) * Math.PI * 2 + time * 0.5;
        const ringR = amp * 1.15;
        const px = cx + Math.cos(angle) * ringR;
        const py = cy + Math.sin(angle) * ringR * 0.3;
        ctx.beginPath();
        ctx.arc(px, py, 2 * g, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${r},${gC},${b},${0.08 * g})`;
        ctx.fill();
      }

      animId = requestAnimationFrame(render);
    };
    render();
    return () => { cancelAnimationFrame(animId); window.removeEventListener('resize', resize); };
  }, [currentPhase, growth]);

  return (
    <section id="helix" ref={sectionRef} className="relative bg-[#05070d]" style={{ height: '400vh' }}>
      <div className="sticky top-0 h-screen overflow-hidden">
        {/* Gradient overlay for edge blending */}
        <div className="absolute inset-0 pointer-events-none z-20"
          style={{
            background: 'linear-gradient(to right, rgba(5,7,13,0.3) 0%, transparent 50%, transparent 100%)',
          }}
        />

        {/* Split layout: text left, canvas right */}
        <div className="relative z-30 w-full max-w-7xl mx-auto px-6 lg:px-12 h-full grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20 items-center">

          {/* ─── TEXT ─── */}
          <motion.div
            className="order-2 lg:order-1"
            style={{ x: contentX, opacity: contentOpacity }}
          >
            <motion.div className="flex items-center gap-3 mb-6">
              <motion.span
                key={currentPhase}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-[10px] font-mono tracking-[0.2em] text-indigo-400/50 uppercase"
              >
                {phases[Math.min(currentPhase, 3)].tag}
              </motion.span>
              <div className="flex-1 max-w-[80px] h-px bg-gradient-to-r from-indigo-500/20 to-transparent" />
            </motion.div>

            <AnimatePresence mode="wait">
              <motion.h2
                key={currentPhase}
                className="text-4xl md:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.08] mb-5"
                initial={{ opacity: 0, y: 20, filter: 'blur(4px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: -20, filter: 'blur(4px)' }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              >
                <span className="text-white">{phases[Math.min(currentPhase, 3)].title}</span>
              </motion.h2>
            </AnimatePresence>

            <AnimatePresence mode="wait">
              <motion.p
                key={currentPhase}
                className="text-sm md:text-base text-gray-400/70 leading-relaxed max-w-md"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.4, delay: 0.15 }}
              >
                {phases[Math.min(currentPhase, 3)].subtitle}
              </motion.p>
            </AnimatePresence>

            <div className="mt-10 flex items-center gap-3">
              <div className="h-px flex-1 max-w-[200px] bg-white/[0.04] rounded-full overflow-hidden">
                <motion.div className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 rounded-full" style={{ width: barWidth }} />
              </div>
              <motion.span className="text-[10px] font-mono text-gray-600">
                {['Seed', 'Replicate', 'Ligate', 'Immortal'][Math.min(currentPhase, 3)]}
              </motion.span>
            </div>
          </motion.div>

          {/* ─── CANVAS (right side) ─── */}
          <div className="order-1 lg:order-2 relative w-full h-full flex items-center justify-center">
            <canvas ref={canvasRef} className="w-full h-full opacity-90" />
          </div>
        </div>

        <div className="absolute bottom-8 right-8 text-[9px] font-mono text-gray-700 z-30">
          {HELIX_STRANDS} strands &bull; {HELIX_PAIRS} base pairs
        </div>
      </div>
    </section>
  );
}

function AeonSealSection() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end end'],
  });

  const phase = useTransform(scrollYProgress, [0, 0.25, 0.5, 0.75, 1], [0, 1, 2, 3, 4]);
  const [currentPhase, setCurrentPhase] = useState(0);
  useEffect(() => phase.on('change', (v) => setCurrentPhase(Math.floor(v))), [phase]);

  const BINARY_COUNT = 80;
  const HEX_RING_COUNT = 48;
  const PARTICLE_COUNT = 100;
  const TRAIL_LEN = 20;

  const phases = [
    { tag: 'Phase 01 — Cold Boot', title: 'Core offline.', subtitle: 'Quantum lattice unpowered. Waiting for initialization sequence.', color: [130, 160, 255] },
    { tag: 'Phase 02 — Initializing', title: 'Cipher rings engaging.', subtitle: 'Binary channels opening. Encryption layers spinning up in parallel.', color: [50, 210, 255] },
    { tag: 'Phase 03 — Encrypting', title: 'Full throughput.', subtitle: 'AES-256-GCM active. Quantum key exchange online. Maximum cipher rate.', color: [0, 245, 255] },
    { tag: 'Phase 04 — Secured', title: 'System fortified.', subtitle: 'All layers operational. Data flowing through encrypted channels. Immunity engaged.', color: [130, 235, 255] },
  ];

  const barWidth = useTransform(scrollYProgress, [0, 1], ['0%', '100%']);
  const contentOpacity = useTransform(scrollYProgress, [0, 0.1], [0, 1]);
  const contentX = useTransform(scrollYProgress, [0, 0.15, 0.4], [40, 0, 0]);
  const engineIntensity = useTransform(scrollYProgress, [0, 0.8], [0.25, 1]);
  const [intensity, setIntensity] = useState(0.25);
  useEffect(() => { const u = engineIntensity.on('change', setIntensity); return () => u(); }, [engineIntensity]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    let t = 0;

    const hexPositions: { x: number; y: number; q: number; r: number; glow: number; }[] = [];
    for (let q = -4; q <= 4; q++) {
      for (let r = -4; r <= 4; r++) {
        if (Math.abs(q + r) > 4) continue;
        hexPositions.push({ q, r, x: 0, y: 0, glow: 0.2 + Math.random() * 0.8 });
      }
    }

    const particles = Array.from({ length: PARTICLE_COUNT }, () => ({
      angle: Math.random() * Math.PI * 2,
      radius: 0.3 + Math.random() * 0.65,
      speed: 0.15 + Math.random() * 0.35,
      size: 1.5 + Math.random() * 2.5,
      phaseOff: Math.random() * Math.PI * 2,
      trails: [] as { x: number; y: number }[],
    }));

    const resize = () => {
      canvas.width = canvas.offsetWidth * devicePixelRatio;
      canvas.height = canvas.offsetHeight * devicePixelRatio;
      ctx.scale(devicePixelRatio, devicePixelRatio);
    };
    resize();
    window.addEventListener('resize', resize);

    const drawHex = (x: number, y: number, size: number, rot: number, style: string, lw: number) => {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i + rot;
        const px = x + size * Math.cos(a);
        const py = y + size * Math.sin(a);
        i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.strokeStyle = style;
      ctx.lineWidth = lw;
      ctx.stroke();
    };

    const render = () => {
      t += 0.008;
      const W = canvas.offsetWidth;
      const H = canvas.offsetHeight;
      ctx.clearRect(0, 0, W, H);

      const cx = W * 0.5;
      const cy = H * 0.5;
      const baseR = Math.min(W, H) * 0.40;
      const int = Math.min(1, Math.max(0.25, intensity));
      const p = Math.min(currentPhase, 3);
      const [r, g, b] = phases[p].color;

      const hexSize = baseR * 0.135 * int;
      const hexSpacing = hexSize * 1.75;
      const hexAlpha = 0.08 + 0.35 * int;
      hexPositions.forEach((h) => {
        h.x = cx + hexSpacing * (1.5 * h.q);
        h.y = cy + hexSpacing * (Math.sqrt(3) * (h.r + h.q / 2));
        const dist = Math.sqrt((h.x - cx) ** 2 + (h.y - cy) ** 2);
        const glow = Math.max(0, 1 - dist / (baseR * 1.1)) * h.glow;
        const rot = t * 0.06 + dist * 0.001;
        drawHex(h.x, h.y, hexSize, rot, `rgba(${r},${g},${b},${hexAlpha * glow})`, 0.6);
        if (int > 0.3) {
          ctx.beginPath();
          ctx.arc(h.x, h.y, hexSize * 0.2 * glow, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${r},${g},${b},${0.06 * glow * int})`;
          ctx.fill();
        }
      });

      if (int > 0.25) {
        const connected = hexPositions.filter((_, i) => i < 19);
        const pulseT = (t * 0.3) % 1;
        const pulse2T = ((t * 0.3) + 0.33) % 1;
        for (let i = 0; i < connected.length; i++) {
          const a = connected[i];
          const b = connected[(i + 1) % connected.length];
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = `rgba(${r},${g},${b},${0.025 * int})`;
          ctx.lineWidth = 0.4;
          ctx.stroke();

          [pulseT, pulse2T].forEach((pt) => {
            const px = a.x + (b.x - a.x) * pt;
            const py = a.y + (b.y - a.y) * pt;
            ctx.beginPath();
            ctx.arc(px, py, 1.8, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${r},${g},${b},${0.3 * int})`;
            ctx.fill();
          });
        }
      }

      const binR = baseR * 0.76 * int;
      const binRot = t * 0.25;
      ctx.font = `bold ${10 * int}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < BINARY_COUNT; i++) {
        const a = (i / BINARY_COUNT) * Math.PI * 2 + binRot;
        const bx = cx + Math.cos(a) * binR;
        const by = cy + Math.sin(a) * binR;
        const ch = (i + Math.floor(t * 2)) % 2 === 0 ? '0' : '1';
        const alpha = 0.1 + 0.3 * (0.5 + 0.5 * Math.sin(a + t * 2));
        ctx.fillStyle = `rgba(${r},${g},${b},${alpha * int})`;
        ctx.fillText(ch, bx, by);
      }

      const hexRingR = baseR * 0.58 * int;
      const hexRingRot = t * 0.2 + p * 0.5;
      for (let i = 0; i < HEX_RING_COUNT; i++) {
        const a = (i / HEX_RING_COUNT) * Math.PI * 2 + hexRingRot;
        const hx = cx + Math.cos(a) * hexRingR;
        const hy = cy + Math.sin(a) * hexRingR;
        const s = 3.5 + 2 * Math.sin(a * 2 + t * 2);
        drawHex(hx, hy, s * int, t * 0.15 + a, `rgba(${r},${g},${b},${0.15 * int})`, 0.8);
                         
        ctx.beginPath();
        ctx.arc(hx, hy, s * 0.3 * int, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${r},${g},${b},${0.05 * int})`;
        ctx.fill();
      }

      const innerR = baseR * 0.36 * int;
      const innerRot = -t * 0.3;
      ctx.font = `bold ${8 * int}px monospace`;
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2 + innerRot;
        const ix = cx + Math.cos(a) * innerR;
        const iy = cy + Math.sin(a) * innerR;
        const hex = '0123456789ABCDEF'[(i + Math.floor(t * 2)) % 16];
        ctx.fillStyle = `rgba(${r},${g},${b},${0.1 * int})`;
        ctx.fillText(hex, ix, iy);
      }

      const coreSize = baseR * 0.2 * int;
      const coreRot = t * 0.35;
              
      drawHex(cx, cy, coreSize, coreRot, `rgba(255,255,255,${0.15 * int})`, 1.2);
      drawHex(cx, cy, coreSize * 0.7, coreRot + Math.PI / 6, `rgba(${r},${g},${b},${0.25 * int})`, 1);
                      
      drawHex(cx, cy, coreSize * 0.35, coreRot + Math.PI / 3, `rgba(255,255,255,${0.35 * int})`, 0.8);

      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i + coreRot;
        const outerX = cx + coreSize * Math.cos(a);
        const outerY = cy + coreSize * Math.sin(a);
        const midX = cx + coreSize * 0.7 * Math.cos(a + Math.PI / 6);
        const midY = cy + coreSize * 0.7 * Math.sin(a + Math.PI / 6);
        const innerX = cx + coreSize * 0.35 * Math.cos(a + Math.PI / 3);
        const innerY = cy + coreSize * 0.35 * Math.sin(a + Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(outerX, outerY);
        ctx.lineTo(midX, midY);
        ctx.strokeStyle = `rgba(${r},${g},${b},${0.15 * int})`;
        ctx.lineWidth = 0.6;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(midX, midY);
        ctx.lineTo(innerX, innerY);
        ctx.strokeStyle = `rgba(255,255,255,${0.1 * int})`;
        ctx.lineWidth = 0.4;
        ctx.stroke();
      }

      const coreGlow = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreSize * 1.5);
      coreGlow.addColorStop(0, `rgba(255,255,255,${0.2 * int})`);
      coreGlow.addColorStop(0.15, `rgba(${r},${g},${b},${0.15 * int})`);
      coreGlow.addColorStop(0.5, `rgba(${r},${g},${b},${0.05 * int})`);
      coreGlow.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.beginPath();
      ctx.arc(cx, cy, coreSize * 1.5, 0, Math.PI * 2);
      ctx.fillStyle = coreGlow;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${0.8 * int})`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${0.15 * int})`;
      ctx.fill();

      particles.forEach((p) => {
        p.angle += t * 0.035 * p.speed * (0.5 + int * 0.5);
        const pR = baseR * (0.2 + p.radius * 0.55) * int;
        const px = cx + Math.cos(p.angle + p.phaseOff) * pR;
        const py = cy + Math.sin(p.angle + p.phaseOff) * pR;
        const alpha = 0.2 + 0.5 * Math.sin(p.angle * 2 + t * 1.5) * int;

        p.trails.push({ x: px, y: py });
        if (p.trails.length > TRAIL_LEN) p.trails.shift();

        if (p.trails.length > 1) {
          for (let i = 1; i < p.trails.length; i++) {
            const tr = p.trails[i];
            const pr = p.trails[i - 1];
            const ti = i / p.trails.length;
            ctx.beginPath();
            ctx.moveTo(pr.x, pr.y);
            ctx.lineTo(tr.x, tr.y);
            ctx.strokeStyle = `rgba(${r},${g},${b},${0.06 * int * ti})`;
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
        }

        ctx.beginPath();
        ctx.arc(px, py, p.size * 0.4 * int, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${alpha * 0.7})`;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(px, py, p.size * 0.9 * int, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${r},${g},${b},${alpha * 0.3})`;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(px, py, p.size * 1.6 * int, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${r},${g},${b},${alpha * 0.08})`;
        ctx.fill();
      });

      if (int > 0.4) {
        for (let i = 0; i < PARTICLE_COUNT; i += 4) {
          for (let j = i + 4; j < PARTICLE_COUNT; j += 4) {
            const p1 = particles[i];
            const p2 = particles[j];
            const r1 = baseR * (0.2 + p1.radius * 0.55) * int;
            const r2 = baseR * (0.2 + p2.radius * 0.55) * int;
            const x1 = cx + Math.cos(p1.angle + p1.phaseOff) * r1;
            const y1 = cy + Math.sin(p1.angle + p1.phaseOff) * r1;
            const x2 = cx + Math.cos(p2.angle + p2.phaseOff) * r2;
            const y2 = cy + Math.sin(p2.angle + p2.phaseOff) * r2;
            const dx = x1 - x2;
            const dy = y1 - y2;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < baseR * 0.6) {
              ctx.beginPath();
              ctx.moveTo(x1, y1);
              ctx.lineTo(x2, y2);
              ctx.strokeStyle = `rgba(${r},${g},${b},${0.025 * int * (1 - dist / (baseR * 0.6))})`;
              ctx.lineWidth = 0.4;
              ctx.stroke();
            }
          }
        }
      }

      if (int > 0.3) {
        const pulseRad = baseR * (0.85 + 0.08 * Math.sin(t * 0.5)) * int;
        ctx.beginPath();
        ctx.arc(cx, cy, pulseRad, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${r},${g},${b},${0.08 * int * (0.6 + 0.4 * Math.sin(t * 1.2))})`;
        ctx.lineWidth = 0.6;
        ctx.stroke();
        const pulseRad2 = baseR * (0.9 + 0.05 * Math.sin(t * 0.7 + 1)) * int;
        ctx.beginPath();
        ctx.arc(cx, cy, pulseRad2, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255,255,255,${0.03 * int * (0.5 + 0.5 * Math.sin(t * 0.8))})`;
        ctx.lineWidth = 0.3;
        ctx.stroke();
      }

      const haloGrad = ctx.createRadialGradient(cx, cy, baseR * 0.2, cx, cy, baseR * 1.3);
      haloGrad.addColorStop(0, `rgba(${r},${g},${b},0)`);
      haloGrad.addColorStop(0.4, `rgba(${r},${g},${b},${0.03 * int})`);
      haloGrad.addColorStop(0.7, `rgba(${r},${g},${b},${0.04 * int})`);
      haloGrad.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * 1.3, 0, Math.PI * 2);
      ctx.fillStyle = haloGrad;
      ctx.fill();

      animId = requestAnimationFrame(render);
    };
    render();
    return () => { cancelAnimationFrame(animId); window.removeEventListener('resize', resize); };
  }, [currentPhase, intensity]);

  const [statsVisible, setStatsVisible] = useState(false);
  const showStats = useTransform(scrollYProgress, [0.7, 1], [0, 1]);
  useEffect(() => { const u = showStats.on('change', (v) => { if (v > 0.5) setStatsVisible(true); }); return () => u(); }, [showStats]);
  const statsOpacity = useTransform(scrollYProgress, [0.75, 0.9], [0, 1]);
  const statsY = useTransform(scrollYProgress, [0.75, 0.9], [30, 0]);

  return (
    <section id="aeon" ref={sectionRef} className="relative bg-[#05070d]" style={{ height: '400vh' }}>
      <Glow colors={['rgba(0,180,255,0.04)', 'rgba(99,102,241,0.02)']} />
      <div className="sticky top-0 h-screen overflow-hidden">

        <div className="relative z-30 w-full h-full max-w-7xl mx-auto px-6 lg:px-12 grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20 items-center">

          {/* ─── TEXT ─── */}
          <motion.div className="order-2 lg:order-1" style={{ x: contentX, opacity: contentOpacity }}>
            <motion.div className="flex items-center gap-3 mb-6">
              <motion.span
                key={currentPhase}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-[10px] font-mono tracking-[0.2em] text-cyan-400/50 uppercase"
              >
                {phases[Math.min(currentPhase, 3)].tag}
              </motion.span>
              <motion.span
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-cyan-500/5 border border-cyan-500/10 text-[8px] font-mono text-cyan-400/40"
                initial={{ opacity: 0 }}
                animate={{ opacity: intensity > 0.4 ? 1 : 0 }}
              >
                <span className={`w-1 h-1 rounded-full ${intensity > 0.6 ? 'bg-cyan-400 animate-pulse' : 'bg-cyan-400/30'}`} />
                {intensity > 0.6 ? 'ACTIVE' : 'STANDBY'}
              </motion.span>
            </motion.div>

            <AnimatePresence mode="wait">
              <motion.h2
                key={currentPhase}
                className="text-4xl md:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.08] mb-5"
                initial={{ opacity: 0, y: 20, filter: 'blur(4px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: -20, filter: 'blur(4px)' }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              >
                <span className="text-white">{phases[Math.min(currentPhase, 3)].title}</span>
              </motion.h2>
            </AnimatePresence>

            <AnimatePresence mode="wait">
              <motion.p
                key={currentPhase}
                className="text-sm md:text-base text-gray-400/70 leading-relaxed"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.4, delay: 0.15 }}
              >
                {phases[Math.min(currentPhase, 3)].subtitle}
              </motion.p>
            </AnimatePresence>

            <div className="mt-10 flex items-center gap-3">
              <div className="h-px flex-1 max-w-[200px] bg-white/[0.04] rounded-full overflow-hidden">
                <motion.div className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 rounded-full" style={{ width: barWidth }} />
              </div>
              <motion.span className="text-[10px] font-mono text-gray-600">
                {['BOOT', 'INIT', 'ENCRYPT', 'SECURED'][Math.min(currentPhase, 3)]}
              </motion.span>
            </div>

            {statsVisible && (
              <motion.div className="grid grid-cols-2 gap-2.5 mt-10 max-w-sm" style={{ opacity: statsOpacity, y: statsY }}>
                {[
                  { value: 'AES-256', label: 'Encryption' },
                  { value: '10K/s', label: 'Throughput' },
                  { value: '99.999%', label: 'Uptime' },
                  { value: 'Q-R', label: 'Quantum Ready' },
                ].map((s) => (
                  <div key={s.label} className="p-3 rounded-xl bg-white/[0.015] border border-white/[0.04]">
                    <p className="text-sm font-semibold text-gradient-aurora">{s.value}</p>
                    <p className="text-[8px] font-mono tracking-widest text-gray-600 uppercase mt-0.5">{s.label}</p>
                  </div>
                ))}
              </motion.div>
            )}
          </motion.div>

          {/* ─── CANVAS ─── */}
          <div className="order-1 lg:order-2 relative w-full h-full flex items-center justify-center">
            <div className="absolute inset-0 rounded-full"
              style={{
                background: `
                  radial-gradient(circle at 50% 50%, rgba(0,180,255,${0.06 * intensity}) 0%, transparent 50%),
                  radial-gradient(circle at 50% 50%, rgba(99,102,241,${0.04 * intensity}) 0%, transparent 70%)
                `,
                transform: 'scale(1.15)',
              }}
            />
            <canvas ref={canvasRef} className="w-full h-full opacity-95 relative z-10" />
          </div>
        </div>

        <div className="absolute bottom-8 left-8 z-20 flex items-center gap-3">
          <div className="h-px w-16 bg-white/[0.03] rounded-full overflow-hidden">
            <motion.div className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 rounded-full" style={{ width: barWidth }} />
          </div>
          <span className="text-[9px] font-mono text-gray-700">
            61 hex cells &bull; {BINARY_COUNT} bits &bull; {PARTICLE_COUNT} streams
          </span>
        </div>
      </div>
    </section>
  );
}

function IPadSection() {
  return (
    <section id="command" className="relative bg-[#05070d] overflow-hidden">
      <Glow colors={['rgba(168,85,247,0.04)', 'rgba(79,108,247,0.03)']} />
      <ProductParallax speed={0.04}>
        <div className="relative z-10 px-6 py-36 md:py-48 max-w-6xl mx-auto flex justify-center">
          <IPadDemo />
        </div>
      </ProductParallax>
    </section>
  );
}

function DevicesSection() {
  return (
    <section id="devices" className="relative bg-[#05070d] overflow-hidden">
      <Glow />
      <ProductParallax speed={0.06}>
        <div className="relative z-10 px-6 py-36 md:py-48 max-w-6xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-80px' }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            >
              <IPhoneProDemo />
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-80px' }}
              transition={{ delay: 0.1, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            >
              <AndroidProDemo />
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-80px' }}
              transition={{ delay: 0.2, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            >
              <WindowsLaptopDemo />
            </motion.div>
          </div>
        </div>
      </ProductParallax>
    </section>
  );
}

function FeaturesSection() {
  const features = [
    { title: 'Zero-Trust Architecture', desc: 'Every access request is verified, every transaction authenticated. No implicit trust — ever.', icon: '∅' },
    { title: 'Quantum-Ready Encryption', desc: 'Post-quantum primitives that resist classical and quantum attacks.', icon: '⚡' },
    { title: 'Autonomous Response', desc: 'AI-driven neutralization in milliseconds — no human approval needed.', icon: '⟳' },
    { title: 'Global Mesh Network', desc: '127 PoPs with automatic failover. Security follows you.', icon: '◈' },
    { title: 'Hardware Root of Trust', desc: 'Cryptographic operations anchored in dedicated HSMs. Firmware cannot be tampered.', icon: '⊞' },
    { title: 'Real-Time Forensics', desc: 'Complete audit trail of every event. Sub-millisecond precision. Immutable.', icon: '◉' },
  ];

  return (
    <section id="features" className="relative bg-[#05070d] overflow-hidden">
      <Glow />
      <div className="relative z-10 px-6 py-36 md:py-48 max-w-6xl mx-auto">
        <motion.div
          variants={container}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: '-120px' }}
          className="mb-20 md:mb-28 text-center max-w-3xl mx-auto"
        >
          <motion.p variants={word} className="inline-flex items-center gap-2.5 text-[11px] font-mono tracking-[0.18em] text-indigo-400/50 uppercase mb-5">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400/60 dot-pulse" />
            Platform features
          </motion.p>
          <motion.h2 variants={word} className="text-4xl md:text-6xl lg:text-7xl font-semibold tracking-tight leading-[1.05] mb-6">
            <span className="text-white">Everything you need.</span>
            <br />
            <span className="text-gradient-aurora text-glow-indigo">Nothing you don&apos;t.</span>
          </motion.h2>
          <motion.p variants={word} className="text-base md:text-lg text-gray-400/70 leading-relaxed max-w-lg mx-auto">
            Six core capabilities in one unified platform.
          </motion.p>
        </motion.div>

        <motion.div
          className="grid grid-cols-1 md:grid-cols-3 gap-4"
          variants={container}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: '-60px' }}
        >
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              custom={i}
              variants={scaleIn}
              className="group p-6 md:p-7 rounded-2xl bg-white/[0.015] border border-white/[0.04] hover:bg-white/[0.025] hover:border-indigo-500/10 transition-all duration-500 cursor-default"
            >
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-indigo-500/[0.06] text-sm text-indigo-400/70 mb-4 group-hover:bg-indigo-500/[0.1] group-hover:text-indigo-400 transition-all duration-500">
                {f.icon}
              </span>
              <h3 className="text-sm font-medium text-white/85 mb-2 leading-snug">{f.title}</h3>
              <p className="text-[12px] text-gray-400/80 leading-relaxed">{f.desc}</p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}

function TrustSection() {
  const stats = [
    { value: '99.997%', label: 'Uptime SLA' },
    { value: '<50ms', label: 'Avg Response' },
    { value: '127', label: 'Global PoPs' },
    { value: '10', label: 'Encryption Layers' },
  ];

  const certs = [
    { label: 'AES-256-GCM', desc: 'Encryption' },
    { label: 'SOC 2 Type II', desc: 'Compliance' },
    { label: 'ISO 27001', desc: 'Certified' },
    { label: 'FIPS 140-3', desc: 'Validated' },
    { label: 'Zero-Trust', desc: 'Architecture' },
    { label: 'GDPR', desc: 'Compliant' },
  ];

  return (
    <section id="trust" className="relative bg-[#05070d] overflow-hidden">
      <div className="relative z-10 px-6 py-36 md:py-48 max-w-6xl mx-auto">
        <motion.div
          variants={container}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: '-120px' }}
          className="mb-20 md:mb-28 text-center max-w-3xl mx-auto"
        >
          <motion.p variants={word} className="inline-flex items-center gap-2.5 text-[11px] font-mono tracking-[0.18em] text-indigo-400/50 uppercase mb-5">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400/60 dot-pulse" />
            Trust layer
          </motion.p>
          <motion.h2 variants={word} className="text-4xl md:text-6xl lg:text-7xl font-semibold tracking-tight leading-[1.05] mb-6">
            <span className="text-white">Verifiable</span>
            <br />
            <span className="text-gradient-pearl text-glow-white">foundations.</span>
          </motion.h2>
          <motion.p variants={word} className="text-base md:text-lg text-gray-400/70 leading-relaxed max-w-lg mx-auto">
            Independent certification, published research, and a decade of production security engineering.
          </motion.p>
        </motion.div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-14 max-w-2xl mx-auto">
          {stats.map((s, i) => (
            <motion.div
              key={s.label}
              className="text-center p-6 rounded-2xl bg-white/[0.015] border border-white/[0.04] hover:bg-white/[0.025] hover:border-indigo-500/10 transition-all duration-500"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.15 + i * 0.1, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            >
              <p className="text-xl md:text-2xl font-semibold text-gradient-aurora mb-1">{s.value}</p>
              <p className="text-[9px] font-mono tracking-widest text-gray-500 uppercase">{s.label}</p>
            </motion.div>
          ))}
        </div>

        <motion.div
          className="flex flex-wrap justify-center gap-2"
          variants={container}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true }}
        >
          {certs.map((c, i) => (
            <motion.div key={c.label} variants={scaleIn}
              className="px-4 py-2.5 rounded-xl bg-white/[0.015] border border-white/[0.05] hover:bg-white/[0.025] hover:border-indigo-500/10 transition-all duration-300"
            >
              <p className="text-[11px] font-medium text-white/80">{c.label}</p>
              <p className="text-[8px] text-gray-600 mt-0.5 tracking-wider uppercase">{c.desc}</p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}

function PricingSection() {
  const router = useRouter();
  const tiers = [
    {
      name: 'Starter', price: '$499', period: '/month',
      features: ['10,000 endpoints', 'Real-time monitoring', '7-day retention', 'Email support'],
      cta: 'Get Started',
    },
    {
      name: 'Business', price: '$1,499', period: '/month',
      features: ['100,000 endpoints', 'AI threat prediction', '30-day retention', '24/7 phone support', 'API access'],
      cta: 'Get Started', popular: true,
    },
    {
      name: 'Enterprise', price: 'Custom', period: '',
      features: ['Unlimited endpoints', 'Quantum encryption', 'Unlimited retention', 'Dedicated engineer', 'On-prem deployment', 'SLA guarantee'],
      cta: 'Contact Sales',
    },
  ];

  return (
    <section id="pricing" className="relative bg-[#05070d] overflow-hidden">
      <Glow />
      <div className="relative z-10 px-6 py-36 md:py-48 max-w-6xl mx-auto">
        <motion.div
          variants={container}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: '-120px' }}
          className="mb-20 md:mb-28 text-center max-w-3xl mx-auto"
        >
          <motion.p variants={word} className="inline-flex items-center gap-2.5 text-[11px] font-mono tracking-[0.18em] text-indigo-400/50 uppercase mb-5">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400/60 dot-pulse" />
            Pricing
          </motion.p>
          <motion.h2 variants={word} className="text-4xl md:text-6xl lg:text-7xl font-semibold tracking-tight leading-[1.05] mb-6">
            <span className="text-white">Scales with you.</span>
            <br />
            <span className="text-gradient-aurora text-glow-indigo">Protects everything.</span>
          </motion.h2>
          <motion.p variants={word} className="text-base md:text-lg text-gray-400/70 leading-relaxed max-w-lg mx-auto">
            From startups to nations — uncompromising protection for every organization.
          </motion.p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-5xl mx-auto">
          {tiers.map((t, i) => (
            <motion.div
              key={t.name}
              className={`relative p-7 rounded-2xl border transition-all duration-500 ${
                t.popular
                  ? 'bg-indigo-500/[0.03] border-indigo-500/20 hover:border-indigo-500/30 border-glow'
                  : 'bg-white/[0.015] border-white/[0.04] hover:bg-white/[0.025] hover:border-white/[0.08]'
              }`}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            >
              {t.popular && (
                <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 text-[8px] font-mono text-white/90 tracking-widest shadow-lg shadow-indigo-500/20">
                  Most Popular
                </div>
              )}
              <h3 className="text-sm font-medium text-white/70 mb-1">{t.name}</h3>
              <div className="flex items-baseline gap-1 mb-6">
                <span className="text-2xl font-semibold text-gradient-aurora">{t.price}</span>
                {t.period && <span className="text-[10px] text-gray-500">{t.period}</span>}
              </div>
              <ul className="space-y-2 mb-8">
                {t.features.map((f) => (
                  <li key={f} className="flex items-center gap-2 text-[11px] text-gray-400">
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-indigo-400/50 shrink-0">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    {f}
                  </li>
                ))}
              </ul>
              <button onClick={() => router.push('/auth/register')}
                className={`group w-full py-2.5 rounded-xl text-[11px] font-medium transition-all active:scale-[0.97] ${
                  t.popular
                    ? 'bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-lg shadow-indigo-500/20 hover:shadow-indigo-500/30'
                    : 'bg-white/[0.03] text-gray-300 hover:bg-white/[0.06] border border-white/[0.05]'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 justify-center">
                  {t.cta}
                  <svg className="arrow-forward w-3 h-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 8h10" /><path d="M9 4l4 4-4 4" />
                  </svg>
                </span>
              </button>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

function FinalCTA() {
  const router = useRouter();
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });
  const scale = useTransform(scrollYProgress, [0, 0.4, 0.6, 1], [0.85, 1, 1, 1]);
  const opacity = useTransform(scrollYProgress, [0, 0.2, 0.4], [0.4, 0.8, 1]);
  const springScale = useSpring(scale, { stiffness: 100, damping: 25 });

  return (
    <section ref={sectionRef} className="relative bg-[#03050a] overflow-hidden" style={{ padding: '16rem 1.5rem' }}>
      <motion.div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: 'radial-gradient(circle at 50% 50%, rgba(99,102,241,0.08) 0%, transparent 50%)',
          scale: springScale,
          opacity,
        }}
      />

      <motion.div
        className="relative z-10 max-w-3xl mx-auto text-center"
        variants={container}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true }}
      >
        <motion.p variants={word} className="inline-flex items-center gap-2.5 text-[11px] font-mono tracking-[0.18em] text-indigo-400/40 uppercase mb-6">
          <span className="w-1.5 h-1.5 rounded-full bg-indigo-400/60 dot-pulse" />
          Get started
        </motion.p>
        <motion.h2 variants={word} className="text-5xl md:text-7xl lg:text-8xl font-semibold tracking-tight leading-[1.02] mb-8">
          <span className="text-white">Ready to secure</span>
          <br />
          <span className="gradient-shimmer text-glow-indigo">what matters.</span>
        </motion.h2>
        <motion.p variants={word} className="text-base text-gray-400/60 mb-14 max-w-md mx-auto leading-relaxed">
          Deploy in minutes. No cloud required. The most advanced cyber defense platform ever built.
        </motion.p>
        <motion.div variants={word} className="flex items-center justify-center gap-3">
          <button onClick={() => router.push('/auth/register')}
            className="group relative px-8 py-4 rounded-xl text-sm font-medium overflow-hidden bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-lg shadow-indigo-500/20 active:scale-[0.97] transition-all hover:shadow-indigo-500/30"
          >
            <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/15 to-transparent translate-x-[-100%] group-hover:translate-x-[200%] transition-transform duration-700" />
            <span className="relative flex items-center gap-2">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
              Create Account
              <svg className="arrow-diagonal w-3.5 h-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 13L13 3"/><path d="M5 3h8v8"/></svg>
            </span>
          </button>
          <button onClick={() => router.push('/auth/login')}
            className="group px-8 py-4 rounded-xl text-sm font-medium bg-white/[0.02] border border-white/[0.05] text-gray-400 hover:text-white hover:bg-white/[0.04] hover:border-white/[0.08] active:scale-[0.97] transition-all"
          >
            <span className="inline-flex items-center gap-2">
              Login
              <svg className="arrow-forward w-3.5 h-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8h10"/><path d="M9 4l4 4-4 4"/></svg>
            </span>
          </button>
        </motion.div>
      </motion.div>
    </section>
  );
}

function FooterSection() {
  return (
    <footer className="border-t border-white/[0.02] bg-[#03050a]">
      {/* Tech signature — large SNSX branding */}
      <div className="px-6 py-20 md:py-28">
        <div className="max-w-6xl mx-auto">
          <motion.div
            className="flex flex-col items-center text-center"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          >
            {/* Large SNSX Logo */}
            <motion.div
              className="mb-6 opacity-60 hover:opacity-100 transition-opacity duration-700"
              whileHover={{ scale: 1.02 }}
            >
              <SNSXLogo size={40} />
            </motion.div>

            <motion.p
              className="text-[10px] font-mono tracking-[0.3em] text-gray-600 uppercase mb-10"
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2, duration: 0.6 }}
            >
              SNSX Security Platform
            </motion.p>

            {/* Tech spec grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-10 max-w-2xl mx-auto mb-12">
              {[
                { label: 'Encryption', value: '10-Layer' },
                { label: 'Engine', value: 'Rust Native' },
                { label: 'Architecture', value: 'Zero-Knowledge' },
                { label: 'Response', value: 'AI-Powered' },
              ].map((spec) => (
                <div key={spec.label} className="text-center">
                  <p className="text-[18px] font-semibold text-gradient-aurora">{spec.value}</p>
                  <p className="text-[9px] font-mono tracking-widest text-gray-600 uppercase mt-1">{spec.label}</p>
                </div>
              ))}
            </div>

            {/* Divider */}
            <div className="w-full max-w-xs h-px bg-gradient-to-r from-transparent via-white/[0.04] to-transparent mb-8" />

            {/* Bottom row */}
            <div className="flex flex-col md:flex-row items-center justify-between w-full gap-4 text-[10px] text-gray-600">
              <span>&copy; {new Date().getFullYear()} SNSX. All rights reserved.</span>
              <div className="flex items-center gap-4">
                <span className="hover:text-gray-400 transition-colors cursor-default">Documentation</span>
                <span className="text-gray-700">/</span>
                <span className="hover:text-gray-400 transition-colors cursor-default">Status</span>
                <span className="text-gray-700">/</span>
                <span className="hover:text-gray-400 transition-colors cursor-default">Privacy</span>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </footer>
  );
}

export default function Page() {
  const [mounted, setMounted] = useState(false);
  const [splashDone, setSplashDone] = useState(false);

  useEffect(() => {
    setMounted(true);
    document.body.style.backgroundColor = '#03050a';
    return () => { document.body.style.backgroundColor = ''; };
  }, []);

  const handleSplashComplete = useCallback(() => {
    setSplashDone(true);
  }, []);

  if (!mounted) return <div className="h-screen bg-[#03050a]" />;

  return (
    <>
      {!splashDone && <SplashScreen onComplete={handleSplashComplete} />}
      <AnimatePresence>
        {splashDone && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }}>
            <NavBar />
            <HeroSection />
            <PlatformSection />
            <DemoSegment />
            <NewFeatureSection />
            <SocSection />
            <WatchSection />
            <HelixGenesisSection />
            <AeonSealSection />
            <IPadSection />
            <DevicesSection />
            <MultiDeviceComm />
            <FeaturesSection />
            <TrustSection />
            <PricingSection />
            <FinalCTA />
            <CipherFlowSection />
            <FooterSection />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
