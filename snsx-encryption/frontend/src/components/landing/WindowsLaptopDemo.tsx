'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const tabs = [
  { id: 'vault', label: 'Secure Vault' },
  { id: 'mesh', label: 'Mesh Network' },
  { id: 'terminal', label: 'CLI Terminal' },
];

function SecureVaultTab() {
  const [files, setFiles] = useState([
    { name: 'financial_q4.pdf', size: '2.4 MB', locked: true, color: '#4f6cf7' },
    { name: 'strategic_plan.docx', size: '892 KB', locked: true, color: '#7c5cfc' },
    { name: 'key_export.asc', size: '4 KB', locked: true, color: '#28c840' },
    { name: 'audit_log_2025.csv', size: '14 MB', locked: true, color: '#f97316' },
  ]);
  const [unlocked, setUnlocked] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!unlocked) return;
    const int = setInterval(() => {
      setProgress(p => {
        if (p >= 1) { setFiles(prev => prev.map(f => ({ ...f, locked: false }))); return 1; }
        return p + 0.03;
      });
    }, 40);
    return () => clearInterval(int);
  }, [unlocked]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <motion.div className="w-5 h-5 rounded-md flex items-center justify-center"
            style={{ background: unlocked ? 'rgba(40,200,64,0.12)' : 'rgba(79,108,247,0.1)', border: `1px solid ${unlocked ? 'rgba(40,200,64,0.2)' : 'rgba(79,108,247,0.2)'}` }}
            animate={unlocked ? { rotate: [0, -10, 10, 0] } : {}} transition={{ duration: 0.5 }}>
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke={unlocked ? '#28c840' : '#4f6cf7'} strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>
          </motion.div>
          <div><p className="text-[9px] font-medium text-white/80">Personal Vault</p><p className="text-[6px] font-mono text-gray-600">{unlocked ? 'Decrypted' : 'AES-256-GCM'}</p></div>
        </div>
        <motion.button onClick={() => setUnlocked(true)}
          className="px-2.5 py-1 rounded-md text-[7px] font-mono font-medium transition-all active:scale-[0.97]"
          style={{ background: unlocked ? 'rgba(40,200,64,0.1)' : 'linear-gradient(135deg, #4f6cf7, #7c5cfc)', color: unlocked ? '#28c840' : '#fff' }}
          whileHover={!unlocked ? { scale: 1.02 } : {}} whileTap={!unlocked ? { scale: 0.98 } : {}}>
          {unlocked ? '✓ Decrypted' : 'Unlock'}
        </motion.button>
      </div>
      {unlocked && progress < 1 && <div className="h-1 rounded-full bg-white/[0.04] overflow-hidden"><motion.div className="h-full rounded-full bg-gradient-to-r from-[#4f6cf7] to-[#28c840]" style={{ width: `${progress * 100}%` }}/></div>}
      <div className="space-y-1">
        {files.map((f, i) => (
          <motion.div key={f.name} className="flex items-center gap-2 p-1.5 rounded-md"
            style={{ background: `${f.color}06`, border: `1px solid ${f.color}10` }}
            initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.06 }}>
            <div className="w-5 h-5 rounded-md flex items-center justify-center text-[8px]" style={{ background: `${f.color}12` }}>
              {f.name.endsWith('.pdf') ? '📄' : f.name.endsWith('.docx') ? '📝' : f.name.endsWith('.asc') ? '🔑' : '📊'}
            </div>
            <div className="flex-1 min-w-0"><p className="text-[7px] font-medium text-white/70 truncate">{f.locked ? '••••••••.enc' : f.name}</p><p className="text-[5px] font-mono text-gray-600">{f.locked ? `${f.size} encrypted` : f.size}</p></div>
            {!f.locked ? <motion.div initial={{scale:0}} animate={{scale:1}}><svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="#28c840" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg></motion.div> :
             <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>}
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function MeshNetworkTab() {
  const N = 12;
  const [nodes, setNodes] = useState(() => Array.from({ length: N }, (_, i) => ({
    id: i, x: 10 + Math.sin((i / N) * Math.PI * 2) * 35 + 50, y: 10 + Math.cos((i / N) * Math.PI * 2) * 18 + 28, active: i < 3,
  })));
  const [flows, setFlows] = useState<{ from: number; to: number; progress: number }[]>([]);

  useEffect(() => {
    const ni = setInterval(() => setNodes(p => p.map(n => ({ ...n, active: Math.random() > 0.7 }))), 1200);
    const fi = setInterval(() => setFlows(p => {
      const u = p.map(f => ({ ...f, progress: f.progress + 0.05 }));
      if (Math.random() > 0.5) { const f = Math.floor(Math.random() * N); let t = Math.floor(Math.random() * N); if (t === f) t = (f + 1) % N; u.push({ from: f, to: t, progress: 0 }); }
      return u.filter(f => f.progress < 1).slice(-25);
    }), 120);
    return () => { clearInterval(ni); clearInterval(fi); };
  }, []);

  return (
    <div className="space-y-3">
      <div className="relative h-32 bg-black/30 rounded-lg border border-white/[0.03] overflow-hidden">
        <svg viewBox="0 0 100 60" className="w-full h-full">
          {nodes.map((n, i) => nodes.slice(i + 1).filter(() => Math.random() > 0.6).map((m, j) => (
            <line key={`l-${i}-${j}`} x1={n.x} y1={n.y} x2={m.x} y2={m.y} stroke="rgba(79,108,247,0.04)" strokeWidth="0.3"/>
          )))}
          {flows.map((f, i) => {
            if (f.from >= nodes.length || f.to >= nodes.length) return null;
            const from = nodes[f.from], to = nodes[f.to];
            return <circle key={i} cx={from.x + (to.x - from.x) * f.progress} cy={from.y + (to.y - from.y) * f.progress} r="0.8" fill="#4f6cf7" opacity={0.7}>
              <animate attributeName="opacity" values="0.7;0.2;0.7" dur="0.5s" repeatCount="indefinite"/>
            </circle>;
          })}
          {nodes.map((n, i) => (
            <g key={i}>
              <circle cx={n.x} cy={n.y} r="2" fill={n.active ? '#4f6cf7' : '#1a1d2e'} stroke="#4f6cf7" strokeWidth="0.3" opacity={n.active ? 1 : 0.4}/>
              {n.active && <circle cx={n.x} cy={n.y} r="3.5" fill="none" stroke="#4f6cf7" strokeWidth="0.2" opacity={0.3}><animate attributeName="r" from="2" to="5" dur="1.5s" repeatCount="indefinite"/><animate attributeName="opacity" from="0.5" to="0" dur="1.5s" repeatCount="indefinite"/></circle>}
            </g>
          ))}
        </svg>
        <div className="absolute bottom-1 left-1.5 text-[5px] font-mono text-gray-700">{nodes.filter(n=>n.active).length} active · {flows.length} pkts/s</div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[{label:'Status',value:'Connected',color:'#28c840'},{label:'Nodes',value:'12',color:'#4f6cf7'},{label:'Encryption',value:'E2EE',color:'#7c5cfc'}].map((s,i)=>(
          <div key={i} className="p-1.5 rounded-md bg-white/[0.02] border border-white/[0.03] text-center">
            <p className="text-[8px] font-medium" style={{color:s.color}}>{s.value}</p>
            <p className="text-[5px] font-mono text-gray-600 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2 p-1.5 rounded-md" style={{background:'rgba(79,108,247,0.05)',border:'1px solid rgba(79,108,247,0.1)'}}>
        <div className="w-7 h-3.5 rounded-full flex items-center" style={{background:'rgba(79,108,247,0.3)'}}><motion.div className="w-2.5 h-2.5 rounded-full ml-0.5 bg-[#4f6cf7]" animate={{x:[0,14,0]}} transition={{duration:0.3}}/></div>
        <span className="text-[6px] font-mono text-gray-500">Mesh VPN Active</span>
        <div className="flex-1"/><span className="text-[5px] font-mono text-emerald-400">● 124ms</span>
      </div>
    </div>
  );
}

function TerminalTab() {
  const [lines, setLines] = useState([
    {text:'SNSX Security Terminal v1.0',color:'#4f6cf7'},
    {text:'Type "help" for available commands.',color:'rgba(255,255,255,0.4)'},
    {text:'',color:''},
  ]);
  const [input, setInput] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const responses: Record<string,string[]> = {
    help: ['Available commands:','  help — help','  status — system status','  encrypt — encrypt file','  audit — view audit log','  whoami — identity','  clear — clear'],
    status: ['Status:','  Engine: SNSX Core v1.0 ● Online','  Mode: FIPS 140-3 Compliant','  Sessions: 342 active','  Entropy: 7.82 bits/byte','  Uptime: 127d 14h 32m'],
    encrypt: ['Encryption:','  Algorithm: AES-256-GCM','  Key: ●●●●●●●●●●●●●●●●','  Status: ● Complete','  Output: 0x4f6c...7c5c'],
    audit: ['Audit Log:','  14:32 — Decrypt report.pdf — alice','  14:31 — Key rotation — system','  14:29 — Access denied — bjones','  14:28 — Share created — alice'],
    whoami: ['Identity:','  User: admin','  Role: Security Admin','  Device: Surface Laptop 7','  IP: 10.0.0.42 (Mesh VPN)'],
  };
  const handleCmd = (cmd:string) => {
    const r = responses[cmd.toLowerCase()] || [`Unknown: "${cmd}". Try help.`];
    setLines(p => [...p, {text:`$ ${cmd}`,color:'#28c840'}, ...r.map(t=>({text:t,color:t.startsWith('  ')?'rgba(255,255,255,0.5)':'rgba(255,255,255,0.7)'})), {text:'',color:''}]);
    setInput('');
  };
  useEffect(() => { if (ref.current) ref.current.scrollTop = ref.current.scrollHeight; }, [lines]);
  return (
    <div className="space-y-2">
      <div ref={ref} className="h-36 bg-[#06080e] rounded-lg border border-white/[0.03] p-2 font-mono overflow-y-auto shadow-inner">
        {lines.map((l,i)=>(
          <div key={i} className="text-[7px] leading-relaxed whitespace-pre-wrap" style={{color:l.color||'transparent',minHeight:l.text?undefined:'6px'}}>{l.text}</div>
        ))}
        <div className="flex items-center gap-1 mt-0.5"><span className="text-[7px] text-emerald-400">$</span>
          <input value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>e.key==='Enter'&&handleCmd(input)}
            className="flex-1 bg-transparent text-[7px] text-white/80 outline-none border-none font-mono" placeholder="help"/><motion.span className="w-1 h-2.5 bg-[#4f6cf7]" animate={{opacity:[1,0]}} transition={{duration:0.6,repeat:Infinity}}/>
        </div>
      </div>
      <div className="flex flex-wrap gap-1">
        {['help','status','encrypt','audit','whoami'].map(cmd=>(
          <motion.button key={cmd} onClick={()=>handleCmd(cmd)} className="px-1.5 py-0.5 rounded text-[5px] font-mono"
            style={{background:'rgba(79,108,247,0.06)',border:'1px solid rgba(79,108,247,0.1)',color:'#4f6cf7'}}
            whileHover={{scale:1.05}} whileTap={{scale:0.95}}>{cmd}</motion.button>
        ))}
      </div>
    </div>
  );
}

const tabContent = { vault: SecureVaultTab, mesh: MeshNetworkTab, terminal: TerminalTab };

export default function WindowsLaptopDemo() {
  const [active, setActive] = useState('vault');
  const [lidOpen, setLidOpen] = useState(false);
  const [scrollY, setScrollY] = useState(0);
  const sectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setLidOpen(true), 800);
    return () => clearTimeout(t);
  }, []);

  return (
    <motion.div className="flex flex-col items-center"
      initial={{opacity:0}} whileInView={{opacity:1}} viewport={{once:true}} transition={{duration:0.6}}>
      <motion.div className="text-center mb-8"
        initial={{opacity:0,y:20}} whileInView={{opacity:1,y:0}} viewport={{once:true}} transition={{duration:0.6}}>
        <span className="inline-block text-[11px] font-mono tracking-[0.15em] text-[#4f6cf7] mb-2 uppercase">Windows</span>
        <h2 className="text-2xl md:text-4xl font-semibold tracking-tight text-white mb-2 leading-tight">Enterprise power. <span className="bg-gradient-to-r from-[#4f6cf7] to-[#7c5cfc] bg-clip-text text-transparent">Your machine.</span></h2>
        <p className="text-sm text-gray-500 max-w-lg mx-auto">SNSX on Windows — vault, mesh networking, and security terminal with the full cryptographic engine.</p>
      </motion.div>

      <div className="relative" style={{width:460,height:350,perspective:1400}}>
        <div className="absolute inset-0 rounded-[14px] overflow-hidden"
          style={{
            background:'linear-gradient(145deg,#2c2c2e,#1c1c1e)',
            border:'2px solid #3a3a3c',
            boxShadow:'0 0 0 1px rgba(255,255,255,0.03), 0 25px 60px rgba(0,0,0,0.5), 0 0 40px rgba(79,108,247,0.02)',
            transformOrigin:'bottom center',
          } as React.CSSProperties}>
          <motion.div className="absolute inset-0 rounded-[14px] overflow-hidden"
            style={{background:'linear-gradient(145deg,#2c2c2e,#1c1c1e)',border:'2px solid #3a3a3c'}}
            initial={{rotateX:20}} animate={{rotateX:lidOpen?0:20}}
            transition={{duration:0.8,delay:0.5,ease:[0.25,0.46,0.45,0.94],transformOrigin:'bottom center'}}>
            <div className="absolute inset-[6px] rounded-[8px] overflow-hidden bg-[#0b0d15]">
              <div className="flex items-center gap-1.5 px-2 h-5 bg-[#0d0f16] border-b border-white/[0.04]">
                <svg width="8" height="8" viewBox="0 0 24 24" fill="#4f6cf7"><path d="M0 0h11.4v11.4H0zM12.6 0H24v11.4H12.6zM0 12.6h11.4V24H0zM12.6 12.6H24V24H12.6z"/></svg>
                <span className="text-[6px] font-medium text-white/50 flex-1">SNSX Security Suite</span>
                <div className="flex items-center gap-1">
                  {[<line key="m" x1="5" y1="12" x2="19" y2="12"/>,<rect key="x" x="3" y="3" width="18" height="18" rx="2"/>,<g key="c"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></g>].map((el,i)=>(
                    <div key={i} className="w-2.5 h-2.5 rounded flex items-center justify-center bg-white/[0.03]"><svg width="5" height="5" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="2">{el}</svg></div>
                  ))}
                </div>
              </div>
              <div className="flex border-b border-white/[0.04] bg-[#0a0c14]">
                {tabs.map(tab=>(
                  <button key={tab.id} onClick={()=>setActive(tab.id)}
                    className="flex-1 py-1.5 text-[7px] font-mono tracking-wider transition-all relative"
                    style={{color:active===tab.id?'rgba(255,255,255,0.8)':'rgba(255,255,255,0.25)'}}>
                    {tab.label}
                    {active===tab.id&&<motion.div layoutId="winTab" className="absolute bottom-0 left-2 right-2 h-0.5 rounded-full bg-gradient-to-r from-[#4f6cf7] to-[#7c5cfc]" transition={{type:'spring',stiffness:400,damping:30}}/>}
                  </button>
                ))}
              </div>
              <div className="p-2.5" style={{height:'calc(100% - 48px)'}}>
                <AnimatePresence mode="wait">
                  <motion.div key={active} className="h-full" initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-10}} transition={{duration:0.25}}>
                    {(()=>{const Comp=tabContent[active as keyof typeof tabContent];return <Comp/>;})()}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
            <div className="absolute top-[6px] left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#1c1c1e] border border-[#3a3a3c]"/>
            <div className="absolute top-[6px] left-[calc(50%+8px)] w-[2px] h-[2px] rounded-full bg-[#4f6cf7] animate-pulse"/>
            <div className="absolute top-0 left-0 right-0 h-1/3 rounded-t-[14px] pointer-events-none bg-gradient-to-b from-white/[0.04] to-transparent"/>
          </motion.div>
        </div>
        <motion.div className="absolute -bottom-[2px] left-1/2 -translate-x-1/2"
          style={{width:360,height:18,borderRadius:'0 0 8px 8px',background:'linear-gradient(145deg,#3a3a3e,#2c2c2e)',border:'2px solid #3a3a3c',borderTop:'none',boxShadow:'0 8px 20px rgba(0,0,0,0.3)'}}
          initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} transition={{duration:0.5,delay:0.8}}>
          <div className="absolute bottom-1 left-1/2 -translate-x-1/2 w-20 h-1 rounded-full bg-white/[0.04]"/>
        </motion.div>
      </div>

      <motion.div className="flex flex-wrap items-center justify-center gap-2 mt-6"
        initial={{opacity:0,y:10}} whileInView={{opacity:1,y:0}} viewport={{once:true}} transition={{delay:0.8,duration:0.5}}>
        {['AES-256','Mesh VPN','CLI','FIPS 140-3'].map((b,i)=>(
          <div key={i} className="px-2 py-0.5 rounded-md text-[7px] font-mono"
            style={{background:'rgba(79,108,247,0.06)',border:'1px solid rgba(79,108,247,0.12)',color:'rgba(255,255,255,0.6)'}}>{b}</div>
        ))}
      </motion.div>
    </motion.div>
  );
}
