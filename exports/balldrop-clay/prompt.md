You're improving the clay look of my Ball Drop globe: a year-round ball drop that follows midnight around the world. It has a Real look and a Clay look. The Clay look was rebuilt on December 31 to match my target pictures. Help me get it closer.

WHERE EVERYTHING IS

Project: /Users/db/Documents/GitHub/oblonglabs (Astro + Three.js, on GitHub as oblonggrape/oblonglabs)
Live page: https://oblonggrape.com/balldrop/
Run it: npm install, then npm run dev, then open http://localhost:4321/balldrop/?look=clay

Code
- src/scripts/balldrop/clay.ts: clay shaders, mountains, trees and backdrop. Start here.
- src/scripts/balldrop/globe.ts: the 3D scene, camera, zoom, lights, pins, drop, fireworks, Real/Clay switch
- src/scripts/balldrop/app.ts: countdown, Follow and Stay here, the panel buttons
- src/scripts/balldrop/time.ts: midnight, sunrise and sun position
- src/data/balldrop.ts: the 38 places
- src/pages/balldrop.astro: the page and its styles
- scripts/balldrop-clay.mjs: builds the clay maps, deserts, forests, mountain ranges and rivers
- public/balldrop/: the textures the page loads

Examples and notes (on my Mac only, not on GitHub)
- exports/balldrop-clay/handoff.md: more detail. Read it first.
- exports/balldrop-clay/examples/target-globe.jpg and target-globe-2.jpg: THE TARGET. Make the globe look like this.
- exports/balldrop-clay/examples/reference.jpg: my own clay style, for mood only
- exports/balldrop-clay/examples/video-*.jpg: frames from my clay videos
- exports/balldrop-clay/1-far.jpg, 2-middle.jpg, 3-close.jpg: how the globe looks now
- exports/balldrop-sources/: original NASA images and clay scans
- /Users/db/Documents/GitHub/OGTV/Training Clay/: the original videos

THE GOAL

It should look like a photo of a real hand-made plasticine globe on a stop-motion set, not a digital map with a clay filter.

WHERE MINE STILL FALLS SHORT

- The clay in my pictures is softer and more hand-worked, with visible swirls and strokes in each piece.
- Mountains look small and spiky from far away. Mine should be fat pinched ridges.
- Shadows are faint. A Blender model with baked soft shadows, exported as glTF, may get much closer.
- The drop objects (pickle, acorn, potato, peach, MoonPie, conch shell) are still plain balls.

KEEP

- Accurate coastlines, with places landing at the right latitude and longitude (onGlobe in globe.ts).
- The Real look exactly as it is, plus the Real/Clay switch, the places, the countdown and the drops.
- Smooth on my iPhone, with the clay download under about 5 MB.
- npm test, npm run check and npm run build passing.

HOW TO WORK

- Start with one small area, such as Florida and the sea around it, and show me that before doing the whole globe.
- After each change, screenshot far, middle and close, compare with my reference, and show me.
- For daylight shots, open /balldrop/?look=clay&now=2026-12-31T14:00:00-05:00 and pick Atlanta under Place.
- To remake textures: node scripts/balldrop-clay.mjs exports/balldrop-sources/clay
- Don't push or publish. Pushing main puts it live.
- Ask before spending money on image generation, and never ask me to paste an API key into chat.
