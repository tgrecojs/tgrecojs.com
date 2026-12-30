// Shooting stars. One streak every several seconds, somewhere in the sky behind
// the windows. The calendar sets the pace: on a shower's peak nights they come every few
// seconds and fall the way that shower falls; on an ordinary night there is the odd stray.
// Nothing runs with reduced motion, in a hidden tab, or once the box in "About" is unticked.
import { meteorGap, showerOn, sporadic } from '../sky';
import { between, calm, on, setting, skyNow } from './store';

const sky = document.querySelector<HTMLElement>('[data-meteors]');
const toggle = document.querySelector<HTMLInputElement>('[data-meteors-toggle]');
const note = document.querySelector<HTMLElement>('[data-meteors-note]');

if (sky) {
  const wanted = setting('stargazer-meteors', true);
  let timer = 0;
  const running = () => wanted.get() && !calm.matches && !document.hidden;

  // A path for the head: a start point, then `travel` pixels along `angle`.
  const path = (bright: boolean, heading: number) => {
    const angle = between(heading - 8, heading + 8);
    const travel = Math.min(between(260, 520), innerWidth * 0.7) * (bright ? 1.35 : 1);
    const leftward = Math.cos((angle * Math.PI) / 180) < 0;
    return {
      angle,
      x: leftward ? between(innerWidth * 0.12, innerWidth + 60) : between(-60, innerWidth * 0.88),
      y: between(-30, innerHeight * 0.72),
      dx: Math.cos((angle * Math.PI) / 180) * travel,
      dy: Math.sin((angle * Math.PI) / 180) * travel,
    };
  };

  const streak = (bright = false) => {
    const tonight = showerOn(skyNow());
    // During a shower most streaks belong to it; a few strays still wander in.
    const source = tonight && Math.random() < 0.85 ? tonight.shower : sporadic;

    // Windows cover most of the sky, so try a few paths and keep one that shows itself in
    // the gaps. It may still pass behind a window on the way, which is the point: the sky
    // is further away than the desktop.
    // With the windows away (looking at the sky, or playing the game) the whole sky shows.
    const gazing = ['data-gaze', 'data-play'].some((name) => document.documentElement.hasAttribute(name));
    const covered = [...document.querySelectorAll(gazing ? '.vs-bar' : '.vs-bar, .vs-win')].map((el) =>
      el.getBoundingClientRect(),
    );
    const inSky = (px: number, py: number) =>
      px >= 0 &&
      px <= innerWidth &&
      py >= 0 &&
      py <= innerHeight &&
      !covered.some((r) => px >= r.left && px <= r.right && py >= r.top && py <= r.bottom);
    const shown: { p: ReturnType<typeof path>; seen: number }[] = [];
    for (let tries = 0; tries < 28; tries++) {
      const p = path(bright, source.angle);
      let seen = 0;
      // The streak is brightest over the first two thirds of its flight.
      for (let t = 0.05; t < 0.7; t += 0.08) if (inSky(p.x + p.dx * t, p.y + p.dy * t)) seen++;
      if (seen >= 3) shown.push({ p, seen });
    }
    // No sky showing at all (a phone, where the windows fill the screen): draw nothing.
    if (!shown.length) return;
    // Any path that shows may be picked, the clearer ones more often, so the streaks are
    // not always in the one widest gap.
    let pick = Math.random() * shown.reduce((sum, c) => sum + c.seen, 0);
    const { angle, x, y, dx, dy } = (shown.find((c) => (pick -= c.seen) <= 0) ?? shown[0]).p;
    const length = Math.min(between(90, 170), innerWidth * 0.35) * (bright ? 1.5 : 1);

    const star = document.createElement('i');
    star.className = 'vs-meteor';
    star.toggleAttribute('data-bright', bright);
    if (!bright && Math.random() < 0.3) star.style.color = '#9bbcf0';
    star.style.setProperty('--len', `${Math.round(length)}px`);
    star.style.setProperty('rotate', `${angle.toFixed(1)}deg`);
    sky.append(star);
    // The head moves in a straight line at a nearly steady speed, easing off only at the
    // end; the tail grows from it, then is drawn back in as the streak fades. A fast
    // shower (the Leonids) draws quicker streaks than a slow one (the Geminids).
    const pace = Math.pow(52 / source.speed, 0.6);
    const flight = star.animate(
      [
        { translate: `${x}px ${y}px`, scale: '0.2 1', opacity: 0 },
        { opacity: 1, offset: 0.14 },
        { scale: '1 1', opacity: 1, offset: 0.55 },
        { translate: `${x + dx}px ${y + dy}px`, scale: '0.3 1', opacity: 0 },
      ],
      { duration: between(650, 1050) * pace * (bright ? 1.3 : 1), easing: 'cubic-bezier(0.35, 0.35, 0.55, 1)', fill: 'both' },
    );
    flight.onfinish = () => star.remove();
  };

  const schedule = (delay: number) => {
    clearTimeout(timer);
    if (!running()) return;
    timer = window.setTimeout(() => {
      // Now and then a brighter, slower one; now and then two close together.
      const bright = Math.random() < 0.08;
      streak(bright);
      if (!bright && Math.random() < 0.18) {
        setTimeout(() => {
          if (running()) streak();
        }, between(180, 520));
      }
      const [min, max] = meteorGap(showerOn(skyNow()));
      schedule(between(min, max));
    }, delay);
  };

  const sync = (first = between(1500, 3500)) => {
    if (toggle) {
      toggle.checked = wanted.get() && !calm.matches;
      toggle.disabled = calm.matches;
    }
    if (note) note.hidden = !calm.matches;
    if (running()) return schedule(first);
    clearTimeout(timer);
    if (!document.hidden) sky.replaceChildren();
  };
  toggle?.addEventListener('change', () => {
    wanted.set(toggle.checked);
    // Ticking the box sends one straight away, so the switch visibly did something.
    sync(300);
  });
  calm.addEventListener('change', () => sync());
  document.addEventListener('visibilitychange', () => sync());
  // Another night chosen in the terminal, or the windows cleared away: start the pace again.
  on('sky', () => sync(600));
  on('gaze', () => sync(900));
  sync();
}
