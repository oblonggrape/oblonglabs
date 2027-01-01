import assert from 'node:assert/strict';
import { test } from 'node:test';
import { visit } from './visits.ts';

const rarity = { every: 400, lasts: 15, odds: 0.8 };
const start = Date.UTC(2026, 11, 31) / 1000;

test('a visit runs from start to finish without a break, then ends', () => {
  let last: number | null = null;
  let finished = 0;
  for (let t = 0; t < 40_000; t += 0.5) {
    const here = visit(3, start + t, rarity);
    if (here) {
      if (last === null) assert.ok(here.share < 0.05 || t === 0, `began at ${here.share}`);
      else assert.ok(here.share > last && here.share - last < 0.05);
    } else if (last !== null) {
      assert.ok(last > 0.95, `ended at ${last}`);
      finished++;
    }
    last = here?.share ?? null;
  }
  // 100 stretches of 400 seconds, at four in five.
  assert.ok(finished > 60 && finished < 97, `${finished} visits`);
});

test('different places are visited at different times', () => {
  const begins = [0, 1, 2, 3, 4].map(index => {
    for (let t = 0; t < 8000; t++) if (visit(index, start + t, rarity)) return t;
    return -1;
  });
  assert.ok(!begins.includes(-1));
  assert.equal(new Set(begins).size, begins.length);
});
