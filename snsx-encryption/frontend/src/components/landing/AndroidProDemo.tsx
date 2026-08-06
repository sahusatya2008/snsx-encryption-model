'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

type Screen = 'home' | 'chat' | 'scanner' | 'monitor';

const apps = [
  { id: 'chat' as Screen, label: 'SecureChat', color: '#4f6cf7', icon: '💬' },
  { id: 'monitor' as Screen, label: 'Monitor', color: '#7c5cfc', icon: '📡' },
  { id: 'scanner' as Screen, label: 'Scanner', color: '#28c840', icon: '📷' },
  { id: null as Screen | null, label: 'Vault', color: '#f97316', icon: '🔐' },
  { id: null as Screen | null, label: 'Share', color: '#ef4444', icon: '📤' },
  { id: null as Screen | null, label: 'Settings', color: '#6b7280', icon: '⚙️' },
];

function HomeScreen({ onOpenApp }: { onOpenApp: (s: Screen) => void }) {
  return (
    <div className="absolute inset-0 flex flex-col bg-gradient-to-b from-[#0b0d15] to-[#080a12]">
      <div className="flex items-center justify-between px-3 h-4">
        <span className="text-[6px] font-medium text-white/60">12:34</span>
        <div className="flex items-center gap-0.5">
          <svg width="10" height="5" viewBox="0 0 14 8" fill="none" stroke="currentColor" strokeWidth="0.8" opacity={0.6}><rect x="0.5" y="1" width="11" height="6" rx="1"/><rect x="12.5" y="2.5" width="1" height="3" rx="0.3"/></svg>
          <svg width="8" height="5" viewBox="0 0 10 8" fill="currentColor" opacity={0.3}><rect x="0" y="2" width="10" height="6" rx="1"/></svg>
        </div>
      </div>
      <div className="px-4 pt-0.5 pb-1">
        <p className="text-base font-semibold text-white/90 tracking-tight">12:34</p>
        <p className="text-[7px] font-mono text-gray-600">SNSX • Secure</p>
      </div>
      <div className="flex-1 grid grid-cols-3 gap-1.5 px-4 py-2 content-start">
        {apps.map((app, i) => (
          <motion.button key={app.label}
            className="flex flex-col items-center gap-0.5 p-2 rounded-xl"
            initial={{opacity:0,y:15}} animate={{opacity:1,y:0}} transition={{delay:0.1+i*0.05}}
            whileHover={{scale:1.05}} whileTap={{scale:0.88}}
            onClick={()=>app.id&&onOpenApp(app.id)}>
            <div className="w-10 h-10 rounded-2xl flex items-center justify-center text-base shadow-lg"
              style={{background:`${app.color}18`,border:`1px solid ${app.color}25`}}>{app.icon}</div>
            <span className="text-[7px] font-medium text-white/60 truncate w-full text-center mt-0.5">{app.label}</span>
          </motion.button>
        ))}
      </div>
      <div className="flex items-center justify-around mx-4 mb-3 p-1 rounded-lg bg-white/[0.03] border border-white/[0.04]">
        {['⬅️','🏠','📋'].map((icon,i)=>(
          <motion.button key={i} className="w-6 h-6 rounded-full flex items-center justify-center text-[7px]"
            style={{background:i===1?'rgba(79,108,247,0.08)':'transparent'}}
            whileHover={{scale:1.1}} whileTap={{scale:0.9}}/>
        ))}
      </div>
      <div className="flex justify-center pb-1"><div className="w-16 h-[3px] rounded-full bg-white/20"/></div>
    </div>
  );
}

function ChatScreen({ onBack }: { onBack: () => void }) {
  const [msgs, setMsgs] = useState([
    {text:'🛡 Quantum-safe tunnel established.',sent:false},
    {text:'Key exchange: Kyber-1024 complete.',sent:false},
    {text:'ACK. Session secure.',sent:true},
  ]);
  useEffect(()=>{
    const int=setInterval(()=>setMsgs(p=>[...p,{
      text:['Ephemeral key rotated.','Mesh route optimized.','No threats.','Ghost protocol engaged.'][Math.floor(Math.random()*4)],
      sent:Math.random()>0.5,
    }].slice(-6)),3000);
    return ()=>clearInterval(int);
  },[]);
  return (
    <div className="absolute inset-0 flex flex-col bg-[#080a12]">
      <div className="flex items-center gap-1.5 px-2 py-1 bg-[#0d0f16] border-b border-white/[0.04]">
        <motion.button onClick={onBack} className="text-[11px] text-[#4f6cf7]" whileTap={{scale:0.9}}>←</motion.button>
        <div className="w-4 h-4 rounded-full bg-[#4f6cf7] flex items-center justify-center text-[4px] text-white font-bold">S</div>
        <div className="flex-1"><p className="text-[7px] font-medium text-white/80">Secure Channel</p><p className="text-[5px] font-mono text-emerald-400">● E2E encrypted</p></div>
      </div>
      <div className="flex-1 p-1.5 space-y-1 overflow-hidden">
        <AnimatePresence>{msgs.map((m,i)=>(
          <motion.div key={i} className={`flex ${m.sent?'justify-end':'justify-start'}`}
            initial={{opacity:0,y:3,x:m.sent?5:-5}} animate={{opacity:1,y:0,x:0}} transition={{duration:0.3}}>
            <div className={`max-w-[85%] p-1 rounded-lg text-[6px] ${m.sent?'rounded-tr-sm':'rounded-tl-sm'}`}
              style={{background:m.sent?'rgba(79,108,247,0.15)':'rgba(255,255,255,0.03)',border:`1px solid ${m.sent?'rgba(79,108,247,0.15)':'rgba(255,255,255,0.04)'}`,color:'rgba(255,255,255,0.85)'}}>{m.text}</div>
          </motion.div>
        ))}</AnimatePresence>
      </div>
      <div className="mx-1.5 mb-1 p-1 rounded-lg bg-[#0d0f16] border border-white/[0.04] flex items-center gap-1">
        <div className="flex-1 text-[6px] text-gray-600 font-mono px-1">Message...</div>
        <div className="w-4 h-4 rounded bg-[#4f6cf7] flex items-center justify-center">
          <svg width="6" height="6" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
        </div>
      </div>
    </div>
  );
}

function ScannerScreen({ onBack }: { onBack: () => void }) {
  const [scanning, setScanning]=useState(false);
  const [found, setFound]=useState<{name:string;sev:string}[]>([]);
  const results=[
    {name:'Open port 8443',sev:'low'},{name:'Weak TLS cipher',sev:'medium'},
    {name:'CVE-2026-1283',sev:'high'},{name:'CORS misconfig',sev:'low'},
    {name:'Backup exposed',sev:'critical'},
  ];
  const sevColor:(s:string)=>string = s=>s==='critical'?'#ef4444':s==='high'?'#f97316':s==='medium'?'#eab308':'#6b7280';
  return (
    <div className="absolute inset-0 flex flex-col bg-[#080a12]">
      <div className="flex items-center gap-1.5 px-2 py-1 bg-[#0d0f16] border-b border-white/[0.04]">
        <motion.button onClick={onBack} className="text-[11px] text-[#4f6cf7]" whileTap={{scale:0.9}}>←</motion.button>
        <span className="flex-1 text-[7px] font-medium text-white/70 text-center mr-4">Scanner</span>
      </div>
      <div className="flex-1 flex flex-col items-center justify-center px-3">
        <div className="relative w-28 h-28 rounded-lg bg-black/30 border border-white/[0.04] mb-2 overflow-hidden">
          <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100">
            <defs><pattern id="andGrid" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M8 0 L0 0 0 8" fill="none" stroke="rgba(255,255,255,0.02)" strokeWidth="0.3"/></pattern></defs>
            <rect width="100" height="100" fill="url(#andGrid)"/>
          </svg>
          {scanning&&<motion.div className="absolute left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#4f6cf7] to-transparent"
            animate={{top:['0%','100%','0%']}} transition={{duration:2,repeat:Infinity,ease:'linear'}}/>}
          {found.map((_,i)=><motion.div key={i} className="absolute w-1.5 h-1.5 rounded-full"
            style={{left:`${15+Math.random()*70}%`,top:`${15+Math.random()*70}%`,background:sevColor(found[i].sev),boxShadow:`0 0 4px ${sevColor(found[i].sev)}80`}}
            initial={{scale:0}} animate={{scale:[0,1.5,1]}} transition={{duration:0.3}}/>)}
        </div>
        <motion.button className="px-4 py-1 rounded-lg text-[7px] font-mono font-medium mb-2"
          style={{background:scanning?'rgba(255,255,255,0.04)':'linear-gradient(135deg,#4f6cf7,#7c5cfc)',color:scanning?'rgba(255,255,255,0.3)':'#fff'}}
          whileHover={!scanning?{scale:1.02}:{}} whileTap={!scanning?{scale:0.98}:{}}
          onClick={()=>{if(scanning)return;setScanning(true);setFound([]);results.forEach((r,i)=>setTimeout(()=>setFound(p=>[...p,r]),300+i*500));setTimeout(()=>setScanning(false),300+results.length*500);}}>
          {scanning?'⟳ Scanning...':'▶ Scan'}
        </motion.button>
        <div className="w-full space-y-0.5 max-h-24 overflow-y-auto">
          <AnimatePresence>{found.map((r,i)=>(
            <motion.div key={i} className="flex items-center gap-1.5 p-0.5 rounded"
              style={{background:`${sevColor(r.sev)}08`,border:`1px solid ${sevColor(r.sev)}12`}}
              initial={{opacity:0,x:-5}} animate={{opacity:1,x:0}} transition={{duration:0.3}}>
              <span className="w-1 h-1 rounded-full" style={{background:sevColor(r.sev)}}/>
              <span className="text-[5px] font-medium" style={{color:sevColor(r.sev)}}>{r.sev.toUpperCase()}</span>
              <span className="text-[5px] text-white/60 truncate flex-1">{r.name}</span>
            </motion.div>
          ))}</AnimatePresence>
          {!scanning&&found.length===results.length&&<motion.div className="text-center text-[6px] font-mono text-emerald-400 pt-0.5" initial={{opacity:0}} animate={{opacity:1}}>✓ Complete</motion.div>}
        </div>
      </div>
    </div>
  );
}

function MonitorScreen({ onBack }: { onBack: () => void }) {
  const [events, setEvents]=useState<{text:string;color:string}[]>([]);
  useEffect(()=>{
    const int=setInterval(()=>setEvents(p=>[...p,{
      text:['DDoS mitigated — 1.2M pps dropped','Ransomware variant blocked','Port scan 185.220.101.x','Auto-patch CVE-2026-4412','TLS handshake 3ms'][Math.floor(Math.random()*5)],
      color:['#28c840','#ef4444','#f97316','#4f6cf7','#28c840'][Math.floor(Math.random()*5)],
    }].slice(-6)),2000);
    return ()=>clearInterval(int);
  },[]);
  return (
    <div className="absolute inset-0 flex flex-col bg-[#080a12]">
      <div className="flex items-center gap-1.5 px-2 py-1 bg-[#0d0f16] border-b border-white/[0.04]">
        <motion.button onClick={onBack} className="text-[11px] text-[#4f6cf7]" whileTap={{scale:0.9}}>←</motion.button>
        <span className="flex-1 text-[7px] font-medium text-white/70 text-center mr-4">Monitor</span>
        <span className="w-1 h-1 rounded-full bg-emerald-400 animate-pulse"/>
      </div>
      <div className="grid grid-cols-3 gap-1 p-1.5">
        {[{label:'Blocked',value:'142',color:'#28c840'},{label:'Active',value:'3',color:'#f97316'},{label:'Critical',value:'1',color:'#ef4444'}].map((m,i)=>(
          <div key={i} className="p-1 rounded-md text-center" style={{background:`${m.color}08`,border:`1px solid ${m.color}15`}}>
            <p className="text-[9px] font-bold" style={{color:m.color}}>{m.value}</p>
            <p className="text-[5px] font-mono text-gray-600">{m.label}</p>
          </div>
        ))}
      </div>
      <div className="px-1.5"><div className="flex items-end gap-[1px] h-10 mb-1">
        {Array.from({length:16}).map((_,i)=>{
          const h=20+Math.sin(i*0.8+Date.now()*0.001)*30+Math.random()*15;
          return <motion.div key={i} className="flex-1 rounded-t-sm" animate={{height:`${h}%`,opacity:h>50?1:0.4}} transition={{duration:0.5}}
            style={{background:h>50?'linear-gradient(to top,#ef4444,#f97316)':'linear-gradient(to top,rgba(79,108,247,0.3),rgba(79,108,247,0.6))'}}/>;
        })}
      </div></div>
      <div className="flex-1 px-1.5 space-y-0.5 overflow-hidden">
        <AnimatePresence>{events.map((ev,i)=>(
          <motion.div key={i} className="flex items-center gap-1 p-0.5"
            initial={{opacity:0,x:-5}} animate={{opacity:1,x:0}} exit={{opacity:0}}>
            <span className="w-1 h-1 rounded-full" style={{background:ev.color}}/>
            <span className="text-[5px] font-mono truncate" style={{color:'rgba(255,255,255,0.6)'}}>{ev.text}</span>
          </motion.div>
        ))}</AnimatePresence>
      </div>
      <div className="mx-1.5 mb-1 py-0.5 rounded-md text-center text-[5px] font-mono text-emerald-400 bg-[rgba(40,200,64,0.05)] border border-[rgba(40,200,64,0.1)]">🛡 SNSX protecting</div>
    </div>
  );
}

export default function AndroidProDemo() {
  const [screen, setScreen]=useState<Screen>('home');
  return (
    <motion.div className="flex flex-col items-center"
      initial={{opacity:0}} whileInView={{opacity:1}} viewport={{once:true}} transition={{duration:0.6}}>
      <motion.div className="text-center mb-6"
        initial={{opacity:0,y:20}} whileInView={{opacity:1,y:0}} viewport={{once:true}} transition={{duration:0.6}}>
        <span className="inline-block text-[11px] font-mono tracking-[0.15em] text-[#4f6cf7] mb-2 uppercase">Android</span>
        <h3 className="text-lg md:text-2xl font-semibold text-white tracking-tight">Android. <span className="bg-gradient-to-r from-[#4f6cf7] to-[#7c5cfc] bg-clip-text text-transparent">Secured.</span></h3>
        <p className="text-[11px] text-gray-500 mt-1">Threat scanning, monitoring, encrypted chat.</p>
      </motion.div>
      <div className="relative" style={{width:180,height:380,perspective:1000}}>
        <motion.div className="absolute inset-0 rounded-[30px] overflow-hidden"
          style={{
            background:'linear-gradient(145deg,#333,#1c1c1c)',
            border:'2px solid #383838',
            boxShadow:'0 0 0 1px rgba(255,255,255,0.03), 0 25px 60px rgba(0,0,0,0.6), inset 0 0 2px rgba(255,255,255,0.04)',
          }}
          initial={{rotateY:8,rotateX:-3}} whileInView={{rotateY:0,rotateX:0}} viewport={{once:true}}
          transition={{duration:1.2,delay:0.4,ease:[0.25,0.46,0.45,0.94]}}>
          <div className="absolute inset-[5px] rounded-[25px] overflow-hidden bg-[#080a12]">
            <AnimatePresence mode="wait">
              <motion.div key={screen} className="absolute inset-0"
                initial={{opacity:0,scale:0.95}} animate={{opacity:1,scale:1}} exit={{opacity:0,scale:1.05}} transition={{duration:0.25}}>
                {screen==='home'?<HomeScreen onOpenApp={setScreen}/>:
                 screen==='chat'?<ChatScreen onBack={()=>setScreen('home')}/>:
                 screen==='scanner'?<ScannerScreen onBack={()=>setScreen('home')}/>:
                 <MonitorScreen onBack={()=>setScreen('home')}/>}
              </motion.div>
            </AnimatePresence>
            <div className="absolute top-[3px] left-1/2 -translate-x-1/2 z-20 w-2 h-2 rounded-full bg-[#1a1a1a] border border-[#333]"/>
          </div>
          <div className="absolute -right-[2px] top-[50px] w-[2px] h-10 rounded-r-sm bg-[#333]"/>
          <div className="absolute -right-[2px] top-[75px] w-[2px] h-20 rounded-r-sm bg-[#333]"/>
          <div className="absolute -left-[2px] top-[70px] w-[2px] h-16 rounded-l-sm bg-[#333]"/>
          <div className="absolute top-0 left-0 right-0 h-1/4 rounded-t-[30px] pointer-events-none bg-gradient-to-b from-white/[0.03] to-transparent"/>
        </motion.div>
      </div>
      <motion.div className="flex flex-wrap items-center justify-center gap-2 mt-4"
        initial={{opacity:0,y:10}} whileInView={{opacity:1,y:0}} viewport={{once:true}} transition={{delay:0.8,duration:0.5}}>
        {['Biometric','Threat Scan','Zero-Trust'].map((b,i)=>(
          <div key={i} className="px-2 py-0.5 rounded-md text-[7px] font-mono"
            style={{background:'rgba(79,108,247,0.06)',border:'1px solid rgba(79,108,247,0.12)',color:'rgba(255,255,255,0.6)'}}>{b}</div>
        ))}
      </motion.div>
    </motion.div>
  );
}
