// The modelling-clay look: a raised clay globe with little mountains and trees, on a plain studio backdrop.
// scripts/balldrop-clay.mjs makes its maps.
import * as THREE from 'three';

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

type Moving = Record<'key' | 'pokes' | 'pokeWide' | 'pokeDeep' | 'dance', THREE.IUniform>;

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

// Soft studio light from over the left shoulder, with the waxy sheen of plasticine.
export const studio = `
  uniform vec3 key;
  vec3 shine(vec3 albedo, vec3 normal, float shadow) {
    vec3 view = normalize(cameraPosition - vWorld);
    float facing = dot(normal, key);
    float towards = clamp((facing + 0.2) / 1.2, 0.0, 1.0);
    vec3 soft = mix(vec3(0.3, 0.29, 0.4), vec3(0.6, 0.59, 0.58), facing * 0.5 + 0.5);
    vec3 lit = albedo * (soft + vec3(0.72, 0.69, 0.64) * towards * shadow);
    return lit + 0.04 * pow(max(dot(normal, normalize(key + view)), 0.0), 16.0) * shadow;
  }`;

/** How far around a point the ground's height is blended, in globe radii. */
const BLEND = '0.0042';
export const clayVertex = `
  uniform sampler2D shapeMap; uniform mat3 facing; uniform float reach;
  varying vec3 vWorld;
  ${common}
  ${poking}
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
    float height = smoothed(dir) * SPAN + LOW - poked(dir) * pokeDeep;
    vWorld = (modelMatrix * vec4(dir * (1.0 + height), 1.0)).xyz;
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
// turned the right way up, so the shading painted into the clay keeps coming from the top left.
export const pressed = `
  vec3 clay(sampler2D tile, vec3 p, vec3 px, vec3 py, vec3 dir, vec3 weight) {
    vec3 side = sign(dir) + vec3(equal(dir, vec3(0.0)));
    vec3 sum = vec3(0.0); float used = 0.0;
    if (weight.x > 0.02) { sum += textureGrad(tile, vec2(-p.z * side.x, p.y), vec2(-px.z * side.x, px.y), vec2(-py.z * side.x, py.y)).rgb * weight.x; used += weight.x; }
    if (weight.y > 0.02) { sum += textureGrad(tile, vec2(p.x, -p.z * side.y), vec2(px.x, -px.z * side.y), vec2(py.x, -py.z * side.y)).rgb * weight.y; used += weight.y; }
    if (weight.z > 0.02) { sum += textureGrad(tile, vec2(p.x * side.z, p.y), vec2(px.x * side.z, px.y), vec2(py.x * side.z, py.y)).rgb * weight.z; used += weight.z; }
    return sum / used;
  }`;

export const clayFragment = `
  uniform sampler2D shapeMap; uniform sampler2D mixMap;
  uniform sampler2D seaClay; uniform sampler2D landClay; uniform sampler2D dryClay; uniform sampler2D rockClay; uniform sampler2D snowClay;
  uniform sampler2D coastClay; uniform sampler2D forestClay; uniform sampler2D sandClay; uniform sampler2D glacialClay;
  uniform vec3 boil;
  varying vec3 vWorld;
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
    float lod = max(0.0, log2(max(length(dx * vec2(4096.0, 2048.0)), length(dy * vec2(4096.0, 2048.0)))));

    // How far inland this is, in pixels of the map, which keeps the coast crisp up close.
    float inland = (shape.g * 255.0 - 128.0) / 16.0;
    // The map counts whole squares, so up close a slanting coast is a staircase. Averaged in a circle, it is smooth.
    float close = 1.0 - smoothstep(1.0, 2.2, lod);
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

    // The sides of a thumbprint.
    float dent = 0.0;
    for (int i = 0; i < 4; i++) {
      vec3 off = dir - pokes[i].xyz;
      float near = pokes[i].w * exp(-dot(off, off) / (pokeWide * pokeWide));
      dent += near;
      slope += off * near * 2.0 * pokeDeep / (pokeWide * pokeWide);
    }

    vec3 normal = normalize(dir - slope * 1.15);

    // Soft shadow from the clay standing between here and the light.
    float here = shape.r * SPAN + LOW;
    vec3 across = key - dir * dot(key, dir);
    float level = max(length(across), 0.001);
    float climb = max(dot(key, dir) / level, 0.0) * 0.5;
    across /= level;
    float shade = 0.0;
    for (int i = 1; i <= 5; i++) {
      float step_ = 0.0026 * float(i);
      float there = textureLod(shapeMap, uvOf(normalize(dir + across * step_)), max(lod, 1.0)).r * SPAN + LOW;
      shade = max(shade, smoothstep(0.0, 0.0025, there - here - step_ * climb));
    }

    // Your clay, a tile about a fifth of the way from the equator to the pole across.
    vec3 p = dir * 2.8 + vec3(0.37, 0.61, 0.19); vec3 px = dFdx(p); vec3 py = dFdy(p);
    float ice = 1.0 - laid.a;
    float yellow = max(laid.r * 2.0 - 1.0, 0.0);
    float woods = max(1.0 - laid.r * 2.0, 0.0) * (1.0 - ice);
    // The sea is one broad sheet: bigger strokes than on land, and calmer.
    vec3 blue = mix(vec3(0.045, 0.19, 0.66), clay(seaClay, p * 0.65, px * 0.65, py * 0.65, dir, weight), 0.72);

    vec3 ground = clay(landClay, p, px, py, dir, weight) * vec3(1.08, 1.06, 1.8);
    // The forest clay is pressed on smaller than the rest, so its puffs read as treetops.
    if (woods > 0.004) ground = mix(ground, clay(forestClay, p * 1.8, px * 1.8, py * 1.8, dir, weight) * vec3(3.0, 2.4, 1.8), woods);
    if (yellow > 0.004) {
      vec3 dry = clay(dryClay, p, px, py, dir, weight) * vec3(1.1, 1.3, 2.2);
      if (laid.b > 0.004) dry = mix(dry, clay(sandClay, p, px, py, dir, weight), 0.85 * laid.b);
      ground = mix(ground, dry, yellow);
    }
    if (laid.g > 0.004) ground = mix(ground, clay(rockClay, p, px, py, dir, weight), laid.g);
    ground = mix(ground, blue * 0.92, shape.b);
    if (ice > 0.004) {
      vec3 frost = clay(snowClay, p, px, py, dir, weight);
      // Blue where the ice meets the water.
      float rim = 1.0 - smoothstep(1.0, 7.0, inland);
      if (rim > 0.004) frost = mix(frost, clay(glacialClay, p, px, py, dir, weight), rim);
      ground = mix(ground, frost, ice);
    }

    vec3 sea = blue * mix(vec3(0.82), vec3(1.5, 1.35, 1.12), shape.b);
    // Turquoise in the shallows, but only a breath of it.
    float shallow = smoothstep(-7.0, -1.5, inland) * (1.0 - land * land);
    if (shallow > 0.004) sea = mix(sea, clay(coastClay, p, px, py, dir, weight), 0.1 * shallow);
    // The slab presses a crease into the sea where they meet: deep blue, as the clay in it is still blue.
    sea *= mix(vec3(0.34, 0.4, 0.56), vec3(1.0), smoothstep(0.0, 5.5, -inland));
    vec3 color = mix(sea, ground, land);
    // Shade collects in the creases, where the clay is lower than what surrounds it.
    float hollow = (textureLod(shapeMap, uv, lod + 3.0).r - textureLod(shapeMap, uv, lod).r) * SPAN;
    color *= 1.0 - 0.3 * clamp(hollow / 0.004, 0.0, 1.0) * land;
    color *= 1.0 - 0.22 * clamp(dent, 0.0, 1.0);
    // The shadow of the clouds, thrown away from the light.
    if (gathered > 0.0) color *= mix(vec3(1.0), vec3(0.56, 0.6, 0.74), smoothstep(-0.16, 0.14, cloudAt(normalize(dir + across * 0.03), 1.5).x));
    float grain = (noise(dir * 650.0 + boil) - 0.5) * (1.0 - smoothstep(0.4, 1.4, length(fwidth(dir)) * 650.0));
    color *= 1.0 + 0.11 * grain;
    // The ball darkens as it turns away, as in a studio photograph.
    color *= mix(0.74, 1.0, smoothstep(0.0, 0.55, dot(dir, normalize(cameraPosition - vWorld))));

    gl_FragColor = vec4(shine(color, normal, 1.0 - 0.5 * shade), 1.0);
    #include <colorspace_fragment>
  }`;

const propVertex = `
  uniform vec2 dance;
  varying vec3 vWorld; varying vec3 vFace; varying vec3 vShape; varying vec3 vShade;
  ${poking}
  void main() {
    vec3 outward = normalize(instanceMatrix[3].xyz);
    float push = poked(outward);
    float squash = clamp(push, -0.6, 1.2) + dance.x * 0.3 * sin(dance.y + float(gl_InstanceID) * 2.1);
    vec4 world = modelMatrix * instanceMatrix * vec4(position * vec3(1.0 + 0.3 * squash, 1.0 - 0.55 * squash, 1.0 + 0.3 * squash), 1.0);
    // It goes down with the ground.
    world.xyz -= outward * push * pokeDeep;
    vWorld = world.xyz;
    vFace = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    vShape = position;
    // No two are quite the same shade.
    vShade = color * (0.9 + 0.2 * fract(float(gl_InstanceID) * 0.618));
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

const propFragment = `
  uniform sampler2D body; uniform sampler2D snowClay; uniform float snowLine; uniform vec3 tint;
  varying vec3 vWorld; varying vec3 vFace; varying vec3 vShape; varying vec3 vShade;
  ${studio}
  ${pressed}
  void main() {
    vec3 dir = normalize(vWorld);
    vec3 weight = pow(abs(dir), vec3(8.0));
    weight /= weight.x + weight.y + weight.z;
    vec3 p = vWorld * 11.0; vec3 px = dFdx(p); vec3 py = dFdy(p);
    // The snow runs down in fat fingers.
    float drip = 0.34 * pow(max(cos(atan(vShape.x, vShape.z) * 5.0), 0.0), 2.0);
    vec3 albedo = vShape.y > snowLine - drip ? clay(snowClay, p, px, py, dir, weight) : clay(body, p, px, py, dir, weight) * tint * vShade;
    // Darker where it meets the ground.
    albedo *= mix(0.68, 1.0, smoothstep(0.0, 0.55, vShape.y));
    gl_FragColor = vec4(shine(albedo, normalize(vFace), 1.0), 1.0);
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
  varying vec2 vUv; varying vec3 vWorld; varying vec3 vOut; varying float vRise; varying float vShade;
  ${poking}
  void main() {
    vRise = position.y;
    // No two are quite the same shade.
    vShade = 0.86 + 0.26 * fract(float(gl_InstanceID) * 0.618);
    vWorld = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    vOut = normalize(vWorld);
    float push = poked(vOut);
    vWorld -= vOut * push * pokeDeep;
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
  varying vec2 vUv; varying vec3 vWorld; varying vec3 vOut; varying float vRise; varying float vShade;
  ${studio}
  void main() {
    vec4 picture = texture2D(sheet, vUv);
    // A crisp edge however small the tree is.
    float edge = (picture.a - 0.5) / max(fwidth(picture.a), 0.02) + 0.5;
    if (edge < 0.05) discard;
    // Darker down among the trunks, as it is inside a forest.
    vec3 albedo = picture.rgb / max(picture.a, 0.001) * vShade * mix(0.72, 1.05, smoothstep(0.05, 0.55, vRise));
    gl_FragColor = vec4(shine(albedo, vOut, 1.0), min(edge, 1.0));
    #include <colorspace_fragment>
  }`;

/** A mound drawn up into a peak, with fat ridges twisting down to a spreading foot. */
function mountain() {
  const geometry = new THREE.CylinderGeometry(0.12, 1, 1.5, 28, 10).translate(0, 0.75, 0);
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  const ridges: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const up = position.getY(i) / 1.5;
    const angle = Math.atan2(x, z);
    const ridge = Math.cos(angle * 7 + up * 2.6);
    // How far out this corner was on the plain cone, then the same on the new outline.
    const share = Math.hypot(x, z) / (1 - 0.88 * up);
    const radius = share * (0.13 + 0.87 * (1 - up) ** 1.25) * (1 + 0.24 * ridge * (1 - up) ** 0.5) * (up > 0.62 ? 1.12 : 1);
    position.setXYZ(i, Math.sin(angle) * radius, position.getY(i), Math.cos(angle) * radius);
    ridges.push(ridge);
  }
  geometry.computeVertexNormals();
  return shaded(geometry, i => 0.86 + 0.24 * ridges[i]!);
}

export interface ClayTiles {
  sea: THREE.Texture; land: THREE.Texture; dry: THREE.Texture; rock: THREE.Texture; snow: THREE.Texture;
  coast: THREE.Texture; slate: THREE.Texture; forest: THREE.Texture; sand: THREE.Texture; glacial: THREE.Texture;
}

/** How big a tree of size 1 is, in globe radii. */
const TREE = 0.0135;

/** The mountains and trees pressed onto the globe. `place` turns a latitude and longitude into a point. */
export function createProps(data: ClayProps, tiles: ClayTiles, sheet: THREE.Texture, shared: Moving, place: (lat: number, lon: number, radius: number) => THREE.Vector3) {
  const { key, pokes, pokeWide, pokeDeep, dance } = shared;
  const moving = { key, pokes, pokeWide, pokeDeep, dance };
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
      uniforms: { ...moving, body: { value: body }, snowClay: { value: tiles.snow }, snowLine: { value: snow ? 1.02 : 9 }, tint: { value: new THREE.Vector3(tint, tint, tint) } },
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

// The middle and the edge of the backdrop, by the time of day where you are looking.
const night = [new THREE.Color(0x4b568f), new THREE.Color(0x222950)] as const;
const dusk = [new THREE.Color(0xf2c2a8), new THREE.Color(0xa67f9f)] as const;
const day = [new THREE.Color(0xfdf1e7), new THREE.Color(0xf4dbcf)] as const;

/**
 * A studio backdrop that rides with the camera. `daylight` runs from -1 (midnight where you are looking)
 * to 1 (noon); `update` answers whether the backdrop is pale enough to need dark lettering.
 */
export function createBackdrop() {
  const uniforms = { middle: { value: new THREE.Color() }, edge: { value: new THREE.Color() } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 middle; uniform vec3 edge; varying vec2 vUv;
      void main() {
        gl_FragColor = vec4(mix(middle, edge, smoothstep(0.05, 0.65, distance(vUv, vec2(0.5, 0.58)))), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.position.z = -40;
  mesh.renderOrder = -1;
  return {
    mesh,
    update(aspect: number, daylight: number) {
      const half = Math.tan(20 * Math.PI / 180);
      // Oversized, so it still covers the screen when the view is shifted up on a phone.
      mesh.scale.set(80 * half * aspect * 1.6, 80 * half * 1.6, 1);
      const from = daylight < 0 ? night : dusk;
      const to = daylight < 0 ? dusk : day;
      const amount = daylight < 0 ? THREE.MathUtils.smoothstep(daylight, -0.3, 0) : THREE.MathUtils.smoothstep(daylight, 0, 0.4);
      uniforms.middle.value.lerpColors(from[0], to[0], amount);
      uniforms.edge.value.lerpColors(from[1], to[1], amount);
      return daylight > -0.04;
    },
  };
}
