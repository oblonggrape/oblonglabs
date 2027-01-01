// The Moon and the planets in clay, hung where they really are. Close in, they are in the sky of the place below: east
// to the right, west to the left, and higher the higher they stand there. Pull right back and they are all round the Earth.
import * as THREE from 'three';
import { clay, kneaded, paintedClay, tinted } from './clay-stuff';
import { PLANETS, type Body, type Heavens } from './heavens';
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

const wave = (x: number, y: number, z: number, f: number) => Math.sin(x * f + 1.7 * Math.sin(y * f * 0.8 + 1)) * Math.sin(z * f * 0.9 + 1.3 * Math.sin(x * f * 0.7 + 2)) ;
const mix = (from: number, to: number, share: number) => new THREE.Color(from).lerp(new THREE.Color(to), clamp(share, 0, 1));
/** A round patch: 1 in the middle of it and 0 outside. */
const patch = (p: THREE.Vector3, lat: number, lon: number, wide: number, tall = wide) => {
  const at = Math.atan2(p.x, p.z) - lon;
  const gap = Math.hypot(Math.atan2(Math.sin(at), Math.cos(at)) * Math.cos(lat) / wide, (Math.asin(clamp(p.y, -1, 1)) - lat) / tall);
  return 1 - smoothstep(gap, 0.82, 1.08);
};

/** A ball patted round and pressed with colours. `press` is how far in or out the clay goes at each point. */
function ball(paint: (p: THREE.Vector3) => THREE.Color, press: (p: THREE.Vector3) => number = () => 0, rough = 0.016) {
  const geometry = kneaded(new THREE.SphereGeometry(1, 96, 64), rough, 0.8);
  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).normalize();
    paint(p).toArray(colors, i * 3);
    const out = 1 + press(p);
    position.setXYZ(i, position.getX(i) * out, position.getY(i) * out, position.getZ(i) * out);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// Thumbprints for the Moon and Mercury: latitude, longitude and size.
const CRATERS = [[0.5, 0.75, 0.2], [-0.72, -0.1, 0.2], [0.1, 1.15, 0.15], [-0.35, 0.55, 0.13], [-0.45, -0.75, 0.16], [0.95, 0.2, 0.14], [0.12, -1.2, 0.17], [-0.1, 0.1, 0.1], [-1.05, 0.7, 0.16]] as const;
const dents = (p: THREE.Vector3, deep: number) => CRATERS.reduce((sum, [lat, lon, wide]) => {
  const inside = patch(p, lat, lon, wide);
  const rim = patch(p, lat, lon, wide * 1.35) - inside;
  return sum - deep * inside + deep * 0.45 * rim;
}, 0);
/** The Moon's dark seas, about where they are. */
const seas = (p: THREE.Vector3) => Math.max(
  patch(p, 0.56, -0.28, 0.34, 0.3), patch(p, 0.48, 0.3, 0.24, 0.21), patch(p, 0.14, 0.52, 0.28, 0.2), patch(p, 0.3, 1.0, 0.15, 0.13),
  patch(p, -0.06, 0.88, 0.22, 0.24), patch(p, 0.3, -0.98, 0.34, 0.5), patch(p, -0.37, -0.28, 0.22, 0.18), patch(p, -0.4, -0.67, 0.13, 0.13));

/** Jupiter's belts, from the top down: where each one ends, and its colour. */
const BELTS = [[1.0, 0xa98a6c], [0.72, 0xd9bb93], [0.5, 0xb98860], [0.4, 0xf0dfc2], [0.27, 0x9c5836], [0.1, 0xf4e6cd], [-0.1, 0xe3b27c], [-0.16, 0xf4e6cd], [-0.24, 0xa9623d], [-0.44, 0xefdcbc], [-0.6, 0xc39a72], [-0.8, 0xe0c8a4], [-1.1, 0x9f8468]] as const;
function belts(y: number, list: readonly (readonly [number, number])[], soft = 0.02) {
  const color = new THREE.Color(list[0]![1]);
  for (let i = 1; i < list.length; i++) color.lerp(new THREE.Color(list[i]![1]), 1 - smoothstep(y, list[i]![0] - soft, list[i]![0] + soft));
  return color;
}

const MODELS: Record<(typeof PLANETS)[number], () => THREE.BufferGeometry> = {
  Mercury: () => ball(p => mix(0xa08c7a, 0x77675a, 0.5 + 0.9 * wave(p.x, p.y, p.z, 3.1) + 0.4 * patch(p, -0.35, 0.55, 0.13)), p => dents(p, 0.075), 0.02),
  Venus: () => ball(p => mix(0xf3e0ac, 0xdca257, 0.42 + 0.75 * Math.sin(p.y * 7 + 1.6 * Math.sin(p.x * 2.6 + p.z * 1.7)))),
  Mars: () => {
    const dark = (p: THREE.Vector3) => Math.max(patch(p, 0.12, 0.35, 0.24, 0.4), patch(p, -0.34, -0.5, 0.75, 0.2), patch(p, -0.3, 1.1, 0.4, 0.18), patch(p, 0.72, -0.3, 0.5, 0.14));
    const ice = (p: THREE.Vector3) => smoothstep(p.y + 0.035 * wave(p.x, p.y, p.z, 6), 0.89, 0.915) + 1 - smoothstep(p.y + 0.03 * wave(p.z, p.y, p.x, 5), -0.955, -0.935);
    return ball(p => mix(0xd4602f, 0xb44a26, 0.5 + wave(p.x, p.y, p.z, 2.3)).lerp(new THREE.Color(0x7b3524), dark(p) * 0.85).lerp(new THREE.Color(0xfdf3e2), ice(p)), p => 0.03 * ice(p) - 0.018 * dark(p));
  },
  Jupiter: () => {
    const spot = (p: THREE.Vector3) => patch(p, -0.38, 0.5, 0.27, 0.16);
    const edge = (p: THREE.Vector3) => p.y + 0.02 * Math.sin(Math.atan2(p.x, p.z) * 7 + p.y * 9) + 0.012 * Math.sin(Math.atan2(p.x, p.z) * 13);
    return ball(p => belts(edge(p), BELTS).lerp(new THREE.Color(0xf6ead4), patch(p, -0.38, 0.5, 0.35, 0.22)).lerp(new THREE.Color(0xc4492c), spot(p)), p => 0.012 * Math.sin(edge(p) * 21) + 0.03 * spot(p));
  },
  Saturn: () => ball(p => belts(p.y + 0.012 * Math.sin(Math.atan2(p.x, p.z) * 6), [[1, 0xb79a66], [0.8, 0xdcc08a], [0.5, 0xefd9a5], [0.28, 0xd9b878], [0.1, 0xf3e0b2], [-0.12, 0xe2c184], [-0.4, 0xefd9a5], [-0.7, 0xc9a86e]], 0.03), p => 0.008 * Math.sin(p.y * 19)),
  Uranus: () => ball(p => mix(0xa6e0dc, 0x82c9cb, 0.5 + 0.6 * Math.sin(p.x * 3 + 1))),
  Neptune: () => ball(p => mix(0x3b6fe0, 0x2a4db4, 0.5 + 0.7 * Math.sin(p.y * 8 + p.x)).lerp(new THREE.Color(0x1d3584), patch(p, -0.3, 0.2, 0.3, 0.15)).lerp(new THREE.Color(0xe8f1ff), Math.max(patch(p, -0.48, 0.3, 0.26, 0.04), patch(p, 0.35, -0.4, 0.3, 0.04)))),
};

/** Saturn's rings: flat hoops of clay, one inside the other. */
function hoops() {
  return [[1.32, 1.62, 0xa98653], [1.66, 1.98, 0xe6cb95], [2.07, 2.3, 0xc7a66d]].map(([from, to, color]) => {
    const [middle, half] = [(from! + to!) / 2, (to! - from!) / 2];
    const rim = Array.from({ length: 13 }, (_, i) => new THREE.Vector2(middle + Math.cos(i / 12 * Math.PI * 2) * half, Math.sin(i / 12 * Math.PI * 2) * 0.045));
    return tinted(kneaded(new THREE.LatheGeometry(rim, 80), 0.008, 0.9), color!);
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
  held: { name: string; spin: THREE.Vector2 } | null;
  /** What is laid over the globe, in shares of the screen: left, top, right, bottom. */
  cover: readonly (readonly [number, number, number, number])[];
}

const overhead = ({ lat, lon }: { lat: number; lon: number }, into: THREE.Vector3) => {
  const [a, b] = [THREE.MathUtils.degToRad(lat), THREE.MathUtils.degToRad(lon)];
  return into.set(Math.cos(a) * Math.cos(b), Math.sin(a), -Math.cos(a) * Math.sin(b));
};

export function createPlanets(still: boolean) {
  const group = new THREE.Group();
  const painted = paintedClay(0.36);
  const pieces = NAMES.map(name => {
    const holder = new THREE.Group();
    const body = new THREE.Mesh(name === 'Moon' ? ball(() => new THREE.Color(0xffffff), p => dents(p, 0.05) - 0.022 * seas(p), 0.014) : MODELS[name](), painted);
    holder.add(body);
    holder.visible = false;
    group.add(holder);
    return { name, holder, body, at: new THREE.Vector3(), goal: new THREE.Vector3(), size: 0, want: 0, shown: 0, poked: -Infinity, dir: new THREE.Vector3(), turn: 0 };
  });
  const find = (name: Name) => pieces[NAMES.indexOf(name)]!;
  const saturn = find('Saturn');
  for (const hoop of hoops()) saturn.body.add(new THREE.Mesh(hoop, painted));
  const jupiter = find('Jupiter');
  const pebble = kneaded(new THREE.SphereGeometry(1, 24, 16), 0.05, 1.2);
  const moons = [[0xe9c645, 0.115], [0xeee2cf, 0.1], [0xb4a48f, 0.145], [0x85766a, 0.135]].map(([color, size]) => {
    const moon = new THREE.Mesh(pebble, clay(color!, 0.3));
    moon.scale.setScalar(size!);
    jupiter.holder.add(moon);
    return moon;
  });

  // The Moon is pressed from two clays, the lit one laid over the dark, and worked again as the light comes round.
  const moon = find('Moon');
  const face = moon.body.geometry;
  const facing = face.getAttribute('position');
  const [lit, shade] = [[], []] as [THREE.Color[], THREE.Color[]];
  const round: THREE.Vector3[] = [];
  for (let i = 0; i < facing.count; i++) {
    const p = new THREE.Vector3().fromBufferAttribute(facing, i).normalize();
    round.push(p);
    const sea = seas(p);
    lit.push(mix(0xfff4d6, 0xb9ae9d, sea * 0.9));
    shade.push(mix(0x59628c, 0x464e76, sea * 0.9));
  }
  const light = new THREE.Vector3();
  function relight(from: THREE.Vector3) {
    if (light.distanceTo(from) < 0.01) return;
    light.copy(from);
    const colors = face.getAttribute('color') as THREE.BufferAttribute;
    const color = new THREE.Color();
    round.forEach((p, i) => {
      color.copy(shade[i]!).lerp(lit[i]!, smoothstep(p.dot(light) + 0.03 * wave(p.x, p.y, p.z, 5), -0.05, 0.05)).toArray(colors.array, i * 3);
    });
    colors.needsUpdate = true;
  }

  const [spot, globe, sun, east, tangent, toSun, near, far] = Array.from({ length: 8 }, () => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  const [facingEye, leaning] = [new THREE.Quaternion(), new THREE.Quaternion()];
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
      const wide = size * (piece === saturn ? 1.9 : piece === jupiter ? 1.5 : 1.08);
      piece.want = 0;
      const risen = smoothstep(high, -2.5, 1.5) * dark;
      if (!risen) continue;
      const x = lerp(wall + wide * 1.1, right - wide * 1.1, piece.dir.dot(across) * 0.5 + 0.5);
      let floor = top;
      while (floor > lerp(bottom, top, 0.35) && !land(x, floor, 0)) floor -= 0.3;
      const y = lerp(floor + size * 1.3, top - size * 1.25, clamp(high / 65, 0, 1));
      search: for (let ring = 0; ring < 26; ring++) for (let step = 0; step < (ring ? 16 : 1); step++) {
        const [tx, ty] = [x + Math.cos(step / 8 * Math.PI) * ring * 0.32, y + Math.sin(step / 8 * Math.PI) * ring * 0.32];
        if (tx - wide < wall || tx + wide > right || ty + size * 1.12 > top || land(tx, ty, size * 1.15)) continue;
        if (taken.some(([ox, oy, or]) => Math.hypot(tx - ox, ty - oy) < or + wide + 0.25 * fit)) continue;
        if (boxes.some(([l, t, r, b]) => tx + wide > l && tx - wide < r && ty - size < t && ty + size > b)) continue;
        taken.push([tx, ty, wide]);
        piece.goal.set(tx, ty, -BACK);
        piece.want = size * risen;
        break search;
      }
    }
  }

  return {
    group,
    /** Where one is round the whole Earth, and how big. */
    spot(name: string) {
      const piece = pieces.find(piece => piece.name === name);
      if (!piece) return null;
      const [, size, out] = SIZES[piece.name];
      return { at: piece.dir.clone().multiplyScalar(out), size, wide: piece === saturn ? 1.75 : 1 };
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
    /** The one just poked, and the top of it in the world. */
    named(now: number) {
      if (!named || now > named.until || !named.piece.holder.visible) return null;
      const { piece } = named;
      return { name: piece.name, top: group.localToWorld(new THREE.Vector3(piece.holder.position.x, piece.holder.position.y + piece.shown * 1.2, piece.holder.position.z)) };
    },
    update(view: PlanetView) {
      const { now, camera, up, across, distance, whole, dance, sky, held } = view;
      if (!sky) return;
      const ease = still ? 1 : 1 - Math.exp(-Math.min(0.5, (now - before) / 1000) * 3);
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
        const [round, over] = held?.name === name ? [held.spin.x, held.spin.y] : [0, 0];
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
        holder.quaternion.identity().slerp(facingEye, 1 - out).multiply(leaning.setFromAxisAngle(AHEAD, lean));
        if (over) holder.quaternion.multiply(leaning.setFromAxisAngle(SIDE, over));
        body.rotation.y = name === 'Moon' ? 0.1 * Math.sin(time * 0.3) : time * (name === 'Jupiter' || name === 'Saturn' ? 0.16 : 0.09) + i;
        body.rotation.y += round;
        if (name === 'Saturn') body.rotation.set(THREE.MathUtils.degToRad(sky.rings < 0 ? Math.min(-12, sky.rings) : Math.max(12, sky.rings)), round, still ? 0 : 0.03 * Math.sin(time * 0.4));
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
          relight(near.applyAxisAngle(SIDE, -over).applyAxisAngle(NORTH, -round));
        }
      });
    },
  };
}
