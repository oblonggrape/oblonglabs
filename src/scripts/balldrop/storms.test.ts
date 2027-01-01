import assert from 'node:assert/strict';
import { test } from 'node:test';
import { friends } from '../../data/calm.ts';
import { formOf, LEG } from './forms.ts';
import { apart, isMeasured, MOST_STORMS, readCyclones, readStrikes, stormOf, type Storm } from './storms.ts';

const [ACROSS, UP] = [1024, 512];
/** A map with some strikes on it: how far across and down each patch of them is, how wide, and its colour. */
function mapOf(...patches: [x: number, y: number, wide: number, color: [number, number, number]][]) {
  const map = new Uint8ClampedArray(ACROSS * UP * 4);
  for (const [x, y, wide, color] of patches) for (let j = 0; j < wide; j++) for (let i = 0; i < wide; i++) map.set([...color, 255], ((y + j) * ACROSS + (x + i) % ACROSS) * 4);
  return map;
}
const [PALE, RED]: [number, number, number][] = [[255, 255, 204], [255, 0, 0]];

test('strikes of lightning gather into storms, and a few stray ones do not', () => {
  assert.deepEqual(readStrikes(mapOf()), []);
  const storms = readStrikes(mapOf([340, 300, 6, RED], [600, 200, 8, PALE], [100, 260, 2, PALE]));
  assert.equal(storms.length, 2);
  const [fierce, mild] = storms as [Storm, Storm];
  // The middle of the patch, in degrees: 1024 spots for 360 of them.
  assert.ok(Math.abs(fierce.lon - (343 * 360 / 1024 - 180)) < 0.2 && Math.abs(fierce.lat - (90 - 303 * 180 / 512)) < 0.2);
  assert.ok(fierce.strength > mild.strength && mild.strength > 0.35 && fierce.strength <= 1);
});

test('a storm across the date line is one storm', () => {
  const storms = readStrikes(mapOf([1020, 250, 8, RED]));
  assert.equal(storms.length, 1);
  assert.ok(Math.abs(Math.abs(storms[0]!.lon) - 180) < 0.5, String(storms[0]!.lon));
});

test('only weather you could not miss counts', () => {
  const [lagos, miami] = [{ lat: 6.5, lon: 3.4 }, { lat: 25.8, lon: -80.2 }];
  assert.ok(!isMeasured(lagos) && isMeasured(miami) && !isMeasured({ lat: -34, lon: -58 }));
  for (const code of [0, 3, 45, 51, 61, 63, 71, 80]) assert.equal(stormOf(lagos, code), null, String(code));
  assert.equal(stormOf(lagos, 95)!.kind, 'thunder');
  // Where strikes are measured, a forecast of thunder is not enough.
  assert.equal(stormOf(miami, 95), null);
  assert.equal(stormOf(miami, 65)!.kind, 'rain');
  assert.equal(stormOf(miami, 75)!.kind, 'snow');
});

test('cyclones are where they were last seen, and storms keep apart', () => {
  const point = (lon: number, lat: number) => ({ type: 'Point', coordinates: [lon, lat] });
  assert.deepEqual(readCyclones({ events: [{ geometry: [point(-147, -10.3), point(-150, -14)] }, { geometry: [] }] }).map(({ lat, lon }) => [lat, lon]), [[-14, -150]]);
  const at = (lat: number, lon: number): Storm => ({ lat, lon, strength: 1, kind: 'thunder' });
  assert.equal(apart([at(0, 0), at(3, 3), at(0, 20)]).length, 2);
  assert.equal(apart(Array.from({ length: 40 }, (_, i) => at(0, i * 9 - 180))).length, MOST_STORMS);
});

test('every wanderer is a solid form with its eyes on the front of it', () => {
  for (const { form: name, lat, lon } of friends) {
    const form = formOf(name);
    for (const x of [-0.148, 0.148]) {
      const z = form.front(x, form.top * 0.3);
      assert.ok(z > 0.1 && z < 0.6 && Math.abs(form.relief(x, form.top * 0.3, z)) < 1e-4, name);
    }
    assert.ok(form.middle > LEG && form.tall > 0.6 && form.tall < 1.1 && form.wide > 0.4 && form.wide < 0.7, name);
    assert.ok(Math.abs(lat) < 66 && Math.abs(lon) <= 180, name);
  }
});
