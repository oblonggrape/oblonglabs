// Fat clay clouds floating over the sea, each throwing its shadow on the ground below. Every one has a stretch of
// ocean of its own, clear of the drops, and shrinks away if it would come between you and the one you are watching.
import * as THREE from 'three';
import { common } from './clay';
import { clay } from './clay-stuff';
import { spring } from './pokes';

const RAD = Math.PI / 180;

/** Where a cloud starts, how many degrees of longitude it drifts (west is negative), how wide it is in degrees, and which shape. */
type Route = [lat: number, lon: number, drift: number, width: number, shape: 0 | 1 | 2];

// Westward in the tropics and eastward nearer the poles, as the winds blow.
const ROUTES: Route[] = [
  [29, -66, 14, 8, 0], [44, -41, 14, 8, 1], [15, -34, -10, 7.5, 2], [-28, -22, 16, 9.5, 0],
  [35, -154, 16, 9, 2], [12, -118, -14, 8, 1], [-30, -112, 17, 10, 0], [-6, -112, -14, 7.5, 1],
  [22, 172, -13, 9, 0], [40, 168, 17, 8.5, 1], [-22, 74, 14, 9.5, 2], [2, 66, -9, 7, 1],
  [-41, 88, 17, 9, 0], [-46, -20, 18, 8.5, 1],
];

/** Degrees a second, along the ground. Slow enough to notice only when you look at it. */
const SPEED = 0.28;
/** The clouds are moved by hand six times a second, which is every other picture of the clay world. */
const BEAT = 1 / 6;
/** How far off the ground they float, in globe radii. */
const HIGH = 0.05;

/** Where a cloud is at a moment, and how much of it has been modelled, from 0 to 1. The same moment always gives the same answer. */
function cloudPose(index: number, seconds: number) {
  const [lat, lon, drift] = ROUTES[index]!;
  const lasts = Math.abs(drift) * Math.cos(lat * RAD) / SPEED;
  const share = (((seconds / lasts + index * 0.382) % 1) + 1) % 1;
  // Rolled out of nothing at one end, and pinched away at the other.
  const size = THREE.MathUtils.smoothstep(share, 0, 0.06) * (1 - THREE.MathUtils.smoothstep(share, 0.94, 1));
  return { lat, lon: lon + drift * share, size };
}

// The balls of clay each cloud is pinched together from, about one unit across: x, y, z, radius.
type Lump = [number, number, number, number];
const SHAPES: Lump[][] = [
  [[-0.37, 0.09, 0.02, 0.12], [-0.2, 0.18, -0.02, 0.16], [0.03, 0.27, 0.0, 0.2], [0.24, 0.18, -0.02, 0.15], [0.41, 0.09, 0.03, 0.11], [-0.09, 0.11, 0.18, 0.13], [0.14, 0.12, 0.19, 0.13], [0.3, 0.08, 0.14, 0.1], [0.08, 0.12, -0.2, 0.14], [-0.22, 0.09, -0.17, 0.11], [-0.27, 0.08, 0.14, 0.1]],
  [[-0.26, 0.21, 0.0, 0.16], [-0.04, 0.17, -0.03, 0.15], [0.18, 0.25, 0.0, 0.18], [0.38, 0.12, 0.02, 0.12], [-0.42, 0.09, 0.0, 0.11], [-0.18, 0.1, 0.16, 0.12], [0.05, 0.1, 0.18, 0.12], [0.26, 0.11, 0.17, 0.12], [0.12, 0.1, -0.19, 0.13], [-0.16, 0.09, -0.17, 0.12], [0.33, 0.08, -0.13, 0.1]],
  [[-0.22, 0.15, -0.03, 0.15], [0.03, 0.24, 0.02, 0.19], [0.25, 0.14, -0.04, 0.14], [-0.08, 0.11, -0.2, 0.13], [-0.1, 0.1, 0.2, 0.13], [0.15, 0.11, 0.18, 0.12], [0.4, 0.07, 0.05, 0.09], [-0.39, 0.08, 0.04, 0.11], [0.16, 0.09, -0.18, 0.12], [-0.27, 0.08, 0.15, 0.09]],
];

/** One lump out of many: the balls run into each other as if smeared together with a thumb. */
function lumpOf(balls: Lump[]) {
  const k = 0.03;
  const outside = (x: number, y: number, z: number) => {
    let sum = 0;
    for (const [a, b, c, r] of balls) sum += Math.exp(-(Math.hypot(x - a, y - b, z - c) - r) / k);
    return -k * Math.log(sum);
  };
  const geometry = new THREE.SphereGeometry(1, 96, 60);
  geometry.deleteAttribute('uv');
  const position = geometry.getAttribute('position');
  const way = new THREE.Vector3();
  const at = new THREE.Vector3();
  const reach = new Float32Array(48);
  const [across, down] = [97, 61];
  let fars = new Float32Array(position.count);
  for (let i = 0; i < position.count; i++) {
    way.fromBufferAttribute(position, i).multiply(at.set(1, 0.6, 0.7)).normalize();
    // In from the outside until it touches clay.
    let far = 1;
    for (let step = 0; step < 60; step++) {
      const gap = outside(way.x * far, 0.1 + way.y * far, way.z * far);
      if (gap < 0.0008 || far < 0.02) break;
      far -= gap * 0.8;
    }
    fars[i] = far;
  }
  // Rubbed over with a wet finger, so no crease is left where one ball hides behind another.
  for (let pass = 0; pass < 5; pass++) {
    const rubbed = new Float32Array(fars.length);
    for (let row = 0; row < down; row++) for (let i = 0; i < across; i++) {
      const spot = (r: number, c: number) => fars[THREE.MathUtils.clamp(r, 0, down - 1) * across + (c + across - 1) % (across - 1)]!;
      rubbed[row * across + i] = (spot(row, i) * 2 + spot(row, i - 1) + spot(row, i + 1) + spot(row - 1, i) + spot(row + 1, i)) / 6;
    }
    // All the corners at the very top are one point, and so are those at the bottom.
    for (const row of [0, down - 1]) rubbed.fill(rubbed.subarray(row * across, (row + 1) * across).reduce((sum, far) => sum + far) / across, row * across, (row + 1) * across);
    fars = rubbed;
  }
  for (let i = 0; i < position.count; i++) {
    way.fromBufferAttribute(position, i).multiply(at.set(1, 0.6, 0.7)).normalize();
    at.copy(way).multiplyScalar(fars[i]!);
    at.y += 0.1;
    // Patted nearly flat underneath.
    if (at.y < 0.05) at.y = 0.05 + (at.y - 0.05) * 0.3;
    // Pressed here and there with a thumb.
    at.addScaledVector(way, -0.026 * Math.max(0, Math.sin(at.x * 13 + at.z * 9 + 0.6) * Math.sin(at.y * 15 - at.z * 11 + at.x * 4)));
    position.setXYZ(i, at.x, at.y, at.z);
    const slot = Math.floor(((Math.atan2(at.z, at.x) / (Math.PI * 2)) + 1) % 1 * reach.length);
    reach[slot] = Math.max(reach[slot]!, Math.hypot(at.x, at.z));
  }
  geometry.computeVertexNormals();
  // The seam and the poles share corners in space but not in the list, so their shading is averaged by hand.
  const normal = geometry.getAttribute('normal');
  for (let row = 0; row < down; row++) {
    const [a, b] = [row * across, row * across + 96];
    way.fromBufferAttribute(normal, a).add(at.fromBufferAttribute(normal, b)).normalize();
    normal.setXYZ(a, way.x, way.y, way.z);
    normal.setXYZ(b, way.x, way.y, way.z);
  }
  for (const row of [0, down - 1]) {
    way.set(0, 0, 0);
    for (let i = 0; i < across; i++) way.add(at.fromBufferAttribute(normal, (row ? row - 1 : 1) * across + i));
    way.normalize();
    for (let i = 0; i < across; i++) normal.setXYZ(row * across + i, way.x, way.y, way.z);
  }
  return { geometry, shade: footprint(reach) };
}

/** The patch of shadow under a cloud. `edge` is 0 in its middle and 1 at the rim. */
function footprint(reach: Float32Array) {
  const around = reach.length;
  const rings = 6;
  const points = [0, 0, 0];
  const edges = [0];
  const faces: number[] = [];
  for (let r = 1; r <= rings; r++) for (let i = 0; i < around; i++) {
    const angle = (i + 0.5) / around * Math.PI * 2;
    const mean = (reach[(i + around - 1) % around]! + reach[i]! * 2 + reach[(i + 1) % around]!) / 4;
    const out = mean * 1.18 * r / rings;
    points.push(Math.cos(angle) * out, 0, Math.sin(angle) * out);
    edges.push(r / rings);
    const next = (i + 1) % around;
    if (r === 1) { faces.push(0, 1 + next, 1 + i); continue; }
    const inner = 1 + (r - 2) * around;
    const outer = inner + around;
    faces.push(inner + i, outer + next, outer + i, inner + i, inner + next, outer + next);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('edge', new THREE.Float32BufferAttribute(edges, 1));
  geometry.setIndex(faces);
  return geometry;
}

const shadowVertex = `
  uniform sampler2D shapeMap; uniform vec3 key;
  attribute float edge;
  varying float vEdge; varying float vWhole;
  ${common}
  void main() {
    vec3 dir = normalize((instanceMatrix * vec4(position, 1.0)).xyz);
    // Thrown away from the light, and laid over the swells of the sea.
    float high = max(dot(key, dir), 0.35);
    dir = normalize(dir - (key - dir * dot(key, dir)) / high * ${HIGH} * 0.8);
    float ground = textureLod(shapeMap, uvOf(dir), 1.6).r * SPAN + LOW;
    vec4 at = viewMatrix * modelMatrix * vec4(dir * (1.0 + ground), 1.0);
    at.xyz *= 1.0 - 0.003 / length(at.xyz);
    vEdge = edge;
    // Fainter under one that is being pinched away.
    vWhole = smoothstep(0.02, 0.1, length(instanceMatrix[0].xyz));
    gl_Position = projectionMatrix * at;
  }`;

const shadowFragment = `
  varying float vEdge; varying float vWhole;
  void main() {
    gl_FragColor = vec4(0.012, 0.03, 0.12, 0.42 * vWhole * (1.0 - smoothstep(0.45, 1.0, vEdge)));
    #include <colorspace_fragment>
  }`;

interface Shared { shapeMap: { value: THREE.Texture }; key: { value: THREE.Vector3 } }

/** `still` is for visitors who ask for less motion: the clouds are there but never move. */
export function createClouds(shared: Shared, still: boolean) {
  const group = new THREE.Group();
  const white = clay(0xf4efe6, 0.5, 0.016, 0.2, 0.3);
  const shade = new THREE.ShaderMaterial({
    uniforms: { shapeMap: shared.shapeMap, key: shared.key },
    vertexShader: shadowVertex, fragmentShader: shadowFragment, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  const kinds = SHAPES.map((balls, shape) => {
    const { geometry, shade: under } = lumpOf(balls);
    const routes = ROUTES.flatMap((route, index) => (route[4] === shape ? [index] : []));
    const clouds = new THREE.InstancedMesh(geometry, white, routes.length);
    const shadows = new THREE.InstancedMesh(under, shade, routes.length);
    // One set of places for both.
    shadows.instanceMatrix = clouds.instanceMatrix;
    clouds.frustumCulled = shadows.frustumCulled = false;
    // Before the pictures of balls and fireworks, which are see-through too.
    shadows.renderOrder = -0.5;
    group.add(clouds, shadows);
    return { routes, clouds };
  });

  const up = new THREE.Vector3();
  const east = new THREE.Vector3();
  const south = new THREE.Vector3();
  const place = new THREE.Vector3();
  const nearest = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const stretch = new THREE.Vector3();
  const sight = new THREE.Line3();
  // Where each is now, how big, and when it was last poked.
  const spots = ROUTES.map(() => ({ at: new THREE.Vector3(), whole: 0, poked: -Infinity }));
  return {
    group,
    /** Pokes the nearest cloud on the line of sight, if one is closer than `limit`. */
    poke(ray: THREE.Ray, limit: number, now: number) {
      let hit: (typeof spots)[number] | null = null;
      for (const spot of spots) {
        const along = place.copy(spot.at).sub(ray.origin).dot(ray.direction);
        if (along <= 0 || along >= limit || ray.distanceToPoint(spot.at) > spot.whole * 0.42) continue;
        limit = along;
        hit = spot;
      }
      if (hit) hit.poked = now;
      return Boolean(hit);
    },
    /** Call before each picture. `now` is in milliseconds; the camera is at `eye`, looking at `subject`. */
    update(now: number, eye: THREE.Vector3, subject: THREE.Vector3, dance: THREE.Vector2) {
      // Held between beats, even while the globe is being dragged and drawn at full speed.
      const beat = still ? 0 : Math.floor(now / 1000 / BEAT);
      sight.set(eye, subject);
      for (const { routes, clouds } of kinds) {
        routes.forEach((index, i) => {
          const [, , , width] = ROUTES[index]!;
          const { lat, lon, size } = still ? { lat: ROUTES[index]![0], lon: ROUTES[index]![1] + ROUTES[index]![2] / 2, size: 1 } : cloudPose(index, beat * BEAT);
          up.set(Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.sin(lat * RAD), -Math.cos(lat * RAD) * Math.sin(lon * RAD));
          east.set(up.z, 0, -up.x).normalize();
          south.crossVectors(east, up);
          const wide = width * RAD;
          // Bobbing a little as it goes.
          place.copy(up).multiplyScalar(1 + HIGH + (still ? 0 : 0.004 * Math.sin(beat * BEAT * 0.7 + index * 2)));
          // Out of the way of the camera, and of what it is looking at.
          sight.closestPointToPoint(place, true, nearest);
          const clear = THREE.MathUtils.smoothstep(nearest.distanceTo(place), wide * 0.8, wide * 1.5);
          const whole = Math.max(0.0001, wide * size * clear);
          // Squeezed a hair differently every half second, as clay is each time it is picked up.
          const squeeze = still ? 0 : (((Math.floor(beat / 3) + index) % 3) - 1) * 0.012;
          const spot = spots[index]!;
          const push = spring((now - spot.poked) / 1000, still) + dance.x * 0.35 * Math.sin(dance.y + index);
          spot.at.copy(place).addScaledVector(up, whole * 0.17);
          spot.whole = whole;
          const spread = whole * (1 + 0.25 * push);
          matrix.makeBasis(east, up, south).scale(stretch.set(spread * (1 + squeeze), whole * (1 - squeeze) * (1 - 0.5 * push), spread)).setPosition(place);
          clouds.setMatrixAt(i, matrix);
        });
        clouds.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
