// Tiny clay friends out in the world. Some are fast asleep under a blanket. The others can't settle, until somebody
// breathes with them.
import * as THREE from 'three';
import { friends, type Act, type Friend } from '../../data/calm';
import { createAnimal } from './animals';
import { block, clay, lump, merged, paintedClay, pyramid, roll, soft } from './clay-stuff';
import { prod, spring, type Loose } from './pokes';
import type { Caster } from './shadows';

const { lerp, smoothstep } = THREE.MathUtils;
/** How tall one is, in globe radii. */
const TALL = 0.0155;
const INK = 0x2b2024;
const UP = new THREE.Vector3(0, 1, 0);

/** Lying down to breathe with the belly: where that is, the hand on the chest and the face by then, how far forward the front is, how deep the back, and how far out the shoulders are. */
const LYING: Record<Friend['shape'], readonly [belly: number, chest: number, face: number, front: number, back: number, shoulder: number]> = {
  cube: [0.42, 0.66, 0.13, 0.39, 0.4, 0.46], pyramid: [0.42, 0.66, 0.15, 0.42, 0.47, 0.36], ball: [0.44, 0.68, 0.14, 0.45, 0.47, 0.46], bean: [0.52, 0.78, 0.13, 0.35, 0.36, 0.35],
};
/** Turned side-on, so that the belly shows against the sky. */
const ASIDE = 0.98;
const ARMS: Record<Friend['shape'], number> = { cube: 0.48, pyramid: 0.42, ball: 0.49, bean: 0.37 };

/** Where the face goes on each shape: how high, how far forward, how far back it leans, and how wide apart the eyes are. */
const FACES: Record<Friend['shape'], readonly [y: number, z: number, lean: number, apart: number]> = {
  cube: [0.72, 0.41, 0, 0.19], pyramid: [0.58, 0.33, 0.42, 0.15], ball: [0.72, 0.46, 0.12, 0.17], bean: [0.9, 0.35, 0, 0.14],
};

function body({ shape, color }: Friend) {
  const main = shape === 'cube' ? block(0.92, 0.84, 0.8, 0.36, 5).translate(0, 0.66, 0)
    : shape === 'pyramid' ? pyramid(0.6, 1.08).translate(0, 0.2, 0)
    : shape === 'ball' ? lump(0, 0.68, 0, 0.5, 0.49, 0.48)
    : new THREE.CapsuleGeometry(0.36, 0.56, 8, 20).translate(0, 0.84, 0);
  const parts = [soft(main, color, 0.014)];
  // A pyramid is open underneath, which shows when it lies down.
  if (shape === 'pyramid') parts.push(soft(block(0.98, 0.26, 0.98, 0.46, 5).translate(0, 0.3, 0), color, 0.01));
  for (const s of [-1, 1]) {
    parts.push(soft(roll(0.085, 0.08, 0.34, 10).translate(s * 0.19, 0.17, 0), color, 0.008), soft(lump(s * 0.19, 0.05, 0.06, 0.12, 0.07, 0.17), color, 0.006));
  }
  return merged(parts);
}
const arms = ({ shape, color }: Friend) => merged([-1, 1].map(s => soft(roll(0.07, 0.06, 0.34, 10).rotateZ(s * 0.75).translate(s * (ARMS[shape] + 0.07), 0.5, 0.05), color, 0.008)));
/** An arm 1 long, to be laid from a shoulder to wherever its hand is. */
const reach = (color: number) => soft(new THREE.CylinderGeometry(0.062, 0.072, 1, 12, 4), color, 0.006);
const hand = (color: number) => soft(lump(0, 0, 0, 0.095, 0.075, 0.1), color, 0.006);
/** A round tummy, paler than the rest. */
function tummy(color: number) {
  const { h, s, l } = new THREE.Color(color).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
  return soft(new THREE.SphereGeometry(1, 30, 20), new THREE.Color().setHSL(h, s * 0.9, l + (1 - l) * 0.34, THREE.SRGBColorSpace).getHex(), 0.012);
}
/** Something soft to lie on: a thick rug with rounded corners, and a pillow. */
function mat({ blanket, shape }: Friend) {
  const [long, middle, head] = shape === 'bean' ? [1.02, -0.22, -0.85] : [0.86, -0.1, -0.56];
  const rug = new THREE.SphereGeometry(1, 40, 14);
  const at = rug.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const hem = 1 + 0.025 * Math.sin(Math.atan2(z, x) * 9);
    at.setXYZ(i, Math.sign(x) * Math.abs(x) ** 0.55 * 0.62 * hem, Math.sign(y) * Math.abs(y) ** 0.6 * 0.075, Math.sign(z) * Math.abs(z) ** 0.55 * long * hem);
  }
  return merged([soft(rug.translate(0, 0.02, middle), blanket, 0.016), soft(lump(0, 0.17, head, 0.5, 0.2, 0.29), 0xfdf3e0, 0.014)]);
}

const arc = (r: number, thick: number, x: number, y: number, flip: boolean) => {
  const bow = new THREE.TorusGeometry(r, thick, 7, 14, Math.PI);
  if (flip) bow.rotateZ(Math.PI);
  return bow.translate(x, y, 0);
};
function face({ shape }: Friend, calm: boolean) {
  const [y, z, lean, apart] = FACES[shape];
  const parts: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    if (calm) parts.push(soft(arc(0.075, 0.02, s * apart, 0.02, true), INK, 0.002), soft(lump(s * (apart + 0.1), -0.1, -0.01, 0.06, 0.04, 0.025), 0xf0909a, 0.003));
    else {
      parts.push(soft(lump(s * apart, 0.02, 0, 0.115, 0.13, 0.07), 0xfffaf0, 0.004), soft(lump(s * apart + 0.015, 0.01, 0.055, 0.052, 0.06, 0.035), INK, 0.002));
      // Brows up in the middle.
      parts.push(soft(roll(0.02, 0.02, 0.15, 8).rotateZ(Math.PI / 2 - s * 0.45).translate(s * apart, 0.2, 0.01), INK, 0.002));
    }
  }
  parts.push(calm ? soft(arc(0.06, 0.017, 0, -0.1, true), INK, 0.002) : soft(arc(0.055, 0.019, 0, -0.19, false), INK, 0.002));
  return merged(parts).rotateX(-lean).translate(0, y, z);
}

function bedding({ blanket, shape }: Friend) {
  const wide = shape === 'bean' ? 0.52 : 0.66;
  const cover = new THREE.SphereGeometry(1, 30, 18);
  const at = cover.getAttribute('position');
  // Draped: flat underneath, and rumpled at the hem.
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const hem = 1 + 0.07 * Math.sin(Math.atan2(z, x) * 7) * (1 - Math.abs(y));
    at.setXYZ(i, Math.sign(x) * Math.abs(x) ** 0.75 * wide * hem, Math.max(y, -0.05) * 0.56, Math.sign(z) * Math.abs(z) ** 0.75 * 0.5 * hem);
  }
  return merged([soft(cover.translate(0, 0.06, 0.42), blanket, 0.02), soft(lump(0, 0.08, -0.52, 0.5, 0.13, 0.3), 0xfdf3e0, 0.014)]);
}

const letter = () => merged([roll(0.05, 0.05, 0.34, 8).rotateZ(Math.PI / 2).translate(0, 0.16, 0), roll(0.05, 0.05, 0.42, 8).rotateZ(-0.78).translate(0, 0, 0), roll(0.05, 0.05, 0.34, 8).rotateZ(Math.PI / 2).translate(0, -0.16, 0)]
  .map(part => soft(part, 0xfffaf0, 0.006)));

/** `place` turns a latitude and longitude into a direction, and `ground` says how high the land is there. */
export function createFriends(place: (lat: number, lon: number) => THREE.Vector3, ground: (lat: number, lon: number) => number, still: boolean) {
  const group = new THREE.Group();
  const painted = paintedClay(0.5, 0.05);
  const pale = clay(0xffffff, 0.5, 0.03, 0, 0.5);
  pale.vertexColors = true;
  const zed = letter();
  const casters: Caster[] = [];
  const all = friends.map((friend, index) => {
    const root = new THREE.Group();
    const doll = new THREE.Group();
    const parts = { body: new THREE.Mesh(body(friend), painted), awake: new THREE.Mesh(face(friend, false), painted), calm: new THREE.Mesh(face(friend, true), painted), bed: new THREE.Mesh(bedding(friend), painted) };
    doll.add(parts.body, parts.awake, parts.calm);
    const loll = new THREE.Mesh(arms(friend), painted);
    doll.add(loll);
    doll.rotation.order = 'YXZ';
    const zeds = [0, 1, 2].map(() => new THREE.Mesh(zed, pale));
    root.add(doll, parts.bed, ...zeds);
    const up = place(friend.lat, friend.lon).normalize();
    const foot = 1 + ground(friend.lat, friend.lon) - 0.0006;
    // Facing south, where the camera looks from.
    const east = new THREE.Vector3(0, 1, 0).cross(up).normalize();
    root.position.copy(up).multiplyScalar(foot);
    root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(east, up, east.clone().cross(up)));
    group.add(root);
    const caster: Caster = { up, wide: 0, tall: 0 };
    casters.push(caster);
    const loose: Loose = { at: up.clone(), reach: 0, poked: -Infinity };
    return { friend, index, root, doll, parts, loll, zeds, up, foot, caster, loose, sleep: friend.asleep ? 1 : 0, goal: friend.asleep ? 1 : 0, breath: 0, act: null as Act | null, lying: 0, bed: null as ReturnType<typeof lieDown> | null, size: TALL };
  });

  /** What it takes to breathe with the belly: a mat, a tummy, hands to put on it, and somebody small to give a ride. */
  function lieDown(friend: Friend, root: THREE.Group, doll: THREE.Group) {
    const mesh = (geometry: THREE.BufferGeometry) => new THREE.Mesh(geometry, painted);
    const bed = { belly: mesh(tummy(friend.color)), mat: mesh(mat(friend)), reach: [0, 1].map(() => mesh(reach(friend.color))), hands: [0, 1].map(() => mesh(hand(friend.color))), rider: createAnimal(friend.near, painted) };
    bed.mat.rotation.y = ASIDE;
    bed.rider.group.rotation.set(Math.PI / 2, Math.PI, 0);
    root.add(bed.mat);
    doll.add(bed.belly, ...bed.reach, ...bed.hands, bed.rider.group);
    return bed;
  }

  const eyeWay = new THREE.Vector3();
  const hold = new THREE.Vector3();
  const end = new THREE.Vector3();
  return {
    group,
    casters,
    /** Which one is on the line of sight, if any is closer than `limit`. */
    poke(ray: THREE.Ray, limit: number, now: number) {
      if (!prod(all.map(one => one.loose), ray, limit, now)) return null;
      return all.findIndex(one => one.loose.poked === now);
    },
    /** Sends one off to sleep, or wakes it. */
    settle(index: number, asleep: boolean) { all[index]!.goal = asleep ? 1 : 0; },
    /** What one is acting out with somebody, or null when they are done. */
    perform(index: number, act: Act | null) {
      const one = all[index]!;
      one.act = act;
      one.breath = act?.breath ?? 0;
      if (act?.show === 'belly') one.bed ??= lieDown(one.friend, one.root, one.doll);
    },
    /** Where one stands. */
    spot(index: number) { const { root, foot, size } = all[index]!; return { root, foot, size }; },
    asleep: (index: number) => all[index]!.goal === 1,
    /** Just above the head of one, in the world. */
    above(index: number) {
      const { up, foot, size, sleep, lying, breath } = all[index]!;
      // Full of air it is taller, and lying down whoever is on the belly needs room as well.
      return up.clone().multiplyScalar(foot + size * lerp(lerp(1.45, 1.0, sleep) + 0.28 * breath, 2.05, lying));
    },
    /** They grow a little as you pull back, or nobody would ever find them. */
    update(now: number, delta: number, eye: THREE.Vector3, grown: number, dance: THREE.Vector2) {
      const time = still ? 0 : now / 1000;
      eyeWay.copy(eye).normalize();
      for (const one of all) {
        const { root, doll, parts, loll, zeds, up, foot, caster, loose, index, act, bed } = one;
        one.sleep += (one.goal - one.sleep) * (still ? 1 : 1 - Math.exp(-delta * 1.3));
        const sleep = one.sleep;
        root.visible = eyeWay.dot(up) > -0.05;
        one.size = TALL * Math.min(2.1, grown);
        const size = one.size;
        caster.wide = root.visible ? size * 0.55 : 0;
        caster.tall = size * lerp(0.9, 0.35, sleep);
        loose.at.copy(up).multiplyScalar(foot + size * 0.5);
        loose.reach = size * 0.95;
        if (!root.visible) continue;
        const push = spring((now - loose.poked) / 1000, still) + dance.x * 0.3 * Math.sin(dance.y + index);
        root.scale.set(size * (1 + 0.22 * push), size * (1 - 0.35 * push), size * (1 + 0.22 * push));
        // Shifting from foot to foot and shivering, or flat on its back.
        one.lying += (Number(act?.show === 'belly') - one.lying) * (still ? 1 : 1 - Math.exp(-delta * 2.2));
        const lying = one.lying < 0.01 ? 0 : one.lying;
        // Counting settles the nerves a little more each time.
        const settled = act?.show === 'flock' ? Math.min(1, 0.35 + act.passed / 7) : act?.show === 'eyelids' ? act.lids : 0;
        const nerves = (1 - sleep) * (1 - lying) * (1 - Math.max(settled, Math.min(1, one.breath * 4)));
        // Following whoever is hopping by.
        const turn = act?.show === 'flock' && !still ? act.passed % 1 : 0;
        const watching = act?.show === 'flock' && !still ? 0.34 * (2 * smoothstep(turn, 0.1, 0.66) - 1 - 2 * smoothstep(turn, 0.84, 1)) * (1 - sleep) : 0;
        doll.rotation.set(lerp(lerp(-0.3, -1.36, sleep), -1.2, lying), lerp(watching, ASIDE, lying), nerves * 0.06 * Math.sin(time * 5 + index));
        doll.position.set(nerves * 0.022 * Math.sin(time * 23 + index * 2), lerp(0, 0.34, sleep), lerp(0.12, 0.42, sleep));
        const [belly, chest, lift, front, back, shoulder] = LYING[one.friend.shape];
        doll.position.lerp(hold.set(0.52 * Math.sin(ASIDE), back - 0.1, 0.52 * Math.cos(ASIDE)), lying);
        const snore = sleep * 0.05 * Math.sin(time * 1.3 + index);
        // With the belly, only the belly moves.
        const full = 0.26 * one.breath * (1 - lying) + snore;
        parts.body.scale.set(1 + full, 1 + full * 0.6, 1 + full);
        parts.awake.visible = sleep < 0.5 && one.breath < 0.02 && lying < 0.5 && settled < 0.9;
        parts.calm.visible = !parts.awake.visible;
        for (const look of [parts.awake, parts.calm]) { look.position.set(nerves * 0.02 * Math.sin(time * 1.7 + index * 3), full * 0.4 + lying * lift, full * 0.42 - lying * (one.friend.shape === 'pyramid' ? 0.06 : 0.015)); }
        loll.visible = lying < 0.5;
        loll.scale.copy(parts.body.scale);
        if (bed) {
          bed.belly.visible = bed.mat.visible = lying > 0.02;
          for (const part of [...bed.reach, ...bed.hands]) part.visible = lying >= 0.5;
          bed.rider.group.visible = lying > 0.3;
        }
        if (bed && lying > 0.02) {
          const swell = one.breath;
          const deep = 0.17 + 0.29 * swell;
          const wide = 0.32 + 0.07 * swell;
          bed.mat.scale.setScalar(smoothstep(lying, 0, 0.7));
          bed.belly.position.set(0, belly, front - 0.13);
          bed.belly.scale.set(wide, wide * 0.92, deep).multiplyScalar(smoothstep(lying, 0.3, 0.9));
          // One hand on the chest, which stays put, and one on the belly, which goes along with it.
          const ends = [[1, 0.07, chest, front + 0.05], [-1, -0.24, belly + 0.08, front - 0.1 + deep * 0.66]] as const;
          ends.forEach(([s, x, y, z], i) => {
            const from = hold.set(s * shoulder, chest - 0.02, 0.1);
            const to = end.set(x, y, z);
            bed.hands[i]!.position.copy(to);
            const arm = bed.reach[i]!;
            arm.position.copy(from).lerp(to, 0.5);
            const along = to.sub(from);
            arm.scale.set(1, along.length(), 1);
            arm.quaternion.setFromUnitVectors(UP, along.normalize());
          });
          bed.rider.group.position.set(0.02, belly - 0.05, front - 0.145 + deep);
          bed.rider.group.scale.setScalar(0.34 * smoothstep(lying, 0.6, 1));
          // It gives a little as it goes up and down.
          bed.rider.pose(0, 0, 0.1 * Math.sin(Math.PI * swell));
        }
        parts.bed.visible = sleep > 0.02;
        parts.bed.scale.setScalar(Math.max(0.001, smoothstep(sleep, 0.25, 0.95))).multiply(new THREE.Vector3(1, 1 + snore * 2.2, 1));
        zeds.forEach((z, i) => {
          const share = (((time * 0.2 + i / 3 + index * 0.31) % 1) + 1) % 1;
          const big = smoothstep(sleep, 0.8, 1) * Math.sin(Math.PI * share) * (0.45 + 0.6 * share);
          z.visible = big > 0.02;
          z.scale.setScalar(big);
          z.position.set(0.3 + 0.55 * share + 0.07 * Math.sin(share * 9), 0.75 + 1.5 * share, -0.35);
          z.rotation.set(-0.35, 0, 0.25 * Math.sin(share * 7 + i));
        });
      }
    },
  };
}
