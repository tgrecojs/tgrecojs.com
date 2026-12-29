// A rough idea of where the reader is, with nothing asked and nothing sent.
// Every browser knows the time zone its clock is set to ("America/New_York"); a time zone
// is named for a city, and a city has a latitude. That is far too coarse to find anyone,
// and close enough to draw their sky. The zone is read on the reader's own device and
// never leaves it.
//
// A zone that is not in the list falls back to the clock: the hours east or west of
// Greenwich give the longitude, and summer time falling in January gives away the southern
// hemisphere. Past that the sky is drawn from 40 degrees north.
import type { Place } from './astro';

/** The city each time zone is named for, to the nearest degree: [north, east]. */
const zones: Record<string, [lat: number, lon: number]> = {
  'America/New_York': [41, -74],
  'America/Detroit': [42, -83],
  'America/Toronto': [44, -79],
  'America/Chicago': [42, -88],
  'America/Winnipeg': [50, -97],
  'America/Denver': [40, -105],
  'America/Edmonton': [54, -113],
  'America/Phoenix': [33, -112],
  'America/Los_Angeles': [34, -118],
  'America/Vancouver': [49, -123],
  'America/Anchorage': [61, -150],
  'Pacific/Honolulu': [21, -158],
  'America/Halifax': [45, -64],
  'America/St_Johns': [48, -53],
  'America/Mexico_City': [19, -99],
  'America/Guatemala': [15, -91],
  'America/Costa_Rica': [10, -84],
  'America/Panama': [9, -80],
  'America/Havana': [23, -82],
  'America/Puerto_Rico': [18, -66],
  'America/Bogota': [5, -74],
  'America/Caracas': [10, -67],
  'America/Guayaquil': [-2, -80],
  'America/Lima': [-12, -77],
  'America/La_Paz': [-16, -68],
  'America/Santiago': [-33, -71],
  'America/Argentina/Buenos_Aires': [-35, -58],
  'America/Buenos_Aires': [-35, -58],
  'America/Montevideo': [-35, -56],
  'America/Sao_Paulo': [-24, -47],
  'Atlantic/Reykjavik': [64, -22],
  'Europe/London': [52, 0],
  'Europe/Dublin': [53, -6],
  'Europe/Lisbon': [39, -9],
  'Europe/Madrid': [40, -4],
  'Europe/Paris': [49, 2],
  'Europe/Brussels': [51, 4],
  'Europe/Amsterdam': [52, 5],
  'Europe/Berlin': [52, 13],
  'Europe/Zurich': [47, 9],
  'Europe/Rome': [42, 12],
  'Europe/Vienna': [48, 16],
  'Europe/Prague': [50, 14],
  'Europe/Warsaw': [52, 21],
  'Europe/Budapest': [47, 19],
  'Europe/Copenhagen': [56, 13],
  'Europe/Oslo': [60, 11],
  'Europe/Stockholm': [59, 18],
  'Europe/Helsinki': [60, 25],
  'Europe/Athens': [38, 24],
  'Europe/Bucharest': [44, 26],
  'Europe/Sofia': [43, 23],
  'Europe/Belgrade': [45, 20],
  'Europe/Kyiv': [50, 31],
  'Europe/Kiev': [50, 31],
  'Europe/Istanbul': [41, 29],
  'Europe/Moscow': [56, 38],
  'Africa/Casablanca': [34, -8],
  'Africa/Algiers': [37, 3],
  'Africa/Cairo': [30, 31],
  'Africa/Accra': [6, 0],
  'Africa/Lagos': [6, 3],
  'Africa/Addis_Ababa': [9, 39],
  'Africa/Nairobi': [-1, 37],
  'Africa/Johannesburg': [-26, 28],
  'Asia/Jerusalem': [32, 35],
  'Asia/Riyadh': [25, 47],
  'Asia/Dubai': [25, 55],
  'Asia/Tehran': [36, 51],
  'Asia/Karachi': [25, 67],
  'Asia/Tashkent': [41, 69],
  'Asia/Almaty': [43, 77],
  'Asia/Kolkata': [23, 78],
  'Asia/Calcutta': [23, 78],
  'Asia/Kathmandu': [28, 85],
  'Asia/Dhaka': [24, 90],
  'Asia/Bangkok': [14, 101],
  'Asia/Ho_Chi_Minh': [11, 107],
  'Asia/Kuala_Lumpur': [3, 102],
  'Asia/Singapore': [1, 104],
  'Asia/Jakarta': [-6, 107],
  'Asia/Manila': [15, 121],
  'Asia/Hong_Kong': [22, 114],
  'Asia/Shanghai': [31, 121],
  'Asia/Taipei': [25, 122],
  'Asia/Seoul': [38, 127],
  'Asia/Tokyo': [36, 140],
  'Australia/Perth': [-32, 116],
  'Australia/Darwin': [-12, 131],
  'Australia/Adelaide': [-35, 139],
  'Australia/Brisbane': [-27, 153],
  'Australia/Sydney': [-34, 151],
  'Australia/Melbourne': [-38, 145],
  'Australia/Hobart': [-43, 147],
  'Pacific/Auckland': [-37, 175],
  'Pacific/Fiji': [-18, 178],
  // South of the equator with no summer time: the clock alone cannot tell these from the
  // north, so each is listed.
  'America/Bahia': [-13, -38],
  'America/Fortaleza': [-4, -39],
  'America/Recife': [-8, -35],
  'America/Belem': [-1, -48],
  'America/Manaus': [-3, -60],
  'America/Cuiaba': [-16, -56],
  'America/Campo_Grande': [-20, -55],
  'America/Porto_Velho': [-9, -64],
  'America/Rio_Branco': [-10, -68],
  'America/Asuncion': [-25, -58],
  'America/Punta_Arenas': [-53, -71],
  'America/Argentina/Cordoba': [-31, -64],
  'America/Argentina/Mendoza': [-33, -69],
  'America/Argentina/Ushuaia': [-55, -68],
  'Africa/Maputo': [-26, 33],
  'Africa/Harare': [-18, 31],
  'Africa/Lusaka': [-15, 28],
  'Africa/Windhoek': [-23, 17],
  'Africa/Gaborone': [-25, 26],
  'Africa/Luanda': [-9, 13],
  'Africa/Dar_es_Salaam': [-7, 39],
  'Africa/Kinshasa': [-4, 15],
  'Africa/Lubumbashi': [-12, 27],
  'Africa/Blantyre': [-16, 35],
  'Indian/Antananarivo': [-19, 48],
  'Indian/Mauritius': [-20, 58],
  'Indian/Reunion': [-21, 55],
  'Asia/Makassar': [-5, 119],
  'Asia/Jayapura': [-3, 141],
  'Asia/Dili': [-9, 126],
  'Pacific/Port_Moresby': [-9, 147],
  'Pacific/Guadalcanal': [-9, 160],
  'Pacific/Efate': [-18, 168],
  'Pacific/Noumea': [-22, 166],
  'Pacific/Tongatapu': [-21, -175],
  'Pacific/Apia': [-14, -172],
  'Pacific/Pago_Pago': [-14, -171],
  'Pacific/Rarotonga': [-21, -160],
  'Pacific/Tahiti': [-18, -150],
  'Pacific/Chatham': [-44, -177],
};

/** The sky when nothing is known: the middle of the northern hemisphere's crowd. */
export const NORTH = 40;

/** Hours ahead of Greenwich on a given day, by this device's clock. */
const hoursEast = (date: Date) => -date.getTimezoneOffset() / 60;

export interface Guess {
  place: Place;
  /** The time zone's name, when the device gives one. */
  zone: string | null;
  /** Whether the zone's own city was found, or only the clock was used. */
  city: boolean;
}

export const guessPlace = (year = new Date().getFullYear()): Guess => {
  let zone: string | null = null;
  try {
    zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? null;
  } catch {}
  const known = zone ? zones[zone] : undefined;
  if (known) return { place: { lat: known[0], lon: known[1] }, zone, city: true };

  // Winter time is the true one: summer time puts the clock an hour ahead of the sun.
  const january = hoursEast(new Date(year, 0, 15));
  const july = hoursEast(new Date(year, 6, 15));
  const south = january > july || /^(Australia|Antarctica|America\/Argentina)\//.test(zone ?? '');
  // Clocks run to fourteen hours ahead of Greenwich; a longitude stops at 180.
  const lon = ((Math.min(january, july) * 15 + 540) % 360) - 180;
  return { place: { lat: south ? -35 : NORTH, lon }, zone, city: false };
};

/** "41° N, 74° W" */
export const placeWords = ({ lat, lon }: Place) =>
  `${Math.abs(Math.round(lat))}° ${lat < 0 ? 'S' : 'N'}, ${Math.abs(Math.round(lon))}° ${lon < 0 ? 'W' : 'E'}`;
