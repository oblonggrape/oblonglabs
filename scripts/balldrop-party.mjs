// Packs the New Year clay art for the /balldrop/ page: one sheet of balls, fireworks and confetti, the 2027
// sign, and a set of clay letters and numbers rolled to match it.
// Usage: node scripts/balldrop-party.mjs <folder of New Year sprites> (macOS, for its rounded font)
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { maskOf, rollMask } from './clay-roll.mjs';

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
async function roll(letter, n) {
  const wide = 420;
  const mask = await maskOf(`<svg xmlns="http://www.w3.org/2000/svg" width="${wide}" height="${TALL}"><text x="${wide / 2}" y="${BASE}" text-anchor="middle"
    font-family="Arial Rounded MT Bold" font-size="250" fill="#fff" stroke="#fff" stroke-width="26" stroke-linejoin="round">${letter}</text></svg>`);
  let [left, right] = [wide, 0];
  for (let i = 0; i < wide * TALL; i++) if (mask[i] > 128) { left = Math.min(left, i % wide); right = Math.max(right, i % wide); }
  const w = right - left + 1 + 2 * PAD;
  const rgba = rollMask(mask, { wide, tall: TALL, left, w, pad: PAD, n });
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
