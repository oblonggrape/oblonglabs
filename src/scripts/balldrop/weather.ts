// Tonight's real clouds: the world as the weather satellites see it, an hour at a time, from NOAA's nowCOAST service.
// It is heat they see. The colder the cloud top, the brighter the picture, and the taller the cloud.

/** The size of the map, which runs from the south-west corner. */
export const ACROSS = 1024;
export const UP = 512;
const SERVICE = 'https://nowcoast.noaa.gov/geoserver/satellite/global_longwave_imagery_mosaic/wms?service=WMS';

/** An hour of weather. `cover` has two numbers for every spot: how thick the cloud is, and how streaky, with 128 for plain. */
export interface Hour { time: number; cover: Uint8Array<ArrayBuffer> }
/** A thunderhead: how strong it is, from 0 to 1, and where it was in each hour. */
export interface Tower { strength: number; path: { lat: number; lon: number }[] }

/** Changes smaller than this are the sun on the ground, and nothing on the ground is brighter than this. */
const [STILL, COLDEST] = [9, 200];

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));

/** Blends every spot with those up to `r` away, twice over. East meets west. */
function blurred(from: Float32Array, across: number, up: number, r: number) {
  let a = from;
  for (let pass = 0; pass < 2; pass++) {
    const wide = new Float32Array(a.length);
    for (let y = 0; y < up; y++) {
      let sum = 0;
      for (let x = -r; x <= r; x++) sum += a[y * across + (x + across) % across]!;
      for (let x = 0; x < across; x++) {
        wide[y * across + x] = sum / (2 * r + 1);
        sum += a[y * across + (x + r + 1) % across]! - a[y * across + (x - r + across) % across]!;
      }
    }
    const tall = new Float32Array(a.length);
    for (let x = 0; x < across; x++) {
      let sum = 0;
      for (let y = -r; y <= r; y++) sum += wide[clamp(y, 0, up - 1) * across + x]!;
      for (let y = 0; y < up; y++) {
        tall[y * across + x] = sum / (2 * r + 1);
        sum += wide[Math.min(up - 1, y + r + 1) * across + x]! - wide[Math.max(0, y - r) * across + x]!;
      }
    }
    a = tall;
  }
  return a;
}

/** How much the picture changes around every spot, from hour to hour. Clouds drift and boil; the ground under a clear sky stays as it is. */
export function stirring(pictures: ArrayLike<number>[], across = ACROSS, up = UP) {
  const change = new Float32Array(across * up);
  for (let i = 0; i < change.length; i++) {
    let [least, most] = [255, 0];
    for (const picture of pictures) { least = Math.min(least, picture[i]!); most = Math.max(most, picture[i]!); }
    change[i] = most - least;
  }
  return blurred(change, across, up, 5);
}

/**
 * Picks the clouds out of a picture from space, given as one brightness from 0 to 255 a spot with north at the top.
 * Frozen ground is as cold as a low cloud, so what counts is being colder than the warmest thing nearby, and, next to
 * a warm sea where that is not enough, `stirring`.
 */
export function readCover(picture: ArrayLike<number>, stirred: Float32Array | null = null, across = ACROSS, up = UP): Uint8Array<ArrayBuffer> {
  const seen = new Float32Array(across * up);
  // White is where no satellite looks, and the first and last columns can be the picture's edge.
  for (let y = 0; y < up; y++) for (let x = 0; x < across; x++) {
    const value = picture[y * across + clamp(x, 2, across - 3)]!;
    seen[y * across + x] = value > 246 ? 0 : value;
  }
  // The ground: the warmest spot within about 14 degrees, on a map an eighth of the size.
  const [cols, rows] = [across / 8, up / 8];
  const small = new Float32Array(cols * rows);
  for (let y = 0; y < up; y++) for (let x = 0; x < across; x++) small[(y >> 3) * cols + (x >> 3)]! += seen[y * across + x]! / 64;
  const warmest = new Float32Array(small.length);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    let least = 255;
    for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) {
      const value = small[clamp(y + j, 0, rows - 1) * cols + (x + i + cols) % cols]!;
      // No picture there, or a desert at noon.
      if (value > 40) least = Math.min(least, value);
    }
    warmest[y * cols + x] = least;
  }
  const smooth = blurred(warmest, cols, rows, 4);
  const thick = new Float32Array(seen.length);
  for (let y = 0; y < up; y++) {
    const from = Math.abs(90 - (y + 0.5) * 180 / up);
    const polar = clamp((from - 35) / 30);
    const edge = clamp((70 - from) / 5);
    for (let x = 0; x < across; x++) {
      const value = seen[y * across + x]!;
      const [cx, cy] = [(x + 0.5) / 8 - 0.5, clamp((y + 0.5) / 8 - 0.5, 0, rows - 1.001)];
      const [x0, y0] = [Math.floor(cx), Math.floor(cy)];
      const [fx, fy] = [cx - x0, cy - y0];
      const at = (i: number, j: number) => smooth[(y0 + j) * cols + (x0 + i + cols) % cols]!;
      const ground = (at(0, 0) * (1 - fx) + at(1, 0) * fx) * (1 - fy) + (at(0, 1) * (1 - fx) + at(1, 1) * fx) * fy;
      const cloud = clamp((value - ground - 30 - 8 * polar) / 62) * clamp((value - 112 - 36 * polar) / 30) * edge;
      // No ground is as cold as the top of a storm.
      thick[y * across + x] = cloud * (stirred ? Math.max(clamp((stirred[y * across + x]! - STILL) / 7), clamp((value - COLDEST) / 12)) : 1);
    }
  }
  const rounded = blurred(thick, across, up, 1);
  const around = blurred(seen, across, up, 3);
  const cover = new Uint8Array(seen.length * 2);
  for (let y = 0; y < up; y++) for (let x = 0; x < across; x++) {
    const from = y * across + x;
    const to = ((up - 1 - y) * across + x) * 2;
    cover[to] = Math.round(rounded[from]! * 255);
    cover[to + 1] = Math.round(clamp(128 + (seen[from]! - around[from]!) * 3, 0, 255));
  }
  return cover;
}

/** The tallest clouds in the last of `hours`, no two within `apart` degrees, each followed back to the first. */
export function towers(hours: Uint8Array[], most: number, apart = 8, across = ACROSS, up = UP): Tower[] {
  const last = hours[hours.length - 1]!;
  const step = 360 / across;
  const spotOf = (x: number, y: number) => ({ lat: (y + 0.5) * step - 90, lon: (x + 0.5) * step - 180 });
  const found: (Tower & { x: number; y: number })[] = [];
  const all: { x: number; y: number; worth: number }[] = [];
  for (let y = 4; y < up; y += 4) for (let x = 2; x < across; x += 4) {
    const worth = last[(y * across + x) * 2]! / 255;
    if (worth > 0.72 && Math.abs(spotOf(x, y).lat) < 62) all.push({ x, y, worth });
  }
  all.sort((a, b) => b.worth - a.worth || a.x * 7 % 31 - b.x * 7 % 31);
  for (const { x, y, worth } of all) {
    if (found.length >= most) break;
    const { lat, lon } = spotOf(x, y);
    const narrow = Math.cos(lat * Math.PI / 180);
    if (found.some(({ path: [other] }) => Math.hypot((((lon - other!.lon) % 360 + 540) % 360 - 180) * narrow, lat - other!.lat) < apart)) continue;
    found.push({ strength: worth, x, y, path: [{ lat, lon }] });
  }
  // Back an hour at a time, to the thickest cloud close to where it was.
  for (let hour = hours.length - 2; hour >= 0; hour--) for (const tower of found) {
    let best = -1;
    let [bx, by] = [tower.x, tower.y];
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
      const [x, y] = [(tower.x + i + across) % across, clamp(tower.y + j, 0, up - 1)];
      const worth = hours[hour]![(y * across + x) * 2]! - 5 * Math.hypot(i, j);
      if (worth > best) { best = worth; [bx, by] = [x, y]; }
    }
    [tower.x, tower.y] = [bx, by];
    tower.path.unshift(spotOf(bx, by));
  }
  return found.map(({ strength, path }) => ({ strength, path }));
}

/** One hour's picture, as a brightness for every spot. */
async function look(time: string) {
  const picture = new Image();
  picture.crossOrigin = 'anonymous';
  picture.src = `${SERVICE}&version=1.1.1&request=GetMap&layers=global_longwave_imagery_mosaic&styles=&srs=EPSG:4326&bbox=-180,-90,180,90&width=${ACROSS}&height=${UP}&format=image/jpeg&time=${time}`;
  await picture.decode();
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [ACROSS, UP];
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(picture, 0, 0);
  const { data } = context.getImageData(0, 0, ACROSS, UP);
  return Uint8Array.from({ length: ACROSS * UP }, (_, i) => data[i * 4]!);
}

/** Fetches the latest hour, hands it over, and then does the same with the whole of the last few, the oldest first. */
export async function watchWeather(ready: (hours: Hour[]) => void) {
  const answer = await fetch(`${SERVICE}&version=1.3.0&request=GetCapabilities`);
  if (!answer.ok) throw new Error(`Weather: ${answer.status}`);
  const times = (await answer.text()).match(/<Dimension name="time"[^>]*>([^<]+)</)?.[1]?.split(',').map(time => time.trim()).slice(-7);
  if (!times?.length) throw new Error('Weather: no times');
  const last = times.length - 1;
  // The first and the last are enough to see what moves.
  const pictures: Uint8Array[] = [];
  await Promise.all([...new Set([0, last])].map(async i => { pictures[i] = await look(times[i]!); }));
  const read = (i: number, stirred: Float32Array | null): Hour => ({ time: Date.parse(times[i]!), cover: readCover(pictures[i]!, stirred) });
  ready([read(last, last ? stirring([pictures[0]!, pictures[last]!]) : null)]);
  if (!last) return;
  // One at a time, so that a phone keeps drawing in between.
  for (let i = 1; i < last; i++) pictures[i] = await look(times[i]!);
  const stirred = stirring(pictures);
  const hours: Hour[] = [];
  for (let i = 0; i <= last; i++) {
    hours.push(read(i, stirred));
    await new Promise(done => setTimeout(done, 30));
  }
  ready(hours);
}
