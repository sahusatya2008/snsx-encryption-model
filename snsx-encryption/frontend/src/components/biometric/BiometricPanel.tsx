'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import {
  Fingerprint,
  Keyboard,
  Mouse,
  UserCheck,
  KeyRound,
  Shield,
  Loader2,
  CheckCircle,
  XCircle,
  RefreshCw,
  Copy,
  Eye,
  EyeOff,
  Activity,
  Zap,
  Clock,
  Hash,
  ArrowRight,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  getBiometricChallenge,
  biometricEnroll,
  biometricDeriveKey,
  biometricVerify,
  generateKey,
} from '@/lib/api';

interface KeystrokeEvent {
  key: string;
  keyDownTime: number;
  keyUpTime: number | null;
  dwellTime: number | null;
  flightTime: number | null;
  position: { x: number; y: number };
}

interface MouseTrackEvent {
  type: 'move' | 'click';
  x: number;
  y: number;
  timestamp: number;
  button?: number;
}

interface BiometricProfile {
  challenge: string;
  typingPattern: {
    dwellTimes: number[];
    flightTimes: number[];
    keyPositions: { key: string; x: number; y: number }[];
    totalKeystrokes: number;
  };
  mousePattern?: {
    movements: MouseTrackEvent[];
    clicks: MouseTrackEvent[];
    avgSpeed: number;
    totalClicks: number;
  };
  entropyHash?: string;
}

interface KeyResult {
  derivedKey: string;
  keyLength: number;
  derivationTime: number;
}

interface VerifyResult {
  match: boolean;
  score: number;
  confidence: number;
  deviations: Record<string, number>;
}

const STEPS = [
  { id: 1, label: 'Typing Pattern', icon: Keyboard },
  { id: 2, label: 'Mouse Pattern', icon: Mouse },
  { id: 3, label: 'Create Profile', icon: Fingerprint },
  { id: 4, label: 'Derive Key', icon: KeyRound },
  { id: 5, label: 'Verify Match', icon: UserCheck },
] as const;

export default function BiometricPanel() {
  const [currentStep, setCurrentStep] = useState(1);

  const [challengePhrase, setChallengePhrase] = useState('');
  const [challengeLoading, setChallengeLoading] = useState(false);
  const [userTypedText, setUserTypedText] = useState('');
  const [keystrokes, setKeystrokes] = useState<KeystrokeEvent[]>([]);
  const [challengeComplete, setChallengeComplete] = useState(false);

  const [mouseEvents, setMouseEvents] = useState<MouseTrackEvent[]>([]);
  const [mouseClicks, setMouseClicks] = useState<MouseTrackEvent[]>([]);
  const [mouseTrackingActive, setMouseTrackingActive] = useState(false);
  const [avgMouseSpeed, setAvgMouseSpeed] = useState(0);

  const [profile, setProfile] = useState<BiometricProfile | null>(null);
  const [enrolling, setEnrolling] = useState(false);
  const [enrolled, setEnrolled] = useState(false);

  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [salt, setSalt] = useState('');
  const [keyResult, setKeyResult] = useState<KeyResult | null>(null);
  const [deriving, setDeriving] = useState(false);

  const [verifyPhrase, setVerifyPhrase] = useState('');
  const [verifyUserText, setVerifyUserText] = useState('');
  const [verifyKeystrokes, setVerifyKeystrokes] = useState<KeystrokeEvent[]>([]);
  const [verifyComplete, setVerifyComplete] = useState(false);
  const [verifyResult, setVerifyResult] = useState<VerifyResult | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [verifyChallenge, setVerifyChallenge] = useState('');

  const [error, setError] = useState<string | null>(null);

  const keyStatesRef = useRef<Map<string, number>>(new Map());
  const lastKeydownRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const typingAreaRef = useRef<HTMLDivElement>(null);

  const verifyKeyStatesRef = useRef<Map<string, number>>(new Map());
  const verifyLastKeydownRef = useRef<number | null>(null);
  const verifyInputRef = useRef<HTMLInputElement>(null);

  const mouseTrackRef = useRef<MouseTrackEvent[]>([]);

  const fetchChallenge = useCallback(async () => {
    setChallengeLoading(true);
    setError(null);
    try {
      const result = await getBiometricChallenge();
      setChallengePhrase(result.challenge || result.phrase || '');
      setUserTypedText('');
      setKeystrokes([]);
      setChallengeComplete(false);
      lastKeydownRef.current = null;
      keyStatesRef.current.clear();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setChallengeLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchChallenge();
  }, [fetchChallenge]);

  const computeStats = useCallback((events: KeystrokeEvent[]) => {
    if (events.length === 0) return { count: 0, avgDwell: 0, avgFlight: 0 };
    const dwellTimes = events.filter(e => e.dwellTime !== null).map(e => e.dwellTime!);
    const flightTimes = events.filter(e => e.flightTime !== null).map(e => e.flightTime!);
    const avgDwell = dwellTimes.length > 0
      ? dwellTimes.reduce((a, b) => a + b, 0) / dwellTimes.length
      : 0;
    const avgFlight = flightTimes.length > 0
      ? flightTimes.reduce((a, b) => a + b, 0) / flightTimes.length
      : 0;
    return { count: events.length, avgDwell, avgFlight };
  }, []);

  const handleTypingKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (challengeComplete) return;
    const now = performance.now();
    const key = e.key;

    if (keyStatesRef.current.has(key)) return;
    keyStatesRef.current.set(key, now);

    let flightTime: number | null = null;
    if (lastKeydownRef.current !== null) {
      flightTime = now - lastKeydownRef.current;
    }
    lastKeydownRef.current = now;

    const rect = e.currentTarget.getBoundingClientRect();
    const mouseEvt = e as unknown as React.MouseEvent;
    const position = {
      x: (mouseEvt as any).clientX - rect.left,
      y: (mouseEvt as any).clientY - rect.top,
    };

    const newEvent: KeystrokeEvent = {
      key,
      keyDownTime: now,
      keyUpTime: null,
      dwellTime: null,
      flightTime,
      position,
    };

    setKeystrokes(prev => [...prev, newEvent]);
  }, [challengeComplete]);

  const handleTypingKeyUp = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (challengeComplete) return;
    const now = performance.now();
    const key = e.key;
    const keyDownTime = keyStatesRef.current.get(key);
    if (keyDownTime === undefined) return;

    const dwellTime = now - keyDownTime;
    keyStatesRef.current.delete(key);

    setKeystrokes(prev => {
      const updated = [...prev];
      for (let i = updated.length - 1; i >= 0; i--) {
        if (updated[i].key === key && updated[i].keyUpTime === null) {
          updated[i] = { ...updated[i], keyUpTime: now, dwellTime };
          break;
        }
      }
      return updated;
    });
  }, [challengeComplete]);

  const handleTypedInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (challengeComplete) return;
    const value = e.target.value;
    setUserTypedText(value);

    if (challengePhrase && value === challengePhrase) {
      setChallengeComplete(true);
      setCurrentStep(2);
    }
  }, [challengePhrase, challengeComplete]);

  useEffect(() => {
    if (!mouseTrackingActive) return;

    const handleMouseMove = (e: MouseEvent) => {
      const event: MouseTrackEvent = {
        type: 'move',
        x: e.clientX,
        y: e.clientY,
        timestamp: performance.now(),
      };
      mouseTrackRef.current = [...mouseTrackRef.current.slice(-199), event];
    };

    const handleMouseDown = (e: MouseEvent) => {
      const event: MouseTrackEvent = {
        type: 'click',
        x: e.clientX,
        y: e.clientY,
        timestamp: performance.now(),
        button: e.button,
      };
      setMouseClicks(prev => [...prev, event]);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mousedown', handleMouseDown);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
      mouseTrackRef.current = [];
    };
  }, [mouseTrackingActive]);

  const computeMouseStats = useCallback(() => {
    const moves = mouseTrackRef.current;
    if (moves.length < 2) {
      setAvgMouseSpeed(0);
      return;
    }
    let totalDist = 0;
    let totalTime = 0;
    for (let i = 1; i < moves.length; i++) {
      const dx = moves[i].x - moves[i - 1].x;
      const dy = moves[i].y - moves[i - 1].y;
      const dt = moves[i].timestamp - moves[i - 1].timestamp;
      if (dt > 0) {
        totalDist += Math.sqrt(dx * dx + dy * dy);
        totalTime += dt;
      }
    }
    setAvgMouseSpeed(totalTime > 0 ? totalDist / totalTime : 0);
  }, []);

  const startMouseTracking = useCallback(() => {
    mouseTrackRef.current = [];
    setMouseEvents([]);
    setMouseClicks([]);
    setMouseTrackingActive(true);
  }, []);

  const stopMouseTracking = useCallback(() => {
    setMouseTrackingActive(false);
    computeMouseStats();
  }, [computeMouseStats]);

  const buildProfile = useCallback(async () => {
    setEnrolling(true);
    setError(null);
    try {
      const typingStats = computeStats(keystrokes);
      const mousePattern = mouseEvents.length > 0 || mouseClicks.length > 0
        ? {
            movements: mouseEvents,
            clicks: mouseClicks,
            avgSpeed: avgMouseSpeed,
            totalClicks: mouseClicks.length,
          }
        : undefined;

      const profileData: BiometricProfile = {
        challenge: challengePhrase,
        typingPattern: {
          dwellTimes: keystrokes.filter(e => e.dwellTime !== null).map(e => e.dwellTime!),
          flightTimes: keystrokes.filter(e => e.flightTime !== null).map(e => e.flightTime!),
          keyPositions: keystrokes.map(e => ({ key: e.key, x: e.position.x, y: e.position.y })),
          totalKeystrokes: typingStats.count,
        },
        mousePattern,
      };

      const result = await biometricEnroll(profileData);
      profileData.entropyHash = result.entropyHash || result.hash || '';
      setProfile(profileData);
      setEnrolled(true);
      setCurrentStep(4);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setEnrolling(false);
    }
  }, [keystrokes, mouseEvents, mouseClicks, avgMouseSpeed, challengePhrase, computeStats]);

  const handleGenerateSalt = useCallback(async () => {
    const hex = await generateKey(16);
    setSalt(hex);
  }, []);

  const handleDeriveKey = useCallback(async () => {
    if (!profile || !password) {
      setError('Complete enrollment and enter a password first');
      return;
    }
    setDeriving(true);
    setError(null);
    try {
      const result = await biometricDeriveKey(profile, password, salt);
      setKeyResult({
        derivedKey: result.derivedKey || result.key || '',
        keyLength: (result.derivedKey || result.key || '').length / 2,
        derivationTime: result.derivationTime || 0,
      });
      setCurrentStep(5);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setDeriving(false);
    }
  }, [profile, password, salt]);

  const fetchVerifyChallenge = useCallback(async () => {
    setChallengeLoading(true);
    setError(null);
    try {
      const result = await getBiometricChallenge();
      setVerifyChallenge(result.challenge || result.phrase || '');
      setVerifyUserText('');
      setVerifyKeystrokes([]);
      setVerifyComplete(false);
      setVerifyResult(null);
      verifyLastKeydownRef.current = null;
      verifyKeyStatesRef.current.clear();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setChallengeLoading(false);
    }
  }, []);

  const handleVerifyKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (verifyComplete) return;
    const now = performance.now();
    const key = e.key;

    if (verifyKeyStatesRef.current.has(key)) return;
    verifyKeyStatesRef.current.set(key, now);

    let flightTime: number | null = null;
    if (verifyLastKeydownRef.current !== null) {
      flightTime = now - verifyLastKeydownRef.current;
    }
    verifyLastKeydownRef.current = now;

    const rect = e.currentTarget.getBoundingClientRect();
    const mouseEvt2 = e as unknown as React.MouseEvent;
    const position = {
      x: (mouseEvt2 as any).clientX - rect.left,
      y: (mouseEvt2 as any).clientY - rect.top,
    };

    const newEvent: KeystrokeEvent = {
      key,
      keyDownTime: now,
      keyUpTime: null,
      dwellTime: null,
      flightTime,
      position,
    };

    setVerifyKeystrokes(prev => [...prev, newEvent]);
  }, [verifyComplete]);

  const handleVerifyKeyUp = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (verifyComplete) return;
    const now = performance.now();
    const key = e.key;
    const keyDownTime = verifyKeyStatesRef.current.get(key);
    if (keyDownTime === undefined) return;

    const dwellTime = now - keyDownTime;
    verifyKeyStatesRef.current.delete(key);

    setVerifyKeystrokes(prev => {
      const updated = [...prev];
      for (let i = updated.length - 1; i >= 0; i--) {
        if (updated[i].key === key && updated[i].keyUpTime === null) {
          updated[i] = { ...updated[i], keyUpTime: now, dwellTime };
          break;
        }
      }
      return updated;
    });
  }, [verifyComplete]);

  const handleVerifyTypedInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (verifyComplete) return;
    const value = e.target.value;
    setVerifyUserText(value);

    if (verifyChallenge && value === verifyChallenge) {
      setVerifyComplete(true);
    }
  }, [verifyChallenge, verifyComplete]);

  const handleVerify = useCallback(async () => {
    if (!profile || !verifyComplete) {
      setError('Complete the verification typing challenge first');
      return;
    }
    setVerifying(true);
    setError(null);
    try {
      const currentProfile: BiometricProfile = {
        challenge: verifyChallenge,
        typingPattern: {
          dwellTimes: verifyKeystrokes.filter(e => e.dwellTime !== null).map(e => e.dwellTime!),
          flightTimes: verifyKeystrokes.filter(e => e.flightTime !== null).map(e => e.flightTime!),
          keyPositions: verifyKeystrokes.map(e => ({ key: e.key, x: e.position.x, y: e.position.y })),
          totalKeystrokes: verifyKeystrokes.length,
        },
      };

      const result = await biometricVerify(profile, currentProfile);
      setVerifyResult({
        match: result.match ?? result.verified ?? false,
        score: result.score ?? 0,
        confidence: result.confidence ?? 0,
        deviations: result.deviations ?? {},
      });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setVerifying(false);
    }
  }, [profile, verifyKeystrokes, verifyComplete, verifyChallenge]);

  const copyToClipboard = useCallback((text: string) => {
    navigator.clipboard.writeText(text);
  }, []);

  const typingStats = computeStats(keystrokes);
  const maxDwell = Math.max(1, ...keystrokes.filter(e => e.dwellTime !== null).map(e => e.dwellTime!));
  const maxFlight = Math.max(1, ...keystrokes.filter(e => e.flightTime !== null).map(e => e.flightTime!));

  const [copiedKey, setCopiedKey] = useState(false);
  const copyKey = () => {
    if (keyResult?.derivedKey) {
      copyToClipboard(keyResult.derivedKey);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2000);
    }
  };

  const renderTypingRhythmChart = (events: KeystrokeEvent[], label: string) => {
    const dwellEvents = events.filter(e => e.dwellTime !== null);
    const flightEvents = events.filter(e => e.flightTime !== null);
    if (dwellEvents.length === 0 && flightEvents.length === 0) return null;

    const maxD = Math.max(1, ...dwellEvents.map(e => e.dwellTime!));
    const maxF = Math.max(1, ...flightEvents.map(e => e.flightTime!));

    return (
      <div className="space-y-2">
        <p className="text-[10px] font-mono text-gray-500">{label}</p>
        <div className="space-y-1">
          <div className="flex items-center gap-1">
            <span className="text-[9px] font-mono text-indigo-400 w-12">Dwell</span>
            <div className="flex-1 flex items-end gap-[1px] h-6">
              {dwellEvents.slice(-30).map((e, i) => (
                <div
                  key={i}
                  className="flex-1 bg-indigo-500/60 rounded-t"
                  style={{ height: `${(e.dwellTime! / maxD) * 100}%`, minWidth: 2 }}
                  title={`${e.key}: ${e.dwellTime!.toFixed(1)}ms`}
                />
              ))}
            </div>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-[9px] font-mono text-cyan-400 w-12">Flight</span>
            <div className="flex-1 flex items-end gap-[1px] h-6">
              {flightEvents.slice(-30).map((e, i) => (
                <div
                  key={i}
                  className="flex-1 bg-cyan-500/60 rounded-t"
                  style={{ height: `${(e.flightTime! / maxF) * 100}%`, minWidth: 2 }}
                  title={`flight: ${e.flightTime!.toFixed(1)}ms`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 mb-2">
        <div className="p-2 rounded-lg bg-purple-500/10">
          <Fingerprint size={20} className="text-purple-400" />
        </div>
        <div>
          <h2 className="text-lg font-bold font-mono text-white">Biometric Key Derivation</h2>
          <p className="text-xs font-mono text-gray-500">Typing rhythm + mouse behavior → entropy → encryption key</p>
        </div>
      </div>

      <div className="flex items-center gap-1">
        {STEPS.map((step) => {
          const Icon = step.icon;
          const isActive = currentStep === step.id;
          const isDone = currentStep > step.id || (step.id === 3 && enrolled) || (step.id === 1 && challengeComplete);
          return (
            <div key={step.id} className="flex items-center flex-1">
              <button
                onClick={() => {
                  if (step.id <= currentStep) setCurrentStep(step.id);
                }}
                className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[10px] font-mono transition-all flex-1 ${
                  isActive
                    ? 'bg-purple-500/15 text-purple-300 border border-purple-500/30'
                    : isDone
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                    : 'bg-white/[0.02] text-gray-600 border border-transparent'
                }`}
              >
                {isDone ? <CheckCircle size={12} /> : <Icon size={12} />}
                <span className="hidden sm:inline truncate">{step.label}</span>
              </button>
              {step.id < 5 && <ArrowRight size={10} className="text-gray-700 mx-0.5 flex-shrink-0" />}
            </div>
          );
        })}
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-red-500/10 text-red-400 border border-red-500/20 text-xs font-mono">
          <AlertTriangle size={14} />
          {error}
          <button onClick={() => setError(null)} className="ml-auto"><XCircle size={12} /></button>
        </div>
      )}

      {currentStep === 1 && (
        <div className="snsx-card p-6 space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <Keyboard size={16} className="text-purple-400" />
            <h3 className="text-sm font-bold font-mono text-white">Step 1: Capture Typing Pattern</h3>
          </div>

          <div className="p-4 rounded-lg bg-purple-500/5 border border-purple-500/20">
            <p className="text-[10px] font-mono text-gray-400 mb-1">Challenge Phrase</p>
            <p className="text-lg font-mono font-bold snsx-text-gradient select-all tracking-wide">
              {challengePhrase || 'Loading...'}
            </p>
            <p className="text-[10px] font-mono text-gray-500 mt-1">
              Type the phrase above exactly to capture your keystroke rhythm
            </p>
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-xs font-mono text-gray-400">
              <Activity size={12} />
              Type the challenge phrase here
            </label>
            <input
              ref={inputRef}
              type="text"
              value={userTypedText}
              onChange={handleTypedInputChange}
              onKeyDown={handleTypingKeyDown}
              onKeyUp={handleTypingKeyUp}
              disabled={challengeComplete}
              placeholder="Start typing the challenge phrase..."
              className="snsx-input w-full"
              autoFocus
            />
            <div className="flex gap-2 items-center">
              <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-purple-500 rounded-full transition-all duration-200"
                  style={{
                    width: challengePhrase
                      ? `${Math.min(100, (userTypedText.length / challengePhrase.length) * 100)}%`
                      : '0%',
                  }}
                />
              </div>
              <span className="text-[10px] font-mono text-gray-500">
                {userTypedText.length}/{challengePhrase.length}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="p-3 rounded-lg bg-white/[0.03] border border-[var(--snsx-border)]">
              <p className="text-[9px] font-mono text-gray-500 flex items-center gap-1">
                <Activity size={10} /> Keystrokes
              </p>
              <p className="text-xl font-mono font-bold text-white">{typingStats.count}</p>
            </div>
            <div className="p-3 rounded-lg bg-white/[0.03] border border-[var(--snsx-border)]">
              <p className="text-[9px] font-mono text-gray-500 flex items-center gap-1">
                <Clock size={10} /> Avg Dwell
              </p>
              <p className="text-xl font-mono font-bold text-indigo-400">{typingStats.avgDwell.toFixed(0)}<span className="text-[10px] text-gray-500">ms</span></p>
            </div>
            <div className="p-3 rounded-lg bg-white/[0.03] border border-[var(--snsx-border)]">
              <p className="text-[9px] font-mono text-gray-500 flex items-center gap-1">
                <Zap size={10} /> Avg Flight
              </p>
              <p className="text-xl font-mono font-bold text-cyan-400">{typingStats.avgFlight.toFixed(0)}<span className="text-[10px] text-gray-500">ms</span></p>
            </div>
          </div>

          {renderTypingRhythmChart(keystrokes, 'Live Keystroke Rhythm')}

          <div className="flex gap-2">
            <button onClick={fetchChallenge} className="snsx-button-ghost text-xs flex-1 flex items-center justify-center gap-1">
              <RefreshCw size={12} /> New Challenge
            </button>
            {challengeComplete && (
              <button onClick={() => setCurrentStep(2)} className="snsx-button snsx-button-primary text-xs flex-1 flex items-center justify-center gap-1">
                Continue <ArrowRight size={12} />
              </button>
            )}
          </div>
        </div>
      )}

      {currentStep === 2 && (
        <div className="snsx-card p-6 space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <Mouse size={16} className="text-purple-400" />
            <h3 className="text-sm font-bold font-mono text-white">Step 2: Capture Mouse Pattern</h3>
            <span className="text-[9px] font-mono text-gray-500 bg-white/5 px-1.5 py-0.5 rounded">Optional</span>
          </div>

          <p className="text-xs font-mono text-gray-400">
            Move your mouse and click around the page to capture behavioral biometrics. This strengthens the entropy pool.
          </p>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-lg bg-white/[0.03] border border-[var(--snsx-border)]">
              <p className="text-[9px] font-mono text-gray-500 flex items-center gap-1">
                <Mouse size={10} /> Clicks Recorded
              </p>
              <p className="text-xl font-mono font-bold text-white">{mouseClicks.length}</p>
            </div>
            <div className="p-3 rounded-lg bg-white/[0.03] border border-[var(--snsx-border)]">
              <p className="text-[9px] font-mono text-gray-500 flex items-center gap-1">
                <Activity size={10} /> Movements
              </p>
              <p className="text-xl font-mono font-bold text-purple-400">{mouseTrackRef.current.length}</p>
            </div>
          </div>

          {avgMouseSpeed > 0 && (
            <div className="p-3 rounded-lg bg-white/[0.03] border border-[var(--snsx-border)]">
              <p className="text-[9px] font-mono text-gray-500">Avg Mouse Speed</p>
              <p className="text-sm font-mono font-bold text-purple-400">{avgMouseSpeed.toFixed(1)}<span className="text-[10px] text-gray-500"> px/ms</span></p>
            </div>
          )}

          <div className="p-3 rounded-lg bg-purple-500/5 border border-purple-500/10">
            <p className="text-[10px] font-mono text-gray-400 mb-2">Click Distribution</p>
            <div className="relative w-full h-32 bg-white/[0.02] rounded border border-[var(--snsx-border)] overflow-hidden">
              {mouseClicks.map((click, i) => {
                const viewW = 400;
                const viewH = 256;
                const scaleX = 100 / viewW;
                const scaleY = 100 / viewH;
                return (
                  <div
                    key={i}
                    className="absolute w-2 h-2 rounded-full bg-purple-400/70"
                    style={{
                      left: `${click.x * scaleX}%`,
                      top: `${click.y * scaleY}%`,
                    }}
                  />
                );
              })}
              {mouseClicks.length === 0 && (
                <div className="absolute inset-0 flex items-center justify-center text-[10px] font-mono text-gray-600">
                  No clicks yet
                </div>
              )}
            </div>
          </div>

          <div className="flex gap-2">
            {!mouseTrackingActive ? (
              <button onClick={startMouseTracking} className="snsx-button snsx-button-primary text-xs flex-1 flex items-center justify-center gap-1">
                <Mouse size={12} /> Start Mouse Tracking
              </button>
            ) : (
              <button onClick={stopMouseTracking} className="snsx-button snsx-button-accent text-xs flex-1 flex items-center justify-center gap-1">
                <CheckCircle size={12} /> Stop Tracking
              </button>
            )}
          </div>

          <div className="flex gap-2">
            <button onClick={() => setCurrentStep(1)} className="snsx-button-ghost text-xs flex-1">
              Back
            </button>
            <button onClick={() => setCurrentStep(3)} className="snsx-button snsx-button-primary text-xs flex-1 flex items-center justify-center gap-1">
              Continue <ArrowRight size={12} />
            </button>
          </div>
        </div>
      )}

      {currentStep === 3 && (
        <div className="snsx-card p-6 space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <Fingerprint size={16} className="text-purple-400" />
            <h3 className="text-sm font-bold font-mono text-white">Step 3: Create Biometric Profile</h3>
          </div>

          {!enrolled ? (
            <>
              <div className="space-y-3 p-4 rounded-lg bg-white/[0.03] border border-[var(--snsx-border)]">
                <h4 className="text-xs font-mono text-gray-400">Profile Summary</h4>
                <div className="grid grid-cols-2 gap-3 text-[10px] font-mono">
                  <div>
                    <p className="text-gray-500">Total Keystrokes</p>
                    <p className="text-white font-bold">{typingStats.count}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Avg Dwell Time</p>
                    <p className="text-indigo-400 font-bold">{typingStats.avgDwell.toFixed(1)} ms</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Avg Flight Time</p>
                    <p className="text-cyan-400 font-bold">{typingStats.avgFlight.toFixed(1)} ms</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Mouse Clicks</p>
                    <p className="text-purple-400 font-bold">{mouseClicks.length}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Mouse Movements</p>
                    <p className="text-purple-400 font-bold">{mouseTrackRef.current.length}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Entropy Bits</p>
                    <p className="text-emerald-400 font-bold">{Math.min(256, typingStats.count * 4 + mouseClicks.length * 8)}</p>
                  </div>
                </div>
              </div>

              <button
                onClick={buildProfile}
                disabled={enrolling || typingStats.count < 5}
                className="w-full snsx-button snsx-button-primary flex items-center justify-center gap-2"
              >
                {enrolling ? (
                  <><Loader2 size={16} className="animate-spin" /> Enrolling Profile...</>
                ) : (
                  <><Fingerprint size={16} /> Enroll Biometric Profile</>
                )}
              </button>

              {typingStats.count < 5 && (
                <p className="text-[10px] font-mono text-yellow-400 text-center">
                  Type at least 5 characters to enroll
                </p>
              )}
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-mono">
                <CheckCircle size={14} />
                Biometric Profile Enrolled Successfully
              </div>

              <div className="p-4 rounded-lg bg-white/[0.03] border border-[var(--snsx-border)]">
                <p className="text-[9px] font-mono text-gray-500 mb-1 flex items-center gap-1">
                  <Hash size={10} /> Entropy Hash
                </p>
                <div className="flex items-center gap-2">
                  <code className="text-xs font-mono text-purple-300 break-all flex-1 bg-white/[0.02] p-2 rounded border border-[var(--snsx-border)]">
                    {profile?.entropyHash || 'N/A'}
                  </code>
                  <button
                    onClick={() => profile?.entropyHash && copyToClipboard(profile.entropyHash)}
                    className="snsx-button-ghost p-1.5"
                  >
                    <Copy size={12} />
                  </button>
                </div>
              </div>

              <button onClick={() => setCurrentStep(4)} className="w-full snsx-button snsx-button-primary flex items-center justify-center gap-2">
                Continue to Key Derivation <ArrowRight size={14} />
              </button>
            </div>
          )}

          <button onClick={() => setCurrentStep(2)} className="snsx-button-ghost text-xs w-full">
            Back
          </button>
        </div>
      )}

      {currentStep === 4 && (
        <div className="snsx-card p-6 space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <KeyRound size={16} className="text-purple-400" />
            <h3 className="text-sm font-bold font-mono text-white">Step 4: Derive Encryption Key</h3>
          </div>

          <div className="space-y-3">
            <div>
              <label className="flex items-center gap-2 text-xs font-mono text-gray-400 mb-2">
                <Shield size={12} />
                Base Password
              </label>
              <div className="flex gap-2">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter base key material..."
                  className="snsx-input flex-1"
                />
                <button
                  onClick={() => setShowPassword(!showPassword)}
                  className="snsx-button-ghost text-xs px-2"
                >
                  {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            <div>
              <label className="flex items-center gap-2 text-xs font-mono text-gray-400 mb-2">
                <Hash size={12} />
                Salt
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={salt}
                  onChange={(e) => setSalt(e.target.value)}
                  placeholder="Hex salt for key derivation..."
                  className="snsx-input flex-1"
                />
                <button onClick={handleGenerateSalt} className="snsx-button-ghost text-xs px-2" title="Generate random salt">
                  <RefreshCw size={14} />
                </button>
              </div>
            </div>
          </div>

          <button
            onClick={handleDeriveKey}
            disabled={deriving || !password || !salt}
            className="w-full snsx-button snsx-button-primary flex items-center justify-center gap-2"
          >
            {deriving ? (
              <><Loader2 size={16} className="animate-spin" /> Deriving Key...</>
            ) : (
              <><KeyRound size={16} /> Derive Biometric Key</>
            )}
          </button>

          {keyResult && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-mono">
                <CheckCircle size={14} />
                Key derived in {keyResult.derivationTime}ms
              </div>

              <div className="p-4 rounded-lg bg-white/[0.03] border border-[var(--snsx-border)]">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-[9px] font-mono text-gray-500 flex items-center gap-1">
                    <KeyRound size={10} /> Derived Key ({keyResult.keyLength} bytes)
                  </p>
                  <button onClick={copyKey} className="flex items-center gap-1 text-[10px] font-mono text-gray-500 hover:text-gray-300">
                    <Copy size={10} /> {copiedKey ? 'Copied!' : 'Copy'}
                  </button>
                </div>
                <code className="text-xs font-mono text-emerald-300 break-all block bg-white/[0.02] p-3 rounded border border-[var(--snsx-border)]">
                  {keyResult.derivedKey}
                </code>
              </div>
            </div>
          )}

          <div className="flex gap-2">
            <button onClick={() => setCurrentStep(3)} className="snsx-button-ghost text-xs flex-1">
              Back
            </button>
            {keyResult && (
              <button onClick={() => setCurrentStep(5)} className="snsx-button snsx-button-primary text-xs flex-1 flex items-center justify-center gap-1">
                Verify Identity <ArrowRight size={12} />
              </button>
            )}
          </div>
        </div>
      )}

      {currentStep === 5 && (
        <div className="snsx-card p-6 space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <UserCheck size={16} className="text-purple-400" />
            <h3 className="text-sm font-bold font-mono text-white">Step 5: Verify Biometric Match</h3>
          </div>

          {!verifyComplete ? (
            <>
              <div className="p-4 rounded-lg bg-purple-500/5 border border-purple-500/20">
                <p className="text-[10px] font-mono text-gray-400 mb-1">Verification Challenge</p>
                <p className="text-lg font-mono font-bold snsx-text-gradient select-all tracking-wide">
                  {verifyChallenge || 'Click refresh to get a challenge...'}
                </p>
                <p className="text-[10px] font-mono text-gray-500 mt-1">
                  Type this phrase to verify your biometric identity
                </p>
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-2 text-xs font-mono text-gray-400">
                  <Activity size={12} />
                  Verification typing
                </label>
                <input
                  ref={verifyInputRef}
                  type="text"
                  value={verifyUserText}
                  onChange={handleVerifyTypedInputChange}
                  onKeyDown={handleVerifyKeyDown}
                  onKeyUp={handleVerifyKeyUp}
                  placeholder="Type the verification phrase..."
                  className="snsx-input w-full"
                  autoFocus
                />
                <div className="flex gap-2 items-center">
                  <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-purple-500 rounded-full transition-all duration-200"
                      style={{
                        width: verifyChallenge
                          ? `${Math.min(100, (verifyUserText.length / verifyChallenge.length) * 100)}%`
                          : '0%',
                      }}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-gray-500">
                    {verifyUserText.length}/{verifyChallenge.length}
                  </span>
                </div>
              </div>

              {renderTypingRhythmChart(verifyKeystrokes, 'Verification Keystroke Rhythm')}

              <div className="flex gap-2">
                <button onClick={fetchVerifyChallenge} className="snsx-button-ghost text-xs flex-1 flex items-center justify-center gap-1">
                  <RefreshCw size={12} /> New Challenge
                </button>
                <button
                  onClick={handleVerify}
                  disabled={verifying || !verifyComplete}
                  className="snsx-button snsx-button-accent text-xs flex-1 flex items-center justify-center gap-1"
                >
                  {verifying ? (
                    <><Loader2 size={12} className="animate-spin" /> Verifying...</>
                  ) : (
                    <><UserCheck size={12} /> Verify Identity</>
                  )}
                </button>
              </div>
            </>
          ) : verifyResult ? (
            <div className="space-y-4">
              <div className={`flex items-center gap-3 p-4 rounded-lg border text-sm font-mono ${
                verifyResult.match
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                  : 'bg-red-500/10 text-red-400 border-red-500/20'
              }`}>
                {verifyResult.match ? (
                  <CheckCircle size={24} />
                ) : (
                  <XCircle size={24} />
                )}
                <div>
                  <p className="font-bold">{verifyResult.match ? 'Identity Verified' : 'Identity Mismatch'}</p>
                  <p className="text-xs opacity-70">Score: {verifyResult.score.toFixed(1)} | Confidence: {(verifyResult.confidence * 100).toFixed(0)}%</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 rounded-lg bg-white/[0.03] border border-[var(--snsx-border)]">
                  <p className="text-[9px] font-mono text-gray-500">Match</p>
                  <p className={`text-lg font-mono font-bold ${verifyResult.match ? 'text-emerald-400' : 'text-red-400'}`}>
                    {verifyResult.match ? 'YES' : 'NO'}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-white/[0.03] border border-[var(--snsx-border)]">
                  <p className="text-[9px] font-mono text-gray-500">Score</p>
                  <p className="text-lg font-mono font-bold text-white">{verifyResult.score.toFixed(1)}</p>
                </div>
                <div className="p-3 rounded-lg bg-white/[0.03] border border-[var(--snsx-border)]">
                  <p className="text-[9px] font-mono text-gray-500">Confidence</p>
                  <p className="text-lg font-mono font-bold text-purple-400">{(verifyResult.confidence * 100).toFixed(0)}%</p>
                </div>
              </div>

              {Object.keys(verifyResult.deviations).length > 0 && (
                <div className="p-4 rounded-lg bg-white/[0.03] border border-[var(--snsx-border)]">
                  <p className="text-[10px] font-mono text-gray-500 mb-2">Deviation Details</p>
                  <div className="space-y-1.5">
                    {Object.entries(verifyResult.deviations).map(([metric, value]) => (
                      <div key={metric} className="flex items-center gap-2 text-[10px] font-mono">
                        <span className="text-gray-400 w-32 truncate">{metric}</span>
                        <div className="flex-1 h-1 bg-white/10 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              Math.abs(value) < 0.2 ? 'bg-emerald-400' : Math.abs(value) < 0.5 ? 'bg-yellow-400' : 'bg-red-400'
                            }`}
                            style={{ width: `${Math.min(100, Math.abs(value) * 100)}%` }}
                          />
                        </div>
                        <span className={`w-12 text-right ${
                          Math.abs(value) < 0.2 ? 'text-emerald-400' : Math.abs(value) < 0.5 ? 'text-yellow-400' : 'text-red-400'
                        }`}>
                          {typeof value === 'number' ? value.toFixed(3) : String(value)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <button
                onClick={() => {
                  setVerifyComplete(false);
                  setVerifyResult(null);
                  setVerifyUserText('');
                  setVerifyKeystrokes([]);
                  fetchVerifyChallenge();
                }}
                className="w-full snsx-button snsx-button-ghost flex items-center justify-center gap-2 text-xs"
              >
                <RefreshCw size={12} /> Verify Again
              </button>
            </div>
          ) : (
            <button
              onClick={fetchVerifyChallenge}
              disabled={challengeLoading}
              className="w-full snsx-button snsx-button-primary flex items-center justify-center gap-2"
            >
              {challengeLoading ? (
                <><Loader2 size={16} className="animate-spin" /> Loading Challenge...</>
              ) : (
                <><RefreshCw size={16} /> Capture Again for Verification</>
              )}
            </button>
          )}

          <button onClick={() => setCurrentStep(4)} className="snsx-button-ghost text-xs w-full">
            Back
          </button>
        </div>
      )}
    </div>
  );
}
