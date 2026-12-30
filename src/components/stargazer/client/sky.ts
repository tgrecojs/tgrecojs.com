// The sky's readouts. Draws the moon's phase (menu bar, "Tonight's sky"), notes
// a shower's peak in the menu bar, keeps the "constellation lines" setting, and clears the
// windows away for a look at the whole sky. The stars themselves are client/heavens.ts.
import { moonOn, moonSvg, showerLine, showerOn } from '../sky';
import { on, send, setting, skyDateSet, skyNow } from './store';

const root = document.documentElement;
const all = <T extends Element = HTMLElement>(selector: string) => [...document.querySelectorAll<T>(selector)];

const draw = () => {
  const now = skyNow();
  const moon = moonOn(now);
  const lit = `${Math.round(moon.lit * 100)}% lit`;
  for (const el of all('[data-moon-icon]')) el.innerHTML = moonSvg(moon, Number(el.dataset.moonIcon) || 16);
  for (const el of all('[data-moon-name]')) el.textContent = moon.name;
  for (const el of all('[data-moon-lit]')) el.textContent = lit;
  for (const el of all('[data-moon]')) {
    el.setAttribute('aria-label', `Tonight’s sky. Moon: ${moon.name.toLowerCase()}, ${lit}.`);
  }
  for (const el of all('[data-shower-line]')) el.textContent = showerLine(now);
  const day = now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  for (const el of all('[data-sky-date]')) el.textContent = skyDateSet() ? `${day} (set in the terminal)` : day;
  // The menu bar says so on the three nights around a shower's peak.
  const tonight = showerOn(now);
  for (const el of all('[data-sky-note]')) {
    el.hidden = !tonight?.atPeak;
    el.textContent = tonight?.atPeak ? `${tonight.shower.name} tonight` : '';
  }
};
draw();
on('sky', draw);
setInterval(draw, 3_600_000);

// ─── Constellation lines: hidden until found, or always drawn ───

const lines = setting('stargazer-lines', false);
const linesBox = document.querySelector<HTMLInputElement>('[data-lines-toggle]');
const showLines = () => {
  root.toggleAttribute('data-const-lines', lines.get());
  if (linesBox) linesBox.checked = lines.get();
};
showLines();
linesBox?.addEventListener('change', () => {
  lines.set(linesBox.checked);
  showLines();
});
on('lines', () => {
  lines.set(!lines.get());
  showLines();
});

// ─── "Show the sky": the windows step aside ───

const gazeBar = document.querySelector<HTMLElement>('[data-gaze-bar]');
const back = gazeBar?.querySelector<HTMLElement>('[data-gaze-back]');
let before: HTMLElement | null = null;
const gaze = (showing: boolean) => {
  if (showing === root.hasAttribute('data-gaze')) return;
  if (showing) {
    // Shut any open window first: that hands focus back to whatever opened it, which is
    // where focus should return when the desktop comes back.
    send('close-floats');
    before = document.activeElement as HTMLElement | null;
  }
  root.toggleAttribute('data-gaze', showing);
  if (gazeBar) gazeBar.hidden = !showing;
  if (showing) back?.focus();
  else if (before?.isConnected) before.focus();
  send('gaze', showing);
};
on('show-sky', () => gaze(!root.hasAttribute('data-gaze')));
back?.addEventListener('click', () => gaze(false));
addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !root.hasAttribute('data-gaze')) return;
  // A window open over the sky takes this Escape for itself.
  if (document.querySelector('dialog:modal')) return;
  gaze(false);
});
