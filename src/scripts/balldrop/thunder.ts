// Clay storms, where storms.ts says there are some: a dark cloud, rain or snow coming down out of it, and every few
// seconds a bolt of lightning. Each bolt stays a moment and is gone, and nothing flickers.
import * as THREE from 'three';
import { clay, soft } from './clay-stuff';
import { cloudShape, HIGH } from './clouds';
import { prod, spring, type Loose } from './pokes';
import type { Caster } from './shadows';
import { MOST_STORMS, type Storm } from './storms';

const { clamp, smoothstep } = THREE.MathUtils;
const RAD = Math.PI / 180;
/** How many drops or flakes fall from each at a time. */
const DROPS = 30;
/** How long a bolt is there for, in milliseconds. */
const BOLT = 620;
/** How high above the ground a drop ends up, in globe radii. */
const LOW = 0.004;

/** A flat zigzag cut out of a slab, its point at the bottom, 1 tall and hanging from 0. */
function bolt() {
  const outline = ([[0.1, 0], [-0.2, -0.47], [-0.02, -0.45], [-0.13, -1], [0.27, -0.36], [0.07, -0.38], [0.32, 0]] as const).map(([x, y]) => new THREE.Vector2(x, y));
  const slab = new THREE.ExtrudeGeometry(new THREE.Shape(outline), { depth: 0.07, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 3 });
  return soft(slab.translate(0, 0, -0.035), 0xffffff, 0.008);
}
/** A drop: round at the bottom and drawn out at the top. */
function drop() {
  const ball = new THREE.SphereGeometry(1, 10, 8);
  const at = ball.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const up = Math.max(0, at.getY(i));
    at.setXYZ(i, at.getX(i) * (1 - 0.55 * up), at.getY(i) + 1.1 * up * up, at.getZ(i) * (1 - 0.55 * up));
  }
  ball.computeVertexNormals();
  return ball;
}
/** The same number for the same drop every time, from 0 to 1. */
const chance = (n: number) => { const x = Math.sin(n * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };

export function createStorms(still: boolean) {
  const group = new THREE.Group();
  const [dark, lit] = [clay(0x77808f, 0.55), clay(0xdfe2ea, 0.55)];
  const gold = clay(0xffd23c, 0.5);
  gold.emissive.set(0xc08a08);
  const shapes = [0, 1, 2].map(cloudShape);
  const zigzag = bolt();
  const falling = { rain: new THREE.InstancedMesh(drop(), clay(0x57aaf2, 0.4), MOST_STORMS * DROPS), snow: new THREE.InstancedMesh(new THREE.SphereGeometry(0.9, 10, 8), clay(0xfdfaf3, 0.4), MOST_STORMS * DROPS) };
  for (const drops of Object.values(falling)) { drops.frustumCulled = false; drops.count = 0; group.add(drops); }

  const all = Array.from({ length: MOST_STORMS }, (_, index) => {
    const cloud = new THREE.Mesh(shapes[index % 3]!, dark);
    const bolts = [0, 1].map(() => new THREE.Mesh(zigzag, gold));
    cloud.visible = false;
    for (const one of bolts) one.visible = false;
    group.add(cloud, ...bolts);
    const caster: Caster = { up: new THREE.Vector3(0, 1, 0), wide: 0, tall: 0 };
    const loose: Loose = { at: new THREE.Vector3(), reach: 0, poked: -Infinity };
    return { index, cloud, bolts, caster, loose, storm: null as Storm | null, east: new THREE.Vector3(), south: new THREE.Vector3(), struck: -Infinity, next: 0, sides: [0, 0] };
  });
  let began = 0;

  const v = () => new THREE.Vector3();
  const [eyeWay, place, nearest, toward, side, back] = [v(), v(), v(), v(), v(), v()];
  const [top, tip, along, face, spot] = [v(), v(), v(), v(), v()];
  const sight = new THREE.Line3();
  const matrix = new THREE.Matrix4();
  const stretch = new THREE.Vector3();
  return {
    group,
    casters: all.map(({ caster }) => caster),
    setStorms(storms: Storm[]) {
      all.forEach((one, i) => {
        const storm = storms[i] ?? null;
        one.storm = storm;
        one.caster.wide = one.loose.reach = 0;
        one.cloud.visible = false;
        for (const part of one.bolts) part.visible = false;
        if (!storm) return;
        const [lat, lon] = [storm.lat * RAD, storm.lon * RAD];
        const { up } = one.caster;
        up.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon));
        one.east.set(up.z, 0, -up.x).normalize();
        one.south.crossVectors(one.east, up);
      });
      began = 0;
    },
    /** Whether a cloud would be in the way of a storm. */
    covers: (up: THREE.Vector3) => all.some(({ storm, caster }) => storm && caster.up.dot(up) > 0.992),
    /** Poking a storm brings down a bolt. */
    poke(ray: THREE.Ray, limit: number, now: number) {
      if (!prod(all.filter(({ storm }) => storm).map(({ loose }) => loose), ray, limit, now)) return false;
      const one = all.find(({ loose }) => loose.poked === now)!;
      if (one.storm!.kind === 'thunder') one.next = 0;
      return true;
    },
    /** The camera is at `eye`, looking at `subject`, and everything small has `grown` for being further off. */
    update(now: number, eye: THREE.Vector3, subject: THREE.Vector3, grown: number) {
      began ||= now;
      // They are rolled out when they come in.
      const arrived = still ? 1 : smoothstep(now - began, 0, 2500);
      const time = still ? 0 : now / 1000;
      const big = Math.min(2, grown);
      eyeWay.copy(eye).normalize();
      sight.set(eye, subject);
      const counts = { rain: 0, snow: 0 };
      for (const one of all) {
        const { storm, cloud, bolts, caster, loose, east, south, index } = one;
        if (!storm) continue;
        const { up } = caster;
        cloud.visible = eyeWay.dot(up) > -0.1;
        if (!cloud.visible) { caster.wide = 0; for (const part of bolts) part.visible = false; continue; }
        const wide = (3.6 + 3 * storm.strength) * RAD * arrived;
        place.copy(up).multiplyScalar(1 + HIGH + (still ? 0 : 0.003 * Math.sin(time * 0.7 + index * 2)));
        // Whatever comes down does so on the side you are looking from, or the cloud would hide it.
        toward.copy(eye).sub(place).addScaledVector(south, 0.25);
        toward.addScaledVector(up, -toward.dot(up)).normalize();
        side.crossVectors(up, toward);
        // If it would hide what you came to see, it all hangs back a little behind that.
        sight.closestPointToPoint(place, true, nearest);
        const clear = smoothstep(nearest.distanceTo(place), wide * 0.35, wide * 0.75);
        back.copy(toward).multiplyScalar(-0.62 * wide * (1 - clear));
        place.add(back).addScaledVector(up, 0.012 * (1 - clear));
        const whole = Math.max(0.0001, wide * (0.72 + 0.28 * clear));
        const push = spring((now - loose.poked) / 1000, still);
        cloud.position.copy(place);
        cloud.quaternion.setFromRotationMatrix(matrix.makeBasis(east, up, south));
        cloud.scale.set(whole * (1 + 0.2 * push), whole * 0.92 * (1 - 0.4 * push), whole * (1 + 0.2 * push));
        loose.at.copy(place).addScaledVector(up, whole * 0.17);
        loose.reach = whole * 0.42;
        caster.wide = whole * 0.42;
        caster.tall = HIGH * 0.5;

        const drops = falling[storm.kind === 'snow' ? 'snow' : 'rain'];
        const kind = storm.kind === 'snow' ? 'snow' : 'rain';
        const many = Math.round(DROPS * clamp(0.45 + 0.6 * storm.strength, 0, 1));
        for (let i = 0; i < many; i++) {
          const n = index * 97 + i;
          const share = ((time * (kind === 'snow' ? 0.28 : 0.85) * (0.85 + 0.3 * chance(n + 0.3)) + chance(n)) % 1 + 1) % 1;
          const [angle, out] = [chance(n + 0.6) * Math.PI * 2, Math.sqrt(chance(n + 0.9)) * wide * 0.46];
          const drift = kind === 'snow' ? 0.005 * Math.sin(time * 1.6 + n) : 0;
          spot.copy(up).multiplyScalar(1 + LOW + (HIGH - LOW) * (1 - share)).addScaledVector(east, Math.cos(angle) * out + drift).addScaledVector(south, Math.sin(angle) * out).addScaledVector(toward, wide * (0.1 + 0.1 * share)).add(back);
          const size = 0.0023 * big * arrived * smoothstep(share, 0, 0.12) * (1 - smoothstep(share, 0.93, 1)) * (0.8 + 0.5 * chance(n + 0.2));
          matrix.makeBasis(east, up, south).scale(stretch.setScalar(Math.max(size, 1e-6))).setPosition(spot);
          drops.setMatrixAt(counts[kind]++, matrix);
        }

        if (storm.kind !== 'thunder') continue;
        if (now > one.next) {
          one.struck = now;
          // Where nothing may move, the bolt stays where it came down.
          one.next = still ? Infinity : now + (2800 + Math.random() * 6000) / (0.5 + storm.strength);
          one.sides = [Math.random() - 0.5, Math.random() - 0.5];
        }
        const since = still ? BOLT * 0.3 : now - one.struck;
        cloud.material = !still && since < 170 ? lit : dark;
        bolts.forEach((part, i) => {
          // The second one only comes down out of the fiercest, a moment later.
          const into = (since - i * 130) / BOLT;
          part.visible = into >= 0 && into < 1 && (!i || storm.strength > 0.7) && arrived > 0.5;
          if (!part.visible) return;
          const across = (one.sides[i]! * 0.7 + (i ? 0.22 : -0.1)) * wide;
          top.copy(place).addScaledVector(up, 0.06 * wide).addScaledVector(toward, wide * 0.24).addScaledVector(side, across);
          tip.copy(up).multiplyScalar(1 + LOW).add(back).addScaledVector(toward, wide * 0.44).addScaledVector(side, across * 1.15);
          along.copy(top).sub(tip);
          const length = along.length();
          along.normalize();
          face.copy(eye).sub(top);
          face.addScaledVector(along, -face.dot(along)).normalize();
          // Thicker from far off, and it shrivels away at the end.
          const thick = length * (0.75 + 0.35 * big) * (1 - smoothstep(into, 0.72, 1));
          part.position.copy(top);
          part.quaternion.setFromRotationMatrix(matrix.makeBasis(spot.crossVectors(along, face), along, face));
          part.scale.set(thick, length * smoothstep(into, -0.2, 0.02), thick);
        });
      }
      for (const kind of ['rain', 'snow'] as const) { falling[kind].count = counts[kind]; falling[kind].instanceMatrix.needsUpdate = true; }
    },
  };
}
