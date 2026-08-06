'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  MessageSquare, Users, Plus, LogIn, Send, Paperclip,
  Shield, Eye, Activity, X, Copy, Check, UserX,
  UserMinus, Ban, Download, Lock, Key, ChevronLeft,
  MessageCircle, Hash, FileText, Image, Film,
  AlertTriangle, Clock, Info, Globe, ExternalLink,
  Calendar, Trash2,
} from 'lucide-react';
import { getToken, setToken, secureShareEncrypt } from '@/lib/api';

type ViewState = 'menu' | 'create' | 'join' | 'chat' | 'activity' | 'file_view' | 'my_rooms';

interface Participant {
  userId: string;
  snsxId: string;
  username: string;
  isAdmin: boolean;
  joinedAt: number;
  deviceInfo: string;
}

interface ChatMsg {
  id: string;
  userId: string;
  snsxId: string;
  username: string;
  text: string;
  type: 'text' | 'system' | 'file_share' | 'screenshot_alert';
  timestamp: number;
  mentions: string[];
  fileRef?: {
    encryptedCode: string;
    accessLink: string;
    filename: string;
    fileCount: number;
    password?: string;
  };
}

interface ActivityEntry {
  id: string;
  type: string;
  userId: string;
  snsxId: string;
  username: string;
  timestamp: number;
  details: string;
  deviceInfo?: string;
  ip?: string;
}

interface RoomInfo {
  roomId: string;
  name: string;
  linkToken: string;
  password: string;
  adminUserId: string;
  isAdmin: boolean;
  maxParticipants: number;
  participantCount: number;
  expiresAt: number | null;
  localUrl: string;
  lanUrl: string;
}

interface MyRoom {
  room: { id: string; name: string; adminUserId: string; linkToken: string; maxParticipants: number; createdAt: number; expiresAt?: number };
  participantCount: number;
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function ChatPanel() {
  const [view, setView] = useState<ViewState>('menu');
  const [roomInfo, setRoomInfo] = useState<RoomInfo | null>(null);
  const [ws, setWs] = useState<WebSocket | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [activities, setActivities] = useState<ActivityEntry[]>([]);
  const [myRooms, setMyRooms] = useState<MyRoom[]>([]);
  const [snsxId, setSnsxId] = useState('');
  const [username, setUsername] = useState('');
  const [userId, setUserId] = useState('');

  const [createName, setCreateName] = useState('');
  const [createPassword, setCreatePassword] = useState('');
  const [createMax, setCreateMax] = useState('50');
  const [createExpiry, setCreateExpiry] = useState('');
  const [joinLink, setJoinLink] = useState('');
  const [joinPassword, setJoinPassword] = useState('');
  const [inputText, setInputText] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);

  const [mentionOpen, setMentionOpen] = useState(false);
  const [mentionFilter, setMentionFilter] = useState('');
  const [mentionIdx, setMentionIdx] = useState(0);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);

  const [showSecurePw, setShowSecurePw] = useState(false);
  const [securePw, setSecurePw] = useState('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);

  const msgEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = useCallback(() => {
    setTimeout(() => msgEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
  }, []);

  const roomPwKey = (rid: string) => `snsx_room_pw_${rid}`;

  const loadMessages = useCallback(async (rid: string) => {
    try {
      const token = getToken();
      const r = await fetch(`/api/chat/room/${rid}/messages?limit=100`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (r.ok) {
        const data = await r.json();
        setMessages(data.messages || []);
      }
    } catch {}
  }, []);

  useEffect(() => {
    const token = getToken();
    if (token) {
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        setUserId(payload.id || '');
      } catch {}
    }
  }, []);

  useEffect(() => {
    const autoJoinData = sessionStorage.getItem('chat_auto_join');
    if (autoJoinData) {
      sessionStorage.removeItem('chat_auto_join');
      try {
        const { linkToken, password, roomId, roomName } = JSON.parse(autoJoinData);
        if (linkToken && password) {
          joinRoomWithDetails(linkToken, password);
        }
      } catch {}
    }
  }, []);

  useEffect(() => { scrollToBottom(); }, [messages]);

  useEffect(() => {
    if (view !== 'chat') return;
    const handleKeys = (e: KeyboardEvent) => {
      if (e.key === 'PrintScreen') {
        ws?.send(JSON.stringify({ type: 'report_screenshot', deviceInfo: navigator.userAgent }));
      }
    };
    document.addEventListener('keydown', handleKeys);
    return () => {
      document.removeEventListener('keydown', handleKeys);
    };
  }, [view, ws]);

  const connectWs = (token: string, uid: string) => {
    const wsBase = process.env.NEXT_PUBLIC_WS_URL || '';
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = wsBase.replace(/^https?:\/\//, '').replace(/^wss?:\/\//, '') || window.location.host;
    const url = `${protocol}//${host}/ws/chat?token=${token}&userId=${uid}`;
    const socket = new WebSocket(url);

    socket.onopen = () => { setWs(socket); setError(''); setMessages([]); };
    socket.onmessage = (event) => { try { handleWsMessage(JSON.parse(event.data)); } catch {} };
    socket.onclose = () => {
      setWs(null);
      setTimeout(() => {
        if (roomInfo && userId) connectWs(roomInfo.linkToken, userId);
      }, 3000);
    };
    socket.onerror = () => {};

    return socket;
  };

  const handleWsMessage = (data: any) => {
    switch (data.type) {
      case 'joined':
        setSnsxId(data.snsxId);
        setUsername(data.username);
        setParticipants(data.participants || []);
        setRoomInfo(prev => prev ? { ...prev, participantCount: data.participantCount } : null);
        if (data.roomId) loadMessages(data.roomId);
        break;
      case 'new_message':
        setMessages(prev => [...prev, data.message]);
        break;
      case 'screenshot_alert':
        setMessages(prev => [...prev, data.message]);
        break;
      case 'participant_joined':
      case 'participant_left':
        setParticipants(data.participants);
        break;
      case 'participants_list':
        setParticipants(data.participants);
        break;
      case 'typing':
        setTypingUsers(prev => {
          if (data.isTyping) {
            if (!prev.includes(data.username)) return [...prev, data.username];
            return prev;
          }
          return prev.filter(u => u !== data.username);
        });
        break;
      case 'room_expired':
        setError('Room has expired and all data has been purged.');
        setTimeout(() => { setView('menu'); setRoomInfo(null); ws?.close(); }, 3000);
        break;
      case 'user_removed':
      case 'user_blocked':
        setParticipants(data.participants || []);
        if (data.targetUserId === userId) {
          setView('menu');
          setRoomInfo(null);
          ws?.close();
        }
        break;
      case 'removed':
        setView('menu'); setRoomInfo(null); ws?.close();
        setError(data.message || 'You were removed');
        break;
      case 'blocked':
        setView('menu'); setRoomInfo(null); ws?.close();
        setError(data.message || 'You were blocked');
        break;
      case 'error':
        setError(data.message);
        break;
    }
  };

  const createRoom = async () => {
    if (!createName || !createPassword) return;
    setError('');
    try {
      const token = getToken();
      const body: any = { name: createName, password: createPassword, maxParticipants: parseInt(createMax) || 50 };
      if (createExpiry) {
        const expiryDate = new Date(createExpiry).getTime();
        if (expiryDate > Date.now()) body.expiresAt = expiryDate;
      }
      const r = await fetch('/api/chat/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      if (!r.ok) { const e = await r.json(); throw new Error(e.error); }
      const data = await r.json();
      const info: RoomInfo = {
        roomId: data.roomId, name: data.name, linkToken: data.linkToken,
        password: data.password, adminUserId: userId, isAdmin: true,
        maxParticipants: data.maxParticipants, participantCount: 1,
        expiresAt: data.expiresAt || null,
        localUrl: data.localUrl || `${window.location.origin}/chat/${data.linkToken}`,
        lanUrl: data.lanUrl || '',
      };
      setRoomInfo(info);
      localStorage.setItem(roomPwKey(data.roomId), data.password);
      setView('chat');
      connectWs(data.linkToken, userId);
    } catch (e: any) { setError(e.message); }
  };

  const joinRoom = async () => {
    if (!joinLink || !joinPassword) return;
    setError('');
    try {
      const r = await fetch('/api/chat/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ linkToken: joinLink, password: joinPassword, userId }),
      });
      if (!r.ok) { const e = await r.json(); throw new Error(e.error); }
      const data = await r.json();
      const info: RoomInfo = {
        roomId: data.roomId, name: data.name, linkToken: data.linkToken,
        password: joinPassword, adminUserId: data.adminUserId,
        isAdmin: data.adminUserId === userId,
        maxParticipants: data.maxParticipants, participantCount: data.participantCount,
        expiresAt: data.expiresAt || null,
        localUrl: `${window.location.origin}/chat/${data.linkToken}`,
        lanUrl: '',
      };
      setRoomInfo(info);
      setView('chat');
      connectWs(data.linkToken, userId);
    } catch (e: any) { setError(e.message); }
  };

  const sendMessage = () => {
    if (!inputText.trim() || !ws) return;
    const text = inputText.trim();
    const mentions = extractMentions(text);
    ws.send(JSON.stringify({ type: 'send_message', content: text, mentions }));
    setInputText('');
    ws.send(JSON.stringify({ type: 'typing', isTyping: false }));
    scrollToBottom();
  };

  const extractMentions = (text: string): string[] => {
    const matches = text.match(/@(\w+)/g);
    return matches ? matches.map(m => m.slice(1)) : [];
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setInputText(val);
    ws?.send(JSON.stringify({ type: 'typing', isTyping: val.length > 0 }));
    const lastAt = val.lastIndexOf('@');
    if (lastAt !== -1) {
      const after = val.slice(lastAt + 1);
      if (!after.includes(' ')) {
        setMentionFilter(after); setMentionOpen(true); setMentionIdx(0);
      } else { setMentionOpen(false); }
    } else { setMentionOpen(false); }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (mentionOpen) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setMentionIdx(i => Math.min(i + 1, filteredParticipants.length - 1)); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); setMentionIdx(i => Math.max(i - 1, 0)); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); if (filteredParticipants[mentionIdx]) insertMention(filteredParticipants[mentionIdx]); return; }
      if (e.key === 'Escape') { setMentionOpen(false); return; }
    }
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  const filteredParticipants = participants.filter(p =>
    p.username.toLowerCase().includes(mentionFilter.toLowerCase()) && p.userId !== userId
  );

  const insertMention = (p: Participant) => {
    const lastAt = inputText.lastIndexOf('@');
    const before = inputText.slice(0, lastAt);
    setInputText(`${before}@${p.username} `);
    setMentionOpen(false);
    inputRef.current?.focus();
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !roomInfo) return;
    setPendingFile(files[0]);
    setSecurePw('');
    setShowSecurePw(true);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSecureShare = async () => {
    if (!pendingFile || !securePw || securePw.length < 4 || !roomInfo) {
      setError('Password must be 4+ characters');
      return;
    }
    setError('');
    setShowSecurePw(false);
    try {
      const result = await secureShareEncrypt(pendingFile, securePw);
      const link = `${window.location.origin}/secure-share?code=${result.shareCode}`;
      ws?.send(JSON.stringify({
        type: 'send_message', content: `📦 Secure file: ${result.filename}`,
        mentions: [],
        fileRef: {
          encryptedCode: result.shareCode,
          accessLink: link,
          filename: result.filename,
          fileCount: 1,
          password: securePw,
          message: result.message,
        },
      }));
    } catch (err: any) {
      setError(err.message);
    }
    setPendingFile(null);
    setSecurePw('');
  };

  const loadActivity = async () => {
    if (!roomInfo) return;
    setError('');
    try {
      const token = getToken();
      const r = await fetch(`/api/chat/room/${roomInfo.roomId}/activity?limit=100`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!r.ok) { const e = await r.json(); throw new Error(e.error); }
      setActivities((await r.json()).activities || []);
      setView('activity');
    } catch (e: any) { setError(e.message); }
  };

  const handleRemoveUser = async (targetUserId: string) => {
    if (!roomInfo) return;
    try {
      const token = getToken();
      await fetch(`/api/chat/room/${roomInfo.roomId}/remove-user`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ targetUserId }),
      });
    } catch {}
  };

  const handleBlockUser = async (targetUserId: string) => {
    if (!roomInfo) return;
    try {
      const token = getToken();
      await fetch(`/api/chat/room/${roomInfo.roomId}/block-user`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ targetUserId }),
      });
    } catch {}
  };

  const copyLink = () => {
    if (!roomInfo) return;
    const text = [
      `📍 Local: ${roomInfo.localUrl}`,
      roomInfo.lanUrl ? `🌐 LAN: ${roomInfo.lanUrl}` : null,
      `🔑 Password: ${roomInfo.password}`,
      `🏷️ Token: ${roomInfo.linkToken}`,
      roomInfo.expiresAt ? `⏰ Expires: ${new Date(roomInfo.expiresAt).toLocaleString()}` : null,
    ].filter(Boolean).join('\n');
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  const loadMyRooms = async () => {
    setError('');
    try {
      const token = getToken();
      const r = await fetch('/api/chat/my-rooms', { headers: { Authorization: `Bearer ${token}` } });
      if (!r.ok) throw new Error('Failed to load rooms');
      setMyRooms((await r.json()).rooms || []);
      setView('my_rooms');
    } catch (e: any) { setError(e.message); }
  };

  const rejoinRoom = async (room: MyRoom['room'], linkToken: string, password: string) => {
    const storedPw = localStorage.getItem(roomPwKey(room.id)) || password;
    setJoinLink(linkToken);
    setJoinPassword(storedPw);
    setRoomInfo(null);
    await joinRoomWithDetails(linkToken, storedPw);
  };

  const joinRoomWithDetails = async (token: string, pwd: string) => {
    setError('');
    try {
      const r = await fetch('/api/chat/join', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ linkToken: token, password: pwd, userId }),
      });
      if (!r.ok) { const e = await r.json(); throw new Error(e.error); }
      const data = await r.json();
      setRoomInfo({
        roomId: data.roomId, name: data.name, linkToken: data.linkToken,
        password: pwd, adminUserId: data.adminUserId,
        isAdmin: data.adminUserId === userId,
        maxParticipants: data.maxParticipants, participantCount: data.participantCount,
        expiresAt: data.expiresAt || null,
        localUrl: `${window.location.origin}/chat/${data.linkToken}`,
        lanUrl: '',
      });
      localStorage.setItem(roomPwKey(data.roomId), pwd);
      setView('chat');
      connectWs(data.linkToken, userId);
    } catch (e: any) { setError(e.message); }
  };

  const leaveRoom = () => {
    ws?.close(); setWs(null); setView('menu'); setRoomInfo(null);
    setMessages([]); setParticipants([]); setActivities([]);
  };

  const isExpired = roomInfo?.expiresAt ? Date.now() > roomInfo.expiresAt : false;

  const activityIcon = (t: string) => {
    switch (t) {
      case 'created': return <Plus size={14} />;
      case 'join': return <LogIn size={14} />;
      case 'leave': return <X size={14} />;
      case 'message': return <MessageSquare size={14} />;
      case 'file_share': return <Paperclip size={14} />;
      case 'screenshot': return <AlertTriangle size={14} />;
      case 'removed': return <UserMinus size={14} />;
      case 'blocked': return <Ban size={14} />;
      case 'expired': return <Clock size={14} />;
      default: return <Info size={14} />;
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {error && (
        <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm flex items-center gap-2">
          <AlertTriangle size={16} />
          {error}
          <button onClick={() => setError('')} className="ml-auto hover:text-red-300"><X size={16} /></button>
        </div>
      )}

      {view === 'menu' && (
        <div className="space-y-6">
          <div className="text-center py-8">
            <MessageCircle className="mx-auto mb-4 text-indigo-400" size={48} />
            <h2 className="text-xl font-bold">SNSX Encrypted Chat Rooms</h2>
            <p className="text-[var(--text-secondary)] mt-2 text-sm">
              End-to-end encrypted chat rooms with file sharing, @mentions, and full admin controls
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button onClick={() => setView('create')}
              className="p-6 rounded-xl border border-[var(--border)] bg-[var(--glass-bg)] backdrop-blur-xl hover:border-indigo-500/50 transition-all text-left group">
              <Plus className="mb-2 text-indigo-400 group-hover:scale-110 transition-transform" size={32} />
              <h3 className="font-semibold mb-1">Create a Room</h3>
              <p className="text-sm text-[var(--text-secondary)]">Set password, expiry, participant limit, get a secure link</p>
            </button>
            <button onClick={() => setView('join')}
              className="p-6 rounded-xl border border-[var(--border)] bg-[var(--glass-bg)] backdrop-blur-xl hover:border-indigo-500/50 transition-all text-left group">
              <LogIn className="mb-2 text-indigo-400 group-hover:scale-110 transition-transform" size={32} />
              <h3 className="font-semibold mb-1">Join a Room</h3>
              <p className="text-sm text-[var(--text-secondary)]">Enter a room link or token and password</p>
            </button>
            <button onClick={loadMyRooms}
              className="p-6 rounded-xl border border-[var(--border)] bg-[var(--glass-bg)] backdrop-blur-xl hover:border-indigo-500/50 transition-all text-left group col-span-full">
              <MessageCircle className="mb-2 text-indigo-400 group-hover:scale-110 transition-transform" size={32} />
              <h3 className="font-semibold mb-1">My Rooms</h3>
              <p className="text-sm text-[var(--text-secondary)]">View and re-enter rooms you've joined</p>
            </button>
          </div>
        </div>
      )}

      {view === 'my_rooms' && (
        <div className="space-y-4">
          <button onClick={() => setView('menu')} className="flex items-center gap-1 text-sm text-[var(--text-secondary)] hover:text-white">
            <ChevronLeft size={16} /> Back
          </button>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--glass-bg)] backdrop-blur-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border)] bg-black/20 font-medium text-sm flex items-center gap-2">
              <MessageCircle size={16} /> My Rooms
            </div>
            {myRooms.length === 0 ? (
              <div className="text-center text-[var(--text-secondary)] text-sm py-8">You haven't joined any rooms yet</div>
            ) : (
              myRooms.map(({ room, participantCount }) => (
                <div key={room.id} className="px-4 py-3 border-b border-[var(--border)] last:border-0 flex items-center justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium">{room.name}</div>
                    <div className="text-xs text-[var(--text-secondary)] flex items-center gap-2 mt-0.5">
                      <Users size={11} /> {participantCount}/{room.maxParticipants}
                      {room.expiresAt && <><Clock size={11} /> Expires {new Date(room.expiresAt).toLocaleDateString()}</>}
                    </div>
                  </div>
                  <button onClick={() => rejoinRoom(room, room.linkToken, '')}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-400 text-xs font-medium transition-colors whitespace-nowrap ml-3">
                    <LogIn size={12} className="inline mr-1" /> Re-enter
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {view === 'create' && (
        <div className="max-w-md mx-auto w-full space-y-4">
          <button onClick={() => setView('menu')} className="flex items-center gap-1 text-sm text-[var(--text-secondary)] hover:text-white mb-4">
            <ChevronLeft size={16} /> Back
          </button>
          <div className="p-6 rounded-xl border border-[var(--border)] bg-[var(--glass-bg)] backdrop-blur-xl space-y-4">
            <h3 className="text-lg font-semibold flex items-center gap-2"><Lock size={18} /> Create Chat Room</h3>
            <input value={createName} onChange={e => setCreateName(e.target.value)} placeholder="Room name"
              className="w-full px-3 py-2 rounded-lg bg-black/30 border border-[var(--border)] text-sm focus:outline-none focus:border-indigo-500" />
            <input value={createPassword} onChange={e => setCreatePassword(e.target.value)} type="password" placeholder="Room password"
              className="w-full px-3 py-2 rounded-lg bg-black/30 border border-[var(--border)] text-sm focus:outline-none focus:border-indigo-500" />
            <div>
              <label className="text-xs text-[var(--text-secondary)]">Max participants (1-500)</label>
              <input value={createMax} onChange={e => setCreateMax(e.target.value)} type="number" min="1" max="500"
                className="w-full px-3 py-2 rounded-lg bg-black/30 border border-[var(--border)] text-sm focus:outline-none focus:border-indigo-500" />
            </div>
            <div>
              <label className="text-xs text-[var(--text-secondary)]">Room expiry (optional — room and all data auto-deleted)</label>
              <input value={createExpiry} onChange={e => setCreateExpiry(e.target.value)} type="datetime-local"
                className="w-full px-3 py-2 rounded-lg bg-black/30 border border-[var(--border)] text-sm focus:outline-none focus:border-indigo-500" />
            </div>
            <button onClick={createRoom} disabled={!createName || !createPassword}
              className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 font-medium transition-colors flex items-center justify-center gap-2">
              <Lock size={16} /> Create Room
            </button>
          </div>
        </div>
      )}

      {view === 'join' && (
        <div className="max-w-md mx-auto w-full space-y-4">
          <button onClick={() => setView('menu')} className="flex items-center gap-1 text-sm text-[var(--text-secondary)] hover:text-white mb-4">
            <ChevronLeft size={16} /> Back
          </button>
          <div className="p-6 rounded-xl border border-[var(--border)] bg-[var(--glass-bg)] backdrop-blur-xl space-y-4">
            <h3 className="text-lg font-semibold flex items-center gap-2"><LogIn size={18} /> Join Chat Room</h3>
            <input value={joinLink} onChange={e => setJoinLink(e.target.value)} placeholder="Room link or token"
              className="w-full px-3 py-2 rounded-lg bg-black/30 border border-[var(--border)] text-sm focus:outline-none focus:border-indigo-500" />
            <input value={joinPassword} onChange={e => setJoinPassword(e.target.value)} type="password" placeholder="Room password"
              className="w-full px-3 py-2 rounded-lg bg-black/30 border border-[var(--border)] text-sm focus:outline-none focus:border-indigo-500" />
            <button onClick={joinRoom} disabled={!joinLink || !joinPassword}
              className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 font-medium transition-colors flex items-center justify-center gap-2">
              <LogIn size={16} /> Join Room
            </button>
          </div>
        </div>
      )}

      {view === 'chat' && roomInfo && (
        <div className="flex gap-4 h-[600px]">
          <div className="flex-1 flex flex-col rounded-xl border border-[var(--border)] bg-[var(--glass-bg)] backdrop-blur-xl overflow-hidden">
            <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border)] bg-black/20 shrink-0">
              <button onClick={leaveRoom} className="p-1 hover:bg-white/10 rounded-lg transition-colors">
                <ChevronLeft size={18} />
              </button>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-sm truncate flex items-center gap-2">
                  {roomInfo.name}
                  {isExpired && <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-500/20 text-red-400">Expired</span>}
                </div>
                <div className="text-xs text-[var(--text-secondary)] flex items-center gap-2 flex-wrap">
                  <span>{username} ({snsxId})</span>
                  <span>·</span>
                  <Users size={12} /> {roomInfo.participantCount}/{roomInfo.maxParticipants}
                  {roomInfo.expiresAt && (
                    <><Clock size={12} /> {new Date(roomInfo.expiresAt).toLocaleDateString()}</>
                  )}
                </div>
              </div>
              {roomInfo.isAdmin && (
                <button onClick={loadActivity}
                  className="p-2 rounded-lg hover:bg-white/10 text-[var(--text-secondary)] hover:text-white transition-colors" title="Activity Log">
                  <Activity size={18} />
                </button>
              )}
              <button onClick={() => setShowAdmin(!showAdmin)}
                className={`p-2 rounded-lg transition-colors ${showAdmin ? 'bg-indigo-500/20 text-indigo-400' : 'hover:bg-white/10 text-[var(--text-secondary)]'}`}
                title="Participants">
                <Users size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2" ref={chatContainerRef}>
              {messages.length === 0 && (
                <div className="text-center text-[var(--text-secondary)] text-sm pt-8">
                  <MessageCircle className="mx-auto mb-2 opacity-30" size={32} />
                  <p>No messages yet. Start the conversation!</p>
                  <p className="text-xs mt-1 text-[var(--text-tertiary)]">Type @ to mention someone</p>
                </div>
              )}
              {messages.map((msg) => (
                <div key={msg.id} className={`flex gap-2 ${msg.userId === userId ? 'flex-row-reverse' : ''}`}>
                  <div className={`max-w-[75%] px-3 py-2 rounded-xl text-sm leading-relaxed ${
                    msg.userId === userId
                      ? 'bg-indigo-600/30 border border-indigo-500/20'
                      : msg.type === 'screenshot_alert'
                        ? 'bg-red-900/20 border border-red-500/20'
                        : 'bg-white/5 border border-[var(--border)]'
                  }`}>
                    {msg.userId !== userId && (
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="text-xs font-medium text-indigo-400">{msg.username}</span>
                        <span className="text-[10px] text-[var(--text-tertiary)]">{msg.snsxId}</span>
                      </div>
                    )}
                    <div className="flex items-start gap-2">
                      {msg.type === 'file_share' ? <Paperclip size={14} className="text-blue-400 shrink-0 mt-0.5" /> : msg.type === 'screenshot_alert' ? <AlertTriangle size={14} className="text-red-400 shrink-0 mt-0.5" /> : null}
                      <div className="min-w-0">
                        <span className="whitespace-pre-wrap break-words">{msg.text}</span>
                        {msg.fileRef && (
                          <div className="mt-1.5 space-y-1">
                            <a href={msg.fileRef.accessLink} target="_blank" rel="noopener noreferrer"
                              className="flex items-center gap-2 text-xs text-blue-400 bg-blue-500/10 hover:bg-blue-500/20 rounded-lg px-2 py-1.5 transition-colors">
                              <ExternalLink size={12} />
                              <span className="truncate">{msg.fileRef.filename}</span>
                            </a>
                            <div className="flex items-center gap-2 text-[10px] text-[var(--text-tertiary)] px-1">
                              <span className="font-mono">Code: {msg.fileRef.encryptedCode}</span>
                              {msg.fileRef.password && <span>· PW: {msg.fileRef.password}</span>}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className={`text-[10px] text-[var(--text-tertiary)] mt-1 ${msg.userId === userId ? 'text-right' : ''}`}>
                      {formatTime(msg.timestamp)}
                    </div>
                  </div>
                </div>
              ))}
              <div ref={msgEndRef} />
            </div>

            {showSecurePw && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
                onClick={() => { setShowSecurePw(false); setPendingFile(null); }}>
                <div className="bg-[var(--bg)] border border-indigo-500/30 rounded-xl p-6 max-w-sm mx-4 shadow-2xl space-y-4"
                  onClick={e => e.stopPropagation()}>
                  <h3 className="text-lg font-semibold flex items-center gap-2"><Lock size={18} /> Secure Share</h3>
                  <p className="text-sm text-[var(--text-secondary)]">
                    Set a password for <span className="text-indigo-400 font-medium">{pendingFile?.name}</span>.
                    Share this password with the recipient.
                  </p>
                  <input value={securePw} onChange={e => setSecurePw(e.target.value)}
                    type="password" placeholder="Encryption password (4+ chars)"
                    className="w-full px-3 py-2 rounded-lg bg-black/30 border border-[var(--border)] text-sm focus:outline-none focus:border-indigo-500" />
                  <div className="flex gap-2">
                    <button onClick={() => { setShowSecurePw(false); setPendingFile(null); }}
                      className="flex-1 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-sm font-medium transition-colors">
                      Cancel
                    </button>
                    <button onClick={handleSecureShare} disabled={!securePw || securePw.length < 4}
                      className="flex-1 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-sm font-medium transition-colors flex items-center justify-center gap-2">
                      <Lock size={14} /> Encrypt & Share
                    </button>
                  </div>
                </div>
              </div>
            )}

            {typingUsers.length > 0 && (
              <div className="px-4 py-1 text-xs text-[var(--text-tertiary)] italic">
                {typingUsers.join(', ')} typing{typingUsers.length > 1 ? '' : ''}...
              </div>
            )}

            <div className="relative border-t border-[var(--border)] p-3 bg-black/20">
              {mentionOpen && filteredParticipants.length > 0 && (
                <div className="absolute bottom-full left-3 mb-1 w-64 max-h-40 overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--bg)] shadow-xl z-50">
                  {filteredParticipants.slice(0, 8).map((p, i) => (
                    <button key={p.userId}
                      onClick={() => insertMention(p)}
                      className={`w-full px-3 py-2 text-left text-sm flex items-center gap-2 ${
                        i === mentionIdx ? 'bg-indigo-500/20 text-indigo-300' : 'hover:bg-white/5'
                      }`}>
                      <span className="font-medium">{p.username}</span>
                      <span className="text-[10px] text-[var(--text-tertiary)]">{p.snsxId}</span>
                    </button>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <label className="p-2 rounded-lg hover:bg-white/10 text-[var(--text-secondary)] cursor-pointer transition-colors">
                  <Paperclip size={18} />
                  <input ref={fileInputRef} type="file" multiple onChange={handleFileUpload} className="hidden" />
                </label>
                <textarea ref={inputRef} value={inputText} onChange={handleInputChange} onKeyDown={handleKeyDown}
                  placeholder="Type a message... (@ to mention)"
                  className="flex-1 px-3 py-2 rounded-lg bg-black/30 border border-[var(--border)] text-sm resize-none h-10 max-h-24 focus:outline-none focus:border-indigo-500"
                  rows={1} />
                <button onClick={sendMessage} disabled={!inputText.trim() || !ws}
                  className="p-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 transition-colors">
                  <Send size={18} />
                </button>
              </div>
            </div>
          </div>

          {showAdmin && (
            <div className="w-72 shrink-0 rounded-xl border border-[var(--border)] bg-[var(--glass-bg)] backdrop-blur-xl overflow-hidden flex flex-col">
              <div className="px-4 py-3 border-b border-[var(--border)] bg-black/20 font-medium text-sm flex items-center gap-2">
                <Users size={16} /> Participants ({participants.length})
              </div>
              <div className="flex-1 overflow-y-auto">
                {participants.map(p => (
                  <div key={p.userId} className={`px-4 py-2.5 border-b border-[var(--border)] last:border-0 ${
                    p.userId === userId ? 'bg-indigo-500/5' : ''
                  }`}>
                    <div className="flex items-center justify-between">
                      <div className="min-w-0">
                        <div className="text-sm font-medium flex items-center gap-1.5">
                          {p.username}
                          {p.isAdmin && <Shield size={12} className="text-yellow-400" />}
                          {p.userId === userId && <span className="text-[10px] text-[var(--text-tertiary)]">(you)</span>}
                        </div>
                        <div className="text-[10px] text-[var(--text-tertiary)]">{p.snsxId}</div>
                        <div className="text-[10px] text-[var(--text-tertiary)] truncate">{p.deviceInfo}</div>
                      </div>
                      {roomInfo.isAdmin && p.userId !== userId && (
                        <div className="flex gap-1">
                          <button onClick={() => handleRemoveUser(p.userId)}
                            className="p-1 rounded hover:bg-red-500/20 text-red-400" title="Remove"><UserMinus size={14} /></button>
                          <button onClick={() => handleBlockUser(p.userId)}
                            className="p-1 rounded hover:bg-red-500/20 text-red-400" title="Block"><Ban size={14} /></button>
                        </div>
                      )}
                    </div>
                    <div className="text-[10px] text-[var(--text-tertiary)] mt-1">Joined {formatDate(p.joinedAt)}</div>
                  </div>
                ))}
                {participants.length === 0 && (
                  <div className="text-center text-[var(--text-secondary)] text-sm py-8">No participants</div>
                )}
              </div>
              <div className="p-3 border-t border-[var(--border)] bg-black/20 space-y-2">
                <button onClick={copyLink}
                  className="w-full py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-400 text-xs font-medium transition-colors flex items-center justify-center gap-1">
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  {copied ? 'Copied!' : 'Copy Room Details'}
                </button>
                {roomInfo.isAdmin && (
                  <>
                    <button onClick={loadActivity}
                      className="w-full py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-medium transition-colors flex items-center justify-center gap-1">
                      <Activity size={14} /> View Activity Log
                    </button>
                    <div className="text-[10px] text-[var(--text-tertiary)] px-1 leading-relaxed">
                      <div className="font-medium text-[var(--text-secondary)] mb-1">Room details to share:</div>
                      <div>🔗 {roomInfo.localUrl}</div>
                      {roomInfo.lanUrl && <div>🌐 {roomInfo.lanUrl}</div>}
                      <div>🔑 Password: {roomInfo.password}</div>
                      <div>🏷️ Token: {roomInfo.linkToken}</div>
                      {roomInfo.expiresAt && <div>⏰ Expires: {new Date(roomInfo.expiresAt).toLocaleString()}</div>}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {view === 'activity' && roomInfo && (
        <div className="space-y-4">
          <button onClick={() => setView('chat')} className="flex items-center gap-1 text-sm text-[var(--text-secondary)] hover:text-white">
            <ChevronLeft size={16} /> Back to chat
          </button>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--glass-bg)] backdrop-blur-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border)] bg-black/20 font-medium text-sm flex items-center gap-2">
              <Activity size={16} /> Room Activity Log
            </div>
            <div className="max-h-[500px] overflow-y-auto">
              {activities.map(a => (
                <div key={a.id} className="px-4 py-2.5 border-b border-[var(--border)] last:border-0 text-sm flex items-start gap-3">
                  <span className={`mt-0.5 ${
                    a.type === 'screenshot' ? 'text-red-400' :
                    a.type === 'blocked' || a.type === 'removed' ? 'text-red-400' :
                    a.type === 'created' ? 'text-green-400' :
                    a.type === 'join' ? 'text-blue-400' :
                    a.type === 'expired' ? 'text-red-400' : 'text-[var(--text-secondary)]'
                  }`}>{activityIcon(a.type)}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs">
                        <span className="font-medium text-indigo-400">{a.username}</span>
                        <span className="text-[var(--text-tertiary)] ml-1">({a.snsxId})</span>
                      </span>
                      <span className="text-[10px] text-[var(--text-tertiary)] shrink-0">{formatDate(a.timestamp)}</span>
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] mt-0.5">{a.details}</div>
                    {a.deviceInfo && a.ip && (
                      <div className="text-[10px] text-[var(--text-tertiary)] mt-0.5">{a.deviceInfo} · {a.ip}</div>
                    )}
                  </div>
                </div>
              ))}
              {activities.length === 0 && (
                <div className="text-center text-[var(--text-secondary)] text-sm py-8">No activity recorded</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
