// The modelling-clay look: a raised clay globe with little mountains and trees, on a plain studio backdrop.
// scripts/balldrop-clay.mjs makes its maps.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** How far clay land stands above the sea, as a share of the globe's radius. */
export const CLAY_GROUND = 0.012;

export interface ClayProps {
  /** Latitude, longitude, distance from the centre, size, and whether it has snow. */
  peaks: [number, number, number, number, number][];
  /** Latitude, longitude, distance from the centre, size, and 0 for a pine or 1 for a leafy tree. */
  trees: [number, number, number, number, number][];
  /** How far from the centre the ground is under each stop. */
  feet: Record<string, number>;
}

type Uniform = { value: THREE.Vector3 };

// LOW and SPAN are the numbers the heights are packed with in scripts/balldrop-clay.mjs.
const common = `
  const float PI = 3.14159265;
  const float LOW = -0.006; const float SPAN = 0.032;
  vec2 uvOf(vec3 d) { return vec2(atan(-d.z, d.x) / (2.0 * PI) + 0.5, asin(clamp(d.y, -1.0, 1.0)) / PI + 0.5); }`;

// Soft studio light from over the left shoulder, with the waxy sheen of plasticine.
const studio = `
  uniform vec3 key;
  vec3 shine(vec3 albedo, vec3 normal, float shadow) {
    vec3 view = normalize(cameraPosition - vWorld);
    float facing = dot(normal, key);
    float towards = clamp((facing + 0.2) / 1.2, 0.0, 1.0);
    vec3 soft = mix(vec3(0.3, 0.29, 0.4), vec3(0.6, 0.59, 0.58), facing * 0.5 + 0.5);
    vec3 lit = albedo * (soft + vec3(0.72, 0.69, 0.64) * towards * shadow);
    return lit + 0.04 * pow(max(dot(normal, normalize(key + view)), 0.0), 16.0) * shadow;
  }`;

export const clayVertex = `
  uniform sampler2D shapeMap;
  varying vec3 vWorld;
  ${common}
  void main() {
    vec3 dir = normalize(position);
    float height = textureLod(shapeMap, uvOf(dir), 1.6).r * SPAN + LOW;
    vWorld = (modelMatrix * vec4(dir * (1.0 + height), 1.0)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
  }`;

export const clayFragment = `
  uniform sampler2D shapeMap; uniform sampler2D colorMap; uniform sampler2D smearNormal;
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

  // Scanned clay is pressed on from three sides, so it never pinches at the poles.
  vec3 pressed(vec3 dir, vec3 weight, float scale, float strength) {
    vec3 p = dir * scale + boil;
    vec3 x = texture2D(smearNormal, p.zy).xyz * 2.0 - 1.0;
    vec3 y = texture2D(smearNormal, p.xz).xyz * 2.0 - 1.0;
    vec3 z = texture2D(smearNormal, p.xy).xyz * 2.0 - 1.0;
    x = vec3(x.xy * strength + dir.zy, x.z * dir.x);
    y = vec3(y.xy * strength + dir.xz, y.z * dir.y);
    z = vec3(z.xy * strength + dir.xy, z.z * dir.z);
    return normalize(x.zyx * weight.x + y.xzy * weight.y + z.xyz * weight.z) - dir;
  }

  void main() {
    vec3 dir = normalize(vWorld);
    vec3 weight = pow(abs(dir), vec3(6.0));
    weight /= weight.x + weight.y + weight.z;

    // Edges wander a little, as if pushed into place by hand.
    vec3 nudged = normalize(dir + (vec3(noise(dir * 170.0), noise(dir * 170.0 + 7.0), noise(dir * 170.0 + 13.0)) - 0.5) * 0.0015);
    vec2 uv = uvOf(nudged);
    // The maps join at the back of the world; without this a line of the smallest mipmap shows there.
    vec2 dx = dFdx(uv); vec2 dy = dFdy(uv);
    dx.x -= floor(dx.x + 0.5); dy.x -= floor(dy.x + 0.5);
    vec4 shape = textureGrad(shapeMap, uv, dx, dy);
    vec3 ground = textureGrad(colorMap, uv, dx, dy).rgb;
    float lod = max(0.0, log2(max(length(dx * vec2(4096.0, 2048.0)), length(dy * vec2(4096.0, 2048.0)))));

    // How far inland this is, in pixels of the map, which keeps the coast crisp up close.
    float inland = (shape.g * 255.0 - 128.0) / 16.0;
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

    // Finger strokes, and finer ridges that only show when you come close.
    vec3 normal = normalize(dir - slope * 1.15 + pressed(dir, weight, 3.0, 0.4) + pressed(dir, weight, 13.0, 0.28));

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

    vec3 sea = mix(vec3(0.041, 0.17, 0.56), vec3(0.11, 0.33, 0.7), shape.b);
    // The slab presses a crease into the sea where they meet.
    sea *= mix(0.62, 1.0, smoothstep(0.0, 6.0, -inland));
    vec3 color = mix(sea, ground, land);
    float grain = (noise(dir * 650.0 + boil) - 0.5) * (1.0 - smoothstep(0.4, 1.4, length(fwidth(dir)) * 650.0));
    color *= 1.0 + 0.11 * grain;
    // The ball darkens as it turns away, as in a studio photograph.
    color *= mix(0.74, 1.0, smoothstep(0.0, 0.55, dot(dir, normalize(cameraPosition - vWorld))));

    gl_FragColor = vec4(shine(color, normal, 1.0 - 0.5 * shade), 1.0);
    #include <colorspace_fragment>
  }`;

const propVertex = `
  varying vec3 vWorld; varying vec3 vFace; varying vec3 vShape; varying vec3 vTint;
  void main() {
    vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vFace = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    vShape = position;
    // No two are quite the same shade.
    vTint = color * (0.9 + 0.2 * fract(float(gl_InstanceID) * 0.618));
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

const propFragment = `
  uniform float snowLine;
  varying vec3 vWorld; varying vec3 vFace; varying vec3 vShape; varying vec3 vTint;
  ${studio}
  void main() {
    float jag = 0.09 * sin(atan(vShape.x, vShape.z) * 6.0);
    vec3 albedo = vShape.y > snowLine + jag ? vec3(0.87, 0.8, 0.68) : vTint;
    // Darker where it meets the ground.
    albedo *= mix(0.7, 1.0, smoothstep(0.0, 0.55, vShape.y));
    gl_FragColor = vec4(shine(albedo, normalize(vFace), 1.0), 1.0);
    #include <colorspace_fragment>
  }`;

function tinted(geometry: THREE.BufferGeometry, hex: number) {
  const colour = new THREE.Color(hex);
  const count = geometry.getAttribute('position').count;
  const colours = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colour.toArray(colours, i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  return geometry;
}

function pine() {
  const tiers = [[1, 1.1, 0.55], [0.8, 1, 1.05], [0.56, 0.9, 1.55]] as const;
  return tinted(mergeGeometries(tiers.map(([wide, tall, up]) => new THREE.ConeGeometry(wide, tall, 7).translate(0, up, 0)))!, 0x2b7a2c);
}

function leafy() {
  const puffs = [[0, 0.85, 0, 0.95], [0.75, 0.55, 0.2, 0.7], [-0.6, 0.5, -0.45, 0.65]] as const;
  return tinted(mergeGeometries(puffs.map(([x, y, z, radius]) => new THREE.IcosahedronGeometry(radius, 1).translate(x, y, z)))!, 0x338c2b);
}

/** A pinched cone of brown clay, ridged by a modelling tool. */
function mountain() {
  const sides = 14;
  const geometry = new THREE.CylinderGeometry(0.1, 1, 1.5, sides, 7).translate(0, 0.75, 0);
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  const colours = new Float32Array(position.count * 3);
  const crest = new THREE.Color(0xbd8450);
  const groove = new THREE.Color(0x84502f);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const up = position.getY(i) / 1.5;
    const column = (Math.round(Math.atan2(x, z) / (Math.PI * 2) * sides) + sides) % sides;
    const ridge = column % 2 === 0;
    const swell = 1 + (ridge ? 0.16 : -0.14) * (1 - up) + 0.1 * Math.sin(column * 2.7 + up * 9);
    position.setXYZ(i, x * swell, position.getY(i), z * swell);
    (ridge ? crest : groove).toArray(colours, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** The mountains and trees pressed onto the globe. `place` turns a latitude and longitude into a point. */
export function createProps(data: ClayProps, key: Uniform, place: (lat: number, lon: number, radius: number) => THREE.Vector3) {
  const group = new THREE.Group();
  const up = new THREE.Vector3(0, 1, 0);
  const add = (geometry: THREE.BufferGeometry, snowLine: number, list: ClayProps['peaks'], wide: number, tall: number, sink: number) => {
    const material = new THREE.ShaderMaterial({ uniforms: { key, snowLine: { value: snowLine } }, vertexShader: propVertex, fragmentShader: propFragment, vertexColors: true });
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    const matrix = new THREE.Matrix4();
    const turn = new THREE.Quaternion();
    const spin = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    list.forEach(([lat, lon, radius, size], i) => {
      turn.setFromUnitVectors(up, place(lat, lon, 1)).multiply(spin.setFromAxisAngle(up, i * 2.4));
      mesh.setMatrixAt(i, matrix.compose(place(lat, lon, radius - sink), turn, scale.set(wide * size, tall * size, wide * size)));
    });
    group.add(mesh);
  };
  const rock = mountain();
  add(rock, 1.05, data.peaks.filter(peak => peak[4]), 0.019, 0.024, 0.0045);
  add(rock, 9, data.peaks.filter(peak => !peak[4]), 0.018, 0.019, 0.0045);
  add(pine(), 9, data.trees.filter(tree => !tree[4]), 0.0044, 0.0047, 0.0008);
  add(leafy(), 9, data.trees.filter(tree => tree[4]), 0.0036, 0.0036, 0.0006);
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

/** A round dot, so clay sparks are blobs and not squares. */
export function dot() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const pen = canvas.getContext('2d')!;
  pen.fillStyle = '#fff';
  pen.beginPath();
  pen.arc(16, 16, 15, 0, Math.PI * 2);
  pen.fill();
  return new THREE.CanvasTexture(canvas);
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
