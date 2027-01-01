// Numbers rolled out of clay like snakes and bent into shape.
import * as THREE from 'three';
import { rope } from './animals';
import { merged, soft } from './clay-stuff';

const THICK = 0.115;
const WIDE = 0.62;
type Dot = readonly [x: number, y: number];
/** A round of clay with its ends joined. */
const ring = (x: number, y: number, wide: number, tall: number): { dots: Dot[]; closed: true } => ({ closed: true, dots: Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2; return [x + Math.sin(a) * wide, y + Math.cos(a) * tall] as const; }) });
const DIGITS: { dots: Dot[]; closed?: boolean }[][] = [
  [ring(0.31, 0.5, 0.225, 0.385)],
  [{ dots: [[0.34, 0.885], [0.34, 0.115]] }, { dots: [[0.33, 0.885], [0.13, 0.71]] }],
  [{ dots: [[0.1, 0.7], [0.17, 0.84], [0.33, 0.89], [0.48, 0.8], [0.49, 0.62], [0.34, 0.4], [0.12, 0.12]] }, { dots: [[0.12, 0.12], [0.53, 0.12]] }],
  [{ dots: [[0.11, 0.79], [0.26, 0.885], [0.44, 0.82], [0.46, 0.65], [0.28, 0.53]] }, { dots: [[0.28, 0.53], [0.47, 0.45], [0.51, 0.27], [0.36, 0.12], [0.1, 0.18]] }],
  [{ dots: [[0.38, 0.885], [0.1, 0.36]] }, { dots: [[0.1, 0.36], [0.55, 0.36]] }, { dots: [[0.43, 0.6], [0.43, 0.115]] }],
  [{ dots: [[0.49, 0.885], [0.15, 0.885]] }, { dots: [[0.15, 0.885], [0.13, 0.56]] }, { dots: [[0.13, 0.56], [0.32, 0.6], [0.5, 0.45], [0.48, 0.23], [0.3, 0.115], [0.1, 0.18]] }],
  [{ dots: [[0.46, 0.87], [0.26, 0.74], [0.14, 0.52], [0.115, 0.33]] }, ring(0.315, 0.31, 0.2, 0.195)],
  [{ dots: [[0.11, 0.885], [0.52, 0.885]] }, { dots: [[0.52, 0.885], [0.38, 0.6], [0.27, 0.34], [0.24, 0.115]] }],
  [ring(0.31, 0.7, 0.165, 0.175), ring(0.31, 0.3, 0.21, 0.19)],
  [{ dots: [[0.16, 0.13], [0.36, 0.26], [0.48, 0.48], [0.505, 0.67]] }, ring(0.305, 0.69, 0.2, 0.195)],
];

const made = new Map<number, THREE.BufferGeometry>();
/** A whole number in pale clay, 1 tall, standing on 0 and centred. Give it a colour with its material. */
export function numberShape(number: number) {
  let whole = made.get(number);
  if (!whole) {
    const digits = [...String(number)].map(Number);
    whole = merged(digits.flatMap((digit, place) => DIGITS[digit]!.flatMap(({ dots, closed = false }) =>
      rope(dots.map(([x, y]) => new THREE.Vector3(x + (place - digits.length / 2) * WIDE, y, 0)), THICK, { closed, steps: 26, sides: 12 }).map(part => soft(part, 0xffffff, 0.012)))));
    made.set(number, whole);
  }
  return whole;
}
/** The colours of the clay letters. */
export const PIGMENTS = [0x2f8cf0, 0x55ad59, 0xfbc02d, 0xe5504a, 0xab51c6, 0xee8234];
