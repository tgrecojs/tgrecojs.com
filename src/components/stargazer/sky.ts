// What the sky is doing on a given date: the moon's phase and the year's meteor
// showers. Pure functions of a Date, so there is no outside service and nothing to keep up
// to date. Used by the page scripts (the visitor's own date) and by the terminal.

const DAY = 86_400_000;

export interface Shower {
  name: string;
  /** Month (1 to 12) and day of the peak night. The same date is used every year. */
  peak: [month: number, day: number];
  /** Days the shower is under way before and after its peak. */
  before: number;
  after: number;
  /** Meteors an hour at the peak under a dark sky (the zenithal hourly rate). */
  zhr: number;
  /** How fast its meteors meet the air, km/s. Faster showers draw quicker streaks. */
  speed: number;
  /** The way its streaks fall on this screen, in degrees clockwise from "to the right". */
  angle: number;
}

/** The nine showers worth a note, with the dates the International Meteor Organization lists. */
export const showers: Shower[] = [
  { name: 'Quadrantids', peak: [1, 3], before: 6, after: 9, zhr: 110, speed: 41, angle: 150 },
  { name: 'Lyrids', peak: [4, 22], before: 8, after: 8, zhr: 18, speed: 49, angle: 36 },
  { name: 'Eta Aquariids', peak: [5, 6], before: 17, after: 22, zhr: 50, speed: 66, angle: 160 },
  { name: 'Delta Aquariids', peak: [7, 30], before: 18, after: 24, zhr: 25, speed: 41, angle: 28 },
  { name: 'Perseids', peak: [8, 12], before: 26, after: 12, zhr: 100, speed: 59, angle: 142 },
  { name: 'Orionids', peak: [10, 21], before: 19, after: 17, zhr: 20, speed: 66, angle: 40 },
  { name: 'Leonids', peak: [11, 17], before: 11, after: 13, zhr: 15, speed: 71, angle: 155 },
  { name: 'Geminids', peak: [12, 14], before: 10, after: 6, zhr: 150, speed: 35, angle: 118 },
  { name: 'Ursids', peak: [12, 22], before: 5, after: 4, zhr: 10, speed: 33, angle: 30 },
];

/** A night with no shower: the odd stray meteor. */
export const sporadic = { angle: 151, speed: 52 };

export interface Tonight {
  shower: Shower;
  peak: Date;
  /** Whole days until the peak; negative once it has passed. */
  days: number;
  /** The peak night, or the night either side of it. */
  atPeak: boolean;
}

const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const daysUntil = (from: Date, to: Date) => Math.round((midnight(to) - midnight(from)) / DAY);

const around = (shower: Shower, date: Date): Tonight[] =>
  [-1, 0, 1].map((offset) => {
    const peak = new Date(date.getFullYear() + offset, shower.peak[0] - 1, shower.peak[1]);
    const days = daysUntil(date, peak);
    return { shower, peak, days, atPeak: Math.abs(days) <= 1 };
  });

/** The shower under way on this date, if any. When two overlap, the busier one tonight. */
export const showerOn = (date: Date): Tonight | null => {
  const active = showers
    .flatMap((s) => around(s, date))
    .filter((t) => t.days <= t.shower.before && -t.days <= t.shower.after);
  const busy = (t: Tonight) => t.shower.zhr / (1 + Math.abs(t.days));
  return active.sort((a, b) => busy(b) - busy(a))[0] ?? null;
};

/** The next peak on or after this date. */
export const nextShower = (date: Date): Tonight =>
  showers
    .flatMap((s) => around(s, date))
    .filter((t) => t.days >= 0)
    .sort((a, b) => a.days - b.days)[0];

/** The shortest and longest wait between shooting stars, in milliseconds. */
export const meteorGap = (tonight: Tonight | null): [min: number, max: number] => {
  if (!tonight) return [6000, 15_000];
  if (!tonight.atPeak) return [4500, 11_000];
  if (tonight.shower.zhr >= 100) return [1800, 4500];
  return tonight.shower.zhr >= 40 ? [2500, 6000] : [3500, 8000];
};

// ─── The moon ───

const SYNODIC = 29.530588853; // days from one new moon to the next
const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14); // a new moon to count from

export interface Moon {
  /** 0 at new moon, 0.5 at full, back to 1 at the next new moon. */
  phase: number;
  /** The share of the disc that is lit, 0 to 1. */
  lit: number;
  name: string;
  waxing: boolean;
}

/** Good to about half a day, which is closer than a 16-pixel drawing can show. */
export const moonOn = (date: Date): Moon => {
  const age = ((((date.getTime() - NEW_MOON) / DAY) % SYNODIC) + SYNODIC) % SYNODIC;
  const phase = age / SYNODIC;
  const lit = (1 - Math.cos(2 * Math.PI * phase)) / 2;
  const waxing = phase < 0.5;
  // The four named moments last about a day either side; the rest of the month is in between.
  const near = (at: number) => Math.min(Math.abs(phase - at), 1 - Math.abs(phase - at)) < 0.034;
  const name = near(0)
    ? 'New moon'
    : near(0.25)
      ? 'First quarter'
      : near(0.5)
        ? 'Full moon'
        : near(0.75)
          ? 'Last quarter'
          : `${waxing ? 'Waxing' : 'Waning'} ${lit > 0.5 ? 'gibbous' : 'crescent'}`;
  return { phase, lit, name, waxing };
};

/** The moon as an SVG: a dark disc with the lit part drawn over it, as seen from the north. */
export const moonSvg = ({ lit, waxing }: Moon, size = 16) => {
  const c = 12;
  const r = 10;
  // The lit limb is a half circle; the edge of the shadow is half an ellipse that narrows
  // to a line at the quarters and swells to the other half circle at full.
  const rx = (r * Math.abs(1 - 2 * lit)).toFixed(2);
  const limb = waxing ? 1 : 0;
  const edge = (waxing ? lit > 0.5 : lit <= 0.5) ? 1 : 0;
  const light = `M${c} ${c - r}A${r} ${r} 0 0 ${limb} ${c} ${c + r}A${rx} ${r} 0 0 ${edge} ${c} ${c - r}Z`;
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" focusable="false"><circle cx="${c}" cy="${c}" r="${r}" fill="#1c2540"/><path d="${light}" fill="#f3ecd6"/><circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>`;
};

const longDay = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });

/** One line on the showers for this date, for the sky window and the terminal. */
export const showerLine = (date: Date) => {
  const tonight = showerOn(date);
  if (tonight?.atPeak) {
    return `The ${tonight.shower.name} are at their peak, so the sky here is at its busiest.`;
  }
  if (tonight && tonight.days > 0) {
    return `The ${tonight.shower.name} are under way and peak on ${longDay(tonight.peak)}, in ${tonight.days} days.`;
  }
  if (tonight) return `The ${tonight.shower.name} are fading: their peak was ${longDay(tonight.peak)}.`;
  const next = nextShower(date);
  return `No shower tonight, only the odd stray. Next: the ${next.shower.name}, peaking ${longDay(next.peak)}.`;
};
