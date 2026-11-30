// Keeps the fixes from the site audit fixed: what crawlers are told, what the home page
// declares about itself, and the security headers. Each test reads the build in dist/ or
// vercel.json, the two things a deployment is made of.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import sharp from 'sharp';

const dist = new URL('../dist/', import.meta.url);
const built = (path) => readFile(new URL(path, dist), 'utf8');
const origin = 'https://tgrecojs.com';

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
