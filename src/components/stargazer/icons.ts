// Desktop icons, drawn on a 32-unit grid with square joins and no smoothing so
// they read as one-bit pixel drawings. A bright filled shape with a light outline (they
// sit on the night sky) and dark detail lines.
const INK = '#0f1726';
const LIGHT = '#e8edf6';

const svg = (inner: string) =>
  `<svg viewBox="0 0 32 32" width="40" height="40" aria-hidden="true" focusable="false" shape-rendering="crispEdges" fill="none" stroke="${LIGHT}" stroke-width="2" stroke-linejoin="miter" stroke-linecap="square">${inner}</svg>`;

export const icons = {
  /** A four-pointed star: the system mark. */
  star: `<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false"><path fill="currentColor" d="M16 1l3.2 11.8L31 16l-11.8 3.2L16 31l-3.2-11.8L1 16l11.8-3.2z"/></svg>`,
  telescope: svg(
    `<path d="M14 19 8 29M14 19l7 10M14 19v10"/><path fill="#76a0e2" d="M4 15 21 6l4 7L8 22z"/><path fill="${LIGHT}" d="M21 6l4-2 4 7-4 2z"/><path stroke="${INK}" d="M10 14l2 4"/>`,
  ),
  source: svg(
    `<path fill="${INK}" d="M3 5h26v22H3z"/><path stroke="#f4b829" d="M12 12l-4 4 4 4M20 12l4 4-4 4"/><path stroke="#76a0e2" d="M17 10l-2 12"/>`,
  ),
  speech: svg(`<path fill="#93d3b0" d="M4 6h24v15H16l-6 6v-6H4z"/><path stroke="${INK}" d="M9 11h14M9 16h9"/>`),
  letter: svg(`<path fill="${LIGHT}" d="M3 7h26v18H3z"/><path stroke="${INK}" d="M5 9l11 9 11-9"/>`),
  terminal: svg(`<path fill="${INK}" d="M3 6h26v20H3z"/><path stroke="#93d3b0" d="M8 12l4 4-4 4M16 20h7"/>`),
  /** A beige keyboard: two rows of keys and a space bar. */
  keyboard: svg(
    `<path fill="#e9e1cf" d="M2 9h28v16H2z"/><path stroke="${INK}" d="M6 13h2M12 13h2M18 13h2M24 13h2M6 17h2M12 17h2M18 17h2M24 17h2M10 21h12"/>`,
  ),
  /** A meteor: a rock on its way in, trailing sparks. */
  meteor: svg(
    `<path fill="#e9e1cf" d="M13 13l8-3 7 5 1 8-6 6-9-1-4-7z"/><path stroke="${INK}" d="M18 16h3M16 22h2"/><path stroke="#f4b829" d="M3 4l6 6M11 3l3 4M3 12l4 3"/>`,
  ),
  /** For the system-error page: a ringed planet knocked off its line. */
  lost: `<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false" shape-rendering="crispEdges" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="miter" stroke-linecap="square"><path fill="#f4b829" d="M11 9h10v2h2v10h-2v2H11v-2H9V11h2z"/><path d="M3 22 29 10"/><path stroke-width="1.5" d="M13 14l2 2m0-2-2 2M18 14l2 2m0-2-2 2"/></svg>`,
  feed: svg(
    `<path fill="#f4b829" stroke="none" d="M4 22h6v6H4z"/><path stroke-width="3" d="M5 14a13 13 0 0 1 13 13M5 5a22 22 0 0 1 22 22"/>`,
  ),
} as const;
