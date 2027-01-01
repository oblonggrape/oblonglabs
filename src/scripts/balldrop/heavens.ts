// Where the Moon and the planets really are, worked out from their orbits. Nothing is fetched.
const RAD = Math.PI / 180;
const { sin, cos, asin, atan2, sqrt, hypot } = Math;

export const PLANETS = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'] as const;
export type Body = 'Sun' | 'Moon' | (typeof PLANETS)[number];

/**
 * NASA's mean orbits, good from 1800 to 2050 (ssd.jpl.nasa.gov/planets/approx_pos.html): size, stretch, tilt, place along
 * the orbit, closest point and crossing point, each followed by how much it changes in a century.
 */
const ORBITS: Record<(typeof PLANETS)[number] | 'Earth', readonly number[]> = {
  Mercury: [0.38709927, 0.00000037, 0.20563593, 0.00001906, 7.00497902, -0.00594749, 252.2503235, 149472.67411175, 77.45779628, 0.16047689, 48.33076593, -0.12534081],
  Venus: [0.72333566, 0.0000039, 0.00677672, -0.00004107, 3.39467605, -0.0007889, 181.9790995, 58517.81538729, 131.60246718, 0.00268329, 76.67984255, -0.27769418],
  Earth: [1.00000261, 0.00000562, 0.01671123, -0.00004392, -0.00001531, -0.01294668, 100.46457166, 35999.37244981, 102.93768193, 0.32327364, 0, 0],
  Mars: [1.52371034, 0.00001847, 0.0933941, 0.00007882, 1.84969142, -0.00813131, -4.55343205, 19140.30268499, -23.94362959, 0.44441088, 49.55953891, -0.29257343],
  Jupiter: [5.202887, -0.00011607, 0.04838624, -0.00013253, 1.30439695, -0.00183714, 34.39644051, 3034.74612775, 14.72847983, 0.21252668, 100.47390909, 0.20469106],
  Saturn: [9.53667594, -0.0012506, 0.05386179, -0.00050991, 2.48599187, 0.00193609, 49.95424423, 1222.49362201, 92.59887831, -0.41897216, 113.66242448, -0.28867794],
  Uranus: [19.18916464, -0.00196176, 0.04725744, -0.00004397, 0.77263783, -0.00242939, 313.23810451, 428.48202785, 170.9542763, 0.40805281, 74.01692503, 0.04240589],
  Neptune: [30.06992276, 0.00026291, 0.00859048, 0.00005105, 1.77004347, 0.00035372, -55.12002969, 218.45945325, 44.96476227, -0.32241464, 131.78422574, -0.00508664],
};

/** Days since noon on 1 January 2000. */
const days = (time: number) => time / 86_400_000 + 2440587.5 - 2451545;

/** Where a planet is, seen from the Sun, in the plane of the Earth's orbit. */
function around(name: keyof typeof ORBITS, centuries: number) {
  const o = ORBITS[name];
  const [a, e, tilt, along, closest, crossing] = [0, 2, 4, 6, 8, 10].map(i => o[i]! + o[i + 1]! * centuries) as [number, number, number, number, number, number];
  const mean = (along - closest) % 360 * RAD;
  let swept = mean + e * sin(mean);
  for (let i = 0; i < 6; i++) swept -= (swept - e * sin(swept) - mean) / (1 - e * cos(swept));
  const [x, y] = [a * (cos(swept) - e), a * sqrt(1 - e * e) * sin(swept)];
  const [w, node, lean] = [(closest - crossing) * RAD, crossing * RAD, tilt * RAD];
  return [
    (cos(w) * cos(node) - sin(w) * sin(node) * cos(lean)) * x + (-sin(w) * cos(node) - cos(w) * sin(node) * cos(lean)) * y,
    (cos(w) * sin(node) + sin(w) * cos(node) * cos(lean)) * x + (-sin(w) * sin(node) + cos(w) * cos(node) * cos(lean)) * y,
    sin(w) * sin(lean) * x + cos(w) * sin(lean) * y,
  ] as const;
}

/** The Moon's longitude and latitude in the plane of the Earth's orbit, in degrees. Good to about a fifth of one. */
function moonPath(t: number) {
  const D = (297.8501921 + 445267.1114034 * t) * RAD;
  const M = (357.5291092 + 35999.0502909 * t) * RAD;
  const m = (134.9633964 + 477198.8675055 * t) * RAD;
  const F = (93.272095 + 483202.0175233 * t) * RAD;
  return [
    218.3164477 + 481267.88123421 * t + 6.289 * sin(m) + 1.274 * sin(2 * D - m) + 0.658 * sin(2 * D) + 0.214 * sin(2 * m)
      - 0.186 * sin(M) - 0.114 * sin(2 * F) + 0.059 * sin(2 * D - 2 * m) + 0.057 * sin(2 * D - M - m) + 0.053 * sin(2 * D + m)
      + 0.046 * sin(2 * D - M) - 0.041 * sin(M - m) - 0.035 * sin(D) - 0.031 * sin(M + m),
    5.128 * sin(F) + 0.281 * sin(m + F) + 0.278 * sin(m - F) + 0.173 * sin(2 * D - F) + 0.055 * sin(2 * D - m + F)
      + 0.046 * sin(2 * D - m - F) + 0.033 * sin(2 * D + F),
  ] as const;
}

/** How far off the Moon is, in kilometres. */
function moonFar(t: number) {
  const D = (297.8501921 + 445267.1114034 * t) * RAD;
  const m = (134.9633964 + 477198.8675055 * t) * RAD;
  return 385000.56 - 20905.36 * cos(m) - 3699.11 * cos(2 * D - m) - 2955.97 * cos(2 * D) - 569.93 * cos(2 * m) + 246.16 * cos(2 * D - 2 * m);
}

/** The point on Earth that each one is straight above, and where Jupiter's moons and Saturn's rings have got to. */
export interface Heavens {
  above: Record<Body, { lat: number; lon: number }>;
  /** Io, Europa, Ganymede and Callisto: how far west of Jupiter, in Jupiters, and whether on this side of it. */
  moons: { west: number; front: boolean }[];
  /** How far away each of them is now, in kilometres. */
  far: Record<Exclude<Body, 'Sun'>, number>;
  /** How far Saturn's rings are open towards us, in degrees. */
  rings: number;
  /** How much of its top Uranus shows us as it rolls along on its side, in degrees. */
  tipped: number;
  /** How far round the Earth has turned under the stars, in degrees. */
  spun: number;
}

export function heavens(time: number): Heavens {
  const d = days(time);
  const t = d / 36525;
  const tilt = (23.439 - 0.0000004 * d) * RAD;
  const spun = 280.46061837 + 360.98564736629 * d;
  const turn = (x: number, y: number, z: number) => {
    const [up, flat] = [y * sin(tilt) + z * cos(tilt), y * cos(tilt) - z * sin(tilt)];
    const lon = atan2(flat, x) / RAD - spun;
    return { lat: atan2(up, hypot(x, flat)) / RAD, lon: ((((lon + 180) % 360) + 360) % 360) - 180 };
  };
  // The orbits are drawn on the sky of the year 2000, which has crept round a little since.
  const crept = 1.396971 * t * RAD;
  const fromEarth = (x: number, y: number, z: number) => turn(x * cos(crept) - y * sin(crept), x * sin(crept) + y * cos(crept), z);

  const earth = around('Earth', t);
  const above = { Sun: fromEarth(-earth[0], -earth[1], -earth[2]) } as Heavens['above'];
  const [lon, lat] = moonPath(t).map(angle => angle * RAD) as [number, number];
  above.Moon = turn(cos(lat) * cos(lon), cos(lat) * sin(lon), sin(lat));
  const away = { Moon: moonFar(t) } as Heavens['far'];
  let [rings, tipped] = [0, 0];
  for (const name of PLANETS) {
    let planet = around(name, t);
    // We see it where it was when its light set out.
    const far = hypot(planet[0] - earth[0], planet[1] - earth[1], planet[2] - earth[2]);
    planet = around(name, t - far * 0.0057755 / 36525);
    const [x, y, z] = [planet[0] - earth[0], planet[1] - earth[1], planet[2] - earth[2]];
    above[name] = fromEarth(x, y, z);
    away[name] = hypot(x, y, z) * 149_597_870.7;
    // How far a planet's top is turned to us, from which way its pole leans.
    const top = (node: number, lean: number) => asin((sin(lean * RAD) * (cos(node * RAD) * y - sin(node * RAD) * x) - cos(lean * RAD) * z) / hypot(x, y, z)) / RAD;
    // Below 0 it is the south side of the rings that shows.
    if (name === 'Saturn') rings = top(169.508, 28.075);
    if (name === 'Uranus') tipped = top(347.65, 82.28);
  }
  return { above, moons: jupiterMoons(d), far: away, rings, tipped, spun: spun % 360 };
}

/** Jean Meeus's short method for Jupiter's four big moons. */
function jupiterMoons(d: number) {
  const s = (degrees: number) => sin(degrees * RAD);
  const c = (degrees: number) => cos(degrees * RAD);
  const V = 172.74 + 0.00111588 * d;
  const M = 357.529 + 0.9856003 * d;
  const N = 20.02 + 0.0830853 * d + 0.329 * s(V);
  const B = 5.555 * s(N) + 0.168 * s(2 * N);
  const K = 66.115 + 0.9025179 * d - 0.329 * s(V) + 1.915 * s(M) + 0.02 * s(2 * M) - B;
  const R = 1.00014 - 0.01671 * c(M) - 0.00014 * c(2 * M);
  const r = 5.20872 - 0.25208 * c(N) - 0.00611 * c(2 * N);
  const far = sqrt(r * r + R * R - 2 * r * R * c(K));
  const seen = d - far / 173;
  const turned = asin(R / far * s(K)) / RAD - B;
  let [io, europa, ganymede, callisto] = [[163.8069, 203.4058646], [358.414, 101.2916335], [5.7176, 50.234518], [224.8092, 21.48798]]
    .map(([start, daily]) => start! + daily! * seen + turned) as [number, number, number, number];
  const G = 331.18 + 50.310482 * seen;
  const H = 87.45 + 21.569231 * seen;
  const [first, second] = [2 * (io - europa), 2 * (europa - ganymede)];
  io += 0.473 * s(first);
  europa += 1.065 * s(second);
  ganymede += 0.165 * s(G);
  callisto += 0.843 * s(H);
  return ([[io, 5.9057 - 0.0244 * c(first)], [europa, 9.3966 - 0.0882 * c(second)], [ganymede, 14.9883 - 0.0216 * c(G)], [callisto, 26.3627 - 0.1939 * c(H)]] as const)
    .map(([angle, out]) => ({ west: out * s(angle), front: c(angle) > 0 }));
}
