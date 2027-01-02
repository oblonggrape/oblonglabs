// Models the clay globe from the NASA day map: how thick the clay is everywhere, which clay goes where,
// and where the little mountains and trees stand.
// Usage: node scripts/balldrop-clay.mjs [folder of clay art]
//
// The folder holds tiles/, square repeating pictures of coloured clay (TILES below, .png), and trees/, the
// sheets of six clay trees on white paper. Leave it out to keep the ones the page already has.
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { stops } from '../src/data/balldrop.ts';

const folder = fileURLToPath(new URL('../public/balldrop/', import.meta.url));
// Made by balldrop-textures.mjs. Only this script looks at them; they are not on the site.
const earth = fileURLToPath(new URL('earth/', import.meta.url));
const W = 4096;
const H = 2048;
const PER_DEG = W / 360;
const RAD = Math.PI / 180;
// Heights are in globe radii. The page decodes them with the same two numbers (src/scripts/balldrop/clay.ts).
const LOW = -0.006;
const SPAN = 0.032;

const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const smooth = (from, to, v) => { const t = clamp((v - from) / (to - from)); return t * t * (3 - 2 * t); };
const latOf = y => 90 - (y + 0.5) / PER_DEG;
const lonOf = x => (x + 0.5) / PER_DEG - 180;
const indexOf = (lat, lon) => {
  const x = ((Math.floor((lon + 180) * PER_DEG) % W) + W) % W;
  const y = clamp(Math.floor((90 - lat) * PER_DEG), 0, H - 1);
  return y * W + x;
};
let seed = 11;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const between = (low, high) => low + random() * (high - low);

// Smooth noise measured on the sphere, so it has no seam and no pinching.
const lattice = new Float32Array(1 << 15).map(random);
const at = (x, y, z) => lattice[(Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & 32767];
function noise(x, y, z) {
  const i = Math.floor(x); const j = Math.floor(y); const k = Math.floor(z);
  const u = smooth(0, 1, x - i); const v = smooth(0, 1, y - j); const w = smooth(0, 1, z - k);
  const mix = (a, b, t) => a + (b - a) * t;
  return mix(mix(mix(at(i, j, k), at(i + 1, j, k), u), mix(at(i, j + 1, k), at(i + 1, j + 1, k), u), v),
    mix(mix(at(i, j, k + 1), at(i + 1, j, k + 1), u), mix(at(i, j + 1, k + 1), at(i + 1, j + 1, k + 1), u), v), w) - 0.5;
}
const sphere = [];
for (let y = 0; y < H; y++) sphere.push([Math.cos(latOf(y) * RAD), Math.sin(latOf(y) * RAD)]);
const lon = Array.from({ length: W }, (_, x) => [Math.cos(lonOf(x) * RAD), Math.sin(lonOf(x) * RAD)]);
/** Noise at a pixel; `scale` is roughly how many bumps fit in one radius. */
const bumps = (x, y, scale, offset = 0) => noise(sphere[y][0] * lon[x][0] * scale + offset, sphere[y][1] * scale, sphere[y][0] * lon[x][1] * scale);

// ---- Land and sea ----------------------------------------------------------------------------------

const source = await sharp(`${earth}day-4096.jpg`).resize(W, H).removeAlpha().raw().toBuffer();
const found = Buffer.alloc(W * H);
const white = new Uint8Array(W * H);
const darkGreen = new Uint8Array(W * H);
for (let i = 0; i < W * H; i++) {
  const [r, g, b] = [source[i * 3], source[i * 3 + 1], source[i * 3 + 2]];
  white[i] = Math.min(r, g, b) > 165 && Math.max(r, g, b) - Math.min(r, g, b) < 45 ? 1 : 0;
  found[i] = !white[i] && b > r * 1.25 && b >= g * 0.95 ? 0 : 255;
  darkGreen[i] = found[i] && g >= r && (r + g + b) / 3 < 55 ? 255 : 0;
}
// A thumb rounds off the coast, and specks become small dabs or nothing.
const rounded = await sharp(found, { raw: { width: W, height: H, channels: 1 } }).blur(2.6).toColourspace('b-w').raw().toBuffer();
const land = new Uint8Array(W * H);
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const i = y * W + x;
    // The ragged white blob of sea ice on top of the world.
    const cap = latOf(y) > 80.5 + bumps(x, y, 9) * 9 + bumps(x, y, 26) * 4;
    land[i] = cap || rounded[i] + bumps(x, y, 90, 3) * 60 > 112 ? 1 : 0;
  }
}
// ---- Lakes ----
// The day map shows the sea blue but lakes nearly black, or green, so each one is traced by itself: from a point on it,
// over everything as dark as `dark` (or, where the last number is 1, as green as shallow water under snowy hills),
// without leaving its box of [south, north, west, east].
const LAKES = [
  ['Superior', [46.2, 49.2, -92.4, -84.2], 24, 0, [47.7, -87.5], [46.9, -90.6], [46.7, -85.2]],
  ['Michigan', [41.4, 46.2, -88.2, -84.6], 24, 0, [43.5, -87], [45.3, -86.2]],
  ['Huron', [42.9, 46.4, -84.8, -79.6], 24, 0, [44.8, -82.3], [45.3, -81], [45.75, -84]],
  ['Erie', [41.3, 43, -83.7, -78.7], 26, 1, [42.2, -81.2], [41.7, -83], [42.6, -79.6]],
  ['Ontario', [43.1, 44.4, -80, -75.9], 24, 0, [43.6, -77.8], [43.4, -79.3]],
  ['Winnipeg', [50.3, 54, -99.4, -96.2], 40, 1, [53, -98.2], [50.9, -96.8], [51.8, -97]],
  ['Manitoba and Winnipegosis', [50, 53.6, -101.5, -98], 50, 1, [52.6, -100], [50.7, -98.5], [51.6, -99.4]],
  ['Great Bear', [64.7, 67.2, -125.5, -117], 24, 1, [66, -121]],
  ['Great Slave', [60.6, 63, -117.5, -108.6], 40, 1, [61.5, -114.5], [62.4, -111]],
  ['Athabasca', [58.4, 59.7, -112, -106], 32, 1, [59.2, -109.5]],
  ['Reindeer', [56.2, 58.2, -103.4, -101.4], 36, 0, [57.3, -102.3]],
  ['Nipigon', [49.2, 50.5, -89.4, -87.6], 30, 0, [49.8, -88.5]],
  ['Great Salt Lake', [40.6, 41.8, -113.2, -111.8], 50, 1, [41.1, -112.6]],
  ['Nicaragua', [11, 12.2, -86.1, -84.6], 22, 0, [11.6, -85.4]],
  ['Titicaca', [-16.7, -15.1, -70.2, -68.5], 20, 0, [-15.8, -69.4]],
  ['Victoria', [-3.1, 0.6, 31.5, 35], 20, 0, [-1, 33]],
  ['Tanganyika', [-9, -3.2, 29, 31.4], 20, 0, [-6, 29.5], [-4, 29.3], [-8, 30.8]],
  ['Malawi', [-14.6, -9.4, 33.8, 35.4], 22, 0, [-12, 34.5], [-10.5, 34.4]],
  ['Albert', [1, 2.4, 30.2, 31.5], 22, 0, [1.7, 30.9]],
  ['Ladoga', [59.8, 61.8, 29.7, 33.1], 30, 0, [60.8, 31.5]],
  ['Onega', [60.8, 62.9, 34.1, 36.6], 30, 0, [61.7, 35.5]],
  ['Peipus', [57.8, 59.1, 26.8, 28.3], 30, 0, [58.7, 27.5]],
  ['Balkhash', [44.7, 47, 73.2, 79.4], 50, 1, [46, 74], [46.6, 78], [46.7, 75.5]],
  ['Issyk-Kul', [42, 42.9, 76, 78.5], 26, 0, [42.4, 77.3]],
  ['Aral', [43.3, 47, 57.8, 61.8], 34, 1, [45, 58.4], [45, 59.8], [46.4, 60.7]],
  ['Baikal', [51.3, 56, 103.5, 110.2], 26, 0, [53.5, 108.2], [51.8, 105], [55, 109.3]],
  ['Van', [38.2, 39.1, 42.1, 43.7], 26, 0, [38.6, 42.9]],
  ['Urmia', [36.9, 38.4, 44.9, 46.1], 30, 1, [37.7, 45.4]],
  ['Qinghai', [36.4, 37.4, 99.4, 101], 20, 0, [36.9, 100.2]],
  ['The Caspian', [36.3, 47.4, 46.4, 54.2], 24, 1, [46, 50.5], [45, 52], [46.3, 49.6]],
];
// Narrow, muddy or frozen ones, and the bays that got lost, are rolled out by hand: the first number is half as wide as
// they are, in degrees.
const ROLLED = [
  [0.15, [45.7, -87], [45.1, -87.5], [44.65, -87.95]], // Green Bay
  [0.17, [44.1, -83.1], [43.75, -83.75]], // Saginaw Bay
  [0.13, [46.1, -83.6], [46.05, -82.2], [45.9, -81.2]], // the North Channel, over the top of Manitoulin
  [0.2, [52.2, -97.3], [51.5, -96.8], [50.6, -96.8]], // the south of Winnipeg
  [0.15, [53, -100.1], [52.1, -99.9], [51.6, -99.7]], [0.17, [51.3, -98.9], [50.5, -98.3]], // Winnipegosis and Manitoba
  [0.17, [61.9, -113.8], [62.4, -111.6], [62.75, -109.6]], [0.17, [61.9, -114], [62.5, -114.6]], // the arms of Great Slave
  [0.15, [59, -110.6], [59.25, -109], [59.3, -106.8]], // Athabasca
  [0.14, [45.6, 73.8], [46.4, 74.5], [46.75, 75.6], [46.55, 77], [46.6, 79]], // Balkhash
  [0.14, [1.2, 30.5], [2.2, 31.3]], // Albert
  [0.16, [45, -73.3], [44.4, -73.3], [43.8, -73.4]], // Champlain
  [0.27, [26.95, -80.85], [26.95, -80.75]], // Okeechobee
  [0.19, [4.5, 36.05], [3.5, 36.1], [2.6, 36.6]], // Turkana
  [0.26, [13.1, 14.35], [12.9, 14.6]], // Chad
  [0.2, [13.1, 103.8], [12.6, 104.4]], // Tonle Sap
  [0.3, [45, 132.35], [44.8, 132.45]], // Khanka
  [0.3, [59, 13.1], [58.7, 13.4]], [0.13, [58.7, 14.75], [57.9, 14.4]], // Vänern and Vättern
  [0.19, [12, 37.25], [12, 37.35]], // Tana
  [0.15, [8.4, -0.8], [7.4, 0.1], [6.5, 0.1]], // Volta
  [0.17, [2.85, 98.6], [2.45, 99]], // Toba
  [0.15, [-16.6, 28.9], [-17.6, 27.6]], // Kariba
];
const wet = new Uint8Array(W * H);
{
  const day = await sharp(`${earth}day-8192.jpg`).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const [dw, per] = [day.info.width, day.info.width / 360];
  const traced = Buffer.alloc(dw * day.info.height);
  const rowOf = lat => Math.floor((90 - lat) * per);
  const columnOf = lng => Math.floor((lng + 180) * per);
  for (const [name, [south, north, west, east], dark, shallow, ...seeds] of LAKES) {
    const [top, bottom, left, right] = [rowOf(north), rowOf(south), columnOf(west), columnOf(east)];
    const isWater = i => {
      const [r, g, b] = [day.data[i * 3], day.data[i * 3 + 1], day.data[i * 3 + 2]];
      return Math.max(r, g, b) <= dark || (b > r * 1.3 && b >= g * 0.95) || (shallow && g > r * 1.35 && g < 150 && g > 20);
    };
    const queue = [];
    const visit = i => { if (!traced[i] && isWater(i)) { traced[i] = 255; queue.push(i); } };
    // A seed may sit on an island or a speck of ice: start from whatever water is beside it.
    for (const [lat, lng] of seeds) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) visit((rowOf(lat) + dy) * dw + columnOf(lng) + dx);
    for (let n = 0; n < queue.length; n++) {
      const [x, y] = [queue[n] % dw, Math.floor(queue[n] / dw)];
      if (x > left) visit(queue[n] - 1);
      if (x < right) visit(queue[n] + 1);
      if (y > top) visit(queue[n] - dw);
      if (y < bottom) visit(queue[n] + dw);
    }
    console.log(`  ${name}: ${Math.round(queue.reduce((sum, i) => sum + Math.cos((90 - Math.floor(i / dw) / per) * RAD), 0) * (111.2 / per) ** 2)} km2`);
  }
  // Soft fingers made these: small islands close up, corners go round, and the whole lake comes out a touch fuller.
  const soft = await sharp(traced, { raw: { width: dw, height: day.info.height, channels: 1 } }).blur(2.4).resize(W, H).toColourspace('b-w').raw().toBuffer();
  for (let i = 0; i < W * H; i++) wet[i] = soft[i] > 88 ? 1 : 0;
}
for (const [half, ...line] of ROLLED) for (const point of walk(line, 0.05)) around(point.lat, point.lon, half, (i, east, north) => { if (Math.hypot(east, north) < half) wet[i] = 1; });
// The ball drops on a lake shore keep dry feet.
for (const stop of stops) around(stop.lat, stop.lon, 0.3, (i, east, north) => { if (Math.hypot(east, north) < 0.3) wet[i] = 0; });
for (let i = 0; i < W * H; i++) if (wet[i]) land[i] = 0;

// Islands too small to survive still get a dab of clay to stand on.
for (const stop of stops) {
  let dry = 0; let total = 0;
  const near = [];
  const stretch = 1 / Math.max(0.2, Math.cos(stop.lat * RAD));
  for (let dy = -9; dy <= 9; dy++) {
    for (let dx = Math.round(-9 * stretch); dx <= Math.round(9 * stretch); dx++) {
      const d = Math.hypot(dx / stretch, dy);
      if (d > 9) continue;
      const i = indexOf(stop.lat + dy / PER_DEG, stop.lon + dx / PER_DEG);
      total++; dry += land[i];
      if (d <= 5) near.push(i);
    }
  }
  if (dry < total * 0.3) for (const i of near) land[i] = 1;
}

/** How far each pixel is from the nearest one that `test` picks, in pixel rows on the sphere. */
function distance(test) {
  const out = new Float32Array(W * H);
  const n = 3 * W;
  const f = new Float64Array(n); const d = new Float64Array(n); const v = new Int32Array(n); const z = new Float64Array(n + 1);
  const sweep = (length, weight) => {
    let k = 0; v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
    for (let q = 1; q < length; q++) {
      let s;
      for (;;) {
        s = (f[q] + weight * q * q - f[v[k]] - weight * v[k] * v[k]) / (2 * weight * (q - v[k]));
        if (s > z[k]) break;
        k--;
      }
      v[++k] = q; z[k] = s; z[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < length; q++) {
      while (z[k + 1] < q) k++;
      d[q] = weight * (q - v[k]) ** 2 + f[v[k]];
    }
  };
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) f[y] = test(y * W + x) ? 0 : 1e12;
    sweep(H, 1);
    for (let y = 0; y < H; y++) out[y * W + x] = d[y];
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < n; x++) f[x] = out[y * W + (x % W)];
    sweep(n, Math.max(1e-4, sphere[y][0] ** 2));
    for (let x = 0; x < W; x++) out[y * W + x] = Math.sqrt(d[x + W]);
  }
  return out;
}
const toSea = distance(i => !land[i]);
const toLand = distance(i => land[i]);
// Positive inland, negative out at sea.
const coast = new Float32Array(W * H);
for (let i = 0; i < W * H; i++) coast[i] = land[i] ? toSea[i] - 0.5 : 0.5 - toLand[i];
console.log('Cut out the land');

// ---- Where the dry ground, forests, mountains and rivers are ---------------------------------------

/** Runs `paint` over the pixels within `reach` degrees of a place, with their offset east and north in degrees. */
function around(lat, lng, reach, paint) {
  const stretch = 1 / Math.max(0.15, Math.cos(lat * RAD));
  const top = Math.max(0, Math.floor((90 - lat - reach) * PER_DEG));
  const bottom = Math.min(H - 1, Math.ceil((90 - lat + reach) * PER_DEG));
  const centre = (lng + 180) * PER_DEG;
  const side = Math.ceil(reach * stretch * PER_DEG);
  for (let y = top; y <= bottom; y++) {
    const north = latOf(y) - lat;
    for (let x = Math.floor(centre - side); x <= centre + side; x++) {
      const east = ((x + 0.5 - centre) / PER_DEG) / stretch;
      const column = ((x % W) + W) % W;
      paint(y * W + column, east, north, column, y);
    }
  }
}

/** Soft ovals with ragged edges: [latitude, longitude, half height, half width]. */
function regions(list) {
  const field = new Float32Array(W * H);
  for (const [lat, lng, tall, wide] of list) {
    const stretch = Math.cos(lat * RAD);
    const reach = Math.max(tall, wide * stretch) * 1.6;
    around(lat, lng, reach, (i, east, north, x, y) => {
      const r = Math.hypot(east / (wide * stretch), north / tall) + bumps(x, y, 14) * 0.9 + bumps(x, y, 40, 5) * 0.35;
      const value = clamp((1.25 - r) / 0.75);
      if (value > field[i]) field[i] = value;
    });
  }
  return field;
}

const desert = regions([
  [23, 11, 9, 27], [22, 47, 8, 10], [31, 56, 5, 9], [42, 62, 4.5, 11], [39.5, 83, 3, 8], [43, 104, 4, 13], [27, 71, 3.5, 4],
  [-23, 19, 7, 7], [7, 47, 5, 4], [-25, 132, 8, 13], [-23, -69, 5, 2.5], [-45, -68, 7, 3], [32, -111, 6, 7], [42, -103, 8, 4],
]);
const forest = regions([
  [55, -108, 6, 34], [51, -74, 5, 13], [63, -150, 4, 10], [59, 42, 6, 20], [60, 92, 7, 42], [62, 130, 5, 22], [63, 18, 4, 9],
  [-5, -63, 9, 15], [0, 21, 6, 11], [7, -6, 3, 9], [17, 101, 7, 5], [0, 114, 4, 5], [-6, 141, 3, 6], [37, -82, 6, 7],
  [27, 111, 4, 8], [20, 82, 3, 5], [-29, 151, 7, 2], [50, 15, 3, 9], [-42, -73, 6, 1.5], [46, -123, 6, 3],
]);
const jungle = await sharp(Buffer.from(darkGreen), { raw: { width: W, height: H, channels: 1 } }).blur(7).toColourspace('b-w').raw().toBuffer();
for (let i = 0; i < W * H; i++) forest[i] = Math.max(forest[i], smooth(90, 190, jungle[i]));

// Open farmland south of Lake Erie, so no trees stand in front of it.
around(40.9, -81.3, 4.2, (i, east, north, x, y) => {
  forest[i] *= smooth(0.72, 1.05, Math.hypot(east / 3.6, north / 2.1) + bumps(x, y, 30, 4) * 0.35);
});

/** Points every `step` degrees along a line of [latitude, longitude] corners. */
function walk(corners, step) {
  const points = [];
  for (let n = 1; n < corners.length; n++) {
    const [a, b] = [corners[n - 1], corners[n]];
    const east = (b[1] - a[1]) * Math.cos(((a[0] + b[0]) / 2) * RAD);
    const count = Math.max(1, Math.ceil(Math.hypot(east, b[0] - a[0]) / step));
    for (let k = 0; k < count; k++) {
      points.push({ lat: a[0] + (b[0] - a[0]) * k / count, lon: a[1] + (b[1] - a[1]) * k / count, east, north: b[0] - a[0], end: false });
    }
  }
  return points;
}

// Mountain ranges: how big their peaks are, then the line they follow.
const ranges = [
  [1, [60, -128], [54, -120], [49, -115], [44, -110], [39, -106], [35, -106]],
  [0.85, [62, -150], [60, -140], [55, -130], [49, -122], [43, -122], [38, -119.5], [35, -118]],
  [0.75, [30, -108], [25, -105.5], [20, -101], [17, -97], [15, -91]],
  [1.15, [10, -73.5], [5, -75.5], [-1, -78.5], [-9, -77], [-16, -69], [-23, -67.5], [-33, -70], [-40, -71.5], [-47, -72.8], [-52, -72]],
  [0.7, [44.3, 7], [46, 8], [47, 11], [47.4, 14]], [0.45, [42.8, -1], [42.6, 2]], [0.5, [60.5, 8], [64, 13], [68, 18]],
  [0.45, [49.2, 20], [47.5, 25], [45.5, 24.5]], [0.7, [43.5, 41], [42.3, 45], [41.3, 47.5]], [0.6, [37, 45], [33, 49], [28.5, 54]],
  [0.5, [52, 59], [58, 59], [65, 60]], [1.35, [35, 74], [32, 78], [29.3, 83], [28.2, 87], [28, 92], [29, 96]],
  [0.9, [37, 75], [36, 82], [36, 90], [35, 98]], [0.85, [41, 72], [42, 80], [43.3, 87]], [0.6, [50, 87], [47, 93]],
  [0.5, [35.6, 137.8], [37.2, 138.8]], [0.55, [31, -8], [33, -4], [35.5, 2]], [0.55, [13.5, 39], [9, 39]], [0.55, [0, 30], [-3, 36], [-9, 34]],
  [0.45, [-28, 29], [-31.5, 27]], [0.4, [-18, 145.5], [-27, 152], [-33, 150], [-37, 147]], [0.6, [-45.5, 168], [-42.5, 171.5]], [0.6, [-4, 137], [-6, 144]],
];
const hills = new Float32Array(W * H);
for (const [size, ...corners] of ranges) {
  const reach = 1.4 + size * 2.2;
  for (const point of walk(corners, 0.35)) {
    around(point.lat, point.lon, reach, (i, east, north, x, y) => {
      const value = clamp(1 - Math.hypot(east, north) / reach + bumps(x, y, 26, 8) * 0.55 + bumps(x, y, 70, 3) * 0.2) * Math.min(1, 0.55 + size * 0.45);
      if (value > hills[i]) hills[i] = value;
    });
  }
}
// The Tibetan plateau, between its two walls of mountains.
const plateau = regions([[33, 89, 3.5, 10]]);
for (let i = 0; i < W * H; i++) hills[i] = Math.max(hills[i], plateau[i] * 0.62);

const rivers = [
  [[-4.5, -76], [-4, -70], [-3.3, -64], [-3.2, -59], [-2.2, -55], [-1.5, -52], [-0.3, -50]],
  [[47, -95], [44, -92], [40, -91], [37, -89.2], [34, -90.8], [31, -91.5], [29.2, -89.4]],
  [[0, 32.8], [5, 31.6], [10, 31], [15.6, 32.5], [19, 30.5], [22, 31.5], [24, 33], [27, 31], [31.4, 31]],
  [[-11, 27], [-5, 26], [0.5, 23], [2, 19.5], [-1, 17], [-4.3, 15.3], [-6, 12.4]],
  [[10, -10], [13, -6], [16.8, -3], [16.5, 0], [12, 3], [8, 6.7], [5, 6.2]],
  [[33, 92], [28, 99], [26.5, 102], [29.5, 106.5], [30.7, 111], [30.3, 114], [32, 118.8], [31.6, 121.8]],
  [[36, 101], [40.5, 107], [40.5, 111], [35, 110.5], [35, 113.5], [37.7, 119]],
  [[30, 79], [26.5, 81], [25.4, 84], [25, 87.5], [23.5, 89.8], [22, 90.5]],
  [[33, 80], [35, 75], [32, 71.5], [28, 69], [24, 67.5]],
  [[32, 96], [27, 99], [21, 100.5], [18, 103], [15, 105.8], [11.5, 105], [10, 106.6]],
  [[57, 33], [56.3, 44], [54, 48.5], [49, 45], [46, 48]],
  [[48.3, 10], [48.2, 16.4], [46, 19], [44.8, 20.5], [43.8, 25], [45.3, 29.6]],
  [[52, 85], [57, 83], [61, 72], [66.5, 67]], [[54, 108], [60, 116], [62, 129], [72, 127]],
  [[-21, -51], [-25.5, -54.5], [-31, -60.5], [-34.5, -58.5]], [[-36.5, 148], [-34.2, 142], [-35.5, 139]],
];
// The big ones of the United States, which rise and fall with their gauges (src/scripts/balldrop/rivers.ts). They are
// slimmer, and bend through these places without a corner.
const gauged = [
  [[46, -111.5], [47.8, -110.5], [47.9, -106], [48, -103.6], [46.8, -100.8], [44.4, -100.4], [42.8, -97.8], [41.2, -95.9], [39.1, -94.6], [38.7, -91.4], [38.8, -90.3]],
  [[40.5, -80.1], [39.3, -81.5], [38.5, -82.6], [39.1, -84.5], [38.3, -85.8], [37.9, -87.5], [37.1, -89.1]],
  [[40, -106], [39.1, -108.6], [38.2, -109.9], [36.9, -111.5], [36.1, -112.2], [36.1, -114.6], [34.5, -114.4], [32.7, -114.7], [31.7, -114.8], [30.6, -114.2]],
  [[51, -117.6], [49, -117.7], [47.9, -118.8], [46.6, -119.6], [45.8, -119.5], [45.6, -121.2], [45.7, -122.7], [46.2, -124.1], [46.2, -125.4]],
  [[37.6, -106.6], [35.1, -106.7], [31.8, -106.5], [29.5, -104.3], [29.3, -102.9], [29.6, -101.3], [27.5, -99.5], [25.9, -97.1], [25.7, -96]],
  [[44, -74], [43.2, -73.7], [42.7, -73.7], [41.6, -73.95], [40.6, -73.9], [39.8, -73.4], [39, -72.8]],
];
// The short ones from lake to lake, and the St. Lawrence down to the sea. These keep to their line, or they would miss.
const straits = [
  [[46.6, -84.8], [46.45, -84.3], [46.05, -83.9]], [[43.1, -82.4], [42.5, -82.6], [41.95, -83.15]], [[42.8, -79], [43.35, -79.1]],
  [[44.1, -76.5], [44.9, -75.1], [45.5, -73.6], [46.4, -72.3], [47, -70.8], [48.2, -69.3]],
];
/** The same line, rolled into one long bend. */
const bent = corners => corners.flatMap((b, n) => {
  const [a, c, d] = [corners[n - 1] ?? b, corners[n + 1], corners[n + 2] ?? corners[n + 1]];
  if (!c) return [b];
  return [0, 1, 2, 3, 4, 5, 6, 7].map(k => {
    const t = k / 8;
    return [0, 1].map(i => (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t ** 3) / 2);
  });
});
const water = new Float32Array(W * H);
// How near the water is, sloping off well past the banks. The page picks where on that slope the edge lies, so that a
// river can swell and shrink. BANK there is the same number (src/scripts/balldrop/clay.ts).
const BANK = 0.5;
const bank = new Float32Array(W * H);
for (const [corners, wander, wide, spring] of [...rivers.map(line => [line, 1.1, 0.26, 0]), ...gauged.map(line => [bent(line), 1.1, 0.2, 40]), ...straits.map(line => [line, 0, 0.19, 0])]) {
  for (const [n, point] of walk(corners, 0.08).entries()) {
    // It starts as a trickle.
    const half = wide * (spring ? 0.42 + 0.58 * smooth(0, spring, n) : 1);
    // Each river wanders as it goes.
    const lat = point.lat + noise(point.lat * 0.6, point.lon * 0.6, 1) * wander;
    const lng = point.lon + noise(point.lat * 0.6, point.lon * 0.6, 7) * wander;
    around(lat, lng, half + 0.2, (i, east, north) => {
      const off = Math.hypot(east, north);
      const value = clamp((half - off) / 0.12);
      if (value > water[i]) water[i] = value;
      const near = clamp(BANK + (half - 0.06 - off) / 0.5);
      if (near > bank[i]) bank[i] = near;
    });
  }
}
console.log('Marked deserts, forests, mountains and rivers');

// ---- Thickness -------------------------------------------------------------------------------------

/**
 * A piece of clay rolled flat and laid on top: 1 inside its edge and 0 outside, sloping off over the same few spots all
 * the way round. `amount` runs over 0 where the piece lies.
 */
async function piece(amount, soft) {
  const cut = Buffer.alloc(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    // Its edge wanders in lobes about as wide as a thumb.
    cut[i] = amount(i) + bumps(x, y, 46, 21) * 0.07 + bumps(x, y, 110, 23) * 0.03 > 0 ? 255 : 0;
  }
  // No crumbs, and no pinholes.
  const seen = new Uint8Array(W * H);
  for (let start = 0; start < W * H; start++) {
    if (seen[start]) continue;
    const spots = [start];
    seen[start] = 1;
    for (let n = 0; n < spots.length; n++) {
      const [x, y] = [spots[n] % W, Math.floor(spots[n] / W)];
      for (const next of [y * W + (x + 1) % W, y * W + (x + W - 1) % W, y ? spots[n] - W : -1, y < H - 1 ? spots[n] + W : -1]) {
        if (next < 0 || seen[next] || cut[next] !== cut[start]) continue;
        seen[next] = 1;
        spots.push(next);
      }
    }
    if (spots.length < 260) for (const spot of spots) cut[spot] = 255 - cut[spot];
  }
  const out = await sharp(cut, { raw: { width: W, height: H, channels: 1 } }).blur(soft).toColourspace('b-w').raw().toBuffer();
  return Float32Array.from(out, value => value / 255);
}
const SOFT = 2.2;
const [gold, sandy, stone, wood] = await Promise.all([
  piece(i => Math.max(desert[i] - 0.24, hills[i] - 0.18), SOFT), piece(i => desert[i] - 0.72, SOFT),
  piece(i => hills[i] - 0.48, SOFT), piece(i => forest[i] - 0.5, SOFT),
]);
/** As round at the rim as a rolled edge. */
const rolled = value => { const t = clamp((value - 0.3) / 0.65); return Math.sqrt(t * (2 - t)); };

const height = new Float32Array(W * H);
const patch = new Float32Array(W * H);
const ice = new Float32Array(W * H);
for (let y = 0; y < H; y++) {
  const lat = latOf(y);
  for (let x = 0; x < W; x++) {
    const i = y * W + x;
    // West of this line the white is Canada's islands, under winter snow.
    const west = lat < 70 ? -55 : lat < 76 ? -55 - (lat - 70) * 2.2 : lat < 79 ? -72 : -66;
    const greenland = lat > 59 && lat < 84 && lonOf(x) > west && lonOf(x) < -11 && !(lat < 67 && lonOf(x) > -30) && white[i];
    ice[i] = greenland || lat < -62 || lat > 80.5 + bumps(x, y, 9) * 9 ? 1 : 0;
    // Ground that was pushed about by fingers.
    let h = bumps(x, y, 22, 1) * 0.0022 + bumps(x, y, 55, 2) * 0.0011;
    if (land[i]) {
      const edge = clamp(coast[i] / 9);
      const slab = Math.sqrt(1 - (1 - edge) ** 2);
      h += 0.0118 * slab;
      // Each colour is a piece of its own, one on top of the other.
      h += slab * (0.0034 * rolled(gold[i]) + 0.003 * rolled(sandy[i]) + 0.0024 * rolled(wood[i]) * (1 - gold[i]));
      h += slab * (0.0034 * rolled(stone[i]) + 0.0014 * smooth(0.55, 0.9, hills[i]) + 0.0045 * ice[i]);
    } else if (wet[i]) {
      // A lake is its own soft lump of blue, pressed into the hollow: fat in the middle, and lighter than the deep sea.
      const middle = clamp(-coast[i] / 4.5);
      h = h * 0.4 + 0.0052 * Math.sqrt(1 - (1 - middle) ** 2);
      patch[i] = 0.9 * smooth(0, 2.4, -coast[i]);
    }
    height[i] = h;
  }
}

// The sea has a few fat lighter swirls laid on it, and thumbs have been pressed into it.
const laid = [];
const swell = new Float32Array(W * H);
for (let n = 0; n < 4000 && laid.length < 120; n++) {
  let lat = Math.asin(between(-0.93, 0.93)) / RAD;
  let lng = between(-180, 180);
  if (!(coast[indexOf(lat, lng)] < -40)) continue;
  // Keep them apart, so each one reads as its own piece.
  const spot = [Math.cos(lat * RAD) * Math.cos(lng * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.sin(lng * RAD)];
  if (laid.some(other => Math.hypot(spot[0] - other[0], spot[1] - other[1], spot[2] - other[2]) < 0.27)) continue;
  laid.push(spot);
  let heading = between(-0.4, 0.4) + (random() < 0.5 ? Math.PI : 0);
  const curl = between(-0.07, 0.07);
  const length = between(10, 24);
  const fat = between(2.2, 4.6);
  const field = new Map();
  for (let t = 0; t <= 1; t += 0.5 / length) {
    const r = fat * Math.max(0.15, Math.sin(Math.PI * t)) ** 0.7 * (1 + 0.25 * Math.sin(t * 9 + n));
    around(lat, lng, r, (i, east, north, x, y) => {
      const value = 1 - Math.hypot(east, north) / r + bumps(x, y, 30, 9) * 0.14;
      if (value > (field.get(i) ?? 0)) field.set(i, value);
    });
    lat = clamp(lat + Math.sin(heading) * 0.5, -78, 78);
    lng += Math.cos(heading) * 0.5 / Math.cos(lat * RAD);
    heading += curl + Math.sin(t * 7) * 0.05;
  }
  for (const [i, value] of field) {
    const room = smooth(5, 16, -coast[i]);
    const t = clamp(value * 3.2);
    const rise = Math.sqrt(1 - (1 - t) ** 2) * room;
    if (land[i] || (wet[i] && patch[i] > 0.5)) continue;
    // Where two of them meet they are pressed together, with a soft crease between.
    height[i] += 0.0058 * Math.max(0, rise - swell[i]);
    swell[i] = Math.max(swell[i], rise);
    patch[i] = Math.max(patch[i], smooth(0.02, 0.12, value) * room);
  }
}
for (let n = 0; n < 1100; n++) {
  const lat = Math.asin(between(-0.95, 0.95)) / RAD;
  const lng = between(-180, 180);
  const wide = between(0.9, 3.2);
  const tall = wide * between(0.4, 0.7);
  const tilt = between(-0.6, 0.6);
  const depth = between(0.0018, 0.0042);
  const inland = land[indexOf(lat, lng)];
  around(lat, lng, wide, (i, east, north) => {
    const u = (east * Math.cos(tilt) + north * Math.sin(tilt)) / wide;
    const v = (north * Math.cos(tilt) - east * Math.sin(tilt)) / tall;
    const d = u * u + v * v;
    if (d >= 1 || land[i] !== inland) return;
    height[i] -= depth * (inland ? 0.45 : 1) * (1 - d) ** 2 * smooth(3, 12, Math.abs(coast[i]));
  });
}
console.log('Shaped the clay');

// ---- Colour ----------------------------------------------------------------------------------------

const mix = Buffer.alloc(W * H * 4);
const shape = Buffer.alloc(W * H * 3);
for (let i = 0; i < W * H; i++) {
  // How much of each clay lies here; green is what shows through.
  const yellow = gold[i];
  const woods = wood[i] * 0.9 * (1 - yellow);
  mix[i * 4] = clamp(Math.round(128 + yellow * 127 - woods * 127), 0, 255);
  // Brown rock in the mountains, pale sand in the heart of the deserts.
  mix[i * 4 + 1] = Math.round(stone[i] * 255);
  mix[i * 4 + 2] = Math.round(sandy[i] * 255);
  mix[i * 4 + 3] = Math.round((1 - ice[i]) * 255);
  shape[i * 3] = clamp(Math.round((height[i] - LOW) / SPAN * 255), 0, 255);
  shape[i * 3 + 1] = clamp(Math.round(128 + coast[i] * 16), 0, 255);
  // Rivers on land, the lighter swirls at sea.
  shape[i * 3 + 2] = Math.round((land[i] ? bank[i] : patch[i]) * 255);
}
await sharp(shape, { raw: { width: W, height: H, channels: 3 } }).webp({ lossless: true, effort: 5 }).toFile(`${folder}clay-shape.webp`);
await sharp(mix, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 90, effort: 5 }).toFile(`${folder}clay-mix.webp`);
console.log('Wrote clay-shape.webp and clay-mix.webp');

// ---- The little pieces that stand on top -----------------------------------------------------------

const round = value => Math.round(value * 1e5) / 1e5;
const ground = (lat, lng) => round(1 + height[indexOf(lat, lng)]);
const clear = (lat, lng, gap) => stops.every(stop => Math.hypot((stop.lon - lng) * Math.cos(lat * RAD), stop.lat - lat) > gap);

// Ranges of grey stone rather than brown, named by where they start.
const grey = new Set(['62,-150', '44.3,7', '42.8,-1', '60.5,8', '49.2,20', '43.5,41', '35.6,137.8', '-45.5,168']);
const peaks = [];
for (const [size, ...corners] of ranges) {
  const stone = grey.has(String(corners[0])) ? 1 : 0;
  for (const point of walk(corners, 1.5 + size * 1.1)) {
    const along = Math.hypot(point.east, point.north) || 1;
    const rows = size >= 0.75 ? [0, between(0.7, 1.3) * (random() < 0.5 ? -1 : 1)] : [0];
    for (const [row, aside] of rows.entries()) {
      const lat = point.lat - (point.east / along) * aside + between(-0.3, 0.3);
      const lng = point.lon + (point.north / along) * aside / Math.max(0.3, Math.cos(point.lat * RAD)) + between(-0.3, 0.3);
      if (!land[indexOf(lat, lng)] || !clear(lat, lng, 1.3)) continue;
      const big = size * between(0.8, 1.15) * (row ? 0.65 : 1);
      peaks.push([round(lat), round(lng), ground(lat, lng), round(big), big > 0.62 ? 1 : 0, stone]);
    }
  }
}
// Trees stand packed together in forests, or not at all. The numbers are their places in PICKS below.
const [SPRUCE, FIR, HEMLOCK, WILLOW, KAPOK, MAGNOLIA, SEQUOIA, CHERRY] = [0, 1, 2, 3, 4, 5, 6, 7];
let trees = [];
const plant = (lat, lng, size, kind) => trees.push([round(lat), round(lng), ground(lat, lng), round(size), kind]);
/** Tries a spot on each square of a grid `gap` degrees across. */
function scatter(south, north, gap, place) {
  for (let lat = south; lat < north; lat += gap) {
    const step = gap / Math.cos(lat * RAD);
    for (let lng = -180; lng < 180; lng += step) {
      const [y, x] = [lat + between(-0.4, 0.4) * gap, lng + between(-0.4, 0.4) * step];
      place(y, x, indexOf(y, x));
    }
  }
}
// Two stands of special ones: [kind, latitude, longitude, how far across in degrees, size].
const groves = [[SEQUOIA, 38, -119.8, 1.7, 1.2], [CHERRY, 35.4, 136, 1.6, 0.95], [CHERRY, 36.6, 139.2, 1.3, 0.95]];
scatter(-55, 70, 0.46, (y, x, i) => {
  if (coast[i] < 4 || water[i] > 0 || !clear(y, x, 0.9)) return;
  const [column, row] = [i % W, Math.floor(i / W)];
  const grove = groves.find(([, lat, lng, across]) => Math.hypot((x - lng) * Math.cos(lat * RAD), y - lat) < across + bumps(column, row, 60) * 1.2);
  if (grove) {
    plant(y, x, grove[4] * between(0.85, 1.15), grove[0]);
    return;
  }
  // The thick of each forest only, with a few glades in it.
  if (forest[i] < 0.62 || hills[i] > 0.2 || desert[i] > 0.15) return;
  if (bumps(column, row, 34, 11) < -0.17) return;
  const pick = random();
  const kind = Math.abs(y) < 23 ? (pick < 0.55 ? MAGNOLIA : pick < 0.9 ? WILLOW : KAPOK)
    : Math.abs(y) > 45 ? (pick < 0.65 ? SPRUCE : FIR)
    : pick < 0.4 ? HEMLOCK : pick < 0.7 ? FIR : pick < 0.85 ? SPRUCE : WILLOW;
  plant(y, x, between(0.8, 1.2), kind);
});
// Anything left standing nearly alone comes out.
const crowd = new Map();
const square = ([lat, lng], dy = 0, dx = 0) => `${Math.floor(lat) + dy},${Math.floor(lng * Math.cos(Math.floor(lat) * RAD)) + dx}`;
for (const tree of trees) crowd.set(square(tree), (crowd.get(square(tree)) ?? 0) + 1);
trees = trees.filter(tree => {
  let near = 0;
  for (const dy of [-1, 0, 1]) for (const dx of [-1, 0, 1]) near += crowd.get(square(tree, dy, dx)) ?? 0;
  return near >= 14;
});
const feet = Object.fromEntries(stops.map(stop => [stop.id, ground(stop.lat, stop.lon)]));
// Western New York, where the buffalo roam (src/scripts/balldrop/herd.ts), blended the way the page blends the ground.
const pasture = { south: 40.6, west: -82, step: 0.2, columns: 36, heights: [] };
for (let row = 0; row < 18; row++) for (let column = 0; column < pasture.columns; column++) {
  const [lat, lng] = [pasture.south + row * pasture.step, pasture.west + column * pasture.step];
  let sum = ground(lat, lng) * 0.16;
  for (let i = 0; i < 12; i++) {
    const out = i % 2 ? 0.12 : 0.24;
    sum += ground(lat + Math.sin(i * Math.PI / 6) * out, lng + Math.cos(i * Math.PI / 6) * out / Math.cos(lat * RAD)) * 0.07;
  }
  pasture.heights.push(round(sum));
}
await writeFile(`${folder}clay-props.json`, JSON.stringify({ peaks, trees, feet, pasture }));
console.log(`Wrote clay-props.json: ${peaks.length} peaks, ${trees.length} trees`);

// ---- Your art --------------------------------------------------------------------------------------

const TILES = ['sea', 'land', 'dry', 'rock', 'snow', 'coast', 'slate', 'forest', 'sand', 'glacial'];
// Which tree is taken from which sheet, counting along its rows.
const PICKS = [
  ['01_adirondack_species', 1], // red spruce
  ['01_adirondack_species', 2], // balsam fir
  ['01_adirondack_species', 5], // eastern hemlock
  ['04_world_species', 0], // weeping willow
  ['03_tropical_species', 3], // kapok
  ['05_flowering_species', 4], // southern magnolia
  ['02_western_north_america', 0], // giant sequoia
  ['05_flowering_species', 0], // cherry blossom
];
const CELL = 256;

/** A square tile whose edges have been cross-faded with itself shifted by half, so repeats leave no line. */
async function tile(file) {
  const size = 1024;
  let pixels = await sharp(file).resize(size, size).removeAlpha().raw().toBuffer();
  for (const [dx, dy] of [[size / 2, 0], [0, size / 2]]) {
    const out = Buffer.alloc(pixels.length);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const edge = smooth(0.3, 0.5, Math.abs((dx ? x : y) / (size - 1) - 0.5));
        const here = (y * size + x) * 3;
        const there = (((y + dy) % size) * size + ((x + dx) % size)) * 3;
        for (let c = 0; c < 3; c++) out[here + c] = Math.round(pixels[here + c] * (1 - edge) + pixels[there + c] * edge);
      }
    }
    pixels = out;
  }
  return sharp(pixels, { raw: { width: size, height: size, channels: 3 } }).jpeg({ quality: 80, mozjpeg: true });
}

/** One tree cut off its white paper, shrunk to sit at the bottom of a cell with its trunk in the middle. */
async function cutOut(sheet, place) {
  const whole = await sharp(sheet).metadata();
  const [w, h] = [Math.floor(whole.width / 3), Math.floor(whole.height / 2)];
  const pixels = await sharp(sheet).extract({ left: (place % 3) * w, top: Math.floor(place / 3) * h, width: w, height: h }).removeAlpha().raw().toBuffer();
  const pale = (i, low, range) => {
    const [r, g, b] = [pixels[i * 3], pixels[i * 3 + 1], pixels[i * 3 + 2]];
    return Math.min(r, g, b) >= low && Math.max(r, g, b) - Math.min(r, g, b) <= range;
  };
  const beside = i => [i % w ? i - 1 : -1, i % w < w - 1 ? i + 1 : -1, i - w, i + w < w * h ? i + w : -1].filter(n => n >= 0);
  /** The patch of touching pixels that pass `test`, starting from `first`. */
  const patchFrom = (first, seen, test) => {
    const found = [first];
    seen[first] = 1;
    for (let k = 0; k < found.length; k++) {
      for (const n of beside(found[k])) if (!seen[n] && test(n)) { seen[n] = 1; found.push(n); }
    }
    return found;
  };
  // Paper, and the soft shadow on it, is pale and colourless and reaches in from the edges.
  const paper = new Uint8Array(w * h);
  const seen = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const edge = i < w || i >= w * (h - 1) || i % w === 0 || i % w === w - 1;
    if (edge && !seen[i] && pale(i, 190, 10)) for (const n of patchFrom(i, seen, n => pale(n, 190, 10))) paper[n] = 1;
  }
  // Down by the roots the shadow is warmer, so be freer there. Nothing that belongs to a tree is this pale.
  for (let i = Math.floor(h * 0.7) * w; i < w * h; i++) {
    if (seen[i] || !pale(i, 165, 34) || !beside(i).some(n => paper[n])) continue;
    for (const n of patchFrom(i, seen, n => n >= Math.floor(h * 0.7) * w && pale(n, 165, 34))) paper[n] = 1;
  }
  // Gaps between branches show plain white.
  for (let i = 0; i < w * h; i++) {
    if (seen[i] || !pale(i, 244, 7)) continue;
    const gap = patchFrom(i, seen, n => pale(n, 244, 7));
    if (gap.length >= 30) for (const n of gap) paper[n] = 1;
  }
  // Pull the edge in a pixel to lose the white fringe, and drop crumbs.
  const solid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) solid[i] = !paper[i] && beside(i).every(n => !paper[n]) ? 1 : 0;
  const counted = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (!solid[i] || counted[i]) continue;
    const piece = patchFrom(i, counted, n => solid[n]);
    if (piece.length < 400) for (const n of piece) solid[n] = 0;
  }
  let [left, right, top, bottom] = [w, 0, h, 0];
  for (let i = 0; i < w * h; i++) {
    if (!solid[i]) continue;
    const [x, y] = [i % w, Math.floor(i / w)];
    left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
  }
  let total = 0; let count = 0;
  for (let y = Math.floor(bottom - (bottom - top) * 0.05); y <= bottom; y++) {
    for (let x = left; x <= right; x++) if (solid[y * w + x]) { total += x; count++; }
  }
  const trunk = total / count;
  const rgba = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    pixels.copy(rgba, i * 4, i * 3, i * 3 + 3);
    rgba[i * 4 + 3] = solid[i] * 255;
  }
  const [wide, tall] = [right - left + 1, bottom - top + 1];
  const scale = Math.min((CELL - 10) / tall, (CELL / 2 - 6) / Math.max(trunk - left, right - trunk));
  const size = { width: Math.round(wide * scale), height: Math.round(tall * scale) };
  const input = await sharp(rgba, { raw: { width: w, height: h, channels: 4 } })
    .extract({ left, top, width: wide, height: tall }).resize(size.width, size.height, { fit: 'fill' }).png().toBuffer();
  return { input, left: Math.round(CELL / 2 - (trunk - left) * scale), top: CELL - 5 - size.height };
}

const art = process.argv[2];
if (art) {
  for (const name of TILES) await (await tile(`${art}/tiles/${name}.png`)).toFile(`${folder}clay-${name}.jpg`);
  console.log(`Wrote ${TILES.length} clay tiles`);
  const cells = [];
  for (const [n, [sheet, place]] of PICKS.entries()) {
    const cut = await cutOut(`${art}/trees/${sheet}.png`, place);
    cells.push({ input: cut.input, left: (n % 4) * CELL + cut.left, top: Math.floor(n / 4) * CELL + cut.top });
  }
  await sharp({ create: { width: 4 * CELL, height: 2 * CELL, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(cells).webp({ quality: 90, alphaQuality: 100, effort: 6 }).toFile(`${folder}clay-trees.webp`);
  console.log('Wrote clay-trees.webp');
}
