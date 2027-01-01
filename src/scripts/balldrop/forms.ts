// The plain solid forms of the Clay Wanderers, worked out from their pictures: soft squares, triangles, hexagons and
// pebbles. Each is given by how far its surface is from its middle in any direction, so that eyes, arms and hands can
// be set exactly on it.
import * as THREE from 'three';
import type { Friend } from '../../data/calm';

/** 1 on the surface, less inside and more outside. Twice as far from the middle is twice as much. */
type Gauge = (x: number, y: number, z: number) => number;
type Plane = readonly [x: number, y: number, z: number, away: number];

/** A solid cut by flat sides, `away` from the middle each. The higher `crisp` is, the less its edges are rubbed round. */
function cut(sides: Plane[], crisp: number): Gauge {
  const planes = sides.map(([x, y, z, away]) => { const long = Math.hypot(x, y, z) * away; return [x / long, y / long, z / long] as const; });
  return (x, y, z) => planes.reduce((sum, [a, b, c]) => sum + Math.max(0, a * x + b * y + c * z) ** crisp, 0) ** (1 / crisp);
}
/** The same on the left and right. */
const both = (x: number, y: number, z: number, away: number): Plane[] => [[x, y, z, away], [-x, y, z, away]];
const through = (x: number, y: number, px: number, py: number) => (x * px + y * py) / Math.hypot(x, y);
const slab = (deep: number): Plane[] => [[0, 0, 1, deep], [0, 0, -1, deep]];
const level = (top: number, bottom = top): Plane[] => [[0, 1, 0, top], [0, -1, 0, bottom]];
/** Rolled rather than cut. `lean` pushes the top over to the right. */
const rolled = (wide: number, tall: number, deep: number, full = 2, lean = 0): Gauge =>
  (x, y, z) => (Math.abs((x - lean * y) / wide) ** full + Math.abs(y / tall) ** full + Math.abs(z / deep) ** full) ** (1 / full);

const GAUGES: Record<Friend['form'], Gauge> = {
  square: cut([...both(1, 0, 0, 0.47), ...level(0.45), ...slab(0.37)], 11),
  rectangle: cut([...both(1, 0, 0, 0.57), ...level(0.4), ...slab(0.36)], 11),
  trapezoid: cut([...both(0.86, 0.2, 0, through(0.86, 0.2, 0.53, -0.43)), ...level(0.44), [0, 0.1, 1, 0.37], [0, 0.1, -1, 0.37]], 11),
  triangle: cut([...both(0.98, 0.56, 0, through(0.98, 0.56, 0, 0.56)), [0, 0.42, 0.98, through(0.98, 0.42, 0, 0.56)], [0, 0.42, -0.98, through(0.98, 0.42, 0, 0.56)], [0, -1, 0, 0.4]], 10),
  hexagon: cut([...both(0.44, 0.25, 0, through(0.44, 0.25, 0.53, 0)), ...both(0.44, -0.25, 0, through(0.44, 0.25, 0.53, 0)), ...level(0.45), ...slab(0.36)], 13),
  diamond: cut([...both(0.44, 0.44, 0, through(0.44, 0.44, 0.48, 0.1)), ...both(0.55, -0.27, 0, through(0.55, -0.27, 0.48, 0.1)), ...level(0.56, 0.45), ...slab(0.36)], 8),
  sphere: rolled(0.48, 0.48, 0.44),
  pebble: rolled(0.47, 0.45, 0.4, 2, 0.32),
  oval: rolled(0.62, 0.37, 0.4, 2.35),
};

/** How long the legs are, from the ground to the underside of the body. */
export const LEG = 0.32;

export function formOf(name: Friend['form']) {
  const gauge = GAUGES[name];
  const reach = (x: number, y: number, z: number) => 1 / gauge(x, y, z);
  /** How far out the surface is in one direction, from a point off the middle. */
  const out = (x: number, y: number, z: number, [dx, dy, dz]: readonly [number, number, number]) => {
    let [inside, outside] = [0, 1.5];
    for (let i = 0; i < 24; i++) { const half = (inside + outside) / 2; if (gauge(x + dx * half, y + dy * half, z + dz * half) < 1) inside = half; else outside = half; }
    return inside;
  };
  const [top, bottom] = [reach(0, 1, 0), reach(0, -1, 0)];
  return {
    /** From the middle of the body to its top, and to the ground. */
    top, middle: LEG + bottom, tall: top + bottom,
    /** From the middle to the side, wherever it is widest. */
    wide: Math.max(...[0, -0.15, -0.3].map(y => out(0, y, 0, [1, 0, 0]))),
    /** How far forward the surface is at a spot on the front. */
    front: (x: number, y: number) => out(x, y, 0, [0, 0, 1]),
    /** And how far out at the side. */
    side: (y: number, left = false) => out(0, y, 0, [left ? -1 : 1, 0, 0]),
    /** And how far down the underside is. */
    under: (x: number) => out(x, 0, 0, [0, -1, 0]),
    /** How far a spot sticks out from the surface, as a share of the way there. */
    relief: (x: number, y: number, z: number) => gauge(x, y, z) - 1,
    /** The body itself, around its middle. */
    shape() {
      const ball = new THREE.SphereGeometry(1, 72, 48);
      const at = ball.getAttribute('position');
      for (let i = 0; i < at.count; i++) {
        const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
        const far = reach(x, y, z);
        at.setXYZ(i, x * far, y * far, z * far);
      }
      return ball;
    },
  };
}
