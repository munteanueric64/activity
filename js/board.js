// Tabla desenată în SVG: un drum șerpuit de câmpuri colorate și pionii echipelor.
import { SLOTS } from './engine.js';
import { iconPaths, esc } from './ui.js';

const COLUMNS = { 24: 7, 36: 8, 48: 10 };
const PITCH = 120;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function createBoard(el, game, onStep) {
  const cols = COLUMNS[game.length];
  const rows = Math.ceil((game.length + 1) / cols);
  const at = (i) => {
    const row = Math.floor(i / cols);
    const col = row % 2 ? cols - 1 - (i % cols) : i % cols;
    return [col * PITCH + PITCH / 2, row * PITCH + PITCH / 2];
  };
  const path = game.fields.map((_, i) => at(i).join(',')).join(' ');
  const fields = game.fields.map((slot, i) => {
    const [x, y] = at(i);
    const { hex, kind } = SLOTS[slot];
    if (i === game.length) {
      return `<g transform="translate(${x} ${y})"><circle r="54" class="goal"/><path class="star" d="M0-38l11 25 27 3-20 18 6 27-24-14-24 14 6-27-20-18 27-3z"/></g>`;
    }
    const label = i === 0 ? '<text class="start" y="44">START</text>' : `<text class="num" x="-40" y="-29">${i}</text>`;
    return `<g transform="translate(${x} ${y})"><rect x="-49" y="-49" width="98" height="98" rx="22" fill="${hex}" class="field"/>
      <path class="shine" d="M-40-20q0-21 21-21h38q-45 4-59 36z"/>
      <g class="glyph${[1, 2, 4].includes(slot) ? ' light' : ''}" transform="translate(-24 ${i === 0 ? -34 : -22})">${iconPaths(kind)}</g>${label}</g>`;
  });
  const pawns = game.teams.map((t) =>
    `<g class="pawn"><title>${esc(t.name)}</title><ellipse cy="21" rx="19" ry="6" class="shadow"/>
      <path d="M-17 20q1-17 11-22a12 12 0 1 1 12 0q10 5 11 22z" fill="${t.hex}"/><circle cx="-4" cy="-15" r="3.500" class="gleam"/></g>`);

  el.innerHTML = `<svg viewBox="0 0 ${cols * PITCH} ${rows * PITCH}" role="img" aria-label="Tabla de joc">
    <polyline points="${path}" class="road-edge"/><polyline points="${path}" class="road"/>${fields.join('')}${pawns.join('')}</svg>`;

  const nodes = [...el.querySelectorAll('.pawn')];
  let shown = game.teams.map((t) => t.pos);
  let run = 0;

  function place() {
    shown.forEach((pos, i) => {
      const here = shown.flatMap((p, j) => (p === pos ? [j] : []));
      const k = here.indexOf(i);
      const [x, y] = at(pos);
      const perRow = Math.min(3, here.length);
      const dx = here.length === 1 ? 0 : ((k % 3) - (perRow - 1) / 2) * 31;
      const dy = here.length <= 3 ? 10 : k < 3 ? -12 : 26;
      nodes[i].style.transform = `translate(${x + dx}px, ${y + dy}px)`;
    });
  }
  place();

  return {
    set(teams) {
      run++;
      shown = teams.map((t) => t.pos);
      place();
    },
    async animate(result, teams) {
      const mine = ++run;
      for (const m of result.moves) {
        for (let p = m.from + 1; p <= m.to; p++) {
          shown[m.team] = p;
          place();
          onStep();
          await wait(280);
          if (run !== mine) return;
        }
      }
      for (const b of result.bumps) shown[b.team] = b.to;
      shown = teams.map((t) => t.pos);
      place();
    },
  };
}
