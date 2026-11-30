# tgrecojs.com

Thomas Greco's personal site. Astro, static output, deployed on Vercel.

Posts are MDX files in `src/content/posts`. This site is the source of truth: engineering
posts flagged with `crosspost: hindleymilner` are mirrored to blog.hindleymilner.com.

## Commands

| Command                         | What it does                                          |
| ------------------------------- | ----------------------------------------------------- |
| `npm run dev`                   | Dev server at localhost:4321 (drafts visible)         |
| `npm run build`                 | Typecheck and build to `dist/` (drafts excluded)      |
| `npm run preview`               | Serve `dist/` locally                                 |
| `npm run preview:headers`       | Serve `dist/` with the headers from `vercel.json`     |
| `npm test`                      | Build, then check the build in `dist/`                |
| `npm run new-post -- --title X` | Scaffold a draft post                                 |

## Writing a post

```bash
npm run new-post -- --title "What I saw tonight" --tags telescope,sky
```

Fill in `description`, write, set `draft: false` when it is ready. Frontmatter fields are
listed in `src/content.config.ts`.

Before a post goes out:

- **Description: 70 to 160 characters** that say what the reader gets. It is the line under
  the title in search results and it is printed on the social card. The build stops on a
  published post outside that range; a draft can leave it empty.
- **Title: 60 characters at most.** The browser tab and search results show the title
  followed by "— Thomas Greco". A title over 45 characters has no room for the name and is
  shown alone, which is fine. One under 15 is too short even with the name.
- **Images live in the repo.** Save the file in `src/assets` and link it from the post:
  `![What it shows](../../assets/name.jpg)`. Astro converts and sizes it. An image linked
  from another site is blocked by the security policy without any visible error. A
  cross-posted post cannot use one yet: the mirror does not copy images.
- **Reuse tags** where one fits. Every new tag becomes a page of its own.
- **Set `updatedDate`** when you revise a published post. The sitemap reports it.
- **Run `npm test`** before pushing. It checks all of the above on every page of the build.

In post comments, **PFU** means **Prospective Future Update**. Preserve these notes:
they record ideas to revisit later, rather than work required before publication.
Other editorial comments describe changes to address in the current draft.

### Working with agents

Repository-wide writing and editing conventions live in [AGENTS.md](AGENTS.md).
The repeatable proofreading workflow lives in
[`.agents/skills/proofread-post/SKILL.md`](.agents/skills/proofread-post/SKILL.md).
In Codex, ask `$proofread-post` to review or edit a named post. For an agent that
does not discover these files automatically, explicitly ask it to read them.

The draft in this repo is the publication copy. Logseq remains a personal learning
notebook; agents do not need access to it for a normal proofreading pass. Supply a
specific notebook page when its experiments are relevant, and treat it as read-only
unless an update is requested.

To embed a Colorfigures figure, drop its self-contained HTML in `public/figures/` and add
`figure: /figures/name.html` to the frontmatter. It renders above the post body in an
iframe, with a link to open it full screen.

## Site config, post footer and social cards

`src/site.ts` holds the facts more than one template needs: the author line, the footer
links, and the webring. The webring
badge in the footer (`src/components/Webring.astro`) draws the ring as an orbit and links
to webri.ng's previous, random and next endpoints; it renders nothing while `webring.url`
is empty.

Every post ends with `src/components/PostFooter.astro`: the author line with the like
button and the share controls (copy link, and the system share sheet where the browser has
one), the previous and next post by date, up to three related posts (same series first,
then shared tags, never repeating the neighbours), and the comments once they are
configured. `src/lib/posts.ts` has the list helpers:
published posts newest first, reading time from the body when `minutesRead` is not set,
neighbours, related posts, and the alternating dot colour (cobalt on even slots, mustard
on odd).

## Likes and comments

`api/likes.ts` is the site's only server code. Vercel deploys it as a function at
`/api/likes`, beside the static build, and it keeps one count per post in an Upstash Redis
store installed from the Vercel Marketplace. A like counts once per network address, and
no address is stored; the file's header explains how. A small plugin in `astro.config.mjs`
runs the same function under `astro dev`, using the credentials `vercel env pull` writes
to `.env.local`. Only the production deployment counts real likes: previews and local dev
keep theirs under separate keys.

Comments are GitHub Discussions shown by [giscus](https://giscus.app). They appear once
`comments.repoId` and `comments.categoryId` are set in `src/site.ts`. The repo named there
must be public, have Discussions turned on and have the giscus app installed. Nothing loads
from giscus.app until the reader scrolls to within a screen of the comments. A post nobody
has commented on has no Discussion yet, and giscus reports that with a 404 in the browser
console; the first comment creates the Discussion.

Likes and comments are stored under the post's id. When you rename a post, set
`originalId` in its frontmatter to the old id so both follow it.

## Analytics events

Umami counts page views on its own. The site also sends it these named events:

| Event                         | Sent when                                                                                  |
| ----------------------------- | ------------------------------------------------------------------------------------------ |
| `read-to-end`                 | A post's ending is on screen and the page has been open for a quarter of its reading time  |
| `like`                        | A reader likes a post (`id` is the post)                                                   |
| `share`                       | A reader shares a post from the system share sheet                                         |
| `copy-link`                   | A reader copies a post's link                                                              |
| `sandbox-edit`, `sandbox-run` | A reader opens or runs a code sandbox (`id` is the sandbox)                                |
| `webring`                     | A reader follows a webring link (`to` is `ring`, `previous`, `random` or `next`)           |

Scripts send an event with `track()` from `src/lib/track.ts`; a link can carry a
`data-umami-event` attribute instead. The Umami script loads only in production builds, so
nothing is sent from `astro dev`.

## Cross-posting to Hindley Milner Systems

Add `crosspost: hindleymilner` to the frontmatter of an engineering post. Leave it off
personal posts. Then, from a sibling checkout of hm-blog:

```bash
cd ../hm-blog && npm run mirror
```

Only published posts (`draft: false`) are mirrored. The copy on blog.hindleymilner.com
gets a canonical URL pointing back here, so search engines credit this site.

## Offline

`public/sw.js` is a small hand-written service worker, registered only in production builds.
Hashed assets are cached on first use, pages are network-first with a cached fallback, and
a page never opened on that device falls back to `/offline`. Bump `VERSION` in `sw.js` when
you want old caches dropped on the next deploy.

## Social cards

Every published post gets a 1200×630 card at `/og/<post-id>.png`, rendered at build time
by `src/lib/post-image.ts` with Satori and sharp. The card carries the title, the
description and the date, because X and LinkedIn no longer show `og:description` next to
a link and the image is the one thing every network still displays. Pages that are not
posts share the site card at `/og/home.png`. `npm test` builds the site and checks
each card and its meta tags. Emoji in titles are drawn with
[Twemoji](https://github.com/jdecked/twemoji) graphics, licensed CC-BY 4.0.

## Fonts

The site is set in IBM Plex Serif, Sans and Mono, served from the site itself.
`src/styles/fonts.css` declares each weight and style, pointing at the files in the
`@fontsource/ibm-plex-*` packages (the social cards read the same files), and the build
copies the ones it names into `dist/_astro`. `src/layouts/Base.astro` preloads the two
faces every page shows first. To add a weight, add its two rules to `fonts.css`; to change
typeface, replace the rules, the preloads and the three `--f-*` variables in
`src/styles/global.css`. The React sandbox preview copies these rules into its frame, which
is why `vercel.json` lets any origin fetch the `.woff2` files.

## Crawlers, sitemap and notices

- `public/robots.txt` lets every crawler read the site except the ones that collect pages
  to train AI models (GPTBot, ClaudeBot, Google-Extended, Applebot-Extended, CCBot). AI
  search agents, which fetch a page to answer a question, are not blocked. Delete that
  group of lines to allow training as well.
- `@astrojs/sitemap` writes `/sitemap-index.xml`, and the build copies it to `/sitemap.xml`,
  where crawlers look when nothing tells them otherwise. Each page's `<lastmod>` is read
  from the built page: a post's updated or published date, otherwise the newest date the
  page shows (`lastModified` in `astro.config.mjs`).
- `/.well-known/security.txt` says where to report a security problem. It must carry an
  expiry date, so `src/pages/.well-known/security.txt.ts` sets one 360 days after the
  build and every deploy renews it.
- `src/pages/privacy.md` and `src/pages/accessibility.md` are the notices linked from the
  footer (`notices` in `src/site.ts`). When a service that sees reader data is added or
  removed (analytics, fonts, comments, likes, a sandbox CDN), update `privacy.md` and the
  `updated` date in its frontmatter.

## Security headers

`vercel.json` sends the security headers: `X-Content-Type-Options`, `X-Frame-Options`,
`Referrer-Policy`, `Permissions-Policy`, and a `Content-Security-Policy` (CSP), the list of
places a page may load scripts, styles, fonts, images and frames from. There are two
policies, and every path gets exactly one:

| Paths                     | Policy                                                                                             |
| ------------------------- | -------------------------------------------------------------------------------------------------- |
| `/posts/*`, `/figures/*`  | Allows inline scripts, `blob:` and `data:` modules, and the hosts the sandboxes and giscus load from |
| Everything else           | Scripts only from this site and Umami, plus one inline script allowed by its hash                  |

Posts get the looser policy because they run code on purpose: a sandbox loads Monaco and
TypeScript from typescriptlang.org, runs the reader's code from `blob:` modules, and
previews React in a sandboxed frame built from inline scripts. A figure is one
self-contained page with inline scripts. Fonts and images come from this site under both
policies.

What to do when something changes:

- **You edit `src/components/ThemeScript.astro`.** It is the one inline script on the strict
  pages, so its hash is in the policy. The build stops and prints the new hash; replace the
  `'sha256-…'` value in `vercel.json` with it. `scripts/csp-check.mjs` does the check.
- **A page needs a new outside host** (a sandbox CDN, an embed, a different analytics
  script). Add the host to the matching directive in the right policy, or the browser
  blocks it without any visible error.
- **You want to see it before deploying.** `npm run build && npm run preview:headers` serves
  the build with these headers at localhost:4331. Blocked requests show in the browser
  console as Content Security Policy errors.

`astro.config.mjs` keeps Astro from copying small scripts into the page as inline scripts
(`assetsInlineLimit`), which is why the strict policy needs only one hash. On a Vercel
preview deployment the Vercel Toolbar is blocked by these policies; production is not
affected.

### Mail (MTA-STS)

`public/.well-known/mta-sts.txt` is the policy that tells other mail servers to deliver
mail for @tgrecojs.com only over verified TLS, to the mail servers it lists (SimpleLogin's).
It does nothing until DNS turns it on: a `_mta-sts` TXT record, and an `mta-sts` subdomain
that serves this site, since senders fetch the policy from
`https://mta-sts.tgrecojs.com/.well-known/mta-sts.txt`. The first redirect in `vercel.json`
sends every other path on that subdomain to tgrecojs.com, so it is not a second copy of the
site. The policy file is left out of it because senders do not follow a redirect for the
policy. Before changing mail provider,
update the `mx:` lines here and change the `id` in the `_mta-sts` record, or mail from
servers that honour the policy will bounce.

## Deploy

Static site; no adapter needed. The security headers and the redirects are in `vercel.json`,
so they have to be carried over by hand if the site moves to another host. Connect the repo to Vercel with the Astro preset, or run
`vercel` from this directory. Vercel picks up `api/likes.ts` as a function on its own. The `site` in `astro.config.mjs` is `https://tgrecojs.com`;
sitemap, RSS and canonical URLs build from it.

Ideas for taking the site fully distributed are in [docs/FUTURE.md](docs/FUTURE.md).
