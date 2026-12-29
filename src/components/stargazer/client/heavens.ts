// The real sky behind the page. The bright stars are drawn where they stand
// for one place and one moment, as if the page were a window facing one way with the
// horizon along its foot: figures rise on one side, cross, and set on the other as the
// night and the year go on. The moon is at its true place, lit from the side the sun is on.
//
// The place is a guess from the device's time zone unless the reader chooses otherwise in
// "Tonight's sky" (their own location, or 40 degrees north for everyone). All of it is
// worked out on the reader's device; nothing is sent anywhere.
//
// Figures keep their lines and names hidden until the pointer finds them, as before.
import {
  altitude,
  bearing,
  compassWord,
  fromCompass,
  moonSeen,
  nightfall,
  ofDate,
  seen,
  sunSeen,
  view,
  type Place,
  type Seen,
} from '../astro';
import { placeWords } from '../place';
import { moonOn, moonSvg } from '../sky';
import { figures, stars, type StarId } from '../stars';
import { facing, on, send, setFacing, setPlace, skyDateSet, skyNow, skyPlace, type PlaceMode } from './store';

const NS = 'http://www.w3.org/2000/svg';
const root = document.documentElement;
const field = document.querySelector<SVGSVGElement>('[data-starfield]');
const moonEl = document.querySelector<HTMLElement>('.vs-sky-moon');
const all = <T extends Element = HTMLElement>(selector: string) => [...document.querySelectorAll<T>(selector)];
const el = <K extends keyof SVGElementTagNameMap>(name: K, attrs: Record<string, string | number> = {}) => {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  return node;
};
const fix = (n: number) => Number(n.toFixed(1));
const deg = (rad: number) => (rad * 180) / Math.PI;
const list = new Intl.ListFormat('en', { style: 'long', type: 'conjunction' });
const inSentence = (name: string) => name.replace(/^The /, 'the ');

export interface SkyReport {
  place: Place;
  mode: PlaceMode;
  at: Date;
  /** `evening` or `dusk` when the sky was drawn for tonight, because it is day where the reader is. */
  why: 'now' | 'evening' | 'dusk';
  facing: number;
  inView: string[];
  /** The same figures, with how many lines each has: the game charts them one line at a time. */
  figures: { id: string; name: string; lines: number }[];
  /** Up, but behind the viewer or overhead: a name and the way to turn. */
  alsoUp: { name: string; towards: string }[];
  moon: { up: boolean; towards: string };
}
let report: SkyReport | null = null;
export const skyReport = () => report;
/** Set once the page is listening for the pointer: lights the figure under it again after a redraw. */
let relook: (() => void) | null = null;

/** Figures the game has charted so far: how many of each one's lines are drawn for good. */
const charted = new Map<string, number>();
const showCharted = (group: SVGGElement, lines: number) => {
  [...group.querySelectorAll('line')].forEach((line, i) => line.toggleAttribute('data-on', i < lines));
  group.toggleAttribute('data-charted', lines >= Math.max(1, group.querySelectorAll('line').length));
};
export const chart = (id: string, lines: number) => {
  charted.set(id, lines);
  const group = field?.querySelector<SVGGElement>(`[data-const="${id}"]`);
  if (group) showCharted(group, lines);
};
export const clearChart = () => {
  charted.clear();
  for (const group of field?.querySelectorAll<SVGGElement>('[data-const]') ?? []) showCharted(group, 0);
};

/** The figures on the page now: what the pointer is tested against. */
let found: { group: SVGGElement; left: number; top: number; right: number; bottom: number }[] = [];

const POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

const draw = () => {
  if (!field) return;
  const { place, mode } = skyPlace();
  const { at, why } = nightfall(place, skyNow());
  const W = innerWidth;
  const H = innerHeight;
  // Wide enough to take in a third of the horizon, and never so small that a figure is a speck.
  const scale = Math.max(W / 2 / Math.tan(Math.PI / 6), H / 2 / Math.tan(Math.PI / 9));
  // Tilted so the horizon sits just above the foot of the page.
  const height = deg(2 * Math.atan((H / 2 - 60) / scale));
  const face = facing(place);
  const project = view(face, height, [W / 2, H / 2], scale);
  const onPage = ([x, y]: [number, number], pad = 0) => x >= -pad && x <= W + pad && y >= -pad && y <= H + pad;

  field.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const nodes: SVGElement[] = [];

  // The ground: everything under the horizon, a shade darker, with the compass along it.
  const rim: [number, number][] = [];
  for (let b = -105; b <= 105; b += 3) {
    const p = project(fromCompass(face + b));
    if (p) rim.push(p);
  }
  if (rim.length > 1) {
    const line = rim.map(([x, y], i) => `${i ? 'L' : 'M'}${fix(x)} ${fix(y)}`).join('');
    nodes.push(el('path', { class: 'vs-ground', d: `${line}L${fix(rim.at(-1)![0])} ${H + 20}L${fix(rim[0][0])} ${H + 20}Z` }));
    nodes.push(el('path', { class: 'vs-horizon', d: line }));
  }
  POINTS.forEach((letter, i) => {
    const p = project(fromCompass(i * 45));
    if (!p || !onPage(p)) return;
    nodes.push(el('path', { class: 'vs-horizon', d: `M${fix(p[0])} ${fix(p[1])}v6` }));
    const text = el('text', { class: 'vs-compass', x: fix(p[0]), y: fix(p[1] + 20) });
    text.textContent = letter;
    nodes.push(text);
  });

  // Every star: where it is seen, and where that lands on the page.
  const spots = new Map<StarId, { up: number; at: [number, number] | null; dir: Seen }>();
  for (const star of stars) {
    const dir = seen(...ofDate(star.ra, star.dec, at), place, at);
    const up = altitude(dir);
    spots.set(star.id, { up, dir, at: up > -0.5 ? project(dir) : null });
  }
  const dot = (id: StarId) => {
    const star = stars.find((s) => s.id === id)!;
    const spot = spots.get(id)!;
    if (!spot.at || !onPage(spot.at, 8)) return null;
    return el('circle', {
      cx: fix(spot.at[0]),
      cy: fix(spot.at[1]),
      r: Math.max(0.9, Math.min(3.4, 2.66 - 0.44 * star.mag)).toFixed(2),
      fill: star.tint ?? '#fff',
      // Stars dim as they near the horizon, as they do through the thicker air.
      opacity: Math.max(0.35, Math.min(1, spot.up / 12)).toFixed(2),
    });
  };

  const drawn = new Set<StarId>();
  const inView: string[] = [];
  const inViewFigures: SkyReport['figures'] = [];
  const alsoUp: SkyReport['alsoUp'] = [];
  found = [];
  for (const figure of figures) {
    const ids = [...new Set(figure.paths.flat())];
    const risen = ids.filter((id) => spots.get(id)!.up > 3);
    if (risen.length < ids.length * 0.6) continue;
    const here = ids.map((id) => spots.get(id)!.at).filter((p): p is [number, number] => p !== null && onPage(p));
    // In view when most of the figure is on the page; otherwise it is up, but somewhere else.
    if (here.length < ids.length * 0.6) {
      const mean = risen.reduce<Seen>((sum, id) => spots.get(id)!.dir.map((n, i) => sum[i] + n) as Seen, [0, 0, 0]);
      const high = altitude(mean.map((n) => n / Math.hypot(...mean)) as Seen) > 70;
      alsoUp.push({ name: figure.name, towards: high ? 'overhead' : `to the ${compassWord(bearing(mean))}` });
      continue;
    }
    inView.push(figure.name);

    const group = el('g', { class: 'vs-fig', 'data-const': figure.id });
    let n = 0;
    for (const path of figure.paths) {
      for (let i = 1; i < path.length; i++) {
        const a = spots.get(path[i - 1])!.at;
        const b = spots.get(path[i])!.at;
        if (!a || !b || (!onPage(a, 40) && !onPage(b, 40))) continue;
        const line = el('line', { x1: fix(a[0]), y1: fix(a[1]), x2: fix(b[0]), y2: fix(b[1]), pathLength: 1 });
        line.style.setProperty('--i', String(n++));
        group.append(line);
      }
    }
    for (const id of ids) {
      if (drawn.has(id)) continue;
      const star = dot(id);
      if (star) group.append(star);
      drawn.add(id);
    }
    const xs = here.map((p) => p[0]);
    const ys = here.map((p) => p[1]);
    const pad = ids.length === 1 ? 22 : 14;
    const box = { left: Math.min(...xs) - pad, right: Math.max(...xs) + pad, top: Math.min(...ys) - pad, bottom: Math.max(...ys) + pad };
    // The name goes under the figure, or over it when there is no room below.
    const under = box.bottom + 12 < H - 70;
    const label = el('text', { x: fix((box.left + box.right) / 2), y: fix(under ? box.bottom + 10 : box.top - 18) });
    label.textContent = figure.name;
    group.append(label);
    showCharted(group, charted.get(figure.id) ?? 0);
    inViewFigures.push({ id: figure.id, name: figure.name, lines: n });
    nodes.push(group);
    found.push({ group, ...box });
  }
  // The rest: bright stars that belong to no figure on the page.
  for (const star of stars) {
    if (drawn.has(star.id)) continue;
    const node = dot(star.id);
    if (node) nodes.push(node);
  }
  field.replaceChildren(...nodes);

  // The moon, at its place, with its lit side towards the sun.
  const moonDir = moonSeen(place, at);
  const moonAt = altitude(moonDir) > -1 ? project(moonDir) : null;
  const moonUp = altitude(moonDir) > 0;
  if (moonEl) {
    const size = 44;
    moonEl.hidden = !moonAt || !onPage(moonAt, size);
    if (moonAt && !moonEl.hidden) {
      const sun = sunSeen(place, at);
      const along = sun[0] * moonDir[0] + sun[1] * moonDir[1] + sun[2] * moonDir[2];
      const step = moonDir.map((n, i) => n + 0.02 * (sun[i] - along * n)) as Seen;
      const next = project(step.map((n) => n / Math.hypot(...step)) as Seen) ?? moonAt;
      const lean = Math.atan2(next[1] - moonAt[1], next[0] - moonAt[0]);
      moonEl.innerHTML = moonSvg({ ...moonOn(at), waxing: true }, size);
      moonEl.style.translate = `${fix(moonAt[0] - size / 2)}px ${fix(moonAt[1] - size / 2)}px`;
      moonEl.style.rotate = `${lean.toFixed(3)}rad`;
    }
  }
  // South of the equator the moon is seen the other way up: the small moons flip to match.
  root.toggleAttribute('data-south', place.lat < 0);

  report = {
    place,
    mode,
    at,
    why,
    facing: face,
    inView,
    figures: inViewFigures,
    alsoUp,
    moon: { up: moonUp, towards: compassWord(bearing(moonDir)) },
  };
  describe(report);
  // The figures are new nodes: the one under a resting pointer would otherwise go dark.
  relook?.();
  send('drawn');
};

/** The same sky in words: "Tonight's sky", the bar shown while the windows are away. */
const describe = (now: SkyReport) => {
  const way = compassWord(now.facing);
  const names = now.inView.map(inSentence);
  const seeing = names.length
    ? `Facing ${way}: ${list.format(names)}.`
    : `Facing ${way}, none of the named figures is in view just now.`;
  // The window names a handful; the terminal's `sky` lists them all.
  const some = now.alsoUp.slice(0, 5).map((f) => `${inSentence(f.name)} (${f.towards})`);
  const more = now.alsoUp.length - some.length;
  const elsewhere = some.length ? `Also up: ${list.format(more ? [...some, `${more} more`] : some)}.` : '';
  for (const node of all('[data-sky-view]')) node.textContent = seeing;
  for (const node of all('[data-sky-also]')) node.textContent = elsewhere;
  for (const node of all('[data-sky-moonpos]')) {
    node.textContent = now.moon.up ? `Up now, in the ${now.moon.towards}.` : 'Below the horizon just now.';
  }
  const hour = now.at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const when =
    now.why === 'evening'
      ? 'about ten tonight, since it is day there now'
      : now.why === 'dusk'
        ? 'nightfall, since it is day there now'
        : skyDateSet()
          ? `${hour} that night`
          : 'right now';
  for (const node of all('[data-sky-from]')) node.textContent = `Seen from ${placeWords(now.place)}, drawn for ${when}.`;

  const count = now.inView.length;
  const gazing = `Facing ${way}. ${count === 0 ? 'No figures' : count === 1 ? 'One figure' : `${count} figures`} in view${count ? ': point at the stars to find them.' : ': try turning.'}`;
  // A status line: written only when it changes, or it would be read out again every minute.
  for (const node of all('[data-gaze-text]')) if (node.textContent !== gazing) node.textContent = gazing;
  for (const node of all('[data-turn]')) {
    const to = compassWord(now.facing + 45 * Number(node.dataset.turn));
    node.setAttribute('aria-label', `Turn ${node.dataset.turn === '1' ? 'right' : 'left'}, to face ${to}`);
  }

  const { guess } = skyPlace();
  for (const node of all('[data-place-guess]')) {
    node.textContent = `${placeWords(guess.place)}${guess.zone ? ` (${guess.zone.replaceAll('_', ' ')})` : ''}`;
  }
  for (const radio of all<HTMLInputElement>('input[name="vs-place"]')) radio.checked = radio.value === now.mode;
};

if (field) {
  // Every script on the page is loaded together: a failure here must not stop the rest.
  try {
    draw();
  } catch (error) {
    console.error(error);
  }
  on('sky', draw);
  // The sky turns a quarter of a degree a minute.
  setInterval(draw, 60_000);
  let queued = 0;
  addEventListener('resize', () => {
    cancelAnimationFrame(queued);
    queued = requestAnimationFrame(draw);
  });

  // ─── Finding figures ───
  // The sky sits behind the page and gets no pointer events of its own. Instead: when the
  // pointer is over bare sky (not a window, the menu bar or a control), the smallest figure
  // whose box it is inside draws its lines and shows its name.
  const overSky = (target: EventTarget | null) =>
    !(target instanceof Element) ||
    !target.closest('.vs-bar, .vs-win, dialog, a, button, input, label, .proto-picker, .vs-saver, .vs-gaze, .vs-game');
  let pointer: PointerEvent | null = null;
  let waiting = 0;
  let fade = 0;
  const look = () => {
    waiting = 0;
    if (!pointer) return;
    const { clientX: x, clientY: y } = pointer;
    const under = overSky(pointer.target)
      ? found
          .filter((f) => x >= f.left && x <= f.right && y >= f.top && y <= f.bottom)
          .sort((a, b) => (a.right - a.left) * (a.bottom - a.top) - (b.right - b.left) * (b.bottom - b.top))[0]
      : undefined;
    for (const f of found) f.group.toggleAttribute('data-lit', f === under);
  };
  relook = () => {
    if (pointer?.pointerType === 'mouse') look();
  };
  addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse') return;
      pointer = event;
      waiting ||= requestAnimationFrame(look);
    },
    { passive: true },
  );
  // A finger cannot hover: a tap on the stars shows the figure for a few seconds.
  addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse') return;
    pointer = event;
    look();
    clearTimeout(fade);
    fade = window.setTimeout(() => found.forEach((f) => f.group.removeAttribute('data-lit')), 5000);
  });

  // ─── Turning to face another way ───
  const turnBy = (steps: number) => report && setFacing(report.facing + 45 * steps);
  for (const button of all('[data-turn]')) button.addEventListener('click', () => turnBy(Number(button.dataset.turn)));
  // While the windows are away, the arrow keys turn too (and do nothing else on the page).
  addEventListener(
    'keydown',
    (event) => {
      if (!root.hasAttribute('data-gaze') || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      // Not while a game is on, the screensaver is up, or the arrows have work of their own
      // (a text field, the radio buttons in a window).
      if (root.hasAttribute('data-play') || document.querySelector('.vs-saver[data-on]')) return;
      if (event.target instanceof Element && event.target.closest('input, textarea, select, dialog')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      // A held key repeats thirty times a second, and each turn redraws the sky: one turn a press.
      if (event.repeat) return;
      turnBy(event.key === 'ArrowRight' ? 1 : -1);
    },
    true,
  );

  // ─── Choosing where the sky is seen from ───
  const status = (text: string) => all('[data-place-status]').forEach((node) => (node.textContent = text));
  let asking = 0;
  const locate = () => {
    const mine = ++asking;
    const before = report?.mode ?? 'zone';
    const refused = (why: string) => {
      // Another choice was made while the browser was asking: that one stands.
      if (mine !== asking) return;
      status(why);
      for (const radio of all<HTMLInputElement>('input[name="vs-place"]')) radio.checked = radio.value === before;
    };
    if (!('geolocation' in navigator)) return refused('This browser cannot share a location, so the sky stays as it was.');
    status('Asking your browser…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (mine !== asking) return;
        // Kept to the nearest degree: plenty for the sky, and no more exact than it needs to be.
        setPlace('here', { lat: Math.round(coords.latitude), lon: Math.round(coords.longitude) });
        status('Kept on this device only. Choosing another option forgets it.');
      },
      () => refused('The browser did not share a location, so the sky stays as it was.'),
      { maximumAge: 3_600_000, timeout: 15_000 },
    );
  };
  for (const radio of all<HTMLInputElement>('input[name="vs-place"]')) {
    radio.addEventListener('change', () => {
      if (!radio.checked) return;
      if (radio.value === 'here') return locate();
      asking += 1;
      status('');
      setPlace(radio.value as PlaceMode);
    });
  }
}
