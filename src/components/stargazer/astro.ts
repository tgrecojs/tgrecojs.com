// Where things are in the sky for one place and one moment. Pure arithmetic,
// no page: the star field, the terminal and a test script all call it.
//
// The sun and moon use the short "low precision" series from the Astronomical Almanac: the
// sun to about a hundredth of a degree, the moon to about a third of a degree, which is
// under a pixel or two at the size the sky is drawn. Star catalogues give positions for the
// year 2000; `ofDate` carries one forward to the date being drawn.

export interface Place {
  /** Degrees north of the equator; south is negative. */
  lat: number;
  /** Degrees east of Greenwich; west is negative. */
  lon: number;
}

/** A direction in the sky as seen from the ground: east, north and up parts of a unit vector. */
export type Seen = [east: number, north: number, up: number];

const RAD = Math.PI / 180;
const sin = (deg: number) => Math.sin(deg * RAD);
const cos = (deg: number) => Math.cos(deg * RAD);
const turn = (deg: number) => ((deg % 360) + 360) % 360;

/** Days since noon on 1 January 2000 (Greenwich), the zero the formulas count from. */
const days = (date: Date) => date.getTime() / 86_400_000 - 10_957.5;

/** How far the sky has turned over Greenwich, in degrees. */
const siderealAtGreenwich = (date: Date) => turn(280.46061837 + 360.98564736629 * days(date));

/** A point on the star map (hours of right ascension, degrees of declination) as seen from a place. */
export const seen = (ra: number, dec: number, place: Place, date: Date): Seen => {
  const hourAngle = siderealAtGreenwich(date) + place.lon - ra * 15;
  return [
    -cos(dec) * sin(hourAngle),
    sin(dec) * cos(place.lat) - cos(dec) * cos(hourAngle) * sin(place.lat),
    sin(place.lat) * sin(dec) + cos(place.lat) * cos(dec) * cos(hourAngle),
  ];
};

/** Degrees above the horizon (below is negative). */
export const altitude = ([, , up]: Seen) => Math.asin(Math.max(-1, Math.min(1, up))) / RAD;
/** Compass bearing: 0 north, 90 east, 180 south, 270 west. */
export const bearing = ([east, north]: Seen) => turn(Math.atan2(east, north) / RAD);

const OBLIQUITY = 23.4393;
/** From the plane of the earth's orbit (longitude and latitude, degrees) to the star map. */
const fromEcliptic = (lon: number, lat: number): [ra: number, dec: number] => {
  const ra = Math.atan2(sin(lon) * cos(OBLIQUITY) - Math.tan(lat * RAD) * sin(OBLIQUITY), cos(lon)) / RAD;
  const dec = Math.asin(sin(lat) * cos(OBLIQUITY) + cos(lat) * sin(OBLIQUITY) * sin(lon)) / RAD;
  return [turn(ra) / 15, dec];
};

/**
 * A catalogue position (equinox J2000) as it stands on a later date. The earth's axis
 * swings slowly round, which slides every star along the sun's path by about 1.4 degrees a
 * century: small, but it would put the stars a third of a degree out against the moon and
 * the horizon by now.
 */
export const ofDate = (ra: number, dec: number, date: Date): [ra: number, dec: number] => {
  const along = ra * 15;
  const lat = Math.asin(sin(dec) * cos(OBLIQUITY) - cos(dec) * sin(OBLIQUITY) * sin(along)) / RAD;
  const lon = Math.atan2(sin(along) * cos(OBLIQUITY) + Math.tan(dec * RAD) * sin(OBLIQUITY), cos(along)) / RAD;
  return fromEcliptic(lon + (1.396888 * days(date)) / 36_525, lat);
};

export const sunLongitude = (date: Date) => {
  const n = days(date);
  const anomaly = 357.528 + 0.9856003 * n;
  return turn(280.46 + 0.9856474 * n + 1.915 * sin(anomaly) + 0.02 * sin(2 * anomaly));
};
export const sunOnMap = (date: Date) => fromEcliptic(sunLongitude(date), 0);

export const moonEcliptic = (date: Date): [lon: number, lat: number] => {
  const t = days(date) / 36_525;
  const lon =
    218.32 +
    481_267.881 * t +
    6.29 * sin(135.0 + 477_198.87 * t) -
    1.27 * sin(259.3 - 413_335.36 * t) +
    0.66 * sin(235.7 + 890_534.22 * t) +
    0.21 * sin(269.9 + 954_397.74 * t) -
    0.19 * sin(357.5 + 35_999.05 * t) -
    0.11 * sin(186.5 + 966_404.03 * t);
  const lat =
    5.13 * sin(93.3 + 483_202.02 * t) +
    0.28 * sin(228.2 + 960_400.89 * t) -
    0.28 * sin(318.3 + 6_003.15 * t) -
    0.17 * sin(217.6 - 407_332.21 * t);
  return [turn(lon), lat];
};
export const moonOnMap = (date: Date) => fromEcliptic(...moonEcliptic(date));

export const sunSeen = (place: Place, date: Date) => seen(...sunOnMap(date), place, date);
export const moonSeen = (place: Place, date: Date) => seen(...moonOnMap(date), place, date);

/**
 * The moment to draw the sky for. At night that is the moment asked for. By day the stars
 * that are overhead are the ones nobody can see, so the sky is drawn for the coming evening
 * instead: ten o'clock by the sun at that longitude, the hour star charts are drawn for.
 * Where ten is not dark (a northern summer), it is the first dark moment after now, or
 * the darkest one where the night never gets fully dark.
 */
export const nightfall = (place: Place, from: Date): { at: Date; why: 'now' | 'evening' | 'dusk' } => {
  const dark = (at: Date, below: number) => altitude(sunSeen(place, at)) < below;
  if (dark(from, -8)) return { at: from, why: 'now' };
  const DAY = 86_400_000;
  const ten = ((((22 - place.lon / 15) / 24) % 1) + 1) % 1;
  let evening = (Math.floor(from.getTime() / DAY) + ten) * DAY;
  if (evening < from.getTime()) evening += DAY;
  if (dark(new Date(evening), -8)) return { at: new Date(evening), why: 'evening' };
  let lowest = { at: from, sun: altitude(sunSeen(place, from)) };
  for (let minutes = 10; minutes <= 24 * 60; minutes += 10) {
    const at = new Date(from.getTime() + minutes * 60_000);
    const sun = altitude(sunSeen(place, at));
    if (sun < -12) return { at, why: 'dusk' };
    if (sun < lowest.sun) lowest = { at, sun };
  }
  // North of about 55 degrees in early summer the sun never gets that far down, but the
  // brighter stars still show around midnight: draw that moment.
  if (lowest.sun < -6) return { at: lowest.at, why: 'dusk' };
  // The far north or south in summer: it does not get dark at all, so the moment stands.
  return { at: from, why: 'now' };
};

/**
 * A view of the sky: the direction faced (a compass bearing and a height above the
 * horizon) and the scale. It turns a seen direction into a point on the page, keeping
 * shapes true (a stereographic projection, the one star charts use), or null when the
 * direction is too far behind the viewer to draw.
 */
export const view = (facing: number, height: number, centre: [x: number, y: number], scale: number) => {
  const right: Seen = [cos(facing), -sin(facing), 0];
  const up: Seen = [-sin(height) * sin(facing), -sin(height) * cos(facing), cos(height)];
  const ahead: Seen = [cos(height) * sin(facing), cos(height) * cos(facing), sin(height)];
  const dot = (a: Seen, b: Seen) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return (at: Seen): [x: number, y: number] | null => {
    const depth = dot(at, ahead);
    if (depth < -0.35) return null;
    return [centre[0] + (scale * dot(at, right)) / (1 + depth), centre[1] - (scale * dot(at, up)) / (1 + depth)];
  };
};

/** A point on the horizon circle, or above it, from a bearing and a height in degrees. */
export const fromCompass = (compass: number, height = 0): Seen => [
  cos(height) * sin(compass),
  cos(height) * cos(compass),
  sin(height),
];

const POINTS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
/** "south-west" for 225, and so on. */
export const compassWord = (deg: number) => POINTS[Math.round(turn(deg) / 45) % 8];
