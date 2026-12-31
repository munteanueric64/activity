import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, act, viewFor, slotOf, isOpen, timeLeft, makeFields, SLOTS } from '../js/engine.js';
import { CARDS } from '../js/words.js';

const teams = (n) => Array.from({ length: n }, (_, i) => ({ name: `E${i + 1}`, hex: '#000' }));
const game = (n = 3, length = 48) => createGame({ teams: teams(n), length }, CARDS);
const go = (s, action, now = 0) => act(s, action, { cards: CARDS, now });

// Aduce jocul în timpul turei, cu runda deschisă sau nu, după cum cere testul.
function playing(s, value = 4, open = false) {
  s = go(s, { type: 'choose', value });
  const slot = slotOf(s);
  s.card = { ...s.card, red: open ? slot : (slot + 1) % 6 };
  return go(s, { type: 'start' });
}

test('ghicit: avans după cifră, apoi urmează echipa următoare', () => {
  for (const v of [3, 4, 5]) {
    const s = go(playing(game(), v), { type: 'resolve', winner: 0 });
    assert.equal(s.teams[0].pos, v);
    assert.equal(s.current, 1);
    assert.equal(s.phase, 'choose');
  }
});

test('neghicit sau timp expirat: pionul rămâne pe loc', () => {
  const p = playing(game());
  assert.equal(go(p, { type: 'resolve', winner: null }).teams[0].pos, 0);
  assert.equal(go(p, { type: 'timeout' }, 59_999), p);
  const t = go(p, { type: 'timeout' }, 60_000);
  assert.equal(t.teams[0].pos, 0);
  assert.equal(t.result.reason, 'timp');
  assert.equal(t.current, 1);
});

test('runda deschisă: 6 pentru echipa proprie, 4 + 2 pentru altă echipă', () => {
  const p = playing(game(), 3, true);
  assert.ok(isOpen(p));
  assert.deepEqual(go(p, { type: 'resolve', winner: 0 }).teams.map((t) => t.pos), [6, 0, 0]);
  assert.deepEqual(go(p, { type: 'resolve', winner: 2 }).teams.map((t) => t.pos), [2, 0, 4]);
});

test('în afara rundei deschise altă echipă nu poate câștiga cuvântul', () => {
  const p = playing(game());
  assert.equal(go(p, { type: 'resolve', winner: 1 }), p);
});

test('pionul ajuns din urmă merge 3 câmpuri înapoi', () => {
  const g = game();
  g.teams[0].pos = 6; g.teams[1].pos = 10;
  const s = go(playing(g, 4), { type: 'resolve', winner: 0 });
  assert.deepEqual(s.teams.map((t) => t.pos), [10, 7, 0]);
  assert.deepEqual(s.result.bumps, [{ team: 1, from: 10, to: 7 }]);
});

test('dacă locul din spate e ocupat, merge la primul câmp liber', () => {
  const g = game(4);
  [6, 10, 7, 6].forEach((p, i) => { g.teams[i].pos = p; });
  const s = go(playing(g, 4), { type: 'resolve', winner: 0 });
  assert.deepEqual(s.teams.map((t) => t.pos), [10, 5, 7, 6]);
});

test('nimeni nu e dat înapoi sub start sau în runda deschisă', () => {
  const g = game(2);
  g.teams[0].pos = 0; g.teams[1].pos = 3;
  assert.equal(go(playing(g, 3), { type: 'resolve', winner: 0 }).teams[1].pos, 0);
  g.teams[1].pos = 6;
  assert.deepEqual(go(playing(g, 3, true), { type: 'resolve', winner: 0 }).teams.map((t) => t.pos), [6, 6]);
});

test('câștigă cine ajunge primul, fără număr exact', () => {
  const g = game(2, 24);
  g.teams[0].pos = 19;
  assert.equal(go(playing(g, 5), { type: 'resolve', winner: 0 }).winner, null, 'ultimul câmp nu e finalul');
  g.teams[0].pos = 22;
  const s = go(playing(g, 5), { type: 'resolve', winner: 0 });
  assert.equal(s.teams[0].pos, 25);
  assert.equal(s.winner, 0);
  assert.equal(s.phase, 'finished');
});

test('la final simultan în runda deschisă câștigă echipa care a ghicit', () => {
  const g = game(2, 24);
  g.teams[0].pos = 23; g.teams[1].pos = 21;
  assert.equal(go(playing(g, 3, true), { type: 'resolve', winner: 1 }).winner, 1);
});

test('„Alt cartonaș”: o singură dată, înainte de Start, cu aceeași cifră', () => {
  const a = go(game(), { type: 'choose', value: 5 });
  const b = go(a, { type: 'swap' });
  assert.notEqual(a.card.id, b.card.id);
  assert.equal(b.card.value, 5);
  assert.equal(go(b, { type: 'swap' }), b);
  const p = go(a, { type: 'start' });
  assert.equal(go(p, { type: 'swap' }), p);
});

test('pauza păstrează timpul rămas și blochează răspunsul', () => {
  let s = go(playing(game()), { type: 'pause' }, 20_000);
  assert.equal(timeLeft(s, 999_999), 40_000);
  assert.equal(go(s, { type: 'timeout' }, 999_999), s);
  assert.equal(go(s, { type: 'resolve', winner: 0 }), s);
  s = go(s, { type: 'resume' }, 100_000);
  assert.equal(timeLeft(s, 110_000), 30_000);
});

test('anulează reface tabla și cere o nouă decizie pentru același cuvânt', () => {
  const g = game();
  g.teams[0].pos = 6; g.teams[1].pos = 10;
  const p = playing(g, 4);
  let s = go(p, { type: 'resolve', winner: 0 });
  s = go(s, { type: 'choose', value: 3 });
  const before = s.decks[3].length;
  s = go(s, { type: 'undo' });
  assert.equal(s.phase, 'judge');
  assert.equal(s.card.id, p.card.id);
  assert.deepEqual(s.teams.map((t) => t.pos), [6, 10, 0]);
  assert.equal(s.decks[3].length, before + 1);
  s = go(s, { type: 'resolve', winner: null });
  assert.equal(s.current, 1);
  assert.deepEqual(s.teams.map((t) => t.pos), [6, 10, 0]);
});

test('anulează merge și după victorie', () => {
  const g = game(2, 24);
  g.teams[0].pos = 22;
  const s = go(go(playing(g, 5), { type: 'resolve', winner: 0 }), { type: 'undo' });
  assert.equal(s.winner, null);
  assert.equal(s.teams[0].pos, 22);
});

test('telefonul altei echipe nu primește cuvintele', () => {
  const p = playing(game());
  assert.equal(viewFor(p, 0, 0).card.words.length, 6);
  const other = viewFor(p, 1, 0);
  assert.equal(other.card, null);
  assert.ok(!p.card.words.some((w) => JSON.stringify(other).includes(`"${w}"`)));
});

test('pachetul se reamestecă atunci când se termină', () => {
  let s = game(2, 48);
  for (let i = 0; i < 100; i++) {
    s = go(s, { type: 'choose', value: 3 });
    assert.ok(s.card);
    s = go(go(s, { type: 'start' }), { type: 'resolve', winner: null });
  }
});

test('jocul nou începe cu cartonașele nejucate', () => {
  let s = game(2);
  for (let i = 0; i < 30; i++) s = go(go(go(s, { type: 'choose', value: 3 }), { type: 'start' }), { type: 'resolve', winner: null });
  const played = s.used;
  assert.equal(new Set(played).size, 30);
  let n = createGame({ teams: teams(2), used: played }, CARDS);
  for (let i = 0; i < 90; i++) {
    n = go(n, { type: 'choose', value: 3 });
    assert.ok(!played.includes(n.card.id));
    n = go(go(n, { type: 'start' }), { type: 'resolve', winner: null });
  }
  n = go(n, { type: 'choose', value: 3 });
  assert.ok(n.card, 'pachetul terminat se reamestecă');
  assert.deepEqual(n.used, [n.card.id]);
});

test('cartonașul întors de „Anulează” nu rămâne marcat ca jucat', () => {
  let s = go(playing(game()), { type: 'resolve', winner: null });
  s = go(s, { type: 'choose', value: 5 });
  const id = s.card.id;
  assert.ok(!go(s, { type: 'undo' }).used.includes(id));
});

test('tabla: lungimea corectă și tipuri diferite între grupurile de culori', () => {
  for (const n of [24, 40, 48]) {
    const f = makeFields(n);
    assert.equal(f.length, n + 1);
    assert.equal(f[0], f[1], 'de la start se joacă primul câmp');
    for (let i = 7; i < f.length; i += 6) assert.notEqual(SLOTS[f[i]].kind, SLOTS[f[i - 1]].kind);
  }
});
