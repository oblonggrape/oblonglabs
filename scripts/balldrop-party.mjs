// Packs the New Year clay art for the /balldrop/ page: one sheet of balls, fireworks and confetti, the 2027
// sign, and a set of clay letters and numbers rolled to match it.
// Usage: node scripts/balldrop-party.mjs <folder of New Year sprites> (macOS, for its rounded font)
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const folder = fileURLToPath(new URL('../public/balldrop/', import.meta.url));
const art = process.argv[2];
if (!art) throw new Error('Say which folder holds the New Year sprites.');

// In the order they sit on the sheet, four to a row. src/scripts/balldrop/party.ts counts on it.
const SPRITES = [
  '01_ball_styles/earth_globe', '01_ball_styles/earth_mode_ball', '01_ball_styles/golden_star_ball', '01_ball_styles/clay_mirror_ball',
  '02_fireworks/gold_chrysanthemum', '02_fireworks/red_peony', '02_fireworks/purple_ring', '02_fireworks/blue_green_palm',
  '03_sparks/multicolor_starburst', '03_sparks/white_blue_crackle', '03_sparks/spark_fountain', '04_confetti/midnight_burst',
  '04_confetti/star_confetti', '04_confetti/earth_mode_confetti', '04_confetti/curled_streamers', '05_midnight_props/2027_clay_numbers',
];
const CELL = 384;

/** The art on its own, trimmed to its edges with any faint haze taken off. */
async function clean(name) {
  const { data, info } = await sharp(`${art}/${name}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let [left, right, top, bottom] = [info.width, 0, info.height, 0];
  for (let i = 0; i < info.width * info.height; i++) {
    const a = Math.min(255, Math.max(0, Math.round((data[i * 4 + 3] - 50) * 1.5)));
    data[i * 4 + 3] = a;
    if (!a) { data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = 0; }
    if (a < 160) continue;
    const [x, y] = [i % info.width, Math.floor(i / info.width)];
    left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
  }
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).extract({ left, top, width: right - left + 1, height: bottom - top + 1 }).png().toBuffer();
}

const clear = { r: 0, g: 0, b: 0, alpha: 0 };
const cells = [];
for (const [n, name] of SPRITES.entries()) {
  const input = await sharp(await clean(name)).resize(CELL - 8, CELL - 8, { fit: 'contain', background: clear }).png().toBuffer();
  cells.push({ input, left: (n % 4) * CELL + 4, top: Math.floor(n / 4) * CELL + 4 });
}
await sharp({ create: { width: 4 * CELL, height: 4 * CELL, channels: 4, background: clear } }).composite(cells)
  .webp({ quality: 84, alphaQuality: 95, effort: 6 }).toFile(`${folder}party.webp`);
await sharp(await clean('05_midnight_props/2027_clay_numbers')).webp({ quality: 88, effort: 6 }).toFile(`${folder}2027.webp`);
console.log(`Packed ${SPRITES.length} sprites`);

// ---- Letters ---------------------------------------------------------------------------------------

// Each is rolled in pale clay and coloured by the page, so one set does for every colour.
const LETTERS = '0123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz.,!’';
const TALL = 300;
const BASE = 226;
const PAD = 14;
const SCALE = 0.75;
const smooth = (from, to, v) => { const t = Math.min(1, Math.max(0, (v - from) / (to - from))); return t * t * (3 - 2 * t); };
let seed = 7;
const lattice = Float32Array.from({ length: 1 << 14 }, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
const at = (x, y) => lattice[(Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) & 16383];
function noise(x, y) {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [smooth(0, 1, x - i), smooth(0, 1, y - j)];
  return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v - 0.5;
}

/** How far each point of a `w` by `h` grid is from the nearest one that `test` picks. */
function distance(w, h, test) {
  const out = new Float32Array(w * h);
  const most = Math.max(w, h);
  const [f, d, v, z] = [new Float64Array(most), new Float64Array(most), new Int32Array(most), new Float64Array(most + 1)];
  const sweep = length => {
    let k = 0; v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
    for (let q = 1; q < length; q++) {
      let s;
      for (;;) {
        s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * (q - v[k]));
        if (s > z[k]) break;
        k--;
      }
      v[++k] = q; z[k] = s; z[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < length; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + f[v[k]]; }
  };
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = test(x, y) ? 0 : 1e9;
    sweep(h);
    for (let y = 0; y < h; y++) out[y * w + x] = d[y];
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = out[y * w + x];
    sweep(w);
    for (let x = 0; x < w; x++) out[y * w + x] = Math.sqrt(d[x]);
  }
  return out;
}

async function roll(letter, n) {
  const wide = 420;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${wide}" height="${TALL}"><text x="${wide / 2}" y="${BASE}" text-anchor="middle"
    font-family="Arial Rounded MT Bold" font-size="250" fill="#fff" stroke="#fff" stroke-width="26" stroke-linejoin="round">${letter}</text></svg>`;
  const mask = await sharp(Buffer.from(svg)).extractChannel(3).raw().toBuffer();
  let [left, right] = [wide, 0];
  for (let i = 0; i < wide * TALL; i++) if (mask[i] > 128) { left = Math.min(left, i % wide); right = Math.max(right, i % wide); }
  const w = right - left + 1 + 2 * PAD;
  const inside = (x, y) => (x + left - PAD >= 0 && x + left - PAD < wide && y >= 0 && y < TALL ? mask[y * wide + x + left - PAD] > 128 : false);
  // How deep each point is in the roll of clay, which gives it its round back.
  const height = new Float32Array(w * TALL);
  const REACH = 30;
  const depth = distance(w, TALL, (x, y) => !inside(x, y));
  for (let y = 0; y < TALL; y++) {
    for (let x = 0; x < w; x++) {
      if (!inside(x, y)) continue;
      const near = Math.min(REACH, depth[y * w + x]);
      const round = Math.sqrt(1 - (1 - near / REACH) ** 2);
      // Thumbs have pressed dents into it, and the surface is a little rough.
      height[y * w + x] = 30 * round + (noise(x / 34 + n * 9, y / 34) * 13 + noise(x / 15 + n * 5, y / 15) * 2.2) * round + noise(x / 2.2, y / 2.2) * 1.1;
    }
  }
  let soft = height;
  for (let pass = 0; pass < 4; pass++) {
    const next = new Float32Array(w * TALL);
    for (let y = 1; y < TALL - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      next[i] = (soft[i] * 2 + soft[i - 1] + soft[i + 1] + soft[i - w] + soft[i + w]) / 6;
    }
    soft = next;
  }
  const rgba = Buffer.alloc(w * TALL * 4);
  for (let y = 1; y < TALL - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const [sx, sy] = [(soft[i + 1] - soft[i - 1]) / 2, (soft[i + w] - soft[i - w]) / 2];
      const long = Math.hypot(sx, sy, 1);
      // Lit from the top left, like the rest of the art.
      const light = Math.max(0, (-sx * -0.45 + -sy * -0.62 + 0.64) / long);
      const shade = Math.min(1, 0.42 + 0.74 * light);
      rgba[i * 4] = rgba[i * 4 + 1] = rgba[i * 4 + 2] = Math.round(shade * 255);
      const m = x + left - PAD;
      rgba[i * 4 + 3] = m >= 0 && m < wide ? mask[y * wide + m] : 0;
    }
  }
  const size = { width: Math.round(w * SCALE), height: TALL * SCALE };
  return { input: await sharp(rgba, { raw: { width: w, height: TALL, channels: 4 } }).resize(size.width, size.height).png().toBuffer(), ...size };
}

const WIDTH = 2048;
const spots = {};
const placed = [];
let [x, y] = [0, 0];
for (const [n, letter] of [...LETTERS].entries()) {
  const { input, width, height } = await roll(letter, n);
  if (x + width > WIDTH) { x = 0; y += height; }
  placed.push({ input, left: x, top: y });
  spots[letter] = [x, y, width];
  x += width;
}
const size = { width: WIDTH, height: y + TALL * SCALE };
await sharp({ create: { ...size, channels: 4, background: clear } }).composite(placed).webp({ quality: 88, alphaQuality: 95, effort: 6 }).toFile(`${folder}clay-letters.webp`);
await writeFile(fileURLToPath(new URL('../src/data/clay-letters.json', import.meta.url)), `${JSON.stringify({ ...size, tall: TALL * SCALE, pad: PAD * SCALE, spots })}\n`);
console.log(`Rolled ${LETTERS.length} letters`);
