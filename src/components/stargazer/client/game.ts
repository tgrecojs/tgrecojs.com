// "Meteor Watch", a small game played on the night sky itself.
//
// The windows step aside and the reader flies the site's star. Meteors cross the sky from
// the direction tonight's shower comes from. Breaking one leaves stardust; each piece
// caught draws one more line of a real constellation that is in the sky behind, the figure
// the reader would see from where they are. Chart every figure in view and the view turns
// to the next stretch of sky, where the meteors come faster.
//
// Keys: left and right turn, up pushes, space fires, P or Escape pauses. On a touch screen
// four buttons do the same. It pauses itself when the tab is hidden.
import { compassWord } from '../astro';
import { showerOn, sporadic } from '../sky';
import { chart, clearChart, skyReport } from './heavens';
import {
  NAME_LENGTH,
  cleanName,
  deviceScores,
  lastName,
  makesTheList,
  rememberName,
  saveOnDevice,
  sendScore,
  sharedScores,
  type Row,
} from './scores';
import { between, calm, on, send, setFacing, skyNow } from './store';

const root = document.documentElement;
const layer = document.querySelector<HTMLElement>('[data-game]');
const canvas = layer?.querySelector<HTMLCanvasElement>('canvas');
const ctx = canvas?.getContext('2d');
const one = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector);
const all = <T extends HTMLElement = HTMLElement>(selector: string) => [...document.querySelectorAll<T>(selector)];

interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
}
interface Rock extends Body {
  /** 0 is a pebble, 2 a boulder. */
  size: 0 | 1 | 2;
  r: number;
  turn: number;
  spin: number;
  /** How far each corner stands from the middle, as a share of the radius. */
  shape: number[];
  age: number;
}
interface Shot extends Body {
  life: number;
}
interface Mote extends Body {
  life: number;
  beat: number;
}
interface Spark extends Body {
  life: number;
  span: number;
  colour: string;
}
type Key = 'left' | 'right' | 'thrust' | 'fire';

// Speeds are in pixels a second on a large screen, and scale down with the screen.
const TURN = 4.4;
const PUSH = 430;
const DRAG = 0.6;
const TOP_SPEED = 430;
const SHOT_SPEED = 640;
const RELOAD = 0.19;
const SAFE_FOR = 2.4;
const RADIUS = [15, 27, 42];
const WORTH = [100, 50, 20];
const MOTE_LIFE = 9;
const FIGURE_BONUS = 250;
const SKY_BONUS = 2000;

const PAPER = '#e9e1cf';
const SHADE = '#b9ad94';
const COBALT = '#2f55d4';
const GOLD = '#f4b829';
const CORAL = '#ff8a5c';

if (layer && canvas && ctx) {
  let W = 0;
  let H = 0;
  let unit = 1;
  let frame = 0;
  let last = 0;
  let playing = false;
  let paused = false;
  let faceBefore: number | null = null;

  // One game's worth of state.
  let ship = { x: 0, y: 0, vx: 0, vy: 0, a: -Math.PI / 2, reload: 0, safe: 0, gone: 0 };
  let rocks: Rock[] = [];
  let shots: Shot[] = [];
  let motes: Mote[] = [];
  let sparks: Spark[] = [];
  let score = 0;
  let shields = 3;
  let level = 1;
  let clock = 0;
  let nextRock = 0;
  let facing = 180;
  let targets: { id: string; name: string; lines: number }[] = [];
  let lit = 0;
  const done = new Set<string>();
  let charted: string[] = [];
  const held: Record<Key, boolean> = { left: false, right: false, thrust: false, fire: false };
  /** The game keys that are physically down, by key code. */
  const pressed = new Set<string>();
  /** Game keys still down when the last game ended, until each is let go. */
  const lingering = new Set<string>();
  /** Just after a game ends its keys do nothing, so a player still tapping fire does not press "Play again" unseen. */
  let quietUntil = 0;
  const QUIET_FOR = 600;
  /** Lines drawn so far in each part-charted figure, so one that leaves the view keeps them. */
  const progress = new Map<string, number>();
  /** True while the game itself turns the sky, so its own turns are not taken for someone else's. */
  let turning = false;

  const fit = () => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    W = innerWidth;
    H = innerHeight;
    unit = Math.max(0.62, Math.min(1, Math.min(W, H) / 760));
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  // ─── What the reader is told ───

  const scoreEl = one('[data-game-score]');
  const shieldsEl = one('[data-game-shields]');
  const targetEl = one('[data-game-target]');
  const bannerEl = one('[data-game-banner]');
  const pausedEl = one('[data-game-paused]');
  let bannerTimer = 0;
  const say = (text: string) => {
    if (!bannerEl) return;
    bannerEl.textContent = text;
    bannerEl.toggleAttribute('data-on', true);
    clearTimeout(bannerTimer);
    bannerTimer = window.setTimeout(() => bannerEl.removeAttribute('data-on'), 2600);
  };
  let shownScore = -1;
  const hud = () => {
    if (scoreEl && score !== shownScore) scoreEl.textContent = (shownScore = score).toLocaleString();
    if (shieldsEl) {
      const left = Math.max(0, Math.min(3, shields));
      const text = '✦'.repeat(left) + '✧'.repeat(3 - left);
      if (shieldsEl.textContent !== text) {
        shieldsEl.textContent = text;
        shieldsEl.setAttribute('aria-label', `${left} of 3 shields left`);
      }
    }
    if (targetEl) {
      const target = targets[0];
      const text = target ? `Charting ${target.name.replace(/^The /, 'the ')} · ${lit} of ${Math.max(1, target.lines)}` : '';
      if (targetEl.textContent !== text) targetEl.textContent = text;
    }
  };

  // ─── The sky being charted ───

  const pickTargets = () => (skyReport()?.figures ?? []).filter((figure) => !done.has(figure.id));
  /** Turns an eighth of a circle at a time until a figure is left to chart, a whole circle at most. */
  const seek = () => {
    turning = true;
    for (let step = 0; step < 8 && !targets.length; step++) {
      facing = (facing + 45) % 360;
      setFacing(facing);
      targets = pickTargets();
    }
    turning = false;
  };
  /** The view is charted: on to the next stretch of sky. A whole circle with nothing left means it is all done. */
  const turnOn = () => {
    seek();
    if (targets.length) {
      level += 1;
      return say(`Turning to face ${compassWord(facing)}. The meteors come faster.`);
    }
    // Nothing charted and nothing in any direction (a window too short to hold a figure):
    // that is not a sky charted, and earns nothing.
    if (!done.size) return;
    level += 1;
    score += SKY_BONUS;
    done.clear();
    progress.clear();
    clearChart();
    targets = pickTargets();
    say(`The whole sky is charted. +${SKY_BONUS.toLocaleString()}`);
  };
  /** The lines already drawn in the figure now being charted. */
  const resumed = () => progress.get(targets[0]?.id ?? '') ?? 0;
  const catchMote = () => {
    score += 25;
    if (!targets.length) {
      turnOn();
      lit = resumed();
    }
    const target = targets[0];
    if (!target) return;
    lit += 1;
    chart(target.id, lit);
    if (lit < Math.max(1, target.lines)) return;
    const bonus = FIGURE_BONUS * level;
    score += bonus;
    done.add(target.id);
    progress.delete(target.id);
    charted.push(target.name);
    targets.shift();
    say(`${target.name} charted. +${bonus.toLocaleString()}`);
    if (!targets.length) turnOn();
    lit = resumed();
  };

  // ─── Meteors ───

  /** The way tonight's shower travels across the page, in radians. */
  const heading = () => (((showerOn(skyNow())?.shower ?? sporadic).angle + between(-20, 20)) * Math.PI) / 180;
  const rock = (size: Rock['size'], x: number, y: number, vx: number, vy: number): Rock => ({
    size,
    x,
    y,
    vx,
    vy,
    r: RADIUS[size] * unit,
    turn: between(0, Math.PI * 2),
    spin: between(-1.2, 1.2),
    shape: Array.from({ length: 9 + size }, () => between(0.72, 1)),
    age: 0,
  });
  const spawn = () => {
    const a = heading();
    const size = (Math.random() < 0.3 ? 2 : Math.random() < 0.55 ? 1 : 0) as Rock['size'];
    const r = RADIUS[size] * unit;
    const speed = between(60, 115) * unit * (1 + 0.11 * (level - 1));
    // Aim at a point on the page, then walk back along the path until just off its edge.
    let x = between(W * 0.1, W * 0.9);
    let y = between(H * 0.1, H * 0.9);
    while (x > -r && x < W + r && y > -r && y < H + r) {
      x -= Math.cos(a) * 24;
      y -= Math.sin(a) * 24;
    }
    rocks.push(rock(size, x, y, Math.cos(a) * speed, Math.sin(a) * speed));
  };
  const burst = (x: number, y: number, count: number, colour: string) => {
    if (calm.matches) return;
    for (let i = 0; i < count; i++) {
      const a = between(0, Math.PI * 2);
      const speed = between(40, 190) * unit;
      const span = between(0.25, 0.6);
      sparks.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: span, span, colour });
    }
  };
  const shatter = (hit: Rock, scored: boolean) => {
    rocks.splice(rocks.indexOf(hit), 1);
    burst(hit.x, hit.y, 6 + hit.size * 4, PAPER);
    if (scored) score += WORTH[hit.size];
    if (hit.size > 0) {
      const speed = Math.hypot(hit.vx, hit.vy) * 1.25;
      const along = Math.atan2(hit.vy, hit.vx);
      for (const side of [-1, 1]) {
        const a = along + side * between(0.45, 0.95);
        rocks.push(rock((hit.size - 1) as Rock['size'], hit.x, hit.y, Math.cos(a) * speed, Math.sin(a) * speed));
      }
    }
    // Pebbles always leave stardust; bigger rocks sometimes do.
    if (scored && (hit.size === 0 || Math.random() < 0.4)) {
      motes.push({ x: hit.x, y: hit.y, vx: hit.vx * 0.25, vy: hit.vy * 0.25, life: MOTE_LIFE, beat: between(0, 6) });
    }
  };

  // ─── One step of the game ───

  const wrap = (body: Body, margin: number) => {
    if (body.x < -margin) body.x = W + margin;
    else if (body.x > W + margin) body.x = -margin;
    if (body.y < -margin) body.y = H + margin;
    else if (body.y > H + margin) body.y = -margin;
  };
  const step = (dt: number) => {
    if (!playing) return;
    clock += dt;

    if (ship.gone > 0) {
      // The last shield has gone: the sky plays on for a moment, then the game ends.
      ship.gone -= dt;
      if (ship.gone <= 0) return finish();
    } else {
      if (held.left) ship.a -= TURN * dt;
      if (held.right) ship.a += TURN * dt;
      if (held.thrust) {
        ship.vx += Math.cos(ship.a) * PUSH * unit * dt;
        ship.vy += Math.sin(ship.a) * PUSH * unit * dt;
      }
      const slow = Math.exp(-DRAG * dt);
      ship.vx *= slow;
      ship.vy *= slow;
      const speed = Math.hypot(ship.vx, ship.vy);
      const top = TOP_SPEED * unit;
      if (speed > top) {
        ship.vx *= top / speed;
        ship.vy *= top / speed;
      }
      ship.x += ship.vx * dt;
      ship.y += ship.vy * dt;
      wrap(ship, 14 * unit);
      ship.safe = Math.max(0, ship.safe - dt);
      ship.reload -= dt;
      if (held.fire && ship.reload <= 0) {
        ship.reload = RELOAD;
        const nose = 18 * unit;
        shots.push({
          x: ship.x + Math.cos(ship.a) * nose,
          y: ship.y + Math.sin(ship.a) * nose,
          vx: Math.cos(ship.a) * SHOT_SPEED * unit + ship.vx * 0.4,
          vy: Math.sin(ship.a) * SHOT_SPEED * unit + ship.vy * 0.4,
          life: 0.85,
        });
      }
    }

    // More meteors as the game goes on, never a wall of them.
    nextRock -= dt;
    if (nextRock <= 0 && rocks.length < 9 + level * 2) {
      spawn();
      nextRock = Math.max(0.5, 1.7 - 0.13 * level - clock / 300) * between(0.7, 1.3);
    }

    for (const body of rocks) {
      body.x += body.vx * dt;
      body.y += body.vy * dt;
      body.turn += body.spin * dt;
      body.age += dt;
    }
    // A meteor that has crossed the page is gone, as a real one would be.
    rocks = rocks.filter(
      (body) => body.age < 3 || (body.x > -body.r - 60 && body.x < W + body.r + 60 && body.y > -body.r - 60 && body.y < H + body.r + 60),
    );

    for (const shot of shots) {
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
      shot.life -= dt;
      const hit = rocks.find((body) => Math.hypot(body.x - shot.x, body.y - shot.y) < body.r);
      if (hit) {
        shot.life = 0;
        shatter(hit, true);
      }
    }
    shots = shots.filter((shot) => shot.life > 0 && shot.x > -20 && shot.x < W + 20 && shot.y > -20 && shot.y < H + 20);

    for (const mote of motes) {
      const dx = ship.x - mote.x;
      const dy = ship.y - mote.y;
      const far = Math.hypot(dx, dy);
      // Stardust drifts towards the star once it is near.
      if (ship.gone <= 0 && far < 120 * unit) {
        mote.vx += (dx / far) * 520 * unit * dt;
        mote.vy += (dy / far) * 520 * unit * dt;
      }
      mote.vx *= Math.exp(-1.2 * dt);
      mote.vy *= Math.exp(-1.2 * dt);
      mote.x += mote.vx * dt;
      mote.y += mote.vy * dt;
      mote.life -= dt;
      if (ship.gone <= 0 && far < 20 * unit) {
        mote.life = 0;
        burst(mote.x, mote.y, 5, GOLD);
        catchMote();
      }
    }
    motes = motes.filter((mote) => mote.life > 0);

    for (const spark of sparks) {
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.life -= dt;
    }
    sparks = sparks.filter((spark) => spark.life > 0);

    if (ship.gone <= 0 && ship.safe <= 0) {
      const hit = rocks.find((body) => Math.hypot(body.x - ship.x, body.y - ship.y) < body.r * 0.86 + 8 * unit);
      if (hit) {
        shatter(hit, false);
        shields -= 1;
        burst(ship.x, ship.y, 14, CORAL);
        if (shields <= 0) {
          ship.gone = 1.1;
          say('The last shield is gone.');
        } else {
          ship.safe = SAFE_FOR;
          say(shields === 1 ? 'One shield left.' : `${shields} shields left.`);
        }
      }
    }
    hud();
  };

  // ─── Drawing: flat shapes with a cobalt cast shadow, as on the rest of the site ───

  const starPath = (x: number, y: number, long: number, short: number, waist: number, a: number) => {
    const corners: [number, number][] = [
      [long, 0],
      [waist, waist],
      [0, short],
      [-waist, waist],
      [-short * 1.1, 0],
      [-waist, -waist],
      [0, -short],
      [waist, -waist],
    ];
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    ctx.beginPath();
    corners.forEach(([px, py], i) => {
      const at: [number, number] = [x + px * cos - py * sin, y + px * sin + py * cos];
      if (i) ctx.lineTo(...at);
      else ctx.moveTo(...at);
    });
    ctx.closePath();
  };
  const rockPath = (body: Rock, dx = 0, dy = 0) => {
    ctx.beginPath();
    body.shape.forEach((reach, i) => {
      const a = body.turn + (i / body.shape.length) * Math.PI * 2;
      const at: [number, number] = [body.x + dx + Math.cos(a) * body.r * reach, body.y + dy + Math.sin(a) * body.r * reach];
      if (i) ctx.lineTo(...at);
      else ctx.moveTo(...at);
    });
    ctx.closePath();
  };
  const paint = () => {
    ctx.clearRect(0, 0, W, H);
    const cast = 5 * unit;

    for (const mote of motes) {
      const beat = calm.matches ? 1 : 0.8 + 0.2 * Math.sin(clock * 6 + mote.beat);
      ctx.globalAlpha = Math.min(1, mote.life / 1.5);
      ctx.fillStyle = GOLD;
      starPath(mote.x, mote.y, 7 * unit * beat, 7 * unit * beat, 1.6 * unit, mote.beat);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const body of rocks) {
      ctx.fillStyle = COBALT;
      rockPath(body, cast, cast);
      ctx.fill();
      ctx.fillStyle = PAPER;
      rockPath(body);
      ctx.fill();
      // The side away from the light, as one flat band.
      ctx.save();
      ctx.clip();
      ctx.fillStyle = SHADE;
      ctx.beginPath();
      ctx.arc(body.x + body.r * 0.62, body.y + body.r * 0.62, body.r * 0.98, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.strokeStyle = '#fff1bd';
    ctx.lineWidth = 2.5 * unit;
    ctx.lineCap = 'square';
    for (const shot of shots) {
      const length = 9 * unit;
      const speed = Math.hypot(shot.vx, shot.vy) || 1;
      ctx.beginPath();
      ctx.moveTo(shot.x, shot.y);
      ctx.lineTo(shot.x - (shot.vx / speed) * length, shot.y - (shot.vy / speed) * length);
      ctx.stroke();
    }

    for (const spark of sparks) {
      ctx.globalAlpha = spark.life / spark.span;
      ctx.fillStyle = spark.colour;
      ctx.fillRect(spark.x - unit, spark.y - unit, 2.5 * unit, 2.5 * unit);
    }
    ctx.globalAlpha = 1;

    if (ship.gone <= 0) {
      // Just hit: the star shows faint, and blinks unless motion is turned down.
      if (ship.safe > 0) ctx.globalAlpha = calm.matches || Math.floor(clock * 9) % 2 ? 0.45 : 0.85;
      if (held.thrust) {
        const tail = (calm.matches ? 17 : between(13, 21)) * unit;
        ctx.fillStyle = CORAL;
        ctx.beginPath();
        const back = ship.a + Math.PI;
        ctx.moveTo(ship.x + Math.cos(back) * tail * 1.5, ship.y + Math.sin(back) * tail * 1.5);
        ctx.lineTo(ship.x + Math.cos(back + 0.5) * 7 * unit, ship.y + Math.sin(back + 0.5) * 7 * unit);
        ctx.lineTo(ship.x + Math.cos(back - 0.5) * 7 * unit, ship.y + Math.sin(back - 0.5) * 7 * unit);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = COBALT;
      starPath(ship.x + cast * 0.7, ship.y + cast * 0.7, 19 * unit, 10 * unit, 3.4 * unit, ship.a);
      ctx.fill();
      ctx.fillStyle = '#fff8e3';
      starPath(ship.x, ship.y, 19 * unit, 10 * unit, 3.4 * unit, ship.a);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  };

  const loop = (now: number) => {
    if (!playing || paused) return;
    // A long gap (a stalled tab) is played as one short step, not a leap.
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    step(dt);
    if (!playing) return;
    paint();
    frame = requestAnimationFrame(loop);
  };

  // ─── Starting, pausing, ending ───

  const pause = (to: boolean) => {
    if (!playing || paused === to || ship.gone > 0) return;
    paused = to;
    if (pausedEl) pausedEl.hidden = !to;
    for (const key of Object.keys(held) as Key[]) held[key] = false;
    if (to) {
      cancelAnimationFrame(frame);
      one('[data-game-resume]')?.focus();
    } else {
      layer.focus({ preventScroll: true });
      last = performance.now();
      frame = requestAnimationFrame(loop);
    }
  };

  const begin = () => {
    if (playing) return;
    // Started from "Show the sky": that view keeps the arrow keys for itself, so leave it first.
    if (root.hasAttribute('data-gaze')) send('show-sky');
    send('close-floats');
    lingering.clear();
    pressed.clear();
    quietUntil = 0;
    const view = skyReport();
    faceBefore = view?.facing ?? null;
    facing = view?.facing ?? 180;
    clearChart();
    done.clear();
    charted = [];
    root.setAttribute('data-play', '');
    layer.hidden = false;
    fit();
    ship = { x: W / 2, y: H * 0.58, vx: 0, vy: 0, a: -Math.PI / 2, reload: 0, safe: SAFE_FOR, gone: 0 };
    rocks = [];
    shots = [];
    motes = [];
    sparks = [];
    score = 0;
    shownScore = -1;
    shields = 3;
    level = 1;
    clock = 0;
    nextRock = 0.6;
    lit = 0;
    progress.clear();
    targets = pickTargets();
    // A narrow screen can open on a stretch of sky with no figure in it: turn to one.
    if (!targets.length) seek();
    playing = true;
    paused = false;
    unsaved = null;
    void refresh();
    if (pausedEl) pausedEl.hidden = true;
    hud();
    say('Break the meteors, catch the stardust.');
    layer.focus({ preventScroll: true });
    last = performance.now();
    frame = requestAnimationFrame(loop);
  };

  // The list on show: the shared one, or this device's own when the shared one is out of reach.
  let board: { rows: Row[]; shared: boolean } = { rows: deviceScores(), shared: false };
  const scoreList = (mine = -1) => {
    const list = board.rows;
    for (const el of all('[data-scores-title]')) el.textContent = board.shared ? 'Best scores' : 'Best on this device';
    for (const el of all('[data-over-note]')) {
      el.textContent = board.shared
        ? 'The name and the score go on the list everyone sees. Nothing else is sent.'
        : 'The shared list is out of reach, so this one is kept on this device.';
    }
    for (const el of all('[data-scores]')) {
      const rows = list.slice(0, Number(el.dataset.scores) || 10).map((entry, i) => {
        const row = document.createElement('li');
        if (i === mine) row.setAttribute('data-mine', '');
        const name = document.createElement('span');
        name.textContent = entry.name;
        const points = document.createElement('b');
        points.textContent = entry.score.toLocaleString();
        row.append(name, points);
        return row;
      });
      el.replaceChildren(...rows);
      el.hidden = !rows.length;
    }
    for (const el of all('[data-scores-empty]')) el.hidden = list.length > 0;
  };
  /** Asks for the shared list again. Whatever is showing stays until the answer is in. */
  let asked = 0;
  const refresh = async () => {
    const mine = ++asked;
    const shared = await sharedScores();
    // A save, or a later look, has drawn something newer since this one set out.
    if (mine !== asked) return board;
    board = shared ? { rows: shared, shared: true } : { rows: deviceScores(), shared: false };
    scoreList();
    return board;
  };

  const overForm = one<HTMLFormElement>('[data-over-form]');
  const nameBox = overForm?.querySelector<HTMLInputElement>('input');
  const overStatus = one('[data-over-status]');
  let unsaved: number | null = null;
  /** The name form shows when the score would be on the list as it now stands. */
  const offerForm = () => {
    if (overForm) overForm.hidden = unsaved === null || !makesTheList(board.rows, unsaved);
    // With a score waiting for a name, a stray click on the dimmed page does not shut the window.
    one('#vs-game-over')?.toggleAttribute('data-stay', Boolean(overForm && !overForm.hidden));
  };

  function finish() {
    cancelAnimationFrame(frame);
    playing = false;
    paused = false;
    for (const key of Object.keys(held) as Key[]) held[key] = false;
    // A key still down goes on repeating into whatever has focus next: see `key` below.
    for (const code of pressed) lingering.add(code);
    pressed.clear();
    quietUntil = performance.now() + QUIET_FOR;
    layer!.hidden = true;
    if (pausedEl) pausedEl.hidden = true;
    root.removeAttribute('data-play');
    clearChart();
    if (faceBefore !== null) setFacing(faceBefore);
    // Focus has to land somewhere that is on the page again.
    one('[data-menu-button]')?.focus({ preventScroll: true });
    // Nothing scored: straight back to the desktop, with no ceremony.
    if (score <= 0) return;

    for (const el of all('[data-over-score]')) el.textContent = score.toLocaleString();
    const names = charted.map((name) => name.replace(/^The /, 'the '));
    const figures = names.length
      ? `You charted ${new Intl.ListFormat('en', { type: 'conjunction' }).format(names)}.`
      : 'No figure charted this time: catch the stardust the meteors leave.';
    for (const el of all('[data-over-line]')) el.textContent = figures;
    unsaved = score;
    if (overStatus) overStatus.textContent = '';
    if (nameBox) {
      nameBox.maxLength = NAME_LENGTH;
      nameBox.value = lastName();
      nameBox.removeAttribute('aria-invalid');
    }
    scoreList();
    offerForm();
    send('open', 'game-over');
    (overForm && !overForm.hidden ? nameBox : one('[data-game-again]'))?.focus();
    // Someone else may have scored since the game began: look again, and only take the form
    // away or bring it in if the player has not started typing.
    const typed = nameBox?.value ?? '';
    void refresh().then(() => {
      if (unsaved === null || sending || (nameBox?.value ?? '') !== typed) return;
      const was = overForm?.hidden;
      offerForm();
      if (overForm && was !== overForm.hidden && one('#vs-game-over')?.hasAttribute('open')) {
        (overForm.hidden ? one('[data-game-again]') : nameBox)?.focus();
      }
    });
  }

  let sending = false;
  overForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (unsaved === null || sending) return;
    const tell = (text: string) => overStatus && (overStatus.textContent = text);
    const name = cleanName(nameBox?.value);
    if (!name) {
      tell('A name needs at least one letter or digit.');
      nameBox?.setAttribute('aria-invalid', 'true');
      return nameBox?.focus();
    }
    nameBox?.removeAttribute('aria-invalid');
    const points = unsaved;
    // Any look at the list that is still on its way would show it as it was before this save.
    asked += 1;
    const button = overForm.querySelector('button');
    let place = -1;
    if (board.shared) {
      sending = true;
      if (button) button.textContent = 'Saving…';
      const sent = await sendScore(name, points);
      sending = false;
      if (button) button.textContent = 'Save';
      if (sent && 'refused' in sent) {
        tell(sent.refused);
        return nameBox?.focus();
      }
      if (sent) {
        board = { rows: sent.rows, shared: true };
        place = sent.place;
        tell(place < 0 ? 'Saved, though ten better scores came in first.' : `Saved. You are number ${place + 1} on the list.`);
      } else {
        // The list went away between the game and the save: keep the score here instead.
        place = saveOnDevice(name, points);
        board = { rows: deviceScores(), shared: false };
        tell('The shared list could not be reached, so the score is saved on this device.');
      }
    } else {
      place = saveOnDevice(name, points);
      board = { rows: deviceScores(), shared: false };
      tell(place < 0 ? 'Saved on this device.' : `Saved on this device, at number ${place + 1}.`);
    }
    rememberName(name);
    unsaved = null;
    offerForm();
    scoreList(place);
    one('[data-game-again]')?.focus();
  });

  for (const button of all('[data-game-start], [data-game-again]')) {
    button.addEventListener('click', () => {
      button.closest('dialog')?.close();
      begin();
    });
  }
  one('[data-game-pause]')?.addEventListener('click', () => pause(true));
  one('[data-game-resume]')?.addEventListener('click', () => pause(false));
  one('[data-game-quit]')?.addEventListener('click', finish);
  on<string>('opened', (name) => name === 'game' && void refresh());
  scoreList();
  // The sky is redrawn each minute and when the window changes shape (a phone turned on its
  // side), which can carry a figure out of view. Chart what is in view now.
  on('drawn', () => {
    if (!playing || turning) return;
    const was = targets[0]?.id;
    if (was) progress.set(was, lit);
    targets = pickTargets();
    if (targets[0]?.id !== was) lit = resumed();
    hud();
  });

  // ─── Keys and touch ───

  const KEYS: Record<string, Key> = {
    ArrowLeft: 'left',
    a: 'left',
    ArrowRight: 'right',
    d: 'right',
    ArrowUp: 'thrust',
    w: 'thrust',
    ' ': 'fire',
  };
  // Taken before anything else on the page hears them: while a game is on, these keys fly
  // the star and do nothing else (no scrolling, no shortcut).
  const key = (event: KeyboardEvent, down: boolean) => {
    const name = KEYS[event.key.length === 1 ? event.key.toLowerCase() : event.key];
    const code = event.code || event.key;
    if (!playing) {
      // Just after a game: a key that was down when it ended is still repeating, and the
      // player may still be tapping fire. Neither should type into the name box or press a
      // button, so each such key is swallowed until it is let go, and all of them for a moment.
      if (!name) return;
      const still = lingering.has(code);
      if (!down) lingering.delete(code);
      if (still || performance.now() < quietUntil) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
      return;
    }
    if (name) {
      if (down) pressed.add(code);
      else pressed.delete(code);
      // Let go is let go, whatever else is held: a steering key must not stick.
      if (!down) held[name] = false;
    }
    // The browser's own shortcuts stay the browser's: reload, find, zoom, the function keys.
    if (event.metaKey || event.ctrlKey || event.altKey || /^F\d{1,2}$/.test(event.key)) return;
    const button = event.target instanceof Element && event.target.closest('button');
    if (down && !event.repeat && (event.key === 'Escape' || event.key.toLowerCase() === 'p')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return pause(!paused);
    }
    if (paused) {
      // While paused the two buttons work as buttons; everything else waits.
      if (!(button && (event.key === ' ' || event.key === 'Enter')) && event.key !== 'Tab') {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
      return;
    }
    event.stopImmediatePropagation();
    if (!name) {
      // Tab moves on, and Enter presses the Pause button in the corner when focus is on it.
      if (event.key !== 'Tab' && !(button && event.key === 'Enter')) event.preventDefault();
      return;
    }
    event.preventDefault();
    held[name] = down;
  };
  addEventListener('keydown', (event) => key(event, true), true);
  addEventListener('keyup', (event) => key(event, false), true);

  for (const button of all('[data-game-key]')) {
    const name = button.dataset.gameKey as Key;
    const set = (to: boolean) => (event: PointerEvent) => {
      event.preventDefault();
      held[name] = to && playing && !paused;
    };
    button.addEventListener('pointerdown', (event) => {
      button.setPointerCapture(event.pointerId);
      set(true)(event);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) button.addEventListener(type, set(false));
    button.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  addEventListener('resize', () => {
    if (!playing) return;
    fit();
    // Sizing the canvas wipes it, and a paused game has no next frame to draw it again.
    if (paused) paint();
  });
  // Away from the tab, or the window: the game waits. Keys let go out there are never heard of.
  document.addEventListener('visibilitychange', () => document.hidden && pause(true));
  addEventListener('blur', () => {
    pressed.clear();
    lingering.clear();
    pause(true);
  });

  if (import.meta.env.DEV) {
    // For checking the game from the browser console, in `astro dev` only.
    Object.assign(window, {
      vsGame: {
        begin,
        finish,
        step,
        paint,
        state: () => ({ playing, paused, score, shields, level, facing, rocks, shots, motes, ship, targets, lit, charted }),
        put: (size: Rock['size'], x: number, y: number) => rocks.push(rock(size, x, y, 0, 0)),
        dust: (x: number, y: number) => motes.push({ x, y, vx: 0, vy: 0, life: MOTE_LIFE, beat: 0 }),
        hurt: () => (shields = 1),
      },
    });
  }
}
