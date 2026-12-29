// The system menu at the left of the menu bar: a button that shows a short list
// of commands. Arrow keys move through it, Escape shuts it and hands focus back, and it
// shuts when a command is chosen or the pointer or focus goes elsewhere.
import { send } from './store';

const wrap = document.querySelector<HTMLElement>('[data-menu]');
const button = wrap?.querySelector<HTMLButtonElement>('[data-menu-button]');
const list = wrap?.querySelector<HTMLElement>('[data-menu-list]');

if (wrap && button && list) {
  const items = () => [...list.querySelectorAll<HTMLElement>('button, a')];
  const show = (open: boolean, focusFirst = false) => {
    list.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    if (open && focusFirst) items()[0]?.focus();
  };

  button.addEventListener('click', () => show(list.hidden));
  button.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowDown') return;
    event.preventDefault();
    show(true, true);
  });
  list.addEventListener('keydown', (event) => {
    const all = items();
    const at = all.indexOf(document.activeElement as HTMLElement);
    const to =
      event.key === 'ArrowDown' ? at + 1 : event.key === 'ArrowUp' ? at - 1 : event.key === 'Home' ? 0 : event.key === 'End' ? -1 : null;
    if (to === null) return;
    event.preventDefault();
    all.at(to % all.length)?.focus();
  });
  wrap.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || list.hidden) return;
    // This Escape shuts the menu and nothing else (not the sky view behind it as well).
    event.stopPropagation();
    show(false);
    button.focus();
  });
  list.addEventListener('click', (event) => {
    const item = (event.target as Element).closest<HTMLElement>('[data-do]');
    // The item is about to be hidden with the list. Focus moves to the menu's button first,
    // so whatever the command does (the sky view, sleep) finds it somewhere that lasts.
    if (list.contains(document.activeElement)) button.focus();
    if (item) send(item.dataset.do!);
    show(false);
  });
  document.addEventListener('pointerdown', (event) => {
    if (!wrap.contains(event.target as Node)) show(false);
  });
  // Tabbing out shuts it. (Focus going nowhere, as on a click in Safari, is left to the
  // pointer rule above, or the click would never land.)
  wrap.addEventListener('focusout', (event) => {
    const next = event.relatedTarget as Node | null;
    if (next && !wrap.contains(next)) show(false);
  });
}
