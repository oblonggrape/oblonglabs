// The New Year clay art: balls, fireworks, confetti and the 2027 sign, cut from the one sheet that
// scripts/balldrop-party.mjs packs, and the mast every ball comes down.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Stop } from '../../data/balldrop';

/** How tall a mast is, in globe radii. */
export const POLE = 0.09;

// Places on the sheet, four to a row.
const BALLS = [0, 3, 2, 1];
const MIRROR_BALL = 3;
export const FIREWORKS = [4, 5, 6, 7, 8, 9];
export const CONFETTI = [11, 12, 13, 14];
export const SIGN = 15;

/** Which ball on the sheet a stop drops, or null where it drops something of its own, like a peach. */
export function ballOf(stop: Stop, index: number) {
  if (stop.image) return null;
  if (stop.object === 'crystal ball') return MIRROR_BALL;
  return stop.object === 'ball' ? BALLS[index % BALLS.length]! : null;
}

/** Makes a sprite material for one place on the sheet. */
export function cutter(sheet: THREE.Texture) {
  const cells = new Map<number, THREE.Texture>();
  return (cell: number) => {
    let map = cells.get(cell);
    if (!map) {
      map = sheet.clone();
      map.repeat.set(0.25, 0.25);
      map.offset.set((cell % 4) / 4, 0.75 - Math.floor(cell / 4) / 4);
      map.needsUpdate = true;
      cells.set(cell, map);
    }
    return new THREE.SpriteMaterial({ map, transparent: true, alphaTest: 0.25 });
  };
}

/**
 * A round of clay pressed by hand: turned from an outline of [radius, height] points, given from its outer foot
 * up and in to the middle, with soft edges and never quite a circle.
 */
export function pressed(outline: [number, number][], wobble = 1) {
  const sides = 48;
  const curve = new THREE.SplineCurve(outline.map(([r, y]) => new THREE.Vector2(r, y)));
  const points = curve.getPoints(outline.length * 4);
  points.forEach(point => { point.x = Math.max(0, point.x); });
  points[points.length - 1]!.x = 0;
  const geometry = new THREE.LatheGeometry(points, sides);
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i <= sides; i++) {
    const a = (i % sides) / sides * Math.PI * 2;
    const wide = 1 + wobble * (0.022 * Math.sin(3 * a + 0.6) + 0.014 * Math.sin(5 * a + 2) + 0.008 * Math.sin(11 * a));
    const tall = 1 + wobble * (0.045 * Math.sin(4 * a + 1) + 0.03 * Math.sin(9 * a + 2.4));
    for (let j = 0; j < points.length; j++) {
      const at = i * points.length + j;
      const y = position.getY(at);
      position.setXYZ(at, position.getX(at) * wide, y > 0 ? y * tall : y, position.getZ(at) * wide);
    }
  }
  geometry.computeVertexNormals();
  // The two ends of the turn share their shading, so there is no seam.
  const normal = geometry.getAttribute('normal') as THREE.BufferAttribute;
  const one = new THREE.Vector3(), other = new THREE.Vector3();
  for (let j = 0; j < points.length; j++) {
    const last = sides * points.length + j;
    one.fromBufferAttribute(normal, j).add(other.fromBufferAttribute(normal, last)).normalize();
    normal.setXYZ(j, one.x, one.y, one.z);
    normal.setXYZ(last, one.x, one.y, one.z);
  }
  return geometry;
}

/** A rolled brown post with a knob on top, pushed into a hand-pressed cream dish. */
export function mast() {
  const part = (geometry: THREE.BufferGeometry, colour: number, y: number) => {
    const { r, g, b } = new THREE.Color(colour);
    const count = geometry.getAttribute('position').count;
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Array.from({ length: count }, () => [r, g, b]).flat()), 3));
    return geometry.translate(0, y, 0);
  };
  // Shade gathers where the clay meets the ground and where the two colours meet.
  const shaded = (geometry: THREE.BufferGeometry, low: number, high: number, dark: number) => {
    const position = geometry.getAttribute('position');
    const colour = geometry.getAttribute('color') as THREE.BufferAttribute;
    for (let i = 0; i < position.count; i++) {
      const light = dark + (1 - dark) * THREE.MathUtils.smoothstep(position.getY(i), low, high);
      colour.setXYZ(i, colour.getX(i) * light, colour.getY(i) * light, colour.getZ(i) * light);
    }
    return geometry;
  };
  return mergeGeometries([
    part(new THREE.CylinderGeometry(0.0027, 0.0033, POLE, 10), 0x8a5a44, POLE / 2),
    part(new THREE.SphereGeometry(0.0045, 12, 8), 0x8a5a44, POLE),
    // The rim rolls over at the top and runs down into the ground.
    shaded(part(pressed([[0.0202, -0.0060], [0.0201, 0.0000], [0.0196, 0.0034], [0.0182, 0.0060], [0.0163, 0.0068], [0.0146, 0.0061], [0.0137, 0.0042], [0.0132, 0.0018], [0.0100, 0.0008], [0, 0.0008]]), 0xf0e2c4, 0), -0.0008, 0.0046, 0.62),
    // The blue is a pat of clay thumbed into the dish.
    shaded(part(pressed([[0.0152, 0.0030], [0.0138, 0.0036], [0.0118, 0.0046], [0.0085, 0.0050], [0.0045, 0.0048], [0, 0.0050]], 0.4), 0x2f4390, 0), 0.0034, 0.0047, 0.6),
    // A little clay squeezed up round the foot of the post.
    part(pressed([[0.0066, 0.0038], [0.0060, 0.0055], [0.0044, 0.0067], [0.0034, 0.0087], [0, 0.0089]]), 0x8a5a44, 0),
  ]);
}
