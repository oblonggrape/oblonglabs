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

/** A rolled brown post with a knob on top, standing in a cream dish. */
export function mast() {
  const part = (geometry: THREE.BufferGeometry, colour: number, y: number) => {
    const { r, g, b } = new THREE.Color(colour);
    const count = geometry.getAttribute('position').count;
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Array.from({ length: count }, () => [r, g, b]).flat()), 3));
    return geometry.translate(0, y, 0);
  };
  return mergeGeometries([
    part(new THREE.CylinderGeometry(0.0027, 0.0033, POLE, 10), 0x8a5a44, POLE / 2),
    part(new THREE.SphereGeometry(0.0045, 12, 8), 0x8a5a44, POLE),
    part(new THREE.CylinderGeometry(0.016, 0.018, 0.005, 24), 0xf0e2c4, 0.0025),
    part(new THREE.CylinderGeometry(0.0125, 0.0125, 0.001, 24), 0x2b3a78, 0.0055),
  ]);
}
