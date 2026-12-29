// Likes as stars. The site's own like button (LikeButton.astro, untouched) keeps
// doing the counting; this script only reads it. It gives the button its words ("Add a
// star"), rewrites its spoken label to match, and draws one star for each like in a small
// patch of sky in the reader's side pane. The patch holds its place from the first paint,
// empty, so the outline under it does not jump when the count arrives a moment later.
//
// If the idea is kept, the wording moves into LikeButton.astro and this file shrinks to
// the drawing.
const button = document.querySelector<HTMLButtonElement>('[data-like]');
const count = button?.querySelector<HTMLElement>('[data-like-count]');
const pane = document.querySelector<HTMLElement>('[data-stars]');
const plate = pane?.querySelector<HTMLElement>('[data-stars-plate]');
const caption = pane?.querySelector<HTMLElement>('[data-stars-count]');

if (button && count) {
  const word = document.createElement('span');
  word.className = 'vs-like-word';
  button.append(word);

  // The same stars in the same places on every visit: positions come from the post's id.
  const seed = (text: string) => {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return h >>> 0;
  };
  const random = (start: number) => {
    let a = start;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const MOST = 160;
  const tints = ['#ffffff', '#ffffff', '#dfe8fb', '#9bbcf0', '#ffe3a1'];
  let drawn = -1;
  let drawnMine = false;

  const draw = (total: number, mine: boolean) => {
    if (!plate || !caption || (total === drawn && mine === drawnMine)) return;
    const grew = drawn >= 0 && total > drawn;
    const next = random(seed(button.dataset.like ?? 'post'));
    const dots = Array.from({ length: Math.min(total, MOST) }, (_, i) => {
      const dot = document.createElement('i');
      dot.style.left = `${(4 + next() * 92).toFixed(1)}%`;
      dot.style.top = `${(10 + next() * 80).toFixed(1)}%`;
      const size = 2 + Math.floor(next() * 3);
      const tint = tints[Math.floor(next() * tints.length)];
      // The newest star is the reader's own once they have added one; the stylesheet draws it.
      if (mine && i === total - 1) dot.dataset.mine = '';
      else {
        dot.style.width = dot.style.height = `${size}px`;
        dot.style.background = tint;
      }
      if (grew && i >= drawn) dot.dataset.new = '';
      return dot;
    });
    plate.replaceChildren(...dots);
    const stars = total === 1 ? '1 star' : `${total} stars`;
    caption.textContent =
      total === 0
        ? 'No stars yet. Add the first at the end of the post.'
        : mine
          ? `${stars}${total === 1 ? ', yours' : ', one of them yours'}.`
          : `${stars}. Add yours at the end of the post.`;
    drawn = total;
    drawnMine = mine;
  };

  const sync = () => {
    const total = Number(count.textContent) || 0;
    const mine = button.getAttribute('aria-pressed') === 'true';
    // Written only when it changes, or this observer would wake itself for ever.
    const words = mine ? 'Star added' : 'Add a star';
    if (word.textContent !== words) word.textContent = words;
    const label = button.getAttribute('aria-label') ?? '';
    if (/like/i.test(label)) {
      button.setAttribute(
        'aria-label',
        label
          .replace('You liked this post', 'You added a star to this post')
          .replace('Like this post', 'Add a star to this post')
          .replace(/(\d+) likes?/, (_, n: string) => (n === '1' ? '1 star' : `${n} stars`)),
      );
    }
    if (!button.hidden) draw(total, mine);
  };

  new MutationObserver(sync).observe(button, { attributes: true, childList: true, characterData: true, subtree: true });
  sync();
  // The like button stays hidden when its count cannot be fetched (offline, say). The patch
  // is already on the page, so it says why it is empty instead of staying blank.
  setTimeout(() => {
    if (button.hidden && caption && !caption.textContent) caption.textContent = 'The star count did not arrive.';
  }, 6000);
}
