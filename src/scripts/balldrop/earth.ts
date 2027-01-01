// What /earthmode/ has in place of a countdown: the time around the world, and a clay card with the weather anywhere.
import { stops, type Stop } from '../../data/balldrop';
import { breeze, degrees, findTowns, forecastFor, glance, lookOf, pressSky, townBy, townOf, usesFahrenheit, type Forecast, type Spot } from './forecast';
import { writeClay } from './letters';
import { solarAltitude } from './time';

// West to east. Whichever shares the visitor's own time zone is left out, or else the spare one.
const CITIES = ['los-angeles', 'new-york', 'rio', 'london', 'dubai', 'mumbai', 'tokyo', 'sydney'];
const SPARE = 'mumbai';
const AGAIN = 30 * 60_000;

const asSpot = (stop: Stop): Spot => ({ stop: stop.id, name: stop.id === 'new-york' ? 'New York' : stop.name, region: stop.region, lat: stop.lat, lon: stop.lon, zone: stop.zone });
const store = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* Remembering it is optional. */ } };
const recall = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };

export function createEarth(page: HTMLElement, clock: () => number, home: Stop, onGo: () => void) {
  const find = <T extends HTMLElement>(name: string) => page.querySelector<T>(`[data-${name}]`)!;
  const card = find('forecast');
  const [place, when, now, hint, found] = [find('forecast-place'), find('forecast-when'), find('forecast-now'), find('hint'), find('found')];
  const town = find<HTMLInputElement>('town');
  const near = find<HTMLButtonElement>('near');
  const opener = find<HTMLButtonElement>('weather');
  const [fahrenheitButton, celsiusButton] = [find('fahrenheit'), find('celsius')];
  const say = (element: HTMLElement, text: string) => { if (element.textContent !== text) element.textContent = text; };

  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  let fahrenheit = (recall('earth-degrees') ?? (usesFahrenheit(navigator.language) ? 'F' : 'C')) === 'F';
  let spot: Spot | null = null;
  let forecast: Forecast | null = null;
  // Where the visitor is: a place they chose, or the town their clock is set by. Kept in this browser only.
  let here: Spot = asSpot(home);
  let chosen = false;
  try {
    const kept = JSON.parse(recall('earth-here') ?? 'null') as Spot | null;
    if (kept && Number.isFinite(kept.lat) && Number.isFinite(kept.lon) && kept.name) { here = kept; chosen = true; }
  } catch { /* Then it is worked out afresh. */ }

  const clocks = new Map<string, Intl.DateTimeFormat>();
  /** The time somewhere, with the day if it isn't the visitor's. */
  function timeIn(time: number, there?: string) {
    const format = (key: string, options: Intl.DateTimeFormatOptions) => {
      const name = `${key} ${there}`;
      if (!clocks.has(name)) clocks.set(name, new Intl.DateTimeFormat(undefined, { ...options, timeZone: there }));
      return clocks.get(name)!.format(time);
    };
    const day = format('day', { weekday: 'short' });
    const today = new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(time);
    return `${day === today ? '' : `${day} `}${format('time', { hour: 'numeric', minute: '2-digit' })}`;
  }

  // ---- The time around the world
  const all = CITIES.map(id => stops.find(stop => stop.id === id)!);
  const cities = all.filter(stop => all.some(other => other.zone === zone) ? stop.zone !== zone : stop.id !== SPARE).map(asSpot);
  const tokens = [null, ...cities].map(city => {
    const [item, button, square, text, name, line] = ['li', 'button', 'i', 'span', 'b', 'span'].map(tag => document.createElement(tag)) as [HTMLLIElement, HTMLButtonElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement];
    button.type = 'button';
    square.className = 'sky';
    square.setAttribute('aria-hidden', 'true');
    name.textContent = city?.name ?? 'Here';
    text.append(name, line);
    button.append(square, text);
    item.append(button);
    button.addEventListener('click', () => go(city ?? here));
    return { city, item, square, line, temperature: null as number | null };
  });
  find('times').replaceChildren(...tokens.map(({ item }) => item));

  let minute = 0;
  function tell(time: number) {
    minute = Math.floor(time / 60_000);
    for (const { city, square, line, temperature } of tokens) {
      const at = city ?? here;
      say(line, `${timeIn(time, city ? city.zone : zone)}${temperature === null ? '' : ` · ${degrees(temperature, fahrenheit)}°`}`);
      // Until there is word of the weather, whether the sun is up there.
      if (temperature === null) pressSky(square, lookOf(0, solarAltitude(time, at.lat, at.lon) > -0.833));
    }
    if (spot) say(when, `${timeIn(time, forecast?.zone ?? spot.zone)}${spot.region ? ` · ${spot.region}` : ''}`);
  }

  async function lookAround() {
    const seen = await glance(tokens.map(({ city }) => city ?? here));
    seen.forEach(({ temperature, look }, i) => { tokens[i]!.temperature = temperature; pressSky(tokens[i]!.square, look); });
    tell(clock());
  }
  const look = () => void lookAround().catch(() => { /* The clocks are right without it. */ });
  if (chosen) look();
  else townOf(zone).then(found => { if (found && !chosen) here = found; }, () => { /* The nearest stop will do. */ }).then(look);
  setInterval(() => { if (!document.hidden) look(); }, AGAIN);

  // ---- The card
  function draw() {
    if (!spot) return;
    now.hidden = !forecast;
    if (forecast) {
      const warmth = degrees(forecast.temperature, fahrenheit);
      pressSky(find('forecast-sky'), forecast.look);
      say(find('degrees'), `${warmth}°`);
      find('minus').hidden = warmth >= 0;
      writeClay(find('clay-degrees'), String(Math.abs(warmth)));
      say(find('forecast-words'), forecast.look.words);
      say(find('forecast-more'), `Feels like ${degrees(forecast.feels, fahrenheit)}° · High ${degrees(forecast.high, fahrenheit)}° · Low ${degrees(forecast.low, fahrenheit)}° · Wind ${breeze(forecast.wind, fahrenheit)} · Humidity ${Math.round(forecast.humidity)}%`);
      const there = forecast.zone;
      find('hours').replaceChildren(...forecast.hours.map(({ time, temperature, look }) => {
        const [item, label, square, warm] = ['li', 'span', 'i', 'b'].map(tag => document.createElement(tag)) as [HTMLElement, HTMLElement, HTMLElement, HTMLElement];
        label.textContent = new Intl.DateTimeFormat(undefined, { hour: 'numeric', timeZone: there }).format(time);
        square.className = 'sky';
        square.setAttribute('role', 'img');
        square.setAttribute('aria-label', look.words);
        pressSky(square, look);
        warm.textContent = `${degrees(temperature, fahrenheit)}°`;
        item.append(label, square, warm);
        return item;
      }));
    }
    fahrenheitButton.setAttribute('aria-pressed', String(fahrenheit));
    celsiusButton.setAttribute('aria-pressed', String(!fahrenheit));
    tell(clock());
  }

  function offerToKeep(at: Spot) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Make this my place';
    button.addEventListener('click', () => { settle(at); hint.textContent = 'Saved on this device.'; });
    hint.replaceChildren(button);
  }

  function settle(at: Spot) {
    here = at;
    chosen = true;
    store('earth-here', JSON.stringify(at));
    look();
  }

  function go(at: Spot) {
    const opening = !spot;
    spot = at;
    forecast = null;
    found.replaceChildren();
    say(place, at.name);
    say(hint, 'Looking outside…');
    card.hidden = false;
    page.classList.add('forecasting');
    draw();
    onGo();
    if (opening) card.focus({ preventScroll: true });
    forecastFor(at).then(result => {
      if (spot !== at) return;
      forecast = result;
      hint.textContent = '';
      if (at === here && !chosen) hint.textContent = 'Going by your time zone. Not there? Tap “Near me” or type your town.';
      else if (at.town && at !== here) offerToKeep(at);
      draw();
    }, () => { if (spot === at) say(hint, 'The weather could not be reached. Try again in a minute.'); });
  }

  /** `back` puts the keyboard back where it was, for whoever closed it themselves. */
  function close(back = false) {
    if (!spot) return;
    spot = forecast = null;
    card.hidden = true;
    page.classList.remove('forecasting');
    found.replaceChildren();
    town.value = '';
    if (back) opener.focus({ preventScroll: true });
  }

  card.tabIndex = -1;
  opener.addEventListener('click', () => go(here));
  find('forecast-close').addEventListener('click', () => close(true));
  card.addEventListener('keydown', event => { if (event.key === 'Escape') { event.stopPropagation(); close(true); } });
  for (const [button, yes] of [[fahrenheitButton, true], [celsiusButton, false]] as const) {
    button.addEventListener('click', () => { fahrenheit = yes; store('earth-degrees', yes ? 'F' : 'C'); draw(); tell(clock()); mark(); });
  }
  const mark = () => { fahrenheitButton.setAttribute('aria-pressed', String(fahrenheit)); celsiusButton.setAttribute('aria-pressed', String(!fahrenheit)); };
  mark();

  // ---- Finding a town
  let typing = 0;
  let asked = 0;
  async function search(first = false) {
    clearTimeout(typing);
    const name = town.value.trim();
    const turn = ++asked;
    if (name.length < 2) { found.replaceChildren(); return; }
    try {
      const towns = await findTowns(name);
      if (turn !== asked) return;
      if (first && towns[0]) { town.value = ''; town.blur(); go(towns[0]); return; }
      found.replaceChildren(...towns.slice(0, 4).map(at => {
        const [item, button] = [document.createElement('li'), document.createElement('button')];
        button.type = 'button';
        button.textContent = [at.name, at.region].filter(Boolean).join(', ');
        button.addEventListener('click', () => { town.value = ''; go(at); });
        item.append(button);
        return item;
      }));
      if (!towns.length) say(hint, `No town called “${name}”.`);
    } catch { if (turn === asked) say(hint, 'The list of towns could not be reached.'); }
  }
  town.addEventListener('input', () => { clearTimeout(typing); typing = window.setTimeout(() => void search(), 350); });
  find('search').addEventListener('submit', event => { event.preventDefault(); void search(true); });

  near.hidden = !('geolocation' in navigator);
  near.addEventListener('click', () => {
    say(hint, 'Finding you…');
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      // To about a kilometre, which is all the weather needs.
      const at: Spot = { name: 'Where you are', region: '', lat: Math.round(coords.latitude * 100) / 100, lon: Math.round(coords.longitude * 100) / 100, zone };
      settle(at);
      go(at);
    }, error => say(hint, error.code === 1 ? 'Your browser kept your location private. Type your town instead.' : 'Your location could not be found. Type your town instead.'), { maximumAge: 600_000, timeout: 15_000 });
  });

  return {
    go,
    close: () => close(),
    goToStop(stop: Stop) { go(asSpot(stop)); },
    async goToTown(id: number) { go(await townBy(id)); },
    /** Where the weather is being shown, if it is. */
    get spot() { return spot; },
    /** The name tag for it. */
    get tag() { return spot && forecast ? `${spot.name} ${degrees(forecast.temperature, fahrenheit)}°` : spot?.name ?? ''; },
    update(time: number) { if (Math.floor(time / 60_000) !== minute) tell(time); },
  };
}
