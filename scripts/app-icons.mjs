import { mkdir, readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

// Keep the collected originals intact. Each SVG is a portable, self-contained
// copy of the app's real artwork with a transparent app-icon silhouette.
const originals = new URL('../Assets/Website-Icons-2026-12-14/', import.meta.url);
const destination = new URL('../Assets/AppIcons/', import.meta.url);
const icons = ['mapstate', 'chopwell', 'monochromepod', 'aquastate', 'growstate', 'macremote', 'routestate', 'fluxwell', 'earth-16', 'omaha-og7', 'og-grains', 'og-1000'];
await mkdir(destination, { recursive: true });

for (const name of icons) {
  const artwork = (await readFile(new URL(`${name}.png`, originals))).toString('base64');
  // MacRemote's artwork has a second square blue surround outside its actual
  // rounded brown icon. Frame that inner icon rather than rounding the surround.
  const crop = name === 'macremote' ? 102.4 : 0;
  const radius = name === 'macremote' ? 256 : 224;
  const size = 1024 * 1024 / (1024 - 2 * crop);
  const offset = -crop * 1024 / (1024 - 2 * crop);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1024" height="1024" viewBox="0 0 1024 1024">
<defs><clipPath id="app-shape"><rect width="1024" height="1024" rx="${radius}"/></clipPath></defs>
<image x="${offset}" y="${offset}" width="${size}" height="${size}" clip-path="url(#app-shape)" xlink:href="data:image/png;base64,${artwork}"/>
</svg>\n`;
  await writeFile(new URL(`${name}.svg`, destination), svg);
  await sharp(Buffer.from(svg)).png().toFile(new URL(`${name}.png`, destination).pathname);
}

await writeFile(new URL('README.txt', destination), `Website app icons

Use the 1024 x 1024 PNG files for straightforward copying, uploading, or sharing.
They have transparent corners and retain the existing app artwork. The SVG files
are self-contained alternatives with the same artwork and rounded silhouette.
There are no linked images, fonts, or external resources in either format.

The website imports the PNGs and serves optimized small versions automatically.
The original collected PNGs remain in ../Website-Icons-2026-12-14/.
Regenerate these SVGs with: node scripts/app-icons.mjs

No existing dedicated app artwork was found for FileExplorer.

EARTH-16 and OG-1000 use the full-square artwork from their TestFlight builds.
OG Grains (formerly Whole Grains) and Omaha OG7 (formerly Omaha CW7) are adapted
from their earlier app icons. The full squares in ../Website-Icons-2026-12-14/ are
1024 x 1024 with no transparency, ready to use as iOS app icons.
`);
console.log(`Prepared ${icons.length} portable app icons in Assets/AppIcons/.`);
