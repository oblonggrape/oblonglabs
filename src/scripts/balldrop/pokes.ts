// Thumbs pressed into the clay world. The ground gives, whatever stands there squashes, and both spring back.
import * as THREE from 'three';

/** Seconds until a poke has settled. */
const SETTLED = 2.4;

interface Shared { pokes: { value: THREE.Vector4[] }; pokeWide: { value: number }; pokeDeep: { value: number } }

/** How far in a poke is, `seconds` after it: 1 when pushed right in, and below 0 as it springs past where it started. */
export function spring(seconds: number, still = false) {
  if (seconds < 0 || seconds > SETTLED) return 0;
  if (still) return Math.max(0, 1 - seconds);
  if (seconds < 0.06) return seconds / 0.06;
  const after = seconds - 0.06;
  return Math.exp(-2.7 * after) * Math.cos(10 * after) * (1 - THREE.MathUtils.smoothstep(seconds, 1.8, SETTLED));
}

/** Something off the ground that can be poked: where it is, how far from there counts as touching it, and when it last was. */
export interface Loose { at: THREE.Vector3; reach: number; poked: number }
const towards = new THREE.Vector3();

/** Pokes the nearest of `things` on the line of sight, if one is closer than `limit`. */
export function prod(things: Loose[], ray: THREE.Ray, limit: number, now: number) {
  let hit: Loose | null = null;
  for (const thing of things) {
    const along = towards.copy(thing.at).sub(ray.origin).dot(ray.direction);
    if (along <= 0 || along >= limit || ray.distanceToPoint(thing.at) > thing.reach) continue;
    limit = along;
    hit = thing;
  }
  if (hit) hit.poked = now;
  return Boolean(hit);
}

export function createPokes(shared: Shared, still: boolean) {
  const started = shared.pokes.value.map(() => -Infinity);
  let next = 0;
  return {
    /** `up` points at the spot from the middle of the globe, and `wide` is how far the dent reaches, in globe radii. */
    press(up: THREE.Vector3, wide: number, now: number) {
      shared.pokes.value[next]!.set(up.x, up.y, up.z, 0);
      started[next] = now;
      next = (next + 1) % started.length;
      shared.pokeWide.value = wide;
      shared.pokeDeep.value = Math.min(0.02, wide * 0.3);
    },
    update(now: number) { shared.pokes.value.forEach((poke, i) => { poke.w = spring((now - started[i]!) / 1000, still); }); },
    /** How far in it is at a place: the same sum as `poked` in clay.ts. */
    at(up: THREE.Vector3) {
      let sum = 0;
      for (const { x, y, z, w } of shared.pokes.value) {
        if (w) sum += w * Math.exp(-((up.x - x) ** 2 + (up.y - y) ** 2 + (up.z - z) ** 2) / shared.pokeWide.value ** 2);
      }
      return sum;
    },
  };
}
