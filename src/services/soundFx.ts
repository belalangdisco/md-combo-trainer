import type { StepActionType } from '../types/combo';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctor) audioCtx = new Ctor();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playStepSfx(actionType: StepActionType, enabled: boolean): void {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;

  const playTone = (
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    delay = 0
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now + delay);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + delay + duration);
    gain.gain.setValueAtTime(0.0001, now + delay);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + delay + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + delay);
    osc.stop(now + delay + duration + 0.02);
  };

  switch (actionType) {
    case 'xyz':
      playTone(180, 520, 0.24, 'sawtooth', 0.06, 0);
      playTone(90, 42, 0.3, 'triangle', 0.14, 0.16);
      playTone(880, 1320, 0.18, 'sine', 0.05, 0.18);
      break;
    case 'synchro':
      playTone(660, 1320, 0.16, 'sine', 0.06, 0);
      playTone(880, 1760, 0.18, 'sine', 0.06, 0.08);
      playTone(110, 48, 0.26, 'triangle', 0.12, 0.14);
      break;
    case 'link':
      playTone(440, 880, 0.1, 'square', 0.035, 0);
      playTone(660, 1180, 0.12, 'square', 0.035, 0.07);
      playTone(100, 45, 0.25, 'triangle', 0.12, 0.14);
      break;
    case 'set':
      // Subtle swoosh + soft card placement thud
      playTone(320, 140, 0.08, 'sine', 0.04, 0);
      playTone(150, 62, 0.12, 'triangle', 0.09, 0.04);
      break;
    case 'flip':
      // Crisp snap + spell/trap activation chime
      playTone(480, 220, 0.07, 'triangle', 0.08, 0);
      playTone(740, 1180, 0.14, 'sine', 0.06, 0.05);
      playTone(1180, 1560, 0.16, 'triangle', 0.045, 0.11);
      break;
    case 'activate':
      // Sparkling Master Duel effect activation chime
      playTone(740, 1110, 0.14, 'sine', 0.06, 0);
      playTone(1110, 1480, 0.18, 'triangle', 0.05, 0.07);
      break;
    case 'chain':
      // Metallic ring + ascending chain link chimes
      playTone(580, 920, 0.1, 'triangle', 0.06, 0);
      playTone(920, 1380, 0.12, 'sine', 0.06, 0.06);
      playTone(1380, 1840, 0.16, 'sine', 0.05, 0.12);
      break;
    case 'special':
      // Fast whoosh + medium slam
      playTone(360, 720, 0.09, 'sine', 0.04, 0);
      playTone(210, 68, 0.17, 'triangle', 0.11, 0.05);
      break;
    case 'search':
      // Bright 3-note arpeggio for adding card to hand
      playTone(523, 523, 0.08, 'sine', 0.045, 0);
      playTone(659, 659, 0.08, 'sine', 0.045, 0.06);
      playTone(784, 1046, 0.14, 'sine', 0.055, 0.12);
      break;
    case 'setup':
    case 'end':
      // Soft phase/turn transition chime
      playTone(392, 523, 0.14, 'sine', 0.04, 0);
      break;
    default:
      // Crisp normal summon slam
      playTone(220, 75, 0.16, 'triangle', 0.1, 0);
      break;
  }
}
