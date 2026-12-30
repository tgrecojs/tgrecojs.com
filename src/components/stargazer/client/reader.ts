// What the reader window does as a page of text is read:
//   1. Tables get a scroll box (.table-wrap in stargazer.css), so one wider than the text
//      scrolls inside it instead of pushing into the pane beside it.
//   2. Outlines marked [data-toc] follow the reader: links to sections on screen get
//      [data-active], the first of them aria-current="location". A section runs from its
//      h2 to the next h2, or to the end of the text.
//   3. Reading progress: --read (0 to 1) on <html>, which fills the meter in the status
//      bar, and "§ 3/8 · 42%" in any [data-toc-status].
const prose = document.querySelector<HTMLElement>('[data-prose]');

if (prose) {
  for (const table of prose.querySelectorAll('table')) {
    if (table.parentElement?.classList.contains('table-wrap')) continue;
    const wrap = document.createElement('div');
    wrap.className = 'table-wrap';
    table.before(wrap);
    wrap.append(table);
    // Only a box that really scrolls is a stop for the Tab key.
    if (wrap.scrollWidth > wrap.clientWidth + 1) {
      wrap.tabIndex = 0;
      wrap.setAttribute('role', 'region');
      wrap.setAttribute('aria-label', 'Table, scrolls sideways');
    }
  }

  const links = [...document.querySelectorAll<HTMLAnchorElement>('[data-toc] a[href^="#"]')];
  const idOf = (a: HTMLAnchorElement) => decodeURIComponent(a.hash.slice(1));
  const heads = [...new Set(links.map(idOf))]
    .map((id) => document.getElementById(id))
    .filter((h): h is HTMLElement => h !== null);
  const status = [...document.querySelectorAll<HTMLElement>('[data-toc-status]')];
  const root = document.documentElement;
  // A section counts once this much of it shows: just over the gap above an h2.
  const EDGE = 96;
  let queued = 0;

  const track = () => {
    queued = 0;
    const box = prose.getBoundingClientRect();
    const tops = [...heads.map((h) => h.getBoundingClientRect().top), box.bottom];
    const on: string[] = [];
    heads.forEach((h, i) => {
      if (tops[i] < innerHeight - EDGE && tops[i + 1] > EDGE) on.push(h.id);
    });
    for (const a of links) {
      const id = idOf(a);
      a.toggleAttribute('data-active', on.includes(id));
      // Only one link may be "current": the section at the top of the screen.
      if (id === on[0]) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    }
    const span = Math.max(1, box.height - innerHeight * 0.6);
    const read = Math.min(1, Math.max(0, (EDGE - box.top) / span));
    root.style.setProperty('--read', read.toFixed(3));
    if (status.length) {
      const at = heads.findIndex((h) => h.id === on[0]);
      const text = `${at >= 0 ? `§ ${at + 1}/${heads.length} · ` : ''}${Math.round(read * 100)}%`;
      for (const el of status) if (el.textContent !== text) el.textContent = text;
    }
  };
  const queue = () => {
    queued ||= requestAnimationFrame(track);
  };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  track();
}
