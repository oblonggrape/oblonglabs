// Build reference-derived relief proxies, not measured depth. No API calls.
// Usage: node scripts/balldrop-hand-marks.mjs <private clay folder containing reference.jpg and tiles/dry.png>
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
const source = process.argv[2];
if (!source) throw new Error('Pass the private clay source folder.');
const size = 512;
const raw = { width: size, height: size, channels: 1 };
const sky = await sharp(`${source}/reference.jpg`).extract({ left: 390, top: 8, width: 240, height: 240 })
  .resize(size, size).greyscale().raw().toBuffer();
const fingers = await sharp(`${source}/tiles/dry.png`).resize(size, size).greyscale().raw().toBuffer();
const skyLight = await sharp(sky, { raw }).blur(28).greyscale().raw().toBuffer();
const skySoft = await sharp(sky, { raw }).blur(2).greyscale().raw().toBuffer();
const fingerLight = await sharp(fingers, { raw }).blur(5).greyscale().raw().toBuffer();
for (const plane of [sky, fingers, skyLight, skySoft, fingerLight]) {
  if (plane.length !== size * size) throw new Error('Expected one channel per material plane');
}
const packed = Buffer.alloc(size * size * 3);
const clamp = n => Math.max(0, Math.min(255, Math.round(n)));
for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
  const i = y * size + x;
  const border = Math.min(1, Math.min(x, y, size - 1 - x, size - 1 - y) / 24);
  const fade = border * border * (3 - 2 * border);
  packed[i * 3] = clamp(128 + (skySoft[i] - skyLight[i]) * 4 * fade);
  packed[i * 3 + 1] = clamp(128 + (fingers[i] - fingerLight[i]) * 7 * fade);
  packed[i * 3 + 2] = 220;
}
const output = fileURLToPath(new URL('../public/balldrop/clay-hand-marks.webp', import.meta.url));
console.log(await sharp(packed, { raw: { width: size, height: size, channels: 3 } })
  .webp({ lossless: true, effort: 6 }).toFile(output));
