// Serves dist/ with the response headers from vercel.json, the way production sends them.
// `astro preview` knows nothing about vercel.json, so this is how to try a change to the
// security headers or the Content-Security-Policy before it is deployed:
//
//   npm run build && npm run preview:headers
//
// Then use the page and watch the browser console: a blocked script, style or request shows
// up there as a "violates the following Content Security Policy directive" error.
// Redirects and the /api functions are not served. /_vercel/* (analytics) answers 404 here.
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname } from 'node:path';

const root = new URL('../dist/', import.meta.url);
const port = Number(process.env.PORT ?? 4331);
// Read on every request, so an edit to vercel.json shows on the next reload.
const headerRules = async () => JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8')).headers ?? [];

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
};

createServer(async (request, response) => {
  const { pathname } = new URL(request.url ?? '/', 'http://localhost');
  // The rules in vercel.json keep to patterns that read the same as a regular expression.
  for (const rule of await headerRules()) {
    if (!new RegExp(`^${rule.source}$`).test(pathname)) continue;
    for (const { key, value } of rule.headers) response.setHeader(key, value);
  }

  // /posts/a-post is the file posts/a-post/index.html.
  const path = extname(pathname) ? pathname : `${pathname.replace(/\/$/, '')}/index.html`;
  const file = new URL(`.${path}`, root);
  try {
    if (!file.href.startsWith(root.href)) throw new Error('outside dist');
    const body = await readFile(file);
    response.writeHead(200, { 'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(body);
  } catch {
    // As Vercel does for a path the build does not have: the not-found page, with a 404.
    const lost = await readFile(new URL('./404.html', root)).catch(() => 'Not found');
    const type = typeof lost === 'string' ? 'text/plain; charset=utf-8' : TYPES['.html'];
    response.writeHead(404, { 'Content-Type': type }).end(lost);
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`dist/ with the headers from vercel.json: http://localhost:${port}`);
});
