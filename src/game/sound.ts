import { GameState } from './types';

export type SoundEffect =
  | 'move'
  | 'capture'
  | 'shield'
  | 'freeze'
  | 'fire'
  | 'skill'
  | 'victory'
  | 'defeat';

const MUTE_STORAGE_KEY = 'wow-augment-chess-muted-v1';

let audioCtx: AudioContext | null = null;
let mutedCache: boolean | null = null;

export function getMuted(): boolean {
  if (mutedCache !== null) return mutedCache;
  try {
    mutedCache = window.localStorage.getItem(MUTE_STORAGE_KEY) === '1';
  } catch {
    mutedCache = false;
  }
  return mutedCache;
}

export function setMuted(muted: boolean): void {
  mutedCache = muted;
  try {
    window.localStorage.setItem(MUTE_STORAGE_KEY, muted ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  type: OscillatorType,
  startFreq: number,
  endFreq: number,
  durationSec: number,
  volume: number,
  delaySec = 0
): void {
  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(startFreq, now);
  if (endFreq !== startFreq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + durationSec);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function playSound(effect: SoundEffect): void {
  if (getMuted()) return;
  const ctx = getContext();
  if (!ctx) return;

  switch (effect) {
    case 'move':
      playTone(ctx, 'triangle', 190, 95, 0.075, 0.14);
      break;

    case 'capture':
      playTone(ctx, 'sawtooth', 260, 88, 0.11, 0.12);
      playTone(ctx, 'triangle', 520, 210, 0.09, 0.1, 0.02);
      break;

    case 'shield':
      playTone(ctx, 'sine', 880, 1180, 0.18, 0.12);
      playTone(ctx, 'triangle', 1320, 1760, 0.22, 0.08, 0.04);
      break;

    case 'freeze':
      playTone(ctx, 'sine', 1240, 1980, 0.16, 0.1);
      playTone(ctx, 'sine', 1660, 2320, 0.18, 0.08, 0.04);
      break;

    case 'fire':
      playTone(ctx, 'sawtooth', 145, 42, 0.26, 0.16);
      playTone(ctx, 'triangle', 220, 60, 0.2, 0.12, 0.03);
      break;

    case 'skill':
      playTone(ctx, 'triangle', 440, 554, 0.12, 0.11, 0);
      playTone(ctx, 'triangle', 554, 659, 0.12, 0.11, 0.07);
      playTone(ctx, 'sine', 659, 880, 0.18, 0.12, 0.14);
      break;

    case 'victory':
      playTone(ctx, 'triangle', 523.25, 523.25, 0.14, 0.13, 0);
      playTone(ctx, 'triangle', 659.25, 659.25, 0.14, 0.13, 0.1);
      playTone(ctx, 'triangle', 783.99, 783.99, 0.16, 0.14, 0.2);
      playTone(ctx, 'sine', 1046.5, 1046.5, 0.34, 0.16, 0.32);
      break;

    case 'defeat':
      playTone(ctx, 'sawtooth', 246.94, 220, 0.22, 0.11, 0);
      playTone(ctx, 'sawtooth', 220, 196, 0.24, 0.11, 0.18);
      playTone(ctx, 'triangle', 174.61, 130.81, 0.4, 0.13, 0.36);
      break;
  }
}

export function playSoundsForTransition(prev: GameState, next: GameState): void {
  if (getMuted()) return;

  if (next.status === 'stage_victory' || next.status === 'run_victory') {
    playSound('victory');
    return;
  }
  if (next.status === 'defeat') {
    playSound('defeat');
    return;
  }

  const labels = next.effectPings.map((p) => p.label);
  const hasShield = labels.some((l) => l.includes('보호막'));
  const hasFreeze = labels.some((l) => l.includes('빙결'));
  const hasFire = labels.some((l) => l.includes('용암') || l.includes('대격변') || l.includes('설퍼라스'));

  if (hasFire) {
    playSound('fire');
  } else if (hasShield) {
    playSound('shield');
  } else if (hasFreeze) {
    playSound('freeze');
  } else if (next.pieces.length < prev.pieces.length) {
    playSound('capture');
  } else if (next.lastMove !== prev.lastMove) {
    playSound('move');
  }
}
