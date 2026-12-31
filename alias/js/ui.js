// Elementele de interfață proprii jocului: sigla, cartonașul cu numere, aspectul tablei, lista de cuvinte.
import { esc, art } from '../../js/ui.js';

const COLORS = ['#FFDF00', '#EC008D', '#28B34B', '#F7941D', '#009BDF', '#D3121B', '#8E4BD0', '#12A594'];

export const LOGO = '<span class="logo" aria-label="Vorbă &amp; Co."><span>Vorbă</span> <i>&amp;</i> <span>Co.</span></span>';

export const numberChip = (n) => `<span class="number" style="--c:${COLORS[n]}">${n + 1}</span>`;

export const SKIN = {
  felt: ['#3c78cf', '#132a66'],
  pile: ['#6db7f2', '#2f6fd0', '#1b3f93'],
  field(game, i) {
    const { n, open } = game.fields[i];
    const star = '<path class="star" d="M0-31L8-12 29-10 13 4 18 25 0 14-18 25-13 4-29-10-8-12z"/>';
    return { hex: COLORS[n], art: `${open ? star : ''}<text class="num" y="${open ? 11 : 14}" font-size="${open ? 30 : 42}">${n + 1}</text>` };
  },
  piles(top, bottom, x) {
    const w = 132;
    const h = 185;
    const card = (dx, dy, turn) => `<g transform="translate(${dx} ${dy}) rotate(${turn})">
      <rect x="${-w / 2 + 5}" y="${-h / 2 + 6}" width="${w}" height="${h}" rx="13" fill="#0006"/>
      <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="13" fill="#fff" stroke="#000" stroke-width="4"/>
      <rect x="${-w / 2 + 8}" y="${-h / 2 + 8}" width="${w - 16}" height="${h - 16}" rx="7" fill="url(#pileFill)"/>`;
    return `<g class="pile" transform="translate(${x} ${(top + bottom) / 2 - 40})">
      ${card(-3, 8, -7)}</g>${card(3, 3, 5)}</g>${card(0, 0, -1)}
        <text y="-58" font-size="21" fill="#fff" stroke-width="5">Vorbă &amp; Co.</text>
        <g transform="translate(0 14) scale(1.700)">${art('vorbit')}</g></g></g>
      <g class="pile" transform="translate(${x} ${(top + bottom) / 2 + 118})">
        <g transform="scale(.8)">${'<path class="star" d="M0-31L8-12 29-10 13 4 18 25 0 14-18 25-13 4-29-10-8-12z"/>'}</g>
        <text y="42" font-size="19" fill="#fff" stroke-width="5">rundă deschisă</text></g>`;
  },
};

export const back = () => `<span class="side back"><span class="mini">Vorbă &amp; Co.</span>
  <svg class="talk" viewBox="-31 -31 62 62" aria-hidden="true">${art('vorbit')}</svg></span>`;

export function front(words, slot) {
  const rows = words.map((word, i) => {
    const on = i === slot;
    return `<span class="row${on ? ' on' : ''}${word.length > 16 ? ' long' : ''}" style="--c:${COLORS[i]}">
      <span class="tag">${i + 1}</span><span class="word"${on ? '' : ' aria-hidden="true"'}>${esc(word)}</span></span>`;
  });
  return `<span class="side front">${rows.join('')}</span>`;
}

// Un cuvânt jucat: cine l-a ghicit, sau de ce nu aduce nimic.
export const verdict = (p, teams) =>
  p.winner !== null ? `✓ ${esc(teams[p.winner].name)}` : p.last ? 'neghicit' : '✗ sărit −1';

export const playedList = (played, teams) => `<ul class="played">${played.map((p) =>
  `<li class="${p.winner === null ? 'miss' : ''}" style="--t:${p.winner === null ? '#ddd' : teams[p.winner].hex}">${esc(p.word)}
    <small>${verdict(p, teams)}</small></li>`).join('')}</ul>`;

export function describe({ team, played, moves }, teams) {
  const name = (i) => `<b>${esc(teams[i].name)}</b>`;
  const good = played.filter((p) => p.winner !== null).length;
  const skipped = played.filter((p) => p.winner === null && !p.last).length;
  const moved = moves.map((m) => `${name(m.team)} +${m.to - m.from}`).join(', ') || 'niciun pion nu se mută';
  return `Tura echipei ${name(team)}: ghicite ${good}, sărite ${skipped}. Avans: ${moved}.`;
}
