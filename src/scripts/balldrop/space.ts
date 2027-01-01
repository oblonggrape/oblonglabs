// What is behind the clay Earth: a hand-pressed slab of night with the Milky Way smeared across it, real stars as little
// balls of clay, and galaxies and nebulae coiled up out of rope. All in their true places, turning once a day.
// By day it is the sky instead, close to the ground.
import * as THREE from 'three';
import { STARS, WONDERS, type Kind, type Tint, type Wonder } from '../../data/sky';
import { rope } from './animals';
import { clay, kneaded, merged, paintedClay, SHEET, sheet, soft } from './clay-stuff';
import { spring } from './pokes';

const { smoothstep, degToRad } = THREE.MathUtils;
const FAR = 75;
const SLAB = 95;
const v = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);

/** Right above the point of the Earth at this latitude and longitude; or, before the sky has turned, at this declination and right ascension. */
const towards = (lat: number, lon: number) => {
  const [a, b] = [degToRad(lat), degToRad(lon)];
  return v(Math.cos(a) * Math.cos(b), Math.sin(a), -Math.cos(a) * Math.sin(b));
};
// The pole and the middle of the Milky Way.
const POLE = towards(27.13, 192.86);
const MIDDLE = towards(-28.94, 266.4);

function dice(seed: number) {
  let n = seed;
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
}

// ---- Galaxies, a hand's breadth across, lying flat and facing you

type Parts = THREE.BufferGeometry[];
type Hue = Wonder['hue'];
const coil = (points: THREE.Vector3[], thick: number, color: number, thin = 0.35, closed = false, steps = 56) => rope(points, thick, { thin, closed, steps, sides: 12 }).map(part => soft(part, color, 0.012));
const ball = (x: number, y: number, z: number, wide: number, tall: number, deep: number, around: number, color: number, amount: number) => soft(new THREE.SphereGeometry(1, around, Math.round(around * 0.66)).scale(wide, tall, deep).translate(x, y, z), color, amount);
const bead = (x: number, y: number, z: number, r: number, color: number) => ball(x, y, z, r, r, r, 14, color, 0.006);
/** A lump pressed flat. */
const pad = (x: number, y: number, z: number, wide: number, tall: number, deep: number, color: number) => ball(x, y, z, wide, tall, deep, 44, color, 0.024);

/** An arm coming away from the middle and winding round it. */
const arm = (start: number, from: number, to: number, turns: number, lift = 0) => Array.from({ length: 15 }, (_, i) => {
  const t = i / 14;
  const r = from * (to / from) ** t;
  const a = start + turns * t * Math.PI * 2;
  return v(Math.cos(a) * r, Math.sin(a) * r, lift * (1 - t));
});
type Tones = readonly [main: number, light: number, deep: number, disc: number, heart: number, bright: number];
/** Arms of three colours pressed on a thin round of clay, and a heart in the middle. */
function winding(arms: number, turns: number, [main, light, deep, disc, heart, bright]: Tones, from = 0.2, seed = 5): Parts {
  const roll = dice(seed);
  const parts: Parts = [pad(0, 0, -0.06, 0.66, 0.64, 0.055, disc), pad(0, 0, 0.03, 0.28, 0.26, 0.17, heart), pad(0.02, 0.03, 0.12, 0.17, 0.16, 0.13, bright)];
  for (let i = 0; i < arms; i++) {
    const start = i / arms * Math.PI * 2;
    // The light one is pressed along the top of the main one, and comes away from it at the end.
    const ridge = arm(start + 0.17, from * 1.04, 0.99, turns * 0.97).map((at, n) => at.setZ(0.13 * (1 - 0.58 * n / 14) * (n < 13 ? 1 : 0.7)));
    parts.push(...coil(arm(start, from, 0.97, turns), 0.13, main, 0.42), ...coil(ridge, 0.066, light, 0.45), ...coil(arm(start - 0.36, from * 1.25, 0.86, turns * 0.94), 0.08, deep, 0.4));
    // Crumbs of bright clay along the arm.
    for (const at of arm(start + 0.1, from * 1.7, 1, turns * 0.9).filter((_, n) => n % 2)) {
      parts.push(bead(at.x + (roll() - 0.5) * 0.14, at.y + (roll() - 0.5) * 0.14, 0.11, 0.022 + roll() * 0.022, roll() < 0.5 ? 0xffe9a8 : 0xff8fb0));
    }
  }
  return parts;
}
function heap(count: number, wide: number, colors: readonly number[], seed: number, big = 0.1): Parts {
  const roll = dice(seed);
  return Array.from({ length: count }, (_, i) => {
    const out = wide * (i / count) ** 0.75;
    const angle = i * 2.39996;
    return bead(Math.cos(angle) * out, Math.sin(angle) * out, (1 - out / wide) * 0.22, big * (1.15 - 0.75 * i / count) * (0.75 + roll() * 0.5), colors[Math.floor(roll() * colors.length)]!);
  });
}
const loop = (wide: number, tall: number, wobble: number, z = 0, count = 14) => Array.from({ length: count }, (_, i) => {
  const a = i / count * Math.PI * 2;
  const r = 1 + wobble * Math.sin(a * 3 + wide * 9) + wobble * 0.6 * Math.sin(a * 5 + 1);
  return v(Math.cos(a) * wide * r, Math.sin(a) * tall * r, z);
});

const SPIRALS: readonly [Tones, Tones, Tones] = [
  [0x5b6ff0, 0xff8fb8, 0x3541b8, 0x2a2f8c, 0xffb52e, 0xffe694],
  [0x19a7b8, 0xffe08a, 0x1a66b5, 0x12487f, 0xf47a35, 0xffcf6b],
  [0xc24fb4, 0xffb46b, 0x7434b0, 0x4b2485, 0xffa02e, 0xffe48c],
];
const KINDS: Record<Kind, (hue: Hue) => Parts> = {
  spiral: hue => winding(2, 0.86, SPIRALS[hue]),
  pinwheel: hue => winding(3, 0.58, SPIRALS[(hue + 1) % 3]!, 0.2, 11),
  barred: hue => {
    const tones = SPIRALS[(hue + 2) % 3]!;
    return [...winding(2, 0.52, tones, 0.46, 23), ...coil([v(-0.47, 0, 0.06), v(0, 0.02, 0.1), v(0.47, 0, 0.06)], 0.135, tones[4], 1), ...coil([v(-0.34, 0.02, 0.15), v(0, 0.04, 0.2), v(0.34, 0.02, 0.15)], 0.06, tones[5], 1)];
  },
  wheel: () => [
    ...coil(loop(0.9, 0.88, 0.022), 0.12, 0x3f7df2, 1, true, 84), ...coil(loop(0.72, 0.7, 0.03, 0.05), 0.06, 0xff7fb2, 1, true, 74), pad(0, 0, -0.07, 0.8, 0.78, 0.05, 0x352a86),
    ...Array.from({ length: 9 }, (_, i) => arm(i / 9 * Math.PI * 2, 0.24, 0.72, 0.11)).flatMap(path => coil(path, 0.048, 0xa98bf0, 0.7, false, 16)),
    pad(0, 0, 0.03, 0.27, 0.26, 0.14, 0xffa730), pad(0, 0, 0.11, 0.15, 0.15, 0.1, 0xffe694),
    ...Array.from({ length: 13 }, (_, i) => bead(Math.cos(i * 0.483 + 0.2) * 0.91, Math.sin(i * 0.483 + 0.2) * 0.89, 0.11, 0.032, i % 3 ? 0xffe9a8 : 0xff7f9f)),
  ],
  hat: () => [
    // Nearly edge on: a wide brim, a dark band round it and a bright crown.
    pad(0, 0, 0, 0.45, 0.43, 0.34, 0xffd27a), pad(0, 0, 0.08, 0.27, 0.26, 0.3, 0xfff0bd),
    ...coil(loop(0.56, 0.56, 0.012), 0.085, 0xffc163, 1, true, 64), ...coil(loop(0.72, 0.72, 0.012), 0.09, 0xf2a04a, 1, true, 72), ...coil(loop(0.87, 0.87, 0.012), 0.09, 0xd9793f, 1, true, 80), ...coil(loop(0.99, 0.99, 0.012), 0.07, 0x54233f, 1, true, 84),
  ],
  edge: hue => {
    const [main, light, deep, disc, heart, bright] = SPIRALS[hue];
    return [
      pad(0, 0, 0, 1, 0.105, 0.1, main), pad(0, 0, 0.02, 0.27, 0.22, 0.17, heart), pad(0, 0.02, 0.08, 0.17, 0.14, 0.13, bright),
      ...coil([v(-0.9, 0.01, 0.1), v(-0.4, -0.03, 0.15), v(0, -0.02, 0.21), v(0.4, -0.01, 0.15), v(0.9, 0.01, 0.1)], 0.042, disc, 1), ...coil([v(-0.72, 0.07, 0.07), v(-0.42, 0.09, 0.08), v(-0.2, 0.11, 0.1)], 0.035, light, 0.8), ...coil([v(0.74, -0.06, 0.07), v(0.45, -0.08, 0.08), v(0.2, -0.11, 0.1)], 0.035, light, 0.8),
      ...[-0.8, -0.55, 0.36, 0.62, 0.84].map((x, i) => bead(x, 0.05 - 0.03 * (i % 2), 0.11, 0.028, i % 2 ? 0xff8fb0 : 0xffe9a8)), pad(0.58, 0.02, -0.01, 0.4, 0.12, 0.07, deep),
    ];
  },
  pair: () => [
    // Two galaxies running into each other, each flinging out a long tail.
    pad(-0.2, -0.12, 0, 0.36, 0.3, 0.16, 0xff8a3d), pad(0.24, -0.06, 0.02, 0.34, 0.3, 0.16, 0x4f74ee), pad(-0.2, -0.1, 0.13, 0.17, 0.15, 0.1, 0xffdf85), pad(0.24, -0.05, 0.14, 0.16, 0.14, 0.1, 0xffdf85),
    ...coil([v(-0.44, -0.2, 0.02), v(-0.72, 0.1, 0.02), v(-0.72, 0.55, 0), v(-0.42, 0.92, 0), v(0, 1, 0)], 0.1, 0xff9f5c, 0.3), ...coil([v(0.48, -0.16, 0.02), v(0.82, 0.04, 0.02), v(0.92, 0.44, 0), v(0.72, 0.8, 0)], 0.1, 0x6d93f8, 0.3),
    ...([[-0.02, 0.14], [0.06, -0.2], [0, -0.36], [-0.4, 0.1], [0.42, 0.18], [0.02, 0]] as const).map(([x, y]) => bead(x, y, 0.17, 0.045, 0xff6f9a)),
  ],
  banded: () => [
    pad(0, 0, 0, 0.72, 0.66, 0.46, 0xffd488), pad(0.05, 0.12, 0.2, 0.42, 0.37, 0.34, 0xffecb5),
    ...coil([v(-0.74, -0.14, 0.14), v(-0.42, 0.03, 0.4), v(0, -0.05, 0.52), v(0.42, 0.06, 0.4), v(0.75, -0.04, 0.14)], 0.12, 0x56253a, 0.9), ...coil([v(-0.68, -0.26, 0.16), v(-0.24, -0.16, 0.46), v(0.28, -0.18, 0.46), v(0.7, -0.2, 0.14)], 0.07, 0xb04a3c, 0.9),
    // What its black hole blows out: smaller and smaller puffs.
    ...[1, -1].flatMap(side => [0, 1, 2, 3, 4].map(i => pad(side * (0.1 + 0.05 * i), side * (0.74 + 0.15 * i), 0, 0.13 + 0.035 * i, 0.12 + 0.02 * i, 0.1, i % 2 ? 0x6fb0ff : 0x3f83ee))),
  ],
  patchy: hue => {
    const [a, b, c, d] = ([[0x5a6bea, 0x9a72ea, 0x2f9fe0, 0x4350c8], [0x2f9fe0, 0x5a6bea, 0x25b3ad, 0x2b62c0], [0x9a72ea, 0xd765b4, 0x5a6bea, 0x6a3fc0]] as const)[hue];
    return [
      pad(0, 0, 0, 0.72, 0.28, 0.11, a), pad(0.32, 0.26, 0.02, 0.36, 0.22, 0.11, b), pad(-0.42, -0.2, 0.03, 0.34, 0.2, 0.12, c), pad(-0.25, 0.3, 0.01, 0.28, 0.17, 0.1, d), pad(0.5, -0.18, 0.02, 0.26, 0.15, 0.1, c), pad(0, -0.3, 0, 0.24, 0.13, 0.09, b),
      pad(0.02, 0.02, 0.09, 0.48, 0.11, 0.1, 0xffdb94), pad(-0.56, 0.16, 0.08, 0.14, 0.12, 0.1, 0xff5f8c), pad(0.44, 0.36, 0.09, 0.1, 0.09, 0.08, 0xff7f9f), ...heap(26, 0.9, [0xffe9a8, 0xa9ccff, 0xff8fb0], 31, 0.045),
    ];
  },
  cluster: hue => heap(74, 1, ([[0xffcf6b, 0xfff0c9, 0xff9a3d, 0x9cc4ff, 0xff7a55], [0x9cc4ff, 0xeaf3ff, 0x5f95f5, 0xffe08a, 0xb49bff], [0xff8fb0, 0xffe08a, 0xff6f6f, 0xffc2d4, 0xc08bf0]] as const)[hue], 17, 0.135),
  sisters: () => [
    // Seven sisters in a wisp of blue, like a tiny dipper.
    pad(-0.1, 0, -0.1, 0.85, 0.5, 0.07, 0x2348b0), pad(0.35, -0.1, -0.06, 0.5, 0.36, 0.07, 0x4478ea), pad(-0.45, 0.16, -0.05, 0.42, 0.26, 0.07, 0x356ad6),
    ...([[0, 0, 0.17], [-0.42, -0.02, 0.14], [0.42, -0.06, 0.15], [0.3, 0.3, 0.13], [0.6, 0.2, 0.12], [0.52, -0.36, 0.13], [0.14, 0.42, 0.1], [-0.7, 0.1, 0.11], [-0.68, 0.28, 0.08]] as const).map(([x, y, r]) => bead(x, y, 0.06, r, 0xd6e8ff)),
  ],
  cloud: hue => {
    // Smaller and brighter lumps towards the middle, as if it were lit from inside.
    const layers = ([[0x7a2f9e, 0x2f6fc0, 0xd23a68, 0xf0623f, 0xff8f6b, 0xffd28a], [0x1f5aa8, 0x14858f, 0x7a3fc0, 0xc2489e, 0xff8a6b, 0xffe08a], [0x5f2f9e, 0xa32a5c, 0xd6452f, 0xf0752f, 0xffa83f, 0xffe694]] as const)[hue];
    const roll = dice(41 + hue * 13);
    const parts: Parts = [];
    for (let i = 0; i < 23; i++) {
      const in_ = i / 22;
      const [out, angle] = [0.78 * (1 - in_) ** 0.8, i * 2.39996 + roll() * 0.5];
      const wide = 0.36 - 0.17 * in_ + roll() * 0.07;
      parts.push(pad(Math.cos(angle) * out, Math.sin(angle) * out * 0.78, -0.06 + in_ * 0.24, wide * 1.15, wide * 0.86, 0.13, layers[Math.min(5, Math.floor(in_ * 4.6 + roll() * 1.5))]!));
    }
    return [...parts, ...([[0, 0.04, 0.06], [0.13, -0.03, 0.05], [-0.11, -0.04, 0.05], [0.03, 0.15, 0.045], [-0.56, 0.24, 0.05], [0.56, 0.16, 0.05], [0.34, -0.38, 0.04], [-0.3, -0.34, 0.04]] as const).map(([x, y, r]) => bead(x, y, 0.33 - 0.22 * Math.hypot(x, y), r, 0xfff3c4))];
  },
  heart: () => {
    const edge = Array.from({ length: 22 }, (_, i) => { const a = i / 22 * Math.PI * 2; return v(0.055 * 16 * Math.sin(a) ** 3, 0.055 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) + 0.1); });
    const inside = (by: number, z: number) => edge.map(({ x, y }) => v(x * by, (y - 0.1) * by + 0.1, z));
    return [pad(-0.36, 0.3, -0.06, 0.46, 0.44, 0.08, 0x7a1f4d), pad(0.36, 0.3, -0.06, 0.46, 0.44, 0.08, 0x7a1f4d), pad(0, -0.08, -0.07, 0.5, 0.6, 0.08, 0x7a1f4d), ...coil(edge, 0.14, 0xe83a5c, 1, true, 96), ...coil(inside(0.76, 0.04), 0.09, 0xff7a5c, 1, true, 90), ...coil(inside(0.57, 0.05), 0.07, 0xffb04d, 1, true, 84), ...heap(9, 0.24, [0xfff3c4, 0xa9ccff], 9, 0.055).map(part => part.translate(0, 0.16, 0.02))];
  },
  rose: () => [
    ...Array.from({ length: 9 }, (_, i) => { const a = i / 9 * Math.PI * 2; return pad(Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0.02 * (i % 2), 0.34, 0.3, 0.15, [0xd6274f, 0xf25468, 0xa8215f][i % 3]!); }),
    ...Array.from({ length: 7 }, (_, i) => { const a = i / 7 * Math.PI * 2 + 0.3; return pad(Math.cos(a) * 0.43, Math.sin(a) * 0.43, 0.13, 0.19, 0.16, 0.1, [0xff7f86, 0xffa67f][i % 2]!); }),
    pad(0, 0, 0, 0.3, 0.3, 0.06, 0x2d1d5c), ...heap(8, 0.2, [0xd6e8ff, 0xfff3c4], 9, 0.05).map(part => part.translate(0, 0, 0.1)),
  ],
  pillars: () => [
    pad(0, 0.1, -0.12, 0.95, 0.85, 0.1, 0x14707f), pad(0.3, 0.45, -0.07, 0.5, 0.4, 0.09, 0x35b0ae), pad(-0.4, 0.3, -0.07, 0.4, 0.46, 0.09, 0x1f929c), pad(0.05, 0.7, -0.03, 0.34, 0.22, 0.08, 0x8ddcc0),
    ...coil([v(-0.5, -0.85, 0.02), v(-0.5, -0.3, 0.06), v(-0.38, 0.2, 0.08), v(-0.42, 0.66, 0.08)], 0.2, 0x9a4a26, 0.62), ...coil([v(0, -0.85, 0.06), v(0.06, -0.4, 0.1), v(-0.02, 0, 0.12), v(0.08, 0.3, 0.12)], 0.18, 0xbf6a31, 0.6), ...coil([v(0.46, -0.85, 0.02), v(0.42, -0.5, 0.06), v(0.52, -0.2, 0.08), v(0.48, 0, 0.08)], 0.17, 0x863d24, 0.62),
    pad(-0.38, 0.72, 0.1, 0.17, 0.14, 0.14, 0xe5974c), pad(0.1, 0.38, 0.14, 0.14, 0.12, 0.13, 0xf0a85c), pad(0.47, 0.08, 0.1, 0.13, 0.11, 0.12, 0xdb8743), pad(0, -0.9, 0, 0.9, 0.22, 0.2, 0x6b301f),
    ...([[0.5, 0.62], [-0.05, 0.62], [0.72, 0.28], [-0.72, 0.5], [0.3, 0.85], [-0.7, -0.05]] as const).map(([x, y]) => bead(x, y, 0.07, 0.05, 0xfff3c4)),
  ],
  eye: hue => {
    const [rim, outer, inner, iris, pupil] = ([[0x8c2350, 0xe8472a, 0xffa42b, 0x1f9fb0, 0x0f5f80], [0x1a4f9c, 0x2b9fc4, 0x7fe0b4, 0xf06a3a, 0x8c2350], [0x5a2a9c, 0xb04fc0, 0xff9fae, 0x49b96a, 0x1b6a58]] as const)[hue];
    return [pad(0, 0, -0.06, 0.66, 0.56, 0.07, pupil), pad(0, 0, 0, 0.36, 0.3, 0.07, iris), ...coil(loop(0.6, 0.5, 0.03, 0.02), 0.13, inner, 1, true, 66), ...coil(loop(0.81, 0.69, 0.035), 0.13, outer, 1, true, 78), ...coil(loop(0.97, 0.84, 0.05, -0.04), 0.08, rim, 1, true, 84), bead(0, 0, 0.09, 0.07, 0xfff3c4)];
  },
  butterfly: hue => {
    const [wing, fold, tip, waist] = ([[0xf0623f, 0xffa94d, 0x8a3fc0, 0xfff0bd], [0x2fa39a, 0x8ddc8f, 0xe2506a, 0xffe08a], [0x5a6bea, 0xff8fb8, 0x2f9fe0, 0xfff0bd]] as const)[hue];
    return [1, -1].flatMap(side => [
      pad(side * 0.5, 0.2, 0, 0.44, 0.36, 0.12, wing), pad(side * 0.5, -0.2, 0.01, 0.4, 0.32, 0.12, wing), pad(side * 0.8, 0.34, -0.03, 0.24, 0.26, 0.09, tip), pad(side * 0.78, -0.34, -0.03, 0.22, 0.22, 0.09, tip),
      pad(side * 0.36, 0.1, 0.1, 0.26, 0.17, 0.09, fold), pad(side * 0.34, -0.12, 0.1, 0.24, 0.15, 0.09, fold), ...coil([v(side * 0.1, 0.06, 0.16), v(side * 0.42, 0.28, 0.16), v(side * 0.78, 0.46, 0.08)], 0.04, waist, 0.5), ...coil([v(side * 0.1, -0.06, 0.16), v(side * 0.42, -0.26, 0.16), v(side * 0.74, -0.42, 0.08)], 0.04, waist, 0.5),
    ]).concat(pad(0, 0, 0.12, 0.13, 0.2, 0.13, waist));
  },
  tangle: hue => {
    // Threads left by a star that blew up.
    const [under, glow, ...threads] = ([[0x1f4f9c, 0x3f8fd0, 0xff7a2f, 0xffb52e, 0xe2405a, 0x49b96a], [0x3c1f7a, 0x6a3fc0, 0xff5f8c, 0x2f9fe0, 0xffb52e, 0xc24fb4], [0x14305f, 0x1f5aa8, 0x35c4c0, 0xff6f6f, 0xa98bf0, 0xffcf6b]] as const)[hue];
    const roll = dice(61 + hue * 7);
    const parts: Parts = [pad(0, 0, -0.05, 0.78, 0.6, 0.1, under), pad(0.05, 0.02, 0.01, 0.48, 0.36, 0.11, glow)];
    for (let i = 0; i < 13; i++) {
      const a = i / 13 * Math.PI * 2 + roll() * 0.3;
      const turn = (roll() < 0.5 ? 1 : -1) * (0.7 + roll() * 0.7);
      const path = Array.from({ length: 5 }, (_, n) => { const t = n / 4; const r = 0.16 + (0.72 + roll() * 0.14) * t; return v(Math.cos(a + turn * t) * r, Math.sin(a + turn * t) * r * 0.78, 0.15 - 0.13 * t + 0.03 * (i % 3)); });
      parts.push(...coil(path, 0.055 + roll() * 0.025, threads[i % threads.length]!, 0.5, false, 26));
    }
    return [...parts, bead(0, 0, 0.19, 0.075, 0xfff3c4)];
  },
};

// ---- Stars

const TINTS: Record<Tint, number> = { blue: 0x8fbcff, white: 0xfff2d6, yellow: 0xffd24d, orange: 0xffa03d, red: 0xff6746 };
/** A puffy star with five points, pinched out of a ball. */
function pinched() {
  const geometry = new THREE.SphereGeometry(1, 50, 20);
  const at = geometry.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const out = Math.hypot(x, y);
    const point = Math.cos((Math.atan2(y, x) - Math.PI / 2) * 5) * 0.5 + 0.5;
    const reach = 1 + out * (0.62 * point ** 1.6 - 0.22);
    at.setXYZ(i, x * reach, y * reach, z * (0.5 - 0.14 * out * point));
  }
  return kneaded(geometry, 0.016, 1);
}

// ---- The slab behind it all

function createSlab() {
  const uniforms = {
    sheet, pole: { value: POLE }, heart: { value: MIDDLE }, space: { value: 1 }, middle: { value: new THREE.Color() }, edge: { value: new THREE.Color() },
  };
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(SLAB, 48, 32), new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false,
    vertexShader: `
      varying vec3 vAt; varying vec3 vSeen;
      void main() { vAt = position; vec4 seen = modelViewMatrix * vec4(position, 1.0); vSeen = seen.xyz; gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `
      uniform vec3 pole; uniform vec3 heart; uniform float space; uniform vec3 middle; uniform vec3 edge; uniform mat3 normalMatrix;
      varying vec3 vAt; varying vec3 vSeen;${SHEET}
      const vec3 LIGHT = vec3(-0.457, 0.566, 0.686);
      float roll(vec3 p) { return sin(p.x + 1.7 * sin(p.y * 0.8 + 1.0)) * sin(p.z * 0.9 + 1.3 * sin(p.x * 0.7 + 2.0)) + 0.5 * sin(p.y * 1.9 + 1.4 * sin(p.z * 1.3)); }
      vec3 color; vec2 slope; float open; float pixel;
      // Lays another sheet of clay on top wherever 'value' is above 0: its edge rolled round, and a thin dark crease along the foot of it.
      void lay(float value, vec3 tint) {
        vec2 rise = vec2(dFdx(value), dFdy(value));
        float steep = max(length(rise), 1e-6);
        vec2 inward = rise / steep;
        float in_ = value / steep * pixel;
        float on = smoothstep(-0.7 * pixel, 0.7 * pixel, in_);
        float away = max(0.0, -in_);
        // The crease, and a shadow on the side away from the light.
        float shadow = 0.72 * exp(-away / 0.0035) + 0.5 * max(0.0, dot(inward, LIGHT.xy)) * exp(-away / 0.013);
        open *= 1.0 - min(0.85, shadow) * (1.0 - on);
        float round = clamp(1.0 - in_ / 0.019, 0.0, 1.0);
        color = mix(color, tint, on);
        open = mix(open, 1.0 - 0.3 * round * round * round, on);
        slope = mix(slope, inward * round * round * 1.15, on);
      }
      void main() {
        vec3 d = normalize(vAt);
        pixel = length(dFdx(d)) * 0.5 + length(dFdy(d)) * 0.5;
        float pressed;
        vec3 worked = normalMatrix * sheetSlope(d * 1.55, threeSides(d, 6.0), pressed);
        // How deep in the Milky Way, which is thickest towards its middle.
        float lumps = roll(d * 4.4);
        float off = dot(d, pole) + 0.04 * roll(d * 6.0 + 3.0);
        float inward = dot(d, heart) * 0.5 + 0.5;
        float band = exp(-pow(off / mix(0.15, 0.3, inward * inward), 2.0)) * mix(0.7, 1.12, inward);
        float rift = exp(-pow((off - 0.03 * sin(d.x * 9.0 + d.y * 5.0)) / 0.05, 2.0)) * smoothstep(0.3, 0.85, inward);
        vec3 day = mix(middle, edge, smoothstep(0.02, 0.5, length(vSeen.xy / vSeen.z + vec2(0.0, 0.06))));
        color = vec3(0.0105, 0.0125, 0.060); slope = vec2(0.0); open = 1.0;
        lay(lumps - 0.35, vec3(0.0155, 0.0200, 0.100));
        lay(roll(d * 3.1 + 9.0) - 0.85, vec3(0.0110, 0.0400, 0.125));
        lay(band + 0.07 * lumps - 0.26, vec3(0.0480, 0.0190, 0.160));
        lay(band + 0.10 * roll(d * 9.0) - 0.52, vec3(0.1350, 0.0300, 0.230));
        lay(band + 0.10 * roll(d * 11.0 + 5.0) - 0.80, vec3(0.3900, 0.0700, 0.235));
        lay(band + 0.09 * roll(d * 13.0 + 2.0) - 1.02, vec3(0.8000, 0.2900, 0.170));
        lay(rift + 0.13 * roll(d * 12.0) - 0.62, vec3(0.0300, 0.0110, 0.070));
        color = mix(day, color, space); slope *= space; open = mix(1.0, open, space);
        vec2 tip = slope + worked.xy * mix(0.5, 0.85, space);
        float light = max(0.0, dot(normalize(vec3(-tip, 1.0)), LIGHT)) / LIGHT.z;
        float shade = open * mix(1.0, pressed, mix(0.55, 0.9, space));
        gl_FragColor = vec4(color * mix(1.0, light * 0.82 + 0.18, mix(0.55, 1.0, space)) * shade, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

// A clay sky, lighter in the middle: just before dark, and by day.
const dusk = [new THREE.Color(0xf7ab7a), new THREE.Color(0x93609f)] as const;
const day = [new THREE.Color(0xa6d8f8), new THREE.Color(0x66aee8)] as const;

export function createSpace(still: boolean) {
  const group = new THREE.Group();
  const slab = createSlab();
  group.add(slab.mesh);

  // ---- Stars: the real ones, and pinches of clay between them, thicker along the Milky Way.
  const roll = dice(77);
  const starry = new THREE.Group();
  group.add(starry);
  const facing = new THREE.Object3D();
  const set = (mesh: THREE.InstancedMesh, i: number, at: THREE.Vector3, size: number, turn: number) => {
    facing.position.copy(at);
    facing.scale.setScalar(size);
    facing.lookAt(0, 0, 0);
    facing.rotateZ(turn);
    facing.updateMatrix();
    mesh.setMatrixAt(i, facing.matrix);
  };
  const bright = STARS.filter(({ magnitude }) => magnitude < 1.45);
  const rest = STARS.filter(({ magnitude }) => magnitude >= 1.45);
  const dust: { at: THREE.Vector3; size: number; color: number }[] = rest.map(({ hours, dec, magnitude, tint }) => ({ at: towards(dec, hours * 15).multiplyScalar(FAR + 3), size: 0.4 - 0.065 * (magnitude - 1.4), color: TINTS[tint] }));
  while (dust.length < 620) {
    const at = v(roll() - 0.5, roll() - 0.5, roll() - 0.5);
    if (at.length() > 0.5 || at.length() < 0.05) continue;
    at.normalize();
    if (roll() > 0.3 + 0.9 * Math.exp(-((at.dot(POLE) / 0.2) ** 2))) continue;
    dust.push({ at: at.multiplyScalar(FAR + 4), size: 0.07 + 0.13 * roll() ** 2, color: Object.values(TINTS)[Math.floor(roll() * 5)]! });
  }
  const color = new THREE.Color();
  const pebbles = new THREE.InstancedMesh(kneaded(new THREE.SphereGeometry(1, 10, 8), 0.06, 1.3), clay(0xffffff, 0.2), dust.length);
  dust.forEach(({ at, size, color: tint }, i) => { set(pebbles, i, at, size, i); pebbles.setColorAt(i, color.set(tint)); });
  const points = new THREE.InstancedMesh(pinched(), clay(0xffffff, 0.3), bright.length);
  const brightAt = bright.map(({ hours, dec }) => towards(dec, hours * 15).multiplyScalar(FAR + 3));
  bright.forEach(({ tint }, i) => points.setColorAt(i, color.set(TINTS[tint])));
  pebbles.frustumCulled = points.frustumCulled = false;
  starry.add(pebbles, points);

  // ---- Galaxies and nebulae, sculpted one at a time so that nothing stalls, each popping up when it is ready.
  const painted = paintedClay(0.55);
  const shapes = new Map<string, THREE.BufferGeometry>();
  const pieces = WONDERS.map((wonder, i) => {
    const holder = new THREE.Group();
    holder.position.copy(towards(wonder.dec, wonder.hours * 15).multiplyScalar(FAR));
    holder.lookAt(0, 0, 0);
    holder.visible = false;
    group.add(holder);
    return { ...wonder, holder, lean: wonder.lean.map(degToRad) as [number, number, number], body: null as THREE.Mesh | null, tip: new THREE.Group(), grown: 0, speed: 0, wait: (i * 7 % WONDERS.length) * 0.045, poked: -Infinity };
  });
  function sculpt() {
    const piece = pieces.find(({ body }) => !body);
    if (!piece) return;
    const key = piece.kind + piece.hue;
    let shape = shapes.get(key);
    if (!shape) { shape = merged(KINDS[piece.kind](piece.hue)); shapes.set(key, shape); }
    piece.body = new THREE.Mesh(shape, painted);
    piece.tip.rotation.set(piece.lean[0], piece.lean[1], 0);
    piece.tip.add(piece.body);
    piece.holder.add(piece.tip);
  }

  let open = 0;
  let named: { piece: (typeof pieces)[number]; until: number } | null = null;
  const sphere = new THREE.Sphere();
  return {
    group,
    /** Where one is, and how big. */
    spot(name: string) {
      const piece = pieces.find(piece => piece.name === name);
      return piece ? { at: piece.holder.getWorldPosition(new THREE.Vector3()), size: piece.size, wide: 1 } : null;
    },
    /** Pushes in whichever is under the pointer, and says its name for a while. */
    poke(ray: THREE.Ray, now: number) {
      const hit = pieces.find(({ holder, grown, size }) => grown > 0.5 && ray.intersectsSphere(sphere.set(holder.getWorldPosition(new THREE.Vector3()), size * 1.05)));
      if (!hit) return null;
      hit.poked = now;
      named = { piece: hit, until: now + 4000 };
      return hit.name;
    },
    named(now: number) {
      if (!named || now > named.until || named.piece.grown < 0.5) return null;
      const { holder, size, name } = named.piece;
      return { name, top: holder.localToWorld(v(0, 0, 0)).addScaledVector(v(0, 1, 0).applyQuaternion(holder.getWorldQuaternion(new THREE.Quaternion())), size * 1.05) };
    },
    /**
     * `spun` is how far round the Earth is, in degrees. `daylight` runs from -1 (midnight where you are looking) to 1
     * (noon). Close to the ground by day there is only sky; answers how much of what is there is space.
     */
    update(now: number, delta: number, spun: number, daylight: number, distance: number, dance: THREE.Vector2, held: { name: string; spin: THREE.Vector2 } | null = null) {
      group.rotation.y = -degToRad(spun);
      const space = Math.max(1 - smoothstep(daylight, -0.3, 0), smoothstep(distance, 0.66, 1.12));
      const light = smoothstep(daylight, 0, 0.4);
      slab.uniforms.space.value = space;
      slab.uniforms.middle.value.lerpColors(dusk[0], day[0], light);
      slab.uniforms.edge.value.lerpColors(dusk[1], day[1], light);
      const out = space > 0.55;
      open = out ? open + delta : 0;
      starry.visible = space > 0.3;
      const time = still ? 0 : now / 1000;
      if (starry.visible) {
        const shine = smoothstep(space, 0.3, 0.8);
        bright.forEach(({ magnitude }, i) => set(points, i, brightAt[i]!, (0.62 - 0.14 * magnitude) * shine * (1 + 0.16 * Math.sin(time * 2.3 + i * 2.1)), 0.14 * Math.sin(time * 0.9 + i)));
        points.instanceMatrix.needsUpdate = true;
        pebbles.visible = shine > 0.5;
      }
      if (out) sculpt();
      for (const [i, piece] of pieces.entries()) {
        const wanted = out && piece.body && (open > piece.wait || piece.grown > 0) ? 1 : 0;
        if (still) piece.grown = wanted;
        else {
          // Springs up a little too far, and settles.
          piece.speed += ((wanted - piece.grown) * (wanted ? 70 : 120) - piece.speed * (wanted ? 9 : 22)) * Math.min(delta, 0.05);
          piece.grown = Math.max(0, piece.grown + piece.speed * Math.min(delta, 0.05));
          if (!wanted && piece.grown < 0.02) piece.grown = piece.speed = 0;
        }
        piece.holder.visible = piece.grown > 0;
        if (!piece.holder.visible || !piece.body) continue;
        const push = spring((now - piece.poked) / 1000, still) + dance.x * 0.18 * Math.sin(dance.y + i);
        const size = piece.size * piece.grown;
        piece.holder.scale.set(size * (1 + 0.2 * push), size * (1 - 0.25 * push), size);
        // Winding round, ever so slowly, as its arms trail behind. Clouds and pillars only rock.
        const whirls = /spiral|wheel|barred|cluster|hat/.test(piece.kind);
        const [round, over] = held?.name === piece.name ? [held.spin.x, held.spin.y] : [0, 0];
        piece.tip.rotation.x = piece.lean[0] + over;
        piece.tip.rotation.y = piece.lean[1] + round;
        piece.tip.rotation.z = piece.lean[2] * (whirls ? 0 : 1) + (whirls ? 0 : 0.05 * Math.sin(time * 0.35 + i));
        piece.body.rotation.z = whirls ? piece.lean[2] - time * 0.05 : 0;
      }
      return space;
    },
  };
}
