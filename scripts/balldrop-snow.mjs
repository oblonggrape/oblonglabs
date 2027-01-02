// Maps the snow and ice lying on the world today, for the clay globe to wear.
// Usage: node scripts/balldrop-snow.mjs
//
// Where it lies, north of the equator: the daily chart drawn at the U.S. National Ice Center (IMS), in 4 km squares.
// How deep it is, and everything south of the equator: the latest run of NOAA's weather model (GFS), in half degrees.
// Nothing is written unless both came through whole, so the page keeps the last good map.
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import sharp from 'sharp';

const folder = fileURLToPath(new URL('../public/balldrop/', import.meta.url));
const CHARTS = 'https://noaadata.apps.nsidc.org/NOAA/G02156/4km';
const MODEL = 'https://thredds.ucar.edu/thredds/dodsC/grib/NCEP/GFS/Global_0p5deg/Best';
const W = 2048;
const H = 1024;
const RAD = Math.PI / 180;
/** As deep as the map can say, in metres. The page decodes depths with the same number (src/scripts/balldrop/clay.ts). */
const DEEPEST = 2;

const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const smooth = (from, to, v) => { const t = clamp((v - from) / (to - from)); return t * t * (3 - 2 * t); };

async function get(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const reply = await fetch(url, { signal: AbortSignal.timeout(45_000) });
      if (!reply.ok) throw new Error(`${reply.status} from ${url}`);
      return Buffer.from(await reply.arrayBuffer());
    } catch (error) {
      if (attempt === 3) throw error;
      await new Promise(done => setTimeout(done, 1500 * attempt));
    }
  }
}

// ---- The chart -------------------------------------------------------------------------------------

const CELLS = 6144;
const [WATER, LAND, ICE, SNOW] = [1, 2, 3, 4];

/** The newest chart of the last week: a digit for every square, from the lower left corner. */
async function chart() {
  for (let back = 0; back < 7; back++) {
    const day = new Date(Date.now() - back * 86_400_000);
    const year = day.getUTCFullYear();
    const number = String(Math.floor((Date.UTC(year, day.getUTCMonth(), day.getUTCDate()) - Date.UTC(year, 0, 1)) / 86_400_000) + 1).padStart(3, '0');
    const reply = await fetch(`${CHARTS}/${year}/ims${year}${number}_00UTC_4km_v1.3.asc.gz`, { signal: AbortSignal.timeout(45_000) }).catch(() => null);
    if (!reply?.ok) continue;
    const rows = gunzipSync(Buffer.from(await reply.arrayBuffer())).toString('latin1').split('\n').map(row => row.trim()).filter(row => row.length === CELLS && /^[0-4]+$/.test(row));
    if (rows.length !== CELLS) throw new Error(`Chart ${year}-${number} has ${rows.length} rows`);
    const cells = new Uint8Array(CELLS * CELLS);
    rows.forEach((row, y) => { for (let x = 0; x < CELLS; x++) cells[y * CELLS + x] = row.charCodeAt(x) - 48; });
    return { cells, date: day.toISOString().slice(0, 10) };
  }
  throw new Error('No snow chart in the last week');
}

// The chart is laid flat from above the pole: a polar stereographic map, true at 60 degrees north, with 80 west straight down.
const [A, FLAT] = [6378137, 1 / 291.505347349177];
const E = Math.sqrt(2 * FLAT - FLAT * FLAT);
const t = lat => Math.tan(Math.PI / 4 - lat / 2) / ((1 - E * Math.sin(lat)) / (1 + E * Math.sin(lat))) ** (E / 2);
const TRUE = 60 * RAD;
const STRETCH = A * Math.cos(TRUE) / Math.sqrt(1 - (E * Math.sin(TRUE)) ** 2) / t(TRUE);
/** The square of the chart a place is in. */
function square(lat, lon) {
  const from = STRETCH * t(lat * RAD);
  const turn = (lon + 80) * RAD;
  const x = Math.floor(from * Math.sin(turn) / 4000 + CELLS / 2);
  const y = Math.floor(-from * Math.cos(turn) / 4000 + CELLS / 2);
  return x < 0 || y < 0 || x >= CELLS || y >= CELLS ? -1 : y * CELLS + x;
}

// ---- The model -------------------------------------------------------------------------------------

/** The numbers in one named part of an OPeNDAP text reply. */
const numbersIn = (text, name) => [...text.slice(text.lastIndexOf(`\n${name}[`) + 1).split('\n\n')[0].split('\n').slice(1).join('\n').replace(/^(\[\d+\])+,/gm, '').matchAll(/-?[\d.]+(?:E[-+]?\d+)?|NaN/gi)].map(([n]) => Number(n));

/** Snow depth in metres and the share of sea under ice, in rows from the north pole, from 0 to 360 degrees east. */
async function model() {
  const about = (await get(`${MODEL}.dds`)).toString();
  const clockOf = name => about.match(new RegExp(`Float32 ${name}\\[(\\w+) = `))?.[1];
  const read = async name => {
    const clock = clockOf(name);
    if (!clock) throw new Error(`The model has no ${name}`);
    const facts = (await get(`${MODEL}.das`)).toString();
    const since = Date.parse(facts.match(new RegExp(`\\n    ${clock} \\{[^}]*units "Hour since ([^"]+)"`))?.[1] ?? '');
    const count = Number(about.match(new RegExp(`${clock}\\[${clock} = (\\d+)\\]`))?.[1]);
    const hours = numbersIn((await get(`${MODEL}.ascii?${clock}`)).toString(), clock);
    if (!Number.isFinite(since) || hours.length !== count) throw new Error(`The model's clock for ${name} makes no sense`);
    const now = (Date.now() - since) / 3_600_000;
    const at = hours.reduce((best, hour, i) => Math.abs(hour - now) < Math.abs(hours[best] - now) ? i : best, 0);
    const grid = numbersIn((await get(`${MODEL}.ascii?${name}%5B${at}%5D%5B0:360%5D%5B0:719%5D`)).toString(), `${name}.${name}`);
    if (grid.length !== 361 * 720) throw new Error(`${name} has ${grid.length} numbers`);
    return Float32Array.from(grid, n => n > 0 && n < 100 ? n : 0);
  };
  const [depth, ice] = await Promise.all([read('Snow_depth_surface'), read('Ice_cover_surface')]);
  return { depth, ice };
}
const inGrid = (grid, lat, lon) => {
  const [x, y] = [((lon + 360) % 360) * 2, clamp((90 - lat) * 2, 0, 359.999)];
  const [x0, y0] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [x - x0, y - y0];
  const at = (i, j) => grid[(y0 + j) * 720 + (x0 + i) % 720];
  return (at(0, 0) * (1 - fx) + at(1, 0) * fx) * (1 - fy) + (at(0, 1) * (1 - fx) + at(1, 1) * fx) * fy;
};

// ---- The map --------------------------------------------------------------------------------------

/** Rounds every edge off as a thumb would, over `r` spots. East meets west, and near the poles it reaches further along. */
function rounded(from, r) {
  let a = from;
  for (let pass = 0; pass < 2; pass++) {
    const wide = new Float32Array(a.length);
    for (let y = 0; y < H; y++) {
      const reach = Math.min(40, Math.round(r / Math.max(Math.cos((90 - (y + 0.5) * 180 / H) * RAD), 0.05)));
      let sum = 0;
      for (let x = -reach; x <= reach; x++) sum += a[y * W + (x + W) % W];
      for (let x = 0; x < W; x++) {
        wide[y * W + x] = sum / (2 * reach + 1);
        sum += a[y * W + (x + reach + 1) % W] - a[y * W + (x - reach + W) % W];
      }
    }
    const tall = new Float32Array(a.length);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let sum = 0;
      for (let j = -r; j <= r; j++) sum += wide[clamp(y + j, 0, H - 1) * W + x];
      tall[y * W + x] = sum / (2 * r + 1);
    }
    a = tall;
  }
  return a;
}

const [{ cells, date }, { depth, ice }] = await Promise.all([chart(), model()]);
const lying = new Float32Array(W * H);
const frozen = new Float32Array(W * H);
const deep = new Float32Array(W * H);
const FINE = 5;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x;
  const [lat, lon] = [90 - (y + 0.5) * 180 / H, (x + 0.5) * 360 / W - 180];
  deep[i] = inGrid(depth, lat, lon);
  if (lat < 0) {
    // A dusting of 2 cm counts, as it does on the chart.
    lying[i] = smooth(0.005, 0.035, deep[i]);
    frozen[i] = inGrid(ice, lat, lon);
    continue;
  }
  const seen = [0, 0, 0, 0, 0];
  for (let j = 0; j < FINE; j++) for (let k = 0; k < FINE; k++) {
    const at = square(lat + ((j + 0.5) / FINE - 0.5) * 180 / H, lon + ((k + 0.5) / FINE - 0.5) * 360 / W);
    if (at >= 0) seen[cells[at]]++;
  }
  // Snow is a share of the land here and ice a share of the water, so a coast is as white as what is behind it. The clay
  // has its ice cap where the chart has only sea, and that is always white.
  lying[i] = seen[LAND] + seen[SNOW] ? seen[SNOW] / (seen[LAND] + seen[SNOW]) : lat > 74 ? 1 : -1;
  frozen[i] = seen[WATER] + seen[ICE] ? seen[ICE] / (seen[WATER] + seen[ICE]) : -1;
}

/** Where there was nothing to go by, as in the middle of a sea for snow, takes the nearest there is. */
function filled(map) {
  let some = map;
  for (let step = 0; step < 12; step++) {
    const next = some.slice();
    for (let y = 0; y < H / 2; y++) for (let x = 0; x < W; x++) {
      if (some[y * W + x] >= 0) continue;
      let [sum, n] = [0, 0];
      for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
        const value = some[clamp(y + j, 0, H - 1) * W + (x + k + W) % W];
        if (value >= 0) { sum += value; n++; }
      }
      if (n) next[y * W + x] = sum / n;
    }
    some = next;
  }
  return some.map(value => Math.max(value, 0));
}

// Smooth noise measured on the sphere, so it has no seam and no pinching.
let seed = 29;
const lattice = new Float32Array(1 << 15).map(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
const at = (x, y, z) => lattice[(Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & 32767];
function noise(x, y, z) {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [u, v, w] = [smooth(0, 1, x - i), smooth(0, 1, y - j), smooth(0, 1, z - k)];
  const mix = (a, b, t) => a + (b - a) * t;
  return mix(mix(mix(at(i, j, k), at(i + 1, j, k), u), mix(at(i, j + 1, k), at(i + 1, j + 1, k), u), v),
    mix(mix(at(i, j, k + 1), at(i + 1, j, k + 1), u), mix(at(i, j + 1, k + 1), at(i + 1, j + 1, k + 1), u), v), w) - 0.5;
}
/** Lets an edge wander in lobes about as wide as a thumb, as it does when clay is patted on. */
function patted(map) {
  const out = new Float32Array(map.length);
  for (let y = 0; y < H; y++) {
    const lat = (90 - (y + 0.5) * 180 / H) * RAD;
    for (let x = 0; x < W; x++) {
      const v = clamp(map[y * W + x]);
      if (v < 0.004 || v > 0.996) { out[y * W + x] = v; continue; }
      const lon = ((x + 0.5) * 360 / W - 180) * RAD;
      const [a, b, c] = [Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)];
      out[y * W + x] = clamp(v + (noise(a * 70, b * 70, c * 70) * 0.5 + noise(a * 150 + 9, b * 150, c * 150) * 0.22) * 4 * v * (1 - v));
    }
  }
  return rounded(out, 1);
}

const [snowed, iced, depths] = [patted(rounded(filled(lying), 1)), patted(rounded(filled(frozen), 1)), rounded(deep, 2)];
const share = (map, from, to) => {
  let [sum, all] = [0, 0];
  for (let y = from; y < to; y++) for (let x = 0; x < W; x++) { const w = Math.cos((90 - (y + 0.5) * 180 / H) * RAD); sum += w * (map[y * W + x] > 0.5 ? 1 : 0); all += w; }
  return sum / all;
};
const north = share(snowed, 0, H / 2);
// Snow covers a few parts in a hundred of the northern half at the end of summer, and nearly a quarter of it in January.
if (north < 0.003 || north > 0.5) throw new Error(`Snow on ${(north * 100).toFixed(1)}% of the north cannot be right`);

const pixels = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H; i++) {
  // In steps too small to see, which makes for a far smaller file. Depth only matters where there is snow.
  const inSteps = (value, step) => Math.min(255, Math.round(clamp(value) * 255 / step) * step);
  pixels[i * 3] = inSteps(snowed[i], 5);
  pixels[i * 3 + 1] = inSteps(iced[i], 5);
  pixels[i * 3 + 2] = snowed[i] > 0.1 ? inSteps(Math.sqrt(depths[i] / DEEPEST), 15) : 0;
}
const file = await sharp(pixels, { raw: { width: W, height: H, channels: 3 } }).webp({ lossless: true, effort: 6 }).toBuffer();
await writeFile(`${folder}clay-snowfall.webp`, file);
// The page says which day's snow it is.
await writeFile(new URL('../src/data/snowfall.json', import.meta.url), `${JSON.stringify({ date })}\n`);
console.log(`Snow of ${date}: ${(north * 100).toFixed(1)}% of the north, ${Math.round(file.length / 1024)} KB`);
