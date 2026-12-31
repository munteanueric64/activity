import test from 'node:test';
import assert from 'node:assert/strict';
import { WORDS, CARDS } from '../js/words.js';

test('fiecare listă are 240 de cuvinte', () => {
  const sizes = Object.entries(WORDS).flatMap(([v, k]) => Object.entries(k).map(([kind, w]) => [`${v} ${kind}`, w.length]));
  assert.deepEqual(sizes.filter(([, n]) => n !== 240), []);
});

test('nu există cuvinte duble', () => {
  const seen = new Set();
  const dup = [];
  for (const w of Object.values(WORDS).flatMap((k) => Object.values(k).flat())) {
    const key = w.toLowerCase();
    if (seen.has(key)) dup.push(w);
    seen.add(key);
  }
  assert.deepEqual(dup, []);
});

test('360 de cartonașe complete, cu diacritice moderne', () => {
  assert.equal(CARDS.length, 360);
  assert.ok(CARDS.every((c) => c.words.length === 6 && c.words.every(Boolean) && c.red >= 0 && c.red < 6));
  assert.ok(!/[şţŞŢ]/.test(JSON.stringify(CARDS)), 'folosește ș/ț cu virgulă, nu cu sedilă');
});
