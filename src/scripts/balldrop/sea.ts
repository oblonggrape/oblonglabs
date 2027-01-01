// What swims in the clay sea, for anyone lucky enough to be looking: a blue whale that comes up once to blow and dives
// with its tail in the air, or a few dolphins leaping past.
import * as THREE from 'three';
import { kneaded, lump, merged, paintedClay, soft } from './clay-stuff';
import { prod, spring, type Loose } from './pokes';
import { visit, type Rarity } from './visits';

const RAD = Math.PI / 180;
const Y = new THREE.Vector3(0, 1, 0);
const [BLUE, BLUE_BELLY, DOLPHIN, DOLPHIN_BELLY] = [0x5d86ad, 0xd6e3e6, 0x6e8ca3, 0xf1ece0];
const [FOAM, SPRAY, EYE] = [0xf7fbfb, 0xd4eef9, 0x1c232c];

// Open water near the drops, clear of the land.
const WHALES = [[38.5, -68.1], [60.4, -55.8], [-25.7, -38.3], [32.3, -121.5], [18.6, -160.5], [-36, 154.5], [48.8, -9], [33, 143]] as const;
const PODS = [[37.5, -72.7], [62.3, -56.6], [23.9, -83.6], [42.6, -62.5], [45.2, -50.5], [-25.4, -44.6], [37, -124.5], [19.9, -158.9], [-34.8, 153], [38.5, 5.5]] as const;
const POD = 3;
/** The top of the clay sea, in globe radii. It swells a little above and below this. */
const LEVEL = 1.001;

/** Each place has a whale about once in ten minutes, and dolphins about once in eight. */
const WHALE: Rarity = { every: 480, lasts: 15, odds: 0.8 };
/** Seconds from one leap to the next, and how far the middle of the leap is under water. */
const LEAP = 3.6;
/** How many leaps they make on the way past, and how far each is behind the one before. */
const LEAPS = 3;
const BEHIND = 0.16;
const DOLPHINS: Rarity = { every: 380, lasts: LEAP * (LEAPS + BEHIND * (POD - 1)), odds: 0.8 };
const HUB = 1.5;
const UNDER = 0.52;
/** How far round from the top of its leap a dolphin meets the water. */
const MEETS = Math.acos(UNDER);

// Along the body from tail to nose: how far along, half as wide as, how far up and how far down.
type Cut = [along: number, wide: number, up: number, down: number];
const WHALE_CUTS: Cut[] = [[-0.96, 0.035, 0.04, 0.035], [-0.7, 0.08, 0.1, 0.085], [-0.35, 0.18, 0.18, 0.18], [0.05, 0.27, 0.22, 0.27], [0.45, 0.29, 0.19, 0.28], [0.78, 0.23, 0.13, 0.2], [0.97, 0.12, 0.07, 0.1], [1.02, 0.02, 0.015, 0.02]];
const DOLPHIN_CUTS: Cut[] = [[-0.92, 0.035, 0.045, 0.045], [-0.6, 0.085, 0.11, 0.1], [-0.2, 0.18, 0.19, 0.18], [0.15, 0.22, 0.21, 0.21], [0.45, 0.19, 0.19, 0.18], [0.64, 0.135, 0.14, 0.12], [0.73, 0.075, 0.06, 0.07], [0.92, 0.055, 0.04, 0.045], [0.98, 0.01, 0.01, 0.01]];

/** A body pulled out of one piece of clay, dark above and pale below. `grooves` draws pleats along its throat. */
function bodyOf(cuts: Cut[], top: number, belly: number, grooves: boolean) {
  const [rows, around] = [44, 56];
  const along = new THREE.CatmullRomCurve3(cuts.map(([z, wide]) => new THREE.Vector3(z, wide, 0)), false, 'catmullrom', 0.5);
  const sides = new THREE.CatmullRomCurve3(cuts.map(([z, , up, down]) => new THREE.Vector3(z, up, down)), false, 'catmullrom', 0.5);
  const points: number[] = [];
  const faces: number[] = [];
  const colors: number[] = [];
  const [dark, pale, mixed] = [new THREE.Color(top), new THREE.Color(belly), new THREE.Color()];
  const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let row = 0; row <= rows; row++) {
    along.getPoint(row / rows, a);
    sides.getPoint(row / rows, b);
    for (let i = 0; i < around; i++) {
      const turn = i / around * Math.PI * 2;
      const [x, y] = [Math.sin(turn), Math.cos(turn)];
      // 0 above the line where the colours meet, 1 below.
      const under = THREE.MathUtils.smoothstep(-y, 0.2 + 0.07 * Math.sin(a.x * 9), 0.36 + 0.07 * Math.sin(a.x * 9));
      const pleat = grooves ? 1 - 0.07 * under * THREE.MathUtils.smoothstep(a.x, -0.05, 0.25) * (1 - Math.abs(Math.sin(turn * 14))) : 1;
      points.push(x * Math.max(0.004, a.y) * pleat, y * Math.max(0.004, y > 0 ? b.y : b.z) * pleat, a.x);
      mixed.lerpColors(dark, pale, under);
      colors.push(mixed.r, mixed.g, mixed.b);
      if (row === rows) continue;
      const next = (i + 1) % around;
      const [near, far] = [row * around, (row + 1) * around];
      faces.push(near + i, far + i, near + next, near + next, far + i, far + next);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(faces);
  return kneaded(geometry, 0.008, 1.3);
}

/** Two flat blades spread from where the tail ends. */
const flukes = (size: number, color: number) => [-1, 1].map(side =>
  soft(lump(0.5 * size, 0, 0, 0.58 * size, 0.09 * size, 0.24 * size).rotateY(0.5).scale(side, 1, 1).translate(0, 0, -0.05 * size), color, 0.004));
/** `scale` by -1 turns a shape inside out, so its faces are turned back. */
function outward(geometry: THREE.BufferGeometry) {
  const index = geometry.getIndex()!;
  for (let i = 0; i < index.count; i += 3) { const keep = index.getX(i); index.setX(i, index.getX(i + 1)); index.setX(i + 1, keep); }
  geometry.computeVertexNormals();
  return geometry;
}
const fins = (size: number, color: number) => { const [left, right] = flukes(size, color); return [outward(left!), right!]; };

function whaleModel() {
  const paddle = (side: number) => soft(lump(0, 0, 0, 0.24, 0.035, 0.09).rotateY(side * 0.5).rotateZ(side * -0.35).translate(side * 0.42, -0.16, 0.34), BLUE, 0.006);
  return merged([
    bodyOf(WHALE_CUTS, BLUE, BLUE_BELLY, true), paddle(-1), paddle(1),
    soft(lump(0, 0.16, -0.5, 0.03, 0.08, 0.09), BLUE, 0.004),
    ...[-1, 1].map(side => soft(lump(side * 0.262, 0.0, 0.62, 0.022, 0.03, 0.03), EYE, 0.001)),
  ]);
}

/** Bent round the circle it leaps in, so it follows its own nose. */
function dolphinModel() {
  const paddle = (side: number) => soft(lump(0, 0, 0, 0.16, 0.025, 0.07).rotateY(side * 0.6).rotateZ(side * -0.5).translate(side * 0.27, -0.14, 0.28), DOLPHIN, 0.003);
  const back = soft(new THREE.ConeGeometry(0.13, 0.3, 12).scale(0.32, 1, 1).rotateX(-0.55).translate(0, 0.27, -0.1), DOLPHIN, 0.004);
  const dolphin = merged([
    bodyOf(DOLPHIN_CUTS, DOLPHIN, DOLPHIN_BELLY, false), paddle(-1), paddle(1), back,
    ...fins(0.46, DOLPHIN).map(fin => fin.translate(0, 0, -0.93)),
    ...[-1, 1].map(side => soft(lump(side * 0.145, 0.03, 0.57, 0.02, 0.026, 0.026), EYE, 0.001)),
  ]);
  const position = dolphin.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const [y, turn] = [HUB + position.getY(i), position.getZ(i) / HUB];
    position.setY(i, y * Math.cos(turn) - HUB);
    position.setZ(i, y * Math.sin(turn));
  }
  dolphin.computeVertexNormals();
  return dolphin;
}

/** A fountain one unit tall: a stem of drops that falls over to both sides. */
function spoutModel() {
  const drops = [[0, 0.08, 0, 0.055], [0.01, 0.24, 0, 0.07], [-0.01, 0.42, 0.01, 0.085], [0.01, 0.62, 0, 0.1], [0, 0.82, 0, 0.11]];
  for (let i = 0; i < 6; i++) {
    const turn = i / 6 * Math.PI * 2 + 0.3;
    drops.push([Math.cos(turn) * 0.19, 0.86, Math.sin(turn) * 0.19, 0.085], [Math.cos(turn + 0.2) * 0.32, 0.7, Math.sin(turn + 0.2) * 0.32, 0.062], [Math.cos(turn) * 0.38, 0.5, Math.sin(turn) * 0.38, 0.042]);
  }
  return merged(drops.map(([x, y, z, r]) => soft(lump(x!, y!, z!, r!, r! * 1.25, r!), SPRAY, 0.004)));
}
/** Foam pushed up in a ring, one unit across its longer way. */
function foamModel(count: number, narrow: number, tall: number) {
  return merged(Array.from({ length: count }, (_, i) => {
    const turn = i / count * Math.PI * 2;
    const size = 0.1 + 0.045 * Math.sin(i * 2.4);
    const out = 1 + 0.07 * Math.sin(i * 3.7);
    return soft(lump(Math.sin(turn) * narrow * out, tall * size * 0.4, Math.cos(turn) * out, size * 1.5, size * tall, size * 1.5), FOAM, 0.01);
  }));
}

export function createSea(still: boolean) {
  const group = new THREE.Group();
  group.name = 'Clay whales and dolphins';
  const painted = paintedClay(0.3, 0.1);
  const mesh = (geometry: THREE.BufferGeometry, into: THREE.Object3D) => { const made = new THREE.Mesh(geometry, painted); into.add(made); return made; };
  const many = (geometry: THREE.BufferGeometry, count: number) => {
    const made = new THREE.InstancedMesh(geometry, painted, count);
    made.frustumCulled = false;
    group.add(made);
    return made;
  };
  const home = ([lat, lon]: readonly [number, number]) => {
    const up = new THREE.Vector3(Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.sin(lat * RAD), -Math.cos(lat * RAD) * Math.sin(lon * RAD));
    const east = new THREE.Vector3().crossVectors(Y, up).normalize();
    return { up, east, north: new THREE.Vector3().crossVectors(up, east) };
  };

  const [body, tail, blow, collar] = [whaleModel(), merged(fins(0.52, BLUE)), spoutModel(), foamModel(30, 0.52, 0.55)];
  const whales = WHALES.map(spot => {
    const whale = new THREE.Group();
    mesh(body, whale);
    const fluke = mesh(tail, whale);
    fluke.position.set(0, 0.005, -0.93);
    group.add(whale);
    return { ...home(spot), whale, fluke, spout: mesh(blow, group), foam: mesh(collar, group) };
  });
  const pods = PODS.map(home);
  const dolphins = many(dolphinModel(), pods.length * POD);
  const splashes = many(foamModel(9, 1, 1.7), pods.length * POD * 2);

  const things: Loose[] = Array.from({ length: whales.length + pods.length * POD }, () => ({ at: new THREE.Vector3(), reach: 0, poked: -Infinity }));
  const up = new THREE.Vector3();
  const way = new THREE.Vector3();
  const side = new THREE.Vector3();
  const high = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  const at = new THREE.Vector3();
  const size = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const away = new THREE.Matrix4().makeScale(0, 0, 0);
  const { smoothstep } = THREE.MathUtils;

  /** Where something is that swims in a circle round its home, clockwise, and which way it is heading. */
  function swim(spot: ReturnType<typeof home>, out: number, turn: number) {
    up.copy(spot.up).addScaledVector(spot.east, Math.sin(turn) * out).addScaledVector(spot.north, Math.cos(turn) * out).normalize();
    way.copy(spot.east).multiplyScalar(Math.cos(turn)).addScaledVector(spot.north, -Math.sin(turn));
    way.addScaledVector(up, -way.dot(up)).normalize();
    side.crossVectors(up, way);
  }

  return {
    group,
    poke: (ray: THREE.Ray, limit: number, now: number) => prod(things, ray, limit, now),
    update(now: number, grown: number, dance: THREE.Vector2) {
      const big = Math.min(grown, 1.6);
      const time = now / 1000;
      const clock = Date.now() / 1000;
      const squeezed = (index: number) => spring((now - things[index]!.poked) / 1000, still) + dance.x * 0.35 * Math.sin(dance.y + index);

      whales.forEach((spot, i) => {
        const here = visit(i, clock, WHALE);
        if (!here) {
          spot.whale.visible = spot.spout.visible = spot.foam.visible = false;
          things[i]!.reach = 0;
          return;
        }
        // Nose first out of the water, level to blow, then over and down until only the tail shows.
        const trip = still ? 0.42 : here.share;
        const scale = 0.04 * big;
        swim(spot, 0.013 * big, here.seed * 7 + (still ? 0 : trip * 1.1));
        const dive = smoothstep(trip, 0.56, 0.78);
        const rise = smoothstep(trip, 0.06, 0.3);
        const sunk = (1 - rise) * 0.75 + smoothstep(trip, 0.72, 0.92) * 1.5;
        const pitch = 0.5 * (1 - smoothstep(trip, 0.12, 0.36)) - 0.72 * dive;
        ahead.copy(way).multiplyScalar(Math.cos(pitch)).addScaledVector(up, Math.sin(pitch));
        high.crossVectors(ahead, side);
        const push = squeezed(i);
        const whole = scale * (1 + 0.25 * push);
        at.copy(up).multiplyScalar(LEVEL + scale * (0.02 * Math.sin(time * 1.7) - sunk));
        // It tips about its shoulders going down, so the tail swings up.
        at.addScaledVector(up, scale * 0.25 * dive);
        spot.whale.visible = sunk < 1.6;
        spot.whale.position.copy(at);
        spot.whale.quaternion.setFromRotationMatrix(matrix.makeBasis(side, high, ahead));
        spot.whale.scale.set(whole, scale * (1 - 0.45 * push), whole);
        spot.fluke.rotation.x = 0.16 * Math.sin(time * 1.9) * (1 - dive) + 0.55 * dive;
        things[i]!.at.copy(at);
        things[i]!.reach = scale * 0.6 * (1 - Math.min(1, sunk));

        // It blows on its own once each time it is up, and whenever it is poked.
        const since = (now - things[i]!.poked) / 1000;
        const puff = Math.max(still ? 0 : smoothstep(trip, 0.33, 0.38) * (1 - smoothstep(trip, 0.46, 0.53)), since > 0 && since < 1.6 ? smoothstep(since, 0, 0.3) * (1 - smoothstep(since, 1, 1.6)) : 0);
        spot.spout.visible = puff > 0.01 && dive < 0.5 && sunk < 0.3;
        spot.spout.position.copy(at).addScaledVector(up, scale * 0.17).addScaledVector(way, scale * 0.42);
        spot.spout.quaternion.setFromRotationMatrix(matrix.makeBasis(side, up, way));
        spot.spout.scale.set(scale * 0.62 * (0.5 + 0.5 * puff), scale * 0.78 * puff * (1 + 0.04 * Math.sin(now / 90)), scale * 0.62 * (0.5 + 0.5 * puff));

        // Foam where it breaks the water: round its head first, then all along it, then round its tail as that goes under.
        const steep = smoothstep(Math.abs(pitch), 0.08, 0.4);
        const met = steep && THREE.MathUtils.clamp((sunk - 0.25 * dive) / Math.sin(pitch), -0.88, 0.8);
        const slim = 1 - 0.6 * smoothstep(-met, 0.15, 0.85);
        const open = rise * (1 - smoothstep(trip, 0.8, 0.96));
        spot.foam.visible = open > 0.02;
        spot.foam.position.copy(up).multiplyScalar(LEVEL + 0.0006).addScaledVector(way, scale * met * Math.cos(pitch) * steep);
        spot.foam.quaternion.copy(spot.spout.quaternion);
        spot.foam.scale.set(scale * 0.6 * open * slim, scale * 0.6 * open * (1 + 0.15 * Math.sin(time * 3 + i)), scale * 0.84 * open * (1 - 0.55 * steep) * slim);
      });

      pods.forEach((spot, p) => {
        const here = visit(whales.length + p, clock, DOLPHINS);
        // One, two or three of them.
        const swimming = here ? 1 + Math.floor(here.seed * 10 % 1 * POD) : 0;
        for (let d = 0; d < POD; d++) {
          const index = p * POD + d;
          const leaps = here ? here.share * DOLPHINS.lasts / LEAP - d * BEHIND : -1;
          if (!here || d >= swimming || leaps < 0 || leaps >= LEAPS) {
            dolphins.setMatrixAt(index, away);
            splashes.setMatrixAt(index * 2, away);
            splashes.setMatrixAt(index * 2 + 1, away);
            things[whales.length + index]!.reach = 0;
            continue;
          }
          const scale = (0.0118 - 0.0014 * d) * big;
          // Side by side, one a beat behind the other.
          const trip = still ? 0.5 : leaps % 1;
          const turn = (trip * 2 - 1) * Math.PI;
          swim(spot, (0.015 + 0.0085 * d) * big, here.seed * 7 + (still ? 0 : leaps * 0.5));
          high.copy(up).multiplyScalar(Math.cos(turn)).addScaledVector(way, Math.sin(turn));
          ahead.copy(way).multiplyScalar(Math.cos(turn)).addScaledVector(up, -Math.sin(turn));
          const reach = HUB * scale;
          at.copy(up).multiplyScalar(LEVEL - reach * UNDER).addScaledVector(high, reach);
          const push = squeezed(whales.length + index);
          dolphins.setMatrixAt(index, matrix.makeBasis(side, high, ahead).scale(size.set(scale * (1 + 0.3 * push), scale * (1 - 0.45 * push), scale)).setPosition(at));
          const thing = things[whales.length + index]!;
          thing.at.copy(at);
          thing.reach = Math.abs(turn) < MEETS ? scale * 0.9 : 0;
          // A crown of foam as it comes out, and another as it goes in.
          for (const end of [0, 1]) {
            const met = (turn - (end ? MEETS - 0.35 : -MEETS - 0.25)) / (Math.PI * 2) * LEAP;
            const open = still ? 0 : met > 0 && met < 0.75 ? Math.sin(met / 0.75 * Math.PI) : 0;
            size.setScalar(Math.max(0.00001, scale * 0.42 * open));
            size.y *= 1.5;
            at.copy(up).multiplyScalar(LEVEL).addScaledVector(way, (end ? 1 : -1) * reach * Math.sin(MEETS));
            splashes.setMatrixAt(index * 2 + end, matrix.makeBasis(side, up, way).scale(size).setPosition(at));
          }
        }
      });
      dolphins.instanceMatrix.needsUpdate = splashes.instanceMatrix.needsUpdate = true;
    },
  };
}
