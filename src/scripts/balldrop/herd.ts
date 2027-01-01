// A small herd of brown clay buffalo, wandering the open ground of western New York.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clay, kneaded, roll } from './clay-stuff';
import { keepDry, SHORE, type ClayProps } from './clay';
import type { Caster } from './shadows';

const HOME = { lat: 42.25, lon: -77.7 };
/** How far they stray from home, how far apart they keep, and how fast they amble, in globe radii (a second). */
const RANGE = 0.019;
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

  const spot = new THREE.Vector3();
  const upAt = (x: number, y: number, up = spot) => up.copy(home).addScaledVector(east, x).addScaledVector(north, y).normalize();
  /** The Great Lakes are close by on two sides. */
  const wet = (x: number, y: number) => ground(upAt(x, y)) < 1 + SHORE;
  for (const one of herd) for (let i = 0; i < 20 && wet(one.x, one.y); i++) { one.x *= 0.9; one.y *= 0.9; }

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
      const big = Math.min(grown, 1.25);
      const from = herd.map(({ x, y }) => ({ x, y }));
      if (!still) {
        for (const one of herd) {
          if (now > one.until) {
            // Amble for a while, then stand about for a while.
            one.walking = !one.walking;
            one.until = now + 2500 + Math.random() * (one.walking ? 6000 : 4500);
            one.turn = (Math.random() - 0.5) * 0.9;
          }
          if (one.walking) {
            one.way += one.turn * delta;
            const out = Math.hypot(one.x, one.y);
            if (out > RANGE * big || wet(one.x + Math.sin(one.way) * 0.006 * big, one.y + Math.cos(one.way) * 0.006 * big)) {
              // Far enough, or water ahead: round it comes, towards home.
              const back = Math.atan2(-one.x, -one.y);
              one.way += Math.atan2(Math.sin(back - one.way), Math.cos(back - one.way)) * Math.min(1, delta * 1.6);
            }
            one.x += Math.sin(one.way) * AMBLE * big * delta;
            one.y += Math.cos(one.way) * AMBLE * big * delta;
            one.steps += delta * 7;
          }
        }
      }
      // Out of the way of each other, a shove shared between the two, and of the round bases of the drops.
      for (let pass = 0; pass < 4; pass++) {
        herd.forEach((one, i) => {
          for (const other of herd.slice(0, i)) {
            const [dx, dy] = [one.x - other.x, one.y - other.y];
            const apart = Math.hypot(dx, dy) || 1e-6;
            const shove = (APART * big * (one.size + other.size) / 2 - apart) / apart / 2;
            if (shove <= 0) continue;
            one.x += dx * shove; one.y += dy * shove;
            other.x -= dx * shove; other.y -= dy * shove;
          }
        });
      }
      for (const one of herd) {
        for (const base of near) {
          const [dx, dy] = [one.x - base.x, one.y - base.y];
          const apart = Math.hypot(dx, dy) || 1e-6;
          const gap = base.round() + 0.006 * big;
          if (apart < gap) { one.x = base.x + dx / apart * gap; one.y = base.y + dy / apart * gap; }
        }
      }
      herd.forEach((one, i) => {
        keepDry(one, from[i]!.x, from[i]!.y, wet);
        const { mesh, caster } = one;
        const { up } = caster;
        upAt(one.x, one.y, up);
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
