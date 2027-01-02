// How high the big rivers of the United States run right now, from the gauges of the U.S. Geological Survey.
export interface Level { lat: number; lon: number; /** From -1, a quarter of its usual flow or less, to 1, four times it or more. */ level: number }

/** A gauge's number, where it stands, and the river's usual flow there in cubic feet a second, evened out over the year. */
export const gauges: [id: string, lat: number, lon: number, usual: number][] = [
  ['05331000', 44.9, -93.1, 10100], // Mississippi, St. Paul
  ['05420500', 41.8, -90.3, 45700], // Mississippi, Clinton
  ['07010000', 38.6, -90.2, 167000], // Mississippi, St. Louis
  ['07032000', 35.1, -90.1, 469000], // Mississippi, Memphis
  ['07289000', 32.3, -90.9, 674000], // Mississippi, Vicksburg
  ['07374000', 30.4, -91.2, 521000], // Mississippi, Baton Rouge
  ['06342500', 46.8, -100.8, 20000], // Missouri, Bismarck
  ['06610000', 41.3, -95.9, 28900], // Missouri, Omaha
  ['06934500', 38.7, -91.4, 66600], // Missouri, Hermann
  ['03086000', 40.5, -80.2, 27100], // Ohio, Sewickley
  ['03294500', 38.3, -85.8, 99300], // Ohio, Louisville
  ['03612600', 37.2, -89.1, 300000], // Ohio, Olmsted
  ['09180500', 38.8, -109.3, 6010], // Colorado, Cisco
  ['09402500', 36.1, -112.1, 12300], // Colorado, Grand Canyon
  ['12472800', 46.6, -119.9, 114000], // Columbia, Priest Rapids
  ['14105700', 45.6, -121.2, 178000], // Columbia, The Dalles
  ['08330000', 35.1, -106.7, 823], // Rio Grande, Albuquerque
  ['01358000', 42.8, -73.7, 11900], // Hudson, Green Island
];
/** The channels between the Great Lakes and the St. Lawrence hardly change all year. They keep to their usual banks. */
export const steady: Level[] = [[46.5, -84.4], [42.3, -83.1], [43.1, -79], [45, -74.7], [47.2, -70.6]].map(([lat, lon]) => ({ lat: lat!, lon: lon!, level: 0 }));

interface Answer { features: { properties: { monitoring_location_id: string; time: string; value: string | null } }[] }

const DAY = 86_400_000;

/** Reads the gauges' answer. One that is frozen in or has not reported for two days says nothing. */
export function readLevels(answer: Answer, now: number): Level[] {
  return gauges.flatMap(([id, lat, lon, usual]) => {
    const flow = answer.features
      .filter(({ properties }) => properties.monitoring_location_id === `USGS-${id}` && now - Date.parse(properties.time) < 2 * DAY)
      .map(({ properties }) => Number(properties.value ?? NaN)).find(value => value > 0);
    return flow ? [{ lat, lon, level: Math.max(-1, Math.min(1, Math.log2(flow / usual) / 2)) }] : [];
  });
}

export async function watchRivers(): Promise<Level[]> {
  const asked = new URLSearchParams({
    f: 'json', parameter_code: '00060', limit: '100', skipGeometry: 'true', properties: 'monitoring_location_id,time,value',
    monitoring_location_id: gauges.map(([id]) => `USGS-${id}`).join(','),
  });
  const answer = await fetch(`https://api.waterdata.usgs.gov/ogcapi/v1/collections/latest-continuous/items?${asked}`);
  if (!answer.ok) throw new Error(`Rivers: ${answer.status}`);
  const levels = readLevels(await answer.json() as Answer, Date.now());
  return levels.length ? [...levels, ...steady] : [];
}
