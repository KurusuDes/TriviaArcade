// Sonidos sintetizados (sin archivos). Solo suenan en la tele.
let ctx = null;
let muted = new URLSearchParams(location.search).has('mute');

export const isMuted = () => muted;
export function toggleMute() { muted = !muted; return muted; }

function ac() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, { type = 'square', vol = 0.06, delay = 0, slide = 0 } = {}) {
  if (muted) return;
  const c = ac();
  const t0 = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

export const sfx = {
  join: () => { tone(660, 0.08); tone(990, 0.1, { delay: 0.07 }); },
  tick: () => tone(880, 0.04, { vol: 0.03 }),
  start: () => [523, 659, 784].forEach((f, i) => tone(f, 0.12, { delay: i * 0.08 })),
  reveal: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.14, { delay: i * 0.07, type: 'triangle', vol: 0.08 })),
  hit: () => tone(220, 0.25, { type: 'sawtooth', slide: -160, vol: 0.07 }),
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.16, { delay: i * 0.11, type: 'triangle', vol: 0.08 })),
};
