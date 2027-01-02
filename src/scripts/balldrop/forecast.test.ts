import assert from 'node:assert/strict';
import { test } from 'node:test';
import { breeze, degrees, lookOf, lyingSnow, readForecast, usesFahrenheit } from './forecast.ts';

test('weather codes turn into the right piece of clay', () => {
  assert.deepEqual(lookOf(0, true), { sky: 'sun', words: 'Sunny', tone: 'day' });
  assert.deepEqual(lookOf(0, false), { sky: 'moon', words: 'Clear', tone: 'night' });
  assert.equal(lookOf(2, false).sky, 'moon-cloud');
  assert.deepEqual(lookOf(3, true), { sky: 'cloud', words: 'Cloudy', tone: 'dull' });
  for (const [code, sky] of [[45, 'fog'], [53, 'rain'], [66, 'rain'], [81, 'rain'], [75, 'snow'], [77, 'snow'], [86, 'snow'], [96, 'storm']] as const) assert.equal(lookOf(code, true).sky, sky, String(code));
});

test('degrees and wind read the way people there read them', () => {
  assert.equal(degrees(0, true), 32);
  assert.equal(degrees(-40, true), -40);
  // Never "-0".
  assert.ok(Object.is(degrees(-0.3, false), 0));
  assert.equal(breeze(16.1, true), '10 mph');
  assert.equal(breeze(16.1, false), '16 km/h');
  assert.ok(usesFahrenheit('en-US') && !usesFahrenheit('en-GB') && !usesFahrenheit('pt-BR') && !usesFahrenheit('not a language'));
});

test('snow on the ground is in the same units as everything else, and a trace of it is not worth a mention', () => {
  assert.equal(lyingSnow(0.36, true), '14 in of snow on the ground');
  assert.equal(lyingSnow(0.36, false), '36 cm of snow on the ground');
  assert.equal(lyingSnow(0.01, true), '');
  assert.equal(lyingSnow(0, false), '');
});

test('a forecast starts at the next whole hour, and today reaches the temperature it already has', () => {
  const start = 1_798_800_000;
  const time = Array.from({ length: 48 }, (_, i) => start + i * 3600);
  const { hours, high, low, look, zone, snow } = readForecast({
    timezone: 'America/New_York',
    current: { temperature_2m: 9, apparent_temperature: 7, relative_humidity_2m: 60, wind_speed_10m: 5, weather_code: 71, is_day: 1 },
    hourly: { time, temperature_2m: time.map((_, i) => i), weather_code: time.map(() => 0), is_day: time.map((_, i) => Number(i < 12)) },
    daily: { temperature_2m_max: [8, 3], temperature_2m_min: [-2, -5] },
  }, (start + 9 * 3600 + 60) * 1000);
  assert.deepEqual(hours.map(({ temperature }) => temperature), [10, 11, 12, 13, 14, 15]);
  assert.deepEqual(hours.map(({ look: { sky } }) => sky), ['sun', 'sun', 'moon', 'moon', 'moon', 'moon']);
  assert.deepEqual([high, low, look.sky, zone], [9, -2, 'snow', 'America/New_York']);
  // Left out where the service does not know.
  assert.equal(snow, 0);
});
