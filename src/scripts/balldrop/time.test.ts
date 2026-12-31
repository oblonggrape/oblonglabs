import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stops } from '../../data/balldrop.ts';
import { momentOn, nextMoment, subsolarPoint } from './time.ts';

const at = (iso: string) => Date.parse(iso);
const place = (id: string) => stops.find(stop => stop.id === id)!;
const iso = (time: number | null) => new Date(time!).toISOString();

test('midnight follows each place’s own clock', () => {
  const after = at('2026-12-31T00:00:00Z');
  assert.equal(iso(nextMoment(after, place('kiritimati'), 'midnight')), '2026-12-31T10:00:00.000Z');
  assert.equal(iso(nextMoment(after, place('new-york'), 'midnight')), '2026-12-31T05:00:00.000Z');
  assert.equal(iso(nextMoment(at('2026-12-31T12:00:00Z'), place('new-york'), 'midnight')), '2027-01-01T05:00:00.000Z');
  assert.equal(iso(nextMoment(at('2026-12-31T17:05:00Z'), place('kathmandu'), 'midnight')), '2026-12-31T18:15:00.000Z');
});

test('clock times respect daylight saving', () => {
  assert.equal(iso(nextMoment(at('2027-07-01T00:00:00Z'), place('london'), 'noon')), '2027-07-01T11:00:00.000Z');
});

test('a chosen day drops at the midnight that ends it', () => {
  assert.equal(iso(momentOn('2026-12-31', place('new-york'), 'midnight')), '2027-01-01T05:00:00.000Z');
  assert.equal(iso(momentOn('2027-07-04', place('new-york'), '21:00')), '2027-07-05T01:00:00.000Z');
  assert.equal(iso(momentOn('2027-07-01', place('london'), 'noon')), '2027-07-01T11:00:00.000Z');
  const sunset = momentOn('2027-07-04', place('new-york'), 'sunset')!;
  assert.ok(Math.abs(sunset - at('2027-07-05T00:30:00Z')) < 5 * 60_000, iso(sunset));
});

test('the sun is overhead in the right places', () => {
  const december = subsolarPoint(at('2026-12-21T12:00:00Z'));
  assert.ok(Math.abs(december.lat + 23.44) < 0.05);
  assert.ok(Math.abs(december.lon) < 1);
  assert.ok(Math.abs(subsolarPoint(at('2027-03-20T20:25:00Z')).lat) < 0.05);
});

test('sunrise in New York on New Year’s Day is about 7:20am', () => {
  const sunrise = nextMoment(at('2027-01-01T05:00:00Z'), place('new-york'), 'sunrise')!;
  assert.ok(Math.abs(sunrise - at('2027-01-01T12:20:00Z')) < 4 * 60_000, iso(sunrise));
});

test('every stop has a valid zone and position', () => {
  assert.equal(new Set(stops.map(stop => stop.id)).size, stops.length);
  for (const stop of stops) {
    assert.ok(Math.abs(stop.lat) <= 90 && Math.abs(stop.lon) <= 180, stop.id);
    assert.ok(nextMoment(at('2026-12-31T00:00:00Z'), stop, 'midnight'), stop.id);
  }
});
