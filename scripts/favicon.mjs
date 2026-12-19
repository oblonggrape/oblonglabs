import { readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
const source = await readFile(new URL('../src/brand/mark.svg', import.meta.url), 'utf8');
const mark = source.replace(/var\(--oblong-(?:upper|lower), #[A-Fa-f0-9]+\)/g, '#000000').replace('aria-hidden="true"', '');
const icon = mark.replace('><rect', '><rect width="108" height="108" fill="#FFFFFF"/><rect');
const output = name => new URL(`../public/${name}`, import.meta.url).pathname;
await writeFile(output('favicon.svg'), icon);
await Promise.all([
  sharp(Buffer.from(icon)).resize(32, 32).png().toFile(output('favicon.png')),
  sharp(Buffer.from(icon)).resize(180, 180).png().toFile(output('apple-touch-icon.png')),
  sharp(Buffer.from(icon)).resize(512, 512).png().toFile(output('oblong-icon.png')),
]);
// Static sharing artwork references the same canonical geometry as every site logo.
const preview = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<rect width="1200" height="630" fill="#FFFFFF"/>
${mark.replace('<svg ', '<svg x="58" y="145" width="300" height="300" ')}
<text x="390" y="303" font-family="Arial, Helvetica, sans-serif" font-size="84" font-weight="600" letter-spacing="-4" fill="#000000">oblong grape</text>
<text x="395" y="375" font-family="Arial, Helvetica, sans-serif" font-size="32" fill="#000000">A vessel for creativity.</text>
</svg>`;
await sharp(Buffer.from(preview)).png().toFile(output('oblong-preview.png'));
