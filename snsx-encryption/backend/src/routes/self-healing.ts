import { Router } from 'express';
import crypto from 'crypto';
import { activityLog } from '../services/activity-log';
import { storageCrypt } from '../services/crypt';

const router = Router();

function xorBuffers(a: Buffer, b: Buffer): Buffer {
  const len = Math.max(a.length, b.length);
  const out = Buffer.alloc(len);
  for (let i = 0; i < len; i++) {
    out[i] = ((a[i] || 0) ^ (b[i] || 0)) & 0xFF;
  }
  return out;
}

router.post('/encrypt', (req, res) => {
  try {
    const { data, dataFragments, parityFragments, fragmentSize } = req.body;

    if (!data) {
      return res.status(400).json({ error: 'Data required', code: 'SH_001' });
    }

    const rawData = Buffer.from(data, 'hex');
    const numDataFrags = dataFragments || 4;
    const numParityFrags = parityFragments || 2;
    const fragSize = fragmentSize || Math.ceil(rawData.length / numDataFrags);

    const fragments: Buffer[] = [];
    for (let i = 0; i < numDataFrags; i++) {
      const start = i * fragSize;
      const end = Math.min(start + fragSize, rawData.length);
      const frag = Buffer.alloc(fragSize);
      rawData.copy(frag, 0, start, end);
      fragments.push(frag);
    }

    const parityFrags: Buffer[] = [];
    for (let p = 0; p < numParityFrags; p++) {
      let parity: Buffer = Buffer.alloc(fragSize);
      for (let d = 0; d < numDataFrags; d++) {
        const idx = (d + p) % numDataFrags;
        parity = Buffer.from(xorBuffers(parity, fragments[idx]!));
      }
      parityFrags.push(parity);
    }

    const healingMatrix: number[][] = [];
    for (let p = 0; p < numParityFrags; p++) {
      const row: number[] = [];
      for (let d = 0; d < numDataFrags; d++) {
        row.push((d + p) % numDataFrags);
      }
      healingMatrix.push(row);
    }

    const operationId = crypto.randomUUID();

    activityLog.logCrypto('self-healing.encrypt', {
      originalSize: rawData.length,
      dataFragments: numDataFrags,
      parityFragments: numParityFrags,
      fragmentSize: fragSize,
    });

    res.json({
      status: 'encrypted',
      operationId,
      originalSize: rawData.length,
      fragmentCount: numDataFrags + numParityFrags,
      dataFragments: numDataFrags,
      parityFragments: numParityFrags,
      fragmentSize: fragSize,
      fragments: fragments.map(f => f.toString('hex')),
      parity: parityFrags.map(f => f.toString('hex')),
      healingMatrix,
      timestamp: Date.now(),
      engineMode: 'js-mock',
    });
  } catch (err: any) {
    console.error('[SelfHealing] Encrypt error:', err);
    res.status(500).json({ error: 'Self-healing encryption failed', message: err.message, code: 'SH_002' });
  }
});

router.post('/decrypt', (req, res) => {
  try {
    const { payload } = req.body;

    if (!payload || !payload.fragments) {
      return res.status(400).json({ error: 'Payload with fragments required', code: 'SH_003' });
    }

    const dataFragmentCount = payload.dataFragments || payload.fragments.length;
    const fragSize = payload.fragmentSize || payload.fragments[0]?.length / 2 || 0;

    const reconstructed = Buffer.alloc(dataFragmentCount * fragSize);
    let offset = 0;
    for (let i = 0; i < dataFragmentCount; i++) {
      const frag = Buffer.from(payload.fragments[i] || '', 'hex');
      frag.copy(reconstructed, offset);
      offset += frag.length;
    }

    const operationId = crypto.randomUUID();

    activityLog.logCrypto('self-healing.decrypt', {
      reconstructedSize: reconstructed.length,
      fragmentCount: dataFragmentCount,
    });

    res.json({
      status: 'decrypted',
      operationId,
      data: reconstructed.toString('hex'),
      originalSize: reconstructed.length,
      timestamp: Date.now(),
      engineMode: 'js-mock',
    });
  } catch (err: any) {
    console.error('[SelfHealing] Decrypt error:', err);
    res.status(500).json({ error: 'Self-healing decryption failed', message: err.message, code: 'SH_004' });
  }
});

router.post('/repair', (req, res) => {
  try {
    const { damagedData, originalSize, dataFragments, parityFragments, fragmentSize, healingMatrix, availableChunks } = req.body;

    if (!damagedData) {
      return res.status(400).json({ error: 'Damaged data required', code: 'SH_005' });
    }

    const numDataFrags = dataFragments || 4;
    const numParityFrags = parityFragments || 2;
    const fragSize = fragmentSize || Math.ceil(damagedData.length / numDataFrags);
    const available = availableChunks || [];

    const damagedFrags: (Buffer | null)[] = [];
    const damagedBuf = Buffer.from(damagedData, 'hex');
    for (let i = 0; i < numDataFrags; i++) {
      const start = i * fragSize;
      const end = Math.min(start + fragSize, damagedBuf.length);
      if (start < damagedBuf.length && available.includes(i)) {
        damagedFrags.push(damagedBuf.subarray(start, end));
      } else {
        damagedFrags.push(null);
      }
    }

    const parityBufs: Buffer[] = (req.body.parityData || []).map((p: string) => Buffer.from(p, 'hex'));

    const repaired: Buffer[] = [];
    let repairedCount = 0;
    for (let i = 0; i < numDataFrags; i++) {
      if (damagedFrags[i]) {
        repaired.push(damagedFrags[i]!);
        continue;
      }

      let recovered: Buffer | null = null;
      if (healingMatrix && healingMatrix.length > 0) {
        for (let p = 0; p < Math.min(numParityFrags, parityBufs.length); p++) {
          const row = healingMatrix[p] as number[];
          if (!row || !row.includes(i)) continue;

          let result: Buffer = Buffer.alloc(fragSize);
          for (const dIdx of row) {
            if (dIdx === i) continue;
            if (damagedFrags[dIdx]) {
              result = Buffer.from(xorBuffers(result, damagedFrags[dIdx]!));
            }
          }
          if (result.length > 0) {
            recovered = result;
            break;
          }
        }
      }

      if (recovered) {
        repaired.push(recovered);
        repairedCount++;
      } else {
        repaired.push(Buffer.alloc(fragSize));
      }
    }

    const final = Buffer.concat(repaired);
    const operationId = crypto.randomUUID();

    activityLog.logCrypto('self-healing.repair', {
      repairedCount,
      totalFragments: numDataFrags,
      reconstructedSize: final.length,
    });

    res.json({
      status: 'repaired',
      operationId,
      data: final.toString('hex'),
      originalSize: final.length,
      repairedFragments: repairedCount,
      timestamp: Date.now(),
      engineMode: 'js-mock',
    });
  } catch (err: any) {
    console.error('[SelfHealing] Repair error:', err);
    res.status(500).json({ error: 'Self-healing repair failed', message: err.message, code: 'SH_006' });
  }
});

export { router as selfHealingRoutes };
