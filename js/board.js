// Tabla în SVG: drum șerpuit pe 4 coloane, start și final în romb, pachetele de cartonașe în dreapta.
import { SLOTS, VALUES, goalOf } from './engine.js';
import { art, esc } from './ui.js';

const W = 700;
const H = 960;
const COLS = 4;
const LEFT = 48;
const TOP = 48;
const CELL = 104;
const GAP = 11;
const DECK_X = 592; // centrul coloanei cu romburi și pachete
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function roundedRect(x, y, w, h, { tl = 0, tr = 0, br = 0, bl = 0 }) {
  return `M${x + tl} ${y}H${x + w - tr}q${tr} 0 ${tr} ${tr}V${y + h - br}q0 ${br} ${-br} ${br}H${x + bl}q${-bl} 0 ${-bl} ${-bl}V${y + tl}q0 ${-tl} ${tl} ${-tl}z`;
}

const diamond = (y, squares) => `<g transform="translate(${DECK_X} ${y}) rotate(45)">
  <rect x="-41" y="-41" width="82" height="82" rx="6" fill="#fff" stroke="#000" stroke-width="4"/>${squares}</g>`;

const grid = (n, color) => Array.from({ length: n * n }, (_, i) => {
  const s = 70 / n;
  return `<rect x="${-35 + (i % n) * s}" y="${-35 + Math.floor(i / n) * s}" width="${s}" height="${s}" fill="${color(i % n, Math.floor(i / n))}"/>`;
}).join('');

const arrow = (x, y, dir) =>
  `<path class="arrow" transform="translate(${x} ${y}) scale(${dir} 1)" d="M-17-7H0V-17L17 0 0 17V7H-17z"/>`;

function pile(value, y, h) {
  const w = h * 0.7;
  return `<g class="pile" data-pile="${value}" transform="translate(${DECK_X} ${y}) rotate(${(value - 4) * 2 + 1})">
    <rect x="${-w / 2 + 5}" y="${-h / 2 + 6}" width="${w}" height="${h}" rx="13" fill="#0006"/>
    <rect class="edge" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="13" fill="#fff" stroke="#000" stroke-width="4"/>
    <rect x="${-w / 2 + 8}" y="${-h / 2 + 8}" width="${w - 16}" height="${h - 16}" rx="7" fill="url(#pileFill)"/>
    <text y="${-h * 0.28}" font-size="${h * 0.115}" fill="#fff" stroke-width="5">Mimă &amp; Co.</text>
    <text y="${h * 0.32}" font-size="${h * 0.62}" fill="#ffd205" stroke-width="13">${value}</text></g>`;
}

// Aspectul propriu fiecărui joc: ce se vede pe câmpuri și în coloana din dreapta.
const MIMA = {
  felt: ['#1f8f45', '#075426'],
  pile: ['#8cc63a', '#2a9a3d', '#017a41'],
  field(game, i) {
    const { hex, kind } = SLOTS[game.fields[i]];
    return { hex, art: art(kind) };
  },
  piles(top, bottom) {
    const space = (bottom - top) / 3;
    const h = Math.min(190, space - 14);
    return [...VALUES].reverse().map((v, k) => pile(v, top + space * (k + 0.5), h)).join('');
  },
};

export function createBoard(el, game, onStep, skin = MIMA) {
  const goal = goalOf(game);
  const rows = game.length / COLS;
  const pitch = (H - 2 * TOP + GAP) / rows;
  const cellH = pitch - GAP;

  // Rândurile pare merg spre stânga, cele impare spre dreapta.
  const place4 = (i) => {
    const row = Math.floor((i - 1) / COLS);
    const step = (i - 1) % COLS;
    return { row, col: row % 2 ? step : COLS - 1 - step };
  };
  const startY = TOP + cellH / 2 + 26;
  const goalY = H - startY;
  const at = (i) => {
    if (i === 0) return [DECK_X, startY];
    if (i === goal) return [DECK_X, goalY];
    const { row, col } = place4(i);
    return [LEFT + col * CELL + CELL / 2, TOP + row * pitch + cellH / 2];
  };

  const R = 22;
  const cells = [];
  for (let i = 1; i <= game.length; i++) {
    const { row, col } = place4(i);
    const edge = (r) => (r % 2 ? COLS - 1 : 0); // coloana în care drumul coboară de pe rândul r
    const turnsDown = row < rows - 1 && col === edge(row);
    const cameDown = row > 0 && col === edge(row - 1);
    const side = col === 0 ? 'l' : 'r';
    const corners = {};
    if (turnsDown) corners[`t${side}`] = R;
    if (cameDown) corners[`b${side}`] = R;
    const h = cellH + (turnsDown ? GAP : 0);
    cells.push({ i, d: roundedRect(LEFT + col * CELL, TOP + row * pitch, CELL, h, corners) });
  }
  const scale = Math.min(CELL / 66, cellH / 63);
  const fields = cells.map(({ i, d }) => {
    const [x, y] = at(i);
    const { hex, art } = skin.field(game, i);
    return `<path d="${d}" fill="${hex}" class="cell"/><path d="${d}" fill="url(#glow)"/>
      <g transform="translate(${x} ${y}) scale(${scale})">${art}</g>`;
  }).join('');
  const under = (cls) => cells.map(({ d }) => `<path d="${d}" class="under ${cls}"/>`).join('');

  const piles = skin.piles(startY + 66, goalY - 66, DECK_X);

  // Raze din dreptunghiuri mici, ca lumina de pe tablă.
  const rays = Array.from({ length: 150 }, (_, k) => {
    const angle = k * 137.5;
    const far = 90 + ((k * 53) % 520);
    return `<rect x="${far}" y="-7" width="${24 + (k % 5) * 12}" height="${6 + (k % 4) * 4}" fill="#fff" opacity="${0.03 + (k % 3) * 0.02}" transform="rotate(${angle})"/>`;
  }).join('');

  const pawns = game.teams.map((t) =>
    `<g class="pawn"><title>${esc(t.name)}</title><ellipse cy="19" rx="15" ry="5" class="shadow"/>
      <path d="M0 20C-19 20-14 4-7-1A12 12 0 1 1 7-1C14 4 19 20 0 20z" fill="${t.hex}"/><circle cx="-4" cy="-13" r="3.200" class="gleam"/></g>`);

  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Tabla de joc">
    <defs>
      <radialGradient id="felt"><stop offset="0" stop-color="${skin.felt[0]}"/><stop offset="1" stop-color="${skin.felt[1]}"/></radialGradient>
      <radialGradient id="pileFill"><stop offset="0" stop-color="${skin.pile[0]}"/><stop offset=".6" stop-color="${skin.pile[1]}"/><stop offset="1" stop-color="${skin.pile[2]}"/></radialGradient>
      <radialGradient id="glow"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <clipPath id="inside"><rect x="14" y="14" width="${W - 28}" height="${H - 28}" rx="10"/></clipPath>
    </defs>
    <rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="20" fill="#fff" stroke="#000" stroke-width="4"/>
    <rect x="12" y="12" width="${W - 24}" height="${H - 24}" rx="12" fill="url(#felt)" stroke="#000" stroke-width="5"/>
    <g clip-path="url(#inside)"><g transform="translate(${W / 2} ${H / 2})">${rays}</g></g>
    ${under('black')}${under('white')}${fields}
    ${diamond(startY, grid(2, (c, r) => ['#009BDF', '#D3121B', '#28B34B', '#FFDF00'][r * 2 + c]))}
    ${diamond(goalY, grid(4, (c, r) => ((c + r) % 2 ? '#fff' : '#111')))}
    ${arrow(LEFT + COLS * CELL + 18, TOP + cellH / 2, -1)}${arrow(LEFT + COLS * CELL + 18, H - TOP - cellH / 2, 1)}
    ${piles}${pawns.join('')}</svg>`;

  const nodes = [...el.querySelectorAll('.pawn')];
  let shown = game.teams.map((t) => t.pos);
  let run = 0;

  function place() {
    shown.forEach((pos, i) => {
      const here = shown.flatMap((p, j) => (p === pos ? [j] : []));
      const k = here.indexOf(i);
      const [x, y] = at(pos);
      const inRow = here.length <= 3 ? here.length : k < 3 ? 3 : here.length - 3;
      const dx = ((k % 3) - (inRow - 1) / 2) * 30;
      const dy = here.length <= 3 ? 2 : k < 3 ? -14 : 14;
      nodes[i].style.transform = `translate(${x + dx}px, ${y + dy}px)`;
    });
  }
  place();

  return {
    pick(value) {
      el.querySelectorAll('.pile').forEach((p) => p.classList.toggle('picked', Number(p.dataset.pile) === value));
    },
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
      shown = teams.map((t) => t.pos);
      place();
    },
  };
}
