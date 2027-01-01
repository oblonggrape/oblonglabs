// What is up in the air over the clay world: a bald eagle now and then.
import * as THREE from 'three';
import { lump, merged, paintedClay, soft } from './clay-stuff';
import { prod, spring, type Loose } from './pokes';
import type { Caster } from './shadows';
import { visit, type Rarity } from './visits';

const RAD = Math.PI / 180;
const UP = new THREE.Vector3(0, 1, 0);
const [WHITE, DARK, BEAK] = [0xfbf0d8, 0x59371f, 0xf5a81c];

/** Where bald eagles live: over the Adirondacks, Alaska, the Northwest and the Great Lakes. */
const EAGLES = [[45.6, -74.4], [62.6, -153], [46.6, -119.4], [45.4, -89.5]] as const;
/** Each place has one about once in eight minutes. */
const EAGLE: Rarity = { every: 390, lasts: 22, odds: 0.8 };
/** Visits are told apart by number, and the sea has the ones from 0. */
const FIRST = 100;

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

export interface SkyView {
  now: number;
  grown: number;
  dance: THREE.Vector2;
}

export function createSky(ground: number, still: boolean) {
  const group = new THREE.Group();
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

  const things: Loose[] = eagles.map(() => ({ at: new THREE.Vector3(), reach: 0, poked: -Infinity }));
  const casters: Caster[] = eagles.map(() => ({ up: new THREE.Vector3(0, 1, 0), wide: 0, tall: 0, lift: 0 }));
  const up = new THREE.Vector3();
  const east = new THREE.Vector3();
  const north = new THREE.Vector3();
  const side = new THREE.Vector3();
  const way = new THREE.Vector3();
  const before = new THREE.Vector3();
  const basis = new THREE.Matrix4();
  const lean = new THREE.Quaternion();
  const tip = new THREE.Euler();
  const { smoothstep } = THREE.MathUtils;

  return {
    group, casters,
    poke: (ray: THREE.Ray, limit: number, now: number) => prod(things, ray, limit, now),
    update({ now, grown, dance }: SkyView) {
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
    },
  };
}
