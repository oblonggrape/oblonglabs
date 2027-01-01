# Oblong Grape

A static-first Astro + TypeScript studio website, with Starlight for the planned training offering. Read [BRAND.md](./BRAND.md) before changing the identity.

## Development

Use Node 24+ and npm.

```sh
npm install
npm run dev
```

Open the local URL printed by Astro. Production checks:

```sh
npm run check
npm test
npm run build
npm run preview
```

`npm test` exercises the curated color selection algorithm using Node's built-in test runner (Node 22.18+ or 24+). No client framework is required.

## Structure

- `src/pages/`: studio homepage, app directory, Records, about, contact, training and 404.
- `src/content/docs/learning/`: Starlight training content. The existing `/learning/` URL is retained for published links. Add materials and update the sidebar in `astro.config.mjs` as the offering develops.
- `src/components/`: shared logo, wordmark, branding, navigation, footer and product list.
- `src/data/site.ts`: products, optional URLs, screenshot paths, platforms, status, contact and GitHub link. Unset fields do not produce fake links.
- `src/data/videos.ts`: the videos on the OGTV page, newest first.
- `src/pages/balldrop.astro`: the year-round ball drop globe. Stops are listed in `src/data/balldrop.ts`; the globe and timing code is in `src/scripts/balldrop/`. It is always clay: `scripts/balldrop-clay.mjs` models the land from a NASA picture in `scripts/earth/`, which is not on the site.
- `src/brand/mark.svg`: canonical logo geometry.
- `src/brand/colors.ts`: exact runtime palette, accessible semantic themes and shuffled selection algorithm.
- `src/scripts/brand.ts`: site-wide theme application and gesture guards; no framework or network calls.
- `src/styles/global.css`: brand colors, typography, responsive layout and design tokens.
- `Assets/`: original supplied references, preserved unchanged.

Learning is the broader home for educational material. The existing student-access link continues to open the external training portal; its URL and environment configuration are unchanged. The site does not yet implement payments, gated recordings, or a marketplace for other sellers. Add material and purchase access only when the content and delivery flow are ready. Branding mechanics remain documented here rather than in public pages.

## Deployment

Deploy the generated `dist/` directory with any static host. For the complete shared domain, use the combined build below and publish `dist/`. `npm ci && npm run build` builds only the main site. Use each project's committed lockfile when installing dependencies.

`SITE_URL` defaults to `https://oblonggrape.com` so canonical and sharing URLs use the custom domain. The GitHub Pages workflow explicitly builds with that origin and `BASE_PATH=/`. For a subdirectory deployment, also set `BASE_PATH` (for example `/oblong/`) during the build; internal marketing navigation and Starlight use this base.

```sh
SITE_URL=https://oblonggrape.com BASE_PATH=/ npm run build
```

GitHub Pages deployment is configured in `.github/workflows/deploy.yml` for `https://oblonggrape.com/`. `public/CNAME` preserves the custom hostname in the published artifact. Keep the base path at `/` for this domain; the former repository path `/oblonglabs/` breaks navigation and asset requests on the custom domain. In repository Settings → Pages, select **GitHub Actions** as the source. Commit and push the workflow to `main` to deploy; subsequent pushes redeploy automatically. No deployment secrets are required. Configure a static 404 fallback to `404.html` on your host.

## Combined product sites

The main Pages deployment builds the separate `oblonggrape/chopwell-home` and
`oblonggrape/mapstate-home` repositories from `main`, then publishes their output
at `https://oblonggrape.com/chopwell/` and `https://oblonggrape.com/mapstate/`.
Each product keeps its own design, dependencies, assets, and documentation.
The main site's product cards point to these permanent addresses.

The workflow checks out the public product repositories under `.product-sites/`,
installs their locked dependencies, and runs `npm run build:all`. That command
builds the main site at `/`, builds the products with their respective base paths,
checks MapState's documentation and search index, copies both builds into `dist/`,
adds the product sitemaps to the main sitemap index, and checks product page links
and assets against the combined output.
A missing source, failed build, conflicting route, or broken link stops deployment.
The existing standalone product deployments remain available.

To build from the existing local checkouts after installing dependencies in each:

```sh
CHOPWELL_DIR=../chopwell-website MAPSTATE_DIR=../workstate-website/mapstate-home npm run build:all
npm run preview
```

Preview `/`, `/products/`, `/chopwell/`, and `/mapstate/`. `npm run build` remains
available for work on the main site alone; use `build:all` for a complete deployment.
No product source is copied into this repository.

After changing a product repository, push its changes to `main`, then run
**Actions → Deploy website to GitHub Pages → Run workflow** in `oblonglabs` to
refresh the shared domain. A push to the main `oblonglabs` branch also rebuilds
all three sites. Product pushes alone still run their original standalone
workflows; they do not refresh the combined deployment automatically.
The cross-repository checkouts require public product repositories; private
repositories need an appropriately scoped checkout token.

## Company hierarchy

Oblong Grape is the parent creative company. `src/data/divisions.ts` records the
four divisions and the requested project families. Labs (`/labs/`) contains all
technical and experimental applications, including MapState, GrowState, MonochromePod,
GIS consulting and training. Audio (`/audio/`) contains music software and
instruments. Records (`/records/`) contains independent music releases.
Studio (`/studio/`) is a placeholder page for visual art and prints; nothing is
shown or for sale yet.

The primary navigation is Audio, Labs, Records, Studio, About and Contact. The complete
application directory remains at `/products/`; existing `#music`, `#maps`, and
`#other` anchors remain usable. Product groupings come from `src/data/site.ts`.
OG Grains was Whole Grains, and Omaha OG7 was Omaha CW7, until December 2026; `/omaha-cw7/`
redirects to `/omaha-og7/`. Each instrument has a page built from `SynthSite.astro`, with its
TestFlight link read from `src/data/site.ts`. Chopwell leads the Audio catalog; the four
standalone instruments follow Chopwell, then Audio effects contains Fluxwell.
Chopwell is described as a audio workstation in beta. MonochromePod is an
experimental discovery app in Labs. No release dates or
download links are added without confirmed releases. Learning stays a secondary
link near the footer, with existing access configuration retained.

The footer copyright includes a small decorative flag at text height.
`OriginFlag.astro` uses the active Earth Mode ink and surface tokens.

## Records

`/records/` is the studio's music section and uses the shared site layout and
Earth Mode tokens. Primary navigation links to it on every marketing page.
No release entries or artwork are published until confirmed information is added.

`src/data/releases.ts` defines the reusable `Release` structure and the catalog
array. The first catalog number is **OBL001**; continue with OBL002, OBL003, etc.
Each entry requires a unique catalog number, artist, title, and a listening-links
array (which may be empty until real destinations are available). Optional fields
are imported original artwork with alt text and a confirmed YYYY-MM-DD release date.
Keep the array in the desired display order. Do not add sample entries to production.

`src/components/ReleaseCatalog.astro` renders artwork, catalog numbers, artist and
release titles, optional dates, and listening links in responsive rows. It omits
the catalog list entirely while the array is empty; the editorial introduction
remains a complete page without empty release cards or status messages.
Artwork uses Astro's image pipeline and is never recolored by Earth Mode.
Add entries to the data file, then run `npm run check` and the combined production
build before publishing through the existing `oblonglabs` deployment.

## Theme behavior

Eight curated Earth Mode themes update main and inverse surfaces, text, dividers, accents and canonical logo blocks through semantic CSS tokens. No layout, spacing, typography or product artwork changes. `npm test` verifies exact palette endpoints, text contrast (4.5:1), mark/divider contrast (3:1), stored-state validation and repeat avoidance.

Click or tap a non-interactive area to switch. Native/ARIA controls, links, navigation, forms, editable/draggable content, modified clicks, selection gestures, long presses and scrolling are excluded. The hero logo remains an explicit theme button. A Change colors button in the marketing footer and Starlight header supports Enter/Space and screen-reader status announcements. Future custom widgets should use semantic controls or `data-no-theme-switch`.

The active theme and shuffled bag persist in sessionStorage throughout same-tab navigation and history restoration. Refresh advances the shuffled bag to a different approved theme. ThemeHead restores tokens before first paint. Without storage, interaction still works in memory, with the Paper theme as the next document's fallback. Without JavaScript, static Paper colors remain usable.

Transitions cover only color properties for 150ms and turn off for reduced motion. A 280ms gesture commit window protects double/triple-click selection. Refresh also changes the theme; scrolling and returning to a tab do not. Product accent colors, logos and screenshots remain unchanged. The favicon is generated from canonical geometry before dev/build.

## Dependency audit

The initial install reports six moderate advisories in the transitive `css-what` / `css-select` / SVGO dependency chain. npm currently suggests downgrading Astro and Starlight across major versions to avoid that chain; this project does not apply that breaking downgrade or force an unverified parser override. Recheck upstream fixes with `npm audit` before deployment. This site generates static output and does not accept user-supplied SVG or CSS.

Sharing previews use explicit Open Graph metadata, PNG favicons and an Apple touch icon. All assets are generated from the canonical mark by `scripts/favicon.mjs` before dev/build. Messages and other clients may retain older previews for previously shared URLs until their caches expire.

Production styles are embedded with `build.inlineStylesheets: always` so each page carries its styling rather than depending on a separate hashed stylesheet request. The small increase in HTML size is intentional for this compact static site.
