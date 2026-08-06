import { Router } from 'express';
import crypto from 'crypto';
import { activityLog } from '../services/activity-log';
import { storageCrypt } from '../services/crypt';

const router = Router();

interface LayerParams {
  rounds: number;
  keyDerivationRounds: number;
  entropyAmplification: number;
  matrixCols: number;
  bitDisplacementRounds: number;
  feedbackRounds: number;
}

interface LayerRecipe {
  id: number;
  enabled: boolean;
  params: LayerParams;
}

interface EncryptionRecipe {
  name: string;
  description: string;
  layers: LayerRecipe[];
  globalFragmentSize: number;
  globalPermutationRounds: number;
  globalEntropyAmplification: number;
  useTemporalBinding: boolean;
  useHardwareBinding: boolean;
  memoryBoundMode: boolean;
}

function makeDefaultParams(rounds: number): LayerParams {
  return {
    rounds,
    keyDerivationRounds: rounds,
    entropyAmplification: rounds * 2,
    matrixCols: 16 + rounds * 2,
    bitDisplacementRounds: rounds,
    feedbackRounds: Math.ceil(rounds / 2),
  };
}

function makeLayer(id: number, enabled: boolean, rounds: number): LayerRecipe {
  return { id, enabled, params: makeDefaultParams(rounds) };
}

function defaultRecipes(): EncryptionRecipe[] {
  return [
    {
      name: 'Default SNSX 10-Layer',
      description: 'Balanced security and performance with 10 encryption layers',
      layers: Array.from({ length: 10 }, (_, i) => makeLayer(i + 1, true, 5)),
      globalFragmentSize: 4096,
      globalPermutationRounds: 32,
      globalEntropyAmplification: 12,
      useTemporalBinding: true,
      useHardwareBinding: false,
      memoryBoundMode: false,
    },
    {
      name: 'Lightning Fast',
      description: 'Optimized for speed with 3 lightweight encryption layers',
      layers: Array.from({ length: 3 }, (_, i) => makeLayer(i + 1, true, 2)),
      globalFragmentSize: 8192,
      globalPermutationRounds: 8,
      globalEntropyAmplification: 4,
      useTemporalBinding: false,
      useHardwareBinding: false,
      memoryBoundMode: false,
    },
    {
      name: 'Maximum Security',
      description: 'Maximum protection with 10 layers and high-strength parameters',
      layers: Array.from({ length: 10 }, (_, i) => makeLayer(i + 1, true, 10)),
      globalFragmentSize: 2048,
      globalPermutationRounds: 64,
      globalEntropyAmplification: 24,
      useTemporalBinding: true,
      useHardwareBinding: true,
      memoryBoundMode: true,
    },
  ];
}

export function deriveLayerKey(keyMaterial: string, layerId: number, params: LayerParams): Buffer {
  const keyBuf = Buffer.from(keyMaterial, 'hex');
  const salt = Buffer.from(`snsx-layer-${layerId}-r${params.rounds}-e${params.entropyAmplification}`);
  let derived = crypto.createHash('sha256').update(keyBuf).update(salt).digest();
  for (let i = 1; i < params.keyDerivationRounds; i++) {
    derived = crypto.createHash('sha256').update(derived).update(salt).digest();
  }
  return derived;
}

router.post('/recipes', (_req, res) => {
  try {
    const recipes = defaultRecipes();
    activityLog.logCrypto('composer.recipes', { count: recipes.length });
    res.json({ recipes, timestamp: Date.now() });
  } catch (err: any) {
    console.error('[Composer] Recipes error:', err);
    res.status(500).json({ error: 'Failed to load recipes', message: err.message, code: 'CMP_001' });
  }
});

router.post('/encrypt', (req, res) => {
  try {
    const { recipe, keyMaterial, data, nonce } = req.body;

    if (!recipe || !keyMaterial || !data) {
      return res.status(400).json({ error: 'recipe, keyMaterial, and data required', code: 'CMP_002' });
    }

    const plaintext = Buffer.from(data, 'hex');
    const nonceBuf = nonce ? Buffer.from(nonce, 'hex') : Buffer.alloc(0);
    const enabledLayers: LayerRecipe[] = (recipe.layers as LayerRecipe[]).filter(l => l.enabled);

    let result = plaintext;
    for (const layer of enabledLayers) {
      const layerKey = deriveLayerKey(keyMaterial, layer.id, layer.params);
      const next = Buffer.alloc(result.length);
      for (let i = 0; i < result.length; i++) {
        const nb = nonceBuf.length > 0 ? nonceBuf[i % nonceBuf.length] : 0;
        next[i] = (result[i]! ^ layerKey[i % layerKey.length]! ^ (layer.id + 1) ^ nb) & 0xFF;
      }
      result = next;
    }

    const ciphertext = result.toString('hex');
    const operationId = crypto.randomUUID();

    activityLog.logCrypto('composer.encrypt', {
      recipeName: recipe.name,
      layersUsed: enabledLayers.length,
      inputSize: plaintext.length,
      outputSize: result.length,
    });

    res.json({
      status: 'encrypted',
      operationId,
      ciphertext,
      layersUsed: enabledLayers.length,
      recipeName: recipe.name,
      timestamp: Date.now(),
      engineMode: 'js-mock',
    });
  } catch (err: any) {
    console.error('[Composer] Encrypt error:', err);
    res.status(500).json({ error: 'Composer encryption failed', message: err.message, code: 'CMP_003' });
  }
});

router.post('/decrypt', (req, res) => {
  try {
    const { recipe, keyMaterial, payload, nonce } = req.body;

    if (!recipe || !keyMaterial || !payload) {
      return res.status(400).json({ error: 'recipe, keyMaterial, and payload required', code: 'CMP_004' });
    }

    const ciphertext = Buffer.from(payload, 'hex');
    const nonceBuf = nonce ? Buffer.from(nonce, 'hex') : Buffer.alloc(0);
    const enabledLayers: LayerRecipe[] = (recipe.layers as LayerRecipe[]).filter(l => l.enabled);

    let result = ciphertext;
    for (let li = enabledLayers.length - 1; li >= 0; li--) {
      const layer = enabledLayers[li]!;
      const layerKey = deriveLayerKey(keyMaterial, layer.id, layer.params);
      const next = Buffer.alloc(result.length);
      for (let i = 0; i < result.length; i++) {
        const nb = nonceBuf.length > 0 ? nonceBuf[i % nonceBuf.length] : 0;
        next[i] = (result[i]! ^ layerKey[i % layerKey.length]! ^ (layer.id + 1) ^ nb) & 0xFF;
      }
      result = next;
    }

    const plaintext = result.toString('hex');
    const operationId = crypto.randomUUID();

    activityLog.logCrypto('composer.decrypt', {
      recipeName: recipe.name,
      layersUsed: enabledLayers.length,
      inputSize: ciphertext.length,
      outputSize: result.length,
    });

    res.json({
      status: 'decrypted',
      operationId,
      plaintext,
      layersUsed: enabledLayers.length,
      recipeName: recipe.name,
      timestamp: Date.now(),
      engineMode: 'js-mock',
    });
  } catch (err: any) {
    console.error('[Composer] Decrypt error:', err);
    res.status(500).json({ error: 'Composer decryption failed', message: err.message, code: 'CMP_005' });
  }
});

export { router as composerRoutes };
