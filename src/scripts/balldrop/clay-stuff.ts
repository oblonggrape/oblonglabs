// One clay finish for everything modelled by hand: landmarks, drops and their bases.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/** The pale clay picture every model is worked from. The globe fills it in once it has loaded. */
export const strokes: { value: THREE.Texture } = { value: new THREE.Texture() };

/**
 * Presses the thumb strokes of the clay picture into a plain material: into its colour and, as relief, into its light.
 * `grain` is how many times the picture repeats over one unit of the model, `deep` how far the strokes go in, in
 * units of the model, `foot` how far up from its base shade gathers, and `mark` how dark the strokes are drawn.
 */
export function clayey<T extends THREE.MeshStandardMaterial>(material: T, grain: number, deep: number, foot = 0, mark = 1.3): T {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { strokes, grain: { value: grain }, deep: { value: deep }, foot: { value: foot }, mark: { value: mark } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vKnead; varying vec3 vKneadFace; varying float vKneadSize;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vKnead = position; vKneadFace = normal;
        mat4 kneaded = modelMatrix;
        #ifdef USE_INSTANCING
          kneaded = modelMatrix * instanceMatrix;
        #endif
        vKneadSize = length(kneaded[1].xyz);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D strokes; uniform float grain; uniform float deep; uniform float foot; uniform float mark;
        varying vec3 vKnead; varying vec3 vKneadFace; varying float vKneadSize;
        // The strokes at a point, pressed on from three sides.
        float stroke(vec3 p, vec3 w) {
          float sum = 0.0;
          if (w.x > 0.02) sum += texture2D(strokes, p.zy).g * w.x;
          if (w.y > 0.02) sum += texture2D(strokes, p.xz + 0.37).g * w.y;
          if (w.z > 0.02) sum += texture2D(strokes, p.xy + 0.61).g * w.z;
          return sum / 0.7 - 1.0;
        }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 kneadWeight = pow(abs(normalize(vKneadFace)), vec3(5.0));
        kneadWeight /= kneadWeight.x + kneadWeight.y + kneadWeight.z;
        kneadWeight = max(kneadWeight - 0.02, 0.0); kneadWeight /= kneadWeight.x + kneadWeight.y + kneadWeight.z;
        vec3 kneadAt = vKnead * grain;
        float kneadHere = stroke(kneadAt, kneadWeight);
        diffuseColor.rgb *= clamp(1.0 + mark * kneadHere, 0.65, 1.15);
        if (foot > 0.0) diffuseColor.rgb *= mix(0.62, 1.0, smoothstep(0.0, foot, vKnead.y));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          // Relief from the same strokes, in the size the model is drawn.
          vec3 sx = dFdx(-vViewPosition); vec3 sy = dFdy(-vViewPosition);
          float across = stroke(kneadAt + dFdx(kneadAt), kneadWeight) - kneadHere;
          float along = stroke(kneadAt + dFdy(kneadAt), kneadWeight) - kneadHere;
          vec3 rx = cross(sy, normal); vec3 ry = cross(normal, sx);
          float area = dot(sx, rx);
          vec3 tip = (across * rx + along * ry) * deep * vKneadSize * (area < 0.0 ? -1.0 : 1.0) / max(abs(area), 1e-12);
          tip *= min(1.0, 0.75 / max(length(tip), 0.001));
          normal = normalize(normal - tip);
        }`);
  };
  // Materials with the same settings can share a program; the settings themselves are uniforms.
  material.customProgramCacheKey = () => 'clayey';
  return material;
}

/** Clay of one colour. */
export const clay = (color: THREE.ColorRepresentation, grain = 0.24, deep = 0.2, foot = 0, mark = 1.3) =>
  clayey(new THREE.MeshStandardMaterial({ color, roughness: 0.93, metalness: 0 }), grain, deep, foot, mark);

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
export function paintedClay(grain = 0.3, deep = 0.12) {
  const material = clay(0xffffff, grain, deep);
  material.vertexColors = true;
  return material;
}
