import { copyFile, readFile } from 'node:fs/promises';
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { unified } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { nightSkyLight, nightSkyDark } from './src/styles/shiki-night-sky.mjs';
import { checkInlineScripts } from './scripts/csp-check.mjs';

// Vercel deploys api/likes.ts as a function, but `astro dev` knows nothing about the api/
// folder. This plugin answers /api/likes in dev by running that same file, so the like
// button works locally. The store's credentials come from .env.local (`vercel env pull`).
const likesInDev = {
  name: 'likes-in-dev',
  apply: 'serve',
  configureServer(server) {
    try {
      process.loadEnvFile('.env.local');
    } catch {
      // No credentials pulled: the function answers 503 and the like button stays hidden.
    }
    server.middlewares.use('/api/likes', async (req, res) => {
      const { default: likes } = await import('./api/likes.ts');
      const response = await likes.fetch(
        new Request(new URL(req.originalUrl, 'http://localhost'), {
          method: req.method,
          headers: { 'x-forwarded-for': req.socket.remoteAddress ?? '' },
        }),
      );
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(await response.text());
    });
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
    plugins: [likesInDev],
    // Astro copies a small script into the page as an inline script, and an inline script
    // needs its hash in the Content-Security-Policy. Keeping scripts in files means the
    // policy in vercel.json only has to list the one script that must be inline
    // (ThemeScript). Stylesheets and other assets keep Vite's default limit.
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
