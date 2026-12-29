// Site-wide facts that more than one template needs: who writes here, where else
// to find them, and the webring. Templates read from this file rather than
// repeating URLs.
export const site = {
  name: "tgrecojs.com",
  author: "Thomas Greco",
  // The home page's <title>: the line under the site's name in search results. Search
  // engines cut a title off at about 60 characters and treat one under 30 as thin.
  title: "Thomas Greco — notes on software engineering and life",
  handle: "@tgrecojs",
  // One sentence used three ways: the default meta description, the home social card,
  // and the author line at the end of every post (where a leading author name is bolded).
  description:
    "Thomas Greco writes about software engineering, life, and what he’s learning and building.",
  // The home page's opening words (its "Read Me" window): `lead` runs into the author's
  // name, and "About this desktop" quotes the two together.
  intro: {
    lead: "Footprints in the sand from",
    tagline:
      "Trials and tribulations of a programmer with a deep appreciation for deterministic software… and also, life!",
  },
  // Footer links, in this order. `rel="me"` lets IndieWeb tools verify the profiles
  // belong to this site.
  links: [
    // A SimpleLogin alias, not a mailbox: if it gets spammed, replace it there and here.
    { label: "Email", href: "mailto:hello@tgrecojs.com" },
    { label: "RSS", href: "/rss.xml" },
    { label: "GitHub", href: "https://github.com/tgrecojs", rel: "me" },
    { label: "Twitter", href: "https://x.com/tgrecojs", rel: "me" },
    //   { label: 'Hindley Milner Systems', href: 'https://hindleymilner.com' },
  ],
  // The site's own notices, linked beside the copyright line on every page.
  notices: [
    { label: "Privacy", href: "/privacy" },
    { label: "Accessibility", href: "/accessibility" },
  ],
  // The webring badge in the footer renders only once `url` is set. webri.ng
  // identifies this site by the `via` parameter, so the links only work after
  // https://tgrecojs.com is added as a member of the ring.
  webring: {
    name: "Types & Telescopes",
    url: "https://webri.ng/webring/types_and_telescopes",
    prev: "https://webri.ng/webring/types_and_telescopes/previous?via=https%3A%2F%2Ftgrecojs.com",
    next: "https://webri.ng/webring/types_and_telescopes/next?via=https%3A%2F%2Ftgrecojs.com",
    random:
      "https://webri.ng/webring/types_and_telescopes/random?via=https%3A%2F%2Ftgrecojs.com",
  },
  // Post comments are GitHub Discussions, shown by giscus (src/components/Comments.astro).
  // They render only once `repoId` and `categoryId` are set. The repo must be public, have
  // Discussions turned on and the giscus app installed; https://giscus.app lists both ids
  // once you enter the repo name there.
  comments: {
    repo: "tgrecojs/tgrecojs.com",
    repoId: "R_kgDOVaCJFA",
    category: "Announcements",
    categoryId: "DIC_kwDOVaCJFM4DL51w",
  },
} as const;
