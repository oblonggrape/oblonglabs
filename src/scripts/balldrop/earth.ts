// What /earth/ has in place of a countdown: a clay card with the weather where the visitor is, which folds away
// to a little tab, and behind it the time and weather around the world.
import { stops, type Stop } from '../../data/balldrop';
import { breeze, degrees, findTowns, forecastFor, glance, lookOf, lyingSnow, pressSky, townBy, townOf, usesFahrenheit, type Forecast, type Spot } from './forecast';
import { writeClay } from './letters';
import { solarAltitude } from './time';

// West to east. Whichever shares the visitor's own time zone is left out, or else the spare one.
const CITIES = ['los-angeles', 'new-york', 'rio', 'london', 'dubai', 'mumbai', 'tokyo', 'sydney'];
const SPARE = 'mumbai';
const AGAIN = 30 * 60_000;
const SOON = 10 * 60_000;
// An old reading is better than none for this long.
const STALE = 60 * 60_000;

const asSpot = (stop: Stop): Spot => ({ stop: stop.id, name: stop.id === 'new-york' ? 'New York' : stop.name, region: stop.region, lat: stop.lat, lon: stop.lon, zone: stop.zone });
const store = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* Remembering it is optional. */ } };
const recall = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };

export function createEarth(page: HTMLElement, clock: () => number, home: Stop, onGo: () => void) {
  const find = <T extends HTMLElement>(name: string) => page.querySelector<T>(`[data-${name}]`)!;
  const [card, tab, tuck, times] = [find('forecast'), find('tab'), find('tuck'), find('times')];
  const [place, when, now, later, hint, found] = [find('forecast-place'), find('forecast-when'), find('forecast-now'), find('later'), find('hint'), find('found')];
  const town = find<HTMLInputElement>('town');
  const near = find<HTMLButtonElement>('near');
  const [worldButton, mineButton, moreButton] = [find('world'), find('mine'), find('more')];
  const [fahrenheitButton, celsiusButton] = [find('fahrenheit'), find('celsius')];
  const say = (element: HTMLElement, text: string) => { if (element.textContent !== text) element.textContent = text; };

  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  let fahrenheit = (recall('earth-degrees') ?? (usesFahrenheit(navigator.language) ? 'F' : 'C')) === 'F';
  // Where the globe has been sent, if anywhere. The card is about there, or else about where the visitor is.
  let spot: Spot | null = null;
  let forecast: Forecast | null = null;
  let readAt = 0;
  let failed = false;
  // Which way the corner was left: on the world or on the card, and folded away or not.
  let world = recall('earth-view') === 'world';
  let tucked = recall('earth-tucked') === '1';
  let more = false;
  // Where the visitor is: a place they chose, or the town their clock is set by. Kept in this browser only.
  let here: Spot = asSpot(home);
  let chosen = false;
  try {
    const kept = JSON.parse(recall('earth-here') ?? 'null') as Spot | null;
    if (kept && Number.isFinite(kept.lat) && Number.isFinite(kept.lon) && kept.name) { here = kept; chosen = true; }
  } catch { /* Then it is worked out afresh. */ }
  // Nothing is said about where they are until it is worked out.
  let known = chosen;
  const shown = () => spot ?? here;
  const visiting = () => spot !== null && spot !== here;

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
  times.replaceChildren(...tokens.map(({ item }) => item));

  let minute = 0;
  function tell(time: number) {
    minute = Math.floor(time / 60_000);
    for (const { city, square, line, temperature } of tokens) {
      const at = city ?? here;
      say(line, `${timeIn(time, city ? city.zone : zone)}${temperature === null ? '' : ` · ${degrees(temperature, fahrenheit)}°`}`);
      // Until there is word of the weather, whether the sun is up there.
      if (temperature === null) pressSky(square, lookOf(0, solarAltitude(time, at.lat, at.lon) > -0.833));
    }
    const at = shown();
    const region = known || spot ? at.region : '';
    say(when, `${timeIn(time, visiting() ? forecast?.zone ?? at.zone : zone)}${region ? ` · ${region}` : ''}`);
  }

  // Only asked for while it is being looked at.
  let lookedAt = 0;
  async function lookAround() {
    if (!world || tucked || !known || Date.now() - lookedAt < SOON) return;
    lookedAt = Date.now();
    try {
      const seen = await glance(tokens.map(({ city }) => city ?? here));
      seen.forEach(({ temperature, look }, i) => { tokens[i]!.temperature = temperature; pressSky(tokens[i]!.square, look); });
      tell(clock());
    } catch { lookedAt = 0; /* The clocks are right without it. */ }
  }

  // ---- The card
  function draw() {
    const at = shown();
    const name = known || spot ? at.name : 'Here';
    const words = forecast?.look.words ?? (failed ? 'No word of the weather' : 'Looking outside…');
    // Until there is word of the weather, whether the sun is up there.
    const look = forecast?.look ?? lookOf(0, solarAltitude(clock(), at.lat, at.lon) > -0.833);
    say(place, name);
    say(find('tab-place'), name);
    say(find('tab-words'), forecast ? `${degrees(forecast.temperature, fahrenheit)}° · ${words}` : words);
    pressSky(find('tab-sky'), look);
    pressSky(find('forecast-sky'), look);
    say(find('forecast-words'), words);
    find('warmth').hidden = !forecast;
    now.hidden = failed;
    if (forecast) {
      const warmth = degrees(forecast.temperature, fahrenheit);
      say(find('degrees'), `${warmth}°`);
      find('minus').hidden = warmth >= 0;
      writeClay(find('clay-degrees'), String(Math.abs(warmth)));
      const snow = lyingSnow(forecast.snow, fahrenheit);
      say(find('forecast-more'), `${snow && `${snow} · `}Feels like ${degrees(forecast.feels, fahrenheit)}° · High ${degrees(forecast.high, fahrenheit)}° · Low ${degrees(forecast.low, fahrenheit)}° · Wind ${breeze(forecast.wind, fahrenheit)} · Humidity ${Math.round(forecast.humidity)}%`);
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
    } else {
      say(find('forecast-more'), '');
      find('hours').replaceChildren();
    }
    fahrenheitButton.setAttribute('aria-pressed', String(fahrenheit));
    celsiusButton.setAttribute('aria-pressed', String(!fahrenheit));
    tell(clock());
  }

  /** Shows whichever of the three the corner is on: the card, the world, or the tab it folds down to. */
  function arrange() {
    page.classList.toggle('tucked', tucked);
    for (const part of [find('title'), find('local'), times]) part.hidden = tucked || !world;
    card.hidden = tucked || world;
    tab.hidden = !tucked;
    later.hidden = !more;
    for (const button of [tuck, find('share')]) button.hidden = tucked;
    worldButton.hidden = moreButton.hidden = tucked || world;
    mineButton.hidden = tucked || !(world || visiting());
    say(moreButton, more ? 'Less' : 'More');
    moreButton.setAttribute('aria-expanded', String(more));
    void lookAround();
  }

  const offer = (words: string, name: string, act: () => void) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    button.addEventListener('click', act);
    hint.replaceChildren(words, button);
  };
  /** What there is to say under the weather. */
  function explain() {
    if (failed) say(hint, 'The weather could not be reached. Trying again in a minute.');
    else if (!forecast) say(hint, '');
    else if (!visiting() && !chosen) {
      if (more) say(hint, `Going by your time zone. Not there? ${near.hidden ? 'Type' : 'Tap “Near me” or type'} your town.`);
      else offer('Going by your time zone. ', 'Not there?', () => { showMore(true); (near.hidden ? town : near).focus({ preventScroll: true }); });
    } else if (spot?.town && visiting()) offer('', 'Make this my place', () => { settle(spot!); arrange(); say(hint, 'Saved on this device.'); });
    else say(hint, '');
  }

  let reading = 0;
  let retry = 0;
  /** Finds out what the weather is where the card is about. `again` keeps the last word on show meanwhile. */
  async function read(again = false) {
    const turn = ++reading;
    clearTimeout(retry);
    if (!again) { forecast = null; failed = false; }
    draw();
    try {
      const result = await forecastFor(shown());
      if (turn !== reading) return;
      forecast = result;
      failed = false;
      readAt = Date.now();
    } catch {
      if (turn !== reading) return;
      if (!forecast || Date.now() - readAt > STALE) { forecast = null; failed = true; }
      retry = window.setTimeout(() => { if (!document.hidden) void read(true); }, 60_000);
    }
    draw();
    // Anything being typed is left alone.
    if (!again || failed || !hint.textContent) explain();
  }

  function settle(at: Spot) {
    here = at;
    known = chosen = true;
    lookedAt = 0;
    store('earth-here', JSON.stringify(at));
  }

  function showMore(open: boolean) {
    more = open;
    if (!open) { found.replaceChildren(); town.value = ''; }
    arrange();
    explain();
  }

  /** Sends the globe somewhere, and turns the card to the weather there. */
  function go(at: Spot) {
    spot = at;
    more = world = tucked = false;
    found.replaceChildren();
    town.value = '';
    arrange();
    say(hint, '');
    onGo();
    void read();
  }

  /** Back to the weather where the visitor is, with the globe let go. */
  function close() {
    if (!spot) return;
    spot = null;
    more = false;
    found.replaceChildren();
    arrange();
    void read();
  }

  function turnTo(side: 'world' | 'card') {
    world = side === 'world';
    store('earth-view', side);
    if (spot) { close(); onGo(); } else showMore(false);
    // The button that was pressed is gone, so the keyboard goes to the one in its place.
    (world ? mineButton : worldButton).focus({ preventScroll: true });
  }

  function fold(away: boolean) {
    tucked = away;
    store('earth-tucked', away ? '1' : '');
    arrange();
    (away ? tab : tuck).focus({ preventScroll: true });
  }

  worldButton.addEventListener('click', () => turnTo('world'));
  mineButton.addEventListener('click', () => turnTo('card'));
  moreButton.addEventListener('click', () => showMore(!more));
  tuck.addEventListener('click', () => fold(true));
  tab.addEventListener('click', () => fold(false));
  card.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !(more || visiting())) return;
    event.stopPropagation();
    if (more) { showMore(false); moreButton.focus({ preventScroll: true }); } else turnTo('card');
  });
  for (const [button, yes] of [[fahrenheitButton, true], [celsiusButton, false]] as const) {
    button.addEventListener('click', () => { fahrenheit = yes; store('earth-degrees', yes ? 'F' : 'C'); draw(); mark(); });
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

  arrange();
  draw();
  const refresh = () => { if (document.hidden || !known) return; void lookAround(); if (Date.now() - readAt > SOON) void read(true); };
  const settled = () => { known = true; void lookAround(); if (!spot) void read(); else draw(); };
  if (chosen) settled();
  else void townOf(zone).then(found => { if (found && !chosen) here = found; }, () => { /* The nearest stop will do. */ }).then(settled);
  setInterval(refresh, AGAIN);
  // And when they come back to it, as on a phone that has been in a pocket.
  document.addEventListener('visibilitychange', refresh);

  return {
    go,
    close,
    goToStop(stop: Stop) { go(asSpot(stop)); },
    async goToTown(id: number) { go(await townBy(id)); },
    /** Where the weather is being shown, if it is. */
    get spot() { return spot; },
    /** The name tag for it. */
    get tag() { return spot && forecast ? `${spot.name} ${degrees(forecast.temperature, fahrenheit)}°` : spot?.name ?? ''; },
    update(time: number) { if (Math.floor(time / 60_000) !== minute) tell(time); },
  };
}
