// The modelling-clay look: pieces of coloured clay pressed onto the globe, a clay sky, and lumpy props.
import * as THREE from 'three';

/** How far clay land stands above the sea, as a share of the globe's radius. */
export const CLAY_GROUND = 0.012;

/** Sea, forest, grass, sand, rock and snow: the order the piece maps are painted in. */
export const pieceColors = [0x4f7187, 0x666a27, 0x898835, 0xc8994f, 0x9c5e28, 0xdbcda6].map(hex => new THREE.Color(hex));

const noise = `
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) {
    vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }`;

export const clayVertex = `
  uniform sampler2D piecesA;
  varying vec2 vUv; varying vec3 vWorld;
  ${noise}
  void main() {
    vUv = uv;
    vec3 dir = normalize(position);
    float radius = 1.0 + (1.0 - texture2D(piecesA, uv).r) * ${CLAY_GROUND}
      + (noise(dir * 16.0) - 0.5) * 0.007 + (noise(dir * 5.0) - 0.5) * 0.006;
    vWorld = (modelMatrix * vec4(dir * radius, 1.0)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
  }`;

export const clayFragment = `
  uniform sampler2D piecesA; uniform sampler2D piecesB; uniform sampler2D nightMap;
  uniform sampler2D smearNormal; uniform sampler2D seaNormal; uniform sampler2D dentTone;
  uniform vec3 pieceColors[6];
  uniform vec3 sun; uniform vec3 key; uniform vec3 boil;
  varying vec2 vUv; varying vec3 vWorld;
  ${noise}

  // Scanned clay is pressed on from three sides, so it never pinches at the poles.
  vec3 pressed(sampler2D map, vec3 dir, vec3 weight, float scale, float strength) {
    vec3 p = dir * scale + boil;
    vec3 x = texture2D(map, p.zy).xyz * 2.0 - 1.0;
    vec3 y = texture2D(map, p.xz).xyz * 2.0 - 1.0;
    vec3 z = texture2D(map, p.xy).xyz * 2.0 - 1.0;
    x = vec3(x.xy * strength + dir.zy, x.z * dir.x);
    y = vec3(y.xy * strength + dir.xz, y.z * dir.y);
    z = vec3(z.xy * strength + dir.xy, z.z * dir.z);
    return normalize(x.zyx * weight.x + y.xzy * weight.y + z.xyz * weight.z);
  }

  float dents(vec3 dir, vec3 weight, float scale) {
    vec3 p = dir * scale + boil;
    vec2 stretch = vec2(1.0, 2.4);
    return texture2D(dentTone, p.zy * stretch).r * weight.x + texture2D(dentTone, p.xz * stretch).r * weight.y
      + texture2D(dentTone, p.xy * stretch).r * weight.z - 0.5;
  }

  // Which colour of clay is on top here, which is next, and how far we are inside the top piece.
  float piece(vec2 uv, out int first, out int second) {
    vec3 a = texture2D(piecesA, uv).rgb;
    vec3 b = texture2D(piecesB, uv).rgb;
    float weights[6] = float[6](a.r, a.g, a.b, b.r, b.g, b.b);
    float best = weights[0];
    float next = -1.0;
    first = 0;
    second = 0;
    for (int i = 1; i < 6; i++) {
      if (weights[i] > best) { next = best; second = first; best = weights[i]; first = i; }
      else if (weights[i] > next) { next = weights[i]; second = i; }
    }
    return best - next;
  }

  // Height of the clay: land sits on the sea, and every piece is rounded at its edge.
  float relief(vec2 uv) {
    int first, second;
    float inside = clamp(piece(uv, first, second) / 0.65, 0.0, 1.0);
    float land = 1.0 - texture2D(piecesA, uv).r;
    return smoothstep(0.3, 0.7, land) * 0.005 + (1.0 - (1.0 - inside) * (1.0 - inside)) * 0.0045;
  }

  void main() {
    vec3 dir = normalize(vWorld);
    vec3 weight = pow(abs(dir), vec3(6.0));
    weight /= weight.x + weight.y + weight.z;

    // Edges wander a little, as if pushed into place by hand.
    vec2 uv = vUv + vec2(noise(dir * 38.0) - 0.5, noise(dir * 38.0 + 9.0) - 0.5) * 0.0022;
    int first, second;
    float inside = piece(uv, first, second);
    float land = 1.0 - texture2D(piecesA, uv).r;

    // The sea is laid down in rolled strips, like the lake in the clay videos.
    float band = asin(clamp(dir.y, -1.0, 1.0)) * 24.0 + noise(dir * 5.0) * 3.2 + noise(dir * 14.0) * 0.8;
    float across = fract(band);
    float shade = 0.86 + 0.3 * hash(vec3(floor(band), 3.0, 7.0));

    vec3 top = pieceColors[first] * (first == 0 ? shade : 1.0);
    vec3 under = pieceColors[second] * (second == 0 ? shade : 1.0);
    vec3 color = mix(mix(top, under, 0.5), top, clamp(inside / max(fwidth(inside) * 1.5, 0.0001), 0.0, 1.0));

    // Slopes of the pieces, measured on the sphere so they stay smooth up close.
    vec2 texel = vec2(1.2 / 2048.0, 1.2 / 1024.0);
    float ring = max(sqrt(max(1.0 - dir.y * dir.y, 0.0)), 0.08);
    vec3 east = normalize(vec3(dir.z, 0.0, -dir.x));
    vec3 north = cross(dir, east);
    vec3 slope = east * (relief(uv + vec2(texel.x, 0.0)) - relief(uv - vec2(texel.x, 0.0))) / (2.0 * texel.x * 6.2832 * ring)
      + north * (relief(uv + vec2(0.0, texel.y)) - relief(uv - vec2(0.0, texel.y))) / (2.0 * texel.y * 3.1416);

    bool onLand = land >= 0.5;
    vec3 base = onLand ? pressed(smearNormal, dir, weight, 2.2, 0.5) : pressed(seaNormal, dir, weight, 2.4, 1.0);
    // Finger ridges that only show when you come close.
    vec3 fine = pressed(smearNormal, dir, weight, 11.0, 0.45) - dir;
    vec3 normal = normalize(base + fine - slope);
    if (!onLand) {
      float rise = smoothstep(0.0, 0.22, across);
      float fall = smoothstep(0.78, 1.0, across);
      normal = normalize(normal - north * (rise * (1.0 - rise) - fall * (1.0 - fall)) * 2.2);
      color *= mix(0.72, 1.0, rise - fall);
      color *= 1.0 - 0.45 * smoothstep(0.04, 0.5, land);
    }

    // Creases between pieces, dents, and the grain of the clay.
    color *= mix(0.58, 1.0, smoothstep(0.0, 0.32, inside));
    color *= 1.0 + 0.5 * dents(dir, weight, 2.0) + 0.35 * dents(dir, weight, 8.0);
    float grain = (noise(dir * 650.0 + boil) - 0.5) * (1.0 - smoothstep(0.4, 1.4, length(fwidth(dir)) * 650.0));
    color *= (0.94 + 0.12 * noise(dir * 26.0)) * (1.0 + 0.16 * grain);

    float lit = dot(normal, key) * 0.5 + 0.5;
    color *= (0.24 + 1.05 * lit * lit) * vec3(1.05, 1.0, 0.92);

    // Night is the same clay in dusky light, with the cities glowing like a campfire.
    float day = smoothstep(-0.14, 0.18, dot(dir, sun));
    color *= mix(vec3(0.4, 0.36, 0.6), vec3(1.0), day);
    float town = smoothstep(0.08, 0.34, dot(texture2D(nightMap, uv, 1.0).rgb, vec3(0.333)));
    float bead = smoothstep(0.5, 0.3, distance(fract(dir * 130.0), vec3(0.5)));
    color += vec3(1.0, 0.45, 0.05) * town * (0.14 + 0.8 * bead) * (1.0 - day);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }`;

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

const nightSky = new THREE.Color(0x55528a);
const duskSky = new THREE.Color(0xc69ad2);
const daySky = new THREE.Color(0x8fb0d6);
const dayFace = new THREE.Color(0xffffff);
const moonFace = new THREE.Color(0xc9d2ff);

/**
 * The clay sky behind the globe: a dented wall, the sun with its dabbed rays, and cream clouds drifting by.
 * It rides with the camera. `daylight` runs from -1 (midnight where you are looking) to 1 (noon).
 */
export function createSky(wall: THREE.Texture, face: THREE.Texture, marks: THREE.Texture) {
  const group = new THREE.Group();
  wall.wrapS = wall.wrapT = THREE.MirroredRepeatWrapping;
  const wallMaterial = new THREE.MeshBasicMaterial({ map: wall, depthWrite: false });
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), wallMaterial);
  backdrop.position.z = -40;
  backdrop.renderOrder = -1;

  const sunGroup = new THREE.Group();
  const faceMaterial = new THREE.MeshBasicMaterial({ map: face, transparent: true });
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.52), faceMaterial);
  const rayMaterial = new THREE.MeshStandardMaterial({ color: 0xf2bc4e, emissive: 0x6b4a12, roughness: 1, normalMap: marks });
  const rayGeometry = lumpy(1, 0.12);
  const rays = Array.from({ length: 9 }, (_, i) => {
    const angle = i / 9 * Math.PI * 2 + 0.2;
    const ray = new THREE.Mesh(rayGeometry, rayMaterial);
    ray.scale.set(i % 2 ? 0.26 : 0.36, 0.13, 0.12);
    ray.position.set(Math.cos(angle) * 1.8, Math.sin(angle) * 1.8, 0);
    ray.rotation.z = angle;
    return ray;
  });
  sunGroup.add(disc, ...rays);

  const cloudMaterial = new THREE.MeshStandardMaterial({ color: 0xead9ae, roughness: 1, normalMap: marks });
  const puff = lumpy(1, 0.1);
  // Height on screen, size and starting point of each cloud.
  const places: [number, number, number][] = [[0.56, 0.9, 0.12], [0.3, 0.65, 0.55], [-0.3, 0.75, 0.86]];
  const parts: [number, number, number, number][] = [[0, 0, 1.5, 0.5], [-0.9, -0.18, 1.0, 0.34], [1.05, -0.2, 1.1, 0.32], [0.3, 0.3, 0.75, 0.42]];
  const clouds = places.map(([height, size, start]) => {
    const cloud = new THREE.Group();
    for (const [x, y, wide, tall] of parts) {
      const part = new THREE.Mesh(puff, cloudMaterial);
      part.position.set(x, y, y * 0.3);
      part.scale.set(wide, tall, 0.3);
      cloud.add(part);
    }
    cloud.scale.setScalar(size);
    cloud.position.z = -26;
    group.add(cloud);
    return { cloud, height, start };
  });
  group.add(backdrop, sunGroup);

  return {
    group,
    update(aspect: number, seconds: number, daylight: number) {
      const half = Math.tan(20 * Math.PI / 180);
      // Oversized, so the wall still covers the screen when the view is shifted up on a phone.
      backdrop.scale.set(80 * half * aspect * 1.6, 80 * half * 1.6, 1);
      wall.repeat.set(Math.max(1, aspect / 1.24), Math.max(1, 1.24 / aspect));
      if (daylight < 0) wallMaterial.color.lerpColors(nightSky, duskSky, THREE.MathUtils.smoothstep(daylight, -0.3, 0));
      else wallMaterial.color.lerpColors(duskSky, daySky, THREE.MathUtils.smoothstep(daylight, 0, 0.4));

      const tall = 26 * half;
      const wide = tall * aspect;
      sunGroup.position.set(wide * 0.72, tall * 0.62, -26);
      sunGroup.scale.setScalar(Math.min(1, 0.5 + aspect * 0.4));
      faceMaterial.color.lerpColors(moonFace, dayFace, THREE.MathUtils.smoothstep(daylight, -0.15, 0.1));
      for (const ray of rays) ray.visible = daylight > -0.05;
      const span = wide * 2 + 8;
      for (const { cloud, height, start } of clouds) {
        cloud.position.x = ((start * span + seconds * 0.22) % span) - span / 2;
        cloud.position.y = height * tall;
      }
    },
  };
}
