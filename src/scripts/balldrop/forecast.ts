// What the weather is at a place, from Open-Meteo: free without a key for a site with no advertising or
// subscriptions, and credited on the page. Only asked for places the visitor is shown, rounded to about a kilometre.
const FORECAST = 'https://api.open-meteo.com/v1/forecast';
const TOWNS = 'https://geocoding-api.open-meteo.com/v1/';
const FRESH = 10 * 60_000;

export interface Spot {
  name: string;
  region: string;
  lat: number;
  lon: number;
  zone?: string;
  /** What a shared link calls it: a stop's id, or a town's number. Left out for where the visitor is. */
  stop?: string;
  town?: number;
}

// In the order scripts/balldrop-sky.mjs rolls them, four to a row.
const SKIES = ['sun', 'moon', 'sun-cloud', 'moon-cloud', 'cloud', 'fog', 'rain', 'snow', 'storm'] as const;
export type Sky = typeof SKIES[number];
export interface Look { sky: Sky; words: string; tone: 'day' | 'night' | 'dull' }

/** What a WMO weather code looks like, by day or by night. */
export function lookOf(code: number, day: boolean): Look {
  const [sky, words]: [Sky, string] = code === 0 ? [day ? 'sun' : 'moon', day ? 'Sunny' : 'Clear']
    : code === 1 ? [day ? 'sun-cloud' : 'moon-cloud', 'Mostly clear']
    : code === 2 ? [day ? 'sun-cloud' : 'moon-cloud', 'Partly cloudy']
    : code === 45 || code === 48 ? ['fog', 'Foggy']
    : code >= 51 && code <= 55 ? ['rain', 'Drizzle']
    : code === 56 || code === 57 || code === 66 || code === 67 ? ['rain', 'Freezing rain']
    : code >= 61 && code <= 65 ? ['rain', code === 61 ? 'Light rain' : code === 65 ? 'Heavy rain' : 'Rain']
    : code >= 80 && code <= 82 ? ['rain', 'Showers']
    : code >= 71 && code <= 77 ? ['snow', code === 71 ? 'Light snow' : code === 75 ? 'Heavy snow' : 'Snow']
    : code === 85 || code === 86 ? ['snow', 'Snow showers']
    : code >= 95 ? ['storm', 'Thunderstorm']
    : ['cloud', 'Cloudy'];
  return { sky, words, tone: !day ? 'night' : /^(sun|sun-cloud)$/.test(sky) ? 'day' : 'dull' };
}

/** Puts a piece of clay weather on a `.sky` square. */
export function pressSky(square: HTMLElement, { sky, tone }: Look) {
  const n = SKIES.indexOf(sky);
  square.style.setProperty('--col', String(n % 4));
  square.style.setProperty('--row', String(Math.floor(n / 4)));
  square.dataset.tone = tone;
}

export const degrees = (celsius: number, fahrenheit: boolean) => Math.round(fahrenheit ? celsius * 1.8 + 32 : celsius) + 0;
export const breeze = (kmh: number, fahrenheit: boolean) => fahrenheit ? `${Math.round(kmh / 1.609344)} mph` : `${Math.round(kmh)} km/h`;
/** Where people think in Fahrenheit, by the region of a language tag such as 'en-US'. */
export function usesFahrenheit(language: string) {
  try { return ['US', 'BS', 'BZ', 'FM', 'KY', 'LR', 'MH', 'PW'].includes(new Intl.Locale(language).maximize().region ?? ''); } catch { return false; }
}

/** How much snow there is on the ground, or nothing where it is too little to see. */
export function lyingSnow(metres: number, fahrenheit: boolean) {
  const deep = Math.round(metres * (fahrenheit ? 39.37 : 100));
  return deep < 1 ? '' : `${deep} ${fahrenheit ? 'in' : 'cm'} of snow on the ground`;
}

export interface Hourly { time: number; temperature: number; look: Look }
export interface Forecast { zone: string; temperature: number; feels: number; humidity: number; wind: number; snow: number; high: number; low: number; look: Look; hours: Hourly[] }

interface Reply {
  timezone: string;
  current: { temperature_2m: number; apparent_temperature: number; relative_humidity_2m: number; wind_speed_10m: number; snow_depth?: number | null; weather_code: number; is_day: number };
  hourly: { time: number[]; temperature_2m: number[]; weather_code: number[]; is_day: number[] };
  daily: { temperature_2m_max: number[]; temperature_2m_min: number[] };
}

/** Sorts a reply out, with the six whole hours that follow `now`. */
export function readForecast(reply: Reply, now: number): Forecast {
  const { current, hourly, daily } = reply;
  const first = Math.max(0, hourly.time.findIndex(time => time * 1000 > now));
  return {
    zone: reply.timezone,
    temperature: current.temperature_2m, feels: current.apparent_temperature, humidity: current.relative_humidity_2m, wind: current.wind_speed_10m, snow: current.snow_depth ?? 0,
    // It can be warmer or colder right now than the day was meant to get.
    high: Math.max(daily.temperature_2m_max[0]!, current.temperature_2m), low: Math.min(daily.temperature_2m_min[0]!, current.temperature_2m),
    look: lookOf(current.weather_code, current.is_day === 1),
    hours: hourly.time.slice(first, first + 6).map((time, i) => ({
      time: time * 1000, temperature: hourly.temperature_2m[first + i]!, look: lookOf(hourly.weather_code[first + i]!, hourly.is_day[first + i] === 1),
    })),
  };
}

async function ask<T>(url: string, asked: Record<string, string>): Promise<T> {
  const reply = await fetch(`${url}?${new URLSearchParams(asked)}`, { signal: AbortSignal.timeout(12_000) });
  if (!reply.ok) throw new Error(`Weather: ${reply.status}`);
  return reply.json() as Promise<T>;
}

const kept = new Map<string, { at: number; forecast: Promise<Forecast> }>();
export function forecastFor({ lat, lon }: Spot): Promise<Forecast> {
  const key = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const had = kept.get(key);
  if (had && Date.now() - had.at < FRESH) return had.forecast;
  const forecast = ask<Reply>(FORECAST, {
    latitude: lat.toFixed(2), longitude: lon.toFixed(2), timezone: 'auto', timeformat: 'unixtime', forecast_days: '2',
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,snow_depth,weather_code,is_day',
    hourly: 'temperature_2m,weather_code,is_day', daily: 'temperature_2m_max,temperature_2m_min',
  }).then(reply => readForecast(reply, Date.now()));
  kept.set(key, { at: Date.now(), forecast });
  forecast.catch(() => kept.delete(key));
  return forecast;
}

/** Just the temperature, the weather code and the look of the sky, at several places in one go. */
export async function glance(spots: Pick<Spot, 'lat' | 'lon'>[]): Promise<{ temperature: number; code: number; look: Look }[]> {
  type Glance = Pick<Reply, 'current'>;
  const reply = await ask<Glance | Glance[]>(FORECAST, {
    latitude: spots.map(({ lat }) => lat.toFixed(2)).join(), longitude: spots.map(({ lon }) => lon.toFixed(2)).join(), current: 'temperature_2m,weather_code,is_day',
  });
  return [reply].flat().map(({ current }) => ({ temperature: current.temperature_2m, code: current.weather_code, look: lookOf(current.weather_code, current.is_day === 1) }));
}

interface Town { id: number; name: string; latitude: number; longitude: number; timezone?: string; admin1?: string; country?: string }
const asSpot = ({ id, name, latitude, longitude, timezone, admin1, country }: Town): Spot =>
  ({ town: id, name, region: [admin1 === name ? '' : admin1, country].filter(Boolean).join(', '), lat: latitude, lon: longitude, zone: timezone });

export async function findTowns(name: string): Promise<Spot[]> {
  // "Lake Placid, New York": the service only knows towns by their own name, so the rest picks among them.
  const [town = '', ...rest] = name.split(',').map(part => part.trim());
  const { results = [] } = await ask<{ results?: Town[] }>(`${TOWNS}search`, { name: town, count: rest.length ? '20' : '5' });
  const wanted = rest.join(' ').toLowerCase();
  const spots = results.map(asSpot);
  const fits = wanted ? spots.filter(({ region }) => region.toLowerCase().includes(wanted)) : spots;
  return (fits.length ? fits : spots).slice(0, 5);
}
export const townBy = async (id: number) => asSpot(await ask<Town>(`${TOWNS}get`, { id: String(id) }));

/** The town a time zone is named after, which is as near as a clock can say where somebody is. */
export async function townOf(zone: string): Promise<Spot | null> {
  const name = zone.split('/').slice(1).pop()?.replace(/_/g, ' ');
  if (!name) return null;
  return (await findTowns(name)).find(spot => spot.zone === zone) ?? null;
}
