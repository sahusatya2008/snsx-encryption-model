'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

type Screen = 'home' | 'chat' | 'vault' | 'share';

const apps = [
  { id: 'chat' as Screen, label: 'SecureChat', color: '#4f6cf7', icon: '💬' },
  { id: 'vault' as Screen, label: 'Vault', color: '#7c5cfc', icon: '🔐' },
  { id: 'share' as Screen, label: 'AirShare', color: '#28c840', icon: '📤' },
  { id: null as Screen | null, label: 'Scanner', color: '#f97316', icon: '📷' },
  { id: null as Screen | null, label: 'Monitor', color: '#ef4444', icon: '📡' },
  { id: null as Screen | null, label: 'Settings', color: '#6b7280', icon: '⚙️' },
];

function StatusBar() {
  return (
    <div className="flex items-center justify-between px-6 h-5 text-[7px] font-semibold text-white/70">
      <span>9:41</span>
      <div className="flex items-center gap-1">
        <svg width="12" height="8" viewBox="0 0 18 12" fill="none" stroke="currentColor" strokeWidth="1"><rect x="0.5" y="1.5" width="15" height="9" rx="1.5"/><rect x="16" y="4" width="1.5" height="4" rx="0.3"/></svg>
        <svg width="12" height="8" viewBox="0 0 20 12" fill="none" opacity={0.6}>
          <rect x="0.5" y="1.5" width="18" height="9" rx="1.5" fill="currentColor" opacity="0.2"/>
          <rect x="1.5" y="2.5" width="4" height="7" rx="0.5" fill="currentColor"/>
          <rect x="6.5" y="2.5" width="3" height="7" rx="0.5" fill="currentColor" opacity="0.5"/>
          <rect x="10.5" y="2.5" width="3" height="7" rx="0.5" fill="currentColor" opacity="0.3"/>
        </svg>
      </div>
    </div>
  );
}

function HomeScreen({ onOpenApp }: { onOpenApp: (s: Screen) => void }) {
  const [time, setTime] = useState('9:41');
  useEffect(() => {
    const int = setInterval(() => {
      const d = new Date();
      setTime(`${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`);
    }, 10000);
    return () => clearInterval(int);
  }, []);
  return (
    <div className="absolute inset-0 flex flex-col bg-gradient-to-b from-[#0d0f16] to-[#080a12]">
      <StatusBar />
      <div className="px-4 pt-1.5 pb-0.5">
        <p className="text-lg font-semibold text-white/90 tracking-tight">{time}</p>
        <p className="text-[7px] font-mono text-gray-600">SNSX Sovereign Platform</p>
      </div>
      <div className="flex-1 grid grid-cols-3 gap-1.5 px-4 py-2 content-start">
        {apps.map((app, i) => (
          <motion.button key={app.label}
            className="flex flex-col items-center gap-0.5 p-2 rounded-xl"
            initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.05 }}
            whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.88 }}
            onClick={() => app.id && onOpenApp(app.id)}>
            <div className="w-10 h-10 rounded-2xl flex items-center justify-center text-base shadow-lg"
              style={{ background: `${app.color}18`, border: `1px solid ${app.color}25`, boxShadow: `0 4px 12px ${app.color}10` }}>
              {app.icon}
            </div>
            <span className="text-[7px] font-medium text-white/60 truncate w-full text-center mt-0.5">{app.label}</span>
          </motion.button>
        ))}
      </div>
      <div className="mx-4 mb-4 p-1.5 rounded-2xl flex items-center justify-around bg-white/[0.03] border border-white/[0.04] backdrop-blur-md">
        {['💬', '🔐', '📤'].map((icon, i) => (
          <motion.button key={i} className="w-8 h-8 rounded-xl flex items-center justify-center"
            style={{ background: i === 0 ? 'rgba(79,108,247,0.1)' : 'transparent' }}
            whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}
            onClick={() => onOpenApp(i === 0 ? 'chat' : i === 1 ? 'vault' : 'share')}>
            <span className="text-xs">{icon}</span>
          </motion.button>
        ))}
      </div>
      <div className="flex justify-center pb-1"><div className="w-20 h-1 rounded-full bg-white/20"/></div>
    </div>
  );
}

function ChatScreen({ onBack }: { onBack: () => void }) {
  const [msgs, setMsgs] = useState([
    { text: 'Session established. All channels E2EE.', sent: false },
    { text: 'Quantum-safe key exchange complete.', sent: true },
    { text: 'Forward secrecy active — ephemeral key rotated.', sent: false },
  ]);
  useEffect(() => {
    const int = setInterval(() => setMsgs(p => [...p, {
      text: ['🛡 No threats.', 'Key refresh OK.', 'Mesh route optimized.', 'Ghost protocol active.'][Math.floor(Math.random()*4)],
      sent: Math.random() > 0.4,
    }].slice(-6)), 3000);
    return () => clearInterval(int);
  }, []);
  return (
    <div className="absolute inset-0 flex flex-col bg-[#080a12]">
      <div className="flex items-center gap-2 px-2 py-1 bg-[#0d0f16] border-b border-white/[0.04]">
        <motion.button onClick={onBack} className="text-[11px] text-[#4f6cf7]" whileTap={{scale:0.9}}>←</motion.button>
        <div className="w-5 h-5 rounded-full bg-[#4f6cf7] flex items-center justify-center text-[6px] text-white font-bold">S</div>
        <div className="flex-1"><p className="text-[8px] font-medium text-white/80">Secure Channel</p><p className="text-[6px] font-mono text-emerald-400">● E2E encrypted</p></div>
      </div>
      <div className="flex-1 p-2 overflow-hidden space-y-1.5">
        <AnimatePresence>{msgs.map((m,i)=>(
          <motion.div key={i} className={`flex ${m.sent?'justify-end':'justify-start'}`}
            initial={{opacity:0,y:5,x:m.sent?10:-10}} animate={{opacity:1,y:0,x:0}} transition={{duration:0.3}}>
            <div className={`max-w-[85%] p-1.5 rounded-lg text-[7px] ${m.sent?'rounded-tr-sm':'rounded-tl-sm'}`}
              style={{background:m.sent?'rgba(79,108,247,0.15)':'rgba(255,255,255,0.03)',border:`1px solid ${m.sent?'rgba(79,108,247,0.15)':'rgba(255,255,255,0.04)'}`,color:'rgba(255,255,255,0.85)'}}>{m.text}</div>
          </motion.div>
        ))}</AnimatePresence>
      </div>
      <div className="mx-2 mb-2 p-1.5 rounded-xl bg-[#0d0f16] border border-white/[0.04] flex items-center gap-1">
        <div className="flex-1 text-[7px] text-gray-600 font-mono px-1">Message...</div>
        <div className="w-5 h-5 rounded-lg bg-[#4f6cf7] flex items-center justify-center">
          <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
        </div>
      </div>
    </div>
  );
}

function VaultScreen({ onBack }: { onBack: () => void }) {
  const [unlocked, setUnlocked] = useState(false);
  const items = [
    { name: 'Passwords', count: '24 items', icon: '🔑', color: '#4f6cfv' },
    { name: 'Documents', count: '12 files', icon: '📄', color: '#7c5cfc' },
    { name: 'Cards', count: '6 cards', icon: '💳', color: '#28c840' },
  ];
  return (
    <div className="absolute inset-0 flex flex-col bg-[#080a12]">
      <div className="flex items-center gap-2 px-2 py-1 bg-[#0d0f16] border-b border-white/[0.04]">
        <motion.button onClick={onBack} className="text-[11px] text-[#4f6cf7]" whileTap={{scale:0.9}}>←</motion.button>
        <span className="flex-1 text-[9px] font-medium text-white/70 text-center mr-6">Vault</span>
      </div>
      <div className="flex-1 flex flex-col items-center justify-center px-4">
        {!unlocked ? (
          <motion.div initial={{opacity:0}} animate={{opacity:1}} className="flex flex-col items-center">
            <motion.div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-3 cursor-pointer"
              style={{background:'rgba(124,92,252,0.1)',border:'1px solid rgba(124,92,252,0.2)'}}
              whileHover={{scale:1.05}} whileTap={{scale:0.95}} onClick={()=>setUnlocked(true)}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#7c5cfc" strokeWidth="1.5"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>
            </motion.div>
            <p className="text-[9px] font-medium text-white/70 mb-4">Tap to unlock with Face ID</p>
          </motion.div>
        ) : (
          <motion.div className="w-full space-y-2" initial={{opacity:0}} animate={{opacity:1}}>
            {items.map((item,i)=>(
              <motion.div key={item.name} className="flex items-center gap-2.5 p-2 rounded-lg"
                style={{background:`${item.color}08`,border:`1px solid ${item.color}15`}}
                initial={{opacity:0,x:-10}} animate={{opacity:1,x:0}} transition={{delay:i*0.08}}>
                <span className="text-sm">{item.icon}</span>
                <div><p className="text-[8px] font-medium text-white/80">{item.name}</p><p className="text-[6px] font-mono text-gray-600">{item.count}</p></div>
                <div className="flex-1"/>
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>
    </div>
  );
}

function ShareScreen({ onBack }: { onBack: () => void }) {
  const [shared, setShared] = useState(false);
  return (
    <div className="absolute inset-0 flex flex-col bg-[#080a12]">
      <div className="flex items-center gap-2 px-2 py-1 bg-[#0d0f16] border-b border-white/[0.04]">
        <motion.button onClick={onBack} className="text-[11px] text-[#4f6cf7]" whileTap={{scale:0.9}}>←</motion.button>
        <span className="flex-1 text-[9px] font-medium text-white/70 text-center mr-6">AirShare</span>
      </div>
      <div className="flex-1 flex flex-col items-center justify-center px-4">
        <motion.div className="w-20 h-20 rounded-xl bg-white flex items-center justify-center mb-3"
          animate={shared?{rotateY:180}:{}} transition={{duration:0.6}}>
          <div className="grid grid-cols-4 gap-[1px]">
            {Array.from({length:16}).map((_,i)=><div key={i} className={`w-2 h-2 rounded-[1px] ${Math.random()>0.4?'bg-black':'bg-white'}`}/>)}
          </div>
        </motion.div>
        <p className="text-[9px] font-medium text-white/70 mb-1">One-Time Secure Share</p>
        <p className="text-[7px] font-mono text-gray-600 text-center mb-4">{shared?'✓ File transmitted. Link expires after access.':'Scan to receive. Zero-knowledge.'}</p>
        <motion.button className="px-5 py-1.5 rounded-lg text-[8px] font-mono font-medium"
          style={{background:shared?'rgba(40,200,64,0.1)':'linear-gradient(135deg,#4f6cf7,#7c5cfc)',color:shared?'#28c840':'#fff'}}
          whileHover={{scale:1.02}} whileTap={{scale:0.98}} onClick={()=>setShared(true)}>
          {shared?'✓ Transmitted':'Generate QR'}
        </motion.button>
      </div>
    </div>
  );
}

export default function iPhoneProDemo() {
  const [screen, setScreen] = useState<Screen|'home'>('home');

  return (
    <motion.div className="flex flex-col items-center"
      initial={{opacity:0}} whileInView={{opacity:1}} viewport={{once:true}} transition={{duration:0.6}}>
      <motion.div className="text-center mb-6"
        initial={{opacity:0,y:20}} whileInView={{opacity:1,y:0}} viewport={{once:true}} transition={{duration:0.6}}>
        <span className="inline-block text-[11px] font-mono tracking-[0.15em] text-[#4f6cf7] mb-2 uppercase">iOS</span>
        <h3 className="text-lg md:text-2xl font-semibold text-white tracking-tight">iPhone. <span className="bg-gradient-to-r from-[#4f6cf7] to-[#7c5cfc] bg-clip-text text-transparent">Fortified.</span></h3>
        <p className="text-[11px] text-gray-500 mt-1">Secure messaging, vault, and one-time sharing.</p>
      </motion.div>
      <div className="relative" style={{width:220,height:456}}>
        <motion.div className="absolute inset-0 rounded-[40px] overflow-hidden"
          style={{
            background:'linear-gradient(145deg, #3a3a3e, #1c1c1e)',
            border:'2px solid #2c2c2e',
            boxShadow:'0 0 0 1px rgba(255,255,255,0.05), 0 25px 70px rgba(0,0,0,0.6), 0 0 40px rgba(79,108,247,0.03), inset 0 0 1px rgba(255,255,255,0.08)',
          }}
          initial={{rotateY:-8,rotateX:4}} whileInView={{rotateY:0,rotateX:0}} viewport={{once:true}}
          transition={{duration:1.2,delay:0.4,ease:[0.25,0.46,0.45,0.94]}}>
          <div className="absolute inset-[6px] rounded-[34px] overflow-hidden bg-[#080a12]">
            <AnimatePresence mode="wait">
              <motion.div key={screen} className="absolute inset-0"
                initial={{opacity:0,scale:0.95}} animate={{opacity:1,scale:1}} exit={{opacity:0,scale:1.05}} transition={{duration:0.3}}>
                {screen==='home'?<HomeScreen onOpenApp={setScreen} />:
                 screen==='chat'?<ChatScreen onBack={()=>setScreen('home')} />:
                 screen==='vault'?<VaultScreen onBack={()=>setScreen('home')} />:
                 <ShareScreen onBack={()=>setScreen('home')} />}
              </motion.div>
            </AnimatePresence>
            <div className="absolute top-[5px] left-1/2 -translate-x-1/2 z-20 w-32 h-[18px] rounded-full bg-[#0d0f16] border border-white/[0.05] shadow-inner">
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-[#4f6cf7]">
                <motion.div className="absolute inset-0 rounded-full bg-[#4f6cf7]"
                  animate={{opacity:[0,0.8,0]}} transition={{duration:2,repeat:Infinity}}/>
              </div>
            </div>
          </div>
          <div className="absolute -right-[2px] top-[60px] w-[2px] h-14 rounded-r-sm bg-[#3a3a3e]"/>
          <div className="absolute -right-[2px] top-[92px] w-[2px] h-28 rounded-r-sm bg-[#3a3a3e]"/>
          <div className="absolute -left-[2px] top-[100px] w-[2px] h-16 rounded-l-sm bg-[#3a3a3e]"/>
          <div className="absolute -left-[2px] top-[130px] w-[2px] h-16 rounded-l-sm bg-[#3a3a3e]"/>
          <div className="absolute top-0 left-0 right-0 h-1/3 rounded-t-[40px] pointer-events-none bg-gradient-to-b from-white/[0.04] to-transparent"/>
        </motion.div>
      </div>
      <motion.div className="flex flex-wrap items-center justify-center gap-2 mt-4"
        initial={{opacity:0,y:10}} whileInView={{opacity:1,y:0}} viewport={{once:true}} transition={{delay:0.8,duration:0.5}}>
        {['Face ID','E2EE','Zero-Knowledge'].map((b,i)=>(
          <div key={i} className="px-2 py-0.5 rounded-md text-[7px] font-mono"
            style={{background:'rgba(79,108,247,0.06)',border:'1px solid rgba(79,108,247,0.12)',color:'rgba(255,255,255,0.6)'}}>{b}</div>
        ))}
      </motion.div>
    </motion.div>
  );
}
