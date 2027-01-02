// The modelling-clay look: a raised clay globe with little mountains and trees, on a plain studio backdrop.
// scripts/balldrop-clay.mjs makes its maps.
import * as THREE from 'three';
import { SHEET, sheet as smoothSheet } from './clay-stuff';

/** Ground lower than this is the shore or the water, as a share of the globe's radius. Animals turn back there. */
export const SHORE = 0.0075;
/** Takes back a step that ended in the water, or as much of it as it must, so an animal slides along the shore. */
export function keepDry(one: { x: number; y: number }, fromX: number, fromY: number, wet: (x: number, y: number) => boolean) {
  if (!wet(one.x, one.y) || wet(fromX, fromY)) return;
  if (!wet(fromX, one.y)) one.x = fromX;
  else if (!wet(one.x, fromY)) one.y = fromY;
  else { one.x = fromX; one.y = fromY; }
}
/** How far clay land stands above the sea, as a share of the globe's radius. */
export const CLAY_GROUND = 0.012;

export interface ClayProps {
  /** Latitude, longitude, distance from the centre, size, whether it has snow, and whether it is grey stone. */
  peaks: [number, number, number, number, number, number][];
  /** Latitude, longitude, distance from the centre, size, and which tree on the sheet. */
  trees: [number, number, number, number, number][];
  /** How far from the centre the ground is under each stop. */
  feet: Record<string, number>;
  /** The same over western New York, where the buffalo roam: a grid in degrees, from the south-west corner, row by row. */
  pasture: { south: number; west: number; step: number; columns: number; heights: number[] };
}

type Moving = Record<'shapeMap' | 'gauges' | 'snowfall' | 'settled' | 'key' | 'pokes' | 'pokeWide' | 'pokeDeep' | 'dance', THREE.IUniform>;

// LOW and SPAN are the numbers the heights are packed with in scripts/balldrop-clay.mjs.
export const common = `
  const float PI = 3.14159265;
  const float LOW = -0.006; const float SPAN = 0.032;
  vec2 uvOf(vec3 d) {
    // Some graphics chips get atan wrong when x is exactly zero, which cut a line down 90 degrees east and west.
    float x = abs(d.x) < 1e-5 ? 1e-5 : d.x;
    return vec2(atan(-d.z, x) / (2.0 * PI) + 0.5, asin(clamp(d.y, -1.0, 1.0)) / PI + 0.5);
  }`;

// Where the clay is being poked: a point on the globe and how far it is pushed in, which goes below 0 as it springs
// back. Whatever stands there squashes with it. `dance` is how much everything is dancing, and where in the beat it is.
export const poking = `
  uniform vec4 pokes[4]; uniform float pokeWide; uniform float pokeDeep;
  float poked(vec3 dir) {
    float sum = 0.0;
    for (int i = 0; i < 4; i++) {
      vec3 off = dir - pokes[i].xyz;
      sum += pokes[i].w * exp(-dot(off, off) / (pokeWide * pokeWide));
    }
    return sum;
  }`;

/** The pale clay is the colour of cream, with stains in it. This is snow. */
const WHITE = 'vec3 white(vec3 pale) { return mix(pale * vec3(1.06, 1.31, 1.64), vec3(0.79, 0.85, 0.92), 0.7); }';
// The snow and ice lying on the world today, which scripts/balldrop-snow.mjs maps: how much of the land is under snow,
// how much of the water is frozen, and how deep the snow is. `settled` is 0 until the map of it is here.
/** How thick the snow is, in globe radii: a dusting, two metres of it, and ice on the sea. */
export const SLAB = { thin: 0.0036, thick: 0.0074, ice: 0.0018 };
/** How thick the snow is in a direction, worked out as `slab` does below, for whatever has to stand on it. */
export function readSnow(map: CanvasImageSource) {
  const [W, H] = [1024, 512];
  const context = Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d', { willReadFrequently: true })!;
  context.drawImage(map, 0, 0, W, H);
  const { data } = context.getImageData(0, 0, W, H);
  const thick = Float32Array.from({ length: W * H }, (_, i) => {
    const over = Math.min(1, Math.max(0, (data[i * 4]! / 255 - 0.36) / 0.46));
    return (over * over * (3 - 2 * over)) ** 0.75 * (SLAB.thin + (SLAB.thick - SLAB.thin) * data[i * 4 + 2]! / 255);
  });
  return (up: THREE.Vector3) => {
    const x = (Math.atan2(-up.z, up.x) / (Math.PI * 2) + 0.5) * W - 0.5, y = (0.5 - Math.asin(THREE.MathUtils.clamp(up.y, -1, 1)) / Math.PI) * H - 0.5;
    const [x0, y0] = [Math.floor(x), Math.floor(y)];
    const at = (i: number, j: number) => thick[THREE.MathUtils.clamp(y0 + j, 0, H - 1) * W + (x0 + i + W) % W]!;
    const { lerp } = THREE.MathUtils;
    return lerp(lerp(at(0, 0), at(1, 0), x - x0), lerp(at(0, 1), at(1, 1), x - x0), y - y0);
  };
}
export const snowy = `
  ${WHITE}
  uniform sampler2D snowfall; uniform float settled;
  // A map read along smooth curves instead of from square to square, whose corners show up close as the teeth of a comb.
  vec4 curved(sampler2D map, vec2 uv, float lod) {
    vec2 size = vec2(textureSize(map, int(lod)));
    vec2 at = uv * size - 0.5; vec2 f = fract(at); at -= f;
    vec2 a = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, d = f * f * f / 6.0;
    vec2 b = 2.0 / 3.0 - f * f + 0.5 * f * f * f;
    vec2 low = a + b, high = 1.0 - low;
    vec2 from = (at - 0.5 + b / low) / size, to = (at + 1.5 + d / high) / size;
    return mix(mix(textureLod(map, to, lod), textureLod(map, vec2(from.x, to.y), lod), low.x),
               mix(textureLod(map, vec2(to.x, from.y), lod), textureLod(map, from, lod), low.x), low.y);
  }
  float snowOn(vec3 dir) { return settled * smoothstep(0.35, 0.65, textureLod(snowfall, uvOf(dir), 1.0).r); }
  // It is a slab laid on top: as round at its rim as a cloud, and thicker where the snow is deeper. Any steeper and the
  // corners of the ground's mesh would show along its edge, like fur.
  float rim(float amount) { return pow(smoothstep(0.36, 0.82, amount), 0.75); }
  float slab(vec3 lies, float land) { return settled * mix(${SLAB.ice} * rim(lies.g), mix(${SLAB.thin}, ${SLAB.thick}, lies.b) * rim(lies.r), land); }
  // One look is enough to tell that there is none for miles, as in most of the world.
  bool bare(vec2 uv, float lod) { vec2 any = textureLod(snowfall, uv, lod + 1.0).rg; return settled == 0.0 || any.x + any.y < 0.02; }
  float snowTop(vec3 dir, float land) { vec2 uv = uvOf(dir); return bare(uv, 0.0) ? 0.0 : slab(curved(snowfall, uv, 0.0).rgb, land); }`;

/** How many gauges the clay can follow at once. */
export const GAUGES = 24;
// The map says how near a river is, with its usual edge at 0.5 (see scripts/balldrop-clay.mjs). Where it runs high the
// edge lies further out, and where it runs low further in. Gauges speak for the water near them, and none for far away.
const flowing = `
  uniform vec4 gauges[${GAUGES}];
  float running(vec3 dir) {
    float sum = 0.0, all = 300.0;
    for (int i = 0; i < ${GAUGES}; i++) {
      vec3 off = dir - gauges[i].xyz;
      float near = dot(off, off);
      near = 1.0 / (near * near + 1e-7);
      sum += near * gauges[i].w; all += near;
    }
    return sum / all;
  }
  // A river is a rolled strand laid along its bed, and fatter the more it carries.
  float strand(float near, float bank, float high) {
    return (0.0021 + 0.0008 * high) * pow(smoothstep(bank - 0.09, bank + 0.16, near), 0.75);
  }
  float bankAt(float high) { return 0.5 - high * (high > 0.0 ? 0.42 : 0.18); }`;

// The real clouds overhead, as `weather.ts` reads them: two hours and how far it is from one to the other. They part
// where they would come between you and the place you are looking at, and `gathered` runs from 0 to 1 as they first form.
export const CLOUD_BASE = 0.034;
export const overhead = `
  uniform sampler2D skyA; uniform sampler2D skyB; uniform float skyBetween; uniform float gathered;
  uniform vec3 eye; uniform vec3 subject; uniform vec2 clearing;
  const float CUT = 0.3;
  vec2 cloudAt(vec3 dir, float lod) {
    vec2 uv = uvOf(dir);
    vec2 sky = mix(textureLod(skyA, uv, lod).rg, textureLod(skyB, uv, lod).rg, skyBetween);
    vec3 point = dir * 1.045;
    vec3 along = subject - eye;
    float parted = smoothstep(clearing.x, clearing.y, distance(point, eye + along * clamp(dot(point - eye, along) / dot(along, along), 0.0, 1.0)));
    return vec2((sky.r - (1.0 - min(parted, gathered)) * 0.9 - CUT) / (1.0 - CUT), sky.g - 0.502);
  }`;

// Soft studio light from over the left shoulder, on clay as matte as it comes: nothing glints, the light wraps round
// every form, and the shade is a deeper tone of the clay's own colour.
export const studio = `
  uniform vec3 key;
  vec3 shine(vec3 albedo, vec3 normal, float shadow) {
    vec3 view = normalize(cameraPosition - vWorld);
    float facing = dot(normal, key);
    float seen = max(dot(normal, view), 0.0);
    float towards = clamp((facing + 0.28) / 1.28, 0.0, 1.0);
    // A rough surface scatters light back the way it came, which flattens it a little (Oren and Nayar's model).
    float back = dot(key, view) - facing * seen;
    towards *= 0.9 + 0.22 * back / (back > 0.0 ? max(max(facing, seen), 0.25) : 1.0);
    float lit = clamp(towards, 0.0, 1.0) * shadow;
    // Together they stay near 1, or pale clay would burn out to plain white.
    vec3 soft = mix(vec3(0.27, 0.26, 0.325), vec3(0.47, 0.465, 0.47), facing * 0.5 + 0.5);
    return pow(albedo, vec3(1.0 + 0.16 * (1.0 - lit))) * (soft + vec3(0.74, 0.71, 0.65) * lit);
  }`;

/**
 * A shadow laid over the clay deepens the colour under it and never paints over it. Shadows are drawn straight after
 * the ground and before whatever stands on it, or they would climb up its feet: see AFTER_GROUND.
 */
export const shadeOver = `
  vec4 shadeOver(float dark) { return vec4(vec3(0.34, 0.36, 0.47) * dark, dark); }`;
export const AFTER_GROUND = -2;
export const multiplies = { depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true } as const;

/** How far around a point the ground's height is blended, in globe radii. */
const BLEND = '0.0042';
export const clayVertex = `
  uniform sampler2D shapeMap; uniform mat3 facing; uniform float reach;
  varying vec3 vWorld;
  ${common}
  ${poking}
  ${snowy}
  ${flowing}
  // The height, blended with its surroundings in a circle. Read straight from the map, slanting cliffs come out in steps.
  float smoothed(vec3 dir) {
    vec2 uv = uvOf(dir);
    vec2 size = ${BLEND} / vec2(2.0 * PI * max(length(dir.xz), 0.05), PI);
    float sum = textureLod(shapeMap, uv, 0.5).r * 0.16;
    for (int i = 0; i < 6; i++) {
      float a = float(i) * PI / 3.0;
      sum += textureLod(shapeMap, uv + vec2(cos(a), sin(a)) * size, 0.5).r * 0.07
        + textureLod(shapeMap, uv + vec2(cos(a + 0.52), sin(a + 0.52)) * size * 0.5, 0.5).r * 0.07;
    }
    return sum;
  }
  void main() {
    // See groundMesh: x and y are a direction along the ground, and z how far out to go.
    float away = position.z * reach;
    vec3 dir = normalize(facing * vec3(position.xy * sin(away), cos(away)));
    float height = smoothed(dir) * SPAN + LOW;
    // A river keeps itself a way open through the snow.
    float dry = smoothstep(0.002, 0.0095, height);
    float snow = snowTop(dir, dry);
    float near = dry > 0.0 ? curved(shapeMap, uvOf(dir), 1.0).b : 0.0;
    if (near > 0.01) {
      float high = running(dir), bank = bankAt(high);
      snow *= 1.0 - dry * smoothstep(bank - 0.46, bank - 0.05, near);
      height += dry * strand(near, bank, high);
    }
    height += snow;
    vWorld = (modelMatrix * vec4(dir * (1.0 + height - poked(dir) * pokeDeep), 1.0)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
  }`;

/**
 * The ground: a round sheet laid over just the part of the globe you can see, with its middle right below the camera.
 * All its corners go where you are looking, so a coast stays smooth up close. `aimGround` says where that is.
 */
export function groundMesh(rings: number, sides: number) {
  const corners = new Float32Array((rings * sides + 1) * 3);
  const faces = new Uint32Array(((rings - 1) * 2 + 1) * sides * 3);
  let n = 0;
  for (let r = 1; r <= rings; r++) for (let i = 0; i < sides; i++) {
    // Every other ring is turned half a step, which makes the triangles even.
    const angle = (i + (r % 2) / 2) / sides * Math.PI * 2;
    corners.set([Math.cos(angle), Math.sin(angle), r / rings], (1 + (r - 1) * sides + i) * 3);
    const next = (i + 1) % sides;
    const outer = 1 + (r - 1) * sides;
    if (r === 1) { faces.set([0, outer + i, outer + next], n); n += 3; continue; }
    const inner = outer - sides;
    // Which way each square is cut depends on which of its rings is the turned one.
    faces.set(r % 2
      ? [inner + i, outer + i, inner + next, inner + next, outer + i, outer + next]
      : [inner + i, outer + i, outer + next, inner + i, outer + next, inner + next], n);
    n += 6;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(corners, 3));
  geometry.setIndex(new THREE.BufferAttribute(faces, 1));
  return geometry;
}

const pole = new THREE.Vector3(0, 1, 0);
const [east, north, out] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
export function aimGround(facing: THREE.Matrix3, reach: { value: number }, eye: THREE.Vector3) {
  out.copy(eye).normalize();
  east.crossVectors(pole, out);
  if (east.lengthSq() < 1e-6) east.set(1, 0, 0); else east.normalize();
  north.crossVectors(out, east);
  facing.set(east.x, north.x, out.x, east.y, north.y, out.y, east.z, north.z, out.z);
  // To the horizon, and on behind it as far as the highest land shows over the top.
  reach.value = Math.acos(Math.min(1, 1 / eye.length())) + 0.28;
}

// A repeating picture of clay, pressed on from three sides so it never pinches at the poles. Each side is
// turned the right way up, so the shading painted into the clay keeps coming from the top left. Up close it is pressed on
// again, smaller, rather than stretched: one turns into the next, so it is as sharp as the picture at any distance.
export const pressed = `
  vec3 pressedOn(sampler2D tile, vec3 p, vec3 px, vec3 py, vec3 dir, vec3 weight) {
    vec3 side = sign(dir) + vec3(equal(dir, vec3(0.0)));
    vec3 sum = vec3(0.0); float used = 0.0;
    if (weight.x > 0.02) { sum += textureGrad(tile, vec2(-p.z * side.x, p.y), vec2(-px.z * side.x, px.y), vec2(-py.z * side.x, py.y)).rgb * weight.x; used += weight.x; }
    if (weight.y > 0.02) { sum += textureGrad(tile, vec2(p.x, -p.z * side.y), vec2(px.x, -px.z * side.y), vec2(py.x, -py.z * side.y)).rgb * weight.y; used += weight.y; }
    if (weight.z > 0.02) { sum += textureGrad(tile, vec2(p.x * side.z, p.y), vec2(px.x * side.z, px.y), vec2(py.x * side.z, py.y)).rgb * weight.z; used += weight.z; }
    return sum / used;
  }
  // How many times over it has to be halved for its dots to be no bigger than the screen's.
  float halvings(sampler2D tile, vec3 px, vec3 py) {
    float across = float(textureSize(tile, 0).x);
    return clamp(-0.5 * log2(max(max(dot(px, px), dot(py, py)) * across * across, 1e-9)) - 0.2, 0.0, 6.0);
  }
  vec3 clay(sampler2D tile, vec3 p, vec3 px, vec3 py, vec3 dir, vec3 weight) {
    float nearer = halvings(tile, px, py);
    float size = floor(nearer), on = smoothstep(0.15, 0.85, nearer - size);
    vec3 sum = vec3(0.0);
    for (float n = 0.0; n < 2.0; n++) {
      float share = n > 0.5 ? on : 1.0 - on;
      if (share < 0.01) continue;
      float times = exp2(size + n);
      sum += share * pressedOn(tile, p * times + (size + n) * vec3(0.37, 0.21, 0.53), px * times, py * times, dir, weight);
    }
    return sum / (on < 0.01 ? 1.0 - on : on > 0.99 ? on : 1.0);
  }`;

export const clayFragment = `
  uniform sampler2D shapeMap; uniform sampler2D mixMap;
  uniform sampler2D seaClay; uniform sampler2D landClay; uniform sampler2D dryClay; uniform sampler2D rockClay; uniform sampler2D snowClay;
  uniform sampler2D coastClay; uniform sampler2D forestClay; uniform sampler2D sandClay; uniform sampler2D glacialClay;
  uniform vec3 boil;
  varying vec3 vWorld;
  ${SHEET}
  ${common}
  ${studio}
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) {
    vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }

  ${pressed}
  ${poking}
  ${overhead}
  ${snowy}
  ${flowing}
  // Where one clay lies on another the edge is clean, however near you come. The second number is how much of it one dot covers.
  vec4 cut(vec4 amount, vec4 soft) { return smoothstep(0.5 - soft, 0.5 + soft, amount); }
  // The thin dark line where the edge of a piece meets the one below, in squares of the map, and the faint shade around it.
  vec4 pinched(vec4 amount) { vec4 off = max(0.5 - amount, 0.0) * 5.5; return (0.62 * exp(-off * off * 9.0) + 0.16 * exp(-off * 1.1)) * smoothstep(0.02, 0.1, amount); }
  // How its edge is rolled over: round, and soon flat on top.
  float lips(vec4 laid) {
    vec4 in_ = clamp((vec4(laid.r * 2.0 - 1.0, laid.g, laid.b, 1.0 - laid.r * 2.0) - 0.48) / 0.3, 0.0, 1.0);
    return dot(sqrt(in_ * (2.0 - in_)), vec4(0.0013, 0.0013, 0.0011, 0.0009));
  }

  void main() {
    vec3 dir = normalize(vWorld);
    vec3 weight = pow(abs(dir), vec3(8.0));
    weight /= weight.x + weight.y + weight.z;

    // Edges wander in slow bends, as if pushed into place by hand. Any finer and a coast looks sawn.
    vec3 nudged = normalize(dir + (vec3(noise(dir * 48.0), noise(dir * 48.0 + 7.0), noise(dir * 48.0 + 13.0)) - 0.5) * 0.0018);
    vec2 uv = uvOf(nudged);
    // The maps join at the back of the world; without this a line of the smallest mipmap shows there.
    vec2 dx = dFdx(uv); vec2 dy = dFdy(uv);
    dx.x -= floor(dx.x + 0.5); dy.x -= floor(dy.x + 0.5);
    vec4 shape = textureGrad(shapeMap, uv, dx, dy);
    vec4 laid = textureGrad(mixMap, uv, dx, dy);
    float magnified = log2(max(length(dx * vec2(4096.0, 2048.0)), length(dy * vec2(4096.0, 2048.0))));
    float lod = max(0.0, magnified);

    // How far inland this is, in pixels of the map, which keeps the coast crisp up close.
    float inland = (shape.g * 255.0 - 128.0) / 16.0;
    // The map counts whole squares, so up close a slanting coast is a staircase. Averaged in a circle, it is smooth.
    float close = 1.0 - smoothstep(1.0, 2.2, lod);
    float curvy = 1.0 - smoothstep(2.6, 4.0, lod);
    if (curvy > 0.0) {
      shape = mix(shape, curved(shapeMap, uv, lod), curvy);
      laid = mix(laid, curved(mixMap, uv, lod), curvy);
    }
    float rounded = 0.0;
    vec2 circle = vec2(0.0036) / vec2(2.0 * PI * max(length(dir.xz), 0.05), PI);
    if (close > 0.0 && abs(inland) < 5.0) {
      for (int i = 0; i < 8; i++) {
        float a = (float(i) + 0.5) * PI / 4.0;
        vec2 to = vec2(cos(a), sin(a)) * circle;
        rounded += textureLod(shapeMap, uv + to, 0.7).g + textureLod(shapeMap, uv + to.yx * vec2(-0.5, 0.5) * circle / circle.yx, 0.7).g;
      }
      rounded = (rounded / 16.0 * 255.0 - 128.0) / 16.0;
      inland = mix(inland, rounded, close * (1.0 - smoothstep(3.0, 5.0, abs(inland))));
    }
    float soft = clamp(fwidth(inland), 0.05, 2.0);
    float land = smoothstep(-soft, soft, inland);

    // The rounded shoulders of every slab, from how the thickness changes around this point.
    float ring = max(length(dir.xz), 0.05);
    vec3 east = normalize(vec3(dir.z, 0.0, -dir.x));
    vec3 north = cross(dir, east);
    const float e = 0.0024;
    vec2 du = vec2(e / (2.0 * PI * ring), 0.0); vec2 dv = vec2(0.0, e / PI);
    vec3 slope = (east * (textureLod(shapeMap, uv + du, lod).r - textureLod(shapeMap, uv - du, lod).r)
      + north * (textureLod(shapeMap, uv + dv, lod).r - textureLod(shapeMap, uv - dv, lod).r)) * SPAN / (2.0 * e);
    if (curvy > 0.0) slope = mix(slope, (east * (curved(shapeMap, uv + du, lod).r - curved(shapeMap, uv - du, lod).r)
      + north * (curved(shapeMap, uv + dv, lod).r - curved(shapeMap, uv - dv, lod).r)) * SPAN / (2.0 * e), curvy);

    // White clay patted on over whatever is there, and rolled over at its edge.
    float lying = 0.0, floe = 0.0, skirt = 0.0, deep = 0.0;
    float soften = max(0.0, lod - 1.0);
    if (!bare(uv, soften)) {
      vec3 lies = curved(snowfall, uv, soften).rgb;
      if (lies.r + lies.g > 0.02) {
        float crisp = clamp(0.06 * exp2(magnified), 0.006, 0.2);
        vec2 on = smoothstep(vec2(0.42 - crisp), vec2(0.42 + crisp), lies.rg) * settled;
        lying = on.x; floe = on.y; deep = lies.b;
        float some = mix(lies.g, lies.r, land);
        // The dark line where it meets the ground.
        skirt = mix(smoothstep(0.2, 0.42, some), 0.8 * smoothstep(0.375, 0.415, some) + 0.5 * smoothstep(0.26, 0.42, some), close) * settled;
        if (some > 0.2 && some < 0.97) {
          vec2 su = du * 0.75, sv = dv * 0.75;
          slope = slope * (1.0 - 0.5 * on.x * land) + (east * (slab(curved(snowfall, uv + su, soften).rgb, land) - slab(curved(snowfall, uv - su, soften).rgb, land))
            + north * (slab(curved(snowfall, uv + sv, soften).rgb, land) - slab(curved(snowfall, uv - sv, soften).rgb, land))) / (1.5 * e);
        }
        // Deep snow fills in the lie of the land.
        slope *= 1.0 - 0.35 * lying * land * deep;
      }
    }

    // Where a river's edge is today. Close to it is crisp, and a full river bulges.
    float high = 0.0, river = 0.0, bed = 0.0, seam = 0.0;
    if (shape.b > 0.01 && land > 0.0) {
      high = running(dir);
      float bank = bankAt(high) * mix(1.0, 0.72, smoothstep(0.8, 2.6, lod));
      float crisp = clamp(0.09 * exp2(magnified), 0.008, 0.14);
      bank = max(bank, crisp + 0.02);
      river = smoothstep(bank - crisp, bank + crisp, shape.b);
      bed = smoothstep(0.45, 0.55, shape.b) * smoothstep(0.1, 0.4, -high);
      float off = max(bank - shape.b, 0.0) * 5.5;
      seam = close * (1.2 * exp(-off * off * 9.0) + 0.3 * exp(-off * 1.1)) * smoothstep(0.02, 0.1, shape.b);
      if (close > 0.0 && shape.b > bank - 0.1) {
        vec4 by = vec4(curved(shapeMap, uv + du, lod).b, curved(shapeMap, uv - du, lod).b, curved(shapeMap, uv + dv, lod).b, curved(shapeMap, uv - dv, lod).b);
        slope += close * land * (east * (strand(by.x, bank, high) - strand(by.y, bank, high)) + north * (strand(by.z, bank, high) - strand(by.w, bank, high))) / (2.0 * e);
      }
    }

    // The gold, the rock, the sand and the forest: how near the edge of each this is, and which of them it is under.
    vec4 pieces = vec4(max(laid.r * 2.0 - 1.0, 0.0), laid.g, laid.b, max(1.0 - laid.r * 2.0, 0.0));
    vec4 covers = cut(pieces, clamp(fwidth(pieces) * 0.8, 0.006, 0.45));
    if (close > 0.0 && land > 0.0 && any(greaterThan(pieces * (1.0 - pieces), vec4(0.02)))) {
      vec2 lu = du * 0.45, lv = dv * 0.45;
      slope += close * land * (1.0 - lying) * (east * (lips(curved(mixMap, uv + lu, lod)) - lips(curved(mixMap, uv - lu, lod)))
        + north * (lips(curved(mixMap, uv + lv, lod)) - lips(curved(mixMap, uv - lv, lod)))) / (0.9 * e);
    }

    // The sides of a thumbprint.
    float dent = 0.0;
    for (int i = 0; i < 4; i++) {
      vec3 off = dir - pokes[i].xyz;
      float near = pokes[i].w * exp(-dot(off, off) / (pokeWide * pokeWide));
      dent += near;
      slope += off * near * 2.0 * pokeDeep / (pokeWide * pokeWide);
    }

    // From afar the land is calmer, as the eye rests on whole shapes and not on every dent.
    slope *= mix(1.0, 0.8, smoothstep(0.6, 2.4, lod));
    vec3 normal = normalize(dir - slope * 1.15);

    // Soft shadow from the clay standing between here and the light.
    float here = shape.r * SPAN + LOW;
    vec3 across = key - dir * dot(key, dir);
    float level = max(length(across), 0.001);
    float climb = max(dot(key, dir) / level, 0.0) * 0.5;
    across /= level;
    float shade = 0.0;
    for (int i = 1; i <= 5; i++) {
      // The further off what stands in the way, the softer the edge of its shadow.
      float step_ = 0.0027 * float(i);
      float there = textureLod(shapeMap, uvOf(normalize(dir + across * step_)), max(lod, 0.8 + 0.3 * float(i))).r * SPAN + LOW;
      shade = max(shade, smoothstep(-0.0004, 0.0019 + 0.16 * step_, there - here - step_ * climb) * (1.0 - 0.07 * float(i)));
    }

    // The snow throws one too, just past its edge.
    if (skirt > 0.0 && lying < 0.99) shade = max(shade, 0.85 * smoothstep(0.42, 0.62, textureLod(snowfall, uvOf(normalize(dir + across * 0.0042)), soften).r) * settled * land * (1.0 - lying));

    // Your clay, a tile about a fifth of the way from the equator to the pole across.
    vec3 p = dir * 2.8 + vec3(0.37, 0.61, 0.19); vec3 px = dFdx(p); vec3 py = dFdy(p);
    float ice = 1.0 - laid.a;
    // Your green clay again, closer to: its strokes lighten and darken the land up close, and even out from afar.
    float strokes = dot(clay(landClay, p * 3.3 + 0.19, px * 3.3, py * 3.3, dir, weight), vec3(0.3, 0.6, 0.1)) / 0.341 - 1.0;
    strokes *= 1.0 - 0.6 * smoothstep(0.6, 2.4, lod);
    float yellow = covers.x, stony = covers.y, woods = 0.9 * covers.w * (1.0 - ice);
    // The sea is one broad sheet: bigger strokes than on land, and calmer.
    // Its finest lines are rubbed out, up close too, for a clean surface between the creases.
    vec3 rubbed = vec3(0.0035);
    vec3 blue = mix(vec3(0.045, 0.19, 0.66), clay(seaClay, p * 0.65, px * 0.65 + rubbed * 3.0 * weight.zxy, py * 0.65 + rubbed * 3.0 * weight.yzx, dir, weight), 0.72);

    vec3 ground = clay(landClay, p, px, py, dir, weight) * vec3(1.08, 1.06, 1.8);
    // The forest clay is pressed on smaller than the rest, so its puffs read as treetops.
    if (woods > 0.004) ground = mix(ground, clay(forestClay, p * 1.8, px * 1.8, py * 1.8, dir, weight) * vec3(5.0, 3.5, 2.0), woods * 0.85);
    if (yellow > 0.004) {
      vec3 dry = clay(dryClay, p, px, py, dir, weight) * vec3(1.1, 1.3, 2.2);
      if (laid.b > 0.004) dry = mix(dry, clay(sandClay, p, px, py, dir, weight), 0.9 * covers.z);
      ground = mix(ground, dry, yellow);
    }
    if (stony > 0.004) ground = mix(ground, clay(rockClay, p, px, py, dir, weight), stony);
    vec4 creases = pinched(pieces) * (1.0 - covers) * vec4(1.0, 1.0, 1.0, 0.7);
    float crease = max(max(creases.x, creases.y), max(creases.z, creases.w)) * (1.0 - smoothstep(1.2, 3.0, lod)) * (1.0 - ice);
    ground = pow(ground, vec3(1.0 + 0.5 * crease)) * (1.0 - 0.8 * crease);
    // What a low river leaves bare.
    if (bed > 0.004) ground = mix(ground, clay(dryClay, p, px, py, dir, weight) * vec3(0.62, 0.66, 1.25), 0.7 * bed);
    // The ground shows through a dusting, and the darkness of the trees through all but the deepest snow.
    ground *= 1.0 - 0.4 * skirt * (1.0 - lying);
    if (lying > 0.004) ground = mix(ground, white(clay(snowClay, p, px, py, dir, weight)), lying * mix(0.93, 1.0, smoothstep(0.1, 0.32, deep)) * (1.0 - 0.25 * woods * (1.0 - deep)));
    // A river is a length of blue pressed in: a clean edge close to, with a seam along it.
    ground = mix(ground * (1.0 - 0.45 * seam), blue * 0.96, river);
    if (ice > 0.004) {
      vec3 frost = white(clay(snowClay, p, px, py, dir, weight));
      // Blue where the ice meets the water.
      float rim = 1.0 - smoothstep(1.0, 7.0, inland);
      if (rim > 0.004) frost = mix(frost, clay(glacialClay, p, px, py, dir, weight), rim);
      ground = mix(ground, frost, ice);
    }

    vec3 sea = blue * mix(vec3(0.82), vec3(1.5, 1.35, 1.12), shape.b);
    // Turquoise in the shallows, but only a breath of it.
    float shallow = smoothstep(-7.0, -1.5, inland) * (1.0 - land * land);
    if (shallow > 0.004) sea = mix(sea, clay(coastClay, p, px, py, dir, weight), 0.1 * shallow);
    // Ice on the water keeps some blue in it, so the land still shows.
    if (floe > 0.004) sea = mix(sea, mix(clay(glacialClay, p, px, py, dir, weight), white(clay(snowClay, p, px, py, dir, weight)), 0.4) * vec3(0.78, 0.9, 1.0), floe);
    // The slab presses a crease into the sea where they meet: deep blue, as the clay in it is still blue.
    sea *= mix(vec3(0.34, 0.4, 0.56), vec3(1.0), mix(smoothstep(0.0, 5.5, -inland), 1.0 - 0.75 * exp(inland * 1.1) - 0.25 * exp(inland * 0.3), close));
    vec3 color = mix(sea, ground, land);
    // Shade collects in the creases, where the clay is lower than what surrounds it.
    float low = textureLod(shapeMap, uv, lod).r;
    float hollow = clamp((textureLod(shapeMap, uv, lod + 3.0).r - low) * SPAN / 0.004, 0.0, 1.0);
    float valley = clamp((textureLod(shapeMap, uv, max(lod, 1.0) + 4.6).r - low) * SPAN / 0.007, 0.0, 1.0);
    float shut = (0.55 * hollow + 0.45 * valley) * land;
    shut *= mix(1.0, 0.55, close);
    color = pow(color, vec3(1.0 + 0.22 * shut)) * (1.0 - 0.24 * shut);
    color *= 1.0 - 0.22 * clamp(dent, 0.0, 1.0);
    color *= 1.0 + strokes * mix(0.15, mix(0.4, 0.2, close), land) * (1.0 - max(0.6 * ice, 0.8 * mix(floe, lying, land)));
    // The shadow of the clouds, thrown away from the light.
    if (gathered > 0.0) color *= mix(vec3(1.0), vec3(0.55, 0.57, 0.67), smoothstep(-0.24, 0.2, cloudAt(normalize(dir + across * 0.03), 1.5).x));
    float grain = (noise(dir * 650.0 + boil) - 0.5) * (1.0 - smoothstep(0.4, 1.4, length(fwidth(dir)) * 650.0));
    color *= 1.0 + 0.05 * grain;
    // Smooth clay, with a few sharp creases in it.
    float open; vec3 worked = sheetSlope(dir * 3.1 + 0.2, weight, open);
    normal = normalize(normal - (worked - dir * dot(dir, worked)) * mix(0.34, 0.42, land));
    color *= mix(1.0, open, 0.6);
    // Nearer to, the smaller marks of the same hands come up out of it.
    if (close > 0.01) {
      float nearly; vec3 small = sheetSlope(dir * 10.3 + 0.47, weight, nearly);
      normal = normalize(normal - (small - dir * dot(dir, small)) * mix(0.16, 0.34, land) * close);
      color *= mix(1.0, nearly, mix(0.3, 0.55, land) * close);
      // And right down by it, the finest: the strokes of a fingertip.
      float nearest = 1.0 - smoothstep(-2.2, -0.4, magnified);
      if (nearest > 0.01) {
        float fine = dot(clay(landClay, p * 11.0 + 0.43, px * 11.0, py * 11.0, dir, weight), vec3(0.3, 0.6, 0.1)) / 0.341 - 1.0;
        vec3 tiny = sheetSlope(dir * 29.0 + 0.11, weight, nearly);
        normal = normalize(normal - (tiny - dir * dot(dir, tiny)) * mix(0.1, 0.24, land) * nearest);
        color *= (1.0 + fine * mix(0.08, 0.26, land) * nearest) * mix(1.0, nearly, mix(0.15, 0.4, land) * nearest);
      }
    }
    // The ball darkens as it turns away, as in a studio photograph.
    color *= mix(0.74, 1.0, smoothstep(0.0, 0.55, dot(dir, normalize(cameraPosition - vWorld))));

    gl_FragColor = vec4(shine(color, normal, 1.0 - 0.5 * shade), 1.0);
    #include <colorspace_fragment>
  }`;

const propVertex = `
  uniform sampler2D shapeMap; uniform vec2 dance;
  varying vec3 vWorld; varying vec3 vFace; varying vec3 vShape; varying vec3 vShade; varying float vSnow;
  ${common}
  ${poking}
  ${snowy}
  float groundAt(vec3 dir) { return textureLod(shapeMap, uvOf(dir), 2.0).r * SPAN; }
  void main() {
    vec3 outward = normalize(instanceMatrix[3].xyz);
    float push = poked(outward);
    float squash = clamp(push, -0.6, 1.2) + dance.x * 0.3 * sin(dance.y + float(gl_InstanceID) * 2.1);
    vec4 world = modelMatrix * instanceMatrix * vec4(position * vec3(1.0 + 0.3 * squash, 1.0 - 0.55 * squash, 1.0 + 0.3 * squash), 1.0);
    // Its foot is pressed on all round, downhill as well, so it never hangs over the edge of what it stands on.
    world.xyz += outward * clamp(groundAt(normalize(world.xyz)) - groundAt(outward), -0.016, 0.004) * (1.0 - smoothstep(0.0, 0.75, position.y));
    // It goes down with the ground.
    world.xyz -= outward * push * pokeDeep;
    vWorld = world.xyz;
    vFace = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    vShape = position;
    vSnow = snowOn(outward);
    // No two are quite the same shade.
    vShade = color * (0.9 + 0.2 * fract(float(gl_InstanceID) * 0.618));
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

const propFragment = `
  uniform sampler2D body; uniform sampler2D snowClay; uniform float snowLine; uniform vec3 tint;
  varying vec3 vWorld; varying vec3 vFace; varying vec3 vShape; varying vec3 vShade; varying float vSnow;
  ${WHITE}
  ${SHEET}
  ${studio}
  ${pressed}
  void main() {
    vec3 dir = normalize(vWorld);
    vec3 weight = pow(abs(dir), vec3(8.0));
    weight /= weight.x + weight.y + weight.z;
    vec3 p = vWorld * 11.0; vec3 px = dFdx(p); vec3 py = dFdy(p);
    // The snow runs down in fat fingers.
    float drip = 0.34 * pow(max(cos(atan(vShape.x, vShape.z) * 5.0), 0.0), 2.0);
    // Where the ground is white too, it reaches well down the sides.
    float over = vShape.y - min(snowLine, vSnow > 0.01 ? mix(1.9, 0.62, vSnow) : 9.0) + drip;
    float crisp = max(fwidth(over), 0.004);
    float snow = smoothstep(-crisp, crisp, over);
    vec3 face = normalize(vFace);
    // The same smooth, creased clay as the ground.
    float open; vec3 worked = sheetSlope(vWorld * 15.0 + 0.31, threeSides(face, 5.0), open);
    // The snow is a thick piece of its own: it rolls over at its edge, and shades the rock just under it.
    float brim = snow * (1.0 - smoothstep(0.0, 0.13, over));
    vec3 normal = normalize(face - worked * 0.8 - dir * 0.55 * brim);
    vec3 rocky = clay(body, p, px, py, dir, weight) * tint * vShade * mix(0.6, 1.0, smoothstep(0.0, 0.12, -over));
    vec3 albedo = mix(rocky, white(clay(snowClay, p, px, py, dir, weight)), snow) * mix(1.0, open, 0.75);
    // Darker where it meets the ground.
    albedo *= mix(0.76, 1.0, smoothstep(-0.2, 0.55, vShape.y));
    gl_FragColor = vec4(shine(albedo, normal, 1.0), 1.0);
    #include <colorspace_fragment>
  }`;

/** Gives every corner of a shape a shade: 1 is the clay's own colour. */
function shaded(geometry: THREE.BufferGeometry, shade: (index: number) => number = () => 1) {
  const count = geometry.getAttribute('position').count;
  const colours = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colours.fill(shade(i), i * 3, i * 3 + 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  return geometry;
}

// The trees are your pictures of them, stood up facing you.
const treeVertex = `
  attribute float kind; uniform vec2 dance;
  varying vec2 vUv; varying vec3 vWorld; varying vec3 vOut; varying float vRise; varying float vShade; varying vec3 vRound; varying float vSnow;
  ${common}
  ${poking}
  ${snowy}
  void main() {
    vRise = position.y;
    // No two are quite the same shade.
    vShade = 0.86 + 0.26 * fract(float(gl_InstanceID) * 0.618);
    vWorld = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    vOut = normalize(vWorld);
    vSnow = snowOn(vOut);
    float push = poked(vOut);
    vWorld += vOut * (snowTop(vOut, 1.0) * 0.8 - push * pokeDeep);
    vec4 at = viewMatrix * vec4(vWorld, 1.0);
    vec3 normal = normalize(mat3(viewMatrix) * vOut);
    // Upright on the screen near the middle of the globe, leaning out with the curve towards its edge.
    vec2 up = normal.xy + vec2(0.0, 1.6 * max(normal.z, 0.0));
    float stand = length(up);
    up /= max(stand, 0.001);
    float size = length(instanceMatrix[0].xyz) * smoothstep(0.0, 0.35, stand);
    // The far side of the world keeps its trees to itself.
    if (dot(normal, normalize(-at.xyz)) < -0.15) size = 0.0;
    float beat = dance.y + float(gl_InstanceID) * 0.7;
    float squash = clamp(push, -0.6, 1.2) + dance.x * 0.25 * sin(beat);
    vec2 beside = vec2(up.y, -up.x);
    // Lit as if it were round.
    vRound = vOut + transpose(mat3(viewMatrix)) * vec3(beside * position.x * 1.7, 0.45);
    vec2 offset = (beside * (position.x * (1.0 + 0.35 * squash) + position.y * dance.x * 0.3 * sin(beat * 0.5)) + up * position.y * (1.0 - 0.6 * squash)) * size;
    at.xy += offset;
    // Each one is brought forward along the line of sight as a whole, so the ground doesn't cut into it and
    // the trees in front of a forest stay in front of the ones behind.
    float tilt = max(-normal.y, 0.0) / max(normal.z, 0.35);
    at.xyz *= 1.0 - size * (0.6 + tilt) / length(at.xyz);
    vUv = (vec2(mod(kind, 4.0), 1.0 - floor(kind / 4.0)) + vec2(position.x + 0.5, position.y)) / vec2(4.0, 2.0);
    gl_Position = projectionMatrix * at;
  }`;

const treeFragment = `
  uniform sampler2D sheet;
  varying vec2 vUv; varying vec3 vWorld; varying vec3 vOut; varying float vRise; varying float vShade; varying vec3 vRound; varying float vSnow;
  ${studio}
  void main() {
    vec4 picture = texture2D(sheet, vUv);
    // A crisp edge however small the tree is.
    float edge = (picture.a - 0.5) / max(fwidth(picture.a), 0.02) + 0.5;
    if (edge < 0.05) discard;
    // Darker down among the trunks, as it is inside a forest.
    vec3 albedo = picture.rgb / max(picture.a, 0.001) * vShade * mix(0.72, 1.05, smoothstep(0.05, 0.55, vRise));
    // Snow sits on top of every bough, where the clay catches the light.
    float bough = dot(albedo, vec3(0.3, 0.6, 0.1));
    albedo = mix(albedo, vec3(0.76, 0.79, 0.84) * (0.72 + 0.28 * smoothstep(0.02, 0.2, bough)), vSnow * smoothstep(0.02, 0.13, bough) * smoothstep(0.12, 0.75, vRise) * 0.9);
    gl_FragColor = vec4(shine(albedo, normalize(vRound), 1.0), min(edge, 1.0));
    #include <colorspace_fragment>
  }`;

/** A mound drawn up into a peak, with fat ridges twisting down to a spreading foot, and rounded over at the tip. */
function mountain() {
  // How far up each row of corners is. The lowest carries the slope on into the ground, so the foot never shows an edge.
  const rows = [-0.24, -0.1, 0, 0.04, 0.09, 0.15, 0.22, 0.3, 0.38, 0.46, 0.54, 0.62, 0.7, 0.77, 0.83, 0.88, 0.92, 0.955, 0.98, 0.994, 1];
  const SIDES = 84;
  const geometry = new THREE.CylinderGeometry(1, 1, 1, SIDES, rows.length - 1, true);
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  const ridges: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const up = rows[Math.round((position.getY(i) + 0.5) * (rows.length - 1))]!;
    const angle = Math.atan2(position.getX(i), position.getZ(i));
    const ridge = Math.cos(angle * 7 + up * 2.6);
    // It spreads out at the foot, as clay does when it is pressed down onto more clay.
    const lean = 0.13 + 0.82 * (1 - Math.max(0, up)) ** 1.25 + 0.16 * Math.exp(-7 * up);
    const tip = Math.sqrt(Math.max(0.0004, 1 - (Math.max(0, up - 0.86) / 0.14) ** 2));
    const radius = lean * (1 + 0.2 * ridge * Math.min(1, 1 - up) ** 0.5 * THREE.MathUtils.smoothstep(up, -0.3, 0.12)) * (1 + 0.12 * THREE.MathUtils.smoothstep(up, 0.5, 0.72)) * tip;
    position.setXYZ(i, Math.sin(angle) * radius, up * 1.5, Math.cos(angle) * radius);
    ridges.push(ridge);
  }
  geometry.computeVertexNormals();
  // Where the sheet of it meets itself, both edges lean the same way, or there would be a seam.
  const normal = geometry.getAttribute('normal') as THREE.BufferAttribute;
  const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let row = 0; row < rows.length; row++) {
    const [first, last] = [row * (SIDES + 1), row * (SIDES + 1) + SIDES];
    a.fromBufferAttribute(normal, first).add(b.fromBufferAttribute(normal, last)).normalize();
    for (const i of [first, last]) normal.setXYZ(i, a.x, a.y, a.z);
  }
  return shaded(geometry, i => 0.92 + 0.16 * ridges[i]!);
}

export interface ClayTiles {
  sea: THREE.Texture; land: THREE.Texture; dry: THREE.Texture; rock: THREE.Texture; snow: THREE.Texture;
  coast: THREE.Texture; slate: THREE.Texture; forest: THREE.Texture; sand: THREE.Texture; glacial: THREE.Texture;
}

/** How big a tree of size 1 is, in globe radii. */
const TREE = 0.0135;

/** The mountains and trees pressed onto the globe. `place` turns a latitude and longitude into a point. */
export function createProps(data: ClayProps, tiles: ClayTiles, sheet: THREE.Texture, shared: Moving, place: (lat: number, lon: number, radius: number) => THREE.Vector3) {
  const { shapeMap, gauges, snowfall, settled, key, pokes, pokeWide, pokeDeep, dance } = shared;
  const moving = { shapeMap, gauges, snowfall, settled, key, pokes, pokeWide, pokeDeep, dance };
  const group = new THREE.Group();
  const up = new THREE.Vector3(0, 1, 0);
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const spin = new THREE.Quaternion();
  const scale = new THREE.Vector3();

  const rock = mountain();
  const range = (body: THREE.Texture, tint: number, snow: number, grey: number) => {
    const list = data.peaks.filter(peak => peak[4] === snow && peak[5] === grey);
    const material = new THREE.ShaderMaterial({
      uniforms: { ...moving, sheet: smoothSheet, body: { value: body }, snowClay: { value: tiles.snow }, snowLine: { value: snow ? 1.02 : 9 }, tint: { value: new THREE.Vector3(tint, tint, tint) } },
      vertexShader: propVertex, fragmentShader: propFragment, vertexColors: true,
    });
    const mesh = new THREE.InstancedMesh(rock, material, list.length);
    const [wide, tall] = snow ? [0.019, 0.022] : [0.018, 0.018];
    list.forEach(([lat, lon, radius, size], i) => {
      turn.setFromUnitVectors(up, place(lat, lon, 1)).multiply(spin.setFromAxisAngle(up, i * 2.4));
      mesh.setMatrixAt(i, matrix.compose(place(lat, lon, radius - 0.0045), turn, scale.set(wide * size, tall * size, wide * size)));
    });
    group.add(mesh);
  };
  for (const snow of [1, 0]) {
    range(tiles.rock, 1, snow, 0);
    range(tiles.slate, 1.5, snow, 1);
  }

  const card = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  card.setAttribute('kind', new THREE.InstancedBufferAttribute(new Float32Array(data.trees.map(tree => tree[4])), 1));
  const trees = new THREE.InstancedMesh(card, new THREE.ShaderMaterial({
    uniforms: { ...moving, sheet: { value: sheet } }, vertexShader: treeVertex, fragmentShader: treeFragment, alphaToCoverage: true,
  }), data.trees.length);
  turn.identity();
  data.trees.forEach(([lat, lon, radius, size], i) => {
    trees.setMatrixAt(i, matrix.compose(place(lat, lon, radius - 0.0004), turn, scale.setScalar(TREE * size)));
  });
  // They are drawn wider than the flat cards three.js would measure.
  trees.frustumCulled = false;
  group.add(trees);
  return group;
}

/** A ball that has been rolled by hand, so not quite round. */
export function lumpy(radius: number, amount = 0.09) {
  const geometry = new THREE.SphereGeometry(radius, 40, 28);
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  const point = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i).divideScalar(radius);
    const bump = Math.sin(point.x * 4 + 1) * Math.sin(point.y * 5 + 2) * Math.sin(point.z * 4 + 3) + 0.4 * Math.sin(point.x * 11 + point.y * 9) * Math.sin(point.z * 10);
    point.multiplyScalar(radius * (1 + amount * bump));
    position.setXYZ(i, point.x, point.y, point.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}
