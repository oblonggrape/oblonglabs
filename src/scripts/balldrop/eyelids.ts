// The back of your eyelids: two soft sheets of dark clay that close over the world. Numbers push up out of them, and an
// animal hops over each one along the crease before it sinks away again.
import * as THREE from 'three';
import type { Act, Animal } from '../../data/calm';
import { createAnimal } from './animals';
import { clay, paintedClay } from './clay-stuff';
import { numberShape, PIGMENTS } from './numbers';

const { clamp, smoothstep } = THREE.MathUtils;
const ACROSS = 56;
const DOWN = 26;
/** Half of what is seen of the sheets, up and down, at 1 away. */
const HALF = Math.tan(20 * Math.PI / 180);
/** Where the lids meet, which is what the animals hop along. */
const CREASE = -0.1;
const DARK = new THREE.Color(0x2a1d3d);
const WARM = new THREE.Color(0x6b4468);

export function createEyelids(still: boolean) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 5);
  const lamp = new THREE.DirectionalLight(0xffe9d2, 1.7);
  lamp.position.set(-0.7, 0.9, 1);
  scene.add(new THREE.AmbientLight(0xd9ccff, 1.05), lamp);
  const skin = clay(0xffffff, 1.3, 0.016, 0, 0.9);
  skin.vertexColors = true;
  skin.side = THREE.DoubleSide;
  const lids = [1, -1].map(way => {
    const geometry = new THREE.PlaneGeometry(1, 1, ACROSS, DOWN);
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geometry.getAttribute('position').count * 3), 3));
    const mesh = new THREE.Mesh(geometry, skin);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { way, geometry };
  });
  const painted = paintedClay(0.5, 0.05);
  const number = new THREE.Mesh(new THREE.BufferGeometry(), clay(0xffffff, 0.5, 0.05));
  scene.add(number);
  let hopper: ReturnType<typeof createAnimal> | null = null;
  let kind: Animal | null = null;
  let shut = 0;
  let laid = '';

  /** Lays both sheets out, closed by `amount`. They part like an eye does: from the middle, and the top one goes further. */
  function lay(amount: number, aspect: number) {
    const key = `${amount.toFixed(4)} ${aspect.toFixed(3)}`;
    if (key === laid) return;
    laid = key;
    const open = 1 - amount;
    const wide = HALF * aspect * 1.15;
    const color = new THREE.Color();
    for (const { way, geometry } of lids) {
      const at = geometry.getAttribute('position') as THREE.BufferAttribute;
      const tint = geometry.getAttribute('color') as THREE.BufferAttribute;
      const apart = (way > 0 ? 0.62 : 0.4) * open;
      for (let r = 0; r <= DOWN; r++) {
        // Closer together by the edge, where it is rolled over.
        const out = (r / DOWN) ** 1.8 * 0.95;
        for (let c = 0; c <= ACROSS; c++) {
          const across = c / ACROSS * 2 - 1;
          const x = across * wide;
          const edge = CREASE - 0.035 * (1 - across * across) + 0.004 * Math.sin(x * 23 + 1) + way * apart * (1 - across * across * (0.2 + 0.8 * Math.sqrt(amount)));
          const lip = Math.min(1, out / 0.035);
          // The sheet bows away in the middle, and is not quite even.
          const z = -1 + 0.022 * Math.sqrt(Math.max(0, 1 - (1 - lip) ** 2)) * (1 - 0.6 * smoothstep(out, 0.05, 0.2)) - 0.03 * (1 - lip)
            + 0.004 * Math.sin(x * 11 + out * 9 * way) + 0.004 * Math.sin(out * 17 + x * 5 + way) + 0.05 * (across * across);
          const n = r * (ACROSS + 1) + c;
          at.setXYZ(n, x, edge + way * out, z);
          color.copy(WARM).lerp(DARK, smoothstep(Math.hypot(across * Math.min(1, aspect), (edge + way * out - 0.04) / HALF * 0.9), 0.1, 1));
          tint.setXYZ(n, color.r, color.g, color.b);
        }
      }
      at.needsUpdate = tint.needsUpdate = true;
      geometry.computeVertexNormals();
    }
  }

  return {
    scene,
    camera,
    /** How far they are closed, from 0 to 1. */
    get shut() { return shut; },
    /** Call before each picture. Without an `act` they open again. */
    update(act: Act | null, near: Animal, aspect: number, delta: number) {
      if (act) shut = still ? Math.round(act.lids) : act.lids;
      else if (shut) { shut = still ? 0 : Math.max(0, shut - delta / 1.6); }
      if (!shut) return;
      if (shut > 0.999) shut = 1;
      if (camera.aspect !== aspect) { camera.aspect = aspect; camera.updateProjectionMatrix(); }
      lay(smoothstep(shut, 0, 1), aspect);

      const count = Math.floor(act?.passed ?? 0) + 1;
      const into = still ? 0.5 : (act?.passed ?? 0) % 1;
      const counting = Boolean(act?.numbered) && count <= 10;
      // As large as fits, with room to hop over it.
      const tall = Math.min(0.215, HALF * aspect * 1.05);
      const here = counting ? (still ? 1 : smoothstep(into, 0.02, 0.24) * (1 - smoothstep(into, 0.84, 1))) : 0;
      number.visible = here > 0.01;
      if (number.visible) {
        number.geometry = numberShape(count);
        // Softer than in the daylight.
        number.material.color.set(PIGMENTS[count % PIGMENTS.length]!).lerp(WARM, 0.18);
        number.scale.set(tall * (0.92 + 0.08 * here), tall * (0.92 + 0.08 * here), tall);
        number.position.set(0, CREASE - 0.012, -1.045 + 0.075 * here);
      }
      if (counting && kind !== near) {
        if (hopper) scene.remove(hopper.group);
        hopper = createAnimal(near, painted);
        kind = near;
        scene.add(hopper.group);
      }
      if (!hopper) return;
      const shown = counting ? (still ? 1 : smoothstep(into, 0.14, 0.26) * (1 - smoothstep(into, 0.7, 0.82))) : 0;
      hopper.group.visible = shown > 0.01;
      if (!hopper.group.visible) return;
      const far = Math.min(tall * 1.15, HALF * aspect * 0.74);
      const along = still ? -1 : 2 * smoothstep(into, 0.3, 0.66) - 1;
      const leap = Math.max(0, 1 - (along / 0.86) ** 2);
      const crouch = still ? 0 : 0.18 * Math.exp(-(((Math.abs(along) - 0.94) / 0.05) ** 2)) * smoothstep(into, 0.22, 0.3);
      hopper.group.position.set(along * far, CREASE - 0.03 + leap * tall * 1.0, -1.08 + 0.17 * shown);
      hopper.group.rotation.y = 1.25;
      hopper.group.scale.setScalar(tall * 0.5);
      hopper.pose(leap, clamp(along / 0.86, -1, 1) * Number(leap > 0), crouch);
    },
  };
}
