// Ecranul central: ține starea jocului, desenează tabla și primește comenzile telefoanelor.
import { createGame, act, viewFor, fieldOf, isOpen, isPaused, timeLeft, gains, LENGTHS, goalOf } from './engine.js';
import { WORDS } from './words.js';
import { hostRoom, newCode, phoneUrl, LOCAL } from '../../js/net.js';
import { createBoard } from '../../js/board.js';
import { esc, clock, keepAwake } from '../../js/ui.js';
import { LOGO, SKIN, numberChip, describe, playedList } from './ui.js';
import { play, soundOn, toggleSound } from '../../js/sound.js';
import qrcode from '../../vendor/qrcode.mjs';

const TEAMS = [
  { name: 'Verzii', hex: '#53C01D' },
  { name: 'Roșii', hex: '#FF3E0C' },
  { name: 'Albaștrii', hex: '#25AFCA' },
  { name: 'Galbenii', hex: '#FFD90C' },
  { name: 'Movii', hex: '#9B5DE5' },
  { name: 'Argintii', hex: '#8A939C' },
];
const PHONE_ACTIONS = ['start', 'word', 'resume', 'fix', 'done'];
const KEY = 'alias-joc';

const app = document.getElementById('app');
const dialog = document.getElementById('dialog');

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved?.code && saved.setup) {
      // Cuvintele șterse între timp din listă nu mai contează la numărătoare.
      saved.used = saved.used.filter((w) => WORDS.includes(w));
      return saved;
    }
  } catch { /* salvare lipsă sau stricată: începem de la zero */ }
  return { code: newCode(), setup: { teams: TEAMS.slice(0, 2), length: 40 }, used: [], game: null };
}

const store = load();
const save = () => localStorage.setItem(KEY, JSON.stringify(store));
save();

// După o reîncărcare a paginii, o tură începută rămâne pe pauză.
if (store.game?.phase === 'playing') store.game = act(store.game, { type: 'pause' }, { words: WORDS });

const seats = new Map(); // echipă → conexiune
let status = 'connecting';
let board = null;
let lastSecond = null;

// ── Telefoane ────────────────────────────────────────────────────────────────

const teamList = () => store.game?.teams ?? store.setup.teams;
const seatOf = (conn) => [...seats].find(([, c]) => c === conn)?.[0];
const guests = new Set(); // telefoane conectate care nu și-au ales echipa

function sendTo(conn) {
  const team = seatOf(conn);
  if (team !== undefined && store.game) {
    room.send(conn, { t: 'view', view: viewFor(store.game, team, Date.now()) });
  } else {
    room.send(conn, {
      t: 'lobby', seat: team ?? null,
      teams: teamList().map((t, i) => ({ name: t.name, hex: t.hex, taken: seats.has(i) })),
    });
  }
}

const broadcast = () => [...seats.values(), ...guests].forEach(sendTo);

const room = hostRoom(store.code, {
  onStatus(s) { status = s; renderStatus(); },
  onMessage(conn, msg) {
    if (msg.t === 'hello') {
      const old = seatOf(conn);
      const holder = seats.get(msg.team);
      const valid = Number.isInteger(msg.team) && msg.team >= 0 && msg.team < teamList().length;
      if (valid && (!holder || holder === conn || msg.force || holder.metaClient === msg.client)) {
        if (old !== undefined) seats.delete(old);
        if (holder && holder !== conn) {
          room.send(holder, { t: 'replaced' });
          guests.add(holder);
        }
        conn.metaClient = msg.client;
        seats.set(msg.team, conn);
        guests.delete(conn);
      } else if (old === undefined) guests.add(conn);
      broadcast();
      renderSeats();
    } else if (msg.t === 'leave') {
      const team = seatOf(conn);
      if (team === undefined || store.game) return;
      seats.delete(team);
      guests.add(conn);
      broadcast();
      renderSeats();
    } else if (msg.t === 'act') {
      const g = store.game;
      // Faza și tura trebuie să coincidă, ca o atingere dublă să nu treacă în pasul următor.
      if (!g || seatOf(conn) !== g.current || msg.turn !== g.turn || msg.phase !== g.phase) return;
      const { type, n, winner = null } = msg.action ?? {};
      if (PHONE_ACTIONS.includes(type)) dispatch({ type, n, winner });
    }
  },
  onClose(conn) {
    guests.delete(conn);
    const team = seatOf(conn);
    if (team === undefined) return;
    seats.delete(team);
    if (store.game?.phase === 'playing' && team === store.game.current) dispatch({ type: 'pause' });
    broadcast();
    renderSeats();
  },
});

// ── Joc ──────────────────────────────────────────────────────────────────────

function dispatch(action) {
  const before = store.game;
  const game = act(before, action, { words: WORDS });
  if (game === before) return;
  store.game = game;
  save();
  broadcast();
  render();
  if (action.type === 'undo') board.set(game.teams);
  if (action.type === 'start') play('start');
  if (action.type === 'word') play(action.winner === null ? 'bad' : 'good');
  if (action.type === 'timeout') play('open');
  if (action.type === 'done') {
    board.animate(game.result, game.teams).then(() => {
      if (store.game === game && game.winner !== null) play('win');
    });
  }
}

setInterval(() => {
  const g = store.game;
  if (g?.phase !== 'playing') return;
  const ms = timeLeft(g, Date.now());
  const el = document.getElementById('clock');
  if (el) {
    el.textContent = clock(ms);
    el.classList.toggle('hurry', ms <= 10_000);
  }
  const second = Math.ceil(ms / 1000);
  if (!isPaused(g) && second !== lastSecond && second <= 10 && second > 0) play('tick');
  lastSecond = second;
  if (ms <= 0) dispatch({ type: 'timeout' });
}, 100);

function startGame() {
  store.setup.teams.forEach((t, i) => { t.name = t.name.trim() || TEAMS[i].name; });
  store.game = createGame({ ...store.setup, used: store.used });
  board = null;
  save();
  broadcast();
  render();
}

// ── Desenare ─────────────────────────────────────────────────────────────────

function qrSvg() {
  const qr = qrcode(0, 'M');
  qr.addData(phoneUrl(store.code));
  qr.make();
  return qr.createSvgTag({ scalable: true, margin: 2 });
}

const joinCard = () => `
  <div class="paper join">
    <h2>Conectați telefoanele</h2>
    <div class="qr">${qrSvg()}</div>
    <p>Câte un telefon pentru fiecare echipă. Scanați codul și alegeți echipa.</p>
    <p class="link">${esc(phoneUrl(store.code).replace(/^https?:\/\//, ''))}</p>
    ${LOCAL ? '<p class="warn">Pagina rulează local (localhost), deci codul nu va merge de pe telefon.</p>' : ''}
    <p class="net" data-net></p>
  </div>`;

function renderStatus() {
  const text = {
    connecting: 'Se pregătește conexiunea…',
    online: 'Gata de conectare.',
    offline: 'Fără legătură cu serviciul de conectare. Se reîncearcă… Verificați internetul.',
    busy: 'Codul camerei e încă ocupat. Închideți alte file cu jocul; se reîncearcă…',
  }[status];
  document.querySelectorAll('[data-net]').forEach((el) => {
    el.textContent = text;
    el.classList.toggle('warn', status === 'offline' || status === 'busy');
  });
}

function renderSeats() {
  document.querySelectorAll('[data-seat]').forEach((el) => {
    const on = seats.has(Number(el.dataset.seat));
    el.classList.toggle('on', on);
    if (el.classList.contains('dot')) el.title = on ? 'telefon conectat' : 'fără telefon';
    else el.textContent = on ? 'conectat' : 'fără telefon';
  });
  const start = document.getElementById('start');
  if (start) start.textContent = seats.size >= store.setup.teams.length ? 'Începe jocul' : 'Începe fără toate telefoanele';
  const g = store.game;
  const warn = document.getElementById('missing');
  if (g && warn) warn.hidden = g.phase === 'finished' || seats.has(g.current);
}

function renderSetup() {
  const { teams, length } = store.setup;
  app.className = 'setup';
  app.innerHTML = `
    <section>
      <h1>${LOGO}</h1>
      <p class="tagline">Explică, dar nu spune cuvântul!</p>
      <div class="teams">${teams.map((t, i) => `
        <div class="team" style="--t:${t.hex}">
          <input value="${esc(t.name)}" maxlength="16" aria-label="Numele echipei ${i + 1}" data-name="${i}">
          <span class="seat" data-seat="${i}"></span>
        </div>`).join('')}
      </div>
      <div class="options">
        <fieldset><legend>Echipe</legend>
          <button class="pill round" id="less" ${teams.length <= 2 ? 'disabled' : ''} aria-label="Mai puține echipe">−</button>
          <output>${teams.length}</output>
          <button class="pill round" id="more" ${teams.length >= 6 ? 'disabled' : ''} aria-label="Mai multe echipe">+</button>
        </fieldset>
        <fieldset><legend>Câmpuri pe tablă</legend>
          ${LENGTHS.map((n) => `<button class="pill choice" data-length="${n}" aria-pressed="${n === length}">${n}</button>`).join('')}
        </fieldset>
      </div>
      <p class="stock">Cuvinte nejucate: ${WORDS.length - store.used.length} din ${WORDS.length}
        <button class="pill" id="reset" ${store.used.length ? '' : 'hidden'}>Reia toate cuvintele</button></p>
      <button class="pill big" id="start"></button>
    </section>
    ${joinCard()}`;

  const change = (fn) => () => { fn(); save(); broadcast(); renderSetup(); };
  app.querySelector('#less').onclick = change(() => {
    teams.pop();
    const conn = seats.get(teams.length);
    if (conn) { seats.delete(teams.length); guests.add(conn); }
  });
  app.querySelector('#more').onclick = change(() => teams.push({ ...TEAMS[teams.length] }));
  app.querySelectorAll('[data-length]').forEach((b) => {
    b.onclick = change(() => { store.setup.length = Number(b.dataset.length); });
  });
  app.querySelectorAll('[data-name]').forEach((input) => {
    input.oninput = () => { teams[input.dataset.name].name = input.value; save(); broadcast(); };
  });
  app.querySelector('#reset').onclick = change(() => { store.used = []; });
  app.querySelector('#start').onclick = startGame;
}

function banner(g) {
  const team = g.teams[g.current];
  if (g.phase === 'finished') {
    const w = g.teams[g.winner];
    return { hex: w.hex, title: `Câștigă ${esc(w.name)}!`, body: '<p class="note">Felicitări!</p>' };
  }
  const { n } = fieldOf(g);
  const open = isOpen(g);
  const number = `<p class="probe">${numberChip(n)}Se joacă numărul ${n + 1}</p>`;
  const openNote = open ? '<p class="alert">Rundă deschisă! Ghicesc toate echipele.</p>' : '';
  const good = g.played.filter((p) => p.winner !== null).length;
  const count = `<p class="count"><b>${good}</b> ghicite <b>${g.played.length - good}</b> sărite</p>`;
  const body = {
    ready: () => `${number}${openNote}<p class="note">Un jucător ia telefonul, explică și apasă Start.</p>`,
    playing: () => `${openNote}<p id="clock" class="clock">${clock(timeLeft(g, Date.now()))}</p>
      ${isPaused(g) ? '<p class="note">Pauză</p>' : ''}${count}`,
    last: () => `<p class="alert">Timpul a expirat! Ultimul cuvânt îl pot ghici toate echipele.</p>${count}`,
    review: () => `<p class="note">Verificați cuvintele. Se pot corecta pe telefon.</p>${playedList(g.played, g.teams)}
      <p class="gains">${gains(g).map((s, i) => (s || i === g.current ? `<b style="--t:${g.teams[i].hex}">${esc(g.teams[i].name)} +${s}</b>` : '')).join('')}</p>`,
  }[g.phase]();
  return { hex: team.hex, title: `E rândul: ${esc(team.name)}`, body };
}

function renderGame() {
  const g = store.game;
  if (!board) {
    app.className = 'game';
    app.innerHTML = '<div id="board"></div><aside id="side"></aside>';
    board = createBoard(app.querySelector('#board'), g, () => play('step'), SKIN);
  }
  const b = banner(g);
  const order = g.teams.map((t, i) => ({ ...t, i }));
  app.querySelector('#side').innerHTML = `
    ${LOGO}
    <div class="panel${g.phase === 'finished' ? ' won' : ''}" style="--t:${b.hex}">
      <h2>${b.title}</h2>${b.body}
      <p id="missing" class="alert" hidden>Echipa nu are telefon conectat. Apăsați „Telefoane” și scanați codul.</p>
    </div>
    <p class="paper result" ${g.result ? '' : 'hidden'}>${g.result ? describe(g.result, g.teams) : ''}</p>
    <ul class="score${g.teams.length > 3 ? ' two' : ''}">${order.map((t) => `
      <li style="--t:${t.hex}" class="${t.i === g.current && g.phase !== 'finished' ? 'now' : ''}">
        <span>${esc(t.name)}</span><i class="dot" data-seat="${t.i}"></i><b>${t.pos === goalOf(g) ? 'Final' : `${t.pos}<small>/${g.length}</small>`}</b></li>`).join('')}
    </ul>
    <div class="tools">
      <button class="pill" id="undo" ${g.undo ? '' : 'disabled'}>Anulează</button>
      <button class="pill" id="pause" ${g.phase === 'playing' ? '' : 'disabled'}>${isPaused(g) ? 'Continuă' : 'Pauză'}</button>
      <button class="pill" id="phones">Telefoane</button>
      <button class="pill" id="sound">Sunet: ${soundOn() ? 'da' : 'nu'}</button>
      <button class="pill" id="new">Joc nou</button>
    </div>`;
  const on = (id, fn) => { app.querySelector(id).onclick = fn; };
  on('#undo', () => dispatch({ type: 'undo' }));
  on('#pause', () => dispatch({ type: isPaused(store.game) ? 'resume' : 'pause' }));
  on('#phones', () => openDialog(joinCard() + '<button class="pill" data-close>Închide</button>'));
  on('#sound', () => { toggleSound(); render(); });
  on('#new', () => {
    if (store.game.phase === 'finished') return endGame();
    openDialog(`<div class="paper"><h2>Joc nou?</h2><p>Jocul de acum se pierde. Telefoanele rămân conectate.</p></div>
      <button class="pill" data-close>Înapoi la joc</button> <button class="pill danger" id="sure">Încheie jocul</button>`);
    dialog.querySelector('#sure').onclick = () => { dialog.close(); endGame(); };
  });
}

function endGame() {
  store.used = store.game.used;
  store.game = null;
  board = null;
  save();
  broadcast();
  render();
}

function openDialog(html) {
  dialog.innerHTML = html;
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  dialog.showModal();
  renderStatus();
}

function render() {
  if (store.game) renderGame();
  else renderSetup();
  renderSeats();
  renderStatus();
}

keepAwake();
render();
