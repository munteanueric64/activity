// Regulile jocului, fără interfață și fără rețea.
// act(state, action, now, rng) întoarce o stare nouă, sau exact aceeași stare dacă acțiunea nu e permisă.
import { shuffle, goalOf, isPaused, timeLeft } from '../../js/engine.js';

export { goalOf, isPaused, timeLeft };
export const LENGTHS = [24, 40, 48]; // aceeași tablă ca la Mimă & Co.
export const ROWS = 8; // cuvinte pe cartonaș și numere pe tablă

// Numerele merg la rând, 1…8. În fiecare grup de 8 câmpuri unul e de rundă deschisă;
// în primul grup, niciodată printre primele două.
// Pozițiile: 0 = start (se joacă numărul 1), 1…length = câmpuri, length + 1 = final.
export function makeFields(length, rng = Math.random) {
  const fields = Array.from({ length }, (_, i) => ({ n: i % ROWS, open: false }));
  for (let from = 0; from < length; from += ROWS) {
    const skip = from ? 0 : 2;
    fields[from + skip + Math.floor(rng() * (ROWS - skip))].open = true;
  }
  return [{ n: 0, open: false }, ...fields];
}

// `used` = cuvintele jucate în partidele anterioare; revin abia când se termină lista.
export function createGame({ teams, length = 40, seconds = 60, used = [] }, rng = Math.random) {
  return {
    teams: teams.map((t) => ({ name: t.name, hex: t.hex, pos: 0 })),
    length,
    seconds,
    fields: makeFields(length, rng),
    used: [...used],
    current: 0,
    turn: 1,
    phase: 'ready', // ready → playing → last → review → (ready | finished)
    card: null, // cele 8 cuvinte de pe cartonaș
    played: [], // cuvintele turei: { word, winner, last }; winner null = sărit sau neghicit
    endsAt: null,
    remaining: null, // ms; diferit de null cât timp jocul e pe pauză
    result: null,
    undo: null,
    winner: null,
  };
}

export const fieldOf = (state) => state.fields[state.teams[state.current].pos] ?? state.fields[0];
export const isOpen = (state) => fieldOf(state).open;

// Se consumă doar cuvântul de jucat. Celelalte de pe cartonaș sunt decor și pot reveni.
function draw(state, words, rng) {
  const used = new Set(state.used);
  let fresh = words.filter((w) => !used.has(w));
  if (!fresh.length) {
    // O ia de la capăt, dar nu cu ce tocmai s-a jucat.
    state.used = state.played.slice(-50).map((p) => p.word);
    fresh = words.filter((w) => !state.used.includes(w));
  }
  const word = fresh[Math.floor(rng() * fresh.length)];
  state.used.push(word);
  state.card = shuffle(words.filter((w) => w !== word), rng).slice(0, ROWS);
  state.card[fieldOf(state).n] = word;
}

const isTeam = (state, w) => Number.isInteger(w) && w >= 0 && w < state.teams.length;

// Cine poate primi un cuvânt: oricine la runda deschisă și la ultimul cuvânt, altfel doar echipa la rând.
const canWin = (state, w, last) => w === null || (isTeam(state, w) && (last || isOpen(state) || w === state.current));

// Câte câmpuri avansează fiecare echipă: +1 de cuvânt ghicit, −1 de cuvânt sărit (nu și ultimul), minimum 0.
export function gains(state) {
  const sum = state.teams.map(() => 0);
  for (const { winner, last } of state.played) {
    if (winner !== null) sum[winner]++;
    else if (!last) sum[state.current]--;
  }
  return sum.map((n) => Math.max(0, n));
}

function finishTurn(state) {
  const { current, turn, played } = state;
  state.undo = { pos: state.teams.map((t) => t.pos), current, turn, played };
  const steps = gains(state);
  const result = { team: current, open: isOpen(state), played, moves: [] };
  // Echipa la rând se mută prima, deci ea câștigă dacă ajung mai multe la final în aceeași tură.
  for (let k = 0; k < state.teams.length; k++) {
    const team = (current + k) % state.teams.length;
    const from = state.teams[team].pos;
    const to = Math.min(goalOf(state), from + steps[team]);
    if (to === from) continue;
    state.teams[team].pos = to;
    result.moves.push({ team, from, to });
    if (to === goalOf(state)) {
      state.winner = team;
      break;
    }
  }
  Object.assign(state, { result, card: null, played: [], phase: 'finished' });
  if (state.winner === null) {
    state.phase = 'ready';
    state.current = (current + 1) % state.teams.length;
    state.turn++;
  }
}

export function act(prev, action, { words, now = Date.now(), rng = Math.random }) {
  const s = structuredClone(prev);
  switch (action.type) {
    case 'start':
      if (s.phase !== 'ready') return prev;
      Object.assign(s, { phase: 'playing', played: [], endsAt: now + s.seconds * 1000, remaining: null, result: null, undo: null });
      draw(s, words, rng);
      return s;

    case 'pause':
      if (s.phase !== 'playing' || isPaused(s)) return prev;
      s.remaining = Math.max(0, s.endsAt - now);
      s.endsAt = null;
      return s;

    case 'resume':
      if (!isPaused(s)) return prev;
      s.endsAt = now + s.remaining;
      s.remaining = null;
      return s;

    // `n` = al câtelea cuvânt din tură, ca o atingere dublă să nu conteze și pentru următorul.
    case 'word': {
      const last = s.phase === 'last';
      if (!last && (s.phase !== 'playing' || isPaused(s))) return prev;
      if (action.n !== s.played.length || !canWin(s, action.winner, last)) return prev;
      s.played.push({ word: s.card[fieldOf(s).n], winner: action.winner, last });
      if (last) {
        s.card = null;
        s.phase = 'review';
      } else draw(s, words, rng);
      return s;
    }

    case 'timeout':
      if (s.phase !== 'playing' || isPaused(s) || now < s.endsAt) return prev;
      Object.assign(s, { phase: 'last', endsAt: null });
      return s;

    case 'fix': {
      const p = s.phase === 'review' && s.played[action.n];
      if (!p || !canWin(s, action.winner, p.last)) return prev;
      p.winner = action.winner;
      return s;
    }

    case 'done':
      if (s.phase !== 'review') return prev;
      finishTurn(s);
      return s;

    case 'undo': {
      if (!s.undo || !['ready', 'finished'].includes(s.phase)) return prev;
      const { pos, current, turn, played } = s.undo;
      s.teams.forEach((t, i) => { t.pos = pos[i]; });
      Object.assign(s, { current, turn, played, phase: 'review', result: null, undo: null, winner: null });
      return s;
    }
  }
  return prev;
}

// Ce are voie să vadă telefonul unei echipe. Cartonașul ajunge doar la echipa la rând și dispare pe pauză;
// cuvintele jucate se văd abia la verificare.
export function viewFor(state, team, now) {
  const active = team === state.current && state.phase !== 'finished';
  const paused = isPaused(state);
  return {
    team,
    active,
    phase: state.phase,
    turn: state.turn,
    current: state.current,
    teams: state.teams.map(({ name, hex, pos }) => ({ name, hex, pos })),
    slot: fieldOf(state).n,
    open: state.phase !== 'finished' && isOpen(state),
    card: active && !paused ? state.card : null,
    n: state.played.length,
    played: state.phase === 'review' ? state.played : null,
    gains: gains(state),
    paused,
    timeLeft: timeLeft(state, now),
    result: state.result,
    winner: state.winner,
  };
}
