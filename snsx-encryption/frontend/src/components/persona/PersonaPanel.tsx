'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { User, Plus, Trash2, Copy, Search, Globe, Key, Mail, Shield, AlertTriangle } from 'lucide-react';
import { personaCreate, personaList, personaGet, personaDelete } from '@/lib/api';

export function PersonaPanel() {
  const [tab, setTab] = useState<'list' | 'create'>('list');
  const [site, setSite] = useState('');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [memo, setMemo] = useState('');
  const [tags, setTags] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [personas, setPersonas] = useState<any[]>([]);
  const [createdPersona, setCreatedPersona] = useState<any>(null);
  const [searchQ, setSearchQ] = useState('');
  const [revealedIds, setRevealedIds] = useState<Set<string>>(new Set());
  const [passwords, setPasswords] = useState<Map<string, string>>(new Map());

  useEffect(() => { loadPersonas(); }, []);

  const loadPersonas = async () => {
    try {
      const res = await personaList();
      setPersonas(res.personas || []);
    } catch { /* ignore */ }
  };

  const handleCreate = async () => {
    if (!site) { setError('Site is required'); return; }
    setLoading(true); setError(''); setCreatedPersona(null);
    try {
      const res = await personaCreate(site, name || undefined, username || undefined, memo || undefined, undefined, tags ? tags.split(',').map(t => t.trim()) : undefined);
      setCreatedPersona(res);
      await loadPersonas();
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  };

  const handleReveal = async (id: string) => {
    if (revealedIds.has(id)) { revealedIds.delete(id); setRevealedIds(new Set(revealedIds)); return; }
    try {
      const res = await personaGet(id, true);
      setPasswords(new Map(passwords.set(id, res.persona.password)));
      setRevealedIds(new Set(Array.from(revealedIds).concat([id])));
    } catch { /* ignore */ }
  };

  const handleDelete = async (id: string) => {
    try { await personaDelete(id); await loadPersonas(); } catch { /* ignore */ }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">SNSX Persona</h2>
          <p className="text-[11px] font-mono text-gray-500 mt-0.5">
            Unique identities for every website — compartmentalize your digital life
          </p>
        </div>
        <div className="flex items-center gap-2">
          <User size={16} className="text-cyan-400" />
          <span className="text-[10px] font-mono text-cyan-400">Identity Compartmentalization</span>
        </div>
      </div>

      <div className="flex gap-1.5">
        {(['list', 'create'] as const).map(t => (
          <button key={t} onClick={() => { setTab(t); setError(''); setCreatedPersona(null); }}
            className={`flex-1 py-2.5 rounded-lg text-[10px] font-mono border transition-colors flex items-center justify-center gap-1.5 ${
              tab === t
                ? 'border-cyan-500/50 bg-cyan-500/[0.06] text-cyan-400'
                : 'border-white/[0.06] text-gray-500 hover:text-gray-400'
            }`}
          >
            {t === 'list' ? <User size={12} /> : <Plus size={12} />}
            {t === 'list' ? 'My Personas' : 'Create Persona'}
          </button>
        ))}
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 flex items-start gap-2">
          <AlertTriangle size={14} className="text-red-400 mt-0.5 shrink-0" />
          <p className="text-[10px] font-mono text-red-400">{error}</p>
        </div>
      )}

      {tab === 'create' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-4">
            <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-4">
              <h3 className="text-[9px] font-mono text-gray-500 uppercase tracking-wider mb-3">New Identity</h3>
              <div className="space-y-3">
                <div>
                  <label className="text-[8px] font-mono text-gray-500 uppercase">Site *</label>
                  <div className="relative mt-1">
                    <Globe size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                    <input value={site} onChange={e => setSite(e.target.value)}
                      placeholder="e.g., github.com, amazon.com"
                      className="w-full pl-8 pr-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 placeholder-gray-600 focus:outline-none focus:border-cyan-500/50"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[8px] font-mono text-gray-500 uppercase">Display Name</label>
                  <input value={name} onChange={e => setName(e.target.value)}
                    placeholder="e.g., My GitHub Account"
                    className="w-full mt-1 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 placeholder-gray-600 focus:outline-none focus:border-cyan-500/50"
                  />
                </div>
                <div>
                  <label className="text-[8px] font-mono text-gray-500 uppercase">Username</label>
                  <input value={username} onChange={e => setUsername(e.target.value)}
                    placeholder="Your username on the site"
                    className="w-full mt-1 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 placeholder-gray-600 focus:outline-none focus:border-cyan-500/50"
                  />
                </div>
                <div>
                  <label className="text-[8px] font-mono text-gray-500 uppercase">Memo</label>
                  <input value={memo} onChange={e => setMemo(e.target.value)}
                    placeholder="e.g., Created for freelance work"
                    className="w-full mt-1 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 placeholder-gray-600 focus:outline-none focus:border-cyan-500/50"
                  />
                </div>
                <div>
                  <label className="text-[8px] font-mono text-gray-500 uppercase">Tags (comma-separated)</label>
                  <input value={tags} onChange={e => setTags(e.target.value)}
                    placeholder="work, personal, finance"
                    className="w-full mt-1 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 placeholder-gray-600 focus:outline-none focus:border-cyan-500/50"
                  />
                </div>
              </div>
            </div>

            <button onClick={handleCreate} disabled={loading}
              className="w-full py-3 rounded-lg border border-cyan-500/30 bg-cyan-500/[0.06] text-[10px] font-mono text-cyan-400 hover:bg-cyan-500/[0.1] transition-colors disabled:opacity-40 flex items-center justify-center gap-2"
            >
              {loading ? (
                <><motion.svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                  animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}>
                  <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83" strokeLinecap="round" />
                </motion.svg> Creating...</>
              ) : (<><Plus size={14} /> Create Persona</>)}
            </button>
          </div>

          <div className="space-y-4">
            {createdPersona && (
              <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-lg p-4">
                <h3 className="text-[9px] font-mono text-emerald-400 uppercase tracking-wider mb-3">⚠️ Save This — Shown Once</h3>
                <div className="space-y-2">
                  <div className="bg-white/[0.03] border border-white/[0.06] rounded p-2 flex items-center justify-between">
                    <span className="text-[8px] font-mono text-gray-400">Site</span>
                    <span className="text-[10px] font-mono text-white/90">{createdPersona.site}</span>
                  </div>
                  <div className="bg-white/[0.03] border border-white/[0.06] rounded p-2 flex items-center justify-between">
                    <span className="text-[8px] font-mono text-gray-400">Email Alias</span>
                    <div className="flex items-center gap-1">
                      <span className="text-[10px] font-mono text-white/90">{createdPersona.emailAlias}</span>
                      <button onClick={() => copyToClipboard(createdPersona.emailAlias)} className="text-gray-500 hover:text-cyan-400"><Copy size={10} /></button>
                    </div>
                  </div>
                  <div className="bg-white/[0.03] border border-white/[0.06] rounded p-2 flex items-center justify-between">
                    <span className="text-[8px] font-mono text-gray-400">Password</span>
                    <div className="flex items-center gap-1">
                      <span className="text-[10px] font-mono text-cyan-400">{createdPersona.password}</span>
                      <button onClick={() => copyToClipboard(createdPersona.password)} className="text-gray-500 hover:text-cyan-400"><Copy size={10} /></button>
                    </div>
                  </div>
                </div>
                <p className="text-[7px] font-mono text-gray-600 mt-3">The password is encrypted at rest. You can reveal it later from the list.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'list' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
              <input value={searchQ} onChange={e => setSearchQ(e.target.value)}
                placeholder="Search personas..."
                className="w-full pl-8 pr-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono text-white/90 placeholder-gray-600 focus:outline-none focus:border-cyan-500/50"
              />
            </div>
            <span className="text-[9px] font-mono text-gray-500">{personas.length} identities</span>
          </div>

          {personas.length === 0 ? (
            <div className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-8 text-center">
              <User size={32} className="mx-auto text-gray-600 mb-3" />
              <p className="text-[11px] font-mono text-gray-500">No personas yet. Create unique identities for each site you use.</p>
            </div>
          ) : (
            personas.map((p: any) => (
              <div key={p.id} className="bg-white/[0.02] border border-white/[0.04] rounded-lg p-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Shield size={14} className={p.breached ? 'text-red-400' : 'text-emerald-400'} />
                    <span className="text-[11px] font-mono text-white/90">{p.name}</span>
                    <span className="text-[8px] font-mono text-gray-500">{p.site}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => handleReveal(p.id)} className="text-gray-500 hover:text-cyan-400" title="Show password">
                      <Key size={12} />
                    </button>
                    <button onClick={() => handleDelete(p.id)} className="text-gray-500 hover:text-red-400">
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-[8px] font-mono text-gray-500">
                  <span className="flex items-center gap-1"><Mail size={10} /> {p.emailAlias}</span>
                  {revealedIds.has(p.id) && passwords.has(p.id) && (
                    <span className="flex items-center gap-1 text-cyan-400">
                      <Key size={10} /> {passwords.get(p.id)}
                    </span>
                  )}
                  {p.tags?.length > 0 && p.tags.map((t: string) => (
                    <span key={t} className="px-1 py-0.5 rounded bg-white/[0.04] text-gray-500">{t}</span>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
