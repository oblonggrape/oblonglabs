// Presses a sheet of smooth clay for the sky and the planets: broad soft thumb dents, clean in between, and a few
// sharp creases with a raised lip. It repeats both ways. Red and green are how it slopes, blue how much light gets in.
// Usage: node scripts/balldrop-smooth.mjs [picture of it, lit, to look at]
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const SIZE = 1024;
const STEEP = 1;
let seed = 20270101;
const roll = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const between = (a, b) => a + (b - a) * roll();
const high = new Float64Array(SIZE * SIZE);
const at = (x, y) => (((y % SIZE) + SIZE) % SIZE) * SIZE + (((x % SIZE) + SIZE) % SIZE);

/** Smooth lumps that repeat, `cells` of them across. */
function lumps(cells) {
  const lean = Array.from({ length: cells * cells }, () => { const a = roll() * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; });
  const ease = t => t * t * t * (t * (t * 6 - 15) + 10);
  return (x, y) => {
    const [u, v] = [x * cells, y * cells];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const corner = (a, b) => { const [p, q] = lean[(((j + b) % cells) + cells) % cells * cells + (((i + a) % cells) + cells) % cells]; return p * (u - i - a) + q * (v - j - b); };
    const [s, t] = [ease(u - i), ease(v - j)];
    return (corner(0, 0) * (1 - s) + corner(1, 0) * s) * (1 - t) + (corner(0, 1) * (1 - s) + corner(1, 1) * s) * t;
  };
}
// Rolled out nearly flat, then worked with the flat of the thumb, which leaves soft ridges where one push met the next.
const [broad, pushA, pushB, mid, small, drag] = [lumps(3), lumps(4), lumps(4), lumps(7), lumps(13), lumps(5)];
for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
  const [s, t] = [x / SIZE, y / SIZE];
  const [u, v] = [s + 0.05 * pushA(s, t), t + 0.07 * pushB(s, t)];
  const ridge = (value, soft) => Math.sqrt(value * value + soft * soft);
  high[at(x, y)] = 0.021 * broad(u, v) - 0.021 * ridge(mid(u, v), 0.05) - 0.0062 * ridge(small(u, v), 0.07) * (0.5 + drag(s, t)) + 0.006 * drag(u, v);
}
/** Works on a patch of it, measured in shares of the sheet from the middle of the patch. */
function press(cx, cy, reach, change) {
  const [px, py, r] = [Math.round(cx * SIZE), Math.round(cy * SIZE), Math.ceil(reach * SIZE)];
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) high[at(px + x, py + y)] += change(x / SIZE, y / SIZE);
}
// Where a thumb went in: a long shallow dish, steeper on the side it pushed towards.
for (let i = 0; i < 44; i++) {
  const [turn, long, wide, deep] = [between(-0.9, 0.9), between(0.05, 0.13), between(0.03, 0.06), between(0.0015, 0.0042)];
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  press(roll(), roll(), 0.26, (x, y) => {
    const [a, b] = [(x * c + y * s) / long, (y * c - x * s) / wide];
    const side = b > 0 ? b * 1.75 : b * 0.8;
    return -deep * Math.exp(-a * a - side * side) + deep * 0.3 * Math.exp(-a * a - (side - 1.9) ** 2);
  });
}
// Creases: where the clay folded over itself a little. Sharp on one side, rolling away on the other, deepest off centre,
// wandering, and running out to nothing at both ends.
const waver = lumps(24);
for (let i = 0; i < 34; i++) {
  const [turn, half, bend, heavy] = [between(-1.0, 1.0) + (roll() < 0.6 ? 0 : Math.PI), between(0.012, 0.07) * between(0.6, 1), between(-5, 5), between(-0.5, 0.5)];
  const deep = between(0.0035, 0.0075) * Math.min(1, half / 0.035);
  const [c, s, cx, cy] = [Math.cos(turn), Math.sin(turn), roll(), roll()];
  press(cx, cy, 0.16, (x, y) => {
    const a = (x * c + y * s) / half;
    if (Math.abs(a) >= 1.25) return 0;
    const b = y * c - x * s - bend * (a * half) ** 2 - 0.007 * waver(cx + x, cy + y);
    const run = Math.max(0, 1 - (a / 1.25) ** 2) ** 2.4 * (1 + heavy * a);
    const thin = 0.0016 + 0.0022 * run;
    const cut = b < 0 ? Math.exp(-((b / thin) ** 2)) : Math.exp(-b / (0.005 + 0.016 * run));
    const lip = b < 0 ? Math.exp(-(((b + 0.011) / 0.0085) ** 2)) : 0;
    return deep * run * (0.42 * lip - cut);
  });
}
// A nail caught it here and there.
for (let i = 0; i < 9; i++) { const r = between(0.0022, 0.0038); press(roll(), roll(), 0.03, (x, y) => -0.5 * r * Math.exp(-(x * x + y * y * 1.8) / (r * r))); }

/** Rubs it over, across and then down. */
function rubbed(source, wide) {
  const r = Math.ceil(wide * 2.5);
  const weights = Array.from({ length: r * 2 + 1 }, (_, i) => Math.exp(-(((i - r) / wide) ** 2)));
  const total = weights.reduce((a, b) => a + b);
  let from = source;
  for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const to = new Float64Array(from.length);
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      let sum = 0;
      for (let k = -r; k <= r; k++) sum += weights[k + r] * from[at(x + dx * k, y + dy * k)];
      to[at(x, y)] = sum / total;
    }
    from = to;
  }
  return from;
}
const clean = rubbed(high, 1.5);
const [near, wide] = [rubbed(clean, 6), rubbed(clean, 20)];
const data = Buffer.alloc(SIZE * SIZE * 3);
const lit = Buffer.alloc(SIZE * SIZE * 3);
const byte = value => Math.max(0, Math.min(255, Math.round(value)));
for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
  const i = at(x, y);
  const [u, v] = [(clean[at(x + 1, y)] - clean[at(x - 1, y)]) * SIZE / 2, (clean[at(x, y + 1)] - clean[at(x, y - 1)]) * SIZE / 2];
  const shut = Math.max(0, near[i] - clean[i]) * 190 + Math.max(0, wide[i] - clean[i]) * 45;
  const open = Math.max(0.2, 1 - shut);
  // A hair of noise, so that the gentlest slopes do not show steps.
  const grain = () => Math.random() - 0.5;
  data.set([byte(127.5 + u / STEEP * 127.5 + grain()), byte(127.5 + v / STEEP * 127.5 + grain()), byte(open * 255)], i * 3);
  const shade = Math.max(0, (u * 0.5 + v * 0.62 + 0.75) / Math.hypot(u, v, 1) / 1.095) * open;
  lit.set([0x5a, 0x50, 0xa8].map(c => byte(c * (0.35 + 0.8 * shade))), i * 3);
}
const raw = { raw: { width: SIZE, height: SIZE, channels: 3 } };
const out = fileURLToPath(new URL('../public/balldrop/clay-smooth.webp', import.meta.url));
console.log((await sharp(data, raw).webp({ quality: 92, smartSubsample: true, effort: 6 }).toFile(out)).size, 'bytes');
if (process.argv[2]) await sharp(lit, raw).png().toFile(process.argv[2]);
