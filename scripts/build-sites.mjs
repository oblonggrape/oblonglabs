import { spawnSync } from 'node:child_process';
import { cp, mkdir, access, readdir, readFile, writeFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const origin = new URL(process.env.SITE_URL || 'https://oblonggrape.com').origin;
const products = [
  { slug: 'chopwell', directory: process.env.CHOPWELL_DIR || '.product-sites/chopwell' },
  { slug: 'mapstate', directory: process.env.MAPSTATE_DIR || '.product-sites/mapstate', check: true },
];
function run(directory, script, base) {
  const result = spawnSync('npm', ['run', script], {
    cwd: directory,
    stdio: 'inherit',
    env: { ...process.env, SITE_URL: origin, BASE_PATH: base },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${directory}: ${script} failed`);
}

// Check every source before rebuilding the main output.
for (const product of products) {
  product.directory = path.resolve(root, product.directory);
  await access(path.join(product.directory, 'package.json')).catch(() => {
    throw new Error(`Missing ${product.slug} source at ${product.directory}. See README: Combined product sites.`);
  });
}
run(root, 'build', '/');
for (const product of products) {
  const base = `/${product.slug}/`;
  run(product.directory, 'build', base);
  if (product.check) run(product.directory, 'check:site', base);
  const target = path.join(root, 'dist', product.slug);
  // Refuse to overwrite a future page owned by the main site.
  try {
    await access(target);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    await mkdir(target, { recursive: true });
    await cp(path.join(product.directory, 'dist'), target, { recursive: true });
    continue;
  }
  throw new Error(`Product output conflicts with ${target}`);
}

async function filesIn(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  return (await Promise.all(entries.map(entry => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? filesIn(file) : [file];
  }))).flat();
}
async function isFile(file) {
  try { return (await stat(file)).isFile(); } catch { return false; }
}
const output = path.join(root, 'dist');
// Publish the product sitemap entries in the domain's main sitemap index too.
const sitemapPath = path.join(output, 'sitemap-index.xml');
let sitemap = await readFile(sitemapPath, 'utf8');
for (const { slug } of products) {
  const productIndex = await readFile(path.join(output, slug, 'sitemap-index.xml'), 'utf8');
  const entries = productIndex.match(/<sitemap>[\s\S]*?<\/sitemap>/g);
  if (!entries?.length) throw new Error(`Missing sitemap entries for ${slug}`);
  sitemap = sitemap.replace('</sitemapindex>', `${entries.join('')}</sitemapindex>`);
}
await writeFile(sitemapPath, sitemap);
const failures = [];
let checked = 0;
for (const { slug } of products) {
  for (const file of await filesIn(path.join(output, slug))) {
    if (!file.endsWith('.html')) continue;
    const relative = path.relative(output, file).split(path.sep).join('/');
    const page = new URL(relative.replace(/index\.html$/, ''), `${origin}/`);
    const html = await readFile(file, 'utf8');
    // Canonical/alternate URLs describe a page; they are not asset requests.
    // In particular, Astro's 404.html canonical is /404/, not a real route.
    for (const tag of html.matchAll(/<(?:a|link|img|script|source|video|audio|iframe)\b[^>]*>/g)) {
      if (/^<link\b/.test(tag[0]) && /\brel=["'](?:canonical|alternate)["']/.test(tag[0])) continue;
      const match = tag[0].match(/\b(?:href|src)=["']([^"']+)["']/);
      if (!match) continue;
      const href = match[1].replaceAll('&amp;', '&');
      const url = new URL(href, page);
      if (url.origin !== page.origin) continue;
      const target = path.resolve(output, '.' + decodeURIComponent(url.pathname));
      const insideOutput = target === output || target.startsWith(output + path.sep);
      if (!insideOutput || !(await isFile(target) || await isFile(path.join(target, 'index.html')))) {
        failures.push(`${relative}: missing target ${href}`);
      }
      checked++;
    }
  }
}
if (failures.length) throw new Error(failures.join('\n'));
console.log(`Combined site ready: /chopwell/, /mapstate/, ${checked} product links and assets checked.`);
