// Rolls a flat shape into a piece of pale clay, round-backed, thumbed and a little rough. Whoever uses it multiplies
// a colour in. Used by balldrop-party.mjs for the letters and balldrop-sky.mjs for the weather.
import sharp from 'sharp';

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

/**
 * `mask` is the shape, `wide` by `tall`, and `left` and `w` say which part of it to roll, with `pad` to spare on
 * each side. `n` gives each piece dents of its own, `reach` is how far in from the edge it goes on rising. Resolves to grey pixels with the shape in their alpha.
 */
export function rollMask(mask, { wide, tall: TALL, left, w, pad: PAD, n, reach: REACH = 30, rough = 1 }) {
  const inside = (x, y) => (x + left - PAD >= 0 && x + left - PAD < wide && y >= 0 && y < TALL ? mask[y * wide + x + left - PAD] > 128 : false);
  // How deep each point is in the roll of clay, which gives it its round back.
  const height = new Float32Array(w * TALL);
  const depth = distance(w, TALL, (x, y) => !inside(x, y));
  for (let y = 0; y < TALL; y++) {
    for (let x = 0; x < w; x++) {
      if (!inside(x, y)) continue;
      const near = Math.min(REACH, depth[y * w + x]);
      const round = Math.sqrt(1 - (1 - near / REACH) ** 2);
      // Thumbs have pressed dents into it, and the surface is a little rough.
      height[y * w + x] = REACH * round + (noise(x / 34 + n * 9, y / 34) * 13 + noise(x / 15 + n * 5, y / 15) * 2.2) * round + noise(x / 2.2, y / 2.2) * 1.1 * rough;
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
  return rgba;
}

/** The shape an SVG draws, as one byte for each pixel. */
export const maskOf = svg => sharp(Buffer.from(svg)).extractChannel(3).raw().toBuffer();
