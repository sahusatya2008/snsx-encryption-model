'use client';

import { motion } from 'framer-motion';
import { useRef, useState, useEffect } from 'react';

export default function SectionHeader({
  eyeline,
  title,
  desc,
}: {
  eyeline: string;
  title: string;
  desc: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const o = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { setInView(true); o.disconnect(); } },
      { threshold: 0.1 }
    );
    o.observe(el);
    return () => o.disconnect();
  }, []);

  return (
    <motion.div
      ref={ref}
      className="max-w-4xl mx-auto text-center mb-16"
      initial={{ opacity: 0, y: 30 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
    >
      <motion.div
        className="inline-flex items-center gap-2.5 text-[11px] font-mono tracking-[0.12em] text-indigo-400/70 uppercase mb-6"
        initial={{ opacity: 0, y: 8 }}
        animate={inView ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.5 }}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-indigo-400/60 dot-pulse" />
        {eyeline}
      </motion.div>
      <h2
        className="text-3xl md:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.08] mb-5"
        dangerouslySetInnerHTML={{ __html: title }}
      />
      <p className="text-base md:text-lg text-gray-400/70 leading-relaxed max-w-xl mx-auto">
        {desc}
      </p>
    </motion.div>
  );
}
