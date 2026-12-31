// Sunete generate din cod, fără fișiere audio.
let ctx;
let on = localStorage.getItem('mima-sunet') !== 'nu';

document.addEventListener('pointerdown', () => {
  ctx ??= new AudioContext();
  ctx.resume();
});

function tone(freq, at, length, { type = 'triangle', to = freq, volume = 0.2 } = {}) {
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + length);
}

const SOUNDS = {
  flip: () => tone(280, 0, 0.18, { to: 760 }),
  start: () => { tone(440, 0, 0.12); tone(660, 0.12, 0.2); },
  tick: () => tone(900, 0, 0.06, { type: 'square', volume: 0.08 }),
  step: () => tone(520, 0, 0.07, { volume: 0.12 }),
  open: () => [523, 659, 784, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.14)),
  good: () => [523, 659, 784].forEach((f, i) => tone(f, i * 0.1, 0.22)),
  bad: () => tone(300, 0, 0.5, { to: 120, type: 'sawtooth', volume: 0.12 }),
  win: () => [523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.16, 0.32)),
};

export const play = (name) => { if (on && ctx?.state === 'running') SOUNDS[name](); };
export const soundOn = () => on;
export function toggleSound() {
  on = !on;
  localStorage.setItem('mima-sunet', on ? 'da' : 'nu');
}
