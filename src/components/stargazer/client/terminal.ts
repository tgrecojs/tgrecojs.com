// The terminal window. A handful of commands over the post list: `ls` lists the
// posts, `cat` opens one, `:t` prints its type signature, and a few more ask about the sky
// or start the other toys. Output is a live log, so a screen reader hears each answer.
import { compassWord } from '../astro';
import { placeWords } from '../place';
import { moonOn, showerLine } from '../sky';
import { skyReport } from './heavens';
import { send, setFacing, setPlace, setSkyDate, skyDateSet, skyNow, skyPlace } from './store';

interface File {
  id: string;
  title: string;
  date: string;
  draft: boolean;
  href: string;
  sig?: string;
}

const win = document.querySelector<HTMLDialogElement>('#vs-terminal');
const out = win?.querySelector<HTMLElement>('[data-term-out]');
const form = win?.querySelector<HTMLFormElement>('[data-term-form]');
const input = form?.querySelector<HTMLInputElement>('input');

if (win && out && form && input) {
  const files: File[] = JSON.parse(document.getElementById('vs-files')?.textContent ?? '[]');
  const short = (id: string) => id.split('/').at(-1)!;

  const line = (kind?: 'cmd' | 'err' | 'dim') => {
    const p = document.createElement('p');
    if (kind) p.dataset.kind = kind;
    out.append(p);
    return p;
  };
  const say = (text: string, kind?: 'cmd' | 'err' | 'dim') => {
    line(kind).textContent = text;
  };
  const span = (text: string, className?: string) => {
    const el = document.createElement('span');
    if (className) el.className = className;
    el.textContent = text;
    return el;
  };

  /** A post by its number in `ls`, its name, or any part of its name that fits only one. */
  const find = (arg: string): File | string => {
    if (!arg) return 'Which post? Give its number or name: see ls.';
    const n = Number(arg);
    if (Number.isInteger(n) && n >= 1 && n <= files.length) return files[n - 1];
    const exact = files.find((f) => f.id === arg || short(f.id) === arg);
    if (exact) return exact;
    const partial = files.filter((f) => f.id.includes(arg.toLowerCase()));
    if (partial.length === 1) return partial[0];
    return partial.length ? `${partial.length} posts match "${arg}". Say more of the name.` : `No post called "${arg}". See ls.`;
  };

  const help: [string, string][] = [
    ['ls', 'list the posts'],
    ['cat <post>', 'open a post, by number or name'],
    [':t <post>', 'print a post’s type'],
    ['sky', 'tonight’s moon and meteors'],
    ['date [yyyy-mm-dd | now]', 'see the sky on another night'],
    ['place [lat lon | guess | north]', 'see the sky from somewhere else'],
    ['face <n | ne | e | … | nw>', 'turn to look another way'],
    ['stars', 'draw the constellation lines, or hide them'],
    ['gaze', 'clear the windows away and look up'],
    ['telescope', 'open the telescope'],
    ['play', 'start the game'],
    ['keys', 'list the keyboard shortcuts'],
    ['sleep', 'start the screensaver'],
    ['clear', 'wipe this window'],
  ];

  const commands: Record<string, (arg: string) => void> = {
    help() {
      for (const [name, what] of help) line().append(span(name.padEnd(26), 'vs-term-key'), span(what));
    },
    ls() {
      files.forEach((f, i) => {
        const link = document.createElement('a');
        link.href = f.href;
        link.textContent = short(f.id);
        line().append(span(String(i + 1).padStart(2) + '  ', 'vs-term-dim'), link, span(`  ${f.date}${f.draft ? '  draft' : ''}`, 'vs-term-dim'));
      });
    },
    cat(arg) {
      const file = find(arg);
      if (typeof file === 'string') return say(file, 'err');
      say(`Opening “${file.title}”…`);
      location.assign(file.href);
    },
    ':t'(arg) {
      const file = find(arg);
      if (typeof file === 'string') return say(file, 'err');
      say(file.sig ?? `${short(file.id)} has no signature yet.`, file.sig ? undefined : 'dim');
    },
    sky() {
      const now = skyNow();
      const moon = moonOn(now);
      say(`Moon: ${moon.name.toLowerCase()}, ${Math.round(moon.lit * 100)}% lit.`);
      say(showerLine(now));
      const view = skyReport();
      if (!view) return;
      const names = (list: string[]) => list.map((n) => n.replace(/^The /, 'the ')).join(', ');
      say(`Seen from ${placeWords(view.place)}, facing ${compassWord(view.facing)}${view.why === 'now' ? '' : ', drawn for tonight'}.`);
      say(view.inView.length ? `In view: ${names(view.inView)}.` : 'No named figure is in view that way.');
      if (view.alsoUp.length) say(`Also up: ${view.alsoUp.map((f) => `${names([f.name])} (${f.towards})`).join(', ')}.`);
      say('Try stars, gaze, face or place.', 'dim');
    },
    place(arg) {
      const { guess } = skyPlace();
      if (!arg) {
        const view = skyReport();
        return say(view ? `${placeWords(view.place)}. Others: place 51 0, place -34 151, place guess, place north.` : 'No sky on this page.');
      }
      if (arg === 'guess') {
        setPlace('zone');
        return say(`Back to the guess from your time zone, ${placeWords(guess.place)}.`);
      }
      if (arg === 'north') {
        setPlace('north');
        return say('Fixed at 40° N.');
      }
      const [lat, lon] = arg.split(/[\s,]+/).map(Number);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
        return say('Give a latitude and a longitude in degrees, south and west as minus: place -34 151.', 'err');
      }
      setPlace('here', { lat, lon });
      say(`The sky is now seen from ${placeWords({ lat, lon })}.`);
      commands.sky('');
    },
    face(arg) {
      const points = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];
      const at = points.indexOf(arg.toLowerCase());
      if (at < 0) return say('Which way? One of n, ne, e, se, s, sw, w, nw.', 'err');
      setFacing(at * 45);
      commands.sky('');
    },
    date(arg) {
      if (!arg) {
        const set = skyDateSet();
        return say(`${skyNow().toDateString()}${set ? ' (set here: date now puts it back)' : ''}`);
      }
      if (arg === 'now') {
        setSkyDate(null);
        return say(`Back to tonight, ${skyNow().toDateString()}.`);
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(arg) || Number.isNaN(new Date(`${arg}T22:00:00`).getTime())) {
        return say('Write the date as yyyy-mm-dd, for example date 2026-08-12.', 'err');
      }
      setSkyDate(arg);
      say(`The sky is now drawn for ${skyNow().toDateString()}.`);
      commands.sky('');
    },
    stars() {
      send('lines');
      say(document.documentElement.hasAttribute('data-const-lines') ? 'Constellation lines drawn.' : 'Constellation lines hidden.');
    },
    gaze() {
      send('show-sky');
    },
    telescope() {
      send('open', 'telescope');
    },
    about() {
      send('open', 'about');
    },
    sleep() {
      send('sleep');
    },
    play() {
      send('open', 'game');
    },
    keys() {
      send('open', 'keys');
    },
    clear() {
      out.replaceChildren();
    },
    whoami() {
      say('guest');
    },
    exit() {
      win.close();
    },
  };
  commands.open = commands.cat;
  commands.type = commands[':t'];

  const history: string[] = [];
  let at = 0;

  const run = (text: string) => {
    say(`% ${text}`, 'cmd');
    const [name, ...rest] = text.split(/\s+/);
    const word = name.toLowerCase();
    // Only the commands listed here, not what every object inherits (`constructor`, `__proto__`).
    const command = Object.hasOwn(commands, word) ? commands[word] : undefined;
    if (command) command(rest.join(' '));
    else say(`${name}: not a command here. Type help.`, 'err');
    out.scrollTop = out.scrollHeight;
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const text = input.value.trim();
    input.value = '';
    if (!text) return;
    history.push(text);
    at = history.length;
    run(text);
  });

  input.addEventListener('keydown', (event) => {
    // Up and down walk back through what was typed.
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      if (!history.length) return;
      event.preventDefault();
      at = Math.max(0, Math.min(history.length, at + (event.key === 'ArrowUp' ? -1 : 1)));
      input.value = history[at] ?? '';
      return;
    }
    // Tab finishes a post's name when what is typed fits exactly one; otherwise Tab moves on
    // through the page as usual.
    if (event.key !== 'Tab' || event.shiftKey) return;
    const [name, arg] = input.value.trimStart().split(/\s+/);
    if (!arg || !['cat', 'open', ':t', 'type'].includes(name)) return;
    const fits = files.filter((f) => short(f.id).startsWith(arg) || f.id.startsWith(arg));
    if (fits.length !== 1 || short(fits[0].id) === arg) return;
    event.preventDefault();
    input.value = `${name} ${short(fits[0].id)}`;
  });

  // A click anywhere in the window puts the caret back on the command line, unless the
  // reader is selecting text or following a link.
  win.querySelector('[data-term]')?.addEventListener('click', (event) => {
    if ((event.target as Element).closest('a') || getSelection()?.toString()) return;
    input.focus();
  });

  say('Stargazer OS terminal. Type help for the commands.', 'dim');
}
