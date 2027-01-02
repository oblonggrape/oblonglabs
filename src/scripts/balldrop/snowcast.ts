// A stand-in for the day's snow map. scripts/balldrop-snow.mjs draws a finer one each day, but should it ever stop, the
// page reads two of NASA's daily pictures itself: how much snow lies on the land (SMAP), and how much of the sea is ice (MUR).
const PICTURES = 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&CRS=EPSG:4326&BBOX=-90,-180,90,180&FORMAT=image/png&TRANSPARENT=true&STYLES=';
const [W, H] = [1024, 512];
/** How old a map may be before the page looks for itself. NASA's own are about three days old. */
const OLD = 5 * 86_400_000;
export const isOld = (date: string, now = Date.now()) => now - Date.parse(`${date}T00:00:00Z`) > OLD;

type Key = [value: number, r: number, g: number, b: number][];
/** What the colours mean: kilograms of snow on a square metre, and how many parts in a hundred are ice. */
export const SNOW: Key = [[0, 82, 98, 106], [23.6, 239, 0, 240], [48.8, 71, 11, 250], [61.4, 0, 30, 255], [86.6, 0, 231, 255], [99.2, 2, 255, 160],
  [111.8, 6, 255, 37], [124.4, 84, 250, 0], [137, 195, 243, 0], [149.6, 255, 193, 0], [174.8, 255, 8, 8], [200, 255, 255, 255]];
export const ICE: Key = [[0, 14, 0, 14], [16, 227, 0, 255], [25, 71, 0, 255], [34, 0, 90, 255], [43, 0, 250, 241], [52, 0, 201, 92], [61, 68, 193, 0],
  [70, 225, 245, 0], [79, 255, 127, 0], [88, 255, 26, 26], [100, 255, 255, 255]];

/** The value of a colour: the nearest place on the line that runs through the whole key. */
export function valueOf(key: Key, r: number, g: number, b: number) {
  let [best, value] = [Infinity, 0];
  for (let n = 1; n < key.length; n++) {
    const [[v0, r0, g0, b0], [v1, r1, g1, b1]] = [key[n - 1]!, key[n]!];
    const [dr, dg, db] = [r1 - r0, g1 - g0, b1 - b0];
    const t = Math.min(1, Math.max(0, ((r - r0) * dr + (g - g0) * dg + (b - b0) * db) / (dr * dr + dg * dg + db * db)));
    const off = (r - r0 - dr * t) ** 2 + (g - g0 - dg * t) ** 2 + (b - b0 - db * t) ** 2;
    if (off < best) [best, value] = [off, v0 + (v1 - v0) * t];
  }
  return value;
}

/** Reads a picture, with -1 wherever it says nothing. */
function read(pixels: Uint8ClampedArray, key: Key) {
  const known = new Map<number, number>();
  return Float32Array.from({ length: pixels.length / 4 }, (_, i) => {
    const [r, g, b, a] = [pixels[i * 4]!, pixels[i * 4 + 1]!, pixels[i * 4 + 2]!, pixels[i * 4 + 3]!];
    if (a < 128) return -1;
    const colour = r << 16 | g << 8 | b;
    if (!known.has(colour)) known.set(colour, valueOf(key, r, g, b));
    return known.get(colour)!;
  });
}

/** The same three colours as the day's map: share of the land under snow, share of the water frozen, and how deep. */
export function snowMap(snow: Uint8ClampedArray, ice: Uint8ClampedArray, width = W, height = H) {
  let mass = read(snow, SNOW);
  const frozen = read(ice, ICE);
  // The clay has its coasts in other places, so the land's snow reaches out over the water a little.
  for (let step = 0; step < 6; step++) {
    const next = mass.slice();
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      if (mass[y * width + x]! >= 0) continue;
      let [sum, n] = [0, 0];
      for (let j = Math.max(0, y - 1); j <= Math.min(height - 1, y + 1); j++) for (let k = -1; k <= 1; k++) {
        const value = mass[j * width + (x + k + width) % width]!;
        if (value >= 0) { sum += value; n++; }
      }
      if (n) next[y * width + x] = sum / n;
    }
    mass = next;
  }
  const map = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const lat = 90 - (y + 0.5) * 180 / height;
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      // The great ice sheets are left out of the picture. They are always white.
      const here = lat > 74 || lat < -62 ? 200 : mass[i]! < 0 ? (lat > 59 ? 200 : 0) : mass[i]!;
      const on = Math.min(1, Math.max(0, (here - 2) / 10));
      map[i * 4] = on * 255;
      map[i * 4 + 1] = Math.max(frozen[i]!, 0) * 2.55;
      // Settled snow weighs about 250 kg a cubic metre, and the map counts up to 2 m (see DEEPEST in the other script).
      map[i * 4 + 2] = on > 0.1 ? Math.sqrt(Math.min(1, here / 250 / 2)) * 255 : 0;
      map[i * 4 + 3] = 255;
    }
  }
  return map;
}

export async function readSnowfall(): Promise<HTMLCanvasElement> {
  const canvas = () => Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d', { willReadFrequently: true })!;
  const picture = async (layer: string) => {
    const image = Object.assign(new Image(), { crossOrigin: 'anonymous', src: `${PICTURES}&WIDTH=${W}&HEIGHT=${H}&LAYERS=${layer}` });
    await Promise.race([image.decode(), new Promise((_, no) => setTimeout(() => no(new Error(`${layer} is slow`)), 12_000))]);
    const context = canvas();
    context.drawImage(image, 0, 0, W, H);
    return context.getImageData(0, 0, W, H).data;
  };
  const [snow, ice] = await Promise.all([picture('SMAP_L4_Snow_Mass'), picture('GHRSST_L4_MUR25_Sea_Ice_Concentration')]);
  const context = canvas();
  context.putImageData(new ImageData(snowMap(snow, ice), W, H), 0, 0);
  return context.canvas;
}
