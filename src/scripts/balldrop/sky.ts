// What flies over the clay world: a plane that comes to wherever you are looking, bald eagles, hot air balloons,
// and a moon and stars hung on strings behind it all at night.
import * as THREE from 'three';
import { block, kneaded, lump, merged, paintedClay, roll, soft } from './clay-stuff';
import { prod, spring, type Loose } from './pokes';
import type { Caster } from './shadows';

const RAD = Math.PI / 180;
const UP = new THREE.Vector3(0, 1, 0);
const [RED, YELLOW, BLUE, GREEN, PURPLE, ORANGE] = [0xd6382f, 0xfbb81f, 0x1f72d2, 0x35a04a, 0x8b3fb0, 0xf07a2b];
const [CREAM, BROWN, DARK, BEAK] = [0xfbf0d8, 0x8a5734, 0x59371f, 0xf5a81c];

// Latitude, longitude and colours of each balloon: near the drops, but to one side of them.
type Spot = [lat: number, lon: number, kind: 0 | 1 | 2];
const BALLOONS: Spot[] = [
  [46.2, -69.9, 0], [40.9, -80.6, 1], [33.3, -91, 2], [35.6, -105.9, 0], [42.2, -108.6, 1], [22.6, -101.6, 2],
  [-19.4, -47, 0], [-31.2, -62, 1], [47.9, -66.4, 2], [67.6, -46, 0], [54, -3.4, 1], [46.2, 5.2, 2], [38.7, 34.8, 0],
  [27, 28.4, 1], [-3.9, 33.2, 2], [23.6, 79.4, 0], [20.9, 96, 1], [38.4, 139.6, 2], [-31, 146.6, 0], [-38.9, 176, 1],
];
const KINDS = [[RED, YELLOW], [BLUE, CREAM], [PURPLE, ORANGE, GREEN]];
/** Over the Adirondacks, and over Anchorage. */
const EAGLES = [[45.6, -74.4], [62.6, -153]] as const;
/** Across and up the screen from its middle, from -1 to 1, and how big. The first is the moon. */
type Hook = readonly [x: number, y: number, size: number];
const HUNG: Hook[] = [
  [0.85, 0.66, 1.25], [-0.5, 0.74, 0.42], [-0.3, 0.5, 0.28], [-0.1, 0.84, 0.34], [0.14, 0.62, 0.24], [0.5, 0.86, 0.36],
  [0.64, 0.4, 0.27], [-0.64, 0.42, 0.33],
];
/** On a tall, narrow screen: fewer, all to the right of the name of the page. */
const NARROW: Hook[] = [[0.72, 0.8, 1.25], [0.06, 0.78, 0.36], [0.3, 0.9, 0.42], [0.4, 0.68, 0.34]];
/** How far back they hang, in globe radii: behind the globe, in front of the backdrop. */
const BACK = 20;

/** A fat little plane flying along +z, one unit from nose to tail or so. */
function planeModel() {
  const wing = (x: number, y: number, z: number, span: number, chord: number, color: number) => soft(block(span, 0.11, chord, 0.48).translate(x, y, z), color, 0.01);
  const fin = block(0.1, 0.42, 0.3, 0.45).translate(0, 0.3, -0.82);
  return merged([
    soft(lump(0, 0, 0, 0.27, 0.27, 0.95), YELLOW),
    soft(lump(0, 0.01, 0.84, 0.2, 0.2, 0.16), RED, 0.008),
    soft(lump(0, 0.22, 0.2, 0.17, 0.17, 0.26), 0x9fd4f2, 0.008),
    wing(0, -0.02, 0.18, 2.1, 0.46, BLUE), wing(0, 0.06, -0.82, 0.86, 0.27, BLUE), soft(fin, RED, 0.008),
  ]);
}
const propellerModel = () => merged([soft(block(0.86, 0.1, 0.05, 0.45), BROWN, 0.005), soft(lump(0, 0, 0.03, 0.08, 0.08, 0.08), CREAM, 0.004)]);

/** A bald eagle flying along +z, without its wings. */
const eagleModel = () => merged([
  soft(lump(0, 0, 0, 0.17, 0.15, 0.48), DARK),
  soft(lump(0, 0.06, 0.5, 0.125, 0.12, 0.16), CREAM, 0.006),
  soft(new THREE.ConeGeometry(0.06, 0.18, 10).rotateX(Math.PI / 2 + 0.35).translate(0, 0.02, 0.69), BEAK, 0.003),
  soft(lump(0, 0.01, -0.58, 0.2, 0.035, 0.24), CREAM, 0.006),
]);
/** Its wing on the +x side, hinged at 0, with the long feathers at the tip spread like fingers. */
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

/** A balloon with its basket, hanging from 0 up, one unit tall. */
function balloonModel(colors: number[]) {
  const gores = colors.length === 2 ? 12 : 9;
  const across = gores * 3;
  const outline = [[0.07, 0.3], [0.1, 0.32], [0.17, 0.42], [0.27, 0.55], [0.335, 0.68], [0.34, 0.79], [0.29, 0.9], [0.19, 0.975], [0.08, 1.005], [0, 1.01]];
  const lathe = new THREE.LatheGeometry(new THREE.SplineCurve(outline.map(([x, y]) => new THREE.Vector2(x!, y!))).getPoints(18), across);
  lathe.deleteAttribute('uv');
  lathe.deleteAttribute('normal');
  const skin = lathe.toNonIndexed();
  const position = skin.getAttribute('position');
  const paint = new Float32Array(position.count * 3);
  const color = new THREE.Color();
  for (let i = 0; i < position.count; i += 3) {
    // The stripe is told by the middle of each triangle, so its edges stay crisp.
    let [x, z] = [0, 0];
    for (let k = 0; k < 3; k++) { x += position.getX(i + k); z += position.getZ(i + k); }
    const gore = Math.floor(((Math.atan2(x, z) / (Math.PI * 2)) + 1) % 1 * gores);
    color.set(colors[gore % colors.length]!);
    for (let k = 0; k < 3; k++) {
      paint.set([color.r, color.g, color.b], (i + k) * 3);
      // Each strip of clay bulges a little between its neighbours.
      const [px, pz] = [position.getX(i + k), position.getZ(i + k)];
      const bulge = 1 + 0.05 * Math.abs(Math.sin(Math.atan2(px, pz) * gores / 2));
      position.setX(i + k, px * bulge);
      position.setZ(i + k, pz * bulge);
    }
  }
  skin.setAttribute('color', new THREE.BufferAttribute(paint, 3));
  const parts = [kneaded(skin, 0.004, 1.6), soft(block(0.16, 0.13, 0.16, 0.3).translate(0, 0.065, 0), BROWN, 0.004)];
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const rope = roll(0.011, 0.011, 0.22, 6);
    parts.push(soft(rope.translate(x * 0.068, 0.22, z * 0.068), DARK, 0.001));
  }
  return merged(parts);
}

/** A fat five-pointed star, one unit from its middle to a point. */
function starModel() {
  const ball = new THREE.SphereGeometry(1, 50, 24).rotateX(Math.PI / 2);
  const position = ball.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const point = (Math.cos(Math.atan2(x, y) * 5) + 1) / 2;
    const out = 0.56 + 0.44 * point ** 1.5;
    position.setXYZ(i, x * out, y * out, z * 0.34);
  }
  return soft(ball, 0xffdf85, 0.018);
}
/** A crescent rolled thick in the middle and thin at the tips. */
function moonModel() {
  const [along, around] = [44, 18];
  const points: number[] = [];
  const faces: number[] = [];
  for (let i = 0; i <= along; i++) {
    const share = i / along * 2 - 1;
    const angle = share * 1.95;
    const thick = 0.37 * Math.max(0.02, Math.cos(share * Math.PI / 2) ** 0.75);
    for (let j = 0; j < around; j++) {
      const turn = j / around * Math.PI * 2;
      const out = 0.68 + Math.cos(turn) * thick;
      points.push(Math.cos(angle) * out, Math.sin(angle) * out, Math.sin(turn) * thick * 0.8);
      if (i === along) continue;
      const next = (j + 1) % around;
      const [a, b] = [i * around, (i + 1) * around];
      faces.push(a + j, b + j, b + next, a + j, b + next, a + next);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(points.length / 3 * 2), 2));
  geometry.setIndex(faces);
  // Tipped back, its horns to the upper left.
  return soft(geometry.rotateZ(-0.5), 0xfff0c2, 0.014);
}

export interface SkyView {
  now: number;
  delta: number;
  camera: THREE.PerspectiveCamera;
  /** The place being watched, and the way the camera looks along the ground there. */
  watched: THREE.Vector3;
  ahead: THREE.Vector3;
  grown: number;
  /** Above 0 in daylight. */
  daylight: number;
  dance: THREE.Vector2;
}

export function createSky(ground: number, still: boolean) {
  const group = new THREE.Group();
  const hung = new THREE.Group();
  group.name = 'Clay things in the air';
  const painted = paintedClay();
  const mesh = (geometry: THREE.BufferGeometry, into: THREE.Object3D) => { const made = new THREE.Mesh(geometry, painted); into.add(made); return made; };

  const plane = new THREE.Group();
  mesh(planeModel(), plane);
  const propeller = mesh(propellerModel(), plane);
  propeller.position.set(0, 0.01, 1.02);
  group.add(plane);
  const flight = { at: new THREE.Vector3(), way: new THREE.Vector3(), bank: 0, far: 1, started: false };

  const [body, left, right] = [eagleModel(), wingModel(1), wingModel(-1)];
  const eagles = EAGLES.map(([lat, lon], i) => {
    const bird = new THREE.Group();
    mesh(body, bird);
    const wings = [mesh(left, bird), mesh(right, bird)];
    wings.forEach((wing, w) => wing.position.set(w ? -0.1 : 0.1, 0.04, 0.1));
    group.add(bird);
    return { bird, wings, home: new THREE.Vector3(Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.sin(lat * RAD), -Math.cos(lat * RAD) * Math.sin(lon * RAD)), round: i * 2 };
  });

  const balloons = KINDS.map((colors, kind) => {
    const spots = BALLOONS.filter(spot => spot[2] === kind);
    const made = new THREE.InstancedMesh(balloonModel(colors), painted, spots.length);
    made.frustumCulled = false;
    group.add(made);
    return { made, spots };
  });

  const star = starModel();
  const thread = new THREE.CylinderGeometry(0.014, 0.014, 1, 5).translate(0, 0.5, 0);
  const string = new THREE.MeshBasicMaterial({ color: 0xcfd6ea, transparent: true, opacity: 0.4 });
  const lights = HUNG.map((_, i) => {
    const piece = mesh(i ? star : moonModel(), hung);
    const line = new THREE.Mesh(thread, string);
    hung.add(line);
    return { piece, line };
  });

  // Everything that can be poked, where it is, how big, and when it last was.
  const things: Loose[] = [flight, ...eagles, ...BALLOONS].map(() => ({ at: new THREE.Vector3(), reach: 0, poked: -Infinity }));
  const casters: Caster[] = things.map(() => ({ up: new THREE.Vector3(0, 1, 0), wide: 0, tall: 0, lift: 0 }));

  const up = new THREE.Vector3();
  const east = new THREE.Vector3();
  const north = new THREE.Vector3();
  const side = new THREE.Vector3();
  const way = new THREE.Vector3();
  const spare = new THREE.Vector3();
  const centre = new THREE.Vector3();
  const size = new THREE.Vector3();
  const sight = new THREE.Line3();
  const basis = new THREE.Matrix4();
  const lean = new THREE.Quaternion();
  const tip = new THREE.Euler();

  /** Notes where a thing is, for pokes and for its shadow. */
  function note(index: number, at: THREE.Vector3, reach: number, wide: number, lift: number) {
    things[index]!.at.copy(at);
    things[index]!.reach = reach;
    const caster = casters[index]!;
    caster.up.copy(at).normalize();
    caster.wide = wide;
    caster.lift = lift;
  }

  return {
    group, hung, casters,
    poke: (ray: THREE.Ray, limit: number, now: number) => prod(things, ray, limit, now),
    update({ now, delta, camera, watched, ahead, grown, daylight, dance }: SkyView) {
      const big = Math.min(grown, 1.9);
      const time = still ? 0 : now / 1000;
      const squeezed = (index: number) => spring((now - things[index]!.poked) / 1000, still) + dance.x * 0.35 * Math.sin(dance.y + index);

      // The plane flies to whatever is being watched, and goes round and round behind it.
      centre.copy(watched).addScaledVector(ahead, 0.115 * big).normalize();
      const round = 0.085 * big;
      if (!flight.started) {
        flight.started = true;
        // It comes in from the left.
        side.crossVectors(ahead, watched).normalize();
        flight.at.copy(centre).addScaledVector(side, still ? -round : -0.5).normalize();
        flight.way.copy(side);
      }
      const { at, way: heading } = flight;
      const gap = at.angleTo(centre);
      const inward = spare.copy(centre).addScaledVector(at, -centre.dot(at));
      if (inward.lengthSq() > 1e-10) inward.normalize(); else inward.copy(heading);
      const beta = Math.atan2(gap - round, round * 0.5);
      side.crossVectors(at, inward);
      way.copy(inward).multiplyScalar(Math.sin(beta)).addScaledVector(side, Math.cos(beta));
      const off = Math.atan2(spare.crossVectors(heading, way).dot(at), heading.dot(way));
      const turn = still ? 0 : THREE.MathUtils.clamp(off, -1.5 * delta, 1.5 * delta);
      heading.applyAxisAngle(at, turn);
      // Faster over a long way, so nobody waits for it.
      if (!still) at.addScaledVector(heading, Math.min(0.12, Math.max(0.034 * big, gap * 0.1)) * delta).normalize();
      heading.addScaledVector(at, -heading.dot(at)).normalize();
      flight.bank += ((delta > 0 ? -turn / delta : 0) * 0.9 - flight.bank) * Math.min(1, delta * 3);
      const high = (0.05 + 0.006 * Math.sin(time * 0.8)) * big;
      let push = squeezed(0);
      let scale = 0.0165 * big;
      plane.position.copy(at).multiplyScalar(ground + high);
      side.crossVectors(at, heading);
      plane.quaternion.setFromRotationMatrix(basis.makeBasis(side, at, heading)).multiply(lean.setFromEuler(tip.set(0.03 * Math.sin(time * 1.3), 0, flight.bank)));
      plane.scale.set(scale * (1 + 0.3 * push), scale * (1 - 0.5 * push), scale * (1 + 0.3 * push));
      propeller.rotation.z = still ? 0.5 : Math.floor(time * 12) * 1.9;
      note(0, plane.position, scale * 1.1, scale * 0.8, high);

      eagles.forEach(({ bird, wings, home, round: start }, i) => {
        // Round and round, mostly gliding, with a few slow flaps now and then.
        const angle = start - time * 0.33;
        east.crossVectors(UP, home).normalize();
        north.crossVectors(home, east);
        const wide = 0.027 * big;
        up.copy(home).addScaledVector(east, Math.cos(angle) * wide).addScaledVector(north, Math.sin(angle) * wide).normalize();
        way.copy(east).multiplyScalar(Math.sin(angle)).addScaledVector(north, -Math.cos(angle)).addScaledVector(up, 0);
        way.addScaledVector(up, -way.dot(up)).normalize();
        side.crossVectors(up, way);
        const beat = (time + i * 2) % 6.5;
        const flap = !still && beat < 2.4 ? Math.sin(beat / 0.8 * Math.PI * 2) * Math.sin(beat / 2.4 * Math.PI) : 0;
        const lift = (0.062 + 0.005 * Math.sin(time * 0.5 + i)) * big;
        push = squeezed(1 + i);
        scale = 0.021 * big;
        bird.position.copy(up).multiplyScalar(ground + lift + flap * 0.0015);
        bird.quaternion.setFromRotationMatrix(basis.makeBasis(side, up, way)).multiply(lean.setFromEuler(tip.set(0, 0, 0.62)));
        bird.scale.set(scale * (1 + 0.3 * push), scale * (1 - 0.5 * push), scale * (1 + 0.3 * push));
        wings[0]!.rotation.z = 0.13 + 0.6 * flap;
        wings[1]!.rotation.z = -0.13 - 0.6 * flap;
        note(1 + i, bird.position, scale * 0.9, scale * 0.7, lift);
      });

      sight.set(camera.position, spare.copy(watched).multiplyScalar(ground));
      let index = 1 + eagles.length;
      for (const { made, spots } of balloons) {
        spots.forEach(([lat, lon], i) => {
          // Each wanders lazily about its own spot.
          const [la, lo] = [(lat + 0.5 * Math.sin(time * 0.05 + index)) * RAD, (lon + 0.8 * Math.cos(time * 0.04 + index * 2)) * RAD];
          up.set(Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo));
          const lift = (0.034 + 0.005 * Math.sin(time * 0.4 + index * 1.7)) * big;
          centre.copy(up).multiplyScalar(ground + lift + 0.02 * big);
          // Out of the way of what is being watched.
          sight.closestPointToPoint(centre, true, spare);
          const clear = THREE.MathUtils.smoothstep(spare.distanceTo(centre), 0.03 * big, 0.055 * big);
          scale = Math.max(0.00001, 0.043 * big * clear);
          push = squeezed(index);
          lean.setFromUnitVectors(UP, up).multiply(basisSpin(index, time));
          made.setMatrixAt(i, basis.compose(spare.copy(up).multiplyScalar(ground + lift), lean, size.set(scale * (1 + 0.3 * push), scale * (1 - 0.4 * push), scale * (1 + 0.3 * push))));
          note(index, centre, scale * 0.45, scale * 0.3, lift);
          index++;
        });
        made.instanceMatrix.needsUpdate = true;
      }

      // The moon and stars keep to the edges of the screen, and come out as it gets dark.
      const out = 1 - THREE.MathUtils.smoothstep(daylight, -0.22, -0.04);
      hung.visible = out > 0;
      if (!hung.visible) return;
      const fit = THREE.MathUtils.clamp(camera.aspect / 1.3, 0.62, 1);
      const hooks = camera.aspect < 0.8 ? NARROW : HUNG;
      lights.forEach(({ piece, line }, i) => {
        const hook = hooks[i];
        piece.visible = line.visible = Boolean(hook);
        if (!hook) return;
        const [x, y, own] = hook;
        spare.set(x, y, 0.5).applyMatrix4(camera.projectionMatrixInverse);
        spare.multiplyScalar(-BACK / spare.z);
        const sway = still ? 0 : Math.sin(time * 0.6 + i * 1.9);
        piece.position.copy(spare);
        piece.rotation.set(0, (i ? 0.45 : 0.1) * sway, (i ? 0.07 : 0.03) * sway + (i % 3 - 1) * 0.12);
        piece.scale.setScalar(own * fit * out * (1 + dance.x * 0.18 * Math.sin(dance.y + i)));
        // The moon hangs by its upper horn.
        line.position.copy(spare);
        if (!i) { line.position.x += 0.13 * own * fit; line.position.y += 0.6 * own * fit; }
        line.scale.set(1, 16 * out, 1);
      });
    },
  };

  /** A slow turn about its own rope, rocking a little as it goes. */
  function basisSpin(index: number, time: number) {
    return new THREE.Quaternion().setFromEuler(tip.set(0.05 * Math.sin(time * 0.5 + index), time * 0.08 + index, 0.05 * Math.cos(time * 0.43 + index)));
  }
}
