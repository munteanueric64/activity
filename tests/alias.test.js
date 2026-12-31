import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, act, viewFor, gains, makeFields, isOpen, LENGTHS } from '../alias/js/engine.js';
import { WORDS } from '../alias/js/words.js';

const create = (n = 3, length = 40) =>
  createGame({ teams: Array.from({ length: n }, (_, i) => ({ name: `E${i + 1}`, hex: '#000' })), length });
const go = (s, action, now = 0) => act(s, action, { words: WORDS, now });
const word = (s, winner) => go(s, { type: 'word', n: s.played.length, winner });
const pos = (s) => s.teams.map((t) => t.pos);

// Joacă o tură: `winners` în timpul regulamentar, apoi `last` la ultimul cuvânt.
function round(s, winners, last = null) {
  s = go(s, { type: 'start' });
  for (const w of winners) s = word(s, w);
  return word(go(s, { type: 'timeout' }, 60_000), last);
}
const openField = (s) => { s.fields[s.teams[s.current].pos].open = true; return s; };

test('avans = ghicite − sărite, apoi urmează echipa următoare', () => {
  const r = round(create(), [0, 0, null, 0]);
  assert.equal(r.phase, 'review');
  const s = go(r, { type: 'done' });
  assert.deepEqual(pos(s), [2, 0, 0]);
  assert.equal(s.current, 1);
  assert.equal(s.phase, 'ready');
});

test('mai multe sărite decât ghicite: pionul nu merge înapoi', () => {
  const s = create();
  s.teams[0].pos = 2;
  s.fields[2].open = false;
  assert.deepEqual(pos(go(round(s, [0, null, null]), { type: 'done' })), [2, 0, 0]);
});

test('ultimul cuvânt: îl poate lua orice echipă, iar neghicit nu scade', () => {
  assert.deepEqual(pos(go(round(create(), [0, 0], 2), { type: 'done' })), [2, 0, 1]);
  assert.deepEqual(pos(go(round(create(), [0, 0], null), { type: 'done' })), [2, 0, 0]);
});

test('în tura obișnuită nu primește puncte altă echipă; în runda deschisă, da', () => {
  const s = go(create(), { type: 'start' });
  assert.equal(word(s, 1), s);
  assert.deepEqual(pos(go(round(openField(create()), [0, 1, 1, null]), { type: 'done' })), [0, 2, 0]);
});

test('o atingere dublă nu trece la cuvântul următor', () => {
  const s = go(create(), { type: 'start' });
  const once = go(s, { type: 'word', n: 0, winner: 0 });
  assert.equal(go(once, { type: 'word', n: 0, winner: 0 }), once);
});

test('timpul: expiră doar la capăt și se oprește pe pauză', () => {
  const s = go(create(), { type: 'start' });
  assert.equal(go(s, { type: 'timeout' }, 59_999), s);
  const p = go(s, { type: 'pause' }, 20_000);
  assert.equal(word(p, 0), p);
  assert.equal(go(p, { type: 'timeout' }, 90_000), p);
  assert.equal(go(p, { type: 'resume' }, 100_000).endsAt, 140_000);
});

test('corectarea și anularea refac avansul', () => {
  let s = round(create(), [0, null]);
  assert.equal(go(s, { type: 'fix', n: 0, winner: 2 }), s);
  s = go(s, { type: 'fix', n: 1, winner: 0 });
  assert.deepEqual(gains(s), [2, 0, 0]);
  s = go(go(s, { type: 'done' }), { type: 'undo' });
  assert.equal(s.phase, 'review');
  assert.equal(s.current, 0);
  assert.deepEqual(pos(s), [0, 0, 0]);
  assert.deepEqual(pos(go(go(s, { type: 'fix', n: 1, winner: null }), { type: 'done' })), [0, 0, 0]);
});

test('câștigă prima echipă ajunsă la final; la egalitate, cea aflată la rând', () => {
  const s = create();
  s.teams[0].pos = 40;
  s.teams[1].pos = 40;
  s.fields[40].open = true;
  const end = go(round(s, [1, 0]), { type: 'done' });
  assert.equal(end.phase, 'finished');
  assert.equal(end.winner, 0);
  assert.deepEqual(pos(end), [41, 40, 0]);
  assert.equal(go(end, { type: 'undo' }).winner, null);
});

test('cuvântul e secret, dispare pe pauză, iar lista apare la verificare', () => {
  let s = go(create(), { type: 'start' });
  assert.equal(viewFor(s, 0, 0).card.length, 8);
  assert.equal(viewFor(s, 1, 0).card, null);
  assert.equal(viewFor(go(s, { type: 'pause' }), 0, 0).card, null);
  s = word(s, 0);
  assert.equal(viewFor(s, 1, 0).played, null);
  s = word(go(s, { type: 'timeout' }, 60_000), null);
  assert.equal(viewFor(s, 1, 0).played.length, 2);
});

test('niciun cuvânt nu se repetă până nu se termină lista', () => {
  let s = go(create(), { type: 'start' });
  const seen = new Set();
  for (let i = 0; i < WORDS.length; i++) {
    seen.add(s.card[0]);
    assert.equal(new Set(s.card).size, 8);
    s = word(s, 0);
  }
  assert.equal(seen.size, WORDS.length);
  assert.ok(s.card[0]);
});

test('fiecare grup de 8 câmpuri are numerele 1–8 și o singură rundă deschisă', () => {
  for (const length of LENGTHS) {
    const f = makeFields(length).slice(1);
    assert.equal(f.length, length);
    for (let i = 0; i < length; i += 8) {
      assert.deepEqual(f.slice(i, i + 8).map((x) => x.n), [0, 1, 2, 3, 4, 5, 6, 7]);
      assert.equal(f.slice(i, i + 8).filter((x) => x.open).length, 1);
    }
  }
  assert.equal(isOpen(create()), false);
});

test('lista de cuvinte: fără dubluri, scurte, cu diacritice moderne', () => {
  const lower = WORDS.map((w) => w.toLowerCase());
  assert.deepEqual(lower.filter((w, i) => lower.indexOf(w) !== i), []);
  assert.deepEqual(WORDS.filter((w) => w.length > 24), []);
  assert.ok(!/[şţŞŢ]/.test(WORDS.join()), 'folosește ș/ț cu virgulă, nu cu sedilă');
  assert.ok(WORDS.length >= 2000);
});
