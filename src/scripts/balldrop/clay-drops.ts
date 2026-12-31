// Small physical plasticine drop models. Local Y is up; each finished group is centred and at most 2 units wide/tall/deep.
// No textures. Geometry and materials are owned by the returned group; disposeClayDrop releases them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clayey } from './clay-stuff';

const TAU = Math.PI * 2;
const clay = (colour: number) => clayey(new THREE.MeshStandardMaterial({ color: colour, roughness: 0.94, metalness: 0, vertexColors: true }), 0.24, 0.22);

function worked(geometry: THREE.BufferGeometry, amount = 0.012) {
  const p = geometry.getAttribute('position') as THREE.BufferAttribute;
  const colours = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const swell = 1 + amount * (Math.sin(x * 8 + y * 5 + 0.4) * Math.cos(z * 7 - y * 4) + 0.35 * Math.sin(x * 19 + z * 13));
    p.setXYZ(i, x * swell, y * swell, z * swell);
    const shade = 0.97 + 0.035 * Math.sin(x * 12 + y * 9) * Math.cos(z * 10 + 2);
    colours.set([shade, shade, shade], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function add(group: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, at: [number, number, number] = [0, 0, 0], scale: [number, number, number] = [1, 1, 1]) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...at);
  mesh.scale.set(...scale);
  group.add(mesh);
  return mesh;
}

const sphere = (segments = 24, rows = 16) => worked(new THREE.SphereGeometry(1, segments, rows));
function cord(points: [number, number, number][], radius: number, segments = 24) {
  return worked(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), segments, radius, 6, false), 0.006);
}

function peach() {
  const group = new THREE.Group();
  const flesh = clay(0xf29152), blush = clay(0xd65a49), green = clay(0x668a34), stem = clay(0x6c4930);
  const skin = sphere(32, 24);
  const p = skin.getAttribute('position') as THREE.BufferAttribute;
  const colors = skin.getAttribute('color') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const crease = Math.exp(-Math.pow(x / 0.10, 2)) * 0.065;
    const top = Math.exp(-Math.pow((y - 0.96) / 0.16, 2)) * 0.12;
    p.setXYZ(i, x * (1 - crease), y * 0.90 - top, z * (1 - crease));
    // A rosy cheek in the orange clay, rather than a painted decal.
    const rosy = Math.max(0, x * 0.55 + z * 0.4);
    colors.setXYZ(i, 1, 1 - rosy * 0.25, 1 - rosy * 0.12);
  }
  skin.computeVertexNormals();
  add(group, skin, flesh);
  // The seam is a thin pressed groove following the cleft on the visible face.
  add(group, cord([[0, 0.76, 0.34], [0, 0.48, 0.80], [0, 0, 0.935], [0, -0.48, 0.78], [0, -0.84, 0.28]], 0.014), blush);
  add(group, cord([[0, 0.75, 0], [0.025, 0.96, 0], [0.13, 1.05, 0.025]], 0.055, 10), stem);
  const leaf = new THREE.Shape();
  leaf.moveTo(0, 0); leaf.bezierCurveTo(0.10, 0.20, 0.18, 0.42, 0, 0.66); leaf.bezierCurveTo(-0.20, 0.43, -0.14, 0.18, 0, 0);
  const leafMesh = add(group, worked(new THREE.ExtrudeGeometry(leaf, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.018, bevelSegments: 1, steps: 1, curveSegments: 8 })), green, [0.04, 0.88, 0.02]);
  leafMesh.rotation.set(-0.35, 0.3, -0.95);
  return group;
}

function pickle() {
  const group = new THREE.Group(), green = clay(0x69943a), pale = clay(0x90aa45), dark = clay(0x476b2b);
  const points: number[] = [], indices: number[] = [];
  // Plump enough to hide the pole behind it.
  const plump = 0.43;
  const rings = 22, sides = 24;
  for (let j = 0; j <= rings; j++) {
    const t = j / rings, y = t * 1.9 - 0.95, radius = plump * Math.pow(Math.sin(Math.PI * t), 0.32);
    const bend = 0.24 * Math.sin(t * Math.PI);
    for (let k = 0; k <= sides; k++) {
      const a = k / sides * TAU, ridge = 1 + 0.045 * Math.cos(a * 7 + t * 2);
      points.push(bend + Math.cos(a) * radius * ridge, y, Math.sin(a) * radius * ridge);
      if (j < rings && k < sides) {
        const n = j * (sides + 1) + k;
        indices.push(n, n + sides + 1, n + 1, n + 1, n + sides + 1, n + sides + 2);
      }
    }
  }
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.Float32BufferAttribute(points, 3)); body.setIndex(indices);
  add(group, worked(body, 0.014), green);
  const wart = sphere(10, 6);
  for (let i = 0; i < 27; i++) {
    const t = 0.12 + (i % 9) / 8 * 0.76, a = i * 2.39996;
    const r = plump * Math.pow(Math.sin(Math.PI * t), 0.32);
    add(group, wart, i % 4 ? pale : dark, [0.24 * Math.sin(t * Math.PI) + Math.cos(a) * r, t * 1.9 - 0.95, Math.sin(a) * r], [0.046, 0.038, 0.046]);
  }
  add(group, cord([[0, 0.90, 0], [-0.02, 1.02, 0], [0.06, 1.08, 0]], 0.05, 8), dark);
  group.rotation.z = 0.5;
  return group;
}

function acorn() {
  const group = new THREE.Group(), nut = clay(0xb9783f), cap = clay(0x70462b), scale = clay(0x89603a);
  add(group, sphere(), nut, [0, -0.20, 0], [0.64, 0.84, 0.64]);
  add(group, worked(new THREE.SphereGeometry(1, 24, 12, 0, TAU, 0, Math.PI / 2)), cap, [0, 0.26, 0], [0.71, 0.46, 0.71]);
  const rim = add(group, worked(new THREE.TorusGeometry(0.68, 0.065, 6, 28)), cap, [0, 0.27, 0]); rim.rotation.x = Math.PI / 2;
  const dab = sphere(8, 6);
  for (let row = 0; row < 3; row++) {
    const angle = 0.28 + row * 0.37, r = Math.cos(angle) * 0.70, y = 0.26 + Math.sin(angle) * 0.45;
    const count = 16 - row * 4;
    for (let i = 0; i < count; i++) {
      const a = i / count * TAU + row * 0.19;
      add(group, dab, scale, [Math.cos(a) * r, y, Math.sin(a) * r], [0.105, 0.075, 0.105]);
    }
  }
  add(group, cord([[0, 0.66, 0], [0.04, 0.88, 0], [0.18, 0.97, 0.03]], 0.075, 10), cap);
  return group;
}

function potato() {
  const group = new THREE.Group(), skin = clay(0xc99b60), shadow = clay(0x7c5636), rim = clay(0xb58a50);
  const body = sphere(32, 20);
  const p = body.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    p.setXYZ(i, x * (1 + 0.06 * y), y * 0.65 + 0.05 * x * x, z * 0.64 * (1 - 0.07 * x));
  }
  body.computeVertexNormals(); add(group, body, skin);
  const eye = sphere(10, 6);
  const directions: [number, number, number][] = [[-0.68, 0.40, 0.61], [0.10, 0.72, 0.68], [0.65, 0.18, 0.72], [-0.20, -0.48, 0.83], [0.55, 0.72, -0.42], [-0.78, -0.36, -0.38], [0.08, -0.90, -0.42]];
  for (const d of directions) {
    const up = new THREE.Vector3(...d).normalize();
    const at: [number, number, number] = [up.x, up.y * 0.65 + 0.05 * up.x * up.x, up.z * 0.64 * (1 - 0.07 * up.x)];
    const n = new THREE.Vector3(up.x, up.y / 0.65, up.z / 0.64).normalize();
    const lip = add(group, eye, rim, at, [0.065, 0.045, 0.018]); lip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    const dent = add(group, eye, shadow, [at[0] + n.x * 0.008, at[1] + n.y * 0.008, at[2] + n.z * 0.008], [0.031, 0.024, 0.012]); dent.quaternion.copy(lip.quaternion);
  }
  group.rotation.z = -0.16;
  return group;
}

function disc(radius: number, thickness: number) {
  const y = thickness / 2;
  return worked(new THREE.LatheGeometry([[0, -y], [radius * 0.88, -y], [radius, -y * 0.4], [radius, y * 0.4], [radius * 0.88, y], [0, y]].map(([r, h]) => new THREE.Vector2(r, h)), 32), 0.014);
}

function moonPie() {
  const group = new THREE.Group(), chocolate = clay(0x75452f), cream = clay(0xf4e4bd), baked = clay(0x965b37);
  add(group, disc(0.91, 0.25), chocolate, [0, -0.22, 0]);
  add(group, disc(0.85, 0.22), cream, [0, 0, 0]);
  add(group, disc(0.91, 0.25), chocolate, [0, 0.22, 0]);
  const pin = sphere(8, 6);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.39996, r = 0.17 + (i % 3) * 0.23;
    add(group, pin, baked, [Math.cos(a) * r, 0.349, Math.sin(a) * r], [0.025, 0.009, 0.025]);
  }
  group.rotation.x = 0.20;
  group.rotation.z = -0.12;
  return group;
}

function conch() {
  const group = new THREE.Group(), shell = clay(0xe3bf98), ridge = clay(0xf0d7b3), pink = clay(0xdc887e), inside = clay(0x8c4b50);
  const profile: [number, number][] = [[0, -0.88], [0.16, -0.82], [0.34, -0.60], [0.60, -0.31], [0.61, -0.03], [0.46, 0.28], [0.31, 0.48], [0.19, 0.69], [0.09, 0.87], [0, 1.01]];
  add(group, worked(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 32), 0.026), shell);
  const spiral: [number, number, number][] = [];
  for (let i = 0; i <= 72; i++) {
    const t = i / 72, a = t * TAU * 3.2, r = 0.065 + 0.55 * Math.pow(t, 1.15);
    spiral.push([Math.cos(a) * r, 0.88 - t * 1.19, Math.sin(a) * r]);
  }
  add(group, cord(spiral, 0.035, 84), ridge);
  // A recessed dark mouth, surrounded by a thick flared salmon-pink lip.
  // Both follow the round of the shell, so nothing floats off it.
  const onShell = (x: number, y: number, lift: number) => {
    const next = Math.max(1, profile.findIndex(point => point[1] >= y));
    const [r0, y0] = profile[next - 1]!, [r1, y1] = profile[next]!;
    const r = r0 + (r1 - r0) * Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));
    return new THREE.Vector3(x, y, Math.sqrt(Math.max(0.01, r * r - x * x)) + lift);
  };
  const mouth: number[] = [], faces: number[] = [];
  for (let ring = 0; ring <= 6; ring++) for (let i = 0; i <= 24; i++) {
    const a = i / 24 * TAU, share = ring / 6;
    mouth.push(...onShell(0.10 + Math.cos(a) * 0.29 * share, -0.33 + Math.sin(a) * 0.40 * share, 0.035).toArray());
    if (ring < 6 && i < 24) { const n = ring * 25 + i; faces.push(n, n + 25, n + 26, n, n + 26, n + 1); }
  }
  const hollow = new THREE.BufferGeometry();
  hollow.setAttribute('position', new THREE.Float32BufferAttribute(mouth, 3)); hollow.setIndex(faces);
  add(group, worked(hollow, 0.004), inside);
  const lipPoints: THREE.Vector3[] = [];
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * TAU;
    lipPoints.push(onShell(0.10 + Math.cos(a) * 0.32, -0.33 + Math.sin(a) * 0.43, 0.04 + 0.05 * Math.max(0, Math.cos(a))));
  }
  add(group, worked(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lipPoints, true), 48, 0.085, 8, true)), pink);
  add(group, cord([[0.10, -0.72, 0.24], [0.13, -0.93, 0.22], [0.22, -1.08, 0.20]], 0.085, 16), ridge);
  const spine = worked(new THREE.ConeGeometry(0.075, 0.25, 7), 0.025);
  for (let i = 0; i < 5; i++) {
    const a = 1.8 + i * 0.52;
    const mesh = add(group, spine, ridge, [Math.cos(a) * 0.59, 0.04, Math.sin(a) * 0.59]);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a), 0.65, Math.sin(a)).normalize());
  }
  group.rotation.z = -0.18;
  return group;
}

/** Recognizable 3D plasticine objects; unknown kinds return null so callers retain their existing fallback. */
export function createClayDrop(kind: string): THREE.Group | null {
  const factories: Record<string, () => THREE.Group> = { peach, pickle, acorn, potato, moonpie: moonPie, 'conch shell': conch, conch };
  const make = factories[kind.trim().toLowerCase()];
  if (!make) return null;
  const model = make();
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model, true), centre = bounds.getCenter(new THREE.Vector3()), size = bounds.getSize(new THREE.Vector3());
  const scale = 2 / Math.max(size.x, size.y, size.z);
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>(), originals = new Set<THREE.BufferGeometry>();
  // Bake normalisation into vertices, so callers may safely set group.scale to their ball radius.
  // Merge like-coloured dabs: the many pickle warts and acorn scales cost only a few draw calls on phones.
  model.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    const geometry = object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone();
    geometry.applyMatrix4(object.matrixWorld).translate(-centre.x, -centre.y, -centre.z).scale(scale, scale, scale);
    geometry.deleteAttribute('uv');
    const material = object.material as THREE.Material;
    const same = parts.get(material) ?? [];
    same.push(geometry); parts.set(material, same); originals.add(object.geometry);
  });
  const group = new THREE.Group(); group.name = `clay-${kind}`;
  // Half its height, so it can be set down on its base.
  group.userData.half = size.y * scale / 2;
  for (const [material, geometries] of parts) {
    const merged = mergeGeometries(geometries);
    group.add(new THREE.Mesh(merged, material));
    for (const geometry of geometries) geometry.dispose();
  }
  for (const geometry of originals) geometry.dispose();
  return group;
}

/** Dispose a factory group once it is no longer used. Repeated/shared parts are disposed exactly once. */
export function disposeClayDrop(group: THREE.Group) {
  const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
  group.traverse(object => {
    if (object instanceof THREE.Mesh) {
      geometries.add(object.geometry);
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
    }
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
}
