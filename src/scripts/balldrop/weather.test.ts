import assert from 'node:assert/strict';
import { test } from 'node:test';
import { animals, friends, lasts, stepAt, techniques, worded } from '../../data/calm.ts';
import { volcanoes } from '../../data/volcanoes.ts';
import { readEruptions } from './eruptions.ts';
import { ACROSS, readCover, stirring, towers, UP } from './weather.ts';

/** A world of warm sea with a cold storm on it, frozen ground in the north, and nothing seen past 73 degrees. */
function world(x: number, y: number) {
  return Float32Array.from({ length: ACROSS * UP }, (_, i) => {
    const [px, py] = [i % ACROSS, Math.floor(i / ACROSS)];
    if (py < 48 || py >= UP - 48) return 255;
    // Lumpy on top, like a real one.
    if (Math.hypot(px - x, py - y) < 28) return 205 + 14 * Math.sin((px - x) / 5) * Math.cos((py - y) / 5);
    return py < 136 ? 165 : 80;
  });
}
const thick = (cover: Uint8Array, x: number, y: number) => cover[((UP - 1 - y) * ACROSS + x) * 2]!;

test('clouds are told from frozen ground, even by a warm sea, and from where no satellite looks', () => {
  // The storm drifts east; the coast, at 42 degrees north, stays put.
  const pictures = [world(380, 256), world(390, 256), world(400, 256)];
  const cover = readCover(pictures[2]!, stirring(pictures));
  assert.ok(thick(cover, 400, 256) > 200, 'the storm');
  for (const [x, y] of [[720, 256], [720, 130], [720, 110], [400, 80], [400, 16], [400, 496]] as const) assert.ok(thick(cover, x, y) < 20, `clear at ${x}, ${y}`);
});

test('a storm is followed back to where it was', () => {
  const pictures = [world(394, 256), world(400, 256)];
  const found = towers(pictures.map(picture => readCover(picture, stirring(pictures))), 1);
  assert.equal(found.length, 1);
  const [before, after] = found[0]!.path;
  const where = (400 + 0.5) / ACROSS * 360 - 180;
  assert.ok(Math.abs(after!.lon - where) < 10 && Math.abs(after!.lat) < 10);
  assert.ok(before!.lon <= after!.lon);
});

test('NASA’s list of eruptions', () => {
  const point = (lon: number, lat: number) => ({ type: 'Point', coordinates: [lon, lat] });
  assert.deepEqual(readEruptions({ events: [{ title: 'Etna Volcano, Italy', geometry: [point(15, 37.7), point(15.004, 37.734)] }, { title: 'Nowhere', geometry: [] }] }),
    [{ name: 'Etna', place: 'Italy', lat: 37.734, lon: 15.004 }]);
});

test('every exercise runs from start to finish, and every friend has one', () => {
  for (const technique of techniques) {
    const long = lasts(technique);
    assert.ok(long > 40 && long < 120, `${technique.id} takes ${long} s`);
    for (let s = 0; s < long; s += 0.25) {
      const at = stepAt(technique, s)!;
      assert.ok(at.left > 0 && at.breath >= 0 && at.breath <= 1);
    }
    assert.equal(stepAt(technique, long + 0.01), null);
  }
  const breath = techniques.find(({ id }) => id === '4-7-8')!;
  assert.deepEqual(breath.steps.slice(0, 3).map(({ breath, seconds }) => [breath, seconds]), [['in', 4], ['hold', 7], ['out', 8]]);
  assert.ok(stepAt(breath, 3.99)!.breath > 0.99 && stepAt(breath, 9)!.breath === 1 && stepAt(breath, 18.99)!.breath < 0.01);
  for (const { teaches } of friends) assert.ok(techniques.some(({ id }) => id === teaches), teaches);
});

test('ten go by, and then your eyes are closed', () => {
  const count = techniques.find(({ id }) => id === 'count')!;
  assert.equal(stepAt(count, 3.9)!.passed, 0);
  assert.ok(stepAt(count, 4 + 2.5)!.passed === 0.5 && stepAt(count, lasts(count) - 12)!.passed === 10);
  const eyelids = techniques.find(({ id }) => id === 'eyelids')!;
  assert.equal(stepAt(eyelids, 0)!.lids, 0);
  assert.ok(stepAt(eyelids, 6)!.lids === 1 && stepAt(eyelids, lasts(eyelids) - 0.01)!.lids === 1);
});

test('everybody counts the animals of where they live', () => {
  for (const { near } of friends) for (const { name, intro, steps, end } of techniques)
    for (const text of [name, intro, end, ...steps.map(({ say }) => say)]) assert.doesNotMatch(worded(text, near), /[{}]|\ba [aeiou]/);
  const inAfrica = friends.filter(({ on, lat, lon }) => !on && lat > 12 && lat < 32 && lon > -18 && lon < 35);
  assert.ok(inAfrica.length && inAfrica.every(({ near }) => near === 'camel'));
  assert.equal(worded('One {one}, two {many}', 'camel'), 'One camel, two camels');
  for (const { near } of friends) assert.ok(near in animals);
});

test('volcanoes are on the map, once each', () => {
  for (const { name, lat, lon, height } of volcanoes) assert.ok(Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && height > 0 && height < 7000, name);
  assert.equal(new Set(volcanoes.map(({ name }) => name)).size, volcanoes.length);
});
