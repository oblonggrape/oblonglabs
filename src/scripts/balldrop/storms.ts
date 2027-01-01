// Where there is a storm right now, and only the ones you could not miss. In the Americas, over the oceans and in East
// Asia every strike of lightning is measured, and NOAA's nowCOAST service draws them on a map. Everywhere else the
// tallest clouds the satellites see are looked up one by one. NASA keeps the list of tropical cyclones.
export interface Storm { lat: number; lon: number; strength: number; kind: 'thunder' | 'rain' | 'snow' }
interface Place { lat: number; lon: number }

const STRIKES = 'https://nowcoast.noaa.gov/geoserver/lightning_detection/wms?service=WMS&version=1.1.1&request=GetMap&layers=ldn_lightning_strike_density&styles=&srs=EPSG:4326&bbox=-180,-90,180,90&format=image/png&transparent=true';
const CYCLONES = 'https://eonet.gsfc.nasa.gov/api/v3/events?category=severeStorms&status=open';
const [ACROSS, UP] = [1024, 512];
/** The map's colours, from a strike here and there to a great many. Anything else on it is more still. */
const SCALE = [[255, 255, 204], [255, 236, 120], [255, 255, 0], [255, 214, 0], [255, 164, 0], [255, 120, 0], [255, 69, 0], [255, 0, 0], [188, 0, 37]] as const;
/** One storm takes in every strike this many degrees around, and the next is at least so far off. */
const REACH = 4;
const APART = 9;
/** Fewer strikes than this are not worth a cloud. */
const FEW = 45;
/** At most this many at once, over the whole world. */
export const MOST_STORMS = 14;

const between = (a: Place, b: Place) => Math.hypot(((a.lon - b.lon + 540) % 360 + 360) % 360 - 180, a.lat - b.lat);

/** Whether the strikes at a place would be on the map. */
export const isMeasured = ({ lat, lon }: Place) => lat > -24 && lat < 79 && (lon > 111 || lon < -1);

/** Gathers the strikes on the map into storms, the fiercest first. The map has red, green, blue and how solid it is for each spot, with north at the top. */
export function readStrikes(map: ArrayLike<number>, across = ACROSS, up = UP): Storm[] {
  const strikes: (Place & { worth: number })[] = [];
  for (let i = 0; i < across * up; i++) {
    if (map[i * 4 + 3]! < 128) continue;
    const [r, g, b] = [map[i * 4]!, map[i * 4 + 1]!, map[i * 4 + 2]!];
    const step = SCALE.findIndex(([x, y, z]) => Math.abs(r - x) + Math.abs(g - y) + Math.abs(b - z) < 24);
    strikes.push({ lat: 90 - (Math.floor(i / across) + 0.5) * 180 / up, lon: (i % across + 0.5) * 360 / across - 180, worth: step < 0 ? 10 : step + 1 });
  }
  const crowds = strikes.map(strike => {
    const near = strikes.filter(other => between(strike, other) < REACH);
    return { ...strike, near, total: near.reduce((sum, { worth }) => sum + worth, 0) };
  }).sort((a, b) => b.total - a.total);
  const storms: Storm[] = [];
  for (const { lat, lon, near, total } of crowds) {
    if (total < FEW || storms.length >= MOST_STORMS) break;
    if (storms.some(storm => between(storm, { lat, lon }) < APART)) continue;
    // In the middle of its strikes, which may lie either side of the date line.
    const mid = (of: (strike: Place) => number) => near.reduce((sum, strike) => sum + of(strike) * strike.worth, 0) / total;
    const east = mid(strike => ((strike.lon - lon + 540) % 360 + 360) % 360 - 180);
    storms.push({ lat: mid(strike => strike.lat), lon: ((lon + east + 540) % 360 + 360) % 360 - 180, strength: Math.min(1, 0.35 + Math.sqrt(total / 900)), kind: 'thunder' });
  }
  return storms;
}

/** What a weather code amounts to, if it is anything to speak of. Thunder only counts where nobody measures the strikes. */
export function stormOf(place: Place, code: number): Storm | null {
  const { lat, lon } = place;
  if (code >= 95) return isMeasured(place) ? null : { lat, lon, strength: code > 95 ? 0.85 : 0.6, kind: 'thunder' };
  if (code === 65 || code === 67 || code === 82) return { lat, lon, strength: 0.6, kind: 'rain' };
  return code === 75 || code === 86 ? { lat, lon, strength: 0.6, kind: 'snow' } : null;
}

interface Answer { events: { geometry: { type: string; coordinates: number[] }[] }[] }
/** Where each tropical cyclone on NASA's list has got to. */
export function readCyclones({ events }: Answer): Storm[] {
  return events.flatMap(({ geometry }) => {
    const [lon, lat] = geometry.filter(({ type }) => type === 'Point').pop()?.coordinates ?? [];
    return lat === undefined || lon === undefined || Math.abs(lat) > 90 || Math.abs(lon) > 180 ? [] : [{ lat, lon, strength: 1, kind: 'thunder' as const }];
  });
}

/** One storm to a stretch of sky, in the order they come. */
export const apart = (storms: Storm[]) => storms.reduce<Storm[]>((kept, storm) =>
  kept.length < MOST_STORMS && kept.every(other => between(other, storm) >= APART) ? [...kept, storm] : kept, []);

async function strikes(): Promise<Storm[]> {
  const picture = new Image();
  picture.crossOrigin = 'anonymous';
  picture.src = `${STRIKES}&width=${ACROSS}&height=${UP}`;
  await picture.decode();
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [ACROSS, UP];
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(picture, 0, 0);
  return readStrikes(context.getImageData(0, 0, ACROSS, UP).data);
}

async function cyclones(): Promise<Storm[]> {
  const answer = await fetch(CYCLONES);
  if (!answer.ok) throw new Error(`Cyclones: ${answer.status}`);
  return readCyclones(await answer.json() as Answer);
}

/** Every storm there is word of. `tall` is where the tallest clouds are, and `codes` looks up the weather code at each. */
export async function watchStorms(tall: Place[], codes: (places: Place[]) => Promise<number[]>): Promise<Storm[]> {
  const found = await Promise.allSettled([
    cyclones(), strikes(),
    tall.length ? codes(tall).then(all => tall.flatMap((place, i) => stormOf(place, all[i]!) ?? [])) : [],
  ]);
  // Without one of them there are still the others.
  return apart(found.flatMap(result => result.status === 'fulfilled' ? result.value : []));
}
