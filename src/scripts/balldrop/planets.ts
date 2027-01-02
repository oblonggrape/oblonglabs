// The Moon and the planets in clay, hung where they really are. Close in, they are in the sky of the place below: east
// to the right, west to the left, and higher the higher they stand there. Pull right back and they are all round the Earth.
import * as THREE from 'three';
import { friends, type Act } from '../../data/calm';
import { kneaded, tinted } from './clay-stuff';
import { createFlock } from './flock';
import { createFriends, TALL } from './friends';
import type { Body, Heavens } from './heavens';
import { heightOn, hoopClay, model, modelled, planetClay, pointOn, RECIPES } from './planet-clay';
import { spring } from './pokes';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const NORTH = new THREE.Vector3(0, 1, 0);
const AHEAD = new THREE.Vector3(0, 0, 1);
const SIDE = new THREE.Vector3(1, 0, 0);
/** How far back they hang, close in: behind the globe, in front of the backdrop. */
const BACK = 20;

export type Name = Exclude<Body, 'Sun'>;
/** How big each is in a close sky, and how big and how far out round the whole Earth. The first get the best places. */
const SIZES: Record<Name, readonly [near: number, far: number, out: number]> = {
  Moon: [1.15, 0.27, 1.75], Jupiter: [0.98, 0.44, 3.3], Saturn: [0.66, 0.32, 3.75], Mars: [0.56, 0.2, 2.75], Venus: [0.56, 0.23, 2.35],
  Mercury: [0.36, 0.14, 2.05], Uranus: [0.48, 0.25, 3.95], Neptune: [0.46, 0.25, 4.1],
};
const NAMES = Object.keys(SIZES) as Name[];

/** How finely each is modelled from afar, and for whoever comes to see it. */
const [FAR_CUTS, NEAR_CUTS] = [36, 128];

/** How tall a friend is on a planet, in its radii, by the time you have come down to the ground. */
const TALL_THERE = 0.034;
/** They grow from this far up, as they do on the Earth. */
const GROWS = 1;
/** How many times that they are from far away. Saturn hangs further off, to fit its hoops in. */
const MOST: Partial<Record<string, number>> = { Saturn: 4.6 };
/** How high they bob where they weigh less. */
const BOUNCE: Partial<Record<string, number>> = { Moon: 0.24, Mars: 0.1 };
/** Somebody on a planet, and the animals they may count. */
function settlers(name: Name, still: boolean) {
  const crew = friends.flatMap(({ on }, index) => on === name ? [index] : []);
  if (!crew.length) return null;
  const height = (up: THREE.Vector3) => heightOn(name, up) - 1;
  return { ...createFriends(crew, { place: (lat, lon) => pointOn([lat, lon]), height, tall: TALL_THERE, most: MOST[name] ?? 3.2, shore: -1, bounce: BOUNCE[name], gaze: 0.55 }, still), crew, flock: createFlock(height, still) };
}

/** Hoops of clay, one inside the other: how far out each one starts and ends, its colour, and how thick it is. */
const HOOPS = {
  Saturn: [[1.24, 1.5, 0x8f7350, 0.016], [1.53, 1.71, 0xd9bd86, 0.034], [1.725, 1.93, 0xefd8a6, 0.038], [2.04, 2.21, 0xcdb07a, 0.03], [2.235, 2.28, 0xb89a66, 0.022]],
  Uranus: [[1.63, 1.66, 0x6f9ea8, 0.014], [1.98, 2.03, 0xbfe0e2, 0.022]],
} as const;
function hoops(name: keyof typeof HOOPS) {
  return HOOPS[name].map(([from, to, color, thick]) => {
    const [middle, half] = [(from + to) / 2, (to - from) / 2];
    const rim = Array.from({ length: 17 }, (_, i) => {
      const [x, y] = [Math.cos(i / 16 * Math.PI * 2), Math.sin(i / 16 * Math.PI * 2)];
      return new THREE.Vector2(middle + Math.sign(x) * Math.abs(x) ** 0.6 * half, y * thick);
    });
    return tinted(kneaded(new THREE.LatheGeometry(rim, 160), name === 'Saturn' ? 0.005 : 0.002, 0.9), color);
  });
}

export interface PlanetView {
  now: number;
  camera: THREE.PerspectiveCamera;
  /** The place below, which way is across the screen, and how far up the camera is. */
  up: THREE.Vector3;
  across: THREE.Vector3;
  distance: number;
  /** How far up it has to be to see the whole globe. */
  whole: number;
  /** How dark the sky is, from 0 by day to 1. */
  dark: number;
  dance: THREE.Vector2;
  sky: Heavens | null;
  /** The one being visited, and how far it has been turned by hand: round, and towards you. */
  held: {
    name: string; spin: THREE.Vector2;
    /** Which way the camera would face if it looked straight down, how much of the way there it is, and how close, from 0 to 1. */
    frame: THREE.Quaternion; share: number; close: number;
    /** Keeps still while somebody there is talking. */
    kept: boolean;
  } | null;
  /** What one of the friends is acting out with the visitor. */
  acting: { index: number; act: Act } | null;
  delta: number;
  /** What is laid over the globe, in shares of the screen: left, top, right, bottom. */
  cover: readonly (readonly [number, number, number, number])[];
}

const overhead = ({ lat, lon }: { lat: number; lon: number }, into: THREE.Vector3) => {
  const [a, b] = [THREE.MathUtils.degToRad(lat), THREE.MathUtils.degToRad(lon)];
  return into.set(Math.cos(a) * Math.cos(b), Math.sin(a), -Math.cos(a) * Math.sin(b));
};

export function createPlanets(still: boolean) {
  const group = new THREE.Group();
  const pieces = NAMES.map((name, i) => {
    const holder = new THREE.Group();
    const { material, sunWay, shade } = planetClay(name);
    const plain = model(name, FAR_CUTS);
    const body = new THREE.Mesh(plain, material);
    body.rotation.order = 'XYZ';
    holder.add(body);
    holder.visible = false;
    group.add(holder);
    return {
      name, holder, body, plain, sunWay, shade, at: new THREE.Vector3(), goal: new THREE.Vector3(), size: 0, want: 0, shown: 0, poked: -Infinity, dir: new THREE.Vector3(), turn: 0, spun: i, sway: 0, base: 0, tipped: 0, ground: 1,
      /** The finer model, worked up a bit at a time once somebody sets out for it. */
      work: null as ReturnType<typeof modelled> | null, fine: null as THREE.BufferGeometry | null,
      /** Whoever lives there. They come out once somebody visits. */
      home: undefined as ReturnType<typeof settlers> | undefined,
    };
  });
  const homeOf = (index: number) => { const piece = pieces.find(({ name }) => name === friends[index]?.on); return piece?.home ? { piece, home: piece.home } : null; };
  const find = (name: Name) => pieces[NAMES.indexOf(name)]!;
  const saturn = find('Saturn');
  const uranus = find('Uranus');
  const ribbon = hoopClay();
  for (const name of ['Saturn', 'Uranus'] as const) for (const hoop of hoops(name)) find(name).body.add(new THREE.Mesh(hoop, ribbon));
  const jupiter = find('Jupiter');
  const moons = ([['Io', 0.115], ['Europa', 0.1], ['Ganymede', 0.145], ['Callisto', 0.135]] as const).map(([name, size]) => {
    const moon = new THREE.Mesh(model(name, 14), planetClay(name).material);
    moon.scale.setScalar(size);
    jupiter.holder.add(moon);
    return moon;
  });
  // The Moon has a night side, which goes round with its phases.
  find('Moon').sunWay.w = 1;
  /** How much room one takes up, sideways and up and down, for its size. */
  const roomOf = (piece: (typeof pieces)[number]) => piece === saturn ? [1.9, 1.12] as const : piece === uranus ? [2.1, 2.1] as const : piece === jupiter ? [1.5, 1.12] as const : [1.08, 1.12] as const;

  const [spot, globe, sun, east, tangent, toSun, near, far] = Array.from({ length: 8 }, () => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  const [facingEye, leaning, tip, level] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];
  const below = new THREE.Vector3();
  const inward = new THREE.Matrix4();
  let placed = 0;
  let before = 0;
  let named: { piece: (typeof pieces)[number]; until: number } | null = null;

  /** Finds each one a place of its own in the strip of sky over the land, as near as can be to where it belongs. */
  function place({ camera, up, across, dark: night, cover }: PlanetView) {
    const corner = (x: number, y: number) => { spot.set(x, y, 0.5).applyMatrix4(camera.projectionMatrixInverse); return spot.multiplyScalar(-BACK / spot.z); };
    const { x: right, y: top } = corner(1, 1);
    const { x: left, y: bottom } = corner(-1, -1);
    const fit = clamp(camera.aspect / 1.3, 0.54, 1);
    globe.set(0, 0, 0).applyMatrix4(camera.matrixWorldInverse);
    const reach = globe.length();
    const land = (x: number, y: number, r: number) => {
      const away = Math.hypot(x, y, BACK);
      const angle = Math.acos(clamp((x * globe.x + y * globe.y - BACK * globe.z) / (away * reach), -1, 1));
      return angle < Math.asin(Math.min(1, 1.045 / reach)) + r / away;
    };
    const boxes = cover.map(([l, t, r, b]) => [lerp(left, right, l), lerp(top, bottom, t), lerp(left, right, r), lerp(top, bottom, b)] as const);
    // A tall panel down the left pushes the whole sky over.
    const wall = Math.max(left, ...boxes.filter(([l, t, , b]) => l < left + (right - left) * 0.1 && t - b > (top - bottom) * 0.55).map(box => box[2]));
    const taken: [number, number, number][] = [];
    for (const piece of pieces) {
      const high = Math.asin(clamp(piece.dir.dot(up), -1, 1)) / Math.PI * 180;
      const dark = piece.name === 'Moon' ? 1 : smoothstep(night, 0.35, 0.75);
      const size = SIZES[piece.name][0] * fit;
      const room = roomOf(piece);
      const [wide, tall] = [size * room[0], size * room[1]];
      piece.want = 0;
      const risen = smoothstep(high, -2.5, 1.5) * dark;
      if (!risen) continue;
      const x = lerp(wall + wide * 1.1, right - wide * 1.1, piece.dir.dot(across) * 0.5 + 0.5);
      let floor = top;
      while (floor > lerp(bottom, top, 0.35) && !land(x, floor, 0)) floor -= 0.3;
      const y = lerp(floor + tall * 1.15, top - tall * 1.1, clamp(high / 65, 0, 1));
      search: for (let ring = 0; ring < 26; ring++) for (let step = 0; step < (ring ? 16 : 1); step++) {
        const [tx, ty] = [x + Math.cos(step / 8 * Math.PI) * ring * 0.32, y + Math.sin(step / 8 * Math.PI) * ring * 0.32];
        if (tx - wide < wall || tx + wide > right || ty + tall > top || land(tx, ty, tall * 1.03)) continue;
        if (taken.some(([ox, oy, or]) => Math.hypot(tx - ox, ty - oy) < or + wide + 0.25 * fit)) continue;
        if (boxes.some(([l, t, r, b]) => tx + wide > l && tx - wide < r && ty - tall < t && ty + tall > b)) continue;
        taken.push([tx, ty, wide]);
        piece.goal.set(tx, ty, -BACK);
        piece.want = size * risen;
        break search;
      }
    }
  }

  return {
    group,
    /** Where one is round the whole Earth, how big, and how high its ground is where you are looking. */
    spot(name: string) {
      const piece = pieces.find(piece => piece.name === name);
      if (!piece) return null;
      const [, size, out] = SIZES[piece.name];
      return { at: piece.dir.clone().multiplyScalar(out), size, wide: piece === saturn ? 1.75 : piece === uranus ? 1.6 : 1, ground: piece.ground };
    },
    /** Pushes in whichever is under the pointer, and says its name for a while. */
    poke(ray: THREE.Ray, now: number) {
      const sphere = new THREE.Sphere();
      const [hit] = pieces.filter(piece => piece.holder.visible && piece.shown > 0.05
        && ray.intersectsSphere(sphere.set(piece.holder.getWorldPosition(new THREE.Vector3()), piece.shown * 1.25)))
        .sort((a, b) => a.holder.position.lengthSq() - b.holder.position.lengthSq());
      if (!hit) return null;
      hit.poked = now;
      named = { piece: hit, until: now + 3500 };
      return hit.name;
    },
    /** Whoever is on the line of sight on the planet being visited, or as near to it as `finger`, which is an angle. */
    pokeFriend(ray: THREE.Ray, name: string, now: number, finger: number) {
      const piece = pieces.find(piece => piece.name === name);
      if (!piece?.home?.group.visible) return null;
      piece.body.updateWorldMatrix(true, false);
      const local = ray.clone().applyMatrix4(inward.copy(piece.body.matrixWorld).invert());
      const ground = local.intersectSphere(new THREE.Sphere(new THREE.Vector3(), 1), new THREE.Vector3());
      return piece.home.poke(local, ground ? ground.distanceTo(local.origin) + 0.2 : Infinity, now, (local.origin.length() - 1) * finger);
    },
    /** The one of the friends with this number, if they live out here and are out. */
    friend(index: number) {
      const at = homeOf(index);
      if (!at?.home.group.visible) return null;
      const { piece: { body }, home } = at;
      body.updateWorldMatrix(true, false);
      const { root } = home.spot(index);
      const eye = body.worldToLocal(new THREE.Vector3().setFromMatrixPosition(group.matrixWorld));
      return {
        foot: body.localToWorld(root.position.clone()), head: body.localToWorld(home.above(index)), asleep: home.asleep(index),
        facing: root.position.clone().normalize().dot(eye.sub(root.position)) > 0,
      };
    },
    /** How far to turn a planet, round and towards you, to have a friend in the middle. */
    towards(index: number) {
      const at = homeOf(index);
      if (!at) return null;
      const up = at.home.spot(index).root.position.clone().normalize();
      return { x: -Math.atan2(up.x, up.z) - at.piece.base, y: Math.asin(up.y) - at.piece.tipped };
    },
    /** How high above the ground that is, in its planet's radii, when `closeness` is how near you would come on the Earth. */
    height: (closeness: number) => closeness * TALL_THERE / TALL,
    settle(index: number, asleep: boolean) { homeOf(index)?.home.settle(index, asleep); },
    perform(index: number, act: Act | null) { homeOf(index)?.home.perform(index, act); },
    meet(index: number | null) { for (const { home } of pieces) home?.meet(index); },
    /** The one just poked, and the top of it in the world. */
    named(now: number) {
      if (!named || now > named.until || !named.piece.holder.visible) return null;
      const { piece } = named;
      return { name: piece.name, top: group.localToWorld(new THREE.Vector3(piece.holder.position.x, piece.holder.position.y + piece.shown * 1.2, piece.holder.position.z)) };
    },
    update(view: PlanetView) {
      const { now, camera, up, across, distance, whole, dance, sky, held, acting, delta } = view;
      if (!sky) return;
      const ease = still ? 1 : 1 - Math.exp(-Math.min(0.5, (now - before) / 1000) * 3);
      const passed = still ? 0 : Math.min(0.5, (now - before) / 1000);
      before = now;
      for (const piece of pieces) overhead(sky.above[piece.name], piece.dir);
      overhead(sky.above.Sun, sun);
      if (now - placed > 220) { placed = now; place(view); }
      // Further out than the whole globe, they leave the sky for their places round it.
      const out = smoothstep(distance, whole * 1.25, whole * 2.2);
      const time = still ? 0 : now / 1000;

      pieces.forEach((piece, i) => {
        const { name, holder, body, dir, at, goal } = piece;
        if (!piece.size && piece.want) at.copy(goal); else if (piece.want) at.lerp(goal, ease);
        piece.size += (piece.want - piece.size) * ease;
        if (piece.size < 0.004) piece.size = 0;
        const [, farSize, farOut] = SIZES[name];
        far.copy(dir).multiplyScalar(farOut).applyMatrix4(camera.matrixWorldInverse);
        holder.visible = piece.size > 0 || out > 0.01;
        if (!holder.visible) return;
        if (piece.size) near.copy(at); else near.copy(far);
        // Afloat, each in its own time.
        near.y += still ? 0 : 0.06 * Math.sin(time * 0.5 + i * 1.9);
        holder.position.lerpVectors(near, far, out);
        const size = piece.shown = lerp(piece.size, farSize, out);
        const mine = held?.name === name ? held : null;
        const [round, over] = mine ? [mine.spin.x, mine.spin.y] : [0, 0];
        if (mine && !piece.fine) {
          piece.work ??= modelled(name, NEAR_CUTS);
          const step = piece.work.next();
          if (step.done) { piece.fine = step.value; piece.work = null; }
        } else if (mine && piece.home === undefined) {
          piece.home = settlers(name, still);
          if (piece.home) body.add(piece.home.group, piece.home.flock.group);
        }
        body.geometry = mine && piece.fine ? piece.fine : piece.plain;
        const push = spring((now - piece.poked) / 1000, still) + dance.x * 0.18 * Math.sin(dance.y + i);
        holder.scale.set(size * (1 + 0.25 * push), size * (1 - 0.3 * push), size * (1 + 0.25 * push));

        // Which way the sky's north and west go on the screen from here.
        tangent.copy(NORTH).addScaledVector(dir, -NORTH.dot(dir)).normalize();
        east.crossVectors(NORTH, dir).normalize();
        const flat = (v: THREE.Vector3) => Math.atan2(v.dot(up), v.dot(across));
        const lean = lerp(flat(tangent) - Math.PI / 2, 0, out);
        piece.turn = flat(east.negate()) - lean;
        // Square on to the eye wherever it hangs, so that the Moon shows its true phase.
        facingEye.setFromUnitVectors(AHEAD, tangent.copy(holder.position).negate().normalize());
        // For a visitor it stays put as the camera tips up towards the horizon.
        tip.identity();
        if (mine) tip.slerp(level.copy(camera.quaternion).invert().multiply(mine.frame), mine.share);
        holder.quaternion.identity().slerp(facingEye, 1 - out).multiply(leaning.setFromAxisAngle(AHEAD, lean)).premultiply(tip);
        if (over) holder.quaternion.multiply(leaning.setFromAxisAngle(SIDE, over));
        // On the way there its best side comes round, and close up it keeps still.
        piece.spun += passed * (name === 'Jupiter' || name === 'Saturn' ? 0.16 : 0.09) * (mine?.kept ? 0 : 1 - (mine?.close ?? 0));
        const front = (RECIPES[name] as { front?: number }).front;
        // With somebody at home it only sways, so that they stay in sight, and comes to rest with them in front of you.
        const lived = friends.some(({ on }) => on === name);
        if (!mine) piece.sway = 0;
        else if (!mine.kept && mine.share === 1) piece.sway += passed * 0.25 * (1 - mine.close);
        if (mine && front !== undefined && (mine.share < 1 || lived)) {
          const off = 0.3 * Math.sin(piece.sway) * (1 - mine.close) - THREE.MathUtils.degToRad(front) - piece.spun;
          piece.spun += Math.atan2(Math.sin(off), Math.cos(off)) * (still ? 1 : 1 - Math.exp(-passed * 2.5));
        }
        piece.base = name === 'Moon' ? 0.1 * Math.sin(time * 0.3) * (1 - (mine?.close ?? 0)) : piece.spun;
        const spin = piece.base + round;
        const tipped = name === 'Saturn' ? (sky.rings < 0 ? Math.min(-12, sky.rings) : Math.max(12, sky.rings)) : name === 'Uranus' ? sky.tipped : 0;
        piece.tipped = THREE.MathUtils.degToRad(tipped);
        body.rotation.set(piece.tipped, spin, name === 'Saturn' && !still ? 0.03 * Math.sin(time * 0.4) : 0);
        if (mine && mine.close > 0) {
          // What is under the middle of the screen, so that the camera keeps clear of it.
          below.copy(AHEAD).applyAxisAngle(SIDE, -over).applyQuaternion(level.copy(body.quaternion).invert());
          piece.ground += (heightOn(name, below) - piece.ground) * ease;
        }
        if (piece.home) {
          const { home, shade } = piece;
          // They come out as you arrive.
          const here = mine ? smoothstep(mine.share, 0.5, 0.9) : 0;
          home.group.visible = here > 0.02;
          home.flock.group.visible &&= home.group.visible;
          if (home.group.visible) {
            body.updateWorldMatrix(true, false);
            const eye = body.worldToLocal(below.setFromMatrixPosition(camera.matrixWorld));
            home.update(now, delta, eye, Math.max(1, (eye.length() - 1) / GROWS) * here, dance);
            const counting = acting?.act.show === 'flock' && home.crew.includes(acting.index) ? acting : null;
            if (counting) { const { root, foot, size } = home.spot(counting.index); home.flock.meet(counting.index, friends[counting.index]!.near, root, foot, size); }
            home.flock.update(counting?.act.passed ?? null, Boolean(counting?.act.numbered), delta);
            shade([...home.casters, ...home.flock.casters]);
          } else shade([]);
        }
        if (name === 'Jupiter') moons.forEach((moon, m) => {
          const { west, front } = sky.moons[m]!;
          const gap = Math.max(0, Math.abs(west) - 1);
          const along = Math.sign(west) * (Math.min(1, Math.abs(west)) + (gap ? 0.3 + 1.25 * (gap / 25.5) ** 0.7 : 0));
          const angle = piece.turn;
          moon.position.set(Math.cos(angle) * along, Math.sin(angle) * along, front ? 1.1 : -1.1);
        });
        if (name === 'Moon') {
          // The lit side faces the Sun along the sky, and turns to us as the two draw apart.
          toSun.copy(sun).addScaledVector(dir, -sun.dot(dir));
          const aside = toSun.length();
          const angle = flat(toSun) - lean;
          near.set(Math.cos(angle) * aside, Math.sin(angle) * aside, -sun.dot(dir));
          far.copy(sun).transformDirection(camera.matrixWorldInverse);
          near.lerp(far, out).normalize();
          // Turned by hand, its lit side still faces the Sun.
          near.applyQuaternion(tip.invert()).applyAxisAngle(SIDE, -over).applyAxisAngle(NORTH, -spin);
          piece.sunWay.set(near.x, near.y, near.z, 1);
        }
      });
    },
  };
}
