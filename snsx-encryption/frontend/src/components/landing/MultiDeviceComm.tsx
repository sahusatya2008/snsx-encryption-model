'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

type DeviceType = 'iphone' | 'ipad' | 'macbook' | 'galaxy' | 'pixel' | 'surface';
type CommMode = 'chat' | 'video' | 'audio';
type MessageStatus = 'sending' | 'sent' | 'delivered' | 'read';

interface ChatMessage {
  id: number;
  from: DeviceType;
  to: DeviceType;
  text: string;
  status: MessageStatus;
  timestamp: number;
}

interface DeviceSpec {
  type: DeviceType;
  label: string;
  icon: string;
  color: string;
  platform: 'apple' | 'android' | 'windows';
  angle: number;                                         
  radius: number; // distance from center
}

const ALL_DEVICES: DeviceSpec[] = [
  { type: 'iphone',  label: 'iPhone 17 Pro', icon: '🍎', color: '#4f6cf7',   platform: 'apple',    angle: 0,   radius: 160 },
  { type: 'ipad',    label: 'iPad Pro M4',   icon: '📱', color: '#6366f1',   platform: 'apple',    angle: 60,  radius: 140 },
  { type: 'macbook', label: 'MacBook Pro',   icon: '💻', color: '#818cf8',   platform: 'apple',    angle: 120, radius: 155 },
  { type: 'galaxy',  label: 'Galaxy S30',    icon: '📟', color: '#28c840',   platform: 'android',  angle: 180, radius: 145 },
  { type: 'pixel',   label: 'Pixel 12',      icon: '🤖', color: '#22d3ee',   platform: 'android',  angle: 240, radius: 150 },
  { type: 'surface', label: 'Surface Laptop', icon: '🪟', color: '#f97316',  platform: 'windows',  angle: 300, radius: 148 },
];

function RoundTableCanvas({
  activeDevices,
  messages,
  mode,
}: {
  activeDevices: DeviceType[];
  messages: ChatMessage[];
  mode: CommMode;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);

  const centerX = 275;
  const centerY = 275;

  const getPos = (device: DeviceSpec) => {
    const rad = (device.angle * Math.PI) / 180;
    return {
      x: centerX + device.radius * Math.cos(rad),
      y: centerY + device.radius * Math.sin(rad),
    };
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    let frame = 0;

    const draw = () => {
      frame++;
      ctx.clearRect(0, 0, w, h);

      ctx.beginPath();
      ctx.arc(centerX, centerY, 170, 0, Math.PI * 2);
      const ringPulse = Math.sin(frame * 0.015) * 0.3 + 0.7;
      ctx.strokeStyle = `rgba(79,108,247,${ringPulse * 0.08})`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 6]);
      ctx.stroke();
      ctx.setLineDash([]);

      const grad = ctx.createRadialGradient(centerX, centerY, 20, centerX, centerY, 180);
      grad.addColorStop(0, 'rgba(79,108,247,0.02)');
      grad.addColorStop(0.5, 'rgba(79,108,247,0.01)');
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(centerX, centerY, 180, 0, Math.PI * 2);
      ctx.fill();

      const activeSpecs = ALL_DEVICES.filter(d => activeDevices.includes(d.type));

      for (let i = 0; i < activeSpecs.length; i++) {
        for (let j = i + 1; j < activeSpecs.length; j++) {
          const from = getPos(activeSpecs[i]);
          const to = getPos(activeSpecs[j]);
          const dx = to.x - from.x;
          const dy = to.y - from.y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          const linePulse = Math.sin(frame * 0.02 + i + j) * 0.5 + 0.5;
          ctx.beginPath();
          ctx.moveTo(from.x, from.y);
          ctx.lineTo(to.x, to.y);
          ctx.strokeStyle = `rgba(79,108,247,${linePulse * 0.15})`;
          ctx.lineWidth = 1.5;
          ctx.shadowBlur = 8;
          ctx.shadowColor = `rgba(79,108,247,${linePulse * 0.1})`;
          ctx.stroke();
          ctx.shadowBlur = 0;

          for (let k = 0; k < 2; k++) {
            const t = ((frame * 0.008 + k * 0.5 + i * 0.3) % 1);
            const px = from.x + dx * t;
            const py = from.y + dy * t;
            const packetSize = 3 + Math.sin(frame * 0.1 + k) * 1.5;

            ctx.beginPath();
            ctx.arc(px, py, packetSize, 0, Math.PI * 2);
            const packetColor = mode === 'video' ? '#ef4444' : mode === 'audio' ? '#28c840' : '#4f6cf7';
            ctx.fillStyle = packetColor;
            ctx.shadowBlur = 15;
            ctx.shadowColor = packetColor + '80';
            ctx.fill();
            ctx.shadowBlur = 0;

            const trailT = ((t - 0.05 + 1) % 1);
            const tx = from.x + dx * trailT;
            const ty = from.y + dy * trailT;
            ctx.beginPath();
            ctx.arc(tx, ty, packetSize * 0.4, 0, Math.PI * 2);
            ctx.fillStyle = packetColor + '40';
            ctx.fill();
          }

          for (const device of [activeSpecs[i], activeSpecs[j]]) {
            const pos = getPos(device);
            const pulseRadius = 8 + Math.sin(frame * 0.03 + (device.type === activeSpecs[i].type ? 0 : 2)) * 4;
            ctx.beginPath();
            ctx.arc(pos.x, pos.y, pulseRadius, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(79,108,247,${0.3 - (pulseRadius - 8) * 0.03})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }

      for (const device of ALL_DEVICES) {
        const isActive = activeDevices.includes(device.type);
        const pos = getPos(device);
        const nodePulse = isActive ? Math.sin(frame * 0.04 + device.angle * 0.1) * 0.2 + 0.8 : 0.4;

        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 18, 0, Math.PI * 2);
        ctx.fillStyle = `${device.color}${isActive ? '15' : '05'}`;
        ctx.fill();
        ctx.strokeStyle = `${device.color}${isActive ? '30' : '10'}`;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 6, 0, Math.PI * 2);
        ctx.fillStyle = device.color;
        ctx.globalAlpha = nodePulse;
        ctx.fill();
        ctx.globalAlpha = 1;

        if (isActive) {
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, 10 + Math.sin(frame * 0.03 + device.angle) * 3, 0, Math.PI * 2);
          ctx.strokeStyle = `${device.color}40`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        ctx.fillStyle = isActive ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.3)';
        ctx.font = '8px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(device.label, pos.x, pos.y + 25);

        ctx.fillStyle = `${device.color}60`;
        ctx.font = '6px monospace';
        ctx.fillText(device.platform.toUpperCase(), pos.x, pos.y + 33);
      }

      for (const msg of messages.slice(-3)) {
        const fromDevice = ALL_DEVICES.find(d => d.type === msg.from);
        const toDevice = ALL_DEVICES.find(d => d.type === msg.to);
        if (!fromDevice || !toDevice) continue;

        const from = getPos(fromDevice);
        const to = getPos(toDevice);
        const dx = to.x - from.x;
        const dy = to.y - from.y;

        const progress = ((frame * 0.01 + msg.id * 0.1) % 1);
        const px = from.x + dx * progress;
        const py = from.y + dy * progress;

        const orbSize = 4 + Math.sin(frame * 0.1) * 1.5;
        ctx.beginPath();
        ctx.arc(px, py, orbSize, 0, Math.PI * 2);
        const orbColor = fromDevice.platform === 'apple' ? '#4f6cf7' : fromDevice.platform === 'android' ? '#28c840' : '#f97316';
        ctx.fillStyle = orbColor;
        ctx.shadowBlur = 20;
        ctx.shadowColor = orbColor + '60';
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      animRef.current = requestAnimationFrame(draw);
    };

    animRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animRef.current);
  }, [activeDevices, messages, mode]);

  return (
    <canvas
      ref={canvasRef}
      width={550}
      height={550}
      className="w-full h-full rounded-2xl"
    />
  );
}

function DeviceNode({
  device,
  isActive,
  lastMessage,
  onClick,
}: {
  device: DeviceSpec;
  isActive: boolean;
  lastMessage?: ChatMessage;
  onClick: () => void;
}) {
  return (
    <motion.button
      onClick={onClick}
      className="relative rounded-2xl overflow-hidden transition-all cursor-pointer"
      style={{
        width: 100,
        height: 130,
        background: isActive
          ? `linear-gradient(145deg, ${device.color}15, ${device.color}08)`
          : 'rgba(255,255,255,0.02)',
        border: `1px solid ${isActive ? `${device.color}30` : 'rgba(255,255,255,0.05)'}`,
      }}
      whileHover={{ scale: 1.05, borderColor: `${device.color}50` }}
      whileTap={{ scale: 0.95 }}
      layout
    >
      {/* Device icon */}
      <motion.div
        className="text-2xl mt-3 mb-1 text-center"
        animate={isActive ? { scale: [1, 1.15, 1] } : {}}
        transition={{ duration: 1.5, repeat: isActive ? Infinity : 0, repeatDelay: 2 }}
      >
        {device.icon}
      </motion.div>

      <p className="text-[7px] font-medium text-white/80 text-center">{device.label}</p>
      <p className="text-[5px] font-mono text-center mt-0.5" style={{ color: `${device.color}70` }}>
        {isActive ? '● Online' : '○ Offline'}
      </p>

      {/* Active indicator */}
      {isActive && (
        <motion.div
          className="absolute -top-1 -right-1 w-3 h-3 rounded-full"
          style={{ background: device.color }}
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring' }}
        >
          <motion.div
            className="w-1 h-1 rounded-full bg-white m-auto"
            style={{ marginTop: 2.5 }}
            animate={{ scale: [1, 0.3, 1] }}
            transition={{ duration: 1.5, repeat: Infinity }}
          />
        </motion.div>
      )}

      {/* Message indicator */}
      {lastMessage && lastMessage.from === device.type && (
        <motion.div
          className="absolute -top-1 -left-1 px-1.5 py-0.5 rounded-full text-[5px] font-bold text-white"
          style={{ background: device.color }}
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          exit={{ scale: 0 }}
        >
          1
        </motion.div>
      )}

      {/* Platform badge */}
      <div className="absolute bottom-1 left-0 right-0 text-center">
        <span className="text-[4px] font-mono tracking-widest" style={{ color: `${device.color}50` }}>
          {device.platform.toUpperCase()}
        </span>
      </div>
    </motion.button>
  );
}

function ChatBubble({ message, index }: { message: ChatMessage; index: number }) {
  const fromDevice = ALL_DEVICES.find(d => d.type === message.from);
  const toDevice = ALL_DEVICES.find(d => d.type === message.to);

  return (
    <motion.div
      className="flex items-start gap-2"
      style={{
        flexDirection: message.from === 'iphone' || message.from === 'ipad' || message.from === 'macbook' ? 'row-reverse' : 'row',
      }}
      initial={{ opacity: 0, y: 15, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay: index * 0.15, duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] }}
    >
      {/* Avatar */}
      <motion.div
        className="w-5 h-5 rounded-full flex items-center justify-center text-[8px] flex-shrink-0"
        style={{ background: `${fromDevice?.color}20`, border: `1px solid ${fromDevice?.color}30` }}
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ delay: index * 0.15 + 0.1, type: 'spring' }}
      >
        {fromDevice?.icon}
      </motion.div>

      {/* Bubble */}
      <div
        className="max-w-[75%] p-2 rounded-lg text-[7px] leading-relaxed"
        style={{
          background:
            message.from === 'iphone' || message.from === 'ipad' || message.from === 'macbook'
              ? 'rgba(79,108,247,0.15)'
              : message.from === 'galaxy' || message.from === 'pixel'
                ? 'rgba(40,200,64,0.08)'
                : 'rgba(249,115,22,0.08)',
          border: `1px solid ${
            message.from === 'iphone' || message.from === 'ipad' || message.from === 'macbook'
              ? 'rgba(79,108,247,0.2)'
              : message.from === 'galaxy' || message.from === 'pixel'
                ? 'rgba(40,200,64,0.12)'
                : 'rgba(249,115,22,0.12)'
          }`,
          color: 'rgba(255,255,255,0.85)',
          borderRadius:
            message.from === 'iphone' || message.from === 'ipad' || message.from === 'macbook'
              ? '12px 12px 4px 12px'
              : '12px 12px 12px 4px',
        }}
      >
        <div className="flex items-center gap-1.5 mb-0.5">
          <span className="text-[5px] font-bold" style={{ color: fromDevice?.color }}>
            {fromDevice?.label.split(' ')[0]}
          </span>
          <motion.span
            className="text-[4px] text-gray-600"
            animate={{ opacity: [0.4, 1, 0.4] }}
            transition={{ duration: 2, repeat: Infinity }}
          >
            ●
          </motion.span>
          <span className="text-[4px] text-gray-700">→ {toDevice?.label.split(' ')[0]}</span>
        </div>
        {message.text}
        <div className="flex items-center justify-end gap-1 mt-1">
          <span className="text-[4px] text-gray-700">{message.timestamp}s</span>
          <motion.span
            className="text-[4px]"
            style={{ color: message.status === 'read' ? '#4f6cf7' : message.status === 'delivered' ? '#28c840' : 'rgba(255,255,255,0.3)' }}
            animate={message.status === 'sending' ? { opacity: [0.3, 1, 0.3] } : {}}
            transition={{ duration: 0.5, repeat: message.status === 'sending' ? Infinity : 0 }}
          >
            {message.status === 'sending' ? '○' : message.status === 'sent' ? '◇' : message.status === 'delivered' ? '◇◇' : '◇◇✓'}
          </motion.span>
        </div>
      </div>
    </motion.div>
  );
}

function CallIndicator({ mode, participants }: { mode: CommMode; participants: number }) {
  return (
    <motion.div
      className="flex items-center gap-2.5 px-3 py-2 rounded-xl"
      style={{
        background: mode === 'video' ? 'rgba(239,68,68,0.08)' : 'rgba(40,200,64,0.08)',
        border: `1px solid ${mode === 'video' ? 'rgba(239,68,68,0.2)' : 'rgba(40,200,64,0.2)'}`,
      }}
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
    >
      {/* Pulsing dot */}
      <motion.div
        className="w-2.5 h-2.5 rounded-full flex-shrink-0"
        style={{ background: mode === 'video' ? '#ef4444' : '#28c840' }}
        animate={{ scale: [1, 1.6, 1] }}
        transition={{ duration: 1.2, repeat: Infinity }}
      />

      <span className="text-[9px] font-mono font-medium" style={{ color: mode === 'video' ? '#ef4444' : '#28c840' }}>
        {mode === 'video' ? '📹 Video Call' : '🎧 Audio Call'}
      </span>
      <span className="text-[7px] text-gray-500 font-mono">{participants} participants</span>

      <div className="flex-1" />

      {/* Audio waveform */}
      <div className="flex items-center gap-[2px]">
        {[0, 0.15, 0.3, 0.45, 0.6].map((delay, i) => (
          <motion.div
            key={i}
            className="w-[2px] rounded-full"
            style={{ background: mode === 'video' ? '#ef4444' : '#28c840', opacity: 0.8 }}
            animate={{ height: [4, 12, 4, 8, 4] }}
            transition={{ duration: 0.6, repeat: Infinity, delay }}
          />
        ))}
      </div>

      {/* Duration */}
      <span className="text-[6px] font-mono text-gray-600">00:42</span>
    </motion.div>
  );
}

export default function MultiDeviceComm() {
  const [mode, setMode] = useState<CommMode>('chat');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const msgIdRef = useRef(0);
  const [activeDevices, setActiveDevices] = useState<DeviceType[]>(ALL_DEVICES.map(d => d.type));
  const [isCallActive, setIsCallActive] = useState(false);
  const [callParticipants, setCallParticipants] = useState(0);
  const [showTable, setShowTable] = useState(false);

  useEffect(() => {
    if (mode !== 'chat') return;

    const chatTexts: Record<DeviceType, string[]> = {
      iphone:  ['🛡 Quantum-safe tunnel established.', 'End-to-end encryption verified.', 'Session secure — no metadata leaks.', 'Forward secrecy activated.', 'Ephemeral key rotated.'],
      ipad:    ['📡 All routes verified across mesh.', 'Cross-platform sync complete.', '🤖 Auto-patch applied: CVE-2026.', 'Key refresh acknowledged from all nodes.'],
      macbook: ['💻 Audit log: all sessions clean.', '✅ Vault accessible from all devices.', '🔐 Keychain synced to iPhone.', 'iCloud encrypted backup verified.'],
      galaxy:  ['🛡 Samsung Knox verified secure.', '🔑 Quantum key exchange complete.', '📡 Mesh node 7 connected.', 'Android security patch up to date.'],
      pixel:   ['🤖 Pixel Titan M2 secure.', '⏱ Ephemeral keys rotated — 12ms.', '✅ Verified: all routes encrypted.', '📸 Camera access blocked — no threats.'],
      surface: ['🪟 TPM 2.0 attestation passed.', '🔐 BitLocker + SNSX dual encryption.', '📊 Audit: 0 anomalies in 24h.', 'Windows Hello biometric verified.'],
    };

    const int = setInterval(() => {
      const availableSenders = activeDevices;
      if (availableSenders.length < 2) return;

      const fromIdx = Math.floor(Math.random() * availableSenders.length);
      let toIdx = Math.floor(Math.random() * availableSenders.length);
      if (toIdx === fromIdx) toIdx = (fromIdx + 1) % availableSenders.length;
      const from = availableSenders[fromIdx];
      const to = availableSenders[toIdx];
      const texts = chatTexts[from];
      const text = texts[Math.floor(Math.random() * texts.length)];

      const statuses: MessageStatus[] = ['sending', 'sent', 'delivered', 'read'];
      const id = msgIdRef.current++;

      setMessages(prev => [...prev, {
        id,
        from,
        to,
        text,
        status: statuses[Math.floor(Math.random() * 3)],
        timestamp: 0,
      }].slice(-12).map((m, i, arr) => ({ ...m, timestamp: arr.length - 1 - i })));
    }, 1800);

    return () => clearInterval(int);
  }, [mode, activeDevices]);

  const handleCallToggle = useCallback(() => {
    if (isCallActive) {
      setIsCallActive(false);
      setCallParticipants(0);
    } else {
      setIsCallActive(true);
      setCallParticipants(Math.min(activeDevices.length, 2 + Math.floor(Math.random() * 3)));
    }
  }, [isCallActive, activeDevices]);

  const toggleDevice = useCallback((dt: DeviceType) => {
    setActiveDevices(prev => {
      if (prev.includes(dt)) return prev.filter(d => d !== dt);
      return [...prev, dt];
    });
  }, []);

  useEffect(() => {
    if (!isCallActive) return;
    const int = setInterval(() => {
      setCallParticipants(p => Math.min(activeDevices.length, p + (Math.random() > 0.6 ? 1 : 0)));
    }, 3000);
    return () => clearInterval(int);
  }, [isCallActive, activeDevices]);

  useEffect(() => {
    const t = setTimeout(() => setShowTable(true), 600);
    return () => clearTimeout(t);
  }, []);

  return (
    <section id="cross-platform" className="relative py-32 md:py-40 px-6 bg-[#0b0d15] overflow-hidden">
      {/* Ambient background glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[900px] rounded-full bg-[#4f6cf7]/[0.02] blur-[150px] pointer-events-none" />

      <div className="max-w-6xl mx-auto relative z-10">
        {/* ── Header ── */}
        <motion.div
          className="max-w-2xl mx-auto text-center mb-16"
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, ease: [0.25, 0.46, 0.45, 0.94] }}
        >
          <motion.span
            className="inline-block text-[11px] font-mono tracking-[0.15em] mb-4 px-3 py-1 rounded-full"
            style={{ background: 'rgba(79,108,247,0.08)', border: '1px solid rgba(79,108,247,0.15)', color: '#4f6cf7' }}
            initial={{ opacity: 0, y: -10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            CROSS-PLATFORM MESH
          </motion.span>
          <h2 className="text-3xl md:text-5xl font-semibold tracking-tight text-white mb-4 leading-tight">
            Encrypted communication{' '}
            <span className="bg-gradient-to-r from-[#4f6cf7] via-[#28c840] to-[#f97316] bg-clip-text text-transparent">
              without limits.
            </span>
          </h2>
          <p className="text-sm md:text-base text-gray-400 leading-relaxed max-w-xl mx-auto">
            Real-time encrypted chat, video, and audio calls across 6 devices — Apple, Android, and Windows — all connected through a quantum-safe mesh network. Every message, every call, every byte.
          </p>
        </motion.div>

        {/* ── Device cards row ── */}
        <motion.div
          className="flex flex-wrap justify-center gap-3 mb-8"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.2, duration: 0.6 }}
        >
          {ALL_DEVICES.map((device, i) => {
            const lastMsg = messages.slice().reverse().find(m => m.from === device.type);
            return (
              <motion.div
                key={device.type}
                initial={{ opacity: 0, y: 20, scale: 0.9 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: 0.1 + i * 0.08 }}
              >
                <DeviceNode
                  device={device}
                  isActive={activeDevices.includes(device.type)}
                  lastMessage={lastMsg}
                  onClick={() => toggleDevice(device.type)}
                />
              </motion.div>
            );
          })}
        </motion.div>

        {/* ── Mode selector ── */}
        <motion.div
          className="flex items-center justify-center gap-2 mb-8"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.4 }}
        >
          {(['chat', 'video', 'audio'] as CommMode[]).map(m => (
            <motion.button
              key={m}
              onClick={() => { setMode(m); if (m !== 'chat') handleCallToggle(); }}
              className="px-5 py-2 rounded-xl text-[9px] font-mono tracking-wider font-medium transition-all"
              style={{
                background: mode === m
                  ? m === 'video'
                    ? 'linear-gradient(135deg, #ef4444, #dc2626)'
                    : m === 'audio'
                      ? 'linear-gradient(135deg, #28c840, #16a34a)'
                      : 'linear-gradient(135deg, #4f6cf7, #7c5cfc)'
                  : 'rgba(255,255,255,0.03)',
                color: mode === m ? '#fff' : 'rgba(255,255,255,0.4)',
                border: mode === m ? 'none' : '1px solid rgba(255,255,255,0.05)',
                boxShadow: mode === m ? '0 4px 15px rgba(79,108,247,0.2)' : 'none',
              }}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
            >
              {m === 'chat' ? '💬 Encrypted Chat' : m === 'video' ? '📹 Video Call' : '🎧 Audio Call'}
            </motion.button>
          ))}
        </motion.div>

        {/* ── Active call indicator ── */}
        <AnimatePresence>
          {isCallActive && (
            <motion.div
              className="max-w-lg mx-auto mb-6"
              initial={{ opacity: 0, y: -20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 300, damping: 25 }}
            >
              <CallIndicator mode={mode} participants={callParticipants} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Main content grid ── */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 max-w-5xl mx-auto">
          {/* Left: Round Table */}
          <div className="lg:col-span-3">
            <motion.div
              className="relative rounded-2xl border border-white/[0.04] overflow-hidden"
              style={{ background: 'rgba(11,13,21,0.8)' }}
              initial={{ opacity: 0, scale: 0.93 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: 0.3, duration: 0.8, ease: [0.25, 0.46, 0.45, 0.94] }}
            >
              <div className="aspect-square w-full max-w-[550px] mx-auto">
                <RoundTableCanvas
                  activeDevices={activeDevices}
                  messages={messages}
                  mode={mode}
                />
              </div>

              {/* Floating legend */}
              <motion.div
                className="absolute top-3 left-3 flex flex-wrap gap-1.5"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.8 }}
              >
                {[
                  { label: 'Active', color: '#4f6cf7' },
                  { label: 'Call', color: mode === 'video' ? '#ef4444' : '#28c840' },
                  { label: 'Msg', color: '#f97316' },
                ].map((leg, i) => (
                  <div key={i} className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-black/40 border border-white/[0.05]">
                    <div className="w-1.5 h-1.5 rounded-full" style={{ background: leg.color }} />
                    <span className="text-[5px] font-mono text-gray-500">{leg.label}</span>
                  </div>
                ))}
              </motion.div>

              {/* Live indicator */}
              <motion.div
                className="absolute top-3 right-3 flex items-center gap-1.5 px-2 py-1 rounded-full bg-black/40 border border-white/[0.05]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1 }}
              >
                <motion.div
                  className="w-1.5 h-1.5 rounded-full bg-emerald-400"
                  animate={{ scale: [1, 1.5, 1] }}
                  transition={{ duration: 1.5, repeat: Infinity }}
                />
                <span className="text-[6px] font-mono text-emerald-400/80">LIVE MESH</span>
              </motion.div>

              {/* Connection stats overlay */}
              <motion.div
                className="absolute bottom-3 left-3 right-3 flex items-center justify-between px-3 py-1.5 rounded-lg bg-black/50 backdrop-blur-md border border-white/[0.05]"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.2 }}
              >
                <div className="flex items-center gap-3 text-[6px] font-mono text-gray-600">
                  <span style={{ color: '#4f6cf7' }}>{activeDevices.length}/6</span>
                  <span>devices connected</span>
                </div>
                <div className="flex items-center gap-3 text-[6px] font-mono text-gray-600">
                  <span style={{ color: '#28c840' }}>{messages.length}</span>
                  <span>messages routed</span>
                </div>
                <div className="flex items-center gap-3 text-[6px] font-mono text-gray-600">
                  <span style={{ color: '#f97316' }}>12ms</span>
                  <span>avg latency</span>
                </div>
              </motion.div>
            </motion.div>
          </div>

          {/* Right: Chat Feed */}
          <div className="lg:col-span-2">
            <motion.div
              className="h-full rounded-2xl border border-white/[0.04] overflow-hidden flex flex-col"
              style={{ background: 'rgba(11,13,21,0.8)' }}
              initial={{ opacity: 0, x: 20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.4, duration: 0.6 }}
            >
              {/* Feed header */}
              <div className="px-3 py-2 border-b border-white/[0.04] flex items-center justify-between"
                style={{ background: 'rgba(13,15,22,0.9)' }}>
                <div className="flex items-center gap-2">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#4f6cf7" strokeWidth="2"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>
                  <span className="text-[8px] font-mono text-white/70 tracking-wider uppercase">
                    {mode === 'chat' ? 'Encrypted Messages' : mode === 'video' ? 'Video Stream' : 'Audio Stream'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <motion.span
                    className="w-1 h-1 rounded-full bg-emerald-400"
                    animate={{ scale: [1, 1.5, 1] }}
                    transition={{ duration: 1.5, repeat: Infinity }}
                  />
                  <span className="text-[6px] font-mono text-emerald-400/80">
                    {mode === 'chat' ? 'E2EE' : 'LIVE'}
                  </span>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 p-3 space-y-2 overflow-y-auto">
                <AnimatePresence>
                  {messages.length === 0 ? (
                    <motion.div
                      className="flex-1 flex flex-col items-center justify-center h-full text-center"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                    >
                      <motion.div
                        className="text-3xl mb-2"
                        animate={{ y: [0, -5, 0] }}
                        transition={{ duration: 2, repeat: Infinity }}
                      >
                        💬
                      </motion.div>
                      <p className="text-[7px] font-mono text-gray-700">
                        {activeDevices.length < 2
                          ? 'Connect at least 2 devices to start'
                          : 'Messages will appear here...'}
                      </p>
                    </motion.div>
                  ) : (
                    messages.slice().reverse().map((msg, i) => (
                      <ChatBubble key={msg.id} message={msg} index={i} />
                    ))
                  )}
                </AnimatePresence>
              </div>

              {/* Input bar */}
              <div className="mx-2 mb-2 p-1.5 rounded-xl bg-[#0d0f16] border border-white/[0.04] flex items-center gap-1.5">
                <div className="flex-1 text-[7px] text-gray-600 font-mono px-2">
                  {mode === 'chat' ? 'Type your message...' : mode === 'video' ? '📹 In-call messaging active' : '🎧 Audio transcription active'}
                </div>
                <motion.div
                  className="w-5 h-5 rounded-lg flex items-center justify-center"
                  style={{ background: mode === 'chat' ? '#4f6cf7' : mode === 'video' ? '#ef4444' : '#28c840' }}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.9 }}
                >
                  <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
                </motion.div>
              </div>
            </motion.div>
          </div>
        </div>

        {/* ── Bottom stats ── */}
        <motion.div
          className="flex flex-wrap items-center justify-center gap-3 mt-10"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.6, duration: 0.5 }}
        >
          {[
            { label: 'End-to-End Encrypted', color: '#4f6cf7' },
            { label: 'Quantum-Safe Keys', color: '#7c5cfc' },
            { label: 'Cross-Platform Mesh', color: '#28c840' },
            { label: 'Zero Metadata', color: '#f97316' },
            { label: 'Open Source', color: '#ef4444' },
          ].map((b, i) => (
            <motion.div
              key={i}
              className="px-3 py-1.5 rounded-full text-[7px] font-mono tracking-wider"
              style={{
                background: `${b.color}08`,
                border: `1px solid ${b.color}15`,
                color: `${b.color}cc`,
              }}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.7 + i * 0.08 }}
              whileHover={{ scale: 1.05 }}
            >
              {b.label}
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
