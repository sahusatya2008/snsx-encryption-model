'use client';

import { useRef, useState, useEffect, useCallback, Suspense } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { motion, AnimatePresence } from 'framer-motion';
import * as THREE from 'three';
import { useRouter } from 'next/navigation';
import EntryOverlay from './EntryOverlay';
import EntryParticles from './EntryParticles';
import SecurityCore from './SecurityCore';
import DataOcean from './DataOcean';

function CursorTracker({ cursorRef }: { cursorRef: React.MutableRefObject<THREE.Vector3> }) {
  const { pointer, camera } = useThree();
  const target = useRef(new THREE.Vector3());

  useFrame(() => {
    const vec = new THREE.Vector3(pointer.x, pointer.y, 0.5);
    vec.unproject(camera);
    const dir = vec.sub(camera.position).normalize();
    const dist = -camera.position.z / dir.z;
    const pt = camera.position.clone().add(dir.multiplyScalar(dist));
    target.current.lerp(pt, 0.06);
    cursorRef.current.copy(target.current);
  });

  return null;
}

function HeroScene({ entryDone }: { entryDone: boolean }) {
  const { camera } = useThree();
  const [particleReveal, setParticleReveal] = useState(0);
  const cursorRef = useRef(new THREE.Vector3());

  useEffect(() => {
    camera.position.set(0, 0, -10);
    camera.lookAt(0, 0, 5);
  }, [camera]);

  useEffect(() => {
    let frame: number;
    let start = performance.now();
    const animate = () => {
      const t = (performance.now() - start) / 1000;
      setParticleReveal(Math.min(t / 5, 1));
      if (t < 6) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, []);

  useFrame((state) => {
    camera.position.y = Math.sin(state.clock.elapsedTime * 0.05) * 0.15;
    camera.lookAt(0, camera.position.y * 0.3, 5);
  });

  const showEntry = particleReveal < 0.9 && !entryDone;

  return (
    <>
      <CursorTracker cursorRef={cursorRef} />
      <ambientLight intensity={0.2} />
      <pointLight position={[0, 5, -5]} intensity={0.5} color="#4f6cf7" />
      <pointLight position={[-5, -3, 5]} intensity={0.3} color="#7c5cfc" />
      <pointLight position={[5, 2, -3]} intensity={0.2} color="#4f6cf7" />
      <fog attach="fog" args={['#000000', 35, 80]} />
      <color attach="background" args={['#000000']} />

      {showEntry && <EntryParticles reveal={particleReveal} />}

      <SecurityCore />
      <DataOcean cursorRef={cursorRef} />
    </>
  );
}

function HeroContent({ visible }: { visible: boolean }) {
  const router = useRouter();

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="absolute inset-0 z-20 flex flex-col items-center justify-center pointer-events-none"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.2, ease: 'easeInOut', delay: 0.3 }}
        >
          <motion.div
            className="text-center max-w-3xl px-6"
            initial={{ y: 30 }}
            animate={{ y: 0 }}
            transition={{ duration: 1, delay: 0.6, ease: [0.25, 0.46, 0.45, 0.94] }}
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.03] border border-white/[0.05] mb-8">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span className="text-[11px] font-mono text-gray-500 tracking-wide">Enterprise security platform</span>
            </div>

            <h1 className="text-4xl md:text-6xl lg:text-7xl font-semibold tracking-tight leading-[1.08] mb-6">
              <span className="text-white/90">Security that thinks</span>
              <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#4f6cf7] via-[#7c5cfc] to-[#4f6cf7]">
                before attackers do.
              </span>
            </h1>

            <p className="text-base md:text-lg text-gray-400 max-w-xl mx-auto mb-10 leading-relaxed font-[350]">
              Autonomous threat detection, zero-trust architecture, and quantum-ready encryption — engineered for organizations that cannot afford compromise.
            </p>

            <div className="flex items-center justify-center gap-4 pointer-events-auto">
              <button onClick={() => router.push('/auth/register')}
                className="group relative px-6 py-3 rounded-xl text-sm font-medium overflow-hidden transition-all duration-200 active:scale-[0.97]"
                style={{ background: 'linear-gradient(135deg, #4f6cf7, #7c5cfc)', boxShadow: '0 4px 15px rgba(79,108,247,0.2), 0 0 0 1px rgba(79,108,247,0.15)' }}>
                <span className="absolute inset-0 rounded-xl bg-gradient-to-r from-transparent via-white/[0.06] to-transparent translate-x-[-100%] group-hover:translate-x-[200%] transition-transform duration-700" />
                <span className="relative z-10 flex items-center gap-2 text-white">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                  Get Started
                </span>
              </button>

              <button onClick={() => router.push('/auth/login')}
                className="group relative px-6 py-3 rounded-xl text-sm font-medium transition-all duration-200 active:scale-[0.97] pointer-events-auto"
                style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.7)' }}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.06)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)'; e.currentTarget.style.color = '#fff'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.03)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.06)'; e.currentTarget.style.color = 'rgba(255,255,255,0.7)'; }}>
                Login
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function CyberUniverse() {
  const [entryDone, setEntryDone] = useState(false);
  const [showUI, setShowUI] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (entryDone) setTimeout(() => setShowUI(true), 400);
  }, [entryDone]);

  const handleEntryComplete = useCallback(() => setEntryDone(true), []);

  if (!mounted) return null;

  return (
    <div className="absolute inset-0">
      <EntryOverlay onComplete={handleEntryComplete} />

      <Canvas
        gl={{ antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false, depth: true }}
        camera={{ position: [0, 0, -10], fov: 60, near: 0.1, far: 100 }}
        dpr={[1, 2]}
        style={{ width: '100%', height: '100%' }}
      >
        <Suspense fallback={null}>
          <HeroScene entryDone={entryDone} />
        </Suspense>
      </Canvas>

      <HeroContent visible={showUI} />
    </div>
  );
}
