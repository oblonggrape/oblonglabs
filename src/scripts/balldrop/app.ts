// Runs the /balldrop/ page: picks the next stop, counts down, and tells the globe where to look.
// /earth/ is the same globe without any of the countdowns: see earth.ts for what it has instead.
import { watchVolcanoes } from './eruptions';
import { glance, usesFahrenheit } from './forecast';
import { heavens } from './heavens';
import { createEarth } from './earth';
import { createSound } from './sound';
import { createTalk, type Company } from './talk';
import { watchRivers } from './rivers';
import { watchStorms } from './storms';
import { towers, watchWeather, type Hour } from './weather';
import { stops, type Stop } from '../../data/balldrop';
import { createGlobe } from './globe';
import { prepareLetters, writeClay } from './letters';
import { localParts, momentOn, nextMoment, subsolarPoint, type Moment } from './time';

const DROP = 60_000;
// The show after the ball lands, and the shorter one after a preview.
const CELEBRATE = 75_000;
const PREVIEW = 10_000;
const PREVIEW_SHOW = 40_000;
// Ten minutes after its drop a place goes back to nature, until three hours before the next, or from noon if it is being watched.
const STAYS = 10 * 60_000;
const AHEAD = 3 * 3_600_000;
const WATCHED_AHEAD = 12 * 3_600_000;
// The party: every ball on the globe takes this long to come down, and then everything dances.
const PARTY_DROP = 8_000;
const PARTY = 32_000;
// The tune that plays as the ball lands: a file name in public/balldrop/, such as 'drop.mp3'.
const TUNE: string = '';

// Lake Placid, in the Adirondacks, gets a sky full of fireworks at midnight on New Year's: how many milliseconds
// the big show and then its last few stragglers go on for.
const PLACID = { lat: 44.2795, lon: -73.9799, spread: 0.055, at: Date.parse('2027-01-01T00:00:00-05:00'), show: 80_000, after: 170_000 };

const page = document.querySelector<HTMLElement>('[data-balldrop]')!;
const everyday = 'everyday' in page.dataset;
const find = <T extends HTMLElement>(name: string) => page.querySelector<T>(`[data-${name}]`)!;
const canvas = find<HTMLCanvasElement>('canvas');
const panel = find('panel');
const eyebrow = find('eyebrow');
const title = find('title');
const subtitle = find('subtitle');
const countdown = find('countdown');
const local = find('local');
const also = find('also');
const upcoming = find('upcoming');
const banner = find('banner');
const clayCountdown = find('clay-countdown');
const clayBanner = find('clay-banner');
const sign = find('sign');
const ten = find('ten');
const label = find('label');
const planetLabel = find('planet');
const memento = find<HTMLButtonElement>('memento');
const cloudCredit = find('clouds');
const cloudTime = find('cloud-time');
const follow = find<HTMLButtonElement>('follow');
const stay = find<HTMLButtonElement>('stay');
const when = find<HTMLSelectElement>('when');
const clockInput = find<HTMLInputElement>('clock');
const where = find<HTMLSelectElement>('where');
const preview = find<HTMLButtonElement>('preview');
const recenter = find<HTMLButtonElement>('recenter');
const days = find<HTMLSelectElement>('days');
const dayInput = find<HTMLInputElement>('day');
const toggle = find<HTMLButtonElement>('toggle');
const settings = find('settings');
const share = find<HTMLButtonElement>('share');
const mute = find<HTMLButtonElement>('mute');
const partyButton = find<HTMLButtonElement>('party');
const rewatch = find<HTMLButtonElement>('rewatch');
const nameInput = find<HTMLInputElement>('name');

// `?now=2026-12-31T23:59:30-05:00` rehearses any moment.
const rehearsal = Date.parse(new URLSearchParams(location.search).get('now') ?? '');
const skew = Number.isNaN(rehearsal) ? 0 : rehearsal - Date.now();
const clock = () => Date.now() + skew;

let mode: 'follow' | 'stay' = 'follow';
let moment: Moment = 'midnight';
// Empty means the next time it comes round; otherwise one date, as in 2026-12-31.
let day = '';
let chosen: Stop = stops[0]!;
let favoured: Stop | null = null;
let previewStarted = 0;
// Set while a preview is a second look at the New Year of one place, and how many of those there have been.
let rewatching: Stop | null = null;
let watched = 0;
let partyStarted = 0;
// Whoever the greeting is for, and until when it is being shown to them as they type. It never leaves this browser.
let who = '';
let nameShown = 0;
const times = new Map<string, number | null>();
// The drop each place is nearest to: the next one, or the last if that was within `STAYS`.
const rounds = new Map<string, number | null>();
const newYears = new Map<string, number>();
const newYear = (stop: Stop) => {
  if (!newYears.has(stop.id)) newYears.set(stop.id, momentOn('2026-12-31', stop, 'midnight')!);
  return newYears.get(stop.id)!;
};
function round(stop: Stop, now: number) {
  let time = rounds.get(stop.id);
  if (time === undefined || (!day && time !== null && now > time + STAYS)) {
    time = day ? momentOn(day, stop, moment) : nextMoment(now - STAYS, stop, moment);
    rounds.set(stop.id, time);
  }
  return time;
}
/** Whether a place has its ball out, or is back to nature. */
function isOut(stop: Stop, now: number, ahead = AHEAD) {
  const time = round(stop, now);
  return time !== null && now <= time + STAYS && time - now < ahead;
}
const DAY = 86_400_000;
/** Whether New Year's is over where the visitor is, by their own clock. It is until the day before the next one. */
function isOver(now: number) {
  const year = new Date(now).getFullYear();
  return now - new Date(year, 0, 1).getTime() > STAYS && new Date(year + 1, 0, 1).getTime() - now > DAY;
}
/** The stop that had its New Year when the visitor did, or the last one before them. */
const home = (() => {
  const began = new Date(2027, 0, 1).getTime();
  return [...stops].sort((a, b) => Math.max(0, newYear(b) - began) - Math.max(0, newYear(a) - began) || Math.abs(newYear(a) - began) - Math.abs(newYear(b) - began))
    .find(stop => newYear(stop) <= began) ?? stops[0]!;
})();
/** The New Year to watch again: the one in view if it has been, or else the latest. */
function lastNewYear(now: number) {
  const been = (stop: Stop) => newYear(stop) + CELEBRATE < now;
  if (mode === 'stay' && been(chosen)) return chosen;
  if (isOver(now) && been(home)) return home;
  return stops.filter(been).sort((a, b) => newYear(b) - newYear(a))[0] ?? null;
}

for (const stop of [...stops].sort((a, b) => a.name.localeCompare(b.name))) where.add(new Option(`${stop.name}, ${stop.region}`, stop.id));

function choose(stop: Stop) {
  if (earth) { earth.goToStop(stop); return; }
  petting = false;
  mode = 'stay';
  chosen = stop;
  previewStarted = 0;
  endParty();
  globe?.recenter();
  update();
}

function endParty() {
  if (!partyStarted) return;
  partyStarted = 0;
  globe?.setParty(false);
  globe?.recenter();
  partyButton.setAttribute('aria-pressed', 'false');
  partyButton.textContent = 'Party';
}

const sound = 'AudioContext' in window ? createSound(page.dataset.base!, showSound) : null;
function showSound() {
  say(mute, sound?.on ? 'Mute' : 'Unmute');
}
let globe: ReturnType<typeof createGlobe> | null = null;
// Whoever of the tiny friends the visitor is with.
let visiting: Company | null = null;
// Or keeping up with the cats, after petting one.
let petting = false;
const talk = createTalk(page, () => globe, friend => {
  if (friend) { petting = false; earth?.close(); if (!friend.on) globe?.recenter(); }
  visiting = friend;
});
const earth = everyday ? createEarth(page, clock, home, () => {
  if (talk.talking) talk.close();
  petting = false;
  globe?.recenter();
  recenter.hidden = true;
}) : null;
const dropDay = page.querySelector<HTMLElement>('[data-drop-day]');

try {
  globe = createGlobe({ canvas, base: page.dataset.base!, stops, onOldSnow: () => { find('ice').innerHTML = '<a href="https://worldview.earthdata.nasa.gov/">NASA</a>, this week'; }, onPick: choose, onDrag: () => { recenter.hidden = false; }, onVisit: () => { petting = false; recenter.hidden = false; earth?.close(); }, onFriend: index => { if (!partyStarted && !previewStarted) talk.open(index); }, onCat: () => {
    if (!page.classList.contains('exploring') || partyStarted || previewStarted || petting) return;
    if (talk.talking) talk.close();
    earth?.close();
    petting = true;
    globe?.recenter();
  } });
} catch {
  find('problem').textContent = 'This browser cannot draw the 3D globe, but the countdown still works.';
}

/** Whoever turns up after their midnight sees it happen first, once. */
let caughtUp = false;
function catchUp() {
  if (caughtUp || everyday) return;
  caughtUp = true;
  const now = clock();
  if (now < newYear(home) + CELEBRATE || now > newYear(home) + 31 * DAY || day || moment !== 'midnight' || partyStarted || previewStarted) return;
  try {
    if (localStorage.getItem('balldrop-seen') === '2027') return;
    localStorage.setItem('balldrop-seen', '2027');
  } catch { /* Then it plays every time. */ }
  replay(home);
}

/** Real clouds, storms, volcanoes and rivers. Looked at again every hour. Only the clouds are made up if there is no word. */
function lookOutside() {
  // Not over the countdowns.
  const storms = (hours: Hour[]) => everyday ? watchStorms(hours.length ? towers([hours[hours.length - 1]!.cover], 24).map(({ path }) => path[0]!) : [], async places => (await glance(places)).map(({ code }) => code))
    .then(found => globe?.setStorms(found)) : undefined;
  let latest = 0;
  const look = () => watchWeather(hours => {
    globe?.setWeather(hours);
    // They come in twice, and the last hour is the same both times.
    const { time } = hours[hours.length - 1]!;
    if (time !== latest) { latest = time; void storms(hours); }
    say(cloudTime, new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(hours[hours.length - 1]!.time));
    cloudCredit.hidden = false;
  }).catch(() => { if (cloudCredit.hidden) globe?.setWeather(null); if (!latest) void storms([]); });
  const smoke = () => watchVolcanoes().then(list => { globe?.setEruptions(list); find('smoke').hidden = false; }, () => { /* They all sleep. */ });
  const flow = () => watchRivers().then(levels => { globe?.setRivers(levels); find('flow').hidden = !levels.length; }, () => { /* They keep to their usual banks. */ });
  const all = () => { void look(); void smoke(); void flow(); };
  all();
  setInterval(() => { if (!document.hidden) all(); }, 3_600_000);
}

/** Brings the globe in, and has another go if the connection drops on the way. The canvas stays hidden until it is all there. */
async function bringIn(goes = 3) {
  try { await globe!.load(); } catch {
    if (goes > 1) { setTimeout(() => void bringIn(goes - 1), 3000); return; }
    find('problem').textContent = 'The globe did not load. Reload the page to try again.';
    return;
  }
  canvas.classList.add('ready');
  catchUp();
}

const formats = new Map<string, Intl.DateTimeFormat>();
function zoneTime(time: number, zone: string) {
  const format = formats.get(zone) ?? new Intl.DateTimeFormat('en-US', { timeZone: zone, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  formats.set(zone, format);
  return format.format(time);
}

const span = (ms: number) => {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const away = seconds >= 172_800 ? Math.floor(seconds / 86_400) : 0;
  const clockFace = [Math.floor(seconds / 3600) - away * 24, Math.floor(seconds / 60) % 60, seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
  return away ? `${away}d ${clockFace}` : clockFace;
};
const rough = (ms: number) => {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  if (minutes >= 2880) return `${Math.round(minutes / 1440)} days`;
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`;
};

function headline(stop: Stop, time: number) {
  if (moment === 'midnight') {
    const there = localParts(time, stop.zone);
    return there.month === 1 && there.day === 1 ? `Happy New Year, ${who || stop.name}!` : `Midnight in ${stop.name}`;
  }
  const names: Record<string, string> = { noon: 'Noon', sunrise: 'Sunrise', sunset: 'Sunset' };
  return `${names[moment] ?? 'It’s time'} in ${stop.name}`;
}

/** Sets text only when it changes, so screen readers and the pointer are left alone otherwise. */
const say = (element: HTMLElement, text: string) => { if (element.textContent !== text) element.textContent = text; };

// Until the clay letters have loaded, and where they can't, the page shows plain ones.
prepareLetters(page, page.dataset.base!).then(() => page.classList.add('lettered'), () => { /* Plain letters stay. */ });

/** Whether 2027's first day has begun at each stop, looked up once a second. */
let arrived: boolean[] = [];
let arrivedAt = 0;
function arrivals(now: number) {
  if (Math.floor(now / 1000) !== arrivedAt) {
    arrivedAt = Math.floor(now / 1000);
    arrived = stops.map(stop => { const there = localParts(now, stop.zone); return there.year === 2027 && there.month === 1 && there.day === 1; });
  }
  return arrived;
}

let shownAlso = '';
let lastFirework = 0;
// How much of a fireworks show is on, from 0 to 1, for the sound of it.
let cheer = 0;
let nextEcho = 0;
let lastPlacid = 0;
let played = '';
const tune = TUNE ? new Audio(`${page.dataset.base}${TUNE}`) : null;
function playTune() {
  if (!tune) return;
  tune.currentTime = 0;
  void tune.play().catch(() => { /* The browser may still be refusing sound. */ });
}

/** Every ball on the globe at once, whatever the time is. */
function partyOn() {
  const since = performance.now() - partyStarted;
  const left = PARTY_DROP - since;
  cheer = left <= 0 && since < PARTY - 3000 ? 0.7 : 0;
  const landed = left <= 0;
  say(eyebrow, 'Party');
  say(title, 'Everywhere at once');
  say(subtitle, `${stops.length} drops, all together`);
  say(countdown, span(left));
  say(local, landed ? 'Tap anything to squish it.' : 'Every ball on the globe is coming down.');
  say(upcoming, '');
  // The words make way for the dancing after a while.
  const news = landed && left > -9000 ? `Happy New Year, ${who || 'everyone'}!` : '';
  say(banner, news);
  writeClay(clayBanner, news);
  writeClay(clayCountdown, countdown.textContent ?? '', true);
  clayCountdown.classList.remove('long');
  sign.hidden = !news;
  const last = Math.ceil(left / 1000);
  writeClay(ten, last >= 1 && last <= 10 ? String(last) : '');
  also.parentElement!.hidden = true;
  shownAlso = 'party';
  if (!globe) return;
  const sun = subsolarPoint(clock());
  globe.setSun(sun.lat, sun.lon);
  globe.setDrops(stops.map(() => ({ progress: Math.min(1, since / PARTY_DROP), arrived: landed, out: true })));
  globe.litter(shown(), 0, 1, 0, 0);
  rewatch.hidden = true;
  globe.drop(null, 0);
  // Swaying while the balls come down, and all out once they land.
  globe.setParty(true, landed ? Math.min(1, (PARTY - since) / 1500) : 0.25);
  if (landed && performance.now() - lastFirework > 210) {
    lastFirework = performance.now();
    globe.celebrate(panel.getBoundingClientRect());
  }
}

function update() {
  if (partyStarted && performance.now() - partyStarted > PARTY) endParty();
  if (partyStarted) { partyOn(); return; }
  const now = clock();
  for (const stop of stops) {
    const time = times.get(stop.id);
    if (day) { if (time === undefined) times.set(stop.id, momentOn(day, stop, moment)); }
    else if (time === undefined || (time !== null && now > time + CELEBRATE)) times.set(stop.id, nextMoment(now - CELEBRATE, stop, moment));
  }
  const queue = stops.filter(stop => { const time = times.get(stop.id); return time != null && now <= time + CELEBRATE; })
    .sort((a, b) => times.get(a.id)! - times.get(b.id)!);
  const together = (stop: Stop) => queue.filter(other => Math.abs(times.get(other.id)! - times.get(stop.id)!) < 1000);

  let featured = chosen;
  if (mode === 'follow' && queue.length) {
    const group = together(queue[0]!);
    featured = favoured && group.includes(favoured) ? favoured : group[0]!;
  }
  // At /earth/ there are no poles or balls, and the world is there to wander round.
  const exploring = everyday;
  if (exploring) {
    featured = home;
    earth?.update(now);
    // The way to the drop is out on the day of it, until it is over where the visitor is. Otherwise it is in the settings.
    if (dropDay) dropDay.hidden = isOver(now);
  }
  page.classList.toggle('exploring', exploring);
  const again = previewStarted ? rewatching : null;
  if (again) featured = again;
  const time = again ? newYear(again) : exploring ? null : times.get(featured.id) ?? null;
  // A chosen day can already be over.
  const gone = !previewStarted && time !== null && now > time + CELEBRATE;

  const show = again || !previewStarted ? CELEBRATE : PREVIEW_SHOW;
  let remaining = time === null ? Infinity : time - now;
  let length = DROP;
  if (previewStarted) {
    remaining = previewStarted + PREVIEW - performance.now();
    length = PREVIEW;
    if (remaining < -show) { previewStarted = 0; rewatching = null; }
  }
  const progress = Math.min(1, Math.max(0, 1 - remaining / length));
  const landed = remaining <= 0 && !gone;
  const dropping = remaining <= length && !gone;

  say(eyebrow, again ? 'Once more' : previewStarted ? 'Preview' : gone ? 'Already dropped' : landed ? 'Just dropped' : dropping ? 'Dropping now' : mode === 'follow' ? 'Next drop' : 'Staying in');
  say(title, exploring ? 'Explore the Earth' : featured.name);
  say(subtitle, `${featured.region} · ${featured.object}`);
  say(countdown, time === null || gone ? '—' : span(remaining));
  say(local, exploring ? 'Drag to travel. Tap anything.'
    : time === null ? `No ${moment} here ${day ? 'that day' : 'for the next two days'}.`
    : again ? `It was ${zoneTime(time, featured.zone)} there`
    : gone ? `It dropped ${zoneTime(time, featured.zone)} there. Pick another day.`
    : day && !previewStarted ? `Drops ${zoneTime(time, featured.zone)} there`
    : `${zoneTime(previewStarted ? time : now, featured.zone)} there${previewStarted ? ' at the real drop' : ''}`);
  const greeting = Boolean(who) && performance.now() < nameShown;
  const news = landed && time !== null ? headline(featured, time) : greeting ? `Happy New Year, ${who}!` : '';
  say(banner, news);
  writeClay(clayBanner, news);
  writeClay(clayCountdown, countdown.textContent ?? '', true);
  // A day count needs more room.
  clayCountdown.classList.toggle('long', (countdown.textContent ?? '').length > 8);
  const landing = time === null ? null : localParts(time, featured.zone);
  sign.hidden = !landed || !news || moment !== 'midnight' || landing?.year !== 2027 || landing.month !== 1 || landing.day !== 1;
  // The last ten seconds, big.
  const last = Math.ceil(remaining / 1000);
  writeClay(ten, dropping && last >= 1 && last <= 10 ? String(last) : '');

  const out = !exploring && (Boolean(previewStarted || day) || mode === 'follow' || isOut(featured, now, WATCHED_AHEAD));
  label.classList.toggle('away', !out);
  rewatch.hidden = exploring || (dropping && !gone && !again) || !lastNewYear(now);
  say(rewatch, again ? 'Skip' : 'Rewatch');

  // Other stops dropping at the same instant.
  const others = time === null || again || !out ? [] : together(featured).filter(stop => stop !== featured);
  const key = others.map(stop => stop.id).join();
  if (key !== shownAlso) {
    shownAlso = key;
    also.replaceChildren(...others.map(stop => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = stop.name;
      button.addEventListener('click', () => { if (mode === 'follow') { favoured = stop; globe?.recenter(); update(); } else choose(stop); });
      return button;
    }));
    also.parentElement!.hidden = !others.length;
  }

  const later: string[] = [];
  let previous = time ?? now;
  for (const stop of queue) {
    const next = times.get(stop.id)!;
    if (next - previous < 1000) continue;
    previous = next;
    later.push(`${stop.name} in ${rough(next - now)}`);
    if (later.length === 3) break;
  }
  say(upcoming, exploring ? '' : later.join('  ·  '));

  follow.setAttribute('aria-pressed', String(mode === 'follow'));
  stay.setAttribute('aria-pressed', String(mode === 'stay'));
  where.value = featured.id;

  if (!globe) return;
  const sun = subsolarPoint(now);
  globe.setSun(sun.lat, sun.lon);
  const isNew = arrivals(now);
  globe.setDrops(stops.map((stop, i) => {
    // The big sign over the page stands in for the featured stop's own.
    if (stop === featured) return { progress, arrived: isNew[i]! && sign.hidden && !again, out };
    // Looking back, everyone who was there at the time comes out again, and then all who have had their New Year.
    if (again && newYear(stop) === time) return { progress, arrived: landed, out: true };
    if (again && isNew[i]) return { progress: 1, arrived: true, out: landed || isOut(stop, now) };
    const left = (times.get(stop.id) ?? Infinity) - now;
    // Where it is already 2027 the ball stays down, until its next drop.
    const waiting = moment === 'midnight' && isNew[i] ? 1 : 0;
    return { progress: left < DROP ? Math.min(1, 1 - left / DROP) : waiting, arrived: isNew[i]!, out: !exploring && isOut(stop, now) };
  }));
  globe.wander(exploring);
  // Close in for the drop, then slowly back to take in the whole show.
  const back = Math.min(1, Math.max(0, (-remaining - 5000) / (show * 0.45)));
  const cats = petting ? globe.cats() : null;
  if (visiting?.on) globe.join(visiting.index, talk.closeness);
  else if (visiting) globe.aim(visiting, talk.closeness);
  else if (cats) globe.aim(cats, 0.19);
  else if (earth?.spot) globe.aim(earth.spot, 0.62);
  else globe.aim(featured, exploring ? 1.5 : previewStarted || (!gone && remaining < 90_000) ? 0.34 + 0.5 * back * back * (3 - 2 * back) : 1.15);
  globe.drop(featured, progress);
  // The tune plays once, and only for the place in view.
  const arrival = landed && remaining > -CELEBRATE ? `${featured.id} ${previewStarted || time}` : '';
  if (arrival && arrival !== played) {
    played = arrival;
    // Whoever saw it live has no need of the replay.
    if (!previewStarted && newYear(featured) === time) try { localStorage.setItem('balldrop-seen', '2027'); } catch { /* Optional. */ }
    if (sound?.on) playTune();
  }
  const on = -remaining;
  const showing = landed && on < show;
  cheer = showing && on < show - 5000 ? 1 : 0;
  if (showing) {
    // A big opening, then waves that build and ease off, and everything at once to finish.
    const wave = on < 8000 || (on > show - 14_000 && on < show - 3000) ? 1 : 0.5 - 0.5 * Math.cos(on / 1000 * Math.PI * 2 / 11);
    if (performance.now() - lastFirework > 520 - 370 * wave) {
      lastFirework = performance.now();
      globe.firework();
      globe.light(featured.lat, featured.lon, 0.07 + 0.13 * back);
      // Everywhere else that has just landed joins in.
      if (!previewStarted && others.length) globe.firework(others[Math.floor(Math.random() * others.length)]);
      // The second time round it builds, with more and more places joining in.
      if (again) for (let n = Math.floor(on / 20_000); n >= 0; n--) globe.celebrate(panel.getBoundingClientRect(), stops.filter((_stop, i) => isNew[i]));
    }
  }
  // The party piles up round the pole, higher each time it is watched again, and everything starts to sway.
  const left = Math.min(1, (show - on) / 4000);
  globe.litter(featured, showing ? on : 0, show * 0.75, again ? Math.min(1, 0.4 + 0.2 * watched) : 0.3, left);
  globe.sway(again && showing ? Math.min(1, Math.max(0, (on - 8000) / 35_000)) * 0.8 * left : 0);
  // Nothing is drawn while the page is out of sight, so none pile up for later.
  if (document.hidden) return;
  // Now and then one or two more go up somewhere that has had its midnight.
  if (performance.now() > nextEcho) {
    if (nextEcho) {
      const celebrated = exploring ? [] : stops.filter((stop, i) => isNew[i] && isOut(stop, now));
      if (celebrated.length) for (let n = Math.random() < 0.4 ? 2 : 1; n > 0; n--) globe.celebrate(panel.getBoundingClientRect(), celebrated);
    }
    nextEcho = performance.now() + 4000 + Math.random() * 5000;
  }
  const since = now - PLACID.at;
  if (!exploring && since >= 0 && since < PLACID.after && performance.now() - lastPlacid > (since < PLACID.show ? 85 : 450)) {
    lastPlacid = performance.now();
    globe.light(PLACID.lat, PLACID.lon, PLACID.spread);
  }
}

/** The featured stop as of the latest update, for the floating label. */
const shown = () => stops.find(stop => stop.id === where.value)!;

let skyAt = 0;
/** Works the sky out afresh now and then, and measures what is laid over it. */
function lookUp() {
  if (!globe || performance.now() - skyAt < 500) return;
  skyAt = performance.now();
  const box = canvas.getBoundingClientRect();
  // The big 2027 as well, so that it never hides one.
  const over = [page.querySelector<HTMLElement>('header')!, panel, sign].filter(part => part.offsetWidth).map(part => {
    const { left, top, right, bottom } = part.getBoundingClientRect();
    return [(left - box.left) / box.width, (top - box.top) / box.height, (right - box.left) / box.width, (bottom - box.top) / box.height] as const;
  });
  globe.setSky(heavens(clock()), over);
}

/** In miles or kilometres, by where they are, rounded as you would say it. */
function howFar(kilometres: number) {
  const miles = usesFahrenheit(navigator.language);
  const far = miles ? kilometres * 0.621371 : kilometres;
  const [value, word] = far >= 1e9 ? [(far / 1e9).toFixed(2), ' billion'] : far >= 1e6 ? [Math.round(far / 1e6).toLocaleString(), ' million'] : [(Math.round(far / 100) * 100).toLocaleString(), ''];
  return `${value}${word} ${miles ? 'miles' : 'km'}`;
}

function frame() {
  if (globe) {
    lookUp();
    const narrow = window.innerWidth <= 720;
    globe.render(narrow ? panel.offsetHeight : 0);
    page.style.setProperty('--panel', `${narrow ? panel.offsetHeight : 0}px`);
    page.classList.toggle('bright', globe.bright);
    const stop = shown();
    const at = globe.away ? null : earth ? earth.spot && !visiting && !petting ? globe.placeAt(earth.spot) : null : globe.labelAt(stop);
    label.hidden = !at || Boolean(banner.textContent) || Boolean(partyStarted) || (!earth && label.classList.contains('away'));
    if (at) {
      say(label, earth ? earth.tag : stop.name);
      label.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -100%)`;
    }
    // Once it is over: a tiny sign where the visitor had theirs. Tap it to see it again.
    const spot = !everyday && !globe.away && !partyStarted && !previewStarted && isOver(clock()) ? globe.spotAt(home) : null;
    memento.hidden = !spot;
    if (spot) memento.style.transform = `translate(${spot.x}px, ${spot.y}px) translate(-50%, -100%)`;
    // Nobody goes on talking to somebody who has flown off.
    if (visiting && globe.at !== (visiting.on ?? null)) talk.close();
    talk.update(page.classList.contains('exploring') && !partyStarted && (!globe.away || globe.arrived));
    say(recenter, globe.away ? 'Back to Earth' : 'Recenter');
    const planet = globe.named();
    planetLabel.hidden = !planet;
    if (planet) {
      say(planetLabel, planet.far ? `${planet.name} · ${howFar(planet.far)} away` : planet.name);
      planetLabel.style.transform = `translate(${planet.x}px, ${Math.max(planet.y, 40)}px) translate(-50%, -100%)`;
    }
  }
  update();
  requestAnimationFrame(frame);
}

follow.addEventListener('click', () => { petting = false; mode = 'follow'; favoured = null; previewStarted = 0; endParty(); globe?.recenter(); update(); });
stay.addEventListener('click', () => choose(shown()));
where.addEventListener('change', () => choose(stops.find(stop => stop.id === where.value)!));
function setMoment() {
  clockInput.hidden = when.value !== 'clock';
  const next = (when.value === 'clock' ? clockInput.value : when.value) as Moment;
  if (!next) return;
  moment = next;
  previewStarted = 0;
  endParty();
  times.clear();
  rounds.clear();
  update();
}
when.addEventListener('change', setMoment);
clockInput.addEventListener('change', setMoment);
function setDay() {
  dayInput.hidden = days.value !== 'pick';
  if (!dayInput.hidden && !dayInput.value) {
    const today = new Date(clock());
    dayInput.value = [today.getFullYear(), today.getMonth() + 1, today.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  }
  day = dayInput.hidden ? '' : dayInput.value;
  previewStarted = 0;
  endParty();
  times.clear();
  rounds.clear();
  update();
}
days.addEventListener('change', setDay);
dayInput.addEventListener('change', setDay);

// Settings start open on a wide screen and folded away on a phone.
function showSettings(open: boolean) {
  settings.hidden = !open;
  toggle.setAttribute('aria-expanded', String(open));
  page.classList.toggle('folded', everyday || !open);
}
toggle.addEventListener('click', () => showSettings(settings.hidden));
showSettings(!everyday && window.innerWidth > 720);
if (everyday) {
  // There it is a little menu in the corner, which goes away again.
  document.addEventListener('pointerdown', event => { if (!settings.hidden && !(event.target as Element).closest('.corner')) showSettings(false); });
}
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  if (everyday && !settings.hidden) { showSettings(false); toggle.focus(); } else if (globe?.away) globe.recenter();
});

// A link that opens on this place, and on the day and time if they are not the usual ones.
share.addEventListener('click', async () => {
  const stop = shown();
  const url = new URL(location.pathname, location.origin);
  // Where the visitor is never goes into a link.
  const at = earth?.spot;
  if (at?.town) url.searchParams.set('town', String(at.town));
  else if (at?.stop || !earth) url.searchParams.set('place', at?.stop ?? stop.id);
  if (moment !== 'midnight') url.searchParams.set('at', moment);
  if (day) url.searchParams.set('day', day);
  try {
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) await navigator.share({ title: [page.querySelector('h1')!.textContent, earth ? at?.town || at?.stop ? at.name : '' : stop.name].filter(Boolean).join(': '), url: url.href });
    else {
      await navigator.clipboard.writeText(url.href);
      share.textContent = 'Link copied';
      setTimeout(() => { share.textContent = 'Share'; }, 2500);
    }
  } catch (error) {
    // Closing the share sheet is not a failure.
    if ((error as Error).name !== 'AbortError') find('problem').textContent = `Copy this link: ${url.href}`;
  }
});

// The music starts with the first tap or key anywhere, which is the soonest a browser allows, unless it was muted before.
mute.hidden = !sound;
if (sound) {
  try { if (localStorage.getItem('balldrop-muted')) sound.mute(true); } catch { /* Storage may be blocked. */ }
  const wake = (event: Event) => { if (!mute.contains(event.target as Node)) sound.wake(); };
  for (const touch of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(touch, wake, { capture: true, passive: true });
  mute.addEventListener('click', () => {
    const quiet = sound.on;
    sound.mute(quiet);
    if (quiet) tune?.pause();
    try { if (quiet) localStorage.setItem('balldrop-muted', '1'); else localStorage.removeItem('balldrop-muted'); } catch { /* Remembering it is optional. */ }
  });
  setInterval(() => sound.update(globe?.near(PLACID.lat, PLACID.lon) ?? 0, cheer), 250);
  showSound();
}
function setName(typed: string) {
  const name = [...typed.replace(/\s+/g, ' ').trim()].slice(0, 16).join('');
  who = name.charAt(0).toUpperCase() + name.slice(1);
}
let typing = 0;
nameInput.addEventListener('input', () => {
  clearTimeout(typing);
  // Once they pause, so it isn't read out letter by letter.
  typing = window.setTimeout(() => {
    setName(nameInput.value);
    nameShown = performance.now() + 5000;
    try { if (who) localStorage.setItem('balldrop-name', who); else localStorage.removeItem('balldrop-name'); } catch { /* Remembering it is optional. */ }
    update();
  }, 350);
});
try { nameInput.value = localStorage.getItem('balldrop-name') ?? ''; } catch { /* Storage may be blocked. */ }
setName(nameInput.value);
partyButton.addEventListener('click', () => {
  if (talk.talking) talk.close();
  petting = false;
  if (partyStarted) endParty();
  else {
    previewStarted = 0;
    partyStarted = performance.now();
    globe?.recenter();
    partyButton.setAttribute('aria-pressed', 'true');
    partyButton.textContent = 'Stop party';
  }
  update();
});
function replay(stop: Stop | null) {
  if (talk.talking) talk.close();
  petting = false;
  endParty();
  rewatching = stop;
  previewStarted = performance.now();
  globe?.recenter();
  update();
}
preview.addEventListener('click', () => replay(null));
rewatch.addEventListener('click', () => {
  if (rewatching && previewStarted) { previewStarted = 0; rewatching = null; globe?.recenter(); update(); return; }
  watched++;
  replay(lastNewYear(clock()));
});
memento.addEventListener('click', () => { watched++; replay(home); });
recenter.addEventListener('click', () => { petting = false; globe?.recenter(); recenter.hidden = true; });
page.addEventListener('click', () => { recenter.hidden = !globe?.free && !petting; });

// A shared link picks up where it was sent from.
const link = new URLSearchParams(location.search);
const sentTime = link.get('at') ?? '';
if (/^(sunrise|noon|sunset)$/.test(sentTime)) { when.value = sentTime; setMoment(); }
else if (/^([01]\d|2[0-3]):[0-5]\d$/.test(sentTime)) { when.value = 'clock'; clockInput.value = sentTime; setMoment(); }
const sentDay = link.get('day') ?? '';
if (/^\d{4}-\d{2}-\d{2}$/.test(sentDay)) { days.value = 'pick'; dayInput.value = sentDay; setDay(); }
const sentPlace = stops.find(stop => stop.id === link.get('place'));
if (sentPlace) choose(sentPlace);
const sentTown = Number(link.get('town'));
if (earth && Number.isSafeInteger(sentTown) && sentTown > 0) earth.goToTown(sentTown).catch(() => { /* Then it opens on the whole Earth. */ });

if (globe) { lookOutside(); void bringIn(); }
update();
requestAnimationFrame(frame);
// Keeps the countdown right when the tab is in the background and animation pauses.
setInterval(update, 1000);
