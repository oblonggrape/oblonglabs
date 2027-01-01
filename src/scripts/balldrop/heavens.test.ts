import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WONDERS } from '../../data/sky.ts';
import { heavens, type Body } from './heavens.ts';

// From NASA's Horizons: the right ascension and declination each one is seen at from the middle of the Earth.
const SEEN: [string, Record<Body, [number, number]>, number[]][] = [
  ['2027-01-01T05:00:00Z', {
    Sun: [281.4558, -23.01989], Moon: [203.53305, -14.8873], Mercury: [281.28109, -24.76963], Venus: [232.18888, -15.41702], Mars: [162.69429, 10.89487],
    Jupiter: [148.98807, 13.58094], Saturn: [8.62819, 1.05052], Uranus: [60.24613, 20.48116], Neptune: [2.12622, -0.57966],
  }, [148.97421, 149.03885, 148.94549, 148.84136]],
  ['2027-07-04T16:00:00Z', {
    Sun: [103.55351, 22.85246], Moon: [112.0826, 23.83158], Mercury: [87.33443, 18.88638], Venus: [92.11207, 23.42468], Mars: [174.80176, 2.89042],
    Jupiter: [148.3695, 13.78144], Saturn: [25.73168, 8.05582], Uranus: [66.15536, 21.52508], Neptune: [6.66518, 1.34535],
  }, [148.39324, 148.40098, 148.41753, 148.2583]],
  ['2031-03-10T00:00:00Z', {
    Sun: [350.08715, -4.26751], Moon: [177.43008, -3.71263], Mercury: [3.70337, 2.0194], Venus: [20.6162, 8.46127], Mars: [227.66165, -15.88444],
    Jupiter: [266.72073, -22.86424], Saturn: [61.48659, 19.11081], Uranus: [77.93043, 23.07476], Neptune: [11.76681, 3.42625],
  }, [266.68807, 266.75965, 266.6848, 266.71187]],
];
const RAD = Math.PI / 180;

test('the sky matches what NASA says', () => {
  for (const [when, seen, moons] of SEEN) {
    const time = Date.parse(when);
    const spun = 280.46061837 + 360.98564736629 * (time / 86_400_000 + 2440587.5 - 2451545);
    const sky = heavens(time);
    for (const [name, [ra, dec]] of Object.entries(seen) as [Body, [number, number]][]) {
      const { lat, lon } = sky.above[name];
      const apart = Math.acos(Math.min(1, Math.sin(lat * RAD) * Math.sin(dec * RAD) + Math.cos(lat * RAD) * Math.cos(dec * RAD) * Math.cos((lon - ra + spun) * RAD))) / RAD;
      assert.ok(apart < (name === 'Moon' ? 0.35 : 0.1), `${name} at ${when} is ${apart.toFixed(3)} degrees out`);
    }
    // Jupiter's moons line up on the right side of it, in the right order.
    const real = moons.map(ra => seen.Jupiter[0] - ra);
    const order = (list: number[]) => list.map((_, i) => i).sort((a, b) => list[a]! - list[b]!).join();
    assert.equal(order(sky.moons.map(moon => moon.west)), order(real), `Jupiter's moons at ${when}`);
  }
});

test('the Moon and Venus are as far away as Jean Meeus works them out to be', () => {
  // Astronomical Algorithms, examples 47.a and 33.a.
  const moon = heavens(Date.parse('1992-04-12T00:00:00Z')).far.Moon;
  assert.ok(Math.abs(moon - 368_409.7) < 700, `the Moon is at ${moon}`);
  const venus = heavens(Date.parse('1992-12-20T00:00:00Z')).far.Venus / 149_597_870.7;
  assert.ok(Math.abs(venus - 0.9109) < 0.001, `Venus is at ${venus}`);
});

test('no galaxy hangs on top of another, and each has a name of its own', () => {
  const way = WONDERS.map(({ hours, dec }) => [Math.cos(dec * RAD) * Math.cos(hours * 15 * RAD), Math.cos(dec * RAD) * Math.sin(hours * 15 * RAD), Math.sin(dec * RAD)]);
  WONDERS.forEach((a, i) => WONDERS.slice(i + 1).forEach((b, n) => {
    const other = way[i + 1 + n]!;
    const apart = Math.acos(Math.min(1, way[i]!.reduce((sum, value, axis) => sum + value * other[axis]!, 0)));
    assert.ok(apart > (a.size + b.size) / 75, `${a.name} and ${b.name} touch`);
  }));
  assert.equal(new Set(WONDERS.map(({ name }) => name)).size, WONDERS.length);
});
