// Shrinks NASA's Earth images into the textures the /balldrop/ globe loads.
// Usage: node scripts/balldrop-textures.mjs <folder holding the NASA originals>
//
// Originals, from https://assets.science.nasa.gov/content/dam/science/esd/eo/images/
//   bmng/bmng-topography-bathymetry/december/world.topo.bathy.200412.3x21600x10800.jpg
//   imagerecords/144000/144898/BlackMarble_2016_3km.jpg
import { mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const source = process.argv[2];
if (!source) throw new Error('Give the folder that holds the NASA originals.');
const output = fileURLToPath(new URL('../public/balldrop/', import.meta.url));
await mkdir(output, { recursive: true });

const maps = [
  { name: 'day', file: 'world.topo.bathy.200412.3x21600x10800.jpg' },
  { name: 'night', file: 'BlackMarble_2016_3km.jpg' },
];
for (const { name, file } of maps) {
  for (const width of [2048, 4096, 8192]) {
    const target = path.join(output, `${name}-${width}.jpg`);
    await sharp(path.join(source, file), { limitInputPixels: false })
      .resize(width, width / 2)
      .jpeg({ quality: 82, mozjpeg: true })
      .toFile(target);
    console.log(path.basename(target), ((await stat(target)).size / 1e6).toFixed(1), 'MB');
  }
}
