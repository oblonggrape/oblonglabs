# Ball Drop: making the clay globe look like real clay

Folder: `/Users/db/Documents/GitHub/oblonglabs`

## Run it

```bash
cd /Users/db/Documents/GitHub/oblonglabs
npm install
npm run dev
```

Then open http://localhost:4321/balldrop/?look=clay

Add `&now=2026-12-31T23:59:45-05:00` to watch New York's drop, or any other moment to rehearse it.

## The goal

Match `exports/balldrop-clay/examples/target-globe.jpg` and `target-globe-2.jpg`: a bright plasticine
globe with raised continents, pinched mountains, little trees, thin rivers and fat swirls in the sea.

`1-far.jpg`, `2-middle.jpg` and `3-close.jpg` beside this note show where it stands.

## How it works now

| File | What it does |
|---|---|
| `scripts/balldrop-clay.mjs` | Makes the height, colour and placement files from the NASA map. Deserts, forests, mountain ranges, rivers and sea swirls are listed here |
| `src/scripts/balldrop/clay.ts` | **Start here for the look.** Globe shader, mountain and tree shapes, backdrop |
| `src/scripts/balldrop/globe.ts` | Camera, zoom limit, studio light, the raised mesh, pins, pole and ball |
| `public/balldrop/clay-*` | `clay-shape.webp` (height, coast distance, swirls), `clay-mix.webp` (which clay goes where), `clay-{sea,land,dry,rock,snow,coast,slate,forest,sand,glacial}.jpg` and `clay-trees.webp` (your textures and eight of your trees), `clay-props.json` |

Remake the maps after changing the script:

```bash
node scripts/balldrop-clay.mjs exports/balldrop-sources/clay
```

## Known weak spots

- Softer and smoother than the target; little visible hand-working inside each piece.
- Mountains read small and spiky from far away.
- Only faint shadows. Baking them in Blender may get closer.
- Pickle, acorn, potato, peach, MoonPie and conch are coloured balls.
- Keep the coastlines and the lat/lon mapping (`onGlobe` in `globe.ts`), or pins and drops land in the wrong places.

## Keep in mind

- `npm test`, `npm run check` and `npm run build` should pass.
- Pushing `main` publishes the site.
- `exports/balldrop-sources/` holds the NASA originals and clay scans. It is deliberately not in git.
