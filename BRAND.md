# Oblong Grape brand identity

This file is the authoritative brand reference for future work on this website.

## Permanent form

The canonical mark is `src/brand/mark.svg`. Use `Logo.astro` for every site instance. The favicon is generated from this source by `scripts/favicon.mjs`; do not maintain separate hand-drawn geometry.

The mark has exactly two identical solid oblongs: 63 × 29, radius 14.5, in a 108 × 108 viewBox. The upper is at (15, 31), rotated −25° about (46, 45); the lower is at (30, 56), rotated −25° about (61, 70). Never change relative positioning, angle, proportions, rounding, opacity or add effects. Scale the complete mark uniformly.

The visual wordmark is always **oblong grape**, lowercase. It uses `Wordmark.astro`. Font family, semibold weight and tightened spacing are centralized in `src/styles/global.css`. Arial is the provisional system sans serif; the final typeface is pending approval. After approval, replace the wordmark with a canonical outlined SVG. Wordmarks are pure black on white (or pure white on black for future variants).

## Earth Mode

Exact palette: Black `#000000`, White `#FFFFFF`, Water `#1976D2`, Vegetation `#388E3C`, Soil `#795548`, Sunlight `#FBC02D`, Flowers `#C62828`, Wildflowers `#7B1FA2`.

Semantic theme roles and the curated collection live in `src/brand/colors.ts`. CSS defaults and typography tokens live in `src/styles/global.css`. Keep exact palette constants synchronized. Static logo fills and theme endpoints are solid, opaque approved colors. No gradients, outlines, textures or shadows on the mark. Browser interpolation during the requested 150ms transition is the sole transient exception to exact palette endpoints.

## Website-wide variable color

The owner requested website-wide themes, superseding the earlier session logo rotation and fixed white backgrounds. Eight curated themes cover paper, night and the six Earth Mode colors. Assignments include main surface, ink, accent, divider, inverse panel, panel ink/accent and logo blocks. Wordmarks always use pure black or white. All text/accent pairs meet WCAG AA 4.5:1; logo blocks and dividers meet 3:1 against their surface. These are checked by `npm test`.

`src/scripts/brand.ts` applies tokens to the document root so marketing pages and Starlight update together. `ThemeHead.astro` restores the saved theme before first paint. A shuffled bag in sessionStorage avoids the current theme and uses every theme before the next cycle. Refresh advances to another approved theme. Ordinary navigation, tab return, scrolling and back/forward retain the active theme. If storage is unavailable, switching works in memory; cross-document persistence cannot be guaranteed in that environment. The default is the black-on-white Paper theme.

A primary click or short, stationary tap in a non-interactive area advances the theme. Links, navigation, buttons, forms, native and ARIA controls, editable/draggable regions, modified clicks, long presses, scrolling and selection gestures are excluded. Explicit theme controls are the intentional exception: the hero logo and the Change colors button (footer on marketing pages, header in Starlight). They work with native Enter/Space and announce the selected theme through a polite live region. Custom interactive widgets should use semantic controls or opt out with `data-no-theme-switch`.

Pointer tracking never captures pointers, prevents default actions, or disables native touch scrolling. A short delayed commit distinguishes plain content clicks from double/triple-click text selection. Color transitions are 150ms, disabled under `prefers-reduced-motion`. Transition properties exclude geometry, font metrics and spacing. No automatic timer advances themes.

Individual product identities, fixed product accent tokens and screenshots are not recolored or filtered. Brand swatches elsewhere use semantic site tokens.

Keep palette specifications and implementation explanations out of public-facing copy. Document those details here and in README.md. Retain concise accessible names for theme controls.

## Visual principles

Restrained editorial layout, generous whitespace, simple rules, considered typography and useful copy. Avoid ornamental cards, generic stock images, gradients, glass effects and unsupported marketing claims. Product identities remain independent.

## Pending editorial approval

- Provisional Arial typography and final vector wordmark.
- Initial curated logo combinations and draft public copy.
- Official product URLs, screenshots, platforms and status.
- Official contact email, optional GitHub profile and production domain.

Do not invent contact details, links, business history, employees, testimonials or metrics.

## Company and divisions

Oblong Grape is the parent creative company and shared site wordmark. Labs is the
short public name of Oblong Labs: experimental and technical applications, including discovery software,
including GIS, mapping, data management, consulting and training. Oblong Grape Audio
is the music software and instruments family. Oblong Grape Records is the releases
family. Keep the shared logo and Earth Mode system across all three. Primary links
are Audio, Labs, Records, About and Contact; Applications remains the full directory.
