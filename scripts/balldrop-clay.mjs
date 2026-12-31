// Makes the clay globe's textures: pieces of coloured clay cut from the NASA day map, and surfaces from
// scanned clay and a clay reference picture.
// Usage: node scripts/balldrop-clay.mjs [folder of scanned clay] [clay reference picture, 1536x1024]
//
// The scans are ambientCG's Clay006 and Clay007 (1K JPG, CC0, https://ambientcg.com), each unzipped
// into a folder of its own name. Leave the folder out to remake only the two maps.
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { stops } from '../src/data/balldrop.ts';

const folder = fileURLToPath(new URL('../public/balldrop/', import.meta.url));
const W = 2048;
const H = 1024;
// Sea, forest, grass, sand, rock and snow. The page holds their colours (src/scripts/balldrop/clay.ts).
const KINDS = 6;
const SEA = 0;

const source = await sharp(`${folder}day-4096.jpg`).resize(W, H).median(3).removeAlpha().raw().toBuffer();
let kinds = new Uint8Array(W * H);
for (let i = 0; i < W * H; i++) {
  const [r, g, b] = [source[i * 3], source[i * 3 + 1], source[i * 3 + 2]];
  const light = (r + g + b) / 3;
  if (Math.min(r, g, b) > 165 && Math.max(r, g, b) - Math.min(r, g, b) < 45) kinds[i] = 5;
  else if (b > r * 1.25 && b >= g * 0.95) kinds[i] = SEA;
  else if (r > 115 && r > g * 1.04) kinds[i] = 3;
  else if (g >= r && light < 55) kinds[i] = 1;
  else if (g >= r * 0.93) kinds[i] = 2;
  else kinds[i] = 4;
}

// Each pixel takes the most common kind around it, which rounds off the fine detail.
const smoothed = new Uint8Array(W * H);
const tally = new Uint16Array(KINDS);
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    tally.fill(0);
    for (let dy = -3; dy <= 3; dy++) {
      const row = Math.min(H - 1, Math.max(0, y + dy)) * W;
      for (let dx = -3; dx <= 3; dx++) tally[kinds[row + ((x + dx + W) % W)]]++;
    }
    let best = 0;
    for (let k = 1; k < KINDS; k++) if (tally[k] > tally[best]) best = k;
    smoothed[y * W + x] = best;
  }
}
kinds = smoothed;

// Islands too small to survive still get a dab of clay to stand on.
for (const stop of stops) {
  const cx = Math.round((stop.lon + 180) / 360 * W);
  const cy = Math.round((90 - stop.lat) / 180 * H);
  const around = [];
  for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
    if (dx * dx + dy * dy <= 36) around.push({ i: (cy + dy) * W + ((cx + dx + W) % W), near: dx * dx + dy * dy <= 16 });
  }
  if (around.filter(({ i }) => kinds[i] === SEA).length > around.length * 0.8) {
    for (const { i, near } of around) if (near) kinds[i] = 2;
  }
}

const raw = { width: W, height: H, channels: 1 };
const mask = (test, width, blur) => sharp(Buffer.from(kinds.map(kind => (test(kind) ? 255 : 0))), { raw })
  .blur(blur).resize(width, width / 2).toColourspace('b-w').raw().toBuffer();

// One soft-edged map per kind, three to a picture. The page takes whichever is strongest at each
// point, which keeps every edge crisp however close you zoom.
const soft = await Promise.all(Array.from({ length: KINDS }, (_, kind) => mask(k => k === kind, W, 2.4)));
for (const [name, first] of [['clay-pieces-a', 0], ['clay-pieces-b', 3]]) {
  const packed = Buffer.alloc(W * H * 3);
  for (let i = 0; i < W * H; i++) for (let channel = 0; channel < 3; channel++) packed[i * 3 + channel] = soft[first + channel][i];
  await sharp(packed, { raw: { width: W, height: H, channels: 3 } })
    .jpeg({ quality: 92, chromaSubsampling: '4:4:4', mozjpeg: true }).toFile(`${folder}${name}.jpg`);
}
console.log('Wrote clay-pieces-a.jpg and clay-pieces-b.jpg');

const save = (image, name) => image.jpeg({ quality: 84, mozjpeg: true }).toFile(`${folder}${name}.jpg`);
const [scans, reference] = process.argv.slice(2);
if (scans) {
  const scan = (id, map) => sharp(`${scans}/${id}/${id}_1K-JPG_${map}.jpg`);
  await save(scan('Clay006', 'NormalGL'), 'smear-normal');
  await save(scan('Clay007', 'NormalGL'), 'sea-normal');
  console.log('Wrote smear-normal.jpg and sea-normal.jpg');
}

if (reference) {
  // The open stretch of grey sky, with its dents and nicks.
  const sky = () => sharp(reference).extract({ left: 380, top: 8, width: 620, height: 250 });

  // Dents: the sky with its broad light and shade taken out.
  const size = { width: 512, height: 256, channels: 1 };
  const sharpGrey = await sky().resize(size.width, size.height, { fit: 'fill' }).toColourspace('b-w').raw().toBuffer();
  const broad = await sharp(sharpGrey, { raw: size }).blur(10).toColourspace('b-w').raw().toBuffer();
  const dents = Buffer.from(sharpGrey.map((value, i) => Math.min(255, Math.max(0, 128 + (value - broad[i]) * 3))));
  await save(sharp(dents, { raw: size }), 'dent-tone');

  // A wall of the same clay for the sky, pale grey so the page can tint it by time of day. Mirroring hides the joins.
  const tile = await sky().greyscale().linear(1.35, 4).png().toBuffer();
  const mirrored = [];
  for (let row = 0; row < 4; row++) for (let column = 0; column < 2; column++) {
    let piece = sharp(tile);
    if (row % 2) piece = piece.flip();
    if (column % 2) piece = piece.flop();
    mirrored.push({ input: await piece.toBuffer(), left: column * 620, top: row * 250 });
  }
  await save(sharp({ create: { width: 1240, height: 1000, channels: 3, background: '#fff' } }).composite(mirrored), 'sky');

  // The clay sun, cut out round its edge.
  const cut = Buffer.from('<svg width="250" height="262"><ellipse cx="125" cy="131" rx="120" ry="127" fill="#fff"/></svg>');
  await sharp(reference).extract({ left: 1030, top: 42, width: 250, height: 262 })
    .composite([{ input: cut, blend: 'dest-in' }]).png({ palette: true }).toFile(`${folder}sun.png`);
  console.log('Wrote dent-tone.jpg, sky.jpg and sun.png');
}
