// Clay volcanoes where the real ones are. Those that are active today have lava in them, and smoke rolling off the top.
import * as THREE from 'three';
import { volcanoes, type Volcano } from '../../data/volcanoes';
import { clay, kneaded, paintedClay } from './clay-stuff';
import type { Eruption } from './eruptions';
import { prod, spring, type Loose } from './pokes';
import type { Caster } from './shadows';

const { clamp, smoothstep } = THREE.MathUtils;
/** Room for this many, and for this much smoke and lava on each that is active. */
const MOST = 110;
const PUFFS = 6;
const BLOBS = 4;
/** How wide and how tall one of the usual size is, in globe radii. */
const WIDE = 0.0215;
const TALL = 0.03;

const SHAPES = ['cone', 'snowy', 'shield'] as const;
/** How far out the side is, `up` from 0 to 1 of the way to the rim, for a base 1 across. */
const side = (up: number, shield: boolean) => shield ? 0.3 + 0.75 * (1 - up) ** 1.25 : 0.25 + 0.8 * (1 - up) ** 1.75;
const ridge = (angle: number, up: number) => Math.cos(angle * 6 + 2.2 * up) + 0.5 * Math.cos(angle * 11 - 1 + up);

function model(shape: (typeof SHAPES)[number]) {
  const shield = shape === 'shield';
  const top = shield ? 0.42 : 1;
  const points: THREE.Vector2[] = [new THREE.Vector2(1.5, -0.55), new THREE.Vector2(1.22, -0.14)];
  for (let i = 0; i <= 12; i++) points.push(new THREE.Vector2(side(i / 12, shield), i / 12 * top));
  const rim = side(1, shield);
  for (const [r, y] of [[0.88, 0.035], [0.7, 0.02], [0.58, -0.07], [0.45, -0.14], [0, -0.16]] as const) points.push(new THREE.Vector2(rim * r, top + y));
  const geometry = new THREE.LatheGeometry(points, 44);
  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  const [foot, rock, ash, snow, pit] = [0x9a6a3a, 0x9c5d3c, 0x5d4541, 0xfbf3e4, 0x3a2a2b].map(color => new THREE.Color(color)) as [THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color];
  const color = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const row = i % points.length;
    const angle = Math.atan2(x, z);
    const up = clamp(y / top, 0, 1);
    const fold = ridge(angle, up);
    const inside = row > 14;
    // Gullies down the sides, and a rim that is not quite level.
    const out = inside ? 1 : 1 + 0.085 * fold * Math.sin(Math.PI * clamp(up * 0.85 + 0.12, 0, 1));
    position.setXYZ(i, x * out, y + (row >= 13 && row < 17 ? 0.03 * Math.sin(angle * 3 + 1) : 0), z * out);
    color.copy(foot).lerp(rock, smoothstep(up, 0, 0.3)).lerp(ash, smoothstep(up, 0.45, 0.95) * 0.85).multiplyScalar(0.94 + 0.1 * fold);
    if (shape === 'snowy' && up > 0.58 - 0.12 * fold) color.copy(snow);
    if (inside) color.copy(pit);
    color.toArray(colors, i * 3);
  }
  geometry.deleteAttribute('uv');
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** A pool in the crater and three tongues running out of it, all from one lump of orange. */
function lavaModel(shield: boolean) {
  const top = shield ? 0.42 : 1;
  const rim = side(1, shield);
  const places: number[] = [];
  const faces: number[] = [];
  const strip = (rows: number, across: number, at: (row: number, share: number) => [number, number, number]) => {
    const from = places.length / 3;
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= across; c++) places.push(...at(r, c / across));
    for (let r = 0; r < rows; r++) for (let c = 0; c < across; c++) {
      const a = from + r * (across + 1) + c;
      faces.push(a, a + across + 1, a + 1, a + 1, a + across + 1, a + across + 2);
    }
  };
  strip(3, 24, (row, share) => {
    const angle = share * Math.PI * 2;
    const r = rim * 0.62 * (1 - row / 3);
    return [Math.sin(angle) * r, top - 0.06 + 0.03 * (row / 3), Math.cos(angle) * r];
  });
  for (const [angle, long, wide] of [[0.25, 0.74, 0.15], [2.1, 0.46, 0.11], [-1.55, 0.58, 0.13]] as const) {
    strip(16, 6, (row, share) => {
      const down = row / 16;
      // Over the rim, then down, with a fat round end.
      const up = 1 - down * long;
      const bend = angle + 0.16 * Math.sin(down * 5 + angle * 3);
      const fat = wide * (0.75 + 0.5 * down) * Math.sqrt(clamp((1 - down) * 7, 0.0001, 1)) / Math.max(0.3, side(up, shield));
      const a = bend + (share - 0.5) * fat;
      const proud = Math.sin(share * Math.PI) * 0.055 * Math.sqrt(clamp((1 - down) * 6, 0, 1));
      const r = (down < 0.1 ? rim * (0.6 + 4 * down) : side(up, shield) * (1 + 0.085 * ridge(a, up) * Math.sin(Math.PI * clamp(up * 0.85 + 0.12, 0, 1)))) + proud - 0.01;
      return [Math.sin(a) * r, (down < 0.1 ? 1 : up) * top + proud * 0.7 + (down < 0.1 ? 0.02 * Math.sin(down * 31) : 0), Math.cos(a) * r];
    });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(places, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

interface Standing extends Loose {
  volcano: Volcano;
  active: boolean;
  up: THREE.Vector3;
  turn: THREE.Quaternion;
  foot: number;
  size: number;
  top: number;
  slot: number;
  /** Stops whose base would stand in it. */
  crowd: number[];
}

/**
 * `place` turns a latitude and longitude into a direction, `ground` says how high the land is there, and `stops` are
 * where the drops are, which a volcano makes way for.
 */
export function createVolcanoes(place: (lat: number, lon: number) => THREE.Vector3, ground: (lat: number, lon: number) => number, stops: THREE.Vector3[], still: boolean) {
  const group = new THREE.Group();
  const painted = paintedClay(0.32, 0.1);
  const hot = clay(0xff5a14, 0.4, 0.08);
  hot.emissive.set(0xff3000);
  hot.emissiveIntensity = 0.5;
  hot.side = THREE.DoubleSide;
  const instanced = (geometry: THREE.BufferGeometry, material: THREE.Material, most: number) => {
    const mesh = new THREE.InstancedMesh(geometry, material, most);
    mesh.frustumCulled = false;
    mesh.count = 0;
    group.add(mesh);
    return mesh;
  };
  const cones = SHAPES.map(shape => instanced(model(shape), painted, MOST));
  const lavas = SHAPES.map(shape => instanced(lavaModel(shape === 'shield'), hot, MOST));
  const pebble = kneaded(new THREE.IcosahedronGeometry(1, 3), 0.07, 1.1);
  const smoke = instanced(pebble, clay(0xffffff, 0.5, 0.05, 0, 0.9), MOST * PUFFS);
  const blobs = instanced(pebble, hot, MOST * BLOBS);
  const tint = new THREE.Color();
  for (let i = 0; i < MOST * PUFFS; i++) smoke.setColorAt(i, tint.set(0x8f8688).lerp(new THREE.Color(0xd8cfca), (i * 0.618) % 1));

  const casters: Caster[] = Array.from({ length: MOST }, () => ({ up: new THREE.Vector3(0, 1, 0), wide: 0, tall: 0 }));
  let all: Standing[] = [];
  let named: { one: Standing; until: number } | null = null;
  const known = volcanoes.map(volcano => ({ volcano, active: false }));

  function arrange(eruptions: Eruption[]) {
    const list = known.map(({ volcano }) => ({ volcano, active: false }));
    for (const { name, place: where, lat, lon } of eruptions) {
      const near = list.find(({ volcano }) => Math.abs(volcano.lat - lat) < 0.3 && Math.abs(volcano.lon - lon) < 0.3);
      if (near) near.active = true;
      else if (list.length < MOST) list.push({ volcano: { name, place: where, lat, lon, height: 1800, shape: 'cone' }, active: true });
    }
    const ups = list.map(({ volcano }) => place(volcano.lat, volcano.lon).normalize());
    all = list.map(({ volcano, active }, i) => {
      const up = ups[i]!;
      // Taller for the taller ones, and smaller where they stand shoulder to shoulder.
      const room = Math.min(...ups.map((other, j) => (i === j ? 9 : up.distanceTo(other))));
      const size = (0.78 + 0.42 * Math.min(1, volcano.height / 5900)) * clamp(room / (WIDE * 1.7), 0.5, 1);
      const foot = 1 + Math.max(0, ground(volcano.lat, volcano.lon)) - 0.0012;
      const top = size * TALL * (volcano.shape === 'shield' ? 0.42 : 1);
      const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 2.4));
      return {
        volcano, active, up, turn, foot, size, top, slot: 0, poked: -Infinity,
        at: up.clone().multiplyScalar(foot + top * 0.6), reach: size * WIDE * 0.9,
        crowd: stops.flatMap((stop, n) => (stop.distanceTo(up) < 0.046 ? [n] : [])),
      };
    });
    SHAPES.forEach((shape, s) => {
      const same = all.filter(one => one.volcano.shape === shape);
      same.forEach((one, slot) => { one.slot = slot; });
      cones[s]!.count = lavas[s]!.count = same.length;
    });
    smoke.count = all.length * PUFFS;
    blobs.count = all.length * BLOBS;
  }
  arrange([]);

  const [at, size, east, north] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const matrix = new THREE.Matrix4();
  const spin = new THREE.Quaternion();
  const POLE = new THREE.Vector3(0, 1, 0);
  const gone = new THREE.Matrix4().makeScale(0, 0, 0);
  return {
    group,
    casters,
    /** Whichever are active today. */
    setEruptions: arrange,
    poke(ray: THREE.Ray, limit: number, now: number) {
      if (!prod(all, ray, limit, now)) return false;
      named = { one: all.find(one => one.poked === now)!, until: now + 4500 };
      return true;
    },
    /** The one just poked, and the top of it in the world. */
    named(now: number) {
      if (!named || now > named.until) return null;
      const { volcano, active, up, foot, top } = named.one;
      return { name: `${volcano.name}, ${volcano.place}: ${active ? 'active now' : 'sleeping'}`, top: up.clone().multiplyScalar(foot + top * 1.25), since: now - named.one.poked };
    },
    /** `taken` is how far the drop at a stop is out of the ground, from 0 to 1. */
    update(now: number, eye: THREE.Vector3, dance: THREE.Vector2, taken: (stop: number) => number) {
      const time = still ? 0 : now / 1000;
      all.forEach((one, i) => {
        const { active, up, turn, foot, top, slot, crowd, poked } = one;
        const kind = SHAPES.indexOf(one.volcano.shape);
        const room = 1 - Math.max(0, ...crowd.map(taken));
        const seen = room > 0.01 && at.copy(eye).normalize().dot(up) > -0.1;
        const caster = casters[i]!;
        caster.up = up;
        caster.wide = seen ? one.size * WIDE * 0.95 * room : 0;
        caster.tall = seen ? top * 0.9 * room : 0;
        const since = (now - poked) / 1000;
        const push = spring(since, still) + dance.x * 0.3 * Math.sin(dance.y + i);
        // An active one heaves a little as it breathes.
        const heave = active ? 0.025 * Math.sin(time * 2.1 + i) : 0;
        if (seen) {
          const wide = one.size * WIDE * room;
          matrix.compose(at.copy(up).multiplyScalar(foot), turn, size.set(wide * (1 + 0.2 * push), one.size * TALL * room * (1 + heave - 0.35 * push), wide * (1 + 0.2 * push)));
        }
        cones[kind]!.setMatrixAt(slot, seen ? matrix : gone);
        lavas[kind]!.setMatrixAt(slot, seen && active ? matrix : gone);
        east.crossVectors(POLE, up).normalize();
        north.crossVectors(up, east);
        // Poking even a sleeping one gets a puff out of it.
        const awake = active ? 1 : clamp(1 - since / 3.5, 0, 1);
        for (let p = 0; p < PUFFS; p++) {
          const share = (((time * 0.13 + p / PUFFS + i * 0.37) % 1) + 1) % 1;
          const big = seen && awake ? one.size * room * awake * 0.0088 * (0.45 + 1.25 * share) * smoothstep(share, 0, 0.1) * (1 - smoothstep(share, 0.82, 1)) : 0;
          if (!big) { smoke.setMatrixAt(i * PUFFS + p, gone); continue; }
          // Up, and then over on the wind, rolling as it goes.
          const drift = one.size * (0.006 + 0.034 * share ** 1.6);
          at.copy(up).multiplyScalar(foot + top * (1 + heave) + one.size * 0.045 * share ** 0.8)
            .addScaledVector(east, drift * 0.85 + 0.003 * Math.sin(p * 2.4 + i)).addScaledVector(north, drift * 0.35 * Math.sin(i * 1.7) + 0.003 * Math.sin(p * 4.1));
          smoke.setMatrixAt(i * PUFFS + p, matrix.compose(at, spin.setFromAxisAngle(north, -share * 2.5 - p), size.set(big, big * 0.86, big)));
        }
        // Now and then it spits, and always when poked.
        const spit = active && !still && (Math.sin(time * 0.43 + i * 2.1) > 0.45 || since < 3);
        for (let b = 0; b < BLOBS; b++) {
          const share = (((time * 0.72 + b / BLOBS + i * 0.21) % 1) + 1) % 1;
          if (!seen || !spit) { blobs.setMatrixAt(i * BLOBS + b, gone); continue; }
          const way = b * 2.4 + i + Math.floor(time * 0.72 + b / BLOBS + i * 0.21) * 1.9;
          const far = one.size * 0.017 * share;
          at.copy(up).multiplyScalar(foot + top + one.size * (0.062 * share * (1 - share) * 1.5 - 0.012 * share))
            .addScaledVector(east, Math.cos(way) * far).addScaledVector(north, Math.sin(way) * far);
          const big = one.size * room * 0.0024 * (1 - 0.5 * share);
          blobs.setMatrixAt(i * BLOBS + b, matrix.compose(at, spin.setFromAxisAngle(up, way), size.setScalar(big)));
        }
      });
      for (const mesh of [...cones, ...lavas, smoke, blobs]) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
