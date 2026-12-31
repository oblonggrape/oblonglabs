// Models the clay globe from the NASA day map: how thick the clay is everywhere, what colour it is,
// and where the little mountains and trees stand.
// Usage: node scripts/balldrop-clay.mjs [folder of scanned clay]
//
// The scan is ambientCG's Clay006 (1K JPG, CC0, https://ambientcg.com), unzipped into a folder of its
// own name. Leave the folder out to keep the surface texture as it is.
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { stops } from '../src/data/balldrop.ts';

const folder = fileURLToPath(new URL('../public/balldrop/', import.meta.url));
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

const source = await sharp(`${folder}day-4096.jpg`).resize(W, H).removeAlpha().raw().toBuffer();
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
const water = new Float32Array(W * H);
for (const corners of rivers) {
  for (const point of walk(corners, 0.08)) {
    // Each river wanders as it goes.
    const lat = point.lat + noise(point.lat * 0.6, point.lon * 0.6, 1) * 1.1;
    const lng = point.lon + noise(point.lat * 0.6, point.lon * 0.6, 7) * 1.1;
    around(lat, lng, 0.26, (i, east, north) => {
      const value = clamp((0.26 - Math.hypot(east, north)) / 0.12);
      if (value > water[i]) water[i] = value;
    });
  }
}
console.log('Marked deserts, forests, mountains and rivers');

// ---- Thickness -------------------------------------------------------------------------------------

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
      h += slab * (0.0022 * smooth(0.3, 0.42, desert[i]) + 0.002 * smooth(0.7, 0.82, desert[i]) + 0.0013 * smooth(0.4, 0.55, forest[i]));
      h += slab * (0.0026 * smooth(0.12, 0.3, hills[i]) + 0.0034 * smooth(0.45, 0.7, hills[i]) + 0.0045 * ice[i]);
      h += 0.0012 * water[i];
    }
    height[i] = h;
  }
}

// The sea has a few fat lighter swirls laid on it, and thumbs have been pressed into it.
const laid = [];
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
    if (land[i] || patch[i] > 0.5) continue;
    height[i] += 0.0058 * rise;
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

/** A quick average over a square, for the shade that collects in creases. */
function soften(field, radius) {
  const pass = (from, to, length, lines, step, stride, wrap) => {
    for (let line = 0; line < lines; line++) {
      const start = line * stride;
      const read = k => from[start + (wrap ? ((k % length) + length) % length : clamp(k, 0, length - 1)) * step];
      let sum = 0;
      for (let k = -radius; k <= radius; k++) sum += read(k);
      for (let k = 0; k < length; k++) {
        to[start + k * step] = sum / (2 * radius + 1);
        sum += read(k + radius + 1) - read(k - radius);
      }
    }
  };
  const across = new Float32Array(W * H);
  const out = new Float32Array(W * H);
  pass(field, across, W, H, 1, W, true);
  pass(across, out, H, W, W, 1, false);
  return out;
}
const around_ = soften(height, 6);

const hex = value => [value >> 16, (value >> 8) & 255, value & 255];
const lime = hex(0x97c43a);
const meadow = hex(0x7db436);
const woodland = hex(0x4f9a30);
const straw = hex(0xc6cc43);
const sand = hex(0xf4c249);
const ochre = hex(0xe8a743);
const brown = hex(0xb47c4a);
const cream = hex(0xf0e8d8);
const river = hex(0x2f7fce);

const paint = Buffer.alloc(W * H * 3);
const shape = Buffer.alloc(W * H * 3);
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const i = y * W + x;
    const colour = [...lime];
    const blend = (to, amount) => { for (let c = 0; c < 3; c++) colour[c] += (to[c] - colour[c]) * amount; };
    blend(meadow, clamp(0.5 + bumps(x, y, 12, 4) * 2.5));
    blend(woodland, smooth(0.25, 0.7, forest[i]) * 0.9);
    blend(straw, smooth(0.04, 0.22, desert[i]));
    blend(sand, smooth(0.3, 0.44, desert[i]));
    blend(ochre, smooth(0.72, 0.86, desert[i]));
    blend(straw, smooth(0.02, 0.14, hills[i]) * 0.8);
    blend(ochre, smooth(0.2, 0.32, hills[i]));
    blend(brown, smooth(0.45, 0.58, hills[i]));
    blend(river, water[i] * (1 - ice[i]));
    blend(cream, ice[i]);
    const shade = (1 + bumps(x, y, 32, 6) * 0.14 + bumps(x, y, 120, 2) * 0.09) * (1 - clamp((around_[i] - height[i]) / 0.004) * 0.3);
    for (let c = 0; c < 3; c++) paint[i * 3 + c] = clamp(colour[c] * shade, 0, 255);
    shape[i * 3] = clamp(Math.round((height[i] - LOW) / SPAN * 255), 0, 255);
    shape[i * 3 + 1] = clamp(Math.round(128 + coast[i] * 16), 0, 255);
    shape[i * 3 + 2] = Math.round(patch[i] * 255);
  }
}
const raw = { width: W, height: H, channels: 3 };
await sharp(shape, { raw }).webp({ lossless: true, effort: 5 }).toFile(`${folder}clay-shape.webp`);
await sharp(paint, { raw }).webp({ quality: 88, effort: 5 }).toFile(`${folder}clay-color.webp`);
console.log('Wrote clay-shape.webp and clay-color.webp');

// ---- The little pieces that stand on top -----------------------------------------------------------

const round = value => Math.round(value * 1e5) / 1e5;
const ground = (lat, lng) => round(1 + height[indexOf(lat, lng)]);
const clear = (lat, lng, gap) => stops.every(stop => Math.hypot((stop.lon - lng) * Math.cos(lat * RAD), stop.lat - lat) > gap);

const peaks = [];
for (const [size, ...corners] of ranges) {
  for (const point of walk(corners, 1.5 + size * 1.1)) {
    const along = Math.hypot(point.east, point.north) || 1;
    const rows = size >= 0.75 ? [0, between(0.7, 1.3) * (random() < 0.5 ? -1 : 1)] : [0];
    for (const [row, aside] of rows.entries()) {
      const lat = point.lat - (point.east / along) * aside + between(-0.3, 0.3);
      const lng = point.lon + (point.north / along) * aside / Math.max(0.3, Math.cos(point.lat * RAD)) + between(-0.3, 0.3);
      if (!land[indexOf(lat, lng)] || !clear(lat, lng, 1.3)) continue;
      const big = size * between(0.8, 1.15) * (row ? 0.65 : 1);
      peaks.push([round(lat), round(lng), ground(lat, lng), round(big), big > 0.62 ? 1 : 0]);
    }
  }
}
const trees = [];
for (let lat = -55; lat < 70; lat += 0.95) {
  const step = 0.95 / Math.cos(lat * RAD);
  for (let lng = -180; lng < 180; lng += step) {
    const [y, x] = [lat + between(-0.4, 0.4), lng + between(-0.4, 0.4) * step / 0.95];
    const i = indexOf(y, x);
    if (forest[i] < 0.55 || coast[i] < 6 || hills[i] > 0.2 || desert[i] > 0.15 || water[i] > 0 || random() > 0.8) continue;
    if (!clear(y, x, 0.9)) continue;
    trees.push([round(y), round(x), ground(y, x), round(between(0.75, 1.25)), Math.abs(y) > 40 ? 0 : 1]);
  }
}
const feet = Object.fromEntries(stops.map(stop => [stop.id, ground(stop.lat, stop.lon)]));
await writeFile(`${folder}clay-props.json`, JSON.stringify({ peaks, trees, feet }));
console.log(`Wrote clay-props.json: ${peaks.length} peaks, ${trees.length} trees`);

const scans = process.argv[2];
if (scans) {
  await sharp(`${scans}/Clay006/Clay006_1K-JPG_NormalGL.jpg`).jpeg({ quality: 84, mozjpeg: true }).toFile(`${folder}smear-normal.jpg`);
  console.log('Wrote smear-normal.jpg');
}
