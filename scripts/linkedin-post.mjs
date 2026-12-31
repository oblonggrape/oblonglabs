// Renders the Oblong Grape LinkedIn post. Edit LINES or THEMES, then: node scripts/linkedin-post.mjs
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const LINES = [
  'Technology at its best',
  'leaves us more room',
  'to express, explore',
  'and create',
];
const THEMES = {
  paper: { surface: '#FFFFFF', ink: '#000000', upper: '#1976D2', lower: '#388E3C', accent: '#1976D2' },
  night: { surface: '#000000', ink: '#FFFFFF', upper: '#FBC02D', lower: '#FFFFFF', accent: '#FBC02D' },
};

const mark = await readFile(new URL('../src/brand/mark.svg', import.meta.url), 'utf8');
const shapes = mark.slice(mark.indexOf('<rect'), mark.lastIndexOf('</svg>'));

// Canvas is 1080x1350 (4:5) with an 88px margin, exported at 2x.
// MARK_* is the visible edge of the two oblongs inside the 108-unit viewBox.
const MARGIN = 88;
const MARK_LEFT = 16.75, MARK_TOP = 23.56, MARK_WIDTH = 74.82;
const scale = 500 / MARK_WIDTH;

const svg = theme => `<svg xmlns="http://www.w3.org/2000/svg" width="2160" height="2700" viewBox="0 0 1080 1350">
<rect width="1080" height="1350" fill="${theme.surface}"/>
<g transform="translate(${MARGIN - MARK_LEFT * scale} ${MARGIN - MARK_TOP * scale}) scale(${scale})">${shapes
  .replace(/var\(--oblong-upper, #[0-9A-Fa-f]+\)/, theme.upper)
  .replace(/var\(--oblong-lower, #[0-9A-Fa-f]+\)/, theme.lower)}</g>
<g font-family="Arial, Helvetica, sans-serif" fill="${theme.ink}">
<g font-size="92" letter-spacing="-4.1">
${LINES.map((line, i) => `<text x="${MARGIN - 4}" y="${724 + i * 102}">${line}${i === LINES.length - 1 ? `<tspan fill="${theme.accent}">.</tspan>` : ''}</text>`).join('\n')}
</g>
<rect x="${MARGIN}" y="1158" width="${1080 - MARGIN * 2}" height="2"/>
<text x="${MARGIN - 1}" y="1242" font-size="52" font-weight="700" letter-spacing="-2.86">oblong grape</text>
<text x="${1080 - MARGIN}" y="1242" font-size="28" text-anchor="end">oblonggrape.com</text>
</g>
</svg>`;

const out = name => new URL(`../Assets/Social/${name}`, import.meta.url).pathname;
await mkdir(out(''), { recursive: true });
for (const [name, theme] of Object.entries(THEMES)) {
  const source = svg(theme);
  await writeFile(out(`linkedin-${name}.svg`), source);
  await sharp(Buffer.from(source)).png().toFile(out(`linkedin-${name}.png`));
}
