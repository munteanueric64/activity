// Telefonul echipei: arată cartonașul și trimite comenzile către ecranul central.
import { joinRoom } from '../../js/net.js';
import { esc, clock, keepAwake } from '../../js/ui.js';
import { LOGO, back, front, numberChip, describe, verdict } from './ui.js';

const app = document.getElementById('app');
const statusEl = document.getElementById('status');
const code = location.hash.slice(1).toUpperCase();

const KEY = `alias-echipa-${code}`;
const memory = {
  get team() { const v = localStorage.getItem(KEY); return v === null ? null : Number(v); },
  set team(v) {
    if (v === null) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, v);
  },
};
const client = localStorage.getItem('alias-telefon') ?? String(crypto.getRandomValues(new Uint32Array(2)));
localStorage.setItem('alias-telefon', client);

let view = null;
let deadline = null; // ora la care expiră timpul, după ceasul telefonului
let shown = ''; // ce e desenat acum, ca să nu redesenăm degeaba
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
  deadline = null;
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

function drawWaiting(v, key, result) {
  const me = v.teams[v.team];
  const alert = {
    ready: v.open && 'Urmează o rundă deschisă: veți putea ghici și voi.',
    playing: v.open && 'Rundă deschisă! Ghiciți și voi, cu voce tare.',
    last: 'Ultimul cuvânt! Ghiciți și voi, cu voce tare.',
    review: false,
  }[v.phase];
  draw(key, 'message', me.hex, `${LOGO}<div class="panel"><h2>${esc(me.name)}</h2>
    ${alert ? `<p class="alert">${alert}</p>` : ''}
    <p class="note">E rândul: ${esc(v.teams[v.current].name)}</p></div>${result}`);
}

function drawReview(v, key) {
  // O atingere trece cuvântul la următoarea variantă permisă.
  const next = (p) => {
    const options = v.open || p.last ? [...v.teams.keys(), null] : [v.current, null];
    return options[(options.indexOf(p.winner) + 1) % options.length];
  };
  const scroll = app.querySelector('.review')?.scrollTop ?? 0;
  if (!draw(key, 'turn', v.teams[v.team].hex, `
    <p class="hint">Verificați cuvintele. Atingeți unul ca să-l corectați.</p>
    <div class="review">${v.played.map((p, n) => `<button data-fix="${n}" class="${p.winner === null ? 'miss' : ''}"
      style="--t:${p.winner === null ? '#ddd' : v.teams[p.winner].hex}"><span>${esc(p.word)}${p.last ? ' <i>(ultimul)</i>' : ''}</span>
      <small>${verdict(p, v.teams)}</small></button>`).join('')}</div>
    <div class="actions"><p class="gains">${v.gains.map((s, i) => (s || i === v.current
      ? `<b style="--t:${v.teams[i].hex}">${esc(v.teams[i].name)} +${s}</b>` : '')).join('')}</p>
      <button class="pill good" id="done">Gata, mută pionii</button></div>`)) return;
  app.querySelector('.review').scrollTop = scroll;
  app.querySelectorAll('[data-fix]').forEach((b) => {
    const n = Number(b.dataset.fix);
    b.onclick = () => send({ type: 'fix', n, winner: next(v.played[n]) });
  });
  app.querySelector('#done').onclick = () => send({ type: 'done' });
}

function drawView(v) {
  view = v;
  deadline = v.timeLeft === null || v.paused ? null : Date.now() + v.timeLeft;
  const me = v.teams[v.team];
  const { timeLeft, ...rest } = v;
  const key = JSON.stringify(rest);
  const result = v.result ? `<p class="paper result">${describe(v.result, v.teams)}</p>` : '';

  if (v.phase === 'finished') {
    const won = v.winner === v.team;
    draw(key, 'message', v.teams[v.winner].hex, `${LOGO}<div class="panel won"><h2>${won ? 'Ați câștigat!' : `Câștigă ${esc(v.teams[v.winner].name)}!`}</h2>
      <p class="note">${won ? 'Felicitări!' : 'Data viitoare e șansa voastră.'}</p></div>${result}`);
    return;
  }
  if (!v.active) return drawWaiting(v, key, result);
  if (v.phase === 'review') return drawReview(v, key);

  if (v.phase === 'ready') {
    if (!draw(key, 'message', me.hex, `<div class="panel"><h2>E rândul vostru!</h2>
      <p class="probe">${numberChip(v.slot)}Se joacă numărul ${v.slot + 1}</p>
      ${v.open ? '<p class="alert">Rundă deschisă! Ghicesc toate echipele.</p>' : ''}
      <p class="note">Dați telefonul jucătorului care explică. Fără cuvântul în sine, fără derivate și fără traduceri!</p></div>
      <button class="pill good big" id="go">Start</button>${result}`)) return;
    app.querySelector('#go').onclick = () => send({ type: 'start' });
    return;
  }

  const last = v.phase === 'last';
  const all = v.open || last;
  const answers = all
    ? `<p class="ask">${last ? 'Ultimul cuvânt! ' : ''}Cine a ghicit?</p><div class="winners">${v.teams.map((t, i) =>
      `<button class="teamButton" style="--t:${t.hex}" data-winner="${i}">${esc(t.name)}</button>`).join('')}</div>
      <button class="pill danger" data-winner="none">${last ? 'Nimeni' : 'Sari (−1)'}</button>`
    : `<div class="answers"><button class="pill danger" data-winner="none">Sari (−1)</button>
      <button class="pill good" data-winner="${v.team}">Ghicit</button></div>`;
  const top = last ? '<p class="alert">Timpul a expirat! Pot ghici toate echipele.</p>'
    : `<p id="clock" class="clock">${clock(v.timeLeft)}</p>`;
  if (!draw(key, 'turn', me.hex, `${top}
    <div class="stage"><div class="card${v.card ? ' open' : ''}" id="card">${back()}${v.card ? front(v.card, v.slot) : ''}</div></div>
    <div class="actions">${v.paused ? '<button class="pill good" id="resume">Continuă</button>' : answers}</div>`)) return;
  const resume = app.querySelector('#resume');
  if (resume) resume.onclick = () => send({ type: 'resume' });
  app.querySelectorAll('[data-winner]').forEach((b) => {
    b.onclick = () => send({ type: 'word', n: v.n, winner: b.dataset.winner === 'none' ? null : Number(b.dataset.winner) });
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
