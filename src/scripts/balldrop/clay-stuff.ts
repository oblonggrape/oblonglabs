// One clay finish for everything modelled by hand: landmarks, drops and their bases.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/** Smooth clay with a few sharp creases: how it slopes in red and green, and in blue how much light gets in. The globe fills it in too. */
export const sheet: { value: THREE.Texture } = { value: new THREE.Texture() };
/** A swatch of clay with the strokes of a thumb in it. The globe fills it in too. */
export const smudges: { value: THREE.Texture } = { value: new THREE.Texture() };
/** For a shader: how the smooth clay slopes at a point, pressed on from three sides, and how open it is there. */
export const SHEET = `
  uniform sampler2D sheet;
  vec3 sheetSlope(vec3 p, vec3 w, out float open) {
    vec3 x = texture2D(sheet, p.zy).rgb, y = texture2D(sheet, p.xz + 0.37).rgb, z = texture2D(sheet, p.xy + 0.61).rgb;
    open = x.b * w.x + y.b * w.y + z.b * w.z;
    x.rg = x.rg * 2.0 - 1.0; y.rg = y.rg * 2.0 - 1.0; z.rg = z.rg * 2.0 - 1.0;
    return w.x * vec3(0.0, -x.g, x.r) + w.y * vec3(y.r, 0.0, -y.g) + w.z * vec3(z.r, -z.g, 0.0);
  }
  vec3 threeSides(vec3 n, float sharp) { vec3 w = pow(abs(n), vec3(sharp)); return w / (w.x + w.y + w.z); }`;

/**
 * Works a plain material over as smooth clay: clean between its creases, and darker down in them. `grain` is how many
 * sheets go over one unit of the model, `foot` how far up from its base shade gathers, and `deep` how hard it is pressed.
 */
export function clayey<T extends THREE.MeshStandardMaterial>(material: T, grain: number, foot = 0, deep = 0.9): T {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { sheet, grain: { value: grain }, deep: { value: deep }, foot: { value: foot } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vKnead; varying vec3 vKneadFace; varying mat3 vKneadTurn;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vKnead = position; vKneadFace = normal;
        mat4 kneaded = modelViewMatrix;
        #ifdef USE_INSTANCING
          kneaded = modelViewMatrix * instanceMatrix;
        #endif
        vKneadTurn = mat3(normalize(kneaded[0].xyz), normalize(kneaded[1].xyz), normalize(kneaded[2].xyz));`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float grain; uniform float deep; uniform float foot; varying vec3 vKnead; varying vec3 vKneadFace; varying mat3 vKneadTurn;${SHEET}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float kneadOpen;
        vec3 kneadSlope = sheetSlope(vKnead * grain, threeSides(normalize(vKneadFace), 5.0), kneadOpen);
        // Less light down in the creases, and the colour is deeper there.
        diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.0 + 0.5 * (1.0 - kneadOpen))) * mix(1.0, kneadOpen, 0.9 * min(1.0, deep));
        if (foot > 0.0) diffuseColor.rgb *= mix(0.62, 1.0, smoothstep(0.0, foot, vKnead.y));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(normal - vKneadTurn * kneadSlope * deep);`)
      // Matte: hardly a glint, and the light wraps softly round into the shade, as it does on the ground.
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.directSpecular *= 0.2;
        #if NUM_DIR_LIGHTS > 0
          float kneadTurned = dot(normal, directionalLights[0].direction);
          float kneadWrap = clamp((kneadTurned + 0.28) / 1.28, 0.0, 1.0) * 0.86 - clamp(kneadTurned, 0.0, 1.0);
          reflectedLight.directDiffuse += kneadWrap * directionalLights[0].color * BRDF_Lambert(diffuseColor.rgb);
        #endif`);
  };
  // Materials with the same settings can share a program; the settings themselves are uniforms.
  material.customProgramCacheKey = () => 'clayey';
  return material;
}

/** Clay of one colour. */
export const clay = (color: THREE.ColorRepresentation, grain = 0.3, foot = 0) =>
  clayey(new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0 }), grain, foot);

/** Pushes a shape about a little, as hands do, and smooths its shading over. */
export function kneaded(geometry: THREE.BufferGeometry, amount = 0.02, wave = 1) {
  const source = geometry;
  source.deleteAttribute('uv');
  source.deleteAttribute('normal');
  const soft = mergeVertices(source, 1e-4);
  const position = soft.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const a = x * 5.1 * wave, b = y * 4.7 * wave, c = z * 5.3 * wave;
    position.setXYZ(i,
      x + amount * (Math.sin(b + 1.3 * c + 0.7) + 0.5 * Math.sin(2.3 * b - c + 2)),
      y + amount * (Math.sin(1.1 * a - c + 2.1) + 0.5 * Math.sin(2.1 * a + b)),
      z + amount * (Math.sin(a + 1.2 * b + 4.2) + 0.5 * Math.sin(2.4 * a - b + 1)));
  }
  soft.computeVertexNormals();
  return soft;
}

/** A block patted square, with its edges rubbed round. */
export const block = (w: number, h: number, d: number, round = 0.28, cuts = 4) =>
  new RoundedBoxGeometry(w, h, d, cuts, Math.min(w, h, d) * Math.min(0.49, round));

/** A length rolled on the table, `foot` thick at the bottom and `top` at the top, standing on its middle. */
export function roll(foot: number, top: number, tall: number, sides = 14) {
  const lip = Math.min(tall * 0.24, Math.min(foot, top || foot) * 0.5);
  const half = tall / 2;
  return new THREE.LatheGeometry([
    [0, -half], [foot * 0.72, -half], [foot * 0.94, -half + lip * 0.3], [foot, -half + lip],
    [foot + (top - foot) * 0.5, 0],
    [top, half - lip], [top * 0.94, half - lip * 0.3], [top * 0.72, half], [0, half],
  ].map(([r, y]) => new THREE.Vector2(r!, y!)), sides);
}

/** A pyramid patted out of a lump: four soft sides and a blunt tip, its base at 0. */
export function pyramid(radius: number, tall: number) {
  const sides = 40, rows = 14;
  const geometry = new THREE.CylinderGeometry(1, 1, 1, sides, rows, true);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const up = position.getY(i) + 0.5;
    const angle = Math.atan2(position.getX(i), position.getZ(i));
    // Nearly square, seen from above.
    const c = Math.abs(Math.cos(angle)), s = Math.abs(Math.sin(angle));
    const square = 1 / Math.pow(c ** 7 + s ** 7, 1 / 7);
    // Tucked in at the foot, and rounded over at the tip.
    const foot = 1 - 0.09 * (1 - Math.min(1, up / 0.12)) ** 2;
    const share = up >= 0.999 ? 0 : (1 - up) * 0.93 + 0.07 * Math.sqrt(Math.max(0, 1 - up));
    const r = radius * square * share * foot;
    position.setXYZ(i, Math.sin(angle) * r, (up - 0.02 * up * up) * tall, Math.cos(angle) * r);
  }
  return geometry;
}

// ---- Little models made of several colours ----

/** One colour all over, ready to be merged with others. */
export function tinted(geometry: THREE.BufferGeometry, color: number) {
  const { r, g, b } = new THREE.Color(color);
  const count = geometry.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}
export const soft = (geometry: THREE.BufferGeometry, color: number, amount = 0.016) => tinted(kneaded(geometry, amount, 1.3), color);

/** A ball pressed out of shape. */
export function lump(x: number, y: number, z: number, wide: number, tall: number, long: number) {
  const ball = new THREE.SphereGeometry(1, 20, 14);
  ball.scale(wide, tall, long);
  return ball.translate(x, y, z);
}

/** Several pieces pressed into one. */
export function merged(parts: THREE.BufferGeometry[]) {
  const whole = mergeGeometries(parts, false)!;
  parts.forEach(part => part.dispose());
  return whole;
}

/** The clay that wears the colours painted on a model. */
export function paintedClay(grain = 0.36) {
  const material = clay(0xffffff, grain);
  material.vertexColors = true;
  return material;
}
