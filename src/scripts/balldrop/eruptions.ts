// Which volcanoes are active today, from NASA's list of natural events (EONET), which follows the Smithsonian's reports.
export interface Eruption { name: string; place: string; lat: number; lon: number }

interface Answer { events: { title: string; geometry: { type: string; coordinates: number[] }[] }[] }

/** Reads NASA's answer: "Etna Volcano, Italy", and where it is. */
export function readEruptions(answer: Answer): Eruption[] {
  return answer.events.flatMap(({ title, geometry }) => {
    const point = geometry.filter(shape => shape.type === 'Point').pop();
    const [name, ...place] = title.split(',').map(part => part.trim());
    const [lon, lat] = point?.coordinates ?? [];
    if (!name || lat === undefined || lon === undefined || Math.abs(lat) > 90 || Math.abs(lon) > 180) return [];
    return [{ name: name.replace(/ Volcano$/, ''), place: place.join(', '), lat, lon }];
  });
}

export async function watchVolcanoes(): Promise<Eruption[]> {
  const answer = await fetch('https://eonet.gsfc.nasa.gov/api/v3/events?category=volcanoes&status=open');
  if (!answer.ok) throw new Error(`Volcanoes: ${answer.status}`);
  return readEruptions(await answer.json() as Answer);
}
