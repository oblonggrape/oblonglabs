// Where the sun is, and when each place next reaches a chosen time of day.
const RAD = Math.PI / 180;
const DAY = 86_400_000;

export type Moment = 'midnight' | 'sunrise' | 'noon' | 'sunset' | `${number}:${number}`;

const wrap180 = (degrees: number) => ((((degrees + 180) % 360) + 360) % 360) - 180;

/** The point on Earth with the sun straight overhead. Good to about 0.01 degrees. */
export function subsolarPoint(time: number): { lat: number; lon: number } {
  const n = time / DAY + 2440587.5 - 2451545;
  const g = (357.528 + 0.9856003 * n) * RAD;
  const lambda = (280.46 + 0.9856474 * n + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const tilt = (23.439 - 0.0000004 * n) * RAD;
  const rightAscension = Math.atan2(Math.cos(tilt) * Math.sin(lambda), Math.cos(lambda)) / RAD;
  const siderealDegrees = 280.46061837 + 360.98564736629 * n;
  return {
    lat: Math.asin(Math.sin(tilt) * Math.sin(lambda)) / RAD,
    lon: wrap180(rightAscension - siderealDegrees),
  };
}

/** Height of the sun above the horizon, in degrees. */
export function solarAltitude(time: number, lat: number, lon: number): number {
  const sun = subsolarPoint(time);
  const hourAngle = (lon - sun.lon) * RAD;
  return Math.asin(
    Math.sin(lat * RAD) * Math.sin(sun.lat * RAD) + Math.cos(lat * RAD) * Math.cos(sun.lat * RAD) * Math.cos(hourAngle),
  ) / RAD;
}

const formatters = new Map<string, Intl.DateTimeFormat>();
function parts(time: number, zone: string) {
  let format = formatters.get(zone);
  if (!format) {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
    });
    formatters.set(zone, format);
  }
  const values: Record<string, number> = {};
  for (const part of format.formatToParts(time)) if (part.type !== 'literal') values[part.type] = Number(part.value);
  return values as { year: number; month: number; day: number; hour: number; minute: number; second: number };
}

const offset = (time: number, zone: string) => {
  const p = parts(time, zone);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(time / 1000) * 1000;
};

/** The instant clocks in `zone` read a given date and time. */
function instant(zone: string, year: number, month: number, day: number, hour: number, minute: number): number {
  const wall = Date.UTC(year, month - 1, day, hour, minute);
  // Two passes settle the offset when a clock change falls between the guess and the answer.
  return wall - offset(wall - offset(wall, zone), zone);
}

/** The next instant at or after `after` when clocks in `zone` read hour:minute. */
function nextClockTime(after: number, zone: string, hour: number, minute: number): number {
  const today = parts(after, zone);
  for (let ahead = 0; ahead < 3; ahead++) {
    const time = instant(zone, today.year, today.month, today.day + ahead, hour, minute);
    if (time >= after) return time;
  }
  return after + DAY;
}

/** The next time the sun crosses the horizon, or null where it does not for two days (polar summer and winter). */
function nextHorizonCrossing(after: number, lat: number, lon: number, rising: boolean): number | null {
  const above = (time: number) => solarAltitude(time, lat, lon) > -0.833;
  const step = 600_000;
  for (let time = after; time < after + 2 * DAY; time += step) {
    if (above(time) !== rising && above(time + step) === rising) {
      let low = time;
      let high = time + step;
      while (high - low > 500) {
        const middle = (low + high) / 2;
        if (above(middle) === rising) high = middle; else low = middle;
      }
      return Math.round(high / 1000) * 1000;
    }
  }
  return null;
}

export function nextMoment(after: number, place: { zone: string; lat: number; lon: number }, moment: Moment): number | null {
  if (moment === 'sunrise' || moment === 'sunset') return nextHorizonCrossing(after, place.lat, place.lon, moment === 'sunrise');
  const [hour, minute] = moment === 'midnight' ? [0, 0] : moment === 'noon' ? [12, 0] : moment.split(':').map(Number);
  return nextClockTime(after, place.zone, hour!, minute!);
}

/**
 * The drop belonging to one date (`2026-12-31`) there. Midnight is the one that ends the day, so New
 * Year's Eve is picked as December 31. Null where the sun does not rise or set that day.
 */
export function momentOn(date: string, place: { zone: string; lat: number; lon: number }, moment: Moment): number | null {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  if (moment === 'sunrise' || moment === 'sunset') {
    const start = instant(place.zone, year, month, day, 0, 0);
    const time = nextHorizonCrossing(start, place.lat, place.lon, moment === 'sunrise');
    return time !== null && time < instant(place.zone, year, month, day + 1, 0, 0) ? time : null;
  }
  if (moment === 'midnight') return instant(place.zone, year, month, day + 1, 0, 0);
  const [hour, minute] = moment === 'noon' ? [12, 0] : moment.split(':').map(Number);
  return instant(place.zone, year, month, day, hour!, minute!);
}

export const localParts = parts;
