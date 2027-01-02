// A material-only pass on the published globe. The geographical geometry, palette and props stay intact.
// ?material=published is useful for a side-by-side comparison of the surface normals.
export const handmade = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('material') !== 'published';

const detail = `
  uniform sampler2D handMarks;
  float handHeight(vec3 dir, vec3 weight) {
    vec3 p = dir * 4.0 + vec3(0.37, 0.61, 0.19);
    vec3 px = dFdx(p); vec3 py = dFdy(p);
    // These marks come from the owner's old Adirondacks picture and yellow clay swatch.
    // Colour-derived relief proxies, not a measured depth scan.
    float broad = clay(handMarks, p, px, py, dir, weight).r - 0.5;
    float fine = clay(handMarks, p * 2.6 + 0.31, px * 2.6, py * 2.6, dir, weight).g - 0.5;
    float sparse = smoothstep(0.56, 0.72, noise(dir * 27.0));
    // Smaller marks are shallower ones, or up close they would be as rough as linen.
    return broad * 0.0054 * exp2(-halvings(handMarks, px, py)) + fine * 0.00008 * sparse * exp2(-halvings(handMarks, px * 2.6, py * 2.6));
  }
  vec3 handNormal(vec3 world, vec3 normal, float height) {
    vec3 px = dFdx(world); vec3 py = dFdy(world);
    vec3 rx = cross(py, normal); vec3 ry = cross(normal, px);
    float area = dot(px, rx);
    vec3 gradient = dFdx(height) * rx + dFdy(height) * ry;
    gradient /= (area < 0.0 ? -1.0 : 1.0) * max(abs(area), 1e-12);
    gradient *= min(1.0, 0.42 / max(length(gradient), 0.001));
    return normalize(normal - gradient);
  }
`;

export function handmadeFragment(source: string) {
  if (!handmade) return source;
  const normal = 'vec3 normal = normalize(dir - slope * 1.15);';
  const output = 'gl_FragColor = vec4(shine(color, normal, 1.0 - 0.5 * shade), 1.0);';
  for (const anchor of ['void main() {', normal, output]) {
    if (!source.includes(anchor)) throw new Error(`Handmade shader hook changed: ${anchor}`);
  }
  return source.replace('void main() {', `${detail}\nvoid main() {`)
    .replace(normal, `${normal}
      float handAmount = 1.0;
      // Three-sided projection stays consistent around the world. Keep the existing sea swells calmer.
      float handRelief = handHeight(dir, weight) * mix(0.25, 1.0, land);
      // Compute derivatives for every fragment before the material branches.
      normal = normalize(mix(normal, handNormal(vWorld, normal, handRelief), handAmount));`)
    .replace(output, `// Keep the published bright pigment; only collect a little shade inside the presses.
      color *= 1.0 - 0.10 * clamp(-handRelief / 0.0027, 0.0, 1.0) * handAmount;
      ${output}`);
}
