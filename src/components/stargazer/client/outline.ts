// The outline as a constellation. Each section of the post is a star in a
// narrow strip beside the outline, joined to the next by a line. Sections already read are
// lit and their lines drawn solid; the one being read is the largest. It follows the same
// "current section" client/reader.ts marks on the outline's links, so the two never disagree.
const nav = document.querySelector<HTMLElement>('nav.vs-toc[data-toc]');
const list = nav?.querySelector<HTMLElement>('ol');

if (nav && list) {
  const NS = 'http://www.w3.org/2000/svg';
  const WIDTH = 30;
  const rows = [...list.children] as HTMLElement[];
  const svg = document.createElementNS(NS, 'svg');
  svg.classList.add('vs-toc-sky');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  nav.append(svg);

  // A small, stable number from the section's address, so each post gets its own shape and
  // keeps it from one visit to the next.
  const hash = (text: string) => {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return h >>> 0;
  };
  const fourPoint = (x: number, y: number, r: number) => {
    const k = r * 0.3;
    return `M${x} ${y - r}L${x + k} ${y - k}L${x + r} ${y}L${x + k} ${y + k}L${x} ${y + r}L${x - k} ${y + k}L${x - r} ${y}L${x - k} ${y - k}Z`;
  };

  let joins: SVGLineElement[] = [];
  let stars: SVGPathElement[] = [];

  let shown = -2;
  const paint = () => {
    let here = rows.findIndex((row) => row.querySelector('a[aria-current]'));
    // Past the last section (the post's ending): the whole figure is lit.
    if (here < 0) {
      const read = Number(getComputedStyle(document.documentElement).getPropertyValue('--read')) || 0;
      if (read > 0.9) here = rows.length;
    }
    // This runs on every scroll frame; most of them change nothing.
    if (here === shown) return;
    shown = here;
    stars.forEach((star, i) => star.setAttribute('data-state', i < here ? 'read' : i === here ? 'here' : 'ahead'));
    joins.forEach((join, i) => join.toggleAttribute('data-lit', i < here));
  };

  const layout = () => {
    svg.style.top = `${list.offsetTop}px`;
    svg.style.left = `${list.offsetLeft}px`;
    svg.setAttribute('width', String(WIDTH));
    svg.setAttribute('height', String(list.offsetHeight));
    svg.setAttribute('viewBox', `0 0 ${WIDTH} ${list.offsetHeight}`);
    const points = rows.map((row, i) => {
      const link = row.querySelector('a')!;
      const style = getComputedStyle(link);
      // Level with the first line of the row's text, swinging left and right by turns.
      // Measured from the list, whatever box the browser counts offsets from.
      const top = row.getBoundingClientRect().top - list.getBoundingClientRect().top;
      const y = top + parseFloat(style.paddingTop) + (parseFloat(style.lineHeight) || 19) / 2;
      const swing = 3 + (hash(link.hash) % 6);
      return { x: WIDTH / 2 + (i % 2 ? swing : -swing), y };
    });
    joins = points.slice(1).map((to, i) => {
      const join = document.createElementNS(NS, 'line');
      join.setAttribute('x1', String(points[i].x));
      join.setAttribute('y1', String(points[i].y));
      join.setAttribute('x2', String(to.x));
      join.setAttribute('y2', String(to.y));
      return join;
    });
    stars = points.map(({ x, y }) => {
      const star = document.createElementNS(NS, 'path');
      star.setAttribute('d', fourPoint(x, y, 6));
      return star;
    });
    svg.replaceChildren(...joins, ...stars);
    shown = -2;
    paint();
  };

  new MutationObserver(paint).observe(list, { subtree: true, attributes: true, attributeFilter: ['aria-current'] });
  // Row heights change with the pane's width and when the fonts arrive.
  new ResizeObserver(layout).observe(list);
  layout();
}
