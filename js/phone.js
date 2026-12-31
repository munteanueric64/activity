// Telefonul echipei: arată cartonașul și trimite comenzile către ecranul central.
import { joinRoom } from './net.js';
import { SLOTS, VALUES } from './engine.js';
import { esc, LOGO, back, front, clock, describe, keepAwake, icon } from './ui.js';

const app = document.getElementById('app');
const statusEl = document.getElementById('status');
const code = location.hash.slice(1).toUpperCase();

const memory = {
  get team() { const v = localStorage.getItem(`mima-echipa-${code}`); return v === null ? null : Number(v); },
  set team(v) {
    if (v === null) localStorage.removeItem(`mima-echipa-${code}`);
    else localStorage.setItem(`mima-echipa-${code}`, v);
  },
};
const client = localStorage.getItem('mima-telefon') ?? String(crypto.getRandomValues(new Uint32Array(2)));
localStorage.setItem('mima-telefon', client);

let view = null;
let deadline = null; // ora la care expiră timpul, după ceasul telefonului
let flipped = null; // cartonașul deja întors
let shown = ''; // ce e desenat acum, ca să nu reluăm animațiile degeaba
let room;

const hello = (team, force = false) => room.send({ t: 'hello', team, client, force });
const send = (action) => room.send({ t: 'act', action, turn: view.turn, phase: view.phase });

function draw(key, cls, hex, html) {
  if (key === shown) return false;
  shown = key;
  app.className = cls;
  app.style.setProperty('--t', hex ?? 'transparent');
  app.innerHTML = html;
  return true;
}

function drawLobby(msg) {
  view = null;
  if (msg.seat !== null) {
    const t = msg.teams[msg.seat];
    if (draw(`wait${JSON.stringify(t)}`, 'message', t.hex, `${LOGO}<div class="panel"><h2>${esc(t.name)}</h2>
      <p class="note">Sunteți conectați. Jocul începe de pe ecranul mare.</p></div>
      <button class="pill" id="leave">Schimbă echipa</button>`)) {
      app.querySelector('#leave').onclick = () => { memory.team = null; room.send({ t: 'leave' }); };
    }
    return;
  }
  if (!draw(`pick${JSON.stringify(msg.teams)}`, 'pick', null, `${LOGO}<h2>Ce echipă sunteți?</h2>
    ${msg.teams.map((t, i) => `<button class="teamButton" style="--t:${t.hex}" data-team="${i}">${esc(t.name)}
      ${t.taken ? '<small>are deja un telefon</small>' : ''}</button>`).join('')}`)) return;
  app.querySelectorAll('[data-team]').forEach((b) => {
    b.onclick = () => {
      const team = Number(b.dataset.team);
      if (msg.teams[team].taken && !confirm('Echipa are deja un telefon conectat. Îl înlocuiți cu acesta?')) return;
      memory.team = team;
      hello(team, true);
    };
  });
}

function drawView(v) {
  view = v;
  deadline = v.timeLeft === null || v.paused ? null : Date.now() + v.timeLeft;
  const me = v.teams[v.team];
  const now = v.teams[v.current];
  const { timeLeft, ...rest } = v;
  const key = JSON.stringify(rest);
  const result = v.result ? `<p class="paper result">${describe(v.result, v.teams)}</p>` : '';

  if (v.phase === 'finished') {
    const won = v.winner === v.team;
    draw(key, 'message', v.teams[v.winner].hex, `${LOGO}<div class="panel won"><h2>${won ? 'Ați câștigat!' : `Câștigă ${esc(v.teams[v.winner].name)}!`}</h2>
      <p class="note">${won ? 'Felicitări!' : 'Data viitoare e șansa voastră.'}</p></div>${result}`);
    return;
  }

  if (!v.active) {
    const open = v.open && ['ready', 'playing'].includes(v.phase);
    draw(key, 'message', me.hex, `${LOGO}<div class="panel"><h2>${esc(me.name)}</h2>
      ${open ? '<p class="alert">Rundă deschisă! Ghiciți și voi, cu voce tare.</p>' : ''}
      <p class="note">E rândul: ${esc(now.name)}</p></div>${result}`);
    return;
  }

  const slot = SLOTS[v.slot];
  const probe = `<p class="probe"><span class="chip" style="--c:${slot.hex}">${icon(slot.kind)}</span>${slot.kind}, ${slot.color}</p>`;

  if (v.phase === 'choose') {
    if (!draw(key, 'choose', me.hex, `<div class="panel"><h2>E rândul vostru!</h2>${probe}
      <p class="note">Dați telefonul jucătorului care joacă, apoi alegeți cartonașul.</p></div>
      <div class="deck">${VALUES.map((n, i) => `<button class="card" data-value="${n}" aria-label="Cartonaș de ${n}">${back(n)}</button>
        `).join('')}</div>
      <p class="legend"><span>ușor</span><span>mediu</span><span>greu</span></p>${result}`)) return;
    app.querySelectorAll('[data-value]').forEach((b) => {
      b.onclick = () => send({ type: 'choose', value: Number(b.dataset.value) });
    });
    return;
  }

  const open = flipped === v.card.id || v.phase !== 'ready';
  if (open) flipped = v.card.id;
  const openNote = v.open ? '<p class="alert">Rundă deschisă! Ghicesc toate echipele.</p>' : '';
  const answers = v.open
    ? `<p class="ask">Rundă deschisă! Cine a ghicit?</p><div class="winners">${v.teams.map((t, i) =>
      `<button class="teamButton" style="--t:${t.hex}" data-winner="${i}">${esc(t.name)}</button>`).join('')}</div>
      <button class="pill danger" data-winner="none">Nimeni</button>`
    : `<div class="answers"><button class="pill danger" data-winner="none">Neghicit</button>
      <button class="pill good" data-winner="${v.team}">Ghicit</button></div>`;
  const actions = {
    ready: `<div class="answers"><button class="pill" id="swap" ${v.canSwap ? '' : 'disabled'}>Alt cartonaș</button>
      <button class="pill good" id="go">Start</button></div>`,
    playing: v.paused ? '<button class="pill good" id="resume">Continuă</button>' : answers,
    judge: answers,
  }[v.phase];
  const top = {
    ready: `<p class="hint">${open ? 'Citește cuvântul, apoi apasă Start.' : 'Atinge cartonașul, fără să-l vadă echipa.'}</p>`,
    playing: `<p id="clock" class="clock">${clock(v.timeLeft)}</p>`,
    judge: '<p class="hint">Răspunsul a fost anulat. Alege din nou.</p>',
  }[v.phase];

  if (!draw(key, `turn${v.open ? ' isOpen' : ''}`, me.hex, `${top}
    <div class="stage"><button class="card${open ? ' open' : ''}" id="card" aria-label="${open ? 'Cartonașul' : 'Întoarce cartonașul'}">
      ${back(v.card.value)}${front(v.card, v.slot)}</button></div>
    <div class="actions" ${open ? '' : 'hidden'}>${v.phase === 'ready' ? openNote : ''}${actions}</div>`)) return;

  app.querySelector('#card').onclick = (e) => {
    if (flipped === v.card.id) return;
    flipped = v.card.id;
    e.currentTarget.classList.add('open');
    app.querySelector('.hint').textContent = 'Citește cuvântul, apoi apasă Start.';
    app.querySelector('.actions').hidden = false;
    room.send({ t: 'flip' });
  };
  const on = (id, action) => { const el = app.querySelector(id); if (el) el.onclick = () => send(action); };
  on('#swap', { type: 'swap' });
  on('#go', { type: 'start' });
  on('#resume', { type: 'resume' });
  app.querySelectorAll('[data-winner]').forEach((b) => {
    b.onclick = () => send({ type: 'resolve', winner: b.dataset.winner === 'none' ? null : Number(b.dataset.winner) });
  });
}

let lastSecond = null;
setInterval(() => {
  const el = document.getElementById('clock');
  if (!el || deadline === null) return;
  const ms = Math.max(0, deadline - Date.now());
  const second = Math.ceil(ms / 1000);
  el.textContent = clock(ms);
  el.classList.toggle('hurry', second <= 10);
  if (second !== lastSecond && second <= 10 && second > 0) navigator.vibrate?.(120);
  lastSecond = second;
}, 100);

if (!/^[A-Z0-9]{6}$/.test(code)) {
  draw('bad', 'message', null, `${LOGO}<div class="paper"><h2>Scanați codul de pe ecranul mare</h2>
    <p>Linkul acesta nu conține codul camerei.</p></div>`);
} else {
  draw('first', 'message', null, `${LOGO}<div class="paper"><h2>Se conectează…</h2></div>`);
  room = joinRoom(code, {
    onOpen: () => hello(memory.team),
    onStatus(s) {
      statusEl.hidden = s === 'online';
      statusEl.textContent = {
        connecting: 'Se conectează la ecranul mare…',
        missing: 'Ecranul mare nu răspunde. Verificați că jocul e deschis pe laptop.',
        offline: 'Fără legătură. Verificați internetul sau treceți pe același Wi-Fi cu laptopul.',
        online: '',
      }[s];
      app.inert = s !== 'online';
    },
    onMessage(msg) {
      if (msg.t === 'lobby') drawLobby(msg);
      else if (msg.t === 'view') drawView(msg.view);
      else if (msg.t === 'replaced') memory.team = null;
    },
  });
  keepAwake();
}
addEventListener('hashchange', () => location.reload());
