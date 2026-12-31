// Bucăți de interfață folosite și pe laptop, și pe telefon.
import { SLOTS } from './engine.js';

export const esc = (text) =>
  String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const ICONS = {
  desen: '<path d="M10 38l3-11L32 8q3-2 6 1t1 6L20 35z"/><path d="M28 12l8 8M13 27l8 8M7 43q10-4 17 0t17-2"/>',
  vorbit: '<path d="M24 7c11 0 18 6 18 14s-7 14-18 14l-4 0L9 42l3-10C8 29 6 25 6 21 6 13 13 7 24 7z"/><path d="M15 18h18M15 25h12"/>',
  'mimă': '<circle cx="24" cy="12" r="6"/><path d="M24 18v14M24 32l-7 11M24 32l7 11M24 23l-11-3-3-10M24 23l11-3 3-10M6 9l4 1 1-5M42 9l-4 1-1-5"/>',
};

export const icon = (kind) =>
  `<svg class="icon" viewBox="0 0 48 48" aria-hidden="true">${ICONS[kind]}</svg>`;

export const iconPaths = (kind) => ICONS[kind];

export const LOGO = '<span class="logo" aria-label="Mimă &amp; Co."><span>Mimă</span> <i>&amp;</i> <span>Co.</span></span>';

export const back = (value) =>
  `<span class="side back"><span class="mini">Mimă &amp; Co.</span><b>${value}</b></span>`;

export function front(card, slot) {
  const rows = card.words.map((word, i) => {
    const on = i === slot;
    return `<span class="row${on ? ' on' : ''}${i === card.red ? ' red' : ''}" style="--c:${SLOTS[i].hex}">
      <span class="tag${i === 4 || i === 2 || i === 1 ? ' light' : ''}">${icon(SLOTS[i].kind)}</span>
      <span class="word"${on ? '' : ' aria-hidden="true"'}>${esc(word)}</span></span>`;
  });
  return `<span class="side front">${rows.join('')}</span>`;
}

export const clock = (ms) => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export function describe(result, teams) {
  const name = (i) => `<b>${esc(teams[i].name)}</b>`;
  const word = `„${esc(result.word)}”`;
  let text;
  if (result.winner === null) {
    text = result.reason === 'timp' ? `Timpul a expirat. Cuvântul era ${word}.` : `Neghicit. Cuvântul era ${word}.`;
  } else {
    text = `${word}, ghicit de ${name(result.winner)}. ` + result.moves
      .map((m) => `${name(m.team)} +${m.to - m.from}`).join(', ') + '.';
  }
  return text + result.bumps.map((b) => ` ${name(b.team)} merge înapoi ${b.from - b.to}.`).join('');
}

// Ține ecranul aprins cât timp pagina e vizibilă.
export function keepAwake() {
  const ask = () => { if (!document.hidden) navigator.wakeLock?.request('screen').catch(() => {}); };
  ask();
  document.addEventListener('visibilitychange', ask);
  document.addEventListener('pointerdown', ask, { once: true });
}
