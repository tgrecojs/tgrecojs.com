// Window behaviour. Minimizing rolls a window up into its title bar, hiding its
// body and status bar; the larger-text box is a page-wide setting kept for the tab; dragging
// is for mice on a wide screen, where windows have room to move, and only offsets the window
// visually (the page still reads in order). Windows that open over the desktop (About,
// Tonight's sky, the terminal, the telescope) are <dialog>s opened from anything marked
// data-open="<name>".
import { calm, on, send } from './store';

const roomy = matchMedia('(min-width: 64rem) and (pointer: fine)');
const barBottom = () => document.querySelector('.vs-bar')?.getBoundingClientRect().bottom ?? 0;
// How a window rolls up and down. The curve starts fast, so the window answers the click at
// once, and lands softly. A small window takes SHORTEST milliseconds to open and a tall one
// up to LONGEST; closing takes four fifths of that, since whoever closed it has moved on.
const ROLL = 'cubic-bezier(0.32, 0.72, 0, 1)';
const SHORTEST = 220;
const LONGEST = 300;

// The window touched last is in front, within its own layer: floating windows always sit
// above the desktop's own, and both stay under the menu bar.
const order: Record<'desk' | 'float', HTMLElement[]> = { desk: [], float: [] };
const raise = (win: HTMLElement) => {
  const layer = win.hasAttribute('data-float') ? 'float' : 'desk';
  if (layer === 'desk' && !roomy.matches) return;
  const list = order[layer];
  const at = list.indexOf(win);
  if (at >= 0) list.splice(at, 1);
  list.push(win);
  list.forEach((w, n) => (w.style.zIndex = String((layer === 'float' ? 40 : 0) + n + 1)));
};

for (const win of document.querySelectorAll<HTMLElement>('[data-win]')) {
  const bar = win.querySelector<HTMLElement>('[data-win-bar]');
  const shade = win.querySelector<HTMLButtonElement>('[data-win-shade]');
  const zoom = win.querySelector<HTMLButtonElement>('[data-win-zoom]');
  const body = win.querySelector<HTMLElement>('.vs-win-body');
  const status = win.querySelector<HTMLElement>('.vs-status');
  if (!bar) continue;

  if (shade && body) {
    const parts = status ? [body, status] : [body];
    const rest = (up: boolean) => {
      win.toggleAttribute('data-shaded', up);
      for (const part of parts) part.hidden = up;
    };
    let rolling: Animation[] = [];
    // Counts the rolls, so one that has been overtaken by a second click leaves it alone.
    let turn = 0;
    const settle = () => {
      for (const animation of rolling) animation.cancel();
      rolling = [];
      win.style.overflow = '';
    };
    // The window's height moves and what is inside fades with it. A second click part-way
    // through carries on from wherever the window had got to, in the other direction.
    const roll = (moving: boolean) => {
      const mine = ++turn;
      const up = shade.getAttribute('aria-expanded') === 'true';
      shade.setAttribute('aria-expanded', String(!up));
      const box = win.getBoundingClientRect();
      const seen = body.hidden ? 0 : Number(getComputedStyle(body).opacity);
      settle();
      // Where it is going, measured before anything is drawn.
      rest(up);
      const end = win.getBoundingClientRect().height;
      if (!moving || calm.matches) return;
      // A window scrolled part of the way off the top (a post being read) cannot roll up
      // on screen: the page would have to scroll under it as it shrank. Its contents fade
      // out and it then closes in one step.
      if (up && box.top < barBottom() - 1) {
        rest(false);
        rolling = parts.map((part) => part.animate({ opacity: [seen, 0] }, { duration: 140, easing: 'ease-out', fill: 'forwards' }));
        rolling[0].onfinish = () => {
          if (mine !== turn) return;
          rest(true);
          settle();
        };
        return;
      }
      // Only the part of the window that is on screen moves: a post runs far below it.
      const room = Math.max(bar.offsetHeight, innerHeight - box.top);
      const from = Math.min(box.height, room);
      const to = Math.min(end, room);
      if (Math.abs(from - to) < 1) return;
      // Rolling up, the contents stay in place until the window has closed over them.
      if (up) rest(false);
      const duration = Math.round(Math.min(LONGEST, SHORTEST + Math.abs(from - to) * 0.2) * (up ? 0.8 : 1));
      win.style.overflow = 'clip';
      rolling = [
        win.animate({ height: [`${from}px`, `${to}px`] }, { duration, easing: ROLL, fill: 'forwards' }),
        ...parts.map((part) => part.animate({ opacity: [seen, up ? 0 : 1] }, { duration, easing: up ? 'ease-in' : ROLL, fill: 'forwards' })),
      ];
      rolling[0].onfinish = () => {
        if (mine !== turn) return;
        rest(up);
        settle();
      };
    };
    // From the keyboard the window changes at once: `detail` counts mouse clicks, and
    // Enter or Space on the button reports none.
    shade.addEventListener('click', (event) => roll(event.detail > 0));
    bar.addEventListener('dblclick', (event) => {
      if (!(event.target as Element).closest('button')) roll(true);
    });
  }

  if (zoom) {
    const root = document.documentElement;
    zoom.setAttribute('aria-pressed', String('zoom' in root.dataset));
    zoom.addEventListener('click', () => {
      const larger = !('zoom' in root.dataset);
      if (larger) root.dataset.zoom = '';
      else delete root.dataset.zoom;
      zoom.setAttribute('aria-pressed', String(larger));
      try {
        if (larger) sessionStorage.setItem('stargazer-zoom', '1');
        else sessionStorage.removeItem('stargazer-zoom');
      } catch {}
    });
  }

  if (!win.hasAttribute('data-drag')) continue;
  let x = 0;
  let y = 0;
  win.addEventListener('pointerdown', () => raise(win));
  bar.addEventListener('pointerdown', (down) => {
    if (!roomy.matches || down.button !== 0 || (down.target as Element).closest('button')) return;
    const rect = win.getBoundingClientRect();
    const from = { x: down.clientX - x, y: down.clientY - y };
    // Where the window sits with no offset, so the limits hold however far it has moved.
    const rest = { left: rect.left - x, top: rect.top - y };
    bar.setPointerCapture(down.pointerId);
    win.toggleAttribute('data-dragging', true);
    const move = (event: PointerEvent) => {
      // Keep the title bar below the menu bar and a handle's worth of window on screen.
      const minX = 96 - rect.width - rest.left;
      const maxX = innerWidth - 96 - rest.left;
      const minY = barBottom() - rest.top;
      const maxY = innerHeight - bar.offsetHeight - rest.top;
      x = Math.min(maxX, Math.max(minX, event.clientX - from.x));
      y = Math.min(Math.max(minY, maxY), Math.max(minY, event.clientY - from.y));
      win.style.transform = `translate(${x}px, ${y}px)`;
    };
    const drop = () => {
      win.removeAttribute('data-dragging');
      bar.removeEventListener('pointermove', move);
      bar.removeEventListener('pointerup', drop);
      bar.removeEventListener('pointercancel', drop);
    };
    bar.addEventListener('pointermove', move);
    bar.addEventListener('pointerup', drop);
    bar.addEventListener('pointercancel', drop);
  });
  // Back in one column (a narrow window, a touch screen), windows return to their places.
  roomy.addEventListener('change', () => {
    if (roomy.matches) return;
    x = 0;
    y = 0;
    win.style.transform = '';
    if (!win.hasAttribute('data-float')) win.style.zIndex = '';
  });
}

// ─── Windows that open over the desktop ───

const openers = new WeakMap<HTMLDialogElement, HTMLElement | null>();

const openWindow = (name: string, from?: HTMLElement | null) => {
  const win = document.querySelector<HTMLDialogElement>(`#vs-${name}`);
  if (!win) return;
  // A menu item is gone once its menu shuts, so focus goes back to the menu's button.
  const opener = from?.closest('[data-menu]')?.querySelector<HTMLElement>('[data-menu-button]') ?? from ?? null;
  if (win.open) {
    raise(win);
    // Not the first control, which is the close box: see below.
    (win.querySelector<HTMLElement>('[autofocus]') ?? win).focus();
    return;
  }
  openers.set(win, opener ?? (document.activeElement as HTMLElement | null));
  // A frame inside loads the first time its window opens, not with the page.
  for (const frame of win.querySelectorAll<HTMLIFrameElement>('iframe[data-src]')) {
    frame.src = frame.dataset.src!;
    frame.removeAttribute('data-src');
  }
  if (win.hasAttribute('data-float')) {
    // Each window opens a step down and right of the ones already open, so none hides another.
    const others = document.querySelectorAll('dialog[data-float][open]').length;
    win.style.setProperty('--cascade', String(others % 5));
    win.show();
    raise(win);
    // The browser puts focus on the first control, which is the close box: a stray Space or
    // Enter would then shut the window that just opened. Unless the window names a better
    // place (the terminal's command line), focus goes to the window itself.
    if (!win.querySelector('[autofocus]')) win.focus();
  } else {
    win.showModal();
    // Focus lands on the window's main button, at the bottom. In a window taller than the
    // screen that scrolls its title, its close box and its first lines out of sight, so
    // such a window starts at the top with focus on the window itself.
    if (win.scrollHeight > win.clientHeight + 1) {
      win.focus({ preventScroll: true });
      win.scrollTop = 0;
    }
  }
  send('opened', name);
};

// When a window shuts and leaves focus nowhere, focus goes back to whatever opened it. The
// browser does this for a modal, but not when the opener was a menu item that has since
// been hidden. Focus that has already moved on (to the "Back to the desktop" button, say)
// is left where it is.
const restore = (win: HTMLDialogElement) => {
  const at = document.activeElement;
  const lost = !at || at === document.body || win.contains(at);
  const opener = openers.get(win);
  if (lost && opener?.isConnected) opener.focus();
};

for (const win of document.querySelectorAll<HTMLDialogElement>('dialog.vs-about, dialog.vs-float')) {
  // A click on the dimmed page behind a modal closes it. The press has to begin out there
  // too: dragging to select text inside and letting go outside is not a dismissal, and
  // neither is a click on the window's own scrollbar. A window marked data-stay (a score
  // waiting for a name) is shut only by its buttons or Escape.
  let pressedOutside = false;
  win.addEventListener('pointerdown', (event) => {
    const box = win.getBoundingClientRect();
    const { clientX: x, clientY: y } = event;
    pressedOutside = event.target === win && (x < box.left || x > box.right || y < box.top || y > box.bottom);
  });
  win.addEventListener('click', (event) => {
    const outside = event.target === win && pressedOutside;
    pressedOutside = false;
    if (outside && !win.hasAttribute('data-float') && !win.hasAttribute('data-stay')) win.close();
  });
  // A floating window is not modal, so Escape is wired by hand.
  win.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && win.hasAttribute('data-float')) {
      event.stopPropagation();
      win.close();
    }
  });
  win.addEventListener('close', () => restore(win));
}

document.addEventListener('click', (event) => {
  const el = (event.target as Element | null)?.closest<HTMLElement>('[data-open]');
  // A link that opens a window still works as a link with a modifier key held.
  if (!el || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  openWindow(el.dataset.open!, el);
});
on<string>('open', (name) => openWindow(name));
on('close-floats', () => {
  for (const win of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) {
    win.close();
    // At once, not when the close event arrives: the caller reads where focus landed.
    restore(win);
  }
});
