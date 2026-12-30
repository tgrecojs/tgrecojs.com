// Keeps the fixes from the site audit fixed: what crawlers are told, what the home page
// declares about itself, and the security headers. Each test reads the build in dist/ or
// vercel.json, the two things a deployment is made of.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';
import sharp from 'sharp';

const dist = new URL('../dist/', import.meta.url);
const built = (path) => readFile(new URL(path, dist), 'utf8');
const origin = 'https://tgrecojs.com';

/** Every file in the build, as a path inside dist/. */
const files = await readdir(dist, { recursive: true });
/** Every built page, as `{ path, html }`. A page is a folder's index.html, so a figure is not one. */
const pages = await Promise.all(
  files
    .filter((file) => file === 'index.html' || file.endsWith('/index.html'))
    .map(async (file) => ({ path: `/${file.replace(/\/?index\.html$/, '')}`, html: await built(file) })),
);
/** The text of an attribute or element as a reader sees it, to count its characters. */
const text = (html) =>
  html
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
const vercel = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
const policies = vercel.headers.flatMap((rule) => rule.headers).filter((header) => header.key === 'Content-Security-Policy');

test('robots.txt points crawlers at a sitemap that exists', async () => {
  const robots = await built('robots.txt');
  const sitemap = robots.match(/^Sitemap: (.+)$/m)?.[1];
  assert.ok(sitemap?.startsWith(`${origin}/`), 'a Sitemap line with a full URL');
  assert.match(await built(new URL(sitemap).pathname.slice(1)), /<sitemapindex/);
  // The convention when a crawler has not read robots.txt.
  assert.match(await built('sitemap.xml'), /<sitemapindex/);
});

test('robots.txt states a choice about AI training crawlers', async () => {
  const robots = await built('robots.txt');
  for (const bot of ['GPTBot', 'ClaudeBot', 'Google-Extended', 'CCBot']) {
    assert.match(robots, new RegExp(`^User-agent: ${bot}$`, 'm'), `${bot} has a rule`);
  }
});

test('the sitemap dates every published post and leaves out the offline page', async () => {
  const sitemap = await built('sitemap-0.xml');
  const rss = await built('rss.xml');
  const posts = [...rss.matchAll(/<link>(https:\/\/tgrecojs\.com\/posts\/[^<]+)<\/link>/g)].map((match) => match[1].replace(/\/$/, ''));
  assert.ok(posts.length > 0, 'must verify published posts');
  for (const post of posts) {
    assert.ok(sitemap.includes(`<loc>${post}</loc><lastmod>`), `${post} is listed with a lastmod`);
  }
  assert.ok(!sitemap.includes('/offline'), 'the offline fallback is not a search result');
});

test('security.txt gives a contact and has not expired', async () => {
  const text = await built('.well-known/security.txt');
  assert.match(text, /^Contact: mailto:.+@.+$/m);
  const expires = new Date(text.match(/^Expires: (.+)$/m)?.[1] ?? NaN);
  const yearAhead = Date.now() + 366 * 24 * 60 * 60 * 1000;
  assert.ok(expires.valueOf() > Date.now() && expires.valueOf() < yearAhead, 'expires within the next year');
});

test('the home page has a search-length title, structured data and a touch icon', async () => {
  const html = await built('index.html');
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
  assert.ok(title.length >= 30 && title.length <= 60, `title is ${title.length} characters: aim for 30 to 60`);

  const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] ?? '{}')['@graph'] ?? [];
  assert.deepEqual(graph.map((node) => node['@type']), ['WebSite', 'Person']);
  assert.equal(graph[0].url, `${origin}/`);

  assert.match(html, /<link rel="apple-touch-icon" href="\/apple-touch-icon\.png">/);
  const icon = await sharp(await readFile(new URL('apple-touch-icon.png', dist))).metadata();
  assert.deepEqual([icon.format, icon.width, icon.height, icon.hasAlpha], ['png', 180, 180, false]);
});

test('the home page hero image is a modern format, fetched first', async () => {
  const picture = (await built('index.html')).match(/<picture[\s\S]*?<\/picture>/)?.[0] ?? '';
  assert.match(picture, /<source[^>]+type="image\/avif"/);
  assert.match(picture, /<img[^>]+fetchpriority="high"/);
  assert.doesNotMatch(picture, /loading="lazy"/);
});

test('every page is drawn on the desktop, with one heading and no dev-only switch', async () => {
  // The not-found page is built as /404.html, so it is not among the folder pages.
  const all = [...pages, { path: '/404', html: await built('404.html') }];
  assert.ok(all.some(({ path }) => path === '/tags'), 'the tags page is built');
  assert.ok(all.some(({ path }) => path.startsWith('/tags/')), 'each tag has a page');
  for (const { path, html } of all) {
    assert.match(html, /<html lang="en" class="vs" data-style="(soft|thin|glass)"/, `${path} uses the desktop layout`);
    assert.match(html, /<header class="vs-bar"/, `${path} has the menu bar`);
    assert.match(html, /<main id="main"/, `${path} has the main landmark the skip link leads to`);
    assert.equal(html.match(/<h1[\s>]/g)?.length, 1, `${path} has exactly one h1`);
    // The Style switch for trying looks is for `astro dev` only.
    assert.doesNotMatch(html, /proto-picker|proto-vs-style/, `${path} ships the dev-only Style switch`);
  }
  const css = (await Promise.all(files.filter((file) => file.endsWith('.css')).map(built))).join('\n');
  assert.doesNotMatch(css, /proto-picker/, 'the built stylesheets carry the dev-only Style switch');
  assert.match(await built('404.html'), /<meta name="robots" content="noindex"/);
  // A tag's own page sits under Tags in the menu bar, without claiming to be that page.
  const tagPage = all.find(({ path }) => path.startsWith('/tags/'));
  assert.match(tagPage.html, /<a class="vs-menu" href="\/tags" aria-current="true"/);
  assert.match(await built('tags/index.html'), /<a class="vs-menu" href="\/tags" aria-current="page"/);
});

test('every page links the privacy and accessibility notices', async () => {
  const html = await built('index.html');
  for (const path of ['/privacy', '/accessibility']) {
    assert.ok(html.includes(`<a href="${path}">`), `footer links ${path}`);
    assert.match(await built(`${path.slice(1)}/index.html`), /<h1/);
  }
});

test('vercel.json sends the security headers, and one content security policy per page', async () => {
  const { headers: rules } = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
  const sent = (path) =>
    rules.filter((rule) => new RegExp(`^${rule.source}$`).test(path)).flatMap((rule) => rule.headers);

  for (const path of ['/', '/tags/typescript', '/posts/telescope', '/figures/telescope.html', '/sw.js']) {
    const headers = sent(path);
    const value = (key) => headers.filter((header) => header.key === key).map((header) => header.value);
    assert.deepEqual(value('X-Content-Type-Options'), ['nosniff'], path);
    assert.deepEqual(value('X-Frame-Options'), ['SAMEORIGIN'], path);
    assert.equal(value('Permissions-Policy').length, 1, path);
    const policies = value('Content-Security-Policy');
    assert.equal(policies.length, 1, `${path} gets exactly one policy`);
    assert.match(policies[0], /default-src 'none'/, path);
    assert.match(policies[0], /frame-ancestors 'self'/, path);
  }

  // Pages that only read run no inline or generated script. Posts and figures do, on
  // purpose (see the README), so only they may relax script-src.
  const scripts = (path) => sent(path).find((header) => header.key === 'Content-Security-Policy').value.match(/script-src ([^;]*)/)[1];
  for (const path of ['/', '/tags', '/privacy', '/offline']) {
    assert.doesNotMatch(scripts(path), /'unsafe-inline'|'unsafe-eval'|blob:|data:/, path);
  }
  assert.doesNotMatch(scripts('/posts/telescope'), /'unsafe-eval'/);
});

test('every page a search engine may list has a title and description of the length it shows', () => {
  // A search result shows about 30 to 60 characters of a title and 70 to 160 of a
  // description. Shorter reads as thin; longer is cut off. A page marked noindex is not
  // a search result, so it is left out.
  const problems = [];
  for (const { path, html } of pages) {
    if (/<meta name="robots" content="[^"]*noindex/.test(html)) continue;
    const title = [...text(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '')].length;
    const description = [...text(html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '')].length;
    if (title < 30 || title > 60) problems.push(`${path}: the title is ${title} characters (30 to 60)`);
    if (description < 70 || description > 160) problems.push(`${path}: the description is ${description} characters (70 to 160)`);
  }
  assert.ok(pages.length > 10, 'must check the whole build');
  assert.deepEqual(problems, [], 'see "Writing a post" in the README for where each one is set');
});

test('the generator tag credits Astro without its version', async () => {
  const generator = (await built('index.html')).match(/<meta name="generator" content="([^"]*)"/)?.[1];
  assert.equal(generator, 'Astro');
});

test('the fonts are served by the site itself', async () => {
  for (const { path, html } of pages) {
    assert.doesNotMatch(html, /fonts\.(googleapis|gstatic)\.com/, `${path} loads a font from Google`);
  }
  for (const { value } of policies) assert.doesNotMatch(value, /fonts\.(googleapis|gstatic)\.com/);

  // The preloaded faces must be files the stylesheet also asks for, or the browser
  // downloads them twice: once for the preload and once under the name the CSS uses.
  const home = await built('index.html');
  const preloads = [...home.matchAll(/<link rel="preload" href="([^"]+\.woff2)" as="font" type="font\/woff2" crossorigin/g)].map((match) => match[1]);
  assert.equal(preloads.length, 6, 'the six faces every page shows first are preloaded');
  assert.equal(new Set(preloads).size, 6, 'no face is preloaded twice');
  const css = (await Promise.all(files.filter((file) => file.endsWith('.css')).map(built))).join('\n');
  for (const href of preloads) {
    assert.ok(files.includes(href.slice(1)), `${href} is in the build`);
    assert.ok(css.includes(href), `${href} is the file the stylesheet uses`);
  }
  assert.match(css, /font-family:"?IBM Plex Sans"?;[^}]*unicode-range/, 'each face is split by unicode-range');
});

test('posts keep their images in the repo', () => {
  // The policy for posts allows images from this site only, so one linked from another
  // site would be blocked without any visible error. See "Writing a post" in the README.
  const posts = pages.filter(({ path }) => path.startsWith('/posts/'));
  assert.ok(posts.length > 0, 'must check published posts');
  for (const { path, html } of posts) {
    const outside = [...html.matchAll(/<img[^>]+src="((?:https?:)?\/\/[^"]+)"/g)].map((match) => match[1]);
    assert.deepEqual(outside, [], `${path} shows an image from another site: save it in src/assets and link it from there`);
  }
  const forPosts = policies.find(({ value }) => value.includes("'unsafe-inline' blob:")).value;
  assert.doesNotMatch(forPosts.match(/img-src ([^;]*)/)[1], /https?:/);
});

test('a button in a figure is named by the text it shows', async () => {
  // Someone using voice control says what they see on a button to press it, so a label
  // that replaces the visible text has to contain that text.
  for (const file of files.filter((name) => name.startsWith('figures/') && name.endsWith('.html'))) {
    const buttons = [...(await built(file)).matchAll(/<button[^>]*aria-label="([^"]*)"[^>]*>([^<]*)<\/button>/g)];
    for (const [, label, shown] of buttons) {
      if (!/[\p{L}\p{N}]/u.test(shown)) continue; // a symbol such as + or −: the label stands in for it
      assert.ok(label.toLowerCase().includes(shown.trim().toLowerCase()), `${file}: the button showing "${shown}" is labelled "${label}"`);
    }
  }
});

test('the star button on a post is named by the text it shows', () => {
  // The same rule as for a figure's buttons, for the button every post ends with. The names
  // it takes once the count has arrived are checked in tests/like-label.test.mjs.
  const plain = (words) => words.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/g, ' ').trim();
  const posts = pages.filter(({ path }) => path.startsWith('/posts/'));
  assert.ok(posts.length > 0, 'must check published posts');
  for (const { path, html } of posts) {
    const [, label, inside] = html.match(/<button[^>]*class="like"[^>]*aria-label="([^"]*)"[^>]*>([\s\S]*?)<\/button>/) ?? [];
    assert.ok(label, `${path} ends with the star button`);
    const shown = text(inside.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ''));
    assert.match(shown, /\p{L} \d/u, `${path}: a space separates the words from the count in "${shown}"`);
    assert.ok(plain(text(label)).includes(plain(shown)), `${path}: the button showing "${shown}" is labelled "${text(label)}"`);
  }
});

test('nothing ends the head early, so every stylesheet holds back the first paint', async () => {
  // A browser ends <head> at the first element that may not sit in one (a custom element
  // such as <vercel-analytics>, say), and everything after it lands in <body>, the
  // stylesheets included. An iPhone paints without waiting for a stylesheet in <body>, so
  // the page flashes unstyled before its styles arrive.
  const allowed = new Set(['base', 'link', 'meta', 'noscript', 'script', 'style', 'template', 'title']);
  const all = [...pages, { path: '/404', html: await built('404.html') }];
  for (const { path, html } of all) {
    const [, head, body] = html.match(/<head>([\s\S]*?)<\/head>([\s\S]*)$/) ?? [];
    assert.ok(head, `${path} has a head`);
    // What a script or a style holds is text, not elements.
    const tags = [...head.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '<$1>').matchAll(/<([a-z][a-z0-9-]*)/g)].map((match) => match[1]);
    assert.deepEqual(tags.filter((tag) => !allowed.has(tag)), [], `${path}: only these may sit in <head>: ${[...allowed].join(', ')}`);
    assert.match(head, /<link rel="stylesheet"/, `${path} links its stylesheet from the head`);
    assert.doesNotMatch(body, /<link[^>]+rel="stylesheet"/, `${path} links a stylesheet from the body`);
  }
});

test('the mail policy address serves the policy file and sends every other path to the site', () => {
  // mta-sts.tgrecojs.com is on this project only so that mail servers can fetch the policy,
  // and they do not follow a redirect for it. Any other path there would be a second copy
  // of the site. See "Mail (MTA-STS)" in the README.
  const [rule] = vercel.redirects;
  const host = new RegExp(`^${rule.has?.find(({ type }) => type === 'host')?.value}$`);
  assert.match('mta-sts.tgrecojs.com', host, 'the first redirect in vercel.json must be the one for the mta-sts host');
  for (const other of ['tgrecojs.com', 'www.tgrecojs.com']) assert.doesNotMatch(other, host, `${other} must not be redirected by this rule`);

  const source = new RegExp(`^${rule.source}$`);
  assert.doesNotMatch('/.well-known/mta-sts.txt', source, 'the policy file must be served, not redirected');
  for (const path of ['/', '/posts/telescope/', '/favicon.svg', '/.well-known/security.txt']) {
    assert.equal(rule.destination.replace('$1', path.match(source)?.[1]), `${origin}${path}`);
  }
  assert.ok(files.includes('.well-known/mta-sts.txt'), 'the policy file must be in the build');
});
