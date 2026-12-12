let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function clampVolume(volume: number): number {
  if (!Number.isFinite(volume)) return 0.7;
  return Math.max(0, Math.min(1, volume));
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startTime: number,
  duration: number,
  gainValue: number,
  type: OscillatorType = 'triangle',
  freqEnd?: number,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);
  if (freqEnd !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);
  }

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(gainValue, startTime + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.015);
}

export function playClick(volume = 0.7): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const v = clampVolume(volume) * 0.14;
  if (v <= 0) return;
  playTone(ctx, 520, ctx.currentTime, 0.045, v, 'sine', 380);
}

export function playDiceRoll(volume = 0.7): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const v = clampVolume(volume) * 0.16;
  if (v <= 0) return;

  const now = ctx.currentTime;
  const taps = [
    { offset: 0, freq: 310 },
    { offset: 0.055, freq: 420 },
    { offset: 0.115, freq: 270 },
    { offset: 0.175, freq: 380 },
    { offset: 0.24, freq: 340 },
  ];
  for (const tap of taps) {
    playTone(ctx, tap.freq, now + tap.offset, 0.04, v, 'triangle', tap.freq * 0.65);
  }
}

export function playStep(volume = 0.7): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const v = clampVolume(volume) * 0.16;
  if (v <= 0) return;
  const now = ctx.currentTime;
  playTone(ctx, 440, now, 0.05, v, 'triangle', 330);
}

export function playExitBase(volume = 0.7): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const v = clampVolume(volume) * 0.18;
  if (v <= 0) return;
  const now = ctx.currentTime;
  playTone(ctx, 392, now, 0.09, v, 'triangle');
  playTone(ctx, 523.25, now + 0.07, 0.14, v, 'triangle');
}

export function playCapture(volume = 0.7): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const v = clampVolume(volume) * 0.24;
  if (v <= 0) return;
  const now = ctx.currentTime;
  playTone(ctx, 260, now, 0.12, v, 'sawtooth', 95);
  playTone(ctx, 587.33, now + 0.07, 0.15, v * 0.75, 'triangle', 740);
}

export function playFinishPiece(volume = 0.7): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const v = clampVolume(volume) * 0.2;
  if (v <= 0) return;
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99];
  notes.forEach((freq, idx) => {
    playTone(ctx, freq, now + idx * 0.075, 0.16, v, 'triangle');
  });
}

export function playVictory(volume = 0.7): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const v = clampVolume(volume) * 0.22;
  if (v <= 0) return;
  const now = ctx.currentTime;
  const fanfare = [
    { freq: 523.25, time: 0, dur: 0.14 },
    { freq: 659.25, time: 0.11, dur: 0.14 },
    { freq: 783.99, time: 0.22, dur: 0.14 },
    { freq: 1046.5, time: 0.34, dur: 0.42 },
  ];
  for (const n of fanfare) {
    playTone(ctx, n.freq, now + n.time, n.dur, v, 'triangle');
  }
}

export function playTurnBlocked(volume = 0.7): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const v = clampVolume(volume) * 0.15;
  if (v <= 0) return;
  const now = ctx.currentTime;
  playTone(ctx, 220, now, 0.09, v, 'sine', 180);
  playTone(ctx, 185, now + 0.1, 0.12, v, 'sine', 150);
}
