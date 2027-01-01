// The animals who get counted: small clay ones, each rolled and pinched from a few lumps. They look along +z, with their
// feet at 0, and stand about 1 tall at the shoulder.
import * as THREE from 'three';
import type { Animal } from '../../data/calm';
import { block, lump, merged, roll, soft } from './clay-stuff';

const INK = 0x2b2024;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type Parts = THREE.BufferGeometry[];
/** The body, and the front and back legs, which swing about the points given. */
interface Model { body: Parts; front: Parts; back: Parts; frontAt: readonly [y: number, z: number]; backAt: readonly [y: number, z: number] }

/** A small ball pressed out of shape, with fewer corners than a big one needs. */
const bead = (x: number, y: number, z: number, wide: number, tall: number, long: number) => new THREE.SphereGeometry(1, 12, 9).scale(wide, tall, long).translate(x, y, z);

/** A length of clay rolled between the hands and bent through `points`, its ends rubbed round. `thin` is how thick it is at the end, next to the start. */
export function rope(points: THREE.Vector3[], thick: number, { thin = 1, closed = false, steps = 18, sides = 10 } = {}) {
  const path = points.length === 2 ? new THREE.LineCurve3(points[0]!, points[1]!) : new THREE.CatmullRomCurve3(points, closed);
  const count = points.length === 2 ? 3 : steps;
  const tube = new THREE.TubeGeometry(path, count, thick, sides, closed);
  if (closed) return [tube];
  // Thinner towards the end.
  const at = tube.getAttribute('position');
  for (let i = 0; i <= count; i++) {
    const middle = path.getPointAt(i / count);
    const size = 1 + (thin - 1) * i / count;
    for (let j = 0; j <= sides; j++) {
      const n = i * (sides + 1) + j;
      at.setXYZ(n, middle.x + (at.getX(n) - middle.x) * size, middle.y + (at.getY(n) - middle.y) * size, middle.z + (at.getZ(n) - middle.z) * size);
    }
  }
  const [first, last] = [path.getPointAt(0), path.getPointAt(1)];
  return [tube, new THREE.SphereGeometry(thick, 10, 8).translate(first.x, first.y, first.z), new THREE.SphereGeometry(thick * thin, 10, 8).translate(last.x, last.y, last.z)];
}
const rolled = (points: THREE.Vector3[], thick: number, color: number, more = {}) => rope(points, thick, more).map(part => soft(part, color, 0.006));
const both = (make: (side: 1 | -1) => Parts) => [...make(1), ...make(-1)];
const eyes = (x: number, y: number, z: number, size = 0.032) => both(s => [soft(bead(s * x, y, z, size * 0.8, size, size), INK, 0.001), soft(bead(s * (x + size * 0.45), y + size * 0.35, z + size * 0.55, size * 0.3, size * 0.3, size * 0.3), 0xfffaf0, 0)]);
/** Two legs from the hips down, for the front or the back. */
const legs = (x: number, z: number, tall: number, thick: number, color: number, hoof = INK, swell = 1.35) => both(s => [
  soft(roll(thick, thick * swell, tall, 10).translate(s * x, tall / 2, z), color, 0.008),
  soft(bead(s * x, 0.04, z + thick * 0.25, thick * 1.15, 0.05, thick * 1.4), hoof, 0.004),
]);
/** Ears that stand out to the sides, leaf-shaped. */
const ears = (x: number, y: number, z: number, long: number, color: number, inside: number, droop = 0.25) => both(s => [
  soft(bead(0, 0, 0, long, long * 0.45, long * 0.24).translate(long * 0.8, 0, 0).rotateZ(droop).scale(s, 1, 1).translate(s * x, y, z), color, 0.003),
  soft(bead(0, 0, 0, long * 0.7, long * 0.26, long * 0.14).translate(long * 0.85, 0, long * 0.16).rotateZ(droop).scale(s, 1, 1).translate(s * x, y, z), inside, 0.002),
]);
/** Little tufts pressed on all over a lump. */
function curls(middle: THREE.Vector3, round: THREE.Vector3, count: number, size: number, color: number, lowest = -0.55) {
  const parts: Parts = [];
  for (let i = 0; i < count; i++) {
    const level = 1 - (1 - lowest) * (i + 0.5) / count;
    const [out, angle] = [Math.sqrt(1 - level * level), i * 2.39996];
    const big = size * (0.88 + 0.24 * Math.abs(Math.sin(i * 7.3)));
    parts.push(soft(bead(middle.x + Math.cos(angle) * out * round.x, middle.y + level * round.y, middle.z + Math.sin(angle) * out * round.z, big, big * 0.9, big), color, 0.01));
  }
  return parts;
}

/** What deer, reindeer and antelope have in common. */
function slender({ coat, belly, leg = coat, neck = coat, tail = 0xfff6e6 }: { coat: number; belly: number; leg?: number; neck?: number; tail?: number }): Model {
  return {
    body: [
      soft(lump(0, 0.8, 0, 0.215, 0.215, 0.42), coat, 0.012), soft(lump(0, 0.71, 0.0, 0.18, 0.17, 0.36), belly, 0.01),
      soft(lump(0, 0.84, 0.26, 0.19, 0.22, 0.2), coat, 0.01), soft(lump(0, 0.82, -0.27, 0.2, 0.21, 0.2), coat, 0.01),
      ...rolled([v(0, 0.88, 0.3), v(0, 1.07, 0.44), v(0, 1.26, 0.5)], 0.13, neck, { thin: 0.72 }),
      soft(lump(0, 1.32, 0.56, 0.115, 0.12, 0.15), coat, 0.006), soft(lump(0, 1.27, 0.7, 0.07, 0.07, 0.12), coat, 0.005),
      soft(bead(0, 1.235, 0.73, 0.06, 0.045, 0.09), belly, 0.004), soft(bead(0, 1.29, 0.81, 0.038, 0.032, 0.03), INK, 0.002),
      ...eyes(0.096, 1.35, 0.635), soft(bead(0, 0.93, -0.45, 0.07, 0.11, 0.06), tail, 0.006),
    ],
    front: legs(0.1, 0.27, 0.68, 0.045, leg), back: legs(0.11, -0.27, 0.68, 0.048, leg, INK, 1.7), frontAt: [0.68, 0.27], backAt: [0.68, -0.27],
  };
}

const MAKERS: Record<Animal, () => Model> = {
  sheep() {
    const [wool, skin] = [0xf7efdf, 0x54453f];
    return {
      body: [
        soft(lump(0, 0.66, 0, 0.3, 0.29, 0.42), wool, 0.02), ...curls(v(0, 0.66, 0), v(0.3, 0.28, 0.42), 46, 0.112, wool, -0.75),
        soft(lump(0, 0.84, 0.52, 0.13, 0.15, 0.17), skin, 0.006), soft(lump(0, 0.77, 0.64, 0.09, 0.09, 0.11), skin, 0.005),
        ...curls(v(0, 0.96, 0.45), v(0.1, 0.06, 0.09), 9, 0.07, wool, -0.2), ...ears(0.1, 0.88, 0.48, 0.1, skin, 0xe7a79c, -0.3),
        ...both(s => [soft(bead(s * 0.105, 0.87, 0.625, 0.034, 0.04, 0.03), 0xfffaf0, 0.001), soft(bead(s * 0.115, 0.868, 0.65, 0.018, 0.023, 0.017), INK, 0)]),
        ...both(s => [soft(bead(s * 0.03, 0.785, 0.745, 0.012, 0.01, 0.012), 0x2b2024, 0)]),
        soft(bead(0, 0.74, -0.47, 0.07, 0.1, 0.08), wool, 0.01),
      ],
      front: legs(0.13, 0.2, 0.44, 0.055, skin), back: legs(0.13, -0.22, 0.44, 0.055, skin), frontAt: [0.44, 0.2], backAt: [0.44, -0.22],
    };
  },
  deer() {
    const coat = 0xbd7c45;
    const model = slender({ coat, belly: 0xf3e0c2 });
    const horn = 0xe3cba0;
    model.body.push(...ears(0.08, 1.39, 0.5, 0.1, coat, 0xf0bfa8, 0.35),
      ...both(s => [
        ...rolled([v(s * 0.05, 1.41, 0.52), v(s * 0.15, 1.56, 0.44), v(s * 0.24, 1.72, 0.47), v(s * 0.2, 1.88, 0.56)], 0.042, horn, { thin: 0.75 }),
        ...rolled([v(s * 0.13, 1.54, 0.45), v(s * 0.12, 1.68, 0.56)], 0.036, horn, { thin: 0.8 }), ...rolled([v(s * 0.235, 1.7, 0.47), v(s * 0.34, 1.84, 0.46)], 0.036, horn, { thin: 0.8 }),
      ]),
      // Spots along the back.
      ...both(s => [0, 1, 2, 3, 4, 5].map(i => { const a = i % 2 ? 0.95 : 0.55; return soft(bead(s * Math.sin(a) * 0.212, 0.8 + Math.cos(a) * 0.222, -0.27 + i * 0.105, 0.026, 0.026, 0.03), 0xfbeed6, 0.002); })));
    return model;
  },
  reindeer() {
    const coat = 0x8d715a;
    const model = slender({ coat, belly: 0xd9c7b0, neck: 0xf1e7d8, leg: 0x6b5443 });
    const horn = 0xd9bd92;
    model.body.push(soft(lump(0, 0.95, 0.4, 0.17, 0.24, 0.14), 0xf1e7d8, 0.012), ...ears(0.085, 1.37, 0.49, 0.085, coat, 0xe7c3ae, 0.1),
      ...both(s => [
        ...rolled([v(s * 0.05, 1.41, 0.52), v(s * 0.2, 1.52, 0.3), v(s * 0.34, 1.78, 0.24), v(s * 0.3, 2.04, 0.46)], 0.045, horn, { thin: 0.75 }),
        ...rolled([v(s * 0.07, 1.44, 0.5), v(s * 0.09, 1.54, 0.72)], 0.037, horn, { thin: 0.85 }), ...rolled([v(s * 0.33, 1.76, 0.25), v(s * 0.38, 1.9, 0.08)], 0.037, horn, { thin: 0.8 }),
        ...rolled([v(s * 0.345, 1.9, 0.33), v(s * 0.46, 2.06, 0.36)], 0.036, horn, { thin: 0.8 }),
      ]));
    return model;
  },
  antelope() {
    const coat = 0xd1935a;
    const model = slender({ coat, belly: 0xfbf1df, leg: 0xe2b585 });
    model.body.push(...ears(0.08, 1.38, 0.49, 0.1, coat, 0xf3d6bd, 0.5),
      // A dark band between the back and the belly, and another down the cheek.
      ...both(s => [soft(bead(s * 0.19, 0.74, 0.0, 0.035, 0.045, 0.33), 0x5f3b28, 0.004), soft(bead(s * 0.083, 1.3, 0.67, 0.018, 0.018, 0.08).rotateX(0), 0x5f3b28, 0.002),
        ...rolled([v(s * 0.045, 1.41, 0.52), v(s * 0.11, 1.56, 0.44), v(s * 0.15, 1.7, 0.43), v(s * 0.09, 1.82, 0.48)], 0.04, 0x3a2b27, { thin: 0.65 })]));
    return model;
  },
  moose() {
    const [coat, leg, horn] = [0x66462f, 0xa08a72, 0xe0c194];
    return {
      body: [
        soft(lump(0, 1.0, -0.06, 0.27, 0.27, 0.5), coat, 0.014), soft(lump(0, 1.14, 0.24, 0.24, 0.27, 0.27), coat, 0.012), soft(lump(0, 1.0, -0.36, 0.24, 0.24, 0.22), coat, 0.012),
        ...rolled([v(0, 1.18, 0.38), v(0, 1.24, 0.62)], 0.17, coat, { thin: 0.85 }),
        // A long face with a big soft nose, and a beard.
        soft(lump(0, 1.27, 0.7, 0.145, 0.15, 0.18), coat, 0.008), soft(lump(0, 1.16, 0.88, 0.115, 0.125, 0.2).rotateX(0), coat, 0.008), soft(lump(0, 1.07, 1.02, 0.13, 0.12, 0.12), 0x80604a, 0.008),
        ...both(s => [soft(bead(s * 0.06, 1.1, 1.12, 0.022, 0.026, 0.016), INK, 0.001)]), soft(lump(0, 0.95, 0.68, 0.045, 0.14, 0.055), coat, 0.006),
        ...eyes(0.125, 1.3, 0.78, 0.034), ...ears(0.11, 1.36, 0.6, 0.11, coat, 0xc79b82, 0.35),
        // Antlers like open hands.
        ...both(s => [
          ...rolled([v(s * 0.08, 1.38, 0.66), v(s * 0.32, 1.46, 0.6)], 0.042, horn),
          soft(new THREE.SphereGeometry(1, 16, 10).scale(0.33, 0.075, 0.27).rotateZ(0.55).scale(s, 1, 1).translate(s * 0.55, 1.62, 0.55), horn, 0.012),
          ...[-1.5, -0.8, -0.1, 0.6, 1.3].flatMap(a => rolled([v(s * (0.58 + 0.18 * Math.cos(a)), 1.66 + 0.1 * Math.cos(a), 0.55 + 0.2 * Math.sin(a)), v(s * (0.6 + 0.235 * Math.cos(a)), 1.72 + 0.125 * Math.cos(a), 0.55 + 0.275 * Math.sin(a))], 0.062, horn, { thin: 0.85 })),
        ]),
        soft(bead(0, 1.02, -0.57, 0.05, 0.08, 0.04), coat, 0.005),
      ],
      front: legs(0.13, 0.24, 0.86, 0.058, leg, INK, 1.5), back: legs(0.13, -0.34, 0.86, 0.06, leg, INK, 1.8), frontAt: [0.86, 0.24], backAt: [0.86, -0.34],
    };
  },
  camel() {
    const [coat, dark] = [0xefc88f, 0xa8703a];
    const knees = (z: number) => both(s => [soft(bead(s * 0.12, 0.42, z + 0.015, 0.07, 0.07, 0.07), coat, 0.005)]);
    return {
      body: [
        soft(lump(0, 0.98, -0.02, 0.235, 0.235, 0.46), coat, 0.014), soft(lump(0, 1.2, -0.05, 0.19, 0.32, 0.27), coat, 0.014), soft(lump(0, 1.45, -0.05, 0.115, 0.09, 0.15), dark, 0.014),
        // The neck dips before it rises.
        ...rolled([v(0, 0.98, 0.34), v(0, 0.9, 0.56), v(0, 1.05, 0.75), v(0, 1.36, 0.78), v(0, 1.5, 0.8)], 0.125, coat, { thin: 0.7 }), soft(lump(0, 0.84, 0.56, 0.08, 0.07, 0.11), dark, 0.01),
        soft(lump(0, 1.54, 0.85, 0.105, 0.105, 0.15), coat, 0.006), soft(lump(0, 1.48, 0.99, 0.08, 0.075, 0.12), coat, 0.006), soft(bead(0, 1.43, 1.0, 0.07, 0.04, 0.09), 0xf8e2b8, 0.004),
        ...both(s => [soft(bead(s * 0.035, 1.5, 1.1, 0.014, 0.012, 0.012), INK, 0)]), ...eyes(0.09, 1.57, 0.92, 0.034),
        // Heavy lids and lashes.
        ...both(s => [soft(bead(s * 0.092, 1.6, 0.92, 0.032, 0.016, 0.042), dark, 0.002)]), ...ears(0.075, 1.61, 0.76, 0.06, coat, 0xeec39f, 0.6), ...curls(v(0, 1.64, 0.78), v(0.05, 0.02, 0.05), 4, 0.045, dark, 0),
        ...rolled([v(0, 1.02, -0.46), v(0, 0.8, -0.56), v(0, 0.62, -0.54)], 0.03, coat, { thin: 0.8 }), soft(bead(0, 0.57, -0.535, 0.045, 0.07, 0.045), dark, 0.006),
      ],
      front: [...legs(0.12, 0.25, 0.82, 0.05, coat, dark, 1.6), ...knees(0.25)], back: [...legs(0.12, -0.3, 0.82, 0.052, coat, dark, 1.9), ...knees(-0.3)], frontAt: [0.82, 0.25], backAt: [0.82, -0.3],
    };
  },
  llama() {
    const [coat, face] = [0xf5e6cb, 0xe3c397];
    return {
      body: [
        soft(lump(0, 0.84, 0, 0.25, 0.25, 0.4), coat, 0.02), ...curls(v(0, 0.84, 0), v(0.245, 0.24, 0.4), 34, 0.105, coat, -0.7),
        ...rolled([v(0, 0.9, 0.3), v(0, 1.15, 0.43), v(0, 1.46, 0.46)], 0.15, coat, { thin: 0.78 }), ...[0, 1, 2, 3].flatMap(i => both(s => [soft(bead(s * 0.07, 1.02 + i * 0.12, 0.37 + 0.035 * i, 0.085, 0.085, 0.11), coat, 0.008)])),
        soft(lump(0, 1.55, 0.52, 0.11, 0.115, 0.14), face, 0.006), soft(lump(0, 1.5, 0.65, 0.07, 0.065, 0.1), 0xf0dbb8, 0.005), soft(bead(0, 1.52, 0.745, 0.03, 0.022, 0.018), INK, 0.001),
        ...eyes(0.092, 1.58, 0.585), ...curls(v(0, 1.64, 0.5), v(0.07, 0.04, 0.07), 7, 0.06, coat, 0),
        ...both(s => rolled([v(s * 0.065, 1.63, 0.46), v(s * 0.1, 1.77, 0.45), v(s * 0.075, 1.87, 0.47)], 0.036, face, { thin: 0.55 })),
        soft(bead(0, 0.98, -0.42, 0.08, 0.1, 0.09), coat, 0.01),
      ],
      front: legs(0.12, 0.22, 0.66, 0.07, coat, 0x8a6a4c, 1.5), back: legs(0.12, -0.24, 0.66, 0.07, coat, 0x8a6a4c, 1.6), frontAt: [0.66, 0.22], backAt: [0.66, -0.24],
    };
  },
  kangaroo() {
    const [coat, pale] = [0xbe7546, 0xf0d3ae];
    return {
      body: [
        soft(new THREE.SphereGeometry(1, 20, 14).scale(0.23, 0.38, 0.235).rotateX(0.32).translate(0, 0.66, -0.06), coat, 0.012), soft(new THREE.SphereGeometry(1, 18, 12).scale(0.175, 0.3, 0.12).rotateX(0.3).translate(0, 0.63, 0.09), pale, 0.01),
        ...rolled([v(0, 0.95, 0.03), v(0, 1.22, 0.16)], 0.13, coat, { thin: 0.75 }), soft(lump(0, 1.3, 0.2, 0.115, 0.12, 0.14), coat, 0.006), soft(lump(0, 1.25, 0.33, 0.07, 0.068, 0.11), coat, 0.005), soft(bead(0, 1.275, 0.435, 0.034, 0.03, 0.025), INK, 0.001),
        ...eyes(0.095, 1.33, 0.27), ...both(s => [soft(bead(0, 0.14, 0, 0.055, 0.15, 0.035).rotateZ(-s * 0.28).translate(s * 0.065, 1.38, 0.15), coat, 0.004), soft(bead(0, 0.14, 0.02, 0.033, 0.11, 0.022).rotateZ(-s * 0.28).translate(s * 0.065, 1.38, 0.155), 0xeeb8a2, 0.002)]),
        ...rolled([v(0, 0.45, -0.22), v(0, 0.17, -0.48), v(0, 0.09, -0.8), v(0, 0.13, -1.04)], 0.115, coat, { thin: 0.45 }),
        // Somebody small looks out of the pouch.
        soft(lump(0, 0.52, 0.2, 0.15, 0.07, 0.085), pale, 0.006), soft(bead(0, 0.63, 0.24, 0.065, 0.065, 0.07), coat, 0.003), soft(bead(0, 0.61, 0.305, 0.018, 0.016, 0.014), INK, 0), ...eyes(0.05, 0.645, 0.28, 0.016),
        ...both(s => [soft(bead(s * 0.045, 0.715, 0.215, 0.022, 0.05, 0.015), coat, 0.001)]),
      ],
      front: both(s => [...rolled([v(s * 0.17, 0.92, 0.08), v(s * 0.2, 0.74, 0.2), v(s * 0.13, 0.7, 0.31)], 0.045, coat, { thin: 0.8 })]),
      back: both(s => [soft(new THREE.SphereGeometry(1, 16, 12).scale(0.11, 0.23, 0.2).rotateX(-0.5).translate(s * 0.19, 0.4, -0.06), coat, 0.01), ...rolled([v(s * 0.19, 0.34, 0.06), v(s * 0.19, 0.1, -0.08)], 0.07, coat, { thin: 0.85 }), soft(lump(s * 0.19, 0.065, 0.1, 0.075, 0.065, 0.26), coat, 0.006)]),
      frontAt: [0.92, 0.08], backAt: [0.45, -0.1],
    };
  },
  penguin() {
    const [back, front, beak] = [0x2f3b5e, 0xfdf6e6, 0xf09a35];
    return {
      body: [
        soft(lump(0, 0.62, -0.02, 0.29, 0.5, 0.27), back, 0.012), soft(lump(0, 0.57, 0.08, 0.235, 0.42, 0.22), front, 0.01), soft(lump(0, 1.16, 0.02, 0.19, 0.19, 0.19), back, 0.008),
        ...both(s => [soft(bead(s * 0.155, 1.1, 0.07, 0.05, 0.085, 0.08), 0xf8b93a, 0.004)]), soft(lump(0, 0.98, 0.14, 0.13, 0.08, 0.1), 0xfbd377, 0.008),
        ...rolled([v(0, 1.16, 0.18), v(0, 1.13, 0.36)], 0.038, beak, { thin: 0.5 }), ...both(s => [soft(bead(s * 0.1, 1.21, 0.155, 0.034, 0.038, 0.026), front, 0.001), soft(bead(s * 0.106, 1.21, 0.18, 0.018, 0.022, 0.014), INK, 0)]),
        soft(bead(0, 0.17, -0.25, 0.11, 0.05, 0.1), back, 0.006),
      ],
      front: both(s => [soft(bead(0, -0.24, 0, 0.055, 0.28, 0.12).rotateZ(s * 0.32).translate(s * 0.25, 0.88, 0), back, 0.006)]),
      back: both(s => [soft(lump(s * 0.13, 0.05, 0.12, 0.1, 0.05, 0.16), beak, 0.006)]),
      frontAt: [0.88, 0], backAt: [0.15, 0],
    };
  },
  capybara() {
    const [coat, dark] = [0xa8764a, 0x6e4a31];
    return {
      body: [
        soft(lump(0, 0.54, -0.05, 0.28, 0.28, 0.46), coat, 0.016), soft(lump(0, 0.55, -0.3, 0.27, 0.27, 0.24), coat, 0.014),
        // A head like a soft brick.
        soft(block(0.27, 0.27, 0.42, 0.46, 5).rotateX(0.12).translate(0, 0.8, 0.47), coat, 0.012), soft(lump(0, 0.77, 0.66, 0.125, 0.12, 0.07), dark, 0.008),
        ...both(s => [soft(bead(s * 0.045, 0.82, 0.722, 0.02, 0.016, 0.014), INK, 0), soft(bead(s * 0.11, 0.955, 0.31, 0.045, 0.045, 0.03), dark, 0.003)]),
        ...eyes(0.13, 0.88, 0.47, 0.03), ...both(s => [soft(bead(s * 0.134, 0.9, 0.465, 0.026, 0.016, 0.045), coat, 0.002)]),
      ],
      front: legs(0.15, 0.2, 0.36, 0.065, dark, INK, 1.3), back: legs(0.16, -0.28, 0.36, 0.07, dark, INK, 1.5), frontAt: [0.36, 0.2], backAt: [0.36, -0.28],
    };
  },
};

/** How big each one is next to the others. */
const SIZES: Partial<Record<Animal, number>> = { sheep: 1.08, moose: 0.86, camel: 0.84, llama: 0.86, kangaroo: 1, penguin: 0.92, capybara: 1.1, reindeer: 0.9, deer: 0.95, antelope: 0.95 };

const made = new Map<Animal, { body: THREE.BufferGeometry; front: THREE.BufferGeometry; back: THREE.BufferGeometry; model: Model }>();
function shapes(kind: Animal) {
  let found = made.get(kind);
  if (!found) {
    const model = MAKERS[kind]();
    found = {
      model, body: merged(model.body),
      // Hung from where they swing.
      front: merged(model.front).translate(0, -model.frontAt[0], -model.frontAt[1]), back: merged(model.back).translate(0, -model.backAt[0], -model.backAt[1]),
    };
    made.set(kind, found);
  }
  return found;
}

/** One animal. `material` is clay that wears painted colours. */
export function createAnimal(kind: Animal, material: THREE.Material) {
  const group = new THREE.Group();
  const inner = new THREE.Group();
  const { model, ...shape } = shapes(kind);
  const [body, front, back] = [shape.body, shape.front, shape.back].map(geometry => new THREE.Mesh(geometry, material)) as [THREE.Mesh, THREE.Mesh, THREE.Mesh];
  front.position.set(0, ...model.frontAt);
  back.position.set(0, ...model.backAt);
  inner.add(body, front, back);
  inner.scale.setScalar(SIZES[kind] ?? 1);
  group.add(inner);
  return {
    group,
    /** `leap` is how high in a jump, from 0 to 1; `way` from -1 on the way up to 1 on the way down; `squash` how much it gives. */
    pose(leap: number, way: number, squash = 0) {
      // Front legs reach out ahead and back legs trail, then the front ones come down first.
      front.rotation.x = -leap * (kind === 'penguin' ? 0 : 1.05 - 0.45 * way);
      back.rotation.x = leap * (kind === 'kangaroo' ? 0.5 : kind === 'penguin' ? 0.3 : 0.95 - 0.35 * way);
      if (kind === 'penguin') front.scale.x = 1 + leap * 0.55;
      inner.rotation.x = 0.34 * way * Math.min(1, leap * 3);
      inner.scale.set(1 + 0.5 * squash, 1 - squash, 1 + 0.5 * squash).multiplyScalar(SIZES[kind] ?? 1);
    },
  };
}
