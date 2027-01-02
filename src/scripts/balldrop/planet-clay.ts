// What the Moon and the planets are made of: two clays kneaded together, strips wrapped round, and every sea, crater,
// canyon and volcano pressed in about where it really is. The marks are worked out for each point you can see, so they
// stay sharp however close you come, and `heightOn` says how high the ground is for whoever stands there.
import * as THREE from 'three';
import { clayey, paintedClay, smudges } from './clay-stuff';
import type { Caster } from './shadows';

const { clamp, degToRad, smoothstep } = THREE.MathUtils;
type Place = readonly [lat: number, lon: number];

/** Something pressed in, laid on or drawn up, round or drawn out from one place to another. Sizes are in the planet's radii. */
interface Mark {
  at: Place;
  to?: Place;
  wide: number;
  /** How far it is pressed in, below 0, or laid on. */
  press?: number;
  color?: number;
  /** How high the clay was pushed up round the edge of it. */
  rim?: number;
  /** A mound drawn up with the fingers, `press` high, in place of a flat piece. */
  hill?: boolean;
  /** So many bright streaks, thrown out as far as `wide`. */
  rays?: number;
}
interface Recipe {
  /** Two clays, kneaded together. */
  clay: readonly [number, number];
  /** Strips wrapped round it, from the top down: how far up each one ends, and its colour. */
  strips?: readonly (readonly [down: number, color: number])[];
  /** How much the strips wander: in slow bends and in quick ones. */
  stir?: readonly [number, number];
  /** How streaky the clay in the strips is. */
  streaks?: number;
  /** Little pits all over, from 0 to 1. */
  pits?: number;
  /** How far from round it was patted. */
  rough?: number;
  marks?: readonly Mark[];
  /** A six-sided top, as Saturn has. */
  six?: boolean;
  /** It has hoops, which throw a shadow. */
  hooped?: boolean;
  /** Which side is turned to whoever comes to see it. */
  front?: number;
}

const pit = (lat: number, lon: number, wide: number, more: Partial<Mark> = {}): Mark => ({ at: [lat, lon], wide, press: -wide * 0.42, rim: wide * 0.2, ...more });
const sea = (at: Place, wide: number, color: number, more: Partial<Mark> = {}): Mark => ({ at, wide, color, press: -0.014, ...more });
const hill = (lat: number, lon: number, wide: number, tall: number, color?: number): Mark => ({ at: [lat, lon], wide, press: tall, hill: true, color });

const [MARE, FARSIDE, RAY] = [0xa79b8b, 0xd6c8ac, 0xfffaf0];
const [DUSK, CANYON, PALE] = [0x8f4430, 0x71301f, 0xe3a06c];
const STREAK = 0xeef5ff;

export const RECIPES = {
  Moon: {
    clay: [0xf6ead0, 0xe2d4b8], pits: 0.5, rough: 0.012,
    marks: [
      // Oldest first: the big basins, then the seas that ran into them, then whatever fell on top.
      sea([-53, -169], 0.62, FARSIDE, { press: -0.03 }), sea([-19, -93], 0.16, FARSIDE, { press: -0.012, rim: 0.016 }), sea([-19, -93], 0.075, MARE, { rim: 0.008 }),
      sea([34, -17], 0.33, MARE, { press: -0.022, rim: 0.006 }), sea([27, 18], 0.2, MARE, { press: -0.02, rim: 0.005 }), sea([8, 31], 0.235, MARE), sea([17, 59], 0.125, 0x9a8e80, { press: -0.022, rim: 0.008 }),
      sea([-4, 52], 0.17, MARE, { to: [-11, 50] }), sea([-15, 35], 0.1, MARE, { rim: 0.007 }), sea([36, -52], 0.19, MARE, { to: [-6, -48] }), sea([-20, -17], 0.19, MARE, { to: [-9, -28] }),
      sea([-24, -39], 0.115, 0x9a8e80, { rim: 0.007 }), sea([57, -28], 0.05, MARE, { to: [55, 28] }), sea([27, 148], 0.1, MARE, { rim: 0.01 }),
      { at: [-43, -11], wide: 0.95, color: RAY, rays: 11 }, { at: [10, -20], wide: 0.4, color: RAY, rays: 9 }, { at: [8, -38], wide: 0.24, color: RAY, rays: 7 },
      pit(-43, -11, 0.07, { color: RAY }), pit(10, -20, 0.065), pit(8, -38, 0.042), pit(24, -47, 0.045, { color: 0xffffff }), pit(52, -9, 0.055, { color: 0x8d8376, rim: 0.012 }),
      pit(-58, -14, 0.1, { press: -0.028 }), pit(-9, -2, 0.072, { press: -0.02 }), pit(-9, 61, 0.062), pit(-11, 26, 0.055), pit(-25, 60, 0.07), pit(-5, -68, 0.075, { color: 0x8d8376, press: -0.018 }),
      pit(-20, 129, 0.08, { color: 0x8d8376 }), pit(3, -129, 0.15, { press: -0.03 }), pit(-4, -157, 0.125, { press: -0.03 }), pit(-20, 149, 0.095), pit(-36, -152, 0.14, { press: -0.03 }), pit(6, 141, 0.11, { press: -0.03 }), pit(47, 44, 0.05),
    ],
  },
  Mercury: {
    clay: [0xb19477, 0x7c6555], pits: 0.85, rough: 0.014, front: 20,
    marks: [
      sea([30, 163], 0.33, 0xc9a67c, { press: -0.026, rim: 0.014 }), sea([-33, 88], 0.16, 0x94775f, { press: -0.03, rim: 0.012 }), sea([62, 40], 0.5, 0xa88a6d, { press: -0.008 }),
      { at: [58, 17], wide: 1.05, color: 0xe6d3b8, rays: 12 }, { at: [-34, 13], wide: 0.6, color: 0xe6d3b8, rays: 9 }, { at: [-11, -31], wide: 0.38, color: 0xe6d3b8, rays: 8 },
      pit(58, 17, 0.055, { color: 0xf1e2cb }), pit(-34, 13, 0.05, { color: 0xf1e2cb }), pit(-11, -31, 0.05, { color: 0xf1e2cb }),
      pit(-20, -124, 0.16, { press: -0.03 }), pit(-16, -164, 0.1), pit(28, 58, 0.09, { color: 0x8a6f5a }), pit(49, -152, 0.1), pit(-20, -76, 0.1), pit(14, -86, 0.075), pit(-45, -109, 0.075),
      pit(-45, -177, 0.11), pit(-66, -22, 0.08), pit(-18, -52, 0.085), pit(8, 20, 0.07), pit(-8, 48, 0.1, { press: -0.026 }), pit(22, -8, 0.085), pit(-58, 52, 0.09), pit(4, -12, 0.045), pit(38, -22, 0.06), pit(-24, 36, 0.05), pit(12, 36, 0.04),
    ],
  },
  Venus: {
    // Nothing but cloud, all the way round, blown into a sideways Y.
    clay: [0xf3dfa8, 0xe3b063], stir: [0.13, 0.03], streaks: 0.16, rough: 0.008,
    strips: [[1, 0xf7e9bf], [0.84, 0xe6b76c], [0.62, 0xf6e2a9], [0.44, 0xd99a50], [0.3, 0xf1cf8a], [0.12, 0xf9edc8], [-0.08, 0xe0a658], [-0.24, 0xf5dfa4], [-0.46, 0xdb9f54], [-0.6, 0xf3d695], [-0.82, 0xe9bd74]],
    marks: [{ at: [4, 30], to: [20, -24], wide: 0.06, color: 0xfbf2d6 }, { at: [-2, 26], to: [-24, -20], wide: 0.05, color: 0xfbf2d6 }, { at: [1, 62], to: [2, 26], wide: 0.055, color: 0xfbf2d6 }, { at: [38, 60], to: [30, 108], wide: 0.05, color: 0xd4924a }, { at: [-36, -70], to: [-28, -120], wide: 0.055, color: 0xd4924a }],
  },
  Mars: {
    clay: [0xd9733f, 0xad4c2d], pits: 0.3, rough: 0.012, front: -78,
    marks: [
      sea([45, -32], 0.2, DUSK, { to: [52, -10], press: -0.008 }), sea([20, 70], 0.1, DUSK, { to: [0, 67], press: -0.008 }), sea([-18, 92], 0.1, DUSK, { to: [-14, 122], press: -0.008 }), sea([-16, 132], 0.1, DUSK, { to: [-32, 168], press: -0.008 }),
      sea([-28, -166], 0.09, DUSK, { to: [-36, -138], press: -0.008 }), sea([-24, -50], 0.15, DUSK, { to: [-26, -18], press: -0.008 }), sea([-9, 38], 0.055, DUSK, { to: [-4, 2], press: -0.008 }), sea([-27, -84], 0.055, 0x9c4a30, { press: -0.006 }),
      sea([-42, 70], 0.34, PALE, { press: -0.045, rim: 0.012 }), sea([-50, -43], 0.17, PALE, { press: -0.035, rim: 0.012 }), sea([13, 87], 0.15, 0xd9743c, { press: -0.014 }),
      // The Tharsis bulge with its three volcanoes in a row, Olympus off to the side, and Elysium on the other side.
      hill(2, -106, 0.6, 0.03), hill(18.6, -134, 0.17, 0.1, 0xcf6b3b), hill(11.5, -104, 0.1, 0.062), hill(1, -113, 0.09, 0.056), hill(-9, -121, 0.1, 0.06), hill(25, 147, 0.12, 0.06),
      pit(18.6, -134, 0.036, { press: -0.022, color: 0x9a4327, rim: 0.004 }), pit(11.5, -104, 0.024, { press: -0.014 }), pit(1, -113, 0.022, { press: -0.014 }), pit(-9, -121, 0.03, { press: -0.014 }), pit(25, 147, 0.024, { press: -0.012 }),
      // The great canyon, with the maze at one end of it and the side canyons.
      { at: [-7, -99], to: [-11, -38], wide: 0.062, press: -0.05, color: CANYON }, { at: [-4, -80], to: [-3, -62], wide: 0.04, press: -0.03, color: CANYON }, { at: [-6, -102], wide: 0.055, press: -0.022, color: 0x85392a }, { at: [-8, -42], to: [2, -34], wide: 0.03, press: -0.02, color: 0x85392a },
      pit(-3, 17, 0.07), pit(-14, 55, 0.07), pit(23, 32, 0.065), pit(-40, -158, 0.06), pit(50, 29, 0.05), pit(-51, -31, 0.05), pit(8, -48, 0.045),
      // Ice at both ends.
      { at: [90, 0], wide: 0.4, press: 0.022, color: 0xfff6e8 }, { at: [-87, -40], wide: 0.24, press: 0.02, color: 0xfff6e8 },
    ],
  },
  Jupiter: {
    clay: [0xf4e6cd, 0xe3b27c], stir: [0.02, 0.016], streaks: 0.2, rough: 0.007, front: 30,
    strips: [[1, 0xa98a6c], [0.9, 0xc4a07a], [0.72, 0xe2c49c], [0.56, 0xb98860], [0.46, 0xf0dfc2], [0.31, 0x9c4f2e], [0.12, 0xf7ead2], [-0.02, 0xe3b27c], [-0.07, 0xf7ead2], [-0.17, 0xa9582f], [-0.38, 0xf0dec0], [-0.56, 0xc39a72], [-0.66, 0xe6d0ac], [-0.84, 0xa88c6e]],
    marks: [
      // Blue-grey plumes trailing down from the edge of the northern belt.
      { at: [8, 64], to: [2, 44], wide: 0.022, press: 0.005, color: 0xa3a9a6 }, { at: [8, 28], to: [2, 9], wide: 0.022, press: 0.005, color: 0xa3a9a6 }, { at: [8, -12], to: [1, -30], wide: 0.022, press: 0.005, color: 0xa3a9a6 }, { at: [8, -56], to: [2, -75], wide: 0.022, press: 0.005, color: 0xa3a9a6 }, { at: [8, 124], to: [2, 104], wide: 0.022, press: 0.005, color: 0xa3a9a6 }, { at: [8, -136], to: [2, -156], wide: 0.022, press: 0.005, color: 0xa3a9a6 },
      // The string of pearls.
      ...[-62, -41, -19, 4, 75, 98, 121].map((lon): Mark => ({ at: [-37, lon], to: [-37, lon + 8], wide: 0.036, press: 0.012, color: 0xfdf6e6 })),
      // The Great Red Spot, lying in its white hollow, with the clay all stirred up behind it.
      { at: [-22, -8], to: [-20, 10], wide: 0.03, color: 0xf7ead2 }, { at: [-17, -18], to: [-19, 2], wide: 0.022, color: 0xf7ead2 },
      ...[[0.185, 0.004, 0xf9eed8], [0.14, 0.018, 0xc9573a], [0.1, 0.007, 0xb5432a], [0.06, 0.007, 0xcd6443], [0.025, 0.005, 0xb5432a]].map(([wide, press, color]): Mark => ({ at: [-22, 35 - 108 * wide!], to: [-22, 35 + 108 * wide!], wide: wide!, press, color })),
      { at: [14, -95], to: [14, -88], wide: 0.03, press: 0.008, color: 0x7a3520 }, { at: [40, 50], to: [40, 56], wide: 0.03, press: 0.008, color: 0xfdf6e6 },
    ],
  },
  Saturn: {
    clay: [0xefd9a5, 0xe2c184], stir: [0.008, 0.005], streaks: 0.12, rough: 0.006, six: true, hooped: true, front: 0,
    strips: [[1, 0xa98f58], [0.972, 0xc2a768], [0.9, 0xd6bb80], [0.74, 0xe6cd95], [0.52, 0xf1ddab], [0.36, 0xd9b878], [0.26, 0xf0d9a0], [0.1, 0xf8e8c0], [-0.12, 0xe2c184], [-0.26, 0xf0dba8], [-0.44, 0xd6b676], [-0.58, 0xe6cd95], [-0.8, 0xc2a368]],
    marks: [{ at: [34, 40], to: [34, 50], wide: 0.03, press: 0.008, color: 0xfff6dd }, { at: [-36, -60], to: [-36, -46], wide: 0.03, press: 0.008, color: 0xfff6dd }],
  },
  Uranus: {
    clay: [0xa2e2dd, 0x84cdd0], stir: [0.012, 0.006], streaks: 0.08, rough: 0.008,
    strips: [[1, 0xe2f7ef], [0.93, 0xcdf0ea], [0.72, 0xb0e6e0], [0.45, 0x97dad8], [0.1, 0x83cccf], [-0.3, 0x93d6d6], [-0.7, 0x78bfc6]],
    marks: [{ at: [32, 20], to: [34, 42], wide: 0.028, press: 0.007, color: 0xf4fffb }, { at: [45, -110], to: [44, -88], wide: 0.03, press: 0.007, color: 0xf4fffb }, { at: [24, 130], to: [24, 142], wide: 0.035, press: -0.008, color: 0x5aa9b6 }, { at: [16, -60], to: [17, -44], wide: 0.022, press: 0.006, color: 0xf4fffb }],
  },
  Neptune: {
    clay: [0x3b6fe0, 0x2a4db4], stir: [0.02, 0.012], streaks: 0.14, rough: 0.008, front: 12,
    strips: [[1, 0x2f59c4], [0.78, 0x3f78e6], [0.5, 0x3263d2], [0.26, 0x4a88ee], [0.02, 0x356ada], [-0.22, 0x2b54bf], [-0.5, 0x3d74e0], [-0.74, 0x2747a6]],
    marks: [
      { at: [-21, 0], to: [-21, 32], wide: 0.15, press: -0.02, color: 0x1e3c98 }, { at: [-21, 7], to: [-21, 25], wide: 0.08, press: -0.008, color: 0x182f7c },
      { at: [-33, 4], to: [-34, 30], wide: 0.022, press: 0.012, color: STREAK }, { at: [-29, 30], to: [-31, 42], wide: 0.016, press: 0.01, color: STREAK },
      { at: [22, -32], to: [25, -2], wide: 0.02, press: 0.012, color: STREAK }, { at: [29, -24], to: [31, -8], wide: 0.014, press: 0.01, color: STREAK }, { at: [-42, -50], to: [-41, -36], wide: 0.03, press: 0.014, color: STREAK }, { at: [-54, 16], to: [-54, 24], wide: 0.05, press: -0.014, color: 0x1e3c98 },
      { at: [12, 100], to: [14, 130], wide: 0.02, press: 0.012, color: STREAK }, { at: [-26, -150], to: [-24, -120], wide: 0.022, press: 0.012, color: STREAK },
    ],
  },
  // ---- Jupiter's four big moons
  Io: {
    clay: [0xf0cf4a, 0xe0a63a], rough: 0.03,
    marks: [sea([-18, -105], 0.42, 0xd85f2e, { press: 0.004 }), sea([-18, -105], 0.26, 0xf3dc78), sea([20, 40], 0.3, 0xf8efc8, { press: 0.004 }), hill(-18, -105, 0.14, 0.05, 0x59402c), hill(13, 51, 0.12, 0.05, 0x59402c), hill(-30, 10, 0.12, 0.05, 0x6b4526), hill(40, -30, 0.1, 0.04, 0x8a4a24), sea([85, 0], 0.4, 0xc9752f), sea([-85, 0], 0.4, 0xc9752f)],
  },
  Europa: {
    clay: [0xf6ecdb, 0xe6d3bc], rough: 0.02,
    marks: ([[[20, -60], [-10, 20]], [[-10, 20], [18, 70]], [[50, -20], [-40, 30]], [[-30, -70], [-35, 10]], [[40, 60], [5, 130]], [[10, 150], [-25, -150]], [[60, 140], [-20, 110]]] as const).map(([at, to]): Mark => ({ at, to, wide: 0.035, press: -0.012, color: 0xa9623f })),
  },
  Ganymede: {
    clay: [0xbfae97, 0xa39079], pits: 0.5, rough: 0.02,
    marks: [sea([22, -130], 0.5, 0x6f6152), sea([-15, 30], 0.45, 0x75675a), sea([48, 30], 0.3, 0x6f6152), { at: [-38, -12], wide: 0.7, color: 0xf3eadb, rays: 9 }, pit(-38, -12, 0.1, { color: 0xf3eadb }), sea([80, 0], 0.25, 0xe6dccb, { press: 0.006 })],
  },
  Callisto: {
    clay: [0x7c6e61, 0x5c5047], pits: 1, rough: 0.03,
    marks: [sea([14, -56], 0.42, 0x8d7f70, { rim: 0.02 }), sea([14, -56], 0.2, 0xcbbda8, { rim: 0.012 }), pit(30, 140, 0.16, { color: 0xb5a793 }), pit(-30, 20, 0.12, { color: 0xc4b6a1 }), pit(10, 60, 0.1, { color: 0xb5a793 }), pit(-45, -110, 0.12, { color: 0xc4b6a1 })],
  },
} satisfies Record<string, Recipe>;
export type Planet = keyof typeof RECIPES;
const recipe = (name: Planet): Recipe => RECIPES[name];

/** The point a latitude and longitude are at, with the middle of the near side in front. */
export const pointOn = ([lat, lon]: Place, into = new THREE.Vector3()) => {
  const [a, b] = [degToRad(lat), degToRad(lon)];
  return into.set(Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b));
};

// ---- How high it is anywhere. The shader below works the same sums for the slopes.
const wave = (x: number, y: number, z: number, f: number) => Math.sin(x * f + 1.7 * Math.sin(y * f * 0.8 + 1)) * Math.sin(z * f * 0.9 + 1.3 * Math.sin(x * f * 0.7 + 2));
/** Nothing pressed by hand is quite round or straight. */
function bend(p: THREE.Vector3, into: THREE.Vector3) {
  const { x, y, z } = p;
  return into.set(
    x + 0.034 * wave(y, z, x, 3.1) + 0.011 * wave(z, x, y, 8.7),
    y + 0.034 * wave(z, x, y, 3.1) + 0.011 * wave(x, y, z, 8.7),
    z + 0.034 * wave(x, y, z, 3.1) + 0.011 * wave(y, z, x, 8.7)).normalize();
}
const lumps = (p: THREE.Vector3, rough: number) => rough * (wave(p.x, p.y, p.z, 2.7) + 0.55 * wave(p.z, p.x, p.y, 4.9));

interface Pressed { mark: Mark; from: THREE.Vector3; along: THREE.Vector3; length: number }
const pressing = new Map<Planet, Pressed[]>();
function pressed(name: Planet) {
  let list = pressing.get(name);
  if (!list) {
    list = (recipe(name).marks ?? []).filter(mark => mark.press || mark.rim).map(mark => {
      const from = pointOn(mark.at);
      const along = pointOn(mark.to ?? mark.at).sub(from);
      return { mark, from, along, length: along.lengthSq() };
    });
    pressing.set(name, list);
  }
  return list;
}
/** Where the wall of something pressed in starts, from its middle at 0 to its edge at 1: never steeper than the model can follow. */
const brink = (wide: number) => clamp(1 - 0.034 / wide, 0, 0.55);
const [bent, middle] = [new THREE.Vector3(), new THREE.Vector3()];
function pushed(name: Planet, dir: THREE.Vector3) {
  const p = bend(dir, bent);
  let sum = 0;
  for (const { mark: { wide, press = 0, rim = 0, hill, color }, from, along, length } of pressed(name)) {
    middle.copy(from);
    const part = length > 1e-6 ? (p.dot(along) - from.dot(along)) / length : 0.5;
    const spread = !rim && !hill && color !== undefined;
    const broad = wide * (spread && press <= 0 ? 1 + 0.34 * wave(dir.z, dir.x, dir.y, 5.3) : 1);
    let s: number;
    if (length > 1e-6 && spread) s = Math.hypot(2 * part - 1, p.distanceTo(middle.addScaledVector(along, clamp(part, -0.3, 1.3)).normalize()) / broad);
    else s = p.distanceTo(length > 1e-6 ? middle.addScaledVector(along, clamp(part, 0, 1)).normalize() : middle) / broad;
    if (s > 1.6) continue;
    sum += hill ? press * (0.5 + 0.5 * Math.cos(Math.PI * Math.min(s, 1))) : press * (1 - smoothstep(s, brink(wide), 1)) + rim * clamp(wide / 0.09, 0.2, 1) * Math.exp(-(((s - 1.04) / 0.17) ** 2));
  }
  return sum;
}
/** How far from the middle the ground is, in the planet's radii. */
export const heightOn = (name: Planet, dir: THREE.Vector3) => 1 + lumps(dir, recipe(name).rough ?? 0.01) + pushed(name, dir);

/** One sixth of a planet, as a grid of `cuts` squares a side. All six make a ball with its corners spread evenly. */
function sixth(name: Planet, face: number, cuts: number, position: Float32Array, normal: Float32Array) {
  const rough = recipe(name).rough ?? 0.01;
  const [dir, a, b, spot, one, two] = Array.from({ length: 6 }, () => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  const axis = face >> 1;
  const way = face & 1 ? -1 : 1;
  let n = face * (cuts + 1) ** 2 * 3;
  for (let j = 0; j <= cuts; j++) for (let i = 0; i <= cuts; i++, n += 3) {
    const [u, v] = [Math.tan((i / cuts - 0.5) * Math.PI / 2), Math.tan((j / cuts - 0.5) * Math.PI / 2)];
    dir.setComponent(axis, way).setComponent((axis + 1) % 3, u * way).setComponent((axis + 2) % 3, v).normalize();
    // Which way it leans is only for the lumps. The shader leans the marks, which are finer than this grid.
    a.set(-dir.z, 0, dir.x);
    if (a.lengthSq() < 1e-4) a.set(1, 0, 0);
    a.addScaledVector(dir, -a.dot(dir)).normalize();
    b.crossVectors(dir, a);
    const lump = lumps(dir, rough);
    const slope = (along: THREE.Vector3, into: THREE.Vector3) => into.copy(along).multiplyScalar((lumps(spot.copy(dir).addScaledVector(along, 0.01).normalize(), rough) - lump) / 0.01);
    slope(a, one);
    slope(b, two);
    spot.copy(dir).multiplyScalar(1 + lump + pushed(name, dir)).toArray(position, n);
    spot.copy(dir).sub(one).sub(two).normalize().toArray(normal, n);
  }
}
/** Works a planet up a sixth at a time, so that nothing waits for it. Gives it back once it is done. */
export function* modelled(name: Planet, cuts: number): Generator<undefined, THREE.BufferGeometry> {
  const side = cuts + 1;
  const count = 6 * side * side;
  const [position, normal] = [new Float32Array(count * 3), new Float32Array(count * 3)];
  const faces = new Uint32Array(6 * cuts * cuts * 6);
  let n = 0;
  for (let face = 0; face < 6; face++) {
    sixth(name, face, cuts, position, normal);
    for (let j = 0; j < cuts; j++) for (let i = 0; i < cuts; i++) {
      const at = face * side * side + j * side + i;
      faces.set([at, at + 1, at + side, at + side, at + 1, at + side + 1], n);
      n += 6;
    }
    if (face < 5) yield;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setIndex(new THREE.BufferAttribute(faces, 1));
  return geometry;
}
export function model(name: Planet, cuts: number) {
  const work = modelled(name, cuts);
  for (;;) { const step = work.next(); if (step.done) return step.value; }
}

const MARKS = 38;
const STRIPS = 14;
/** How many things on one planet can throw a shadow: somebody, and a fence with the animals hopping over it. */
const CASTERS = 5;
const lit = `
  // Which way the light is, as the planet sees it.
  vec3 sunward() {
    #if NUM_DIR_LIGHTS > 0
      return normalize(transpose(vKneadTurn) * directionalLights[0].direction);
    #else
      return vec3(0.0, 1.0, 0.0);
    #endif
  }`;
const painting = `
  uniform vec4 markAt[${MARKS}]; uniform vec4 markTo[${MARKS}]; uniform vec4 markLook[${MARKS}]; uniform int marks;
  uniform vec4 strips[${STRIPS}]; uniform int stripCount; uniform vec4 stir; uniform vec3 firstClay; uniform vec3 secondClay;
  uniform float pitted; uniform float hooped; uniform vec4 sunWay; uniform sampler2D smudges; uniform vec4 standing[${CASTERS}]; uniform vec4 rising[${CASTERS}];
  vec3 planetSlope = vec3(0.0);
  float wave(vec3 p, float f) { return sin(p.x * f + 1.7 * sin(p.y * f * 0.8 + 1.0)) * sin(p.z * f * 0.9 + 1.3 * sin(p.x * f * 0.7 + 2.0)); }
  float dice(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float cloudy(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(dice(i), dice(i + vec3(1,0,0)), f.x), mix(dice(i + vec3(0,1,0)), dice(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(dice(i + vec3(0,0,1)), dice(i + vec3(1,0,1)), f.x), mix(dice(i + vec3(0,1,1)), dice(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  // The strokes in your green clay: lighter above 0, darker below.
  float smudge(vec3 p, vec3 w, float soft) {
    vec3 seen = texture2D(smudges, p.zy, soft).rgb * w.x + texture2D(smudges, p.xz + 0.37, soft).rgb * w.y + texture2D(smudges, p.xy + 0.61, soft).rgb * w.z;
    return dot(seen, vec3(0.3, 0.6, 0.1)) / 0.341 - 1.0;
  }
  // Little pits all over: which way they slope, and how deep it is.
  vec4 pits(vec3 dir, float fine, float many) {
    vec3 q = dir * fine; vec3 base = floor(q - 0.5); vec4 sum = vec4(0.0);
    for (int i = 0; i < 8; i++) {
      vec3 cell = base + vec3(float(i & 1), float((i >> 1) & 1), float(i >> 2));
      if (dice(cell + 3.1) > many) continue;
      vec3 at = cell + 0.5 + (vec3(dice(cell), dice(cell + 7.0), dice(cell + 13.0)) - 0.5) * 0.44;
      float off = length(at);
      if (abs(off - fine) > 0.32) continue;
      at *= fine / off;
      float wide = 0.1 + 0.18 * dice(cell + 19.0) * dice(cell + 23.0);
      vec3 away = q - at; float d = length(away); float s = d / wide;
      if (s > 1.5) continue;
      float u = clamp((s - 0.5) / 0.5, 0.0, 1.0);
      float lip = exp(-pow((s - 1.04) / 0.18, 2.0));
      sum.xyz += away / max(d, 1e-4) * (0.34 * 12.0 * u * (1.0 - u) * 0.5 - 0.14 * 2.0 * (s - 1.04) / 0.0324 * lip * 0.5);
      sum.w += 1.0 - u * u * (3.0 - 2.0 * u) - 0.35 * lip;
    }
    return sum;
  }
  // The soft shadows of whoever stands there: the same patch, drawn out away from the light, as in shadows.ts.
  float shadowed(vec3 dir) {
    vec3 sun = sunward();
    float sum = 0.0;
    for (int i = 0; i < ${CASTERS}; i++) {
      vec4 foot = standing[i];
      if (foot.w <= 0.0) continue;
      float tall = rising[i].x, lift = rising[i].y;
      float high = dot(sun, foot.xyz);
      vec3 across = sun - foot.xyz * high;
      float level = max(length(across), 0.001);
      vec3 away = -across / level;
      float slope = min(level / max(high, 0.2), 1.3);
      vec3 off = dir - foot.xyz;
      float wide = foot.w * 1.3, along = dot(off, away) - lift * slope;
      float x = along > 0.0 ? along / (wide + tall * slope) : along / wide;
      float y = dot(off, cross(foot.xyz, away)) / (wide * (1.0 - 0.4 * clamp(x, 0.0, 1.0)));
      float from = x * x + y * y;
      if (from > 1.0) continue;
      sum += smoothstep(0.1, 0.4, high) / (1.0 + lift / foot.w * 0.14) * (0.72 * exp(-2.6 * from) + 0.5 * exp(-9.0 * from) - 0.053);
    }
    return min(sum, 1.0) * 0.95;
  }
  vec3 paintedPlanet(vec3 dir) {
    vec3 p = normalize(dir + 0.034 * vec3(wave(dir.yzx, 3.1), wave(dir.zxy, 3.1), wave(dir, 3.1)) + 0.011 * vec3(wave(dir.zxy, 8.7), wave(dir, 8.7), wave(dir.yzx, 8.7)));
    vec3 w = threeSides(dir, 6.0);
    // How much of the planet one dot on the screen covers. The finer marks come up out of it as that gets small.
    float dot_ = length(fwidth(dir)) * 0.7;
    float nearer = 1.0 - smoothstep(0.0016, 0.005, dot_);
    float nearest = 1.0 - smoothstep(0.0005, 0.0015, dot_);
    float strokes = smudge(dir * 1.9 + 0.13, w, 0.0);
    // Edges go along with the broad ones only, or they would look torn.
    float broad = smudge(dir * 1.9 + 0.13, w, 3.0 * nearer + 2.5 * nearest);
    float finer = nearer > 0.0 ? smudge(dir * 6.3 + 0.41, w, 0.0) * nearer : 0.0;
    float finest = nearest > 0.0 ? smudge(dir * 21.0 + 0.23, w, 0.0) * nearest : 0.0;

    vec3 color = mix(firstClay, secondClay, smoothstep(0.2, 0.8, 0.5 + 0.5 * wave(p, 2.3) + 0.2 * wave(p.zxy, 6.1) + 0.35 * strokes));
    vec3 lean = vec3(0.0);
    float shut = 0.0;
    if (stripCount > 0) {
      vec3 q = dir;
      if (stir.z > 0.0) {
        // Towards the top the strips have six sides.
        float off = acos(clamp(q.y, -1.0, 1.0)); float around = mod(atan(q.x, q.z), 1.04719755) - 0.52359878;
        q.y = cos(off * mix(1.0, cos(around) / 0.95, 1.0 - smoothstep(0.3, 0.75, off)));
      }
      float y = q.y + stir.x * wave(dir, 3.4) + stir.y * wave(dir.zxy, 8.3) + stir.y * 0.45 * wave(dir.yzx, 19.0) + 0.005 * broad;
      float soft = max(fwidth(y), 0.0035);
      float seam = 0.0, tip = 0.0;
      color = strips[0].rgb;
      for (int i = 1; i < stripCount; i++) {
        float past = y - strips[i].w;
        color = mix(color, strips[i].rgb, 1.0 - smoothstep(-soft, soft, past));
        float g = past / 0.02, hollow = exp(-g * g);
        seam += hollow; tip += g * hollow;
      }
      // Each is a strip of its own, so there is a crease where two of them meet.
      float seen = 1.0 - smoothstep(0.006, 0.018, dot_);
      lean += (vec3(0.0, 1.0, 0.0) - dir * dir.y) * tip * 0.55 * seen;
      shut += 0.8 * seam * seen;
      float streaks = cloudy(vec3(dir.x * 3.0, y * 26.0, dir.z * 3.0)) - 0.5 + nearer * (cloudy(vec3(dir.x * 9.0, y * 90.0, dir.z * 9.0)) - 0.5) * 0.7;
      color *= 1.0 + stir.w * streaks;
    }

    for (int i = 0; i < marks; i++) {
      vec4 from = markAt[i], to = markTo[i], look = markLook[i];
      vec3 middle = from.xyz;
      bool rays = look.w < -1.5;
      bool spread = look.w == 0.0 && look.r >= 0.0;
      // What was spread about has a ragged edge, and what is drawn out narrows towards both ends.
      float wide = from.w * (spread && to.w <= 0.0 ? 1.0 + 0.34 * wave(dir.zxy, 5.3) : 1.0);
      vec3 along = rays ? vec3(0.0) : to.xyz - from.xyz; float far = dot(along, along);
      float part = far > 1e-6 ? dot(p - middle, along) / far : 0.5;
      if (far > 1e-6) middle = normalize(middle + along * (spread ? clamp(part, -0.3, 1.3) : clamp(part, 0.0, 1.0)));
      vec3 off = p - middle; float d = length(off); float s = d / wide;
      // Which way it is out of the middle of it, and how fast.
      vec3 way = off / max(d, 1e-4) / wide;
      if (spread && far > 1e-6) {
        float u = 2.0 * part - 1.0; float v = s;
        s = length(vec2(u, v));
        way = (along * 2.0 * u / far + way * v) / max(s, 1e-4);
      }
      if (s > 1.6) continue;
      if (rays) {
        // Pinches of pale clay flicked outwards, no two of them as long.
        vec3 side = normalize(cross(vec3(0.2, 1.0, 0.1), middle));
        float turn = atan(dot(off, cross(middle, side)), dot(off, side)) / 6.2831853 * to.x + 0.25 * wave(dir, 5.0);
        float length_ = 0.35 + 0.65 * dice(vec3(floor(turn), from.x * 9.0, 4.0));
        float thin = abs(fract(turn) - 0.5) * 2.0;
        float ray = 1.0 - smoothstep(0.0, 0.16, thin - 0.46 * (1.0 - s / length_) - 0.3 * broad);
        color = mix(color, look.rgb, 0.72 * ray * (1.0 - smoothstep(0.85, 1.0, s / length_)));
        continue;
      }
      float deep = 0.0;
      if (look.w < -0.5) {
        float t = min(s, 1.0);
        lean += way * to.w * -1.5707963 * sin(3.14159265 * t);
        // Shade gathers round the foot of it.
        shut += 0.5 * exp(-pow((s - 1.0) / 0.22, 2.0)) * clamp(to.w / 0.05, 0.0, 1.0) * step(wide, 0.3);
      } else {
        float brink = clamp(1.0 - 0.034 / from.w, 0.0, 0.55);
        float u = clamp((s - brink) / (1.0 - brink), 0.0, 1.0);
        float lip = exp(-pow((s - 1.04) / 0.17, 2.0));
        lean += way * (-to.w * 6.0 * u * (1.0 - u) / (1.0 - brink) - look.w * 2.0 * (s - 1.04) / 0.0289 * lip);
        deep = 1.0 - u * u * (3.0 - 2.0 * u);
        color *= 1.0 + 0.1 * lip * step(0.001, look.w);
      }
      // A thumb has dragged the edge of it along with the strokes.
      float edge = s + 0.1 * broad * min(1.0, 0.07 / wide); float soft = max(dot_ / wide, 0.035);
      if (look.r >= 0.0) {
        color = mix(color, look.rgb * (1.0 + 0.25 * strokes), 1.0 - smoothstep(0.97 - soft, 0.97 + soft, edge));
        shut += 0.5 * exp(-pow((edge - 1.0) / (soft + 0.05), 2.0)) * (1.0 - smoothstep(0.1, 0.4, soft));
      }
      shut += 1.1 * deep * clamp(-to.w / 0.05, 0.0, 1.0);
    }
    if (pitted > 0.0) {
      vec4 few = pits(dir, 8.0, 0.75 * pitted) * (1.0 - smoothstep(0.008, 0.02, dot_));
      lean += few.xyz; shut += 0.8 * max(few.w, 0.0);
      if (nearer > 0.0) { vec4 many = pits(dir + 0.3, 23.0, pitted) * nearer * 0.8; lean += many.xyz; shut += 0.7 * max(many.w, 0.0); }
      if (nearest > 0.0) { vec4 tiny = pits(dir + 0.7, 71.0, pitted) * nearest * 0.75; lean += tiny.xyz; shut += 0.6 * max(tiny.w, 0.0); }
    }

    if (sunWay.w > 0.0) {
      // The night side is another clay, and the lit one is laid over it.
      float past = dot(dir, sunWay.xyz) + 0.035 * wave(dir, 5.0) + 0.012 * wave(dir.zxy, 13.0) + 0.01 * broad;
      float soft = max(dot_, 0.005);
      float pale = dot(color, vec3(0.3, 0.6, 0.1));
      color = mix(vec3(0.068, 0.094, 0.24) * (0.62 + 0.72 * pale), color, smoothstep(-soft, soft, past));
      float g = past / 0.03; float ridge = exp(-g * g);
      lean += (sunWay.xyz - dir * dot(dir, sunWay.xyz)) * 0.45 * ridge;
      shut += 0.5 * ridge * step(past, 0.0);
    }
    if (hooped > 0.0) {
      // The hoops throw their shadow across it.
      vec3 sun = sunward();
      float t = -dir.y / (abs(sun.y) < 0.02 ? 0.02 : sun.y);
      float out_ = length((dir + sun * t).xz);
      if (t > 0.0) color *= 1.0 - 0.42 * smoothstep(1.2, 1.32, out_) * (1.0 - smoothstep(2.2, 2.34, out_)) * (1.0 - 0.75 * smoothstep(0.05, 0.0, abs(out_ - 1.985)));
    }

    // The clay itself: strokes, and the smaller marks of the same hands as you come closer.
    color *= (1.0 + 0.18 * strokes) * (1.0 + 0.16 * finer) * (1.0 + 0.12 * finest);
    float open;
    if (nearer > 0.0) { lean += sheetSlope(dir * 1.3 + 0.29, w, open) * 0.4 * nearer; color *= mix(1.0, open, 0.6 * nearer); }
    if (nearest > 0.0) { lean += sheetSlope(dir * 5.1 + 0.17, w, open) * 0.2 * nearest; color *= mix(1.0, open, 0.35 * nearest); }
    // However steep it is, light still gets in.
    planetSlope = lean * min(1.0, 1.15 / max(length(lean), 1e-4));
    shut = clamp(shut, 0.0, 1.4);
    return pow(max(color, 0.0), vec3(1.0 + 0.2 * shut)) * (1.0 - 0.24 * shut);
  }`;

/** The clay one planet is made of. Turn `sunWay` to where its day is, if it has a night side: `w` is 1 for that. */
export function planetClay(name: Planet) {
  const { clay: both, strips = [], stir = [0, 0], streaks = 0, pits: pitted = 0, marks = [], six = false, hooped = false } = recipe(name);
  const color = (hex: number) => new THREE.Color(hex);
  const fill = (length: number) => Array.from({ length }, () => new THREE.Vector4());
  const [markAt, markTo, markLook, wraps] = [fill(MARKS), fill(MARKS), fill(MARKS), fill(STRIPS)] as const;
  marks.slice(0, MARKS).forEach((mark: Mark, i) => {
    const [from, to] = [pointOn(mark.at), pointOn(mark.to ?? mark.at)];
    markAt[i]!.set(from.x, from.y, from.z, mark.wide);
    if (mark.rays) markTo[i]!.set(mark.rays, 0, 0, 0); else markTo[i]!.set(to.x, to.y, to.z, mark.press ?? 0);
    const { r, g, b } = mark.color === undefined ? { r: -1, g: 0, b: 0 } : color(mark.color);
    markLook[i]!.set(r, g, b, mark.rays ? -2 : mark.hill ? -1 : mark.rim ?? 0);
  });
  strips.slice(0, STRIPS).forEach(([down, hex], i) => { const { r, g, b } = color(hex); wraps[i]!.set(r, g, b, down); });
  const sunWay = new THREE.Vector4(0, 0, 1, 0);
  const [standing, rising] = [fill(CASTERS), fill(CASTERS)] as const;
  const uniforms = {
    markAt: { value: markAt }, markTo: { value: markTo }, markLook: { value: markLook }, marks: { value: Math.min(MARKS, marks.length) },
    strips: { value: wraps }, stripCount: { value: Math.min(STRIPS, strips.length) }, stir: { value: new THREE.Vector4(stir[0], stir[1], six ? 1 : 0, streaks) },
    firstClay: { value: color(both[0]) }, secondClay: { value: color(both[1]) }, pitted: { value: pitted }, hooped: { value: hooped ? 1 : 0 }, sunWay: { value: sunWay }, smudges, standing: { value: standing }, rising: { value: rising },
  };
  const material = clayey(new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 }), 0.36);
  const worked = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    worked.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>${lit}${painting}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 planetDir = normalize(vKnead);
        diffuseColor.rgb = paintedPlanet(planetDir) * pow(mix(vec3(1.0), vec3(0.34, 0.36, 0.47), shadowed(planetDir)), vec3(2.2));
        // It darkens as it turns away, as in a studio photograph.
        diffuseColor.rgb *= mix(0.76, 1.0, smoothstep(0.0, 0.55, dot(normalize(vKneadTurn * planetDir), normalize(vViewPosition))));`)
      .replace('#include <lights_physical_fragment>', `
        normal = normalize(normal - vKneadTurn * (planetSlope - planetDir * dot(planetSlope, planetDir)));
        #include <lights_physical_fragment>`);
  };
  material.customProgramCacheKey = () => 'planet';
  return {
    material,
    sunWay,
    /** Sets down the shadows of whoever is there, in the planet's radii. */
    shade(casters: readonly Caster[]) {
      standing.forEach((foot, i) => {
        const caster = casters[i];
        if (caster) { foot.set(caster.up.x, caster.up.y, caster.up.z, caster.wide); rising[i]!.set(caster.tall, caster.lift ?? 0, 0, 0); } else foot.w = 0;
      });
    },
  };
}

/** The clay of a planet's hoops, which lie in its shadow where they go round behind it. */
export function hoopClay() {
  const material = paintedClay(0.36);
  const worked = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    worked.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>${lit}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 hoopSun = sunward();
        float hoopBehind = -dot(vKnead, hoopSun);
        diffuseColor.rgb *= 1.0 - 0.5 * smoothstep(0.0, 0.3, hoopBehind) * (1.0 - smoothstep(0.86, 1.06, length(vKnead + hoopSun * hoopBehind)));`);
  };
  material.customProgramCacheKey = () => 'hoop';
  return material;
}
