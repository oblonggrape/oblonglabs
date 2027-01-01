// Every stop on the /balldrop/ globe. Add an entry to add a stop.
// `zone` is an IANA time zone, so daylight saving is handled for you.
// `image` (optional) is a picture under public/ that replaces the plain ball, such as '/balldrop/art/pickle.png'.
// `looking` (optional) turns the camera that many degrees clockwise from north, so that a neighbour isn't hidden.
// Where several stops share a moment, the one listed first gets the camera.
export interface Stop {
  id: string;
  name: string;
  region: string;
  lat: number;
  lon: number;
  zone: string;
  object: string;
  color: string;
  image?: string;
  looking?: number;
}

const stop = (id: string, name: string, region: string, lat: number, lon: number, zone: string, object = 'ball', color = '#FBC02D'): Stop =>
  ({ id, name, region, lat, lon, zone, object, color });

export const stops: Stop[] = [
  // Lake Placid is due north of it.
  { ...stop('new-york', 'Times Square', 'New York', 40.758, -73.9855, 'America/New_York', 'crystal ball', '#DDF1FF'), looking: -28 },
  stop('raleigh', 'Raleigh', 'North Carolina', 35.7796, -78.6382, 'America/New_York', 'acorn', '#C77B3A'),
  stop('mount-olive', 'Mount Olive', 'North Carolina', 35.1968, -78.0667, 'America/New_York', 'pickle', '#6FBF3A'),
  stop('atlanta', 'Atlanta', 'Georgia', 33.749, -84.388, 'America/New_York', 'peach', '#FF9966'),
  stop('key-west', 'Key West', 'Florida', 24.5551, -81.78, 'America/New_York', 'conch shell', '#FF9FB2'),
  stop('london', 'London', 'England', 51.5074, -0.1278, 'Europe/London'),
  stop('paris', 'Paris', 'France', 48.8566, 2.3522, 'Europe/Paris'),
  stop('lagos', 'Lagos', 'Nigeria', 6.5244, 3.3792, 'Africa/Lagos'),
  // 'Europe/Kiev' is the older spelling of the zone 'Europe/Kyiv', and every browser knows it.
  stop('kyiv', 'Kyiv', 'Ukraine', 50.4501, 30.5234, 'Europe/Kiev'),
  stop('kharkiv', 'Kharkiv', 'Ukraine', 49.9935, 36.2304, 'Europe/Kiev'),
  stop('cairo', 'Cairo', 'Egypt', 30.0444, 31.2357, 'Africa/Cairo'),
  stop('cape-town', 'Cape Town', 'South Africa', -33.9249, 18.4241, 'Africa/Johannesburg'),
  stop('nairobi', 'Nairobi', 'Kenya', -1.2921, 36.8219, 'Africa/Nairobi'),
  stop('dubai', 'Dubai', 'United Arab Emirates', 25.2048, 55.2708, 'Asia/Dubai'),
  stop('karachi', 'Karachi', 'Pakistan', 24.8607, 67.0011, 'Asia/Karachi'),
  stop('mumbai', 'Mumbai', 'India', 19.076, 72.8777, 'Asia/Kolkata'),
  stop('kathmandu', 'Kathmandu', 'Nepal', 27.7172, 85.324, 'Asia/Kathmandu'),
  stop('dhaka', 'Dhaka', 'Bangladesh', 23.8103, 90.4125, 'Asia/Dhaka'),
  stop('bangkok', 'Bangkok', 'Thailand', 13.7563, 100.5018, 'Asia/Bangkok'),
  stop('hong-kong', 'Hong Kong', 'China', 22.3193, 114.1694, 'Asia/Hong_Kong'),
  stop('tokyo', 'Tokyo', 'Japan', 35.6762, 139.6503, 'Asia/Tokyo'),
  stop('adelaide', 'Adelaide', 'Australia', -34.9285, 138.6007, 'Australia/Adelaide'),
  stop('sydney', 'Sydney', 'Australia', -33.8688, 151.2093, 'Australia/Sydney'),
  stop('suva', 'Suva', 'Fiji', -18.1248, 178.4501, 'Pacific/Fiji'),
  stop('auckland', 'Auckland', 'New Zealand', -36.8509, 174.7645, 'Pacific/Auckland'),
  stop('kiritimati', 'Kiritimati', 'Kiribati', 1.8721, -157.4278, 'Pacific/Kiritimati'),
  stop('praia', 'Praia', 'Cape Verde', 14.933, -23.5133, 'Atlantic/Cape_Verde'),
  stop('rio', 'Rio de Janeiro', 'Brazil', -22.9068, -43.1729, 'America/Sao_Paulo'),
  stop('buenos-aires', 'Buenos Aires', 'Argentina', -34.6037, -58.3816, 'America/Argentina/Buenos_Aires'),
  stop('st-johns', 'St. John’s', 'Newfoundland', 47.5615, -52.7126, 'America/St_Johns'),
  stop('halifax', 'Halifax', 'Nova Scotia', 44.6488, -63.5752, 'America/Halifax'),
  stop('mobile', 'Mobile', 'Alabama', 30.6954, -88.0399, 'America/Chicago', 'MoonPie', '#B9845A'),
  stop('chicago', 'Chicago', 'Illinois', 41.8781, -87.6298, 'America/Chicago'),
  stop('mexico-city', 'Mexico City', 'Mexico', 19.4326, -99.1332, 'America/Mexico_City'),
  stop('boise', 'Boise', 'Idaho', 43.615, -116.2023, 'America/Boise', 'potato', '#D9A55B'),
  stop('los-angeles', 'Los Angeles', 'California', 34.0522, -118.2437, 'America/Los_Angeles'),
  stop('anchorage', 'Anchorage', 'Alaska', 61.2181, -149.9003, 'America/Anchorage'),
  stop('honolulu', 'Honolulu', 'Hawaii', 21.3069, -157.8583, 'Pacific/Honolulu'),
  stop('pago-pago', 'Pago Pago', 'American Samoa', -14.2756, -170.702, 'Pacific/Pago_Pago'),
  stop('boston', 'Boston', 'Massachusetts', 42.3601, -71.0589, 'America/New_York'),
  // The only one between Cape Verde and Rio.
  stop('nuuk', 'Nuuk', 'Greenland', 64.1814, -51.6941, 'America/Nuuk'),
  { ...stop('washington', 'Washington', 'DC', 38.9072, -77.0369, 'America/New_York'), looking: -25 },
  { ...stop('rochester', 'Rochester', 'New York', 43.1566, -77.6088, 'America/New_York'), looking: 20 },
  { ...stop('lake-placid', 'Lake Placid', 'New York', 44.2795, -73.9799, 'America/New_York'), looking: 25 },
  stop('san-francisco', 'San Francisco', 'California', 37.7749, -122.4194, 'America/Los_Angeles'),
  stop('portland', 'Portland', 'Oregon', 45.5152, -122.6784, 'America/Los_Angeles'),
];
