// Soft shadows on the clay ground, thrown away from the studio light by everything standing on it.
import * as THREE from 'three';
import { AFTER_GROUND, common, multiplies, poking, shadeOver, snowy } from './clay';

/** What throws a shadow: where it stands, how wide it is, how tall, and how far off the ground it hangs. */
export interface Caster { up: THREE.Vector3; wide: number; tall: number; lift?: number }

const vertex = `
  uniform sampler2D shapeMap; uniform vec3 key;
  attribute vec4 spot; attribute vec2 rise;
  varying vec2 vSpot; varying float vDark;
  ${common}
  ${poking}
  ${snowy}
  void main() {
    vec3 dir = spot.xyz;
    float high = dot(key, dir);
    vec3 across = key - dir * high;
    float level = max(length(across), 0.001);
    vec3 away = -across / level;
    float slope = min(level / max(high, 0.2), 1.3);
    // A round patch, drawn out on the side away from the light as far as the thing is tall.
    float ahead = max(position.x, 0.0);
    float wide = spot.w * 1.3;
    float along = position.x * wide + (rise.y + ahead * rise.x) * slope;
    float aside = position.y * wide * (1.0 - 0.4 * ahead * step(0.0001, rise.x));
    vec3 at = normalize(dir + away * along + cross(dir, away) * aside);
    float ground = textureLod(shapeMap, uvOf(at), 1.6).r * SPAN + LOW - poked(at) * pokeDeep;
    ground += snowTop(at, smoothstep(0.44, 0.54, textureLod(shapeMap, uvOf(at), 0.5).g));
    vec4 seen = viewMatrix * vec4(at * (1.0 + ground), 1.0);
    seen.xyz *= 1.0 - 0.003 / length(seen.xyz);
    vSpot = position.xy;
    vDark = spot.w > 0.0 ? smoothstep(0.1, 0.4, high) / (1.0 + rise.y * 9.0) : 0.0;
    gl_Position = projectionMatrix * seen;
  }`;

const fragment = `
  uniform float strength;
  varying vec2 vSpot; varying float vDark;
  ${shadeOver}
  void main() {
    // Deepest where it touches, and it fades away with no edge to it.
    float off = dot(vSpot, vSpot);
    gl_FragColor = shadeOver(strength * vDark * max(0.0, 0.72 * exp(-2.6 * off) + 0.5 * exp(-9.0 * off) - 0.053));
  }`;

/** A patch of `sides` corners and `rings` rings, one unit in radius. */
function patch(sides: number, rings: number) {
  const points = [0, 0, 0];
  const faces: number[] = [];
  for (let r = 1; r <= rings; r++) for (let i = 0; i < sides; i++) {
    const a = i / sides * Math.PI * 2;
    points.push(Math.cos(a) * r / rings, Math.sin(a) * r / rings, 0);
    const next = (i + 1) % sides;
    if (r === 1) faces.push(0, 1 + i, 1 + next);
    else {
      const a0 = 1 + (r - 2) * sides, b0 = a0 + sides;
      faces.push(a0 + i, b0 + i, b0 + next, a0 + i, b0 + next, a0 + next);
    }
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setIndex(faces);
  return geometry;
}

type Shared = Record<'shapeMap' | 'snowfall' | 'settled' | 'key' | 'pokes' | 'pokeWide' | 'pokeDeep', THREE.IUniform>;

export function createShadows(shared: Shared, count: number, { sides = 24, rings = 4, strength = 0.95 } = {}) {
  const geometry = patch(sides, rings);
  const spot = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  const rise = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2);
  geometry.setAttribute('spot', spot);
  geometry.setAttribute('rise', rise);
  geometry.instanceCount = count;
  const { shapeMap, snowfall, settled, key, pokes, pokeWide, pokeDeep } = shared;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: { shapeMap, snowfall, settled, key, pokes, pokeWide, pokeDeep, strength: { value: strength } },
    vertexShader: vertex, fragmentShader: fragment, side: THREE.DoubleSide, ...multiplies,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = AFTER_GROUND;
  return {
    mesh,
    set(index: number, { up, wide, tall, lift = 0 }: Caster) {
      spot.setXYZW(index, up.x, up.y, up.z, wide);
      rise.setXY(index, tall, lift);
      spot.needsUpdate = rise.needsUpdate = true;
    },
  };
}
