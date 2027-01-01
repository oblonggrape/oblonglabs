// The 3D globe: NASA day and night imagery lit by the real sun, stop pins, the drop and its fireworks.
import * as THREE from 'three';
import { handmade, handmadeFragment } from './clay-handmade';
import { createClayDrop } from './clay-drops';
import { createClayLandmarks } from './clay-landmarks';
import { createHerd } from './herd';
import { createSea } from './sea';
import type { Heavens } from './heavens';
import type { Hour } from './weather';
import type { Eruption } from './eruptions';
import { createCats } from './cats';
import { createEyelids } from './eyelids';
import { createFlock } from './flock';
import { createFriends } from './friends';
import { createVolcanoes } from './volcanoes';
import { createPile } from './pile';
import { createPlanets, type Name, type PlanetView } from './planets';
import { createSky } from './sky';
import { clayey, sheet as smoothSheet } from './clay-stuff';
import { createClouds } from './clouds';
import { createPokes } from './pokes';
import { createShadows, type Caster } from './shadows';
import type { Stop } from '../../data/balldrop';
import { friends as friendList, type Act } from '../../data/calm';
import { ballOf, CONFETTI, cutter, FIREWORKS, mast, POLE, SIGN } from './party';
import { aimGround, CLAY_GROUND, clayFragment, clayVertex, createProps, groundMesh, lumpy, type ClayProps, type ClayTiles } from './clay';
import { createSpace } from './space';

const RAD = Math.PI / 180;
const { clamp, lerp } = THREE.MathUtils;
const UP = new THREE.Vector3(0, 1, 0);

/** Matches the texture wrapping of THREE.SphereGeometry, so coordinates land on the right pixels. */
export const onGlobe = (lat: number, lon: number, radius = 1) => new THREE.Vector3(
  Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.sin(lat * RAD), -Math.cos(lat * RAD) * Math.sin(lon * RAD),
).multiplyScalar(radius);

const vertexShader = `
  varying vec2 vUv; varying vec3 vWorld;
  void main() {
    vUv = uv;
    vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
  }`;

const earthShader = `
  uniform sampler2D dayMap; uniform sampler2D nightMap; uniform vec3 sun;
  varying vec2 vUv; varying vec3 vWorld;
  void main() {
    vec3 normal = normalize(vWorld);
    float height = dot(normal, sun);
    vec3 day = texture2D(dayMap, vUv).rgb * (0.3 + 0.9 * smoothstep(-0.1, 0.8, height));
    vec3 night = texture2D(nightMap, vUv).rgb * 1.25;
    vec3 color = mix(night, day, smoothstep(-0.12, 0.14, height));
    float rim = pow(1.0 - max(dot(normal, normalize(cameraPosition - vWorld)), 0.0), 3.0);
    color += vec3(0.08, 0.28, 0.75) * rim * (0.12 + 0.88 * smoothstep(-0.2, 0.35, height));
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }`;

// Glow by how closely each view ray passes the planet, so it holds up at every zoom.
const airShader = `
  uniform vec3 sun;
  varying vec3 vWorld;
  void main() {
    vec3 ray = normalize(vWorld - cameraPosition);
    vec3 closest = cameraPosition - ray * dot(cameraPosition, ray);
    float fade = clamp(1.0 - (length(closest) - 1.0) / 0.05, 0.0, 1.0);
    float lit = 0.2 + 0.8 * smoothstep(-0.3, 0.4, dot(normalize(closest), sun));
    gl_FragColor = vec4(0.25, 0.55, 1.0, fade * fade * lit * 0.8);
    #include <colorspace_fragment>
  }`;

export interface GlobeOptions {
  canvas: HTMLCanvasElement;
  base: string;
  stops: Stop[];
  onPick: (stop: Stop) => void;
  onDrag: () => void;
  /** They are off to a planet or a galaxy. */
  onVisit: () => void;
  /** One of the tiny friends was tapped. */
  onFriend: (index: number) => void;
  /** One of the cats was petted. */
  onCat: () => void;
}

/** How one stop's drop stands: how far down its ball is, from 0 to 1, whether it is already 2027 there, and whether it is out at all. */
export interface DropState { progress: number; arrived: boolean; out: boolean }

export type Look = 'real' | 'clay';

export function createGlobe({ canvas, base, stops, onPick, onDrag, onVisit, onFriend, onCat }: GlobeOptions) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x02040a);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 200);
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Imagery: a small pair first so there is something to see, then the sharp pair.
  const uniforms = {
    dayMap: { value: new THREE.Texture() }, nightMap: { value: new THREE.Texture() }, sun: { value: new THREE.Vector3(1, 0, 0) },
    shapeMap: { value: new THREE.Texture() }, mixMap: { value: new THREE.Texture() },
    handMarks: { value: new THREE.Texture() }, sheet: smoothSheet,
    seaClay: { value: new THREE.Texture() }, landClay: { value: new THREE.Texture() }, dryClay: { value: new THREE.Texture() },
    rockClay: { value: new THREE.Texture() }, snowClay: { value: new THREE.Texture() },
    coastClay: { value: new THREE.Texture() }, slateClay: { value: new THREE.Texture() }, forestClay: { value: new THREE.Texture() },
    sandClay: { value: new THREE.Texture() }, glacialClay: { value: new THREE.Texture() },
    // See `overhead` in clay.ts.
    skyA: { value: new THREE.Texture() }, skyB: { value: new THREE.Texture() }, skyBetween: { value: 0 }, gathered: { value: 0 },
    eye: { value: new THREE.Vector3(3, 0, 0) }, subject: { value: new THREE.Vector3(1, 0, 0) }, clearing: { value: new THREE.Vector2(0.1, 0.2) },
    key: { value: new THREE.Vector3(0, 0, 1) }, boil: { value: new THREE.Vector3() },
    // See `groundMesh` in clay.ts.
    facing: { value: new THREE.Matrix3() }, reach: { value: 1 },
    // See `poking` in clay.ts.
    pokes: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 1, 0, 0)) }, pokeWide: { value: 0.03 }, pokeDeep: { value: 0.008 }, dance: { value: new THREE.Vector2() },
  };
  const pokes = createPokes(uniforms, still);
  const loader = new THREE.TextureLoader();
  const load = async (width: number) => {
    const [day, night] = await Promise.all(['day', 'night'].map(name => loader.loadAsync(`${base}${name}-${width}.jpg`)));
    for (const [slot, texture] of [[uniforms.dayMap, day!], [uniforms.nightMap, night!]] as const) {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
      slot.value.dispose();
      slot.value = texture;
    }
  };
  // Phones get the middle size: the largest pair needs several hundred MB of graphics memory.
  const sharp = renderer.capabilities.maxTextureSize >= 8192 && !window.matchMedia('(pointer: coarse)').matches ? 8192 : 4096;
  const ready = load(2048);
  // The sharp pair is only worth downloading once someone looks at the real globe.
  let sharpened = false;
  const sharpen = () => {
    if (sharpened) return;
    sharpened = true;
    void ready.then(() => load(sharp));
  };

  const realEarth = new THREE.Mesh(new THREE.SphereGeometry(1, 192, 96), new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader: earthShader }));
  const air = new THREE.Mesh(new THREE.SphereGeometry(1.05, 96, 48), new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader: airShader, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  scene.add(realEarth, air);
  let clayEarth: THREE.Mesh | null = null;
  let clayLoading: Promise<void> | null = null;
  let wanted: Look = 'real';
  let look: Look = 'real';
  // How far from the centre the clay ground is under each stop.
  let feet: ClayProps['feet'] = {};
  const standing = (stop: Stop) => (look === 'clay' ? feet[stop.id] ?? 1 + CLAY_GROUND : 1);
  let bright = false;
  // How much of what is behind the globe is space, from 0 to 1, rather than a daytime sky.
  let dark = 1;

  const sky = new Float32Array(1800 * 3);
  for (let i = 0; i < sky.length; i += 3) new THREE.Vector3().randomDirection().multiplyScalar(60).toArray(sky, i);
  const skyGeometry = new THREE.BufferGeometry();
  skyGeometry.setAttribute('position', new THREE.BufferAttribute(sky, 3));
  const stars = new THREE.PointsMaterial({ color: 0x9fb4d8, size: 1.4, sizeAttenuation: false });
  const starField = new THREE.Points(skyGeometry, stars);
  scene.add(camera, starField);
  let space: ReturnType<typeof createSpace> | null = null;
  let props: THREE.Group | null = null;
  let landmarks: ReturnType<typeof createClayLandmarks> | null = null;
  let herd: ReturnType<typeof createHerd> | null = null;
  let flyers: ReturnType<typeof createSky> | null = null;
  let planets: ReturnType<typeof createPlanets> | null = null;
  let above: Heavens | null = null;
  let cover: PlanetView['cover'] = [];
  let pile: ReturnType<typeof createPile> | null = null;
  let swimmers: ReturnType<typeof createSea> | null = null;
  let clouds: ReturnType<typeof createClouds> | null = null;
  // The last few hours of real clouds, or null if they are not coming.
  let weather: Hour[] | null | undefined;
  let wandering = false;
  let volcanoes: ReturnType<typeof createVolcanoes> | null = null;
  let eruptions: Eruption[] = [];
  let friends: ReturnType<typeof createFriends> | null = null;
  // What one of them is acting out with the visitor.
  let acting: { index: number; act: Act } | null = null;
  let flock: ReturnType<typeof createFlock> | null = null;
  let eyelids: ReturnType<typeof createEyelids> | null = null;
  let cats: ReturnType<typeof createCats> | null = null;
  // Of the drops and landmarks, which move about.
  let shade: ReturnType<typeof createShadows> | null = null;
  let peaks: Caster[] = [];
  // While it is a party the globe turns by itself, and `dance` is how much everything on it dances.
  let party = false;
  let clayDrops: (THREE.Group | null)[] = [];

  const pinGeometry = new THREE.SphereGeometry(1, 16, 12);
  const clayPinGeometry = lumpy(1.25, 0.16);
  // Every stop has a mast with its ball on it; the featured one stands twice as tall.
  const pinLooks = stops.map(stop => ({
    real: new THREE.MeshBasicMaterial({ color: stop.color }),
    clay: new THREE.MeshStandardMaterial({ color: stop.color, roughness: 0.95 }),
  }));
  const pins = stops.map((_stop, index) => {
    const pin = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(pinGeometry, pinLooks[index]!.real);
    scene.add(pin);
    return pin;
  });
  const ups = stops.map(stop => onGlobe(stop.lat, stop.lon));
  const turns = ups.map(up => new THREE.Quaternion().setFromUnitVectors(UP, up));
  let states: DropState[] = stops.map(() => ({ progress: 0, arrived: false, out: true }));
  // How far each one is out of the ground, from 0 to 1.
  const risen: number[] = stops.map(() => -1);
  const steelMast = new THREE.CylinderGeometry(0.0009, 0.0016, POLE, 8).translate(0, POLE / 2, 0);
  const clayMast = mast();
  const steel = new THREE.MeshStandardMaterial({ color: 0xcfd8e8, metalness: 0.6, roughness: 0.35 });
  const rolledClay = clayey(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), 13);
  const masts = new THREE.InstancedMesh<THREE.BufferGeometry, THREE.Material>(steelMast, steel, stops.length);
  masts.frustumCulled = false;
  scene.add(masts);
  // Cut from your sheet of New Year art once it has loaded.
  let cut: ReturnType<typeof cutter> | null = null;
  let ballArt: (THREE.Sprite | null)[] = [];
  let signs: THREE.Sprite[] = [];

  const lamp = new THREE.DirectionalLight(0xffffff, 1.5);
  const glow = new THREE.AmbientLight(0xffffff, 0.6);
  scene.add(lamp, glow);

  // The ball for the featured stop.
  const rig = new THREE.Group();
  const ballMaterial = new THREE.MeshStandardMaterial({ flatShading: true, metalness: 0.45, roughness: 0.25 });
  const ball = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>(new THREE.IcosahedronGeometry(0.012, 1), ballMaterial);
  const facets = ball.geometry;
  const rolled = lumpy(0.013);
  const picture = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true }));
  picture.scale.set(0.036, 0.036, 1);
  rig.add(ball, picture);
  rig.visible = false;
  scene.add(rig);
  let rigStop: Stop | null = null;

  interface Burst { points: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>; velocity: THREE.Vector3[]; down: THREE.Vector3; age: number }
  const bursts: Burst[] = [];
  const palette = [0xfbc02d, 0xc62828, 0x1976d2, 0x388e3c, 0x7b1fa2, 0xffffff];
  // Clay fireworks are your pictures of them, popping open and sinking away.
  interface Flash { sprite: THREE.Sprite; age: number; life: number; size: number; drift: THREE.Vector3 }
  const flashes: Flash[] = [];
  /** Pops one open beside a mast, or `loose` in the air over a place with no mast. */
  function clayFirework(up: THREE.Vector3, foot: number, size: number, loose = false) {
    // Plenty for any sky, and a limit for a slow phone.
    if (flashes.length > 90) return;
    const falling = Math.random() < 0.3;
    const cells = falling ? CONFETTI : FIREWORKS;
    const sprite = new THREE.Sprite(cut!(cells[Math.floor(Math.random() * cells.length)]!));
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const above = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    // To either side of the mast, so the ball stays in the clear. A neighbour's go on the far side from the ball being
    // watched, as some neighbours stand between it and the camera.
    const watched = rigStop && ups[stops.indexOf(rigStop)]!;
    const side = watched && watched !== up ? Math.sign(up.dot(right) - watched.dot(right)) || 1 : Math.random() < 0.5 ? -1 : 1;
    const aside = loose ? 0 : side * (0.035 + Math.random() * 0.075);
    sprite.position.copy(up).multiplyScalar(foot + POLE * (loose ? 0.35 + Math.random() * 0.9 : 0.75) * size)
      .addScaledVector(right, aside * size).addScaledVector(above, (Math.random() * 0.075 - 0.01) * size);
    // Behind the ball, as seen from here, so nothing ever hides it.
    sprite.position.addScaledVector(new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 2), loose ? -0.06 * grown() : -0.045 * size);
    sprite.material.rotation = (Math.random() - 0.5) * 0.7;
    sprite.scale.setScalar(0.001);
    scene.add(sprite);
    flashes.push({ sprite, age: 0, life: falling ? 3 : 2.2, size: (0.045 + Math.random() * 0.035) * size, drift: above.multiplyScalar((falling ? -0.018 : -0.004) * size) });
  }
  function clearFlash(index: number) {
    const { sprite } = flashes[index]!;
    scene.remove(sprite);
    sprite.material.dispose();
    flashes.splice(index, 1);
  }
  function firework(at?: Stop) {
    const stop = at ?? rigStop;
    if (!stop || still) return;
    if (look === 'real' && stop !== rigStop && !party) return;
    if (look === 'clay') { if (cut) clayFirework(ups[stops.indexOf(stop)]!, standing(stop), sizeOf(stop) * (party ? 2 : stop === rigStop ? 1 : grown() > 1 ? 2 : 1.4)); return; }
    const size = sizeOf(stop);
    const normal = onGlobe(stop.lat, stop.lon);
    const origin = normal.clone().multiplyScalar(standing(stop) + POLE * (1 + Math.random() * 0.8) * size)
      .add(new THREE.Vector3().randomDirection().multiplyScalar(0.05 * size));
    const count = 160;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) origin.toArray(positions, i * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const points = new THREE.Points(geometry, new THREE.PointsMaterial({
      color: palette[Math.floor(Math.random() * palette.length)], size: 3, sizeAttenuation: false,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    const speed = 0.045 * size;
    bursts.push({ points, velocity: Array.from({ length: count }, () => new THREE.Vector3().randomDirection().multiplyScalar(speed * (0.6 + Math.random() * 0.4))), down: normal.negate(), age: 0 });
    scene.add(points);
  }

  // Camera: the point it looks at, and how far off the surface it sits.
  // `swing` is how far the camera is turned from north, in radians.
  const view = { lat: 20, lon: -40, distance: 2.4, swing: 0 };
  const goal = { lat: 20, lon: -40, distance: 2.4, swing: 0 };
  let zoom = 1;
  let free = false;
  // A trip to a planet or a galaxy and back: where to (null for the Earth), from which pose, and how much of the way is done.
  const trip = { to: null as string | null, from: new THREE.Vector3(), facing: new THREE.Quaternion(), done: 1, near: 1, spin: new THREE.Vector2(), swung: new THREE.Vector2(), held: null as string | null };
  function travel(to: string | null) {
    if (to === trip.to) return;
    trip.from.copy(camera.position);
    trip.facing.copy(camera.quaternion);
    trip.done = still ? 1 : 0;
    trip.to = to;
    if (!to) return;
    trip.held = to;
    trip.near = 1;
    trip.spin.set(0, 0);
    trip.swung.set(0, 0);
    onVisit();
  }
  let farthest = 2.4;

  const pointers = new Map<number, { x: number; y: number }>();
  let travelled = 0;
  // `render` holds it to what the look allows.
  const clampZoom = (value: number) => Math.min(60, Math.max(0.4, value));
  /** Closer or further away. Backing right off from a planet brings you home. */
  function pull(by: number) {
    if (!trip.to) { zoom = clampZoom(zoom * by); return; }
    trip.near = Math.max(0.5, trip.near * by);
    if (trip.near > 2.8) travel(null);
  }
  canvas.addEventListener('pointerdown', event => {
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 1) travelled = 0;
  });
  canvas.addEventListener('pointermove', event => {
    const last = pointers.get(event.pointerId);
    if (!last) return;
    const dx = event.clientX - last.x;
    const dy = event.clientY - last.y;
    travelled += Math.abs(dx) + Math.abs(dy);
    const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1];
    if (other) {
      const before = Math.hypot(last.x - other.x, last.y - other.y);
      const after = Math.hypot(event.clientX - other.x, event.clientY - other.y);
      if (after > 0) pull(before / after);
    } else if (travelled > 4 && trip.to) {
      // It turns under the finger.
      trip.spin.x += dx * 0.009;
      trip.spin.y = clamp(trip.spin.y + dy * 0.009, -1.1, 1.1);
    } else if (travelled > 4) {
      if (!free) { Object.assign(goal, view); free = true; onDrag(); }
      // The ground follows the finger, whichever way the camera is turned.
      const [across, along] = [Math.cos(view.swing), Math.sin(view.swing)];
      const pace = Math.min(view.distance, farthest * 1.5) * 0.09;
      goal.lon -= (dx * across - dy * along) * pace;
      goal.lat = Math.min(80, Math.max(-80, goal.lat + (dy * across + dx * along) * pace));
    }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  });
  const release = (event: PointerEvent) => {
    if (pointers.delete(event.pointerId) && event.type === 'pointerup' && travelled <= 4 && !pointers.size) pick(event);
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    pull(Math.exp(event.deltaY * 0.0012));
  }, { passive: false });

  const facing = (point: THREE.Vector3) => point.clone().normalize().dot(camera.position.clone().sub(point)) > 0;
  function project(point: THREE.Vector3) {
    const p = point.clone().project(camera);
    return { x: (p.x + 1) / 2 * canvas.clientWidth, y: (1 - p.y) / 2 * canvas.clientHeight };
  }
  function pick(event: PointerEvent) {
    const box = canvas.getBoundingClientRect();
    if (trip.to) {
      caster.setFromCamera(new THREE.Vector2((event.clientX - box.left) / width * 2 - 1, 1 - (event.clientY - box.top) / height * 2), camera);
      const found = planets?.poke(caster.ray, performance.now());
      // The Earth in the background takes you home.
      if (!found && caster.ray.intersectSphere(ground, new THREE.Vector3())) { travel(null); return; }
      const next = found ?? space?.poke(caster.ray, performance.now());
      if (next) travel(next);
      return;
    }
    let best: Stop | null = null;
    let nearest = 20;
    stops.forEach((stop, index) => {
      if (!states[index]!.out) return;
      // The ball or the foot of its mast.
      for (const point of [pins[index]!.position, ups[index]!.clone().multiplyScalar(standing(stop))]) {
        if (!facing(point)) continue;
        const at = project(point);
        const gap = Math.hypot(at.x - (event.clientX - box.left), at.y - (event.clientY - box.top));
        if (gap < nearest) { nearest = gap; best = stop; }
      }
    });
    if (look === 'clay') {
      const at = best as Stop | null;
      poke(event.clientX - box.left, event.clientY - box.top, at && ups[stops.indexOf(at)]!);
      // Poking the one you are already watching is only a poke.
      if (at === rigStop) return;
    }
    if (best && !party) onPick(best);
  }

  const caster = new THREE.Raycaster();
  const low = new THREE.Vector3();
  const high = new THREE.Vector3();
  const met = new THREE.Vector3();
  const ground = new THREE.Sphere(new THREE.Vector3(), 1 + CLAY_GROUND);
  /** Pushes in whatever clay is at a point of the screen, or at `known` if that is worked out already. */
  function poke(x: number, y: number, known: THREE.Vector3 | null) {
    const now = performance.now();
    const wide = Math.min(0.09, Math.max(0.024, view.distance * 0.045));
    if (known) { pokes.press(known, wide, now); return; }
    caster.setFromCamera(new THREE.Vector2(x / width * 2 - 1, 1 - y / height * 2), camera);
    const { ray } = caster;
    const bottom = ray.intersectSphere(ground, new THREE.Vector3());
    let limit = bottom ? bottom.distanceTo(ray.origin) + 0.02 : 1 + view.distance;
    const far = bottom ? null : planets?.poke(ray, now) ?? space?.poke(ray, now);
    if (far) { if (!party) travel(far); return; }
    if (cats?.poke(ray, limit + 0.03, now) != null) { onCat(); return; }
    const friend = friends?.poke(ray, limit + 0.03, now);
    if (friend != null) { onFriend(friend); return; }
    if (flyers?.poke(ray, limit, now) || swimmers?.poke(ray, limit, now) || clouds?.poke(ray, limit, now) || volcanoes?.poke(ray, limit + 0.05, now)) return;
    // The nearest thing standing in the way, or the ground itself.
    let up = bottom?.normalize() ?? null;
    let reach = wide;
    for (const thing of [...peaks, ...(landmarks?.casters ?? []), ...(herd?.casters ?? [])]) {
      low.copy(thing.up).multiplyScalar(ground.radius);
      high.copy(thing.up).multiplyScalar(ground.radius + thing.tall);
      if (ray.distanceSqToSegment(low, high, met) > (thing.wide * 0.75) ** 2) continue;
      const along = met.distanceTo(ray.origin);
      if (along >= limit) continue;
      limit = along;
      up = thing.up;
      reach = Math.max(wide, thing.wide * 1.2);
    }
    if (up) pokes.press(up, reach, now);
  }

  let width = 0;
  let height = 0;
  function resize(covered: number) {
    if (canvas.clientWidth !== width || canvas.clientHeight !== height) {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      const half = Math.min(20 * RAD, Math.atan(Math.tan(20 * RAD) * camera.aspect));
      farthest = 1.08 / Math.sin(half) - 1;
    }
    // Lift the globe clear of a panel that covers the bottom of the screen.
    // Open settings cover most of a phone, so stop short of pushing the drop off the top.
    camera.setViewOffset(width, height, 0, Math.min(covered, height * 0.46) / 2, width, height);
  }

  /** Moves the camera along on its trip, from the view of the Earth it has just been given. Answers how much of the way out it is. */
  function visit(delta: number) {
    if (!trip.to && trip.done >= 1) { trip.held = null; return 0; }
    trip.done = Math.min(1, trip.done + delta / 2.6);
    const share = THREE.MathUtils.smootherstep(trip.done, 0, 1);
    trip.swung.lerp(trip.to ? trip.spin : new THREE.Vector2(), still ? 1 : 1 - Math.exp(-delta * 9));
    const planet = trip.to ? planets?.spot(trip.to) : null;
    const there = planet ?? (trip.to ? space?.spot(trip.to) : null);
    if (there) {
      const half = Math.min(20 * RAD, Math.atan(Math.tan(20 * RAD) * camera.aspect));
      const across = half * (planet ? 0.56 : 0.72);
      const back = there.size * there.wide / Math.sin(across);
      const out = there.at.clone().normalize();
      const from = new THREE.Vector3();
      if (planet) {
        // With the Earth just beside it, further off: to the right of it, or above it on a tall screen.
        const reach = there.at.length();
        const beside = across / there.wide + Math.asin(1 / (reach + back * 0.9)) * 0.95 + 0.05;
        const swing = beside + Math.asin(Math.min(0.96, back * Math.sin(beside) / reach));
        const east = new THREE.Vector3().crossVectors(UP, out).normalize();
        const north = new THREE.Vector3().crossVectors(out, east);
        const [x, y] = camera.aspect < 1 ? [0.35, 0.94] : [0.9, 0.44];
        from.copy(out).multiplyScalar(Math.cos(swing)).addScaledVector(east, x * Math.sin(swing)).addScaledVector(north, y * Math.sin(swing));
      } else from.copy(out).negate();
      camera.position.copy(there.at).addScaledVector(from, back * trip.near);
      camera.up.copy(UP);
      camera.lookAt(there.at);
    }
    if (share < 1) {
      const [end, turned] = [camera.position.clone(), camera.quaternion.clone()];
      const clear = Math.min(1.8, lerp(trip.from.length(), end.length(), share));
      camera.position.lerpVectors(trip.from, end, share);
      // Round the Earth, not through it.
      if (camera.position.length() < clear) camera.position.addScaledVector(camera.up, 0.001).setLength(clear);
      camera.quaternion.slerpQuaternions(trip.facing, turned, share);
    }
    return trip.to ? share : 1 - share;
  }

  function loadClay() {
    const tileNames = ['sea', 'land', 'dry', 'rock', 'snow', 'coast', 'slate', 'forest', 'sand', 'glacial'] as const;
    clayLoading ??= Promise.all([
      Promise.all(['clay-shape.webp', 'clay-mix.webp', ...tileNames.map(name => `clay-${name}.jpg`)].map(name => loader.loadAsync(`${base}${name}`))),
      fetch(`${base}clay-props.json`).then(reply => { if (!reply.ok) throw new Error('clay'); return reply.json() as Promise<ClayProps>; }),
      loader.loadAsync(`${base}clay-trees.webp`),
      loader.loadAsync(`${base}party.webp`),
      handmade ? loader.loadAsync(`${base}clay-hand-marks.webp`) : Promise.resolve(null),
      loader.loadAsync(`${base}clay-smooth.webp`),
    ]).then(([[shape, laid, ...pictures], data, sheet, party, marks, smooth]) => {
      smooth.wrapS = smooth.wrapT = THREE.RepeatWrapping;
      smooth.anisotropy = renderer.capabilities.getMaxAnisotropy();
      smoothSheet.value = smooth;
      if (marks) {
        marks.wrapS = marks.wrapT = THREE.RepeatWrapping;
        marks.anisotropy = renderer.capabilities.getMaxAnisotropy();
        uniforms.handMarks.value = marks;
      }
      sheet.colorSpace = THREE.SRGBColorSpace;
      // Blended with their see-through surroundings, the trees keep no white or black rim.
      sheet.premultiplyAlpha = true;
      sheet.anisotropy = renderer.capabilities.getMaxAnisotropy();
      for (const texture of [shape!, laid!, ...pictures]) {
        // The maps wrap east to west; the clay tiles repeat both ways.
        texture.wrapS = THREE.RepeatWrapping;
        texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
      }
      for (const picture of pictures) {
        picture.wrapT = THREE.RepeatWrapping;
        picture.colorSpace = THREE.SRGBColorSpace;
      }
      party.colorSpace = THREE.SRGBColorSpace;
      party.anisotropy = renderer.capabilities.getMaxAnisotropy();
      cut = cutter(party);
      const add = (cell: number) => { const sprite = new THREE.Sprite(cut!(cell)); sprite.visible = false; scene.add(sprite); return sprite; };
      ballArt = stops.map((stop, index) => { const cell = ballOf(stop, index); return cell === null ? null : add(cell); });
      signs = stops.map(() => add(SIGN));
      const tiles = Object.fromEntries(tileNames.map((name, i) => [name, pictures[i]!])) as unknown as ClayTiles;
      uniforms.shapeMap.value = shape!;
      uniforms.mixMap.value = laid!;
      for (const name of tileNames) uniforms[`${name}Clay`].value = tiles[name];
      // The pins, pole and ball are rolled from the pale clay, tinted.
      for (const { clay } of pinLooks) clay.map = tiles.snow;
      feet = data.feet;

      // Phones get fewer corners.
      const geometry = window.matchMedia('(pointer: coarse)').matches ? groundMesh(280, 600) : groundMesh(450, 1000);
      clayEarth = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ uniforms, vertexShader: clayVertex, fragmentShader: handmadeFragment(clayFragment) }));
      clayEarth.frustumCulled = false;
      props = createProps(data, tiles, sheet, uniforms, onGlobe);
      landmarks = createClayLandmarks(onGlobe);
      props.add(landmarks.group);
      // They keep off the round base of every drop, 0.0215 across at full size.
      const bases = stops.map((stop, index) => ({ up: ups[index]!, round: () => 0.0215 * sizeOf(stop) }));
      herd = createHerd(onGlobe, data.pasture, bases, still);
      props.add(herd.group);
      clouds = createClouds(uniforms, still);
      props.add(clouds.group);
      if (weather) clouds.setWeather(weather); else if (weather === null) clouds.makeUp();
      // How high the clay stands at a place, read off the map of it.
      const reading = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!;
      const map = shape!.image as HTMLImageElement;
      const ground = (lat: number, lon: number) => {
        reading.drawImage(map, (lon + 180) / 360 * map.width - 2, (90 - lat) / 180 * map.height - 2, 4, 4, 0, 0, 1, 1);
        return reading.getImageData(0, 0, 1, 1).data[0]! / 255 * 0.032 - 0.006;
      };
      volcanoes = createVolcanoes(onGlobe, ground, ups, still);
      volcanoes.setEruptions(eruptions);
      props.add(volcanoes.group);
      friends = createFriends(onGlobe, ground, still);
      flock = createFlock(ground, still);
      eyelids = createEyelids(still);
      props.add(friends.group, flock.group);
      cats = createCats(onGlobe, ground, [
        ...bases.map(({ up, round }, index) => ({ up, round: () => round() * Math.max(0, risen[index]!) })),
        // They keep off whoever is hopping by, too.
        ...friendList.map(({ lat, lon }, index) => ({ up: onGlobe(lat, lon), round: () => (acting?.index === index && acting.act.show ? 0.06 : 0.012) })),
      ], still);
      props.add(cats.group);
      flyers = createSky(1 + CLAY_GROUND, still);
      planets = createPlanets(still);
      pile = createPile();
      props.add(pile.group);
      swimmers = createSea(still);
      props.add(flyers.group, swimmers.group);
      const ranges = createShadows(uniforms, data.peaks.length);
      peaks = data.peaks.map(([lat, lon, , size]) => ({ up: onGlobe(lat, lon), wide: 0.019 * size, tall: 0.024 * size }));
      peaks.forEach((peak, i) => ranges.set(i, peak));
      const woods = createShadows(uniforms, data.trees.length, { sides: 8, rings: 1, strength: 0.26 });
      data.trees.forEach(([lat, lon, , size], i) => woods.set(i, { up: onGlobe(lat, lon), wide: 0.0045 * size, tall: 0.007 * size }));
      // Each drop has its base, its pole and its ball.
      shade = createShadows(uniforms, stops.length * 3 + landmarks.casters.length + herd.casters.length + flyers.casters.length + volcanoes.casters.length + friends.casters.length + cats.casters.length + flock.casters.length);
      props.add(ranges.mesh, woods.mesh, shade.mesh);
      clayDrops = stops.map(stop => {
        const model = stop.image ? null : createClayDrop(stop.object);
        if (model) { model.visible = false; scene.add(model); }
        return model;
      });
      space = createSpace(still);
      space.group.visible = planets!.group.visible = clayEarth.visible = props.visible = false;
      camera.add(planets!.group);
      scene.add(space.group, clayEarth, props);
    }).catch(error => { clayLoading = null; throw error; });
    return clayLoading;
  }
  function apply(next: Look) {
    if (next === 'real') sharpen();
    starField.visible = next !== 'clay';
    look = next;
    const clay = look === 'clay';
    realEarth.visible = air.visible = !clay;
    if (clayEarth) clayEarth.visible = clay;
    if (props) props.visible = clay;
    if (space) space.group.visible = clay;
    if (planets) planets.group.visible = clay;
    if (!clay) bright = false;
    lamp.intensity = clay ? 2.75 : 1.5;
    glow.intensity = clay ? 1.15 : 0.6;
    ballMaterial.map = clay ? uniforms.snowClay.value : null;
    ballMaterial.needsUpdate = true;
    masts.geometry = clay ? clayMast : steelMast;
    masts.material = clay ? rolledClay : steel;
    while (flashes.length) clearFlash(0);
    pins.forEach((pin, index) => {
      pin.geometry = clay ? clayPinGeometry : pinGeometry;
      pin.material = pinLooks[index]![look];
    });
    // A hand-rolled ball in place of crystal.
    ball.geometry = clay ? rolled : facets;
    ballMaterial.flatShading = !clay;
    ballMaterial.metalness = clay ? 0 : 0.45;
    ballMaterial.roughness = clay ? 0.7 : 0.25;
    rigStop = null;
  }

  /** How big a stop's drop is drawn. They grow as you pull back, so they stay visible from far away. */
  const grown = () => Math.max(1, Math.min(view.distance, farthest * 1.3) / (look === 'clay' ? 0.8 : 0.55));
  const sizeOf = (stop: Stop) => grown() * (stop === rigStop ? 1 : 0.5);
  const matrix = new THREE.Matrix4();
  const wide = new THREE.Vector3();
  const heading = new THREE.Vector3();
  function placeDrops(delta: number) {
    const signed: THREE.Vector3[] = [];
    stops.forEach((stop, index) => {
      const up = ups[index]!;
      const pin = pins[index]!;
      const art = look === 'clay' ? ballArt[index] ?? null : null;
      const model = look === 'clay' ? clayDrops[index] ?? null : null;
      const { out } = states[index]!;
      // They sink into the clay when their time is over, and come up again before the next.
      risen[index] = risen[index]! < 0 || still || look === 'real' ? Number(out) : THREE.MathUtils.clamp(risen[index]! + (out ? 1 : -1) * delta / 1.6, 0, 1);
      const share = risen[index]!;
      const size = Math.max(1e-5, sizeOf(stop) * (share * share * (3 - 2 * share) + 0.35 * Math.sin(share * Math.PI) * share));
      const push = look === 'clay' ? pokes.at(up) : 0;
      const beat = uniforms.dance.value;
      const squash = THREE.MathUtils.clamp(push, -0.6, 1.2) + (look === 'clay' ? beat.x * 0.24 * Math.sin(beat.y + index) : 0);
      const [thick, high] = [size * (1 + 0.26 * squash), size * (1 - 0.42 * squash)];
      const foot = up.clone().multiplyScalar(standing(stop) - push * uniforms.pokeDeep.value);
      masts.setMatrixAt(index, matrix.compose(foot, turns[index]!, wide.set(thick, high, thick)));
      const { progress, arrived } = states[index]!;
      // It comes to rest on the round base, however tall it is.
      const rest = art ? 0.023 : model ? 0.0055 + 0.015 * (model.userData.half as number) : 0.016;
      const y = POLE - (POLE - rest) * progress;
      pin.position.copy(foot).addScaledVector(up, y * high);
      if (look === 'clay' && shade) {
        shade.set(index * 3, { up, wide: 0.036 * size, tall: 0.007 * size });
        shade.set(index * 3 + 1, { up, wide: 0.0048 * size, tall: y * size });
        shade.set(index * 3 + 2, { up, wide: 0.026 * size, tall: 0, lift: y * size });
      }
      pin.scale.setScalar((look === 'clay' ? 0.011 : 0.009) * size);
      pin.visible = share > 0 && !art && !model && stop !== rigStop;
      const clayDrop = clayDrops[index];
      if (clayDrop) {
        clayDrop.visible = share > 0 && Boolean(model);
        clayDrop.position.copy(pin.position);
        clayDrop.quaternion.copy(turns[index]!);
        // A slow hand-turned pose for the featured clay object, held still for reduced motion.
        const turn = !still && stop === rigStop ? Math.floor(performance.now() / 160) * 0.016 : 0;
        clayDrop.rotateY(index * 1.7 + turn);
        clayDrop.scale.set(0.015 * thick, 0.015 * high, 0.015 * thick);
      }
      heading.copy(camera.position).sub(pin.position).normalize();
      const sprite = ballArt[index];
      if (sprite) {
        sprite.visible = share > 0 && Boolean(art);
        // In front of the mast, far enough that the mast stays behind it when seen from above.
        sprite.position.copy(pin.position).addScaledVector(heading, 0.021 * size);
        sprite.scale.set(0.041 * thick, 0.041 * high, 1);
      }
      const sign = signs[index];
      if (!sign) return;
      // Neighbours share one sign.
      sign.visible = look === 'clay' && arrived && share > 0.5 && !signed.some(other => other.distanceTo(up) < 0.1 * grown());
      if (!sign.visible) return;
      signed.push(up);
      // On top of the mast, as in Times Square.
      sign.position.copy(foot).addScaledVector(up, (POLE + 0.018) * high);
      sign.scale.setScalar(0.075 * size);
    });
    masts.instanceMatrix.needsUpdate = true;
    if (look === 'clay' && landmarks && herd && flyers && volcanoes && friends && cats && flock) [...landmarks.casters, ...herd.casters, ...flyers.casters, ...volcanoes.casters, ...friends.casters, ...cats.casters, ...flock.casters].forEach((caster, i) => shade?.set(stops.length * 3 + i, caster));
  }

  let clock = performance.now();
  return {
    ready,
    firework,
    async setLook(next: Look) {
      wanted = next;
      if (next === 'clay') await loadClay();
      if (wanted === next) apply(next);
    },
    get free() { return free || Boolean(trip.to); },
    /** Whether they are at, or on the way to or from, somewhere off the Earth. */
    get away() { return Boolean(trip.to) || trip.done < 1; },
    /** Whether the backdrop is pale, so lettering over it should be dark. */
    get bright() { return bright; },
    recenter() { if (trip.to) { travel(null); return; } free = false; zoom = 1; },
    /** From 0 to 1, how close you are to a place: 1 is right over it and low down. */
    near(lat: number, lon: number) {
      const away = onGlobe(view.lat, view.lon).angleTo(onGlobe(lat, lon)) / RAD;
      return (1 - THREE.MathUtils.smoothstep(away, 1.2, 3.4)) * (1 - THREE.MathUtils.smoothstep(view.distance, 0.5, 2.2));
    },
    /** Turns the party on or off. `dancing`, from 0 to 1, is how hard everything dances. */
    setParty(on: boolean, dancing = 0) {
      // Off from America, so that the balls land with Europe in view.
      if (on && !party) goal.lon = -88;
      party = on;
      if (on) { trip.to = trip.held = null; trip.done = 1; }
      uniforms.dance.value.x = still ? 0 : dancing;
    },
    /** Clay odds and ends coming down round a place: see `createPile`. */
    litter(stop: Stop, since: number, over: number, amount: number, left: number) {
      if (look === 'clay') pile?.update(ups[stops.indexOf(stop)]!, standing(stop) + 0.0005, Math.min(1.8, grown()), since, over, amount, left);
    },
    /** How much everything dances when it isn't a party, from 0 to 1. */
    sway(amount: number) { if (!party) uniforms.dance.value.x = still ? 0 : amount; },
    /** A firework out in the open, somewhere within `spread` (in globe radii) of a place. */
    light(lat: number, lon: number, spread: number) {
      if (still || look !== 'clay' || !cut) return;
      const up = onGlobe(lat, lon);
      if (!facing(up)) return;
      // Evenly over a patch of ground that is wider than it is deep.
      const east = new THREE.Vector3().crossVectors(UP, up).normalize();
      const north = new THREE.Vector3().crossVectors(up, east);
      const [turned, out] = [Math.random() * Math.PI * 2, Math.sqrt(Math.random()) * spread];
      up.addScaledVector(east, Math.cos(turned) * out).addScaledVector(north, Math.sin(turned) * out * 0.6).normalize();
      clayFirework(up, 1 + CLAY_GROUND, grown() * (0.45 + Math.random() * 0.5), true);
    },
    /** A firework over one of `places` that is in view and not behind `cover`. */
    celebrate(cover: DOMRect, places = stops) {
      const canvasBox = canvas.getBoundingClientRect();
      const inView = places.filter(stop => {
        const up = ups[stops.indexOf(stop)]!;
        if (!facing(up)) return false;
        // Where the firework opens, not where the mast stands.
        const { x, y } = project(up.clone().multiplyScalar(standing(stop) + POLE * sizeOf(stop)));
        if (x < 20 || y < 20 || x > canvas.clientWidth - 20 || y > canvas.clientHeight - 20) return false;
        const [left, top] = [x + canvasBox.left, y + canvasBox.top];
        return left < cover.left || left > cover.right || top < cover.top || top > cover.bottom;
      });
      if (inView.length) firework(inView[Math.floor(Math.random() * inView.length)]!);
    },
    setSun(lat: number, lon: number) { uniforms.sun.value.copy(onGlobe(lat, lon)); },
    /** The satellites' last few hours of clouds, the oldest first, or null if there is no word from them. */
    setWeather(hours: Hour[] | null) {
      weather = hours;
      if (hours) clouds?.setWeather(hours); else clouds?.makeUp();
    },
    /** Where the Moon and planets are, and what on the page covers the sky, in shares of it. */
    setSky(next: Heavens, over: PlanetView['cover']) { above = next; cover = over; },
    /** Where the cats have got to. */
    cats() { return look === 'clay' ? cats?.where() ?? null : null; },
    /** The tiny friends: see friends.ts. */
    settle(index: number, asleep: boolean) { friends?.settle(index, asleep); },
    /** What one is acting out with the visitor, or null once they are done. */
    perform(index: number, act: Act | null) {
      if (acting && acting.index !== index) friends?.perform(acting.index, null);
      friends?.perform(index, act);
      acting = act && { index, act };
    },
    /** How far the visitor's eyes are closed, from 0 to 1. */
    get lids() { return look === 'clay' ? eyelids?.shut ?? 0 : 0; },
    /** Just above a friend's head on the screen, or null when it is round the back, or the clay world isn't up. */
    friendAt(index: number, up: { lat: number; lon: number }) {
      return look === 'clay' && friends && facing(onGlobe(up.lat, up.lon)) ? { ...project(friends.above(index)), asleep: friends.asleep(index) } : null;
    },
    /** Volcanoes that are active today. */
    setEruptions(next: Eruption[]) { eruptions = next; volcanoes?.setEruptions(next); },
    /** The planet, galaxy or volcano being visited or just poked: its name, and the spot on the screen just above it. */
    named() {
      const now = performance.now();
      const there = look === 'clay' && trip.to ? planets?.spot(trip.to) ?? space?.spot(trip.to) : null;
      if (there) {
        if (trip.done < 0.75) return null;
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
        return { name: trip.to!, far: above?.far[trip.to as Name], ...project(there.at.addScaledVector(up, there.size * 1.1)) };
      }
      const found = look === 'clay' && (volcanoes?.named(now) ?? planets?.named(now) ?? space?.named(now));
      return found ? { name: found.name, far: undefined, ...project(found.top) } : null;
    },
    /** Where every ball is, in the order of `stops`. */
    setDrops(next: DropState[]) { states = next; },
    /** Where to look unless the visitor has dragged away. `distance` null means the whole globe. */
    aim(stop: Pick<Stop, 'lat' | 'lon' | 'looking'>, distance: number | null) {
      if (!free) { goal.lat = stop.lat; goal.lon = stop.lon; goal.swing = (stop.looking ?? 0) * RAD; }
      goal.distance = distance ?? farthest;
    },
    /** Puts the ball `progress` of the way down the pole at `stop`. */
    drop(stop: Stop | null, progress: number) {
      rig.visible = Boolean(stop);
      if (!stop) { rigStop = null; return; }
      if (stop !== rigStop) {
        rigStop = stop;
        rig.position.copy(onGlobe(stop.lat, stop.lon, standing(stop)));
        rig.quaternion.setFromUnitVectors(UP, onGlobe(stop.lat, stop.lon));
        ballMaterial.color.set(stop.color);
        ballMaterial.emissive.set(stop.color).multiplyScalar(look === 'clay' ? 0.22 : 0.55);
        picture.visible = Boolean(stop.image);
        if (stop.image) {
          const texture = loader.load(`${base}${stop.image.replace(/^\/balldrop\//, '')}`);
          texture.colorSpace = THREE.SRGBColorSpace;
          picture.material.map?.dispose();
          picture.material.map = texture;
          picture.material.needsUpdate = true;
        }
      }
      // Where there is a picture of the ball, that is what drops.
      ball.visible = !stop.image && !(look === 'clay' && (ballArt[stops.indexOf(stop)] || clayDrops[stops.indexOf(stop)]));
      const y = POLE - (POLE - 0.016) * progress;
      ball.position.y = y;
      picture.position.y = y;
    },
    /** Nobody is waiting for a drop, so the clouds can close over the middle of the view. */
    wander(free: boolean) { wandering = free; },
    /** Where the ground at a stop is on the screen, or null when it is round the back. */
    spotAt(stop: Stop) {
      const foot = onGlobe(stop.lat, stop.lon, standing(stop));
      return facing(onGlobe(stop.lat, stop.lon)) ? project(foot) : null;
    },
    /** Where the ground at any place is on the screen, or null when it is round the back. */
    placeAt({ lat, lon }: { lat: number; lon: number }) {
      const up = onGlobe(lat, lon);
      return facing(up) ? project(up.clone().multiplyScalar(1 + (look === 'clay' ? CLAY_GROUND : 0))) : null;
    },
    /** Screen position just above the pole, or null when the stop is round the back. */
    labelAt(stop: Stop) {
      const top = signs[stops.indexOf(stop)]?.visible ? 0.044 : 0.032;
      const point = onGlobe(stop.lat, stop.lon, standing(stop) + (POLE + top) * rig.scale.y);
      return facing(onGlobe(stop.lat, stop.lon)) ? project(point) : null;
    },
    render(covered: number) {
      const now = performance.now();
      // Stop-motion: the clay world moves twelve times a second, except while being handled.
      if (look === 'clay' && !still && !pointers.size && now - clock < 1000 / 12) return;
      if (look === 'clay' && !still) uniforms.boil.value.setScalar((Math.floor(now / 250) % 3) * 0.035);
      const delta = Math.min(0.1, (now - clock) / 1000);
      clock = now;
      resize(covered);

      pokes.update(now);
      uniforms.dance.value.y = now / 1000 * Math.PI * 2 * 1.1 % (Math.PI * 400);
      if (party) {
        // Round and round, unless someone has taken hold of it.
        if (!free) { goal.lat = 33; goal.swing = 0; if (!still) goal.lon += delta * 11; }
        // Further back on a tall, narrow screen, which sees less to either side.
        goal.distance = Math.min(farthest, camera.aspect < 1 ? 1.9 : 1.2);
      }

      const ease = still ? 1 : 1 - Math.exp(-delta * (pointers.size ? 14 : 2.2));
      const turn = ((((goal.lon - view.lon) % 360) + 540) % 360) - 180;
      // Pull back while travelling a long way, so the move reads as a flight.
      const apart = onGlobe(view.lat, view.lon).angleTo(onGlobe(goal.lat, goal.lon));
      const wantedDistance = Math.min(farthest, Math.max(goal.distance, apart * 1.8));
      // Stop zooming where the surface would start to fall apart, and before the globe gets tiny.
      // The cats are worth a closer look.
      const closest = Math.min(goal.distance, look === 'clay' ? 0.3 : 0.34);
      zoom = Math.min(Math.max(zoom, closest / wantedDistance), Math.max(1, farthest * (look === 'clay' ? 5.2 : 1.3) / wantedDistance));
      const distance = wantedDistance * zoom;
      view.lat += (goal.lat - view.lat) * ease;
      view.lon += turn * ease;
      view.distance *= Math.pow(distance / view.distance, ease);
      // North stays up on the whole globe.
      const swung = goal.swing * (1 - THREE.MathUtils.smoothstep(view.distance, 0.6, 1.1));
      view.swing += (swung - view.swing) * ease;

      // Look straight down from far away, and tip towards the horizon up close so the drop shows from the side.
      const target = onGlobe(view.lat, view.lon);
      const north = new THREE.Vector3(-Math.sin(view.lat * RAD) * Math.cos(view.lon * RAD), Math.cos(view.lat * RAD), Math.sin(view.lat * RAD) * Math.sin(view.lon * RAD));
      const tilt = 1.1 * THREE.MathUtils.smoothstep(2 - view.distance, 0, 1.6);
      const ahead = north.clone().applyAxisAngle(target, -view.swing);
      camera.position.copy(target).addScaledVector(target, Math.cos(tilt) * view.distance).addScaledVector(ahead, -Math.sin(tilt) * view.distance);
      camera.up.copy(ahead);
      camera.lookAt(target.clone().multiplyScalar(1 + 0.035 * Math.sin(tilt)));
      const seen = visit(delta);
      // Nothing is that near when you are further up, and what is far off is told apart better for it.
      camera.near = clamp(view.distance * 0.1, 0.01, 0.2) * (seen ? 0.4 : 1);
      camera.updateProjectionMatrix();
      // How far back it all looks from there: the whole Earth, with the planets round it.
      const pulled = lerp(view.distance, Math.max(view.distance, farthest * 2.3), seen);
      lamp.position.copy(camera.position);
      if (look === 'clay') {
        // Studio light from above the camera's left shoulder, at the same angle to the ground at every zoom.
        const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
        uniforms.key.value.copy(target).multiplyScalar(0.85).addScaledVector(ahead, 0.55).addScaledVector(right, -0.65).normalize();
        if (seen) uniforms.key.value.lerp(new THREE.Vector3(-0.65, 0.55, 0.85).applyQuaternion(camera.quaternion).normalize(), seen).normalize();
        lamp.position.copy(uniforms.key.value).multiplyScalar(10);
        aimGround(uniforms.facing.value, uniforms.reach, camera.position);
        landmarks?.update(grown());
        landmarks?.pose(pokes.at, uniforms.pokeDeep.value, uniforms.dance.value);
        herd?.update(now, delta, grown(), pokes.at, uniforms.pokeDeep.value, uniforms.dance.value);
        clouds?.update(now, camera.position, target, uniforms.dance.value, wandering);
        cats?.update(now, delta, camera.position, grown(), uniforms.dance.value);
        friends?.update(now, delta, camera.position, grown(), uniforms.dance.value);
        if (friends && flock && eyelids) {
          const { index, act } = acting ?? { index: 0, act: null };
          const near = friendList[index]!.near;
          const counting = act?.show === 'flock';
          if (counting) { const { root, foot, size } = friends.spot(index); flock.meet(index, near, root, foot, size); }
          flock.update(counting ? act!.passed : null, Boolean(act?.numbered), delta);
          eyelids.update(act?.show === 'eyelids' ? act : null, near, camera.aspect, delta);
        }
        volcanoes?.update(now, camera.position, uniforms.dance.value, stop => Math.max(0, risen[stop]!));
        const daylight = target.dot(uniforms.sun.value);
        if (space) {
          dark = space.update(now, delta, above?.spun ?? 0, daylight, pulled, uniforms.dance.value, trip.held ? { name: trip.held, spin: trip.swung } : null);
          bright = dark < 0.5;
        }
        swimmers?.update(now, grown(), uniforms.dance.value);
        flyers?.update({ now, grown: grown(), dance: uniforms.dance.value });
      }

      rig.scale.setScalar(grown());
      if (rigStop) rig.visible = states[stops.indexOf(rigStop)]!.out;
      camera.updateMatrixWorld();
      if (look === 'clay') {
        planets?.update({
          now, camera, up: target, across: new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), distance: pulled, whole: farthest,
          dark, dance: uniforms.dance.value, sky: above, cover, held: trip.held ? { name: trip.held, spin: trip.swung } : null,
        });
      }
      placeDrops(delta);
      ball.rotation.y += delta * 0.8;

      for (let i = bursts.length - 1; i >= 0; i--) {
        const burst = bursts[i]!;
        burst.age += delta;
        const positions = burst.points.geometry.getAttribute('position') as THREE.BufferAttribute;
        burst.velocity.forEach((velocity, n) => {
          velocity.addScaledVector(burst.down, delta * 0.025).multiplyScalar(1 - delta * 0.9);
          positions.setXYZ(n, positions.getX(n) + velocity.x * delta, positions.getY(n) + velocity.y * delta, positions.getZ(n) + velocity.z * delta);
        });
        positions.needsUpdate = true;
        burst.points.material.opacity = Math.max(0, 1 - burst.age / 2.4);
        if (burst.age > 2.4) {
          scene.remove(burst.points);
          burst.points.geometry.dispose();
          burst.points.material.dispose();
          bursts.splice(i, 1);
        }
      }
      for (let i = flashes.length - 1; i >= 0; i--) {
        const flash = flashes[i]!;
        flash.age += delta;
        if (flash.age > flash.life) { clearFlash(i); continue; }
        // Pops a little past its full size, then settles.
        const open = Math.min(1, flash.age / 0.45);
        const pop = 1 + 2.4 * (open - 1) ** 3 + 1.4 * (open - 1) ** 2;
        flash.sprite.scale.setScalar(Math.max(0.001, flash.size * pop * (1 - 0.5 * THREE.MathUtils.smoothstep(flash.age, flash.life - 0.5, flash.life))));
        flash.sprite.position.addScaledVector(flash.drift, delta);
        flash.sprite.material.opacity = 1 - THREE.MathUtils.smoothstep(flash.age, flash.life - 0.5, flash.life);
        flash.sprite.material.alphaTest = 0.25 * flash.sprite.material.opacity;
      }
      const blink = look === 'clay' && eyelids && eyelids.shut > 0 ? eyelids : null;
      // With your eyes closed there is no world to draw.
      if (!blink || blink.shut < 1) renderer.render(scene, camera);
      if (blink) {
        renderer.autoClear = blink.shut === 1;
        renderer.clearDepth();
        renderer.render(blink.scene, blink.camera);
        renderer.autoClear = true;
      }
    },
  };
}
