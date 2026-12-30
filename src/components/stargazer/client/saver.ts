// The screensaver: a flight through a field of stars, drawn on a canvas over
// the whole screen. It starts by itself only on the home desktop, after three minutes with
// no input (never over a post someone may be reading), and from "Sleep" in the menu
// anywhere. Any key, click, tap, scroll or real movement of the mouse wakes the desktop.
// With reduced motion it never starts by itself, and "Sleep" shows a still field of stars.
import { calm, on, setting } from './store';

const veil = document.querySelector<HTMLElement>('[data-saver]');
const canvas = veil?.querySelector('canvas');
const box = document.querySelector<HTMLInputElement>('[data-saver-toggle]');
const ctx = canvas?.getContext('2d');

if (veil && canvas && ctx) {
  const IDLE = 180_000;
  const wanted = setting('stargazer-saver', true);
  const home = document.querySelector('.vs-home') !== null;
  const tints = ['#ffffff', '#ffffff', '#ffffff', '#9bbcf0', '#f4b829'];

  interface Star {
    x: number;
    y: number;
    z: number;
    tint: string;
  }
  const stars: Star[] = [];
  const place = (star: Star, anywhere: boolean) => {
    star.x = Math.random() * 2 - 1;
    star.y = Math.random() * 2 - 1;
    // Depth runs from 1 (far) to 0 (here). New stars start far away.
    star.z = anywhere ? Math.random() * 0.95 + 0.05 : 1;
    star.tint = tints[Math.floor(Math.random() * tints.length)];
  };

  let asleep = false;
  let frame = 0;
  let last = 0;
  let sleptAt = 0;
  let from: { x: number; y: number } | null = null;
  let active = Date.now();

  const fit = () => {
    const sharp = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(innerWidth * sharp);
    canvas.height = Math.round(innerHeight * sharp);
    return sharp;
  };

  const paint = (now: number, moving: boolean) => {
    const sharp = canvas.width / innerWidth;
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const step = moving ? Math.min(now - last, 50) * 0.00022 : 0;
    last = now;
    ctx.fillStyle = '#04060d';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = 'square';
    for (const star of stars) {
      const was = star.z;
      star.z -= step;
      if (star.z <= 0.02) {
        place(star, false);
        continue;
      }
      const x = cx + (star.x / star.z) * cx;
      const y = cy + (star.y / star.z) * cy;
      if (x < 0 || x > canvas.width || y < 0 || y > canvas.height) {
        place(star, false);
        continue;
      }
      // Nearer stars are thicker and brighter, and leave a longer streak.
      const near = 1 - star.z;
      ctx.globalAlpha = 0.25 + near * 0.75;
      ctx.strokeStyle = star.tint;
      ctx.lineWidth = (0.6 + near * 1.8) * sharp;
      ctx.beginPath();
      ctx.moveTo(cx + (star.x / was) * cx, cy + (star.y / was) * cy);
      ctx.lineTo(x + 0.01, y + 0.01);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };
  const loop = (now: number) => {
    paint(now, true);
    frame = requestAnimationFrame(loop);
  };

  const sleep = () => {
    if (asleep) return;
    asleep = true;
    sleptAt = performance.now();
    from = null;
    fit();
    if (!stars.length) for (let i = 0; i < 260; i++) stars.push({ x: 0, y: 0, z: 1, tint: '#fff' });
    for (const star of stars) place(star, true);
    veil.hidden = false;
    // The next frame, so the fade-in has a start to run from.
    requestAnimationFrame(() => veil.toggleAttribute('data-on', true));
    last = performance.now();
    if (calm.matches) paint(last, false);
    else frame = requestAnimationFrame(loop);
  };

  const wake = () => {
    if (!asleep) return;
    asleep = false;
    active = Date.now();
    cancelAnimationFrame(frame);
    veil.removeAttribute('data-on');
    setTimeout(() => {
      if (!asleep) veil.hidden = true;
    }, 220);
  };

  // The input that wakes the desktop does nothing else: a key press must not also scroll
  // the page or reach a shortcut underneath. The first moments are ignored, so the click
  // that chose "Sleep" does not wake it again.
  const settled = () => performance.now() - sleptAt > 500;
  addEventListener(
    'keydown',
    (event) => {
      active = Date.now();
      if (!asleep || !settled()) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      wake();
    },
    true,
  );
  for (const type of ['pointerdown', 'wheel', 'touchstart'] as const) {
    addEventListener(
      type,
      () => {
        active = Date.now();
        if (asleep && settled()) wake();
      },
      { capture: true, passive: true },
    );
  }
  addEventListener(
    'pointermove',
    (event) => {
      active = Date.now();
      if (!asleep || !settled()) return;
      from ??= { x: event.clientX, y: event.clientY };
      // A nudge of the desk should not wake it; a deliberate move does.
      if (Math.hypot(event.clientX - from.x, event.clientY - from.y) > 12) wake();
    },
    { passive: true },
  );
  addEventListener('scroll', () => (active = Date.now()), { passive: true });
  addEventListener('resize', () => {
    if (!asleep) return;
    fit();
    if (calm.matches) paint(performance.now(), false);
  });
  document.addEventListener('visibilitychange', () => {
    active = Date.now();
    if (!asleep || calm.matches) return;
    cancelAnimationFrame(frame);
    if (!document.hidden) {
      last = performance.now();
      frame = requestAnimationFrame(loop);
    }
  });

  // By itself: only on the home desktop, with nothing open over it.
  setInterval(() => {
    const quiet = Date.now() - active > IDLE;
    // Not over an open window, and not while the reader is watching the sky or playing on it.
    const busy = document.documentElement.matches('[data-gaze], [data-play]');
    const clear = !document.hidden && !busy && !document.querySelector('dialog[open]');
    if (home && wanted.get() && !calm.matches && quiet && clear) sleep();
  }, 5000);

  if (box) {
    box.checked = wanted.get();
    box.addEventListener('change', () => wanted.set(box.checked));
  }
  on('sleep', sleep);
}
