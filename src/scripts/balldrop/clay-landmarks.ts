// Small, handmade miniatures on the actual Earth. No images or additional downloads.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const UP = new THREE.Vector3(0, 1, 0);
type Part = { geometry: THREE.BufferGeometry; material: THREE.MeshStandardMaterial };

/** Historic miniatures are grouped in local coordinates, then pressed onto their real locations. */
export function createClayLandmarks(place: (lat: number, lon: number, radius?: number) => THREE.Vector3) {
  const group = new THREE.Group();
  group.name = 'Clay world miniatures';
  const material = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.96, metalness: 0 });
  const cream = material(0xf2d6a0);
  const warm = material(0xd99447);
  const earth = material(0xb96b40);
  const pale = material(0xffe8bc);
  const iron = material(0xb67547);
  const green = material(0x579f8a);
  const gold = material(0xf6bd43);
  const clayPad = material(0x856444);
  const models: { root: THREE.Group; size: number }[] = [];

  function miniature(lat: number, lon: number, height: number, build: (parts: Part[]) => void) {
    const parts: Part[] = [];
    build(parts);
    const root = new THREE.Group();
    const byMaterial = new Map<THREE.MeshStandardMaterial, THREE.BufferGeometry[]>();
    for (const { geometry, material } of parts) {
      // Soft tool marks in the form itself, shared at coincident vertices so there are no cracks.
      const positions = geometry.getAttribute('position');
      for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
        const press = Math.sin(x * 11 + y * 7) * Math.sin(z * 13 - y * 5) * 0.006;
        positions.setXYZ(i, x + press, y + press * Math.min(1, Math.max(0, y) * 7), z + press * 0.7);
      }
      geometry.computeVertexNormals();
      // Primitive geometries contain different optional attributes; only positions and normals are needed.
      geometry.deleteAttribute('uv');
      const same = byMaterial.get(material) ?? [];
      same.push(geometry);
      byMaterial.set(material, same);
    }
    for (const [mat, geometries] of byMaterial) {
      // All inputs are expanded first so cylinders, boxes and sculpted shapes batch together.
      const expanded = geometries.map(g => g.index ? g.toNonIndexed() : g);
      const merged = mergeGeometries(expanded, false)!;
      root.add(new THREE.Mesh(merged, mat));
      for (const geometry of new Set([...geometries, ...expanded])) geometry.dispose();
    }
    const bounds = new THREE.Box3().setFromObject(root);
    const tall = bounds.max.y - bounds.min.y;
    // Centre the footprint, with the underside precisely at local zero.
    const shift = new THREE.Vector3(-(bounds.min.x + bounds.max.x) / 2, -bounds.min.y, -(bounds.min.z + bounds.max.z) / 2);
    for (const child of root.children) (child as THREE.Mesh).geometry.translate(shift.x, shift.y, shift.z);
    // Wide buildings stay miniature too; a stadium must not span the Italian peninsula.
    const footprint = Math.max(bounds.max.x - bounds.min.x, bounds.max.z - bounds.min.z);
    const size = Math.min(height / tall, 0.044 / footprint);
    root.position.copy(place(lat, lon, 1.014));
    root.quaternion.setFromUnitVectors(UP, place(lat, lon, 1).normalize());
    root.scale.setScalar(size);
    models.push({ root, size });
    group.add(root);
  }

  const add = (parts: Part[], geometry: THREE.BufferGeometry, mat: THREE.MeshStandardMaterial, x = 0, y = 0, z = 0) => {
    geometry.translate(x, y, z);
    parts.push({ geometry, material: mat });
  };
  const box = (parts: Part[], mat: THREE.MeshStandardMaterial, x: number, y: number, z: number, w: number, h: number, d: number) =>
    add(parts, new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  const cylinder = (parts: Part[], mat: THREE.MeshStandardMaterial, x: number, y: number, z: number, r: number, h: number, top = r, sides = 12) =>
    add(parts, new THREE.CylinderGeometry(top, r, h, sides, 1), mat, x, y, z);
  const ball = (parts: Part[], mat: THREE.MeshStandardMaterial, x: number, y: number, z: number, r: number, sx = 1, sy = 1, sz = 1) => {
    const geometry = new THREE.SphereGeometry(r, 12, 8);
    geometry.scale(sx, sy, sz);
    add(parts, geometry, mat, x, y, z);
  };
  const beam = (parts: Part[], mat: THREE.MeshStandardMaterial, a: number[], b: number[], wide: number) => {
    const start = new THREE.Vector3(...a as [number, number, number]);
    const end = new THREE.Vector3(...b as [number, number, number]);
    const geometry = new THREE.CylinderGeometry(wide * 0.84, wide, start.distanceTo(end), 6);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, end.clone().sub(start).normalize()));
    add(parts, geometry, mat, ...start.add(end).multiplyScalar(0.5).toArray() as [number, number, number]);
  };

  // Paris: four splayed legs, two broad decks, the open arch and narrow iron spire.
  miniature(48.8584, 2.2945, 0.035, parts => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      beam(parts, iron, [x * 0.43, 0.04, z * 0.43], [x * 0.2, 0.68, z * 0.2], 0.055);
      beam(parts, iron, [x * 0.2, 0.68, z * 0.2], [x * 0.07, 1.35, z * 0.07], 0.035);
      beam(parts, iron, [x * 0.28, 0.45, z * 0.28], [-x * 0.2, 0.68, z * 0.2], 0.018);
    }
    box(parts, iron, 0, 0.68, 0, 0.57, 0.07, 0.57);
    box(parts, iron, 0, 1.05, 0, 0.31, 0.055, 0.31);
    cylinder(parts, iron, 0, 1.48, 0, 0.10, 0.32, 0.025, 8);
    cylinder(parts, gold, 0, 1.71, 0, 0.016, 0.2, 0.009, 6);
  });

  // Giza: separate triangular silhouettes of the three pyramids, pressed onto ochre clay.
  miniature(29.9792, 31.1342, 0.028, parts => {
    cylinder(parts, clayPad, 0, 0.035, 0, 0.95, 0.07, 0.88, 16);
    for (const [x, z, radius, h] of [[-0.4, 0.1, 0.57, 0.72], [0.36, 0.08, 0.49, 0.63], [0.65, -0.48, 0.28, 0.36]]) {
      const geometry = new THREE.ConeGeometry(radius!, h!, 4);
      geometry.rotateY(Math.PI / 4);
      add(parts, geometry, warm, x!, h! / 2 + 0.07, z!);
    }
  });

  // Rome: an elliptical, open arena with two tiers of rounded arcades and a broken upper wall.
  miniature(41.8902, 12.4922, 0.025, parts => {
    const base = new THREE.CylinderGeometry(1, 1.04, 0.09, 28);
    base.scale(1, 1, 0.72);
    add(parts, base, earth, 0, 0.045, 0);
    for (let level = 0; level < 2; level++) {
      for (let i = 0; i < 22; i++) {
        if (level === 1 && i > 14) continue;
        const angle = i / 22 * Math.PI * 2;
        const next = (i + 1) / 22 * Math.PI * 2;
        const x = Math.cos(angle) * 0.86, z = Math.sin(angle) * 0.59;
        cylinder(parts, cream, x, 0.22 + level * 0.29, z, 0.042, 0.26, 0.04, 6);
        beam(parts, cream, [x, 0.36 + level * 0.29, z], [Math.cos(next) * 0.86, 0.36 + level * 0.29, Math.sin(next) * 0.59], 0.048);
        // Arch curves, rather than black painted openings.
        const middle = (angle + next) / 2;
        const arch = new THREE.TorusGeometry(0.102, 0.027, 4, 7, Math.PI);
        arch.rotateY(-middle + Math.PI / 2);
        add(parts, arch, cream, Math.cos(middle) * 0.86, 0.245 + level * 0.29, Math.sin(middle) * 0.59);
      }
    }
  });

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
      const wall = new THREE.BoxGeometry(length, 0.23, 0.13);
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
        const sail = new THREE.ExtrudeGeometry(shape, { depth: 0.075, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: 0.022, bevelThickness: 0.025, curveSegments: 8 });
        sail.rotateY(z < 0 ? -0.15 : 0.15);
        add(parts, sail, pale, x!, 0.13, z);
      }
    }
  });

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
  });

  return {
    group,
    /** Distance is the camera's height off the globe, as used by createGlobe. */
    update(distance: number) {
      const amount = THREE.MathUtils.smoothstep(distance, 0.62, 1.0);
      group.visible = amount > 0;
      for (const model of models) model.root.scale.setScalar(model.size * amount);
    },
  };
}
