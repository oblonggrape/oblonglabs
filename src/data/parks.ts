// The parks pressed into the clay globe, each from a hand-made picture of it. The order is their place on the
// picture sheet that scripts/balldrop-clay.mjs packs, so add new ones at the end and run it again.

export interface Park {
  /** The picture's file name, without .png. */
  file: string;
  name: string;
  lat: number;
  lon: number;
  /** A park of the sea keeps its own water; the others stay on the land. */
  sea?: boolean;
}

type Row = [file: string, name: string, lat: number, lon: number, sea?: boolean];

const rows: Row[] = [
  ['01_adirondack_park_new_york', 'Adirondack Park', 44.0, -74.3],
  ['02_yellowstone_usa', 'Yellowstone', 44.6, -110.5],
  ['03_grand_canyon_usa', 'Grand Canyon', 36.1, -112.1],
  ['04_banff_canada', 'Banff', 51.0, -115.3],
  ['05_torres_del_paine_chile', 'Torres del Paine', -52.4, -72.6],
  ['06_serengeti_tanzania', 'Serengeti', -2.3, 34.8],
  ['07_sagarmatha_nepal', 'Sagarmatha', 28.4, 87.6],
  ['08_fiordland_new_zealand', 'Fiordland', -45.4, 167.7],
  ['09_great_barrier_reef_australia', 'Great Barrier Reef', -18.3, 147.7, true],
  ['10_jau_amazon_brazil', 'Jaú', -2.0, -62.5],
  ['11_vatnajokull_iceland', 'Vatnajökull', 64.4, -16.8],
  ['12_yosemite_usa', 'Yosemite', 37.85, -119.55],
  ['13_great_smoky_mountains_usa', 'Great Smoky Mountains', 35.6, -83.5],
  ['14_acadia_usa', 'Acadia', 44.35, -68.2],
  ['15_olympic_usa', 'Olympic', 47.8, -123.6],
  ['16_denali_usa', 'Denali', 63.3, -151.0],
  ['17_glacier_usa', 'Glacier', 48.7, -113.8],
  ['18_joshua_tree_usa', 'Joshua Tree', 33.9, -115.9],
  ['19_everglades_usa', 'Everglades', 25.6, -80.9],
  ['20_jasper_canada', 'Jasper', 53.4, -118.8],
  ['21_gros_morne_canada', 'Gros Morne', 49.7, -57.8],
  ['22_fundy_canada', 'Fundy', 45.6, -65.0],
  ['23_pacific_rim_canada', 'Pacific Rim', 49.3, -125.6],
  ['24_galapagos_ecuador', 'Galápagos', -0.6, -90.8, true],
  ['25_iguazu_argentina_brazil', 'Iguazú', -25.7, -54.4],
  ['26_canaima_venezuela', 'Canaima', 5.5, -62.0],
  ['27_tikal_guatemala', 'Tikal', 17.2, -89.6],
  ['28_lencois_maranhenses_brazil', 'Lençóis Maranhenses', -2.8, -43.1],
  ['29_chapada_diamantina_brazil', 'Chapada Diamantina', -12.6, -41.5],
  ['30_los_glaciares_argentina', 'Los Glaciares', -49.0, -73.0],
  ['31_manu_peru', 'Manu', -12.0, -71.7],
  ['32_dolomiti_bellunesi_italy', 'Dolomiti Bellunesi', 45.9, 12.9],
  ['33_plitvice_lakes_croatia', 'Plitvice Lakes', 44.9, 15.6],
  ['34_swiss_national_park_switzerland', 'Swiss National Park', 47.0, 9.5],
  ['35_jotunheimen_norway', 'Jotunheimen', 61.6, 8.4],
  ['36_namib_naukluft_namibia', 'Namib-Naukluft', -24.5, 15.8],
  ['37_kruger_south_africa', 'Kruger', -24.0, 31.5],
  ['38_etosha_namibia', 'Etosha', -18.9, 16.3],
  ['39_virunga_dr_congo', 'Virunga', -0.9, 29.4],
  ['40_zhangjiajie_china', 'Zhangjiajie', 29.3, 110.4],
  ['41_jiuzhaigou_china', 'Jiuzhaigou', 33.2, 103.9],
  ['42_komodo_indonesia', 'Komodo', -8.55, 119.5, true],
  ['43_kinabalu_malaysia', 'Kinabalu', 6.1, 116.6],
  ['44_chitwan_nepal', 'Chitwan', 26.6, 83.4],
  ['45_kaziranga_india', 'Kaziranga', 26.6, 93.4],
  ['46_taman_negara_malaysia', 'Taman Negara', 4.7, 102.4],
  ['47_shiretoko_japan', 'Shiretoko', 44.0, 144.9],
  ['48_uluru_kata_tjuta_australia', 'Uluru-Kata Tjuta', -25.3, 130.9],
  ['49_kakadu_australia', 'Kakadu', -13.0, 132.8],
  ['50_tongariro_new_zealand', 'Tongariro', -39.2, 175.6],
  ['51_aoraki_mount_cook_new_zealand', 'Aoraki / Mount Cook', -43.6, 170.2],
];

export const parks: Park[] = rows.map(([file, name, lat, lon, sea]) => ({ file, name, lat, lon, sea }));

/** How far apart two places are, in degrees of arc (near enough for neighbours). */
export const apart = (lat: number, lon: number, park: Park) =>
  Math.hypot((((park.lon - lon + 540) % 360) - 180) * Math.cos(((park.lat + lat) / 2) * Math.PI / 180), park.lat - lat);

/** How far each park's picture reaches, in degrees: as much as it can without burying its neighbour. */
export const reach = parks.map((park, i) => {
  const nearest = Math.min(...parks.filter((_, j) => j !== i).map(other => apart(park.lat, park.lon, other)));
  return Math.min(park.sea ? 3.8 : 3.2, Math.max(1.4, 0.62 * nearest));
});
