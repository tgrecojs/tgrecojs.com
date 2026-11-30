// /.well-known/security.txt (RFC 9116): where to report a security problem with this site.
// The file must carry an expiry date and is ignored once it passes. Building it here sets
// the date from the build, so every deploy renews it; a site left undeployed for most of a
// year would need one rebuild.
import type { APIRoute } from 'astro';
import { site } from '../../site';

const DAY = 24 * 60 * 60 * 1000;

export const GET: APIRoute = ({ site: origin }) => {
  const contact = site.links.find((link) => link.href.startsWith('mailto:'));
  // RFC 9116 asks for less than a year ahead.
  const expires = new Date(Date.now() + 360 * DAY).toISOString();
  const lines = [
    `Contact: ${contact?.href}`,
    `Expires: ${expires}`,
    'Preferred-Languages: en',
    `Canonical: ${new URL('/.well-known/security.txt', origin).href}`,
  ];
  return new Response(`${lines.join('\n')}\n`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
