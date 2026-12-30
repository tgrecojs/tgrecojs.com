// Getting around with single keys, for readers who like to keep their hands
// on the keyboard. "?" lists the keys. They do nothing while someone is typing, while a
// modifier is held, while a modal window is open or while the game is on, and they can be
// switched off (About this desktop, or the key list itself): a single-key shortcut that
// cannot be turned off gets in the way of speech input and of some keyboards.
//
// Tab, Enter and Escape keep working as they always do; these keys only add to them.
import { send, setting } from './store';

const wanted = setting('stargazer-keys', true);
const boxes = [...document.querySelectorAll<HTMLInputElement>('[data-keys-toggle]')];
const tick = () => boxes.forEach((box) => (box.checked = wanted.get()));
tick();
for (const box of boxes) {
  box.addEventListener('change', () => {
    wanted.set(box.checked);
    tick();
  });
}

const home = document.querySelector<HTMLAnchorElement>('[data-home]');
// The home desktop's list of posts; a post's own sections.
const files = () => [...document.querySelectorAll<HTMLAnchorElement>('.vs-files .vs-file-name a')];
const sections = () => [...document.querySelectorAll<HTMLElement>('[data-prose] h2[id]')];

const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || target.closest('input, textarea, select, iframe, [role="textbox"], .cm-editor') !== null);

/** Up or down the list of posts: the link takes focus, so Enter opens it. */
const moveInList = (by: number) => {
  const all = files();
  const at = all.indexOf(document.activeElement as HTMLAnchorElement);
  const next = all[Math.min(all.length - 1, Math.max(0, at < 0 ? (by > 0 ? 0 : all.length - 1) : at + by))];
  next?.focus();
  next?.scrollIntoView({ block: 'nearest' });
};

/** To the next or the previous section of a post. The heading takes focus, so Tab carries on from it. */
const moveInPost = (by: number) => {
  const all = sections();
  if (!all.length) return;
  // The section being read: the last heading at or above the top of the reading area.
  // A heading scrolled to lands below the page's own scroll padding plus its scroll margin.
  const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  const line = padding + parseFloat(getComputedStyle(all[0]).scrollMarginTop) + 8;
  let at = -1;
  all.forEach((heading, i) => {
    if (heading.getBoundingClientRect().top <= line) at = i;
  });
  const to = at + by;
  if (to < 0) {
    scrollTo({ top: 0 });
    return;
  }
  const heading = all[Math.min(all.length - 1, to)];
  heading.tabIndex = -1;
  // Straight there: a move made from the keyboard is not animated.
  heading.scrollIntoView({ block: 'start' });
  heading.focus({ preventScroll: true });
};

const follow = (selector: string) => document.querySelector<HTMLAnchorElement>(selector)?.click();

const keys: Record<string, () => void> = {
  '?': () => send('open', 'keys'),
  h: () => {
    if (!home) return;
    if (home.getAttribute('aria-current') === 'page') files()[0]?.focus();
    else location.assign(home.href);
  },
  j: () => (files().length ? moveInList(1) : moveInPost(1)),
  k: () => (files().length ? moveInList(-1) : moveInPost(-1)),
  n: () => follow('.post-nav a[rel="next"]'),
  p: () => follow('.post-nav a[rel="prev"]'),
  t: () => send('open', 'terminal'),
  s: () => send('open', 'sky'),
  g: () => send('show-sky'),
};

document.addEventListener('keydown', (event) => {
  if (!wanted.get() || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
  if (typing(event.target) || document.documentElement.hasAttribute('data-play')) return;
  const modal = document.querySelector('dialog:modal');
  const run = keys[event.key.length === 1 ? event.key.toLowerCase() : event.key];
  if (!run) return;
  if (modal) {
    // The key list shuts on the key that opened it; other windows are left alone.
    if (event.key === '?' && modal.id === 'vs-keys') (modal as HTMLDialogElement).close();
    else return;
  } else {
    run();
  }
  // Or the letter would be typed into whatever the key just opened.
  event.preventDefault();
});
