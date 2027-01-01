// Volcanoes to stand on the clay globe, where they really are. Places and heights are from NOAA's volcano list
// (ngdc.noaa.gov/hazel); which of them are active comes live from NASA, and so does any that is not listed here.

export interface Volcano {
  name: string;
  place: string;
  lat: number;
  lon: number;
  /** Metres above the sea. */
  height: number;
  /** A steep cone, a cone with snow on it, or a low wide shield. */
  shape: 'cone' | 'snowy' | 'shield';
}

const v = (name: string, place: string, lat: number, lon: number, height: number, shape: Volcano['shape'] = 'cone'): Volcano => ({ name, place, lat, lon, height, shape });

export const volcanoes: Volcano[] = [
  v('Mount Fuji', 'Japan', 35.361, 138.728, 3776, 'snowy'),
  v('Vesuvius', 'Italy', 40.821, 14.426, 1281),
  v('Etna', 'Italy', 37.748, 14.999, 3357, 'snowy'),
  v('Stromboli', 'Italy', 38.789, 15.213, 924),
  v('Santorini', 'Greece', 36.404, 25.396, 367, 'shield'),
  v('Kilimanjaro', 'Tanzania', -3.07, 37.35, 5895, 'snowy'),
  v('Ol Doinyo Lengai', 'Tanzania', -2.764, 35.914, 2962),
  v('Nyiragongo', 'DR Congo', -1.52, 29.25, 3470),
  v('Erta Ale', 'Ethiopia', 13.601, 40.666, 585, 'shield'),
  v('Mount Cameroon', 'Cameroon', 4.203, 9.17, 4095),
  v('Piton de la Fournaise', 'Réunion', -21.244, 55.708, 2632, 'shield'),
  v('Teide', 'Tenerife', 28.271, -16.641, 3715),
  v('Pico', 'Azores', 38.47, -28.4, 2351),
  v('Hekla', 'Iceland', 63.983, -19.666, 1490, 'snowy'),
  v('Beerenberg', 'Jan Mayen', 71.082, -8.155, 2197, 'snowy'),
  v('Mount Erebus', 'Antarctica', -77.53, 167.17, 3794, 'snowy'),
  v('Big Ben', 'Heard Island', -53.106, 73.513, 2745, 'snowy'),
  v('Mount Rainier', 'Washington', 46.853, -121.76, 4392, 'snowy'),
  v('Mount St. Helens', 'Washington', 46.2, -122.18, 2549, 'snowy'),
  v('Redoubt', 'Alaska', 60.485, -152.742, 3108, 'snowy'),
  v('Shishaldin', 'Alaska', 54.756, -163.97, 2857, 'snowy'),
  v('Kilauea', 'Hawaii', 19.421, -155.287, 1222, 'shield'),
  v('Popocatépetl', 'Mexico', 19.023, -98.622, 5393, 'snowy'),
  v('Fuego', 'Guatemala', 14.473, -90.88, 3763),
  v('Masaya', 'Nicaragua', 11.985, -86.165, 635, 'shield'),
  v('Arenal', 'Costa Rica', 10.463, -84.703, 1670),
  v('Nevado del Ruiz', 'Colombia', 4.892, -75.324, 5279, 'snowy'),
  v('Cotopaxi', 'Ecuador', -0.677, -78.436, 5911, 'snowy'),
  v('Sangay', 'Ecuador', -2.005, -78.341, 5286, 'snowy'),
  v('Sabancaya', 'Peru', -15.787, -71.857, 5960, 'snowy'),
  v('Lascar', 'Chile', -23.37, -67.73, 5592),
  v('Villarrica', 'Chile', -39.42, -71.93, 2847, 'snowy'),
  v('Soufrière Hills', 'Montserrat', 16.72, -62.18, 915),
  v('Ararat', 'Turkey', 39.7, 44.3, 5165, 'snowy'),
  v('Elbrus', 'Russia', 43.351, 42.442, 5642, 'snowy'),
  v('Damavand', 'Iran', 35.951, 52.109, 5670, 'snowy'),
  v('Sheveluch', 'Russia', 56.653, 161.36, 3283, 'snowy'),
  v('Changbaishan', 'China and North Korea', 41.98, 128.08, 2744, 'snowy'),
  v('Sakurajima', 'Japan', 31.593, 130.657, 1117),
  v('Mayon', 'Philippines', 13.257, 123.685, 2462),
  v('Pinatubo', 'Philippines', 15.13, 120.35, 1486),
  v('Marapi', 'Sumatra', -0.38, 100.474, 2885),
  v('Krakatoa', 'Indonesia', -6.102, 105.423, 813),
  v('Merapi', 'Java', -7.54, 110.446, 2910),
  v('Semeru', 'Java', -8.108, 112.922, 3676),
  v('Tambora', 'Indonesia', -8.25, 118, 2850),
  v('Dukono', 'Indonesia', 1.693, 127.894, 1335),
  v('Manam', 'Papua New Guinea', -4.08, 145.037, 1807),
  v('Yasur', 'Vanuatu', -19.532, 169.447, 361),
  v('Whakaari', 'New Zealand', -37.52, 177.18, 321),
  v('Ruapehu', 'New Zealand', -39.28, 175.57, 2797, 'snowy'),
];
