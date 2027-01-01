// Shrinks NASA's picture of the Earth by day into the two sizes balldrop-clay.mjs models the clay globe from.
// They stay in scripts/earth/ and are never on the site.
// Usage: node scripts/balldrop-textures.mjs <folder holding the NASA original>
//
// The original, from https://assets.science.nasa.gov/content/dam/science/esd/eo/images/
//   bmng/bmng-topography-bathymetry/december/world.topo.bathy.200412.3x21600x10800.jpg
import { mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const source = process.argv[2];
if (!source) throw new Error('Give the folder that holds the NASA original.');
const output = fileURLToPath(new URL('earth/', import.meta.url));
await mkdir(output, { recursive: true });

for (const width of [4096, 8192]) {
  const target = path.join(output, `day-${width}.jpg`);
  await sharp(path.join(source, 'world.topo.bathy.200412.3x21600x10800.jpg'), { limitInputPixels: false })
    .resize(width, width / 2)
    .jpeg({ quality: 82, mozjpeg: true })
    .toFile(target);
  console.log(path.basename(target), ((await stat(target)).size / 1e6).toFixed(1), 'MB');
}
