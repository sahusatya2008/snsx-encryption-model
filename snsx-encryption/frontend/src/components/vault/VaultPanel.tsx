'use client';

import { useState, useEffect, useCallback } from 'react';
import { Database, Lock, Clock, Trash2, Share2, Download, Eye, Plus, X, Loader2 } from 'lucide-react';
import { getVaultItems, storeVaultItem, destroyVaultItem, shareVaultItem } from '@/lib/api';

interface VaultItem {
  id: string;
  name: string;
  type: string;
  size: number;
  encrypted: boolean;
  createdAt: number;
}

export function VaultPanel() {
  const [items, setItems] = useState<VaultItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showNewEntry, setShowNewEntry] = useState(false);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState('text/plain');
  const [newData, setNewData] = useState('');
  const [creating, setCreating] = useState(false);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getVaultItems();
      setItems(result.items || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const handleCreate = async () => {
    if (!newName || !newData) return;
    setCreating(true);
    try {
      await storeVaultItem(newName, newType, newData, false, null as any);
      setShowNewEntry(false);
      setNewName('');
      setNewType('text/plain');
      setNewData('');
      await fetchItems();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleDestroy = async (id: string) => {
    try {
      await destroyVaultItem(id);
      await fetchItems();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleShare = async (id: string) => {
    try {
      const result = await shareVaultItem(id);
      await navigator.clipboard.writeText(result.shareToken);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const formatDate = (ts: number) => {
    return new Date(ts).toLocaleDateString('en-US', {
      year: 'numeric', month: 'short', day: 'numeric',
    });
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-amber-500/10">
            <Database size={20} className="text-amber-400" />
          </div>
          <div>
            <h2 className="text-lg font-bold font-mono text-white">Secure Vault</h2>
            <p className="text-xs font-mono text-gray-500">
              {loading ? 'Loading...' : `${items.length} encrypted items`}
            </p>
          </div>
        </div>
        <button
          onClick={() => setShowNewEntry(true)}
          className="snsx-button-primary text-sm flex items-center gap-2"
        >
          <Plus size={16} /> New Entry
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-500/10 text-red-400 text-sm font-mono border border-red-500/20">
          {error}
        </div>
      )}

      {loading ? (
        <div className="snsx-card p-12 flex items-center justify-center">
          <Loader2 size={24} className="animate-spin text-gray-500" />
        </div>
      ) : items.length === 0 ? (
        <div className="snsx-card p-12 text-center">
          <Database size={40} className="text-gray-600 mx-auto mb-3" />
          <p className="text-sm font-mono text-gray-500">No vault items yet</p>
          <p className="text-xs font-mono text-gray-600 mt-1">Add your first encrypted entry</p>
        </div>
      ) : (
        <div className="snsx-card overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[var(--snsx-border)]">
                <th className="text-left p-4 text-xs font-mono text-gray-500 uppercase">Name</th>
                <th className="text-left p-4 text-xs font-mono text-gray-500 uppercase hidden md:table-cell">Type</th>
                <th className="text-left p-4 text-xs font-mono text-gray-500 uppercase hidden sm:table-cell">Size</th>
                <th className="text-left p-4 text-xs font-mono text-gray-500 uppercase hidden lg:table-cell">Created</th>
                <th className="text-right p-4 text-xs font-mono text-gray-500 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-b border-[var(--snsx-border)]/50 hover:bg-white/[0.02]">
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      <Lock size={14} className="text-emerald-400" />
                      <span className="text-sm font-mono text-gray-300">{item.name}</span>
                    </div>
                  </td>
                  <td className="p-4 hidden md:table-cell">
                    <span className="text-xs font-mono text-gray-500">{item.type}</span>
                  </td>
                  <td className="p-4 hidden sm:table-cell">
                    <span className="text-xs font-mono text-gray-500">{formatSize(item.size)}</span>
                  </td>
                  <td className="p-4 hidden lg:table-cell">
                    <span className="text-xs font-mono text-gray-500">{formatDate(item.createdAt)}</span>
                  </td>
                  <td className="p-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => handleShare(item.id)}
                        className="p-1.5 hover:bg-white/5 rounded"
                        title="Copy share token"
                      >
                        <Share2 size={14} className="text-gray-400" />
                      </button>
                      <button
                        onClick={() => handleDestroy(item.id)}
                        className="p-1.5 hover:bg-red-500/10 rounded"
                        title="Destroy"
                      >
                        <Trash2 size={14} className="text-gray-400 hover:text-red-400" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showNewEntry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="snsx-card p-6 w-full max-w-md mx-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold font-mono text-white">New Vault Entry</h3>
              <button onClick={() => setShowNewEntry(false)} className="p-1 hover:bg-white/5 rounded">
                <X size={16} className="text-gray-400" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-mono text-gray-400 mb-1 block">Name</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. secret_document.pdf"
                  className="snsx-input w-full"
                />
              </div>
              <div>
                <label className="text-xs font-mono text-gray-400 mb-1 block">Type</label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value)}
                  className="snsx-input w-full"
                >
                  <option value="text/plain">Text</option>
                  <option value="application/pdf">PDF</option>
                  <option value="application/zip">Archive</option>
                  <option value="image/png">Image</option>
                  <option value="application/snsx">SNSX Encrypted</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-mono text-gray-400 mb-1 block">Data (placeholder content)</label>
                <textarea
                  value={newData}
                  onChange={(e) => setNewData(e.target.value)}
                  placeholder="Enter content to store..."
                  rows={3}
                  className="snsx-input w-full resize-none font-mono text-sm"
                />
              </div>
              <button
                onClick={handleCreate}
                disabled={creating || !newName || !newData}
                className="w-full snsx-button snsx-button-primary"
              >
                {creating ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 size={14} className="animate-spin" /> Storing...
                  </span>
                ) : (
                  'Store in Vault'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
