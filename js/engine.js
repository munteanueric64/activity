// Regulile jocului, fără interfață și fără rețea.
// act(state, action, now, rng) întoarce o stare nouă, sau exact aceeași stare dacă acțiunea nu e permisă.

export const SLOTS = [
  { color: 'galben', kind: 'desen', hex: '#FFDF00' },
  { color: 'albastru deschis', kind: 'vorbit', hex: '#009BDF' },
  { color: 'roz', kind: 'mimă', hex: '#EC008D' },
  { color: 'verde', kind: 'desen', hex: '#28B34B' },
  { color: 'albastru închis', kind: 'vorbit', hex: '#005AAB' },
  { color: 'portocaliu', kind: 'mimă', hex: '#F7941D' },
];

export const VALUES = [3, 4, 5];
export const LENGTHS = [24, 40, 48]; // rânduri pare de câte 4, ca drumul să iasă în dreapta, la final
export const OPEN = { own: 6, other: 4, performer: 2 };
export const BUMP = 3;

export function shuffle(list, rng = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Pozițiile: 0 = start, 1…length = câmpuri, length + 1 = final.
// De la start se joacă culoarea primului câmp.
export const goalOf = (state) => state.length + 1;

// Fiecare grup de 6 câmpuri are toate culorile, dar în altă ordine. Cu o ordine fixă,
// un avans de 3 ar duce mereu la același tip de probă.
export function makeFields(length, rng = Math.random) {
  const fields = [];
  while (fields.length < length) {
    let block;
    do block = shuffle([0, 1, 2, 3, 4, 5], rng);
    while (fields.length && SLOTS[block[0]].kind === SLOTS[fields.at(-1)].kind);
    fields.push(...block);
  }
  return [fields[0], ...fields.slice(0, length)];
}

const deckFor = (cards, value, used, rng) =>
  shuffle(cards.filter((c) => c.value === value && !used.includes(c.id)).map((c) => c.id), rng);

// `used` = cartonașele jucate în partidele anterioare; revin abia când se termină pachetul lor.
export function createGame({ teams, length = 48, seconds = 60, used = [] }, cards, rng = Math.random) {
  return {
    teams: teams.map((t) => ({ name: t.name, hex: t.hex, pos: 0 })),
    length,
    seconds,
    fields: makeFields(length, rng),
    decks: Object.fromEntries(VALUES.map((v) => [v, deckFor(cards, v, used, rng)])),
    used: [...used],
    current: 0,
    turn: 1,
    phase: 'choose', // choose → ready → playing → (choose | finished); judge doar după „Anulează”
    card: null,
    swapped: false,
    endsAt: null,
    remaining: null, // ms; diferit de null cât timp jocul e pe pauză
    result: null,
    undo: null,
    winner: null,
  };
}

export const slotOf = (state) => state.fields[state.teams[state.current].pos];
export const isOpen = (state) => !!state.card && state.card.red === slotOf(state);
export const isPaused = (state) => state.phase === 'playing' && state.remaining !== null;
export const timeLeft = (state, now) =>
  state.phase !== 'playing' ? null : state.remaining ?? Math.max(0, state.endsAt - now);

function draw(state, value, cards, rng) {
  if (!state.decks[value].length) {
    const inPlay = state.card?.id;
    const ofValue = new Set(cards.filter((c) => c.value === value && c.id !== inPlay).map((c) => c.id));
    state.used = state.used.filter((id) => !ofValue.has(id));
    state.decks[value] = deckFor(cards, value, state.used, rng);
  }
  const id = state.decks[value].pop();
  state.used.push(id);
  state.card = cards.find((c) => c.id === id);
}

function move(state, team, steps, bump, result) {
  const from = state.teams[team].pos;
  const to = Math.min(goalOf(state), from + steps);
  state.teams[team].pos = to;
  result.moves.push({ team, from, to });
  if (to === goalOf(state)) {
    state.winner ??= team;
    return;
  }
  if (!bump) return;
  state.teams.forEach((other, i) => {
    if (i === team || other.pos !== to) return;
    let back = Math.max(0, to - BUMP);
    while (back > 0 && state.teams.some((t, j) => j !== i && t.pos === back)) back--;
    other.pos = back;
    result.bumps.push({ team: i, from: to, to: back });
  });
}

function resolve(state, winner, reason) {
  const open = isOpen(state);
  const slot = slotOf(state);
  const performer = state.current;
  state.undo = {
    pos: state.teams.map((t) => t.pos),
    current: performer,
    turn: state.turn,
    card: state.card,
    swapped: state.swapped,
  };
  const result = {
    team: performer, winner, reason, open,
    value: state.card.value, word: state.card.words[slot], slot, moves: [], bumps: [],
  };
  if (winner !== null) {
    if (!open) move(state, performer, state.card.value, true, result);
    else if (winner === performer) move(state, performer, OPEN.own, false, result);
    else {
      // Echipa care a ghicit se mută prima, deci ea câștigă dacă ambele ajung la final.
      move(state, winner, OPEN.other, false, result);
      if (state.winner === null) move(state, performer, OPEN.performer, false, result);
    }
  }
  Object.assign(state, { result, card: null, swapped: false, endsAt: null, remaining: null });
  if (state.winner !== null) state.phase = 'finished';
  else {
    state.phase = 'choose';
    state.current = (performer + 1) % state.teams.length;
    state.turn++;
  }
}

export function act(prev, action, { cards, now = Date.now(), rng = Math.random }) {
  const s = structuredClone(prev);
  switch (action.type) {
    case 'choose':
      if (s.phase !== 'choose' || !VALUES.includes(action.value)) return prev;
      draw(s, action.value, cards, rng);
      s.phase = 'ready';
      return s;

    case 'swap':
      if (s.phase !== 'ready' || s.swapped) return prev;
      draw(s, s.card.value, cards, rng);
      s.swapped = true;
      return s;

    case 'start':
      if (s.phase !== 'ready') return prev;
      s.phase = 'playing';
      s.endsAt = now + s.seconds * 1000;
      s.remaining = null;
      s.result = null;
      s.undo = null;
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

    case 'resolve': {
      const w = action.winner;
      if (s.phase !== 'judge' && (s.phase !== 'playing' || isPaused(s))) return prev;
      if (w !== null && !(Number.isInteger(w) && w >= 0 && w < s.teams.length)) return prev;
      if (w !== null && w !== s.current && !isOpen(s)) return prev;
      resolve(s, w, w === null ? 'neghicit' : 'ghicit');
      return s;
    }

    case 'timeout':
      if (s.phase !== 'playing' || isPaused(s) || now < s.endsAt) return prev;
      resolve(s, null, 'timp');
      return s;

    case 'undo': {
      if (!s.undo || !['choose', 'ready', 'finished'].includes(s.phase)) return prev;
      const u = s.undo;
      if (s.card) {
        s.decks[s.card.value].push(s.card.id);
        s.used = s.used.filter((id) => id !== s.card.id);
      }
      s.teams.forEach((t, i) => { t.pos = u.pos[i]; });
      Object.assign(s, {
        current: u.current, turn: u.turn, card: u.card, swapped: u.swapped,
        phase: 'judge', result: null, undo: null, winner: null,
      });
      return s;
    }
  }
  return prev;
}

// Ce are voie să vadă telefonul unei echipe. Cuvintele ajung doar la echipa aflată la rând.
export function viewFor(state, team, now) {
  const active = team === state.current && state.phase !== 'finished';
  return {
    team,
    active,
    phase: state.phase,
    turn: state.turn,
    current: state.current,
    teams: state.teams.map(({ name, hex, pos }) => ({ name, hex, pos })),
    length: state.length,
    slot: slotOf(state),
    open: state.phase !== 'finished' && isOpen(state),
    card: active ? state.card : null,
    canSwap: active && state.phase === 'ready' && !state.swapped,
    paused: isPaused(state),
    timeLeft: timeLeft(state, now),
    result: state.result,
    winner: state.winner,
  };
}
