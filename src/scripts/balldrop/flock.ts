// Counting sheep, in clay: the animals of a place hop over a little fence one after another, and each one's number pops
// up beside the friend who is counting them.
import * as THREE from 'three';
import type { Animal } from '../../data/calm';
import { createAnimal } from './animals';
import { clay, merged, paintedClay, roll, soft } from './clay-stuff';
import { numberShape, PIGMENTS } from './numbers';
import type { Caster } from './shadows';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
/** All in the size of a friend, who is a little over 1 tall: how far apart they hop, where the line of them runs, how big they are and how high they go. */
const APART = 2.8;
const AHEAD = 2.5;
const BIG = 0.78;
const HIGH = 0.66;
/** Past this they are gone. */
const EDGE = 2.5;

function fence() {
  const wood = 0xfaf0dc;
  const parts = [-1, 1].map(s => soft(roll(0.075, 0.065, 0.66, 10).translate(0, 0.3, s * 0.5), wood, 0.012));
  for (const y of [0.24, 0.47]) parts.push(soft(roll(0.05, 0.05, 1.34, 10).rotateX(Math.PI / 2 + (y > 0.3 ? 0.05 : -0.04)).translate(0.02, y, 0), 0xf3e2c4, 0.012));
  return merged(parts);
}

/** `ground` says how high the land is at a latitude and longitude. */
export function createFlock(ground: (lat: number, lon: number) => number, still: boolean) {
  const group = new THREE.Group();
  group.visible = false;
  const painted = paintedClay(0.5, 0.05);
  const posts = new THREE.Mesh(fence(), painted);
  // Turned a little, to be seen.
  posts.rotation.y = 0.62;
  const number = new THREE.Mesh(new THREE.BufferGeometry(), clay(0xffffff, 0.5, 0.05));
  number.visible = false;
  group.add(posts, number);
  const casters: Caster[] = [0, 1, 2, 3].map(() => ({ up: new THREE.Vector3(0, 1, 0), wide: 0, tall: 0 }));
  let who = -1;
  let size = 1;
  let here: ReturnType<typeof createAnimal>[] = [];
  /** How far the clay stands above or below the friend's feet along the line, from -3 to 3. */
  let lie: number[] = [];
  let open = 0;
  const spot = new THREE.Vector3();
  const rise = (x: number) => { const at = clamp(x + 3, 0, 5.999); const i = Math.floor(at); return lerp(lie[i]!, lie[i + 1]!, at - i); };
  const inWorld = (x: number, y: number, z: number) => group.localToWorld(spot.set(x, y, z));

  return {
    group,
    casters,
    /** Sets the scene in front of somebody, `tall` in globe radii. */
    meet(index: number, kind: Animal, root: THREE.Object3D, foot: number, tall: number) {
      if (who === index) return;
      who = index;
      size = tall;
      group.position.copy(root.position);
      group.quaternion.copy(root.quaternion);
      group.scale.setScalar(size);
      group.updateMatrixWorld();
      lie = Array.from({ length: 7 }, (_, i) => {
        const up = inWorld(i - 3, 0, AHEAD).normalize();
        const high = 1 + ground(Math.asin(up.y) * THREE.MathUtils.RAD2DEG, Math.atan2(-up.z, up.x) * THREE.MathUtils.RAD2DEG);
        // The world falls away to either side, as well.
        return clamp((high - foot - 0.5 * ((i - 3) ** 2 + AHEAD ** 2) * size * size) / size, -1, 1);
      });
      for (const { group: old } of here) group.remove(old);
      here = [0, 1, 2].map(() => createAnimal(kind, painted));
      for (const { group: one } of here) { one.rotation.y = Math.PI / 2; group.add(one); }
    },
    /** `passed` is how many have gone over, in parts, and `numbered` whether they are being counted. Null packs it all away. */
    update(passed: number | null, numbered: boolean, delta: number) {
      open += (Number(passed !== null) - open) * (still ? 1 : 1 - Math.exp(-delta * 4));
      if (passed === null && open < 0.02) { if (who >= 0) { who = -1; group.visible = false; for (const caster of casters) caster.wide = 0; } return; }
      if (who < 0) return;
      group.visible = true;
      posts.position.set(0, rise(0), AHEAD);
      posts.scale.setScalar(open);
      const now = Math.floor(passed ?? 0);
      const into = still ? 0.8 : (passed ?? 0) - now;
      // They line up, leap, and wait their turn again.
      const moved = smoothstep(into, 0.06, 0.66);
      here.forEach(({ group: one, pose }, i) => {
        // The one that has been over, the one whose turn it is, and the next.
        const x = (moved - 0.5 + 1 - i) * APART;
        const near = Math.min(1, Math.abs(x) / 0.95);
        const leap = 1 - near * near;
        const big = BIG * open * smoothstep(EDGE - Math.abs(x), 0, 0.5) * (i === 0 && now === 0 ? 0 : 1);
        one.visible = big > 0.01;
        // Little steps on the way, and a crouch before and after.
        const step = Math.abs(Math.sin(x * 5.2)) * 0.07 * Math.sin(Math.PI * moved);
        const crouch = 0.16 * Math.exp(-(((Math.abs(x) - 1.02) / 0.16) ** 2));
        one.position.set(x, rise(x) + leap * HIGH + step * (1 - leap), AHEAD);
        one.scale.setScalar(Math.max(0.001, big));
        pose(leap, clamp(x / 0.95, -1, 1) * Number(leap > 0), crouch);
        const caster = casters[i]!;
        caster.up.copy(inWorld(x, 0, AHEAD)).normalize();
        caster.wide = big * size * 0.5;
        caster.tall = big * size;
        caster.lift = leap * HIGH * size;
      });
      const count = now + 1;
      const shown = numbered && count <= 10 ? (still ? 1 : smoothstep(into, 0.3, 0.42) * (1 - smoothstep(into, 0.93, 1))) : 0;
      number.visible = shown > 0.02;
      if (number.visible) {
        number.geometry = numberShape(count);
        number.material.color.set(PIGMENTS[count % PIGMENTS.length]!);
        // It springs up a little too tall first.
        const spring = still ? 0 : 0.3 * Math.exp(-((into - 0.42) * 16)) * Math.sin(Math.max(0, into - 0.38) * 40) * Number(into > 0.38);
        number.position.set(1.45, rise(1.2) * 0.5 + 0.1, 0.1);
        number.scale.set(shown * (1 - spring * 0.6), shown * (1 + spring), shown).multiplyScalar(open * 1.05);
        number.rotation.set(-0.15, -0.12, still ? 0 : 0.05 * Math.sin(into * 9));
      }
      const post = casters[3]!;
      post.up.copy(inWorld(0, 0, AHEAD)).normalize();
      post.wide = open * size * 0.42;
      post.tall = open * size * 0.5;
    },
  };
}
