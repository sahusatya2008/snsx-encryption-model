'use client';

import { useState, useEffect } from 'react';
import { getAdminUsers, updateAdminUser, deleteAdminUser } from '@/lib/api';
import { Users, Shield, User, X, Check, AlertCircle, Loader2, Search, Trash2, Edit2, ChevronDown, ChevronUp } from 'lucide-react';

export function AdminUsers() {
  const [users, setUsers] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [editUsername, setEditUsername] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<'admin' | 'user'>('user');
  const [editActive, setEditActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const fetchUsers = () => {
    setLoading(true);
    getAdminUsers()
      .then((r) => { setUsers(r.users); setTotal(r.total); })
      .catch(() => setError('Failed to load users'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchUsers(); }, []);

  const filtered = users.filter(u =>
    u.username.toLowerCase().includes(search.toLowerCase()) ||
    u.email.toLowerCase().includes(search.toLowerCase())
  );

  const startEdit = (u: any) => {
    setEditId(u.id);
    setEditUsername(u.username);
    setEditEmail(u.email);
    setEditRole(u.role);
    setEditActive(u.isActive);
  };

  const saveEdit = async () => {
    if (!editId) return;
    setSaving(true);
    try {
      await updateAdminUser(editId, { username: editUsername, email: editEmail, role: editRole, isActive: editActive });
      setEditId(null);
      fetchUsers();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteAdminUser(id);
      setConfirmDelete(null);
      fetchUsers();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users size={20} className="text-indigo-400" />
          <h2 className="text-lg font-bold font-mono text-white">User Management</h2>
          <span className="text-xs font-mono text-gray-500">({total} total)</span>
        </div>
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search users..."
            className="snsx-input pl-9 w-56 text-xs"
          />
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-mono">
          <AlertCircle size={14} /> {error}
          <button onClick={() => setError('')} className="ml-auto"><X size={14} /></button>
        </div>
      )}

      {loading ? (
        <div className="snsx-card p-8 text-center">
          <Loader2 size={24} className="animate-spin text-indigo-400 mx-auto" />
        </div>
      ) : (
        <div className="snsx-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono">
              <thead>
                <tr className="border-b border-[var(--snsx-border)]">
                  <th className="text-left p-3 text-gray-500 font-normal">User</th>
                  <th className="text-left p-3 text-gray-500 font-normal">Email</th>
                  <th className="text-left p-3 text-gray-500 font-normal">Role</th>
                  <th className="text-left p-3 text-gray-500 font-normal">Status</th>
                  <th className="text-left p-3 text-gray-500 font-normal">Created</th>
                  <th className="text-right p-3 text-gray-500 font-normal">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => (
                  <tr key={u.id} className="border-b border-[var(--snsx-border)] hover:bg-white/[0.01]">
                    {editId === u.id ? (
                      <>
                        <td className="p-2">
                          <input value={editUsername} onChange={(e) => setEditUsername(e.target.value)} className="snsx-input w-full text-xs" />
                        </td>
                        <td className="p-2">
                          <input value={editEmail} onChange={(e) => setEditEmail(e.target.value)} className="snsx-input w-full text-xs" />
                        </td>
                        <td className="p-2">
                          <select value={editRole} onChange={(e) => setEditRole(e.target.value as any)} className="snsx-input text-xs">
                            <option value="user">User</option>
                            <option value="admin">Admin</option>
                          </select>
                        </td>
                        <td className="p-2">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input type="checkbox" checked={editActive} onChange={(e) => setEditActive(e.target.checked)} className="rounded" />
                            <span>{editActive ? 'Active' : 'Inactive'}</span>
                          </label>
                        </td>
                        <td className="p-2 text-gray-500">{new Date(u.createdAt).toLocaleDateString()}</td>
                        <td className="p-2 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button onClick={saveEdit} disabled={saving} className="p-1.5 rounded hover:bg-emerald-500/10 text-emerald-400">
                              {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                            </button>
                            <button onClick={() => setEditId(null)} className="p-1.5 rounded hover:bg-red-500/10 text-red-400">
                              <X size={14} />
                            </button>
                          </div>
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="p-3">
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full bg-indigo-500/20 flex items-center justify-center">
                              <User size={12} className="text-indigo-400" />
                            </div>
                            <span className="text-gray-200">{u.username}</span>
                            {u.role === 'admin' && <Shield size={10} className="text-yellow-400" />}
                          </div>
                        </td>
                        <td className="p-3 text-gray-400">{u.email}</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] ${u.role === 'admin' ? 'bg-yellow-500/10 text-yellow-400' : 'bg-blue-500/10 text-blue-400'}`}>
                            {u.role}
                          </span>
                        </td>
                        <td className="p-3">
                          <span className={`flex items-center gap-1 ${u.isActive ? 'text-emerald-400' : 'text-red-400'}`}>
                            <div className={`w-1.5 h-1.5 rounded-full ${u.isActive ? 'bg-emerald-400' : 'bg-red-400'}`} />
                            {u.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="p-3 text-gray-500">{new Date(u.createdAt).toLocaleDateString()}</td>
                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button onClick={() => startEdit(u)} className="p-1.5 rounded hover:bg-indigo-500/10 text-gray-400 hover:text-indigo-400">
                              <Edit2 size={14} />
                            </button>
                            {u.role !== 'admin' && (
                              confirmDelete === u.id ? (
                                <div className="flex items-center gap-1">
                                  <button onClick={() => handleDelete(u.id)} className="p-1.5 rounded bg-red-500/20 text-red-400">
                                    <Trash2 size={14} />
                                  </button>
                                  <button onClick={() => setConfirmDelete(null)} className="p-1.5 rounded hover:bg-white/5 text-gray-500">
                                    <X size={14} />
                                  </button>
                                </div>
                              ) : (
                                <button onClick={() => setConfirmDelete(u.id)} className="p-1.5 rounded hover:bg-red-500/10 text-gray-400 hover:text-red-400">
                                  <Trash2 size={14} />
                                </button>
                              )
                            )}
                          </div>
                        </td>
                      </>
                    )}
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr><td colSpan={6} className="p-8 text-center text-gray-500">No users found</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
