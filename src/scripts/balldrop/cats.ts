// Two long-haired clay cats who wander the Adirondacks together: a big red one with a cream ruff, and a small brown
// tabby who keeps up with him. They stop, look about, nap side by side, and like to be petted.
import * as THREE from 'three';
import { keepDry, SHORE } from './clay';
import { clay, kneaded, lump, merged, paintedClay, roll, soft, tinted } from './clay-stuff';
import type { Obstacle } from './herd';
import { prod, spring, type Loose } from './pokes';
import type { Caster } from './shadows';

const { clamp, damp, lerp, smoothstep } = THREE.MathUtils;
const HOME = { lat: 44.5, lon: -74.7 };
/** How far they stray from home, and how fast they walk, in globe radii (a second). */
const RANGE = 0.02;
const STROLL = 0.0042;
/** The height of the big one's back, in globe radii. */
const SCALE = 0.0118;
/** How long they purr when petted, in seconds. */
const PURR = 6;

interface Coat {
  size: number;
  /** How long and how wide the locks of fur are. */
  lock: number;
  wide: number;
  back: number;
  stripe: number;
  side: number;
  pale: number;
  eye: number;
  nose: number;
  /** Bands of the stripe colour round the legs and the tail. */
  banded: boolean;
}
const COATS: Coat[] = [
  { size: 1, lock: 0.38, wide: 0.115, back: 0xd8742a, stripe: 0xc05f1d, side: 0xe6934a, pale: 0xf3dcb2, eye: 0xf2b41f, nose: 0xe67f86, banded: false },
  { size: 0.74, lock: 0.27, wide: 0.095, back: 0x94663c, stripe: 0x43302b, side: 0xb08250, pale: 0xe0c294, eye: 0x9cc63a, nose: 0xb8604f, banded: true },
];
const INK = 0x211a1c;

/** A small ball pressed out of shape, with fewer corners than a big one needs. */
const bead = (x: number, y: number, z: number, wide: number, tall: number, long: number) => new THREE.SphereGeometry(1, 11, 8).scale(wide, tall, long).translate(x, y, z);

/** One lock of fur, rolled thin at the tip: it grows along +y from 0 to 1, and its flat side faces +z. */
function lockShape() {
  const ball = new THREE.SphereGeometry(1, 8, 7);
  const at = ball.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const along = (at.getY(i) + 1) / 2;
    const width = 1.06 - 0.4 * along;
    at.setXYZ(i, at.getX(i) * width, along, at.getZ(i) * width + 0.9 * along * along);
  }
  return kneaded(ball, 0.02);
}
let lockOnce: THREE.BufferGeometry | null = null;

/** A lock at `from`, growing along `flow`, standing off a surface that faces `out` by `lift`. */
function lock(from: THREE.Vector3, flow: THREE.Vector3, out: THREE.Vector3, lift: number, long: number, wide: number, color: number) {
  lockOnce ??= lockShape();
  const up = flow.clone().addScaledVector(out, -flow.dot(out)).normalize().addScaledVector(out, lift).normalize();
  const face = out.clone().addScaledVector(up, -out.dot(up)).normalize();
  const side = new THREE.Vector3().crossVectors(up, face);
  const turn = new THREE.Matrix4().makeBasis(side.multiplyScalar(wide), up.multiplyScalar(long), face.multiplyScalar(wide * 0.55)).setPosition(from);
  return tinted(lockOnce.clone().applyMatrix4(turn), color);
}

/** The same scatter every time, from 0 to 1. */
const chance = (seed: number) => { const s = Math.sin(seed * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const [BODY, ROUND] = [v(0, 0.74, -0.08), v(0.34, 0.33, 0.66)];
const [CHEST, FULL] = [v(0, 0.8, 0.46), v(0.3, 0.33, 0.27)];
function body(coat: Coat) {
  const { back, stripe, side, pale, banded, wide } = coat;
  const parts = [
    soft(lump(BODY.x, BODY.y, BODY.z, ROUND.x, ROUND.y, ROUND.z), side, 0.012),
    soft(lump(CHEST.x, CHEST.y, CHEST.z, FULL.x, FULL.y, FULL.z), pale, 0.012),
    soft(lump(0, 1.0, 0.42, 0.25, 0.2, 0.26), back, 0.012),
    ...[-1, 1].map(s => soft(lump(s * 0.19, 0.58, -0.44, 0.17, 0.28, 0.25), side, 0.012)),
  ];
  // Rows of locks from the rump to the shoulders, each hanging over the one behind.
  const rows = 9;
  for (let r = 0; r < rows; r++) {
    const along = lerp(-0.94, 0.72, r / (rows - 1));
    const thin = Math.sqrt(1 - along * along);
    for (let a = -5; a <= 5; a++) {
      const seed = r * 17 + a + coat.size * 50;
      const angle = (a + (r % 2 ? 0.5 : 0) + 0.3 * (chance(seed) - 0.5)) * 0.43;
      if (Math.abs(angle) > 2.3) continue;
      const out = v(Math.sin(angle) * thin / ROUND.x, Math.cos(angle) * thin / ROUND.y, along / ROUND.z).normalize();
      const from = v(Math.sin(angle) * thin * ROUND.x * 0.94, Math.cos(angle) * thin * ROUND.y * 0.94, along * ROUND.z).add(BODY);
      const low = Math.abs(angle);
      const color = low > 1.75 ? pale : banded ? (r % 2 ? stripe : low > 1.25 ? side : back) : low > 1.3 && chance(seed + 3) > 0.35 ? pale : chance(seed + 7) > 0.66 ? stripe : low < 0.7 ? back : side;
      const long = coat.lock * lerp(0.72, 1.12, Math.min(1, low / 1.6)) * (0.85 + 0.3 * chance(seed + 1));
      parts.push(lock(from, v(0, -0.75 * Math.min(1, low), -1 + 0.55 * Math.min(1, low / 1.4)), out, 0.2, long, wide * (0.9 + 0.3 * chance(seed + 2)), color));
    }
  }
  // The ruff: rows of long locks hanging down the chest and round the neck, the top ones last.
  for (let row = 0; row < 4; row++) for (let a = -6; a <= 6; a++) {
    const seed = row * 31 + a + coat.size * 90;
    const angle = (a + (row % 2 ? 0.5 : 0) + 0.25 * (chance(seed + 4) - 0.5)) * 0.4;
    const level = [-0.35, 0.05, 0.45, 0.82][row]!;
    const thin = Math.sqrt(1 - level * level);
    const from = v(Math.sin(angle) * thin * FULL.x, level * FULL.y, Math.cos(angle) * thin * FULL.z).multiplyScalar(0.96).add(CHEST);
    const out = v(Math.sin(angle) * thin / FULL.x, level / FULL.y * 0.5, Math.cos(angle) * thin / FULL.z).normalize();
    const long = coat.lock * (1.12 - 0.1 * row) * (0.85 + 0.32 * chance(seed));
    parts.push(lock(from, v(Math.sin(angle) * 0.25, -1, -0.1 * Math.abs(angle)), out, 0.34, long, wide * (1 + 0.2 * chance(seed + 1)), Math.abs(angle) > 1.75 ? back : pale));
  }
  // The mane, over the back of the neck.
  for (let row = 0; row < 3; row++) for (let a = -3; a <= 3; a++) {
    const seed = row * 23 + a + coat.size * 70;
    const angle = (a + (row % 2 ? 0.5 : 0)) * 0.42;
    const out = v(Math.sin(angle), Math.cos(angle), 0);
    const from = v(Math.sin(angle) * 0.235, 1.0 + Math.cos(angle) * 0.185, 0.24 + 0.14 * row);
    parts.push(lock(from, v(Math.sin(angle) * 0.4, -0.35 * Math.abs(angle), -1), out, 0.24, coat.lock * (0.8 + 0.25 * chance(seed)), wide, chance(seed + 2) > 0.6 ? stripe : back));
  }
  return merged(parts);
}

/** The head, turning about the top of the neck. The eyes come apart from it, so that they can close. */
function head(coat: Coat) {
  const { back, stripe, pale, nose, wide, banded } = coat;
  const parts = [
    soft(lump(0, 0.1, 0.12, 0.29, 0.255, 0.26), back, 0.01),
    soft(lump(0, 0.01, 0.2, 0.235, 0.17, 0.2), coat.side, 0.008),
    soft(lump(0, 0.09, 0.335, 0.06, 0.11, 0.07), coat.side, 0.006),
    ...[-1, 1].map(s => soft(lump(s * 0.068, -0.025, 0.37, 0.09, 0.072, 0.085), pale, 0.006)),
    soft(bead(0, -0.09, 0.335, 0.075, 0.055, 0.07), pale, 0.006),
    soft(bead(0, 0.035, 0.435, 0.04, 0.028, 0.028), nose, 0.003),
  ];
  for (const s of [-1, 1]) {
    // Tall ears with pink insides and tufts.
    const ear = (r: number, tall: number, deep: number) => {
      const cup = new THREE.SphereGeometry(1, 14, 10);
      const at = cup.getAttribute('position');
      // Broad at the foot, drawn up to a soft point.
      for (let i = 0; i < at.count; i++) {
        const up = (at.getY(i) + 1) / 2;
        const width = 1.35 - 0.95 * up;
        at.setXYZ(i, at.getX(i) * width * r, up * tall, at.getZ(i) * width * r * deep);
      }
      return cup;
    };
    const set = (part: THREE.BufferGeometry, ahead: number) => part.rotateX(0.08).rotateZ(-s * 0.3).rotateY(s * 0.3).translate(s * 0.175, 0.25, 0.1 + ahead);
    parts.push(set(soft(ear(0.15, 0.3, 0.42), banded ? stripe : back, 0.006), 0), set(soft(ear(0.1, 0.22, 0.34), 0xeaa59c, 0.004), 0.042));
    for (let i = 0; i < 3; i++) parts.push(lock(v(s * (0.14 + 0.035 * i), 0.27, 0.19), v(s * (0.1 + 0.3 * i), 1, 0), v(0, 0, 1), 0.2, 0.15, 0.024, pale));
    // Cheeks.
    for (let i = 0; i < 6; i++) parts.push(lock(v(s * (0.235 - 0.012 * i), 0.13 - 0.045 * i, 0.15 + 0.012 * i), v(s * (0.8 - 0.11 * i), -0.5 - 0.16 * i, -0.5), v(s, 0, 0.5).normalize(), 0.3, coat.lock * 0.72, wide * 0.8, i < 3 ? coat.side : pale));
    // Marks on the cheek.
    parts.push(soft(bead(s * 0.245, 0.085, 0.215, 0.018, 0.022, 0.085).rotateX(0.1), stripe, 0.002), soft(bead(s * 0.228, 0.03, 0.24, 0.018, 0.018, 0.07).rotateX(0.05), stripe, 0.002));
    // Whiskers.
    for (let i = -1; i <= 1; i++) parts.push(soft(roll(0.0075, 0.004, 0.36, 6).rotateZ(-s * (Math.PI / 2 - 0.16 * i)).rotateY(s * 0.35).translate(s * 0.27, -0.02 + 0.035 * i, 0.35), 0xfffaf0, 0.001));
  }
  // Stripes up the forehead.
  for (const i of [-2, -1, 0, 1, 2]) {
    const round = Math.sqrt(1 - (i * 0.062 / 0.29) ** 2);
    parts.push(soft(bead(0, 0, 0, 0.021, 0.02, 0.1 - 0.012 * Math.abs(i)).rotateX(0.62).rotateY(-i * 0.14).translate(i * 0.062, 0.1 + 0.222 * round, 0.12 + 0.162 * round), stripe, 0.002));
  }
  return merged(parts);
}
function eyes(coat: Coat, open: boolean) {
  const parts: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const at = (part: THREE.BufferGeometry) => part.rotateY(s * 0.3).translate(s * 0.122, 0.115, 0.335);
    if (open) parts.push(
      at(soft(bead(0, 0, 0, 0.078, 0.07, 0.034), INK, 0.002)), at(soft(bead(0, 0, 0.014, 0.065, 0.058, 0.032), coat.eye, 0.002)),
      at(soft(bead(0, 0, 0.034, 0.028, 0.043, 0.019), INK, 0.001)), at(soft(bead(0.014, 0.012, 0.049, 0.011, 0.011, 0.008), 0xffffff, 0.001)),
      at(soft(bead(0, 0, 0, 0.084, 0.026, 0.05).rotateZ(s * 0.04).translate(0, 0.064, 0.004), coat.back, 0.002)));
    else parts.push(at(soft(new THREE.TorusGeometry(0.056, 0.014, 7, 14, Math.PI).translate(0, -0.03, 0.012), INK, 0.001)));
  }
  return merged(parts);
}

/** A leg hanging from 0, its paw 0.6 below. */
function leg(coat: Coat, front: boolean) {
  const { back, side, stripe, pale, banded } = coat;
  const parts = [soft(roll(0.11, 0.15, 0.5, 12).translate(0, -0.26, 0), banded ? side : pale, 0.008), soft(lump(0, -0.53, 0.05, 0.13, 0.085, 0.165), pale, 0.006)];
  for (const s of [-1, 0, 1]) parts.push(soft(bead(s * 0.07, -0.545, 0.175, 0.046, 0.055, 0.05), pale, 0.004));
  // Rolls of fur, one over the other, like rings.
  for (let i = 0; i < 5; i++) {
    const r = 0.165 - 0.011 * i;
    parts.push(soft(lump(0, -0.06 - 0.095 * i, 0.005, r, 0.078, r * 1.04), banded ? (i % 2 ? side : stripe) : i < (front ? 2 : 3) ? (i % 2 ? side : back) : pale, 0.006));
  }
  return merged(parts);
}

/** The tail stands up from 0 like a feather and curls over. */
function tail(coat: Coat) {
  const spine = new THREE.CatmullRomCurve3([v(0, -0.05, 0.08), v(0, 0.1, -0.16), v(0, 0.42, -0.34), v(0, 0.78, -0.33), v(0, 1.02, -0.14)]);
  const parts: THREE.BufferGeometry[] = [];
  const steps = 9;
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const at = spine.getPointAt(t * 0.94);
    const way = spine.getTangentAt(t * 0.94);
    const behind = v(0, way.z, -way.y).normalize();
    const full = 0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.72));
    const dark = coat.banded && (i % 3 === 1 || i >= steps - 2);
    parts.push(soft(lump(at.x, at.y, at.z, 0.1 * full + 0.03, 0.11, 0.1 * full + 0.03), dark ? coat.stripe : coat.side, 0.006));
    for (let a = 0; a < 6; a++) {
      const seed = i * 13 + a + coat.size * 30;
      const angle = (a + (i % 2) * 0.5) / 6 * Math.PI * 2;
      const out = behind.clone().multiplyScalar(Math.cos(angle)).add(v(Math.sin(angle), 0, 0)).normalize();
      // Pale along the outside and at the tip.
      const color = coat.banded ? (dark ? coat.stripe : chance(seed) > 0.5 ? coat.side : coat.back) : t > 0.72 || Math.cos(angle) > 0.55 && t > 0.25 ? coat.pale : chance(seed) > 0.6 ? coat.stripe : chance(seed) > 0.25 ? coat.back : coat.side;
      parts.push(lock(at.clone().addScaledVector(out, 0.06 * full), way, out, lerp(0.62, 0.34, t), (coat.banded ? 1.25 : 1.3) * coat.lock * full * (0.85 + 0.3 * chance(seed + 5)), coat.wide * 1.35 * (0.55 + 0.45 * full), color));
    }
  }
  return merged(parts);
}

function heart() {
  const ball = new THREE.SphereGeometry(1, 22, 16);
  const at = ball.getAttribute('position');
  for (let i = 0; i < at.count; i++) at.setXYZ(i, at.getX(i) * 1.05, 1.1 * at.getY(i) + 0.85 * Math.sqrt(Math.abs(at.getX(i))) - 0.4, at.getZ(i) * 0.5);
  return kneaded(ball, 0.02);
}

/** `ground` says how high the land is at a latitude and longitude, and `obstacles` are to be walked round. */
export function createCats(place: (lat: number, lon: number) => THREE.Vector3, ground: (lat: number, lon: number) => number, snow: (up: THREE.Vector3) => number, obstacles: Obstacle[], still: boolean) {
  const group = new THREE.Group();
  const home = place(HOME.lat, HOME.lon).normalize();
  const east = v(0, 1, 0).cross(home).normalize();
  const north = home.clone().cross(east);
  // The lie of the land, read once: a grid of steps east and north of home.
  const [CELLS, REACH] = [28, RANGE * 2.2];
  const upAt = (x: number, y: number, up = v(0, 0, 0)) => up.copy(home).addScaledVector(east, x).addScaledVector(north, y).normalize();
  const spotOf = (up: THREE.Vector3) => ({ lat: Math.asin(up.y) * THREE.MathUtils.RAD2DEG, lon: Math.atan2(-up.z, up.x) * THREE.MathUtils.RAD2DEG });
  const heights = Array.from({ length: (CELLS + 1) ** 2 }, (_, i) => {
    const { lat, lon } = spotOf(upAt((i % (CELLS + 1) / CELLS * 2 - 1) * REACH, (Math.floor(i / (CELLS + 1)) / CELLS * 2 - 1) * REACH));
    return ground(lat, lon);
  });
  function height(x: number, y: number) {
    const [c, r] = [x, y].map(value => clamp((value / REACH + 1) / 2 * CELLS, 0, CELLS - 0.001)) as [number, number];
    const [c0, r0] = [Math.floor(c), Math.floor(r)];
    const at = (dr: number, dc: number) => heights[(r0 + dr) * (CELLS + 1) + c0 + dc]!;
    return lerp(lerp(at(0, 0), at(0, 1), c - c0), lerp(at(1, 0), at(1, 1), c - c0), r - r0);
  }
  /** Lake Champlain is on one side of them and Lake Ontario on the other. */
  const wet = (x: number, y: number) => height(x, y) < SHORE;

  const painted = paintedClay(0.6);
  const love = clay(0xe2504f, 0.48);
  const loveShape = heart();
  const cats = COATS.map((coat, index) => {
    const root = new THREE.Group();
    const trunk = new THREE.Group();
    const skull = new THREE.Group();
    const plume = new THREE.Group();
    const mesh = (geometry: THREE.BufferGeometry) => new THREE.Mesh(geometry, painted);
    const open = mesh(eyes(coat, true));
    const shut = mesh(eyes(coat, false));
    skull.add(mesh(head(coat)), open, shut);
    skull.position.set(0, 1.07, 0.66);
    plume.add(mesh(tail(coat)));
    plume.position.set(0, 0.86, -0.62);
    trunk.add(mesh(body(coat)), skull, plume);
    const [fore, hind] = [leg(coat, true), leg(coat, false)];
    const legs = [[-0.16, 0.4], [0.16, 0.4], [-0.18, -0.46], [0.18, -0.46]].map(([x, z], i) => {
      const part = mesh(i < 2 ? fore : hind);
      part.position.set(x!, 0.6, z!);
      root.add(part);
      return part;
    });
    const hearts = [0, 1, 2].map(() => { const one = new THREE.Mesh(loveShape, love); one.visible = false; root.add(one); return one; });
    root.add(trunk);
    group.add(root);
    const caster: Caster = { up: home.clone(), wide: 0, tall: 0 };
    const loose: Loose = { at: home.clone(), reach: 0, poked: -Infinity };
    // x is east and y north of home, and `way` the direction it faces, clockwise from north.
    return { coat, index, root, trunk, skull, plume, open, shut, legs, hearts, caster, loose, x: index * 0.02, y: index * -0.008, way: 2.1 + index * 0.3, pace: 0, steps: index, nap: 0, look: 0 };
  });
  const [big, small] = [cats[0]!, cats[1]!];
  const near = obstacles.filter(({ up }) => up.angleTo(home) < 0.14).map(({ up, round }) => ({ x: up.dot(east), y: up.dot(north), round }));

  let doing: 'walk' | 'stand' | 'nap' = 'walk';
  let until = 0;
  let naps = 0;
  let turn = 0;
  /** Which side of the big one the small one keeps to: 1 for his right. */
  let flank = 1;
  const wrapped = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
  const [forward, side, toEye] = [v(0, 0, 0), v(0, 0, 0), v(0, 0, 0)];
  const basis = new THREE.Matrix4();

  return {
    group,
    casters: cats.map(({ caster }) => caster),
    /** Which cat is on the line of sight, if one is closer than `limit`. It gets petted. */
    poke(ray: THREE.Ray, limit: number, now: number) {
      return prod(cats.map(({ loose }) => loose), ray, limit, now) ? cats.findIndex(({ loose }) => loose.poked === now) : null;
    },
    /** Where the middle of the two is. */
    where() { return spotOf(upAt((big.x + small.x) / 2, (big.y + small.y) / 2)); },
    /** They grow a little as you pull back, like the other small things. */
    update(now: number, delta: number, eye: THREE.Vector3, grown: number, dance: THREE.Vector2) {
      const scale = Math.min(grown, 2);
      const petted = cats.some(({ loose }) => now - loose.poked < PURR * 1000);
      if (now > until) {
        // A walk, a look around, and every so often a nap.
        const next = doing === 'walk' ? (++naps % 4 === 0 ? 'nap' : 'stand') : 'walk';
        doing = next;
        until = now + (next === 'walk' ? 7000 + Math.random() * 7000 : next === 'nap' ? 16000 : 3500 + Math.random() * 3500);
        turn = (Math.random() - 0.5) * 0.7;
      }
      if (petted && doing !== 'nap') until = Math.max(until, now + 800);
      const walking = doing === 'walk' && !petted && !still;
      if (walking) {
        big.way += turn * delta;
        const shore = wet(big.x + Math.sin(big.way) * 0.008 * scale, big.y + Math.cos(big.way) * 0.008 * scale);
        if (shore || Math.hypot(big.x, big.y) > RANGE) big.way += wrapped(Math.atan2(-big.x, -big.y) - big.way) * Math.min(1, delta * 2);
      }
      big.pace = damp(big.pace, walking ? 1 : 0, 4, delta);
      // The small one trots to stay by his shoulder.
      const gap = 0.0205 * scale;
      const aside = (small.x - big.x) * Math.cos(big.way) - (small.y - big.y) * Math.sin(big.way);
      if (Math.abs(aside) > 0.006 * scale) flank = Math.sign(aside);
      const [tx, ty] = [big.x + Math.cos(big.way) * gap * flank - Math.sin(big.way) * gap * 0.25, big.y - Math.sin(big.way) * gap * flank - Math.cos(big.way) * gap * 0.25];
      const [dx, dy] = [tx - small.x, ty - small.y];
      const behind = Math.hypot(dx, dy);
      const keen = still || petted ? 0 : smoothstep(behind, 0.0042 * scale, 0.0095 * scale) * 1.5;
      small.pace = damp(small.pace, keen, 5, delta);
      small.way += wrapped((behind > 0.004 * scale ? Math.atan2(dx, dy) : big.way) - small.way) * Math.min(1, delta * (keen > 0.1 ? 3 : 1.2));
      const from = cats.map(({ x, y }) => ({ x, y }));
      for (const cat of cats) {
        const step = STROLL * scale * cat.pace * delta;
        cat.x += Math.sin(cat.way) * step;
        cat.y += Math.cos(cat.way) * step;
        cat.steps += step / (scale * SCALE * cat.coat.size) * 4.6;
        for (const { x, y, round } of near) {
          const [ox, oy] = [cat.x - x, cat.y - y];
          const apart = Math.hypot(ox, oy) || 1e-6;
          const room = round() + 0.009 * scale;
          if (apart < room) { cat.x = x + ox / apart * room; cat.y = y + oy / apart * room; }
        }
      }
      // Never through each other.
      const between = Math.hypot(small.x - big.x, small.y - big.y) || 1e-6;
      const least = 0.0165 * scale;
      if (between < least) { small.x = big.x + (small.x - big.x) / between * least; small.y = big.y + (small.y - big.y) / between * least; }
      cats.forEach((cat, i) => keepDry(cat, from[i]!.x, from[i]!.y, wet));

      const time = still ? 0 : now / 1000;
      for (const cat of cats) {
        const { root, trunk, skull, plume, open, shut, legs, hearts, caster, loose, index, coat } = cat;
        const { up } = caster;
        upAt(cat.x, cat.y, up);
        const foot = 1 + height(cat.x, cat.y) + snow(up) - 0.0005;
        const size = SCALE * coat.size * scale;
        root.visible = toEye.copy(eye).normalize().dot(up) > -0.05;
        caster.wide = root.visible ? size * 0.75 : 0;
        caster.tall = size * 0.95;
        loose.at.copy(up).multiplyScalar(foot + size * 0.75);
        loose.reach = size * 1.05;
        if (!root.visible) continue;
        const since = (now - loose.poked) / 1000;
        const purr = since < PURR ? smoothstep(since, 0, 0.3) * (1 - smoothstep(since, PURR - 1, PURR)) : 0;
        cat.nap = damp(cat.nap, doing === 'nap' && cat.pace < 0.1 && !purr ? 1 : 0, 1.6, delta);
        const nap = cat.nap;
        forward.copy(north).multiplyScalar(Math.cos(cat.way)).addScaledVector(east, Math.sin(cat.way));
        forward.addScaledVector(up, -forward.dot(up)).normalize();
        side.crossVectors(up, forward);
        const push = 0.5 * spring(since, still) + dance.x * 0.3 * Math.sin(dance.y + index);
        root.position.copy(up).multiplyScalar(foot);
        root.quaternion.setFromRotationMatrix(basis.makeBasis(side, up, forward));
        root.scale.set(size * (1 + 0.16 * push), size * (1 - 0.28 * push), size * (1 + 0.16 * push));

        // Feet on a diagonal go together. Lying down, the legs fold away under the fur.
        const stride = Math.min(1, cat.pace);
        legs.forEach((part, i) => {
          const phase = cat.steps + (i === 0 || i === 3 ? 0 : Math.PI);
          part.rotation.x = -0.5 * stride * Math.sin(phase);
          part.position.y = lerp(0.6, 0.3, nap) + 0.06 * stride * Math.max(0, Math.cos(phase));
          part.scale.setScalar(lerp(1, 0.55, nap));
        });
        const breath = Math.sin(time * lerp(2.1, 1.2, nap) + index);
        trunk.position.y = lerp(0.03 * stride * Math.abs(Math.sin(cat.steps)), -0.4, nap) + 0.008 * Math.sin(time * 55) * purr;
        trunk.rotation.z = 0.035 * stride * Math.sin(cat.steps);
        trunk.scale.set(1 + 0.014 * breath, 1 + 0.02 * breath, 1);
        // It looks round at whoever pets it, and otherwise wherever it likes.
        toEye.copy(eye).sub(root.position);
        const bearing = Math.atan2(toEye.dot(side), toEye.dot(forward));
        const facing = clamp(bearing, -1.15, 1.15);
        // Petted from behind, it comes round.
        if (purr > 0.1 && nap < 0.3 && !still) cat.way -= Math.sign(bearing) * Math.max(0, Math.abs(bearing) - 0.75) * Math.min(1, delta * 2.2);
        const glance = 0.55 * Math.sin(time * 0.43 + index * 2.3) * Math.sin(time * 0.19 + index) * (1 - 0.5 * stride);
        cat.look = damp(cat.look, purr > 0.1 ? facing : glance * (1 - nap), 4, delta);
        skull.rotation.set(lerp(0.04 * Math.sin(cat.steps * 2) * stride - 0.16 * purr, 0.42, nap), cat.look, 0.16 * purr * Math.sin(time * 1.6));
        skull.position.y = lerp(1.07, 0.98, nap);
        const blink = !still && (time * 0.21 + index * 0.37) % 1 > 0.97;
        open.visible = nap < 0.6 && purr < 0.4 && !blink;
        shut.visible = !open.visible;
        plume.rotation.set(lerp(0.07 * Math.sin(time * 0.9 + index), -1.3, nap), lerp(0, 0.9, nap), lerp(0.2, 0.03, nap) * Math.sin(time * 1.25 + index * 1.7));
        hearts.forEach((one, i) => {
          const share = since < PURR + 1 && !still ? (since - i * 0.55) / 2.1 % 1 : -1;
          const grow = share > 0 && since - i * 0.55 < PURR ? Math.sin(Math.PI * Math.min(1, share * 1.05)) : 0;
          one.visible = grow > 0.03;
          one.scale.setScalar(0.1 * grow / coat.size);
          one.position.set(0.28 * Math.sin(share * 5 + i * 2.1), 1.6 + 1.0 * share, 0.5);
          one.rotation.y = facing + 0.3 * Math.sin(share * 6);
        });
      }
    },
  };
}
