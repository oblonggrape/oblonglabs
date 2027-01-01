// What is left lying about after a party: little clay balls, sticks and curls that drop out of the sky and pile up.
import * as THREE from 'three';
import { clay, kneaded, roll } from './clay-stuff';

const COLORS = [0x2f8cf0, 0x55ad59, 0xfbc02d, 0xe5504a, 0xab51c6, 0xf6ead4, 0xf08a3c];
/** How many of each shape there are. */
const EACH = 110;
/** How long one takes to fall. */
const FALL = 1500;

/** A streamer wound round a finger. */
function curl() {
  const path = new THREE.CatmullRomCurve3(Array.from({ length: 15 }, (_, i) => new THREE.Vector3(Math.cos(i * 0.9) * 0.6, i * 0.2 - 1.4, Math.sin(i * 0.9) * 0.6)));
  return new THREE.TubeGeometry(path, 50, 0.24, 7);
}

export function createPile() {
  const group = new THREE.Group();
  const shapes = [kneaded(new THREE.SphereGeometry(0.85, 14, 10), 0.06, 1.2), kneaded(roll(0.42, 0.42, 2.1, 9), 0.05, 1.1), kneaded(curl(), 0.03, 1)];
  const color = new THREE.Color();
  const meshes = shapes.map((shape, s) => {
    const mesh = new THREE.InstancedMesh(shape, clay(0xffffff, 0.5, 0.05, 0, 0.9), EACH);
    for (let i = 0; i < EACH; i++) mesh.setColorAt(i, color.set(COLORS[(i * 3 + s) % COLORS.length]!));
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  });
  group.visible = false;
  // Always the same scatter: thick by the foot of the pole and thinner further out.
  const bits = Array.from({ length: EACH * shapes.length }, () => ({
    turn: Math.random() * Math.PI * 2, out: 0.02 + 0.125 * Math.random() ** 1.3, big: 0.7 + Math.random() * 0.6, high: Math.random(),
    tilt: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6)),
    spin: new THREE.Vector3().randomDirection(),
  }));
  const [east, north, at, size] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const [matrix, turned] = [new THREE.Matrix4(), new THREE.Quaternion()];
  return {
    group,
    /**
     * `since` is how many milliseconds ago the first one fell and `over` how long it takes for `amount` of them, from 0 to 1,
     * to come down round `up`. `left`, from 1 to 0, is how much of each is still there.
     */
    update(up: THREE.Vector3, ground: number, grown: number, since: number, over: number, amount: number, left: number) {
      group.visible = left > 0.01 && since > 0;
      if (!group.visible) return;
      east.crossVectors(new THREE.Vector3(0, 1, 0), up).normalize();
      north.crossVectors(up, east);
      const count = bits.length * amount;
      bits.forEach((bit, i) => {
        // The shapes take turns.
        const mesh = meshes[i % meshes.length]!;
        const fell = (since - i / count * over) / FALL;
        const shown = i < count && fell > 0;
        const down = Math.min(1, Math.max(0, fell));
        const big = shown ? 0.0042 * bit.big * grown * left * Math.min(1, fell * 6) : 0;
        // Straight down, and one small bounce.
        const bounce = fell > 1 && fell < 1.35 ? Math.sin((fell - 1) / 0.35 * Math.PI) * 0.004 : 0;
        const height = (1 - down * down) * (0.1 + 0.05 * bit.high) + bounce + 0.0032 * bit.big * (1 + (bit.out < 0.05 ? bit.high * 1.6 : 0));
        at.copy(up).addScaledVector(east, Math.cos(bit.turn) * bit.out * grown).addScaledVector(north, Math.sin(bit.turn) * bit.out * grown).normalize()
          .multiplyScalar(ground + height * grown);
        turned.setFromAxisAngle(bit.spin, (1 - down) * 9).multiply(bit.tilt);
        mesh.setMatrixAt(Math.floor(i / meshes.length), matrix.compose(at, turned, size.setScalar(Math.max(big, 1e-6))));
      });
      for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
