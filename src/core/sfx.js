// Subtle Web Audio API Feedback Chimes (Zero external audio files, respects mute setting)
import { store } from './store.js';

let audioCtx = null;

function getCtx() {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!audioCtx) audioCtx = new AC();
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}

function tone(freq, duration, startOffset = 0, gainVal = 0.08, type = 'sine') {
  if (!store.getState().soundEnabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {}
}

export function playCorrectSfx() {
  tone(587.33, 0.14, 0, 0.075, 'sine');     // D5
  tone(880.0, 0.22, 0.09, 0.08, 'sine');    // A5
}

export function playWrongSfx() {
  tone(246.94, 0.16, 0, 0.07, 'triangle');  // B3
  tone(196.0, 0.22, 0.1, 0.065, 'triangle'); // G3
}

export function playLevelClearSfx() {
  tone(523.25, 0.14, 0, 0.07, 'sine');      // C5
  tone(659.25, 0.14, 0.1, 0.07, 'sine');    // E5
  tone(783.99, 0.16, 0.2, 0.075, 'sine');   // G5
  tone(1046.5, 0.34, 0.31, 0.085, 'sine');  // C6
}
