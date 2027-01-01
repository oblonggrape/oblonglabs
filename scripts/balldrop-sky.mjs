// Rolls the clay weather for /earthmode/: a sun, a moon, clouds and what falls out of them, all on one sheet.
// Usage: node scripts/balldrop-sky.mjs
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { maskOf, rollMask } from './clay-roll.mjs';

const CELL = 300;
const OUT = 176;
const clear = { r: 0, g: 0, b: 0, alpha: 0 };
const [YELLOW, ORANGE, CREAM, WHITE, GREY, DARK, BLUE, ICE] = ['#ffc933', '#f58f2a', '#fbeecb', '#ffffff', '#c3cad6', '#77809a', '#2f8cf0', '#eaf6ff'];

const around = (count, draw) => Array.from({ length: count }, (_, i) => draw(i / count * Math.PI * 2)).join('');
const ball = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
const stick = (x, y, u, v, thick) => `<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="#fff" stroke-width="${thick}" stroke-linecap="round"/>`;
const rays = (x, y, from, to, thick) => around(9, a => stick(x + Math.cos(a) * from, y + Math.sin(a) * from, x + Math.cos(a) * to, y + Math.sin(a) * to, thick));
const sun = (x, y, r) => [[ORANGE, rays(x, y, r * 1.42, r * 1.72, r * 0.36)], [YELLOW, ball(x, y, r)]];
const moon = (x, y, r) => [[CREAM, `<path d="M${x + r * 0.35} ${y - r} A${r} ${r} 0 1 0 ${x + r} ${y + r * 0.35} A${r * 0.82} ${r * 0.82} 0 0 1 ${x + r * 0.35} ${y - r}Z" stroke="#fff" stroke-width="${r * 0.2}" stroke-linejoin="round"/>`]];
/** Balls of clay pressed together, the ones at the front last. */
const cloud = (x, y, s, colour) => [
  [colour, ball(x + 6 * s, y - 30 * s, 50 * s)], [colour, ball(x - 58 * s, y + 8 * s, 40 * s)], [colour, ball(x + 64 * s, y + 6 * s, 42 * s)], [colour, ball(x - 14 * s, y + 14 * s, 42 * s) + ball(x + 28 * s, y + 18 * s, 38 * s)],
];
const drop = (x, y, s) => [BLUE, `<path d="M${x + 9 * s} ${y - 30 * s} C${x + 20 * s} ${y - 6 * s} ${x + 20 * s} ${y + 18 * s} ${x} ${y + 18 * s} C${x - 20 * s} ${y + 18 * s} ${x - 18 * s} ${y - 4 * s} ${x + 9 * s} ${y - 30 * s}Z" stroke="#fff" stroke-width="${6 * s}" stroke-linejoin="round"/>`];
const flake = (x, y, r) => [ICE, around(3, a => stick(x - Math.cos(a / 2) * r, y - Math.sin(a / 2) * r, x + Math.cos(a / 2) * r, y + Math.sin(a / 2) * r, r * 0.62))];

// src/scripts/balldrop/forecast.ts counts on this order, four to a row.
const PIECES = [
  sun(150, 150, 70),
  moon(146, 152, 96),
  [...sun(192, 104, 50), ...cloud(136, 186, 1.05, WHITE)],
  [...moon(198, 100, 62), ...cloud(136, 190, 1.05, WHITE)],
  [...cloud(186, 118, 0.8, GREY), ...cloud(134, 174, 1.15, WHITE)],
  [[GREY, stick(74, 92, 206, 88, 40)], [WHITE, stick(52, 150, 236, 152, 42)], [GREY, stick(92, 210, 222, 212, 40)]],
  [...cloud(150, 112, 1.12, GREY), drop(92, 232, 1.05), drop(150, 246, 1.05), drop(208, 232, 1.05)],
  [...cloud(150, 112, 1.12, WHITE), flake(84, 224, 28), flake(150, 250, 28), flake(216, 224, 28)],
  [[YELLOW, '<path d="M168 150 L112 226 L150 226 L128 284 L204 200 L164 200 L192 150Z" stroke="#fff" stroke-width="14" stroke-linejoin="round"/>'], ...cloud(150, 108, 1.15, DARK)],
  // Pale, to be coloured to match the numbers they stand by.
  [[WHITE, '<circle cx="150" cy="92" r="34" fill="none" stroke="#fff" stroke-width="32"/>']],
  [[WHITE, stick(92, 160, 208, 160, 46)]],
];

let n = 40;
async function part(colour, shape) {
  const mask = await maskOf(`<svg xmlns="http://www.w3.org/2000/svg" width="${CELL}" height="${CELL}" fill="#fff">${shape}</svg>`);
  const rgba = rollMask(mask, { wide: CELL, tall: CELL, left: 0, w: CELL, pad: 0, n: n++, reach: 52, rough: 0.5 });
  const tint = [1, 3, 5].map(i => Number.parseInt(colour.slice(i, i + 2), 16) / 255);
  const shadow = Buffer.alloc(rgba.length);
  for (let i = 0; i < rgba.length; i += 4) {
    for (let c = 0; c < 3; c++) rgba[i + c] = Math.round(rgba[i + c] * tint[c]);
    // Falling a little down and to the right.
    const from = i - (7 * CELL + 4) * 4;
    [shadow[i], shadow[i + 1], shadow[i + 2], shadow[i + 3]] = [20, 24, 60, from < 0 ? 0 : Math.round(rgba[from + 3] * 0.42)];
  }
  const raw = { raw: { width: CELL, height: CELL, channels: 4 } };
  // Each piece rests on the ones behind it.
  const under = await sharp(shadow, raw).blur(5).png().toBuffer();
  return [{ input: under }, { input: await sharp(rgba, raw).png().toBuffer() }];
}

const cells = [];
for (const [i, pieces] of PIECES.entries()) {
  const layers = [];
  for (const [colour, shape] of pieces) layers.push(...await part(colour, shape));
  const whole = await sharp({ create: { width: CELL, height: CELL, channels: 4, background: clear } }).composite(layers).png().toBuffer();
  cells.push({ input: await sharp(whole).resize(OUT, OUT).png().toBuffer(), left: (i % 4) * OUT, top: Math.floor(i / 4) * OUT });
}
const file = fileURLToPath(new URL('../public/balldrop/clay-sky.webp', import.meta.url));
const { size } = await sharp({ create: { width: 4 * OUT, height: 3 * OUT, channels: 4, background: clear } }).composite(cells).webp({ quality: 88, alphaQuality: 95, effort: 6 }).toFile(file);
console.log(`Rolled ${PIECES.length} pieces, ${Math.round(size / 1000)} kB`);
