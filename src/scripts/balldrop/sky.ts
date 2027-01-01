// What is up in the air over the clay world: a bald eagle now and then, and at night a moon and stars behind it all.
import * as THREE from 'three';
import { clay, kneaded, lump, merged, paintedClay, soft } from './clay-stuff';
import { prod, spring, type Loose } from './pokes';
import type { Caster } from './shadows';
import { visit, type Rarity } from './visits';

const RAD = Math.PI / 180;
const UP = new THREE.Vector3(0, 1, 0);
const [GOLD, MOON, WHITE, DARK, BEAK] = [0xffd23a, 0xfff6dc, 0xfbf0d8, 0x59371f, 0xf5a81c];

/** Where bald eagles live: over the Adirondacks, Alaska, the Northwest and the Great Lakes. */
const EAGLES = [[45.6, -74.4], [62.6, -153], [46.6, -119.4], [45.4, -89.5]] as const;
/** Each place has one about once in eight minutes. */
const EAGLE: Rarity = { every: 390, lasts: 22, odds: 0.8 };
/** Visits are told apart by number, and the sea has the ones from 0. */
const FIRST = 100;

/** Across and up the screen from its middle, from -1 to 1, and how big. The first is the moon. */
type Hook = readonly [x: number, y: number, size: number];
const HUNG: Hook[] = [
  [0.84, 0.64, 1.3], [-0.5, 0.72, 0.5], [-0.3, 0.46, 0.3], [-0.1, 0.86, 0.36], [0.16, 0.62, 0.26], [0.47, 0.84, 0.46],
  [0.6, 0.4, 0.3], [-0.66, 0.4, 0.36],
];
/** On a tall, narrow screen: fewer, all to the right of the name of the page. */
const NARROW: Hook[] = [[0.7, 0.79, 1.3], [0.06, 0.78, 0.38], [0.3, 0.9, 0.46], [0.38, 0.66, 0.36]];
/** How far back they hang, in globe radii: behind the globe, in front of the backdrop. */
const BACK = 20;

/** A bald eagle flying along +z, without its wings. */
const eagleModel = () => merged([
  soft(lump(0, 0, 0, 0.17, 0.15, 0.48), DARK),
  soft(lump(0, 0.06, 0.5, 0.125, 0.12, 0.16), WHITE, 0.006),
  soft(new THREE.ConeGeometry(0.06, 0.18, 10).rotateX(Math.PI / 2 + 0.35).translate(0, 0.02, 0.69), BEAK, 0.003),
  soft(lump(0, 0.01, -0.58, 0.2, 0.035, 0.24), WHITE, 0.006),
]);
/** Its wing on one side, hinged at 0, with the long feathers at the tip spread like fingers. */
function wingModel(side: 1 | -1) {
  const parts = [lump(0.42, 0, 0.02, 0.46, 0.05, 0.2), lump(0.8, 0, -0.02, 0.28, 0.04, 0.17)];
  for (let i = 0; i < 4; i++) {
    const feather = lump(0.17, 0, 0, 0.2, 0.026, 0.045);
    feather.rotateY(-0.3 + i * 0.28);
    parts.push(feather.translate(0.98 - i * 0.03, 0, 0.1 - i * 0.075));
  }
  return merged(parts.map(part => {
    if (side < 0) part.rotateZ(Math.PI);
    return soft(part, DARK, 0.005);
  }));
}

/** A fat star patted out of one ball: straight sides, rubbed-round points and a thumbprint in the middle. */
function starModel() {
  const sharp = (turn: number) => {
    // The outline of a plain five-pointed star, told from the nearest point.
    const fifth = Math.PI * 2 / 5;
    const off = Math.abs(((turn % fifth) + fifth * 1.5) % fifth - fifth / 2);
    const [x, y] = [0.5 * Math.cos(Math.PI / 5), 0.5 * Math.sin(Math.PI / 5)];
    return y / (Math.sin(off) * (1 - x) + Math.cos(off) * y);
  };
  const outline = (turn: number) => { let sum = 0; for (let i = -4; i <= 4; i++) sum += sharp(turn + i * 0.045); return sum / 9; };
  const ball = new THREE.SphereGeometry(1, 120, 40).rotateX(Math.PI / 2);
  const position = ball.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const across = Math.min(1, Math.hypot(x, y));
    const out = across < 1e-6 ? 0 : outline(Math.atan2(x, y));
    const thick = 0.3 * Math.sqrt(Math.max(0, 1 - across ** 2.6)) - 0.1 * Math.exp(-((x - 0.05) ** 2 + (y + 0.03) ** 2) / 0.07);
    position.setXYZ(i, x * out, y * out, Math.sign(z) * thick);
  }
  return kneaded(ball, 0.018, 0.8);
}
/** A fat crescent rolled between two hands, blunt at the tips, with a few thumbprints. */
function moonModel() {
  const [along, around] = [72, 32];
  const dents = [[-0.25, 0.62, 0.16], [0.5, 0.78, 0.13], [0.05, 0.9, 0.1], [-0.95, 0.7, 0.12]] as const;
  const points: number[] = [];
  const faces: number[] = [];
  for (let i = 0; i <= along; i++) {
    const share = i / along * 2 - 1;
    const angle = share * 1.85;
    // Thinner towards the tips, which are rounded off like the end of a finger.
    const tip = THREE.MathUtils.clamp((Math.abs(share) - 0.85) / 0.15, 0, 1);
    const thick = 0.37 * (1 - 0.56 * Math.abs(share) ** 1.8) * Math.max(0.03, Math.sqrt(1 - tip * tip));
    for (let j = 0; j < around; j++) {
      const turn = j / around * Math.PI * 2;
      const out = 0.66 + Math.cos(turn) * thick;
      let front = Math.sin(turn) * thick * 0.72;
      for (const [at, far, wide] of dents) if (front > 0) front -= 0.07 * Math.exp(-(((angle - at) * out) ** 2 + (out - far) ** 2) / wide ** 2);
      points.push(Math.cos(angle) * out, Math.sin(angle) * out, front);
      if (i === along) continue;
      const next = (j + 1) % around;
      const [a, b] = [i * around, (i + 1) * around];
      faces.push(a + j, b + j, b + next, a + j, b + next, a + next);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setIndex(faces);
  // Tipped back, its horns to the upper left.
  return kneaded(geometry.rotateZ(-0.5), 0.014, 0.9);
}

export interface SkyView {
  now: number;
  camera: THREE.PerspectiveCamera;
  grown: number;
  /** Above 0 in daylight. */
  daylight: number;
  dance: THREE.Vector2;
}

export function createSky(ground: number, still: boolean) {
  const group = new THREE.Group();
  const hung = new THREE.Group();
  group.name = 'Clay eagles';
  const painted = paintedClay();

  const [body, left, right] = [eagleModel(), wingModel(1), wingModel(-1)];
  const eagles = EAGLES.map(([lat, lon]) => {
    const bird = new THREE.Group();
    bird.add(new THREE.Mesh(body, painted));
    const wings = [left, right].map((wing, w) => {
      const made = new THREE.Mesh(wing, painted);
      made.position.set(w ? -0.1 : 0.1, 0.04, 0.1);
      bird.add(made);
      return made;
    });
    group.add(bird);
    return { bird, wings, home: new THREE.Vector3(Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.sin(lat * RAD), -Math.cos(lat * RAD) * Math.sin(lon * RAD)) };
  });

  const star = starModel();
  const [gold, pale] = [clay(GOLD, 0.9, 0.016, 0, 0.3), clay(MOON, 0.7, 0.014, 0, 0.25)];
  const lights = HUNG.map((_, i) => {
    const piece = new THREE.Mesh(i ? star : moonModel(), i ? gold : pale);
    hung.add(piece);
    return piece;
  });

  const things: Loose[] = eagles.map(() => ({ at: new THREE.Vector3(), reach: 0, poked: -Infinity }));
  const casters: Caster[] = eagles.map(() => ({ up: new THREE.Vector3(0, 1, 0), wide: 0, tall: 0, lift: 0 }));
  const up = new THREE.Vector3();
  const east = new THREE.Vector3();
  const north = new THREE.Vector3();
  const side = new THREE.Vector3();
  const way = new THREE.Vector3();
  const before = new THREE.Vector3();
  const spot = new THREE.Vector3();
  const basis = new THREE.Matrix4();
  const lean = new THREE.Quaternion();
  const tip = new THREE.Euler();
  const { smoothstep } = THREE.MathUtils;

  return {
    group, hung, casters,
    poke: (ray: THREE.Ray, limit: number, now: number) => prod(things, ray, limit, now),
    update({ now, camera, grown, daylight, dance }: SkyView) {
      const big = Math.min(grown, 1.9);
      const time = still ? 0 : now / 1000;
      const clock = Date.now() / 1000;

      eagles.forEach(({ bird, wings, home }, i) => {
        const here = visit(FIRST + i, clock, EAGLE);
        bird.visible = Boolean(here);
        if (!here) {
          things[i]!.reach = casters[i]!.wide = 0;
          return;
        }
        const share = still ? 0.5 : here.share;
        east.crossVectors(UP, home).normalize();
        north.crossVectors(home, east);
        // In from far off, round and round, and away again.
        const along = (at: number, into: THREE.Vector3) => {
          const angle = here.seed * 7 - at * 8;
          const out = (0.027 + 0.2 * Math.abs(2 * at - 1) ** 5) * big;
          return into.copy(home).addScaledVector(east, Math.cos(angle) * out).addScaledVector(north, Math.sin(angle) * out).normalize();
        };
        along(share, up);
        way.copy(along(share + 0.004, before)).sub(up);
        way.addScaledVector(up, -way.dot(up)).normalize();
        side.crossVectors(up, way);
        // Mostly gliding, with a few slow flaps now and then.
        const beat = (time + i * 2) % 6.5;
        const flap = !still && beat < 2.4 ? Math.sin(beat / 0.8 * Math.PI * 2) * Math.sin(beat / 2.4 * Math.PI) : 0;
        const lift = (0.062 + 0.005 * Math.sin(time * 0.5 + i)) * big;
        const push = spring((now - things[i]!.poked) / 1000, still) + dance.x * 0.35 * Math.sin(dance.y + i);
        const scale = 0.021 * big * smoothstep(share, 0, 0.05) * (1 - smoothstep(share, 0.95, 1)) + 0.00001;
        bird.position.copy(up).multiplyScalar(ground + lift + flap * 0.0015);
        // Leaning into the turn, so its back and the spread of its wings show.
        bird.quaternion.setFromRotationMatrix(basis.makeBasis(side, up, way)).multiply(lean.setFromEuler(tip.set(0, 0, 0.62)));
        bird.scale.set(scale * (1 + 0.3 * push), scale * (1 - 0.5 * push), scale * (1 + 0.3 * push));
        wings[0]!.rotation.z = 0.13 + 0.6 * flap;
        wings[1]!.rotation.z = -0.13 - 0.6 * flap;
        things[i]!.at.copy(bird.position);
        things[i]!.reach = scale * 0.9;
        casters[i]!.up.copy(up);
        casters[i]!.wide = scale * 0.7;
        casters[i]!.lift = lift;
      });

      // The moon and stars keep to the edges of the screen, and come out as it gets dark.
      const out = 1 - smoothstep(daylight, -0.22, -0.04);
      hung.visible = out > 0;
      if (!hung.visible) return;
      const fit = THREE.MathUtils.clamp(camera.aspect / 1.3, 0.62, 1);
      const hooks = camera.aspect < 0.8 ? NARROW : HUNG;
      lights.forEach((piece, i) => {
        const hook = hooks[i];
        piece.visible = Boolean(hook);
        if (!hook) return;
        const [x, y, own] = hook;
        spot.set(x, y, 0.5).applyMatrix4(camera.projectionMatrixInverse);
        piece.position.copy(spot.multiplyScalar(-BACK / spot.z));
        // Afloat: bobbing and rocking a little, each in its own time.
        const sway = still ? 0 : Math.sin(time * 0.6 + i * 1.9);
        piece.position.y += 0.05 * sway;
        piece.rotation.set(0.1 * sway, (i ? 0.3 : 0.1) * Math.sin(time * 0.43 + i), 0.06 * sway + (i % 3 - 1) * 0.16);
        piece.scale.setScalar(own * fit * out * (1 + dance.x * 0.18 * Math.sin(dance.y + i)));
      });
    },
  };
}
