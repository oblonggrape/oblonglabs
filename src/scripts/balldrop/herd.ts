// A small herd of brown clay buffalo, wandering the open ground of western New York.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clay, kneaded, roll } from './clay-stuff';
import type { ClayProps } from './clay';
import type { Caster } from './shadows';

const HOME = { lat: 42.35, lon: -79.2 };
/** How far they stray from home, how far apart they keep, and how fast they amble, in globe radii (a second). */
const RANGE = 0.03;
const APART = 0.0145;
const AMBLE = 0.0026;
/** The size of each, the last two being calves. */
const SIZES = [1, 0.92, 1.05, 0.88, 0.97, 0.6, 0.55];
const SCALE = 0.0088;

/** Ground to keep off: a place, and how far round it. */
export interface Obstacle { up: THREE.Vector3; round: () => number }

/** One buffalo looking along +z, its feet at 0: a body, a hump, a big low head and four stubby legs. */
function model() {
  const lump = (x: number, y: number, z: number, wide: number, tall: number, long: number) => {
    const ball = new THREE.SphereGeometry(1, 20, 14);
    ball.scale(wide, tall, long);
    ball.translate(x, y, z);
    return ball;
  };
  const leg = (x: number, z: number) => { const part = roll(0.13, 0.15, 0.46, 10); part.translate(x, 0.22, z); return part; };
  const parts = [
    lump(0, 0.68, -0.2, 0.37, 0.36, 0.62),
    lump(0, 0.84, 0.22, 0.39, 0.46, 0.42),
    lump(0, 0.6, 0.74, 0.25, 0.32, 0.29),
    leg(-0.21, 0.32), leg(0.21, 0.32), leg(-0.2, -0.52), leg(0.2, -0.52),
  ].map(part => kneaded(part, 0.016, 1.3));
  const whole = mergeGeometries(parts, false)!;
  for (const part of parts) part.dispose();
  return whole;
}

export function createHerd(place: (lat: number, lon: number) => THREE.Vector3, pasture: ClayProps['pasture'], obstacles: Obstacle[], still: boolean) {
  const group = new THREE.Group();
  group.name = 'Clay buffalo';
  const home = place(HOME.lat, HOME.lon).normalize();
  const east = new THREE.Vector3(0, 1, 0).cross(home).normalize();
  const north = home.clone().cross(east);
  const geometry = model();
  const brown = clay(0x7d4f30, 0.3, 0.2, 0.3);
  const herd = SIZES.map((size, i) => {
    const mesh = new THREE.Mesh(geometry, brown);
    group.add(mesh);
    const angle = i * 2.4;
    const out = RANGE * (0.25 + 0.6 * ((i * 0.37) % 1));
    const caster: Caster = { up: home.clone(), wide: 0, tall: 0 };
    // x is east and y north of home, and `way` the direction it faces, clockwise from north.
    return { mesh, size, caster, x: Math.cos(angle) * out, y: Math.sin(angle) * out, way: i * 1.9, turn: 0, walking: i % 2 === 0, until: 0, steps: i };
  });
  // Only what stands near enough to get in the way.
  const near = obstacles.filter(({ up }) => up.angleTo(home) < 0.14).map(({ up, round }) => ({ x: up.dot(east), y: up.dot(north), round }));

  /** How far from the centre the ground is. */
  function ground(up: THREE.Vector3) {
    const { south, west, step, columns, heights } = pasture;
    const rows = heights.length / columns;
    const row = THREE.MathUtils.clamp((Math.asin(up.y) * THREE.MathUtils.RAD2DEG - south) / step, 0, rows - 1.001);
    const column = THREE.MathUtils.clamp((Math.atan2(-up.z, up.x) * THREE.MathUtils.RAD2DEG - west) / step, 0, columns - 1.001);
    const [r, c] = [Math.floor(row), Math.floor(column)];
    const at = (dr: number, dc: number) => heights[(r + dr) * columns + c + dc]!;
    const lerp = THREE.MathUtils.lerp;
    return lerp(lerp(at(0, 0), at(0, 1), column - c), lerp(at(1, 0), at(1, 1), column - c), row - r);
  }

  const forward = new THREE.Vector3();
  const side = new THREE.Vector3();
  const basis = new THREE.Matrix4();
  const rock = new THREE.Quaternion();
  const tip = new THREE.Euler();
  return {
    group,
    casters: herd.map(({ caster }) => caster),
    /** `poked` is how far a place is pushed in, and `dance` how much they dance and where in the beat. */
    update(now: number, delta: number, grown: number, poked: (up: THREE.Vector3) => number, deep: number, dance: THREE.Vector2) {
      const big = Math.min(grown, 1.8);
      herd.forEach((one, i) => {
        if (!still) {
          if (now > one.until) {
            // Amble for a while, then stand about for a while.
            one.walking = !one.walking;
            one.until = now + 2500 + Math.random() * (one.walking ? 6000 : 4500);
            one.turn = (Math.random() - 0.5) * 0.9;
          }
          if (one.walking) {
            one.way += one.turn * delta;
            const out = Math.hypot(one.x, one.y);
            if (out > RANGE * big) {
              // Far enough: round it comes, towards home.
              const back = Math.atan2(-one.x, -one.y);
              one.way += Math.atan2(Math.sin(back - one.way), Math.cos(back - one.way)) * Math.min(1, delta * 1.6);
            }
            one.x += Math.sin(one.way) * AMBLE * big * delta;
            one.y += Math.cos(one.way) * AMBLE * big * delta;
            one.steps += delta * 7;
          }
        }
        // Out of the way of each other, and of the round bases of the drops.
        const keepOff = (x: number, y: number, gap: number) => {
          const [dx, dy] = [one.x - x, one.y - y];
          const apart = Math.hypot(dx, dy) || 1e-6;
          if (apart >= gap) return;
          one.x = x + dx / apart * gap;
          one.y = y + dy / apart * gap;
        };
        herd.forEach((other, j) => { if (j < i) keepOff(other.x, other.y, APART * big * (one.size + other.size) / 2); });
        for (const { x, y, round } of near) keepOff(x, y, round() + 0.006 * big);

        const { mesh, caster } = one;
        const { up } = caster;
        up.copy(home).addScaledVector(east, one.x).addScaledVector(north, one.y).normalize();
        forward.copy(north).multiplyScalar(Math.cos(one.way)).addScaledVector(east, Math.sin(one.way));
        forward.addScaledVector(up, -forward.dot(up)).normalize();
        side.crossVectors(up, forward);
        const push = poked(up);
        const squash = THREE.MathUtils.clamp(push, -0.6, 1.2) + dance.x * 0.3 * Math.sin(dance.y + i);
        const size = SCALE * one.size * big;
        // It waddles as it walks, a little hop to each step.
        const stride = one.walking && !still ? Math.sin(one.steps) : 0;
        mesh.position.copy(up).multiplyScalar(ground(up) - push * deep + size * (0.06 * Math.abs(stride) - 0.05));
        mesh.quaternion.setFromRotationMatrix(basis.makeBasis(side, up, forward))
          .multiply(rock.setFromEuler(tip.set(one.walking ? 0 : 0.07, 0, 0.07 * stride + dance.x * 0.16 * Math.sin(dance.y / 2 + i))));
        mesh.scale.set(size * (1 + 0.3 * squash), size * (1 - 0.5 * squash), size * (1 + 0.3 * squash));
        caster.wide = size * 0.85;
        caster.tall = size * 0.9;
      });
    },
  };
}
