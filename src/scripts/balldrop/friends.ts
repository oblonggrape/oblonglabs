// Tiny clay friends out in the world: the Clay Wanderers, sculpted after their drawings. Plain forms with noodly arms,
// big feet, two black dots for eyes and no mouth. Some wander about, some are fast asleep under a blanket, and all of
// them will breathe with you.
import * as THREE from 'three';
import { friends, type Act, type Arm, type Friend } from '../../data/calm';
import { createAnimal } from './animals';
import { SHORE } from './clay';
import { clay, kneaded, lump, merged, paintedClay, roll, soft } from './clay-stuff';
import { formOf, LEG } from './forms';
import { prod, spring, type Loose } from './pokes';
import type { Caster } from './shadows';

const { clamp, damp, lerp, smoothstep } = THREE.MathUtils;
/** How tall one is on the Earth, in globe radii. The rest of the distances are for somebody that tall. */
export const TALL = 0.0155;
/** How far from home they wander, and how fast, in globe radii a second. */
const ROAM = 0.03;
const STROLL = 0.0034;
const INK = 0x1d1b1c;
const UP = new THREE.Vector3(0, 1, 0);

/** Turned side-on, so that the belly shows against the sky. */
const ASIDE = 0.98;

type Form = ReturnType<typeof formOf>;
type Point = [x: number, y: number, z: number];

/** A length of clay bent along some points, round at both ends. */
function noodle(points: Point[], thick: number, color: number) {
  const path = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
  const ends = [points[0]!, points[points.length - 1]!].map(point => new THREE.SphereGeometry(thick, 12, 8).translate(...point));
  return [new THREE.TubeGeometry(path, 16, thick, 10), ...ends].map(part => soft(part, color, 0.007));
}

/** Pushed about by hand, big dents and then small ones, and a little darker down in them. */
function body({ color, form: name }: Friend, form: Form) {
  // What was rolled round stays rounder.
  const shape = kneaded(kneaded(form.shape(), /sphere|pebble|oval/.test(name) ? 0.007 : 0.015, 1.15), 0.0028, 3.6);
  const at = shape.getAttribute('position');
  const colors = new Float32Array(at.count * 3);
  const tint = new THREE.Color(color);
  for (let i = 0; i < at.count; i++) {
    const worn = clamp(1 + 2.4 * form.relief(at.getX(i), at.getY(i), at.getZ(i)), 0.84, 1.13);
    colors.set([tint.r * worn, tint.g * worn, tint.b * worn], i * 3);
  }
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return shape;
}

/** An arm from the shoulder, which is at 0, on the left for `s` = -1 and on the right for 1. */
function arm(pose: Arm, s: number, { color }: Friend, form: Form, shoulder: number) {
  /** So far out from the side of the body, which may be wider down there. */
  const out = (x: number, down: number, least = 0) => s * (x + Math.max(least, form.side(shoulder - down, s < 0) - form.side(shoulder, s < 0)));
  const points: Point[] = pose === 'hang' ? [[s * -0.05, 0, 0], [out(0.11, 0.05), -0.05, 0.02], [out(0.19, 0.2), -0.2, 0.05], [out(0.16, 0.37), -0.37, 0.09]]
    : pose === 'hip' ? [[s * -0.05, 0, 0], [out(0.17, 0.02), -0.02, 0.02], [out(0.27, 0.15), -0.15, 0.05], [out(0.19, 0.27, -1), -0.27, 0.09], [out(0.05, 0.31, -1), -0.31, 0.13]]
    : [[s * -0.05, 0, 0], [s * 0.12, -0.05, 0.02], [s * 0.22, 0.02, 0.04], [s * 0.24, 0.18, 0.04], [s * 0.35, 0.26, 0.04]];
  return merged(noodle(points, 0.066, color));
}
const LEG_ENDS = 0.046 - LEG;
/** A leg from the hip, and a big foot turned out. `up` is how far it goes on into the body. */
function leg(s: number, { color }: Friend, up: number) {
  return merged([
    ...noodle([[0, up + 0.05, 0], [s * 0.012, -0.1, 0.005], [s * 0.03, LEG_ENDS + 0.015, 0.02]], 0.08, color),
    soft(new THREE.SphereGeometry(1, 20, 14).scale(0.095, 0.068, 0.165).rotateY(s * 0.92).translate(s * 0.1, LEG_ENDS, 0.07), color, 0.007),
  ]);
}
/** Two black dots, set where the front of the body is, around the height of them. */
function eyes(form: Form, y: number) {
  return merged([-1, 1].map(s => soft(lump(s * 0.148, 0, form.front(s * 0.148, y) + 0.008, 0.055, 0.055, 0.042), INK, 0.001)));
}
/** An arm 1 long, to be laid from a shoulder to wherever its hand is. */
const reach = (color: number) => soft(new THREE.CylinderGeometry(0.062, 0.066, 1, 12, 4), color, 0.006);
const hand = (color: number) => soft(lump(0, 0, 0, 0.085, 0.07, 0.085), color, 0.006);
/** A round tummy, paler than the rest. */
function tummy(color: number) {
  const { h, s, l } = new THREE.Color(color).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
  return soft(new THREE.SphereGeometry(1, 30, 20), new THREE.Color().setHSL(h, s * 0.9, l + (1 - l) * 0.3, THREE.SRGBColorSpace).getHex(), 0.012);
}
/** Something soft to lie on: a thick rug with rounded corners, and a pillow. */
function mat({ blanket }: Friend, wide: number) {
  const rug = new THREE.SphereGeometry(1, 40, 14);
  const at = rug.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const hem = 1 + 0.025 * Math.sin(Math.atan2(z, x) * 9);
    at.setXYZ(i, Math.sign(x) * Math.abs(x) ** 0.55 * (wide + 0.15) * hem, Math.sign(y) * Math.abs(y) ** 0.6 * 0.075, Math.sign(z) * Math.abs(z) ** 0.55 * 0.88 * hem);
  }
  return merged([soft(rug.translate(0, 0.02, -0.1), blanket, 0.016), soft(lump(0, 0.17, -0.58, 0.5, 0.2, 0.29), 0xfdf3e0, 0.014)]);
}

function bedding({ blanket }: Friend, side: number) {
  const wide = side + 0.2;
  const cover = new THREE.SphereGeometry(1, 30, 18);
  const at = cover.getAttribute('position');
  // Draped: flat underneath, and rumpled at the hem.
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const hem = 1 + 0.07 * Math.sin(Math.atan2(z, x) * 7) * (1 - Math.abs(y));
    at.setXYZ(i, Math.sign(x) * Math.abs(x) ** 0.75 * wide * hem, Math.max(y, -0.05) * 0.66, Math.sign(z) * Math.abs(z) ** 0.75 * 0.5 * hem);
  }
  return merged([soft(cover.translate(0, 0.06, 0.42), blanket, 0.02), soft(lump(0, 0.08, -0.52, 0.5, 0.13, 0.3), 0xfdf3e0, 0.014)]);
}

const letter = () => merged([roll(0.05, 0.05, 0.34, 8).rotateZ(Math.PI / 2).translate(0, 0.16, 0), roll(0.05, 0.05, 0.42, 8).rotateZ(-0.78).translate(0, 0, 0), roll(0.05, 0.05, 0.34, 8).rotateZ(Math.PI / 2).translate(0, -0.16, 0)]
  .map(part => soft(part, 0xfffaf0, 0.006)));

/** Somewhere not to walk: which way it is, and how far from there to keep. */
export interface Block { up: THREE.Vector3; wide: number }

/** A round world to stand on, with its own radius for a measure. */
export interface Footing {
  /** Turns a latitude and longitude into a direction. */
  place: (lat: number, lon: number) => THREE.Vector3;
  /** How high the ground is in a direction, above or below 1. */
  height: (up: THREE.Vector3) => number;
  /** How thick the snow on it is. */
  snow?: (up: THREE.Vector3) => number;
  blocks?: Block[];
  /** How tall they are there, and how many times that they grow as you pull back. */
  tall?: number;
  most?: number;
  /** Lower than this is water. */
  shore?: number;
  /** How high they bob as they walk. Higher where they weigh less. */
  bounce?: number;
  /** How far they lean back to look up at whoever is high above them. */
  gaze?: number;
}

/** Sets down the friends with the numbers `crew` in the list. */
export function createFriends(crew: number[], { place, height, snow = () => 0, blocks = [], tall = TALL, most = 2.1, shore = SHORE, bounce = 0.03, gaze = 0 }: Footing, still: boolean) {
  const scale = tall / TALL;
  const group = new THREE.Group();
  const painted = paintedClay(0.6);
  // They stand with their faces out of the sun, so their own clay is brighter than what they lie on.
  const skin = paintedClay(0.6);
  skin.color.setScalar(1.18);
  const pale = clay(0xffffff, 0.6);
  pale.vertexColors = true;
  const zed = letter();
  const casters: Caster[] = [];
  const spotOf = (up: THREE.Vector3) => ({ lat: Math.asin(up.y) * THREE.MathUtils.RAD2DEG, lon: Math.atan2(-up.z, up.x) * THREE.MathUtils.RAD2DEG });
  const mesh = (geometry: THREE.BufferGeometry, material = skin) => new THREE.Mesh(geometry, material);

  const all = crew.map(index => {
    const friend = friends[index]!;
    const form = formOf(friend.form);
    // The body is around its own middle, and the legs around the hips.
    const shoulder = form.top - form.tall * (friend.form === 'triangle' ? 0.55 : 0.47);
    const brow = form.top - form.tall * (friend.form === 'triangle' ? 0.45 : 0.33);
    const [root, doll, figure, trunk] = [0, 1, 2, 3].map(() => new THREE.Group()) as [THREE.Group, THREE.Group, THREE.Group, THREE.Group];
    const look = mesh(eyes(form, brow));
    look.position.y = brow;
    const arms = ([-1, 1] as const).map((s, i) => {
      const part = mesh(arm(friend.arms[i]!, s, friend, form, shoulder));
      part.position.set(s * form.side(shoulder, s < 0), shoulder, 0);
      return part;
    });
    const legs = [-1, 1].map(s => {
      const part = mesh(leg(s, friend, form.middle - LEG - form.under(s * 0.19)));
      part.position.set(s * 0.19, LEG + 0.022, 0);
      return part;
    });
    // Each is cut from another part of the sheet of clay, so that no two have the same creases.
    const trim = new THREE.Vector3(index * 0.57 + 0.42, index * 0.83 + 0.55, index * 1.31 + 0.3);
    const torso = mesh(body(friend, form).translate(trim.x, trim.y, trim.z));
    torso.position.copy(trim).negate();
    trunk.add(torso, look, ...arms);
    figure.add(trunk, ...legs);
    doll.add(figure);
    doll.rotation.order = 'YXZ';
    const cover = mesh(bedding(friend, form.wide), painted);
    const zeds = [0, 1, 2].map(() => new THREE.Mesh(zed, pale));
    root.add(doll, cover, ...zeds);
    group.add(root);

    const home = place(friend.lat, friend.lon).normalize();
    const east = new THREE.Vector3(0, 1, 0).cross(home).normalize();
    const north = home.clone().cross(east);
    const up = home.clone();
    const caster: Caster = { up: up.clone(), wide: 0, tall: 0 };
    casters.push(caster);
    const loose: Loose = { at: up.clone(), reach: 0, poked: -Infinity };
    // Lying down to breathe: where the belly and the chest are by then, and how far out they and the shoulders are.
    const [belly, chest] = [LEG + 0.25 * form.tall, LEG + 0.53 * form.tall];
    const lie = { belly, chest, front: form.front(0, belly - form.middle), heart: form.front(0, chest - form.middle), back: form.front(0, 0), shoulder: form.side(chest - form.middle), round: Math.min(1.1, form.side(0) / 0.46, form.tall / 0.86) };
    return {
      friend, index, form, lie, root, doll, figure, trunk, look, arms, legs, cover, zeds, home, east, north, up, caster, loose,
      near: blocks.filter(block => block.up.angleTo(home) < (ROAM + 0.02) * scale + block.wide),
      // x is east and y north of home, and `way` the direction it is off in: 0 to the south, where the camera looks from.
      x: 0, y: 0, to: { x: 0, y: 0 }, way: 0, pace: 0, steps: index, turned: 0, until: 2000 + index * 900, walking: false,
      foot: 1 + height(home) + snow(home) - 0.0006 * scale, sleep: friend.asleep ? 1 : 0, goal: friend.asleep ? 1 : 0, breath: 0, act: null as Act | null, lying: 0, bed: null as ReturnType<typeof lieDown> | null, size: tall,
    };
  });
  type One = typeof all[number];
  const find = (index: number) => all.find(one => one.index === index)!;

  const spare = new THREE.Vector3();
  const upAt = ({ home, east, north }: Pick<One, 'home' | 'east' | 'north'>, x: number, y: number, up: THREE.Vector3) => up.copy(home).addScaledVector(east, x).addScaledVector(north, y).normalize();
  const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
  /** Whether it is dry, level and clear all the way there, with room to lie down anywhere. */
  function canWalk(one: One, x: number, y: number) {
    for (let i = 1; i <= 6; i++) {
      const [px, py] = [lerp(one.x, x, i / 6), lerp(one.y, y, i / 6)];
      const up = upAt(one, px, py, spare);
      if (one.near.some(block => block.up.angleTo(up) < block.wide + tall * 0.5)) return false;
      const high = height(up);
      if (high < shore || sides.some(([a, b]) => Math.abs(height(upAt(one, px + a * tall * 0.8, py + b * tall * 0.8, spare)) - high) > 0.0011 * scale)) return false;
    }
    return true;
  }
  /** Off somewhere else, or a rest. */
  const roam = ROAM * scale;
  function wander(one: One, now: number) {
    one.walking = !one.walking;
    if (one.walking) {
      for (let goes = 0; goes < 8; goes++) {
        // East and west mostly, so that they are seen from the front or the side.
        const [x, y] = [(Math.random() * 2 - 1) * roam, (Math.random() * 2 - 1) * roam * 0.5];
        if (Math.hypot(x - one.x, y - one.y) < roam * 0.35 || Math.hypot(x, y) > roam || !canWalk(one, x, y)) continue;
        one.to = { x, y };
        one.until = Infinity;
        return;
      }
      one.walking = false;
    }
    one.until = now + 5000 + Math.random() * 9000;
  }

  /** What it takes to breathe with the belly: a mat, a tummy, hands to put on it, and somebody small to give a ride. */
  function lieDown({ friend, form }: { friend: Friend; form: Form }, root: THREE.Group, doll: THREE.Group) {
    const bed = { belly: mesh(tummy(friend.color)), mat: mesh(mat(friend, form.wide), painted), reach: [0, 1].map(() => mesh(reach(friend.color))), hands: [0, 1].map(() => mesh(hand(friend.color))), rider: createAnimal(friend.near, painted) };
    bed.mat.rotation.y = ASIDE;
    bed.rider.group.rotation.set(Math.PI / 2, Math.PI, 0);
    root.add(bed.mat);
    doll.add(bed.belly, ...bed.reach, ...bed.hands, bed.rider.group);
    return bed;
  }

  const eyeWay = new THREE.Vector3();
  const hold = new THREE.Vector3();
  const end = new THREE.Vector3();
  const south = new THREE.Vector3();
  const basis = new THREE.Matrix4();
  // Whoever the visitor is with stays where they are.
  let held = -1;
  return {
    group,
    casters,
    /** Which one is on the line of sight, or within `least` of it, if any is closer than `limit`. */
    poke(ray: THREE.Ray, limit: number, now: number, least = 0) {
      const seen = all.filter(one => one.root.visible).map(one => one.loose);
      for (const loose of seen) loose.reach = Math.max(loose.reach, least);
      if (!prod(seen, ray, limit, now)) return null;
      return all.find(one => one.loose.poked === now)!.index;
    },
    /** Keeps one company, who stops and looks up, or null to let them all wander. */
    meet(index: number | null) { held = index ?? -1; },
    /** Sends one off to sleep, or wakes it. */
    settle(index: number, asleep: boolean) { find(index).goal = asleep ? 1 : 0; },
    /** What one is acting out with somebody, or null when they are done. */
    perform(index: number, act: Act | null) {
      const one = find(index);
      one.act = act;
      one.breath = act?.breath ?? 0;
      if (act?.show === 'belly') one.bed ??= lieDown(one, one.root, one.doll);
    },
    /** Where one stands. */
    spot(index: number) { const { root, foot, size } = find(index); return { root, foot, size }; },
    where: (index: number) => spotOf(find(index).up),
    asleep: (index: number) => find(index).goal === 1,
    /** Just above the head of one, in the world. */
    above(index: number) {
      const { root, up, foot, size, sleep, lying, breath } = find(index);
      // Full of air it is taller, and lying down whoever is on the belly needs room as well.
      const top = up.clone().multiplyScalar(foot + size * lerp(lerp(1.45, 1.0, sleep) + 0.28 * breath, 2.05, lying));
      // A sleeper's head is further up the screen, and so is anybody's on a small world, where you look down on them.
      return top.addScaledVector(spare.set(0, 0, -1).applyQuaternion(root.quaternion), size * lerp(gaze ? 0.3 : 0, 0.85, sleep));
    },
    /** They grow a little as you pull back, or nobody would ever find them. */
    update(now: number, delta: number, eye: THREE.Vector3, grown: number, dance: THREE.Vector2) {
      const time = still ? 0 : now / 1000;
      eyeWay.copy(eye).normalize();
      for (const one of all) {
        const { root, doll, figure, trunk, look, arms, legs, cover, zeds, up, caster, loose, index, act, bed, form, lie, friend } = one;
        one.sleep += (one.goal - one.sleep) * (still ? 1 : 1 - Math.exp(-delta * 1.3));
        const sleep = one.sleep;
        const lookUp = gaze * smoothstep(grown, 1, most);
        root.visible = eyeWay.dot(up) > -0.05;
        one.size = tall * Math.min(most, grown);
        const size = one.size;
        // Lying down they take up more room, and it has to reach out from under the blanket.
        caster.wide = root.visible ? size * lerp(0.55, 1.25, Math.max(sleep, one.lying)) : 0;
        caster.tall = size * lerp(0.9, 0.35, sleep);
        // The blanket lies over the feet.
        caster.up.copy(up).addScaledVector(one.north, -size * 0.3 * sleep).normalize();
        loose.reach = size * 0.95;
        loose.at.copy(up).multiplyScalar(one.foot + size * 0.5);
        if (!root.visible) continue;

        // ---- Wandering
        const free = !still && held !== index && !act && one.goal === 0 && sleep < 0.1;
        if (free && now > one.until) wander(one, now);
        const [dx, dy] = [one.to.x - one.x, one.to.y - one.y];
        const left = Math.hypot(dx, dy);
        if (one.walking && left < 0.0006 * scale) { one.walking = false; one.until = now + 5000 + Math.random() * 9000; }
        const going = free && one.walking;
        one.pace = damp(one.pace, going ? 1 : 0, 5, delta);
        if (one.pace > 0.02 && left > 0.0003 * scale && one.walking) {
          one.way = Math.atan2(dx, -dy);
          const step = Math.min(left, STROLL * scale * Math.sqrt(size / tall) * one.pace * delta);
          one.x += dx / left * step;
          one.y += dy / left * step;
          one.steps += step / size * 8.5;
          one.foot = 1 + height(upAt(one, one.x, one.y, up)) + snow(up) - 0.0006 * scale;
        }
        const stride = one.pace;
        // They keep their face to the front, and only turn part of the way to where they are going.
        one.turned = damp(one.turned, stride > 0.3 ? clamp(one.way * 0.55, -1.1, 1.1) : 0, 4, delta);
        const east = hold.set(0, 1, 0).cross(up).normalize();
        root.position.copy(up).multiplyScalar(one.foot);
        root.quaternion.setFromRotationMatrix(basis.makeBasis(east, up, south.crossVectors(east, up)));

        const push = spring((now - loose.poked) / 1000, still) + dance.x * 0.3 * Math.sin(dance.y + index);
        root.scale.set(size * (1 + 0.22 * push), size * (1 - 0.35 * push), size * (1 + 0.22 * push));
        // Shifting from foot to foot, or flat on its back.
        one.lying += (Number(act?.show === 'belly') - one.lying) * (still ? 1 : 1 - Math.exp(-delta * 2.2));
        const lying = one.lying < 0.01 ? 0 : one.lying;
        // Counting settles the nerves a little more each time.
        const settled = act?.show === 'flock' ? Math.min(1, 0.35 + act.passed / 7) : act?.show === 'eyelids' ? act.lids : 0;
        const nerves = (1 - sleep) * (1 - lying) * (1 - stride) * (1 - Math.max(settled, Math.min(1, one.breath * 4)));
        // Following whoever is hopping by.
        const turn = act?.show === 'flock' && !still ? act.passed % 1 : 0;
        const watching = act?.show === 'flock' && !still ? 0.34 * (2 * smoothstep(turn, 0.1, 0.66) - 1 - 2 * smoothstep(turn, 0.84, 1)) * (1 - sleep) : 0;
        doll.rotation.set(lerp(lerp(-0.4 - lookUp, -1.36, sleep), -1.2, lying), lerp(watching, ASIDE, lying), nerves * 0.035 * Math.sin(time * 2.1 + index));
        doll.position.set(0, lerp(0, 0.34, sleep), lerp(0.12, 0.42, sleep));
        doll.position.lerp(hold.set(0.52 * Math.sin(ASIDE), lie.back - 0.1, 0.52 * Math.cos(ASIDE)), lying);

        // ---- Step by step, rocking over the foot that is down
        const swing = Math.sin(one.steps);
        figure.rotation.set(0, one.turned, 0.085 * stride * Math.cos(one.steps));
        figure.position.y = bounce * stride * Math.abs(swing);
        const across = one.way - one.turned;
        legs.forEach((part, i) => {
          const phase = i ? swing : -swing;
          part.rotation.set(-0.55 * stride * phase * Math.cos(across), 0, 0.55 * stride * phase * Math.sin(across));
          part.position.y = LEG + 0.022 + 0.05 * stride * Math.max(0, (i ? 1 : -1) * Math.cos(one.steps));
        });
        const wave = Math.sin(time * 7) * smoothstep(Math.sin(time * 0.55 + index * 1.7), 0.55, 0.8);
        arms.forEach((part, i) => {
          const s = i ? 1 : -1;
          const pose = friend.arms[i]!;
          part.rotation.set(pose === 'hang' ? 0.4 * stride * (i ? -swing : swing) : 0, 0, pose === 'wave' ? s * 0.26 * wave * (1 - sleep) : s * (0.05 * stride + 0.03 * nerves * Math.sin(time * 2.1 + index)));
          part.visible = lying < 0.5;
        });

        const snore = sleep * 0.05 * Math.sin(time * 1.3 + index);
        // With the belly, only the belly moves.
        const full = 0.26 * one.breath * (1 - lying) + snore;
        trunk.scale.set(1 + full, 1 + full * 0.6, 1 + full);
        trunk.position.y = form.middle + (form.middle - LEG) * full * 0.6;
        // Their eyes close to breathe and to sleep, and now and then they blink.
        const open = sleep < 0.5 && one.breath < 0.02 && lying < 0.5 && settled < 0.9;
        const blink = !still && (time * 0.23 + index * 0.37) % 1 > 0.965;
        look.scale.set(open && !blink ? 1 : 1.12, open && !blink ? 1 : 0.17, 1);

        if (bed) {
          bed.belly.visible = bed.mat.visible = lying > 0.02;
          for (const part of [...bed.reach, ...bed.hands]) part.visible = lying >= 0.5;
          bed.rider.group.visible = lying > 0.3;
        }
        if (bed && lying > 0.02) {
          const swell = one.breath;
          const deep = 0.17 + 0.29 * swell;
          const wide = (0.32 + 0.07 * swell) * lie.round;
          bed.mat.scale.setScalar(smoothstep(lying, 0, 0.7));
          bed.belly.position.set(0, lie.belly, lie.front - 0.13);
          bed.belly.scale.set(wide, wide * 0.92, deep).multiplyScalar(smoothstep(lying, 0.3, 0.9));
          // One hand on the chest, which stays put, and one on the belly, which goes along with it.
          const ends = [[1, 0.07, lie.chest + 0.02, lie.heart + 0.05], [-1, -0.24, lie.belly + 0.08, lie.front - 0.1 + deep * 0.66]] as const;
          ends.forEach(([s, x, y, z], i) => {
            const from = hold.set(s * (lie.shoulder - 0.02), lie.chest - 0.02, 0.1);
            const to = end.set(x, y, z);
            bed.hands[i]!.position.copy(to);
            const length = bed.reach[i]!;
            length.position.copy(from).lerp(to, 0.5);
            const along = to.sub(from);
            length.scale.set(1, along.length(), 1);
            length.quaternion.setFromUnitVectors(UP, along.normalize());
          });
          bed.rider.group.position.set(0.02, lie.belly - 0.05, lie.front - 0.145 + deep);
          bed.rider.group.scale.setScalar(0.34 * smoothstep(lying, 0.6, 1));
          // It gives a little as it goes up and down.
          bed.rider.pose(0, 0, 0.1 * Math.sin(Math.PI * swell));
        }
        cover.visible = sleep > 0.02;
        cover.scale.setScalar(Math.max(0.001, smoothstep(sleep, 0.25, 0.95))).multiply(spare.set(1, 1 + snore * 2.2, 1));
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
