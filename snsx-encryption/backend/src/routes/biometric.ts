import { Router } from 'express';
import crypto from 'crypto';
import { activityLog } from '../services/activity-log';
import { storageCrypt } from '../services/crypt';

const router = Router();

interface KeystrokeDatum {
  key: string;
  dwellTimeMs: number;
  flightTimeMs: number;
  position: number;
}

interface MouseDatum {
  x: number;
  y: number;
  timestampMs: number;
  button: number;
  speedPxPerMs: number;
}

interface BiometricProfile {
  keystrokeSamples: KeystrokeDatum[];
  mouseSamples: MouseDatum[];
  totalInputTimeMs: number;
  avgDwellTimeMs: number;
  avgFlightTimeMs: number;
  dwellStddev: number;
  flightStddev: number;
  keystrokeCount: number;
  mouseClickCount: number;
  avgMouseSpeed: number;
}

function deriveEntropyHash(profile: BiometricProfile): string {
  const input = [
    profile.avgDwellTimeMs,
    profile.avgFlightTimeMs,
    profile.dwellStddev,
    profile.flightStddev,
    profile.keystrokeCount,
    profile.mouseClickCount,
    profile.avgMouseSpeed,
    profile.totalInputTimeMs,
  ].join(':');
  return crypto.createHash('sha256').update(input).digest('hex');
}

router.post('/challenge', (_req, res) => {
  try {
    const words = [
      'alpha', 'bravo', 'cipher', 'delta', 'echo', 'foxtrot', 'gamma', 'helix',
      'inject', 'juliet', 'kilo', 'lambda', 'matrix', 'nexus', 'omega', 'photon',
      'quantum', 'radius', 'sigma', 'tensor', 'ultra', 'vector', 'xenon', 'yield',
    ];
    const selected: string[] = [];
    for (let i = 0; i < 6; i++) {
      const idx = crypto.randomInt(words.length);
      selected.push(words[idx]!);
    }
    const challengePhrase = selected.join('-');
    const challengeId = crypto.randomUUID();

    activityLog.logCrypto('biometric.challenge', { challengeId });

    res.json({
      challengeId,
      challengePhrase,
      instructions: 'Type the phrase above at your natural typing speed. Capture keystroke and mouse timing data.',
      timestamp: Date.now(),
    });
  } catch (err: any) {
    console.error('[Biometric] Challenge error:', err);
    res.status(500).json({ error: 'Challenge generation failed', message: err.message, code: 'BIO_001' });
  }
});

router.post('/enroll', (req, res) => {
  try {
    const { profile } = req.body;

    if (!profile) {
      return res.status(400).json({ error: 'BiometricProfile required', code: 'BIO_002' });
    }

    const entropyHash = deriveEntropyHash(profile as BiometricProfile);
    const operationId = crypto.randomUUID();

    activityLog.logCrypto('biometric.enroll', { operationId, keystrokeCount: profile.keystrokeCount });

    res.json({
      status: 'enrolled',
      operationId,
      entropyHash,
      timestamp: Date.now(),
    });
  } catch (err: any) {
    console.error('[Biometric] Enroll error:', err);
    res.status(500).json({ error: 'Biometric enrollment failed', message: err.message, code: 'BIO_003' });
  }
});

router.post('/derive-key', (req, res) => {
  try {
    const { profile, key, salt } = req.body;

    if (!profile || !key) {
      return res.status(400).json({ error: 'profile and key required', code: 'BIO_004' });
    }

    const entropyHash = deriveEntropyHash(profile as BiometricProfile);
    const saltBuf = salt ? Buffer.from(salt, 'hex') : crypto.randomBytes(16);
    const material = Buffer.concat([
      Buffer.from(key, 'hex'),
      Buffer.from(entropyHash, 'hex'),
    ]);

    let derived = crypto.createHash('sha256').update(material).update(saltBuf).digest();
    for (let i = 0; i < 10000; i++) {
      derived = crypto.createHash('sha256').update(derived).update(saltBuf).digest();
    }

    const operationId = crypto.randomUUID();

    activityLog.logCrypto('biometric.derive-key', { operationId });

    res.json({
      status: 'derived',
      operationId,
      derivedKey: derived.toString('hex'),
      salt: saltBuf.toString('hex'),
      algorithm: 'SNSX-BIO-KDF-256',
      iterations: 10000,
      timestamp: Date.now(),
    });
  } catch (err: any) {
    console.error('[Biometric] Derive-key error:', err);
    res.status(500).json({ error: 'Key derivation failed', message: err.message, code: 'BIO_005' });
  }
});

router.post('/verify', (req, res) => {
  try {
    const { enrolledProfile, currentProfile, tolerance } = req.body;

    if (!enrolledProfile || !currentProfile) {
      return res.status(400).json({ error: 'enrolledProfile and currentProfile required', code: 'BIO_006' });
    }

    const tol = tolerance || 0.25;
    const enrolled = enrolledProfile as BiometricProfile;
    const current = currentProfile as BiometricProfile;

    function withinTolerance(a: number, b: number, maxDiff: number): boolean {
      return Math.abs(a - b) <= maxDiff;
    }

    const dwellMatch = withinTolerance(enrolled.avgDwellTimeMs, current.avgDwellTimeMs, enrolled.avgDwellTimeMs * tol);
    const flightMatch = withinTolerance(enrolled.avgFlightTimeMs, current.avgFlightTimeMs, enrolled.avgFlightTimeMs * tol);
    const dwellDevMatch = withinTolerance(enrolled.dwellStddev, current.dwellStddev, enrolled.dwellStddev * tol + 1);
    const flightDevMatch = withinTolerance(enrolled.flightStddev, current.flightStddev, enrolled.flightStddev * tol + 1);

    const scores = [dwellMatch, flightMatch, dwellDevMatch, flightDevMatch];
    const matchCount = scores.filter(Boolean).length;
    const matchPercentage = matchCount / scores.length;
    const verified = matchPercentage >= 0.5;

    const operationId = crypto.randomUUID();

    activityLog.logCrypto('biometric.verify', {
      operationId,
      verified,
      matchPercentage: Math.round(matchPercentage * 100),
    });

    res.json({
      status: 'verified',
      operationId,
      verified,
      matchPercentage: Math.round(matchPercentage * 100),
      details: { dwellMatch, flightMatch, dwellDevMatch, flightDevMatch },
      tolerance: tol,
      timestamp: Date.now(),
    });
  } catch (err: any) {
    console.error('[Biometric] Verify error:', err);
    res.status(500).json({ error: 'Biometric verification failed', message: err.message, code: 'BIO_007' });
  }
});

export { router as biometricRoutes };
