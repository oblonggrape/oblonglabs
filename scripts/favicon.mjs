import { readFile, writeFile } from 'node:fs/promises';
const source = await readFile(new URL('../src/brand/mark.svg', import.meta.url), 'utf8');
const icon = source.replace(/var\(--oblong-(?:upper|lower), #[A-Fa-f0-9]+\)/g, '#000000').replace('aria-hidden="true"', '').replace('><rect', '><rect width="108" height="108" fill="#FFFFFF"/><rect');
await writeFile(new URL('../public/favicon.svg', import.meta.url), icon);
