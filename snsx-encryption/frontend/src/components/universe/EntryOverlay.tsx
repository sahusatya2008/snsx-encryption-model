'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export default function EntryOverlay({ onComplete }: { onComplete: () => void }) {
  const [phase, setPhase] = useState<'black' | 'pulse' | 'done'>('black');

  useEffect(() => {
    const t1 = setTimeout(() => setPhase('pulse'), 400);
    const t2 = setTimeout(() => {
      setPhase('done');
      onComplete();
    }, 1600);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [onComplete]);

  return (
    <AnimatePresence>
      {phase !== 'done' && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-center justify-center"
          style={{ background: '#000' }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.8, ease: 'easeInOut' }}
        >
          {phase === 'pulse' && (
            <motion.div
              className="absolute rounded-full"
              initial={{ width: 0, height: 0, opacity: 1 }}
              animate={{
                width: '250vw',
                height: '250vw',
                opacity: 0,
              }}
              transition={{
                duration: 1.2,
                ease: [0.0, 0.5, 0.3, 1.0],
              }}
              style={{
                background: 'radial-gradient(circle, rgba(255,255,255,0.15) 0%, rgba(255,255,255,0.04) 30%, transparent 70%)',
                transform: 'translate(-50%, -50%)',
                top: '50%',
                left: '50%',
              }}
            />
          )}

          {/* Subtle ring ripple */}
          {phase === 'pulse' && (
            <>
              <motion.div
                className="absolute rounded-full border border-white/[0.03]"
                initial={{ width: 0, height: 0, opacity: 0 }}
                animate={{ width: '180vw', height: '180vw', opacity: [0, 0.4, 0] }}
                transition={{ duration: 1.4, ease: 'easeOut', delay: 0.1 }}
                style={{ top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }}
              />
              <motion.div
                className="absolute rounded-full border border-white/[0.015]"
                initial={{ width: 0, height: 0, opacity: 0 }}
                animate={{ width: '220vw', height: '220vw', opacity: [0, 0.2, 0] }}
                transition={{ duration: 1.8, ease: 'easeOut', delay: 0.3 }}
                style={{ top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }}
              />
            </>
          )}

          {/* Center flash */}
          {phase === 'pulse' && (
            <motion.div
              className="absolute rounded-full bg-white"
              initial={{ width: 2, height: 2, opacity: 1, boxShadow: '0 0 0px rgba(255,255,255,0)' }}
              animate={{
                width: [2, 60, 0],
                height: [2, 60, 0],
                opacity: [1, 0.6, 0],
                boxShadow: ['0 0 0px rgba(255,255,255,0)', '0 0 80px rgba(255,255,255,0.3)', '0 0 0px rgba(255,255,255,0)'],
              }}
              transition={{ duration: 0.8, ease: 'easeOut', delay: 0.05 }}
            />
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
