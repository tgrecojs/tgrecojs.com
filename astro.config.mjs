import { copyFile, readFile } from 'node:fs/promises';
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { unified } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { nightSkyLight, nightSkyDark } from './src/styles/shiki-night-sky.mjs';
import { checkInlineScripts } from './scripts/csp-check.mjs';

// Vercel deploys each file in api/ as a function, but `astro dev` knows nothing about that
// folder. This plugin answers /api/likes and /api/scores in dev by running those same files,
// so the like button and the game's score list work locally. The store's credentials come
// from .env.local (`vercel env pull`).
const functions = {
  likes: () => import('./api/likes.ts'),
  scores: () => import('./api/scores.ts'),
};
const functionsInDev = {
  name: 'functions-in-dev',
  apply: 'serve',
  configureServer(server) {
    try {
      process.loadEnvFile('.env.local');
    } catch {
      // No credentials pulled: the functions answer 503, the like button stays hidden and
      // the game keeps its scores on the device.
    }
    for (const [name, load] of Object.entries(functions)) {
      server.middlewares.use(`/api/${name}`, async (req, res) => {
        try {
          const { default: handler } = await load();
          const sent = [];
          for await (const chunk of req) sent.push(chunk);
          const headers = { 'x-forwarded-for': req.socket.remoteAddress ?? '' };
          for (const key of ['content-type', 'sec-fetch-site']) if (req.headers[key]) headers[key] = req.headers[key];
          const withBody = sent.length && req.method !== 'GET' && req.method !== 'HEAD';
          const response = await handler.fetch(
            new Request(new URL(req.originalUrl, 'http://localhost'), {
              method: req.method,
              headers,
              body: withBody ? Buffer.concat(sent) : undefined,
            }),
          );
          res.writeHead(response.status, Object.fromEntries(response.headers));
          res.end(await response.text());
        } catch (error) {
          // A function that will not load (a syntax error while editing it) or a request it
          // cannot take: answer, so the page is not left waiting.
          console.error(`[functions-in-dev] /api/${name}:`, error);
          if (!res.headersSent) res.writeHead(500, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ error: 'The function failed in dev. See the terminal.' }));
        }
      });
    }
  },
};

const dist = new URL('./dist/', import.meta.url);

// A page's <lastmod> for the sitemap, read from the built page so it cannot drift from what
// the page says: a post's modified or published time, otherwise the newest date the page
// shows (the home page and tag pages list posts; the notices carry a "last updated" date).
const lastModified = async (url) => {
  const path = new URL(url).pathname.replace(/\/$/, '');
  const html = await readFile(new URL(`.${path}/index.html`, dist), 'utf8').catch(() => '');
  const stamp = (key) => html.match(new RegExp(`<meta property="article:${key}_time" content="([^"]+)"`))?.[1];
  const shown = [...html.matchAll(/<time datetime="([^"]+)"/g)].map((match) => match[1]).sort();
  return stamp('modified') ?? stamp('published') ?? shown.at(-1);
};

// Runs once the pages and the sitemap are written. Crawlers look for a sitemap at
// /sitemap.xml, so the index is copied there. Then the build stops if vercel.json's
// Content-Security-Policy would block an inline script (see scripts/csp-check.mjs).
const afterBuild = {
  name: 'after-build',
  hooks: {
    'astro:build:done': async ({ dir, pages }) => {
      await copyFile(new URL('sitemap-index.xml', dir), new URL('sitemap.xml', dir));
      await checkInlineScripts(dir, pages);
    },
  },
};

export default defineConfig({
  site: 'https://tgrecojs.com',
  trailingSlash: 'never',
  vite: {
    plugins: [functionsInDev],
    // Astro copies a small script into the page as an inline script, and an inline script
    // needs its hash in the Content-Security-Policy. Keeping scripts in files means the
    // policy in vercel.json only has to list the two scripts that must be inline
    // (ThemeScript, and the one in Base.astro's head). Stylesheets and other assets keep
    // Vite's default limit.
    build: { assetsInlineLimit: (file) => (file.endsWith('.js') ? false : undefined) },
  },
  integrations: [
    mdx(),
    sitemap({
      // /offline is the service worker's fallback page, not something to find in search.
      filter: (page) => new URL(page).pathname !== '/offline',
      serialize: async (item) => {
        const lastmod = await lastModified(item.url);
        return lastmod ? { ...item, lastmod } : item;
      },
    }),
    afterBuild,
  ],
  markdown: {
    processor: unified({
      remarkPlugins: [remarkMath],
      rehypePlugins: [[rehypeKatex, { output: 'mathml' }]],
    }),
    shikiConfig: {
      // Dual themes: Shiki emits --shiki-light / --shiki-dark variables and
      // global.css switches between them with the rest of the palette.
      themes: { light: nightSkyLight, dark: nightSkyDark },
      defaultColor: false,
      wrap: true,
    },
  },
});
