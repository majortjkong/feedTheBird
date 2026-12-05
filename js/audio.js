// Synthetisierte Soundeffekte via WebAudio – keine Audio-Assets noetig.
let actx = null;
let muted = localStorage.getItem('ftb_muted') === '1';

export function initAudio() {
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
  } catch { /* Audio nicht verfuegbar – Spiel laeuft trotzdem */ }
}

export function toggleMute() {
  muted = !muted;
  localStorage.setItem('ftb_muted', muted ? '1' : '0');
  return muted;
}

export const isMuted = () => muted;

function tone({ type = 'sine', f0 = 440, f1, t0 = 0, dur = 0.1, gain = 0.2 }) {
  if (!actx || muted) return;
  const t = actx.currentTime + t0;
  const osc = actx.createOscillator();
  const g = actx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f0, t);
  if (f1 !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(actx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function noiseBurst({ t0 = 0, dur = 0.08, gain = 0.3, freq = 900, q = 1 }) {
  if (!actx || muted) return;
  const t = actx.currentTime + t0;
  const n = Math.max(1, Math.floor(actx.sampleRate * dur));
  const buf = actx.createBuffer(1, n, actx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = actx.createBufferSource();
  src.buffer = buf;
  const bp = actx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = freq;
  bp.Q.value = q;
  const g = actx.createGain();
  g.gain.value = gain;
  src.connect(bp).connect(g).connect(actx.destination);
  src.start(t);
}

export const sfx = {
  // Zubenussen: kurzer knackiger Biss +Dumpf
  chomp() {
    noiseBurst({ dur: 0.07, gain: 0.5, freq: 700, q: 0.8 });
    tone({ type: 'triangle', f0: 170, f1: 60, dur: 0.13, gain: 0.5 });
  },
  // Vogel-Refrain nach dem Fressen (drei schnelle Pfeiftöne)
  chirp() {
    tone({ f0: 2900, f1: 3600, dur: 0.07, gain: 0.15 });
    tone({ t0: 0.11, f0: 3100, f1: 3800, dur: 0.07, gain: 0.13 });
    tone({ t0: 0.22, f0: 2900, f1: 3500, dur: 0.09, gain: 0.11 });
  },
  // Schnabel klappt auf (Antizipation)
  gape() {
    noiseBurst({ dur: 0.05, gain: 0.10, freq: 1500, q: 2 });
  },
  // Schnur-Klackern beim Einziehen (sehr dezent)
  reelTick() {
    noiseBurst({ dur: 0.018, gain: 0.07, freq: 2600, q: 4 });
  },
  // Score-Tick
  score() {
    tone({ type: 'square', f0: 880, f1: 1320, dur: 0.09, gain: 0.05 });
  },
};