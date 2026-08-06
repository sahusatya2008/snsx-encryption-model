'use client';

import { useState, useCallback, useEffect } from 'react';
import {
  Layers, Settings, Key, Shield, Lock, Unlock, ArrowRight,
  ArrowUp, ArrowDown, Loader2, CheckCircle, AlertTriangle, Copy,
  ToggleLeft, ToggleRight, Plus, Trash2, ChevronDown, Save,
  RefreshCw, Eye, EyeOff, Workflow,
} from 'lucide-react';
import { getComposerRecipes, composerEncrypt, composerDecrypt, generateKey } from '@/lib/api';

const LAYER_NAMES: Record<number, string> = {
  0: 'Symbolic Transformation',
  1: 'Dynamic Encoding',
  2: 'Recursive Permutation',
  3: 'Data Fragmentation',
  4: 'Entropy Reshaping',
  5: 'Matrix Mutation',
  6: 'Bit Displacement',
  7: 'Memory State Obfuscation',
  8: 'Context-Dependent Scrambling',
  9: 'Recursive State Lock',
};

interface LayerConfig {
  id: number;
  enabled: boolean;
  params: {
    rounds: number;
    keyDerivationRounds: number;
    entropyAmplification: number;
    [key: string]: number;
  };
}

interface Recipe {
  name: string;
  id: string;
  layers: LayerConfig[];
}

const DEFAULT_LAYERS: LayerConfig[] = Array.from({ length: 10 }, (_, i) => ({
  id: i,
  enabled: true,
  params: {
    rounds: 16,
    keyDerivationRounds: 4,
    entropyAmplification: 8,
  },
}));

function keyStrength(k: string): { label: string; color: string; score: number } {
  if (!k || k.length < 8) return { label: 'Too Short', color: 'text-red-400', score: 0 };
  let score = 0;
  if (k.length >= 16) score += 30;
  else if (k.length >= 12) score += 20;
  else if (k.length >= 8) score += 10;
  if (/[a-z]/.test(k)) score += 15;
  if (/[A-Z]/.test(k)) score += 15;
  if (/[0-9]/.test(k)) score += 15;
  if (/[^a-zA-Z0-9]/.test(k)) score += 25;
  if (k.length >= 32) score += 20;
  const clamped = Math.min(100, score);
  if (clamped >= 80) return { label: 'Very Strong', color: 'text-emerald-400', score: clamped };
  if (clamped >= 60) return { label: 'Strong', color: 'text-cyan-400', score: clamped };
  if (clamped >= 40) return { label: 'Moderate', color: 'text-yellow-400', score: clamped };
  return { label: 'Weak', color: 'text-orange-400', score: clamped };
}

export default function LayerComposer() {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>('');
  const [layers, setLayers] = useState<LayerConfig[]>(DEFAULT_LAYERS);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [keyMaterial, setKeyMaterial] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [plaintext, setPlaintext] = useState('');
  const [ciphertext, setCiphertext] = useState('');
  const [decryptedOutput, setDecryptedOutput] = useState('');
  const [processing, setProcessing] = useState(false);
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [statusMsg, setStatusMsg] = useState('');
  const [lastResult, setLastResult] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'encrypt' | 'decrypt'>('encrypt');

  const [customRecipes, setCustomRecipes] = useState<Recipe[]>([]);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [customRecipeName, setCustomRecipeName] = useState('');

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await getComposerRecipes();
        if (!mounted) return;
        const recipeList: Recipe[] = (data.recipes || data || []).map((r: any, idx: number) => ({
          name: r.name || `Recipe ${idx + 1}`,
          id: r.id || r.name || `recipe-${idx}`,
          layers: (r.layers || DEFAULT_LAYERS).map((l: any) => ({
            id: l.id,
            enabled: l.enabled ?? true,
            params: {
              rounds: l.params?.rounds ?? 16,
              keyDerivationRounds: l.params?.keyDerivationRounds ?? 4,
              entropyAmplification: l.params?.entropyAmplification ?? 8,
              ...l.params,
            },
          })),
        }));
        setRecipes(recipeList);
        if (recipeList.length > 0) {
          setSelectedRecipeId(recipeList[0].id);
          setLayers(recipeList[0].layers);
        }
      } catch (err: any) {
        setLoadError(err.message || 'Failed to load recipes');
        const fallback: Recipe[] = [
          { name: 'Standard', id: 'standard', layers: DEFAULT_LAYERS },
          { name: 'High Security', id: 'high-security', layers: DEFAULT_LAYERS.map(l => ({ ...l, params: { ...l.params, rounds: 32, keyDerivationRounds: 8, entropyAmplification: 16 } })) },
          { name: 'Fast', id: 'fast', layers: DEFAULT_LAYERS.map((l, i) => ({ ...l, enabled: i < 5, params: { ...l.params, rounds: 8, keyDerivationRounds: 2, entropyAmplification: 4 } })) },
        ];
        setRecipes(fallback);
        setSelectedRecipeId(fallback[0].id);
        setLayers(fallback[0].layers);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  const handleRecipeChange = useCallback((id: string) => {
    setSelectedRecipeId(id);
    const all = [...recipes, ...customRecipes];
    const r = all.find(rec => rec.id === id);
    if (r) setLayers(r.layers);
  }, [recipes, customRecipes]);

  const toggleLayer = useCallback((id: number) => {
    setLayers(prev => prev.map(l => l.id === id ? { ...l, enabled: !l.enabled } : l));
  }, []);

  const moveLayer = useCallback((id: number, direction: 'up' | 'down') => {
    setLayers(prev => {
      const idx = prev.findIndex(l => l.id === id);
      if (idx === -1) return prev;
      const newIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (newIdx < 0 || newIdx >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[newIdx]] = [next[newIdx], next[idx]];
      return next;
    });
  }, []);

  const updateLayerParam = useCallback((id: number, param: string, value: number) => {
    setLayers(prev => prev.map(l => l.id === id ? { ...l, params: { ...l.params, [param]: value } } : l));
  }, []);

  const handleGenerateKey = useCallback(async () => {
    setKeyMaterial(await generateKey(32));
  }, []);

  const handleEncrypt = useCallback(async () => {
    if (!plaintext || !keyMaterial || keyMaterial.length < 8) return;
    setProcessing(true);
    setStatus('idle');
    setCiphertext('');
    setDecryptedOutput('');
    try {
      const recipePayload = {
        name: 'custom',
        layers: layers.filter(l => l.enabled).map(l => ({
          id: l.id,
          params: l.params,
        })),
      };
      const result = await composerEncrypt(recipePayload, keyMaterial, plaintext);
      setLastResult(result);
      const hex = result.encryptedPayload?.ciphertext || result.ciphertext || '';
      setCiphertext(hex);
      setStatusMsg(`Encrypted | ${result.layers || layers.filter(l => l.enabled).length} active layers | ${result.originalSize || plaintext.length}B`);
      setStatus('success');
    } catch (err: any) {
      setStatus('error');
      setStatusMsg(err.message || 'Encryption failed');
    } finally {
      setProcessing(false);
    }
  }, [plaintext, keyMaterial, layers]);

  const handleDecrypt = useCallback(async () => {
    if (!ciphertext || !keyMaterial || keyMaterial.length < 8) return;
    setProcessing(true);
    setStatus('idle');
    setDecryptedOutput('');
    try {
      const recipePayload = {
        name: 'custom',
        layers: layers.filter(l => l.enabled).map(l => ({
          id: l.id,
          params: l.params,
        })),
      };
      const result = await composerDecrypt(recipePayload, keyMaterial, lastResult?.encryptedPayload || { ciphertext });
      setDecryptedOutput(result.data || result.plaintext || '');
      setStatusMsg('Decrypted successfully');
      setStatus('success');
    } catch (err: any) {
      setStatus('error');
      setStatusMsg(err.message || 'Decryption failed');
    } finally {
      setProcessing(false);
    }
  }, [ciphertext, keyMaterial, layers, lastResult]);

  const copyToClipboard = useCallback((text: string) => {
    navigator.clipboard.writeText(text);
  }, []);

  const saveCustomRecipe = useCallback(() => {
    if (!customRecipeName.trim()) return;
    const recipe: Recipe = {
      name: customRecipeName.trim(),
      id: `custom-${Date.now()}`,
      layers: [...layers],
    };
    setCustomRecipes(prev => [...prev, recipe]);
    setSelectedRecipeId(recipe.id);
    setCustomRecipeName('');
    setShowSaveDialog(false);
    setStatus('success');
    setStatusMsg(`Recipe "${recipe.name}" saved locally`);
  }, [customRecipeName, layers]);

  const deleteCustomRecipe = useCallback((id: string) => {
    setCustomRecipes(prev => prev.filter(r => r.id !== id));
    if (selectedRecipeId === id && recipes.length > 0) {
      setSelectedRecipeId(recipes[0].id);
      setLayers(recipes[0].layers);
    }
  }, [selectedRecipeId, recipes]);

  const activeLayers = layers.filter(l => l.enabled);
  const ks = keyStrength(keyMaterial);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 mb-2">
        <div className="p-2 rounded-lg bg-purple-500/10">
          <Layers size={20} className="text-purple-400" />
        </div>
        <div>
          <h2 className="text-lg font-bold font-mono text-white snsx-text-gradient">
            Visual Encryption Composer
          </h2>
          <p className="text-xs font-mono text-gray-500 flex items-center gap-1">
            <Workflow size={10} />
            Layer Designer — Build custom encryption pipelines
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 space-y-6">
          <div className="snsx-card p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-mono font-semibold text-gray-300 flex items-center gap-2">
                <Settings size={14} />
                Recipe Selection
              </h3>
              <button
                onClick={() => setShowSaveDialog(!showSaveDialog)}
                className="snsx-button-ghost text-xs px-3 py-1.5 flex items-center gap-1"
              >
                <Save size={12} />
                Save Custom
              </button>
            </div>

            <div className="flex gap-2 items-center">
              <select
                value={selectedRecipeId}
                onChange={(e) => handleRecipeChange(e.target.value)}
                className="snsx-input flex-1"
                disabled={loading}
              >
                {recipes.length > 0 && (
                  <optgroup label="Server Recipes">
                    {recipes.map(r => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </optgroup>
                )}
                {customRecipes.length > 0 && (
                  <optgroup label="Custom Recipes">
                    {customRecipes.map(r => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </optgroup>
                )}
              </select>
              {selectedRecipeId && customRecipes.some(r => r.id === selectedRecipeId) && (
                <button
                  onClick={() => deleteCustomRecipe(selectedRecipeId)}
                  className="p-2 rounded-lg text-red-400 hover:bg-red-500/10 transition-colors"
                  title="Delete custom recipe"
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>

            {showSaveDialog && (
              <div className="mt-3 p-3 rounded-lg bg-white/[0.03] border border-[var(--snsx-border)] flex gap-2">
                <input
                  type="text"
                  value={customRecipeName}
                  onChange={(e) => setCustomRecipeName(e.target.value)}
                  placeholder="Recipe name..."
                  className="snsx-input flex-1 text-xs"
                  onKeyDown={(e) => e.key === 'Enter' && saveCustomRecipe()}
                />
                <button
                  onClick={saveCustomRecipe}
                  disabled={!customRecipeName.trim()}
                  className="snsx-button-primary text-xs px-3 py-1.5"
                >
                  Save
                </button>
                <button
                  onClick={() => { setShowSaveDialog(false); setCustomRecipeName(''); }}
                  className="snsx-button-ghost text-xs px-3 py-1.5"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          <div className="snsx-card p-4">
            <h3 className="text-sm font-mono font-semibold text-gray-300 flex items-center gap-2 mb-4">
              <Workflow size={14} />
              Pipeline Flow
              <span className="text-[10px] text-gray-600 font-normal ml-auto">
                {activeLayers.length} of {layers.length} active
              </span>
            </h3>

            <div className="flex items-start gap-0 overflow-x-auto pb-2">
              <div className="flex items-center gap-1 min-w-max">
                <div className="px-3 py-2 rounded-lg bg-gradient-to-br from-indigo-600/20 to-indigo-500/10 border border-indigo-500/30 text-center">
                  <div className="text-[10px] font-mono font-bold text-indigo-300">INPUT</div>
                  <div className="text-[9px] font-mono text-indigo-400/60">plaintext</div>
                </div>
                <ArrowRight size={12} className="text-gray-600 mx-1 flex-shrink-0" />
                {layers.map((layer, i) => (
                  <div key={layer.id} className="flex items-center">
                    <div
                      className={`relative px-3 py-2 rounded-lg border text-center min-w-[120px] transition-all duration-200 ${
                        layer.enabled
                          ? 'bg-gradient-to-br from-purple-600/20 to-purple-500/10 border-purple-500/30'
                          : 'bg-white/[0.02] border-white/5 opacity-40'
                      }`}
                    >
                      <div className="absolute -top-1 -right-1">
                        <div className={`w-2 h-2 rounded-full ${
                          layer.enabled ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.5)]' : 'bg-gray-600'
                        }`} />
                      </div>
                      <div className="text-[10px] font-mono font-bold text-white/90 truncate">
                        {LAYER_NAMES[layer.id] || `Layer ${layer.id}`}
                      </div>
                      <div className="text-[9px] font-mono text-purple-300/60 mt-0.5">
                        L{layer.id} · {layer.params.rounds}r
                      </div>
                      <div className="text-[8px] font-mono text-gray-600 mt-0.5">
                        kdf:{layer.params.keyDerivationRounds} · ent:{layer.params.entropyAmplification}
                      </div>
                    </div>
                    {i < layers.length - 1 && (
                      <ArrowRight size={10} className="text-gray-700 mx-0.5 flex-shrink-0" />
                    )}
                  </div>
                ))}
                <ArrowRight size={12} className="text-gray-600 mx-1 flex-shrink-0" />
                <div className="px-3 py-2 rounded-lg bg-gradient-to-br from-emerald-600/20 to-emerald-500/10 border border-emerald-500/30 text-center">
                  <div className="text-[10px] font-mono font-bold text-emerald-300">OUTPUT</div>
                  <div className="text-[9px] font-mono text-emerald-400/60">ciphertext</div>
                </div>
              </div>
            </div>
          </div>

          <div className="snsx-card p-4">
            <h3 className="text-sm font-mono font-semibold text-gray-300 flex items-center gap-2 mb-4">
              <Layers size={14} />
              Layer Configuration
            </h3>

            <div className="space-y-2 max-h-[480px] overflow-y-auto pr-1">
              {layers.map((layer, idx) => (
                <div
                  key={layer.id}
                  className={`p-3 rounded-lg border transition-all duration-200 ${
                    layer.enabled
                      ? 'bg-white/[0.03] border-purple-500/20'
                      : 'bg-white/[0.01] border-white/5 opacity-50'
                  }`}
                >
                  <div className="flex items-center gap-3 mb-2">
                    <button
                      onClick={() => toggleLayer(layer.id)}
                      className="flex-shrink-0"
                      title={layer.enabled ? 'Disable layer' : 'Enable layer'}
                    >
                      {layer.enabled ? (
                        <ToggleRight size={20} className="text-purple-400" />
                      ) : (
                        <ToggleLeft size={20} className="text-gray-600" />
                      )}
                    </button>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-mono font-bold ${layer.enabled ? 'text-white' : 'text-gray-500'}`}>
                          L{layer.id}
                        </span>
                        <span className={`text-xs font-mono truncate ${layer.enabled ? 'text-gray-300' : 'text-gray-600'}`}>
                          {LAYER_NAMES[layer.id]}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => moveLayer(layer.id, 'up')}
                        disabled={idx === 0}
                        className="p-1 rounded text-gray-600 hover:text-gray-300 hover:bg-white/5 disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
                        title="Move up"
                      >
                        <ArrowUp size={12} />
                      </button>
                      <button
                        onClick={() => moveLayer(layer.id, 'down')}
                        disabled={idx === layers.length - 1}
                        className="p-1 rounded text-gray-600 hover:text-gray-300 hover:bg-white/5 disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
                        title="Move down"
                      >
                        <ArrowDown size={12} />
                      </button>
                    </div>
                  </div>

                  {layer.enabled && (
                    <div className="grid grid-cols-3 gap-3 ml-8">
                      <div>
                        <label className="text-[10px] font-mono text-gray-500 block mb-1">
                          Rounds: <span className="text-purple-300">{layer.params.rounds}</span>
                        </label>
                        <input
                          type="range"
                          min="1"
                          max="64"
                          value={layer.params.rounds}
                          onChange={(e) => updateLayerParam(layer.id, 'rounds', parseInt(e.target.value))}
                          className="w-full accent-purple-500 h-1"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-mono text-gray-500 block mb-1">
                          KDF Rounds: <span className="text-cyan-300">{layer.params.keyDerivationRounds}</span>
                        </label>
                        <input
                          type="range"
                          min="1"
                          max="16"
                          value={layer.params.keyDerivationRounds}
                          onChange={(e) => updateLayerParam(layer.id, 'keyDerivationRounds', parseInt(e.target.value))}
                          className="w-full accent-cyan-500 h-1"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-mono text-gray-500 block mb-1">
                          Entropy: <span className="text-emerald-300">{layer.params.entropyAmplification}x</span>
                        </label>
                        <input
                          type="range"
                          min="1"
                          max="20"
                          value={layer.params.entropyAmplification}
                          onChange={(e) => updateLayerParam(layer.id, 'entropyAmplification', parseInt(e.target.value))}
                          className="w-full accent-emerald-500 h-1"
                        />
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="snsx-card p-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 rounded-lg bg-indigo-500/10">
                <Key size={16} className="text-indigo-400" />
              </div>
              <h3 className="text-sm font-mono font-semibold text-gray-300">Key Material</h3>
            </div>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={keyMaterial}
                  onChange={(e) => setKeyMaterial(e.target.value)}
                  placeholder="Enter key (min 8 chars)..."
                  className="snsx-input w-full pr-8"
                />
                <button
                  onClick={() => setShowKey(!showKey)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-600 hover:text-gray-300"
                >
                  {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
              <button onClick={handleGenerateKey} className="snsx-button-ghost text-xs px-2" title="Generate random key">
                <RefreshCw size={14} />
              </button>
            </div>
            {keyMaterial.length >= 8 && (
              <div className="flex items-center gap-2 mt-2">
                <div className="flex-1 h-1 bg-white/10 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      ks.score >= 80 ? 'bg-emerald-400' : ks.score >= 60 ? 'bg-cyan-400' : ks.score >= 40 ? 'bg-yellow-400' : 'bg-orange-400'
                    }`}
                    style={{ width: `${ks.score}%` }}
                  />
                </div>
                <span className={`text-[10px] font-mono ${ks.color}`}>{ks.label}</span>
              </div>
            )}
          </div>

          <div className="snsx-card p-4">
            <div className="flex items-center gap-2 mb-4">
              <button
                onClick={() => setActiveTab('encrypt')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono transition-colors ${
                  activeTab === 'encrypt'
                    ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                    : 'text-gray-500 hover:text-gray-300 hover:bg-white/5'
                }`}
              >
                <Lock size={12} /> Encrypt
              </button>
              <button
                onClick={() => setActiveTab('decrypt')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono transition-colors ${
                  activeTab === 'decrypt'
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                    : 'text-gray-500 hover:text-gray-300 hover:bg-white/5'
                }`}
              >
                <Unlock size={12} /> Decrypt
              </button>
            </div>

            {activeTab === 'encrypt' ? (
              <div className="space-y-3">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-mono text-gray-400 mb-2">
                    <Shield size={12} /> Plaintext
                  </label>
                  <textarea
                    value={plaintext}
                    onChange={(e) => setPlaintext(e.target.value)}
                    placeholder="Enter data to encrypt..."
                    rows={4}
                    className="snsx-input w-full resize-none font-mono text-sm"
                  />
                </div>
                <button
                  onClick={handleEncrypt}
                  disabled={processing || !plaintext || !keyMaterial || keyMaterial.length < 8}
                  className="w-full snsx-button snsx-button-primary"
                >
                  {processing ? (
                    <span className="flex items-center justify-center gap-2">
                      <Loader2 size={16} className="animate-spin" />
                      Encrypting with {activeLayers.length} layers...
                    </span>
                  ) : (
                    <span className="flex items-center justify-center gap-2">
                      <Lock size={16} />
                      Encrypt with Recipe
                    </span>
                  )}
                </button>
                {ciphertext && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[10px] font-mono text-gray-500">Ciphertext (hex)</label>
                      <button
                        onClick={() => copyToClipboard(ciphertext)}
                        className="flex items-center gap-1 text-[10px] text-gray-600 hover:text-gray-300 transition-colors"
                      >
                        <Copy size={10} /> Copy
                      </button>
                    </div>
                    <div className="snsx-input w-full min-h-[48px] max-h-[120px] overflow-y-auto break-all font-mono text-[10px] text-gray-400 whitespace-pre-wrap p-2">
                      {ciphertext}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-mono text-gray-400 mb-2">
                    <Shield size={12} /> Ciphertext (hex)
                  </label>
                  <textarea
                    value={ciphertext}
                    onChange={(e) => setCiphertext(e.target.value)}
                    placeholder="Paste hex ciphertext to decrypt..."
                    rows={4}
                    className="snsx-input w-full resize-none font-mono text-sm"
                  />
                </div>
                <button
                  onClick={handleDecrypt}
                  disabled={processing || !ciphertext || !keyMaterial || keyMaterial.length < 8}
                  className="w-full snsx-button snsx-button-accent"
                >
                  {processing ? (
                    <span className="flex items-center justify-center gap-2">
                      <Loader2 size={16} className="animate-spin" />
                      Decrypting with {activeLayers.length} layers...
                    </span>
                  ) : (
                    <span className="flex items-center justify-center gap-2">
                      <Unlock size={16} />
                      Decrypt with Recipe
                    </span>
                  )}
                </button>
                {decryptedOutput && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[10px] font-mono text-gray-500">Decrypted Output</label>
                      <button
                        onClick={() => copyToClipboard(decryptedOutput)}
                        className="flex items-center gap-1 text-[10px] text-gray-600 hover:text-gray-300 transition-colors"
                      >
                        <Copy size={10} /> Copy
                      </button>
                    </div>
                    <div className="snsx-input w-full min-h-[48px] max-h-[120px] overflow-y-auto break-all font-mono text-xs text-gray-300 whitespace-pre-wrap p-2">
                      {decryptedOutput}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {lastResult && activeTab === 'encrypt' && (
            <div className="snsx-card p-3">
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] font-mono text-gray-500">
                <span>Layers: <span className="text-gray-300">{lastResult.layers || activeLayers.length}</span></span>
                <span>Fragments: <span className="text-gray-300">{lastResult.fragmentCount || '—'}</span></span>
                <span>Size: <span className="text-gray-300">{lastResult.originalSize || plaintext.length}B → {lastResult.encryptedSize || ciphertext.length / 2}B</span></span>
                {lastResult.operationId && (
                  <span>Op: <span className="text-gray-300">{lastResult.operationId.slice(0, 8)}</span></span>
                )}
              </div>
            </div>
          )}

          <div className="snsx-card p-3">
            <h4 className="text-[10px] font-mono font-bold text-gray-500 uppercase tracking-wider mb-2">Recipe Summary</h4>
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-mono">
                <span className="text-gray-500">Active Layers</span>
                <span className="text-gray-300">{activeLayers.length}</span>
              </div>
              <div className="flex justify-between text-[10px] font-mono">
                <span className="text-gray-500">Total Rounds</span>
                <span className="text-gray-300">{activeLayers.reduce((s, l) => s + l.params.rounds, 0)}</span>
              </div>
              <div className="flex justify-between text-[10px] font-mono">
                <span className="text-gray-500">Avg Entropy</span>
                <span className="text-gray-300">
                  {activeLayers.length > 0
                    ? (activeLayers.reduce((s, l) => s + l.params.entropyAmplification, 0) / activeLayers.length).toFixed(1)
                    : '—'}x
                </span>
              </div>
              <div className="flex justify-between text-[10px] font-mono">
                <span className="text-gray-500">Max KDF</span>
                <span className="text-gray-300">
                  {activeLayers.length > 0
                    ? Math.max(...activeLayers.map(l => l.params.keyDerivationRounds))
                    : '—'}
                </span>
              </div>
            </div>
          </div>

          {status !== 'idle' && (
            <div className={`flex items-center gap-2 p-3 rounded-lg text-xs font-mono ${
              status === 'success'
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                : 'bg-red-500/10 text-red-400 border border-red-500/20'
            }`}>
              {status === 'success' ? <CheckCircle size={14} /> : <AlertTriangle size={14} />}
              {statusMsg}
            </div>
          )}

          {loadError && (
            <div className="flex items-center gap-2 p-3 rounded-lg text-xs font-mono bg-yellow-500/10 text-yellow-400 border border-yellow-500/20">
              <AlertTriangle size={14} />
              Using fallback recipes — {loadError}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
