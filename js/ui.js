// Bucăți de interfață folosite și pe laptop, și pe telefon.
import { SLOTS } from './engine.js';

export const esc = (text) =>
  String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Ilustrații proprii, desenate într-un pătrat de 60 × 60 cu centrul în (0, 0).
const ART = {
  desen: `
    <path d="M-28 6L8 -4 28 14-8 27z" fill="#fff"/>
    <path d="M-15 11q5-9 9-2t9-3 8 3" fill="none" stroke="#d3121b"/>
    <path d="M1 9L4-1 21-27l8 5L12 4z" fill="#ffb01f"/><path d="M1 9L4-1l8 5z" fill="#f6d9b4"/><path d="M1 9l1-4 3 2z" fill="#241f21"/>
    <path d="M21-27l3-3 7 5-2 3z" fill="#ff7f9a"/>
    <path d="M30 6q-9 5-15 1-5-2-3-5-5-2-1-6-3-5 3-6 2-5 8-2l8 4z" fill="#f3bd93"/><path d="M12 2l7 1M11-4l8 1" fill="none"/>`,
  vorbit: `
    <path d="M-29 29q1-15 14-16 14 1 16 16z" fill="#7a3fc4"/>
    <path d="M-18 6h8v10q-4 4-8 0z" fill="#e8a87c"/>
    <path d="M-26-6q0-15 13-15T0-6q0 16-13 16T-26-6z" fill="#f3bd93"/>
    <path d="M-27-3q-5-22 12-23Q0-27 2-13-7-12-13-17q-4 8-10 8-1 4-4 6z" fill="#3b2417"/>
    <circle cx="-16" cy="-6" r="1.600" fill="#241f21" stroke="none"/><circle cx="-7" cy="-6" r="1.600" fill="#241f21" stroke="none"/>
    <path d="M-15 0h9q-1 7-5 7t-4-7z" fill="#a81620"/>
    <path d="M15-28q14 0 14 12T15-4q-4 0-6-1L2 0l2-8q-3-3-3-8 0-12 14-12z" fill="#fff"/>
    <path d="M8-19h14M8-13h9" fill="none" stroke-width="2.500"/>`,
  'mimă': `
    <path d="M-17 29q0-18 17-18t17 18z" fill="#fff"/><path d="M-15 19h30M-17 25h34" fill="none" stroke-width="3"/>
    <path d="M-14 20L-24 6M14 20L24 6" fill="none" stroke-width="8"/><path d="M-14 20L-24 6M14 20L24 6" fill="none" stroke="#fff" stroke-width="4.500"/>
    <path d="M-29 5q-2-8 1-13l2 5 1-7 3 7 3-4q1 8-3 13z" fill="#fff"/><path d="M29 5q2-8-1-13l-2 5-1-7-3 7-3-4q-1 8 3 13z" fill="#fff"/>
    <path d="M-12-6q0-13 12-13T12-6Q12 10 0 10T-12-6z" fill="#fff"/>
    <path d="M-15-15q0-12 16-12 15 1 14 10-14-5-30 2z" fill="#d3121b"/><path d="M2-27l2-3" fill="none"/>
    <path d="M-5-9v7M5-9v7" fill="none" stroke-width="2.200"/><path d="M-4 3q4 4 8 0" fill="none" stroke="#d3121b" stroke-width="2.500"/>`,
};

export const art = (kind) => `<g class="art">${ART[kind]}</g>`;
export const icon = (kind) => `<svg class="icon" viewBox="-31 -31 62 62" aria-hidden="true">${art(kind)}</svg>`;

export const LOGO = '<span class="logo" aria-label="Mimă &amp; Co."><span>Mimă</span> <i>&amp;</i> <span>Co.</span></span>';

export const back = (value) =>
  `<span class="side back"><span class="mini">Mimă &amp; Co.</span><b>${value}</b></span>`;

export function front(card, slot) {
  const rows = card.words.map((word, i) => {
    const on = i === slot;
    return `<span class="row${on ? ' on' : ''}${i === card.red ? ' red' : ''}${word.length > 22 ? ' long' : ''}" style="--c:${SLOTS[i].hex}">
      <span class="tag">${icon(SLOTS[i].kind)}</span>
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
