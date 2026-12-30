// The words on the star button at the end of a post (LikeButton.astro), and the name a
// screen reader or voice control is given for it.
//
// Someone using voice control presses a button by saying the words they see on it, so the
// name has to contain those words in the order they are shown: the phrase, then the count.
// That is WCAG 2.5.3, "Label in Name". tests/like-label.test.mjs holds every count to it.
//
// Both phrases are ten characters and the button is set in a monospaced face, so adding a
// star changes no widths around it.
export const likeLabel = (count: number, starred: boolean) => {
  const words = starred ? 'Star added' : 'Add a star';
  return { words, name: `${words}. ${count} ${count === 1 ? 'star' : 'stars'} on this post.` };
};
