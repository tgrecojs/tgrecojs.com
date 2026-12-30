// Checks the built pages against the Content-Security-Policy headers in vercel.json.
// A policy without 'unsafe-inline' only runs an inline script whose hash it lists, and a
// stale hash fails silently in the browser: the page loads, the script does not. Run
// from astro.config.mjs after every build, so a changed inline script stops the build
// here and names the hash to put in vercel.json.
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

// Scripts the browser runs. Anything else (JSON-LD, say) is data, and CSP ignores it.
const RUNS = new Set(['', 'module', 'importmap', 'text/javascript', 'application/javascript']);

const inlineScripts = (html) =>
  [...html.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/g)]
    .filter(([, attrs = '']) => !/\ssrc=/.test(attrs) && RUNS.has(attrs.match(/\stype="([^"]*)"/)?.[1] ?? ''))
    .map(([, , body]) => body)
    .filter((body) => body.trim() !== '');

const hashOf = (script) => `'sha256-${createHash('sha256').update(script).digest('base64')}'`;

/**
 * The policy vercel.json sends for a URL path, as its `script-src` sources. The CSP rules
 * there keep to patterns that mean the same thing as a regular expression, so this can
 * test them without Vercel's matcher.
 */
const scriptSources = (rules, path) => {
  const rule = rules.find((r) => new RegExp(`^${r.source}$`).test(path));
  const policy = rule?.headers.find((h) => h.key === 'Content-Security-Policy')?.value;
  return policy?.match(/(?:^|;)\s*script-src\s([^;]*)/)?.[1].trim().split(/\s+/);
};

/** Throws if a built page has an inline script its policy would block. */
export const checkInlineScripts = async (dist, pages) => {
  const vercel = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
  const rules = (vercel.headers ?? []).filter((r) => r.headers.some((h) => h.key === 'Content-Security-Policy'));
  const blocked = new Map();

  for (const { pathname } of pages) {
    const path = `/${pathname}`.replace(/\/$/, '') || '/';
    const sources = scriptSources(rules, path);
    if (!sources) throw new Error(`vercel.json sends no Content-Security-Policy with a script-src for ${path}`);
    if (sources.includes("'unsafe-inline'")) continue;
    // Astro writes the not-found page as /404.html, not /404/index.html.
    const html = await readFile(new URL(`.${path}/index.html`, dist), 'utf8').catch(() =>
      readFile(new URL(`.${path}.html`, dist), 'utf8'),
    );
    for (const script of inlineScripts(html)) {
      const hash = hashOf(script);
      if (!sources.includes(hash)) blocked.set(hash, [...(blocked.get(hash) ?? []), path]);
    }
  }

  if (blocked.size > 0) {
    const lines = [...blocked].map(([hash, paths]) => `  ${hash}  (${paths[0]}${paths.length > 1 ? ` and ${paths.length - 1} more` : ''})`);
    throw new Error(
      `The Content-Security-Policy in vercel.json would block ${blocked.size} inline script(s).\n` +
        `Add each hash to script-src in the policy for those pages, and remove any hash no longer used:\n${lines.join('\n')}`,
    );
  }
};
