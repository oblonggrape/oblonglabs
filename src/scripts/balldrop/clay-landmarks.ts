// Small, handmade miniatures on the actual Earth. No images or additional downloads.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { pressed } from './party';
import { block, clay, kneaded, pyramid, roll } from './clay-stuff';
import type { Caster } from './shadows';

const UP = new THREE.Vector3(0, 1, 0);
type Part = { geometry: THREE.BufferGeometry; material: THREE.MeshStandardMaterial };
/** Where a drop shares the spot, its stop and the compass bearing the miniature steps aside to. */
type Aside = { lat: number; lon: number; bearing: number; ground: THREE.MeshStandardMaterial; island?: boolean };
// The radius of a drop's round base, from party.ts, with a little air.
const BASE = 0.0215;
// How far from the centre the miniatures stand: on the land, and on a low island in the sea.
const LAND = 1.014;
const ISLAND = 1.0055;

/** Historic miniatures are grouped in local coordinates, then pressed onto their real locations. */
export function createClayLandmarks(place: (lat: number, lon: number, radius?: number) => THREE.Vector3) {
  const group = new THREE.Group();
  group.name = 'Clay world miniatures';
  // Shade gathers round their feet, where they are pressed into the ground.
  const material = (color: number) => clay(color, 0.24, 0.2, 0.2);
  const cream = material(0xf2d6a0);
  const warm = material(0xd99447);
  const earth = material(0xb96b40);
  const pale = material(0xffe8bc);
  const iron = material(0x8a5236);
  const green = material(0x579f8a);
  const gold = material(0xf6bd43);
  const grass = clay(0x7fb52e, 0.24, 0.2);
  const sand = clay(0xd99447, 0.24, 0.2);
  const moved: { root: THREE.Group; half: number; aside: Aside; caster: Caster }[] = [];
  const casters: Caster[] = [];
  const standing: { root: THREE.Group; size: number; caster: Caster }[] = [];

  /** Stands a miniature up at a point on the globe, its front to the south, where the camera looks from. */
  function stand(root: THREE.Group, up: THREE.Vector3, height = LAND) {
    const east = new THREE.Vector3(0, 1, 0).cross(up).normalize();
    root.position.copy(up).multiplyScalar(height);
    root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(east, up, east.clone().cross(up)));
  }

  function miniature(lat: number, lon: number, height: number, build: (parts: Part[]) => void, aside?: Aside, widest = 0.044) {
    const parts: Part[] = [];
    build(parts);
    const root = new THREE.Group();
    const byMaterial = new Map<THREE.MeshStandardMaterial, THREE.BufferGeometry[]>();
    for (const { geometry, material } of parts) {
      const soft = kneaded(geometry, 0.014, 1.5);
      geometry.dispose();
      const same = byMaterial.get(material) ?? [];
      same.push(soft);
      byMaterial.set(material, same);
    }
    for (const [mat, geometries] of byMaterial) {
      root.add(new THREE.Mesh(mergeGeometries(geometries, false)!, mat));
      for (const geometry of geometries) geometry.dispose();
    }
    const bounds = new THREE.Box3().setFromObject(root);
    const tall = bounds.max.y - bounds.min.y;
    // Centre the footprint, with the underside precisely at local zero.
    const shift = new THREE.Vector3(-(bounds.min.x + bounds.max.x) / 2, -bounds.min.y, -(bounds.min.z + bounds.max.z) / 2);
    for (const child of root.children) (child as THREE.Mesh).geometry.translate(shift.x, shift.y, shift.z);
    // Wide buildings stay miniature too.
    const footprint = Math.max(bounds.max.x - bounds.min.x, bounds.max.z - bounds.min.z);
    const size = Math.min(height / tall, widest / footprint);
    stand(root, place(lat, lon).normalize());
    root.scale.setScalar(size);
    const caster: Caster = { up: root.position.clone().normalize(), wide: footprint * size * 0.72, tall: tall * size * 0.9 };
    casters.push(caster);
    standing.push({ root, size, caster });
    if (aside) {
      // Its own lump of ground, deep enough to reach the sea or a dip in the land.
      const half = footprint * size / 2 + 0.003;
      const deep = 0.018 / size;
      const wide = half / size;
      const top = 0.0012 / size;
      const lump = pressed(aside.island
        ? [[wide * 1.5, -deep], [wide * 1.36, -deep * 0.45], [wide * 1.18, -deep * 0.1], [wide * 0.96, top], [wide * 0.5, top], [0, top]]
        : [[wide * 1.14, -deep], [wide * 1.12, -deep * 0.2], [wide * 1.05, -deep * 0.02], [wide * 0.92, top], [wide * 0.5, top], [0, top]]);
      root.add(new THREE.Mesh(lump, aside.ground));
      moved.push({ root, half: half * (aside.island ? 1.25 : 1.12), aside, caster });
    }
    group.add(root);
  }

  const add = (parts: Part[], geometry: THREE.BufferGeometry, mat: THREE.MeshStandardMaterial, x = 0, y = 0, z = 0) => {
    geometry.translate(x, y, z);
    parts.push({ geometry, material: mat });
  };
  const box = (parts: Part[], mat: THREE.MeshStandardMaterial, x: number, y: number, z: number, w: number, h: number, d: number) =>
    add(parts, block(w, h, d), mat, x, y, z);
  const cylinder = (parts: Part[], mat: THREE.MeshStandardMaterial, x: number, y: number, z: number, r: number, h: number, top = r, sides = 12) =>
    add(parts, roll(r, top, h, sides), mat, x, y, z);
  const ball = (parts: Part[], mat: THREE.MeshStandardMaterial, x: number, y: number, z: number, r: number, sx = 1, sy = 1, sz = 1) => {
    const geometry = new THREE.SphereGeometry(r, 16, 11);
    geometry.scale(sx, sy, sz);
    add(parts, geometry, mat, x, y, z);
  };
  const beam = (parts: Part[], mat: THREE.MeshStandardMaterial, a: number[], b: number[], wide: number) => {
    const start = new THREE.Vector3(...a as [number, number, number]);
    const end = new THREE.Vector3(...b as [number, number, number]);
    const geometry = roll(wide, wide * 0.84, start.distanceTo(end), 9);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, end.clone().sub(start).normalize()));
    add(parts, geometry, mat, ...start.add(end).multiplyScalar(0.5).toArray() as [number, number, number]);
  };

  // Paris: four splayed legs, two broad decks, the open arch and narrow iron spire.
  miniature(48.8584, 2.2945, 0.052, parts => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      beam(parts, iron, [x * 0.43, 0.04, z * 0.43], [x * 0.2, 0.68, z * 0.2], 0.085);
      beam(parts, iron, [x * 0.2, 0.68, z * 0.2], [x * 0.07, 1.35, z * 0.07], 0.06);
      beam(parts, iron, [x * 0.28, 0.45, z * 0.28], [-x * 0.2, 0.68, z * 0.2], 0.018);
    }
    box(parts, iron, 0, 0.68, 0, 0.57, 0.07, 0.57);
    box(parts, iron, 0, 1.05, 0, 0.31, 0.055, 0.31);
    cylinder(parts, iron, 0, 1.48, 0, 0.10, 0.32, 0.025, 8);
    cylinder(parts, gold, 0, 1.71, 0, 0.016, 0.2, 0.009, 6);
  }, { lat: 48.8566, lon: 2.3522, bearing: 238, ground: grass });

  // Giza: separate triangular silhouettes of the three pyramids, in pale stone on ochre clay.
  miniature(29.9792, 31.1342, 0.034, parts => {
    for (const [x, z, radius, h] of [[-0.4, 0.1, 0.57, 0.72], [0.36, 0.08, 0.49, 0.63], [0.65, -0.48, 0.28, 0.36]]) {
      add(parts, pyramid(radius! * 0.78, h!), pale, x!, 0, z!);
    }
  }, { lat: 30.0444, lon: 31.2357, bearing: 250, ground: sand }, 0.032);

  // Rome: a chunky oval arena with stepped seats, an arcade all round and the taller wall broken on one side.
  // Small enough to stand on Italy, so its shapes are few and bold.
  miniature(42.05, 12.85, 0.02, parts => {
    const oval = 0.78;
    const ring = (outline: number[][], mat: THREE.MeshStandardMaterial) => {
      const geometry = new THREE.LatheGeometry(outline.map(([x, y]) => new THREE.Vector2(x!, y!)), 32);
      geometry.scale(1, 1, oval);
      add(parts, geometry, mat);
    };
    // The outer wall, then the seats stepping down to the sand.
    ring([[1.0, 0], [0.98, 0.5], [0.95, 0.56], [0.88, 0.56], [0.86, 0.5]], cream);
    ring([[0.87, 0.5], [0.76, 0.48], [0.74, 0.36], [0.62, 0.34], [0.60, 0.22], [0.47, 0.20], [0.45, 0.08]], warm);
    ring([[0.47, 0.09], [0, 0.09]], pale);
    for (let i = 0; i < 16; i++) {
      const angle = i / 16 * Math.PI * 2;
      const x = Math.cos(angle), z = Math.sin(angle) * oval;
      // Arches pressed into the wall as dark thumb marks.
      ball(parts, earth, x * 0.985, 0.25, z * 0.985, 0.1, 0.9, 1.5, 0.9);
      if (i < 3 || i > 12) continue;
      const next = (i + 1) / 16 * Math.PI * 2;
      beam(parts, cream, [x * 0.92, 0.5, z * 0.92], [x * 0.92, 0.84, z * 0.92], 0.075);
      if (i < 12) beam(parts, cream, [x * 0.92, 0.86, z * 0.92], [Math.cos(next) * 0.92, 0.86, Math.sin(next) * oval * 0.92], 0.085);
    }
  }, undefined, 0.023);

  // Agra: onion dome, four minarets, smaller domes and a terracotta platform.
  miniature(27.1751, 78.0421, 0.030, parts => {
    box(parts, earth, 0, 0.06, 0, 1.5, 0.12, 1.05);
    box(parts, pale, 0, 0.32, 0, 0.82, 0.42, 0.68);
    const profile = [[0, 0], [0.2, 0], [0.21, 0.1], [0.29, 0.25], [0.27, 0.36], [0.16, 0.47], [0.04, 0.57], [0, 0.6]];
    add(parts, new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x!, y!)), 16), pale, 0, 0.53, 0);
    cylinder(parts, gold, 0, 1.18, 0, 0.012, 0.15, 0.009, 6);
    for (const x of [-0.63, 0.63]) for (const z of [-0.4, 0.4]) {
      cylinder(parts, pale, x, 0.44, z, 0.055, 0.64, 0.042, 8);
      cylinder(parts, pale, x, 0.76, z, 0.079, 0.055, 0.079, 8);
      ball(parts, pale, x, 0.84, z, 0.075, 1, 1.05, 1);
    }
    for (const x of [-0.3, 0.3]) ball(parts, cream, x, 0.61, 0.12, 0.13, 1, 1.1, 1);
  });

  // A short winding section of the Great Wall, with towers and crenellations.
  miniature(40.4319, 116.5704, 0.023, parts => {
    const route = [[-0.86, -0.32], [-0.4, -0.12], [-0.04, 0.24], [0.42, 0.06], [0.84, 0.30]];
    for (let i = 1; i < route.length; i++) {
      const a = route[i - 1]!, b = route[i]!;
      const length = Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!);
      const angle = -Math.atan2(b[1]! - a[1]!, b[0]! - a[0]!);
      const wall = block(length + 0.06, 0.23, 0.15);
      wall.rotateY(angle);
      add(parts, wall, cream, (a[0]! + b[0]!) / 2, 0.115, (a[1]! + b[1]!) / 2);
      for (let k = 0; k < 5; k++) {
        const share = k / 4;
        box(parts, earth, a[0]! + (b[0]! - a[0]!) * share, 0.26, a[1]! + (b[1]! - a[1]!) * share, 0.07, 0.09, 0.16);
      }
    }
    for (const i of [0, 2, 4]) {
      const [x, z] = route[i]!;
      box(parts, warm, x!, 0.22, z!, 0.25, 0.44, 0.24);
      box(parts, earth, x!, 0.47, z!, 0.31, 0.08, 0.30);
    }
  });

  // Sydney: three pairs of overlapping, curved white sails on the warm harbour podium.
  miniature(-33.8568, 151.2153, 0.028, parts => {
    box(parts, warm, 0, 0.065, 0, 1.45, 0.13, 0.94);
    for (const [x, h, width] of [[-0.42, 0.51, 0.43], [-0.04, 0.81, 0.54], [0.37, 0.62, 0.48]]) {
      for (const z of [-0.22, 0.20]) {
        const shape = new THREE.Shape();
        shape.moveTo(-width! / 2, 0);
        shape.quadraticCurveTo(width! * 0.15, h! * 0.14, width! * 0.35, h!);
        shape.quadraticCurveTo(-width! * 0.7, h! * 0.83, -width! / 2, 0);
        const sail = new THREE.ExtrudeGeometry(shape, { depth: 0.075, bevelEnabled: true, bevelSegments: 4, steps: 1, bevelSize: 0.03, bevelThickness: 0.035, curveSegments: 10 });
        sail.rotateY(z < 0 ? -0.15 : 0.15);
        add(parts, sail, pale, x!, 0.13, z);
      }
    }
  }, { lat: -33.8688, lon: 151.2093, bearing: 95, ground: sand, island: true }, 0.035);

  // New York harbour: a green robed figure with crown and raised golden torch.
  miniature(40.6892, -74.0445, 0.031, parts => {
    box(parts, cream, 0, 0.14, 0, 0.42, 0.28, 0.38);
    cylinder(parts, green, 0, 0.60, 0, 0.19, 0.67, 0.105, 9);
    ball(parts, green, 0, 1.01, 0, 0.105, 0.85, 1.1, 0.85);
    beam(parts, green, [-0.10, 0.83, 0], [-0.30, 1.22, 0.01], 0.047);
    beam(parts, green, [0.10, 0.80, 0], [0.21, 0.62, 0.10], 0.05);
    box(parts, green, 0.19, 0.69, 0.12, 0.16, 0.21, 0.06);
    cylinder(parts, cream, -0.30, 1.26, 0.01, 0.065, 0.10, 0.075, 8);
    ball(parts, gold, -0.30, 1.38, 0.01, 0.073, 0.75, 1.5, 0.75);
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2;
      beam(parts, green, [Math.cos(a) * 0.07, 1.07, Math.sin(a) * 0.07], [Math.cos(a) * 0.17, 1.14, Math.sin(a) * 0.17], 0.015);
    }
  }, { lat: 40.758, lon: -73.9855, bearing: 125, ground: grass, island: true });

  let last = 0;
  const lean = new THREE.Quaternion();
  const side = new THREE.Vector3(0, 0, 1);
  let posed = false;
  return {
    group,
    /** What each miniature throws a shadow from. They move with `update`. */
    casters,
    /** Drops grow as you pull back, so the miniatures beside them step further aside. */
    update(grown: number) {
      if (grown === last) return;
      last = grown;
      for (const { root, half, aside, caster } of moved) {
        const up = place(aside.lat, aside.lon).normalize();
        const east = new THREE.Vector3(0, 1, 0).cross(up).normalize();
        const north = up.clone().cross(east);
        const bearing = THREE.MathUtils.degToRad(aside.bearing);
        const way = north.multiplyScalar(Math.cos(bearing)).addScaledVector(east, Math.sin(bearing));
        const angle = BASE * grown + half;
        stand(root, up.multiplyScalar(Math.cos(angle)).addScaledVector(way, Math.sin(angle)), aside.island ? ISLAND : LAND);
        caster.up.copy(root.position).normalize();
      }
    },
    /** Squashes each by how far its spot is poked in, and dances it: `dance` is how much, and where in the beat. */
    pose(poked: (up: THREE.Vector3) => number, deep: number, dance: THREE.Vector2) {
      let moving = dance.x > 0;
      standing.forEach(({ root, size, caster }, i) => {
        const push = poked(caster.up);
        if (push) moving = true;
        if (!moving && !posed) return;
        const squash = THREE.MathUtils.clamp(push, -0.6, 1.2) + dance.x * 0.32 * Math.sin(dance.y + i);
        root.scale.set(size * (1 + 0.3 * squash), size * (1 - 0.5 * squash), size * (1 + 0.3 * squash));
        const child = lean.setFromAxisAngle(side, dance.x * 0.16 * Math.sin(dance.y / 2 + i));
        for (const part of root.children) { part.quaternion.copy(child); part.position.y = -push * deep / size; }
      });
      posed = moving;
    },
  };
}
